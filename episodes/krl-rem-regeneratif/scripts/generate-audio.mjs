// Cinema-grade 48 kHz stereo audio builder for KRL Rem Regeneratif (1.500 V DC)
// Exact frame-locked 28.900000s (867 frames @ 30fps) with circular wrap-around infinite loop.
// Authentic synthesized VVVF/Chopper braking whine, rail joint clacks, magnetic relay reversal,
// 100ms pre-impact vacuum beat (18.90-19.00s), 3-layer 1.500V DC arc surge hero impact,
// sidechain-ducked VO (1.00x unstretched), 2-pass loudnorm (-14.0 LUFS, TP <= -1.8 dBTP).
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
const TAIL_PAD = Math.round(1.5 * SR);
const SYNTH_TOTAL = TOTAL + TAIL_PAD;

const AUDIO_DIR = path.join(EPISODE_ROOT, 'audio');
const VO_PATH = path.join(AUDIO_DIR, 'vo_timed.wav');

const clamp = (x, a = -1, b = 1) => Math.min(b, Math.max(a, x));
let seed = 0x52a19c37;
function rand() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return (seed / 4294967296) * 2 - 1;
}

function makeFilter() {
  let lp = 0, hp = 0, prev = 0;
  return {
    lp(x, a) { lp += a * (x - lp); return lp; },
    hp(x, a) { hp = a * (hp + x - prev); prev = x; return hp; },
  };
}

function vacuumEnv(t) {
  let m = 1.0;
  for (const v of CFG.audio.vacuums) {
    if (t >= v.start && t <= v.end) {
      const fi = clamp((t - v.start) / 0.012, 0, 1);
      const fo = clamp((v.end - t) / 0.008, 0, 1);
      m = Math.min(m, 1.0 - v.depth * Math.min(fi, fo));
    }
  }
  return m;
}

function readWavMono(wavPath) {
  const raw = fs.readFileSync(wavPath);
  let pos = 12, fmt = null, dataStart = 0, dataLen = 0;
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
      dataStart = pos + 8; dataLen = sz; break;
    }
    pos += 8 + sz + (sz % 2);
  }
  if (!fmt || !dataLen || fmt.bitsPerSample !== 16) {
    throw new Error(`Unsupported WAV: ${wavPath}`);
  }
  const frames = Math.floor(dataLen / (2 * fmt.channels));
  const out = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    let s = 0;
    for (let c = 0; c < fmt.channels; c++) {
      s += raw.readInt16LE(dataStart + (i * fmt.channels + c) * 2) / 32768;
    }
    out[i] = s / fmt.channels;
  }
  return out;
}

function writeWavStereo(wavPath, L, R) {
  const n = Math.min(L.length, R.length);
  const hdr = Buffer.alloc(44);
  hdr.write('RIFF', 0); hdr.writeUInt32LE(36 + n * 4, 4); hdr.write('WAVE', 8);
  hdr.write('fmt ', 12); hdr.writeUInt32LE(16, 16); hdr.writeUInt16LE(1, 20);
  hdr.writeUInt16LE(2, 22); hdr.writeUInt32LE(SR, 24); hdr.writeUInt32LE(SR * 4, 28);
  hdr.writeUInt16LE(4, 32); hdr.writeUInt16LE(16, 34); hdr.write('data', 36);
  hdr.writeUInt32LE(n * 4, 40);
  const data = Buffer.alloc(n * 4);
  for (let i = 0; i < n; i++) {
    data.writeInt16LE(Math.round(clamp(L[i], -0.999, 0.999) * 32767), i * 4);
    data.writeInt16LE(Math.round(clamp(R[i], -0.999, 0.999) * 32767), i * 4 + 2);
  }
  fs.writeFileSync(wavPath, Buffer.concat([hdr, data]));
}

function addStereo(L, R, i, val, pan = 0) {
  if (i < 0 || i >= L.length) return;
  const gL = Math.cos(((pan + 1) * Math.PI) / 4);
  const gR = Math.sin(((pan + 1) * Math.PI) / 4);
  L[i] += val * gL;
  R[i] += val * gR;
}

// Subtle early-reflection station platform tail
function addStationReverb(L, R, wet = 0.22) {
  const taps = [
    [0.023, 0.30, 0.16],
    [0.041, 0.15, 0.28],
    [0.067, 0.22, 0.18],
    [0.109, 0.14, 0.20],
    [0.163, 0.11, 0.10],
    [0.233, 0.08, 0.08],
  ];
  const sL = new Float32Array(L);
  const sR = new Float32Array(R);
  for (const [dSec, gL, gR] of taps) {
    const d = Math.round(dSec * SR);
    for (let i = d; i < L.length; i++) {
      L[i] += sL[i - d] * gL * wet;
      R[i] += sR[i - d] * gR * wet;
    }
  }
}

