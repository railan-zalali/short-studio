// Deterministic time-driven shot choreography for Hari 7 (synced to vo_timed.wav, 31.60s).
import * as THREE from 'three';
import { DERM_BOT_Y, EPI_BOT_Y, SKIN_TOP_Y, SLAB_D } from './models.js';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / Math.max(1e-5, b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const outCubic = (x) => 1 - Math.pow(1 - clamp(x), 3);
export const inOutCubic = (x) => {
  const t = clamp(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};

// Brief kinetic whip flashes strictly <= 0.12 s (ZERO dip-to-black!)
const WHIP_TIMES = [2.78, 5.65, 10.68, 14.68, 21.40, 24.00, 26.52];
export function getWhipAmount(t) {
  let w = 0;
  for (const wt of WHIP_TIMES) {
    const d = Math.abs(t - wt);
    if (d < 0.08) {
      w = Math.max(w, 1 - d / 0.08);
    }
  }
  return w;
}

export function getImpactFlash(t) {
  // Subtle micro flashes at needle alarm (0.58) & hero dermis breach (18.66)
  let f = 0;
  if (t >= 0.56 && t < 0.80) f = Math.max(f, (1 - (t - 0.56) / 0.24) * 0.28);
  if (t >= 18.66 && t < 18.92) f = Math.max(f, (1 - (t - 18.66) / 0.26) * 0.52);
  return f;
}

export function evaluateScene(t, state) {
  const {
    camera,
    skin,
    needle,
    proboscis,
    debateMosq,
    motes,
    stagePlate,
    lights,
    bgColor,
    fog,
  } = state;

  // Reset global baseline visibility
  skin.group.visible = true;
  stagePlate.visible = true;
  needle.visible = false;
  proboscis.root.visible = true;
  debateMosq.group.visible = false;
  proboscis.legsGroup.visible = false;
  proboscis.legsGroup.position.y = 0;
  proboscis.headGroup.visible = false;
  proboscis.sheathGroup.visible = true;
  proboscis.salivaDrops.forEach((d) => { d.visible = false; });
  skin.laserBar.material.opacity = 0;
  skin.rimFront.visible = true;
  skin.epiFront.visible = true;
  skin.epiFront.position.x = 0;
  skin.epiFront.material.opacity = 0.72;
  skin.glassCover.visible = true;
  skin.glassCover.position.x = 0;
  skin.glassCover.material.opacity = 0.36;
  skin.clearanceRing.material.opacity = 0;
  skin.clearanceRing.position.set(0.85, -1.72, 1.72);
  skin.painRings.forEach((r) => { r.material.opacity = 0; });
  skin.itchRings.forEach((r) => { r.material.opacity = 0; });
  skin.itchDome.material.opacity = 0;
  skin.sawSparks.forEach((s) => { s.sprite.material.opacity = 0; });
  skin.setDimple(0, 0, 0, 1.5);
  skin.setNerveAlarm('left', 0, t);
  skin.setNerveAlarm('right', 0, t);
  skin.updateCapillary(t);
  motes.update(t);
  proboscis.resetAssembled();

  // Baseline cool microscopy lighting (never crushed black!)
  bgColor.set('#1a2a3c');
  fog.color.set('#1a2a3c');
  fog.near = 36;
  fog.far = 90;
  lights.hemi.intensity = 1.18;
  lights.key.intensity = 2.45;
  lights.key.position.set(8, 16, 14);
  lights.rim.intensity = 1.35;
  camera.fov = 38;
  camera.setViewOffset(1080, 1920, 0, 0, 1080, 1920);
  camera.updateProjectionMatrix();

  // UI state return object
  const ui = {
    shotId: '01a_hook_needle',
    needleChip: 0,
    mosqChip: 0,
    bdAlpha: 0,
    bdLeadT: 0,
    sliceAlpha: 0,
    sawHud: 0,
    forceHud: 0,
    graphAlpha: 0,
    graphLocalT: 0,
    nerveCmp: 0,
    histamineChip: 0,
    ctaAlpha: 0,
    ctaActive: 0,
    microNote: t > 0.25 && t < 21.35 ? 0.85 : 0,
  };

  // =========================================================================
  // SHOT 1A: Extreme Macro Scale Side-by-Side (0.00 -> 2.78s)
  // Full gleaming giant 23G steel syringe bevel + slender mosquito proboscis!
  // =========================================================================
  if (t < 2.78) {
    ui.shotId = '01a_hook_needle';
    needle.visible = true;
    skin.epiFront.material.opacity = 0.22;
    skin.glassCover.material.opacity = 0.12;

    const plunge = smooth(0.0, 0.56, t);
    const press = smooth(0.56, 1.05, t);
    const rebound = smooth(1.60, 2.75, t) * 0.14;
    const ny = lerp(2.6, -0.05, outCubic(plunge)) - press * 0.92 + rebound;
    needle.position.set(-1.65, ny, 1.05);
    needle.rotation.set(0.05, -0.32, -0.04);

    const dimpleDepth = Math.max(0, press * 1.15 - rebound * 0.45);
    skin.setDimple(-1.65, 1.05, dimpleDepth, 1.55);

    const alarm = smooth(0.56, 0.86, t);
    skin.setNerveAlarm('left', alarm, t);
    if (alarm > 0.01) {
      skin.painRings.forEach((rm, i) => {
        const rp = ((t - 0.56 + i * 0.24) % 0.95) / 0.95;
        if (t - 0.56 + i * 0.24 >= 0) {
          rm.position.set(-1.65, SKIN_TOP_Y + 0.08 - dimpleDepth * 0.12, 1.05);
          rm.scale.setScalar(0.8 + rp * 3.4);
          rm.material.opacity = (1 - rp) * 0.72 * alarm;
        }
      });
    }

    // Mosquito proboscis hovering poised feather-light on the RIGHT (no dimple!)
    proboscis.root.position.set(1.85, 0.85 + Math.sin(t * 2.2) * 0.08, 1.05);
    proboscis.root.rotation.set(0.02, 0.22, 0.04);
    proboscis.headGroup.visible = true;
    proboscis.updateSheath({ bendAmount: 0, openAmount: 0, anchorTipY: 0, topY: proboscis.bladeLen });

    const shake = t >= 0.56 && t < 0.82 ? Math.sin(t * 78) * 0.10 * (1 - (t - 0.56) / 0.26) : 0;
    const camPush = smooth(0.0, 2.78, t);
    camera.fov = 38;
    camera.setViewOffset(1080, 1920, 48, 0, 1080, 1920); // balance cleanly away from right UI rail
    camera.updateProjectionMatrix();
    camera.position.set(
      lerp(0.6, -0.25, camPush) + shake,
      lerp(3.6, 2.75, camPush) + shake * 0.4,
      lerp(22.8, 20.4, camPush)
    );
    camera.lookAt(0.0, -0.2, 0.8);
    ui.needleChip = smooth(0.32, 0.55, t) * (1 - smooth(2.55, 2.76, t));
  }

  // =========================================================================
  // SHOT 1B: Rack-Focus Macro Push-In onto Mosquito Proboscis (2.78 -> 5.65s)
  // =========================================================================
  else if (t < 5.65) {
    ui.shotId = '01b_hook_mosquito';
    const lt = t - 2.78;
    needle.visible = true;
    needle.position.set(-2.95, 0.5, 0.5);
    needle.rotation.set(0.05, -0.32, -0.04);
    skin.epiFront.material.opacity = 0.25;
    skin.glassCover.material.opacity = 0.14;

    const land = smooth(0.0, 0.35, lt);
    const py = lerp(0.85, 0.02, outCubic(land));
    proboscis.root.position.set(0.65, py, 1.15);
    proboscis.root.rotation.set(0.0, 0.18, 0.02);
    proboscis.headGroup.visible = true;
    proboscis.legsGroup.visible = true;

    const peek = smooth(1.15, 2.60, lt);
    proboscis.updateSheath({ bendAmount: 0, openAmount: peek * 0.36, anchorTipY: 0, topY: proboscis.bladeLen });
    proboscis.setExplode(peek * 0.18);

    const push = smooth(0.0, 2.85, lt);
    camera.fov = lerp(38, 32, push);
    camera.setViewOffset(1080, 1920, 48, 0, 1080, 1920);
    camera.updateProjectionMatrix();
    camera.position.set(lerp(2.4, 2.0, push), lerp(2.8, 2.0, push), lerp(18.5, 11.2, push));
    camera.lookAt(0.45, lerp(0.9, 1.8, push), 1.0);
    ui.mosqChip = smooth(0.25, 0.50, lt) * (1 - smooth(2.60, 2.82, lt));
  }

  // =========================================================================
  // SHOT 2: Exploded /breakdown 3D 6-Stylet Showcase (5.65 -> 10.68s)
  // Proboscis framed cleanly LEFT of 01-06 leader column (x<=886px)!
  // =========================================================================
  else if (t < 10.68) {
    ui.shotId = '02_breakdown_6';
    const lt = t - 5.65;
    skin.group.visible = false;
    stagePlate.visible = false;
    bgColor.set('#14202e');
    fog.color.set('#14202e');
    lights.hemi.intensity = 1.10;
    lights.key.intensity = 2.65;
    lights.key.position.set(-7, 10, 12);
    lights.rim.intensity = 1.75;

    camera.fov = 38;
    camera.setViewOffset(1080, 1920, 165, 0, 1080, 1920);
    camera.updateProjectionMatrix();

    const openSheath = inOutCubic(smooth(0.15, 1.10, lt));
    const explode = inOutCubic(smooth(0.85, 2.15, lt));
    proboscis.root.position.set(-0.20, -2.05, 0);
    proboscis.root.rotation.set(
      0.05 + Math.sin(lt * 0.9) * 0.03,
      lerp(-0.34, 0.30, smooth(0.0, 5.03, lt)),
      -0.04
    );
    proboscis.updateSheath({ bendAmount: 0, openAmount: openSheath * 0.82, anchorTipY: 0, topY: proboscis.bladeLen });
    proboscis.setExplode(explode);

    camera.position.set(0.3, 0.95 + 0.14 * Math.sin(lt * 0.8), 23.4 - smooth(0.0, 5.0, lt) * 1.4);
    camera.lookAt(0.15, 0.65, 0);

    ui.bdAlpha = smooth(0.05, 0.42, lt) * (1 - smooth(4.78, 5.02, lt));
    ui.bdLeadT = Math.max(0, lt - 1.55);
  }

  // =========================================================================
  // SHOT 3: Diegetic Cross-Section Slice + Labium Bend (10.68 -> 14.68s)
  // =========================================================================
  else if (t < 14.68) {
    ui.shotId = '03_labium_bend';
    const lt = t - 10.68;

    // Laser scan bar sweeps down cleanly, removing BOTH glassCover & epiFront cutaway wall!
    const sliceP = inOutCubic(smooth(0.05, 0.95, lt));
    skin.laserBar.position.y = lerp(SKIN_TOP_Y + 0.25, DERM_BOT_Y - 0.1, sliceP);
    skin.laserBar.material.opacity = sliceP > 0 && sliceP < 0.98 ? 0.95 : 0;
    skin.glassCover.position.x = sliceP * 14.5;
    skin.glassCover.material.opacity = (1 - sliceP) * 0.45;
    skin.epiFront.position.x = sliceP * 14.5;
    skin.epiFront.material.opacity = (1 - sliceP) * 0.72;
    skin.rimFront.visible = sliceP < 0.75;

    const land = outCubic(smooth(0.15, 1.05, lt));
    const bend = inOutCubic(smooth(1.50, 3.05, lt));
    const tipPenetrate = smooth(1.95, 3.85, lt) * 1.05;

    proboscis.root.position.set(0.25, lerp(1.15, SKIN_TOP_Y, land) - tipPenetrate, 1.45);
    proboscis.root.rotation.set(0, -0.32, 0);
    proboscis.headGroup.visible = true;
    proboscis.legsGroup.visible = true;
    proboscis.updateSheath({
      bendAmount: bend,
      openAmount: 0,
      anchorTipY: tipPenetrate,
      topY: proboscis.bladeLen,
    });
    proboscis.legsGroup.position.y = tipPenetrate;

    const orb = smooth(0.0, 4.0, lt);
    camera.fov = 38;
    camera.setViewOffset(1080, 1920, 42, 0, 1080, 1920);
    camera.updateProjectionMatrix();
    camera.position.set(
      lerp(4.6, 7.6, orb),
      lerp(2.4, 2.0, orb),
      lerp(18.8, 17.0, orb)
    );
    camera.lookAt(-0.35, lerp(1.1, 1.6, bend) - 0.15, 1.0);

    ui.sliceAlpha = smooth(0.55, 0.90, lt) * (1 - smooth(3.75, 3.98, lt));
  }

  // =========================================================================
  // SHOT 4: ECU Macro Antiphase Sawing (14.68 -> 18.66s)
  // Cutaway FULLY open so golden serrated teeth gleam razor-sharp!
  // =========================================================================
  else if (t < 18.66) {
    ui.shotId = '04_micro_saw';
    const lt = t - 14.68;
    skin.glassCover.visible = false;
    skin.epiFront.visible = false;
    skin.rimFront.visible = false;

    const drillDepth = lerp(0.95, 1.85, smooth(0.0, 3.98, lt));
    proboscis.root.position.set(0.0, SKIN_TOP_Y - drillDepth, 1.45);
    proboscis.root.rotation.set(0.0, 0.08, 0.0);
    proboscis.sheathGroup.visible = false; // hide bowed sheath behind ECU macro crop for unobstructed teeth!

    // Antiphase sawing: maxilla L & R alternate cleanly (~3.4 Hz visual = ~0.23x slow-mo of real 15 Hz)!
    const sawPhase = Math.sin(t * Math.PI * 2 * 3.4);
    const stroke = 0.30 * sawPhase;
    proboscis.stylets[0].position.set(-0.24, stroke, 0.16);
    proboscis.stylets[1].position.set(0.24, -stroke, 0.16);
    proboscis.stylets[2].position.set(-0.15, 0.04 + stroke * 0.25, -0.05);
    proboscis.stylets[3].position.set(0.15, 0.04 - stroke * 0.25, -0.05);

    skin.sawSparks.forEach((sk, i) => {
      const p = ((lt * 2.1 + sk.phase) % 1.0);
      sk.sprite.position.set(
        sk.dir * (0.20 + p * sk.spread * 1.55),
        SKIN_TOP_Y - drillDepth + 0.35 + p * 0.95,
        1.75 + (i % 3) * 0.1
      );
      sk.sprite.scale.setScalar(0.20 * (1 - p * 0.45));
      sk.sprite.material.opacity = (1 - p) * 0.85;
    });

    const zoom = smooth(0.0, 3.98, lt);
    camera.fov = 34;
    camera.setViewOffset(1080, 1920, 42, 0, 1080, 1920);
    camera.updateProjectionMatrix();
    camera.position.set(lerp(1.15, -0.55, zoom), lerp(-0.55, -1.05, zoom), lerp(9.2, 6.8, zoom));
    camera.lookAt(0.0, -drillDepth * 0.55 + 0.25, 1.45);

    ui.sawHud = smooth(0.18, 0.42, lt) * (1 - smooth(3.75, 3.96, lt));
  }

  // =========================================================================
  // SHOT 5: Hero Micro-Entry, Hitstop (18.66-18.74) & Calm Nerve Bypass (18.66 -> 21.40s)
  // =========================================================================
  else if (t < 21.40) {
    ui.shotId = '05_hero_bypass';
    const lt = t - 18.66;
    skin.glassCover.visible = false;
    skin.epiFront.visible = false;
    skin.rimFront.visible = false;
    proboscis.sheathGroup.visible = false; // clean dermis focus right beside calm nerve node!

    const effLt = lt < 0.08 ? 0.0 : lt - 0.08;
    const dive = outCubic(smooth(0.0, 1.95, effLt));
    const tipY = lerp(-1.82, -3.18, dive);
    proboscis.root.position.set(0.0, tipY, 1.42);
    proboscis.root.rotation.set(0, -0.14, 0);
    proboscis.updateSheath({
      bendAmount: 1.0,
      openAmount: 0,
      anchorTipY: SKIN_TOP_Y - tipY,
      topY: proboscis.bladeLen,
    });
    const tremor = Math.sin(effLt * Math.PI * 2 * 3.0) * 0.08 * (1 - dive * 0.6);
    proboscis.stylets[0].position.y = tremor;
    proboscis.stylets[1].position.y = -tremor;

    const ringA = smooth(0.45, 0.90, effLt);
    skin.clearanceRing.material.opacity = ringA * (0.60 + 0.35 * Math.sin(t * 7));
    skin.clearanceRing.scale.setScalar(1.0 + 0.16 * Math.sin(t * 4));

    const punch = lt < 0.18 ? Math.sin(lt * 90) * 0.10 * (1 - lt / 0.18) : 0;
    camera.fov = 34;
    camera.setViewOffset(1080, 1920, 42, 0, 1080, 1920);
    camera.updateProjectionMatrix();
    camera.position.set(1.85 + punch, lerp(-1.4, -2.25, dive), lerp(11.4, 9.6, dive));
    camera.lookAt(0.25, lerp(-1.65, -2.45, dive), 1.35);

    ui.forceHud = smooth(0.25, 0.55, lt) * (1 - smooth(2.50, 2.72, lt));
  }

  // =========================================================================
  // SHOT 6A: Editorial /graph Logarithmic Force Scale (21.40 -> 24.00s)
  // =========================================================================
  else if (t < 24.00) {
    ui.shotId = '06a_graph_force';
    const lt = t - 21.40;
    skin.group.visible = false;
    proboscis.root.visible = false;
    stagePlate.visible = false;
    ui.graphAlpha = smooth(0.0, 0.18, lt) * (1 - smooth(2.38, 2.60, lt));
    ui.graphLocalT = lt;
  }

  // =========================================================================
  // SHOT 6B: Split Macro Nerve Detection Compare (24.00 -> 26.52s)
  // BOTH giant needle (RED alarm) & mosquito (CALM CYAN bypass) fit cleanly!
  // =========================================================================
  else if (t < 26.52) {
    ui.shotId = '06b_nerve_bypass';
    const lt = t - 24.00;
    skin.glassCover.visible = false;
    skin.epiFront.visible = false;
    skin.rimFront.visible = false;
    needle.visible = true;

    needle.position.set(-1.90, -0.78, 1.25);
    needle.rotation.set(0.04, -0.32, -0.04);
    skin.setDimple(-1.90, 1.25, 0.92, 1.38);
    skin.setNerveAlarm('left', 0.95, t);
    skin.painRings.forEach((rm, i) => {
      const rp = ((lt + i * 0.28) % 0.85) / 0.85;
      rm.position.set(-1.90, SKIN_TOP_Y + 0.08, 1.25);
      rm.scale.setScalar(0.8 + rp * 2.4);
      rm.material.opacity = (1 - rp) * 0.65;
    });

    proboscis.root.position.set(1.85, -2.95, 1.42);
    proboscis.root.rotation.set(0, -0.1, 0);
    proboscis.sheathGroup.visible = true;
    proboscis.updateSheath({ bendAmount: 0.55, openAmount: 0, anchorTipY: 2.95, topY: proboscis.bladeLen });
    skin.setNerveAlarm('right', 0.0, t);
    skin.clearanceRing.position.set(2.65, -2.02, 1.65);
    skin.clearanceRing.material.opacity = 0.78;

    if (t >= 25.85) {
      const sp = smooth(25.85, 26.52, t);
      proboscis.salivaDrops.forEach((d, i) => {
        const dp = clamp(sp * 1.4 - i * 0.22);
        if (dp > 0.01 && dp < 1.0) {
          d.visible = true;
          d.position.set(0.0, lerp(3.4, 0.0, dp), 0.14);
        }
      });
    }

    camera.fov = 38;
    camera.setViewOffset(1080, 1920, 48, 0, 1080, 1920);
    camera.updateProjectionMatrix();
    camera.position.set(0.0, lerp(0.15, -0.2, smooth(0.0, 2.5, lt)), lerp(22.2, 20.6, smooth(0.0, 2.5, lt)));
    camera.lookAt(0.0, -1.05, 1.15);
    ui.nerveCmp = smooth(0.12, 0.35, lt) * (1 - smooth(2.25, 2.50, lt));
  }

  // =========================================================================
  // SHOT 7: Retraction -> Histamine Itch Ring -> Pull-Back Debate CTA Hero (26.52 -> 31.60s)
  // Both LEFT itch dome & RIGHT hovering banded mosquito fit cleanly inside safe frame!
  // =========================================================================
  else {
    ui.shotId = '07_saliva_cta';
    const lt = t - 26.52;
    skin.epiFront.material.opacity = 0.28;
    skin.glassCover.material.opacity = 0.16;

    const retract = inOutCubic(smooth(0.0, 0.65, lt));
    const pullBack = inOutCubic(smooth(0.95, 2.15, lt));

    if (pullBack < 0.85) {
      proboscis.root.position.set(lerp(0.0, -1.75, pullBack), lerp(-2.6, 2.8, retract), 0.85);
      proboscis.root.rotation.set(0, -0.15, 0);
      proboscis.updateSheath({ bendAmount: lerp(0.9, 0.0, retract), openAmount: 0, anchorTipY: Math.max(0, 2.6 - retract * 2.6), topY: proboscis.bladeLen });
      proboscis.root.visible = retract < 0.96 || pullBack < 0.1;
    } else {
      proboscis.root.visible = false;
    }

    const itchA = smooth(0.35, 1.15, lt);
    skin.itchGroup.position.set(lerp(0.0, -1.65, pullBack), SKIN_TOP_Y + 0.06, 0.85);
    skin.itchDome.material.opacity = itchA * (0.72 + 0.16 * Math.sin(t * 6.5));
    skin.itchDome.scale.setScalar(0.75 + itchA * 0.92 + 0.08 * Math.sin(t * 6.5));
    skin.itchDome.scale.y = (0.48 + 0.06 * Math.sin(t * 6.5)) * itchA;
    skin.itchRings.forEach((rm, i) => {
      const rp = ((lt - 0.35 + i * 0.30) % 1.05) / 1.05;
      if (lt >= 0.35 + i * 0.15) {
        rm.scale.setScalar(0.8 + rp * 3.1);
        rm.material.opacity = (1 - rp) * 0.88 * itchA;
      }
    });

    const mosqIn = smooth(1.05, 1.85, lt);
    if (mosqIn > 0.01) {
      debateMosq.group.visible = true;
      debateMosq.group.position.set(1.45, lerp(4.6, 1.95, outCubic(mosqIn)), 0.9);
      debateMosq.group.rotation.set(0.20, -0.42 + Math.sin(t * 1.4) * 0.12, -0.08);
      debateMosq.group.scale.setScalar(1.08);
      debateMosq.update(t, mosqIn);
    }

    camera.fov = 38;
    camera.setViewOffset(1080, 1920, 52, 0, 1080, 1920);
    camera.updateProjectionMatrix();
    camera.position.set(
      lerp(0.0, 0.1, pullBack),
      lerp(3.2, 4.15, pullBack),
      lerp(13.8, 22.8, pullBack)
    );
    camera.lookAt(0.0, lerp(0.15, 0.95, pullBack), 0.85);

    ui.histamineChip = smooth(0.35, 0.65, lt) * (1 - smooth(1.15, 1.38, lt));
    ui.ctaAlpha = smooth(1.25, 1.55, lt);
    if (t >= 29.10 && t < 30.00) ui.ctaActive = 1;
    else if (t >= 30.28) ui.ctaActive = 2;
  }

  return ui;
}
