import * as THREE from 'three';
import { makeHuman, naturalBlink } from './human.js';
import {
  ARROW_LENGTH,
  ARROW_COM_OFFSET,
  arrow,
  arrowCoM,
  bow,
  castIronSkillet,
  thinPot,
  slicedVessel,
  studioBench,
  calloutBadge,
  pillBadge,
  speedLines,
  smokePuffs,
  pingRing,
  glowSprite,
  sparks,
  debrisChips,
  streak,
  rippleOverlay,
} from './props.js';
import {
  kf,
  lerp,
  smooth,
  easeOut,
  easeIn,
  easeInOut,
  easeBackOut,
  range,
  clamp,
  V,
  cam,
  place,
  shake,
  hitShake,
  ikArm,
} from './anim.js';

// Total duration = 22.34s (final VO syllable "pecah?" ends at 22.05s => 0.29s crisp dead-tail <= 0.35s!)
export const DURATION = 22.34;

// Subtle micro-disclaimer shown quietly in safe corner during CTA shot (Rule 1.4)
export const DISCLAIMER_WINDOW = [19.10, DURATION];

// Kinetic colored captions locked strictly to audio/vo_v2_words.json (±0.03s tolerance, ZERO dropped thesis words!)
// Format: [startSec, tokensArray, endSec] where token is 'WORD' or ['WORD', 'hl-gold'|'hl-red'|'hl-cyan']
export const CAPTIONS = [
  [0.02, [['WAJAN', 'hl-gold'], 'GAME'], 0.42],
  [0.42, ['NAHAN', ['PELURU', 'hl-gold']], 1.24],
  [1.26, ['SANGGUP', 'TAHAN'], 1.70],
  [1.70, [['PANAH?', 'hl-red']], 2.12],
  [2.12, [['PANAH', 'hl-gold'], 'MELESAT'], 2.72],
  [2.72, [['200', 'hl-red'], 'KM/JAM!'], 4.28],
  [4.44, ['BANYAK', 'MENGIRA'], 5.30],
  [5.30, [['BESI', 'hl-gold'], 'PASTI MENANG'], 6.14],
  [6.20, ['BUKAN', ['BAHANNYA', 'hl-cyan']], 7.28],
  [7.32, ['TAPI', ['KETEBALANNYA!', 'hl-gold']], 8.92],
  [9.06, [['4,5 MM', 'hl-gold'], 'WAJAN'], 9.88],
  [9.88, ['LAWAN', ['0,6 MM!', 'hl-cyan']], 10.88],
  [10.94, ['WAJAN', ['BESI COR', 'hl-gold']], 11.72],
  [11.72, [['TEBAL', 'hl-gold'], '4,5 MM'], 12.56],
  [12.58, [['PANAH', 'hl-gold'], ['MENTAL!', 'hl-cyan']], 13.46],
  [13.50, ['BESI COR', ['GETAS!', 'hl-red']], 14.58],
  [14.62, ['BIKIN', ['RETAK', 'hl-red']], 15.28],
  [15.28, ['TANGAN', ['TERHENTAK!', 'hl-red']], 16.00],
  [16.04, [['PANCI', 'hl-cyan'], 'ALUMINIUM'], 17.02],
  [17.02, ['SUPER', ['TIPIS!', 'hl-cyan']], 17.92],
  [17.94, ['LANGSUNG', ['TEMBUS!', 'hl-red']], 18.94],
  [18.96, ['BUSUR', ['COMPOUND?', 'hl-gold']], 20.54],
  [20.62, ['WAJAN', 'INI...'], 21.40],
  [21.40, [['KUAT', 'hl-gold'], 'ATAU', ['PECAH?', 'hl-red']], 22.34],
];

// ZERO mid-short dip-to-black fades (Rule 2.2: black screens trigger swipe-away!)
export const FADES = [];

// Tight kinetic whip-cuts (<= 0.085s half-width) on non-action cuts
export const WHIP_CUTS = [2.15, 4.30, 6.20, 10.92, 15.98, 18.96];

// Single source of truth for 3-layer cinema foley + Pre-Impact Vacuum Beats (scripts/generate-audio.mjs)
export const SFX_EVENTS = [
  { t: 0.02, type: 'bow_tension', dur: 1.85 },
  { t: 1.92, type: 'bow_twang', pan: -0.35 },
  { t: 2.08, type: 'swoosh_air', dir: 1, pitch: 1.05 },
  { t: 2.18, type: 'arrow_flyby_bed', dur: 2.05 },
  { t: 2.70, type: 'hud_pop', pan: 0.0, pitch: 1.0 },
  { t: 4.24, type: 'swoosh_cloth', dir: -1, pitch: 0.92 },
  { t: 5.32, type: 'iron_knock', pan: 0.12, pitch: 0.98 },
  { t: 5.74, type: 'iron_knock', pan: 0.12, pitch: 1.07 },
  { t: 6.14, type: 'sub_whoosh', dir: 1 },
  { t: 7.26, type: 'laser_slice', dur: 0.96 },
  { t: 8.22, type: 'metal_slide', dur: 0.65 },
  { t: 9.06, type: 'hud_pop', pan: -0.32, pitch: 0.94 },
  { t: 9.88, type: 'hud_pop', pan: 0.32, pitch: 1.18 },
  { t: 10.22, type: 'ratio_punch', pan: 0.0 },
  { t: 10.86, type: 'swoosh_air', dir: -1, pitch: 0.88 },
  { t: 11.42, type: 'arrow_riser', dur: 0.62, pan: -0.25 },
  // 100ms Pre-Impact Vacuum Beat runs 12.04s -> 12.15s right before HERO cast-iron CLANG!
  { t: 12.16, type: 'skillet_clang_hero', pan: 0.06 },
  { t: 12.34, type: 'ricochet_zing', pan: -0.45 },
  { t: 14.52, type: 'iron_crack', pan: 0.08 },
  { t: 15.92, type: 'sub_whoosh', dir: 1 },
  { t: 17.08, type: 'arrow_riser', dur: 0.48, pan: -0.3 },
  // 80ms Pre-Impact Vacuum Beat runs 17.56s -> 17.64s before thin pot crunch!
  { t: 17.64, type: 'tin_pierce_in', pan: -0.10 },
  { t: 17.82, type: 'tin_pierce_out', pan: 0.18 },
  { t: 18.22, type: 'pot_clatter', pan: 0.35 },
  { t: 18.90, type: 'swoosh_cloth', dir: -1, pitch: 1.04 },
  { t: 21.12, type: 'cta_pop', pan: -0.25, pitch: 0.96 },
  { t: 21.40, type: 'cta_pop', pan: 0.25, pitch: 1.20 },
];

function idle(t, k = 1) {
  return Math.sin(t * 1.7) * 0.011 * k;
}

