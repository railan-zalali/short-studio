import * as THREE from 'three';
import { materials } from './materials.js';
import {
  glowTexture,
  badgeTexture,
  pillTexture,
  contactShadowTexture,
  crackTexture,
  smokeTexture,
  rng,
} from './textures.js';

export const ARROW_LENGTH = 0.94; // real draw-plus-overhang length: tip at z=0, nock at z=-0.94
export const ARROW_COM_OFFSET = 0.40; // Center of Mass sits 0.40m behind broadhead tip

let _aoTex, _glow, _crackTex, _smokeTex;

export function contactShadow(radiusX = 0.34, radiusZ = 0.26, opacity = 0.65) {
  _aoTex = _aoTex || contactShadowTexture();
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2),
    new THREE.MeshBasicMaterial({ map: _aoTex, transparent: true, opacity, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.003;
  m.renderOrder = -1;
  m.userData.noShadow = true;
  return m;
}

const shadow = (o) => {
  o.traverse((c) => {
    if (c.isMesh && !c.userData.noShadow) { c.castShadow = true; c.receiveShadow = true; }
  });
  return o;
};

const box = (w, h, d, mat, p = [0, 0, 0], r = [0, 0, 0]) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(p[0], p[1], p[2]);
  m.rotation.set(r[0], r[1], r[2]);
  return m;
};

// ---------- arrow (points +Z, tip at z=0, nock at z=-ARROW_LENGTH) ----------
export function arrow() {
  const M = materials();
  const g = new THREE.Group();

  // Single continuous bendable wooden shaft (smooth vertex arch — zero disconnected gaps on flex!)
  const shGeo = new THREE.CylinderGeometry(0.0068, 0.0068, 0.86, 12, 16);
  shGeo.rotateX(Math.PI / 2);
  shGeo.translate(0, 0, -0.505);
  const basePos = new Float32Array(shGeo.attributes.position.array);
  const sh = new THREE.Mesh(shGeo, M.wood);
  g.add(sh);

  // Nock notch at exact tail (-ARROW_LENGTH)
  const nockCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0082, 0.0072, 0.024, 10), M.featherRed);
  nockCap.rotation.x = Math.PI / 2;
  nockCap.position.z = -ARROW_LENGTH + 0.012;
  g.add(nockCap);

  // Shiny steel broadhead tip
  const hd = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.072, 4), M.steelBright);
  hd.rotation.x = Math.PI / 2;
  hd.position.z = -0.036;
  g.add(hd);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.0092, 0.0092, 0.022, 10), M.rivet);
  collar.rotation.x = Math.PI / 2;
  collar.position.z = -0.074;
  g.add(collar);

  // High-contrast red & white fletching feathers
  const fletchGroup = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.135), i === 0 ? M.feather : M.featherRed);
    const a = (i * Math.PI * 2) / 3;
    f.rotation.set(0, 0, a);
    f.rotateX(Math.PI / 2);
    f.position.set(Math.cos(a) * 0.018, Math.sin(a) * 0.018, -0.845);
    fletchGroup.add(f);
  }
  g.add(fletchGroup);

  g.setFlex = (amp = 0) => {
    const attr = shGeo.attributes.position;
    const arr = attr.array;
    for (let i = 0; i < attr.count; i++) {
      const idx = i * 3;
      const z = basePos[idx + 2];
      const u = Math.max(0, Math.min(1, (-z - 0.075) / 0.86));
      const bend = Math.sin(u * Math.PI) * amp;
      arr[idx] = basePos[idx] + bend * 0.25;
      arr[idx + 1] = basePos[idx + 1] + bend;
    }
    attr.needsUpdate = true;
    fletchGroup.position.y = amp * 0.18;
  };
  g.setSpin = (rad = 0) => {
    fletchGroup.rotation.z = rad;
  };

  return shadow(g);
}

// ---------- Center-of-Mass (CoM) Arrow Wrapper for TRUE physical ricochet tumbling! ----------
// Local origin (0,0,0) = Center of Mass (0.34m behind broadhead tip).
// Tip is at local (0, 0, +ARROW_COM_OFFSET); tail nock is at local (0, 0, -(ARROW_LENGTH - ARROW_COM_OFFSET)).
export function arrowCoM() {
  const pivot = new THREE.Group();
  const inner = arrow();
  inner.position.z = ARROW_COM_OFFSET;
  pivot.add(inner);
  pivot.inner = inner;
  pivot.setFlex = (amp) => inner.setFlex(amp);
  pivot.setSpin = (rad) => inner.setSpin(rad);
  return pivot;
}

