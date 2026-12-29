// Deterministic 12-beat choreography, exact contact math, CoM physics & DOM overlay evaluator.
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

// Reusable scratch vectors (zero per-frame allocations)
const _v = new THREE.Vector3();
const _target = new THREE.Vector3();

// Align phone's impacted corner (bottom-right) EXACTLY to targetWorld (zero clipping/floating!)
function alignCornerTo(phoneRig, targetWorld) {
  phoneRig.pivot.updateMatrixWorld(true);
  _v.copy(phoneRig.cornerLocal);
  phoneRig.root.localToWorld(_v);
  phoneRig.pivot.position.x += targetWorld.x - _v.x;
  phoneRig.pivot.position.y += targetWorld.y - _v.y;
  phoneRig.pivot.position.z += targetWorld.z - _v.z;
  phoneRig.pivot.updateMatrixWorld(true);
}

// Compute gentle camera micro-shake decaying after impact
function shakeOffset(t, tHit, amp = 0.22, dur = 0.28) {
  const dt = t - tHit;
  if (dt < 0 || dt > dur) return [0, 0];
  const env = Math.exp(-dt * 14) * amp;
  return [Math.sin(dt * 95) * env, Math.cos(dt * 117) * env * 0.75];
}

// Kinetic whip wash intensity at shot boundaries (<= 0.10 s, NEVER dip-to-black!)
const WHIP_CUTS = [1.08, 2.48, 4.18, 5.92, 11.08, 13.48, 19.80, 23.65];
export function getWhipAmount(t) {
  let m = 0;
  for (const c of WHIP_CUTS) {
    const d = Math.abs(t - c);
    if (d < 0.075) m = Math.max(m, 1 - d / 0.075);
  }
  return m * m;
}

