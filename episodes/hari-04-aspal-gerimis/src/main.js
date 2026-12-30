// Main WebGL + DOM overlay renderer for Hari 04 (Aspal Paling Licin di 10 Menit Pertama Gerimis).
// Strictly deterministic window.renderAt(t) driven by config/config.json & RMS-aligned config/words_ref.json.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  createAsphaltCutawayRig,
  createMotorcycleRig,
  createRainSystem,
  createRiderRig,
  createShelterRig,
  createSpraySystem,
  createStreetWorld,
} from './models.js';
import { clamp, evaluateScene, getImpactFlash, getWhipAmount, lerp, smooth } from './shots.js';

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
renderer.toneMappingExposure = 1.18;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#28384e');
const fog = new THREE.Fog('#2d3f57', 14, 54);
scene.fog = fog;

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.92;

const hemi = new THREE.HemisphereLight(0xb8d2ee, 0x4a4339, 1.25);
scene.add(hemi);

const key = new THREE.DirectionalLight(0xffdfa8, 2.35);
key.position.set(8, 13, 9);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.near = 2;
key.shadow.camera.far = 45;
key.shadow.camera.left = -10;
key.shadow.camera.right = 10;
key.shadow.camera.top = 12;
key.shadow.camera.bottom = -10;
key.shadow.bias = -0.0004;
scene.add(key);

const rim = new THREE.DirectionalLight(0x6bd5ff, 1.35);
rim.position.set(-7, 6, -8);
scene.add(rim);

const camera = new THREE.PerspectiveCamera(36, W / H, 0.1, 140);

// Mount all 3D rigs once
const world = createStreetWorld();
scene.add(world.group);

const bikeMain = createMotorcycleRig({ compact: false, paintColor: 0x2a5c96, accentColor: 0x38e8ff });
const riderMain = createRiderRig();
bikeMain.leanPivot.add(riderMain.riderRoot);
scene.add(bikeMain.root);

const bikePark = createMotorcycleRig({ compact: false, paintColor: 0x9e3036, accentColor: 0xffd147 });
bikePark.root.visible = false;
scene.add(bikePark.root);

const shelter = createShelterRig();
shelter.visible = false;
scene.add(shelter);

const rainSys = createRainSystem(260);
scene.add(rainSys.mesh);

const spraySys = createSpraySystem(170);
scene.add(spraySys.mesh);

const cutaway = createAsphaltCutawayRig();
cutaway.group.visible = false;
scene.add(cutaway.group);

const state = { scene, camera, hemi, key, rim, fog, world, bikeMain, riderMain, bikePark, shelter, rainSys, spraySys, cutaway };

// DOM overlay handles
const whipEl = document.getElementById('whip-overlay');
const flashEl = document.getElementById('impact-flash');
const rainLensEl = document.getElementById('rain-lens-overlay');
const hudChip = document.getElementById('hud-chip');
const hudChipText = document.getElementById('hud-chip-text');
const poreLayer = document.getElementById('pore-layer');
const poreTop = document.getElementById('pore-badge-top');
const poreBot = document.getElementById('pore-badge-bot');
const poreDry = document.getElementById('pore-badge-dry');
const poreSlip = document.getElementById('pore-badge-slip');
const poreWash = document.getElementById('pore-wash-chip');
const buoyArrows = document.getElementById('buoy-arrows');
const washArrows = document.getElementById('wash-arrows');
const slipBadge = document.getElementById('slip-badge');
const ctaLayer = document.getElementById('cta-layer');
const ctaLeft = document.getElementById('cta-left');
const ctaRight = document.getElementById('cta-right');
const microNote = document.getElementById('micro-note');
const captionEl = document.getElementById('caption');

