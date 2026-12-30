// Three.js WebGL2 Entrypoint with ALL 10 Mandatory Style Effects:
// - Procedural noise, bump mapping, roughness variation (textures.js)
// - Softbox keylight PMREM environment + PCFSoftShadowMap keylight
// - Practical lights (under-cabinet LED, pendant bulb, switch arc, blast dome)
// - Volumetric stream (GLSL gas flow + floor pool + morning sunbeam)
// - Instance scattering (gas puffs, dust motes, ember streaks, soot debris)
// - Water refraction (glass water pitcher, drinking glass, window panes, gauge lens)
// - Depth of field (BokehPass, dynamic per-shot focus)
// - Bloom (UnrealBloomPass) + Color Grade ShaderPass (warm highlights, NO crushed blacks!)
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  buildSoftboxEnvironment,
  buildKitchenEnvironment,
  buildLpgHeroAssembly,
  buildGasPuffPool,
  buildParticlePools,
} from './models.js';
import { createShotController } from './shots.js';

const ColorGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0.0 },
    uVig: { value: 0.19 },
    uSat: { value: 1.09 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uVig;
    uniform float uSat;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7)) + uTime * 19.1) * 43758.5453);
    }

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 c = tex.rgb;

      // Subtle cinema shadow tone (rich contrast, NO washed-out milky veil!)
      float luma = dot(c, vec3(0.299, 0.587, 0.114));
      vec3 shadowTint = vec3(0.008, 0.014, 0.024);
      vec3 highTint = vec3(1.04, 1.01, 0.94);
      c = c * mix(vec3(0.92), highTint, smoothstep(0.32, 0.96, luma));
      c += shadowTint * (1.0 - smoothstep(0.0, 0.28, luma));

      // Gentle saturation polish
      float lum2 = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(lum2), c, uSat);

      // Soft cinema vignette (keeps frame rich, never muddy black)
      vec2 q = vUv - 0.5;
      float vig = 1.0 - smoothstep(0.34, 0.92, length(q) * 1.18) * uVig;
      c *= vig;

      // Delicate film grain
      c += (hash(vUv * vec2(1080.0, 1920.0)) - 0.5) * 0.011;

      gl_FragColor = vec4(max(c, vec3(0.0)), tex.a);
    }
  `,
};

async function init() {
  const [cfg, wordsRef] = await Promise.all([
    fetch('./config/config.json').then((r) => r.json()),
    fetch('./config/words_ref.json').then((r) => r.json()),
  ]);

  if (new URLSearchParams(window.location.search).get('safe') === '1') {
    document.getElementById('safe-debug').style.display = 'block';
  }

  const W = cfg.video.width;
  const H = cfg.video.height;
  const canvas = document.getElementById('scene-canvas');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(W, H, false);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.88;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  // Rich slate-blue studio backdrop outside kitchen cutaway
  scene.background = new THREE.Color(0x41566a);
  scene.fog = new THREE.Fog(0x4a5e72, 6.8, 17.5);

  // Softbox PMREM Environment Reflections
  scene.environment = buildSoftboxEnvironment(renderer);
  scene.environmentIntensity = 0.44;

  const camera = new THREE.PerspectiveCamera(42, W / H, 0.08, 40);

  // Softbox 3-Point Studio Lighting Rig (dramatic cinema contrast, NO milky wash!)
  const hemi = new THREE.HemisphereLight(0xeef2f7, 0x564c44, 0.46);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xffeed6, 1.32);
  keyLight.position.set(-3.2, 4.2, 2.8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 14;
  const sd = 3.2;
  keyLight.shadow.camera.left = -sd;
  keyLight.shadow.camera.right = sd;
  keyLight.shadow.camera.top = sd;
  keyLight.shadow.camera.bottom = -sd;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0x9bc8ff, 0.36);
  fillLight.position.set(3.4, 2.2, 2.4);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xc2edff, 0.52);
  rimLight.position.set(0.8, 3.0, -3.5);
  scene.add(rimLight);

  // Build rich kitchen + hero 3 kg LPG + volumetric pools + instanced scatter
  const kitchen = buildKitchenEnvironment(scene);
  const lpg = buildLpgHeroAssembly(scene);
  const gasPuffs = buildGasPuffPool(scene, 240);
  const particles = buildParticlePools(scene);

  // Post-processing Composer: Render -> DoF (BokehPass) -> Bloom -> Color Grade -> Output
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));

  const bokehPass = new BokehPass(scene, camera, {
    focus: 1.9,
    aperture: 0.00009,
    maxblur: 0.0032,
  });
  composer.addPass(bokehPass);

  const bloomPass = new UnrealBloomPass(new THREE.Vector2(W, H), 0.22, 0.38, 0.92);
  composer.addPass(bloomPass);

  const gradePass = new ShaderPass(ColorGradeShader);
  gradePass.uniforms.uVig.value = 0.24;
  gradePass.uniforms.uSat.value = 1.15;
  composer.addPass(gradePass);

  composer.addPass(new OutputPass());

  const controller = createShotController({
    scene,
    camera,
    kitchen,
    lpg,
    gasPuffs,
    particles,
    bokehPass,
    cfg,
    wordsRef,
  });

  const gl = renderer.getContext();
  window.renderAt = (t) => {
    const meta = controller.renderAt(t);
    gradePass.uniforms.uTime.value = t;
    composer.render();
    gl.finish();
    return meta;
  };

  await document.fonts.ready;
  window.renderAt(0.0);
  window.__SCENE_READY__ = true;
}

init().catch((err) => {
  console.error('SCENE INIT FAILED:', err);
  window.__SCENE_ERROR__ = String(err);
});