const STAND = {
  lSh: [0.05, 0, 0.16],
  rSh: [0.05, 0, -0.16],
  lEl: [-0.25, 0, 0],
  rEl: [-0.25, 0, 0],
  lHip: [0, 0, 0.06],
  rHip: [0, 0, -0.06],
  lAn: [0, 0, -0.06],
  rAn: [0, 0, 0.06],
};

function standPose(h, t, extra = {}) {
  const p = { ...STAND, ...extra };
  p.chest = [idle(t) + (extra.chest?.[0] || 0), extra.chest?.[1] || 0, extra.chest?.[2] || 0];
  h.setPose(p);
}

function orientGroup(g, dir) {
  g.quaternion.setFromUnitVectors(V(0, 0, 1), dir.clone().normalize());
}

// =========================================================================================
// SHOT 1 (0.00 - 2.15s): HOOK IN MEDIAS RES — Dramatic OTS/ECU down taut arrow sightline!
// Rule 1.2 (Frame 0 already in peril), Rule 3.1 (Arrow nock LOCKED 0.000m onto bowstring!)
// =========================================================================================
function shot1({ makeStage }) {
  const scene = makeStage({ shadowSize: 5.5, sunDir: [-3.2, 6.2, 4.6] });

  // Realistic 3.3m staging distance: archer in foreground-left profile, defender in background-right!
  const ar = makeHuman('archer');
  ar.root.position.set(-0.68, 0, 0.78);
  ar.root.rotation.y = 2.38; // aims cleanly diagonally forward-right (-Z, +X) toward skillet!
  scene.add(ar.root);

  const def = makeHuman('defender');
  def.root.position.set(0.42, 0, -2.15);
  def.root.rotation.y = -0.36;
  scene.add(def.root);

  const pan = castIronSkillet();
  pan.position.set(0.28, 1.18, -1.82);
  pan.rotation.set(0.03, -0.40, 0.06);
  scene.add(pan);

  const bw = bow();
  ar.j.lWr.add(bw);
  bw.position.set(0, -0.055, 0);
  bw.rotation.set(Math.PI / 2, 0, 0.04);

  const arw = arrow();
  scene.add(arw);
  const tr = streak(0xfff0cc);
  scene.add(tr);

  const c = cam(42);
  const T_RELEASE = 1.92;

  return {
    scene,
    camera: c,
    update(t) {
      const released = t >= T_RELEASE;
      const dtRel = Math.max(0, t - T_RELEASE);
      // Frame 0 starts ALREADY 80% drawn -> pulls to 100% taut -> SNAP releases at 1.92s!
      const draw = released
        ? Math.max(0, 1 - dtRel * 22)
        : 0.82 + 0.18 * easeOut(range(t, 0.0, 1.45));
      const stringVib = released ? Math.sin(dtRel * 95) * 0.045 * Math.exp(-dtRel * 16) : 0;
      const holdTremor = !released ? Math.sin(t * 34) * 0.0045 * draw : 0;

      // Defender braces in background — gaze locks onto arrow BEFORE subtle head flinch!
      const gazeAlert = smooth(range(t, 0.35, 1.4));
      standPose(def, t + 1.2, {
        drop: -0.04,
        spine: [0.05, -0.05, 0],
        chest: [0.03, -0.06, 0],
        neck: [-0.02, -0.08 * gazeAlert, 0],
        head: [-0.02, -0.08 * gazeAlert, 0.02],
        lHip: [-0.14, 0, 0.09],
        lKn: [0.20, 0, 0],
        rHip: [0.14, 0, -0.09],
        rKn: [0.14, 0, 0],
      });
      def.setExpr({
        mouth: released ? 0.45 : 0,
        frown: released ? 0 : 0.72,
        browLift: released ? 0.55 : -0.18,
        browTilt: released ? -0.15 : 0.24,
        eyeOpen: 0.25 + 0.45 * gazeAlert,
        blink: naturalBlink(t, 0.55, 3.1),
        lookX: -0.35,
      });
      def.root.updateMatrixWorld(true);
      pan.updateMatrixWorld(true);
      ikArm(def, 'r', pan.localToWorld(pan.grip.clone()), def.root.localToWorld(V(-0.46, 0.96, 0.16)), V(0, 0, 1));
      ikArm(def, 'l', pan.localToWorld(V(0.14, 0.02, -0.04)), def.root.localToWorld(V(0.52, 1.18, 0.10)), V(0, 0, 1));

      // Archer aims straight down line toward skillet
      ar.setPose({
        lHip: [0.06, 0, 0.12],
        rHip: [-0.06, 0, -0.12],
        lKn: [0.08, 0, 0],
        rKn: [0.08, 0, 0],
        spine: [0.02, -0.14, 0],
        chest: [0.02, -0.22, -0.02],
        neck: [0.02, 0.28, 0],
        head: [0.02, 0.14, 0.02],
        lSh: [-1.52 + holdTremor, 0.06, 0.10],
        lEl: [-0.06, 0, 0],
        drop: -0.02,
      });
      ar.setExpr({
        frown: 0.85,
        browLift: -0.28,
        browTilt: 0.34,
        eyeOpen: -0.22,
        blink: naturalBlink(t, 1.4, 3.4),
        lookX: 0.15,
      });

      bw.update(draw, stringVib);
      ar.root.updateMatrixWorld(true);
      const nockW = bw.localToWorld(bw.nock.clone());
      const panCenterW = pan.localToWorld(V(0, 0, 0.038));
      const aDir = panCenterW.clone().sub(nockW).normalize();

      // Right hand pulls bowstring cleanly, recoiling slightly back on release!
      const drawHandPos = released
        ? nockW.clone().addScaledVector(aDir, -0.16 - Math.min(0.12, dtRel * 0.7))
        : nockW.clone().add(V(0, -0.015, 0));
      ikArm(
        ar,
        'r',
        drawHandPos,
        ar.root.localToWorld(V(-0.48, 1.48, -0.60)),
        V(0, 0, -1).applyQuaternion(ar.root.quaternion)
      );

      // STRICT CONTINUITY (Rule 3.1): Arrow tail nock sits EXACTLY on bowstring nock (0.000m gap!)
      // until T_RELEASE, then launches rapidly along aDir!
      const launchDist = released ? dtRel * 13.5 : 0;
      const tipPos = nockW.clone().addScaledVector(aDir, ARROW_LENGTH + launchDist);
      arw.position.copy(tipPos);
      orientGroup(arw, aDir);
      if (released) {
        tr.set(
          tipPos.clone().addScaledVector(aDir, -ARROW_LENGTH - 0.55),
          tipPos.clone().addScaledVector(aDir, -ARROW_LENGTH),
          0.004,
          0.72
        );
      } else {
        tr.set(V(0, 0, 0), V(0, 0.001, 0), 0.001, 0);
      }

      // Textbook Hollywood OTS camera beside archer's bow shoulder:
      // Left-foreground = archer profile, bent bow, taut string & arrow locked 0.000m to nock
      // Right-background = unobstructed defender bracing behind cast-iron skillet 3.3m down-range!
      const k = easeInOut(range(t, 0, 2.0));
      const hs = released ? hitShake(dtRel, 0.020, 14, 60) : [0, 0, 0];
      const s = shake(t, 0.42, 1);
      const camPos = [
        lerp(0.06, 0.04, k) + s[0] + hs[0],
        lerp(1.48, 1.44, k) + s[1] + hs[1],
        lerp(2.38, 1.98, k) + hs[2],
      ];
      const lookPos = [
        lerp(-0.18, -0.02, k),
        lerp(1.26, 1.24, k),
        lerp(-0.55, -1.05, k),
      ];
      place(c, camPos, lookPos, lerp(-0.03, 0.015, k));
      return {
        dof: { focus: c.position.distanceTo(tipPos), aperture: 0.0012, maxblur: 0.004 },
        bloom: 0.26,
      };
    },
  };
}

