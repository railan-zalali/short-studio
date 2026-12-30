// Deterministic camera & physics choreography for Hari 04 (Aspal Gerimis — v3 True Infinite Loop).
// Pure function of t: ZERO frame-to-frame mutable randomness, ZERO dip-to-black,
// Frame N-1 (t=28.4667s) flows directly into Frame 0 (t=0.000s) with v != 0!

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const smooth = (a, b, t) => {
  const u = clamp((t - a) / (b - a));
  return u * u * (3 - 2 * u);
};
export const easeOutCubic = (u) => 1 - Math.pow(1 - clamp(u), 3);
export const easeInCubic = (u) => Math.pow(clamp(u), 3);

const DURATION = 28.5;

// Kinetic whip cuts ONLY on scene transitions (<= 0.11s, NEVER at loop seam 28.50 -> 0.00!)
const WHIPS = [2.24, 5.66, 8.20, 12.50, 21.70, 24.48];
export function getWhipAmount(t) {
  let w = 0;
  for (const cut of WHIPS) {
    const d = Math.abs(t - cut);
    if (d < 0.085) w = Math.max(w, 1 - d / 0.085);
  }
  return w * w;
}

// Micro impact flash strictly at Hero Impact Hitstop (18.865s) — never dark!
export function getImpactFlash(t) {
  if (t >= 18.86 && t < 19.03) {
    const u = (t - 18.86) / 0.17;
    return Math.exp(-u * 5.2) * 0.72;
  }
  return 0;
}

