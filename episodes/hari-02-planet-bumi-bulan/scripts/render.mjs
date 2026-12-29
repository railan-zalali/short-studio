// Self-contained Playwright + FFmpeg renderer for Hari 2 (1080x1920 @ 30 fps)
// Reuses existing root node_modules/playwright-core + already-installed Chromium (zero installs, zero root edits!).
//
// Usage:
//   node scripts/render.mjs --stills [--safe]
//   node scripts/render.mjs --bench
//   node scripts/render.mjs               (full MP4 + stem-musik-sfx.wav + two-pass -14 LUFS loudnorm!)

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import { chromium } from '../../../node_modules/playwright-core/index.mjs';
import { generateAudioStem } from './generate-audio.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EP_ROOT = path.resolve(__dirname, '..');
const CONFIG = JSON.parse(fs.readFileSync(path.join(EP_ROOT, 'config', 'config.json'), 'utf8'));
const W = CONFIG.video.width;
const H = CONFIG.video.height;
const FPS = CONFIG.video.fps;
const DURATION = CONFIG.video.duration;
const TOTAL_FRAMES = CONFIG.video.totalFrames;

const STEM_PATH = path.join(EP_ROOT, 'stem-musik-sfx.wav');
const VIDEO_PATH = path.join(EP_ROOT, 'hari-02-planet-bumi-bulan.mp4');
const STILLS_DIR = path.join(EP_ROOT, 'qa', 'stills');
const TMP_DIR = path.join(EP_ROOT, '.tmp-render');

const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const isStills = has('--stills');
const isBench = has('--bench');
const showSafe = has('--safe');
const forceSoftware = has('--software');

const KEY_STILLS = [
  { name: '01_frame0_hook', t: 0.00 },
  { name: '02_hook_locked', t: 1.05 },
  { name: '03_hook_ghosts', t: 2.95 },
  { name: '04_jupiter_scale', t: 6.45 },
  { name: '05_jupiter_11x', t: 7.95 },
  { name: '06_graph_mid', t: 10.65 },
  { name: '07_graph_apogee', t: 12.60 },
  { name: '08_stack_inner', t: 14.62 },
  { name: '09_vacuum_pre_jup', t: 15.13 },
  { name: '10_jupiter_slam', t: 15.23 },
  { name: '11_stack_saturn', t: 16.55 },
  { name: '12_stack_neptune_spare', t: 19.05 },
  { name: '13_macro_earth_slip', t: 20.15 },
  { name: '14_macro_4640km', t: 20.95 },
  { name: '15_pullback_summary', t: 23.65 },
  { name: '16_loop_end', t: 26.75 },
];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqUrl = (req.url || '/').split('?')[0];
      const rel = reqUrl === '/' ? '/src/index.html' : reqUrl;
      const full = path.join(EP_ROOT, decodeURIComponent(rel));
      if (!full.startsWith(EP_ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(full).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(full).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, url: `http://127.0.0.1:${port}` });
    });
  });
}

function findBrowser() {
  const candidates = [];
  const lad = process.env.LOCALAPPDATA || '';
  if (lad) {
    const pwDir = path.join(lad, 'ms-playwright');
    if (fs.existsSync(pwDir)) {
      const entries = fs.readdirSync(pwDir).filter((d) => d.startsWith('chromium-')).sort().reverse();
      for (const e of entries) {
        candidates.push(path.join(pwDir, e, 'chrome-win64', 'chrome.exe'));
        candidates.push(path.join(pwDir, e, 'chrome-win', 'chrome.exe'));
      }
    }
  }
  candidates.push(
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
  );
  return candidates.find((p) => p && fs.existsSync(p)) || null;
}

function measureLoudnormPass1(wavPath) {
  const res = spawnSync(
    'ffmpeg',
    [
      '-hide_banner', '-i', wavPath,
      '-af', `loudnorm=I=${CONFIG.audio.mp4TargetLufs}:TP=${CONFIG.audio.mp4TargetTruePeak}:LRA=11:print_format=json`,
      '-f', 'null', '-',
    ],
    { encoding: 'utf8' }
  );
  const txt = `${res.stderr || ''}\n${res.stdout || ''}`;
  const m = txt.match(/\{[\s\S]*"input_i"[\s\S]*?\}/);
  if (!m) throw new Error(`Failed loudnorm pass 1: ${txt.slice(-400)}`);
  return JSON.parse(m[0]);
}

