import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  DURATION,
  clamp,
  easeInOutSine,
  easeOutCubic,
  easeOutQuart,
  getCoachState,
  getWordSchedule,
  lerp,
} from './coach-timeline.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeBrushedTexture(baseHex, streakHex, size = 512) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  const rng = mulberry32(44091);
  for (let i = 0; i < 420; i++) {
    const y = rng() * size;
    const h = 0.6 + rng() * 1.8;
    ctx.fillStyle = streakHex;
    ctx.globalAlpha = 0.04 + rng() * 0.08;
    ctx.fillRect(0, y, size, h);
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGlowSpriteTexture() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.28, 'rgba(255,255,255,0.52)');
  g.addColorStop(0.65, 'rgba(255,255,255,0.12)');
  g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMaterials(palette, isLight, brushedTex) {
  const metal = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.metal),
    map: brushedTex,
    metalness: isLight ? 0.58 : 0.88,
    roughness: isLight ? 0.34 : 0.24,
    envMapIntensity: isLight ? 0.9 : 1.35,
  });

  const metalDark = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.metalDark),
    metalness: isLight ? 0.28 : 0.72,
    roughness: isLight ? 0.58 : 0.42,
    envMapIntensity: isLight ? 0.65 : 0.95,
  });

  const accentGlow = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.accent),
    emissive: new THREE.Color(palette.accent),
    emissiveIntensity: isLight ? 0.25 : 0.95,
    metalness: 0.4,
    roughness: 0.25,
  });

  const glass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(isLight ? '#fff8eb' : '#d8e4f0'),
    metalness: 0.05,
    roughness: 0.16,
    transparent: true,
    opacity: isLight ? 0.54 : 0.24,
    transmission: 0.0,
    clearcoat: 0.75,
    clearcoatRoughness: 0.18,
  });

  const stone = new THREE.MeshStandardMaterial({
    color: new THREE.Color(isLight ? '#d8c5a8' : '#2a2f3a'),
    metalness: 0.06,
    roughness: 0.82,
    envMapIntensity: 0.45,
  });

  return { metal, metalDark, accentGlow, glass, stone };
}