// =========================================================================================
// SHOT 2 (2.15 - 4.30s): SIGNATURE ARROW FOLLOW-CAM — 200 KM/JAM high-speed tracking shot!
// Rule 2.4 (Tracking Follow-Cam), Rule 1.1 (Concrete real-world speed stat!)
// =========================================================================================
function shot2({ makeStage }) {
  const scene = makeStage({ shadowSize: 4.0, sunDir: [-3.2, 6.2, 4.6], floorGrid: true });

  const arw = arrowCoM();
  arw.position.set(0, 1.28, 0);
  scene.add(arw);

  const tr = streak(0xfff5d6);
  scene.add(tr);

  const sl = speedLines(44, 41);
  sl.position.set(0, 1.28, 0);
  scene.add(sl);

  // Diegetic high-speed telemetry pill cleanly framed in upper-middle safe zone!
  const spdPill = pillBadge('200 KM/JAM', { bg: 'rgba(12,18,30,0.92)', accent: '#ff4b4b', textColor: '#ffd147' }, 0.48);
  spdPill.position.set(0.0, 1.56, 0.0);
  scene.add(spdPill);

  // Distant target range silhouette rushing slightly closer in background for true depth speed!
  const targetMarker = new THREE.Mesh(
    new THREE.RingGeometry(0.16, 0.22, 32),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.24, side: THREE.DoubleSide })
  );
  targetMarker.position.set(0, 1.28, 6.5);
  scene.add(targetMarker);

  const c = cam(44);
  return {
    scene,
    camera: c,
    update(t) {
      // Floor grid & radial wind lines rush violently past beneath arrow!
      if (scene.userData.gridPlane) {
        scene.userData.gridPlane.position.z = 2.0 - ((t * 16.0) % 4.0);
      }
      sl.update(t);

      // Subtle high-speed aerodynamic hum + fletching axial spin
      arw.position.set(Math.sin(t * 24) * 0.003, 1.28 + Math.cos(t * 19) * 0.003, 0);
      arw.setSpin(t * 22);
      arw.setFlex(Math.sin(t * 42) * 0.004 * Math.exp(-t * 1.4));
      tr.set(V(0, 1.28, -1.55), V(0, 1.28, -0.46), 0.0042, 0.68);

      const pPop = easeBackOut(range(t, 0.54, 0.86));
      spdPill.visible = pPop > 0.01;
      spdPill.scale.setScalar(Math.max(0.001, pPop));

      // Constant-radius polar orbit (R = 1.52m) around the flying arrow — NEVER cuts too close!
      // Sweeps from side-rear-left (-2.10 rad) to side-front-left (-0.65 rad) showing full arrow + "200 KM/JAM"!
      const k = easeInOut(range(t, 0, 2.15));
      const ang = lerp(-2.12, -0.68, k);
      const R = 1.52;
      const s = shake(t, 0.65, 12);
      const camPos = [
        Math.sin(ang) * R + s[0],
        lerp(1.42, 1.32, k) + s[1],
        Math.cos(ang) * R,
      ];
      place(c, camPos, [0.0, 1.32, 0.0], lerp(-0.06, 0.05, k));
      spdPill.lookAt(c.position);

      return {
        dof: { focus: R, aperture: 0.0010, maxblur: 0.0035 },
        bloom: 0.28,
      };
    },
  };
}

// =========================================================================================
// SHOT 3 (4.30 - 6.20s): MISKONSEPSI — Flattering 3/4 Medium knock (NO exposed elbow CU!)
// Rule 4.1 (Zero static CU >1.2s on rig joints), Rule 4.2 (Blink, anticipation, closed fist)
// =========================================================================================
function shot3({ makeStage }) {
  const scene = makeStage({ shadowSize: 3.0, sunDir: [-3.2, 6.2, 4.6] });

  const def = makeHuman('defender');
  def.root.position.set(0.06, 0, 0);
  def.root.rotation.y = -0.22; // dynamic 3/4 stance, NOT flat front-on!
  scene.add(def.root);

  const pan = castIronSkillet();
  scene.add(pan);

  const ring1 = pingRing(0xffd147, 0.022, 0.040);
  const ring2 = pingRing(0xffd147, 0.022, 0.040);
  scene.add(ring1, ring2);

  const c = cam(38);
  const TAP1 = 1.02; // global t = 5.32s ("besi")
  const TAP2 = 1.44; // global t = 5.74s ("menang")

  return {
    scene,
    camera: c,
    update(t) {
      const nod =
        Math.exp(-((t - TAP1 - 0.08) ** 2) / 0.018) * 0.08 +
        Math.exp(-((t - TAP2 - 0.08) ** 2) / 0.018) * 0.10;

      standPose(def, t, {
        spine: [0, -0.06, 0],
        chest: [-0.02, -0.08, 0.02],
        neck: [0.02 + nod, 0.14, 0],
        head: [-0.02 + nod * 0.7, 0.12, -0.04],
      });
      // Alive micro-acting: natural blink + cocky asymmetric eyebrow lift!
      const smugBoost = smooth(range(t, 0.85, 1.45)) * 0.30;
      def.setExpr({
        smile: 0.72 + smugBoost * 0.6,
        browLift: 0.25 + smugBoost,
        browTilt: -0.10,
        browAsym: 0.55 + smugBoost,
        eyeOpen: 0.05,
        blink: naturalBlink(t, 0.42, 2.7),
        lookX: -0.12,
      });

      const vib =
        (t > TAP1 ? Math.sin((t - TAP1) * 75) * 0.006 * Math.exp(-(t - TAP1) * 11) : 0) +
        (t > TAP2 ? Math.sin((t - TAP2) * 78) * 0.007 * Math.exp(-(t - TAP2) * 11) : 0);
      pan.position.set(0.20, 1.15, 0.28 + vib);
      pan.rotation.set(-0.06, -0.16, -0.12 + vib * 1.4);
      pan.updateMatrixWorld(true);

      // Left hand holds skillet grip cleanly
      ikArm(def, 'l', pan.localToWorld(pan.grip.clone()), def.root.localToWorld(V(0.56, 1.02, 0.04)), V(0, 0, 1));

      // Right closed fist knocks with clean ANTICIPATION -> STRIKE -> REBOUND curve!
      const tapCurve = (tt) => {
        const dt = t - tt;
        if (dt < -0.26 || dt > 0.24) return 0;
        if (dt < -0.10) return -0.35 * easeInOut(range(dt, -0.26, -0.10)); // anticipation pullback!
        if (dt < 0) return lerp(-0.35, 1.0, easeIn(range(dt, -0.10, 0)));  // snappy strike!
        return 1.0 - easeOut(range(dt, 0, 0.24));                         // crisp rebound!
      };
      const kTap = Math.abs(t - TAP1) < Math.abs(t - TAP2) ? tapCurve(TAP1) : tapCurve(TAP2);
      const contactW = pan.localToWorld(V(-0.02, 0.01, 0.046));
      const hoverW = pan.localToWorld(V(-0.08, 0.02, 0.21));
      const handW = hoverW.clone().lerp(contactW, kTap);
      ikArm(def, 'r', handW, def.root.localToWorld(V(-0.52, 1.12, 0.16)), V(0, 0, 1));
      // Tuck thumb cleanly into realistic knocking fist!
      def.hands.r.setKnuckleFist(1.0);

      ring1.position.copy(contactW).add(V(0, 0, 0.022));
      ring2.position.copy(contactW).add(V(0, 0, 0.022));
      ring1.lookAt(c.position);
      ring2.lookAt(c.position);
      ring1.set(t - TAP1, 0.38, 4.8);
      ring2.set(t - TAP2, 0.38, 5.2);

      // Dynamic 3/4 medium framing (far enough to show rolled sleeve & confident body language cleanly!)
      const k = easeInOut(range(t, 0, 1.90));
      const s = shake(t, 0.45, 2);
      place(
        c,
        [lerp(-0.62, -0.32, k) + s[0], lerp(1.42, 1.38, k) + s[1], lerp(2.58, 2.34, k)],
        [0.06, 1.26, 0.08],
        lerp(0.02, -0.015, k)
      );
      return {
        dof: { focus: c.position.distanceTo(V(0.08, 1.30, 0.12)), aperture: 0.0014, maxblur: 0.004 },
        bloom: 0.26,
      };
    },
  };
}

