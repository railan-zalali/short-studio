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
const forceSoftware = has('--software');
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'config', 'config.json'), 'utf8'));
const W = cfg.video.width;
const H = cfg.video.height;
const FPS = Number(getOpt('--fps=', String(cfg.video.fps)));
const DURATION = cfg.video.duration;

const OUT_DIR = path.join(ROOT, 'output');
const STILLS_DIR = path.join(OUT_DIR, 'stills');
const STEM_PATH = path.join(OUT_DIR, 'stem-musik-sfx.wav');
const VIDEO_PATH = path.join(OUT_DIR, getOpt('--out=', 'hari-03-nasi-goreng-tektek.mp4'));
const CONTACT_PATH = path.join(OUT_DIR, 'contact-sheet.jpg');
const TMP_DIR = path.join(ROOT, '.tmp-render');

const DEFAULT_STILLS = [
  { name: '01_hook_frame0',      t: 0.00 },
  { name: '02_hook_follow',      t: 0.55 },
  { name: '03_hook_settle',      t: 1.85 },
  { name: '04_ots_gerobak',      t: 3.15 },
  { name: '05_macro_bumbu',      t: 5.35 },
  { name: '06_jet_burner_rise',  t: 8.10 },
  { name: '07_jet_300c_peak',    t: 9.25 },
  { name: '08_home_stove_wet',   t: 11.65 },
  { name: '09_side_toss_arc',    t: 14.35 },
  { name: '10_ecu_oil_mist',     t: 16.45 },
  { name: '11_vacuum_pre_ign',   t: 17.24 },
  { name: '12_hero_hitstop',     t: 17.34 },
  { name: '13_hero_flame_halo',  t: 18.10 },
  { name: '14_wok_hei_smoke',    t: 19.85 },
  { name: '15_breakdown_mid',    t: 22.10 },
  { name: '16_breakdown_full',   t: 23.60 },
  { name: '17_cta_api_bumbu',    t: 27.10 },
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

function buildContactSheet(videoPath, outPath) {
  // Clean 4x4 sequential keyframe sheet sampled across the full 28s video
  const res = spawnSync(
    'ffmpeg',
    [
      '-y', '-v', 'error',
      '-i', videoPath,
      '-vf', `fps=16/${DURATION},scale=360:640,tile=4x4:padding=8:margin=8:color=0x0d121a`,
      '-frames:v', '1',
      '-q:v', '3',
      outPath,
    ],
    { encoding: 'utf8' }
  );
  if (res.status !== 0) console.warn('contact-sheet warning:', res.stderr);
}

async function main() {
  const tWall = Date.now();
  const exe = findBrowser();
  if (!exe) throw new Error('No Chrome/Chromium/Edge binary found.');
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(TMP_DIR, { recursive: true });

  const { server, url } = await startStaticServer(ROOT, 0);
  let context;
  const pageErrors = [];
  const consoleErrors = [];

  try {
    let useSoftware = forceSoftware;
    try {
      context = await launchBrowser(exe, useSoftware);
    } catch (err) {
      if (useSoftware) throw err;
      console.warn('GPU launch failed, falling back to SwiftShader:', err.message);
      useSoftware = true;
      context = await launchBrowser(exe, true);
    }

    const page = context.pages()[0] || (await context.newPage());
    page.on('pageerror', (e) => pageErrors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });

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
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });

    async function captureFrame(t, fmt = 'png') {
      const meta = await page.evaluate(
        (ts) => new Promise((resolve) => {
          const info = window.renderAt(ts);
          requestAnimationFrame(() => requestAnimationFrame(() => resolve(info)));
        }),
        t
      );
      const { data } = await cdp.send('Page.captureScreenshot', {
        format: fmt,
        ...(fmt === 'jpeg' ? { quality: 95 } : { optimizeForSpeed: true }),
        captureBeyondViewport: true,
        clip: { x: 0, y: 0, width: W, height: H, scale: 1 },
      });
      return { buf: Buffer.from(data, 'base64'), meta };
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

    // Full MP4 render (stem audio + locked 30 fps H.264 yuv420p +faststart)
    console.log('Generating normalized 48 kHz stereo music + 3-layer SFX stem...');
    const stemInfo = generateStem(STEM_PATH);
    console.log(`  stem: ${stemInfo.outPath} (${(stemInfo.bytes / 1024 / 1024).toFixed(2)} MB)`);

    const totalFrames = Math.round(DURATION * FPS);
    const ffArgs = [
      '-y', '-v', 'error',
      '-f', 'image2pipe',
      '-framerate', String(FPS),
      '-c:v', 'png',
      '-i', '-',
      '-i', STEM_PATH,
      '-c:v', 'libx264',
      '-preset', 'medium',
      '-crf', '17',
      '-pix_fmt', 'yuv420p',
      '-r', String(FPS),
      '-c:a', 'aac',
      '-b:a', '192k',
      '-ar', '48000',
      '-ac', '2',
      '-af', 'loudnorm=I=-14:TP=-2.2:LRA=10',
      '-shortest',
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

    buildContactSheet(VIDEO_PATH, CONTACT_PATH);
    console.log(`Contact sheet: ${CONTACT_PATH}`);
    if (pageErrors.length || consoleErrors.length) {
      console.warn('Browser errors:', { pageErrors, consoleErrors });
    }
    const stat = fs.statSync(VIDEO_PATH);
    console.log(`\nDONE! ${VIDEO_PATH} (${(stat.size / 1024 / 1024).toFixed(2)} MB) in ${((Date.now() - tWall) / 1000).toFixed(1)}s`);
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
