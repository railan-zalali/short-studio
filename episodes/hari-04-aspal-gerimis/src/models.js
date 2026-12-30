// Procedural 3D Hero Assets for Hari 04 (Aspal Paling Licin di 10 Menit Pertama Gerimis).
// Prop-first mechanical & physical realism — ZERO stiff capsule human rigs, ZERO external downloads!
import * as THREE from 'three';
import {
  createAsphaltTextures,
  createBrakeRotorTexture,
  createCrossSectionSideTexture,
  createDuskSkyTexture,
  createRubberBlockTexture,
  createStoneTexture,
  createTireTreadTextures,
} from './textures.js';
import {
  makeLaserSliceMaterial,
  makeOilCrestMaterial,
  makeOilFilmMaterial,
  makePressureRippleMaterial,
  makeWaterCrossSectionMaterial,
} from './shaders.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createStreetWorld() {
  const group = new THREE.Group();
  const asphaltTex = createAsphaltTextures();

  // Soft curved dusk sky dome backdrop (rich slate-blue overcast twilight — ZERO black void!)
  const skyTex = createDuskSkyTexture();
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(95, 32, 20),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
  );
  group.add(skyDome);

  // Rich wet dusk asphalt road plane (y = 0) — hidden during cross-section macro shots!
  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltTex.color,
    roughnessMap: asphaltTex.rough,
    bumpMap: asphaltTex.bump,
    bumpScale: 0.042,
    color: 0x9aa4b0,
    roughness: 0.34,
    metalness: 0.30,
  });
  const roadGroup = new THREE.Group();
  const road = new THREE.Mesh(new THREE.PlaneGeometry(16, 110), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0, -24);
  road.receiveShadow = true;
  roadGroup.add(road);

  // Outer ground shoulders so no edge ever drops into void
  const shoulderMat = new THREE.MeshStandardMaterial({ color: 0x333a44, roughness: 0.88, metalness: 0.05 });
  const shoulderL = new THREE.Mesh(new THREE.PlaneGeometry(34, 110), shoulderMat);
  shoulderL.rotation.x = -Math.PI / 2;
  shoulderL.position.set(-25, -0.02, -24);
  shoulderL.receiveShadow = true;
  roadGroup.add(shoulderL);
  const shoulderR = shoulderL.clone();
  shoulderR.position.x = 25;
  roadGroup.add(shoulderR);

  // Concrete curbs along road edges
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x626b78, roughness: 0.82, metalness: 0.04 });
  [-4.6, 4.6].forEach((cx) => {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 110), curbMat);
    curb.position.set(cx, 0.08, -24);
    curb.receiveShadow = true;
    curb.castShadow = true;
    roadGroup.add(curb);
  });

  // Indonesian dashed white center line + subtle yellow outer edge guide lines (scrollable group!)
  const markGroup = new THREE.Group();
  const dashMat = new THREE.MeshStandardMaterial({ color: 0xdce2e8, roughness: 0.56, metalness: 0.08 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xdcb444, roughness: 0.58, metalness: 0.08 });
  for (let i = -8; i < 24; i++) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 2.2), dashMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(0, 0.008, -i * 4.5);
    markGroup.add(dash);
  }
  [-4.15, 4.15].forEach((lx) => {
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 110), yellowMat);
    edge.rotation.x = -Math.PI / 2;
    edge.position.set(lx, 0.007, -24);
    markGroup.add(edge);
  });
  roadGroup.add(markGroup);
  group.add(roadGroup);

  // Warm dusk streetlamp poles & glowing pools for rich bokeh depth & road reflections!
  const polesGroup = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x454f5d, roughness: 0.52, metalness: 0.65 });
  const lampHeadMat = new THREE.MeshBasicMaterial({ color: 0xffd592 });
  const poolMat = new THREE.MeshBasicMaterial({
    color: 0xffbe68,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  for (let i = 0; i < 7; i++) {
    const z = 8 - i * 11.5;
    [-5.1, 5.1].forEach((px) => {
      const sgn = px < 0 ? 1 : -1;
      const pole = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.6, 10), poleMat);
      post.position.set(px, 2.8, z);
      pole.add(post);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.09, 0.09), poleMat);
      arm.position.set(px + sgn * 0.82, 5.45, z);
      pole.add(arm);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.09, 0.26), lampHeadMat);
      bulb.position.set(px + sgn * 1.48, 5.38, z);
      pole.add(bulb);
      // Soft streetlight glow halo
      const halo = new THREE.Mesh(
        new THREE.CircleGeometry(1.25, 24),
        new THREE.MeshBasicMaterial({
          color: 0xffcc77,
          transparent: true,
          opacity: 0.16,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
        })
      );
      halo.position.set(px + sgn * 1.48, 5.35, z);
      pole.add(halo);
      // Elongated specular reflection ribbon on wet road directly below each lamp
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 4.8), poolMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(px + sgn * 1.6, 0.011, z + 0.6);
      pole.add(pool);
      polesGroup.add(pole);
    });
  }
  group.add(polesGroup);

  // Subtle low distant skyline silhouettes behind fog for city grounding
  const bldgGroup = new THREE.Group();
  const rng = mulberry32(0x8812aa);
  const bldgMat = new THREE.MeshStandardMaterial({ color: 0x263446, roughness: 0.9, metalness: 0.1 });
  const winMat = new THREE.MeshBasicMaterial({ color: 0xffcf7e, transparent: true, opacity: 0.42 });
  for (let i = 0; i < 24; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const w = 3.2 + rng() * 4.5;
    const h = 4.5 + rng() * 11.5;
    const d = 3.0 + rng() * 4.0;
    const bx = side * (9.5 + rng() * 12.0);
    const bz = 4 - Math.floor(i / 2) * 7.0 - rng() * 2.5;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bldgMat);
    b.position.set(bx, h / 2, bz);
    bldgGroup.add(b);
    if (rng() > 0.35) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.35), winMat);
      win.position.set(bx - side * (w * 0.51), h * (0.4 + rng() * 0.4), bz + (rng() - 0.5) * d * 0.4);
      win.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      bldgGroup.add(win);
    }
  }
  group.add(bldgGroup);

  // Focused thin-film iridescent rainbow oil-water slick ribbon sitting right along tire lane!
  const oilMat = makeOilFilmMaterial();
  const oilSheet = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 14.0, 1, 1), oilMat);
  oilSheet.rotation.x = -Math.PI / 2;
  oilSheet.position.set(0, 0.015, 0.6);
  group.add(oilSheet);

  // Subtle red traction-warning arc right at the tire contact patch during slip beats
  const warnArcMat = new THREE.MeshBasicMaterial({
    color: 0xff4b4b,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const warnArc = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.54, 48), warnArcMat);
  warnArc.rotation.x = -Math.PI / 2;
  warnArc.position.set(0, 0.022, 0.0);
  group.add(warnArc);

  return { group, roadGroup, roadMat, asphaltTex, markGroup, polesGroup, bldgGroup, oilMat, oilSheet, warnArc, warnArcMat };
}

