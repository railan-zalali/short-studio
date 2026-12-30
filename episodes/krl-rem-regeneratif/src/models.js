// Procedural 3D world for KRL Rem Regeneratif (1.500 V DC)
// Precision coordinates:
//   RAIL_TOP_Y = 0.28, R_WHEEL = 0.44, AXLE_Y = 0.72
//   CAR_FLOOR_Y = 1.24, CAR_ROOF_Y = 3.88, CONTACT_WIRE_Y = 5.15
//   TRACK1_Z = +1.85 (KRL 1 inbound braking), TRACK2_Z = -2.45 (KRL 2 outbound receiving power)
//   PLATFORM_Z = +3.55 .. +9.0, PLATFORM_Y = 1.12
import * as THREE from 'three';
import {
  makeKrlBodyTextures,
  makePlatformTextures,
  makeTactileTextures,
  makeBallastTextures,
  makeBogieMetalTextures,
  makeSignTexture,
  makeGlowSpriteTexture,
  makeBrakeRotorTextures,
} from './textures.js';

export const CONST = {
  RAIL_TOP_Y: 0.28,
  R_WHEEL: 0.44,
  AXLE_Y: 0.72,
  TRACK_GAUGE: 1.067, // Cape gauge 1.067 m authentic Indonesia KAI Commuter!
  CAR_FLOOR_Y: 1.24,
  CAR_ROOF_Y: 3.88,
  CAR_LEN: 15.2,
  CAR_W: 2.84,
  CONTACT_WIRE_Y: 5.15,
  MESSENGER_Y: 6.08,
  TRACK1_Z: 1.85,
  TRACK2_Z: -2.45,
  PLATFORM_Y: 1.12,
};

// Volumetric light / energy cone shader (additive Fresnel + scrolling procedural noise)
function makeVolumetricConeMat(colorHex = 0xfff0c8, opacity = 0.22) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      float vnoise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec3 V = normalize(vViewPos);
        float edge = pow(abs(dot(normalize(vNormalView), V)), 1.35);
        float fadeLen = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.05, vUv.y);
        float n = 0.72 + 0.28 * vnoise(vec2(vUv.x * 6.0, vUv.y * 5.0 - uTime * 2.2));
        float a = edge * fadeLen * n * uOpacity;
        gl_FragColor = vec4(uColor * a, a);
      }
    `,
  });
}

// Volumetric electric stream shader along tubes (motor -> busbar -> pantograph -> catenary)
function makeEnergyStreamMat(colorA = 0xffd147, colorB = 0x38e8ff) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uDir: { value: 1.0 },
      uPulseHead: { value: -1.0 }, // 0..1 wave front position
      uPulseWidth: { value: 0.28 },
      uMix: { value: 0.0 }, // 0 = colorA (gold regen), 1 = colorB (cyan motor)
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        vNormalV = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColorA; uniform vec3 uColorB;
      uniform float uTime; uniform float uIntensity;
      uniform float uDir; uniform float uPulseHead; uniform float uPulseWidth;
      uniform float uMix;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.7, 289.3))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        float u = vUv.x;
        float flow = sin((u * 38.0 - uTime * 11.5 * uDir)) * 0.5 + 0.5;
        float flow2 = sin((u * 16.0 - uTime * 7.2 * uDir) + vUv.y * 6.283) * 0.5 + 0.5;
        float n = noise(vec2(u * 24.0 - uTime * 5.0 * uDir, vUv.y * 4.0));
        float packet = 1.0;
        if (uPulseHead >= 0.0) {
          float d = abs(u - uPulseHead);
          packet = smoothstep(uPulseWidth, 0.0, d) * 1.9 + 0.22 * smoothstep(uPulseHead + 0.02, uPulseHead - 0.15, u);
        }
        float fres = pow(max(0.0, abs(dot(normalize(vNormalV), normalize(vViewPos)))), 0.75);
        vec3 baseCol = mix(uColorA, uColorB, uMix);
        vec3 col = mix(baseCol, vec3(1.0, 0.99, 0.92), pow(flow * flow2, 2.2) * 0.68);
        float alpha = (0.35 + 0.65 * (flow * 0.6 + n * 0.4)) * packet * (0.45 + 0.55 * fres) * uIntensity;
        gl_FragColor = vec4(col * alpha * 1.75, clamp(alpha, 0.0, 1.0));
      }
    `,
  });
}

