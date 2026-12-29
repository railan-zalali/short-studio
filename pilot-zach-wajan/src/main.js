import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SHOTS, CAPTIONS, DURATION, FADES, WHIP_CUTS, DISCLAIMER_WINDOW } from './shots.js';
import { studioFloorTexture } from './textures.js';
import { VIDEO_WIDTH, VIDEO_HEIGHT, clamp, easeBackOut } from './anim.js';

const W = VIDEO_WIDTH;
const H = VIDEO_HEIGHT;

const qs = new URLSearchParams(location.search);
if (!qs.has('render')) document.body.classList.add('preview');
if (qs.has('safe')) document.body.classList.add('show-safe');

const renderer = new THREE.WebGLRenderer({
  antialias: false,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.domElement.id = 'scene-canvas';
renderer.domElement.style.width = `${W}px`;
renderer.domElement.style.height = `${H}px`;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('stage').prepend(renderer.domElement);

// ---------- studio blue sky shader (zach-d-films signature with grounded horizon band) ----------
const SKY_FRAG = `
  uniform vec3 top, mid, horizon, floorC; varying vec3 vDir;
  void main(){
    vec3 d = normalize(vDir);
    float y = d.y;
    vec3 c = y > 0.0
      ? mix(mix(horizon, mid, smoothstep(0.0, 0.14, y)), top, smoothstep(0.12, 0.82, y))
      : mix(horizon, floorC, smoothstep(0.0, -0.10, y));
    // subtle atmospheric horizon glow separating studio floor from upper sky
    float band = exp(-pow(y * 14.0, 2.0)) * 0.10;
    c += vec3(0.75, 0.90, 1.0) * band;
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`;

export function skyMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      top: { value: new THREE.Color(0x1d5ec0) },
      mid: { value: new THREE.Color(0x3f8ae0) },
      horizon: { value: new THREE.Color(0x88c4f6) },
      floorC: { value: new THREE.Color(0x70aee6) },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = (modelMatrix*vec4(position,1.)).xyz - cameraPosition; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z = gl_Position.w; }`,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    toneMapped: false,
  });
}

const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
{
  const s = new THREE.Mesh(new THREE.SphereGeometry(20, 48, 24), skyMaterial());
  s.material.toneMapped = true;
  envScene.add(s);
  const u = s.material.uniforms;
  u.top.value.set(0x9fb4cc);
  u.mid.value.set(0xc8d6e6);
  u.horizon.value.set(0xeef3f8);
  u.floorC.value.set(0x8fa3b8);

  const panel = (w, h, pos, inten) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(inten, inten, inten), side: THREE.DoubleSide })
    );
    m.position.set(pos[0], pos[1], pos[2]);
    m.lookAt(0, 0, 0);
    envScene.add(m);
  };
  panel(10, 5, [-6, 8, 6], 3.3);
  panel(5, 10, [9, 3.5, -2], 2.1);
  panel(11, 4, [0, 4.5, -9], 1.5);
  panel(7, 4, [-8, 2, 4], 1.8);
  panel(8, 6, [0, 1.5, 9], 1.6);
}
const envTex = pmrem.fromScene(envScene, 0.02).texture;
let _floorTex = null;

export function makeStage({ shadowSize = 4.2, sunDir = [-3.2, 6.2, 4.6], sun = 2.28, floorGrid = true } = {}) {
  const scene = new THREE.Scene();
  scene.environment = envTex;
  scene.environmentIntensity = 1.08;

  const sky = new THREE.Mesh(new THREE.SphereGeometry(80, 48, 24), skyMaterial());
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);
  scene.userData.sky = sky;

  // Ground shadow catcher
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.ShadowMaterial({ color: 0x16345d, opacity: 0.36 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Subtle architectural studio floor grid (eliminates empty-void syndrome & adds speed/depth cues!)
  if (floorGrid) {
    _floorTex = _floorTex || studioFloorTexture();
    const gridPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16),
      new THREE.MeshBasicMaterial({
        map: _floorTex,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    gridPlane.rotation.x = -Math.PI / 2;
    gridPlane.position.y = 0.001;
    gridPlane.renderOrder = -5;
    scene.add(gridPlane);
    scene.userData.gridPlane = gridPlane;
  }

  const hemi = new THREE.HemisphereLight(0xd4e8ff, 0x768faf, 0.80);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfff4e6, sun);
  key.position.set(sunDir[0], sunDir[1], sunDir[2]);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  const c = key.shadow.camera;
  c.left = c.bottom = -shadowSize;
  c.right = c.top = shadowSize;
  c.near = 0.5;
  c.far = 32;
  key.shadow.bias = -0.00025;
  key.shadow.normalBias = 0.015;
  key.shadow.radius = 3.2;
  scene.add(key, key.target);

  const rim = new THREE.DirectionalLight(0xdfeeff, 1.42);
  rim.position.set(4.0, 3.3, -5.0);
  scene.add(rim);

  scene.userData.key = key;
  return scene;
}

// ---------- post-processing (DOF + Bloom + Filmic Grade + Kinetic Whip Blur) ----------
const rt = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType });
const composer = new EffectComposer(renderer, rt);
const dummyScene = new THREE.Scene(), dummyCam = new THREE.PerspectiveCamera();
const renderPass = new RenderPass(dummyScene, dummyCam);
const bokeh = new BokehPass(dummyScene, dummyCam, { focus: 2, aperture: 0.002, maxblur: 0.01 });
const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.16, 0.35, 1.35);
const grade = new ShaderPass({
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVig: { value: 0.22 },
    uWhip: { value: 0 },
    uSat: { value: 1.14 },
    uCon: { value: 1.05 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime, uVig, uWhip, uSat, uCon;
    varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime * 7.13) * 43758.5453); }
    void main(){
      vec4 c;
      if (abs(uWhip) > 0.001) {
        vec4 acc = vec4(0.0);
        for (int i = -3; i <= 3; i++) {
          float fi = float(i) / 3.0;
          vec2 uv = vec2(clamp(vUv.x + fi * uWhip * 0.052, 0.001, 0.999), vUv.y);
          acc += texture2D(tDiffuse, uv);
        }
        c = acc / 7.0;
      } else {
        c = texture2D(tDiffuse, vUv);
      }
      float luma = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      c.rgb = mix(vec3(luma), c.rgb, uSat);
      c.rgb = (c.rgb - 0.5) * uCon + 0.5;
      vec2 q = vUv - 0.5;
      q.x *= 0.5625;
      c.rgb *= 1.0 - uVig * smoothstep(0.20, 0.65, length(q));
      c.rgb += (h(vUv * 1280.0) - 0.5) * 0.011;
      gl_FragColor = vec4(clamp(c.rgb, 0.0, 1.0), c.a);
    }`,
});
composer.addPass(renderPass);
composer.addPass(bokeh);
composer.addPass(bloom);
composer.addPass(new OutputPass());
composer.addPass(grade);