// Parametric smooth loft generator for studio-grade sculpted fuel tanks & aerodynamic tail cowls!
function buildLoftedShell(stations, radialSegs = 32, capEnds = true) {
  // Each station: { z, yBot, yTop, halfW, shoulderPow, kneeCut, spineRidge }
  const rows = stations.length;
  const cols = radialSegs + 1;
  const baseVerts = rows * cols;
  const totalVerts = capEnds ? baseVerts + 2 : baseVerts;
  const positions = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = [];

  for (let r = 0; r < rows; r++) {
    const s = stations[r];
    const yMid = (s.yBot + s.yTop) * 0.5;
    const hHalf = Math.max(0.004, (s.yTop - s.yBot) * 0.5);
    const vCoord = r / (rows - 1);
    for (let c = 0; c < cols; c++) {
      const u = c / radialSegs;
      const theta = u * Math.PI * 2; // 0 = top (+Y), pi/2 = right (+X), pi = bottom (-Y)
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const p = s.shoulderPow || 2.0;
      let rx = Math.sign(sinT) * Math.pow(Math.abs(sinT), 2 / p) * s.halfW;
      let ry = Math.sign(cosT) * Math.pow(Math.abs(cosT), 2 / p) * hHalf;
      // Subtle athletic knee grip concavity along lower side flanks
      if (s.kneeCut && cosT < 0.22 && cosT > -0.78) {
        const pinch = Math.sin(((cosT + 0.78) / 1.0) * Math.PI) * s.kneeCut;
        rx *= 1 - pinch;
      }
      // Subtle sculpted centerline ridge along top crown
      if (s.spineRidge && cosT > 0.72) {
        ry += Math.pow((cosT - 0.72) / 0.28, 2) * s.spineRidge;
      }
      const idx = (r * cols + c) * 3;
      positions[idx] = rx;
      positions[idx + 1] = yMid + ry;
      positions[idx + 2] = s.z;
      const uidx = (r * cols + c) * 2;
      uvs[uidx] = u;
      uvs[uidx + 1] = vCoord;
    }
  }

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, d, b, b, d, e);
    }
  }

  if (capEnds) {
    const s0 = stations[0];
    const sN = stations[rows - 1];
    const cStart = baseVerts;
    const cEnd = baseVerts + 1;
    positions[cStart * 3] = 0;
    positions[cStart * 3 + 1] = (s0.yBot + s0.yTop) * 0.5;
    positions[cStart * 3 + 2] = s0.z;
    uvs[cStart * 2] = 0.5;
    uvs[cStart * 2 + 1] = 0.0;

    positions[cEnd * 3] = 0;
    positions[cEnd * 3 + 1] = (sN.yBot + sN.yTop) * 0.5;
    positions[cEnd * 3 + 2] = sN.z;
    uvs[cEnd * 2] = 0.5;
    uvs[cEnd * 2 + 1] = 1.0;

    for (let c = 0; c < cols - 1; c++) {
      indices.push(cStart, c, c + 1);
      const lastRow = (rows - 1) * cols;
      indices.push(cEnd, lastRow + c + 1, lastRow + c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Sleek full-face helmeted armored motorcycle rider (ZERO stiff exposed capsule joints / blank face!).
// Hands dynamically track exact steering handlebar grip anchors even during counter-steer!
export function createRiderRig() {
  const riderRoot = new THREE.Group(); // mounted on bikeMain.leanPivot!

  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x262f3c, roughness: 0.68, metalness: 0.14 });
  const jacketHiVisMat = new THREE.MeshStandardMaterial({ color: 0x38e8ff, roughness: 0.36, metalness: 0.25, emissive: 0x0b4c5e, emissiveIntensity: 0.35 });
  const armorMat = new THREE.MeshStandardMaterial({ color: 0x3c4553, roughness: 0.38, metalness: 0.55 });
  const jeansMat = new THREE.MeshStandardMaterial({ color: 0x2e3b4e, roughness: 0.88, metalness: 0.04 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x1f242c, roughness: 0.52, metalness: 0.24 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x20252d, roughness: 0.56, metalness: 0.20 });
  const helmetShellMat = new THREE.MeshPhysicalMaterial({
    color: 0xeef3f8,
    roughness: 0.16,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const helmetStripeMat = new THREE.MeshPhysicalMaterial({ color: 0xff4b4b, roughness: 0.20, clearcoat: 0.9 });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x121d2b,
    roughness: 0.06,
    metalness: 0.88,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });

  // Pelvis seated cleanly inside the sculpted rider saddle (y=1.28, z=-0.78)
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 14), jeansMat);
  pelvis.scale.set(1.08, 0.72, 1.05);
  pelvis.position.set(0, 1.32, -0.76);
  pelvis.castShadow = true;
  riderRoot.add(pelvis);

  // Upper body pivot leans forward dynamically & counter-shifts during rear-end skids!
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 1.34, -0.78);
  torsoPivot.rotation.x = -0.44; // athletic streetfighter forward lean toward handlebars (-Z)!
  riderRoot.add(torsoPivot);

  // Smooth lofted athletic riding jacket torso (tapered waist, rounded shoulders, organic back!)
  const torsoGeo = buildLoftedShell([
    { z: -0.02, yBot: -0.10, yTop: 0.10, halfW: 0.145, shoulderPow: 1.95 },
    { z:  0.07, yBot: -0.13, yTop: 0.13, halfW: 0.185, shoulderPow: 2.0 },
    { z:  0.19, yBot: -0.15, yTop: 0.15, halfW: 0.215, shoulderPow: 2.05 },
    { z:  0.34, yBot: -0.16, yTop: 0.165, halfW: 0.245, shoulderPow: 2.1 },
    { z:  0.48, yBot: -0.155, yTop: 0.165, halfW: 0.265, shoulderPow: 2.05 },
    { z:  0.58, yBot: -0.13, yTop: 0.135, halfW: 0.23, shoulderPow: 1.95 },
    { z:  0.64, yBot: -0.095, yTop: 0.095, halfW: 0.145, shoulderPow: 1.85 },
  ], 32, true);
  // Orient loft axis (+Z) upright along (+Y) so chest faces -Z and back faces +Z
  torsoGeo.rotateX(-Math.PI / 2);
  const torsoMesh = new THREE.Mesh(torsoGeo, jacketMat);
  torsoMesh.castShadow = true;
  torsoPivot.add(torsoMesh);

  // Curved reflective high-vis rain chevron strip hugging upper back contour!
  const hiVisArc = new THREE.Mesh(
    new THREE.TorusGeometry(0.185, 0.015, 8, 22, 1.48),
    jacketHiVisMat
  );
  hiVisArc.rotation.x = Math.PI / 2;
  hiVisArc.rotation.z = 0.83;
  hiVisArc.position.set(0, 0.45, -0.005);
  hiVisArc.scale.set(1.06, 0.92, 1.0);
  torsoPivot.add(hiVisArc);

  // Sleek low-profile aerodynamic spine hump seamlessly blended onto upper back
  const backHumpGeo = buildLoftedShell([
    { z: -0.08, yBot: -0.04, yTop: 0.04, halfW: 0.055, shoulderPow: 1.8 },
    { z:  0.04, yBot: -0.075, yTop: 0.08, halfW: 0.105, shoulderPow: 1.9 },
    { z:  0.18, yBot: -0.085, yTop: 0.09, halfW: 0.118, shoulderPow: 1.9 },
    { z:  0.30, yBot: -0.055, yTop: 0.055, halfW: 0.078, shoulderPow: 1.8 },
  ], 22, true);
  backHumpGeo.rotateX(-Math.PI / 2);
  const backHump = new THREE.Mesh(backHumpGeo, armorMat);
  backHump.position.set(0, 0.30, 0.125);
  backHump.scale.set(1.0, 1.0, 0.68);
  torsoPivot.add(backHump);

  // Raised armored collar completely concealing neck joint!
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.15, 0.11, 18), jacketMat);
  collar.position.set(0, 0.63, 0.0);
  torsoPivot.add(collar);

  // Full-face sport helmet pivot (turns subtly ahead of bike recovery = gaze-leading!)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.78, -0.02);
  headPivot.rotation.x = 0.40; // lifts chin upright facing forward road (-Z)!
  torsoPivot.add(headPivot);

  const helmBase = new THREE.Mesh(new THREE.SphereGeometry(0.185, 28, 22), helmetShellMat);
  helmBase.scale.set(0.94, 1.02, 1.18);
  helmBase.castShadow = true;
  headPivot.add(helmBase);

  // Subtle racing crimson stripe & rear aero spoiler on helmet
  const hStripe = new THREE.Mesh(
    new THREE.TorusGeometry(0.175, 0.022, 10, 28, Math.PI * 1.15),
    helmetStripeMat
  );
  hStripe.rotation.y = Math.PI / 2;
  hStripe.rotation.z = -0.25;
  hStripe.scale.set(1.12, 1.02, 1.0);
  headPivot.add(hStripe);

  const hSpoiler = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.12), armorMat);
  hSpoiler.position.set(0, 0.07, 0.21);
  hSpoiler.rotation.x = 0.28;
  headPivot.add(hSpoiler);

  // Glossy dark tinted curved visor centered dead-straight forward (-Z)!
  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.184, 24, 14, -Math.PI * 0.88, Math.PI * 0.76, Math.PI * 0.25, Math.PI * 0.34),
    visorMat
  );
  visor.scale.set(0.95, 1.02, 1.20);
  headPivot.add(visor);

  // Armored shoulders + jacketed arms with dynamic steering grip tracking!
  const armParts = [];
  [-1, 1].forEach((sgn) => {
    // Hard-shell shoulder armor cap hiding ball joint completely!
    const shCap = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), armorMat);
    shCap.scale.set(0.95, 0.85, 1.15);
    shCap.position.set(sgn * 0.265, 0.54, 0.0);
    torsoPivot.add(shCap);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.060, 0.34, 12), jacketMat);
    upperArm.castShadow = true;
    riderRoot.add(upperArm);

    const elbowPad = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), armorMat);
    riderRoot.add(elbowPad);

    const foreArm = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.048, 0.34, 12), jacketMat);
    foreArm.castShadow = true;
    riderRoot.add(foreArm);

    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), gloveMat);
    glove.scale.set(0.9, 0.75, 1.2);
    riderRoot.add(glove);

    armParts.push({ sgn, upperArm, elbowPad, foreArm, glove });
  });

  // Helper to align a cylinder cleanly between 3D points A and B inside riderRoot space
  const _up = new THREE.Vector3(0, 1, 0);
  const _dir = new THREE.Vector3();
  const _mid = new THREE.Vector3();
  function placeSeg(mesh, a, b) {
    _mid.addVectors(a, b).multiplyScalar(0.5);
    _dir.subVectors(b, a);
    const len = _dir.length();
    mesh.position.copy(_mid);
    mesh.scale.set(1, len / 0.34, 1);
    if (len > 1e-4) mesh.quaternion.setFromUnitVectors(_up, _dir.normalize());
  }

  // Legs hugging sculpted tank knees -> armored knee sliders -> sturdy riding boots resting on pegs (±0.29, 0.62, -0.78)!
  [-1, 1].forEach((sgn) => {
    const hip = new THREE.Vector3(sgn * 0.16, 1.26, -0.80);
    const knee = new THREE.Vector3(sgn * 0.29, 1.04, -1.24);
    const ankle = new THREE.Vector3(sgn * 0.29, 0.68, -0.82);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.34, 12), jeansMat);
    thigh.castShadow = true;
    placeSeg(thigh, hip, knee);
    riderRoot.add(thigh);

    const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.078, 12, 10), armorMat);
    kneePad.position.copy(knee);
    riderRoot.add(kneePad);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.34, 12), jeansMat);
    shin.castShadow = true;
    placeSeg(shin, knee, ankle);
    riderRoot.add(shin);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.26), bootMat);
    boot.position.set(sgn * 0.29, 0.65, -0.86);
    boot.rotation.x = 0.08;
    boot.castShadow = true;
    riderRoot.add(boot);
  });

  // Update rider hands onto live handlebar grip anchors & subtle micro-acting!
  const _shLocal = new THREE.Vector3();
  const _gripBike = new THREE.Vector3();
  const _elbow = new THREE.Vector3();
  function updatePose(steerAngle, leanShift, headYaw, breath) {
    torsoPivot.rotation.z = leanShift;
    torsoPivot.rotation.x = -0.44 + breath * 0.018;
    headPivot.rotation.y = headYaw;
    headPivot.rotation.z = -leanShift * 0.45;
    torsoPivot.updateMatrixWorld(true);

    // Exact handlebar grip local coords inside steerTurnGroup rotated by RAKE=0.418 at (0,1.52,-1.76)
    const RAKE = 0.418;
    const cosR = Math.cos(RAKE), sinR = Math.sin(RAKE);
    const cosS = Math.cos(steerAngle), sinS = Math.sin(steerAngle);
    for (const a of armParts) {
      // Shoulder position transformed into riderRoot coords
      _shLocal.set(a.sgn * 0.265, 0.54, 0.0);
      _shLocal.applyEuler(torsoPivot.rotation).add(torsoPivot.position);

      // Grip inside steerTurnGroup: (sgn * 0.40, 0.16, 0.06)
      const gx0 = a.sgn * 0.40;
      const gy0 = 0.16;
      const gz0 = 0.06;
      // Rotate around steer Y
      const gx1 = gx0 * cosS + gz0 * sinS;
      const gz1 = -gx0 * sinS + gz0 * cosS;
      // Rotate around fork rake X (+RAKE) & translate to head tube (0, 1.52, -1.76)
      const gy2 = gy0 * cosR - gz1 * sinR;
      const gz2 = gy0 * sinR + gz1 * cosR;
      _gripBike.set(gx1, 1.52 + gy2, -1.76 + gz2);

      // Natural slightly bent outward/downward elbow midpoint
      _elbow.addVectors(_shLocal, _gripBike).multiplyScalar(0.5);
      _elbow.x += a.sgn * 0.14;
      _elbow.y -= 0.08;
      _elbow.z += 0.04;

      placeSeg(a.upperArm, _shLocal, _elbow);
      a.elbowPad.position.copy(_elbow);
      placeSeg(a.foreArm, _elbow, _gripBike);
      a.glove.position.copy(_gripBike);
    }
  }
  updatePose(0, 0, 0, 0);

  return { riderRoot, torsoPivot, headPivot, updatePose };
}
// sculpted fuel tank, side fairings, stepped seat, engine block, exhaust muffler, LED headlight & tail, kickstand).
// Prop-first mechanical realism — ZERO stiff capsule human rigs!
function buildWheelAssembly(tireTex, rotorTex, { tireR = 0.62, halfW = 0.145, isRear = true } = {}) {
  const wheelHub = new THREE.Group();
  const spinGroup = new THREE.Group();
  wheelHub.add(spinGroup);

  const innerR = isRear ? 0.42 : 0.435;
  const pts = [];
  const profileSteps = 18;
  for (let i = 0; i <= profileSteps; i++) {
    const u = i / profileSteps;
    const ang = (u - 0.5) * Math.PI;
    const x = Math.sin(ang) * halfW * 1.06;
    const r = innerR + Math.cos(ang * 0.92) * (tireR - innerR);
    pts.push(new THREE.Vector2(r, x));
  }
  const tireGeo = new THREE.LatheGeometry(pts, 56);
  tireGeo.rotateZ(Math.PI / 2);
  const pos = tireGeo.attributes.position;
  const uv = tireGeo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const theta = Math.atan2(vy, vz);
    uv.setXY(i, (vx / (halfW * 1.06)) * 0.5 + 0.5, ((theta + Math.PI) / (Math.PI * 2)) * 2.0);
  }
  uv.needsUpdate = true;
  tireGeo.computeVertexNormals();

  const tireMat = new THREE.MeshStandardMaterial({
    map: tireTex.color,
    bumpMap: tireTex.bump,
    bumpScale: 0.048,
    roughnessMap: tireTex.rough,
    roughness: 0.54,
    metalness: 0.14,
  });
  const tireMesh = new THREE.Mesh(tireGeo, tireMat);
  tireMesh.castShadow = true;
  tireMesh.receiveShadow = true;
  spinGroup.add(tireMesh);

  const rimMat = new THREE.MeshStandardMaterial({ color: 0x3b4452, roughness: 0.34, metalness: 0.85 });
  const rimLipMat = new THREE.MeshStandardMaterial({ color: 0xd9b856, roughness: 0.28, metalness: 0.88 }); // sporty gold pin-stripe lip!
  const rimW = isRear ? 0.20 : 0.15;
  const rimBarrel = new THREE.Mesh(new THREE.CylinderGeometry(innerR + 0.005, innerR + 0.005, rimW, 36, 1, true), rimMat);
  rimBarrel.rotation.z = Math.PI / 2;
  spinGroup.add(rimBarrel);

  [-(rimW * 0.49), rimW * 0.49].forEach((rx) => {
    const lip = new THREE.Mesh(new THREE.TorusGeometry(innerR + 0.004, 0.013, 10, 48), rimLipMat);
    lip.rotation.y = Math.PI / 2;
    lip.position.x = rx;
    spinGroup.add(lip);
  });

  const hubCore = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, rimW + 0.06, 20), rimMat);
  hubCore.rotation.z = Math.PI / 2;
  spinGroup.add(hubCore);

  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    [-0.09, 0.09].forEach((off) => {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.034, innerR * 0.78, 0.030), rimMat);
      const midR = innerR * 0.59;
      spoke.position.set(0, Math.sin(a + off) * midR, Math.cos(a + off) * midR);
      spoke.rotation.x = -(a + off) + Math.PI / 2;
      spinGroup.add(spoke);
    });
  }

  // Drilled stainless brake rotor (rear on right +X, front bigger rotor on left -X for classic sportbike look!)
  const rotorR = isRear ? 0.285 : 0.345;
  const rotor = new THREE.Mesh(
    new THREE.CircleGeometry(rotorR, 48),
    new THREE.MeshStandardMaterial({
      map: rotorTex,
      alphaTest: 0.45,
      roughness: 0.26,
      metalness: 0.90,
      side: THREE.DoubleSide,
    })
  );
  rotor.rotation.y = Math.PI / 2;
  rotor.position.x = isRear ? halfW * 0.98 : -halfW * 0.98;
  spinGroup.add(rotor);

  if (isRear) {
    const sprocket = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.022, 8, 36),
      new THREE.MeshStandardMaterial({ color: 0x7a8494, roughness: 0.36, metalness: 0.88 })
    );
    sprocket.rotation.y = Math.PI / 2;
    sprocket.position.x = -halfW * 0.98;
    spinGroup.add(sprocket);
  }

  return { wheelHub, spinGroup, tireMat };
}

