// Procedural 3D bio-mechanical models for Hari 7 (ZERO gore, translucent geometric skin, 6-stylet proboscis).
import * as THREE from 'three';
import {
  createBodyBandTexture,
  createChitinBump,
  createDermisGelTexture,
  createEpidermisCellTexture,
  createGlowSpriteTexture,
  createSkinTopTexture,
  createStageGridTexture,
  createSteelTexture,
  createWingTexture,
} from './textures.js';

export const SKIN_TOP_Y = 0.0;
export const EPI_BOT_Y = -1.65;
export const DERM_BOT_Y = -4.65;
export const SLAB_W = 14.0;
export const SLAB_D = 7.4;

// Microscopy studio grounding stage (anti empty-void, etched micrometer reticle)
export function createMicroscopyStage() {
  const g = new THREE.Group();
  const stageTex = createStageGridTexture();
  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(18, 19.5, 0.9, 64),
    new THREE.MeshStandardMaterial({
      map: stageTex,
      roughness: 0.48,
      metalness: 0.36,
    })
  );
  plate.position.y = DERM_BOT_Y - 0.55;
  plate.receiveShadow = true;
  g.add(plate);

  // Subtle brushed aluminum bezel ring around specimen stage
  const bezel = new THREE.Mesh(
    new THREE.TorusGeometry(18.0, 0.16, 16, 96),
    new THREE.MeshStandardMaterial({ color: 0x6f93b2, roughness: 0.32, metalness: 0.85 })
  );
  bezel.rotation.x = Math.PI / 2;
  bezel.position.y = DERM_BOT_Y - 0.1;
  g.add(bezel);

  // Distant out-of-focus optical laboratory ring pillars strictly in REAR semicircle (-Z) so zero photobomb!
  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0x263a4f,
    roughness: 0.55,
    metalness: 0.4,
  });
  for (let i = 0; i < 6; i++) {
    const ang = Math.PI + (i / 5) * Math.PI * 0.88 - Math.PI * 0.44 + Math.PI * 0.5;
    // Place cleanly along rear arc z in [-16 .. -26]
    const px = ((i - 2.5) / 2.5) * 14.5;
    const pz = -18.0 - Math.abs(i - 2.5) * 2.2;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 24, 16), pillarMat);
    p.position.set(px, 2.5, pz);
    g.add(p);
  }

  return g;
}