// ---------- bow (vertical, faces +Z, grip at origin), dynamic draw & post-release twang ----------
export function bow() {
  const M = materials();
  const g = new THREE.Group();
  const L = 0.72;
  const limbMesh = new THREE.Mesh(new THREE.BufferGeometry(), M.woodDark);
  g.add(limbMesh);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.14, 12), M.leather);
  g.add(grip);
  const s1 = new THREE.Mesh(new THREE.CylinderGeometry(0.0024, 0.0024, 1, 6), M.string);
  const s2 = s1.clone();
  g.add(s1, s2);
  const tmp = new THREE.Vector3();
  function seg(m, a, b) {
    m.position.copy(a).add(b).multiplyScalar(0.5);
    tmp.subVectors(b, a);
    m.scale.set(1, tmp.length(), 1);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tmp.normalize());
  }
  g.nock = new THREE.Vector3();
  g.update = (draw, vib = 0) => {
    const d = Math.max(0, draw);
    const k = 0.1 + 0.16 * d;
    const ys = L * (1 - 0.06 * d);
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const t = (i / 24) * 2 - 1;
      pts.push(new THREE.Vector3(0, t * ys, -k * t * t - 0.02 * Math.abs(t) ** 4 * (1 - d)));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    limbMesh.geometry.dispose();
    limbMesh.geometry = new THREE.TubeGeometry(curve, 44, 0.013, 8, false);
    const top = pts[24], bot = pts[0];
    g.nock.set(0, 0.035, -k - 0.02 - 0.56 * d + vib);
    seg(s1, top, g.nock);
    seg(s2, bot, g.nock);
  };
  g.update(0);
  return shadow(g);
}

// ---------- HEAVY CAST-IRON SKILLET with brittle hairline crack & impact smoke ----------
export function castIronSkillet() {
  const M = materials();
  const g = new THREE.Group();

  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.175, 0.0),
    new THREE.Vector2(0.186, 0.004),
    new THREE.Vector2(0.214, 0.064),
    new THREE.Vector2(0.219, 0.072),
    new THREE.Vector2(0.200, 0.076),
    new THREE.Vector2(0.194, 0.066),
    new THREE.Vector2(0.171, 0.018),
    new THREE.Vector2(0.0, 0.018),
  ];
  const bowlGeo = new THREE.LatheGeometry(pts, 64);
  bowlGeo.rotateX(-Math.PI / 2);
  const bowl = new THREE.Mesh(bowlGeo, M.castIron);
  bowl.position.z = 0.035;
  g.add(bowl);

  const flatCap = new THREE.Mesh(new THREE.CircleGeometry(0.174, 64), M.castIron);
  flatCap.position.z = 0.0358;
  g.add(flatCap);

  const rimTorus = new THREE.Mesh(new THREE.TorusGeometry(0.207, 0.008, 12, 64), M.castIronCut);
  rimTorus.position.z = -0.038;
  g.add(rimTorus);

  const heelRing = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.0045, 10, 56), M.castIronCut);
  heelRing.position.z = 0.0355;
  g.add(heelRing);

  const handleShape = new THREE.Shape();
  handleShape.moveTo(-0.024, 0);
  handleShape.lineTo(0.024, 0);
  handleShape.lineTo(0.028, -0.22);
  handleShape.quadraticCurveTo(0.026, -0.258, 0, -0.258);
  handleShape.quadraticCurveTo(-0.026, -0.258, -0.028, -0.22);
  handleShape.closePath();

  const hole = new THREE.Path();
  hole.absellipse(0, -0.224, 0.01, 0.018, 0, Math.PI * 2, false, 0);
  handleShape.holes.push(hole);

  const handleGeo = new THREE.ExtrudeGeometry(handleShape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  const handle = new THREE.Mesh(handleGeo, M.castIron);
  handle.position.set(0, -0.195, -0.018);
  handle.rotation.x = 0.06;
  g.add(handle);

  const ear = box(0.095, 0.044, 0.016, M.castIron, [0, 0.218, -0.018], [-0.08, 0, 0]);
  g.add(ear);

  shadow(g);

  // Radial brittle cast-iron hairline fracture decal on exterior bottom (+Z)
  _crackTex = _crackTex || crackTexture(88);
  const crackMat = new THREE.MeshBasicMaterial({
    map: _crackTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  });
  const crackMesh = new THREE.Mesh(new THREE.CircleGeometry(0.155, 48), crackMat);
  crackMesh.position.set(0, 0, 0.0375);
  crackMesh.renderOrder = 4;
  crackMesh.visible = false;
  crackMesh.userData.noShadow = true;
  g.add(crackMesh);

  // Invisible target disc for rippleOverlay
  const faceGeo = new THREE.CircleGeometry(0.172, 48);
  const faceMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.FrontSide });
  const face = new THREE.Mesh(faceGeo, faceMat);
  face.position.set(0, 0, 0.0385);
  face.castShadow = false;
  face.receiveShadow = false;
  g.add(face);

  g.face = face;
  g.bowl = bowl;
  g.grip = new THREE.Vector3(0, -0.31, -0.025);
  g.hitCenter = new THREE.Vector3(0, 0, 0.0385);
  g.setCrack = (amt = 0) => {
    crackMesh.visible = amt > 0.01;
    crackMat.opacity = Math.min(1, amt);
    crackMesh.scale.setScalar(0.45 + 0.55 * Math.min(1, amt));
  };
  return g;
}

