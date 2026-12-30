// Procedural 48 kHz stereo music + 3-layer foley + owner VO master mixer for Hari 5 v3 (Infinite Loop).
// Uses root read-only scripts/loop-audio-utils.mjs for circular wrap-around tail->head & frame-locked duration!
// Exports stem-musik-sfx-final.wav AND audio/master_mix_v3.wav (-14 LUFS, TP <= -1.5 dBTP).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  computeFrameLockedDuration,
  wrapTailIntoHead,
  measureCircularSeamStep,
} from '../../../scripts/loop-audio-utils.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EP_ROOT = path.resolve(__dirname, '..');
const CFG = JSON.parse(fs.readFileSync(path.join(EP_ROOT, 'config', 'config.json'), 'utf8'));

const SR = CFG.audio.sampleRate || 48000;
const LOCK = computeFrameLockedDuration(CFG.video.duration, CFG.video.fps, SR);
const DURATION = LOCK.exactDurationSec;
const TOTAL = LOCK.exactAudioSamples;
const TAIL_PAD_SEC = 1.25;
const TOTAL_WITH_PAD = TOTAL + Math.round(TAIL_PAD_SEC * SR);

const VO_PATH = path.join(EP_ROOT, CFG.audio.voFile || 'audio/vo_timed_v3.wav');
const STEM_OUT = path.join(EP_ROOT, 'stem-musik-sfx-final.wav');
const MASTER_OUT = path.join(EP_ROOT, 'audio', 'master_mix_v3.wav');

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
      const fi = clamp((t - v.start) / 0.014, 0, 1);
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
    `alimiter=limit=0.78:attack=2:release=40:level=false,` +
    `apad=whole_dur=${DURATION.toFixed(6)},atrim=0:${DURATION.toFixed(6)},` +
    `afade=t=in:st=0:d=0.006:curve=hsin,afade=t=out:st=${(DURATION - 0.008).toFixed(6)}:d=0.008:curve=hsin`;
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
  const mRawL = new Float32Array(TOTAL_WITH_PAD);
  const mRawR = new Float32Array(TOTAL_WITH_PAD);
  const sRawL = new Float32Array(TOTAL_WITH_PAD);
  const sRawR = new Float32Array(TOTAL_WITH_PAD);

  const rawVo = readWavMono48k(VO_PATH);
  const vo = new Float32Array(TOTAL);
  let voPeak = 0;
  for (let i = 0; i < Math.min(rawVo.length, TOTAL); i++) {
    vo[i] = rawVo[i];
    voPeak = Math.max(voPeak, Math.abs(rawVo[i]));
  }
  const voGain = voPeak > 0 ? 0.90 / voPeak : 1.0;
  for (let i = 0; i < TOTAL; i++) vo[i] *= voGain;

  // Smooth sidechain ducking envelope tuned so VO stays cleanly +7.0 to +8.5 dB over ducked music!
  const duck = new Float32Array(TOTAL);
  const speechMask = new Uint8Array(TOTAL);
  let env = 0;
  for (let i = 0; i < TOTAL; i++) {
    const a = Math.abs(vo[i]);
    env = a > env ? env + (a - env) * 0.022 : env + (a - env) * 0.0006;
    const spk = clamp((env - 0.014) / 0.045, 0, 1);
    duck[i] = 1.0 - 0.44 * spk; // slightly gentler duck -> ~+7.5 to +8.3 dB VO-over-music!
    if (env > 0.032) speechMask[i] = 1;
  }

  const addSfx = (t0, dur, pan, fn) => {
    const i0 = Math.max(0, Math.floor(t0 * SR));
    const i1 = Math.min(TOTAL_WITH_PAD, Math.floor((t0 + dur) * SR));
    const p = clamp(pan, -1, 1);
    const gl = Math.cos(((p + 1) * Math.PI) / 4);
    const gr = Math.sin(((p + 1) * Math.PI) / 4);
    for (let i = i0; i < i1; i++) {
      const dt = (i - i0) / SR;
      const v = fn(dt, dt / dur);
      sRawL[i] += v * gl;
      sRawR[i] += v * gr;
    }
  };

  // --- 1. Modern Electrochemistry Tech-Pulse Music Arc (seamless circular A2 bed across loop!) ---
  const bpm = CFG.audio.bpm || 124;
  const subStep = 60 / bpm / 2;
  const scaleA = [220.0, 261.63, 293.66, 329.63, 392.0, 440.0];
  const scaleF = [174.61, 220.0, 261.63, 293.66, 349.23, 392.0];
  const bedFlt = makeFilter();
  const bassFlt = makeFilter();

  for (let i = 0; i < TOTAL_WITH_PAD; i++) {
    const t = i / SR;
    // Pad tail smoothly decays during wrap window so circular fold leaves ZERO discontinuity!
    const padFade = t > DURATION ? clamp(1 - (t - DURATION) / TAIL_PAD_SEC, 0, 1) ** 2 : 1.0;
    const vac = vacuumEnv(t);
    const gEnv = padFade * vac;

    const root =
      t < 2.58 ? 110.0 :   // A2 energetic hook
      t < 7.22 ? 87.31 :   // F2 /graph stall
      t < 12.60 ? 98.0 :   // G2 breakdown reveal
      t < 16.92 ? 110.0 :  // A2 free Li+ flow
      t < 19.12 ? 82.41 :  // E2 tension climbing -> forced charge!
      t < 24.30 ? 73.42 :  // D2 danger / separator threat
      110.0;               // A2 returns seamlessly to match t=0!

    const energy =
      t < 1.56 ? 1.04 :
      t < 2.58 ? 0.90 :
      t < 7.22 ? 0.80 :
      t < 12.60 ? 0.88 :
      t < 16.92 ? 0.96 :
      t < 17.85 ? 1.00 :
      t < 19.12 ? 1.20 :
      t < 24.30 ? 0.88 :
      1.02;

    const rawBass = Math.sin(2 * Math.PI * root * t) * 0.11 + Math.sin(2 * Math.PI * root * 2 * t) * 0.032;
    const bass = bassFlt.lp(rawBass, 0.068) * gEnv * energy;

    const stepIdx = Math.floor(t / subStep);
    const stepPos = (t % subStep) / subStep;
    const sc = (t >= 2.58 && t < 7.22) || (t >= 16.92 && t < 19.12) ? scaleF : scaleA;
    const pat = [0, 3, 2, 4, 1, 5, 2, 3];
    const fNote = sc[pat[stepIdx % pat.length]];
    const pluck = (Math.sin(2 * Math.PI * fNote * t) + 0.18 * Math.sin(2 * Math.PI * fNote * 2 * t)) * Math.exp(-stepPos * 11);

    let kick = 0;
    if (stepIdx % 4 === 0 && !(t >= 19.08 && t < 19.28)) {
      const kd = stepPos * subStep;
      kick = Math.sin(2 * Math.PI * (86 * Math.exp(-kd * 25) + 44) * kd) * Math.exp(-kd * 21) * 0.125;
    }
    const hat = stepIdx % 2 === 1 ? bedFlt.hp(rand(), 0.78) * Math.exp(-stepPos * 26) * 0.015 : 0;

    // Rising tension drone straight into Vacuum Beat (17.85 -> 19.12s)
    const riser =
      t >= 17.85 && t < 19.12
        ? Math.sin(2 * Math.PI * (180 + (t - 17.85) * 320) * t) * 0.055 * ((t - 17.85) / 1.27) * vac
        : 0;

    // Subtle looping charge hum bridging Shot 7 tail cleanly back into Frame 0 turbo surge!
    const loopRiser =
      t >= 27.60 && t <= DURATION + 0.15
        ? Math.sin(2 * Math.PI * (220 + (t - 27.60) * 140) * t) * 0.032 * clamp((t - 27.60) / 0.70, 0, 1) * padFade
        : 0;

    const p = pluck * 0.038 * energy * gEnv;
    const k = kick * energy * gEnv;
    const h = hat * gEnv;
    mRawL[i] = bass + p + k + h + riser + loopRiser;
    mRawR[i] = bass + p * 0.88 + k + h * 0.84 + riser * 0.9 + loopRiser;
  }

  // --- 2. Cinema 3-Layer Foley SFX ---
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
  addWhip(2.50, 'air', 1.06, 1);
  addWhip(7.14, 'sub', 0.94, -1);
  addWhip(12.52, 'cloth', 1.04, 1);
  addWhip(16.84, 'air', 1.18, -1);
  addWhip(24.22, 'sub', 1.00, 1);

  // Shot 1: Turbo charge hum (0.00 -> 1.54s) + 80% Barrier Slam Thud (1.56s)!
  {
    const f = makeFilter();
    addSfx(0.0, 1.54, 0.0, (dt, u) => {
      const hum = Math.sin(2 * Math.PI * (240 + u * 480) * dt) * 0.055 + Math.sin(2 * Math.PI * (480 + u * 960) * dt) * 0.025;
      const air = f.lp(rand(), 0.14 + u * 0.18) * 0.048;
      return (hum + air) * (u > 0.95 ? (1 - u) / 0.05 : 1);
    });
    addSfx(1.56, 0.44, 0.0, (dt) => {
      const snap = f.hp(rand(), 0.60) * Math.exp(-dt * 85) * 0.42;
      const body = (Math.sin(2 * Math.PI * 260 * dt) * 0.22 + Math.sin(2 * Math.PI * 520 * dt) * 0.11) * Math.exp(-dt * 16);
      const sub = Math.sin(2 * Math.PI * (96 * Math.exp(-dt * 16) + 42) * dt) * Math.exp(-dt * 10) * 0.52;
      return (snap + body + sub) * 0.80;
    });
  }

  // Shot 2: /graph CC-CV ticks (2.58..6.73s: fast 0->80%, then slowing down!)
  const graphTicks = [0.22, 0.36, 0.50, 0.64, 0.78, 0.92, 1.06, 1.22, 1.40, 1.62, 1.85, 2.25, 2.75, 3.30, 3.88];
  graphTicks.forEach((gt, i) => {
    const f = gt < 1.85 ? 520 + i * 85 : 340 - (i - 10) * 32;
    addSfx(2.58 + gt, 0.055, 0.0, (dt) => Math.sin(2 * Math.PI * f * dt) * Math.exp(-dt * 64) * 0.068);
  });

  // Shot 3: Rear glass servo (7.45s) + Laser Cutaway Sweep (9.22s) + 4 breakdown clicks
  {
    const f = makeFilter();
    addSfx(7.45, 0.46, 0.0, (dt, u) => (f.lp(rand(), 0.18) * 0.18 + Math.sin(2 * Math.PI * (180 + 240 * u) * dt) * 0.07) * Math.sin(Math.PI * u) * 0.70);
    addSfx(9.22, 0.72, 0.0, (dt, u) => (Math.sin(2 * Math.PI * (340 + 580 * u) * dt) * 0.09 + f.hp(rand(), 0.72) * 0.06) * Math.sin(Math.PI * u));
    for (let k = 0; k < 4; k++) {
      addSfx(9.40 + k * 0.18, 0.10, -0.2 + k * 0.15, (dt) => f.hp(rand(), 0.78) * Math.exp(-dt * 120) * 0.16 + Math.sin(2 * Math.PI * (620 + k * 140) * dt) * Math.exp(-dt * 45) * 0.07);
    }
  }

  // Shot 4: Li+ intercalation soft magnetic lock chimes (12.8..16.5s)
  for (let k = 0; k < 10; k++) {
    const tk = 12.85 + k * 0.36;
    const p = -0.35 + (k % 3) * 0.35;
    addSfx(tk, 0.12, p, (dt) => Math.sin(2 * Math.PI * (880 + (k % 4) * 140) * dt) * Math.exp(-dt * 38) * 0.055);
  }

  // Shot 5: Crowd congestion jitter clicks during forced charge (17.85 -> 19.08s)
  for (let k = 0; k < 7; k++) {
    const tk = 17.90 + k * 0.17;
    const f = makeFilter();
    addSfx(tk, 0.07, -0.2 + (k % 2) * 0.4, (dt) => f.hp(rand(), 0.68) * Math.exp(-dt * 110) * 0.14 + Math.sin(2 * Math.PI * (320 + k * 55) * dt) * Math.exp(-dt * 50) * 0.06);
  }

  // HERO DENDRITE HITSTOP right after 105 ms Vacuum Beat (19.225s)!
  // 3-LAYER: metallic crystalline crackle + electric arc snap + sub-warning thud!
  {
    const f = makeFilter();
    addSfx(19.225, 0.68, 0.0, (dt) => {
      const crack = f.hp(rand(), 0.68) * Math.exp(-dt * 72) * 0.56;
      const crystal = (
        Math.sin(2 * Math.PI * 2680 * dt) * 0.15 +
        Math.sin(2 * Math.PI * 3890 * dt) * 0.12 +
        Math.sin(2 * Math.PI * 5240 * dt) * 0.09
      ) * Math.exp(-dt * 14);
      const arcMod = 0.5 + 0.5 * Math.sin(2 * Math.PI * 64 * dt);
      const arc = Math.sin(2 * Math.PI * (1420 + 680 * arcMod) * dt) * Math.exp(-dt * 11) * 0.14 * (dt < 0.28 ? 1 : 0.35);
      const sub = Math.sin(2 * Math.PI * (42 + 54 * Math.exp(-dt * 17)) * dt) * Math.exp(-dt * 6.8) * 0.64;
      return (crack + crystal + arc + sub) * 0.92;
    });
    [20.25, 21.45, 22.60, 23.55].forEach((tz, i) => {
      const fz = makeFilter();
      addSfx(tz, 0.16, (i % 2 ? 0.25 : -0.25), (dt) => (fz.hp(rand(), 0.78) * 0.12 + Math.sin(2 * Math.PI * 2900 * dt) * 0.05) * Math.exp(-dt * 32));
    });
  }

  // Shot 7: Visual CTA Card subtle toggle chimes + seamless recharge reset whoosh!
  addSfx(24.65, 0.22, -0.35, (dt) => Math.sin(2 * Math.PI * 587.33 * dt) * Math.exp(-dt * 18) * 0.10);
  addSfx(26.15, 0.24, 0.35, (dt) => Math.sin(2 * Math.PI * 783.99 * dt) * Math.exp(-dt * 16) * 0.10);
  {
    const f = makeFilter();
    addSfx(27.55, 0.75, 0.0, (dt, u) => {
      const hum = Math.sin(2 * Math.PI * (170 + u * 70) * dt) * 0.04;
      const air = f.lp(rand(), 0.10 + u * 0.06) * 0.03;
      return (hum + air) * Math.sin(Math.min(1, u / 0.25) * (Math.PI / 2));
    });
  }

  // Apply Circular Wrap-Around on Music & SFX tails (zero clicks/pops at t=DURATION -> t=0!)
  const mWrap = wrapTailIntoHead(mRawL, mRawR, TOTAL, 240);
  const sWrap = wrapTailIntoHead(sRawL, sRawR, TOTAL, 240);
  const mL = mWrap.outL;
  const mR = mWrap.outR;
  const sL = sWrap.outL;
  const sR = sWrap.outR;

  // Separate Music+SFX Stem
  const stemL = new Float32Array(TOTAL);
  const stemR = new Float32Array(TOTAL);
  for (let i = 0; i < TOTAL; i++) {
    stemL[i] = mL[i] * 0.78 + sL[i] * 0.86;
    stemR[i] = mR[i] * 0.78 + sR[i] * 0.86;
  }

  // Master Mix (VO + sidechain-ducked music + vacuum-gated SFX)
  const MUSIC_GAIN = 1.28;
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
  const seamStep = measureCircularSeamStep(rawMixL, rawMixR);

  const tmpStem = path.join(EP_ROOT, '.tmp-stem-v3.wav');
  const tmpMaster = path.join(EP_ROOT, '.tmp-master-v3.wav');
  writeWavStereo(tmpStem, stemL, stemR, 0.92);
  writeWavStereo(tmpMaster, rawMixL, rawMixR, 0.88);

  const stemPass = loudnormTwoPass(tmpStem, STEM_OUT, -14.0, -2.0);
  const masterPass = loudnormTwoPass(tmpMaster, MASTER_OUT, -14.0, -2.2);

  fs.rmSync(tmpStem, { force: true });
  fs.rmSync(tmpMaster, { force: true });

  console.log(`Frame-locked duration: ${LOCK.totalFrames} frames @ ${LOCK.fps}fps = ${DURATION.toFixed(6)}s (${TOTAL} samples)`);
  console.log(`VO active RMS: ${voActiveDb.toFixed(1)} dBFS | Ducked music RMS: ${musicDuckDb.toFixed(1)} dBFS | VO-over-music: +${voOverMusicDb.toFixed(2)} dB`);
  console.log(`Circular seam step (pre-loudnorm): ${seamStep}`);
  console.log(`Stem: ${STEM_OUT} (${(fs.statSync(STEM_OUT).size / 1024 / 1024).toFixed(2)} MB) raw I=${stemPass?.input_i} LUFS`);
  console.log(`Master: ${MASTER_OUT} (${(fs.statSync(MASTER_OUT).size / 1024 / 1024).toFixed(2)} MB) raw I=${masterPass?.input_i} LUFS`);

  return { stemPath: STEM_OUT, masterPath: MASTER_OUT, voOverMusicDb: Number(voOverMusicDb.toFixed(2)), seamStep };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  generateAllAudio();
}
