// Renders all 7 weekday 12-second (1080x1920 @ 60fps) editorial coach shorts
// by reusing one headless Chromium instance and piping lossless PNG frames
// directly into FFmpeg stdin (zero bloated temp frame files written to disk).
//
// Usage:
//   node scripts/render-coach.mjs                # render all 7 days + preview sheet
//   node scripts/render-coach.mjs --preview      # render preview keyframes + contact sheet
//   node scripts/render-coach.mjs --day=monday   # render a single weekday
//   node scripts/render-coach.mjs --software     # force SwiftShader software WebGL

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { chromium } from 'playwright-core';

import { startStaticServer, ROOT } from './serve.mjs';
import { generateCoachAudioWav } from './generate-coach-audio.mjs';
import { DURATION, FPS, TOTAL_FRAMES, VIDEO_HEIGHT, VIDEO_WIDTH } from '../src/coach-timeline.js';

const args = new Set(process.argv.slice(2));
const isPreview = args.has('--preview');
const forceSoftware = args.has('--software');
const dayArg = process.argv.find((a) => a.startsWith('--day='));
const onlyDay = dayArg ? dayArg.split('=')[1].toLowerCase() : null;

const COACH_OUT = path.join(ROOT, 'output', 'coach');
const PREVIEW_DIR = path.join(COACH_OUT, 'preview');
const TMP_DIR = path.join(ROOT, '.tmp-coach-render');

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

async function launchBrowser(executablePath, useSoftware) {
  const gpuArgs = useSoftware
    ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
    : ['--use-gl=angle', '--use-angle=d3d11', '--enable-webgl', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'];

  return chromium.launchPersistentContext(path.join(TMP_DIR, useSoftware ? 'profile-sw' : 'profile'), {
    headless: true,
    executablePath,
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

function checkFfmpeg() {
  const res = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' });
  if (res.status !== 0) {
    throw new Error('FFmpeg not found on PATH.');
  }
  return res.stdout.split(/\r?\n/)[0];
}

function spawnFfmpegPipe(audioPath, outVideoPath) {
  const ffArgs = [
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'png',
    '-framerate', String(FPS),
    '-i', 'pipe:0',
    '-i', audioPath,
    '-frames:v', String(TOTAL_FRAMES),
    '-c:v', 'libx264',
    '-preset', 'medium',
    '-crf', '17',
    '-pix_fmt', 'yuv420p',
    '-r', String(FPS),
    '-c:a', 'aac',
    '-b:a', '192k',
    '-shortest',
    '-movflags', '+faststart',
    outVideoPath,
  ];
  const proc = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
  let stderr = '';
  proc.stderr.on('data', (chunk) => {
    stderr += chunk.toString();
    if (stderr.length > 8000) stderr = stderr.slice(-8000);
  });
  const done = new Promise((resolve, reject) => {
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`FFmpeg exited ${code}:\n${stderr.slice(-1500)}`));
    });
  });
  return { proc, done };
}

function writePipe(stream, buf) {
  return new Promise((resolve, reject) => {
    const ok = stream.write(buf, (err) => {
      if (err) reject(err);
    });
    if (ok) resolve();
    else stream.once('drain', resolve);
  });
}

function buildContactSheet(files, outPath, cols = 4) {
  const rows = Math.ceil(files.length / cols);
  const inputs = [];
  for (const f of files) inputs.push('-i', f);
  const scaleFilters = files.map((_, i) => `[${i}:v]scale=360:640[v${i}]`).join(';');
  const layoutParts = [];
  for (let i = 0; i < files.length; i++) {
    const c = i % cols;
    const r = Math.floor(i / cols);
    layoutParts.push(`${c * 360}_${r * 640}`);
  }
  const xstackInputs = files.map((_, i) => `[v${i}]`).join('');
  const filter = `${scaleFilters};${xstackInputs}xstack=inputs=${files.length}:layout=${layoutParts.join('|')}:fill=0x0b0e14[out]`;
  execFileSync('ffmpeg', ['-y', ...inputs, '-filter_complex', filter, '-map', '[out]', '-q:v', '3', outPath], {
    stdio: 'pipe',
  });
}

