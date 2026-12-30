// Cinema-grade 48 kHz stereo music + 3-layer geological foley generator for Hari 09 (Kalimantan Nol Gunung Api)
// Uses root loop-audio-utils.mjs for circular wrap-around tails & exact frame-locked duration!
// Mastering target: -14.0 LUFS ±1, True Peak <= -1.5 dBTP, VO +6..+9 dB above bed.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { wrapTailIntoHead, measureCircularSeamStep, computeFrameLockedDuration } from '../../../scripts/loop-audio-utils.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EPISODE_ROOT = path.resolve(__dirname, '..');
const CFG = JSON.parse(fs.readFileSync(path.join(EPISODE_ROOT, 'config', 'config.json'), 'utf8'));

const SR = CFG.audio.sampleRate || 48000;
const LOCKED = computeFrameLockedDuration(CFG.video.duration, CFG.video.fps, SR);
const DURATION = LOCKED.exactDurationSec;
const TARGET_SAMPLES = LOCKED.exactAudioSamples;
const TAIL_PAD_SEC = 1.6;
const TOTAL = TARGET_SAMPLES + Math.round(TAIL_PAD_SEC * SR);

const clamp = (x, a = -1, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;

let seed = 0x91c4b27d;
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

function vacuumEnv(t) {
  let mult = 1.0;
  for (const v of CFG.audio.vacuums) {
    if (t >= v.start && t <= v.end) {
      const fadeIn = clamp((t - v.start) / 0.012, 0, 1);
      const fadeOut = clamp((v.end - t) / 0.005, 0, 1);
      mult = Math.min(mult, 1.0 - v.depth * Math.min(fadeIn, fadeOut));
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
  const limitLin = Math.pow(10, -2.2 / 20).toFixed(4); // safe ceiling so AAC true peak stays <= -1.5 dBTP!
  const exactStr = DURATION.toFixed(6);
  const afApply =
    (preFilter ? `${preFilter},` : '') +
    `loudnorm=I=${targetI}:TP=${targetTP}:LRA=11:` +
    `measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true,` +
    `alimiter=limit=${limitLin}:attack=2:release=45:level=false,` +
    `apad=whole_dur=${exactStr},atrim=0:${exactStr},asetpts=PTS-STARTPTS`;
  const p2 = spawnSync(
    'ffmpeg',
    ['-y', '-v', 'error', '-i', inPath, '-af', afApply, '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', outPath],
    { encoding: 'utf8' }
  );
  if (p2.status !== 0) throw new Error('loudnorm pass 2 failed: ' + p2.stderr);
  return j;
}

export function generateAudioStem(outPath = path.join(EPISODE_ROOT, 'stem-musik-sfx.wav')) {
  const left = new Float32Array(TOTAL);
  const right = new Float32Array(TOTAL);
  const mix = (i, l, r) => {
    if (i >= 0 && i < TOTAL) {
      left[i] += l;
      right[i] += r;
    }
  };
  const addPan = (t0, dur, pan, fn) => {
    const i0 = Math.max(0, Math.floor(t0 * SR));
    const i1 = Math.min(TOTAL, Math.floor((t0 + dur) * SR));
    const p = clamp(pan, -1, 1);
    const gl = Math.cos(((p + 1) * Math.PI) / 4);
    const gr = Math.sin(((p + 1) * Math.PI) / 4);
    for (let i = i0; i < i1; i++) {
      const dt = (i - i0) / SR;
      const v = fn(dt, dt / dur);
      mix(i, v * gl, v * gr);
    }
  };

  // --- 1. Nusantara Tectonic Documentary Bed (warm marimba/sape harmonic pulse, circular-friendly!) ---
  const bpm = CFG.audio.bpm || 114;
  const subStep = 60 / bpm / 2;
  // Borneo-tinged pentatonic minor / warm editorial scale (D - F - G - A - C)
  const scaleMain = [293.66, 349.23, 392.00, 440.00, 523.25, 440.00, 392.00, 349.23];
  const scaleDeep = [220.00, 261.63, 293.66, 349.23, 392.00, 349.23, 293.66, 261.63];
  const bassFlt = makeFilter();
  const ambFltL = makeFilter();
  const ambFltR = makeFilter();
  const percFlt = makeFilter();

  for (let i = 0; i < TOTAL; i++) {
    const t = i / SR;
    const tMod = t % DURATION; // circular harmonic progression so t=DURATION wraps smoothly into t=0!
    const vac = vacuumEnv(t);

    // Subtle energy curve matching narrative tension
    const root =
      tMod < 3.25 ? 73.42 :    // D2 Kalimantan mystery hook
      tMod < 7.72 ? 87.31 :    // F2 127 volcanoes rising arc
      tMod < 12.00 ? 65.41 :   // C2 deep subduction plunge
      tMod < 15.65 ? 55.00 :   // A1 mantle wedge melting heat
      tMod < 23.08 ? 65.41 :   // C2 vast >500 km distance build
      tMod < 26.62 ? 73.42 :   // D2 monumental Kraton Sundaland!
      tMod < 29.85 ? 82.41 :   // E2 honest active fault tension
      73.42;                   // D2 seamless return to Frame 0!

    const energy =
      tMod < 3.25 ? 0.86 :
      tMod < 7.72 ? 0.96 :
      tMod < 12.00 ? 0.94 :
      tMod < 15.65 ? 1.08 :
      tMod < 23.08 ? 0.90 :
      tMod < 26.62 ? 1.12 :
      tMod < 29.85 ? 0.94 :
      0.86;

    const bassRaw = Math.sin(2 * Math.PI * root * t) * 0.135 + Math.sin(2 * Math.PI * root * 2 * t) * 0.04;
    const bass = bassFlt.lp(bassRaw, 0.072) * vac * energy;

    // Gentle sape/marimba plucked pulse
    const stepIdx = Math.floor(t / subStep);
    const stepPos = (t % subStep) / subStep;
    const sc = tMod >= 7.72 && tMod < 23.08 ? scaleDeep : scaleMain;
    const fNote = sc[stepIdx % sc.length] * (stepIdx % 8 === 0 ? 0.5 : 1.0);
    const chime =
      (Math.sin(2 * Math.PI * fNote * t) * 0.70 +
       Math.sin(2 * Math.PI * fNote * 2.01 * t) * 0.19 +
       Math.sin(2 * Math.PI * fNote * 3.00 * t) * 0.08) *
      Math.exp(-stepPos * 9.2);

    // Subtle soft frame-drum heartbeat (silent during vacuum)
    let drum = 0;
    if (stepIdx % 4 === 0 && vac > 0.25) {
      const kd = stepPos * subStep;
      drum = Math.sin(2 * Math.PI * (78 * Math.exp(-kd * 22) + 42) * kd) * Math.exp(-kd * 18) * 0.125;
    }
    const tick = stepIdx % 2 === 1 ? percFlt.hp(rand(), 0.80) * Math.exp(-stepPos * 38) * 0.013 : 0;

    // Subtle atmospheric bed: paper room / deep geological mantle hum
    let ambLvl = 0.022;
    if (tMod >= 7.72 && tMod < 15.65) ambLvl = 0.078; // deep earth tectonic rumble
    else if (tMod >= 23.18 && tMod < 26.62) ambLvl = 0.055; // resonant shield shimmer
    const al = ambFltL.lp(ambFltL.hp(rand(), 0.36), 0.14) * ambLvl * vac;
    const ar = ambFltR.lp(ambFltR.hp(rand(), 0.36), 0.14) * ambLvl * vac;

    // Gentle tail fade past DURATION so circular wrap folds naturally
    const tailFade = t <= DURATION ? 1.0 : clamp(1.0 - (t - DURATION) / TAIL_PAD_SEC, 0, 1);

    const pVal = chime * 0.036 * energy * vac;
    mix(i, (bass + pVal + drum * energy * vac + tick * vac + al) * tailFade,
           (bass + pVal * 0.86 + drum * energy * vac + tick * 0.80 * vac + ar) * tailFade);
  }

  // --- 2. Cinema 3-Layer Paper, Volcano, Subduction, H2O, Magma & Kraton Foley ---
  const addPaperSlap = (t0, pan = 0, gain = 1.0, pitch = 1.0) => {
    const f = makeFilter();
    addPan(t0, 0.15, pan, (dt, u) => {
      const snap = f.hp(rand(), 0.60) * Math.exp(-dt * 90) * 0.34;
      const body = Math.sin(2 * Math.PI * (182 * pitch - 68 * u) * dt) * Math.exp(-dt * 28) * 0.22;
      return (snap + body) * gain;
    });
  };
  const addWhip = (t0, kind, pitch = 1.0, dir = 1) => {
    const f = makeFilter();
    if (kind === 'slice') {
      addPan(t0, 0.16, dir * 0.22, (dt, u) => (f.hp(rand(), 0.50) * 0.24 + Math.sin(2 * Math.PI * (240 + 420 * u) * pitch * dt) * 0.08) * Math.sin(Math.PI * u));
    } else {
      addPan(t0, 0.18, -dir * 0.20, (dt, u) => f.lp2(rand(), 0.11 + 0.20 * u) * 0.30 * Math.sin(Math.PI * u));
    }
  };

  // Frame 0 soft pin ring plink!
  addPan(0.02, 0.24, 0.0, (dt) => Math.sin(2 * Math.PI * (175 + 65 * Math.exp(-dt * 18)) * dt) * Math.exp(-dt * 15) * 0.16);

  // Beat 1: Heavy "0" stamp slamming onto Kalimantan at 1.44s!
  addPaperSlap(CFG.impacts.zeroStampPop, 0.04, 1.15, 0.85);
  addPan(CFG.impacts.zeroStampPop, 0.28, 0.0, (dt) => Math.sin(2 * Math.PI * (95 * Math.exp(-dt * 15) + 46) * dt) * Math.exp(-dt * 12) * 0.35);

  // Beat 2A: Domino wave ticks for 127 volcano pins igniting (3.38 -> 6.18s)
  for (let i = 0; i < 24; i++) {
    const ti = lerp(CFG.impacts.pinsWaveStart, CFG.impacts.pinsWaveEnd, i / 23);
    const p = lerp(-0.55, 0.55, i / 23);
    const pitch = lerp(420, 740, i / 23);
    addPan(ti, 0.06, p, (dt) => Math.sin(2 * Math.PI * pitch * dt) * Math.exp(-dt * 55) * 0.09);
  }
  addPaperSlap(CFG.impacts.headlinePop, -0.04, 0.88, 1.05);
  {
    const f = makeFilter();
    const t0 = CFG.impacts.highlightStart;
    const dur = CFG.impacts.highlightEnd - t0;
    addPan(t0, dur, 0.08, (dt, u) => f.lp(f.hp(rand(), 0.45), 0.26) * 0.13 * Math.sin(Math.PI * u));
  }

  // Kinetic laser-slice transition into 3D subduction diorama (7.72s)
  addWhip(CFG.impacts.subductionCut - 0.06, 'slice', 1.08, 1);

  // Low tectonic grinding rumble during slab dive (9.9 -> 12.0s)
  {
    const f = makeFilter();
    addPan(9.85, 2.25, -0.25, (dt, u) => {
      const rum = f.lp2(rand(), 0.09) * 0.26;
      const sub = Math.sin(2 * Math.PI * lerp(62, 42, u) * dt) * 0.14;
      return (rum + sub) * Math.sin(Math.PI * u);
    });
  }

  // H2O dehydration sparkling bubbles rising upward (12.14 -> 13.75s)
  for (let i = 0; i < 14; i++) {
    const ti = 12.14 + i * 0.11;
    const pf = 520 + (i % 5) * 145;
    addPan(ti, 0.09, -0.15 + (i % 3) * 0.12, (dt, u) => Math.sin(2 * Math.PI * (pf + 280 * u) * dt) * Math.sin(Math.PI * u) * 0.075);
  }

  // Mantle melting magma swell + soft eruption puff (13.30 -> 15.60s)
  {
    const f = makeFilter();
    addPan(13.30, 2.25, -0.22, (dt, u) => {
      const boil = f.lp2(f.hp(rand(), 0.20), 0.18 + 0.14 * u) * 0.28;
      const glow = Math.sin(2 * Math.PI * lerp(58, 92, u) * dt) * 0.12;
      return (boil + glow) * Math.sin(Math.PI * u);
    });
  }
  addPan(CFG.impacts.eruptPeak, 0.55, -0.25, (dt) => {
    const low = Math.sin(2 * Math.PI * (84 * Math.exp(-dt * 9) + 38) * dt) * Math.exp(-dt * 5.2) * 0.34;
    return low;
  });

  // Caliper zip tick sweep (>500 KM across Java Sea: 18.65 -> 20.15s)
  {
    const dur = CFG.impacts.caliperEnd - CFG.impacts.caliperStart;
    addPan(CFG.impacts.caliperStart, dur, 0.10, (dt, u) => Math.sin(2 * Math.PI * lerp(280, 640, u) * dt) * Math.sin(Math.PI * u) * 0.085);
    addPaperSlap(CFG.impacts.caliperEnd, 0.25, 0.80, 1.25);
  }

  // Tension Riser leading straight into 100 ms PRE-IMPACT VACUUM BEAT (21.65 -> 23.075s)!
  {
    const f = makeFilter();
    addPan(21.65, 1.425, 0.0, (dt, u) => {
      const r = Math.pow(u, 1.85);
      const tone = Math.sin(2 * Math.PI * (120 + 480 * r) * dt) * 0.11;
      const air = f.lp(rand(), 0.12 + 0.36 * u) * 0.24;
      const cut = u > 0.93 ? (1 - u) / 0.07 : 1;
      return (tone + air) * r * cut;
    });
  }

  // HERO 3-LAYER KRATON SUNDALAND GRANITE LOCK SLAM right after 100 ms Vacuum Beat (23.180s)!
  // Layer 1: Crisp crystalline stone/mineral attack (2-7 kHz)
  // Layer 2: Deep tectonic granite resonance body (110-220 Hz)
  // Layer 3: Chest-hitting sub-bass weight (88 -> 36 Hz)
  {
    const f1 = makeFilter();
    const f2 = makeFilter();
    addPan(CFG.impacts.kratonSlam, 1.25, 0.10, (dt) => {
      const crack = f1.hp(rand(), 0.62) * Math.exp(-dt * 42) * 0.65;
      const stone =
        (Math.sin(2 * Math.PI * 142 * dt) * 0.45 +
         Math.sin(2 * Math.PI * 218 * dt) * 0.24 +
         Math.sin(2 * Math.PI * 319 * dt) * 0.12) * Math.exp(-dt * 9.5);
      const air = f2.lp(rand(), 0.16) * Math.exp(-dt * 5.0) * 0.30;
      const sub = Math.sin(2 * Math.PI * (36 + 56 * Math.exp(-dt * 14)) * dt) * Math.exp(-dt * 4.5) * 0.96;
      return (crack + stone + air + sub) * 1.15;
    });
  }

  // Local active faults subtle seismic pulse clicks (26.62 -> 29.40s)
  for (let i = 0; i < 4; i++) {
    const ti = 26.85 + i * 0.68;
    addPan(ti, 0.28, 0.22, (dt) => {
      const thump = Math.sin(2 * Math.PI * (72 * Math.exp(-dt * 16) + 42) * dt) * Math.exp(-dt * 12) * 0.22;
      const ping = Math.sin(2 * Math.PI * 820 * dt) * Math.exp(-dt * 28) * 0.06;
      return thump + ping;
    });
  }

  // Smooth spatial return whoosh (29.85s) back to /vox map + seamless lead-in chime (32.95s)
  addWhip(CFG.impacts.loopCut - 0.06, 'swish', 0.96, -1);
  addPan(32.90, 0.48, 0.0, (dt, u) => Math.sin(2 * Math.PI * lerp(240, 175, u) * dt) * Math.sin(Math.PI * u) * 0.075);

  // Apply master Vacuum Beat mute envelope across ALL beds + SFX tails so drop is razor-sharp!
  for (let i = 0; i < TOTAL; i++) {
    const v = vacuumEnv(i / SR);
    if (v < 0.9999) {
      left[i] *= v;
      right[i] *= v;
    }
  }

  // Circular wrap-around tail -> head for click-free Infinite Loop!
  const wrapped = wrapTailIntoHead(left, right, TARGET_SAMPLES, 240);
  const seamStep = measureCircularSeamStep(wrapped.outL, wrapped.outR);
  console.log(`Audio circular seam step: ${seamStep} (target < 0.05)`);

  const tmpRaw = path.join(EPISODE_ROOT, '.tmp-stem-raw.wav');
  writeWavStereo(tmpRaw, wrapped.outL, wrapped.outR);
  const stats = runLoudnormTwoPass(tmpRaw, outPath, -16.5, -2.6, 'highpass=f=28,equalizer=f=2200:t=q:w=1.2:g=-3.0');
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

  // Sidechain-ducked bed so VO sits crisply +6..+9 dB above bed while preserving Vacuum Beat & Kraton Lock Slam!
  const fc =
    `[0:a]volume=0.46[bed];` +
    `[1:a]aresample=${SR},highpass=f=85,equalizer=f=3200:t=q:w=1.4:g=2.3,pan=stereo|c0=c0|c1=c0,volume=1.22,asplit=2[vo_sc][vo_mix];` +
    `[bed][vo_sc]sidechaincompress=threshold=0.025:ratio=6:attack=12:release=180[bed_duck];` +
    `[bed_duck][vo_mix]amix=inputs=2:normalize=0:dropout_transition=0,apad=whole_dur=${exactStr},atrim=0:${exactStr},asetpts=PTS-STARTPTS[mix]`;

  const pMix = spawnSync(
    'ffmpeg',
    ['-y', '-v', 'error', '-i', stemPath, '-i', voPath, '-filter_complex', fc, '-map', '[mix]', '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', tmpMix],
    { encoding: 'utf8' }
  );
  if (pMix.status !== 0) throw new Error('Mix failed: ' + pMix.stderr);

  const stats = runLoudnormTwoPass(tmpMix, outPath, CFG.audio.targetLufs, -2.1);
  fs.rmSync(tmpMix, { force: true });
  return { outPath, bytes: fs.statSync(outPath).size, pass1: stats };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const stem = generateAudioStem();
  console.log(`Stem saved: ${stem.outPath} (${(stem.bytes / 1024 / 1024).toFixed(2)} MB)`);
  const mix = generateFinalMix(stem.outPath);
  console.log(`Final VO mix saved: ${mix.outPath} (${(mix.bytes / 1024 / 1024).toFixed(2)} MB)`);
}
