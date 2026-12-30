// Procedural 3D Hero Models for Hari 5: Smartphone, Pouch Cell, Hexagonal Graphite Anode,
// 12 um Porous Separator, NMC Cathode, Li+ Ions, Fractal Silver Lithium Dendrites & Dual CTA Phones.
import * as THREE from 'three';
import {
  createBatteryPouchTexture,
  createBrushedMetalTexture,
  createCathodeTexture,
  createCtaPhoneTexture,
  createGraphiteHexTexture,
  createLiveBatteryScreen,
  createPcbBmsTexture,
  createSeparatorTexture,
  createStudioDeskTexture,
} from './textures.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeRoundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

export function createStudioStage() {
  const group = new THREE.Group();
  const deskTex = createStudioDeskTexture();
  const deskMat = new THREE.MeshStandardMaterial({
    map: deskTex,
    roughness: 0.72,
    metalness: 0.18,
  });
  const desk = new THREE.Mesh(new THREE.BoxGeometry(36, 0.8, 28), deskMat);
  desk.position.set(0, -3.55, -2.0);
  desk.receiveShadow = true;
  group.add(desk);

  // Subtle glowing horizon strip behind desk for depth separation
  const horizonGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 0.16),
    new THREE.MeshBasicMaterial({ color: 0x38e8ff, transparent: true, opacity: 0.35 })
  );
  horizonGlow.position.set(0, -3.14, -13.0);
  group.add(horizonGlow);

  return group;
}