export function createMotorcycleRig({ compact = false, paintColor = 0x2a568a, accentColor = 0x38e8ff } = {}) {
  const root = new THREE.Group(); // translates/yaws on ground plane
  const leanPivot = new THREE.Group(); // pivots RIGHT at ground contact line y=0 between BOTH wheels!
  root.add(leanPivot);

  const tireR = 0.62;
  const wheelBase = 2.16; // rear axle z=0, front axle z=-2.16
  const tireTex = createTireTreadTextures();
  const rotorTex = createBrakeRotorTexture();

  // Shared PBR Materials (rich midtone metallics so ZERO crushed blacks under dusk lighting!)
  const aluMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b2, roughness: 0.30, metalness: 0.84 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdce4ee, roughness: 0.14, metalness: 0.96 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x3c4553, roughness: 0.42, metalness: 0.72 });
  const engineMat = new THREE.MeshStandardMaterial({ color: 0x4b535e, roughness: 0.48, metalness: 0.68 });
  const bodyPaintMat = new THREE.MeshPhysicalMaterial({
    color: paintColor,
    roughness: 0.24,
    metalness: 0.56,
    clearcoat: 0.95,
    clearcoatRoughness: 0.14,
  });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.32, metalness: 0.42, emissive: accentColor, emissiveIntensity: 0.12 });
  const matteTrimMat = new THREE.MeshStandardMaterial({ color: 0x2e3540, roughness: 0.76, metalness: 0.18 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x292f38, roughness: 0.88, metalness: 0.05 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: 0xe03a3a, roughness: 0.36, metalness: 0.42 });
  const exhaustWrapMat = new THREE.MeshStandardMaterial({ color: 0x626b78, roughness: 0.32, metalness: 0.86 });

  // Elongated soft ground contact shadow spanning BOTH tires
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x0a0f16, transparent: true, opacity: 0.55, depthWrite: false });
  const contactShadow = new THREE.Mesh(new THREE.CircleGeometry(0.65, 32), shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.scale.set(0.72, 2.75, 1.0);
  contactShadow.position.set(0, 0.009, -wheelBase * 0.48);
  root.add(contactShadow);

  // ------------------------------------------------------------------
  // 1. REAR WHEEL, SWINGARM, MONOSHOCK & HUGGER
  // ------------------------------------------------------------------
  const rear = buildWheelAssembly(tireTex, rotorTex, { tireR, halfW: 0.145, isRear: true });
  rear.wheelHub.position.set(0, tireR, 0);
  leanPivot.add(rear.wheelHub);

  const rearCaliper = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.13, 0.15), caliperMat);
  rearCaliper.position.set(0.155, 0.16, -0.22);
  rear.wheelHub.add(rearCaliper);

  // Aluminum twin swingarm connecting rear axle to frame pivot (-Z)
  [-0.175, 0.175].forEach((sx) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.105, 0.96), aluMat);
    arm.position.set(sx, 0.06, -0.46);
    arm.rotation.x = 0.10;
    arm.castShadow = true;
    rear.wheelHub.add(arm);
  });

  // Chain run on left (-X)
  const chainGuard = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.065, 0.86), matteTrimMat);
  chainGuard.position.set(-0.15, 0.25, -0.43);
  chainGuard.rotation.x = 0.08;
  rear.wheelHub.add(chainGuard);

  // Bright yellow/gold rear monoshock spring peeking cleanly inside frame triangle
  const shockCoil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.068, 0.42, 12),
    new THREE.MeshStandardMaterial({ color: 0xf4c430, roughness: 0.34, metalness: 0.65 })
  );
  shockCoil.position.set(0, 0.92, -0.66);
  shockCoil.rotation.x = -0.62;
  leanPivot.add(shockCoil);

  // Hugger mudguard cleanly hugging top-forward arc of rear tire
  const huggerGeo = new THREE.TorusGeometry(0.655, 0.048, 10, 24, 1.38);
  const rearHugger = new THREE.Mesh(huggerGeo, matteTrimMat);
  rearHugger.rotation.y = Math.PI / 2;
  rearHugger.rotation.z = 1.66;
  rearHugger.scale.set(1.0, 1.0, 3.0);
  rearHugger.position.set(0, 0.04, 0.0);
  rear.wheelHub.add(rearHugger);

  // ------------------------------------------------------------------
  // 2. CENTRAL CHASSIS, ENGINE BLOCK, RADIATOR, FOOTPEGS & EXHAUST MUFFLER
  // ------------------------------------------------------------------
  // Sculpted exposed twin-spar frame rails
  [-0.20, 0.20].forEach((fx) => {
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 1.24), frameMat);
    spar.position.set(fx, 1.18, -1.24);
    spar.rotation.x = -0.28;
    spar.castShadow = true;
    leanPivot.add(spar);

    const lowerCradle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.88, 10), frameMat);
    lowerCradle.position.set(fx * 0.85, 0.82, -1.48);
    lowerCradle.rotation.x = 0.42;
    leanPivot.add(lowerCradle);
  });

  // Detailed engine crankcase & cylinder head block
  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.68), engineMat);
  engineBlock.position.set(0, 0.72, -1.06);
  engineBlock.castShadow = true;
  leanPivot.add(engineBlock);

  const clutchCover = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.49, 20), aluMat);
  clutchCover.rotation.z = Math.PI / 2;
  clutchCover.position.set(0, 0.66, -1.02);
  leanPivot.add(clutchCover);

  // Angled cylinder + subtle cooling fins
  const cyl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.30), aluMat);
  cyl.position.set(0, 0.98, -1.24);
  cyl.rotation.x = 0.36;
  leanPivot.add(cyl);

  // Swept sporty exhaust header + angled muffler canister on right side (+X)!
  const headerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.08, 0.82, -1.38),
    new THREE.Vector3(0.20, 0.46, -1.32),
    new THREE.Vector3(0.26, 0.44, -0.78),
    new THREE.Vector3(0.30, 0.54, -0.35),
    new THREE.Vector3(0.33, 0.82, 0.22),
  ]);
  const headerMesh = new THREE.Mesh(new THREE.TubeGeometry(headerCurve, 24, 0.044, 10, false), exhaustWrapMat);
  headerMesh.castShadow = true;
  leanPivot.add(headerMesh);

  const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.075, 0.82, 16), frameMat);
  muffler.position.set(0.34, 0.88, 0.16);
  muffler.rotation.x = Math.PI / 2 - 0.28;
  muffler.castShadow = true;
  leanPivot.add(muffler);

  const heatShield = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.52), aluMat);
  heatShield.position.set(0.425, 0.86, 0.10);
  heatShield.rotation.x = -0.28;
  leanPivot.add(heatShield);

  const mufflerTip = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.088, 0.12, 14), matteTrimMat);
  mufflerTip.position.set(0.34, 0.99, 0.56);
  mufflerTip.rotation.x = Math.PI / 2 - 0.28;
  leanPivot.add(mufflerTip);

  // Underbelly skid cowl & footpegs
  const bellyPan = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.14, 0.72), matteTrimMat);
  bellyPan.position.set(0, 0.46, -1.16);
  bellyPan.rotation.x = -0.10;
  leanPivot.add(bellyPan);
  [-0.29, 0.29].forEach((px) => {
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 8), aluMat);
    peg.rotation.z = Math.PI / 2;
    peg.position.set(px, 0.62, -0.78);
    leanPivot.add(peg);
  });

  // ------------------------------------------------------------------
  // 3. SMOOTH LOFTED SCULPTED FUEL TANK, SHROUDS, ERGONOMIC SEAT & TAIL COWL
  // ------------------------------------------------------------------
  // High-resolution 15-station sculpted sport-naked teardrop fuel tank (closed smooth caps + knee pockets!)
  const tankGeo = buildLoftedShell([
    { z: -0.92, yBot: 1.20, yTop: 1.29, halfW: 0.115, shoulderPow: 1.85 },
    { z: -0.98, yBot: 1.18, yTop: 1.36, halfW: 0.165, shoulderPow: 1.92, kneeCut: 0.12 },
    { z: -1.06, yBot: 1.15, yTop: 1.44, halfW: 0.215, shoulderPow: 1.98, kneeCut: 0.20, spineRidge: 0.014 },
    { z: -1.14, yBot: 1.13, yTop: 1.52, halfW: 0.258, shoulderPow: 2.04, kneeCut: 0.22, spineRidge: 0.020 },
    { z: -1.22, yBot: 1.12, yTop: 1.59, halfW: 0.292, shoulderPow: 2.06, kneeCut: 0.18, spineRidge: 0.022 },
    { z: -1.30, yBot: 1.12, yTop: 1.635, halfW: 0.314, shoulderPow: 2.04, kneeCut: 0.12, spineRidge: 0.020 },
    { z: -1.38, yBot: 1.12, yTop: 1.66, halfW: 0.324, shoulderPow: 2.00, kneeCut: 0.06, spineRidge: 0.016 },
    { z: -1.46, yBot: 1.125, yTop: 1.66, halfW: 0.320, shoulderPow: 1.98, spineRidge: 0.014 },
    { z: -1.54, yBot: 1.135, yTop: 1.64, halfW: 0.302, shoulderPow: 1.95, spineRidge: 0.010 },
    { z: -1.62, yBot: 1.15, yTop: 1.60, halfW: 0.270, shoulderPow: 1.92 },
    { z: -1.69, yBot: 1.175, yTop: 1.545, halfW: 0.225, shoulderPow: 1.88 },
    { z: -1.75, yBot: 1.21, yTop: 1.49, halfW: 0.175, shoulderPow: 1.85 },
    { z: -1.80, yBot: 1.255, yTop: 1.43, halfW: 0.118, shoulderPow: 1.80 },
    { z: -1.835, yBot: 1.295, yTop: 1.385, halfW: 0.068, shoulderPow: 1.75 },
  ], 44, true);
  const tank = new THREE.Mesh(tankGeo, bodyPaintMat);
  tank.castShadow = true;
  tank.receiveShadow = true;
  leanPivot.add(tank);

  // Brushed-aluminum recessed center fuel cap flush on tank crown
  const fuelCapRing = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.078, 0.018, 22), matteTrimMat);
  fuelCapRing.position.set(0, 1.668, -1.42);
  fuelCapRing.rotation.x = 0.06;
  leanPivot.add(fuelCapRing);
  const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.058, 0.022, 22), aluMat);
  fuelCap.position.set(0, 1.672, -1.42);
  fuelCap.rotation.x = 0.06;
  leanPivot.add(fuelCap);

  // Sleek contoured lower-side radiator intake fairings tucked snugly along tank flanks!
  const shroudGeo = buildLoftedShell([
    { z:  0.00, yBot: -0.05, yTop: 0.06, halfW: 0.018, shoulderPow: 1.9 },
    { z: -0.14, yBot: -0.11, yTop: 0.09, halfW: 0.032, shoulderPow: 2.0 },
    { z: -0.32, yBot: -0.16, yTop: 0.07, halfW: 0.036, shoulderPow: 2.0 },
    { z: -0.48, yBot: -0.12, yTop: 0.04, halfW: 0.026, shoulderPow: 1.9 },
    { z: -0.58, yBot: -0.05, yTop: 0.02, halfW: 0.014, shoulderPow: 1.8 },
  ], 18, true);
  [-1, 1].forEach((sgn) => {
    const shroud = new THREE.Mesh(shroudGeo, bodyPaintMat);
    shroud.position.set(sgn * 0.285, 1.38, -1.30);
    shroud.rotation.y = sgn * -0.12;
    shroud.rotation.x = 0.14;
    shroud.rotation.z = sgn * 0.18;
    shroud.castShadow = true;
    leanPivot.add(shroud);

    const stripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.36, 4, 10), accentMat);
    stripe.rotation.x = Math.PI / 2 - 0.18;
    stripe.rotation.z = sgn * -0.12;
    stripe.position.set(sgn * 0.312, 1.37, -1.52);
    leanPivot.add(stripe);
  });

  // Rounded smooth two-tier ergonomic rider + passenger saddle
  const riderSeatGeo = buildLoftedShell([
    { z: -0.46, yBot: 1.16, yTop: 1.32, halfW: 0.18, shoulderPow: 2.3 },
    { z: -0.66, yBot: 1.14, yTop: 1.28, halfW: 0.21, shoulderPow: 2.5 },
    { z: -0.88, yBot: 1.14, yTop: 1.28, halfW: 0.19, shoulderPow: 2.3 },
    { z: -1.04, yBot: 1.17, yTop: 1.31, halfW: 0.14, shoulderPow: 2.0 },
  ], 22);
  const riderSeat = new THREE.Mesh(riderSeatGeo, seatMat);
  riderSeat.castShadow = true;
  leanPivot.add(riderSeat);

  const pillionGeo = buildLoftedShell([
    { z: 0.18, yBot: 1.34, yTop: 1.48, halfW: 0.13, shoulderPow: 2.2 },
    { z: -0.08, yBot: 1.28, yTop: 1.46, halfW: 0.18, shoulderPow: 2.4 },
    { z: -0.42, yBot: 1.20, yTop: 1.36, halfW: 0.19, shoulderPow: 2.3 },
  ], 22);
  const pillionSeat = new THREE.Mesh(pillionGeo, seatMat);
  pillionSeat.castShadow = true;
  leanPivot.add(pillionSeat);

  // Smoothly tapered aerodynamic upswept rear tail cowl!
  const tailGeo = buildLoftedShell([
    { z: 0.50, yBot: 1.33, yTop: 1.43, halfW: 0.14, shoulderPow: 2.2 },
    { z: 0.26, yBot: 1.26, yTop: 1.45, halfW: 0.20, shoulderPow: 2.4 },
    { z: -0.08, yBot: 1.19, yTop: 1.41, halfW: 0.22, shoulderPow: 2.5 },
    { z: -0.44, yBot: 1.12, yTop: 1.29, halfW: 0.19, shoulderPow: 2.3 },
  ], 24);
  const tailCowl = new THREE.Mesh(tailGeo, bodyPaintMat);
  tailCowl.castShadow = true;
  leanPivot.add(tailCowl);

  [-0.20, 0.20].forEach((gx) => {
    const grab = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.038, 0.36), aluMat);
    grab.position.set(gx, 1.48, 0.08);
    grab.rotation.x = 0.26;
    leanPivot.add(grab);
    const tailStripe = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.032, 0.56), accentMat);
    tailStripe.position.set(gx * 1.03, 1.35, 0.04);
    tailStripe.rotation.x = 0.22;
    leanPivot.add(tailStripe);
  });

  // Glowing LED red taillight bar + license plate fender + hazard/turn blinkers
  const tailLightMat = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
  const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.068, 0.055), tailLightMat);
  tailLight.position.set(0, 1.39, 0.49);
  leanPivot.add(tailLight);

  const tailGlowMat = new THREE.MeshBasicMaterial({
    color: 0xff2e2e,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const tailRoadGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 2.5), tailGlowMat);
  tailRoadGlow.rotation.x = -Math.PI / 2;
  tailRoadGlow.position.set(0, 0.014, 1.65);
  leanPivot.add(tailRoadGlow);

  const plateHolder = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.34, 0.045), aluMat);
  plateHolder.position.set(0, 1.18, 0.56);
  plateHolder.rotation.x = -0.40;
  leanPivot.add(plateHolder);
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.25, 0.14, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xe8ecf2, roughness: 0.46, metalness: 0.15 })
  );
  plate.position.set(0, 1.07, 0.64);
  plate.rotation.x = -0.34;
  leanPivot.add(plate);

  const hazardMatL = new THREE.MeshBasicMaterial({ color: 0xffb328 });
  const hazardMatR = new THREE.MeshBasicMaterial({ color: 0xffb328 });
  const blinkL = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.046, 0.046), hazardMatL);
  blinkL.position.set(-0.21, 1.21, 0.56);
  leanPivot.add(blinkL);
  const blinkR = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.046, 0.046), hazardMatR);
  blinkR.position.set(0.21, 1.21, 0.56);
  leanPivot.add(blinkR);

  // ------------------------------------------------------------------
  // 4. STEERING HEAD, TWIN FORKS, FRONT WHEEL, HANDLEBARS, MIRRORS & LED HEADLIGHT
  // Exact 24° rake math: head (0, 1.52, -1.76) -> L=0.985 -> front axle (0, 0.62, -2.16)!
  // ------------------------------------------------------------------
  const RAKE = 0.418;
  const FORK_LEN = 0.985;
  const rakeGroup = new THREE.Group();
  rakeGroup.position.set(0, 1.52, -1.76);
  rakeGroup.rotation.x = RAKE;
  leanPivot.add(rakeGroup);

  const steerTurnGroup = new THREE.Group();
  rakeGroup.add(steerTurnGroup);

  // Upper & lower triple clamps
  [0.02, -0.26].forEach((cy) => {
    const clampBar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.14), aluMat);
    clampBar.position.set(0, cy, 0);
    steerTurnGroup.add(clampBar);
  });

  // Twin telescopic fork tubes (upper chrome + lower anodized gold/dark!)
  [-0.17, 0.17].forEach((fx) => {
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.58, 12), chromeMat);
    upper.position.set(fx, -0.28, 0);
    upper.castShadow = true;
    steerTurnGroup.add(upper);
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.042, 0.50, 12), frameMat);
    lower.position.set(fx, -0.76, 0);
    lower.castShadow = true;
    steerTurnGroup.add(lower);
  });

  // Front wheel mounted upright at bottom of forks (counter-rotating RAKE!)
  const frontAxleAlign = new THREE.Group();
  frontAxleAlign.position.set(0, -FORK_LEN, 0);
  frontAxleAlign.rotation.x = -RAKE;
  steerTurnGroup.add(frontAxleAlign);

  const front = buildWheelAssembly(tireTex, rotorTex, { tireR, halfW: 0.115, isRear: false });
  frontAxleAlign.add(front.wheelHub);

  const frontCaliper = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.13), caliperMat);
  frontCaliper.position.set(-0.145, 0.14, 0.24);
  frontAxleAlign.add(frontCaliper);

  // Sleek painted front fender hugging top of front tire
  const fFenderGeo = new THREE.TorusGeometry(0.66, 0.045, 10, 22, 1.32);
  const fFender = new THREE.Mesh(fFenderGeo, bodyPaintMat);
  fFender.rotation.y = Math.PI / 2;
  fFender.rotation.z = 0.90;
  fFender.scale.set(1.0, 1.0, 2.55);
  fFender.position.set(0, 0.02, 0);
  frontAxleAlign.add(fFender);

  // Wide naked-sport handlebars, rubber grips, levers, TFT cockpit & twin mirrors!
  const barCenter = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.88, 12), aluMat);
  barCenter.rotation.z = Math.PI / 2;
  barCenter.position.set(0, 0.16, 0.02);
  steerTurnGroup.add(barCenter);

  [-0.44, 0.44].forEach((gx) => {
    const sgn = gx > 0 ? 1 : -1;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.20, 10), matteTrimMat);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(gx, 0.16, 0.07);
    grip.rotation.y = -sgn * 0.24;
    steerTurnGroup.add(grip);

    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.018, 0.026), aluMat);
    lever.position.set(gx - sgn * 0.04, 0.15, -0.02);
    lever.rotation.y = -sgn * 0.24;
    steerTurnGroup.add(lever);

    // Side mirrors rising cleanly off handlebars!
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.30, 8), frameMat);
    stem.position.set(sgn * 0.33, 0.30, 0.03);
    stem.rotation.z = -sgn * 0.42;
    steerTurnGroup.add(stem);

    const mHead = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.105, 0.04), matteTrimMat);
    mHead.position.set(sgn * 0.44, 0.44, 0.03);
    mHead.rotation.y = -sgn * 0.16;
    steerTurnGroup.add(mHead);
    const mGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.175, 0.082),
      new THREE.MeshBasicMaterial({ color: 0xaad4f5 })
    );
    mGlass.position.set(sgn * 0.44, 0.44, 0.052);
    mGlass.rotation.y = -sgn * 0.16;
    steerTurnGroup.add(mGlass);
  });

  // Glowing digital cockpit LCD + aggressive LED headlight mask + DRL brow + road beam cone!
  const dash = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.05), matteTrimMat);
  dash.position.set(0, 0.20, -0.14);
  dash.rotation.x = -0.35;
  steerTurnGroup.add(dash);
  const lcd = new THREE.Mesh(
    new THREE.PlaneGeometry(0.19, 0.10),
    new THREE.MeshBasicMaterial({ color: 0x38e8ff })
  );
  lcd.position.set(0, 0.205, -0.112);
  lcd.rotation.x = -0.35;
  steerTurnGroup.add(lcd);

  // Sculpted streetfighter LED headlight nacelle (ZERO flat box!) + twin DRL brows + projector lens
  const maskGeo = buildLoftedShell([
    { z: -0.09, yBot: -0.16, yTop: 0.15, halfW: 0.20, shoulderPow: 1.9 },
    { z: -0.20, yBot: -0.18, yTop: 0.13, halfW: 0.215, shoulderPow: 1.85 },
    { z: -0.31, yBot: -0.14, yTop: 0.07, halfW: 0.175, shoulderPow: 1.8 },
    { z: -0.37, yBot: -0.09, yTop: 0.01, halfW: 0.105, shoulderPow: 1.75 },
  ], 26, true);
  const mask = new THREE.Mesh(maskGeo, bodyPaintMat);
  mask.position.set(0, -0.05, 0);
  mask.rotation.x = -0.18;
  mask.castShadow = true;
  steerTurnGroup.add(mask);

  const hlMat = new THREE.MeshBasicMaterial({ color: 0xfff6dc });
  const projLens = new THREE.Mesh(new THREE.SphereGeometry(0.072, 18, 14), hlMat);
  projLens.scale.set(1.18, 0.85, 0.55);
  projLens.position.set(0, -0.085, -0.335);
  steerTurnGroup.add(projLens);

  [-1, 1].forEach((sgn) => {
    const drl = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.10, 4, 8), hlMat);
    drl.position.set(sgn * 0.115, -0.015, -0.305);
    drl.rotation.z = sgn * 1.18;
    drl.rotation.y = sgn * 0.35;
    steerTurnGroup.add(drl);
  });

  // Subtle projected warm headlight pool on wet road straight ahead (-Z)
  const headBeamMat = new THREE.MeshBasicMaterial({
    color: 0xffefc2,
    transparent: true,
    opacity: 0.20,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const headPool = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 5.2), headBeamMat);
  headPool.rotation.x = -Math.PI / 2;
  headPool.position.set(0, 0.015, -4.6);
  leanPivot.add(headPool);

  // Left-side kickstand (only visible when parked in Shot 7 TIM A!)
  const kickstand = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.54, 8), frameMat);
  kickstand.position.set(-0.34, 0.26, -0.68);
  kickstand.rotation.z = -0.38;
  kickstand.visible = false;
  leanPivot.add(kickstand);

  return {
    root,
    leanPivot,
    wheelHub: rear.wheelHub,
    spinGroup: rear.spinGroup,
    frontSpinGroup: front.spinGroup,
    steerTurnGroup,
    tireMat: rear.tireMat,
    tailLightMat,
    tailGlowMat,
    headBeamMat,
    hazardMatL,
    hazardMatR,
    kickstand,
    contactShadow,
    tireR,
  };
}

