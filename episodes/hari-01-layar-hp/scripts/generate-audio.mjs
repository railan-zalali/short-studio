// Cinema-grade 48 kHz stereo audio builder for Hari 01 Pass-2 + VO (config-driven).
// Outputs:
//   stem-musik-sfx.wav        (pure music + 3-layer foley SFX, normalized -14 LUFS, NO VO)
//   audio/stem-musik.wav      (pure music bed with 90ms vacuum drops)
//   audio/stem-sfx.wav        (pure 3-layer foley SFX)
//   audio/stem-musik-ducked.wav (ducked music calibrated so VO leads by +7.5 dB)
//   audio/mix-final.wav       (VO 1.00x + ducked music + crisp SFX, 2-pass loudnorm -14 LUFS, TP <= -2.0 dBTP)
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
const AUDIO_DIR = path.join(EPISODE_ROOT, 'audio');
const VO_PATH = path.join(AUDIO_DIR, 'vo_timed.wav');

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
      const fadeIn = clamp((t - v.start) / 0.016, 0, 1);
      const fadeOut = clamp((v.end - t) / 0.008, 0, 1);
      mult = Math.min(mult, 1.0 - v.depth * Math.min(fadeIn, fadeOut));
    }
  }
  return mult;
}

function readWavMono(wavPath) {
  const raw = fs.readFileSync(wavPath);
  let pos = 12;
  let fmt = null;
  let dataStart = 0;
  let dataLen = 0;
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
    throw new Error(`Unsupported WAV format in ${wavPath}`);
  }
  const nFrames = Math.floor(dataLen / (fmt.channels * 2));
  const out = new Float32Array(nFrames);
  let off = dataStart;
  for (let i = 0; i < nFrames; i++) {
    let sum = 0;
    for (let ch = 0; ch < fmt.channels; ch++) {
      sum += raw.readInt16LE(off) / 32768;
      off += 2;
    }
    out[i] = sum / fmt.channels;
  }
  return { data: out, sampleRate: fmt.sampleRate };
}

function writeWavStereo(outPath, left, right, softSat = true) {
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
    const l = softSat ? Math.tanh(left[i] * 0.92) : clamp(left[i], -0.99, 0.99);
    const r = softSat ? Math.tanh(right[i] * 0.92) : clamp(right[i], -0.99, 0.99);
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(l * 32767))), off);
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(r * 32767))), off + 2);
    off += 4;
  }
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, buf);
}

function windowRmsDb(left, right, t0, t1) {
  const i0 = Math.max(0, Math.floor(t0 * SR));
  const i1 = Math.min(left.length, Math.floor(t1 * SR));
  if (i1 <= i0) return -120;
  let sum = 0;
  for (let i = i0; i < i1; i++) {
    const m = 0.5 * (left[i] + right[i]);
    sum += m * m;
  }
  const rms = Math.sqrt(sum / (i1 - i0));
  return 20 * Math.log10(Math.max(rms, 1e-7));
}

function activeSpeechRmsDb(vo, aL, aR, maskThresh = 0.015) {
  let voSum = 0;
  let bedSum = 0;
  let count = 0;
  // 20ms hop energy mask
  const hop = Math.floor(SR * 0.02);
  for (let i = 0; i + hop <= vo.length; i += hop) {
    let e = 0;
    for (let k = 0; k < hop; k++) e += vo[i + k] * vo[i + k];
    const r = Math.sqrt(e / hop);
    if (r > maskThresh) {
      voSum += e;
      for (let k = 0; k < hop; k++) {
        const m = 0.5 * (aL[i + k] + aR[i + k]);
        bedSum += m * m;
      }
      count += hop;
    }
  }
  const voDb = 20 * Math.log10(Math.max(Math.sqrt(voSum / Math.max(1, count)), 1e-7));
  const bedDb = 20 * Math.log10(Math.max(Math.sqrt(bedSum / Math.max(1, count)), 1e-7));
  return { voDb, bedDb, snrDb: voDb - bedDb };
}

