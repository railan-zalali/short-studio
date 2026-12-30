import * as THREE from 'three';
import {
  makeWok,
  makeJetCart,
  makeHomeStove,
  makeCondiments,
  makeSpatula,
  makeRiceSystem,
  makeOilMistAndPyrolysis,
  makeFlamePlume,
  makeBreakdownStack,
} from './props.js';
import { floorGridTexture } from './textures.js';
import { cam, place, shake, hitShake, kf, clamp, lerp, smooth, easeInOut, range } from './anim.js';

let _gridTex = null;

function addFloorGrid(scene, y = -0.98) {
  _gridTex = _gridTex || floorGridTexture();
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(32, 32),
    new THREE.ShadowMaterial({ color: 0x0a1220, opacity: 0.42 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = y;
  ground.receiveShadow = true;
  scene.add(ground);

  const grid = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14),
    new THREE.MeshBasicMaterial({ map: _gridTex, transparent: true, opacity: 0.72, depthWrite: false })
  );
  grid.rotation.x = -Math.PI / 2;
  grid.position.y = y + 0.002;
  scene.add(grid);
}

// Balanced cinematic warm-vs-cool studio lighting so seasoned carbon steel shows crisp warm rim speculars (NO black crush!)
function createKitchenStage(makeStage, {
  skyOpts,
  keyPos = [-2.2, 4.4, 3.6],
  keyColor = 0xffe4c4,
  keyInt = 2.15,
  rimColor = 0xffbc75,
  rimInt = 1.95,
  coolRimColor = 0x7cb8ff,
  coolRimInt = 1.35,
  fillColor = 0x9bb2ce,
  fillInt = 0.92,
} = {}) {
  const scene = makeStage({ skyOpts, sunDir: keyPos, sun: keyInt, sunColor: keyColor });
  addFloorGrid(scene, -0.98);
  // Warm amber back-rim catches rolled wok lip & outer carbon-steel curve cleanly!
  const warmRim = new THREE.DirectionalLight(rimColor, rimInt);
  warmRim.position.set(-2.8, 1.9, -2.6);
  scene.add(warmRim);
  // Cool steel side-rim separates dark silhouette against warm twilight backdrop
  const coolRim = new THREE.DirectionalLight(coolRimColor, coolRimInt);
  coolRim.position.set(3.2, 2.8, -2.0);
  scene.add(coolRim);
  // Soft front fill keeps underside striations readable (zero crushed black!)
  const fill = new THREE.DirectionalLight(fillColor, fillInt);
  fill.position.set(-1.6, 0.8, 3.8);
  scene.add(fill);

  const cart = makeJetCart();
  const wok = makeWok({ wetLook: false });
  const condiments = makeCondiments();
  const spatula = makeSpatula();
  const rice = makeRiceSystem({ wetMode: false, seed: 101 });
  const mist = makeOilMistAndPyrolysis({ seed: 211 });
  const flame = makeFlamePlume();
  wok.group.add(rice.group);
  scene.add(cart.group, wok.group, condiments.group, spatula, mist.group, flame.group);
  return { scene, cart, wok, condiments, spatula, rice, mist, flame };
}

function setWokTossPose(wokGrp, amp, u) {
  if (amp <= 0.001 || u <= 0 || u >= 1) {
    wokGrp.position.set(0, 0, 0);
    wokGrp.rotation.set(0, 0, 0);
    return;
  }
  const scoop = Math.sin(u * Math.PI * 2) * (1 - u * 0.35);
  const lift = Math.sin(u * Math.PI) * 0.08 * amp;
  const pushZ = Math.sin(u * Math.PI * 2) * 0.075 * amp;
  const tiltX = -Math.sin(u * Math.PI) * 0.22 * amp + scoop * 0.07 * amp;
  wokGrp.position.set(0, lift, pushZ);
  wokGrp.rotation.set(tiltX, 0, 0);
}

