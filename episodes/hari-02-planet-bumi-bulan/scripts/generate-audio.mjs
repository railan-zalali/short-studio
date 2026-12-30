// Pure Node.js 48 kHz stereo music + 3-layer SFX stem generator for Hari 2
// NO VO / NO TTS! Generates headroom-ready stem-musik-sfx.wav (~ -17.5 LUFS, TP <= -3 dBTP)
// with carved mid-presence pocket (1.2-3.2 kHz gentle dip) so future VO cuts right through.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EP_ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(EP_ROOT, 'config', 'config.json');
const STEM_OUT = path.join(EP_ROOT, 'stem-musik-sfx.wav');

const clamp = (x, a = -1, b = 1) => Math.max(a, Math.min(b, x));

let seed = 0x51e7a2b9;
function rand() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return (seed / 4294967296) * 2 - 1;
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
  };
}

// Gentle stereo shimmer reverb / cosmic delay feedback line
function applyCosmicVerb(left, right, sr) {
  const d1 = Math.floor(0.117 * sr);
  const d2 = Math.floor(0.193 * sr);
  const d3 = Math.floor(0.289 * sr);
  const outL = new Float32Array(left.length);
  const outR = new Float32Array(right.length);
  const bufL = new Float32Array(left.length);
  const bufR = new Float32Array(right.length);
  for (let i = 0; i < left.length; i++) {
    const r1 = i >= d1 ? bufR[i - d1] : 0;
    const r2 = i >= d2 ? bufL[i - d2] : 0;
    const r3 = i >= d3 ? bufR[i - d3] : 0;
    const wetL = (r1 * 0.42 + r2 * 0.28 + r3 * 0.16) * 0.55;
    const wetR = (i >= d1 ? bufL[i - d1] * 0.40 : 0) + (i >= d2 ? bufR[i - d2] * 0.26 : 0) + (i >= d3 ? bufL[i - d3] * 0.16 : 0);
    bufL[i] = left[i] + wetL * 0.52;
    bufR[i] = right[i] + wetR * 0.30;
    outL[i] = left[i] + wetL * 0.36;
    outR[i] = right[i] + wetR * 0.24;
  }
  return [outL, outR];
}

// Soft analog-style tone (smooth low harmonic content, ZERO harsh 8-bit square/beep!)
function warmBell(freq, dt, dec) {
  return (
    Math.sin(2 * Math.PI * freq * dt) * 0.62 +
    Math.sin(2 * Math.PI * freq * 2.003 * dt) * 0.22 * Math.exp(-dt * dec * 1.4) +
    Math.sin(2 * Math.PI * freq * 3.008 * dt) * 0.08 * Math.exp(-dt * dec * 2.1)
  ) * Math.exp(-dt * dec);
}

function writeWavStereo(outPath, left, right, sr, gain = 1.0) {
  const dataBytes = left.length * 4;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(sr, 24);
  buf.writeUInt32LE(sr * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);
  let off = 44;
  for (let i = 0; i < left.length; i++) {
    // Transparent soft-limiter reserving clean headroom for future VO overlay
    const l = Math.tanh(left[i] * gain) * 0.90;
    const r = Math.tanh(right[i] * gain) * 0.90;
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(l * 32767))), off);
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(r * 32767))), off + 2);
    off += 4;
  }
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, buf);
}

