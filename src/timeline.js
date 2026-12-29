// Single source of truth for world geometry, deterministic physics, events,
// camera choreography, and HUD cues. Shared by the browser 3D scene and the
// Node procedural audio synthesizer so visuals and sound stay sample-accurate.

export const FPS = 60;
export const DURATION = 12.0;
export const TOTAL_FRAMES = Math.round(DURATION * FPS);
export const VIDEO_WIDTH = 1080;
export const VIDEO_HEIGHT = 1920;

// Universal 9:16 vertical video safe area (fractions of frame width/height).
// Clears TikTok, YouTube Shorts, and Instagram Reels UI overlays:
// top tabs/status bar (14%), bottom captions/handle (22%), right action icons (16%), left edge (6%).
export const SAFE_AREA = {
  top: 0.14,
  right: 0.16,
  bottom: 0.22,
  left: 0.06,
};

export const MARBLE_RADIUS = 0.42;
export const PEG_RADIUS = 0.21;

export const MARBLES = [
  {
    id: 0,
    key: 'ruby',
    name: 'RUBY',
    label: 'Ruby',
    hex: '#ff2d55',
    glowHex: '#ff6b8a',
    darkHex: '#69091e',
    ribbonHex: '#ff335c',
    podiumPos: [-2.05, 0.90, 16.85],
    podiumRadius: 1.02,
    haloOffsetX: -0.95,
    haloOffsetY: 0.16,
    launchX: -1.10,
    finishRealTime: 10.27,
  },
  {
    id: 1,
    key: 'cyan',
    name: 'CYAN',
    label: 'Cyan',
    hex: '#00e5ff',
    glowHex: '#73f4ff',
    darkHex: '#004757',
    ribbonHex: '#00d9ff',
    podiumPos: [2.05, 0.90, 16.85],
    podiumRadius: 1.02,
    haloOffsetX: 1.05,
    haloOffsetY: -0.14,
    launchX: 1.12,
    finishRealTime: 10.35,
  },
  {
    id: 2,
    key: 'gold',
    name: 'GOLD',
    label: 'Gold',
    hex: '#ffbe0b',
    glowHex: '#ffe57a',
    darkHex: '#6e4700',
    ribbonHex: '#ffc414',
    podiumPos: [0.0, 1.48, 16.45],
    podiumRadius: 1.24,
    haloOffsetX: 0.0,
    haloOffsetY: 0.08,
    launchX: 0.0,
    finishRealTime: 10.18,
  },
];

export const WINNER_ID = 2; // Gold pulls off the dramatic comeback win!

// Plinko board coordinate frame (faces slightly up & directly toward +Z camera)
export const PLINKO_ORIGIN = { x: 0, y: 11.4, z: 2.5 };
export const PLINKO_END = { x: 0, y: 4.5, z: 7.3 };
export const PLINKO_WIDTH = 7.9;
export const PLINKO_LENGTH = Math.hypot(
  PLINKO_END.y - PLINKO_ORIGIN.y,
  PLINKO_END.z - PLINKO_ORIGIN.z
);
// Unit vector pointing down the Plinko board
export const PLINKO_DOWN = {
  x: 0,
  y: (PLINKO_END.y - PLINKO_ORIGIN.y) / PLINKO_LENGTH,
  z: (PLINKO_END.z - PLINKO_ORIGIN.z) / PLINKO_LENGTH,
};
// Outward normal pointing toward camera / sky
export const PLINKO_NORMAL = {
  x: 0,
  y: PLINKO_DOWN.z,
  z: -PLINKO_DOWN.y,
};

export const FINISH_HALO = {
  x: 0,
  y: 3.65,
  z: 13.75,
  radius: 2.55,
  tube: 0.16,
};

// Timeline boundaries (real seconds)
export const T_GATE_OPEN = 0.14;
export const T_SLIDE_START = 0.0;
export const T_CHUTE_END = 4.20;
export const T_HAMMER_END = 6.25;
export const T_HAMMER_HIT_CYAN = 5.18;
export const T_HAMMER_NEAR_MISS_RUBY = 4.92;
export const T_PLINKO_START = 6.25;
export const T_PLINKO_END = 8.48;
export const T_SCOOP_END = 9.05;
export const T_SLOWMO_IN = 9.28;
export const T_SLOWMO_OUT = 10.12;
export const T_FINISH = MARBLES[WINNER_ID].finishRealTime; // 10.18s

// --- Math helpers ---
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

export function smootherstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function easeOutCubic(t) {
  const u = 1 - clamp(t);
  return 1 - u * u * u;
}

export function easeInOutQuad(t) {
  const u = clamp(t);
  return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
}

export function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const u = clamp(t);
  return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
}

function cubicHermite(p0, m0, p1, m1, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1;
  const h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2;
  const h11 = t3 - t2;
  return h00 * p0 + h10 * m0 + h01 * p1 + h11 * m1;
}

function cubicHermiteDeriv(p0, m0, p1, m1, t) {
  const t2 = t * t;
  const dh00 = 6 * t2 - 6 * t;
  const dh10 = 3 * t2 - 4 * t + 1;
  const dh01 = -6 * t2 + 6 * t;
  const dh11 = 3 * t2 - 2 * t;
  return dh00 * p0 + dh10 * m0 + dh01 * p1 + dh11 * m1;
}

