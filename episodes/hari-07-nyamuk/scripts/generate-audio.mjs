// Procedural 48 kHz stereo music + 3-layer foley + owner VO master mixer for Hari 7 FINAL.
// Infinite Loop v3 Standard: circular wrap-around reverb/ambience tail + exact frame-locked samples.
// Exports BOTH separate stem-musik-sfx-final.wav AND audio/master_mix_final.wav (-14 LUFS, TP <= -1.5 dBTP).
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
const EP_ROOT = path.resolve(__dirname, '..');
const CFG = JSON.parse(fs.readFileSync(path.join(EP_ROOT, 'config', 'config.json'), 'utf8'));

const SR = CFG.audio.sampleRate || 48000;
const LOCK = computeFrameLockedDuration(CFG.video.duration, CFG.video.fps, SR);
const DURATION = LOCK.exactDurationSec;
const TOTAL = LOCK.exactAudioSamples;
const PAD_SAMPLES = Math.round(1.5 * SR); // Extra synthesis pad wrapped circularly into t=0!
const EXT_TOTAL = TOTAL + PAD_SAMPLES;

const VO_PATH = path.join(EP_ROOT, CFG.audio.voFile || 'audio/vo_timed_baru.wav');
const STEM_OUT = path.join(EP_ROOT, 'stem-musik-sfx-final.wav');
const MASTER_OUT = path.join(EP_ROOT, 'audio', 'master_mix_final.wav');

const clamp = (x, a = -1, b = 1) => Math.min(b, Math.max(a, x));

let seed = 0x7a9c1b3d;
function rand() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return (seed / 4294967296) * 2 - 1;
}

function makeFilter() {
  let lp = 0, lp2 = 0, hp = 0, prev = 0;
  return {
    lp(x, a) { lp += a * (x - lp); return lp; },
    lp2(x, a) { lp += a * (x - lp); lp2 += a * (lp - lp2); return lp2; },
    hp(x, a) { hp = a * (hp + x - prev); prev = x; return hp; },
  };
}

function readWavMono48k(wavPath) {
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
      dataStart = pos + 8;
      dataLen = sz;
      break;
    }
    pos += 8 + sz + (sz % 2);
  }
  if (!fmt || !dataLen || fmt.audioFormat !== 1 || fmt.bitsPerSample !== 16) {
    throw new Error(`Unsupported WAV in ${wavPath}`);
  }
  const nFrames = Math.floor(dataLen / (fmt.channels * 2));
  const out = new Float32Array(nFrames);
  let off = dataStart;
  for (let i = 0; i < nFrames; i++) {
    let s = 0;
    for (let ch = 0; ch < fmt.channels; ch++) {
      s += raw.readInt16LE(off) / 32768;
      off += 2;
    }
    out[i] = s / fmt.channels;
  }
  return out;
}

function writeWavStereo(outPath, left, right, drive = 0.90) {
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
    const l = Math.tanh(left[i] * drive);
    const r = Math.tanh(right[i] * drive);
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(l * 32767))), off);
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(r * 32767))), off + 2);
    off += 4;
  }
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, buf);
}

function vacuumEnv(t) {
  let mult = 1.0;
  for (const v of CFG.audio.vacuums) {
    if (t >= v.start && t <= v.end) {
      const fi = clamp((t - v.start) / 0.018, 0, 1);
      const fo = clamp((v.end - t) / 0.008, 0, 1);
      mult = Math.min(mult, 1.0 - v.depth * Math.min(fi, fo));
    }
  }
  return mult;
}

function loudnormTwoPass(inPath, outPath, targetI = -14.0, targetTP = -2.0) {
  const p1 = spawnSync(
    'ffmpeg',
    ['-y', '-i', inPath, '-af', `loudnorm=I=${targetI}:TP=${targetTP}:LRA=11:print_format=json`, '-f', 'null', '-'],
    { encoding: 'utf8' }
  );
  if (p1.status !== 0) throw new Error('loudnorm pass 1 failed: ' + p1.stderr);
  const matches = p1.stderr.match(/\{[\s\S]*?\}/g);
  if (!matches) {
    fs.copyFileSync(inPath, outPath);
    return null;
  }
  const j = JSON.parse(matches[matches.length - 1]);
  const af =
    `highpass=f=32,` +
    `loudnorm=I=${targetI}:TP=${targetTP}:LRA=11:` +
    `measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true,` +
    `alimiter=limit=0.78:attack=2:release=40:level=false,` +
    `atrim=0:${DURATION.toFixed(6)},asetpts=PTS-STARTPTS`;
  const p2 = spawnSync(
    'ffmpeg',
    ['-y', '-v', 'error', '-i', inPath, '-af', af, '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', outPath],
    { encoding: 'utf8' }
  );
  if (p2.status !== 0) throw new Error('loudnorm pass 2 failed: ' + p2.stderr);
  return j;
}