// ---------- THIN SHINY ALUMINUM POT ----------
export function thinPot() {
  const M = materials();
  const g = new THREE.Group();

  const R = 0.165;
  const H = 0.21;
  const WALL = 0.0032;

  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(R, 0.0),
    new THREE.Vector2(R, H - 0.006),
    new THREE.Vector2(R + 0.007, H),
    new THREE.Vector2(R - WALL, H),
    new THREE.Vector2(R - WALL, WALL),
    new THREE.Vector2(0.0, WALL),
  ];
  const bodyGeo = new THREE.LatheGeometry(pts, 64);
  const body = new THREE.Mesh(bodyGeo, M.tinPot);
  body.position.y = -H / 2;
  g.add(body);

  const rib = new THREE.Mesh(new THREE.TorusGeometry(R + 0.0015, 0.0028, 8, 64), M.tinPot);
  rib.rotation.x = Math.PI / 2;
  rib.position.y = H * 0.18;
  g.add(rib);
  const rib2 = rib.clone();
  rib2.position.y = -H * 0.28;
  g.add(rib2);

  for (const s of [-1, 1]) {
    const loop = new THREE.Mesh(
      new THREE.TorusGeometry(0.042, 0.0075, 10, 24, Math.PI),
      M.bakelite
    );
    loop.position.set(s * (R + 0.002), 0.032, 0);
    loop.rotation.set(Math.PI / 2, 0, s > 0 ? -Math.PI / 2 : Math.PI / 2);
    g.add(loop);
    for (const dz of [-0.038, 0.038]) {
      const rv = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), M.steelDark);
      rv.position.set(s * (R + 0.003), 0.032, dz);
      g.add(rv);
    }
  }

  function makePuncture(zSign, isExit) {
    const pGroup = new THREE.Group();
    pGroup.position.set(0, 0.005, zSign * (R + 0.002));
    const darkHole = new THREE.Mesh(new THREE.CircleGeometry(0.025, 18), M.mouth);
    if (zSign < 0) darkHole.rotation.y = Math.PI;
    pGroup.add(darkHole);

    const petals = [];
    if (isExit) {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.25;
        const hinge = new THREE.Group();
        hinge.position.set(Math.cos(a) * 0.015, Math.sin(a) * 0.015, 0);
        hinge.rotation.z = a;
        const triShape = new THREE.Shape();
        triShape.moveTo(0, -0.013);
        triShape.lineTo(0.046, 0);
        triShape.lineTo(0, 0.013);
        triShape.closePath();
        const tri = new THREE.Mesh(
          new THREE.ExtrudeGeometry(triShape, { depth: 0.0028, bevelEnabled: false }),
          M.tinPot
        );
        tri.position.x = 0.002;
        hinge.add(tri);
        pGroup.add(hinge);
        petals.push(hinge);
      }
    } else {
      const dentRim = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.0046, 8, 24), M.tinPotDark);
      pGroup.add(dentRim);
    }
    pGroup.visible = false;
    g.add(pGroup);
    return {
      group: pGroup,
      setOpen(amt) {
        pGroup.visible = amt > 0.005;
        darkHole.scale.setScalar(0.35 + amt * 0.95);
        for (let i = 0; i < petals.length; i++) {
          petals[i].rotation.y = -(0.35 + amt * 1.15) * (0.85 + 0.2 * (i % 2));
        }
      },
    };
  }

  const entry = makePuncture(-1, false);
  const exit = makePuncture(1, true);

  const faceGeo = new THREE.CircleGeometry(0.115, 32);
  faceGeo.rotateY(Math.PI);
  const faceMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.FrontSide });
  const face = new THREE.Mesh(faceGeo, faceMat);
  face.position.set(0, 0.005, -(R + 0.004));
  g.add(face);

  shadow(g);
  face.castShadow = false;
  face.receiveShadow = false;

  g.radius = R;
  g.height = H;
  g.face = face;
  g.setPierce = (entryAmt, exitAmt) => {
    entry.setOpen(entryAmt);
    exit.setOpen(exitAmt);
  };
  return g;
}

