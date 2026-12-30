// Main WebGL renderer with ALL Railan STYLE EFFECTS:
//   procedural noise, PMREM softbox keylight, bump mapping, instance scattering,
//   roughness variation, water/glass refraction, practical lights, volumetric streams,
//   depth of field, selective UnrealBloomPass + cinematic color grade (no crushed blacks!).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildSoftboxEnvironment } from './textures.js';
import { buildStationWorld, CONST } from './models.js';
import { evaluateWorldState, DURATION } from './shots.js';

const W = 1080;
const H = 1920;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (t) => { const c = clamp(t); return c * c * (3 - 2 * c); };

// Combined Subtle Depth-of-Field Bokeh + Warm-Twilight Color Grade ShaderPass
const CinematicGradeDofShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(W, H) },
    uDofAmount: { value: 0.25 },
    uFocusY: { value: 0.52 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uDofAmount;
    uniform float uFocusY;
    varying vec2 vUv;

    void main() {
      // Gentle vertical tilt-shift / shallow-DoF blur away from subject band
      float distFocus = smoothstep(0.18, 0.56, abs(vUv.y - uFocusY));
      float r = distFocus * uDofAmount * 2.6;
      vec2 px = vec2(1.0) / uResolution;

      vec3 col = texture2D(tDiffuse, vUv).rgb;
      if (r > 0.08) {
        vec3 acc = col * 0.24;
        acc += texture2D(tDiffuse, vUv + px * vec2( r,  0.0)).rgb * 0.12;
        acc += texture2D(tDiffuse, vUv + px * vec2(-r,  0.0)).rgb * 0.12;
        acc += texture2D(tDiffuse, vUv + px * vec2( 0.0,  r)).rgb * 0.12;
        acc += texture2D(tDiffuse, vUv + px * vec2( 0.0, -r)).rgb * 0.12;
        acc += texture2D(tDiffuse, vUv + px * vec2( r * 0.7,  r * 0.7)).rgb * 0.07;
        acc += texture2D(tDiffuse, vUv + px * vec2(-r * 0.7,  r * 0.7)).rgb * 0.07;
        acc += texture2D(tDiffuse, vUv + px * vec2( r * 0.7, -r * 0.7)).rgb * 0.07;
        acc += texture2D(tDiffuse, vUv + px * vec2(-r * 0.7, -r * 0.7)).rgb * 0.07;
        col = acc;
      }

      // Soft filmic highlight roll-off to eliminate clipped whiteout glare on metallic highlights
      col = col / (1.0 + col * 0.16);
      col *= 1.08;

      // Film color grade: subtle teal-blue lifted shadows + warm golden highlights (NO crushed blacks!)
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      col = max(col, vec3(0.018, 0.028, 0.046)); // soft shadow floor
      vec3 shadowTint = vec3(0.95, 1.00, 1.08);
      vec3 highlightTint = vec3(1.05, 1.01, 0.94);
      col *= mix(shadowTint, highlightTint, smoothstep(0.15, 0.85, lum));

      // Mild saturation polish
      col = mix(vec3(lum), col, 1.12);

      // Gentle optical vignette
      vec2 vc = (vUv - 0.5) * vec2(1.0, 0.92);
      float vig = smoothstep(0.92, 0.38, length(vc));
      col *= mix(0.84, 1.0, vig);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

async function init() {
  // Enable safe-area overlay if ?safe=1
  if (new URLSearchParams(location.search).get('safe') === '1') {
    document.getElementById('safe-debug').classList.add('show');
  }

  // Wait for local webfonts
  await document.fonts.ready;

  // Load synced words & captions
  const wordsRef = await (await fetch('./config/words_ref.json')).json();
  const captions = wordsRef.captions || [];

  // Renderer setup
  const canvas = document.getElementById('scene-canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  renderer.setSize(W, H, false);
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1f3352);
  scene.fog = new THREE.FogExp2(0x284366, 0.0115);

  // Softbox PMREM Environment!
  scene.environment = buildSoftboxEnvironment(renderer);
  scene.environmentIntensity = 1.15;

  // Key, Fill, Rim Lighting (bright, dramatic, zero crushed shadows!)
  const hemi = new THREE.HemisphereLight(0x9ac6ff, 0x3f4c63, 1.05);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff0d4, 2.35);
  keyLight.position.set(16, 20, 18);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 70;
  keyLight.shadow.camera.left = -28;
  keyLight.shadow.camera.right = 28;
  keyLight.shadow.camera.top = 18;
  keyLight.shadow.camera.bottom = -10;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x74d8ff, 1.45);
  rimLight.position.set(-14, 11, -14);
  scene.add(rimLight);

  // Soft trackside fill light so bogie wheels, brake discs & steel textures are NEVER crushed dark!
  const trackFill = new THREE.DirectionalLight(0xcbe0ff, 1.35);
  trackFill.position.set(4, 3.5, 18);
  scene.add(trackFill);

  // Dynamic practical spark point lights at pantographs & overhead pulse
  const sparkLight1 = new THREE.PointLight(0xffd147, 0.0, 18, 1.4);
  scene.add(sparkLight1);
  const sparkLight2 = new THREE.PointLight(0x38e8ff, 0.0, 18, 1.4);
  scene.add(sparkLight2);
  const motorLight = new THREE.PointLight(0xffd147, 0.0, 8, 1.5);
  scene.add(motorLight);

  const camera = new THREE.PerspectiveCamera(50, W / H, 0.1, 220);

  // Build World
  const world = buildStationWorld(scene);

  // Postprocessing: Render -> Selective Bloom -> DoF + Color Grade -> Output
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(W, H), 0.26, 0.48, 0.96);
  composer.addPass(bloomPass);
  const gradePass = new ShaderPass(CinematicGradeDofShader);
  composer.addPass(gradePass);
  composer.addPass(new OutputPass());

  // DOM handles
  const dom = {
    whip: document.getElementById('whip-overlay'),
    flash: document.getElementById('impact-flash'),
    desing: document.getElementById('desing-chip'),
    kampas: document.getElementById('kampas-chip'),
    xrayHud: document.getElementById('xray-hud'),
    xrayPill: document.getElementById('xray-mode-pill'),
    xrayDot: document.getElementById('xray-mode-dot'),
    xrayText: document.getElementById('xray-mode-text'),
    mass: document.getElementById('mass-chip'),
    volt: document.getElementById('volt-badge'),
    graph: document.getElementById('graph-layer'),
    gNum: document.getElementById('graph-num'),
    gLine: document.getElementById('graph-line'),
    gArea: document.getElementById('graph-area'),
    gTip: document.getElementById('graph-tip'),
    gHalo: document.getElementById('graph-halo'),
    gHeat: document.getElementById('gc-bar-heat'),
    gRegen: document.getElementById('gc-bar-regen'),
    ctaCard: document.getElementById('loop-cta-card'),
    caption: document.getElementById('caption'),
  };

  // Helper: update rolling bogie wheelset angles consistently
  function updateBogie(bogie, wheelAngle, rotorAngle, mode, brakeHeat) {
    for (const wg of bogie.wheelGroups) wg.rotation.z = -wheelAngle;
    bogie.rotorGroup.rotation.z = -rotorAngle;
    // Cyan (motoring) -> Gold (generating)
    const cCyan = new THREE.Color(0x38e8ff);
    const cGold = new THREE.Color(0xffd147);
    const cMix = cCyan.clone().lerp(cGold, mode);
    bogie.coilMat.emissive.copy(cMix);
    bogie.coilMat.emissiveIntensity = 0.55 + 1.95 * (0.25 + 0.75 * mode);
    bogie.statorRingMat.color.copy(cMix);
    bogie.statorRingMat.opacity = 0.0;
    if (brakeHeat > 0.01) {
      for (const bd of bogie.brakeDiscs) {
        if (Array.isArray(bd.material)) {
          bd.material[1].emissive.setHex(0xff6b2b);
          bd.material[1].emissiveIntensity = brakeHeat * 0.34;
          bd.material[2].emissive.setHex(0xff6b2b);
          bd.material[2].emissiveIntensity = brakeHeat * 0.34;
        } else {
          bd.material.emissive.setHex(0xff6b2b);
          bd.material.emissiveIntensity = brakeHeat * 0.34;
        }
      }
    } else {
      for (const bd of bogie.brakeDiscs) {
        if (Array.isArray(bd.material)) {
          bd.material[1].emissiveIntensity = 0.0;
          bd.material[2].emissiveIntensity = 0.0;
        } else {
          bd.material.emissiveIntensity = 0.0;
        }
      }
    }
  }

  // Deterministic pseudo-random helper for spark bursts
  function hashF(i, t) {
    const s = Math.sin(i * 12.9898 + Math.floor(t * 30) * 78.233) * 43758.5453;
    return s - Math.floor(s);
  }

  // Precompute graph curve points
  const gPts = [];
  for (let i = 0; i <= 40; i++) {
    const u = i / 40;
    const x = 100 + u * 768;
    // Smooth S-curve ramping from 0% to 30% (1040 -> 730)
    const y = 1040 - (1 - Math.pow(1 - u, 2.35)) * 310;
    gPts.push([x, y]);
  }

  function renderAt(rawT) {
    const t = Math.max(0, Math.min(DURATION, Number(rawT) || 0));
    const st = evaluateWorldState(t);

    // 1. Update Train Positions & Synchronized Wheel Rotation (omega = v / r)
    world.krl1.group.position.x = st.x1;
    world.krl2.group.position.x = st.x2;
    const wAng1 = (st.x1 + 1.2) / CONST.R_WHEEL;
    const wAng2 = (st.x2 - 16.0) / CONST.R_WHEEL;

    updateBogie(world.krl1.bogieFront, wAng1, wAng1 * 3.1, st.motorMode, st.brakeHeat);
    updateBogie(world.krl1.bogieRear, wAng1, wAng1 * 3.1, st.motorMode, st.brakeHeat);
    updateBogie(world.krl1.bogieTrailer, wAng1, wAng1 * 3.1, st.motorMode, 0);
    updateBogie(world.krl2.bogieFront, wAng2, wAng2 * 3.1, 0.0, 0);
    updateBogie(world.krl2.bogieRear, wAng2, wAng2 * 3.1, 0.0, 0);
    updateBogie(world.krl2.bogieTrailer, wAng2, wAng2 * 3.1, 0.0, 0);

    // 2. X-Ray cutaway glass transition on KRL 1 front wall, bogie side-frame & motor housing!
    world.krl1.frontWallMat.opacity = 1.0 - st.xray * 0.88;
    world.krl1.xrayEdgeMat.opacity = st.xray * 0.78;
    world.krl1.bogieFront.housingMat.opacity = 1.0 - st.xray * 0.80;
    world.krl1.bogieFront.frameMat.opacity = 1.0 - st.xray * 0.72;
    world.krl1.bogieFront.statorRingMat.opacity = st.xray * 0.90;

    // 3. Volumetric energy streams (internal busbar + overhead 1.500V DC catenary)
    const dir = st.motorMode > 0.5 ? 1.0 : -1.0;
    world.krl1.busMat.uniforms.uTime.value = t;
    world.krl1.busMat.uniforms.uIntensity.value = st.busIntensity;
    world.krl1.busMat.uniforms.uDir.value = dir;
    world.krl1.busMat.uniforms.uPulseHead.value = st.busPulse;
    world.krl1.busMat.uniforms.uMix.value = 1.0 - st.motorMode;

    world.krl1.busHaloMat.uniforms.uTime.value = t;
    world.krl1.busHaloMat.uniforms.uIntensity.value = st.busIntensity * 0.55;
    world.krl1.busHaloMat.uniforms.uDir.value = dir;
    world.krl1.busHaloMat.uniforms.uPulseHead.value = st.busPulse;
    world.krl1.busHaloMat.uniforms.uMix.value = 1.0 - st.motorMode;

    world.catStreamMat.uniforms.uTime.value = t;
    world.catStreamMat.uniforms.uIntensity.value = st.catIntensity;
    world.catStreamMat.uniforms.uPulseHead.value = st.catPulse;
    world.catHaloMat.uniforms.uTime.value = t;
    world.catHaloMat.uniforms.uIntensity.value = st.catIntensity * 0.45;
    world.catHaloMat.uniforms.uPulseHead.value = st.catPulse;

    // Headlight volumetric cones & KRL 2 surge acceleration glow
    for (const c of world.krl1.hlCones) c.uniforms.uTime.value = t;
    for (const c of world.krl2.hlCones) {
      c.uniforms.uTime.value = t;
      c.uniforms.uOpacity.value = 0.14 + st.krl2Headlight * 0.14;
    }
    for (const hm of world.krl2.hlMats) hm.emissiveIntensity = 1.6 + st.krl2Headlight * 1.9;
    for (const lc of world.lampCones) lc.uniforms.uTime.value = t;

    // 4. Pantograph sparks & practical dynamic lights
    const p1X = st.x1 + world.krl1.pantoLocalX;
    const p2X = st.x2 + world.krl2.pantoLocalX;

    world.krl1.panto.sparkSprite.material.opacity = clamp(st.spark1 * 0.72, 0, 0.80);
    const s1Sc = 0.48 + st.spark1 * 0.60 + 0.10 * Math.sin(t * 42);
    world.krl1.panto.sparkSprite.scale.set(s1Sc, s1Sc, 1);
    world.krl1.panto.sparkCyan.material.opacity = clamp(st.spark1 * 0.28, 0, 0.50);

    world.krl2.panto.sparkSprite.material.opacity = clamp(st.spark2 * 0.85, 0, 0.95);
    const s2Sc = 0.65 + st.spark2 * 0.95;
    world.krl2.panto.sparkSprite.scale.set(s2Sc, s2Sc, 1);

    sparkLight1.position.set(p1X, CONST.CONTACT_WIRE_Y, CONST.TRACK1_Z);
    sparkLight1.intensity = st.spark1 * 2.15;
    sparkLight2.position.set(p2X, CONST.CONTACT_WIRE_Y, CONST.TRACK2_Z);
    sparkLight2.intensity = st.spark2 * 2.4 + st.catIntensity * 1.1;
    // Recessed inside bogie bay so stainless steel body wall above never clips white!
    motorLight.position.set(p1X, CONST.AXLE_Y - 0.02, CONST.TRACK1_Z + 0.65);
    motorLight.color.setHex(st.motorMode > 0.5 ? 0xffd147 : 0x38e8ff);
    motorLight.intensity = st.xray * 2.05 + st.busIntensity * 0.65;

    // Rainwater puddle shader updates (ripple + spark reflection!)
    world.puddleMat.uniforms.uTime.value = t;
    world.puddleMat.uniforms.uSparkGlow.value = clamp(st.spark1 * 0.8 + st.catIntensity * 0.5, 0, 1.8);
    world.puddleMat.uniforms.uSparkPos.value.set(p1X, CONST.CONTACT_WIRE_Y, CONST.TRACK1_Z);

    // 5. Acoustic Desing wave rings (S02)
    world.waveRings.forEach((wr, i) => {
      const ph = (t * 1.4 + i * 0.25) % 1.0;
      const sc = 0.6 + ph * 4.4;
      wr.mesh.position.set(p1X, CONST.CONTACT_WIRE_Y - 0.1, CONST.TRACK1_Z + 0.85);
      wr.mesh.scale.set(sc, sc, 1);
      wr.mesh.lookAt(st.camPos[0], st.camPos[1], st.camPos[2]);
      wr.mat.opacity = st.waveOpacity * (1 - ph) * 0.72;
    });

    // 6. Instanced flowing electrons along catenary curve
    const dummy = world.dummy;
    const tmpP = new THREE.Vector3();
    for (let i = 0; i < 64; i++) {
      const u = ((i / 64) + t * 0.36) % 1.0;
      world.catCurve.getPointAt(u, tmpP);
      const vis = st.catIntensity > 0.2 ? 1.0 : 0.0;
      dummy.position.set(tmpP.x, tmpP.y, tmpP.z + Math.sin(u * 30 + t * 8 + i) * 0.08);
      const pulseBoost = st.catPulse >= 0 ? Math.max(0, 1 - Math.abs(u - st.catPulse) * 6.0) : 0;
      const sc = vis * (0.65 + pulseBoost * 1.35);
      dummy.scale.set(sc, sc, sc);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      world.electrons.setMatrixAt(i, dummy.matrix);
    }
    world.electrons.instanceMatrix.needsUpdate = true;

    // 7. Instanced sparks flying from pantograph contact shoe
    for (let i = 0; i < 48; i++) {
      const life = ((t * 2.8 + i * 0.17) % 1.0);
      const active = (st.spark1 > 0.35 || st.spark2 > 0.35) ? 1 : 0;
      const use2 = i >= 32 && st.spark2 > 0.25;
      const bx = use2 ? p2X : p1X;
      const bz = use2 ? CONST.TRACK2_Z : CONST.TRACK1_Z;
      const vx = (hashF(i, 1) - 0.65) * 2.4;
      const vy = 0.2 + hashF(i, 2) * 1.6;
      const vz = (hashF(i, 3) - 0.5) * 1.8;
      dummy.position.set(bx + vx * life, CONST.CONTACT_WIRE_Y + vy * life - 1.8 * life * life, bz + vz * life);
      dummy.rotation.set(0, Math.atan2(vx, vz), 0);
      const sc = active * (1 - life) * (use2 ? st.spark2 : st.spark1);
      dummy.scale.set(sc, sc, sc * 1.8);
      dummy.updateMatrix();
      world.sparks.setMatrixAt(i, dummy.matrix);
    }
    world.sparks.instanceMatrix.needsUpdate = true;

    // 8. Instanced fine drizzle streaks (hidden whenever within 3.6m of camera lens!)
    const cx = st.camPos[0], cy = st.camPos[1], cz = st.camPos[2];
    for (let i = 0; i < world.rainSeeds.length; i++) {
      const rs = world.rainSeeds[i];
      const ry = ((rs.y - t * rs.speed) % 11 + 11) % 11;
      const rx = rs.x - ry * 0.12;
      const dx = rx - cx, dy = ry - cy, dz = rs.z - cz;
      const sc = (dx * dx + dy * dy + dz * dz < 13.0) ? 0.0 : 1.0;
      dummy.position.set(rx, ry, rs.z);
      dummy.rotation.set(0, 0, -0.14);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      world.rain.setMatrixAt(i, dummy.matrix);
    }
    world.rain.instanceMatrix.needsUpdate = true;

    // 9. Update Camera & Postprocessing
    camera.fov = st.fov;
    camera.updateProjectionMatrix();
    camera.position.set(st.camPos[0], st.camPos[1], st.camPos[2]);
    camera.lookAt(st.camTgt[0], st.camTgt[1], st.camTgt[2]);

    bloomPass.strength = 0.24 + st.flash * 0.28 + (st.catIntensity > 1.2 ? 0.10 : 0.0);
    gradePass.uniforms.uDofAmount.value = st.dofAmt;
    gradePass.uniforms.uFocusY.value = st.shot === 's02_desing_panto' ? 0.56 : 0.48;

    composer.render();

    // 10. DOM Overlays & Kinetic Typography
    dom.whip.style.opacity = st.whip.toFixed(3);
    dom.flash.style.opacity = st.flash.toFixed(3);

    // S02 Desing chip
    const dOp = (t > 2.75 && t < 6.05) ? smooth((t - 2.75) / 0.22) * smooth((6.05 - t) / 0.22) : 0;
    dom.desing.style.opacity = dOp.toFixed(3);
    dom.desing.style.transform = `translateY(${(1 - dOp) * 14}px)`;

    // S03 Kampas myth chip
    const kOp = (t > 6.45 && t < 9.15) ? smooth((t - 6.45) / 0.20) * smooth((9.15 - t) / 0.20) : 0;
    dom.kampas.style.opacity = kOp.toFixed(3);
    dom.kampas.style.transform = `translateY(${(1 - kOp) * 14}px)`;

    // S04 X-Ray Motor HUD
    const xOp = (t > 9.55 && t < 12.95) ? smooth((t - 9.55) / 0.22) * smooth((12.95 - t) / 0.22) : 0;
    dom.xrayHud.style.opacity = xOp.toFixed(3);
    if (st.motorMode > 0.5) {
      dom.xrayPill.style.borderColor = '#FFD147';
      dom.xrayDot.style.background = '#FFD147';
      dom.xrayDot.style.boxShadow = '0 0 14px #FFD147';
      dom.xrayText.textContent = 'MODE GENERATOR → KABEL';
    } else {
      dom.xrayPill.style.borderColor = '#38E8FF';
      dom.xrayDot.style.background = '#38E8FF';
      dom.xrayDot.style.boxShadow = '0 0 14px #38E8FF';
      dom.xrayText.textContent = 'MODE MOTOR → RODA';
    }

    // S05 Mass chip
    const mOp = (t > 13.35 && t < 17.0) ? smooth((t - 13.35) / 0.22) * smooth((17.0 - t) / 0.22) : 0;
    dom.mass.style.opacity = mOp.toFixed(3);
    dom.mass.style.transform = `translateY(${(1 - mOp) * 16}px)`;

    // S07 1.500 V DC Surge badge
    const vOp = (t > 19.22 && t < 22.70) ? smooth((t - 19.22) / 0.18) * smooth((22.70 - t) / 0.22) : 0;
    dom.volt.style.opacity = vOp.toFixed(3);
    const vPop = t > 19.22 && t < 19.48 ? 1 + 0.08 * Math.sin(((t - 19.22) / 0.26) * Math.PI) : 1;
    dom.volt.style.transform = `scale(${vPop.toFixed(3)})`;

    // S08 Editorial /graph
    const gOp = (t > 22.88 && t < 25.24) ? smooth((t - 22.88) / 0.20) * smooth((25.24 - t) / 0.22) : 0;
    dom.graph.style.opacity = gOp.toFixed(3);
    if (gOp > 0.01) {
      const gu = clamp((t - 22.98) / 1.45);
      const ge = 1 - Math.pow(1 - gu, 2.5);
      const pct = Math.round(ge * 30);
      dom.gNum.textContent = String(pct);
      const maxIdx = Math.max(1, Math.round(ge * (gPts.length - 1)));
      const sub = gPts.slice(0, maxIdx + 1);
      const dLine = 'M ' + sub.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L ');
      dom.gLine.setAttribute('d', dLine);
      const lastP = sub[sub.length - 1];
      dom.gArea.setAttribute('d', `${dLine} L ${lastP[0].toFixed(1)} 1040 L 100 1040 Z`);
      dom.gArea.setAttribute('opacity', '1');
      dom.gTip.setAttribute('cx', lastP[0].toFixed(1));
      dom.gTip.setAttribute('cy', lastP[1].toFixed(1));
      dom.gTip.setAttribute('opacity', '1');
      dom.gHalo.setAttribute('cx', lastP[0].toFixed(1));
      dom.gHalo.setAttribute('cy', lastP[1].toFixed(1));
      dom.gHalo.setAttribute('opacity', '0.32');
      dom.gHeat.style.width = `${Math.round(ge * 88)}%`;
      dom.gRegen.style.width = `${Math.round(ge * 30)}%`;
    }

    // S09 Visual CTA Card (fades out completely by 28.64s -> 0.26s before seam!)
    const ctaOp = (t > 25.35 && t < 28.64) ? smooth((t - 25.35) / 0.24) * smooth((28.64 - t) / 0.24) : 0;
    dom.ctaCard.style.opacity = ctaOp.toFixed(3);
    dom.ctaCard.style.transform = `translateY(${(1 - ctaOp) * 16}px)`;

    // Kinetic Captions (spring pop scale 0.86 -> 1.05 -> 1.0 in 0.11s, clean fade-out by 28.64s!)
    let activeCap = null;
    for (const c of captions) {
      if (t >= c.start && t <= c.end) { activeCap = c; break; }
    }
    let capText = '';
    if (activeCap && t < 28.66) {
      const local = t - activeCap.start;
      const tail = activeCap.end - t;
      let sc = 1.0;
      if (local < 0.11) {
        const u = local / 0.11;
        sc = u < 0.65 ? 0.86 + (u / 0.65) * 0.19 : 1.05 - ((u - 0.65) / 0.35) * 0.05;
      }
      const op = Math.min(1, local / 0.04) * Math.min(1, tail / 0.05);
      dom.caption.innerHTML = activeCap.tokens
        .map((tk) => `<span class="tok-${tk.color}">${tk.text}</span>`)
        .join(' ');
      dom.caption.style.opacity = op.toFixed(3);
      dom.caption.style.transform = `scale(${sc.toFixed(3)})`;
      capText = activeCap.tokens.map((tk) => tk.text).join(' ');
    } else {
      dom.caption.style.opacity = '0';
      dom.caption.innerHTML = '';
    }

    return { shot: st.shot, caption: capText, x1: +st.x1.toFixed(2), x2: +st.x2.toFixed(2) };
  }

  window.renderAt = renderAt;
  renderAt(0.0);
  window.__SCENE_READY__ = true;
}

init().catch((err) => {
  console.error('SCENE INIT FAILED:', err);
});
