// Deterministic shot choreography & physics evaluator for Hari 5 (32.200s @ 30fps, zero nondeterminism).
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
export const easeOutBack = (u) => {
  const c = clamp(u);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
};

const _v = new THREE.Vector3();
const _t = new THREE.Vector3();

// Whip transition pulse (kinetic bright-cyan wash <= 0.14s, ZERO dip-to-black!)
const WHIP_CENTERS = [3.52, 6.48, 11.20, 15.68, 27.68];
export function getWhipAmount(t) {
  let w = 0;
  for (const c of WHIP_CENTERS) {
    const d = Math.abs(t - c);
    if (d < 0.11) w = Math.max(w, Math.cos((d / 0.11) * (Math.PI / 2)) ** 2);
  }
  return w;
}

// Crisp flash right on 80% Hook Slam (2.54s) & Hero Dendrite Hitstop (21.29s)!
export function getImpactFlash(t) {
  let f = 0;
  if (t >= 2.52 && t <= 2.74) f = Math.max(f, (1 - (t - 2.52) / 0.22) ** 2 * 0.48);
  if (t >= 21.29 && t <= 21.56) f = Math.max(f, (1 - (t - 21.29) / 0.27) ** 2 * 0.72);
  return f;
}

export function evaluateScene(t, state) {
  const { camera, heroPhone, cellStack, ctaPhones, motes, stage, lights, bgColor, fog } = state;

  // Ambient drifting motes (always alive)
  motes.items.forEach((it) => {
    it.m.position.x = it.bx + Math.sin(t * it.spd + it.ph) * 0.35;
    it.m.position.y = it.by + Math.cos(t * it.spd * 0.8 + it.ph) * 0.42;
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

  // Visibility defaults
  heroPhone.root.visible = false;
  cellStack.root.visible = false;
  ctaPhones.group.visible = false;
  stage.visible = true;

  // Studio background defaults (rich bright-enough sapphire slate, NEVER crushed black!)
  bgColor.setHex(0x1f3047);
  fog.color.setHex(0x1f3047);
  lights.key.color.setHex(0xfff5e4);
  lights.key.intensity = 2.4;
  lights.rim.color.setHex(0x6fe8ff);
  lights.rim.intensity = 1.4;
  lights.hemi.intensity = 1.2;

  // Reset phone defaults
  heroPhone.root.position.set(0, -0.35, 0);
  heroPhone.root.rotation.set(0, 0, 0);
  heroPhone.backCover.position.set(0, 0, -0.275);
  heroPhone.backCover.rotation.set(0, 0, 0);
  heroPhone.pouch.position.set(0, -0.58, -0.195);
  heroPhone.slamRing.material.opacity = 0;

  // Reset cell stack defaults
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

  // =========================================================================
  // SHOT 1: 0.00 - 3.52s — Macro HUD Surge (Frame 0 In Medias Res -> 80% Wall Slam!)
  // =========================================================================
  if (t < 3.52) {
    ui.shotId = 's1_hud_surge';
    heroPhone.root.visible = true;

    const u = t / 3.52;
    const hit80 = t >= 2.54;

    // Fast charging counter rockets 38% -> 80% by t=2.50s, then stalls hard at 80%!
    const pct = hit80 ? 80 + smooth(2.54, 3.52, t) * 0.6 : lerp(38, 80, easeOutCubic(t / 2.50));
    const watts = hit80 ? Math.round(lerp(65, 18, smooth(2.54, 3.10, t))) : 65;

    heroPhone.screenCtrl.update({
      pct,
      mode: hit80 ? 'wall' : 'turbo',
      watts,
      timeSec: t,
      label: hit80 ? 'BATAS 80% · REM!' : 'FAST CHARGING',
      subLabel: hit80 ? 'TEGANGAN 4,35 V TERKUNCI' : 'MODE CC · ARUS PENUH',
    });

    // Camera pulled back cleanly so full phone + braided USB-C cable sit cleanly ABOVE caption band!
    const shake = hit80 ? Math.exp(-(t - 2.54) * 18) * Math.sin((t - 2.54) * 90) * 0.12 : 0;
    const camZ = lerp(14.0, 12.6, easeInOut(u));
    const camX = lerp(-0.35, 0.30, easeInOut(u)) + shake;
    const camY = lerp(0.50, 0.15, easeInOut(u)) + shake * 0.5;
    camera.fov = 38;
    camera.updateProjectionMatrix();
    camera.position.set(camX, camY, camZ);
    camera.lookAt(0.28, -0.58, 0);

    // Subtle heroic phone angle + slam bounce when hitting 80% wall (raised so caption clears bezel!)
    const bounce = hit80 ? Math.exp(-(t - 2.54) * 14) * Math.sin((t - 2.54) * 42) * 0.08 : 0;
    heroPhone.root.rotation.y = lerp(0.20, -0.05, easeInOut(u)) + bounce;
    heroPhone.root.rotation.x = lerp(-0.05, 0.02, easeInOut(u));
    heroPhone.root.position.y = 0.72 + Math.sin(t * 2.2) * 0.04;

    // Animated turbo pulse rings racing UP the braided USB-C cable into the phone!
    const ringSpeed = hit80 ? 0.35 : 2.35;
    heroPhone.plugCollar.material.color.setHex(hit80 ? 0xff4b4b : 0x38e8ff);
    heroPhone.plugCollar.material.emissive.setHex(hit80 ? 0xcc2020 : 0x16a8cc);
    heroPhone.pulseRings.forEach((r) => {
      // travel from curve u=1 (source) -> u=0 (phone port)
      const prog = 1 - ((r.phase + t * ringSpeed) % 1);
      heroPhone.cordCurve.getPointAt(prog, _v);
      heroPhone.cordCurve.getTangentAt(prog, _t);
      r.mesh.position.copy(_v);
      r.mesh.lookAt(_v.x + _t.x, _v.y + _t.y, _v.z + _t.z);
      r.mat.color.setHex(hit80 ? 0xff6262 : 0x38e8ff);
      r.mat.opacity = 0.85 * Math.sin(prog * Math.PI);
    });

    // Slam shock ring + deflection sparks right at 80% (2.54s)
    if (hit80) {
      const sAge = (t - 2.54) / 0.65;
      if (sAge >= 0 && sAge <= 1) {
        const sc = 0.35 + easeOutCubic(sAge) * 1.95;
        heroPhone.slamRing.scale.set(sc, sc, 1);
        heroPhone.slamRing.material.opacity = (1 - sAge) * 0.88;
      }
      heroPhone.sparks.forEach((sp, i) => {
        const sa = clamp((t - 2.54) / 0.55);
        const dist = sa * sp.spd * 0.9;
        sp.mesh.position.set(Math.cos(sp.ang) * dist, Math.sin(sp.ang) * dist, sp.zOff * sa);
        sp.mat.opacity = (1 - sa) * (i % 2 ? 0.95 : 0.72);
      });
    } else {
      heroPhone.sparks.forEach((sp) => (sp.mat.opacity = 0));
    }

    // Don't double-stack hookChip on top of phone's own glowing screen pill!
    ui.hookChip = 0;
    ui.hookWarn = hit80;
    ui.hookText = hit80 ? '80% · REM ARUS AKTIF' : 'FAST CHARGE · CC MODE';
  }

  // =========================================================================
  // SHOT 2: 3.52 - 6.48s — Ported /graph CC-CV Power & Voltage Curve Insert!
  // =========================================================================
  else if (t < 6.48) {
    ui.shotId = 's2_graph_cccv';
    ui.graphAlpha = 1;
    ui.graphLocalT = t - 3.52;
    // Keep lightweight bg scene softly visible behind translucent overlay if needed
    camera.position.set(0, 0, 12);
    camera.lookAt(0, 0, 0);
  }

  // =========================================================================
  // SHOT 3: 6.48 - 11.20s — Diegetic Laser Slice Phone -> Exploded Battery Cell Breakdown!
  // =========================================================================
  else if (t < 11.20) {
    ui.shotId = 's3_slice_breakdown';
    const lt = t - 6.48; // 0..4.72s

    if (lt < 2.25) {
      // Phase A: 3/4 phone faces rear to camera; back cover slides SIDEWAYS left (never blocking lens!)
      // exposing crisp silver Li-ion pouch cell (4.500 mAh) & emerald BMS IC PCB!
      heroPhone.root.visible = true;
      heroPhone.cableGroup.visible = true;
      heroPhone.pulseRings.forEach((r) => (r.mat.opacity = 0.45));

      const lift = smooth(0.22, 1.15, lt);
      const turn = easeInOut(clamp(lt / 0.72));
      heroPhone.root.rotation.y = lerp(2.75, 3.06, turn) + Math.sin(lt * 1.4) * 0.04;
      heroPhone.root.rotation.x = lerp(0.14, 0.04, turn);
      heroPhone.root.position.set(lerp(0.10, 0.35, lift), 0.78, 0);

      // In phone local space (rotated ~PI around Y), local +X = world -X (LEFT), local -Z = world +Z (toward cam)
      heroPhone.backCover.position.set(lift * 2.15, lift * 0.22, -0.275 - lift * 0.42);
      heroPhone.backCover.rotation.y = lift * 0.35;

      // Glowing BMS LED pulse
      heroPhone.bmsLed.scale.setScalar(1.0 + Math.sin(t * 14) * 0.28);

      camera.fov = 38;
      camera.updateProjectionMatrix();
      camera.position.set(lerp(2.2, 0.90, turn), 0.65, lerp(14.8, 13.4, smooth(0.2, 2.0, lt)));
      camera.lookAt(0.18, -0.25, 0);

      // Subtle glowing cyan laser line appears at end of phase A
      if (lt > 1.78) {
        cellStack.root.visible = true;
        cellStack.root.scale.setScalar(smooth(1.78, 2.25, lt) * 0.36);
        cellStack.root.position.set(-1.35, -0.05, 0.45);
      }
    } else {
      // Phase B: Unrolled 4-Layer Battery Cell Stack cleanly in LEFT HALF with /breakdown Right-Column Labels (R<=84%)!
      cellStack.root.visible = true;
      const bt = lt - 2.25; // 0..2.47s
      const exp = easeOutBack(clamp(bt / 0.78));

      cellStack.root.position.set(-0.98, 0.45, 0.0);
      cellStack.root.scale.setScalar(lerp(0.45, 0.43, smooth(0, 0.8, bt)));
      cellStack.root.rotation.y = lerp(-0.22, -0.14, smooth(0, 2.4, bt));
      cellStack.root.rotation.x = 0.14;

      // Explode layers smoothly along X so every component reads crystal clear!
      cellStack.cathodeGroup.position.x = lerp(1.5, 2.42, exp);
      cellStack.sepGroup.position.x = lerp(0.15, 0.26, exp);
      cellStack.anodeGroup.position.x = lerp(-1.25, -2.02, exp);
      cellStack.bmsBar.position.y = lerp(1.85, 2.66, exp);

      // Laser cut plane sweeps cleanly across once during entry
      if (bt < 0.75) {
        cellStack.laserPlane.position.x = lerp(-3.0, 3.2, bt / 0.75);
        cellStack.laserPlane.material.opacity = Math.sin((bt / 0.75) * Math.PI) * 0.78;
      }

      // Gently display ~45% parked ions inside graphite shelves
      cellStack.parkedIons.forEach((p, idx) => {
        p.mesh.visible = idx % 2 === 0;
        p.mat.color.setHex(0xffd147);
        p.mat.emissive.setHex(0xffae24);
        p.mat.emissiveIntensity = 0.78;
      });
      cellStack.freeIons.forEach((fi, i) => {
        const u = (fi.phase + t * fi.spd * 0.45) % 1;
        fi.mesh.position.set(lerp(1.9, -1.35, u), fi.y, fi.z);
        fi.mesh.visible = i < 16;
      });

      camera.fov = 38;
      camera.updateProjectionMatrix();
      camera.position.set(0.15, 0.72, 14.8);
      camera.lookAt(0.22, -0.05, 0);

      ui.bdAlpha = smooth(0.05, 0.35, bt);
      ui.bdLeadT = bt;
      ui.microNote = ui.bdAlpha * 0.85;
    }
  }

  // =========================================================================
  // SHOT 4: 11.20 - 15.68s — 3/4 High-Diagonal Follow-Cam tracking Li+ ions into open graphite!
  // =========================================================================
  else if (t < 15.68) {
    ui.shotId = 's4_ion_flow';
    const lt = t - 11.20; // 0..4.48s
    cellStack.root.visible = true;

    // Sweeping 3/4 elevated diagonal -> lower side angle (distinct from Shot 3 flat diagram & Shot 5 low macro!)
    const glide = easeInOut(lt / 4.48);
    cellStack.root.rotation.set(lerp(0.14, 0.06, glide), lerp(-0.34, -0.10, glide), 0);
    camera.fov = 38;
    camera.updateProjectionMatrix();
    camera.position.set(
      lerp(2.85, -0.55, glide),
      lerp(1.95, 0.18, glide),
      lerp(10.8, 8.9, glide)
    );
    camera.lookAt(lerp(0.45, -0.85, glide), -0.15, 0);

    // Fill graphite slots steadily 18% -> 62% during shot!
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

    // Free Li+ ions surge freely right->left straight through the translucent 12 um separator!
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

    ui.ionHudAlpha = smooth(0.08, 0.35, lt);
    ui.ionMode = 'open';
    ui.ionModeText = 'SLOT GRAFIT · TERBUKA';
    ui.ionPct = Math.round(fillFrac * 100);
    ui.microNote = 0.85;
  }

  // =========================================================================
  // SHOT 5: 15.68 - 21.29s — ECU Macro Saturated Graphite & Crowd Pile-Up (Forced Charge!)
  // =========================================================================
  else if (t < 21.29) {
    ui.shotId = 's5_anode_crowd';
    const lt = t - 15.68; // 0..5.61s
    const forcing = t >= 19.65; // "Kalau arus tetap dipaksa ngebut,"
    const vacWindow = t >= 21.19; // 100ms pre-impact vacuum beat!

    cellStack.root.visible = true;

    // Warm danger tint ramping up during forced current
    const heat = forcing ? smooth(19.65, 21.18, t) : 0;
    bgColor.lerpColors(new THREE.Color(0x1f3047), new THREE.Color(0x2e1f2d), heat * 0.85);
    fog.color.copy(bgColor);
    lights.rim.color.lerpColors(new THREE.Color(0x6fe8ff), new THREE.Color(0xff5252), heat);
    lights.rim.intensity = lerp(1.4, 2.2, heat);

    // Distinct low-angle claustrophobic push-in across crowded anode face -> rising shake on forced charge!
    const push = easeInOut(lt / 5.61);
    cellStack.root.rotation.set(-0.08, lerp(0.24, 0.08, push), 0);
    const vib = forcing && !vacWindow ? Math.sin(t * 74) * 0.045 * heat : 0;
    camera.fov = lerp(38, 35, push);
    camera.updateProjectionMatrix();
    camera.position.set(
      lerp(1.25, 0.25, push) + vib,
      lerp(-1.15, -0.35, push) + vib * 0.6,
      lerp(8.4, 6.4, push)
    );
    camera.lookAt(-0.48, -0.05, 0);

    // Graphite shelves pack to 80% -> 94% FULL! ("slot parkirnya penuh sesak!")
    const fillFrac = lerp(0.76, 0.96, smooth(0.0, 2.8, lt));
    const nFilled = Math.floor(fillFrac * cellStack.parkedIons.length);
    cellStack.parkedIons.forEach((p, idx) => {
      const slotOrder = (idx * 5) % cellStack.parkedIons.length;
      p.mesh.visible = slotOrder < nFilled;
      p.mat.color.setHex(forcing ? 0xffa838 : 0xffd147);
      p.mat.emissive.setHex(forcing ? 0xff5a24 : 0xffa51f);
      p.mat.emissiveIntensity = 0.85 + heat * 0.45;
      p.mesh.scale.setScalar(1.0 + Math.sin(t * 10 + idx) * 0.03 * heat);
    });

    // Free incoming ions slam into the full anode surface, bounce back & crowd chaotically!
    cellStack.freeIons.forEach((fi, i) => {
      fi.mesh.visible = true;
      const spd = forcing ? 1.85 : 0.72;
      const u = (fi.phase + t * fi.spd * spd) % 1;
      // Approach wall at x=-1.18, bounce off & pile up near front face!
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

    // Tiny shivering frost seeds emerge smoothly right before the Vacuum Beat!
    if (t > 20.55) {
      cellStack.dendriteGroup.visible = true;
      const seedGrow = smooth(20.55, 21.19, t) * 0.18;
      cellStack.dendriteGroup.scale.set(seedGrow, 0.55 + seedGrow * 1.1, 0.55 + seedGrow * 1.1);
    }

    ui.ionHudAlpha = vacWindow ? 0.2 : 1.0;
    ui.ionMode = forcing ? 'force' : 'full';
    ui.ionModeText = forcing ? 'ARUS DIPAKSA NGEBUT!' : '80% · SLOT PENUH SESAK!';
    ui.ionPct = Math.round(fillFrac * 100);
    ui.microNote = 0.85;
  }

  // =========================================================================
  // SHOT 6: 21.29 - 27.68s — 3-BEAT DENDRITE HERO (Approach -> Hitstop -> ECU 1um -> 12um Profile!)
  // =========================================================================
  else if (t < 27.68) {
    ui.shotId = 's6_dendrite_hero';
    const lt = t - 21.29; // 0..6.39s
    cellStack.root.visible = true;
    cellStack.dendriteGroup.visible = true;

    bgColor.setHex(0x281e30);
    fog.color.setHex(0x281e30);
    lights.key.intensity = 2.55;
    lights.rim.color.setHex(0xff4f58);
    lights.rim.intensity = 2.35;

    // 3-phase progressive growth (ZERO pop!): rapid surge 0.18->0.82 (0..0.28s) -> micro-hitstop freeze (0.28..0.38s) -> slow-mo creep 0.82->1.00 (0.38..1.15s)
    let erupt;
    if (lt < 0.28) erupt = lerp(0.18, 0.82, easeOutCubic(lt / 0.28));
    else if (lt < 0.38) erupt = 0.82; // 100ms tension hitstop!
    else erupt = lerp(0.82, 1.0, easeOutCubic(clamp((lt - 0.38) / 0.77)));
    cellStack.dendriteGroup.scale.set(erupt, lerp(0.75, 1.0, erupt), lerp(0.75, 1.0, erupt));

    // Kinetic punch recoil right at t=21.29s!
    const punch = Math.exp(-lt * 11) * Math.sin(lt * 70) * 0.11;

    // 3 distinct framing beats so screen NEVER stalls >1.5s!
    if (lt < 2.20) {
      // Beat 6A (21.29-23.49s): 3/4 eruption macro sweeping forward with growing silver needle
      const u = easeInOut(lt / 2.20);
      cellStack.root.rotation.set(0.05, lerp(-0.18, -0.02, u), 0);
      camera.fov = 36;
      camera.updateProjectionMatrix();
      camera.position.set(lerp(-0.35, 0.08, u) + punch, lerp(0.42, 0.14, u) + punch * 0.4, lerp(7.4, 5.8, u));
      camera.lookAt(lerp(-0.32, 0.06, u), -0.06, 0);
    } else if (lt < 4.00) {
      // Beat 6B (23.49-25.29s): Tight ECU straight onto razor tip + 1 um electric arc gap!
      const u = easeInOut((lt - 2.20) / 1.80);
      cellStack.root.rotation.set(0.0, 0.0, 0);
      camera.fov = lerp(34, 31, u);
      camera.updateProjectionMatrix();
      camera.position.set(0.08 + Math.sin(t * 9) * 0.015, lerp(0.08, 0.00, u), lerp(4.75, 4.35, u));
      camera.lookAt(0.09, -0.06, 0);
    } else {
      // Beat 6C (25.29-27.68s): Clean slightly-elevated profile reveal for horizontal 12 um thickness caliper!
      const u = easeInOut((lt - 4.00) / 2.39);
      cellStack.root.rotation.set(0.0, 0.0, 0);
      camera.fov = 36;
      camera.updateProjectionMatrix();
      camera.position.set(0.18, lerp(0.92, 0.36, u), lerp(6.6, 5.9, u));
      camera.lookAt(0.14, -0.05, 0);
    }

    // All graphite slots packed glowing hot amber
    cellStack.parkedIons.forEach((p) => {
      p.mesh.visible = true;
      p.mat.color.setHex(0xff9f38);
      p.mat.emissive.setHex(0xff4f24);
      p.mat.emissiveIntensity = 0.85;
    });

    // Free ions cluster around dendrite base feeding metal plating growth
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

    // Thermal warning ripple pulsing right on the 12 um separator face ahead of the frozen needle tip!
    const pulse = (t * 2.1) % 1;
    cellStack.sepHeatRing.scale.setScalar(0.5 + pulse * 2.6);
    cellStack.sepHeatRing.material.opacity = (1 - pulse) * 0.90 * smooth(0.45, 0.85, lt);
    cellStack.sepMat.emissive.lerpColors(new THREE.Color(0x26b4e6), new THREE.Color(0xff4b4b), 0.35 * Math.sin(t * 8) ** 2);

    // Volumetric glowing micro-arc ribbons ONLY once needle nears separator (x strictly inside [0.09..0.21] < 0.225!)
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

    ui.dendriteAlpha = smooth(0.14, 0.42, lt);
    ui.calSepAlpha = smooth(4.05, 4.45, lt); // Appears cleanly on Beat 6C "membran tipis 12 mikron!"
    ui.calGapAlpha = lt < 4.05 ? smooth(1.65, 2.05, lt) : smooth(4.45, 4.05, lt); // Shown during ECU, fades cleanly during 6C!
    ui.microNote = 0.85;
  }

  // =========================================================================
  // SHOT 7: 27.68 - 32.20s — Dual Hero Phone Stand OTS Debate CTA (80% vs 100%!)
  // =========================================================================
  else {
    ui.shotId = 's7_cta_dual';
    const lt = t - 27.68; // 0..4.52s
    ctaPhones.group.visible = true;

    bgColor.setHex(0x213249);
    fog.color.setHex(0x213249);
    lights.key.intensity = 2.45;
    lights.rim.color.setHex(0x74e8ff);
    lights.rim.intensity = 1.35;

    // Pull camera back & shift target slightly right (+0.26) so BOTH phones sit cleanly ABOVE caption & inside [6%..84%]!
    const u = easeInOut(lt / 4.52);
    camera.fov = 38;
    camera.updateProjectionMatrix();
    camera.position.set(lerp(0.18, 0.34, u), lerp(0.58, 0.34, u), lerp(15.2, 14.0, u));
    camera.lookAt(0.28, -0.62, 0);

    // Subtle alive float & unplugged cable sway on Left (80% auto-limit!)
    ctaPhones.left.g.position.y = -0.06 + Math.sin(t * 2.1) * 0.05;
    ctaPhones.right.g.position.y = -0.06 + Math.sin(t * 2.1 + 1.4) * 0.05;
    ctaPhones.unplugPlug.position.y = -2.86 - Math.sin(t * 2.8) * 0.05;

    // Highlight active debate team tightly on VO cue (inactive halo dims clean to 0.08!)
    // "tim cabut cas di 80%" -> 28.99-30.56s | "atau wajib 100%" -> 30.60-31.95s
    const active = t >= 30.58 ? 2 : t >= 28.88 ? 1 : 0;
    ctaPhones.left.halo.scale.setScalar(active === 1 ? 1.07 + Math.sin(t * 10) * 0.03 : 0.94);
    ctaPhones.left.halo.material.opacity = active === 1 ? 0.94 : 0.08;
    ctaPhones.right.halo.scale.setScalar(active === 2 ? 1.07 + Math.sin(t * 10) * 0.03 : 0.94);
    ctaPhones.right.halo.material.opacity = active === 2 ? 0.94 : 0.08;

    ui.ctaAlpha = smooth(0.08, 0.36, lt);
    ui.ctaActive = active;
  }

  return ui;
}