// Instanced slanted rain streaks (supports smooth light drizzle <-> heavy downpour!)
export function createRainSystem(count = 240) {
  const geo = new THREE.BoxGeometry(0.012, 0.52, 0.012);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xcbe8ff,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  const rng = mulberry32(0x3377ee);
  const seeds = [];
  for (let i = 0; i < count; i++) {
    seeds.push({
      x: (rng() - 0.5) * 14,
      y: rng() * 10,
      z: (rng() - 0.5) * 14 - 1.5,
      spd: 7.5 + rng() * 5.0,
      len: 0.65 + rng() * 0.9,
      phase: rng(),
    });
  }
  const dummy = new THREE.Object3D();

  function update(t, density01, speedScale = 1.0, heavy = false) {
    const active = Math.round(count * density01);
    mat.opacity = heavy ? 0.56 : 0.36;
    for (let i = 0; i < count; i++) {
      if (i >= active) {
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      const s = seeds[i];
      const yRange = 9.5;
      const y = yRange - ((t * s.spd * speedScale + s.phase * yRange) % yRange);
      const x = s.x + (y * 0.08);
      dummy.position.set(x, y, s.z);
      dummy.rotation.set(0.04, 0, 0.08);
      dummy.scale.set(heavy ? 1.35 : 0.85, s.len * (heavy ? 1.65 : 0.72), heavy ? 1.35 : 0.85);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  return { mesh, update };
}

// Instanced fine realistic tangential tire spray mist droplets (NO chunky polka dots!)
export function createSpraySystem(count = 260) {
  const geo = new THREE.SphereGeometry(0.011, 5, 4);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xdff5ff,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  const rng = mulberry32(0x99cc12);
  const seeds = [];
  for (let i = 0; i < count; i++) {
    seeds.push({
      side: rng() > 0.5 ? 1 : -1,
      vx: (0.35 + rng() * 1.55),
      vy: 0.55 + rng() * 1.65,
      vz: 1.5 + rng() * 3.4,
      phase: rng(),
      life: 0.28 + rng() * 0.42,
      sz: 0.45 + rng() * 0.95,
    });
  }
  const dummy = new THREE.Object3D();

  function update(t, originX, mode = 'drizzle', intensity = 1.0, slowScale = 1.0) {
    const gEff = 9.81 * slowScale * slowScale;
    const active = Math.round(count * intensity);
    mat.color.setHex(mode === 'oil' ? 0xeef6ff : 0xd0f2ff);
    mat.opacity = mode === 'heavy' ? 0.68 : 0.44;
    const isHeavy = mode === 'heavy';

    for (let i = 0; i < count; i++) {
      if (i >= active) {
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      const s = seeds[i];
      const age = (t * (isHeavy ? 1.75 : 0.95) + s.phase * s.life) % s.life;
      const sx = s.side * (isHeavy ? 2.1 : 0.78) * s.vx * age;
      const sy = Math.max(0.012, (isHeavy ? 1.35 : 0.52) * s.vy * age - 0.5 * gEff * age * age);
      const sz = (isHeavy ? 1.35 : 0.98) * s.vz * age;
      dummy.position.set(originX + s.side * 0.08 + sx, sy, 0.14 + sz);
      const fade = Math.max(0.05, 1 - age / s.life);
      dummy.scale.set(s.sz * fade * 0.7, s.sz * fade * 0.7, s.sz * fade * (isHeavy ? 4.8 : 2.6));
      dummy.rotation.set(-0.22, s.side * 0.38, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  return { mesh, update };
}

// DIEGETIC 3D ASPHALT CROSS-SECTION & MACRO PORE BUOYANCY RIG (Shots 3A, 3B, 4A, 4B, 5!)
export function createAsphaltCutawayRig() {
  const group = new THREE.Group();
  const stoneTex = createStoneTexture();
  const sideTex = createCrossSectionSideTexture();
  const asphaltTex = createAsphaltTextures();
  const rubberTex = createRubberBlockTexture();

  // Slab sits seamlessly flush at road top y = 0 (width=6.8, depth=4.4, height=2.2)
  const slabW = 6.8;
  const slabH = 2.2;
  const slabD = 4.4;

  // Rear compacted asphalt matrix (reaches flush up to y = -0.18 so zero hard void seam)
  const matrixMat = new THREE.MeshStandardMaterial({
    map: sideTex,
    roughness: 0.84,
    metalness: 0.08,
  });
  const backBlock = new THREE.Mesh(new THREE.BoxGeometry(slabW, slabH, slabD * 0.5), matrixMat);
  backBlock.position.set(0, -slabH / 2 - 0.14, -slabD * 0.25 - 0.08);
  backBlock.receiveShadow = true;
  group.add(backBlock);

  // Removable front asphalt skin (slides open downward right as the red laser slices!)
  const frontSkinMat = new THREE.MeshStandardMaterial({
    map: asphaltTex.color,
    roughnessMap: asphaltTex.rough,
    bumpMap: asphaltTex.bump,
    bumpScale: 0.04,
    roughness: 0.65,
    metalness: 0.12,
  });
  const frontSlice = new THREE.Mesh(new THREE.BoxGeometry(slabW, slabH, slabD * 0.45), frontSkinMat);
  frontSlice.position.set(0, -slabH / 2, slabD * 0.22);
  frontSlice.receiveShadow = true;
  group.add(frontSlice);

  // Glowing red laser slice curtain (s03a)
  const laserMat = makeLaserSliceMaterial();
  const laserPlane = new THREE.Mesh(new THREE.PlaneGeometry(slabW + 1.4, 0.9), laserMat);
  laserPlane.position.set(0, 0.05, 0.02);
  group.add(laserPlane);

  // Sculpted 3D aggregate granite/basalt peaks along the front cross-section face (creating 3 dramatic pore valleys!)
  const stoneGroup = new THREE.Group();
  const stoneMatA = new THREE.MeshStandardMaterial({ map: stoneTex, color: 0x86909d, roughness: 0.86, metalness: 0.06 });
  const stoneMatB = new THREE.MeshStandardMaterial({ map: stoneTex, color: 0x6f767f, roughness: 0.90, metalness: 0.05 });

  // Dense front pore cutaway stones placed neatly at z=+0.15 so valleys clearly show depth!
  const peakDefs = [
    { x: -2.42, y: -0.22, rx: 0.54, ry: 0.36, rz: 0.42, mat: stoneMatA },
    { x: -1.72, y: -0.62, rx: 0.46, ry: 0.24, rz: 0.38, mat: stoneMatB }, // valley 1 floor
    { x: -0.96, y: -0.18, rx: 0.56, ry: 0.40, rz: 0.46, mat: stoneMatA }, // tall peak!
    { x: -0.18, y: -0.64, rx: 0.48, ry: 0.22, rz: 0.38, mat: stoneMatB }, // valley 2 floor
    { x:  0.60, y: -0.19, rx: 0.54, ry: 0.39, rz: 0.44, mat: stoneMatA }, // tall peak!
    { x:  1.34, y: -0.62, rx: 0.46, ry: 0.24, rz: 0.38, mat: stoneMatB }, // valley 3 floor
    { x:  2.14, y: -0.22, rx: 0.60, ry: 0.36, rz: 0.45, mat: stoneMatA },
    // Secondary depth row so macro looks rich & 3D
    { x: -1.35, y: -0.28, rx: 0.52, ry: 0.30, rz: 0.44, z: -0.52, mat: stoneMatB },
    { x:  0.14, y: -0.26, rx: 0.50, ry: 0.32, rz: 0.48, z: -0.50, mat: stoneMatB },
    { x:  1.65, y: -0.26, rx: 0.54, ry: 0.30, rz: 0.44, z: -0.52, mat: stoneMatB },
  ];
  peakDefs.forEach((pd, i) => {
    const geo = new THREE.DodecahedronGeometry(1, 1);
    geo.scale(pd.rx, pd.ry, pd.rz);
    const mesh = new THREE.Mesh(geo, pd.mat);
    mesh.position.set(pd.x, pd.y, pd.z ?? 0.0);
    mesh.rotation.set(i * 0.6, i * 1.1, i * 0.4);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    stoneGroup.add(mesh);
  });
  group.add(stoneGroup);

  // Dark rubber dust specks & silica grit nestled inside the 3 valleys (s03b)
  const dustRng = mulberry32(0x404077);
  const dustGeo = new THREE.SphereGeometry(0.036, 7, 6);
  const dustMat = new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.92, metalness: 0.05 });
  const dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, 48);
  const valleyXs = [-1.72, -0.18, 1.32];
  const dObj = new THREE.Object3D();
  for (let i = 0; i < 48; i++) {
    const vx = valleyXs[i % 3] + (dustRng() - 0.5) * 0.68;
    const vy = -0.44 + (dustRng() - 0.5) * 0.09;
    const vz = 0.08 + dustRng() * 0.28;
    dObj.position.set(vx, vy, vz);
    const sc = 0.6 + dustRng() * 1.2;
    dObj.scale.set(sc, sc * 0.7, sc);
    dObj.updateMatrix();
    dustMesh.setMatrixAt(i, dObj.matrix);
  }
  dustMesh.instanceMatrix.needsUpdate = true;
  group.add(dustMesh);

  // Buoyancy Fluid Layers (s04a/b):
  // - Water layer fills valleys from floor UPWARD (1.00 g/cm³ cyan!)
  const waterMat = makeWaterCrossSectionMaterial();
  const waterPlane = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 0.56), waterMat);
  waterPlane.position.set(0, -0.52, 0.26);
  group.add(waterPlane);

  // - Oil Crest Sheet floats ON TOP of water & coats stone peaks as iridescent rainbow emulsion!
  const oilCrestMat = makeOilCrestMaterial();
  const oilCrest = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 0.14), oilCrestMat);
  oilCrest.position.set(0, -0.35, 0.28);
  group.add(oilCrest);

  // Continuous gleaming top oil-water film plane sitting right across aggregate crests (y = +0.16)
  const crestFilmMat = makeOilFilmMaterial();
  const crestFilm = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 1.5), crestFilmMat);
  crestFilm.rotation.x = -Math.PI / 2;
  crestFilm.position.set(0, 0.16, 0.18);
  group.add(crestFilm);

  // Individual golden-amber oil droplets/globules that sit at valley floor when dry,
  // then physically FLOAT UPWARD when water fills underneath (s03b -> s04b)!
  const oilDrops = [];
  const oilDropMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4b226,
    emissive: 0x5c3604,
    emissiveIntensity: 0.45,
    roughness: 0.12,
    metalness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const dropRng = mulberry32(0x7811cc);
  for (let i = 0; i < 21; i++) {
    const vx = valleyXs[i % 3] + (dropRng() - 0.5) * 0.62;
    const r = 0.072 + dropRng() * 0.048;
    const d = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), oilDropMat);
    const yBase = -0.44 + (dropRng() - 0.5) * 0.05;
    const yTop = 0.14 + (dropRng() - 0.5) * 0.03;
    const xTop = vx + (dropRng() - 0.5) * 0.36;
    d.userData = { x0: vx, y0: yBase, x1: xTop, y1: yTop, z: 0.24 + dropRng() * 0.12, r };
    d.position.set(vx, yBase, d.userData.z);
    group.add(d);
    oilDrops.push(d);
  }

  // Incoming light-drizzle cyan droplets falling straight down into pores (s04a/b)
  const drizzleDrops = [];
  const dzMat = new THREE.MeshPhysicalMaterial({
    color: 0x4ae9ff,
    emissive: 0x0b4b66,
    emissiveIntensity: 0.45,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.88,
  });
  for (let i = 0; i < 18; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), dzMat);
    m.scale.set(0.75, 1.35, 0.75);
    m.userData = {
      x: -2.2 + (i / 17) * 4.4 + (dropRng() - 0.5) * 0.18,
      phase: i / 18,
      spd: 0.85 + dropRng() * 0.45,
    };
    group.add(m);
    drizzleDrops.push(m);
  }

  // Macro REAL Curved Motorcycle Tire Segment for Shot 5 Hero Impact!
  // Uses the EXACT same V-groove PBR tread texture as the full motorcycle wheel, curved sidewalls & gold rim lip!
  const tireTexMacro = createTireTreadTextures();
  tireTexMacro.color.repeat.set(1, 0.7);
  tireTexMacro.bump.repeat.set(1, 0.7);
  tireTexMacro.rough.repeat.set(1, 0.7);
  const tireBlockPivot = new THREE.Group();
  const macroTireMat = new THREE.MeshStandardMaterial({
    map: tireTexMacro.color,
    bumpMap: tireTexMacro.bump,
    bumpScale: 0.075,
    roughnessMap: tireTexMacro.rough,
    roughness: 0.42,
    metalness: 0.16,
  });

  // Curved LatheGeometry arc spanning bottom tread crown & curved wet rubber sidewalls!
  const arcR = 2.65;
  const arcInnerR = 1.98;
  const halfTW = 0.62;
  const mPts = [];
  for (let i = 0; i <= 20; i++) {
    const u = i / 20;
    const ang = (u - 0.5) * Math.PI;
    const zVal = Math.sin(ang) * halfTW * 1.04;
    const rad = arcInnerR + Math.cos(ang * 0.88) * (arcR - arcInnerR);
    mPts.push(new THREE.Vector2(rad, zVal));
  }
  // Arc rotated +90 deg around X ONLY so phi=0 sits straight DOWN (-Y), arc curves along X, width along Z!
  const arcGeo = new THREE.LatheGeometry(mPts, 40, -0.58, 1.16);
  arcGeo.rotateX(Math.PI / 2);
  const mp = arcGeo.attributes.position;
  const muv = arcGeo.attributes.uv;
  for (let i = 0; i < mp.count; i++) {
    const vx = mp.getX(i), vy = mp.getY(i), vz = mp.getZ(i);
    const th = Math.atan2(vy, vx);
    muv.setXY(i, (vz / (halfTW * 1.04)) * 0.5 + 0.5, (th + Math.PI * 0.5) * 1.8);
  }
  muv.needsUpdate = true;
  arcGeo.computeVertexNormals();
  const blockBody = new THREE.Mesh(arcGeo, macroTireMat);
  blockBody.position.set(0, arcR - 0.06, 0);
  blockBody.castShadow = true;
  tireBlockPivot.add(blockBody);

  // Machined alloy wheel rim arc + sporty gold rim stripe peeking cleanly at upper edge!
  const macroRim = new THREE.Mesh(
    new THREE.TorusGeometry(arcInnerR + 0.03, 0.038, 12, 32, 1.12),
    new THREE.MeshStandardMaterial({ color: 0xd9b856, roughness: 0.25, metalness: 0.90 })
  );
  macroRim.rotation.z = -Math.PI / 2 - 0.56;
  macroRim.position.set(0, arcR - 0.06, halfTW * 0.94);
  tireBlockPivot.add(macroRim);

  // Clean subtle tire rim bevel highlight
  const macroBand = new THREE.Mesh(
    new THREE.TorusGeometry(arcR - 0.14, 0.022, 8, 32, 1.08),
    new THREE.MeshBasicMaterial({ color: 0x90a8c4, transparent: true, opacity: 0.55 })
  );
  macroBand.rotation.z = -Math.PI / 2 - 0.54;
  macroBand.position.set(0, arcR - 0.06, halfTW * 0.97);
  tireBlockPivot.add(macroBand);

  // Subtle translucent wet bead droplets clinging along lower rubber rim
  const beadMat = new THREE.MeshPhysicalMaterial({ color: 0xc8f4ff, roughness: 0.06, metalness: 0.08, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 9; i++) {
    const ph = -0.34 + (i / 8) * 0.68;
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), beadMat);
    bead.position.set(Math.sin(ph) * arcR, (arcR - 0.06) - Math.cos(ph) * arcR + 0.02, halfTW * 0.96);
    tireBlockPivot.add(bead);
  }

  group.add(tireBlockPivot);

  // Hydro-oil pressure ripple ring right on top of the emulsion film under the tire block (s05)
  const rippleMat = makePressureRippleMaterial();
  const ripplePlane = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), rippleMat);
  ripplePlane.rotation.x = -Math.PI / 2;
  ripplePlane.position.set(0, 0.18, 0.25);
  group.add(ripplePlane);

  // Soap-like iridescent micro-bubbles & hydro spray ejected sideways during s05 hitstop & lateral slide!
  const bubbleMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    emissive: 0x246a88,
    emissiveIntensity: 0.35,
    roughness: 0.08,
    metalness: 0.2,
    transparent: true,
    opacity: 0.85,
  });
  const bubbles = [];
  for (let i = 0; i < 24; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.045 + dropRng() * 0.06, 10, 10), bubbleMat);
    b.userData = {
      dir: i % 2 === 0 ? 1 : -1,
      vx: 1.1 + dropRng() * 2.2,
      vy: 0.65 + dropRng() * 1.45,
      vz: 0.18 + dropRng() * 0.55,
      x0: (dropRng() - 0.5) * 1.8,
      delay: dropRng() * 0.25,
    };
    b.visible = false;
    group.add(b);
    bubbles.push(b);
  }

  return {
    group,
    backBlock,
    frontSlice,
    laserPlane,
    laserMat,
    stoneGroup,
    dustMesh,
    waterPlane,
    waterMat,
    oilCrest,
    oilCrestMat,
    crestFilm,
    crestFilmMat,
    oilDrops,
    drizzleDrops,
    tireBlockPivot,
    ripplePlane,
    rippleMat,
    bubbles,
  };
}

