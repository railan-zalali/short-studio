import * as THREE from 'three';

export const VIDEO_WIDTH = 1080;
export const VIDEO_HEIGHT = 1920;

export const SAFE_AREA = {
  top: 0.14,
  right: 0.16,
  bottom: 0.22,
  left: 0.06,
};

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const easeOut = (t) => 1 - (1 - clamp(t)) ** 3;
export const easeIn = (t) => clamp(t) ** 3;
export const easeInOut = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; };
export const easeBackOut = (t) => {
  t = clamp(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
};
export const range = (t, a, b) => clamp((t - a) / (b - a));

export function kf(t, keys, ease = smooth) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i];
    const [t1, v1] = keys[i + 1];
    if (t <= t1) {
      const k = ease((t - t0) / (t1 - t0));
      return Array.isArray(v0) ? v0.map((x, j) => lerp(x, v1[j], k)) : lerp(v0, v1, k);
    }
  }
  return keys[keys.length - 1][1];
}

export function cam(fov = 36) {
  return new THREE.PerspectiveCamera(fov, VIDEO_WIDTH / VIDEO_HEIGHT, 0.02, 200);
}

export function place(c, pos, look, roll = 0) {
  c.position.set(pos[0], pos[1], pos[2]);
  c.up.set(Math.sin(roll), Math.cos(roll), 0);
  c.lookAt(look[0], look[1], look[2]);
}

export function shake(t, amp = 1, seed = 0) {
  const f = (a, b, c) =>
    Math.sin(t * a + seed) * 0.5 +
    Math.sin(t * b + seed * 2.3) * 0.3 +
    Math.sin(t * c + seed * 4.1) * 0.2;
  return [f(1.3, 2.9, 5.1) * 0.006 * amp, f(1.7, 3.3, 4.7) * 0.006 * amp, f(0.9, 2.1, 6.3) * 0.004 * amp];
}

export function hitShake(dt, amp = 0.032, decay = 8.5, freq = 50.0) {
  if (dt <= 0) return [0, 0, 0];
  const e = Math.exp(-dt * decay) * amp;
  return [
    Math.sin(dt * freq) * e,
    Math.cos(dt * freq * 1.19 + 0.7) * e * 0.85,
    Math.sin(dt * freq * 0.71 + 1.5) * e * 0.35,
  ];
}

// Deterministic PRNG (Mulberry32)
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