// Smooth monotonic keyframe evaluator (Catmull-Rom / monotone slopes)
function evalCurve(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  const last = keys.length - 1;
  if (t >= keys[last][0]) return keys[last][1];
  let i = 0;
  while (i < last - 1 && t > keys[i + 1][0]) i++;
  const [t0, y0] = keys[i];
  const [t1, y1] = keys[i + 1];
  const h = t1 - t0;
  const u = (t - t0) / h;

  const slope = (idx) => {
    if (idx === 0) return (keys[1][1] - keys[0][1]) / (keys[1][0] - keys[0][0]);
    if (idx === last)
      return (keys[last][1] - keys[last - 1][1]) / (keys[last][0] - keys[last - 1][0]);
    const [ta, ya] = keys[idx - 1];
    const [tb, yb] = keys[idx];
    const [tc, yc] = keys[idx + 1];
    const d1 = (yb - ya) / (tb - ta);
    const d2 = (yc - yb) / (tc - tb);
    if (d1 * d2 <= 0) return 0;
    return (d1 + d2) * 0.5;
  };

  return cubicHermite(y0, slope(i) * h, y1, slope(i + 1) * h, u);
}

// --- Unified Chute + Hammer Arena Spine (p in [0, 1]) ---
// p = 0.00 -> 0.67: Sculpted banked S-curves (t = 0.0 -> 4.20)
// p = 0.67 -> 1.00: Wide Brass Hammer Arena Deck (t = 4.20 -> 6.25)
export const CHUTE_SPLIT_P = 0.67;

export function getCourseHalfWidth(p) {
  // Smoothly widens from 2.25 on the S-curve track to 3.15 in the Hammer Arena
  // and gently widens to 3.95 where it meets the Plinko board
  const arenaBlend = smoothstep(0.50, 0.78, p);
  const plinkoBlend = smoothstep(0.86, 1.0, p);
  return lerp(2.28, 3.15, arenaBlend) + plinkoBlend * 0.80;
}

export function getCourseCenter(pRaw) {
  const p = clamp(pRaw, 0, 1);
  if (p <= CHUTE_SPLIT_P) {
    const s = p / CHUTE_SPLIT_P;
    const x = 2.25 * Math.sin(2 * Math.PI * s) * Math.sin(Math.PI * s);
    const y = lerp(26.4, 16.05, s) - 0.35 * Math.sin(Math.PI * s);
    // Strictly forward-advancing Z so frame right vector never degenerates or flips
    const z = lerp(-3.4, 0.25, s) - 0.18 * Math.sin(Math.PI * s);
    return { x, y, z };
  }
  const s = (p - CHUTE_SPLIT_P) / (1 - CHUTE_SPLIT_P);
  // Matches position & approximate forward/down tangent at p = CHUTE_SPLIT_P
  const y = cubicHermite(16.05, -4.45, PLINKO_ORIGIN.y, PLINKO_DOWN.y * PLINKO_LENGTH * 0.55, s);
  const z = cubicHermite(0.05, 1.85, PLINKO_ORIGIN.z, PLINKO_DOWN.z * PLINKO_LENGTH * 0.55, s);
  return { x: 0, y, z };
}

export function getCourseFrame(pRaw) {
  const p = clamp(pRaw, 0, 1);
  const eps = 0.0015;
  const pA = clamp(p - eps, 0, 1);
  const pB = clamp(p + eps, 0, 1);
  const pos = getCourseCenter(p);
  const a = getCourseCenter(pA);
  const b = getCourseCenter(pB);
  const tx = b.x - a.x;
  const ty = b.y - a.y;
  const tz = b.z - a.z;
  const tLen = Math.hypot(tx, ty, tz) || 1;
  const tangent = { x: tx / tLen, y: ty / tLen, z: tz / tLen };

  // Cross(worldUp=(0,1,0), tangent) = (tz, 0, -tx) -> strictly +X because tz > 0 everywhere
  let rx = tangent.z;
  let ry = 0;
  let rz = -tangent.x;
  const rLen = Math.hypot(rx, ry, rz) || 1;
  rx /= rLen;
  rz /= rLen;

  // Normal = Cross(tangent, right) -> points upward & toward +Z viewer
  let nx = tangent.y * rz - tangent.z * ry;
  let ny = tangent.z * rx - tangent.x * rz;
  let nz = tangent.x * ry - tangent.y * rx;
  const nLen = Math.hypot(nx, ny, nz) || 1;
  nx /= nLen;
  ny /= nLen;
  nz /= nLen;

  // Gentle sculptural banking on S-curves only (level at launch gate & Hammer Arena)
  const sBank = p / CHUTE_SPLIT_P;
  const bankAmount =
    p < CHUTE_SPLIT_P
      ? -0.14 * Math.cos(2 * Math.PI * sBank) * Math.sin(Math.PI * sBank) * smoothstep(0.05, 0.18, sBank)
      : 0;
  const cosB = Math.cos(bankAmount);
  const sinB = Math.sin(bankAmount);

  const right = {
    x: rx * cosB + nx * sinB,
    y: ry * cosB + ny * sinB,
    z: rz * cosB + nz * sinB,
  };
  const normal = {
    x: -rx * sinB + nx * cosB,
    y: -ry * sinB + ny * cosB,
    z: -rz * sinB + nz * cosB,
  };

  return { pos, tangent, right, normal, halfWidth: getCourseHalfWidth(p), bank: bankAmount };
}

