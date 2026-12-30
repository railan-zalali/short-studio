// Cinema-grade 48 kHz stereo music + 3-layer paper/ocean foley generator for Hari 06 (Bali-Lombok Garis Wallace)
// PLUS clean sidechain-ducked VO master mix (-14.0 LUFS, TP <= -1.5 dBTP, VO +6..+9 dB above bed).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EPISODE_ROOT = path.resolve(__dirname, '..');
const CFG = JSON.parse(fs.readFileSync(path.join(EPISODE_ROOT, 'config', 'config.json'), 'utf8'));

const SR = CFG.audio.sampleRate || 48000;
const DURATION = CFG.video.duration;
const TOTAL = Math.ceil(DURATION * SR);

const clamp = (x, a = -1, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;

let seed = 0x52a9e31f;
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
  const limitLin = Math.pow(10, -2.1 / 20).toFixed(4); // safe ceiling so AAC true peak stays <= -1.5 dBTP!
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

  // --- 1. Nusantara Editorial Documentary Score (subtle gamelan-inspired marimba/pelog harmonics!) ---
  const bpm = CFG.audio.bpm || 116;
  const subStep = 60 / bpm / 2;
  // Subtle Indonesian Pelog-tinged minor pentatonic scales (D - Eb - G - A - C)
  const pelogA = [293.66, 311.13, 392.00, 440.00, 523.25, 440.00, 392.00, 311.13];
  const pelogB = [220.00, 293.66, 329.63, 392.00, 440.00, 392.00, 329.63, 293.66];
  const bassFlt = makeFilter();
  const seaFltL = makeFilter();
  const seaFltR = makeFilter();
  const percFlt = makeFilter();

  for (let i = 0; i < TOTAL; i++) {
    const t = i / SR;
    // Seamless loop gentle edge crossfade
    const fadeIn = clamp(t / 0.08, 0, 1);
    const fadeOut = t > DURATION - 0.14 ? clamp((DURATION - t) / 0.14, 0, 1) : 1;
    const vac = vacuumEnv(t);
    const env = fadeIn * fadeOut * vac;

    const root =
      t < 5.92 ? 73.42 :    // D2 mystery hook
      t < 9.50 ? 82.41 :    // E2 across-strait wonder
      t < 16.20 ? 65.41 :   // C2 ice age scale
      t < 22.05 ? 73.42 :   // D2 rising continental unity
      t < 26.18 ? 55.00 :   // A1 deep Lombok abyss!
      t < 28.34 ? 65.41 :   // C2 bathymetry profile clarity
      73.42;                // D2 seamless return to Frame 0!

    const energy =
      t < 5.92 ? 0.84 :
      t < 9.50 ? 0.90 :
      t < 16.20 ? 0.86 :
      t < 22.05 ? 0.98 :
      t < 26.18 ? 1.12 :
      t < 28.34 ? 0.92 :
      0.86;

    const bassRaw = Math.sin(2 * Math.PI * root * t) * 0.13 + Math.sin(2 * Math.PI * root * 2 * t) * 0.04;
    const bass = bassFlt.lp(bassRaw, 0.068) * env * energy;

    // Gentle wooden/metallic gamelan-tinged editorial pluck
    const stepIdx = Math.floor(t / subStep);
    const stepPos = (t % subStep) / subStep;
    const scale = t >= 9.50 && t < 22.05 ? pelogB : pelogA;
    const fNote = scale[stepIdx % scale.length] * (stepIdx % 8 === 0 ? 0.5 : 1.0);
    const chime =
      (Math.sin(2 * Math.PI * fNote * t) * 0.72 +
       Math.sin(2 * Math.PI * fNote * 2.02 * t) * 0.18 +
       Math.sin(2 * Math.PI * fNote * 3.01 * t) * 0.08) *
      Math.exp(-stepPos * 9.5);

    // Subtle soft frame-drum pulse (avoiding clutter in VO midrange!)
    let drum = 0;
    if (stepIdx % 4 === 0 && (t < 22.04 || t >= 22.15)) {
      const kd = stepPos * subStep;
      drum = Math.sin(2 * Math.PI * (76 * Math.exp(-kd * 22) + 42) * kd) * Math.exp(-kd * 18) * 0.125;
    }
    const tick = stepIdx % 2 === 1 ? percFlt.hp(rand(), 0.82) * Math.exp(-stepPos * 36) * 0.014 : 0;

    // Ambient ocean / strait breeze texture matching shots
    let seaLvl = 0.018;
    if (t >= 5.92 && t < 9.50) seaLvl = 0.065;      // across strait wind + surf
    else if (t >= 12.87 && t < 15.60) seaLvl = 0.075; // sea draining!
    else if (t >= 22.15 && t < 26.18) seaLvl = 0.145; // roaring Lombok Arlindo current!
    else if (t >= 28.34) seaLvl = 0.050;              // ocean rising back
    const sl = seaFltL.lp(seaFltL.hp(rand(), 0.42), 0.16) * seaLvl * env;
    const sr = seaFltR.lp(seaFltR.hp(rand(), 0.42), 0.16) * seaLvl * env;

    const pVal = chime * 0.036 * energy * env;
    mix(i, bass + pVal + drum * energy * env + tick * env + sl, bass + pVal * 0.88 + drum * energy * env + tick * 0.82 * env + sr);
  }

  // --- 2. Cinema 3-Layer Paper, Fauna, Ocean & Trench Foley ---
  const addPaperSlap = (t0, pan = 0, gain = 1.0, pitch = 1.0) => {
    const f = makeFilter();
    addPan(t0, 0.15, pan, (dt, u) => {
      const snap = f.hp(rand(), 0.58) * Math.exp(-dt * 92) * 0.36;
      const body = Math.sin(2 * Math.PI * (185 * pitch - 70 * u) * dt) * Math.exp(-dt * 30) * 0.20;
      return (snap + body) * gain;
    });
  };
  const addWhip = (t0, kind, pitch = 1.0, dir = 1) => {
    const f = makeFilter();
    if (kind === 'air') {
      addPan(t0, 0.15, dir * 0.26, (dt, u) => (f.lp(rand(), 0.14 + 0.30 * u) * 0.28 + Math.sin(2 * Math.PI * (200 + 380 * u) * pitch * dt) * 0.07) * Math.sin(Math.PI * u));
    } else if (kind === 'swish') {
      addPan(t0, 0.16, -dir * 0.24, (dt, u) => f.lp2(rand(), 0.10 + 0.18 * u) * 0.34 * Math.sin(Math.PI * u));
    } else {
      addPan(t0, 0.18, dir * 0.14, (dt, u) => (Math.sin(2 * Math.PI * (88 - 42 * u) * pitch * dt) * Math.exp(-dt * 12) * 0.24 + f.lp(rand(), 0.11) * Math.sin(Math.PI * u) * 0.16));
    }
  };

  // Frame 0 taut yarn plink!
  addPan(0.02, 0.22, 0.0, (dt) => Math.sin(2 * Math.PI * (160 + 60 * Math.exp(-dt * 18)) * dt) * Math.exp(-dt * 16) * 0.18);

  // Shot 1: 35 KM yellow badge slap + headline pop + marker highlighter swipe!
  addPaperSlap(CFG.impacts.hookBadgePop, 0.08, 1.05, 1.08);
  addPaperSlap(CFG.impacts.headlinePop, -0.05, 0.85, 0.90);
  {
    const f = makeFilter();
    const t0 = CFG.impacts.highlightStart;
    const dur = CFG.impacts.highlightEnd - t0;
    addPan(t0, dur, 0.10, (dt, u) => f.lp(f.hp(rand(), 0.45), 0.26) * 0.14 * Math.sin(Math.PI * u) * (0.75 + 0.25 * Math.sin(u * 28)));
  }

  // Varied kinetic transitions
  addWhip(CFG.impacts.straitCut - 0.06, 'air', 1.06, 1);
  addWhip(CFG.impacts.sundaCut - 0.06, 'sub', 0.92, -1);
  addWhip(CFG.impacts.graphCut - 0.06, 'swish', 1.12, 1);
  addWhip(CFG.impacts.loopCut - 0.06, 'air', 0.95, -1);

  // Shot 2: Soft bird wing flaps + bank whoosh at 8.05s
  for (let i = 0; i < 6; i++) {
    const f = makeFilter();
    addPan(6.20 + i * 0.32, 0.12, i % 2 === 0 ? -0.35 : 0.35, (dt, u) => f.lp(rand(), 0.18) * Math.sin(Math.PI * u) * 0.10);
  }
  addWhip(CFG.impacts.birdTurn, 'swish', 1.25, -1);

  // Shot 3A: Ice Age ocean drain low sweeping suction (12.87 -> 15.42s)
  {
    const f = makeFilter();
    const dur = CFG.impacts.drainEnd - CFG.impacts.drainStart;
    addPan(CFG.impacts.drainStart, dur, 0.0, (dt, u) => {
      const rumble = Math.sin(2 * Math.PI * lerp(92, 46, u) * dt) * 0.12;
      const rush = f.lp2(rand(), lerp(0.28, 0.09, u)) * 0.24;
      return (rumble + rush) * Math.sin(Math.PI * u);
    });
  }

  // Shot 3B: Sequential paper label stamps on Sunda Shelf (Sumatera, Jawa, Kalimantan, Bali, Asia!)
  const sl = CFG.impacts.sundaLabels;
  addPaperSlap(sl.sumatera, -0.36, 0.85, 0.96);
  addPaperSlap(sl.jawa, -0.10, 0.88, 1.04);
  addPaperSlap(sl.kalimantan, 0.12, 0.90, 0.92);
  addPaperSlap(sl.bali, 0.28, 1.02, 1.18);
  addPaperSlap(sl.asia, -0.22, 0.86, 0.88);

  // Pre-Impact Tension Riser leading straight into 95 ms VACUUM BEAT (20.50 -> 22.05s)!
  {
    const f = makeFilter();
    addPan(20.50, 1.545, 0.0, (dt, u) => {
      const r = Math.pow(u, 1.85);
      const tone = Math.sin(2 * Math.PI * (140 + 520 * r) * dt) * 0.10;
      const air = f.lp(rand(), 0.12 + 0.36 * u) * 0.22;
      const cut = u > 0.94 ? (1 - u) / 0.06 : 1;
      return (tone + air) * r * cut;
    });
  }

  // HERO 3-LAYER TRENCH SLICE right after 95 ms Vacuum Beat (22.150s)!
  // Layer 1: Razor paper/rock fault tear (2-8 kHz)
  // Layer 2: Roaring abyssal ocean canyon rush (Indonesian Throughflow!)
  // Layer 3: Chest-hitting tectonic sub-drop (92 -> 38 Hz!)
  {
    const f1 = makeFilter();
    const f2 = makeFilter();
    const f3 = makeFilter();
    addPan(CFG.impacts.heroSlice, 1.15, 0.0, (dt, u) => {
      const tear = f1.hp(rand(), 0.56) * Math.exp(-dt * 26) * 0.78 + f3.hp(rand(), 0.74) * Math.exp(-dt * 95) * 0.55;
      const surge = f2.lp(f2.hp(rand(), 0.30), 0.26) * Math.exp(-dt * 3.1) * 0.52 * (dt < 0.04 ? dt / 0.04 : 1);
      const sub = Math.sin(2 * Math.PI * (38 + 56 * Math.exp(-dt * 14)) * dt) * Math.exp(-dt * 5.2) * 0.92;
      return (tear + surge + sub) * 1.18;
    });
  }

  // Shot 5 Editorial /graph descent slide tone (26.28 -> 27.32s) + deep -300m chime!
  addPan(CFG.impacts.graphDrawStart, CFG.impacts.graphDrawEnd - CFG.impacts.graphDrawStart, 0.0, (dt, u) => {
    const f = lerp(520, 140, Math.pow(u, 0.85));
    return Math.sin(2 * Math.PI * f * dt) * Math.sin(Math.PI * u) * 0.11;
  });
  addPan(CFG.impacts.graphDrawEnd, 0.42, 0.0, (dt) =>
    (Math.sin(2 * Math.PI * 110 * dt) * 0.28 + Math.sin(2 * Math.PI * 165 * dt) * 0.14) * Math.exp(-dt * 9)
  );

  // Shot 6 seamless return yarn snap chime (28.50s & 31.35s leading gently into Frame 0!)
  addPan(28.52, 0.28, 0.0, (dt) => Math.sin(2 * Math.PI * (196 + 80 * Math.exp(-dt * 16)) * dt) * Math.exp(-dt * 12) * 0.16);
  addPan(31.20, 0.45, 0.0, (dt, u) => Math.sin(2 * Math.PI * lerp(260, 160, u) * dt) * Math.sin(Math.PI * u) * 0.08);

  // Apply master Vacuum Beat mute envelope across ALL beds + SFX tails so pre-impact drop is razor-sharp!
  for (let i = 0; i < TOTAL; i++) {
    const v = vacuumEnv(i / SR);
    if (v < 0.9999) {
      left[i] *= v;
      right[i] *= v;
    }
  }

  const tmpRaw = path.join(EPISODE_ROOT, '.tmp-stem-raw.wav');
  writeWavStereo(tmpRaw, left, right);
  const stats = runLoudnormTwoPass(tmpRaw, outPath, -16.5, -2.5, 'highpass=f=28,equalizer=f=2200:t=q:w=1.2:g=-3.0');
  fs.rmSync(tmpRaw, { force: true });
  return { outPath, bytes: fs.statSync(outPath).size, pass1: stats };
}

