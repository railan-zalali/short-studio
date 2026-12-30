// Cinema-grade 48 kHz stereo music + real PD foley + circular wrap-around audio generator for Hari 04
// (v3 True Infinite Loop, 28.500s = 855 frames @ 30 fps, ZERO clicks/pops at seam!).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  computeFrameLockedDuration,
  measureCircularSeamStep,
  wrapTailIntoHead,
} from '../../../scripts/loop-audio-utils.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EPISODE_ROOT = path.resolve(__dirname, '..');
const CFG = JSON.parse(fs.readFileSync(path.join(EPISODE_ROOT, 'config', 'config.json'), 'utf8'));

const SR = CFG.audio.sampleRate || 48000;
const LOCK = computeFrameLockedDuration(CFG.video.duration, CFG.video.fps, SR);
const DURATION = LOCK.exactDurationSec;
const TOTAL = LOCK.exactAudioSamples;
const TAIL_PAD_SEC = 1.5;
const GEN_TOTAL = TOTAL + Math.round(TAIL_PAD_SEC * SR);

const clamp = (x, a = -1, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;

let seed = 0x77b12c4d;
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
    bp(x, lo, hi) { return this.lp(this.hp(x, hpA(lo)), lpA(hi)); },
  };
}
function lpA(hz) { return clamp(1 - Math.exp((-2 * Math.PI * hz) / SR), 0.001, 0.99); }
function hpA(hz) { return clamp(Math.exp((-2 * Math.PI * hz) / SR), 0.01, 0.999); }

function vacuumEnv(t) {
  let mult = 1.0;
  for (const v of CFG.audio.vacuums) {
    if (t >= v.start && t <= v.end) {
      const fadeIn = clamp((t - v.start) / 0.014, 0, 1);
      const fadeOut = clamp((v.end - t) / 0.006, 0, 1);
      mult = Math.min(mult, 1.0 - v.depth * Math.min(fadeIn, fadeOut));
    }
  }
  return mult;
}

function readWavStereoFloat(filePath) {
  const buf = fs.readFileSync(filePath);
  let pos = 12;
  let ch = 2;
  let dataStart = 0;
  let dataSize = 0;
  while (pos + 8 <= buf.length) {
    const id = buf.toString('ascii', pos, pos + 4);
    const sz = buf.readUInt32LE(pos + 4);
    if (id === 'fmt ') ch = buf.readUInt16LE(pos + 10);
    if (id === 'data') { dataStart = pos + 8; dataSize = sz; break; }
    pos += 8 + sz + (sz % 2);
  }
  const frames = Math.floor(dataSize / (2 * ch));
  const L = new Float32Array(frames);
  const R = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    const off = dataStart + i * 2 * ch;
    L[i] = buf.readInt16LE(off) / 32768.0;
    R[i] = ch > 1 ? buf.readInt16LE(off + 2) / 32768.0 : L[i];
  }
  return { L, R, frames };
}

// Equal-power crossfade looper so looped PD foley recordings NEVER tick at loop boundaries!
function sampleLooped(wav, sampleIdx, xfadeSamples = 12000) {
  const n = wav.frames;
  const eff = Math.max(1, n - xfadeSamples);
  const k = ((sampleIdx % eff) + eff) % eff;
  if (k < xfadeSamples) {
    const u = k / xfadeSamples;
    const gIn = Math.sin(u * Math.PI * 0.5);
    const gOut = Math.cos(u * Math.PI * 0.5);
    const tail = eff + k;
    return [
      wav.L[k] * gIn + wav.L[tail] * gOut,
      wav.R[k] * gIn + wav.R[tail] * gOut,
    ];
  }
  return [wav.L[k], wav.R[k]];
}

function loadRealFoley() {
  const dir = path.join(EPISODE_ROOT, 'audio', 'foley');
  const tryLoad = (name) => {
    const p = path.join(dir, name);
    return fs.existsSync(p) ? readWavStereoFloat(p) : null;
  };
  return {
    drizzle: tryLoad('foley_drizzle.wav'),
    heavy: tryLoad('foley_heavy_rain.wav'),
    engine: tryLoad('foley_engine.wav'),
    splash: tryLoad('foley_splash.wav'),
  };
}