// --- Plinko Peg Grid & Deterministic Bounce Paths ---
export const PEGS = [];
const PEG_ROWS = 6;
const PEG_DX = 1.56;
const PEG_DY = 1.06;
const PEG_V0 = 1.08;

for (let r = 0; r < PEG_ROWS; r++) {
  const isOdd = r % 2 === 1;
  const count = isOdd ? 4 : 5;
  const v = PEG_V0 + r * PEG_DY;
  for (let c = 0; c < count; c++) {
    const u = (c - (count - 1) / 2) * PEG_DX;
    PEGS.push({
      id: PEGS.length,
      row: r,
      col: c,
      u,
      v,
      worldPos: plinkoLocalToWorld(u, v, 0),
    });
  }
}

export function plinkoLocalToWorld(u, v, h = 0) {
  return {
    x: PLINKO_ORIGIN.x + u + PLINKO_NORMAL.x * h,
    y: PLINKO_ORIGIN.y + PLINKO_DOWN.y * v + PLINKO_NORMAL.y * h,
    z: PLINKO_ORIGIN.z + PLINKO_DOWN.z * v + PLINKO_NORMAL.z * h,
  };
}

function getPegByGrid(row, col) {
  return PEGS.find((p) => p.row === row && p.col === col);
}

// Each marble hits 6 staggered pegs (one per row), spaced so marbles stay cleanly
// separated while delivering dramatic visual zig-zags and chordal light flashes!
const CONTACT_DIST = MARBLE_RADIUS + PEG_RADIUS; // 0.63
const PLINKO_ROUTES = [
  // RUBY (left corridor zig-zag — tight crisp bounces, zero neighbor clipping)
  {
    marbleId: 0,
    entryU: -1.45,
    exitU: -1.45,
    hits: [
      { row: 0, col: 1, side: -1, t: 6.53 },
      { row: 1, col: 0, side: 1, t: 6.86 },
      { row: 2, col: 1, side: -1, t: 7.19 },
      { row: 3, col: 0, side: 1, t: 7.52 },
      { row: 4, col: 1, side: -1, t: 7.85 },
      { row: 5, col: 0, side: 1, t: 8.17 },
    ],
  },
  // CYAN (right corridor zig-zag — recovering from hammer bump!)
  {
    marbleId: 1,
    entryU: 1.55,
    exitU: 1.45,
    hits: [
      { row: 0, col: 3, side: 1, t: 6.58 },
      { row: 1, col: 3, side: -1, t: 6.91 },
      { row: 2, col: 3, side: 1, t: 7.24 },
      { row: 3, col: 3, side: -1, t: 7.56 },
      { row: 4, col: 3, side: 1, t: 7.89 },
      { row: 5, col: 3, side: -1, t: 8.21 },
    ],
  },
  // GOLD (center lightning comeback corridor!)
  {
    marbleId: 2,
    entryU: 0.02,
    exitU: 0.0,
    hits: [
      { row: 0, col: 2, side: -1, t: 6.55 },
      { row: 1, col: 1, side: 1, t: 6.87 },
      { row: 2, col: 2, side: -1, t: 7.18 },
      { row: 3, col: 1, side: 1, t: 7.48 },
      { row: 4, col: 2, side: -1, t: 7.77 },
      { row: 5, col: 1, side: 1, t: 8.06 },
    ],
  },
];

// Precompute exact peg-contact waypoints in (u, v) board coordinates
export const PEG_HIT_EVENTS = [];
const PLINKO_WAYPOINTS = PLINKO_ROUTES.map((route) => {
  const pts = [{ t: T_PLINKO_START, u: route.entryU, v: 0.0, isHit: false }];
  for (const hit of route.hits) {
    const peg = getPegByGrid(hit.row, hit.col);
    // Contact point rests just above-side of the peg so the marble kisses the rim
    // and visibly deflects outward away from the peg center!
    const contactU = peg.u + hit.side * CONTACT_DIST * 0.90;
    const contactV = peg.v - CONTACT_DIST * 0.44;
    pts.push({ t: hit.t, u: contactU, v: contactV, isHit: true, pegId: peg.id, side: hit.side });
    PEG_HIT_EVENTS.push({
      time: hit.t,
      pegId: peg.id,
      marbleId: route.marbleId,
      row: hit.row,
      worldPos: plinkoLocalToWorld(peg.u, peg.v, 0.25),
      contactPos: plinkoLocalToWorld(contactU, contactV, MARBLE_RADIUS),
    });
  }
  pts.push({ t: T_PLINKO_END, u: route.exitU, v: PLINKO_LENGTH, isHit: false });
  return pts;
});
PEG_HIT_EVENTS.sort((a, b) => a.time - b.time);

