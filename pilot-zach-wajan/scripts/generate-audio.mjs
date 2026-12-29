// Cinema-grade V2 audio engine for pilot-zach-wajan:
// - Mixes prosody-tuned Indonesian VO (audio/vo_v2_timed.wav, 22.332s)
// - Implements 80-110ms Pre-Impact Vacuum Beats right before hero impacts (Rule 5.2)
// - Builds 3-layer foley (Sharp Transient + Inharmonic Material Body + Sub-Bass Weight)
// - Adds dynamic tension music arc with riser, drops, and crisp ending (zero dead tail!)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DURATION, SFX_EVENTS } from '../src/shots.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SAMPLE_RATE = 48000;
const TOTAL_SAMPLES = Math.ceil(DURATION * SAMPLE_RATE);

const VO_V2_PATH = path.join(ROOT, 'audio', 'vo_v2_timed.wav');
const MIX_OUT = path.join(ROOT, 'output', 'audio-v2.wav');

const clamp = (x, a = -1, b = 1) => Math.min(b, Math.max(a, x));

let seed = 0x71c9e30d;
function rand() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return (seed / 4294967296) * 2 - 1;
}

function readWavMono48k(wavPath) {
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
  return out;
}

function writeWavStereo48k(outPath, left, right) {
  const dataBytes = left.length * 4;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SAMPLE_RATE, 24);
  buf.writeUInt32LE(SAMPLE_RATE * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);
  let offset = 44;
  for (let i = 0; i < left.length; i++) {
    // Smooth warm soft-clip limiter preventing harsh digital peaks
    const l = Math.tanh(left[i] * 0.94);
    const r = Math.tanh(right[i] * 0.94);
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(l * 32767))), offset);
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(r * 32767))), offset + 2);
    offset += 4;
  }
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, buf);
}

// Simple 1-pole resonant bandpass/lowpass helpers for realistic gritty foley layers
function makeFilter() {
  let lp = 0;
  let hp = 0;
  let prev = 0;
  return {
    lp(x, a) {
      lp += a * (x - lp);
      return lp;
    },
    hp(x, a) {
      hp = a * (hp + x - prev);
      prev = x;
      return hp;
    },
  };
}

// Pre-Impact Vacuum Beat multiplier: dips music & air sharply for 100ms right before hero impacts!
function vacuumEnv(t) {
  // Vacuum 1: 12.04s -> 12.155s before skillet CLANG at 12.16s
  if (t >= 12.04 && t <= 12.155) {
    const fadeIn = clamp((t - 12.04) / 0.025, 0, 1);
    const fadeOut = clamp((12.155 - t) / 0.012, 0, 1);
    return 1.0 - 0.94 * Math.min(fadeIn, fadeOut);
  }
  // Vacuum 2: 17.55s -> 17.635s before thin pot PIERCE at 17.64s
  if (t >= 17.55 && t <= 17.635) {
    const fadeIn = clamp((t - 17.55) / 0.022, 0, 1);
    const fadeOut = clamp((17.635 - t) / 0.010, 0, 1);
    return 1.0 - 0.92 * Math.min(fadeIn, fadeOut);
  }
  return 1.0;
}

