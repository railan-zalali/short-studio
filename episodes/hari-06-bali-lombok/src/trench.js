// Hero Diegetic 3D Bathymetry Trench Slice (Selat Bali -50m DRY vs Selat Lombok -300m SUBMERGED!)
// Exact proportional vertical scale: 0m -> y=1.80, -50m -> y=1.43, -120m -> y=0.92, -300m -> y=-0.40.
import * as THREE from 'three';
import { canvas, clamp, lerp, smooth, rng, PAPER, INK, YELLOW, RED, CYAN, paperMat } from './voxkit.js';

export const Y_SEA_MODERN = 1.80;
export const M_TO_Y = 0.0073333; // 120m = 0.88, 300m = 2.20
export const yAtMeters = (m) => Y_SEA_MODERN + m * M_TO_Y;
export const Y_ICE_AGE = yAtMeters(-120); // 0.92

// Cross-section terrain elevation in meters vs X (-5.2 .. +5.2)
// -4.6..-3.7 East Java | -3.0 Selat Bali (-50m) | -1.7 Bali (+Agung) | 0.0..+1.8 Selat Lombok (-300m!) | +3.1 Lombok (+Rinjani) | +4.6 Sumbawa
export function terrainMeters(x) {
  // Base continental Sunda shelf vs deep trough
  let h = 16; // dry coastal shelf
  // East Java highland edge
  h += 42 * Math.exp(-Math.pow((x + 4.7) / 0.85, 2));
  // Selat Bali (shallow ~ -52m)
  h -= 68 * Math.exp(-Math.pow((x + 3.05) / 0.56, 2));
  // Bali landmass + Gunung Agung ridge
  h += 38 * Math.exp(-Math.pow((x + 1.55) / 0.78, 2));
  h += 88 * Math.exp(-Math.pow((x + 1.62) / 0.36, 2));
  // Coastal shelf dropoff into Lombok Strait
  const trench = Math.exp(-Math.pow((x - 0.72) / 0.92, 4)); // steep canyon walls!
  const trenchInner = Math.exp(-Math.pow((x - 0.72) / 0.58, 2));
  h -= 312 * trench + 14 * trenchInner;
  // Subtle rise onto Lombok + Gunung Rinjani massif
  h += 48 * Math.exp(-Math.pow((x - 3.05) / 0.90, 2));
  h += 126 * Math.exp(-Math.pow((x - 3.12) / 0.42, 2));
  // Shallow Alas strait hint then Sumbawa
  h -= 24 * Math.exp(-Math.pow((x - 4.35) / 0.42, 2));
  h += 34 * Math.exp(-Math.pow((x - 5.05) / 0.55, 2));
  return h;
}

function makeStrataTexture(textureFn) {
  return textureFn(
    canvas(1024, 512, (g, w, h) => {
      const r = rng(73);
      // Warm sandstone -> terracotta -> limestone -> deep bluish-slate basalt (NO crushed black!)
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0.00, '#c8b48a');
      grad.addColorStop(0.18, '#b89a6e');
      grad.addColorStop(0.36, '#9e8462');
      grad.addColorStop(0.55, '#7e7060');
      grad.addColorStop(0.76, '#5c6066');
      grad.addColorStop(1.00, '#3e4754');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);

      // Sedimentary geological strata lines
      for (let i = 0; i < 42; i++) {
        const y0 = (i / 42) * h;
        const thick = 2 + r() * 7;
        g.fillStyle = i % 2 === 0 ? `rgba(255,244,218,${0.05 + r() * 0.09})` : `rgba(38,34,30,${0.08 + r() * 0.12})`;
        g.beginPath();
        g.moveTo(0, y0);
        for (let x = 0; x <= w; x += 32) {
          g.lineTo(x, y0 + Math.sin(x * 0.015 + i * 0.7) * 5 + (r() - 0.5) * 2);
        }
        g.lineTo(w, y0 + thick);
        g.lineTo(0, y0 + thick);
        g.closePath();
        g.fill();
      }
      // Subtle paper halftone speckles so cutaway harmonizes with /vox!
      for (let i = 0; i < 2400; i++) {
        g.fillStyle = r() > 0.5 ? 'rgba(255,248,230,0.08)' : 'rgba(24,22,20,0.10)';
        g.fillRect(r() * w, r() * h, 2.5, 2.5);
      }
    })
  );
}

