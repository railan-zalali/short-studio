// Self-contained Playwright + FFmpeg Pass-2 VO renderer for Hari 2 (1080x1920 @ 30 fps)
// Reuses existing root node_modules/playwright-core + already-installed Chromium (zero installs, zero root edits).
// NEVER overwrites Pass-1 (hari-02-planet-bumi-bulan.mp4); outputs hari-02-planet-bumi-bulan-vo.mp4!
//
// Usage:
//   node scripts/render.mjs --stills [--safe]
//   node scripts/render.mjs --audio-only        (builds stem + verifies VO duck mix & loudnorm targets)
//   node scripts/render.mjs --bench
//   node scripts/render.mjs                     (full Pass-2 VO MP4 + stem + two-pass -14 LUFS loudnorm!)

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
const VO_PATH = path.join(EP_ROOT, CONFIG.audio.voSource || 'audio/vo_timed.wav');
const VIDEO_PATH = path.join(EP_ROOT, 'hari-02-planet-bumi-bulan-vo.mp4');
const STILLS_DIR = path.join(EP_ROOT, 'qa', 'stills');
const QA_DIR = path.join(EP_ROOT, 'qa');
const TMP_DIR = path.join(EP_ROOT, '.tmp-render');

const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const isStills = has('--stills');
const isAudioOnly = has('--audio-only');
const isBench = has('--bench');
const showSafe = has('--safe');
const forceSoftware = has('--software');

