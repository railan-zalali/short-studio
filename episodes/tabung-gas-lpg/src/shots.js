// Choreographed Shots, Physics, Lighting Arc, Volumetric Gas Flow, Safe Ignition Blast,
// DoF Focus Tracking, Kinetic Captions, and v3 True Infinite Loop (Diegetic Cycle).
import * as THREE from 'three';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;
const invLerp = (a, b, x) => clamp((x - a) / Math.max(1e-6, b - a));
const smooth = (u) => { const c = clamp(u); return c * c * (3 - 2 * c); };
const easeOutCubic = (u) => 1 - Math.pow(1 - clamp(u), 3);
const easeOutBack = (u) => {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(clamp(u) - 1, 3) + c1 * Math.pow(clamp(u) - 1, 2);
};

// Frame 0 exact pose (hero cylinder cleanly in middle third so captions stay clear on floor below!)
const F0_POS = new THREE.Vector3(0.82, 0.76, 0.68);
const F0_LOOK = new THREE.Vector3(0.18, 0.16, -1.04);
const F0_VEL_POS = new THREE.Vector3(-0.18, -0.04, -0.22); // subtle active forward push-in velocity at seam!

function setCam(cam, px, py, pz, lx, ly, lz, fov = 42) {
  cam.position.set(px, py, pz);
  cam.lookAt(lx, ly, lz);
  if (Math.abs(cam.fov - fov) > 0.01) {
    cam.fov = fov;
    cam.updateProjectionMatrix();
  }
}

