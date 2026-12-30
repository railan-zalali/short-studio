// Procedural 48 kHz stereo music + 3-layer foley + owner VO master mixer for Hari 5.
// Exports BOTH separate stem-musik-sfx.wav AND mastered audio/master_mix.wav (-14 LUFS, TP <= -1.5 dBTP).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EP_ROOT = path.resolve(__dirname, '..');
const CFG = JSON.parse(fs.readFileSync(path.join(EP_ROOT, 'config', 'config.json'), 'utf8'));

const SR = CFG.audio.sampleRate || 48000;
const DURATION = CFG.video.duration;
const TOTAL = Math.ceil(DURATION * SR);

const VO_PATH = path.join(EP_ROOT, CFG.audio.voFile || 'audio/vo_timed.wav');
const STEM_OUT = path.join(EP_ROOT, 'stem-musik-sfx.wav');
const MASTER_OUT = path.join(EP_ROOT, 'audio', 'master_mix.wav');

const clamp = (x, a = -1, b = 1) => Math.min(b, Math.max(a, x));

let seed = 0x5c31a92d;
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

function readWavMono48k(wavPath) {
  const raw = fs.readFileSync(wavPath);
  let pos = 12, fmt = null, dataStart = 0, dataLen = 0;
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
    throw new Error(`Unsupported WAV in ${wavPath}`);
  }
  const nFrames = Math.floor(dataLen / (fmt.channels * 2));
  const out = new Float32Array(nFrames);
  let off = dataStart;
  for (let i = 0; i < nFrames; i++) {
    let s = 0;
    for (let ch = 0; ch < fmt.channels; ch++) {
      s += raw.readInt16LE(off) / 32768;
      off += 2;
    }
    out[i] = s / fmt.channels;
  }
  return out;
}

function writeWavStereo(outPath, left, right, drive = 0.90) {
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
    const l = Math.tanh(left[i] * drive);
    const r = Math.tanh(right[i] * drive);
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(l * 32767))), off);
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(r * 32767))), off + 2);
    off += 4;
  }
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, buf);
}

function vacuumEnv(t) {
  let mult = 1.0;
  for (const v of CFG.audio.vacuums) {
    if (t >= v.start && t <= v.end) {
      const fi = clamp((t - v.start) / 0.015, 0, 1);
      const fo = clamp((v.end - t) / 0.008, 0, 1);
      mult = Math.min(mult, 1.0 - v.depth * Math.min(fi, fo));
    }
  }
  return mult;
}

function loudnormTwoPass(inPath, outPath, targetI = -14.0, targetTP = -2.2) {
  const p1 = spawnSync(
    'ffmpeg',
    ['-y', '-i', inPath, '-af', `loudnorm=I=${targetI}:TP=${targetTP}:LRA=11:print_format=json`, '-f', 'null', '-'],
    { encoding: 'utf8' }
  );
  if (p1.status !== 0) throw new Error('loudnorm pass 1 failed: ' + p1.stderr);
  const matches = p1.stderr.match(/\{[\s\S]*?\}/g);
  if (!matches) {
    fs.copyFileSync(inPath, outPath);
    return null;
  }
  const j = JSON.parse(matches[matches.length - 1]);
  const af =
    `highpass=f=32,` +
    `loudnorm=I=${targetI}:TP=${targetTP}:LRA=11:` +
    `measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true,` +
    `alimiter=limit=0.78:attack=2:release=40:level=false`;
  const p2 = spawnSync(
    'ffmpeg',
    ['-y', '-v', 'error', '-i', inPath, '-af', af, '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', outPath],
    { encoding: 'utf8' }
  );
  if (p2.status !== 0) throw new Error('loudnorm pass 2 failed: ' + p2.stderr);
  return j;
}

function computeRmsDb(bufL, bufR, mask = null) {
  let sum = 0, cnt = 0;
  for (let i = 0; i < bufL.length; i++) {
    if (mask && !mask[i]) continue;
    sum += 0.5 * (bufL[i] * bufL[i] + bufR[i] * bufR[i]);
    cnt++;
  }
  if (!cnt) return -99;
  return 20 * Math.log10(Math.sqrt(sum / cnt) + 1e-9);
}

