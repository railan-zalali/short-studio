// Deterministic shot choreography & physics evaluator for Hari 5 v3 (28.300s = 849 frames @ 30fps).
// Upgraded:
//   - True Diegetic Cycle Infinite Loop (Frame 848 -> Frame 0 continuous velocity, pose, screen & motes!)
//   - Non-stalling camera drift across ALL beats (zero slowdowns before cuts!)
//   - Visual CTA Card (24.48 -> 28.08s, fades out 0.22s before seam!)
import * as THREE from 'three';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const smooth = (a, b, x) => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
export const easeOutCubic = (u) => 1 - Math.pow(1 - clamp(u), 3);
export const easeInOut = (u) => {
  const c = clamp(u);
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
};
// Keeps >=72% of average velocity at beat boundaries so camera NEVER stalls before cuts!
export const drift = (u) => {
  const c = clamp(u);
  return 0.72 * c + 0.28 * easeInOut(c);
};
export const easeOutBack = (u) => {
  const c = clamp(u);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
};

const DURATION = 28.3;
const TAU = Math.PI * 2;
const HOOK_SLAM_T = 1.56;
const HERO_HIT_T = 19.225;
const VAC_START_T = 19.12;

const _v = new THREE.Vector3();
const _t = new THREE.Vector3();

// Whip transition pulse (varied kinetic washes <= 0.11s, ZERO dip-to-black, ZERO whip across loop seam!)
const WHIP_CENTERS = [2.58, 7.22, 12.60, 16.92, 24.30];
export function getWhipAmount(t) {
  let w = 0;
  for (const c of WHIP_CENTERS) {
    const d = Math.abs(t - c);
    if (d < 0.11) w = Math.max(w, Math.cos((d / 0.11) * (Math.PI / 2)) ** 2);
  }
  return w;
}

// Crisp flash right on 80% Hook Slam (1.56s) & Hero Dendrite Hitstop (19.225s)!
export function getImpactFlash(t) {
  let f = 0;
  if (t >= HOOK_SLAM_T - 0.02 && t <= HOOK_SLAM_T + 0.20) {
    f = Math.max(f, (1 - (t - (HOOK_SLAM_T - 0.02)) / 0.22) ** 2 * 0.48);
  }
  if (t >= HERO_HIT_T && t <= HERO_HIT_T + 0.27) {
    f = Math.max(f, (1 - (t - HERO_HIT_T) / 0.27) ** 2 * 0.72);
  }
  return f;
}

// Exact Frame-0 Hero Phone & Camera velocity vector for seamless Diegetic Cycle Infinite Loop!
const F0_CAM_X = -0.35;
const F0_CAM_Y = 0.50;
const F0_CAM_Z = 14.00;
const F0_VX = 0.28;
const F0_VY = -0.14;
const F0_VZ = -0.78;
const F0_ROT_Y = 0.20;
const F0_ROT_X = -0.05;
const F0_VRY = -0.105;
const F0_VRX = 0.024;
const RING_SPEED_TURBO = 2.35;