function evalPlinkoUV(marbleId, t) {
  const pts = PLINKO_WAYPOINTS[marbleId];
  if (t <= pts[0].t) return { u: pts[0].u, v: pts[0].v };
  const last = pts.length - 1;
  if (t >= pts[last].t) return { u: pts[last].u, v: pts[last].v };
  let i = 0;
  while (i < last - 1 && t > pts[i + 1].t) i++;
  const a = pts[i];
  const b = pts[i + 1];
  const f = clamp((t - a.t) / (b.t - a.t), 0, 1);

  // Crisp bounce curve pushing cleanly away from the struck peg rim
  const v = lerp(a.v, b.v, f);
  let arcOffset = 0;
  if (a.isHit && b.isHit) {
    arcOffset = a.side * 0.22 * Math.sin(Math.PI * f);
  }
  const hop =
    a.isHit && f < 0.85 ? 0.14 * Math.sin(Math.PI * (f / 0.85)) : 0;

  const u = lerp(a.u, b.u, f) + arcOffset;
  return { u, v, hop };
}

// --- Stage 5: Accelerator Launch Scoop (t in [T_PLINKO_END, T_SCOOP_END]) ---
export function getScoopPoint(xLane, sRaw) {
  const s = clamp(sRaw, 0, 1);
  // Connects seamlessly from PLINKO_END with downward tangent into upward jump lip!
  const y = cubicHermite(PLINKO_END.y, PLINKO_DOWN.y * 5.1, 3.35, 3.6, s);
  const z = cubicHermite(PLINKO_END.z, PLINKO_DOWN.z * 5.1, 10.15, 5.2, s);
  // Gently curves lane X toward the launch slot
  return { x: xLane, y, z };
}

export function getScoopFrame(xLane, sRaw) {
  const s = clamp(sRaw, 0, 1);
  const eps = 0.005;
  const p = getScoopPoint(xLane, s);
  const a = getScoopPoint(xLane, clamp(s - eps, 0, 1));
  const b = getScoopPoint(xLane, clamp(s + eps, 0, 1));
  const ty = b.y - a.y;
  const tz = b.z - a.z;
  const len = Math.hypot(ty, tz) || 1;
  const tangent = { x: 0, y: ty / len, z: tz / len };
  const normal = { x: 0, y: tangent.z, z: -tangent.y };
  return { pos: p, tangent, normal };
}

// --- Hammer Gate Kinematics (Stage 3: centered at pHammer) ---
export const HAMMER_P = 0.825;
export const HAMMER_FRAME = getCourseFrame(HAMMER_P);

// Returns swing angles (radians) for left & right counter-swinging brass hammers
export function getHammerAngles(t) {
  // Engineered so at t = 4.92s RUBY narrowly threads the center gap,
  // and at t = 5.18s the RIGHT hammer clips CYAN's outer path cleanly!
  const freq = 2.45;
  const phase = (t - T_HAMMER_HIT_CYAN) * freq;
  // Right hammer hits vertical-down (sweeping low across right lane u ≈ +1.2) at t = 5.18s
  const rightAngle = 0.36 + 0.92 * Math.sin(phase - 0.14);
  const leftAngle = -0.36 - 0.92 * Math.sin(phase + 0.55);
  return { leftAngle, rightAngle };
}

// --- Progress & Lane Curves along Chute + Hammer Arena (t in [0, T_HAMMER_END]) ---
const COURSE_PROGRESS_KEYS = [
  // RUBY: aggressive start, leads at S-curve mid, threads hammer cleanly
  [
    [0.0, 0.00],
    [0.14, 0.005],
    [0.85, 0.16],
    [1.85, 0.34],
    [2.95, 0.50],
    [4.20, CHUTE_SPLIT_P],
    [4.92, HAMMER_P],
    [5.55, 0.91],
    [6.25, 1.00],
  ],
  // CYAN: fast middle surge, clips hammer at 5.18s and loses momentum slightly
  [
    [0.0, 0.00],
    [0.14, 0.005],
    [0.85, 0.14],
    [1.85, 0.37],
    [2.95, 0.53],
    [4.20, CHUTE_SPLIT_P - 0.006],
    [5.18, HAMMER_P],
    [5.68, 0.895],
    [6.25, 1.00],
  ],
  // GOLD: starts 3rd, holds steady, slips past staggered Cyan right after hammer!
  [
    [0.0, 0.00],
    [0.14, 0.005],
    [0.85, 0.12],
    [1.85, 0.30],
    [2.95, 0.47],
    [4.20, CHUTE_SPLIT_P - 0.015],
    [5.18, HAMMER_P - 0.018],
    [5.72, 0.925],
    [6.25, 1.00],
  ],
];

const COURSE_LANE_KEYS = [
  // RUBY: sweeps inside-left cleanly separated from Cyan & Gold
  [
    [0.0, -1.28],
    [1.2, -1.30],
    [2.3, -1.25],
    [3.3, -1.35],
    [4.2, -1.10],
    [4.92, -0.35], // threads needle!
    [5.5, -1.25],
    [6.25, -1.45],
  ],
  // CYAN: stays outside-right cleanly separated, then gets knocked wide right by hammer!
  [
    [0.0, 1.28],
    [1.1, 1.28],
    [2.1, 1.20],
    [3.2, 1.22],
    [4.2, 1.15],
    [5.18, 1.18], // struck right here!
    [5.52, 2.08], // sparks & knocked outward
    [6.25, 1.55],
  ],
  // GOLD: holds dramatic center-pocket drafting line!
  [
    [0.0, 0.0],
    [1.3, 0.02],
    [2.4, 0.06],
    [3.5, -0.02],
    [4.2, 0.02],
    [5.18, -0.32],
    [5.85, 0.0],
    [6.25, 0.02],
  ],
];

