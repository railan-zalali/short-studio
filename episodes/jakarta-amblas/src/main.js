// Main entry for Jakarta Amblas 9:16 3D Short
// Implements: Three.js WebGL2 + ACESFilmicToneMapping + EffectComposer:
//   RenderPass -> Subtle Depth-of-Field ShaderPass -> UnrealBloomPass -> Color Grade ShaderPass
// Deterministic window.renderAt(t) driven purely by t in [0, 30.000).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildJakartaScene } from './scene.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;
const easeInOut = (u) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
const easeOut = (u) => 1 - Math.pow(1 - u, 3);
const easeIn = (u) => u * u * u;
const easeOutBack = (u) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
};
const seg = (t, a, b) => clamp((t - a) / Math.max(0.0001, b - a), 0, 1);

function setVec3Lerp(out, a, b, u) {
  out.set(lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u));
}

// Cinematic Tilt-Shift / Optical Depth-of-Field ShaderPass (fast, clean, never blurs hero subject!)
const SoftDoFShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1080, 1920) },
    uFocusY: { value: 0.52 },
    uBand: { value: 0.24 },
    uStrength: { value: 1.65 },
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
    uniform float uFocusY, uBand, uStrength;
    varying vec2 vUv;
    void main() {
      float dist = max(0.0, abs(vUv.y - uFocusY) - uBand);
      float blur = clamp(dist * 3.0, 0.0, 1.0) * uStrength;
      vec4 sum;
      if (blur < 0.05) {
        sum = texture2D(tDiffuse, vUv);
      } else {
        vec2 px = (blur / uResolution);
        sum = texture2D(tDiffuse, vUv) * 0.24;
        sum += texture2D(tDiffuse, vUv + vec2( px.x,  0.0)) * 0.12;
        sum += texture2D(tDiffuse, vUv + vec2(-px.x,  0.0)) * 0.12;
        sum += texture2D(tDiffuse, vUv + vec2( 0.0,  px.y)) * 0.12;
        sum += texture2D(tDiffuse, vUv + vec2( 0.0, -px.y)) * 0.12;
        sum += texture2D(tDiffuse, vUv + vec2( px.x * 0.7,  px.y * 0.7)) * 0.07;
        sum += texture2D(tDiffuse, vUv + vec2(-px.x * 0.7,  px.y * 0.7)) * 0.07;
        sum += texture2D(tDiffuse, vUv + vec2( px.x * 0.7, -px.y * 0.7)) * 0.07;
        sum += texture2D(tDiffuse, vUv + vec2(-px.x * 0.7, -px.y * 0.7)) * 0.07;
      }
      // NaN / Inf sanitizer before UnrealBloomPass prevents HalfFloat black-tile spreading!
      vec3 safe = sum.rgb;
      if (!(safe.r >= 0.0 && safe.r <= 64.0)) safe.r = 0.0;
      if (!(safe.g >= 0.0 && safe.g <= 64.0)) safe.g = 0.0;
      if (!(safe.b >= 0.0 && safe.b <= 64.0)) safe.b = 0.0;
      gl_FragColor = vec4(safe, 1.0);
    }
  `,
};

// Coastal Cinematic Color Grade (cool teal shadows lifted so NO crushed blacks, warm morning highlights!)
const ColorGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uSat: { value: 1.12 },
    uContrast: { value: 1.05 },
    uLift: { value: 0.020 },
    uVignette: { value: 0.22 },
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
    uniform float uSat, uContrast, uLift, uVignette;
    varying vec2 vUv;
    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 c = tex.rgb;
      float luma = dot(c, vec3(0.299, 0.587, 0.114));
      // Subtle split-tone: teal-blue lifted shadows, warm sunlit amber highlights
      vec3 shadowTint = vec3(-0.015, 0.008, 0.028);
      vec3 highTint = vec3(0.026, 0.012, -0.016);
      c += mix(shadowTint, highTint, smoothstep(0.18, 0.85, luma));
      // Lift shadows softly (anti crush-black!) + gentle contrast
      c = (c - 0.5) * uContrast + 0.5 + uLift * (1.0 - smoothstep(0.0, 0.35, luma));
      // Saturation boost
      float g = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(g), c, uSat);
      // Soft radial vignette (never heavy dark borders)
      vec2 dv = vUv - vec2(0.5, 0.5);
      float vig = 1.0 - dot(dv, dv) * uVignette * 2.0;
      c *= clamp(vig, 0.78, 1.0);
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), tex.a);
    }
  `,
};