export function evaluateScene(t, state) {
  const { camera, heroPhone, cellStack, ctaPhones, motes, stage, lights, bgColor, fog } = state;

  // Periodic ambient drifting motes (EXACT position & velocity match across t=DURATION -> t=0!)
  motes.items.forEach((it) => {
    const k = it.k || 2;
    const ang = (t * k * TAU) / DURATION + it.ph;
    it.m.position.x = it.bx + Math.sin(ang) * 0.35;
    it.m.position.y = it.by + Math.cos(ang) * 0.42;
  });

  // Defaults for DOM layers
  const ui = {
    shotId: 's1',
    hookChip: 0,
    hookWarn: false,
    hookText: 'FAST CHARGE · CC MODE',
    graphAlpha: 0,
    graphLocalT: 0,
    bdAlpha: 0,
    bdLeadT: 0,
    ionHudAlpha: 0,
    ionMode: 'open',
    ionModeText: 'SLOT GRAFIT · KOSONG',
    ionPct: 30,
    dendriteAlpha: 0,
    calSepAlpha: 0,
    calGapAlpha: 0,
    ctaAlpha: 0,
    ctaActive: 0,
    microNote: 0,
  };

  heroPhone.root.visible = false;
  cellStack.root.visible = false;
  ctaPhones.group.visible = false;
  stage.visible = true;

  bgColor.setHex(0x1f3047);
  fog.color.setHex(0x1f3047);
  lights.key.color.setHex(0xfff5e4);
  lights.key.intensity = 2.4;
  lights.rim.color.setHex(0x6fe8ff);
  lights.rim.intensity = 1.4;
  lights.hemi.intensity = 1.2;

  heroPhone.root.position.set(0, 0.72, 0);
  heroPhone.root.rotation.set(0, 0, 0);
  heroPhone.root.scale.set(1, 1, 1);
  heroPhone.backCover.position.set(0, 0, -0.275);
  heroPhone.backCover.rotation.set(0, 0, 0);
  heroPhone.pouch.position.set(0, -0.58, -0.195);
  heroPhone.slamRing.material.opacity = 0;
  heroPhone.sparks.forEach((sp) => (sp.mat.opacity = 0));

  cellStack.root.position.set(0, 0, 0);
  cellStack.root.scale.set(1, 1, 1);
  cellStack.cathodeGroup.position.set(2.35, -0.18, 0);
  cellStack.sepGroup.position.set(0.28, -0.18, 0);
  cellStack.anodeGroup.position.set(-2.05, -0.18, 0);
  cellStack.bmsBar.position.set(0.12, 2.52, -0.2);
  cellStack.laserPlane.material.opacity = 0;
  cellStack.sepHeatRing.material.opacity = 0;
  cellStack.dendriteGroup.visible = false;
  cellStack.dendriteGroup.scale.set(1, 1, 1);
  cellStack.arcLines.forEach((a) => (a.mat.opacity = 0));

  // Periodic gentle phone bob (matches t=0 and t=28.300 identically!)
  const bobY = Math.sin((t * 4 * TAU) / DURATION) * 0.04;

  // =========================================================================
  // SHOT 1: 0.00 - 2.58s — Macro HUD Surge (Frame 0 In Medias Res -> 80% SLAM on "lemot"!)
  // =========================================================================
  if (t < 2.58) {
    ui.shotId = 's1_hud_surge';
    heroPhone.root.visible = true;

    const hit80 = t >= HOOK_SLAM_T;
    const pct = hit80
      ? 80 + smooth(HOOK_SLAM_T, 2.58, t) * 0.7
      : lerp(38, 80, Math.min(1, t / (HOOK_SLAM_T - 0.03)));
    const watts = hit80 ? Math.round(lerp(65, 18, smooth(HOOK_SLAM_T, 2.15, t))) : 65;

    heroPhone.screenCtrl.update({
      pct,
      mode: hit80 ? 'wall' : 'turbo',
      watts,
      timeSec: t,
      label: hit80 ? 'BATAS 80% · REM!' : 'FAST CHARGING',
      subLabel: hit80 ? 'TEGANGAN 4,35 V TERKUNCI' : 'MODE CC · ARUS PENUH',
    });

    // Constant nonzero camera velocity starting cleanly at F0!
    const shake = hit80 ? Math.exp(-(t - HOOK_SLAM_T) * 18) * Math.sin((t - HOOK_SLAM_T) * 90) * 0.12 : 0;
    camera.fov = 38;
    camera.updateProjectionMatrix();
    camera.position.set(
      F0_CAM_X + F0_VX * t + shake,
      F0_CAM_Y + F0_VY * t + shake * 0.5,
      F0_CAM_Z + F0_VZ * t
    );
    camera.lookAt(0.28, -0.58, 0);

    const bounce = hit80 ? Math.exp(-(t - HOOK_SLAM_T) * 14) * Math.sin((t - HOOK_SLAM_T) * 42) * 0.08 : 0;
    heroPhone.root.rotation.y = F0_ROT_Y + F0_VRY * t + bounce;
    heroPhone.root.rotation.x = F0_ROT_X + F0_VRX * t;
    heroPhone.root.position.y = 0.72 + bobY;

    // Animated turbo pulse rings racing UP the braided USB-C cable into the phone!
    const ringSpeed = hit80 ? 0.35 : RING_SPEED_TURBO;
    heroPhone.plugCollar.material.color.setHex(hit80 ? 0xff4b4b : 0x38e8ff);
    heroPhone.plugCollar.material.emissive.setHex(hit80 ? 0xcc2020 : 0x16a8cc);
    heroPhone.pulseRings.forEach((r) => {
      const pRaw = hit80
        ? (r.phase + HOOK_SLAM_T * RING_SPEED_TURBO + (t - HOOK_SLAM_T) * ringSpeed) % 1
        : (r.phase + t * RING_SPEED_TURBO) % 1;
      const prog = 1 - pRaw;
      heroPhone.cordCurve.getPointAt(prog, _v);
      heroPhone.cordCurve.getTangentAt(prog, _t);
      r.mesh.position.copy(_v);
      r.mesh.lookAt(_v.x + _t.x, _v.y + _t.y, _v.z + _t.z);
      r.mat.color.setHex(hit80 ? 0xff6262 : 0x38e8ff);
      r.mat.opacity = 0.88 * Math.sin(prog * Math.PI);
    });

    if (hit80) {
      const sAge = (t - HOOK_SLAM_T) / 0.65;
      if (sAge >= 0 && sAge <= 1) {
        const sc = 0.35 + easeOutCubic(sAge) * 1.95;
        heroPhone.slamRing.scale.set(sc, sc, 1);
        heroPhone.slamRing.material.opacity = (1 - sAge) * 0.90;
      }
      heroPhone.sparks.forEach((sp, i) => {
        const sa = clamp((t - HOOK_SLAM_T) / 0.55);
        const dist = sa * sp.spd * 0.92;
        sp.mesh.position.set(Math.cos(sp.ang) * dist, Math.sin(sp.ang) * dist, sp.zOff * sa);
        sp.mat.opacity = (1 - sa) * (i % 2 ? 0.95 : 0.72);
      });
    }
  }

  // =========================================================================
  // SHOT 2: 2.58 - 7.22s — Ported /graph CC-CV Power & Voltage Curve Insert!
  // =========================================================================
  else if (t < 7.22) {
    ui.shotId = 's2_graph_cccv';
    ui.graphAlpha = 1;
    ui.graphLocalT = t - 2.58;
    camera.position.set(0, 0, 12);
    camera.lookAt(0, 0, 0);
  }

  // =========================================================================
  // SHOT 3: 7.22 - 12.60s — Diegetic Laser Slice Phone -> Exploded Battery Cell Breakdown!
  // =========================================================================
  else if (t < 12.60) {
    ui.shotId = 's3_slice_breakdown';
    const lt = t - 7.22; // 0..5.38s

    if (lt < 2.00) {
      // Phase A: 3/4 rear teardown — continuous dolly push-in (NO slowdown!)
      heroPhone.root.visible = true;
      heroPhone.cableGroup.visible = true;
      heroPhone.pulseRings.forEach((r) => (r.mat.opacity = 0.45));

      const lift = smooth(0.18, 1.10, lt);
      const d = drift(lt / 2.00);
      heroPhone.root.rotation.y = lerp(2.72, 3.08, d);
      heroPhone.root.rotation.x = lerp(0.14, 0.03, d);
      heroPhone.root.position.set(lerp(0.08, 0.36, lift), 0.78, 0);

      heroPhone.backCover.position.set(lift * 2.15, lift * 0.22, -0.275 - lift * 0.42);
      heroPhone.backCover.rotation.y = lift * 0.35;
      heroPhone.bmsLed.scale.setScalar(1.0 + Math.sin(t * 14) * 0.28);

      camera.fov = 38;
      camera.updateProjectionMatrix();
      camera.position.set(lerp(2.25, 0.65, d), lerp(0.75, 0.48, d), lerp(14.9, 13.0, d));
      camera.lookAt(0.18, -0.22, 0);

      if (lt > 1.56) {
        cellStack.root.visible = true;
        cellStack.root.scale.setScalar(smooth(1.56, 2.00, lt) * 0.38);
        cellStack.root.position.set(-1.35, -0.05, 0.45);
      }
    } else {
      // Phase B: Exploded 4-Layer Stack with bold continuous push-in & orbital sweep (ZERO stall!)
      cellStack.root.visible = true;
      const bt = lt - 2.00; // 0..3.38s
      const bd = bt / 3.38;
      const exp = easeOutBack(clamp(bt / 0.72));

      cellStack.root.position.set(lerp(-1.12, -0.92, bd), 0.42, 0.0);
      cellStack.root.scale.setScalar(lerp(0.40, 0.47, bd));
      cellStack.root.rotation.y = lerp(-0.34, 0.02, bd);
      cellStack.root.rotation.x = lerp(0.18, 0.06, bd);

      cellStack.cathodeGroup.position.x = lerp(1.5, 2.42, exp);
      cellStack.sepGroup.position.x = lerp(0.15, 0.26, exp);
      cellStack.anodeGroup.position.x = lerp(-1.25, -2.02, exp);
      cellStack.bmsBar.position.y = lerp(1.85, 2.66, exp);

      if (bt < 0.75) {
        cellStack.laserPlane.position.x = lerp(-3.0, 3.2, bt / 0.75);
        cellStack.laserPlane.material.opacity = Math.sin((bt / 0.75) * Math.PI) * 0.78;
      }

      cellStack.parkedIons.forEach((p, idx) => {
        p.mesh.visible = idx % 2 === 0;
        p.mat.color.setHex(0xffd147);
        p.mat.emissive.setHex(0xffae24);
        p.mat.emissiveIntensity = 0.78;
      });
      cellStack.freeIons.forEach((fi, i) => {
        const u = (fi.phase + t * fi.spd * 0.65) % 1;
        fi.mesh.position.set(lerp(1.9, -1.35, u), fi.y, fi.z);
        fi.mesh.visible = i < 18;
      });

      camera.fov = lerp(39, 35, bd);
      camera.updateProjectionMatrix();
      camera.position.set(lerp(0.95, -0.55, bd), lerp(1.35, 0.22, bd), lerp(15.6, 11.9, bd));
      camera.lookAt(lerp(0.35, 0.05, bd), -0.05, 0);

      ui.bdAlpha = smooth(0.05, 0.34, bt);
      ui.bdLeadT = bt;
      ui.microNote = ui.bdAlpha * 0.90;
    }
  }

  // =========================================================================
  // SHOT 4: 12.60 - 16.92s — 3/4 High-Diagonal Sweeping Follow-Cam (Li+ free flow!)
  // =========================================================================
  else if (t < 16.92) {
    ui.shotId = 's4_ion_flow';
    const lt = t - 12.60; // 0..4.32s
    cellStack.root.visible = true;

    const glide = drift(lt / 4.32);
    cellStack.root.rotation.set(lerp(0.14, 0.05, glide), lerp(-0.34, -0.06, glide), 0);
    camera.fov = 38;
    camera.updateProjectionMatrix();
    camera.position.set(
      lerp(2.90, -0.68, glide),
      lerp(2.00, 0.14, glide),
      lerp(11.0, 8.6, glide)
    );
    camera.lookAt(lerp(0.45, -0.88, glide), -0.15, 0);

    const fillFrac = lerp(0.18, 0.62, glide);
    const nFilled = Math.floor(fillFrac * cellStack.parkedIons.length);
    cellStack.parkedIons.forEach((p, idx) => {
      const slotOrder = (idx * 7) % cellStack.parkedIons.length;
      const isFilled = slotOrder < nFilled;
      p.mesh.visible = isFilled;
      if (isFilled) {
        p.mat.color.setHex(0xffd147);
        p.mat.emissive.setHex(0xffb52e);
        p.mat.emissiveIntensity = 0.85;
        p.mesh.scale.setScalar(1.0);
      }
    });

    cellStack.freeIons.forEach((fi) => {
      fi.mesh.visible = true;
      const u = (fi.phase + t * fi.spd * 0.92) % 1;
      const x = lerp(1.88, -1.65, u);
      const waveY = Math.sin(u * Math.PI * 3 + fi.jSeed) * 0.14;
      fi.mesh.position.set(x, fi.y + waveY, fi.z);
      fi.mat.color.setHex(0xffdf6a);
      fi.mat.emissive.setHex(0xffb020);
      fi.mat.emissiveIntensity = 1.1;
    });

    ui.ionHudAlpha = smooth(0.08, 0.34, lt);
    ui.ionMode = 'open';
    ui.ionModeText = 'SLOT GRAFIT · LOWONG';
    ui.ionPct = Math.round(fillFrac * 100);
    ui.microNote = 0.90;
  }

  // =========================================================================
  // SHOT 5: 16.92 - 19.225s — Low-Angle Claustrophobic Push-In (Forced Charge -> Vacuum!)
  // =========================================================================
  else if (t < HERO_HIT_T) {
    ui.shotId = 's5_anode_crowd';
    const lt = t - 16.92; // 0..2.305s
    const forcing = t >= 17.85;
    const vacWindow = t >= VAC_START_T;

    cellStack.root.visible = true;

    const heat = forcing ? smooth(17.85, VAC_START_T, t) : 0;
    bgColor.lerpColors(new THREE.Color(0x1f3047), new THREE.Color(0x2e1f2d), heat * 0.85);
    fog.color.copy(bgColor);
    lights.rim.color.lerpColors(new THREE.Color(0x6fe8ff), new THREE.Color(0xff5252), heat);
    lights.rim.intensity = lerp(1.4, 2.25, heat);

    const push = drift(lt / 2.305);
    cellStack.root.rotation.set(-0.08, lerp(0.24, 0.06, push), 0);
    const vib = forcing && !vacWindow ? Math.sin(t * 74) * 0.048 * heat : 0;
    camera.fov = lerp(38, 34, push);
    camera.updateProjectionMatrix();
    camera.position.set(
      lerp(1.28, 0.18, push) + vib,
      lerp(-1.18, -0.32, push) + vib * 0.6,
      lerp(8.5, 6.2, push)
    );
    camera.lookAt(-0.48, -0.05, 0);

    const fillFrac = lerp(0.78, 0.96, smooth(0.0, 1.5, lt));
    const nFilled = Math.floor(fillFrac * cellStack.parkedIons.length);
    cellStack.parkedIons.forEach((p, idx) => {
      const slotOrder = (idx * 5) % cellStack.parkedIons.length;
      p.mesh.visible = slotOrder < nFilled;
      p.mat.color.setHex(forcing ? 0xffa838 : 0xffd147);
      p.mat.emissive.setHex(forcing ? 0xff5a24 : 0xffa51f);
      p.mat.emissiveIntensity = 0.85 + heat * 0.45;
      p.mesh.scale.setScalar(1.0 + Math.sin(t * 10 + idx) * 0.03 * heat);
    });

    cellStack.freeIons.forEach((fi, i) => {
      fi.mesh.visible = true;
      const spd = forcing ? 1.85 : 0.82;
      const u = (fi.phase + t * fi.spd * spd) % 1;
      let x;
      if (u < 0.55) {
        x = lerp(1.55, -1.14, u / 0.55);
      } else {
        const b = (u - 0.55) / 0.45;
        x = -1.14 + Math.sin(b * Math.PI) * 0.42 + (i % 3) * 0.08;
      }
      const jitter = forcing ? Math.sin(t * 45 + fi.jSeed) * 0.08 * heat : 0;
      fi.mesh.position.set(x + jitter, fi.y + Math.cos(t * 12 + fi.jSeed) * 0.09, fi.z);
      if (forcing) {
        fi.mat.color.setHex(i % 2 ? 0xff6247 : 0xffb347);
        fi.mat.emissive.setHex(0xff3824);
        fi.mat.emissiveIntensity = 1.25;
      } else {
        fi.mat.color.setHex(0xffd147);
        fi.mat.emissive.setHex(0xff9f1c);
      }
    });

    if (t > 18.10) {
      cellStack.dendriteGroup.visible = true;
      const seedGrow = lerp(0.06, 0.28, smooth(18.10, VAC_START_T, t));
      cellStack.dendriteGroup.scale.set(seedGrow, lerp(0.45, 0.78, seedGrow / 0.28), lerp(0.45, 0.78, seedGrow / 0.28));
    }

    ui.ionHudAlpha = vacWindow ? 0.18 : 1.0;
    ui.ionMode = forcing ? 'force' : 'full';
    ui.ionModeText = forcing ? 'LEWAT BATAS · DIPAKSA!' : '80% · SLOT PENUH SESAK!';
    ui.ionPct = Math.round(fillFrac * 100);
    ui.microNote = 0.90;
  }

  // =========================================================================
  // SHOT 6: 19.225 - 24.30s — 3-BEAT DENDRITE HERO (Zero camera stalls!)
  // =========================================================================
  else if (t < 24.30) {
    ui.shotId = 's6_dendrite_hero';
    const lt = t - HERO_HIT_T; // 0..5.075s
    cellStack.root.visible = true;
    cellStack.dendriteGroup.visible = true;

    bgColor.setHex(0x281e30);
    fog.color.setHex(0x281e30);
    lights.key.intensity = 2.55;
    lights.rim.color.setHex(0xff4f58);
    lights.rim.intensity = 2.35;

    // Smooth continuous 3-phase dendrite growth (ZERO 1-frame pop across flash!):
    // buds 0.28 (end Shot 5) -> steady surge 0.28->0.60 (0..0.40s) -> 100ms hitstop -> smooth creep 0.60->1.00 (0.50..1.38s)
    let erupt;
    if (lt < 0.40) erupt = lerp(0.28, 0.60, smooth(0.0, 0.40, lt));
    else if (lt < 0.50) erupt = 0.60;
    else erupt = lerp(0.60, 1.0, easeOutCubic(clamp((lt - 0.50) / 0.88)));
    cellStack.dendriteGroup.scale.set(erupt, lerp(0.78, 1.0, clamp((erupt - 0.28) / 0.72)), lerp(0.78, 1.0, clamp((erupt - 0.28) / 0.72)));

    const punch = Math.exp(-lt * 11) * Math.sin(lt * 70) * 0.11;

    if (lt < 1.60) {
      // Beat 6A (19.225-20.825s): Dynamic 3/4 eruption macro sweeping forward continuously
      const u = lt / 1.60;
      cellStack.root.rotation.set(0.05, lerp(-0.20, 0.00, u), 0);
      camera.fov = 36;
      camera.updateProjectionMatrix();
      camera.position.set(lerp(-0.42, 0.10, u) + punch, lerp(0.46, 0.12, u) + punch * 0.4, lerp(7.6, 5.5, u));
      camera.lookAt(lerp(-0.34, 0.08, u), -0.06, 0);
    } else if (lt < 3.00) {
      // Beat 6B (20.825-22.225s): Tight ECU straight onto razor tip + continuous push-in & lateral drift!
      const u = (lt - 1.60) / 1.40;
      cellStack.root.rotation.set(0.0, lerp(0.02, -0.06, u), 0);
      camera.fov = lerp(34, 29.5, u);
      camera.updateProjectionMatrix();
      camera.position.set(lerp(0.14, -0.08, u) + Math.sin(t * 9) * 0.012, lerp(0.10, -0.02, u), lerp(4.85, 4.00, u));
      camera.lookAt(0.09, -0.06, 0);
    } else {
      // Beat 6C (22.225-24.30s): Bold elevated orbital sweep + push-in for 12 um caliper (ZERO stall!)
      const u = (lt - 3.00) / 2.075;
      cellStack.root.rotation.set(lerp(0.06, -0.03, u), lerp(-0.22, 0.14, u), 0);
      camera.fov = lerp(38, 32, u);
      camera.updateProjectionMatrix();
      camera.position.set(lerp(1.05, -0.35, u), lerp(1.35, 0.12, u), lerp(7.40, 4.90, u));
      camera.lookAt(0.14, -0.05, 0);
    }

    cellStack.parkedIons.forEach((p) => {
      p.mesh.visible = true;
      p.mat.color.setHex(0xff9f38);
      p.mat.emissive.setHex(0xff4f24);
      p.mat.emissiveIntensity = 0.85;
    });

    cellStack.freeIons.forEach((fi, i) => {
      fi.mesh.visible = i < 20;
      const u = (fi.phase + t * 0.5) % 1;
      fi.mesh.position.set(
        lerp(-0.55, -1.32, u) + Math.sin(t * 6 + fi.jSeed) * 0.08,
        fi.y * 0.72,
        fi.z * 0.72
      );
      fi.mat.color.setHex(0xff6b52);
      fi.mat.emissive.setHex(0xff2e2e);
    });

    const pulse = (t * 2.1) % 1;
    cellStack.sepHeatRing.scale.setScalar(0.5 + pulse * 2.6);
    cellStack.sepHeatRing.material.opacity = (1 - pulse) * 0.90 * smooth(0.45, 0.85, lt);
    cellStack.sepMat.emissive.lerpColors(new THREE.Color(0x26b4e6), new THREE.Color(0xff4b4b), 0.35 * Math.sin(t * 8) ** 2);

    // Volumetric micro-arc ribbons strictly inside [0.09..0.21] < 0.225 separator face!
    if (lt > 0.62) {
      cellStack.arcLines.forEach((a, idx) => {
        const flicker = Math.sin(t * 58 + a.seed);
        a.mat.opacity = flicker > -0.35 ? 0.95 : 0.28;
        a.mesh.position.set(
          0.150,
          -0.06 + (idx - 2) * 0.050 + Math.sin(t * 72 + a.seed) * 0.025,
          0.05 + Math.cos(t * 64 + a.seed) * 0.025
        );
        a.mesh.rotation.z = Math.sin(t * 46 + a.seed) * 0.30;
        a.mesh.rotation.y = Math.cos(t * 38 + a.seed) * 0.14;
      });
    }

    ui.dendriteAlpha = smooth(0.14, 0.40, lt);
    ui.calSepAlpha = smooth(2.95, 3.30, lt);
    ui.calGapAlpha = lt < 2.95 ? smooth(1.25, 1.55, lt) : smooth(3.25, 2.95, lt);
    ui.microNote = 0.90;
  }

  // =========================================================================
  // SHOT 7: 24.30 - 28.30s — TRUE DIEGETIC CYCLE INFINITE LOOP + VISUAL CTA CARD!
  // During CTA (24.30-27.70s), phone sits lower & slightly smaller so #cta-card NEVER overlaps screen!
  // By Frame 848 (t=28.2667s), phone & camera lock 1/30s BEFORE Frame 0 (exact velocity, pose & screen!)
  // =========================================================================
  else {
    ui.shotId = 's7_loop_return';
    const lt = t - 24.30; // 0..4.00s
    const dtToEnd = t - DURATION; // -4.00 -> 0.00!
    heroPhone.root.visible = true;
    heroPhone.cableGroup.visible = true;

    // ctaSpace = 1 while CTA card is displayed (24.30->27.52s); card COMPLETELY fades out by 27.52s
    // BEFORE the phone rises back up (27.52 -> 28.25s) -> ZERO CTA collision!
    const ctaDropIn = smooth(0.0, 0.30, lt);
    const ctaDropOut = 1 - smooth(3.22, 3.94, lt); // rises cleanly AFTER card is already gone!
    const ctaSpace = Math.min(ctaDropIn, ctaDropOut);

    const join = smooth(0.0, 3.45, lt);
    const invJoin = 1 - join;
    const camX = (F0_CAM_X + F0_VX * dtToEnd) + (-0.55) * invJoin * invJoin;
    const camY = (F0_CAM_Y + F0_VY * dtToEnd) + (0.45) * invJoin * invJoin;
    const camZ = (F0_CAM_Z + F0_VZ * dtToEnd) + 2.45 * ctaSpace;
    camera.fov = 38;
    camera.updateProjectionMatrix();
    camera.position.set(camX, camY, camZ);
    camera.lookAt(0.28, -0.58 + 0.72 * ctaSpace, 0);

    heroPhone.root.rotation.y = (F0_ROT_Y + F0_VRY * dtToEnd) + 0.48 * invJoin * invJoin;
    heroPhone.root.rotation.x = (F0_ROT_X + F0_VRX * dtToEnd) - 0.08 * invJoin * invJoin;
    heroPhone.root.position.set(0, 0.72 + bobY - 0.78 * ctaSpace, 0);
    heroPhone.root.scale.setScalar(1.0 - 0.14 * ctaSpace);

    // Screen: 80% safe limit -> brief 100% warning -> rapid reset to 30% climbing cleanly to 38.0% at F0!
    let pct, mode, watts, label, subLabel;
    if (t < 26.15) {
      pct = 80;
      mode = 'full';
      watts = 18;
      label = 'LIMIT AMAN 80%';
      subLabel = 'UMUR BATERAI AWET';
    } else if (t < 27.18) {
      pct = Math.round(lerp(82, 100, smooth(26.15, 26.85, t)));
      mode = 'wall';
      watts = 8;
      label = 'GAS 100% · CV REM';
      subLabel = 'ARUS DIPANGKAS BMS';
    } else if (t < 27.60) {
      pct = lerp(100, 19.2, easeInOut((t - 27.18) / 0.42));
      mode = 'turbo';
      watts = 65;
      label = 'FAST CHARGING';
      subLabel = 'MODE CC · ARUS PENUH';
    } else {
      // Exact matching upward slope (~26.9%/s) arriving at 38.0% RIGHT at t=28.300 (Frame 0)!
      pct = 38.0 + (t - DURATION) * 26.9;
      mode = 'turbo';
      watts = 65;
      label = 'FAST CHARGING';
      subLabel = 'MODE CC · ARUS PENUH';
    }

    heroPhone.screenCtrl.update({ pct: clamp(pct, 5, 100), mode, watts, timeSec: t, label, subLabel });

    // Turbo cable rings lock seamlessly onto exact Frame 0 phase as t -> DURATION!
    const isTurbo = mode === 'turbo';
    heroPhone.plugCollar.material.color.setHex(isTurbo ? 0x38e8ff : mode === 'full' ? 0xffd147 : 0xff4b4b);
    heroPhone.plugCollar.material.emissive.setHex(isTurbo ? 0x16a8cc : mode === 'full' ? 0xb8860b : 0xcc2020);
    heroPhone.pulseRings.forEach((r) => {
      const pRaw = ((r.phase + dtToEnd * RING_SPEED_TURBO) % 1 + 1) % 1;
      const prog = 1 - pRaw;
      heroPhone.cordCurve.getPointAt(prog, _v);
      heroPhone.cordCurve.getTangentAt(prog, _t);
      r.mesh.position.copy(_v);
      r.mesh.lookAt(_v.x + _t.x, _v.y + _t.y, _v.z + _t.z);
      r.mat.color.setHex(isTurbo ? 0x38e8ff : mode === 'full' ? 0xffd147 : 0xff6262);
      r.mat.opacity = 0.88 * Math.sin(prog * Math.PI);
    });

    // Visual CTA Card fades IN cleanly (24.42->24.66) and fades OUT COMPLETELY by 27.52s (0.78s before seam, BEFORE phone rises!)
    const ctaIn = smooth(24.42, 24.66, t);
    const ctaOut = 1 - smooth(27.22, 27.52, t);
    ui.ctaAlpha = Math.min(ctaIn, ctaOut);
    ui.ctaActive = t >= 25.90 ? 2 : t >= 24.60 ? 1 : 0;
  }

  return ui;
}