// Translucent 3-layer geometric skin block with deformable top surface + nerve nodes + optical capillary
export function createSkinSlab() {
  const group = new THREE.Group();
  const topTex = createSkinTopTexture();
  const epiTex = createEpidermisCellTexture();
  const dermTex = createDermisGelTexture();
  const glowCyan = createGlowSpriteTexture('rgba(56,232,255,0.95)', 'rgba(56,232,255,0.28)');
  const glowRed = createGlowSpriteTexture('rgba(255,75,75,1.0)', 'rgba(255,75,75,0.34)');
  const glowAmber = createGlowSpriteTexture('rgba(255,180,60,0.95)', 'rgba(255,169,58,0.28)');

  // 1) Deformable top stratum corneum membrane (real elastic dimple under giant steel needle!)
  const topGeo = new THREE.PlaneGeometry(SLAB_W, SLAB_D, 56, 32);
  topGeo.rotateX(-Math.PI / 2);
  const topBasePos = new Float32Array(topGeo.attributes.position.array);
  const topMat = new THREE.MeshPhysicalMaterial({
    map: topTex,
    color: 0xf4ccb2,
    roughness: 0.28,
    metalness: 0.02,
    transmission: 0.0,
    transparent: true,
    opacity: 0.88,
    clearcoat: 0.55,
    clearcoatRoughness: 0.22,
  });
  const topMesh = new THREE.Mesh(topGeo, topMat);
  topMesh.position.y = SKIN_TOP_Y;
  topMesh.receiveShadow = true;
  group.add(topMesh);

  // Subtle geometric frosted top bevel rim
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xf8dcc8,
    roughness: 0.35,
    metalness: 0.1,
    transparent: true,
    opacity: 0.65,
  });
  const rimFront = new THREE.Mesh(new THREE.BoxGeometry(SLAB_W + 0.06, 0.12, 0.08), rimMat);
  rimFront.position.set(0, SKIN_TOP_Y - 0.06, SLAB_D / 2);
  group.add(rimFront);

  // 2) Epidermis geometric translucent band (split left/right framing window when cutaway opens!)
  const epiH = SKIN_TOP_Y - EPI_BOT_Y;
  const epiMat = new THREE.MeshStandardMaterial({
    map: epiTex,
    color: 0xeeb2a4,
    roughness: 0.36,
    metalness: 0.04,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  });
  const epiFront = new THREE.Mesh(new THREE.BoxGeometry(SLAB_W, epiH, 0.14), epiMat);
  epiFront.position.set(0, EPI_BOT_Y + epiH / 2, SLAB_D / 2 - 0.07);
  group.add(epiFront);

  // Subtle recessed back wall cellular texture so cutaway looks rich & multi-layered (never fogging blades!)
  const epiBack = new THREE.Mesh(
    new THREE.PlaneGeometry(SLAB_W, epiH),
    new THREE.MeshStandardMaterial({
      map: epiTex,
      color: 0xc9887f,
      roughness: 0.55,
      metalness: 0.04,
      transparent: true,
      opacity: 0.52,
    })
  );
  epiBack.position.set(0, EPI_BOT_Y + epiH / 2, -0.45);
  group.add(epiBack);

  const epiBody = new THREE.Mesh(
    new THREE.BoxGeometry(SLAB_W - 0.08, epiH - 0.04, SLAB_D * 0.52),
    new THREE.MeshStandardMaterial({
      color: 0xd99286,
      roughness: 0.42,
      metalness: 0.02,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    })
  );
  epiBody.position.set(0, EPI_BOT_Y + epiH / 2, -SLAB_D * 0.24);
  group.add(epiBody);

  // 3) Dermis cool translucent teal collagen gel (pushed behind blades z <= -0.1 so blades & nerves stay crisp!)
  const dermH = EPI_BOT_Y - DERM_BOT_Y;
  const dermBack = new THREE.Mesh(
    new THREE.PlaneGeometry(SLAB_W, dermH),
    new THREE.MeshStandardMaterial({
      map: dermTex,
      color: 0x3b6c8e,
      roughness: 0.50,
      metalness: 0.08,
      transparent: true,
      opacity: 0.65,
    })
  );
  dermBack.position.set(0, DERM_BOT_Y + dermH / 2, -0.48);
  group.add(dermBack);

  const dermBody = new THREE.Mesh(
    new THREE.BoxGeometry(SLAB_W - 0.08, dermH, SLAB_D * 0.52),
    new THREE.MeshStandardMaterial({
      color: 0x2f5a78,
      roughness: 0.45,
      metalness: 0.08,
      transparent: true,
      opacity: 0.20,
      depthWrite: false,
    })
  );
  dermBody.position.set(0, DERM_BOT_Y + dermH / 2, -SLAB_D * 0.24);
  group.add(dermBody);

  // Crisp glowing optical border lines marking cross-section layers
  const makeLayerLine = (y, col) => {
    const ln = new THREE.Mesh(
      new THREE.BoxGeometry(SLAB_W + 0.08, 0.045, 0.08),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85 })
    );
    ln.position.set(0, y, SLAB_D / 2 + 0.02);
    group.add(ln);
    return ln;
  };
  const lineEpi = makeLayerLine(EPI_BOT_Y, 0xffd147);
  const lineDerm = makeLayerLine(DERM_BOT_Y, 0x38e8ff);

  // Diegetic Laser Scan Bar (sweeps vertically across slab front face in Shot 3)
  const laserBar = new THREE.Mesh(
    new THREE.BoxGeometry(SLAB_W + 1.2, 0.14, 0.22),
    new THREE.MeshBasicMaterial({ color: 0x38e8ff, transparent: true, opacity: 0 })
  );
  laserBar.position.set(0, SKIN_TOP_Y, SLAB_D / 2 + 0.18);
  group.add(laserBar);

  // Front frosted glass cover plate (slides gently aside during slice cutaway)
  const glassCover = new THREE.Mesh(
    new THREE.PlaneGeometry(SLAB_W + 0.08, epiH + dermH),
    new THREE.MeshStandardMaterial({
      color: 0xe6bfa9,
      roughness: 0.32,
      metalness: 0.08,
      transparent: true,
      opacity: 0.56,
    })
  );
  glassCover.position.set(0, (SKIN_TOP_Y + DERM_BOT_Y) / 2, SLAB_D / 2 + 0.06);
  group.add(glassCover);

  // 4) Stylized optical micro-capillary light conduit inside Dermis (ZERO gore!)
  const capCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-SLAB_W * 0.52, -3.55, 0.2),
    new THREE.Vector3(-2.5, -3.30, 0.35),
    new THREE.Vector3(0.0, -3.22, 0.45),
    new THREE.Vector3(2.8, -3.38, 0.30),
    new THREE.Vector3(SLAB_W * 0.52, -3.65, 0.15),
  ]);
  const capGeo = new THREE.TubeGeometry(capCurve, 64, 0.42, 20, false);
  const capMat = new THREE.MeshPhysicalMaterial({
    color: 0xff5a6c,
    emissive: 0x991c30,
    emissiveIntensity: 0.55,
    roughness: 0.22,
    metalness: 0.05,
    transparent: true,
    opacity: 0.44,
    clearcoat: 0.9,
  });
  const capMesh = new THREE.Mesh(capGeo, capMat);
  group.add(capMesh);

  // Stylized glowing translucent lumen orbs flowing along capillary
  const capOrbs = [];
  const orbGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.09, 18);
  const orbMat = new THREE.MeshStandardMaterial({
    color: 0xff6b7b,
    emissive: 0xd9384a,
    emissiveIntensity: 0.65,
    roughness: 0.35,
  });
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(orbGeo, orbMat);
    m.rotation.z = Math.PI / 2;
    group.add(m);
    capOrbs.push({ mesh: m, phase: i / 14 });
  }

  // 5) Geometric Cyan Nociceptor Nerve Fibers & Nodes (turn RED when giant needle presses!)
  const makeNerve = (pts, nodeU) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal', 0.5);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x38e8ff,
      emissive: 0x18a8d8,
      emissiveIntensity: 0.95,
      roughness: 0.25,
    });
    const fiber = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.068, 12, false), mat);
    group.add(fiber);

    const nodes = nodeU.map((u) => {
      const p = curve.getPointAt(u);
      const nMat = new THREE.MeshStandardMaterial({
        color: 0x8cf4ff,
        emissive: 0x38e8ff,
        emissiveIntensity: 1.4,
        roughness: 0.2,
      });
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.20, 20, 16), nMat);
      sphere.position.copy(p);
      group.add(sphere);

      const haloMat = new THREE.SpriteMaterial({
        map: glowCyan,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const halo = new THREE.Sprite(haloMat);
      halo.scale.set(1.15, 1.15, 1);
      halo.position.copy(p);
      group.add(halo);

      return { sphere, mat: nMat, halo, haloMat, basePos: p.clone() };
    });
    return { fiber, mat, nodes };
  };

  // Left nerve (under steel needle -> ALARM RED in Shot 1 & Shot 6B!)
  const nerveLeft = makeNerve(
    [
      [-7.0, -2.55, 1.30],
      [-4.2, -2.05, 1.40],
      [-2.1, -1.78, 1.55],
      [-1.18, -2.12, 1.35],
    ],
    [0.34, 0.62, 0.85]
  );

  // Right / center bypass nerves (clean separate organic arc — zero V-kink overlap with nerveLeft!)
  const nerveRight = makeNerve(
    [
      [-0.45, -2.15, 1.28],
      [0.25, -1.72, 1.45],
      [1.15, -1.62, 1.54],
      [2.15, -1.88, 1.48],
      [3.70, -2.16, 1.36],
      [6.80, -2.55, 1.20],
    ],
    [0.20, 0.45, 0.72]
  );

  // Subtle dashed cyan clearance halo around calm nerve node in Shot 5
  const clearanceRing = new THREE.Mesh(
    new THREE.RingGeometry(0.36, 0.44, 40),
    new THREE.MeshBasicMaterial({
      color: 0x38e8ff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    })
  );
  clearanceRing.position.set(0.85, -1.72, 1.72);
  group.add(clearanceRing);

  // 6) Red Pain Shockwave Rings (for giant steel needle impact)
  const painRings = [];
  for (let i = 0; i < 3; i++) {
    const rm = new THREE.Mesh(
      new THREE.RingGeometry(0.35, 0.50, 48),
      new THREE.MeshBasicMaterial({
        color: 0xff4b4b,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    rm.rotation.x = -Math.PI / 2;
    rm.position.set(-2.2, SKIN_TOP_Y + 0.08, 1.2);
    group.add(rm);
    painRings.push(rm);
  }

  // 7) Amber Histamine Itch Rings + Soft Dome Glow (Shot 7 AFTER retraction!)
  const itchGroup = new THREE.Group();
  itchGroup.position.set(0, SKIN_TOP_Y + 0.06, 0.6);
  const itchRings = [];
  for (let i = 0; i < 3; i++) {
    const rm = new THREE.Mesh(
      new THREE.RingGeometry(0.30, 0.44, 56),
      new THREE.MeshBasicMaterial({
        color: i === 1 ? 0xffa93a : 0xff4b4b,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    rm.rotation.x = -Math.PI / 2;
    itchGroup.add(rm);
    itchRings.push(rm);
  }
  const itchDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({
      color: 0xff625e,
      emissive: 0xff3b3b,
      emissiveIntensity: 0.7,
      roughness: 0.35,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  itchDome.scale.set(1.25, 0.36, 1.25);
  itchGroup.add(itchDome);
  group.add(itchGroup);

  // Subtle geometric micro-sparks when maxillae saw through epidermis (no gore!)
  const sparkCount = 16;
  const sparkMat = new THREE.SpriteMaterial({
    map: glowAmber,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sawSparks = [];
  for (let i = 0; i < sparkCount; i++) {
    const s = new THREE.Sprite(sparkMat.clone());
    s.scale.set(0.18, 0.18, 1);
    group.add(s);
    sawSparks.push({ sprite: s, phase: i / sparkCount, dir: i % 2 === 0 ? 1 : -1, spread: 0.3 + ((i * 37) % 10) * 0.08 });
  }

  // Helper to deform the top membrane smoothly with a Gaussian crater!
  function setDimple(cx, cz, depth, radius) {
    const pos = topGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const bx = topBasePos[i * 3];
      const by = topBasePos[i * 3 + 1];
      const bz = topBasePos[i * 3 + 2];
      const d2 = (bx - cx) * (bx - cx) + (bz - cz) * (bz - cz);
      const yOff = depth > 0.001 ? -depth * Math.exp(-d2 / (2 * radius * radius)) : 0;
      pos.setXYZ(i, bx, by + yOff, bz);
    }
    pos.needsUpdate = true;
    topGeo.computeVertexNormals();
  }

  function setNerveAlarm(which, amount, t) {
    const nv = which === 'left' ? nerveLeft : nerveRight;
    const colCalm = new THREE.Color(0x38e8ff);
    const colAlarm = new THREE.Color(0xff4b4b);
    const mixCol = colCalm.clone().lerp(colAlarm, amount);
    nv.mat.color.copy(mixCol);
    nv.mat.emissive.copy(mixCol);
    nv.mat.emissiveIntensity = 0.95 + amount * 1.4;
    nv.nodes.forEach((nd, i) => {
      const pulse = 1.0 + amount * (0.28 + 0.25 * Math.sin(t * 14 + i * 1.5));
      nd.mat.color.copy(mixCol);
      nd.mat.emissive.copy(mixCol);
      nd.mat.emissiveIntensity = 1.3 + amount * 1.6;
      nd.sphere.scale.setScalar(pulse);
      nd.haloMat.map = amount > 0.35 ? glowRed : glowCyan;
      nd.haloMat.opacity = 0.45 + amount * 0.48;
      nd.halo.scale.setScalar(1.05 + amount * 0.95 + 0.1 * Math.sin(t * 5 + i));
    });
  }

  function updateCapillary(t) {
    capOrbs.forEach((o) => {
      const u = (o.phase + t * 0.14) % 1.0;
      const p = capCurve.getPointAt(u);
      const tan = capCurve.getTangentAt(u);
      o.mesh.position.copy(p);
      o.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
    });
  }

  return {
    group,
    topMesh,
    rimFront,
    epiFront,
    glassCover,
    laserBar,
    lineEpi,
    lineDerm,
    nerveLeft,
    nerveRight,
    clearanceRing,
    painRings,
    itchGroup,
    itchRings,
    itchDome,
    sawSparks,
    setDimple,
    setNerveAlarm,
    updateCapillary,
  };
}

// Colossal beveled 23G brushed stainless-steel medical syringe tip
export function createMedicalNeedle() {
  const g = new THREE.Group();
  const steelTex = createSteelTexture();
  const steelMat = new THREE.MeshStandardMaterial({
    map: steelTex,
    color: 0xdbe5f0,
    metalness: 0.92,
    roughness: 0.20,
  });
  const innerMat = new THREE.MeshStandardMaterial({
    color: 0x3b4858,
    metalness: 0.72,
    roughness: 0.42,
    side: THREE.DoubleSide,
  });

  // Main shaft (radius 0.88 — visually massive next to mosquito's ~0.12 bundle!)
  const R_OUT = 0.88;
  const R_IN = 0.56;
  const SHAFT_H = 10.0;

  // Build beveled hollow cannula tip cleanly using vertex clipping on open-ended cylinder
  const outerGeo = new THREE.CylinderGeometry(R_OUT, R_OUT, SHAFT_H, 40, 24, true);
  const pos = outerGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Shift cylinder base near y=0, cut lower rim obliquely along x so right/front edge forms sharp bevel needle tip at y=0!
    const normY = (y + SHAFT_H / 2) / SHAFT_H; // 0 bottom .. 1 top
    const bevelCut = ((x / R_OUT) + 1.0) * 1.45; // 0 on -X (sharp tip), +2.9 on +X (high heel)
    const newY = normY < 0.01 ? bevelCut : Math.max(bevelCut, y + SHAFT_H / 2);
    pos.setXYZ(i, x, newY, z);
  }
  outerGeo.computeVertexNormals();
  const outer = new THREE.Mesh(outerGeo, steelMat);
  outer.castShadow = true;
  g.add(outer);

  // Inner dark lumen bore
  const innerGeo = new THREE.CylinderGeometry(R_IN, R_IN, SHAFT_H, 32, 18, true);
  const ipos = innerGeo.attributes.position;
  for (let i = 0; i < ipos.count; i++) {
    const x = ipos.getX(i);
    const y = ipos.getY(i);
    const z = ipos.getZ(i);
    const normY = (y + SHAFT_H / 2) / SHAFT_H;
    const bevelCut = ((x / R_OUT) + 1.0) * 1.45;
    const newY = normY < 0.01 ? bevelCut : Math.max(bevelCut, y + SHAFT_H / 2);
    ipos.setXYZ(i, x, newY, z);
  }
  innerGeo.computeVertexNormals();
  g.add(new THREE.Mesh(innerGeo, innerMat));

  // Crisp glowing/polished bevel ellipse collar facing camera so bevel cut reads instantly
  const ringPts = [];
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const rx = Math.cos(a) * ((R_OUT + R_IN) * 0.5);
    const rz = Math.sin(a) * ((R_OUT + R_IN) * 0.5);
    const ry = ((rx / R_OUT) + 1.0) * 1.45;
    ringPts.push(new THREE.Vector3(rx, ry, rz));
  }
  const bevelRim = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ringPts, true), 64, 0.165, 10, true),
    new THREE.MeshStandardMaterial({ color: 0xf0f6fc, metalness: 0.96, roughness: 0.12 })
  );
  g.add(bevelRim);

  // Translucent frosted blue medical syringe hub collar up high
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(1.85, 1.35, 2.2, 32),
    new THREE.MeshStandardMaterial({
      color: 0x5ca4d8,
      roughness: 0.25,
      metalness: 0.15,
      transparent: true,
      opacity: 0.72,
    })
  );
  hub.position.y = SHAFT_H + 0.7;
  g.add(hub);

  return g;
}

// Build a single serrated maxilla blade (golden surgical chitin saw with 16 sharp teeth!)
function createSerratedBlade(side = -1, bladeLen = 6.2) {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  const w = 0.13;
  const teeth = 15;
  // Back spine straight down to needle tip (y=0 tip, y=+bladeLen base)
  shape.moveTo(0, bladeLen);
  shape.lineTo(0, 0);
  // Sharp bevel tip upward along toothed edge
  const tipH = 0.35;
  shape.lineTo(w * 0.55, tipH);
  const segH = (bladeLen - tipH - 0.8) / teeth;
  for (let i = 0; i < teeth; i++) {
    const y0 = tipH + i * segH;
    // Saw-tooth profile protruding outward!
    shape.lineTo(w * 1.85, y0 + segH * 0.32);
    shape.lineTo(w * 0.78, y0 + segH * 0.88);
  }
  shape.lineTo(w * 0.95, bladeLen);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelSize: 0.015,
    bevelThickness: 0.015,
    bevelSegments: 2,
  });
  geo.center();
  if (side < 0) geo.scale(-1, 1, 1);
  // Shift so tip sits at y = 0 and shaft extends up to +bladeLen!
  geo.translate(0, bladeLen / 2, 0);

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffd147,
    emissive: 0x5c3c00,
    emissiveIntensity: 0.24,
    metalness: 0.86,
    roughness: 0.22,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  g.add(mesh);
  return g;
}