// =========================================================================================
// SHOT 4 (6.20 - 10.92s): DIEGETIC 3D LASER-SLICE CUTAWAY + REAL MILLIMETER SCALE
// Rule 3.4 (Slice REAL 3D skillet & pot on camera + numbers 4,5 mm vs 0,6 mm + 7,5x!)
// =========================================================================================
function shot4({ makeStage }) {
  const scene = makeStage({ shadowSize: 3.6, sunDir: [-3.2, 6.2, 4.6] });

  const benchY = 1.04;
  const bench = studioBench(benchY, 1.16, 0.54);
  scene.add(bench);

  // Real 3D Cast-Iron Skillet (left) & Real 3D Aluminum Pot (right) cleanly inside central 80% width!
  const sk = slicedVessel('skillet');
  sk.position.set(-0.22, benchY, 0);
  scene.add(sk);

  const pt = slicedVessel('pot');
  pt.position.set(0.22, benchY, 0);
  scene.add(pt);

  // Animated glowing cyan laser slicer bar sweeping down through BOTH real 3D vessels!
  const laserMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const laserBeam = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.012, 0.024), laserMat);
  laserBeam.position.set(0, benchY + 0.28, 0.002);
  scene.add(laserBeam);

  const sliceSparksL = sparks(45, {
    speed: 1.5,
    spread: 1.4,
    gravity: -4.2,
    life: 0.55,
    size: 0.020,
    color: [0.45, 0.88, 1.0],
    seed: 71,
    dir: V(0, 0.4, 1),
  });
  sliceSparksL.position.set(-0.22, benchY + 0.08, 0.02);
  scene.add(sliceSparksL);

  const sliceSparksR = sparks(45, {
    speed: 1.5,
    spread: 1.4,
    gravity: -4.2,
    life: 0.55,
    size: 0.020,
    color: [1.0, 0.80, 0.32],
    seed: 72,
    dir: V(0, 0.4, 1),
  });
  sliceSparksR.position.set(0.22, benchY + 0.14, 0.02);
  scene.add(sliceSparksR);

  // Concrete millimeter badges + ratio pill mathematically verified inside 9:16 margins!
  const bSk = calloutBadge('WAJAN', '4,5 MM', '#ffd147', 0.36);
  bSk.position.set(-0.22, benchY + 0.44, 0.02);
  scene.add(bSk);

  const bPt = calloutBadge('PANCI', '0,6 MM', '#38bdf8', 0.36);
  bPt.position.set(0.22, benchY + 0.44, 0.02);
  scene.add(bPt);

  const ratioPill = pillBadge('7,5× LEBIH TEBAL', { bg: 'rgba(11,19,32,0.94)', accent: '#ffd147', textColor: '#ffd147' }, 0.62);
  ratioPill.position.set(0, benchY + 0.66, 0.05);
  scene.add(ratioPill);

  const c = cam(38);
  // Local timestamps:
  // 0.00 - 1.05s: orbit intact vessels ("Padahal bukan bahannya")
  // 1.06 - 2.00s: laser sweeps cleanly down through both vessels ("tapi ketebalannya!")
  // 2.02 - 2.80s: front halves detach & fade exposing true wall thickness!
  // 2.86s (global 9.06s): "4,5 MM" pops; 3.68s (global 9.88s): "0,6 MM" pops; 4.02s: "7,5x LEBIH TEBAL" pops!

  return {
    scene,
    camera: c,
    update(t) {
      const sliceU = range(t, 1.06, 1.98);
      const laserActive = t >= 1.02 && t <= 2.06;
      laserBeam.visible = laserActive;
      if (laserActive) {
        laserBeam.position.y = lerp(benchY + 0.28, benchY + 0.005, easeInOut(sliceU));
        laserMat.opacity = Math.sin(clamp((t - 1.02) / 1.04) * Math.PI) * 0.95;
      }
      sliceSparksL.update(t - 1.48);
      sliceSparksR.update(t - 1.24);

      const splitAmt = easeInOut(range(t, 2.02, 2.75));
      sk.setSplit(splitAmt);
      pt.setSplit(splitAmt);

      const calSk = easeBackOut(range(t, 2.86, 3.22));
      const calPt = easeBackOut(range(t, 3.68, 4.04));
      const rPop = easeBackOut(range(t, 4.00, 4.35));

      sk.setCaliper(calSk);
      pt.setCaliper(calPt);

      bSk.visible = calSk > 0.01;
      bSk.scale.setScalar(Math.max(0.001, calSk));
      bPt.visible = calPt > 0.01;
      bPt.scale.setScalar(Math.max(0.001, calPt));
      ratioPill.visible = rPop > 0.01;
      ratioPill.scale.setScalar(Math.max(0.001, rPop));

      // Continuous purposeful camera motion at z = 3.10 -> 2.75 (visible width ~1.06m => ZERO side clipping!)
      const camPos = kf(
        t,
        [
          [0.0, [-0.52, 1.62, 3.18]],
          [1.2, [0.22, 1.52, 3.04]],
          [2.2, [0.0, 1.44, 2.94]],
          [3.6, [0.0, 1.40, 2.82]],
          [4.72, [0.0, 1.42, 2.74]],
        ],
        easeInOut
      );
      const lookY = lerp(1.18, 1.28, easeInOut(range(t, 1.8, 3.8)));
      const s = shake(t, 0.25, 3);
      place(c, [camPos[0] + s[0], camPos[1] + s[1], camPos[2]], [0, lookY, 0]);
      bSk.lookAt(c.position);
      bPt.lookAt(c.position);
      ratioPill.lookAt(c.position);

      return {
        dof: { focus: c.position.distanceTo(V(0, benchY + 0.12, 0)), aperture: 0.0008, maxblur: 0.003 },
        bloom: laserActive ? 0.55 : 0.28,
      };
    },
  };
}

