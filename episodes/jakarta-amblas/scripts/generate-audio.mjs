// Cinema-grade 48 kHz stereo music + 3-layer coastal/geological foley for Jakarta Amblas
// Uses root loop-audio-utils.mjs for circular wrap-around tails & exact frame-locked duration!
// Target: -14.0 LUFS ±1, True Peak <= -1.5 dBTP, VO +6..+9 dB above bed.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  wrapTailIntoHead,
  measureCircularSeamStep,
  computeFrameLockedDuration,
} from '../../../scripts/loop-audio-utils.mjs';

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

let seed = 0x51a7e92d;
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
      const fadeIn = clamp((t - v.start) / 0.010, 0, 1);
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
  const limitLin = Math.pow(10, -2.2 / 20).toFixed(4); // safe ceiling so AAC TP <= -1.5 dBTP!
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

  // --- 1. Coastal Documentary Tension Underscore + Sea Ambience (circular-friendly!) ---
  const bpm = CFG.audio.bpm || 116;
  const subStep = 60 / bpm / 2;
  const notesA = [293.66, 349.23, 392.00, 440.00, 523.25, 440.00, 392.00, 329.63];
  const notesB = [220.00, 261.63, 293.66, 329.63, 392.00, 329.63, 293.66, 261.63];
  const bassF = makeFilter();
  const seaFL = makeFilter();
  const seaFR = makeFilter();
  const kickF = makeFilter();

  for (let i = 0; i < TOTAL; i++) {
    const t = i / SR;
    const tMod = t % DURATION;
    const vac = vacuumEnv(t);

    // Narrative tension root progression (seamless wrap back to D2!)
    const root =
      tMod < 2.85 ? 73.42 :    // D2 hook tension
      tMod < 6.72 ? 65.41 :    // C2 sea myth flyover
      tMod < 12.18 ? 73.42 :   // D2 +4 mm calm
      tMod < 18.22 ? 58.27 :   // Bb1 -20 cm warning drop
      tMod < 20.18 ? 55.00 :   // A1 borehole suction tightening
      tMod < 26.05 ? 73.42 :   // D2 heroic collapse reveal
      73.42;                   // D2 seamless loop return

    const energy =
      tMod < 2.85 ? 0.90 :
      tMod < 6.72 ? 0.85 :
      tMod < 12.18 ? 0.78 :
      tMod < 18.22 ? 1.02 :
      tMod < 20.18 ? 1.15 :
      tMod < 26.05 ? 1.10 :
      0.92;

    // Warm sub-bass pulse
    const beatPos = (tMod % subStep) / subStep;
    const envBass = Math.exp(-beatPos * 3.8);
    const bRaw = Math.sin(2 * Math.PI * root * t) * 0.14 + Math.sin(2 * Math.PI * root * 2 * t) * 0.05;
    const bass = bassF.lp(bRaw * envBass, 0.09) * energy * vac;

    // Subtle arpeggiated glassy marimba/bell pulse
    const stepIdx = Math.floor(tMod / subStep) % 8;
    const freq = (tMod >= 12.18 && tMod < 20.18) ? notesB[stepIdx] : notesA[stepIdx];
    const arpEnv = Math.exp(-beatPos * 9.5) * (tMod < 12.18 ? 0.048 : 0.060) * energy;
    const arp = (Math.sin(2 * Math.PI * freq * t) + 0.3 * Math.sin(2 * Math.PI * freq * 2.003 * t)) * arpEnv * vac;

    // Soft rhythmic pulse tick on odd beats during data/suction section
    const beatDur = 60 / bpm;
    const bPhase = (tMod % beatDur) / beatDur;
    const tickOn = (tMod > 2.85 && tMod < 20.05) || (tMod > 20.25 && tMod < 29.8);
    const tick = tickOn
      ? kickF.lp(Math.sin(2 * Math.PI * (52 + 85 * Math.exp(-bPhase * 28)) * bPhase * beatDur) * Math.exp(-bPhase * 12), 0.12) * 0.16 * vac
      : 0;

    // Continuous gentle Java Sea ocean surf ambience (circular phase-locked!)
    const swell = 0.55 + 0.45 * Math.sin((t / DURATION) * Math.PI * 2 * 5.0);
    const surfCut = 0.020 + 0.026 * swell;
    const seaL = seaFL.lp2(rand(), surfCut) * (0.065 + 0.04 * swell) * (tMod < 12.18 ? 1.15 : 0.65) * vac;
    const seaR = seaFR.lp2(rand(), surfCut * 1.05) * (0.065 + 0.04 * swell) * (tMod < 12.18 ? 1.15 : 0.65) * vac;

    // Subtle harmonic pad swell so silence never feels sterile
    const pad = Math.sin(2 * Math.PI * root * 3 * t) * 0.026 * energy * vac;
    const pad2 = Math.sin(2 * Math.PI * (root * 4.5) * t + 0.7) * 0.014 * energy * vac;

    mix(i, bass + arp * 0.85 + tick + seaL + pad, bass + arp * 1.05 + tick + seaR + pad2);
  }

  // --- 2. Varied Transitions (non-identical swoosh/swish pitch & filter!) ---
  const addSwoosh = (t0, dur, fStart, fEnd, pan0, amp = 0.24) => {
    const fl = makeFilter();
    addPan(t0, dur, pan0, (dt, u) => {
      const env = Math.sin(u * Math.PI);
      const cut = fStart + (fEnd - fStart) * u;
      return fl.lp(fl.hp(rand(), 0.96), clamp(cut / SR * 6.0, 0.01, 0.65)) * env * amp;
    });
  };
  addSwoosh(2.70, 0.34, 420, 1400, -0.35, 0.20); // Aerial lift
  addSwoosh(6.58, 0.28, 1200, 380, -0.20, 0.22); // Dive to ruler macro
  addSwoosh(12.04, 0.34, 300, 2200, 0.25, 0.26); // Cutaway whip reveal
  addSwoosh(18.08, 0.28, 1500, 260, 0.15, 0.22); // Dive underground to pipe
  addSwoosh(25.92, 0.42, 480, 1300, -0.15, 0.18); // Spatial return lift

  // --- 3. Diegetic Data & Geological SFX ---
  // Laser slice scan sweep (12.18 -> 14.35s)
  addPan(12.18, 2.15, 0.0, (dt, u) => {
    const f = 140 + 520 * Math.pow(1 - u, 1.3);
    const shimmer = Math.sin(2 * Math.PI * f * dt) * 0.08 + Math.sin(2 * Math.PI * f * 2.02 * dt) * 0.03;
    return shimmer * Math.sin(u * Math.PI);
  });

  // +4 mm delicate glass ping (8.75s)
  addPan(8.75, 0.55, -0.3, (dt, u) => {
    const env = Math.exp(-dt * 8.5);
    return (Math.sin(2 * Math.PI * 1046.5 * dt) * 0.12 + Math.sin(2 * Math.PI * 2093 * dt) * 0.04) * env;
  });

  // -20 cm warning low tone sweep (16.12 -> 17.50s)
  addPan(16.12, 1.35, 0.25, (dt, u) => {
    const f = 220 * Math.pow(0.45, u);
    const env = Math.sin(Math.min(1, u / 0.12) * Math.PI / 2) * (1 - u * 0.65);
    return Math.sin(2 * Math.PI * f * dt) * 0.14 * env;
  });

  // Borehole pump suction vortex + rising bubbles (18.22 -> 20.06s, cut sharply by 105ms vacuum!)
  const pumpFl = makeFilter();
  addPan(18.22, 1.84, 0.12, (dt, u) => {
    const motor = Math.sin(2 * Math.PI * (68 + u * 62) * dt) * 0.11;
    const chug = 0.65 + 0.35 * Math.sin(2 * Math.PI * (6.5 + u * 7.0) * dt);
    const hiss = pumpFl.lp(rand(), 0.06 + u * 0.14) * 0.16;
    const env = Math.min(1, u / 0.08) * (u > 0.96 ? (1 - u) / 0.04 : 1);
    return (motor * chug + hiss) * env;
  });
  // Individual bubble pops inside pipe
  for (let k = 0; k < 14; k++) {
    const bt = 18.30 + k * 0.125;
    if (bt > 20.02) break;
    const f0 = 380 + (k % 5) * 145;
    addPan(bt, 0.08, (k % 2 ? 0.22 : -0.18), (dt, u) => {
      return Math.sin(2 * Math.PI * (f0 + u * 520) * dt) * Math.sin(u * Math.PI) * 0.09;
    });
  }

  // --- 4. HERO COMPACTION SLAM — 3-LAYER FOLEY at 20.180s! (Right after 105ms vacuum!) ---
  const tHit = CFG.impacts.impactSlam; // 20.180
  const flCrack = makeFilter();
  const flRumble = makeFilter();
  const flGravel = makeFilter();
  addPan(tHit, 1.85, 0.0, (dt) => {
    // Layer 1: Sharp transient crack (2-8 kHz burst)
    const transient = flCrack.hp(rand(), 0.52) * Math.exp(-dt * 28.0) * 0.72;
    // Layer 2: Material body — heavy clay/concrete groan + crumbling gravel debris
    const body = (Math.sin(2 * Math.PI * (96 * Math.exp(-dt * 1.4)) * dt) * 0.28 +
      flGravel.lp(rand(), 0.14) * (0.28 + 0.18 * Math.sin(dt * 34))) * Math.exp(-dt * 2.6);
    // Layer 3: Sub-bass weight (45-80 Hz chest thump!)
    const subFreq = 44 + 46 * Math.exp(-dt * 8.5);
    const sub = Math.sin(2 * Math.PI * subFreq * dt) * Math.exp(-dt * 3.4) * 0.85;
    // Deep rumble tail
    const rumble = flRumble.lp2(rand(), 0.025) * Math.exp(-dt * 1.9) * 0.35;
    return clamp(transient + body + sub + rumble, -1.4, 1.4);
  });

  // Secondary structural settle creaks (20.9s, 23.2s)
  const crFl = makeFilter();
  addPan(23.18, 0.48, 0.1, (dt, u) => {
    return crFl.lp(Math.sin(2 * Math.PI * (78 - u * 24) * dt) * 0.22 + rand() * 0.08, 0.16) * Math.exp(-dt * 6.0);
  });

  // --- 5. Circular Wrap-Around Tail -> Head (zero click/pop loop seam!) ---
  const { outL, outR } = wrapTailIntoHead(left, right, TARGET_SAMPLES, 288);
  const seamStep = measureCircularSeamStep(outL, outR);
  const tmpRaw = path.join(EPISODE_ROOT, 'audio', '_stem_raw.wav');
  fs.mkdirSync(path.dirname(tmpRaw), { recursive: true });
  writeWavStereo(tmpRaw, outL, outR);

  // Normalize stem cleanly to -16 LUFS so it sits nicely behind VO
  runLoudnormTwoPass(tmpRaw, outPath, -16.0, -2.0);
  fs.rmSync(tmpRaw, { force: true });
  console.log(`Stem written: ${outPath} | exact=${DURATION}s | seamClickStep=${seamStep}`);
}

