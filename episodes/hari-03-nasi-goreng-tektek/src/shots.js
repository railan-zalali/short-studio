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

// Balanced cinematic warm-vs-cool studio lighting so seasoned carbon steel shows crisp warm rim speculars (ZERO black crush!)
function createKitchenStage(makeStage, {
  skyOpts,
  keyPos = [-2.2, 4.4, 3.6],
  keyColor = 0xffe4c4,
  keyInt = 2.15,
  rimColor = 0xffbd72,
  rimInt = 2.25,
  coolRimColor = 0x7cb8ff,
  coolRimInt = 1.40,
  fillColor = 0xa2bad6,
  fillInt = 1.00,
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
  // Subtle warm underside rim bounce grazing wok belly so seasoned metal ALWAYS reads richly
  const bellyBounce = new THREE.PointLight(0xff9e44, 0.92, 2.5, 1.5);
  bellyBounce.position.set(0.35, -0.06, 0.95);
  scene.add(bellyBounce);

  const cart = makeJetCart();
  const wok = makeWok({ wetLook: false });
  const condiments = makeCondiments();
  const spatula = makeSpatula();
  const rice = makeRiceSystem({ wetMode: false, seed: 101 });
  const mist = makeOilMistAndPyrolysis({ seed: 211 });
  const flame = makeFlamePlume();
  wok.group.add(rice.group);
  scene.add(cart.group, wok.group, condiments.group, spatula, mist.group, flame.group);
  return { scene, cart, wok, condiments, spatula, rice, mist, flame, bellyBounce };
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

// Exact Frame-0 hero state shared by s01_hook_follow(t=0) and s10_loop_cta(t=DURATION) for seamless Motion Match-Cut Infinite Loop!
const F0_POS = [-0.54, 0.44, 1.56];
const F0_LOOK = [0.04, 0.36, -0.02];
const F0_ROLL = -0.05;
const F0_SIM_T = 0.24;
const F0_TOSS_AMP = 1.12;
const F0_FLAME = 0.96;
const F0_HEAT = 0.80;
const F0_CART = 1.10;
const F0_SMOKE = 0.38;

export function buildShotDefs(cfg) {
  const g = cfg.physics.gravity;
  const byId = Object.fromEntries(cfg.shots.map((s) => [s.id, s]));
  const vacStart = cfg.audio?.vacuumWindows?.[0]?.[0] ?? 18.43;
  const hsStart = cfg.hitstop?.start ?? 18.52;
  const hsEnd = cfg.hitstop?.end ?? 18.61;
  const slowMoEnd = cfg.hitstop?.slowMoEnd ?? 20.15;
  const hsDur = hsEnd - hsStart;
  const slowDur = slowMoEnd - hsEnd;
  const ctaStart = cfg.loop?.ctaStart ?? 25.30;
  const ctaEnd = cfg.loop?.ctaEnd ?? 27.95;

  // Shared UI overlay states updated cleanly every frame (razor-sharp DOM inside safe-area!)
  const breakdownPayload = { active: false, headerOp: 0, items: [] };
  const hudPayload = { mode: 'none', label: '', val: '', sub: '', bar: null, accent: '#FFD147', op: 1, apiOp: 0, bumbuOp: 0 };

  const defs = [
    // =========================================================================
    // SHOT 1 (0.00 - 2.74s): Hook In Medias Res — Diagonal Hero Tracking Follow-Cam
    // "Resep sama, rasa beda jauh."
    // =========================================================================
    {
      ...byId.s01_hook_follow,
      build({ makeStage }) {
        const st = createKitchenStage(makeStage);
        st.spatula.visible = false;
        st.condiments.group.visible = false;
        const c = cam(39);
        return {
          scene: st.scene,
          camera: c,
          update(lt, t) {
            let simT, tossAmp;
            if (lt < 1.55) {
              simT = F0_SIM_T + lt * 0.44 + 0.14 * lt * lt;
              tossAmp = F0_TOSS_AMP;
              setWokTossPose(st.wok.group, tossAmp * 0.78, clamp(simT / 0.92, 0, 1));
            } else {
              const dt2 = lt - 1.55;
              simT = dt2 * 0.62;
              tossAmp = 0.80;
              setWokTossPose(st.wok.group, tossAmp * 0.68, clamp(dt2 / 0.85, 0, 1));
            }
            st.wok.setHeatGlow(F0_HEAT);
            st.cart.update(t, F0_CART);
            st.rice.update(simT, { tossAmp, gravity: g, swayZ: 0.03 });

            const basePos = kf(lt, [
              [0.00, F0_POS],
              [1.08, [0.16, 0.76, 1.48]],
              [2.05, [0.42, 0.88, 1.56]],
              [2.74, [0.28, 0.76, 1.48]],
            ]);
            const look = kf(lt, [
              [0.00, F0_LOOK],
              [1.08, [0.00, 0.40, 0.00]],
              [2.74, [0.00, 0.24, 0.00]],
            ]);
            // Keep shake smoothly blended in AFTER Frame 0 so seam Frame N-1 -> Frame 0 stays razor exact!
            const shGain = smooth(range(lt, 0.0, 0.18));
            const sh = shake(t, 1.15 * shGain, 1.2);
            const hSh = hitShake(lt, 0.015 * shGain, 4.5, 42);
            place(c, [basePos[0] + sh[0] + hSh[0], basePos[1] + sh[1] + hSh[1], basePos[2]], look, kf(lt, [[0, F0_ROLL], [2.74, 0.02]]));

            const flInt = kf(lt, [[0.0, F0_FLAME], [0.42, 1.14], [1.22, 0.78], [1.96, 0.92], [2.74, 0.56]]);
            st.flame.update(t * 1.15, flInt, c);
            st.mist.update(t, {
              mistProgress: clamp(0.38 + lt * 0.22, 0, 1),
              flashProgress: clamp(0.16 + lt * 0.34, 0, 1),
              smokeIntensity: kf(lt, [[0, F0_SMOKE], [1.1, 0.56], [2.74, 0.46]]),
            });
            return { dof: { focus: 1.58, aperture: 0.0004, maxblur: 0.004 }, bloom: 0.26, exposure: 0.94 };
          },
        };
      },
    },

    // =========================================================================
    // SHOT 2 (2.74 - 6.68s): Wider 3/4 Gerobak Tek-Tek Establishing + Double Toss
    // "Kenapa nasi goreng abang tek-tek selalu lebih sedap dari buatan di rumah?"
    // =========================================================================
    {
      ...byId.s02_ots_gerobak,
      build({ makeStage }) {
        const st = createKitchenStage(makeStage);
        st.condiments.group.visible = false;
        const c = cam(42);
        return {
          scene: st.scene,
          camera: c,
          update(lt, t) {
            let tossT, tossAmp, swayZ;
            if (lt < 2.10) {
              tossT = lt - 0.35;
              tossAmp = tossT > 0 ? 0.88 : 0.0;
              swayZ = 0.04;
            } else {
              tossT = lt - 2.10;
              tossAmp = 0.78;
              swayZ = -0.05;
            }
            setWokTossPose(st.wok.group, tossAmp * 0.74, clamp(tossT / 0.90, 0, 1));
            st.rice.update(tossT, { tossAmp, gravity: g, swayZ });

            st.spatula.position.set(-0.62, -0.205, 0.18);
            st.spatula.rotation.set(0.0, 0.42, 0.0);

            st.wok.setHeatGlow(0.70);
            st.cart.update(t, 1.00 + 0.22 * Math.sin(clamp((lt - 0.3) / 1.2) * Math.PI));

            const pos = kf(lt, [
              [0.00, [1.32, 1.06, 2.52]],
              [1.95, [0.90, 0.88, 2.18]],
              [3.94, [0.52, 0.78, 1.90]],
            ]);
            const look = kf(lt, [
              [0.00, [0.02, 0.20, -0.08]],
              [3.94, [0.00, 0.18, -0.02]],
            ]);
            place(c, pos, look, kf(lt, [[0, 0.015], [3.94, -0.01]]));
            st.flame.update(t, kf(lt, [[0, 0.30], [0.38, 0.42], [0.70, 0.80], [1.65, 0.34], [2.42, 0.76], [3.94, 0.32]]), c);
            st.mist.update(t, { mistProgress: 0, flashProgress: 0, smokeIntensity: 0.44 });
            return { dof: { focus: 2.30, aperture: 0.0004, maxblur: 0.004 }, bloom: 0.24, exposure: 0.97 };
          },
        };
      },
    },

    // =========================================================================
    // SHOT 3 (6.68 - 9.28s): Macro Bumbu & Kecap Rack Focus
    // "Bukan cuma gara-gara bumbu rahasia,"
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

            const bOp = smooth(range(lt, 0.22, 0.44)) * (1 - smooth(range(lt, 1.65, 1.92)));
            hudPayload.mode = bOp > 0.02 ? 'single' : 'none';
            hudPayload.label = 'RESEP SAMA PERSIS';
            hudPayload.val = 'BUKAN BUMBU';
            hudPayload.sub = '';
            hudPayload.accent = '#FF4B4B';
            hudPayload.bar = null;
            hudPayload.op = bOp;

            st.condiments.bottle.rotation.y = -0.32 + Math.sin(lt * 1.6) * 0.16;
            const pos = kf(lt, [
              [0.00, [0.96, 0.28, 1.30]],
              [1.20, [0.78, 0.22, 1.12]],
              [2.60, [0.28, 0.14, 1.24]],
            ], easeInOut);
            const look = kf(lt, [
              [0.00, [0.76, -0.02, -0.02]],
              [1.20, [0.74, -0.02, 0.00]],
              [2.60, [-0.14, -0.04, 0.00]],
            ], easeInOut);
            place(c, pos, look, 0.0);
            st.flame.update(t, 0.26 + 0.18 * range(lt, 1.4, 2.5) + 0.06 * Math.sin(t * 7), c);
            return { dof: { focus: lerp(1.22, 1.38, range(lt, 1.2, 2.5)), aperture: 0.0009, maxblur: 0.005 }, bloom: 0.24, exposure: 0.99 };
          },
        };
      },
    },

    // =========================================================================
    // SHOT 4 (in VO order: 9.28 - 12.18s): Home Stove Contrast — Wet Steam & Illustrative Temp Range!
    // "kompor rumah biasanya cuma bikin nasi lembek berair."
    // =========================================================================
    {
      ...byId.s05_home_stove,
      build({ makeStage }) {
        const scene = makeStage({
          skyOpts: { top: 0x162230, mid: 0x243447, horizon: 0x384d63, floor: 0x222f3d, warmGlow: 0.0 },
          sunDir: [-2.0, 5.2, 3.4],
          sun: 1.55,
          sunColor: 0xeef5fc,
        });
        addFloorGrid(scene, -0.98);
        const fill = new THREE.DirectionalLight(0xc2d6ec, 0.92);
        fill.position.set(2.8, 2.6, 2.8);
        scene.add(fill);
        const rim = new THREE.DirectionalLight(0xc8dcf0, 1.05);
        rim.position.set(-2.5, 2.0, -2.5);
        scene.add(rim);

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
            rice.update(0, { tossAmp: 0, wetBubbleTime: t * 2.1 });
            const shake1 = Math.sin(clamp((lt - 0.42) / 0.62, 0, 1) * Math.PI) * 0.036;
            const shake2 = Math.sin(clamp((lt - 1.58) / 0.68, 0, 1) * Math.PI) * -0.032;
            wok.group.rotation.z = shake1 + shake2;
            wok.group.position.x = (shake1 + shake2) * 0.58;

            hudPayload.mode = lt > 0.16 ? 'single' : 'none';
            hudPayload.label = 'PERMUKAAN BERAIR';
            hudPayload.val = '~110–120°C';
            hudPayload.sub = 'ILUSTRASI KOMPOR RUMAH';
            hudPayload.accent = '#38E8FF';
            hudPayload.bar = 0.34 + 0.02 * Math.sin(t * 3.0);
            hudPayload.op = smooth(range(lt, 0.16, 0.40));

            // Smooth lively camera push + slight orbit with full stove & knobs uncropped
            const pos = kf(lt, [
              [0.00, [0.80, 0.78, 1.88]],
              [1.45, [0.30, 0.66, 1.62]],
              [2.90, [-0.22, 0.62, 1.48]],
            ], easeInOut);
            const look = kf(lt, [
              [0.00, [0.00, 0.02, -0.02]],
              [2.90, [0.00, 0.09, 0.00]],
            ]);
            place(c, pos, look, 0.0);
            return { dof: { focus: 1.62, aperture: 0.0004, maxblur: 0.004 }, bloom: 0.14, exposure: 0.96 };
          },
        };
      },
    },

    // =========================================================================
    // SHOT 5 (in VO order: 12.18 - 16.86s): Low-Angle Jet Burner Cutaway (>300°C!)
    // "Di gerobak, kompor tekanan tinggi mendorong suhu wajan menembus 300 derajat."
    // =========================================================================
    {
      ...byId.s04_jet_300c,
      build({ makeStage }) {
        const st = createKitchenStage(makeStage, {
          keyPos: [-2.4, 3.0, 2.8],
          keyInt: 2.05,
          rimColor: 0xffb364,
          rimInt: 2.55,
          coolRimColor: 0x82c4ff,
          coolRimInt: 1.70,
          fillColor: 0xb6cadf,
          fillInt: 0.95,
        });
        st.bellyBounce.intensity = 1.65;
        st.spatula.visible = false;
        st.condiments.group.visible = false;
        const c = cam(40);
        return {
          scene: st.scene,
          camera: c,
          update(lt, t) {
            const ramp = smooth(range(lt, 0.72, 3.22));
            const temp = Math.round(lerp(148, 318, ramp));
            const isPeak = temp >= 300;
            hudPayload.mode = lt > 0.18 ? 'single' : 'none';
            hudPayload.label = isPeak ? 'KOMPOR JET TEK-TEK' : 'SUHU WAJAN NAIK';
            hudPayload.val = isPeak ? `>300°C` : `${temp}°C`;
            hudPayload.sub = isPeak ? 'TEKANAN TINGGI' : '';
            hudPayload.accent = isPeak ? '#FF4B4B' : '#FFD147';
            hudPayload.bar = clamp(temp / 340, 0.1, 1);
            hudPayload.op = smooth(range(lt, 0.18, 0.42));

            st.wok.setHeatGlow(0.42 + 0.58 * ramp);
            st.cart.update(t, 1.0 + 0.65 * ramp);
            st.bellyBounce.intensity = 1.45 + 1.05 * ramp;
            st.rice.update(0, { tossAmp: 0 });
            st.mist.update(t, { mistProgress: 0, flashProgress: 0, smokeIntensity: 0.28 * ramp });

            const pos = kf(lt, [
              [0.00, [0.96, -0.01, 1.50]],
              [2.20, [0.72, -0.08, 1.32]],
              [4.68, [0.46, 0.06, 1.34]],
            ]);
            const look = kf(lt, [
              [0.00, [0.02, -0.06, 0.00]],
              [4.68, [0.02, 0.00, 0.00]],
            ]);
            // Micro hitShake right on "300" (t=15.50 -> lt=3.32)
            const hSh = hitShake(lt - 3.32, 0.020, 7, 44);
            place(c, [pos[0] + hSh[0], pos[1] + hSh[1], pos[2]], look, -0.03);
            st.flame.update(t, 0.24 + 0.34 * ramp, c);
            return { dof: { focus: 1.40, aperture: 0.0004, maxblur: 0.004 }, bloom: 0.26, exposure: 1.00 };
          },
        };
      },
    },

    // =========================================================================
    // SHOT 6 (16.86 - 18.52s): Side-Profile Dynamic Toss + Oil Mist + 90ms Vacuum!
    // "Saat nasi dilempar cepat," -> [Vacuum 18.43-18.52s]
    // =========================================================================
    {
      ...byId.s06a_prep_toss,
      build({ makeStage }) {
        const st = createKitchenStage(makeStage, {
          skyOpts: { top: 0x0c1220, mid: 0x162136, horizon: 0x2a3a52, floor: 0x101826, warmGlow: 0.18 },
          rimColor: 0xffba68,
          rimInt: 2.35,
          coolRimInt: 1.55,
          fillInt: 0.85,
        });
        st.spatula.visible = false;
        st.condiments.group.visible = false;
        const c = cam(37);
        return {
          scene: st.scene,
          camera: c,
          update(lt, t) {
            const isVac = t >= vacStart;
            const rawDt = Math.min(lt, vacStart - byId.s06a_prep_toss.start);
            const tossAmp = 1.08;
            const simT = Math.max(0.0, rawDt * 0.44);
            setWokTossPose(st.wok.group, tossAmp * 0.88, clamp(rawDt / 1.15, 0, 0.82));
            st.rice.update(simT, { tossAmp, gravity: g, swayZ: -0.04 });
            st.wok.setHeatGlow(isVac ? 0.34 : 0.90);
            st.cart.update(isVac ? vacStart : t, isVac ? 0.40 : 1.24);
            st.bellyBounce.intensity = isVac ? 0.30 : 1.18;

            const pos = kf(lt, [
              [0.00, [1.52, 0.50, 0.98]],
              [1.25, [1.10, 0.54, 1.04]],
              [1.57, [0.76, 0.52, 1.06]],
              [1.66, [0.76, 0.52, 1.06]],
            ]);
            const look = kf(lt, [
              [0.00, [-0.02, 0.24, 0.00]],
              [1.66, [0.00, 0.38, -0.02]],
            ]);
            place(c, pos, look, -0.02);

            const flBase = kf(lt, [[0.0, 0.36], [0.95, 0.72], [1.57, 0.52]]);
            st.flame.update(isVac ? vacStart * 0.5 : t * 0.88, isVac ? flBase * 0.30 : flBase, c);
            st.mist.update(isVac ? vacStart : t, {
              mistProgress: clamp(0.18 + rawDt * 0.46, 0, 0.92),
              flashProgress: 0,
              smokeIntensity: 0.22,
            });
            // Crisp theatrical pre-impact vacuum dim during 90ms beat (18.43-18.52s)
            return { dof: { focus: 1.24, aperture: 0.0005, maxblur: 0.004 }, bloom: isVac ? 0.08 : 0.24, exposure: isVac ? 0.48 : 0.96 };
          },
        };
      },
    },

    // =========================================================================
    // SHOT 7 (18.52 - 21.14s): HERO IGNITION HITSTOP → Slow-Mo Licking Fire Eruption!
    // "kabut minyak halusnya langsung menyambar lidah api,"
    // =========================================================================
    {
      ...byId.s07_hero_ignition,
      build({ makeStage }) {
        const st = createKitchenStage(makeStage);
        st.spatula.visible = false;
        st.condiments.group.visible = false;
        const c = cam(40);
        return {
          scene: st.scene,
          camera: c,
          update(lt, t) {
            let simT;
            if (lt < hsDur) simT = 0.28;
            else if (lt < hsDur + slowDur) simT = 0.28 + (lt - hsDur) * 0.26;
            else simT = 0.28 + slowDur * 0.26 + (lt - hsDur - slowDur) * 0.78;

            setWokTossPose(st.wok.group, 1.14, clamp(simT / 1.15, 0, 1));
            st.rice.update(simT, { tossAmp: 1.22, gravity: g, swayZ: -0.02 });
            st.wok.setHeatGlow(0.96);
            st.cart.update(t, 1.38);

            const pos = kf(lt, [
              [0.00, [-0.46, 0.56, 1.32]],
              [1.05, [0.46, 0.90, 1.54]],
              [2.62, [-0.36, 0.88, 1.78]],
            ], easeInOut);
            const look = kf(lt, [
              [0.00, [0.00, 0.36, 0.00]],
              [2.62, [0.00, 0.34, 0.00]],
            ]);
            const hSh = hitShake(lt, 0.036, 6.2, 48);
            place(c, [pos[0] + hSh[0], pos[1] + hSh[1], pos[2]], look, 0.0);

            const flInt = kf(lt, [[0.0, 1.22], [0.22, 1.24], [1.05, 1.04], [1.95, 0.72], [2.62, 0.44]]);
            st.flame.update(lt < hsDur ? hsStart : t * 0.95, flInt, c);
            st.mist.update(t, {
              mistProgress: clamp(0.66 + lt * 0.14, 0, 1),
              flashProgress: clamp(lt * 0.72, 0, 1),
              smokeIntensity: kf(lt, [[0.0, 0.16], [0.55, 0.38], [1.80, 0.56], [2.62, 0.52]]),
            });
            return { dof: { focus: 1.58, aperture: 0.0004, maxblur: 0.004 }, bloom: 0.28, exposure: 0.94 };
          },
        };
      },
    },

    // =========================================================================
    // SHOT 8 (21.14 - 22.90s): Aroma Asap Wok Hei Pull-Out + Badge
    // "melahirkan aroma asap khas wok hei"
    // =========================================================================
    {
      ...byId.s08_wok_hei_smoke,
      build({ makeStage }) {
        const st = createKitchenStage(makeStage);
        st.spatula.visible = false;
        st.condiments.group.visible = false;
        const c = cam(40);
        return {
          scene: st.scene,
          camera: c,
          update(lt, t) {
            const simT = 0.72 + lt * 0.55;
            setWokTossPose(st.wok.group, 0.70, clamp((lt + 0.15) / 1.1, 0, 1));
            st.rice.update(simT, { tossAmp: 0.78, gravity: g, swayZ: 0.03 });
            st.wok.setHeatGlow(0.86);
            st.cart.update(t, 1.16);

            const wOp = smooth(range(lt, 0.85, 1.10));
            hudPayload.mode = wOp > 0.02 ? 'single' : 'none';
            hudPayload.label = 'PIROLISIS MINYAK';
            hudPayload.val = 'WOK HEI';
            hudPayload.sub = '';
            hudPayload.accent = '#FFD147';
            hudPayload.bar = null;
            hudPayload.op = wOp;

            const pos = kf(lt, [
              [0.00, [-0.36, 0.86, 1.76]],
              [1.76, [0.58, 0.96, 1.98]],
            ], easeInOut);
            place(c, pos, [0.00, 0.30, 0.00], 0.0);
            st.flame.update(t, kf(lt, [[0.0, 0.44], [0.88, 0.58], [1.76, 0.34]]), c);
            st.mist.update(t, {
              mistProgress: 0.25,
              flashProgress: 0.75,
              smokeIntensity: kf(lt, [[0.0, 0.52], [0.90, 0.74], [1.76, 0.56]]),
            });
            return { dof: { focus: 1.85, aperture: 0.0004, maxblur: 0.004 }, bloom: 0.24, exposure: 0.95 };
          },
        };
      },
    },

    // =========================================================================
    // SHOT 9 (22.90 - 25.10s): INSERT BREAKDOWN — 4 Clean Mobile-Readable Layers!
    // "dan karamelisasi."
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
              vec3 inner = vec3(0.088, 0.120, 0.185);
              vec3 mid = vec3(0.044, 0.060, 0.095);
              vec3 outer = vec3(0.018, 0.024, 0.040);
              vec3 col = mix(inner, mid, smoothstep(0.0, 0.52, d));
              col = mix(col, outer, smoothstep(0.42, 1.12, d));
              float warm = exp(-length((uv - vec2(-0.22, -0.26)) * vec2(1.4, 2.2)) * 3.0) * 0.18;
              col += vec3(0.95, 0.38, 0.10) * warm;
              gl_FragColor = vec4(col, 1.0);
              #include <colorspace_fragment>
            }
          `,
          vertexShader: `varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }`,
        });
        scene.add(new THREE.Mesh(bgGeo, bgMat));

        const key = new THREE.DirectionalLight(0xffffff, 2.65);
        key.position.set(-4, 10, 9);
        scene.add(key);
        const fill = new THREE.DirectionalLight(0xcbe0f8, 1.75);
        fill.position.set(4, 3, 10);
        scene.add(fill);
        const rim = new THREE.DirectionalLight(0xffcb8c, 2.15);
        rim.position.set(7, 4, -5);
        scene.add(rim);
        scene.add(new THREE.HemisphereLight(0xe4edf8, 0x3b4454, 1.10));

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
              const e = easeInOut(clamp((lt - exBase - (3 - idx) * 0.04) / exDur, 0, 1));
              const lyCfg = bCfg.layers[idx];
              const isFocus = lyCfg.focusRange ? (t >= lyCfg.focusRange[0] && t <= lyCfg.focusRange[1]) : false;
              const focusLift = isFocus ? 0.08 * Math.sin(t * 5.0) * 0.3 + 0.08 : 0.0;
              L.grp.position.y = lerp(L.y0, L.y1, e) + focusLift * e;
              L.grp.scale.setScalar(isFocus ? 1.05 : 1.0);
            });
            stack.root.rotation.y = THREE.MathUtils.degToRad(-26 + 28 * smooth(lt / totalLen));
            stack.root.rotation.x = THREE.MathUtils.degToRad(3.0 + 1.8 * Math.sin(t * 2.1));
            stack.root.position.y = 0.05 * Math.sin(t * 2.4);

            const lookY = lerp(0.62, 0.96, smooth(range(lt, exBase, exBase + totalLen * 0.85)));
            const camZ = lerp(17.2, 16.0, smooth(lt / totalLen));
            place(c, [1.26, 3.55, camZ], [1.26, lookY, 0.0], 0);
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
              const lineProg = smooth(range(lt, revAt, revAt + 0.18));
              const labOp = smooth(range(lt, revAt + 0.05, revAt + 0.22));
              const isFocus = lyCfg.focusRange ? (t >= lyCfg.focusRange[0] && t <= lyCfg.focusRange[1]) : false;
              return { ...lyCfg, ax: sx, ay: sy, lineProg, labOp, isFocus };
            });

            breakdownPayload.active = true;
            breakdownPayload.headerOp = smooth(range(lt, 0.04, 0.20));
            breakdownPayload.items = items;

            return { dof: { focus: 16.8, aperture: 0, maxblur: 0 }, bloom: 0.16, exposure: 1.04 };
          },
        };
      },
    },

    // =========================================================================
    // SHOT 10 (25.10 - 28.2333s): Visual CTA Card + Motion Match-Cut INFINITE LOOP!
    // "Bukan sulap bumbu semata, tapi kekuatan api bikin..." -> Frame 0!
    // =========================================================================
    {
      ...byId.s10_loop_cta,
      build({ makeStage }) {
        const st = createKitchenStage(makeStage);
        st.spatula.visible = false;
        st.condiments.group.visible = false;
        const c = cam(39);
        const dur = byId.s10_loop_cta.end - byId.s10_loop_cta.start;
        return {
          scene: st.scene,
          camera: c,
          update(lt, t) {
            // Subtle Visual CTA Card cleanly fades IN at 25.30s and OUT by 27.95s (>=0.28s before seam -> ZERO flicker!)
            const ctaOp = smooth(range(t, ctaStart, ctaStart + 0.24)) * (1 - smooth(range(t, ctaEnd - 0.26, ctaEnd)));
            hudPayload.mode = ctaOp > 0.02 ? 'loopcta' : 'none';
            hudPayload.op = ctaOp;

            // Phase 1 (25.10 - 27.55s): warm active simmer & gentle glide -> Phase 2 (27.55 - 28.2333s): SURGE TOSS straight into Frame 0!
            const surgeStart = 2.45; // t = 27.55s (duration remaining = 0.6833s -> matches Frame 0 simT=0.24 moving UP!)
            let simT, tossAmp, flInt, heatGlow, cartPow, smoke;
            if (lt < surgeStart) {
              setWokTossPose(st.wok.group, 0.22, clamp(lt / 1.0, 0, 1));
              st.rice.update(0, { tossAmp: 0 });
              flInt = 0.36 + 0.14 * Math.sin(lt * 6.5);
              heatGlow = 0.74;
              cartPow = 1.02;
              smoke = 0.44;
            } else {
              const dtS = lt - surgeStart;
              const u = clamp(dtS / (dur - surgeStart), 0, 1);
              // Reach exact F0_SIM_T = 0.24 right at t = DURATION with continuous upward velocity v != 0!
              simT = lerp(0.0, F0_SIM_T, u);
              tossAmp = lerp(0.65, F0_TOSS_AMP, smooth(u));
              setWokTossPose(st.wok.group, tossAmp * 0.78, clamp(simT / 0.92, 0, 1));
              st.rice.update(simT, { tossAmp, gravity: g, swayZ: 0.03 });
              flInt = lerp(0.46, F0_FLAME, smooth(u));
              heatGlow = lerp(0.74, F0_HEAT, smooth(u));
              cartPow = lerp(1.02, F0_CART, smooth(u));
              smoke = lerp(0.44, F0_SMOKE, smooth(u));
            }
            st.wok.setHeatGlow(heatGlow);
            st.cart.update(t, cartPow);

            // Smooth camera arc terminating AT EXACT Frame 0 coordinates & roll (with continuous velocity!)
            const pos = kf(lt, [
              [0.00, [0.58, 0.92, 1.96]],
              [1.85, [0.02, 0.66, 1.72]],
              [dur,  F0_POS],
            ], easeInOut);
            const look = kf(lt, [
              [0.00, [0.06, 0.26, 0.00]],
              [1.85, [0.05, 0.32, -0.01]],
              [dur,  F0_LOOK],
            ], easeInOut);
            const roll = kf(lt, [[0.0, 0.0], [1.85, -0.02], [dur, F0_ROLL]], easeInOut);
            place(c, pos, look, roll);

            st.flame.update(t * 1.15, flInt, c);
            st.mist.update(t, {
              mistProgress: lt >= surgeStart ? clamp((lt - surgeStart) / (dur - surgeStart) * 0.38, 0, 0.38) : 0,
              flashProgress: lt >= surgeStart ? clamp((lt - surgeStart) / (dur - surgeStart) * 0.16, 0, 0.16) : 0,
              smokeIntensity: smoke,
            });
            return { dof: { focus: lerp(1.92, 1.58, smooth(lt / dur)), aperture: 0.0004, maxblur: 0.004 }, bloom: 0.25, exposure: 0.94 };
          },
        };
      },
    },
  ];

  return { defs, breakdownPayload, hudPayload };
}