// --- Bullet-Time Dilation Mapping for Dramatic Mid-Air Apex ---
// Converts real video time -> simulation flight progress smoothly.
export function getSlowMoFactor(realT) {
  const enter = smoothstep(T_SLOWMO_IN - 0.16, T_SLOWMO_IN + 0.14, realT);
  const exit = smoothstep(T_SLOWMO_OUT - 0.14, T_SLOWMO_OUT + 0.18, realT);
  const amount = enter * (1 - exit);
  return lerp(1.0, 0.34, amount);
}

function evalFlightProgress(marbleId, realT) {
  const m = MARBLES[marbleId];
  return integrateFlightU(T_SCOOP_END, m.finishRealTime, realT);
}

function integrateFlightU(t0, t1, t) {
  if (t <= t0) return 0;
  const steps = 40;
  const dtTotal = t1 - t0;
  const dtStep = dtTotal / steps;
  let totalWeight = 0;
  let accWeight = 0;
  const clampedT = clamp(t, t0, t1 * 1.4);
  const weights = new Float64Array(steps);
  for (let i = 0; i < steps; i++) {
    const mid = t0 + (i + 0.5) * dtStep;
    const w = getSlowMoFactor(mid);
    weights[i] = w;
    totalWeight += w;
  }
  if (clampedT <= t1) {
    const pos = ((clampedT - t0) / dtTotal) * steps;
    const full = Math.floor(pos);
    const frac = pos - full;
    for (let i = 0; i < full && i < steps; i++) accWeight += weights[i];
    if (full < steps) accWeight += weights[full] * frac;
    return accWeight / totalWeight;
  }
  // Beyond halo: continue cleanly at full speed
  const extraT = clampedT - t1;
  return 1 + extraT / (dtTotal * (totalWeight / steps));
}

