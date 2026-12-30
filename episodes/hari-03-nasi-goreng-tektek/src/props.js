import * as THREE from 'three';
import {
  wokTextures,
  stainlessTextures,
  woodTextures,
  tileTextures,
  kecapLabelTexture,
  smokeTexture,
  glowTexture,
  maillardDiscTexture,
  caramelDiscTexture,
  burnerDiscTexture,
} from './textures.js';
import { makeFlameMaterial, makeJetFlameMaterial, makeWokHeatMaterial } from './shaders.js';
import { clamp, lerp, rng, smooth } from './anim.js';

export const WOK_R = 0.44;
export const WOK_DEPTH = 0.175;
export const wokBowlY = (r) => WOK_DEPTH * Math.pow(clamp(r / WOK_R, 0, 1), 1.85);

// Soft round ember dot texture (replaces ugly square PointsMaterial confetti!)
function emberDotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30);
  gr.addColorStop(0.0, 'rgba(255,235,165,1)');
  gr.addColorStop(0.32, 'rgba(255,148,38,0.85)');
  gr.addColorStop(0.7, 'rgba(255,78,14,0.28)');
  gr.addColorStop(1.0, 'rgba(255,40,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------------------------------------------------------------------------
// 1. Seasoned Carbon-Steel Wok — FIXED CCW outward winding (ZERO backface bugs!)
// ---------------------------------------------------------------------------
export function makeWok({ wetLook = false } = {}) {
  const g = new THREE.Group();
  const wt = wokTextures(wetLook ? 71 : 42);

  const pts = [];
  const segs = 28;
  const th = 0.016; // sturdy visible thickness so zero clipping can ever leak!

  // OUTER bottom -> OUTER rim -> rolled lip -> INNER rim -> INNER bottom (true CCW normal winding!)
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const r = u * WOK_R;
    pts.push(new THREE.Vector2(Math.max(0.002, r + (u > 0.05 ? th * 0.5 : 0)), wokBowlY(r) - th));
  }
  pts.push(new THREE.Vector2(WOK_R + 0.014, WOK_DEPTH - 0.008));
  pts.push(new THREE.Vector2(WOK_R + 0.022, WOK_DEPTH + 0.002));
  pts.push(new THREE.Vector2(WOK_R + 0.012, WOK_DEPTH + 0.010));
  for (let i = segs; i >= 0; i--) {
    const u = i / segs;
    const r = u * WOK_R;
    pts.push(new THREE.Vector2(Math.max(0.002, r), wokBowlY(r)));
  }

  const wokGeo = new THREE.LatheGeometry(pts, 72);
  wokGeo.computeVertexNormals();

  // Seasoned warm gunmetal-slate carbon steel — catches crisp warm rim speculars & NEVER crushes pitch black!
  const wokMat = new THREE.MeshStandardMaterial({
    color: wetLook ? 0x7b889a : 0x8490a3,
    map: wt.color,
    roughnessMap: wt.rough,
    bumpMap: wt.bump,
    bumpScale: 0.0055,
    metalness: wetLook ? 0.56 : 0.74,
    roughness: wetLook ? 0.44 : 0.32,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0.0,
  });
  const bowl = new THREE.Mesh(wokGeo, wokMat);
  bowl.castShadow = true;
  bowl.receiveShadow = true;
  g.add(bowl);

  // Smooth radially-feathered underside hot amber-orange radiant glow (wider feather -> ZERO dark cutoff band!)
  const heatPts = Array.from({ length: 18 }, (_, i) => {
    const u = i / 17;
    const r = u * WOK_R * 0.86;
    return new THREE.Vector2(Math.max(0.002, r + (u > 0.05 ? th * 0.52 : 0)), wokBowlY(r) - th - 0.0025);
  });
  const heatGeo = new THREE.LatheGeometry(heatPts, 56);
  const heatMat = makeWokHeatMaterial();
  const heatGlow = new THREE.Mesh(heatGeo, heatMat);
  g.add(heatGlow);

  // Subtle oiled sheen (or watery pooled moisture in home stove shot) sized STRICTLY INSIDE wok inner contour (ZERO flat decal look!)
  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(wetLook ? 0.172 : 0.095, 48),
    new THREE.MeshPhysicalMaterial({
      color: wetLook ? 0xaec4d8 : 0x5c4224,
      roughness: wetLook ? 0.12 : 0.34,
      metalness: wetLook ? 0.10 : 0.18,
      clearcoat: wetLook ? 0.85 : 0.45,
      clearcoatRoughness: wetLook ? 0.10 : 0.24,
      transparent: true,
      opacity: wetLook ? 0.44 : 0.12,
      depthWrite: false,
    })
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = wetLook ? 0.036 : 0.015;
  g.add(pool);

  // Riveted steel handle bracket + brass ferrule + warm beechwood handle (along -X)
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b2, metalness: 0.85, roughness: 0.36 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc99640, metalness: 0.88, roughness: 0.30 });
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTextures(9), roughness: 0.58, metalness: 0.02 });

  const handleGrp = new THREE.Group();
  handleGrp.position.set(-WOK_R + 0.004, WOK_DEPTH - 0.012, 0);
  handleGrp.rotation.z = -0.34;

  const flange = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.012, 0.095), steelMat);
  flange.position.set(-0.01, -0.006, 0);
  flange.rotation.z = -0.62;
  flange.castShadow = true;
  handleGrp.add(flange);
  for (const rz of [-0.026, 0.026]) {
    const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.008, 12, 8), steelMat);
    rivet.position.set(0.015, -0.018, rz);
    handleGrp.add(rivet);
  }
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.021, 0.095, 20), steelMat);
  neck.rotation.z = Math.PI / 2;
  neck.position.set(-0.068, 0.012, 0);
  handleGrp.add(neck);
  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.021, 0.036, 24), brassMat);
  ferrule.rotation.z = Math.PI / 2;
  ferrule.position.set(-0.125, 0.012, 0);
  handleGrp.add(ferrule);
  const woodGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.275, 28), woodMat);
  woodGrip.rotation.z = Math.PI / 2;
  woodGrip.position.set(-0.278, 0.012, 0);
  woodGrip.castShadow = true;
  handleGrp.add(woodGrip);
  const buttCap = new THREE.Mesh(new THREE.SphereGeometry(0.028, 20, 12), woodMat);
  buttCap.scale.set(0.42, 1, 1);
  buttCap.position.set(-0.415, 0.012, 0);
  handleGrp.add(buttCap);
  g.add(handleGrp);

  // Opposite helper ear-loop handle (+X)
  const ear = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.008, 12, 24, Math.PI), steelMat);
  ear.position.set(WOK_R + 0.018, WOK_DEPTH - 0.012, 0);
  ear.rotation.z = -Math.PI / 2;
  ear.rotation.y = Math.PI / 2;
  ear.castShadow = true;
  g.add(ear);

  return {
    group: g,
    bowl,
    wokMat,
    heatMat,
    pool,
    setHeatGlow(level) {
      const k = clamp(level, 0, 1);
      heatMat.uniforms.uLevel.value = k;
      wokMat.emissive.setRGB(0.28 * k, 0.10 * k, 0.02 * k);
      wokMat.emissiveIntensity = 0.24 * k;
    },
  };
}