// Left-lane Roadside Shelter Awning for Shot 7 Dual-Choice Debate CTA (grounded warm refuge!)
export function createShelterRig() {
  const group = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x5c6878, roughness: 0.45, metalness: 0.72 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x3b4858, roughness: 0.55, metalness: 0.35 });
  const warmGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd78c });

  // Raised concrete shelter pad (slightly wider so parked full bike sits cleanly between posts!)
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.14, 4.8),
    new THREE.MeshStandardMaterial({ color: 0x626973, roughness: 0.88, metalness: 0.04 })
  );
  pad.position.set(0, 0.07, 0);
  pad.receiveShadow = true;
  group.add(pad);

  // 4 steel canopy posts framing the entire motorcycle cleanly!
  [[-1.22, -2.1], [1.22, -2.1], [-1.22, 2.1], [1.22, 2.1]].forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.85, 10), steelMat);
    post.position.set(px, 1.50, pz);
    post.castShadow = true;
    group.add(post);
  });

  // Slanted canopy roof + glowing warm underside strip
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.14, 5.15), roofMat);
  roof.position.set(0, 2.92, 0);
  roof.rotation.z = -0.06;
  roof.castShadow = true;
  group.add(roof);

  const tube = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 3.2), warmGlowMat);
  tube.position.set(0, 2.82, 0);
  group.add(tube);

  const warmLight = new THREE.PointLight(0xffcb78, 4.6, 9.5, 1.4);
  warmLight.position.set(0, 2.66, 0.2);
  group.add(warmLight);

  return group;
}
