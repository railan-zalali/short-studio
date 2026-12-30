// Main WebGL + DOM overlay renderer for Hari 01 (config-driven via config/config.json & config/words_ref.json).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  createCeramicWorld,
  createCrossSectionRig,
  createGlassShards,
  createHammer,
  createKneeSilhouette,
  createPhoneRig,
  createTestBench,
  PL,
  PW,
} from './models.js';
import { clamp, evaluateScene, getImpactFlash, getWhipAmount, smooth } from './shots.js';

const params = new URLSearchParams(location.search);
if (params.get('safe') === '1') {
  document.getElementById('safe-debug').classList.add('on');
}

// Wait for local fonts & load config JSONs
const [cfg, wordsRef] = await Promise.all([
  fetch('./config/config.json').then((r) => r.json()),
  fetch('./config/words_ref.json').then((r) => r.json()),
  document.fonts.ready,
]);

const W = cfg.video.width;
const H = cfg.video.height;

// Three.js WebGLRenderer with ACESFilmic tone mapping + RoomEnvironment reflections (zero black crush!)
const canvas = document.getElementById('scene-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H, false);
renderer.setPixelRatio(1);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const bgColor = new THREE.Color('#dfd6c7');
scene.background = bgColor;
const fog = new THREE.Fog('#dfd6c7', 26, 76);
scene.fog = fog;

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.85;

const hemi = new THREE.HemisphereLight(0xfff7ea, 0xa79986, 1.05);
scene.add(hemi);
const key = new THREE.DirectionalLight(0xfff2dc, 2.4);
key.position.set(10, 18, 12);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.near = 2;
key.shadow.camera.far = 65;
key.shadow.camera.left = -16;
key.shadow.camera.right = 16;
key.shadow.camera.top = 26;
key.shadow.camera.bottom = -16;
key.shadow.bias = -0.0005;
scene.add(key);
const rim = new THREE.DirectionalLight(0x9fcfff, 1.1);
rim.position.set(-9, 7, -8);
scene.add(rim);

const camera = new THREE.PerspectiveCamera(34, W / H, 0.2, 160);

// Studio floor disc (soft matte architectural grounding so zero empty void!)
const studioFloor = new THREE.Mesh(
  new THREE.CircleGeometry(42, 64),
  new THREE.MeshStandardMaterial({ color: 0x263140, roughness: 0.72, metalness: 0.14 })
);
studioFloor.rotation.x = -Math.PI / 2;
studioFloor.position.y = -1.6;
studioFloor.receiveShadow = true;
studioFloor.visible = false;
scene.add(studioFloor);

// Build all episode 3D assets once
const ceramicWorld = createCeramicWorld();
scene.add(ceramicWorld.group);

const testBench = createTestBench();
scene.add(testBench);

const phoneHero = createPhoneRig({ withArmorCase: false, withCrack: true, seed: 0x51c7a });
scene.add(phoneHero.pivot);

const phoneArmor = createPhoneRig({ withArmorCase: true, withCrack: false });
scene.add(phoneArmor.pivot);

const phoneNaked = createPhoneRig({ withArmorCase: false, withCrack: true, seed: 0x11aa2 });
scene.add(phoneNaked.pivot);

const hammer = createHammer();
scene.add(hammer);

const kneeProp = createKneeSilhouette();
scene.add(kneeProp);

const crossRig = createCrossSectionRig();
scene.add(crossRig.group);

const shardsHook = createGlassShards(12, new THREE.Vector3(0, ceramicWorld.tileTopY + 0.08, 0), 0x2a71);
scene.add(shardsHook.group);

const shardsCascade = createGlassShards(32, new THREE.Vector3(0.95, 1.55, 1.85), 0x99abc);
scene.add(shardsCascade.group);

const impactRing = new THREE.Mesh(
  new THREE.RingGeometry(0.45, 0.62, 48),
  new THREE.MeshBasicMaterial({ color: 0x38e8ff, transparent: true, opacity: 0.0, side: THREE.DoubleSide })
);
impactRing.rotation.x = -Math.PI / 2;
impactRing.visible = false;
scene.add(impactRing);

const state = {
  scene,
  camera,
  lights: { hemi, key, rim },
  phoneHero,
  phoneArmor,
  phoneNaked,
  ceramicWorld,
  testBench,
  hammer,
  kneeProp,
  crossRig,
  shardsHook,
  shardsCascade,
  impactRing,
  studioFloor,
  bgColor,
  fog,
};

// =========================================================================
// Setup Shot 4 Breakdown Leader Lines & Labels (strictly inside R<=907px!)
// =========================================================================
const BD_ANCHORS = [
  [4, [PW / 2 - 0.04, 0.05, -0.8]],
  [3, [PW / 2 - 0.08, 0.06, -0.4]],
  [2, [PW / 2 + 0.05, 0.25, 0.0]],
  [1, [1.25, 0.12, -2.5]],
  [1, [1.35, 0.18, 0.6]],
  [0, [PW / 2 - 0.02, 0.06, 0.9]],
];
const bdLeads = document.getElementById('bd-leads');
const bdLabels = document.getElementById('bd-labels');
const NS = 'http://www.w3.org/2000/svg';
const bdLineEls = [];
const bdDotEls = [];
const bdLabelEls = [];
const BD_LX = 610;
const BD_LY = [415, 550, 685, 820, 955, 1090]; // 610+18+266 = 894 <= 907px safe right, safely above caption (1326px)!

cfg.breakdownLabels.forEach(([name, note], i) => {
  const ln = document.createElementNS(NS, 'polyline');
  ln.setAttribute('fill', 'none');
  ln.setAttribute('stroke', '#d7e2ee');
  ln.setAttribute('stroke-width', '2.2');
  ln.setAttribute('opacity', '0');
  const dt = document.createElementNS(NS, 'circle');
  dt.setAttribute('r', '5.5');
  dt.setAttribute('fill', '#FFD147');
  dt.setAttribute('opacity', '0');
  bdLeads.appendChild(ln);
  bdLeads.appendChild(dt);
  bdLineEls.push(ln);
  bdDotEls.push(dt);

  const el = document.createElement('div');
  el.className = 'bd-lb';
  el.innerHTML = `<div class="n">${String(i + 1).padStart(2, '0')}</div><div class="t">${name}</div><div class="s">${note}</div>`;
  el.style.transform = `translate(${BD_LX + 18}px, ${BD_LY[i] - 32}px)`;
  bdLabels.appendChild(el);
  bdLabelEls.push(el);
});

const _proj = new THREE.Vector3();
function projectAnchor(partObj, localPt) {
  _proj.set(localPt[0], localPt[1], localPt[2]);
  partObj.localToWorld(_proj);
  _proj.project(camera);
  return [((_proj.x + 1) / 2) * W, ((1 - _proj.y) / 2) * H];
}

// =========================================================================
// Setup Shot 8B /graph SVG Catmull-Rom Curve (strictly inside safe box!)
// =========================================================================
const G_X0 = 92;
const G_X1 = 872;
const G_Y0 = 1060;
const G_Y1 = 680;
const gVals = cfg.graph.values;
const gMax = Math.max(...gVals);
const gpx = (i) => G_X0 + (i * (G_X1 - G_X0)) / (gVals.length - 1);
const gpy = (v) => G_Y0 - (v / gMax) * (G_Y0 - G_Y1);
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

const gArea = document.getElementById('graph-area');
gArea.setAttribute('d', `${gPathD} L${G_X1},${G_Y0} L${G_X0},${G_Y0} Z`);

const gXLabels = document.getElementById('graph-xlabels');
cfg.graph.xLabels.forEach((lbl, i) => {
  const tx = document.createElementNS(NS, 'text');
  tx.setAttribute('class', 'g-mo');
  tx.setAttribute('x', gpx(i));
  tx.setAttribute('y', G_Y0 + 38);
  tx.setAttribute('text-anchor', i === cfg.graph.xLabels.length - 1 ? 'end' : 'middle');
  tx.textContent = lbl;
  gXLabels.appendChild(tx);
});

const refSoundY = gpy(343);
document.getElementById('ref-sound-line').setAttribute('y1', refSoundY.toFixed(1));
document.getElementById('ref-sound-line').setAttribute('y2', refSoundY.toFixed(1));
document.getElementById('ref-sound-lbl').setAttribute('y', (refSoundY - 12).toFixed(1));

// DOM refs
const whipEl = document.getElementById('whip-overlay');
const flashEl = document.getElementById('impact-flash');
const bdLayer = document.getElementById('breakdown-layer');
const sliceLayer = document.getElementById('slice-layer');
const sbTop = document.getElementById('slice-badge-top');
const sbMid = document.getElementById('slice-badge-mid');
const sCal = document.getElementById('slice-caliper');
const sCorner = document.getElementById('slice-corner-alert');
const graphLayer = document.getElementById('graph-layer');
const gNum = document.getElementById('graph-num');
const gTip = document.getElementById('graph-tip');
const gHalo = document.getElementById('graph-halo');
const gDrop = document.getElementById('graph-drop');
const gg0 = document.getElementById('gg-0');
const gg1 = document.getElementById('gg-1');
const gg2 = document.getElementById('gg-2');
const refSoundLine = document.getElementById('ref-sound-line');
const refSoundLbl = document.getElementById('ref-sound-lbl');
const gdBar = document.getElementById('gd-bar-fill');
const ctaLayer = document.getElementById('cta-layer');
const ctaLeft = document.getElementById('cta-left');
const ctaRight = document.getElementById('cta-right');
const loopCtaCard = document.getElementById('loop-cta-card');
const kneeChip = document.getElementById('knee-chip');
const captionEl = document.getElementById('caption');
const microNoteEl = document.getElementById('micro-note');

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
    captionEl.innerHTML = '';
    return '';
  }
  const age = t - active.start;
  // Crisp spring pop: 0.86 -> 1.05 -> 1.0 in ~0.12 s
  let scale = 1.0;
  if (age < 0.07) scale = 0.86 + (age / 0.07) * 0.19;
  else if (age < 0.13) scale = 1.05 - ((age - 0.07) / 0.06) * 0.05;

  captionEl.innerHTML = active.tokens
    .map((tk) => `<span class="tok c-${tk.color || 'white'}">${tk.text}</span>`)
    .join('');
  // Smooth final fade-out so Frame N-1 -> Frame 0 has ZERO overlay flicker!
  const endFade = active.end >= cfg.video.duration - 0.25 ? 1.0 - smooth(active.end - 0.14, active.end, t) : 1.0;
  captionEl.style.opacity = endFade.toFixed(3);
  const charLen = active.tokens.map((x) => x.text).join(' ').length;
  const fSize = charLen > 20 ? 38 : charLen > 18 ? 42 : charLen > 16 ? 47 : charLen > 13 ? 53 : 60;
  captionEl.style.fontSize = `${fSize}px`;
  captionEl.style.transform = `scale(${scale.toFixed(4)})`;
  return active.tokens.map((x) => x.text).join(' ');
}