// ---------------------------------------------------------------------------
// 2. Grounded Gerobak Tek-Tek Stainless Range with OPEN Spider Grate & Visible Jet Flame!
// ---------------------------------------------------------------------------
export function makeJetCart() {
  const g = new THREE.Group();
  const ss = stainlessTextures(17);
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x8d97a6,
    map: ss.color,
    roughnessMap: ss.rough,
    metalness: 0.14,
    roughness: 0.90,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x3b434f,
    metalness: 0.68,
    roughness: 0.50,
  });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc8953e, metalness: 0.85, roughness: 0.34 });
  const woodCartMat = new THREE.MeshStandardMaterial({ map: woodTextures(15), roughness: 0.65 });

  // Main stainless cooking deck (lowered slightly so roaring blue jet flame is 100% VISIBLE!)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.09, 1.48), deckMat);
  deck.position.set(0, -0.26, -0.06);
  deck.castShadow = true;
  deck.receiveShadow = true;
  g.add(deck);

  // Wooden gerobak front frame & side pillar (instant Indonesian street-cart silhouette!)
  const apron = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.72, 1.40), new THREE.MeshStandardMaterial({
    color: 0x2c3747,
    roughness: 0.52,
    metalness: 0.38,
  }));
  apron.position.set(0, -0.66, -0.06);
  apron.receiveShadow = true;
  g.add(apron);

  for (const sx of [-1.20, 1.20]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.085, 1.75, 0.085), woodCartMat);
    post.position.set(sx, 0.62, -0.78);
    g.add(post);
  }
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.08, 0.09), woodCartMat);
  topRail.position.set(0, 1.48, -0.78);
  g.add(topRail);

  // Warm hanging vendor stall lamp softly illuminating back edge (NO bare blinding sphere!)
  const lampShade = new THREE.Mesh(
    new THREE.ConeGeometry(0.14, 0.11, 20, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x3f4754, roughness: 0.5, side: THREE.DoubleSide })
  );
  lampShade.position.set(-0.55, 1.18, -0.58);
  g.add(lampShade);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.036, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xffd28a })
  );
  bulb.position.set(-0.55, 1.14, -0.58);
  g.add(bulb);
  const stallLight = new THREE.PointLight(0xffb45c, 1.25, 3.8, 2);
  stallLight.position.set(-0.55, 1.06, -0.52);
  g.add(stallLight);

  // Gas valve knob on front apron
  const knobStem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.045, 20), brassMat);
  knobStem.rotation.x = Math.PI / 2;
  knobStem.position.set(-0.46, -0.39, 0.66);
  g.add(knobStem);
  const knobBar = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.022, 0.022), new THREE.MeshStandardMaterial({ color: 0xc93524, roughness: 0.4 }));
  knobBar.position.set(-0.46, -0.39, 0.688);
  g.add(knobBar);

  // OPEN cast-iron wok spider grate ring (so camera clearly SEES blue jet flames roaring onto wok bottom!)
  const topRing = new THREE.Mesh(new THREE.TorusGeometry(0.325, 0.017, 12, 56), ironMat);
  topRing.rotation.x = Math.PI / 2;
  topRing.position.set(0, -0.025, 0);
  topRing.castShadow = true;
  g.add(topRing);

  const botRing = new THREE.Mesh(new THREE.TorusGeometry(0.375, 0.020, 12, 56), ironMat);
  botRing.rotation.x = Math.PI / 2;
  botRing.position.set(0, -0.205, 0);
  g.add(botRing);

  for (let i = 0; i < 6; i++) {
    // Offset +30 deg so Shot 4 low-angle jet burner view peers cleanly between legs (ZERO center obstruction!)
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.19, 0.032), ironMat);
    leg.position.set(Math.cos(a) * 0.35, -0.115, Math.sin(a) * 0.35);
    leg.rotation.y = -a;
    leg.rotation.z = 0.25;
    leg.castShadow = true;
    g.add(leg);
  }

  // Multi-nozzle brass jet burner head inside open grate
  const jetBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.032, 32), ironMat);
  jetBase.position.set(0, -0.20, 0);
  g.add(jetBase);
  const jetHead = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.155, 0.048, 32), brassMat);
  jetHead.position.set(0, -0.172, 0);
  g.add(jetHead);

  // Fierce cobalt-blue / cyan-white jet flame ring (12 visible roaring needles blasting curved wok belly!)
  const jetFlames = [];
  const jetFlameGroup = new THREE.Group();
  jetFlameGroup.position.set(0, -0.16, 0);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const mat = makeJetFlameMaterial(i * 1.17, false);
    const geo = new THREE.PlaneGeometry(0.092, 0.195, 1, 6);
    geo.translate(0, 0.097, 0);
    const m1 = new THREE.Mesh(geo, mat);
    m1.position.set(Math.cos(a) * 0.112, 0, Math.sin(a) * 0.112);
    m1.rotation.y = -a + Math.PI / 2;
    m1.rotation.x = -0.34;
    const m2 = m1.clone();
    m2.rotation.y = -a;
    jetFlameGroup.add(m1, m2);
    jetFlames.push(mat);
  }
  const cMat = makeJetFlameMaterial(9.5, false);
  const cGeo = new THREE.PlaneGeometry(0.16, 0.19, 1, 5);
  cGeo.translate(0, 0.095, 0);
  for (let k = 0; k < 3; k++) {
    const cm = new THREE.Mesh(cGeo, cMat);
    cm.rotation.y = (k / 3) * Math.PI;
    jetFlameGroup.add(cm);
  }
  jetFlames.push(cMat);
  g.add(jetFlameGroup);

  // Subtle matte ceramic backsplash wall behind cart (no emissive orbs!)
  const tiles = tileTextures(21);
  const backWall = new THREE.Mesh(
    new THREE.PlaneGeometry(6.0, 3.0),
    new THREE.MeshStandardMaterial({
      map: tiles.color,
      roughnessMap: tiles.rough,
      roughness: 0.65,
      metalness: 0.04,
    })
  );
  backWall.position.set(0, 0.96, -1.14);
  backWall.receiveShadow = true;
  g.add(backWall);

  // Soft diffused blue ambient deep inside burner well (no distracting laser-dot specular on front wok belly!)
  const jetLight = new THREE.PointLight(0x3a92ff, 0.16, 1.2, 2.0);
  jetLight.position.set(0, -0.185, -0.06);
  g.add(jetLight);

  return {
    group: g,
    jetLight,
    update(t, power = 1.0) {
      const flicker = 0.88 + 0.14 * Math.sin(t * 42) + 0.06 * Math.sin(t * 67 + 1.3);
      for (const m of jetFlames) {
        m.uniforms.uTime.value = t;
        m.uniforms.uPower.value = power * flicker;
      }
      jetLight.intensity = 0.16 * power * flicker;
    },
  };
}