function makeCurrentArrowTexture(textureFn) {
  return textureFn(
    canvas(256, 64, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      const grad = g.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0.0, 'rgba(56,232,255,0.0)');
      grad.addColorStop(0.35, 'rgba(56,232,255,0.78)');
      grad.addColorStop(0.72, 'rgba(215,252,255,0.96)');
      grad.addColorStop(1.0, 'rgba(56,232,255,0.0)');
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(8, 22);
      g.lineTo(186, 22);
      g.lineTo(186, 10);
      g.lineTo(246, 32);
      g.lineTo(186, 54);
      g.lineTo(186, 42);
      g.lineTo(8, 42);
      g.closePath();
      g.fill();
    })
  );
}

function makeRulerTexture(textureFn) {
  return textureFn(
    canvas(220, 620, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      // Clean vertical caliper ticks at 0m, -50m, -120m, -200m, -300m
      const yForM = (m) => ((0 - m) / 300) * (h - 80) + 40;
      g.strokeStyle = 'rgba(255,255,255,0.78)';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(46, yForM(0));
      g.lineTo(46, yForM(-300));
      g.stroke();

      for (const [m, lbl, col] of [
        [0, '0 M', '#e8f4fa'],
        [-50, '-50 M', '#ffd426'],
        [-120, '-120 M', '#38e8ff'],
        [-300, '-300 M', '#ff5b54'],
      ]) {
        const y = yForM(m);
        g.strokeStyle = col;
        g.lineWidth = 5;
        g.beginPath();
        g.moveTo(28, y);
        g.lineTo(66, y);
        g.stroke();
        g.font = '800 32px "Archivo Black", sans-serif';
        g.fillStyle = col;
        g.strokeStyle = 'rgba(10,18,28,0.85)';
        g.lineWidth = 6;
        g.textBaseline = 'middle';
        g.strokeText(lbl, 76, y);
        g.fillText(lbl, 76, y);
      }
    })
  );
}

