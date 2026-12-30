// Deterministic 14-beat choreography (Final v3 — True Infinite Loop: Diegetic Cycle -> Frame 0).
// Exact contact math, CoM physics, 3D ribbon fracture web, quartz micro-chips & zero-cut loop seam!
import * as THREE from 'three';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const outCubic = (x) => 1 - Math.pow(1 - clamp(x), 3);
export const inCubic = (x) => {
  const t = clamp(x);
  return t * t * t;
};
export const inOutCubic = (x) => {
  const t = clamp(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};

const _v = new THREE.Vector3();
const _target = new THREE.Vector3();

function alignCornerTo(phoneRig, targetWorld) {
  phoneRig.pivot.updateMatrixWorld(true);
  _v.copy(phoneRig.cornerLocal);
  phoneRig.root.localToWorld(_v);
  phoneRig.pivot.position.x += targetWorld.x - _v.x;
  phoneRig.pivot.position.y += targetWorld.y - _v.y;
  phoneRig.pivot.position.z += targetWorld.z - _v.z;
  phoneRig.pivot.updateMatrixWorld(true);
}

function shakeOffset(t, tHit, amp = 0.22, dur = 0.28) {
  const dt = t - tHit;
  if (dt < 0 || dt > dur) return [0, 0];
  const env = Math.exp(-dt * 14) * amp;
  return [Math.sin(dt * 95) * env, Math.cos(dt * 117) * env * 0.75];
}

// Kinetic whip wash at shot cuts (<= 0.14s total, NEVER dip-to-black!)
const WHIP_CUTS = [0.86, 2.18, 5.04, 7.28, 8.86, 10.72, 12.08, 14.28, 20.62, 23.72, 25.58];
export function getWhipAmount(t) {
  let m = 0;
  for (const c of WHIP_CUTS) {
    const d = Math.abs(t - c);
    if (d < 0.068) m = Math.max(m, 1 - d / 0.068);
  }
  return m * m;
}

export function getImpactFlash(t) {
  const hits = [
    { t: 0.36, a: 0.42, d: 0.14 },
    { t: 1.55, a: 0.62, d: 0.16 },
    { t: 3.94, a: 0.30, d: 0.12 },
    { t: 6.12, a: 0.44, d: 0.14 },
    { t: 16.64, a: 0.86, d: 0.24 },
  ];
  let m = 0;
  for (const h of hits) {
    const dt = t - h.t;
    if (dt >= 0 && dt < h.d) {
      m = Math.max(m, h.a * Math.pow(1 - dt / h.d, 1.8));
    }
  }
  return m;
}

// Shared cyclic hammer descent helper so Frame 806 (26.8667s) flows CONTINUOUSLY into Frame 0 (0.0000s)!
function evalCyclicHammer(sDescent, glassTopY = 0.51) {
  const p = Math.pow(clamp(sDescent, 0, 1), 1.65);
  return {
    hAngle: lerp(0.86, 0.0, p),
    hy: lerp(4.65, glassTopY + 0.89, p),
  };
}

export function evaluateScene(t, state) {
  const {
    scene,
    camera,
    lights,
    phoneHero,
    phoneArmor,
    phoneNaked,
    ceramicWorld,
    testBench,
    hammer,
    kneeProp,
    crossRig,
    shardsHook,
    shardsCascade,
    impactRing,
    studioFloor,
    bgColor,
    fog,
  } = state;

  // Deterministic reset every frame
  phoneHero.pivot.visible = false;
  phoneHero.setExplode(0);
  phoneHero.pivot.scale.setScalar(1);
  if (phoneHero.crack) {
    phoneHero.crack.setProgress(0);
    phoneHero.crack.star.material.opacity = 0;
    phoneHero.crack.halo.material.opacity = 0;
  }
  phoneArmor.pivot.visible = false;
  phoneArmor.pivot.scale.setScalar(1);
  phoneNaked.pivot.visible = false;
  phoneNaked.pivot.scale.setScalar(1);
  if (phoneNaked.crack) {
    phoneNaked.crack.setProgress(0.45, 0.9);
    phoneNaked.crack.halo.material.opacity = 0;
  }
  ceramicWorld.group.visible = false;
  ceramicWorld.heroTile.visible = true;
  testBench.visible = false;
  hammer.visible = false;
  kneeProp.visible = false;
  crossRig.group.visible = false;
  crossRig.laserBar.visible = false;
  crossRig.indenter.visible = false;
  crossRig.sand.visible = false;
  crossRig.arrowGroup.visible = true;
  crossRig.burstArrows.forEach((a) => (a.visible = false));
  crossRig.slabCrackGeo.setDrawRange(0, 0);
  crossRig.slabCrackDarkGeo.setDrawRange(0, 0);
  crossRig.skinChips.forEach((c) => (c.mesh.visible = false));
  crossRig.skinMat.opacity = 0.78;
  crossRig.coreMat.opacity = 0.68;
  crossRig.topSkin.scale.set(1, 1, 1);
  crossRig.topSkin.position.y = crossRig.H * 0.40;
  crossRig.botSkin.position.y = -crossRig.H * 0.40;
  crossRig.coreDots.forEach((d) => d.m.position.copy(d.p0));
  shardsHook.group.visible = false;
  shardsCascade.group.visible = false;
  impactRing.visible = false;
  impactRing.rotation.x = -Math.PI / 2;
  studioFloor.visible = false;

  camera.clearViewOffset();
  camera.fov = 34;

  let shotId = '01_hammer_hook';
  const tileCorner = new THREE.Vector3(0, ceramicWorld.tileTopY, 0);
  const DURATION = 26.9;

  const setWarmRoom = () => {
    bgColor.set('#dfd6c7');
    scene.background = bgColor;
    fog.color.set('#dfd6c7');
    fog.near = 26;
    fog.far = 76;
    scene.environmentIntensity = 0.86;
    lights.hemi.color.set(0xfff7ea);
    lights.hemi.groundColor.set(0xa79986);
    lights.hemi.intensity = 1.06;
    lights.key.color.set(0xfff2dc);
    lights.key.intensity = 2.4;
    lights.key.position.set(10, 18, 12);
    lights.rim.color.set(0x9fcfff);
    lights.rim.intensity = 1.1;
    lights.rim.position.set(-9, 7, -8);
  };

  const setStudio = (brightness = 1.0) => {
    bgColor.set(brightness > 1.05 ? '#263140' : '#1f2835');
    scene.background = bgColor;
    fog.color.set(bgColor);
    fog.near = 28;
    fog.far = 84;
    scene.environmentIntensity = 0.92;
    lights.hemi.color.set(0xdde8f8);
    lights.hemi.groundColor.set(0x414d5e);
    lights.hemi.intensity = 0.95 * brightness;
    lights.key.color.set(0xfff8ee);
    lights.key.intensity = 2.6 * brightness;
    lights.key.position.set(-8, 15, 11);
    lights.rim.color.set(0x7cc8ff);
    lights.rim.intensity = 1.55;
    lights.rim.position.set(10, 6, -9);
    studioFloor.visible = true;
  };

  const ui = {
    shotId,
    breakdownAlpha: 0,
    breakdownLeadT: 0,
    sliceAlpha: 0,
    sliceBadgeTop: 0,
    sliceBadgeMid: 0,
    sliceCaliper: 0,
    sliceCornerAlert: 0,
    graphAlpha: 0,
    graphLocalT: 0,
    ctaAlpha: 0,
    ctaActiveSide: 0,
    loopCtaCardAlpha: 0,
    kneeChip: 0,
    microNote: 0,
  };

  // =========================================================================
  // SHOT 1 (0.00 - 0.86s): "Tahan palu," — Frame 0 MID-SWING!
  // Pre-impact vacuum (0.27-0.36) -> HITSTOP hammer bounce at 0.36s!
  // =========================================================================
  if (t < 0.86) {
    shotId = '01_hammer_hook';
    setStudio(1.08);
    studioFloor.visible = false;
    testBench.visible = true;
    phoneHero.pivot.visible = true;
    hammer.visible = true;

    phoneHero.pivot.position.set(0, 0.24, 0);
    phoneHero.pivot.rotation.set(0, -0.18, 0);

    const glassTopY = 0.51;
    const hitT = 0.36;
    const holdEnd = 0.43;
    let hAngle = 0;
    let hy = glassTopY + 0.89;

    if (t < hitT) {
      // Exact continuation of Shot 11 cyclic hammer plunge (t=26.32..26.90 -> 0.00..0.36)!
      const s = (0.58 + t) / 0.94;
      ({ hAngle, hy } = evalCyclicHammer(s, glassTopY));
    } else if (t <= holdEnd) {
      hAngle = 0.0;
      hy = glassTopY + 0.89;
    } else {
      const rb = outCubic((t - holdEnd) / 0.43);
      hAngle = lerp(0.0, 0.72, rb);
      hy = glassTopY + 0.89 + 2.8 * Math.sin(rb * Math.PI * 0.65);
    }
    hammer.position.set(-0.2 + hAngle * 0.4, hy, 0);
    hammer.rotation.set(0, 0, hAngle);

    if (t >= hitT) {
      const rp = clamp((t - hitT) / 0.46);
      impactRing.visible = true;
      impactRing.position.set(0, glassTopY + 0.02, 0);
      impactRing.scale.setScalar(0.45 + rp * 5.4);
      impactRing.material.color.set(0xffd147);
      impactRing.material.opacity = (1 - rp) * 0.90;
    }

    const [sx, sy] = shakeOffset(t, hitT, 0.24, 0.24);
    const sCam = (0.58 + t) / 1.44; // matches Shot 11 seamlessly!
    camera.fov = 34;
    camera.position.set(lerp(6.8, 4.9, sCam) + sx, lerp(7.8, 5.5, sCam) + sy, lerp(14.0, 10.2, sCam));
    camera.lookAt(0, 0.88, 0);
  }

  // =========================================================================
  // SHOT 2 (0.86 - 2.18s): "pecah setinggi lutut." — ECU Corner Drop Crack!
  // Hitstop kiss at 1.58s right on "lutut"!
  // =========================================================================
  else if (t < 2.18) {
    shotId = '02_corner_hook';
    setWarmRoom();
    ceramicWorld.group.visible = true;
    phoneHero.pivot.visible = true;

    const hitT = 1.55;
    const holdEnd = 1.63;
    const uFall = clamp((t - 0.86) / (hitT - 0.86));
    const dropGap = 4.2 * Math.pow(1 - uFall, 1.55);
    const recoilT = Math.max(0, t - holdEnd);

    const rotX = lerp(0.84, 1.04, smooth(0.86, hitT, t)) - recoilT * 0.62;
    const rotY = lerp(-0.50, -0.34, smooth(0.86, hitT, t)) + recoilT * 0.44;
    const rotZ = lerp(-0.20, -0.36, smooth(0.86, hitT, t)) + recoilT * 0.68;
    phoneHero.pivot.rotation.set(rotX, rotY, rotZ);

    if (t < hitT) {
      _target.set(0, tileCorner.y + dropGap, 0);
      alignCornerTo(phoneHero, _target);
    } else if (t <= holdEnd) {
      alignCornerTo(phoneHero, tileCorner);
    } else {
      _target.set(recoilT * 1.4, tileCorner.y + recoilT * 5.2 - 0.5 * 6.5 * recoilT * recoilT, recoilT * 0.7);
      alignCornerTo(phoneHero, _target);
    }

    if (t >= hitT && phoneHero.crack) {
      const cp = smooth(hitT, 2.16, t) * 0.52;
      phoneHero.crack.setProgress(0.08 + cp, 1.0);
      phoneHero.crack.star.material.opacity = clamp(1 - (t - hitT) / 0.25);
      phoneHero.crack.star.scale.setScalar(1 + (t - hitT) * 9);

      impactRing.visible = true;
      impactRing.position.set(tileCorner.x, tileCorner.y + 0.03, tileCorner.z);
      const rp = clamp((t - hitT) / 0.34);
      impactRing.scale.setScalar(0.35 + rp * 5.2);
      impactRing.material.color.set(0x38e8ff);
      impactRing.material.opacity = (1 - rp) * 0.88;

      shardsHook.update(t - hitT, 0.42, ceramicWorld.tileFloorY, new THREE.Vector3(0, tileCorner.y + 0.08, 0));
    }

    const [sx, sy] = shakeOffset(t, hitT, 0.28, 0.24);
    camera.fov = lerp(36, 33, smooth(0.86, hitT, t));
    camera.position.set(
      lerp(8.2, 5.6, smooth(0.86, 2.18, t)) + sx,
      lerp(4.4, 2.75, smooth(0.86, hitT, t)) + sy + recoilT * 0.55,
      lerp(15.6, 10.6, smooth(0.86, 2.18, t))
    );
    camera.lookAt(0.0, lerp(3.0, 1.45, smooth(0.86, hitT, t)), 0.0);
  }

  // =========================================================================
  // SHOT 3 (2.18 - 5.04s): "Kok bisa layar HP kamu tahan dipukul rata di tengah,"
  // Dynamic 3/4 orbit over bench + rhythmic hammer strike at 3.94s!
  // =========================================================================
  else if (t < 5.04) {
    shotId = '03_bench_bounce';
    setStudio(1.06);
    studioFloor.visible = false;
    testBench.visible = true;
    phoneHero.pivot.visible = true;
    hammer.visible = true;

    phoneHero.pivot.position.set(0, 0.24, 0);
    phoneHero.pivot.rotation.set(0, -0.18, 0);

    const glassTopY = 0.51;
    const hitT = 3.94;
    let hAngle = 0.58;
    let hy = 4.25;
    if (t < 3.45) {
      const hover = Math.sin((t - 2.18) * 3.1);
      hAngle = 0.52 + 0.14 * hover;
      hy = 3.95 + 0.48 * hover;
    } else if (t < hitT) {
      const u = (t - 3.45) / (hitT - 3.45);
      if (u < 0.36) {
        const up = outCubic(u / 0.36);
        hAngle = lerp(0.54, 0.94, up);
        hy = lerp(4.0, 4.95, up);
      } else {
        const dn = inCubic((u - 0.36) / 0.64);
        hAngle = lerp(0.94, 0.0, dn);
        hy = lerp(4.95, glassTopY + 0.89, dn);
      }
    } else if (t <= hitT + 0.06) {
      hAngle = 0;
      hy = glassTopY + 0.89;
    } else {
      const rb = outCubic((t - (hitT + 0.06)) / 0.92);
      hAngle = lerp(0, 0.72, rb);
      hy = glassTopY + 0.89 + 3.4 * Math.sin(rb * Math.PI * 0.62);
    }
    hammer.position.set(-0.2 + hAngle * 0.4, hy, 0);
    hammer.rotation.set(0, 0, hAngle);

    if (t >= hitT && t < 4.58) {
      const rp = clamp((t - hitT) / 0.58);
      impactRing.visible = true;
      impactRing.position.set(0, glassTopY + 0.02, 0);
      impactRing.scale.setScalar(0.4 + rp * 5.6);
      impactRing.material.color.set(0xffd147);
      impactRing.material.opacity = (1 - rp) * 0.86;
    }

    const [sx, sy] = shakeOffset(t, hitT, 0.19, 0.22);
    const orbit = (t - 2.18) / (5.04 - 2.18);
    const ang = lerp(-0.52, 0.58, inOutCubic(orbit));
    const rad = lerp(12.2, 10.6, Math.sin(orbit * Math.PI));
    camera.fov = 35;
    camera.position.set(Math.sin(ang) * rad + sx, lerp(6.8, 5.1, orbit) + sy, Math.cos(ang) * rad);
    camera.lookAt(0, 0.85, 0);
  }

  // =========================================================================
  // SHOT 4 (5.04 - 7.28s): "tapi retak jatuh dari kantong celana?"
  // Upgraded denim jeans & sculpted sneaker + ~50cm badge + corner crack at 6.12s!
  // =========================================================================
  else if (t < 7.28) {
    shotId = '04_knee_drop';
    setWarmRoom();
    ceramicWorld.group.visible = true;
    kneeProp.visible = true;
    phoneHero.pivot.visible = true;
    ui.kneeChip = smooth(5.12, 5.28, t) * (1 - smooth(7.05, 7.25, t));

    kneeProp.position.set(-2.35, 0, -0.5);
    kneeProp.rotation.z = Math.sin((t - 5.04) * 1.3) * 0.014;
    kneeProp.rotation.x = Math.cos((t - 5.04) * 1.0) * 0.008;

    const hitT = 6.12;
    const uFall = clamp((t - 5.04) / (hitT - 5.04));
    const fallY = lerp(22.2, tileCorner.y, Math.pow(uFall, 1.8));
    const afterHit = Math.max(0, t - hitT);

    phoneHero.pivot.rotation.set(
      lerp(0.28, 1.06, uFall) - afterHit * 1.05,
      lerp(-0.18, -0.32, uFall) + afterHit * 0.42,
      lerp(0.62, -0.28, uFall) - afterHit * 0.40
    );

    if (t < hitT) {
      _target.set(lerp(1.5, 0.0, uFall), fallY, lerp(1.0, 0.0, uFall));
      alignCornerTo(phoneHero, _target);
    } else {
      // Bounce cleanly UP & AWAY (+X, +Z) — zero clip with tile!
      _target.set(
        0.35 + afterHit * 2.8,
        tileCorner.y + 0.18 + afterHit * 6.0 - 0.5 * 9.5 * afterHit * afterHit,
        0.35 + afterHit * 2.1
      );
      alignCornerTo(phoneHero, _target);
      if (phoneHero.crack) {
        phoneHero.crack.setProgress(0.20 + smooth(hitT, 6.75, t) * 0.48, 1.0);
      }
      impactRing.visible = true;
      impactRing.position.set(tileCorner.x, tileCorner.y + 0.03, tileCorner.z);
      const rp = clamp(afterHit / 0.32);
      impactRing.scale.setScalar(0.4 + rp * 5.8);
      impactRing.material.color.set(0xff4b4b);
      impactRing.material.opacity = (1 - rp) * 0.90;
    }

    const [sx, sy] = shakeOffset(t, hitT, 0.25, 0.24);
    const trackY = t < hitT ? lerp(20.0, 3.8, Math.pow(uFall, 1.6)) : lerp(3.4, 2.8, smooth(hitT, 7.28, t));
    camera.fov = lerp(38, 34, smooth(6.72, 7.28, t));
    camera.position.set(
      lerp(11.2, 8.6, smooth(5.04, 7.28, t)) + sx,
      trackY + 4.3 + sy,
      lerp(28.5, 16.5, smooth(5.04, 7.28, t))
    );
    camera.lookAt(-0.45, trackY - 0.45, -0.5);
  }

  // =========================================================================
  // SHOT 5 (7.28 - 8.86s): "Kacanya memang dikeraskan" — 6-Layer Breakdown!
  // =========================================================================
  else if (t < 8.86) {
    shotId = '05_breakdown';
    setStudio(0.92);
    studioFloor.visible = false;
    phoneHero.pivot.visible = true;
    ui.breakdownAlpha = smooth(7.28, 7.42, t) * (1 - smooth(8.72, 8.86, t));
    ui.breakdownLeadT = clamp((t - 7.46) / 0.92);

    const ex = inOutCubic(clamp((t - 7.30) / 0.78));
    phoneHero.setExplode(ex);
    phoneHero.pivot.position.set(-0.95, -0.1 + 0.10 * Math.sin(t * 2.1), 0);
    phoneHero.pivot.rotation.set(
      THREE.MathUtils.degToRad(14 + 2.0 * Math.sin(t * 1.4)),
      THREE.MathUtils.degToRad(-30 + 10 * smooth(7.28, 8.86, t)),
      THREE.MathUtils.degToRad(-2)
    );

    camera.fov = 26;
    camera.setViewOffset(1080, 1920, 168, -28, 1080, 1920);
    const lookY = lerp(0.2, 2.35, ex);
    camera.position.set(5.8, lookY + lerp(9.5, 7.2, ex), lerp(31.5, 40.0, ex));
    camera.lookAt(-0.15, lookY, 0.0);
  }

  // =========================================================================
  // SHOT 6A (8.86 - 10.72s): "dengan kulit tekanan luar super padat."
  // Diegetic Laser Cross-Section Slice (Cyan K+ skin vs Amber core + caliper!)
  // =========================================================================
  else if (t < 10.72) {
    shotId = '06a_slice_intro';
    setStudio(1.08);
    crossRig.group.visible = true;
    crossRig.laserBar.visible = t < 9.95;
    crossRig.group.position.set(-0.2, 2.15, 0);
    crossRig.group.rotation.set(
      THREE.MathUtils.degToRad(lerp(18, 6, smooth(8.86, 10.1, t))),
      THREE.MathUtils.degToRad(lerp(-24, -10, smooth(8.86, 10.72, t))),
      0
    );

    const lp = smooth(8.92, 9.86, t);
    crossRig.laserBar.position.x = lerp(-crossRig.W / 2 - 0.1, crossRig.W / 2 + 0.1, lp);

    const pulse = 0.08 * Math.sin((t - 8.86) * 5.8);
    crossRig.arrowGroup.children.forEach((a, idx) => {
      const sign = idx % 2 === 0 ? 1 : -1;
      a.position.y = sign * (crossRig.H * 0.62 + pulse);
    });

    ui.sliceAlpha = smooth(8.90, 9.08, t) * (1 - smooth(10.58, 10.72, t));
    ui.sliceBadgeTop = smooth(9.20, 9.48, t);
    ui.sliceBadgeMid = smooth(9.82, 10.10, t);
    ui.sliceCaliper = smooth(9.50, 9.78, t);

    camera.fov = 34;
    camera.position.set(lerp(2.2, 0.7, smooth(8.86, 10.72, t)), lerp(3.4, 2.75, smooth(8.86, 10.72, t)), lerp(14.8, 12.1, smooth(8.86, 10.72, t)));
    camera.lookAt(-0.15, 2.1, 0);
  }

  // =========================================================================
  // SHOT 6B (10.72 - 12.08s): "Masalahnya," — Quick Flat Indenter Flex Callback
  // =========================================================================
  else if (t < 12.08) {
    shotId = '06b_flat_stress';
    setStudio(1.08);
    crossRig.group.visible = true;
    crossRig.indenter.visible = true;
    crossRig.group.position.set(-0.15, 2.0, 0);
    crossRig.group.rotation.set(0.08, lerp(-0.14, 0.14, smooth(10.72, 12.08, t)), 0);

    const strikeT = 11.42;
    let iy = 3.9;
    let flex = 0;
    if (t < strikeT) {
      iy = lerp(4.6, 1.72, inCubic((t - 10.80) / (strikeT - 10.80)));
    } else if (t < 11.72) {
      const k = Math.sin(((t - strikeT) / 0.30) * Math.PI);
      iy = 1.72 - k * 0.22;
      flex = k * 0.18;
    } else {
      const rb = outCubic((t - 11.72) / 0.36);
      iy = lerp(1.72, 3.8, rb);
    }
    crossRig.indenter.position.set(0, iy, 0);
    crossRig.topSkin.scale.set(1 + flex * 0.08, 1 - flex * 0.55, 1 + flex * 0.08);
    crossRig.topSkin.position.y = crossRig.H * 0.40 - flex * 0.24;
    crossRig.skinMat.emissiveIntensity = 0.36 + flex * 1.4;

    crossRig.arrowGroup.children.forEach((a, idx) => {
      const sign = idx % 2 === 0 ? 1 : -1;
      a.position.y = sign * (crossRig.H * 0.62 - (sign > 0 ? flex * 0.45 : 0));
    });

    ui.sliceAlpha = 1.0 - smooth(11.94, 12.08, t);
    ui.sliceBadgeTop = 1.0;
    ui.sliceBadgeMid = 1.0;
    ui.sliceCaliper = 1.0;

    const [sx, sy] = shakeOffset(t, strikeT, 0.12, 0.18);
    camera.fov = 34;
    camera.position.set(lerp(1.3, -1.2, smooth(10.72, 12.08, t)) + sx, 2.8 + sy, 14.8);
    camera.lookAt(-0.15, 1.35, 0);
  }

  // =========================================================================
  // SHOT 7A (12.08 - 14.28s): "kalau yang menghantam duluan itu sudut tipisnya,"
  // ECU Vulnerable Thin Corner Bevel + pulsing red halo!
  // =========================================================================
  else if (t < 14.28) {
    shotId = '07a_corner_vuln';
    setWarmRoom();
    ceramicWorld.group.visible = true;
    phoneHero.pivot.visible = true;

    const hover = 0.85 + 0.16 * Math.sin((t - 12.08) * 3.2);
    phoneHero.pivot.rotation.set(0.95, -0.35 + Math.sin((t - 12.08) * 0.9) * 0.14, -0.32);
    _target.set(0, tileCorner.y + hover, 0);
    alignCornerTo(phoneHero, _target);

    if (phoneHero.crack) {
      const pulse = 0.45 + 0.55 * Math.abs(Math.sin((t - 12.08) * 6.8));
      phoneHero.crack.halo.material.opacity = smooth(12.58, 12.95, t) * pulse * 0.94;
      phoneHero.crack.halo.scale.setScalar(0.95 + 0.35 * pulse);
    }

    ui.sliceAlpha = 1.0;
    ui.sliceCornerAlert = smooth(13.18, 13.45, t) * (1 - smooth(14.14, 14.28, t));

    camera.fov = lerp(32, 26, smooth(12.08, 14.28, t));
    camera.position.set(
      lerp(4.4, 2.8, smooth(12.08, 14.28, t)),
      lerp(2.4, 1.42, smooth(12.08, 14.28, t)),
      lerp(7.6, 5.1, smooth(12.08, 14.28, t))
    );
    camera.lookAt(0.0, tileCorner.y + 0.55, 0.0);
  }

  // =========================================================================
  // SHOT 7B (14.28 - 16.58s): "atau sebutir pasir kuarsa tajam di lantai,"
  // Upgraded irregular faceted quartz crystal grain!
  // =========================================================================
  else if (t < 16.58) {
    shotId = '07b_sand_macro';
    setStudio(1.04);
    studioFloor.visible = false;
    ceramicWorld.group.visible = true;
    ceramicWorld.heroTile.visible = false;
    crossRig.group.visible = true;
    crossRig.sand.visible = true;
    crossRig.arrowGroup.visible = true;

    const u = smooth(14.28, 16.58, t);
    crossRig.group.position.set(-1.35, lerp(5.2, 2.98, u), 0);
    crossRig.group.rotation.set(0.06, -0.14, 0.0);

    crossRig.sand.position.set(1.85, 0.925 - crossRig.group.position.y, 0.35);
    crossRig.sand.rotation.set(0.0, 0.35 + u * 0.18, 0.0);

    const alert = smooth(15.55, 16.50, t);
    crossRig.sand.material.emissive.set(alert > 0.3 ? 0xff4b4b : 0xffb347);
    crossRig.sand.material.emissiveIntensity = 0.22 + alert * 0.65;

    camera.fov = lerp(35, 31, u);
    camera.position.set(lerp(3.2, 1.85, u), lerp(2.6, 1.92, u), lerp(14.8, 11.5, u));
    camera.lookAt(0.15, 1.72, 0.15);
  }

  // =========================================================================
  // SHOT 8 (16.58 - 18.42s): [Vacuum 16.54-16.64 -> HITSTOP 16.64s]
  // "kulit pelindungnya jebol!" — UPGRADED 3D Ribbon Cracks + Cyan Skin Chips!
  // =========================================================================
  else if (t < 18.42) {
    shotId = '08_breach_web';
    setStudio(1.06);
    studioFloor.visible = false;
    ceramicWorld.group.visible = true;
    ceramicWorld.heroTile.visible = false;
    crossRig.group.visible = true;
    crossRig.sand.visible = true;

    const hitT = 16.64;
    const dtHit = Math.max(0, t - hitT);
    const pierce = smooth(16.58, 16.73, t);
    const slabY = 2.95 - pierce * 1.18;
    crossRig.group.position.set(-1.35, slabY, 0);
    crossRig.group.rotation.set(0.06, -0.14 + dtHit * 0.06, 0);
    crossRig.sand.position.set(1.85, 0.925 - slabY, 0.35);
    crossRig.sand.material.emissive.set(0xff4b4b);
    crossRig.sand.material.emissiveIntensity = 0.78 * clamp(1 - dtHit * 0.45);

    // Draw whole triangles (6 verts per quad!) outward from quartz puncture
    const cp = clamp(dtHit / 0.46);
    const totalQuads = Math.floor(crossRig.slabCrackCount / 3);
    const nQuads = Math.floor(cp * totalQuads);
    crossRig.slabCrackGeo.setDrawRange(0, nQuads * 6);
    crossRig.slabCrackDarkGeo.setDrawRange(0, nQuads * 6);

    // Flying cyan K+ skin fracture micro-chips!
    crossRig.skinChips.forEach((c) => {
      if (dtHit > 0.02) {
        c.mesh.visible = true;
        const ct = dtHit * 0.72;
        c.mesh.position.set(
          c.p0.x + c.v.x * ct,
          c.p0.y + c.v.y * ct - 0.5 * 9.5 * ct * ct,
          c.p0.z + c.v.z * ct
        );
        c.mesh.rotation.set(c.omega.x * ct, c.omega.y * ct, c.omega.z * ct);
      }
    });

    crossRig.skinMat.opacity = lerp(0.78, 0.24, smooth(16.95, 17.85, t));
    crossRig.arrowGroup.visible = t < 17.05;
    crossRig.coreDots.forEach((d) => {
      d.m.position.copy(d.p0).addScaledVector(d.dir, smooth(16.70, 18.42, t) * 0.70);
    });
    crossRig.burstArrows.forEach((ba) => {
      ba.visible = t >= 16.70;
      const bp = smooth(16.70, 18.08, t);
      ba.position.set(1.85, -0.55, 1.65).addScaledVector(ba.userData.dir, bp * ba.userData.reach);
      ba.scale.setScalar(0.85 + bp * 0.25);
    });

    if (t >= hitT && t < 17.20) {
      impactRing.visible = true;
      impactRing.position.set(0.5, 1.45, 2.38); // cleanly in front of slab front face (zero clip!)
      impactRing.rotation.x = 0;
      const rp = clamp(dtHit / 0.50);
      impactRing.scale.setScalar(0.35 + rp * 4.8);
      impactRing.material.color.set(0xff4b4b);
      impactRing.material.opacity = (1 - rp) * 0.86;
    }

    const [sx, sy] = shakeOffset(t, hitT, 0.30, 0.34);
    camera.fov = lerp(33, 37, smooth(16.68, 18.42, t));
    camera.position.set(1.8 + sx, 2.25 + sy, lerp(11.8, 14.8, smooth(16.68, 18.42, t)));
    camera.lookAt(0.1, 1.6, 0.15);
  }

  // =========================================================================
  // SHOT 9A (18.42 - 20.62s): "Tegangan yang mengunci kaca meledak keluar,"
  // Full screen fracture cascade + 32 CoM shards bouncing on ceramic tile!
  // =========================================================================
  else if (t < 20.62) {
    shotId = '09a_shard_cascade';
    setWarmRoom();
    ceramicWorld.group.visible = true;
    phoneHero.pivot.visible = true;

    const u = (t - 18.42) / (20.62 - 18.42);
    phoneHero.pivot.position.set(lerp(0.1, -0.3, u), lerp(3.4, 4.1, Math.sin(u * Math.PI * 0.6)), 0);
    phoneHero.pivot.rotation.set(
      lerp(1.02, 0.68, smooth(0, 1, u)),
      lerp(-0.36, 0.12, smooth(0, 1, u)),
      lerp(-0.22, 0.10, smooth(0, 1, u))
    );

    if (phoneHero.crack) {
      phoneHero.crack.setProgress(0.24 + smooth(18.42, 19.75, t) * 0.76, 1.0);
    }

    shardsCascade.update(t - 18.38, 0.48, ceramicWorld.tileFloorY, new THREE.Vector3(0.95, 1.75, 1.85));

    camera.fov = 40;
    camera.position.set(
      lerp(7.8, -2.8, smooth(18.42, 20.62, t)),
      lerp(5.2, 8.2, smooth(18.42, 20.62, t)),
      lerp(18.6, 19.6, smooth(18.42, 20.62, t))
    );
    camera.lookAt(0.0, 2.75, 0.2);
  }

  // =========================================================================
  // SHOT 9B (20.62 - 23.72s): "merambatkan retakan hingga 1.500 meter per detik!"
  // /graph Editorial Crack Speed Insert (lands dead on 23.08s "detik"!)
  // =========================================================================
  else if (t < 23.72) {
    shotId = '09b_speed_graph';
    setStudio(1.0);
    ui.graphAlpha = smooth(20.62, 20.76, t) * (1 - smooth(23.58, 23.72, t));
    ui.graphLocalT = t - 20.62;
    camera.position.set(0, 5, 15);
    camera.lookAt(0, 2, 0);
  }

  // =========================================================================
  // SHOT 10 (23.72 - 25.58s): "Itulah kenapa tanpa pelindung sudut,"
  // Dual Hero Protection Compare (LEFT naked rawan / RIGHT corner bumper!)
  // + Visual CTA Card fades in smoothly inside safe zone!
  // =========================================================================
  else if (t < 25.58) {
    shotId = '10_cta_loop';
    setStudio(1.12);
    phoneNaked.pivot.visible = true;
    phoneArmor.pivot.visible = true;

    ui.ctaAlpha = smooth(23.76, 23.98, t) * (1 - smooth(25.44, 25.58, t));
    ui.ctaActiveSide = t < 24.85 ? 1 : 2;
    ui.loopCtaCardAlpha = smooth(23.82, 24.10, t);

    const u = (t - 23.72) / (25.58 - 23.72);
    const bob = Math.sin((t - 23.72) * 2.8);

    // LEFT: Naked unprotected phone (pulsing red corner!) — wide clean gap from armored bumper throughout tilt!
    phoneNaked.pivot.position.set(-3.08, 5.45 + bob * 0.13, 0);
    phoneNaked.pivot.rotation.set(
      THREE.MathUtils.degToRad(80 + Math.sin(t * 1.9) * 2.5),
      THREE.MathUtils.degToRad(12),
      THREE.MathUtils.degToRad(1.5 + Math.sin(t * 1.5) * 1.5)
    );
    phoneNaked.pivot.scale.setScalar(ui.ctaActiveSide === 1 ? 0.90 : 0.82);
    if (phoneNaked.crack) {
      phoneNaked.crack.halo.material.opacity = 0.45 + 0.42 * Math.abs(Math.sin(t * 5.8));
      phoneNaked.crack.halo.scale.setScalar(0.84 + 0.20 * Math.abs(Math.sin(t * 5.8)));
    }

    // RIGHT: Corner-bumper armored phone (slightly smaller scale balances bumper width & keeps clear margin!)
    phoneArmor.pivot.position.set(3.08, 5.45 - bob * 0.13, 0);
    phoneArmor.pivot.rotation.set(
      THREE.MathUtils.degToRad(80 - Math.sin(t * 1.9) * 2.5),
      THREE.MathUtils.degToRad(-12),
      THREE.MathUtils.degToRad(-1.5 - Math.sin(t * 1.5) * 1.5)
    );
    phoneArmor.pivot.scale.setScalar(ui.ctaActiveSide === 2 ? 0.87 : 0.80);

    camera.fov = 38;
    camera.setViewOffset(1080, 1920, 54, -20, 1080, 1920);
    camera.position.set(0, 4.95, lerp(41.2, 38.8, u));
    camera.lookAt(0, 3.65, 0);
  }

  // =========================================================================
  // SHOT 11 (25.58 - 26.90s): "kaca sekuat ini..."
  // TRUE INFINITE LOOP — DIEGETIC CYCLE RETURN -> Frame 0 (v != 0)!
  // Hammer raises from 25.58 -> 26.32, then swings down continuously into Frame 0!
  // Visual CTA Card & final caption fade out by 26.70s (>= 0.20s clean tail!).
  // =========================================================================
  else {
    shotId = '11_diegetic_return';
    setStudio(1.08);
    studioFloor.visible = false;
    testBench.visible = true;
    phoneHero.pivot.visible = true;
    hammer.visible = true;

    phoneHero.pivot.position.set(0, 0.24, 0);
    phoneHero.pivot.rotation.set(0, -0.18, 0);

    const glassTopY = 0.51;
    let hAngle = 0.86;
    let hy = 4.65;
    let sCam = 0.0;

    if (t < 26.32) {
      // Smooth wind-up anticipation raising hammer back inside frame!
      const u = outCubic((t - 25.58) / (26.32 - 25.58));
      hAngle = lerp(0.18, 0.86, u);
      hy = lerp(2.15, 4.65, u);
      camera.position.set(lerp(7.9, 6.8, u), lerp(8.6, 7.8, u), lerp(15.8, 14.0, u));
    } else {
      // Exact continuous cyclic swing leading seamlessly into Frame 0!
      const s = (t - 26.32) / 0.94;
      ({ hAngle, hy } = evalCyclicHammer(s, glassTopY));
      sCam = (t - 26.32) / 1.44;
      camera.position.set(lerp(6.8, 4.9, sCam), lerp(7.8, 5.5, sCam), lerp(14.0, 10.2, sCam));
    }
    hammer.position.set(-0.2 + hAngle * 0.4, hy, 0);
    hammer.rotation.set(0, 0, hAngle);

    camera.fov = 34;
    camera.lookAt(0, 0.88, 0);

    // Visual CTA Card holds warmly then finishes fade-out cleanly at 26.70s (0.20s before seam!)
    ui.loopCtaCardAlpha = 1.0 - smooth(26.52, 26.70, t);
  }

  void DURATION;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  ui.shotId = shotId;
  return ui;
}