// Compute exact world position, spin angle, and velocity for marble `id` at real time `t`
export function getMarbleState(id, tRaw) {
  const t = clamp(tRaw, 0, DURATION);
  const m = MARBLES[id];

  // Small deterministic post-hammer wobble for Cyan
  let cyanKnock = 0;
  if (id === 1 && t > T_HAMMER_HIT_CYAN && t < T_HAMMER_HIT_CYAN + 0.55) {
    const dt = (t - T_HAMMER_HIT_CYAN) / 0.55;
    cyanKnock = 0.24 * Math.sin(dt * Math.PI) * Math.exp(-dt * 2.2);
  }

  let pos;
  let stage = 'chute';
  let spinAxis = { x: 1, y: 0, z: 0 };

  if (t <= T_HAMMER_END) {
    const p = evalCurve(COURSE_PROGRESS_KEYS[id], t);
    const lane = evalCurve(COURSE_LANE_KEYS[id], t);
    const frame = getCourseFrame(p);
    stage = p < CHUTE_SPLIT_P ? 'chute' : 'hammer';

    pos = {
      x: frame.pos.x + frame.right.x * lane + frame.normal.x * (MARBLE_RADIUS + cyanKnock),
      y: frame.pos.y + frame.right.y * lane + frame.normal.y * (MARBLE_RADIUS + cyanKnock),
      z: frame.pos.z + frame.right.z * lane + frame.normal.z * (MARBLE_RADIUS + cyanKnock),
    };
    spinAxis = { x: frame.right.x, y: frame.right.y, z: frame.right.z };
  } else if (t <= T_PLINKO_END) {
    stage = 'plinko';
    const { u, v, hop } = evalPlinkoUV(id, t);
    pos = plinkoLocalToWorld(u, v, MARBLE_RADIUS + (hop || 0));
  } else if (t <= T_SCOOP_END) {
    stage = 'scoop';
    const s = (t - T_PLINKO_END) / (T_SCOOP_END - T_PLINKO_END);
    const laneX = lerp(PLINKO_ROUTES[id].exitU, m.launchX, smoothstep(0, 1, s));
    const frame = getScoopFrame(laneX, s);
    pos = {
      x: frame.pos.x + frame.normal.x * MARBLE_RADIUS,
      y: frame.pos.y + frame.normal.y * MARBLE_RADIUS,
      z: frame.pos.z + frame.normal.z * MARBLE_RADIUS,
    };
  } else if (t <= m.finishRealTime) {
    stage = 'flight';
    const u = evalFlightProgress(id, t);
    const lip = getScoopFrame(m.launchX, 1.0);
    const startX = lip.pos.x + lip.normal.x * MARBLE_RADIUS;
    const startY = lip.pos.y + lip.normal.y * MARBLE_RADIUS;
    const startZ = lip.pos.z + lip.normal.z * MARBLE_RADIUS;

    const endX = FINISH_HALO.x + m.haloOffsetX;
    const endY = FINISH_HALO.y + m.haloOffsetY;
    const endZ = FINISH_HALO.z;

    // Parabolic ballistic arc soaring high and clean through the halo
    const peakLift = id === 2 ? 1.95 : id === 0 ? 1.82 : 1.72;
    const x = lerp(startX, endX, easeInOutQuad(u));
    const z = lerp(startZ, endZ, u);
    const baseLineY = lerp(startY, endY, u);
    const y = baseLineY + peakLift * 4 * u * (1 - u);
    pos = { x, y, z };
  } else {
    stage = 'podium';
    const dt = t - m.finishRealTime;
    const startX = FINISH_HALO.x + m.haloOffsetX;
    const startY = FINISH_HALO.y + m.haloOffsetY;
    const startZ = FINISH_HALO.z;
    const [px, pyTop, pz] = m.podiumPos;
    const landY = pyTop + MARBLE_RADIUS;
    const tImpact = 0.34;

    if (dt <= tImpact) {
      const f = dt / tImpact;
      pos = {
        x: lerp(startX, px, easeOutCubic(f)),
        y: lerp(startY, landY, f * f),
        z: lerp(startZ, pz, f),
      };
    } else {
      const bt = dt - tImpact;
      // Two crisp damped bounces onto the podium surface
      const b1Dur = 0.34;
      const b2Dur = 0.22;
      let bounceY = 0;
      if (bt < b1Dur) {
        const bf = bt / b1Dur;
        bounceY = 0.62 * Math.sin(Math.PI * bf);
      } else if (bt < b1Dur + b2Dur) {
        const bf = (bt - b1Dur) / b2Dur;
        bounceY = 0.20 * Math.sin(Math.PI * bf);
      }
      pos = {
        x: px,
        y: landY + bounceY,
        z: pz,
      };
    }
  }

  // Approximate linear speed & spin angle analytically from finite difference
  const dt = 0.012;
  let speed = 0;
  if (t > 0.001 && t < DURATION - 0.001) {
    const pA = getMarblePosQuick(id, clamp(t - dt, 0, DURATION));
    const pB = getMarblePosQuick(id, clamp(t + dt, 0, DURATION));
    speed = Math.hypot(pB.x - pA.x, pB.y - pA.y, pB.z - pA.z) / (2 * dt);
  }

  // Fast, believable forward rolling angle
  const spinAngle =
    t <= T_GATE_OPEN
      ? 0
      : t < T_SLOWMO_IN
      ? (t - T_GATE_OPEN) * 14.5 + id * 1.1
      : t < T_SLOWMO_OUT
      ? (T_SLOWMO_IN - T_GATE_OPEN) * 14.5 + (t - T_SLOWMO_IN) * 4.5 + id * 1.1
      : (T_SLOWMO_IN - T_GATE_OPEN) * 14.5 +
        (T_SLOWMO_OUT - T_SLOWMO_IN) * 4.5 +
        (t - T_SLOWMO_OUT) * 7.2 +
        id * 1.1;

  return { id, stage, pos, speed, spinAngle, spinAxis };
}

function getMarblePosQuick(id, t) {
  const m = MARBLES[id];
  if (t <= T_HAMMER_END) {
    const p = evalCurve(COURSE_PROGRESS_KEYS[id], t);
    const lane = evalCurve(COURSE_LANE_KEYS[id], t);
    const frame = getCourseFrame(p);
    return {
      x: frame.pos.x + frame.right.x * lane + frame.normal.x * MARBLE_RADIUS,
      y: frame.pos.y + frame.right.y * lane + frame.normal.y * MARBLE_RADIUS,
      z: frame.pos.z + frame.right.z * lane + frame.normal.z * MARBLE_RADIUS,
    };
  }
  if (t <= T_PLINKO_END) {
    const { u, v } = evalPlinkoUV(id, t);
    return plinkoLocalToWorld(u, v, MARBLE_RADIUS);
  }
  if (t <= T_SCOOP_END) {
    const s = (t - T_PLINKO_END) / (T_SCOOP_END - T_PLINKO_END);
    const laneX = lerp(PLINKO_ROUTES[id].exitU, m.launchX, smoothstep(0, 1, s));
    const frame = getScoopFrame(laneX, s);
    return {
      x: frame.pos.x + frame.normal.x * MARBLE_RADIUS,
      y: frame.pos.y + frame.normal.y * MARBLE_RADIUS,
      z: frame.pos.z + frame.normal.z * MARBLE_RADIUS,
    };
  }
  if (t <= m.finishRealTime) {
    const u = evalFlightProgress(id, t);
    const lip = getScoopFrame(m.launchX, 1.0);
    const endY = FINISH_HALO.y + m.haloOffsetY;
    const peakLift = id === 2 ? 1.95 : id === 0 ? 1.82 : 1.72;
    return {
      x: lerp(lip.pos.x, FINISH_HALO.x + m.haloOffsetX, easeInOutQuad(u)),
      y: lerp(lip.pos.y + lip.normal.y * MARBLE_RADIUS, endY, u) + peakLift * 4 * u * (1 - u),
      z: lerp(lip.pos.z + lip.normal.z * MARBLE_RADIUS, FINISH_HALO.z, u),
    };
  }
  const [px, pyTop, pz] = m.podiumPos;
  return { x: px, y: pyTop + MARBLE_RADIUS, z: pz };
}