// ---------- deterministic timeline & kinetic colored captions ----------
const capEl = document.getElementById('cap');
const fadeEl = document.getElementById('fade');
const noteEl = document.getElementById('micro-note');
const hud = document.getElementById('hud');
const built = new Map();

function getShot(i) {
  if (!built.has(i)) built.set(i, SHOTS[i].build({ makeStage, W, H }));
  return built.get(i);
}

// Render colored keyword spans safely (tokens: [word, className?])
function renderCaptionContent(el, tokens) {
  if (typeof tokens === 'string') {
    el.textContent = tokens;
    return;
  }
  el.innerHTML = '';
  tokens.forEach((tok, i) => {
    if (i > 0) el.appendChild(document.createTextNode(' '));
    const [word, cls] = Array.isArray(tok) ? tok : [tok, ''];
    if (cls) {
      const sp = document.createElement('span');
      sp.className = cls;
      sp.textContent = word;
      el.appendChild(sp);
    } else {
      el.appendChild(document.createTextNode(word));
    }
  });
}

window.DURATION = DURATION;
window.renderAt = (tRaw) => {
  const t = clamp(tRaw, 0, DURATION);
  let idx = SHOTS.findIndex((s) => t >= s.start && t < s.end);
  if (idx < 0) idx = SHOTS.length - 1;
  const def = SHOTS[idx];
  const shot = getShot(idx);
  const lt = t - def.start;
  const r = shot.update(lt, t) || {};
  const cam = shot.camera;
  cam.aspect = W / H;
  cam.updateProjectionMatrix();
  shot.scene.userData.sky.position.copy(cam.position);

  renderPass.scene = bokeh.scene = shot.scene;
  renderPass.camera = bokeh.camera = cam;

  const dof = r.dof || { focus: 3, aperture: 0, maxblur: 0 };
  bokeh.enabled = dof.aperture > 0;
  bokeh.uniforms.focus.value = dof.focus;
  bokeh.uniforms.aperture.value = dof.aperture;
  bokeh.uniforms.maxblur.value = dof.maxblur ?? 0.01;
  bokeh.uniforms.nearClip.value = cam.near;
  bokeh.uniforms.farClip.value = cam.far;

  bloom.strength = (r.bloom ?? 0.28) * 0.38;
  renderer.toneMappingExposure = r.exposure ?? 1.00;
  grade.uniforms.uTime.value = t;

  // Tight kinetic whip-cut directional blur (<= 0.085s half-width)
  let whip = 0;
  for (const wc of WHIP_CUTS) {
    const dt = t - wc;
    if (Math.abs(dt) < 0.085) {
      const k = 1 - Math.abs(dt) / 0.085;
      whip = Math.max(whip, k * k);
    }
  }
  grade.uniforms.uWhip.value = whip;
  composer.render();

  // Kinetic spring-pop colored captions locked to vo_v2_words.json
  const c = CAPTIONS.filter((item) => t >= item[0] && (item[2] == null || t < item[2])).pop();
  if (c) {
    renderCaptionContent(capEl, c[1]);
    const age = t - c[0];
    // Spring overshoot pop: 0.86 -> 1.05 -> 1.00 in 0.11s (Rule 6.2)
    const pop = age < 0.11 ? 0.86 + 0.14 * easeBackOut(age / 0.11) : 1.0;
    capEl.style.transform = `scale(${pop.toFixed(4)})`;
    capEl.style.opacity = age < 0.04 ? (age / 0.04).toFixed(3) : '1';
  } else {
    capEl.textContent = '';
  }

  // Subtle safe-area micro-disclaimer during ending shot (Rule 1.4)
  if (noteEl && DISCLAIMER_WINDOW) {
    const [da, db] = DISCLAIMER_WINDOW;
    const show = t >= da && t <= db;
    noteEl.style.opacity = show ? Math.min(1, (t - da) / 0.22).toFixed(3) : '0';
  }

  // Zero mid-video dip-to-black fades (Rule 2.2)
  let f = 0;
  for (const [a, b, c2, d] of FADES) {
    if (t >= a && t < d) {
      f = Math.max(f, t < b ? (t - a) / (b - a) : t < c2 ? 1 : (d - t) / (d - c2));
    }
  }
  fadeEl.style.opacity = f.toFixed(4);
  if (hud) hud.textContent = `t=${t.toFixed(2)}s | shot ${idx + 1}/${SHOTS.length}`;
  return { time: t, shot: idx + 1, caption: capEl.textContent || '' };
};

window.ready = Promise.all([
  document.fonts.load('800 66px Cap'),
  document.fonts.load('700 22px Cap'),
])
  .then(() => document.fonts.ready)
  .then(() => {
    window.renderAt(0.05);
    window.renderAt(0);
    window.__SCENE_READY__ = true;
    return true;
  });

if (qs.has('t')) {
  window.ready.then(() => window.renderAt(parseFloat(qs.get('t'))));
} else if (!qs.has('render')) {
  const audio = new Audio('./output/audio-v2.wav');
  let t0 = null;
  document.body.addEventListener('click', () => {
    audio.currentTime = 0;
    audio.play().catch(() => {});
    t0 = performance.now();
  });
  const loop = () => {
    const t = t0 ? ((performance.now() - t0) / 1000) % DURATION : 0;
    window.renderAt(t);
    requestAnimationFrame(loop);
  };
  window.ready.then(loop);
}
