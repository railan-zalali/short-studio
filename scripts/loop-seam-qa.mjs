#!/usr/bin/env node
// Gerbang QA Loop Otomatis (short-studio v3 Full Loop-Engine Standard).
// 1. Mengaudit durasi stream video vs audio (exact frame-locked check)
// 2. Mengukur seam silence (tail + lead <= 60 ms) & boundary click step audio
// 3. Mengukur kontinuitas visual Frame N-1 -> Frame 0 (MAE piksel + delta luma + compare PNG)
// 4. Menghasilkan klip uji nyata qa/loop_seam_test.mp4 (2.5s akhir + 2.5s awal diulang 2x)
//
// Penggunaan:
//   node scripts/loop-seam-qa.mjs <video.mp4> [--out <path>] [--window 2.5] [--max-seam-ms 60]

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

function runCmd(bin, args, opts = {}) {
  return execFileSync(bin, args, {
    encoding: opts.binary ? 'buffer' : 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function parseFrameRate(rateStr) {
  const s = String(rateStr || '30/1');
  if (s.includes('/')) {
    const [a, b] = s.split('/').map(Number);
    return b ? a / b : 30;
  }
  return Number(s) || 30;
}

function analyzeAudioSeam(mp4Path, silenceThreshDb = -42) {
  // Ekstrak audio f32le mono 48kHz untuk analisis RMS 10ms & boundary click step
  const rawBuf = runCmd(
    'ffmpeg',
    ['-v', 'error', '-i', mp4Path, '-f', 'f32le', '-acodec', 'pcm_f32le', '-ac', '1', '-ar', '48000', 'pipe:1'],
    { binary: true }
  );
  const samples = new Float32Array(rawBuf.buffer, rawBuf.byteOffset, Math.floor(rawBuf.byteLength / 4));
  const sr = 48000;
  const totalSec = samples.length / sr;

  if (samples.length < sr * 0.2) {
    return {
      audioPresent: false,
      totalSec: Number(totalSec.toFixed(4)),
      leadSilenceSec: null,
      tailSilenceSec: null,
      seamSilenceSec: null,
      boundaryClickStep: null,
    };
  }

  const win = Math.floor(sr * 0.01); // 10 ms frame
  const nWin = Math.floor(samples.length / win);
  const dbArr = new Float32Array(nWin);
  for (let w = 0; w < nWin; w++) {
    let sumSq = 0;
    const base = w * win;
    for (let j = 0; j < win; j++) {
      const v = samples[base + j];
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / win);
    dbArr[w] = 20 * Math.log10(Math.max(rms, 1e-7));
  }

  let firstActive = 0;
  while (firstActive < nWin && dbArr[firstActive] <= silenceThreshDb) firstActive++;
  let lastActive = nWin - 1;
  while (lastActive >= 0 && dbArr[lastActive] <= silenceThreshDb) lastActive--;

  const leadSilenceSec = Number((firstActive * 0.01).toFixed(3));
  const tailSilenceSec = Number(Math.max(0, (nWin - 1 - lastActive) * 0.01).toFixed(3));
  const seamSilenceSec = Number((leadSilenceSec + tailSilenceSec).toFixed(3));

  // Ukur lonjakan amplitudo melingkar di boundary [N-1 -> 0]
  const boundaryClickStep = Number(Math.abs(samples[samples.length - 1] - samples[0]).toFixed(5));

  // Rata-rata RMS 200ms akhir vs 200ms awal (cek penurunan energi drastis di boundary)
  const edgeWin = Math.min(20, Math.floor(nWin / 4));
  let headDbSum = 0;
  let tailDbSum = 0;
  for (let i = 0; i < edgeWin; i++) {
    headDbSum += dbArr[i];
    tailDbSum += dbArr[nWin - 1 - i];
  }
  const headEdgeDb = Number((headDbSum / Math.max(1, edgeWin)).toFixed(2));
  const tailEdgeDb = Number((tailDbSum / Math.max(1, edgeWin)).toFixed(2));

  return {
    audioPresent: true,
    totalSec: Number(totalSec.toFixed(4)),
    leadSilenceSec,
    tailSilenceSec,
    seamSilenceSec,
    boundaryClickStep,
    headEdgeDb,
    tailEdgeDb,
    edgeEnergyDiffDb: Number(Math.abs(headEdgeDb - tailEdgeDb).toFixed(2)),
  };
}

function analyzeVisualBoundary(mp4Path, totalFrames, compareOutPath) {
  // Ekstrak Frame 0 dan Frame N-1 sebagai raw RGB 180x320 untuk metrik MAE + Delta Luma yang cepat & objektif
  const w = 180;
  const h = 320;
  const lastIdx = Math.max(0, totalFrames - 1);

  const f0Buf = runCmd(
    'ffmpeg',
    ['-v', 'error', '-i', mp4Path, '-vf', `select=eq(n\\,0),scale=${w}:${h}`, '-vframes', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1'],
    { binary: true }
  );
  const fLastBuf = runCmd(
    'ffmpeg',
    ['-v', 'error', '-i', mp4Path, '-vf', `select=eq(n\\,${lastIdx}),scale=${w}:${h}`, '-vframes', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1'],
    { binary: true }
  );

  const len = Math.min(f0Buf.length, fLastBuf.length);
  if (len === 0) {
    return { frame0Extracted: false, maeNorm: null, deltaLuma: null };
  }

  let absDiffSum = 0;
  let luma0Sum = 0;
  let lumaLastSum = 0;
  const pxCount = Math.floor(len / 3);
  for (let i = 0; i < pxCount * 3; i += 3) {
    const r0 = f0Buf[i], g0 = f0Buf[i + 1], b0 = f0Buf[i + 2];
    const r1 = fLastBuf[i], g1 = fLastBuf[i + 1], b1 = fLastBuf[i + 2];
    absDiffSum += Math.abs(r0 - r1) + Math.abs(g0 - g1) + Math.abs(b0 - b1);
    luma0Sum += 0.299 * r0 + 0.587 * g0 + 0.114 * b0;
    lumaLastSum += 0.299 * r1 + 0.587 * g1 + 0.114 * b1;
  }

  const maeNorm = Number((absDiffSum / (pxCount * 3 * 255)).toFixed(4));
  const luma0 = luma0Sum / Math.max(1, pxCount);
  const lumaLast = lumaLastSum / Math.max(1, pxCount);
  const deltaLuma = Number((Math.abs(lumaLast - luma0) / 255).toFixed(4));

  // Simpan gambar perbandingan side-by-side: [Frame N-1 (LAST)] | [Frame 0 (FIRST)]
  if (compareOutPath) {
    fs.mkdirSync(path.dirname(compareOutPath), { recursive: true });
    runCmd('ffmpeg', [
      '-y', '-v', 'error',
      '-i', mp4Path,
      '-filter_complex',
      `[0:v]select=eq(n\\,${lastIdx}),scale=540:960,setpts=PTS-STARTPTS[last];` +
      `[0:v]select=eq(n\\,0),scale=540:960,setpts=PTS-STARTPTS[first];` +
      `[last][first]hstack=inputs=2[cmp]`,
      '-map', '[cmp]',
      '-frames:v', '1',
      compareOutPath,
    ]);
  }

  return {
    frame0Extracted: true,
    lastFrameIndex: lastIdx,
    maeNorm, // 0.00 = identik piksel, <0.12 = transisi halus/match-cut rapat
    deltaLuma, // <0.08 = tidak ada kilatan/kedip kecerahan
    compareImage: compareOutPath || null,
  };
}

function generateSeamTestClip(mp4Path, durationSec, outClipPath, windowSec = 2.5, hasAudio = true) {
  const win = Math.min(windowSec, Math.max(0.5, durationSec / 2));
  const tailStart = Math.max(0, durationSec - win);
  fs.mkdirSync(path.dirname(outClipPath), { recursive: true });

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'short-studio-seam-'));
  try {
    const tailClip = path.join(tmpDir, 'tail.mp4');
    const headClip = path.join(tmpDir, 'head.mp4');
    const concatList = path.join(tmpDir, 'list.txt');

    const audioArgs = hasAudio
      ? ['-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2']
      : ['-an'];

    // Potong tail & head akurat per-frame (re-encode ringan) agar concat bebas keyframe drift
    runCmd('ffmpeg', [
      '-y', '-v', 'error',
      '-ss', tailStart.toFixed(4), '-t', win.toFixed(4), '-i', mp4Path,
      '-vf', 'scale=540:960',
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-pix_fmt', 'yuv420p',
      ...audioArgs,
      tailClip,
    ]);

    runCmd('ffmpeg', [
      '-y', '-v', 'error',
      '-ss', '0', '-t', win.toFixed(4), '-i', mp4Path,
      '-vf', 'scale=540:960',
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-pix_fmt', 'yuv420p',
      ...audioArgs,
      headClip,
    ]);

    // Ulang 2x: [tail -> head -> tail -> head] agar sutradara bisa langsung mendengar & melihat 2 siklus seam
    const safeTail = tailClip.replace(/\\/g, '/').replace(/'/g, "'\\''");
    const safeHead = headClip.replace(/\\/g, '/').replace(/'/g, "'\\''");
    fs.writeFileSync(
      concatList,
      `file '${safeTail}'\nfile '${safeHead}'\nfile '${safeTail}'\nfile '${safeHead}'\n`,
      'utf8'
    );

    runCmd('ffmpeg', [
      '-y', '-v', 'error',
      '-f', 'concat', '-safe', '0', '-i', concatList,
      '-c', 'copy',
      '-movflags', '+faststart',
      outClipPath,
    ]);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  return outClipPath;
}

export function runLoopSeamQa(mp4Path, options = {}) {
  const absMp4 = path.resolve(mp4Path);
  if (!fs.existsSync(absMp4)) {
    throw new Error(`Video MP4 tidak ditemukan: ${absMp4}`);
  }

  const baseDir = path.dirname(absMp4);
  const qaDir = options.qaDir ? path.resolve(options.qaDir) : path.join(baseDir, 'qa');
  const outClip = options.outClip ? path.resolve(options.outClip) : path.join(qaDir, 'loop_seam_test.mp4');
  const compareImg = path.join(qaDir, 'loop_boundary_compare.png');
  const reportJson = path.join(qaDir, 'loop_seam_report.json');
  const windowSec = Number(options.windowSec || 2.5);
  const maxSeamMs = Number(options.maxSeamMs || 60);

  // 1. Probe metadata stream video & audio
  const probeRaw = runCmd('ffprobe', [
    '-v', 'error',
    '-show_entries', 'format=duration:stream=codec_type,codec_name,width,height,r_frame_rate,nb_frames,duration',
    '-of', 'json',
    absMp4,
  ]);
  const probe = JSON.parse(probeRaw);
  const vStream = (probe.streams || []).find((s) => s.codec_type === 'video');
  const aStream = (probe.streams || []).find((s) => s.codec_type === 'audio');
  if (!vStream) throw new Error('Stream video tidak ditemukan di MP4.');

  const fps = parseFrameRate(vStream.r_frame_rate);
  const videoDur = Number(vStream.duration || probe.format?.duration || 0);
  const totalFrames = Number(vStream.nb_frames) || Math.max(1, Math.round(videoDur * fps));
  const audioDur = aStream ? Number(aStream.duration || videoDur) : null;
  const avDiffSec = audioDur !== null ? Number(Math.abs(videoDur - audioDur).toFixed(4)) : null;

  // 2. Analisis audio seam
  const audioSeam = aStream ? analyzeAudioSeam(absMp4) : { audioPresent: false };

  // 3. Analisis visual Frame N-1 -> Frame 0
  const visualBoundary = analyzeVisualBoundary(absMp4, totalFrames, compareImg);

  // 4. Buat klip uji nyata [tail -> head -> tail -> head]
  generateSeamTestClip(absMp4, videoDur, outClip, windowSec, Boolean(aStream));

  // 5. Evaluasi gerbang QA Loop
  const checks = {
    avDurationLocked: avDiffSec === null ? true : avDiffSec <= 0.045,
    audioSeamClickFree: !audioSeam.audioPresent || (audioSeam.boundaryClickStep !== null && audioSeam.boundaryClickStep < 0.08),
    audioSeamSilenceOk: !audioSeam.audioPresent || (audioSeam.seamSilenceSec !== null && audioSeam.seamSilenceSec * 1000 <= maxSeamMs),
    visualNoFlash: visualBoundary.deltaLuma !== null && visualBoundary.deltaLuma <= 0.12,
  };

  const hardFails = [];
  const warnings = [];
  if (!checks.avDurationLocked) hardFails.push(`AV duration mismatch ${avDiffSec}s (> 0.045s)`);
  if (!checks.audioSeamClickFree) hardFails.push(`Audio boundary click step ${audioSeam.boundaryClickStep} (>= 0.08)`);
  if (!checks.audioSeamSilenceOk) warnings.push(`Seam silence ${(audioSeam.seamSilenceSec * 1000).toFixed(0)} ms (> ${maxSeamMs} ms)`);
  if (!checks.visualNoFlash) warnings.push(`Visual boundary luma jump ${visualBoundary.deltaLuma} (> 0.12)`);

  const status = hardFails.length ? 'FAIL' : warnings.length ? 'WARN' : 'PASS';
  const report = {
    schema: 'short-studio.loop_seam_qa.v1',
    checkedAt: new Date().toISOString(),
    sourceVideo: absMp4,
    status,
    hardFails,
    warnings,
    stream: {
      width: Number(vStream.width),
      height: Number(vStream.height),
      fps: Number(fps.toFixed(3)),
      totalFrames,
      videoDurationSec: Number(videoDur.toFixed(4)),
      audioDurationSec: audioDur !== null ? Number(audioDur.toFixed(4)) : null,
      avDurationDiffSec: avDiffSec,
    },
    audioSeam,
    visualBoundary,
    checks,
    outputs: {
      seamTestClip: outClip,
      boundaryCompareImage: compareImg,
      reportJson,
    },
  };

  fs.mkdirSync(qaDir, { recursive: true });
  fs.writeFileSync(reportJson, JSON.stringify(report, null, 2), 'utf8');
  return report;
}

// CLI Entrypoint
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const mp4Arg = argv.find((a) => !a.startsWith('--'));
  if (!mp4Arg) {
    console.error('Usage: node scripts/loop-seam-qa.mjs <video.mp4> [--out qa/loop_seam_test.mp4] [--window 2.5] [--max-seam-ms 60]');
    process.exit(2);
  }
  const getFlag = (name) => {
    const idx = argv.indexOf(`--${name}`);
    return idx >= 0 && argv[idx + 1] && !argv[idx + 1].startsWith('--') ? argv[idx + 1] : null;
  };

  const report = runLoopSeamQa(mp4Arg, {
    outClip: getFlag('out'),
    windowSec: getFlag('window') ? Number(getFlag('window')) : 2.5,
    maxSeamMs: getFlag('max-seam-ms') ? Number(getFlag('max-seam-ms')) : 60,
  });

  console.log(`\nLoop Seam QA [${report.status}]: ${path.basename(report.sourceVideo)}`);
  console.log(`  Stream  : ${report.stream.width}x${report.stream.height} @ ${report.stream.fps}fps (${report.stream.totalFrames} frames)`);
  console.log(`  Durasi  : video=${report.stream.videoDurationSec}s | audio=${report.stream.audioDurationSec ?? 'none'}s | |diff|=${report.stream.avDurationDiffSec ?? 0}s`);
  if (report.audioSeam.audioPresent) {
    console.log(
      `  Audio   : lead=${(report.audioSeam.leadSilenceSec * 1000).toFixed(0)}ms + tail=${(report.audioSeam.tailSilenceSec * 1000).toFixed(0)}ms = seam ${(report.audioSeam.seamSilenceSec * 1000).toFixed(0)}ms | clickStep=${report.audioSeam.boundaryClickStep}`
    );
  }
  console.log(`  Visual  : Frame ${report.visualBoundary.lastFrameIndex} -> 0 | MAE=${report.visualBoundary.maeNorm} | dLuma=${report.visualBoundary.deltaLuma}`);
  console.log(`  Outputs : ${report.outputs.seamTestClip}`);
  console.log(`            ${report.outputs.boundaryCompareImage}`);
  if (report.hardFails.length) console.error(`  FAIL    : ${report.hardFails.join('; ')}`);
  if (report.warnings.length) console.warn(`  WARN    : ${report.warnings.join('; ')}`);
  process.exit(report.status === 'FAIL' ? 1 : 0);
}
