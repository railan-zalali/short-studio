// 3D Indonesian Kitchen Cutaway, Hero 3 kg LPG "Gas Melon" Cylinder, Regulator,
// Refractive Water Pitcher & Glass, Custom Softbox PMREM Environment, Volumetric Gas Stream,
// Instance-Scattered Vapor/Embers/Dust, and Stylized Safe Combustion Wave.
import * as THREE from 'three';
import {
  createFloorTileTextures,
  createBacksplashTextures,
  createPlasterTextures,
  createWoodTextures,
  createCountertopTextures,
  createLpgBodyTextures,
  createBrushedSteelTextures,
  createGaugeDialTexture,
  createHoseTextures,
  createSoftPuffTexture,
  createScorchDecalTexture,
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

// Bake procedural Softbox Studio Environment Map via PMREMGenerator
export function buildSoftboxEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x526478);

  const makePanel = (w, h, color, intensity, pos, lookAt) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(...pos);
    m.lookAt(...lookAt);
    envScene.add(m);
  };

  // Huge warm overhead main softbox key
  makePanel(8, 5, 0xfff6e8, 2.8, [1.8, 5.2, 2.4], [0, 0.5, -0.5]);
  // Cool daylight kitchen window softbox (left)
  makePanel(5.5, 4.0, 0xbfe3ff, 2.2, [-6.0, 2.4, 0.5], [0, 0.8, -0.5]);
  // Crisp cyan-white back rim strip
  makePanel(7, 2.0, 0xd8f3ff, 1.9, [2.0, 3.0, -5.5], [0, 0.8, 0]);
  // Warm terracotta bounce floor
  makePanel(12, 12, 0x9b8672, 0.65, [0, -3.5, 0], [0, 1, 0]);
  // Soft warm right fill
  makePanel(4.5, 3.5, 0xffdfc2, 1.15, [6.0, 1.8, 1.2], [0, 0.8, -0.8]);

  const rt = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  return rt.texture;
}

// Build Volumetric LPG Gas Shader Material (animated fBM noise + Fresnel fade)
function createGasShaderMaterial(colorA = 0x3ce0ff, colorB = 0x8b6eff, opacity = 0.55) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: opacity },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
      uFlowSpeed: { value: 1.8 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec3 p = position;
        float wobble = sin(p.x * 5.0 + uTime * 2.4) * cos(p.z * 4.5 - uTime * 1.9) * 0.018;
        p.y += wobble * (0.4 + uv.y * 0.6);
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = viewMatrix * wp;
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uFlowSpeed;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.03;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 uvFlow = vec2(vUv.x * 2.8, vUv.y * 3.6 - uTime * uFlowSpeed);
        float n1 = fbm(uvFlow);
        float n2 = fbm(uvFlow * 1.9 + vec2(3.1, -uTime * uFlowSpeed * 0.6));
        float cloud = smoothstep(0.22, 0.85, n1 * 0.65 + n2 * 0.45);
        float edgeV = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
        float softCore = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 1.55);
        vec3 col = mix(uColorA, uColorB, n2 * 0.82);
        float alpha = cloud * edgeV * softCore * uOpacity;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

// Floor-hugging heavy LPG pool shader
function createGasPoolMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uSpread: { value: 0 }, // 0..1 radius expansion
      uOpacity: { value: 0 },
      uIgnite: { value: 0 }, // 0=cyan-violet vapor, 1=amber-orange ignition wave
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vPos;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec3 p = position;
        float r = length(p.xz - vec2(0.18, -1.08));
        p.y += sin(p.x * 3.6 + uTime * 1.8) * cos(p.z * 3.2 - uTime * 1.3) * 0.025;
        p.y += sin(r * 5.0 - uTime * 2.2) * 0.015;
        vPos = p;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vPos;
      uniform float uTime;
      uniform float uSpread;
      uniform float uOpacity;
      uniform float uIgnite;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.05; a *= 0.5; }
        return v;
      }

      void main() {
        vec2 orig = vPos.xz - vec2(0.18, -1.08);
        float dist = length(orig);
        float n = fbm(vPos.xz * 2.2 + vec2(uTime * 0.25, -uTime * 0.18));
        float n2 = fbm(vPos.xz * 4.4 - vec2(uTime * 0.35, uTime * 0.22));
        float maxR = mix(0.25, 2.35, uSpread);
        float radial = smoothstep(maxR, maxR - 0.55, dist + (n - 0.5) * 0.42);
        // Subtle glow near wall switch when spreading
        vec3 gasCol = mix(vec3(0.20, 0.85, 1.0), vec3(0.62, 0.42, 1.0), n2);
        vec3 fireCol = mix(vec3(1.0, 0.42, 0.08), vec3(1.0, 0.92, 0.45), smoothstep(0.35, 0.82, n));
        vec3 col = mix(gasCol, fireCol, uIgnite);
        float rim = smoothstep(maxR - 0.45, maxR - 0.08, dist) * (1.0 - smoothstep(maxR - 0.08, maxR + 0.05, dist));
        col += vec3(0.35, 0.92, 1.0) * rim * 0.45 * (1.0 - uIgnite);
        float alpha = radial * (0.42 + 0.58 * (n * 0.6 + n2 * 0.4)) * uOpacity;
        // Fade cleanly near far outer room edge
        alpha *= smoothstep(2.45, 1.85, dist);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

// Multi-layered Turbulent Combustion Wave Shader (organic billowing flames, ZERO hard dome rim!)
function createBlastDomeMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uPhase: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec2 vUv;
      varying vec3 vPos;
      uniform float uTime;
      uniform float uPhase;
      void main() {
        vUv = uv;
        vec3 p = position;
        float w1 = sin(p.x * 7.5 + uTime * 14.0 + uPhase) * cos(p.z * 6.8 - uTime * 11.5);
        float w2 = sin(p.y * 11.0 - uTime * 16.0 + p.x * 5.0) * 0.6;
        p += normal * (w1 * 0.075 + w2 * 0.055);
        // Flatten bottom slightly so combustion rolls naturally across floor!
        if (p.y < 0.0) p.y *= 0.25;
        vPos = p;
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec2 vUv;
      varying vec3 vPos;
      uniform float uTime;
      uniform float uIntensity;
      uniform float uPhase;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.52;
        for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.07; a *= 0.5; }
        return v;
      }

      void main() {
        vec2 uvT = vUv * vec2(7.0, 5.5) + vec2(uPhase * 1.7, -uTime * 3.8);
        float n = fbm(uvT) * 0.68 + fbm(uvT * 2.1 + uTime * 2.3) * 0.32;
        // Soft core fade so geometric sphere rim NEVER shows a crisp hard ring!
        float facing = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float softEdge = smoothstep(0.05, 0.72, facing) * (0.45 + 0.55 * smoothstep(0.20, 0.85, n));
        float verticalFade = smoothstep(-0.18, 0.12, vPos.y) * smoothstep(0.95, 0.25, vPos.y);
        vec3 core = vec3(1.0, 0.96, 0.72);
        vec3 mid = vec3(1.0, 0.46, 0.09);
        vec3 outer = vec3(0.82, 0.16, 0.03);
        vec3 col = mix(outer, mid, smoothstep(0.24, 0.62, n));
        col = mix(col, core, smoothstep(0.58, 0.92, n * (0.55 + 0.45 * facing)));
        float alpha = softEdge * verticalFade * smoothstep(0.18, 0.75, n) * uIntensity * 1.15;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * 1.4, alpha);
      }
    `,
  });
}

// Build Volumetric Morning Sunbeam Shaft Shader
function createSunbeamMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uOpacity: { value: 0.11 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      uniform float uOpacity;
      uniform float uTime;
      void main() {
        float fadeY = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.05, vUv.y);
        float edge = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 1.4);
        float shimmer = 0.85 + 0.15 * sin(vUv.x * 16.0 + uTime * 0.7);
        vec3 col = vec3(1.0, 0.91, 0.72);
        gl_FragColor = vec4(col, fadeY * edge * shimmer * uOpacity);
      }
    `,
  });
}

