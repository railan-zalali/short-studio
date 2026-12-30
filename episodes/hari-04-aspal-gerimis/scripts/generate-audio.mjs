// Procedural cinema-grade 48 kHz stereo music + 3-layer foley generator for Hari 04 (Aspal Gerimis)
// PLUS clean sidechain-ducked VO master mix (-14 LUFS, TP <= -1.5 dBTP, VO +6..+9 dB above bed).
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
  };
}

function vacuumEnv(t) {
  let mult = 1.0;
  for (const v of CFG.audio.vacuums) {
    if (t >= v.start && t <= v.end) {
      const fadeIn = clamp((t - v.start) / 0.015, 0, 1);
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
  const afMeasure = preFilter ? `${preFilter},loudnorm=I=${targetI}:TP=${targetTP}:LRA=11:print_format=json` : `loudnorm=I=${targetI}:TP=${targetTP}:LRA=11:print_format=json`;
  const p1 = spawnSync('ffmpeg', ['-y', '-i', inPath, '-af', afMeasure, '-f', 'null', '-'], { encoding: 'utf8' });
  if (p1.status !== 0) throw new Error('loudnorm pass 1 failed: ' + p1.stderr);
  const matches = p1.stderr.match(/\{[\s\S]*?\}/g);
  if (!matches) throw new Error('loudnorm JSON missing');
  const j = JSON.parse(matches[matches.length - 1]);
  const limitLin = Math.pow(10, -2.0 / 20).toFixed(4); // safe ceiling for AAC inter-sample true peak <= -1.5 dBTP!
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

  // --- 1. Cinematic Suspense & Science Pulse Music Arc (with clean midrange pocket for VO!) ---
  const bpm = CFG.audio.bpm || 122;
  const subStep = 60 / bpm / 2;
  const arpDm = [146.83, 174.61, 220.0, 196.0, 146.83, 261.63, 220.0, 174.61];
  const arpBb = [116.54, 146.83, 174.61, 220.0, 116.54, 196.0, 174.61, 146.83];
  const bedFlt = makeFilter();
  const bassFlt = makeFilter();
  const rainFltL = makeFilter();
  const rainFltR = makeFilter();

  for (let i = 0; i < TOTAL; i++) {
    const t = i / SR;
    const fadeIn = clamp(t / 0.12, 0, 1);
    const fadeOut = t > DURATION - 0.25 ? clamp((DURATION - t) / 0.25, 0, 1) : 1;
    const vac = vacuumEnv(t);
    const env = fadeIn * fadeOut * vac;

    const root =
      t < 5.42 ? 73.42 :    // D2 urgent hook
      t < 8.28 ? 65.41 :    // C2 setup
      t < 12.42 ? 58.27 :   // Bb1 dry pore curiosity
      t < 17.50 ? 61.74 :   // B1 creeping drizzle
      t < 21.40 ? 55.00 :   // A1 rising buoyancy tension
      t < 24.48 ? 49.00 :   // G1 heavy slick aftermath
      t < 27.58 ? 65.41 :   // C2 graph clarity
      73.42;                // D2 dusk debate lift

    const energy =
      t < 2.04 ? 0.92 :
      t < 3.45 ? 1.05 :
      t < 5.42 ? 0.95 :
      t < 8.28 ? 0.80 :
      t < 12.42 ? 0.72 :
      t < 17.50 ? 0.82 :
      t < 21.40 ? 0.96 :
      t < 24.48 ? 1.08 :
      t < 27.58 ? 0.95 :
      0.86;

    const bassRaw = Math.sin(2 * Math.PI * root * t) * 0.14 + Math.sin(2 * Math.PI * root * 2 * t) * 0.04;
    const bass = bassFlt.lp(bassRaw, 0.075) * env * energy;

    const stepIdx = Math.floor(t / subStep);
    const stepPos = (t % subStep) / subStep;
    const scale = t >= 12.42 && t < 21.40 ? arpBb : arpDm;
    const fNote = scale[stepIdx % scale.length];
    const pluck = (Math.sin(2 * Math.PI * fNote * t) + 0.18 * Math.sin(2 * Math.PI * fNote * 2 * t)) * Math.exp(-stepPos * 11.0);

    let kick = 0;
    if (stepIdx % 4 === 0 && (t < 21.38 || t >= 21.50)) {
      const kd = stepPos * subStep;
      kick = Math.sin(2 * Math.PI * (82 * Math.exp(-kd * 24) + 38) * kd) * Math.exp(-kd * 19) * 0.14;
    }
    const hat = stepIdx % 2 === 1 ? bedFlt.hp(rand(), 0.80) * Math.exp(-stepPos * 30) * 0.016 : 0;

    // Gentle organic rain bed matched to shot visuals!
    let rainLvl = 0;
    if (t < 2.04) rainLvl = 0.055;          // light drizzle hook
    else if (t < 3.45) rainLvl = 0.18;      // HEAVY RAIN downpour!
    else if (t < 8.28) rainLvl = 0.065;     // drizzle return + tread macro
    else if (t >= 12.42 && t < 21.40) rainLvl = 0.042; // subtle pore drips
    else if (t >= 27.58) rainLvl = 0.055;   // dusk street CTA
    const rl = rainFltL.lp(rainFltL.hp(rand(), 0.65), 0.34) * rainLvl * env;
    const rr = rainFltR.lp(rainFltR.hp(rand(), 0.65), 0.34) * rainLvl * env;

    const pVal = pluck * 0.046 * energy * env;
    mix(i, bass + pVal + kick * energy * env + hat * env + rl, bass + pVal * 0.92 + kick * energy * env + hat * 0.85 * env + rr);
  }

  // --- 2. Cinema 3-Layer Foley SFX ---
  // Varied kinetic transition whooshes (distinct textures & pitches — NO identical repeats >2x!)
  const addWhip = (t0, kind, pitch = 1.0, dir = 1) => {
    const f = makeFilter();
    if (kind === 'air') {
      addPan(t0, 0.15, dir * 0.25, (dt, u) => (f.lp(rand(), 0.16 + 0.32 * u) * 0.30 + Math.sin(2 * Math.PI * (210 + 440 * u) * pitch * dt) * 0.08) * Math.sin(Math.PI * u));
    } else if (kind === 'swish') {
      addPan(t0, 0.14, -dir * 0.22, (dt, u) => f.lp2(rand(), 0.11 + 0.18 * u) * 0.38 * Math.sin(Math.PI * u));
    } else {
      addPan(t0, 0.18, dir * 0.15, (dt, u) => (Math.sin(2 * Math.PI * (92 - 44 * u) * pitch * dt) * Math.exp(-dt * 12) * 0.26 + f.lp(rand(), 0.10) * Math.sin(Math.PI * u) * 0.16));
    }
  };
  addWhip(1.98, 'air', 1.08, 1);
  addWhip(3.39, 'sub', 0.94, -1);
  addWhip(5.36, 'swish', 1.02, 1);
  addWhip(8.22, 'air', 1.24, -1);
  addWhip(12.36, 'swish', 0.86, 1);
  addWhip(24.42, 'sub', 1.06, -1);
  addWhip(27.52, 'air', 0.90, 1);

  // Shot 1A Hook tire wet micro-slip screech subtle cue (0.86s)
  {
    const f = makeFilter();
    addPan(0.84, 0.34, 0.12, (dt, u) => {
      const screech = Math.sin(2 * Math.PI * (1240 - 260 * u) * dt) * 0.045 + f.hp(rand(), 0.72) * 0.10;
      return screech * Math.sin(Math.PI * u);
    });
  }

  // Shot 1B Heavy rain spray rush (2.04 - 3.45s)
  {
    const f = makeFilter();
    addPan(2.04, 1.40, 0.0, (dt, u) => f.lp(f.hp(rand(), 0.45), 0.28) * 0.22 * (0.6 + 0.4 * Math.sin(u * Math.PI)));
  }

  // Shot 3A Diegetic Laser Asphalt Slice sweep (8.48 - 9.85s)
  {
    const f = makeFilter();
    addPan(8.48, 1.35, 0.0, (dt, u) => {
      const hum = Math.sin(2 * Math.PI * (220 + 480 * u) * dt) * 0.085 + Math.sin(2 * Math.PI * (680 + 540 * u) * dt) * 0.035;
      const fizz = f.hp(rand(), 0.68) * 0.065;
      return (hum + fizz) * Math.sin(Math.PI * u);
    });
  }

  // Shot 4A Subtle drizzle water droplet plinks into asphalt pores (12.8 - 17.2s)
  [12.85, 13.45, 14.08, 14.78, 15.42, 16.12, 16.78].forEach((td, i) => {
    const f0 = 620 + (i % 4) * 140;
    addPan(td, 0.11, -0.35 + (i % 3) * 0.35, (dt, u) => {
      const pitch = f0 + 480 * u * u;
      return Math.sin(2 * Math.PI * pitch * dt) * Math.exp(-dt * 34) * 0.095;
    });
  });

  // Shot 4B Oil buoyancy bubbles rising (17.8 - 20.9s)
  for (let i = 0; i < 10; i++) {
    const tb = 17.85 + i * 0.30;
    const f0 = 360 + ((i * 97) % 280);
    addPan(tb, 0.14, -0.45 + ((i * 31) % 90) / 100, (dt, u) => Math.sin(2 * Math.PI * (f0 + 380 * u) * dt) * Math.sin(Math.PI * u) * Math.exp(-dt * 14) * 0.08);
  }

  // Pre-Impact Tension Riser leading STRAIGHT into 95 ms Vacuum Beat (19.60 -> 21.39s)!
  {
    const f = makeFilter();
    addPan(19.60, 1.79, 0.0, (dt, u) => {
      const r = Math.pow(u, 1.9);
      const tone = Math.sin(2 * Math.PI * (160 + 660 * r) * dt) * 0.11;
      const air = f.lp(rand(), 0.15 + 0.42 * u) * 0.24;
      const cut = u > 0.94 ? (1 - u) / 0.06 : 1;
      return (tone + air) * r * cut;
    });
  }

  // HERO 3-LAYER IMPACT right after 95 ms Vacuum Beat (21.500s — tire hydro-oil slap + screech + sub thump!)
  {
    const f1 = makeFilter();
    const f2 = makeFilter();
    addPan(CFG.impacts.heroImpact, 0.95, 0.05, (dt, u) => {
      // Layer 1: Razor wet slap transient (2-8 kHz)
      const slap = f1.hp(rand(), 0.62) * Math.exp(-dt * 85) * 0.85;
      // Layer 2: Hydro-oil rubber skid screech + watery soap shear froth
      const screech =
        (Math.sin(2 * Math.PI * (1420 - 520 * Math.pow(u, 0.55)) * dt) * 0.16 +
         Math.sin(2 * Math.PI * (2190 - 780 * Math.pow(u, 0.6)) * dt) * 0.09) *
        Math.exp(-dt * 4.8) * (dt < 0.04 ? dt / 0.04 : 1);
      const froth = f2.lp(f2.hp(rand(), 0.52), 0.36) * Math.exp(-dt * 5.2) * 0.34;
      // Layer 3: Chest-hitting Sub-Bass Weight (88 -> 42 Hz!)
      const sub = Math.sin(2 * Math.PI * (42 + 48 * Math.exp(-dt * 16)) * dt) * Math.exp(-dt * 6.5) * 0.82;
      return (slap + screech + froth + sub) * 1.18;
    });
  }

  // Shot 6 Editorial /graph plunge slide tone (25.00 -> 26.20s) + low lock + recovery chime (26.4 -> 27.1s)
  {
    addPan(25.00, 1.18, 0.0, (dt, u) => {
      const f = lerp(660, 165, Math.pow(u, 0.8));
      return Math.sin(2 * Math.PI * f * dt) * Math.sin(Math.PI * u) * 0.11;
    });
    // Low warning thud at 0.20 minimum (26.15s)
    addPan(26.15, 0.35, 0.0, (dt) => (Math.sin(2 * Math.PI * 110 * dt) * 0.28 + Math.sin(2 * Math.PI * 220 * dt) * 0.12) * Math.exp(-dt * 12));
    // Gentle recovery cyan chord (26.75s)
    addPan(26.75, 0.55, 0.0, (dt) => (Math.sin(2 * Math.PI * 392 * dt) * 0.09 + Math.sin(2 * Math.PI * 523.25 * dt) * 0.09 + Math.sin(2 * Math.PI * 659.25 * dt) * 0.07) * Math.exp(-dt * 5.2));
  }

  // Shot 7 Dual Debate CTA pops ("menepi dulu" 29.98s, "lanjut pelan?" 31.10s)
  [29.98, 31.10].forEach((tc, i) => {
    const f = makeFilter();
    const pan = i === 0 ? -0.32 : 0.32;
    const p = i === 0 ? 1.0 : 1.18;
    addPan(tc, 0.16, pan, (dt) => f.hp(rand(), 0.72) * Math.exp(-dt * 140) * 0.12 + Math.sin(2 * Math.PI * (380 * p + 220 * Math.exp(-dt * 34)) * dt) * Math.exp(-dt * 24) * 0.18);
  });

  // --- 1B. REAL Public Domain Foley WAV Layers (drizzle, heavy rain, motorbike engine, wet splash!) ---
  const foley = loadRealFoley();
  if (foley.drizzle && foley.heavy) {
    for (let i = 0; i < TOTAL; i++) {
      const t = i / SR;
      let dGain = 0, hGain = 0;
      if (t < 2.04) dGain = 0.22;
      else if (t < 3.45) { dGain = 0.14; hGain = 0.42; } // REAL heavy rain downpour!
      else if (t < 8.28) dGain = 0.24;
      else if (t >= 12.42 && t < 21.40) dGain = 0.15;
      else if (t >= 27.58) dGain = 0.22;
      if (dGain > 0) {
        const di = i % foley.drizzle.frames;
        mix(i, foley.drizzle.L[di] * dGain, foley.drizzle.R[di] * dGain);
      }
      if (hGain > 0) {
        const hi = i % foley.heavy.frames;
        mix(i, foley.heavy.L[hi] * hGain, foley.heavy.R[hi] * hGain);
      }
    }
  }
  if (foley.engine) {
    for (let i = 0; i < TOTAL; i++) {
      const t = i / SR;
      let eGain = 0;
      if (t < 2.04) eGain = 0.16;
      else if (t < 3.45) eGain = 0.22;
      else if (t < 8.28) eGain = 0.15;
      else if (t >= 27.58) eGain = 0.10;
      if (eGain > 0) {
        // Gentle cross-edge fade so engine blends seamlessly across cuts
        const fi = clamp(t / 0.10, 0, 1);
        const ei = i % foley.engine.frames;
        mix(i, foley.engine.L[ei] * eGain * fi, foley.engine.R[ei] * eGain * fi);
      }
    }
  }
  if (foley.splash) {
    // Layer real splash WAV into Shot 1B heavy rain burst & Shot 5 Hero Impact!
    const stampSplash = (t0, gain, speed = 1.0) => {
      const i0 = Math.floor(t0 * SR);
      const len = Math.floor(foley.splash.frames / speed);
      for (let k = 0; k < len; k++) {
        const idx = Math.min(foley.splash.frames - 1, Math.floor(k * speed));
        mix(i0 + k, foley.splash.L[idx] * gain, foley.splash.R[idx] * gain);
      }
    };
    stampSplash(2.04, 0.34, 0.92);
    stampSplash(CFG.impacts.heroImpact, 0.62, 1.08);
  }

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

  // Sidechain-ducked bed so VO sits crisply +6 to +9 dB above music while preserving Vacuum Beat & Hero Impact!
  // Gentle VO presence EQ (+2.2 dB @ 3.2 kHz, highpass 85 Hz) sharpens Indonesian consonants ('gerimis', 'cengkeram').
  const fc =
    `[0:a]volume=0.45[bed];` +
    `[1:a]aresample=${SR},highpass=f=85,equalizer=f=3200:t=q:w=1.4:g=2.2,pan=stereo|c0=c0|c1=c0,volume=1.18,asplit=2[vo_sc][vo_mix];` +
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
