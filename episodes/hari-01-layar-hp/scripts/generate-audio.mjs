// Cinema-grade 48 kHz stereo audio builder for Hari 01 FINAL v3 (Infinite Loop + VO 1.00x).
// Features:
//   - Beat-locked 14-bar music grid across exact frame-locked 26.900s (807 frames @ 30fps)
//   - Circular wrap-around reverb/drone via root scripts/loop-audio-utils.mjs (read-only import!)
//   - Upgraded 4-layer physical glass shatter resonator bank (12 inharmonic plate modes + 96 micro-shard pings + room reflections)
//   - Two crisp pre-impact vacuum beats (vac_hook @ 0.27-0.36s, vac_breach @ 16.54-16.64s)
//   - VO-over-Music sidechain ducking calibrated to +7.5 dB, 2-pass loudnorm -14.0 LUFS / TP <= -2.2 dBTP
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  computeFrameLockedDuration,
  wrapTailIntoHead,
  measureCircularSeamStep,
} from '../../../scripts/loop-audio-utils.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EPISODE_ROOT = path.resolve(__dirname, '..');
const CFG = JSON.parse(fs.readFileSync(path.join(EPISODE_ROOT, 'config', 'config.json'), 'utf8'));

const SR = CFG.audio.sampleRate || 48000;
const LOCKED = computeFrameLockedDuration(CFG.video.duration, CFG.video.fps, SR);
const DURATION = LOCKED.exactDurationSec;
const TOTAL = LOCKED.exactAudioSamples;
const TAIL_PAD = Math.round(1.5 * SR); // +1.5s overhang for circular wrap-around reverb/tails
const SYNTH_TOTAL = TOTAL + TAIL_PAD;

const AUDIO_DIR = path.join(EPISODE_ROOT, 'audio');
const VO_PATH = path.join(AUDIO_DIR, 'vo_timed.wav');

const clamp = (x, a = -1, b = 1) => Math.min(b, Math.max(a, x));

let seed = 0x71a83f1d;
function rand() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return (seed / 4294967296) * 2 - 1;
}

function makeFilter() {
  let lp = 0;
  let hp = 0;
  let prev = 0;
  let lp2 = 0;
  return {
    lp(x, a) {
      lp += a * (x - lp);
      return lp;
    },
    lp2(x, a) {
      lp += a * (x - lp);
      lp2 += a * (lp - lp2);
      return lp2;
    },
    hp(x, a) {
      hp = a * (hp + x - prev);
      prev = x;
      return hp;
    },
  };
}

function vacuumEnv(t) {
  let mult = 1.0;
  for (const v of CFG.audio.vacuums) {
    if (t >= v.start && t <= v.end) {
      const fadeIn = clamp((t - v.start) / 0.015, 0, 1);
      const fadeOut = clamp((v.end - t) / 0.008, 0, 1);
      mult = Math.min(mult, 1.0 - v.depth * Math.min(fadeIn, fadeOut));
    }
  }
  return mult;
}

// Subtle stereo early-reflection ceramic room tail (supports circular wrap-around cleanly!)
function addRoomReflections(L, R, wet = 0.20) {
  const taps = [
    [0.017, 0.34, 0.14],
    [0.029, 0.12, 0.30],
    [0.047, 0.24, 0.18],
    [0.071, 0.15, 0.22],
    [0.113, 0.12, 0.11],
    [0.173, 0.08, 0.09],
    [0.241, 0.05, 0.06],
  ];
  const srcL = new Float32Array(L);
  const srcR = new Float32Array(R);
  for (const [delaySec, gL, gR] of taps) {
    const d = Math.round(delaySec * SR);
    for (let i = d; i < L.length; i++) {
      L[i] += srcL[i - d] * gL * wet;
      R[i] += srcR[i - d] * gR * wet;
    }
  }
}

function readWavMono(wavPath) {
  const raw = fs.readFileSync(wavPath);
  let pos = 12;
  let fmt = null;
  let dataStart = 0;
  let dataLen = 0;
  while (pos + 8 <= raw.length) {
    const id = raw.toString('ascii', pos, pos + 4);
    const sz = raw.readUInt32LE(pos + 4);
    if (id === 'fmt ') {
      fmt = {
        audioFormat: raw.readUInt16LE(pos + 8),
        channels: raw.readUInt16LE(pos + 10),
        sampleRate: raw.readUInt32LE(pos + 12),
        bitsPerSample: raw.readUInt16LE(pos + 22),
      };
    } else if (id === 'data') {
      dataStart = pos + 8;
      dataLen = sz;
      break;
    }
    pos += 8 + sz + (sz % 2);
  }
  if (!fmt || !dataLen || fmt.audioFormat !== 1 || fmt.bitsPerSample !== 16) {
    throw new Error(`Unsupported WAV format in ${wavPath}`);
  }
  const nFrames = Math.floor(dataLen / (fmt.channels * 2));
  const out = new Float32Array(nFrames);
  let off = dataStart;
  for (let i = 0; i < nFrames; i++) {
    let sum = 0;
    for (let ch = 0; ch < fmt.channels; ch++) {
      sum += raw.readInt16LE(off) / 32768;
      off += 2;
    }
    out[i] = sum / fmt.channels;
  }
  return { data: out, sampleRate: fmt.sampleRate };
}

