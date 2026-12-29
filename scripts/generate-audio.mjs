// Pure Node procedural 48 kHz stereo WAV synthesizer synced directly to src/timeline.js.
// Generates crisp ASMR marble rolling ambience, gate snap, Doppler whooshes,
// metallic brass hammer clang, pentatonic Plinko peg chimes (stereo-panned),
// slow-motion bass drop, and celebratory chord burst — with zero external deps.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DURATION,
  PLINKO_WIDTH,
  T_FINISH,
  T_GATE_OPEN,
  T_HAMMER_HIT_CYAN,
  T_SLOWMO_IN,
  T_SLOWMO_OUT,
  clamp,
  getEvents,
} from '../src/timeline.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SAMPLE_RATE = 48000;
const TOTAL_SAMPLES = Math.ceil(DURATION * SAMPLE_RATE);

// Deterministic noise generator
let seed = 0x1337c0de;
function rand() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296 * 2 - 1;
}

export function generateAudioWav(outPath = path.join(ROOT, 'output', 'audio.wav')) {
  const left = new Float32Array(TOTAL_SAMPLES);
  const right = new Float32Array(TOTAL_SAMPLES);

  const mixSample = (idx, l, r) => {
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
      mixSample(i, v * gl, v * gr);
    }
  };

  // --- 1. Subtle driving pulse & warm bass drone bed ---
  const bpm = 128;
  const beatDur = 60 / bpm;
  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const slowMo =
      t >= T_SLOWMO_IN && t <= T_SLOWMO_OUT
        ? 0.35 + 0.65 * Math.cos(((t - T_SLOWMO_IN) / (T_SLOWMO_OUT - T_SLOWMO_IN)) * Math.PI * 0.5)
        : 1.0;

    // Warm sub pulse (D2 = 73.42 Hz) fading out softly near end
    const envFade = Math.min(1, t / 0.25) * (t > 11.4 ? Math.max(0, (12.0 - t) / 0.6) : 1);
    const subFreq = t >= T_SLOWMO_IN && t <= T_SLOWMO_OUT ? 55.0 : 73.42;
    const sub = Math.sin(2 * Math.PI * subFreq * t) * 0.08 * envFade;

    // Subtle rising shimmer tension during race before finish
    const raceProg = clamp(t / T_FINISH, 0, 1);
    const beatPhase = (t % beatDur) / beatDur;
    const pulse =
      t < T_SLOWMO_IN && t > T_GATE_OPEN
        ? Math.exp(-beatPhase * 12) * 0.075 * (0.4 + 0.6 * raceProg)
        : 0;
    const kick = Math.sin(2 * Math.PI * (90 - 48 * beatPhase) * beatPhase * 0.14) * pulse;

    // Subtle glassy rolling air bed (band-limited noise)
    const air =
      t > T_GATE_OPEN && t < T_FINISH
        ? rand() * 0.015 * slowMo * (0.5 + 0.5 * Math.sin(t * 9.3))
        : 0;

    mixSample(i, sub + kick + air, sub + kick + air * 0.92);
  }

  // --- 2. Sample-accurate timeline event foley ---
  // D major pentatonic shimmer scale for satisfying Plinko ASMR cascade
  const pentatonic = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66, 1318.51, 1479.98];
  const events = getEvents();
  let pegIdx = 0;

  for (const ev of events) {
    if (ev.type === 'gate_open') {
      // Crisp metallic latch snap + launch burst
      addPanned(ev.time, 0.22, 0.0, (dt) => {
        const snap = Math.sin(2 * Math.PI * 1950 * dt) * Math.exp(-dt * 48) * 0.26;
        const click = rand() * Math.exp(-dt * 65) * 0.25;
        const thump = Math.sin(2 * Math.PI * (140 - 70 * dt) * dt) * Math.exp(-dt * 24) * 0.28;
        return snap + click + thump;
      });
    } else if (ev.type === 'whoosh' || ev.type === 'launch_whoosh') {
      const dur = ev.type === 'launch_whoosh' ? 0.48 : 0.36;
      const panStart = ev.time < 2.0 ? -0.45 : 0.45;
      addPanned(ev.time - 0.08, dur, ev.type === 'launch_whoosh' ? 0 : panStart, (dt, u) => {
        const env = Math.sin(Math.PI * u) * 0.14 * ev.intensity;
        const sweep = Math.sin(2 * Math.PI * (180 + 520 * u) * dt) * 0.22;
        return (rand() * 0.65 + sweep) * env;
      });
    } else if (ev.type === 'near_miss') {
      addPanned(ev.time - 0.05, 0.26, -0.2, (dt, u) => {
        const env = Math.sin(Math.PI * u) * 0.18;
        return Math.sin(2 * Math.PI * (640 - 290 * u) * dt) * env + rand() * env * 0.35;
      });
    } else if (ev.type === 'hammer_hit') {
      // Heavy dramatic brass CLANG + spark sizzle!
      addPanned(ev.time, 0.85, 0.32, (dt) => {
        const f1 = Math.sin(2 * Math.PI * 415 * dt) * Math.exp(-dt * 6.5) * 0.34;
        const f2 = Math.sin(2 * Math.PI * 1118 * dt) * Math.exp(-dt * 11) * 0.24;
        const f3 = Math.sin(2 * Math.PI * 2240 * dt) * Math.exp(-dt * 18) * 0.16;
        const impact = Math.sin(2 * Math.PI * (160 - 90 * Math.min(1, dt * 8)) * dt) * Math.exp(-dt * 26) * 0.44;
        const sparks = rand() * Math.exp(-dt * 22) * 0.18;
        return impact + f1 + f2 + f3 + sparks;
      });
    } else if (ev.type === 'peg_hit') {
      // Stereo-panned musical glass/brass marimba chime climbing upward with each row!
      const freq = pentatonic[(ev.row + (pegIdx % 2) * 2) % pentatonic.length];
      const pan = ev.worldPos ? clamp(ev.worldPos.x / (PLINKO_WIDTH * 0.45), -0.8, 0.8) : 0;
      pegIdx++;
      addPanned(ev.time, 0.36, pan, (dt) => {
        const tone = Math.sin(2 * Math.PI * freq * dt) * Math.exp(-dt * 13) * 0.20;
        const overtone = Math.sin(2 * Math.PI * freq * 2.02 * dt) * Math.exp(-dt * 24) * 0.09;
        const tick = Math.sin(2 * Math.PI * 3200 * dt) * Math.exp(-dt * 95) * 0.08;
        return tone + overtone + tick;
      });
    } else if (ev.type === 'slowmo_drop') {
      // Deep cinema bass drop / reverse tension swell into photo finish!
      addPanned(ev.time - 0.12, 0.92, 0.0, (dt, u) => {
        const drop = Math.sin(2 * Math.PI * (120 * Math.exp(-dt * 2.2) + 38) * dt) * Math.exp(-dt * 2.8) * 0.36;
        const shimmer = Math.sin(2 * Math.PI * (440 + 440 * u) * dt) * Math.sin(Math.PI * u) * 0.055;
        return drop + shimmer;
      });
    } else if (ev.type === 'finish_win') {
      // Triumphant warm D-major9 brass/glass victory chord burst!
      const chord = [293.66, 440.0, 587.33, 739.99, 880.0, 1174.66, 1318.51];
      addPanned(ev.time, 1.65, 0.0, (dt) => {
        let sum = Math.sin(2 * Math.PI * 110 * dt) * Math.exp(-dt * 7) * 0.36;
        for (let c = 0; c < chord.length; c++) {
          const delay = c * 0.018;
          if (dt >= delay) {
            const x = dt - delay;
            sum += Math.sin(2 * Math.PI * chord[c] * x) * Math.exp(-x * 2.6) * (0.11 / (1 + c * 0.12));
          }
        }
        const sparkle = rand() * Math.exp(-dt * 12) * 0.10;
        return sum + sparkle;
      });
    } else if (ev.type === 'finish_pass') {
      addPanned(ev.time, 0.3, ev.marbleId === 0 ? -0.45 : 0.45, (dt) => {
        return Math.sin(2 * Math.PI * 987.77 * dt) * Math.exp(-dt * 15) * 0.11;
      });
    } else if (ev.type === 'podium_land') {
      const pan = ev.marbleId === 0 ? -0.55 : ev.marbleId === 1 ? 0.55 : 0;
      const pitch = ev.marbleId === 2 ? 185 : 155;
      addPanned(ev.time, 0.24, pan, (dt) => {
        return (
          Math.sin(2 * Math.PI * pitch * dt) * Math.exp(-dt * 24) * 0.24 * ev.intensity +
          Math.sin(2 * Math.PI * 1120 * dt) * Math.exp(-dt * 42) * 0.07 * ev.intensity
        );
      });
    }
  }

  // --- 3. Soft tanh limiter + 16-bit PCM Stereo WAV encoding ---
  const dataBytes = TOTAL_SAMPLES * 4;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); // PCM chunk size
  buf.writeUInt16LE(1, 20); // PCM format
  buf.writeUInt16LE(2, 22); // stereo
  buf.writeUInt32LE(SAMPLE_RATE, 24);
  buf.writeUInt32LE(SAMPLE_RATE * 4, 28); // byte rate
  buf.writeUInt16LE(4, 32); // block align
  buf.writeUInt16LE(16, 34); // bits per sample
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);

  let offset = 44;
  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const l = Math.tanh(left[i] * 0.92);
    const r = Math.tanh(right[i] * 0.92);
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(l * 32767))), offset);
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(r * 32767))), offset + 2);
    offset += 4;
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, buf);
  return { outPath, duration: DURATION, sampleRate: SAMPLE_RATE, bytes: buf.length };
}

// Run directly from CLI: `node scripts/generate-audio.mjs`
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const info = generateAudioWav();
  console.log(`Generated ${info.outPath} (${info.duration}s, ${info.sampleRate} Hz, ${(info.bytes / 1024 / 1024).toFixed(2)} MB)`);
}