function updateGraph(lt) {
  const gx0 = smooth(0.05, 0.45, lt);
  const gx1 = smooth(0.10, 0.50, lt);
  const gx2 = smooth(0.16, 0.56, lt);
  gg0.setAttribute('x2', (G_X0 + (G_X1 - G_X0) * gx0).toFixed(1));
  gg1.setAttribute('x2', (G_X0 + (G_X1 - G_X0) * gx1).toFixed(1));
  gg2.setAttribute('x2', (G_X0 + (G_X1 - G_X0) * gx2).toFixed(1));

  const refA = smooth(0.45, 0.85, lt);
  refSoundLine.setAttribute('opacity', refA.toFixed(2));
  refSoundLbl.setAttribute('opacity', refA.toFixed(2));

  // Curve draws smoothly from 0.20s to 2.46s (lands at global 23.08s right on "detik"!)
  const p = smooth(0.20, 2.46, lt);
  const q = p * gLen;
  gLine.setAttribute('stroke-dashoffset', (gLen - q).toFixed(1));
  const pt = gLine.getPointAtLength(Math.max(0.05, q));
  gTip.setAttribute('cx', pt.x.toFixed(1));
  gTip.setAttribute('cy', pt.y.toFixed(1));
  gTip.setAttribute('opacity', p > 0 ? '1' : '0');
  gArea.setAttribute('opacity', clamp(p * 1.15).toFixed(2));

  const rawVal = p >= 1 ? 1500 : Math.round(((G_Y0 - pt.y) / (G_Y0 - G_Y1)) * gMax);
  gNum.textContent = rawVal.toLocaleString('id-ID');

  // Landing ring & dotted vertical drop
  const land = clamp((lt - 2.46) / 0.55);
  if (land > 0) {
    const end = gPts[gPts.length - 1];
    gHalo.setAttribute('cx', end[0]);
    gHalo.setAttribute('cy', end[1]);
    gHalo.setAttribute('r', (14 + land * 54).toFixed(1));
    gHalo.setAttribute('opacity', ((1 - land) * 0.55).toFixed(2));
    gDrop.setAttribute('x1', end[0]);
    gDrop.setAttribute('x2', end[0]);
    gDrop.setAttribute('y1', end[1] + 18);
    gDrop.setAttribute('y2', (end[1] + 18 + (G_Y0 - end[1] - 18) * Math.min(1, land * 2.1)).toFixed(1));
    gDrop.setAttribute('opacity', '0.85');
  } else {
    gHalo.setAttribute('opacity', '0');
    gDrop.setAttribute('opacity', '0');
  }

  gdBar.style.width = `${(p * 100).toFixed(1)}%`;
}