// ---------------------------------------------------------------------------
// 3. Home Kitchen Countertop Gas Stove (Shot 5 contrast: recognizable domestic cooktop, visible weak flame & soggy steam!)
// ---------------------------------------------------------------------------
export function makeHomeStove() {
  const g = new THREE.Group();
  // Warm cream domestic countertop
  const counter = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.14, 1.85),
    new THREE.MeshStandardMaterial({ color: 0xd8cfc2, roughness: 0.72, metalness: 0.02 })
  );
  counter.position.set(0, -0.28, -0.05);
  counter.receiveShadow = true;
  g.add(counter);

  // Recognizable brushed light-enamel domestic 2-burner gas stove chassis
  const stoveBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.52, 0.11, 1.02),
    new THREE.MeshStandardMaterial({ color: 0xcbd2dc, roughness: 0.44, metalness: 0.36 })
  );
  stoveBody.position.set(0, -0.175, 0.02);
  stoveBody.castShadow = true;
  stoveBody.receiveShadow = true;
  g.add(stoveBody);

  // Recessed drip pan well under burner (classic domestic stove visual cue!)
  const dripWell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.24, 0.014, 40),
    new THREE.MeshStandardMaterial({ color: 0x454d58, roughness: 0.55, metalness: 0.42 })
  );
  dripWell.position.set(0, -0.118, 0);
  g.add(dripWell);

  // Two dark domestic rotary burner knobs + white indicator lines on front panel
  const knobMat = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.38 });
  const indicatorMat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9 });
  for (const dx of [-0.42, 0.42]) {
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.036, 24), knobMat);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(dx, -0.17, 0.545);
    g.add(dial);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.044, 0.012), indicatorMat);
    bar.position.set(dx, -0.17, 0.566);
    g.add(bar);
  }

  // Open thin domestic cast-iron grate raised clearly above cooktop so feeble blue flame is visible!
  const grateMat = new THREE.MeshStandardMaterial({ color: 0x30363f, roughness: 0.58, metalness: 0.52 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.014, 10, 44), grateMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, -0.028, 0);
  g.add(ring);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.020, 0.022), grateMat);
    arm.position.set(Math.cos(a) * 0.25, -0.032, Math.sin(a) * 0.25);
    arm.rotation.y = -a;
    g.add(arm);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.09, 0.022), grateMat);
    foot.position.set(Math.cos(a) * 0.34, -0.078, Math.sin(a) * 0.34);
    g.add(foot);
  }

  const burnerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.102, 0.028, 28), grateMat);
  burnerCap.position.set(0, -0.098, 0);
  g.add(burnerCap);

  // Recognizable tiny feeble domestic blue-orange ring flame peeking under the pan
  const weakFlames = [];
  const fg = new THREE.Group();
  fg.position.set(0, -0.088, 0);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const mat = makeJetFlameMaterial(i * 0.9, true);
    const geo = new THREE.PlaneGeometry(0.056, 0.082, 1, 3);
    geo.translate(0, 0.041, 0);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(Math.cos(a) * 0.108, 0, Math.sin(a) * 0.108);
    m.rotation.y = -a + Math.PI / 2;
    m.rotation.x = -0.28;
    fg.add(m);
    weakFlames.push(mat);
  }
  g.add(fg);

  // Very muted cool blue-gray domestic backsplash so white boiling steam POPS crisply (no washed-out pale glare!)
  const tiles = tileTextures(99);
  const homeWall = new THREE.Mesh(
    new THREE.PlaneGeometry(6.4, 3.2),
    new THREE.MeshStandardMaterial({
      color: 0x4b637a,
      map: tiles.color,
      roughness: 0.85,
      metalness: 0.0,
      envMapIntensity: 0.28,
    })
  );
  homeWall.position.set(0, 1.02, -0.96);
  homeWall.receiveShadow = true;
  g.add(homeWall);

  // Distinct curling wispy white steam plumes rising cleanly off soggy rice against slate-blue tile backsplash!
  const stTex = smokeTexture(false);
  const steamSprites = [];
  const r = rng(131);
  for (let i = 0; i < 24; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: stTex, color: 0xf4f9ff, transparent: true, opacity: 0, depthWrite: false })
    );
    sp.userData = {
      phase: r(),
      angle: r() * Math.PI * 2,
      rad: 0.02 + r() * 0.16,
      speed: 0.36 + r() * 0.24,
      size: 0.16 + r() * 0.13,
    };
    g.add(sp);
    steamSprites.push(sp);
  }

  return {
    group: g,
    update(t) {
      for (const m of weakFlames) {
        m.uniforms.uTime.value = t;
        m.uniforms.uPower.value = 0.70 + 0.18 * Math.sin(t * 16);
      }
      for (const sp of steamSprites) {
        const u = (sp.userData.phase + t * sp.userData.speed) % 1;
        sp.position.set(
          Math.cos(sp.userData.angle + u * 1.9) * (sp.userData.rad + u * 0.09),
          0.11 + u * 0.72,
          Math.sin(sp.userData.angle + u * 1.9) * (sp.userData.rad + u * 0.07)
        );
        const s = sp.userData.size * (0.72 + u * 1.38);
        sp.scale.set(s, s * 1.15, 1);
        sp.material.opacity = Math.sin(Math.PI * u) * 0.44;
      }
    },
  };
}