function writeWavStereo(outPath, left, right, softSat = true) {
  const dataBytes = left.length * 4;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);
  let off = 44;
  for (let i = 0; i < left.length; i++) {
    const l = softSat ? Math.tanh(left[i] * 0.92) : clamp(left[i], -0.99, 0.99);
    const r = softSat ? Math.tanh(right[i] * 0.92) : clamp(right[i], -0.99, 0.99);
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(l * 32767))), off);
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(r * 32767))), off + 2);
    off += 4;
  }
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, buf);
}

function windowRmsDb(left, right, t0, t1) {
  const i0 = Math.max(0, Math.floor(t0 * SR));
  const i1 = Math.min(left.length, Math.floor(t1 * SR));
  if (i1 <= i0) return -120;
  let sum = 0;
  for (let i = i0; i < i1; i++) {
    const m = 0.5 * (left[i] + right[i]);
    sum += m * m;
  }
  return 20 * Math.log10(Math.max(Math.sqrt(sum / (i1 - i0)), 1e-7));
}

function activeSpeechRmsDb(vo, aL, aR, maskThresh = 0.015) {
  let voSum = 0;
  let bedSum = 0;
  let count = 0;
  const hop = Math.floor(SR * 0.02);
  for (let i = 0; i + hop <= vo.length; i += hop) {
    let e = 0;
    for (let k = 0; k < hop; k++) e += vo[i + k] * vo[i + k];
    if (Math.sqrt(e / hop) > maskThresh) {
      voSum += e;
      for (let k = 0; k < hop; k++) {
        const m = 0.5 * (aL[i + k] + aR[i + k]);
        bedSum += m * m;
      }
      count += hop;
    }
  }
  const voDb = 20 * Math.log10(Math.max(Math.sqrt(voSum / Math.max(1, count)), 1e-7));
  const bedDb = 20 * Math.log10(Math.max(Math.sqrt(bedSum / Math.max(1, count)), 1e-7));
  return { voDb, bedDb, snrDb: voDb - bedDb };
}

function normalizeTwoPass(rawPath, finalPath, targetI = -14.0, targetTP = -2.2, eqPocket = false) {
  const preAf = eqPocket ? 'highpass=f=28,equalizer=f=2100:t=q:w=1.2:g=-2.5,' : 'highpass=f=32,';
  const p1 = spawnSync(
    'ffmpeg',
    ['-y', '-i', rawPath, '-af', `${preAf}loudnorm=I=${targetI}:TP=${targetTP}:LRA=11:print_format=json`, '-f', 'null', '-'],
    { encoding: 'utf8' }
  );
  if (p1.status !== 0) throw new Error('loudnorm pass 1 failed: ' + p1.stderr);
  const m = p1.stderr.match(/\{[\s\S]*?\}/g);
  if (!m) {
    fs.copyFileSync(rawPath, finalPath);
    return null;
  }
  const j = JSON.parse(m[m.length - 1]);
  const filter =
    `${preAf}` +
    `loudnorm=I=${targetI}:TP=${targetTP}:LRA=11:` +
    `measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true,` +
    `alimiter=limit=0.76:attack=2:release=40:level=false`;
  const p2 = spawnSync(
    'ffmpeg',
    ['-y', '-v', 'error', '-i', rawPath, '-af', filter, '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', finalPath],
    { encoding: 'utf8' }
  );
  if (p2.status !== 0) throw new Error('loudnorm pass 2 failed: ' + p2.stderr);
  return j;
}