async function init() {
  const [cfgRes, wordsRes] = await Promise.all([
    fetch('./config/config.json'),
    fetch('./config/words_ref.json'),
  ]);
  const CFG = await cfgRes.json();
  const WORDS = await wordsRes.json();

  if (new URLSearchParams(location.search).has('safe')) {
    document.getElementById('safe-debug').classList.add('on');
  }

  const W = CFG.video.width;
  const H = CFG.video.height;
  const DURATION = CFG.video.duration;

  const canvas = document.getElementById('scene-canvas');
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setSize(W, H, false);
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, W / H, 0.15, 180);

  // Build world & textures
  const world = buildJakartaScene(scene);

  // Post-processing Composer (DoF + Bloom + Color Grade + ACES Output)
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const dofPass = new ShaderPass(SoftDoFShader);
  composer.addPass(dofPass);
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(W, H), 0.24, 0.45, 0.88);
  composer.addPass(bloomPass);
  const gradePass = new ShaderPass(ColorGradeShader);
  composer.addPass(gradePass);
  composer.addPass(new OutputPass());

  // Wait for local fonts before marking scene ready
  await document.fonts.ready;

  // DOM Handles
  const dom = {
    whip: document.getElementById('whip-overlay'),
    flash: document.getElementById('impact-flash'),
    micro: document.getElementById('micro-note'),
    chip: document.getElementById('hud-chip'),
    chipTxt: document.getElementById('hud-chip-text'),
    seaCard: document.getElementById('sea-card'),
    seaNum: document.getElementById('sea-num'),
    seaFill: document.getElementById('sea-bar-fill'),
    graphCard: document.getElementById('graph-card'),
    gcLineSea: document.getElementById('gc-line-sea'),
    gcLineLand: document.getElementById('gc-line-land'),
    gcDotSea: document.getElementById('gc-dot-sea'),
    gcDotLand: document.getElementById('gc-dot-land'),
    gcLandLbl: document.getElementById('gc-land-lbl'),
    pumpCard: document.getElementById('pump-card'),
    impactCard: document.getElementById('impact-card'),
    ctaCard: document.getElementById('cta-card'),
    cap: document.getElementById('caption'),
  };

  const seaLen = dom.gcLineSea.getTotalLength();
  const landLen = dom.gcLineLand.getTotalLength();
  dom.gcLineSea.style.strokeDasharray = seaLen;
  dom.gcLineLand.style.strokeDasharray = landLen;

  function renderCaption(t) {
    // Hard clear before loop seam (Frame N-1 clean!)
    if (t >= DURATION - 0.22) {
      dom.cap.style.opacity = '0';
      dom.cap.innerHTML = '';
      return '';
    }
    const active = WORDS.captions.find((c) => t >= c.start && t < c.end);
    if (!active) {
      dom.cap.style.opacity = '0';
      dom.cap.innerHTML = '';
      return '';
    }
    const age = t - active.start;
    const rem = active.end - t;
    const pop = age < 0.11 ? lerp(0.86, 1.0, easeOutBack(age / 0.11)) : 1.0;
    const fade = Math.min(clamp(age / 0.04, 0, 1), clamp(rem / 0.04, 0, 1));
    dom.cap.innerHTML = active.html;
    dom.cap.style.opacity = String(fade);
    dom.cap.style.transform = `scale(${pop.toFixed(4)})`;
    return active.plain;
  }

  function showCard(el, opacity, yOff = 0, scale = 1) {
    el.style.opacity = String(clamp(opacity, 0, 1));
    el.style.transform = `translateY(${yOff.toFixed(1)}px) scale(${scale.toFixed(4)})`;
  }

  const IMP = CFG.impacts;

  // Frame 0 exact anchor coordinates — 50/50 split: towering Java Sea LEFT + seawall & ruler CENTER + sunken city RIGHT!
  const F0_POS = [-3.35, 4.10, 14.2];
  const F0_LOOK = [-0.25, 0.95, 0.25];

  window.renderAt = function (tRaw) {
    const t = clamp(Number(tRaw) || 0, 0, DURATION);

    // Default state
    let shot = 's01_hook';
    let waterRise = 0;
    let iceWave = 0;
    let sliceProgress = 0;
    let laserActive = 0;
    let laserColorHex = '#38e8ff';
    let suctionStrength = 0;
    let flowDir = 1;
    let aquiferDrain = 0;
    let compaction = 0;
    let dustAge = -1;
    let seaLineHighlight = 0;
    let barsMode = 0;
    let redBarDrop = 0;
    let rulerTickPulse = 0;
    let shake = 0;
    let mistBoost = 0;
    let dofFocusY = 0.52;
    let dofBand = 0.26;
    let dofStrength = 1.4;
    let whipOpacity = 0;
    let flashOpacity = 0;

    // UI visibility defaults
    let chipOp = 0, chipText = 'PESISIR JAKARTA UTARA', chipCls = 'cyan';
    let seaOp = 0, seaProg = 0;
    let graphOp = 0, graphProg = 0;
    let pumpOp = 0;
    let impactOp = 0;
    let ctaOp = 0;
    let microOp = (t > 0.20 && t < DURATION - 0.28) ? Math.min(clamp((t - 0.20) / 0.25), clamp((DURATION - 0.28 - t) / 0.25)) : 0;

    // --- Shot Choreography (7 cohesive shots, visual event <= 1.5s, Spatial Return Loop!) ---
    if (t < IMP.s02Start) {
      // S01 HOOK (0.00 -> 2.85s): Towering Java Sea on left + concrete seawall + lower Jakarta roofs!
      shot = 's01_hook';
      const u = seg(t, 0, IMP.s02Start);
      const pEnd = [-2.15, 3.55, 12.6];
      const lEnd = [0.25, 1.05, 0.35];
      setVec3Lerp(world.camPos, F0_POS, pEnd, easeOut(u * 0.92));
      setVec3Lerp(world.camLook, F0_LOOK, lEnd, easeOut(u * 0.92));
      seaLineHighlight = clamp((t - 0.12) / 0.35) * (0.78 + 0.22 * Math.sin(t * 7));
      chipOp = seg(t, 0.25, 0.50) * (1 - seg(t, IMP.s02Start - 0.22, IMP.s02Start));
      chipText = 'JAKARTA UTARA · PESISIR';
      chipCls = 'red';
    } else if (t < IMP.s03Start) {
      // S02 AERIAL SEA -> ICE MELT (2.85 -> 6.72s): Sweeping 3/4 flyover across refracting sea & icebergs!
      shot = 's02_sea_ice';
      const u = seg(t, IMP.s02Start, IMP.s03Start);
      const pA = [-4.8, 5.4, 10.6];
      const pB = [1.2, 4.15, 12.2];
      setVec3Lerp(world.camPos, pA, pB, easeInOut(u));
      setVec3Lerp(world.camLook, [-3.1, 1.55, 0.2], [1.9, 1.05, 0.4], easeInOut(u));
      seaLineHighlight = 0.65;
      iceWave = Math.sin(clamp((t - 4.1) / 2.5) * Math.PI);
      chipOp = 1 - seg(t, IMP.s03Start - 0.20, IMP.s03Start);
      chipText = 'MITOS: CUMA ES KUTUB?';
      chipCls = 'cyan';
      dofBand = 0.24;
      dofStrength = 1.6;
    } else if (t < IMP.s04Start) {
      // S03 SPLIT INTO 3 DYNAMIC SUB-BEATS (6.72 -> 12.18s; visual event <= 1.8s!):
      shot = 's03_ruler_4mm';
      barsMode = 1;
      seaLineHighlight = 0.90;
      seaOp = seg(t, 7.25, 7.48) * (1 - seg(t, IMP.s04Start - 0.22, IMP.s04Start));
      seaProg = easeOut(seg(t, 8.40, 10.10));
      chipOp = seg(t, IMP.s03Start, IMP.s03Start + 0.18) * (1 - seg(t, IMP.s04Start - 0.20, IMP.s04Start));
      chipText = 'LAUT GLOBAL: +4 MM/THN';
      chipCls = 'cyan';
      if (t < 8.55) {
        // S03a (6.72 -> 8.55s): Low water-level skim shot racing along refracting meniscus toward ruler!
        const u = seg(t, IMP.s03Start, 8.55);
        setVec3Lerp(world.camPos, [-5.15, 2.72, 8.85], [-2.55, 2.38, 7.35], easeInOut(u));
        setVec3Lerp(world.camLook, [-2.25, 2.15, 2.85], [-1.58, 2.10, 3.60], easeInOut(u));
        waterRise = easeOut(u) * 0.25;
        dofFocusY = 0.52;
        dofBand = 0.22;
        dofStrength = 1.9;
      } else if (t < 10.45) {
        // S03b (8.55 -> 10.45s): Crisp ECU macro lock-on to 0 cm hairline tick + pulsing cyan caliper!
        const u = seg(t, 8.55, 10.45);
        setVec3Lerp(world.camPos, [-2.55, 2.38, 7.35], [-1.85, 2.22, 6.25], easeOut(u));
        setVec3Lerp(world.camLook, [-1.58, 2.10, 3.60], [-1.54, 2.12, 3.60], easeOut(u));
        waterRise = 0.25 + easeOut(u) * 0.75;
        rulerTickPulse = Math.sin(u * Math.PI);
        dofFocusY = 0.50;
        dofBand = 0.18;
        dofStrength = 2.3;
      } else {
        // S03c (10.45 -> 12.18s): Contrast pull-back revealing giant empty scale below vs tiny +4mm!
        const u = seg(t, 10.45, IMP.s04Start);
        setVec3Lerp(world.camPos, [-1.85, 2.22, 6.25], [-2.95, 1.85, 10.45], easeInOut(u));
        setVec3Lerp(world.camLook, [-1.54, 2.12, 3.60], [-0.45, 0.95, 2.40], easeInOut(u));
        waterRise = 1.0;
        dofFocusY = 0.52;
        dofBand = 0.25;
        dofStrength = 1.4;
      }
      if (t < IMP.s03Start + 0.14) whipOpacity = Math.sin(seg(t, IMP.s03Start, IMP.s03Start + 0.14) * Math.PI) * 0.58;
    } else if (t < IMP.s05Start) {
      // S04 LASER SLICE CUTAWAY + /graph -20 CM/THN (12.18 -> 18.22s)
      shot = 's04_cutaway_20cm';
      const u = seg(t, IMP.s04Start, IMP.s05Start);
      setVec3Lerp(world.camPos, [2.6, 0.8, 17.8], [1.9, -0.5, 16.5], easeInOut(u));
      setVec3Lerp(world.camLook, [2.35, -0.65, 1.0], [2.25, -1.15, 1.0], easeInOut(u));
      sliceProgress = easeInOut(seg(t, 12.18, 14.35));
      laserActive = Math.sin(seg(t, 12.18, 14.55) * Math.PI);
      waterRise = 1.0;
      seaLineHighlight = 0.68;
      barsMode = 2;
      redBarDrop = easeOut(seg(t, 14.85, 17.45));
      graphOp = seg(t, 12.90, 13.08) * (1 - seg(t, IMP.s05Start - 0.22, IMP.s05Start));
      graphProg = easeOut(seg(t, 13.20, 17.05));
      chipOp = seg(t, IMP.s04Start + 0.05, IMP.s04Start + 0.22) * (1 - seg(t, IMP.s05Start - 0.20, IMP.s05Start));
      chipText = 'AMBLAS −20 CM / TAHUN';
      chipCls = 'red';
      if (t < IMP.s04Start + 0.12) whipOpacity = Math.sin(seg(t, IMP.s04Start, IMP.s04Start + 0.12) * Math.PI) * 0.72;
    } else if (t < IMP.impactSlam) {
      // S05 BOREHOLE SUCTION + 105ms PRE-IMPACT VACUUM (18.22 -> 20.18s)
      shot = 's05_pump_suction';
      const u = seg(t, IMP.s05Start, IMP.impactSlam);
      setVec3Lerp(world.camPos, [2.15, -1.65, 14.5], [2.25, -2.25, 12.6], easeInOut(u));
      setVec3Lerp(world.camLook, [2.45, -2.35, 3.6], [2.55, -2.65, 3.6], easeInOut(u));
      sliceProgress = 1.0;
      waterRise = 1.0;
      barsMode = 2;
      redBarDrop = 1.0;
      suctionStrength = easeOut(seg(t, IMP.s05Start, 18.80));
      aquiferDrain = easeInOut(seg(t, IMP.s05Start, IMP.impactSlam));
      if (t >= IMP.vacuumStart) {
        suctionStrength *= lerp(1.0, 0.25, seg(t, IMP.vacuumStart, IMP.impactSlam));
      }
      pumpOp = seg(t, 18.24, 18.40) * (1 - seg(t, IMP.vacuumStart, IMP.impactSlam));
      chipOp = 1 - seg(t, IMP.vacuumStart, IMP.impactSlam);
      chipText = 'AIR TANAH DISEDOT';
      chipCls = 'gold';
      dofFocusY = 0.56;
      dofBand = 0.24;
      dofStrength = 1.5;
    } else if (t < IMP.s07Start) {
      // S06 HERO COMPACTION SLAM + WIDE 50x COMPARISON (20.18 -> 26.05s)
      shot = 's06_hero_compaction';
      const hitAge = t - IMP.impactSlam;
      const collapseU = hitAge < 0.08 ? 0.14 : 0.14 + 0.86 * easeOut(clamp((hitAge - 0.08) / 1.45, 0, 1));
      compaction = clamp(collapseU, 0, 1);
      dustAge = hitAge;
      sliceProgress = 1.0;
      waterRise = 1.0;
      seaLineHighlight = 0.96;
      barsMode = 2;
      redBarDrop = 1.0;
      aquiferDrain = lerp(1.0, 0.78, seg(t, IMP.impactSlam, IMP.s07Start));
      suctionStrength = Math.max(0, 1.0 - hitAge / 1.2) * 0.55;

      shake = hitAge < 0.55 ? Math.exp(-hitAge * 7.5) * 0.16 : 0;
      flashOpacity = hitAge < 0.24 ? Math.exp(-hitAge * 13.0) * 0.55 : 0;

      if (t < 23.05) {
        const u = seg(t, IMP.impactSlam, 23.05);
        setVec3Lerp(world.camPos, [2.75, -1.6, 13.8], [2.45, -0.55, 16.4], easeOut(u));
        setVec3Lerp(world.camLook, [2.95, -2.05, 1.0], [2.5, -1.15, 0.8], easeOut(u));
      } else {
        const u = seg(t, 23.05, IMP.s07Start);
        setVec3Lerp(world.camPos, [2.45, -0.55, 16.4], [-1.45, 1.45, 20.6], easeInOut(u));
        setVec3Lerp(world.camLook, [2.5, -1.15, 0.8], [0.25, -0.35, 0.4], easeInOut(u));
      }
      impactOp = seg(t, IMP.impactSlam + 0.05, IMP.impactSlam + 0.18) * (1 - seg(t, IMP.s07Start - 0.24, IMP.s07Start));
      chipOp = seg(t, IMP.impactSlam + 0.04, IMP.impactSlam + 0.16) * (1 - seg(t, IMP.s07Start - 0.22, IMP.s07Start));
      chipText = 'TANAH MENGEMPIS PADAT!';
      chipCls = 'red';
    } else {
      // S07 PHYSICAL REVERSE RECHARGE + SPATIAL RETURN INFINITE LOOP (26.05 -> 30.00s)
      // Aquifer actively re-injects glowing turquoise groundwater DOWN the borehole pipe
      // while clay rebounds smoothly & laser seals UPWARD cleanly before Frame 899 -> Frame 0!
      shot = 's07_spatial_loop';
      const u = seg(t, IMP.s07Start, DURATION);
      const rechargeU = easeInOut(seg(t, 26.25, 28.65));
      flowDir = -1.0; // REVERSE pump flow DOWN back into aquifer!
      suctionStrength = Math.sin(seg(t, 26.15, 28.55) * Math.PI) * 0.92;
      aquiferDrain = lerp(0.78, 0.0, rechargeU);
      compaction = 1 - rechargeU;
      waterRise = 1 - rechargeU;
      redBarDrop = 1 - rechargeU;

      // Seal front concrete bulkhead cleanly UPWARD right after reverse recharge completes!
      const sealU = easeInOut(seg(t, 28.15, 29.60));
      sliceProgress = 1 - sealU;
      laserActive = Math.sin(seg(t, 28.15, 29.62) * Math.PI);
      laserColorHex = '#5ef5d8';

      barsMode = u < 0.55 ? 2 : 0;
      seaLineHighlight = lerp(0.82, 0.0, seg(t, 28.60, 29.90));
      mistBoost = Math.sin(seg(t, 27.60, 29.95) * Math.PI) * 0.16; // subtle coastal haze (NO shutter fog!)

      const pStart = [-1.45, 1.45, 20.6];
      const lStart = [0.25, -0.35, 0.4];
      const curve = u * u * (3 - 2 * u) * 0.65 + u * 0.35;
      setVec3Lerp(world.camPos, pStart, F0_POS, curve);
      setVec3Lerp(world.camLook, lStart, F0_LOOK, curve);
      world.camPos.y += Math.sin(u * Math.PI) * 1.4;

      ctaOp = seg(t, 26.25, 26.52) * (1 - seg(t, 29.44, 29.72));
      chipOp = seg(t, 26.05, 26.28) * (1 - seg(t, 29.40, 29.68));
      chipText = 'FAKTA BAWAH TANAH';
      chipCls = 'gold';
    }

    // Update 3D world deterministically
    world.updateScene(t, {
      waterRise,
      iceWave,
      sliceProgress,
      laserActive,
      laserColorHex,
      suctionStrength,
      flowDir,
      aquiferDrain,
      compaction,
      dustAge,
      seaLineHighlight,
      barsMode,
      redBarDrop,
      rulerTickPulse,
      shake,
      mistBoost,
    });

    // Apply camera position + subtle micro-shake + lookAt
    const sx = shake > 0 ? Math.sin(t * 78) * shake : 0;
    const sy = shake > 0 ? Math.cos(t * 63) * shake * 0.85 : 0;
    camera.position.set(world.camPos.x + sx, world.camPos.y + sy, world.camPos.z);
    camera.lookAt(world.camLook);

    // Update DoF parameters
    dofPass.uniforms.uFocusY.value = dofFocusY;
    dofPass.uniforms.uBand.value = dofBand;
    dofPass.uniforms.uStrength.value = dofStrength;

    // Render with composer (DoF + Bloom + Color Grade + ACES Output)
    composer.render();
    // Force full GPU command buffer completion BEFORE headless CDP screenshot capture!
    // Prevents intermittent Intel D3D11 WebGL partial black-tile dropouts.
    const gl = renderer.getContext();
    gl.finish();
    const fencePx = new Uint8Array(4);
    gl.readPixels(Math.floor(W * 0.25), Math.floor(H * 0.85), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, fencePx);

    // Update DOM Overlays
    dom.whip.style.opacity = String(clamp(whipOpacity, 0, 1));
    dom.flash.style.opacity = String(clamp(flashOpacity, 0, 1));
    dom.micro.style.opacity = String(clamp(microOp, 0, 1));

    dom.chip.className = chipCls;
    dom.chipTxt.textContent = chipText;
    showCard(dom.chip, chipOp, (1 - chipOp) * -8);

    // Shot 3: +4 mm/tahun Card
    const mmVal = (seaProg * 4.0).toFixed(1).replace('.', ',');
    dom.seaNum.textContent = `+${mmVal}`;
    dom.seaFill.style.width = `${(4 + seaProg * 12).toFixed(1)}%`;
    showCard(dom.seaCard, seaOp, (1 - seaOp) * 14);

    // Shot 4: /graph Comparison Card
    dom.gcLineSea.style.strokeDashoffset = String(seaLen * (1 - graphProg));
    dom.gcLineLand.style.strokeDashoffset = String(landLen * (1 - graphProg));
    dom.gcDotSea.style.opacity = graphProg > 0.92 ? '1' : '0';
    dom.gcDotLand.style.opacity = graphProg > 0.92 ? '1' : '0';
    dom.gcLandLbl.textContent = `TANAH −${Math.round(graphProg * 20)} CM`;
    showCard(dom.graphCard, graphOp, (1 - graphOp) * 14);

    // Shot 5: Pump Card
    showCard(dom.pumpCard, pumpOp, (1 - pumpOp) * 14);

    // Shot 6: Impact Card
    const impScale = impactOp > 0 ? lerp(0.92, 1.0, easeOutBack(clamp(impactOp, 0, 1))) : 1;
    showCard(dom.impactCard, impactOp, (1 - impactOp) * 10, impScale);

    // Shot 7: Visual CTA Card
    showCard(dom.ctaCard, ctaOp, (1 - ctaOp) * 16);

    const caption = renderCaption(t);
    return { shot, caption, t: Number(t.toFixed(4)) };
  };

  // Warmup render at Frame 0 so shaders & transmission buffers compile cleanly
  window.renderAt(0);
  window.__SCENE_READY__ = true;
}

init().catch((err) => {
  console.error(err);
  window.__SCENE_ERROR__ = err && err.stack ? err.stack : String(err);
});
