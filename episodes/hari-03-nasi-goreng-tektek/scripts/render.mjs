// Deterministic Playwright + FFmpeg renderer for Hari 3 (1080x1920, 30 fps locked).
// Reads config/config.json as single source of truth; outputs MP4, stem-musik-sfx.wav, and contact-sheet.jpg.
//
// Usage:
//   node scripts/render.mjs --stills
//   node scripts/render.mjs --safe --stills
//   node scripts/render.mjs

import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { startStaticServer, ROOT } from './serve.mjs';
import { generateStem } from './generate-audio.mjs';

const args = process.argv.slice(2);
const has = (flag) => args.includes(flag);
const getOpt = (prefix, fallback = null) => {
  const f = args.find((a) => a.startsWith(prefix));
  return f ? f.slice(prefix.length) : fallback;
};

const isStills = has('--stills');
const showSafe = has('--safe');
const skipAudio = has('--skip-audio');
const forceSoftware = has('--software');
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'config', 'config.json'), 'utf8'));
const W = cfg.video.width;
const H = cfg.video.height;
const FPS = Number(getOpt('--fps=', String(cfg.video.fps)));
const DURATION = cfg.video.duration;

// Deliverables placed directly at episode root (sejajar pola Hari 1 & Hari 2)
const OUT_DIR = path.join(ROOT, 'output');
const STILLS_DIR = path.join(OUT_DIR, 'stills-final');
const STEM_PATH = path.join(ROOT, 'stem-musik-sfx-final.wav');
const VIDEO_PATH = path.join(ROOT, getOpt('--out=', 'hari-03-nasi-goreng-tektek.mp4'));
const CONTACT_PATH = path.join(ROOT, getOpt('--contact=', 'contact-sheet-final.jpg'));
const TMP_DIR = path.join(ROOT, '.tmp-render');

const DEFAULT_STILLS = [
  { name: '01_hook_frame0',      t: 0.00 },
  { name: '02_hook_follow',      t: 0.65 },
  { name: '03_hook_surge2',      t: 2.05 },
  { name: '04_ots_gerobak',      t: 3.70 },
  { name: '05_macro_bumbu',      t: 7.40 },
  { name: '06_home_stove_wet',   t: 10.75 },
  { name: '07_jet_burner_rise',  t: 13.80 },
  { name: '08_jet_300c_peak',    t: 15.80 },
  { name: '09_side_toss_mist',   t: 17.65 },
  { name: '10_vacuum_pre_ign',   t: 18.47 },
  { name: '11_hero_hitstop',     t: 18.56 },
  { name: '12_hero_flame_slow',  t: 19.65 },
  { name: '13_wok_hei_smoke',    t: 22.40 },
  { name: '14_breakdown_mid',    t: 23.45 },
  { name: '15_breakdown_all4',   t: 24.40 },
  { name: '16_loop_cta_card',    t: 26.50 },
  { name: '17_loop_surge_end',   t: 28.00 },
  { name: '18_loop_last_frame',  t: 28.20 },
];

function findBrowser() {
  const candidates = [];
  const localAppData = process.env.LOCALAPPDATA || '';
  if (localAppData) {
    const pwDir = path.join(localAppData, 'ms-playwright');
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
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
  );
  return candidates.find((p) => p && fs.existsSync(p)) || null;
}