async function main() {
  const startAll = Date.now();
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'coach-lines.json'), 'utf8'));
  const targetDays = onlyDay
    ? cfg.days.filter((d) => d.slug === onlyDay || d.day.toLowerCase() === onlyDay)
    : cfg.days;

  if (targetDays.length === 0) {
    throw new Error(`No matching weekday for --day=${onlyDay}`);
  }

  const exe = findBrowserExecutable();
  if (!exe) throw new Error('No Chrome/Chromium/Edge binary found.');
  console.log(`Browser: ${exe}`);
  console.log(`FFmpeg:  ${checkFfmpeg()}`);

  fs.mkdirSync(COACH_OUT, { recursive: true });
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
      useSoftware = true;
      context = await launchBrowser(exe, true);
    }

    let page = context.pages()[0] || (await context.newPage());
    page.on('pageerror', (e) => pageErrors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });

    await page.goto(`${url}/coach.html?render=1&day=${targetDays[0].slug}`, {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    });
    try {
      await page.waitForFunction(() => window.__SCENE_READY__ === true, { timeout: 30000 });
    } catch {
      if (!useSoftware) {
        await context.close();
        useSoftware = true;
        context = await launchBrowser(exe, true);
        page = context.pages()[0] || (await context.newPage());
        page.on('pageerror', (e) => pageErrors.push(e.message));
        await page.goto(`${url}/coach.html?render=1&day=${targetDays[0].slug}`, {
          waitUntil: 'domcontentloaded',
          timeout: 30000,
        });
        await page.waitForFunction(() => window.__SCENE_READY__ === true, { timeout: 30000 });
      } else {
        throw new Error('Scene failed to become ready.');
      }
    }

    const glInfo = await page.evaluate(() => {
      const c = document.getElementById('coach-canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return 'unknown';
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      return dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    });
    console.log(`WebGL (${useSoftware ? 'software' : 'gpu'}): ${glInfo}`);

    const cdp = await page.context().newCDPSession(page);

    async function captureFrameBuffer(t) {
      await page.evaluate(
        (timeSec) =>
          new Promise((resolve) => {
            window.renderAtTime(timeSec);
            requestAnimationFrame(() => resolve());
          }),
        t
      );
      const { data } = await cdp.send('Page.captureScreenshot', {
        format: 'png',
        optimizeForSpeed: true,
      });
      return Buffer.from(data, 'base64');
    }

    if (isPreview) {
      fs.rmSync(PREVIEW_DIR, { recursive: true, force: true });
      fs.mkdirSync(PREVIEW_DIR, { recursive: true });
      const daySheets = [];
      for (const d of targetDays) {
        await page.evaluate((slug) => window.setDay(slug), d.slug);
        const buf = await captureFrameBuffer(8.4);
        const fp = path.join(PREVIEW_DIR, `${String(d.index).padStart(2, '0')}_${d.slug}_t8.40.png`);
        fs.writeFileSync(fp, buf);
        daySheets.push(fp);
        console.log(`Preview saved: ${path.basename(fp)}`);
      }
      // Also capture progression frames for Monday (t=0.05, t=2.2, t=4.6, t=11.5)
      await page.evaluate(() => window.setDay('monday'));
      const progTimes = [0.05, 2.2, 4.6, 11.5];
      const progFiles = [];
      for (const pt of progTimes) {
        const fp = path.join(PREVIEW_DIR, `prog_monday_t${pt.toFixed(2)}.png`);
        fs.writeFileSync(fp, await captureFrameBuffer(pt));
        progFiles.push(fp);
      }
      const sheetPath = path.join(COACH_OUT, 'preview_sheet.jpg');
      buildContactSheet([...daySheets, ...progFiles].slice(0, 8), sheetPath, 4);
      console.log(`Contact sheet: ${sheetPath}`);
      if (daySheets.length === 7) {
        const weekSheet = path.join(COACH_OUT, 'week_sheet.jpg');
        buildContactSheet(daySheets, weekSheet, 4);
        console.log(`Week sheet:    ${weekSheet}`);
      }
      if (pageErrors.length || consoleErrors.length) {
        console.warn('Browser errors:', { pageErrors, consoleErrors });
      }
      return;
    }

    // Full 60fps MP4 render loop across all requested weekdays
    for (const d of targetDays) {
      const tDay = Date.now();
      const wavPath = path.join(TMP_DIR, `${d.slug}.wav`);
      const outVideo = path.join(COACH_OUT, d.file);

      console.log(`\n[${d.index}/7] ${d.day} -> ${outVideo}`);
      generateCoachAudioWav(d, wavPath);
      await page.evaluate((slug) => window.setDay(slug), d.slug);

      const { proc, done } = spawnFfmpegPipe(wavPath, outVideo);
      for (let f = 0; f < TOTAL_FRAMES; f++) {
        const t = f / FPS;
        const buf = await captureFrameBuffer(t);
        await writePipe(proc.stdin, buf);
        if (f === 0 || (f + 1) % 180 === 0 || f === TOTAL_FRAMES - 1) {
          const el = (Date.now() - tDay) / 1000;
          const rate = (f + 1) / Math.max(0.01, el);
          console.log(`  frame ${String(f + 1).padStart(3, ' ')}/${TOTAL_FRAMES}  ${rate.toFixed(1)} fps  elapsed=${el.toFixed(1)}s`);
        }
      }
      proc.stdin.end();
      await done;
      fs.rmSync(wavPath, { force: true });

      const sizeMb = (fs.statSync(outVideo).size / 1024 / 1024).toFixed(2);
      console.log(`  done ${d.file}: ${sizeMb} MB in ${((Date.now() - tDay) / 1000).toFixed(1)}s`);
    }

    if (pageErrors.length || consoleErrors.length) {
      console.warn('Browser errors:', { pageErrors, consoleErrors });
    }

    const totalSec = ((Date.now() - startAll) / 1000).toFixed(1);
    console.log(`\nALL DONE in ${totalSec}s! Outputs in ${COACH_OUT}`);
  } finally {
    if (context) await context.close().catch(() => {});
    server.close();
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('COACH RENDER FAILED:', err);
  process.exit(1);
});