export function generateAudioBundle() {
  fs.mkdirSync(AUDIO_DIR, { recursive: true });
  const musRawL = new Float32Array(SYNTH_TOTAL);
  const musRawR = new Float32Array(SYNTH_TOTAL);
  const sfxRawL = new Float32Array(SYNTH_TOTAL);
  const sfxRawR = new Float32Array(SYNTH_TOTAL);

  const mixTo = (L, R, i, l, r) => {
    if (i >= 0 && i < SYNTH_TOTAL) {
      L[i] += l;
      R[i] += r;
    }
  };
  const addPan = (L, R, t0, dur, pan, fn) => {
    const i0 = Math.max(0, Math.floor(t0 * SR));
    const i1 = Math.min(SYNTH_TOTAL, Math.floor((t0 + dur) * SR));
    const p = clamp(pan, -1, 1);
    const gl = Math.cos(((p + 1) * Math.PI) / 4);
    const gr = Math.sin(((p + 1) * Math.PI) / 4);
    for (let i = i0; i < i1; i++) {
      const dt = (i - i0) / SR;
      const v = fn(dt, dt / dur);
      mixTo(L, R, i, v * gl, v * gr);
    }
  };

  // --- 1. Beat-Locked Infinite-Loop Music Bed (14 exact bars = 56 beats = 112 8th-notes over 26.900s!) ---
  const bars = CFG.audio.musicBars || 14;
  const subStepsTotal = bars * 8;
  const subStep = DURATION / subStepsTotal; // ~0.240179s (~124.91 BPM) -> seamless bar wrap!
  const notesA = [146.83, 174.61, 220.0, 196.0, 146.83, 261.63, 220.0, 174.61]; // Dm
  const notesB = [130.81, 164.81, 196.0, 220.0, 130.81, 246.94, 196.0, 164.81]; // C
  const bedFlt = makeFilter();
  const bassFlt = makeFilter();

  for (let i = 0; i < SYNTH_TOTAL; i++) {
    const t = i / SR;
    // Let music naturally extend across tail overhang; circular wrap folds reverb seamlessly to t=0!
    const vac = vacuumEnv(t < DURATION ? t : t - DURATION);
    const tailDecay = t > DURATION ? Math.exp(-(t - DURATION) * 4.5) : 1.0;
    const tMod = t % DURATION;

    const root =
      tMod < 5.04 ? 73.42 :   // D2 Hook
      tMod < 12.08 ? 65.41 :  // C2 Breakdown & Compression Skin
      tMod < 16.64 ? 58.27 :  // Bb1 Vulnerable corner & Quartz danger
      tMod < 20.62 ? 55.00 :  // A1 Shatter surge
      tMod < 23.72 ? 65.41 :  // C2 Speed graph climb
      73.42;                  // D2 Loop return matches D2 Hook!

    const energy =
      tMod < 0.27 ? 0.90 :
      tMod < 5.04 ? 0.96 :
      tMod < 7.28 ? 1.00 :
      tMod < 12.08 ? 0.84 :
      tMod < 16.54 ? 1.06 :
      tMod < 18.42 ? 0.96 :
      tMod < 20.62 ? 1.12 :
      tMod < 23.72 ? 1.04 :
      0.92;

    const env = vac * tailDecay;
    const rawBass = Math.sin(2 * Math.PI * root * tMod) * 0.13 + Math.sin(2 * Math.PI * root * 2 * tMod) * 0.04;
    const bass = bassFlt.lp(rawBass, 0.08) * env * energy;

    const stepIdx = Math.floor(t / subStep);
    const stepPos = (t % subStep) / subStep;
    const scale = tMod >= 7.28 && tMod < 12.08 ? notesB : notesA;
    const fNote = scale[stepIdx % scale.length];
    const pluck = (Math.sin(2 * Math.PI * fNote * tMod) + 0.24 * Math.sin(2 * Math.PI * fNote * 2 * tMod)) * Math.exp(-stepPos * 10.5);

    let kick = 0;
    if (stepIdx % 4 === 0) {
      const kd = stepPos * subStep;
      kick = Math.sin(2 * Math.PI * (86 * Math.exp(-kd * 22) + 40) * kd) * Math.exp(-kd * 18) * 0.14;
    }
    const hat = stepIdx % 2 === 1 ? bedFlt.hp(rand(), 0.78) * Math.exp(-stepPos * 28) * 0.018 : 0;

    const pad = (tMod >= 20.62 || (tMod >= 7.28 && tMod < 10.72) || tMod < 0.86 || tMod >= 25.58)
      ? Math.sin(2 * Math.PI * root * 4 * tMod) * 0.020 + Math.sin(2 * Math.PI * root * 6 * tMod) * 0.011
      : 0;

    const pVal = pluck * 0.055 * energy * env;
    mixTo(
      musRawL, musRawR, i,
      bass + pVal + kick * energy * env + hat * env + pad * env,
      bass + pVal * 0.92 + kick * energy * env + hat * 0.85 * env + pad * 0.9 * env
    );
  }

  // --- 2. Upgraded 4-Layer Physical Glass/Ceramic Foley SFX ---
  // 12 inharmonic aluminosilicate plate modal frequencies + Q-factor decays
  const GLASS_MODES = [
    [1180, 18, 0.10], [1640, 21, 0.09], [2130, 15, 0.12], [2790, 23, 0.10],
    [3320, 19, 0.11], [3980, 26, 0.08], [4680, 28, 0.08], [5410, 31, 0.07],
    [6240, 36, 0.06], [7180, 40, 0.05], [8460, 46, 0.04], [9820, 52, 0.03],
  ];

  const addGlassShatter = (tHit, intensity = 1.0, sweepLen = 0.85, decayScale = 1.0) => {
    const f = makeFilter();
    const f2 = makeFilter();
    // Staggered random phases for organic non-metallic acoustic shimmer
    const phases = GLASS_MODES.map((_, idx) => (idx * 1.618 * Math.PI) % (Math.PI * 2));
    addPan(sfxRawL, sfxRawR, tHit, sweepLen, 0.06, (dt) => {
      const sd = dt * decayScale;
      // Layer 1: Broadband impulsive brittle snap transient (2-12 kHz)
      const snapHi = f.hp(rand(), 0.58) * Math.exp(-sd * 145) * 0.88;
      const snapMid = f2.lp(rand(), 0.35) * Math.exp(-sd * 75) * 0.34;
      // Layer 2: 12-mode inharmonic glass plate resonator bank + crackling micro-stress noise
      let modes = 0;
      for (let m = 0; m < GLASS_MODES.length; m++) {
        const [freq, dec, amp] = GLASS_MODES[m];
        modes += Math.sin(2 * Math.PI * freq * dt + phases[m]) * Math.exp(-sd * dec) * amp;
      }
      const crackle = f.hp(rand(), 0.78) * Math.exp(-sd * 11.5) * (0.28 + 0.28 * Math.abs(Math.sin(dt * 130)));
      // Layer 3: Glazed ceramic tile body resonance
      const ceramic = (Math.sin(2 * Math.PI * 740 * dt) * 0.22 + Math.sin(2 * Math.PI * 1290 * dt) * 0.12) * Math.exp(-sd * 30);
      // Layer 4: Sub-bass chest thump (42-96 Hz)
      const sub = Math.sin(2 * Math.PI * (42 + 54 * Math.exp(-sd * 19)) * dt) * Math.exp(-sd * 8.2) * 0.70;
      const tailCut = dt > sweepLen * 0.72 ? clamp((sweepLen - dt) / (sweepLen * 0.28), 0, 1) : 1.0;
      return (snapHi + snapMid + modes + crackle + ceramic + sub) * intensity * tailCut;
    });
  };

  const addHammerHit = (tHit, intensity = 1.0) => {
    const f = makeFilter();
    addPan(sfxRawL, sfxRawR, tHit, 0.42, 0.0, (dt) => {
      const transient = f.hp(rand(), 0.48) * Math.exp(-dt * 125) * 0.52;
      const steelBody =
        Math.sin(2 * Math.PI * 240 * dt) * 0.28 +
        Math.sin(2 * Math.PI * 526 * dt) * 0.17 +
        Math.sin(2 * Math.PI * 1140 * dt) * 0.09 +
        Math.sin(2 * Math.PI * 2420 * dt) * 0.05;
      const glassPing = Math.sin(2 * Math.PI * 3180 * dt) * Math.exp(-dt * 32) * 0.07;
      const sub = Math.sin(2 * Math.PI * (98 - 40 * Math.min(1, dt * 16)) * dt) * Math.exp(-dt * 15) * 0.58;
      return (transient + steelBody * Math.exp(-dt * 24) + glassPing + sub) * intensity;
    });
  };

  // Continuous cyclic swing whoosh wrapping across end (26.32..26.90 -> 0.00..0.26) into Vacuum 1!
  {
    const f = makeFilter();
    addPan(sfxRawL, sfxRawR, 26.32, 0.58, 0.05, (dt, u) =>
      f.lp(rand(), 0.14 + 0.26 * u * 0.6) * 0.18 * Math.pow(u, 0.85)
    );
    const f0 = makeFilter();
    addPan(sfxRawL, sfxRawR, 0.0, 0.26, 0.05, (dt, u) =>
      (f0.lp(rand(), 0.28 + 0.20 * u) * 0.22 + Math.sin(2 * Math.PI * (180 + 240 * u) * dt) * 0.05) * (u > 0.85 ? (1 - u) / 0.15 : 1)
    );
  }

  // SHOT 1: Hammer hook strike right after Vacuum 1 (0.36s dead on "palu!")
  addHammerHit(CFG.impacts.hammerHookStrike, 1.02);

  // SHOT 2: Corner drop air + ceramic kiss crack at 1.55s (30ms before "lutut" onset @ 1.60s!)
  {
    const f = makeFilter();
    addPan(sfxRawL, sfxRawR, 0.92, 0.59, 0.08, (dt, u) =>
      f.lp(rand(), 0.14 + 0.26 * u) * 0.18 * Math.sin(Math.PI * u)
    );
  }
  addGlassShatter(CFG.impacts.cornerHookHit, 0.56, 0.20, 2.8);

  // Varied kinetic transitions (air / cloth / sub — never >2x identical in a row!)
  const addWhip = (t0, kind, pitch = 1.0, dir = 1) => {
    const f = makeFilter();
    if (kind === 'air') {
      addPan(sfxRawL, sfxRawR, t0, 0.15, dir * 0.25, (dt, u) => (f.lp(rand(), 0.18 + 0.34 * u) * 0.30 + Math.sin(2 * Math.PI * (220 + 460 * u) * pitch * dt) * 0.08) * Math.sin(Math.PI * u));
    } else if (kind === 'cloth') {
      addPan(sfxRawL, sfxRawR, t0, 0.14, -dir * 0.2, (dt, u) => f.lp2(rand(), 0.12 + 0.16 * u) * 0.36 * Math.sin(Math.PI * u));
    } else {
      addPan(sfxRawL, sfxRawR, t0, 0.17, dir * 0.15, (dt, u) => (Math.sin(2 * Math.PI * (96 - 48 * u) * pitch * dt) * Math.exp(-dt * 12) * 0.24 + f.lp(rand(), 0.11) * Math.sin(Math.PI * u) * 0.15));
    }
  };
  addWhip(0.80, 'air', 1.06, 1);
  addWhip(2.12, 'sub', 0.94, -1);
  addWhip(4.98, 'cloth', 1.02, 1);
  addWhip(7.22, 'air', 1.22, -1);
  addWhip(8.80, 'sub', 1.08, 1);
  addWhip(10.66, 'cloth', 0.92, -1);
  addWhip(12.02, 'air', 0.88, 1);
  addWhip(14.22, 'sub', 1.04, -1);
  addWhip(20.56, 'air', 0.96, 1);
  addWhip(23.66, 'cloth', 1.10, -1);
  addWhip(25.52, 'sub', 0.98, 1);

  // SHOT 3: Bench bounce hammer strike (3.94s on "dipukul rata!")
  addHammerHit(CFG.impacts.benchHammerStrike, 0.86);

  // SHOT 4: Knee-height drop air whistle + ceramic corner hit (6.12s) + pause camera push shimmer
  {
    const f = makeFilter();
    addPan(sfxRawL, sfxRawR, 5.10, 0.98, 0.08, (dt, u) => (f.lp(rand(), 0.12 + 0.30 * u) * 0.20 + Math.sin(2 * Math.PI * (420 - 200 * u) * dt) * 0.04) * Math.sin(Math.PI * u));
  }
  addGlassShatter(CFG.impacts.kneeDropHit, 0.88, 0.60);

  // Subtle bridge riser filling 6.82-7.55s natural pause smoothly (zero dead-air!)
  {
    const f = makeFilter();
    addPan(sfxRawL, sfxRawR, 6.82, 0.72, 0.0, (dt, u) =>
      f.lp(rand(), 0.10 + 0.22 * u) * 0.14 * Math.sin(Math.PI * u)
    );
  }

  // SHOT 5: Breakdown 6 precision mechanical layer slides (7.34 - 8.14s)
  for (let k = 0; k < 5; k++) {
    const f = makeFilter();
    addPan(sfxRawL, sfxRawR, 7.34 + k * 0.15, 0.17, -0.25 + k * 0.12, (dt, u) =>
      f.hp(rand(), 0.72) * Math.exp(-dt * 140) * 0.13 + Math.sin(2 * Math.PI * (340 + k * 65 + 90 * u) * dt) * Math.sin(Math.PI * u) * 0.06
    );
  }

  // SHOT 6A: Diegetic Laser Slice Sweep (8.92 - 9.86s)
  {
    const f = makeFilter();
    addPan(sfxRawL, sfxRawR, 8.92, 0.94, 0.0, (dt, u) =>
      (Math.sin(2 * Math.PI * (240 + 440 * u) * dt) * 0.075 + Math.sin(2 * Math.PI * (720 + 620 * u) * dt) * 0.03 + f.hp(rand(), 0.65) * 0.06) * Math.sin(Math.PI * u)
    );
  }
  // Subtle settling crystalline shimmer across 10.34-11.02 pause
  {
    addPan(sfxRawL, sfxRawR, 10.34, 0.68, 0.0, (dt, u) =>
      Math.sin(2 * Math.PI * (140 + 60 * u) * dt) * 0.06 * Math.sin(Math.PI * u)
    );
  }

  // SHOT 6B: Flat Steel Indenter Cushion Thump (11.42s)
  {
    const f = makeFilter();
    addPan(sfxRawL, sfxRawR, CFG.impacts.indenterStrike, 0.30, 0.0, (dt) =>
      Math.sin(2 * Math.PI * (128 * Math.exp(-dt * 14) + 52) * dt) * Math.exp(-dt * 15) * 0.40 + f.lp(rand(), 0.16) * Math.exp(-dt * 42) * 0.22
    );
  }

  // SHOT 7A: Corner vulnerability pulse ticks on "sudut tipisnya"
  [13.24, 13.60, 13.96].forEach((tp) => {
    addPan(sfxRawL, sfxRawR, tp, 0.13, 0.1, (dt) =>
      Math.sin(2 * Math.PI * 660 * dt) * Math.exp(-dt * 28) * 0.09 + Math.sin(2 * Math.PI * 112 * dt) * Math.exp(-dt * 24) * 0.09
    );
  });

  // SHOT 7B: Tension riser straight into 100 ms Vacuum 2 (16.54-16.64s)
  {
    const f = makeFilter();
    addPan(sfxRawL, sfxRawR, 14.52, 2.00, 0.0, (dt, u) => {
      const r = Math.pow(u, 1.9);
      const cut = u > 0.94 ? (1 - u) / 0.06 : 1;
      return (Math.sin(2 * Math.PI * (180 + 820 * r) * dt) * 0.10 + f.lp(rand(), 0.15 + 0.45 * u) * 0.22) * r * cut;
    });
  }

  // SHOT 8: HERO QUARTZ BREACH (16.64s) + 96 cascading stochastic micro-fracture pops!
  addGlassShatter(CFG.impacts.breachImpact, 1.28, 0.92);
  for (let i = 0; i < 96; i++) {
    const tCrack = CFG.impacts.breachImpact + 0.015 + Math.pow(i / 96, 1.38) * 2.35;
    const freq = 2050 + ((i * 2143) % 7200);
    const amp = 0.036 + 0.068 * (1 - i / 96);
    const pan = -0.62 + ((i * 37) % 100) / 80;
    const f = makeFilter();
    addPan(sfxRawL, sfxRawR, tCrack, 0.062, pan, (dt) =>
      (f.hp(rand(), 0.80) * 0.58 + Math.sin(2 * Math.PI * freq * dt) * 0.48) * Math.exp(-dt * 74) * amp
    );
  }

  // SHOT 9A: CoM bouncing glass shard tinkles on glazed ceramic tile (18.55 - 20.48s)
  for (let i = 0; i < 22; i++) {
    const ts = 18.55 + i * 0.088 + ((i * 19) % 7) * 0.012;
    const freq = 3200 + ((i * 1493) % 4600);
    const pan = -0.68 + (i / 22) * 1.36;
    addPan(sfxRawL, sfxRawR, ts, 0.095, pan, (dt) =>
      (Math.sin(2 * Math.PI * freq * dt) + 0.42 * Math.sin(2 * Math.PI * freq * 1.56 * dt)) * Math.exp(-dt * 46) * 0.062
    );
  }

  // SHOT 9B: /graph acceleration ticks + Lock Chord at 1.500 M/DTK (23.08s dead on "detik"!)
  for (let i = 0; i < 20; i++) {
    const u = i / 19;
    addPan(sfxRawL, sfxRawR, 20.84 + u * 2.18, 0.055, 0.0, (dt) =>
      Math.sin(2 * Math.PI * (420 + u * 880) * dt) * Math.exp(-dt * 65) * 0.055
    );
  }
  addPan(sfxRawL, sfxRawR, CFG.impacts.graphLand, 0.68, 0.0, (dt) =>
    (Math.sin(2 * Math.PI * 523.25 * dt) * 0.14 +
      Math.sin(2 * Math.PI * 659.25 * dt) * 0.10 +
      Math.sin(2 * Math.PI * 783.99 * dt) * 0.10 +
      Math.sin(2 * Math.PI * 1046.5 * dt) * 0.07) * Math.exp(-dt * 4.2) +
    Math.sin(2 * Math.PI * 65.41 * dt) * Math.exp(-dt * 6.5) * 0.26
  );

  // SHOT 10: Protection compare & Visual CTA Card pop
  [23.86, 24.85].forEach((tc, idx) => {
    const f = makeFilter();
    const pan = idx === 0 ? -0.3 : 0.3;
    addPan(sfxRawL, sfxRawR, tc, 0.16, pan, (dt) =>
      f.hp(rand(), 0.72) * Math.exp(-dt * 150) * 0.12 + Math.sin(2 * Math.PI * ((idx === 0 ? 390 : 450) + 220 * Math.exp(-dt * 36)) * dt) * Math.exp(-dt * 24) * 0.14
    );
  });

  // Add subtle ceramic/studio early-reflection room tail to SFX before circular wrap!
  addRoomReflections(sfxRawL, sfxRawR, 0.22);

  // --- 3. Circular Wrap-Around Folding (eliminates clicks/pops across t=DURATION -> 0!) ---
  const { outL: musL, outR: musR } = wrapTailIntoHead(musRawL, musRawR, TOTAL, 240);
  const { outL: sfxL, outR: sfxR } = wrapTailIntoHead(sfxRawL, sfxRawR, TOTAL, 240);

  const combL = new Float32Array(TOTAL);
  const combR = new Float32Array(TOTAL);
  for (let i = 0; i < TOTAL; i++) {
    combL[i] = musL[i] + sfxL[i];
    combR[i] = musR[i] + sfxR[i];
  }
  const stemMusicPath = path.join(AUDIO_DIR, 'stem-musik.wav');
  const stemSfxPath = path.join(AUDIO_DIR, 'stem-sfx.wav');
  const stemCombRaw = path.join(AUDIO_DIR, '.tmp-stem-comb-raw.wav');
  const stemCombOut = path.join(EPISODE_ROOT, 'stem-musik-sfx-final.wav');

  writeWavStereo(stemMusicPath, musL, musR, true);
  writeWavStereo(stemSfxPath, sfxL, sfxR, true);
  writeWavStereo(stemCombRaw, combL, combR, true);
  normalizeTwoPass(stemCombRaw, stemCombOut, -14.0, -2.2, true);
  fs.rmSync(stemCombRaw, { force: true });

  console.log('=== CIRCULAR LOOP SEAM & VACUUM AUDIT (music+SFX) ===');
  console.log(`  Exact frame-locked duration: ${DURATION}s (${LOCKED.totalFrames} frames @ ${LOCKED.fps} fps, ${TOTAL} samples)`);
  console.log(`  Circular seam step: music=${measureCircularSeamStep(musL, musR)} sfx=${measureCircularSeamStep(sfxL, sfxR)} (target < 0.05)`);
  for (const v of CFG.audio.vacuums) {
    const pre = windowRmsDb(combL, combR, Math.max(0, v.start - 0.14), v.start - 0.01);
    const vac = windowRmsDb(combL, combR, v.start + 0.015, v.end - 0.01);
    const hit = windowRmsDb(combL, combR, v.end, v.end + 0.12);
    console.log(`  ${v.id} (${v.start.toFixed(2)}-${v.end.toFixed(2)}s): pre=${pre.toFixed(1)} dB -> vac=${vac.toFixed(1)} dB (drop=${(vac - pre).toFixed(1)} dB) -> hit=${hit.toFixed(1)} dB (jump=+${(hit - vac).toFixed(1)} dB)`);
  }

  // --- 4. Load VO 1.00x + sidechain-duck music so VO sits +7.5 dB above music! ---
  if (!fs.existsSync(VO_PATH)) {
    throw new Error(`Missing VO: ${VO_PATH}. Run scripts/prepare-vo.py first.`);
  }
  const voWav = readWavMono(VO_PATH);
  if (voWav.sampleRate !== SR) throw new Error(`Expected VO SR ${SR}, got ${voWav.sampleRate}`);

  const vo = new Float32Array(TOTAL);
  let voPeak = 0;
  const copyLen = Math.min(voWav.data.length, TOTAL);
  for (let i = 0; i < copyLen; i++) {
    vo[i] = voWav.data[i];
    voPeak = Math.max(voPeak, Math.abs(vo[i]));
  }
  const voNormGain = voPeak > 0 ? 0.88 / voPeak : 1.0;
  for (let i = 0; i < copyLen; i++) vo[i] *= voNormGain;

  const duckEnv = new Float32Array(TOTAL);
  let env = 0;
  for (let i = 0; i < TOTAL; i++) {
    const a = Math.abs(vo[i]);
    env = a > env ? env + (a - env) * 0.014 : env + (a - env) * 0.00022;
    const speaking = clamp((env - 0.012) / 0.040, 0, 1);
    duckEnv[i] = 1.0 - 0.56 * speaking;
  }

  const targetSnr = CFG.audio.voOverMusicTargetDb ?? 7.5;
  let musBaseGain = 1.0;
  const musDL = new Float32Array(TOTAL);
  const musDR = new Float32Array(TOTAL);
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < TOTAL; i++) {
      const v = vacuumEnv(i / SR);
      musDL[i] = musL[i] * musBaseGain * duckEnv[i] * v;
      musDR[i] = musR[i] * musBaseGain * duckEnv[i] * v;
    }
    const snr = activeSpeechRmsDb(vo, musDL, musDR, 0.016);
    musBaseGain *= Math.pow(10, (snr.snrDb - targetSnr) / 20);
  }
  const finalSnr = activeSpeechRmsDb(vo, musDL, musDR, 0.016);
  writeWavStereo(path.join(AUDIO_DIR, 'stem-musik-ducked.wav'), musDL, musDR, false);

  const mixL = new Float32Array(TOTAL);
  const mixR = new Float32Array(TOTAL);
  for (let i = 0; i < TOTAL; i++) {
    const t = i / SR;
    const inHero =
      (t >= 0.30 && t <= 0.56) ||
      (t >= 1.52 && t <= 1.585) || // punch cleanly 30ms before "lutut" onset (1.60s) without masking "l"!
      (t >= 3.88 && t <= 4.18) ||
      (t >= 6.06 && t <= 6.32) ||
      (t >= 16.50 && t <= 16.96) ||
      (t >= 23.02 && t <= 23.38);
    const sfxDuck = inHero ? 0.88 : 0.38 + 0.62 * duckEnv[i];
    mixL[i] = vo[i] * 0.96 + musDL[i] + sfxL[i] * sfxDuck;
    mixR[i] = vo[i] * 0.96 + musDR[i] + sfxR[i] * sfxDuck;
  }

  // Gentle 6.7ms boundary de-click across final mix [N-1 -> 0]
  const { outL: mixWrapL, outR: mixWrapR } = wrapTailIntoHead(mixL, mixR, TOTAL, 320);
  const mixRawPath = path.join(AUDIO_DIR, '.tmp-mix-raw.wav');
  const mixNormPath = path.join(AUDIO_DIR, '.tmp-mix-norm.wav');
  const mixFinalPath = path.join(AUDIO_DIR, 'mix-final.wav');
  writeWavStereo(mixRawPath, mixWrapL, mixWrapR, true);
  const normStats = normalizeTwoPass(mixRawPath, mixNormPath, -14.0, -2.2, false);
  // Zero-crossing micro-fade 8ms AFTER loudnorm+limiter so post-AAC boundary clickStep stays < 0.02!
  const mf = spawnSync('ffmpeg', [
    '-y', '-v', 'error', '-i', mixNormPath,
    '-af', `afade=t=in:st=0:d=0.008:curve=qsin,afade=t=out:st=${(DURATION - 0.008).toFixed(6)}:d=0.008:curve=qsin`,
    '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le',
    mixFinalPath,
  ], { encoding: 'utf8' });
  if (mf.status !== 0) throw new Error('micro-fade failed: ' + mf.stderr);
  fs.rmSync(mixRawPath, { force: true });
  fs.rmSync(mixNormPath, { force: true });

  console.log('=== VO DOMINANCE & FINAL MIX AUDIT ===');
  console.log(`  VO active RMS: ${finalSnr.voDb.toFixed(2)} dB | Ducked music RMS: ${finalSnr.bedDb.toFixed(2)} dB | VO-over-Music: +${finalSnr.snrDb.toFixed(2)} dB`);
  console.log(`  Final mix circular seam step: ${measureCircularSeamStep(mixWrapL, mixWrapR)}`);
  for (const v of CFG.audio.vacuums) {
    const pre = windowRmsDb(mixWrapL, mixWrapR, Math.max(0, v.start - 0.14), v.start - 0.01);
    const vac = windowRmsDb(mixWrapL, mixWrapR, v.start + 0.015, v.end - 0.01);
    const hit = windowRmsDb(mixWrapL, mixWrapR, v.end, v.end + 0.12);
    console.log(`  mix ${v.id} (${v.start.toFixed(2)}-${v.end.toFixed(2)}s): pre=${pre.toFixed(1)} dB -> vac=${vac.toFixed(1)} dB -> hit=${hit.toFixed(1)} dB (jump=+${(hit - vac).toFixed(1)} dB)`);
  }

  return {
    stemCombOut,
    mixFinalPath,
    duration: DURATION,
    sampleRate: SR,
    snrDb: Number(finalSnr.snrDb.toFixed(2)),
    bytesMix: fs.statSync(mixFinalPath).size,
    bytesStem: fs.statSync(stemCombOut).size,
    pass1: normStats,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const info = generateAudioBundle();
  console.log(`\nGenerated:\n  ${info.stemCombOut} (${(info.bytesStem / 1024 / 1024).toFixed(2)} MB)\n  ${info.mixFinalPath} (${(info.bytesMix / 1024 / 1024).toFixed(2)} MB)`);
  if (info.pass1) {
    console.log(`  mix raw pass1: I=${info.pass1.input_i} LUFS, TP=${info.pass1.input_tp} dBTP -> normalized to -14.0 LUFS / TP <= -2.2 dBTP`);
  }
}