window.renderAt = function renderAt(t) {
  const tt = clamp(t, 0, cfg.video.duration);
  const ui = evaluateScene(tt, state);
  renderer.render(scene, camera);

  // Overlays
  whipEl.style.opacity = (getWhipAmount(tt) * 0.88).toFixed(3);
  flashEl.style.opacity = getImpactFlash(tt).toFixed(3);

  bdLayer.style.opacity = ui.breakdownAlpha.toFixed(3);
  if (ui.breakdownAlpha > 0.01) {
    BD_ANCHORS.forEach(([pi, anchor], i) => {
      const a = smooth(i * 0.11, i * 0.11 + 0.28, ui.breakdownLeadT);
      const [ax, ay] = projectAnchor(phoneHero.parts[pi], anchor);
      const ey = BD_LY[i];
      const mx = Math.max(ax + 24, BD_LX - 56);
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
      bdLineEls[i].setAttribute('opacity', a > 0 ? '0.9' : '0');
      bdDotEls[i].setAttribute('cx', ax.toFixed(1));
      bdDotEls[i].setAttribute('cy', ay.toFixed(1));
      bdDotEls[i].setAttribute('opacity', a > 0 ? '1' : '0');
      const la = smooth(i * 0.11 + 0.12, i * 0.11 + 0.40, ui.breakdownLeadT);
      bdLabelEls[i].style.opacity = la.toFixed(3);
      bdLabelEls[i].style.transform = `translate(${(BD_LX + 18 + 14 * (1 - la)).toFixed(1)}px, ${(ey - 32).toFixed(1)}px)`;
    });
  }

  sliceLayer.style.opacity = ui.sliceAlpha.toFixed(3);
  sbTop.style.opacity = ui.sliceBadgeTop.toFixed(3);
  sbMid.style.opacity = ui.sliceBadgeMid.toFixed(3);
  sCal.style.opacity = ui.sliceCaliper.toFixed(3);
  sCorner.style.opacity = ui.sliceCornerAlert.toFixed(3);

  graphLayer.style.opacity = ui.graphAlpha.toFixed(3);
  if (ui.graphAlpha > 0.01) updateGraph(ui.graphLocalT);

  ctaLayer.style.opacity = ui.ctaAlpha.toFixed(3);
  ctaLeft.classList.toggle('active-red', ui.ctaActiveSide === 1);
  ctaRight.classList.toggle('active-gold', ui.ctaActiveSide === 2);

  loopCtaCard.style.opacity = ui.loopCtaCardAlpha.toFixed(3);
  const lccScale = 0.94 + 0.06 * ui.loopCtaCardAlpha;
  loopCtaCard.style.transform = `scale(${lccScale.toFixed(4)})`;

  kneeChip.style.opacity = ui.kneeChip.toFixed(3);
  microNoteEl.style.opacity = ui.microNote.toFixed(3);

  const capText = updateCaption(tt);
  return { t: Number(tt.toFixed(3)), shot: ui.shotId, caption: capText };
};

window.__CONFIG__ = cfg;
window.__WORDS_REF__ = wordsRef;
window.renderAt(0.0);
window.__SCENE_READY__ = true;
