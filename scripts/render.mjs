// Renders the 3D scene frame-by-frame via window.renderAtTime(t) using headless
// Chromium (reusing an already-installed Chrome/Edge/Playwright binary — zero downloads),
// saves every PNG frame to ./frames, synthesizes synced stereo audio to ./output/audio.wav,
// and combines them into ./output/apex_drop_1080x1920_60fps.mp4 via FFmpeg.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

import { startStaticServer, ROOT } from './serve.mjs';
import { generateAudioWav } from './generate-audio.mjs';
import { DURATION, FPS, TOTAL_FRAMES, VIDEO_HEIGHT, VIDEO_WIDTH } from '../src/timeline.js';

const args = new Set(process.argv.slice(2));
const isPreview = args.has('--preview');
const noAudio = args.has('--no-audio');
const forceSoftware = args.has('--software');
const doClean = args.has('--clean');
const framesArg = process.argv.find((a) => a.startsWith('--frames='));
const formatArg = process.argv.find((a) => a.startsWith('--format='));
const captureFormat = formatArg && formatArg.split('=')[1] === 'jpeg' ? 'jpeg' : 'png';
const frameExt = captureFormat === 'jpeg' ? 'jpg' : 'png';
const limitFrames = framesArg ? Math.max(1, Number(framesArg.split('=')[1])) : TOTAL_FRAMES;

const FRAMES_DIR = path.join(ROOT, 'frames');
const OUTPUT_DIR = path.join(ROOT, 'output');
const PREVIEW_DIR = path.join(OUTPUT_DIR, 'preview');
const TMP_DIR = path.join(ROOT, '.tmp-render');
const AUDIO_PATH = path.join(OUTPUT_DIR, 'audio.wav');
const VIDEO_PATH = path.join(OUTPUT_DIR, 'apex_drop_1080x1920_60fps.mp4');

// Reuse existing installed browser binary (changes nothing outside this folder)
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
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser'
  );
  return candidates.find((p) => p && fs.existsSync(p)) || null;
}

async function launchBrowser(executablePath, useSoftware) {
  const gpuArgs = useSoftware
    ? [
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--ignore-gpu-blocklist',
      ]
    : [
        '--use-gl=angle',
        '--use-angle=d3d11',
        '--enable-webgl',
        '--enable-gpu-rasterization',
        '--ignore-gpu-blocklist',
      ];

  return chromium.launchPersistentContext(path.join(TMP_DIR, 'profile'), {
    headless: true,
    executablePath: executablePath || undefined,
    viewport: { width: VIDEO_WIDTH, height: VIDEO_HEIGHT },
    deviceScaleFactor: 1,
    args: [
      ...gpuArgs,
      '--disable-dev-shm-usage',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--disable-background-networking',
      '--mute-audio',
    ],
  });
}

async function waitForPageReady(page) {
  await page.waitForFunction(() => window.__SCENE_READY__ === true, { timeout: 30000 });
}

function checkFfmpeg() {
  const res = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' });
  if (res.status !== 0) {
    throw new Error('FFmpeg not found on PATH. Install FFmpeg or add it to PATH before rendering.');
  }
  return res.stdout.split(/\r?\n/)[0];
}

function cleanDir(dir) {
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  fs.mkdirSync(dir, { recursive: true });
}

async function main() {
  const startMs = Date.now();
  const exe = findBrowserExecutable();
  if (!exe) {
    throw new Error('No installed Chrome/Chromium/Edge binary found.');
  }
  const ffmpegLine = checkFfmpeg();
  console.log(`Browser: ${exe}`);
  console.log(`FFmpeg:  ${ffmpegLine}`);

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  fs.mkdirSync(TMP_DIR, { recursive: true });
  // Keep any temp files Chromium/Playwright spawns inside this project folder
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
      console.warn('GPU launch failed, retrying with SwiftShader software WebGL:', err.message);
      useSoftware = true;
      context = await launchBrowser(exe, true);
    }

    const page = context.pages()[0] || (await context.newPage());
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.goto(`${url}/?render=1`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    try {
      await waitForPageReady(page);
    } catch (err) {
      if (!useSoftware) {
        console.warn('GPU WebGL init failed, retrying with SwiftShader...');
        await context.close();
        useSoftware = true;
        context = await launchBrowser(exe, true);
        const p2 = context.pages()[0] || (await context.newPage());
        p2.on('pageerror', (e) => pageErrors.push(e.message));
        await p2.goto(`${url}/?render=1`, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await waitForPageReady(p2);
        return await captureLoop(p2, pageErrors, consoleErrors, startMs, useSoftware);
      }
      throw err;
    }

    await captureLoop(page, pageErrors, consoleErrors, startMs, useSoftware);
  } finally {
    if (context) await context.close().catch(() => {});
    server.close();
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
  }
}