// Build smooth tapered cyan mandible spreader blade
function createMandibleBlade(side = -1, bladeLen = 6.2) {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  const w = 0.11;
  shape.moveTo(0, bladeLen);
  shape.lineTo(0, 0);
  shape.lineTo(w * 0.9, 0.55);
  shape.lineTo(w * 1.1, bladeLen);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.07,
    bevelEnabled: true,
    bevelSize: 0.015,
    bevelThickness: 0.015,
    bevelSegments: 2,
  });
  geo.center();
  if (side < 0) geo.scale(-1, 1, 1);
  geo.translate(0, bladeLen / 2, 0);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x38e8ff,
    emissive: 0x0c4b62,
    emissiveIntensity: 0.30,
    metalness: 0.82,
    roughness: 0.24,
  });
  g.add(new THREE.Mesh(geo, mat));
  return g;
}

// Full 6-stylet proboscis fascicle + articulated bending labium sheath + stylized lower head
export function createProboscisSystem() {
  const root = new THREE.Group();
  const chitinBump = createChitinBump();
  const bladeLen = 6.2;

  // 6 individually addressable stylet groups (anchored at tip y = 0)
  const styletsGroup = new THREE.Group();
  root.add(styletsGroup);

  const maxillaL = createSerratedBlade(-1, bladeLen);
  const maxillaR = createSerratedBlade(1, bladeLen);
  const mandibleL = createMandibleBlade(-1, bladeLen);
  const mandibleR = createMandibleBlade(1, bladeLen);

  // Hypopharynx: slender warm amber saliva delivery tube
  const hypoGroup = new THREE.Group();
  const hypoTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.055, bladeLen, 16),
    new THREE.MeshStandardMaterial({
      color: 0xffa93a,
      emissive: 0x6b3500,
      emissiveIntensity: 0.35,
      metalness: 0.45,
      roughness: 0.26,
    })
  );
  hypoTube.position.y = bladeLen / 2;
  hypoGroup.add(hypoTube);
  const hypoGlowTip = new THREE.Mesh(
    new THREE.SphereGeometry(0.095, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xffc864, transparent: true, opacity: 0.85 })
  );
  hypoGlowTip.position.y = 0.06;
  hypoGroup.add(hypoGlowTip);

  // Labrum: central ruby-coral beveled suction capillary
  const labrumGroup = new THREE.Group();
  const labrumTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.075, bladeLen, 20, 1, false),
    new THREE.MeshPhysicalMaterial({
      color: 0xff5e6c,
      emissive: 0x5c111e,
      emissiveIntensity: 0.35,
      metalness: 0.32,
      roughness: 0.18,
      clearcoat: 0.9,
    })
  );
  labrumTube.position.y = bladeLen / 2;
  labrumGroup.add(labrumTube);

  const stylets = [
    maxillaL,   // 0
    maxillaR,   // 1
    mandibleL,  // 2
    mandibleR,  // 3
    hypoGroup,  // 4
    labrumGroup // 5
  ];
  // Assembled tight offset coordinates (all nested snugly inside labium!)
  const assembledOffsets = [
    new THREE.Vector3(-0.105, 0, 0.02),
    new THREE.Vector3(0.105, 0, 0.02),
    new THREE.Vector3(-0.075, 0.06, -0.045),
    new THREE.Vector3(0.075, 0.06, -0.045),
    new THREE.Vector3(0.0, 0.04, 0.065),
    new THREE.Vector3(0.0, 0.0, 0.0),
  ];
  stylets.forEach((s, i) => {
    s.position.copy(assembledOffsets[i]);
    styletsGroup.add(s);
  });

  // Animated amber anticoagulant saliva spheres with soft glow halo (larger for mobile legibility!)
  const salivaGlowTex = createGlowSpriteTexture('rgba(255,200,80,0.98)', 'rgba(255,146,20,0.34)');
  const salivaDrops = [];
  const dropMat = new THREE.MeshStandardMaterial({
    color: 0xffc656,
    emissive: 0xff9214,
    emissiveIntensity: 1.45,
    roughness: 0.14,
  });
  for (let i = 0; i < 4; i++) {
    const dg = new THREE.Group();
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.185, 18, 14), dropMat);
    dg.add(d);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: salivaGlowTex,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.scale.set(0.88, 0.88, 1);
    dg.add(halo);
    dg.visible = false;
    styletsGroup.add(dg);
    salivaDrops.push(dg);
  }

  // Articulated grooved outer Labium sheath (28 smooth segments forming silky C-arc!)
  const SHEATH_SEGS = 28;
  const sheathGroup = new THREE.Group();
  root.add(sheathGroup);
  const labiumMat = new THREE.MeshStandardMaterial({
    color: 0x3b5068,
    bumpMap: chitinBump,
    bumpScale: 0.04,
    metalness: 0.56,
    roughness: 0.34,
    side: THREE.DoubleSide,
  });
  const sheathSegments = [];
  for (let i = 0; i < SHEATH_SEGS; i++) {
    const segGeo = new THREE.CylinderGeometry(0.24, 0.23, 0.29, 16, 1, false, Math.PI * 0.25, Math.PI * 1.5);
    const seg = new THREE.Mesh(segGeo, labiumMat);
    seg.rotation.y = Math.PI;
    sheathGroup.add(seg);
    sheathSegments.push(seg);
  }
  // Dual labella tip pads resting on skin surface
  const labellaMat = new THREE.MeshStandardMaterial({ color: 0x5c7c9a, roughness: 0.38, metalness: 0.42 });
  const labellaTip = new THREE.Group();
  const lobeL = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), labellaMat);
  lobeL.scale.set(0.85, 1.35, 1.0);
  lobeL.position.x = -0.13;
  const lobeR = lobeL.clone();
  lobeR.position.x = 0.13;
  labellaTip.add(lobeL, lobeR);
  sheathGroup.add(labellaTip);

  // Stylized lower mosquito head socket + compound eyes + palps (for visual grounding, non-gore)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, bladeLen + 0.35, 0);
  const headCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.72, 24, 20),
    new THREE.MeshStandardMaterial({ color: 0x2f4155, roughness: 0.40, metalness: 0.48 })
  );
  headCore.scale.set(1.05, 0.92, 0.95);
  headGroup.add(headCore);
  const eyeMat = new THREE.MeshPhysicalMaterial({
    color: 0x162436,
    emissive: 0x12324c,
    emissiveIntensity: 0.35,
    roughness: 0.18,
    metalness: 0.72,
    clearcoat: 1.0,
    iridescence: 0.8,
  });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.46, 20, 16), eyeMat);
  eyeL.position.set(-0.56, 0.14, 0.24);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.56;
  headGroup.add(eyeL, eyeR);

  // Short paired maxillary palps flanking base of proboscis
  const palpMat = new THREE.MeshStandardMaterial({ color: 0x455f78, roughness: 0.45, metalness: 0.35 });
  [-1, 1].forEach((side) => {
    const palp = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 1.35, 10), palpMat);
    palp.position.set(side * 0.44, -0.58, 0.34);
    palp.rotation.z = side * 0.22;
    palp.rotation.x = 0.25;
    headGroup.add(palp);
  });
  root.add(headGroup);

  // Grounded slender front tarsi legs resting gently on skin surface (visible in Shot 3)
  const legsGroup = new THREE.Group();
  [-1, 1].forEach((side) => {
    const legCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.65, bladeLen + 0.1, -0.2),
      new THREE.Vector3(side * 2.1, bladeLen * 0.55, -0.45),
      new THREE.Vector3(side * 2.65, 1.2, 0.1),
      new THREE.Vector3(side * 2.25, 0.08, 0.55),
    ]);
    const leg = new THREE.Mesh(new THREE.TubeGeometry(legCurve, 24, 0.068, 8, false), palpMat);
    legsGroup.add(leg);
  });
  root.add(legsGroup);

  // Update articulated sheath shape:
  // - bendAmount [0..1]: bows backward in C-arc along -Z/+X while tip stays anchored at skin surface!
  // - openAmount [0..1]: swings sheath cleanly away to the left for /breakdown reveal!
  // - skinTipY: world/local Y where labella tip stays pinned (prevents buckling into skin!)
  function updateSheath({ bendAmount = 0, openAmount = 0, anchorTipY = 0, topY = bladeLen }) {
    const midY = (anchorTipY + topY) * 0.5;
    const pts = [];
    const steps = 14;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps; // 0 at skin tip .. 1 at head base
      const y = anchorTipY + (topY - anchorTipY) * u;
      // Silky symmetric C-arc bow backward (zero angular kink!)
      const bowSin = Math.pow(Math.sin(u * Math.PI), 0.92);
      const bowBackX = bendAmount * bowSin * -2.25;
      const bowBackZ = bendAmount * bowSin * -0.95;
      // Cutaway swing open for /breakdown or Shot 3->4 peel
      const openX = openAmount * (-2.45 - 0.65 * (1 - u));
      const openZ = openAmount * -0.48;
      pts.push(new THREE.Vector3(bowBackX + openX, y, bowBackZ + openZ));
    }
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
    const tangent = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < SHEATH_SEGS; i++) {
      const u = (i + 0.5) / SHEATH_SEGS;
      const p = curve.getPointAt(u);
      curve.getTangentAt(u, tangent);
      sheathSegments[i].position.copy(p);
      sheathSegments[i].quaternion.setFromUnitVectors(up, tangent);
      const arcScale = 1.0 + bendAmount * 0.42;
      sheathSegments[i].scale.set(1, arcScale, 1);
      sheathSegments[i].rotateY(Math.PI * 0.5);
    }
    labellaTip.position.set(
      openAmount * -3.1,
      anchorTipY + 0.08,
      openAmount * -0.48
    );
    headGroup.position.set(0, Math.max(midY + 1.0, topY + 0.35), 0);
  }

  // Spread the 6 stylets cleanly for /breakdown Shot 2 (ordered vertically/horizontally to match 01-06!)
  function setExplode(amount) {
    // Tight clean vertical+horizontal stagger so all 6 fit inside x=[110..520], y=[410..1180]!
    const targets = [
      new THREE.Vector3(-1.05, 0.72, 0.25),   // 01 Maxilla Kiri
      new THREE.Vector3(0.18, 0.40, 0.35),    // 02 Maxilla Kanan
      new THREE.Vector3(-0.68, -0.05, -0.10), // 03 Mandibula Kiri
      new THREE.Vector3(0.42, -0.45, -0.05),  // 04 Mandibula Kanan
      new THREE.Vector3(-0.28, -0.92, 0.28),  // 05 Hypopharynx (amber)
      new THREE.Vector3(0.20, -1.35, 0.12),   // 06 Labrum (coral)
    ];
    stylets.forEach((s, i) => {
      s.position.lerpVectors(assembledOffsets[i], targets[i], amount);
      s.rotation.set(0, 0, amount * (i % 2 === 0 ? 0.04 : -0.04));
    });
  }

  function resetAssembled() {
    stylets.forEach((s, i) => {
      s.position.copy(assembledOffsets[i]);
      s.rotation.set(0, 0, 0);
    });
  }

  return {
    root,
    styletsGroup,
    stylets,
    sheathGroup,
    headGroup,
    legsGroup,
    salivaDrops,
    assembledOffsets,
    bladeLen,
    updateSheath,
    setExplode,
    resetAssembled,
  };
}

