// Cinema-grade Music + 3-Layer Foley SFX stem generator for Hari 3 (NO VO/TTS!).
// Reads config/config.json as single source of truth for duration, vacuum windows, BPM, and SFX events.
// Outputs normalized 48 kHz stereo stem: output/stem-musik-sfx.wav (~ -14 LUFS, TP <= -1.5 dBTP).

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
const ROOT = path.resolve(__dirname, '..');
const CFG_PATH = path.join(ROOT, 'config', 'config.json');
const RAW_WAV = path.join(ROOT, '.tmp-stem-raw.wav');
const STEM_OUT = path.join(ROOT, 'stem-musik-sfx-final.wav');
const STEM_MIRROR = path.join(ROOT, 'output', 'stem-musik-sfx-final.wav');

const clamp = (x, a = -1, b = 1) => Math.min(b, Math.max(a, x));
const lerpLocal = (a, b, u) => a + (b - a) * u;

let seed = 0x52a19d3b;
function rand() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return (seed / 4294967296) * 2 - 1;
}
function rand01() {
  return (rand() + 1) * 0.5;
}

function makeFilter() {
  let lp1 = 0;
  let lp2 = 0;
  let hp = 0;
  let prev = 0;
  return {
    lp(x, a) {
      lp1 += a * (x - lp1);
      return lp1;
    },
    lp2(x, a) {
      lp1 += a * (x - lp1);
      lp2 += a * (lp1 - lp2);
      return lp2;
    },
    hp(x, a) {
      hp = a * (hp + x - prev);
      prev = x;
      return hp;
    },
    bp(x, aLo, aHi) {
      return this.lp(this.hp(x, aHi), aLo);
    },
  };
}

function writeWavStereo(outPath, left, right, sampleRate) {
  const dataBytes = left.length * 4;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);
  let off = 44;
  for (let i = 0; i < left.length; i++) {
    const l = Math.tanh(left[i] * 0.85);
    const r = Math.tanh(right[i] * 0.85);
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(l * 32767))), off);
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(r * 32767))), off + 2);
    off += 4;
  }
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, buf);
}