export function createHeroPhone() {
  const root = new THREE.Group();
  const phoneW = 2.66;
  const phoneH = 5.56;
  const phoneD = 0.28;

  const metalTex = createBrushedMetalTexture('#8fa0b5');
  const frameMat = new THREE.MeshStandardMaterial({
    map: metalTex,
    metalness: 0.86,
    roughness: 0.24,
    color: 0xc2d0e0,
  });

  // Outer titanium rounded frame
  const bodyGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(phoneW, phoneH, 0.34), {
    depth: phoneD,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 4,
  });
  bodyGeo.center();
  const body = new THREE.Mesh(bodyGeo, frameMat);
  body.castShadow = true;
  body.receiveShadow = true;
  root.add(body);

  // Inner dark cavity behind battery so lift-off reveals real depth
  const cavity = new THREE.Mesh(
    new THREE.BoxGeometry(phoneW - 0.18, phoneH - 0.20, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x1a2433, roughness: 0.6, metalness: 0.3 })
  );
  cavity.position.z = -0.02;
  root.add(cavity);

  // Live dynamic front screen (facing +Z)
  const screenCtrl = createLiveBatteryScreen();
  const screenGeo = new THREE.PlaneGeometry(phoneW - 0.16, phoneH - 0.18);
  const screenMat = new THREE.MeshStandardMaterial({
    map: screenCtrl.tex,
    emissive: 0xffffff,
    emissiveMap: screenCtrl.tex,
    emissiveIntensity: 0.86,
    roughness: 0.10,
    metalness: 0.05,
  });
  const screen = new THREE.Mesh(screenGeo, screenMat);
  screen.position.z = phoneD / 2 + 0.044;
  root.add(screen);

  // Rear frosted glass cover (lifts off smoothly in Shot 3!)
  const backCover = new THREE.Group();
  const backShapeGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(phoneW - 0.06, phoneH - 0.06, 0.30), {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 3,
  });
  backShapeGeo.center();
  const backMat = new THREE.MeshStandardMaterial({
    color: 0x2e4057,
    roughness: 0.28,
    metalness: 0.45,
  });
  const backMesh = new THREE.Mesh(backShapeGeo, backMat);
  backMesh.castShadow = true;
  backCover.add(backMesh);

  // Triple camera island on back cover
  const camIsland = new THREE.Mesh(
    new THREE.BoxGeometry(1.04, 1.18, 0.10),
    new THREE.MeshStandardMaterial({ color: 0x3b4f69, roughness: 0.2, metalness: 0.7 })
  );
  camIsland.position.set(-0.58, 1.82, -0.06);
  backCover.add(camIsland);

  const lensRingMat = new THREE.MeshStandardMaterial({ color: 0xd0dcec, metalness: 0.9, roughness: 0.18 });
  const lensGlassMat = new THREE.MeshStandardMaterial({ color: 0x102238, metalness: 0.3, roughness: 0.05 });
  [[-0.82, 2.12], [-0.82, 1.54], [-0.34, 1.83]].forEach(([lx, ly]) => {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.06, 24), lensRingMat);
    r.rotation.x = Math.PI / 2;
    r.position.set(lx, ly, -0.12);
    const g = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.07, 24), lensGlassMat);
    g.rotation.x = Math.PI / 2;
    g.position.set(lx, ly, -0.125);
    backCover.add(r, g);
  });
  backCover.position.z = -(phoneD / 2 + 0.135);
  root.add(backCover);

  // Internal Li-ion Pouch Cell mounted cleanly on rear bay (unmirrored face facing -Z!)
  const pouchTex = createBatteryPouchTexture();
  const pouchMat = new THREE.MeshStandardMaterial({
    map: pouchTex,
    roughness: 0.34,
    metalness: 0.65,
  });
  const pouchSideMat = new THREE.MeshStandardMaterial({ color: 0x8594a6, roughness: 0.32, metalness: 0.78 });
  const pouch = new THREE.Mesh(
    new THREE.BoxGeometry(1.98, 3.24, 0.08),
    [pouchSideMat, pouchSideMat, pouchSideMat, pouchSideMat, pouchSideMat, pouchMat]
  );
  pouch.position.set(0.0, -0.58, -0.195);
  root.add(pouch);

  // Subtle metallic tab connectors linking pouch top to BMS PCB
  const tabMat = new THREE.MeshStandardMaterial({ color: 0xe6edf5, metalness: 0.92, roughness: 0.18 });
  [-0.45, 0.45].forEach((tx) => {
    const tab = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.38, 0.04), tabMat);
    tab.position.set(tx, 1.18, -0.195);
    root.add(tab);
  });

  // Internal PCB + BMS controller board cleanly proud of rear frame (unmirrored text on -Z!)
  const pcbTex = createPcbBmsTexture();
  const pcbSideMat = new THREE.MeshStandardMaterial({ color: 0x0f3b31, roughness: 0.5, metalness: 0.3 });
  const pcb = new THREE.Mesh(
    new THREE.BoxGeometry(2.14, 1.04, 0.07),
    [pcbSideMat, pcbSideMat, pcbSideMat, pcbSideMat, pcbSideMat, new THREE.MeshStandardMaterial({ map: pcbTex, roughness: 0.40, metalness: 0.35 })]
  );
  pcb.position.set(0.0, 1.78, -0.195);
  root.add(pcb);

  const bmsLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0x38e8ff })
  );
  bmsLed.position.set(0.72, 1.80, -0.25);
  root.add(bmsLed);

  // Glowing Hook 80% Barrier Shock Ring (crisp thin laser ring, front of phone in Shot 1)
  const slamRing = new THREE.Mesh(
    new THREE.RingGeometry(0.96, 1.05, 64),
    new THREE.MeshBasicMaterial({ color: 0xff4b4b, transparent: true, opacity: 0, side: THREE.DoubleSide })
  );
  slamRing.position.set(0, 0.48, phoneD / 2 + 0.12);
  root.add(slamRing);

  // Braided USB-C Charging Cable + glowing connector plugged at bottom
  const cableGroup = new THREE.Group();
  const plug = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.56, 0.22),
    new THREE.MeshStandardMaterial({ color: 0xd6e1ee, metalness: 0.78, roughness: 0.26 })
  );
  plug.position.set(0, -phoneH / 2 - 0.30, 0);
  cableGroup.add(plug);

  const plugCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.13, 0.22, 16),
    new THREE.MeshStandardMaterial({ color: 0x38e8ff, emissive: 0x16a8cc, emissiveIntensity: 0.7, roughness: 0.3 })
  );
  plugCollar.position.set(0, -phoneH / 2 - 0.62, 0);
  cableGroup.add(plugCollar);

  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -phoneH / 2 - 0.70, 0),
    new THREE.Vector3(0, -phoneH / 2 - 1.15, 0.08),
    new THREE.Vector3(0.42, -phoneH / 2 - 1.38, 0.65),
    new THREE.Vector3(1.65, -phoneH / 2 - 1.36, 1.45),
    new THREE.Vector3(3.40, -phoneH / 2 - 1.36, 1.85),
  ]);
  const cordMesh = new THREE.Mesh(
    new THREE.TubeGeometry(cordCurve, 40, 0.075, 14, false),
    new THREE.MeshStandardMaterial({ color: 0x26384d, roughness: 0.68, metalness: 0.18 })
  );
  cableGroup.add(cordMesh);

  // 14 glowing turbo charge pulse rings traveling along the cable toward the phone!
  const pulseRings = [];
  const ringGeo = new THREE.TorusGeometry(0.135, 0.028, 10, 24);
  for (let i = 0; i < 14; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0x38e8ff, transparent: true, opacity: 0.9 });
    const m = new THREE.Mesh(ringGeo, mat);
    cableGroup.add(m);
    pulseRings.push({ mesh: m, mat, phase: i / 14 });
  }

  root.add(cableGroup);

  // Glowing side edge charging strip sparks inside Shot 1
  const sparkGroup = new THREE.Group();
  const sparks = [];
  const spRng = mulberry32(0x102938);
  const spGeo = new THREE.SphereGeometry(0.055, 8, 8);
  for (let i = 0; i < 22; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xffd147 : 0x38e8ff, transparent: true, opacity: 0 });
    const m = new THREE.Mesh(spGeo, mat);
    sparkGroup.add(m);
    sparks.push({
      mesh: m,
      mat,
      ang: spRng() * Math.PI * 2,
      spd: 1.4 + spRng() * 2.2,
      zOff: 0.25 + spRng() * 0.4,
    });
  }
  sparkGroup.position.set(0, 0.50, phoneD / 2 + 0.08);
  root.add(sparkGroup);

  return {
    root,
    screenCtrl,
    backCover,
    pouch,
    pcb,
    bmsLed,
    slamRing,
    cableGroup,
    cordCurve,
    pulseRings,
    plugCollar,
    sparks,
  };
}