// ---------------------------------------------------------------------------
// 4. Condiments & Utensils (Realistic Kecap Bottle, Purple Teardrop Shallots, Garlic, Red Chilies!)
// ---------------------------------------------------------------------------
export function makeCondiments() {
  const g = new THREE.Group();

  // Kecap manis glass bottle (sits cleanly inside deck)
  const bottle = new THREE.Group();
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x2a1408,
    roughness: 0.14,
    metalness: 0.04,
    clearcoat: 0.9,
    clearcoatRoughness: 0.10,
  });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.066, 0.22, 56), glassMat);
  body.position.y = 0.11;
  body.castShadow = true;
  bottle.add(body);
  const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.062, 0.085, 56), glassMat);
  shoulder.position.y = 0.262;
  bottle.add(shoulder);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.024, 0.072, 36), glassMat);
  neck.position.y = 0.34;
  bottle.add(neck);
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.023, 0.024, 0.034, 36),
    new THREE.MeshStandardMaterial({ color: 0xb9221a, roughness: 0.34 })
  );
  cap.position.y = 0.386;
  bottle.add(cap);
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.064, 0.066, 0.112, 56, 1, true, -Math.PI * 0.42, Math.PI * 0.84),
    new THREE.MeshStandardMaterial({ map: kecapLabelTexture(), roughness: 0.68 })
  );
  label.position.y = 0.112;
  bottle.add(label);
  bottle.position.set(0.68, -0.215, -0.14);
  bottle.rotation.y = -0.32;
  g.add(bottle);

  // Ceramic prep bowl with REAL teardrop purplish-red shallots & ivory garlic cloves (NOT Mentos!)
  const bowl = new THREE.Group();
  const cerMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd0, roughness: 0.34 });
  const bPts = [
    new THREE.Vector2(0.002, 0),
    new THREE.Vector2(0.072, 0.0),
    new THREE.Vector2(0.106, 0.040),
    new THREE.Vector2(0.112, 0.066),
    new THREE.Vector2(0.098, 0.066),
    new THREE.Vector2(0.066, 0.015),
    new THREE.Vector2(0.002, 0.012),
  ];
  const dish = new THREE.Mesh(new THREE.LatheGeometry(bPts, 32), cerMat);
  dish.castShadow = true;
  bowl.add(dish);

  // Lathe teardrop bulb shape for realistic shallot & garlic silhouettes
  const bulbPts = [
    new THREE.Vector2(0.001, -0.022),
    new THREE.Vector2(0.016, -0.014),
    new THREE.Vector2(0.018, 0.0),
    new THREE.Vector2(0.012, 0.016),
    new THREE.Vector2(0.002, 0.028),
  ];
  const bulbGeo = new THREE.LatheGeometry(bulbPts, 14);
  const shallotMat = new THREE.MeshStandardMaterial({ color: 0x7c2d49, roughness: 0.56 });
  const garlicMat = new THREE.MeshStandardMaterial({ color: 0xebe0c4, roughness: 0.60 });
  const r = rng(73);
  for (let i = 0; i < 14; i++) {
    const piece = new THREE.Mesh(bulbGeo, i % 2 === 0 ? shallotMat : garlicMat);
    const a = r() * Math.PI * 2;
    const rad = r() * 0.062;
    piece.position.set(Math.cos(a) * rad, 0.040 + r() * 0.020, Math.sin(a) * rad);
    piece.rotation.set(r() * 1.4 - 0.7, r() * Math.PI * 2, r() * 1.2 - 0.6);
    piece.scale.setScalar(0.88 + r() * 0.25);
    bowl.add(piece);
  }
  bowl.position.set(0.56, -0.215, 0.14);
  g.add(bowl);

  // Vivid tapered red bird's-eye chilies (`cabai rawit`) with realistic pointed tips (NOT blunt tubes!)
  const chiliMat = new THREE.MeshPhysicalMaterial({ color: 0xb91c1c, roughness: 0.28, clearcoat: 0.62 });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x3b6e28, roughness: 0.65 });
  const chiliPts = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.0082, 0.008),
    new THREE.Vector2(0.0102, 0.024),
    new THREE.Vector2(0.0088, 0.048),
    new THREE.Vector2(0.0056, 0.070),
    new THREE.Vector2(0.0012, 0.092),
  ];
  const chiliPodGeo = new THREE.LatheGeometry(chiliPts, 16);
  // Subtle natural organic curve along pod length
  const cp = chiliPodGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const py = cp.getY(i);
    cp.setX(i, cp.getX(i) + Math.sin(py * 30) * 0.007 * (py / 0.092));
  }
  chiliPodGeo.computeVertexNormals();
  chiliPodGeo.rotateZ(-Math.PI / 2);

  const chiliConfigs = [
    { x: 0.72, z: 0.09, ry: -0.42 },
    { x: 0.76, z: 0.14, ry: -0.78 },
    { x: 0.68, z: 0.15, ry: -0.18 },
  ];
  for (const cc of chiliConfigs) {
    const cGrp = new THREE.Group();
    const pod = new THREE.Mesh(chiliPodGeo, chiliMat);
    pod.castShadow = true;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0032, 0.020, 8), stemMat);
    stem.rotation.z = Math.PI / 2 - 0.25;
    stem.position.set(-0.009, 0.003, 0);
    cGrp.add(pod, stem);
    cGrp.position.set(cc.x, -0.205, cc.z);
    cGrp.rotation.y = cc.ry;
    g.add(cGrp);
  }

  return { group: g, bottle, bowl };
}

export function makeSpatula() {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xbcc5d2, metalness: 0.88, roughness: 0.28 });
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTextures(23), roughness: 0.54 });
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.007, 0.105), steelMat);
  blade.position.set(0, 0, -0.052);
  blade.castShadow = true;
  g.add(blade);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.32, 14), steelMat);
  shaft.rotation.x = Math.PI / 2 + 0.10;
  shaft.position.set(0, 0.016, 0.145);
  g.add(shaft);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.015, 0.18, 18), woodMat);
  grip.rotation.x = Math.PI / 2 + 0.10;
  grip.position.set(0, 0.036, 0.38);
  g.add(grip);
  return g;
}