export function generateAudioWav(outPath = MIX_OUT) {
  const left = new Float32Array(TOTAL_SAMPLES);
  const right = new Float32Array(TOTAL_SAMPLES);

  let vo = null;
  if (fs.existsSync(VO_V2_PATH)) {
    const rawVo = readWavMono48k(VO_V2_PATH);
    vo = new Float32Array(TOTAL_SAMPLES);
    let peak = 0;
    const len = Math.min(rawVo.length, TOTAL_SAMPLES);
    for (let i = 0; i < len; i++) {
      vo[i] = rawVo[i];
      peak = Math.max(peak, Math.abs(vo[i]));
    }
    const g = peak > 0 ? 0.88 / peak : 1.0;
    for (let i = 0; i < len; i++) vo[i] *= g;
  }

  // Smooth VO ducking envelope (+6 to +9 dB dialog dominance over music bed)
  const voDuck = new Float32Array(TOTAL_SAMPLES);
  voDuck.fill(1.0);
  if (vo) {
    let env = 0;
    for (let i = 0; i < TOTAL_SAMPLES; i++) {
      const a = Math.abs(vo[i]);
      env = a > env ? env + (a - env) * 0.018 : env + (a - env) * 0.00055;
      const speaking = clamp((env - 0.016) / 0.045, 0, 1);
      voDuck[i] = 1.0 - 0.68 * speaking;
    }
  }

  const mix = (idx, l, r) => {
    if (idx >= 0 && idx < TOTAL_SAMPLES) {
      left[idx] += l;
      right[idx] += r;
    }
  };

  const addPanned = (tStart, dur, pan, fn) => {
    const i0 = Math.max(0, Math.floor(tStart * SAMPLE_RATE));
    const i1 = Math.min(TOTAL_SAMPLES, Math.floor((tStart + dur) * SAMPLE_RATE));
    const p = clamp(pan, -1, 1);
    const gl = Math.cos(((p + 1) * Math.PI) / 4);
    const gr = Math.sin(((p + 1) * Math.PI) / 4);
    for (let i = i0; i < i1; i++) {
      const dt = (i - i0) / SAMPLE_RATE;
      const v = fn(dt, dt / dur);
      mix(i, v * gl, v * gr);
    }
  };

  // --- 1. Modern Driving Tension Underscore (Narrative Arc: Hook pulse -> Twist tension -> Vacuum drop -> CTA lift) ---
  const bpm = 126;
  const beatDur = 60 / bpm;
  const subStep = beatDur / 2; // crisp 8th-note driving plucks
  const scaleD = [146.83, 174.61, 196.0, 220.0, 261.63, 293.66]; // D minor tension
  const bedFlt = makeFilter();

  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const fadeIn = Math.min(1, t / 0.12);
    const fadeOut = t > DURATION - 0.24 ? Math.max(0, (DURATION - t) / 0.24) : 1;
    const vac = vacuumEnv(t);
    const env = fadeIn * fadeOut * vac * voDuck[i];

    // Narrative tension root progression
    const root =
      t < 6.20 ? 73.42 :   // D2 Hook/Setup
      t < 10.92 ? 65.41 :  // C2 Twist Cutaway
      t < 15.98 ? 58.27 :  // Bb1 Impact tension
      t < 18.96 ? 65.41 :  // C2 Thin pot surge
      73.42;               // D2 Debate CTA resolve

    // Warm filtered bass drone (zero buzz)
    const bass = (Math.sin(2 * Math.PI * root * t) * 0.055 + Math.sin(2 * Math.PI * root * 2 * t) * 0.018) * env;

    // Tight staccato pizzicato/synth pulse following narrative energy
    const stepIdx = Math.floor(t / subStep);
    const stepPos = (t % subStep) / subStep;
    const intensity =
      t < 2.15 ? 0.95 :
      t < 4.30 ? 1.15 : // Follow-cam high energy!
      t < 6.20 ? 0.72 :
      t < 10.92 ? 0.90 :
      t < 12.16 ? 1.10 :
      t < 15.98 ? 0.80 :
      t < 18.96 ? 1.05 :
      0.88;

    let pulse = 0;
    const pattern = [0, 3, 2, 4, 0, 3, 5, 2];
    const nFreq = scaleD[pattern[stepIdx % pattern.length]];
    const pluck = (Math.sin(2 * Math.PI * nFreq * t) + 0.35 * Math.sin(2 * Math.PI * nFreq * 2 * t)) * Math.exp(-stepPos * 11.5);
    pulse += pluck * 0.030 * intensity * env;

    // Tight muted sub-kick on downbeats (1 & 3)
    if (stepIdx % 4 === 0) {
      const kDt = stepPos * subStep;
      const kick = Math.sin(2 * Math.PI * (95 * Math.exp(-kDt * 24) + 42) * kDt) * Math.exp(-kDt * 18);
      pulse += kick * 0.075 * intensity * env;
    }

    // Subtle crisp hi-hat tick on off-beats for modern Shorts pace
    if (stepIdx % 2 === 1) {
      const hat = bedFlt.hp(rand(), 0.72) * Math.exp(-stepPos * 26) * 0.014 * intensity * env;
      pulse += hat;
    }

    mix(i, bass + pulse, bass + pulse * 0.92);
  }

  // --- 2. Cinema-Grade 3-Layer Foley (Transient + Realistic Material Body + Sub-Bass Weight) ---
  const sfxScale = vo ? 0.88 : 1.0;

  for (const ev of SFX_EVENTS) {
    const f = makeFilter();

    if (ev.type === 'bow_tension') {
      addPanned(ev.t, ev.dur, -0.35, (dt, u) => {
        const creak = Math.sin(2 * Math.PI * (145 + 72 * u + Math.sin(dt * 38) * 14) * dt) * 0.026;
        const woodGrain = f.lp(rand(), 0.14) * 0.14 * (0.35 + 0.65 * u);
        return (creak + woodGrain) * Math.sin(Math.PI * Math.pow(u, 0.7)) * sfxScale;
      });
    } else if (ev.type === 'bow_twang') {
      addPanned(ev.t, 0.34, ev.pan || -0.35, (dt) => {
        const snap = f.hp(rand(), 0.65) * Math.exp(-dt * 85) * 0.36; // Layer 1 transient
        const freq = 132 + 48 * Math.exp(-dt * 20);
        const body = (Math.sin(2 * Math.PI * freq * dt) * 0.28 + Math.sin(2 * Math.PI * freq * 2.04 * dt) * 0.14) * Math.exp(-dt * 10);
        const sub = Math.sin(2 * Math.PI * 64 * dt) * Math.exp(-dt * 18) * 0.22; // Layer 3 sub
        return (snap + body + sub) * sfxScale;
      });
    } else if (ev.type === 'arrow_flyby_bed') {
      addPanned(ev.t, ev.dur, 0.0, (dt, u) => {
        const wind = f.lp(rand(), 0.12 + 0.22 * Math.sin(Math.PI * u)) * 0.32;
        const whistle = Math.sin(2 * Math.PI * (640 - 240 * u + Math.sin(dt * 28) * 16) * dt) * 0.045;
        return (wind + whistle) * Math.sin(Math.PI * u) * 0.68 * sfxScale;
      });
    } else if (ev.type === 'swoosh_air') {
      const p = ev.pitch || 1.0;
      addPanned(ev.t, 0.18, (ev.dir || 1) * 0.25, (dt, u) => {
        const wind = f.lp(rand(), 0.20 + 0.35 * u) * 0.42;
        const tone = Math.sin(2 * Math.PI * (260 + 520 * u) * p * dt) * 0.12;
        return (wind + tone) * Math.sin(Math.PI * u) * 0.45 * sfxScale;
      });
    } else if (ev.type === 'swoosh_cloth') {
      const p = ev.pitch || 1.0;
      addPanned(ev.t, 0.16, (ev.dir || -1) * 0.2, (dt, u) => {
        const soft = f.lp(rand(), 0.09 + 0.14 * u) * 0.55;
        const body = Math.sin(2 * Math.PI * (150 + 210 * u) * p * dt) * 0.14;
        return (soft + body) * Math.sin(Math.PI * u) * 0.46 * sfxScale;
      });
    } else if (ev.type === 'sub_whoosh') {
      addPanned(ev.t, 0.20, (ev.dir || 1) * 0.15, (dt, u) => {
        const sub = Math.sin(2 * Math.PI * (88 - 44 * u) * dt) * Math.exp(-dt * 11) * 0.24;
        const air = f.lp(rand(), 0.12) * Math.sin(Math.PI * u) * 0.20;
        return (sub + air) * 0.65 * sfxScale;
      });
    } else if (ev.type === 'iron_knock') {
      // 3-layer HEAVY cast-iron knuckle knock (NOT a thin sine beep!):
      // Layer 1: dry knuckle impact click | Layer 2: dense damped cast-iron inharmonic body | Layer 3: heavy 85Hz thud
      const p = ev.pitch || 1.0;
      addPanned(ev.t, 0.32, ev.pan || 0.1, (dt) => {
        const transient = f.hp(rand(), 0.52) * Math.exp(-dt * 150) * 0.42;
        // Dense inharmonic thick-iron modes (damped fast — thick cast iron sounds heavy "DUNK", not bell!)
        const m1 = Math.sin(2 * Math.PI * 198 * p * dt) * Math.exp(-dt * 24) * 0.30;
        const m2 = Math.sin(2 * Math.PI * 462 * p * dt) * Math.exp(-dt * 28) * 0.19;
        const m3 = Math.sin(2 * Math.PI * 845 * p * dt) * Math.exp(-dt * 36) * 0.12;
        const m4 = Math.sin(2 * Math.PI * 1490 * p * dt) * Math.exp(-dt * 52) * 0.08;
        const sub = Math.sin(2 * Math.PI * (96 - 28 * Math.min(1, dt * 16)) * dt) * Math.exp(-dt * 22) * 0.36;
        return (transient + m1 + m2 + m3 + m4 + sub) * sfxScale;
      });
    } else if (ev.type === 'laser_slice') {
      addPanned(ev.t, ev.dur, 0, (dt, u) => {
        const hum = (Math.sin(2 * Math.PI * (240 + 480 * u) * dt) * 0.14 + Math.sin(2 * Math.PI * (720 + 920 * u) * dt) * 0.06);
        const sizzle = f.hp(rand(), 0.60) * 0.26;
        const env = Math.sin(Math.PI * u);
        return (hum + sizzle) * env * 0.65 * sfxScale;
      });
    } else if (ev.type === 'metal_slide') {
      addPanned(ev.t, ev.dur, 0, (dt, u) => {
        const scrape = f.lp(f.hp(rand(), 0.55), 0.38) * 0.28;
        const glide = Math.sin(2 * Math.PI * (180 - 70 * u) * dt) * 0.14;
        return (scrape + glide) * Math.sin(Math.PI * u) * 0.55 * sfxScale;
      });
    } else if (ev.type === 'hud_pop' || ev.type === 'cta_pop') {
      const p = ev.pitch || 1.0;
      addPanned(ev.t, 0.16, ev.pan || 0, (dt) => {
        const click = f.hp(rand(), 0.70) * Math.exp(-dt * 160) * 0.18;
        const pop = Math.sin(2 * Math.PI * (420 * p + 260 * Math.exp(-dt * 38)) * dt) * Math.exp(-dt * 26) * 0.20;
        const sub = Math.sin(2 * Math.PI * 110 * dt) * Math.exp(-dt * 32) * 0.14;
        return (click + pop + sub) * sfxScale;
      });
    } else if (ev.type === 'ratio_punch') {
      addPanned(ev.t, 0.26, 0, (dt) => {
        const sub = Math.sin(2 * Math.PI * (118 * Math.exp(-dt * 12) + 46) * dt) * Math.exp(-dt * 12) * 0.42;
        const chime = (Math.sin(2 * Math.PI * 587.33 * dt) * 0.14 + Math.sin(2 * Math.PI * 880 * dt) * 0.10) * Math.exp(-dt * 14);
        const snap = f.hp(rand(), 0.62) * Math.exp(-dt * 110) * 0.20;
        return (sub + chime + snap) * sfxScale;
      });
    } else if (ev.type === 'arrow_riser') {
      addPanned(ev.t, ev.dur, ev.pan || -0.25, (dt, u) => {
        // Rises sharply into the 100ms Pre-Impact Vacuum Beat!
        const rise = Math.pow(u, 1.8);
        const air = f.lp(rand(), 0.18 + 0.45 * u) * 0.46;
        const pitch = Math.sin(2 * Math.PI * (220 + 680 * rise) * dt) * 0.12;
        const tailCut = u > 0.94 ? (1 - u) / 0.06 : 1;
        return (air + pitch) * rise * tailCut * 0.72 * sfxScale;
      });
    } else if (ev.type === 'skillet_clang_hero') {
      // HERO 3-LAYER HEAVY CAST-IRON IMPACT RIGHT AFTER 100ms VACUUM BEAT!
      // Layer 1: Violent broadhead-on-iron metallic crack/spark burst (2-8 kHz)
      // Layer 2: Gritty inharmonic heavy cast-iron BONG/CLANG (11 non-integer plate modes + FM grit)
      // Layer 3: Chest-thumping sub-bass punch (48-85 Hz)
      const modes = [
        [278, 0.34, 4.2],
        [431, 0.26, 5.1],
        [689, 0.24, 6.2],
        [1042, 0.18, 7.8],
        [1518, 0.14, 10.5],
        [2290, 0.10, 14.0],
        [3380, 0.07, 19.0],
      ];
      addPanned(ev.t, 1.45, ev.pan || 0.06, (dt) => {
        // Layer 1: Razor sharp metallic attack + hot spark burst
        const crack = f.hp(rand(), 0.58) * Math.exp(-dt * 48) * 0.65;
        const sparkBurst = f.hp(rand(), 0.78) * Math.exp(-dt * 11) * 0.18;
        // Layer 2: Heavy inharmonic cast-iron plate resonance with slight nonlinear FM bite
        const fm = Math.sin(2 * Math.PI * 165 * dt) * Math.exp(-dt * 18) * 2.4;
        let body = 0;
        for (const [freq, amp, dec] of modes) {
          body += Math.sin(2 * Math.PI * freq * dt + fm) * Math.exp(-dt * dec) * amp;
        }
        // Layer 3: Visceral sub-bass chest drop (88Hz -> 46Hz)
        const sub = Math.sin(2 * Math.PI * (46 + 48 * Math.exp(-dt * 16)) * dt) * Math.exp(-dt * 6.2) * 0.62;
        const tailDuck = dt > 0.45 ? Math.max(0.22, 1 - (dt - 0.45) * 0.9) : 1.0;
        return (crack + sparkBurst + body * 0.62 + sub) * tailDuck;
      });
    } else if (ev.type === 'ricochet_zing') {
      // Classic metallic arrow deflection ZING panning off cleanly to the left!
      addPanned(ev.t, 0.44, ev.pan || -0.45, (dt, u) => {
        const freq = 1850 * Math.exp(-dt * 2.8) + 420;
        const zing = (Math.sin(2 * Math.PI * freq * dt) * 0.13 + Math.sin(2 * Math.PI * freq * 1.46 * dt) * 0.06) * Math.exp(-dt * 7.0);
        const whirr = f.lp(rand(), 0.22) * Math.sin(Math.PI * u) * 0.15;
        return (zing + whirr) * sfxScale;
      });
    } else if (ev.type === 'iron_crack') {
      // Gritty brittle cast-iron hairline fracture snap-crackle right on "bikin retak"!
      addPanned(ev.t, 0.38, ev.pan || 0.08, (dt) => {
        const snap1 = f.hp(rand(), 0.68) * Math.exp(-dt * 95) * 0.42;
        const snap2 = dt > 0.065 ? f.hp(rand(), 0.72) * Math.exp(-(dt - 0.065) * 110) * 0.34 : 0;
        const snap3 = dt > 0.14 ? f.hp(rand(), 0.76) * Math.exp(-(dt - 0.14) * 125) * 0.22 : 0;
        const ping = Math.sin(2 * Math.PI * 1640 * dt) * Math.exp(-dt * 28) * 0.11;
        const lowPop = Math.sin(2 * Math.PI * 115 * dt) * Math.exp(-dt * 24) * 0.22;
        return (snap1 + snap2 + snap3 + ping + lowPop) * sfxScale;
      });
    } else if (ev.type === 'tin_pierce_in') {
      // 3-layer crunchy sheet-aluminum puncture!
      addPanned(ev.t, 0.28, ev.pan || -0.1, (dt) => {
        const crunch = f.hp(rand(), 0.48) * Math.exp(-dt * 32) * 0.62;
        const sheet = (Math.sin(2 * Math.PI * 760 * dt) * 0.22 + Math.sin(2 * Math.PI * 1920 * dt) * 0.18 + Math.sin(2 * Math.PI * 3140 * dt) * 0.12) * Math.exp(-dt * 22);
        const thud = Math.sin(2 * Math.PI * (145 * Math.exp(-dt * 15) + 55) * dt) * Math.exp(-dt * 18) * 0.44;
        return crunch + sheet + thud;
      });
    } else if (ev.type === 'tin_pierce_out') {
      // Violent tearing exit rip + metallic petal rattle!
      addPanned(ev.t, 0.62, ev.pan || 0.18, (dt) => {
        const rip = f.hp(rand(), 0.56) * Math.exp(-dt * 15) * 0.58;
        const rattle = Math.sin(2 * Math.PI * (860 + Math.sin(dt * 65) * 95) * dt) * Math.exp(-dt * 8.5) * 0.24;
        const tinHigh = Math.sin(2 * Math.PI * 2580 * dt) * Math.exp(-dt * 16) * 0.15;
        const sub = Math.sin(2 * Math.PI * (92 - 36 * Math.min(1, dt * 8)) * dt) * Math.exp(-dt * 14) * 0.42;
        const duck = dt > 0.25 ? Math.max(0.25, 1 - (dt - 0.25) * 1.4) : 1.0;
        return (rip + rattle + tinHigh + sub) * duck;
      });
    } else if (ev.type === 'pot_clatter') {
      // Lightweight aluminum pot bouncing & clattering off bench!
      addPanned(ev.t, 0.48, ev.pan || 0.35, (dt) => {
        const hit1 = (Math.sin(2 * Math.PI * 620 * dt) * 0.18 + Math.sin(2 * Math.PI * 1420 * dt) * 0.12 + f.hp(rand(), 0.62) * 0.22) * Math.exp(-dt * 26);
        const hit2 = dt > 0.16
          ? (Math.sin(2 * Math.PI * 710 * (dt - 0.16)) * 0.14 + Math.sin(2 * Math.PI * 1650 * (dt - 0.16)) * 0.10 + f.hp(rand(), 0.65) * 0.16) * Math.exp(-(dt - 0.16) * 30)
          : 0;
        return (hit1 + hit2) * 0.72 * sfxScale;
      });
    }
  }

  // --- 3. Mix Prosody-Tuned VO V2 crisp & center-dominant ---
  if (vo) {
    for (let i = 0; i < TOTAL_SAMPLES; i++) {
      left[i] += vo[i] * 0.94;
      right[i] += vo[i] * 0.94;
    }
  }

  writeWavStereo48k(outPath, left, right);
  const bytes = fs.statSync(outPath).size;
  return { outPath, duration: DURATION, sampleRate: SAMPLE_RATE, bytes, hasVo: Boolean(vo) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const info = generateAudioWav();
  console.log(`Generated ${info.outPath} (${info.duration}s, ${info.sampleRate} Hz, ${(info.bytes / 1024 / 1024).toFixed(2)} MB, hasVo=${info.hasVo})`);
}
