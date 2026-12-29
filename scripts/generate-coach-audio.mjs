// Pure-Node 48 kHz stereo WAV synthesizer for the Seven Mornings business coach shorts.
// Each weekday gets its own warm musical chord key & subtle felt-piano / chime foley
// synced directly to the word reveal schedule in src/coach-timeline.js.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DURATION,
  T_EXHALE_START,
  T_NOTE_START,
  T_PIVOT_IN,
  T_PUNCH_START,
  clamp,
  getCoachEvents,
} from '../src/coach-timeline.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SAMPLE_RATE = 48000;
const TOTAL_SAMPLES = Math.ceil(DURATION * SAMPLE_RATE);

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return (s / 4294967296) * 2 - 1;
  };
}

export function generateCoachAudioWav(dayEntry, outPath) {
  const left = new Float32Array(TOTAL_SAMPLES);
  const right = new Float32Array(TOTAL_SAMPLES);
  const rand = makeRng(0x51a7000 + dayEntry.index * 7919);

  const root = dayEntry.audio.rootHz;
  const ratios = dayEntry.audio.chordRatios;
  const shimmerHz = dayEntry.audio.shimmerHz;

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

  // 1. Warm ambient harmonic pad bed (subtle executive felt-synth tone)
  const chordFreqs = ratios.map((r) => root * r);
  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const fadeIn = Math.min(1, t / 0.55);
    const fadeOut = t > T_EXHALE_START - 0.35 ? Math.max(0, (DURATION - t) / (DURATION - (T_EXHALE_START - 0.35))) : 1;
    const punchLift = t >= T_PUNCH_START ? 1 + 0.25 * Math.exp(-(t - T_PUNCH_START) * 0.45) : 1.0;
    const env = fadeIn * fadeOut * punchLift;

    let padL = 0;
    let padR = 0;
    // Gentle sub-bass root anchor
    const bass = Math.sin(2 * Math.PI * (root * 0.5) * t) * 0.115 * env;
    padL += bass;
    padR += bass;

    // Slowly breathing upper voices with subtle stereo detune
    for (let c = 0; c < chordFreqs.length; c++) {
      const f = chordFreqs[c];
      const breathe = 0.72 + 0.28 * Math.sin(t * (0.45 + c * 0.11) + c * 1.4);
      const gain = (0.042 / (1 + c * 0.35)) * breathe * env;
      padL += Math.sin(2 * Math.PI * (f * 0.9988) * t + c * 0.7) * gain;
      padR += Math.sin(2 * Math.PI * (f * 1.0012) * t + c * 0.9) * gain;
    }

    // Ultra-subtle studio room air
    const air = rand() * 0.0022 * fadeIn * fadeOut;
    left[i] += padL + air;
    right[i] += padR + air * 0.9;
  }

  // 2. Synced tactile & musical foley tied to word reveals and editorial beats
  const events = getCoachEvents(dayEntry);
  for (const ev of events) {
    if (ev.type === 'card_open') {
      // Soft cotton card snap
      addPanned(ev.time, 0.32, -0.05, (dt) => {
        const thump = Math.sin(2 * Math.PI * (128 - 46 * dt) * dt) * Math.exp(-dt * 26) * 0.16;
        const brush = rand() * Math.exp(-dt * 34) * 0.05;
        return thump + brush;
      });
    } else if (ev.type === 'word_tick') {
      // Subtle stereo-panned felt-key whisper synced to each word entrance
      const isPunch = ev.group === 'punch';
      const scaleIdx = ev.index % chordFreqs.length;
      const baseHz = chordFreqs[scaleIdx] * (isPunch ? 2.0 : 1.0);
      addPanned(ev.time, isPunch ? 0.42 : 0.24, ev.pan, (dt) => {
        const tone = Math.sin(2 * Math.PI * baseHz * dt) * Math.exp(-dt * (isPunch ? 9.5 : 17)) * (isPunch ? 0.095 : 0.05);
        const softClick = rand() * Math.exp(-dt * 120) * (isPunch ? 0.028 : 0.018);
        return tone + softClick;
      });
    } else if (ev.type === 'pivot_swell') {
      // Subtle rising harmonic anticipation before the punchline
      addPanned(ev.time, 0.65, 0.0, (dt, u) => {
        const env = Math.sin(Math.PI * u) * 0.065;
        return (
          Math.sin(2 * Math.PI * root * 1.498 * dt) * env +
          Math.sin(2 * Math.PI * root * 2.0 * dt) * env * 0.55
        );
      });
    } else if (ev.type === 'punch_land') {
      // Warm low felt-piano bloom + delicate harmonic chord strike
      addPanned(ev.time, 1.8, 0.0, (dt) => {
        const sub = Math.sin(2 * Math.PI * (root * 0.5) * dt) * Math.exp(-dt * 2.3) * 0.22;
        const fifth = Math.sin(2 * Math.PI * (root * 1.498) * dt) * Math.exp(-dt * 2.1) * 0.11;
        const octave = Math.sin(2 * Math.PI * (root * 2.0) * dt) * Math.exp(-dt * 2.8) * 0.085;
        return sub + fifth + octave;
      });
    } else if (ev.type === 'underline_sweep') {
      // Fine brass nib / glass shimmer sweep as the accent underline draws
      addPanned(ev.time, 0.72, 0.12, (dt, u) => {
        const env = Math.sin(Math.PI * u) * 0.045;
        const tone = Math.sin(2 * Math.PI * shimmerHz * dt) * Math.exp(-dt * 2.4) * env;
        const air = rand() * env * 0.22;
        return tone + air;
      });
    } else if (ev.type === 'note_chime') {
      // Clean two-note resolution chime for the takeaway line
      addPanned(ev.time, 1.15, -0.14, (dt) => {
        return Math.sin(2 * Math.PI * shimmerHz * 0.75 * dt) * Math.exp(-dt * 3.8) * 0.085;
      });
      addPanned(ev.time + 0.16, 1.25, 0.18, (dt) => {
        return Math.sin(2 * Math.PI * shimmerHz * dt) * Math.exp(-dt * 3.4) * 0.085;
      });
    } else if (ev.type === 'seal_glow') {
      // Barely-there warm halo resonance holding through the rest of the clip
      addPanned(ev.time, 1.6, 0.0, (dt) => {
        return Math.sin(2 * Math.PI * root * 2.0 * dt) * Math.exp(-dt * 1.6) * 0.045;
      });
    }
  }

  // 3. Soft tanh limiter -> 16-bit PCM Stereo WAV
  const dataBytes = TOTAL_SAMPLES * 4;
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
  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const l = Math.tanh(left[i] * 0.94);
    const r = Math.tanh(right[i] * 0.94);
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(l * 32767))), offset);
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(r * 32767))), offset + 2);
    offset += 4;
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, buf);
  return { outPath, duration: DURATION, sampleRate: SAMPLE_RATE, bytes: buf.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'coach-lines.json'), 'utf8'));
  const outDir = path.join(ROOT, 'output', 'coach', 'audio');
  for (const d of cfg.days) {
    const info = generateCoachAudioWav(d, path.join(outDir, `${d.slug}.wav`));
    console.log(`Audio ${d.day}: ${info.outPath} (${(info.bytes / 1024 / 1024).toFixed(2)} MB)`);
  }
}