async function launchBrowser(exe, useSoftware) {
  const glArgs = useSoftware
    ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
    : ['--use-gl=angle', '--use-angle=d3d11', '--enable-webgl', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'];
  const browser = await chromium.launch({
    headless: true,
    executablePath: exe,
    args: [
      ...glArgs,
      '--window-size=1200,2100',
      '--force-device-scale-factor=1',
      '--disable-dev-shm-usage',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--disable-background-networking',
      '--mute-audio',
    ],
  });
  const context = await browser.newContext({
    viewport: { width: W, height: H },
    deviceScaleFactor: 1,
  });
  return { browser, context };
}

function buildContactSheet(videoPath, outPath) {
  // Curated 4x4 sequential keyframe sheet extracted directly from the final MP4 (28.23s Infinite Loop)
  const sheetTimes = [
    0.00, 0.65, 2.05, 3.70,
    7.40, 10.75, 13.80, 15.80,
    17.65, 18.47, 18.56, 19.65,
    22.40, 24.40, 26.50, 28.20,
  ];
  const sheetDir = path.join(TMP_DIR, 'sheet');
  fs.mkdirSync(sheetDir, { recursive: true });
  const args = ['-y', '-v', 'error'];
  sheetTimes.forEach((st, idx) => {
    const kPath = path.join(sheetDir, `k${idx}.png`);
    spawnSync('ffmpeg', ['-y', '-v', 'error', '-ss', String(st), '-i', videoPath, '-frames:v', '1', kPath]);
    args.push('-i', kPath);
  });
  const filterStr =
    sheetTimes.map((_, i) => `[${i}:v]scale=360:640[v${i}]`).join(';') + ';' +
    sheetTimes.map((_, i) => `[v${i}]`).join('') +
    'xstack=inputs=16:layout=0_0|360_0|720_0|1080_0|0_640|360_640|720_640|1080_640|0_1280|360_1280|720_1280|1080_1280|0_1920|360_1920|720_1920|1080_1920[out]';
  args.push('-filter_complex', filterStr, '-map', '[out]', '-q:v', '3', outPath);
  const res = spawnSync('ffmpeg', args, { encoding: 'utf8' });
  if (res.status !== 0) console.warn('contact-sheet warning:', res.stderr);
}

async function main() {
  const tWall = Date.now();
  const exe = findBrowser();
  if (!exe) throw new Error('No Chrome/Chromium/Edge binary found.');
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(TMP_DIR, { recursive: true });

  const { server, url } = await startStaticServer(ROOT, 0);
  let browser;
  let context;
  const pageErrors = [];
  const consoleErrors = [];

  try {
    let useSoftware = forceSoftware;
    try {
      ({ browser, context } = await launchBrowser(exe, useSoftware));
    } catch (err) {
      if (useSoftware) throw err;
      console.warn('GPU launch failed, falling back to SwiftShader:', err.message);
      useSoftware = true;
      ({ browser, context } = await launchBrowser(exe, true));
    }

    const page = await context.newPage();
    page.on('pageerror', (e) => pageErrors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('crash', () => console.error('PAGE CRASHED during render!'));

    const query = `render=1${showSafe ? '&safe=1' : ''}`;
    await page.goto(`${url}/index.html?${query}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => window.__SCENE_READY__ === true, { timeout: 60000 });

    const glInfo = await page.evaluate(() => {
      const c = document.getElementById('scene-canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return 'unknown';
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      return dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    });
    console.log(`WebGL (${useSoftware ? 'software' : 'gpu'}): ${glInfo}`);

    const cdp = await page.context().newCDPSession(page);
    await page.setViewportSize({ width: W, height: H });
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: W,
      height: H,
      deviceScaleFactor: 1,
      mobile: false,
    });

    async function captureFrame(t, fmt = 'png') {
      const meta = await page.evaluate(
        (ts) => new Promise((resolve) => {
          const info = window.renderAt(ts);
          requestAnimationFrame(() => resolve(info));
        }),
        t
      );
      const { data } = await cdp.send('Page.captureScreenshot', {
        format: fmt,
        captureBeyondViewport: true,
        clip: { x: 0, y: 0, width: W, height: H, scale: 1 },
        ...(fmt === 'jpeg' ? { quality: 95 } : { optimizeForSpeed: true }),
      });
      const buf = Buffer.from(data, 'base64');
      if (t === 0 && fmt === 'png' && buf.length > 24) {
        const pw = buf.readUInt32BE(16);
        const ph = buf.readUInt32BE(20);
        if (pw !== W || ph !== H) {
          throw new Error(`Captured PNG size mismatch: got ${pw}x${ph}, expected ${W}x${H}`);
        }
      }
      return { buf, meta };
    }

    if (isStills) {
      fs.mkdirSync(STILLS_DIR, { recursive: true });
      const timesArg = getOpt('--times=', null);
      const list = timesArg
        ? timesArg.split(',').map((s, i) => ({ name: `custom_${String(i + 1).padStart(2, '0')}_t${Number(s).toFixed(2)}`, t: Number(s) }))
        : DEFAULT_STILLS;
      for (const item of list) {
        const t0 = Date.now();
        const { buf, meta } = await captureFrame(item.t, 'png');
        fs.writeFileSync(path.join(STILLS_DIR, `${item.name}.png`), buf);
        console.log(`  [${item.name}] t=${item.t.toFixed(2)}s ${meta.id} cap="${meta.caption}" (${Date.now() - t0} ms)`);
      }
      if (pageErrors.length || consoleErrors.length) console.warn('Errors:', { pageErrors, consoleErrors });
      return;
    }

    // Full MP4 render (Pass-2 re-renders video+captions cleanly; optional --vo= mixes VO + sidechain-ducked stem!)
    if (!skipAudio || !fs.existsSync(STEM_PATH)) {
      console.log('Generating normalized 48 kHz stereo music + 3-layer SFX stem...');
      const stemInfo = generateStem(STEM_PATH);
      console.log(`  stem: ${stemInfo.outPath} (${(stemInfo.bytes / 1024 / 1024).toFixed(2)} MB)`);
    } else {
      console.log(`Reusing existing stem: ${STEM_PATH}`);
    }

    const voOpt = getOpt('--vo=', null);
    let audioPath = STEM_PATH;
    if (voOpt) {
      const voFull = path.isAbsolute(voOpt) ? voOpt : path.join(ROOT, voOpt);
      if (!fs.existsSync(voFull)) throw new Error(`VO file not found: ${voFull}`);
      const mixedWav = path.join(TMP_DIR, 'mixed_vo_bed.wav');
      const mixPre = path.join(TMP_DIR, 'mixed_pre.wav');
      console.log(`Mixing VO (${voFull}) with sidechain-ducked stem (${STEM_PATH})...`);
      // Target VO prominence +6..+9 dB over ducked music bed (+7.4 dB measured), keeping Hero Ignition SFX punchy (~-14 dB)!
      const totalFrames = cfg.video.totalFrames || Math.round(DURATION * FPS);
      const exactDur = (totalFrames / FPS).toFixed(6);
      const fcMix =
        `[0:a]volume=0.82[bed];` +
        `[1:a]highpass=f=65,volume=1.12,asplit=2[vo][sc];` +
        `[bed][sc]sidechaincompress=threshold=0.035:ratio=3.0:attack=12:release=170[duck];` +
        `[duck][vo]amix=inputs=2:duration=first:normalize=0,apad=whole_dur=${exactDur},atrim=0:${exactDur},asetpts=PTS-STARTPTS[aout]`;
      const m1 = spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', STEM_PATH, '-i', voFull, '-filter_complex', fcMix, '-map', '[aout]', '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', mixPre], { encoding: 'utf8' });
      if (m1.status !== 0) throw new Error(`VO mix failed: ${m1.stderr}`);

      // Two-pass linear loudnorm targeting -14.0 LUFS, TP=-2.0 dBTP (leaves crisp headroom so AAC <= -1.5 dBTP!)
      const p1 = spawnSync('ffmpeg', ['-y', '-hide_banner', '-i', mixPre, '-af', 'loudnorm=I=-14.0:TP=-2.0:LRA=10:print_format=json', '-f', 'null', '-'], { encoding: 'utf8' });
      let af = 'loudnorm=I=-14.0:TP=-2.0:LRA=10';
      const mm = (p1.stderr || '').match(/\{[\s\S]*?"output_thresh"[\s\S]*?\}/);
      if (mm) {
        try {
          const st = JSON.parse(mm[0]);
          af = `loudnorm=I=-14.0:TP=-2.0:LRA=10:measured_I=${st.input_i}:measured_TP=${st.input_tp}:measured_LRA=${st.input_lra}:measured_thresh=${st.input_thresh}:offset=${st.target_offset}:linear=true`;
        } catch {}
      }
      const p2 = spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', mixPre, '-af', `${af},apad=whole_dur=${exactDur},atrim=0:${exactDur}`, '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', mixedWav], { encoding: 'utf8' });
      if (p2.status !== 0) throw new Error(`Mixed loudnorm failed: ${p2.stderr}`);
      audioPath = mixedWav;
      console.log(`  mixed master: ${mixedWav}`);
    }

    const totalFrames = cfg.video.totalFrames || Math.round(DURATION * FPS);
    const exactDur = (totalFrames / FPS).toFixed(6);
    const ffArgs = [
      '-y', '-v', 'error',
      '-f', 'image2pipe',
      '-framerate', String(FPS),
      '-c:v', 'png',
      '-i', '-',
      '-i', audioPath,
      '-frames:v', String(totalFrames),
      '-t', exactDur,
      '-af', `apad=whole_dur=${exactDur},atrim=0:${exactDur},asetpts=PTS-STARTPTS`,
      '-c:v', 'libx264',
      '-preset', 'medium',
      '-crf', '21',
      '-maxrate', '7500k',
      '-bufsize', '15000k',
      '-pix_fmt', 'yuv420p',
      '-r', String(FPS),
      '-c:a', 'aac',
      '-b:a', '192k',
      '-ar', '48000',
      '-ac', '2',
      '-movflags', '+faststart',
      VIDEO_PATH,
    ];

    console.log(`Rendering ${totalFrames} frames (${W}x${H} @ ${FPS} fps, ${DURATION}s) -> ${VIDEO_PATH}`);
    const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] });
    const ffClose = new Promise((resolve, reject) => {
      ff.once('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`))));
      ff.once('error', reject);
    });

    const t0 = Date.now();
    for (let i = 0; i < totalFrames; i++) {
      const t = i / FPS;
      const { buf } = await captureFrame(t, 'png');
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      if (i === 0 || (i + 1) % 60 === 0 || i === totalFrames - 1) {
        const el = (Date.now() - t0) / 1000;
        const rate = (i + 1) / Math.max(0.01, el);
        const eta = (totalFrames - i - 1) / Math.max(0.01, rate);
        console.log(`  frame ${String(i + 1).padStart(4)}/${totalFrames}  t=${t.toFixed(2)}s  ${rate.toFixed(2)} fps  eta=${eta.toFixed(1)}s`);
      }
    }
    ff.stdin.end();
    await ffClose;

    const decCheck = spawnSync('ffmpeg', ['-v', 'error', '-i', VIDEO_PATH, '-f', 'null', '-'], { encoding: 'utf8' });
    if (decCheck.status !== 0 || (decCheck.stderr && decCheck.stderr.trim())) {
      throw new Error(`MP4 decode verification failed (code=${decCheck.status}): ${decCheck.stderr}`);
    }
    console.log('Decode check: PASS (0 errors)');

    buildContactSheet(VIDEO_PATH, CONTACT_PATH);
    console.log(`Contact sheet: ${CONTACT_PATH}`);
    if (pageErrors.length || consoleErrors.length) {
      console.warn('Browser errors:', { pageErrors, consoleErrors });
    }
    const stat = fs.statSync(VIDEO_PATH);
    console.log(`\nDONE! ${VIDEO_PATH} (${(stat.size / 1024 / 1024).toFixed(2)} MB) in ${((Date.now() - tWall) / 1000).toFixed(1)}s`);
  } catch (err) {
    console.error('RENDER INNER ERROR:', err);
    throw err;
  } finally {
    if (context) await context.close().catch(() => {});
    if (browser) await browser.close().catch(() => {});
    server.close();
    try { fs.rmSync(TMP_DIR, { recursive: true, force: true }); } catch {}
  }
}

main().catch((err) => {
  console.error('RENDER FAILED:', err);
  process.exit(1);
});
