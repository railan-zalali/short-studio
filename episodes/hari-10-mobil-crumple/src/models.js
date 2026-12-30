import * as THREE from 'three';
import {
  createLabFloorTexture,
  createLabFloorRoughness,
  createBarrierStripeTexture,
  createLabWallTexture,
  createRunwayStripTexture,
  createFiducialTexture,
  createTireTreadTexture,
  createDoorDecalTexture,
} from './textures.js';

export const BARRIER_FACE_X = 5.0;
export const MODERN_LANE_Z = 1.65;
export const CLASSIC_LANE_Z = -1.65;
export const CAR_HALF_LEN_MOD = 2.18; // nose tip sits at car.x + 2.18 when crumple=0
export const CAR_HALF_LEN_OLD = 2.28; // rigid chrome bumper tip at car.x + 2.28

function addCylBetween(parent, p1, p2, r, mat, segs = 12) {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(r, r, len, segs);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(p1).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// Geometrically exact framed sloped glass (windshield / rear window) resting flush on extruded bevel plane
function addFramedSlopeGlass(parent, pBot, pTop, widthZ, bevelOffset, glassMat, frameMat, opts = {}) {
  const { frameThick = 0.044, frameDepth = 0.026, padEnd = 0.06, addWipers = false, wiperMat = null, extraNudge = 0.006 } = opts;
  const dx = pTop[0] - pBot[0];
  const dy = pTop[1] - pBot[1];
  const slopeLen = Math.hypot(dx, dy);
  const tx = dx / slopeLen;
  const ty = dy / slopeLen;

  // Outward normal pointing upward (ny > 0)
  let nVec = new THREE.Vector3(-ty, tx, 0);
  if (nVec.y < 0) nVec.negate();
  let tVec = new THREE.Vector3(tx, ty, 0);
  const zVec = new THREE.Vector3(0, 0, 1);
  // Enforce right-handed basis (n x t = +Z)
  if (new THREE.Vector3().crossVectors(nVec, tVec).z < 0) tVec.negate();

  const mx = (pBot[0] + pTop[0]) * 0.5 + nVec.x * (bevelOffset + extraNudge);
  const my = (pBot[1] + pTop[1]) * 0.5 + nVec.y * (bevelOffset + extraNudge);

  const grp = new THREE.Group();
  grp.position.set(mx, my, 0);
  const basis = new THREE.Matrix4().makeBasis(nVec, tVec, zVec);
  grp.quaternion.setFromRotationMatrix(basis);

  const outerH = Math.max(0.22, slopeLen - padEnd * 2);
  const outerW = widthZ;
  const innerH = Math.max(0.14, outerH - frameThick * 2);
  const innerW = Math.max(0.60, outerW - frameThick * 2);

  // Recessed glass pane inside the perimeter frame
  const pane = new THREE.Mesh(new THREE.BoxGeometry(0.014, innerH + 0.01, innerW + 0.01), glassMat);
  pane.position.x = 0.002;
  pane.renderOrder = 3;
  grp.add(pane);

  // Crisp 4-bar perimeter frame (top, bottom, left, right) — zero z-fighting, zero interpenetration
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(frameDepth, frameThick, outerW), frameMat);
  topBar.position.set(0.006, (outerH - frameThick) * 0.5, 0);
  grp.add(topBar);

  const botBar = new THREE.Mesh(new THREE.BoxGeometry(frameDepth, frameThick, outerW), frameMat);
  botBar.position.set(0.006, -(outerH - frameThick) * 0.5, 0);
  grp.add(botBar);

  for (const s of [-1, 1]) {
    const sideBar = new THREE.Mesh(new THREE.BoxGeometry(frameDepth, innerH + 0.004, frameThick), frameMat);
    sideBar.position.set(0.006, 0, s * (outerW - frameThick) * 0.5);
    grp.add(sideBar);
  }

  // Optional windshield wiper blades along bottom edge
  if (addWipers && wiperMat) {
    const botSign = tVec.y >= 0 ? -1 : 1; // ensure wipers sit near LOWER world-Y end
    for (const wz of [-0.30, 0.30]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.022, 0.44), wiperMat);
      arm.position.set(0.018, botSign * (innerH * 0.38), wz);
      arm.rotation.x = botSign * -0.14;
      grp.add(arm);
    }
  }

  parent.add(grp);
  return grp;
}

function buildWheel(radius, width, treadTex, isModern) {
  const g = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({
    map: treadTex,
    roughness: 0.78,
    metalness: 0.08,
    color: 0x353c46,
  });
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 28), tireMat);
  tire.rotation.x = Math.PI / 2;
  tire.castShadow = true;
  tire.receiveShadow = true;
  g.add(tire);

  const rimMat = new THREE.MeshStandardMaterial({
    color: isModern ? 0xdbe4ef : 0xcbd2da,
    roughness: 0.25,
    metalness: 0.85,
  });
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.64, radius * 0.64, width + 0.014, 24), rimMat);
  rim.rotation.x = Math.PI / 2;
  g.add(rim);

  const hubMat = new THREE.MeshStandardMaterial({ color: isModern ? 0x1d2734 : 0x454f5b, roughness: 0.4, metalness: 0.7 });
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.20, radius * 0.20, width + 0.028, 16), hubMat);
  hub.rotation.x = Math.PI / 2;
  g.add(hub);

  const spokeCount = isModern ? 5 : 4;
  const spokeMat = new THREE.MeshStandardMaterial({
    color: isModern ? 0x263242 : 0x7e8a96,
    roughness: 0.35,
    metalness: 0.8,
  });
  for (let i = 0; i < spokeCount; i++) {
    const a = (i / spokeCount) * Math.PI * 2;
    const sp = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.14, radius * 1.12, width + 0.022), spokeMat);
    sp.rotation.z = a;
    g.add(sp);
  }
  return g;
}

