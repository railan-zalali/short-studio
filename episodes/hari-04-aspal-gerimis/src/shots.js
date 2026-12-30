// Deterministic camera & physics choreography for Hari 04 (Aspal Gerimis).
// Pure function of t: ZERO frame-to-frame mutable randomness, ZERO dip-to-black!

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const smooth = (a, b, t) => {
  const u = clamp((t - a) / (b - a));
  return u * u * (3 - 2 * u);
};
export const easeOutCubic = (u) => 1 - Math.pow(1 - clamp(u), 3);
export const easeInCubic = (u) => Math.pow(clamp(u), 3);
export const easeOutBack = (u) => {
  const x = clamp(u);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

// Subtle kinetic whip blur only right on hard scene changes (<= 0.11s, NEVER dip-to-black!)
const WHIPS = [2.04, 5.42, 8.28, 12.42, 24.48, 27.58];
export function getWhipAmount(t) {
  let w = 0;
  for (const cut of WHIPS) {
    const d = Math.abs(t - cut);
    if (d < 0.085) w = Math.max(w, 1 - d / 0.085);
  }
  return w * w;
}

// Micro impact flash strictly at Hero Impact Hitstop (21.500s) — never dark!
export function getImpactFlash(t) {
  if (t >= 21.495 && t < 21.66) {
    const u = (t - 21.495) / 0.165;
    return Math.exp(-u * 5.2) * 0.72;
  }
  return 0;
}

// 3-Phase Hero Impact Time Curve (21.40 -> 24.48s):
//   Phase 1 (21.40..21.50): fast drop approach
//   Phase 2 (21.50..21.59): HITSTOP freeze (0.09s)
//   Phase 3 (21.59..22.85): ultra-slow-mo (0.22x) -> accelerates to kinetic lateral slide (22.85..24.48)
function heroSimTime(t) {
  if (t <= 21.50) return 0;
  if (t <= 21.59) return 0.01; // Hitstop lock!
  if (t <= 22.85) return 0.01 + (t - 21.59) * 0.24;
  return 0.01 + 1.26 * 0.24 + (t - 22.85) * 0.92;
}

export function evaluateScene(t, state) {
  const {
    scene,
    camera,
    hemi,
    key,
    rim,
    fog,
    world,
    bikeMain,
    riderMain,
    bikePark,
    shelter,
    rainSys,
    spraySys,
    cutaway,
  } = state;

  // Default visibility reset
  world.group.visible = true;
  world.roadGroup.visible = true;
  world.polesGroup.visible = true;
  world.bldgGroup.visible = true;
  world.oilSheet.visible = true;
  world.warnArc.visible = false;
  bikeMain.root.visible = true;
  bikePark.root.visible = false;
  shelter.visible = false;
  rainSys.mesh.visible = true;
  spraySys.mesh.visible = true;
  cutaway.group.visible = false;
  cutaway.frontSlice.visible = true;
  cutaway.laserPlane.visible = false;
  cutaway.tireBlockPivot.visible = false;
  cutaway.ripplePlane.visible = false;

  // Default dusk lighting (rich blue-slate twilight with warm amber streetlight key & cyan rim — ZERO crushed black!)
  hemi.color.setHex(0xb8d2ee);
  hemi.groundColor.setHex(0x4a4339);
  hemi.intensity = 1.25;
  key.color.setHex(0xffdfa8);
  key.intensity = 2.35;
  key.position.set(8, 13, 9);
  rim.color.setHex(0x6bd5ff);
  rim.intensity = 1.35;
  rim.position.set(-7, 6, -8);
  scene.background.setHex(0x28384e);
  fog.color.setHex(0x2d3f57);
  fog.near = 14;
  fog.far = 54;

  // Reset bike defaults (both wheels, steering, kickstand, headlight & tail!)
  bikeMain.root.position.set(0, 0, 0);
  bikeMain.root.rotation.set(0, 0, 0);
  bikeMain.leanPivot.rotation.set(0, 0, 0);
  bikeMain.steerTurnGroup.rotation.y = 0;
  bikeMain.frontSpinGroup.rotation.x = 0;
  bikeMain.kickstand.visible = false;
  bikeMain.hazardMatL.color.setHex(0x3a2a10);
  bikeMain.hazardMatR.color.setHex(0x3a2a10);
  bikeMain.tailLightMat.color.setHex(0xff3b3b);
  bikeMain.tailGlowMat.opacity = 0.28;
  bikeMain.headBeamMat.opacity = 0.22;
  if (riderMain) riderMain.updatePose(0, 0, 0, Math.sin(t * 2.4));

  bikePark.kickstand.visible = false;

  // UI state packet
  const ui = {
    shotId: 's01a_hook_slip',
    hudAlpha: 0,
    hudText: '',
    hudTone: 'red',
    rainLens: 0,
    poreAlpha: 0,
    poreDry: 0,
    poreWash: 0,
    poreBuoy: 0,
    poreSlip: 0,
    buoyArrows: 0,
    washArrows: 0,
    slipBadge: 0,
    graphAlpha: 0,
    graphLocalT: 0,
    ctaAlpha: 0,
    ctaActive: 0,
    microNote: 0,
  };

  // Continuous forward road scrolling effect (moves road dash markings & streetlamps toward +Z camera!)
  const scrollRoad = (spd, tt) => {
    const off = (tt * spd) % 4.5;
    world.markGroup.position.z = off;
    world.polesGroup.position.z = (tt * spd) % 11.5;
    world.asphaltTex.color.offset.y = -(tt * spd) / 7.8;
    world.asphaltTex.rough.offset.y = -(tt * spd) / 7.8;
    world.asphaltTex.bump.offset.y = -(tt * spd) / 7.8;
    world.oilMat.uniforms.uScrollZ.value = -tt * spd * 0.45;
  };

  // =========================================================================
  // SHOT 1A (0.00 - 2.04s): HOOK IN MEDIAS RES — FULL Motorcycle Low-3/4 Oil Slip!
  // =========================================================================
  if (t < 2.04) {
    ui.shotId = 's01a_hook_slip';
    const u = t / 2.04;
    scrollRoad(2.8, t);
    bikeMain.spinGroup.rotation.x = -t * 5.2;
    bikeMain.frontSpinGroup.rotation.x = -t * 5.2;

    // Frame 0: ENTIRE sporty motorcycle leaning sharply into a lateral micro-slip + realistic counter-steer!
    const slipWave = Math.sin(u * Math.PI * 1.45) * 0.26 + (t > 0.88 ? Math.sin((t - 0.88) * 14) * 0.045 * Math.exp(-(t - 0.88) * 3) : 0);
    const lean = -0.26 + Math.sin(u * Math.PI * 1.1) * 0.05;
    bikeMain.root.position.set(slipWave, 0, 0);
    bikeMain.leanPivot.rotation.z = lean;
    bikeMain.root.rotation.y = -0.14 + slipWave * 0.24;
    bikeMain.steerTurnGroup.rotation.y = 0.16 - slipWave * 0.28; // realistic counter-steer into slip!
    // Rider micro-acting: weight counter-shift & helmet gaze leading 0.10s ahead into recovery path!
    if (riderMain) riderMain.updatePose(bikeMain.steerTurnGroup.rotation.y, 0.11 - slipWave * 0.18, -0.18 + slipWave * 0.32, Math.sin(t * 2.6));

    world.oilMat.uniforms.uTime.value = t;
    world.oilMat.uniforms.uIntensity.value = 0.92;
    world.oilMat.uniforms.uCenterGlow.value = 0.48;
    world.warnArc.visible = true;
    world.warnArc.position.set(slipWave, 0.022, 0.05);
    world.warnArcMat.opacity = smooth(0.68, 1.05, t) * (0.48 + 0.22 * Math.sin(t * 16));

    rainSys.update(t, 0.36, 0.55, false);
    spraySys.update(t, slipWave, 'oil', 0.72, 0.45);

    // Low rear-right 3/4 dynamic tracking framed so 100% of the ENTIRE motorcycle fits inside 9:16!
    const camShake = t > 0.86 && t < 1.35 ? Math.sin(t * 48) * 0.018 * (1 - (t - 0.86) / 0.49) : 0;
    camera.fov = 46;
    camera.position.set(lerp(3.15, 2.55, u) + camShake, lerp(1.18, 1.30, u), lerp(4.65, 3.85, u));
    camera.lookAt(slipWave * 0.5, 0.82, -1.05);

    ui.hudAlpha = smooth(0.18, 0.48, t) * (1 - smooth(1.88, 2.04, t));
    ui.hudText = 'ASPAL BASAH · FILM OLI';
    ui.hudTone = 'red';
    ui.rainLens = 0.55;
    ui.microNote = 0.55;
  }
  // =========================================================================
  // SHOT 1B (2.04 - 3.45s): Dynamic Front-3/4 FULL Bike — Heavy Rain Stability!
  // =========================================================================
  else if (t < 3.45) {
    ui.shotId = 's01b_heavy_rain';
    const lt = t - 2.04;
    const u = lt / 1.41;
    scrollRoad(8.4, t);
    bikeMain.spinGroup.rotation.x = -t * 14.5;
    bikeMain.frontSpinGroup.rotation.x = -t * 14.5;
    bikeMain.root.position.set(0, 0, 0);
    bikeMain.leanPivot.rotation.z = -0.02;
    bikeMain.root.rotation.y = 0;
    bikeMain.steerTurnGroup.rotation.y = 0;
    bikeMain.headBeamMat.opacity = 0.34;
    if (riderMain) riderMain.updatePose(0, 0.02, 0.0, Math.sin(t * 3.0));

    scene.background.setHex(0x23384d);
    fog.color.setHex(0x294158);
    rim.color.setHex(0x4beaff);
    rim.intensity = 1.85;
    world.oilMat.uniforms.uIntensity.value = 0.10;

    rainSys.update(t, 1.0, 1.65, true);
    spraySys.update(t, 0, 'heavy', 1.0, 1.0);

    // Hero front-left 3/4 diagonal showing full bike, headlight piercing rainstorm & BOTH wheels planted!
    camera.fov = 46;
    camera.position.set(lerp(-3.35, -2.75, u), lerp(1.42, 1.24, u), lerp(-6.15, -5.45, u));
    camera.lookAt(0, 0.84, -1.05);

    ui.hudAlpha = smooth(0.08, 0.28, lt) * (1 - smooth(1.22, 1.41, lt));
    ui.hudText = 'HUJAN DERAS · TERBILAS BERSIH';
    ui.hudTone = 'cyan';
    ui.rainLens = 0.85;
  }
  // =========================================================================
  // SHOT 1C (3.45 - 5.42s): Rear-Left 3/4 FULL Bike — First 10 Min Drizzle Slip!
  // =========================================================================
  else if (t < 5.42) {
    ui.shotId = 's01c_drizzle_return';
    const lt = t - 3.45;
    const u = lt / 1.97;
    scrollRoad(3.6, t);
    bikeMain.spinGroup.rotation.x = -t * 6.8;
    bikeMain.frontSpinGroup.rotation.x = -t * 6.8;

    const wiggle = Math.sin(u * Math.PI * 3.1) * 0.24 * smooth(0.08, 0.45, u);
    bikeMain.root.position.set(wiggle, 0, 0);
    bikeMain.leanPivot.rotation.z = -0.18 - Math.cos(u * Math.PI * 3.1) * 0.08;
    bikeMain.root.rotation.y = wiggle * 0.40;
    bikeMain.steerTurnGroup.rotation.y = -wiggle * 0.55; // sharp counter-steer wobble!
    if (riderMain) riderMain.updatePose(bikeMain.steerTurnGroup.rotation.y, 0.08 + wiggle * 0.22, wiggle * 0.55, Math.sin(t * 2.8));

    world.oilMat.uniforms.uTime.value = t;
    world.oilMat.uniforms.uIntensity.value = 0.96;
    world.oilMat.uniforms.uCenterGlow.value = 0.62;
    world.warnArc.visible = true;
    world.warnArc.position.set(wiggle, 0.022, 0);
    world.warnArcMat.opacity = 0.65 + 0.25 * Math.sin(t * 18);

    rainSys.update(t, 0.34, 0.58, false);
    spraySys.update(t, wiggle, 'oil', 0.60, 0.55);

    // Rear-left 3/4 diagonal framing entire wobbling bike + counter-steering front fork & mirrors!
    camera.fov = 46;
    camera.position.set(lerp(-3.05, -2.45, u), lerp(1.26, 1.08, u), lerp(4.35, 3.65, u));
    camera.lookAt(wiggle * 0.40, 0.80, -1.00);

    ui.hudAlpha = smooth(0.08, 0.30, lt) * (1 - smooth(1.78, 1.97, lt));
    ui.hudText = '10 MENIT PERTAMA GERIMIS!';
    ui.hudTone = 'red';
    ui.rainLens = 0.48;
  }
  // =========================================================================
  // SHOT 2 (5.42 - 8.28s): Orbit Sweeping Full Motorcycle Profile -> Rear Tread Macro!
  // =========================================================================
  else if (t < 8.28) {
    ui.shotId = 's02_tread_compare';
    const lt = t - 5.42;
    const u = lt / 2.86;
    scrollRoad(4.4, t);
    bikeMain.spinGroup.rotation.x = -t * 7.5;
    bikeMain.frontSpinGroup.rotation.x = -t * 7.5;
    bikeMain.leanPivot.rotation.z = Math.sin(u * Math.PI * 1.4) * 0.14;
    bikeMain.steerTurnGroup.rotation.y = -Math.sin(u * Math.PI * 1.4) * 0.12;
    if (riderMain) riderMain.updatePose(bikeMain.steerTurnGroup.rotation.y, -Math.sin(u * Math.PI * 1.4) * 0.09, Math.sin(u * Math.PI * 1.4) * 0.16, Math.sin(t * 2.4));
    world.oilMat.uniforms.uTime.value = t;
    world.oilMat.uniforms.uIntensity.value = 1.05;

    world.warnArc.visible = true;
    world.warnArcMat.opacity = smooth(6.5, 7.0, t) * (0.42 + 0.2 * Math.sin(t * 12));

    rainSys.update(t, 0.36, 0.65, false);
    spraySys.update(t, 0, 'oil', 0.48, 0.65);

    // Sweeps from full motorcycle 3/4 showcase into crisp rear tire & rotor macro!
    const sweep = smooth(0, 1, u);
    const ang = lerp(0.82, 0.24, sweep);
    const rad = lerp(6.05, 2.65, sweep);
    camera.fov = lerp(46, 38, sweep);
    camera.position.set(Math.sin(ang) * rad, lerp(1.52, 0.84, sweep), Math.cos(ang) * rad - lerp(1.08, 0.0, sweep));
    camera.lookAt(0, lerp(0.84, 0.50, sweep), lerp(-1.05, 0.0, sweep));

    ui.hudAlpha = smooth(0.15, 0.45, lt) * (1 - smooth(2.6, 2.86, lt));
    ui.hudText = 'ALUR BAN vs SELAPUT TIPIS';
    ui.hudTone = 'gold';
    ui.rainLens = 0.35;
  }
  // =========================================================================
  // SHOT 3A (8.28 - 10.12s): Diegetic Red Laser Asphalt Slice!
  // =========================================================================
  else if (t < 10.12) {
    ui.shotId = 's03a_laser_slice';
    const lt = t - 8.28;
    const u = lt / 1.84;

    // Warm dry late-afternoon transition — hide street roadGroup so FULL cross-section face is crystal clear!
    scene.background.setHex(0x2a3646);
    fog.color.setHex(0x2f3e50);
    key.color.setHex(0xffe0b2);
    key.intensity = 2.65;
    hemi.intensity = 1.48;
    world.roadGroup.visible = false;
    world.polesGroup.visible = false;
    world.bldgGroup.visible = false;
    world.oilSheet.visible = false;
    bikeMain.root.visible = false;
    rainSys.mesh.visible = false;
    spraySys.mesh.visible = false;

    cutaway.group.visible = true;
    cutaway.frontSlice.visible = true;
    cutaway.laserPlane.visible = true;
    cutaway.waterPlane.visible = false;
    cutaway.oilCrest.visible = false;
    cutaway.crestFilm.visible = false;
    cutaway.drizzleDrops.forEach((d) => { d.visible = false; });

    // Front slice peels downward smoothly as laser scans straight across revealing all 3 stone valleys!
    const cutP = smooth(0.22, 1.35, lt);
    cutaway.frontSlice.position.y = -1.10 - cutP * 2.55;
    cutaway.frontSlice.position.z = 0.96 + cutP * 0.65;
    cutaway.laserPlane.position.y = lerp(0.45, -1.35, cutP);
    cutaway.laserMat.uniforms.uTime.value = t;
    cutaway.laserMat.uniforms.uOpacity.value = Math.sin(clamp(cutP) * Math.PI) * 1.25;

    cutaway.oilDrops.forEach((d) => {
      d.scale.setScalar(1.0);
      d.position.set(d.userData.x0, d.userData.y0, d.userData.z);
    });

    camera.fov = 38;
    camera.position.set(lerp(1.95, 0.55, u), lerp(1.55, 0.36, u), lerp(7.6, 6.4, u));
    camera.lookAt(0, -0.45, 0);

    ui.poreAlpha = smooth(0.55, 0.9, lt);
    ui.poreDry = smooth(0.55, 0.9, lt);
  }
  // =========================================================================
  // SHOT 3B (10.12 - 12.42s): Macro Zoom-Through Into Dry Asphalt Pores
  // =========================================================================
  else if (t < 12.42) {
    ui.shotId = 's03b_dry_pores';
    const lt = t - 10.12;
    const u = lt / 2.30;

    scene.background.setHex(0x253242);
    fog.color.setHex(0x283648);
    world.roadGroup.visible = false;
    world.polesGroup.visible = false;
    world.bldgGroup.visible = false;
    world.oilSheet.visible = false;
    bikeMain.root.visible = false;
    rainSys.mesh.visible = false;
    spraySys.mesh.visible = false;

    cutaway.group.visible = true;
    cutaway.frontSlice.visible = false;
    cutaway.waterPlane.visible = false;
    cutaway.oilCrest.visible = false;
    cutaway.crestFilm.visible = false;
    cutaway.drizzleDrops.forEach((d) => { d.visible = false; });

    cutaway.oilDrops.forEach((d, idx) => {
      const bob = Math.sin(t * 2.2 + idx) * 0.008;
      d.position.set(d.userData.x0, d.userData.y0 + bob, d.userData.z);
      d.scale.setScalar(1.0 + 0.1 * smooth(0.2, 1.4, lt));
    });

    camera.fov = 36;
    camera.position.set(lerp(0.55, -0.38, u), lerp(0.32, 0.06, u), lerp(6.3, 5.2, u));
    camera.lookAt(lerp(0, -0.1, u), -0.36, 0.1);

    ui.poreAlpha = 1;
    ui.poreDry = 1 - smooth(2.05, 2.30, lt);
  }
  // =========================================================================
  // SHOT 4A (12.42 - 17.50s): Macro Pore Drizzle Fill ("belum cukup deras membilas")
  // =========================================================================
  else if (t < 17.50) {
    ui.shotId = 's04a_drizzle_fill';
    const lt = t - 12.42;
    const u = lt / 5.08;

    // Cooler overcast slate shift — hide street roadGroup so FULL pore valleys fill visibly!
    scene.background.setHex(0x213144);
    fog.color.setHex(0x25374d);
    rim.color.setHex(0x52e6ff);
    rim.intensity = 1.65;
    world.roadGroup.visible = false;
    world.polesGroup.visible = false;
    world.bldgGroup.visible = false;
    world.oilSheet.visible = false;
    bikeMain.root.visible = false;
    rainSys.mesh.visible = false;
    spraySys.mesh.visible = false;

    cutaway.group.visible = true;
    cutaway.frontSlice.visible = false;
    cutaway.waterPlane.visible = true;
    cutaway.oilCrest.visible = false;
    cutaway.crestFilm.visible = false;

    cutaway.drizzleDrops.forEach((d) => {
      d.visible = true;
      const cy = ((lt * d.userData.spd + d.userData.phase) % 1.0);
      const y = lerp(2.1, -0.36, cy * cy);
      d.position.set(d.userData.x, y, 0.34);
    });

    const fill = smooth(0.35, 4.4, lt);
    cutaway.waterPlane.scale.y = lerp(0.10, 0.68, fill);
    cutaway.waterPlane.position.y = lerp(-0.62, -0.42, fill);
    cutaway.waterMat.uniforms.uTime.value = t;
    cutaway.waterMat.uniforms.uOpacity.value = 0.80;
    cutaway.waterMat.uniforms.uOilTint.value = 0.0;

    cutaway.oilDrops.forEach((d, idx) => {
      const lift = smooth(2.2, 5.08, lt) * 0.16;
      const wob = Math.sin(t * 3.1 + idx * 1.2) * 0.015;
      d.scale.setScalar(1.0);
      d.position.set(d.userData.x0 + wob, d.userData.y0 + lift, d.userData.z);
    });

    // Dynamic 2-angle camera inside s04a so NO >3s static hold!
    //   12.42 - 15.10s: side cutaway medium as drizzle accumulates
    //   15.10 - 17.50s: sharper angled 3/4 macro showing tall peaks blocking weak horizontal wash!
    if (lt < 2.68) {
      const u1 = lt / 2.68;
      camera.fov = 36;
      camera.position.set(lerp(-0.48, 0.22, u1), lerp(0.40, 0.14, u1), lerp(6.05, 5.15, u1));
      camera.lookAt(0, -0.28, 0.14);
    } else {
      const u2 = (lt - 2.68) / 2.40;
      camera.fov = 34;
      camera.position.set(lerp(-1.35, 0.85, u2), lerp(0.68, 0.20, u2), lerp(4.45, 4.75, u2));
      camera.lookAt(0, -0.24, 0.12);
    }

    ui.poreAlpha = 1;
    ui.poreWash = smooth(2.45, 2.85, lt) * (1 - smooth(4.7, 5.08, lt));
    ui.washArrows = smooth(2.55, 3.0, lt) * (0.6 + 0.4 * Math.sin(lt * 7)) * (1 - smooth(4.7, 5.08, lt));
  }
  // =========================================================================
  // SHOT 4B (17.50 - 21.40s): Backlit X-Ray Fluid Buoyancy (0,88 vs 1,00 g/cm³)!
  // =========================================================================
  else if (t < 21.40) {
    ui.shotId = 's04b_buoyancy_xray';
    const lt = t - 17.50;
    const u = lt / 3.90;

    scene.background.setHex(0x1b2a3c);
    fog.color.setHex(0x203146);
    rim.color.setHex(0x38e8ff);
    rim.intensity = 1.95;
    world.roadGroup.visible = false;
    world.polesGroup.visible = false;
    world.bldgGroup.visible = false;
    world.oilSheet.visible = false;
    bikeMain.root.visible = false;
    rainSys.mesh.visible = false;
    spraySys.mesh.visible = false;

    cutaway.group.visible = true;
    cutaway.frontSlice.visible = false;
    cutaway.waterPlane.visible = true;
    cutaway.oilCrest.visible = true;
    cutaway.crestFilm.visible = true;

    cutaway.drizzleDrops.forEach((d) => {
      d.visible = true;
      const cy = ((t * d.userData.spd * 0.72 + d.userData.phase) % 1.0);
      d.position.set(d.userData.x, lerp(1.9, -0.25, cy * cy), 0.30);
    });

    const wFill = smooth(0.0, 2.5, lt);
    cutaway.waterPlane.scale.y = lerp(0.68, 1.08, wFill);
    cutaway.waterPlane.position.y = lerp(-0.42, -0.28, wFill);
    cutaway.waterMat.uniforms.uTime.value = t;
    cutaway.waterMat.uniforms.uOpacity.value = 0.86;

    const rise = smooth(0.45, 3.05, lt);
    cutaway.oilDrops.forEach((d, idx) => {
      const dr = easeOutCubic(clamp((lt - 0.35 - (idx % 5) * 0.08) / 2.2));
      const y = lerp(d.userData.y0 + 0.16, d.userData.y1, dr);
      const x = lerp(d.userData.x0, d.userData.x1, dr);
      d.scale.set(lerp(1.0, 1.85, dr), lerp(1.0, 0.42, dr), lerp(1.0, 1.35, dr));
      d.position.set(x, y, d.userData.z);
    });

    cutaway.oilCrest.position.y = lerp(-0.18, 0.11, rise);
    cutaway.oilCrestMat.uniforms.uTime.value = t;
    cutaway.oilCrestMat.uniforms.uOpacity.value = lerp(0.18, 0.94, rise);
    cutaway.crestFilmMat.uniforms.uTime.value = t;
    cutaway.crestFilmMat.uniforms.uIntensity.value = lerp(0.25, 1.35, rise);
    cutaway.crestFilmMat.uniforms.uCenterGlow.value = 0.85;

    camera.fov = 36;
    camera.position.set(lerp(0.35, -0.18, u), lerp(0.18, 0.42, u), lerp(5.1, 5.4, u));
    camera.lookAt(0, lerp(-0.22, -0.04, u), 0.14);

    ui.poreAlpha = 1;
    ui.poreBuoy = smooth(0.15, 0.55, lt) * (1 - smooth(3.65, 3.90, lt));
    ui.buoyArrows = smooth(0.55, 0.95, lt) * (1 - smooth(3.0, 3.55, lt));
  }
  // =========================================================================
  // SHOT 5 (21.40 - 24.48s): HERO IMPACT ECU — Hitstop + Hydro-Oil Lateral Slide!
  // =========================================================================
  else if (t < 24.48) {
    ui.shotId = 's05_hero_impact';
    const simT = heroSimTime(t);
    const inHitstop = t >= 21.50 && t <= 21.59;
    const isSlow = t > 21.59 && t < 22.85;
    const slowScale = isSlow ? 0.24 : 1.0;

    scene.background.setHex(0x1b2838);
    fog.color.setHex(0x203044);
    rim.color.setHex(0xffd147);
    rim.intensity = 1.75;
    world.roadGroup.visible = false;
    world.polesGroup.visible = false;
    world.bldgGroup.visible = false;
    world.oilSheet.visible = false;
    bikeMain.root.visible = false;
    rainSys.mesh.visible = false;
    spraySys.mesh.visible = false;

    cutaway.group.visible = true;
    cutaway.frontSlice.visible = false;
    cutaway.waterPlane.visible = true;
    cutaway.oilCrest.visible = true;
    cutaway.crestFilm.visible = true;
    cutaway.tireBlockPivot.visible = true;
    cutaway.ripplePlane.visible = true;
    cutaway.drizzleDrops.forEach((d) => { d.visible = false; });

    cutaway.waterPlane.scale.y = 1.08;
    cutaway.waterPlane.position.y = -0.28;
    cutaway.waterMat.uniforms.uTime.value = t;
    cutaway.oilCrest.position.y = 0.11;
    cutaway.oilCrestMat.uniforms.uTime.value = t;
    cutaway.oilCrestMat.uniforms.uOpacity.value = 0.96;
    cutaway.crestFilmMat.uniforms.uTime.value = t;
    cutaway.crestFilmMat.uniforms.uIntensity.value = 1.45;
    cutaway.crestFilmMat.uniforms.uCenterGlow.value = 1.0;

    cutaway.oilDrops.forEach((d) => {
      d.scale.set(1.9, 0.36, 1.35);
      d.position.set(d.userData.x1, d.userData.y1, d.userData.z);
    });

    let ty, tx = 0, rotZ = 0, sy = 1, sx = 1;
    if (t < 21.50) {
      const a = easeInCubic((t - 21.40) / 0.10);
      ty = lerp(1.28, 0.28, a);
    } else if (inHitstop) {
      ty = 0.26;
      sy = 0.87;
      sx = 1.09;
    } else {
      const slideU = clamp(simT / 1.45);
      tx = slideU * 2.15;
      ty = 0.27 + Math.sin(simT * 9.0) * 0.015;
      rotZ = -slideU * 0.11;
      const bounce = Math.exp(-(t - 21.59) * 9.0);
      sy = 1 - bounce * 0.13;
      sx = 1 + bounce * 0.08;
    }
    cutaway.tireBlockPivot.position.set(tx, ty, 0.24);
    cutaway.tireBlockPivot.rotation.set(0, 0, rotZ);
    cutaway.tireBlockPivot.scale.set(sx, sy, 1);

    const ripU = clamp(simT / 1.15);
    cutaway.rippleMat.uniforms.uProgress.value = ripU;
    cutaway.rippleMat.uniforms.uOpacity.value = t >= 21.50 ? (1 - ripU * 0.65) * 0.96 : 0;
    cutaway.ripplePlane.position.x = tx * 0.35;

    const gEff = 4.2 * slowScale * slowScale;
    cutaway.bubbles.forEach((b) => {
      if (t < 21.51) { b.visible = false; return; }
      const bt = simT - b.userData.delay;
      if (bt <= 0 || bt > 1.8) { b.visible = false; return; }
      b.visible = true;
      const bx = b.userData.x0 + b.userData.dir * b.userData.vx * bt;
      const by = Math.max(0.18, 0.22 + b.userData.vy * bt - 0.5 * gEff * bt * bt);
      const bz = 0.32 + b.userData.vz * bt;
      b.position.set(bx, by, bz);
      const sc = 0.8 + Math.min(0.6, bt * 1.4);
      b.scale.setScalar(sc * Math.max(0.05, 1 - bt / 1.8));
    });

    const shake = t >= 21.50 && t < 21.95 ? Math.sin(t * 72) * 0.055 * Math.exp(-(t - 21.50) * 7.5) : 0;
    camera.fov = 38;
    camera.position.set(tx * 0.25 + shake, 0.65 - shake * 0.4, lerp(5.95, 6.25, (t - 21.40) / 3.08));
    camera.lookAt(tx * 0.28, 0.02, 0.16);

    ui.slipBadge = smooth(21.62, 21.95, t) * (1 - smooth(24.22, 24.48, t));
  }
  // =========================================================================
  // SHOT 6 (24.48 - 27.58s): EDITORIAL /graph — Friction Coefficient (µ) Plunge!
  // =========================================================================
  else if (t < 27.58) {
    ui.shotId = 's06_friction_graph';
    world.group.visible = false;
    bikeMain.root.visible = false;
    rainSys.mesh.visible = false;
    spraySys.mesh.visible = false;
    ui.graphAlpha = 1;
    ui.graphLocalT = t - 24.48;
  }
  // =========================================================================
  // SHOT 7 (27.58 - 32.20s): LOW HERO DUAL-CHOICE OTS — Debate CTA!
  // =========================================================================
  else {
    ui.shotId = 's07_cta_debate';
    const lt = t - 27.58;
    const u = lt / 4.62;

    scene.background.setHex(0x27364b);
    fog.color.setHex(0x2c3c52);
    hemi.intensity = 1.32;
    key.color.setHex(0xffdfa6);
    key.intensity = 2.4;
    rim.color.setHex(0x52dcff);
    rim.intensity = 1.4;

    // Grounded dusk street — TWO FULL motorcycles clearly framed between shelter posts inside 9:16!
    scrollRoad(2.0, t);
    world.oilMat.uniforms.uTime.value = t;
    world.oilMat.uniforms.uIntensity.value = 0.54;
    world.oilMat.uniforms.uCenterGlow.value = 0.26;

    shelter.visible = true;
    shelter.position.set(-1.38, 0, -2.05);

    // Left FULL parked bike (TIM A: MENEPI DULU) sitting flush on concrete pad y=0.14 on kickstand!
    bikePark.root.visible = true;
    bikePark.root.position.set(-1.30, 0.14, -1.05);
    bikePark.root.rotation.y = 0.18;
    bikePark.leanPivot.rotation.z = 0.14;
    bikePark.steerTurnGroup.rotation.y = 0.22; // parked handlebar lock!
    bikePark.kickstand.visible = true;
    const blink = Math.floor(t * 2.2) % 2 === 0;
    bikePark.hazardMatL.color.setHex(blink ? 0xffbb2e : 0x4a3410);
    bikePark.hazardMatR.color.setHex(blink ? 0xffbb2e : 0x4a3410);
    bikePark.tailLightMat.color.setHex(0xe83030);
    bikePark.tailGlowMat.opacity = 0.22;
    bikePark.headBeamMat.opacity = 0.08;

    // Right FULL steady rolling bike (TIM B: LANJUT PELAN?) moving cleanly forward with bright headlight cone!
    bikeMain.root.visible = true;
    bikeMain.root.position.set(1.18, 0, lerp(0.15, -1.85, u));
    bikeMain.root.rotation.y = -0.05;
    bikeMain.leanPivot.rotation.z = -0.02;
    bikeMain.steerTurnGroup.rotation.y = 0;
    bikeMain.spinGroup.rotation.x = -t * 5.2;
    bikeMain.frontSpinGroup.rotation.x = -t * 5.2;
    bikeMain.tailGlowMat.opacity = 0.44;
    bikeMain.headBeamMat.opacity = 0.28;
    if (riderMain) riderMain.updatePose(0, 0.01, -0.05 + Math.sin(lt * 1.4) * 0.08, Math.sin(t * 2.2));

    rainSys.update(t, 0.42, 0.65, false);
    spraySys.mesh.visible = true;
    spraySys.update(t, 1.18, 'drizzle', 0.40, 0.65);
    spraySys.mesh.position.z = lerp(0.15, -1.85, u);

    camera.fov = 48;
    camera.position.set(lerp(0.18, 0.08, u), lerp(2.15, 1.92, u), lerp(7.75, 7.15, u));
    camera.lookAt(-0.08, 0.95, -1.65);

    ui.ctaAlpha = smooth(0.18, 0.55, lt);
    // Highlight TIM A on "menepi dulu" (29.98-30.60) & TIM B on "lanjut pelan?" (31.10-32.20)
    if (t >= 29.85 && t < 30.88) ui.ctaActive = 1;
    else if (t >= 30.98) ui.ctaActive = 2;
  }

  camera.updateProjectionMatrix();
  return ui;
}
