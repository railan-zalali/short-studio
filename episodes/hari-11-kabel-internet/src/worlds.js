// Complete 3D World Builders for Hari 11: Internet Dunia Lewat Kabel Dasar Samudera
// Every mandatory style effect integrated natively:
//   - procedural noise, bump/normal maps, roughness variation
//   - softbox keylight + warm-cool rim bounce (ZERO crushed black!)
//   - InstancedMesh scattering (marine snow, rocks, bubbles, starfield, photon packets, pipe shards, hub beacons)
//   - GLSL water refraction surface + animated seabed caustics + refractive silica glass fiber
//   - practical lights (repeater LED rings, laser core, satellite beacons, Palapa Ring hubs)
//   - volumetric god-ray shafts & laser core streams
import * as THREE from 'three';
import {
  createSeabedMaps,
  createCableJacketMaps,
  createCopperMaps,
  createSteelArmorMaps,
  createGardenHoseMaps,
  createRockMaps,
  createHairTexture,
  createEarthTextures,
  createIndonesiaMapTexture,
  createCausticsTexture,
  createSolarPanelTexture,
  createGlowSprite,
} from './textures.js';
import {
  createAtmosphereMaterial,
  createWaterSurfaceMaterial,
  createGodRayMaterial,
  createLaserStreamMaterial,
  createElectricArcMaterial,
} from './shaders.js';

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function latLonToVec3(latDeg, lonDeg, r) {
  const phi = ((90 - latDeg) * Math.PI) / 180;
  const theta = ((lonDeg + 180) * Math.PI) / 180;
  return new THREE.Vector3(
    -r * Math.sin(phi) * Math.cos(theta),
    r * Math.cos(phi),
    r * Math.sin(phi) * Math.sin(theta)
  );
}

