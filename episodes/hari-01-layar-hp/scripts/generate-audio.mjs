// Procedural cinema-grade 48 kHz stereo music + 3-layer foley generator (NO VO!)
// Config-driven from config/config.json. Leaves clean midrange headroom for future VO merge.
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

let seed = 0x52a81f0d;
function rand() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return (seed / 4294967296) * 2 - 1;
}

function makeFilter() {
  let lp = 0;
  let hp = 0;
  let prev = 0;
  let lp2 = 0;
  return {
    lp(x, a) {
      lp += a * (x - lp);
      return lp;
    },
    lp2(x, a) {
      lp += a * (x - lp);
      lp2 += a * (lp - lp2);
      return lp2;
    },
    hp(x, a) {
      hp = a * (hp + x - prev);
      prev = x;
      return hp;
    },
  };
}

function vacuumEnv(t) {
  let mult = 1.0;
  for (const v of CFG.audio.vacuums) {
    if (t >= v.start && t <= v.end) {
      const fadeIn = clamp((t - v.start) / 0.018, 0, 1);
      const fadeOut = clamp((v.end - t) / 0.008, 0, 1);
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
    const l = Math.tanh(left[i] * 0.92);
    const r = Math.tanh(right[i] * 0.92);
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(l * 32767))), off);
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(r * 32767))), off + 2);
    off += 4;
  }
  fs.writeFileSync(outPath, buf);
}

