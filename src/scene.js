import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import {
  DURATION,
  FINISH_HALO,
  HAMMER_FRAME,
  HAMMER_P,
  MARBLES,
  MARBLE_RADIUS,
  PEG_HIT_EVENTS,
  PEG_RADIUS,
  PEGS,
  PLINKO_DOWN,
  PLINKO_END,
  PLINKO_LENGTH,
  PLINKO_NORMAL,
  PLINKO_ORIGIN,
  PLINKO_WIDTH,
  T_CHUTE_END,
  T_FINISH,
  T_GATE_OPEN,
  T_HAMMER_HIT_CYAN,
  T_HAMMER_END,
  T_SLOWMO_IN,
  T_SLOWMO_OUT,
  WINNER_ID,
  clamp,
  easeOutCubic,
  getCameraState,
  getCourseFrame,
  getHammerAngles,
  getHudState,
  getMarbleState,
  getScoopFrame,
  getSlowMoFactor,
  lerp,
  plinkoLocalToWorld,
  smoothstep,
} from './timeline.js';

// Deterministic PRNG for particles, confetti, and dust so renderAtTime(t) is 100% repeatable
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

// --- Procedural Canvas Textures (zero external network assets) ---
function makeBrushedTexture(baseHex, streakHex, alpha = 0.22, size = 512) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  const rand = mulberry32(4207);
  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const w = 1 + rand() * 2.5;
    ctx.fillStyle = streakHex;
    ctx.globalAlpha = alpha * (0.2 + rand() * 0.8);
    ctx.fillRect(x, 0, w, size);
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeTrackBedTexture(size = 512) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#121827';
  ctx.fillRect(0, 0, size, size);

  // Subtle architectural panel grid & longitudinal speed grooves
  ctx.strokeStyle = 'rgba(130, 170, 235, 0.10)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 16; i++) {
    const x = (i / 16) * size;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 220, 150, 0.14)';
  ctx.lineWidth = 3;
  for (let j = 0; j < 4; j++) {
    const y = (j / 4) * size;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }
  // Subtle racing lane guide lines
  for (const laneFrac of [0.22, 0.5, 0.78]) {
    ctx.strokeStyle =
      laneFrac === 0.5 ? 'rgba(255, 196, 60, 0.24)' : 'rgba(180, 215, 255, 0.16)';
    ctx.lineWidth = laneFrac === 0.5 ? 6 : 3;
    ctx.beginPath();
    ctx.moveTo(size * laneFrac, 0);
    ctx.lineTo(size * laneFrac, size);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 12);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeMarbleTexture(hex, darkHex, glowHex) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, darkHex);
  grad.addColorStop(0.45, hex);
  grad.addColorStop(0.55, glowHex);
  grad.addColorStop(1, darkHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Diagonal specular swirl stripes so rolling motion is unmistakable!
  ctx.strokeStyle = 'rgba(255,255,255,0.62)';
  ctx.lineWidth = 10;
  for (let i = -2; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 110, 0);
    ctx.bezierCurveTo(i * 110 + 70, 85, i * 110 - 30, 170, i * 110 + 50, 256);
    ctx.stroke();
  }
  // Fine brushed equator line
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(0, 122, 512, 12);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGlowSpriteTexture(hex = '#ffffff') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 6, 128, 128, 126);
  g.addColorStop(0, hex);
  g.addColorStop(0.28, hex + 'aa');
  g.addColorStop(0.62, hex + '22');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// --- Build Extruded Cross-Section BufferGeometry Along Parametric Course ---
