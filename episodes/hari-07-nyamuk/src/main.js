// Main WebGL + DOM overlay renderer for Hari 7 FINAL (config-driven, deterministic window.renderAt(t)).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  createAmbientMotes,
  createDebateMosquitoHero,
  createMedicalNeedle,
  createMicroscopyStage,
  createProboscisSystem,
  createSkinSlab,
} from './models.js';
import { clamp, evaluateScene, getImpactFlash, getWhipAmount, smooth } from './shots.js';

const params = new URLSearchParams(location.search);
if (params.get('safe') === '1') {
  document.getElementById('safe-debug').classList.add('on');
}

const [cfg, wordsRef] = await Promise.all([
  fetch('./config/config.json').then((r) => r.json()),
  fetch('./config/words_ref.json').then((r) => r.json()),
  document.fonts.ready,
]);

const W = cfg.video.width;
const H = cfg.video.height;

const canvas = document.getElementById('scene-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H, false);
renderer.setPixelRatio(1);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const bgColor = new THREE.Color('#1a2a3c');
scene.background = bgColor;
const fog = new THREE.Fog('#1a2a3c', 26, 72);
scene.fog = fog;

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.90;

const hemi = new THREE.HemisphereLight(0xdff2ff, 0x263b52, 1.15);
scene.add(hemi);
const key = new THREE.DirectionalLight(0xfff4e0, 2.35);
key.position.set(8, 16, 12);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.near = 2;
key.shadow.camera.far = 55;
key.shadow.camera.left = -14;
key.shadow.camera.right = 14;
key.shadow.camera.top = 18;
key.shadow.camera.bottom = -14;
key.shadow.bias = -0.0005;
scene.add(key);
const rim = new THREE.DirectionalLight(0x74d8ff, 1.25);
rim.position.set(-9, 7, -8);
scene.add(rim);

const camera = new THREE.PerspectiveCamera(34, W / H, 0.2, 140);

const stagePlate = createMicroscopyStage();
scene.add(stagePlate);
const skin = createSkinSlab();
scene.add(skin.group);
const needle = createMedicalNeedle();
scene.add(needle);
const proboscis = createProboscisSystem();
scene.add(proboscis.root);
const debateMosq = createDebateMosquitoHero();
scene.add(debateMosq.group);
const motes = createAmbientMotes(42);
scene.add(motes.group);

const state = {
  camera,
  skin,
  needle,
  proboscis,
  debateMosq,
  motes,
  stagePlate,
  lights: { hemi, key, rim },
  bgColor,
  fog,
};

// =========================================================================
// Shot 2: /breakdown 6-Stylet Leader Lines & Right-Column Labels (R<=84%!)
// =========================================================================
const BD_COLORS = ['#FFD147', '#FFD147', '#38E8FF', '#38E8FF', '#FFA93A', '#FF5E6C'];
const BD_ANCHORS = [
  [0, [0.06, 4.35, 0.04]],
  [1, [0.06, 3.85, 0.04]],
  [2, [0.05, 3.35, 0.03]],
  [3, [0.05, 2.85, 0.03]],
  [4, [0.06, 2.35, 0.06]],
  [5, [0.08, 1.85, 0.05]],
];
const bdLeads = document.getElementById('bd-leads');
const bdLabels = document.getElementById('bd-labels');
const NS = 'http://www.w3.org/2000/svg';
const bdLineEls = [];
const bdDotEls = [];
const bdLabelEls = [];
const BD_LX = 602;
const BD_LY = [445, 578, 711, 844, 977, 1110];

cfg.breakdownLabels.forEach(([name, note], i) => {
  const col = BD_COLORS[i];
  const ln = document.createElementNS(NS, 'polyline');
  ln.setAttribute('fill', 'none');
  ln.setAttribute('stroke', '#d7e6f5');
  ln.setAttribute('stroke-width', '2.2');
  ln.setAttribute('opacity', '0');
  const dt = document.createElementNS(NS, 'circle');
  dt.setAttribute('r', '5.5');
  dt.setAttribute('fill', col);
  dt.setAttribute('opacity', '0');
  bdLeads.appendChild(ln);
  bdLeads.appendChild(dt);
  bdLineEls.push(ln);
  bdDotEls.push(dt);

  const el = document.createElement('div');
  el.className = 'bd-lb';
  el.innerHTML = `<div class="n" style="color:${col}">${String(i + 1).padStart(2, '0')}</div><div class="t">${name}</div><div class="s">${note}</div>`;
  el.style.transform = `translate(${BD_LX + 18}px, ${BD_LY[i] - 32}px)`;
  bdLabels.appendChild(el);
  bdLabelEls.push(el);
});

const _proj = new THREE.Vector3();
function projectAnchor(obj, localPt) {
  _proj.set(localPt[0], localPt[1], localPt[2]);
  obj.localToWorld(_proj);
  _proj.project(camera);
  return [((_proj.x + 1) / 2) * W, ((1 - _proj.y) / 2) * H];
}

// =========================================================================
// Shot 6A: /graph Animated Log-Scale Ratio Curve (18 µN vs 1–3 N)
// =========================================================================
const G_X0 = 88;
const G_X1 = 874;
const G_Y0 = 260;
const G_Y1 = 60;
const gVals = [0, 0.04, 0.10, 0.20, 0.35, 0.56, 0.80, 1.0];
const gpx = (i) => G_X0 + (i * (G_X1 - G_X0)) / (gVals.length - 1);
const gpy = (v) => G_Y0 - v * (G_Y0 - G_Y1);
const gPts = gVals.map((v, i) => [gpx(i), gpy(v)]);
let gPathD = `M${gPts[0][0].toFixed(1)},${gPts[0][1].toFixed(1)}`;
for (let i = 0; i < gPts.length - 1; i++) {
  const p0 = gPts[Math.max(0, i - 1)];
  const p1 = gPts[i];
  const p2 = gPts[i + 1];
  const p3 = gPts[Math.min(gPts.length - 1, i + 2)];
  const k = 0.5 / 3;
  const c1 = [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k];
  const c2 = [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k];
  gPathD += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
}
const gLine = document.getElementById('graph-line');
gLine.setAttribute('d', gPathD);
const gLen = gLine.getTotalLength();
gLine.setAttribute('stroke-dasharray', gLen);
gLine.setAttribute('stroke-dashoffset', gLen);
document.getElementById('graph-area').setAttribute('d', `${gPathD} L${G_X1},${G_Y0} L${G_X0},${G_Y0} Z`);

// DOM refs
const whipEl = document.getElementById('whip-overlay');
const flashEl = document.getElementById('impact-flash');
const scaleNeedle = document.getElementById('scale-chip-needle');
const scaleMosq = document.getElementById('scale-chip-mosq');
const bdLayer = document.getElementById('breakdown-layer');
const sliceLayer = document.getElementById('slice-layer');
const sawHud = document.getElementById('saw-hud');
const forceHud = document.getElementById('force-hud');
const graphLayer = document.getElementById('graph-layer');
const gNum = document.getElementById('graph-num');
const gArea = document.getElementById('graph-area');
const gTip = document.getElementById('graph-tip');
const gHalo = document.getElementById('graph-halo');
const gg0 = document.getElementById('gg-0');
const gg1 = document.getElementById('gg-1');
const gg2 = document.getElementById('gg-2');
const barNeedle = document.getElementById('bar-needle');
const barNeedleRange = document.getElementById('bar-needle-range');
const barMosq = document.getElementById('bar-mosq');
const nerveCmpLayer = document.getElementById('nerve-cmp-layer');
const histamineChip = document.getElementById('histamine-chip');
const ctaCardLayer = document.getElementById('cta-card-layer');
const microNote = document.getElementById('micro-note');
const captionScrim = document.getElementById('caption-scrim');
const captionEl = document.getElementById('caption');

function updateCaption(t) {
  let active = null;
  for (const c of wordsRef.captions) {
    if (t >= c.start && t < c.end) {
      active = c;
      break;
    }
  }
  if (!active) {
    captionEl.style.opacity = '0';
    captionScrim.style.opacity = '0';
    captionEl.innerHTML = '';
    return '';
  }
  const age = t - active.start;
  const rem = active.end - t;
  let scale = 1.0;
  if (age < 0.065) scale = 0.86 + (age / 0.065) * 0.19;
  else if (age < 0.12) scale = 1.05 - ((age - 0.065) / 0.055) * 0.05;

  // Clean fade-out for the final loop caption so Frame 0 has ZERO flicker!
  const isFinal = active === wordsRef.captions[wordsRef.captions.length - 1];
  const alpha = isFinal ? clamp(rem / 0.10, 0, 1) : 1.0;

  captionEl.innerHTML = active.tokens
    .map((tk) => `<span class="tok c-${tk.color || 'white'}">${tk.text}</span>`)
    .join('');
  captionEl.style.opacity = alpha.toFixed(3);
  // Subtle scrim only needed on bright hydrogel 3D shots (not on dark /graph or /breakdown)
  const scrimBase = (t >= 19.92 && t < 21.96) || (t >= 6.60 && t < 11.42) ? 0.0 : 0.88;
  captionScrim.style.opacity = (scrimBase * alpha).toFixed(3);

  const charLen = active.tokens.map((x) => x.text).join(' ').length;
  const fSize = charLen > 17 ? 45 : charLen > 14 ? 51 : charLen > 11 ? 56 : 62;
  captionEl.style.fontSize = `${fSize}px`;
  captionEl.style.transform = `scale(${scale.toFixed(4)})`;
  return active.tokens.map((x) => x.text).join(' ');
}

function updateGraph(lt) {
  const gx = smooth(0.02, 0.30, lt);
  gg0.setAttribute('x2', (G_X0 + (G_X1 - G_X0) * gx).toFixed(1));
  gg1.setAttribute('x2', (G_X0 + (G_X1 - G_X0) * gx).toFixed(1));
  gg2.setAttribute('x2', (G_X0 + (G_X1 - G_X0) * gx).toFixed(1));

  // Log10 bars across [10^1 .. 10^6.5]: 1 N = 90.9%, 3 N = 99.6% (range cap 8.7%), 18 µN = 4.6% (min 5.2% vis)
  const bp = smooth(0.08, 0.92, lt);
  barNeedle.style.width = `${(bp * 90.9).toFixed(1)}%`;
  barNeedleRange.style.left = '90.9%';
  barNeedleRange.style.width = `${(smooth(0.65, 1.05, lt) * 8.7).toFixed(1)}%`;
  barMosq.style.width = `${(bp * 5.2).toFixed(1)}%`;

  // Curve draws & counter lands cleanly on ~100.000× (midpoint of 55K–166K×) at lt=1.40s (t=21.32s)
  const p = smooth(0.10, 1.40, lt);
  const q = p * gLen;
  gLine.setAttribute('stroke-dashoffset', (gLen - q).toFixed(1));
  const pt = gLine.getPointAtLength(Math.max(0.05, q));
  gTip.setAttribute('cx', pt.x.toFixed(1));
  gTip.setAttribute('cy', pt.y.toFixed(1));
  gTip.setAttribute('opacity', p > 0 ? '1' : '0');
  gArea.setAttribute('opacity', clamp(p * 1.15).toFixed(2));

  const val = p >= 1 ? 100000 : Math.max(1, Math.round(Math.pow(10, p * 5)));
  gNum.textContent = val.toLocaleString('id-ID');

  const land = clamp((lt - 1.40) / 0.42);
  if (land > 0) {
    const end = gPts[gPts.length - 1];
    gHalo.setAttribute('cx', end[0]);
    gHalo.setAttribute('cy', end[1]);
    gHalo.setAttribute('r', (14 + land * 48).toFixed(1));
    gHalo.setAttribute('opacity', ((1 - land) * 0.58).toFixed(2));
  } else {
    gHalo.setAttribute('opacity', '0');
  }
}

window.renderAt = function renderAt(t) {
  const tt = clamp(t, 0, cfg.video.duration);
  const ui = evaluateScene(tt, state);
  renderer.render(scene, camera);

  whipEl.style.opacity = (getWhipAmount(tt) * 0.85).toFixed(3);
  flashEl.style.opacity = getImpactFlash(tt).toFixed(3);

  scaleNeedle.style.opacity = ui.needleChip.toFixed(3);
  scaleMosq.style.opacity = ui.mosqChip.toFixed(3);

  bdLayer.style.opacity = ui.bdAlpha.toFixed(3);
  if (ui.bdAlpha > 0.01) {
    BD_ANCHORS.forEach(([pi, anchor], i) => {
      const a = smooth(i * 0.14, i * 0.14 + 0.30, ui.bdLeadT);
      const [ax, ay] = projectAnchor(proboscis.stylets[pi], anchor);
      const ey = BD_LY[i];
      const mx = Math.max(ax + 24, BD_LX - 54);
      const pts = [
        [ax, ay],
        [mx, ey],
        [BD_LX, ey],
      ];
      const s0 = Math.hypot(pts[1][0] - ax, pts[1][1] - ay);
      const s1 = Math.max(0, BD_LX - mx);
      let rem = a * (s0 + s1);
      const out = [[ax, ay]];
      if (rem <= s0 && s0 > 0) {
        out.push([ax + ((pts[1][0] - ax) * rem) / s0, ay + ((pts[1][1] - ay) * rem) / s0]);
      } else {
        out.push(pts[1]);
        rem -= s0;
        out.push([mx + Math.min(s1, rem), ey]);
      }
      bdLineEls[i].setAttribute('points', out.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' '));
      bdLineEls[i].setAttribute('opacity', a > 0 ? '0.92' : '0');
      bdDotEls[i].setAttribute('cx', ax.toFixed(1));
      bdDotEls[i].setAttribute('cy', ay.toFixed(1));
      bdDotEls[i].setAttribute('opacity', a > 0 ? '1' : '0');
      const la = smooth(i * 0.14 + 0.14, i * 0.14 + 0.42, ui.bdLeadT);
      bdLabelEls[i].style.opacity = la.toFixed(3);
      bdLabelEls[i].style.transform = `translate(${(BD_LX + 18 + 14 * (1 - la)).toFixed(1)}px, ${(ey - 32).toFixed(1)}px)`;
    });
  }

  sliceLayer.style.opacity = ui.sliceAlpha.toFixed(3);
  sawHud.style.opacity = ui.sawHud.toFixed(3);
  forceHud.style.opacity = ui.forceHud.toFixed(3);

  graphLayer.style.opacity = ui.graphAlpha.toFixed(3);
  if (ui.graphAlpha > 0.01) updateGraph(ui.graphLocalT);

  nerveCmpLayer.style.opacity = ui.nerveCmp.toFixed(3);
  histamineChip.style.opacity = ui.histamineChip.toFixed(3);
  ctaCardLayer.style.opacity = ui.ctaAlpha.toFixed(3);
  microNote.style.opacity = ui.microNote.toFixed(3);

  const capText = updateCaption(tt);
  return { t: Number(tt.toFixed(3)), shot: ui.shotId, caption: capText };
};

window.__CONFIG__ = cfg;
window.__WORDS_REF__ = wordsRef;
window.renderAt(0.0);
window.__SCENE_READY__ = true;