export function generateFinalMix(
  stemPath = path.join(EPISODE_ROOT, 'stem-musik-sfx.wav'),
  voPath = path.join(EPISODE_ROOT, 'audio', 'vo_timed.wav'),
  outPath = path.join(EPISODE_ROOT, 'audio', 'final_mix.wav')
) {
  if (!fs.existsSync(voPath)) throw new Error(`VO timed WAV missing: ${voPath}`);
  const tmpMix = path.join(EPISODE_ROOT, '.tmp-mix-raw.wav');

  // Sidechain-ducked bed so VO sits crisply +6 to +9 dB above music while preserving Vacuum Beat & Hero Trench Slice!
  const fc =
    `[0:a]volume=0.44[bed];` +
    `[1:a]aresample=${SR},highpass=f=85,equalizer=f=3200:t=q:w=1.4:g=2.3,pan=stereo|c0=c0|c1=c0,volume=1.18,asplit=2[vo_sc][vo_mix];` +
    `[bed][vo_sc]sidechaincompress=threshold=0.025:ratio=6:attack=12:release=180[bed_duck];` +
    `[bed_duck][vo_mix]amix=inputs=2:normalize=0:dropout_transition=0,atrim=0:${DURATION}[mix]`;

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
  console.log(`Stem saved: ${stem.outPath} (${(stem.bytes / 1024 / 1024).toFixed(2)} MB)`);
  const mix = generateFinalMix(stem.outPath);
  console.log(`Final VO mix saved: ${mix.outPath} (${(mix.bytes / 1024 / 1024).toFixed(2)} MB)`);
}