function writeWavStereo(outPath, left, right) {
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
    const l = Math.tanh(left[i] * 0.90);
    const r = Math.tanh(right[i] * 0.90);
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(l * 32767))), off);
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(r * 32767))), off + 2);
    off += 4;
  }
  fs.writeFileSync(outPath, buf);
}

function runLoudnormTwoPass(inPath, outPath, targetI, targetTP, preFilter = '') {
  const afMeasure = preFilter
    ? `${preFilter},loudnorm=I=${targetI}:TP=${targetTP}:LRA=11:print_format=json`
    : `loudnorm=I=${targetI}:TP=${targetTP}:LRA=11:print_format=json`;
  const p1 = spawnSync('ffmpeg', ['-y', '-i', inPath, '-af', afMeasure, '-f', 'null', '-'], { encoding: 'utf8' });
  if (p1.status !== 0) throw new Error('loudnorm pass 1 failed: ' + p1.stderr);
  const matches = p1.stderr.match(/\{[\s\S]*?\}/g);
  if (!matches) throw new Error('loudnorm JSON missing');
  const j = JSON.parse(matches[matches.length - 1]);
  const limitLin = Math.pow(10, -2.0 / 20).toFixed(4);
  const afApply =
    (preFilter ? `${preFilter},` : '') +
    `loudnorm=I=${targetI}:TP=${targetTP}:LRA=11:` +
    `measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true,` +
    `alimiter=limit=${limitLin}:attack=2:release=45:level=false`;
  const p2 = spawnSync(
    'ffmpeg',
    ['-y', '-v', 'error', '-i', inPath, '-af', afApply, '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', outPath],
    { encoding: 'utf8' }
  );
  if (p2.status !== 0) throw new Error('loudnorm pass 2 failed: ' + p2.stderr);
  return j;
}

// Multi-band physical wet-rubber stick-slip shear layer (far more organic than pure sine sweeps!)
function makeWetSkidLayer(dur, intensity = 1.0) {
  const fHi = makeFilter();
  const fMid = makeFilter();
  const fBody = makeFilter();
  return (dt, u) => {
    const jitter = 1 + 0.08 * Math.sin(2 * Math.PI * 19 * dt) + 0.05 * Math.sin(2 * Math.PI * 43 * dt);
    const baseF = (1180 - 460 * Math.pow(u, 0.65)) * jitter;
    // Band-limited chaotic rubber stick-slip squeal + watery shear hiss
    const n1 = rand();
    const n2 = rand();
    const shearHiss = fHi.lp(fHi.hp(n1, hpA(1900)), lpA(6200)) * 0.42;
    const stickSlip =
      (fMid.lp(fMid.hp(n2, hpA(baseF * 0.72)), lpA(baseF * 1.45)) * 0.55) +
      Math.sin(2 * Math.PI * baseF * dt) * (0.04 + 0.03 * Math.sin(2 * Math.PI * 29 * dt));
    const tireBody = fBody.lp(fBody.hp(n1, hpA(240)), lpA(780)) * 0.24;
    const env = Math.sin(Math.pow(clamp(u), 0.35) * Math.PI) * Math.exp(-dt * 3.1);
    return (shearHiss + stickSlip + tireBody) * env * intensity;
  };
}

