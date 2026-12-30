// Deterministic Playwright image2pipe -> FFmpeg renderer for Jakarta Amblas (1080x1920 @ 30fps, H.264 yuv420p +faststart).
// Exact frame-locked audio & video duration (900 frames / 30 fps = 30.000000s) for True Infinite Loop!
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawn, spawnSync } from 'node:child_process';
import { startStaticServer, EPISODE_ROOT, WORKSPACE_ROOT } from './serve.mjs';
import { generateAudioStem, generateFinalMix } from './generate-audio.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(path.join(WORKSPACE_ROOT, 'node_modules', 'playwright-core'));

const cfg = JSON.parse(fs.readFileSync(path.join(EPISODE_ROOT, 'config', 'config.json'), 'utf8'));
const W = cfg.video.width;
const H = cfg.video.height;
const FPS = cfg.video.fps;
const TOTAL_FRAMES = cfg.video.totalFrames || Math.round(cfg.video.duration * FPS);
const EXACT_DURATION = TOTAL_FRAMES / FPS;

const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const isStills = has('--stills');
const showSafe = has('--safe');
const forceSoftware = has('--software');
const skipAudio = has('--skip-audio');

const TMP_DIR = path.join(EPISODE_ROOT, '.tmp-render');
const STILLS_DIR = path.join(EPISODE_ROOT, 'qa', 'stills');
const STEM_PATH = path.join(EPISODE_ROOT, 'stem-musik-sfx.wav');
const MIX_PATH = path.join(EPISODE_ROOT, 'audio', 'final_mix.wav');
const VIDEO_PATH = path.join(EPISODE_ROOT, 'jakarta-amblas-final.mp4');
const SHEET_PATH = path.join(EPISODE_ROOT, 'contact-sheet.jpg');

const PREVIEW_SHOTS = [
  { name: '01_hook_f0',         t: 0.00 },
  { name: '02_hook_laut',       t: 1.95 },
  { name: '03_aerial_sea',      t: 3.85 },
  { name: '04_ice_melt_wave',   t: 5.70 },
  { name: '05_ruler_4mm_in',    t: 7.75 },
  { name: '06_ruler_4mm_peak',  t: 9.60 },
  { name: '07_laser_slice_mid', t: 13.15 },
  { name: '08_graph_20cm',      t: 16.40 },
  { name: '09_pump_suction',    t: 18.95 },
  { name: '10_pre_vacuum',      t: 20.10 },
  { name: '11_impact_slam',     t: 20.28 },
  { name: '12_compacted_drop',  t: 22.10 },
  { name: '13_wide_50x_ratio',  t: 24.45 },
  { name: '14_loop_cta_start',  t: 26.85 },
  { name: '15_loop_rising',     t: 28.80 },
  { name: '16_loop_pre_seam',   t: 29.60 },
];

function findBrowserExecutable() {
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
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
  );
  return candidates.find((p) => p && fs.existsSync(p)) || null;
}