// ---------- DIEGETIC 3D SLICED SKILLET & POT (replaces floating abstract 'L' blocks!) ----------
// Builds a real 3D skillet or aluminum pot split vertically along the z=0 plane into:
// - backHalf (stays grounded, exposes glowing solid metallic cross-section wall thickness!)
// - frontHalf (slides forward/down & fades cleanly when laser beam slices through!)
export function slicedVessel(kind = 'skillet') {
  const M = materials();
  const isSkillet = kind === 'skillet';
  const root = new THREE.Group();

  // Visual proportions exaggerated cleanly so 4.5 mm vs 0.6 mm (7.5x ratio!) reads unmistakably on phone screens!
  const R = isSkillet ? 0.165 : 0.145;
  const H = isSkillet ? 0.105 : 0.195;
  const WALL = isSkillet ? 0.028 : 0.0042; // ~6.7x crisp visual contrast!

  const pts = isSkillet
    ? [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(R - 0.018, 0.0),
        new THREE.Vector2(R, H),
        new THREE.Vector2(R - WALL, H),
        new THREE.Vector2(R - 0.018 - WALL * 0.85, WALL),
        new THREE.Vector2(0.0, WALL),
      ]
    : [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(R, 0.0),
        new THREE.Vector2(R, H),
        new THREE.Vector2(R - WALL, H),
        new THREE.Vector2(R - WALL, WALL),
        new THREE.Vector2(0.0, WALL),
      ];

  const mainMat = isSkillet ? M.castIron : M.tinPot;
  const cutMat = isSkillet ? M.cutFaceIron : M.cutFaceTin;

  // In Three.js LatheGeometry: x = r*sin(phi), z = r*cos(phi).
  // Back half (z <= 0) => phi in [PI/2, 3*PI/2], cut plane lies cleanly on z = 0 facing +Z toward camera!
  const backGroup = new THREE.Group();
  const backGeo = new THREE.LatheGeometry(pts, 44, Math.PI / 2, Math.PI);
  const backMesh = new THREE.Mesh(backGeo, mainMat);
  backGroup.add(backMesh);

  // Solid 2D cross-section U-cap closing the z = 0 cut plane (shows TRUE wall & base thickness!)
  const crossShape = new THREE.Shape();
  crossShape.moveTo(-R, H);
  crossShape.lineTo(-(isSkillet ? R - 0.018 : R), 0);
  crossShape.lineTo(isSkillet ? R - 0.018 : R, 0);
  crossShape.lineTo(R, H);
  crossShape.lineTo(R - WALL, H);
  crossShape.lineTo((isSkillet ? R - 0.018 - WALL * 0.85 : R - WALL), WALL);
  crossShape.lineTo(-(isSkillet ? R - 0.018 - WALL * 0.85 : R - WALL), WALL);
  crossShape.lineTo(-(R - WALL), H);
  crossShape.closePath();

  const capMesh = new THREE.Mesh(new THREE.ShapeGeometry(crossShape), cutMat);
  capMesh.position.z = 0.002;
  backGroup.add(capMesh);

  // Add unmistakable real vessel handle(s) angled neatly inside back-half bounds (zero side clipping!)
  if (isSkillet) {
    const hdl = box(0.032, 0.020, 0.13, M.castIron, [0, H - 0.012, -R - 0.055], [0.12, 0, 0]);
    backGroup.add(hdl);
  } else {
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.0065, 8, 20, Math.PI), M.bakelite);
      ear.position.set(s * (R + 0.002), H * 0.65, -0.022);
      ear.rotation.set(Math.PI / 2, 0, s > 0 ? -Math.PI / 2 : Math.PI / 2);
      backGroup.add(ear);
    }
  }
  root.add(backGroup);

  // Front half (z >= 0) => phi in [-PI/2, PI/2], slides forward toward +Z & fades cleanly after laser cuts!
  const frontMat = mainMat.clone();
  frontMat.transparent = true;
  const frontGroup = new THREE.Group();
  const frontGeo = new THREE.LatheGeometry(pts, 44, -Math.PI / 2, Math.PI);
  const frontMesh = new THREE.Mesh(frontGeo, frontMat);
  frontGroup.add(frontMesh);
  root.add(frontGroup);

  // Consistent luminous caliper bar directly under the bottom thickness (high contrast!)
  const caliperGroup = new THREE.Group();
  const calColor = isSkillet ? 0xffd147 : 0x38bdf8;
  const calMat = new THREE.MeshBasicMaterial({ color: calColor, toneMapped: false });
  // Vertical caliper hugging the right cross-section wall so thickness jumps off screen!
  const calX = R - WALL * 0.5;
  const calY = H + 0.028;
  const span = Math.max(WALL, 0.008);
  caliperGroup.add(box(span + 0.006, 0.008, 0.008, calMat, [calX, calY, 0.008]));
  caliperGroup.add(box(0.007, 0.032, 0.008, calMat, [R + 0.002, calY - 0.004, 0.008]));
  caliperGroup.add(box(0.007, 0.032, 0.008, calMat, [R - WALL - 0.002, calY - 0.004, 0.008]));
  caliperGroup.visible = false;
  root.add(caliperGroup);

  shadow(root);
  capMesh.castShadow = false;

  root.setSplit = (amt = 0) => {
    const a = Math.max(0, Math.min(1, amt));
    frontGroup.position.set(0, -a * 0.07, a * 0.28);
    frontGroup.rotation.x = a * 0.35;
    frontMat.opacity = Math.max(0, 1 - a * 1.15);
    frontGroup.visible = frontMat.opacity > 0.02;
    capMesh.visible = a > 0.01;
  };
  root.setCaliper = (showAmt = 0) => {
    caliperGroup.visible = showAmt > 0.02;
    caliperGroup.scale.setScalar(Math.max(0.01, showAmt));
  };
  root.setSplit(0);
  return root;
}