export function generateAudioBundle() {
  fs.mkdirSync(AUDIO_DIR, { recursive: true });
  const voRaw = readWavMono(VO_PATH);
  const vo = new Float32Array(TOTAL);
  for (let i = 0; i < TOTAL; i++) vo[i] = i < voRaw.length ? voRaw[i] : 0;

  // Separate buffers for music & SFX (synthesized with +1.5s overhang for circular wrap!)
  const musL = new Float32Array(SYNTH_TOTAL);
  const musR = new Float32Array(SYNTH_TOTAL);
  const sfxL = new Float32Array(SYNTH_TOTAL);
  const sfxR = new Float32Array(SYNTH_TOTAL);

  // 1. Modern Science-Tech Underscore (D minor -> warm F/Bb lift -> 1.500V DC surge -> loopable!)
  const bpm = 120;
  const beatDur = 60 / bpm; // 0.5s
  const chordRoots = [73.42, 73.42, 58.27, 65.41]; // D2, D2, Bb1, C2
  const arpNotes = [
    [293.66, 349.23, 440.00, 587.33],
    [293.66, 349.23, 440.00, 523.25],
    [233.08, 293.66, 349.23, 466.16],
    [261.63, 329.63, 392.00, 523.25],
  ];

  let pBass = 0, pPad1 = 0, pPad2 = 0, pArp = 0;
  const fMus = makeFilter();
  for (let i = 0; i < SYNTH_TOTAL; i++) {
    const t = i / SR;
    const tWrap = t % DURATION;
    const vac = vacuumEnv(tWrap);

    // Energy arc matching narrative
    let intensity = 0.48;
    if (tWrap < 2.58) intensity = 0.62;
    else if (tWrap < 6.24) intensity = 0.54;
    else if (tWrap < 13.1) intensity = 0.58;
    else if (tWrap < 17.24) intensity = 0.72;
    else if (tWrap < 19.00) intensity = 0.85 + 0.15 * ((tWrap - 17.24) / 1.76);
    else if (tWrap < 22.88) intensity = 0.96;
    else if (tWrap < 25.24) intensity = 0.76;
    else intensity = 0.62;

    const bar = Math.floor(t / (beatDur * 4)) % 4;
    const beatPos = (t / beatDur) % 1;
    const root = chordRoots[bar];
    const arpList = arpNotes[bar];
    const arpIdx = Math.floor(t / (beatDur / 2)) % 4;
    const arpPos = (t / (beatDur / 2)) % 1;
    const arpFreq = arpList[arpIdx];

    pBass += (2 * Math.PI * root) / SR;
    pPad1 += (2 * Math.PI * (root * 2)) / SR;
    pPad2 += (2 * Math.PI * (root * 3)) / SR;
    pArp += (2 * Math.PI * arpFreq) / SR;

    // Warm pulse bass
    const kickEnv = Math.exp(-beatPos * 6.5);
    const bass = Math.sin(pBass) * (0.45 + 0.55 * kickEnv) * 0.24;

    // Soft electric synth pad
    const pad = (Math.sin(pPad1) * 0.55 + Math.sin(pPad2) * 0.30) * 0.10;

    // Crisp 8th-note kinetic arp
    const arpEnv = Math.exp(-arpPos * 7.2);
    const arp = (Math.sin(pArp) + 0.28 * Math.sin(pArp * 2)) * arpEnv * 0.085;

    // Soft sub kick on every beat
    const kickF = 48 + 90 * Math.exp(-beatPos * 28);
    const kick = Math.sin(2 * Math.PI * kickF * beatPos * beatDur) * Math.exp(-beatPos * 12) * 0.22;

    // Light filtered hi-hat pulse
    const hhPos = (t / (beatDur / 2)) % 1;
    const hh = fMus.hp(rand(), 0.72) * Math.exp(-hhPos * 26) * (tWrap > 17.2 && tWrap < 25.0 ? 0.055 : 0.03);

    const dry = (bass + pad + arp + kick + hh) * intensity * vac;
    const panArp = Math.sin(t * 2.1) * 0.45;
    addStereo(musL, musR, i, dry * 0.85, 0);
    addStereo(musL, musR, i, arp * intensity * vac * 0.65, panArp);
    addStereo(musL, musR, i, hh * intensity * vac, -panArp * 0.6);
  }

  // 2. Authentic KRL Sound Effects (3-layer design!)
  // 2A. VVVF / Chopper Braking Whine (subtle iconic melodic whine on S01, S02, S05, S09!)
  const addVvvfWhine = (tStart, tEnd, fStart, fEnd, gain, panStart = -0.3, panEnd = 0.3) => {
    let ph1 = 0, ph2 = 0, ph3 = 0;
    const i0 = Math.floor(tStart * SR);
    const i1 = Math.floor(tEnd * SR);
    const len = Math.max(1, i1 - i0);
    for (let i = i0; i < Math.min(SYNTH_TOTAL, i1); i++) {
      const u = (i - i0) / len;
      const t = i / SR;
      const vac = vacuumEnv(t % DURATION);
      // Authentic inverter stepping drop curve
      const f = fStart + (fEnd - fStart) * Math.pow(u, 0.82);
      ph1 += (2 * Math.PI * f) / SR;
      ph2 += (2 * Math.PI * (f * 1.503)) / SR;
      ph3 += (2 * Math.PI * (f * 2.008)) / SR;
      const env = Math.sin(u * Math.PI) ** 0.6;
      const tone = (Math.sin(ph1) * 0.55 + Math.sin(ph2) * 0.25 + Math.sin(ph3) * 0.14) * env * gain * vac;
      addStereo(sfxL, sfxR, i, tone, panStart + (panEnd - panStart) * u);
    }
  };
  addVvvfWhine(0.0, 2.45, 760, 440, 0.11, -0.5, 0.4);
  addVvvfWhine(2.65, 6.10, 680, 310, 0.15, -0.3, 0.3);
  addVvvfWhine(13.20, 17.10, 340, 560, 0.12, -0.2, 0.2); // generator whine rising
  addVvvfWhine(25.35, 28.80, 490, 740, 0.08, 0.3, -0.4); // match back into Frame 0!

  // 2B. Rail Joint Clacks (tak-duk) synced to train movement
  const addRailClack = (tAt, gain = 0.18, pan = 0) => {
    const i0 = Math.floor(tAt * SR);
    const f = makeFilter();
    for (let k = 0; k < 4200; k++) {
      const i = i0 + k;
      if (i >= SYNTH_TOTAL) break;
      const u = k / 4200;
      const vac = vacuumEnv((i / SR) % DURATION);
      const trans = f.hp(rand(), 0.45) * Math.exp(-u * 24) * 0.55;
      const body = Math.sin(2 * Math.PI * (140 - u * 45) * (k / SR)) * Math.exp(-u * 14) * 0.65;
      const thump = Math.sin(2 * Math.PI * 62 * (k / SR)) * Math.exp(-u * 10) * 0.55;
      addStereo(sfxL, sfxR, i, (trans + body + thump) * gain * vac, pan);
    }
  };
  [0.18, 0.31, 0.92, 1.05, 1.72, 1.85, 3.10, 3.25, 4.35, 4.50, 27.95, 28.12, 28.58, 28.72].forEach((tc, idx) => {
    addRailClack(tc, idx < 6 ? 0.18 : 0.13, (idx % 2 ? 0.25 : -0.25));
  });

  // 2C. Varied Transition Swooshes (never identical!)
  const addSwoosh = (tAt, dur, fLo, fHi, gain, panA, panB) => {
    const i0 = Math.floor(tAt * SR);
    const n = Math.floor(dur * SR);
    const f = makeFilter();
    for (let k = 0; k < n; k++) {
      const i = i0 + k;
      if (i >= SYNTH_TOTAL) break;
      const u = k / n;
      const env = Math.sin(u * Math.PI) ** 1.4;
      const cut = 0.04 + 0.35 * (fLo / 1000 + ((fHi - fLo) / 1000) * u);
      const nz = f.lp(rand(), clamp(cut, 0.03, 0.6));
      addStereo(sfxL, sfxR, i, nz * env * gain, panA + (panB - panA) * u);
    }
  };
  addSwoosh(2.44, 0.24, 300, 1200, 0.24, -0.6, 0.6);
  addSwoosh(9.26, 0.22, 950, 260, 0.22, 0.5, -0.5);
  addSwoosh(27.05, 0.26, 420, 1450, 0.20, 0.6, -0.6);

  // 2D. Magnetic Contactor / Reversal Clunk at 11.20s ("membalik cara kerjanya")
  {
    const i0 = Math.floor(11.20 * SR);
    const n = Math.floor(0.45 * SR);
    const f = makeFilter();
    for (let k = 0; k < n; k++) {
      const u = k / n;
      const tL = k / SR;
      const clunk = Math.sin(2 * Math.PI * (185 * Math.exp(-tL * 8) + 75) * tL) * Math.exp(-tL * 18) * 0.55;
      const spark = f.hp(rand(), 0.55) * Math.exp(-tL * 22) * 0.28;
      const hum = Math.sin(2 * Math.PI * 100 * tL) * Math.exp(-tL * 4.5) * 0.22;
      addStereo(sfxL, sfxR, i0 + k, (clunk + spark + hum) * 0.52, 0.0);
    }
  }

  // 2E. Riser building energy into the pre-impact vacuum (17.24 -> 18.89s)
  {
    const i0 = Math.floor(17.24 * SR);
    const i1 = Math.floor(18.89 * SR);
    const n = i1 - i0;
    let ph = 0;
    const f = makeFilter();
    for (let k = 0; k < n; k++) {
      const u = k / n;
      const freq = 140 * Math.pow(6.2, u);
      ph += (2 * Math.PI * freq) / SR;
      const env = Math.pow(u, 2.0) * 0.30;
      const air = f.hp(rand(), 0.45) * Math.pow(u, 2.2) * 0.14;
      addStereo(sfxL, sfxR, i0 + k, (Math.sin(ph) * 0.7 + air) * env, Math.sin(u * 14) * 0.35);
    }
  }

  // 2F. HERO IMPACT: 1.500 V DC PANTOGRAPH ARC SURGE (EXACTLY 19.000s after 100ms vacuum!)
  //     3 layers: (1) crisp high-freq electrical crackle transient,
  //               (2) rich inharmonic arc/transformer body,
  //               (3) deep sub-bass weight (48-85 Hz)!
  {
    const i0 = Math.floor(19.00 * SR);
    const n = Math.floor(1.45 * SR);
    const fH = makeFilter();
    const fL = makeFilter();
    let pSub = 0, pBody = 0;
    for (let k = 0; k < n; k++) {
      const tL = k / SR;
      const u = k / n;
      // Layer 1: High-voltage transient snap & crackle (2-8 kHz)
      const snap = fH.hp(rand(), 0.62) * (Math.exp(-tL * 26) * 1.1 + Math.exp(-tL * 4.5) * 0.35);
      const buzz = Math.sin(2 * Math.PI * 100 * tL) * Math.sign(Math.sin(2 * Math.PI * 300 * tL + rand() * 0.3)) * Math.exp(-tL * 3.8) * 0.25;
      // Layer 2: Sweep electric body whoosh flying along catenary
      const fBody = 420 * Math.exp(-tL * 2.2) + 120;
      pBody += (2 * Math.PI * fBody) / SR;
      const body = (Math.sin(pBody) * 0.55 + Math.sin(pBody * 1.48) * 0.30) * Math.exp(-tL * 3.0) * 0.65;
      // Layer 3: Sub-bass weight chest punch
      const fSub = 92 * Math.exp(-tL * 5.2) + 46;
      pSub += (2 * Math.PI * fSub) / SR;
      const sub = Math.sin(pSub) * Math.exp(-tL * 3.6) * 0.92;

      const out = fL.lp((snap * 0.42 + buzz * 0.35 + body * 0.55 + sub * 0.78), 0.75);
      const pan = -0.35 + 0.85 * Math.min(1, u * 1.4); // moves left->right from KRL1 to KRL2!
      addStereo(sfxL, sfxR, i0 + k, out * 0.78, pan);
    }
  }

  // 2G. Graph soft digital counter ticks (23.00 -> 24.42s)
  for (let s = 0; s < 14; s++) {
    const tAt = 23.00 + s * 0.105;
    const i0 = Math.floor(tAt * SR);
    const freq = 520 + s * 38;
    for (let k = 0; k < 1400; k++) {
      const env = Math.exp(-k / 260);
      addStereo(sfxL, sfxR, i0 + k, Math.sin(2 * Math.PI * freq * (k / SR)) * env * 0.08, 0.1);
    }
  }

  // Add subtle station canopy reflections
  addStationReverb(sfxL, sfxR, 0.22);

  // Circular wrap-around tail -> head on both Music and SFX!
  const wMus = wrapTailIntoHead(musL, musR, TOTAL, Math.round(0.008 * SR));
  const wSfx = wrapTailIntoHead(sfxL, sfxR, TOTAL, Math.round(0.008 * SR));

  // Combined stem (musik + sfx without VO) saved at episode root per brief!
  const stemL = new Float32Array(TOTAL);
  const stemR = new Float32Array(TOTAL);
  for (let i = 0; i < TOTAL; i++) {
    stemL[i] = wMus.outL[i] * 0.72 + wSfx.outL[i] * 0.90;
    stemR[i] = wMus.outR[i] * 0.72 + wSfx.outR[i] * 0.90;
  }
  const seamStep = measureCircularSeamStep(stemL, stemR);
  const stemPath = path.join(EPISODE_ROOT, 'stem-musik-sfx.wav');
  writeWavStereo(stemPath, stemL, stemR);

  // Sidechain-ducked mix (VO +6.5..+9 dB clearly above music!)
  const mixL = new Float32Array(TOTAL);
  const mixR = new Float32Array(TOTAL);
  let env = 0;
  const att = Math.exp(-1 / (0.018 * SR));
  const rel = Math.exp(-1 / (0.24 * SR));
  let voSq = 0, musSq = 0;

  for (let i = 0; i < TOTAL; i++) {
    const v = vo[i];
    const absV = Math.abs(v);
    env = absV > env ? att * env + (1 - att) * absV : rel * env + (1 - rel) * absV;
    const duck = 1.0 - 0.52 * clamp(env * 4.2, 0, 1); // duck music cleanly under speech
    const mL = wMus.outL[i] * 0.96 * duck;
    const mR = wMus.outR[i] * 0.96 * duck;
    const sL = wSfx.outL[i] * 0.88 * (0.68 + 0.32 * duck);
    const sR = wSfx.outR[i] * 0.88 * (0.68 + 0.32 * duck);

    mixL[i] = v * 0.92 + mL + sL;
    mixR[i] = v * 0.92 + mR + sR;
    if (env > 0.04) {
      voSq += v * v * 0.92 * 0.92;
      musSq += 0.5 * (mL * mL + mR * mR);
    }
  }
  const snrDb = Number((10 * Math.log10((voSq + 1e-9) / (musSq + 1e-9))).toFixed(1));

  // Verify vacuum beat depth on stem!
  const vi0 = Math.floor(18.905 * SR), vi1 = Math.floor(18.995 * SR);
  let vSq = 0;
  for (let i = vi0; i < vi1; i++) vSq += 0.5 * (stemL[i] * stemL[i] + stemR[i] * stemR[i]);
  const vacDb = Number((20 * Math.log10(Math.sqrt(vSq / Math.max(1, vi1 - vi0)) + 1e-7)).toFixed(1));

  const rawMixPath = path.join(AUDIO_DIR, 'mix-raw.wav');
  const mixFinalPath = path.join(AUDIO_DIR, 'mix-final.wav');
  writeWavStereo(rawMixPath, mixL, mixR);

  // 2-Pass FFmpeg loudnorm (-14.0 LUFS, TP <= -1.8 dBTP)
  const pass1 = spawnSync('ffmpeg', [
    '-y', '-i', rawMixPath,
    '-af', 'loudnorm=I=-14.0:TP=-1.8:LRA=7:print_format=json',
    '-f', 'null', '-',
  ], { encoding: 'utf8' });
  const jsonMatch = (pass1.stderr || '').match(/\{[\s\S]*\}/);
  let normFilter = 'loudnorm=I=-14.0:TP=-1.8:LRA=7';
  if (jsonMatch) {
    const m = JSON.parse(jsonMatch[0]);
    normFilter = `loudnorm=I=-14.0:TP=-1.8:LRA=7:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
  }
  const exactStr = DURATION.toFixed(6);
  const pass2 = spawnSync('ffmpeg', [
    '-y', '-v', 'error', '-i', rawMixPath,
    '-af', `${normFilter},afade=t=in:st=0:d=0.008,afade=t=out:st=${(DURATION - 0.010).toFixed(4)}:d=0.010,apad=whole_dur=${exactStr},atrim=0:${exactStr}`,
    '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le',
    mixFinalPath,
  ], { encoding: 'utf8' });
  if (pass2.status !== 0) throw new Error('FFmpeg loudnorm pass2 failed: ' + pass2.stderr);

  fs.unlinkSync(rawMixPath);
  const bytesMix = fs.statSync(mixFinalPath).size;
  return { mixFinalPath, stemPath, bytesMix, snrDb, vacDb, seamStep };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const info = generateAudioBundle();
  console.log('Audio generated:', info);
}