// Build complete Indonesian Kitchen Cutaway + Props + Practical Lights
export function buildKitchenEnvironment(scene) {
  const root = new THREE.Group();
  scene.add(root);

  const floorTex = createFloorTileTextures(5, 4);
  const backTex = createBacksplashTextures(4, 2);
  const plasterTex = createPlasterTextures(2.5, 1.8);
  const woodTex = createWoodTextures(1.4, 1.4);
  const counterTex = createCountertopTextures(3.0, 1.0);
  const steelTex = createBrushedSteelTextures(2, 2);

  // Floor (tiled ceramic with bump & roughness variation)
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex.map,
    bumpMap: floorTex.bumpMap,
    bumpScale: 0.018,
    roughnessMap: floorTex.roughnessMap,
    roughness: 0.72,
    metalness: 0.04,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 6.2), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0.2, 0, -0.1);
  floor.receiveShadow = true;
  root.add(floor);

  // Subtle floor scorch decal (hidden initially, fades in post-blast!)
  const scorchMat = new THREE.MeshBasicMaterial({
    map: createScorchDecalTexture(),
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const scorchFloor = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.1), scorchMat);
  scorchFloor.rotation.x = -Math.PI / 2;
  scorchFloor.position.set(0.65, 0.004, -0.88);
  root.add(scorchFloor);

  // Plaster walls material
  const wallMat = new THREE.MeshStandardMaterial({
    map: plasterTex.map,
    bumpMap: plasterTex.bumpMap,
    bumpScale: 0.012,
    roughnessMap: plasterTex.roughnessMap,
    roughness: 0.9,
    metalness: 0.0,
  });

  // Back wall (Z = -1.60)
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.0), wallMat);
  backWall.position.set(0.25, 1.5, -1.60);
  backWall.receiveShadow = true;
  root.add(backWall);

  // Wall scorch decal near light switch (appears post-blast)
  const wallScorchMat = new THREE.MeshBasicMaterial({
    map: createScorchDecalTexture(),
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const scorchWall = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), wallScorchMat);
  scorchWall.position.set(1.18, 0.72, -1.586);
  root.add(scorchWall);

  // Baseboard trim (keeps corner grounded & crisp)
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x8d867c, roughness: 0.65, metalness: 0.05 });
  const backBase = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.11, 0.03), trimMat);
  backBase.position.set(0.25, 0.055, -1.585);
  backBase.receiveShadow = true;
  root.add(backBase);

  // Right return wall (X = +1.76) — makes corner feel like a real closed kitchen!
  const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 3.0), wallMat);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(1.76, 1.5, 0.40);
  rightWall.receiveShadow = true;
  root.add(rightWall);

  const rightBase = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.11, 4.0), trimMat);
  rightBase.position.set(1.745, 0.055, 0.40);
  root.add(rightBase);

  // Left return wall with Daylight Window cutout (X = -2.05) — constructed around opening
  const leftBack = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.0, 1.05), wallMat);
  leftBack.position.set(-2.05, 1.5, -1.08);
  leftBack.receiveShadow = true;
  root.add(leftBack);
  const leftFront = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.0, 2.2), wallMat);
  leftFront.position.set(-2.05, 1.5, 1.60);
  leftFront.receiveShadow = true;
  root.add(leftFront);
  const leftBot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.25, 1.15), wallMat);
  leftBot.position.set(-2.05, 0.625, -0.04);
  root.add(leftBot);
  const leftTop = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.65, 1.15), wallMat);
  leftTop.position.set(-2.05, 2.675, -0.04);
  root.add(leftTop);

  // Daylight Window Frame + Refractive Glass Panes (ior 1.5!)
  const winFrameMat = new THREE.MeshStandardMaterial({ color: 0xf4f1eb, roughness: 0.42, metalness: 0.05 });
  const winGroup = new THREE.Group();
  winGroup.position.set(-2.02, 1.80, -0.04);
  root.add(winGroup);
  // Sky panel outside window
  const skyPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.4),
    new THREE.MeshBasicMaterial({ color: 0xbde2ff })
  );
  skyPanel.rotation.y = Math.PI / 2;
  skyPanel.position.set(-0.22, 0.05, 0);
  winGroup.add(skyPanel);
  // Outer frame bars
  const fw = 1.08, fh = 1.10;
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, fw + 0.08), winFrameMat);
  topBar.position.set(0, fh / 2, 0);
  const botBar = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.06, fw + 0.12), winFrameMat);
  botBar.position.set(0.02, -fh / 2, 0);
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.16, fh, 0.06), winFrameMat);
  sideL.position.set(0, 0, -fw / 2);
  const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.16, fh, 0.06), winFrameMat);
  sideR.position.set(0, 0, fw / 2);
  const mulV = new THREE.Mesh(new THREE.BoxGeometry(0.05, fh - 0.06, 0.035), winFrameMat);
  const mulH = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, fw - 0.06), winFrameMat);
  winGroup.add(topBar, botBar, sideL, sideR, mulV, mulH);
  // Hinged clear refractive glass window pane (opens slightly during ventilation loop!)
  const winPaneMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6f4ff,
    transmission: 0.90,
    ior: 1.5,
    thickness: 0.02,
    roughness: 0.06,
    transparent: true,
    opacity: 0.92,
  });
  const winPanePivot = new THREE.Group();
  winPanePivot.position.set(0.02, 0, -fw / 2 + 0.04);
  const winPane = new THREE.Mesh(new THREE.BoxGeometry(0.014, fh - 0.10, fw - 0.10), winPaneMat);
  winPane.position.set(0, 0, (fw - 0.10) / 2);
  winPanePivot.add(winPane);
  winGroup.add(winPanePivot);

  // Volumetric Morning Sunbeam streaming diagonally from the window
  const sunbeamMat = createSunbeamMaterial();
  const sunbeamGeo = new THREE.CylinderGeometry(0.45, 1.35, 3.6, 28, 1, true);
  const sunbeam = new THREE.Mesh(sunbeamGeo, sunbeamMat);
  sunbeam.position.set(-0.52, 1.18, -0.45);
  sunbeam.rotation.z = Math.PI * 0.30;
  sunbeam.rotation.y = -0.22;
  root.add(sunbeam);

  // Ventilation Louvre Grille high on right wall (shows safety message visually!)
  const ventGroup = new THREE.Group();
  ventGroup.position.set(1.735, 2.02, -0.78);
  const ventFrame = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.62), winFrameMat);
  ventGroup.add(ventFrame);
  const ventDark = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.26, 0.54),
    new THREE.MeshBasicMaterial({ color: 0x5c7f99 })
  );
  ventGroup.add(ventDark);
  for (let i = -2; i <= 2; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.025, 0.54), winFrameMat);
    slat.position.set(-0.01, i * 0.048, 0);
    slat.rotation.z = 0.45;
    ventGroup.add(slat);
  }
  root.add(ventGroup);

  // Subway Ceramic Tile Backsplash (behind counter)
  const backMat = new THREE.MeshStandardMaterial({
    map: backTex.map,
    bumpMap: backTex.bumpMap,
    bumpScale: 0.015,
    roughnessMap: backTex.roughnessMap,
    roughness: 0.38,
    metalness: 0.04,
  });
  const backsplash = new THREE.Mesh(new THREE.PlaneGeometry(3.10, 0.82), backMat);
  backsplash.position.set(-0.42, 1.29, -1.585);
  backsplash.receiveShadow = true;
  root.add(backsplash);

  // Subtle decorative ceiling lip (top of cutaway so frame feels warm & enclosed)
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.08, 3.6), wallMat);
  ceiling.position.set(-0.2, 2.94, 0.15);
  root.add(ceiling);

  // Lower Kitchen Cabinet (Left closed wood doors; RIGHT side open alcove for 3 kg LPG!)
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTex.map,
    bumpMap: woodTex.bumpMap,
    bumpScale: 0.016,
    roughnessMap: woodTex.roughnessMap,
    roughness: 0.58,
    metalness: 0.02,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c432d, roughness: 0.72, metalness: 0.02 });

  const cabBody = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.84, 0.64), woodMat);
  cabBody.position.set(-1.12, 0.42, -1.27);
  cabBody.castShadow = true;
  cabBody.receiveShadow = true;
  root.add(cabBody);

  // Two cabinet door fronts + metal handles
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a94d, roughness: 0.28, metalness: 0.86 });
  for (const dx of [-1.48, -0.76]) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.74, 0.03), woodMat);
    door.position.set(dx, 0.44, -0.94);
    door.castShadow = true;
    root.add(door);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.14, 12), brassMat);
    handle.position.set(dx < -1.1 ? dx + 0.24 : dx - 0.24, 0.55, -0.91);
    root.add(handle);
  }

  // Sleek recessed countertop support leg (keeps sightline 100% open between LPG cylinder & wall switch!)
  const alcoveEnd = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.84, 0.14), woodMat);
  alcoveEnd.position.set(0.64, 0.42, -1.52);
  alcoveEnd.castShadow = true;
  alcoveEnd.receiveShadow = true;
  root.add(alcoveEnd);

  // Dark recess panel inside back of alcove to pop the bright lime-green cylinder!
  const toeKick = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, 0.04), darkWoodMat);
  toeKick.position.set(-1.12, 0.04, -0.96);
  root.add(toeKick);

  // Terrazzo Granite Countertop (spans over cabinet & open LPG alcove!)
  const counterMat = new THREE.MeshStandardMaterial({
    map: counterTex.map,
    bumpMap: counterTex.bumpMap,
    bumpScale: 0.01,
    roughnessMap: counterTex.roughnessMap,
    roughness: 0.34,
    metalness: 0.06,
  });
  const countertop = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.055, 0.72), counterMat);
  countertop.position.set(-0.62, 0.87, -1.24);
  countertop.castShadow = true;
  countertop.receiveShadow = true;
  root.add(countertop);

  // Upper Wall Cabinet + Practical Under-Cabinet LED Strip Light!
  const upperCab = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.66, 0.38), woodMat);
  upperCab.position.set(-0.22, 2.04, -1.40);
  upperCab.castShadow = true;
  upperCab.receiveShadow = true;
  root.add(upperCab);

  // Subtle tiltable cabinet door (pops slightly askew right after blast, resets in loop!)
  const upperDoor = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.58, 0.03), woodMat);
  upperDoor.position.set(0.22, 2.04, -1.20);
  upperDoor.castShadow = true;
  root.add(upperDoor);
  const upperDoorL = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.58, 0.03), woodMat);
  upperDoorL.position.set(-0.62, 2.04, -1.20);
  upperDoorL.castShadow = true;
  root.add(upperDoorL);

  const ledBar = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 0.022, 0.06),
    new THREE.MeshBasicMaterial({ color: 0xffeec9 })
  );
  ledBar.position.set(-0.22, 1.70, -1.36);
  root.add(ledBar);

  const underCabLight = new THREE.PointLight(0xffe1a8, 2.2, 4.2, 1.6);
  underCabLight.position.set(-0.18, 1.62, -1.16);
  root.add(underCabLight);

  // Overhead Warm Pendant Lamp (Practical light!)
  const pendantCord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.008, 0.62, 8),
    new THREE.MeshStandardMaterial({ color: 0x2c3035, roughness: 0.7 })
  );
  pendantCord.position.set(0.18, 2.64, -0.58);
  root.add(pendantCord);

  const shadeMat = new THREE.MeshStandardMaterial({ color: 0x3f544f, roughness: 0.42, metalness: 0.35, side: THREE.DoubleSide });
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.16, 28, 1, true), shadeMat);
  shade.position.set(0.18, 2.28, -0.58);
  shade.castShadow = true;
  root.add(shade);

  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff3cf,
    emissive: 0xffd07a,
    emissiveIntensity: 2.4,
    roughness: 0.15,
  });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 16), bulbMat);
  bulb.position.set(0.18, 2.21, -0.58);
  root.add(bulb);

  const pendantLight = new THREE.PointLight(0xffdca0, 4.2, 7.5, 1.5);
  pendantLight.position.set(0.18, 2.10, -0.55);
  root.add(pendantLight);

  // Stainless Steel 2-Burner Gas Stove on Countertop
  const steelMat = new THREE.MeshStandardMaterial({
    map: steelTex.map,
    bumpMap: steelTex.bumpMap,
    bumpScale: 0.008,
    roughnessMap: steelTex.roughnessMap,
    roughness: 0.32,
    metalness: 0.86,
  });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2f343a, roughness: 0.78, metalness: 0.55 });

  const stoveGroup = new THREE.Group();
  stoveGroup.position.set(-0.56, 0.90, -1.24);
  root.add(stoveGroup);

  const stoveBody = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.078, 0.44), steelMat);
  stoveBody.position.set(0, 0.039, 0);
  stoveBody.castShadow = true;
  stoveBody.receiveShadow = true;
  stoveGroup.add(stoveBody);

  // Front fascia panel & 2 burner knobs
  const fascia = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 0.078, 0.025),
    new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.38, metalness: 0.65 })
  );
  fascia.position.set(0, 0.039, 0.225);
  stoveGroup.add(fascia);
  for (const kx of [-0.20, 0.20]) {
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.028, 20), ironMat);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(kx, 0.038, 0.245);
    stoveGroup.add(knob);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.044, 0.012), new THREE.MeshStandardMaterial({ color: 0xccd4dc, roughness: 0.3 }));
    bar.position.set(kx, 0.038, 0.258);
    stoveGroup.add(bar);
  }

  // Two burners + cast iron grates
  for (const bx of [-0.22, 0.22]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.008, 10, 28), ironMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(bx, 0.095, -0.02);
    stoveGroup.add(ring);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.052, 0.022, 20), brassMat);
    cap.position.set(bx, 0.088, -0.02);
    stoveGroup.add(cap);
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + Math.PI / 4;
      const prong = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.016, 0.075), ironMat);
      prong.position.set(bx + Math.cos(a) * 0.08, 0.098, -0.02 + Math.sin(a) * 0.08);
      prong.rotation.y = -a + Math.PI / 2;
      stoveGroup.add(prong);
    }
  }

  // Stainless Steel Cooking Pot on Left Burner (adds authentic Indonesian kitchen grounding!)
  const potGroup = new THREE.Group();
  potGroup.position.set(-0.78, 0.998, -1.26);
  const potBody = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.11, 0.14, 32), steelMat);
  potBody.position.y = 0.07;
  potBody.castShadow = true;
  const potLid = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.122, 0.018, 32), steelMat);
  potLid.position.y = 0.148;
  const potKnob = new THREE.Mesh(new THREE.SphereGeometry(0.02, 16, 12), ironMat);
  potKnob.position.y = 0.172;
  potGroup.add(potBody, potLid, potKnob);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.007, 8, 16, Math.PI), ironMat);
    ear.position.set(s * 0.118, 0.105, 0);
    ear.rotation.z = s > 0 ? -Math.PI / 2 : Math.PI / 2;
    potGroup.add(ear);
  }
  root.add(potGroup);

  // REFRACTIVE WATER PITCHER & DRINKING GLASS (Mandatory Water Refraction effect!)
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transmission: 0.95,
    ior: 1.50,
    thickness: 0.035,
    roughness: 0.04,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 1.0,
  });
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0xc8f0ff,
    transmission: 0.92,
    ior: 1.333,
    thickness: 0.16,
    roughness: 0.05,
    metalness: 0.0,
    attenuationColor: new THREE.Color(0x6fd0f0),
    attenuationDistance: 0.45,
    transparent: true,
  });

  // Glass Water Pitcher on Countertop right above the LPG cylinder!
  const pitcherGroup = new THREE.Group();
  pitcherGroup.position.set(0.18, 0.898, -1.24);
  const pOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.082, 0.23, 28, 1, true), glassMat);
  pOuter.position.y = 0.115;
  const pBase = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.018, 28), glassMat);
  pBase.position.y = 0.009;
  const pWater = new THREE.Mesh(new THREE.CylinderGeometry(0.067, 0.076, 0.16, 28), waterMat);
  pWater.position.y = 0.095;
  const pRim = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.006, 10, 28), glassMat);
  pRim.rotation.x = Math.PI / 2;
  pRim.position.y = 0.23;
  const pHandle = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.009, 10, 20, Math.PI * 1.1), glassMat);
  pHandle.position.set(0.078, 0.125, 0);
  pHandle.rotation.z = -Math.PI * 0.52;
  pitcherGroup.add(pOuter, pBase, pWater, pRim, pHandle);
  root.add(pitcherGroup);

  // Drinking Glass with water beside pitcher
  const cupGroup = new THREE.Group();
  cupGroup.position.set(0.42, 0.898, -1.16);
  const cOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.12, 24, 1, true), glassMat);
  cOuter.position.y = 0.06;
  const cBase = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.012, 24), glassMat);
  cBase.position.y = 0.006;
  const cWater = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.033, 0.082, 24), waterMat);
  cWater.position.y = 0.051;
  cupGroup.add(cOuter, cBase, cWater);
  root.add(cupGroup);

  // Small ceramic bowl + folded green dish cloth on far left counter (lived-in Indonesian kitchen!)
  const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xf0ece3, roughness: 0.22, metalness: 0.04 });
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.085, 24, 14, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), ceramicMat);
  bowl.position.set(-1.32, 0.985, -1.24);
  bowl.castShadow = true;
  root.add(bowl);

  // Wall-Mounted Light Switch (Hero Ignition Source! Detailed faceplate + conduit + rocker + spark arc!)
  const switchGroup = new THREE.Group();
  switchGroup.position.set(1.18, 0.72, -1.585);
  root.add(switchGroup);

  // Realistic vertical electrical conduit pipe entering top of switch
  const conduit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 2.2, 10),
    new THREE.MeshStandardMaterial({ color: 0xb0aca2, roughness: 0.55, metalness: 0.15 })
  );
  conduit.position.set(0, 1.18, -0.005);
  switchGroup.add(conduit);

  const plateMat = new THREE.MeshStandardMaterial({ color: 0xd8d3c8, roughness: 0.34, metalness: 0.08 });
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.21, 0.032), plateMat);
  plate.castShadow = true;
  switchGroup.add(plate);

  const innerFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.13, 0.155, 0.028),
    new THREE.MeshStandardMaterial({ color: 0x626a74, roughness: 0.45, metalness: 0.2 })
  );
  innerFrame.position.z = 0.008;
  switchGroup.add(innerFrame);

  // Inner switch recess (dark cavity where electric arc visibly jumps!)
  const cavity = new THREE.Mesh(
    new THREE.BoxGeometry(0.084, 0.112, 0.024),
    new THREE.MeshBasicMaterial({ color: 0x10151c })
  );
  cavity.position.z = 0.013;
  switchGroup.add(cavity);

  // Rocker toggle button (animates flicking ON!)
  const rocker = new THREE.Mesh(
    new THREE.BoxGeometry(0.068, 0.096, 0.026),
    new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.28, metalness: 0.04 })
  );
  rocker.position.set(0, 0, 0.026);
  rocker.rotation.x = 0.18;
  switchGroup.add(rocker);

  // Subtle red LED pilot indicator dot on switch plate so eye spots it quickly
  const swDot = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, 0.009, 0.006),
    new THREE.MeshBasicMaterial({ color: 0xff4b4b })
  );
  swDot.position.set(0, 0.078, 0.019);
  switchGroup.add(swDot);

  // Electric arc flash inside switch + PointLight (controlled so it NEVER whites out screen!)
  const arcMat = new THREE.MeshBasicMaterial({
    color: 0x6ae8ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const arcSphere = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 16), arcMat);
  arcSphere.position.set(0, 0.005, 0.048);
  switchGroup.add(arcSphere);

  // Razor-sharp electric bolt filaments inside switch
  const sparkLines = new THREE.Group();
  sparkLines.position.set(0, 0.005, 0.052);
  const boltMat = new THREE.MeshBasicMaterial({ color: 0xdffaff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending });
  for (let i = 0; i < 8; i++) {
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0045, 0.09 + (i % 3) * 0.045, 6), boltMat);
    bolt.rotation.z = (i / 8) * Math.PI * 2 + 0.22;
    bolt.rotation.x = (i % 3 - 1) * 0.35;
    sparkLines.add(bolt);
  }
  switchGroup.add(sparkLines);

  const switchArcLight = new THREE.PointLight(0x88e8ff, 0, 3.8, 1.4);
  switchArcLight.position.set(1.18, 0.72, -1.42);
  root.add(switchArcLight);

  // Hero Blast Practical PointLight (sweeps amber across kitchen!)
  const blastLight = new THREE.PointLight(0xff8c2b, 0, 9.0, 1.3);
  blastLight.position.set(0.85, 0.55, -1.15);
  root.add(blastLight);

  // Multi-lobe Turbulent Volumetric Combustion Wave (3 staggered billowing fire lobes rolling across floor!)
  const blastDomeMat = createBlastDomeMaterial();
  const blastDome = new THREE.Group();
  blastDome.position.set(0.92, 0.34, -1.16);
  const bLobe1 = new THREE.Mesh(new THREE.SphereGeometry(0.76, 36, 28), blastDomeMat);
  bLobe1.scale.set(1.15, 0.58, 0.92);
  const blastDomeMat2 = createBlastDomeMaterial();
  blastDomeMat2.uniforms.uPhase.value = 2.4;
  const bLobe2 = new THREE.Mesh(new THREE.SphereGeometry(0.58, 28, 22), blastDomeMat2);
  bLobe2.position.set(-0.36, -0.05, 0.20);
  bLobe2.scale.set(1.25, 0.48, 0.95);
  const blastDomeMat3 = createBlastDomeMaterial();
  blastDomeMat3.uniforms.uPhase.value = 4.9;
  const bLobe3 = new THREE.Mesh(new THREE.SphereGeometry(0.46, 28, 22), blastDomeMat3);
  bLobe3.position.set(0.22, 0.16, -0.14);
  bLobe3.scale.set(0.92, 0.72, 0.85);
  blastDome.add(bLobe1, bLobe2, bLobe3);
  root.add(blastDome);

  // Floor Heavy-Gas Pool Shader Plane
  const gasPoolMat = createGasPoolMaterial();
  const gasPool = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 3.2, 48, 36), gasPoolMat);
  gasPool.rotation.x = -Math.PI / 2;
  gasPool.position.set(0.18, 0.055, -0.78);
  root.add(gasPool);

  // Second elevated translucent vapor layer so gas has rich 3D thickness (~0.24 m deep!)
  const gasPoolTopMat = createGasPoolMaterial();
  const gasPoolTop = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.7, 36, 28), gasPoolTopMat);
  gasPoolTop.rotation.x = -Math.PI / 2;
  gasPoolTop.position.set(0.24, 0.21, -0.82);
  root.add(gasPoolTop);

  // Low vertical gas sheet climbing subtly near wall switch to visibly touch ignition spark!
  const wallMistMat = createGasShaderMaterial(0x3be0ff, 0x906aff, 0.0);
  const wallMist = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.88), wallMistMat);
  wallMist.position.set(1.04, 0.44, -1.50);
  root.add(wallMist);

  return {
    root,
    scorchMat,
    wallScorchMat,
    sunbeamMat,
    winPanePivot,
    upperDoor,
    upperDoorL,
    potGroup,
    pendantLight,
    underCabLight,
    switchGroup,
    rocker,
    arcMat,
    boltMat,
    switchArcLight,
    blastLight,
    blastDome,
    blastDomeMat,
    blastDomeMat2,
    blastDomeMat3,
    gasPoolMat,
    gasPoolTopMat,
    wallMistMat,
    pWater,
  };
}