// ---------- Sleek Studio Testing Bench (grounds Shot 4 cutaway & Shot 6 thin pot cleanly!) ----------
export function studioBench(topY = 1.08, width = 1.15, depth = 0.54) {
  const M = materials();
  const g = new THREE.Group();
  g.add(contactShadow(width * 0.65, depth * 0.72, 0.62));

  // Dark slate bench slab + metallic beveled edge trim
  const slab = box(width, 0.055, depth, M.benchTop, [0, topY - 0.028, 0]);
  const trim = box(width + 0.016, 0.016, depth + 0.016, M.benchTrim, [0, topY - 0.008, 0]);
  g.add(slab, trim);

  // Subtle metric ruler ticks on the front trim face (grounds scientific test aesthetic!)
  for (let i = -4; i <= 4; i++) {
    const tickH = i % 2 === 0 ? 0.024 : 0.014;
    g.add(box(0.005, tickH, 0.004, M.steelBright, [i * (width * 0.1), topY - 0.032, depth / 2 + 0.003]));
  }

  // 4 clean inset metallic legs + lower crossbar
  const lx = width * 0.42;
  const lz = depth * 0.38;
  const legH = topY - 0.055;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(box(0.042, legH, 0.042, M.benchLeg, [sx * lx, legH / 2, sz * lz]));
    }
  }
  g.add(box(lx * 2, 0.028, 0.028, M.benchLeg, [0, legH * 0.28, -lz]));
  g.add(box(lx * 2, 0.028, 0.028, M.benchLeg, [0, legH * 0.28, lz]));

  return shadow(g);
}

// ---------- Crisp 2-line measurement badge & single-line pill badge ----------
export function calloutBadge(line1, line2, accent = '#ffd147', width = 0.34) {
  const tex = badgeTexture(line1, line2, accent);
  const aspect = 230 / 512;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, width * aspect), mat);
  m.renderOrder = 8;
  return m;
}