// 3-Phase Hero Impact Time Curve (18.76 -> 21.70s):
//   Phase 1 (18.76..18.865): fast drop approach (during 95 ms Vacuum Beat 18.77-18.865)
//   Phase 2 (18.865..18.955): HITSTOP freeze (0.09s)
//   Phase 3 (18.955..20.30): ultra-slow-mo (0.24x) -> accelerates into lateral slide (20.30..21.70)
function heroSimTime(t) {
  if (t <= 18.865) return 0;
  if (t <= 18.955) return 0.01; // Hitstop lock!
  if (t <= 20.30) return 0.01 + (t - 18.955) * 0.24;
  return 0.01 + 1.345 * 0.24 + (t - 20.30) * 0.96;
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

  // Default dusk lighting (rich slate twilight with warm amber streetlight key & cyan rim)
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

  // Reset bike defaults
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
    ctaPop: 0,
    microNote: 0,
  };

  // Continuous forward road scrolling (supports negative phase tt for exact Frame N-1 -> Frame 0 match!)
  const scrollRoad = (spd, tt) => {
    const posMod = (val, mod) => ((val % mod) + mod) % mod;
    world.markGroup.position.z = posMod(tt * spd, 4.5);
    world.polesGroup.position.z = posMod(tt * spd, 11.5);
    world.asphaltTex.color.offset.y = -(tt * spd) / 7.8;
    world.asphaltTex.rough.offset.y = -(tt * spd) / 7.8;
    world.asphaltTex.bump.offset.y = -(tt * spd) / 7.8;
    world.oilMat.uniforms.uScrollZ.value = -tt * spd * 0.45;
  };

  // =========================================================================
  // SHOT 1A (0.00 - 2.24s): HOOK IN MEDIAS RES — "Gerimis tipis, lebih mematikan."
  // Frame 0 is our exact Motion Match-Cut loop target!
  // =========================================================================
  if (t < 2.24) {
    ui.shotId = 's01a_hook_slip';
    const u = t / 2.24;
    scrollRoad(2.8, t);
    bikeMain.spinGroup.rotation.x = -t * 5.2;
    bikeMain.frontSpinGroup.rotation.x = -t * 5.2;

    const slipWave = Math.sin(u * Math.PI * 1.45) * 0.25 + (t > 0.85 ? Math.sin((t - 0.85) * 14) * 0.045 * Math.exp(-(t - 0.85) * 3) : 0);
    const lean = -0.26 + Math.sin(u * Math.PI * 1.1) * 0.05;
    bikeMain.root.position.set(slipWave, 0, 0);
    bikeMain.leanPivot.rotation.z = lean;
    bikeMain.root.rotation.y = -0.14 + slipWave * 0.24;
    bikeMain.steerTurnGroup.rotation.y = 0.16 - slipWave * 0.28;
    if (riderMain) riderMain.updatePose(bikeMain.steerTurnGroup.rotation.y, 0.11 - slipWave * 0.18, -0.18 + slipWave * 0.32, Math.sin(t * 2.6));

    world.oilMat.uniforms.uTime.value = t;
    world.oilMat.uniforms.uIntensity.value = 0.92;
    world.oilMat.uniforms.uCenterGlow.value = 0.48;
    world.warnArc.visible = true;
    world.warnArc.position.set(slipWave, 0.022, 0.05);
    world.warnArcMat.opacity = smooth(0.55, 0.92, t) * (0.48 + 0.22 * Math.sin(t * 16));

    rainSys.update(t, 0.36, 0.55, false);
    spraySys.update(t, slipWave, 'oil', 0.72, 0.45);

    const camShake = t > 0.82 && t < 1.32 ? Math.sin(t * 48) * 0.018 * (1 - (t - 0.82) / 0.50) : 0;
    camera.fov = 46;
    camera.position.set(lerp(3.15, 2.52, u) + camShake, lerp(1.18, 1.30, u), lerp(4.65, 3.82, u));
    camera.lookAt(slipWave * 0.5, 0.82, -1.05);

    ui.hudAlpha = smooth(0.18, 0.46, t) * (1 - smooth(2.04, 2.24, t));
    ui.hudText = 'ASPAL BASAH · FILM OLI';
    ui.hudTone = 'red';
    ui.rainLens = 0.55;
    ui.microNote = 0.55;
  }
  // =========================================================================
  // SHOT 1B (2.24 - 5.66s): Dynamic Front-Left 3/4 FULL Bike — Heavy Rain Stability!
  // "Jalan aspal paling licin justru bukan saat hujan deras,"
  // =========================================================================
  else if (t < 5.66) {
    ui.shotId = 's01b_heavy_rain';
    const lt = t - 2.24;
    const u = lt / 3.42;
    scrollRoad(8.4, t);
    bikeMain.spinGroup.rotation.x = -t * 14.5;
    bikeMain.frontSpinGroup.rotation.x = -t * 14.5;
    bikeMain.root.position.set(0, 0, 0);
    bikeMain.leanPivot.rotation.z = -0.02 + Math.sin(u * Math.PI) * 0.03;
    bikeMain.root.rotation.y = 0;
    bikeMain.steerTurnGroup.rotation.y = 0;
    bikeMain.headBeamMat.opacity = 0.36;
    if (riderMain) riderMain.updatePose(0, 0.02, Math.sin(u * Math.PI) * 0.08, Math.sin(t * 3.0));

    scene.background.setHex(0x23384d);
    fog.color.setHex(0x294158);
    rim.color.setHex(0x4beaff);
    rim.intensity = 1.85;
    world.oilMat.uniforms.uIntensity.value = 0.10;

    rainSys.update(t, 1.0, 1.65, true);
    spraySys.update(t, 0, 'heavy', 1.0, 1.0);

    // Subtle 2-beat framing push keeping 100% of sculpted headlight, helmet & tires cleanly framed!
    if (lt < 1.85) {
      const u1 = lt / 1.85;
      camera.fov = 46;
      camera.position.set(lerp(-3.55, -2.92, u1), lerp(1.48, 1.30, u1), lerp(-6.35, -5.65, u1));
      camera.lookAt(0, 0.88, -1.05);
    } else {
      const u2 = (lt - 1.85) / 1.57;
      camera.fov = 45;
      camera.position.set(lerp(-2.82, -2.30, u2), lerp(1.28, 1.12, u2), lerp(-5.58, -5.05, u2));
      camera.lookAt(0, 0.86, -1.12);
    }

    ui.hudAlpha = smooth(0.10, 0.32, lt) * (1 - smooth(3.18, 3.42, lt));
    ui.hudText = 'HUJAN DERAS · TERBILAS BERSIH';
    ui.hudTone = 'cyan';
    ui.rainLens = 0.85;
  }
  // =========================================================================
  // SHOT 1C (5.66 - 8.20s): Rear-Left 3/4 FULL Bike — First 10 Min Drizzle Slip!
  // "tapi sepuluh menit pertama gerimis."
  // =========================================================================
  else if (t < 8.20) {
    ui.shotId = 's01c_drizzle_return';
    const lt = t - 5.66;
    const u = lt / 2.54;
    scrollRoad(3.6, t);
    bikeMain.spinGroup.rotation.x = -t * 6.8;
    bikeMain.frontSpinGroup.rotation.x = -t * 6.8;

    const wiggle = Math.sin(u * Math.PI * 3.1) * 0.24 * smooth(0.08, 0.42, u);
    bikeMain.root.position.set(wiggle, 0, 0);
    bikeMain.leanPivot.rotation.z = -0.18 - Math.cos(u * Math.PI * 3.1) * 0.08;
    bikeMain.root.rotation.y = wiggle * 0.40;
    bikeMain.steerTurnGroup.rotation.y = -wiggle * 0.55;
    if (riderMain) riderMain.updatePose(bikeMain.steerTurnGroup.rotation.y, 0.08 + wiggle * 0.22, wiggle * 0.55, Math.sin(t * 2.8));

    world.oilMat.uniforms.uTime.value = t;
    world.oilMat.uniforms.uIntensity.value = 0.96;
    world.oilMat.uniforms.uCenterGlow.value = 0.62;
    world.warnArc.visible = true;
    world.warnArc.position.set(wiggle, 0.022, 0);
    world.warnArcMat.opacity = 0.65 + 0.25 * Math.sin(t * 18);

    rainSys.update(t, 0.34, 0.58, false);
    spraySys.update(t, wiggle, 'oil', 0.60, 0.55);

    const sweep = smooth(0, 1, u);
    camera.fov = lerp(46, 40, sweep);
    camera.position.set(lerp(-3.12, -2.18, sweep), lerp(1.30, 0.98, sweep), lerp(4.45, 3.25, sweep));
    camera.lookAt(wiggle * 0.35, lerp(0.84, 0.66, sweep), lerp(-1.00, -0.45, sweep));

    ui.hudAlpha = smooth(0.08, 0.30, lt) * (1 - smooth(2.30, 2.54, lt));
    ui.hudText = '10 MENIT PERTAMA GERIMIS!';
    ui.hudTone = 'red';
    ui.rainLens = 0.48;
  }
  // =========================================================================
  // SHOT 2 (8.20 - 10.05s): Diegetic Red Laser Asphalt Slice!
  // "Selama cuaca kering," -> "pori..."
  // =========================================================================
  else if (t < 10.05) {
    ui.shotId = 's02_laser_slice';
    const lt = t - 8.20;
    const u = lt / 1.85;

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

    const cutP = smooth(0.20, 1.32, lt);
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

    ui.poreAlpha = smooth(0.50, 0.85, lt);
    ui.poreDry = smooth(0.50, 0.85, lt);
  }
  // =========================================================================
  // SHOT 3 (10.05 - 12.50s): Macro Zoom-Through Into Dry Asphalt Pores!
  // "pori aspal menimbun oli mesin dan debu karet ban."
  // =========================================================================
  else if (t < 12.50) {
    ui.shotId = 's03_dry_pores';
    const lt = t - 10.05;
    const u = lt / 2.45;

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
    camera.position.set(lerp(0.55, -0.42, u), lerp(0.32, 0.06, u), lerp(6.3, 5.15, u));
    camera.lookAt(lerp(0, -0.1, u), -0.36, 0.1);

    ui.poreAlpha = 1;
    ui.poreDry = 1 - smooth(2.15, 2.45, lt);
  }
  // =========================================================================
  // SHOT 4A (12.50 - 15.80s): Macro Pore Drizzle Fill!
  // "Begitu rintik pertama turun, airnya belum cukup membilas."
  // =========================================================================
  else if (t < 15.80) {
    ui.shotId = 's04a_drizzle_fill';
    const lt = t - 12.50;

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

    const fill = smooth(0.25, 3.0, lt);
    cutaway.waterPlane.scale.y = lerp(0.10, 0.68, fill);
    cutaway.waterPlane.position.y = lerp(-0.62, -0.42, fill);
    cutaway.waterMat.uniforms.uTime.value = t;
    cutaway.waterMat.uniforms.uOpacity.value = 0.80;
    cutaway.waterMat.uniforms.uOilTint.value = 0.0;

    cutaway.oilDrops.forEach((d, idx) => {
      const lift = smooth(1.4, 3.3, lt) * 0.16;
      const wob = Math.sin(t * 3.1 + idx * 1.2) * 0.015;
      d.scale.setScalar(1.0);
      d.position.set(d.userData.x0 + wob, d.userData.y0 + lift, d.userData.z);
    });

    // Dynamic 2-angle camera inside s04a
    if (lt < 1.72) {
      const u1 = lt / 1.72;
      camera.fov = 36;
      camera.position.set(lerp(-0.48, 0.22, u1), lerp(0.40, 0.14, u1), lerp(6.05, 5.15, u1));
      camera.lookAt(0, -0.28, 0.14);
    } else {
      const u2 = (lt - 1.72) / 1.58;
      camera.fov = 34;
      camera.position.set(lerp(-1.35, 0.85, u2), lerp(0.68, 0.20, u2), lerp(4.45, 4.75, u2));
      camera.lookAt(0, -0.24, 0.12);
    }

    ui.poreAlpha = 1;
    ui.poreWash = smooth(1.68, 1.98, lt) * (1 - smooth(3.02, 3.30, lt));
    ui.washArrows = smooth(1.75, 2.08, lt) * (0.6 + 0.4 * Math.sin(lt * 7)) * (1 - smooth(3.02, 3.30, lt));
  }
  // =========================================================================
  // SHOT 4B (15.80 - 18.76s): Backlit X-Ray Fluid Buoyancy (0,88 vs 1,00 g/cm³)!
  // "Karena lebih ringan, oli justru terangkat mengapung,"
  // =========================================================================
  else if (t < 18.76) {
    ui.shotId = 's04b_buoyancy_xray';
    const lt = t - 15.80;
    const u = lt / 2.96;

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

    const wFill = smooth(0.0, 2.0, lt);
    cutaway.waterPlane.scale.y = lerp(0.68, 1.08, wFill);
    cutaway.waterPlane.position.y = lerp(-0.42, -0.28, wFill);
    cutaway.waterMat.uniforms.uTime.value = t;
    cutaway.waterMat.uniforms.uOpacity.value = 0.86;

    const rise = smooth(0.30, 2.35, lt);
    cutaway.oilDrops.forEach((d, idx) => {
      const dr = easeOutCubic(clamp((lt - 0.25 - (idx % 5) * 0.06) / 1.8));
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
    ui.poreBuoy = smooth(0.12, 0.42, lt) * (1 - smooth(2.74, 2.96, lt));
    ui.buoyArrows = smooth(0.45, 0.80, lt) * (1 - smooth(2.35, 2.75, lt));
  }
  // =========================================================================
  // SHOT 5 (18.76 - 21.70s): HERO IMPACT ECU — Hitstop + Lateral Oil Slide!
  // Vacuum (18.77-18.865) -> Hitstop (18.865-18.955) -> "membentuk lapisan licin seperti sabun"
  // =========================================================================
  else if (t < 21.70) {
    ui.shotId = 's05_hero_impact';
    const simT = heroSimTime(t);
    const inHitstop = t >= 18.865 && t <= 18.955;
    const isSlow = t > 18.955 && t < 20.30;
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
    if (t < 18.865) {
      const a = easeInCubic((t - 18.76) / 0.105);
      ty = lerp(1.28, 0.28, a);
    } else if (inHitstop) {
      ty = 0.26;
      sy = 0.87;
      sx = 1.09;
    } else {
      const slideU = clamp(simT / 1.42);
      tx = slideU * 2.15;
      ty = 0.27 + Math.sin(simT * 9.0) * 0.015;
      rotZ = -slideU * 0.11;
      const bounce = Math.exp(-(t - 18.955) * 9.0);
      sy = 1 - bounce * 0.13;
      sx = 1 + bounce * 0.08;
    }
    cutaway.tireBlockPivot.position.set(tx, ty, 0.24);
    cutaway.tireBlockPivot.rotation.set(0, 0, rotZ);
    cutaway.tireBlockPivot.scale.set(sx, sy, 1);

    const ripU = clamp(simT / 1.15);
    cutaway.rippleMat.uniforms.uProgress.value = ripU;
    cutaway.rippleMat.uniforms.uOpacity.value = t >= 18.865 ? (1 - ripU * 0.65) * 0.96 : 0;
    cutaway.ripplePlane.position.x = tx * 0.35;

    const gEff = 4.2 * slowScale * slowScale;
    cutaway.bubbles.forEach((b) => {
      if (t < 18.875) { b.visible = false; return; }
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

    const shake = t >= 18.865 && t < 19.32 ? Math.sin(t * 72) * 0.055 * Math.exp(-(t - 18.865) * 7.5) : 0;
    camera.fov = 38;
    camera.position.set(tx * 0.25 + shake, 0.65 - shake * 0.4, lerp(5.95, 6.25, (t - 18.76) / 2.94));
    camera.lookAt(tx * 0.28, 0.02, 0.16);

    ui.slipBadge = smooth(18.98, 19.28, t) * (1 - smooth(21.45, 21.70, t));
  }
  // =========================================================================
  // SHOT 6 (21.70 - 24.48s): EDITORIAL /graph — Friction Coefficient (µ) Plunge!
  // "daya cengkeram ban anjlok drastis dalam sekejap!"
  // =========================================================================
  else if (t < 24.48) {
    ui.shotId = 's06_friction_graph';
    world.group.visible = false;
    bikeMain.root.visible = false;
    rainSys.mesh.visible = false;
    spraySys.mesh.visible = false;
    ui.graphAlpha = 1;
    ui.graphLocalT = t - 21.70;
  }
  // =========================================================================
  // SHOT 7 (24.48 - 28.50s): TRUE INFINITE LOOP — Motion Match-Cut back to Frame 0!
  // "Makanya, jangan pernah tertipu hujan kecil, karena bagi pemotor..."
  // Visual CTA Card (24.92 -> 28.28s, fully gone 0.22s before seam!)
  // =========================================================================
  else {
    ui.shotId = 's07_loop_ride';
    const lt = t - 24.48;
    const u = lt / (DURATION - 24.48); // 0 -> 1 over 4.02s

    // Seamless blend onto negative time t_loop = (t - 28.50) so Frame 854 is LITERALLY 1 frame before Frame 0!
    const tLoop = t - DURATION;
    const match = smooth(0.32, 1.0, u);

    // Subtle roadside shelter visible in background-left early, smoothly passing behind before loop seam!
    shelter.visible = u < 0.72;
    shelter.position.set(-2.95, 0, lerp(-2.4, 10.2, smooth(0.0, 0.72, u)));
    bikePark.root.visible = u < 0.65;
    bikePark.root.position.set(-2.82, 0.14, lerp(-1.45, 11.0, smooth(0.0, 0.72, u)));
    bikePark.root.rotation.y = 0.22;
    bikePark.leanPivot.rotation.z = 0.14;
    bikePark.steerTurnGroup.rotation.y = 0.20;
    bikePark.kickstand.visible = true;
    const blink = Math.floor(t * 2.2) % 2 === 0;
    bikePark.hazardMatL.color.setHex(blink ? 0xffbb2e : 0x4a3410);
    bikePark.hazardMatR.color.setHex(blink ? 0xffbb2e : 0x4a3410);

    // Exact scroll & wheel spin phase matched to Frame 0 (speed 2.8, spin -5.2 rad/s)!
    scrollRoad(2.8, tLoop);
    bikeMain.spinGroup.rotation.x = -tLoop * 5.2;
    bikeMain.frontSpinGroup.rotation.x = -tLoop * 5.2;

    // Bike sweeps gracefully across dusk wet asphalt right into exact Frame 0 coordinates & lean!
    const bx = lerp(0.85, 0.0, match);
    const lean = lerp(-0.04, -0.26, match);
    const yaw = lerp(-0.02, -0.14, match);
    const steer = lerp(0.0, 0.16, match);
    bikeMain.root.position.set(bx, 0, 0);
    bikeMain.leanPivot.rotation.z = lean;
    bikeMain.root.rotation.y = yaw;
    bikeMain.steerTurnGroup.rotation.y = steer;
    if (riderMain) {
      riderMain.updatePose(
        steer,
        lerp(0.02, 0.11, match),
        lerp(-0.04, -0.18, match),
        Math.sin(tLoop * 2.6)
      );
    }

    world.oilMat.uniforms.uTime.value = tLoop;
    world.oilMat.uniforms.uIntensity.value = lerp(0.58, 0.92, match);
    world.oilMat.uniforms.uCenterGlow.value = lerp(0.28, 0.48, match);
    bikeMain.tailGlowMat.opacity = lerp(0.42, 0.28, match);
    bikeMain.headBeamMat.opacity = lerp(0.28, 0.22, match);

    rainSys.update(tLoop, lerp(0.40, 0.36, match), lerp(0.62, 0.55, match), false);
    spraySys.mesh.position.z = 0;
    spraySys.update(tLoop, bx, 'oil', lerp(0.46, 0.72, match), lerp(0.60, 0.45, match));

    // Camera glides smoothly from wide hero rear-left/center dusk shot -> EXACT Frame 0 rear-right 3/4!
    camera.fov = lerp(49, 46, match);
    const cx = lerp(-0.65, 3.15, match);
    const cy = lerp(1.98, 1.18, match);
    const cz = lerp(7.25, 4.65, match);
    camera.position.set(cx, cy, cz);
    camera.lookAt(lerp(-0.15, 0.0, match), lerp(0.95, 0.82, match), lerp(-1.55, -1.05, match));

    // Visual CTA Card (24.92 -> 28.28s; completely gone 0.22s before Frame 855->0!)
    const ctaIn = smooth(24.92, 25.24, t);
    const ctaOut = 1 - smooth(28.08, 28.28, t);
    ui.ctaAlpha = ctaIn * ctaOut;
    ui.ctaPop = easeOutCubic(clamp((t - 24.92) / 0.32));

    // Subtle micro-note fades gently back to exact Frame 0 opacity (0.55)
    ui.microNote = lerp(0.0, 0.55, smooth(27.80, 28.45, t));
  }

  camera.updateProjectionMatrix();
  return ui;
}