function normalizeTwoPass(rawPath, finalPath, targetI = -14.0, targetTP = -2.2, eqPocket = false) {
  const preAf = eqPocket ? 'highpass=f=28,equalizer=f=2100:t=q:w=1.2:g=-2.5,' : 'highpass=f=32,';
  const p1 = spawnSync(
    'ffmpeg',
    ['-y', '-i', rawPath, '-af', `${preAf}loudnorm=I=${targetI}:TP=${targetTP}:LRA=11:print_format=json`, '-f', 'null', '-'],
    { encoding: 'utf8' }
  );
  if (p1.status !== 0) throw new Error('loudnorm pass 1 failed: ' + p1.stderr);
  const m = p1.stderr.match(/\{[\s\S]*?\}/g);
  if (!m) {
    fs.copyFileSync(rawPath, finalPath);
    return null;
  }
  const j = JSON.parse(m[m.length - 1]);
  const filter =
    `${preAf}` +
    `loudnorm=I=${targetI}:TP=${targetTP}:LRA=11:` +
    `measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true,` +
    `alimiter=limit=0.76:attack=2:release=40:level=false`;
  const p2 = spawnSync(
    'ffmpeg',
    ['-y', '-v', 'error', '-i', rawPath, '-af', filter, '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', finalPath],
    { encoding: 'utf8' }
  );
  if (p2.status !== 0) throw new Error('loudnorm pass 2 failed: ' + p2.stderr);
  return j;
}

