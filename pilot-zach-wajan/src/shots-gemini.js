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

// Gemini Puck VO (audio/vo_gemini_timed.wav = 29.59s, zero time-stretch, dead-tail = 0.29s <= 0.35s!)
export const DURATION = 29.60;

// Subtle micro-disclaimer shown quietly in safe corner during CTA shot (Rule 1.4)
export const DISCLAIMER_WINDOW = [25.08, DURATION];

// Kinetic colored captions locked to audio/vo_gemini_words.json + acoustic RMS onsets (±0.03s)
export const CAPTIONS = [
  [0.04, [['WAJAN', 'hl-gold'], 'GAME'], 0.62],
  [0.62, ['NAHAN', ['PELURU', 'hl-gold']], 1.50],
  [1.54, ['SANGGUP', 'TAHAN'], 2.08],
  [2.08, [['PANAH?', 'hl-red']], 2.66],
  [2.82, [['PANAH', 'hl-gold'], 'MELESAT'], 3.52],
  [3.52, [['200', 'hl-red'], 'KM/JAM!'], 5.32],
  [5.48, ['BANYAK', 'MENGIRA'], 6.26],
  [6.26, [['BESI', 'hl-gold'], 'PASTI MENANG'], 7.66],
  [7.86, ['BUKAN', ['BAHANNYA', 'hl-cyan']], 9.36],
  [9.42, ['TAPI', ['KETEBALANNYA!', 'hl-gold']], 11.12],
  [11.20, [['4,5 MM', 'hl-gold'], 'WAJAN'], 12.46],
  [12.48, ['LAWAN', ['0,6 MM!', 'hl-cyan']], 14.16],
  [14.44, ['WAJAN', ['BESI COR', 'hl-gold']], 15.24],
  [15.24, [['TEBAL', 'hl-gold'], '4,5 MM'], 16.16],
  [16.20, [['PANAH', 'hl-gold'], ['MENTAL!', 'hl-cyan']], 17.20],
  [17.24, ['BESI COR', ['GETAS!', 'hl-red']], 18.64],
  [18.68, ['BIKIN', ['RETAK', 'hl-red']], 19.56],
  [19.58, ['TANGAN', ['TERHENTAK!', 'hl-red']], 20.88],
  [21.20, [['PANCI', 'hl-cyan'], 'ALUMINIUM'], 22.44],
  [22.44, ['SUPER', ['TIPIS!', 'hl-cyan']], 23.54],
  [23.58, ['LANGSUNG', ['JEBOL', 'hl-red']], 24.26],
  [24.26, [['TEMBUS!', 'hl-red']], 24.90],
  [25.12, ['BUSUR', ['COMPOUND', 'hl-gold']], 26.08],
  [26.08, [['BAJA?', 'hl-gold']], 26.82],
  [26.86, ['WAJAN', 'INI...'], 27.84],
  [27.86, [['KUAT', 'hl-gold'], 'ATAU', ['PECAH?', 'hl-red']], 29.60],
];

// ZERO mid-short dip-to-black fades (Rule 2.2)
export const FADES = [];

// Tight kinetic whip-cuts (<= 0.085s half-width) aligned to retimed Gemini shot boundaries
export const WHIP_CUTS = [2.72, 5.38, 7.72, 14.24, 20.92, 24.94];

// Pre-Impact Vacuum Beat windows [startSec, endSec, dipDepth] right before hero impacts
export const VACUUM_WINDOWS = [
  [15.78, 15.875, 0.94], // 95ms vacuum before skillet CLANG at 15.88s
  [23.25, 23.335, 0.92], // 85ms vacuum before thin pot PIERCE at 23.34s
];