function buildCourseGeometry(samples, profileFn) {
  // profileFn(p, halfWidth) returns array of { u, h, uvU } cross-section vertices
  const ringCount = samples + 1;
  const sampleProfile = profileFn(0, getCourseFrame(0).halfWidth);
  const ptsPerRing = sampleProfile.length;

  const positions = new Float32Array(ringCount * ptsPerRing * 3);
  const uvs = new Float32Array(ringCount * ptsPerRing * 2);
  const indices = [];

  for (let i = 0; i <= samples; i++) {
    const p = i / samples;
    const f = getCourseFrame(p);
    const prof = profileFn(p, f.halfWidth);
    for (let j = 0; j < ptsPerRing; j++) {
      const idx = i * ptsPerRing + j;
      const { u, h, uvU } = prof[j];
      positions[idx * 3] = f.pos.x + f.right.x * u + f.normal.x * h;
      positions[idx * 3 + 1] = f.pos.y + f.right.y * u + f.normal.y * h;
      positions[idx * 3 + 2] = f.pos.z + f.right.z * u + f.normal.z * h;
      uvs[idx * 2] = uvU !== undefined ? uvU : j / (ptsPerRing - 1);
      uvs[idx * 2 + 1] = p;
    }
  }

  for (let i = 0; i < samples; i++) {
    for (let j = 0; j < ptsPerRing - 1; j++) {
      const a = i * ptsPerRing + j;
      const b = a + 1;
      const c = a + ptsPerRing;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildRailStripGeometry(samples, side, uOffset, hOffset, width, height) {
  const ringCount = samples + 1;
  const pts = [
    [-width * 0.5, -height * 0.5],
    [width * 0.5, -height * 0.5],
    [width * 0.5, height * 0.5],
    [-width * 0.5, height * 0.5],
    [-width * 0.5, -height * 0.5],
  ];
  return buildCourseGeometry(samples, (p, hw) => {
    const centerU = side * (hw + uOffset);
    return pts.map(([du, dh], idx) => ({
      u: centerU + du,
      h: hOffset + dh,
      uvU: idx / (pts.length - 1),
    }));
  });
}

function buildScoopGeometry(samples, halfW, hFn, uPts) {
  const ringCount = samples + 1;
  const ptsPerRing = uPts.length;
  const positions = new Float32Array(ringCount * ptsPerRing * 3);
  const uvs = new Float32Array(ringCount * ptsPerRing * 2);
  const indices = [];

  for (let i = 0; i <= samples; i++) {
    const s = i / samples;
    const f = getScoopFrame(0, s);
    for (let j = 0; j < ptsPerRing; j++) {
      const { u, h } = uPts[j](halfW, s);
      const idx = i * ptsPerRing + j;
      positions[idx * 3] = f.pos.x + u;
      positions[idx * 3 + 1] = f.pos.y + f.normal.y * (h + hFn(s));
      positions[idx * 3 + 2] = f.pos.z + f.normal.z * (h + hFn(s));
      uvs[idx * 2] = j / (ptsPerRing - 1);
      uvs[idx * 2 + 1] = s;
    }
  }
  for (let i = 0; i < samples; i++) {
    for (let j = 0; j < ptsPerRing - 1; j++) {
      const a = i * ptsPerRing + j;
      const b = a + 1;
      const c = a + ptsPerRing;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// --- Main Scene Factory ---
export function createShortScene(canvas, { width, height, hudElements = null }) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.94;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#050812');
  scene.fog = new THREE.FogExp2('#060914', 0.0155);

  const camera = new THREE.PerspectiveCamera(46, width / height, 0.2, 160);

  // Crisp studio IBL reflections (controlled so dark metals stay rich and moody!)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.36;

  // Selective bloom — crisp jewel/neon rim glow without blowing out highlights
  const composer = new EffectComposer(renderer);
  composer.setSize(width, height);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.22,
    0.42,
    0.96
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  // --- Shared Procedural Materials ---
  const trackBedTex = makeTrackBedTexture();
  const brushedDarkTex = makeBrushedTexture('#141b2b', '#2d3b58', 0.22);
  const brushedBrassTex = makeBrushedTexture('#a87e36', '#e6c575', 0.20);

  const trackBedMat = new THREE.MeshPhysicalMaterial({
    color: '#111829',
    map: trackBedTex,
    roughness: 0.62,
    metalness: 0.16,
    clearcoat: 0.12,
    clearcoatRoughness: 0.45,
    side: THREE.DoubleSide,
  });

  const titaniumMat = new THREE.MeshStandardMaterial({
    color: '#1e273a',
    map: brushedDarkTex,
    roughness: 0.38,
    metalness: 0.84,
    side: THREE.DoubleSide,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: '#c99b4a',
    map: brushedBrassTex,
    roughness: 0.32,
    metalness: 0.90,
    side: THREE.DoubleSide,
  });

  const railGlowLeftMat = new THREE.MeshStandardMaterial({
    color: '#63e8ff',
    emissive: '#00d9ff',
    emissiveIntensity: 1.25,
    roughness: 0.2,
    metalness: 0.1,
  });

  const railGlowRightMat = new THREE.MeshStandardMaterial({
    color: '#ff6d8d',
    emissive: '#ff2d55',
    emissiveIntensity: 1.2,
    roughness: 0.2,
    metalness: 0.1,
  });

  const goldGlowMat = new THREE.MeshStandardMaterial({
    color: '#ffe88a',
    emissive: '#ffbe0b',
    emissiveIntensity: 1.3,
    roughness: 0.18,
    metalness: 0.2,
  });

  // --- Studio Sky Cyclorama Shader ---
  const skyUniforms = {
    uTime: { value: 0 },
    uGoldBoost: { value: 0 },
  };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uGoldBoost;
      varying vec3 vWorldPos;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      void main() {
        vec3 d = normalize(vWorldPos);
        float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
        // Linear dark midnight-sapphire studio gradient (stays rich deep blue after sRGB output!)
        vec3 colBottom = vec3(0.004, 0.006, 0.016);
        vec3 colMid    = vec3(0.011, 0.017, 0.042);
        vec3 colTop    = vec3(0.003, 0.005, 0.015);
        vec3 col = mix(colBottom, colMid, smoothstep(0.0, 0.45, h));
        col = mix(col, colTop, smoothstep(0.45, 1.0, h));

        // Soft studio key-glow halo behind the race tower
        float halo = pow(max(0.0, dot(d, normalize(vec3(0.0, 0.10, -1.0)))), 5.0);
        col += vec3(0.022, 0.036, 0.075) * halo;

        // Warm subtle champagne aura shift when Gold wins
        float winGlow = pow(max(0.0, dot(d, normalize(vec3(0.0, -0.05, 0.5)))), 3.0);
        col += vec3(0.055, 0.034, 0.006) * uGoldBoost * (0.20 + 0.80 * winGlow);

        // Micro dithering to prevent H.264 gradient banding
        col += (hash(gl_FragCoord.xy + uTime) - 0.5) * 0.003;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(98, 40, 28), skyMat);
  scene.add(skyDome);

  // --- Studio Lighting Rig ---
  const hemiLight = new THREE.HemisphereLight('#94b8ff', '#14111f', 0.42);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#fff2de', 1.75);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 55;
  keyLight.shadow.camera.left = -12;
  keyLight.shadow.camera.right = 12;
  keyLight.shadow.camera.top = 15;
  keyLight.shadow.camera.bottom = -15;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.03;
  scene.add(keyLight);
  scene.add(keyLight.target);

  const rimLeft = new THREE.DirectionalLight('#ffca6e', 1.05);
  rimLeft.position.set(-14, 24, -10);
  scene.add(rimLeft);

  const rimRight = new THREE.DirectionalLight('#3fd6ff', 0.95);
  rimRight.position.set(16, 18, 6);
  scene.add(rimRight);

  const packLight = new THREE.PointLight('#dceaff', 3.2, 13, 2.0);
  scene.add(packLight);

  const winLight = new THREE.PointLight('#ffbe0b', 0, 22, 1.8);
  winLight.position.set(0, 5.2, 16.4);
  scene.add(winLight);

  // --- Architectural Background Monoliths & Floor ---
  const floorMat = new THREE.MeshStandardMaterial({
    color: '#0e1320',
    roughness: 0.24,
    metalness: 0.72,
  });
  const studioFloor = new THREE.Mesh(new THREE.CircleGeometry(68, 64), floorMat);
  studioFloor.rotation.x = -Math.PI / 2;
  studioFloor.position.set(0, 0, 12);
  studioFloor.receiveShadow = true;
  scene.add(studioFloor);

  // Concentric inlaid brass floor rings around podium
  for (const r of [4.2, 6.4, 9.2, 13.0]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.045, r + 0.045, 72), brassMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.018, 16.45);
    scene.add(ring);
  }

  // Tall sculptural background pillars creating rich parallax & studio scale
  const pillarGeo = new THREE.BoxGeometry(1.15, 44, 1.15);
  const finStripGeo = new THREE.BoxGeometry(0.08, 42, 0.08);
  const pillarMat = new THREE.MeshStandardMaterial({
    color: '#111626',
    roughness: 0.55,
    metalness: 0.55,
  });
  const finGlowMat = new THREE.MeshStandardMaterial({
    color: '#ffdca0',
    emissive: '#e5a94c',
    emissiveIntensity: 0.55,
    roughness: 0.3,
  });
  for (let i = 0; i < 12; i++) {
    const ang = lerp(-Math.PI * 0.88, -Math.PI * 0.12, i / 11);
    const rad = i % 2 === 0 ? 19 : 25;
    const px = Math.cos(ang) * rad;
    const pz = 2.0 + Math.sin(ang) * rad;
    const pMesh = new THREE.Mesh(pillarGeo, pillarMat);
    pMesh.position.set(px, 21, pz);
    pMesh.rotation.y = -ang;
    scene.add(pMesh);

    const strip = new THREE.Mesh(finStripGeo, i % 3 === 0 ? finGlowMat : railGlowLeftMat);
    strip.position.set(px, 21, pz + 0.62);
    strip.scale.y = i % 2 === 0 ? 0.95 : 0.72;
    scene.add(strip);
  }

  // --- Stage 1–3: Sculpted Grand Chute + Hammer Arena ---
  const chuteSamples = 170;
  // Track floor bed
  const bedGeo = buildCourseGeometry(chuteSamples, (p, hw) => [
    { u: -hw, h: 0.0, uvU: 0 },
    { u: -hw * 0.5, h: -0.04, uvU: 0.25 },
    { u: 0, h: -0.05, uvU: 0.5 },
    { u: hw * 0.5, h: -0.04, uvU: 0.75 },
    { u: hw, h: 0.0, uvU: 1 },
  ]);
  const bedMesh = new THREE.Mesh(bedGeo, trackBedMat);
  bedMesh.receiveShadow = true;
  bedMesh.castShadow = false;
  scene.add(bedMesh);

  // Underside titanium chassis shell
  const chassisGeo = buildCourseGeometry(chuteSamples, (p, hw) => [
    { u: -hw - 0.34, h: 0.68, uvU: 0 },
    { u: -hw - 0.34, h: -0.26, uvU: 0.16 },
    { u: -hw * 0.45, h: -0.58, uvU: 0.36 },
    { u: hw * 0.45, h: -0.58, uvU: 0.64 },
    { u: hw + 0.34, h: -0.26, uvU: 0.84 },
    { u: hw + 0.34, h: 0.68, uvU: 1 },
  ]);
  const chassisMesh = new THREE.Mesh(chassisGeo, titaniumMat);
  chassisMesh.castShadow = true;
  chassisMesh.receiveShadow = true;
  scene.add(chassisMesh);

  // Raised left & right brass bevel side walls
  for (const side of [-1, 1]) {
    const wallGeo = buildRailStripGeometry(chuteSamples, side, 0.16, 0.34, 0.28, 0.72);
    const wall = new THREE.Mesh(wallGeo, titaniumMat);
    wall.castShadow = true;
    wall.receiveShadow = true;
    scene.add(wall);

    const lipGeo = buildRailStripGeometry(chuteSamples, side, 0.16, 0.74, 0.32, 0.12);
    const lip = new THREE.Mesh(lipGeo, brassMat);
    scene.add(lip);

    const glowGeo = buildRailStripGeometry(chuteSamples, side, 0.01, 0.46, 0.08, 0.10);
    const glow = new THREE.Mesh(glowGeo, side < 0 ? railGlowLeftMat : railGlowRightMat);
    scene.add(glow);
  }

  // Overhead speed arches oriented upright horizontally across the S-curve track!
  const archMeshes = [];
  const archPs = [0.10, 0.24, 0.38, 0.52];
  for (let i = 0; i < archPs.length; i++) {
    const p = archPs[i];
    const f = getCourseFrame(p);
    const group = new THREE.Group();
    group.position.set(f.pos.x, f.pos.y + 0.05, f.pos.z);
    // Keep arches gracefully upright (yaw follows horizontal curve direction only)
    const yaw = Math.atan2(f.tangent.x, Math.max(0.25, f.tangent.z)) * 0.45;
    group.rotation.y = yaw;

    const archOuter = new THREE.Mesh(
      new THREE.TorusGeometry(f.halfWidth + 0.36, 0.14, 12, 40, Math.PI),
      brassMat
    );
    archOuter.position.y = 0.25;
    archOuter.castShadow = true;
    group.add(archOuter);

    const archNeonMat = new THREE.MeshStandardMaterial({
      color: '#e8fbff',
      emissive: i % 2 === 0 ? '#00e5ff' : '#ffbe0b',
      emissiveIntensity: 0.72,
      roughness: 0.2,
    });
    const archNeon = new THREE.Mesh(
      new THREE.TorusGeometry(f.halfWidth + 0.20, 0.05, 10, 40, Math.PI),
      archNeonMat
    );
    archNeon.position.y = 0.25;
    group.add(archNeon);

    scene.add(group);
    archMeshes.push({ group, p, mat: archNeonMat, baseColor: i % 2 === 0 ? '#00e5ff' : '#ffbe0b' });
  }

  // --- Launch Gate at p = 0 ---
  const gateFrame = getCourseFrame(0);
  const gateGroup = new THREE.Group();
  gateGroup.position.set(gateFrame.pos.x, gateFrame.pos.y, gateFrame.pos.z);
  const gateBasis = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(gateFrame.right.x, gateFrame.right.y, gateFrame.right.z),
    new THREE.Vector3(gateFrame.normal.x, gateFrame.normal.y, gateFrame.normal.z),
    new THREE.Vector3(gateFrame.tangent.x, gateFrame.tangent.y, gateFrame.tangent.z)
  );
  gateGroup.quaternion.setFromRotationMatrix(gateBasis);

  // Sleek open-top brass launch stanchions (no foreground bar blocking opening shot)
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.95, 0.44), brassMat);
    post.position.set(sx * (gateFrame.halfWidth + 0.34), 0.85, 0);
    post.castShadow = true;
    gateGroup.add(post);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.46, 16), goldGlowMat);
    cap.rotation.x = Math.PI / 2;
    cap.position.set(sx * (gateFrame.halfWidth + 0.34), 1.85, 0);
    gateGroup.add(cap);
  }

  // Lifting barrier arm with 3 colored launch lights!
  const gateBar = new THREE.Group();
  gateBar.position.set(0, 0.56, 0.56);
  const barMesh = new THREE.Mesh(
    new THREE.BoxGeometry(gateFrame.halfWidth * 2 + 0.1, 0.24, 0.16),
    brassMat
  );
  gateBar.add(barMesh);
  for (const [idx, lx] of [
    [0, -1.28],
    [2, 0.0],
    [1, 1.28],
  ]) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.88, 0.09, 0.20),
      new THREE.MeshStandardMaterial({
        color: MARBLES[idx].hex,
        emissive: MARBLES[idx].hex,
        emissiveIntensity: 2.2,
      })
    );
    strip.position.set(lx, 0, 0.02);
    gateBar.add(strip);
  }
  gateGroup.add(gateBar);
  scene.add(gateGroup);

  // --- Stage 3: Twin Swinging Brass Pendulum Hammers ---
  const hammerGantry = new THREE.Group();
  hammerGantry.position.set(HAMMER_FRAME.pos.x, HAMMER_FRAME.pos.y, HAMMER_FRAME.pos.z);
  const hammerBasis = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(HAMMER_FRAME.right.x, HAMMER_FRAME.right.y, HAMMER_FRAME.right.z),
    new THREE.Vector3(HAMMER_FRAME.normal.x, HAMMER_FRAME.normal.y, HAMMER_FRAME.normal.z),
    new THREE.Vector3(HAMMER_FRAME.tangent.x, HAMMER_FRAME.tangent.y, HAMMER_FRAME.tangent.z)
  );
  hammerGantry.quaternion.setFromRotationMatrix(hammerBasis);

  // Monumental arch framing the Hammer Arena (raised high so marbles are always unobstructed)
  for (const sx of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 5.7, 0.62), titaniumMat);
    pillar.position.set(sx * (HAMMER_FRAME.halfWidth + 0.55), 2.75, 0);
    pillar.castShadow = true;
    hammerGantry.add(pillar);
  }
  const crossbar = new THREE.Mesh(
    new THREE.BoxGeometry((HAMMER_FRAME.halfWidth + 0.72) * 2, 0.40, 0.68),
    brassMat
  );
  crossbar.position.set(0, 5.42, 0);
  crossbar.castShadow = true;
  hammerGantry.add(crossbar);

  // Overhead status warning glow strip
  const hammerWarnMat = new THREE.MeshStandardMaterial({
    color: '#ffe29c',
    emissive: '#ff9d00',
    emissiveIntensity: 1.15,
  });
  const hammerWarnStrip = new THREE.Mesh(
    new THREE.BoxGeometry(HAMMER_FRAME.halfWidth * 1.9, 0.11, 0.74),
    hammerWarnMat
  );
  hammerWarnStrip.position.set(0, 5.18, 0.04);
  hammerGantry.add(hammerWarnStrip);

  function buildPendulumHammer(pivotX) {
    const pivot = new THREE.Group();
    pivot.position.set(pivotX, 5.20, 0);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.56, 24), brassMat);
    hub.rotation.x = Math.PI / 2;
    pivot.add(hub);

    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 4.30, 16), titaniumMat);
    rod.position.y = -2.20;
    rod.castShadow = true;
    pivot.add(rod);

    const head = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.58, 0.62), brassMat);
    head.position.y = -4.46;
    head.castShadow = true;
    pivot.add(head);

    const edgeGlow = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.12, 0.66),
      new THREE.MeshStandardMaterial({
        color: '#ffefbf',
        emissive: '#ff8a00',
        emissiveIntensity: 1.45,
      })
    );
    edgeGlow.position.y = -4.46;
    pivot.add(edgeGlow);

    hammerGantry.add(pivot);
    return pivot;
  }

  const leftHammer = buildPendulumHammer(-1.95);
  const rightHammer = buildPendulumHammer(1.95);
  scene.add(hammerGantry);

  // --- Stage 4: Luminous Plinko Peg Matrix ---
  const plinkoGroup = new THREE.Group();
  plinkoGroup.position.set(PLINKO_ORIGIN.x, PLINKO_ORIGIN.y, PLINKO_ORIGIN.z);
  const plinkoBasis = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(PLINKO_NORMAL.x, PLINKO_NORMAL.y, PLINKO_NORMAL.z),
    new THREE.Vector3(PLINKO_DOWN.x, PLINKO_DOWN.y, PLINKO_DOWN.z)
  );
  plinkoGroup.quaternion.setFromRotationMatrix(plinkoBasis);

  // Backing slab
  const boardGeo = new THREE.BoxGeometry(PLINKO_WIDTH + 0.2, 0.44, PLINKO_LENGTH + 0.15);
  const boardMesh = new THREE.Mesh(boardGeo, trackBedMat);
  boardMesh.position.set(0, -0.22, PLINKO_LENGTH * 0.5);
  boardMesh.receiveShadow = true;
  plinkoGroup.add(boardMesh);

  // Side walls & brass trim framing the Plinko board
  for (const sx of [-1, 1]) {
    const pWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.92, PLINKO_LENGTH + 0.18),
      titaniumMat
    );
    pWall.position.set(sx * (PLINKO_WIDTH * 0.5 + 0.16), 0.22, PLINKO_LENGTH * 0.5);
    pWall.castShadow = true;
    plinkoGroup.add(pWall);

    const pLip = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.12, PLINKO_LENGTH + 0.22),
      brassMat
    );
    pLip.position.set(sx * (PLINKO_WIDTH * 0.5 + 0.16), 0.72, PLINKO_LENGTH * 0.5);
    plinkoGroup.add(pLip);

    const pNeon = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.10, PLINKO_LENGTH + 0.12),
      sx < 0 ? railGlowLeftMat : railGlowRightMat
    );
    pNeon.position.set(sx * (PLINKO_WIDTH * 0.5 + 0.01), 0.48, PLINKO_LENGTH * 0.5);
    plinkoGroup.add(pNeon);
  }

  // Create chunky luminous pegs + per-peg reactive cap material
  const pegBodyGeo = new THREE.CylinderGeometry(PEG_RADIUS * 0.88, PEG_RADIUS, 0.62, 24);
  const pegCapGeo = new THREE.CylinderGeometry(PEG_RADIUS * 0.96, PEG_RADIUS * 0.96, 0.14, 24);
  const pegObjects = PEGS.map((peg) => {
    const pg = new THREE.Group();
    pg.position.set(peg.u, 0.0, peg.v);

    const body = new THREE.Mesh(pegBodyGeo, brassMat);
    body.position.y = 0.31;
    body.castShadow = true;
    pg.add(body);

    const capMat = new THREE.MeshStandardMaterial({
      color: '#4e638c',
      emissive: '#1e355d',
      emissiveIntensity: 0.45,
      roughness: 0.16,
      metalness: 0.3,
    });
    const cap = new THREE.Mesh(pegCapGeo, capMat);
    cap.position.y = 0.65;
    pg.add(cap);

    const ringGeo = new THREE.RingGeometry(PEG_RADIUS * 1.05, PEG_RADIUS * 1.48, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    pg.add(ring);

    plinkoGroup.add(pg);
    return { peg, group: pg, capMat, ring, ringMat };
  });
  scene.add(plinkoGroup);

  // --- Stage 5: Curved Brass Launch Scoop ---
  const scoopSamples = 42;
  const scoopBedGeo = buildScoopGeometry(
    scoopSamples,
    3.95,
    () => 0,
    [
      (hw) => ({ u: -hw, h: 0 }),
      (hw) => ({ u: -hw * 0.5, h: -0.02 }),
      () => ({ u: 0, h: -0.02 }),
      (hw) => ({ u: hw * 0.5, h: -0.02 }),
      (hw) => ({ u: hw, h: 0 }),
    ]
  );
  // Gently taper width toward launch gate (width 7.9 -> 4.3)
  const posAttr = scoopBedGeo.attributes.position;
  for (let i = 0; i <= scoopSamples; i++) {
    const s = i / scoopSamples;
    const scaleX = lerp(1.0, 0.58, smoothstep(0, 1, s));
    for (let j = 0; j < 5; j++) {
      const idx = i * 5 + j;
      posAttr.setX(idx, posAttr.getX(idx) * scaleX);
    }
  }
  scoopBedGeo.computeVertexNormals();
  const scoopMesh = new THREE.Mesh(scoopBedGeo, titaniumMat);
  scoopMesh.receiveShadow = true;
  scoopMesh.castShadow = true;
  scene.add(scoopMesh);

  // Launch scoop glowing guide rails
  for (const laneX of [-1.1, 0, 1.1]) {
    const pts = [];
    for (let i = 0; i <= 26; i++) {
      const s = i / 26;
      const lx = lerp(laneX * 1.32, laneX, smoothstep(0, 1, s));
      const f = getScoopFrame(lx, s);
      pts.push(new THREE.Vector3(f.pos.x, f.pos.y + 0.06, f.pos.z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.055, 8, false), goldGlowMat);
    scene.add(tube);
  }

  // --- Finish Halo Portal ---
  const haloGroup = new THREE.Group();
  haloGroup.position.set(FINISH_HALO.x, FINISH_HALO.y, FINISH_HALO.z);

  const haloOuter = new THREE.Mesh(
    new THREE.TorusGeometry(FINISH_HALO.radius, FINISH_HALO.tube, 24, 72),
    brassMat
  );
  haloGroup.add(haloOuter);

  const haloNeonMat = new THREE.MeshStandardMaterial({
    color: '#ccf9ff',
    emissive: '#00e5ff',
    emissiveIntensity: 1.9,
    roughness: 0.14,
  });
  const haloInner = new THREE.Mesh(
    new THREE.TorusGeometry(FINISH_HALO.radius - 0.24, 0.075, 16, 72),
    haloNeonMat
  );
  haloGroup.add(haloInner);

  // Rotating orbital tick accents around the halo
  const haloTicks = new THREE.Group();
  const tickGeo = new THREE.BoxGeometry(0.11, 0.42, 0.14);
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const tick = new THREE.Mesh(tickGeo, goldGlowMat);
    tick.position.set(
      Math.cos(ang) * (FINISH_HALO.radius + 0.36),
      Math.sin(ang) * (FINISH_HALO.radius + 0.36),
      0
    );
    tick.rotation.z = ang + Math.PI / 2;
    haloTicks.add(tick);
  }
  haloGroup.add(haloTicks);

  // Translucent energy membrane that flashes and fades as Gold punches through
  const haloFilmMat = new THREE.MeshBasicMaterial({
    color: '#00e5ff',
    transparent: true,
    opacity: 0.10,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const haloFilm = new THREE.Mesh(new THREE.CircleGeometry(FINISH_HALO.radius - 0.28, 64), haloFilmMat);
  haloGroup.add(haloFilm);

  // Structural twin support legs down to floor
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 3.6, 16), titaniumMat);
    leg.position.set(sx * (FINISH_HALO.radius - 0.25), -2.4, 0);
    haloGroup.add(leg);
  }
  scene.add(haloGroup);

  // --- Stage 6: Stepped Architectural Winner Podiums ---
  const podiumRings = [];
  for (const m of MARBLES) {
    const [px, pyTop, pz] = m.podiumPos;
    const podGroup = new THREE.Group();
    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(m.podiumRadius, m.podiumRadius + 0.18, pyTop, 40),
      titaniumMat
    );
    cyl.position.set(px, pyTop * 0.5, pz);
    cyl.receiveShadow = true;
    cyl.castShadow = true;
    podGroup.add(cyl);

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(m.podiumRadius + 0.04, m.podiumRadius + 0.04, 0.12, 40),
      brassMat
    );
    cap.position.set(px, pyTop - 0.05, pz);
    cap.receiveShadow = true;
    podGroup.add(cap);

    const glowMat = new THREE.MeshStandardMaterial({
      color: m.hex,
      emissive: m.hex,
      emissiveIntensity: m.id === WINNER_ID ? 1.5 : 0.75,
      roughness: 0.2,
    });
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(m.podiumRadius + 0.05, 0.06, 14, 48),
      glowMat
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(px, pyTop + 0.01, pz);
    podGroup.add(rim);

    scene.add(podGroup);
    podiumRings.push({ id: m.id, glowMat, rim });
  }

  // Rising golden light pillar on winner podium
  const pillarLightMat = new THREE.MeshBasicMaterial({
    color: '#ffd24d',
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const winnerBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(2.1, 1.25, 22, 32, 1, true),
    pillarLightMat
  );
  winnerBeam.position.set(
    MARBLES[WINNER_ID].podiumPos[0],
    MARBLES[WINNER_ID].podiumPos[1] + 11,
    MARBLES[WINNER_ID].podiumPos[2]
  );
  scene.add(winnerBeam);

  // --- Hero Marbles + Deterministic Comet Ribbon Trails ---
  const marbleGeo = new THREE.SphereGeometry(MARBLE_RADIUS, 40, 32);
  const trailCount = 24;
  const marbleEntities = MARBLES.map((m) => {
    const tex = makeMarbleTexture(m.hex, m.darkHex, m.glowHex);
    const mat = new THREE.MeshPhysicalMaterial({
      map: tex,
      color: m.hex,
      emissive: m.hex,
      emissiveIntensity: 0.36,
      metalness: m.id === 2 ? 0.78 : 0.25,
      roughness: m.id === 2 ? 0.14 : 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      reflectivity: 1.0,
    });
    const mesh = new THREE.Mesh(marbleGeo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    // Subtle soft glow aura sprite so marbles pop without washing out specular highlights
    const spriteMat = new THREE.SpriteMaterial({
      map: makeGlowSpriteTexture(m.glowHex),
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const aura = new THREE.Sprite(spriteMat);
    aura.scale.setScalar(MARBLE_RADIUS * 3.4);
    scene.add(aura);

    // Stateless tapered comet trail (rebuilt smoothly from getMarbleState(id, t - k*dt))
    const trailGeo = new THREE.BufferGeometry();
    const trailVerts = new Float32Array((trailCount + 1) * 2 * 3);
    const trailColors = new Float32Array((trailCount + 1) * 2 * 3);
    const trailIndices = [];
    for (let i = 0; i < trailCount; i++) {
      const a = i * 2;
      trailIndices.push(a, a + 1, a + 2);
      trailIndices.push(a + 1, a + 3, a + 2);
    }
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailVerts, 3));
    trailGeo.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));
    trailGeo.setIndex(trailIndices);
    const trailMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const trailMesh = new THREE.Mesh(trailGeo, trailMat);
    trailMesh.frustumCulled = false;
    scene.add(trailMesh);

    return {
      m,
      mesh,
      aura,
      spriteMat,
      trailMesh,
      trailGeo,
      baseColor: new THREE.Color(m.ribbonHex),
    };
  });

  // --- Floating Studio Bokeh Dust Particles (deterministic!) ---
  const dustCount = 130;
  const dustRand = mulberry32(9901);
  const dustBase = [];
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustBase.push({
      x: (dustRand() - 0.5) * 20,
      y: dustRand() * 32,
      z: -2 + dustRand() * 26,
      speed: 0.35 + dustRand() * 0.9,
      phase: dustRand() * Math.PI * 2,
      amp: 0.3 + dustRand() * 0.8,
    });
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    map: makeGlowSpriteTexture('#ffe8be'),
    color: '#ffe8c2',
    size: 0.28,
    transparent: true,
    opacity: 0.52,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  scene.add(dustPoints);

  // --- Deterministic Hammer Impact Spark Burst ---
  const sparkCount = 44;
  const sparkRand = mulberry32(5518);
  const sparkDirs = Array.from({ length: sparkCount }, () => {
    const theta = sparkRand() * Math.PI * 2;
    const elev = 0.2 + sparkRand() * 0.9;
    const spd = 4.2 + sparkRand() * 9.5;
    return {
      vx: Math.cos(theta) * Math.cos(elev) * spd,
      vy: Math.sin(elev) * spd + 1.5,
      vz: Math.sin(theta) * Math.cos(elev) * spd + 2.0,
    };
  });
  const sparkGeo = new THREE.BoxGeometry(0.055, 0.055, 0.42);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: '#ffe896',
    blending: THREE.AdditiveBlending,
    transparent: true,
    opacity: 1,
    depthWrite: false,
  });
  const hammerSparks = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCount);
  hammerSparks.frustumCulled = false;
  scene.add(hammerSparks);

  // Expanding shockwave rings (Hammer impact + 3 Victory Finish Halo waves)
  const hammerRingMat = new THREE.MeshBasicMaterial({
    color: '#ffd257',
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const hammerRing = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.70, 48), hammerRingMat);
  scene.add(hammerRing);

  const finishRings = [0, 0.09, 0.19].map((delay, idx) => {
    const mat = new THREE.MeshBasicMaterial({
      color: idx === 1 ? '#fff7da' : '#ffcf38',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.00, 64), mat);
    mesh.position.set(FINISH_HALO.x, FINISH_HALO.y, FINISH_HALO.z);
    scene.add(mesh);
    return { mesh, mat, delay };
  });

  // --- Deterministic Celebration Confetti Burst (InstancedMesh!) ---
  const confettiCount = 210;
  const confRand = mulberry32(2026);
  const confColors = ['#ffbe0b', '#ffe88a', '#ffffff', '#ff2d55', '#00e5ff'];
  const confettiData = Array.from({ length: confettiCount }, (_, i) => {
    const ang = confRand() * Math.PI * 2;
    const spd = 2.5 + confRand() * 8.2;
    return {
      vx: Math.cos(ang) * spd,
      vy: 3.5 + confRand() * 9.5,
      vz: Math.sin(ang) * spd * 0.7 + (confRand() - 0.5) * 4.0,
      rx: confRand() * 6.28,
      ry: confRand() * 6.28,
      rz: confRand() * 6.28,
      vrx: (confRand() - 0.5) * 14,
      vry: (confRand() - 0.5) * 14,
      vrz: (confRand() - 0.5) * 12,
      scale: 0.75 + confRand() * 0.95,
      color: new THREE.Color(confColors[i % confColors.length]),
    };
  });
  const confettiGeo = new THREE.PlaneGeometry(0.24, 0.13);
  const confettiMat = new THREE.MeshStandardMaterial({
    roughness: 0.25,
    metalness: 0.82,
    side: THREE.DoubleSide,
  });
  const confettiMesh = new THREE.InstancedMesh(confettiGeo, confettiMat, confettiCount);
  for (let i = 0; i < confettiCount; i++) {
    confettiMesh.setColorAt(i, confettiData[i].color);
  }
  confettiMesh.instanceColor.needsUpdate = true;
  confettiMesh.frustumCulled = false;
  scene.add(confettiMesh);

  // Pre-allocated temp objects for zero-GC updates
  const tmpMat = new THREE.Matrix4();
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3();
  const tmpEuler = new THREE.Euler();
  const tmpColor = new THREE.Color();
  const tmpRight = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const tmpCamDir = new THREE.Vector3();
  const tmpAxis = new THREE.Vector3();
  const hammerHitPos = getMarbleState(1, T_HAMMER_HIT_CYAN).pos;

  // --- Update HUD DOM Overlay (if present) ---
  function updateHud(t) {
    if (!hudElements) return;
    const hud = getHudState(t);
    const {
      headline,
      kicker,
      rule,
      pills,
      rankBar,
      cta,
      stageBadge,
      progressFill,
      slowmoFrame,
      flashLayer,
    } = hudElements;

    if (headline) {
      headline.textContent = hud.headline;
      headline.style.opacity = hud.headline ? hud.opacity.toFixed(3) : '0';
      headline.className = 'hud-headline';
      if (hud.mode === 'winner') headline.classList.add('is-gold');
      if (hud.mode === 'slowmo') headline.classList.add('is-slowmo');
      // Subtle punch-in pop on entrance
      const scalePop =
        hud.mode === 'winner'
          ? lerp(1.16, 1.0, easeOutCubic((t - T_FINISH) / 0.35))
          : 1.0;
      headline.style.transform = `scale(${scalePop.toFixed(3)})`;
    }
    if (kicker) {
      kicker.textContent =
        hud.mode === 'hook'
          ? '3-COLOR GAUNTLET'
          : hud.mode === 'slowmo'
          ? '0.34× BULLET TIME'
          : hud.mode === 'winner'
          ? 'COMEBACK VICTORY'
          : 'LIVE STANDINGS';
      kicker.style.opacity = hud.opacity.toFixed(3);
    }
    if (rule) {
      rule.style.opacity = hud.headline ? (hud.opacity * 0.9).toFixed(3) : '0';
    }
    if (pills) {
      pills.style.display = hud.showPills ? 'flex' : 'none';
      pills.style.opacity = hud.opacity.toFixed(3);
    }
    if (rankBar) {
      rankBar.style.display = hud.showRank ? 'inline-flex' : 'none';
      rankBar.style.opacity = hud.showRank ? hud.opacity.toFixed(3) : '0';
      const items = rankBar.children;
      for (let i = 0; i < 3; i++) {
        const m = MARBLES[hud.rank[i]];
        const el = items[i];
        if (el) {
          el.querySelector('.rank-orb').style.background = m.hex;
          el.querySelector('.rank-orb').style.color = m.hex;
          el.querySelector('.rank-label').textContent = m.name;
        }
      }
    }
    if (cta) {
      const showCta = hud.mode === 'winner';
      cta.style.display = showCta ? 'inline-flex' : 'none';
      cta.style.opacity = showCta ? smoothstep(T_FINISH + 0.25, T_FINISH + 0.55, t).toFixed(3) : '0';
    }
    if (stageBadge) {
      stageBadge.textContent = hud.stageLabel;
    }
    if (progressFill) {
      progressFill.style.width = `${(hud.progress * 100).toFixed(2)}%`;
    }
    if (slowmoFrame) {
      const sm = (1.0 - getSlowMoFactor(t)) / 0.66;
      slowmoFrame.style.opacity = clamp(sm, 0, 1).toFixed(3);
    }
    if (flashLayer) {
      const fHammer =
        t >= T_HAMMER_HIT_CYAN && t < T_HAMMER_HIT_CYAN + 0.18
          ? 0.12 * Math.exp(-(t - T_HAMMER_HIT_CYAN) * 18)
          : 0;
      const fWin =
        t >= T_FINISH && t < T_FINISH + 0.25
          ? 0.14 * Math.exp(-(t - T_FINISH) * 14)
          : 0;
      flashLayer.style.opacity = Math.max(fHammer, fWin).toFixed(3);
    }
  }

  // --- Core Deterministic Timeline Renderer ---
  function renderAtTime(tRaw) {
    const t = clamp(Number.isFinite(tRaw) ? tRaw : 0, 0, DURATION);

    // 1. Camera placement + dynamic Dutch roll
    const cam = getCameraState(t);
    camera.fov = cam.fov;
    camera.position.set(cam.pos.x, cam.pos.y, cam.pos.z);
    camera.up.set(Math.sin(cam.roll), Math.cos(cam.roll), 0);
    camera.lookAt(cam.target.x, cam.target.y, cam.target.z);
    camera.updateProjectionMatrix();

    // 2. Sky & animated neon track flow
    const winBoost = smoothstep(T_FINISH, T_FINISH + 0.6, t);
    skyUniforms.uTime.value = t;
    skyUniforms.uGoldBoost.value = winBoost;
    trackBedTex.offset.y = -t * 0.52;

    // 3. Launch Gate snaps decisively open at T_GATE_OPEN
    const gateOpen = easeOutCubic((t - T_GATE_OPEN) / 0.28);
    gateBar.position.y = lerp(0.56, 2.05, gateOpen);
    gateBar.rotation.x = lerp(0, -1.18, gateOpen);

    // 4. Overhead neon arches pulse brightly as marbles sweep beneath
    const packProg = clamp(t / T_CHUTE_END, 0, 1) * 0.67;
    for (const arch of archMeshes) {
      const dist = Math.abs(packProg - arch.p);
      const pulse = Math.exp(-dist * dist * 160);
      arch.mat.emissiveIntensity = 0.72 + pulse * 2.1;
    }

    // 5. Twin Swinging Brass Hammers
    const { leftAngle, rightAngle } = getHammerAngles(t);
    leftHammer.rotation.z = leftAngle;
    rightHammer.rotation.z = rightAngle;
    const hitFlash =
      t >= T_HAMMER_HIT_CYAN && t < T_HAMMER_HIT_CYAN + 0.45
        ? Math.exp(-(t - T_HAMMER_HIT_CYAN) * 10)
        : 0;
    hammerWarnMat.emissiveIntensity = 1.2 + Math.sin(t * 7.5) * 0.4 + hitFlash * 3.0;

    // 6. Reactive Plinko Pegs (glow in hitting marble's color + expanding ring!)
    for (let i = 0; i < pegObjects.length; i++) {
      const obj = pegObjects[i];
      let latestHit = null;
      for (let h = 0; h < PEG_HIT_EVENTS.length; h++) {
        const ev = PEG_HIT_EVENTS[h];
        if (ev.pegId === obj.peg.id && ev.time <= t && t - ev.time < 1.2) {
          latestHit = ev;
        }
      }
      if (latestHit) {
        const dt = t - latestHit.time;
        const glow = Math.exp(-dt * 4.2);
        const col = MARBLES[latestHit.marbleId].hex;
        obj.capMat.color.set(col);
        obj.capMat.emissive.set(col);
        obj.capMat.emissiveIntensity = 0.65 + glow * 3.1;
        const pop = 1.0 + 0.28 * Math.exp(-dt * 12);
        obj.group.scale.set(pop, 1.0, pop);

        const ringProgress = clamp(dt / 0.42, 0, 1);
        const ringScale = lerp(0.95, 2.55, easeOutCubic(ringProgress));
        obj.ring.scale.setScalar(ringScale);
        obj.ringMat.color.set(col);
        obj.ringMat.opacity = (1 - ringProgress) * 0.85;
      } else {
        obj.capMat.color.set('#4e638c');
        obj.capMat.emissive.set('#1e355d');
        obj.capMat.emissiveIntensity = 0.45;
        obj.group.scale.set(1, 1, 1);
        obj.ringMat.opacity = 0;
      }
    }

    // 7. Hero Marbles, Rolling Spin & Stateless Comet Ribbons
    let avgX = 0, avgY = 0, avgZ = 0;
    const states = [];
    for (const ent of marbleEntities) {
      const st = getMarbleState(ent.m.id, t);
      states.push(st);
      avgX += st.pos.x;
      avgY += st.pos.y;
      avgZ += st.pos.z;

      ent.mesh.position.set(st.pos.x, st.pos.y, st.pos.z);
      tmpAxis.set(st.spinAxis.x, st.spinAxis.y, st.spinAxis.z).normalize();
      ent.mesh.quaternion.setFromAxisAngle(tmpAxis, st.spinAngle);

      ent.aura.position.set(st.pos.x, st.pos.y, st.pos.z);
      const isWinnerLate = t >= T_FINISH && ent.m.id === WINNER_ID;
      ent.aura.scale.setScalar(MARBLE_RADIUS * (isWinnerLate ? 4.2 : 3.2));
      ent.spriteMat.opacity = isWinnerLate ? 0.42 : 0.24;

      // Rebuild tapered comet trail deterministically
      const trailDt = t >= T_SLOWMO_IN && t <= T_SLOWMO_OUT ? 0.011 : 0.017;
      const posArr = ent.trailGeo.attributes.position.array;
      const colArr = ent.trailGeo.attributes.color.array;
      camera.getWorldDirection(tmpCamDir);

      for (let i = 0; i <= trailCount; i++) {
        const sampleT = Math.max(0, t - i * trailDt);
        const sPos = getMarbleState(ent.m.id, sampleT).pos;
        const prevT = Math.max(0, sampleT - 0.01);
        const pNext = i === 0 ? st.pos : getMarbleState(ent.m.id, Math.min(t, sampleT + 0.015)).pos;

        tmpDir.set(pNext.x - sPos.x, pNext.y - sPos.y, pNext.z - sPos.z);
        if (tmpDir.lengthSq() < 1e-6) tmpDir.set(0, 1, 0);
        tmpDir.normalize();
        tmpRight.crossVectors(tmpDir, tmpCamDir).normalize();
        if (tmpRight.lengthSq() < 1e-4) tmpRight.set(1, 0, 0);

        const frac = 1 - i / trailCount;
        const halfW = MARBLE_RADIUS * 0.72 * frac * frac;
        const base = i * 6;

        posArr[base] = sPos.x + tmpRight.x * halfW;
        posArr[base + 1] = sPos.y + tmpRight.y * halfW;
        posArr[base + 2] = sPos.z + tmpRight.z * halfW;
        posArr[base + 3] = sPos.x - tmpRight.x * halfW;
        posArr[base + 4] = sPos.y - tmpRight.y * halfW;
        posArr[base + 5] = sPos.z - tmpRight.z * halfW;

        const fade = frac * frac * (t < 0.08 ? 0.1 : 1.0);
        colArr[base] = ent.baseColor.r * fade;
        colArr[base + 1] = ent.baseColor.g * fade;
        colArr[base + 2] = ent.baseColor.b * fade;
        colArr[base + 3] = ent.baseColor.r * fade;
        colArr[base + 4] = ent.baseColor.g * fade;
        colArr[base + 5] = ent.baseColor.b * fade;
      }
      ent.trailGeo.attributes.position.needsUpdate = true;
      ent.trailGeo.attributes.color.needsUpdate = true;
    }
    avgX /= 3;
    avgY /= 3;
    avgZ /= 3;

    // 8. Dynamic shadow-camera tracking keeps shadows tack-sharp at every elevation
    keyLight.position.set(avgX + 9.5, avgY + 14.5, avgZ + 12.5);
    keyLight.target.position.set(avgX, avgY - 1.5, avgZ);
    keyLight.target.updateMatrixWorld();

    packLight.position.set(avgX, avgY + 3.2, avgZ + 4.4);
    winLight.intensity = winBoost * 16 * (0.9 + 0.1 * Math.sin(t * 9.0));

    // 9. Finish Halo transforms into blazing molten gold on victory
    haloTicks.rotation.z = t * (t > T_SLOWMO_IN && t < T_SLOWMO_OUT ? 0.45 : 1.35);
    tmpColor.set('#00e5ff').lerp(new THREE.Color('#ffbe0b'), winBoost);
    haloNeonMat.color.copy(tmpColor);
    haloNeonMat.emissive.copy(tmpColor);
    haloNeonMat.emissiveIntensity = 1.25 + winBoost * 1.15 + Math.exp(-Math.pow((t - T_FINISH) * 5, 2)) * 1.1;
    haloFilmMat.color.copy(tmpColor);
    haloFilmMat.opacity =
      t < T_FINISH
        ? 0.05 + 0.02 * Math.sin(t * 6.0)
        : 0.16 * Math.exp(-(t - T_FINISH) * 3.5);

    // Winner light pillar rises dramatically (soft, never washes out title)
    pillarLightMat.opacity = winBoost * 0.065 * (0.85 + 0.15 * Math.sin(t * 6.5));
    podiumRings[WINNER_ID].glowMat.emissiveIntensity = 1.15 + winBoost * 1.5;

    // 10. Hammer Impact Sparks & Expanding Ring
    const hDt = t - T_HAMMER_HIT_CYAN;
    if (hDt >= 0 && hDt <= 0.85) {
      sparkMat.opacity = clamp(1 - hDt / 0.85, 0, 1);
      for (let i = 0; i < sparkCount; i++) {
        const d = sparkDirs[i];
        tmpPos.set(
          hammerHitPos.x + d.vx * hDt,
          hammerHitPos.y + d.vy * hDt - 4.9 * hDt * hDt,
          hammerHitPos.z + d.vz * hDt
        );
        tmpDir.set(d.vx, d.vy - 9.8 * hDt, d.vz).normalize();
        tmpQuat.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tmpDir);
        const sc = clamp(1 - hDt / 0.85, 0.1, 1.0);
        tmpScale.set(sc, sc, sc * 1.4);
        tmpMat.compose(tmpPos, tmpQuat, tmpScale);
        hammerSparks.setMatrixAt(i, tmpMat);
      }
      hammerSparks.visible = true;
      hammerSparks.instanceMatrix.needsUpdate = true;

      const rp = clamp(hDt / 0.45, 0, 1);
      hammerRing.position.set(hammerHitPos.x, hammerHitPos.y, hammerHitPos.z + 0.2);
      hammerRing.lookAt(camera.position);
      hammerRing.scale.setScalar(lerp(0.6, 5.2, easeOutCubic(rp)));
      hammerRingMat.opacity = (1 - rp) * 0.85;
    } else {
      hammerSparks.visible = false;
      hammerRingMat.opacity = 0;
    }

    // 11. Victory Shockwave Rings
    for (const r of finishRings) {
      const rDt = t - (T_FINISH + r.delay);
      if (rDt >= 0 && rDt <= 0.85) {
        const rp = rDt / 0.85;
        r.mesh.scale.setScalar(lerp(1.2, 6.2, easeOutCubic(rp)));
        r.mat.opacity = (1 - rp) * 0.52;
      } else {
        r.mat.opacity = 0;
      }
    }

    // 12. Victory Confetti Explosion (InstancedMesh, fully deterministic!)
    const cDt = t - T_FINISH;
    if (cDt >= 0) {
      confettiMesh.visible = true;
      for (let i = 0; i < confettiCount; i++) {
        const c = confettiData[i];
        // Air drag curve keeps confetti fluttering gently down over the podium
        const drag = (1 - Math.exp(-cDt * 1.55)) / 1.55;
        const flutter = Math.sin(cDt * 6.5 + i * 0.7) * 0.22;
        tmpPos.set(
          FINISH_HALO.x + c.vx * drag + flutter,
          FINISH_HALO.y + c.vy * drag - 2.35 * cDt * cDt * 0.42,
          FINISH_HALO.z + c.vz * drag + 1.95 * drag
        );
        if (tmpPos.y < 0.08) tmpPos.y = 0.08;
        tmpEuler.set(c.rx + c.vrx * cDt, c.ry + c.vry * cDt, c.rz + c.vrz * cDt);
        tmpQuat.setFromEuler(tmpEuler);
        const fadeOut = cDt > 1.35 ? clamp(1 - (cDt - 1.35) / 0.48, 0.25, 1) : 1;
        tmpScale.setScalar(c.scale * fadeOut);
        tmpMat.compose(tmpPos, tmpQuat, tmpScale);
        confettiMesh.setMatrixAt(i, tmpMat);
      }
      confettiMesh.instanceMatrix.needsUpdate = true;
    } else {
      confettiMesh.visible = false;
    }

    // 13. Floating Dust Motes
    const dArr = dustGeo.attributes.position.array;
    const dustTime = t < T_SLOWMO_IN ? t : T_SLOWMO_IN + (t - T_SLOWMO_IN) * 0.55;
    for (let i = 0; i < dustCount; i++) {
      const d = dustBase[i];
      dArr[i * 3] = d.x + Math.sin(dustTime * d.speed + d.phase) * d.amp;
      dArr[i * 3 + 1] = (d.y + dustTime * 0.32 * d.speed) % 32;
      dArr[i * 3 + 2] = d.z + Math.cos(dustTime * d.speed * 0.8 + d.phase) * d.amp;
    }
    dustGeo.attributes.position.needsUpdate = true;

    // 14. Render post-processed frame + update HUD overlay
    composer.render();
    updateHud(t);

    const hud = getHudState(t);
    return {
      time: Number(t.toFixed(4)),
      stage: hud.stageLabel,
      leader: MARBLES[hud.rank[0]].name,
      progress: hud.progress,
    };
  }

  function resize(w, h) {
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function dispose() {
    pmrem.dispose();
    envTex.dispose();
    renderer.dispose();
  }

  return { renderAtTime, resize, dispose, DURATION };
}