const cues = CONFIG.timeline.cues || {};
const KEY_STILLS = [
  { name: '01_frame0_hook', t: 0.00 },
  { name: '02_hook_locked', t: (cues.hookLock ?? 0.85) + 0.25 },
  { name: '03_hook_ghosts', t: 3.45 },
  { name: '04_jupiter_scale', t: (cues.jupRatio ?? 8.98) + 0.35 },
  { name: '05_jupiter_11x', t: (cues.jupBracket ?? 10.52) + 0.25 },
  { name: '06_graph_mid', t: (cues.graphAvgLine ?? 13.45) + 0.55 },
  { name: '07_graph_apogee', t: (cues.graphHintIn ?? 15.88) + 0.35 },
  { name: '08_stack_inner', t: 19.38 },
  { name: '09_vacuum_pre_jup', t: CONFIG.timeline.vacuumBeat.start + 0.04 },
  { name: '10_jupiter_slam', t: CONFIG.timeline.vacuumBeat.end + 0.05 },
  { name: '11_stack_saturn', t: 21.45 },
  { name: '12_stack_neptune_spare', t: (cues.sparePill ?? 23.86) + 0.20 },
  { name: '13_macro_earth_slip', t: (cues.slipHeroPill ?? 26.18) + 0.25 },
  { name: '14_macro_4640km', t: (cues.slipSplitLabels ?? 28.72) + 0.45 },
  { name: '15_pullback_summary', t: (cues.summaryIn ?? 31.10) + 0.55 },
  { name: '16_loop_end', t: DURATION - 1 / FPS },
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

function readPngSize(buf) {
  if (buf.length < 24 || buf[0] !== 0x89 || buf[1] !== 0x50) return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function measureLoudnormPass1(wavPath, targetI, targetTP) {
  const res = spawnSync(
    'ffmpeg',
    [
      '-hide_banner', '-i', wavPath,
      '-af', `loudnorm=I=${targetI}:TP=${targetTP}:LRA=11:print_format=json`,
      '-f', 'null', '-',
    ],
    { encoding: 'utf8' }
  );
  const txt = `${res.stderr || ''}\n${res.stdout || ''}`;
  const m = txt.match(/\{[\s\S]*"input_i"[\s\S]*?\}/);
  if (!m) throw new Error(`Failed loudnorm pass 1: ${txt.slice(-400)}`);
  return JSON.parse(m[0]);
}

function buildDuckedMixWav(stemPath, voPath, outMixWav, outBedDuckedWav, outVoPreWav) {
  // Gentle 2.2 kHz presence pocket for crisp Indonesian VO + calibrated sidechain ducking
  // Targets VO +6..+9 dB over ducked bed during active speech, while SFX pocket (23.81..24.63s) blooms full!
  const fc = [
    `[0:a]aresample=48000,equalizer=f=2200:t=q:w=1.2:g=-4.0,volume=1.06[bed]`,
    `[1:a]aresample=48000,pan=stereo|c0=c0|c1=c0,highpass=f=70,volume=1.06,asplit=3[vo_sc][vo_mix][vo_ref]`,
    `[bed][vo_sc]sidechaincompress=threshold=0.105:ratio=2.0:attack=15:release=240:makeup=1,asplit=2[bed_duck][bed_ref]`,
    `[bed_duck][vo_mix]amix=inputs=2:normalize=0:dropout_transition=0,atrim=0:${DURATION.toFixed(4)}[mix]`,
  ].join(';');

  const r = spawnSync(
    'ffmpeg',
    [
      '-y', '-v', 'error',
      '-i', stemPath,
      '-i', voPath,
      '-filter_complex', fc,
      '-map', '[mix]', '-c:a', 'pcm_s16le', '-ar', '48000', '-ac', '2', outMixWav,
      '-map', '[bed_ref]', '-c:a', 'pcm_s16le', '-ar', '48000', '-ac', '2', outBedDuckedWav,
      '-map', '[vo_ref]', '-c:a', 'pcm_s16le', '-ar', '48000', '-ac', '2', outVoPreWav,
    ],
    { encoding: 'utf8' }
  );
  if (r.status !== 0) throw new Error(`ffmpeg mix failed: ${r.stderr}`);
}

function measureVoOverBedDb(voWav, bedWav) {
  const py = `
import json, wave, numpy as np
def load(p):
    with wave.open(p, 'rb') as w:
        sr = w.getframerate(); ch = w.getnchannels()
        d = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32)/32768.0
        if ch > 1: d = d.reshape(-1, ch).mean(axis=1)
    return sr, d
sr, vo = load(r'''${voWav}''')
_, bed = load(r'''${bedWav}''')
n = min(len(vo), len(bed)); hop = int(sr*0.02); nf = n // hop
vr = np.sqrt(np.mean(vo[:nf*hop].reshape(nf, hop)**2, axis=1))
br = np.sqrt(np.mean(bed[:nf*hop].reshape(nf, hop)**2, axis=1))
vdb = 20*np.log10(np.maximum(vr, 1e-9))
bdb = 20*np.log10(np.maximum(br, 1e-9))
active = vdb > -30.0
vo_rms = float(20*np.log10(np.sqrt(np.mean(vr[active]**2))))
bed_rms = float(20*np.log10(np.sqrt(np.mean(br[active]**2))))
# Also measure pure stem vacuum drop vs pre-riser vs slam
print(json.dumps({"voActiveRmsDb": round(vo_rms,2), "bedDuckedActiveRmsDb": round(bed_rms,2), "voOverBedDb": round(vo_rms-bed_rms,2), "activeSpeechSec": round(float(active.sum()*0.02),2)}))
`;
  const r = spawnSync('python', ['-c', py], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`measureVoOverBedDb failed: ${r.stderr}`);
  return JSON.parse(r.stdout.trim());
}

function measureVacuumJump(stemPath, vacStart, vacEnd, jupLock) {
  const py = `
import json, wave, numpy as np
with wave.open(r'''${stemPath}''', 'rb') as w:
    sr = w.getframerate(); ch = w.getnchannels()
    d = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32)/32768.0
    if ch > 1: d = d.reshape(-1, ch).mean(axis=1)
def seg_db(a, b):
    s = d[max(0,int(a*sr)):min(len(d),int(b*sr))]
    return round(float(20*np.log10(max(1e-9, np.sqrt(np.mean(s**2))))), 2)
pre = seg_db(${vacStart - 0.25}, ${vacStart - 0.02})
vac = seg_db(${vacStart + 0.015}, ${vacEnd - 0.01})
slam = seg_db(${jupLock}, ${jupLock + 0.28})
print(json.dumps({"preRiserDb": pre, "vacuumDb": vac, "slamDb": slam, "dropDb": round(vac-pre,2), "jumpDb": round(slam-vac,2)}))
`;
  const r = spawnSync('python', ['-c', py], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`measureVacuumJump failed: ${r.stderr}`);
  return JSON.parse(r.stdout.trim());
}

function buildAudioPipeline() {
  fs.mkdirSync(TMP_DIR, { recursive: true });
  fs.mkdirSync(QA_DIR, { recursive: true });
  if (!fs.existsSync(VO_PATH)) throw new Error(`VO file missing: ${VO_PATH}`);

  console.log('1/4 Generating 48 kHz stereo music + 3-layer SFX stem...');
  const aInfo = generateAudioStem(STEM_PATH);
  console.log(`    stem: ${aInfo.outPath} (${aInfo.duration}s, ${(aInfo.bytes / 1024 / 1024).toFixed(2)} MB)`);

  const vac = CONFIG.timeline.vacuumBeat;
  const vacStats = measureVacuumJump(STEM_PATH, vac.start, vac.end, vac.end);
  console.log(`    vacuum check (stem): pre=${vacStats.preRiserDb} dBFS -> vac=${vacStats.vacuumDb} dBFS (${vacStats.dropDb} dB) -> slam=${vacStats.slamDb} dBFS (+${vacStats.jumpDb} dB)`);

  console.log('2/4 Mixing VO + sidechain-ducked stem (2.2 kHz pocket)...');
  const tmpMix = path.join(TMP_DIR, 'mix_raw.wav');
  const tmpBed = path.join(TMP_DIR, 'bed_ducked.wav');
  const tmpVo = path.join(TMP_DIR, 'vo_ref.wav');
  buildDuckedMixWav(STEM_PATH, VO_PATH, tmpMix, tmpBed, tmpVo);

  const duckStats = measureVoOverBedDb(tmpVo, tmpBed);
  console.log(`    duck audit: VO=${duckStats.voActiveRmsDb} dB | bed=${duckStats.bedDuckedActiveRmsDb} dB | diff=+${duckStats.voOverBedDb} dB (target +6..+9 dB)`);

  const targetI = CONFIG.audio.mp4TargetLufs ?? -14.0;
  const targetTP = CONFIG.audio.mp4TargetTruePeak ?? -1.8;
  const ln = measureLoudnormPass1(tmpMix, targetI, targetTP);
  const loudnormFilter =
    `loudnorm=I=${targetI}:TP=${targetTP}:LRA=11` +
    `:measured_I=${ln.input_i}:measured_TP=${ln.input_tp}:measured_LRA=${ln.input_lra}` +
    `:measured_thresh=${ln.input_thresh}:offset=${ln.target_offset}:linear=true,` +
    `alimiter=limit=-1.8dB:attack=2:release=45:level=false`;
  console.log(`    mix measured: I=${ln.input_i} LUFS, TP=${ln.input_tp} dBTP -> targeting ${targetI} LUFS / ${targetTP} dBTP`);

  const finalMasterWav = path.join(TMP_DIR, 'master_norm.wav');
  const rn = spawnSync(
    'ffmpeg',
    ['-y', '-v', 'error', '-i', tmpMix, '-af', loudnormFilter, '-c:a', 'pcm_s16le', '-ar', '48000', '-ac', '2', finalMasterWav],
    { encoding: 'utf8' }
  );
  if (rn.status !== 0) throw new Error(`loudnorm pass 2 failed: ${rn.stderr}`);

  const audit = { vacuumStem: vacStats, duckBalance: duckStats, loudnormPass1: ln, targetI, targetTP };
  fs.writeFileSync(path.join(QA_DIR, 'audio_mix_audit.json'), JSON.stringify(audit, null, 2));
  return { finalMasterWav, audit };
}

async function main() {
  const tWall = Date.now();
  fs.mkdirSync(TMP_DIR, { recursive: true });

  if (isAudioOnly) {
    try {
      const { finalMasterWav } = buildAudioPipeline();
      const ebu = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', finalMasterWav, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' });
      const idx = ebu.stderr.indexOf('Summary:');
      console.log('\nMaster normalized WAV EBUR128:\n' + (idx >= 0 ? ebu.stderr.slice(idx).trim() : ebu.stderr.slice(-500)));
    } finally {
      fs.rmSync(TMP_DIR, { recursive: true, force: true });
    }
    return;
  }

  const exe = findBrowser();
  if (!exe) throw new Error('No Chromium/Chrome/Edge binary found.');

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
      args: [
        ...glArgs,
        `--window-size=1200,2100`,
        '--force-device-scale-factor=1',
        '--no-sandbox',
        '--disable-dev-shm-usage',
        '--disable-background-networking',
        '--mute-audio',
      ],
    });
    const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('pageerror', (e) => pageErrors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });

    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });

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
      const ts = [0.0, 9.2, 14.0, 20.1, 26.2, 31.6];
      const dts = [];
      for (const s of ts) {
        const t0 = Date.now();
        const { buf } = await captureFrame(s, 'png');
        const sz = readPngSize(buf);
        dts.push(Date.now() - t0);
        console.log(`  bench t=${s.toFixed(2)}s -> ${dts[dts.length - 1]} ms (${sz?.width}x${sz?.height})`);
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
        const sz = readPngSize(buf);
        if (!sz || sz.width !== W || sz.height !== H) {
          throw new Error(`Viewport clipping bug on ${s.name}: got ${sz?.width}x${sz?.height}, expected ${W}x${H}`);
        }
        fs.writeFileSync(path.join(STILLS_DIR, `${s.name}.png`), buf);
        if (!safe.ok) safeIssues.push(`${s.name} (t=${s.t.toFixed(2)}): ${safe.issues.join('; ')}`);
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

    // --- FULL PASS-2 VO VIDEO RENDER ---
    const { finalMasterWav } = buildAudioPipeline();

    console.log(`3/4 Rendering ${TOTAL_FRAMES} frames (${W}x${H} @ ${FPS} fps, ${DURATION}s) -> ${VIDEO_PATH}`);
    const ffArgs = [
      '-y', '-v', 'error',
      '-f', 'image2pipe',
      '-framerate', String(FPS),
      '-c:v', 'png',
      '-i', '-',
      '-i', finalMasterWav,
      '-map', '0:v:0',
      '-map', '1:a:0',
      '-c:v', 'libx264',
      '-preset', 'medium',
      '-crf', '17',
      '-pix_fmt', 'yuv420p',
      '-r', String(FPS),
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
      if (i === 0) {
        const sz = readPngSize(buf);
        if (!sz || sz.width !== W || sz.height !== H) {
          throw new Error(`Frame 0 size assertion FAILED: got ${sz?.width}x${sz?.height}, expected ${W}x${H}`);
        }
        console.log(`    frame 0 PNG assertion: ${sz.width}x${sz.height} PASS`);
      }
      if (!safe.ok && safeFails.length < 25) safeFails.push(`f=${i} t=${t.toFixed(2)}: ${safe.issues.join(', ')}`);
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      if (i === 0 || (i + 1) % 60 === 0 || i === TOTAL_FRAMES - 1) {
        const el = (Date.now() - capT0) / 1000;
        const rate = (i + 1) / Math.max(0.01, el);
        const eta = (TOTAL_FRAMES - i - 1) / Math.max(0.01, rate);
        console.log(`    frame ${String(i + 1).padStart(4, ' ')}/${TOTAL_FRAMES}  t=${t.toFixed(2)}s  ${rate.toFixed(2)} fps  eta=${eta.toFixed(1)}s`);
      }
    }
    ff.stdin.end();
    await ffDone;

    console.log(`4/4 Safe-area audit across ALL ${TOTAL_FRAMES} frames: ${safeFails.length === 0 ? '100% PASS' : `${safeFails.length} issue(s)`}`);
    if (safeFails.length) console.log(safeFails.join('\n'));
    fs.writeFileSync(path.join(QA_DIR, 'safe_area_report.json'), JSON.stringify({ totalFrames: TOTAL_FRAMES, failCount: safeFails.length, sampleIssues: safeFails }, null, 2));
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
