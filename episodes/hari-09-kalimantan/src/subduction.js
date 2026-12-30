// Hero 3D Tectonic Subduction Cross-Section Diorama v2 (Museum-Grade Geological Sculpting!)
// Upgrades over v1:
// - Flush organic molten magma pocket embedded inside mantle wedge (NO floating balloon sphere!)
// - Multi-layered ancient crystalline Kraton Sundaland keel with metamorphic gneiss banding, engraved plaque,
//   frost-cyan shield boundary, and lush Kalimantan jungle canopy on top!
// - Diegetic ">500 KM" cyan caliper bridge badge right above the Java Sea!
// - Real jagged tectonic fracture cracks & diegetic "MERATUS" / "TARAKAN" surface markers!
// - Subtle contact-hardening warm rim light + cool slate-blue studio backdrop (ZERO crushed blacks!).

import * as THREE from 'three';
import { canvas, clamp, lerp, smooth, easeOutBack, rng } from './voxkit.js';

function makeRockTexture(textureFn, baseHex, veinHex, accentHex, seed, strata = false) {
  const r = rng(seed);
  const cv = canvas(512, 512, (g, w, h) => {
    g.fillStyle = baseHex;
    g.fillRect(0, 0, w, h);

    if (strata) {
      for (let y = 0; y < h; y += 14) {
        const bandH = 6 + r() * 16;
        g.fillStyle = r() > 0.48 ? 'rgba(255,235,210,0.08)' : 'rgba(18,12,10,0.14)';
        g.fillRect(0, y, w, bandH);
      }
    }

    for (let i = 0; i < 4800; i++) {
      const x = r() * w;
      const y = r() * h;
      const s = 1 + r() * 4.0;
      g.fillStyle = r() > 0.5 ? veinHex : accentHex;
      g.globalAlpha = 0.08 + r() * 0.25;
      g.fillRect(x, y, s, s * (strata ? 0.6 : 1.0));
    }

    g.globalAlpha = 0.26;
    for (let i = 0; i < 40; i++) {
      g.strokeStyle = i % 3 === 0 ? accentHex : veinHex;
      g.lineWidth = 1.2 + r() * 2.4;
      g.beginPath();
      let px = r() * w;
      let py = r() * h;
      g.moveTo(px, py);
      const segs = 3 + Math.floor(r() * 4);
      for (let k = 0; k < segs; k++) {
        px += (r() - 0.5) * 95;
        py += (r() - 0.5) * (strata ? 24 : 85);
        g.lineTo(px, py);
      }
      g.stroke();
    }
    g.globalAlpha = 1;
  });
  const tex = textureFn(cv, true);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1.5);
  return tex;
}

function makeKratonFaceTexture(textureFn) {
  const r = rng(404);
  const cv = canvas(1024, 1024, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0.0, '#637a8d');
    gr.addColorStop(0.32, '#4d6578');
    gr.addColorStop(0.68, '#3b5368');
    gr.addColorStop(1.0, '#2a4154');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);

    // Ancient folded metamorphic gneiss bands
    for (let b = 0; b < 18; b++) {
      const y0 = 60 + b * 52;
      g.strokeStyle = b % 2 === 0 ? 'rgba(170,224,248,0.16)' : 'rgba(20,34,48,0.28)';
      g.lineWidth = 14 + r() * 16;
      g.beginPath();
      for (let x = 0; x <= w; x += 32) {
        const y = y0 + Math.sin(x * 0.008 + b * 0.7) * 20 + Math.cos(x * 0.017 - b) * 9;
        if (x === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }

    // Crystalline quartz & mica facets
    for (let i = 0; i < 6000; i++) {
      const x = r() * w;
      const y = r() * h;
      const sz = 1.5 + r() * 4.5;
      g.fillStyle = r() > 0.62 ? '#c9ecfa' : r() > 0.35 ? '#7ea3bc' : '#1b2c3a';
      g.globalAlpha = 0.08 + r() * 0.24;
      g.fillRect(x, y, sz, sz);
    }

    // Subtle geometric tectonic fracture network
    g.globalAlpha = 0.30;
    for (let i = 0; i < 24; i++) {
      g.strokeStyle = i % 2 === 0 ? '#9beaff' : '#1c2b38';
      g.lineWidth = 2.0;
      g.beginPath();
      let px = r() * w, py = r() * h;
      g.moveTo(px, py);
      for (let s = 0; s < 4; s++) {
        px += (r() - 0.5) * 160;
        py += (r() - 0.5) * 140;
        g.lineTo(px, py);
      }
      g.stroke();
    }
    g.globalAlpha = 1;

    // Engraved museum geological label inside the block!
    g.fillStyle = 'rgba(14, 28, 40, 0.58)';
    g.fillRect(140, 380, 744, 210);
    g.strokeStyle = 'rgba(99, 240, 255, 0.72)';
    g.lineWidth = 6;
    g.strokeRect(140, 380, 744, 210);

    g.fillStyle = '#ffd426';
    g.font = '800 58px "Montserrat", sans-serif';
    g.textAlign = 'center';
    g.fillText('KRATON SUNDALAND', w / 2, 468);

    g.fillStyle = '#8ef5ff';
    g.font = '700 32px "JB", monospace';
    g.fillText('BENUA PURBA · DINGIN · TEBAL', w / 2, 534);
  });
  return textureFn(cv, true);
}