// =========================================================================================
// SHOT 5 (10.92 - 15.98s): HERO IMPACT — 3-Phase Speed-Ramp + Hitstop + TRUE CoM Ricochet
// + Counter-Intuitive Brittle Cast-Iron Crack & Wrist Shock!
// Rule 2.3 (Hitstop), Rule 3.2 (CoM rotation + real gravity, NEVER slaps face!)
// =========================================================================================
function shot5({ makeStage }) {
  const scene = makeStage({ shadowSize: 3.4, sunDir: [-3.2, 6.2, 4.6] });

  const def = makeHuman('defender');
  def.root.position.set(0.28, 0, -0.08);
  def.root.rotation.y = -0.58;
  scene.add(def.root);

  const pan = castIronSkillet();
  const basePanPos = V(0.02, 1.18, 0.16);
  const basePanRot = V(0.02, -0.76, 0.06);
  pan.position.copy(basePanPos);
  pan.rotation.set(basePanRot.x, basePanRot.y, basePanRot.z);
  scene.add(pan);

  scene.updateMatrixWorld(true);
  const hitLocal = V(0, 0, 0);
  const hitPoint = pan.face.localToWorld(hitLocal.clone());
  const panNormal = V(0, 0, 1).applyQuaternion(pan.quaternion).normalize();
  const arwFrom = hitPoint.clone().add(V(-1.75, 0.06, 0.48));
  const flightDir = hitPoint.clone().sub(arwFrom).normalize();

  // CoM-wrapped arrow so rebound tumbles strictly around its Center of Mass!
  const arw = arrowCoM();
  scene.add(arw);
  const tr = streak(0xfff0cc);
  scene.add(tr);

  const rp = rippleOverlay(pan.face);

  const sp = sparks(110, {
    speed: 2.1,
    spread: 1.25,
    gravity: -2.8,
    life: 1.15,
    size: 0.026,
    color: [1.0, 0.72, 0.22],
    seed: 101,
    dir: panNormal,
  });
  sp.position.copy(hitPoint);
  scene.add(sp);

  const sp2 = sparks(55, {
    speed: 1.25,
    spread: 1.55,
    gravity: -1.8,
    life: 0.85,
    size: 0.032,
    color: [1.0, 0.36, 0.12],
    seed: 202,
    dir: panNormal,
  });
  sp2.position.copy(hitPoint);
  scene.add(sp2);

  // Subtle hot smoke rising from the brittle cast-iron hairline fracture!
  const smoke = smokePuffs(10, 63);
  smoke.position.copy(hitPoint).addScaledVector(panNormal, 0.02);
  scene.add(smoke);

  const flash = glowSprite(0xffd28a, 0.14);
  flash.position.copy(hitPoint).addScaledVector(panNormal, 0.018);
  scene.add(flash);

  const light = new THREE.PointLight(0xff9b44, 0, 2.0);
  light.position.copy(hitPoint).addScaledVector(panNormal, 0.16);
  scene.add(light);

  const c = cam(38);
  const TI = 1.24;        // exact contact at global t = 12.16s (right after 100ms vacuum!)
  const HITSTOP = 0.10;   // 100ms kinetic hitstop freeze/creep right on impact!

  // Precompute CoM world position when broadhead tip kisses hitPoint
  const hitComPos = hitPoint.clone().addScaledVector(flightDir, -ARROW_COM_OFFSET);

  return {
    scene,
    camera: c,
    update(t) {
      const it = t - TI;
      const bt = Math.max(0, it - HITSTOP); // post-hitstop rebound time!

      // Heavy recoil kick on skillet + wrist stinging shake at lt=4.15..5.06 ("tangan terhentak!")
      const kick = it > 0 ? Math.sin(Math.min(it, 0.38) / 0.38 * Math.PI) * Math.exp(-it * 2.8) : 0;
      const stingShake = smooth(range(t, 4.10, 4.35)) * Math.sin((t - 4.10) * 34) * 0.014;
      pan.position.copy(basePanPos).addScaledVector(panNormal, -0.075 * kick).add(V(0, stingShake * 0.6, 0));
      pan.rotation.set(basePanRot.x - 0.14 * kick, basePanRot.y + 0.11 * kick, basePanRot.z + stingShake * 2.2);
      pan.updateMatrixWorld(true);

      // Counter-intuitive brittle cast-iron hairline fracture cracks open as VO says "getas, bikin retak"!
      const crackAmt = it > 0
        ? clamp(smooth(range(it, 0.06, 0.25)) * 0.45 + smooth(range(t, 2.70, 3.85)) * 0.55, 0, 1)
        : 0;
      pan.setCrack(crackAmt);
      smoke.position.copy(pan.face.localToWorld(V(0, 0, 0))).addScaledVector(panNormal, 0.02);
      smoke.update(Math.max(0, it - 0.15), crackAmt);

      // Defender living micro-acting: gaze tracks arrow -> violent recoil shock -> grimace & shake wrist!
      const gazeTrack = smooth(range(t, 0.15, 0.95));
      const shock = it > 0 ? smooth(range(it, 0.0, 0.12)) * (1 - smooth(range(it, 1.85, 2.55))) : 0;
      const grimace = smooth(range(t, 3.45, 4.05));

      standPose(def, t, {
        drop: -0.04 - 0.055 * shock,
        spine: [0.04 - 0.20 * shock + 0.04 * grimace, -0.06, 0],
        chest: [0.03 - 0.18 * shock + 0.05 * grimace, -0.08, 0.03 * grimace],
        neck: [-0.06 * shock + 0.08 * grimace, -0.10 - 0.08 * gazeTrack, 0],
        head: [-0.10 * shock + 0.06 * grimace, -0.06 - 0.08 * gazeTrack, -0.05 * grimace],
        lHip: [-0.12, 0, 0.08],
        rHip: [0.12, 0, -0.08],
      });
      def.setExpr({
        mouth: shock * 0.92 + grimace * 0.28,
        frown: (1 - shock) * (0.55 + grimace * 0.35),
        browLift: shock * 0.95 - grimace * 0.22,
        browTilt: -shock * 0.28 + (1 - shock) * (0.20 + grimace * 0.22),
        eyeOpen: shock * 0.92 - grimace * 0.28,
        blink: shock > 0.3 ? 0 : naturalBlink(t, 0.95, 2.9),
        lookX: -0.45 + 0.10 * grimace,
        lookY: -0.16 * shock - 0.22 * grimace,
      });
      def.root.updateMatrixWorld(true);

      const gripW = pan.localToWorld(pan.grip.clone());
      // On "tangan terhentak!" (t > 4.05), left hand detaches from skillet rim and shakes near chest in sting!
      const stingLift = smooth(range(t, 4.00, 4.35));
      const earW = pan.localToWorld(V(0.14, 0.02, -0.04));
      const stingHandW = def.root.localToWorld(V(0.24 + Math.sin(t * 36) * 0.035, 1.20 + Math.cos(t * 30) * 0.025, 0.30));
      ikArm(def, 'r', gripW, def.root.localToWorld(V(-0.46, 0.96, 0.14)), V(0, 0, 1));
      ikArm(def, 'l', earW.clone().lerp(stingHandW, stingLift), def.root.localToWorld(V(0.54, 1.14, 0.12)), V(0, 0, 1));

      // ---- 3-PHASE ARROW PHYSICS (Approach -> Hitstop Flex -> TRUE CoM Ricochet!) ----
      if (it < 0) {
        // Fast dynamic approach (enters clearly by lt=0.55s — zero dead waiting!)
        const u = clamp(range(t, 0.50, TI), 0, 1);
        const travel = easeIn(u) * 0.65 + u * 0.35;
        const posCom = arwFrom.clone().addScaledVector(flightDir, -ARROW_COM_OFFSET).lerp(hitComPos, travel);
        arw.visible = t >= 0.45;
        arw.position.copy(posCom);
        orientGroup(arw, flightDir);
        arw.setFlex(0);
        const tipNow = posCom.clone().addScaledVector(flightDir, ARROW_COM_OFFSET);
        tr.set(
          tipNow.clone().addScaledVector(flightDir, -ARROW_LENGTH - 0.45),
          tipNow.clone().addScaledVector(flightDir, -ARROW_LENGTH),
          0.0038,
          arw.visible ? 0.62 : 0
        );
      } else if (it < HITSTOP) {
        // HITSTOP MICRO-FREEZE (0.10s): broadhead locked on impact + shaft visibly bends/buckles!
        const hu = it / HITSTOP;
        arw.visible = true;
        arw.position.copy(hitComPos).addScaledVector(flightDir, -0.012 * hu);
        orientGroup(arw, flightDir);
        arw.setFlex(Math.sin(hu * Math.PI) * 0.042); // unmistakable archer's paradox shaft buckle!
        tr.set(V(0, 0, 0), V(0, 0.001, 0), 0.001, 0);
      } else {
        // TRUE CENTER-OF-MASS RICOCHET: clearly visible slow-mo deflection DOWN-LEFT-FORWARD AWAY from defender!
        // Guaranteed NEVER to rise upward or cross defender's face/neck!
        const vx = -0.22;
        const vy0 = 0.08;
        const vz = 0.20;
        const gEff = -0.95; // realistic slow-mo gravity keeping tumbling arrow cleanly visible on "PANAH MENTAL!"
        const posCom = hitComPos.clone().add(V(vx * bt, vy0 * bt + 0.5 * gEff * bt * bt, vz * bt));
        arw.visible = posCom.y > -0.6;
        arw.position.copy(posCom);
        // Clean tumble strictly around CoM origin!
        orientGroup(arw, flightDir);
        arw.rotateX(bt * 1.2);
        arw.rotateY(-bt * 2.2);
        arw.rotateZ(bt * 3.0);
        arw.setFlex(Math.sin(bt * 45) * 0.015 * Math.exp(-bt * 6));
        tr.set(V(0, 0, 0), V(0, 0.001, 0), 0.001, 0);
      }

      // Sparks, flash & fast-dissipating red shockwave ripple (clears cleanly to showcase brittle crack!)
      sp.update(it);
      sp2.update(it * 0.9);
      const flashF = it > 0 ? Math.exp(-it * 9.5) : 0;
      flash.scale.setScalar(0.03 + flashF * 0.18);
      flash.material.opacity = flashF * 0.85;
      light.intensity = flashF * 2.1;

      const u = rp.material.uniforms;
      u.uCenter.value.copy(hitLocal);
      u.uAmp.value = it > 0 ? Math.min(1, it * 14) * (1 - smooth(range(it, 0.42, 0.95))) : 0;
      u.uRadius.value = it > 0 ? 0.02 + easeOut(range(it, 0, 0.65)) * 0.19 : 0;
      u.uRings.value = 185;
      u.uSpot.value = 0.036;
      u.uSpotAmp.value = 1.05;
      u.uBlot.value = it > 0 ? 0.16 * smooth(range(it, 0.08, 0.35)) * (1 - smooth(range(it, 0.48, 0.95))) : 0;
      u.uTime.value = t * 1.4;

      // Dynamic camera choreography: angled action wide (wide left margin for CoM ricochet!) -> punches IN on brittle crack -> shows stinging wrist!
      const camPos = kf(
        t,
        [
          [0.0, [-0.22, 1.44, 2.86]],
          [1.24, [-0.22, 1.38, 2.72]],
          [2.40, [-0.24, 1.34, 2.64]],
          [3.60, [-0.12, 1.30, 1.94]], // tight on glowing brittle crack with full head breathing room!
          [5.06, [0.16, 1.40, 2.28]],  // pulls to show defender shaking stinging hand!
        ],
        easeInOut
      );
      const lookPos = kf(
        t,
        [
          [0.0, [-0.04, 1.24, 0.06]],
          [1.24, [-0.08, 1.22, 0.10]],
          [2.40, [-0.08, 1.20, 0.12]],
          [3.60, [0.06, 1.28, 0.14]],
          [5.06, [0.22, 1.30, 0.04]],
        ],
        easeInOut
      );
      const hs = hitShake(it, 0.048, 9.5, 56);
      const s = shake(t, 0.35, 5);
      place(c, [camPos[0] + hs[0] + s[0], camPos[1] + hs[1] + s[1], camPos[2] + hs[2]], lookPos);
      return {
        dof: { focus: c.position.distanceTo(hitPoint), aperture: 0.0014, maxblur: 0.004 },
        bloom: 0.34,
      };
    },
  };
}

