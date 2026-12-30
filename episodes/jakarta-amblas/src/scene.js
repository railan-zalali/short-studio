// 3D Architectural Coastal Cutaway for "Jakarta Tenggelam Bukan Karena Laut"
// Implements ALL 10 mandatory Railan Style Effects:
// 1. Procedural noise  2. Softbox keylight  3. Bump mapping  4. Instance scattering
// 5. Roughness variation  6. Water refraction  7. Practical light  8. Volumetric stream
// 9. Depth of field (handled in main.js composer)  10. Bloom + color grade (handled in main.js composer)
import * as THREE from 'three';
import {
  createSeawallConcreteTextures,
  createAsphaltTextures,
  createPlasterTextures,
  createCorrugatedZincTextures,
  createTerracottaTileTextures,
  createSoilStrataTextures,
  createWaterNormalTexture,
  createCausticsTexture,
  createElevationRulerTexture,
  createSoftGlowTexture,
  createSkyscraperWindowTexture,
} from './textures.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildJakartaScene(scene) {
  const rng = mulberry32(20261231);

  // --- Background Sky Dome (bright tropical coastal morning, NO crushed blacks) ---
  const skyGeo = new THREE.SphereGeometry(95, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color('#2c6fa8') },
      uMid: { value: new THREE.Color('#78b7d9') },
      uHor: { value: new THREE.Color('#f7dfba') },
      uBot: { value: new THREE.Color('#233a4f') },
      uSunDir: { value: new THREE.Vector3(-0.62, 0.38, -0.68).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTop, uMid, uHor, uBot, uSunDir;
      varying vec3 vWorldPos;
      void main() {
        vec3 d = normalize(vWorldPos);
        float h = d.y;
        vec3 col = mix(uHor, uMid, smoothstep(-0.02, 0.24, h));
        col = mix(col, uTop, smoothstep(0.20, 0.72, h));
        if (h < 0.0) {
          col = mix(uHor * 0.85, uBot, smoothstep(0.0, -0.35, h));
        }
        float sunAmt = max(dot(d, uSunDir), 0.0);
        col += vec3(1.0, 0.90, 0.70) * pow(sunAmt, 16.0) * 0.32;
        col += vec3(1.0, 0.98, 0.92) * pow(sunAmt, 220.0) * 0.95;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // Soft studio-coastal distance haze (keeps slate-blue shadows luminous!)
  scene.fog = new THREE.Fog('#c8dae3', 28, 86);

  // --- Softbox Keylight Rig (directional warm sun + broad sky fill + cool rim) ---
  const hemi = new THREE.HemisphereLight('#a8d8ff', '#4b5563', 0.95);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight('#fff0d2', 2.45);
  keyLight.position.set(-14, 15, 11);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 48;
  keyLight.shadow.camera.left = -13;
  keyLight.shadow.camera.right = 13;
  keyLight.shadow.camera.top = 12;
  keyLight.shadow.camera.bottom = -12;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.025;
  keyLight.shadow.radius = 3.5; // softbox diffused shadow penumbra
  scene.add(keyLight);

  // Broad cool fill from right-front so soil cutaway & house facades NEVER crush black
  const softFill = new THREE.DirectionalLight('#9fd4ff', 0.92);
  softFill.position.set(12, 5, 12);
  scene.add(softFill);

  // Rim/back light carving silhouettes on rooftops & seawall crest
  const rimLight = new THREE.DirectionalLight('#ffe4ba', 0.85);
  rimLight.position.set(2, 10, -14);
  scene.add(rimLight);

  // Underwater turquoise bounce illuminating seabed & submerged concrete wall
  const seaBounce = new THREE.PointLight('#38e8ff', 10.5, 18, 1.5);
  seaBounce.position.set(-4.5, 0.2, 2.2);
  scene.add(seaBounce);

  // --- Textures ---
  const concreteTex = createSeawallConcreteTextures(101);
  const asphaltTex = createAsphaltTextures(202);
  const plasterCream = createPlasterTextures('#e9ddc4', 301);
  const plasterTeal = createPlasterTextures('#7aa7a5', 302);
  const plasterTerr = createPlasterTextures('#c97a5b', 303);
  const plasterOchre = createPlasterTextures('#d7ae68', 304);
  const plasterBlue = createPlasterTextures('#8aa3be', 305);
  const zincTex = createCorrugatedZincTextures('#7e94a4', 401);
  const zincRustTex = createCorrugatedZincTextures('#8d847c', 402);
  const tileTex = createTerracottaTileTextures(501);
  const topsoilTex = createSoilStrataTextures('topsoil', 601);
  const clayTex = createSoilStrataTextures('clay', 602);
  const aquiferTex = createSoilStrataTextures('aquifer', 603);
  const bedrockTex = createSoilStrataTextures('bedrock', 604);
  const seabedTex = createSoilStrataTextures('seabed', 605);
  const waterNormalTex = createWaterNormalTexture(707);
  const causticsTex = createCausticsTexture(808);
  const rulerTex = createElevationRulerTexture();
  const glowTex = createSoftGlowTexture();
  const skylineTex = createSkyscraperWindowTexture(909);

  // --- Distant Ocean Horizon Plane & Studio Floor Skirt (prevents empty void!) ---
  const worldFloorMat = new THREE.MeshStandardMaterial({
    color: '#2c546e',
    roughness: 0.55,
    metalness: 0.12,
  });
  const worldFloor = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), worldFloorMat);
  worldFloor.rotation.x = -Math.PI / 2;
  worldFloor.position.set(0, -7.12, 0);
  scene.add(worldFloor);

  // Subtle architectural base plinth holding the diorama slice cleanly
  const plinthMat = new THREE.MeshStandardMaterial({
    color: '#2b3948',
    roughness: 0.72,
    metalness: 0.18,
    bumpMap: bedrockTex.bumpMap,
    bumpScale: 0.03,
  });
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(22.2, 0.55, 8.6), plinthMat);
  plinth.position.set(-1.1, -7.38, -0.3);
  plinth.receiveShadow = true;
  scene.add(plinth);

  // --- Constants for Vertical Geometry ---
  const FRONT_Z = 3.60;
  const BACK_Z = -4.20;
  const DEPTH_Z = FRONT_Z - BACK_Z; // 7.80
  const MID_Z = (FRONT_Z + BACK_Z) / 2; // -0.30
  const SEA_BASE_Y = 2.25; // HIGHER than foreground house roofs (~1.85)!

  // =========================================================================
  // 1. JAVA SEA (Water Refraction, Caustics, Seabed & Submerged Pilings)
  // =========================================================================
  const seaGroup = new THREE.Group();
  scene.add(seaGroup);

  // Seabed silty sand block (x: -11.8 .. -1.9, y: -5.40 .. -2.15)
  const seabedGeo = new THREE.BoxGeometry(9.9, 3.25, DEPTH_Z);
  const seabedMat = new THREE.MeshStandardMaterial({
    map: seabedTex.map,
    bumpMap: seabedTex.bumpMap,
    bumpScale: 0.12,
    roughnessMap: seabedTex.roughnessMap,
    roughness: 1.0,
    metalness: 0.02,
  });
  const seabedMesh = new THREE.Mesh(seabedGeo, seabedMat);
  seabedMesh.position.set(-6.85, -3.775, MID_Z);
  seabedMesh.receiveShadow = true;
  seaGroup.add(seabedMesh);

  // Underwater caustics shimmer projected on seabed top (y = -2.13)
  const causticsMat = new THREE.MeshBasicMaterial({
    map: causticsTex,
    color: '#6df0ff',
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const causticsPlane = new THREE.Mesh(new THREE.PlaneGeometry(9.8, DEPTH_Z - 0.1), causticsMat);
  causticsPlane.rotation.x = -Math.PI / 2;
  causticsPlane.position.set(-6.85, -2.12, MID_Z);
  seaGroup.add(causticsPlane);

  // Underwater bedrock continuation beneath sea so diorama reads as one solid slice
  const seaBedrock = new THREE.Mesh(
    new THREE.BoxGeometry(9.9, 1.70, DEPTH_Z),
    new THREE.MeshStandardMaterial({
      map: bedrockTex.map,
      bumpMap: bedrockTex.bumpMap,
      bumpScale: 0.10,
      roughnessMap: bedrockTex.roughnessMap,
      roughness: 1.0,
    })
  );
  seaBedrock.position.set(-6.85, -6.25, MID_Z);
  seaGroup.add(seaBedrock);

  // Seabed rocks/coral pebbles (InstancedMesh scattering!)
  const rockGeo = new THREE.DodecahedronGeometry(0.18, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    color: '#6e7c7c',
    roughness: 0.85,
    bumpMap: bedrockTex.bumpMap,
    bumpScale: 0.04,
  });
  const rockCount = 55;
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < rockCount; i++) {
    dummy.position.set(
      -11.2 + rng() * 9.0,
      -2.12 + rng() * 0.06,
      BACK_Z + 0.4 + rng() * (DEPTH_Z - 0.8)
    );
    dummy.scale.set(0.7 + rng() * 1.6, 0.45 + rng() * 0.75, 0.7 + rng() * 1.5);
    dummy.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
  }
  seaGroup.add(rockInst);

  // Submerged mooring wooden/concrete pilings (clearly visible refracted under water!)
  const pilingMat = new THREE.MeshStandardMaterial({
    color: '#5a5047',
    roughness: 0.88,
    bumpMap: concreteTex.bumpMap,
    bumpScale: 0.05,
  });
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 4.9, 10), pilingMat);
    p.position.set(-3.0 - i * 1.55, 0.30, 1.35 - (i % 2) * 2.1);
    p.castShadow = true;
    p.receiveShadow = true;
    seaGroup.add(p);
  }

  // Water Volume Side Glass (refractive translucent ocean slice!)
  const seaWaterHeightBase = SEA_BASE_Y - (-2.15); // 4.40 m deep
  const waterVolGeo = new THREE.BoxGeometry(9.88, seaWaterHeightBase, DEPTH_Z - 0.04);
  const waterVolMat = new THREE.MeshPhysicalMaterial({
    color: '#199bb8',
    roughness: 0.08,
    metalness: 0.0,
    transmission: 0.58,
    transparent: true,
    opacity: 0.62,
    ior: 1.333,
    thickness: 2.2,
    attenuationColor: new THREE.Color('#0c546e'),
    attenuationDistance: 4.5,
    normalMap: waterNormalTex,
    normalScale: new THREE.Vector2(0.14, 0.14),
    depthWrite: false,
  });
  const waterVolume = new THREE.Mesh(waterVolGeo, waterVolMat);
  waterVolume.position.set(-6.86, -2.15 + seaWaterHeightBase / 2, MID_Z);
  seaGroup.add(waterVolume);

  // Animated Rippling Water Top Surface (wave vertices + physical Fresnel highlights!)
  const waterSurfGeo = new THREE.PlaneGeometry(9.88, DEPTH_Z - 0.04, 48, 36);
  waterSurfGeo.rotateX(-Math.PI / 2);
  const baseWaterVerts = new Float32Array(waterSurfGeo.attributes.position.array);
  const waterSurfMat = new THREE.MeshPhysicalMaterial({
    color: '#1888ab',
    roughness: 0.07,
    metalness: 0.08,
    transmission: 0.42,
    transparent: true,
    opacity: 0.84,
    ior: 1.333,
    normalMap: waterNormalTex,
    normalScale: new THREE.Vector2(0.55, 0.55),
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const waterSurface = new THREE.Mesh(waterSurfGeo, waterSurfMat);
  waterSurface.position.set(-6.86, SEA_BASE_Y, MID_Z);
  waterSurface.receiveShadow = true;
  seaGroup.add(waterSurface);

  // Glowing cyan sea-level elevation line along front cutaway face (toggles bright on "laut" & "+4 mm")
  const seaLineMat = new THREE.MeshBasicMaterial({
    color: '#4cf3ff',
    transparent: true,
    opacity: 0.90,
  });
  const seaElevLine = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.055, 0.06), seaLineMat);
  seaElevLine.position.set(-6.86, SEA_BASE_Y, FRONT_Z + 0.02);
  seaGroup.add(seaElevLine);

  // Dashed cyan projection extending RIGHT across the seawall over the rooftops!
  const dashedLineGroup = new THREE.Group();
  for (let i = 0; i < 16; i++) {
    const seg = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.04, 0.045),
      new THREE.MeshBasicMaterial({ color: '#4cf3ff', transparent: true, opacity: 0.82 })
    );
    seg.position.set(-0.7 + i * 0.64, SEA_BASE_Y, FRONT_Z + 0.02);
    dashedLineGroup.add(seg);
  }
  scene.add(dashedLineGroup);

  // Subtle translucent polar-ice-melt wave band gliding during Shot 2 ("es kutub mencair")
  const iceWaveGroup = new THREE.Group();
  const iceMat = new THREE.MeshPhysicalMaterial({
    color: '#d8f4ff',
    roughness: 0.14,
    metalness: 0.0,
    transmission: 0.55,
    transparent: true,
    opacity: 0.0,
    ior: 1.31,
  });
  const iceBergs = [];
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36 + (i % 3) * 0.14, 0), iceMat.clone());
    b.scale.set(1.25, 0.78, 1.05);
    b.position.set(-6.0 + i * 0.72, SEA_BASE_Y + 0.10, -0.6 + (i % 3) * 1.4);
    iceWaveGroup.add(b);
    iceBergs.push(b);
  }
  scene.add(iceWaveGroup);

  // Coastal white sea-foam ribbon lapping gently against the wet concrete seawall!
  const foamMat = new THREE.MeshBasicMaterial({
    color: '#e8fbff',
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const seaFoam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, DEPTH_Z - 0.1), foamMat);
  seaFoam.position.set(-2.12, SEA_BASE_Y + 0.03, MID_Z);
  seaGroup.add(seaFoam);

  // =========================================================================
  // 2. CONCRETE SEAWALL (Tanggul Beton Jakarta Utara — Wet Roughness Band!)
  // =========================================================================
  const wallGroup = new THREE.Group();
  scene.add(wallGroup);

  const wallMat = new THREE.MeshStandardMaterial({
    map: concreteTex.map,
    bumpMap: concreteTex.bumpMap,
    bumpScale: 0.09,
    roughnessMap: concreteTex.roughnessMap,
    roughness: 1.0,
    metalness: 0.04,
  });
  // Main seawall anchored deep down to bedrock (-5.40 .. +2.62)
  const wallBody = new THREE.Mesh(new THREE.BoxGeometry(0.92, 8.02, DEPTH_Z + 0.06), wallMat);
  wallBody.position.set(-1.54, -1.39, MID_Z);
  wallBody.castShadow = true;
  wallBody.receiveShadow = true;
  wallGroup.add(wallBody);

  // Sloped buttress facing city side (shows dramatic height difference!)
  const buttressShape = new THREE.Shape();
  buttressShape.moveTo(0, 0);
  buttressShape.lineTo(0.85, 0);
  buttressShape.lineTo(0, 2.55);
  buttressShape.closePath();
  const buttressGeo = new THREE.ExtrudeGeometry(buttressShape, { depth: 0.28, bevelEnabled: false });
  for (let z = -3.4; z <= 3.0; z += 1.6) {
    const bt = new THREE.Mesh(buttressGeo, wallMat);
    bt.position.set(-1.09, -0.02, z);
    bt.castShadow = true;
    bt.receiveShadow = true;
    wallGroup.add(bt);
  }

  // Concrete parapet coping cap with yellow-black warning stripe
  const capMat = new THREE.MeshStandardMaterial({
    color: '#c9cdd0',
    bumpMap: concreteTex.bumpMap,
    bumpScale: 0.04,
    roughness: 0.72,
  });
  const wallCap = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.20, DEPTH_Z + 0.14), capMat);
  wallCap.position.set(-1.54, 2.70, MID_Z);
  wallCap.castShadow = true;
  wallCap.receiveShadow = true;
  wallGroup.add(wallCap);

  // Safety railing posts along top of seawall
  const railMat = new THREE.MeshStandardMaterial({ color: '#d8a62a', roughness: 0.36, metalness: 0.55 });
  for (let z = -3.6; z <= 3.4; z += 1.4) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.55, 8), railMat);
    post.position.set(-1.12, 3.04, z);
    post.castShadow = true;
    wallGroup.add(post);
  }
  const topRail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, DEPTH_Z, 8), railMat);
  topRail.rotation.x = Math.PI / 2;
  topRail.position.set(-1.12, 3.25, MID_Z);
  wallGroup.add(topRail);

  // Practical Red Warning Beacon on Seawall Crest (glows via Bloom!)
  const beaconPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.055, 0.85, 8),
    new THREE.MeshStandardMaterial({ color: '#394652', metalness: 0.65, roughness: 0.35 })
  );
  beaconPole.position.set(-1.54, 3.22, 2.65);
  wallGroup.add(beaconPole);
  const beaconBulbMat = new THREE.MeshStandardMaterial({
    color: '#ff4b4b',
    emissive: '#ff2f2f',
    emissiveIntensity: 3.4,
    roughness: 0.2,
  });
  const beaconBulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), beaconBulbMat);
  beaconBulb.position.set(-1.54, 3.70, 2.65);
  wallGroup.add(beaconBulb);
  const beaconLight = new THREE.PointLight('#ff4b4b', 3.5, 5.5, 1.8);
  beaconLight.position.set(-1.54, 3.70, 2.85);
  wallGroup.add(beaconLight);

  // Diegetic Brushed Aluminum Elevation Ruler mounted directly on front of seawall!
  const rulerMat = new THREE.MeshStandardMaterial({
    map: rulerTex,
    roughness: 0.28,
    metalness: 0.42,
  });
  const rulerMesh = new THREE.Mesh(new THREE.BoxGeometry(0.56, 2.85, 0.08), rulerMat);
  rulerMesh.position.set(-1.54, 1.38, FRONT_Z + 0.09);
  wallGroup.add(rulerMesh);
  // Subtle refractive glass cover over ruler (for macro shot water refraction/specular!)
  const rulerGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.60, 2.90, 0.04),
    new THREE.MeshPhysicalMaterial({
      color: '#eafaff',
      roughness: 0.04,
      metalness: 0.0,
      transmission: 0.85,
      transparent: true,
      opacity: 0.36,
      ior: 1.50,
    })
  );
  rulerGlass.position.set(-1.54, 1.38, FRONT_Z + 0.145);
  wallGroup.add(rulerGlass);

  // 3D Diegetic Comparison Bars next to ruler: Cyan (+4mm sea) vs Red (-20cm land)!
  const cyanBarMat = new THREE.MeshStandardMaterial({
    color: '#38e8ff',
    emissive: '#14c9eb',
    emissiveIntensity: 1.8,
    roughness: 0.25,
  });
  const cyanBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.12), cyanBarMat);
  cyanBar.position.set(-2.05, SEA_BASE_Y + 0.04, FRONT_Z + 0.14);
  wallGroup.add(cyanBar);

  const redBarMat = new THREE.MeshStandardMaterial({
    color: '#ff4b4b',
    emissive: '#ff2b2b',
    emissiveIntensity: 1.9,
    roughness: 0.25,
  });
  const redBar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.10, 0.12), redBarMat);
  redBar.position.set(-0.98, 2.25, FRONT_Z + 0.14);
  wallGroup.add(redBar);

  // =========================================================================
  // 3. SUBSURFACE GEOLOGICAL STRATA (Cutaway Compressible Layers!)
  // =========================================================================
  const strataGroup = new THREE.Group();
  scene.add(strataGroup);
  const CITY_W = 10.6;
  const CITY_X = -1.08 + CITY_W / 2; // +4.22 (spans -1.08 .. +9.52)

  // Deep Bedrock (fixed foundation at y: -7.10 .. -5.40)
  const bedrockMesh = new THREE.Mesh(
    new THREE.BoxGeometry(CITY_W, 1.70, DEPTH_Z),
    new THREE.MeshStandardMaterial({
      map: bedrockTex.map,
      bumpMap: bedrockTex.bumpMap,
      bumpScale: 0.14,
      roughnessMap: bedrockTex.roughnessMap,
      roughness: 1.0,
    })
  );
  bedrockMesh.position.set(CITY_X, -6.25, MID_Z);
  strataGroup.add(bedrockMesh);

  // Aquifer Saturated Layer (y initially -5.40 .. -3.30 -> height 2.10; compresses to ~1.40!)
  const AQ_H0 = 2.10;
  const aquiferMat = new THREE.MeshStandardMaterial({
    map: aquiferTex.map,
    bumpMap: aquiferTex.bumpMap,
    bumpScale: 0.11,
    roughnessMap: aquiferTex.roughnessMap,
    roughness: 1.0,
    emissive: new THREE.Color('#0c7c9e'),
    emissiveIntensity: 0.45,
  });
  const aquiferMesh = new THREE.Mesh(new THREE.BoxGeometry(CITY_W, AQ_H0, DEPTH_Z), aquiferMat);
  aquiferMesh.position.set(CITY_X, -5.40 + AQ_H0 / 2, MID_Z);
  strataGroup.add(aquiferMesh);

  // Refractive cyan groundwater pocket window along front cutaway face!
  const aqWindowMat = new THREE.MeshPhysicalMaterial({
    color: '#2be0ff',
    emissive: '#0ea8cc',
    emissiveIntensity: 0.65,
    roughness: 0.08,
    metalness: 0.0,
    transmission: 0.62,
    transparent: true,
    opacity: 0.68,
    ior: 1.333,
    normalMap: waterNormalTex,
    normalScale: new THREE.Vector2(0.20, 0.20),
  });
  const aqWindow = new THREE.Mesh(new THREE.BoxGeometry(CITY_W - 0.5, AQ_H0 * 0.72, 0.10), aqWindowMat);
  aqWindow.position.set(CITY_X, -5.40 + AQ_H0 / 2, FRONT_Z + 0.01);
  strataGroup.add(aqWindow);

  // Soft Alluvial Clay & Silt Layer (y initially -3.30 .. -0.85 -> height 2.45; compresses!)
  const CLAY_H0 = 2.45;
  const clayMat = new THREE.MeshStandardMaterial({
    map: clayTex.map,
    bumpMap: clayTex.bumpMap,
    bumpScale: 0.14,
    roughnessMap: clayTex.roughnessMap,
    roughness: 1.0,
  });
  const clayMesh = new THREE.Mesh(new THREE.BoxGeometry(CITY_W, CLAY_H0, DEPTH_Z), clayMat);
  clayMesh.position.set(CITY_X, -3.30 + CLAY_H0 / 2, MID_Z);
  strataGroup.add(clayMesh);

  // Instanced alluvial silt/gravel pebbles recessed tastefully into cutaway front face!
  const pebbleGeo = new THREE.DodecahedronGeometry(0.068, 0);
  const pebbleMat = new THREE.MeshStandardMaterial({
    color: '#9b7b57',
    roughness: 0.88,
  });
  const pebbleCount = 70;
  const pebbleData = [];
  const pebblesClay = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleCount);
  const pCols = ['#8c6e4d', '#a98a63', '#6e563e', '#bfa074'];
  for (let i = 0; i < pebbleCount; i++) {
    const px = -0.6 + rng() * (CITY_W - 0.9);
    const u = rng(); // normalized height inside clay
    const s = 0.55 + rng() * 0.75;
    pebbleData.push({ x: px, u, s, r: rng() * Math.PI * 2 });
    pebblesClay.setColorAt(i, new THREE.Color(pCols[i % pCols.length]));
  }
  strataGroup.add(pebblesClay);

  // Movable front concrete quay bulkhead wall covering cutaway cleanly in Shot 1-3 & Loop Return
  // Uses paired weathered concrete PBR textures (NO flat grey shutter!)
  const scanCoverMat = new THREE.MeshStandardMaterial({
    map: concreteTex.map,
    bumpMap: concreteTex.bumpMap,
    bumpScale: 0.085,
    roughnessMap: concreteTex.roughnessMap,
    roughness: 1.0,
    color: '#9aa4ad',
    metalness: 0.06,
  });
  const scanCover = new THREE.Mesh(new THREE.BoxGeometry(CITY_W + 0.1, 6.2, 0.14), scanCoverMat);
  scanCover.position.set(CITY_X, -3.10, FRONT_Z + 0.075);
  scanCover.receiveShadow = true;
  strataGroup.add(scanCover);

  // Subtle steel horizontal coping flange separating road curb from concrete bulkhead wall
  const bulkheadTrim = new THREE.Mesh(
    new THREE.BoxGeometry(CITY_W + 0.12, 0.14, 0.22),
    new THREE.MeshStandardMaterial({ color: '#394652', roughness: 0.48, metalness: 0.65 })
  );
  bulkheadTrim.position.set(CITY_X, -0.04, FRONT_Z + 0.09);
  strataGroup.add(bulkheadTrim);

  // Glowing Laser Slice Plane sweeping down (Shot 4 reveal) & sealing back up (Shot 7 recharge)
  const laserMat = new THREE.MeshBasicMaterial({
    color: '#38e8ff',
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const laserSlice = new THREE.Mesh(new THREE.BoxGeometry(CITY_W + 0.6, 0.14, 0.36), laserMat);
  laserSlice.position.set(CITY_X, 0.0, FRONT_Z + 0.17);
  strataGroup.add(laserSlice);

  // =========================================================================
  // 4. DEEP BOREHOLE PUMP PIPE + VOLUMETRIC SUCTION STREAM + BUBBLES
  // Mounted flush on cutaway front face (FRONT_Z + 0.14) so ENTIRE pipe,
  // suction stream, intake screen & rising bubbles read dramatically!
  // =========================================================================
  const pipeX = 2.65;
  const pipeZ = FRONT_Z - 0.45; // Pump shed sits cleanly on top of sidewalk/road curb
  const pipeCutZ = FRONT_Z + 0.15; // Underground cutaway half-pipe visible on front face!
  const pipeGroup = new THREE.Group();
  scene.add(pipeGroup);

  const steelMat = new THREE.MeshStandardMaterial({
    color: '#adb9c4',
    metalness: 0.78,
    roughness: 0.28,
    bumpMap: concreteTex.bumpMap,
    bumpScale: 0.02,
  });
  // Dark recessed channel housing framing the borehole pipe cleanly on cutaway face
  const channelMat = new THREE.MeshStandardMaterial({ color: '#1b2632', roughness: 0.7, metalness: 0.35 });
  const channelBack = new THREE.Mesh(new THREE.BoxGeometry(0.86, 5.25, 0.16), channelMat);
  channelBack.position.set(pipeX, -2.52, FRONT_Z + 0.04);
  pipeGroup.add(channelBack);

  // Left & right steel casing flanges
  [-0.36, 0.36].forEach((ox) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 5.25, 0.24), steelMat);
    rail.position.set(pipeX + ox, -2.52, pipeCutZ);
    pipeGroup.add(rail);
  });
  // Horizontal steel clamp rings
  [-0.4, -1.5, -2.6, -3.7, -4.7].forEach((ry) => {
    const ring = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.11, 0.28), steelMat);
    ring.position.set(pipeX, ry, pipeCutZ + 0.02);
    pipeGroup.add(ring);
  });

  // Glowing cyan perforated aquifer intake screen at bottom of pipe!
  const intakeMat = new THREE.MeshStandardMaterial({
    color: '#4cf3ff',
    emissive: '#18dcff',
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  for (let s = 0; s < 5; s++) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.06, 0.06), intakeMat);
    slot.position.set(pipeX, -4.85 + s * 0.20, pipeCutZ + 0.10);
    pipeGroup.add(slot);
  }

  // Refractive glass inspection cover over front of pipe
  const glassPipeMat = new THREE.MeshPhysicalMaterial({
    color: '#ccf8ff',
    roughness: 0.05,
    metalness: 0.0,
    transmission: 0.72,
    transparent: true,
    opacity: 0.42,
    ior: 1.48,
  });
  const glassPipe = new THREE.Mesh(new THREE.BoxGeometry(0.58, 5.10, 0.05), glassPipeMat);
  glassPipe.position.set(pipeX, -2.52, pipeCutZ + 0.12);
  pipeGroup.add(glassPipe);

  // Volumetric cyan suction / reverse-recharge column pulsing right behind the glass!
  const suctionMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uStrength: { value: 0 },
      uFlowDir: { value: 1.0 }, // +1 = suction UP (Shot 5), -1 = reverse recharge DOWN (Shot 7)
      uColor: { value: new THREE.Color('#38e8ff') },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime, uStrength, uFlowDir;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float flow = fract(vUv.y * 7.0 - uTime * 4.2 * uFlowDir);
        float streak = smoothstep(0.0, 0.25, flow) * smoothstep(0.85, 0.25, flow);
        float edge = max(0.0, sin(clamp(vUv.x, 0.0, 1.0) * 3.14159265));
        float a = (0.35 + 0.65 * streak) * edge * uStrength;
        gl_FragColor = vec4(uColor * (1.35 + streak * 0.9), a);
      }
    `,
  });
  const suctionCol = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 5.05), suctionMat);
  suctionCol.position.set(pipeX, -2.52, pipeCutZ + 0.06);
  pipeGroup.add(suctionCol);

  // Glowing cyan lateral suction flow streaks inside aquifer drawing toward intake!
  const flowArrows = [];
  for (let side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const fMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.065, 0.08),
        new THREE.MeshBasicMaterial({ color: '#6ef6ff', transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending })
      );
      fMesh.position.set(pipeX + side * (1.2 + k * 0.9), -4.15 - (k % 2) * 0.45, FRONT_Z + 0.14);
      pipeGroup.add(fMesh);
      flowArrows.push({ mesh: fMesh, side, phase: k / 3 });
    }
  }

  // Instanced rising groundwater droplets/bubbles sucked into the pipe!
  const bubbleGeo = new THREE.SphereGeometry(0.09, 10, 10);
  const bubbleMat = new THREE.MeshStandardMaterial({
    color: '#c2fbff',
    emissive: '#38e8ff',
    emissiveIntensity: 2.6,
    roughness: 0.08,
    transparent: true,
    opacity: 0.95,
  });
  const bubbleCount = 72;
  const bubbleSeeds = [];
  const bubblesInst = new THREE.InstancedMesh(bubbleGeo, bubbleMat, bubbleCount);
  for (let i = 0; i < bubbleCount; i++) {
    bubbleSeeds.push({
      phase: rng(),
      dx: (rng() - 0.5) * 5.2,
      dy: (rng() - 0.5) * 0.9,
      scale: 0.65 + rng() * 0.95,
    });
  }
  pipeGroup.add(bubblesInst);

  // Volumetric Dust Plume Sprites triggered at Hero Compaction Slam (20.18s)!
  const dustSprites = [];
  for (let i = 0; i < 18; i++) {
    const sm = new THREE.SpriteMaterial({
      map: glowTex,
      color: '#d9c2a2',
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(sm);
    sp.position.set(-0.3 + rng() * 9.0, -0.5 + rng() * 0.6, FRONT_Z + 0.25 + rng() * 0.3);
    const sz = 1.4 + rng() * 1.4;
    sp.scale.set(sz, sz * 0.65, 1);
    dustSprites.push({ sp, sm, baseX: sp.position.x, baseY: sp.position.y, drift: (rng() - 0.5) * 1.4, sz });
    scene.add(sp);
  }

  // =========================================================================
  // 5. SINKING CITY GROUP (Topsoil + Road + Houses + Practical Lamps + Props)
  // =========================================================================
  const cityGroup = new THREE.Group();
  scene.add(cityGroup);

  // Topsoil / urban fill slab (y: -0.85 .. 0.00)
  const topsoilMesh = new THREE.Mesh(
    new THREE.BoxGeometry(CITY_W, 0.85, DEPTH_Z),
    new THREE.MeshStandardMaterial({
      map: topsoilTex.map,
      bumpMap: topsoilTex.bumpMap,
      bumpScale: 0.12,
      roughnessMap: topsoilTex.roughnessMap,
      roughness: 1.0,
    })
  );
  topsoilMesh.position.set(CITY_X, -0.425, MID_Z);
  topsoilMesh.receiveShadow = true;
  cityGroup.add(topsoilMesh);

  // Coastal Asphalt Road running along seawall (x: -1.08 .. +2.10)
  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltTex.map,
    bumpMap: asphaltTex.bumpMap,
    bumpScale: 0.07,
    roughnessMap: asphaltTex.roughnessMap,
    roughness: 1.0,
    metalness: 0.06,
  });
  const roadMesh = new THREE.Mesh(new THREE.BoxGeometry(3.18, 0.08, DEPTH_Z - 0.1), roadMat);
  roadMesh.position.set(0.51, 0.04, MID_Z);
  roadMesh.receiveShadow = true;
  cityGroup.add(roadMesh);

  // Sidewalk curb separating road from kampung houses
  const curbMat = new THREE.MeshStandardMaterial({ color: '#b7b2a6', roughness: 0.82, bumpMap: concreteTex.bumpMap, bumpScale: 0.03 });
  const curbMesh = new THREE.Mesh(new THREE.BoxGeometry(7.35, 0.14, DEPTH_Z - 0.1), curbMat);
  curbMesh.position.set(5.78, 0.07, MID_Z);
  curbMesh.receiveShadow = true;
  cityGroup.add(curbMesh);

  // Pump House Shed right over the borehole pipe (clear visual link surface -> aquifer!)
  const pumpShed = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.92, 1.05),
    new THREE.MeshStandardMaterial({
      map: plasterBlue.map,
      bumpMap: plasterBlue.bumpMap,
      bumpScale: 0.04,
      roughnessMap: plasterBlue.roughnessMap,
      roughness: 1.0,
    })
  );
  pumpShed.position.set(pipeX, 0.56, pipeZ);
  pumpShed.castShadow = true;
  pumpShed.receiveShadow = true;
  cityGroup.add(pumpShed);
  const pumpRoof = new THREE.Mesh(
    new THREE.BoxGeometry(1.36, 0.10, 1.24),
    new THREE.MeshStandardMaterial({ map: zincTex.map, bumpMap: zincTex.bumpMap, bumpScale: 0.06, roughnessMap: zincTex.roughnessMap, roughness: 1.0, metalness: 0.55 })
  );
  pumpRoof.position.set(pipeX, 1.06, pipeZ);
  pumpRoof.rotation.z = -0.09;
  pumpRoof.castShadow = true;
  cityGroup.add(pumpRoof);
  // Pump practical cyan indicator beacon!
  const pumpBeaconMat = new THREE.MeshStandardMaterial({
    color: '#38e8ff',
    emissive: '#0fd8ff',
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const pumpBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), pumpBeaconMat);
  pumpBeacon.position.set(pipeX, 1.22, pipeZ);
  cityGroup.add(pumpBeacon);

  // Foundation piles descending beneath houses (move WITH city during sinking!)
  const pileGeo = new THREE.CylinderGeometry(0.08, 0.08, 2.2, 8);
  const pileMat = new THREE.MeshStandardMaterial({ color: '#6b6f75', roughness: 0.85 });
  const pilePositions = [
    [3.8, 1.6], [5.4, 1.6], [7.2, 1.6], [3.8, -0.8], [5.6, -0.8], [7.4, -0.8], [4.4, -2.9], [6.6, -2.9],
  ];
  pilePositions.forEach(([px, pz]) => {
    const pm = new THREE.Mesh(pileGeo, pileMat);
    pm.position.set(px, -1.10, pz);
    cityGroup.add(pm);
  });

  // Authentic Jakarta Utara Kampung Pesisir Houses (rooftops ~1.85m < SEA_BASE_Y 2.25m!)
  const windowMats = [];
  function buildHouse({ x, z, w, h, d, plaster, roofType = 'tile', tank = false, ac = true, rotY = 0 }) {
    const g = new THREE.Group();
    g.position.set(x, 0.14, z);
    g.rotation.y = rotY;

    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({
        map: plaster.map,
        bumpMap: plaster.bumpMap,
        bumpScale: 0.05,
        roughnessMap: plaster.roughnessMap,
        roughness: 1.0,
      })
    );
    wall.position.y = h / 2;
    wall.castShadow = true;
    wall.receiveShadow = true;
    g.add(wall);

    // Roof (terracotta pitched or corrugated zinc shed!)
    if (roofType === 'tile') {
      const rGeo = new THREE.ConeGeometry(Math.max(w, d) * 0.78, 0.62, 4);
      const rMesh = new THREE.Mesh(
        rGeo,
        new THREE.MeshStandardMaterial({
          map: tileTex.map,
          bumpMap: tileTex.bumpMap,
          bumpScale: 0.08,
          roughnessMap: tileTex.roughnessMap,
          roughness: 1.0,
        })
      );
      rMesh.rotation.y = Math.PI / 4;
      rMesh.scale.set(w / Math.max(w, d) * 1.06, 1.0, d / Math.max(w, d) * 1.06);
      rMesh.position.y = h + 0.31;
      rMesh.castShadow = true;
      g.add(rMesh);
    } else {
      const zTex = roofType === 'zincRust' ? zincRustTex : zincTex;
      const rMesh = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.24, 0.09, d + 0.24),
        new THREE.MeshStandardMaterial({
          map: zTex.map,
          bumpMap: zTex.bumpMap,
          bumpScale: 0.09,
          roughnessMap: zTex.roughnessMap,
          roughness: 1.0,
          metalness: 0.52,
        })
      );
      rMesh.position.y = h + 0.06;
      rMesh.rotation.z = 0.11;
      rMesh.castShadow = true;
      g.add(rMesh);
    }

    // Practical glowing warm interior windows facing front & sea!
    const wMat = new THREE.MeshStandardMaterial({
      color: '#ffe3a8',
      emissive: '#ffaa44',
      emissiveIntensity: 1.35 + rng() * 0.55,
      roughness: 0.15,
    });
    windowMats.push(wMat);
    const frameMat = new THREE.MeshStandardMaterial({ color: '#3b332d', roughness: 0.6 });
    const winW = 0.34, winH = 0.36;
    [-0.32, 0.32].forEach((ox) => {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.08, winH + 0.08, 0.05), frameMat);
      frame.position.set(ox, h * 0.52, d / 2 + 0.01);
      g.add(frame);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), wMat);
      pane.position.set(ox, h * 0.52, d / 2 + 0.04);
      g.add(pane);
    });
    // Sea-facing window
    const sPane = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), wMat);
    sPane.rotation.y = -Math.PI / 2;
    sPane.position.set(-w / 2 - 0.015, h * 0.52, 0.12);
    g.add(sPane);

    // Door
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.72, 0.05),
      new THREE.MeshStandardMaterial({ color: '#5c3c28', roughness: 0.72 })
    );
    door.position.set(-0.02, 0.36, d / 2 + 0.02);
    g.add(door);

    // Optional orange Indonesian water tank ("toren") on flat corner
    if (tank) {
      const tMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 0.38, 12),
        new THREE.MeshStandardMaterial({ color: '#e67822', roughness: 0.42 })
      );
      tMesh.position.set(w * 0.28, h + 0.28, -d * 0.22);
      tMesh.castShadow = true;
      g.add(tMesh);
    }

    // Optional AC unit box
    if (ac) {
      const acBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.18, 0.14),
        new THREE.MeshStandardMaterial({ color: '#d6d4cf', roughness: 0.5 })
      );
      acBox.position.set(-w * 0.28, h * 0.78, d / 2 + 0.07);
      g.add(acBox);
    }

    cityGroup.add(g);
  }

  // Front row low-lying houses (rooftops ~1.72–1.92m -> CLEARLY BELOW sea water 2.25m!)
  buildHouse({ x: 3.95, z: 1.55, w: 1.55, h: 1.18, d: 1.45, plaster: plasterCream, roofType: 'tile', tank: true });
  buildHouse({ x: 5.75, z: 1.50, w: 1.50, h: 1.12, d: 1.40, plaster: plasterTeal, roofType: 'zinc', ac: true });
  buildHouse({ x: 7.55, z: 1.45, w: 1.65, h: 1.24, d: 1.55, plaster: plasterTerr, roofType: 'tile', tank: false });
  // Mid/back row houses (slightly taller authentic ruko mix)
  buildHouse({ x: 3.45, z: -0.95, w: 1.65, h: 1.32, d: 1.55, plaster: plasterOchre, roofType: 'zincRust', tank: true });
  buildHouse({ x: 5.45, z: -1.15, w: 1.85, h: 1.75, d: 1.70, plaster: plasterCream, roofType: 'tile', ac: true });
  buildHouse({ x: 7.65, z: -1.05, w: 1.75, h: 2.35, d: 1.75, plaster: plasterBlue, roofType: 'zinc', tank: true });
  buildHouse({ x: 4.50, z: -3.05, w: 1.85, h: 1.90, d: 1.55, plaster: plasterTerr, roofType: 'tile' });
  buildHouse({ x: 7.05, z: -3.00, w: 2.15, h: 2.65, d: 1.65, plaster: plasterTeal, roofType: 'zincRust' });

  // Practical Coastal Streetlamps along the seawall road (glowing warm sodium!)
  const lampPoleMat = new THREE.MeshStandardMaterial({ color: '#39434d', metalness: 0.72, roughness: 0.35 });
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: '#ffe8b0',
    emissive: '#ffbb55',
    emissiveIntensity: 3.1,
    roughness: 0.2,
  });
  [-2.6, 0.2, 2.75].forEach((lz) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.05, 2.15, 8), lampPoleMat);
    pole.position.set(1.85, 1.15, lz);
    pole.castShadow = true;
    cityGroup.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.045, 0.045), lampPoleMat);
    arm.position.set(1.58, 2.20, lz);
    cityGroup.add(arm);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), lampBulbMat);
    bulb.position.set(1.34, 2.13, lz);
    cityGroup.add(bulb);
    if (lz === 0.2 || lz === 2.75) {
      const pl = new THREE.PointLight('#ffd082', 2.8, 5.5, 1.8);
      pl.position.set(1.34, 2.02, lz);
      cityGroup.add(pl);
    }
  });

  // Instance-scattered tropical street trees (trunk + lush low-poly canopy clusters)
  const treeCoords = [[2.25, 2.85], [2.42, -1.95], [8.85, 2.15], [8.95, -0.35], [6.65, 2.80], [2.95, -3.25]];
  const trunkInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.055, 0.08, 0.72, 7),
    new THREE.MeshStandardMaterial({ color: '#5c4636', roughness: 0.9 }),
    treeCoords.length
  );
  const foliageInst = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.42, 1),
    new THREE.MeshStandardMaterial({ color: '#47844d', roughness: 0.78 }),
    treeCoords.length * 2
  );
  treeCoords.forEach(([tx, tz], i) => {
    dummy.position.set(tx, 0.48, tz);
    dummy.rotation.set(0, rng() * 3, 0);
    dummy.scale.set(1, 0.9 + rng() * 0.4, 1);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 0.98 + rng() * 0.12, tz);
    dummy.scale.set(1.0 + rng() * 0.35, 0.78 + rng() * 0.22, 1.0 + rng() * 0.35);
    dummy.updateMatrix();
    foliageInst.setMatrixAt(i * 2, dummy.matrix);

    dummy.position.set(tx + 0.18, 1.24, tz - 0.10);
    dummy.scale.set(0.65, 0.58, 0.65);
    dummy.updateMatrix();
    foliageInst.setMatrixAt(i * 2 + 1, dummy.matrix);
  });
  trunkInst.castShadow = true;
  foliageInst.castShadow = true;
  cityGroup.add(trunkInst, foliageInst);

  // Stylized Indonesian Scooters / Motorbikes on the wet coastal road!
  const scootColors = ['#d94032', '#2f6ea8', '#f2e8cf', '#39464e', '#e5a428'];
  const scootCoords = [
    [0.15, 2.35, 0.18], [0.92, 1.55, -0.22], [0.42, -0.35, 0.10], [1.15, -1.65, -0.14], [0.35, -2.55, 0.20],
  ];
  const tireMat = new THREE.MeshStandardMaterial({ color: '#222830', roughness: 0.9 });
  const seatMat = new THREE.MeshStandardMaterial({ color: '#2b2928', roughness: 0.78 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#cbd5de', metalness: 0.85, roughness: 0.25 });
  const headMat = new THREE.MeshStandardMaterial({ color: '#fff7d4', emissive: '#ffde8a', emissiveIntensity: 2.2 });
  scootCoords.forEach(([sx, sz, ry], i) => {
    const mg = new THREE.Group();
    mg.position.set(sx, 0.08, sz);
    mg.rotation.y = ry;
    const bodyMat = new THREE.MeshStandardMaterial({ color: scootColors[i % scootColors.length], roughness: 0.32, metalness: 0.42 });
    // Front & rear rubber wheels
    [-0.22, 0.22].forEach((wz) => {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 12), tireMat);
      wh.rotation.z = Math.PI / 2;
      wh.position.set(0, 0.11, wz);
      wh.castShadow = true;
      mg.add(wh);
    });
    // Rear body fairing & step-through floorboard
    const rear = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.19, 0.34), bodyMat);
    rear.position.set(0, 0.25, -0.10);
    rear.castShadow = true;
    mg.add(rear);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.05, 0.26), tireMat);
    floor.position.set(0, 0.16, 0.08);
    mg.add(floor);
    // Curved front apron + handlebar + warm headlight
    const front = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.12), bodyMat);
    front.position.set(0, 0.31, 0.19);
    front.rotation.x = -0.16;
    mg.add(front);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.28, 6), chromeMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.50, 0.15);
    mg.add(bar);
    const hlight = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), headMat);
    hlight.position.set(0, 0.46, 0.23);
    mg.add(hlight);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.28), seatMat);
    seat.position.set(0, 0.36, -0.10);
    mg.add(seat);
    cityGroup.add(mg);
  });

  // Distant North Jakarta High-Rise Skyline (architectural window grid + sunlit morning haze!)
  const towerCount = 24;
  const towerGeo = new THREE.BoxGeometry(1, 1, 1);
  const towerMat = new THREE.MeshStandardMaterial({
    map: skylineTex,
    roughness: 0.36,
    metalness: 0.32,
    emissive: '#3e5e78',
    emissiveIntensity: 0.22,
  });
  const towerInst = new THREE.InstancedMesh(towerGeo, towerMat, towerCount);
  for (let i = 0; i < towerCount; i++) {
    const tx = -4.5 + i * 1.15 + (rng() - 0.5) * 0.45;
    const tz = -17.5 - rng() * 14.0;
    const th = 4.2 + rng() * 9.8; // leaves bright sunlit morning sky visible above skyline!
    const tw = 1.1 + rng() * 1.3;
    const td = 1.1 + rng() * 1.1;
    dummy.position.set(tx, -3.5 + th / 2, tz);
    dummy.rotation.set(0, (rng() - 0.5) * 0.12, 0);
    dummy.scale.set(tw, th, td);
    dummy.updateMatrix();
    towerInst.setMatrixAt(i, dummy.matrix);
  }
  scene.add(towerInst);

  // =========================================================================
  // 6. VOLUMETRIC MORNING SUNBEAMS & SOFT DRIFTING MIST STREAM
  // =========================================================================
  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color('#ffebc2') },
      uOpacity: { value: 0.11 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float xFade = max(0.0, sin(clamp(vUv.x, 0.0, 1.0) * 3.14159265));
        float yFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.25, vUv.y);
        float a = pow(xFade, 1.8) * yFade * uOpacity;
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });
  const beams = [];
  [-4.5, -0.5, 4.2].forEach((bx, i) => {
    const bm = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 19.0), beamMat);
    bm.position.set(bx, 5.2, -3.5 - i * 1.4);
    bm.rotation.z = -0.52;
    bm.rotation.y = 0.18;
    scene.add(bm);
    beams.push(bm);
  });

  // Soft volumetric sea-mist veil sprites gliding past the seawall crest
  const mistSprites = [];
  for (let i = 0; i < 10; i++) {
    const mm = new THREE.SpriteMaterial({
      map: glowTex,
      color: '#eaf7fb',
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mm);
    const sx = -8.5 + i * 1.85;
    const sy = 2.45 + (i % 3) * 0.45;
    const sz = -1.5 + (i % 4) * 1.5;
    sp.position.set(sx, sy, sz);
    sp.scale.set(4.5, 1.4, 1);
    mistSprites.push({ sp, mm, sx, sy, sz });
    scene.add(sp);
  }

  // --- Camera Rig Helpers ---
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();

  // Dynamic deterministic updater driven purely by t (seconds 0..30.000)
  function updateScene(t, {
    waterRise = 0,         // +4mm visual micro rise on ruler (0..1)
    iceWave = 0,           // translucent ice-melt bergs (0..1)
    sliceProgress = 0,     // 0=closed bulkhead wall, 1=fully revealed underground strata
    laserActive = 0,       // bright laser scan line glow (0..1)
    laserColorHex = '#38e8ff',
    suctionStrength = 0,   // glowing cyan volumetric pump stream strength (0..1)
    flowDir = 1,           // +1 = pumping UP out of aquifer, -1 = reverse recharge DOWN into aquifer!
    aquiferDrain = 0,      // 0=full saturated bright cyan, 1=drained dim pore cavities
    compaction = 0,        // 0=normal height, 1=clay & aquifer compacted (-1.45m city sink!)
    dustAge = -1,          // seconds since compaction slam for dust plume
    seaLineHighlight = 0,  // extra glow on cyan sea-level dashed line (0..1)
    barsMode = 0,          // 0=hidden, 1=show +4mm cyan, 2=show both +4mm & -20cm red plunge!
    redBarDrop = 0,        // 0..1 plunging red bar on elevation ruler
    rulerTickPulse = 0,    // bright caliper pulse on +4mm cyan tick (Shot 3b)
    shake = 0,             // micro camera shake amplitude on impact
    mistBoost = 0,         // subtle volumetric mist modulation
  } = {}) {
    // 1. Animated rippling water surface + scrolling normal & caustics textures!
    const wAttr = waterSurfGeo.attributes.position;
    for (let i = 0; i < wAttr.count; i++) {
      const bx = baseWaterVerts[i * 3];
      const bz = baseWaterVerts[i * 3 + 2];
      const wave =
        Math.sin(bx * 1.05 + t * 2.2) * 0.065 +
        Math.sin(bz * 1.35 - t * 1.7 + bx * 0.4) * 0.045 +
        Math.cos((bx - bz) * 1.8 + t * 2.9) * 0.022;
      wAttr.setY(i, wave);
    }
    wAttr.needsUpdate = true;
    waterSurfGeo.computeVertexNormals();
    waterNormalTex.offset.set(t * 0.06, t * 0.035);
    causticsTex.offset.set(-t * 0.045, t * 0.03);

    // Subtle sea-level rise (+4mm visual indicator is intentionally TINY compared to -20cm!)
    const seaY = SEA_BASE_Y + waterRise * 0.085;
    waterSurface.position.y = seaY;
    seaFoam.position.y = seaY + 0.025 + Math.sin(t * 2.8) * 0.02;
    seaFoam.position.x = -2.14 + Math.sin(t * 2.1) * 0.04;
    seaElevLine.position.y = seaY;
    dashedLineGroup.position.y = seaY - SEA_BASE_Y;
    dashedLineGroup.visible = seaLineHighlight > 0.02;
    dashedLineGroup.children.forEach((ch) => {
      ch.material.opacity = 0.85 * seaLineHighlight;
    });
    seaLineMat.opacity = 0.42 + 0.58 * seaLineHighlight;

    // 2. Ice-melt floating visual hint (Shot 2)
    iceWaveGroup.visible = iceWave > 0.01;
    iceBergs.forEach((b, i) => {
      b.material.opacity = iceWave * 0.85;
      b.position.y = seaY + 0.06 + Math.sin(t * 2.4 + i) * 0.07;
      b.rotation.y = t * 0.42 + i;
      const drift = Math.sin(t * 0.6 + i * 1.2) * 0.22;
      b.position.x = -6.0 + i * 0.72 + drift;
    });

    // 3. Subsurface compaction physics: clay & aquifer squeeze downward, city sinks rigidly on top!
    const aqDrop = compaction * 0.60;
    const clayDrop = compaction * 0.85;
    const totalSink = aqDrop + clayDrop; // 1.45 m dramatic vertical subsidence!

    const aqH = AQ_H0 - aqDrop;
    aquiferMesh.scale.y = aqH / AQ_H0;
    aquiferMesh.position.y = -5.40 + aqH / 2;
    const drainDim = Math.max(0.14, 1.0 - aquiferDrain * 0.72);
    aquiferMat.emissiveIntensity = Math.max(0.06, 0.56 * drainDim - compaction * 0.16);

    aqWindow.scale.y = aqH / AQ_H0;
    aqWindow.position.y = -5.40 + aqH / 2;
    aqWindowMat.opacity = Math.max(0.16, 0.76 * drainDim - compaction * 0.25);
    aqWindowMat.emissiveIntensity = (0.72 * drainDim) * (1 - compaction * 0.45) + (flowDir < 0 ? suctionStrength * 0.55 : 0);

    const clayBottomNow = -5.40 + aqH;
    const clayH = CLAY_H0 - clayDrop;
    clayMesh.scale.y = clayH / CLAY_H0;
    clayMesh.position.y = clayBottomNow + clayH / 2;

    // Update instanced clay pebbles to sit subtly inside the clay stratum face!
    for (let i = 0; i < pebbleCount; i++) {
      const p = pebbleData[i];
      dummy.position.set(p.x, clayBottomNow + 0.14 + p.u * (clayH - 0.28), FRONT_Z - 0.015);
      dummy.rotation.set(p.r, p.r * 0.5, compaction * 0.45);
      dummy.scale.set(p.s, p.s * (1 - compaction * 0.28), p.s * 0.45);
      dummy.updateMatrix();
      pebblesClay.setMatrixAt(i, dummy.matrix);
    }
    pebblesClay.instanceMatrix.needsUpdate = true;

    // Entire city (topsoil, road, houses, trees, scooters, streetlamps, foundation piles) drops together!
    cityGroup.position.y = -totalSink;

    // Cutaway borehole pipe revealed right after laser slices down!
    pipeGroup.visible = sliceProgress > 0.18;
    pipeGroup.position.y = -totalSink * 0.30;

    // 4. Cutaway Laser Slice Curtain (smooth vertical reveal!)
    const coverH = Math.max(0.001, 1 - sliceProgress);
    scanCover.visible = sliceProgress < 0.995;
    scanCover.scale.y = coverH;
    scanCover.position.y = -6.20 + 6.20 * (coverH / 2);

    laserSlice.visible = laserActive > 0.01;
    laserMat.color.set(laserColorHex);
    laserMat.opacity = laserActive * 0.92;
    laserSlice.position.y = -0.05 - sliceProgress * 6.05;

    // 5. Borehole Volumetric Stream (Suction UP in Shot 5, Reverse Recharge DOWN in Shot 7!)
    suctionMat.uniforms.uTime.value = t;
    suctionMat.uniforms.uStrength.value = suctionStrength;
    suctionMat.uniforms.uFlowDir.value = flowDir;
    suctionMat.uniforms.uColor.value.set(flowDir < 0 ? '#5ef5d8' : '#38e8ff');
    pumpBeaconMat.color.set(flowDir < 0 ? '#5ef5d8' : '#38e8ff');
    pumpBeaconMat.emissive.set(flowDir < 0 ? '#1de9b6' : '#0fd8ff');
    pumpBeaconMat.emissiveIntensity = 1.6 + suctionStrength * 3.8 + Math.sin(t * 14) * 0.6 * suctionStrength;
    beaconBulbMat.emissiveIntensity = 2.6 + Math.sin(t * 4.5) * 1.1;

    // Lateral cyan aquifer flow streaks (inward on suction, outward on reverse recharge!)
    flowArrows.forEach((fa) => {
      const rawU = (fa.phase + t * 0.85) % 1.0;
      const u = flowDir >= 0 ? rawU : 1.0 - rawU;
      fa.mesh.visible = suctionStrength > 0.04;
      fa.mesh.position.x = pipeX + fa.side * (3.1 - u * 2.55);
      fa.mesh.material.color.set(flowDir < 0 ? '#6ef7d8' : '#6ef6ff');
      fa.mesh.material.opacity = Math.sin(rawU * Math.PI) * suctionStrength * 0.92;
    });

    bubblesInst.visible = suctionStrength > 0.02;
    bubbleMat.emissive.set(flowDir < 0 ? '#28e6be' : '#38e8ff');
    if (suctionStrength > 0.02) {
      for (let i = 0; i < bubbleCount; i++) {
        const bs = bubbleSeeds[i];
        const rawCycle = (bs.phase + t * 1.05) % 1.0;
        const cycle = flowDir >= 0 ? rawCycle : 1.0 - rawCycle;
        let bx, by, bz;
        if (cycle < 0.36) {
          const u = cycle / 0.36;
          bx = pipeX + bs.dx * (1 - u);
          by = -4.45 + bs.dy * (1 - u * 0.65);
          bz = pipeCutZ + 0.13;
        } else {
          const u = (cycle - 0.36) / 0.64;
          bx = pipeX + Math.sin(u * 14 + i) * 0.16;
          by = -4.75 + u * 4.85;
          bz = pipeCutZ + 0.14;
        }
        dummy.position.set(bx, by, bz);
        const s = bs.scale * suctionStrength;
        dummy.scale.set(s, s, s);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        bubblesInst.setMatrixAt(i, dummy.matrix);
      }
      bubblesInst.instanceMatrix.needsUpdate = true;
    }

    // 6. Volumetric Dust Plume on Compaction Slam!
    for (let i = 0; i < dustSprites.length; i++) {
      const ds = dustSprites[i];
      if (dustAge >= 0 && dustAge < 2.2) {
        const u = dustAge / 2.2;
        const fade = Math.sin(Math.min(1, u / 0.18) * Math.PI / 2) * (1 - u) * (1 - u);
        ds.sm.opacity = fade * 0.44;
        ds.sp.position.x = ds.baseX + ds.drift * u * 1.4;
        ds.sp.position.y = ds.baseY - totalSink * 0.5 + u * 0.9;
        const sc = ds.sz * (0.75 + u * 1.15);
        ds.sp.scale.set(sc, sc * 0.68, 1);
      } else {
        ds.sm.opacity = 0;
      }
    }

    // 7. Diegetic Elevation Bars next to ruler (+4mm cyan vs -20cm red!)
    cyanBar.visible = barsMode >= 1;
    cyanBar.position.y = seaY + 0.04;
    cyanBar.scale.set(1.0 + rulerTickPulse * 0.45, 1.0 + waterRise * 0.4 + rulerTickPulse * 0.6, 1.0);
    cyanBarMat.emissiveIntensity = 1.8 + rulerTickPulse * 2.8;

    redBar.visible = barsMode >= 2;
    const redDropLen = Math.max(0.08, redBarDrop * 2.15);
    redBar.scale.set(1.22, redDropLen / 0.10, 1.0);
    redBar.position.y = 2.25 - redDropLen / 2;
    redBarMat.emissiveIntensity = 2.1 + 0.7 * Math.sin(t * 7.5);

    // 8. Soft drifting volumetric sea mist (loop-periodic using sin/cos on 30s!)
    const ang = (t / 30.0) * Math.PI * 2;
    for (let i = 0; i < mistSprites.length; i++) {
      const ms = mistSprites[i];
      ms.sp.position.x = ms.sx + Math.sin(ang + i * 0.8) * 0.65;
      ms.sp.position.y = ms.sy + Math.cos(ang * 2 + i * 0.6) * 0.12;
      ms.mm.opacity = 0.09 + mistBoost * 0.18;
    }

    // Subtle shimmering practical windows
    windowMats.forEach((wm, idx) => {
      wm.emissiveIntensity = 1.25 + 0.25 * Math.sin(t * 1.8 + idx * 1.4);
    });

    // Subtle camera micro-shake applied by caller after camPos set
    return { seaY, totalSink, clayBottomNow, shake };
  }

  return {
    updateScene,
    camPos,
    camLook,
    beamMat,
  };
}
