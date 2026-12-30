// Detailed 3D geometry & physics-exact crack/shard generators for Hari 01.
// Scale convention: 1 world unit ≈ 2.0 cm (phone ~3.6 x 7.4 x 0.48 units -> ~7.2 x 14.8 x 0.96 cm).

import * as THREE from 'three';
import {
  createBatteryTexture,
  createBrushedMetalTexture,
  createCeramicTileTextures,
  createDenimTexture,
  createOledScreenTexture,
  createPcbTexture,
  createStudioMatTexture,
  createWoodHandleTexture,
} from './textures.js';

export const PW = 3.6;
export const PL = 7.4;
export const PR = 0.62;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rrShape(w, l, r, hole) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -l / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
  s.lineTo(x + w, y + l - r);
  s.absarc(x + w - r, y + l - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + l);
  s.absarc(x + r, y + l - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  if (hole) s.holes.push(hole);
  return s;
}

export function rrPath(w, l, r) {
  const p = new THREE.Path();
  const x = -w / 2;
  const y = -l / 2;
  p.moveTo(x + r, y);
  p.lineTo(x + w - r, y);
  p.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
  p.lineTo(x + w, y + l - r);
  p.absarc(x + w - r, y + l - r, r, 0, Math.PI / 2);
  p.lineTo(x + r, y + l);
  p.absarc(x + r, y + l - r, r, Math.PI / 2, Math.PI);
  p.lineTo(x, y + r);
  p.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return p;
}

function slab(w, l, r, t, mat, bevel = 0.025, hole) {
  const g = new THREE.ExtrudeGeometry(rrShape(w, l, r, hole), {
    depth: t,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel * 0.8,
    bevelSegments: 4,
    curveSegments: 24,
  });
  g.rotateX(-Math.PI / 2);
  return new THREE.Mesh(g, mat);
}

function faceUV(mesh, w, l) {
  const g = mesh.geometry;
  const p = g.attributes.position;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = p.getX(i) / w + 0.5;
    uv[i * 2 + 1] = -p.getZ(i) / l + 0.5;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// Compute exact radial branched crack segments originating STRICTLY at phone corner (ox, oz)!
export function buildCrackWeb(ox = PW / 2 - 0.18, oz = PL / 2 - 0.18, yTop = 0.078, seed = 0x51c7a) {
  const rng = mulberry32(seed);
  const segs = []; // { x0, z0, x1, z1, dStart, dEnd }
  const halfW = PW / 2 - 0.12;
  const halfL = PL / 2 - 0.12;

  const inside = (x, z) => x >= -halfW && x <= halfW && z >= -halfL && z <= halfL;

  // Fan strictly inward from corner (+X, +Z) toward (-X, -Z) (angles pi .. 1.5*pi)
  const primaryCount = 15;
  for (let i = 0; i < primaryCount; i++) {
    const frac = i / (primaryCount - 1);
    const baseAngle = Math.PI * 0.99 + frac * Math.PI * 0.53 + (rng() - 0.5) * 0.05;
    let cx = ox;
    let cz = oz;
    let ang = baseAngle;
    let dist = 0;
    const maxSteps = 12 + Math.floor(rng() * 14);

    for (let s = 0; s < maxSteps; s++) {
      const len = 0.24 + rng() * 0.42;
      ang += (rng() - 0.5) * 0.22;
      const nx = Math.max(-halfW, Math.min(halfW, cx + Math.cos(ang) * len));
      const nz = Math.max(-halfL, Math.min(halfL, cz + Math.sin(ang) * len));
      const stepD = Math.hypot(nx - cx, nz - cz);
      if (stepD < 0.03) break;
      segs.push({ x0: cx, z0: cz, x1: nx, z1: nz, dStart: dist, dEnd: dist + stepD, kind: 'primary' });

      // Secondary branching fork
      if (s >= 1 && rng() > 0.58 && dist < 6.4) {
        const bAng = ang + (rng() > 0.5 ? 1 : -1) * (0.35 + rng() * 0.45);
        let bx = nx;
        let bz = nz;
        let bd = dist + stepD;
        const bSteps = 3 + Math.floor(rng() * 5);
        for (let bs = 0; bs < bSteps; bs++) {
          const bl = 0.18 + rng() * 0.30;
          const bnx = Math.max(-halfW, Math.min(halfW, bx + Math.cos(bAng + (rng() - 0.5) * 0.3) * bl));
          const bnz = Math.max(-halfL, Math.min(halfL, bz + Math.sin(bAng + (rng() - 0.5) * 0.3) * bl));
          const bStepD = Math.hypot(bnx - bx, bnz - bz);
          if (bStepD < 0.03) break;
          segs.push({ x0: bx, z0: bz, x1: bnx, z1: bnz, dStart: bd, dEnd: bd + bStepD, kind: 'branch' });
          bx = bnx;
          bz = bnz;
          bd += bStepD;
          if (!inside(bx, bz)) break;
        }
      }
      cx = nx;
      cz = nz;
      dist += stepD;
      if (Math.abs(cx) >= halfW - 0.005 || Math.abs(cz) >= halfL - 0.005) break;
    }
  }

  // Concentric curved fracture rings right around the impacted corner
  const radii = [0.42, 0.88, 1.48, 2.22, 3.10];
  for (const r of radii) {
    const steps = 10 + Math.floor(r * 4);
    for (let k = 0; k < steps; k++) {
      const a0 = Math.PI + (k / steps) * (Math.PI * 0.52);
      const a1 = Math.PI + ((k + 1) / steps) * (Math.PI * 0.52);
      const r0 = r + (rng() - 0.5) * 0.10;
      const r1 = r + (rng() - 0.5) * 0.10;
      const x0 = ox + Math.cos(a0) * r0;
      const z0 = oz + Math.sin(a0) * r0;
      const x1 = ox + Math.cos(a1) * r1;
      const z1 = oz + Math.sin(a1) * r1;
      if (inside(x0, z0) && inside(x1, z1) && rng() > 0.18) {
        segs.push({ x0, z0, x1, z1, dStart: r * 1.05, dEnd: r * 1.05 + 0.25, kind: 'ring' });
      }
    }
  }

  // Sort strictly by geodesic distance from corner origin so setDrawRange animates outward!
  segs.sort((a, b) => a.dStart - b.dStart);
  const maxDist = segs.reduce((m, s) => Math.max(m, s.dEnd), 1);

  const positions = new Float32Array(segs.length * 6);
  const colors = new Float32Array(segs.length * 6);
  const cWhite = new THREE.Color('#f4fbff');
  const cCyan = new THREE.Color('#38e8ff');
  const cDim = new THREE.Color('#bfe8ff');

  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    positions[i * 6 + 0] = s.x0;
    positions[i * 6 + 1] = yTop;
    positions[i * 6 + 2] = s.z0;
    positions[i * 6 + 3] = s.x1;
    positions[i * 6 + 4] = yTop;
    positions[i * 6 + 5] = s.z1;

    const c = s.kind === 'primary' ? cWhite : s.kind === 'ring' ? cCyan : cDim;
    for (let v = 0; v < 2; v++) {
      colors[i * 6 + v * 3 + 0] = c.r;
      colors[i * 6 + v * 3 + 1] = c.g;
      colors[i * 6 + v * 3 + 2] = c.b;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const group = new THREE.Group();
  // Crisp bright primary fracture lines (hidden strictly at p <= 0.001!)
  const mat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    depthTest: true,
  });
  const lines = new THREE.LineSegments(geo, mat);
  group.add(lines);

  // Subtle dark depth-shadow line underneath for crisp contrast on bright screen
  const shadowGeo = geo.clone();
  shadowGeo.translate(0.015, -0.008, 0.015);
  const shadowMat = new THREE.LineBasicMaterial({
    color: 0x0a1622,
    transparent: true,
    opacity: 0.58,
  });
  const shadowLines = new THREE.LineSegments(shadowGeo, shadowMat);
  group.add(shadowLines);

  // Helper to show exact crack front at progress p in [0..1]
  function setProgress(p, glow = 1.0) {
    if (p <= 0.001) {
      geo.setDrawRange(0, 0);
      shadowGeo.setDrawRange(0, 0);
      lines.visible = false;
      shadowLines.visible = false;
      return;
    }
    const targetD = Math.min(1, p) * maxDist;
    let count = 0;
    for (let i = 0; i < segs.length; i++) {
      if (segs[i].dStart <= targetD) count++;
      else break;
    }
    lines.visible = count > 0;
    shadowLines.visible = count > 0;
    geo.setDrawRange(0, count * 2);
    shadowGeo.setDrawRange(0, count * 2);
    mat.opacity = 0.96 * glow;
    shadowMat.opacity = 0.62 * glow;
  }

  // Impact corner bright star node
  const starGeo = new THREE.CircleGeometry(0.16, 20);
  starGeo.rotateX(-Math.PI / 2);
  const starMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
  });
  const star = new THREE.Mesh(starGeo, starMat);
  star.position.set(ox, yTop + 0.006, oz);
  group.add(star);

  // Corner danger halo ring (used in Shot 7A)
  const haloGeo = new THREE.RingGeometry(0.32, 0.42, 40);
  haloGeo.rotateX(-Math.PI / 2);
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xff4b4b,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
  });
  const halo = new THREE.Mesh(haloGeo, haloMat);
  halo.position.set(ox, yTop + 0.014, oz);
  group.add(halo);

  setProgress(0);
  return { group, setProgress, star, halo, origin: new THREE.Vector3(ox, yTop, oz) };
}

