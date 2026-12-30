// Main WebGL + DOM overlay renderer for Hari 5 (config-driven, deterministic window.renderAt(t)).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  createAmbientMotes,
  createBatteryCellStack,
  createDualCtaPhones,
  createHeroPhone,
  createStudioStage,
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
renderer.toneMappingExposure = 1.18;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const bgColor = new THREE.Color('#1f3047');
scene.background = bgColor;
const fog = new THREE.Fog('#1f3047', 20, 56);
scene.fog = fog;

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.92;

const hemi = new THREE.HemisphereLight(0xdff2ff, 0x263950, 1.2);
scene.add(hemi);
const key = new THREE.DirectionalLight(0xfff5e4, 2.4);
key.position.set(8, 14, 12);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.near = 2;
key.shadow.camera.far = 45;
key.shadow.camera.left = -12;
key.shadow.camera.right = 12;
key.shadow.camera.top = 12;
key.shadow.camera.bottom = -12;
key.shadow.bias = -0.0005;
scene.add(key);
const rim = new THREE.DirectionalLight(0x6fe8ff, 1.4);
rim.position.set(-9, 6, -8);
scene.add(rim);

const camera = new THREE.PerspectiveCamera(38, W / H, 0.2, 120);

const stage = createStudioStage();
scene.add(stage);
const heroPhone = createHeroPhone();
scene.add(heroPhone.root);
const cellStack = createBatteryCellStack();
scene.add(cellStack.root);
const ctaPhones = createDualCtaPhones();
scene.add(ctaPhones.group);
const motes = createAmbientMotes(40);
scene.add(motes.group);

const state = {
  camera,
  stage,
  heroPhone,
  cellStack,
  ctaPhones,
  motes,
  lights: { hemi, key, rim },
  bgColor,
  fog,
};

// =========================================================================
// Shot 2: Ported /graph CC-CV Twin Curve (Catmull-Rom smooth bezier, strict safe R<=84%!)
// =========================================================================
const G_X0 = 88;
const G_X1 = 872;
const G_Y0 = 1064;
const G_Y1 = 684;