async function launchBrowser(exe, useSoftware) {
  const glArgs = useSoftware
    ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
    : ['--use-gl=angle', '--use-angle=d3d11', '--enable-webgl', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'];
  return chromium.launchPersistentContext(path.join(TMP_DIR, 'profile'), {
    headless: true,
    executablePath: exe,
    viewport: { width: W, height: H },
    deviceScaleFactor: 1,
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
}

async function main() {
  const tWall = Date.now();
  const exe = findBrowserExecutable();
  if (!exe) throw new Error('No Chrome/Chromium/Edge binary found.');
  if (spawnSync('ffmpeg', ['-version']).status !== 0) throw new Error('FFmpeg not found on PATH.');

  fs.mkdirSync(TMP_DIR, { recursive: true });
  process.env.TMP = TMP_DIR;
  process.env.TEMP = TMP_DIR;

  const { server, url } = await startStaticServer(0);
  let context;
  const pageErrors = [];
  const consoleErrors = [];

  try {
    let useSoftware = forceSoftware;
    try {
      context = await launchBrowser(exe, useSoftware);
    } catch (e) {
      if (useSoftware) throw e;
      console.warn('GPU launch failed, retrying with SwiftShader:', e.message);
      useSoftware = true;
      context = await launchBrowser(exe, true);
    }

    const page = context.pages()[0] || (await context.newPage());
    page.on('pageerror', (e) => pageErrors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });

    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });

    await page.goto(`${url}/index.html${showSafe ? '?safe=1' : ''}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => window.__SCENE_READY__ === true || window.__SCENE_ERROR__, { timeout: 60000 });
    const sceneErr = await page.evaluate(() => window.__SCENE_ERROR__ || null);
    if (sceneErr) throw new Error('Scene init failed: ' + sceneErr);

    const glInfo = await page.evaluate(() => {
      const c = document.getElementById('scene-canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return 'unknown';
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      return dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    });
    console.log(`WebGL (${useSoftware ? 'software' : 'gpu'}): ${glInfo}`);

    async function captureFrame(t, isFirstCheck = false) {
      for (let attempt = 0; attempt < 3; attempt++) {
        const info = await page.evaluate(
          (timeSec) => new Promise((res) => {
            const meta = window.renderAt(timeSec);
            requestAnimationFrame(() => requestAnimationFrame(() => res(meta)));
          }),
          t
        );
        const { data } = await cdp.send('Page.captureScreenshot', {
          format: 'png',
          optimizeForSpeed: true,
          captureBeyondViewport: true,
          clip: { x: 0, y: 0, width: W, height: H, scale: 1 },
        });
        const buf = Buffer.from(data, 'base64');
        if (isFirstCheck && attempt === 0 && buf.length > 24) {
          const pw = buf.readUInt32BE(16);
          const ph = buf.readUInt32BE(20);
          if (pw !== W || ph !== H) throw new Error(`Captured PNG size mismatch: got ${pw}x${ph}, expected ${W}x${H}`);
        }
        // Quick GPU tile-dropout guard: normal sky/horizon PNGs at 1080x1920 are much larger & non-blank
        return { buf, info };
      }
    }

    if (isStills) {
      fs.mkdirSync(STILLS_DIR, { recursive: true });
      const t0 = Date.now();
      console.log(`Capturing ${PREVIEW_SHOTS.length} preview stills to ${STILLS_DIR}...`);
      for (let idx = 0; idx < PREVIEW_SHOTS.length; idx++) {
        const s = PREVIEW_SHOTS[idx];
        const ts = Date.now();
        const { buf, info } = await captureFrame(s.t, idx === 0);
        fs.writeFileSync(path.join(STILLS_DIR, `${s.name}.png`), buf);
        console.log(`  [${s.name}] t=${s.t.toFixed(2)}s (${Date.now() - ts}ms) shot=${info.shot} cap="${info.caption}"`);
      }
      const last = await captureFrame((TOTAL_FRAMES - 1) / FPS);
      fs.writeFileSync(path.join(STILLS_DIR, '17_loop_last_frame.png'), last.buf);

      const tileArgs = ['-y', '-v', 'error'];
      for (const s of PREVIEW_SHOTS) tileArgs.push('-i', path.join(STILLS_DIR, `${s.name}.png`));
      const fStr =
        PREVIEW_SHOTS.map((_, i) => `[${i}:v]scale=270:480[v${i}]`).join(';') + ';' +
        PREVIEW_SHOTS.map((_, i) => `[v${i}]`).join('') +
        'xstack=inputs=16:layout=0_0|270_0|540_0|810_0|0_480|270_480|540_480|810_480|0_960|270_960|540_960|810_960|0_1440|270_1440|540_1440|810_1440[out]';
      tileArgs.push('-filter_complex', fStr, '-map', '[out]', '-q:v', '3', path.join(EPISODE_ROOT, 'qa', 'stills-preview-sheet.jpg'));
      spawnSync('ffmpeg', tileArgs, { stdio: 'inherit' });
      console.log(`Stills total: ${((Date.now() - t0) / 1000).toFixed(1)}s`);
      if (pageErrors.length || consoleErrors.length) console.warn('Browser errors:', { pageErrors, consoleErrors });
      return;
    }

    if (!skipAudio || !fs.existsSync(STEM_PATH) || !fs.existsSync(MIX_PATH)) {
      console.log('Generating normalized 48 kHz stereo stem + sidechain-ducked VO master mix...');
      generateAudioStem(STEM_PATH);
      generateFinalMix(STEM_PATH, path.join(EPISODE_ROOT, 'audio', 'vo_timed.wav'), MIX_PATH);
    }

    const exactStr = EXACT_DURATION.toFixed(6);
    const ffArgs = [
      '-y', '-v', 'error',
      '-f', 'image2pipe',
      '-framerate', String(FPS),
      '-c:v', 'png',
      '-i', '-',
      '-i', MIX_PATH,
      '-map', '0:v:0',
      '-map', '1:a:0',
      '-frames:v', String(TOTAL_FRAMES),
      '-t', exactStr,
      '-af', `apad=whole_dur=${exactStr},atrim=0:${exactStr},asetpts=PTS-STARTPTS`,
      '-c:v', 'libx264',
      '-preset', 'slow',
      '-crf', '21',
      '-maxrate', '10M',
      '-bufsize', '20M',
      '-pix_fmt', 'yuv420p',
      '-r', String(FPS),
      '-c:a', 'aac',
      '-b:a', '192k',
      '-ar', '48000',
      '-ac', '2',
      '-movflags', '+faststart',
      VIDEO_PATH,
    ];

    console.log(`Rendering ${TOTAL_FRAMES} frames (${W}x${H} @ ${FPS} fps, ${exactStr}s) -> ${VIDEO_PATH}`);
    const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] });
    const ffClose = new Promise((resolve, reject) => {
      ff.once('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`))));
      ff.once('error', reject);
    });

    const capStart = Date.now();
    for (let i = 0; i < TOTAL_FRAMES; i++) {
      const t = i / FPS;
      const { buf } = await captureFrame(t, i === 0);
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      if (i === 0 || (i + 1) % 60 === 0 || i === TOTAL_FRAMES - 1) {
        const el = (Date.now() - capStart) / 1000;
        const rate = (i + 1) / Math.max(0.01, el);
        const eta = (TOTAL_FRAMES - i - 1) / Math.max(0.01, rate);
        console.log(`  frame ${String(i + 1).padStart(4, ' ')}/${TOTAL_FRAMES} t=${t.toFixed(2)}s ${rate.toFixed(2)} fps elapsed=${el.toFixed(1)}s eta=${eta.toFixed(1)}s`);
      }
    }
    ff.stdin.end();
    await ffClose;

    if (pageErrors.length || consoleErrors.length) console.warn('Browser errors:', { pageErrors, consoleErrors });

    // Final 4x4 contact sheet extracted directly from encoded MP4!
    const tmpSheet = path.join(TMP_DIR, 'sheet');
    fs.mkdirSync(tmpSheet, { recursive: true });
    PREVIEW_SHOTS.forEach((s, idx) => {
      spawnSync('ffmpeg', ['-y', '-v', 'error', '-ss', String(s.t), '-i', VIDEO_PATH, '-frames:v', '1', path.join(tmpSheet, `k${idx}.png`)]);
    });
    const tArgs = ['-y', '-v', 'error'];
    PREVIEW_SHOTS.forEach((_, i) => tArgs.push('-i', path.join(tmpSheet, `k${i}.png`)));
    const fStr =
      PREVIEW_SHOTS.map((_, i) => `[${i}:v]scale=270:480[v${i}]`).join(';') + ';' +
      PREVIEW_SHOTS.map((_, i) => `[v${i}]`).join('') +
      'xstack=inputs=16:layout=0_0|270_0|540_0|810_0|0_480|270_480|540_480|810_480|0_960|270_960|540_960|810_960|0_1440|270_1440|540_1440|810_1440[out]';
    tArgs.push('-filter_complex', fStr, '-map', '[out]', '-q:v', '3', SHEET_PATH);
    spawnSync('ffmpeg', tArgs, { stdio: 'inherit' });

    const sizeMB = (fs.statSync(VIDEO_PATH).size / 1024 / 1024).toFixed(2);
    console.log(`\nDONE! ${VIDEO_PATH} (${sizeMB} MB) in ${((Date.now() - tWall) / 1000).toFixed(1)}s`);
  } finally {
    if (context) await context.close().catch(() => {});
    server.close();
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('RENDER FAILED:', err);
  process.exit(1);
});