// Create full 6-layer modern smartphone (supports exploded breakdown, intact mode, corner cracks & optional armor case)
export function createPhoneRig({ withArmorCase = false, withCrack = true, seed = 0x51c7a } = {}) {
  const root = new THREE.Group();
  const parts = [];
  const makePart = (yExploded, yStacked) => {
    const g = new THREE.Group();
    g.userData.y1 = yExploded;
    g.userData.y0 = yStacked;
    g.position.y = yStacked;
    root.add(g);
    parts.push(g);
    return g;
  };

  // Shared PBR materials (tuned so dark parts read vividly — zero crushed blacks!)
  const brushedTi = createBrushedMetalTexture('#bcc5d0');
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0xd0d7e0,
    map: brushedTi,
    metalness: 0.88,
    roughness: 0.28,
  });

  // 0: Back Glass + MagSafe + Camera Plateau
  const back = makePart(0.0, 0.0);
  {
    const backMat = new THREE.MeshPhysicalMaterial({
      color: 0x4c5a6e,
      roughness: 0.36,
      metalness: 0.20,
      clearcoat: 0.72,
      clearcoatRoughness: 0.35,
    });
    const bMesh = slab(PW, PL, PR, 0.07, backMat, 0.025);
    bMesh.castShadow = true;
    bMesh.receiveShadow = true;
    back.add(bMesh);

    const ringM = new THREE.MeshStandardMaterial({ color: 0xd5dbe3, metalness: 0.92, roughness: 0.28 });
    const mag = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.068, 16, 84), ringM);
    mag.rotation.x = Math.PI / 2;
    mag.scale.z = 0.52;
    mag.position.set(0, 0.105, 0.35);
    back.add(mag);

    const coil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.76, 0.045, 56),
      new THREE.MeshStandardMaterial({ color: 0xc98a52, metalness: 0.88, roughness: 0.34 })
    );
    coil.position.set(0, 0.098, 0.35);
    back.add(coil);

    const coilCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.055, 40),
      new THREE.MeshStandardMaterial({ color: 0x2f3846, roughness: 0.55 })
    );
    coilCore.position.set(0, 0.102, 0.35);
    back.add(coilCore);

    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.04, 0.78), ringM);
    strip.position.set(0, 0.098, 1.72);
    back.add(strip);

    // Subtle exterior camera bump on underside (-y)
    const bump = slab(1.55, 1.65, 0.35, 0.10, new THREE.MeshPhysicalMaterial({ color: 0x3f4c5e, roughness: 0.3, metalness: 0.3, clearcoat: 0.8 }), 0.02);
    bump.position.set(-0.78, -0.09, -2.55);
    back.add(bump);
    [[-0.36, -0.36], [-0.36, 0.36], [0.34, 0.0]].forEach(([dx, dz]) => {
      const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.08, 36), ringM);
      bezel.position.set(-0.78 + dx, -0.14, -2.55 + dz);
      back.add(bezel);
      const lens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 0.09, 32),
        new THREE.MeshPhysicalMaterial({ color: 0x0f1826, roughness: 0.05, clearcoat: 1, iridescence: 0.85 })
      );
      lens.position.set(-0.78 + dx, -0.145, -2.55 + dz);
      back.add(lens);
    });
  }

  // 1: Internals (Battery + Emerald PCB + Triple Camera Sensor Stack + Taptic)
  const inner = makePart(1.65, 0.08);
  {
    const batT = createBatteryTexture();
    const batM = new THREE.MeshStandardMaterial({ color: 0xffffff, map: batT, roughness: 0.45, metalness: 0.25 });
    const bat = slab(2.68, 3.88, 0.26, 0.16, batM, 0.02);
    faceUV(bat, 2.68, 3.88);
    bat.position.set(0.18, 0.0, 1.24);
    inner.add(bat);

    const pcbT = createPcbTexture();
    const pcb = slab(3.02, 2.50, 0.28, 0.06, new THREE.MeshStandardMaterial({ color: 0xffffff, map: pcbT, roughness: 0.52, metalness: 0.32 }), 0.015);
    faceUV(pcb, 3.02, 2.50);
    pcb.position.set(0.05, 0.0, -2.22);
    inner.add(pcb);

    const shieldM = new THREE.MeshStandardMaterial({ color: 0xd0d6de, metalness: 0.92, roughness: 0.28 });
    const chipM = new THREE.MeshStandardMaterial({ color: 0x262d38, metalness: 0.4, roughness: 0.35 });
    const mkBox = (w, h, d, m, x, y, z) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      b.position.set(x, y, z);
      inner.add(b);
    };
    mkBox(1.02, 0.08, 0.92, shieldM, 0.54, 0.10, -2.30);
    mkBox(0.60, 0.055, 0.60, chipM, 0.54, 0.16, -2.30);
    mkBox(0.55, 0.07, 0.40, shieldM, -0.56, 0.095, -1.52);
    mkBox(0.38, 0.06, 0.48, chipM, 0.02, 0.095, -2.96);
    mkBox(0.68, 0.06, 0.28, shieldM, 0.60, 0.095, -1.32);

    [[-1.02, -2.22], [-1.02, -1.86], [-1.32, -1.86]].forEach(([cx, cz]) => {
      const housing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.18, 32),
        new THREE.MeshStandardMaterial({ color: 0x7b838f, metalness: 0.9, roughness: 0.28 })
      );
      housing.position.set(cx - 0.06, 0.125, cz - 0.58);
      inner.add(housing);
      const lens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.16, 0.03, 32),
        new THREE.MeshPhysicalMaterial({ color: 0x101c2d, roughness: 0.05, clearcoat: 1, iridescence: 0.85 })
      );
      lens.position.set(cx - 0.06, 0.22, cz - 0.58);
      inner.add(lens);
    });
    mkBox(0.92, 0.14, 0.34, new THREE.MeshStandardMaterial({ color: 0x9aa3b0, metalness: 0.85, roughness: 0.35 }), -0.70, 0.07, 3.28);
  }

  // 2: Brushed Titanium Frame Band + Side Buttons + USB-C Detail
  const frame = makePart(3.08, 0.02);
  {
    const fMesh = slab(PW + 0.08, PL + 0.08, PR + 0.04, 0.40, frameMat, 0.038, rrPath(PW - 0.22, PL - 0.22, PR - 0.10));
    fMesh.castShadow = true;
    fMesh.receiveShadow = true;
    frame.add(fMesh);

    const addSideBtn = (sx, z, len) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, len), frameMat);
      b.position.set(sx, 0.20, z);
      frame.add(b);
    };
    addSideBtn(-PW / 2 - 0.07, -1.9, 0.44);
    addSideBtn(-PW / 2 - 0.07, -1.24, 0.68);
    addSideBtn(-PW / 2 - 0.07, -0.44, 0.68);
    addSideBtn(PW / 2 + 0.07, -1.32, 0.98);

    // USB-C cutout detail on bottom edge (+Z)
    const portMat = new THREE.MeshStandardMaterial({ color: 0x191f28, roughness: 0.6 });
    const port = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.08), portMat);
    port.position.set(0, 0.20, PL / 2 + 0.055);
    frame.add(port);
    for (let i = 0; i < 4; i++) {
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.08, 12), portMat);
      hole.rotation.x = Math.PI / 2;
      hole.position.set(-0.95 + i * 0.14, 0.20, PL / 2 + 0.055);
      frame.add(hole);
      const holeR = hole.clone();
      holeR.position.x = 0.55 + i * 0.14;
      frame.add(holeR);
    }
  }

  // 3: OLED Display Panel
  const disp = makePart(4.42, 0.36);
  {
    const bezelMat = new THREE.MeshStandardMaterial({ color: 0x161b24, roughness: 0.28, metalness: 0.25 });
    const base = slab(PW - 0.10, PL - 0.10, PR - 0.05, 0.052, bezelMat, 0.008);
    disp.add(base);

    const scrT = createOledScreenTexture();
    const scrGeo = new THREE.ShapeGeometry(rrShape(PW - 0.28, PL - 0.28, PR - 0.14), 24);
    scrGeo.rotateX(-Math.PI / 2);
    scrGeo.computeVertexNormals();
    const scrMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: scrT,
      toneMapped: false, // self-emissive OLED panel: crisp, vivid colors at EVERY angle, zero washout!
      side: THREE.DoubleSide,
    });
    const scr = new THREE.Mesh(scrGeo, scrMat);
    faceUV(scr, PW - 0.28, PL - 0.28);
    scr.position.y = 0.068; // cleanly above bezel top (~0.059)!
    disp.add(scr);
  }

  // 4: Aluminosilicate Cover Glass + Clean Perimeter Outline + Branched Crack Web
  const glass = makePart(5.68, 0.445);
  let crack = null;
  let glassMat = null;
  {
    glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xdff2ff,
      transparent: true,
      opacity: 0.08,
      roughness: 0.06,
      metalness: 0.0,
      clearcoat: 0.42,
      clearcoatRoughness: 0.08,
      ior: 1.50,
      reflectivity: 0.32,
      depthWrite: false,
    });
    const gSlab = slab(PW - 0.02, PL - 0.02, PR - 0.01, 0.052, glassMat, 0.022);
    glass.add(gSlab);

    // Clean perimeter contour loop (ZERO radial corner triangulation spokes!)
    const rimPts = rrShape(PW - 0.02, PL - 0.02, PR - 0.01).getPoints(72);
    const topLoopGeo = new THREE.BufferGeometry().setFromPoints(
      rimPts.map((p) => new THREE.Vector3(p.x, 0.072, -p.y))
    );
    const edgeMat = new THREE.LineBasicMaterial({ color: 0xe6f4ff, transparent: true, opacity: 0.62 });
    glass.add(new THREE.LineLoop(topLoopGeo, edgeMat));
    const botLoopGeo = topLoopGeo.clone();
    botLoopGeo.translate(0, -0.072, 0);
    glass.add(new THREE.LineLoop(botLoopGeo, new THREE.LineBasicMaterial({ color: 0xc2d8ea, transparent: true, opacity: 0.42 })));

    // Subtle diagonal glass specular reflection ribbon
    const sheenMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.055,
      depthWrite: false,
    });
    const sheen = new THREE.Mesh(new THREE.PlaneGeometry(0.85, PL - 0.9), sheenMat);
    sheen.rotation.x = -Math.PI / 2;
    sheen.rotation.z = -0.32;
    sheen.position.set(-0.42, 0.074, 0.1);
    glass.add(sheen);

    if (withCrack) {
      crack = buildCrackWeb(PW / 2 - 0.18, PL / 2 - 0.18, 0.080, seed);
      glass.add(crack.group);
    }
  }

  // Optional chunky rugged TPU armor case (Shot 9 Debate CTA "TIM CASING TEBAL")
  if (withArmorCase) {
    const tpuMat = new THREE.MeshStandardMaterial({
      color: 0x2e3642,
      roughness: 0.72,
      metalness: 0.08,
    });
    const bumper = slab(PW + 0.56, PL + 0.56, PR + 0.24, 0.68, tpuMat, 0.075, rrPath(PW - 0.12, PL - 0.12, PR - 0.04));
    bumper.position.y = -0.09;
    bumper.castShadow = true;
    root.add(bumper);

    const caseBack = slab(PW + 0.52, PL + 0.52, PR + 0.22, 0.12, tpuMat, 0.04);
    caseBack.position.y = -0.14;
    root.add(caseBack);

    // Gold-amber reinforced corner airbag bumpers!
    const airMat = new THREE.MeshStandardMaterial({
      color: 0xffd147,
      roughness: 0.42,
      metalness: 0.18,
    });
    [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].forEach(([sx, sz]) => {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.76, 0.95), airMat);
      pod.position.set(sx * (PW / 2 + 0.08), 0.24, sz * (PL / 2 + 0.08));
      pod.castShadow = true;
      // Round slightly via scale & bevel-feel corner cylinder
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.78, 24), airMat);
      cyl.position.set(sx * (PW / 2 - 0.12), 0.24, sz * (PL / 2 - 0.12));
      cyl.castShadow = true;
      root.add(cyl);
      pod.visible = false;
    });
    // Raised lip ring protects front glass from corner touch
    const lip = slab(PW + 0.54, PL + 0.54, PR + 0.23, 0.12, airMat, 0.03, rrPath(PW + 0.02, PL + 0.02, PR + 0.02));
    lip.position.y = 0.54;
    root.add(lip);
  }

  // Exact world-aligned center-of-mass pivot helper
  const pivot = new THREE.Group();
  root.position.set(0, -0.24, 0);
  pivot.add(root);

  const ORDER = [4, 3, 2, 1, 0];
  function setExplode(amount) {
    parts.forEach((p, i) => {
      const k = ORDER.indexOf(i);
      const localT = Math.max(0, Math.min(1, (amount * 1.35) - k * 0.08));
      const e = localT < 0.5 ? 4 * localT * localT * localT : 1 - Math.pow(-2 * localT + 2, 3) / 2;
      p.position.y = p.userData.y0 + (p.userData.y1 - p.userData.y0) * e;
    });
  }

  // Local corner point (bottom-right +X, +Z of cover glass) inside pivot coordinates
  const cornerLocal = new THREE.Vector3(PW / 2 - 0.08, 0.22, PL / 2 - 0.08);

  return { pivot, root, parts, glass, glassMat, crack, cornerLocal, setExplode };
}