function makeMagmaPocketTexture(textureFn) {
  const r = rng(808);
  const cv = canvas(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    // Soft organic teardrop mantle melting zone (alpha-feathered edges!)
    const gr = g.createRadialGradient(w * 0.50, h * 0.56, 18, w * 0.50, h * 0.54, w * 0.44);
    gr.addColorStop(0.0, 'rgba(255, 240, 128, 1.0)');
    gr.addColorStop(0.28, 'rgba(255, 134, 24, 0.96)');
    gr.addColorStop(0.60, 'rgba(218, 48, 12, 0.85)');
    gr.addColorStop(0.84, 'rgba(120, 22, 8, 0.32)');
    gr.addColorStop(1.0, 'rgba(90, 16, 8, 0.0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(w * 0.50, h * 0.04);
    g.bezierCurveTo(w * 0.72, h * 0.24, w * 0.94, h * 0.54, w * 0.78, h * 0.82);
    g.bezierCurveTo(w * 0.62, h * 0.98, w * 0.34, h * 0.96, w * 0.20, h * 0.76);
    g.bezierCurveTo(w * 0.06, h * 0.50, w * 0.30, h * 0.22, w * 0.50, h * 0.04);
    g.closePath();
    g.fill();

    // Hot convective magma filaments
    for (let i = 0; i < 20; i++) {
      g.strokeStyle = i % 2 === 0 ? 'rgba(255, 248, 168, 0.68)' : 'rgba(255, 110, 18, 0.52)';
      g.lineWidth = 4 + r() * 8;
      g.beginPath();
      const x0 = w * (0.28 + r() * 0.44);
      const y0 = h * (0.72 + r() * 0.14);
      g.moveTo(x0, y0);
      g.bezierCurveTo(x0 + (r() - 0.5) * 90, h * 0.52, w * 0.5 + (r() - 0.5) * 80, h * 0.32, w * 0.5 + (r() - 0.5) * 28, h * 0.12);
      g.stroke();
    }
  });
  return textureFn(cv, true);
}

function makeDepthRulerTexture(textureFn) {
  const cv = canvas(256, 768, (g, w, h) => {
    g.fillStyle = 'rgba(14, 28, 42, 0.92)';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#38e8ff';
    g.lineWidth = 6;
    g.strokeRect(4, 4, w - 8, h - 8);

    g.fillStyle = '#38e8ff';
    g.font = '700 26px "JB", monospace';
    g.textAlign = 'center';
    g.fillText('KEDALAMAN', w / 2, 48);

    const marks = [
      { y: 96, label: '0 KM' },
      { y: 244, label: '40 KM' },
      { y: 392, label: '80 KM' },
      { y: 540, label: '120 KM' },
      { y: 688, label: '160 KM' },
    ];
    for (const m of marks) {
      g.fillStyle = m.label === '120 KM' ? '#ff5c4b' : '#ffd426';
      g.fillRect(16, m.y - 4, 58, 8);
      g.fillStyle = m.label === '120 KM' ? '#ff9182' : '#f6efe0';
      g.font = '800 35px "InterTight", sans-serif';
      g.textAlign = 'left';
      g.fillText(m.label, 84, m.y + 12);
    }
    g.fillStyle = 'rgba(255,255,255,0.48)';
    for (let y = 96; y <= 688; y += 37) {
      g.fillRect(16, y - 1, 26, 2);
    }
  });
  return textureFn(cv, true);
}

function makeLabelTagTexture(textureFn, text, bg = '#12283a', fg = '#ffd426', border = '#38e8ff') {
  const cv = canvas(512, 128, (g, w, h) => {
    g.fillStyle = bg;
    g.beginPath();
    g.roundRect(6, 6, w - 12, h - 12, 20);
    g.fill();
    g.strokeStyle = border;
    g.lineWidth = 8;
    g.stroke();
    g.fillStyle = fg;
    g.font = '800 50px "Montserrat", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 2);
  });
  return textureFn(cv, true);
}

function makeBackdropTexture(textureFn) {
  const cv = canvas(1024, 1024, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0.0, '#2a4f6d');
    gr.addColorStop(0.38, '#3b6484');
    gr.addColorStop(0.72, '#27445d');
    gr.addColorStop(1.0, '#182c3e');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);

    const rad = g.createRadialGradient(w * 0.5, h * 0.44, 40, w * 0.5, h * 0.44, w * 0.58);
    rad.addColorStop(0, 'rgba(255, 224, 178, 0.22)');
    rad.addColorStop(0.55, 'rgba(130, 195, 220, 0.08)');
    rad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = rad;
    g.fillRect(0, 0, w, h);

    g.strokeStyle = 'rgba(220, 240, 255, 0.06)';
    g.lineWidth = 1.5;
    for (let x = 0; x <= w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y <= h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  });
  return textureFn(cv, true);
}

function buildSlabCurvePoints() {
  return [
    new THREE.Vector2(-6.10, -0.36),
    new THREE.Vector2(-4.40, -0.36),
    new THREE.Vector2(-3.05, -0.40),
    new THREE.Vector2(-2.22, -0.58),
    new THREE.Vector2(-1.45, -1.25),
    new THREE.Vector2(-0.72, -2.08),
    new THREE.Vector2(-0.08, -2.95),
    new THREE.Vector2(0.42, -3.72),
  ];
}