export function buildShotDefs(cfg) {
  const g = cfg.physics.gravity;
  const byId = Object.fromEntries(cfg.shots.map((s) => [s.id, s]));
  const vacStart = cfg.audio?.vacuumWindows?.[0]?.[0] ?? 24.90;
  const hsStart = cfg.hitstop?.start ?? 24.99;
  const hsEnd = cfg.hitstop?.end ?? 25.08;
  const slowMoEnd = cfg.hitstop?.slowMoEnd ?? 26.70;
  const hsDur = hsEnd - hsStart;
  const slowDur = slowMoEnd - hsEnd;

  // Shared UI overlay states updated cleanly every frame (rendered as razor-sharp DOM inside safe-area!)
  const breakdownPayload = { active: false, headerOp: 0, items: [] };
  const hudPayload = { mode: 'none', label: '', val: '', bar: null, accent: '#FFD147', op: 1, apiOp: 0, bumbuOp: 0 };

  const defs = [
    // =========================================================================
    // SHOT 1 (0.00 - 2.66s): Hook In Medias Res — Diagonal Hero Tracking Follow-Cam
    // "Resepnya sama persis, tapi kok nasi goreng..."
    // =========================================================================
    {
      ...byId.s01_hook_follow,
      build({ makeStage }) {
        const st = createKitchenStage(makeStage);
        st.spatula.visible = false;
        const c = cam(39);
        return {
          scene: st.scene,
          camera: c,
          update(lt, t) {
            // Double lively hook surge so screen never stalls through 2.66s!
            let simT, tossAmp;
            if (lt < 1.55) {
              simT = 0.24 + lt * 0.44 + 0.14 * lt * lt;
              tossAmp = 1.12;
              setWokTossPose(st.wok.group, tossAmp * 0.78, clamp(simT / 0.92, 0, 1));
            } else {
              const dt2 = lt - 1.55;
              simT = dt2 * 0.62;
              tossAmp = 0.78;
              setWokTossPose(st.wok.group, tossAmp * 0.68, clamp(dt2 / 0.85, 0, 1));
            }
            st.wok.setHeatGlow(0.78);
            st.cart.update(t, 1.08);
            st.rice.update(simT, { tossAmp, gravity: g, swayZ: 0.03 });

            const basePos = kf(lt, [
              [0.00, [-0.54, 0.44, 1.56]],
              [1.05, [0.18, 0.78, 1.48]],
              [2.05, [0.44, 0.90, 1.56]],
              [2.66, [0.28, 0.76, 1.46]],
            ]);
            const look = kf(lt, [
              [0.00, [0.04, 0.36, -0.02]],
              [1.05, [0.00, 0.40, 0.00]],
              [2.66, [0.00, 0.22, 0.00]],
            ]);
            const sh = shake(t, 1.2, 1.2);
            const hSh = hitShake(lt, 0.018, 4.5, 42);
            place(c, [basePos[0] + sh[0] + hSh[0], basePos[1] + sh[1] + hSh[1], basePos[2]], look, kf(lt, [[0, -0.05], [2.66, 0.02]]));

            const flInt = kf(lt, [[0.0, 0.88], [0.38, 1.02], [1.20, 0.72], [1.92, 0.82], [2.66, 0.48]]);
            st.flame.update(t * 1.15, flInt, c);
            st.mist.update(t, {
              mistProgress: clamp(0.40 + lt * 0.22, 0, 1),
              flashProgress: clamp(0.18 + lt * 0.34, 0, 1),
              smokeIntensity: kf(lt, [[0, 0.48], [1.1, 0.76], [2.66, 0.58]]),
            });
            return { dof: { focus: 1.58, aperture: 0.0005, maxblur: 0.004 }, bloom: 0.24, exposure: 0.93 };
          },
        };
      },
    },

    // =========================================================================
    // SHOT 2 (2.66 - 5.95s): Wider 3/4 Gerobak Tek-Tek Establishing + Clean Toss
    // "...abang tek-tek selalu lebih sedap dari buatan kamu di rumah?"
    // =========================================================================
    {
      ...byId.s02_ots_gerobak,
      build({ makeStage }) {
        const st = createKitchenStage(makeStage);
        // Hide side condiments cleanly off-frame in wider stall shot so zero half-cropped bottle/bowl sliver appears!
        st.condiments.group.visible = false;
        const c = cam(42);
        return {
          scene: st.scene,
          camera: c,
          update(lt, t) {
            // Double toss rhythm: toss #1 on "tek-tek" (lt=0.28), mini toss #2 on "buatan kamu" (lt=1.84) -> ZERO dead-air!
            let tossT, tossAmp;
            if (lt < 1.84) {
              tossT = lt - 0.28;
              tossAmp = tossT > 0 ? 0.86 : 0.0;
            } else {
              tossT = lt - 1.84;
              tossAmp = 0.72;
            }
            setWokTossPose(st.wok.group, tossAmp * 0.72, clamp(tossT / 0.88, 0, 1));
            st.rice.update(tossT, { tossAmp, gravity: g });

            st.spatula.position.set(-0.62, -0.205, 0.18);
            st.spatula.rotation.set(0.0, 0.42, 0.0);

            st.wok.setHeatGlow(0.66);
            st.cart.update(t, 0.98 + 0.20 * Math.sin(clamp((lt - 0.3) / 1.2) * Math.PI));

            const pos = kf(lt, [
              [0.00, [1.32, 1.08, 2.54]],
              [1.55, [0.92, 0.90, 2.22]],
              [3.29, [0.54, 0.80, 1.94]],
            ]);
            const look = kf(lt, [
              [0.00, [0.02, 0.20, -0.08]],
              [3.29, [0.00, 0.18, -0.02]],
            ]);
            place(c, pos, look, kf(lt, [[0, 0.015], [3.29, -0.01]]));
            st.flame.update(t, kf(lt, [[0, 0.26], [0.35, 0.34], [0.62, 0.68], [1.45, 0.28], [2.05, 0.62], [3.29, 0.28]]), c);
            st.mist.update(t, { mistProgress: 0, flashProgress: 0, smokeIntensity: 0.56 });
            return { dof: { focus: 2.35, aperture: 0.0004, maxblur: 0.004 }, bloom: 0.24, exposure: 0.97 };
          },
        };
      },
    },

    // =========================================================================
    // SHOT 3 (5.95 - 9.26s): Macro Bumbu & Kecap Rack Focus
    // "Bukan gara-gara bumbu rahasia atau kecap khusus."
    // =========================================================================
    {
      ...byId.s03_not_seasoning,
      build({ makeStage }) {
        const st = createKitchenStage(makeStage);
        st.spatula.visible = false;
        st.condiments.bottle.position.set(0.66, -0.215, -0.10);
        st.condiments.bowl.position.set(0.84, -0.215, 0.06);
        st.wok.group.position.set(-0.26, 0, 0);
        const c = cam(40);
        return {
          scene: st.scene,
          camera: c,
          update(lt, t) {
            st.wok.setHeatGlow(0.76);
            st.cart.update(t, 1.08);
            st.rice.update(0, { tossAmp: 0 });
            st.mist.update(t, { mistProgress: 0, flashProgress: 0, smokeIntensity: 0.22 });

            // Cleanly retire BUKAN BUMBU badge well before hard cut to Shot 4 (ZERO ghost overlap!)
            const bOp = smooth(range(lt, 0.28, 0.50)) * (1 - smooth(range(lt, 1.80, 2.08)));
            hudPayload.mode = bOp > 0.02 ? 'single' : 'none';
            hudPayload.label = 'RESEP SAMA PERSIS';
            hudPayload.val = 'BUKAN BUMBU';
            hudPayload.accent = '#FF4B4B';
            hudPayload.bar = null;
            hudPayload.op = bOp;

            // Subtle lively turntable orbit on condiments + brisk early rack glide toward glowing wok!
            st.condiments.bottle.rotation.y = -0.32 + Math.sin(lt * 1.4) * 0.14;
            const pos = kf(lt, [
              [0.00, [0.96, 0.28, 1.30]],
              [1.45, [0.80, 0.22, 1.14]],
              [3.31, [0.28, 0.14, 1.26]],
            ], easeInOut);
            const look = kf(lt, [
              [0.00, [0.76, -0.02, -0.02]],
              [1.45, [0.74, -0.02, 0.00]],
              [3.31, [-0.14, -0.04, 0.00]],
            ], easeInOut);
            place(c, pos, look, 0.0);
            st.flame.update(t, 0.24 + 0.16 * range(lt, 1.8, 3.2) + 0.06 * Math.sin(t * 7), c);
            return { dof: { focus: lerp(1.22, 1.38, range(lt, 1.5, 3.2)), aperture: 0.001, maxblur: 0.006 }, bloom: 0.24, exposure: 0.99 };
          },
        };
      },
    },

    // =========================================================================
    // SHOT 4 (9.26 - 13.34s): Low-Angle Jet Burner Cutaway (>300°C!)
    // Warm underside bounce + rim specular light -> crisp readable seasoned steel!
    // "Kompor tekanan tinggi bikin suhu wajan tembus 300 derajat,"
    // =========================================================================
    {
      ...byId.s04_jet_300c,
      build({ makeStage }) {
        const st = createKitchenStage(makeStage, {
          keyPos: [-2.4, 3.0, 2.8],
          keyInt: 1.95,
          rimColor: 0xffb364,
          rimInt: 2.35,
          coolRimColor: 0x82c4ff,
          coolRimInt: 1.65,
          fillColor: 0xafc2d9,
          fillInt: 0.86,
        });
        // Soft warm burner-reflected under-fill grazing curved wok belly so zero black crush above jet!
        const underBounce = new THREE.PointLight(0xffa44c, 1.45, 2.6, 1.4);
        underBounce.position.set(0.45, -0.08, 0.82);
        st.scene.add(underBounce);

        st.spatula.visible = false;
        const c = cam(40);
        return {
          scene: st.scene,
          camera: c,
          update(lt, t) {
            const ramp = smooth(range(lt, 0.65, 2.75));
            const temp = Math.round(lerp(148, 318, ramp));
            const isPeak = temp >= 300;
            hudPayload.mode = lt > 0.22 ? 'single' : 'none';
            hudPayload.label = isPeak ? 'KOMPOR JET TEK-TEK' : 'SUHU WAJAN NAIK';
            hudPayload.val = isPeak ? `>300°C (${temp}°)` : `${temp}°C`;
            hudPayload.accent = isPeak ? '#FF4B4B' : '#FFD147';
            hudPayload.bar = clamp(temp / 340, 0.1, 1);
            hudPayload.op = smooth(range(lt, 0.22, 0.48));

            st.wok.setHeatGlow(0.38 + 0.62 * ramp);
            st.cart.update(t, 1.0 + 0.62 * ramp);
            underBounce.intensity = 1.25 + 0.95 * ramp;
            st.rice.update(0, { tossAmp: 0 });
            st.mist.update(t, { mistProgress: 0, flashProgress: 0, smokeIntensity: 0.30 * ramp });

            const pos = kf(lt, [
              [0.00, [0.96, -0.01, 1.50]],
              [1.95, [0.72, -0.08, 1.32]],
              [4.08, [0.46, 0.06, 1.34]],
            ]);
            const look = kf(lt, [
              [0.00, [0.02, -0.06, 0.00]],
              [4.08, [0.02, 0.00, 0.00]],
            ]);
            // Hit shake right on "tembus 300 derajat" (t=11.98 -> lt=2.72)
            const hSh = hitShake(lt - 2.72, 0.018, 7, 44);
            place(c, [pos[0] + hSh[0], pos[1] + hSh[1], pos[2]], look, -0.03);
            st.flame.update(t, 0.20 + 0.30 * ramp, c);
            return { dof: { focus: 1.40, aperture: 0.0004, maxblur: 0.004 }, bloom: 0.26, exposure: 1.00 };
          },
        };
      },
    },

    // =========================================================================
    // SHOT 5 (13.34 - 16.95s): Contrast Home Stove — Wet Rice & Sluggish Steam
    // "sedangkan kompor rumah cuma bikin nasi lembek berair."
    // =========================================================================
    {
      ...byId.s05_home_stove,
      build({ makeStage }) {
        const scene = makeStage({
          skyOpts: { top: 0x3b4d62, mid: 0x5c7288, horizon: 0x8ea3b8, floor: 0x5a6b7d, warmGlow: 0.0 },
          sunDir: [-2.0, 5.2, 3.4],
          sun: 2.15,
          sunColor: 0xf4f8fc,
        });
        addFloorGrid(scene, -0.98);
        const fill = new THREE.DirectionalLight(0xd2e2f2, 1.25);
        fill.position.set(2.8, 2.6, 2.8);
        scene.add(fill);

        const stove = makeHomeStove();
        const wok = makeWok({ wetLook: true });
        const rice = makeRiceSystem({ wetMode: true, seed: 303 });
        wok.group.add(rice.group);
        scene.add(stove.group, wok.group);

        const c = cam(38);
        return {
          scene,
          camera: c,
          update(lt, t) {
            stove.update(t);
            // Active simmering + gentle double pan shake ("lembek berair") -> ZERO static freeze!
            rice.update(0, { tossAmp: 0, wetBubbleTime: t * 1.5 });
            const shake1 = Math.sin(clamp((lt - 0.55) / 0.65, 0, 1) * Math.PI) * 0.032;
            const shake2 = Math.sin(clamp((lt - 2.00) / 0.70, 0, 1) * Math.PI) * -0.028;
            wok.group.rotation.z = shake1 + shake2;
            wok.group.position.x = (shake1 + shake2) * 0.55;

            hudPayload.mode = lt > 0.22 ? 'single' : 'none';
            hudPayload.label = 'KOMPOR RUMAH';
            hudPayload.val = `${Math.round(lerp(122, 113, smooth(range(lt, 0.7, 2.9))) + Math.sin(t * 2.5) * 2)}°C`;
            hudPayload.accent = '#38E8FF';
            hudPayload.bar = lerp(0.36, 0.29, smooth(range(lt, 0.7, 2.9)));
            hudPayload.op = smooth(range(lt, 0.22, 0.48));

            // Slightly pulled back to show full stove body + knobs uncropped at bottom edge!
            const pos = kf(lt, [
              [0.00, [0.76, 0.78, 1.88]],
              [1.80, [0.34, 0.66, 1.62]],
              [3.61, [-0.14, 0.62, 1.50]],
            ], easeInOut);
            const look = kf(lt, [
              [0.00, [0.00, 0.02, -0.02]],
              [3.61, [0.00, 0.08, 0.00]],
            ]);
            place(c, pos, look, 0.0);
            return { dof: { focus: 1.62, aperture: 0.0004, maxblur: 0.004 }, bloom: 0.14, exposure: 0.98 };
          },
        };
      },
    },

    // =========================================================================
    // SHOT 6A (16.95 - 18.30s): Anticipation Dip & Burner Rev
    // "<breath> Nah,"
    // =========================================================================
    {
      ...byId.s06a_prep_toss,
      build({ makeStage }) {
        const st = createKitchenStage(makeStage);
        st.spatula.visible = false;
        const c = cam(37);
        return {
          scene: st.scene,
          camera: c,
          update(lt, t) {
            const pull = smooth(range(lt, 0.0, 0.95));
            // Anticipation dip backward on "Nah," before erupting upward in Shot 6B
            st.wok.group.position.set(0, -0.03 * pull, 0.06 * pull);
            st.wok.group.rotation.set(0.11 * pull, 0, 0);
            st.rice.update(0, { tossAmp: 0 });
            st.wok.setHeatGlow(0.70 + 0.22 * pull);
            st.cart.update(t, 0.92 + 0.45 * pull);

            const pos = kf(lt, [
              [0.00, [-0.74, 0.42, 1.54]],
              [1.35, [-0.52, 0.34, 1.32]],
            ], easeInOut);
            place(c, pos, [0.0, 0.14, 0.0], -0.03);
            st.flame.update(t, 0.24 + 0.34 * pull, c);
            st.mist.update(t, { mistProgress: 0, flashProgress: 0, smokeIntensity: 0.36 + 0.24 * pull });
            return { dof: { focus: 1.42, aperture: 0.0005, maxblur: 0.004 }, bloom: 0.24, exposure: 0.95 };
          },
        };
      },
    },

    // =========================================================================
    // SHOT 6B (18.30 - 21.84s): Dynamic 3/4 Side-Profile DOUBLE Wok Flip!
    // "begitu wajan super panas itu dilempar tinggi,"
    // =========================================================================
    {
      ...byId.s06b_side_toss,
      build({ makeStage }) {
        const st = createKitchenStage(makeStage);
        st.spatula.visible = false;
        st.condiments.group.visible = false; // zero white bowl sliver at bottom edge!
        const c = cam(38);
        return {
          scene: st.scene,
          camera: c,
          update(lt, t) {
            // Distinct Wave 1 (low forward flick, swayZ +0.06) vs Wave 2 (tall dramatic whip arc, swayZ -0.08)!
            let simT, tossAmp, swayZ;
            if (lt < 1.55) {
              simT = Math.max(0, lt - 0.12) * 0.74;
              tossAmp = 0.72;
              swayZ = 0.06;
              setWokTossPose(st.wok.group, tossAmp * 0.78, clamp((lt - 0.10) / 0.82, 0, 1));
            } else {
              const dt2 = lt - 1.55;
              simT = Math.max(0, dt2 - 0.08) * 0.62;
              tossAmp = 1.04;
              swayZ = -0.08;
              setWokTossPose(st.wok.group, tossAmp * 0.90, clamp(dt2 / 0.92, 0, 1));
            }
            st.rice.update(simT, { tossAmp, gravity: g, swayZ });
            st.wok.setHeatGlow(0.88);
            st.cart.update(t, 1.28);

            const pos = kf(lt, [
              [0.00, [1.56, 0.50, 0.98]],
              [1.70, [1.72, 0.66, 0.86]],
              [3.54, [1.46, 0.78, 0.70]],
            ]);
            const look = kf(lt, [
              [0.00, [-0.04, 0.24, 0.00]],
              [1.70, [0.02, 0.34, 0.00]],
              [3.54, [0.00, 0.44, 0.00]],
            ]);
            place(c, pos, look, 0.0);
            st.flame.update(t, kf(lt, [[0.0, 0.30], [0.55, 0.64], [1.45, 0.38], [2.15, 0.80], [3.54, 0.60]]), c);
            st.mist.update(t, {
              mistProgress: clamp((lt - 1.65) * 0.48, 0, 0.85),
              flashProgress: 0,
              smokeIntensity: 0.38,
            });
            return { dof: { focus: 1.72, aperture: 0.0004, maxblur: 0.004 }, bloom: 0.24, exposure: 0.96 };
          },
        };
      },
    },

    // =========================================================================
    // SHOT 7 (21.84 - 24.99s): Moody Dark Backlit ECU — Oil Mist Approaching Flame!
    // "kabut minyak halusnya langsung menyambar api." + Vacuum Beat 90ms (24.90-24.99)
    // =========================================================================
    {
      ...byId.s07_ecu_oil_mist,
      build({ makeStage }) {
        const st = createKitchenStage(makeStage, {
          skyOpts: { top: 0x0b101b, mid: 0x151f33, horizon: 0x26354d, floor: 0x0e1420, warmGlow: 0.16 },
          keyPos: [-1.8, 2.8, -1.6],
          keyColor: 0xffd088,
          keyInt: 2.9,
          rimColor: 0xffb866,
          rimInt: 2.1,
          coolRimColor: 0x8cc8ff,
          coolRimInt: 1.5,
          fillInt: 0.72,
        });
        const ecuRimFill = new THREE.PointLight(0xff9f45, 0.95, 2.2, 1.5);
        ecuRimFill.position.set(0.32, 0.14, 0.90);
        st.scene.add(ecuRimFill);
        st.spatula.visible = false;
        st.condiments.group.visible = false;
        const c = cam(34);
        return {
          scene: st.scene,
          camera: c,
          update(lt, t) {
            const isVac = t >= vacStart;
            const rawDt = Math.min(lt, vacStart - byId.s07_ecu_oil_mist.start);
            const simT = 0.26 + rawDt * 0.095;
            setWokTossPose(st.wok.group, 0.85, 0.42);
            st.rice.update(simT, { tossAmp: 1.08, gravity: g });
            st.wok.setHeatGlow(isVac ? 0.28 : 0.92);
            st.cart.update(isVac ? vacStart : t, isVac ? 0.38 : 1.18);
            ecuRimFill.intensity = isVac ? 0.22 : 1.05;

            const pos = kf(lt, [
              [0.00, [0.62, 0.52, 1.14]],
              [1.65, [0.46, 0.49, 1.02]],
              [3.06, [0.34, 0.48, 0.92]],
              [3.15, [0.34, 0.48, 0.92]],
            ]);
            const look = [0.0, 0.40, -0.02];
            place(c, pos, look, 0.02);

            st.flame.group.position.set(-0.14, -0.10, -0.26);
            const flBase = kf(lt, [[0.0, 0.20], [1.6, 0.34], [3.15, 0.46]]);
            st.flame.update(isVac ? vacStart * 0.5 : t * 0.55, isVac ? flBase * 0.32 : flBase, c);
            st.mist.update(isVac ? vacStart : t, {
              mistProgress: clamp(0.28 + rawDt * 0.20, 0, 0.88),
              flashProgress: 0,
              smokeIntensity: 0.24,
            });
            // Unmistakable dramatic theatrical vacuum dim during 90ms pre-impact beat!
            return { dof: { focus: 0.98, aperture: 0.0008, maxblur: 0.005 }, bloom: isVac ? 0.08 : 0.20, exposure: isVac ? 0.44 : 0.97 };
          },
        };
      },
    },

    // =========================================================================
    // SHOT 8 (24.99 - 27.96s): HERO IMPACT — Hitstop → Slow-Mo Halo → Wok Hei Smoke!
    // "[SFX POCKET 0.49s] Melahirkan aroma asap khas wok hei..."
    // =========================================================================
    {
      ...byId.s08_hero_wok_hei,
      build({ makeStage }) {
        const st = createKitchenStage(makeStage);
        st.spatula.visible = false;
        const c = cam(40);
        return {
          scene: st.scene,
          camera: c,
          update(lt, t) {
            let simT;
            if (lt < hsDur) simT = 0.24;
            else if (lt < hsDur + slowDur) simT = 0.24 + (lt - hsDur) * 0.24;
            else simT = 0.24 + slowDur * 0.24 + (lt - hsDur - slowDur) * 0.82;

            setWokTossPose(st.wok.group, 1.12, clamp(simT / 1.15, 0, 1));
            st.rice.update(simT, { tossAmp: 1.20, gravity: g, swayZ: -0.02 });
            st.wok.setHeatGlow(0.96);
            st.cart.update(t, 1.34);

            // Reveal WOK HEI badge cleanly around "khas wok hei" (t=27.06..27.88 -> lt=2.07..2.89)
            const wOp = smooth(range(lt, 1.98, 2.28));
            hudPayload.mode = wOp > 0.02 ? 'single' : 'none';
            hudPayload.label = 'PIROLISIS MINYAK';
            hudPayload.val = 'WOK HEI';
            hudPayload.accent = '#FFD147';
            hudPayload.bar = null;
            hudPayload.op = wOp;

            const pos = kf(lt, [
              [0.00, [-0.42, 0.56, 1.28]],
              [0.92, [0.56, 1.02, 1.56]],
              [2.97, [-0.52, 0.92, 1.96]],
            ], easeInOut);
            const look = kf(lt, [
              [0.00, [0.00, 0.36, 0.00]],
              [2.97, [0.00, 0.34, 0.00]],
            ]);
            const hSh = hitShake(lt, 0.036, 6.5, 48);
            place(c, [pos[0] + hSh[0], pos[1] + hSh[1], pos[2]], look, 0.0);

            const flInt = kf(lt, [[0.0, 1.10], [0.18, 1.08], [0.85, 0.84], [1.80, 0.44], [2.97, 0.24]]);
            st.flame.update(lt < hsDur ? hsStart : t * 0.85, flInt, c);
            st.mist.update(t, {
              mistProgress: clamp(0.62 + lt * 0.16, 0, 1),
              flashProgress: clamp(lt * 0.65, 0, 1),
              // Translucent aromatic wok hei wisps — rice return stays 100% readable!
              smokeIntensity: kf(lt, [[0.0, 0.24], [0.45, 0.58], [1.20, 0.78], [2.10, 0.82], [2.97, 0.64]]),
            });
            return { dof: { focus: 1.65, aperture: 0.0004, maxblur: 0.004 }, bloom: 0.24, exposure: 0.93 };
          },
        };
      },
    },

    // =========================================================================
    // SHOT 9 (27.96 - 30.92s): INSERT BREAKDOWN — 5 Layers of Wok Hei Heat Reaction!
    // "...dan karamelisasi sedap dalam hitungan detik."
    // =========================================================================
    {
      ...byId.s09_breakdown_heat,
      build() {
        const scene = new THREE.Scene();
        const bgGeo = new THREE.SphereGeometry(50, 32, 24);
        const bgMat = new THREE.ShaderMaterial({
          side: THREE.BackSide,
          depthWrite: false,
          toneMapped: false,
          fragmentShader: /* glsl */`
            varying vec3 vPos;
            void main() {
              vec2 uv = normalize(vPos).xy;
              float d = length((uv - vec2(-0.18, 0.02)) * vec2(0.85, 1.05));
              vec3 inner = vec3(0.085, 0.115, 0.175);
              vec3 mid = vec3(0.042, 0.058, 0.092);
              vec3 outer = vec3(0.018, 0.024, 0.040);
              vec3 col = mix(inner, mid, smoothstep(0.0, 0.52, d));
              col = mix(col, outer, smoothstep(0.42, 1.12, d));
              float warm = exp(-length((uv - vec2(-0.22, -0.26)) * vec2(1.4, 2.2)) * 3.0) * 0.16;
              col += vec3(0.95, 0.38, 0.10) * warm;
              gl_FragColor = vec4(col, 1.0);
              #include <colorspace_fragment>
            }
          `,
          vertexShader: `varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }`,
        });
        scene.add(new THREE.Mesh(bgGeo, bgMat));

        const key = new THREE.DirectionalLight(0xffffff, 2.55);
        key.position.set(-4, 10, 9);
        scene.add(key);
        const fill = new THREE.DirectionalLight(0xcbe0f8, 1.65);
        fill.position.set(4, 3, 10);
        scene.add(fill);
        const rim = new THREE.DirectionalLight(0xffcb8c, 1.85);
        rim.position.set(7, 4, -5);
        scene.add(rim);
        scene.add(new THREE.HemisphereLight(0xe4edf8, 0x3b4454, 1.05));

        const stack = makeBreakdownStack();
        scene.add(stack.root);
        addFloorGrid(scene, -0.62);
        const c = cam(29);
        const bCfg = cfg.breakdown;
        const projVec = new THREE.Vector3();

        return {
          scene,
          camera: c,
          update(lt, t) {
            const exBase = bCfg.explodeStart - byId.s09_breakdown_heat.start;
            const exDur = bCfg.explodeDuration;
            const totalLen = byId.s09_breakdown_heat.end - byId.s09_breakdown_heat.start;

            stack.layers.forEach((L, idx) => {
              const e = easeInOut(clamp((lt - exBase - (4 - idx) * 0.04) / exDur, 0, 1));
              const lyCfg = bCfg.layers[idx];
              const isFocus = lyCfg.focusRange ? (t >= lyCfg.focusRange[0] && t <= lyCfg.focusRange[1]) : false;
              const focusLift = isFocus ? 0.08 * Math.sin(t * 5.0) * 0.3 + 0.08 : 0.0;
              L.grp.position.y = lerp(L.y0, L.y1, e) + focusLift * e;
              L.grp.scale.setScalar(isFocus ? 1.05 : 1.0);
            });
            // Continuous lively 3D rotation + slight camera dolly -> ZERO dead-air hold!
            stack.root.rotation.y = THREE.MathUtils.degToRad(-28 + 30 * smooth(lt / totalLen));
            stack.root.rotation.x = THREE.MathUtils.degToRad(3.0 + 1.8 * Math.sin(t * 2.1));
            stack.root.position.y = 0.05 * Math.sin(t * 2.4);

            const lookY = lerp(0.55, 0.96, smooth(range(lt, exBase, exBase + totalLen * 0.85)));
            const camZ = lerp(17.2, 16.0, smooth(lt / totalLen));
            place(c, [1.22, 3.60, camZ], [1.22, lookY, 0.0], 0);
            c.updateMatrixWorld();
            stack.root.updateMatrixWorld(true);

            const items = stack.layers.map((L, idx) => {
              const lyCfg = bCfg.layers[idx];
              const revAt = (lyCfg.revealAt ?? (bCfg.labelStart + idx * bCfg.labelStep)) - byId.s09_breakdown_heat.start;
              projVec.set(L.anchor[0], L.anchor[1], L.anchor[2]);
              L.grp.localToWorld(projVec);
              projVec.project(c);
              const sx = (projVec.x + 1) * 0.5 * 1080;
              const sy = (1 - projVec.y) * 0.5 * 1920;
              const lineProg = smooth(range(lt, revAt, revAt + 0.20));
              const labOp = smooth(range(lt, revAt + 0.06, revAt + 0.24));
              const isFocus = lyCfg.focusRange ? (t >= lyCfg.focusRange[0] && t <= lyCfg.focusRange[1]) : false;
              return {
                ...lyCfg,
                ax: sx,
                ay: sy,
                lineProg,
                labOp,
                isFocus,
              };
            });

            breakdownPayload.active = true;
            breakdownPayload.headerOp = smooth(range(lt, 0.04, 0.22));
            breakdownPayload.items = items;

            return { dof: { focus: 16.8, aperture: 0, maxblur: 0 }, bloom: 0.16, exposure: 1.03 };
          },
        };
      },
    },

    // =========================================================================
    // SHOT 10 (30.92 - 35.30s): Balanced Hero Debate CTA — API JET vs BUMBU!
    // "Menurut kamu, rahasia utamanya menang di api atau tetap di bumbunya?"
    // =========================================================================
    {
      ...byId.s10_cta_debate,
      build({ makeStage }) {
        const st = createKitchenStage(makeStage);
        st.spatula.visible = false;
        st.condiments.group.visible = false; // ZERO awkward white bowl edge-crop on CTA!
        const c = cam(40);
        return {
          scene: st.scene,
          camera: c,
          update(lt, t) {
            // Subtle energetic pan settle + flame surge halfway to keep CTA alive!
            const flick = clamp((lt - 0.18) / 0.72, 0, 1);
            if (lt < 0.90) {
              setWokTossPose(st.wok.group, 0.36, flick);
              st.rice.update(lt - 0.18, { tossAmp: 0.34, gravity: g });
            } else {
              setWokTossPose(st.wok.group, 0, 0);
              st.rice.update(0, { tossAmp: 0 });
            }
            st.wok.setHeatGlow(0.78);
            st.cart.update(t, 1.08 + 0.22 * Math.sin(clamp((lt - 2.15) / 0.65) * Math.PI));

            // Pills pop right on "di api" (33.16 -> lt=2.24) & "di bumbunya?" (34.48 -> lt=3.56)!
            hudPayload.mode = 'cta';
            hudPayload.apiOp = smooth(range(lt, 2.20, 2.52));
            hudPayload.bumbuOp = smooth(range(lt, 3.44, 3.74));

            const pos = kf(lt, [
              [0.00, [0.62, 0.96, 2.02]],
              [2.20, [0.12, 0.90, 1.94]],
              [4.38, [-0.34, 0.88, 1.88]],
            ]);
            const look = [0.06, 0.26, 0.0];
            place(c, pos, look, 0.0);
            const flWave = 0.40 + 0.18 * Math.exp(-Math.pow((lt - 2.35) * 2.2, 2)) + 0.08 * Math.sin(t * 8);
            st.flame.update(t, flWave, c);
            st.mist.update(t, { mistProgress: 0, flashProgress: 0, smokeIntensity: 0.72 });
            return { dof: { focus: 2.02, aperture: 0.0004, maxblur: 0.004 }, bloom: 0.24, exposure: 0.95 };
          },
        };
      },
    },
  ];

  return { defs, breakdownPayload, hudPayload };
}