function computeRmsDb(bufL, bufR, mask = null) {
  let sum = 0, cnt = 0;
  for (let i = 0; i < bufL.length; i++) {
    if (mask && !mask[i]) continue;
    sum += 0.5 * (bufL[i] * bufL[i] + bufR[i] * bufR[i]);
    cnt++;
  }
  if (!cnt) return -99;
  return 20 * Math.log10(Math.sqrt(sum / cnt) + 1e-9);
}

export function generateAllAudio() {
  // Synthesize extended buffers for circular tail wrap-around (zero dead-tail / click-free loop!)
  const extML = new Float32Array(EXT_TOTAL);
  const extMR = new Float32Array(EXT_TOTAL);
  const extSL = new Float32Array(EXT_TOTAL);
  const extSR = new Float32Array(EXT_TOTAL);

  // Load owner VO (1.00x stretch, frame-locked 839f = 27.966667s)
  const rawVo = readWavMono48k(VO_PATH);
  const vo = new Float32Array(TOTAL);
  let voPeak = 0;
  for (let i = 0; i < Math.min(rawVo.length, TOTAL); i++) {
    vo[i] = rawVo[i];
    voPeak = Math.max(voPeak, Math.abs(rawVo[i]));
  }
  const voGain = voPeak > 0 ? 0.90 / voPeak : 1.0;
  for (let i = 0; i < TOTAL; i++) vo[i] *= voGain;

  // Smooth sidechain ducking envelope so VO stays +6 to +9 dB over music bed!
  const duck = new Float32Array(TOTAL);
  const speechMask = new Uint8Array(TOTAL);
  let env = 0;
  for (let i = 0; i < TOTAL; i++) {
    const a = Math.abs(vo[i]);
    env = a > env ? env + (a - env) * 0.022 : env + (a - env) * 0.00055;
    const spk = clamp((env - 0.015) / 0.045, 0, 1);
    duck[i] = 1.0 - 0.50 * spk;
    if (env > 0.032) speechMask[i] = 1;
  }

  const addSfx = (t0, dur, pan, fn) => {
    const i0 = Math.max(0, Math.floor(t0 * SR));
    const i1 = Math.min(EXT_TOTAL, Math.floor((t0 + dur) * SR));
    const p = clamp(pan, -1, 1);
    const gl = Math.cos(((p + 1) * Math.PI) / 4);
    const gr = Math.sin(((p + 1) * Math.PI) / 4);
    for (let i = i0; i < i1; i++) {
      const dt = (i - i0) / SR;
      const v = fn(dt, dt / dur);
      extSL[i] += v * gl;
      extSR[i] += v * gr;
    }
  };

  // --- 1. Bio-Science Tension Music Arc (quantized loop-friendly E minor bed, NO dead-tail fade-out!) ---
  const bpm = CFG.audio.bpm || 122;
  const subStep = 60 / bpm / 2;
  const scaleE = [164.81, 196.0, 220.0, 246.94, 293.66, 329.63];
  const scaleC = [130.81, 164.81, 196.0, 246.94, 261.63, 329.63];
  const bedFlt = makeFilter();
  const bassFlt = makeFilter();

  for (let i = 0; i < EXT_TOTAL; i++) {
    const t = i / SR;
    // Wrap tail smoothly back to Em Hook root so reverb/pad flows straight into Frame 0!
    const vac = vacuumEnv(t);
    const tailDecay = t > DURATION ? Math.exp(-(t - DURATION) * 3.5) : 1.0;
    const gEnv = vac * tailDecay;

    const root =
      t < 6.60 ? 82.41 :   // E2 Hook
      t < 11.42 ? 65.41 :  // C2 Breakdown
      t < 15.16 ? 73.42 :  // D2 Cross-section
      t < 18.775 ? 55.00 : // A1 Sawing tension build
      t < 19.92 ? 61.74 :  // B1 Calm microscopic bypass
      t < 24.42 ? 65.41 :  // C2 Force scale & comparison
      82.41;               // E2 Loop bridge straight back into E2 Hook!

    const energy =
      t < 1.88 ? 0.92 :
      t < 6.60 ? 0.84 :
      t < 11.42 ? 0.88 :
      t < 15.16 ? 0.94 :
      t < 18.68 ? 1.16 :
      t < 19.92 ? 0.86 :
      t < 21.96 ? 1.02 :
      t < 24.42 ? 0.92 :
      0.92;

    const rawBass = Math.sin(2 * Math.PI * root * t) * 0.115 + Math.sin(2 * Math.PI * root * 2 * t) * 0.030;
    const bass = bassFlt.lp(rawBass, 0.065) * gEnv * energy;

    const stepIdx = Math.floor(t / subStep);
    const stepPos = (t % subStep) / subStep;
    const sc = (t >= 6.60 && t < 11.42) || (t >= 19.92 && t < 24.42) ? scaleC : scaleE;
    const pat = [0, 2, 1, 4, 0, 3, 5, 2];
    const fNote = sc[pat[stepIdx % pat.length]];
    const pluck = (Math.sin(2 * Math.PI * fNote * t) + 0.22 * Math.sin(2 * Math.PI * fNote * 2 * t)) * Math.exp(-stepPos * 12);

    let kick = 0;
    if (stepIdx % 4 === 0) {
      const kd = stepPos * subStep;
      kick = Math.sin(2 * Math.PI * (82 * Math.exp(-kd * 24) + 42) * kd) * Math.exp(-kd * 20) * 0.125;
    }
    const hat = stepIdx % 2 === 1 ? bedFlt.hp(rand(), 0.78) * Math.exp(-stepPos * 28) * 0.015 : 0;

    const pad = (t >= 6.60 && t < 11.42) || (t >= 18.80 && t < 19.92) || (t >= 26.8)
      ? (Math.sin(2 * Math.PI * root * 4 * t) * 0.018 + Math.sin(2 * Math.PI * root * 6 * t) * 0.010)
      : 0;

    const p = pluck * 0.038 * energy * gEnv;
    const k = kick * energy * gEnv;
    const h = hat * gEnv;
    extML[i] = bass + p + k + h + pad * gEnv;
    extMR[i] = bass + p * 0.90 + k + h * 0.85 + pad * 0.92 * gEnv;
  }

  // --- 2. Cinema 3-Layer Foley SFX (anchored to vo_baru_words_rms.json!) ---
  const addWhip = (t0, kind, pitch = 1.0, dir = 1) => {
    const f = makeFilter();
    if (kind === 'air') {
      addSfx(t0, 0.16, dir * 0.25, (dt, u) => (f.lp(rand(), 0.18 + 0.34 * u) * 0.32 + Math.sin(2 * Math.PI * (220 + 440 * u) * pitch * dt) * 0.08) * Math.sin(Math.PI * u) * 0.60);
    } else if (kind === 'cloth') {
      addSfx(t0, 0.15, -dir * 0.2, (dt, u) => f.lp2(rand(), 0.11 + 0.15 * u) * 0.40 * Math.sin(Math.PI * u) * 0.58);
    } else {
      addSfx(t0, 0.18, dir * 0.15, (dt, u) => (Math.sin(2 * Math.PI * (96 - 46 * u) * pitch * dt) * Math.exp(-dt * 12) * 0.25 + f.lp(rand(), 0.11) * Math.sin(Math.PI * u) * 0.15) * 0.62);
    }
  };
  addWhip(1.80, 'air', 1.05, 1);
  addWhip(6.52, 'sub', 0.95, -1);
  addWhip(11.34, 'cloth', 1.02, 1);
  addWhip(15.08, 'air', 1.22, -1);
  addWhip(19.84, 'sub', 1.08, 1);
  addWhip(21.88, 'cloth', 0.90, -1);
  addWhip(24.34, 'air', 0.92, 1);

  // Shot 1A: Giant needle glide & hook tap at "jarum." (0.96s)
  {
    const f = makeFilter();
    addSfx(0.18, 0.72, -0.24, (dt, u) => (f.lp(rand(), 0.12 + 0.20 * u) * 0.18 + Math.sin(2 * Math.PI * (130 + 190 * u) * dt) * 0.035) * Math.sin(Math.PI * u) * 0.65);
    addSfx(0.96, 0.36, -0.22, (dt) => {
      const snap = f.hp(rand(), 0.58) * Math.exp(-dt * 95) * 0.30;
      const body = (Math.sin(2 * Math.PI * 205 * dt) * 0.22 + Math.sin(2 * Math.PI * 395 * dt) * 0.10) * Math.exp(-dt * 20);
      const sub = Math.sin(2 * Math.PI * (88 * Math.exp(-dt * 15) + 46) * dt) * Math.exp(-dt * 12) * 0.42;
      return (snap + body + sub) * 0.72;
    });
  }

  // Shot 1B: Deep needle pain alarm ("meringis" ~3.45s) + feather-light mosquito landing ("gigitan" 4.78s)
  {
    const f = makeFilter();
    addSfx(3.45, 0.44, -0.22, (dt) => {
      const snap = f.hp(rand(), 0.52) * Math.exp(-dt * 75) * 0.26;
      const body = Math.sin(2 * Math.PI * 185 * dt) * Math.exp(-dt * 14) * 0.24;
      const sub = Math.sin(2 * Math.PI * (80 * Math.exp(-dt * 12) + 44) * dt) * Math.exp(-dt * 10) * 0.44;
      return (snap + body + sub) * 0.76;
    });
    [3.55, 3.92].forEach((tp) => {
      addSfx(tp, 0.14, -0.22, (dt) => Math.sin(2 * Math.PI * 240 * dt) * Math.exp(-dt * 22) * 0.12);
    });
    addSfx(4.78, 0.10, 0.25, (dt) => f.hp(rand(), 0.74) * Math.exp(-dt * 150) * 0.12 + Math.sin(2 * Math.PI * 1800 * dt) * Math.exp(-dt * 60) * 0.06);
    addSfx(5.55, 0.14, 0.15, (dt) => Math.sin(2 * Math.PI * (2400 + 800 * dt) * dt) * Math.exp(-dt * 32) * 0.055);
  }

  // Shot 2: /breakdown 6 micro-servo clicks as stylets fan apart (7.75..9.95s)
  for (let k = 0; k < 6; k++) {
    const tk = 7.75 + k * 0.28;
    const f = makeFilter();
    addSfx(tk, 0.13, -0.3 + k * 0.12, (dt, u) => {
      const click = f.hp(rand(), 0.76) * Math.exp(-dt * 150) * 0.14;
      const chirp = Math.sin(2 * Math.PI * (460 + k * 95 + 120 * u) * dt) * Math.sin(Math.PI * u) * 0.065;
      return click + chirp;
    });
  }

  // Shot 3: Diegetic Laser Scan Sweep (11.68..12.42s) + Soft Chitin Flex (13.32..14.65s)
  {
    const f = makeFilter();
    addSfx(11.68, 0.74, 0.0, (dt, u) => {
      const hum = Math.sin(2 * Math.PI * (280 + 480 * u) * dt) * 0.08 + Math.sin(2 * Math.PI * (840 + 420 * u) * dt) * 0.03;
      const air = f.hp(rand(), 0.68) * 0.065;
      return (hum + air) * Math.sin(Math.PI * u);
    });
    addSfx(13.32, 1.32, -0.15, (dt, u) => {
      const flex = Math.sin(2 * Math.PI * (165 + 45 * Math.sin(dt * 18)) * dt) * 0.04;
      const grain = f.lp(rand(), 0.16) * 0.10;
      return (flex + grain) * Math.sin(Math.PI * u) * 0.75;
    });
  }

  // Shot 4: Delicate 15 Hz Micro-Chitin Sawing + Climax Riser bridging pause into 95ms Vacuum Beat!
  {
    const f = makeFilter();
    addSfx(15.38, 3.28, 0.0, (dt, u) => {
      const rise = 0.45 + 0.60 * Math.pow(u, 1.35);
      const buzz15 = 0.5 + 0.5 * Math.sin(2 * Math.PI * 15 * dt);
      const grain = f.hp(rand(), 0.72) * 0.17 * buzz15;
      const chitin = Math.sin(2 * Math.PI * (1950 + 380 * Math.sin(2 * Math.PI * 15 * dt)) * dt) * 0.036;
      const cut = u > 0.96 ? (1 - u) / 0.04 : 1;
      return (grain + chitin) * rise * cut * 0.80;
    });
    // Tension riser inside natural SFX pocket (18.21 -> 18.67s) so zero dead-air before Vacuum!
    const rf = makeFilter();
    addSfx(18.21, 0.45, 0.0, (dt, u) => {
      const tone = Math.sin(2 * Math.PI * (220 + 620 * u * u) * dt) * 0.085;
      const air = rf.hp(rand(), 0.55 - 0.25 * u) * 0.18 * u;
      const fadeOut = u > 0.92 ? (1 - u) / 0.08 : 1;
      return (tone + air) * (0.25 + 0.75 * u) * fadeOut;
    });
  }

  // HERO MICRO-ENTRY IMPACT right after 95 ms Vacuum Beat (18.775s)!
  {
    const f = makeFilter();
    addSfx(18.775, 0.58, 0.05, (dt) => {
      const transient = f.hp(rand(), 0.60) * Math.exp(-dt * 78) * 0.58;
      const buzz = (Math.sin(2 * Math.PI * (1480 + 280 * Math.sin(2 * Math.PI * 15 * dt)) * dt) * 0.12 +
        Math.sin(2 * Math.PI * 2650 * dt) * 0.07) * Math.exp(-dt * 11);
      const slip = f.lp(rand(), 0.22) * Math.exp(-dt * 15) * 0.24;
      const sub = Math.sin(2 * Math.PI * (50 + 54 * Math.exp(-dt * 18)) * dt) * Math.exp(-dt * 7.5) * 0.62;
      return (transient + buzz + slip + sub) * 0.90;
    });
  }

  // Shot 6A: /graph acceleration ticks + Lock Chord (21.32s)
  for (let i = 0; i < 14; i++) {
    const u = i / 13;
    addSfx(20.05 + u * 1.24, 0.05, 0.0, (dt) => Math.sin(2 * Math.PI * (440 + u * 920) * dt) * Math.exp(-dt * 68) * 0.058);
  }
  addSfx(21.32, 0.55, 0.0, (dt) => {
    const ch = Math.sin(2 * Math.PI * 523.25 * dt) * 0.12 + Math.sin(2 * Math.PI * 659.25 * dt) * 0.10 + Math.sin(2 * Math.PI * 783.99 * dt) * 0.10;
    const sub = Math.sin(2 * Math.PI * 65.41 * dt) * Math.exp(-dt * 8) * 0.22;
    return ch * Math.exp(-dt * 4.8) + sub;
  });

  // Shot 7: Enlarged saliva amber droplet bloop + retraction glide + histamine bloom + wing hum + loop zoom-whoosh!
  addSfx(24.58, 0.24, 0.15, (dt, u) => Math.sin(2 * Math.PI * (300 + 280 * u) * dt) * Math.sin(Math.PI * u) * 0.15);
  {
    const f = makeFilter();
    addSfx(24.92, 0.42, 0.0, (dt, u) => f.lp(rand(), 0.14 + 0.18 * (1 - u)) * 0.16 * Math.sin(Math.PI * u));
  }
  addSfx(25.25, 0.36, -0.25, (dt) => Math.sin(2 * Math.PI * 190 * dt) * Math.exp(-dt * 12) * 0.16 + Math.sin(2 * Math.PI * 78 * dt) * Math.exp(-dt * 10) * 0.22);

  // Subtle mosquito wing-hum Easter egg panned RIGHT (25.55..27.15s)
  {
    const f = makeFilter();
    addSfx(25.55, 1.55, 0.52, (dt, u) => {
      const fBase = 485 + 26 * Math.sin(dt * 4.8) + 16 * Math.cos(dt * 11);
      const buzz = Math.sin(2 * Math.PI * fBase * dt) * 0.050 +
        Math.sin(2 * Math.PI * fBase * 2 * dt) * 0.025 +
        Math.sin(2 * Math.PI * fBase * 3 * dt) * 0.010 +
        f.hp(rand(), 0.72) * 0.018;
      const envW = Math.sin(Math.PI * clamp(u / 0.18, 0, 0.5)) * (u > 0.78 ? (1 - u) / 0.22 : 1);
      return buzz * envW * 0.85;
    });
  }

  // Smooth diegetic cycle zoom-dive air swoosh bridging end of Shot 7 right into Frame 0!
  {
    const f = makeFilter();
    addSfx(27.32, 0.78, 0.0, (dt, u) => (f.lp(rand(), 0.14 + 0.24 * u) * 0.22 + Math.sin(2 * Math.PI * (180 + 220 * u) * dt) * 0.04) * Math.sin(Math.PI * u) * 0.58);
  }

  // Circular wrap-around tail -> head so music & loop swooshes have ZERO clicks/pops!
  const { outL: mL, outR: mR } = wrapTailIntoHead(extML, extMR, TOTAL, 240);
  const { outL: sL, outR: sR } = wrapTailIntoHead(extSL, extSR, TOTAL, 240);
  const seamStepMusic = measureCircularSeamStep(mL, mR);
  const seamStepSfx = measureCircularSeamStep(sL, sR);

  // Separate reusable stem (NO VO)
  const stemL = new Float32Array(TOTAL);
  const stemR = new Float32Array(TOTAL);
  for (let i = 0; i < TOTAL; i++) {
    stemL[i] = mL[i] * 0.78 + sL[i] * 0.85;
    stemR[i] = mR[i] * 0.78 + sR[i] * 0.85;
  }

  // Calibrated Master Mix (VO sits cleanly +7 to +8.5 dB over ducked music bed!)
  const MUSIC_GAIN = 1.32;
  const SFX_GAIN = 0.80;
  const rawMixL = new Float32Array(TOTAL);
  const rawMixR = new Float32Array(TOTAL);
  const musicOnlyDuckL = new Float32Array(TOTAL);
  const musicOnlyDuckR = new Float32Array(TOTAL);
  for (let i = 0; i < TOTAL; i++) {
    const vac = vacuumEnv(i / SR);
    musicOnlyDuckL[i] = mL[i] * duck[i] * MUSIC_GAIN;
    musicOnlyDuckR[i] = mR[i] * duck[i] * MUSIC_GAIN;
    rawMixL[i] = vo[i] * 0.96 + musicOnlyDuckL[i] + sL[i] * vac * SFX_GAIN;
    rawMixR[i] = vo[i] * 0.96 + musicOnlyDuckR[i] + sR[i] * vac * SFX_GAIN;
  }

  const voActiveDb = computeRmsDb(vo, vo, speechMask);
  const musicDuckDb = computeRmsDb(musicOnlyDuckL, musicOnlyDuckR, speechMask);
  const voOverMusicDb = voActiveDb - musicDuckDb;

  const tmpStem = path.join(EP_ROOT, '.tmp-stem-final.wav');
  const tmpMaster = path.join(EP_ROOT, '.tmp-master-final.wav');
  writeWavStereo(tmpStem, stemL, stemR, 0.92);
  writeWavStereo(tmpMaster, rawMixL, rawMixR, 0.88);

  const stemPass = loudnormTwoPass(tmpStem, STEM_OUT, -14.0, -2.0);
  const masterPass = loudnormTwoPass(tmpMaster, MASTER_OUT, -14.0, -2.2);

  fs.rmSync(tmpStem, { force: true });
  fs.rmSync(tmpMaster, { force: true });

  console.log(`Frame-locked audio: ${TOTAL} samples (${DURATION.toFixed(6)}s, ${LOCK.totalFrames}f@${LOCK.fps})`);
  console.log(`Circular seam step: music=${seamStepMusic} | sfx=${seamStepSfx}`);
  console.log(`VO active RMS: ${voActiveDb.toFixed(1)} dBFS | Ducked music RMS: ${musicDuckDb.toFixed(1)} dBFS | VO-over-music: +${voOverMusicDb.toFixed(1)} dB`);
  console.log(`Stem: ${STEM_OUT} (${(fs.statSync(STEM_OUT).size / 1024 / 1024).toFixed(2)} MB) raw I=${stemPass?.input_i} LUFS`);
  console.log(`Master: ${MASTER_OUT} (${(fs.statSync(MASTER_OUT).size / 1024 / 1024).toFixed(2)} MB) raw I=${masterPass?.input_i} LUFS`);

  return {
    stemPath: STEM_OUT,
    masterPath: MASTER_OUT,
    voOverMusicDb: Number(voOverMusicDb.toFixed(2)),
    voActiveDb: Number(voActiveDb.toFixed(2)),
    musicDuckDb: Number(musicDuckDb.toFixed(2)),
    seamStepMusic,
    seamStepSfx,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  generateAllAudio();
}