export async function buildAllWorlds(worldData) {
  const [earthTex, indoTex] = await Promise.all([
    createEarthTextures(worldData),
    createIndonesiaMapTexture(worldData),
  ]);

  const seabedMaps = createSeabedMaps();
  const jacketMaps = createCableJacketMaps();
  const copperMaps = createCopperMaps();
  const steelMaps = createSteelArmorMaps();
  const hoseMaps = createGardenHoseMaps();
  const rockMaps = createRockMaps();
  const hairMaps = createHairTexture();
  const causticsTex = createCausticsTexture();
  const solarTex = createSolarPanelTexture();
  const glowCyan = createGlowSprite('#e8ffff', 'rgba(56,232,255,0)');
  const glowGold = createGlowSprite('#fff4cc', 'rgba(255,196,65,0)');
  const glowRed = createGlowSprite('#ffd6d6', 'rgba(255,75,75,0)');

  // =========================================================================
  // WORLD A — ORBITAL EARTH + GEO SATELLITE + SUBSEA GLOBAL ARCS
  // =========================================================================
  const spaceGroup = new THREE.Group();
  const EARTH_R = 6.0;

  // Softbox orbital sun keylight + cool Earthshine rim + bright fill (no pure black night side!)
  const spKey = new THREE.DirectionalLight(0xfff4e0, 2.85);
  spKey.position.set(12, 8, 12);
  const spRim = new THREE.DirectionalLight(0x4cb8ff, 1.35);
  spRim.position.set(-10, -4, -9);
  const spHemi = new THREE.HemisphereLight(0x6db9ff, 0x163858, 0.92);
  spaceGroup.add(spKey, spRim, spHemi);

  // Earth sphere with real Natural Earth + NOAA ETOPO1 relief bump + roughness + city lights
  const earthPivot = new THREE.Group();
  const earthMesh = new THREE.Mesh(
    new THREE.SphereGeometry(EARTH_R, 64, 48),
    new THREE.MeshStandardMaterial({
      map: earthTex.map,
      bumpMap: earthTex.bumpMap,
      bumpScale: 0.14,
      roughnessMap: earthTex.roughnessMap,
      roughness: 0.88,
      metalness: 0.08,
      emissiveMap: earthTex.emissiveMap,
      emissive: new THREE.Color('#ffcf70'),
      emissiveIntensity: 1.45,
    })
  );
  earthPivot.add(earthMesh);

  // Cloud deck slightly above surface
  const cloudMesh = new THREE.Mesh(
    new THREE.SphereGeometry(EARTH_R + 0.09, 48, 36),
    new THREE.MeshStandardMaterial({
      map: earthTex.cloudsMap,
      transparent: true,
      opacity: 0.56,
      roughness: 0.95,
      depthWrite: false,
    })
  );
  earthPivot.add(cloudMesh);

  // Atmospheric Fresnel Halo
  const atmoMesh = new THREE.Mesh(
    new THREE.SphereGeometry(EARTH_R + 0.42, 48, 36),
    createAtmosphereMaterial()
  );
  earthPivot.add(atmoMesh);

  // Rotate Earth so Indonesia / Southeast Asia & Indian/Pacific oceans face camera!
  // Longitude ~115°E points toward +Z when rotated around Y
  earthPivot.rotation.set(0.20, -2.52, -0.06);
  spaceGroup.add(earthPivot);

  // Glowing trans-oceanic subsea fiber arcs wrapping around Earth
  const arcPairs = [
    [[-6.2, 106.8], [1.3, 103.8]],    // Jakarta - Singapore
    [[1.3, 103.8], [22.3, 114.2]],    // Singapore - Hong Kong
    [[22.3, 114.2], [35.7, 139.7]],   // HK - Tokyo
    [[35.7, 139.7], [34.0, -118.2]],  // Tokyo - LA
    [[1.3, 103.8], [-32.0, 115.8]],   // Singapore - Perth
    [[1.3, 103.8], [19.1, 72.8]],     // Singapore - Mumbai
    [[19.1, 72.8], [25.2, 55.3]],     // Mumbai - Dubai
    [[-6.2, 106.8], [-7.2, 112.7]],   // Jakarta - Surabaya
    [[-7.2, 112.7], [-5.1, 119.4]],   // Surabaya - Makassar
    [[-5.1, 119.4], [-2.5, 140.7]],   // Makassar - Jayapura
    [[-6.2, 106.8], [-33.8, 151.2]],  // Jakarta - Sydney
  ];
  const globeArcs = [];
  const globePacketGeo = new THREE.SphereGeometry(0.085, 8, 8);
  const globePacketMat = new THREE.MeshBasicMaterial({ color: '#e6ffff' });
  const globePacketMesh = new THREE.InstancedMesh(globePacketGeo, globePacketMat, arcPairs.length * 2);
  const globeArcCurves = [];
  arcPairs.forEach(([[la1, lo1], [la2, lo2]], idx) => {
    const a = latLonToVec3(la1, lo1, EARTH_R + 0.045);
    const b = latLonToVec3(la2, lo2, EARTH_R + 0.045);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    mid.normalize().multiplyScalar(EARTH_R + 0.09 + a.distanceTo(b) * 0.055);
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    globeArcCurves.push(curve);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 32, 0.026, 6, false),
      new THREE.MeshBasicMaterial({ color: idx >= 7 ? '#ffd147' : '#38e8ff', transparent: true, opacity: 0.90 })
    );
    earthPivot.add(tube);
    globeArcs.push(tube);
  });
  earthPivot.add(globePacketMesh);

  // Starfield InstancedMesh (420 varied stars with soft blue-warm hues!)
  const starGeo = new THREE.SphereGeometry(0.08, 6, 6);
  const starMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const starInst = new THREE.InstancedMesh(starGeo, starMat, 420);
  const rndS = makeRng(909011);
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  for (let i = 0; i < 420; i++) {
    const u = rndS();
    const v = rndS();
    const th = 2 * Math.PI * u;
    const ph = Math.acos(2 * v - 1);
    const rad = 28 + rndS() * 34;
    dummy.position.set(
      rad * Math.sin(ph) * Math.cos(th),
      rad * Math.cos(ph),
      rad * Math.sin(ph) * Math.sin(th)
    );
    const sc = 0.45 + rndS() * 1.45;
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    starInst.setMatrixAt(i, dummy.matrix);
    const tint = rndS();
    if (tint < 0.35) tmpColor.set('#bfeaff');
    else if (tint < 0.7) tmpColor.set('#ffffff');
    else tmpColor.set('#ffe4a8');
    starInst.setColorAt(i, tmpColor);
  }
  starInst.instanceColor.needsUpdate = true;
  spaceGroup.add(starInst);

  // Detailed Golden-Foil GEO Satellite
  const satGroup = new THREE.Group();
  const foilMat = new THREE.MeshStandardMaterial({ color: '#f2b838', metalness: 0.86, roughness: 0.28, bumpMap: jacketMaps.normalMap, bumpScale: 0.04 });
  const satMetal = new THREE.MeshStandardMaterial({ color: '#cfd9e6', metalness: 0.82, roughness: 0.30 });
  const solarMat = new THREE.MeshStandardMaterial({ map: solarTex, roughness: 0.22, metalness: 0.55, emissive: '#103468', emissiveIntensity: 0.38 });

  const satBody = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.72, 0.86), foilMat);
  const satDish = new THREE.Mesh(new THREE.SphereGeometry(0.56, 20, 12, 0, Math.PI * 2, 0, 1.15), satMetal);
  satDish.rotation.x = Math.PI;
  satDish.position.set(0, -0.52, 0);
  const satFeed = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.07, 0.46, 8), satMetal);
  satFeed.position.set(0, -0.78, 0);
  const satPanelL = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.06, 0.78), solarMat);
  satPanelL.position.set(-1.72, 0, 0);
  const satPanelR = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.06, 0.78), solarMat);
  satPanelR.position.set(1.72, 0, 0);
  const satArm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 5.2, 8), satMetal);
  satArm.rotation.z = Math.PI / 2;
  const satBeacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowRed, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  satBeacon.scale.set(0.65, 0.65, 1);
  satBeacon.position.set(0, -0.96, 0);
  const satTopLed = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowCyan, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  satTopLed.scale.set(0.45, 0.45, 1);
  satTopLed.position.set(0.32, 0.45, 0.32);

  satGroup.add(satBody, satDish, satFeed, satPanelL, satPanelR, satArm, satBeacon, satTopLed);
  spaceGroup.add(satGroup);

  // Dashed Red Radio Wave Rings descending from satellite to Earth
  const satWaves = [];
  for (let i = 0; i < 5; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.42 + i * 0.34, 0.035, 8, 32),
      new THREE.MeshBasicMaterial({ color: '#ff5252', transparent: true, opacity: 0.75 })
    );
    ring.rotation.x = Math.PI / 2;
    spaceGroup.add(ring);
    satWaves.push(ring);
  }

  // Orbit profile comparison beam (GEO 35.786 KM vs straight ocean path for s03a)
  const satBeamLine = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.038, 1.0, 10),
    new THREE.MeshBasicMaterial({ color: '#ff5252', transparent: true, opacity: 0.72 })
  );
  spaceGroup.add(satBeamLine);

  // =========================================================================
  // WORLD B — WATER SURFACE REFRACTION DIVE + ABYSSAL TRUNK + REPEATER
  // =========================================================================
  const oceanGroup = new THREE.Group();

  // Underwater Softbox Key + Warm Practical Bounce + Cool Fill
  const ocKey = new THREE.DirectionalLight(0x8beeff, 2.45);
  ocKey.position.set(3, 18, 6);
  const ocRim = new THREE.DirectionalLight(0xffd082, 0.95);
  ocRim.position.set(-8, 6, -6);
  const ocHemi = new THREE.HemisphereLight(0x4bc8f0, 0x164458, 1.05);
  oceanGroup.add(ocKey, ocRim, ocHemi);

  // Animated GLSL Water Refraction Surface (viewed during Shot 1b dive & shimmering overhead!)
  const waterSurfaceMat = createWaterSurfaceMaterial();
  const waterSurface = new THREE.Mesh(new THREE.PlaneGeometry(58, 58, 72, 72), waterSurfaceMat);
  waterSurface.rotation.x = -Math.PI / 2;
  waterSurface.position.y = 10.2;
  oceanGroup.add(waterSurface);

  // Volumetric God-Rays shafts slicing diagonally down from ocean surface!
  const godRays = [];
  const rayConfigs = [
    [-3.2, 4.6, -2.5, 4.8, 15.0, 0.25, '#5ee8ff', 0.20, 1.1],
    [0.8, 4.8, -1.8, 6.2, 16.0, 0.18, '#88f4ff', 0.22, 2.3],
    [3.8, 4.5, -3.5, 5.0, 15.0, 0.29, '#44d6ff', 0.18, 3.7],
    [-1.4, 4.2, 1.2, 4.2, 14.0, 0.21, '#70ecff', 0.15, 5.1],
  ];
  rayConfigs.forEach(([x, y, z, w, h, rotZ, col, op, seed]) => {
    const mat = createGodRayMaterial(col, op);
    mat.uniforms.uSeed.value = seed;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.z = rotZ;
    oceanGroup.add(mesh);
    godRays.push(mat);
  });

  // Procedural Rippled Seabed Floor (Bump + Roughness Variation + Displaced Terrain!)
  const bedGeo = new THREE.PlaneGeometry(54, 54, 64, 64);
  bedGeo.rotateX(-Math.PI / 2);
  const bedPos = bedGeo.attributes.position.array;
  for (let i = 0; i < bedPos.length; i += 3) {
    const x = bedPos[i];
    const z = bedPos[i + 2];
    const h = Math.sin(x * 0.24) * 0.35 + Math.cos(z * 0.19) * 0.32 + Math.sin((x + z) * 0.55) * 0.12;
    bedPos[i + 1] = h;
  }
  bedGeo.computeVertexNormals();
  const seabedMesh = new THREE.Mesh(
    bedGeo,
    new THREE.MeshStandardMaterial({
      map: seabedMaps.map,
      normalMap: seabedMaps.normalMap,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughnessMap: seabedMaps.roughnessMap,
      roughness: 0.92,
      metalness: 0.04,
    })
  );
  oceanGroup.add(seabedMesh);

  // Projected animated caustic shimmer overlay across seafloor (subtle organic water refraction!)
  const causticMat = new THREE.MeshBasicMaterial({
    map: causticsTex,
    transparent: true,
    opacity: 0.13,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const causticMesh = new THREE.Mesh(bedGeo.clone(), causticMat);
  causticMesh.position.y = 0.06;
  oceanGroup.add(causticMesh);

  // InstancedMesh scattering — 180 basalt seabed rocks & pebbles
  const rockGeo = new THREE.DodecahedronGeometry(0.32, 1);
  const rockMat = new THREE.MeshStandardMaterial({
    map: rockMaps.map,
    normalMap: rockMaps.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: rockMaps.roughnessMap,
    roughness: 0.88,
  });
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, 180);
  const rndO = makeRng(441188);
  for (let i = 0; i < 180; i++) {
    const x = (rndO() - 0.5) * 34;
    const z = (rndO() - 0.5) * 34;
    // Keep hero central trench lane clear for cables
    const pushX = Math.abs(x) < 1.8 ? (x < 0 ? x - 1.8 : x + 1.8) : x;
    const y = Math.sin(pushX * 0.24) * 0.35 + Math.cos(z * 0.19) * 0.32 + 0.04;
    dummy.position.set(pushX, y, z);
    dummy.rotation.set(rndO() * 3, rndO() * 6, rndO() * 3);
    dummy.scale.set(0.5 + rndO() * 1.9, 0.35 + rndO() * 0.9, 0.5 + rndO() * 1.8);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
  }
  oceanGroup.add(rockInst);

  // InstancedMesh scattering — 360 drifting marine snow motes (bokeh depth!)
  const snowGeo = new THREE.SphereGeometry(0.04, 6, 6);
  const snowMat = new THREE.MeshBasicMaterial({ color: '#c8f4ff', transparent: true, opacity: 0.62 });
  const snowInst = new THREE.InstancedMesh(snowGeo, snowMat, 360);
  const snowSeeds = [];
  for (let i = 0; i < 360; i++) {
    snowSeeds.push({
      x: (rndO() - 0.5) * 26,
      y: 0.4 + rndO() * 12.0,
      z: (rndO() - 0.5) * 28,
      s: 0.4 + rndO() * 1.6,
      p: rndO() * 6.28,
      v: 0.2 + rndO() * 0.45,
    });
  }
  oceanGroup.add(snowInst);

  // InstancedMesh scattering — 90 rising bubbles for surface dive!
  const bubbleGeo = new THREE.SphereGeometry(0.09, 10, 8);
  const bubbleMat = new THREE.MeshPhysicalMaterial({
    color: '#d8f8ff',
    roughness: 0.06,
    metalness: 0.05,
    transparent: true,
    opacity: 0.55,
  });
  const bubbleInst = new THREE.InstancedMesh(bubbleGeo, bubbleMat, 90);
  const bubbleSeeds = [];
  for (let i = 0; i < 90; i++) {
    bubbleSeeds.push({
      x: (rndO() - 0.5) * 14,
      y: 0.5 + rndO() * 10.5,
      z: (rndO() - 0.5) * 14,
      s: 0.35 + rndO() * 1.4,
      v: 1.4 + rndO() * 2.2,
      p: rndO() * 6.28,
    });
  }
  oceanGroup.add(bubbleInst);

  // 3 Luminous Subsea Trunk Cables snaking along seafloor
  const trunkCurves = [];
  const trunkJacketMat = new THREE.MeshStandardMaterial({
    map: jacketMaps.map,
    normalMap: jacketMaps.normalMap,
    roughnessMap: jacketMaps.roughnessMap,
    roughness: 0.65,
    metalness: 0.28,
  });
  const trunkOffsets = [-1.15, 0.0, 1.05];
  trunkOffsets.forEach((ox, idx) => {
    const pts = [];
    for (let k = 0; k <= 12; k++) {
      const z = -18 + k * 3.0;
      const x = ox + Math.sin(z * 0.22 + idx * 1.4) * 0.68;
      const y = Math.sin(x * 0.24) * 0.35 + Math.cos(z * 0.19) * 0.32 + 0.16;
      pts.push(new THREE.Vector3(x, y, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    trunkCurves.push(curve);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, idx === 1 ? 0.14 : 0.095, 12, false), trunkJacketMat);
    oceanGroup.add(tube);

    // Subtle luminous cyan fiber guide stripe running along each cable
    const glowStripe = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 64, idx === 1 ? 0.155 : 0.105, 8, false),
      new THREE.MeshBasicMaterial({
        color: idx === 1 ? '#38e8ff' : '#40d0ff',
        transparent: true,
        opacity: idx === 1 ? 0.26 : 0.14,
        blending: THREE.AdditiveBlending,
      })
    );
    oceanGroup.add(glowStripe);
  });

  // Detailed Optical Repeater Pod on the hero center cable! (Practical LEDs + point light)
  const repeaterPos = trunkCurves[1].getPointAt(0.56);
  const repeaterPod = new THREE.Group();
  repeaterPod.position.copy(repeaterPos);
  repeaterPod.position.y += 0.16;
  const podBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 1.95, 20),
    new THREE.MeshStandardMaterial({ color: '#c8d6e4', metalness: 0.78, roughness: 0.28, normalMap: steelMaps.normalMap, normalScale: new THREE.Vector2(0.4, 0.4) })
  );
  podBody.rotation.x = Math.PI / 2;
  const podCollarA = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.04, 10, 24), new THREE.MeshBasicMaterial({ color: '#38e8ff' }));
  podCollarA.position.z = 0.62;
  const podCollarB = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.04, 10, 24), new THREE.MeshBasicMaterial({ color: '#ffd147' }));
  podCollarB.position.z = -0.62;
  const podLight = new THREE.PointLight(0x38e8ff, 4.2, 7.5);
  podLight.position.set(0, 0.6, 0.2);
  const podGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowCyan, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  podGlow.scale.set(1.8, 1.8, 1);
  podGlow.position.set(0, 0.2, 0.62);
  repeaterPod.add(podBody, podCollarA, podCollarB, podLight, podGlow);
  oceanGroup.add(repeaterPod);

  // Racing InstancedMesh Photon Data Packets along trunk cables!
  const pktGeo = new THREE.SphereGeometry(0.11, 8, 8);
  const pktMat = new THREE.MeshBasicMaterial({ color: '#e6ffff' });
  const trunkPktInst = new THREE.InstancedMesh(pktGeo, pktMat, 24);
  oceanGroup.add(trunkPktInst);

  // =========================================================================
  // WORLD C — MACRO ENGINEERING STUDIO (Waveguide Race, Pipe Myth, Hose vs 17mm, 6-Layer Breakdown, Hair vs Fiber)
  // =========================================================================
  const macroGroup = new THREE.Group();

  // Softbox Key + Warm Amber Rim + Cool Teal Bounce (Studio Underwater Clarity!)
  const mKey = new THREE.DirectionalLight(0xf4fbff, 2.75);
  mKey.position.set(6, 9, 8);
  const mWarm = new THREE.DirectionalLight(0xffd27a, 1.45);
  mWarm.position.set(-7, 3, 5);
  const mBack = new THREE.DirectionalLight(0x38e8ff, 1.85);
  mBack.position.set(0, 5, -9);
  const mHemi = new THREE.HemisphereLight(0x88dcff, 0x16384e, 1.15);
  macroGroup.add(mKey, mWarm, mBack, mHemi);

  // Macro background abyssal seabed lowered well below hero props (zero clipping!)
  const mFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 42, 24, 24),
    new THREE.MeshStandardMaterial({
      map: seabedMaps.map,
      normalMap: seabedMaps.normalMap,
      roughnessMap: seabedMaps.roughnessMap,
      roughness: 0.94,
    })
  );
  mFloor.rotation.x = -Math.PI / 2;
  mFloor.position.y = -4.6;
  macroGroup.add(mFloor);

  const mCaustic = new THREE.Mesh(new THREE.PlaneGeometry(42, 42), causticMat.clone());
  mCaustic.material.opacity = 0.11;
  mCaustic.rotation.x = -Math.PI / 2;
  mCaustic.position.y = -4.55;
  macroGroup.add(mCaustic);

  const mRayMat = createGodRayMaterial('#5ce8ff', 0.15);
  const mRay = new THREE.Mesh(new THREE.PlaneGeometry(14, 18), mRayMat);
  mRay.position.set(-1.5, 2.2, -6.2);
  mRay.rotation.z = 0.22;
  macroGroup.add(mRay);

  // Floating macro marine dust motes (bokeh depth!)
  const mDustInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 6, 6), snowMat, 120);
  const mDustSeeds = [];
  for (let i = 0; i < 120; i++) {
    mDustSeeds.push({
      x: (rndO() - 0.5) * 14,
      y: -1.8 + rndO() * 8.0,
      z: (rndO() - 0.5) * 12,
      s: 0.4 + rndO() * 1.4,
      p: rndO() * 6.28,
    });
  }
  macroGroup.add(mDustInst);

  // --- C1: Fiber Waveguide Race Assembly (s03b) ---
  const raceGroup = new THREE.Group();
  const wgCladding = new THREE.Mesh(
    new THREE.CylinderGeometry(0.72, 0.72, 12.0, 32, 1, true),
    new THREE.MeshPhysicalMaterial({
      color: '#50c8ff',
      roughness: 0.08,
      metalness: 0.12,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  wgCladding.rotation.z = Math.PI / 2;
  // Bright unmistakable optical glass rim rings
  [-3.8, -1.9, 0, 1.9, 3.8].forEach((rx) => {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.72, 0.025, 8, 32),
      new THREE.MeshBasicMaterial({ color: '#78e8ff', transparent: true, opacity: 0.42 })
    );
    ring.rotation.y = Math.PI / 2;
    ring.position.x = rx;
    raceGroup.add(ring);
  });
  const laserStreamMat = createLaserStreamMaterial('#38f2ff', 2.8, 4.5);
  const wgCore = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 12.0, 20, 1, true), laserStreamMat);
  wgCore.rotation.z = Math.PI / 2;
  const wgInnerFilament = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.065, 12.0, 12),
    new THREE.MeshBasicMaterial({ color: '#d8ffff' })
  );
  wgInnerFilament.rotation.z = Math.PI / 2;

  // Zig-zag total internal reflection laser beam inside glass!
  const zigPts = [];
  for (let i = 0; i <= 10; i++) {
    const x = -5.6 + i * 1.12;
    const y = (i % 2 === 0 ? -0.44 : 0.44);
    zigPts.push(new THREE.Vector3(x, y, 0));
  }
  const zigCurve = new THREE.CatmullRomCurve3(zigPts, false, 'catmullrom', 0.04);
  const zigBeam = new THREE.Mesh(
    new THREE.TubeGeometry(zigCurve, 80, 0.055, 8, false),
    new THREE.MeshBasicMaterial({ color: '#8af8ff', transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  const racePhoton = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowCyan, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  racePhoton.scale.set(2.1, 2.1, 1);
  const raceLight = new THREE.PointLight(0x38e8ff, 6.0, 9.0);
  raceGroup.add(wgCladding, wgCore, wgInnerFilament, zigBeam, racePhoton, raceLight);
  macroGroup.add(raceGroup);

  // --- C2: Giant Ghost Pipe Myth + Shatter Shards (s04) ---
  const pipeMythGroup = new THREE.Group();
  const giantPipe = new THREE.Mesh(
    new THREE.CylinderGeometry(1.55, 1.55, 4.4, 36, 1, true),
    new THREE.MeshStandardMaterial({
      color: '#ff5d4e',
      transparent: true,
      opacity: 0.30,
      roughness: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  giantPipe.rotation.z = Math.PI / 2;
  const giantPipeWire = new THREE.Mesh(
    new THREE.CylinderGeometry(1.56, 1.56, 4.44, 18, 4, true),
    new THREE.MeshBasicMaterial({ color: '#ff8e7e', wireframe: true, transparent: true, opacity: 0.44 })
  );
  giantPipeWire.rotation.z = Math.PI / 2;
  // Glowing beveled end rings so round hollow pipe silhouette is unmistakable!
  const pipeRingMat = new THREE.MeshBasicMaterial({ color: '#ff7060', transparent: true, opacity: 0.85 });
  const pipeRingL = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.06, 10, 36), pipeRingMat);
  pipeRingL.rotation.y = Math.PI / 2;
  pipeRingL.position.x = -2.20;
  const pipeRingR = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.06, 10, 36), pipeRingMat);
  pipeRingR.rotation.y = Math.PI / 2;
  pipeRingR.position.x = 2.20;
  const realSmallCable = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 8.2, 24),
    new THREE.MeshStandardMaterial({
      map: jacketMaps.map,
      normalMap: jacketMaps.normalMap,
      roughnessMap: jacketMaps.roughnessMap,
      roughness: 0.58,
      metalness: 0.25,
    })
  );
  realSmallCable.rotation.z = Math.PI / 2;
  // Dissolve shards
  const shardGeo = new THREE.BoxGeometry(0.18, 0.12, 0.08);
  const shardMat = new THREE.MeshBasicMaterial({ color: '#ff7060', transparent: true, opacity: 0.85 });
  const shardInst = new THREE.InstancedMesh(shardGeo, shardMat, 96);
  const shardSeeds = [];
  for (let i = 0; i < 96; i++) {
    const a = rndO() * Math.PI * 2;
    const x = (rndO() - 0.5) * 4.4;
    shardSeeds.push({ x, a, r0: 1.55, vr: 1.8 + rndO() * 3.4, vy: (rndO() - 0.3) * 2.2, spin: rndO() * 6 });
  }
  pipeMythGroup.add(giantPipe, giantPipeWire, pipeRingL, pipeRingR, realSmallCable, shardInst);
  macroGroup.add(pipeMythGroup);

  // --- C3: Garden Hose vs 17mm Subsea Cable + Precision Digital Caliper (s05a) ---
  const caliperGroup = new THREE.Group();
  const hoseMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, 7.6, 32),
    new THREE.MeshStandardMaterial({
      map: hoseMaps.map,
      normalMap: hoseMaps.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: hoseMaps.roughnessMap,
      roughness: 0.52,
    })
  );
  hoseMesh.rotation.z = Math.PI / 2;
  hoseMesh.position.set(0, 1.38, -0.15); // pushed UP so upper caliper jaw NEVER clips hose!

  const real17Cable = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, 7.6, 32),
    new THREE.MeshStandardMaterial({
      map: jacketMaps.map,
      normalMap: jacketMaps.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: jacketMaps.roughnessMap,
      roughness: 0.48,
      metalness: 0.32,
    })
  );
  real17Cable.rotation.z = Math.PI / 2;
  real17Cable.position.set(0, -0.58, 0.15);

  // Brass fitting on hose end for unmistakable visual identity!
  const hoseCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 0.52, 24),
    new THREE.MeshStandardMaterial({ color: '#e6b84c', metalness: 0.88, roughness: 0.28 })
  );
  hoseCap.rotation.z = Math.PI / 2;
  hoseCap.position.set(2.35, 1.38, -0.15);

  // Precision Brushed Stainless Digital Caliper + LIVE dynamic LCD readout!
  const calMetal = new THREE.MeshStandardMaterial({ color: '#d0dce8', metalness: 0.88, roughness: 0.22, normalMap: steelMaps.normalMap, normalScale: new THREE.Vector2(0.18, 0.18) });
  const calJawFixed = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.92, 0.18), calMetal);
  calJawFixed.position.set(-0.08, -1.50, 0.15);
  const calJawMove = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.92, 0.18), calMetal);
  calJawMove.position.set(-0.08, 0.34, 0.15);
  const calSpine = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.10, 0.10), calMetal);
  calSpine.position.set(-0.08, -0.58, 0.68);
  const calHead = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.62, 0.18), new THREE.MeshStandardMaterial({ color: '#142230', roughness: 0.30, metalness: 0.55 }));
  calHead.position.set(0.32, -0.58, 0.84);
  const lcdCanvas = document.createElement('canvas');
  lcdCanvas.width = 256;
  lcdCanvas.height = 128;
  const lcdCtx = lcdCanvas.getContext('2d');
  const lcdTex = new THREE.CanvasTexture(lcdCanvas);
  lcdTex.colorSpace = THREE.SRGBColorSpace;
  const drawCaliperLcd = (mmStr) => {
    lcdCtx.fillStyle = '#071f2e';
    lcdCtx.fillRect(0, 0, 256, 128);
    lcdCtx.strokeStyle = '#38e8ff';
    lcdCtx.lineWidth = 6;
    lcdCtx.strokeRect(6, 6, 244, 116);
    lcdCtx.fillStyle = '#ffd147';
    lcdCtx.font = '800 64px monospace';
    lcdCtx.textAlign = 'center';
    lcdCtx.textBaseline = 'middle';
    lcdCtx.fillText(mmStr, 128, 66);
    lcdTex.needsUpdate = true;
  };
  drawCaliperLcd('32.0');
  const calScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.90, 0.44), new THREE.MeshBasicMaterial({ map: lcdTex }));
  calScreen.position.set(0.32, -0.58, 0.94);
  const calGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.06, 0.24),
    new THREE.MeshBasicMaterial({ color: '#ffd147' })
  );
  calGlow.position.set(-0.08, -0.10, 0.15);
  const calJawGroup = new THREE.Group();
  calJawGroup.add(calJawMove, calGlow);
  caliperGroup.add(hoseMesh, hoseCap, real17Cable, calJawFixed, calJawGroup, calSpine, calHead, calScreen);
  macroGroup.add(caliperGroup);

  // --- C4: 6-Layer /breakdown Exploded Subsea Cable (s05b Hero Impact!) ---
  const breakdownGroup = new THREE.Group();
  breakdownGroup.position.set(1.22, 0.28, 0.0); // cleanly right of left-side pills R<=84%!
  breakdownGroup.scale.setScalar(0.76);
  breakdownGroup.rotation.set(0.14, -0.42, -0.04);

  // Layer 01: PE Outer Jacket
  const lyJacket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 0.95, 1.35, 36, 1, false),
    new THREE.MeshStandardMaterial({
      map: jacketMaps.map,
      normalMap: jacketMaps.normalMap,
      roughnessMap: jacketMaps.roughnessMap,
      roughness: 0.56,
      metalness: 0.25,
    })
  );
  // Layer 02: 20 Helical Galvanized Steel Armor Wires!
  const lyArmor = new THREE.Group();
  const armorWireMat = new THREE.MeshStandardMaterial({
    map: steelMaps.map,
    normalMap: steelMaps.normalMap,
    roughnessMap: steelMaps.roughnessMap,
    metalness: 0.88,
    roughness: 0.30,
  });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const pts = [];
    for (let k = 0; k <= 8; k++) {
      const u = k / 8;
      const ang = a + u * 0.65;
      pts.push(new THREE.Vector3(Math.cos(ang) * 0.78, -0.75 + u * 1.50, Math.sin(ang) * 0.78));
    }
    const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.075, 8, false), armorWireMat);
    lyArmor.add(wire);
  }
  // Layer 03: Brushed Copper High-Voltage Conductor Tube (10.000 V DC) + Electric Arc Shader!
  const lyCopper = new THREE.Group();
  const copperTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.62, 1.35, 32),
    new THREE.MeshStandardMaterial({
      map: copperMaps.map,
      normalMap: copperMaps.normalMap,
      roughnessMap: copperMaps.roughnessMap,
      metalness: 0.90,
      roughness: 0.26,
      emissive: '#ff8a24',
      emissiveIntensity: 0.16,
    })
  );
  const copperArcMat = createElectricArcMaterial();
  const copperArc = new THREE.Mesh(new THREE.CylinderGeometry(0.655, 0.655, 1.32, 32, 1, true), copperArcMat);
  const copperLight = new THREE.PointLight(0xffa030, 0.0, 5.5);
  lyCopper.add(copperTube, copperArc, copperLight);

  // Layer 04: Water-Blocking Aluminium Barrier Sheath
  const lyBarrier = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, 1.30, 28),
    new THREE.MeshStandardMaterial({ color: '#9ec8e0', metalness: 0.84, roughness: 0.28, bumpMap: steelMaps.normalMap, bumpScale: 0.02 })
  );
  // Layer 05: Precision Buffer Tube
  const lyBuffer = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 1.35, 24),
    new THREE.MeshStandardMaterial({ color: '#f2c138', roughness: 0.40, metalness: 0.18 })
  );
  // Layer 06: Pure Refractive Silica Glass Fiber Core (125 µm) + Volumetric Laser Stream!
  const lyCore = new THREE.Group();
  const silicaGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 2.25, 20),
    new THREE.MeshPhysicalMaterial({
      color: '#d8fbff',
      roughness: 0.05,
      metalness: 0.05,
      transparent: true,
      opacity: 0.78,
      emissive: '#38e8ff',
      emissiveIntensity: 0.85,
    })
  );
  const bdLaserMat = createLaserStreamMaterial('#48f6ff', 3.4, 4.0);
  const bdLaser = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 2.35, 16, 1, true), bdLaserMat);
  const bdCoreLight = new THREE.PointLight(0x38e8ff, 4.5, 6.0);
  const bdCoreGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowCyan, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  bdCoreGlow.scale.set(1.5, 1.5, 1);
  lyCore.add(silicaGlass, bdLaser, bdCoreLight, bdCoreGlow);

  const bdLayers = [lyJacket, lyArmor, lyCopper, lyBarrier, lyBuffer, lyCore];
  const bdRestY = [2.85, 1.72, 0.60, -0.52, -1.62, -2.75];
  bdLayers.forEach((m) => breakdownGroup.add(m));
  macroGroup.add(breakdownGroup);

  // --- C5: ECU 125 µm Silica Glass Fiber vs Golden Human Hair (s05c) ---
  const hairGroup = new THREE.Group();
  const hFiberGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 8.8, 32),
    new THREE.MeshPhysicalMaterial({
      color: '#62e4ff',
      roughness: 0.05,
      metalness: 0.10,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      emissive: '#10a8e8',
      emissiveIntensity: 0.42,
    })
  );
  hFiberGlass.rotation.z = Math.PI / 2;
  hFiberGlass.position.y = 0.56;
  const hLaserMat = createLaserStreamMaterial('#5cf8ff', 4.0, 5.5);
  const hLaser = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 8.8, 20, 1, true), hLaserMat);
  hLaser.rotation.z = Math.PI / 2;
  hLaser.position.y = 0.56;
  const hInnerCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.052, 8.8, 12),
    new THREE.MeshBasicMaterial({ color: '#ecffff' })
  );
  hInnerCore.rotation.z = Math.PI / 2;
  hInnerCore.position.y = 0.56;

  const hHairStrand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.145, 8.8, 28),
    new THREE.MeshStandardMaterial({
      map: hairMaps.map,
      normalMap: hairMaps.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.36,
      metalness: 0.28,
    })
  );
  hHairStrand.rotation.z = Math.PI / 2;
  hHairStrand.position.y = -0.56;

  const hSpark = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowCyan, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  hSpark.scale.set(1.85, 1.85, 1);
  hairGroup.add(hFiberGlass, hLaser, hInnerCore, hHairStrand, hSpark);
  macroGroup.add(hairGroup);

  // =========================================================================
  // WORLD D — /vox 3D INDONESIA ARCHIPELAGO + PALAPA RING FIBER ARCS
  // =========================================================================
  const palapaGroup = new THREE.Group();

  const plKey = new THREE.DirectionalLight(0xfff4df, 2.55);
  plKey.position.set(5, 11, 8);
  const plRim = new THREE.DirectionalLight(0x38d4ff, 1.45);
  plRim.position.set(-7, 6, -5);
  const plHemi = new THREE.HemisphereLight(0x7ddcff, 0x102d44, 0.95);
  palapaGroup.add(plKey, plRim, plHemi);

  // Real Natural Earth Indonesia Relief Slab (14 × 7 units)
  const MAP_W = 14.0;
  const MAP_H = 7.0;
  const mapSlab = new THREE.Mesh(
    new THREE.BoxGeometry(MAP_W, 0.42, MAP_H, 1, 1, 1),
    [
      new THREE.MeshStandardMaterial({ color: '#1b384d', roughness: 0.72 }),
      new THREE.MeshStandardMaterial({ color: '#1b384d', roughness: 0.72 }),
      new THREE.MeshStandardMaterial({
        map: indoTex.map,
        bumpMap: indoTex.bumpMap,
        bumpScale: 0.18,
        roughness: 0.62,
        metalness: 0.12,
      }),
      new THREE.MeshStandardMaterial({ color: '#102434', roughness: 0.8 }),
      new THREE.MeshStandardMaterial({ color: '#1b384d', roughness: 0.72 }),
      new THREE.MeshStandardMaterial({ color: '#1b384d', roughness: 0.72 }),
    ]
  );
  palapaGroup.add(mapSlab);

  const lonLatToMap = (lon, lat) => {
    const [px, py] = indoTex.proj(lon, lat);
    const x = (px / indoTex.W - 0.5) * MAP_W;
    const z = (py / indoTex.H - 0.5) * MAP_H;
    return new THREE.Vector3(x, 0.24, z);
  };

  // Palapa Ring Hubs + Real Subsea Routes (West = Cyan, Central = Gold, East = Coral/Red!)
  const hubCoords = [
    { name: 'Medan', lon: 98.7, lat: 3.6, c: '#38e8ff' },
    { name: 'Batam', lon: 104.0, lat: 1.1, c: '#38e8ff' },
    { name: 'Jakarta', lon: 106.8, lat: -6.2, c: '#38e8ff' },
    { name: 'Pontianak', lon: 109.3, lat: -0.0, c: '#38e8ff' },
    { name: 'Surabaya', lon: 112.7, lat: -7.2, c: '#ffd147' },
    { name: 'Balikpapan', lon: 116.8, lat: -1.3, c: '#ffd147' },
    { name: 'Makassar', lon: 119.4, lat: -5.1, c: '#ffd147' },
    { name: 'Manado', lon: 124.8, lat: 1.5, c: '#ffd147' },
    { name: 'Denpasar', lon: 115.2, lat: -8.6, c: '#ffd147' },
    { name: 'Kupang', lon: 123.6, lat: -10.2, c: '#ff6b6b' },
    { name: 'Ambon', lon: 128.2, lat: -3.7, c: '#ff6b6b' },
    { name: 'Sorong', lon: 131.3, lat: -0.9, c: '#ff6b6b' },
    { name: 'Jayapura', lon: 140.7, lat: -2.5, c: '#ff6b6b' },
    { name: 'Merauke', lon: 140.4, lat: -8.5, c: '#ff6b6b' },
  ];

  // InstancedMesh hub beacons
  const hubInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 12, 12), new THREE.MeshBasicMaterial({ color: '#ffffff' }), hubCoords.length);
  hubCoords.forEach((h, i) => {
    const p = lonLatToMap(h.lon, h.lat);
    dummy.position.set(p.x, p.y + 0.08, p.z);
    dummy.scale.setScalar(1.0);
    dummy.updateMatrix();
    hubInst.setMatrixAt(i, dummy.matrix);
    hubInst.setColorAt(i, new THREE.Color(h.c));
  });
  hubInst.instanceColor.needsUpdate = true;
  palapaGroup.add(hubInst);

  // Subsea Palapa Ring Arc Routes
  const palapaRoutes = [
    { from: 0, to: 1, c: '#38e8ff' },
    { from: 1, to: 2, c: '#38e8ff' },
    { from: 1, to: 3, c: '#38e8ff' },
    { from: 2, to: 4, c: '#38e8ff' },
    { from: 3, to: 5, c: '#ffd147' },
    { from: 4, to: 6, c: '#ffd147' },
    { from: 5, to: 7, c: '#ffd147' },
    { from: 6, to: 7, c: '#ffd147' },
    { from: 4, to: 8, c: '#ffd147' },
    { from: 8, to: 9, c: '#ff6b6b' },
    { from: 9, to: 10, c: '#ff6b6b' },
    { from: 7, to: 11, c: '#ff6b6b' },
    { from: 10, to: 11, c: '#ff6b6b' },
    { from: 11, to: 12, c: '#ff6b6b' },
    { from: 12, to: 13, c: '#ff6b6b' },
  ];
  const palapaCurves = [];
  const palapaTubes = [];
  palapaRoutes.forEach((rt) => {
    const a = lonLatToMap(hubCoords[rt.from].lon, hubCoords[rt.from].lat);
    const b = lonLatToMap(hubCoords[rt.to].lon, hubCoords[rt.to].lat);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    mid.y += 0.25 + a.distanceTo(b) * 0.14;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    palapaCurves.push(curve);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 24, 0.045, 8, false),
      new THREE.MeshBasicMaterial({ color: rt.c, transparent: true, opacity: 0.92 })
    );
    palapaGroup.add(tube);
    palapaTubes.push(tube);
  });

  // Racing optical packets across Palapa Ring!
  const prPktInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }), palapaRoutes.length);
  palapaGroup.add(prPktInst);

  return {
    space: {
      group: spaceGroup,
      earthPivot,
      cloudMesh,
      satGroup,
      satBeacon,
      satWaves,
      satBeamLine,
      globeArcCurves,
      globePacketMesh,
      starInst,
    },
    ocean: {
      group: oceanGroup,
      waterSurfaceMat,
      godRays,
      causticsTex,
      causticMat,
      snowInst,
      snowSeeds,
      bubbleInst,
      bubbleSeeds,
      trunkCurves,
      trunkPktInst,
      podGlow,
      podLight,
    },
    macro: {
      group: macroGroup,
      mCaustic,
      mRayMat,
      mDustInst,
      mDustSeeds,
      raceGroup,
      laserStreamMat,
      racePhoton,
      raceLight,
      pipeMythGroup,
      giantPipe,
      giantPipeWire,
      pipeRingL,
      pipeRingR,
      shardInst,
      shardSeeds,
      caliperGroup,
      calJawGroup,
      drawCaliperLcd,
      breakdownGroup,
      bdLayers,
      bdRestY,
      copperArcMat,
      copperLight,
      bdLaserMat,
      hairGroup,
      hLaserMat,
      hSpark,
    },
    palapa: {
      group: palapaGroup,
      palapaCurves,
      palapaTubes,
      prPktInst,
    },
  };
}