// Non-gore mechanical Euro-NCAP crash test dummy
function buildCrashDummy(fiducialTex) {
  const dummy = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xec9e2a, roughness: 0.48, metalness: 0.18 });
  const jointMat = new THREE.MeshStandardMaterial({ color: 0x2f3742, roughness: 0.42, metalness: 0.55 });
  const sensorMat = new THREE.MeshStandardMaterial({
    color: 0x38e8ff,
    emissive: 0x16a8cc,
    emissiveIntensity: 0.35,
    roughness: 0.3,
    metalness: 0.4,
  });

  // Pelvis base seated at (0,0,0)
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.34), bodyMat);
  pelvis.position.set(0, 0.08, 0);
  pelvis.castShadow = true;
  dummy.add(pelvis);

  // Upper legs + calves
  const legGeo = new THREE.CapsuleGeometry(0.068, 0.28, 6, 12);
  for (const s of [-1, 1]) {
    const thigh = new THREE.Mesh(legGeo, bodyMat);
    thigh.rotation.z = -Math.PI / 2 + 0.12;
    thigh.position.set(0.22, 0.12, s * 0.105);
    dummy.add(thigh);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), jointMat);
    knee.position.set(0.40, 0.14, s * 0.105);
    dummy.add(knee);
    const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.26, 6, 12), bodyMat);
    calf.rotation.z = 0.22;
    calf.position.set(0.46, -0.02, s * 0.105);
    dummy.add(calf);
  }

  // Torso pivot (leans forward on impact)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(-0.02, 0.14, 0);
  dummy.add(torsoPivot);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.44, 0.36), bodyMat);
  chest.position.set(0, 0.24, 0);
  chest.castShadow = true;
  torsoPivot.add(chest);

  // Chest G-force sensor block (pulses RED in classic car, stays CYAN in modern car)
  const sensor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.20), sensorMat);
  sensor.position.set(0.115, 0.26, 0);
  torsoPivot.add(sensor);

  // Shoulder joints & arms gripping wheel area
  for (const s of [-1, 1]) {
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), jointMat);
    sh.position.set(0.02, 0.40, s * 0.21);
    torsoPivot.add(sh);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.36, 6, 12), bodyMat);
    arm.rotation.z = -1.18;
    arm.position.set(0.20, 0.31, s * 0.19);
    torsoPivot.add(arm);
  }

  // Neck + mechanical head with fiducial side targets
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.09, 12), jointMat);
  neck.position.set(0, 0.50, 0);
  torsoPivot.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 16), bodyMat);
  head.scale.set(1.06, 1.15, 0.96);
  head.position.set(0.01, 0.64, 0);
  head.castShadow = true;
  torsoPivot.add(head);

  const fidMat = new THREE.MeshStandardMaterial({ map: fiducialTex, roughness: 0.4 });
  const fidGeo = new THREE.CircleGeometry(0.058, 20);
  for (const s of [-1, 1]) {
    const f = new THREE.Mesh(fidGeo, fidMat);
    f.position.set(0.01, 0.64, s * 0.118);
    f.rotation.y = s > 0 ? 0 : Math.PI;
    torsoPivot.add(f);
  }

  // Diagonal seatbelt strap hint
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x1e232b, roughness: 0.75 });
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.50, 0.045), beltMat);
  belt.rotation.x = 0.62;
  belt.position.set(0.03, 0.26, 0.03);
  torsoPivot.add(belt);

  return { group: dummy, torsoPivot, sensorMat };
}