// Compute live race rankings [firstId, secondId, thirdId] at time t
export function getRaceOrder(t) {
  if (t >= T_FINISH) return [2, 0, 1]; // Gold, Ruby, Cyan
  const states = MARBLES.map((m) => {
    const st = getMarbleState(m.id, t);
    // Combined forward score: lower Y + higher Z (adjusted cleanly on flight)
    let score;
    if (t <= T_HAMMER_END) {
      score = evalCurve(COURSE_PROGRESS_KEYS[m.id], t);
    } else if (t <= T_PLINKO_END) {
      score = 1.0 + evalPlinkoUV(m.id, t).v / PLINKO_LENGTH;
    } else if (t <= T_SCOOP_END) {
      score = 2.0 + (t - T_PLINKO_END) / (T_SCOOP_END - T_PLINKO_END) + (m.id === 2 ? 0.01 : 0);
    } else {
      score = 3.0 + evalFlightProgress(m.id, t);
    }
    return { id: m.id, score, y: st.pos.y };
  });
  states.sort((a, b) => b.score - a.score);
  return states.map((s) => s.id);
}

// --- Sound & VFX Event Log (single source of truth for audio synth + particles) ---
export function getEvents() {
  const events = [
    { type: 'gate_open', time: T_GATE_OPEN, intensity: 1.0 },
    { type: 'whoosh', time: 1.15, intensity: 0.7 },
    { type: 'whoosh', time: 2.65, intensity: 0.8 },
    { type: 'near_miss', time: T_HAMMER_NEAR_MISS_RUBY, intensity: 0.75 },
    {
      type: 'hammer_hit',
      time: T_HAMMER_HIT_CYAN,
      marbleId: 1,
      intensity: 1.0,
      worldPos: getMarblePosQuick(1, T_HAMMER_HIT_CYAN),
    },
    { type: 'launch_whoosh', time: T_SCOOP_END - 0.14, intensity: 1.0 },
    { type: 'slowmo_drop', time: T_SLOWMO_IN, intensity: 0.9 },
    {
      type: 'finish_win',
      time: MARBLES[2].finishRealTime,
      marbleId: 2,
      intensity: 1.0,
      worldPos: { x: FINISH_HALO.x + MARBLES[2].haloOffsetX, y: FINISH_HALO.y + MARBLES[2].haloOffsetY, z: FINISH_HALO.z },
    },
    {
      type: 'finish_pass',
      time: MARBLES[0].finishRealTime,
      marbleId: 0,
      intensity: 0.65,
    },
    {
      type: 'finish_pass',
      time: MARBLES[1].finishRealTime,
      marbleId: 1,
      intensity: 0.55,
    },
    { type: 'podium_land', time: MARBLES[2].finishRealTime + 0.34, marbleId: 2, intensity: 0.95 },
    { type: 'podium_land', time: MARBLES[0].finishRealTime + 0.34, marbleId: 0, intensity: 0.65 },
    { type: 'podium_land', time: MARBLES[1].finishRealTime + 0.34, marbleId: 1, intensity: 0.60 },
  ];
  for (const hit of PEG_HIT_EVENTS) {
    events.push({ type: 'peg_hit', ...hit, intensity: 0.8 });
  }
  events.sort((a, b) => a.time - b.time);
  return events;
}