// CoM-centered 3D triangular/polygonal glass shards for physics-exact bounce & spin!
export function createGlassShards(count = 24, originWorld = new THREE.Vector3(0, 0, 0), seed = 0x99abc) {
  const rng = mulberry32(seed);
  const group = new THREE.Group();
  const shards = [];

  const shardMat = new THREE.MeshPhysicalMaterial({
    color: 0xeef9ff,
    transparent: true,
    opacity: 0.90,
    roughness: 0.05,
    metalness: 0.18,
    clearcoat: 1.0,
    emissive: 0x38e8ff,
    emissiveIntensity: 0.28,
  });

  for (let i = 0; i < count; i++) {
    const r = 0.14 + rng() * 0.28;
    const sides = rng() > 0.45 ? 3 : 4;
    const pts = [];
    for (let k = 0; k < sides; k++) {
      const ang = (k / sides) * Math.PI * 2 + (rng() - 0.5) * 0.45;
      const rad = r * (0.65 + rng() * 0.72);
      pts.push(new THREE.Vector2(Math.cos(ang) * rad, Math.sin(ang) * rad));
    }
    // Center vertices at EXACT polygon centroid (Center of Mass!)
    let cx = 0;
    let cy = 0;
    pts.forEach((p) => { cx += p.x; cy += p.y; });
    cx /= pts.length;
    cy /= pts.length;
    pts.forEach((p) => { p.x -= cx; p.y -= cy; });

    const sh = new THREE.Shape(pts);
    const thickness = 0.04 + rng() * 0.035;
    const geo = new THREE.ExtrudeGeometry(sh, { depth: thickness, bevelEnabled: false });
    geo.translate(0, 0, -thickness / 2); // Z-centered at CoM too!

    const mesh = new THREE.Mesh(geo, shardMat);
    mesh.castShadow = true;

    const az = rng() * Math.PI * 2;
    const spd = 1.1 + rng() * 2.4;
    const startOffset = new THREE.Vector3((rng() - 0.5) * 0.45, 0.08 + rng() * 0.25, (rng() - 0.5) * 0.45);

    shards.push({
      mesh,
      p0: startOffset.clone().add(originWorld),
      v0: new THREE.Vector3(Math.cos(az) * spd, 2.0 + rng() * 3.6, Math.sin(az) * spd),
      rot0: new THREE.Euler(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI),
      omega: new THREE.Vector3((rng() - 0.5) * 18, (rng() - 0.5) * 18, (rng() - 0.5) * 18),
      halfH: r * 0.55,
    });
    group.add(mesh);
  }

  // Deterministic physics evaluator with slow-motion gravity scaling (g_eff = g * slowScale^2)
  function update(dtSinceImpact, slowScale = 0.42, floorY = 0.0, originOverride = null) {
    if (dtSinceImpact <= 0) {
      group.visible = false;
      return;
    }
    group.visible = true;
    const gEff = 18.0 * slowScale * slowScale;
    const tEff = dtSinceImpact;
    for (const s of shards) {
      const p0 = originOverride ? originOverride : s.p0;
      const vx = s.v0.x * slowScale;
      const vy = s.v0.y * slowScale;
      const vz = s.v0.z * slowScale;

      let x = p0.x + (originOverride ? (s.p0.x - originWorld.x) : 0) + vx * tEff;
      let y = p0.y + (originOverride ? (s.p0.y - originWorld.y) : 0) + vy * tEff - 0.5 * gEff * tEff * tEff;
      let z = p0.z + (originOverride ? (s.p0.z - originWorld.z) : 0) + vz * tEff;

      // Accurate floor bounce (restitution 0.36) so zero shards sink below tile!
      const minY = floorY + s.halfH * 0.32;
      if (y < minY) {
        // Compute approximate bounce time
        const disc = vy * vy + 2 * gEff * Math.max(0.01, p0.y - minY);
        const tHit = (vy + Math.sqrt(disc)) / gEff;
        const dtB = Math.max(0, tEff - tHit);
        const vHitY = Math.abs(vy - gEff * tHit);
        const vBounce = vHitY * 0.36;
        let yb = minY + vBounce * dtB - 0.5 * gEff * dtB * dtB;
        y = Math.max(minY, yb);
        const damp = Math.exp(-dtB * 2.2);
        x = p0.x + (originOverride ? (s.p0.x - originWorld.x) : 0) + vx * tHit + vx * 0.65 * dtB * damp;
        z = p0.z + (originOverride ? (s.p0.z - originWorld.z) : 0) + vz * tHit + vz * 0.65 * dtB * damp;
      }

      s.mesh.position.set(x, y, z);
      s.mesh.rotation.set(
        s.rot0.x + s.omega.x * slowScale * tEff,
        s.rot0.y + s.omega.y * slowScale * tEff,
        s.rot0.z + s.omega.z * slowScale * tEff
      );
    }
  }

  group.visible = false;
  return { group, update };
}

