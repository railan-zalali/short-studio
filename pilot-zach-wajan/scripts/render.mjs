// Deterministic Playwright + FFmpeg renderer for pilot-zach-wajan (1080x1920, 9:16).
// Reuses already-installed Playwright Chromium / Edge binary (zero downloads).
//
// Examples:
//   node scripts/render.mjs --stills
//   node scripts/render.mjs --stills --times=1.1,4.0,7.5,10.8,16.5,22.0 --safe
//   node scripts/render.mjs --bench
//   node scripts/render.mjs --fps=30
//   node scripts/render.mjs --fps=60

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { startStaticServer, ROOT } from './serve.mjs';
import { generateAudioWav } from './generate-audio.mjs';
import { DURATION } from '../src/shots.js';
import { VIDEO_HEIGHT, VIDEO_WIDTH } from '../src/anim.js';

const args = process.argv.slice(2);
const has = (flag) => args.includes(flag);
const getOpt = (prefix, fallback = null) => {
  const found = args.find((a) => a.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
};

const isStills = has('--stills');
const isBench = has('--bench');
const showSafe = has('--safe');
const noAudio = has('--no-audio');
const forceSoftware = has('--software');
const fps = Number(getOpt('--fps=', '30'));
const format = getOpt('--format=', 'png') === 'jpeg' ? 'jpeg' : 'png';
const timesArg = getOpt('--times=', null);
const limitFramesArg = getOpt('--frames=', null);
const outName = getOpt('--out=', 'pilot-zach-wajan-v2.mp4');

const OUTPUT_DIR = path.join(ROOT, 'output');
const STILLS_DIR = path.join(OUTPUT_DIR, 'stills-v2');
const AUDIO_PATH = path.join(OUTPUT_DIR, 'audio-v2.wav');
const VIDEO_PATH = path.join(OUTPUT_DIR, outName);
const TMP_DIR = path.join(ROOT, '.tmp-render');

// Curated key-frames across all 7 V2 shots (OTS hook, release, follow-cam, knock, laser-slice, cutaway, hitstop, CoM bounce, crack, pierce-through, CTA)
const DEFAULT_STILLS = [
  { name: '01_hook_ots', t: 0.45 },
  { name: '02_hook_release', t: 1.98 },
  { name: '03_follow_cam', t: 3.15 },
  { name: '04_misconception_knock', t: 5.34 },
  { name: '05_laser_slice', t: 7.65 },
  { name: '06_cutaway_numbers', t: 10.45 },
  { name: '07_impact_hitstop', t: 12.20 },
  { name: '08_com_ricochet', t: 12.75 },
  { name: '09_iron_crack_close', t: 14.70 },
  { name: '10_wrist_sting', t: 15.60 },
  { name: '11_pot_pierce_exit', t: 17.90 },
  { name: '12_pot_knockback', t: 18.55 },
  { name: '13_cta_hero', t: 21.65 },
  { name: '14_cta_end', t: 22.28 },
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

async function launchBrowser(executablePath, useSoftware) {
  const glArgs = useSoftware
    ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
    : ['--use-gl=angle', '--use-angle=d3d11', '--enable-webgl', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'];
  return chromium.launchPersistentContext(path.join(TMP_DIR, 'profile'), {
    headless: true,
    executablePath: executablePath || undefined,
    viewport: { width: VIDEO_WIDTH, height: VIDEO_HEIGHT },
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
  const ffCheck = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' });
  if (ffCheck.status !== 0) throw new Error('FFmpeg not found on PATH.');

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  fs.mkdirSync(TMP_DIR, { recursive: true });
  process.env.TMP = TMP_DIR;
  process.env.TEMP = TMP_DIR;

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
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });

    const query = `render=1${showSafe ? '&safe=1' : ''}`;
    await page.goto(`${url}/?${query}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => window.__SCENE_READY__ === true, { timeout: 45000 });

    const glInfo = await page.evaluate(() => {
      const c = document.getElementById('scene-canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return 'unknown';
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      return dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    });
    console.log(`Browser: ${exe}`);
    console.log(`WebGL (${useSoftware ? 'software' : 'gpu'}): ${glInfo}`);

    const cdp = await page.context().newCDPSession(page);

    async function captureFrame(t, fmt = format) {
      const info = await page.evaluate(
        (timeSec) =>
          new Promise((resolve) => {
            const meta = window.renderAt(timeSec);
            // Wait 2 rAFs so DOM caption layout & WebGL swap both flush deterministically before screenshot
            requestAnimationFrame(() => requestAnimationFrame(() => resolve(meta)));
          }),
        t
      );
      const opts = fmt === 'jpeg' ? { format: 'jpeg', quality: 95 } : { format: 'png', optimizeForSpeed: true };
      const { data } = await cdp.send('Page.captureScreenshot', opts);
      return { buf: Buffer.from(data, 'base64'), info };
    }

    if (isBench) {
      const samples = [1.0, 4.2, 7.5, 10.75, 16.25, 22.0];
      const timesMs = [];
      for (const s of samples) {
        const t0 = Date.now();
        await captureFrame(s, 'png');
        const dt = Date.now() - t0;
        timesMs.push(dt);
        console.log(`  bench t=${s.toFixed(2)}s -> ${dt} ms`);
      }
      const avg = timesMs.reduce((a, b) => a + b, 0) / timesMs.length;
      console.log(`Average: ${avg.toFixed(1)} ms/frame | Est 30fps (${DURATION * 30}f): ${((avg * DURATION * 30) / 1000).toFixed(1)}s | Est 60fps (${DURATION * 60}f): ${((avg * DURATION * 60) / 1000).toFixed(1)}s`);
      return;
    }

    if (isStills) {
      fs.mkdirSync(STILLS_DIR, { recursive: true });
      const list = timesArg
        ? timesArg.split(',').map((s, i) => ({ name: `custom_${String(i + 1).padStart(2, '0')}_t${Number(s).toFixed(2)}`, t: Number(s) }))
        : DEFAULT_STILLS;
      console.log(`Rendering ${list.length} stills to ${STILLS_DIR}...`);
      for (const item of list) {
        const t0 = Date.now();
        const { buf, info } = await captureFrame(item.t, 'png');
        const file = path.join(STILLS_DIR, `${item.name}.png`);
        fs.writeFileSync(file, buf);
        console.log(`  [${item.name}] t=${item.t.toFixed(2)}s shot=${info.shot} cap="${info.caption}" (${Date.now() - t0} ms)`);
      }
      if (pageErrors.length || consoleErrors.length) {
        console.warn('Browser errors:', { pageErrors, consoleErrors });
      }
      return;
    }

    // Full video render via image2pipe -> FFmpeg (no giant frames/ folder spill!)
    const totalFrames = limitFramesArg ? Math.min(Number(limitFramesArg), Math.round(DURATION * fps)) : Math.round(DURATION * fps);
    if (!noAudio && totalFrames === Math.round(DURATION * fps)) {
      console.log('Synthesizing synced 48 kHz stereo procedural audio...');
      const aInfo = generateAudioWav(AUDIO_PATH);
      console.log(`  audio: ${aInfo.outPath} (${(aInfo.bytes / 1024 / 1024).toFixed(2)} MB)`);
    }

    const ffArgs = [
      '-y',
      '-v', 'error',
      '-f', 'image2pipe',
      '-framerate', String(fps),
      '-c:v', format === 'jpeg' ? 'mjpeg' : 'png',
      '-i', '-',
    ];
    if (!noAudio && totalFrames === Math.round(DURATION * fps)) {
      ffArgs.push('-i', AUDIO_PATH);
    }
    ffArgs.push(
      '-c:v', 'libx264',
      '-preset', 'medium',
      '-crf', '17',
      '-pix_fmt', 'yuv420p',
      '-r', String(fps)
    );
    if (!noAudio && totalFrames === Math.round(DURATION * fps)) {
      ffArgs.push('-af', 'apad,loudnorm=I=-14:TP=-1.5:LRA=11', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest');
    }
    ffArgs.push('-movflags', '+faststart', VIDEO_PATH);

    console.log(`Rendering ${totalFrames} frames (${VIDEO_WIDTH}x${VIDEO_HEIGHT} @ ${fps} fps, ${DURATION}s, format=${format}) -> ${VIDEO_PATH}`);
    const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] });
    const ffClose = new Promise((resolve, reject) => {
      ff.once('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`))));
      ff.once('error', reject);
    });

    const capStart = Date.now();
    for (let i = 0; i < totalFrames; i++) {
      const t = i / fps;
      const { buf } = await captureFrame(t, format);
      if (!ff.stdin.write(buf)) {
        await new Promise((r) => ff.stdin.once('drain', r));
      }
      if (i === 0 || (i + 1) % 30 === 0 || i === totalFrames - 1) {
        const elapsed = (Date.now() - capStart) / 1000;
        const rate = (i + 1) / Math.max(0.01, elapsed);
        const eta = (totalFrames - i - 1) / Math.max(0.01, rate);
        console.log(
          `  frame ${String(i + 1).padStart(4, ' ')}/${totalFrames}  t=${t.toFixed(2)}s  ` +
            `${rate.toFixed(2)} fps  elapsed=${elapsed.toFixed(1)}s  eta=${eta.toFixed(1)}s`
        );
      }
    }
    ff.stdin.end();
    await ffClose;

    if (pageErrors.length || consoleErrors.length) {
      console.warn('Browser errors:', { pageErrors, consoleErrors });
    }

    const stat = fs.statSync(VIDEO_PATH);
    console.log(`\nDONE! ${VIDEO_PATH} (${(stat.size / 1024 / 1024).toFixed(2)} MB) in ${((Date.now() - tWall) / 1000).toFixed(1)}s`);

    const probe = spawnSync(
      'ffprobe',
      [
        '-v', 'error',
        '-show_entries', 'format=duration,size,bit_rate:stream=codec_type,codec_name,width,height,r_frame_rate,avg_frame_rate,pix_fmt,sample_rate,channels,nb_frames,duration',
        '-of', 'default=noprint_wrappers=1',
        VIDEO_PATH,
      ],
      { encoding: 'utf8' }
    );
    if (probe.status === 0) {
      console.log('\nffprobe:\n' + probe.stdout.trim());
    }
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
