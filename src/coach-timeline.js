// Single source of truth for the Seven Mornings 12-second editorial shorts.
// All animations, word timings, camera drift, artifact motion, and audio cues
// derive purely from `t` (seconds in [0, 12.0]) so window.renderAtTime(t) is 100% deterministic.

export const FPS = 60;
export const DURATION = 12.0;
export const TOTAL_FRAMES = Math.round(DURATION * FPS);
export const VIDEO_WIDTH = 1080;
export const VIDEO_HEIGHT = 1920;

// Universal 9:16 vertical video safe area (TikTok / YouTube Shorts / Reels)
export const SAFE_AREA = {
  top: 0.14,
  right: 0.16,
  bottom: 0.22,
  left: 0.06,
};

// Choreography beats (seconds)
export const T_HEADER_IN = 0.0;
export const T_LEAD_START = 0.18;
export const T_LEAD_END = 2.55;
export const T_PIVOT_IN = 2.85;
export const T_PUNCH_START = 3.45;
export const T_PUNCH_END = 5.35;
export const T_UNDERLINE_START = 4.95;
export const T_UNDERLINE_END = 5.85;
export const T_NOTE_START = 7.05;
export const T_NOTE_END = 8.05;
export const T_SEAL_PEAK = 8.35;
export const T_EXHALE_START = 11.25;

export function clamp(v, lo = 0, hi = 1) {
  return Math.max(lo, Math.min(hi, v));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function easeOutCubic(t) {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

export function easeOutQuart(t) {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 4);
}

export function easeInOutSine(t) {
  const c = clamp(t, 0, 1);
  return -(Math.cos(Math.PI * c) - 1) / 2;
}

export function splitWords(text) {
  return String(text || '').trim().split(/\s+/).filter(Boolean);
}

/**
 * Returns deterministic reveal start times for each word in lead and punch clauses.
 * Shared identically between DOM text animation and procedural audio ticks.
 */
export function getWordSchedule(dayEntry) {
  const leadWords = splitWords(dayEntry.lead);
  const punchWords = splitWords(dayEntry.punch);

  const leadStep = leadWords.length > 1 ? (T_LEAD_END - T_LEAD_START - 0.55) / (leadWords.length - 1) : 0;
  const punchStep = punchWords.length > 1 ? (T_PUNCH_END - T_PUNCH_START - 0.55) / (punchWords.length - 1) : 0;

  return {
    lead: leadWords.map((word, i) => ({
      word,
      index: i,
      tStart: Number((T_LEAD_START + i * leadStep).toFixed(4)),
      dur: 0.52,
    })),
    punch: punchWords.map((word, i) => ({
      word,
      index: i,
      tStart: Number((T_PUNCH_START + i * punchStep).toFixed(4)),
      dur: 0.58,
    })),
  };
}

/**
 * Returns the exact audio event log synced to the visual timeline for a given day.
 */
export function getCoachEvents(dayEntry) {
  const sched = getWordSchedule(dayEntry);
  const events = [
    { type: 'card_open', time: 0.08, intensity: 1.0 },
    { type: 'pivot_swell', time: T_PIVOT_IN, intensity: 0.85 },
    { type: 'punch_land', time: T_PUNCH_START, intensity: 1.0 },
    { type: 'underline_sweep', time: T_UNDERLINE_START, intensity: 0.72 },
    { type: 'note_chime', time: T_NOTE_START, intensity: 0.85 },
    { type: 'seal_glow', time: T_SEAL_PEAK, intensity: 0.65 },
  ];

  const leadCount = Math.max(1, sched.lead.length - 1);
  for (const w of sched.lead) {
    events.push({
      type: 'word_tick',
      group: 'lead',
      time: w.tStart,
      pan: lerp(-0.38, 0.38, w.index / leadCount),
      index: w.index,
      intensity: 0.55,
    });
  }

  const punchCount = Math.max(1, sched.punch.length - 1);
  for (const w of sched.punch) {
    events.push({
      type: 'word_tick',
      group: 'punch',
      time: w.tStart,
      pan: lerp(-0.32, 0.32, w.index / punchCount),
      index: w.index,
      intensity: 0.82,
    });
  }

  events.sort((a, b) => a.time - b.time);
  return events;
}

/**
 * Returns camera & global editorial state at exact time `t`.
 */
export function getCoachState(tRaw) {
  const t = clamp(tRaw, 0, DURATION);
  const progress = t / DURATION;

  // Frame 0 is immediately crisp and composed — never a blank black frame
  const headerAlpha = lerp(0.86, 1.0, easeOutCubic(t / 0.42));
  const ruleProgress = lerp(0.28, 1.0, easeOutQuart(t / 0.85));
  const kickerAlpha = lerp(0.55, 1.0, easeOutCubic((t - 0.04) / 0.55));
  const underlineProgress = easeOutQuart((t - T_UNDERLINE_START) / (T_UNDERLINE_END - T_UNDERLINE_START));
  const noteProgress = easeOutCubic((t - T_NOTE_START) / (T_NOTE_END - T_NOTE_START));
  const sealGlow = smoothstep(T_UNDERLINE_START, T_SEAL_PEAK, t) * (1 - 0.25 * smoothstep(T_EXHALE_START, DURATION, t));

  // Calm exhale right at the tail keeps the final frame legible and loop-friendly
  const exhale = 1.0 - 0.14 * smoothstep(T_EXHALE_START, DURATION, t);

  // Artifact settles progressively from slightly offset to poised lock at punchline
  const alignProgress = easeOutQuart((t - 0.15) / 5.4);
  const phaseLabel =
    t < T_PIVOT_IN
      ? 'OPEN'
      : t < T_NOTE_START
      ? 'LINE'
      : t < T_EXHALE_START
      ? 'HOLD'
      : 'OUTRO';

  // Camera glides slowly forward with subtle lateral breathing (tight range keeps framing locked)
  const camZ = lerp(9.05, 8.45, easeInOutSine(progress));
  const camX = Math.sin(progress * Math.PI * 1.15) * 0.36;
  const camY = lerp(-0.08, 0.14, easeInOutSine(progress));

  return {
    t,
    progress,
    phaseLabel,
    headerAlpha,
    ruleProgress,
    kickerAlpha,
    underlineProgress,
    noteProgress,
    sealGlow,
    exhale,
    alignProgress,
    camera: { x: camX, y: camY, z: camZ },
  };
}