// Ceramic Tile Architectural World Floor + Hero Chamfered Tile Corner
export function createCeramicWorld() {
  const group = new THREE.Group();
  const { color, rough } = createCeramicTileTextures();

  const floorMat = new THREE.MeshStandardMaterial({
    map: color,
    roughnessMap: rough,
    roughness: 0.42,
    metalness: 0.04,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0;
  floor.receiveShadow = true;
  group.add(floor);

  // Subtle sunlit room baseboard wall in distance so zero empty void!
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe6ddd0, roughness: 0.88 });
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(90, 36), wallMat);
  backWall.position.set(0, 18, -28);
  backWall.receiveShadow = true;
  group.add(backWall);

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(90, 2.2, 0.5), new THREE.MeshStandardMaterial({ color: 0xbcb1a2, roughness: 0.72 }));
  plinth.position.set(0, 1.1, -27.7);
  group.add(plinth);

  // Hero Raised Ceramic Tile Slab (sharp chamfered glazed corner right at (0, 0.55, 0)!)
  const tileBodyMat = new THREE.MeshStandardMaterial({ color: 0xb99d83, roughness: 0.82 }); // terracotta biscuit core
  const tileGlazeMat = new THREE.MeshPhysicalMaterial({
    color: 0xe5dcd0,
    roughness: 0.22,
    clearcoat: 0.85,
    clearcoatRoughness: 0.18,
  });
  const heroTile = new THREE.Group();
  const tileMain = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.48, 6.8), tileBodyMat);
  tileMain.position.set(-3.4, 0.24, -3.4); // exact top-right corner at (0, 0.48, 0) -> offset cleanly
  tileMain.receiveShadow = true;
  tileMain.castShadow = true;
  heroTile.add(tileMain);

  const glazeTop = new THREE.Mesh(new THREE.BoxGeometry(6.82, 0.08, 6.82), tileGlazeMat);
  glazeTop.position.set(-3.4, 0.50, -3.4);
  glazeTop.receiveShadow = true;
  heroTile.add(glazeTop);

  // Subtle sharp ceramic corner lip highlight right at origin (0, 0.54, 0)
  const edgeHighlight = new THREE.LineSegments(
    new THREE.EdgesGeometry(glazeTop.geometry),
    new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.48 })
  );
  edgeHighlight.position.copy(glazeTop.position);
  heroTile.add(edgeHighlight);

  // Neighbor recessed tile for architectural grout context
  const tileNeighbor = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.34, 6.8), new THREE.MeshStandardMaterial({ color: 0xcbc1b3, roughness: 0.45 }));
  tileNeighbor.position.set(3.85, 0.17, -3.4);
  tileNeighbor.receiveShadow = true;
  heroTile.add(tileNeighbor);

  group.add(heroTile);
  return { group, heroTile, tileTopY: 0.54, tileFloorY: 0.0 };
}