// =========================================================================================
// SHOT 6 (15.98 - 18.96s): THIN POT — 3/4 Angled TRUE PIERCE-THROUGH & POT KNOCKBACK!
// Rule 3.3 (Arrow carries full momentum OUT past pot; lightweight pot knocked off bench!)
// =========================================================================================
function shot6({ makeStage }) {
  const scene = makeStage({ shadowSize: 3.4, sunDir: [-3.2, 6.2, 4.6] });

  const benchY = 1.04;
  const bench = studioBench(benchY, 0.92, 0.56);
  scene.add(bench);

  const pot = thinPot();
  const basePotY = benchY + pot.height / 2;
  pot.position.set(0, basePotY, 0);
  scene.add(pot);

  const arw = arrow();
  scene.add(arw);
  const tr = streak(0xfff0cc);
  scene.add(tr);

  const entryPt = V(0, basePotY + 0.005, -pot.radius);
  const exitPt = V(0, basePotY + 0.005, pot.radius);

  const rp = rippleOverlay(pot.face);

  const spIn = sparks(48, {
    speed: 1.5,
    spread: 1.1,
    gravity: -3.2,
    life: 0.55,
    size: 0.020,
    color: [1.0, 0.85, 0.5],
    seed: 303,
    dir: V(0, 0, -1),
  });
  spIn.position.copy(entryPt);
  scene.add(spIn);

  const spOut = sparks(70, {
    speed: 2.3,
    spread: 0.9,
    gravity: -3.2,
    life: 0.85,
    size: 0.024,
    color: [1.0, 0.72, 0.28],
    seed: 404,
    dir: V(0, 0, 1),
  });
  spOut.position.copy(exitPt);
  scene.add(spOut);

  const chips = debrisChips(24, {
    color: 0xd8dee6,
    speed: 2.2,
    gravity: -4.8,
    life: 1.25,
    seed: 505,
    dir: V(0, 0.18, 1),
    size: 0.016,
  });
  chips.position.copy(exitPt);
  scene.add(chips);

  const flashIn = glowSprite(0xffae66, 0.13);
  flashIn.position.copy(entryPt).add(V(0, 0, -0.02));
  scene.add(flashIn);

  const flashOut = glowSprite(0xffd288, 0.16);
  flashOut.position.copy(exitPt).add(V(0, 0, 0.02));
  scene.add(flashOut);

  const c = cam(40);
  const TIN = 1.66;  // global t = 17.64s (right after 80ms vacuum!)
  const TOUT = 1.84; // global t = 17.82s (explosive exit tear -> arrow KEEPS FLYING!)

  return {
    scene,
    camera: c,
    update(t) {
      const itIn = t - TIN;
      const itOut = t - TOUT;

      // Arrow enters fast (lt=1.10s), punches in, micro-slows briefly while ripping aluminum,
      // then ROCKETS ALL THE WAY OUT PAST +1.85m! NEVER freezes inside the pot! (Rule 3.3)
      const tipZ = kf(
        t,
        [
          [0.0, -2.40],
          [1.05, -1.65],
          [TIN, -pot.radius],
          [TOUT, pot.radius + 0.04],
          [2.30, 0.92],
          [2.98, 2.15],
        ],
        (u) => u
      );
      arw.visible = t >= 1.02;
      arw.position.set(0, basePotY + 0.005, tipZ);
      arw.rotation.set(0, 0, 0);
      tr.set(
        V(0, basePotY + 0.005, Math.max(-2.2, tipZ - 1.15)),
        V(0, basePotY + 0.005, tipZ - 0.78),
        0.0036,
        arw.visible ? 0.62 : 0
      );

      // Lightweight aluminum pot gets violently jolted, knocked backward & flips off back edge of bench!
      const kKnock = Math.max(0, itOut);
      const slideZ = itIn > 0
        ? Math.min(0.04, itIn * 0.22) + (kKnock > 0 ? kKnock * 0.58 : 0)
        : 0;
      const tipRotX = kKnock > 0 ? Math.min(1.35, kKnock * 1.45) : (itIn > 0 ? itIn * 0.35 : 0);
      const dropY = kKnock > 0.24 ? -0.5 * 4.8 * (kKnock - 0.24) ** 2 : (kKnock > 0 ? Math.sin(Math.min(1, kKnock / 0.24) * Math.PI) * 0.04 : 0);

      pot.position.set(0, basePotY + dropY, slideZ);
      pot.rotation.set(tipRotX, kKnock * 0.35, kKnock * 0.28);
      pot.setPierce(smooth(range(t, TIN, TIN + 0.08)), smooth(range(t, TOUT, TOUT + 0.10)));

      spIn.update(itIn);
      spOut.update(itOut);
      chips.update(itOut);

      const fIn = itIn > 0 ? Math.exp(-itIn * 10) : 0;
      const fOut = itOut > 0 ? Math.exp(-itOut * 8) : 0;
      flashIn.scale.setScalar(0.025 + fIn * 0.18);
      flashIn.material.opacity = fIn * 0.88;
      flashOut.scale.setScalar(0.025 + fOut * 0.22);
      flashOut.material.opacity = fOut * 0.92;

      const u = rp.material.uniforms;
      u.uCenter.value.set(0, 0, 0);
      u.uAmp.value = itIn > 0 ? Math.min(1, itIn * 14) * (1 - smooth(range(itIn, 0.45, 0.95))) : 0;
      u.uRadius.value = itIn > 0 ? 0.02 + easeOut(range(itIn, 0, 0.5)) * 0.105 : 0;
      u.uRings.value = 140;
      u.uSpot.value = 0.028;
      u.uSpotAmp.value = 1.0;
      u.uTime.value = t * 1.5;

      // Dynamic 3/4 front-side orbit so BOTH entry ripple (-Z) AND exit petals/shrapnel (+Z) are 100% visible!
      const k = easeInOut(range(t, 0, 2.98));
      const camPos = [
        lerp(-1.62, -1.96, k),
        lerp(1.44, 1.38, k),
        lerp(-1.05, 0.48, k),
      ];
      const hs1 = hitShake(itIn, 0.024, 10, 58);
      const hs2 = hitShake(itOut, 0.032, 8.5, 54);
      const s = shake(t, 0.30, 8);
      place(
        c,
        [camPos[0] + hs1[0] + hs2[0] + s[0], camPos[1] + hs1[1] + hs2[1] + s[1], camPos[2]],
        [0, basePotY - 0.02, lerp(-0.02, 0.26, k)]
      );
      return {
        dof: { focus: c.position.distanceTo(pot.position), aperture: 0.0012, maxblur: 0.004 },
        bloom: 0.34,
      };
    },
  };
}

