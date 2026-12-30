// Deterministic time-driven shot choreography for Hari 7 FINAL (SCRIPT #03 v3.0 — 100% Infinite Loop).
// Exact frame-locked duration: 839 frames @ 30 fps = 27.966667 s.
// Diegetic Cycle Loop: Frame 838 (t = 27.933s) seamlessly zooms into 1 frame before Frame 0 (t = 0.000s, v != 0).
import { DERM_BOT_Y, SKIN_TOP_Y } from './models.js';

export const DURATION = 27.966667;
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

// Brief kinetic whip washes strictly <= 0.12 s (ZERO dip-to-black, NONE at loop seam!)
const WHIP_TIMES = [1.88, 6.60, 11.42, 15.16, 19.92, 21.96, 24.42];
export function getWhipAmount(t) {
  let w = 0;
  for (const wt of WHIP_TIMES) {
    const d = Math.abs(t - wt);
    if (d < 0.075) {
      w = Math.max(w, 1 - d / 0.075);
    }
  }
  return w;
}

export function getImpactFlash(t) {
  let f = 0;
  if (t >= 0.96 && t < 1.16) f = Math.max(f, (1 - (t - 0.96) / 0.20) * 0.22);
  if (t >= 3.45 && t < 3.68) f = Math.max(f, (1 - (t - 3.45) / 0.23) * 0.26);
  if (t >= 18.775 && t < 19.04) f = Math.max(f, (1 - (t - 18.775) / 0.265) * 0.52);
  return f;
}