async function main() {
  const tWall = Date.now();
  const exe = findBrowser();
  if (!exe) throw new Error('No Chromium/Chrome/Edge binary found.');

  fs.mkdirSync(TMP_DIR, { recursive: true });
  const { server, url } = await startServer();
  let browser;
  const pageErrors = [];
  const consoleErrors = [];

  try {
    const glArgs = forceSoftware
      ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
      : ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu-rasterization'];
    browser = await chromium.launch({
      headless: true,
      executablePath: exe,
      args: [...glArgs, '--no-sandbox', '--disable-dev-shm-usage', '--disable-background-networking', '--mute-audio'],
    });
    const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('pageerror', (e) => pageErrors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });

    const q = showSafe ? '?safe=1' : '';
    await page.goto(`${url}/src/index.html${q}`, { waitUntil: 'load', timeout: 30000 });
    await page.waitForFunction(() => window.__SCENE_READY__ === true || Boolean(window.__BOOT_ERROR__), { timeout: 30000 });
    const bootErr = await page.evaluate(() => window.__BOOT_ERROR__ || null);
    if (bootErr) throw new Error(`Page boot error: ${bootErr}`);

    const qaState = await page.evaluate(() => window.__QA_STATE__);
    console.log(`Astronomy check: spare=${qaState.spareKm.toFixed(0)} km (${qaState.sparePx.toFixed(2)} px) | Earth top/bot margin=${qaState.slipClearTopPx.toFixed(2)}/${qaState.slipClearBotPx.toFixed(2)} px | maxOverlapPx=${qaState.maxOverlapPx.toFixed(4)}`);
    if (qaState.maxOverlapPx > 0.01) {
      throw new Error(`HARD REJECT: Planet overlap detected (${qaState.maxOverlapPx} px)!`);
    }

    const cdp = await context.newCDPSession(page);
    async function captureFrame(t, fmt = 'png') {
      const res = await page.evaluate(
        (timeSec) =>
          new Promise((resolve) => {
            const meta = window.renderAt(timeSec);
            const safe = window.getSafeAreaReport();
            requestAnimationFrame(() => requestAnimationFrame(() => resolve({ meta, safe })));
          }),
        t
      );
      const opts = fmt === 'jpeg' ? { format: 'jpeg', quality: 94 } : { format: 'png', optimizeForSpeed: true };
      const { data } = await cdp.send('Page.captureScreenshot', opts);
      return { buf: Buffer.from(data, 'base64'), ...res };
    }

    if (isBench) {
      const ts = [0.0, 6.4, 10.5, 15.2, 20.1, 23.6];
      const dts = [];
      for (const s of ts) {
        const t0 = Date.now();
        await captureFrame(s, 'png');
        const dt = Date.now() - t0;
        dts.push(dt);
        console.log(`  bench t=${s.toFixed(2)}s -> ${dt} ms`);
      }
      const avg = dts.reduce((a, b) => a + b, 0) / dts.length;
      console.log(`Avg ${avg.toFixed(0)} ms/frame | Est 30fps (${TOTAL_FRAMES}f): ${((avg * TOTAL_FRAMES) / 1000).toFixed(1)}s`);
      return;
    }

    if (isStills) {
      fs.mkdirSync(STILLS_DIR, { recursive: true });
      const safeIssues = [];
      for (const s of KEY_STILLS) {
        const { buf, meta, safe } = await captureFrame(s.t, 'png');
        fs.writeFileSync(path.join(STILLS_DIR, `${s.name}.png`), buf);
        if (!safe.ok) safeIssues.push(`${s.name} (t=${s.t}): ${safe.issues.join('; ')}`);
        console.log(`  [${s.name}] t=${s.t.toFixed(2)}s shot=${meta.shot} safe=${safe.ok ? 'PASS' : 'FAIL'} cap="${meta.caption}"`);
      }
      if (safeIssues.length) {
        console.warn('SAFE AREA ISSUES:\n  ' + safeIssues.join('\n  '));
      } else {
        console.log('SAFE AREA: 100% PASS across all 16 key stills!');
      }
      if (pageErrors.length || consoleErrors.length) console.warn('Browser errors:', { pageErrors, consoleErrors });
      return;
    }

    // --- FULL VIDEO RENDER ---
    console.log('1/3 Generating 48 kHz stereo music + 3-layer SFX stem (NO VO)...');
    const aInfo = generateAudioStem(STEM_PATH);
    console.log(`    stem: ${aInfo.outPath} (${(aInfo.bytes / 1024 / 1024).toFixed(2)} MB)`);

    console.log('2/3 Measuring two-pass loudnorm targets for MP4 master...');
    const ln = measureLoudnormPass1(STEM_PATH);
    const loudnormFilter =
      `loudnorm=I=${CONFIG.audio.mp4TargetLufs}:TP=${CONFIG.audio.mp4TargetTruePeak}:LRA=11` +
      `:measured_I=${ln.input_i}:measured_TP=${ln.input_tp}:measured_LRA=${ln.input_lra}` +
      `:measured_thresh=${ln.input_thresh}:offset=${ln.target_offset}:linear=true,` +
      `alimiter=limit=-2.2dB:attack=2:release=45:level=false`;
    console.log(`    stem measured: I=${ln.input_i} LUFS, TP=${ln.input_tp} dBTP -> targeting ${CONFIG.audio.mp4TargetLufs} LUFS / ${CONFIG.audio.mp4TargetTruePeak} dBTP`);

    console.log(`3/3 Rendering ${TOTAL_FRAMES} frames (${W}x${H} @ ${FPS} fps, ${DURATION}s) -> ${VIDEO_PATH}`);
    const ffArgs = [
      '-y', '-v', 'error',
      '-f', 'image2pipe',
      '-framerate', String(FPS),
      '-c:v', 'png',
      '-i', '-',
      '-i', STEM_PATH,
      '-map', '0:v:0',
      '-map', '1:a:0',
      '-c:v', 'libx264',
      '-preset', 'medium',
      '-crf', '17',
      '-pix_fmt', 'yuv420p',
      '-r', String(FPS),
      '-af', loudnormFilter,
      '-c:a', 'aac',
      '-b:a', '192k',
      '-ar', '48000',
      '-ac', '2',
      '-shortest',
      '-movflags', '+faststart',
      VIDEO_PATH,
    ];

    const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] });
    const ffDone = new Promise((resolve, reject) => {
      ff.once('close', (c) => (c === 0 ? resolve() : reject(new Error(`ffmpeg exit ${c}`))));
      ff.once('error', reject);
    });

    const safeFails = [];
    const capT0 = Date.now();
    for (let i = 0; i < TOTAL_FRAMES; i++) {
      const t = i / FPS;
      const { buf, safe } = await captureFrame(t, 'png');
      if (!safe.ok && safeFails.length < 20) safeFails.push(`f=${i} t=${t.toFixed(2)}: ${safe.issues.join(', ')}`);
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      if (i === 0 || (i + 1) % 60 === 0 || i === TOTAL_FRAMES - 1) {
        const el = (Date.now() - capT0) / 1000;
        const rate = (i + 1) / Math.max(0.01, el);
        const eta = (TOTAL_FRAMES - i - 1) / Math.max(0.01, rate);
        console.log(`    frame ${String(i + 1).padStart(3, ' ')}/${TOTAL_FRAMES}  t=${t.toFixed(2)}s  ${rate.toFixed(2)} fps  eta=${eta.toFixed(1)}s`);
      }
    }
    ff.stdin.end();
    await ffDone;

    console.log(`Safe-area audit across ALL ${TOTAL_FRAMES} frames: ${safeFails.length === 0 ? '100% PASS' : `${safeFails.length} issue(s)`}`);
    if (safeFails.length) console.log(safeFails.join('\n'));
    if (pageErrors.length || consoleErrors.length) console.warn('Browser errors:', { pageErrors, consoleErrors });

    const sz = fs.statSync(VIDEO_PATH).size;
    console.log(`\nRENDER COMPLETE: ${VIDEO_PATH} (${(sz / 1024 / 1024).toFixed(2)} MB) in ${((Date.now() - tWall) / 1000).toFixed(1)}s`);
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.close();
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('FAILED:', err);
  process.exit(1);
});