export function createTrenchDiorama(FIBRE, textureFn) {
  const group = new THREE.Group();
  const X0 = -5.1;
  const X1 = 5.1;
  const Z_DEPTH = 4.6;
  const Z_HALF = Z_DEPTH / 2;
  const Y_BASE = -1.10;
  const NX = 128;
  const NZ = 22;

  const strataTex = makeStrataTexture(textureFn);
  strataTex.wrapS = strataTex.wrapT = THREE.RepeatWrapping;

  const terrainH = (x, z) => {
    const baseM = terrainMeters(x);
    // Subtle north-south organic relief modulation so terrain feels naturally carved!
    const ridge = Math.sin(z * 1.15 + x * 0.9) * 10 + Math.cos(z * 2.1 - x * 1.3) * 5;
    const isPeak = Math.exp(-Math.pow((x + 1.62) / 0.45, 2)) + Math.exp(-Math.pow((x - 3.12) / 0.50, 2));
    const zPeakMod = 1 - 0.35 * Math.pow(z / Z_HALF, 2) * isPeak;
    // Keep front cutaway slice super readable and exact to terrainMeters(x)!
    const edgeLock = smooth(0, 0.9, Z_HALF - z);
    const m = lerp(baseM, baseM * zPeakMod + ridge * 0.55, edgeLock * 0.65);
    return yAtMeters(m);
  };

  // --- 1. Top surface terrain mesh with vertex colors (lush dry Sunda tan, coastal sand, deep abyss blue rock!) ---
  const topGeo = new THREE.PlaneGeometry(X1 - X0, Z_DEPTH, NX, NZ);
  topGeo.rotateX(-Math.PI / 2);
  const tp = topGeo.attributes.position;
  const tc = new Float32Array(tp.count * 3);
  const col = new THREE.Color();
  const cDryLand = new THREE.Color('#d8c7a3');
  const cHighland = new THREE.Color('#7f8a62');
  const cVolcano = new THREE.Color('#6a6258');
  const cShelf = new THREE.Color('#b9a074'); // exposed Sunda Shelf sand!
  const cWall = new THREE.Color('#476678');
  const cAbyssFloor = new THREE.Color('#1a4a6e'); // lifted slate-blue, NOT crushed black!

  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i);
    const z = tp.getZ(i);
    const y = terrainH(x, z);
    tp.setY(i, y);
    const m = (y - Y_SEA_MODERN) / M_TO_Y;
    if (m > 78) col.copy(cVolcano);
    else if (m > 22) col.lerpColors(cDryLand, cHighland, clamp((m - 22) / 48));
    else if (m > -118) col.lerpColors(cShelf, cDryLand, clamp((m + 118) / 140));
    else if (m > -210) col.lerpColors(cWall, cShelf, clamp((m + 210) / 92));
    else col.lerpColors(cAbyssFloor, cWall, clamp((m + 315) / 105));
    tc[i * 3] = col.r;
    tc[i * 3 + 1] = col.g;
    tc[i * 3 + 2] = col.b;
  }
  topGeo.setAttribute('color', new THREE.BufferAttribute(tc, 3));
  topGeo.computeVertexNormals();
  const uv1 = topGeo.attributes.uv.clone();
  for (let i = 0; i < uv1.array.length; i++) uv1.array[i] *= 2.4;
  topGeo.setAttribute('uv1', uv1);
  const topMesh = new THREE.Mesh(
    topGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.90, metalness: 0.0, normalMap: FIBRE, normalScale: new THREE.Vector2(0.45, 0.45) })
  );
  topMesh.castShadow = topMesh.receiveShadow = true;
  group.add(topMesh);

  // --- 2. Front & Back Geological Strata Cutaway Walls ---
  function buildFrontBackWall(zPos, flip) {
    const pts = [];
    const uv = [];
    const idx = [];
    for (let i = 0; i <= NX; i++) {
      const u = i / NX;
      const x = lerp(X0, X1, u);
      const yt = terrainH(x, zPos);
      pts.push(x, yt, zPos, x, Y_BASE, zPos);
      uv.push(u, (yt - Y_BASE) / 4.2, u, 0);
      if (i < NX) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        if (!flip) idx.push(a, b, c, c, b, d);
        else idx.push(a, c, b, c, d, b);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(
      g,
      new THREE.MeshStandardMaterial({ map: strataTex, roughness: 0.88, metalness: 0.04 })
    );
    m.castShadow = m.receiveShadow = true;
    return m;
  }
  const frontWall = buildFrontBackWall(Z_HALF, false);
  const backWall = buildFrontBackWall(-Z_HALF, true);
  group.add(frontWall, backWall);

  // Side walls & bottom cap
  const sideMat = new THREE.MeshStandardMaterial({ map: strataTex, color: '#a8967d', roughness: 0.92 });
  const buildSideWall = (xPos, flip) => {
    const pts = [];
    const uv = [];
    const idx = [];
    for (let j = 0; j <= NZ; j++) {
      const v = j / NZ;
      const z = lerp(-Z_HALF, Z_HALF, v);
      const yt = terrainH(xPos, z);
      pts.push(xPos, yt, z, xPos, Y_BASE, z);
      uv.push(v, (yt - Y_BASE) / 4.2, v, 0);
      if (j < NZ) {
        const a = j * 2, b = a + 1, c = a + 2, d = a + 3;
        if (!flip) idx.push(a, b, c, c, b, d);
        else idx.push(a, c, b, c, d, b);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return new THREE.Mesh(g, sideMat);
  };
  group.add(buildSideWall(X0, false), buildSideWall(X1, true));

  const bottomCap = new THREE.Mesh(
    new THREE.PlaneGeometry(X1 - X0, Z_DEPTH),
    new THREE.MeshStandardMaterial({ color: '#39414c', roughness: 0.95 })
  );
  bottomCap.rotation.x = Math.PI / 2;
  bottomCap.position.y = Y_BASE;
  group.add(bottomCap);

  // Editorial cream paper frame strip along front slice bottom edge (connects to /vox desk!)
  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(X1 - X0 + 0.14, 0.14, Z_DEPTH + 0.14),
    paperMat(FIBRE, { color: PAPER, rough: 0.55 })
  );
  trim.position.y = Y_BASE - 0.06;
  trim.receiveShadow = trim.castShadow = true;
  group.add(trim);

  // --- 3. Translucent Dynamic Water Volume inside trenches (water surface + glass front cross-section!) ---
  const waterSurfaceGeo = new THREE.PlaneGeometry(X1 - X0 - 0.04, Z_DEPTH - 0.04, 48, 24);
  waterSurfaceGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#1b78a8',
    emissive: '#0c4e74',
    emissiveIntensity: 0.36,
    transparent: true,
    opacity: 0.72,
    roughness: 0.18,
    metalness: 0.10,
    depthWrite: false,
  });
  const waterSurface = new THREE.Mesh(waterSurfaceGeo, waterMat);
  waterSurface.position.y = Y_ICE_AGE;
  group.add(waterSurface);

  // Front cross-section water glass slab so viewers see the 180m deep column trapped in Selat Lombok!
  const frontWaterCanvas = canvas(64, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0.0, 'rgba(64,218,255,0.62)');
    gr.addColorStop(0.32, 'rgba(28,136,192,0.72)');
    gr.addColorStop(0.75, 'rgba(14,76,128,0.82)');
    gr.addColorStop(1.0, 'rgba(12,56,102,0.88)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
  const frontWaterTex = textureFn(frontWaterCanvas);
  const frontWaterGeo = new THREE.BufferGeometry();
  const fwVerts = new Float32Array((NX + 1) * 2 * 3);
  const fwUvs = new Float32Array((NX + 1) * 2 * 2);
  const fwIdx = [];
  for (let i = 0; i <= NX; i++) {
    fwUvs[i * 4] = i / NX;
    fwUvs[i * 4 + 1] = 1;
    fwUvs[i * 4 + 2] = i / NX;
    fwUvs[i * 4 + 3] = 0;
    if (i < NX) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      fwIdx.push(a, b, c, c, b, d);
    }
  }
  frontWaterGeo.setAttribute('position', new THREE.BufferAttribute(fwVerts, 3));
  frontWaterGeo.setAttribute('uv', new THREE.BufferAttribute(fwUvs, 2));
  frontWaterGeo.setIndex(fwIdx);
  const frontWater = new THREE.Mesh(
    frontWaterGeo,
    new THREE.MeshBasicMaterial({ map: frontWaterTex, transparent: true, opacity: 0.90, side: THREE.DoubleSide, depthWrite: false })
  );
  group.add(frontWater);

  // Bright cyan waterline rim stripe at front edge
  const waterRimPts = [new THREE.Vector3(X0, Y_ICE_AGE, Z_HALF + 0.03), new THREE.Vector3(X1, Y_ICE_AGE, Z_HALF + 0.03)];
  const waterRim = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(waterRimPts),
    new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.95 })
  );
  group.add(waterRim);

  // Modern 0m dashed reference line + Ice Age -120m dashed reference line!
  function buildDashedRef(y, color, opacity = 0.85) {
    const grp = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity });
    for (let x = X0 + 0.1; x < X1 - 0.1; x += 0.38) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.032, 0.03), mat);
      seg.position.set(x, y, Z_HALF + 0.055);
      grp.add(seg);
    }
    return grp;
  }
  const refModern = buildDashedRef(Y_SEA_MODERN, '#e8f5ff', 0.72);
  const refIceAge = buildDashedRef(Y_ICE_AGE, CYAN, 0.96);
  group.add(refModern, refIceAge);

  // --- 4. Vertical Depth Ruler (EXACT mathematical match to yForM: h-80 spans 0..-300m!) ---
  const rulerTex = makeRulerTexture(textureFn);
  const spanY = Y_SEA_MODERN - yAtMeters(-300); // exact 2.20 units
  const rulerHeight = spanY * (620 / 540);
  const ruler = new THREE.Mesh(
    new THREE.PlaneGeometry(rulerHeight * (220 / 620), rulerHeight),
    new THREE.MeshBasicMaterial({ map: rulerTex, transparent: true, depthWrite: false })
  );
  // Center of 0..-300m in canvas (y=40..580) is at pixel 310 = exact canvas center!
  ruler.position.set(0.32, (Y_SEA_MODERN + yAtMeters(-300)) / 2, Z_HALF + 0.16);
  group.add(ruler);

  // Subtle vertical red glowing Wallace Line curtain hanging over the center of Lombok Strait!
  const wallaceTex = textureFn(
    canvas(64, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0.0, 'rgba(255,60,52,0.0)');
      gr.addColorStop(0.18, 'rgba(255,60,52,0.34)');
      gr.addColorStop(0.75, 'rgba(255,60,52,0.22)');
      gr.addColorStop(1.0, 'rgba(255,60,52,0.0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,120,108,0.85)';
      g.fillRect(w / 2 - 3, 0, 6, h);
    })
  );
  const wallaceCurtain = new THREE.Mesh(
    new THREE.PlaneGeometry(0.16, 3.8),
    new THREE.MeshBasicMaterial({ map: wallaceTex, transparent: true, side: THREE.DoubleSide, depthWrite: false })
  );
  wallaceCurtain.position.set(0.72, 1.55, 0);
  group.add(wallaceCurtain);

  // Clean red Wallace thread lying flush across modern waterline plane
  const wallaceLine = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, Z_DEPTH + 0.04, 10),
    new THREE.MeshBasicMaterial({ color: RED })
  );
  wallaceLine.rotation.x = Math.PI / 2;
  wallaceLine.position.set(0.72, Y_SEA_MODERN + 0.02, 0);
  group.add(wallaceLine);

  // --- 5. Roaring Indonesian Throughflow (Arlindo) Current Ribbons (North -Z -> South +Z!) ---
  const curTex = makeCurrentArrowTexture(textureFn);
  const curMat = new THREE.MeshBasicMaterial({
    map: curTex,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const currents = [];
  const r = rng(314);
  for (let i = 0; i < 18; i++) {
    const lane = (i % 5) - 2; // 5 lanes across Lombok canyon
    const x = 0.72 + lane * 0.24 + (r() - 0.5) * 0.08;
    const depthLayer = i % 3; // surface, mid, deep!
    const y = yAtMeters(-145 - depthLayer * 52 + (r() - 0.5) * 18);
    const len = 1.05 + r() * 0.65;
    const w = 0.26 + r() * 0.10;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(len, w), curMat);
    // Align arrow nose (+X in local plane) to +Z (Southward flow toward Indian Ocean!)
    mesh.rotation.y = -Math.PI / 2;
    if (depthLayer === 0) mesh.rotation.x = -Math.PI / 2 + 0.25;
    group.add(mesh);
    currents.push({
      mesh,
      x,
      y,
      speed: 2.3 + r() * 1.4,
      offset: r(),
      bobSeed: r() * 10,
    });
  }

  // Subtle backlit abyssal point light so the -300m floor NEVER crushes black!
  const abyssGlow = new THREE.PointLight('#38e8ff', 6.5, 8.0, 1.5);
  abyssGlow.position.set(0.72, 0.25, Z_HALF + 0.8);
  group.add(abyssGlow);

  // Subtle paper dust/silt particles swirling inside the canyon
  const partCount = 70;
  const partPos = new Float32Array(partCount * 3);
  const partSeeds = [];
  for (let i = 0; i < partCount; i++) {
    partSeeds.push({
      x: 0.72 + (r() - 0.5) * 1.35,
      y: yAtMeters(-135 - r() * 145),
      speed: 1.6 + r() * 1.5,
      off: r(),
      amp: 0.06 + r() * 0.08,
    });
  }
  const partGeo = new THREE.BufferGeometry();
  partGeo.setAttribute('position', new THREE.BufferAttribute(partPos, 3));
  const partMesh = new THREE.Points(
    partGeo,
    new THREE.PointsMaterial({ color: '#b4f5ff', size: 0.065, transparent: true, opacity: 0.82, depthWrite: false })
  );
  group.add(partMesh);

  // Reusable update function (pure function of t!)
  function update(t, waterMeters = -120, currentIntensity = 1.0) {
    const wy = yAtMeters(waterMeters);
    waterSurface.position.y = wy;

    // Gentle animated ocean wave ripples across surface
    const wp = waterSurfaceGeo.attributes.position;
    for (let i = 0; i < wp.count; i++) {
      const wx = wp.getX(i);
      const wz = wp.getZ(i);
      const wv = Math.sin(wz * 3.8 - t * 6.5 + wx * 1.4) * 0.032 + Math.cos(wx * 5.2 + t * 4.2) * 0.015;
      wp.setY(i, wv);
    }
    wp.needsUpdate = true;

    // Update front cutaway water glass slab so it fills EXACTLY between floor y and water y!
    const fp = frontWaterGeo.attributes.position;
    for (let i = 0; i <= NX; i++) {
      const x = lerp(X0, X1, i / NX);
      const yt = terrainH(x, Z_HALF);
      const topY = Math.max(yt, wy);
      fp.setXYZ(i * 2, x, topY, Z_HALF + 0.022);
      fp.setXYZ(i * 2 + 1, x, yt, Z_HALF + 0.022);
    }
    fp.needsUpdate = true;

    waterRim.position.y = wy - Y_ICE_AGE;
    wallaceCurtain.material.opacity = 0.72 + Math.sin(t * 5.5) * 0.16;

    // Animate North -> South Arlindo currents
    for (const c of currents) {
      const u = (t * c.speed * 0.42 + c.offset) % 1;
      const z = lerp(-Z_HALF - 0.15, Z_HALF + 0.15, u);
      const maxY = wy - 0.08;
      const yy = Math.min(maxY, c.y + Math.sin(t * 4.0 + c.bobSeed) * 0.045);
      c.mesh.position.set(c.x, yy, z);
      const edgeFade = smooth(0, 0.16, u) * smooth(1, 0.84, u);
      c.mesh.visible = currentIntensity > 0.02 && yy > terrainH(c.x, z) + 0.04;
      c.mesh.material.opacity = 0.90 * currentIntensity;
      c.mesh.scale.setScalar(0.75 + edgeFade * 0.30);
    }

    // Animate silt/current particles
    for (let i = 0; i < partCount; i++) {
      const p = partSeeds[i];
      const u = (t * p.speed * 0.38 + p.off) % 1;
      const z = lerp(-Z_HALF, Z_HALF, u);
      partPos[i * 3] = p.x + Math.sin(t * 3 + i) * p.amp;
      partPos[i * 3 + 1] = Math.min(wy - 0.06, p.y + Math.cos(t * 2.4 + i) * 0.04);
      partPos[i * 3 + 2] = z;
    }
    partGeo.attributes.position.needsUpdate = true;
    partMesh.visible = currentIntensity > 0.05;

    // Highlight ruler cleanly
    ruler.visible = currentIntensity > 0.15;
    abyssGlow.intensity = 5.5 + currentIntensity * 2.8 + Math.sin(t * 4.2) * 0.6;
  }

  return { group, update, terrainH, terrainMeters, yAtMeters, Z_HALF, Y_ICE_AGE, Y_SEA_MODERN };
}