export function createShotController({
  scene,
  camera,
  kitchen,
  lpg,
  gasPuffs,
  particles,
  bokehPass,
  cfg,
  wordsRef,
}) {
  const DUR = cfg.video.duration;
  const captions = wordsRef.captions;

  // DOM refs
  const capEl = document.getElementById('caption');
  const hudChip = document.getElementById('hud-chip');
  const hudText = document.getElementById('hud-chip-text');
  const specCard = document.getElementById('spec-card');
  const scLabel = document.getElementById('sc-label');
  const scVal = document.getElementById('sc-val');
  const scUnit = document.getElementById('sc-unit');
  const scBar = document.getElementById('sc-bar');
  const densityPill = document.getElementById('density-pill');
  const zonePill = document.getElementById('zone-pill');
  const safetyPill = document.getElementById('safety-pill');
  const graphLayer = document.getElementById('graph-layer');
  const gBarNorm = document.getElementById('g-bar-norm');
  const gBarHydro = document.getElementById('g-bar-hydro');
  const gBarBurst = document.getElementById('g-bar-burst');
  const gNormNum = document.getElementById('g-norm-num');
  const gHydroNum = document.getElementById('g-hydro-num');
  const gBurstNum = document.getElementById('g-burst-num');
  const loopCta = document.getElementById('loop-cta-card');
  const whipEl = document.getElementById('whip-overlay');
  const sparkFlash = document.getElementById('spark-flash');
  const blastFlash = document.getElementById('blast-flash');
  const rippleEl = document.getElementById('ripple-overlay');
  const microNote = document.getElementById('micro-note');

  const tmpLook = new THREE.Vector3();

  // Helper: subtle whip-pan flash pulse centered at boundary t0
  const whipAt = (t, t0, halfW = 0.085) => {
    const d = Math.abs(t - t0);
    if (d >= halfW) return 0;
    return Math.pow(1 - d / halfW, 1.8) * 0.58;
  };

  function updateCaptions(t) {
    // Hard seam guard: ALL captions completely gone >= 28.08s (0.187s before seam!)
    if (t >= 28.08) {
      capEl.style.opacity = '0';
      capEl.innerHTML = '';
      return '';
    }
    let active = null;
    for (const c of captions) {
      if (t >= c.start && t <= c.end + 0.04) {
        active = c;
        break;
      }
    }
    if (!active) {
      capEl.style.opacity = '0';
      capEl.innerHTML = '';
      return '';
    }
    const age = t - active.start;
    const rem = active.end + 0.04 - t;
    const fi = clamp(age / 0.045);
    const fo = clamp(rem / 0.045);
    const pop = age < 0.12 ? lerp(0.86, 1.0, easeOutBack(age / 0.12)) : 1.0;
    if (capEl.innerHTML !== active.html) capEl.innerHTML = active.html;
    capEl.style.opacity = String(Math.min(fi, fo).toFixed(3));
    capEl.style.transform = `scale(${pop.toFixed(3)})`;
    return capEl.textContent || '';
  }

  function renderAt(rawT) {
    const t = Math.max(0, Math.min(DUR, rawT));
    let shot = 'S1a';
    let focusDist = 1.9;
    let aperture = 0.00014;

    // Reset dynamic animated states cleanly every frame (100% deterministic!)
    let gasDensity = 0.0;
    let gasSpread = 0.0;
    let gasIgnite = 0.0;
    let leakStreamOp = 0.0;
    let leakRingOp = 0.0;
    let wallMistOp = 0.0;
    let scorchOp = 0.0;
    let debrisVis = 0.0;
    let dustBoost = 0.12;
    let blastAge = -1;
    let blastDomeInt = 0.0;
    let blastDomeScale = 0.01;
    let arcOp = 0.0;
    let boltOp = 0.0;
    let switchLightInt = 0.0;
    let blastLightInt = 0.0;
    let rockerRotX = 0.18;
    let intactHaloOp = 0.0;
    let xrayMix = 0.0;
    let upperDoorTilt = 0.0;
    let potShift = 0.0;
    let winOpenAngle = 0.08;
    let sparkFlashOp = 0.0;
    let blastFlashOp = 0.0;
    let rippleOp = 0.0;
    let camShake = 0.0;

    // Update ambient shader clocks
    kitchen.sunbeamMat.uniforms.uTime.value = t;
    kitchen.gasPoolMat.uniforms.uTime.value = t;
    kitchen.gasPoolTopMat.uniforms.uTime.value = t * 1.15;
    kitchen.wallMistMat.uniforms.uTime.value = t;
    kitchen.blastDomeMat.uniforms.uTime.value = t;
    kitchen.blastDomeMat2.uniforms.uTime.value = t * 1.18;
    kitchen.blastDomeMat3.uniforms.uTime.value = t * 1.32;
    lpg.leakStreamMat.uniforms.uTime.value = t;
    lpg.veilMat.uniforms.uTime.value = t * 1.1;
    lpg.coreMat.uniforms.uTime.value = t;

    // Subtle HUD / badge default hidden
    specCard.style.opacity = '0';
    densityPill.style.opacity = '0';
    zonePill.style.opacity = '0';
    safetyPill.style.opacity = '0';
    graphLayer.style.opacity = '0';
    loopCta.style.opacity = '0';
    hudChip.className = 'status-chip';
    // Keep micro-note consistently visible across Frame N-1 -> Frame 0 (ZERO loop-seam blink!)
    microNote.style.opacity = '0.84';

    // Gentle practical pendant lamp flicker (natural, warm contrast!)
    kitchen.pendantLight.intensity = 1.95 + Math.sin(t * 1.7) * 0.10;
    kitchen.underCabLight.intensity = 1.15 + Math.cos(t * 2.3) * 0.05;
    kitchen.sunbeamMat.uniforms.uOpacity.value = 0.14;

    // Subtle floating motion of water meniscus in pitcher
    kitchen.pWater.rotation.z = Math.sin(t * 1.4) * 0.015;

    // --- SHOT CHOREOGRAPHY ---
    if (t < 1.85) {
      // S1a: Hook In Medias Res (Aftermath Paradox! Intact green LPG cylinder gleaming in dusty haze!)
      shot = 'S1a_Hook';
      const u = t / 1.85;
      const px = F0_POS.x + F0_VEL_POS.x * t - smooth(u) * 0.08;
      const py = F0_POS.y + F0_VEL_POS.y * t + Math.sin(u * Math.PI) * 0.04;
      const pz = F0_POS.z + F0_VEL_POS.z * t;
      setCam(camera, px, py, pz, F0_LOOK.x, F0_LOOK.y, F0_LOOK.z, lerp(42, 39, smooth(u)));
      focusDist = camera.position.distanceTo(F0_LOOK);
      aperture = 0.00016;

      scorchOp = 0.52 * (1 - 0.15 * u);
      debrisVis = 0.72;
      dustBoost = 0.85;
      upperDoorTilt = 0.16;
      potShift = 0.03;
      intactHaloOp = 0.45 + Math.sin(t * 6.0) * 0.18;
      hudChip.className = 'status-chip';
      hudText.textContent = 'TABUNG LPG 3 KG · MASIH UTUH';
    } else if (t < 4.70) {
      // S1b: Full Kitchen Establishing OTS (window, pendant lamp, stove+pot, REFRACTIVE WATER PITCHER & LPG alcove!)
      shot = 'S1b_Kitchen';
      const u = invLerp(1.85, 4.70, t);
      const px = lerp(-0.52, 0.72, smooth(u));
      const py = lerp(1.56, 1.04, smooth(u));
      const pz = lerp(1.82, 1.08, smooth(u));
      const lx = lerp(-0.18, 0.18, smooth(u));
      const ly = lerp(1.02, 0.42, smooth(u));
      const lz = lerp(-1.24, -1.06, smooth(u));
      setCam(camera, px, py, pz, lx, ly, lz, lerp(48, 42, u));
      focusDist = camera.position.distanceTo(tmpLook.set(lx, ly, lz));
      aperture = 0.00006;
      scorchOp = lerp(0.45, 0.0, clamp(u / 0.25));
      debrisVis = lerp(0.65, 0.0, clamp(u / 0.22));
      upperDoorTilt = lerp(0.14, 0.0, clamp(u / 0.22));
      hudChip.className = 'status-chip gold';
      hudText.textContent = 'MITOS: BAJA PECAH SENDIRI?';
    } else if (t < 7.05) {
      // S1c: Clean ECU green steel cylinder shell lifted ABOVE caption (ZERO overlap with "UJI PECAH > 108 BAR"!)
      shot = 'S1c_MythSteel';
      const u = invLerp(4.70, 7.05, t);
      const ang = lerp(-0.42, 0.36, smooth(u));
      const rad = lerp(1.16, 1.06, u);
      setCam(camera, 0.18 + Math.sin(ang) * rad, 0.34 + u * 0.05, -1.04 + Math.cos(ang) * rad, 0.18, 0.10, -1.04, 41);
      focusDist = rad;
      aperture = 0.00014;
      // Subtle red question ripple bounce around t=5.95-6.65
      if (t > 5.75 && t < 6.75) {
        rippleOp = Math.sin(invLerp(5.75, 6.75, t) * Math.PI) * 0.55;
      }
      intactHaloOp = 0.25;
      hudChip.className = 'status-chip gold';
      hudText.textContent = 'DINDING BAJA · TEBAL ~2 MM';
    } else if (t < 11.42) {
      // S2: Diegetic X-Ray Slice (7.05-8.95) -> Editorial /graph SNI 1452 (8.95-11.42)!
      shot = t < 8.95 ? 'S2a_XRaySlice' : 'S2b_SNIGraph';
      const u = invLerp(7.05, 11.42, t);
      xrayMix = smooth(invLerp(7.05, 7.85, t)) * (1 - 0.15 * invLerp(10.6, 11.42, t));
      const ang = lerp(0.32, -0.58, smooth(u));
      const rad = lerp(0.95, 1.18, smooth(u));
      setCam(camera, 0.18 + Math.sin(ang) * rad, 0.38 + u * 0.12, -1.04 + Math.cos(ang) * rad, 0.18, 0.26, -1.04, 40);
      focusDist = rad;
      aperture = t < 8.95 ? 0.00014 : 0.00032; // softer bokeh behind /graph card!

      // Live Top-Right Spec Card climbing 8 -> 108 BAR during X-Ray!
      const pClimb = smooth(invLerp(7.25, 10.65, t));
      const barVal = Math.round(lerp(8, 108, pClimb));
      specCard.style.opacity = t < 8.95 ? String(smooth(invLerp(7.1, 7.45, t)).toFixed(3)) : '0';
      scLabel.textContent = 'UJI TEKAN SNI 1452';
      scVal.textContent = String(barVal);
      scUnit.textContent = 'BAR';
      scBar.style.width = `${Math.round(lerp(8, 100, pClimb))}%`;

      if (t >= 8.90) {
        const gIn = smooth(invLerp(8.90, 9.25, t));
        const gOut = 1 - smooth(invLerp(11.15, 11.42, t));
        graphLayer.style.opacity = String((gIn * gOut).toFixed(3));
        const b1 = easeOutCubic(invLerp(9.10, 9.75, t));
        const b2 = easeOutCubic(invLerp(9.45, 10.15, t));
        const b3 = easeOutCubic(invLerp(9.85, 10.75, t));
        gBarNorm.style.height = `${(b1 * 8).toFixed(1)}%`;
        gBarHydro.style.height = `${(b2 * 28).toFixed(1)}%`;
        gBarBurst.style.height = `${(b3 * 98).toFixed(1)}%`;
        gNormNum.textContent = String(Math.max(1, Math.round(8 * b1)));
        gHydroNum.textContent = String(Math.max(1, Math.round(30 * b2)));
        gBurstNum.textContent = String(Math.max(1, Math.round(108 * b3)));
      }
      hudChip.className = 'status-chip gold';
      hudText.textContent = 'STANDAR SNI 1452 · >108 BAR';
    } else if (t < 15.38) {
      // S3a: Macro ECU on Regulator, Glass Pressure Gauge & Braided Orange Hose -> Leak Starts!
      shot = 'S3a_RegulatorLeak';
      const u = invLerp(11.42, 15.38, t);
      const px = lerp(0.54, -0.34, smooth(u));
      const py = lerp(0.68, 0.56, smooth(u));
      const pz = lerp(-0.56, -0.38, smooth(u));
      setCam(camera, px, py, pz, 0.08, 0.44, -1.04, lerp(36, 40, u));
      focusDist = camera.position.distanceTo(tmpLook.set(0.08, 0.44, -1.04));
      aperture = 0.00018;

      // Also nudge gasCore visible + crisp gold rim!
      const leakOn = smooth(invLerp(12.60, 13.45, t));
      leakRingOp = leakOn * (0.72 + 0.28 * Math.sin(t * 14.0));
      leakStreamOp = leakOn * 0.72;
      gasDensity = leakOn * 0.56;
      gasSpread = leakOn * 0.30;
      hudChip.className = leakOn > 0.3 ? 'status-chip danger' : 'status-chip';
      hudText.textContent = leakOn > 0.3 ? 'BOCOR! SELANG / REGULATOR' : 'CEK REGULATOR & SELANG';
    } else if (t < 18.25) {
      // S3b: Low-Angle Tracking Follow-Cam showing heavy LPG gas falling DOWN to floor!
      shot = 'S3b_HeavyGasFall';
      const u = invLerp(15.38, 18.25, t);
      const px = lerp(-0.58, 0.62, smooth(u));
      const py = lerp(0.58, 0.36, smooth(u));
      const pz = lerp(-0.18, 0.16, smooth(u));
      const lx = lerp(0.06, 0.28, smooth(u));
      const ly = lerp(0.32, 0.14, smooth(u));
      setCam(camera, px, py, pz, lx, ly, -1.06, 42);
      focusDist = camera.position.distanceTo(tmpLook.set(lx, ly, -1.06));
      aperture = 0.00013;

      leakRingOp = 0.55;
      leakStreamOp = 0.62;
      gasDensity = lerp(0.55, 0.88, smooth(u));
      gasSpread = lerp(0.30, 0.68, smooth(u));
      densityPill.style.opacity = String(smooth(invLerp(15.55, 15.90, t)).toFixed(3));
      hudChip.className = 'status-chip';
      hudText.textContent = 'LPG > BERAT UDARA · TURUN';
    } else if (t < 20.02) {
      // S3c: Floor-Level Worm's-Eye Sweep across gas mist pool creeping toward wall switch!
      shot = 'S3c_FloorPool';
      const u = invLerp(18.25, 20.02, t);
      const px = lerp(0.08, 0.95, smooth(u));
      const py = lerp(0.28, 0.34, smooth(u));
      const pz = lerp(0.32, -0.35, smooth(u));
      const lx = lerp(0.68, 1.18, smooth(u));
      const ly = lerp(0.18, 0.56, smooth(u));
      setCam(camera, px, py, pz, lx, ly, -1.48, 45);
      focusDist = 1.35;
      aperture = 0.00012;

      leakStreamOp = 0.72;
      gasDensity = 1.0;
      gasSpread = lerp(0.68, 0.96, smooth(u));
      wallMistOp = lerp(0.0, 0.42, smooth(u));
      hudChip.className = 'status-chip danger';
      hudText.textContent = 'DAPUR TERTUTUP · GAS MENGENDAP';
    } else if (t < 22.73) {
      // S4a: Rack-focus corner & rapid push-in ECU on Wall Light Switch!
      shot = 'S4a_SwitchPush';
      const u = invLerp(20.02, 22.73, t);
      const px = lerp(0.68, 1.14, smooth(u));
      const py = lerp(0.62, 0.74, smooth(u));
      const pz = lerp(-0.34, -0.96, easeOutCubic(u));
      setCam(camera, px, py, pz, 1.18, 0.72, -1.58, lerp(42, 34, u));
      focusDist = camera.position.distanceTo(tmpLook.set(1.18, 0.72, -1.58));
      aperture = 0.00015;

      gasDensity = 0.95;
      gasSpread = 1.0;
      wallMistOp = 0.48 + Math.sin(t * 7.0) * 0.06;
      zonePill.style.opacity = String(smooth(invLerp(20.12, 20.42, t)) * (1 - smooth(invLerp(22.15, 22.50, t))));
      // Rocker begins tilting right at the end of Beat 4a
      rockerRotX = lerp(0.18, 0.06, smooth(invLerp(22.40, 22.73, t)));
      hudChip.className = 'status-chip danger';
      hudText.textContent = 'AWAS! JANGAN PENCET SAKLAR';
    } else if (t < 24.65) {
      // S4b: VACUUM (22.73-22.84) -> ELECTRIC SPARK (22.85) -> HITSTOP (23.08-23.16) -> HERO ROOM BLAST!
      shot = t < 23.08 ? 'S4b_SparkArc' : 'S4b_HeroBlast';
      const inVac = t < 22.84;
      const inSpark = t >= 22.84 && t < 23.08;
      gasDensity = 0.95;
      gasSpread = 1.0;
      wallMistOp = 0.50;

      if (inVac || inSpark) {
        // Locked breath-held ECU right on switch cavity! Dark moody frame so electric bolt pops sharply!
        kitchen.pendantLight.intensity = 0.28;
        kitchen.underCabLight.intensity = 0.14;
        setCam(camera, 1.15, 0.74, -0.92, 1.18, 0.72, -1.58, 34);
        focusDist = 0.66;
        aperture = 0.00008;
        if (inSpark) {
          rockerRotX = -0.22;
          const su = invLerp(22.84, 23.08, t);
          arcOp = 0.62 + Math.sin(su * Math.PI) * 0.25;
          boltOp = su < 0.90 ? 0.95 : 0.45;
          switchLightInt = lerp(0.85, 1.75, Math.sin(su * Math.PI));
          sparkFlashOp = Math.max(0, 1 - su * 2.8) * 0.07;
          camShake = 0.010;
          gasIgnite = smooth(invLerp(22.92, 23.08, t)) * 0.45;
        }
      } else {
        // HERO BLAST PULL-BACK — clear wide frame showing switch, fiery floor wave & intact LPG cylinder!
        const rawAge = t - 23.08;
        const hitTime = rawAge < 0.08 ? rawAge * 0.15 : 0.012 + (rawAge - 0.08);
        blastAge = hitTime;

        const bu = smooth(invLerp(23.08, 24.65, t));
        const px = lerp(0.94, 0.88, bu);
        const py = lerp(1.02, 1.08, bu);
        const pz = lerp(0.86, 1.18, bu);
        setCam(camera, px, py, pz, 0.42, 0.34, -1.16, lerp(48, 50, bu));
        focusDist = 2.15;
        aperture = 0.00007;

        rockerRotX = -0.22;
        gasIgnite = clamp(0.45 + hitTime * 1.45, 0, 1);
        gasDensity = clamp(0.90 - Math.max(0, hitTime - 0.75) * 0.90, 0.12, 0.90);
        blastDomeInt = hitTime < 0.08 ? 0.85 : Math.max(0, 0.85 - (hitTime - 0.08) / 1.15);
        blastDomeScale = lerp(0.30, 1.68, easeOutCubic(hitTime / 0.85));
        blastLightInt = Math.max(0, 5.8 * Math.exp(-hitTime * 2.4));
        blastFlashOp = Math.max(0, Math.exp(-rawAge * 9.0)) * 0.22;
        rippleOp = 0.0;
        camShake = Math.max(0, Math.exp(-rawAge * 5.2)) * 0.042;
        scorchOp = smooth(invLerp(23.15, 23.75, t)) * 0.75;
        debrisVis = smooth(invLerp(23.25, 23.85, t)) * 0.92;
        dustBoost = 0.95;
        upperDoorTilt = smooth(invLerp(23.12, 23.38, t)) * 0.16;
        potShift = smooth(invLerp(23.12, 23.42, t)) * 0.03;
      }
      hudChip.className = 'status-chip danger';
      hudText.textContent = 'AWAN GAS RUANGAN MELEDAK!';
    } else if (t < 26.85) {
      // S5: Hero Intact Proof + Ventilation Prevention Cue! (Window swings ajar!)
      shot = 'S5_IntactProof';
      const u = invLerp(24.65, 26.85, t);
      const ang = lerp(0.55, 0.18, smooth(u));
      const rad = lerp(1.62, 1.38, smooth(u));
      setCam(camera, 0.18 + Math.sin(ang) * rad, lerp(0.76, 0.68, u), -1.04 + Math.cos(ang) * rad, 0.18, 0.30, -1.04, 42);
      focusDist = rad;
      aperture = 0.00014;

      scorchOp = 0.68;
      debrisVis = 0.86;
      dustBoost = 0.80;
      upperDoorTilt = 0.16;
      potShift = 0.03;
      gasDensity = lerp(0.18, 0.0, smooth(u));
      gasIgnite = 0.4;
      intactHaloOp = smooth(invLerp(24.85, 25.35, t)) * (0.62 + Math.sin(t * 7.5) * 0.16);
      winOpenAngle = lerp(0.08, 0.58, easeOutCubic(invLerp(25.25, 26.15, t)));
      kitchen.sunbeamMat.uniforms.uOpacity.value = lerp(0.12, 0.22, smooth(u));
      safetyPill.style.opacity = String((smooth(invLerp(25.05, 25.40, t)) * (1 - smooth(invLerp(26.55, 26.85, t)))).toFixed(3));
      hudChip.className = 'status-chip';
      hudText.textContent = 'BAJA TABUNG TETAP UTUH!';
    } else {
      // S6: Diegetic Cycle True Infinite Loop Return -> exact Frame 0 pose with matching velocity v != 0!
      shot = 'S6_LoopReturn';
      const u = smooth(invLerp(26.85, DUR, t));
      const startPos = new THREE.Vector3(0.46, 0.72, 0.42);
      const startLook = new THREE.Vector3(0.18, 0.20, -1.04);
      // Match Frame 0 end position & slight incoming drift so Frame N-1 -> Frame 0 is seamless!
      const px = lerp(startPos.x, F0_POS.x - F0_VEL_POS.x * (1 / 30), u);
      const py = lerp(startPos.y, F0_POS.y - F0_VEL_POS.y * (1 / 30), u);
      const pz = lerp(startPos.z, F0_POS.z - F0_VEL_POS.z * (1 / 30), u);
      const lx = lerp(startLook.x, F0_LOOK.x, u);
      const ly = lerp(startLook.y, F0_LOOK.y, u);
      const lz = lerp(startLook.z, F0_LOOK.z, u);
      setCam(camera, px, py, pz, lx, ly, lz, 42);
      focusDist = camera.position.distanceTo(F0_LOOK);
      aperture = 0.00016;

      scorchOp = lerp(0.68, 0.52, u);
      debrisVis = lerp(0.86, 0.72, u);
      dustBoost = lerp(0.80, 0.85, u);
      upperDoorTilt = 0.16;
      potShift = 0.03;
      winOpenAngle = lerp(0.58, 0.08, u);
      intactHaloOp = lerp(0.62, 0.45, u);
      hudChip.className = 'status-chip';
      hudText.textContent = 'TABUNG LPG 3 KG · MASIH UTUH';
    }

    // Visual CTA Card (shows 25.05 -> 28.00s, MUST fade-out completely by 28.02s >= 0.24s before seam!)
    if (t >= 25.05 && t <= 28.02) {
      const cIn = smooth(invLerp(25.05, 25.38, t));
      const cOut = 1 - smooth(invLerp(27.72, 28.02, t));
      loopCta.style.opacity = String((cIn * cOut).toFixed(3));
      const s = lerp(0.92, 1.0, easeOutBack(invLerp(25.05, 25.35, t)));
      loopCta.style.transform = `scale(${s.toFixed(3)})`;
    }

    // Camera impact micro-shake (deterministic hash)
    if (camShake > 0.0005) {
      camera.position.x += Math.sin(t * 97.3) * camShake;
      camera.position.y += Math.cos(t * 113.7) * camShake * 0.7;
    }

    // Apply DoF focus distance dynamically
    if (bokehPass && bokehPass.uniforms) {
      bokehPass.uniforms['focus'].value = focusDist;
      bokehPass.uniforms['aperture'].value = aperture;
    }

    // Apply scene mesh updates
    kitchen.scorchMat.opacity = scorchOp;
    kitchen.wallScorchMat.opacity = scorchOp * 0.85;
    kitchen.winPanePivot.rotation.y = winOpenAngle;
    kitchen.upperDoor.rotation.y = upperDoorTilt;
    kitchen.potGroup.position.x = -0.78 - potShift;
    kitchen.potGroup.rotation.y = potShift * 2.2;
    kitchen.rocker.rotation.x = rockerRotX;
    kitchen.arcMat.opacity = arcOp;
    kitchen.boltMat.opacity = boltOp;
    kitchen.switchArcLight.intensity = switchLightInt;
    kitchen.blastLight.intensity = blastLightInt;
    kitchen.blastDomeMat.uniforms.uIntensity.value = blastDomeInt;
    kitchen.blastDomeMat2.uniforms.uIntensity.value = blastDomeInt * 0.92;
    kitchen.blastDomeMat3.uniforms.uIntensity.value = blastDomeInt * 0.85;
    kitchen.blastDome.visible = blastDomeInt > 0.01;
    kitchen.blastDome.scale.set(blastDomeScale, blastDomeScale * 0.72, blastDomeScale);
    kitchen.gasPoolMat.uniforms.uOpacity.value = 0.48 * gasDensity;
    kitchen.gasPoolMat.uniforms.uSpread.value = gasSpread;
    kitchen.gasPoolMat.uniforms.uIgnite.value = gasIgnite;
    kitchen.gasPoolTopMat.uniforms.uOpacity.value = 0.22 * gasDensity;
    kitchen.gasPoolTopMat.uniforms.uSpread.value = gasSpread * 0.92;
    kitchen.gasPoolTopMat.uniforms.uIgnite.value = gasIgnite;
    kitchen.wallMistMat.uniforms.uOpacity.value = wallMistOp;

    // X-Ray diegetic slice of the green 3 kg LPG cylinder!
    const useXray = xrayMix > 0.05;
    lpg.shellFull.visible = !useXray;
    lpg.shellCut.visible = useXray;
    lpg.innerWall.visible = useXray;
    lpg.gasCore.visible = useXray;
    lpg.rimEdgeMat.opacity = xrayMix * 0.95;
    lpg.coreMat.uniforms.uOpacity.value = xrayMix * (0.48 + 0.32 * invLerp(8.0, 10.7, t));
    lpg.leakRingMat.opacity = leakRingOp;
    lpg.leakStreamMat.uniforms.uOpacity.value = leakStreamOp;
    lpg.veilMat.uniforms.uOpacity.value = leakStreamOp * 0.36;
    lpg.cyanHighlightMat.opacity = intactHaloOp;
    lpg.intactHalo.visible = intactHaloOp > 0.01;

    // Update instance-scattered gas puffs & particles (with near-lens bokeh cull!)
    gasPuffs.update(t, camera, { density: gasDensity, spread: gasSpread, ignite: gasIgnite });
    particles.update(t, { blastAge, debrisVis, dustBoost, cameraPos: camera.position });

    // Kinetic whip flashes at sharp cuts (NEVER dip-to-black!)
    const whip =
      Math.max(
        whipAt(t, 1.85),
        whipAt(t, 4.70),
        whipAt(t, 7.05),
        whipAt(t, 11.42),
        whipAt(t, 15.38),
        whipAt(t, 20.02),
        whipAt(t, 24.65)
      );
    whipEl.style.opacity = String(whip.toFixed(3));
    sparkFlash.style.opacity = String(sparkFlashOp.toFixed(3));
    blastFlash.style.opacity = String(blastFlashOp.toFixed(3));
    rippleEl.style.opacity = String(rippleOp.toFixed(3));

    const capText = updateCaptions(t);
    return { shot, t, caption: capText, focusDist: Number(focusDist.toFixed(2)) };
  }

  return { renderAt };
}
