// Refined Shot Choreography (v2) — 100% Unobstructed Bogie, Brake Disc, X-Ray Motor,
// Wide Hero 1.500V DC Surge across BOTH trains, and Seamless Kinetic Infinite Loop!
// Duration exact: 28.900000s (867 frames @ 30fps)
import { CONST } from './models.js';

export const DURATION = 28.900000;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { const c = clamp(t); return c * c * (3 - 2 * c); };
const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
const easeInOut = (t) => { const c = clamp(t); return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2; };
function mixVec(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

// Frame 0 baseline camera offset relative to krl1.pantoX (krl1.x + 4.45)
const HOOK_CAM_OFF = [4.85, 1.38, 5.65];
const HOOK_TGT_OFF = [-0.65, 1.05, CONST.TRACK1_Z];
const HOOK_FOV = 52;

export function evaluateWorldState(t) {
  let x1 = -1.2;
  let v1 = 10.5;
  let x2 = 16.0;
  let v2 = 0.0;
  let xray = 0.0;
  let motorMode = 0.0; // 0 = cyan motor, 1 = gold generator
  let busIntensity = 0.0;
  let busPulse = -1.0;
  let catIntensity = 0.0;
  let catPulse = -1.0;
  let spark1 = 0.0;
  let spark2 = 0.0;
  let waveOpacity = 0.0;
  let brakeHeat = 0.0;
  let flash = 0.0;
  let whip = 0.0;
  let shot = 's01_hook_bogie';
  let krl2Headlight = 0.45;
  let dofAmt = 0.22;
  let camPos = [0, 2, 8];
  let camTgt = [0, 1.5, 0];
  let fov = 50;

  if (t < 2.58) {
    // S01 — Hook In Medias Res: completely unobstructed bogie, spinning wheels, rail & spark upward!
    shot = 's01_hook_bogie';
    const u = t / 2.58;
    x1 = -1.2 + 10.5 * t - 1.25 * t * t;
    v1 = 10.5 - 2.5 * t;
    const pX = x1 + 4.45;
    const k = easeInOut(smooth(u));
    const oPos = mixVec(HOOK_CAM_OFF, [6.4, 2.55, 8.2], k);
    const oTgt = mixVec(HOOK_TGT_OFF, [0.1, 2.55, CONST.TRACK1_Z], k);
    camPos = [pX + oPos[0], oPos[1], oPos[2]];
    camTgt = [pX + oTgt[0], oTgt[1], oTgt[2]];
    fov = lerp(HOOK_FOV, 50, k);

    motorMode = smooth(clamp((t - 0.10) / 0.50));
    busIntensity = smooth(clamp((t - 0.12) / 0.45)) * 0.95;
    busPulse = (t * 0.65) % 1.0;
    spark1 = 0.50 + 0.25 * Math.sin(t * 28);
    catIntensity = 0.45;
    dofAmt = 0.26;
    if (t > 2.45) whip = smooth((t - 2.45) / 0.13);
  } else if (t < 6.24) {
    // S02 — Desing Melengking: Crisp Pantograph & Cab approaching station canopy with acoustic wave rings!
    shot = 's02_desing_panto';
    const dt = t - 2.58;
    const u = dt / 3.66;
    x1 = 3.5 + 5.2 * dt - 0.6 * dt * dt;
    v1 = Math.max(1.8, 5.2 - 1.2 * dt);
    const pX = x1 + 4.45;

    if (u < 0.48) {
      const k = easeInOut(u / 0.48);
      camPos = [pX + lerp(5.2, 4.0, k), lerp(4.6, 5.4, k), lerp(5.8, 5.2, k)];
      camTgt = [pX + lerp(0.5, 0.0, k), lerp(4.55, 5.0, k), CONST.TRACK1_Z];
      fov = lerp(48, 44, k);
    } else {
      const k = easeInOut((u - 0.48) / 0.52);
      camPos = [pX + lerp(7.8, 5.6, k), lerp(1.75, 2.25, k), lerp(6.8, 7.6, k)];
      camTgt = [pX + lerp(0.9, -0.3, k), lerp(2.05, 2.45, k), CONST.TRACK1_Z];
      fov = lerp(50, 48, k);
    }
    waveOpacity = 0.85 * Math.sin(clamp(u) * Math.PI * 0.90 + 0.14);
    motorMode = 1.0;
    busIntensity = 0.72;
    busPulse = (t * 0.55) % 1.0;
    spark1 = 0.52 + 0.25 * Math.sin(t * 36);
    catIntensity = 0.58;
    dofAmt = 0.30;
    if (dt < 0.12) whip = 1.0 - dt / 0.12;
  } else if (t < 9.38) {
    // S03 — Bukan Kampas Biasa: Clear well-lit ECU of red caliper & shiny spinning brake disc on rail!
    shot = 's03_kampas_myth';
    const dt = t - 6.24;
    const u = dt / 3.14;
    x1 = 0.0 + 2.8 * dt - 0.25 * dt * dt;
    v1 = Math.max(1.2, 2.8 - 0.5 * dt);
    const pX = x1 + 4.45;
    camPos = [pX + lerp(2.6, 1.45, easeInOut(u)), lerp(1.12, 1.06, u), lerp(4.85, 4.35, easeInOut(u))];
    camTgt = [pX + 0.82, 0.78, CONST.TRACK1_Z + 0.42];
    fov = lerp(42, 38, u);
    brakeHeat = 0.18 + 0.10 * Math.sin(t * 6.0); // subtle warm friction glow — rotor texture stays crisp!
    motorMode = 0.15;
    busIntensity = 0.22;
    dofAmt = 0.36;
    if (dt > 3.0) whip = smooth((dt - 3.0) / 0.14);
  } else if (t < 13.10) {
    // S04 — Diegetic X-Ray Motor Traksi: Body & bogie side-frame fade to glass -> rotor & coils clearly visible!
    shot = 's04_xray_motor';
    const dt = t - 9.38;
    const u = dt / 3.72;
    x1 = -1.8 + 2.5 * dt;
    v1 = 2.5;
    const pX = x1 + 4.45;

    xray = smooth(clamp(u / 0.22));
    const flip = smooth(clamp((t - 11.20) / 0.65));
    motorMode = flip; // 0 = cyan driving, 1 = gold generating
    busIntensity = lerp(0.65, 1.15, flip);
    busPulse = (t * 0.8) % 1.0;

    if (u < 0.50) {
      const k = easeInOut(u / 0.50);
      camPos = [pX + lerp(3.4, 1.85, k), lerp(1.85, 1.28, k), lerp(6.2, 4.55, k)];
      camTgt = [pX + 0.0, lerp(1.25, 0.92, k), CONST.TRACK1_Z];
      fov = lerp(48, 42, k);
    } else {
      const k = easeInOut((u - 0.50) / 0.50);
      camPos = [pX + lerp(1.85, -1.9, k), lerp(1.28, 1.65, k), lerp(4.55, 5.15, k)];
      camTgt = [pX + 0.0, lerp(0.92, 1.18, k), CONST.TRACK1_Z];
      fov = lerp(42, 46, k);
    }
    dofAmt = 0.28;
    if (dt < 0.12) whip = 1.0 - dt / 0.12;
  } else if (t < 17.24) {
    // S05 — Generator Ratusan Ton: Macro orbit centered RIGHT ON glowing gold rotor & wheelsets!
    shot = 's05_generator_mass';
    const dt = t - 13.10;
    const u = dt / 4.14;
    x1 = 0.0 + 3.0 * dt - 0.2 * dt * dt;
    v1 = Math.max(1.4, 3.0 - 0.4 * dt);
    const pX = x1 + 4.45;
    xray = 0.96;
    motorMode = 1.0;
    busIntensity = 1.25;
    busPulse = (t * 0.95) % 1.0;
    catIntensity = 0.40;

    const ang = lerp(-0.55, 0.52, easeInOut(u));
    const rad = lerp(4.45, 5.45, smooth(u));
    camPos = [pX + Math.sin(ang) * rad, lerp(1.25, 2.05, u), CONST.TRACK1_Z + Math.cos(ang) * rad];
    camTgt = [pX + 0.0, lerp(0.90, 1.48, u), CONST.TRACK1_Z];
    fov = lerp(44, 50, u);
    dofAmt = 0.28;
  } else if (t < 19.00) {
    // S06 — Vertical Busbar Climb + PRE-IMPACT VACUUM BEAT (18.90 - 19.00s!)
    shot = 's06_busbar_climb';
    const dt = t - 17.24;
    const u = dt / 1.76;
    x1 = 3.2 + 1.8 * dt;
    v1 = 1.8;
    const pX = x1 + 4.45;
    xray = lerp(0.96, 0.65, u);
    motorMode = 1.0;

    const k = easeInOut(u);
    camPos = [pX + lerp(3.6, 3.2, k), lerp(1.25, 5.20, k), lerp(5.4, 4.9, k)];
    camTgt = [pX, lerp(1.05, 5.05, k), CONST.TRACK1_Z];
    fov = lerp(48, 42, k);

    const inVac = t >= 18.90;
    busIntensity = inVac ? lerp(1.3, 0.22, (t - 18.90) / 0.10) : lerp(1.0, 1.35, u);
    busPulse = clamp(u * 1.12, 0, 1.0);
    // Controlled spark intensity so pantograph silhouette stays razor sharp!
    spark1 = inVac ? 0.92 : lerp(0.35, 0.85, u);
    catIntensity = inVac ? 0.20 : 0.35;
    dofAmt = 0.28;
  } else if (t < 22.88) {
    // S07 — HERO IMPACT 1.500 V DC! Wide elevated shot framing KRL 1, overhead wire surge & KRL 2 departure!
    shot = 's07_hero_1500v';
    const dt = t - 19.00;
    const isHitstop = dt < 0.14;
    const surgeT = isHitstop ? 0.0 : (dt - 0.14) / 3.74;

    x1 = 6.4 + (isHitstop ? dt * 0.2 : 0.6 * (dt - 0.14));
    v1 = isHitstop ? 0.2 : 0.6;
    const pX1 = x1 + 4.45; // ~10.85

    if (dt < 0.22) flash = (1.0 - dt / 0.22) * 0.62; // clean crisp flash without blowout

    xray = lerp(0.45, 0.0, clamp(dt / 0.7));
    motorMode = 1.0;
    busIntensity = 1.15 * (1.0 - clamp(surgeT * 0.65));
    catIntensity = 1.75;
    catPulse = clamp(surgeT * 1.18, 0.08, 0.95);
    spark1 = dt < 0.60 ? 1.15 * (1 - dt / 0.85) : 0.35;

    const hitKrl2 = clamp((t - 19.75) / 0.45);
    spark2 = hitKrl2 > 0 ? (1.15 * Math.exp(-(t - 19.9) * 1.8) + 0.48) : 0.0;
    krl2Headlight = lerp(0.45, 2.35, hitKrl2);
    if (t > 19.75) {
      const aT = t - 19.75;
      x2 = 16.0 + 1.45 * aT * aT;
      v2 = 2.9 * aT;
    }

    // Wide unobstructed elevated 3/4 view showing BOTH KRL 1 (left) -> wire surge -> KRL 2 (right)!
    if (dt < 0.85) {
      const k = easeOut(dt / 0.85);
      camPos = [lerp(pX1 + 3.0, 14.2, k), lerp(5.2, 8.9, k), lerp(5.0, 17.8, k)];
      camTgt = [lerp(pX1, 13.8, k), lerp(5.0, 3.8, k), lerp(CONST.TRACK1_Z, -0.35, k)];
      fov = lerp(42, 60, k);
    } else {
      const k = easeInOut((dt - 0.85) / 3.03);
      camPos = [lerp(14.2, 21.8, k), lerp(8.9, 6.4, k), lerp(17.8, 13.8, k)];
      camTgt = [lerp(13.8, Math.min(28, x2 + 0.5), k), lerp(3.8, 3.0, k), lerp(-0.35, CONST.TRACK2_Z, k)];
      fov = lerp(60, 54, k);
    }
    dofAmt = 0.18;
  } else if (t < 25.24) {
    // S08 — Editorial /graph overlay over live dual-train station view
    shot = 's08_graph_savings';
    const dt = t - 22.88;
    const u = dt / 2.36;
    x1 = 8.4 + dt * 0.5;
    v1 = 0.5;
    x2 = 24.5 + dt * 4.5;
    v2 = 4.5;

    camPos = [lerp(17.5, 13.5, easeInOut(u)), lerp(8.2, 7.6, u), lerp(13.6, 12.8, u)];
    camTgt = [lerp(13.5, 11.0, u), 2.8, 0.2];
    fov = 54;
    catIntensity = 1.05;
    catPulse = (t * 0.52) % 1.0;
    motorMode = 1.0;
    krl2Headlight = 1.9;
    dofAmt = 0.34;
  } else {
    // S09 — Motion Match-Cut Infinite Loop! ALWAYS keeps a train in frame — NEVER empty rails!
    shot = 's09_loop_return';
    const dt = t - 25.24;
    const u = dt / (DURATION - 25.24); // 0..1 at 28.90s

    if (u < 0.42) {
      // Track departing KRL 2 smoothly with overhead golden wire glowing behind it
      const k = easeInOut(u / 0.42);
      x2 = 16.0 + dt * 5.2;
      v2 = 5.2;
      x1 = -12.0;
      v1 = 0.0;
      camPos = [lerp(13.5, 22.5, k), lerp(7.6, 3.8, k), lerp(12.8, 8.6, k)];
      camTgt = [x2 + 1.5, lerp(2.8, 2.4, k), lerp(0.2, CONST.TRACK2_Z, k)];
      fov = lerp(54, 50, k);
      catIntensity = 0.95;
      catPulse = (t * 0.7) % 1.0;
      krl2Headlight = 2.0;
      dofAmt = 0.24;
    } else {
      // Whip match-cut straight onto inbound KRL 1 bogie, landing 1 frame before Frame 0!
      const m = (u - 0.42) / 0.58;
      const k = easeInOut(m);
      const rem = DURATION - t;
      x1 = -1.2 - 10.5 * rem;
      v1 = 10.5;
      const pX = x1 + 4.45;
      x2 = 16.0;
      v2 = 0.0;

      const sPos = [pX + 7.5, 3.2, 8.8];
      const ePos = [pX + HOOK_CAM_OFF[0], HOOK_CAM_OFF[1], HOOK_CAM_OFF[2]];
      const sTgt = [pX + 0.5, 2.2, CONST.TRACK1_Z];
      const eTgt = [pX + HOOK_TGT_OFF[0], HOOK_TGT_OFF[1], HOOK_TGT_OFF[2]];
      camPos = mixVec(sPos, ePos, k);
      camTgt = mixVec(sTgt, eTgt, k);
      fov = lerp(50, HOOK_FOV, k);
      if (m < 0.14) whip = Math.sin((m / 0.14) * Math.PI) * 0.65;
      catIntensity = lerp(0.95, 0.45, k);
      motorMode = lerp(1.0, 0.0, smooth(clamp((m - 0.45) / 0.55)));
      busIntensity = 0.0;
      spark1 = lerp(0.32, 0.50, k);
      dofAmt = lerp(0.24, 0.26, k);
    }
  }

  return {
    shot, x1, v1, x2, v2,
    xray, motorMode,
    busIntensity, busPulse,
    catIntensity, catPulse,
    spark1, spark2,
    waveOpacity, brakeHeat,
    flash, whip,
    krl2Headlight,
    camPos, camTgt, fov,
    dofAmt,
  };
}
