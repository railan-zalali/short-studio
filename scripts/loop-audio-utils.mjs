// Utilitas Audio & Encoding Infinite Loop untuk short-studio (v3 Full Loop-Engine Standard).
// Zero dependensi eksternal — dipakai bersama oleh generate-audio.mjs dan render.mjs di setiap episode.

/**
 * Mengunci durasi ke kelipatan exact frame video (TOTAL_FRAMES / FPS)
 * agar stream video dan audio bebas drift/padding hiccup saat loop di YouTube Shorts & Reels.
 */
export function computeFrameLockedDuration(durationSec, fps = 30, sampleRate = 48000) {
  const safeFps = Math.max(1, Math.round(Number(fps) || 30));
  const totalFrames = Math.max(1, Math.round(Number(durationSec) * safeFps));
  const exactDurationSec = Number((totalFrames / safeFps).toFixed(6));
  const exactAudioSamples = Math.round(exactDurationSec * sampleRate);
  return { fps: safeFps, totalFrames, exactDurationSec, exactAudioSamples, sampleRate };
}

/**
 * Circular Wrap-Around untuk buntut reverb, drone, dan ambience musik:
 * Sintesis stem dibuat sedikit lebih panjang (targetSamples + padSamples, misal +1.5 detik),
 * lalu buntut melebihi targetSamples dilipat (ditambahkan) kembali ke awal [0..padSamples)
 * + equal-power boundary smoothing agar nol klik/pop saat t = DURATION melingkar ke t = 0.
 */
export function wrapTailIntoHead(srcL, srcR, targetSamples, seamCrossfadeSamples = 240) {
  const n = Math.max(1, Math.floor(targetSamples));
  const outL = new Float32Array(n);
  const outR = new Float32Array(n);

  // Salin badan utama [0..n)
  const copyLen = Math.min(n, srcL.length);
  for (let i = 0; i < copyLen; i++) {
    outL[i] = srcL[i];
    outR[i] = srcR[i];
  }

  // Lipat buntut [n..srcL.length) secara melingkar ke awal buffer (dengan fade-out alami di ujung tail)
  const tailLen = Math.max(0, srcL.length - n);
  if (tailLen > 0) {
    const usableTail = Math.min(tailLen, n);
    for (let i = 0; i < usableTail; i++) {
      // Taper lembut di 15% ujung tail agar tidak ada step saat tail berakhir di dalam buffer
      const u = i / Math.max(1, usableTail - 1);
      const taper = u > 0.85 ? 0.5 * (1 + Math.cos(Math.PI * ((u - 0.85) / 0.15))) : 1.0;
      outL[i] += srcL[n + i] * taper;
      outR[i] += srcR[n + i] * taper;
    }
  }

  // Seam de-click smoothing (raised-cosine mikro ~5 ms default) di titik temu [n-1 -> 0]
  const xf = Math.min(Math.floor(seamCrossfadeSamples), Math.floor(n / 8));
  if (xf > 1) {
    const endL = outL[n - 1];
    const endR = outR[n - 1];
    const startL = outL[0];
    const startR = outR[0];
    const midL = 0.5 * (endL + startL);
    const midR = 0.5 * (endR + startR);
    for (let i = 0; i < xf; i++) {
      const w = 0.5 * (1 + Math.cos((Math.PI * i) / xf)); // 1 -> 0
      outL[i] += (midL - startL) * w;
      outR[i] += (midR - startR) * w;
      const tailIdx = n - 1 - i;
      outL[tailIdx] += (midL - endL) * w;
      outR[tailIdx] += (midR - endR) * w;
    }
  }

  return { outL, outR };
}

/**
 * Mengukur lompatan amplitudo tepat di batas sambungan melingkar (sample[N-1] -> sample[0]).
 * Nilai < 0.05 menandakan transisi bebas klik/pop yang terdengar telinga.
 */
export function measureCircularSeamStep(bufL, bufR = null) {
  if (!bufL || bufL.length < 2) return 0;
  const stepL = Math.abs(bufL[bufL.length - 1] - bufL[0]);
  const stepR = bufR && bufR.length >= 2 ? Math.abs(bufR[bufR.length - 1] - bufR[0]) : 0;
  return Number(Math.max(stepL, stepR).toFixed(6));
}

/**
 * Menyusun argumen FFmpeg terstandar untuk muxing MP4 Infinite Loop:
 * mengunci durasi stream audio & video tepat ke TOTAL_FRAMES / FPS agar bebas AAC hiccup.
 */
export function buildFrameLockedMuxArgs({
  framesPattern,
  fps = 30,
  totalFrames,
  audioWavPath,
  outMp4Path,
  crf = 17,
  preset = 'medium',
}) {
  const locked = computeFrameLockedDuration(totalFrames / fps, fps);
  const exactStr = locked.exactDurationSec.toFixed(6);
  return [
    '-y',
    '-framerate', String(locked.fps),
    '-start_number', '0',
    '-i', framesPattern,
    '-i', audioWavPath,
    '-frames:v', String(locked.totalFrames),
    '-t', exactStr,
    '-af', `apad=whole_dur=${exactStr},atrim=0:${exactStr},asetpts=PTS-STARTPTS`,
    '-c:v', 'libx264',
    '-preset', preset,
    '-crf', String(crf),
    '-pix_fmt', 'yuv420p',
    '-r', String(locked.fps),
    '-c:a', 'aac',
    '-b:a', '192k',
    '-ar', '48000',
    '-ac', '2',
    '-movflags', '+faststart',
    outMp4Path,
  ];
}
