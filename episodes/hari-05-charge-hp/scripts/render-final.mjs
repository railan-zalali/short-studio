// Deterministic Playwright image2pipe -> FFmpeg renderer for Hari 5 v3 Final (Infinite Loop).
// Outputs hari-05-charge-hp-final.mp4 + contact-sheet-final.jpg WITHOUT overwriting old MP4!
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawn, spawnSync } from 'node:child_process';
import { startStaticServer, EPISODE_ROOT, WORKSPACE_ROOT } from './serve.mjs';
import { generateAllAudio } from './generate-audio-v3.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(path.join(WORKSPACE_ROOT, 'node_modules', 'playwright-core'));

const cfg = JSON.parse(fs.readFileSync(path.join(EPISODE_ROOT, 'config', 'config.json'), 'utf8'));
const W = cfg.video.width;
const H = cfg.video.height;
const FPS = cfg.video.fps;
const TOTAL_FRAMES = cfg.video.totalFrames || Math.round(cfg.video.duration * FPS);
const EXACT_DUR = (TOTAL_FRAMES / FPS).toFixed(6);

const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const isStills = has('--stills');
const showSafe = has('--safe');
const forceSoftware = has('--software');
const skipAudio = has('--skip-audio');

const TMP_DIR = path.join(EPISODE_ROOT, '.tmp-render-v3');
const STILLS_DIR = path.join(EPISODE_ROOT, 'qa', 'stills-v3');
const MASTER_AUDIO = path.join(EPISODE_ROOT, 'audio', 'master_mix_v3.wav');
const VIDEO_PATH = path.join(EPISODE_ROOT, 'hari-05-charge-hp-final.mp4');
const SHEET_PATH = path.join(EPISODE_ROOT, 'contact-sheet-final.jpg');