export function generateAllAudio() {
  const mL = new Float32Array(TOTAL);
  const mR = new Float32Array(TOTAL);
  const sL = new Float32Array(TOTAL);
  const sR = new Float32Array(TOTAL);

  // Load owner VO (1.00x stretch, already lead-trimmed & digital-silence pocket tightened to 32.200s)
  const rawVo = readWavMono48k(VO_PATH);
  const vo = new Float32Array(TOTAL);
  let voPeak = 0;
  for (let i = 0; i < Math.min(rawVo.length, TOTAL); i++) {
    vo[i] = rawVo[i];
    voPeak = Math.max(voPeak, Math.abs(rawVo[i]));
  }
  const voGain = voPeak > 0 ? 0.90 / voPeak : 1.0;
  for (let i = 0; i < TOTAL; i++) vo[i] *= voGain;

  // Smooth sidechain ducking envelope so VO stays +6 to +9 dB above music bed!
  const duck = new Float32Array(TOTAL);
  const speechMask = new Uint8Array(TOTAL);
  let env = 0;
  for (let i = 0; i < TOTAL; i++) {
    const a = Math.abs(vo[i]);
    env = a > env ? env + (a - env) * 0.022 : env + (a - env) * 0.00055;
    const spk = clamp((env - 0.014) / 0.045, 0, 1);
    duck[i] = 1.0 - 0.54 * spk;
    if (env > 0.032) speechMask[i] = 1;
  }

  const addSfx = (t0, dur, pan, fn) => {
    const i0 = Math.max(0, Math.floor(t0 * SR));
    const i1 = Math.min(TOTAL, Math.floor((t0 + dur) * SR));
    const p = clamp(pan, -1, 1);
    const gl = Math.cos(((p + 1) * Math.PI) / 4);
    const gr = Math.sin(((p + 1) * Math.PI) / 4);
    for (let i = i0; i < i1; i++) {
      const dt = (i - i0) / SR;
      const v = fn(dt, dt / dur);
      sL[i] += v * gl;
      sR[i] += v * gr;
    }
  };

  // --- 1. Modern Electrochemistry Tech-Pulse Music Arc ---
  const bpm = CFG.audio.bpm || 124;
  const subStep = 60 / bpm / 2;
  const scaleA = [220.0, 261.63, 293.66, 329.63, 392.0, 440.0]; // Am crisp tech motif
  const scaleF = [174.61, 220.0, 261.63, 293.66, 349.23, 392.0];
  const bedFlt = makeFilter();
  const bassFlt = makeFilter();

  for (let i = 0; i < TOTAL; i++) {
    const t = i / SR;
    const fi = clamp(t / 0.10, 0, 1);
    const fo = t > DURATION - 0.22 ? clamp((DURATION - t) / 0.22, 0, 1) : 1;
    const vac = vacuumEnv(t);
    const gEnv = fi * fo * vac;

    const root =
      t < 3.52 ? 110.0 :   // A2 energetic hook
      t < 6.48 ? 87.31 :   // F2 /graph stall
      t < 11.20 ? 98.0 :   // G2 breakdown reveal
      t < 15.68 ? 110.0 :  // A2 free Li+ flow
      t < 21.19 ? 82.41 :  // E2 tension climbing -> forced charge!
      t < 27.68 ? 73.42 :  // D2 danger / separator threat
      110.0;               // A2 playful debate lift

    const energy =
      t < 2.54 ? 1.02 :
      t < 3.52 ? 0.88 :
      t < 6.48 ? 0.78 :
      t < 11.20 ? 0.86 :
      t < 15.68 ? 0.94 :
      t < 19.65 ? 0.96 :
      t < 21.19 ? 1.18 :
      t < 27.68 ? 0.86 :
      0.94;

    const rawBass = Math.sin(2 * Math.PI * root * t) * 0.11 + Math.sin(2 * Math.PI * root * 2 * t) * 0.030;
    const bass = bassFlt.lp(rawBass, 0.068) * gEnv * energy;

    const stepIdx = Math.floor(t / subStep);
    const stepPos = (t % subStep) / subStep;
    const sc = (t >= 3.52 && t < 6.48) || (t >= 15.68 && t < 21.19) ? scaleF : scaleA;
    const pat = [0, 3, 2, 4, 1, 5, 2, 3];
    const fNote = sc[pat[stepIdx % pat.length]];
    const pluck = (Math.sin(2 * Math.PI * fNote * t) + 0.18 * Math.sin(2 * Math.PI * fNote * 2 * t)) * Math.exp(-stepPos * 11);

    let kick = 0;
    if (stepIdx % 4 === 0 && !(t >= 21.15 && t < 21.35)) {
      const kd = stepPos * subStep;
      kick = Math.sin(2 * Math.PI * (86 * Math.exp(-kd * 25) + 44) * kd) * Math.exp(-kd * 21) * 0.125;
    }
    const hat = stepIdx % 2 === 1 ? bedFlt.hp(rand(), 0.78) * Math.exp(-stepPos * 26) * 0.015 : 0;

    // Subtle rising tension sine drone right before Vacuum Beat (19.65 -> 21.19s)
    const riser =
      t >= 19.65 && t < 21.19
        ? Math.sin(2 * Math.PI * (180 + (t - 19.65) * 290) * t) * 0.055 * ((t - 19.65) / 1.54) * vac
        : 0;

    const p = pluck * 0.036 * energy * gEnv;
    const k = kick * energy * gEnv;
    const h = hat * gEnv;
    mL[i] = bass + p + k + h + riser;
    mR[i] = bass + p * 0.88 + k + h * 0.84 + riser * 0.9;
  }

  // --- 2. Cinema 3-Layer Foley SFX ---
  // Varied kinetic transitions (distinct air/cloth/sub types — zero identical repeats >2x!)
  const addWhip = (t0, kind, pitch = 1.0, dir = 1) => {
    const f = makeFilter();
    if (kind === 'air') {
      addSfx(t0, 0.16, dir * 0.25, (dt, u) => (f.lp(rand(), 0.18 + 0.34 * u) * 0.34 + Math.sin(2 * Math.PI * (220 + 420 * u) * pitch * dt) * 0.08) * Math.sin(Math.PI * u) * 0.62);
    } else if (kind === 'cloth') {
      addSfx(t0, 0.15, -dir * 0.2, (dt, u) => f.lp2(rand(), 0.11 + 0.15 * u) * 0.40 * Math.sin(Math.PI * u) * 0.58);
    } else {
      addSfx(t0, 0.18, dir * 0.15, (dt, u) => (Math.sin(2 * Math.PI * (96 - 46 * u) * pitch * dt) * Math.exp(-dt * 12) * 0.25 + f.lp(rand(), 0.11) * Math.sin(Math.PI * u) * 0.15) * 0.64);
    }
  };
  addWhip(3.44, 'air', 1.06, 1);
  addWhip(6.40, 'sub', 0.94, -1);
  addWhip(11.12, 'cloth', 1.04, 1);
  addWhip(15.60, 'air', 1.18, -1);
  addWhip(27.60, 'sub', 1.00, 1);

  // Shot 1: Turbo charge hum climbing (0.04 -> 2.50s) + 80% Barrier Slam Thud (2.54s)!
  {
    const f = makeFilter();
    addSfx(0.04, 2.48, 0.0, (dt, u) => {
      const hum = Math.sin(2 * Math.PI * (220 + u * 480) * dt) * 0.055 + Math.sin(2 * Math.PI * (440 + u * 960) * dt) * 0.025;
      const air = f.lp(rand(), 0.14 + u * 0.18) * 0.05;
      return (hum + air) * Math.sin(Math.min(1, u / 0.12) * (Math.PI / 2)) * (u > 0.95 ? (1 - u) / 0.05 : 1);
    });
    // 80% wall slam!
    addSfx(2.54, 0.44, 0.0, (dt) => {
      const snap = f.hp(rand(), 0.60) * Math.exp(-dt * 85) * 0.42;
      const body = (Math.sin(2 * Math.PI * 260 * dt) * 0.22 + Math.sin(2 * Math.PI * 520 * dt) * 0.11) * Math.exp(-dt * 16);
      const sub = Math.sin(2 * Math.PI * (96 * Math.exp(-dt * 16) + 42) * dt) * Math.exp(-dt * 10) * 0.50;
      return (snap + body + sub) * 0.78;
    });
  }

  // Shot 2: /graph CC-CV tick ticks (0->80% fast, then slowing down after 80%!)
  const graphTicks = [0.22, 0.34, 0.46, 0.58, 0.70, 0.82, 0.94, 1.06, 1.15, 1.48, 1.88, 2.34];
  graphTicks.forEach((gt, i) => {
    const f = gt < 1.16 ? 520 + i * 95 : 340 - (i - 8) * 35;
    addSfx(3.52 + gt, 0.055, 0.0, (dt) => Math.sin(2 * Math.PI * f * dt) * Math.exp(-dt * 64) * 0.068);
  });

  // Shot 3: Phone back glass servo release (6.85s) + Laser Cutaway Sweep (8.74s) + 4 layer clicks
  {
    const f = makeFilter();
    addSfx(6.85, 0.48, 0.0, (dt, u) => (f.lp(rand(), 0.18) * 0.18 + Math.sin(2 * Math.PI * (180 + 240 * u) * dt) * 0.07) * Math.sin(Math.PI * u) * 0.70);
    addSfx(8.74, 0.72, 0.0, (dt, u) => (Math.sin(2 * Math.PI * (340 + 580 * u) * dt) * 0.09 + f.hp(rand(), 0.72) * 0.06) * Math.sin(Math.PI * u));
    for (let k = 0; k < 4; k++) {
      addSfx(8.92 + k * 0.18, 0.10, -0.2 + k * 0.15, (dt) => f.hp(rand(), 0.78) * Math.exp(-dt * 120) * 0.16 + Math.sin(2 * Math.PI * (620 + k * 140) * dt) * Math.exp(-dt * 45) * 0.07);
    }
  }

  // Shot 4: Crisp Li+ intercalation soft magnetic lock chimes (11.5..15.1s)
  for (let k = 0; k < 10; k++) {
    const tk = 11.45 + k * 0.36;
    const p = -0.35 + (k % 3) * 0.35;
    addSfx(tk, 0.12, p, (dt) => Math.sin(2 * Math.PI * (880 + (k % 4) * 140) * dt) * Math.exp(-dt * 38) * 0.055);
  }

  // Shot 5: Crowd congestion jitter clicks during forced charge (19.65 -> 21.14s)
  for (let k = 0; k < 8; k++) {
    const tk = 19.72 + k * 0.175;
    const f = makeFilter();
    addSfx(tk, 0.07, -0.2 + (k % 2) * 0.4, (dt) => f.hp(rand(), 0.68) * Math.exp(-dt * 110) * 0.14 + Math.sin(2 * Math.PI * (320 + k * 55) * dt) * Math.exp(-dt * 50) * 0.06);
  }

  // HERO DENDRITE HITSTOP right after 100 ms Vacuum Beat (21.290s)!
  // 3-LAYER: crystalline metallic crackle + electric arc snap + sub-warning thud!
  {
    const f = makeFilter();
    addSfx(21.290, 0.68, 0.0, (dt) => {
      // Layer 1: High metallic crystalline crackle transient
      const crack = f.hp(rand(), 0.68) * Math.exp(-dt * 72) * 0.56;
      const crystal = (
        Math.sin(2 * Math.PI * 2680 * dt) * 0.15 +
        Math.sin(2 * Math.PI * 3890 * dt) * 0.12 +
        Math.sin(2 * Math.PI * 5240 * dt) * 0.09
      ) * Math.exp(-dt * 14);
      // Layer 2: Electric arc snap/buzz
      const arcMod = 0.5 + 0.5 * Math.sin(2 * Math.PI * 64 * dt);
      const arc = Math.sin(2 * Math.PI * (1420 + 680 * arcMod) * dt) * Math.exp(-dt * 11) * 0.14 * (dt < 0.28 ? 1 : 0.35);
      // Layer 3: Sub-warning weight punch
      const sub = Math.sin(2 * Math.PI * (42 + 54 * Math.exp(-dt * 17)) * dt) * Math.exp(-dt * 6.8) * 0.62;
      return (crack + crystal + arc + sub) * 0.92;
    });

    // Subtle micro-electric crackle tail during separator caliper warning (22.0..26.9s)
    [22.45, 23.85, 25.10, 26.25].forEach((tz, i) => {
      const fz = makeFilter();
      addSfx(tz, 0.16, (i % 2 ? 0.25 : -0.25), (dt) => (fz.hp(rand(), 0.78) * 0.12 + Math.sin(2 * Math.PI * 2900 * dt) * 0.05) * Math.exp(-dt * 32));
    });
  }

  // Shot 7: Debate CTA subtle switch chimes
  addSfx(28.98, 0.24, -0.45, (dt) => Math.sin(2 * Math.PI * 587.33 * dt) * Math.exp(-dt * 18) * 0.11);
  addSfx(30.60, 0.28, 0.45, (dt) => Math.sin(2 * Math.PI * 783.99 * dt) * Math.exp(-dt * 16) * 0.11);

  // Separate Music+SFX Stem (NO VO, clean reusable bed!)
  const stemL = new Float32Array(TOTAL);
  const stemR = new Float32Array(TOTAL);
  for (let i = 0; i < TOTAL; i++) {
    stemL[i] = mL[i] * 0.76 + sL[i] * 0.86;
    stemR[i] = mR[i] * 0.76 + sR[i] * 0.86;
  }

  // Master Mix (VO + sidechain-ducked music + vacuum-gated SFX)
  const MUSIC_GAIN = 1.72;
  const SFX_GAIN = 0.80;
  const rawMixL = new Float32Array(TOTAL);
  const rawMixR = new Float32Array(TOTAL);
  const musicDuckL = new Float32Array(TOTAL);
  const musicDuckR = new Float32Array(TOTAL);
  for (let i = 0; i < TOTAL; i++) {
    const vac = vacuumEnv(i / SR);
    musicDuckL[i] = mL[i] * duck[i] * MUSIC_GAIN;
    musicDuckR[i] = mR[i] * duck[i] * MUSIC_GAIN;
    rawMixL[i] = vo[i] * 0.96 + musicDuckL[i] + sL[i] * vac * SFX_GAIN;
    rawMixR[i] = vo[i] * 0.96 + musicDuckR[i] + sR[i] * vac * SFX_GAIN;
  }

  const voActiveDb = computeRmsDb(vo, vo, speechMask);
  const musicDuckDb = computeRmsDb(musicDuckL, musicDuckR, speechMask);
  const voOverMusicDb = voActiveDb - musicDuckDb;

  const tmpStem = path.join(EP_ROOT, '.tmp-stem.wav');
  const tmpMaster = path.join(EP_ROOT, '.tmp-master.wav');
  writeWavStereo(tmpStem, stemL, stemR, 0.92);
  writeWavStereo(tmpMaster, rawMixL, rawMixR, 0.88);

  const stemPass = loudnormTwoPass(tmpStem, STEM_OUT, -14.0, -2.0);
  const masterPass = loudnormTwoPass(tmpMaster, MASTER_OUT, -14.0, -2.2);

  fs.rmSync(tmpStem, { force: true });
  fs.rmSync(tmpMaster, { force: true });

  console.log(`VO active RMS: ${voActiveDb.toFixed(1)} dBFS | Ducked music RMS: ${musicDuckDb.toFixed(1)} dBFS | VO-over-music: +${voOverMusicDb.toFixed(1)} dB`);
  console.log(`Stem: ${STEM_OUT} (${(fs.statSync(STEM_OUT).size / 1024 / 1024).toFixed(2)} MB) raw I=${stemPass?.input_i} LUFS`);
  console.log(`Master: ${MASTER_OUT} (${(fs.statSync(MASTER_OUT).size / 1024 / 1024).toFixed(2)} MB) raw I=${masterPass?.input_i} LUFS`);

  return { stemPath: STEM_OUT, masterPath: MASTER_OUT, voOverMusicDb: Number(voOverMusicDb.toFixed(2)) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  generateAllAudio();
}