async function captureLoop(page, pageErrors, consoleErrors, startMs, useSoftware) {
  const glInfo = await page.evaluate(() => {
    const c = document.getElementById('scene-canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return 'unknown';
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    return dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  });
  console.log(`WebGL Renderer (${useSoftware ? 'software' : 'gpu'}): ${glInfo}`);

  // Fast CDP screenshot avoids Playwright extra stability wait overhead per frame
  const cdp = await page.context().newCDPSession(page);

  async function captureFrameToFile(t, outFile) {
    const meta = await page.evaluate(
      (timeSec) =>
        new Promise((resolve) => {
          const info = window.renderAtTime(timeSec);
          requestAnimationFrame(() => resolve(info));
        }),
      t
    );
    const shotOpts =
      captureFormat === 'jpeg'
        ? { format: 'jpeg', quality: 96 }
        : { format: 'png', optimizeForSpeed: true };
    const { data } = await cdp.send('Page.captureScreenshot', shotOpts);
    fs.writeFileSync(outFile, Buffer.from(data, 'base64'));
    return meta;
  }

  if (isPreview) {
    cleanDir(PREVIEW_DIR);
    const keyTimes = [0.05, 1.35, 2.85, 4.92, 5.20, 7.20, 9.70, 10.22, 11.20];
    console.log(`Rendering ${keyTimes.length} preview keyframes to ${PREVIEW_DIR}...`);
    const t0 = Date.now();
    for (let i = 0; i < keyTimes.length; i++) {
      const kt = keyTimes[i];
      const file = path.join(PREVIEW_DIR, `preview_${String(i).padStart(2, '0')}_t${kt.toFixed(2)}.png`);
      const meta = await captureFrameToFile(kt, file);
      console.log(`  [${i + 1}/${keyTimes.length}] t=${kt.toFixed(2)}s  stage=${meta.stage}  leader=${meta.leader}`);
    }
    const elapsed = ((Date.now() - t0) / 1000).toFixed(2);
    console.log(`Preview complete in ${elapsed}s (${(Number(elapsed) / keyTimes.length).toFixed(2)}s/frame).`);
    if (pageErrors.length || consoleErrors.length) {
      console.warn('Browser errors:', { pageErrors, consoleErrors });
    }
    return;
  }

  if (doClean || !fs.existsSync(FRAMES_DIR)) {
    cleanDir(FRAMES_DIR);
  }
  const total = Math.min(limitFrames, TOTAL_FRAMES);
  console.log(`Capturing ${total} frames (${VIDEO_WIDTH}x${VIDEO_HEIGHT} @ ${FPS} fps, ${DURATION}s, format=${captureFormat})...`);

  const capStart = Date.now();
  for (let frame = 0; frame < total; frame++) {
    const t = frame / FPS;
    const outFile = path.join(FRAMES_DIR, `frame_${String(frame).padStart(5, '0')}.${frameExt}`);
    await captureFrameToFile(t, outFile);

    if (frame === 0 || (frame + 1) % 30 === 0 || frame === total - 1) {
      const elapsed = (Date.now() - capStart) / 1000;
      const rate = (frame + 1) / Math.max(0.01, elapsed);
      const eta = (total - frame - 1) / Math.max(0.01, rate);
      console.log(
        `  frame ${String(frame + 1).padStart(3, ' ')}/${total}  t=${t.toFixed(2)}s  ` +
          `${rate.toFixed(1)} fps  elapsed=${elapsed.toFixed(1)}s  eta=${eta.toFixed(1)}s`
      );
    }
  }

  if (pageErrors.length || consoleErrors.length) {
    console.warn('Browser errors encountered:', { pageErrors, consoleErrors });
  }

  // Synthesize synchronized stereo audio track
  const ffmpegArgs = [
    '-y',
    '-framerate', String(FPS),
    '-start_number', '0',
    '-i', path.join(FRAMES_DIR, `frame_%05d.${frameExt}`),
  ];

  if (!noAudio && total === TOTAL_FRAMES) {
    console.log('Synthesizing synced 48kHz stereo audio...');
    const audioInfo = generateAudioWav(AUDIO_PATH);
    console.log(`  audio: ${audioInfo.outPath} (${(audioInfo.bytes / 1024 / 1024).toFixed(2)} MB)`);
    ffmpegArgs.push('-i', AUDIO_PATH);
  }

  ffmpegArgs.push(
    '-frames:v', String(total),
    '-c:v', 'libx264',
    '-preset', 'medium',
    '-crf', '17',
    '-pix_fmt', 'yuv420p',
    '-r', String(FPS)
  );
  if (!noAudio && total === TOTAL_FRAMES) {
    ffmpegArgs.push('-c:a', 'aac', '-b:a', '192k', '-shortest');
  }
  ffmpegArgs.push('-movflags', '+faststart', VIDEO_PATH);

  console.log('Combining frames with FFmpeg...');
  execFileSync('ffmpeg', ffmpegArgs, { stdio: 'inherit' });

  const stat = fs.statSync(VIDEO_PATH);
  const totalSec = ((Date.now() - startMs) / 1000).toFixed(1);
  console.log(`\nDONE! Rendered ${VIDEO_PATH}`);
  console.log(`Size: ${(stat.size / 1024 / 1024).toFixed(2)} MB | Total wall time: ${totalSec}s`);

  // Verify final video metadata with ffprobe
  const probe = spawnSync(
    'ffprobe',
    [
      '-v', 'error',
      '-show_entries', 'stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt,nb_frames,duration',
      '-of', 'default=noprint_wrappers=1',
      VIDEO_PATH,
    ],
    { encoding: 'utf8' }
  );
  if (probe.status === 0) {
    console.log('\nffprobe verification:\n' + probe.stdout.trim());
  }
}

main().catch((err) => {
  console.error('RENDER FAILED:', err);
  process.exit(1);
});