// Shot 2 Test Bench Mat (warm industrial lab look)
export function createTestBench() {
  const group = new THREE.Group();
  const matTex = createStudioMatTexture();
  const mat = new THREE.Mesh(
    new THREE.BoxGeometry(24, 0.4, 24),
    new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.65, metalness: 0.1 })
  );
  mat.position.y = -0.2;
  mat.receiveShadow = true;
  group.add(mat);

  // Subtle matte bench rim props for grounded scale
  const blockMat = new THREE.MeshStandardMaterial({ color: 0x5c6878, metalness: 0.6, roughness: 0.35 });
  const gauge = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, 3.8), blockMat);
  gauge.position.set(-4.2, 0.175, -1.6);
  gauge.castShadow = true;
  group.add(gauge);

  group.visible = false;
  return group;
}

// Heavy Steel Test Hammer (pivot near grip/CoM so bounce rotation feels realistic!)
export function createHammer() {
  const pivot = new THREE.Group();
  const woodTex = createWoodHandleTexture();
  const handleMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.62 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xd0d6de, metalness: 0.94, roughness: 0.22 });

  // Handle running along +Z back from hammer head
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.26, 6.2, 20), handleMat);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(-3.1, 0.0, 0);
  handle.castShadow = true;
  pivot.add(handle);

  // Sleek forged steel collar & head centered at x = 0.0 (exact strike surface sits at y = -0.89)
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.72, 24), new THREE.MeshStandardMaterial({ color: 0x3a4350, metalness: 0.65, roughness: 0.45 }));
  collar.rotation.z = Math.PI / 2;
  collar.position.set(-0.78, 0, 0);
  pivot.add(collar);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 1.06, 24), steelMat);
  neck.rotation.x = Math.PI / 2;
  neck.scale.set(1.12, 0.92, 0.92);
  neck.position.set(0, 0, 0);
  neck.castShadow = true;
  pivot.add(neck);

  // Tapered flat polished impact face pointing down (-Y)
  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.46, 0.66, 32), steelMat);
  face.position.set(0, -0.56, 0);
  face.castShadow = true;
  pivot.add(face);

  // Top counterweight peen
  const peen = new THREE.Mesh(new THREE.SphereGeometry(0.46, 24, 24), steelMat);
  peen.position.set(0, 0.54, 0);
  peen.castShadow = true;
  pivot.add(peen);

  // Impact ripple ring (flat on glass)
  pivot.visible = false;
  return pivot;
}