// Stylized iridescent geometric mosquito for Debate CTA (Shot 7 right side: TIM B SUARA BERDENGUNGNYA!)
export function createDebateMosquitoHero() {
  const g = new THREE.Group();
  const bodyTex = createBodyBandTexture();
  const wingTex = createWingTexture();
  const chitinMat = new THREE.MeshStandardMaterial({
    map: bodyTex,
    roughness: 0.38,
    metalness: 0.45,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x3b526b, roughness: 0.42, metalness: 0.50 });

  // Thorax
  const thorax = new THREE.Mesh(new THREE.SphereGeometry(0.46, 20, 16), chitinMat);
  thorax.scale.set(0.88, 1.05, 1.25);
  g.add(thorax);

  // Curved banded abdomen
  const abdPts = [
    new THREE.Vector3(0, -0.05, -0.45),
    new THREE.Vector3(0, -0.25, -1.05),
    new THREE.Vector3(0, -0.55, -1.68),
  ];
  const abdGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(abdPts), 20, 0.24, 14, false);
  const abd = new THREE.Mesh(abdGeo, chitinMat);
  g.add(abd);
  const tailCap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.42, 14), chitinMat);
  tailCap.rotation.x = -Math.PI * 0.65;
  tailCap.position.set(0, -0.66, -1.86);
  g.add(tailCap);

  // Head + compound eyes + antennae + slender proboscis
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 14), darkMat);
  head.position.set(0, 0.14, 0.62);
  g.add(head);
  const prob = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.015, 0.95, 8), darkMat);
  prob.rotation.x = Math.PI * 0.68;
  prob.position.set(0, -0.18, 1.02);
  g.add(prob);

  // Translucent veined flapping wings (pivot near thorax!)
  const wingGeo = new THREE.PlaneGeometry(2.15, 0.72);
  wingGeo.translate(1.08, 0, 0);
  const wingMat = new THREE.MeshBasicMaterial({
    map: wingTex,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const wingL = new THREE.Mesh(wingGeo, wingMat);
  wingL.position.set(-0.22, 0.34, -0.10);
  const wingR = new THREE.Mesh(wingGeo, wingMat);
  wingR.position.set(0.22, 0.34, -0.10);
  g.add(wingL, wingR);

  // Graceful splayed mosquito legs
  [
    [-1, 0.25], [1, 0.25],
    [-1, -0.15], [1, -0.15],
    [-1, -0.55], [1, -0.55],
  ].forEach(([side, zOff], idx) => {
    const lc = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.25, -0.15, zOff),
      new THREE.Vector3(side * (0.95 + idx * 0.06), -0.65, zOff - 0.18),
      new THREE.Vector3(side * (1.25 + idx * 0.08), -1.35, zOff - 0.55 - idx * 0.08),
    ]);
    const leg = new THREE.Mesh(new THREE.TubeGeometry(lc, 16, 0.028, 6, false), darkMat);
    g.add(leg);
  });

  // Expanding golden acoustic sound-wave rings (400-600 Hz wing hum visual!)
  const soundRings = [];
  for (let i = 0; i < 4; i++) {
    const r = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.54, 48),
      new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xffd147 : 0x38e8ff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    r.position.set(0, 0.25, 0);
    g.add(r);
    soundRings.push(r);
  }

  function update(t, waveAlpha = 1.0) {
    // Stylized flapping frequency ~7.5 Hz so wings shimmer clearly without strobe freeze at 30 fps
    const flap = Math.sin(t * 28.0) * 0.58;
    wingL.rotation.set(0.18, Math.PI - 0.35, -0.35 - flap);
    wingR.rotation.set(0.18, 0.35, 0.35 + flap);
    g.position.y += Math.sin(t * 3.8) * 0.12;
    soundRings.forEach((rm, i) => {
      const p = ((t * 1.15 + i * 0.25) % 1.0);
      const s = 0.65 + p * 3.4;
      rm.scale.setScalar(s);
      rm.material.opacity = (1 - p) * 0.62 * waveAlpha;
    });
  }

  return { group: g, update, wingL, wingR, soundRings };
}