function buildArtifact(kind, palette, isLight, brushedTex) {
  const group = new THREE.Group();
  const mats = createMaterials(palette, isLight, brushedTex);
  let update = () => {};

  if (kind === 'compass') {
    // Precision brass dial with true-north needle settling into crisp alignment
    const outer = new THREE.Mesh(new THREE.TorusGeometry(1.58, 0.055, 24, 96), mats.metal);
    const inner = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.022, 18, 84), mats.metalDark);
    const face = new THREE.Mesh(
    new THREE.CylinderGeometry(1.16, 1.16, 0.04, 64),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#272b35'),
      metalness: 0.45,
      roughness: 0.38,
      envMapIntensity: 0.85,
    })
  );
    face.rotation.x = Math.PI / 2;
    face.position.z = -0.05;
    group.add(outer, inner, face);

    const ticks = new THREE.Group();
    for (let i = 0; i < 36; i++) {
      const major = i % 9 === 0;
      const mid = i % 3 === 0;
      const len = major ? 0.28 : mid ? 0.16 : 0.09;
      const tick = new THREE.Mesh(
        new THREE.BoxGeometry(major ? 0.036 : 0.016, len, 0.022),
        major ? mats.accentGlow : mats.metalDark
      );
      const a = (i / 36) * Math.PI * 2;
      const r = 1.41 - len * 0.5;
      tick.position.set(Math.sin(a) * r, Math.cos(a) * r, 0.02);
      tick.rotation.z = -a;
      ticks.add(tick);
    }
    group.add(ticks);

    const needleWrap = new THREE.Group();
    const north = new THREE.Mesh(new THREE.ConeGeometry(0.11, 1.08, 4), mats.accentGlow);
    north.position.y = 0.54;
    const south = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.72, 4), mats.metalDark);
    south.rotation.z = Math.PI;
    south.position.y = -0.36;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 32), mats.metal);
    hub.rotation.x = Math.PI / 2;
    needleWrap.add(north, south, hub);
    needleWrap.position.z = 0.12;
    group.add(needleWrap);

    update = (state) => {
      const settle = state.alignProgress;
      const wobble = Math.sin(state.t * 2.2) * (1 - settle) * 0.34;
      needleWrap.rotation.z = lerp(0.88, 0.0, settle) + wobble;
      group.rotation.y = lerp(-0.34, 0.18, easeInOutSine(state.progress));
      group.rotation.x = lerp(0.16, 0.04, easeInOutSine(state.progress));
      ticks.rotation.z = -state.t * 0.045;
    };
  } else if (kind === 'gauge') {
    // Five drafted copper bars extending cleanly to lock on one laser finish line
    const frame = new THREE.Group();
    const finishLine = new THREE.Mesh(new THREE.BoxGeometry(0.045, 2.35, 0.06), mats.accentGlow);
    finishLine.position.set(1.22, 0, 0.12);
    frame.add(finishLine);

    const finishCapTop = new THREE.Mesh(new THREE.OctahedronGeometry(0.08), mats.metal);
    finishCapTop.position.set(1.22, 1.24, 0.12);
    const finishCapBot = finishCapTop.clone();
    finishCapBot.position.y = -1.24;
    frame.add(finishCapTop, finishCapBot);

    const backPlate = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.55, 0.05), mats.glass);
    backPlate.position.set(0.0, 0.0, -0.14);
    frame.add(backPlate);

    const bars = [];
    const starts = [0.46, 0.62, 0.38, 0.72, 0.52];
    const delays = [0.0, 0.08, 0.16, 0.05, 0.12];
    for (let i = 0; i < 5; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.19, 0.16), i === 2 ? mats.accentGlow : mats.metal);
      const y = (i - 2) * 0.44;
      bar.position.set(-1.32, y, 0.04);
      const track = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.03, 0.03), mats.metalDark);
      track.position.set(-0.1, y, -0.04);
      frame.add(track, bar);
      bars.push({ mesh: bar, start: starts[i], delay: delays[i], y });
    }
    group.add(frame);

    update = (state) => {
      for (const b of bars) {
        const p = easeOutQuart((state.t - (0.3 + b.delay * 3.8)) / 4.2);
        const frac = lerp(b.start, 1.0, p);
        b.mesh.scale.x = frac;
        b.mesh.position.x = 1.22 - (2.65 * frac) * 0.5;
      }
      group.rotation.y = lerp(-0.42, -0.12, easeInOutSine(state.progress));
      group.rotation.x = lerp(0.18, 0.05, easeInOutSine(state.progress));
    };
  } else if (kind === 'rings') {
    // Three nested orbital rings smoothly unlocking and creating open space
    const r1 = new THREE.Mesh(new THREE.TorusGeometry(1.58, 0.055, 24, 96), mats.metal);
    const r2 = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.045, 24, 84), mats.accentGlow);
    const r3 = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.038, 20, 72), mats.metalDark);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), mats.metal);
    const nodeA = new THREE.Mesh(new THREE.SphereGeometry(0.09, 24, 24), mats.accentGlow);
    nodeA.position.set(1.58, 0, 0);
    r1.add(nodeA);
    const nodeB = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 24), mats.metal);
    nodeB.position.set(0, 1.16, 0);
    r2.add(nodeB);
    group.add(r1, r2, r3, core);

    update = (state) => {
      const open = easeOutCubic(state.progress * 1.35);
      r1.rotation.set(lerp(0.32, 0.72, open), state.t * 0.14, 0.22);
      r2.rotation.set(lerp(0.32, -0.68, open), -state.t * 0.21, lerp(0.1, 0.85, open));
      r3.rotation.set(lerp(0.32, 0.92, open), state.t * 0.34, -0.5);
      core.rotation.set(state.t * 0.35, state.t * 0.45, 0);
      r1.position.x = lerp(0, -0.26, open * 0.6);
      r3.position.x = lerp(0, 0.26, open * 0.6);
    };
  } else if (kind === 'balance') {
    // Sculptural cantilever balance beam settling gently to crisp horizontal equilibrium
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.15, 0.12, 48), mats.metalDark);
    base.position.y = -1.2;
    const fulcrum = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.25, 4), mats.metal);
    fulcrum.position.y = -0.54;
    fulcrum.rotation.y = Math.PI / 4;
    group.add(base, fulcrum);

    const beamWrap = new THREE.Group();
    beamWrap.position.y = 0.08;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.075, 0.16), mats.metal);
    const leftPan = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.07, 36), mats.metalDark);
    leftPan.position.set(-1.42, -0.45, 0);
    const leftRod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.48, 12), mats.metal);
    leftRod.position.set(-1.42, -0.22, 0);
    const leftWeight = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), mats.accentGlow);
    leftWeight.position.set(-1.42, -0.22, 0);

    const rightPan = leftPan.clone();
    rightPan.position.x = 1.42;
    const rightRod = leftRod.clone();
    rightRod.position.x = 1.42;
    const rightWeight = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), mats.glass);
    rightWeight.position.set(1.42, -0.14, 0);
    const rightCore = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 24), mats.accentGlow);
    rightCore.position.set(1.42, -0.14, 0);

    const pivotCap = new THREE.Mesh(new THREE.SphereGeometry(0.12, 24, 24), mats.accentGlow);
    beamWrap.add(beam, leftPan, leftRod, leftWeight, rightPan, rightRod, rightWeight, rightCore, pivotCap);
    group.add(beamWrap);

    const horizonGuide = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.014, 0.014), mats.metalDark);
    horizonGuide.position.set(0, 0.08, -0.35);
    group.add(horizonGuide);

    update = (state) => {
      const s = state.alignProgress;
      const tilt = lerp(-0.34, 0.0, s) + Math.sin(state.t * 1.9) * (1 - s) * 0.09;
      beamWrap.rotation.z = tilt;
      leftWeight.rotation.y = state.t * 0.25;
      rightWeight.rotation.y = -state.t * 0.3;
      group.rotation.y = lerp(-0.28, 0.24, easeInOutSine(state.progress));
      group.rotation.x = 0.14;
    };
  } else if (kind === 'ledger') {
    // Five folio slabs fanned loosely apart gliding into one aligned stack
    const slabs = [];
    for (let i = 0; i < 5; i++) {
      const slabGroup = new THREE.Group();
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(2.35, 0.075, 1.48),
        i === 4 ? mats.accentGlow : i % 2 === 0 ? mats.metal : mats.glass
      );
      const spine = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.095, 1.48), mats.metalDark);
      spine.position.x = -1.16;
      slabGroup.add(plate, spine);
      group.add(slabGroup);
      slabs.push(slabGroup);
    }

    update = (state) => {
      const align = state.alignProgress;
      for (let i = 0; i < slabs.length; i++) {
        const s = slabs[i];
        const fan = (i - 2) * (1 - align);
        s.position.x = fan * 0.48;
        s.position.y = (i - 2) * lerp(0.38, 0.16, align);
        s.position.z = fan * -0.18;
        s.rotation.y = fan * 0.32;
        s.rotation.z = fan * -0.09;
      }
      group.rotation.x = lerp(0.46, 0.32, easeInOutSine(state.progress));
      group.rotation.y = lerp(-0.48, -0.18, easeInOutSine(state.progress));
    };
  } else if (kind === 'arch') {
    // Warm sunlit minimalist architectural stone arch + poised morning sun disc (light mode)
    const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.65, 0.46), mats.stone);
    leftPillar.position.set(-1.12, -0.55, 0);
    const rightPillar = leftPillar.clone();
    rightPillar.position.x = 1.12;
    const archCurve = new THREE.Mesh(
      new THREE.TorusGeometry(1.12, 0.23, 24, 64, Math.PI),
      mats.stone
    );
    archCurve.position.set(0, 0.26, 0);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.16, 0.92), mats.metalDark);
    plinth.position.set(0, -1.42, 0);

    const sunDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.08, 48), mats.metal);
    sunDisc.rotation.x = Math.PI / 2;
    sunDisc.position.set(0, 0.08, -0.32);

    const sunHalo = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.018, 16, 72), mats.accentGlow);
    sunHalo.position.set(0, 0.08, -0.32);

    group.add(leftPillar, rightPillar, archCurve, plinth, sunDisc, sunHalo);

    update = (state) => {
      sunDisc.position.y = lerp(-0.22, 0.28, easeInOutSine(state.progress));
      sunHalo.position.y = sunDisc.position.y;
      sunHalo.rotation.z = state.t * 0.15;
      group.rotation.y = lerp(-0.32, 0.26, easeInOutSine(state.progress));
      group.rotation.x = lerp(0.12, 0.03, easeInOutSine(state.progress));
    };
  } else {
    // 'astrolabe' (Sunday — The Reset): clutter spheres drift away leaving calm horizon rings
    const outer = new THREE.Mesh(new THREE.TorusGeometry(1.56, 0.042, 24, 96), mats.metal);
    const mid = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.032, 20, 84), mats.accentGlow);
    const horizon = new THREE.Mesh(new THREE.BoxGeometry(3.12, 0.026, 0.026), mats.metalDark);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.24, 32, 32), mats.metal);
    group.add(outer, mid, horizon, core);

    const rng = mulberry32(707);
    const clutter = [];
    for (let i = 0; i < 14; i++) {
      const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.06 + rng() * 0.055, 0), mats.metalDark);
      const ang = (i / 14) * Math.PI * 2 + rng() * 0.3;
      const rad = 0.65 + rng() * 0.55;
      const zOff = (rng() - 0.5) * 0.65;
      group.add(s);
      clutter.push({ mesh: s, ang, rad, zOff, speed: 0.4 + rng() * 0.6 });
    }

    update = (state) => {
      const clear = easeInOutSine(state.progress);
      outer.rotation.set(0.42, state.t * 0.12, 0);
      mid.rotation.set(-0.34, -state.t * 0.18, 0.24);
      horizon.rotation.y = state.t * 0.08;
      for (const c of clutter) {
        const r = lerp(c.rad, c.rad + 1.95, clear);
        const a = c.ang + state.t * 0.22 * c.speed;
        c.mesh.position.set(Math.cos(a) * r, Math.sin(a) * r, c.zOff);
        c.mesh.scale.setScalar(lerp(1.0, 0.15, clear));
        c.mesh.rotation.set(state.t * c.speed, state.t * 0.7, 0);
      }
      group.rotation.y = lerp(-0.22, 0.22, clear);
    };
  }

  return { group, update };
}