// Stylized lower-leg / textured denim jeans + sculpted sneaker for Shot 3 knee-height (~50 cm) scale reference!
export function createKneeSilhouette() {
  const g = new THREE.Group();
  const denimTex = createDenimTexture();
  const jeanMat = new THREE.MeshStandardMaterial({ map: denimTex, color: 0xe6eef8, roughness: 0.90, metalness: 0.02 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: 0x5c7394, roughness: 0.92, metalness: 0.02 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd0a286, roughness: 0.62 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xeee9df, roughness: 0.48, metalness: 0.04 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x2f3b4d, roughness: 0.55 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0x3b424d, roughness: 0.78 });
  const midsoleMat = new THREE.MeshStandardMaterial({ color: 0xf7f4ee, roughness: 0.45 });

  // Grounded rubber outsole + clean white midsole rim
  const soleShape = rrShape(5.5, 11.2, 2.2);
  const outsole = slab(5.5, 11.2, 2.2, 0.52, soleMat, 0.05);
  outsole.position.set(-4.6, 0.04, -1.6);
  outsole.castShadow = true;
  outsole.receiveShadow = true;
  g.add(outsole);

  const midsole = slab(5.35, 10.9, 2.1, 0.58, midsoleMat, 0.06);
  midsole.position.set(-4.6, 0.52, -1.65);
  midsole.castShadow = true;
  g.add(midsole);

  // Sculpted sneaker upper with toe box, collar, heel tab & lace strip
  const upperMain = slab(4.95, 9.9, 1.95, 1.65, shoeMat, 0.14);
  upperMain.position.set(-4.6, 1.05, -1.9);
  upperMain.castShadow = true;
  g.add(upperMain);

  const toeCap = new THREE.Mesh(new THREE.SphereGeometry(2.35, 24, 16), midsoleMat);
  toeCap.scale.set(1.02, 0.46, 1.05);
  toeCap.position.set(-4.6, 1.25, 1.45);
  toeCap.castShadow = true;
  g.add(toeCap);

  const tongue = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.35, 2.8), accentMat);
  tongue.rotation.x = -0.35;
  tongue.position.set(-4.6, 2.55, -0.5);
  g.add(tongue);

  // 3 clean lace bars
  for (let i = 0; i < 3; i++) {
    const lace = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.16, 0.34), midsoleMat);
    lace.rotation.x = -0.25;
    lace.position.set(-4.6, 2.38 + i * 0.30, 0.55 - i * 0.65);
    g.add(lace);
  }

  const heelTab = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.2, 0.55), accentMat);
  heelTab.position.set(-4.6, 2.45, -6.55);
  g.add(heelTab);

  // Dark crew sock peeking subtly above collar
  const sock = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 1.95, 1.45, 24), new THREE.MeshStandardMaterial({ color: 0xe6e8ec, roughness: 0.92 }));
  sock.position.set(-4.6, 2.9, -3.5);
  g.add(sock);

  const ankle = new THREE.Mesh(new THREE.CylinderGeometry(1.92, 1.85, 2.2, 24), skinMat);
  ankle.position.set(-4.6, 4.35, -3.5);
  g.add(ankle);

  // Rolled denim cuff hem
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(2.52, 2.48, 1.55, 28), cuffMat);
  cuff.position.set(-4.6, 5.75, -3.5);
  cuff.castShadow = true;
  g.add(cuff);
  const cuffRing = new THREE.Mesh(new THREE.TorusGeometry(2.49, 0.11, 10, 32), new THREE.MeshStandardMaterial({ color: 0xc99c58, roughness: 0.85 }));
  cuffRing.rotation.x = Math.PI / 2;
  cuffRing.position.set(-4.6, 6.28, -3.5);
  g.add(cuffRing);

  // Jeans calf/shin up to knee (knee sits around y = 24.2!)
  const calf = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 2.38, 18.2, 32), jeanMat);
  calf.position.set(-4.6, 15.1, -3.5);
  calf.castShadow = true;
  g.add(calf);

  const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(2.92, 28, 24), jeanMat);
  kneeCap.position.set(-4.6, 24.1, -3.15);
  kneeCap.scale.set(1.0, 0.94, 1.09);
  kneeCap.castShadow = true;
  g.add(kneeCap);

  const thigh = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 2.86, 12.2, 32), jeanMat);
  thigh.position.set(-4.6, 30.0, -3.2);
  thigh.castShadow = true;
  g.add(thigh);

  void soleShape;
  g.visible = false;
  return g;
}