export function pillBadge(text, opts = {}, width = 0.44) {
  const tex = pillTexture(text, opts);
  const aspect = 148 / 640;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, width * aspect), mat);
  m.renderOrder = 9;
  return m;
}

// ---------- 3D Radial Speed Lines for Arrow Follow-Cam (200 km/jam!) ----------
export function speedLines(count = 36, seed = 41) {
  const r = rng(seed);
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: 0xe6f4ff,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const items = [];
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2;
    const rad = 0.16 + r() * 0.72;
    const len = 0.45 + r() * 0.95;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, len, 5), mat);
    m.rotation.x = Math.PI / 2;
    const z0 = (r() - 0.5) * 6.0;
    m.position.set(Math.cos(a) * rad, Math.sin(a) * rad, z0);
    g.add(m);
    items.push({ m, z0, speed: 6.5 + r() * 5.5 });
  }
  g.update = (t) => {
    for (const it of items) {
      let z = ((it.z0 - t * it.speed) % 6.0);
      if (z < -3.0) z += 6.0;
      it.m.position.z = z;
    }
  };
  return g;
}

// ---------- Soft deterministic rising smoke wisps from cracked hot cast-iron ----------
export function smokePuffs(count = 10, seed = 63) {
  const r = rng(seed);
  _smokeTex = _smokeTex || smokeTexture();
  const g = new THREE.Group();
  const items = [];
  for (let i = 0; i < count; i++) {
    const mat = new THREE.SpriteMaterial({
      map: _smokeTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    g.add(sp);
    items.push({
      sp,
      mat,
      offset: (i / count) * 1.8,
      driftX: (r() - 0.5) * 0.12,
      driftZ: (r() - 0.5) * 0.06,
      life: 1.4 + r() * 0.5,
      baseSize: 0.055 + r() * 0.04,
    });
  }
  g.update = (t, active = 1) => {
    for (const it of items) {
      if (t <= 0 || active <= 0.01) {
        it.sp.visible = false;
        continue;
      }
      const age = (t + it.offset) % it.life;
      const u = age / it.life;
      it.sp.visible = true;
      it.sp.position.set(
        it.driftX * age + Math.sin(age * 4 + it.offset * 5) * 0.018,
        age * 0.24,
        it.driftZ * age
      );
      it.sp.scale.setScalar(it.baseSize * (0.6 + u * 2.2));
      it.mat.opacity = Math.sin(u * Math.PI) * 0.36 * active;
    }
  };
  return g;
}

// ---------- expanding tap/clang ring ----------
export function pingRing(color = 0xfff3cc, inner = 0.018, outer = 0.028) {
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const m = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 32), mat);
  m.set = (dt, life = 0.35, maxScale = 3.2) => {
    if (dt < 0 || dt > life) { m.visible = false; return; }
    const u = dt / life;
    m.visible = true;
    m.scale.setScalar(0.5 + u * maxScale);
    m.material.opacity = (1 - u) * (1 - u) * 0.92;
  };
  m.visible = false;
  return m;
}

// ---------- effects ----------
export function glowSprite(color = 0xffffff, size = 1) {
  _glow = _glow || glowTexture();
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: _glow,
      color,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    })
  );
  s.scale.setScalar(size);
  return s;
}

export function sparks(
  count = 60,
  { speed = 2.5, spread = 1, gravity = -6, life = 0.6, color = [1, 0.75, 0.3], size = 0.02, seed = 9, dir = new THREE.Vector3(0, 0, 1) } = {}
) {
  const r = rng(seed);
  _glow = _glow || glowTexture();
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size,
    map: _glow,
    vertexColors: true,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  const V = [];
  const Lf = [];
  const d = dir.clone().normalize();
  for (let i = 0; i < count; i++) {
    const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5)
      .normalize()
      .multiplyScalar(spread)
      .add(d)
      .normalize()
      .multiplyScalar(speed * (0.35 + r() * 0.9));
    V.push(v);
    Lf.push(life * (0.4 + r() * 0.8));
  }
  pts.update = (t) => {
    for (let i = 0; i < count; i++) {
      const tt = Math.max(0, t);
      const v = V[i];
      pos[i * 3] = v.x * tt;
      pos[i * 3 + 1] = v.y * tt + 0.5 * gravity * tt * tt;
      pos[i * 3 + 2] = v.z * tt;
      const a = t < 0 ? 0 : Math.max(0, 1 - tt / Lf[i]);
      col[i * 3] = color[0] * a * 3.0;
      col[i * 3 + 1] = color[1] * a * 3.0;
      col[i * 3 + 2] = color[2] * a * 3.0;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  };
  pts.update(-1);
  return pts;
}