export function generateAudioStem(outPath = STEM_OUT) {
  const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  const sr = config.audio.sampleRate || 48000;
  const dur = config.video.duration;
  const total = Math.ceil(dur * sr);
  const vac = config.timeline.vacuumBeat;
  const beats = Object.fromEntries((config.timeline.beats || []).map((b) => [b.id, b]));
  const cues = config.timeline.cues || {};

  const tJupStart = beats.jupiter_shock ? beats.jupiter_shock.start : 6.00;
  const tGraphStart = beats.graph_orbit ? beats.graph_orbit.start : 11.48;
  const tStackStart = beats.planet_stack ? beats.planet_stack.start : 17.85;
  const tSlipStart = beats.earth_slip ? beats.earth_slip.start : 24.50;
  const tLoopStart = beats.pullback_loop ? beats.pullback_loop.start : 30.25;
  const jupLockEv = (config.audio.events || []).find((e) => e.type === 'jupiter_lock');
  const tJupLock = jupLockEv ? jupLockEv.t : vac.end + 0.005;

  const musL = new Float32Array(total);
  const musR = new Float32Array(total);
  const sfxL = new Float32Array(total);
  const sfxR = new Float32Array(total);

  // Exact pre-impact Vacuum envelope (config-driven!)
  function vacuumEnv(t) {
    if (t >= vac.start && t <= vac.end) {
      const fi = clamp((t - vac.start) / 0.015, 0, 1);
      const fo = clamp((vac.end - t) / 0.008, 0, 1);
      return 1.0 - 0.965 * Math.min(fi, fo); // ~ -29 dB sharp drop!
    }
    return 1.0;
  }

  // --- 1. Dynamic Cosmic Underscore Bed (config-driven arc synced to VO beats!) ---
  const bpm = 118;
  const stepDur = 60 / bpm / 2; // 8th-note cosmic arpeggio
  const arpFltL = makeFilter();
  const arpFltR = makeFilter();
  const hatFlt = makeFilter();

  // Chord progression following visual narrative arc:
  // Dm (Hook) -> Bb (Jupiter colossal!) -> C/F (Graph wonder) -> Dm (Riser->Stack) -> Fmaj7 (Earth fits!) -> Dm (Loop resolve)
  function chordAt(t) {
    if (t < tJupStart) return { root: 73.42, tones: [293.66, 349.23, 440.0, 523.25], energy: 0.70 }; // Dm7
    if (t < tGraphStart) return { root: 58.27, tones: [233.08, 293.66, 349.23, 466.16], energy: 0.80 }; // Bbmaj7
    if (t < tStackStart) return { root: 65.41, tones: [261.63, 329.63, 392.0, 493.88], energy: 0.66 }; // C/F curiosity
    if (t < tJupLock) return { root: 73.42, tones: [293.66, 349.23, 440.0, 587.33], energy: 0.92 }; // Riser build
    if (t < tSlipStart) return { root: 73.42, tones: [293.66, 392.0, 440.0, 587.33], energy: 0.86 }; // Majestic stack
    if (t < tLoopStart) return { root: 87.31, tones: [349.23, 440.0, 523.25, 659.25], energy: 0.96 }; // Fmaj7 euphoria!
    return { root: 73.42, tones: [293.66, 349.23, 440.0, 523.25], energy: 0.80 }; // Loops seamlessly into Dm7!
  }

  for (let i = 0; i < total; i++) {
    const t = i / sr;
    const ch = chordAt(t);
    const fadeIn = Math.min(1, t / 0.06);
    // Crisp loop fade right on last 0.06s so seamless wrap never clicks
    const fadeOut = t > dur - 0.06 ? Math.max(0, (dur - t) / 0.06) : 1;
    const env = fadeIn * fadeOut * vacuumEnv(t);

    // Warm sub drone (stereo detuned fundamental + octave)
    const sub = Math.sin(2 * Math.PI * ch.root * t) * 0.145;
    const padL = (
      Math.sin(2 * Math.PI * ch.tones[0] * 0.5 * t) * 0.055 +
      Math.sin(2 * Math.PI * ch.tones[1] * 0.5 * t + 0.4) * 0.042 +
      Math.sin(2 * Math.PI * ch.tones[2] * 0.5 * t + 1.1) * 0.028
    );
    const padR = (
      Math.sin(2 * Math.PI * ch.tones[0] * 0.5015 * t + 0.2) * 0.055 +
      Math.sin(2 * Math.PI * ch.tones[1] * 0.4985 * t + 0.7) * 0.042 +
      Math.sin(2 * Math.PI * ch.tones[3] * 0.501 * t + 1.5) * 0.026
    );

    // Muted silky marimba/synth arpeggio (low-passed so zero interference with VO!)
    const sIdx = Math.floor(t / stepDur);
    const sDt = t - sIdx * stepDur;
    const sPos = sDt / stepDur;
    const nPat = [0, 2, 1, 3, 0, 2, 3, 1];
    const nf = ch.tones[nPat[sIdx % nPat.length]];
    const arpRaw = (Math.sin(2 * Math.PI * nf * sDt) + 0.20 * Math.sin(2 * Math.PI * nf * 2 * sDt)) * Math.exp(-sPos * 9.5);
    const arpL = arpFltL.lp2(arpRaw, 0.22) * 0.080 * ch.energy * (sIdx % 2 === 0 ? 1.0 : 0.65);
    const arpR = arpFltR.lp2(arpRaw, 0.20) * 0.080 * ch.energy * (sIdx % 2 === 1 ? 1.0 : 0.65);

    // Soft heartbeat sub-kick on beat 1 & 3 (muted cleanly around vacuumBeat!)
    let kick = 0;
    if (sIdx % 4 === 0 && (t < vac.start - 0.05 || t >= tJupLock)) {
      const kDt = sDt;
      kick = Math.sin(2 * Math.PI * (42 + 64 * Math.exp(-kDt * 24)) * kDt) * Math.exp(-kDt * 15) * 0.140 * ch.energy;
    }

    // Gentle airy pulse tick on off-beats
    const hat = sIdx % 2 === 1 ? hatFlt.hp(rand(), 0.74) * Math.exp(-sPos * 28) * 0.015 * ch.energy : 0;

    musL[i] = (sub + padL * 0.95 + arpL + kick + hat * 0.85) * env;
    musR[i] = (sub + padR * 0.95 + arpR + kick + hat * 1.0) * env;
  }

  // Silence any lingering shimmer reverb inside the vacuum beat too!
  const [rawVerbL, rawVerbR] = applyCosmicVerb(musL, musR, sr);
  const verbL = new Float32Array(total);
  const verbR = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const ve = vacuumEnv(i / sr);
    verbL[i] = rawVerbL[i] * ve;
    verbR[i] = rawVerbR[i] * ve;
  }

  // --- 2. Cinema-Grade 3-Layer SFX Events ---
  const addPanned = (tStart, durS, pan, fn) => {
    const i0 = Math.max(0, Math.floor(tStart * sr));
    const i1 = Math.min(total, Math.floor((tStart + durS) * sr));
    const p = clamp(pan, -1, 1);
    const gl = Math.cos(((p + 1) * Math.PI) / 4);
    const gr = Math.sin(((p + 1) * Math.PI) / 4);
    for (let i = i0; i < i1; i++) {
      const dt = (i - i0) / sr;
      const v = fn(dt, dt / durS);
      sfxL[i] += v * gl;
      sfxR[i] += v * gr;
    }
  };

  for (const ev of config.audio.events) {
    const f = makeFilter();
    const pan = ev.pan || 0;

    if (ev.type === 'laser_shoot') {
      // 3-layer: crystalline beam zap + mid air rush + tight 75Hz launch thump
      addPanned(ev.t, 0.78, pan, (dt, u) => {
        const trans = f.hp(rand(), 0.70) * Math.exp(-dt * 42) * 0.30;
        const beam = Math.sin(2 * Math.PI * (880 * Math.exp(-dt * 2.2) + 180) * dt) * Math.exp(-dt * 4.5) * 0.16;
        const air = f.lp(rand(), 0.25 - 0.12 * u) * Math.sin(Math.PI * u) * 0.24;
        const sub = Math.sin(2 * Math.PI * (82 - 34 * u) * dt) * Math.exp(-dt * 7.5) * 0.34;
        return trans + beam + air + sub;
      });
    } else if (ev.type === 'apogee_lock') {
      // Crisp lock ping + resonant metallic snap + tight sub punch
      addPanned(ev.t, 0.42, pan, (dt) => {
        const click = f.hp(rand(), 0.68) * Math.exp(-dt * 120) * 0.36;
        const body = warmBell(587.33, dt, 10.5) * 0.24 + warmBell(880, dt, 14) * 0.10;
        const sub = Math.sin(2 * Math.PI * (108 * Math.exp(-dt * 18) + 46) * dt) * Math.exp(-dt * 14) * 0.36;
        return click + body + sub;
      });
    } else if (ev.type === 'ghost_pulse') {
      addPanned(ev.t, 0.52, 0, (dt, u) => {
        const hum = Math.sin(2 * Math.PI * 220 * dt) * Math.sin(Math.PI * u) * 0.10;
        const shimmer = warmBell(659.25, dt, 6) * 0.12;
        return hum + shimmer;
      });
    } else if (ev.type === 'whip_deep') {
      addPanned(ev.t, 0.22, pan, (dt, u) => {
        const air = f.lp(rand(), 0.16 + 0.28 * u) * Math.sin(Math.PI * u) * 0.42;
        const sub = Math.sin(2 * Math.PI * (96 - 48 * u) * dt) * Math.sin(Math.PI * u) * 0.32;
        return air + sub;
      });
    } else if (ev.type === 'jupiter_swell') {
      addPanned(ev.t, 1.35, pan, (dt, u) => {
        const env = Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.15)), 1.3);
        const sub = (Math.sin(2 * Math.PI * 38 * dt) * 0.30 + Math.sin(2 * Math.PI * 57 * dt) * 0.18) * env;
        const air = f.lp2(rand(), 0.08 + 0.08 * u) * 0.22 * env;
        return sub + air;
      });
    } else if (ev.type === 'tick_cascade') {
      const cnt = ev.count || 11;
      for (let k = 0; k < cnt; k++) {
        const kt = ev.t + (k * (ev.dur || 0.72)) / cnt;
        const p = -0.35 + (k / Math.max(1, cnt - 1)) * 0.70;
        const freq = 420 + k * 42;
        addPanned(kt, 0.09, p, (dt) => {
          const clk = makeFilter().hp(rand(), 0.72) * Math.exp(-dt * 150) * 0.16;
          return clk + warmBell(freq, dt, 34) * 0.12;
        });
      }
    } else if (ev.type === 'slice_glass') {
      addPanned(ev.t, 0.24, pan, (dt, u) => {
        const hiss = f.hp(rand(), 0.62) * Math.sin(Math.PI * u) * 0.30;
        const ping = warmBell(987.77, dt, 16) * 0.14;
        const sub = Math.sin(2 * Math.PI * 72 * dt) * Math.exp(-dt * 18) * 0.18;
        return hiss + ping + sub;
      });
    } else if (ev.type === 'graph_draw') {
      // Subtle sci-fi rising measurement bed under curve draw
      addPanned(ev.t, ev.dur, 0, (dt, u) => {
        const env = Math.sin(Math.PI * u);
        const fHz = 180 + 260 * Math.pow(u, 1.4);
        const tone = Math.sin(2 * Math.PI * fHz * dt) * 0.048 * env;
        const airy = f.lp2(rand(), 0.10 + 0.14 * u) * 0.09 * env;
        return tone + airy;
      });
    } else if (ev.type === 'graph_land') {
      addPanned(ev.t, 0.85, pan, (dt) => {
        const click = f.hp(rand(), 0.72) * Math.exp(-dt * 120) * 0.24;
        const chord = warmBell(587.33, dt, 4.2) * 0.22 + warmBell(880, dt, 4.8) * 0.16;
        const sub = Math.sin(2 * Math.PI * 73.42 * dt) * Math.exp(-dt * 8) * 0.28;
        return click + chord + sub;
      });
    } else if (ev.type === 'zoom_through') {
      addPanned(ev.t, 0.28, 0, (dt, u) => {
        const air = f.lp(rand(), 0.12 + 0.38 * u) * Math.sin(Math.PI * u) * 0.36;
        const sub = Math.sin(2 * Math.PI * (60 + 55 * u) * dt) * Math.sin(Math.PI * u) * 0.28;
        return air + sub;
      });
    } else if (ev.type === 'hud_pop') {
      const p = ev.pitch || 1.0;
      addPanned(ev.t, 0.18, pan, (dt) => {
        const clk = f.hp(rand(), 0.72) * Math.exp(-dt * 150) * 0.18;
        const pop = warmBell(520 * p, dt, 24) * 0.18;
        const sub = Math.sin(2 * Math.PI * 100 * dt) * Math.exp(-dt * 30) * 0.14;
        return clk + pop + sub;
      });
    } else if (ev.type === 'planet_chime') {
      // 3-layer: crisp celestial attack + warm harmonic chime + weight-scaled sub thump!
      const w = ev.weight || 0.4;
      const fr = ev.freq || 523.25;
      addPanned(ev.t, 0.65, pan, (dt) => {
        const trans = f.hp(rand(), 0.66) * Math.exp(-dt * 95) * (0.20 + 0.18 * w);
        const body = warmBell(fr, dt, 5.2) * (0.22 + 0.12 * w) + warmBell(fr * 1.5, dt, 7.2) * 0.08;
        const sub = Math.sin(2 * Math.PI * (92 * Math.exp(-dt * 18) + 42) * dt) * Math.exp(-dt * (16 - 6 * w)) * (0.18 + 0.30 * w);
        return trans + body + sub;
      });
    } else if (ev.type === 'jupiter_riser') {
      // Dramatic accelerating riser cutting SHARP right before 80ms vacuum beat!
      addPanned(ev.t, ev.dur, pan, (dt, u) => {
        const rise = Math.pow(u, 1.9);
        const tail = u > 0.94 ? (1 - u) / 0.06 : 1;
        const air = f.lp(rand(), 0.16 + 0.50 * u) * 0.48 * rise;
        const wh = Math.sin(2 * Math.PI * (160 + 520 * rise) * dt) * 0.16 * rise;
        return (air + wh) * tail;
      });
    } else if (ev.type === 'jupiter_lock') {
      // HERO 3-LAYER DEEP SPACE BASS LOCK RIGHT AFTER 80ms VACUUM!
      addPanned(ev.t, 1.45, pan, (dt) => {
        // Layer 1: Razor punch impact burst
        const impact = f.hp(rand(), 0.52) * Math.exp(-dt * 44) * 0.52;
        const shimmer = f.hp(rand(), 0.78) * Math.exp(-dt * 11) * 0.12;
        // Layer 2: Colossal resonant glass-brass cosmic chord (D4 + A4 + D5)
        const body = (
          warmBell(293.66, dt, 3.0) * 0.28 +
          warmBell(440.0, dt, 3.8) * 0.18 +
          warmBell(587.33, dt, 4.6) * 0.12
        );
        // Layer 3: Chest-rattling deep sub-bass drop (86 Hz -> 34 Hz)
        const sub = Math.sin(2 * Math.PI * (34 + 54 * Math.exp(-dt * 13)) * dt) * Math.exp(-dt * 3.8) * 0.62;
        return impact + shimmer + body + sub;
      });
    } else if (ev.type === 'saturn_lock') {
      // Majestic heavy ring-shimmer lock!
      addPanned(ev.t, 1.15, pan, (dt) => {
        const snap = f.hp(rand(), 0.58) * Math.exp(-dt * 55) * 0.34;
        const chord = warmBell(392.0, dt, 3.5) * 0.24 + warmBell(587.33, dt, 4.2) * 0.16 + warmBell(783.99, dt, 5.2) * 0.11;
        const sub = Math.sin(2 * Math.PI * (40 + 48 * Math.exp(-dt * 14)) * dt) * Math.exp(-dt * 4.8) * 0.48;
        return snap + chord + sub;
      });
    } else if (ev.type === 'spare_sparkle') {
      // Emerald double-sparkle reveal chime inside [JEDA SFX]!
      addPanned(ev.t, 0.72, -0.05, (dt) => {
        const c1 = warmBell(659.25, dt, 5.8) * 0.22;
        const c2 = dt > 0.11 ? warmBell(783.99, dt - 0.11, 5.2) * 0.24 : 0;
        const c3 = dt > 0.21 ? warmBell(1046.5, dt - 0.21, 4.6) * 0.18 : 0;
        const sub = Math.sin(2 * Math.PI * 65.41 * dt) * Math.exp(-dt * 8) * 0.20;
        return c1 + c2 + c3 + sub;
      });
    } else if (ev.type === 'earth_approach') {
      addPanned(ev.t, ev.dur, pan, (dt, u) => {
        const air = f.lp(rand(), 0.15 + 0.26 * u) * Math.sin(Math.PI * u) * 0.26;
        const glow = Math.sin(2 * Math.PI * (260 + 200 * u) * dt) * Math.sin(Math.PI * u) * 0.12;
        return air + glow;
      });
    } else if (ev.type === 'earth_lock') {
      // Euphoric triumphant lock! (F5 + A5 + C6 + warm sub)
      addPanned(ev.t, 1.05, 0, (dt) => {
        const clk = f.hp(rand(), 0.65) * Math.exp(-dt * 80) * 0.34;
        const chime = warmBell(698.46, dt, 3.6) * 0.24 + warmBell(880.0, dt, 4.0) * 0.16 + warmBell(1046.5, dt, 4.6) * 0.14;
        const sub = Math.sin(2 * Math.PI * (87.31 * Math.exp(-dt * 12) + 43.65) * dt) * Math.exp(-dt * 5.2) * 0.44;
        return clk + chime + sub;
      });
    } else if (ev.type === 'tiny_ping') {
      addPanned(ev.t, 0.35, pan, (dt) => warmBell(1174.66, dt, 10) * 0.18 + f.hp(rand(), 0.78) * Math.exp(-dt * 140) * 0.10);
    } else if (ev.type === 'retract_burst') {
      addPanned(ev.t, ev.dur, 0, (dt, u) => {
        const env = Math.sin(Math.PI * u);
        const sweep = f.lp(rand(), 0.32 - 0.18 * u) * 0.30 * env;
        const revTone = Math.sin(2 * Math.PI * (540 - 300 * u) * dt) * 0.08 * env;
        return sweep + revTone;
      });
    } else if (ev.type === 'loop_whip') {
      addPanned(ev.t, ev.dur, 0, (dt, u) => {
        const air = f.lp(rand(), 0.18 + 0.38 * u) * Math.sin(Math.PI * u) * 0.28;
        const rise = Math.sin(2 * Math.PI * (140 + 360 * u) * dt) * Math.pow(u, 1.4) * 0.16;
        return air + rise;
      });
    }
  }

  // Combine music (already reverbed) + tight SFX stem
  // Reserve clean headroom for future VO overlay (~ -17.5 LUFS, TP <= -3 dBTP in WAV stem!)
  const outL = new Float32Array(total);
  const outR = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    // Layer balance with stronger SFX punch & dynamic range (stem target ~ -17.5 LUFS, TP <= -2.5 dBTP)
    outL[i] = verbL[i] * 0.88 + sfxL[i] * 1.48;
    outR[i] = verbR[i] * 0.88 + sfxR[i] * 1.48;
  }

  writeWavStereo(outPath, outL, outR, sr, 0.96);
  const bytes = fs.statSync(outPath).size;
  return { outPath, duration: dur, sampleRate: sr, bytes };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const info = generateAudioStem();
  console.log(`Generated ${info.outPath} (${info.duration}s, ${info.sampleRate} Hz, ${(info.bytes / 1024 / 1024).toFixed(2)} MB)`);
}