export function generateAudioStem(outPath = path.join(EPISODE_ROOT, 'stem-musik-sfx.wav')) {
  const rawL = new Float32Array(GEN_TOTAL);
  const rawR = new Float32Array(GEN_TOTAL);
  const mix = (i, l, r) => {
    if (i >= 0 && i < GEN_TOTAL) {
      rawL[i] += l;
      rawR[i] += r;
    }
  };
  const addPan = (t0, dur, pan, fn) => {
    const i0 = Math.max(0, Math.floor(t0 * SR));
    const i1 = Math.min(GEN_TOTAL, Math.floor((t0 + dur) * SR));
    const p = clamp(pan, -1, 1);
    const gl = Math.cos(((p + 1) * Math.PI) / 4);
    const gr = Math.sin(((p + 1) * Math.PI) / 4);
    for (let i = i0; i < i1; i++) {
      const dt = (i - i0) / SR;
      const v = fn(dt, dt / dur);
      mix(i, v * gl, v * gr);
    }
  };

  // --- 1. Cinematic Suspense Music Arc (generated with +1.5s tail pad for circular wrap-around!) ---
  const bpm = CFG.audio.bpm || 122;
  const subStep = 60 / bpm / 2;
  const arpDm = [146.83, 174.61, 220.0, 196.0, 146.83, 261.63, 220.0, 174.61];
  const arpBb = [116.54, 146.83, 174.61, 220.0, 116.54, 196.0, 174.61, 146.83];
  const bedFlt = makeFilter();
  const bassFlt = makeFilter();
  const rainFltL = makeFilter();
  const rainFltR = makeFilter();

  for (let i = 0; i < GEN_TOTAL; i++) {
    const t = i / SR;
    const isTailPad = t >= DURATION;
    // Tail pad lets ambient reverb/drone decay naturally before wrapping circularly into t=0!
    const padFade = isTailPad ? clamp(1 - (t - DURATION) / TAIL_PAD_SEC, 0, 1) ** 1.6 : 1.0;
    const vac = vacuumEnv(t);
    const env = padFade * vac;

    const root =
      t < 5.66 ? 73.42 :    // D2 urgent hook
      t < 8.20 ? 65.41 :    // C2 drizzle slick setup
      t < 12.50 ? 58.27 :   // Bb1 dry pores
      t < 15.80 ? 61.74 :   // B1 creeping drizzle
      t < 18.76 ? 55.00 :   // A1 rising buoyancy tension
      t < 21.70 ? 49.00 :   // G1 hydro-oil aftermath
      t < 24.48 ? 65.41 :   // C2 graph clarity
      73.42;                // D2 matches Frame 0 key (seamless loop harmony!)

    const energy =
      t < 2.24 ? 0.92 :
      t < 5.66 ? 1.02 :
      t < 8.20 ? 0.95 :
      t < 12.50 ? 0.72 :
      t < 15.80 ? 0.82 :
      t < 18.76 ? 0.98 :
      t < 21.70 ? 1.08 :
      t < 24.48 ? 0.95 :
      0.92; // seamlessly matches t=0 energy!

    const bassRaw = Math.sin(2 * Math.PI * root * t) * 0.13 + Math.sin(2 * Math.PI * root * 2 * t) * 0.036;
    const bass = bassFlt.lp(bassRaw, 0.075) * env * energy;

    const stepIdx = Math.floor(t / subStep);
    const stepPos = (t % subStep) / subStep;
    const scale = t >= 12.50 && t < 18.76 ? arpBb : arpDm;
    const fNote = scale[stepIdx % scale.length];
    const pluck = (Math.sin(2 * Math.PI * fNote * t) + 0.18 * Math.sin(2 * Math.PI * fNote * 2 * t)) * Math.exp(-stepPos * 11.0);

    let kick = 0;
    if (!isTailPad && stepIdx % 4 === 0 && (t < 18.74 || t >= 18.87)) {
      const kd = stepPos * subStep;
      kick = Math.sin(2 * Math.PI * (82 * Math.exp(-kd * 24) + 38) * kd) * Math.exp(-kd * 19) * 0.14;
    }
    const hat = !isTailPad && stepIdx % 2 === 1 ? bedFlt.hp(rand(), 0.80) * Math.exp(-stepPos * 30) * 0.015 : 0;

    // Gentle high-air shimmer rain texture (primary rain body comes from real PD WAVs below!)
    let airLvl = 0;
    if (t < 2.24) airLvl = 0.018;
    else if (t < 5.66) airLvl = 0.055;
    else if (t < 8.20) airLvl = 0.020;
    else if (t >= 12.50 && t < 18.76) airLvl = 0.014;
    else if (t >= 24.48 && !isTailPad) airLvl = 0.018;
    const rl = rainFltL.lp(rainFltL.hp(rand(), 0.65), 0.34) * airLvl * env;
    const rr = rainFltR.lp(rainFltR.hp(rand(), 0.65), 0.34) * airLvl * env;

    const pVal = pluck * 0.044 * energy * env;
    mix(i, bass + pVal + kick * energy * env + hat * env + rl, bass + pVal * 0.92 + kick * energy * env + hat * 0.85 * env + rr);
  }

  // --- 2. Cinema 3-Layer Foley SFX ---
  const addWhip = (t0, kind, pitch = 1.0, dir = 1) => {
    const f = makeFilter();
    if (kind === 'air') {
      addPan(t0, 0.15, dir * 0.25, (dt, u) => (f.lp(rand(), 0.16 + 0.32 * u) * 0.28 + Math.sin(2 * Math.PI * (210 + 440 * u) * pitch * dt) * 0.07) * Math.sin(Math.PI * u));
    } else if (kind === 'swish') {
      addPan(t0, 0.14, -dir * 0.22, (dt, u) => f.lp2(rand(), 0.11 + 0.18 * u) * 0.34 * Math.sin(Math.PI * u));
    } else {
      addPan(t0, 0.18, dir * 0.15, (dt, u) => (Math.sin(2 * Math.PI * (92 - 44 * u) * pitch * dt) * Math.exp(-dt * 12) * 0.25 + f.lp(rand(), 0.10) * Math.sin(Math.PI * u) * 0.15));
    }
  };
  addWhip(2.18, 'air', 1.08, 1);
  addWhip(5.60, 'sub', 0.94, -1);
  addWhip(8.14, 'air', 1.24, -1);
  addWhip(12.44, 'swish', 0.86, 1);
  addWhip(21.64, 'sub', 1.06, -1);
  addWhip(24.42, 'air', 0.92, 1);

  // Shot 1A Hook subtle wet tire micro-slip shear (0.85s)
  addPan(0.84, 0.42, 0.12, makeWetSkidLayer(0.42, 0.24));

  // Shot 1B Heavy rain spray rush (2.24 -> 5.66s)
  {
    const f = makeFilter();
    addPan(2.24, 3.38, 0.0, (dt, u) => f.lp(f.hp(rand(), 0.45), 0.28) * 0.14 * (0.65 + 0.35 * Math.sin(u * Math.PI)));
  }

  // Shot 2 Diegetic Laser Asphalt Slice sweep (8.40 -> 9.75s)
  {
    const f = makeFilter();
    addPan(8.40, 1.35, 0.0, (dt, u) => {
      const hum = Math.sin(2 * Math.PI * (220 + 480 * u) * dt) * 0.08 + Math.sin(2 * Math.PI * (680 + 540 * u) * dt) * 0.032;
      const fizz = f.hp(rand(), 0.68) * 0.06;
      return (hum + fizz) * Math.sin(Math.PI * u);
    });
  }

  // Shot 4A Subtle drizzle water droplet plinks into asphalt pores (12.80 -> 15.50s)
  [12.82, 13.28, 13.78, 14.32, 14.84, 15.32].forEach((td, i) => {
    const f0 = 620 + (i % 4) * 140;
    addPan(td, 0.11, -0.35 + (i % 3) * 0.35, (dt, u) => Math.sin(2 * Math.PI * (f0 + 480 * u * u) * dt) * Math.exp(-dt * 34) * 0.09);
  });

  // Shot 4B Oil buoyancy bubbles rising (16.05 -> 18.45s)
  for (let i = 0; i < 8; i++) {
    const tb = 16.08 + i * 0.29;
    const f0 = 360 + ((i * 97) % 280);
    addPan(tb, 0.14, -0.45 + ((i * 31) % 90) / 100, (dt, u) => Math.sin(2 * Math.PI * (f0 + 380 * u) * dt) * Math.sin(Math.PI * u) * Math.exp(-dt * 14) * 0.08);
  }

  // Pre-Impact Tension Riser STRAIGHT into 95 ms Vacuum Beat (17.00 -> 18.76s)
  {
    const f = makeFilter();
    addPan(17.00, 1.76, 0.0, (dt, u) => {
      const r = Math.pow(u, 1.9);
      const tone = Math.sin(2 * Math.PI * (160 + 660 * r) * dt) * 0.11;
      const air = f.lp(rand(), 0.15 + 0.42 * u) * 0.24;
      const cut = u > 0.94 ? (1 - u) / 0.06 : 1;
      return (tone + air) * r * cut;
    });
  }

  // HERO 3-LAYER IMPACT right after 95 ms Vacuum Beat (18.865s: wet slap + stick-slip shear + sub-bass!)
  {
    const f1 = makeFilter();
    const wetShear = makeWetSkidLayer(0.92, 0.46);
    addPan(CFG.impacts.heroImpact, 0.95, 0.05, (dt, u) => {
      const slap = f1.hp(rand(), 0.62) * Math.exp(-dt * 85) * 0.85;
      const skid = wetShear(dt, u);
      const sub = Math.sin(2 * Math.PI * (42 + 48 * Math.exp(-dt * 16)) * dt) * Math.exp(-dt * 6.5) * 0.82;
      return (slap + skid + sub) * 1.16;
    });
  }

  // Shot 6 Editorial /graph plunge slide tone (22.15 -> 23.18s) + low lock + recovery chord (23.70s)
  {
    addPan(22.15, 1.03, 0.0, (dt, u) => {
      const f = lerp(660, 165, Math.pow(u, 0.8));
      return Math.sin(2 * Math.PI * f * dt) * Math.sin(Math.PI * u) * 0.11;
    });
    addPan(23.18, 0.34, 0.0, (dt) => (Math.sin(2 * Math.PI * 110 * dt) * 0.26 + Math.sin(2 * Math.PI * 220 * dt) * 0.11) * Math.exp(-dt * 12));
    addPan(23.72, 0.55, 0.0, (dt) => (Math.sin(2 * Math.PI * 392 * dt) * 0.09 + Math.sin(2 * Math.PI * 523.25 * dt) * 0.09 + Math.sin(2 * Math.PI * 659.25 * dt) * 0.07) * Math.exp(-dt * 5.2));
  }

  // --- 3. REAL Public Domain Foley WAV Layers (crossfade-looped, ZERO periodic ticks!) ---
  const foley = loadRealFoley();
  if (foley.drizzle && foley.heavy) {
    for (let i = 0; i < TOTAL; i++) {
      const t = i / SR;
      let dGain = 0, hGain = 0;
      if (t < 2.24) dGain = 0.28;
      else if (t < 5.66) { dGain = 0.16; hGain = 0.50; }
      else if (t < 8.20) dGain = 0.30;
      else if (t >= 12.50 && t < 18.76) dGain = 0.18;
      else if (t >= 24.48) dGain = 0.28; // matches t=0 drizzle seamlessly!
      if (dGain > 0) {
        const [dl, dr] = sampleLooped(foley.drizzle, i, 12000);
        mix(i, dl * dGain, dr * dGain);
      }
      if (hGain > 0) {
        const [hl, hr] = sampleLooped(foley.heavy, i, 12000);
        mix(i, hl * hGain, hr * hGain);
      }
    }
  }
  if (foley.engine) {
    for (let i = 0; i < TOTAL; i++) {
      const t = i / SR;
      let eGain = 0;
      if (t < 2.24) eGain = 0.16;
      else if (t < 5.66) eGain = 0.22;
      else if (t < 8.20) eGain = 0.15;
      else if (t >= 24.48) eGain = lerp(0.11, 0.16, clamp((t - 24.48) / 3.8)); // ramps cleanly to t=0 level!
      if (eGain > 0) {
        const [el, er] = sampleLooped(foley.engine, i, 12000);
        mix(i, el * eGain, er * eGain);
      }
    }
  }
  if (foley.splash) {
    const stampSplash = (t0, gain, speed = 1.0) => {
      const i0 = Math.floor(t0 * SR);
      const len = Math.floor(foley.splash.frames / speed);
      for (let k = 0; k < len; k++) {
        const idx = Math.min(foley.splash.frames - 1, Math.floor(k * speed));
        mix(i0 + k, foley.splash.L[idx] * gain, foley.splash.R[idx] * gain);
      }
    };
    stampSplash(2.24, 0.34, 0.92);
    stampSplash(CFG.impacts.heroImpact, 0.68, 1.08);
  }

  // Apply razor-sharp Vacuum Beat envelope across ALL beds + foley + SFX tails
  for (let i = 0; i < GEN_TOTAL; i++) {
    const v = vacuumEnv(i / SR);
    if (v < 0.9999) {
      rawL[i] *= v;
      rawR[i] *= v;
    }
  }

  // Circular Wrap-Around: fold +1.5s tail smoothly back into head + 5 ms seam de-click!
  const { outL, outR } = wrapTailIntoHead(rawL, rawR, TOTAL, 240);
  const seamStep = measureCircularSeamStep(outL, outR);
  console.log(`Circular stem wrap-around complete: ${TOTAL} samples (${DURATION}s), seamStep=${seamStep}`);

  const tmpRaw = path.join(EPISODE_ROOT, '.tmp-stem-raw.wav');
  writeWavStereo(tmpRaw, outL, outR);
  const stats = runLoudnormTwoPass(tmpRaw, outPath, -16.5, -2.5, 'highpass=f=28,equalizer=f=2200:t=q:w=1.2:g=-3.0');
  fs.rmSync(tmpRaw, { force: true });
  return { outPath, bytes: fs.statSync(outPath).size, pass1: stats, seamStep };
}