// Single source of truth for 3-layer cinema foley (scripts/generate-audio-gemini.mjs)
export const SFX_EVENTS = [
  { t: 0.02, type: 'bow_tension', dur: 2.30 },
  { t: 2.38, type: 'bow_twang', pan: -0.35 },
  { t: 2.66, type: 'swoosh_air', dir: 1, pitch: 1.05 },
  { t: 2.76, type: 'arrow_flyby_bed', dur: 2.54 },
  { t: 3.50, type: 'hud_pop', pan: 0.0, pitch: 1.0 },
  { t: 5.32, type: 'swoosh_cloth', dir: -1, pitch: 0.92 },
  { t: 6.26, type: 'iron_knock', pan: 0.12, pitch: 0.98 },
  { t: 7.16, type: 'iron_knock', pan: 0.12, pitch: 1.07 },
  { t: 7.66, type: 'sub_whoosh', dir: 1 },
  { t: 9.40, type: 'laser_slice', dur: 1.06 },
  { t: 10.44, type: 'metal_slide', dur: 0.70 },
  { t: 11.18, type: 'hud_pop', pan: -0.32, pitch: 0.94 },
  { t: 12.50, type: 'hud_pop', pan: 0.32, pitch: 1.18 },
  { t: 13.27, type: 'ratio_punch', pan: 0.0 },
  { t: 14.18, type: 'swoosh_air', dir: -1, pitch: 0.88 },
  { t: 15.10, type: 'arrow_riser', dur: 0.68, pan: -0.25 },
  // 95ms Pre-Impact Vacuum Beat runs 15.78 -> 15.875s right before HERO cast-iron CLANG!
  { t: 15.88, type: 'skillet_clang_hero', pan: 0.06 },
  { t: 16.06, type: 'ricochet_zing', pan: -0.45 },
  { t: 18.92, type: 'iron_crack', pan: 0.08 },
  { t: 20.86, type: 'sub_whoosh', dir: 1 },
  { t: 22.70, type: 'arrow_riser', dur: 0.54, pan: -0.30 },
  // 85ms Pre-Impact Vacuum Beat runs 23.25 -> 23.335s before thin pot crunch!
  { t: 23.34, type: 'tin_pierce_in', pan: -0.10 },
  { t: 23.50, type: 'tin_pierce_out', pan: 0.18 },
  { t: 23.92, type: 'pot_clatter', pan: 0.35 },
  { t: 24.88, type: 'swoosh_cloth', dir: -1, pitch: 1.04 },
  { t: 27.86, type: 'cta_pop', pan: -0.25, pitch: 0.96 },
  { t: 28.84, type: 'cta_pop', pan: 0.25, pitch: 1.20 },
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
// SHOT 1 (0.00 - 2.72s): HOOK IN MEDIAS RES — OTS down taut arrow sightline!
// =========================================================================================
function shot1({ makeStage }) {
  const scene = makeStage({ shadowSize: 5.5, sunDir: [-3.2, 6.2, 4.6] });

  const ar = makeHuman('archer');
  ar.root.position.set(-0.68, 0, 0.78);
  ar.root.rotation.y = 2.38;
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
  const T_RELEASE = 2.38;

  return {
    scene,
    camera: c,
    update(t) {
      const released = t >= T_RELEASE;
      const dtRel = Math.max(0, t - T_RELEASE);
      const draw = released
        ? Math.max(0, 1 - dtRel * 22)
        : 0.80 + 0.20 * easeOut(range(t, 0.0, 1.75));
      const stringVib = released ? Math.sin(dtRel * 95) * 0.045 * Math.exp(-dtRel * 16) : 0;
      const holdTremor = !released ? Math.sin(t * 34) * 0.0045 * draw : 0;

      const gazeAlert = smooth(range(t, 0.45, 1.70));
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
        blink: naturalBlink(t, 0.65, 3.1),
        lookX: -0.35,
      });
      def.root.updateMatrixWorld(true);
      pan.updateMatrixWorld(true);
      ikArm(def, 'r', pan.localToWorld(pan.grip.clone()), def.root.localToWorld(V(-0.46, 0.96, 0.16)), V(0, 0, 1));
      ikArm(def, 'l', pan.localToWorld(V(0.14, 0.02, -0.04)), def.root.localToWorld(V(0.52, 1.18, 0.10)), V(0, 0, 1));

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
        blink: naturalBlink(t, 1.65, 3.4),
        lookX: 0.15,
      });

      bw.update(draw, stringVib);
      ar.root.updateMatrixWorld(true);
      const nockW = bw.localToWorld(bw.nock.clone());
      const panCenterW = pan.localToWorld(V(0, 0, 0.038));
      const aDir = panCenterW.clone().sub(nockW).normalize();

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

      const k = easeInOut(range(t, 0, 2.60));
      const hs = released ? hitShake(dtRel, 0.020, 14, 60) : [0, 0, 0];
      const s = shake(t, 0.42, 1);
      const camPos = [
        lerp(0.06, 0.04, k) + s[0] + hs[0],
        lerp(1.48, 1.44, k) + s[1] + hs[1],
        lerp(2.42, 1.96, k) + hs[2],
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
// SHOT 2 (2.72 - 5.38s): SIGNATURE ARROW FOLLOW-CAM — 200 KM/JAM!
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

  const spdPill = pillBadge('200 KM/JAM', { bg: 'rgba(12,18,30,0.92)', accent: '#ff4b4b', textColor: '#ffd147' }, 0.48);
  spdPill.position.set(0.0, 1.56, 0.0);
  scene.add(spdPill);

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
      if (scene.userData.gridPlane) {
        scene.userData.gridPlane.position.z = 2.0 - ((t * 16.0) % 4.0);
      }
      sl.update(t);

      arw.position.set(Math.sin(t * 24) * 0.003, 1.28 + Math.cos(t * 19) * 0.003, 0);
      arw.setSpin(t * 22);
      arw.setFlex(Math.sin(t * 42) * 0.004 * Math.exp(-t * 1.2));
      tr.set(V(0, 1.28, -1.55), V(0, 1.28, -0.46), 0.0042, 0.68);

      // Syncs directly with spoken "200" at global 3.52s (lt = 0.80s)
      const pPop = easeBackOut(range(t, 0.72, 1.04));
      spdPill.visible = pPop > 0.01;
      spdPill.scale.setScalar(Math.max(0.001, pPop));

      const k = easeInOut(range(t, 0, 2.66));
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
// SHOT 3 (5.38 - 7.72s): MISKONSEPSI — 3/4 Medium knock synced to "besi" & "menang"!
// =========================================================================================
function shot3({ makeStage }) {
  const scene = makeStage({ shadowSize: 3.0, sunDir: [-3.2, 6.2, 4.6] });

  const def = makeHuman('defender');
  def.root.position.set(0.06, 0, 0);
  def.root.rotation.y = -0.22;
  scene.add(def.root);

  const pan = castIronSkillet();
  scene.add(pan);

  const ring1 = pingRing(0xffd147, 0.022, 0.040);
  const ring2 = pingRing(0xffd147, 0.022, 0.040);
  scene.add(ring1, ring2);

  const c = cam(38);
  const TAP1 = 0.88; // global t = 6.26s ("besi")
  const TAP2 = 1.78; // global t = 7.16s ("menang")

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
      const smugBoost = smooth(range(t, 0.75, 1.75)) * 0.30;
      def.setExpr({
        smile: 0.72 + smugBoost * 0.6,
        browLift: 0.25 + smugBoost,
        browTilt: -0.10,
        browAsym: 0.55 + smugBoost,
        eyeOpen: 0.05,
        blink: naturalBlink(t, 0.50, 2.7),
        lookX: -0.12,
      });

      const vib =
        (t > TAP1 ? Math.sin((t - TAP1) * 75) * 0.006 * Math.exp(-(t - TAP1) * 11) : 0) +
        (t > TAP2 ? Math.sin((t - TAP2) * 78) * 0.007 * Math.exp(-(t - TAP2) * 11) : 0);
      pan.position.set(0.20, 1.15, 0.28 + vib);
      pan.rotation.set(-0.06, -0.16, -0.12 + vib * 1.4);
      pan.updateMatrixWorld(true);

      ikArm(def, 'l', pan.localToWorld(pan.grip.clone()), def.root.localToWorld(V(0.56, 1.02, 0.04)), V(0, 0, 1));

      const tapCurve = (tt) => {
        const dt = t - tt;
        if (dt < -0.26 || dt > 0.24) return 0;
        if (dt < -0.10) return -0.35 * easeInOut(range(dt, -0.26, -0.10));
        if (dt < 0) return lerp(-0.35, 1.0, easeIn(range(dt, -0.10, 0)));
        return 1.0 - easeOut(range(dt, 0, 0.24));
      };
      const kTap = Math.abs(t - TAP1) < Math.abs(t - TAP2) ? tapCurve(TAP1) : tapCurve(TAP2);
      const contactW = pan.localToWorld(V(-0.02, 0.01, 0.046));
      const hoverW = pan.localToWorld(V(-0.08, 0.02, 0.21));
      const handW = hoverW.clone().lerp(contactW, kTap);
      ikArm(def, 'r', handW, def.root.localToWorld(V(-0.52, 1.12, 0.16)), V(0, 0, 1));
      def.hands.r.setKnuckleFist(1.0);

      ring1.position.copy(contactW).add(V(0, 0, 0.022));
      ring2.position.copy(contactW).add(V(0, 0, 0.022));
      ring1.lookAt(c.position);
      ring2.lookAt(c.position);
      ring1.set(t - TAP1, 0.38, 4.8);
      ring2.set(t - TAP2, 0.38, 5.2);

      const k = easeInOut(range(t, 0, 2.34));
      const s = shake(t, 0.45, 2);
      place(
        c,
        [lerp(-0.62, -0.30, k) + s[0], lerp(1.42, 1.38, k) + s[1], lerp(2.58, 2.32, k)],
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
// SHOT 4 (7.72 - 14.24s): DIEGETIC 3D LASER-SLICE CUTAWAY + REAL MILLIMETER SCALE
// =========================================================================================
function shot4({ makeStage }) {
  const scene = makeStage({ shadowSize: 3.6, sunDir: [-3.2, 6.2, 4.6] });

  const benchY = 1.04;
  const bench = studioBench(benchY, 1.16, 0.54);
  scene.add(bench);

  const sk = slicedVessel('skillet');
  sk.position.set(-0.22, benchY, 0);
  scene.add(sk);

  const pt = slicedVessel('pot');
  pt.position.set(0.22, benchY, 0);
  scene.add(pt);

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
  // Global 7.72 -> 14.24 (dur = 6.52s)
  // lt=1.68..2.74 (9.40..10.46s): laser slices through both vessels on "tapi ketebalannya!"
  // lt=2.72..3.42 (10.44..11.14s): front halves slide away revealing true wall thickness
  // lt=3.46 (11.18s): "4,5 MM" pops | lt=4.78 (12.50s): "0,6 MM" pops | lt=5.55 (13.27s): "7,5×" pops!

  return {
    scene,
    camera: c,
    update(t) {
      const sliceU = range(t, 1.70, 2.70);
      const laserActive = t >= 1.66 && t <= 2.78;
      laserBeam.visible = laserActive;
      if (laserActive) {
        laserBeam.position.y = lerp(benchY + 0.28, benchY + 0.005, easeInOut(sliceU));
        laserMat.opacity = Math.sin(clamp((t - 1.66) / 1.12) * Math.PI) * 0.95;
      }
      sliceSparksL.update(t - 2.18);
      sliceSparksR.update(t - 1.94);

      const splitAmt = easeInOut(range(t, 2.72, 3.42));
      sk.setSplit(splitAmt);
      pt.setSplit(splitAmt);

      const calSk = easeBackOut(range(t, 3.46, 3.82));
      const calPt = easeBackOut(range(t, 4.78, 5.14));
      const rPop = easeBackOut(range(t, 5.55, 5.90));

      sk.setCaliper(calSk);
      pt.setCaliper(calPt);

      bSk.visible = calSk > 0.01;
      bSk.scale.setScalar(Math.max(0.001, calSk));
      bPt.visible = calPt > 0.01;
      bPt.scale.setScalar(Math.max(0.001, calPt));
      ratioPill.visible = rPop > 0.01;
      ratioPill.scale.setScalar(Math.max(0.001, rPop));

      const camPos = kf(
        t,
        [
          [0.0, [-0.54, 1.64, 3.20]],
          [1.6, [0.24, 1.54, 3.06]],
          [2.8, [0.0, 1.46, 2.96]],
          [4.8, [-0.04, 1.40, 2.84]],
          [6.52, [0.0, 1.42, 2.72]],
        ],
        easeInOut
      );
      const lookY = lerp(1.18, 1.28, easeInOut(range(t, 2.3, 5.2)));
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
// SHOT 5 (14.24 - 20.92s): HERO IMPACT — Hitstop + CoM Ricochet + Crack + Wrist Shock!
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
  const TI = 1.64;      // global t = 15.88s (right after 95ms vacuum beat!)
  const HITSTOP = 0.10; // 100ms hitstop freeze & shaft buckle

  const hitComPos = hitPoint.clone().addScaledVector(flightDir, -ARROW_COM_OFFSET);

  return {
    scene,
    camera: c,
    update(t) {
      const it = t - TI;
      const bt = Math.max(0, it - HITSTOP);

      // Wrist sting shake synced to "tangan terhentak!" (global 19.58..20.72 -> lt 5.34..6.48)
      const kick = it > 0 ? Math.sin(Math.min(it, 0.38) / 0.38 * Math.PI) * Math.exp(-it * 2.8) : 0;
      const stingShake = smooth(range(t, 5.28, 5.58)) * Math.sin((t - 5.28) * 34) * 0.014;
      pan.position.copy(basePanPos).addScaledVector(panNormal, -0.075 * kick).add(V(0, stingShake * 0.6, 0));
      pan.rotation.set(basePanRot.x - 0.14 * kick, basePanRot.y + 0.11 * kick, basePanRot.z + stingShake * 2.2);
      pan.updateMatrixWorld(true);

      // Crack opens progressively through "tapi besi cor getas, bikin retak" (global 17.74..19.18 -> lt 3.50..4.94)
      const crackAmt = it > 0
        ? clamp(smooth(range(it, 0.06, 0.26)) * 0.42 + smooth(range(t, 3.50, 4.94)) * 0.58, 0, 1)
        : 0;
      pan.setCrack(crackAmt);
      smoke.position.copy(pan.face.localToWorld(V(0, 0, 0))).addScaledVector(panNormal, 0.02);
      smoke.update(Math.max(0, it - 0.15), crackAmt);

      const gazeTrack = smooth(range(t, 0.20, 1.30));
      const shock = it > 0 ? smooth(range(it, 0.0, 0.12)) * (1 - smooth(range(it, 2.35, 3.15))) : 0;
      const grimace = smooth(range(t, 4.55, 5.22));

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
        blink: shock > 0.3 ? 0 : naturalBlink(t, 1.05, 2.9),
        lookX: -0.45 + 0.10 * grimace,
        lookY: -0.16 * shock - 0.22 * grimace,
      });
      def.root.updateMatrixWorld(true);

      const gripW = pan.localToWorld(pan.grip.clone());
      const stingLift = smooth(range(t, 5.20, 5.56));
      const earW = pan.localToWorld(V(0.14, 0.02, -0.04));
      const stingHandW = def.root.localToWorld(V(0.24 + Math.sin(t * 36) * 0.035, 1.20 + Math.cos(t * 30) * 0.025, 0.30));
      ikArm(def, 'r', gripW, def.root.localToWorld(V(-0.46, 0.96, 0.14)), V(0, 0, 1));
      ikArm(def, 'l', earW.clone().lerp(stingHandW, stingLift), def.root.localToWorld(V(0.54, 1.14, 0.12)), V(0, 0, 1));

      if (it < 0) {
        const u = clamp(range(t, 0.76, TI), 0, 1);
        const travel = easeIn(u) * 0.65 + u * 0.35;
        const posCom = arwFrom.clone().addScaledVector(flightDir, -ARROW_COM_OFFSET).lerp(hitComPos, travel);
        arw.visible = t >= 0.72;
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
        const hu = it / HITSTOP;
        arw.visible = true;
        arw.position.copy(hitComPos).addScaledVector(flightDir, -0.012 * hu);
        orientGroup(arw, flightDir);
        arw.setFlex(Math.sin(hu * Math.PI) * 0.042);
        tr.set(V(0, 0, 0), V(0, 0.001, 0), 0.001, 0);
      } else {
        // TRUE Center-of-Mass ricochet: cleanly visible tumbling down-left-forward throughout "PANAH MENTAL!"
        const vx = -0.22;
        const vy0 = 0.10;
        const vz = 0.22;
        const gEff = -0.78;
        const posCom = hitComPos.clone().add(V(vx * bt, vy0 * bt + 0.5 * gEff * bt * bt, vz * bt));
        arw.visible = posCom.y > -0.6;
        arw.position.copy(posCom);
        orientGroup(arw, flightDir);
        arw.rotateX(bt * 1.15);
        arw.rotateY(-bt * 2.1);
        arw.rotateZ(bt * 2.8);
        arw.setFlex(Math.sin(bt * 45) * 0.015 * Math.exp(-bt * 6));
        tr.set(V(0, 0, 0), V(0, 0.001, 0), 0.001, 0);
      }

      sp.update(it);
      sp2.update(it * 0.9);
      const flashF = it > 0 ? Math.exp(-it * 9.5) : 0;
      flash.scale.setScalar(0.03 + flashF * 0.18);
      flash.material.opacity = flashF * 0.85;
      light.intensity = flashF * 2.1;

      const u = rp.material.uniforms;
      u.uCenter.value.copy(hitLocal);
      u.uAmp.value = it > 0 ? Math.min(1, it * 14) * (1 - smooth(range(it, 0.50, 1.10))) : 0;
      u.uRadius.value = it > 0 ? 0.02 + easeOut(range(it, 0, 0.72)) * 0.19 : 0;
      u.uRings.value = 185;
      u.uSpot.value = 0.036;
      u.uSpotAmp.value = 1.05;
      u.uBlot.value = it > 0 ? 0.16 * smooth(range(it, 0.08, 0.35)) * (1 - smooth(range(it, 0.55, 1.10))) : 0;
      u.uTime.value = t * 1.4;

      const camPos = kf(
        t,
        [
          [0.0, [-0.22, 1.44, 2.88]],
          [1.64, [-0.22, 1.38, 2.72]],
          [3.10, [-0.24, 1.34, 2.64]],
          [4.85, [-0.12, 1.30, 1.94]],
          [6.68, [0.16, 1.40, 2.28]],
        ],
        easeInOut
      );
      const lookPos = kf(
        t,
        [
          [0.0, [-0.04, 1.24, 0.06]],
          [1.64, [-0.08, 1.22, 0.10]],
          [3.10, [-0.08, 1.20, 0.12]],
          [4.85, [0.06, 1.28, 0.14]],
          [6.68, [0.22, 1.30, 0.04]],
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
// SHOT 6 (20.92 - 24.94s): THIN POT — 3/4 TRUE PIERCE-THROUGH & POT KNOCKBACK!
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
  const TIN = 2.42;  // global t = 23.34s (right after 85ms vacuum beat!)
  const TOUT = 2.58; // global t = 23.50s (explosive exit tear -> arrow KEEPS FLYING!)

  return {
    scene,
    camera: c,
    update(t) {
      const itIn = t - TIN;
      const itOut = t - TOUT;

      const tipZ = kf(
        t,
        [
          [0.0, -2.40],
          [1.62, -1.70],
          [TIN, -pot.radius],
          [TOUT, pot.radius + 0.04],
          [3.12, 1.05],
          [4.02, 2.55],
        ],
        (u) => u
      );
      arw.visible = t >= 1.56;
      arw.position.set(0, basePotY + 0.005, tipZ);
      arw.rotation.set(0, 0, 0);
      tr.set(
        V(0, basePotY + 0.005, Math.max(-2.2, tipZ - 1.15)),
        V(0, basePotY + 0.005, tipZ - 0.78),
        0.0036,
        arw.visible ? 0.62 : 0
      );

      const kKnock = Math.max(0, itOut);
      const slideZ = itIn > 0
        ? Math.min(0.04, itIn * 0.22) + (kKnock > 0 ? kKnock * 0.58 : 0)
        : 0;
      const tipRotX = kKnock > 0 ? Math.min(1.45, kKnock * 1.45) : (itIn > 0 ? itIn * 0.35 : 0);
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
      u.uAmp.value = itIn > 0 ? Math.min(1, itIn * 14) * (1 - smooth(range(itIn, 0.48, 1.00))) : 0;
      u.uRadius.value = itIn > 0 ? 0.02 + easeOut(range(itIn, 0, 0.54)) * 0.105 : 0;
      u.uRings.value = 140;
      u.uSpot.value = 0.028;
      u.uSpotAmp.value = 1.0;
      u.uTime.value = t * 1.5;

      const k = easeInOut(range(t, 0, 4.02));
      const camPos = [
        lerp(-1.58, -1.96, k),
        lerp(1.46, 1.38, k),
        lerp(-1.12, 0.50, k),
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
// SHOT 7 (24.94 - 29.60s): LOW-ANGLE HERO DEBATE CTA ("KUAT atau PECAH?")
// =========================================================================================
function shot7({ makeStage }) {
  const scene = makeStage({ shadowSize: 4.5, sunDir: [-3.2, 6.2, 4.6] });

  const def = makeHuman('defender');
  def.root.position.set(0.38, 0, -0.02);
  def.root.rotation.y = -0.22;
  scene.add(def.root);

  const pan = castIronSkillet();
  pan.setCrack(1.0);
  scene.add(pan);

  const smoke = smokePuffs(8, 99);
  scene.add(smoke);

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
      const lift = easeBackOut(range(t, 0.08, 0.72));
      const breath = Math.sin(t * 2.8) * 0.015;
      const lookViewer = smooth(range(t, 0.70, 1.45));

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
        blink: naturalBlink(t, 0.85, 2.6),
        lookX: lerp(-0.25, 0.0, lookViewer),
      });
      def.root.updateMatrixWorld(true);

      pan.position.set(0.56, lerp(1.12, 1.24, lift) + breath, 0.24);
      pan.rotation.set(-0.08, -0.22 + Math.sin(t * 1.6) * 0.06, -0.10);
      pan.updateMatrixWorld(true);
      ikArm(def, 'l', pan.localToWorld(pan.grip.clone()), def.root.localToWorld(V(0.68, 1.02, 0.08)), V(0, 0, 1));
      ikArm(def, 'r', def.root.localToWorld(V(-0.20, 1.00, 0.05)), def.root.localToWorld(V(-0.56, 1.14, -0.12)), V(1, 0, 0));

      smoke.position.copy(pan.face.localToWorld(V(0, 0, 0))).add(V(0, 0.02, 0.03));
      smoke.update(t + 0.5, 0.85);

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
        blink: naturalBlink(t, 1.65, 2.9),
        lookX: lerp(0.28, 0.0, lookViewer),
      });
      ar.root.updateMatrixWorld(true);

      const arwLift = easeBackOut(range(t, 0.18, 0.88));
      const arwHandTarget = ar.root.localToWorld(V(0.18, lerp(1.14, 1.38, arwLift) + breath * 0.7, 0.28));
      ikArm(ar, 'l', arwHandTarget, ar.root.localToWorld(V(0.42, 1.08, 0.04)), V(0, 0, 1));
      ar.root.updateMatrixWorld(true);
      const handW = ar.j.lWr.getWorldPosition(V(0, 0, 0));
      const arwUpDir = V(0.16, 0.96, 0.14).normalize();
      heroArw.position.copy(handW).addScaledVector(arwUpDir, 0.44);
      orientGroup(heroArw, arwUpDir);

      // Synced strictly to spoken "kuat" (global 27.86 -> lt=2.92) & "pecah?" (global 28.86 -> lt=3.90)!
      const pK = easeBackOut(range(t, 2.92, 3.24));
      const pP = easeBackOut(range(t, 3.90, 4.22));
      pillKuat.visible = pK > 0.01;
      pillKuat.scale.setScalar(Math.max(0.001, pK) * (1 + 0.03 * Math.sin(t * 7)));
      pillPecah.visible = pP > 0.01;
      pillPecah.scale.setScalar(Math.max(0.001, pP) * (1 + 0.035 * Math.cos(t * 7)));

      const k = easeInOut(range(t, 0, 4.66));
      const s = shake(t, 0.30, 14);
      place(
        c,
        [lerp(-0.08, 0.03, k) + s[0], lerp(1.22, 1.30, k) + s[1], lerp(3.64, 3.22, k)],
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
  { start: 0.00, end: 2.72, build: shot1 },
  { start: 2.72, end: 5.38, build: shot2 },
  { start: 5.38, end: 7.72, build: shot3 },
  { start: 7.72, end: 14.24, build: shot4 },
  { start: 14.24, end: 20.92, build: shot5 },
  { start: 20.92, end: 24.94, build: shot6 },
  { start: 24.94, end: DURATION + 1, build: shot7 },
];