export function generateFinalMix(
  stemPath = path.join(EPISODE_ROOT, 'stem-musik-sfx.wav'),
  voPath = path.join(EPISODE_ROOT, 'audio', 'vo_timed.wav'),
  outPath = path.join(EPISODE_ROOT, 'audio', 'final_mix.wav')
) {
  const tmpMix = path.join(EPISODE_ROOT, 'audio', '_mix_raw.wav');
  const exactStr = DURATION.toFixed(6);

  // Sidechain-duck music/SFX stem whenever VO speaks so VO sits +6..+9 dB clearly above bed!
  // Also preserve exact vacuum window at 20.070-20.175s cleanly!
  const fc =
    `[0:a]aformat=sample_rates=${SR}:channel_layouts=stereo,volume=0.58[bed];` +
    `[1:a]aformat=sample_rates=${SR}:channel_layouts=mono,pan=stereo|c0=c0|c1=c0,highpass=f=70,acompressor=threshold=-20dB:ratio=2.8:attack=5:release=90:makeup=1.8,volume=1.18,asplit=2[vo_sc][vo_main];` +
    `[bed][vo_sc]sidechaincompress=threshold=0.018:ratio=4.5:attack=18:release=220:makeup=1.0[bed_duck];` +
    `[bed_duck][vo_main]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,` +
    `apad=whole_dur=${exactStr},atrim=0:${exactStr},asetpts=PTS-STARTPTS[out]`;

  const pMix = spawnSync(
    'ffmpeg',
    ['-y', '-v', 'error', '-i', stemPath, '-i', voPath, '-filter_complex', fc, '-map', '[out]', '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', tmpMix],
    { encoding: 'utf8' }
  );
  if (pMix.status !== 0) throw new Error('Mix failed: ' + pMix.stderr);

  const info = runLoudnormTwoPass(tmpMix, outPath, CFG.audio.targetLufs || -14.0, CFG.audio.truePeakLimitDb || -1.5);
  fs.rmSync(tmpMix, { force: true });
  console.log(`Final Mix written: ${outPath} | input_i=${info.input_i} LUFS -> target -14.0 LUFS, TP <= -1.5 dBTP`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  generateAudioStem();
  generateFinalMix();
}