// Build Iconic Indonesian 3 kg LPG "Gas Melon" Cylinder with X-Ray Shell, Pressure Core, Valve, Regulator & Hose
export function buildLpgHeroAssembly(scene) {
  const group = new THREE.Group();
  // Grounded right inside open kitchen alcove on tiled floor!
  group.position.set(0.18, 0.0, -1.04);
  scene.add(group);

  const lpgTex = createLpgBodyTextures();
  const steelMat = new THREE.MeshStandardMaterial({
    map: lpgTex.map,
    bumpMap: lpgTex.bumpMap,
    bumpScale: 0.009,
    roughnessMap: lpgTex.roughnessMap,
    roughness: 0.56,
    metalness: 0.28,
    side: THREE.DoubleSide,
  });

  // Hero cylindrical-spherical "Melon" lathe profile (total body Y: 0.045 .. 0.405, radius 0.165m)
  const pts = [
    new THREE.Vector2(0.0, 0.046),
    new THREE.Vector2(0.095, 0.048),
    new THREE.Vector2(0.145, 0.072),
    new THREE.Vector2(0.164, 0.118),
    new THREE.Vector2(0.166, 0.210),
    new THREE.Vector2(0.166, 0.275),
    new THREE.Vector2(0.158, 0.328),
    new THREE.Vector2(0.128, 0.368),
    new THREE.Vector2(0.076, 0.392),
    new THREE.Vector2(0.036, 0.398),
  ];

  // Front half-shell + Back half-shell so we can diegetically slice open the front for X-Ray!
  const shellFullGeo = new THREE.LatheGeometry(pts, 48, 0, Math.PI * 2);
  const shellFull = new THREE.Mesh(shellFullGeo, steelMat);
  shellFull.castShadow = true;
  shellFull.receiveShadow = true;
  shellFull.rotation.y = Math.PI * 0.5;
  group.add(shellFull);

  // Back cutaway shell (visible when X-Ray slice opens!)
  const cutMat = new THREE.MeshStandardMaterial({
    map: lpgTex.map,
    bumpMap: lpgTex.bumpMap,
    bumpScale: 0.009,
    roughnessMap: lpgTex.roughnessMap,
    roughness: 0.56,
    metalness: 0.32,
    side: THREE.DoubleSide,
  });
  const backPts = pts.slice();
  // Proper front/back material split so text NEVER mirrors inside the cutaway!
  const shellCut = new THREE.Mesh(
    new THREE.LatheGeometry(backPts, 40, Math.PI * 0.08, Math.PI * 1.18),
    new THREE.MeshStandardMaterial({
      map: lpgTex.map,
      bumpMap: lpgTex.bumpMap,
      bumpScale: 0.009,
      roughnessMap: lpgTex.roughnessMap,
      roughness: 0.44,
      metalness: 0.35,
      side: THREE.FrontSide,
    })
  );
  shellCut.rotation.y = Math.PI * 0.5;
  shellCut.visible = false;
  shellCut.castShadow = true;
  group.add(shellCut);

  // Dark machined solid steel INNER liner visible inside X-Ray cutaway (looks like thick 2mm real steel!)
  const innerWall = new THREE.Mesh(
    new THREE.LatheGeometry(backPts.map((p) => new THREE.Vector2(p.x * 0.94, p.y)), 40, Math.PI * 0.08, Math.PI * 1.18),
    new THREE.MeshStandardMaterial({
      color: 0x26323e,
      roughness: 0.48,
      metalness: 0.78,
      side: THREE.BackSide,
    })
  );
  innerWall.rotation.y = Math.PI * 0.5;
  innerWall.visible = false;
  group.add(innerWall);

  // Bright machined steel cut-wall rim highlighting the ~2 mm SNI steel wall thickness
  const rimEdgeMat = new THREE.MeshBasicMaterial({ color: 0xffd147, transparent: true, opacity: 0.0 });
  const innerRim = new THREE.Mesh(new THREE.TorusGeometry(0.164, 0.007, 10, 48), rimEdgeMat);
  innerRim.rotation.x = Math.PI / 2;
  innerRim.position.y = 0.22;
  group.add(innerRim);

  // Inner pressurized LPG gas core (glowing translucent volume shown during X-Ray SNI burst beat!)
  const coreMat = createGasShaderMaterial(0x38e8ff, 0xffd147, 0.0);
  const innerPts = pts.map((p) => new THREE.Vector2(p.x * 0.88, p.y + (0.22 - p.y) * 0.06));
  const gasCore = new THREE.Mesh(new THREE.LatheGeometry(innerPts, 32), coreMat);
  gasCore.visible = false;
  group.add(gasCore);

  // Bottom foot ring (slightly darker green matte metal resting firmly on Y = 0!)
  const footMat = new THREE.MeshStandardMaterial({ color: 0x3b7228, roughness: 0.65, metalness: 0.35 });
  const footRing = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.128, 0.056, 36, 1, true), footMat);
  footRing.material.side = THREE.DoubleSide;
  footRing.position.y = 0.028;
  footRing.castShadow = true;
  footRing.receiveShadow = true;
  group.add(footRing);

  const footLip = new THREE.Mesh(new THREE.TorusGeometry(0.126, 0.008, 8, 36), footMat);
  footLip.rotation.x = Math.PI / 2;
  footLip.position.y = 0.008;
  group.add(footLip);

  // Top Protective Collar Ring ("Pegangan Tabung Melon") with realistic carry cutouts
  const collarGroup = new THREE.Group();
  collarGroup.position.y = 0.398;
  const collarMat = new THREE.MeshStandardMaterial({ color: 0x579e36, roughness: 0.48, metalness: 0.32 });
  for (let i = 0; i < 3; i++) {
    const startA = (i * Math.PI * 2) / 3 + 0.16;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.102, 0.072, 16, 1, true, startA, Math.PI * 0.46), collarMat);
    seg.material.side = THREE.DoubleSide;
    seg.position.y = 0.036;
    seg.castShadow = true;
    collarGroup.add(seg);
  }
  const topCollarLip = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.011, 10, 36), collarMat);
  topCollarLip.rotation.x = Math.PI / 2;
  topCollarLip.position.y = 0.074;
  topCollarLip.castShadow = true;
  collarGroup.add(topCollarLip);
  group.add(collarGroup);

  // Brass Valve Neck
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9af4c, roughness: 0.25, metalness: 0.90 });
  const valveNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.056, 20), brassMat);
  valveNeck.position.y = 0.422;
  valveNeck.castShadow = true;
  group.add(valveNeck);

  // Clip-On Regulator (classic Indonesian metallic blue body + red switch lever + real GLASS pressure gauge!)
  const regGroup = new THREE.Group();
  regGroup.position.set(0.0, 0.456, 0.0);
  group.add(regGroup);

  const regBlueMat = new THREE.MeshStandardMaterial({ color: 0x2a6ba8, roughness: 0.32, metalness: 0.65 });
  const regBody = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.042, 0.050, 24), regBlueMat);
  regBody.castShadow = true;
  regGroup.add(regBody);

  const regKnob = new THREE.Mesh(
    new THREE.BoxGeometry(0.058, 0.018, 0.016),
    new THREE.MeshStandardMaterial({ color: 0xdf3b2f, roughness: 0.36, metalness: 0.15 })
  );
  regKnob.position.set(0, 0.012, 0.042);
  regGroup.add(regKnob);

  // Pressure Gauge with dial + refractive glass lens!
  const gaugeGroup = new THREE.Group();
  gaugeGroup.position.set(0, 0.054, 0.015);
  gaugeGroup.rotation.x = 0.42;
  const gBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.016, 24), brassMat);
  gBezel.rotation.x = Math.PI / 2;
  const gDial = new THREE.Mesh(
    new THREE.CircleGeometry(0.022, 24),
    new THREE.MeshBasicMaterial({ map: createGaugeDialTexture() })
  );
  gDial.position.z = 0.0085;
  const gGlass = new THREE.Mesh(
    new THREE.CircleGeometry(0.0225, 24),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transmission: 0.92,
      ior: 1.5,
      thickness: 0.008,
      roughness: 0.05,
      transparent: true,
    })
  );
  gGlass.position.z = 0.011;
  gaugeGroup.add(gBezel, gDial, gGlass);
  regGroup.add(gaugeGroup);

  // Hose nozzle + animated leak warning halo ring
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.052, 16), brassMat);
  nozzle.rotation.z = Math.PI / 2;
  nozzle.position.set(-0.056, -0.002, 0);
  regGroup.add(nozzle);

  const leakRingMat = new THREE.MeshBasicMaterial({
    color: 0xff4b4b,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const leakRing = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.006, 10, 28), leakRingMat);
  leakRing.rotation.y = Math.PI / 2;
  leakRing.position.set(-0.068, -0.002, 0);
  regGroup.add(leakRing);

  // Braided Orange LPG Rubber Hose connecting Regulator (-0.08, 0.454, 0 local) -> Stove Inlet
  const hoseTex = createHoseTextures();
  const hoseMat = new THREE.MeshStandardMaterial({
    map: hoseTex.map,
    bumpMap: hoseTex.bumpMap,
    bumpScale: 0.014,
    roughness: 0.72,
    metalness: 0.08,
  });
  const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.072, 0.454, 0.0),
    new THREE.Vector3(-0.20, 0.445, -0.06),
    new THREE.Vector3(-0.34, 0.49, -0.24),
    new THREE.Vector3(-0.38, 0.76, -0.32),
    new THREE.Vector3(-0.46, 0.92, -0.34),
    new THREE.Vector3(-0.58, 0.935, -0.28),
  ]);
  const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 44, 0.014, 12, false), hoseMat);
  hose.castShadow = true;
  group.add(hose);

  // Volumetric Heavy-Gas Downward Stream (leaking out of nozzle & falling straight to floor!)
  const leakStreamMat = createGasShaderMaterial(0x45e8ff, 0x9b70ff, 0.0);
  const leakCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.075, 0.450, 0.02),
    new THREE.Vector3(-0.15, 0.34, 0.08),
    new THREE.Vector3(-0.18, 0.16, 0.14),
    new THREE.Vector3(-0.06, 0.05, 0.24),
    new THREE.Vector3(0.45, 0.04, 0.18),
  ]);
  const leakStream = new THREE.Mesh(new THREE.TubeGeometry(leakCurve, 40, 0.072, 16, false), leakStreamMat);
  group.add(leakStream);

  // Secondary wider misty waterfall veil dropping down around cylinder base
  const veilMat = createGasShaderMaterial(0x3ad8ff, 0x8a64ff, 0.0);
  const veil = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.19, 0.44, 24, 1, true), veilMat);
  veil.position.set(-0.11, 0.24, 0.06);
  veil.rotation.z = -0.18;
  group.add(veil);

  // Soft contact shadow decal underneath intact cylinder (makes it feel razor-grounded!)
  const cyanHighlightMat = new THREE.MeshBasicMaterial({
    color: 0x38e8ff,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const intactHalo = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.25, 48), cyanHighlightMat);
  intactHalo.rotation.x = -Math.PI / 2;
  intactHalo.position.y = 0.012;
  group.add(intactHalo);

  return {
    group,
    shellFull,
    shellCut,
    innerWall,
    rimEdgeMat,
    gasCore,
    coreMat,
    regGroup,
    regKnob,
    leakRingMat,
    leakStreamMat,
    veilMat,
    cyanHighlightMat,
    intactHalo,
  };
}