export function createBatteryCellStack() {
  const root = new THREE.Group();

  // Subtle translucent glass electrolyte chamber frame (gives diegetic lab containment!)
  const chamberFloor = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 0.14, 3.8),
    new THREE.MeshStandardMaterial({ color: 0x1e3550, roughness: 0.48, metalness: 0.35 })
  );
  chamberFloor.position.set(0.0, -2.55, 0.0);
  chamberFloor.receiveShadow = true;
  root.add(chamberFloor);

  // Electrolyte liquid volume tint (ultra-subtle bright cyan glass, never dark!)
  const elecBox = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 4.4, 2.7),
    new THREE.MeshPhysicalMaterial({
      color: 0x4cc9f0,
      transparent: true,
      opacity: 0.08,
      roughness: 0.15,
      depthWrite: false,
    })
  );
  elecBox.position.set(0.08, -0.20, 0.0);
  root.add(elecBox);

  // --- 01 KATODA (NMC Oxide Slab on right + Aluminum Current Collector) ---
  const cathodeGroup = new THREE.Group();
  const catTex = createCathodeTexture();
  const catSlab = new THREE.Mesh(
    new THREE.BoxGeometry(1.12, 4.42, 2.95),
    new THREE.MeshStandardMaterial({
      map: catTex,
      roughness: 0.46,
      metalness: 0.32,
      emissive: 0x123264,
      emissiveIntensity: 0.35,
    })
  );
  catSlab.castShadow = true;
  catSlab.receiveShadow = true;
  cathodeGroup.add(catSlab);

  const aluFoil = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 4.55, 3.05),
    new THREE.MeshStandardMaterial({ color: 0xd9e3ef, metalness: 0.90, roughness: 0.22 })
  );
  aluFoil.position.x = 0.62;
  cathodeGroup.add(aluFoil);
  cathodeGroup.position.set(2.35, -0.18, 0.0);
  root.add(cathodeGroup);

  // --- 02 SEPARATOR MEMBRANE (12 um porous translucent pearl-cyan film!) ---
  const sepGroup = new THREE.Group();
  const sepTex = createSeparatorTexture();
  const sepMat = new THREE.MeshPhysicalMaterial({
    map: sepTex,
    color: 0x8beeff,
    emissive: 0x26b4e6,
    emissiveIntensity: 0.42,
    transparent: true,
    opacity: 0.72,
    roughness: 0.28,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const sepMesh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 4.66, 3.16), sepMat);
  sepMesh.castShadow = false;
  sepGroup.add(sepMesh);

  // Glowing rim edges so the thin 12 um barrier pops razor-sharp against dark blue!
  const sepRimGeo = new THREE.BoxGeometry(0.14, 4.70, 0.08);
  const sepRimMat = new THREE.MeshBasicMaterial({ color: 0x7ef2ff });
  const rimF = new THREE.Mesh(sepRimGeo, sepRimMat);
  rimF.position.z = 1.58;
  const rimB = new THREE.Mesh(sepRimGeo, sepRimMat);
  rimB.position.z = -1.58;
  sepGroup.add(rimF, rimB);

  // Thermal warning ripple ring right on the Separator membrane face facing the dendrite!
  const sepHeatRing = new THREE.Mesh(
    new THREE.RingGeometry(0.16, 0.34, 40),
    new THREE.MeshBasicMaterial({ color: 0xff4b4b, transparent: true, opacity: 0, side: THREE.DoubleSide })
  );
  sepHeatRing.rotation.y = Math.PI / 2;
  sepHeatRing.position.set(-0.075, 0.12, 0.05);
  sepGroup.add(sepHeatRing);

  sepGroup.position.set(0.28, -0.18, 0.0);
  root.add(sepGroup);

  // --- 03 ANODA GRAFIT (Stacked Hexagonal Graphite Parking Shelves + Copper Foil!) ---
  const anodeGroup = new THREE.Group();
  const graphTex = createGraphiteHexTexture();
  const plateMat = new THREE.MeshStandardMaterial({
    map: graphTex,
    color: 0x4b5c72,
    roughness: 0.50,
    metalness: 0.42,
    emissive: 0x102438,
    emissiveIntensity: 0.32,
  });

  // 7 crisp horizontal graphene layers creating visible open parking shelves!
  const shelfY = [];
  for (let i = 0; i < 7; i++) {
    const py = -2.02 + i * 0.61;
    shelfY.push(py);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.13, 2.86), plateMat);
    plate.position.set(0.0, py, 0.0);
    plate.castShadow = true;
    plate.receiveShadow = true;
    anodeGroup.add(plate);

    // Subtle front glowing lip for each shelf slot row
    const lip = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.06, 2.86),
      new THREE.MeshBasicMaterial({ color: 0x5aa8d8, transparent: true, opacity: 0.55 })
    );
    lip.position.set(0.71, py, 0.0);
    anodeGroup.add(lip);
  }

  // Copper current collector backing on far left
  const cuFoil = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 4.55, 3.05),
    new THREE.MeshStandardMaterial({ color: 0xd98450, metalness: 0.88, roughness: 0.24 })
  );
  cuFoil.position.x = -0.78;
  anodeGroup.add(cuFoil);

  // Build 48 discrete Li+ parking slots between the 6 gaps (6 rows × 2 depth × 4 z)
  const slots = [];
  for (let row = 0; row < 6; row++) {
    const sy = (shelfY[row] + shelfY[row + 1]) * 0.5;
    for (let zIdx = 0; zIdx < 4; zIdx++) {
      const sz = -1.02 + zIdx * 0.68;
      for (let xIdx = 0; xIdx < 2; xIdx++) {
        const sx = -0.34 + xIdx * 0.52;
        slots.push(new THREE.Vector3(sx, sy, sz));
      }
    }
  }

  // Illuminated parked ions mesh list (48 slots)
  const slotIonGeo = new THREE.SphereGeometry(0.115, 16, 16);
  const parkedIons = slots.map((pos, idx) => {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffd147,
      emissive: 0xffae24,
      emissiveIntensity: 0.92,
      roughness: 0.18,
      metalness: 0.45,
      transparent: true,
      opacity: 1,
    });
    const m = new THREE.Mesh(slotIonGeo, mat);
    m.position.copy(pos);
    anodeGroup.add(m);
    return { mesh: m, mat, slotPos: pos, idx };
  });

  anodeGroup.position.set(-2.05, -0.18, 0.0);
  root.add(anodeGroup);

  // --- 04 BMS Controller Bar floating atop cell stack ---
  const bmsFaceMat = new THREE.MeshStandardMaterial({ map: createPcbBmsTexture(), roughness: 0.35, metalness: 0.45 });
  const bmsTrimMat = new THREE.MeshStandardMaterial({ color: 0x155746, roughness: 0.42, metalness: 0.50 });
  const bmsBar = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 0.36, 1.0),
    [bmsTrimMat, bmsTrimMat, bmsFaceMat, bmsTrimMat, bmsTrimMat, bmsTrimMat]
  );
  bmsBar.position.set(0.12, 2.52, -0.2);
  const bmsTopIc = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.14, 0.55),
    new THREE.MeshStandardMaterial({ color: 0x1d2530, roughness: 0.3, metalness: 0.6 })
  );
  bmsTopIc.position.set(0.45, 0.18, 0.12);
  bmsBar.add(bmsTopIc);
  const bmsPinGlow = new THREE.Mesh(
    new THREE.BoxGeometry(5.5, 0.05, 0.08),
    new THREE.MeshBasicMaterial({ color: 0x34f5a4 })
  );
  bmsPinGlow.position.set(0, -0.16, 0.49);
  bmsBar.add(bmsPinGlow);
  root.add(bmsBar);

  // --- Animated Free-Flowing Li+ Ions (36 dynamic particles crossing the gap) ---
  const freeIons = [];
  const ionRng = mulberry32(0x456789);
  const freeIonGeo = new THREE.SphereGeometry(0.10, 14, 14);
  for (let i = 0; i < 36; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffd85a,
      emissive: 0xffb326,
      emissiveIntensity: 1.05,
      roughness: 0.16,
      metalness: 0.35,
    });
    const m = new THREE.Mesh(freeIonGeo, mat);
    root.add(m);
    freeIons.push({
      mesh: m,
      mat,
      phase: ionRng(),
      spd: 0.48 + ionRng() * 0.45,
      y: -1.8 + ionRng() * 3.2,
      z: -1.05 + ionRng() * 2.1,
      jSeed: ionRng() * Math.PI * 2,
    });
  }

  // --- HERO FRACTAL SILVER-CHROME LITHIUM DENDRITES (erupting perpendicularly toward Separator!) ---
  const dendriteGroup = new THREE.Group();
  const dendriteMat = new THREE.MeshStandardMaterial({
    color: 0xecf3fc,
    emissive: 0x567aa6,
    emissiveIntensity: 0.25,
    metalness: 0.96,
    roughness: 0.14,
  });
  const dendriteTipMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xff4b4b,
    emissiveIntensity: 1.15,
    metalness: 0.90,
    roughness: 0.12,
  });

  function buildDendriteTree(baseY, baseZ, lengthScale, isHero = false) {
    const g = new THREE.Group();
    g.position.set(0.0, baseY, baseZ);

    // Main razor-sharp trunk pointing along +X toward the Separator membrane!
    const trunkLen = (isHero ? 1.44 : 1.05) * lengthScale;
    const trunkGeo = new THREE.ConeGeometry(isHero ? 0.14 : 0.10, trunkLen, 7);
    trunkGeo.rotateZ(-Math.PI / 2);
    trunkGeo.translate(trunkLen / 2, 0, 0);
    const trunk = new THREE.Mesh(trunkGeo, dendriteMat);
    trunk.castShadow = true;
    g.add(trunk);

    // Secondary jagged crystal branches growing forward-and-outward (fractal silhouette!)
    const brRng = mulberry32(Math.floor((baseY + 5) * 1000 + (baseZ + 5) * 137));
    const nBr = isHero ? 12 : 7;
    for (let i = 0; i < nBr; i++) {
      const f = 0.20 + (i / nBr) * 0.65;
      const bLen = (0.34 + brRng() * 0.44) * lengthScale * (1.0 - f * 0.35);
      const bRad = (isHero ? 0.068 : 0.052) * (1.0 - f * 0.3);
      const bGeo = new THREE.ConeGeometry(bRad, bLen, 6);
      bGeo.rotateZ(-Math.PI / 2);
      bGeo.translate(bLen / 2, 0, 0);
      const b = new THREE.Mesh(bGeo, dendriteMat);
      b.position.set(trunkLen * f, 0, 0);
      const pitch = (brRng() > 0.5 ? 1 : -1) * (0.38 + brRng() * 0.58);
      const yaw = (brRng() - 0.5) * 0.9;
      b.rotation.z = pitch;
      b.rotation.y = yaw;
      g.add(b);
    }

    // Hero razor tip glowing menacingly right before piercing the 12 um separator!
    if (isHero) {
      const tipGlow = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.28, 6), dendriteTipMat);
      tipGlow.rotation.z = -Math.PI / 2;
      tipGlow.position.set(trunkLen - 0.08, 0, 0);
      g.add(tipGlow);
    }

    return g;
  }

  // Anode front face sits at x = -2.05 + 0.71 = -1.34; Separator inner face sits at x = 0.28 - 0.055 = +0.225!
  // Gap width = 1.565 units! Hero dendrite length = 1.44 -> stops precisely 0.125 units (~1 um!) away!
  const dendrites = [
    buildDendriteTree(0.12, 0.05, 1.0, true),   // HERO centerpiece needle
    buildDendriteTree(0.95, -0.58, 0.78, false),
    buildDendriteTree(-0.78, 0.62, 0.84, false),
    buildDendriteTree(-1.35, -0.42, 0.62, false),
    buildDendriteTree(1.40, 0.72, 0.58, false),
  ];
  dendrites.forEach((d) => dendriteGroup.add(d));
  dendriteGroup.position.set(-1.34, -0.18, 0.0);
  root.add(dendriteGroup);

  // Volumetric glowing micro-electric arc ribbons strictly inside the 1 um gap (never crossing separator!)
  const arcLines = [];
  const arcGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.11, 6);
  arcGeo.rotateZ(Math.PI / 2);
  for (let a = 0; a < 5; a++) {
    const mat = new THREE.MeshBasicMaterial({
      color: a % 2 === 0 ? 0xff5a5a : 0x5ff4ff,
      transparent: true,
      opacity: 0,
    });
    const m = new THREE.Mesh(arcGeo, mat);
    root.add(m);
    arcLines.push({ mesh: m, mat, seed: a * 31 });
  }

  // Diegetic Laser Cutaway Scan Plane (Shot 3)
  const laserPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.10, 5.2),
    new THREE.MeshBasicMaterial({ color: 0x38e8ff, transparent: true, opacity: 0, side: THREE.DoubleSide })
  );
  laserPlane.position.set(0, -0.15, 1.72);
  root.add(laserPlane);

  return {
    root,
    cathodeGroup,
    sepGroup,
    sepMat,
    sepHeatRing,
    anodeGroup,
    bmsBar,
    parkedIons,
    freeIons,
    dendriteGroup,
    dendrites,
    arcLines,
    laserPlane,
  };
}