// Shared exact Frame-0 target pose (used by BOTH Frame 0 and end of Diegetic Cycle Loop dive!)
const F0_CAM_POS = [0.6, 3.55, 22.4];
const F0_CAM_LOOK = [0.0, -0.18, 0.85];
const F0_VIEW_OFF_X = 48;
const F0_NEEDLE_POS = [-1.68, 2.35, 1.05];
const F0_MOSQ_POS = [1.82, 0.82, 1.05];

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
  skin.clearanceRing.position.set(1.15, -1.68, 1.72);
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
    microNote: t > 0.25 && t < 19.80 ? 0.85 : 0,
  };

  // =========================================================================
  // SHOT 1A: In Medias Res Split-Hook (0.00 -> 1.88s) — "Nyamuk nggak punya jarum."
  // Target state of the Diegetic Cycle Loop (v != 0 at Frame 0!)
  // =========================================================================
  if (t < 1.88) {
    ui.shotId = '01a_hook_needle';
    needle.visible = true;
    skin.epiFront.material.opacity = 0.22;
    skin.glassCover.material.opacity = 0.12;

    // Needle actively gliding down from Frame 0 (in medias res!), taps skin on "jarum." (0.96s)
    const glide = smooth(0.0, 0.96, t);
    const press = smooth(0.96, 1.32, t) * 0.48;
    const ny = lerp(F0_NEEDLE_POS[1], 0.18, glide) - press;
    needle.position.set(F0_NEEDLE_POS[0], ny, F0_NEEDLE_POS[2]);
    needle.rotation.set(0.05, -0.32, -0.04);

    if (press > 0.01) {
      skin.setDimple(F0_NEEDLE_POS[0], F0_NEEDLE_POS[2], press * 0.92, 1.48);
      skin.setNerveAlarm('left', smooth(0.96, 1.24, t) * 0.72, t);
    }

    // Mosquito proboscis on the RIGHT gently parting its sheath to tease "nggak punya jarum"
    const peek = smooth(0.0, 1.65, t) * 0.34;
    proboscis.root.position.set(
      F0_MOSQ_POS[0],
      F0_MOSQ_POS[1] + Math.sin(t * 2.4) * 0.07 - smooth(0.0, 1.88, t) * 0.18,
      F0_MOSQ_POS[2]
    );
    proboscis.root.rotation.set(0.02, 0.22, 0.04);
    proboscis.headGroup.visible = true;
    proboscis.updateSheath({ bendAmount: 0, openAmount: 0.12 + peek, anchorTipY: 0, topY: proboscis.bladeLen });
    proboscis.setExplode(0.06 + peek * 0.42);

    const camPush = t / 1.88; // continuous v != 0 from Frame 0!
    camera.fov = 38;
    camera.setViewOffset(1080, 1920, F0_VIEW_OFF_X, 0, 1080, 1920);
    camera.updateProjectionMatrix();
    camera.position.set(
      lerp(F0_CAM_POS[0], -0.15, camPush),
      lerp(F0_CAM_POS[1], 2.95, camPush),
      lerp(F0_CAM_POS[2], 20.6, camPush)
    );
    camera.lookAt(F0_CAM_LOOK[0], F0_CAM_LOOK[1], F0_CAM_LOOK[2]);

    ui.needleChip = smooth(0.18, 0.42, t) * (1 - smooth(1.62, 1.86, t));
  }

  // =========================================================================
  // SHOT 1B: Needle Pain vs Feather-Light Mosquito (1.88 -> 6.60s)
  // "Jarum suntik dokter bikin kamu langsung meringis, tapi gigitan nyamuk sering nggak kerasa."
  // =========================================================================
  else if (t < 6.60) {
    ui.shotId = '01b_hook_compare';
    const lt = t - 1.88;
    needle.visible = true;
    skin.epiFront.material.opacity = 0.24;
    skin.glassCover.material.opacity = 0.13;

    // 1.88..4.43s: Needle presses deep, peak alarm at "meringis" (3.40-4.12s)
    const pressIn = smooth(0.0, 1.55, lt);
    const easeBack = smooth(2.55, 3.60, lt) * 0.42;
    const ny = lerp(0.18, -0.98, pressIn) + easeBack;
    needle.position.set(lerp(-1.68, -2.55, smooth(2.4, 4.0, lt)), ny, 1.05);
    needle.rotation.set(0.05, -0.32, -0.04);

    const dimpleD = Math.max(0, pressIn * 1.18 - easeBack * 0.65);
    skin.setDimple(needle.position.x, 1.05, dimpleD, 1.52);

    const alarm = smooth(1.25, 1.65, lt) * (1 - smooth(2.90, 3.90, lt) * 0.55);
    skin.setNerveAlarm('left', alarm, t);
    if (alarm > 0.02) {
      skin.painRings.forEach((rm, i) => {
        const rp = ((lt - 1.2 + i * 0.26) % 0.90) / 0.90;
        if (lt - 1.2 + i * 0.26 >= 0) {
          rm.position.set(needle.position.x, SKIN_TOP_Y + 0.08 - dimpleD * 0.12, 1.05);
          rm.scale.setScalar(0.8 + rp * 3.3);
          rm.material.opacity = (1 - rp) * 0.72 * alarm;
        }
      });
    }

    // Mosquito glides toward center-right & lands gently at "gigitan nyamuk" (4.78s, lt=2.90s)
    const shift = inOutCubic(smooth(2.25, 3.45, lt));
    const py = lerp(0.75, 0.04, outCubic(smooth(2.55, 3.30, lt)));
    proboscis.root.position.set(lerp(1.82, 0.68, shift), py, 1.15);
    proboscis.root.rotation.set(0.0, 0.18, 0.02);
    proboscis.headGroup.visible = true;
    proboscis.legsGroup.visible = shift > 0.45;
    const peek = smooth(3.35, 4.55, lt);
    proboscis.updateSheath({ bendAmount: 0, openAmount: 0.12 + peek * 0.34, anchorTipY: 0, topY: proboscis.bladeLen });
    proboscis.setExplode(peek * 0.22);

    const shake = lt >= 1.52 && lt < 1.82 ? Math.sin(t * 78) * 0.09 * (1 - (lt - 1.52) / 0.30) : 0;
    const focusM = inOutCubic(smooth(2.35, 4.60, lt));
    camera.fov = lerp(38, 32.5, focusM);
    camera.setViewOffset(1080, 1920, 48, 0, 1080, 1920);
    camera.updateProjectionMatrix();
    camera.position.set(
      lerp(-0.45, 1.65, focusM) + shake,
      lerp(2.75, 1.95, focusM) + shake * 0.4,
      lerp(19.6, 12.2, focusM)
    );
    camera.lookAt(lerp(-0.45, 0.65, focusM), lerp(-0.15, 1.72, focusM), 1.0);

    ui.needleChip = (1 - smooth(2.25, 2.55, lt)) * 0.98;
    ui.mosqChip = smooth(2.75, 3.05, lt) * (1 - smooth(4.45, 4.70, lt));
  }

  // =========================================================================
  // SHOT 2: Exploded /breakdown 3D 6-Stylet Showcase (6.60 -> 11.42s)
  // "Soalnya, mulut nyamuk bukan jarum tunggal, melainkan enam pisau bedah mikro."
  // =========================================================================
  else if (t < 11.42) {
    ui.shotId = '02_breakdown_6';
    const lt = t - 6.60;
    skin.group.visible = false;
    stagePlate.visible = false;
    bgColor.set('#14202e');
    fog.color.set('#14202e');
    lights.hemi.intensity = 1.12;
    lights.key.intensity = 2.65;
    lights.key.position.set(-7, 10, 12);
    lights.rim.intensity = 1.75;

    camera.fov = 38;
    camera.setViewOffset(1080, 1920, 165, 0, 1080, 1920);
    camera.updateProjectionMatrix();

    const openSheath = inOutCubic(smooth(0.20, 1.25, lt));
    // Fans out sharply to coincide with "enam pisau" at t=9.90s (lt=3.30s)!
    const explode = inOutCubic(smooth(1.05, 2.85, lt));
    proboscis.root.position.set(-0.20, -2.05, 0);
    proboscis.root.rotation.set(
      0.05 + Math.sin(lt * 0.9) * 0.03,
      lerp(-0.34, 0.30, smooth(0.0, 4.82, lt)),
      -0.04
    );
    proboscis.updateSheath({ bendAmount: 0, openAmount: openSheath * 0.84, anchorTipY: 0, topY: proboscis.bladeLen });
    proboscis.setExplode(explode);

    camera.position.set(0.3, 0.95 + 0.14 * Math.sin(lt * 0.8), 23.4 - smooth(0.0, 4.8, lt) * 1.4);
    camera.lookAt(0.15, 0.65, 0);

    ui.bdAlpha = smooth(0.05, 0.40, lt) * (1 - smooth(4.56, 4.80, lt));
    ui.bdLeadT = Math.max(0, lt - 1.55);
  }

  // =========================================================================
  // SHOT 3: Diegetic Cross-Section Slice + Silky Labium Bend (11.42 -> 15.16s)
  // "Saat mendarat di kulit kamu, sarung luarnya menekuk jadi penyangga,"
  // =========================================================================
  else if (t < 15.16) {
    ui.shotId = '03_labium_bend';
    const lt = t - 11.42;

    const sliceP = inOutCubic(smooth(0.08, 0.98, lt));
    skin.laserBar.position.y = lerp(SKIN_TOP_Y + 0.25, DERM_BOT_Y - 0.1, sliceP);
    skin.laserBar.material.opacity = sliceP > 0 && sliceP < 0.98 ? 0.95 : 0;
    skin.glassCover.position.x = sliceP * 14.5;
    skin.glassCover.material.opacity = (1 - sliceP) * 0.45;
    skin.epiFront.position.x = sliceP * 14.5;
    skin.epiFront.material.opacity = (1 - sliceP) * 0.72;
    skin.rimFront.visible = sliceP < 0.75;

    const land = outCubic(smooth(0.15, 0.95, lt));
    const bend = inOutCubic(smooth(1.75, 3.05, lt)); // peaks on "menekuk jadi penyangga"
    const tipPenetrate = smooth(2.05, 3.65, lt) * 1.05;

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

    const orb = smooth(0.0, 3.74, lt);
    camera.fov = 38;
    camera.setViewOffset(1080, 1920, 42, 0, 1080, 1920);
    camera.updateProjectionMatrix();
    camera.position.set(
      lerp(4.6, 7.6, orb),
      lerp(2.4, 2.0, orb),
      lerp(18.8, 17.0, orb)
    );
    camera.lookAt(-0.35, lerp(1.1, 1.6, bend) - 0.15, 1.0);

    ui.sliceAlpha = smooth(0.55, 0.88, lt) * (1 - smooth(3.50, 3.72, lt));
  }

  // =========================================================================
  // SHOT 4: ECU Macro Antiphase Sawing (15.16 -> 18.775s)
  // Smooth sheath peel-away (fixes abrupt pop noted in old LAPORAN.md!)
  // "lalu sepasang bilah bergeriginya menggergaji halus." + Vacuum Beat 95ms (18.68-18.775s)
  // =========================================================================
  else if (t < 18.775) {
    ui.shotId = '04_micro_saw';
    const lt = t - 15.16;
    skin.glassCover.visible = false;
    skin.epiFront.visible = false;
    skin.rimFront.visible = false;

    const drillDepth = lerp(0.95, 1.88, smooth(0.0, 3.60, lt));
    proboscis.root.position.set(0.0, SKIN_TOP_Y - drillDepth, 1.45);
    proboscis.root.rotation.set(0.0, 0.08, 0.0);

    // Smooth sheath peel-out to the left instead of popping off on frame 1!
    const peel = inOutCubic(smooth(0.0, 0.55, lt));
    proboscis.sheathGroup.visible = peel < 0.99;
    proboscis.updateSheath({
      bendAmount: 1.0 - peel * 0.4,
      openAmount: peel * 1.45,
      anchorTipY: drillDepth,
      topY: proboscis.bladeLen,
    });

    // Antiphase sawing (~3.4 Hz visual = ~0.23x slow-mo of real 15 Hz, zero Nyquist strobe!)
    const vacTight = smooth(3.45, 3.61, lt); // freezes slightly into tension right before vacuum!
    const sawPhase = Math.sin(t * Math.PI * 2 * 3.4) * (1 - vacTight * 0.6);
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
      sk.sprite.material.opacity = (1 - p) * 0.85 * (1 - vacTight * 0.85);
    });

    const zoom = smooth(0.0, 3.61, lt);
    camera.fov = 34;
    camera.setViewOffset(1080, 1920, 42, 0, 1080, 1920);
    camera.updateProjectionMatrix();
    camera.position.set(lerp(1.25, -0.45, zoom), lerp(-0.55, -1.05, zoom), lerp(9.4, 6.7, zoom));
    camera.lookAt(0.0, -drillDepth * 0.55 + 0.25, 1.45);

    ui.sawHud = smooth(0.18, 0.42, lt) * (1 - smooth(3.38, 3.58, lt));
  }

  // =========================================================================
  // SHOT 5: Hero Micro-Entry Hitstop (80ms) & Calm Nerve Bypass (18.775 -> 19.92s)
  // Bridges SFX Pocket -> "Dengan gaya..." (19.125s)
  // =========================================================================
  else if (t < 19.92) {
    ui.shotId = '05_hero_bypass';
    const lt = t - 18.775;
    skin.glassCover.visible = false;
    skin.epiFront.visible = false;
    skin.rimFront.visible = false;
    proboscis.sheathGroup.visible = false;

    const effLt = lt < 0.08 ? 0.0 : lt - 0.08;
    const dive = outCubic(smooth(0.0, 0.92, effLt));
    const tipY = lerp(-1.82, -3.12, dive);
    proboscis.root.position.set(0.0, tipY, 1.42);
    proboscis.root.rotation.set(0, -0.14, 0);
    const tremor = Math.sin(effLt * Math.PI * 2 * 3.0) * 0.07 * (1 - dive * 0.6);
    proboscis.stylets[0].position.y = tremor;
    proboscis.stylets[1].position.y = -tremor;

    const ringA = smooth(0.22, 0.52, effLt);
    skin.clearanceRing.position.set(1.15, -1.68, 1.72);
    skin.clearanceRing.material.opacity = ringA * (0.62 + 0.34 * Math.sin(t * 7));
    skin.clearanceRing.scale.setScalar(1.0 + 0.16 * Math.sin(t * 4));

    const punch = lt < 0.18 ? Math.sin(lt * 90) * 0.10 * (1 - lt / 0.18) : 0;
    camera.fov = 34;
    camera.setViewOffset(1080, 1920, 42, 0, 1080, 1920);
    camera.updateProjectionMatrix();
    camera.position.set(1.95 + punch, lerp(-1.45, -2.15, dive), lerp(11.4, 9.6, dive));
    camera.lookAt(0.25, lerp(-1.65, -2.35, dive), 1.35);

    ui.forceHud = smooth(0.24, 0.46, lt) * (1 - smooth(0.86, 1.04, lt));
  }

  // =========================================================================
  // SHOT 6A: Editorial /graph Logarithmic Force Scale (19.92 -> 21.96s)
  // Fact-hardened: 18 µN vs 1–3 N (55K–166K×)
  // =========================================================================
  else if (t < 21.96) {
    ui.shotId = '06a_graph_force';
    const lt = t - 19.92;
    skin.group.visible = false;
    proboscis.root.visible = false;
    stagePlate.visible = false;
    ui.graphAlpha = smooth(0.0, 0.16, lt) * (1 - smooth(1.86, 2.04, lt));
    ui.graphLocalT = lt;
  }

  // =========================================================================
  // SHOT 6B: Split Macro Nerve Detection Compare (21.96 -> 24.42s)
  // "sampai saraf nyeri kamu gagal mendeteksi."
  // =========================================================================
  else if (t < 24.42) {
    ui.shotId = '06b_nerve_bypass';
    const lt = t - 21.96;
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
    skin.clearanceRing.position.set(2.10, -1.92, 1.66);
    skin.clearanceRing.material.opacity = 0.80;

    // Preview saliva amber glowing droplets descending inside hypopharynx right before Shot 7!
    if (lt >= 1.72) {
      const sp = smooth(1.72, 2.44, lt);
      proboscis.salivaDrops.forEach((d, i) => {
        const dp = clamp(sp * 1.35 - i * 0.20);
        if (dp > 0.01 && dp < 1.0) {
          d.visible = true;
          d.position.set(0.0, lerp(3.4, 0.0, dp), 0.16);
        }
      });
    }

    camera.fov = 38;
    camera.setViewOffset(1080, 1920, 48, 0, 1080, 1920);
    camera.updateProjectionMatrix();
    camera.position.set(0.0, lerp(0.15, -0.2, smooth(0.0, 2.46, lt)), lerp(22.2, 20.6, smooth(0.0, 2.46, lt)));
    camera.lookAt(0.0, -1.05, 1.15);
    ui.nerveCmp = smooth(0.12, 0.34, lt) * (1 - smooth(2.22, 2.44, lt));
  }

  // =========================================================================
  // SHOT 7: Enlarged Saliva Drops -> Histamine Itch -> Visual CTA Card ->
  //         DIEGETIC CYCLE LOOP DIVE into Frame 0 (24.42 -> 27.966667s)
  // =========================================================================
  else {
    ui.shotId = '07_saliva_loop';
    const lt = t - 24.42;
    const total7 = DURATION - 24.42; // ~3.547s

    // Diegetic Cycle Dive phase: 27.28 -> 27.967s (last 0.687s!)
    const dive = inOutCubic(smooth(2.86, total7, lt));
    // Fade skin cutaway back to exact Frame 0 translucency during loop dive!
    skin.epiFront.material.opacity = lerp(0.28, 0.22, dive);
    skin.glassCover.material.opacity = lerp(0.16, 0.12, dive);

    // 24.42..25.05s: Large amber saliva droplets exit tip into dermis
    const retract = inOutCubic(smooth(0.55, 1.15, lt));
    const pullBack = inOutCubic(smooth(0.75, 1.52, lt));

    if (dive > 0.02) {
      // Needle & mosquito glide smoothly straight into exact Frame 0 coordinates (v != 0)!
      needle.visible = true;
      needle.position.set(
        F0_NEEDLE_POS[0],
        lerp(5.8, F0_NEEDLE_POS[1], dive),
        F0_NEEDLE_POS[2]
      );
      needle.rotation.set(0.05, -0.32, -0.04);

      proboscis.root.visible = true;
      proboscis.headGroup.visible = true;
      proboscis.root.position.set(
        lerp(1.45, F0_MOSQ_POS[0], dive),
        lerp(2.55, F0_MOSQ_POS[1], dive),
        F0_MOSQ_POS[2]
      );
      proboscis.root.rotation.set(0.02, 0.22, 0.04);
      proboscis.updateSheath({ bendAmount: 0, openAmount: lerp(0.0, 0.12, dive), anchorTipY: 0, topY: proboscis.bladeLen });
      proboscis.setExplode(lerp(0.0, 0.06, dive));
    } else if (pullBack < 0.85) {
      proboscis.root.visible = true;
      proboscis.root.position.set(lerp(0.0, -1.65, pullBack), lerp(-2.45, 2.75, retract), 0.90);
      proboscis.root.rotation.set(0, -0.15, 0);
      proboscis.updateSheath({
        bendAmount: lerp(0.85, 0.0, retract),
        openAmount: 0,
        anchorTipY: Math.max(0, 2.45 - retract * 2.45),
        topY: proboscis.bladeLen,
      });
      // Enlarged glowing amber saliva droplets clearly visible exiting hypopharynx into dermis!
      if (lt < 0.85) {
        const sp = smooth(0.0, 0.82, lt);
        proboscis.salivaDrops.forEach((d, i) => {
          const dp = clamp(sp * 1.45 - i * 0.16);
          d.visible = dp > 0.02 && dp < 1.0;
          d.position.set((i - 1.5) * 0.28 * dp, lerp(1.2, -0.55, dp), 0.34);
        });
      }
      proboscis.root.visible = retract < 0.96 || pullBack < 0.1;
    } else {
      proboscis.root.visible = false;
    }

    // Histamine itch dome & concentric rings pulse clearly, fading smoothly into loop dive
    const itchFade = 1 - smooth(2.70, 3.30, lt);
    const itchA = smooth(0.42, 1.05, lt) * itchFade;
    skin.itchGroup.position.set(lerp(0.0, -1.65, pullBack), SKIN_TOP_Y + 0.06, 0.85);
    skin.itchDome.material.opacity = itchA * (0.72 + 0.16 * Math.sin(t * 6.5));
    skin.itchDome.scale.setScalar(0.75 + smooth(0.42, 1.05, lt) * 0.92 + 0.08 * Math.sin(t * 6.5));
    skin.itchDome.scale.y = (0.48 + 0.06 * Math.sin(t * 6.5)) * itchA;
    skin.itchRings.forEach((rm, i) => {
      const rp = ((lt - 0.42 + i * 0.30) % 1.05) / 1.05;
      if (lt >= 0.42 + i * 0.14) {
        rm.scale.setScalar(0.8 + rp * 3.1);
        rm.material.opacity = (1 - rp) * 0.88 * itchA;
      }
    });

    // Hovering banded mosquito in upper-right with golden 485 Hz sound rings, exits upward on dive!
    const mosqIn = smooth(0.68, 1.38, lt);
    const mosqExit = smooth(2.72, 3.28, lt);
    if (mosqIn > 0.01 && mosqExit < 0.99) {
      debateMosq.group.visible = true;
      debateMosq.group.position.set(
        lerp(1.45, 2.25, mosqExit),
        lerp(4.6, 1.95, outCubic(mosqIn)) + mosqExit * 3.2,
        0.9
      );
      debateMosq.group.rotation.set(0.20, -0.42 + Math.sin(t * 1.4) * 0.12, -0.08);
      debateMosq.group.scale.setScalar(1.08);
      debateMosq.update(t, mosqIn * (1 - mosqExit));
    }

    // Camera smoothly pulls back for CTA, then dives continuously to EXACT Frame-0 coordinate!
    const baseCamX = lerp(0.0, 0.1, pullBack);
    const baseCamY = lerp(3.2, 4.15, pullBack);
    const baseCamZ = lerp(13.8, 22.8, pullBack);
    const baseLookY = lerp(0.15, 0.95, pullBack);
    const baseOffX = 52;

    camera.fov = 38;
    camera.setViewOffset(1080, 1920, lerp(baseOffX, F0_VIEW_OFF_X, dive), 0, 1080, 1920);
    camera.updateProjectionMatrix();
    camera.position.set(
      lerp(baseCamX, F0_CAM_POS[0], dive),
      lerp(baseCamY, F0_CAM_POS[1], dive),
      lerp(baseCamZ, F0_CAM_POS[2], dive)
    );
    camera.lookAt(
      lerp(0.0, F0_CAM_LOOK[0], dive),
      lerp(baseLookY, F0_CAM_LOOK[1], dive),
      lerp(0.85, F0_CAM_LOOK[2], dive)
    );

    // Histamine chip clears cleanly BEFORE Visual CTA card enters (zero crossfade overlap!)
    ui.histamineChip = smooth(0.18, 0.32, lt) * (1 - smooth(0.48, 0.62, lt));
    ui.ctaAlpha = smooth(0.68, 0.90, lt) * (1 - smooth(3.12, 3.34, lt)); // 25.10..27.76s!
  }

  return ui;
}