// Instance-Scattered Heavy Gas Vapor Puffs (240 wispy translucent puffs hugging floor toward switch!)
export function buildGasPuffPool(scene, count = 240) {
  const geo = new THREE.PlaneGeometry(0.22, 0.22);
  const mat = new THREE.MeshBasicMaterial({
    map: createSoftPuffTexture(),
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    color: 0x56dcff,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;

  const rng = mulberry32(4409);
  const items = [];
  for (let i = 0; i < count; i++) {
    items.push({
      seed: rng(),
      angle: (rng() - 0.5) * Math.PI * 1.4,
      dist: 0.08 + rng() * 1.48,
      heightBase: 0.03 + rng() * 0.16,
      scale: 0.45 + rng() * 0.72,
      phase: rng() * Math.PI * 2,
      speed: 0.38 + rng() * 0.72,
      isViolet: rng() > 0.52,
    });
  }
  const colors = [new THREE.Color(0x2fd4ff), new THREE.Color(0x8862ff)];
  const fireCol = new THREE.Color(0xff9c33);
  const dummy = new THREE.Object3D();

  scene.add(mesh);

  return {
    mesh,
    mat,
    update(t, camera, { density = 0, spread = 0, ignite = 0 }) {
      if (density <= 0.01) {
        mesh.visible = false;
        return;
      }
      mesh.visible = true;
      mat.opacity = 0.26 * density;
      const tmpColor = new THREE.Color();
      for (let i = 0; i < count; i++) {
        const it = items[i];
        const flow = (t * it.speed * 0.55 + it.phase * 0.3) % 1.0;
        let x, y, z;
        if (it.seed < 0.26) {
          // Focused falling stream column straight DOWN from leaking nozzle!
          x = 0.09 - flow * 0.14 + Math.sin(t * 2.8 + it.phase) * 0.032;
          y = 0.44 * (1 - flow) + 0.05;
          z = -1.01 + flow * 0.16 + Math.cos(t * 2.3 + it.phase) * 0.03;
        } else {
          const maxDist = 0.22 + spread * 1.62;
          const r = Math.min(maxDist, 0.06 + it.dist * spread * (0.7 + 0.3 * flow));
          const biasToSwitch = spread * 0.46;
          x = 0.16 + Math.cos(it.angle * 0.85) * r + biasToSwitch * (it.seed * 1.25);
          z = -1.06 + Math.sin(it.angle) * r * 0.54 - spread * 0.22 * (1 - it.seed);
          x = Math.min(1.64, Math.max(-1.82, x));
          z = Math.min(0.42, Math.max(-1.50, z));
          // Gravity strictly hugs tiled floor!
          y = it.heightBase * (0.42 + 0.58 * spread) + Math.sin(t * 1.8 + it.phase) * 0.025 + ignite * flow * 0.42;
        }
        dummy.position.set(x, y, z);
        dummy.quaternion.copy(camera.quaternion);
        const s = it.scale * (0.48 + 0.58 * spread) * (1 + ignite * 0.38);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);

        tmpColor.copy(it.isViolet ? colors[1] : colors[0]).lerp(fireCol, ignite * 0.88);
        mesh.setColorAt(i, tmpColor);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
  };
}

// Instance-Scattered Sparks / Embers / Post-Blast Kitchen Dust Motes
export function buildParticlePools(scene) {
  const rng = mulberry32(9001);

  // 1. Floating sunlit dust motes (kept behind z <= -0.35 so ZERO near-lens bokeh blobs!)
  const dustCount = 95;
  const dustGeo = new THREE.SphereGeometry(0.0042, 6, 6);
  const dustMat = new THREE.MeshBasicMaterial({ color: 0xffeec8, transparent: true, opacity: 0.42 });
  const dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, dustCount);
  const dustData = Array.from({ length: dustCount }, () => ({
    x: -1.7 + rng() * 3.1,
    y: 0.18 + rng() * 2.1,
    z: -1.48 + rng() * 1.12,
    s: 0.5 + rng() * 1.15,
    ph: rng() * Math.PI * 2,
    sp: 0.25 + rng() * 0.45,
  }));
  scene.add(dustMesh);

  // 2. Ignition Ember & Spark Burst (130 fine glowing streaks obeying gravity!)
  const emberCount = 130;
  const emberGeo = new THREE.BoxGeometry(0.0055, 0.0055, 0.036);
  const emberMat = new THREE.MeshBasicMaterial({
    color: 0xffd166,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const emberMesh = new THREE.InstancedMesh(emberGeo, emberMat, emberCount);
  emberMesh.frustumCulled = false;
  const emberData = Array.from({ length: emberCount }, () => {
    const theta = rng() * Math.PI * 2;
    const speed = 1.1 + rng() * 2.2;
    return {
      ox: 0.88 + (rng() - 0.5) * 0.50,
      oy: 0.14 + rng() * 0.36,
      oz: -1.42 + rng() * 0.35,
      vx: Math.cos(theta) * speed * 0.72 - 0.25,
      vy: 0.9 + rng() * 2.1,
      vz: Math.abs(Math.sin(theta)) * speed * 0.55 + 0.15,
      sc: 0.55 + rng() * 0.95,
      c: rng() > 0.35 ? new THREE.Color(0xff9c36) : new THREE.Color(0xffe9a3),
    };
  });
  scene.add(emberMesh);

  // 3. Post-blast scattered ceramic/soot debris specks on floor (instance scattering!)
  const speckCount = 110;
  const speckGeo = new THREE.DodecahedronGeometry(0.012, 0);
  const speckMat = new THREE.MeshStandardMaterial({ color: 0x3b3532, roughness: 0.92, metalness: 0.05 });
  const speckMesh = new THREE.InstancedMesh(speckGeo, speckMat, speckCount);
  const speckData = Array.from({ length: speckCount }, () => ({
    x: -0.45 + rng() * 2.05,
    z: -1.52 + rng() * 1.75,
    s: 0.4 + rng() * 1.5,
    ry: rng() * Math.PI * 2,
    yOff: 0.008,
  }));
  scene.add(speckMesh);

  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 0, 1);
  const vel = new THREE.Vector3();

  return {
    update(t, { blastAge = -1, debrisVis = 0, dustBoost = 0, cameraPos = null }) {
      // Sunlit dust motes (near-camera cull prevents stray bokeh discs!)
      dustMat.opacity = Math.min(0.75, 0.34 + dustBoost * 0.38);
      for (let i = 0; i < dustCount; i++) {
        const d = dustData[i];
        const px = d.x + Math.sin(t * d.sp + d.ph) * 0.08;
        const py = d.y + Math.cos(t * d.sp * 0.7 + d.ph) * 0.06;
        const pz = d.z + Math.sin(t * d.sp * 0.5 + d.ph * 1.4) * 0.07;
        let nearCull = 1.0;
        if (cameraPos) {
          const dx = px - cameraPos.x;
          const dy = py - cameraPos.y;
          const dz = pz - cameraPos.z;
          const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (dist < 0.95) nearCull = Math.max(0, (dist - 0.55) / 0.40);
        }
        dummy.position.set(px, py, pz);
        dummy.rotation.set(0, 0, 0);
        const s = d.s * (1 + dustBoost * 0.45) * nearCull;
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        dustMesh.setMatrixAt(i, dummy.matrix);
      }
      dustMesh.instanceMatrix.needsUpdate = true;

      // Sparks/embers burst (gravity-accurate projectile arcs!)
      if (blastAge < 0 || blastAge > 2.2) {
        emberMesh.visible = false;
      } else {
        emberMesh.visible = true;
        const g = 4.2;
        const fade = Math.max(0, 1 - blastAge / 1.9);
        emberMat.opacity = fade;
        for (let i = 0; i < emberCount; i++) {
          const e = emberData[i];
          const px = e.ox + e.vx * blastAge;
          const py = Math.max(0.02, e.oy + e.vy * blastAge - 0.5 * g * blastAge * blastAge);
          const pz = e.oz + e.vz * blastAge;
          vel.set(e.vx, e.vy - g * blastAge, e.vz).normalize();
          dummy.position.set(px, py, pz);
          dummy.quaternion.setFromUnitVectors(up, vel);
          const s = e.sc * (0.4 + 0.6 * fade);
          dummy.scale.set(s, s, s * (1 + fade * 1.6));
          dummy.updateMatrix();
          emberMesh.setMatrixAt(i, dummy.matrix);
          emberMesh.setColorAt(i, e.c);
        }
        emberMesh.instanceMatrix.needsUpdate = true;
        if (emberMesh.instanceColor) emberMesh.instanceColor.needsUpdate = true;
      }

      // Post-blast floor soot/debris scatter
      speckMesh.visible = debrisVis > 0.02;
      if (speckMesh.visible) {
        for (let i = 0; i < speckCount; i++) {
          const k = speckData[i];
          dummy.position.set(k.x, k.yOff, k.z);
          dummy.rotation.set(0.2, k.ry, 0.1);
          const s = k.s * debrisVis;
          dummy.scale.set(s, s * 0.45, s);
          dummy.updateMatrix();
          speckMesh.setMatrixAt(i, dummy.matrix);
        }
        speckMesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