// --- Cinematic 9:16 Camera Choreography ---
export function getCameraState(tRaw) {
  const t = clamp(tRaw, 0, DURATION);

  // Subtle deterministic micro-shake on impacts
  const shakeImpulse = (tHit, amp, decay) => {
    if (t < tHit || t > tHit + 0.65) return 0;
    const dt = t - tHit;
    return amp * Math.exp(-dt * decay);
  };
  const shakeMag =
    shakeImpulse(T_GATE_OPEN, 0.08, 12) +
    shakeImpulse(T_HAMMER_HIT_CYAN, 0.34, 9.5) +
    shakeImpulse(T_FINISH, 0.28, 7.5) +
    shakeImpulse(T_FINISH + 0.34, 0.14, 10);

  const shakeX = Math.sin(t * 97.3) * shakeMag;
  const shakeY = Math.cos(t * 113.7) * shakeMag * 0.85;

  // Dynamic focal point tracks the marble pack smoothly
  const s0 = getMarbleState(0, t).pos;
  const s1 = getMarbleState(1, t).pos;
  const s2 = getMarbleState(2, t).pos;
  const packX = (s0.x + s1.x + s2.x) / 3;
  const packY = (s0.y + s1.y + s2.y) / 3;
  const packZ = (s0.z + s1.z + s2.z) / 3;

  // Camera position & lookTarget keyframes blended seamlessly by stage
  const shotKeys = [
    // Opening hero angle — clear high 3/4 view directly down the launch chute at all 3 marbles!
    { t: 0.00, cx: 0.0, cy: 33.4, cz: 5.8, lx: 0.0, ly: 25.0, lz: -2.6, fov: 46, roll: 0.0 },
    { t: 0.65, cx: 1.4, cy: 31.2, cz: 8.6, lx: 0.1, ly: 23.6, lz: -2.2, fov: 47, roll: -0.02 },
    // Sweeping banked S-curve follow — marbles framed large and crystal clear
    { t: 1.95, cx: 4.8, cy: 25.6, cz: 10.6, lx: 0.4, ly: 21.4, lz: -1.6, fov: 46, roll: 0.026 },
    { t: 3.15, cx: -4.8, cy: 22.0, cz: 11.4, lx: -0.4, ly: 18.6, lz: -1.0, fov: 46, roll: -0.026 },
    // Lower angled framing for Hammer Gate so camera looks cleanly UNDER the brass crossbar!
    { t: 4.35, cx: 0.4, cy: 17.0, cz: 17.2, lx: 0.0, ly: 14.5, lz: 0.8, fov: 46, roll: 0.0 },
    { t: 5.35, cx: -0.6, cy: 16.0, cz: 17.4, lx: 0.0, ly: 13.8, lz: 1.5, fov: 46, roll: 0.015 },
    // Clean iconic frontal-tilted view of the Luminous Plinko Cascade!
    { t: 6.45, cx: 0.0, cy: 14.0, cz: 19.6, lx: 0.0, ly: 8.8, lz: 4.5, fov: 45, roll: 0.0 },
    { t: 8.20, cx: 0.3, cy: 10.2, cz: 19.4, lx: 0.0, ly: 6.0, lz: 6.2, fov: 46, roll: 0.0 },
    // Dramatic unobstructed side-rear-3/4 bullet-time shot separating all 3 marbles clearly!
    { t: 9.05, cx: 7.4, cy: 7.0, cz: 11.4, lx: 0.0, ly: 4.2, lz: 11.8, fov: 46, roll: -0.02 },
    { t: 9.72, cx: 7.2, cy: 7.2, cz: 10.6, lx: -0.2, ly: 4.1, lz: 12.8, fov: 45, roll: -0.028 },
    // Front-elevated clear impact view of the Finish Halo — leaves clean dark space for headline!
    { t: 10.22, cx: 2.2, cy: 6.4, cz: 25.0, lx: 0.0, ly: 4.9, lz: 14.2, fov: 46, roll: 0.0 },
    // Majestic Winner Podium hero reveal with open dark sky above the Halo for "GOLD WINS"!
    { t: 11.00, cx: -0.5, cy: 5.4, cz: 29.5, lx: 0.0, ly: 4.6, lz: 16.4, fov: 47, roll: 0.0 },
    { t: 12.00, cx: 0.5, cy: 5.5, cz: 30.0, lx: 0.0, ly: 4.6, lz: 16.4, fov: 47, roll: 0.0 },
  ];

  const evalField = (field) => evalCurve(shotKeys.map((k) => [k.t, k[field]]), t);

  // Subtle pack tracking bias keeps marbles comfortably centered during race
  const trackWeight =
    t < 6.25 ? 0.24 : t < 8.55 ? 0.14 : t < 10.15 ? 0.18 : 0.0;

  return {
    pos: {
      x: evalField('cx') + packX * trackWeight * 0.4 + shakeX,
      y: evalField('cy') + shakeY,
      z: evalField('cz'),
    },
    target: {
      x: evalField('lx') + packX * trackWeight,
      y: lerp(evalField('ly'), packY, trackWeight * 0.45),
      z: lerp(evalField('lz'), packZ, trackWeight * 0.35),
    },
    fov: evalField('fov'),
    roll: evalField('roll'),
    slowMoFactor: getSlowMoFactor(t),
  };
}

// --- Editorial HUD Overlay Cues (designed for 9:16 Reels/Shorts safe zones) ---
export function getHudState(t) {
  const rank = getRaceOrder(t);
  let mode = 'race';
  let headline = '';
  let subline = '';
  let opacity = 1;

  if (t < 2.35) {
    mode = 'hook';
    headline = 'PICK ONE COLOR';
    subline = '';
    opacity = t < 2.0 ? 1 : 1 - smoothstep(2.0, 2.35, t);
  } else if (t >= 9.18 && t < 10.18) {
    mode = 'slowmo';
    headline = 'PHOTO FINISH';
    subline = 'SLOW MOTION';
    opacity = smoothstep(9.18, 9.35, t) * (1 - smoothstep(10.02, 10.18, t));
  } else if (t >= 10.18) {
    mode = 'winner';
    headline = `${MARBLES[WINNER_ID].name} WINS`;
    subline = 'DID YOU PICK RIGHT?';
    opacity = smoothstep(10.18, 10.42, t);
  } else {
    mode = 'rank';
    opacity = smoothstep(2.25, 2.55, t) * (1 - smoothstep(8.98, 9.22, t));
  }

  return {
    mode,
    headline,
    subline,
    opacity,
    rank,
    showPills: t < 2.35,
    showRank: t >= 2.25 && t < 9.22,
    progress: clamp(t / DURATION, 0, 1),
    stageLabel:
      t < T_CHUTE_END
        ? 'S-CURVE'
        : t < T_HAMMER_END
        ? 'HAMMER GATE'
        : t < T_PLINKO_END
        ? 'PEG MATRIX'
        : t < T_FINISH
        ? 'FINAL JUMP'
        : 'FINISH',
  };
}