const PREVIEW_SHOTS = [
  { name: '01_hook_f0', t: 0.00 },
  { name: '02_hook_surge', t: 1.15 },
  { name: '03_hook_slam80', t: 1.72 },
  { name: '04_graph_mid', t: 3.90 },
  { name: '05_graph_brake', t: 6.15 },
  { name: '06_phone_open', t: 8.35 },
  { name: '07_laser_slice', t: 9.45 },
  { name: '08_breakdown_4', t: 11.45 },
  { name: '09_ion_flow_a', t: 13.75 },
  { name: '10_ion_flow_b', t: 15.85 },
  { name: '11_anode_full', t: 17.65 },
  { name: '12_force_charge', t: 18.85 },
  { name: '13_dendrite_hit', t: 19.35 },
  { name: '14_dendrite_arc', t: 21.45 },
  { name: '15_sep_12um', t: 23.45 },
  { name: '16_loop_cta', t: 26.55 },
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
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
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

    await page.goto(`${url}/index.html${showSafe ? '?safe=1' : ''}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => window.__SCENE_READY__ === true, { timeout: 45000 });

    const glInfo = await page.evaluate(() => {
      const c = document.getElementById('scene-canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return 'unknown';
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      return dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    });
    console.log(`WebGL (${useSoftware ? 'software' : 'gpu'}): ${glInfo}`);

    const cdp = await page.context().newCDPSession(page);

    async function captureFrame(t, fmt = 'png') {
      const info = await page.evaluate(
        (timeSec) => new Promise((res) => {
          const meta = window.renderAt(timeSec);
          requestAnimationFrame(() => requestAnimationFrame(() => res(meta)));
        }),
        t
      );
      const opts = fmt === 'jpeg' ? { format: 'jpeg', quality: 95 } : { format: 'png', optimizeForSpeed: true };
      const { data } = await cdp.send('Page.captureScreenshot', opts);
      return { buf: Buffer.from(data, 'base64'), info };
    }

    if (isStills) {
      fs.mkdirSync(STILLS_DIR, { recursive: true });
      console.log(`Capturing ${PREVIEW_SHOTS.length} preview stills to ${STILLS_DIR}...`);
      for (const s of PREVIEW_SHOTS) {
        const { buf, info } = await captureFrame(s.t, 'png');
        fs.writeFileSync(path.join(STILLS_DIR, `${s.name}.png`), buf);
        console.log(`  [${s.name}] t=${s.t.toFixed(2)}s shot=${info.shot} cap="${info.caption}"`);
      }
      const tileArgs = ['-y', '-v', 'error'];
      for (const s of PREVIEW_SHOTS) tileArgs.push('-i', path.join(STILLS_DIR, `${s.name}.png`));
      const filterStr =
        PREVIEW_SHOTS.map((_, i) => `[${i}:v]scale=270:480[v${i}]`).join(';') + ';' +
        PREVIEW_SHOTS.map((_, i) => `[v${i}]`).join('') +
        'xstack=inputs=16:layout=0_0|270_0|540_0|810_0|0_480|270_480|540_480|810_480|0_960|270_960|540_960|810_960|0_1440|270_1440|540_1440|810_1440[out]';
      tileArgs.push('-filter_complex', filterStr, '-map', '[out]', '-q:v', '3', SHEET_PATH);
      spawnSync('ffmpeg', tileArgs, { stdio: 'inherit' });
      console.log(`Contact sheet saved: ${SHEET_PATH}`);
      return;
    }

    if (!skipAudio || !fs.existsSync(MASTER_AUDIO)) {
      console.log('Generating loop-wrapped stem + mastered 48 kHz stereo audio mix...');
      generateAllAudio();
    }

    const ffArgs = [
      '-y', '-v', 'error',
      '-f', 'image2pipe',
      '-framerate', String(FPS),
      '-c:v', 'png',
      '-i', '-',
      '-i', MASTER_AUDIO,
      '-map', '0:v:0',
      '-map', '1:a:0',
      '-frames:v', String(TOTAL_FRAMES),
      '-t', EXACT_DUR,
      '-af', `apad=whole_dur=${EXACT_DUR},atrim=0:${EXACT_DUR},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=0.006:curve=hsin,afade=t=out:st=${(Number(EXACT_DUR) - 0.008).toFixed(6)}:d=0.008:curve=hsin`,
      '-c:v', 'libx264',
      '-preset', 'medium',
      '-crf', '17',
      '-pix_fmt', 'yuv420p',
      '-r', String(FPS),
      '-c:a', 'aac',
      '-b:a', '256k',
      '-ar', '48000',
      '-ac', '2',
      '-movflags', '+faststart',
      VIDEO_PATH,
    ];

    console.log(`Rendering ${TOTAL_FRAMES} frames (${W}x${H} @ ${FPS} fps, exact=${EXACT_DUR}s) -> ${VIDEO_PATH}`);
    const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] });
    const ffClose = new Promise((resolve, reject) => {
      ff.once('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`))));
      ff.once('error', reject);
    });

    const capStart = Date.now();
    for (let i = 0; i < TOTAL_FRAMES; i++) {
      const t = i / FPS;
      const { buf } = await captureFrame(t, 'png');
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      if (i === 0 || (i + 1) % 60 === 0 || i === TOTAL_FRAMES - 1) {
        const el = (Date.now() - capStart) / 1000;
        const rate = (i + 1) / Math.max(0.01, el);
        const eta = (TOTAL_FRAMES - i - 1) / Math.max(0.01, rate);
        console.log(`  frame ${String(i + 1).padStart(3, ' ')}/${TOTAL_FRAMES} t=${t.toFixed(2)}s ${rate.toFixed(2)} fps elapsed=${el.toFixed(1)}s eta=${eta.toFixed(1)}s`);
      }
    }
    ff.stdin.end();
    await ffClose;

    if (pageErrors.length || consoleErrors.length) console.warn('Browser errors:', { pageErrors, consoleErrors });
    else console.log('Console/page errors: 0');

    // Rebuild final 4x4 contact sheet directly from encoded MP4!
    const tmpSheetDir = path.join(TMP_DIR, 'sheet');
    fs.mkdirSync(tmpSheetDir, { recursive: true });
    PREVIEW_SHOTS.forEach((s, idx) => {
      spawnSync('ffmpeg', ['-y', '-v', 'error', '-ss', String(s.t), '-i', VIDEO_PATH, '-frames:v', '1', path.join(tmpSheetDir, `k${idx}.png`)]);
    });
    const tArgs = ['-y', '-v', 'error'];
    PREVIEW_SHOTS.forEach((_, i) => tArgs.push('-i', path.join(tmpSheetDir, `k${i}.png`)));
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