// Setup Editorial /graph Friction Curve SVG (strictly inside x=[92..864], y=[650..1070])
const graphLayer = document.getElementById('graph-layer');
const gNum = document.getElementById('graph-num');
const gState = document.getElementById('graph-state');
const gg0 = document.getElementById('gg-0');
const gg1 = document.getElementById('gg-1');
const gg2 = document.getElementById('gg-2');
const gg3 = document.getElementById('gg-3');
const gIceBand = document.getElementById('g-ice-band');
const gIceLine = document.getElementById('g-ice-line');
const gIceLbl = document.getElementById('g-ice-lbl');
const gLine = document.getElementById('graph-line');
const gArea = document.getElementById('graph-area');
const gTip = document.getElementById('graph-tip');
const gLowHalo = document.getElementById('graph-low-halo');
const gLowDot = document.getElementById('graph-low-dot');
const gMinTag = document.getElementById('g-min-tag');
const gRecTag = document.getElementById('g-rec-tag');
const gbDry = document.getElementById('gb-dry');
const gbDriz = document.getElementById('gb-driz');
const gbHeavy = document.getElementById('gb-heavy');

const G_X0 = 98;
const G_X1 = 858;
const G_Y0 = 1070; // mu = 0.00
const G_Y1 = 650;  // mu = 0.95 (so 0.80 sits nicely high!)
const MU_MAX = 0.95;

const rawPts = cfg.graph.points;
const gPts = rawPts.map((pt) => [
  G_X0 + pt.x * (G_X1 - G_X0),
  G_Y0 - (pt.mu / MU_MAX) * (G_Y0 - G_Y1),
]);