// Two-pass FFmpeg loudnorm so loudness lands cleanly near -14 LUFS & TP <= -1.5 dBTP!
function normalizeStem(rawPath, finalPath, targetI = -14.0, targetTP = -1.5) {
  const p1 = spawnSync(
    'ffmpeg',
    [
      '-y', '-i', rawPath,
      '-af', `loudnorm=I=${targetI}:TP=${targetTP}:LRA=11:print_format=json`,
      '-f', 'null', '-',
    ],
    { encoding: 'utf8' }
  );
  if (p1.status !== 0) {
    throw new Error('loudnorm pass 1 failed: ' + p1.stderr);
  }
  const m = p1.stderr.match(/\{[\s\S]*?\}/g);
  if (!m) {
    fs.copyFileSync(rawPath, finalPath);
    return null;
  }
  const j = JSON.parse(m[m.length - 1]);
  const filter =
    `highpass=f=28,` +
    `equalizer=f=2100:t=q:w=1.2:g=-2.5,` + // subtle VO vocal pocket headroom for later!
    `loudnorm=I=${targetI}:TP=-2.8:LRA=11:` +
    `measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true,` +
    `alimiter=limit=0.72:attack=2:release=40:level=false`;

  const p2 = spawnSync(
    'ffmpeg',
    ['-y', '-v', 'error', '-i', rawPath, '-af', filter, '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', finalPath],
    { encoding: 'utf8' }
  );
  if (p2.status !== 0) {
    throw new Error('loudnorm pass 2 failed: ' + p2.stderr);
  }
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

  // --- 1. Modern Science/Tech Tension Music Arc (warm sub + clean pluck + tight offbeat hats) ---
  const bpm = CFG.audio.bpm || 124;
  const subStep = 60 / bpm / 2; // crisp 8th-note pulse
  const notesA = [146.83, 174.61, 220.0, 196.0, 146.83, 261.63, 220.0, 174.61]; // Dm tech arpeggio
  const notesB = [130.81, 164.81, 196.0, 220.0, 130.81, 246.94, 196.0, 164.81]; // C tension shift
  const bedFlt = makeFilter();
  const bassFlt = makeFilter();

  for (let i = 0; i < TOTAL; i++) {
    const t = i / SR;
    const fadeIn = clamp(t / 0.14, 0, 1);
    const fadeOut = t > DURATION - 0.28 ? clamp((DURATION - t) / 0.28, 0, 1) : 1;
    const vac = vacuumEnv(t);
    const env = fadeIn * fadeOut * vac;

    // Harmonic progression matching emotional arc
    const root =
      t < 4.18 ? 73.42 :   // D2 Hook
      t < 11.08 ? 65.41 :  // C2 Breakdown & Ion explanation
      t < 15.70 ? 58.27 :  // Bb1 Corner vulnerability & sand danger
      t < 19.80 ? 55.00 :  // A1 Shatter tension surge
      t < 23.65 ? 65.41 :  // C2 Speed graph escalation
      73.42;               // D2 Debate CTA lift

    const energy =
      t < 0.72 ? 0.85 :
      t < 4.18 ? 0.95 :
      t < 5.92 ? 0.78 :
      t < 11.08 ? 0.86 :
      t < 15.65 ? 1.02 :
      t < 17.35 ? 0.92 :
      t < 19.80 ? 1.12 :
      t < 23.65 ? 1.04 :
      0.88;

    // Smooth filtered warm bass pad
    const rawBass = Math.sin(2 * Math.PI * root * t) * 0.13 + Math.sin(2 * Math.PI * root * 2 * t) * 0.04;
    const bass = bassFlt.lp(rawBass, 0.08) * env * energy;

    // Crisp staccato tech pluck (warm, low midrange clutter for VO headroom!)
    const stepIdx = Math.floor(t / subStep);
    const stepPos = (t % subStep) / subStep;
    const scale = t >= 4.18 && t < 11.08 ? notesB : notesA;
    const fNote = scale[stepIdx % scale.length];
    const pluck = (Math.sin(2 * Math.PI * fNote * t) + 0.25 * Math.sin(2 * Math.PI * fNote * 2 * t)) * Math.exp(-stepPos * 10.5);

    // Muted sub-kick on quarter beats
    let kick = 0;
    if (stepIdx % 4 === 0) {
      const kd = stepPos * subStep;
      kick = Math.sin(2 * Math.PI * (86 * Math.exp(-kd * 22) + 40) * kd) * Math.exp(-kd * 18) * 0.14;
    }
    // Delicate offbeat tick
    const hat = stepIdx % 2 === 1 ? bedFlt.hp(rand(), 0.78) * Math.exp(-stepPos * 28) * 0.018 : 0;

    // Gentle high crystalline pad shimmer during graph & CTA
    const pad = (t >= 19.80 || (t >= 4.18 && t < 5.92))
      ? Math.sin(2 * Math.PI * root * 4 * t) * 0.022 + Math.sin(2 * Math.PI * root * 6 * t) * 0.012
      : 0;

    const pVal = pluck * 0.055 * energy * env;
    mix(i, bass + pVal + kick * energy * env + hat * env + pad * env, bass + pVal * 0.92 + kick * energy * env + hat * 0.85 * env + pad * 0.9 * env);
  }

  // --- 2. Cinema 3-Layer Foley SFX ---
  // Hook slow-mo descent air bed leading into Vacuum 1 (0.63-0.72)
  {
    const f = makeFilter();
    addPan(0.0, 0.62, 0.05, (dt, u) => {
      const air = f.lp(rand(), 0.14 + 0.26 * u) * 0.22;
      const hum = Math.sin(2 * Math.PI * (150 + 260 * u * u) * dt) * 0.06;
      return (air + hum) * Math.pow(u, 0.75) * (u > 0.92 ? (1 - u) / 0.08 : 1);
    });
  }

  // Reusable 3-layer Ceramic Snap + Glass Shatter Sweep + Sub Thump
  const addCeramicGlassHit = (tHit, intensity = 1.0, sweepLen = 0.72) => {
    const f = makeFilter();
    // Layer 1: Razor high-freq ceramic corner snap (2-8 kHz)
    // Layer 2: Inharmonic glass/ceramic ring & shatter crackle modes
    // Layer 3: Visceral sub-bass chest thump (48-90 Hz)
    addPan(tHit, sweepLen, 0.08, (dt) => {
      const snap = f.hp(rand(), 0.66) * Math.exp(-dt * 120) * 0.75;
      const crackle = f.hp(rand(), 0.74) * Math.exp(-dt * 14) * (0.28 + 0.22 * Math.sin(dt * 90));
      const glassModes =
        Math.sin(2 * Math.PI * 1940 * dt) * Math.exp(-dt * 14) * 0.14 +
        Math.sin(2 * Math.PI * 3180 * dt) * Math.exp(-dt * 18) * 0.11 +
        Math.sin(2 * Math.PI * 4620 * dt) * Math.exp(-dt * 24) * 0.08 +
        Math.sin(2 * Math.PI * 1120 * dt) * Math.exp(-dt * 20) * 0.12;
      const ceramic = Math.sin(2 * Math.PI * 760 * dt) * Math.exp(-dt * 32) * 0.22;
      const sub = Math.sin(2 * Math.PI * (44 + 54 * Math.exp(-dt * 18)) * dt) * Math.exp(-dt * 8.5) * 0.65;
      return (snap + crackle + glassModes + ceramic + sub) * intensity;
    });
  };

  // HOOK CORNER IMPACT right after 90 ms Vacuum 1 (0.72 s)!
  addCeramicGlassHit(CFG.impacts.hookCornerHit, 0.96, 0.68);

  // Varied kinetic transitions (distinct textures & pitches — zero identical repeats >2x!)
  const addWhip = (t0, kind, pitch = 1.0, dir = 1) => {
    const f = makeFilter();
    if (kind === 'air') {
      addPan(t0, 0.16, dir * 0.25, (dt, u) => (f.lp(rand(), 0.18 + 0.34 * u) * 0.36 + Math.sin(2 * Math.PI * (220 + 480 * u) * pitch * dt) * 0.10) * Math.sin(Math.PI * u));
    } else if (kind === 'cloth') {
      addPan(t0, 0.15, -dir * 0.2, (dt, u) => f.lp2(rand(), 0.12 + 0.16 * u) * 0.44 * Math.sin(Math.PI * u));
    } else {
      addPan(t0, 0.19, dir * 0.15, (dt, u) => (Math.sin(2 * Math.PI * (96 - 48 * u) * pitch * dt) * Math.exp(-dt * 12) * 0.28 + f.lp(rand(), 0.11) * Math.sin(Math.PI * u) * 0.18));
    }
  };
  addWhip(1.02, 'air', 1.05, 1);
  addWhip(2.42, 'sub', 0.92, -1);
  addWhip(4.12, 'cloth', 1.0, 1);
  addWhip(5.86, 'air', 1.24, -1);
  addWhip(11.02, 'sub', 1.12, 1);
  addWhip(13.42, 'cloth', 0.88, -1);
  addWhip(19.74, 'air', 0.85, 1);
  addWhip(23.59, 'sub', 1.02, -1);

  // Shot 2: Hammer strike on flat center glass (1.48 s) — solid heavy DUNK, NO shatter!
  {
    const f = makeFilter();
    addPan(CFG.impacts.hammerStrike, 0.36, 0.0, (dt) => {
      const transient = f.hp(rand(), 0.46) * Math.exp(-dt * 120) * 0.46;
      const body = (Math.sin(2 * Math.PI * 240 * dt) * 0.30 + Math.sin(2 * Math.PI * 520 * dt) * 0.16 + Math.sin(2 * Math.PI * 1080 * dt) * 0.08) * Math.exp(-dt * 26);
      const sub = Math.sin(2 * Math.PI * (96 - 38 * Math.min(1, dt * 16)) * dt) * Math.exp(-dt * 16) * 0.56;
      return transient + body + sub;
    });
  }

  // Shot 3: Knee-height drop air whistle + second ceramic corner impact (3.92 s)
  {
    const f = makeFilter();
    addPan(2.58, 1.30, 0.08, (dt, u) => (f.lp(rand(), 0.12 + 0.30 * u) * 0.24 + Math.sin(2 * Math.PI * (420 - 210 * u) * dt) * 0.04) * Math.sin(Math.PI * u));
  }
  addCeramicGlassHit(CFG.impacts.kneeDropHit, 0.84, 0.52);

  // Shot 4: Breakdown 6 precision mechanical layer slides
  for (let k = 0; k < 5; k++) {
    const f = makeFilter();
    const tk = 4.26 + k * 0.16;
    addPan(tk, 0.18, -0.25 + k * 0.12, (dt, u) => {
      const tick = f.hp(rand(), 0.72) * Math.exp(-dt * 140) * 0.16;
      const servo = Math.sin(2 * Math.PI * (340 + k * 65 + 90 * u) * dt) * Math.sin(Math.PI * u) * 0.08;
      return tick + servo;
    });
  }

  // Shot 5A: Diegetic Laser Slice Sweep (6.00 - 7.20 s)
  {
    const f = makeFilter();
    addPan(6.00, 1.20, 0.0, (dt, u) => {
      const hum = Math.sin(2 * Math.PI * (240 + 440 * u) * dt) * 0.09 + Math.sin(2 * Math.PI * (720 + 620 * u) * dt) * 0.04;
      const air = f.hp(rand(), 0.65) * 0.08;
      return (hum + air) * Math.sin(Math.PI * u);
    });
  }

  // Shot 5B: Blunt Flat Indenter Cushion Thump (9.15 s)
  {
    const f = makeFilter();
    addPan(CFG.impacts.indenterStrike, 0.30, 0.0, (dt) => {
      const low = Math.sin(2 * Math.PI * (128 * Math.exp(-dt * 14) + 52) * dt) * Math.exp(-dt * 15) * 0.42;
      const thud = f.lp(rand(), 0.16) * Math.exp(-dt * 42) * 0.25;
      return low + thud;
    });
  }

  // Shot 6A: Subtle vulnerability pulse ticks on SUDUT TIPISNYA
  [12.30, 12.75, 13.15].forEach((tp) => {
    addPan(tp, 0.14, 0.1, (dt) => Math.sin(2 * Math.PI * 660 * dt) * Math.exp(-dt * 28) * 0.12 + Math.sin(2 * Math.PI * 110 * dt) * Math.exp(-dt * 24) * 0.12);
  });

  // Shot 6B: Rising micro-tension riser straight into 90 ms Vacuum 2 (15.61 - 15.70 s)!
  {
    const f = makeFilter();
    addPan(13.65, 1.94, 0.0, (dt, u) => {
      const r = Math.pow(u, 1.85);
      const tone = Math.sin(2 * Math.PI * (190 + 780 * r) * dt) * 0.12;
      const air = f.lp(rand(), 0.15 + 0.45 * u) * 0.26;
      const cut = u > 0.94 ? (1 - u) / 0.06 : 1;
      return (tone + air) * r * cut;
    });
  }

  // [JEDA SFX 0.45s: 15.65 - 16.10s] -> HERO BREACH MICRO-CLICK + MASSIVE GLASS SHATTER WEB (15.70 s)!
  addCeramicGlassHit(CFG.impacts.breachImpact, 1.15, 0.95);
  // Cascading crystalline micro-fracture pops radiating from corner (60+ micro cracks!)
  for (let i = 0; i < 62; i++) {
    const tCrack = CFG.impacts.breachImpact + 0.02 + Math.pow(i / 62, 1.35) * 1.95;
    const freq = 2100 + ((i * 1973) % 6400);
    const amp = 0.045 + 0.065 * (1 - i / 62);
    const pan = -0.55 + ((i * 37) % 100) / 90;
    const f = makeFilter();
    addPan(tCrack, 0.065, pan, (dt) => (f.hp(rand(), 0.78) * 0.6 + Math.sin(2 * Math.PI * freq * dt) * 0.5) * Math.exp(-dt * 72) * amp);
  }

  // Shot 8A: Delicate bouncing glass shard tinkles on glazed ceramic tile (17.55 - 19.65 s)
  for (let i = 0; i < 16; i++) {
    const ts = 17.55 + i * 0.12 + ((i * 19) % 7) * 0.015;
    const freq = 3400 + ((i * 1337) % 4200);
    const pan = -0.65 + (i / 16) * 1.3;
    addPan(ts, 0.09, pan, (dt) => (Math.sin(2 * Math.PI * freq * dt) + 0.4 * Math.sin(2 * Math.PI * freq * 1.54 * dt)) * Math.exp(-dt * 48) * 0.075);
  }

  // Shot 8B: /graph acceleration ticks + Lock Chord at 1.500 M/DTK (22.90 s)
  for (let i = 0; i < 22; i++) {
    const u = i / 21;
    const tk = 20.05 + u * 2.80;
    const fTick = 420 + u * 860;
    addPan(tk, 0.06, 0.0, (dt) => Math.sin(2 * Math.PI * fTick * dt) * Math.exp(-dt * 65) * 0.065);
  }
  addPan(CFG.impacts.graphLand, 0.65, 0.0, (dt) => {
    const chord =
      Math.sin(2 * Math.PI * 523.25 * dt) * 0.16 +
      Math.sin(2 * Math.PI * 659.25 * dt) * 0.12 +
      Math.sin(2 * Math.PI * 783.99 * dt) * 0.12 +
      Math.sin(2 * Math.PI * 1046.5 * dt) * 0.08;
    const sub = Math.sin(2 * Math.PI * 65.41 * dt) * Math.exp(-dt * 7) * 0.28;
    return chord * Math.exp(-dt * 4.5) + sub;
  });

  // Shot 9: CTA dual pops
  [23.75, 25.05, 25.75].forEach((tc, idx) => {
    const f = makeFilter();
    const pan = idx === 1 ? -0.35 : idx === 2 ? 0.35 : 0.0;
    const pitch = idx === 0 ? 1.0 : idx === 1 ? 1.12 : 1.25;
    addPan(tc, 0.16, pan, (dt) => (f.hp(rand(), 0.72) * Math.exp(-dt * 150) * 0.14 + Math.sin(2 * Math.PI * (380 * pitch + 240 * Math.exp(-dt * 36)) * dt) * Math.exp(-dt * 24) * 0.18));
  });

  const tmpRaw = path.join(EPISODE_ROOT, '.tmp-stem-raw.wav');
  writeWavStereo(tmpRaw, left, right);
  const stats = normalizeStem(tmpRaw, outPath, CFG.audio.targetLufs, CFG.audio.truePeakDb);
  fs.rmSync(tmpRaw, { force: true });

  return { outPath, duration: DURATION, sampleRate: SR, bytes: fs.statSync(outPath).size, pass1: stats };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const info = generateAudioStem();
  console.log(`Generated ${info.outPath} (${info.duration}s, ${info.sampleRate} Hz, ${(info.bytes / 1024 / 1024).toFixed(2)} MB)`);
  if (info.pass1) {
    console.log(`  raw pass1: I=${info.pass1.input_i} LUFS, TP=${info.pass1.input_tp} dBTP -> normalized to ${CFG.audio.targetLufs} LUFS / TP <= ${CFG.audio.truePeakDb} dBTP (+limiter)`);
  }
}
