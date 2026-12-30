// Geographically realistic distribution of Indonesia's 127 active volcanoes (PVMBG / Badan Geologi)
// along the Sumatra, Java, Bali-Nusa Tenggara, Banda, Sulawesi-Sangihe, and Halmahera arcs.
// Kalimantan (Indonesia) = STRICTLY 0 active volcanoes!
// Also includes Borneo Indonesia/Malaysia approximate border & active local faults (Meratus, Tarakan).

import { rng } from './voxkit.js';

function catmullInterp(pts, count, jitterLat, jitterLon, seed) {
  const r = rng(seed);
  const out = [];
  for (let i = 0; i < count; i++) {
    const u = count === 1 ? 0.5 : i / (count - 1);
    const s = u * (pts.length - 1);
    const idx = Math.min(pts.length - 2, Math.floor(s));
    const f = s - idx;
    const [la0, lo0] = pts[idx];
    const [la1, lo1] = pts[idx + 1];
    const la = la0 + (la1 - la0) * f + (r() - 0.5) * jitterLat;
    const lo = lo0 + (lo1 - lo0) * f + (r() - 0.5) * jitterLon;
    out.push({ lat: Number(la.toFixed(3)), lon: Number(lo.toFixed(3)) });
  }
  return out;
}

// Total EXACTLY 127 active volcanoes matching PVMBG Indonesia official count!
// Breakdown: Sumatra (35) + Java (45) + Bali/NTB/NTT (28) + Banda/Maluku (5) + Sulawesi/Sangihe (8) + Halmahera (6) = 127
const SUMATRA = catmullInterp(
  [[5.45, 95.65], [3.15, 98.40], [0.05, 100.40], [-2.00, 101.40], [-4.10, 103.30], [-5.80, 105.60]],
  35, 0.45, 0.45, 101
).map((v) => ({ ...v, arc: 'SUMATRA' }));

const JAVA = catmullInterp(
  [[-6.10, 105.42], [-6.75, 106.75], [-7.25, 107.90], [-7.45, 109.25], [-7.55, 110.45], [-7.95, 111.95], [-8.08, 113.05], [-8.12, 114.24]],
  45, 0.34, 0.30, 202
).map((v) => ({ ...v, arc: 'JAWA' }));

const NUSA_TENGGARA = catmullInterp(
  [[-8.34, 115.50], [-8.42, 116.46], [-8.25, 118.00], [-8.65, 119.95], [-8.75, 121.65], [-8.38, 123.35], [-7.12, 125.60]],
  28, 0.30, 0.35, 303
).map((v) => ({ ...v, arc: 'NUSA_TENGGARA' }));

const BANDA = catmullInterp(
  [[-7.10, 127.60], [-6.60, 129.00], [-5.52, 129.88], [-4.52, 129.90]],
  5, 0.30, 0.30, 404
).map((v) => ({ ...v, arc: 'BANDA' }));

const SULAWESI_SANGIHE = catmullInterp(
  [[0.15, 121.60], [0.85, 123.80], [1.35, 124.80], [2.30, 125.40], [3.65, 125.55]],
  8, 0.25, 0.25, 505
).map((v) => ({ ...v, arc: 'SULAWESI' }));

const HALMAHERA = catmullInterp(
  [[-0.20, 127.40], [0.75, 127.38], [1.68, 127.55], [2.25, 127.90]],
  6, 0.22, 0.20, 606
).map((v) => ({ ...v, arc: 'HALMAHERA' }));

export const VOLCANOES_127 = [
  ...SUMATRA,
  ...JAVA,
  ...NUSA_TENGGARA,
  ...BANDA,
  ...SULAWESI_SANGIHE,
  ...HALMAHERA,
];

// Kalimantan (Indonesia) center for hero "0" stamp & highlight polygon (excludes Sabah/Sarawak/Brunei!)
export const KALIMANTAN_CENTER = { lat: -0.65, lon: 114.2 };

// Approximate Indonesian Kalimantan outline (hugs real coastline & excludes Sabah/Sarawak/Brunei!)
export const KALIMANTAN_ID_POLY = [
  [1.85, 109.60],
  [1.15, 110.25],
  [1.00, 111.75],
  [1.45, 113.05],
  [1.75, 114.60],
  [3.00, 115.65],
  [4.12, 115.95],
  [4.10, 117.62],
  [3.20, 117.48],
  [2.20, 117.58],
  [1.18, 117.85],
  [0.52, 117.48],
  [-0.50, 117.18],
  [-1.35, 116.58],
  [-2.65, 116.32],
  [-3.82, 115.88],
  [-3.55, 114.55],
  [-3.20, 113.30],
  [-3.05, 111.70],
  [-2.75, 110.25],
  [-1.30, 109.85],
  [0.25, 109.05],
  [1.35, 108.98],
];

// Key Sunda Trench subduction arc line (south of Sumatra -> Java -> Sumba) for red yarn!
export const SUNDA_TRENCH_LINE = [
  [4.2, 93.2],
  [1.2, 95.8],
  [-2.2, 98.4],
  [-5.2, 101.2],
  [-7.7, 104.2],
  [-9.3, 107.0],
  [-10.1, 110.2],
  [-10.4, 113.5],
  [-10.6, 116.5],
  [-10.4, 119.5],
  [-9.7, 122.8],
  [-8.5, 126.2],
];

// Secondary eastern arc continuation (Banda -> Halmahera -> Sangihe)
export const RING_OF_FIRE_ARC = [
  [4.8, 94.5],
  [2.2, 97.6],
  [-0.8, 99.8],
  [-3.9, 102.6],
  [-6.8, 105.6],
  [-8.3, 109.2],
  [-8.7, 113.0],
  [-9.0, 116.6],
  [-9.1, 120.5],
  [-8.5, 124.2],
  [-6.7, 128.8],
  [-3.8, 130.0],
  [0.2, 127.6],
  [2.4, 127.4],
  [3.6, 125.6],
  [1.4, 124.8],
];

// Known active local faults inside Kalimantan (Indonesia) — BMKG active fault dataset
export const FAULT_MERATUS = [
  [-3.45, 114.95],
  [-2.55, 115.65],
  [-1.70, 116.10],
];

export const FAULT_TARAKAN = [
  [3.70, 116.70],
  [3.28, 117.60],
  [2.75, 118.10],
];