export function createDualCtaPhones() {
  const group = new THREE.Group();

  function buildMiniHero(variant) {
    const g = new THREE.Group();
    const is80 = variant === '80';
    const bodyGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(2.12, 4.46, 0.28), {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 3,
    });
    bodyGeo.center();
    const body = new THREE.Mesh(
      bodyGeo,
      new THREE.MeshStandardMaterial({ color: is80 ? 0x9bb2c9 : 0xc6b089, metalness: 0.85, roughness: 0.24 })
    );
    body.castShadow = true;
    g.add(body);

    const tex = createCtaPhoneTexture(variant);
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.98, 4.28),
      new THREE.MeshStandardMaterial({
        map: tex,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.88,
        roughness: 0.12,
      })
    );
    screen.position.z = 0.142;
    g.add(screen);

    // Subtle protective halo ring behind 80% phone / warm glow ring behind 100%
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(1.48, 0.036, 10, 48),
      new THREE.MeshBasicMaterial({ color: is80 ? 0x38e8ff : 0xffd147, transparent: true, opacity: 0.48 })
    );
    halo.position.z = -0.25;
    g.add(halo);

    // Stand cradle
    const stand = new THREE.Mesh(
      new THREE.BoxGeometry(1.36, 0.20, 0.92),
      new THREE.MeshStandardMaterial({ color: 0x36465c, metalness: 0.6, roughness: 0.4 })
    );
    stand.position.set(0, -2.35, -0.10);
    stand.castShadow = true;
    g.add(stand);

    return { g, halo };
  }

  const left = buildMiniHero('80');
  left.g.position.set(-1.16, -0.58, 0.12);
  left.g.rotation.y = 0.18;
  left.g.scale.setScalar(0.86);

  const right = buildMiniHero('100');
  right.g.position.set(1.16, -0.58, -0.06);
  right.g.rotation.y = -0.18;
  right.g.scale.setScalar(0.86);

  // Unplugged cable gently dangling beside Left Phone (80% auto-limit!)
  const unplugPlug = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.44, 0.16),
    new THREE.MeshStandardMaterial({ color: 0xc2d4e6, metalness: 0.72, roughness: 0.28 })
  );
  unplugPlug.position.set(0, -2.75, 0);
  left.g.add(unplugPlug);

  // Plugged golden cable on Right Phone (100% full gas!)
  const fullPlug = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.44, 0.16),
    new THREE.MeshStandardMaterial({ color: 0xffd147, emissive: 0xcc8814, emissiveIntensity: 0.55, metalness: 0.75, roughness: 0.22 })
  );
  fullPlug.position.set(0, -2.44, 0);
  right.g.add(fullPlug);

  group.add(left.g, right.g);
  return { group, left, right, unplugPlug, fullPlug };
}

export function createAmbientMotes(count = 40) {
  const group = new THREE.Group();
  const rng = mulberry32(0x781234);
  const geo = new THREE.SphereGeometry(0.045, 8, 8);
  const items = [];
  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 3 === 0 ? 0xffd147 : 0x6ce8ff,
      transparent: true,
      opacity: 0.28 + rng() * 0.25,
    });
    const m = new THREE.Mesh(geo, mat);
    const bx = (rng() - 0.5) * 14;
    const by = (rng() - 0.5) * 10;
    const bz = -5 + rng() * 8;
    m.position.set(bx, by, bz);
    group.add(m);
    items.push({ m, bx, by, bz, k: 2 + Math.floor(rng() * 4), spd: 0.35 + rng() * 0.55, ph: rng() * Math.PI * 2 });
  }
  return { group, items };
}