export function buildLabEnvironment(scene) {
  const lab = new THREE.Group();
  const floorTex = createLabFloorTexture();
  const floorRough = createLabFloorRoughness();
  const barrierTex = createBarrierStripeTexture();
  const wallTex = createLabWallTexture();
  const modLaneTex = createRunwayStripTexture('MODERN · CRUMPLE ZONE');
  const oldLaneTex = createRunwayStripTexture('KLASIK · BODI KAKU');

  // Expansive bright epoxy floor
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 26),
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughnessMap: floorRough,
      roughness: 0.68,
      metalness: 0.08,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 0);
  floor.receiveShadow = true;
  lab.add(floor);

  // Two lane runway strips leading to barriers
  const makeRunway = (tex, z) => {
    const r = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 2.35),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.76, metalness: 0.06 })
    );
    r.rotation.x = -Math.PI / 2;
    r.position.set(BARRIER_FACE_X - 12.0, 0.008, z);
    r.receiveShadow = true;
    lab.add(r);
  };
  makeRunway(modLaneTex, MODERN_LANE_Z);
  makeRunway(oldLaneTex, CLASSIC_LANE_Z);

  // Steel guide rails centered in each lane
  const railMat = new THREE.MeshStandardMaterial({ color: 0x5c6876, roughness: 0.35, metalness: 0.8 });
  for (const z of [MODERN_LANE_Z, CLASSIC_LANE_Z]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(24, 0.04, 0.14), railMat);
    rail.position.set(BARRIER_FACE_X - 12.0, 0.02, z);
    lab.add(rail);
  }

  // Heavy crash-test barrier wall (shared tall monolithic block with two high-vis chevron faces)
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b0, roughness: 0.85, metalness: 0.06 });
  const barrierBase = new THREE.Mesh(new THREE.BoxGeometry(1.9, 3.2, 8.6), concreteMat);
  barrierBase.position.set(BARRIER_FACE_X + 0.95, 1.6, 0);
  barrierBase.castShadow = true;
  barrierBase.receiveShadow = true;
  lab.add(barrierBase);

  // High-visibility yellow-black impact plates on front face
  const stripeMat = new THREE.MeshStandardMaterial({ map: barrierTex, roughness: 0.52, metalness: 0.12 });
  for (const z of [MODERN_LANE_Z, CLASSIC_LANE_Z]) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.48, 2.55), stripeMat);
    plate.position.set(BARRIER_FACE_X + 0.02, 0.80, z);
    plate.castShadow = true;
    plate.receiveShadow = true;
    lab.add(plate);
  }
  // Upper dark frame capping the barrier
  const steelCap = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.18, 8.8), new THREE.MeshStandardMaterial({ color: 0x26303d, roughness: 0.4, metalness: 0.7 }));
  steelCap.position.set(BARRIER_FACE_X + 0.95, 3.24, 0);
  lab.add(steelCap);

  // Lab perimeter walls (bright cool slate blue — ZERO crushed void!)
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.82, metalness: 0.05 });
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(46, 12), wallMat);
  backWall.position.set(0, 6, -8.5);
  backWall.receiveShadow = true;
  lab.add(backWall);

  const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(26, 12), wallMat);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(14.0, 6, 0);
  lab.add(rightWall);

  const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(26, 12), wallMat);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-18.0, 6, 0);
  lab.add(leftWall);

  // Structural columns along back wall for strong parallax & depth
  const colMat = new THREE.MeshStandardMaterial({ color: 0x3b495a, roughness: 0.55, metalness: 0.45 });
  for (let x = -14; x <= 10; x += 6) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.48, 11, 0.52), colMat);
    col.position.set(x, 5.5, -8.2);
    col.castShadow = true;
    lab.add(col);
  }

  // Overhead studio softbox rig (illuminates & gives crisp reflections on cars!)
  const trussMat = new THREE.MeshStandardMaterial({ color: 0x2d3744, roughness: 0.48, metalness: 0.7 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xf4f8ff,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  for (const x of [-4.5, 0.0, 4.2]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 11.2), trussMat);
    beam.position.set(x, 6.2, 0);
    lab.add(beam);
    for (const z of [-2.0, 2.0]) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.95), lampMat);
      box.position.set(x, 6.02, z);
      lab.add(box);
    }
  }

  // Background prop: High-speed yellow crash-test camera on tripod (depth cue!)
  const camGroup = new THREE.Group();
  camGroup.position.set(2.2, 0, -5.2);
  const tripodMat = new THREE.MeshStandardMaterial({ color: 0x252c36, roughness: 0.5, metalness: 0.7 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    addCylBetween(camGroup, new THREE.Vector3(0, 1.32, 0), new THREE.Vector3(Math.cos(a) * 0.52, 0, Math.sin(a) * 0.52), 0.025, tripodMat, 8);
  }
  const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.24), new THREE.MeshStandardMaterial({ color: 0xf2b929, roughness: 0.35, metalness: 0.3 }));
  camBody.position.set(0, 1.46, 0);
  camGroup.add(camBody);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.26, 16), tripodMat);
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0, 1.46, 0.22);
  camGroup.add(lens);
  lab.add(camGroup);

  // Low-speed foam test pedestal (for Shot 1c fender-bender macro demo, moved in/out by shot)
  const bollardGroup = new THREE.Group();
  const foamMat = new THREE.MeshStandardMaterial({ map: barrierTex, roughness: 0.7, metalness: 0.05 });
  const bollard = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.85, 1.9), foamMat);
  bollard.position.set(0, 0.425, 0);
  bollardGroup.add(bollard);
  bollardGroup.visible = false;
  lab.add(bollardGroup);

  scene.add(lab);
  return { lab, bollardGroup, barrierBase };
}

