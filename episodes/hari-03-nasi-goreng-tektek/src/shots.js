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
import { cam, place, shake, hitShake, kf, clamp, lerp, smooth, easeOut, easeInOut, range } from './anim.js';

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

// Balanced cinematic warm-vs-cool studio lighting so seasoned carbon steel reads crisply (NO black crush, NO chrome blow-out!)
function createKitchenStage(makeStage, { skyOpts, keyPos = [-2.2, 4.4, 3.6], keyColor = 0xffe4c4, keyInt = 2.15, rimColor = 0x7cb8ff, rimInt = 1.65, fillColor = 0x8ea8c8, fillInt = 0.85 } = {}) {
  const scene = makeStage({ skyOpts, sunDir: keyPos, sun: keyInt, sunColor: keyColor });
  addFloorGrid(scene, -0.98);
  const rim = new THREE.DirectionalLight(rimColor, rimInt);
  rim.position.set(3.2, 2.8, -2.4);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(fillColor, fillInt);
  fill.position.set(-2.6, 1.6, 3.8);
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

  // Shared UI overlay states updated cleanly every frame (rendered as razor-sharp DOM inside safe-area!)
  const breakdownPayload = { active: false, headerOp: 0, items: [] };
  const hudPayload = { mode: 'none', label: '', val: '', bar: null, accent: '#FFD147', op: 1, apiOp: 0, bumbuOp: 0 };

  const defs = [
    // =========================================================================
    // SHOT 1 (0.00 - 2.35s): Hook In Medias Res — Diagonal Hero Tracking Follow-Cam
    // Rice wave soaring in front of organic amber-orange flames (ZERO white-out!)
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
            const simT = 0.24 + lt * 0.44 + 0.14 * lt * lt;
            const tossAmp = 1.12;
            setWokTossPose(st.wok.group, tossAmp * 0.78, clamp(simT / 0.92, 0, 1));
            st.wok.setHeatGlow(0.75);
            st.cart.update(t, 1.05);
            st.rice.update(simT, { tossAmp, gravity: g, swayZ: 0.03 });

            const flInt = kf(lt, [[0.0, 0.95], [0.35, 1.08], [1.15, 0.85], [1.85, 0.56], [2.35, 0.36]]);
            st.flame.update(t * 1.15, flInt);
            st.mist.update(t, {
              mistProgress: clamp(0.40 + lt * 0.26, 0, 1),
              flashProgress: clamp(0.18 + lt * 0.40, 0, 1),
              smokeIntensity: kf(lt, [[0, 0.45], [0.9, 0.72], [2.35, 0.55]]),
            });

            // Dynamic diagonal hero tracking: starts tight low-left glancing across flame rim, tracks up right!
            const basePos = kf(lt, [
              [0.00, [-0.54, 0.44, 1.56]],
              [0.95, [0.18, 0.78, 1.48]],
              [2.35, [0.42, 0.94, 1.58]],
            ]);
            const look = kf(lt, [
              [0.00, [0.04, 0.36, -0.02]],
              [0.95, [0.00, 0.40, 0.00]],
              [2.35, [0.00, 0.18, 0.00]],
            ]);
            const sh = shake(t, 1.2, 1.2);
            const hSh = hitShake(lt, 0.018, 4.5, 42);
            place(c, [basePos[0] + sh[0] + hSh[0], basePos[1] + sh[1] + hSh[1], basePos[2]], look, kf(lt, [[0, -0.05], [2.35, 0.02]]));
            return { dof: { focus: 1.58, aperture: 0.0005, maxblur: 0.004 }, bloom: 0.34, exposure: 0.94 };
          },
        };
      },
    },

    // =========================================================================
    // SHOT 2 (2.35 - 4.20s): TRUE Wider OTS/3-4 Gerobak Establishing + Clean Spatula Stir
    // Reveals cart wood posts, hanging warm lamp, stainless deck, condiments!
    // =========================================================================
    {
      ...byId.s02_ots_gerobak,
      build({ makeStage }) {
        const st = createKitchenStage(makeStage);
        const c = cam(42);
        return {
          scene: st.scene,
          camera: c,
          update(lt, t) {
            const tossT = lt - 0.50;
            const tossAmp = tossT > 0 ? 0.65 : 0.0;
            setWokTossPose(st.wok.group, tossAmp * 0.58, clamp(tossT / 0.85, 0, 1));
            st.rice.update(tossT, { tossAmp, gravity: g });

            // Spatula cleanly scoops ABOVE the wok rim lip (y >= 0.24, zero front-wall clipping!)
            const spDip = Math.sin(clamp((lt - 0.15) / 0.95, 0, 1) * Math.PI);
            st.spatula.position.set(0.18 + spDip * 0.08, 0.28 + (1 - spDip) * 0.08, 0.16);
            st.spatula.rotation.set(0.55 - spDip * 0.20, -0.45, -0.18);

            st.wok.setHeatGlow(0.58);
            st.cart.update(t, 0.95);
            st.flame.update(t, kf(lt, [[0, 0.24], [0.55, 0.28], [0.76, 0.58], [1.28, 0.24], [1.85, 0.20]]));
            st.mist.update(t, { mistProgress: 0, flashProgress: 0, smokeIntensity: 0.44 });

            // Wider high 3/4 establishing pullback framing the full Gerobak Tek-Tek stall!
            const pos = kf(lt, [
              [0.0, [1.24, 1.02, 2.38]],
              [1.85, [0.96, 0.88, 2.15]],
            ]);
            const look = kf(lt, [
              [0.0, [0.02, 0.22, -0.14]],
              [1.85, [0.00, 0.18, -0.06]],
            ]);
            place(c, pos, look, 0.01);
            return { dof: { focus: 2.5, aperture: 0.0004, maxblur: 0.004 }, bloom: 0.28, exposure: 0.96 };
          },
        };
      },
    },

    // =========================================================================
    // SHOT 3 (4.20 - 6.80s): Macro Bumbu & Kecap Rack Focus ("BUKAN BUMBU RAHASIA")
    // Centered cleanly on Kecap + Purple Teardrop Shallots + Garlic + Red Chilies!
    // =========================================================================
    {
      ...byId.s03_not_seasoning,
      build({ makeStage }) {
        const st = createKitchenStage(makeStage);
        st.spatula.visible = false;
        // Stage condiments compactly together so bottle + bowl + red chilies all fit cleanly inside 9:16 safe area!
        st.condiments.bottle.position.set(0.66, -0.215, -0.10);
        st.condiments.bowl.position.set(0.84, -0.215, 0.06);
        st.wok.group.position.set(-0.26, 0, 0); // clears right-hand macro cleanly of cropped ear handle!
        const c = cam(40);
        return {
          scene: st.scene,
          camera: c,
          update(lt, t) {
            st.wok.setHeatGlow(0.72);
            st.cart.update(t, 1.05);
            st.rice.update(0, { tossAmp: 0 });
            st.flame.update(t, 0.22 + 0.08 * Math.sin(t * 7));
            st.mist.update(t, { mistProgress: 0, flashProgress: 0, smokeIntensity: 0.20 });

            // Crisp DOM "BUKAN BUMBU RAHASIA" badge strictly inside safe area
            const bOp = smooth(range(lt, 0.35, 0.62)) * (1 - smooth(range(lt, 1.98, 2.30)));
            hudPayload.mode = bOp > 0.02 ? 'single' : 'none';
            hudPayload.label = 'RESEP SAMA PERSIS';
            hudPayload.val = 'BUKAN BUMBU';
            hudPayload.accent = '#FF4B4B';
            hudPayload.bar = null;
            hudPayload.op = bOp;

            // Starts tight on condiments (right side) then smoothly glides left to glowing flame beneath wok!
            const pos = kf(lt, [
              [0.0, [0.92, 0.24, 1.24]],
              [1.45, [0.82, 0.22, 1.18]],
              [2.60, [0.30, 0.14, 1.26]],
            ], easeInOut);
            const look = kf(lt, [
              [0.0, [0.76, -0.04, 0.00]],
              [1.45, [0.74, -0.03, 0.02]],
              [2.60, [-0.14, -0.04, 0.00]],
            ], easeInOut);
            place(c, pos, look, 0.0);
            return { dof: { focus: lerp(1.22, 1.38, range(lt, 1.4, 2.5)), aperture: 0.001, maxblur: 0.006 }, bloom: 0.26, exposure: 0.98 };
          },
        };
      },
    },

    // =========================================================================
    // SHOT 4 (6.80 - 10.20s): Low-Angle Jet Burner Cutaway (OPEN Spider Grate!)
    // Clearly shows roaring blue-white jet burner cones hitting wok belly + DOM >300°C gauge!
    // =========================================================================
    {
      ...byId.s04_jet_300c,
      build({ makeStage }) {
        const st = createKitchenStage(makeStage, { keyPos: [-2.0, 2.4, 3.8], keyInt: 1.95, rimInt: 1.75 });
        st.spatula.visible = false;
        const c = cam(40);
        return {
          scene: st.scene,
          camera: c,
          update(lt, t) {
            const ramp = smooth(range(lt, 0.55, 2.15));
            const temp = Math.round(lerp(152, 318, ramp));
            const isPeak = temp >= 300;
            hudPayload.mode = lt > 0.22 ? 'single' : 'none';
            hudPayload.label = isPeak ? 'KOMPOR JET TEK-TEK' : 'SUHU WAJAN NAIK';
            hudPayload.val = isPeak ? `>300°C (${temp}°)` : `${temp}°C`;
            hudPayload.accent = isPeak ? '#FF4B4B' : '#FFD147';
            hudPayload.bar = clamp(temp / 340, 0.1, 1);
            hudPayload.op = smooth(range(lt, 0.22, 0.48));

            st.wok.setHeatGlow(0.35 + 0.65 * ramp);
            st.cart.update(t, 1.0 + 0.55 * ramp);
            st.rice.update(0, { tossAmp: 0 });
            st.flame.update(t, 0.18 + 0.28 * ramp);
            st.mist.update(t, { mistProgress: 0, flashProgress: 0, smokeIntensity: 0.28 * ramp });

            // Clean low 3/4 view peering directly through the OPEN wrought-iron spider grate into blue jet cones!
            const pos = kf(lt, [
              [0.0, [0.96, -0.02, 1.48]],
              [1.8, [0.74, -0.08, 1.32]],
              [3.4, [0.54, 0.04, 1.36]],
            ]);
            const look = kf(lt, [
              [0.0, [0.00, -0.06, 0.00]],
              [3.4, [0.02, -0.02, 0.00]],
            ]);
            const hSh = hitShake(lt - 2.10, 0.015, 7, 44);
            place(c, [pos[0] + hSh[0], pos[1] + hSh[1], pos[2]], look, -0.03);
            return { dof: { focus: 1.42, aperture: 0.0004, maxblur: 0.004 }, bloom: 0.34, exposure: 0.96 };
          },
        };
      },
    },

    // =========================================================================
    // SHOT 5 (10.20 - 13.40s): Contrast Home Stove — High 45° Angle, Soggy Rice & Steam!
    // =========================================================================
    {
      ...byId.s05_home_stove,
      build({ makeStage }) {
        const scene = makeStage({
          skyOpts: { top: 0x5c7088, mid: 0x869db4, horizon: 0xbfd0e0, floor: 0x7b8d9f, warmGlow: 0.0 },
          sunDir: [-2.0, 5.2, 3.4],
          sun: 2.15,
          sunColor: 0xf4f8fc,
        });
        addFloorGrid(scene, -0.98);
        const fill = new THREE.DirectionalLight(0xd2e2f2, 1.15);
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
            rice.update(0, { tossAmp: 0, wetBubbleTime: t });

            hudPayload.mode = lt > 0.25 ? 'single' : 'none';
            hudPayload.label = 'KOMPOR RUMAH';
            hudPayload.val = `${Math.round(118 + Math.sin(t * 2) * 3)}°C`;
            hudPayload.accent = '#38E8FF';
            hudPayload.bar = 0.34;
            hudPayload.op = smooth(range(lt, 0.25, 0.55));

            // High 45° kitchen overview looking right into soggy damp pale rice + cream countertop + weak burner + steam!
            const pos = kf(lt, [
              [0.0, [0.36, 1.18, 1.18]],
              [3.2, [0.16, 1.02, 1.04]],
            ]);
            const look = [0.0, 0.02, 0.0];
            place(c, pos, look, 0.0);
            return { dof: { focus: 1.55, aperture: 0.0005, maxblur: 0.004 }, bloom: 0.14, exposure: 0.96 };
          },
        };
      },
    },

    // =========================================================================
    // SHOT 6 (13.40 - 15.30s): TRUE 90° Side-Profile Parabolic Wok Flip!
    // =========================================================================
    {
      ...byId.s06_side_toss,
      build({ makeStage }) {
        const st = createKitchenStage(makeStage);
        st.spatula.visible = false;
        const c = cam(38);
        return {
          scene: st.scene,
          camera: c,
          update(lt, t) {
            const simT = Math.max(0, lt - 0.14) * 0.68;
            setWokTossPose(st.wok.group, 1.18, clamp((lt - 0.10) / 0.85, 0, 1));
            st.rice.update(simT, { tossAmp: 1.18, gravity: g });
            st.wok.setHeatGlow(0.84);
            st.cart.update(t, 1.25);

            st.flame.update(t, kf(lt, [[0.0, 0.24], [0.55, 0.72], [1.15, 0.48], [1.90, 0.62]]));
            st.mist.update(t, {
              mistProgress: clamp((lt - 0.40) * 0.62, 0, 0.85),
              flashProgress: 0,
              smokeIntensity: 0.34,
            });

            // TRUE 90° SIDE PROFILE (right along +X) showcasing full parabolic wave arc out the wok lip & handle action!
            const pos = kf(lt, [
              [0.0, [1.88, 0.48, 0.16]],
              [1.9, [1.66, 0.60, 0.08]],
            ]);
            const look = kf(lt, [
              [0.0, [0.00, 0.24, 0.00]],
              [1.9, [0.00, 0.38, 0.00]],
            ]);
            place(c, pos, look, 0.0);
            return { dof: { focus: 1.75, aperture: 0.0004, maxblur: 0.004 }, bloom: 0.30, exposure: 0.96 };
          },
        };
      },
    },

    // =========================================================================
    // SHOT 7 (15.30 - 17.30s): Moody Dark Backlit ECU — Jewel-Like Oil Mist Droplets!
    // ZERO white-out: flame tucked LOW at far back edge, crisp golden droplets shine!
    // =========================================================================
    {
      ...byId.s07_ecu_oil_mist,
      build({ makeStage }) {
        const st = createKitchenStage(makeStage, {
          skyOpts: { top: 0x0b101b, mid: 0x151f33, horizon: 0x26354d, floor: 0x0e1420, warmGlow: 0.16 },
          keyPos: [-1.8, 2.8, -1.6], // warm backlight makes translucent oil droplets GLOW around rim!
          keyColor: 0xffd088,
          keyInt: 2.8,
          rimColor: 0x8cc8ff,
          rimInt: 1.9,
          fillInt: 0.65,
        });
        st.spatula.visible = false;
        const c = cam(34);
        return {
          scene: st.scene,
          camera: c,
          update(lt, t) {
            const isVac = t >= 17.21;
            const rawDt = Math.min(lt, 1.91);
            const simT = 0.30 + rawDt * 0.12;
            setWokTossPose(st.wok.group, 0.85, 0.42);
            st.rice.update(simT, { tossAmp: 1.05, gravity: g });
            st.wok.setHeatGlow(0.88);
            st.cart.update(isVac ? 17.21 : t, 1.15);

            // Keep flame tucked LOW and modest (0.28..0.42) so glistening golden oil mist droplets stand out sharply!
            st.flame.group.position.set(-0.14, -0.10, -0.26);
            st.flame.update(isVac ? 17.21 * 0.5 : t * 0.5, kf(lt, [[0.0, 0.24], [1.4, 0.38], [2.0, 0.44]]));
            st.mist.update(isVac ? 17.21 : t, {
              mistProgress: clamp(0.32 + rawDt * 0.28, 0, 0.85),
              flashProgress: 0, // NO flash white-out before hitstop!
              smokeIntensity: 0.22,
            });

            // Tight ECU horizontally just above wok rim framing golden suspended droplets!
            const pos = kf(lt, [
              [0.0, [0.58, 0.50, 1.08]],
              [1.91, [0.36, 0.48, 0.94]],
              [2.00, [0.36, 0.48, 0.94]],
            ]);
            const look = [0.0, 0.40, -0.02];
            place(c, pos, look, 0.02);
            // Noticeable theatrical dimmer exposure during 90ms vacuum beat!
            return { dof: { focus: 0.98, aperture: 0.0008, maxblur: 0.005 }, bloom: 0.24, exposure: isVac ? 0.72 : 0.98 };
          },
        };
      },
    },

    // =========================================================================
    // SHOT 8 (17.30 - 20.70s): HERO IMPACT — Hitstop → Elevated Halo Orbit → Smoke Pullback!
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
            if (lt < 0.09) simT = 0.24;
            else if (lt < 1.75) simT = 0.24 + (lt - 0.09) * 0.24;
            else simT = 0.24 + 1.66 * 0.24 + (lt - 1.75) * 0.82;

            setWokTossPose(st.wok.group, 1.12, clamp(simT / 1.15, 0, 1));
            st.rice.update(simT, { tossAmp: 1.20, gravity: g, swayZ: -0.02 });
            st.wok.setHeatGlow(0.95);
            st.cart.update(t, 1.32);

            const flInt = kf(lt, [[0.0, 1.20], [0.18, 1.18], [0.85, 0.92], [1.9, 0.46], [3.4, 0.24]]);
            st.flame.update(lt < 0.09 ? 17.30 : t * 0.85, flInt);
            st.mist.update(t, {
              mistProgress: clamp(0.65 + lt * 0.16, 0, 1),
              flashProgress: clamp(lt * 0.65, 0, 1),
              smokeIntensity: kf(lt, [[0.0, 0.25], [0.6, 0.85], [1.9, 1.18], [3.4, 0.95]]),
            });

            // Crisp DOM WOK HEI badge reveals cleanly when aromatic smoke curls upward!
            const wOp = smooth(range(lt, 1.88, 2.22));
            hudPayload.mode = wOp > 0.02 ? 'single' : 'none';
            hudPayload.label = 'PIROLISIS MINYAK';
            hudPayload.val = 'WOK HEI';
            hudPayload.accent = '#FFD147';
            hudPayload.bar = null;
            hudPayload.op = wOp;

            // Distinct elevated 3/4 pullback orbit (macro hitstop -> circular flame halo -> smoke plume pullback!)
            const pos = kf(lt, [
              [0.00, [-0.42, 0.56, 1.28]], // tight macro ignition hitstop
              [0.95, [0.56, 1.02, 1.56]],  // elevated halo view
              [3.40, [-0.52, 0.92, 1.98]], // medium pullback revealing lush rising smoke + stall!
            ], easeInOut);
            const look = kf(lt, [
              [0.00, [0.00, 0.36, 0.00]],
              [3.40, [0.00, 0.34, 0.00]],
            ]);
            const hSh = hitShake(lt, 0.036, 6.5, 48);
            place(c, [pos[0] + hSh[0], pos[1] + hSh[1], pos[2]], look, 0.0);
            return { dof: { focus: 1.65, aperture: 0.0004, maxblur: 0.004 }, bloom: 0.34, exposure: 0.95 };
          },
        };
      },
    },

    // =========================================================================
    // SHOT 9 (20.70 - 24.55s): INSERT BREAKDOWN — Uncropped Left Stack + Clean Gutter Leaders!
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
              float d = length((uv - vec2(-0.20, 0.05)) * vec2(0.85, 1.05));
              vec3 inner = vec3(0.18, 0.21, 0.27);
              vec3 mid = vec3(0.10, 0.12, 0.16);
              vec3 outer = vec3(0.05, 0.06, 0.085);
              vec3 col = mix(inner, mid, smoothstep(0.0, 0.55, d));
              col = mix(col, outer, smoothstep(0.45, 1.15, d));
              gl_FragColor = vec4(col, 1.0);
              #include <colorspace_fragment>
            }
          `,
          vertexShader: `varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }`,
        });
        scene.add(new THREE.Mesh(bgGeo, bgMat));

        const key = new THREE.DirectionalLight(0xffffff, 2.5);
        key.position.set(-4, 10, 9);
        scene.add(key);
        const fill = new THREE.DirectionalLight(0xcbe0f8, 1.6);
        fill.position.set(4, 3, 10);
        scene.add(fill);
        const rim = new THREE.DirectionalLight(0xffcf9e, 1.4);
        rim.position.set(7, 4, -5);
        scene.add(rim);
        scene.add(new THREE.HemisphereLight(0xe4edf8, 0x3b4454, 1.0));

        const stack = makeBreakdownStack();
        scene.add(stack.root);
        const c = cam(29);
        const bCfg = cfg.breakdown;
        const projVec = new THREE.Vector3();

        return {
          scene,
          camera: c,
          update(lt, t) {
            const exBase = bCfg.explodeStart - byId.s09_breakdown_heat.start;
            const lbBase = bCfg.labelStart - byId.s09_breakdown_heat.start;
            const exDur = bCfg.explodeDuration;
            const totalLen = byId.s09_breakdown_heat.end - byId.s09_breakdown_heat.start;

            stack.layers.forEach((L, idx) => {
              const e = easeInOut(clamp((lt - exBase - idx * 0.06) / exDur, 0, 1));
              L.grp.position.y = lerp(L.y0, L.y1, e);
            });
            stack.root.rotation.y = THREE.MathUtils.degToRad(-22 + 12 * smooth(lt / totalLen));
            stack.root.rotation.x = THREE.MathUtils.degToRad(3.0 + 1.0 * Math.sin(t * 1.4));
            stack.root.position.y = 0.03 * Math.sin(t * 1.8);

            // Calculated distance d=16.8m, lookX=+1.13 -> ALL 5 discs cleanly sit inside x=92..490 px (0% left crop!)
            const lookY = lerp(0.55, 0.90, smooth(range(lt, exBase, exBase + exDur + 0.25)));
            place(c, [1.13, 3.60, 16.8], [1.13, lookY, 0.0], 0);
            c.updateMatrixWorld();
            stack.root.updateMatrixWorld(true);

            const items = stack.layers.map((L, idx) => {
              projVec.set(L.anchor[0], L.anchor[1], L.anchor[2]);
              L.grp.localToWorld(projVec);
              projVec.project(c);
              const sx = (projVec.x + 1) * 0.5 * 1080;
              const sy = (1 - projVec.y) * 0.5 * 1920;
              const lineProg = smooth(range(lt, lbBase + idx * bCfg.labelStep, lbBase + idx * bCfg.labelStep + 0.25));
              const labOp = smooth(range(lt, lbBase + idx * bCfg.labelStep + 0.12, lbBase + idx * bCfg.labelStep + 0.34));
              return {
                ...bCfg.layers[idx],
                ax: sx,
                ay: sy,
                lineProg,
                labOp,
              };
            });

            breakdownPayload.active = true;
            breakdownPayload.headerOp = smooth(range(lt, 0.06, 0.28));
            breakdownPayload.items = items;

            return { dof: { focus: 16.8, aperture: 0, maxblur: 0 }, bloom: 0.16, exposure: 1.04 };
          },
        };
      },
    },

    // =========================================================================
    // SHOT 10 (24.55 - 28.00s): Balanced Hero Debate CTA — Side-by-Side Safe Cards!
    // =========================================================================
    {
      ...byId.s10_cta_debate,
      build({ makeStage }) {
        const st = createKitchenStage(makeStage);
        st.spatula.visible = false;
        const c = cam(40);
        return {
          scene: st.scene,
          camera: c,
          update(lt, t) {
            st.rice.update(0, { tossAmp: 0 });
            st.wok.setHeatGlow(0.76);
            st.cart.update(t, 1.08);
            st.flame.update(t, 0.44 + 0.10 * Math.sin(t * 8));
            st.mist.update(t, { mistProgress: 0, flashProgress: 0, smokeIntensity: 0.65 });

            // Crisp side-by-side DOM debate pills strictly inside L=78..894, T=300..470!
            hudPayload.mode = 'cta';
            hudPayload.apiOp = smooth(range(lt, 0.85, 1.25));
            hudPayload.bumbuOp = smooth(range(lt, 1.55, 1.95));

            // Elevated balanced hero orbit framing full glossy golden nasi goreng + gerobak stall below cards!
            const pos = kf(lt, [
              [0.0, [0.46, 0.94, 1.96]],
              [3.45, [-0.36, 0.88, 1.88]],
            ]);
            const look = [0.0, 0.26, 0.0];
            place(c, pos, look, 0.0);
            return { dof: { focus: 2.05, aperture: 0.0004, maxblur: 0.004 }, bloom: 0.28, exposure: 0.96 };
          },
        };
      },
    },
  ];

  return { defs, breakdownPayload, hudPayload };
}
