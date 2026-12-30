// Cinema-grade 48 kHz stereo music + 3-layer crash-test SFX + circular wrap-around audio generator for Hari 10
// (v3 True Infinite Loop, 27.600s = 828 frames @ 30 fps, ZERO clicks/pops at seam!).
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

let seed = 0x10ca8b3f;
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
    // Hard razor cut starting 10 ms early so the full 100 ms pocket is dead-quiet!
    if (t >= v.start - 0.010 && t <= v.end) {
      const fi = clamp((t - (v.start - 0.010)) / 0.008, 0, 1);
      const fo = clamp((v.end - t) / 0.005, 0, 1);
      mult = Math.min(mult, 1.0 - 0.99 * Math.min(fi, fo));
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

  // --- 1. Tension Music Bed (automotive engineering pulse, 124 BPM, narrative arc!) ---
  const bpm = CFG.audio.bpm || 124;
  const beatDur = 60 / bpm;
  const bassNotes = [55.0, 55.0, 65.41, 49.0]; // A1 - A1 - C2 - G1 (driving minor)
  const fPadL = makeFilter();
  const fPadR = makeFilter();

  for (let i = 0; i < GEN_TOTAL; i++) {
    const t = i / SR;
    const barIdx = Math.floor(t / (beatDur * 4)) % bassNotes.length;
    const f0 = bassNotes[barIdx];
    const beatPhase = (t % beatDur) / beatDur;

    // Tension arc envelope (subtle under VO, swells into hero impact, bright resolution after 20.3s)
    let energy = 0.58;
    if (t < 1.97) energy = 0.85;
    else if (t < 6.62) energy = 0.55;
    else if (t < 13.50) energy = 0.70;
    else if (t < 17.53) energy = lerp(0.62, 1.05, (t - 13.50) / 4.03);
    else if (t < 20.32) energy = 0.76;
    else if (t < 24.38) energy = 0.64;
    else energy = lerp(0.68, 0.85, (t - 24.38) / 3.22); // matches t=0 energy seamlessly!

    // Sidechain-style rhythmic bass pulse (warm saw-like harmonics filtered low)
    const pulseEnv = Math.exp(-beatPhase * 5.2);
    const sub = (Math.sin(2 * Math.PI * f0 * t) * 0.65 + Math.sin(2 * Math.PI * f0 * 2 * t) * 0.28) * pulseEnv * 0.24 * energy;

    // Crisp atmospheric engineering pad (fifth + minor third)
    const p1 = Math.sin(2 * Math.PI * f0 * 4 * t) + 0.5 * Math.sin(2 * Math.PI * f0 * 6 * t);
    const p2 = Math.sin(2 * Math.PI * f0 * 4.76 * t) + 0.4 * Math.sin(2 * Math.PI * f0 * 8 * t);
    const padL = fPadL.lp(p1 * 0.055 * energy, lpA(900));
    const padR = fPadR.lp(p2 * 0.055 * energy, lpA(950));

    // Tight metallic hi-hat tick every half-beat during high energy
    let hat = 0;
    const hPhase = (t % (beatDur * 0.5)) / (beatDur * 0.5);
    if (energy > 0.6 && hPhase < 0.08) {
      hat = rand() * Math.exp(-hPhase * 42) * 0.045 * energy;
    }

    mix(i, sub + padL + hat, sub + padR - hat * 0.6);
  }

  // --- 2. 3-Layer Realistic Crash / Metal Crumple SFX ---
  // Layer 1: Transient (2-8 kHz sharp crunch/snap)
  // Layer 2: Material Body (inharmonic steel clang & buckling groan)
  // Layer 3: Sub-Bass Weight (45-85 Hz chest thump)
  const addMetalCrash = (t0, { gain = 1.0, dur = 0.85, crumpleGroan = false, pan = 0 } = {}) => {
    const fTrans = makeFilter();
    const fBody = makeFilter();
    addPan(t0, dur, pan, (dt, u) => {
      // Transient crunch bursts
      const snap = (Math.exp(-dt * 42) * 0.9 + (crumpleGroan ? Math.pow(Math.abs(Math.sin(dt * 38)), 4) * Math.exp(-dt * 4.5) * 0.55 : 0)) * rand();
      const layer1 = fTrans.bp(snap, 2200, 7800) * 0.52;

      // Inharmonic steel body modes
      const clang =
        Math.sin(2 * Math.PI * 193 * dt) * Math.exp(-dt * 9.5) +
        Math.sin(2 * Math.PI * 318 * dt) * Math.exp(-dt * 11.0) * 0.72 +
        Math.sin(2 * Math.PI * 542 * dt) * Math.exp(-dt * 14.0) * 0.52 +
        Math.sin(2 * Math.PI * 887 * dt) * Math.exp(-dt * 18.0) * 0.34;
      // Folding accordion metallic groan if hero crumple!
      const groan = crumpleGroan
        ? fBody.bp(rand() * (0.4 + 0.6 * Math.sin(dt * 24)), 340, 1450) * Math.exp(-dt * 2.2) * 0.52
        : 0;
      const layer2 = clang * 0.24 + groan;

      // Sub-bass physical weight (pitch drop 88 -> 42 Hz)
      const fSub = lerp(88, 42, clamp(dt / 0.18, 0, 1));
      const layer3 = Math.sin(2 * Math.PI * fSub * dt) * Math.exp(-dt * 6.5) * 0.56;

      return (layer1 + layer2 + layer3) * gain * (1 - smoothEnd(u));
    });
  };
  const smoothEnd = (u) => (u > 0.8 ? (u - 0.8) / 0.2 : 0);

  // Subtle varied transitions (never identical white-noise whips!)
  const addSwoosh = (t0, dur, fLo, fHi, gain, pan = 0) => {
    const f = makeFilter();
    addPan(t0, dur, pan, (dt, u) => {
      const env = Math.sin(Math.PI * u);
      const cut = lerp(fLo, fHi, u);
      return f.lp(rand(), lpA(cut)) * env * gain;
    });
  };

  // Sprint sled approach hum before impacts
  const addSledWhoosh = (t0, dur, gain) => {
    const f = makeFilter();
    addPan(t0, dur, 0, (dt, u) => {
      const env = Math.pow(u, 1.5);
      const tireHum = Math.sin(2 * Math.PI * lerp(140, 290, u) * dt) * 0.18;
      const air = f.bp(rand(), 400, lerp(1100, 3200, u)) * 0.35;
      return (tireHum + air) * env * gain;
    });
  };

  // Shot 1a: Hook 60 km/h sprint + dual crash at 0.56s!
  addSledWhoosh(0.0, 0.55, 0.38);
  addMetalCrash(0.56, { gain: 0.78, dur: 0.65, crumpleGroan: true, pan: 0.18 });
  addMetalCrash(0.58, { gain: 0.56, dur: 0.50, crumpleGroan: false, pan: -0.22 });

  // Shot 1b / 1c transitions + light bumper thud at 5.07s
  addSwoosh(1.90, 0.16, 400, 2400, 0.24, -0.3);
  addSwoosh(4.28, 0.15, 2200, 600, 0.22, 0.25);
  addMetalCrash(5.07, { gain: 0.42, dur: 0.38, crumpleGroan: false, pan: 0.0 });

  // Shot 2: Classic rigid car crash & sharp rebound clang at 7.45s
  addSwoosh(6.55, 0.16, 500, 1800, 0.22, 0.3);
  addSledWhoosh(6.62, 0.82, 0.30);
  addMetalCrash(7.45, { gain: 0.82, dur: 0.68, crumpleGroan: false, pan: -0.1 });

  // Shot 3: X-Ray shockwave red pulse -> chest hit at 11.75s
  addSwoosh(9.86, 0.16, 1600, 380, 0.24, -0.2);
  addPan(10.15, 1.55, 0.0, (dt, u) => {
    const f = lerp(120, 420, u);
    return Math.sin(2 * Math.PI * f * dt) * Math.sin(Math.PI * u) * 0.14;
  });
  addPan(11.75, 0.42, 0.0, (dt) => (Math.sin(2 * Math.PI * 72 * dt) * 0.42 + Math.sin(2 * Math.PI * 144 * dt) * 0.18) * Math.exp(-dt * 9.0));

  // Shot 4a: Cutaway X-Ray sweep + rising tension riser into Hero Impact
  addSwoosh(13.42, 0.18, 600, 2800, 0.24, 0.15);
  addPan(15.20, 2.33, 0.0, (dt, u) => {
    const f = lerp(180, 740, u * u);
    return (Math.sin(2 * Math.PI * f * dt) * 0.11 + rand() * 0.04 * u) * Math.pow(u, 1.4);
  });
  addSledWhoosh(16.18, 1.34, 0.48);

  // Shot 5: HERO CRUMPLE IMPACT at 17.63s (right after 100ms vacuum 17.53 -> 17.63!)
  addMetalCrash(17.63, { gain: 1.05, dur: 1.85, crumpleGroan: true, pan: 0.0 });
  // Secondary slow-mo steel fold pops as accordion collapses
  addMetalCrash(18.08, { gain: 0.36, dur: 0.45, crumpleGroan: true, pan: 0.12 });
  addMetalCrash(18.62, { gain: 0.30, dur: 0.42, crumpleGroan: true, pan: -0.10 });

  // Shot 6a: Boron intact crystalline lock chime (20.32s)
  addPan(20.32, 0.90, 0.0, (dt) =>
    (Math.sin(2 * Math.PI * 440 * dt) * 0.14 + Math.sin(2 * Math.PI * 659.25 * dt) * 0.12 + Math.sin(2 * Math.PI * 880 * dt) * 0.08) * Math.exp(-dt * 4.2)
  );

  // Shot 6b: Editorial /graph impulse draw tones
  addSwoosh(21.78, 0.14, 900, 2400, 0.18, 0.0);
  addPan(22.00, 0.55, -0.2, (dt, u) => Math.sin(2 * Math.PI * lerp(380, 780, u) * dt) * Math.sin(Math.PI * u) * 0.10);
  addPan(22.65, 0.85, 0.2, (dt, u) => Math.sin(2 * Math.PI * lerp(480, 320, u) * dt) * Math.sin(Math.PI * u) * 0.10);

  // Shot 7: Whip-swipe match-cut rising back into Frame 0 sprint!
  addSwoosh(26.90, 0.68, 450, 2600, 0.32, 0.0);
  addSledWhoosh(27.05, 0.55, 0.26);

  // Apply razor-sharp 100 ms Vacuum Beat envelope across ALL beds + SFX tails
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