export function generateAudioBundle() {
  fs.mkdirSync(AUDIO_DIR, { recursive: true });
  const musL = new Float32Array(TOTAL);
  const musR = new Float32Array(TOTAL);
  const sfxL = new Float32Array(TOTAL);
  const sfxR = new Float32Array(TOTAL);

  const mixTo = (L, R, i, l, r) => {
    if (i >= 0 && i < TOTAL) {
      L[i] += l;
      R[i] += r;
    }
  };
  const addPan = (L, R, t0, dur, pan, fn) => {
    const i0 = Math.max(0, Math.floor(t0 * SR));
    const i1 = Math.min(TOTAL, Math.floor((t0 + dur) * SR));
    const p = clamp(pan, -1, 1);
    const gl = Math.cos(((p + 1) * Math.PI) / 4);
    const gr = Math.sin(((p + 1) * Math.PI) / 4);
    for (let i = i0; i < i1; i++) {
      const dt = (i - i0) / SR;
      const v = fn(dt, dt / dur);
      mixTo(L, R, i, v * gl, v * gr);
    }
  };

  // --- 1. Science/Tech Tension Music Arc synced to retimed 27.80s shots ---
  const bpm = CFG.audio.bpm || 124;
  const subStep = 60 / bpm / 2;
  const notesA = [146.83, 174.61, 220.0, 196.0, 146.83, 261.63, 220.0, 174.61]; // Dm
  const notesB = [130.81, 164.81, 196.0, 220.0, 130.81, 246.94, 196.0, 164.81]; // C
  const bedFlt = makeFilter();
  const bassFlt = makeFilter();

  for (let i = 0; i < TOTAL; i++) {
    const t = i / SR;
    const fadeIn = clamp(t / 0.12, 0, 1);
    const fadeOut = t > DURATION - 0.28 ? clamp((DURATION - t) / 0.28, 0, 1) : 1;
    const vac = vacuumEnv(t);
    const env = fadeIn * fadeOut * vac;

    const root =
      t < 4.02 ? 73.42 :   // D2 Hook
      t < 11.48 ? 65.41 :  // C2 Breakdown & Ion explanation
      t < 16.47 ? 58.27 :  // Bb1 Corner vulnerability & sand danger
      t < 21.02 ? 55.00 :  // A1 Shatter tension surge
      t < 24.22 ? 65.41 :  // C2 Speed graph escalation
      73.42;               // D2 Debate CTA lift

    const energy =
      t < 0.58 ? 0.85 :
      t < 4.02 ? 0.96 :
      t < 6.08 ? 0.80 :
      t < 11.48 ? 0.86 :
      t < 16.38 ? 1.04 :
      t < 18.22 ? 0.94 :
      t < 21.02 ? 1.12 :
      t < 24.22 ? 1.05 :
      0.88;

    const rawBass = Math.sin(2 * Math.PI * root * t) * 0.13 + Math.sin(2 * Math.PI * root * 2 * t) * 0.04;
    const bass = bassFlt.lp(rawBass, 0.08) * env * energy;

    const stepIdx = Math.floor(t / subStep);
    const stepPos = (t % subStep) / subStep;
    const scale = t >= 4.02 && t < 11.48 ? notesB : notesA;
    const fNote = scale[stepIdx % scale.length];
    const pluck = (Math.sin(2 * Math.PI * fNote * t) + 0.25 * Math.sin(2 * Math.PI * fNote * 2 * t)) * Math.exp(-stepPos * 10.5);

    let kick = 0;
    if (stepIdx % 4 === 0) {
      const kd = stepPos * subStep;
      kick = Math.sin(2 * Math.PI * (86 * Math.exp(-kd * 22) + 40) * kd) * Math.exp(-kd * 18) * 0.14;
    }
    const hat = stepIdx % 2 === 1 ? bedFlt.hp(rand(), 0.78) * Math.exp(-stepPos * 28) * 0.018 : 0;

    const pad = (t >= 21.02 || (t >= 4.02 && t < 6.08))
      ? Math.sin(2 * Math.PI * root * 4 * t) * 0.022 + Math.sin(2 * Math.PI * root * 6 * t) * 0.012
      : 0;

    const pVal = pluck * 0.055 * energy * env;
    mixTo(
      musL, musR, i,
      bass + pVal + kick * energy * env + hat * env + pad * env,
      bass + pVal * 0.92 + kick * energy * env + hat * 0.85 * env + pad * 0.9 * env
    );
  }

  // --- 2. Cinema 3-Layer Foley SFX synced to exact retimed impacts ---
  // Hook slow-mo descent air bed leading straight into Vacuum 1 (0.49-0.58s)
  {
    const f = makeFilter();
    addPan(sfxL, sfxR, 0.0, 0.48, 0.05, (dt, u) => {
      const air = f.lp(rand(), 0.14 + 0.26 * u) * 0.22;
      const hum = Math.sin(2 * Math.PI * (150 + 260 * u * u) * dt) * 0.06;
      return (air + hum) * Math.pow(u, 0.72) * (u > 0.92 ? (1 - u) / 0.08 : 1);
    });
  }

  const addCeramicGlassHit = (tHit, intensity = 1.0, sweepLen = 0.72) => {
    const f = makeFilter();
    addPan(sfxL, sfxR, tHit, sweepLen, 0.08, (dt) => {
      // Layer 1: Razor high-freq ceramic corner snap (2-8 kHz)
      const snap = f.hp(rand(), 0.66) * Math.exp(-dt * 120) * 0.78;
      // Layer 2: Inharmonic glass/ceramic ring & multi-mode shatter crackle
      const crackle = f.hp(rand(), 0.75) * Math.exp(-dt * 13) * (0.30 + 0.24 * Math.sin(dt * 95));
      const glassModes =
        Math.sin(2 * Math.PI * 1940 * dt) * Math.exp(-dt * 14) * 0.14 +
        Math.sin(2 * Math.PI * 3180 * dt) * Math.exp(-dt * 18) * 0.12 +
        Math.sin(2 * Math.PI * 4620 * dt) * Math.exp(-dt * 24) * 0.09 +
        Math.sin(2 * Math.PI * 1120 * dt) * Math.exp(-dt * 20) * 0.12;
      const ceramic = Math.sin(2 * Math.PI * 760 * dt) * Math.exp(-dt * 32) * 0.23;
      // Layer 3: Visceral sub-bass chest thump (44-98 Hz)
      const sub = Math.sin(2 * Math.PI * (44 + 54 * Math.exp(-dt * 18)) * dt) * Math.exp(-dt * 8.5) * 0.68;
      return (snap + crackle + glassModes + ceramic + sub) * intensity;
    });
  };

  // HOOK CORNER IMPACT right after 90 ms Vacuum 1 (0.58 s)!
  addCeramicGlassHit(CFG.impacts.hookCornerHit, 0.94, 0.56);

  // Varied kinetic transitions (distinct textures & pitches — zero >2x identical repeats!)
  const addWhip = (t0, kind, pitch = 1.0, dir = 1) => {
    const f = makeFilter();
    if (kind === 'air') {
      addPan(sfxL, sfxR, t0, 0.16, dir * 0.25, (dt, u) => (f.lp(rand(), 0.18 + 0.34 * u) * 0.34 + Math.sin(2 * Math.PI * (220 + 480 * u) * pitch * dt) * 0.09) * Math.sin(Math.PI * u));
    } else if (kind === 'cloth') {
      addPan(sfxL, sfxR, t0, 0.15, -dir * 0.2, (dt, u) => f.lp2(rand(), 0.12 + 0.16 * u) * 0.40 * Math.sin(Math.PI * u));
    } else {
      addPan(sfxL, sfxR, t0, 0.18, dir * 0.15, (dt, u) => (Math.sin(2 * Math.PI * (96 - 48 * u) * pitch * dt) * Math.exp(-dt * 12) * 0.26 + f.lp(rand(), 0.11) * Math.sin(Math.PI * u) * 0.16));
    }
  };
  addWhip(0.74, 'air', 1.05, 1);
  addWhip(1.98, 'sub', 0.92, -1);
  addWhip(3.96, 'cloth', 1.0, 1);
  addWhip(6.02, 'air', 1.24, -1);
  addWhip(11.42, 'sub', 1.12, 1);
  addWhip(14.62, 'cloth', 0.88, -1);
  addWhip(20.96, 'air', 0.85, 1);
  addWhip(24.16, 'sub', 1.02, -1);

  // Shot 2: Hammer strike on flat center glass (1.12 s — dead on "palu"!)
  {
    const f = makeFilter();
    addPan(sfxL, sfxR, CFG.impacts.hammerStrike, 0.36, 0.0, (dt) => {
      const transient = f.hp(rand(), 0.46) * Math.exp(-dt * 120) * 0.46;
      const body = (Math.sin(2 * Math.PI * 240 * dt) * 0.30 + Math.sin(2 * Math.PI * 520 * dt) * 0.16 + Math.sin(2 * Math.PI * 1080 * dt) * 0.08) * Math.exp(-dt * 26);
      const sub = Math.sin(2 * Math.PI * (96 - 38 * Math.min(1, dt * 16)) * dt) * Math.exp(-dt * 16) * 0.56;
      return transient + body + sub;
    });
  }

  // Shot 3: Knee-height drop air whistle + ceramic corner impact (3.36 s — on "lutut"!)
  {
    const f = makeFilter();
    addPan(sfxL, sfxR, 2.12, 1.20, 0.08, (dt, u) => (f.lp(rand(), 0.12 + 0.30 * u) * 0.22 + Math.sin(2 * Math.PI * (420 - 210 * u) * dt) * 0.04) * Math.sin(Math.PI * u));
  }
  addCeramicGlassHit(CFG.impacts.kneeDropHit, 0.84, 0.52);

  // Shot 4: Breakdown 6 precision mechanical layer slides
  for (let k = 0; k < 5; k++) {
    const f = makeFilter();
    const tk = 4.10 + k * 0.16;
    addPan(sfxL, sfxR, tk, 0.18, -0.25 + k * 0.12, (dt, u) => {
      const tick = f.hp(rand(), 0.72) * Math.exp(-dt * 140) * 0.14;
      const servo = Math.sin(2 * Math.PI * (340 + k * 65 + 90 * u) * dt) * Math.sin(Math.PI * u) * 0.07;
      return tick + servo;
    });
  }

  // Shot 5A: Diegetic Laser Slice Sweep (6.14 - 7.34 s)
  {
    const f = makeFilter();
    addPan(sfxL, sfxR, 6.14, 1.20, 0.0, (dt, u) => {
      const hum = Math.sin(2 * Math.PI * (240 + 440 * u) * dt) * 0.08 + Math.sin(2 * Math.PI * (720 + 620 * u) * dt) * 0.035;
      const air = f.hp(rand(), 0.65) * 0.065;
      return (hum + air) * Math.sin(Math.PI * u);
    });
  }

  // Shot 5B: Blunt Flat Indenter Cushion Thump (9.76 s — on "tahan gores"!)
  {
    const f = makeFilter();
    addPan(sfxL, sfxR, CFG.impacts.indenterStrike, 0.30, 0.0, (dt) => {
      const low = Math.sin(2 * Math.PI * (128 * Math.exp(-dt * 14) + 52) * dt) * Math.exp(-dt * 15) * 0.42;
      const thud = f.lp(rand(), 0.16) * Math.exp(-dt * 42) * 0.24;
      return low + thud;
    });
  }

  // Shot 6A: Subtle vulnerability pulse ticks on "sudut tipisnya"
  [13.56, 13.94, 14.32].forEach((tp) => {
    addPan(sfxL, sfxR, tp, 0.14, 0.1, (dt) => Math.sin(2 * Math.PI * 660 * dt) * Math.exp(-dt * 28) * 0.10 + Math.sin(2 * Math.PI * 110 * dt) * Math.exp(-dt * 24) * 0.10);
  });

  // Shot 6B: Rising micro-tension riser straight into 90 ms Vacuum 2 (16.38 - 16.47 s)!
  {
    const f = makeFilter();
    addPan(sfxL, sfxR, 14.82, 1.54, 0.0, (dt, u) => {
      const r = Math.pow(u, 1.85);
      const tone = Math.sin(2 * Math.PI * (190 + 780 * r) * dt) * 0.11;
      const air = f.lp(rand(), 0.15 + 0.45 * u) * 0.24;
      const cut = u > 0.94 ? (1 - u) / 0.06 : 1;
      return (tone + air) * r * cut;
    });
  }

  // [SFX POCKET 0.60s: 16.31 - 16.91s] -> 90ms Vacuum (16.38-16.47) -> HERO BREACH MICRO-SNAP + GLASS SHATTER!
  addCeramicGlassHit(CFG.impacts.breachImpact, 1.24, 0.88);
  // 72 cascading crystalline micro-fracture pops radiating from corner across 16.49 -> 18.60 s
  for (let i = 0; i < 72; i++) {
    const tCrack = CFG.impacts.breachImpact + 0.02 + Math.pow(i / 72, 1.32) * 2.05;
    const freq = 2100 + ((i * 1973) % 6400);
    const amp = 0.042 + 0.068 * (1 - i / 72);
    const pan = -0.55 + ((i * 37) % 100) / 90;
    const f = makeFilter();
    addPan(sfxL, sfxR, tCrack, 0.065, pan, (dt) => (f.hp(rand(), 0.78) * 0.6 + Math.sin(2 * Math.PI * freq * dt) * 0.5) * Math.exp(-dt * 72) * amp);
  }

  // Shot 8A: CoM bouncing glass shard tinkles on glazed ceramic tile (18.40 - 20.80 s)
  for (let i = 0; i < 18; i++) {
    const ts = 18.40 + i * 0.13 + ((i * 19) % 7) * 0.015;
    const freq = 3400 + ((i * 1337) % 4200);
    const pan = -0.65 + (i / 18) * 1.3;
    addPan(sfxL, sfxR, ts, 0.09, pan, (dt) => (Math.sin(2 * Math.PI * freq * dt) + 0.4 * Math.sin(2 * Math.PI * freq * 1.54 * dt)) * Math.exp(-dt * 48) * 0.068);
  }

  // Shot 8B: /graph acceleration ticks + Lock Chord at 1.500 M/DTK (23.38 s!)
  for (let i = 0; i < 20; i++) {
    const u = i / 19;
    const tk = 21.26 + u * 2.08;
    const fTick = 420 + u * 860;
    addPan(sfxL, sfxR, tk, 0.055, 0.0, (dt) => Math.sin(2 * Math.PI * fTick * dt) * Math.exp(-dt * 65) * 0.058);
  }
  addPan(sfxL, sfxR, CFG.impacts.graphLand, 0.62, 0.0, (dt) => {
    const chord =
      Math.sin(2 * Math.PI * 523.25 * dt) * 0.15 +
      Math.sin(2 * Math.PI * 659.25 * dt) * 0.11 +
      Math.sin(2 * Math.PI * 783.99 * dt) * 0.11 +
      Math.sin(2 * Math.PI * 1046.5 * dt) * 0.07;
    const sub = Math.sin(2 * Math.PI * 65.41 * dt) * Math.exp(-dt * 7) * 0.26;
    return chord * Math.exp(-dt * 4.5) + sub;
  });

  // Shot 9: CTA dual pops
  [24.47, 25.84, 26.68].forEach((tc, idx) => {
    const f = makeFilter();
    const pan = idx === 1 ? -0.35 : idx === 2 ? 0.35 : 0.0;
    const pitch = idx === 0 ? 1.0 : idx === 1 ? 1.12 : 1.25;
    addPan(sfxL, sfxR, tc, 0.16, pan, (dt) => (f.hp(rand(), 0.72) * Math.exp(-dt * 150) * 0.12 + Math.sin(2 * Math.PI * (380 * pitch + 240 * Math.exp(-dt * 36)) * dt) * Math.exp(-dt * 24) * 0.15));
  });

  // Save pure stems & combined pass-2 stem-musik-sfx.wav (normalized -14 LUFS)
  const combL = new Float32Array(TOTAL);
  const combR = new Float32Array(TOTAL);
  for (let i = 0; i < TOTAL; i++) {
    combL[i] = musL[i] + sfxL[i];
    combR[i] = musR[i] + sfxR[i];
  }
  const stemMusicPath = path.join(AUDIO_DIR, 'stem-musik.wav');
  const stemSfxPath = path.join(AUDIO_DIR, 'stem-sfx.wav');
  const stemCombRaw = path.join(AUDIO_DIR, '.tmp-stem-comb-raw.wav');
  const stemCombOut = path.join(EPISODE_ROOT, 'stem-musik-sfx.wav');

  writeWavStereo(stemMusicPath, musL, musR, true);
  writeWavStereo(stemSfxPath, sfxL, sfxR, true);
  writeWavStereo(stemCombRaw, combL, combR, true);
  normalizeTwoPass(stemCombRaw, stemCombOut, -14.0, -2.2, true);
  fs.rmSync(stemCombRaw, { force: true });

  // Measure vacuum drops cleanly inside stem-musik-sfx.wav
  console.log('=== VACUUM BEAT AUDIT (stem music+SFX raw) ===');
  for (const v of CFG.audio.vacuums) {
    const pre = windowRmsDb(combL, combR, Math.max(0, v.start - 0.14), v.start - 0.01);
    const vac = windowRmsDb(combL, combR, v.start + 0.015, v.end - 0.01);
    const hit = windowRmsDb(combL, combR, v.end, v.end + 0.12);
    console.log(`  ${v.id} (${v.start.toFixed(2)}-${v.end.toFixed(2)}s): pre=${pre.toFixed(1)} dB -> vac=${vac.toFixed(1)} dB (drop=${(vac - pre).toFixed(1)} dB) -> hit=${hit.toFixed(1)} dB (jump=+${(hit - vac).toFixed(1)} dB)`);
  }

  // --- 3. Load VO 1.00x + sidechain-duck music so VO sits +7.5 dB above music! ---
  if (!fs.existsSync(VO_PATH)) {
    throw new Error(`Missing trimmed VO: ${VO_PATH}. Run scripts/prepare-vo.py first.`);
  }
  const voWav = readWavMono(VO_PATH);
  if (voWav.sampleRate !== SR) throw new Error(`Expected VO sample rate ${SR}, got ${voWav.sampleRate}`);

  const vo = new Float32Array(TOTAL);
  let voPeak = 0;
  const copyLen = Math.min(voWav.data.length, TOTAL);
  for (let i = 0; i < copyLen; i++) {
    vo[i] = voWav.data[i];
    voPeak = Math.max(voPeak, Math.abs(vo[i]));
  }
  const voNormGain = voPeak > 0 ? 0.88 / voPeak : 1.0;
  for (let i = 0; i < copyLen; i++) vo[i] *= voNormGain;

  // Build smooth vocal presence envelope (duck ONLY music bed, keep SFX hits crisp!)
  const duckEnv = new Float32Array(TOTAL);
  let env = 0;
  for (let i = 0; i < TOTAL; i++) {
    const a = Math.abs(vo[i]);
    env = a > env ? env + (a - env) * 0.014 : env + (a - env) * 0.00022;
    const speaking = clamp((env - 0.012) / 0.040, 0, 1);
    duckEnv[i] = 1.0 - 0.56 * speaking; // smooth duck dip (~-7 dB dynamic depth during speech)
  }

  // Pre-build raw ducked music with base gain calibrated to target VO-over-music SNR!
  const targetSnr = CFG.audio.voOverMusicTargetDb ?? 7.5;
  let musBaseGain = 1.0;
  const musDL = new Float32Array(TOTAL);
  const musDR = new Float32Array(TOTAL);
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < TOTAL; i++) {
      // Also enforce vacuum drops on ducked music
      const v = vacuumEnv(i / SR);
      musDL[i] = musL[i] * musBaseGain * duckEnv[i] * v;
      musDR[i] = musR[i] * musBaseGain * duckEnv[i] * v;
    }
    const snr = activeSpeechRmsDb(vo, musDL, musDR, 0.016);
    const deltaDb = snr.snrDb - targetSnr;
    musBaseGain *= Math.pow(10, deltaDb / 20);
  }
  const finalSnr = activeSpeechRmsDb(vo, musDL, musDR, 0.016);
  const stemDuckedPath = path.join(AUDIO_DIR, 'stem-musik-ducked.wav');
  writeWavStereo(stemDuckedPath, musDL, musDR, false);

  // Subtle SFX duck ONLY outside hero impact pockets so VO stays crystal clear!
  const mixL = new Float32Array(TOTAL);
  const mixR = new Float32Array(TOTAL);
  for (let i = 0; i < TOTAL; i++) {
    const t = i / SR;
    const inHero =
      (t >= 0.55 && t <= 0.85) ||
      (t >= 1.08 && t <= 1.38) ||
      (t >= 3.30 && t <= 3.65) ||
      (t >= 16.35 && t <= 17.05) ||
      (t >= 23.32 && t <= 23.75);
    const sfxDuck = inHero ? 0.90 : 0.42 + 0.58 * duckEnv[i];
    mixL[i] = vo[i] * 0.96 + musDL[i] + sfxL[i] * sfxDuck;
    mixR[i] = vo[i] * 0.96 + musDR[i] + sfxR[i] * sfxDuck;
  }

  const mixRawPath = path.join(AUDIO_DIR, '.tmp-mix-raw.wav');
  const mixFinalPath = path.join(AUDIO_DIR, 'mix-final.wav');
  writeWavStereo(mixRawPath, mixL, mixR, true);
  // Normalize to -14.0 LUFS, TP -2.2 dBTP so AAC encode lands strictly <= -1.5 dBTP!
  const normStats = normalizeTwoPass(mixRawPath, mixFinalPath, -14.0, -2.2, false);
  fs.rmSync(mixRawPath, { force: true });

  // Measure vacuum drops inside final mix (especially vac_breach in pure VO pocket!)
  console.log('=== VO DOMINANCE & FINAL MIX AUDIT ===');
  console.log(`  VO active RMS: ${finalSnr.voDb.toFixed(2)} dB | Ducked music RMS: ${finalSnr.bedDb.toFixed(2)} dB | VO-over-Music: +${finalSnr.snrDb.toFixed(2)} dB (target +${targetSnr.toFixed(1)} dB)`);
  for (const v of CFG.audio.vacuums) {
    const pre = windowRmsDb(mixL, mixR, Math.max(0, v.start - 0.14), v.start - 0.01);
    const vac = windowRmsDb(mixL, mixR, v.start + 0.015, v.end - 0.01);
    const hit = windowRmsDb(mixL, mixR, v.end, v.end + 0.12);
    console.log(`  mix ${v.id} (${v.start.toFixed(2)}-${v.end.toFixed(2)}s): pre=${pre.toFixed(1)} dB -> vac=${vac.toFixed(1)} dB -> hit=${hit.toFixed(1)} dB (jump=+${(hit - vac).toFixed(1)} dB)`);
  }

  return {
    stemCombOut,
    mixFinalPath,
    duration: DURATION,
    sampleRate: SR,
    snrDb: Number(finalSnr.snrDb.toFixed(2)),
    bytesMix: fs.statSync(mixFinalPath).size,
    bytesStem: fs.statSync(stemCombOut).size,
    pass1: normStats,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const info = generateAudioBundle();
  console.log(`\nGenerated:\n  ${info.stemCombOut} (${(info.bytesStem / 1024 / 1024).toFixed(2)} MB)\n  ${info.mixFinalPath} (${(info.bytesMix / 1024 / 1024).toFixed(2)} MB)`);
  if (info.pass1) {
    console.log(`  mix raw pass1: I=${info.pass1.input_i} LUFS, TP=${info.pass1.input_tp} dBTP -> normalized to -14.0 LUFS / TP <= -2.2 dBTP`);
  }
}
