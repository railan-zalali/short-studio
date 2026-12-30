// Stylized Kurzgesagt-adapted /graph insert (8.50s - 13.70s)
// Shows real lunar elliptical orbit distance: Perigee (363.300 km) -> Rata-rata (384.400 km) -> Apogee (405.500 km)

const NS = 'http://www.w3.org/2000/svg';

function el(tag, attrs, parent) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) n.setAttribute(k, String(v));
  if (parent) parent.appendChild(n);
  return n;
}

function fmtId(n) {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function smooth(x) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

function easeInOutCubic(x) {
  const t = Math.max(0, Math.min(1, x));
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutBack(x) {
  const t = Math.max(0, Math.min(1, x));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

export function createGraphInsert(svgEl, config) {
  const values = config.astronomy.graphOrbitSeriesKm;
  const labels = config.astronomy.graphOrbitLabels;
  const avgKm = config.astronomy.averageDistanceKm; // 384400
  const maxKm = config.astronomy.apogeeMeanKm;      // 405500
  const vMin = 355000;
  const vMax = 410000;

  // Strictly inside safe-area [65..907] x [269..1498], leaving room at bottom [1356..1488] for captions!
  const card = el('g', { id: 'graph-card' }, svgEl);
  el('rect', {
    x: 78, y: 278, width: 816, height: 1020, rx: 28,
    fill: 'rgba(11, 7, 38, 0.92)',
    stroke: 'rgba(141, 125, 255, 0.34)',
    'stroke-width': 2.5,
  }, card);

  // Subtle top accent bar
  el('rect', { x: 118, y: 318, width: 76, height: 6, rx: 3, fill: '#38E8FF' }, card);

  const labelEl = el('text', {
    x: 118, y: 368,
    fill: '#b8b0ec',
    'font-family': 'Inter, sans-serif',
    'font-weight': 500,
    'font-size': 30,
  }, card);
  labelEl.textContent = 'Jarak Orbit Bumi – Bulan (½ putaran)';

  const numEl = el('text', {
    x: 114, y: 486,
    fill: '#FFD147',
    'font-family': 'Inter Tight, sans-serif',
    'font-weight': 800,
    'font-size': 112,
    'letter-spacing': '-4',
  }, card);
  numEl.textContent = '363.300 km';

  const statusPill = el('g', { opacity: 0 }, card);
  el('rect', { x: 118, y: 506, width: 294, height: 42, rx: 12, fill: '#FFD147' }, statusPill);
  const stTxt = el('text', {
    x: 265, y: 534,
    'text-anchor': 'middle',
    fill: '#120832',
    'font-family': 'Poppins, sans-serif',
    'font-weight': 600,
    'font-size': 21,
  }, statusPill);
  stTxt.textContent = 'TITIK TERJAUH (APOGEE)';

  // Chart coordinates
  const X0 = 158;
  const X1 = 842;
  const Y0 = 964;
  const Y1 = 592;
  const px = (i) => X0 + (i * (X1 - X0)) / (values.length - 1);
  const py = (v) => Y0 - ((v - vMin) / (vMax - vMin)) * (Y0 - Y1);

  // Horizontal gridlines
  const gridTicks = [360000, 380000, 400000];
  const gridLines = gridTicks.map((tv) => {
    const y = py(tv);
    const l = el('line', { x1: X0, y1: y, x2: X0, y2: y, stroke: 'rgba(180,170,255,0.18)', 'stroke-width': 2 }, card);
    const t = el('text', {
      x: X0 - 12, y: y + 6,
      'text-anchor': 'end',
      fill: '#7d75b8',
      'font-family': 'JetBrains Mono, monospace',
      'font-size': 17,
      opacity: 0,
    }, card);
    t.textContent = `${Math.round(tv / 1000)}k`;
    return { l, t };
  });

  // Baseline axis
  const baseLine = el('line', { x1: X0, y1: Y0, x2: X0, y2: Y0, stroke: 'rgba(255,255,255,0.45)', 'stroke-width': 2.5 }, card);

  // Average dashed line (384.400 km) - reveals the surprise!
  const avgY = py(avgKm);
  const avgGroup = el('g', { opacity: 0 }, card);
  el('line', {
    x1: X0, y1: avgY, x2: X1, y2: avgY,
    stroke: '#FF4B4B', 'stroke-width': 3, 'stroke-dasharray': '10 9',
  }, avgGroup);
  el('rect', { x: X0 + 10, y: avgY - 34, width: 256, height: 28, rx: 7, fill: 'rgba(255,75,75,0.18)', stroke: '#FF4B4B', 'stroke-width': 1.2 }, avgGroup);
  const avgTxt = el('text', {
    x: X0 + 22, y: avgY - 14,
    fill: '#ff8a8a',
    'font-family': 'JetBrains Mono, monospace',
    'font-size': 17,
  }, avgGroup);
  avgTxt.textContent = 'Rata-rata: 384.400 km';

  // Peak Apogee gold dashed target line
  const maxY = py(maxKm);
  const maxGroup = el('g', { opacity: 0 }, card);
  el('line', {
    x1: X0, y1: maxY, x2: X1, y2: maxY,
    stroke: '#FFD147', 'stroke-width': 2.5, 'stroke-dasharray': '6 7',
  }, maxGroup);

  // Area fill + smooth Catmull-Rom curve
  const defs = el('defs', {}, svgEl);
  const areaGrad = el('linearGradient', { id: 'g-area', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
  el('stop', { offset: 0, 'stop-color': '#38E8FF', 'stop-opacity': 0.34 }, areaGrad);
  el('stop', { offset: 1, 'stop-color': '#38E8FF', 'stop-opacity': 0.0 }, areaGrad);

  const glowF = el('filter', { id: 'g-glow', x: '-40%', y: '-40%', width: '180%', height: '180%' }, defs);
  el('feGaussianBlur', { stdDeviation: 6, result: 'b' }, glowF);
  const mrg = el('feMerge', {}, glowF);
  el('feMergeNode', { in: 'b' }, mrg);
  el('feMergeNode', { in: 'SourceGraphic' }, mrg);

  const P = values.map((v, i) => [px(i), py(v)]);
  let d = `M${P[0][0].toFixed(1)},${P[0][1].toFixed(1)}`;
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)];
    const p1 = P[i];
    const p2 = P[i + 1];
    const p3 = P[Math.min(P.length - 1, i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }

  const clipRect = el('rect', { x: X0, y: Y1 - 24, width: 0, height: Y0 - Y1 + 30 }, el('clipPath', { id: 'g-clip' }, defs));
  el('path', {
    d: `${d} L${X1},${Y0} L${X0},${Y0} Z`,
    fill: 'url(#g-area)',
    'clip-path': 'url(#g-clip)',
  }, card);

  const lineEl = el('path', {
    d, fill: 'none', stroke: '#38E8FF', 'stroke-width': 7,
    'stroke-linecap': 'round', 'stroke-linejoin': 'round',
    filter: 'url(#g-glow)',
  }, card);
  const L = lineEl.getTotalLength();
  lineEl.setAttribute('stroke-dasharray', String(L));
  lineEl.setAttribute('stroke-dashoffset', String(L));

  // X-axis labels
  const xLabels = labels.map((lb, i) => {
    const t = el('text', {
      x: px(i), y: Y0 + 36,
      'text-anchor': 'middle',
      fill: i === labels.length - 1 ? '#FFD147' : i === 0 ? '#9c94d2' : '#7d75b8',
      'font-family': 'Poppins, sans-serif',
      'font-weight': i === labels.length - 1 ? 600 : 500,
      'font-size': 18,
      opacity: 0,
    }, card);
    t.textContent = lb;
    return t;
  });

  // Drop line & glowing tip halo
  const dropLine = el('line', {
    x1: P[P.length - 1][0], y1: P[P.length - 1][1] + 14,
    x2: P[P.length - 1][0], y2: P[P.length - 1][1] + 14,
    stroke: '#FFD147', 'stroke-width': 3, 'stroke-dasharray': '5 8', opacity: 0,
  }, card);
  const halo = el('circle', { r: 16, fill: '#FFD147', opacity: 0 }, card);
  const tip = el('circle', { r: 13, fill: '#FFD147', stroke: '#0c0830', 'stroke-width': 4.5, opacity: 0 }, card);

  // Mini elliptical orbit schematic inside lower section of card (generous breathing room!)
  const orb = el('g', { id: 'mini-orbit', opacity: 0 }, card);
  el('rect', {
    x: 118, y: 1036, width: 736, height: 228, rx: 18,
    fill: 'rgba(22, 14, 62, 0.78)', stroke: 'rgba(255,255,255,0.14)', 'stroke-width': 1.5,
  }, orb);
  const ocx = 416; // Slightly left so apogee stretches right!
  const ocy = 1134;
  // Elliptical lunar orbit
  el('ellipse', {
    cx: 486, cy: ocy, rx: 242, ry: 60,
    fill: 'none', stroke: 'rgba(141,125,255,0.52)', 'stroke-width': 3, 'stroke-dasharray': '8 8',
  }, orb);
  // Perigee marker
  el('circle', { cx: 244, cy: ocy, r: 9, fill: '#9c94d2' }, orb);
  const pt1 = el('text', { x: 244, y: ocy - 22, 'text-anchor': 'middle', fill: '#a9a1db', 'font-family': 'JetBrains Mono, monospace', 'font-size': 16 }, orb);
  pt1.textContent = '363.300 km';
  // Earth at focus
  el('circle', { cx: ocx, cy: ocy, r: 22, fill: '#2a96ff', stroke: '#7ce8ff', 'stroke-width': 3 }, orb);
  const et1 = el('text', { x: ocx, y: ocy + 46, 'text-anchor': 'middle', fill: '#8fdcff', 'font-family': 'Poppins, sans-serif', 'font-weight': 600, 'font-size': 18 }, orb);
  et1.textContent = 'Bumi';
  // Red distance bar stretching to apogee
  const apoBar = el('line', { x1: ocx + 26, y1: ocy, x2: ocx + 26, y2: ocy, stroke: '#FFD147', 'stroke-width': 4, 'stroke-linecap': 'round' }, orb);
  // Moving Moon on orbit
  const orbitMoon = el('circle', { cx: 244, cy: ocy, r: 12, fill: '#e6e0f8', stroke: '#FFD147', 'stroke-width': 2.5 }, orb);
  const mt1 = el('text', { x: 730, y: ocy - 22, 'text-anchor': 'middle', fill: '#FFD147', 'font-family': 'JetBrains Mono, monospace', 'font-weight': 700, 'font-size': 17 }, orb);
  mt1.textContent = '405.500 km';
  const apoLab = el('text', { x: 730, y: ocy + 46, 'text-anchor': 'middle', fill: '#FFD147', 'font-family': 'Poppins, sans-serif', 'font-weight': 600, 'font-size': 18 }, orb);
  apoLab.textContent = 'Apogee';

  // Comparison mini-tag (appears right before zoom-through!)
  const spareHint = el('g', { opacity: 0 }, orb);
  el('rect', { x: 158, y: 1206, width: 656, height: 38, rx: 10, fill: 'rgba(60, 242, 160, 0.14)', stroke: 'rgba(60, 242, 160, 0.45)', 'stroke-width': 1.2 }, spareHint);
  const spareHintBgPulse = el('rect', { x: 158, y: 1206, width: 0, height: 38, rx: 10, fill: 'rgba(60, 242, 160, 0.24)' }, spareHint);
  el('text', {
    x: 486, y: 1231,
    'text-anchor': 'middle',
    fill: '#3CF2A0',
    'font-family': 'Poppins, sans-serif',
    'font-weight': 600,
    'font-size': 18,
  }, spareHint).textContent = 'Celah permukaan: 397.392 km  •  Ayo kita isi semua planet!';

  return {
    update(t) {
      // Shot 3 active (config-driven from config.timeline)
      const bGraph = config.timeline.beats.find((b) => b.id === 'graph_orbit');
      const tStart = bGraph ? bGraph.start : 11.48;
      const tEnd = bGraph ? bGraph.end : 17.85;
      const cues = config.timeline.cues || {};
      const drawStart = cues.graphDrawStart ?? (tStart + 0.48);
      const drawDur = cues.graphDrawDur ?? 3.40;
      const avgTime = cues.graphAvgLine ?? (tStart + 1.95);
      const landTime = cues.graphLand ?? (drawStart + drawDur);
      const orbInTime = cues.graphOrbitIn ?? (tStart + 0.65);
      const hintInTime = cues.graphHintIn ?? (landTime + 0.45);

      const local = t - tStart;
      const inP = smooth((t - (tStart - 0.12)) / 0.20);
      const outP = smooth((t - (tEnd - 0.18)) / 0.20);
      const vis = inP * (1 - outP);
      const layer = svgEl.parentElement;
      layer.style.opacity = vis.toFixed(3);
      if (vis <= 0.002) return;

      // Subtle kinetic slide-in on arrival + gentle alive push-in on hold + zoom-through on exit
      const holdZoom = t > landTime ? smooth((t - landTime) / Math.max(0.5, tEnd - landTime)) * 0.042 : 0;
      const scale = (0.94 + 0.06 * easeOutBack(Math.min(1, Math.max(0, (t - (tStart - 0.12)) / 0.34)))) * (1 + holdZoom) * (1 + 0.55 * outP * outP);
      layer.style.transform = `scale(${scale.toFixed(4)})`;
      layer.style.transformOrigin = '486px 760px';

      // Axes draw in (0.0 -> 0.42s)
      const axP = smooth(local / 0.42);
      baseLine.setAttribute('x2', (X0 + (X1 - X0) * axP).toFixed(1));
      gridLines.forEach(({ l, t: tx }, i) => {
        const gp = smooth((local - i * 0.06) / 0.38);
        l.setAttribute('x2', (X0 + (X1 - X0) * gp).toFixed(1));
        tx.setAttribute('opacity', gp.toFixed(2));
      });
      xLabels.forEach((lbl, i) => {
        lbl.setAttribute('opacity', smooth((local - 0.12 - i * 0.04) / 0.28).toFixed(2));
      });

      // Smooth curve draw synchronized to VO ("jaraknya tembus 405.500 km")
      const drawP = easeInOutCubic((t - drawStart) / drawDur);
      const q = drawP * L;
      lineEl.setAttribute('stroke-dashoffset', (L - q).toFixed(1));
      const pt = lineEl.getPointAtLength(Math.max(0.01, q));
      clipRect.setAttribute('width', Math.max(0, pt.x - X0).toFixed(1));

      tip.setAttribute('cx', pt.x.toFixed(1));
      tip.setAttribute('cy', pt.y.toFixed(1));
      tip.setAttribute('opacity', drawP > 0 ? '1' : '0');
      halo.setAttribute('cx', pt.x.toFixed(1));
      halo.setAttribute('cy', pt.y.toFixed(1));

      // Live counting number matched to tip height
      const valKm = vMin + ((Y0 - pt.y) / (Y0 - Y1)) * (vMax - vMin);
      const shownKm = drawP <= 0 ? values[0] : drawP >= 0.999 ? maxKm : Math.max(values[0], Math.min(maxKm, valKm));
      numEl.textContent = `${fmtId(shownKm)} km`;
      numEl.setAttribute('fill', drawP >= 0.98 ? '#FFD147' : '#38E8FF');

      // Average line appears on VO "terjauhnya" / crossing average
      const avgP = smooth((t - avgTime) / 0.28);
      avgGroup.setAttribute('opacity', avgP.toFixed(2));

      // Apogee landing halo + vertical drop line + gentle alive pulse while VO finishes "kilometer"
      const landT = (t - landTime) / 0.65;
      if (landT > 0) {
        const lp = Math.min(1, landT);
        const pulse = landT > 1 ? 0.5 + 0.5 * Math.sin((t - landTime) * 7.5) : 0;
        halo.setAttribute('r', (landT > 1 ? 19 + 11 * pulse : 14 + 54 * (1 - Math.pow(1 - lp, 3))).toFixed(1));
        halo.setAttribute('opacity', (landT > 1 ? 0.28 + 0.18 * pulse : 0.44 * (1 - lp)).toFixed(3));
        maxGroup.setAttribute('opacity', Math.min(1, landT * 3).toFixed(2));
        statusPill.setAttribute('opacity', Math.min(1, landT * 3.5).toFixed(2));
        const dp = smooth(landT / 0.5);
        dropLine.setAttribute('opacity', '0.9');
        dropLine.setAttribute('y2', (P[P.length - 1][1] + 14 + (Y0 - P[P.length - 1][1] - 14) * dp).toFixed(1));
      } else {
        halo.setAttribute('opacity', '0');
        maxGroup.setAttribute('opacity', '0');
        statusPill.setAttribute('opacity', '0');
        dropLine.setAttribute('opacity', '0');
      }

      // Mini elliptical orbit schematic animates throughout (Moon travels Perigee -> Apogee!)
      const orbVis = smooth((t - orbInTime) / 0.35);
      orb.setAttribute('opacity', orbVis.toFixed(2));
      const ang = Math.PI - drawP * Math.PI; // PI (left perigee) -> 0 (right apogee)
      const mx = 486 + Math.cos(ang) * 242;
      const my = ocy - Math.sin(ang) * 60;
      orbitMoon.setAttribute('cx', mx.toFixed(1));
      orbitMoon.setAttribute('cy', my.toFixed(1));
      apoBar.setAttribute('x2', Math.max(ocx + 26, mx - 14).toFixed(1));
      apoBar.setAttribute('y2', my.toFixed(1));
      spareHint.setAttribute('opacity', smooth((t - hintInTime) / 0.35).toFixed(2));
      const sweepP = Math.max(0, Math.min(1, (t - (hintInTime + 0.10)) / 1.15));
      spareHintBgPulse.setAttribute('width', (656 * easeInOutCubic(sweepP)).toFixed(1));
      const badgePulse = landT > 0.3 ? 1 + 0.045 * Math.sin((t - landTime) * 6.5) : 1;
      statusPill.setAttribute('transform', `translate(265 527) scale(${badgePulse.toFixed(3)}) translate(-265 -527)`);
    },
  };
}