export function createCoachScene(canvas, { width, height, config, hudElements }) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 60);
  camera.position.set(0, 0, 9.2);

  // Local procedural PBR reflection environment (zero external HDRI)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;

  // Custom shader atmospheric backdrop plane with slow diagonal architectural light sweep
  const bgUniforms = {
    uTop: { value: new THREE.Color('#0b0e14') },
    uBottom: { value: new THREE.Color('#17130f') },
    uGlow: { value: new THREE.Color('#3a2d18') },
    uAccent: { value: new THREE.Color('#e0b35c') },
    uTime: { value: 0 },
    uLightMode: { value: 0 },
  };

  const bgMat = new THREE.ShaderMaterial({
    uniforms: bgUniforms,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.9999, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uBottom;
      uniform vec3 uGlow;
      uniform vec3 uAccent;
      uniform float uTime;
      uniform float uLightMode;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      void main() {
        vec2 uv = vUv;
        float t = uTime / 12.0;

        vec3 col = mix(uBottom, uTop, smoothstep(0.0, 1.0, uv.y));

        // Soft studio glow behind the sculptural artifact in lower middle
        vec2 glowCenter = vec2(0.45 + 0.06 * sin(t * 3.14159), 0.43 + 0.03 * cos(t * 3.14159));
        float dist = length((uv - glowCenter) * vec2(1.0, 1.45));
        col += uGlow * exp(-dist * dist * 4.4) * (uLightMode > 0.5 ? 0.24 : 0.92);

        // Architectural drifting diagonal light shaft
        float sweepX = uv.x * 0.9 + uv.y * 0.42 - (0.28 + t * 0.68);
        float shaft = exp(-sweepX * sweepX * 22.0) * 0.62;
        float shaft2 = exp(-(sweepX + 0.28) * (sweepX + 0.28) * 58.0) * 0.36;
        float shaftAlpha = (uLightMode > 0.5 ? 0.08 : 0.095);
        col += mix(uAccent, vec3(1.0), 0.50) * (shaft + shaft2) * shaftAlpha;

        // Subtle upper-left warmth
        float topDist = length((uv - vec2(0.18, 0.84)) * vec2(0.92, 1.35));
        col += uAccent * exp(-topDist * topDist * 5.0) * (uLightMode > 0.5 ? 0.06 : 0.075);

        // Anti-banding dither
        col += (hash(uv * vec2(1080.0, 1920.0) + uTime) - 0.5) * 0.008;

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const bgQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat);
  bgQuad.frustumCulled = false;
  bgQuad.renderOrder = -10;
  scene.add(bgQuad);

  // Studio lights
  const ambLight = new THREE.AmbientLight('#ffffff', 0.42);
  scene.add(ambLight);
  const keyLight = new THREE.DirectionalLight('#fff4de', 2.4);
  keyLight.position.set(4.5, 5.5, 6.2);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight('#b9d4ff', 1.15);
  rimLight.position.set(-5.2, 2.2, -3.4);
  scene.add(rimLight);
  const heroLight = new THREE.PointLight('#e0b35c', 2.8, 12);
  heroLight.position.set(0.2, -1.0, 3.8);
  scene.add(heroLight);

  // Subtle deterministic floating dust motes
  const brushedTex = makeBrushedTexture('#e5e1d8', '#ffffff', 512);
  const glowSprite = makeGlowSpriteTexture();
  const dustCount = 120;
  const rng = mulberry32(202612);
  const dustBase = [];
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustBase.push({
      x: (rng() - 0.5) * 8.2,
      y: (rng() - 0.5) * 11.5,
      z: (rng() - 0.5) * 5.2 - 1.2,
      speed: 0.14 + rng() * 0.24,
      amp: 0.12 + rng() * 0.26,
      phase: rng() * Math.PI * 2,
    });
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    size: 0.11,
    map: glowSprite,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: new THREE.Color('#e0b35c'),
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  scene.add(dustPoints);

  // Holder for the weekday-specific 3D sculptural hero artifact (optically centered in safe-box gallery pocket)
  const artifactAnchor = new THREE.Group();
  artifactAnchor.position.set(-0.18, -0.44, 0.0);
  artifactAnchor.scale.setScalar(0.38);
  scene.add(artifactAnchor);

  let activeDay = config.days[0];
  let activeArtifact = null;
  let activeSchedule = { lead: [], punch: [] };
  let leadSpans = [];
  let punchSpans = [];

  function disposeArtifact(artifact) {
    if (!artifact) return;
    const mats = new Set();
    artifact.group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => mats.add(m));
        else mats.add(obj.material);
      }
    });
    for (const m of mats) m.dispose();
  }

  function setDay(slugOrIndex) {
    const found =
      typeof slugOrIndex === 'number'
        ? config.days.find((d) => d.index === slugOrIndex)
        : config.days.find((d) => d.slug === String(slugOrIndex).toLowerCase());
    activeDay = found || config.days[0];
    const pal = activeDay.palette;
    const isLight = activeDay.mode === 'light';

    // Sync CSS variables & light/dark theme class
    const rs = document.documentElement.style;
    rs.setProperty('--bg-top', pal.bgTop);
    rs.setProperty('--bg-bottom', pal.bgBottom);
    rs.setProperty('--accent', pal.accent);
    rs.setProperty('--accent-soft', pal.accentSoft);
    rs.setProperty('--ink', pal.ink);
    rs.setProperty('--muted', pal.muted);
    rs.setProperty('--rule', pal.rule);
    rs.setProperty('--surface', pal.surface);
    document.body.classList.toggle('is-light', isLight);

    // Sync 3D shader & lights
    bgUniforms.uTop.value.set(pal.bgTop);
    bgUniforms.uBottom.value.set(pal.bgBottom);
    bgUniforms.uGlow.value.set(pal.glow);
    bgUniforms.uAccent.value.set(pal.accent);
    bgUniforms.uLightMode.value = isLight ? 1.0 : 0.0;

    ambLight.intensity = isLight ? 0.85 : 0.44;
    keyLight.intensity = isLight ? 1.65 : 2.5;
    rimLight.color.set(isLight ? '#fff2dc' : '#b7d4ff');
    rimLight.intensity = isLight ? 0.75 : 1.2;
    heroLight.color.set(pal.accent);
    heroLight.intensity = isLight ? 1.15 : 3.2;

    dustMat.color.set(pal.accent);
    dustMat.blending = isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
    dustMat.opacity = isLight ? 0.30 : 0.46;
    dustMat.needsUpdate = true;
    renderer.toneMappingExposure = isLight ? 1.0 : 1.08;

    // Swap 3D sculptural artifact cleanly
    if (activeArtifact) {
      artifactAnchor.remove(activeArtifact.group);
      disposeArtifact(activeArtifact);
    }
    activeArtifact = buildArtifact(activeDay.artifact, pal, isLight, brushedTex);
    artifactAnchor.add(activeArtifact.group);

    // Populate HUD copy & word spans
    activeSchedule = getWordSchedule(activeDay);
    if (hudElements) {
      hudElements.dayName.textContent = activeDay.day.toUpperCase();
      hudElements.dayIndex.textContent = `${String(activeDay.index).padStart(2, '0')} / 07`;
      hudElements.kickerText.textContent = activeDay.kicker.toUpperCase();
      hudElements.quoteNote.textContent = activeDay.note;
      hudElements.seriesTag.textContent = config.series.toUpperCase();
      hudElements.monogram.textContent = config.coach.monogram;
      hudElements.coachName.textContent = config.coach.name;
      hudElements.coachPractice.textContent = config.coach.practice;
      hudElements.coachHandle.textContent = config.coach.handle;

      // Weekday chips M T W T F S S
      hudElements.weekStrip.innerHTML = '';
      for (const d of config.days) {
        const chip = document.createElement('span');
        chip.className = 'week-chip' + (d.index === activeDay.index ? ' is-active' : '');
        chip.textContent = d.short;
        hudElements.weekStrip.appendChild(chip);
      }

      // Word-by-word masked DOM spans
      hudElements.quoteLead.innerHTML = '';
      leadSpans = activeSchedule.lead.map((w) => {
        const sp = document.createElement('span');
        sp.className = 'quote-word';
        sp.textContent = w.word;
        hudElements.quoteLead.appendChild(sp);
        return { el: sp, meta: w };
      });

      hudElements.quotePunch.innerHTML = '';
      punchSpans = activeSchedule.punch.map((w) => {
        const sp = document.createElement('span');
        sp.className = 'quote-word';
        sp.textContent = w.word;
        hudElements.quotePunch.appendChild(sp);
        return { el: sp, meta: w };
      });
    }

    return activeDay;
  }

  function updateHud(state) {
    if (!hudElements) return;
    const t = state.t;

    hudElements.topMeta.style.opacity = (state.headerAlpha * state.exhale).toFixed(3);
    hudElements.topRuleFill.style.transform = `scaleX(${state.ruleProgress.toFixed(4)})`;
    hudElements.kickerRow.style.opacity = (state.kickerAlpha * state.exhale).toFixed(3);

    for (const item of leadSpans) {
      const p = easeOutCubic((t - item.meta.tStart) / item.meta.dur);
      const y = lerp(18, 0, p);
      item.el.style.opacity = (p * state.exhale).toFixed(3);
      item.el.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
    }

    for (const item of punchSpans) {
      const p = easeOutQuart((t - item.meta.tStart) / item.meta.dur);
      const y = lerp(22, 0, p);
      item.el.style.opacity = (p * state.exhale).toFixed(3);
      item.el.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
    }

    hudElements.accentUnderlineFill.style.transform = `scaleX(${state.underlineProgress.toFixed(4)})`;
    const noteY = lerp(14, 0, state.noteProgress);
    hudElements.quoteNote.style.opacity = (state.noteProgress * state.exhale).toFixed(3);
    hudElements.quoteNote.style.transform = `translate3d(0, ${noteY.toFixed(2)}px, 0)`;
    hudElements.hudFooter.style.opacity = (lerp(0.88, 1.0, easeOutCubic(t / 0.6)) * state.exhale).toFixed(3);
    hudElements.progressFill.style.width = `${(state.progress * 100).toFixed(2)}%`;
  }

  function renderAtTime(tRaw) {
    const t = clamp(Number.isFinite(tRaw) ? tRaw : 0, 0, DURATION);
    const state = getCoachState(t);

    bgUniforms.uTime.value = t;
    camera.position.set(state.camera.x, state.camera.y, state.camera.z);
    camera.lookAt(0, 0, 0);

    // Subtle vertical breathing on artifact strictly inside open gallery pocket
    artifactAnchor.position.y = -0.44 + Math.sin(t * 0.65) * 0.04;
    if (activeArtifact) {
      activeArtifact.update(state);
    }

    // Floating dust motes
    const posArr = dustGeo.attributes.position.array;
    for (let i = 0; i < dustCount; i++) {
      const d = dustBase[i];
      posArr[i * 3] = d.x + Math.sin(t * d.speed + d.phase) * d.amp;
      posArr[i * 3 + 1] = ((d.y + t * d.speed * 0.35 + 5.75) % 11.5) - 5.75;
      posArr[i * 3 + 2] = d.z + Math.cos(t * d.speed * 0.8 + d.phase) * d.amp;
    }
    dustGeo.attributes.position.needsUpdate = true;

    renderer.render(scene, camera);
    updateHud(state);

    return {
      time: Number(t.toFixed(4)),
      day: activeDay.slug,
      phase: state.phaseLabel,
      progress: state.progress,
    };
  }

  setDay(config.days[0].slug);

  return { setDay, renderAtTime, getActiveDay: () => activeDay };
}
