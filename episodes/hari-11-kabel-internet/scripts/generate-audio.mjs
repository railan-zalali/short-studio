// Cinema-grade 48 kHz stereo music + 3-layer submarine/optic SFX + circular wrap-around audio for Hari 11
// (v3 True Infinite Loop, 28.533333s = 856 frames @ 30 fps, ZERO clicks/pops at seam!).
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
const TAIL_PAD_SEC = 1.6;
const GEN_TOTAL = TOTAL + Math.round(TAIL_PAD_SEC * SR);

const clamp = (x, a = -1, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;

let seed = 0x110cb1f7;
function rand() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return (seed / 4294967296) * 2 - 1;
}

function lpA(hz) { return clamp(1 - Math.exp((-2 * Math.PI * hz) / SR), 0.001, 0.99); }
function hpA(hz) { return clamp(Math.exp((-2 * Math.PI * hz) / SR), 0.01, 0.999); }
function makeFilter() {
  let lp = 0, hp = 0, prev = 0;
  return {
    lp(x, a) { lp += a * (x - lp); return lp; },
    hp(x, a) { hp = a * (hp + x - prev); prev = x; return hp; },
    bp(x, lo, hi) { return this.lp(this.hp(x, hpA(lo)), lpA(hi)); },
  };
}

function vacuumEnv(t) {
  let mult = 1.0;
  for (const v of CFG.audio.vacuums) {
    if (t >= v.start - 0.008 && t <= v.end) {
      const fi = clamp((t - (v.start - 0.008)) / 0.007, 0, 1);
      const fo = clamp((v.end - t) / 0.005, 0, 1);
      mult = Math.min(mult, 1.0 - 0.992 * Math.min(fi, fo));
    }
  }
  return mult;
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

export function generateAudioStem(outPath = path.join(EPISODE_ROOT, 'stem-musik-sfx.wav')) {
  const rawL = new Float32Array(GEN_TOTAL);
  const rawR = new Float32Array(GEN_TOTAL);
  const mix = (idx, l, r) => {
    if (idx < 0 || idx >= GEN_TOTAL) return;
    rawL[idx] += l;
    rawR[idx] += r;
  };
  const addPan = (t0, dur, pan, fn) => {
    const i0 = Math.floor(t0 * SR);
    const n = Math.floor(dur * SR);
    const gl = Math.cos(((pan + 1) * 0.25) * Math.PI);
    const gr = Math.sin(((pan + 1) * 0.25) * Math.PI);
    for (let k = 0; k < n; k++) {
      const s = fn(k / SR, k / Math.max(1, n - 1));
      mix(i0 + k, s * gl, s * gr);
    }
  };

  // --- 1. Luminous Sci-Fi Deep-Ocean Pulse Bed (120 BPM, D-minor / F-major lift!) ---
  const bpm = CFG.audio.bpm || 120;
  const beatDur = 60 / bpm; // 0.50s
  const bassNotes = [73.42, 73.42, 58.27, 65.41]; // D2 - D2 - Bb1 - C2 (epic oceanic tech!)
  const fPadL = makeFilter();
  const fPadR = makeFilter();
  const fAmb = makeFilter();

  for (let i = 0; i < GEN_TOTAL; i++) {
    const t = i / SR;
    const barIdx = Math.floor(t / (beatDur * 4)) % bassNotes.length;
    const f0 = bassNotes[barIdx];
    const beatPhase = (t % beatDur) / beatDur;

    // Tension arc matching narrative beats (seamless return to t=0 energy!)
    let energy = 0.62;
    if (t < 2.68) energy = 0.84;
    else if (t < 8.05) energy = 0.64;
    else if (t < 13.18) energy = 0.78;
    else if (t < 16.32) energy = 0.58;
    else if (t < 18.65) energy = lerp(0.62, 1.05, (t - 16.32) / 2.33);
    else if (t < 21.85) energy = 0.86;
    else if (t < 24.32) energy = 0.70;
    else if (t < 27.18) energy = 0.90;
    else energy = lerp(0.90, 0.84, (t - 27.18) / 1.35);

    // Warm sub pulse
    const pulseEnv = Math.exp(-beatPhase * 4.6);
    const sub = (Math.sin(2 * Math.PI * f0 * t) * 0.68 + Math.sin(2 * Math.PI * f0 * 2 * t) * 0.24) * pulseEnv * 0.23 * energy;

    // Crystalline aquatic shimmer pad
    const pL = Math.sin(2 * Math.PI * f0 * 4 * t) + 0.45 * Math.sin(2 * Math.PI * f0 * 6 * t);
    const pR = Math.sin(2 * Math.PI * f0 * 4.76 * t) + 0.40 * Math.sin(2 * Math.PI * f0 * 8 * t);
    const padL = fPadL.lp(pL * 0.056 * energy, lpA(1050));
    const padR = fPadR.lp(pR * 0.056 * energy, lpA(1150));

    // Gentle deep-water filtered current bed (rich underwater presence between 2.7..24.3s)
    const underMask = t > 2.68 && t < 24.32 ? 1.0 : 0.28;
    const amb = fAmb.lp(rand(), lpA(240)) * 0.048 * underMask;

    // Tight fiber-optic arpeggio tick every 1/4 beat when energy > 0.65
    let arp = 0;
    const sPhase = (t % (beatDur * 0.25)) / (beatDur * 0.25);
    if (energy > 0.68 && sPhase < 0.14) {
      const stepIdx = Math.floor(t / (beatDur * 0.25)) % 4;
      const mult = [4, 5, 6, 8][stepIdx];
      arp = Math.sin(2 * Math.PI * f0 * mult * 2 * t) * Math.exp(-sPhase * 24) * 0.032 * energy;
    }

    mix(i, sub + padL + amb + arp, sub + padR + amb - arp * 0.65);
  }

  // --- 2. 3-Layer SFX Builders (Transient + Material Body + Sub Weight) ---
  const smoothEnd = (u) => (u > 0.8 ? (u - 0.8) / 0.2 : 0);

  const addWaterPlunge = (t0, dur = 1.05, gain = 0.88) => {
    const fTr = makeFilter();
    const fBody = makeFilter();
    addPan(t0, dur, 0, (dt, u) => {
      const splash = fTr.bp(rand(), 1600, 6200) * Math.exp(-dt * 12.0) * 0.50;
      const bubbleMod = 0.5 + 0.5 * Math.sin(dt * 28 + Math.sin(dt * 11) * 2.0);
      const body = fBody.bp(rand() * bubbleMod, 220, lerp(1400, 320, u)) * Math.exp(-dt * 3.0) * 0.65;
      const sub = Math.sin(2 * Math.PI * lerp(110, 44, clamp(dt / 0.35, 0, 1)) * dt) * Math.exp(-dt * 4.2) * 0.54;
      return (splash + body + sub) * gain * (1 - smoothEnd(u));
    });
  };

  const addHeroExplode = (t0, dur = 1.45, gain = 1.05) => {
    const fTr = makeFilter();
    const fBody = makeFilter();
    addPan(t0, dur, 0, (dt, u) => {
      // Layer 1: Crisp metallic latch snap & laser ignition spark (2-8 kHz)
      const transient = fTr.bp(rand(), 2400, 8200) * Math.exp(-dt * 36) * 0.72;
      // Layer 2: Precision hydraulic metallic ring + high-voltage electric hum burst
      const metal =
        Math.sin(2 * Math.PI * 242 * dt) * Math.exp(-dt * 7.5) * 0.36 +
        Math.sin(2 * Math.PI * 484 * dt) * Math.exp(-dt * 9.0) * 0.24 +
        Math.sin(2 * Math.PI * 968 * dt) * Math.exp(-dt * 12.0) * 0.16;
      const electric = fBody.bp(Math.sin(2 * Math.PI * 100 * dt) * rand(), 600, 2200) * Math.exp(-dt * 2.8) * 0.30;
      // Layer 3: Deep oceanic sub-bass thump (92 -> 40 Hz)
      const fSub = lerp(92, 40, clamp(dt / 0.22, 0, 1));
      const sub = Math.sin(2 * Math.PI * fSub * dt) * Math.exp(-dt * 5.2) * 0.62;
      return (transient + metal + electric + sub) * gain * (1 - smoothEnd(u));
    });
  };

  const addLaserZip = (t0, dur = 0.42, gain = 0.55, pan = 0, up = true) => {
    const f = makeFilter();
    addPan(t0, dur, pan, (dt, u) => {
      const freq = up ? lerp(320, 1950, u * u) : lerp(1800, 280, u);
      const tone = Math.sin(2 * Math.PI * freq * dt) * 0.28 + Math.sin(2 * Math.PI * freq * 1.5 * dt) * 0.10;
      const air = f.bp(rand(), 1500, 4800) * 0.22;
      return (tone + air) * Math.sin(Math.PI * u) * gain;
    });
  };

  const addSwoosh = (t0, dur, fLo, fHi, gain, pan = 0) => {
    const f = makeFilter();
    addPan(t0, dur, pan, (dt, u) => f.lp(rand(), lpA(lerp(fLo, fHi, u))) * Math.sin(Math.PI * u) * gain);
  };

  const addCaliperClick = (t0, gain = 0.65) => {
    const f = makeFilter();
    addPan(t0, 0.20, 0.08, (dt) => {
      const click = f.bp(rand(), 2600, 7400) * Math.exp(-dt * 55) * 0.58;
      const tick = Math.sin(2 * Math.PI * 1320 * dt) * Math.exp(-dt * 28) * 0.30;
      const thud = Math.sin(2 * Math.PI * 180 * dt) * Math.exp(-dt * 22) * 0.28;
      return (click + tick + thud) * gain;
    });
  };

  // --- 3. Cue Placement Locked to config.json & vo_whisper_raw.json ---
  // Shot 1a: Satellite Red-X Strike (1.05s) + plunge dive whoosh
  addPan(1.05, 0.28, 0.0, (dt) =>
    (Math.sin(2 * Math.PI * lerp(420, 140, clamp(dt / 0.18, 0, 1)) * dt) * 0.42 +
      Math.sin(2 * Math.PI * 165 * dt) * 0.18) * Math.exp(-dt * 9.5)
  );
  addSwoosh(1.95, 0.72, 2400, 320, 0.38, 0);

  // Shot 1b: Ocean Surface Splash & Refraction Dive (2.86s!)
  addWaterPlunge(2.86, 1.15, 0.90);

  // Shot 2: Repeater pod pass-by laser shimmer (6.45s)
  addSwoosh(4.84, 0.18, 400, 1600, 0.20, -0.25);
  addLaserZip(6.45, 0.48, 0.38, 0.2, true);

  // Shot 3a -> 3b: Orbital ping vs Laser Fiber Zip!
  addSwoosh(7.98, 0.18, 360, 1800, 0.22, 0.2);
  addPan(8.35, 0.22, 0.0, (dt) => Math.sin(2 * Math.PI * 520 * dt) * Math.exp(-dt * 14) * 0.20); // slow sat ping
  addPan(9.02, 0.22, 0.0, (dt) => Math.sin(2 * Math.PI * 460 * dt) * Math.exp(-dt * 14) * 0.18);
  addSwoosh(9.74, 0.16, 1800, 500, 0.24, -0.2);
  addLaserZip(10.22, 0.46, 0.56, -0.15, true);
  addLaserZip(11.20, 0.42, 0.48, 0.15, true);

  // Shot 4: Giant ghost pipe dissolves / shatters into motes (15.10s)
  addSwoosh(13.10, 0.20, 1200, 340, 0.24, 0.0);
  addPan(15.10, 0.55, 0.0, (dt) => {
    const shimmer = (Math.sin(2 * Math.PI * 880 * dt) + Math.sin(2 * Math.PI * 1318 * dt) * 0.6) * Math.exp(-dt * 6.5) * 0.16;
    const drop = Math.sin(2 * Math.PI * lerp(180, 68, clamp(dt / 0.25, 0, 1)) * dt) * Math.exp(-dt * 8.0) * 0.30;
    return shimmer + drop;
  });

  // Shot 5a: Digital Caliper Clamp (17.52s) + rising tension riser to vacuum (18.65s)
  addSwoosh(16.25, 0.18, 450, 1900, 0.22, 0.1);
  addCaliperClick(17.52, 0.72);
  addPan(16.80, 1.85, 0.0, (dt, u) => {
    const f = lerp(160, 760, u * u);
    return (Math.sin(2 * Math.PI * f * dt) * 0.12 + rand() * 0.03 * u) * Math.pow(u, 1.5);
  });

  // Shot 5b: HERO EXPLODED VIEW BREAKDOWN (18.75s, RIGHT AFTER 100ms VACUUM 18.65->18.75!)
  addHeroExplode(18.75, 1.55, 1.08);
  // Crisp electrical hum shimmer as 10.000V copper layer pulses (19.65 -> 20.85s)
  addPan(19.65, 1.20, -0.1, (dt, u) =>
    (Math.sin(2 * Math.PI * 120 * dt) * 0.08 + Math.sin(2 * Math.PI * 240 * dt) * 0.06) * Math.sin(Math.PI * u)
  );

  // Shot 5c: Silica Core Macro Fiber crystalline shimmer (21.85s)
  addSwoosh(21.78, 0.18, 1900, 520, 0.20, 0.0);
  addPan(22.15, 0.90, 0.0, (dt) =>
    (Math.sin(2 * Math.PI * 587.33 * dt) * 0.12 + Math.sin(2 * Math.PI * 880 * dt) * 0.09) * Math.exp(-dt * 3.8)
  );

  // Shot 6: Palapa Ring Ignition Across Nusantara! (24.32s)
  addSwoosh(24.24, 0.24, 420, 2600, 0.30, 0.0);
  addLaserZip(25.10, 0.45, 0.42, -0.25, true);
  addLaserZip(25.60, 0.45, 0.42, 0.0, true);
  addLaserZip(26.10, 0.45, 0.42, 0.25, true);

  // Shot 7: Spatial Return Orbit Climb seamlessly back into Frame 0!
  addSwoosh(27.18, 1.32, 340, 2200, 0.32, 0.0);

  // Apply razor-sharp 100 ms Vacuum Beat across ALL beds & SFX tails
  for (let i = 0; i < GEN_TOTAL; i++) {
    const v = vacuumEnv(i / SR);
    if (v < 0.9999) {
      rawL[i] *= v;
      rawR[i] *= v;
    }
  }

  // Circular Wrap-Around: fold +1.6s tail smoothly back into head + 5 ms seam de-click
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
    `[bed_duck][vo_mix]amix=inputs=2:normalize=0:dropout_transition=0,apad=whole_dur=${exactStr},atrim=0:${exactStr},asetpts=PTS-STARTPTS,` +
    `afade=t=in:st=0:d=0.010,afade=t=out:st=${(DURATION - 0.012).toFixed(6)}:d=0.012[mix]`;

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