export function buildModernCar() {
  const car = new THREE.Group();
  const treadTex = createTireTreadTexture();
  const fidTex = createFiducialTexture();
  const decalTex = createDoorDecalTexture('MOD', 'UHSS 1.500 MPa', '#38E8FF');

  // --- OUTER SHELL (supports smooth X-Ray transparency fade!) ---
  const shellGroup = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xeef3f8,
    roughness: 0.24,
    metalness: 0.38,
    clearcoat: 0.9,
    clearcoatRoughness: 0.14,
    transparent: true,
    opacity: 1.0,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x20374f,
    roughness: 0.16,
    metalness: 0.58,
    transparent: true,
    opacity: 0.92,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x202731,
    roughness: 0.55,
    metalness: 0.25,
    transparent: true,
    opacity: 1.0,
  });
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xd8f4ff,
    emissiveIntensity: 1.6,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff3b3b,
    emissive: 0xff2b2b,
    emissiveIntensity: 1.2,
  });

  // Main rear+cabin body shape (does NOT crumple!)
  const rearShape = new THREE.Shape();
  rearShape.moveTo(-2.12, 0.34);
  rearShape.lineTo(0.68, 0.34);
  rearShape.lineTo(0.68, 0.98);
  rearShape.lineTo(0.06, 1.44);
  rearShape.lineTo(-1.18, 1.44);
  rearShape.lineTo(-1.82, 1.02);
  rearShape.lineTo(-2.12, 0.92);
  rearShape.closePath();

  const rearGeo = new THREE.ExtrudeGeometry(rearShape, { depth: 1.68, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 3 });
  rearGeo.translate(0, 0, -0.84);
  const rearBody = new THREE.Mesh(rearGeo, bodyMat);
  rearBody.castShadow = true;
  rearBody.receiveShadow = true;
  shellGroup.add(rearBody);

  // Soft contact shadow decal under car so it grounds firmly on the bright epoxy floor
  const shadowGeo = new THREE.PlaneGeometry(4.7, 2.15);
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x18222e, transparent: true, opacity: 0.24, depthWrite: false });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0.0, 0.022, 0);
  car.add(contactShadow);

  // Side windows on both sides (positioned cleanly 2.5cm outside beveled body face z=+/-0.90)
  const winShape = new THREE.Shape();
  winShape.moveTo(-1.42, 0.99);
  winShape.lineTo(0.46, 0.99);
  winShape.lineTo(0.02, 1.38);
  winShape.lineTo(-1.14, 1.38);
  winShape.closePath();
  const winFaceGeo = new THREE.ShapeGeometry(winShape);
  glassMat.side = THREE.DoubleSide;
  for (const s of [-1, 1]) {
    const wm = new THREE.Mesh(winFaceGeo, glassMat);
    wm.position.z = s * 0.925;
    wm.renderOrder = 3;
    shellGroup.add(wm);

    // Side window bottom belt trim + B-pillar black divider
    const beltTrim = new THREE.Mesh(new THREE.BoxGeometry(1.90, 0.032, 0.018), trimMat);
    beltTrim.position.set(-0.48, 0.985, s * 0.928);
    shellGroup.add(beltTrim);
    const bDiv = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.40, 0.020), trimMat);
    bDiv.position.set(-0.54, 1.185, s * 0.930);
    shellGroup.add(bDiv);

    // Subtle door seam lines (clear of MOD decal panel [-0.82..+0.10]) & modern flush door handles
    const seamFront = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.58, 0.006), trimMat);
    seamFront.position.set(0.44, 0.67, s * 0.903);
    shellGroup.add(seamFront);
    const seamMid = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.58, 0.006), trimMat);
    seamMid.position.set(-0.88, 0.67, s * 0.903);
    shellGroup.add(seamMid);
    for (const hx of [-0.40, -1.16]) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.036, 0.028), trimMat);
      handle.position.set(hx, 0.89, s * 0.916);
      shellGroup.add(handle);
    }

    // Compact aerodynamic side mirror
    const mStalk = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.045, 0.09), trimMat);
    mStalk.position.set(0.44, 0.98, s * 0.935);
    shellGroup.add(mStalk);
    const mHead = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.095, 0.14), bodyMat);
    mHead.position.set(0.42, 1.02, s * 1.00);
    mHead.castShadow = true;
    shellGroup.add(mHead);
    const mFace = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.072), glassMat);
    mFace.rotation.y = -Math.PI / 2;
    mFace.position.set(0.348, 1.02, s * 1.00);
    shellGroup.add(mFace);
  }

  // Framed front windshield & rear glass (exact beveled slope plane, zero interpenetration!)
  addFramedSlopeGlass(shellGroup, [0.68, 0.98], [0.06, 1.44], 1.56, 0.06, glassMat, trimMat, {
    frameThick: 0.046,
    frameDepth: 0.028,
    padEnd: 0.055,
    addWipers: true,
    wiperMat: trimMat,
    extraNudge: 0.008,
  });
  addFramedSlopeGlass(shellGroup, [-1.82, 1.02], [-1.18, 1.44], 1.54, 0.06, glassMat, trimMat, {
    frameThick: 0.044,
    frameDepth: 0.026,
    padEnd: 0.055,
    addWipers: false,
    extraNudge: 0.008,
  });

  // Side decal badges on doors (both sides, render cleanly ABOVE door seam line!)
  const decalMat = new THREE.MeshBasicMaterial({ map: decalTex, transparent: true, opacity: 1.0 });
  for (const s of [-1, 1]) {
    const d = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.46), decalMat);
    d.position.set(-0.36, 0.66, s * 0.912);
    d.rotation.y = s > 0 ? 0 : Math.PI;
    d.renderOrder = 2;
    shellGroup.add(d);
  }

  // Taillight bar
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 1.56), tailMat);
  tailBar.position.set(-2.14, 0.86, 0);
  shellGroup.add(tailBar);

  // Hood (two hinged halves, thick enough to seal engine bay cleanly when xray=0!)
  const hoodBackPivot = new THREE.Group();
  hoodBackPivot.position.set(0.64, 0.98, 0);
  const hoodBack = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.12, 1.74), bodyMat);
  hoodBack.position.set(0.36, -0.02, 0);
  hoodBack.castShadow = true;
  hoodBackPivot.add(hoodBack);

  const hoodFrontPivot = new THREE.Group();
  hoodFrontPivot.position.set(0.72, -0.02, 0);
  const hoodFront = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.12, 1.72), bodyMat);
  hoodFront.position.set(0.37, -0.03, 0);
  hoodFront.castShadow = true;
  hoodFrontPivot.add(hoodFront);
  hoodBackPivot.add(hoodFrontPivot);
  shellGroup.add(hoodBackPivot);

  // Front nose / bumper fascia (slides back with crumple rail!)
  const noseGroup = new THREE.Group();
  const bumperShell = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.64, 1.78), bodyMat);
  bumperShell.position.set(2.04, 0.64, 0);
  bumperShell.castShadow = true;
  noseGroup.add(bumperShell);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 1.24), trimMat);
  grille.position.set(2.19, 0.52, 0);
  noseGroup.add(grille);

  for (const s of [-1, 1]) {
    // Dark headlamp bezel housing framing bright DRL bar
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.42), trimMat);
    bezel.position.set(2.165, 0.82, s * 0.62);
    noseGroup.add(bezel);
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.085, 0.34), ledMat);
    drl.position.set(2.185, 0.82, s * 0.62);
    noseGroup.add(drl);
  }
  shellGroup.add(noseGroup);

  // Full-height front fender wraps (hide engine bay cleanly when xray=0, compress cleanly with crumple!)
  const frontSkirtL = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.64, 0.14), bodyMat);
  frontSkirtL.position.set(1.36, 0.66, 0.82);
  frontSkirtL.castShadow = true;
  shellGroup.add(frontSkirtL);
  const frontSkirtR = frontSkirtL.clone();
  frontSkirtR.position.z = -0.82;
  shellGroup.add(frontSkirtR);

  // Inner dark wheel-well apron floor (closes underside gap when opaque)
  const bayFloor = new THREE.Mesh(new THREE.BoxGeometry(1.40, 0.08, 1.60), trimMat);
  bayFloor.position.set(1.36, 0.35, 0);
  shellGroup.add(bayFloor);

  car.add(shellGroup);

  // --- INTERNAL STRUCTURE #1: BORON STEEL UHSS SAFETY CELL (CYAN, 1.500 MPa — 0% DEFORM!) ---
  const boronGroup = new THREE.Group();
  const boronMat = new THREE.MeshStandardMaterial({
    color: 0x38e8ff,
    emissive: 0x0aa7cc,
    emissiveIntensity: 0.48,
    roughness: 0.26,
    metalness: 0.78,
  });

  // Firewall bulkhead plate (the sacred stop line!)
  const firewall = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.72, 1.52), boronMat);
  firewall.position.set(0.64, 0.64, 0);
  boronGroup.add(firewall);

  for (const s of [-1, 1]) {
    const z = s * 0.70;
    // Rocker sill beam
    addCylBetween(boronGroup, new THREE.Vector3(-1.42, 0.30, z), new THREE.Vector3(0.66, 0.30, z), 0.068, boronMat, 10);
    // A-Pillar
    addCylBetween(boronGroup, new THREE.Vector3(0.64, 0.90, z), new THREE.Vector3(0.06, 1.40, z), 0.058, boronMat, 10);
    // Roof rail
    addCylBetween(boronGroup, new THREE.Vector3(0.06, 1.40, z), new THREE.Vector3(-1.16, 1.40, z), 0.054, boronMat, 10);
    // C-Pillar
    addCylBetween(boronGroup, new THREE.Vector3(-1.16, 1.40, z), new THREE.Vector3(-1.54, 0.90, z), 0.056, boronMat, 10);
    // B-Pillar vertical reinforcement
    addCylBetween(boronGroup, new THREE.Vector3(-0.56, 0.30, z), new THREE.Vector3(-0.56, 1.40, z), 0.058, boronMat, 10);
    // Door intrusion beam
    addCylBetween(boronGroup, new THREE.Vector3(-0.56, 0.64, z), new THREE.Vector3(0.64, 0.56, z), 0.042, boronMat, 8);
  }
  // Cross members
  for (const [x, y] of [[0.06, 1.40], [-0.56, 1.40], [-1.16, 1.40], [0.58, 0.30], [-0.56, 0.30], [-1.36, 0.30]]) {
    addCylBetween(boronGroup, new THREE.Vector3(x, y, -0.70), new THREE.Vector3(x, y, 0.70), 0.048, boronMat, 8);
  }
  car.add(boronGroup);

  // --- INTERNAL STRUCTURE #2: CRUMPLE ZONE ACCORDION RAILS (GOLD, 250 MPa — ZIG-ZAG FOLD!) ---
  const crumpleMat = new THREE.MeshStandardMaterial({
    color: 0xffd147,
    emissive: 0xd98a00,
    emissiveIntensity: 0.36,
    roughness: 0.32,
    metalness: 0.72,
  });
  const crumpleBeamMat = new THREE.MeshStandardMaterial({
    color: 0xffb72b,
    emissive: 0xb86600,
    emissiveIntensity: 0.32,
    roughness: 0.30,
    metalness: 0.76,
  });

  const SEG_COUNT = 6;
  const RAIL_START_X = 0.68; // just in front of cyan firewall!
  const RAIL_ORIG_LEN = 1.24; // reaches to 1.92
  const RAIL_Y = 0.50;
  const accordionRails = [];

  for (const s of [-1, 1]) {
    for (const yOff of [0.0, 0.24]) {
      const segs = [];
      for (let i = 0; i < SEG_COUNT; i++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(RAIL_ORIG_LEN / SEG_COUNT + 0.02, 0.075, 0.11), crumpleMat);
        m.castShadow = true;
        car.add(m);
        segs.push(m);
      }
      accordionRails.push({ z: s * 0.48, y: RAIL_Y + yOff, segs });
    }
  }

  // Front rigid bumper cross-beam attached to tips of crumple rails
  const bumperBeam = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 1.38), crumpleBeamMat);
  bumperBeam.position.set(1.94, 0.60, 0);
  car.add(bumperBeam);

  // Engine block nestled inside crumple bay (shifts back cleanly without breaching firewall)
  const engineBlock = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.40, 0.72),
    new THREE.MeshStandardMaterial({ color: 0x7a8594, roughness: 0.42, metalness: 0.75 })
  );
  engineBlock.position.set(1.22, 0.56, 0);
  car.add(engineBlock);

  // --- INTERIOR: CRASH DUMMY + AIRBAG ---
  const dummy = buildCrashDummy(fidTex);
  dummy.group.position.set(-0.22, 0.46, 0.32);
  car.add(dummy.group);

  // Driver seat frame
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x262e3a, roughness: 0.75 });
  const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.64, 0.46), seatMat);
  seatBack.position.set(-0.40, 0.78, 0.32);
  seatBack.rotation.z = 0.18;
  car.add(seatBack);

  // Steering wheel rim & column
  const steer = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.024, 10, 24), seatMat);
  steer.rotation.y = Math.PI / 2 - 0.25;
  steer.position.set(0.32, 0.90, 0.32);
  car.add(steer);

  // Deploying soft airbag pillow (clean white sphere scaled smoothly)
  const airbag = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 20, 16),
    new THREE.MeshStandardMaterial({ color: 0xf6f8fb, roughness: 0.85, metalness: 0.0, transparent: true, opacity: 0.92 })
  );
  airbag.position.set(0.22, 0.94, 0.32);
  airbag.scale.set(0.01, 0.01, 0.01);
  airbag.visible = false;
  car.add(airbag);

  // Wheels
  const wheels = [];
  for (const [x, z] of [[1.38, 0.84], [1.38, -0.84], [-1.34, 0.84], [-1.34, -0.84]]) {
    const w = buildWheel(0.33, 0.24, treadTex, true);
    w.position.set(x, 0.33, z);
    car.add(w);
    wheels.push(w);
  }

  // Helper to update accordion geometry + hood buckle + shell fade deterministically
  function setState({ crumple = 0, xray = 0, wheelAngle = 0, airbagAmt = 0, dummyLean = 0 }) {
    const c = THREE.MathUtils.clamp(crumple, 0, 1);
    const maxShorten = 0.68; // 1.24m rail folds down to 0.56m — stops 1mm in front of cyan firewall!
    const curLen = RAIL_ORIG_LEN - c * maxShorten;
    const tipX = RAIL_START_X + curLen;
    const segDx = curLen / SEG_COUNT;

    for (const rail of accordionRails) {
      for (let i = 0; i < SEG_COUNT; i++) {
        const amp = c * (0.095 + (i % 2) * 0.015) * (0.55 + 0.45 * Math.sin((i + 0.5) / SEG_COUNT * Math.PI));
        const x0 = RAIL_START_X + i * segDx;
        const x1 = x0 + segDx;
        const y0 = rail.y + (i === 0 ? 0 : (i % 2 === 0 ? -amp : amp));
        const y1 = rail.y + (i === SEG_COUNT - 1 ? 0 : ((i + 1) % 2 === 0 ? -amp : amp));
        const mesh = rail.segs[i];
        mesh.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, rail.z);
        mesh.rotation.z = Math.atan2(y1 - y0, x1 - x0);
        const segLen = Math.hypot(x1 - x0, y1 - y0);
        mesh.scale.set(segLen / (RAIL_ORIG_LEN / SEG_COUNT + 0.02), 1, 1);
      }
    }

    // Shift bumper beam, nose fascia, front engine block & side skirts smoothly
    const dx = -c * maxShorten;
    bumperBeam.position.x = 1.94 + dx;
    noseGroup.position.x = dx;
    engineBlock.position.x = 1.22 + dx * 0.42;

    const skirtScaleX = Math.max(0.45, 1 - c * 0.50);
    frontSkirtL.scale.x = skirtScaleX;
    frontSkirtL.position.x = 0.66 + 0.68 * skirtScaleX;
    frontSkirtR.scale.x = skirtScaleX;
    frontSkirtR.position.x = 0.66 + 0.68 * skirtScaleX;

    // Exact kinematic V-tent hood buckle: front tip stays locked on crumpled bumper (ZERO barrier pierce!)
    const hoodCos = THREE.MathUtils.clamp(1.0 - (c * maxShorten) / 1.46, 0.28, 1.0);
    const hoodTheta = Math.acos(hoodCos);
    hoodBackPivot.rotation.z = hoodTheta;
    hoodFrontPivot.rotation.z = -2.0 * hoodTheta;

    // Outer shell opacity for X-Ray reveal (never completely disappears — sleek frosted ghost!)
    const shOp = THREE.MathUtils.lerp(1.0, 0.22, xray);
    bodyMat.opacity = shOp;
    bodyMat.depthWrite = shOp > 0.6;
    trimMat.opacity = shOp;
    glassMat.opacity = THREE.MathUtils.lerp(0.92, 0.14, xray);
    decalMat.opacity = THREE.MathUtils.lerp(1.0, 0.25, xray);

    // Highlight internal metals brighter during X-Ray
    crumpleMat.emissiveIntensity = THREE.MathUtils.lerp(0.28, 0.62, Math.max(xray, c * 0.8));
    boronMat.emissiveIntensity = THREE.MathUtils.lerp(0.32, 0.72, xray);

    for (const w of wheels) w.rotation.z = -wheelAngle;

    // Dummy safe forward lean + airbag
    dummy.torsoPivot.rotation.z = -dummyLean * 0.28;
    if (airbagAmt > 0.01) {
      airbag.visible = true;
      const s = 0.25 + airbagAmt * 0.85;
      airbag.scale.set(s * 0.92, s * 1.0, s * 1.08);
      airbag.position.x = 0.26 - airbagAmt * 0.10;
    } else {
      airbag.visible = false;
    }

    return tipX;
  }

  return { group: car, setState, boronGroup, dummy, airbag };
}

