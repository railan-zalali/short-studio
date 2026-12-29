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
import { makeFlameMaterial, makeJetFlameMaterial } from './shaders.js';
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

  // Seasoned dark gunmetal-slate carbon steel (#5f6a7a brushed + oil patina) — readable, NEVER pitch black or chrome white!
  const wokMat = new THREE.MeshStandardMaterial({
    color: wetLook ? 0x6f7b89 : 0x6a7686,
    map: wt.color,
    roughnessMap: wt.rough,
    bumpMap: wt.bump,
    bumpScale: 0.005,
    metalness: wetLook ? 0.62 : 0.72,
    roughness: wetLook ? 0.44 : 0.39,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0.0,
  });
  const bowl = new THREE.Mesh(wokGeo, wokMat);
  bowl.castShadow = true;
  bowl.receiveShadow = true;
  g.add(bowl);

  // Subtle underside hot amber-orange radiant glow strictly hugging outer shell bottom
  const heatPts = Array.from({ length: 14 }, (_, i) => {
    const u = i / 13;
    const r = u * WOK_R * 0.62;
    return new THREE.Vector2(Math.max(0.002, r + (u > 0.05 ? th * 0.52 : 0)), wokBowlY(r) - th - 0.004);
  });
  const heatGeo = new THREE.LatheGeometry(heatPts, 48);
  const heatMat = new THREE.MeshBasicMaterial({
    color: 0xff5a18,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const heatGlow = new THREE.Mesh(heatGeo, heatMat);
  g.add(heatGlow);

  // Glossy oil sheen pool (or watery pooled moisture in home stove shot) sitting strictly INSIDE wok bottom
  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(wetLook ? 0.30 : 0.22, 48),
    new THREE.MeshPhysicalMaterial({
      color: wetLook ? 0xaec2d4 : 0xb57628,
      roughness: wetLook ? 0.06 : 0.16,
      metalness: wetLook ? 0.18 : 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: wetLook ? 0.62 : 0.38,
      depthWrite: false,
    })
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = wetLook ? 0.042 : 0.016;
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
      heatMat.opacity = k * 0.45;
      wokMat.emissive.setRGB(0.28 * k, 0.08 * k, 0.01 * k);
      wokMat.emissiveIntensity = 0.22 * k;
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
    color: 0xaab4c2,
    map: ss.color,
    roughnessMap: ss.rough,
    metalness: 0.65,
    roughness: 0.42,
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
    const a = (i / 6) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.19, 0.034), ironMat);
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

  // Controlled blue burner point light (no white-out specular orb!)
  const jetLight = new THREE.PointLight(0x3a9bff, 1.05, 1.8, 2);
  jetLight.position.set(0, -0.09, 0.10);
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
      jetLight.intensity = 1.05 * power * flicker;
    },
  };
}