// ---------------------------------------------------------------------------
// 5. Realistic Tapered Ballistic Nasi Goreng Particle System (ZERO clipping, ZERO charring!)
// ---------------------------------------------------------------------------
export function makeRiceSystem({
  riceCount = 420,
  eggCount = 44,
  scallionCount = 72,
  chiliCount = 26,
  garlicCount = 34,
  wetMode = false,
  seed = 101,
} = {}) {
  const actualRiceCount = wetMode ? Math.max(riceCount, 860) : riceCount;
  const group = new THREE.Group();
  const r = rng(seed);
  const dummy = new THREE.Object3D();

  // Tapered authentic jasmine rice grain silhouette (NOT stubby medicine capsules!)
  const riceGeo = new THREE.SphereGeometry(0.0105, 8, 6);
  riceGeo.scale(0.82, 2.05, 0.72);
  const riceMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: wetMode ? 0.22 : 0.48,
    metalness: 0.0,
  });
  const riceMesh = new THREE.InstancedMesh(riceGeo, riceMat, actualRiceCount);
  riceMesh.castShadow = true;
  riceMesh.receiveShadow = true;

  // Irregular soft-rounded scrambled egg curd chunks (higher subdiv so ECU never looks boxy!)
  const eggGeo = new THREE.IcosahedronGeometry(0.0185, 2);
  eggGeo.scale(1.28, 0.54, 0.92);
  const eggMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.56 });
  const eggMesh = new THREE.InstancedMesh(eggGeo, eggMat, eggCount);
  eggMesh.castShadow = true;

  // Delicate thin sliced scallion rings (slender natural green cut leaf rings, NOT thick O-ring donuts!)
  const scalGeo = new THREE.CylinderGeometry(0.0115, 0.011, 0.0036, 12, 1, true);
  const scalMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.52, side: THREE.DoubleSide });
  const scalMesh = new THREE.InstancedMesh(scalGeo, scalMat, scallionCount);

  // Thin dark-crimson red chili slices
  const chiliGeo = new THREE.CylinderGeometry(0.0115, 0.0105, 0.0038, 12);
  const chiliMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.36 });
  const chiliMesh = new THREE.InstancedMesh(chiliGeo, chiliMat, chiliCount);

  // Soft-rounded caramelized garlic / chicken morsels (NOT sharp faceted low-poly gems!)
  const garlicGeo = new THREE.IcosahedronGeometry(0.0125, 2);
  garlicGeo.scale(1.12, 0.72, 0.94);
  const garlicMat = new THREE.MeshStandardMaterial({ color: wetMode ? 0xc4b99d : 0xa56224, roughness: 0.48 });
  const garlicMesh = new THREE.InstancedMesh(garlicGeo, garlicMat, garlicCount);

  group.add(riceMesh, eggMesh, scalMesh, chiliMesh, garlicMesh);

  const makeItems = (count, kind) => {
    const items = [];
    for (let i = 0; i < count; i++) {
      // Strictly inside r <= 0.255 so grains never clip outer curved wok rim!
      const rad = Math.pow(r(), 0.56) * 0.255;
      const ang = r() * Math.PI * 2;
      const mound = (1 - rad / 0.27) * 0.058 * (0.65 + r() * 0.65);
      // Clearance +0.032 guarantees even tilted tapered grains sit STRICTLY above wok inner face!
      const clearance = kind === 'rice' ? 0.032 : 0.036;
      const x0 = Math.cos(ang) * rad;
      const z0 = Math.sin(ang) * rad;
      const y0 = wokBowlY(rad) + mound + clearance;

      const radL = Math.pow(r(), 0.58) * 0.26;
      const angL = ang + (r() - 0.5) * 1.05;
      const x1 = Math.cos(angL) * radL;
      const z1 = Math.sin(angL) * radL;
      const y1 = wokBowlY(radL) + mound * 0.92 + clearance;

      // Progressive wave delay from front-lip to rear so toss forms a natural curved crest (NEVER a flat pancake slab!)
      const delay = clamp((0.26 - z0) * 0.42 + Math.abs(x0) * 0.14 + r() * 0.11, 0, 0.28);
      const flightDur = 0.50 + (0.28 - rad) * 0.28 + (z0 + 0.26) * 0.18 + r() * 0.16;

      items.push({
        x0, y0, z0, x1, y1, z1,
        delay,
        flightDur,
        // Resting grains lie mostly horizontal inside bowl (pitch near 90 deg!) so zero vertical poking!
        rx0: Math.PI / 2 + (r() - 0.5) * 0.55,
        ry0: r() * Math.PI * 2,
        rz0: (r() - 0.5) * 0.55,
        wx: (r() - 0.5) * 10.0,
        wy: (r() - 0.5) * 7.0,
        wz: (r() - 0.5) * 10.0,
        scale: kind === 'rice' ? (0.86 + r() * 0.30) : (0.82 + r() * 0.36),
        tone: r(),
        wetJitter: r() * Math.PI * 2,
      });
    }
    return items;
  };

  const riceItems = makeItems(actualRiceCount, 'rice');
  const eggItems = makeItems(eggCount, 'egg');
  const scalItems = makeItems(scallionCount, 'scal');
  const chiliItems = makeItems(chiliCount, 'chili');
  const garlicItems = makeItems(garlicCount, 'garlic');

  // Appetizing warm golden-toasted nasi goreng palette (ZERO pure-white pills, ZERO black charcoal!)
  const tmpColor = new THREE.Color();
  const cRiceWetA = new THREE.Color(0xcbcab8);
  const cRiceWetB = new THREE.Color(0xb2b09c);
  const cRiceHotA = new THREE.Color(0xebd29e);
  const cRiceHotB = new THREE.Color(0xd29648);
  const cRiceHotC = new THREE.Color(0xa66126);

  for (let i = 0; i < actualRiceCount; i++) {
    const k = riceItems[i].tone;
    if (wetMode) {
      tmpColor.copy(cRiceWetA).lerp(cRiceWetB, k);
    } else if (k < 0.42) {
      tmpColor.copy(cRiceHotA).lerp(cRiceHotB, k / 0.42 * 0.72);
    } else {
      tmpColor.copy(cRiceHotB).lerp(cRiceHotC, clamp((k - 0.42) / 0.58 * 0.85, 0, 1));
    }
    riceMesh.setColorAt(i, tmpColor);
  }
  riceMesh.instanceColor.needsUpdate = true;

  for (let i = 0; i < eggCount; i++) {
    tmpColor.setHex(wetMode ? 0xd9cb8b : (eggItems[i].tone < 0.5 ? 0xeab842 : 0xd49626));
    eggMesh.setColorAt(i, tmpColor);
  }
  eggMesh.instanceColor.needsUpdate = true;

  for (let i = 0; i < scallionCount; i++) {
    tmpColor.setHex(wetMode ? 0x5c7f4f : (scalItems[i].tone < 0.5 ? 0x2f6f2d : 0x529b3e));
    scalMesh.setColorAt(i, tmpColor);
  }
  scalMesh.instanceColor.needsUpdate = true;

  function updatePool(mesh, items, simT, tossAmp, gravity, wetBubbleTime, swayZ = 0) {
    const gAbs = Math.abs(gravity);
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      let px = it.x0, py = it.y0, pz = it.z0;
      let rx = it.rx0, ry = it.ry0, rz = it.rz0;

      if (tossAmp > 0.001 && simT >= 0) {
        const ft = simT - it.delay;
        // Exact continuous ballistic parabola under real gravity g (starts at 0 at ft=0, lands at 0 at ft=T -> ZERO jump!)
        const T = it.flightDur * Math.sqrt(Math.max(0.28, tossAmp));
        if (ft > 0 && ft < T) {
          const u = ft / T;
          const arcLift = 0.5 * gAbs * ft * (T - ft);
          // Natural curved forward-and-back wok toss curl peaking at mid-flight
          const curlZ = Math.sin(u * Math.PI) * (-0.11 * tossAmp + swayZ);
          px = lerp(it.x0, it.x1, u);
          pz = lerp(it.z0, it.z1, u) + curlZ;
          // Hard floor clamp guarantees zero airborne grain ever dips below wok bowl inner wall!
          py = Math.max(wokBowlY(Math.hypot(px, pz)) + 0.030, lerp(it.y0, it.y1, u) + arcLift);
          rx += it.wx * ft;
          ry += it.wy * ft;
          rz += it.wz * ft;
        } else if (ft >= T) {
          const landDt = ft - T;
          const bounce = Math.exp(-landDt * 12.0) * Math.abs(Math.sin(landDt * 24.0)) * 0.022 * tossAmp;
          px = it.x1;
          pz = it.z1;
          py = it.y1 + bounce;
          rx += it.wx * T;
          ry += it.wy * T;
          rz += it.wz * T;
        }
      } else if (wetBubbleTime !== null) {
        py += Math.sin(wetBubbleTime * 5.2 + it.wetJitter) * 0.0046;
        rx += Math.sin(wetBubbleTime * 3.1 + it.wetJitter) * 0.04;
      }

      dummy.position.set(px, py, pz);
      dummy.rotation.set(rx, ry, rz);
      dummy.scale.setScalar(it.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  return {
    group,
    update(simT, { tossAmp = 0, gravity = -9.81, wetBubbleTime = null, swayZ = 0 } = {}) {
      updatePool(riceMesh, riceItems, simT, tossAmp, gravity, wetBubbleTime, swayZ);
      updatePool(eggMesh, eggItems, simT, tossAmp * 1.02, gravity, wetBubbleTime, swayZ);
      updatePool(scalMesh, scalItems, simT, tossAmp * 1.06, gravity, wetBubbleTime, swayZ);
      updatePool(chiliMesh, chiliItems, simT, tossAmp * 1.03, gravity, wetBubbleTime, swayZ);
      updatePool(garlicMesh, garlicItems, simT, tossAmp * 0.96, gravity, wetBubbleTime, swayZ);
    },
  };
}

// ---------------------------------------------------------------------------
// 6. Fine Atomized Oil Mist Aerosol + Pyrolysis Flash Sparks + Lush Wok Hei Smoke Plumes
// ---------------------------------------------------------------------------
export function makeOilMistAndPyrolysis({ count = 240, seed = 211 } = {}) {
  const group = new THREE.Group();
  const r = rng(seed);
  const dummy = new THREE.Object3D();

  // Delicate glistening micro-droplets (0.18-0.42x rice grain size — fine aerosol mist, NEVER giant yellow marbles!)
  const dropGeo = new THREE.SphereGeometry(0.0034, 10, 8);
  const dropMat = new THREE.MeshPhysicalMaterial({
    color: 0xffd166,
    emissive: 0xa64e06,
    emissiveIntensity: 0.28,
    roughness: 0.10,
    metalness: 0.08,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.84,
  });
  const drops = new THREE.InstancedMesh(dropGeo, dropMat, count);
  group.add(drops);

  // Subtle warm-amber pyrolysis ignition micro-flashes (controlled intensity -> ZERO white-out blowout!)
  const glowTex = glowTexture('rgba(255,198,96,0.68)', 'rgba(255,102,16,0.34)');
  const flashSprites = [];
  for (let i = 0; i < 16; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    sp.userData = {
      x: (r() - 0.5) * 0.42,
      y: 0.24 + r() * 0.34,
      z: (r() - 0.5) * 0.26,
      delay: r() * 0.24,
      size: 0.10 + r() * 0.11,
    };
    group.add(sp);
    flashSprites.push(sp);
  }

  // Lush billowing translucent warm Wok Hei smoke wisps (prominently readable during AROMA ASAP & WOK HEI!)
  const smTex = smokeTexture(true);
  const smokeSprites = [];
  for (let i = 0; i < 34; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: smTex, color: 0xeee2d0, transparent: true, opacity: 0, depthWrite: false })
    );
    sp.userData = {
      phase: r(),
      x0: (r() - 0.5) * 0.46,
      z0: (r() - 0.5) * 0.28,
      speed: 0.30 + r() * 0.22,
      swirl: (r() - 0.5) * 0.26,
      size: 0.38 + r() * 0.36,
    };
    group.add(sp);
    smokeSprites.push(sp);
  }

  // Clustered tightly along the rising rice wave arc (not detached beneath it!)
  const dropData = Array.from({ length: count }, () => ({
    x0: (r() - 0.5) * 0.38,
    y0: 0.20 + r() * 0.14,
    z0: (r() - 0.5) * 0.26,
    vx: (r() - 0.5) * 0.28,
    vy: 0.34 + r() * 0.42,
    vz: -0.06 + (r() - 0.5) * 0.22,
    rad: 0.55 + r() * 0.95,
    seed: r(),
  }));

  return {
    group,
    update(t, { mistProgress = 0, flashProgress = 0, smokeIntensity = 0 } = {}) {
      for (let i = 0; i < count; i++) {
        const d = dropData[i];
        const u = clamp(mistProgress + d.seed * 0.16 - 0.08, 0, 1);
        if (mistProgress <= 0.001) {
          dummy.scale.setScalar(0.0001);
        } else {
          const vanish = 1 - smooth(clamp(flashProgress * 1.25 - d.seed * 0.35, 0, 1));
          const s = d.rad * vanish * smooth(Math.min(1, u * 4));
          dummy.position.set(
            d.x0 + d.vx * u + Math.sin(t * 5 + d.seed * 12) * 0.012,
            d.y0 + d.vy * u - 0.14 * u * u,
            d.z0 + d.vz * u
          );
          dummy.scale.setScalar(Math.max(0.0001, s));
        }
        dummy.updateMatrix();
        drops.setMatrixAt(i, dummy.matrix);
      }
      drops.instanceMatrix.needsUpdate = true;

      for (const sp of flashSprites) {
        const p = clamp((flashProgress - sp.userData.delay) / 0.55, 0, 1);
        if (p <= 0 || p >= 1) {
          sp.material.opacity = 0;
        } else {
          sp.position.set(sp.userData.x, sp.userData.y + p * 0.14, sp.userData.z);
          const sc = sp.userData.size * (0.55 + p * 1.15);
          sp.scale.set(sc, sc, 1);
          sp.material.opacity = Math.sin(Math.PI * p) * 0.24;
        }
      }

      for (const sp of smokeSprites) {
        if (smokeIntensity <= 0.01) {
          sp.material.opacity = 0;
          continue;
        }
        const u = (sp.userData.phase + t * sp.userData.speed) % 1;
        sp.position.set(
          sp.userData.x0 + Math.sin(u * 4.2 + sp.userData.phase * 10) * sp.userData.swirl,
          0.22 + u * 1.18,
          sp.userData.z0 + Math.cos(u * 3.5 + sp.userData.phase * 8) * sp.userData.swirl * 0.65
        );
        const sc = sp.userData.size * (0.72 + u * 1.55);
        sp.scale.set(sc, sc, 1);
        sp.material.opacity = Math.sin(Math.PI * u) * 0.56 * smokeIntensity;
      }
    },
  };
}