// Floating deterministic bokeh motes (adds rich macro optical depth without noise)
export function createAmbientMotes(count = 42) {
  const g = new THREE.Group();
  const tex = createGlowSpriteTexture('rgba(165,232,255,0.85)', 'rgba(110,195,240,0.20)');
  const motes = [];
  for (let i = 0; i < count; i++) {
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      opacity: 0.14 + (i % 5) * 0.06,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    const sz = 0.16 + (i % 7) * 0.08;
    sp.scale.set(sz, sz, 1);
    const bx = (((i * 7919) % 1000) / 1000 - 0.5) * 20;
    const by = (((i * 3571) % 1000) / 1000 - 0.5) * 14 + 1.0;
    const bz = -2.0 - ((i * 2311) % 1000) / 1000 * 10;
    sp.position.set(bx, by, bz);
    g.add(sp);
    motes.push({ sp, bx, by, bz, spFreq: 0.4 + (i % 5) * 0.18, ph: i * 1.7 });
  }
  function update(t) {
    motes.forEach((m) => {
      m.sp.position.set(
        m.bx + Math.sin(t * m.spFreq + m.ph) * 0.35,
        m.by + Math.cos(t * m.spFreq * 0.8 + m.ph) * 0.32,
        m.bz
      );
    });
  }
  return { group: g, update };
}