function buildCatmullRom(pts) {
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const k = 0.5 / 3;
    const c1 = [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k];
    const c2 = [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

// X represents 0% -> 100% SoC; Y represents normalized Current (0.86=65W) & Voltage (0..4.35V)
const socStops = [0, 0.15, 0.35, 0.55, 0.72, 0.80, 0.85, 0.90, 0.95, 1.0];
const currVals = [0.85, 0.86, 0.86, 0.85, 0.83, 0.81, 0.52, 0.31, 0.16, 0.07]; // CC plateau -> CV plunge!
const voltVals = [0.30, 0.42, 0.54, 0.65, 0.75, 0.81, 0.82, 0.82, 0.82, 0.82]; // Climbs -> LOCKED 4.35V!

const gxAt = (s) => G_X0 + s * (G_X1 - G_X0);
const gyAt = (v) => G_Y0 - v * (G_Y0 - G_Y1);

const currPts = socStops.map((s, i) => [gxAt(s), gyAt(currVals[i])]);
const voltPts = socStops.map((s, i) => [gxAt(s), gyAt(voltVals[i])]);

const gLine = document.getElementById('graph-line');
const gVLine = document.getElementById('graph-volt-line');
const gArea = document.getElementById('graph-area');
const currD = buildCatmullRom(currPts);
const voltD = buildCatmullRom(voltPts);
gLine.setAttribute('d', currD);
gVLine.setAttribute('d', voltD);
gArea.setAttribute('d', `${currD} L${G_X1},${G_Y0} L${G_X0},${G_Y0} Z`);
const gLen = gLine.getTotalLength();
const gvLen = gVLine.getTotalLength();
gLine.setAttribute('stroke-dasharray', gLen);
gLine.setAttribute('stroke-dashoffset', gLen);
gVLine.setAttribute('stroke-dasharray', `${gvLen}`);
gVLine.setAttribute('stroke-dashoffset', gvLen);

const gg0 = document.getElementById('gg-0');
const gg1 = document.getElementById('gg-1');
const gg2 = document.getElementById('gg-2');
const gSplitLine = document.getElementById('g-split-line');
const gSplitBg = document.getElementById('g-split-bg');
const gSplitLbl = document.getElementById('g-split-lbl');
const gVoltLbl = document.getElementById('g-volt-lbl');
const gCurrLbl = document.getElementById('g-curr-lbl');
const gNum = document.getElementById('graph-num');
const gUnit = document.getElementById('graph-unit');
const gWattPill = document.getElementById('graph-watt-pill');
const gDrop = document.getElementById('graph-drop');
const gTip = document.getElementById('graph-tip');
const gVTip = document.getElementById('graph-vtip');
const gHalo = document.getElementById('graph-halo');

function updateGraph(lt) {
  // Draw hairline gridlines left-to-right (/graph template choreography)
  const gx = smooth(0.0, 0.36, lt);
  gg0.setAttribute('x2', (G_X0 + (G_X1 - G_X0) * gx).toFixed(1));
  gg1.setAttribute('x2', (G_X0 + (G_X1 - G_X0) * gx).toFixed(1));
  gg2.setAttribute('x2', (G_X0 + (G_X1 - G_X0) * gx).toFixed(1));

  // Progress rockets quickly 0->80% ("sampai 80% ngebut banget", lt 0.16..1.85s),
  // then visibly drags painfully 80->100% ("tapi sisanya lama minta ampun", lt 1.85..4.15s)!
  let soc = 0;
  if (lt < 1.85) soc = 0.80 * smooth(0.16, 1.85, lt);
  else soc = 0.80 + 0.20 * smooth(1.85, 4.15, lt);

  // Use fraction of X coordinate to pull curve length cleanly
  const p = clamp(soc);
  const targetX = gxAt(soc);
  const samplePt = (pathEl, len, xGoal) => {
    let lo = 0, hi = len;
    for (let k = 0; k < 14; k++) {
      const mid = (lo + hi) * 0.5;
      if (pathEl.getPointAtLength(mid).x < xGoal) lo = mid;
      else hi = mid;
    }
    return { l: (lo + hi) * 0.5, pt: pathEl.getPointAtLength((lo + hi) * 0.5) };
  };
  const cRes = samplePt(gLine, gLen, targetX);
  const vRes = samplePt(gVLine, gvLen, targetX);

  gLine.setAttribute('stroke-dashoffset', (gLen - cRes.l).toFixed(1));
  gVLine.setAttribute('stroke-dashoffset', (gvLen - vRes.l).toFixed(1));
  gArea.setAttribute('opacity', clamp(p * 1.1).toFixed(2));

  gTip.setAttribute('cx', cRes.pt.x.toFixed(1));
  gTip.setAttribute('cy', cRes.pt.y.toFixed(1));
  gTip.setAttribute('opacity', lt > 0.16 ? '1' : '0');
  gTip.setAttribute('stroke', soc >= 0.80 ? '#FF4B4B' : '#38E8FF');

  gVTip.setAttribute('cx', vRes.pt.x.toFixed(1));
  gVTip.setAttribute('cy', vRes.pt.y.toFixed(1));
  gVTip.setAttribute('opacity', lt > 0.16 ? '1' : '0');

  gDrop.setAttribute('x1', cRes.pt.x.toFixed(1));
  gDrop.setAttribute('x2', cRes.pt.x.toFixed(1));
  gDrop.setAttribute('y1', cRes.pt.y.toFixed(1));
  gDrop.setAttribute('y2', G_Y0);
  gDrop.setAttribute('stroke', soc >= 0.80 ? '#FF4B4B' : '#38E8FF');
  gDrop.setAttribute('opacity', lt > 0.25 ? '0.65' : '0');

  // Vertical 80% CC -> CV threshold pops sharply right as tip crosses 80%!
  const splitA = smooth(1.42, 1.86, lt);
  gSplitLine.setAttribute('opacity', splitA.toFixed(2));
  gSplitBg.setAttribute('opacity', splitA.toFixed(2));
  gSplitLbl.setAttribute('opacity', splitA.toFixed(2));
  gCurrLbl.setAttribute('opacity', smooth(0.28, 0.62, lt).toFixed(2));
  gVoltLbl.setAttribute('opacity', smooth(0.75, 1.15, lt).toFixed(2));

  // Big tabular number counter follows tip!
  const pctShow = Math.round(soc * 100);
  gNum.textContent = String(pctShow);
  gUnit.style.color = soc >= 0.80 ? '#FF6262' : '#38E8FF';

  // Approximate Watt readout synced to curve height
  const normCurr = (G_Y0 - cRes.pt.y) / (G_Y0 - G_Y1);
  const wVal = Math.max(5, Math.round(normCurr * 75.5));
  gWattPill.textContent = soc >= 0.80 ? `${wVal} W · CV REM` : `${wVal} W · CC GAS`;
  gWattPill.classList.toggle('slow', soc >= 0.80);

  // Subtle pulse halo right when crossing 80% wall!
  const hitAge = clamp((lt - 1.85) / 0.60);
  if (lt >= 1.85 && hitAge < 1) {
    gHalo.setAttribute('cx', cRes.pt.x.toFixed(1));
    gHalo.setAttribute('cy', cRes.pt.y.toFixed(1));
    gHalo.setAttribute('r', (14 + hitAge * 52).toFixed(1));
    gHalo.setAttribute('opacity', ((1 - hitAge) * 0.65).toFixed(2));
  } else {
    gHalo.setAttribute('opacity', '0');
  }
}

// =========================================================================
// Shot 3: /breakdown 4-Layer Leader Lines & Right-Column Labels (R<=84%!)
// =========================================================================
const BD_COLORS = ['#34F5A4', '#69B8FF', '#38E8FF', '#FFD147'];
const BD_LX = 568; // 568 + 18 + 300 = 886 <= 907px safe right!
const BD_LY = [495, 685, 875, 1065];
const bdLeads = document.getElementById('bd-leads');
const bdLabels = document.getElementById('bd-labels');
const NS = 'http://www.w3.org/2000/svg';
const bdLineEls = [];
const bdDotEls = [];
const bdLabelEls = [];

cfg.breakdownLabels.forEach(([name, note], i) => {
  const col = BD_COLORS[i];
  const ln = document.createElementNS(NS, 'polyline');
  ln.setAttribute('fill', 'none');
  ln.setAttribute('stroke', '#d7e6f5');
  ln.setAttribute('stroke-width', '2.4');
  ln.setAttribute('opacity', '0');
  const dt = document.createElementNS(NS, 'circle');
  dt.setAttribute('r', '6');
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

// DOM refs
const whipEl = document.getElementById('whip-overlay');
const flashEl = document.getElementById('impact-flash');
const hookChip = document.getElementById('hook-chip');
const hcText = document.getElementById('hc-text');
const graphLayer = document.getElementById('graph-layer');
const bdLayer = document.getElementById('breakdown-layer');
const ionHud = document.getElementById('ion-hud');
const ihMode = document.getElementById('ih-mode');
const ihModeTxt = document.getElementById('ih-mode-txt');
const ihBarFill = document.getElementById('ih-bar-fill');
const ihMval = document.getElementById('ih-mval');
const dendriteLayer = document.getElementById('dendrite-layer');
const calSep = document.getElementById('cal-sep');
const calGap = document.getElementById('cal-gap');
const ctaLayer = document.getElementById('cta-layer');
const ctaCyan = document.querySelector('.cta-mini.cyan');
const ctaGold = document.querySelector('.cta-mini.gold');
const microNote = document.getElementById('micro-note');
const captionEl = document.getElementById('caption');
const captionScrim = document.getElementById('caption-scrim');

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
    if (captionScrim) captionScrim.style.opacity = '0';
    return '';
  }
  if (captionScrim) captionScrim.style.opacity = '1';
  const age = t - active.start;
  let scale = 1.0;
  if (age < 0.065) scale = 0.86 + (age / 0.065) * 0.19;
  else if (age < 0.12) scale = 1.05 - ((age - 0.065) / 0.055) * 0.05;

  captionEl.innerHTML = active.tokens
    .map((tk) => `<span class="tok c-${tk.color || 'white'}">${tk.text}</span>`)
    .join('');
  captionEl.style.opacity = '1';
  const charLen = active.tokens.map((x) => x.text).join(' ').length;
  const fSize = charLen > 17 ? 45 : charLen > 14 ? 51 : charLen > 11 ? 56 : 62;
  captionEl.style.fontSize = `${fSize}px`;
  captionEl.style.transform = `scale(${scale.toFixed(4)})`;
  return active.tokens.map((x) => x.text).join(' ');
}

window.renderAt = function renderAt(t) {
  const tt = clamp(t, 0, cfg.video.duration);
  const ui = evaluateScene(tt, state);
  renderer.render(scene, camera);

  whipEl.style.opacity = (getWhipAmount(tt) * 0.90).toFixed(3);
  flashEl.style.opacity = getImpactFlash(tt).toFixed(3);

  // Shot 1 Hook chip
  hookChip.style.opacity = ui.hookChip.toFixed(3);
  hookChip.classList.toggle('warn', ui.hookWarn);
  hcText.textContent = ui.hookText;

  // Shot 2 /graph CC-CV insert
  graphLayer.style.opacity = ui.graphAlpha.toFixed(3);
  if (ui.graphAlpha > 0.01) updateGraph(ui.graphLocalT);

  // Shot 3 /breakdown 4-layer callouts (top-to-bottom order eliminates crossing lines!)
  bdLayer.style.opacity = ui.bdAlpha.toFixed(3);
  if (ui.bdAlpha > 0.01) {
    const anchors = [
      [cellStack.bmsBar, [1.85, 0.0, 0.50]],
      [cellStack.cathodeGroup, [0.15, 0.85, 1.48]],
      [cellStack.sepGroup, [0.0, -0.05, 1.56]],
      [cellStack.anodeGroup, [0.45, -1.05, 1.42]],
    ];
    anchors.forEach(([obj, pt], i) => {
      const a = smooth(i * 0.16, i * 0.16 + 0.34, ui.bdLeadT);
      const [ax, ay] = projectAnchor(obj, pt);
      const ey = BD_LY[i];
      const mx = Math.max(ax + 20, BD_LX - 44);
      const s0 = Math.hypot(mx - ax, ey - ay);
      const s1 = Math.max(0, BD_LX - mx);
      let rem = a * (s0 + s1);
      const pathPts = [[ax, ay]];
      if (rem <= s0 && s0 > 0) {
        pathPts.push([ax + ((mx - ax) * rem) / s0, ay + ((ey - ay) * rem) / s0]);
      } else {
        pathPts.push([mx, ey]);
        rem -= s0;
        pathPts.push([mx + Math.min(s1, rem), ey]);
      }
      bdLineEls[i].setAttribute('points', pathPts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' '));
      bdLineEls[i].setAttribute('opacity', a > 0 ? '0.92' : '0');
      bdDotEls[i].setAttribute('cx', ax.toFixed(1));
      bdDotEls[i].setAttribute('cy', ay.toFixed(1));
      bdDotEls[i].setAttribute('opacity', a > 0 ? '1' : '0');
      const la = smooth(i * 0.16 + 0.14, i * 0.16 + 0.44, ui.bdLeadT);
      bdLabelEls[i].style.opacity = la.toFixed(3);
      bdLabelEls[i].style.transform = `translate(${(BD_LX + 18 + 14 * (1 - la)).toFixed(1)}px, ${(ey - 38).toFixed(1)}px)`;
    });
  }

  // Shot 4/5 Ion HUD
  ionHud.style.opacity = ui.ionHudAlpha.toFixed(3);
  ihMode.classList.toggle('full', ui.ionMode === 'full');
  ihMode.classList.toggle('force', ui.ionMode === 'force');
  ihModeTxt.textContent = ui.ionModeText;
  ihBarFill.style.width = `${clamp(ui.ionPct, 0, 100)}%`;
  ihMval.textContent = `${ui.ionPct}%`;

  // Shot 6 Hero Dendrite Threat & Live Projected Horizontal Thickness Caliper!
  dendriteLayer.style.opacity = ui.dendriteAlpha.toFixed(3);
  if (ui.dendriteAlpha > 0.01) {
    const [sxL, syMid] = projectAnchor(cellStack.sepGroup, [-0.055, 0.55, 1.56]);
    const [sxR] = projectAnchor(cellStack.sepGroup, [0.055, 0.55, 1.56]);
    const spanW = clamp(Math.abs(sxR - sxL), 40, 120);
    const leftX = clamp(Math.min(sxL, sxR) - 24, 500, 620);
    calSep.style.left = `${leftX.toFixed(0)}px`;
    calSep.style.top = `${clamp(syMid - 28, 560, 740).toFixed(0)}px`;
    const hBar = calSep.querySelector('.cal-tbar');
    if (hBar) {
      hBar.style.left = '24px';
      hBar.style.width = `${spanW.toFixed(0)}px`;
    }
    const cR = calSep.querySelector('.cal-tcap.right');
    if (cR) cR.style.left = `${(24 + spanW - 4).toFixed(0)}px`;
    calSep.style.opacity = ui.calSepAlpha.toFixed(3);

    const [tx, ty] = projectAnchor(cellStack.dendriteGroup, [1.44, 0.12, 0.05]);
    calGap.style.left = `${clamp(tx - 60, 260, 600).toFixed(0)}px`;
    calGap.style.top = `${clamp(ty + 28, 760, 1140).toFixed(0)}px`;
    calGap.style.opacity = ui.calGapAlpha.toFixed(3);
  }

  // Shot 7 Visual CTA Card (Infinite Loop safe fade-out >= 0.22s before seam!)
  ctaLayer.style.opacity = ui.ctaAlpha.toFixed(3);
  if (ctaCyan) ctaCyan.classList.toggle('active', ui.ctaActive === 1);
  if (ctaGold) ctaGold.classList.toggle('active', ui.ctaActive === 2);

  microNote.style.opacity = ui.microNote.toFixed(3);

  const capText = updateCaption(tt);
  return { t: Number(tt.toFixed(3)), shot: ui.shotId, caption: capText };
};

window.__CONFIG__ = cfg;
window.__WORDS_REF__ = wordsRef;
window.renderAt(0.0);
window.__SCENE_READY__ = true;