export function getImpactFlash(t) {
  const hits = [
    { t: 0.72, a: 0.58, d: 0.16 },
    { t: 1.48, a: 0.34, d: 0.12 },
    { t: 3.92, a: 0.42, d: 0.14 },
    { t: 15.70, a: 0.85, d: 0.24 },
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

  // Reset shared visibility defaults every frame (100% deterministic seeking!)
  phoneHero.pivot.visible = false;
  phoneHero.setExplode(0);
  if (phoneHero.crack) {
    phoneHero.crack.setProgress(0);
    phoneHero.crack.star.material.opacity = 0;
    phoneHero.crack.halo.material.opacity = 0;
  }
  phoneArmor.pivot.visible = false;
  phoneNaked.pivot.visible = false;
  if (phoneNaked.crack) {
    phoneNaked.crack.setProgress(0);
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
  crossRig.skinMat.opacity = 0.78;
  crossRig.coreMat.opacity = 0.68;
  crossRig.topSkin.scale.set(1, 1, 1);
  crossRig.topSkin.position.y = crossRig.H * 0.40;
  crossRig.botSkin.position.y = -crossRig.H * 0.40;
  crossRig.coreDots.forEach((d) => d.m.position.copy(d.p0));
  shardsHook.group.visible = false;
  shardsCascade.group.visible = false;
  impactRing.visible = false;
  studioFloor.visible = false;

  camera.clearViewOffset();
  camera.fov = 34;

  // Default studio lighting values (warm sunlit ceramic vs refined cool-slate studio — ZERO black crush!)
  let shotId = '01_hook_drop';
  const tileCorner = new THREE.Vector3(0, ceramicWorld.tileTopY, 0);

  // Lighting helper
  const setWarmRoom = () => {
    bgColor.set('#dfd6c7');
    scene.background = bgColor;
    fog.color.set('#dfd6c7');
    fog.near = 26;
    fog.far = 76;
    scene.environmentIntensity = 0.85;
    lights.hemi.color.set(0xfff7ea);
    lights.hemi.groundColor.set(0xa79986);
    lights.hemi.intensity = 1.05;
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

  // Overlay state exported cleanly to DOM layer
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
    ctaActiveSide: 0, // 0 none, 1 left, 2 right
    kneeChip: 0,
    microNote: 0,
  };

  // =========================================================================
  // SHOT 1A (0.00 - 1.08s): Hook Frame 0 — Phone falling 10 cm above tile corner!
  // Slow-mo fall -> 90ms Vacuum (0.63-0.72) -> HITSTOP (0.72-0.82) -> recoil
  // =========================================================================
  if (t < 1.08) {
    shotId = '01_hook_drop';
    setWarmRoom();
    ceramicWorld.group.visible = true;
    phoneHero.pivot.visible = true;

    const uFall = clamp(t / 0.72);
    // Slow-mo gravity curve arriving gently at hitstop
    const dropGap = 3.65 * Math.pow(1 - uFall, 1.55); // ~8-10 cm above ceramic corner at Frame 0!
    const isHitstop = t >= 0.72 && t <= 0.82;
    const recoilT = Math.max(0, t - 0.82);

    const rotX = lerp(0.86, 1.04, smooth(0, 0.72, t)) - recoilT * 0.55;
    const rotY = lerp(-0.48, -0.34, smooth(0, 0.72, t)) + recoilT * 0.42;
    const rotZ = lerp(-0.22, -0.36, smooth(0, 0.72, t)) + recoilT * 0.65;
    phoneHero.pivot.rotation.set(rotX, rotY, rotZ);

    if (t < 0.72) {
      _target.set(0, tileCorner.y + dropGap, 0);
      alignCornerTo(phoneHero, _target);
    } else if (isHitstop) {
      alignCornerTo(phoneHero, tileCorner);
    } else {
      // Bounce recoil upward around CoM cleanly
      _target.set(recoilT * 1.15, tileCorner.y + recoilT * 4.8 - 0.5 * 5.2 * recoilT * recoilT, recoilT * 0.6);
      alignCornerTo(phoneHero, _target);
    }

    // Immediate crack ignition on exact corner!
    if (t >= 0.72 && phoneHero.crack) {
      const cp = smooth(0.72, 1.08, t) * 0.36;
      phoneHero.crack.setProgress(0.06 + cp, 1.0);
      phoneHero.crack.star.material.opacity = clamp(1 - (t - 0.72) / 0.25);
      phoneHero.crack.star.scale.setScalar(1 + (t - 0.72) * 8);

      impactRing.visible = true;
      impactRing.position.set(tileCorner.x, tileCorner.y + 0.03, tileCorner.z);
      const rp = clamp((t - 0.72) / 0.30);
      impactRing.scale.setScalar(0.35 + rp * 4.8);
      impactRing.material.color.set(0x38e8ff);
      impactRing.material.opacity = (1 - rp) * 0.85;

      shardsHook.update(t - 0.72, 0.40, ceramicWorld.tileFloorY, new THREE.Vector3(0, tileCorner.y + 0.08, 0));
    }

    const [sx, sy] = shakeOffset(t, 0.72, 0.28, 0.26);
    camera.fov = lerp(36, 33, smooth(0, 0.72, t));
    camera.position.set(
      lerp(7.2, 5.8, smooth(0, 1.08, t)) + sx,
      lerp(3.6, 2.75, smooth(0, 0.72, t)) + sy + recoilT * 0.6,
      lerp(13.2, 10.6, smooth(0, 0.72, t))
    );
    camera.lookAt(0.0, lerp(2.05, 1.45, smooth(0, 0.72, t)), 0.0);
  }

  // =========================================================================
  // SHOT 2 (1.08 - 2.48s): Hammer strikes FLAT center — glass survives spotless!
  // =========================================================================
  else if (t < 2.48) {
    shotId = '02_hammer_test';
    setStudio(1.08);
    studioFloor.visible = false;
    testBench.visible = true;
    phoneHero.pivot.visible = true;
    hammer.visible = true;

    // Phone rests flat on test mat
    phoneHero.pivot.position.set(0, 0.24, 0);
    phoneHero.pivot.rotation.set(0, -0.18, 0);

    const glassTopY = 0.51;
    const hitT = 1.48;
    const holdEnd = 1.55;
    let hAngle = 0;
    let hy = glassTopY + 0.89;

    if (t < hitT) {
      // Anticipation raise then snap strike down!
      const u = (t - 1.08) / (hitT - 1.08);
      if (u < 0.35) {
        const up = outCubic(u / 0.35);
        hAngle = lerp(0.55, 0.92, up);
        hy = lerp(3.4, 4.4, up);
      } else {
        const dn = inCubic((u - 0.35) / 0.65);
        hAngle = lerp(0.92, 0.0, dn);
        hy = lerp(4.4, glassTopY + 0.89, dn);
      }
    } else if (t <= holdEnd) {
      hAngle = 0.0;
      hy = glassTopY + 0.89;
    } else {
      // Kinetic rebound rotating around handle/CoM
      const rb = smooth(holdEnd, 2.38, t);
      hAngle = lerp(0.0, 0.68, rb);
      hy = glassTopY + 0.89 + 3.2 * Math.sin(rb * Math.PI * 0.68);
    }
    hammer.position.set(-0.2 + hAngle * 0.4, hy, 0);
    hammer.rotation.set(0, 0, hAngle);

    if (t >= hitT && t < 2.08) {
      const rp = clamp((t - hitT) / 0.52);
      impactRing.visible = true;
      impactRing.position.set(0, glassTopY + 0.02, 0);
      impactRing.scale.setScalar(0.4 + rp * 5.2);
      impactRing.material.color.set(0xffd147);
      impactRing.material.opacity = (1 - rp) * 0.88;
    }

    const [sx, sy] = shakeOffset(t, hitT, 0.20, 0.20);
    camera.fov = 34;
    camera.position.set(lerp(5.8, 4.6, smooth(1.08, 2.48, t)) + sx, lerp(6.8, 5.4, smooth(1.08, 2.48, t)) + sy, lerp(11.8, 9.8, smooth(1.08, 2.48, t)));
    camera.lookAt(0, 0.8, 0);
  }

  // =========================================================================
  // SHOT 3 (2.48 - 4.18s): Dynamic Tracking Drop from KNEE HEIGHT (~50 cm)!
  // =========================================================================
  else if (t < 4.18) {
    shotId = '03_knee_drop';
    setWarmRoom();
    ceramicWorld.group.visible = true;
    kneeProp.visible = true;
    phoneHero.pivot.visible = true;
    ui.kneeChip = smooth(2.58, 2.75, t) * (1 - smooth(3.98, 4.16, t));

    // Subtle natural leg breathing sway + clean clearance from falling phone (zero sneaker graze!)
    kneeProp.position.set(-2.1, 0, -0.4);
    kneeProp.rotation.z = Math.sin((t - 2.48) * 1.4) * 0.015;
    kneeProp.rotation.x = Math.cos((t - 2.48) * 1.1) * 0.01;

    const uFall = clamp((t - 2.48) / (3.92 - 2.48));
    // Starts right at knee height (y = 21.5) and accelerates smoothly toward ceramic corner!
    const fallY = lerp(21.5, tileCorner.y, Math.pow(uFall, 1.85));
    const afterHit = Math.max(0, t - 3.92);

    phoneHero.pivot.rotation.set(
      lerp(0.25, 1.05, uFall) - afterHit * 1.1,
      lerp(-0.2, -0.32, uFall) + afterHit * 0.4,
      lerp(0.65, -0.28, uFall) - afterHit * 0.45
    );

    if (t < 3.92) {
      _target.set(lerp(1.5, 0.0, uFall), fallY, lerp(1.0, 0.0, uFall));
      alignCornerTo(phoneHero, _target);
    } else {
      // Bounce cleanly UP and AWAY (+X, +Z) — zero clipping into raised ceramic tile (-X, -Z)!
      _target.set(0.35 + afterHit * 3.8, tileCorner.y + 0.18 + afterHit * 6.8 - 0.5 * 11.0 * afterHit * afterHit, 0.35 + afterHit * 2.8);
      alignCornerTo(phoneHero, _target);
      if (phoneHero.crack) {
        phoneHero.crack.setProgress(0.18 + smooth(3.92, 4.18, t) * 0.42, 1.0);
      }
      impactRing.visible = true;
      impactRing.position.set(tileCorner.x, tileCorner.y + 0.03, tileCorner.z);
      const rp = clamp(afterHit / 0.24);
      impactRing.scale.setScalar(0.4 + rp * 5.6);
      impactRing.material.color.set(0xff4b4b);
      impactRing.material.opacity = (1 - rp) * 0.9;
    }

    const [sx, sy] = shakeOffset(t, 3.92, 0.26, 0.22);
    const trackY = t < 3.92 ? lerp(20.0, 3.8, Math.pow(uFall, 1.65)) : 3.4;
    camera.fov = 38;
    camera.position.set(
      lerp(11.0, 8.8, smooth(2.48, 4.18, t)) + sx,
      trackY + 4.4 + sy,
      lerp(28.5, 17.5, smooth(2.48, 4.0, t))
    );
    camera.lookAt(-0.5, trackY - 0.5, -0.6);
  }

  // =========================================================================
  // SHOT 4 (4.18 - 5.92s): Hero 6-Layer Exploded Breakdown (inspired by /breakdown)
  // =========================================================================
  else if (t < 5.92) {
    shotId = '04_breakdown';
    setStudio(0.92);
    studioFloor.visible = false; // clean studio gradient background so bright right-hand labels pop!
    phoneHero.pivot.visible = true;
    ui.breakdownAlpha = smooth(4.18, 4.30, t) * (1 - smooth(5.78, 5.92, t));
    ui.breakdownLeadT = clamp((t - 4.44) / 1.05);

    const ex = inOutCubic(clamp((t - 4.20) / 0.92));
    phoneHero.setExplode(ex);
    phoneHero.pivot.position.set(-0.95, -0.1 + 0.10 * Math.sin(t * 2.1), 0);
    phoneHero.pivot.rotation.set(
      THREE.MathUtils.degToRad(14 + 2.0 * Math.sin(t * 1.4)),
      THREE.MathUtils.degToRad(-30 + 10 * smooth(4.18, 5.92, t)),
      THREE.MathUtils.degToRad(-2)
    );

    // Frame full 6-layer stack cleanly on the LEFT, all 6 labels strictly inside x <= 894 px!
    camera.fov = 26;
    camera.setViewOffset(1080, 1920, 168, -28, 1080, 1920);
    const lookY = lerp(0.2, 2.35, ex);
    camera.position.set(5.8, lookY + lerp(9.5, 7.2, ex), lerp(31.5, 40.0, ex));
    camera.lookAt(-0.15, lookY, 0.0);
  }

  // =========================================================================
  // SHOT 5A (5.92 - 8.48s): Diegetic Cross-Section Slice (Cyan K+ skin vs Amber core)
  // =========================================================================
  else if (t < 8.48) {
    shotId = '05a_slice_intro';
    setStudio(1.08);
    crossRig.group.visible = true;
    crossRig.laserBar.visible = t < 7.35;
    crossRig.group.position.set(-0.2, 2.15, 0);
    crossRig.group.rotation.set(
      THREE.MathUtils.degToRad(lerp(18, 6, smooth(5.92, 7.6, t))),
      THREE.MathUtils.degToRad(lerp(-24, -10, smooth(5.92, 8.48, t))),
      0
    );

    // Laser sweep across the glass slab
    const lp = smooth(6.00, 7.20, t);
    crossRig.laserBar.position.x = lerp(-crossRig.W / 2 - 0.1, crossRig.W / 2 + 0.1, lp);

    // Gentle compression pulse on inward cyan arrows
    const pulse = 0.08 * Math.sin((t - 5.92) * 5.2);
    crossRig.arrowGroup.children.forEach((a, idx) => {
      const sign = idx % 2 === 0 ? 1 : -1;
      a.position.y = sign * (crossRig.H * 0.62 + pulse);
    });

    ui.sliceAlpha = smooth(5.98, 6.18, t) * (1 - smooth(8.34, 8.48, t));
    ui.sliceBadgeTop = smooth(6.55, 6.90, t);
    ui.sliceBadgeMid = smooth(7.25, 7.60, t);
    ui.sliceCaliper = smooth(6.90, 7.25, t);

    camera.fov = 34;
    camera.position.set(lerp(2.2, 0.8, smooth(5.92, 8.48, t)), lerp(3.4, 2.8, smooth(5.92, 8.48, t)), lerp(14.8, 12.2, smooth(5.92, 8.48, t)));
    camera.lookAt(-0.15, 2.1, 0);
  }

  // =========================================================================
  // SHOT 5B (8.48 - 11.08s): Blunt Flat Indenter Flex — Compression Skin Absorbs!
  // =========================================================================
  else if (t < 11.08) {
    shotId = '05b_flat_stress';
    setStudio(1.08);
    crossRig.group.visible = true;
    crossRig.indenter.visible = true;
    crossRig.group.position.set(-0.15, 2.0, 0);
    crossRig.group.rotation.set(0.08, lerp(-0.18, 0.16, smooth(8.48, 11.08, t)), 0);

    const strikeT = 9.15;
    let iy = 3.85;
    let flex = 0;
    if (t < strikeT) {
      iy = lerp(4.6, 1.72, inCubic((t - 8.55) / (strikeT - 8.55)));
    } else if (t < 9.48) {
      const k = Math.sin(((t - strikeT) / 0.33) * Math.PI);
      iy = 1.72 - k * 0.22;
      flex = k * 0.18;
    } else {
      const rb = outCubic((t - 9.48) / 0.85);
      iy = lerp(1.72, 4.15, rb);
    }
    crossRig.indenter.position.set(0, iy, 0);
    // Elastic cushion flex on outer cyan skin (no fracture!)
    crossRig.topSkin.scale.set(1 + flex * 0.08, 1 - flex * 0.55, 1 + flex * 0.08);
    crossRig.topSkin.position.y = crossRig.H * 0.40 - flex * 0.24;
    crossRig.skinMat.emissiveIntensity = 0.36 + flex * 1.4;

    // Compression arrows glow & spread smoothly outward along top skin during impact
    crossRig.arrowGroup.children.forEach((a, idx) => {
      const sign = idx % 2 === 0 ? 1 : -1;
      a.position.y = sign * (crossRig.H * 0.62 - (sign > 0 ? flex * 0.45 : 0));
    });

    ui.sliceAlpha = 1.0 - smooth(10.94, 11.08, t);
    ui.sliceBadgeTop = 1.0;
    ui.sliceBadgeMid = 1.0;
    ui.sliceCaliper = 1.0;

    const [sx, sy] = shakeOffset(t, strikeT, 0.12, 0.18);
    camera.fov = 34;
    camera.position.set(lerp(1.4, -1.6, smooth(8.48, 11.08, t)) + sx, 2.8 + sy, 14.8);
    camera.lookAt(-0.15, 1.35, 0);
  }

  // =========================================================================
  // SHOT 6A (11.08 - 13.48s): ECU Vulnerable Thin Corner Bevel (SUDUT TIPISNYA!)
  // =========================================================================
  else if (t < 13.48) {
    shotId = '06a_corner_vuln';
    setWarmRoom();
    ceramicWorld.group.visible = true;
    phoneHero.pivot.visible = true;

    const hover = 0.85 + 0.16 * Math.sin((t - 11.08) * 3.1);
    phoneHero.pivot.rotation.set(0.95, -0.35 + Math.sin((t - 11.08) * 0.8) * 0.12, -0.32);
    _target.set(0, tileCorner.y + hover, 0);
    alignCornerTo(phoneHero, _target);

    if (phoneHero.crack) {
      const pulse = 0.45 + 0.55 * Math.abs(Math.sin((t - 11.08) * 6.5));
      phoneHero.crack.halo.material.opacity = smooth(11.65, 12.10, t) * pulse * 0.92;
      phoneHero.crack.halo.scale.setScalar(0.95 + 0.35 * pulse);
    }

    ui.sliceAlpha = 1.0;
    ui.sliceCornerAlert = smooth(12.20, 12.55, t) * (1 - smooth(13.34, 13.48, t));

    camera.fov = lerp(32, 27, smooth(11.08, 13.48, t));
    camera.position.set(
      lerp(4.4, 2.9, smooth(11.08, 13.48, t)),
      lerp(2.4, 1.45, smooth(11.08, 13.48, t)),
      lerp(7.6, 5.2, smooth(11.08, 13.48, t))
    );
    camera.lookAt(0.0, tileCorner.y + 0.55, 0.0);
  }

  // =========================================================================
  // SHOT 6B (13.48 - 15.65s): Micro-Zoom Faceted Quartz Sand Grain on Ceramic!
  // =========================================================================
  else if (t < 15.65) {
    shotId = '06b_sand_macro';
    setStudio(1.04);
    studioFloor.visible = false;
    ceramicWorld.group.visible = true;
    ceramicWorld.heroTile.visible = false;
    crossRig.group.visible = true;
    crossRig.sand.visible = true;
    crossRig.arrowGroup.visible = true;

    // Slab lowers toward the prominent sharp faceted quartz crystal standing firmly on tile floor!
    const u = smooth(13.48, 15.65, t);
    crossRig.group.position.set(-1.35, lerp(5.1, 3.32, u), 0);
    crossRig.group.rotation.set(0.06, -0.14, 0.0);

    // Stand crystal cleanly on floor (world y ≈ 0..1.85 -> local inside crossRig shifted cleanly each frame)
    crossRig.sand.position.set(1.85, 0.925 - crossRig.group.position.y, 0.35);
    crossRig.sand.rotation.set(0.0, 0.45, 0.0);

    // Urgent red highlight on the tip as tension mounts into Vacuum Beat 2 (15.61-15.70)
    const alert = smooth(14.5, 15.60, t);
    crossRig.sand.material.emissive.set(alert > 0.3 ? 0xff4b4b : 0xffb347);
    crossRig.sand.material.emissiveIntensity = 0.22 + alert * 0.55;

    camera.fov = lerp(35, 31, u);
    camera.position.set(lerp(3.2, 1.9, u), lerp(2.6, 1.95, u), lerp(14.8, 11.6, u));
    camera.lookAt(0.15, 1.75, 0.15);
  }

  // =========================================================================
  // SHOT 7 (15.65 - 17.35s): [SFX GAP 0.45s -> 15.70s HITSTOP] Shell Breaches!
  // Quartz punctures cyan compression skin -> AMBER CORE EXPLODES + web ignites!
  // =========================================================================
  else if (t < 17.35) {
    shotId = '07_breach_web';
    setStudio(1.06);
    studioFloor.visible = false;
    ceramicWorld.group.visible = true;
    ceramicWorld.heroTile.visible = false;
    crossRig.group.visible = true;
    crossRig.sand.visible = true;

    const dtHit = Math.max(0, t - 15.70);
    const pierce = smooth(15.65, 15.80, t);
    // Slab drops onto stationary floor-anchored quartz tip so tip punctures right through cyan skin into amber core!
    const slabY = 2.95 - pierce * 1.15;
    crossRig.group.position.set(-1.35, slabY, 0);
    crossRig.group.rotation.set(0.06, -0.14 + dtHit * 0.06, 0);
    crossRig.sand.position.set(1.85, 0.925 - slabY, 0.35);
    crossRig.sand.material.emissive.set(0xff4b4b);
    crossRig.sand.material.emissiveIntensity = 0.72 * clamp(1 - dtHit * 0.45);

    // Crack web races straight OUT from quartz tip across the whole cross-section!
    const cp = clamp(dtHit / 0.48);
    const nSegs = Math.floor(cp * crossRig.slabCrackCount);
    crossRig.slabCrackGeo.setDrawRange(0, nSegs * 2);
    crossRig.slabCrackDarkGeo.setDrawRange(0, nSegs * 2);

    // Protective cyan skin breaks/fades out while sleek tensile arrows burst outward!
    crossRig.skinMat.opacity = lerp(0.78, 0.26, smooth(16.05, 16.95, t));
    crossRig.arrowGroup.visible = t < 16.20;
    crossRig.coreDots.forEach((d) => {
      d.m.position.copy(d.p0).addScaledVector(d.dir, smooth(15.78, 17.35, t) * 0.65);
    });
    crossRig.burstArrows.forEach((ba) => {
      ba.visible = t >= 15.76;
      const bp = smooth(15.76, 17.15, t);
      ba.position.set(1.85, -0.55, 1.65).addScaledVector(ba.userData.dir, bp * ba.userData.reach);
      ba.scale.setScalar(0.85 + bp * 0.25);
    });

    if (t >= 15.70 && t < 16.25) {
      impactRing.visible = true;
      impactRing.position.set(0.5, 1.45, 1.85);
      impactRing.rotation.x = Math.PI / 2;
      const rp = clamp(dtHit / 0.48);
      impactRing.scale.setScalar(0.35 + rp * 4.8);
      impactRing.material.color.set(0xff4b4b);
      impactRing.material.opacity = (1 - rp) * 0.88;
    } else {
      impactRing.rotation.x = 0;
    }

    const [sx, sy] = shakeOffset(t, 15.70, 0.30, 0.32);
    camera.fov = lerp(33, 37, smooth(15.75, 17.35, t));
    camera.position.set(1.8 + sx, 2.25 + sy, lerp(11.8, 14.8, smooth(15.75, 17.35, t)));
    camera.lookAt(0.1, 1.6, 0.15);
  }

  // =========================================================================
  // SHOT 8A (17.35 - 19.80s): Full Screen Fracture Cascade & CoM Shards Bounce!
  // =========================================================================
  else if (t < 19.80) {
    shotId = '08a_shard_cascade';
    setWarmRoom();
    ceramicWorld.group.visible = true;
    phoneHero.pivot.visible = true;

    const u = (t - 17.35) / (19.80 - 17.35);
    phoneHero.pivot.position.set(lerp(0.1, -0.3, u), lerp(3.4, 4.1, Math.sin(u * Math.PI * 0.6)), 0);
    phoneHero.pivot.rotation.set(
      lerp(1.02, 0.68, smooth(0, 1, u)),
      lerp(-0.36, 0.12, smooth(0, 1, u)),
      lerp(-0.22, 0.10, smooth(0, 1, u))
    );

    // Branched crack web explodes edge-to-edge strictly from bottom-right corner!
    if (phoneHero.crack) {
      phoneHero.crack.setProgress(0.24 + smooth(17.35, 18.80, t) * 0.76, 1.0);
    }

    // 32 CoM-centered glass shards ejecting from corner & bouncing cleanly on ceramic tile!
    shardsCascade.update(t - 17.28, 0.48, ceramicWorld.tileFloorY, new THREE.Vector3(0.95, 1.75, 1.85));

    camera.fov = 40;
    camera.position.set(
      lerp(7.8, -2.8, smooth(17.35, 19.80, t)),
      lerp(5.2, 8.2, smooth(17.35, 19.80, t)),
      lerp(18.6, 19.6, smooth(17.35, 19.80, t))
    );
    camera.lookAt(0.0, 2.75, 0.2);
  }

  // =========================================================================
  // SHOT 8B (19.80 - 23.65s): /graph Insert — Crack Speed 0 -> 1.500 M/DTK!
  // =========================================================================
  else if (t < 23.65) {
    shotId = '08b_speed_graph';
    setStudio(1.0);
    ui.graphAlpha = smooth(19.80, 19.94, t) * (1 - smooth(23.52, 23.65, t));
    ui.graphLocalT = t - 19.80;
    ui.microNote = 0.0;
    // Keep camera stable behind graph layer
    camera.position.set(0, 5, 15);
    camera.lookAt(0, 2, 0);
  }

  // =========================================================================
  // SHOT 9 (23.65 - 27.00s): Dual Hero Debate CTA (Casing Tebal VS Polosan!)
  // =========================================================================
  else {
    shotId = '09_cta_split';
    setStudio(1.12);
    phoneArmor.pivot.visible = true;
    phoneNaked.pivot.visible = true;
    ui.ctaAlpha = smooth(23.68, 23.92, t);
    ui.ctaActiveSide = t >= 25.05 && t < 25.75 ? 1 : t >= 25.75 ? 2 : 0;

    const u = (t - 23.65) / (27.0 - 23.65);
    const bob = Math.sin((t - 23.65) * 2.6);

    // Left: Armored heavy case phone
    phoneArmor.pivot.position.set(-2.18, 4.15 + bob * 0.14, 0);
    phoneArmor.pivot.rotation.set(
      THREE.MathUtils.degToRad(80 + Math.sin(t * 1.9) * 3),
      THREE.MathUtils.degToRad(14),
      THREE.MathUtils.degToRad(-5 + Math.sin(t * 1.5) * 2)
    );
    phoneArmor.pivot.scale.setScalar(ui.ctaActiveSide === 1 ? 1.03 : 0.92);

    // Right: Naked sleek glass phone (subtle red corner warning glint!)
    phoneNaked.pivot.position.set(2.18, 4.15 - bob * 0.14, 0);
    phoneNaked.pivot.rotation.set(
      THREE.MathUtils.degToRad(80 - Math.sin(t * 1.9) * 3),
      THREE.MathUtils.degToRad(-14),
      THREE.MathUtils.degToRad(5 - Math.sin(t * 1.5) * 2)
    );
    phoneNaked.pivot.scale.setScalar(ui.ctaActiveSide === 2 ? 1.03 : 0.92);
    if (phoneNaked.crack) {
      phoneNaked.crack.halo.material.opacity = 0.45 + 0.45 * Math.abs(Math.sin(t * 5.2));
      phoneNaked.crack.halo.scale.setScalar(0.82 + 0.22 * Math.abs(Math.sin(t * 5.2)));
    }

    camera.fov = 38;
    // Frame BOTH complete phones strictly inside safe box x=[65..907] (center x=486px) with generous padding!
    camera.setViewOffset(1080, 1920, 54, 0, 1080, 1920);
    camera.position.set(0, 4.15, lerp(34.5, 31.8, u));
    camera.lookAt(0, 3.85, 0);
  }

  // Ensure impact ring resets rotation after Shot 7
  if (shotId !== '07_breach_web') impactRing.rotation.x = 0;

  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  ui.shotId = shotId;
  return ui;
}
