// Cinema-grade 48 kHz stereo music + 3-layer LPG leak/switch-spark/blast SFX + circular wrap-around
// (v3 True Infinite Loop, 28.266667s = 848 frames @ 30 fps, ZERO seam clicks/pops!).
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

let seed = 0x52a1f09b;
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
    if (t >= v.start - 0.010 && t <= v.end + 0.008) {
      const fi = clamp((t - (v.start - 0.010)) / 0.008, 0, 1);
      const fo = clamp((v.end + 0.008 - t) / 0.006, 0, 1);
      mult = Math.min(mult, 1.0 - 0.996 * Math.min(fi, fo));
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

  // --- 1. Tension Underscore (118 BPM, D minor scientific thriller -> warm resolution) ---
  const bpm = CFG.audio.bpm || 118;
  const beatDur = 60 / bpm;
  const bassNotes = [73.42, 73.42, 65.41, 58.27]; // D2 - D2 - C2 - Bb1
  const fPadL = makeFilter();
  const fPadR = makeFilter();

  for (let i = 0; i < GEN_TOTAL; i++) {
    const t = i / SR;
    const barIdx = Math.floor(t / (beatDur * 4)) % bassNotes.length;
    const f0 = bassNotes[barIdx];
    const beatPhase = (t % beatDur) / beatDur;

    // Dramatic narrative tension arc (matches Frame 0 energy at loop end!)
    let energy = 0.62;
    if (t < 1.85) energy = 0.80;
    else if (t < 7.05) energy = 0.56;
    else if (t < 11.42) energy = 0.66;
    else if (t < 22.73) energy = lerp(0.60, 1.08, (t - 11.42) / 11.31);
    else if (t < 24.65) energy = 0.72;
    else energy = lerp(0.65, 0.80, clamp((t - 24.65) / 3.62, 0, 1));

    const pulseEnv = Math.exp(-beatPhase * 5.0);
    const sub = (Math.sin(2 * Math.PI * f0 * t) * 0.68 + Math.sin(2 * Math.PI * f0 * 2 * t) * 0.24) * pulseEnv * 0.22 * energy;

    const p1 = Math.sin(2 * Math.PI * f0 * 3 * t) + 0.45 * Math.sin(2 * Math.PI * f0 * 4.5 * t);
    const p2 = Math.sin(2 * Math.PI * f0 * 3.55 * t) + 0.35 * Math.sin(2 * Math.PI * f0 * 6 * t);
    const padL = fPadL.lp(p1 * 0.052 * energy, lpA(860));
    const padR = fPadR.lp(p2 * 0.052 * energy, lpA(920));

    // Crisp ticking tension pulse during gas pool build
    let tick = 0;
    const hPhase = (t % (beatDur * 0.5)) / (beatDur * 0.5);
    if (t > 12.2 && t < 22.7 && hPhase < 0.06) {
      tick = rand() * Math.exp(-hPhase * 48) * 0.045 * energy;
    }

    mix(i, sub + padL + tick, sub + padR - tick * 0.55);
  }

  // --- 2. Varied Subtle Transitions (NO identical repetitive whips!) ---
  const addSwoosh = (t0, dur, fLo, fHi, gain, pan = 0) => {
    const f = makeFilter();
    addPan(t0, dur, pan, (dt, u) => {
      const env = Math.sin(Math.PI * u);
      const cut = lerp(fLo, fHi, u);
      return f.lp(rand(), lpA(cut)) * env * gain;
    });
  };
  addSwoosh(1.78, 0.16, 420, 2200, 0.22, -0.25);
  addSwoosh(4.62, 0.14, 1800, 520, 0.18, 0.22);
  addSwoosh(6.98, 0.16, 520, 2600, 0.24, 0.0);
  addSwoosh(11.34, 0.16, 1600, 480, 0.20, -0.20);
  addSwoosh(15.30, 0.14, 650, 1900, 0.16, 0.18);
  addSwoosh(19.95, 0.14, 480, 1750, 0.18, -0.15);

  // --- 3. Steel Shell Test Ping (Debunk "pecah sendiri" at 5.95s) & SNI Pressure Climb ---
  addPan(5.95, 0.65, 0.0, (dt) =>
    (Math.sin(2 * Math.PI * 620 * dt) * 0.20 + Math.sin(2 * Math.PI * 1085 * dt) * 0.14 + Math.sin(2 * Math.PI * 1790 * dt) * 0.09) * Math.exp(-dt * 6.5)
  );
  // Hydraulic SNI pressure climb shimmer (8.95 -> 10.75s)
  addPan(8.95, 1.85, 0.15, (dt, u) => {
    const f = lerp(190, 680, u * u);
    return (Math.sin(2 * Math.PI * f * dt) * 0.08 + Math.sin(2 * Math.PI * f * 1.5 * dt) * 0.05) * Math.sin(Math.PI * u);
  });
  // Solid lock chime at >108 BAR (10.72s)
  addPan(10.72, 0.55, 0.0, (dt) =>
    (Math.sin(2 * Math.PI * 523.25 * dt) * 0.14 + Math.sin(2 * Math.PI * 783.99 * dt) * 0.10) * Math.exp(-dt * 5.2)
  );

  // --- 4. Realistic Pressurized LPG Gas Hiss (12.60 -> 22.72s!) ---
  {
    const fHiss1 = makeFilter();
    const fHiss2 = makeFilter();
    addPan(12.60, 10.12, -0.15, (dt, u) => {
      const env = Math.min(1, dt / 0.45) * (0.45 + 0.55 * u);
      const n1 = fHiss1.bp(rand(), 1900, 6400);
      const n2 = fHiss2.bp(rand(), 420, 1350) * (0.5 + 0.5 * Math.sin(dt * 5.0));
      return (n1 * 0.14 + n2 * 0.09) * env;
    });
  }

  // --- 5. Mechanical Plastic Wall-Switch CLICK + High-Voltage Electric Arc (22.85s right after 110ms Vacuum!) ---
  {
    const fClk = makeFilter();
    addPan(22.85, 0.08, 0.25, (dt) => {
      // Double plastic snap transient
      const snap1 = fClk.bp(rand(), 1800, 7500) * Math.exp(-dt * 120) * 0.95;
      const snap2 = dt > 0.014 ? fClk.bp(rand(), 2400, 8200) * Math.exp(-(dt - 0.014) * 140) * 0.72 : 0;
      const body = Math.sin(2 * Math.PI * 410 * dt) * Math.exp(-dt * 95) * 0.35;
      return (snap1 + snap2 + body) * 0.95;
    });
    // Electric spark crackle / arc zap (22.87 -> 23.09s)
    const fArc = makeFilter();
    addPan(22.87, 0.22, 0.28, (dt, u) => {
      const buzz = Math.sin(2 * Math.PI * 120 * dt) * Math.sin(2 * Math.PI * 960 * dt) * 0.22;
      const crack = fArc.bp(rand(), 2600, 8400) * (0.55 + 0.45 * Math.sin(dt * 180)) * 0.65;
      return (buzz + crack) * (1 - u * 0.45) * 0.78;
    });
  }

  // --- 6. 3-Layer HERO ROOM GAS IGNITION BLAST (23.08s — WHOOOMP, NOT 8-bit beep!) ---
  {
    const fTr = makeFilter();
    const fBody = makeFilter();
    addPan(23.08, 1.95, 0.08, (dt, u) => {
      // Layer 1: Transient pressure shock crack (2-7.5 kHz)
      const trans = fTr.bp(rand(), 2000, 7500) * Math.exp(-dt * 18.0) * 0.72;
      // Layer 2: Stylized fiery combustion WHOOOMP body (140 -> 900 Hz turbulent roar)
      const roarCut = lerp(1150, 260, clamp(dt / 1.15, 0, 1));
      const body = fBody.bp(rand(), 120, roarCut) * Math.exp(-dt * 2.1) * (1 - Math.exp(-dt * 38)) * 0.92;
      // Layer 3: Deep Sub-Bass physical chest weight (86 -> 36 Hz drop)
      const fSub = lerp(86, 36, clamp(dt / 0.28, 0, 1));
      const sub = Math.sin(2 * Math.PI * fSub * dt) * Math.exp(-dt * 4.4) * 0.74;
      const tailFade = u > 0.82 ? (1 - u) / 0.18 : 1.0;
      return (trans + body + sub) * 1.12 * tailFade;
    });
  }

  // --- 7. Intact Green Steel Resonance Chime (24.85s) + Ventilation Breeze Swish (25.45s) ---
  addPan(24.85, 1.05, 0.0, (dt) =>
    (Math.sin(2 * Math.PI * 440 * dt) * 0.13 + Math.sin(2 * Math.PI * 659.25 * dt) * 0.11 + Math.sin(2 * Math.PI * 880 * dt) * 0.07) * Math.exp(-dt * 3.8)
  );
  addSwoosh(25.45, 0.95, 320, 1450, 0.16, -0.35);

  // Subtle loop return air lift leading seamlessly into Frame 0
  addSwoosh(27.65, 0.60, 420, 1900, 0.20, 0.0);

  // Apply razor-sharp 110 ms Vacuum Beat across ALL beds & hiss!
  for (let i = 0; i < GEN_TOTAL; i++) {
    const v = vacuumEnv(i / SR);
    if (v < 0.9999) {
      rawL[i] *= v;
      rawR[i] *= v;
    }
  }

  // Circular Wrap-Around: fold +1.5s reverb/drone tail smoothly into head + 5 ms de-click!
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
    `[0:a]volume=0.58[bed];` +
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