function buildThickRibbonShape(centerPts, thickness) {
  const top = [], bot = [];
  for (let i = 0; i < centerPts.length; i++) {
    const pPrev = centerPts[Math.max(0, i - 1)];
    const pNext = centerPts[Math.min(centerPts.length - 1, i + 1)];
    const tx = pNext.x - pPrev.x;
    const ty = pNext.y - pPrev.y;
    const len = Math.hypot(tx, ty) || 1;
    const nx = -ty / len, ny = tx / len;
    top.push(new THREE.Vector2(centerPts[i].x + nx * (thickness * 0.45), centerPts[i].y + ny * (thickness * 0.45)));
    bot.push(new THREE.Vector2(centerPts[i].x - nx * (thickness * 0.55), centerPts[i].y - ny * (thickness * 0.55)));
  }
  const shape = new THREE.Shape();
  shape.moveTo(top[0].x, top[0].y);
  for (let i = 1; i < top.length; i++) shape.lineTo(top[i].x, top[i].y);
  for (let i = bot.length - 1; i >= 0; i--) shape.lineTo(bot[i].x, bot[i].y);
  shape.closePath();
  return shape;
}

export function createSubductionDiorama(textureFn) {
  const root = new THREE.Group();
  root.visible = false;

  // Atmospheric studio backdrop + grounded pedestal floor
  const bgPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(52, 32),
    new THREE.MeshBasicMaterial({ map: makeBackdropTexture(textureFn), depthWrite: false })
  );
  bgPlane.position.set(0.5, -0.5, -10.5);
  root.add(bgPlane);

  const floorPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 22),
    new THREE.MeshStandardMaterial({ color: '#1b3144', roughness: 0.92, metalness: 0.05 })
  );
  floorPlane.rotation.x = -Math.PI / 2;
  floorPlane.position.set(0.5, -4.35, 0);
  floorPlane.receiveShadow = true;
  root.add(floorPlane);

  // Balanced editorial 3-point lighting (warm key, cool rim, soft hemisphere!)
  const sunKey = new THREE.DirectionalLight('#fff2df', 2.45);
  sunKey.position.set(-5.5, 9.5, 10.5);
  sunKey.castShadow = true;
  sunKey.shadow.mapSize.set(2048, 2048);
  sunKey.shadow.camera.left = -9; sunKey.shadow.camera.right = 9;
  sunKey.shadow.camera.top = 7; sunKey.shadow.camera.bottom = -7;
  root.add(sunKey);

  const rimCool = new THREE.DirectionalLight('#9ad8ff', 1.45);
  rimCool.position.set(8.5, 5.0, -5.0);
  root.add(rimCool);

  root.add(new THREE.HemisphereLight('#d6ecff', '#5f3a28', 1.0));

  const magmaLight = new THREE.PointLight('#ff7722', 0, 8.5, 1.5);
  magmaLight.position.set(-0.65, -1.25, 2.0);
  root.add(magmaLight);

  // Subtle side-fill cool light (no giant round blob in middle of craton!)
  const kratonLight = new THREE.DirectionalLight('#7befff', 0.0);
  kratonLight.position.set(2.0, -1.5, 7.0);
  root.add(kratonLight);

  const mantleTex = makeRockTexture(textureFn, '#6d3524', '#a8512c', '#3d1c13', 11, true);
  const basaltTex = makeRockTexture(textureFn, '#2d4759', '#4f7a96', '#1c2c38', 22, true);
  const crustTex = makeRockTexture(textureFn, '#8c7d65', '#c2b398', '#564c3d', 33, true);
  const kratonFaceTex = makeKratonFaceTexture(textureFn);

  const DEPTH = 2.60;
  const Z0 = -DEPTH / 2;

  // 1. Deep Mantle / Asthenosphere Backing Block
  const mantleBlock = new THREE.Mesh(
    new THREE.BoxGeometry(12.6, 3.85, DEPTH - 0.14),
    new THREE.MeshStandardMaterial({ map: mantleTex, roughness: 0.90, metalness: 0.04, emissive: '#3a1409', emissiveIntensity: 0.42 })
  );
  mantleBlock.position.set(0.20, -2.28, -0.05);
  mantleBlock.receiveShadow = true;
  root.add(mantleBlock);

  // 2. Indo-Australian Oceanic Lithosphere Slab
  const slabCenter = buildSlabCurvePoints();
  const slabGeo = new THREE.ExtrudeGeometry(buildThickRibbonShape(slabCenter, 0.56), {
    depth: DEPTH + 0.06, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2, curveSegments: 24,
  });
  slabGeo.translate(0, 0, Z0 - 0.03);
  const slabMesh = new THREE.Mesh(
    slabGeo,
    new THREE.MeshStandardMaterial({ map: basaltTex, roughness: 0.66, metalness: 0.14, emissive: '#112c40', emissiveIntensity: 0.35 })
  );
  slabMesh.castShadow = slabMesh.receiveShadow = true;
  root.add(slabMesh);

  // Hydrated basalt top crust edge
  const wetGeo = new THREE.ExtrudeGeometry(
    buildThickRibbonShape(slabCenter.map((p) => new THREE.Vector2(p.x, p.y + 0.19)), 0.16),
    { depth: DEPTH + 0.08, bevelEnabled: false, curveSegments: 20 }
  );
  wetGeo.translate(0, 0, Z0 - 0.04);
  root.add(new THREE.Mesh(wetGeo, new THREE.MeshStandardMaterial({ color: '#45a0c4', roughness: 0.45, emissive: '#1a7ca3', emissiveIntensity: 0.52 })));

  // Animated subduction chevrons
  const chevCurve = new THREE.CatmullRomCurve3(slabCenter.map((p) => new THREE.Vector3(p.x, p.y, DEPTH / 2 + 0.08)));
  const chevShape = new THREE.Shape();
  chevShape.moveTo(0.16, 0); chevShape.lineTo(-0.11, 0.14); chevShape.lineTo(-0.04, 0); chevShape.lineTo(-0.11, -0.14); chevShape.closePath();
  const chevGeo = new THREE.ShapeGeometry(chevShape);
  const chevrons = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(chevGeo, new THREE.MeshBasicMaterial({ color: '#ffd426', transparent: true, opacity: 0.92, side: THREE.DoubleSide }));
    root.add(m);
    chevrons.push(m);
  }

  // 3. Sunda Continental Shelf & Island Crust
  const sundaShape = new THREE.Shape();
  sundaShape.moveTo(-2.15, -0.35);
  sundaShape.lineTo(-1.82, 0.18);
  sundaShape.lineTo(-1.20, 0.28);
  sundaShape.lineTo(-0.05, 0.28);
  sundaShape.lineTo(0.42, 0.06);
  sundaShape.lineTo(0.75, -0.14);
  sundaShape.lineTo(2.70, -0.14);
  sundaShape.lineTo(2.85, 0.16);
  sundaShape.lineTo(6.35, 0.16);
  sundaShape.lineTo(6.35, -0.68);
  sundaShape.lineTo(-1.60, -0.68);
  sundaShape.lineTo(-2.15, -0.35);
  sundaShape.closePath();
  const sundaGeo = new THREE.ExtrudeGeometry(sundaShape, { depth: DEPTH, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.02, bevelSegments: 2 });
  sundaGeo.translate(0, 0, Z0);
  const sundaMat = new THREE.MeshStandardMaterial({ map: crustTex, roughness: 0.85, metalness: 0.05, transparent: true, opacity: 1.0 });
  const sundaCrust = new THREE.Mesh(sundaGeo, sundaMat);
  sundaCrust.castShadow = sundaCrust.receiveShadow = true;
  root.add(sundaCrust);

  // Tropical green caps for Java/Sumatra & Kalimantan + tiny stylized jungle tree clusters on Borneo!
  const javaGrass = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.13, DEPTH + 0.02), new THREE.MeshStandardMaterial({ color: '#4c7b4a', roughness: 0.88 }));
  javaGrass.position.set(-0.62, 0.28, 0); javaGrass.receiveShadow = true;
  root.add(javaGrass);

  const kalGrassMat = new THREE.MeshStandardMaterial({ color: '#3b7352', roughness: 0.86, transparent: true, opacity: 1.0 });
  const kalGrass = new THREE.Mesh(new THREE.BoxGeometry(3.60, 0.14, DEPTH + 0.04), kalGrassMat);
  kalGrass.position.set(4.56, 0.17, 0); kalGrass.receiveShadow = true;
  root.add(kalGrass);

  // Tactile low-poly Borneo rainforest clusters on top of Kalimantan crust
  const treeRng = rng(515);
  const treeMat = new THREE.MeshStandardMaterial({ color: '#2b5e3f', roughness: 0.85 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c402c', roughness: 0.9 });
  const treeGroup = new THREE.Group();
  for (let i = 0; i < 16; i++) {
    const tx = 3.05 + treeRng() * 3.05;
    const tz = (treeRng() - 0.5) * 1.95;
    const h = 0.24 + treeRng() * 0.20;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, h * 0.6, 6), trunkMat);
    trunk.position.set(tx, 0.24 + h * 0.28, tz);
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14 + treeRng() * 0.08, 0), treeMat);
    crown.position.set(tx, 0.24 + h * 0.72, tz);
    crown.castShadow = true;
    treeGroup.add(trunk, crown);
  }
  root.add(treeGroup);

  // 4. Translucent Ocean Water (Indian Ocean + Java Sea)
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#2d8bb0', roughness: 0.22, metalness: 0.12, transparent: true, opacity: 0.68, emissive: '#0e3c54', emissiveIntensity: 0.30,
  });
  const oceanShape = new THREE.Shape();
  oceanShape.moveTo(-6.10, 0.04); oceanShape.lineTo(-1.82, 0.04); oceanShape.lineTo(-2.15, -0.35);
  oceanShape.lineTo(-2.45, -0.52); oceanShape.lineTo(-3.20, -0.22); oceanShape.lineTo(-6.10, -0.18); oceanShape.closePath();
  const indianGeo = new THREE.ExtrudeGeometry(oceanShape, { depth: DEPTH + 0.02, bevelEnabled: false });
  indianGeo.translate(0, 0, Z0 - 0.01);
  root.add(new THREE.Mesh(indianGeo, waterMat));
  const javaSea = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.20, DEPTH + 0.01), waterMat);
  javaSea.position.set(1.58, -0.05, 0);
  root.add(javaSea);

  // Surface waves
  const waveDots = [];
  const waveMat = new THREE.MeshBasicMaterial({ color: '#a8edff', transparent: true, opacity: 0.58 });
  for (let i = 0; i < 16; i++) {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.035, 0.06), waveMat);
    const xBase = i < 10 ? -5.8 + i * 0.40 : 0.65 + (i - 10) * 0.36;
    seg.position.set(xBase, 0.065, DEPTH / 2 + 0.02);
    seg.userData = { xBase, phase: i * 0.9 };
    root.add(seg);
    waveDots.push(seg);
  }

  // 5. Stratovolcano Cones on Java/Sumatra
  const coneMat = new THREE.MeshStandardMaterial({ color: '#5c5145', roughness: 0.90 });
  const coneRimMat = new THREE.MeshStandardMaterial({ color: '#e0261c', emissive: '#ff511a', emissiveIntensity: 1.4, roughness: 0.4 });
  const makeCone = (x, z, r, h) => {
    const g = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.20, r, h, 20), coneMat);
    cone.position.y = h / 2; cone.castShadow = cone.receiveShadow = true;
    const lava = new THREE.Mesh(new THREE.SphereGeometry(r * 0.19, 14, 10), coneRimMat.clone());
    lava.scale.set(1, 0.45, 1); lava.position.y = h - 0.02;
    g.add(cone, lava); g.userData.lava = lava;
    g.position.set(x, 0.30, z);
    root.add(g);
    return g;
  };
  const heroVolcano = makeCone(-0.65, 0.48, 0.62, 0.98);
  const subVolc1 = makeCone(-1.38, -0.45, 0.44, 0.68);
  const subVolc2 = makeCone(0.05, -0.35, 0.40, 0.60);

  // Flush ORGANIC molten magma melting pocket embedded cleanly on the mantle wedge wall! (NO balloon!)
  const magmaPocketMat = new THREE.MeshBasicMaterial({
    map: makeMagmaPocketTexture(textureFn),
    transparent: true,
    opacity: 0.0,
    blending: THREE.NormalBlending,
    depthWrite: false,
  });
  const magmaPocket = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.55), magmaPocketMat);
  magmaPocket.position.set(-0.64, -1.35, DEPTH / 2 - 0.09);
  root.add(magmaPocket);

  // Additive inner bright heat glow behind pocket
  const magmaGlowMat = new THREE.MeshBasicMaterial({
    map: makeMagmaPocketTexture(textureFn),
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const magmaGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 1.85), magmaGlowMat);
  magmaGlow.position.set(-0.64, -1.32, DEPTH / 2 - 0.08);
  root.add(magmaGlow);

  // Rising magma conduit straight from mantle wedge -> Hero Java volcano!
  const conduitCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.64, -1.30, DEPTH / 2 - 0.06),
    new THREE.Vector3(-0.56, -0.58, DEPTH / 2 - 0.04),
    new THREE.Vector3(-0.65, 0.14, 0.56),
    new THREE.Vector3(-0.65, 1.24, 0.48),
  ]);
  const conduitMat = new THREE.MeshStandardMaterial({ color: '#ff8a2a', emissive: '#ff5200', emissiveIntensity: 1.5, transparent: true, opacity: 0.0 });
  root.add(new THREE.Mesh(new THREE.TubeGeometry(conduitCurve, 28, 0.072, 10, false), conduitMat));

  // Rising buoyant magma diapir pulses
  const diapirs = [];
  for (let i = 0; i < 8; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.088 + (i % 3) * 0.018, 12, 10), new THREE.MeshBasicMaterial({ color: '#ffe169', transparent: true, opacity: 0 }));
    root.add(d);
    diapirs.push(d);
  }

  // Hydrated slab H2O dehydration bubbles rising straight UP into mantle wedge!
  const h2oBubbles = [];
  const h2oGeo = new THREE.SphereGeometry(0.062, 12, 10);
  const h2oSeed = rng(777);
  for (let i = 0; i < 36; i++) {
    const u = 0.45 + h2oSeed() * 0.33;
    const basePt = chevCurve.getPoint(u);
    const m = new THREE.Mesh(h2oGeo, new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? '#d2fbff' : '#38e8ff', transparent: true, opacity: 0 }));
    m.scale.setScalar(0.60 + h2oSeed() * 0.85);
    m.userData = {
      x0: basePt.x + (h2oSeed() - 0.5) * 0.12,
      y0: basePt.y + 0.12,
      z0: DEPTH / 2 + 0.03 + (h2oSeed() - 0.5) * 0.10,
      speed: 0.45 + h2oSeed() * 0.40,
      phase: h2oSeed(),
      rise: 0.78 + h2oSeed() * 0.62,
    };
    root.add(m);
    h2oBubbles.push(m);
  }

  // Eruption plume smoke puffs & glowing sparks
  const smokePuffs = [];
  const smokeGeo = new THREE.SphereGeometry(0.22, 12, 10);
  const sRng = rng(901);
  for (let i = 0; i < 16; i++) {
    const sm = new THREE.Mesh(smokeGeo, new THREE.MeshStandardMaterial({ color: i % 3 === 0 ? '#ded6cb' : '#b2a89e', roughness: 0.95, transparent: true, opacity: 0 }));
    sm.userData = { phase: i / 16, driftX: (sRng() - 0.35) * 0.75, driftZ: (sRng() - 0.5) * 0.35, maxS: 1.0 + sRng() * 1.1 };
    root.add(sm);
    smokePuffs.push(sm);
  }
  const sparks = [];
  for (let i = 0; i < 18; i++) {
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? '#ffd447' : '#ff6b2b', transparent: true, opacity: 0 }));
    const ang = sRng() * Math.PI * 2;
    sp.userData = { phase: sRng(), vx: Math.cos(ang) * (0.4 + sRng() * 0.7), vz: Math.sin(ang) * (0.3 + sRng() * 0.5), vy: 1.4 + sRng() * 1.2 };
    root.add(sp);
    sparks.push(sp);
  }

  // 6. KRATON SUNDALAND — Sculpted Ancient Crystalline Shield with Engraved Plaque!
  const kratonGroup = new THREE.Group();
  const kratonShape = new THREE.Shape();
  kratonShape.moveTo(2.75, -0.35);
  kratonShape.lineTo(6.30, -0.35);
  kratonShape.lineTo(6.30, -2.55);
  kratonShape.lineTo(5.55, -3.32);
  kratonShape.lineTo(3.75, -3.40);
  kratonShape.lineTo(2.90, -2.42);
  kratonShape.closePath();

  const kratonGeo = new THREE.ExtrudeGeometry(kratonShape, {
    depth: DEPTH + 0.14, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 2,
  });
  kratonGeo.translate(0, 0, Z0 - 0.07);
  // Normalize UVs on front face so engraved plaque sits squarely on the shield face!
  const kMat = new THREE.MeshStandardMaterial({ color: '#456075', roughness: 0.56, metalness: 0.18, emissive: '#0e3346', emissiveIntensity: 0.25 });
  const kratonMesh = new THREE.Mesh(kratonGeo, kMat);
  kratonMesh.castShadow = kratonMesh.receiveShadow = true;
  kratonGroup.add(kratonMesh);

  // Crisp front engraved shield plaque plane flush against Kraton face
  const kratonFacePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.25, 2.55),
    new THREE.MeshBasicMaterial({ map: kratonFaceTex, transparent: true, opacity: 0.96 })
  );
  kratonFacePlane.position.set(4.52, -1.68, DEPTH / 2 + 0.16);
  kratonGroup.add(kratonFacePlane);

  const kratonEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(kratonGeo, 24),
    new THREE.LineBasicMaterial({ color: '#7ef3ff', transparent: true, opacity: 0.65 })
  );
  kratonGroup.add(kratonEdges);

  // Cold crystalline thermal-barrier vertical edge glow bar on southern face facing Java
  const shieldBrace = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 2.45, DEPTH + 0.20),
    new THREE.MeshStandardMaterial({ color: '#38e8ff', emissive: '#1cc8e8', emissiveIntensity: 0.72, transparent: true, opacity: 0.36 })
  );
  shieldBrace.position.set(2.84, -1.55, 0);
  kratonGroup.add(shieldBrace);
  root.add(kratonGroup);

  // 7. Depth Ruler positioned cleanly next to the Java Trench (raised clearly above bottom caption!)
  const ruler = new THREE.Mesh(
    new THREE.PlaneGeometry(0.88, 2.65),
    new THREE.MeshBasicMaterial({ map: makeDepthRulerTexture(textureFn), transparent: true, opacity: 0.96 })
  );
  ruler.position.set(-2.90, -1.68, DEPTH / 2 + 0.18);
  root.add(ruler);

  // 8. Diegetic Caliper Bridge (>500 KM) with crisp 3D tag!
  const calGroup = new THREE.Group();
  const calBarMat = new THREE.MeshBasicMaterial({ color: '#38e8ff', transparent: true, opacity: 1 });
  const calBar = new THREE.Mesh(new THREE.BoxGeometry(1, 0.08, 0.09), calBarMat);
  calBar.position.set(0, 1.05, DEPTH / 2 + 0.24);
  const calTickL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.05, 0.09), calBarMat);
  calTickL.position.set(-2.22, 0.54, DEPTH / 2 + 0.24);
  const calTickR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.05, 0.09), calBarMat);
  calTickR.position.set(4.10, 0.54, DEPTH / 2 + 0.24);
  const calBadgeMat = new THREE.MeshBasicMaterial({ map: makeLabelTagTexture(textureFn, '> 500 KM', '#0d2e42', '#ffd426', '#38e8ff'), transparent: true, opacity: 1 });
  const calBadge = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.52), calBadgeMat);
  calBadge.position.set(0.94, 1.48, DEPTH / 2 + 0.28);
  calGroup.add(calBar, calTickL, calTickR, calBadge);
  const calTickMat = new THREE.MeshBasicMaterial({ color: '#ffd426', transparent: true, opacity: 1 });
  const calTicks = [];
  for (let i = 1; i < 5; i++) {
    const tk = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.32, 0.08), calTickMat);
    tk.position.set(lerp(-2.22, 4.10, i / 5), 1.05, DEPTH / 2 + 0.25);
    calGroup.add(tk);
    calTicks.push(tk);
  }
  root.add(calGroup);

  // 9. Local Active Faults (Sesar Meratus & Sesar Tarakan) with diegetic tags & jagged fracture planes!
  const faultGroup = new THREE.Group();
  const makeFaultPlane = (xPos, tiltZ, height, labelTxt) => {
    const g = new THREE.Group();
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.09, height),
      new THREE.MeshBasicMaterial({ color: '#ffd426', transparent: true, opacity: 0.96, side: THREE.DoubleSide })
    );
    plane.position.set(0, -height / 2 + 0.14, DEPTH / 2 + 0.10);
    g.add(plane);

    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, height, DEPTH + 0.14),
      new THREE.MeshBasicMaterial({ color: '#ff7024', transparent: true, opacity: 0.56 })
    );
    slab.position.set(0, -height / 2 + 0.10, 0);
    g.add(slab);

    const rings = [];
    for (let k = 0; k < 3; k++) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.14, 0.22, 32),
        new THREE.MeshBasicMaterial({ color: k === 0 ? '#ff4b4b' : '#ffd426', side: THREE.DoubleSide, transparent: true, opacity: 0.88 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(0, 0.29 + k * 0.015, 0.22);
      g.add(ring);
      rings.push(ring);
    }

    const tag = new THREE.Mesh(
      new THREE.PlaneGeometry(1.42, 0.36),
      new THREE.MeshBasicMaterial({ map: makeLabelTagTexture(textureFn, labelTxt, '#1f1914', '#ffd426', '#ff4b4b'), transparent: true })
    );
    tag.position.set(0, 0.92, 0.35);
    g.add(tag);

    g.position.set(xPos, 0.10, 0);
    g.rotation.z = tiltZ;
    faultGroup.add(g);
    return { g, rings, plane, slab, tag };
  };
  const meratusFault = makeFaultPlane(3.55, -0.18, 1.38, 'MERATUS');
  const tarakanFault = makeFaultPlane(5.25, 0.16, 1.28, 'TARAKAN');
  root.add(faultGroup);

  // Subtle southern heat deflection arc away from Kraton shield
  const deflectRing = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.68, 36, 1, Math.PI * 0.62, Math.PI * 0.76),
    new THREE.MeshBasicMaterial({ color: '#ff7024', side: THREE.DoubleSide, transparent: true, opacity: 0 })
  );
  deflectRing.position.set(2.30, -1.55, DEPTH / 2 + 0.18);
  root.add(deflectRing);

  // Ambient dust specks
  const dPos = new Float32Array(55 * 3);
  const dRng = rng(1201);
  for (let i = 0; i < 55; i++) {
    dPos[i * 3] = (dRng() - 0.5) * 14 + 0.5;
    dPos[i * 3 + 1] = (dRng() - 0.5) * 7.5;
    dPos[i * 3 + 2] = -2.0 + dRng() * 5.0;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  const dustPts = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: '#d8f2ff', size: 0.055, transparent: true, opacity: 0.34 }));
  root.add(dustPts);

  return {
    root,
    update(t) {
      for (const w of waveDots) {
        w.position.y = 0.068 + Math.sin(t * 2.8 + w.userData.phase) * 0.018;
        w.position.x = w.userData.xBase + Math.sin(t * 1.1 + w.userData.phase) * 0.06;
      }
      dustPts.position.x = Math.sin(t * 0.25) * 0.25;
      dustPts.position.y = Math.cos(t * 0.22) * 0.15;

      chevrons.forEach((m, i) => {
        const u = ((t * 0.18 + i / chevrons.length) % 1 + 1) % 1;
        const p = chevCurve.getPoint(u);
        const tan = chevCurve.getTangent(u);
        m.position.copy(p);
        m.rotation.z = Math.atan2(tan.y, tan.x);
        m.material.opacity = smooth(0.0, 0.08, u) * (1 - smooth(0.88, 1.0, u)) * 0.94;
      });

      const h2oAmt = smooth(11.35, 12.25, t);
      for (const b of h2oBubbles) {
        const cycle = ((t * b.userData.speed + b.userData.phase) % 1 + 1) % 1;
        b.position.set(b.userData.x0 + Math.sin(cycle * 9 + b.userData.phase * 10) * 0.08, b.userData.y0 + cycle * b.userData.rise, b.userData.z0);
        b.material.opacity = h2oAmt * Math.sin(Math.PI * cycle) * 0.94;
        b.visible = b.material.opacity > 0.02;
      }

      // Organic embedded molten mantle wedge pocket!
      const meltAmt = smooth(12.85, 14.35, t);
      const pulseM = 1.0 + 0.06 * Math.sin(t * 6.2);
      magmaPocketMat.opacity = meltAmt * 0.96;
      magmaGlowMat.opacity = meltAmt * (0.48 + 0.16 * Math.sin(t * 5.8));
      magmaPocket.scale.set(lerp(0.65, 1.08, meltAmt) * pulseM, lerp(0.55, 1.06, meltAmt) * pulseM, 1);
      magmaGlow.scale.set(lerp(0.65, 1.15, meltAmt) * pulseM, lerp(0.55, 1.15, meltAmt) * pulseM, 1);
      magmaLight.intensity = meltAmt * (4.5 + 1.1 * Math.sin(t * 6.0));

      const conduitAmt = smooth(13.85, 14.85, t);
      conduitMat.opacity = conduitAmt * 0.94;
      conduitMat.emissiveIntensity = 1.2 + 0.55 * Math.sin(t * 8.0);

      diapirs.forEach((d, i) => {
        const u = ((t * 0.55 + i / diapirs.length) % 1 + 1) % 1;
        d.position.copy(conduitCurve.getPoint(u));
        d.position.z += 0.03;
        d.material.opacity = conduitAmt * Math.sin(Math.PI * u) * 0.95;
        d.visible = d.material.opacity > 0.02;
      });

      const eruptAmt = smooth(14.30, 15.10, t);
      [heroVolcano, subVolc1, subVolc2].forEach((vc, idx) => {
        vc.userData.lava.material.emissiveIntensity = 0.9 + (idx === 0 ? eruptAmt * 2.4 : 0.7) + 0.35 * Math.sin(t * 5 + idx);
      });
      smokePuffs.forEach((sm) => {
        const age = ((t * 0.42 + sm.userData.phase) % 1 + 1) % 1;
        sm.position.set(-0.65 + sm.userData.driftX * age, 1.28 + age * 1.95, 0.48 + sm.userData.driftZ * age);
        sm.scale.setScalar(0.35 + age * sm.userData.maxS);
        sm.material.opacity = (0.25 + eruptAmt * 0.65) * Math.sin(Math.PI * age) * 0.72;
        sm.visible = sm.material.opacity > 0.02;
      });
      sparks.forEach((sp) => {
        const age = ((t * 0.85 + sp.userData.phase) % 1 + 1) % 1;
        sp.position.set(-0.65 + sp.userData.vx * age, 1.28 + sp.userData.vy * age - 1.8 * age * age, 0.48 + sp.userData.vz * age);
        sp.material.opacity = eruptAmt * (1 - age) * 0.95;
        sp.visible = sp.material.opacity > 0.02 && sp.position.y > 0.3;
      });

      // Caliper bridge unroll — smoothly fades badge & bar BEFORE dive toward corner (zero overlap with caliper-card!)
      const calIn = smooth(18.60, 18.88, t);
      const calBadgeFade = 1 - smooth(21.45, 21.85, t);
      const calBarFade = 1 - smooth(22.15, 22.65, t);
      calGroup.visible = calIn * calBarFade > 0.01;
      const calEnd = lerp(-2.22, 4.10, easeOutBack(clamp((t - 18.65) / 1.15)));
      const calLen = Math.max(0.05, calEnd - -2.22);
      calBar.scale.x = calLen;
      calBar.position.x = -2.22 + calLen / 2;
      calTickR.position.x = calEnd;
      calBarMat.opacity = calIn * calBarFade;
      calTickMat.opacity = calIn * calBarFade;
      calBadge.visible = calEnd > 1.8 && calBadgeFade > 0.01;
      calBadge.position.x = lerp(-2.22, calEnd, 0.5);
      calBadgeMat.opacity = calIn * calBadgeFade;
      calTicks.forEach((tk, i) => { tk.visible = calEnd > lerp(-2.22, 4.10, (i + 1) / 5); });

      // Kraton Sundaland sculpted lock slam at 23.18s! (fades plaque cleanly during Fault X-Ray Shot 5B!)
      const kReveal = smooth(23.12, 23.48, t);
      const kPop = kReveal > 0 ? easeOutBack(clamp((t - 23.14) / 0.36)) : 0;
      const kFadeFault = 1 - smooth(26.55, 26.95, t);
      kratonGroup.position.y = lerp(0.55, 0.0, kReveal < 0.01 ? 0 : kPop);
      kMat.emissiveIntensity = lerp(0.10, 0.48, kReveal) + Math.max(0, 1 - Math.abs(t - 23.26) * 4.5) * 0.65;
      kratonFacePlane.material.opacity = lerp(0.28, 0.96, kReveal) * lerp(0.12, 1.0, kFadeFault);
      kratonEdges.material.opacity = lerp(0.25, 0.92, kReveal);
      kratonLight.intensity = kReveal * 1.4;
      shieldBrace.material.opacity = lerp(0.10, 0.58, kReveal);

      if (t >= 23.5 && t <= 26.8) {
        const u = ((t - 23.5) * 0.72) % 1;
        deflectRing.scale.setScalar(0.75 + u * 1.15);
        deflectRing.material.opacity = Math.sin(Math.PI * u) * 0.55;
      } else {
        deflectRing.material.opacity = 0;
      }

      // Active Local Faults X-Ray reveal at 26.60s!
      const faultAmt = smooth(26.55, 27.15, t);
      faultGroup.visible = faultAmt > 0.01;
      sundaMat.opacity = lerp(1.0, 0.50, faultAmt);
      kalGrassMat.opacity = lerp(1.0, 0.56, faultAmt);
      treeGroup.visible = t < 26.95 || t > 29.85;
      [meratusFault, tarakanFault].forEach((f, idx) => {
        f.plane.material.opacity = faultAmt * (0.85 + 0.15 * Math.sin(t * 9 + idx * 2));
        f.slab.material.opacity = faultAmt * 0.52;
        f.tag.material.opacity = faultAmt;
        f.rings.forEach((rg, k) => {
          const p = ((t * 0.95 + k / 3 + idx * 0.35) % 1 + 1) % 1;
          rg.scale.setScalar(0.5 + p * 3.1);
          rg.material.opacity = faultAmt * (1 - p) * 0.94;
        });
      });

      ruler.visible = t < 26.6 || t > 29.8;
    },
  };
}
