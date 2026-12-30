import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { buildShotDefs } from './shots.js';
import { makeSkyMaterial } from './shaders.js';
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
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.96;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('stage').prepend(renderer.domElement);

// Studio PMREM reflection environment — balanced softboxes so metal reads richly WITHOUT chrome blow-out!
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
{
  const s = new THREE.Mesh(new THREE.SphereGeometry(20, 48, 24), makeSkyMaterial({
    top: 0x3b4d68, mid: 0x627791, horizon: 0xaab9cc, floor: 0x384354, warmGlow: 0.30,
  }));
  s.material.toneMapped = true;
  envScene.add(s);
  const panel = (w, h, pos, col, inten) => {
    const c = new THREE.Color(col).multiplyScalar(inten);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })
    );
    m.position.set(pos[0], pos[1], pos[2]);
    m.lookAt(0, 0, 0);
    envScene.add(m);
  };
  panel(12, 6, [-6, 8, 7], 0xffe8cc, 2.2);
  panel(8, 10, [9, 3.5, 2], 0xaed4ff, 1.8);
  panel(10, 5, [0, 3.5, 9], 0xdfe8f5, 1.4);
  panel(10, 4, [0, 5, -9], 0xffb36c, 1.3);
}
const envTex = pmrem.fromScene(envScene, 0.03).texture;

function makeStage({ skyOpts, sunDir = [-2.2, 4.4, 3.6], sun = 2.15, sunColor = 0xffe4c4 } = {}) {
  const scene = new THREE.Scene();
  scene.environment = envTex;
  scene.environmentIntensity = 0.88;

  const sky = new THREE.Mesh(new THREE.SphereGeometry(80, 48, 24), makeSkyMaterial(skyOpts || {}));
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);
  scene.userData.sky = sky;

  const hemi = new THREE.HemisphereLight(0xbdd5f2, 0x455060, 0.78);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(sunColor, sun);
  key.position.set(sunDir[0], sunDir[1], sunDir[2]);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  const c = key.shadow.camera;
  c.left = c.bottom = -2.6;
  c.right = c.top = 2.6;
  c.near = 0.5;
  c.far = 20;
  key.shadow.bias = -0.00025;
  key.shadow.normalBias = 0.015;
  key.shadow.radius = 2.6;
  scene.add(key, key.target);
  return scene;
}

