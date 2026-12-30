import * as THREE from 'three';
import {
  BARRIER_FACE_X,
  MODERN_LANE_Z,
  CLASSIC_LANE_Z,
  CAR_HALF_LEN_MOD,
  CAR_HALF_LEN_OLD,
} from './models.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;
const easeOutCubic = (u) => 1 - Math.pow(1 - clamp(u), 3);
const easeInOutCubic = (u) => {
  const x = clamp(u);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / Math.max(1e-6, e1 - e0));
  return t * t * (3 - 2 * t);
};

// Build mathematically EQUAL-IMPULSE SVG paths (Integral F(t) dt identical!)
function setupEqualImpulseGraph() {
  const x0 = 120;
  const xEnd = 866;
  const yBase = 1060;
  const tMax = 140; // ms axis range
  const tx = (ms) => x0 + (ms / tMax) * (xEnd - x0);

  // Bell curve normalized so integral over [tStart, tEnd] = EXACT area unit!
  const sampleCurve = (tStart, tEnd, nPts = 64) => {
    const dur = tEnd - tStart;
    const pts = [];
    let area = 0;
    for (let i = 0; i <= nPts; i++) {
      const u = i / nPts;
      const ms = tStart + u * dur;
      const v = Math.pow(Math.sin(Math.PI * u), 1.6); // smooth physical crash pulse
      pts.push({ ms, v });
      if (i > 0) area += 0.5 * (pts[i - 1].v + v) * (dur / nPts);
    }
    return { pts, area };
  };

  // Rigid old car: 0 -> 25 ms | Modern crumple car: 0 -> 120 ms (4.8× duration!)
  const oldC = sampleCurve(0, 25, 48);
  const modC = sampleCurve(0, 120, 72);

  // Choose scale so old peak reaches ~y=706 (height = 354px), then mod peak = height * (oldArea/modArea)
  // EXACT equal pixel area under both curves!
  const peakOldPx = 354;
  const scaleOld = peakOldPx / Math.max(...oldC.pts.map((p) => p.v));
  const targetAreaPx = oldC.area * scaleOld;
  const scaleMod = targetAreaPx / modC.area;

  const toPaths = (curve, scale) => {
    const coords = curve.pts.map((p) => [tx(p.ms), yBase - p.v * scale]);
    const lineD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c[0].toFixed(1)} ${c[1].toFixed(1)}`).join(' ');
    const areaD = `${lineD} L ${coords[coords.length - 1][0].toFixed(1)} ${yBase} L ${coords[0][0].toFixed(1)} ${yBase} Z`;
    return { lineD, areaD, len: 0 };
  };

  const oldPath = toPaths(oldC, scaleOld);
  const modPath = toPaths(modC, scaleMod);

  const elOldLine = document.getElementById('old-line');
  const elOldArea = document.getElementById('old-area');
  const elModLine = document.getElementById('mod-line');
  const elModArea = document.getElementById('mod-area');

  elOldLine.setAttribute('d', oldPath.lineD);
  elOldArea.setAttribute('d', oldPath.areaD);
  elModLine.setAttribute('d', modPath.lineD);
  elModArea.setAttribute('d', modPath.areaD);

  oldPath.len = elOldLine.getTotalLength();
  modPath.len = elModLine.getTotalLength();
  elOldLine.style.strokeDasharray = String(oldPath.len);
  elModLine.style.strokeDasharray = String(modPath.len);

  return { elOldLine, elOldArea, elModLine, elModArea, oldLen: oldPath.len, modLen: modPath.len };
}

export function createShotController({ scene, camera, modernCar, classicCar, sparks, streaks, bollardGroup, cfg, wordsRef }) {
  const dom = {
    whip: document.getElementById('whip-overlay'),
    flash: document.getElementById('impact-flash'),
    redRipple: document.getElementById('red-ripple-overlay'),
    hudChip: document.getElementById('hud-chip'),
    hudChipText: document.getElementById('hud-chip-text'),
    timerCard: document.getElementById('timer-card'),
    tcLabel: document.getElementById('tc-label'),
    tcVal: document.getElementById('tc-val'),
    tcMult: document.getElementById('tc-mult'),
    tcBar: document.getElementById('tc-bar'),
    steelLegend: document.getElementById('steel-legend'),
    pillCrumple: document.getElementById('pill-crumple'),
    pillBoron: document.getElementById('pill-boron'),
    shockBadge: document.getElementById('shock-badge'),
    graphLayer: document.getElementById('graph-layer'),
    oldPeakTag: document.getElementById('old-peak-tag'),
    modPeakTag: document.getElementById('mod-peak-tag'),
    loopCta: document.getElementById('loop-cta-card'),
    caption: document.getElementById('caption'),
  };

  const graph = setupEqualImpulseGraph();
  const whipCuts = cfg.whipCuts || [];

  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  let lastCapId = -1;

  function renderCaption(t) {
    // Hard seam clean guard: zero caption after 27.36s so Frame 0 never flickers
    if (t >= 27.36) {
      dom.caption.style.opacity = '0';
      return '';
    }
    const cap = wordsRef.captions.find((c) => t >= c.start && t <= c.end);
    if (!cap) {
      dom.caption.style.opacity = '0';
      return '';
    }
    if (cap.id !== lastCapId) {
      dom.caption.innerHTML = cap.tokens
        .map((tk) => `<span class="tk-${tk.color}">${tk.text}</span>`)
        .join(' ');
      lastCapId = cap.id;
    }
    const age = t - cap.start;
    const rem = cap.end - t;
    // Spring pop entry (0.86 -> 1.05 -> 1.0 in ~0.11s)
    let sc = 1.0;
    if (age < 0.06) sc = lerp(0.86, 1.05, easeOutCubic(age / 0.06));
    else if (age < 0.13) sc = lerp(1.05, 1.0, (age - 0.06) / 0.07);
    const fadeOut = rem < 0.06 ? clamp(rem / 0.06) : 1.0;
    dom.caption.style.opacity = String(fadeOut);
    dom.caption.style.transform = `scale(${sc.toFixed(3)})`;
    return cap.tokens.map((k) => k.text).join(' ');
  }

  function setChip(op, text, tone = '') {
    dom.hudChip.style.opacity = String(clamp(op));
    dom.hudChipText.textContent = text;
    dom.hudChip.className = `status-chip ${tone}`;
  }

  function resetOverlays() {
    dom.whip.style.opacity = '0';
    dom.flash.style.opacity = '0';
    dom.redRipple.style.opacity = '0';
    dom.hudChip.style.opacity = '0';
    dom.timerCard.style.opacity = '0';
    dom.tcMult.style.opacity = '0';
    dom.steelLegend.style.opacity = '0';
    dom.pillCrumple.style.opacity = '0';
    dom.pillBoron.style.opacity = '0';
    dom.shockBadge.style.opacity = '0';
    dom.graphLayer.style.opacity = '0';
    dom.loopCta.style.opacity = '0';
    bollardGroup.visible = false;
  }

  function renderAt(rawT) {
    const t = clamp(rawT, 0, cfg.video.duration);
    resetOverlays();

    // Base car visibility & positions
    modernCar.group.visible = true;
    classicCar.group.visible = true;
    modernCar.group.position.set(0, 0, MODERN_LANE_Z);
    classicCar.group.position.set(0, 0, CLASSIC_LANE_Z);
    modernCar.group.rotation.set(0, 0, 0);
    classicCar.group.rotation.set(0, 0, 0);

    let modState = { crumple: 0, xray: 0, wheelAngle: 0, airbagAmt: 0, dummyLean: 0 };
    let oldState = { xray: 0, wheelAngle: 0, shockProg: -1, dummyLean: 0, chestAlert: 0 };
    let sparkDt = -1;
    let sparkOrigin = [BARRIER_FACE_X - 0.1, 0.72, MODERN_LANE_Z];
    let sparkGrav = 1.0;
    let streakAmt = 0;
    let shotName = 'unknown';

    // Exact kinetic pose used for BOTH Frame 0 AND seamless Frame N-1 match-cut!
    const setHookSplitPose = (u) => {
      // u=0.0 is Frame 0 (cars 2.1m away from barrier, already sprinting at 60 km/h!)
      const modTouchX = BARRIER_FACE_X - CAR_HALF_LEN_MOD; // 2.82
      const oldTouchX = BARRIER_FACE_X - CAR_HALF_LEN_OLD; // 2.72
      const approachT = clamp(u / 0.56);
      const afterT = Math.max(0, u - 0.56);
      const modX = lerp(modTouchX - 2.35, modTouchX, approachT) + Math.min(0.06, afterT * 0.05);
      const oldX = u < 0.56
        ? lerp(oldTouchX - 2.35, oldTouchX, approachT)
        : oldTouchX - Math.sin(clamp(afterT / 0.9, 0, 1) * Math.PI * 0.7) * 0.92;
      modernCar.group.position.x = modX;
      classicCar.group.position.x = oldX;
      // Pitch kick on rigid rebound
      classicCar.group.rotation.z = u >= 0.56 ? Math.sin(clamp(afterT / 0.45, 0, 1) * Math.PI) * 0.055 : 0;

      const crumple = u >= 0.56 ? easeOutCubic(afterT / 0.65) * 0.88 : 0;
      modState = {
        crumple,
        xray: smoothstep(0.56, 1.05, u) * 0.35,
        wheelAngle: modX * 2.9,
        airbagAmt: u >= 0.56 ? easeOutCubic(afterT / 0.25) : 0,
        dummyLean: u >= 0.56 ? easeOutCubic(afterT / 0.30) * 0.6 : 0,
      };
      oldState = {
        xray: 0,
        wheelAngle: oldX * 2.9,
        shockProg: u >= 0.56 ? clamp(afterT / 0.5) : -1,
        dummyLean: u >= 0.56 ? easeOutCubic(afterT / 0.16) * 0.95 : 0,
        chestAlert: u >= 0.56 ? 1.0 : 0.0,
      };

      // Elevated 3/4 Split-Lane Camera: BOTH modern (front) & classic (back) + yellow barrier clearly visible!
      const shake = u >= 0.56 && u < 0.92 ? Math.sin(u * 95) * 0.09 * (1 - (u - 0.56) / 0.36) : 0;
      camPos.set(lerp(0.65, 2.35, easeInOutCubic(u / 1.97)) + shake, lerp(4.85, 3.6, u / 1.97) + shake * 0.4, lerp(12.8, 9.8, u / 1.97));
      camLook.set(lerp(1.75, 2.95, u / 1.97), 0.72, -0.05);
      camera.fov = lerp(55, 50, u / 1.97);

      streakAmt = u < 0.56 ? 0.95 : Math.max(0, 1 - afterT / 0.25) * 0.6;
      if (u >= 0.56) {
        sparkDt = afterT;
        sparkOrigin = [BARRIER_FACE_X - 0.08, 0.70, MODERN_LANE_Z];
        dom.flash.style.opacity = String(Math.max(0, 1 - afterT / 0.16) * 0.62);
      }
      setChip(1.0, 'UJI TABRAK · 60 KM/JAM', '');
    };

    // ==================== SHOTS ====================
    if (t < 1.97) {
      shotName = 's01a_hook_split';
      setHookSplitPose(t);
    } else if (t < 4.35) {
      // S1b: Front-3/4 Modern Crumpled Nose (LEFT of barrier wall — unobstructed clear view!)
      shotName = 's01b_myth_modern';
      const u = (t - 1.97) / (4.35 - 1.97);
      classicCar.group.visible = false;
      modernCar.group.position.x = BARRIER_FACE_X - CAR_HALF_LEN_MOD + 0.02;
      modState = {
        crumple: lerp(0.55, 0.78, easeOutCubic(u)),
        xray: smoothstep(0.45, 0.95, u) * 0.25,
        wheelAngle: 8.5,
        airbagAmt: 0.9,
        dummyLean: 0.45,
      };
      camPos.set(lerp(1.9, 2.8, u), lerp(2.05, 1.65, u), lerp(8.3, 6.8, u));
      camLook.set(3.25, 0.78, MODERN_LANE_Z);
      camera.fov = 52;
      setChip(smoothstep(1.97, 2.25, t), 'MITOS: "KALENG KERUPUK"?', 'red');
    } else if (t < 6.62) {
      // S1c: ECU Low-Speed Fender-Bender Bump ("karena tabrakan ringan langsung penyok")
      shotName = 's01c_bumper_bump';
      const u = (t - 4.35) / (6.62 - 4.35);
      classicCar.group.visible = false;
      bollardGroup.visible = true;
      const bollardFrontX = 3.88; // left face of bollard
      bollardGroup.position.set(bollardFrontX + 0.275, 0, MODERN_LANE_Z);
      const touchT = 0.72; // relative seconds => 5.07s
      const dt = t - 4.35;
      const cAmt = dt >= touchT ? Math.sin(clamp((dt - touchT) / 1.5, 0, 1) * Math.PI * 0.5) * 0.36 : 0;
      const touchCarX = bollardFrontX - CAR_HALF_LEN_MOD; // 1.70: bumper kisses bollard face!
      // Exact zero-interpenetration constraint: bumper tip ALWAYS equals bollardFrontX during crumple!
      const carX = dt < touchT
        ? lerp(0.45, touchCarX, dt / touchT)
        : touchCarX + cAmt * 0.68;
      modernCar.group.position.x = carX;
      modState = { crumple: cAmt, xray: 0.0, wheelAngle: carX * 3.0, airbagAmt: 0, dummyLean: cAmt * 0.35 };
      const shake = dt >= touchT && dt < touchT + 0.25 ? Math.sin(dt * 85) * 0.04 : 0;
      camPos.set(lerp(1.9, 2.55, u) + shake, lerp(1.55, 1.32, u), lerp(7.2, 6.2, u));
      camLook.set(2.95, 0.72, MODERN_LANE_Z);
      camera.fov = 52;
      setChip(1.0, 'ENERGI BENTURAN DISERAP', 'gold');
    } else if (t < 9.93) {
      // S2: Side-3/4 Rigid Classic Car Rebound ("Padahal bodi kaku mobil tua justru berbahaya")
      shotName = 's02_old_rigid';
      const u = (t - 6.62) / (9.93 - 6.62);
      const hitT = cfg.impacts.oldCarImpact; // 7.45s
      const oldTouchX = BARRIER_FACE_X - CAR_HALF_LEN_OLD;
      modernCar.group.visible = false;
      const dt = t - 6.62;
      const hitRel = hitT - 6.62;
      let oldX;
      let pitch = 0;
      if (t < hitT) {
        oldX = lerp(oldTouchX - 2.6, oldTouchX, dt / hitRel);
      } else {
        const after = t - hitT;
        // Sharp rigid elastic rebound away from wall!
        oldX = oldTouchX - easeOutCubic(Math.min(1, after / 1.15)) * 1.45;
        pitch = Math.sin(Math.min(1, after / 0.55) * Math.PI) * 0.085;
      }
      classicCar.group.position.x = oldX;
      classicCar.group.rotation.z = pitch;
      oldState = {
        xray: 0.14,
        wheelAngle: oldX * 2.8,
        shockProg: t >= hitT ? clamp((t - hitT) / 0.65) : -1,
        dummyLean: t >= hitT ? easeOutCubic(clamp((t - hitT) / 0.18)) * 0.92 : 0,
        chestAlert: t >= hitT ? 1.0 : 0.0,
      };
      const shake = t >= hitT && t < hitT + 0.35 ? Math.sin(t * 95) * 0.08 * (1 - (t - hitT) / 0.35) : 0;
      camPos.set(lerp(1.5, 2.1, u) + shake, lerp(2.25, 1.85, u), lerp(6.8, 5.6, u));
      camLook.set(lerp(2.7, 2.0, u), 0.78, CLASSIC_LANE_Z);
      camera.fov = 54;
      streakAmt = t < hitT ? 0.75 : 0;
      if (t >= hitT) {
        sparkDt = t - hitT;
        sparkOrigin = [BARRIER_FACE_X - 0.08, 0.58, CLASSIC_LANE_Z];
        dom.flash.style.opacity = String(Math.max(0, 1 - (t - hitT) / 0.14) * 0.60);
      }
      setChip(1.0, 'BODI KAKU · MEMANTUL KERAS', 'red');
    } else if (t < 13.50) {
      // S3: Interior X-Ray Shockwave -> Mechanical Dummy Chest ("guncangan benturannya langsung menghantam dada penumpang")
      shotName = 's03_xray_dummy';
      const u = (t - 9.93) / (13.50 - 9.93);
      modernCar.group.visible = false;
      const oldTouchX = BARRIER_FACE_X - CAR_HALF_LEN_OLD;
      classicCar.group.position.x = oldTouchX - easeOutCubic(clamp(u / 0.4)) * 0.18;
      const shockCycle = ((t - 10.10) / 1.35) % 1;
      const hitPulse = smoothstep(11.45, 11.75, t) * (1 - smoothstep(12.25, 12.95, t));
      oldState = {
        xray: 0.96,
        wheelAngle: 0,
        shockProg: t >= 10.10 ? shockCycle : -1,
        dummyLean: lerp(0.15, 1.0, easeOutCubic(clamp((t - 11.35) / 0.35))) * (1 - 0.25 * clamp((t - 12.4) / 1.0)),
        chestAlert: clamp(0.4 + hitPulse * 0.8),
      };
      camPos.set(lerp(2.75, 2.55, easeInOutCubic(u)), lerp(1.75, 1.48, u), lerp(4.0, 2.95, u));
      camLook.set(lerp(3.05, 2.48, u), 0.92, CLASSIC_LANE_Z + 0.15);
      camera.fov = 52;
      dom.shockBadge.style.opacity = '1';
      dom.redRipple.style.opacity = String(clamp(hitPulse * 0.72));
      // Diegetic timer card showing rigid 25 ms spike!
      dom.timerCard.style.opacity = '1';
      dom.timerCard.className = 'red';
      dom.tcLabel.textContent = 'MOBIL TUA · WAKTU HENTI';
      dom.tcVal.textContent = String(Math.round(lerp(0, 25, easeOutCubic(clamp((t - 10.2) / 1.1)))));
      dom.tcBar.style.width = `${clamp((t - 10.2) / 1.1) * 21}%`;
    } else if (t < 16.18) {
      // S4a: Elevated 3/4 Diegetic 2-Steel Cutaway ("Makanya moncong mobil modern sengaja dirancang")
      shotName = 's04a_cutaway_2mat';
      const u = (t - 13.50) / (16.18 - 13.50);
      classicCar.group.visible = false;
      modernCar.group.position.x = lerp(-0.8, 0.4, u);
      modState = {
        crumple: 0,
        xray: smoothstep(0.0, 0.35, u) * 0.95,
        wheelAngle: modernCar.group.position.x * 2.5,
        airbagAmt: 0,
        dummyLean: 0,
      };
      camPos.set(lerp(-0.3, 1.2, u), lerp(3.4, 2.45, u), lerp(9.4, 7.6, u));
      camLook.set(lerp(-0.3, 0.95, u), 0.78, MODERN_LANE_Z);
      camera.fov = 52;
      dom.steelLegend.style.opacity = '1';
      dom.pillCrumple.style.opacity = String(smoothstep(13.65, 14.05, t));
      dom.pillBoron.style.opacity = String(smoothstep(14.35, 14.75, t));
    } else if (t < 17.53) {
      // S4b: Phase 1 Hero Impact — Low Follow-Cam Sprint to Barrier ("melipat terukur saat menabrak")
      shotName = 's04b_approach';
      const u = (t - 16.18) / (17.53 - 16.18);
      classicCar.group.visible = false;
      const modTouchX = BARRIER_FACE_X - CAR_HALF_LEN_MOD;
      const carX = lerp(modTouchX - 4.1, modTouchX - 0.16, easeInOutCubic(u));
      modernCar.group.position.x = carX;
      modState = { crumple: 0, xray: 0.94, wheelAngle: carX * 3.1, airbagAmt: 0, dummyLean: 0 };
      camPos.set(carX + 1.4, 1.75, MODERN_LANE_Z + 5.8);
      camLook.set(carX + 1.75, 0.72, MODERN_LANE_Z);
      camera.fov = lerp(52, 56, u);
      streakAmt = 1.0;
      dom.steelLegend.style.opacity = '1';
      dom.pillCrumple.style.opacity = '1';
      dom.pillBoron.style.opacity = '1';
    } else if (t < 20.32) {
      // S5: HERO IMPACT (3 FASE: VACUUM 100ms -> HITSTOP 90ms -> ULTRA-SLOW-MO ACCORDION FOLD!)
      shotName = 's05_hero_crumple';
      classicCar.group.visible = false;
      const modTouchX = BARRIER_FACE_X - CAR_HALF_LEN_MOD;
      const vacEnd = cfg.impacts.heroImpact;     // 17.63s
      const hitEnd = cfg.impacts.heroHitstopEnd; // 17.72s

      let crumple = 0;
      let carX = modTouchX - 0.16;
      let airbag = 0;
      let dummyLean = 0;
      let msVal = 0;
      let shake = 0;

      if (t < vacEnd) {
        // Pre-impact vacuum 100ms (17.53 -> 17.63): tension freezes millimeters away!
        const vu = (t - 17.53) / 0.10;
        carX = lerp(modTouchX - 0.16, modTouchX - 0.01, vu);
      } else if (t < hitEnd) {
        // Hitstop 90ms micro-freeze right on first steel kiss!
        carX = modTouchX;
        crumple = 0.08;
        dom.flash.style.opacity = '0.76';
        sparkDt = 0.06;
        sparkGrav = 0.15;
        shake = Math.sin(t * 140) * 0.05;
      } else {
        // Kinetic Follow-Through Ultra-Slow-Mo (17.72 -> 20.32): accordion folds zig-zag to 1.0!
        const su = (t - hitEnd) / (20.32 - hitEnd);
        crumple = easeOutCubic(su * 1.15);
        carX = modTouchX + crumple * 0.04;
        airbag = easeOutCubic(clamp((su - 0.08) / 0.45));
        dummyLean = Math.sin(clamp(su * 1.1, 0, 1) * Math.PI * 0.72) * 0.42;
        msVal = Math.round(lerp(8, 120, easeOutCubic(su)));
        sparkDt = (t - hitEnd) * 0.55;
        sparkGrav = 0.25;
        dom.flash.style.opacity = String(Math.max(0, 1 - (t - hitEnd) / 0.22) * 0.52);
        shake = Math.max(0, 1 - su * 2.2) * Math.sin(t * 90) * 0.045;
      }

      modernCar.group.position.x = carX;
      modState = { crumple, xray: 0.96, wheelAngle: carX * 3.1, airbagAmt: airbag, dummyLean };
      sparkOrigin = [BARRIER_FACE_X - 0.06, 0.66, MODERN_LANE_Z];

      const zu = clamp((t - 17.53) / (20.32 - 17.53));
      camPos.set(lerp(3.65, 3.25, zu) + shake, lerp(1.68, 1.72, zu) + shake * 0.4, lerp(MODERN_LANE_Z + 5.2, MODERN_LANE_Z + 4.4, zu));
      camLook.set(lerp(3.95, 3.75, zu), 0.74, MODERN_LANE_Z);
      camera.fov = 50;

      dom.steelLegend.style.opacity = '1';
      dom.pillCrumple.style.opacity = '1';
      dom.pillBoron.style.opacity = '1';

      dom.timerCard.style.opacity = '1';
      dom.timerCard.className = 'cyan';
      dom.tcLabel.textContent = 'CRUMPLE ZONE · WAKTU HENTI';
      dom.tcVal.textContent = String(msVal);
      dom.tcBar.style.width = `${(msVal / 120) * 100}%`;
      if (msVal >= 95) {
        dom.tcMult.textContent = '4,8× LAMA';
        dom.tcMult.style.opacity = '1';
      }
    } else if (t < 21.85) {
      // S6a: Low Orbit Intact Cyan Boron Safety Cell ("sementara kabin kamu dilindungi sangkar baja boron")
      shotName = 's06a_boron_orbit';
      const u = (t - 20.32) / (21.85 - 20.32);
      classicCar.group.visible = false;
      modernCar.group.position.x = BARRIER_FACE_X - CAR_HALF_LEN_MOD + 0.04;
      modState = { crumple: 0.98, xray: 0.95, wheelAngle: 0, airbagAmt: 0.95, dummyLean: 0.14 };
      const ang = lerp(0.55, -0.35, easeInOutCubic(u));
      const rad = 5.4;
      camPos.set(2.75 + Math.sin(ang) * rad, lerp(1.65, 1.95, u), MODERN_LANE_Z + Math.cos(ang) * rad);
      camLook.set(2.70, 0.90, MODERN_LANE_Z);
      camera.fov = 52;
      setChip(1.0, 'SANGKAR BAJA BORON · 0% PENYOK', 'cyan');
    } else if (t < 24.38) {
      // S6b: Editorial Vector /graph Equal-Impulse Insert ("super keras yang tetap utuh kokoh")
      shotName = 's06b_impulse_graph';
      modernCar.group.visible = false;
      classicCar.group.visible = false;
      dom.graphLayer.style.opacity = String(smoothstep(21.85, 22.05, t));

      const pOld = easeOutCubic(clamp((t - 22.00) / 0.55));
      const pMod = easeOutCubic(clamp((t - 22.65) / 0.85));
      graph.elOldLine.style.strokeDashoffset = String(graph.oldLen * (1 - pOld));
      graph.elOldArea.style.opacity = String(pOld * 0.95);
      dom.oldPeakTag.style.opacity = String(smoothstep(22.35, 22.60, t));

      graph.elModLine.style.strokeDashoffset = String(graph.modLen * (1 - pMod));
      graph.elModArea.style.opacity = String(pMod * 0.95);
      dom.modPeakTag.style.opacity = String(smoothstep(23.15, 23.45, t));
    } else {
      // S7: Hero Cabin vs Crumple Reveal + Visual CTA Card + Kinetic Whip-Swipe Infinite Loop!
      shotName = 's07_loop_reveal';
      const whipStart = cfg.impacts.loopWhipStart; // 26.92s
      if (t < whipStart) {
        const u = (t - 24.38) / (whipStart - 24.38);
        classicCar.group.visible = false;
        modernCar.group.position.x = BARRIER_FACE_X - CAR_HALF_LEN_MOD + 0.04;
        modState = { crumple: 0.98, xray: lerp(0.92, 0.30, u), wheelAngle: 0, airbagAmt: 0.85, dummyLean: 0.1 };
        camPos.set(lerp(1.95, 1.35, easeInOutCubic(u)), lerp(1.95, 3.25, u), lerp(6.8, 9.8, u));
        camLook.set(lerp(2.85, 2.50, u), 0.82, MODERN_LANE_Z);
        camera.fov = 52;
      } else {
        // Kinetic Whip-Swipe Match-Cut straight back into Frame 0 split-crash runway (v != 0!)
        const wu = (t - whipStart) / (cfg.video.duration - whipStart);
        const e = easeInOutCubic(wu);
        setHookSplitPose(lerp(-0.28, -0.033, e)); // lands at t = -1/30s (EXACTLY 1 frame before Frame 0, moving forward!)
        dom.whip.style.opacity = String(Math.sin(wu * Math.PI) * 0.55);
      }

      // Visual CTA Card fades IN cleanly at 24.48s and COMPLETELY OUT by 27.36s (>= 0.24s before seam!)
      const ctaIn = smoothstep(cfg.loop.ctaShowStart, cfg.loop.ctaShowStart + 0.28, t);
      const ctaOut = 1 - smoothstep(cfg.loop.ctaFadeOutStart, cfg.loop.ctaFadeOutEnd, t);
      dom.loopCta.style.opacity = String(ctaIn * ctaOut);
      dom.loopCta.style.transform = `translateY(${lerp(18, 0, ctaIn).toFixed(1)}px)`;
    }

    // Brief whip flash on hard transitions (zero dip-to-black!)
    for (const wc of whipCuts) {
      const d = Math.abs(t - wc);
      if (d < 0.09) {
        const w = (1 - d / 0.09) * 0.42;
        dom.whip.style.opacity = String(Math.max(parseFloat(dom.whip.style.opacity) || 0, w));
      }
    }

    modernCar.setState(modState);
    classicCar.setState(oldState);
    sparks.update(sparkDt, sparkOrigin[0], sparkOrigin[1], sparkOrigin[2], sparkGrav);
    streaks.update(t, streakAmt);

    camera.position.copy(camPos);
    camera.lookAt(camLook);
    camera.updateProjectionMatrix();

    const caption = renderCaption(t);
    return { t, shot: shotName, caption };
  }

  return { renderAt };
}