export function generateStem(outPath = STEM_OUT) {
  const cfg = JSON.parse(fs.readFileSync(CFG_PATH, 'utf8'));
  const SR = cfg.audio.sampleRate || 48000;
  const FPS = cfg.video.fps || 30;
  const locked = computeFrameLockedDuration(cfg.video.duration, FPS, SR);
  const DURATION = locked.exactDurationSec;
  const TOTAL = locked.exactAudioSamples;
  const WRAP_PAD_SAMPLES = Math.round((cfg.audio.circularWrapPadSec ?? 1.2) * SR);
  const GEN_TOTAL = TOTAL + WRAP_PAD_SAMPLES;
  const VACUUM_WINDOWS = cfg.audio.vacuumWindows || [];
  const SFX_EVENTS = cfg.sfxEvents || [];
  const BPM = cfg.audio.bpm || 127.5089;
  const sById = Object.fromEntries((cfg.shots || []).map((s) => [s.id, s]));
  const tS1End = sById.s01_hook_follow?.end ?? 2.74;
  const tS3End = sById.s03_not_seasoning?.end ?? 9.28;
  const tS5End = sById.s05_home_stove?.end ?? 12.18;
  const tS4End = sById.s04_jet_300c?.end ?? 16.86;
  const tS6End = sById.s06a_prep_toss?.end ?? 18.52;
  const tS7End = sById.s07_hero_ignition?.end ?? 21.14;
  const tS8End = sById.s08_wok_hei_smoke?.end ?? 22.90;
  const tS9End = sById.s09_breakdown_heat?.end ?? 25.10;
  const vacStart = VACUUM_WINDOWS[0]?.[0] ?? 18.43;
  const pckStart = (cfg.audio.sfxPocket?.start ?? vacStart) - 0.02;
  const pckEnd = (cfg.audio.sfxPocket?.end ?? tS6End) + 0.06;

  // Render extended buffer so SFX/reverb tail past DURATION wraps seamlessly back to t=0!
  const left = new Float32Array(GEN_TOTAL);
  const right = new Float32Array(GEN_TOTAL);

  const vacuumEnv = (t) => {
    for (const [a, b, depth] of VACUUM_WINDOWS) {
      if (t >= a && t <= b) {
        const fi = clamp((t - a) / 0.018, 0, 1);
        const fo = clamp((b - t) / 0.008, 0, 1);
        return 1.0 - depth * Math.min(fi, fo);
      }
    }
    return 1.0;
  };

  const mix = (idx, l, r) => {
    if (idx >= 0 && idx < GEN_TOTAL) {
      left[idx] += l;
      right[idx] += r;
    }
  };

  const addPanned = (tStart, dur, pan, fn) => {
    const i0 = Math.max(0, Math.floor(tStart * SR));
    const i1 = Math.min(GEN_TOTAL, Math.floor((tStart + dur) * SR));
    const p = clamp(pan, -1, 1);
    const gl = Math.cos(((p + 1) * Math.PI) / 4);
    const gr = Math.sin(((p + 1) * Math.PI) / 4);
    for (let i = i0; i < i1; i++) {
      const dt = (i - i0) / SR;
      const v = fn(dt, Math.min(1, dt / Math.max(1e-4, dur)));
      mix(i, v * gl, v * gr);
    }
  };

  // =========================================================================
  // 1. Cinematic Dusk-Kitchen Rhythm Underscore (exact 60-beat seamless loop!)
  //    NO fade-out at DURATION so music flows continuously across loop seam!
  // =========================================================================
  const beatDur = 60 / BPM;
  const subStep = beatDur / 2;
  const scale = [146.83, 174.61, 196.0, 220.0, 261.63, 293.66];
  const pattern = [0, 3, 2, 4, 0, 2, 5, 3];
  const bedFlt = makeFilter();

  for (let i = 0; i < TOTAL; i++) {
    const t = i / SR;
    const vac = vacuumEnv(t);
    const pocketDuck = (t >= pckStart && t <= pckEnd) ? 0.28 : 1.0;
    const env = vac * pocketDuck;

    const root =
      t < tS3End ? 73.42 : // D2 Hook / Gerobak / Bumbu debunk
      t < tS5End ? 65.41 : // C2 Flat home stove contrast
      t < tS4End ? 87.31 : // F2 Jet burner heat climb
      t < tS6End ? 82.41 : // E2 Rising toss tension
      t < tS8End ? 73.42 : // D2 Hero Wok Hei groove
      t < tS9End ? 65.41 : // C2 Crisp Breakdown analysis
      73.42;               // D2 Loop surge matching Hook D2!

    const intensity =
      t < tS1End ? 0.88 :
      t < tS3End ? 0.72 :
      t < tS5End ? 0.42 : // flat & drained on home stove shot
      t < tS4End ? 0.96 :
      t < vacStart ? 0.84 + 0.34 * ((t - tS4End) / Math.max(0.1, vacStart - tS4End)) :
      t < tS7End ? 1.00 :
      t < tS8End ? 0.90 :
      t < tS9End ? 0.68 :
      lerpLocal(0.76, 0.88, clamp((t - tS9End) / Math.max(0.1, DURATION - tS9End), 0, 1));

    const stepIdx = Math.floor(t / subStep);
    const stepPos = (t % subStep) / subStep;
    const kDt = stepPos * subStep;

    const bass = (Math.sin(2 * Math.PI * root * t) * 0.085 + Math.sin(2 * Math.PI * root * 2 * t) * 0.022) * (0.65 + 0.35 * Math.exp(-stepPos * 4.2)) * intensity * env;

    let kick = 0;
    if (stepIdx % 2 === 0 && !(t >= tS3End && t < tS5End && stepIdx % 4 === 2)) {
      kick = Math.sin(2 * Math.PI * (110 * Math.exp(-kDt * 24) + 46) * kDt) * Math.exp(-kDt * 18) * 0.125 * intensity * env;
    }

    const nFreq = scale[pattern[stepIdx % pattern.length]];
    const pluck = (Math.sin(2 * Math.PI * nFreq * t) * 0.7 + Math.sin(2 * Math.PI * nFreq * 2 * t) * 0.25) * Math.exp(-stepPos * 9.5) * 0.044 * intensity * env;

    let tek = 0;
    if (t < tS3End || t >= tS5End) {
      if (stepIdx % 4 === 1 || stepIdx % 8 === 7) {
        tek = (Math.sin(2 * Math.PI * 860 * kDt) * 0.55 + Math.sin(2 * Math.PI * 1490 * kDt) * 0.35) * Math.exp(-kDt * 58) * 0.026 * intensity * env;
      }
    }

    const hat = bedFlt.hp(rand(), 0.74) * Math.exp(-stepPos * 28) * 0.018 * intensity * env;

    mix(i, bass + kick + pluck * 1.05 + tek + hat, bass + kick + pluck * 0.90 + tek * 0.85 + hat * 1.1);
  }

  // =========================================================================
  // 2. Cinema-Grade 3-Layer Culinary Foley (Transient + Body + Sub-Bass)
  // =========================================================================
  for (const ev of SFX_EVENTS) {
    const f1 = makeFilter();
    const f2 = makeFilter();
    const g = ev.gain ?? 0.8;

    if (ev.type === 'flame_whoosh_big' || ev.type === 'hero_flame_roar') {
      const hero = ev.type === 'hero_flame_roar';
      addPanned(ev.t, ev.dur, ev.pan || 0, (dt, u) => {
        // Layer 1: Crisp ignition crackle transient (2-8 kHz)
        const crackle = f1.hp(rand(), 0.62) * Math.exp(-dt * (hero ? 24 : 32)) * (hero ? 0.68 : 0.48);
        // Layer 2: Turbulent rolling flame body (bandpassed roaring sweep)
        const swell = Math.sin(Math.PI * Math.pow(u, hero ? 0.28 : 0.35));
        const mod = 0.76 + 0.28 * Math.sin(dt * 19.0) + 0.14 * Math.sin(dt * 31.0);
        const body = f2.lp2(rand(), 0.045 + 0.085 * swell) * swell * mod * (hero ? 1.55 : 1.12);
        // Layer 3: Deep chest-thump ignition sub-bass (48-82 Hz)
        const sub = Math.sin(2 * Math.PI * (82 * Math.exp(-dt * 9) + 46) * dt) * Math.exp(-dt * (hero ? 3.8 : 5.2)) * (hero ? 0.66 : 0.48);
        return (crackle + body + sub) * g;
      });
    } else if (ev.type === 'flame_puff') {
      addPanned(ev.t, ev.dur, ev.pan || 0, (dt, u) => {
        const env = Math.sin(Math.PI * Math.pow(u, 0.42));
        const tr = f1.hp(rand(), 0.58) * Math.exp(-dt * 38) * 0.26;
        const body = f2.lp(rand(), 0.09 + 0.06 * env) * env * 0.62;
        const sub = Math.sin(2 * Math.PI * 66 * dt) * Math.exp(-dt * 10) * 0.24;
        return (tr + body + sub) * g;
      });
    } else if (ev.type === 'oil_sizzle' || ev.type === 'hero_sizzle_bed') {
      const hero = ev.type === 'hero_sizzle_bed';
      // Pre-compute deterministic crackle pop timestamps
      const pops = [];
      const popCount = Math.floor(ev.dur * (hero ? 42 : 24));
      for (let k = 0; k < popCount; k++) pops.push(rand01() * ev.dur);
      pops.sort((a, b) => a - b);
      let pIdx = 0;

      addPanned(ev.t, ev.dur, ev.pan || 0, (dt, u) => {
        const env = Math.min(1, u / 0.08) * (u > 0.72 ? (1 - u) / 0.28 : 1);
        // Layer 1: High-freq random grease micro-pops
        let pop = 0;
        while (pIdx < pops.length && dt > pops[pIdx] + 0.015) pIdx++;
        if (pIdx < pops.length && dt >= pops[pIdx]) {
          const pd = dt - pops[pIdx];
          pop = Math.exp(-pd * 320) * (0.45 + 0.4 * Math.sin(pd * 5200));
        }
        // Layer 2: Crisp sizzling hiss bed (2-7 kHz)
        const hiss = f1.hp(rand(), 0.48) * (0.20 + 0.08 * Math.sin(dt * 14)) * (hero ? 1.15 : 0.78);
        // Layer 3: Subtle warm wok-steel body resonance
        const steel = f2.lp(rand(), 0.03) * 0.14;
        return (pop * 0.34 + hiss + steel) * env * g;
      });
    } else if (ev.type === 'wok_toss_clink') {
      addPanned(ev.t, ev.dur, ev.pan || 0, (dt) => {
        const tr = f1.hp(rand(), 0.55) * Math.exp(-dt * 120) * 0.40;
        const m1 = Math.sin(2 * Math.PI * 336 * dt) * Math.exp(-dt * 18) * 0.26;
        const m2 = Math.sin(2 * Math.PI * 618 * dt) * Math.exp(-dt * 24) * 0.18;
        const m3 = Math.sin(2 * Math.PI * 1140 * dt) * Math.exp(-dt * 34) * 0.12;
        const sub = Math.sin(2 * Math.PI * 92 * dt) * Math.exp(-dt * 22) * 0.32;
        return (tr + m1 + m2 + m3 + sub) * g;
      });
    } else if (ev.type === 'rice_land_wok') {
      addPanned(ev.t, ev.dur, ev.pan || 0, (dt, u) => {
        // Granular patter of rice grains raining across oiled carbon steel
        const env = Math.sin(Math.PI * Math.pow(u, 0.48));
        const patter = f1.bp(rand(), 0.35, 0.42) * (0.55 + 0.45 * Math.sin(dt * 165)) * env * 0.78;
        const thump = Math.sin(2 * Math.PI * 125 * dt) * Math.exp(-dt * 16) * 0.18;
        const sizz = f2.hp(rand(), 0.60) * env * 0.18;
        return (patter + thump + sizz) * g;
      });
    } else if (ev.type === 'jet_hum' || ev.type === 'jet_blast_low') {
      const blast = ev.type === 'jet_blast_low';
      addPanned(ev.t, ev.dur, 0, (dt, u) => {
        const env = Math.min(1, u / 0.10) * Math.min(1, (1 - u) / 0.12);
        const vac = vacuumEnv(ev.t + dt);
        const rush = f1.lp(f2.hp(rand(), 0.12), blast ? 0.18 : 0.11) * (blast ? 0.56 : 0.30);
        const rumble = (Math.sin(2 * Math.PI * 68 * dt) * 0.08 + Math.sin(2 * Math.PI * 136 * dt) * 0.03) * (blast ? 1.5 : 0.8);
        return (rush + rumble) * env * vac * g;
      });
    } else if (ev.type === 'weak_simmer') {
      addPanned(ev.t, ev.dur, 0, (dt, u) => {
        const env = Math.min(1, u / 0.1) * Math.min(1, (1 - u) / 0.12);
        const hiss = f1.lp(rand(), 0.08) * 0.18;
        const blip = Math.pow(Math.max(0, Math.sin(dt * 8.5 + Math.sin(dt * 2.1))), 14) * Math.sin(2 * Math.PI * 340 * dt) * 0.09;
        return (hiss + blip) * env * g;
      });
    } else if (ev.type === 'oil_mist_riser') {
      addPanned(ev.t, ev.dur, 0, (dt, u) => {
        const vac = vacuumEnv(ev.t + dt);
        const rise = Math.pow(u, 1.85);
        const air = f1.lp(rand(), 0.14 + 0.42 * u) * 0.58;
        const tone = Math.sin(2 * Math.PI * (180 + 520 * rise) * dt) * 0.12;
        return (air + tone) * rise * vac * g;
      });
    } else if (ev.type === 'wok_hei_shimmer') {
      addPanned(ev.t, ev.dur, 0, (dt, u) => {
        const env = Math.sin(Math.PI * Math.pow(u, 0.35));
        const ch = (Math.sin(2 * Math.PI * 587.33 * dt) * 0.12 + Math.sin(2 * Math.PI * 880 * dt) * 0.08 + Math.sin(2 * Math.PI * 1174.66 * dt) * 0.05) * Math.exp(-dt * 2.6);
        const air = f1.hp(rand(), 0.65) * env * 0.12;
        return (ch + air) * g;
      });
    } else if (ev.type === 'whip_air') {
      const p = ev.pitch || 1.0;
      addPanned(ev.t, ev.dur, (ev.dir || 1) * 0.25, (dt, u) => {
        const wind = f1.lp(rand(), 0.18 + 0.34 * u) * 0.48;
        const sw = Math.sin(2 * Math.PI * (240 + 480 * u) * p * dt) * 0.10;
        return (wind + sw) * Math.sin(Math.PI * u) * g;
      });
    } else if (ev.type === 'whip_cloth') {
      const p = ev.pitch || 1.0;
      addPanned(ev.t, ev.dur, (ev.dir || -1) * 0.2, (dt, u) => {
        const soft = f1.lp(rand(), 0.09 + 0.14 * u) * 0.52;
        const body = Math.sin(2 * Math.PI * (145 + 190 * u) * p * dt) * 0.11;
        return (soft + body) * Math.sin(Math.PI * u) * g;
      });
    } else if (ev.type === 'sub_whoosh') {
      addPanned(ev.t, ev.dur, (ev.dir || 1) * 0.15, (dt, u) => {
        const sub = Math.sin(2 * Math.PI * (92 - 46 * u) * dt) * Math.exp(-dt * 10) * 0.38;
        const air = f1.lp(rand(), 0.11) * Math.sin(Math.PI * u) * 0.22;
        return (sub + air) * g;
      });
    } else if (ev.type === 'temp_rise_tick') {
      const steps = 10;
      for (let k = 0; k < steps; k++) {
        const tk = ev.t + (k / steps) * ev.dur;
        const pf = 520 + k * 70;
        addPanned(tk, 0.055, ev.pan || 0.1, (dt) => Math.sin(2 * Math.PI * pf * dt) * Math.exp(-dt * 68) * 0.14 * g);
      }
    } else if (ev.type === 'alert_punch') {
      addPanned(ev.t, ev.dur, 0, (dt) => {
        const tr = f1.hp(rand(), 0.58) * Math.exp(-dt * 120) * 0.25;
        const chord = (Math.sin(2 * Math.PI * 440 * dt) * 0.16 + Math.sin(2 * Math.PI * 659.25 * dt) * 0.12) * Math.exp(-dt * 8.5);
        const sub = Math.sin(2 * Math.PI * (112 * Math.exp(-dt * 12) + 52) * dt) * Math.exp(-dt * 11) * 0.44;
        return (tr + chord + sub) * g;
      });
    } else if (ev.type === 'ui_tick' || ev.type === 'breakdown_tick' || ev.type === 'cta_pop') {
      const p = ev.pitch || 1.0;
      addPanned(ev.t, ev.dur, ev.pan || 0, (dt) => {
        const click = f1.hp(rand(), 0.68) * Math.exp(-dt * 170) * 0.20;
        const pop = Math.sin(2 * Math.PI * (440 * p + 220 * Math.exp(-dt * 42)) * dt) * Math.exp(-dt * 30) * 0.20;
        const sub = Math.sin(2 * Math.PI * 120 * dt) * Math.exp(-dt * 38) * 0.14;
        return (click + pop + sub) * g;
      });
    }
  }

  // Circular Wrap-Around: fold SFX/reverb tail past DURATION back into t=0 with raised-cosine de-click!
  const { outL, outR } = wrapTailIntoHead(left, right, TOTAL, 240);
  const seamStep = measureCircularSeamStep(outL, outR);
  writeWavStereo(RAW_WAV, outL, outR, SR);
  console.log(`  circular seam step (raw stem): ${seamStep}`);

  // Two-pass loudnorm via FFmpeg so stem hits exact ~ -14 LUFS & TP <= -1.5 dBTP!
  const targetI = cfg.audio.targetLUFS ?? -14.0;
  const targetTP = cfg.audio.normTruePeakDb ?? -2.2;
  const pass1 = spawnSync(
    'ffmpeg',
    ['-y', '-hide_banner', '-i', RAW_WAV, '-af', `loudnorm=I=${targetI}:TP=${targetTP}:LRA=10:print_format=json`, '-f', 'null', '-'],
    { encoding: 'utf8' }
  );
  let af = `loudnorm=I=${targetI}:TP=${targetTP}:LRA=10`;
  const m = (pass1.stderr || '').match(/\{[\s\S]*?"output_thresh"[\s\S]*?\}/);
  if (m) {
    try {
      const stats = JSON.parse(m[0]);
      af = `loudnorm=I=${targetI}:TP=${targetTP}:LRA=10:measured_I=${stats.input_i}:measured_TP=${stats.input_tp}:measured_LRA=${stats.input_lra}:measured_thresh=${stats.input_thresh}:offset=${stats.target_offset}:linear=true`;
    } catch {
      // Fallback to single-pass loudnorm
    }
  }
  const pass2 = spawnSync(
    'ffmpeg',
    ['-y', '-v', 'error', '-i', RAW_WAV, '-af', af, '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', outPath],
    { encoding: 'utf8' }
  );
  fs.rmSync(RAW_WAV, { force: true });
  if (pass2.status !== 0) {
    throw new Error(`FFmpeg stem normalization failed: ${pass2.stderr}`);
  }
  // Keep output/stem-musik-sfx.wav mirrored so any legacy preview script stays consistent
  if (path.resolve(outPath) !== path.resolve(STEM_MIRROR)) {
    fs.mkdirSync(path.dirname(STEM_MIRROR), { recursive: true });
    fs.copyFileSync(outPath, STEM_MIRROR);
  }
  const bytes = fs.statSync(outPath).size;
  return { outPath, duration: DURATION, sampleRate: SR, bytes };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const info = generateStem();
  console.log(`Generated stem: ${info.outPath} (${info.duration}s, ${info.sampleRate} Hz, ${(info.bytes / 1024 / 1024).toFixed(2)} MB)`);
}