const rt = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType });
const composer = new EffectComposer(renderer, rt);
const dummyScene = new THREE.Scene();
const dummyCam = new THREE.PerspectiveCamera();
const renderPass = new RenderPass(dummyScene, dummyCam);
const bokeh = new BokehPass(dummyScene, dummyCam, { focus: 1.6, aperture: 0.0005, maxblur: 0.006 });
// High bloom threshold (1.28) prevents ANY sky/rice/flame white-out while keeping subtle hot ember glow!
const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.16, 0.36, 1.28);
const grade = new ShaderPass({
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVig: { value: 0.22 },
    uWhip: { value: 0 },
    uSat: { value: 1.12 },
    uCon: { value: 1.04 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uTime, uVig, uWhip, uSat, uCon;
    varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime * 7.13) * 43758.5453); }
    void main() {
      vec4 c;
      if (abs(uWhip) > 0.001) {
        vec4 acc = vec4(0.0);
        for (int i = -3; i <= 3; i++) {
          float fi = float(i) / 3.0;
          vec2 uv = vec2(clamp(vUv.x + fi * uWhip * 0.056, 0.001, 0.999), vUv.y);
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
      c.rgb *= 1.0 - uVig * smoothstep(0.22, 0.68, length(q));
      c.rgb += (h(vUv * 1280.0) - 0.5) * 0.009;
      gl_FragColor = vec4(clamp(c.rgb, 0.0, 1.0), c.a);
    }
  `,
});
composer.addPass(renderPass);
composer.addPass(bokeh);
composer.addPass(bloom);
composer.addPass(new OutputPass());
composer.addPass(grade);

// DOM overlays
const capEl = document.getElementById('cap');
const bdWrap = document.getElementById('breakdown-ui');
const bdHd = document.getElementById('bd-hd');
const bdSvg = document.getElementById('bd-leads');
const bdLabels = document.getElementById('bd-labels');
const cardSingle = document.getElementById('card-single');
const csLbl = document.getElementById('cs-lbl');
const csVal = document.getElementById('cs-val');
const csSub = document.getElementById('cs-sub');
const csBar = document.getElementById('cs-bar');
const csFill = document.getElementById('cs-fill');
const cardApi = document.getElementById('card-api');
const cardBumbu = document.getElementById('card-bumbu');
const loopCtaEl = document.getElementById('loop-cta');
const hud = document.getElementById('hud');

const NS = 'http://www.w3.org/2000/svg';
const bdLineEls = [];
const bdDotEls = [];
const bdLabEls = [];
// Clean non-crossing elbow geometry for 4 spacious mobile-readable layers (right edge <= 884px < 82%!)
const BD_GUTTER = 486;
const BD_END_X = 508;
const BD_LAB_X = 520;
const BD_LY = [575, 785, 995, 1205];

function renderCaptionContent(el, tokens) {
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

function buildCaptionsFromWordsRef(wordsRef) {
  const words = wordsRef.words;
  return wordsRef.captions.map((c) => {
    if (typeof c.start === 'number' && typeof c.end === 'number') {
      return { start: c.start, end: c.end, tokens: c.tokens };
    }
    const [i0, i1] = c.wordRange;
    return { start: words[i0].start, end: words[i1].end, tokens: c.tokens };
  });
}

async function init() {
  const [cfg, wordsRef] = await Promise.all([
    fetch('./config/config.json').then((r) => r.json()),
    fetch('./config/words_ref.json').then((r) => r.json()),
  ]);

  const DURATION = cfg.video.duration;
  const WHIP_CUTS = cfg.whipCuts || [];
  const CAPTIONS = buildCaptionsFromWordsRef(wordsRef);
  const { defs: SHOTS, breakdownPayload, hudPayload } = buildShotDefs(cfg);

  document.getElementById('bd-title').textContent = cfg.breakdown.title;
  document.getElementById('bd-sub').textContent = cfg.breakdown.subtitle;
  cfg.breakdown.layers.forEach((ly, i) => {
    const ln = document.createElementNS(NS, 'polyline');
    ln.setAttribute('fill', 'none');
    ln.setAttribute('stroke', '#e2e8f0');
    ln.setAttribute('stroke-width', '2.5');
    ln.setAttribute('opacity', '0');
    const dt = document.createElementNS(NS, 'circle');
    dt.setAttribute('r', '7');
    dt.setAttribute('fill', ly.color);
    dt.setAttribute('opacity', '0');
    bdSvg.appendChild(ln);
    bdSvg.appendChild(dt);
    bdLineEls.push(ln);
    bdDotEls.push(dt);

    const div = document.createElement('div');
    div.className = 'bd-lb';
    div.innerHTML = `<div class="n" style="color:${ly.color}">${ly.num}</div><div class="t">${ly.name}</div><div class="s">${ly.note}</div>`;
    div.style.top = `${BD_LY[i] - 34}px`;
    div.style.left = `${BD_LAB_X}px`;
    bdLabels.appendChild(div);
    bdLabEls.push(div);
  });

  const built = new Map();
  const getShot = (i) => {
    if (!built.has(i)) built.set(i, SHOTS[i].build({ makeStage, W, H }));
    return built.get(i);
  };

  window.CONFIG = cfg;
  window.DURATION = DURATION;
  window.CAPTIONS = CAPTIONS;

  window.renderAt = (tRaw) => {
    const t = clamp(tRaw, 0, DURATION);
    let idx = SHOTS.findIndex((s) => t >= s.start && t < s.end);
    if (idx < 0) idx = SHOTS.length - 1;
    const def = SHOTS[idx];
    const shot = getShot(idx);
    const lt = t - def.start;

    breakdownPayload.active = false;
    hudPayload.mode = 'none';
    const r = shot.update(lt, t) || {};
    const cam = shot.camera;
    cam.aspect = W / H;
    cam.updateProjectionMatrix();
    if (shot.scene.userData.sky) shot.scene.userData.sky.position.copy(cam.position);

    renderPass.scene = bokeh.scene = shot.scene;
    renderPass.camera = bokeh.camera = cam;

    const dof = r.dof || { focus: 2, aperture: 0, maxblur: 0 };
    bokeh.enabled = dof.aperture > 0;
    bokeh.uniforms.focus.value = dof.focus;
    bokeh.uniforms.aperture.value = dof.aperture;
    bokeh.uniforms.maxblur.value = dof.maxblur ?? 0.006;
    bokeh.uniforms.nearClip.value = cam.near;
    bokeh.uniforms.farClip.value = cam.far;

    bloom.strength = (r.bloom ?? 0.25) * 0.48;
    renderer.toneMappingExposure = r.exposure ?? 0.96;
    grade.uniforms.uTime.value = t;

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

    // Update crisp DOM HUD badges
    if (hudPayload.mode === 'single') {
      cardSingle.style.display = 'block';
      cardSingle.style.opacity = hudPayload.op.toFixed(3);
      cardSingle.style.borderColor = hudPayload.accent;
      csLbl.textContent = hudPayload.label;
      csVal.textContent = hudPayload.val;
      csVal.style.color = hudPayload.accent;
      if (hudPayload.sub) {
        csSub.style.display = 'block';
        csSub.textContent = hudPayload.sub;
      } else {
        csSub.style.display = 'none';
      }
      if (hudPayload.bar != null) {
        csBar.style.display = 'block';
        csFill.style.width = `${Math.round(clamp(hudPayload.bar, 0.05, 1) * 100)}%`;
      } else {
        csBar.style.display = 'none';
      }
      cardApi.style.display = 'none';
      cardBumbu.style.display = 'none';
      loopCtaEl.style.display = 'none';
    } else if (hudPayload.mode === 'loopcta') {
      cardSingle.style.display = 'none';
      cardApi.style.display = 'none';
      cardBumbu.style.display = 'none';
      const op = hudPayload.op;
      loopCtaEl.style.display = op > 0.02 ? 'block' : 'none';
      loopCtaEl.style.opacity = op.toFixed(3);
      loopCtaEl.style.transform = `translateY(${((1 - op) * -14).toFixed(1)}px) scale(${(0.95 + 0.05 * op).toFixed(3)})`;
    } else if (hudPayload.mode === 'cta') {
      cardSingle.style.display = 'none';
      loopCtaEl.style.display = 'none';
      cardApi.style.display = hudPayload.apiOp > 0.02 ? 'block' : 'none';
      cardBumbu.style.display = hudPayload.bumbuOp > 0.02 ? 'block' : 'none';
      cardApi.style.opacity = hudPayload.apiOp.toFixed(3);
      cardBumbu.style.opacity = hudPayload.bumbuOp.toFixed(3);
      cardApi.style.transform = `scale(${(0.88 + 0.12 * hudPayload.apiOp).toFixed(3)})`;
      cardBumbu.style.transform = `scale(${(0.88 + 0.12 * hudPayload.bumbuOp).toFixed(3)})`;
    } else {
      cardSingle.style.display = 'none';
      cardApi.style.display = 'none';
      cardBumbu.style.display = 'none';
      loopCtaEl.style.display = 'none';
    }

    // Update Breakdown orthogonal gutter-routed leader lines (ZERO text crossing!)
    if (breakdownPayload.active) {
      bdWrap.style.display = 'block';
      bdHd.style.opacity = breakdownPayload.headerOp.toFixed(3);
      breakdownPayload.items.forEach((it, i) => {
        const ey = BD_LY[i];
        const gx = Math.max(it.ax + 12, BD_GUTTER);
        const ptsAll = [[it.ax, it.ay], [gx, it.ay], [gx, ey], [BD_END_X, ey]];
        const segs = [
          Math.hypot(ptsAll[1][0] - ptsAll[0][0], ptsAll[1][1] - ptsAll[0][1]),
          Math.hypot(ptsAll[2][0] - ptsAll[1][0], ptsAll[2][1] - ptsAll[1][1]),
          Math.hypot(ptsAll[3][0] - ptsAll[2][0], ptsAll[3][1] - ptsAll[2][1]),
        ];
        const total = segs[0] + segs[1] + segs[2];
        let rem = it.lineProg * total;
        const out = [ptsAll[0]];
        for (let k = 0; k < 3; k++) {
          if (rem >= segs[k]) {
            out.push(ptsAll[k + 1]);
            rem -= segs[k];
          } else if (segs[k] > 0.01 && rem > 0) {
            const u = rem / segs[k];
            out.push([ptsAll[k][0] + (ptsAll[k + 1][0] - ptsAll[k][0]) * u, ptsAll[k][1] + (ptsAll[k + 1][1] - ptsAll[k][1]) * u]);
            break;
          }
        }
        bdLineEls[i].setAttribute('points', out.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' '));
        bdLineEls[i].setAttribute('stroke', it.isFocus ? it.color : '#dce5f2');
        bdLineEls[i].setAttribute('stroke-width', it.isFocus ? '3.5' : '2.4');
        bdLineEls[i].setAttribute('opacity', it.lineProg > 0.02 ? (it.isFocus ? '1.0' : '0.82') : '0');
        bdDotEls[i].setAttribute('cx', it.ax.toFixed(1));
        bdDotEls[i].setAttribute('cy', it.ay.toFixed(1));
        bdDotEls[i].setAttribute('r', it.isFocus ? '9' : '7');
        bdDotEls[i].setAttribute('opacity', it.lineProg > 0.02 ? '1' : '0');
        bdLabEls[i].style.opacity = it.labOp.toFixed(3);
        bdLabEls[i].style.transform = `translateX(${((1 - it.labOp) * 14).toFixed(1)}px)`;
        bdLabEls[i].classList.toggle('is-focus', Boolean(it.isFocus));
      });
    } else {
      bdWrap.style.display = 'none';
    }

    // Update kinetic captions — instant 1.0 opacity with crisp spring pop (ZERO ghostly first frame!)
    const activeCap = CAPTIONS.find((c) => t >= c.start && t < c.end);
    if (activeCap) {
      renderCaptionContent(capEl, activeCap.tokens);
      const age = t - activeCap.start;
      const pop = age < 0.095 ? 0.89 + 0.11 * easeBackOut(age / 0.095) : 1.0;
      capEl.style.transform = `scale(${pop.toFixed(4)})`;
      capEl.style.opacity = '1';
    } else {
      capEl.textContent = '';
    }

    if (hud) hud.textContent = `t=${t.toFixed(2)}s | ${def.id} (${idx + 1}/${SHOTS.length})`;
    return { time: t, shot: idx + 1, id: def.id, caption: capEl.textContent || '' };
  };

  await Promise.all([
    document.fonts.load('800 58px Cap'),
    document.fonts.load('800 34px Cap'),
    document.fonts.load('700 22px Cap'),
    document.fonts.load('500 25px JB'),
    document.fonts.load('700 36px Inter'),
  ]);
  await document.fonts.ready;

  window.renderAt(0.05);
  window.renderAt(0.0);
  window.__SCENE_READY__ = true;

  if (qs.has('t')) {
    window.renderAt(parseFloat(qs.get('t')));
  } else if (!qs.has('render')) {
    const audio = new Audio('./stem-musik-sfx.wav');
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
    loop();
  }
}

init().catch((err) => {
  console.error('INIT FAILED:', err);
  window.__INIT_ERROR__ = String(err);
});