// Smooth Catmull-Rom to cubic bezier SVG path
function buildSmoothPath(points) {
  let d = `M ${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

const dCurve = buildSmoothPath(gPts);
gLine.setAttribute('d', dCurve);
gArea.setAttribute('d', `${dCurve} L ${gPts[gPts.length - 1][0].toFixed(1)} ${G_Y0} L ${gPts[0][0].toFixed(1)} ${G_Y0} Z`);
const gLen = gLine.getTotalLength();
gLine.setAttribute('stroke-dasharray', `${gLen.toFixed(1)} ${gLen.toFixed(1)}`);
gLine.setAttribute('stroke-dashoffset', gLen.toFixed(1));

// Populate X labels & subtle Y tick labels
const SVG_NS = 'http://www.w3.org/2000/svg';
const gXLabels = document.getElementById('graph-xlabels');
[
  { x: 0.00, txt: 'Kering' },
  { x: 0.28, txt: '3 mnt' },
  { x: 0.44, txt: '10 mnt' },
  { x: 0.72, txt: '15 mnt' },
  { x: 1.00, txt: '20+ mnt' },
].forEach((lb) => {
  const el = document.createElementNS(SVG_NS, 'text');
  el.setAttribute('class', 'g-mo');
  el.setAttribute('x', (G_X0 + lb.x * (G_X1 - G_X0)).toFixed(1));
  el.setAttribute('y', '1102');
  el.setAttribute('text-anchor', lb.x === 0 ? 'start' : lb.x === 1 ? 'end' : 'middle');
  el.textContent = lb.txt;
  gXLabels.appendChild(el);
});

const gYLabels = document.getElementById('graph-ylabels');
[
  { mu: 0.80, y: G_Y0 - (0.80 / MU_MAX) * (G_Y0 - G_Y1) },
  { mu: 0.50, y: G_Y0 - (0.50 / MU_MAX) * (G_Y0 - G_Y1) },
  { mu: 0.20, y: G_Y0 - (0.20 / MU_MAX) * (G_Y0 - G_Y1) },
].forEach((yt) => {
  const el = document.createElementNS(SVG_NS, 'text');
  el.setAttribute('class', 'g-yl');
  el.setAttribute('x', '94');
  el.setAttribute('y', (yt.y - 8).toFixed(1));
  el.textContent = yt.mu.toFixed(1).replace('.', ',');
  gYLabels.appendChild(el);
});

// Position ice zone band exact to 0.15 - 0.25 mu
const yIceTop = G_Y0 - (0.25 / MU_MAX) * (G_Y0 - G_Y1);
const yIceBot = G_Y0 - (0.12 / MU_MAX) * (G_Y0 - G_Y1);
gIceBand.setAttribute('y', yIceTop.toFixed(1));
gIceBand.setAttribute('height', (yIceBot - yIceTop).toFixed(1));
gIceLine.setAttribute('y1', yIceTop.toFixed(1));
gIceLine.setAttribute('y2', yIceTop.toFixed(1));
gIceLbl.setAttribute('x', '858');
gIceLbl.setAttribute('y', (yIceTop + 26).toFixed(1));

// Position 10 mnt low dot & recovery tag cleanly away from axis & curve!
const lowPt = gPts[3];
gLowDot.setAttribute('cx', lowPt[0].toFixed(1));
gLowDot.setAttribute('cy', lowPt[1].toFixed(1));
gMinTag.setAttribute('x', lowPt[0].toFixed(1));
gMinTag.setAttribute('y', (lowPt[1] + 54).toFixed(1));
const recPt = gPts[gPts.length - 1];
gRecTag.setAttribute('x', (recPt[0] - 6).toFixed(1));
gRecTag.setAttribute('y', (recPt[1] - 24).toFixed(1));

function updateGraph(lt) {
  const gDraw = smooth(0.02, 0.36, lt);
  [gg0, gg1, gg2, gg3].forEach((ln) => ln.setAttribute('x2', (92 + (864 - 92) * gDraw).toFixed(1)));

  const iceA = smooth(0.28, 0.62, lt);
  gIceBand.setAttribute('opacity', iceA.toFixed(2));
  gIceLine.setAttribute('opacity', iceA.toFixed(2));
  gIceLbl.setAttribute('opacity', iceA.toFixed(2));

  // Curve timing synced right to VO:
  //   0.00-0.55s -> dry 0.80
  //   0.55-1.67s -> PLUNGES violently to 0.20 right on "anjlok drastis!" (25.40 - 26.34s!)
  //   1.67-2.72s -> climbs cleanly back to 0.50 ("dalam sekejap!" -> 20+ mnt terbilas!)
  let p = 0;
  if (lt < 0.50) p = smooth(0.08, 0.50, lt) * 0.14;
  else if (lt < 1.72) p = lerp(0.14, 0.48, smooth(0.50, 1.72, lt));
  else p = lerp(0.48, 1.00, smooth(1.72, 2.68, lt));

  const q = p * gLen;
  gLine.setAttribute('stroke-dashoffset', (gLen - q).toFixed(1));
  const pt = gLine.getPointAtLength(Math.max(0.05, q));
  gTip.setAttribute('cx', pt.x.toFixed(1));
  gTip.setAttribute('cy', pt.y.toFixed(1));
  gTip.setAttribute('opacity', p > 0 ? '1' : '0');
  gArea.setAttribute('opacity', clamp(p * 1.2).toFixed(2));

  // Calculate live µ readout directly from curve Y!
  const muVal = clamp(((G_Y0 - pt.y) / (G_Y0 - G_Y1)) * MU_MAX, 0.20, 0.80);
  gNum.textContent = muVal.toFixed(2).replace('.', ',');
  if (p < 0.24) {
    gNum.style.color = '#FFD147';
    gTip.setAttribute('stroke', '#FFD147');
    gState.textContent = 'KERING';
    gState.style.background = '#FFD147';
    gState.style.color = '#1c1404';
  } else if (p < 0.72) {
    gNum.style.color = '#FF4B4B';
    gTip.setAttribute('stroke', '#FF4B4B');
    gState.textContent = 'LICIN EKSTREM';
    gState.style.background = '#FF4B4B';
    gState.style.color = '#FFFFFF';
  } else {
    gNum.style.color = '#38E8FF';
    gTip.setAttribute('stroke', '#38E8FF');
    gState.textContent = 'TERBILAS';
    gState.style.background = '#38E8FF';
    gState.style.color = '#071923';
  }

  // Danger halo pulse at 0.20 minimum
  const hitLow = smooth(1.62, 1.85, lt);
  gLowDot.setAttribute('opacity', hitLow.toFixed(2));
  gMinTag.setAttribute('opacity', hitLow.toFixed(2));
  const haloP = clamp((lt - 1.65) / 0.65);
  if (haloP > 0 && haloP < 1) {
    gLowHalo.setAttribute('cx', lowPt[0].toFixed(1));
    gLowHalo.setAttribute('cy', lowPt[1].toFixed(1));
    gLowHalo.setAttribute('r', (14 + haloP * 54).toFixed(1));
    gLowHalo.setAttribute('opacity', ((1 - haloP) * 0.62).toFixed(2));
  } else {
    gLowHalo.setAttribute('opacity', '0');
  }

  gRecTag.setAttribute('opacity', smooth(2.38, 2.70, lt).toFixed(2));

  // Comparison bar fills
  gbDry.style.width = `${(smooth(0.15, 0.70, lt) * 80).toFixed(1)}%`;
  gbDriz.style.width = `${(smooth(1.00, 1.72, lt) * 20).toFixed(1)}%`;
  gbHeavy.style.width = `${(smooth(1.85, 2.65, lt) * 50).toFixed(1)}%`;
}

// Kinetic Caption Renderer (spring pop 0.86 -> 1.05 -> 1.0 in 0.11s, 1-3 words, exact sync!)
let lastCapKey = '';
function updateCaption(t) {
  const active = wordsRef.captions.find((c) => t >= c.start && t < c.end);
  if (!active) {
    captionEl.style.opacity = '0';
    captionEl.innerHTML = '';
    lastCapKey = '';
    return '';
  }
  const keyStr = `${active.start}-${active.end}`;
  if (keyStr !== lastCapKey) {
    captionEl.innerHTML = active.tokens
      .map((tok) => `<span class="tok ${tok.color !== 'white' ? `c-${tok.color}` : ''}">${tok.text}</span>`)
      .join('');
    lastCapKey = keyStr;
  }
  const age = t - active.start;
  let scale = 1.0;
  if (age < 0.065) {
    scale = 0.86 + (age / 0.065) * 0.19; // 0.86 -> 1.05
  } else if (age < 0.12) {
    scale = 1.05 - ((age - 0.065) / 0.055) * 0.05; // 1.05 -> 1.00
  }
  const charLen = active.tokens.map((x) => x.text).join(' ').length;
  const fSize = charLen > 17 ? 46 : charLen > 14 ? 52 : charLen > 11 ? 56 : 62;
  captionEl.style.fontSize = `${fSize}px`;
  captionEl.style.transform = `scale(${scale.toFixed(4)})`;
  captionEl.style.opacity = '1';
  return active.tokens.map((x) => x.text).join(' ');
}

window.renderAt = function renderAt(t) {
  const tt = clamp(t, 0, cfg.video.duration);
  const ui = evaluateScene(tt, state);

  // Reset spray mesh Z translation outside Shot 7
  if (ui.shotId !== 's07_cta_debate') spraySys.mesh.position.z = 0;

  renderer.render(scene, camera);

  whipEl.style.opacity = (getWhipAmount(tt) * 0.82).toFixed(3);
  flashEl.style.opacity = getImpactFlash(tt).toFixed(3);
  rainLensEl.style.opacity = ui.rainLens.toFixed(3);

  hudChip.style.opacity = ui.hudAlpha.toFixed(3);
  if (ui.hudAlpha > 0.01) {
    hudChipText.textContent = ui.hudText;
    hudChip.className = `status-chip ${ui.hudTone}`;
  }

  poreLayer.style.opacity = ui.poreAlpha.toFixed(3);
  poreDry.style.opacity = ui.poreDry.toFixed(3);
  poreWash.style.opacity = ui.poreWash.toFixed(3);
  poreTop.style.opacity = ui.poreBuoy.toFixed(3);
  poreBot.style.opacity = ui.poreBuoy.toFixed(3);
  poreSlip.style.opacity = ui.poreSlip.toFixed(3);
  buoyArrows.setAttribute('opacity', ui.buoyArrows.toFixed(2));
  washArrows.setAttribute('opacity', ui.washArrows.toFixed(2));

  slipBadge.style.opacity = ui.slipBadge.toFixed(3);

  graphLayer.style.opacity = ui.graphAlpha.toFixed(3);
  if (ui.graphAlpha > 0.01) updateGraph(ui.graphLocalT);

  ctaLayer.style.opacity = ui.ctaAlpha.toFixed(3);
  ctaLeft.classList.toggle('active-cyan', ui.ctaActive === 1);
  ctaRight.classList.toggle('active-gold', ui.ctaActive === 2);

  microNote.style.opacity = ui.microNote.toFixed(3);

  const capText = updateCaption(tt);
  return { t: Number(tt.toFixed(3)), shot: ui.shotId, caption: capText };
};

window.__CONFIG__ = cfg;
window.__WORDS_REF__ = wordsRef;
window.renderAt(0.0);
window.__SCENE_READY__ = true;