export function generateFinalMix(
  stemPath = path.join(EPISODE_ROOT, 'stem-musik-sfx.wav'),
  voPath = path.join(EPISODE_ROOT, 'audio', 'vo_timed.wav'),
  outPath = path.join(EPISODE_ROOT, 'audio', 'final_mix.wav')
) {
  if (!fs.existsSync(voPath)) throw new Error(`VO timed WAV missing: ${voPath}`);
  const tmpMix = path.join(EPISODE_ROOT, '.tmp-mix-raw.wav');
  const exactStr = DURATION.toFixed(6);

  const fc =
    `[0:a]volume=0.56[bed];` +
    `[1:a]aresample=${SR},highpass=f=85,equalizer=f=3200:t=q:w=1.4:g=2.2,pan=stereo|c0=c0|c1=c0,volume=1.18,asplit=2[vo_sc][vo_mix];` +
    `[bed][vo_sc]sidechaincompress=threshold=0.025:ratio=6:attack=12:release=180[bed_duck];` +
    `[bed_duck][vo_mix]amix=inputs=2:normalize=0:dropout_transition=0,apad=whole_dur=${exactStr},atrim=0:${exactStr},asetpts=PTS-STARTPTS[mix]`;

  const pMix = spawnSync(
    'ffmpeg',
    ['-y', '-v', 'error', '-i', stemPath, '-i', voPath, '-filter_complex', fc, '-map', '[mix]', '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', tmpMix],
    { encoding: 'utf8' }
  );
  if (pMix.status !== 0) throw new Error('Mix failed: ' + pMix.stderr);

  const stats = runLoudnormTwoPass(tmpMix, outPath, CFG.audio.targetLufs, -2.0);
  fs.rmSync(tmpMix, { force: true });
  return { outPath, bytes: fs.statSync(outPath).size, pass1: stats };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const stem = generateAudioStem();
  console.log(`Stem saved: ${stem.outPath} (${(stem.bytes / 1024 / 1024).toFixed(2)} MB) seamStep=${stem.seamStep}`);
  const mix = generateFinalMix(stem.outPath);
  console.log(`Final VO mix saved: ${mix.outPath} (${(mix.bytes / 1024 / 1024).toFixed(2)} MB)`);
}