// Rainwater puddle shader on platform (subtle animated ripple refraction + warm/cyan sky reflections)
function makePuddleShaderMat() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uSparkGlow: { value: 0 },
      uSparkPos: { value: new THREE.Vector3(0, 5.15, 1.85) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uSparkGlow;
      uniform vec3 uSparkPos;
      varying vec2 vUv;
      varying vec3 vWorld;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float dist = length(c);
        float shape = smoothstep(0.95, 0.42, dist + (noise(vUv * 4.5) - 0.5) * 0.48);
        if (shape < 0.02) discard;

        // Animated rain ripples
        float r1 = sin(length(vUv - vec2(0.32, 0.45)) * 46.0 - uTime * 7.5);
        float r2 = sin(length(vUv - vec2(0.71, 0.62)) * 52.0 - uTime * 6.8 + 1.8);
        float r3 = sin(length(vUv - vec2(0.50, 0.28)) * 40.0 - uTime * 8.2 + 3.4);
        float rip = (r1 + r2 + r3) * 0.06;

        // Refracted canopy warm lamp + sky indigo reflection (controlled so NEVER blown white!)
        float lamp = smoothstep(0.45, 0.0, abs(fract(vWorld.x * 0.125 + rip) - 0.5));
        vec3 skyRefl = mix(vec3(0.11, 0.22, 0.40), vec3(0.22, 0.40, 0.58), 0.5 + 0.5 * sin(vWorld.x * 0.22 + rip * 4.0));
        vec3 warmRefl = vec3(0.95, 0.78, 0.48) * lamp * 0.26;

        // Dynamic reflection of 1.500V DC spark/pulse
        float dSpark = length(vWorld.xz - uSparkPos.xz);
        float sGlow = exp(-dSpark * 0.20) * uSparkGlow;
        vec3 sparkRefl = vec3(1.0, 0.80, 0.26) * sGlow * 0.58;

        // Fresnel edge darkening so puddle sits naturally inside concrete
        vec3 col = skyRefl * 0.52 + warmRefl + sparkRefl;
        float rim = smoothstep(0.0, 0.25, shape);
        gl_FragColor = vec4(clamp(col + vec3(rip * 0.14), 0.0, 0.88), shape * (0.44 + 0.22 * rim + sGlow * 0.16));
      }
    `,
  });
}

// Build single detailed bogie with wheels, coil springs, ventilated brake disc & cutaway traction motor
function buildBogie(bogieTex, rotorTex, withMotorGlow = true) {
  const g = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x354458,
    metalness: 0.72,
    roughness: 0.46,
    roughnessMap: bogieTex.roughnessMap,
    bumpMap: bogieTex.bumpMap,
    bumpScale: 0.018,
    transparent: true,
    opacity: 1.0,
  });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: 0x7a8898,
    metalness: 0.90,
    roughness: 0.26,
  });
  const treadMat = new THREE.MeshStandardMaterial({
    color: 0xd0d8e4,
    metalness: 0.96,
    roughness: 0.16,
  });
  const springMat = new THREE.MeshStandardMaterial({
    color: 0x3a4858,
    metalness: 0.75,
    roughness: 0.35,
  });
  const discMat = new THREE.MeshStandardMaterial({
    map: rotorTex.map,
    bumpMap: rotorTex.bumpMap,
    bumpScale: 0.032,
    metalness: 0.86,
    roughness: 0.28,
  });
  const caliperMat = new THREE.MeshPhysicalMaterial({
    color: 0xc22b2b,
    metalness: 0.42,
    roughness: 0.34,
    clearcoat: 0.5,
    emissive: 0x240404,
    emissiveIntensity: 0.22,
  });

  // Side frames (left/right)
  const frameZ = CONST.TRACK_GAUGE / 2 + 0.16;
  const sideFrameGeo = new THREE.BoxGeometry(2.72, 0.26, 0.16);
  for (const s of [-1, 1]) {
    const sf = new THREE.Mesh(sideFrameGeo, frameMat);
    sf.position.set(0, 0.26, s * frameZ);
    sf.castShadow = true;
    sf.receiveShadow = true;
    g.add(sf);

    // Sleek cylindrical journal bearing cap recessed behind rotor (no bulky box!)
    for (const ax of [-0.92, 0.92]) {
      const box = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.08, 16), frameMat);
      box.rotation.x = Math.PI / 2;
      box.position.set(ax, 0.0, s * (frameZ - 0.06));
      g.add(box);
    }

    // Secondary coil springs (2 pairs per side)
    for (const sx of [-0.22, 0.22]) {
      for (let r = 0; r < 5; r++) {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.024, 8, 16), springMat);
        coil.rotation.x = Math.PI / 2;
        coil.position.set(sx, 0.16 + r * 0.055, s * (frameZ - 0.04));
        g.add(coil);
      }
    }
  }

  // Transom beam connecting frames
  const transom = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.28, frameZ * 2), frameMat);
  transom.position.set(0, 0.28, 0);
  g.add(transom);

  // Two wheelsets + axles + brake discs
  const wheelGroups = [];
  const brakeDiscs = [];
  const brakeCalipers = [];
  for (const axX of [-0.92, 0.92]) {
    const wg = new THREE.Group();
    wg.position.set(axX, 0, 0);

    // Steel axle
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, CONST.TRACK_GAUGE + 0.44, 16), frameMat);
    axle.rotation.x = Math.PI / 2;
    wg.add(axle);

    for (const s of [-1, 1]) {
      const wz = s * (CONST.TRACK_GAUGE / 2);
      // Main wheel web
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(CONST.R_WHEEL, CONST.R_WHEEL, 0.13, 28), treadMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.z = wz;
      rim.castShadow = true;
      wg.add(rim);

      // Inner dark wheel disc with radial spoke markers so rotation reads clearly on camera!
      const web = new THREE.Mesh(new THREE.CylinderGeometry(CONST.R_WHEEL * 0.80, CONST.R_WHEEL * 0.80, 0.142, 24), wheelMat);
      web.rotation.x = Math.PI / 2;
      web.position.z = wz;
      wg.add(web);

      // Flange inside gauge
      const flange = new THREE.Mesh(new THREE.CylinderGeometry(CONST.R_WHEEL + 0.032, CONST.R_WHEEL + 0.032, 0.028, 28), treadMat);
      flange.rotation.x = Math.PI / 2;
      flange.position.z = wz - s * 0.068;
      wg.add(flange);

      // High-contrast hub bolt markers for unmistakable rolling physics
      for (let b = 0; b < 6; b++) {
        const ang = (b / 6) * Math.PI * 2;
        const bolt = new THREE.Mesh(
          new THREE.BoxGeometry(0.065, 0.065, 0.16),
          b % 2 === 0 ? new THREE.MeshStandardMaterial({ color: 0xffd147, metalness: 0.4, roughness: 0.35 }) : treadMat
        );
        bolt.position.set(Math.cos(ang) * 0.24, Math.sin(ang) * 0.24, wz + s * 0.004);
        wg.add(bolt);
      }

      // Exposed ventilated steel brake disc (cross-drilled texture + hub bolts) on camera side (+Z)!
      const bDisc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.32, 0.044, 36),
        [treadMat, discMat.clone(), discMat.clone()]
      );
      bDisc.rotation.x = Math.PI / 2;
      bDisc.position.z = wz + s * 0.155;
      wg.add(bDisc);
      brakeDiscs.push(bDisc);

      // Clean cylindrical machined axle hub cap (no bulky black box obscuring rotor!)
      const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.090, 0.065, 20), treadMat);
      hubCap.rotation.x = Math.PI / 2;
      hubCap.position.z = wz + s * 0.182;
      wg.add(hubCap);
    }

    g.add(wg);
    wheelGroups.push(wg);

    // Detailed multi-part hydraulic brake caliper gripping right edge of rotor (100% clear of side frame!)
    const calGroup = new THREE.Group();
    calGroup.position.set(axX + 0.27, 0.02, CONST.TRACK_GAUGE / 2 + 0.17);
    calGroup.rotation.z = -0.10;
    const calMain = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.25, 0.12), caliperMat.clone());
    calGroup.add(calMain);
    const calBracket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.135), frameMat);
    calBracket.position.set(0.065, 0.0, -0.005);
    calGroup.add(calBracket);
    for (const py of [-0.07, 0.07]) {
      const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.14, 14), treadMat);
      piston.rotation.x = Math.PI / 2;
      piston.position.set(-0.02, py, 0.0);
      calGroup.add(piston);
    }
    g.add(calGroup);
    brakeCalipers.push(calMain);
  }

  // Traction Motor Assembly (visible in X-Ray cutaway!)
  const motorGroup = new THREE.Group();
  motorGroup.position.set(0, 0.10, 0);

  const housingMat = new THREE.MeshPhysicalMaterial({
    color: 0x35465d,
    metalness: 0.72,
    roughness: 0.34,
    transparent: true,
    opacity: 1.0,
  });
  const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.76, 24), housingMat);
  housing.rotation.x = Math.PI / 2;
  motorGroup.add(housing);

  // Cooling fins on motor housing
  for (let i = -3; i <= 3; i++) {
    const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.025, 24), housingMat);
    fin.rotation.x = Math.PI / 2;
    fin.position.z = i * 0.095;
    motorGroup.add(fin);
  }

  // Internal Rotor + Copper Stator Windings (glows Cyan in Motor mode, Gold in Generator mode!)
  const rotorGroup = new THREE.Group();
  const rotorCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.72, 20),
    new THREE.MeshStandardMaterial({ color: 0xaab8cc, metalness: 0.92, roughness: 0.22 })
  );
  rotorCore.rotation.x = Math.PI / 2;
  rotorGroup.add(rotorCore);

  const coilMat = new THREE.MeshStandardMaterial({
    color: 0xd97d32,
    metalness: 0.85,
    roughness: 0.28,
    emissive: withMotorGlow ? 0xffc02e : 0x22d3ee,
    emissiveIntensity: 0.8,
  });
  for (let c = 0; c < 12; c++) {
    const a = (c / 12) * Math.PI * 2;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.08, 0.76), coilMat);
    bar.position.set(Math.cos(a) * 0.23, Math.sin(a) * 0.23, 0);
    bar.rotation.z = a;
    rotorGroup.add(bar);
  }
  motorGroup.add(rotorGroup);

  // Outer translucent stator ring glow
  const statorRingMat = new THREE.MeshBasicMaterial({
    color: 0xffd147,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const statorRing = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.038, 12, 32), statorRingMat);
  statorRing.position.z = 0.42;
  motorGroup.add(statorRing);

  // Two-part precision mounting flange + 6 bolts on cutaway motor end for engineering richness
  const flangeRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.022, 10, 28), frameMat);
  flangeRing.position.z = 0.40;
  motorGroup.add(flangeRing);
  for (let b = 0; b < 6; b++) {
    const ba = (b / 6) * Math.PI * 2;
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.05, 8), treadMat);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(Math.cos(ba) * 0.32, Math.sin(ba) * 0.32, 0.42);
    motorGroup.add(bolt);
  }

  g.add(motorGroup);

  return {
    group: g,
    wheelGroups,
    rotorGroup,
    housingMat,
    frameMat,
    coilMat,
    statorRingMat,
    brakeCalipers,
    brakeDiscs,
  };
}

// Build Pantograph whose contact shoe lands precisely at local Y = CONTACT_WIRE_Y - CAR_ROOF_Y (1.27m)
function buildPantograph() {
  const targetH = CONST.CONTACT_WIRE_Y - CONST.CAR_ROOF_Y; // 1.27 m exact
  const g = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({ color: 0xc2ccd8, metalness: 0.88, roughness: 0.25 });
  const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xd9e1e8, metalness: 0.10, roughness: 0.28 });
  const copperShoeMat = new THREE.MeshStandardMaterial({ color: 0xd68c44, metalness: 0.90, roughness: 0.24 });

  // 4 ribbed ceramic insulators
  for (const ix of [-0.55, 0.55]) {
    for (const iz of [-0.42, 0.42]) {
      const ins = new THREE.Group();
      ins.position.set(ix, 0.0, iz);
      for (let r = 0; r < 4; r++) {
        const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.085 - r * 0.008, 0.095 - r * 0.008, 0.045, 16), ceramicMat);
        rib.position.y = 0.03 + r * 0.055;
        ins.add(rib);
      }
      g.add(ins);
    }
  }

  // Base steel frame at y=0.25
  const baseY = 0.25;
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.07, 0.98), frameMat);
  base.position.y = baseY;
  g.add(base);

  // Articulated diamond arms reaching EXACTLY targetH (1.27m)
  const midY = baseY + (targetH - baseY) * 0.50; // ~0.76
  const addBar = (p1, p2, r = 0.026) => {
    const v1 = new THREE.Vector3(...p1);
    const v2 = new THREE.Vector3(...p2);
    const d = v1.distanceTo(v2);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d, 10), frameMat);
    bar.position.copy(v1).add(v2).multiplyScalar(0.5);
    bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v2.clone().sub(v1).normalize());
    g.add(bar);
  };

  for (const sz of [-0.34, 0.34]) {
    addBar([-0.22, baseY + 0.02, sz], [-0.92, midY, sz], 0.026);
    addBar([0.22, baseY + 0.02, sz], [0.92, midY, sz], 0.026);
    addBar([-0.92, midY, sz], [-0.14, targetH - 0.05, sz], 0.022);
    addBar([0.92, midY, sz], [0.14, targetH - 0.05, sz], 0.022);
  }
  addBar([-0.92, midY, -0.36], [-0.92, midY, 0.36], 0.022);
  addBar([0.92, midY, -0.36], [0.92, midY, 0.36], 0.022);

  // Dual copper collector contact shoes centered precisely at Y = targetH
  for (const cx of [-0.14, 0.14]) {
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 1.32), copperShoeMat);
    shoe.position.set(cx, targetH - 0.02, 0);
    g.add(shoe);
  }
  const hornL = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 8), frameMat);
  hornL.position.set(0, targetH - 0.07, -0.78);
  hornL.rotation.x = Math.PI * 0.36;
  g.add(hornL);
  const hornR = hornL.clone();
  hornR.position.z = 0.78;
  hornR.rotation.x = -Math.PI * 0.36;
  g.add(hornR);

  // Contact spark anchor & glow sprite
  const sparkMat = new THREE.SpriteMaterial({
    map: makeGlowSpriteTexture('#ffffff', '#ffd147'),
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sparkSprite = new THREE.Sprite(sparkMat);
  sparkSprite.position.set(0, targetH + 0.02, 0);
  sparkSprite.scale.set(1.2, 1.2, 1);
  g.add(sparkSprite);

  const sparkMatCyan = new THREE.SpriteMaterial({
    map: makeGlowSpriteTexture('#ffffff', '#38e8ff'),
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sparkCyan = new THREE.Sprite(sparkMatCyan);
  sparkCyan.position.set(0, targetH + 0.02, 0);
  sparkCyan.scale.set(0.9, 0.9, 1);
  g.add(sparkCyan);

  return { group: g, sparkSprite, sparkCyan, contactLocalY: targetH };
}

// Build complete KRL JR 205 Commuter Line Lead Car (car 1 + subtle tail car behind it)
function buildKrlTrain(bodyTex, bogieTex, rotorTex, signText, facingDir = 1) {
  const train = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    map: bodyTex.map,
    bumpMap: bodyTex.bumpMap,
    bumpScale: 0.025,
    roughnessMap: bodyTex.roughnessMap,
    roughness: 0.42,
    metalness: 0.78,
    clearcoat: 0.45,
    clearcoatRoughness: 0.22,
    transparent: true,
    opacity: 1.0,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x4c5868,
    roughness: 0.65,
    metalness: 0.42,
    bumpMap: bogieTex.bumpMap,
    bumpScale: 0.015,
  });
  const skirtMat = new THREE.MeshStandardMaterial({
    color: 0x263140,
    roughness: 0.58,
    metalness: 0.62,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e3a5c,
    roughness: 0.08,
    metalness: 0.12,
    transmission: 0.35,
    ior: 1.52,
    reflectivity: 0.92,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.84,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x171f2a, roughness: 0.55, metalness: 0.45 });
  const redFaceMat = new THREE.MeshPhysicalMaterial({
    color: 0xc2232c,
    roughness: 0.26,
    metalness: 0.35,
    clearcoat: 0.65,
    clearcoatRoughness: 0.18,
  });
  const yellowFaceMat = new THREE.MeshStandardMaterial({ color: 0xf4c430, roughness: 0.30, metalness: 0.25 });

  // Main body shell centered at x=0, spans CAR_LEN=15.2
  const bodyH = CONST.CAR_ROOF_Y - CONST.CAR_FLOOR_Y; // 2.64 m
  const bodyCenterY = CONST.CAR_FLOOR_Y + bodyH / 2;

  const sideWallGeo = new THREE.BoxGeometry(CONST.CAR_LEN, bodyH, 0.14);
  const frontWallMat = bodyMat.clone();
  const frontWall = new THREE.Mesh(sideWallGeo, frontWallMat);
  frontWall.position.set(0, bodyCenterY, CONST.CAR_W / 2 - 0.07);
  frontWall.castShadow = true;
  frontWall.receiveShadow = true;
  train.add(frontWall);

  const rearWall = new THREE.Mesh(sideWallGeo, bodyMat);
  rearWall.position.set(0, bodyCenterY, -(CONST.CAR_W / 2 - 0.07));
  rearWall.castShadow = true;
  train.add(rearWall);

  // Underframe & recessed interior floor (visible during X-Ray)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(CONST.CAR_LEN, 0.18, CONST.CAR_W - 0.1), skirtMat);
  floor.position.set(0, CONST.CAR_FLOOR_Y + 0.02, 0);
  train.add(floor);

  // Warm interior ceiling strip glow visible through side windows!
  const interiorGlow = new THREE.Mesh(
    new THREE.BoxGeometry(CONST.CAR_LEN - 1.2, 0.08, CONST.CAR_W - 0.8),
    new THREE.MeshBasicMaterial({ color: 0xffe4b5 })
  );
  interiorGlow.position.set(0, CONST.CAR_ROOF_Y - 0.24, 0);
  train.add(interiorGlow);

  // Curved stainless roof + AC pods
  const roof = new THREE.Mesh(new THREE.BoxGeometry(CONST.CAR_LEN + 0.1, 0.26, CONST.CAR_W + 0.02), roofMat);
  roof.position.set(0, CONST.CAR_ROOF_Y - 0.05, 0);
  roof.castShadow = true;
  train.add(roof);

  // Two roof AC units (AU75G style authentic JR 205!)
  for (const ax of [-3.9, 1.4]) {
    const ac = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.34, 1.72), roofMat);
    ac.position.set(ax, CONST.CAR_ROOF_Y + 0.18, 0);
    train.add(ac);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.04, 1.25), trimMat);
    grille.position.set(ax, CONST.CAR_ROOF_Y + 0.36, 0);
    train.add(grille);
  }

  // Framed sliding doors & tinted windows along both sides (3 door pairs!)
  for (const s of [-1, 1]) {
    const wz = s * (CONST.CAR_W / 2 + 0.008);
    // 3 doors
    for (const dx of [-4.6, 0.0, 4.6]) {
      const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.02, 0.05), trimMat);
      doorFrame.position.set(dx, CONST.CAR_FLOOR_Y + 1.06, wz);
      train.add(doorFrame);
      for (const leaf of [-0.34, 0.34]) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.82, 0.065), glassMat);
        win.position.set(dx + leaf, CONST.CAR_FLOOR_Y + 1.42, wz + s * 0.005);
        train.add(win);
      }
    }
    // Passenger windows between doors
    for (const wx of [-6.45, -2.3, 2.3, 6.45]) {
      const wW = Math.abs(wx) > 5 ? 1.5 : 2.35;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(wW + 0.12, 0.98, 0.05), trimMat);
      frame.position.set(wx, CONST.CAR_FLOOR_Y + 1.52, wz);
      train.add(frame);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(wW, 0.86, 0.068), glassMat);
      pane.position.set(wx, CONST.CAR_FLOOR_Y + 1.52, wz + s * 0.006);
      train.add(pane);
    }
  }

  // Cab Front Mask (at +facingDir * CAR_LEN/2)
  const cabX = facingDir * (CONST.CAR_LEN / 2);
  const cabGroup = new THREE.Group();
  cabGroup.position.set(cabX, 0, 0);
  if (facingDir < 0) cabGroup.rotation.y = Math.PI;

  const faceMain = new THREE.Mesh(new THREE.BoxGeometry(0.42, bodyH + 0.08, CONST.CAR_W + 0.02), redFaceMat);
  faceMain.position.set(0.12, bodyCenterY, 0);
  faceMain.castShadow = true;
  cabGroup.add(faceMain);

  // Yellow lower front chevron bar
  const faceYellow = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, CONST.CAR_W + 0.04), yellowFaceMat);
  faceYellow.position.set(0.13, CONST.CAR_FLOOR_Y + 0.56, 0);
  cabGroup.add(faceYellow);

  // Dual cab windshields with wipers
  for (const wz of [-0.66, 0.66]) {
    const wf = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.98, 1.06), trimMat);
    wf.position.set(0.32, CONST.CAR_FLOOR_Y + 1.62, wz);
    cabGroup.add(wf);
    const wp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.86, 0.94), glassMat);
    wp.position.set(0.33, CONST.CAR_FLOOR_Y + 1.62, wz);
    cabGroup.add(wp);
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.52, 0.04), trimMat);
    wiper.position.set(0.41, CONST.CAR_FLOOR_Y + 1.46, wz + 0.1);
    wiper.rotation.x = 0.25;
    cabGroup.add(wiper);
  }

  // LED destination sign
  const signMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 0.30),
    new THREE.MeshBasicMaterial({ map: makeSignTexture(signText, 'COMMUTER LINE', '#0a1424', '#ffd147') })
  );
  signMesh.rotation.y = Math.PI / 2;
  signMesh.position.set(0.36, CONST.CAR_ROOF_Y - 0.32, 0);
  cabGroup.add(signMesh);

  // Dual Practical LED Headlights + Volumetric Cones!
  const hlMats = [];
  const hlCones = [];
  for (const hz of [-0.88, 0.88]) {
    const hlMat = new THREE.MeshStandardMaterial({
      color: 0xfff6dc,
      emissive: 0xffe49c,
      emissiveIntensity: 3.4,
      roughness: 0.1,
    });
    hlMats.push(hlMat);
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.10, 18), hlMat);
    hl.rotation.z = Math.PI / 2;
    hl.position.set(0.34, CONST.CAR_FLOOR_Y + 0.56, hz);
    cabGroup.add(hl);

    // Volumetric headlight cone
    const coneMat = makeVolumetricConeMat(0xffeab8, 0.22);
    hlCones.push(coneMat);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.85, 11.5, 22, 1, true), coneMat);
    cone.rotation.z = Math.PI / 2;
    cone.position.set(6.1, CONST.CAR_FLOOR_Y + 0.42, hz);
    cabGroup.add(cone);
  }

  // Red tail marker lamps
  for (const tz of [-1.14, 1.14]) {
    const tl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, 0.08, 12),
      new THREE.MeshStandardMaterial({ color: 0xff3b3b, emissive: 0xff2222, emissiveIntensity: 2.2 })
    );
    tl.rotation.z = Math.PI / 2;
    tl.position.set(0.35, CONST.CAR_FLOOR_Y + 0.56, tz);
    cabGroup.add(tl);
  }

  // Coupler & skirt cowcatcher
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.52, CONST.CAR_W - 0.18), skirtMat);
  skirt.position.set(0.08, CONST.CAR_FLOOR_Y - 0.30, 0);
  cabGroup.add(skirt);
  const coupler = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.24, 0.32), trimMat);
  coupler.position.set(0.55, CONST.CAR_FLOOR_Y - 0.24, 0);
  cabGroup.add(coupler);

  train.add(cabGroup);

  // Rear gangway / coupled trailing car body (gives endless commuter train scale!)
  const tailX = -facingDir * (CONST.CAR_LEN + 0.48);
  const gangway = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.15, 1.65), trimMat);
  gangway.position.set(-facingDir * (CONST.CAR_LEN / 2 + 0.24), CONST.CAR_FLOOR_Y + 1.12, 0);
  train.add(gangway);

  const trailer = new THREE.Mesh(new THREE.BoxGeometry(CONST.CAR_LEN, bodyH, CONST.CAR_W - 0.02), bodyMat);
  trailer.position.set(tailX, bodyCenterY, 0);
  train.add(trailer);
  const tRoof = new THREE.Mesh(new THREE.BoxGeometry(CONST.CAR_LEN, 0.26, CONST.CAR_W), roofMat);
  tRoof.position.set(tailX, CONST.CAR_ROOF_Y - 0.05, 0);
  train.add(tRoof);

  // Two Bogies under lead car (front bogie at +4.45*facingDir, rear bogie at -4.45*facingDir)
  const bogieFront = buildBogie(bogieTex, rotorTex, true);
  bogieFront.group.position.set(facingDir * 4.45, CONST.AXLE_Y, 0);
  train.add(bogieFront.group);

  const bogieRear = buildBogie(bogieTex, rotorTex, true);
  bogieRear.group.position.set(-facingDir * 4.45, CONST.AXLE_Y, 0);
  train.add(bogieRear.group);

  // One simplified bogie under trailer end
  const bogieTrailer = buildBogie(bogieTex, rotorTex, false);
  bogieTrailer.group.position.set(tailX + facingDir * 4.45, CONST.AXLE_Y, 0);
  train.add(bogieTrailer.group);

  // Roof Pantograph (positioned at -facingDir * 4.45? Let's put at x = 4.45 for tight X-ray & climb!)
  const pantoX = facingDir * 4.45;
  const panto = buildPantograph();
  panto.group.position.set(pantoX, CONST.CAR_ROOF_Y, 0);
  train.add(panto.group);

  // Internal Busbar energy tube (connects front bogie traction motor straight up to pantograph!)
  const busCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(pantoX, CONST.AXLE_Y + 0.25, 0.35),
    new THREE.Vector3(pantoX, CONST.CAR_FLOOR_Y + 0.25, 0.62),
    new THREE.Vector3(pantoX, CONST.CAR_FLOOR_Y + 1.45, 0.65),
    new THREE.Vector3(pantoX, CONST.CAR_ROOF_Y - 0.15, 0.48),
    new THREE.Vector3(pantoX, CONST.CAR_ROOF_Y + 0.35, 0.0),
    new THREE.Vector3(pantoX, CONST.CONTACT_WIRE_Y - 0.02, 0.0),
  ]);
  const busMat = makeEnergyStreamMat(0xffd147, 0x38e8ff);
  const busTube = new THREE.Mesh(new THREE.TubeGeometry(busCurve, 56, 0.095, 12, false), busMat);
  train.add(busTube);

  // Secondary parallel halo tube for volumetric bloom richness
  const busHaloMat = makeEnergyStreamMat(0xffd147, 0x38e8ff);
  const busHalo = new THREE.Mesh(new THREE.TubeGeometry(busCurve, 44, 0.21, 10, false), busHaloMat);
  train.add(busHalo);

  // X-Ray glass frame outline on front side wall so cutaway reads like engineering cinema
  const xrayEdge = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(CONST.CAR_LEN, bodyH, 0.16)),
    new THREE.LineBasicMaterial({ color: 0x38e8ff, transparent: true, opacity: 0.0 })
  );
  xrayEdge.position.set(0, bodyCenterY, CONST.CAR_W / 2 - 0.07);
  train.add(xrayEdge);

  return {
    group: train,
    frontWallMat,
    xrayEdgeMat: xrayEdge.material,
    bogieFront,
    bogieRear,
    bogieTrailer,
    panto,
    pantoLocalX: pantoX,
    busMat,
    busHaloMat,
    hlMats,
    hlCones,
  };
}

// Build complete station world with Instance Scattering, Practical Lights, Puddle Refraction & Catenary
export function buildStationWorld(scene) {
  const platformTex = makePlatformTextures();
  const tactileTex = makeTactileTextures();
  const ballastTex = makeBallastTextures();
  const bogieTex = makeBogieMetalTextures();
  const rotorTex = makeBrakeRotorTextures();
  const krlBodyTex = makeKrlBodyTextures();

  // 1. Twilight Electric Sky Dome (bright twilight blue-indigo, ZERO crushed black!)
  const skyGeo = new THREE.SphereGeometry(140, 32, 18);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      cTop: { value: new THREE.Color(0x16294a) },
      cMid: { value: new THREE.Color(0x284775) },
      cHor: { value: new THREE.Color(0x526b8f) },
      cGlow: { value: new THREE.Color(0xdc9c64) },
    },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 cTop; uniform vec3 cMid; uniform vec3 cHor; uniform vec3 cGlow;
      varying vec3 vPos;
      void main() {
        vec3 d = normalize(vPos);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(cHor, cMid, smoothstep(0.0, 0.28, h));
        col = mix(col, cTop, smoothstep(0.24, 0.85, h));
        float sunset = pow(max(0.0, dot(normalize(vec3(d.x, d.y + 0.05, d.z)), normalize(vec3(0.82, 0.14, -0.55)))), 4.0);
        col += cGlow * sunset * 0.32;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // Distant Jakarta skyline silhouette with warm glowing windows (depth richness!)
  const cityGroup = new THREE.Group();
  const cityMat = new THREE.MeshStandardMaterial({ color: 0x1e304c, roughness: 0.88, metalness: 0.15 });
  const winGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd792 });
  let cSeed = 42;
  const crand = () => { cSeed = (Math.imul(1664525, cSeed) + 1013904223) >>> 0; return cSeed / 4294967296; };
  for (let i = 0; i < 38; i++) {
    const bw = 3.2 + crand() * 5.8;
    const bh = 9.0 + crand() * 26.0;
    const bx = -75 + i * 4.2 + (crand() - 0.5) * 2.0;
    const bz = -24 - crand() * 28;
    const tower = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bw * 0.85), cityMat);
    tower.position.set(bx, bh / 2 - 1, bz);
    cityGroup.add(tower);

    // Subtle practical window bands
    for (let wy = 3; wy < bh - 2; wy += 2.8) {
      if (crand() > 0.38) {
        const band = new THREE.Mesh(new THREE.PlaneGeometry(bw * 0.72, 0.22), winGlowMat);
        band.position.set(bx, wy, bz + bw * 0.43 + 0.02);
        cityGroup.add(band);
      }
    }
  }
  scene.add(cityGroup);

  // 2. Ground Ballast Bed & Instance-Scattered Gravel Stones (900 instances!)
  const ballastBed = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 32),
    new THREE.MeshStandardMaterial({
      map: ballastTex.map,
      bumpMap: ballastTex.bumpMap,
      bumpScale: 0.08,
      roughnessMap: ballastTex.roughnessMap,
      roughness: 0.92,
      metalness: 0.05,
    })
  );
  ballastBed.rotation.x = -Math.PI / 2;
  ballastBed.position.y = 0.0;
  ballastBed.receiveShadow = true;
  scene.add(ballastBed);

  // Instanced ballast gravel stones
  const stoneGeo = new THREE.DodecahedronGeometry(0.085, 0);
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x77716a, roughness: 0.92, metalness: 0.04 });
  const STONE_COUNT = 920;
  const stones = new THREE.InstancedMesh(stoneGeo, stoneMat, STONE_COUNT);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  for (let i = 0; i < STONE_COUNT; i++) {
    const sx = (crand() - 0.5) * 90;
    // Strictly inside track ballast corridor (never stray onto foreground concrete apron at Z > 3.05!)
    const sz = -4.05 + crand() * 6.95;
    const sc = 0.55 + crand() * 1.15;
    dummy.position.set(sx, 0.03 + crand() * 0.04, sz);
    dummy.rotation.set(crand() * 3, crand() * 3, crand() * 3);
    dummy.scale.set(sc * 1.2, sc * 0.58, sc);
    dummy.updateMatrix();
    stones.setMatrixAt(i, dummy.matrix);
    const v = 0.34 + crand() * 0.28;
    col.setRGB(v * 1.04, v * 0.98, v * 0.92);
    stones.setColorAt(i, col);
  }
  stones.instanceMatrix.needsUpdate = true;
  stones.instanceColor.needsUpdate = true;
  scene.add(stones);

  // 3. Twin Railway Tracks (Cape gauge 1.067m, instanced sleepers + Pandrol clips!)
  const sleeperGeo = new THREE.BoxGeometry(0.24, 0.14, 2.02);
  const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x7b8088, roughness: 0.88, metalness: 0.08 });
  const railMatTop = new THREE.MeshStandardMaterial({ color: 0xcbd5e2, metalness: 0.94, roughness: 0.18 });
  const railMatWeb = new THREE.MeshStandardMaterial({ color: 0x5c463a, metalness: 0.65, roughness: 0.72 });
  const clipGeo = new THREE.BoxGeometry(0.08, 0.06, 0.09);
  const clipMat = new THREE.MeshStandardMaterial({ color: 0x3b3532, metalness: 0.78, roughness: 0.55 });

  const sleeperSpacing = 0.62;
  const xMin = -54, xMax = 66;
  const nSleepers = Math.floor((xMax - xMin) / sleeperSpacing);

  for (const tz of [CONST.TRACK1_Z, CONST.TRACK2_Z]) {
    const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, nSleepers);
    const clips = new THREE.InstancedMesh(clipGeo, clipMat, nSleepers * 4);
    sleepers.receiveShadow = true;
    let ci = 0;
    for (let i = 0; i < nSleepers; i++) {
      const sx = xMin + i * sleeperSpacing;
      dummy.position.set(sx, 0.07, tz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      sleepers.setMatrixAt(i, dummy.matrix);

      for (const rz of [-CONST.TRACK_GAUGE / 2, CONST.TRACK_GAUGE / 2]) {
        for (const cz of [-0.085, 0.085]) {
          dummy.position.set(sx, 0.16, tz + rz + cz);
          dummy.updateMatrix();
          clips.setMatrixAt(ci++, dummy.matrix);
        }
      }
    }
    scene.add(sleepers);
    scene.add(clips);

    // Rail heads & webs
    const railLen = xMax - xMin + 4;
    for (const s of [-1, 1]) {
      const rz = tz + s * (CONST.TRACK_GAUGE / 2);
      const web = new THREE.Mesh(new THREE.BoxGeometry(railLen, 0.11, 0.06), railMatWeb);
      web.position.set((xMin + xMax) / 2, 0.195, rz);
      scene.add(web);
      const head = new THREE.Mesh(new THREE.BoxGeometry(railLen, 0.055, 0.075), railMatTop);
      head.position.set((xMin + xMax) / 2, CONST.RAIL_TOP_Y - 0.025, rz);
      scene.add(head);
    }
  }

  // Side Platform moved to FAR SIDE behind Track 2 (Z = -4.15 .. -10.5) so Track 1 bogies,
  // wheels, brake discs & X-Ray traction motors are 100% UNOBSTRUCTED from the camera!
  const platW = 86, platD = 6.2;
  const plat = new THREE.Mesh(
    new THREE.BoxGeometry(platW, CONST.PLATFORM_Y, platD),
    new THREE.MeshStandardMaterial({
      map: platformTex.map,
      bumpMap: platformTex.bumpMap,
      bumpScale: 0.032,
      roughnessMap: platformTex.roughnessMap,
      roughness: 0.85,
      metalness: 0.10,
    })
  );
  plat.position.set(8, CONST.PLATFORM_Y / 2, -4.18 - platD / 2);
  plat.receiveShadow = true;
  scene.add(plat);

  // Yellow safety edge stripe + bumped tactile guiding block on station platform facing Track 2
  const edgeStripe = new THREE.Mesh(
    new THREE.BoxGeometry(platW, 0.02, 0.24),
    new THREE.MeshStandardMaterial({ color: 0xf0be2e, roughness: 0.55, metalness: 0.08 })
  );
  edgeStripe.position.set(8, CONST.PLATFORM_Y + 0.01, -4.34);
  scene.add(edgeStripe);

  const tactile = new THREE.Mesh(
    new THREE.BoxGeometry(platW, 0.024, 0.36),
    new THREE.MeshStandardMaterial({
      map: tactileTex.map,
      bumpMap: tactileTex.bumpMap,
      bumpScale: 0.045,
      roughness: 0.52,
      metalness: 0.06,
    })
  );
  tactile.position.set(8, CONST.PLATFORM_Y + 0.012, -4.88);
  scene.add(tactile);

  // Low foreground trackside inspection apron (Y = 0.08m — NEVER blocks bogie/wheels!)
  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(platW, 0.08, 6.2),
    new THREE.MeshStandardMaterial({
      map: platformTex.map,
      bumpMap: platformTex.bumpMap,
      bumpScale: 0.022,
      roughnessMap: platformTex.roughnessMap,
      roughness: 0.78,
      metalness: 0.12,
    })
  );
  apron.position.set(8, 0.04, 6.15);
  apron.receiveShadow = true;
  scene.add(apron);

  // Rainwater puddle shader patches on foreground apron (reflects lights & 1.500V DC sparks!)
  const puddleMat = makePuddleShaderMat();
  for (const [px, pz, sx, sz] of [
    [-3.5, 4.45, 5.4, 2.2],
    [6.5, 4.35, 6.2, 2.5],
    [16.5, 4.55, 5.4, 2.2],
    [-13.0, 4.40, 4.8, 2.1],
  ]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), puddleMat);
    p.rotation.x = -Math.PI / 2;
    p.position.set(px, 0.088, pz);
    scene.add(p);
  }

  // 5. Station Canopy over rear platform (Z = -7.2) with warm practical LEDs & volumetric shafts!
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b485a, metalness: 0.72, roughness: 0.42 });
  const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(platW, 0.24, 6.2), steelMat);
  canopyRoof.position.set(8, 7.15, -6.9);
  canopyRoof.castShadow = true;
  scene.add(canopyRoof);

  const lampCones = [];
  for (let cx = -24; cx <= 40; cx += 12) {
    const colMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 6.05, 14), steelMat);
    colMesh.position.set(cx, CONST.PLATFORM_Y + 3.02, -7.8);
    colMesh.castShadow = true;
    scene.add(colMesh);

    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.30, 5.4), steelMat);
    beam.position.set(cx, 6.92, -6.8);
    scene.add(beam);

    // Practical overhead LED strip lamp
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.10, 0.28),
      new THREE.MeshBasicMaterial({ color: 0xfff0cc })
    );
    strip.position.set(cx, 6.84, -5.2);
    scene.add(strip);

    // Volumetric down-light cone illuminating station platform & KRL 2
    const coneMat = makeVolumetricConeMat(0xffe9ba, 0.13);
    lampCones.push(coneMat);
    const lCone = new THREE.Mesh(new THREE.ConeGeometry(3.2, 5.8, 18, 1, true), coneMat);
    lCone.position.set(cx, 4.0, -5.2);
    scene.add(lCone);

    // Overhead station signage positioned cleanly BETWEEN canopy beams & gantry masts!
    if (cx === 0 || cx === 12 || cx === 24) {
      const signBoard = new THREE.Mesh(
        new THREE.BoxGeometry(3.8, 0.96, 0.14),
        new THREE.MeshBasicMaterial({ map: makeSignTexture('STASIUN KRL', 'JARINGAN 1.500 V DC', '#0c1c33', '#38e8ff') })
      );
      signBoard.position.set(cx + 5.6, 5.95, -4.65);
      scene.add(signBoard);
    }
  }

  // Signal light pole at station exit (practical green glow!)
  const sigPole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 5.4, 10), steelMat);
  sigPole.position.set(27.5, 2.7, -0.35);
  scene.add(sigPole);
  const sigHead = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.35, 0.42), new THREE.MeshStandardMaterial({ color: 0x1e252f }));
  sigHead.position.set(27.5, 5.05, -0.35);
  scene.add(sigHead);
  const sigGreen = new THREE.Mesh(
    new THREE.CircleGeometry(0.15, 18),
    new THREE.MeshBasicMaterial({ color: 0x3ef58a })
  );
  sigGreen.position.set(27.21, 5.32, -0.35);
  sigGreen.rotation.y = -Math.PI / 2;
  scene.add(sigGreen);

  // 6. Cantilever Catenary Portals (rear masts ONLY — zero vertical poles blocking Track 1 camera view!)
  const wireMat = new THREE.MeshStandardMaterial({ color: 0xaab8cc, metalness: 0.86, roughness: 0.28 });
  const feederMat = new THREE.MeshStandardMaterial({ color: 0x728296, metalness: 0.72, roughness: 0.42 });

  for (let gx = -28; gx <= 52; gx += 20) {
    const mRear = new THREE.Mesh(new THREE.BoxGeometry(0.36, 7.8, 0.36), steelMat);
    mRear.position.set(gx, 3.9, -4.45);
    scene.add(mRear);
    // Cantilever arm reaching across Track 2 & Track 1 above contact wire (no front mast blocking shots!)
    const span = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 7.4), steelMat);
    span.position.set(gx, 6.55, -0.85);
    scene.add(span);
    // Cross-track 1.500V DC feeder jumper connecting Track 1 & Track 2
    const jumper = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 4.35, 8), feederMat);
    jumper.rotation.x = Math.PI / 2;
    jumper.position.set(gx, CONST.CONTACT_WIRE_Y + 0.08, -0.30);
    scene.add(jumper);
  }

  for (const tz of [CONST.TRACK1_Z, CONST.TRACK2_Z]) {
    const contact = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 120, 8), wireMat);
    contact.rotation.z = Math.PI / 2;
    contact.position.set(6, CONST.CONTACT_WIRE_Y, tz);
    scene.add(contact);

    const messenger = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 120, 8), wireMat);
    messenger.rotation.z = Math.PI / 2;
    messenger.position.set(6, CONST.MESSENGER_Y, tz);
    scene.add(messenger);

    // Instanced vertical droppers connecting messenger <-> contact wire
    const nDrop = 40;
    const dropGeo = new THREE.CylinderGeometry(0.009, 0.009, CONST.MESSENGER_Y - CONST.CONTACT_WIRE_Y, 6);
    const drops = new THREE.InstancedMesh(dropGeo, wireMat, nDrop);
    for (let d = 0; d < nDrop; d++) {
      dummy.position.set(-48 + d * 2.8, (CONST.MESSENGER_Y + CONST.CONTACT_WIRE_Y) / 2, tz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      drops.setMatrixAt(d, dummy.matrix);
    }
    scene.add(drops);
  }

  // 7. Build TWO KRL JR 205 Commuter Trains!
  const krl1 = buildKrlTrain(krlBodyTex, bogieTex, rotorTex, 'JKT KOTA', 1);
  krl1.group.position.set(-2.0, 0, CONST.TRACK1_Z);
  scene.add(krl1.group);

  const krl2 = buildKrlTrain(krlBodyTex, bogieTex, rotorTex, 'BOGOR', 1);
  krl2.group.position.set(16.0, 0, CONST.TRACK2_Z);
  scene.add(krl2.group);

  // 8. Volumetric Overhead Catenary Pulse Stream (Track 1 pantograph -> Feeder -> Track 2 pantograph!)
  const catCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-4.0, CONST.CONTACT_WIRE_Y, CONST.TRACK1_Z),
    new THREE.Vector3(6.5, CONST.CONTACT_WIRE_Y, CONST.TRACK1_Z),
    new THREE.Vector3(16.0, CONST.CONTACT_WIRE_Y + 0.06, CONST.TRACK1_Z),
    new THREE.Vector3(16.0, CONST.CONTACT_WIRE_Y + 0.09, -0.30),
    new THREE.Vector3(16.0, CONST.CONTACT_WIRE_Y + 0.06, CONST.TRACK2_Z),
    new THREE.Vector3(24.0, CONST.CONTACT_WIRE_Y, CONST.TRACK2_Z),
    new THREE.Vector3(38.0, CONST.CONTACT_WIRE_Y, CONST.TRACK2_Z),
  ]);
  const catStreamMat = makeEnergyStreamMat(0xffd147, 0x38e8ff);
  const catStream = new THREE.Mesh(new THREE.TubeGeometry(catCurve, 96, 0.11, 12, false), catStreamMat);
  scene.add(catStream);

  const catHaloMat = makeEnergyStreamMat(0xffd147, 0x38e8ff);
  const catHalo = new THREE.Mesh(new THREE.TubeGeometry(catCurve, 72, 0.28, 10, false), catHaloMat);
  scene.add(catHalo);

  // 9. Acoustic Desing Wave Rings around KRL 1 bogie/pantograph (S02!)
  const waveRings = [];
  for (let i = 0; i < 4; i++) {
    const rm = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0x38e8ff : 0xffd147,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.49, 40), rm);
    ring.rotation.y = 0;
    scene.add(ring);
    waveRings.push({ mesh: ring, mat: rm });
  }

  // 10. Instanced Flowing Electron Packets + Pantograph Arc Sparks + Fine Drizzle Mist!
  const electronGeo = new THREE.SphereGeometry(0.085, 10, 8);
  const electronMat = new THREE.MeshBasicMaterial({ color: 0xffe478 });
  const ELECTRON_COUNT = 64;
  const electrons = new THREE.InstancedMesh(electronGeo, electronMat, ELECTRON_COUNT);
  electrons.frustumCulled = false;
  scene.add(electrons);

  const sparkGeo = new THREE.BoxGeometry(0.045, 0.045, 0.22);
  const sparkMatInst = new THREE.MeshBasicMaterial({ color: 0xfff2a8 });
  const SPARK_COUNT = 48;
  const sparks = new THREE.InstancedMesh(sparkGeo, sparkMatInst, SPARK_COUNT);
  sparks.frustumCulled = false;
  scene.add(sparks);

  // Subtle fine drizzle streaks kept in mid/far plane so NEVER clipping across camera lens on Frame 0!
  const rainGeo = new THREE.BoxGeometry(0.007, 0.42, 0.007);
  const rainMat = new THREE.MeshBasicMaterial({ color: 0xaecbf5, transparent: true, opacity: 0.14, depthWrite: false });
  const RAIN_COUNT = 220;
  const rainSeeds = [];
  const rain = new THREE.InstancedMesh(rainGeo, rainMat, RAIN_COUNT);
  rain.frustumCulled = false;
  for (let i = 0; i < RAIN_COUNT; i++) {
    rainSeeds.push({
      x: -24 + crand() * 58,
      y: crand() * 11,
      z: -6.5 + crand() * 7.8,
      speed: 7.5 + crand() * 3.5,
    });
  }
  scene.add(rain);

  return {
    krl1,
    krl2,
    catCurve,
    catStream,
    catStreamMat,
    catHalo,
    catHaloMat,
    puddleMat,
    lampCones,
    waveRings,
    electrons,
    sparks,
    rain,
    rainSeeds,
    dummy,
    sigGreen,
    setCatenaryCurve(p0, p1) {
      // Update curve endpoints cleanly without GC spike: keep prebuilt curve static around rail corridor
      void p0; void p1;
    },
  };
}