export function buildClassicCar() {
  const car = new THREE.Group();
  const treadTex = createTireTreadTexture();
  const fidTex = createFiducialTexture();
  const decalTex = createDoorDecalTexture('OLD', 'BODI KAKU · 1970s', '#FF4B4B');

  const shellGroup = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x5c7d76, // vintage sage-steel teal (NOT black!)
    roughness: 0.34,
    metalness: 0.32,
    clearcoat: 0.65,
    clearcoatRoughness: 0.24,
    transparent: true,
    opacity: 1.0,
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe6edf5, roughness: 0.16, metalness: 0.95, transparent: true, opacity: 1.0 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x283e4e, roughness: 0.18, metalness: 0.52, transparent: true, opacity: 0.90 });

  // Boxy 1970s sedan profile
  const shape = new THREE.Shape();
  shape.moveTo(-2.18, 0.36);
  shape.lineTo(2.14, 0.36);
  shape.lineTo(2.14, 0.92);
  shape.lineTo(0.68, 0.94);
  shape.lineTo(0.32, 1.46);
  shape.lineTo(-1.14, 1.46);
  shape.lineTo(-1.46, 0.96);
  shape.lineTo(-2.18, 0.94);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: 1.72, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
  geo.translate(0, 0, -0.86);
  const body = new THREE.Mesh(geo, bodyMat);
  body.castShadow = true;
  body.receiveShadow = true;
  shellGroup.add(body);

  // Upright vintage windows on both sides (positioned cleanly 2.5cm outside beveled body face z=+/-0.89)
  const winShape = new THREE.Shape();
  winShape.moveTo(-1.32, 1.00);
  winShape.lineTo(0.52, 1.00);
  winShape.lineTo(0.24, 1.39);
  winShape.lineTo(-1.06, 1.39);
  winShape.closePath();
  const oldWinGeo = new THREE.ShapeGeometry(winShape);
  glassMat.side = THREE.DoubleSide;
  const oldTrimMat = new THREE.MeshStandardMaterial({ color: 0x242c35, roughness: 0.55, metalness: 0.25, transparent: true, opacity: 1.0 });
  for (const s of [-1, 1]) {
    const owm = new THREE.Mesh(oldWinGeo, glassMat);
    owm.position.z = s * 0.915;
    owm.renderOrder = 3;
    shellGroup.add(owm);

    // Chrome beltline + B-pillar divider
    const cBelt = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.028, 0.018), chromeMat);
    cBelt.position.set(-0.40, 0.995, s * 0.918);
    shellGroup.add(cBelt);
    const cDiv = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.40, 0.022), chromeMat);
    cDiv.position.set(-0.45, 1.195, s * 0.920);
    shellGroup.add(cDiv);

    // Classic chrome door handles & rectangular wing mirror
    for (const hx of [-0.34, -1.04]) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.032, 0.028), chromeMat);
      handle.position.set(hx, 0.88, s * 0.908);
      shellGroup.add(handle);
    }
    const mStalk = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.09), chromeMat);
    mStalk.position.set(0.56, 0.98, s * 0.92);
    shellGroup.add(mStalk);
    const mHead = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.095, 0.13), chromeMat);
    mHead.position.set(0.56, 1.02, s * 0.99);
    shellGroup.add(mHead);
  }

  // Classic chrome-framed front windshield & rear glass (exact beveled slope plane!)
  addFramedSlopeGlass(shellGroup, [0.68, 0.94], [0.32, 1.46], 1.56, 0.03, glassMat, chromeMat, {
    frameThick: 0.042,
    frameDepth: 0.026,
    padEnd: 0.045,
    addWipers: true,
    wiperMat: oldTrimMat,
    extraNudge: 0.006,
  });
  addFramedSlopeGlass(shellGroup, [-1.46, 0.96], [-1.14, 1.46], 1.54, 0.03, glassMat, chromeMat, {
    frameThick: 0.040,
    frameDepth: 0.024,
    padEnd: 0.045,
    addWipers: false,
    extraNudge: 0.006,
  });

  // Heavy solid chrome bumpers & round headlights
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 1.88), chromeMat);
  frontBumper.position.set(2.18, 0.48, 0);
  frontBumper.castShadow = true;
  shellGroup.add(frontBumper);

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.20, 1.86), chromeMat);
  rearBumper.position.set(-2.22, 0.48, 0);
  shellGroup.add(rearBumper);

  // Classic horizontal chrome grille slats
  const grilleBg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.92), oldTrimMat);
  grilleBg.position.set(2.16, 0.72, 0);
  shellGroup.add(grilleBg);
  for (const gy of [0.66, 0.72, 0.78]) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.018, 0.88), chromeMat);
    slat.position.set(2.17, gy, 0);
    shellGroup.add(slat);
  }

  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff0c4, emissive: 0xffd27a, emissiveIntensity: 1.0 });
  for (const s of [-1, 1]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.128, 0.075, 20), chromeMat);
    ring.rotation.z = Math.PI / 2;
    ring.position.set(2.15, 0.74, s * 0.62);
    shellGroup.add(ring);
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.102, 0.088, 18), lampMat);
    hl.rotation.z = Math.PI / 2;
    hl.position.set(2.16, 0.74, s * 0.62);
    shellGroup.add(hl);
  }

  const decalMat = new THREE.MeshBasicMaterial({ map: decalTex, transparent: true, opacity: 1.0 });
  for (const s of [-1, 1]) {
    const d = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.46), decalMat);
    d.position.set(-0.34, 0.66, s * 0.905);
    d.rotation.y = s > 0 ? 0 : Math.PI;
    shellGroup.add(d);
  }
  car.add(shellGroup);

  // Heavy RIGID ladder frame chassis (glows angry RED when transmitting shockwave!)
  const rigidMat = new THREE.MeshStandardMaterial({
    color: 0x8692a2,
    emissive: 0xff3b3b,
    emissiveIntensity: 0.0,
    roughness: 0.36,
    metalness: 0.78,
  });
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(4.15, 0.14, 0.14), rigidMat);
    rail.position.set(0.0, 0.42, s * 0.50);
    car.add(rail);
  }
  const rigidA = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.68, 1.48), rigidMat);
  rigidA.position.set(0.66, 0.66, 0);
  car.add(rigidA);

  // Dummy inside classic car
  const dummy = buildCrashDummy(fidTex);
  dummy.group.position.set(-0.20, 0.48, 0.32);
  car.add(dummy.group);

  // Main shadow decal under classic car
  const oldShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.8, 2.2),
    new THREE.MeshBasicMaterial({ color: 0x18222e, transparent: true, opacity: 0.24, depthWrite: false })
  );
  oldShadow.rotation.x = -Math.PI / 2;
  oldShadow.position.set(0, 0.022, 0);
  car.add(oldShadow);

  // Shockwave rings that travel from bumper straight into dummy chest!
  const shockRings = [];
  const ringMatBase = new THREE.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false });
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.026, 10, 28), ringMatBase.clone());
    r.rotation.y = Math.PI / 2;
    r.position.set(2.1, 0.72, 0.32);
    car.add(r);
    shockRings.push(r);
  }

  const wheels = [];
  for (const [x, z] of [[1.40, 0.84], [1.40, -0.84], [-1.36, 0.84], [-1.36, -0.84]]) {
    const w = buildWheel(0.34, 0.22, treadTex, false);
    w.position.set(x, 0.34, z);
    car.add(w);
    wheels.push(w);
  }

  function setState({ xray = 0, wheelAngle = 0, shockProg = -1, dummyLean = 0, chestAlert = 0 }) {
    const op = THREE.MathUtils.lerp(1.0, 0.20, xray);
    bodyMat.opacity = op;
    bodyMat.depthWrite = op > 0.6;
    chromeMat.opacity = THREE.MathUtils.lerp(1.0, 0.32, xray);
    oldTrimMat.opacity = THREE.MathUtils.lerp(1.0, 0.20, xray);
    glassMat.opacity = THREE.MathUtils.lerp(0.90, 0.14, xray);
    decalMat.opacity = THREE.MathUtils.lerp(1.0, 0.22, xray);

    rigidMat.emissiveIntensity = shockProg >= 0 && shockProg <= 1.2 ? 0.95 * (1 - Math.abs(shockProg - 0.45) * 0.6) : 0.0;

    dummy.torsoPivot.rotation.z = -dummyLean * 0.68;
    dummy.sensorMat.color.setHex(chestAlert > 0.2 ? 0xff4b4b : 0x38e8ff);
    dummy.sensorMat.emissive.setHex(chestAlert > 0.2 ? 0xff1e1e : 0x16a8cc);
    dummy.sensorMat.emissiveIntensity = 0.35 + chestAlert * 1.9;

    shockRings.forEach((ring, idx) => {
      const p = shockProg - idx * 0.18;
      if (p > 0 && p < 1) {
        ring.visible = true;
        ring.position.x = THREE.MathUtils.lerp(2.14, -0.10, p);
        ring.position.y = THREE.MathUtils.lerp(0.56, 0.86, p);
        const s = 0.55 + p * 1.15;
        ring.scale.set(s, s, s);
        ring.material.opacity = (1 - p) * 0.92;
      } else {
        ring.visible = false;
      }
    });

    for (const w of wheels) w.rotation.z = -wheelAngle;
  }

  return { group: car, setState, dummy };
}