// ---------------------------------------------------------------------------
// 7. Camera-Facing Layered Licking Flame Plume (multi-tongue tapered fire, ZERO milky yellow blobs!)
// ---------------------------------------------------------------------------
export function makeFlamePlume() {
  const group = new THREE.Group();
  const mats = [];
  const tongues = [];
  const worldPos = new THREE.Vector3();

  // Layered asymmetric flame tongues fanning around back & side wok rim (plus bright additive inner licks!)
  const sheetConfigs = [
    // Back/outer crimson-orange curtain (NormalBlending)
    { w: 0.34, h: 0.88, x: -0.30, y: 0.11, z: -0.16, lean: -0.14, add: false },
    { w: 0.42, h: 1.04, x: -0.14, y: 0.12, z: -0.24, lean: -0.09, add: false },
    { w: 0.46, h: 1.12, x:  0.04, y: 0.12, z: -0.26, lean: -0.06, add: false },
    { w: 0.38, h: 0.92, x:  0.22, y: 0.11, z: -0.20, lean: -0.12, add: false },
    { w: 0.32, h: 0.76, x:  0.34, y: 0.11, z: -0.04, lean: -0.15, add: false },
    { w: 0.30, h: 0.72, x: -0.35, y: 0.12, z:  0.02, lean: -0.13, add: false },
    // Inner blazing golden-orange tongues with subtle blue burner-kiss base (AdditiveBlending)
    { w: 0.28, h: 0.78, x: -0.20, y: 0.13, z: -0.18, lean: -0.08, add: true },
    { w: 0.34, h: 0.92, x: -0.02, y: 0.13, z: -0.22, lean: -0.05, add: true },
    { w: 0.28, h: 0.74, x:  0.18, y: 0.13, z: -0.15, lean: -0.10, add: true },
    { w: 0.26, h: 0.62, x:  0.06, y: 0.14, z: -0.12, lean: -0.04, add: true },
  ];

  sheetConfigs.forEach((cfg, idx) => {
    const geo = new THREE.PlaneGeometry(cfg.w, cfg.h, 10, 16);
    geo.translate(0, cfg.h * 0.47, 0);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i);
      const vy = p.getY(i);
      const curve = Math.sin(vy * 4.2 + idx) * 0.038;
      p.setZ(i, -vx * vx * 0.95 + curve);
    }
    geo.computeVertexNormals();
    const mat = makeFlameMaterial(idx * 2.71 + 0.4, cfg.add);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(cfg.x, cfg.y, cfg.z);
    mesh.userData.lean = cfg.lean;
    mesh.userData.baseX = cfg.x;
    group.add(mesh);
    mats.push(mat);
    tongues.push(mesh);
  });

  // Subtle tight amber-orange base glow behind wok rim (NO washed-out yellow haze over rice!)
  const coreTex = glowTexture('rgba(255,154,36,0.48)', 'rgba(255,66,8,0.18)');
  const coreSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: coreTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  coreSprite.position.set(0, 0.30, -0.22);
  coreSprite.scale.set(0.82, 0.66, 1);
  group.add(coreSprite);

  // Soft ROUND glowing spark embers (zero square pixel confetti!)
  const embCount = 58;
  const embGeo = new THREE.BufferGeometry();
  const embPos = new Float32Array(embCount * 3);
  const r = rng(409);
  const embMeta = Array.from({ length: embCount }, () => ({
    x0: (r() - 0.5) * 0.54,
    z0: -0.08 + (r() - 0.5) * 0.34,
    phase: r(),
    speed: 0.60 + r() * 0.72,
    swirl: 0.05 + r() * 0.14,
  }));
  embGeo.setAttribute('position', new THREE.BufferAttribute(embPos, 3));
  const embMat = new THREE.PointsMaterial({
    map: emberDotTexture(),
    size: 0.036,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const embers = new THREE.Points(embGeo, embMat);
  group.add(embers);

  // Rich warm-amber rim light illuminating wok lip & tossed rice vividly
  const fireLight = new THREE.PointLight(0xff7d1a, 0, 3.6, 1.9);
  fireLight.position.set(0, 0.44, 0.16);
  group.add(fireLight);

  return {
    group,
    fireLight,
    update(t, intensity = 1.0, camera = null) {
      const k = clamp(intensity, 0, 1.30);
      for (const m of mats) {
        m.uniforms.uTime.value = t;
        m.uniforms.uIntensity.value = k;
      }
      if (camera) {
        group.updateMatrixWorld();
        for (const mesh of tongues) {
          mesh.getWorldPosition(worldPos);
          const dx = camera.position.x - worldPos.x;
          const dz = camera.position.z - worldPos.z;
          // Gentle outward curl away from center like real licking wok fire
          const spread = Math.sign(mesh.userData.baseX || 1) * -0.08;
          mesh.rotation.set(mesh.userData.lean, Math.atan2(dx, dz), spread * clamp(k, 0.4, 1.2));
        }
      }
      const fl = 0.86 + 0.18 * Math.sin(t * 31.0) + 0.08 * Math.sin(t * 53.0);
      coreSprite.material.opacity = clamp(k * 0.20 * fl, 0, 0.28);
      coreSprite.scale.set(0.76 + k * 0.22, 0.62 + k * 0.24, 1);
      fireLight.intensity = 1.38 * k * fl;

      embMat.opacity = clamp(k * 0.92, 0, 0.98);
      const attr = embGeo.attributes.position;
      for (let i = 0; i < embCount; i++) {
        const em = embMeta[i];
        const u = (em.phase + t * em.speed) % 1;
        attr.setXYZ(
          i,
          em.x0 + Math.sin(u * 9.0 + em.phase * 14) * em.swirl,
          0.14 + u * 1.12 * Math.max(0.55, k),
          em.z0 + Math.cos(u * 7.2 + em.phase * 10) * em.swirl
        );
      }
      attr.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------------------
// 8. Breakdown Exploded 4-Layer Heat Reaction Stack (ultra-readable on mobile, warm steel rim!)
// ---------------------------------------------------------------------------
export function makeBreakdownStack() {
  const root = new THREE.Group();
  const layers = [];
  const R = 0.88; // fits cleanly on left side with wide right gutter for big >=36px labels!

  const disc = (radius, height, mat) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.02, height, 64), mat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  // Layer 4 (bottom): Kompor Jet (>300°C) — gunmetal body + bright burner ports
  const lBurner = new THREE.Group();
  {
    const bt = burnerDiscTexture();
    lBurner.add(disc(R, 0.16, new THREE.MeshStandardMaterial({ color: 0x526074, metalness: 0.55, roughness: 0.40 })));
    const face = new THREE.Mesh(new THREE.CircleGeometry(R * 0.95, 64), new THREE.MeshBasicMaterial({ map: bt }));
    face.rotation.x = -Math.PI / 2;
    face.position.y = 0.082;
    lBurner.add(face);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(R * 0.80, 0.038, 16, 64),
      new THREE.MeshStandardMaterial({ color: 0xff4b4b, emissive: 0xff4b4b, emissiveIntensity: 0.78, roughness: 0.28 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.092;
    lBurner.add(ring);
  }
  root.add(lBurner);

  // Layer 3: Wajan Baja Karbon — bright brushed steel + warm specular rim (ZERO black crush!)
  const lSteel = new THREE.Group();
  {
    const wt = wokTextures(42);
    lSteel.add(disc(R * 1.03, 0.13, new THREE.MeshStandardMaterial({
      color: 0xcbd7e8,
      map: wt.color,
      roughnessMap: wt.rough,
      metalness: 0.55,
      roughness: 0.26,
      emissive: 0x261a10,
      emissiveIntensity: 0.34,
    })));
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(R * 1.03, 0.032, 12, 64),
      new THREE.MeshStandardMaterial({ color: 0xf4e3cc, metalness: 0.82, roughness: 0.20 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.055;
    lSteel.add(rim);
  }
  root.add(lSteel);

  // Layer 2: Karamel & Maillard (140–180°C) — toasted golden rice bed + glowing caramel ring
  const lCaramel = new THREE.Group();
  {
    const mt = maillardDiscTexture(51);
    lCaramel.add(disc(R * 0.96, 0.11, new THREE.MeshStandardMaterial({ color: 0xb86624, roughness: 0.42 })));
    const top = new THREE.Mesh(
      new THREE.CircleGeometry(R * 0.94, 64),
      new THREE.MeshStandardMaterial({ map: mt, emissive: 0xd46a18, emissiveIntensity: 0.26, roughness: 0.38 })
    );
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.057;
    lCaramel.add(top);
    const edge = new THREE.Mesh(
      new THREE.TorusGeometry(R * 0.96, 0.024, 12, 64),
      new THREE.MeshBasicMaterial({ color: 0x38e8ff })
    );
    edge.rotation.x = Math.PI / 2;
    edge.position.y = 0.050;
    lCaramel.add(edge);
    const gGeo = new THREE.SphereGeometry(0.026, 8, 6);
    gGeo.scale(0.85, 2.0, 0.72);
    const gMat = new THREE.MeshStandardMaterial({ color: 0xf0c97a, roughness: 0.44 });
    const r = rng(88);
    for (let i = 0; i < 20; i++) {
      const m = new THREE.Mesh(gGeo, gMat);
      const rad = 0.14 + r() * 0.58;
      const a = r() * Math.PI * 2;
      m.position.set(Math.cos(a) * rad, 0.078, Math.sin(a) * rad);
      m.rotation.set(Math.PI / 2, 0, r() * Math.PI);
      lCaramel.add(m);
    }
  }
  root.add(lCaramel);

  // Layer 1 (top): Pirolisis Minyak / Wok Hei (golden aerosol halo + fiery amber wisps)
  const lOil = new THREE.Group();
  {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(R * 0.86, 0.022, 12, 64),
      new THREE.MeshBasicMaterial({ color: 0xffd147, transparent: true, opacity: 0.86 })
    );
    halo.rotation.x = Math.PI / 2;
    lOil.add(halo);
    const r = rng(99);
    const dGeo = new THREE.SphereGeometry(0.026, 12, 10);
    const dMat = new THREE.MeshStandardMaterial({
      color: 0xffd147,
      emissive: 0xff8c1a,
      emissiveIntensity: 0.62,
      roughness: 0.16,
    });
    for (let i = 0; i < 44; i++) {
      const m = new THREE.Mesh(dGeo, dMat);
      const rad = r() * R * 0.78;
      const a = r() * Math.PI * 2;
      m.position.set(Math.cos(a) * rad, (r() - 0.5) * 0.16, Math.sin(a) * rad);
      m.scale.setScalar(0.58 + r() * 0.88);
      lOil.add(m);
    }
    const gTex = glowTexture('rgba(255,204,96,0.68)', 'rgba(255,104,16,0.28)');
    const flare = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: gTex, transparent: true, opacity: 0.54, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    flare.scale.set(1.96, 1.00, 1);
    flare.position.y = 0.04;
    lOil.add(flare);
  }
  root.add(lOil);

  layers.push(
    { grp: lOil,     y0: 0.34, y1: 2.58, anchor: [R * 0.86, 0.00, 0.0], color: '#FFD147' },
    { grp: lCaramel, y0: 0.22, y1: 1.66, anchor: [R * 0.96, 0.05, 0.0], color: '#38E8FF' },
    { grp: lSteel,   y0: 0.08, y1: 0.76, anchor: [R * 1.03, 0.05, 0.0], color: '#D6E4F7' },
    { grp: lBurner,  y0: -0.06, y1: -0.14, anchor: [R * 1.00, 0.05, 0.0], color: '#FF6B6B' }
  );

  return { root, layers };
}