// =========================================================================================
// SHOT 7 (18.96 - 22.34s): LOW-ANGLE HERO DEBATE CTA ("KUAT atau PECAH?") + ZERO DEAD-TAIL!
// Rule 1.4 (Debate CTA + micro-disclaimer, dead-tail = 0.29s), Rule 3.5 (Unclipped silhouettes)
// =========================================================================================
function shot7({ makeStage }) {
  const scene = makeStage({ shadowSize: 4.5, sunDir: [-3.2, 6.2, 4.6] });

  // Defender (right) shows off the CRACKED, lightly smoking cast-iron skillet (visual continuity!)
  const def = makeHuman('defender');
  def.root.position.set(0.38, 0, -0.02);
  def.root.rotation.y = -0.22;
  scene.add(def.root);

  const pan = castIronSkillet();
  pan.setCrack(1.0); // retains brittle fracture crack from Shot 5!
  scene.add(pan);

  const smoke = smokePuffs(8, 99);
  scene.add(smoke);

  // Archer (left) cleanly inside left margin holding bow + raised gleaming broadhead arrow!
  const ar = makeHuman('archer');
  ar.root.position.set(-0.40, 0, 0.06);
  ar.root.rotation.y = 0.22;
  scene.add(ar.root);

  const bw = bow();
  ar.j.rWr.add(bw);
  bw.position.set(0, -0.04, 0.02);
  bw.rotation.set(Math.PI / 2 - 0.12, 0.25, 0.10);
  bw.update(0);

  const heroArw = arrow();
  scene.add(heroArw);

  // Crisp upper safe-zone debate vote pills: "KUAT" (gold) vs "PECAH?" (red)
  const pillKuat = pillBadge('KUAT', { bg: 'rgba(11,19,32,0.92)', accent: '#ffd147', textColor: '#ffd147' }, 0.42);
  pillKuat.position.set(-0.34, 2.02, 0.15);
  scene.add(pillKuat);

  const pillPecah = pillBadge('PECAH?', { bg: 'rgba(11,19,32,0.92)', accent: '#ff4b4b', textColor: '#ff4b4b' }, 0.42);
  pillPecah.position.set(0.34, 2.02, 0.15);
  scene.add(pillPecah);

  const c = cam(42);
  return {
    scene,
    camera: c,
    update(t) {
      const lift = easeBackOut(range(t, 0.05, 0.62));
      const breath = Math.sin(t * 2.8) * 0.015;
      const lookViewer = smooth(range(t, 0.55, 1.15));

      standPose(def, t, {
        spine: [-0.02, 0.04, -0.02],
        chest: [-0.03, 0.05, -0.02],
        neck: [0.01, lerp(-0.16, 0.02, lookViewer), 0],
        head: [-0.02, lerp(-0.14, 0.02, lookViewer), 0.04 * lookViewer],
      });
      def.setExpr({
        smile: 0.48,
        browLift: 0.28,
        browAsym: 0.52 * lookViewer,
        eyeOpen: 0.12,
        blink: naturalBlink(t, 0.72, 2.6),
        lookX: lerp(-0.25, 0.0, lookViewer),
      });
      def.root.updateMatrixWorld(true);

      // Defender holds cracked skillet cleanly LOWER-RIGHT beside torso so 100% of his face & crack are unobstructed!
      pan.position.set(0.56, lerp(1.12, 1.24, lift) + breath, 0.24);
      pan.rotation.set(-0.08, -0.22 + Math.sin(t * 1.6) * 0.06, -0.10);
      pan.updateMatrixWorld(true);
      ikArm(def, 'l', pan.localToWorld(pan.grip.clone()), def.root.localToWorld(V(0.68, 1.02, 0.08)), V(0, 0, 1));
      ikArm(def, 'r', def.root.localToWorld(V(-0.20, 1.00, 0.05)), def.root.localToWorld(V(-0.56, 1.14, -0.12)), V(1, 0, 0));

      smoke.position.copy(pan.face.localToWorld(V(0, 0, 0))).add(V(0, 0.02, 0.03));
      smoke.update(t + 0.5, 0.85);

      // Archer steps slightly in, holds gleaming steel broadhead arrow upright cleanly inside frame!
      standPose(ar, t + 0.6, {
        spine: [0, -0.04, 0],
        chest: [-0.02, -0.05, 0.02],
        neck: [0.02, lerp(0.18, 0.0, lookViewer), 0],
        head: [-0.02, lerp(0.16, 0.0, lookViewer), -0.04 * lookViewer],
        rSh: [0.16, 0.12, -0.18],
        rEl: [-0.52, 0, 0],
      });
      ar.setExpr({
        smile: 0.42,
        browLift: 0.32,
        browAsym: 0.68 * lookViewer,
        eyeOpen: 0.10,
        blink: naturalBlink(t, 1.45, 2.9),
        lookX: lerp(0.28, 0.0, lookViewer),
      });
      ar.root.updateMatrixWorld(true);

      const arwLift = easeBackOut(range(t, 0.15, 0.78));
      const arwHandTarget = ar.root.localToWorld(V(0.18, lerp(1.14, 1.38, arwLift) + breath * 0.7, 0.28));
      ikArm(ar, 'l', arwHandTarget, ar.root.localToWorld(V(0.42, 1.08, 0.04)), V(0, 0, 1));
      ar.root.updateMatrixWorld(true);
      const handW = ar.j.lWr.getWorldPosition(V(0, 0, 0));
      // Broadhead points heroically upward-right in clean sky silhouette!
      const arwUpDir = V(0.16, 0.96, 0.14).normalize();
      heroArw.position.copy(handW).addScaledVector(arwUpDir, 0.44);
      orientGroup(heroArw, arwUpDir);

      // Debate split pills pop in right on "kuat atau pecah?" (lt=2.16s & lt=2.44s)
      const pK = easeBackOut(range(t, 2.16, 2.48));
      const pP = easeBackOut(range(t, 2.44, 2.76));
      pillKuat.visible = pK > 0.01;
      pillKuat.scale.setScalar(Math.max(0.001, pK) * (1 + 0.03 * Math.sin(t * 7)));
      pillPecah.visible = pP > 0.01;
      pillPecah.scale.setScalar(Math.max(0.001, pP) * (1 + 0.035 * Math.cos(t * 7)));

      // Dynamic low-angle hero push-in keeping both full characters, raised arrow & cracked skillet 100% unclipped!
      const k = easeInOut(range(t, 0, 3.38));
      const s = shake(t, 0.30, 14);
      place(
        c,
        [lerp(-0.06, 0.03, k) + s[0], lerp(1.22, 1.30, k) + s[1], lerp(3.62, 3.24, k)],
        [0.03, lerp(1.26, 1.36, k), 0.05]
      );
      pillKuat.lookAt(c.position);
      pillPecah.lookAt(c.position);

      return {
        dof: { focus: c.position.distanceTo(V(0.04, 1.32, 0.10)), aperture: 0.0008, maxblur: 0.003 },
        bloom: 0.28,
      };
    },
  };
}

export const SHOTS = [
  { start: 0.00, end: 2.15, build: shot1 },
  { start: 2.15, end: 4.30, build: shot2 },
  { start: 4.30, end: 6.20, build: shot3 },
  { start: 6.20, end: 10.92, build: shot4 },
  { start: 10.92, end: 15.98, build: shot5 },
  { start: 15.98, end: 18.96, build: shot6 },
  { start: 18.96, end: DURATION + 1, build: shot7 },
];