// Diegetic Sliced Aluminosilicate Glass Rig (Shots 5A, 5B, 6A, 6B, 7!)
// Visualizes outer K+ compression skins (CYAN) + tensile core (AMBER) + laser slice + flat indenter + sand grain!
export function createCrossSectionRig() {
  const group = new THREE.Group();
  const rng = mulberry32(0xc0de55);

  const W = 7.6;
  const H = 2.0; // magnified cross-section representing 0.6 mm glass!
  const D = 3.2;

  // Inner tensile amber core
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: 0xffb84d,
    emissive: 0xd9781e,
    emissiveIntensity: 0.28,
    transparent: true,
    opacity: 0.68,
    roughness: 0.22,
    metalness: 0.05,
  });
  const core = new THREE.Mesh(new THREE.BoxGeometry(W, H * 0.60, D), coreMat);
  core.position.y = 0;
  group.add(core);

  // Top & Bottom Cyan K+ Compression Skins
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: 0x38e8ff,
    emissive: 0x0b96b8,
    emissiveIntensity: 0.36,
    transparent: true,
    opacity: 0.78,
    roughness: 0.14,
    clearcoat: 1.0,
  });
  const topSkin = new THREE.Mesh(new THREE.BoxGeometry(W, H * 0.20, D), skinMat);
  topSkin.position.y = H * 0.40;
  group.add(topSkin);

  const botSkin = new THREE.Mesh(new THREE.BoxGeometry(W, H * 0.20, D), skinMat);
  botSkin.position.y = -H * 0.40;
  group.add(botSkin);

  // Packed K+ compression ion spheres inside top & bottom skins
  const ionGeo = new THREE.SphereGeometry(0.14, 16, 16);
  const ionMat = new THREE.MeshStandardMaterial({
    color: 0xb8f8ff,
    emissive: 0x38e8ff,
    emissiveIntensity: 0.55,
    roughness: 0.2,
  });
  const ions = [];
  for (let row = 0; row < 2; row++) {
    const sy = row === 0 ? H * 0.40 : -H * 0.40;
    for (let ix = 0; ix < 14; ix++) {
      const m = new THREE.Mesh(ionGeo, ionMat);
      m.position.set(-W / 2 + 0.35 + ix * 0.53, sy + (rng() - 0.5) * 0.08, D / 2 - 0.18);
      group.add(m);
      ions.push(m);
    }
  }

  // Smaller amber Na+ tensile particles inside core
  const naGeo = new THREE.SphereGeometry(0.08, 12, 12);
  const naMat = new THREE.MeshStandardMaterial({ color: 0xffd147, emissive: 0xff9f1a, emissiveIntensity: 0.45 });
  const coreDots = [];
  for (let i = 0; i < 36; i++) {
    const m = new THREE.Mesh(naGeo, naMat);
    m.position.set((rng() - 0.5) * (W - 0.6), (rng() - 0.5) * (H * 0.46), D / 2 - 0.20);
    group.add(m);
    coreDots.push({ m, p0: m.position.clone(), dir: new THREE.Vector3((rng() - 0.5) * 4, (rng() - 0.5) * 4, 1.5 + rng() * 3) });
  }

  // Inward Compression Force Arrows (along top & bottom skins!)
  const arrowGroup = new THREE.Group();
  const makeArrow = (colorHex) => {
    const ag = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.42, roughness: 0.3 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.62, 12), m);
    shaft.position.y = 0.31;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 16), m);
    head.position.y = 0.0;
    head.rotation.x = Math.PI;
    ag.add(shaft, head);
    return ag;
  };
  for (let i = 0; i < 5; i++) {
    const ax = -2.6 + i * 1.3;
    const aTop = makeArrow(0x38e8ff);
    aTop.position.set(ax, H * 0.55, D * 0.44);
    arrowGroup.add(aTop);
    const aBot = makeArrow(0x38e8ff);
    aBot.rotation.z = Math.PI;
    aBot.position.set(ax, -H * 0.55, D * 0.44);
    arrowGroup.add(aBot);
  }
  group.add(arrowGroup);

  // Outward Red-Amber Tension Burst Arrows (sleek staggered darts — appear ONLY when skin breaches in Shot 7!)
  const makeSlimArrow = (colorHex) => {
    const ag = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.45, roughness: 0.25 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.58, 10), m);
    shaft.position.y = 0.29;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.24, 12), m);
    head.position.y = 0.62;
    ag.add(shaft, head);
    return ag;
  };
  const burstArrows = [];
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI * 0.05 + (i / 9) * Math.PI * 1.1; // upward fan bursting OUT from quartz puncture!
    const ba = makeSlimArrow(0xff4b4b);
    ba.rotation.z = ang - Math.PI / 2;
    ba.position.set(1.85, -0.65, D * 0.52);
    ba.userData.dir = new THREE.Vector3(Math.cos(ang), Math.sin(ang), 0.12);
    ba.userData.reach = 1.6 + (i % 3) * 0.65;
    ba.visible = false;
    group.add(ba);
    burstArrows.push(ba);
  }

  // Sweeping Laser Slice Plane (Shot 5A)
  const laserMat = new THREE.MeshBasicMaterial({
    color: 0x38e8ff,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const laser = new THREE.Mesh(new THREE.PlaneGeometry(0.06, H * 1.55), laserMat);
  laser.position.set(-W / 2, 0, D * 0.55);
  laser.rotation.y = Math.PI / 2;
  const laserBar = new THREE.Mesh(new THREE.BoxGeometry(0.10, H * 1.65, D * 1.18), laserMat);
  laserBar.position.set(-W / 2, 0, 0);
  laserBar.visible = false;
  group.add(laserBar);

  // Flat Steel Indenter (Shot 5B — distributes blunt impact safely!)
  const indenter = new THREE.Mesh(
    new THREE.CylinderGeometry(1.45, 1.45, 1.5, 40),
    new THREE.MeshStandardMaterial({ color: 0xd0d6de, metalness: 0.94, roughness: 0.22 })
  );
  indenter.position.set(0, 3.2, 0);
  indenter.visible = false;
  group.add(indenter);

  // Sharp Irregular Crystalline Quartz Sand Grain (Shots 7B & 8!) — Mohs 7 mineral shard
  const quartzMat = new THREE.MeshPhysicalMaterial({
    color: 0xffe9c2,
    emissive: 0xffb347,
    emissiveIntensity: 0.22,
    roughness: 0.14,
    metalness: 0.08,
    clearcoat: 1.0,
    flatShading: true,
  });
  const sandGeo = new THREE.ConeGeometry(0.84, 1.9, 7, 3);
  const sPos = sandGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const vx = sPos.getX(i);
    const vy = sPos.getY(i);
    const vz = sPos.getZ(i);
    if (vy < 0.86) {
      const ang = Math.atan2(vz, vx);
      const asym = 1.0 + 0.22 * Math.sin(ang * 3 + 0.6) + 0.16 * Math.cos(ang * 2 - 0.9);
      const ridge = vy < -0.5 ? 1.12 : 0.94 + 0.12 * rng();
      sPos.setX(i, vx * asym * ridge + (vy > 0 ? 0.08 : 0.0));
      sPos.setZ(i, vz * asym * ridge - (vy > 0 ? 0.05 : 0.0));
    } else {
      // Sharp slightly off-center apex like fractured silica
      sPos.setX(i, 0.06);
      sPos.setZ(i, -0.04);
    }
  }
  sandGeo.computeVertexNormals();
  const sand = new THREE.Mesh(sandGeo, quartzMat);
  const sandEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(sandGeo, 14),
    new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 })
  );
  sand.add(sandEdges);
  // Tiny companion silica flake chip at base for realistic sand grain silhouette
  const flakeGeo = new THREE.DodecahedronGeometry(0.32, 0);
  const flake = new THREE.Mesh(flakeGeo, quartzMat);
  flake.scale.set(1.3, 0.55, 0.9);
  flake.position.set(-0.62, -0.78, 0.38);
  flake.rotation.set(0.3, 0.8, 0.25);
  sand.add(flake);
  const flake2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), quartzMat);
  flake2.scale.set(1.1, 0.7, 0.85);
  flake2.position.set(0.58, -0.82, 0.42);
  flake2.rotation.set(0.6, 0.2, 0.4);
  sand.add(flake2);

  sand.position.set(1.85, -1.95, 0.35);
  sand.castShadow = true;
  sand.visible = false;
  group.add(sand);

  // Glowing rim edge frame on the cross-section cut face
  const outline = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(W + 0.02, H + 0.02, D + 0.02)),
    new THREE.LineBasicMaterial({ color: 0xe6f6ff, transparent: true, opacity: 0.45 })
  );
  group.add(outline);

  // Real 3D Jagged Ribbon Fracture Meshes across sliced slab face (fixes WebGL 1px LineSegments limit!)
  const crackSegs = [];
  const ox = 1.85;
  const oy = -H * 0.48;
  for (let i = 0; i < 14; i++) {
    const ang = Math.PI * 0.10 + (i / 13) * Math.PI * 0.80;
    let cx = ox;
    let cy = oy;
    let dist = 0;
    const isMajor = i % 2 === 0;
    const steps = isMajor ? 8 : 6;
    for (let s = 0; s < steps; s++) {
      const len = 0.28 + rng() * 0.34;
      const nx = Math.max(-W / 2 + 0.05, Math.min(W / 2 - 0.05, cx + Math.cos(ang + (rng() - 0.5) * 0.42) * len));
      const ny = Math.max(-H / 2 + 0.04, Math.min(H / 2 - 0.04, cy + Math.sin(ang + (rng() - 0.5) * 0.42) * len));
      const segLen = Math.hypot(nx - cx, ny - cy);
      if (segLen < 0.04) break;
      const w0 = (isMajor ? 0.068 : 0.042) * Math.max(0.28, 1 - s / (steps + 1.5));
      const w1 = (isMajor ? 0.068 : 0.042) * Math.max(0.22, 1 - (s + 1) / (steps + 1.5));
      crackSegs.push({ x0: cx, y0: cy, x1: nx, y1: ny, w0, w1, dStart: dist });
      // Branching micro-crack fork
      if (isMajor && s >= 1 && s <= 4 && rng() > 0.42) {
        const bAng = ang + (rng() > 0.5 ? 1 : -1) * (0.45 + rng() * 0.38);
        const bl = 0.26 + rng() * 0.30;
        const bx = Math.max(-W / 2 + 0.05, Math.min(W / 2 - 0.05, nx + Math.cos(bAng) * bl));
        const by = Math.max(-H / 2 + 0.04, Math.min(H / 2 - 0.04, ny + Math.sin(bAng) * bl));
        crackSegs.push({ x0: nx, y0: ny, x1: bx, y1: by, w0: 0.036, w1: 0.014, dStart: dist + segLen });
      }
      cx = nx;
      cy = ny;
      dist += segLen;
    }
  }
  crackSegs.sort((a, b) => a.dStart - b.dStart);

  function buildRibbonGeo(segs, zFace, widthMult = 1.0, xOff = 0, yOff = 0) {
    const verts = new Float32Array(segs.length * 6 * 3);
    segs.forEach((sg, idx) => {
      const dx = sg.x1 - sg.x0;
      const dy = sg.y1 - sg.y0;
      const len = Math.max(1e-4, Math.hypot(dx, dy));
      const px = (-dy / len) * 0.5 * widthMult;
      const py = (dx / len) * 0.5 * widthMult;
      const ax = sg.x0 + xOff + px * sg.w0, ay = sg.y0 + yOff + py * sg.w0;
      const bx = sg.x0 + xOff - px * sg.w0, by = sg.y0 + yOff - py * sg.w0;
      const cx = sg.x1 + xOff + px * sg.w1, cy = sg.y1 + yOff + py * sg.w1;
      const dx2 = sg.x1 + xOff - px * sg.w1, dy2 = sg.y1 + yOff - py * sg.w1;
      const o = idx * 18;
      verts[o + 0] = ax; verts[o + 1] = ay; verts[o + 2] = zFace;
      verts[o + 3] = bx; verts[o + 4] = by; verts[o + 5] = zFace;
      verts[o + 6] = cx; verts[o + 7] = cy; verts[o + 8] = zFace;
      verts[o + 9] = bx; verts[o + 10] = by; verts[o + 11] = zFace;
      verts[o + 12] = dx2; verts[o + 13] = dy2; verts[o + 14] = zFace;
      verts[o + 15] = cx; verts[o + 16] = cy; verts[o + 17] = zFace;
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    return g;
  }

  const slabCrackGeo = buildRibbonGeo(crackSegs, D / 2 + 0.088, 1.35, 0, 0);
  const slabCrackDarkGeo = buildRibbonGeo(crackSegs, D / 2 + 0.072, 1.60, 0.014, -0.014);
  const slabCracks = new THREE.Mesh(
    slabCrackGeo,
    new THREE.MeshBasicMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.99, side: THREE.DoubleSide })
  );
  const slabCracksDark = new THREE.Mesh(
    slabCrackDarkGeo,
    new THREE.MeshBasicMaterial({ color: 0x0c1b2c, transparent: true, opacity: 0.62, side: THREE.DoubleSide })
  );
  slabCracks.add(slabCracksDark);
  slabCrackGeo.setDrawRange(0, 0);
  slabCrackDarkGeo.setDrawRange(0, 0);
  group.add(slabCracks);

  // Cyan compression-skin fracture micro-chips ejecting from quartz puncture!
  const chipMat = new THREE.MeshPhysicalMaterial({ color: 0x8ff4ff, emissive: 0x22c8f0, emissiveIntensity: 0.45, roughness: 0.12, transparent: true, opacity: 0.92 });
  const skinChips = [];
  for (let i = 0; i < 16; i++) {
    const cg = new THREE.TetrahedronGeometry(0.11 + rng() * 0.09, 0);
    const cm = new THREE.Mesh(cg, chipMat);
    const ang = Math.PI * 0.1 + rng() * Math.PI * 0.8;
    const spd = 2.0 + rng() * 3.8;
    const vx = Math.cos(ang) * spd;
    const vy = Math.sin(ang) * spd * 0.95 + 1.2;
    const vz = 1.6 + rng() * 2.8;
    cm.visible = false;
    group.add(cm);
    skinChips.push({
      mesh: cm,
      p0: new THREE.Vector3(1.85 + (rng() - 0.5) * 0.35, -H * 0.42, D / 2 + 0.05),
      v: new THREE.Vector3(vx, vy, vz),
      omega: new THREE.Vector3((rng() - 0.5) * 16, (rng() - 0.5) * 16, (rng() - 0.5) * 16),
    });
  }

  group.visible = false;
  return {
    group,
    topSkin,
    botSkin,
    core,
    skinMat,
    coreMat,
    arrowGroup,
    burstArrows,
    coreDots,
    laserBar,
    indenter,
    sand,
    slabCracks,
    slabCrackGeo,
    slabCrackDarkGeo,
    slabCrackCount: crackSegs.length * 3, // 3 pairs = 6 vertices per ribbon quad -> pass count * 2 in setDrawRange!
    skinChips,
    W,
    H,
    D,
  };
}
