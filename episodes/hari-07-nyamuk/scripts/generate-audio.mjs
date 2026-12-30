// Procedural 48 kHz stereo music + 3-layer foley + owner VO master mixer for Hari 7.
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

let seed = 0x7a9c1b3d;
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
      const fi = clamp((t - v.start) / 0.018, 0, 1);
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

  // Load owner VO (1.00x stretch, already lead-trimmed to 31.591s)
  const rawVo = readWavMono48k(VO_PATH);
  const vo = new Float32Array(TOTAL);
  let voPeak = 0;
  for (let i = 0; i < Math.min(rawVo.length, TOTAL); i++) {
    vo[i] = rawVo[i];
    voPeak = Math.max(voPeak, Math.abs(rawVo[i]));
  }
  const voGain = voPeak > 0 ? 0.90 / voPeak : 1.0;
  for (let i = 0; i < TOTAL; i++) vo[i] *= voGain;

  // Smooth sidechain ducking envelope so VO stays +6 to +9 dB over music bed!
  const duck = new Float32Array(TOTAL);
  const speechMask = new Uint8Array(TOTAL);
  let env = 0;
  for (let i = 0; i < TOTAL; i++) {
    const a = Math.abs(vo[i]);
    env = a > env ? env + (a - env) * 0.022 : env + (a - env) * 0.00055;
    const spk = clamp((env - 0.015) / 0.045, 0, 1);
    duck[i] = 1.0 - 0.52 * spk;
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

  // --- 1. Bio-Science Tension Music Arc (warm low pulse + subtle glassy pluck, midrange scooped for VO!) ---
  const bpm = CFG.audio.bpm || 122;
  const subStep = 60 / bpm / 2;
  const scaleE = [164.81, 196.0, 220.0, 246.94, 293.66, 329.63]; // Em airy science motif
  const scaleC = [130.81, 164.81, 196.0, 246.94, 261.63, 329.63];
  const bedFlt = makeFilter();
  const bassFlt = makeFilter();

  for (let i = 0; i < TOTAL; i++) {
    const t = i / SR;
    const fi = clamp(t / 0.14, 0, 1);
    const fo = t > DURATION - 0.25 ? clamp((DURATION - t) / 0.25, 0, 1) : 1;
    const vac = vacuumEnv(t);
    const gEnv = fi * fo * vac;

    const root =
      t < 5.65 ? 82.41 :   // E2 Hook
      t < 10.68 ? 65.41 :  // C2 Breakdown
      t < 14.68 ? 73.42 :  // D2 Cross-section
      t < 18.66 ? 55.00 :  // A1 Sawing tension build
      t < 21.40 ? 61.74 :  // B1 Calm microscopic bypass
      t < 26.52 ? 65.41 :  // C2 Force scale & comparison
      82.41;               // E2 Playful Debate CTA lift

    const energy =
      t < 2.78 ? 0.90 :
      t < 5.65 ? 0.78 :
      t < 10.68 ? 0.85 :
      t < 14.68 ? 0.92 :
      t < 18.58 ? 1.12 :
      t < 21.40 ? 0.82 :
      t < 24.00 ? 1.00 :
      t < 26.52 ? 0.90 :
      0.92;

    const rawBass = Math.sin(2 * Math.PI * root * t) * 0.115 + Math.sin(2 * Math.PI * root * 2 * t) * 0.032;
    const bass = bassFlt.lp(rawBass, 0.065) * gEnv * energy;

    const stepIdx = Math.floor(t / subStep);
    const stepPos = (t % subStep) / subStep;
    const sc = (t >= 5.65 && t < 10.68) || (t >= 21.40 && t < 26.52) ? scaleC : scaleE;
    const pat = [0, 2, 1, 4, 0, 3, 5, 2];
    const fNote = sc[pat[stepIdx % pat.length]];
    const pluck = (Math.sin(2 * Math.PI * fNote * t) + 0.22 * Math.sin(2 * Math.PI * fNote * 2 * t)) * Math.exp(-stepPos * 12);

    let kick = 0;
    if (stepIdx % 4 === 0) {
      const kd = stepPos * subStep;
      kick = Math.sin(2 * Math.PI * (82 * Math.exp(-kd * 24) + 42) * kd) * Math.exp(-kd * 20) * 0.125;
    }
    const hat = stepIdx % 2 === 1 ? bedFlt.hp(rand(), 0.78) * Math.exp(-stepPos * 28) * 0.015 : 0;

    // Gentle crystalline pad during /breakdown & calm bypass
    const pad = (t >= 5.65 && t < 10.68) || (t >= 18.75 && t < 21.40)
      ? (Math.sin(2 * Math.PI * root * 4 * t) * 0.018 + Math.sin(2 * Math.PI * root * 6 * t) * 0.010)
      : 0;

    const p = pluck * 0.038 * energy * gEnv;
    const k = kick * energy * gEnv;
    const h = hat * gEnv;
    mL[i] = bass + p + k + h + pad * gEnv;
    mR[i] = bass + p * 0.90 + k + h * 0.85 + pad * 0.92 * gEnv;
  }

  // --- 2. Cinema 3-Layer Foley SFX ---
  // Varied kinetic transitions (distinct air/cloth/sub types — zero identical repeats >2x!)
  const addWhip = (t0, kind, pitch = 1.0, dir = 1) => {
    const f = makeFilter();
    if (kind === 'air') {
      addSfx(t0, 0.16, dir * 0.25, (dt, u) => (f.lp(rand(), 0.18 + 0.34 * u) * 0.34 + Math.sin(2 * Math.PI * (220 + 440 * u) * pitch * dt) * 0.09) * Math.sin(Math.PI * u) * 0.62);
    } else if (kind === 'cloth') {
      addSfx(t0, 0.15, -dir * 0.2, (dt, u) => f.lp2(rand(), 0.11 + 0.15 * u) * 0.42 * Math.sin(Math.PI * u) * 0.60);
    } else {
      addSfx(t0, 0.18, dir * 0.15, (dt, u) => (Math.sin(2 * Math.PI * (96 - 46 * u) * pitch * dt) * Math.exp(-dt * 12) * 0.26 + f.lp(rand(), 0.11) * Math.sin(Math.PI * u) * 0.16) * 0.65);
    }
  };
  addWhip(2.70, 'air', 1.04, 1);
  addWhip(5.57, 'sub', 0.95, -1);
  addWhip(10.60, 'cloth', 1.02, 1);
  addWhip(14.60, 'air', 1.22, -1);
  addWhip(21.32, 'sub', 1.08, 1);
  addWhip(23.92, 'cloth', 0.90, -1);
  addWhip(26.44, 'air', 0.88, 1);

  // Shot 1A: Giant steel 23G needle plunge & elastic gel thump + pain alarm pulse (0.56s)
  {
    const f = makeFilter();
    addSfx(0.02, 0.52, -0.25, (dt, u) => (f.lp(rand(), 0.14 + 0.24 * u) * 0.22 + Math.sin(2 * Math.PI * (140 + 220 * u) * dt) * 0.04) * Math.sin(Math.PI * u) * 0.72);
    addSfx(0.56, 0.45, -0.22, (dt) => {
      const snap = f.hp(rand(), 0.55) * Math.exp(-dt * 90) * 0.34;
      const body = (Math.sin(2 * Math.PI * 195 * dt) * 0.24 + Math.sin(2 * Math.PI * 380 * dt) * 0.11) * Math.exp(-dt * 18);
      const sub = Math.sin(2 * Math.PI * (92 * Math.exp(-dt * 14) + 46) * dt) * Math.exp(-dt * 11) * 0.46;
      return (snap + body + sub) * 0.75;
    });
    // Subtle dull pain pulse alarm ticks
    [0.92, 1.32, 1.72].forEach((tp) => {
      addSfx(tp, 0.14, -0.22, (dt) => Math.sin(2 * Math.PI * 240 * dt) * Math.exp(-dt * 22) * 0.12);
    });
  }

  // Shot 1B: Feather-light landing tick (3.05s) + tiny sheath glint click (4.25s)
  {
    const f = makeFilter();
    addSfx(3.05, 0.10, 0.25, (dt) => (f.hp(rand(), 0.74) * Math.exp(-dt * 150) * 0.12 + Math.sin(2 * Math.PI * 1800 * dt) * Math.exp(-dt * 60) * 0.07));
    addSfx(4.25, 0.14, 0.15, (dt) => Math.sin(2 * Math.PI * (2400 + 800 * dt) * dt) * Math.exp(-dt * 32) * 0.06);
  }

  // Shot 2: /breakdown 6 micro-servo clicks as stylets fan apart (6.6..9.1s)
  for (let k = 0; k < 6; k++) {
    const tk = 6.75 + k * 0.26;
    const f = makeFilter();
    addSfx(tk, 0.13, -0.3 + k * 0.12, (dt, u) => {
      const click = f.hp(rand(), 0.76) * Math.exp(-dt * 150) * 0.14;
      const chirp = Math.sin(2 * Math.PI * (460 + k * 95 + 120 * u) * dt) * Math.sin(Math.PI * u) * 0.065;
      return click + chirp;
    });
  }

  // Shot 3: Diegetic Laser Scan Sweep (10.75 - 11.55s) + Soft Chitin Flex Creak (12.46 - 14.0s)
  {
    const f = makeFilter();
    addSfx(10.75, 0.80, 0.0, (dt, u) => {
      const hum = Math.sin(2 * Math.PI * (280 + 480 * u) * dt) * 0.08 + Math.sin(2 * Math.PI * (840 + 420 * u) * dt) * 0.03;
      const air = f.hp(rand(), 0.68) * 0.065;
      return (hum + air) * Math.sin(Math.PI * u);
    });
    addSfx(12.48, 1.35, -0.15, (dt, u) => {
      const flex = Math.sin(2 * Math.PI * (165 + 45 * Math.sin(dt * 18)) * dt) * 0.04;
      const grain = f.lp(rand(), 0.16) * 0.10;
      return (flex + grain) * Math.sin(Math.PI * u) * 0.75;
    });
  }

  // Shot 4: Delicate 15 Hz Micro-Chitin Sawing Texture (14.82 -> 18.55s, fading BEFORE 85ms Vacuum Beat!)
  {
    const f = makeFilter();
    addSfx(14.82, 3.72, 0.0, (dt, u) => {
      const rise = 0.45 + 0.55 * Math.pow(u, 1.3);
      const buzz15 = 0.5 + 0.5 * Math.sin(2 * Math.PI * 15 * dt); // real 15 Hz tactile amplitude modulation!
      const grain = f.hp(rand(), 0.72) * 0.16 * buzz15;
      const chitin = Math.sin(2 * Math.PI * (1950 + 360 * Math.sin(2 * Math.PI * 15 * dt)) * dt) * 0.032;
      const cut = u > 0.96 ? (1 - u) / 0.04 : 1;
      return (grain + chitin) * rise * cut * 0.78;
    });
  }

  // HERO MICRO-ENTRY IMPACT right after 85 ms Vacuum Beat (18.660s)!
  // 3-layer: chitin transient + smooth membrane slip + warm sub-pulse!
  {
    const f = makeFilter();
    addSfx(18.660, 0.55, 0.05, (dt) => {
      const transient = f.hp(rand(), 0.62) * Math.exp(-dt * 85) * 0.52;
      const buzz = (Math.sin(2 * Math.PI * (1480 + 280 * Math.sin(2 * Math.PI * 15 * dt)) * dt) * 0.10 +
        Math.sin(2 * Math.PI * 2650 * dt) * 0.06) * Math.exp(-dt * 12);
      const slip = f.lp(rand(), 0.22) * Math.exp(-dt * 16) * 0.22;
      const sub = Math.sin(2 * Math.PI * (50 + 52 * Math.exp(-dt * 18)) * dt) * Math.exp(-dt * 8.0) * 0.56;
      return (transient + buzz + slip + sub) * 0.88;
    });
  }

  // Shot 6A: /graph acceleration ticks + Lock Chord at 100.000x (23.22s)
  for (let i = 0; i < 16; i++) {
    const u = i / 15;
    addSfx(21.55 + u * 1.62, 0.05, 0.0, (dt) => Math.sin(2 * Math.PI * (440 + u * 920) * dt) * Math.exp(-dt * 68) * 0.06);
  }
  addSfx(23.22, 0.58, 0.0, (dt) => {
    const ch = Math.sin(2 * Math.PI * 523.25 * dt) * 0.12 + Math.sin(2 * Math.PI * 659.25 * dt) * 0.10 + Math.sin(2 * Math.PI * 783.99 * dt) * 0.10;
    const sub = Math.sin(2 * Math.PI * 65.41 * dt) * Math.exp(-dt * 8) * 0.22;
    return ch * Math.exp(-dt * 4.8) + sub;
  });

  // Shot 6B/7: Saliva amber droplet bloop + retraction glide + histamine bloom pulse
  addSfx(26.15, 0.22, 0.15, (dt, u) => Math.sin(2 * Math.PI * (320 + 260 * u) * dt) * Math.sin(Math.PI * u) * 0.14);
  {
    const f = makeFilter();
    addSfx(26.52, 0.42, 0.0, (dt, u) => f.lp(rand(), 0.14 + 0.18 * (1 - u)) * 0.16 * Math.sin(Math.PI * u));
  }
  addSfx(26.95, 0.36, -0.25, (dt) => Math.sin(2 * Math.PI * 190 * dt) * Math.exp(-dt * 12) * 0.16 + Math.sin(2 * Math.PI * 78 * dt) * Math.exp(-dt * 10) * 0.22);

  // Shot 7: Dual Debate mosquito wing-hum Easter egg panned RIGHT during "suara berdengungnya?"!
  {
    const f = makeFilter();
    addSfx(29.92, 1.50, 0.55, (dt, u) => {
      const fBase = 485 + 28 * Math.sin(dt * 4.8) + 18 * Math.cos(dt * 11);
      const buzz = Math.sin(2 * Math.PI * fBase * dt) * 0.055 +
        Math.sin(2 * Math.PI * fBase * 2 * dt) * 0.028 +
        Math.sin(2 * Math.PI * fBase * 3 * dt) * 0.012 +
        f.hp(rand(), 0.72) * 0.022;
      const envW = Math.sin(Math.PI * clamp(u / 0.18, 0, 0.5)) * (u > 0.78 ? (1 - u) / 0.22 : 1);
      return buzz * envW * 0.90;
    });
  }

  // Build separate music+SFX stem (NO VO, un-ducked moderate arc so reusable!)
  const stemL = new Float32Array(TOTAL);
  const stemR = new Float32Array(TOTAL);
  for (let i = 0; i < TOTAL; i++) {
    stemL[i] = mL[i] * 0.75 + sL[i] * 0.85;
    stemR[i] = mR[i] * 0.75 + sR[i] * 0.85;
  }

  // Build master mix (VO + sidechain-ducked music + vacuum-gated SFX)
  // Music calibrated so active VO sits cleanly +7 to +8.5 dB over ducked music!
  const MUSIC_GAIN = 1.12;
  const SFX_GAIN = 0.78;
  const rawMixL = new Float32Array(TOTAL);
  const rawMixR = new Float32Array(TOTAL);
  const duckedBedL = new Float32Array(TOTAL);
  const duckedBedR = new Float32Array(TOTAL);
  for (let i = 0; i < TOTAL; i++) {
    const vac = vacuumEnv(i / SR);
    duckedBedL[i] = mL[i] * duck[i] * MUSIC_GAIN + sL[i] * vac * SFX_GAIN;
    duckedBedR[i] = mR[i] * duck[i] * MUSIC_GAIN + sR[i] * vac * SFX_GAIN;
    rawMixL[i] = vo[i] * 0.96 + duckedBedL[i];
    rawMixR[i] = vo[i] * 0.96 + duckedBedR[i];
  }

  // Measure VO-to-ducked-music SNR strictly during active speech frames!
  const voActiveDb = computeRmsDb(vo, vo, speechMask);
  const musicOnlyDuckL = new Float32Array(TOTAL);
  const musicOnlyDuckR = new Float32Array(TOTAL);
  for (let i = 0; i < TOTAL; i++) {
    musicOnlyDuckL[i] = mL[i] * duck[i] * MUSIC_GAIN;
    musicOnlyDuckR[i] = mR[i] * duck[i] * MUSIC_GAIN;
  }
  const musicDuckDb = computeRmsDb(musicOnlyDuckL, musicOnlyDuckR, speechMask);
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

  return {
    stemPath: STEM_OUT,
    masterPath: MASTER_OUT,
    voOverMusicDb: Number(voOverMusicDb.toFixed(2)),
    voActiveDb: Number(voActiveDb.toFixed(2)),
    musicDuckDb: Number(musicDuckDb.toFixed(2)),
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  generateAllAudio();
}