// ---------------------------------------------------------------------------
// 3. Home Kitchen Countertop Gas Stove (Shot 5 contrast: weak flame, wet soggy rice, real kitchen context!)
// ---------------------------------------------------------------------------
export function makeHomeStove() {
  const g = new THREE.Group();
  // Warm cream countertop + brushed enamel home cooktop
  const counter = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.12, 1.65),
    new THREE.MeshStandardMaterial({ color: 0xd0c9be, roughness: 0.68, metalness: 0.02 })
  );
  counter.position.set(0, -0.26, -0.05);
  counter.receiveShadow = true;
  g.add(counter);

  const stoveBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.38, 0.08, 1.08),
    new THREE.MeshStandardMaterial({ color: 0x626b78, roughness: 0.36, metalness: 0.55 })
  );
  stoveBody.position.set(0, -0.16, 0);
  stoveBody.castShadow = true;
  stoveBody.receiveShadow = true;
  g.add(stoveBody);

  // Two domestic burner dials in front
  for (const dx of [-0.36, 0.36]) {
    const dial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.052, 0.032, 20),
      new THREE.MeshStandardMaterial({ color: 0x2f343c, roughness: 0.42 })
    );
    dial.rotation.x = Math.PI / 2;
    dial.position.set(dx, -0.16, 0.55);
    g.add(dial);
  }

  // Open thin domestic grate + weak ring flame
  const grateMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.58, metalness: 0.55 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.014, 10, 40), grateMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, -0.045, 0);
  g.add(ring);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.018, 0.02), grateMat);
    arm.position.set(Math.cos(a) * 0.25, -0.048, Math.sin(a) * 0.25);
    arm.rotation.y = -a;
    g.add(arm);
  }

  const burnerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.095, 0.026, 24), grateMat);
  burnerCap.position.set(0, -0.105, 0);
  g.add(burnerCap);

  const weakFlames = [];
  const fg = new THREE.Group();
  fg.position.set(0, -0.095, 0);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const mat = makeJetFlameMaterial(i * 0.9, true);
    const geo = new THREE.PlaneGeometry(0.052, 0.072, 1, 3);
    geo.translate(0, 0.036, 0);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(Math.cos(a) * 0.092, 0, Math.sin(a) * 0.092);
    m.rotation.y = -a + Math.PI / 2;
    m.rotation.x = -0.2;
    fg.add(m);
    weakFlames.push(mat);
  }
  g.add(fg);

  // Soft tiled kitchen wall behind domestic stove (bright home daylight mood!)
  const tiles = tileTextures(99);
  const homeWall = new THREE.Mesh(
    new THREE.PlaneGeometry(6.0, 3.0),
    new THREE.MeshStandardMaterial({
      color: 0xdce4ee,
      map: tiles.color,
      roughness: 0.58,
    })
  );
  homeWall.position.set(0, 0.98, -1.06);
  homeWall.receiveShadow = true;
  g.add(homeWall);

  // Visible sluggish white condensation steam rising off soggy rice
  const stTex = smokeTexture(false);
  const steamSprites = [];
  const r = rng(131);
  for (let i = 0; i < 24; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: stTex, color: 0xe6eff8, transparent: true, opacity: 0, depthWrite: false })
    );
    sp.userData = {
      phase: r(),
      angle: r() * Math.PI * 2,
      rad: 0.03 + r() * 0.19,
      speed: 0.24 + r() * 0.18,
      size: 0.26 + r() * 0.24,
    };
    g.add(sp);
    steamSprites.push(sp);
  }

  return {
    group: g,
    update(t) {
      for (const m of weakFlames) {
        m.uniforms.uTime.value = t;
        m.uniforms.uPower.value = 0.52 + 0.12 * Math.sin(t * 14);
      }
      for (const sp of steamSprites) {
        const u = (sp.userData.phase + t * sp.userData.speed) % 1;
        sp.position.set(
          Math.cos(sp.userData.angle + u * 1.1) * (sp.userData.rad + u * 0.08),
          0.11 + u * 0.72,
          Math.sin(sp.userData.angle + u * 1.1) * (sp.userData.rad + u * 0.06)
        );
        const s = sp.userData.size * (0.75 + u * 1.35);
        sp.scale.set(s, s, 1);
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
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.066, 0.22, 32), glassMat);
  body.position.y = 0.11;
  body.castShadow = true;
  bottle.add(body);
  const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.062, 0.085, 32), glassMat);
  shoulder.position.y = 0.262;
  bottle.add(shoulder);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.024, 0.072, 24), glassMat);
  neck.position.y = 0.34;
  bottle.add(neck);
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.023, 0.024, 0.034, 24),
    new THREE.MeshStandardMaterial({ color: 0xb9221a, roughness: 0.34 })
  );
  cap.position.y = 0.386;
  bottle.add(cap);
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.064, 0.066, 0.112, 32, 1, true, -Math.PI * 0.42, Math.PI * 0.84),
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

  // Vivid red bird's-eye chilies (`cabai rawit`) placed prominently right in front!
  const chiliMat = new THREE.MeshPhysicalMaterial({ color: 0xb91c1c, roughness: 0.30, clearcoat: 0.55 });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x3b6e28, roughness: 0.65 });
  const chiliConfigs = [
    { x: 0.74, z: 0.14, ry: -0.45 },
    { x: 0.77, z: 0.20, ry: -0.82 },
    { x: 0.70, z: 0.24, ry: -0.18 },
  ];
  for (const cc of chiliConfigs) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.042, 0.012, 0.010),
      new THREE.Vector3(0.088, 0.004, -0.008),
    ]);
    const cGrp = new THREE.Group();
    const pod = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.0095, 8, false), chiliMat);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.003, 0.022, 6), stemMat);
    stem.rotation.z = Math.PI / 2 - 0.3;
    stem.position.set(-0.011, 0.004, 0);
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
  const group = new THREE.Group();
  const r = rng(seed);
  const dummy = new THREE.Object3D();

  // Tapered authentic jasmine rice grain silhouette (NOT stubby medicine capsules!)
  const riceGeo = new THREE.SphereGeometry(0.0105, 8, 6);
  riceGeo.scale(0.82, 2.05, 0.72);
  const riceMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: wetMode ? 0.16 : 0.48,
    metalness: 0.0,
  });
  const riceMesh = new THREE.InstancedMesh(riceGeo, riceMat, riceCount);
  riceMesh.castShadow = true;
  riceMesh.receiveShadow = true;

  // Irregular folded scrambled egg curd chunks
  const eggGeo = new THREE.DodecahedronGeometry(0.020, 1);
  eggGeo.scale(1.32, 0.56, 0.94);
  const eggMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
  const eggMesh = new THREE.InstancedMesh(eggGeo, eggMat, eggCount);
  eggMesh.castShadow = true;

  // Thin flat sliced emerald scallion rings (NOT thick Cheerios!)
  const scalGeo = new THREE.TorusGeometry(0.013, 0.0038, 6, 12);
  scalGeo.rotateX(Math.PI / 2);
  const scalMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.48 });
  const scalMesh = new THREE.InstancedMesh(scalGeo, scalMat, scallionCount);

  // Thin dark-crimson red chili slices
  const chiliGeo = new THREE.CylinderGeometry(0.013, 0.012, 0.0045, 10);
  const chiliMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.36 });
  const chiliMesh = new THREE.InstancedMesh(chiliGeo, chiliMat, chiliCount);

  // Golden caramelized garlic / chicken morsels
  const garlicGeo = new THREE.DodecahedronGeometry(0.014, 0);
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

      const delay = clamp((0.26 - z0) * 0.28 + r() * 0.08, 0, 0.20);
      const flightDur = 0.54 + (0.28 - rad) * 0.25 + r() * 0.14;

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

  const riceItems = makeItems(riceCount, 'rice');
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

  for (let i = 0; i < riceCount; i++) {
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
        const T = it.flightDur * (0.72 + 0.34 * tossAmp);
        if (ft > 0 && ft < T) {
          const u = ft / T;
          const vy0 = 0.5 * gAbs * T * (0.80 + 0.20 * tossAmp);
          const arcLift = (vy0 * ft - 0.5 * gAbs * ft * ft) * tossAmp;
          const curlZ = Math.sin(u * Math.PI) * (-0.09 * tossAmp + swayZ);
          px = lerp(it.x0, it.x1, u);
          pz = lerp(it.z0, it.z1, u) + curlZ;
          // Hard floor clamp guarantees zero airborne grain ever dips below wok bowl inner wall!
          py = Math.max(wokBowlY(Math.hypot(px, pz)) + 0.030, lerp(it.y0, it.y1, u) + Math.max(0, arcLift));
          rx += it.wx * ft;
          ry += it.wy * ft;
          rz += it.wz * ft;
        } else if (ft >= T) {
          const landDt = ft - T;
          const bounce = Math.exp(-landDt * 12.0) * Math.abs(Math.sin(landDt * 24.0)) * 0.025 * tossAmp;
          px = it.x1;
          pz = it.z1;
          py = it.y1 + bounce;
          rx += it.wx * T;
          ry += it.wy * T;
          rz += it.wz * T;
        }
      } else if (wetBubbleTime !== null) {
        py += Math.sin(wetBubbleTime * 4.8 + it.wetJitter) * 0.003;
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
// 6. Oil Mist Aerosol + Pyrolysis Flash Sparks + Lush Wok Hei Smoke Plumes
// ---------------------------------------------------------------------------
export function makeOilMistAndPyrolysis({ count = 135, seed = 211 } = {}) {
  const group = new THREE.Group();
  const r = rng(seed);
  const dummy = new THREE.Object3D();

  // Jewel-like golden glistening oil micro-droplets
  const dropGeo = new THREE.SphereGeometry(0.012, 12, 10);
  const dropMat = new THREE.MeshPhysicalMaterial({
    color: 0xffc84c,
    emissive: 0xaa5508,
    emissiveIntensity: 0.35,
    roughness: 0.08,
    metalness: 0.12,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.94,
  });
  const drops = new THREE.InstancedMesh(dropGeo, dropMat, count);
  group.add(drops);

  // Subtle amber pyrolysis flash puffs (never blinding white!)
  const glowTex = glowTexture('rgba(255,212,110,0.85)', 'rgba(255,112,18,0.42)');
  const flashSprites = [];
  for (let i = 0; i < 20; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    sp.userData = {
      x: (r() - 0.5) * 0.44,
      y: 0.24 + r() * 0.38,
      z: (r() - 0.5) * 0.30,
      delay: r() * 0.22,
      size: 0.12 + r() * 0.14,
    };
    group.add(sp);
    flashSprites.push(sp);
  }

  // Lush billowing translucent warm Wok Hei smoke plumes (unmistakably visible in Shot 14!)
  const smTex = smokeTexture(true);
  const smokeSprites = [];
  for (let i = 0; i < 26; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: smTex, color: 0xe6dac8, transparent: true, opacity: 0, depthWrite: false })
    );
    sp.userData = {
      phase: r(),
      x0: (r() - 0.5) * 0.42,
      z0: (r() - 0.5) * 0.26,
      speed: 0.32 + r() * 0.22,
      swirl: (r() - 0.5) * 0.22,
      size: 0.36 + r() * 0.34,
    };
    group.add(sp);
    smokeSprites.push(sp);
  }

  const dropData = Array.from({ length: count }, () => ({
    x0: (r() - 0.5) * 0.42,
    y0: 0.18 + r() * 0.10,
    z0: (r() - 0.5) * 0.28,
    vx: (r() - 0.5) * 0.26,
    vy: 0.45 + r() * 0.48,
    vz: (r() - 0.5) * 0.20,
    rad: 0.72 + r() * 1.15,
    seed: r(),
  }));

  return {
    group,
    update(t, { mistProgress = 0, flashProgress = 0, smokeIntensity = 0 } = {}) {
      for (let i = 0; i < count; i++) {
        const d = dropData[i];
        const u = clamp(mistProgress + d.seed * 0.14 - 0.07, 0, 1);
        if (mistProgress <= 0.001) {
          dummy.scale.setScalar(0.0001);
        } else {
          const vanish = 1 - smooth(clamp(flashProgress * 1.25 - d.seed * 0.35, 0, 1));
          const s = d.rad * vanish * smooth(Math.min(1, u * 4));
          dummy.position.set(
            d.x0 + d.vx * u + Math.sin(t * 5 + d.seed * 12) * 0.012,
            d.y0 + d.vy * u - 0.12 * u * u,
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
          const sc = sp.userData.size * (0.55 + p * 1.3);
          sp.scale.set(sc, sc, 1);
          sp.material.opacity = Math.sin(Math.PI * p) * 0.42;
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
          0.22 + u * 1.15,
          sp.userData.z0 + Math.cos(u * 3.5 + sp.userData.phase * 8) * sp.userData.swirl * 0.6
        );
        const sc = sp.userData.size * (0.72 + u * 1.55);
        sp.scale.set(sc, sc, 1);
        sp.material.opacity = Math.sin(Math.PI * u) * 0.48 * smokeIntensity;
      }
    },
  };
}