// Deterministic particle spark pool for metallic crash sparks (slow-mo gravity!)
export function buildSparksPool(scene, count = 42) {
  const pool = [];
  const geo = new THREE.BoxGeometry(0.11, 0.022, 0.022);
  let s = 0x9934a1;
  const rnd = () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xffffff : (i % 2 === 0 ? 0xffd147 : 0xff8c2b) });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    scene.add(mesh);
    const angle = (rnd() - 0.5) * 1.9;
    const elev = 0.15 + rnd() * 1.05;
    const speed = 2.6 + rnd() * 5.8;
    pool.push({
      mesh,
      vx: -Math.abs(Math.cos(angle)) * speed,
      vy: Math.sin(elev) * speed,
      vz: Math.sin(angle) * speed * 0.85,
      yOff: (rnd() - 0.5) * 0.35,
      zOff: (rnd() - 0.5) * 1.15,
    });
  }

  function update(dt, originX, originY, originZ, gravityScale = 1.0) {
    if (dt <= 0 || dt > 1.8) {
      for (const p of pool) p.mesh.visible = false;
      return;
    }
    const g = 9.8 * gravityScale;
    const life = 1.35;
    const alpha = Math.max(0, 1 - dt / life);
    for (const p of pool) {
      p.mesh.visible = alpha > 0.02;
      const x = originX + p.vx * dt;
      const y = Math.max(0.03, originY + p.yOff + p.vy * dt - 0.5 * g * dt * dt);
      const z = originZ + p.zOff + p.vz * dt;
      p.mesh.position.set(x, y, z);
      p.mesh.rotation.set(0, Math.atan2(p.vz, p.vx), Math.atan2(p.vy - g * dt, Math.hypot(p.vx, p.vz)));
      p.mesh.scale.set(0.6 + alpha * 1.3, 1, 1);
    }
  }
  return { update };
}

// Kinetic speed-streak lines (60 km/h sense of velocity!)
export function buildSpeedStreaks(scene) {
  const grp = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0xe6f4ff, transparent: true, opacity: 0.34, depthWrite: false });
  const lines = [];
  let seed = 0x41289b;
  const rnd = () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 24; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.9 + rnd() * 1.4, 0.018, 0.018), mat.clone());
    const y = 0.25 + rnd() * 2.2;
    const z = -3.0 + rnd() * 6.0;
    const x0 = -5 + rnd() * 10;
    grp.add(m);
    lines.push({ m, x0, y, z, sp: 10 + rnd() * 8 });
  }
  scene.add(grp);

  function update(t, intensity) {
    grp.visible = intensity > 0.02;
    if (!grp.visible) return;
    for (const l of lines) {
      const x = ((l.x0 - t * l.sp) % 14 + 14) % 14 - 7;
      l.m.position.set(x, l.y, l.z);
      l.m.material.opacity = intensity * 0.42;
    }
  }
  return { update };
}