export function debrisChips(count = 20, { color = 0xd6dce4, speed = 1.8, gravity = -5.5, life = 1.1, seed = 77, dir = new THREE.Vector3(0, 0, 1), size = 0.012 } = {}) {
  const r = rng(seed);
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, metalness: 0.9, roughness: 0.25, side: THREE.DoubleSide });
  const items = [];
  const d = dir.clone().normalize();
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(size * (0.8 + r()), size * 0.3, size * (0.6 + r() * 0.8)), mat);
    g.add(m);
    const v = new THREE.Vector3(r() - 0.5, r() - 0.35, r() - 0.5)
      .normalize()
      .multiplyScalar(0.9)
      .add(d)
      .normalize()
      .multiplyScalar(speed * (0.4 + r() * 0.85));
    items.push({ m, v, spin: [r() * 14 - 7, r() * 14 - 7, r() * 14 - 7], life: life * (0.55 + r() * 0.5) });
  }
  g.update = (t) => {
    for (const it of items) {
      if (t <= 0 || t > it.life) { it.m.visible = false; continue; }
      it.m.visible = true;
      it.m.position.set(it.v.x * t, it.v.y * t + 0.5 * gravity * t * t, it.v.z * t);
      it.m.rotation.set(it.spin[0] * t, it.spin[1] * t, it.spin[2] * t);
      const s = 1 - Math.max(0, (t - it.life * 0.65) / (it.life * 0.35));
      it.m.scale.setScalar(s);
    }
  };
  g.update(-1);
  return g;
}

export function streak(color = 0xfff2dd) {
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 1, 8, 1, true),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
  );
  const tmp = new THREE.Vector3();
  m.set = (a, b, r = 0.003, op = 0.7) => {
    m.position.copy(a).add(b).multiplyScalar(0.5);
    tmp.subVectors(b, a);
    const L = tmp.length();
    m.scale.set(r, Math.max(L, 1e-4), r);
    if (L > 1e-5) m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tmp.normalize());
    m.material.opacity = op;
    m.visible = op > 0.001 && L > 1e-4;
  };
  return m;
}

// ---------- red force ripple overlay ----------
const NOISE = `
float h3(vec3 p){ p = fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;

export function rippleOverlay(target) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uCenter: { value: new THREE.Vector3() },
      uRadius: { value: 0 },
      uAmp: { value: 0 },
      uTime: { value: 0 },
      uRings: { value: 180 },
      uSpot: { value: 0.035 },
      uBlot: { value: 0 },
      uSpotAmp: { value: 1 },
    },
    vertexShader: `varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:
      NOISE +
      `
      uniform vec3 uCenter; uniform float uRadius,uAmp,uTime,uRings,uSpot,uBlot,uSpotAmp; varying vec3 vPos;
      void main(){
        float d = distance(vPos, uCenter);
        float front = 1.0 - smoothstep(uRadius*0.72, uRadius, d);
        float wob = n3(vPos*32.0)*0.012;
        float rings = pow(0.5 + 0.5*sin((d + wob*0.4)*uRings - uTime*10.0), 6.0);
        float fall = mix(1.0, 0.42, clamp(d/max(uRadius,1e-3), 0., 1.));
        float bl = smoothstep(0.55, 0.8, n3(vPos*22.0 + vec3(0.,uTime*0.3,0.))*0.7 + n3(vPos*60.0)*0.3);
        float core = exp(-d*d/(uSpot*uSpot));
        float a = (rings*0.9*fall)*front*uAmp + bl*uBlot*front + core*uSpotAmp*uAmp;
        a = clamp(a, 0., 1.);
        vec3 c = mix(vec3(0.95, 0.06, 0.08), vec3(1.0, 0.52, 0.44), core*0.6 + rings*0.28);
        gl_FragColor = vec4(c*(1.0 + core*0.85), a*0.92);
      }`,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -5,
    side: THREE.DoubleSide,
  });
  const m = new THREE.Mesh(target.geometry, mat);
  m.renderOrder = 6;
  target.add(m);
  return m;
}