// ---------------------------------------------------------------------------
// 7. Organic Non-Blowout Flame Plume (rear-rim curved tongues + round soft embers!)
// ---------------------------------------------------------------------------
export function makeFlamePlume() {
  const group = new THREE.Group();
  const mats = [];

  // Placed around REAR/SIDES of wok rim so front golden rice & seasoned steel always stay razor-sharp!
  const sheetConfigs = [
    { w: 0.48, h: 0.72, r: 0.30, a: Math.PI * 1.18, tilt: -0.22 },
    { w: 0.54, h: 0.86, r: 0.28, a: Math.PI * 1.48, tilt: -0.18 },
    { w: 0.52, h: 0.82, r: 0.29, a: Math.PI * 1.78, tilt: -0.24 },
    { w: 0.44, h: 0.68, r: 0.32, a: Math.PI * 0.85, tilt: -0.20 },
    { w: 0.46, h: 0.74, r: 0.31, a: Math.PI * 0.12, tilt: -0.16 },
    { w: 0.58, h: 0.92, r: 0.14, a: Math.PI * 1.52, tilt: -0.10 },
  ];

  sheetConfigs.forEach((cfg, idx) => {
    const geo = new THREE.PlaneGeometry(cfg.w, cfg.h, 8, 12);
    geo.translate(0, cfg.h * 0.46, 0);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i);
      const vy = p.getY(i);
      p.setZ(i, -vx * vx * 0.95 + Math.sin(vy * 3.0) * 0.03);
    }
    geo.computeVertexNormals();
    const mat = makeFlameMaterial(idx * 2.31);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(Math.cos(cfg.a) * cfg.r, 0.10, Math.sin(cfg.a) * cfg.r);
    mesh.rotation.y = -cfg.a + Math.PI / 2;
    mesh.rotation.x = cfg.tilt;
    group.add(mesh);
    mats.push(mat);
  });

  // Soft amber radial glow sprite tucked behind rice (never clips white!)
  const coreTex = glowTexture('rgba(255,196,95,0.65)', 'rgba(255,98,18,0.28)');
  const coreSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: coreTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  coreSprite.position.set(0, 0.32, -0.12);
  coreSprite.scale.set(0.95, 0.85, 1);
  group.add(coreSprite);

  // Soft ROUND glowing spark embers (zero square pixel confetti!)
  const embCount = 42;
  const embGeo = new THREE.BufferGeometry();
  const embPos = new Float32Array(embCount * 3);
  const r = rng(409);
  const embMeta = Array.from({ length: embCount }, () => ({
    x0: (r() - 0.5) * 0.52,
    z0: -0.05 + (r() - 0.5) * 0.38,
    phase: r(),
    speed: 0.52 + r() * 0.60,
    swirl: 0.05 + r() * 0.12,
  }));
  embGeo.setAttribute('position', new THREE.BufferAttribute(embPos, 3));
  const embMat = new THREE.PointsMaterial({
    map: emberDotTexture(),
    size: 0.042,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const embers = new THREE.Points(embGeo, embMat);
  group.add(embers);

  // Warm controlled point light (gives golden flame bounce on wok & rice without white-out!)
  const fireLight = new THREE.PointLight(0xff8a24, 0, 3.6, 2.0);
  fireLight.position.set(0, 0.44, 0.14);
  group.add(fireLight);

  return {
    group,
    fireLight,
    update(t, intensity = 1.0) {
      const k = clamp(intensity, 0, 1.35);
      for (const m of mats) {
        m.uniforms.uTime.value = t;
        m.uniforms.uIntensity.value = k;
      }
      const fl = 0.88 + 0.14 * Math.sin(t * 28.0) + 0.06 * Math.sin(t * 51.0);
      coreSprite.material.opacity = clamp(k * 0.36 * fl, 0, 0.52);
      coreSprite.scale.set(0.88 + k * 0.22, 0.72 + k * 0.26, 1);
      fireLight.intensity = 1.75 * k * fl;

      embMat.opacity = clamp(k * 0.88, 0, 0.95);
      const attr = embGeo.attributes.position;
      for (let i = 0; i < embCount; i++) {
        const em = embMeta[i];
        const u = (em.phase + t * em.speed) % 1;
        attr.setXYZ(
          i,
          em.x0 + Math.sin(u * 8.0 + em.phase * 14) * em.swirl,
          0.16 + u * 1.02 * Math.max(0.5, k),
          em.z0 + Math.cos(u * 6.5 + em.phase * 10) * em.swirl
        );
      }
      attr.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------------------
// 8. Breakdown Exploded 5-Layer Heat Reaction Stack (scaled cleanly so 0% left-edge crop & 0 black crush!)
// ---------------------------------------------------------------------------
export function makeBreakdownStack() {
  const root = new THREE.Group();
  const layers = [];
  const R = 0.90; // fits 100% uncropped in left column x≈95..465px!

  const disc = (radius, height, mat) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.02, height, 64), mat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  // Layer 5 (bottom): Kompor Jet (>300°C) — readable gunmetal body + vivid burner ports!
  const lBurner = new THREE.Group();
  {
    const bt = burnerDiscTexture();
    lBurner.add(disc(R, 0.14, new THREE.MeshStandardMaterial({ color: 0x4c586a, metalness: 0.55, roughness: 0.42 })));
    const face = new THREE.Mesh(new THREE.CircleGeometry(R * 0.95, 64), new THREE.MeshBasicMaterial({ map: bt }));
    face.rotation.x = -Math.PI / 2;
    face.position.y = 0.072;
    lBurner.add(face);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(R * 0.80, 0.036, 16, 64),
      new THREE.MeshStandardMaterial({ color: 0xff4b4b, emissive: 0xff4b4b, emissiveIntensity: 0.72, roughness: 0.3 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.082;
    lBurner.add(ring);
  }
  root.add(lBurner);

  // Layer 4: Baja Karbon Wok Cross-Section — lifted brushed slate steel (ZERO black crush!)
  const lSteel = new THREE.Group();
  {
    const wt = wokTextures(42);
    lSteel.add(disc(R * 1.03, 0.11, new THREE.MeshStandardMaterial({
      color: 0xaab7c9,
      map: wt.color,
      roughnessMap: wt.rough,
      metalness: 0.55,
      roughness: 0.34,
    })));
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(R * 1.03, 0.026, 12, 64),
      new THREE.MeshStandardMaterial({ color: 0xd4dde8, metalness: 0.72, roughness: 0.28 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.045;
    lSteel.add(rim);
  }
  root.add(lSteel);

  // Layer 3: Reaksi Maillard (140-165°C) with tapered toasted rice grains
  const lMaillard = new THREE.Group();
  {
    const mt = maillardDiscTexture(51);
    lMaillard.add(disc(R * 0.96, 0.10, new THREE.MeshStandardMaterial({ color: 0xb36426, roughness: 0.44 })));
    const top = new THREE.Mesh(
      new THREE.CircleGeometry(R * 0.94, 64),
      new THREE.MeshStandardMaterial({ map: mt, emissive: 0xd46a18, emissiveIntensity: 0.24, roughness: 0.40 })
    );
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.052;
    lMaillard.add(top);
    const gGeo = new THREE.SphereGeometry(0.024, 8, 6);
    gGeo.scale(0.85, 2.0, 0.72);
    const gMat = new THREE.MeshStandardMaterial({ color: 0xeac274, roughness: 0.46 });
    const r = rng(88);
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(gGeo, gMat);
      const rad = 0.16 + r() * 0.58;
      const a = r() * Math.PI * 2;
      m.position.set(Math.cos(a) * rad, 0.072, Math.sin(a) * rad);
      m.rotation.set(Math.PI / 2, 0, r() * Math.PI);
      lMaillard.add(m);
    }
  }
  root.add(lMaillard);

  // Layer 2: Karamelisasi (160-180°C)
  const lCaramel = new THREE.Group();
  {
    const ct = caramelDiscTexture(67);
    lCaramel.add(disc(R * 0.93, 0.07, new THREE.MeshPhysicalMaterial({
      color: 0x38e8ff,
      transparent: true,
      opacity: 0.34,
      roughness: 0.16,
      clearcoat: 1.0,
    })));
    const top = new THREE.Mesh(
      new THREE.CircleGeometry(R * 0.90, 64),
      new THREE.MeshBasicMaterial({ map: ct, transparent: true, opacity: 0.94 })
    );
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.038;
    lCaramel.add(top);
    const edge = new THREE.Mesh(
      new THREE.TorusGeometry(R * 0.93, 0.018, 12, 64),
      new THREE.MeshBasicMaterial({ color: 0x38e8ff })
    );
    edge.rotation.x = Math.PI / 2;
    edge.position.y = 0.035;
    lCaramel.add(edge);
  }
  root.add(lCaramel);

  // Layer 1 (top): Pirolisis Minyak / Wok Hei
  const lOil = new THREE.Group();
  {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(R * 0.85, 0.022, 12, 64),
      new THREE.MeshBasicMaterial({ color: 0xffd147, transparent: true, opacity: 0.85 })
    );
    halo.rotation.x = Math.PI / 2;
    lOil.add(halo);
    const r = rng(99);
    const dGeo = new THREE.SphereGeometry(0.052, 14, 10);
    const dMat = new THREE.MeshStandardMaterial({
      color: 0xffd147,
      emissive: 0xff8c1a,
      emissiveIntensity: 0.65,
      roughness: 0.14,
    });
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(dGeo, dMat);
      const rad = r() * R * 0.72;
      const a = r() * Math.PI * 2;
      m.position.set(Math.cos(a) * rad, (r() - 0.5) * 0.12, Math.sin(a) * rad);
      m.scale.setScalar(0.6 + r() * 0.85);
      lOil.add(m);
    }
    const gTex = glowTexture('rgba(255,216,130,0.68)', 'rgba(255,120,20,0.28)');
    const flare = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: gTex, transparent: true, opacity: 0.52, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    flare.scale.set(1.85, 0.95, 1);
    flare.position.y = 0.04;
    lOil.add(flare);
  }
  root.add(lOil);

  layers.push(
    { grp: lOil,      y0: 0.40, y1: 2.86, anchor: [R * 0.85, 0.00, 0.0], color: '#FFD147' },
    { grp: lCaramel,  y0: 0.28, y1: 2.10, anchor: [R * 0.93, 0.03, 0.0], color: '#38E8FF' },
    { grp: lMaillard, y0: 0.18, y1: 1.36, anchor: [R * 0.96, 0.04, 0.0], color: '#FF9E44' },
    { grp: lSteel,    y0: 0.08, y1: 0.62, anchor: [R * 1.03, 0.04, 0.0], color: '#B8C7DC' },
    { grp: lBurner,   y0: -0.05, y1: -0.14, anchor: [R * 1.00, 0.04, 0.0], color: '#FF4B4B' }
  );

  return { root, layers };
}
