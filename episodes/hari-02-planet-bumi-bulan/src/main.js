import { createPlanetLibrary, drawPlanet } from './planets.js';
import { createGraphInsert } from './graph.js';

const W = 1080;
const H = 1920;
const NS = 'http://www.w3.org/2000/svg';

// Math & Easing helpers (100% deterministic for frame-by-frame capture)
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};
const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t), 3);
const easeInCubic = (t) => Math.pow(clamp(t), 3);
const easeInOutCubic = (t) => {
  const x = clamp(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
const easeOutBack = (t, c1 = 1.75) => {
  const x = clamp(t);
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const easeOutElasticSoft = (t) => {
  const x = clamp(t);
  if (x === 0 || x === 1) return x;
  return 1 - Math.pow(2, -9 * x) * Math.cos(x * Math.PI * 2.2);
};
function fmtId(n) {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
function svgEl(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, String(v));
  if (parent) parent.appendChild(e);
  return e;
}
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function boot() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('safe') === '1') document.body.classList.add('show-safe');

  const [config, wordsRef] = await Promise.all([
    fetch('../config/config.json').then((r) => r.json()),
    fetch('../config/words_ref.json').then((r) => r.json()),
  ]);

  if (document.fonts && document.fonts.ready) await document.fonts.ready;

  const canvas = document.getElementById('space-canvas');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const overlaySvg = document.getElementById('overlay-svg');
  const graphSvg = document.getElementById('graph-svg');
  const graphInsert = createGraphInsert(graphSvg, config);
  const planetLib = createPlanetLibrary();

  const pillsRoot = document.getElementById('pills-root');
  const telCard = document.getElementById('telemetry-card');
  const telLabel = document.getElementById('tel-label');
  const telValue = document.getElementById('tel-value');
  const telSub = document.getElementById('tel-sub');
  const summaryCard = document.getElementById('summary-card');
  const captionBox = document.getElementById('caption-box');
  const footnote = document.getElementById('footnote');
  const flashOverlay = document.getElementById('flash-overlay');
  const whipStreak = document.getElementById('whip-streak');

  // --- Exact Astronomical Layout (ZERO OVERLAP, TRUE NASA MEAN DIAMETERS) ---
  const astro = config.astronomy;
  const COL_X = config.layout.columnX;       // 468
  const EARTH_Y = config.layout.earthCenterY; // 318
  const MOON_Y = config.layout.moonCenterY;   // 1298
  const SPAN_PX = MOON_Y - EARTH_Y;           // 980 px = 405,500 km
  const KM_PX = SPAN_PX / astro.apogeeMeanKm;
  const EARTH_R = astro.earthMeanRadiusKm * KM_PX;
  const MOON_R = astro.moonMeanRadiusKm * KM_PX;

  let cursorY = EARTH_Y + EARTH_R;
  let cumKm = 0;
  const stackedPlanets = astro.planets.map((p) => {
    const r = (p.diameterKm / 2) * KM_PX;
    const cy = cursorY + r;
    cursorY += 2 * r;
    cumKm += p.diameterKm;
    return { ...p, r, cy, topY: cy - r, botY: cy + r, cumKm };
  });

  const spareTopY = cursorY;
  const spareBotY = MOON_Y - MOON_R;
  const sparePx = spareBotY - spareTopY;
  const slipEarthY = (spareTopY + spareBotY) / 2;
  const slipEarthTop = slipEarthY - EARTH_R;
  const slipEarthBot = slipEarthY + EARTH_R;

  // Starfield & Dust Nebula (deterministic 3 parallax layers)
  const rnd = seeded(202602);
  const stars = [];
  for (let i = 0; i < 240; i++) {
    stars.push({
      x: rnd() * W,
      y: rnd() * H,
      r: rnd() < 0.82 ? 0.9 + rnd() * 1.9 : 2.3 + rnd() * 1.6,
      depth: 0.25 + rnd() * 0.75,
      phase: rnd() * Math.PI * 2,
      speed: 1.1 + rnd() * 2.4,
      color: rnd() < 0.45 ? '#9f8fff' : rnd() < 0.82 ? '#e6e2ff' : '#a8f0ff',
      baseA: 0.30 + rnd() * 0.62,
    });
  }
  const sparkles = [];
  for (let i = 0; i < 18; i++) {
    sparkles.push({
      x: rnd() * W,
      y: rnd() * H,
      size: 6 + rnd() * 9,
      phase: rnd() * Math.PI * 2,
      color: rnd() < 0.55 ? '#b9aaff' : '#7ef2ff',
    });
  }
  const nebulaBlobs = [
    { x: 260, y: 420, r: 440, col: 'rgba(66, 32, 162, 0.24)' },
    { x: 840, y: 820, r: 480, col: 'rgba(32, 92, 178, 0.16)' },
    { x: 420, y: 1260, r: 460, col: 'rgba(112, 26, 134, 0.19)' },
    { x: 740, y: 260, r: 340, col: 'rgba(42, 132, 198, 0.11)' },
  ];

  // Build reusable DOM Pills (all positioned strictly inside safe-area!)
  function makePill(id, html, bg, extraClass = '') {
    const d = document.createElement('div');
    d.id = id;
    d.className = `pill ${extraClass}`;
    d.style.background = bg;
    d.innerHTML = html;
    pillsRoot.appendChild(d);
    return d;
  }

  const pills = {
    hookEarth: makePill('p-h-earth', 'BUMI <span class="sub">12.742 km</span>', '#1f74df'),
    hookMoon: makePill('p-h-moon', 'BULAN <span class="sub">3.474 km</span>', '#6f5fd6'),
    hookQuestion: makePill('p-h-q', 'SEMUA PLANET MUAT?', '#FF4B4B', 'pill-hero'),
    jupTitle: makePill('p-j-title', 'JUPITER <span class="sub">139.820 km</span>', '#d9783a'),
    jupRatio: makePill('p-j-ratio', '11× LEBAR BUMI', '#38E8FF', 'pill-hero'),
    jupVol: makePill('p-j-vol', '≈1.321× volume Bumi', 'rgba(14,10,44,0.88)', 'pill-dark'),
    jupEarth: makePill('p-j-earth', 'Bumi <span class="sub">12.742 km</span>', '#1f74df'),
    stackEarth: makePill('p-s-earth', 'Bumi', '#1f74df'),
    stackMoon: makePill('p-s-moon', 'Bulan · 405.500 km', '#7262d9'),
    stackInner: makePill('p-s-inner', 'Merkurius, Venus, Mars', '#6d6998'),
    stackJupiter: makePill('p-s-jupiter', 'Jupiter <span class="sub">139.820</span>', '#dc7d3e'),
    stackSaturn: makePill('p-s-saturn', 'Saturnus <span class="sub">116.460</span>', '#cf9c36'),
    stackUranus: makePill('p-s-uranus', 'Uranus <span class="sub">50.724</span>', '#21a9b5'),
    stackNeptune: makePill('p-s-neptune', 'Neptunus <span class="sub">49.244</span>', '#3c62e8'),
    stackSpare: makePill('p-s-spare', 'Sisa 17.382 km', '#3CF2A0'),
    slipHero: makePill('p-slip-hero', '<span class="badge-check">✓</span><span>MASIH MUAT!</span>', '#ff3468', 'pill-hero'),
    slipEarth: makePill('p-slip-earth', 'Bumi · 12.742 km', '#1f74df'),
    slipLeftover: makePill('p-slip-rem', 'Sisa total 4.640 km', '#3CF2A0'),
  };
  pills.jupRatio.style.color = '#090726';
  pills.stackSpare.style.color = '#092419';
  pills.slipLeftover.style.color = '#092419';

  // Helper to place pill safely clamped inside [68, 902] x [274, 1344] (above captions!)
  function placePill(el, x, y, scale, alpha, anchorX = 0.5, anchorY = 0.5, rot = 0) {
    if (alpha <= 0.01) {
      el.style.opacity = '0';
      return;
    }
    const w = el.offsetWidth || 160;
    const h = el.offsetHeight || 40;
    let lx = x - w * anchorX;
    let ly = y - h * anchorY;
    lx = clamp(lx, 84, 888 - w);
    ly = clamp(ly, 278, 1330 - h);
    el.style.opacity = clamp(alpha, 0, 1).toFixed(3);
    el.style.left = `${lx.toFixed(1)}px`;
    el.style.top = `${ly.toFixed(1)}px`;
    el.style.transform = `scale(${scale.toFixed(3)}) rotate(${rot.toFixed(2)}deg)`;
  }

  function hideAllPills() {
    for (const p of Object.values(pills)) p.style.opacity = '0';
  }

  // Background helper
  function drawBackground(t, camX = 0, camY = 0, dim = 1) {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#120a3a');
    bg.addColorStop(0.52, '#090524');
    bg.addColorStop(1, '#1e0c42');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle deep-space nebula clouds (parallax)
    for (const nb of nebulaBlobs) {
      const nx = nb.x - camX * 0.08;
      const ny = nb.y - camY * 0.08 + Math.sin(t * 0.25 + nb.x * 0.01) * 14;
      const g = ctx.createRadialGradient(nx, ny, 20, nx, ny, nb.r);
      g.addColorStop(0, nb.col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(nx, ny, nb.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Parallax starfield
    for (const s of stars) {
      const sx = ((s.x - camX * s.depth * 0.14) % W + W) % W;
      const sy = ((s.y - camY * s.depth * 0.14) % H + H) % H;
      const tw = 0.55 + 0.45 * Math.sin(t * s.speed + s.phase);
      ctx.globalAlpha = s.baseA * tw * dim;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Four-point Kurzgesagt sparkles
    for (const sp of sparkles) {
      const tw = 0.35 + 0.65 * Math.max(0, Math.sin(t * 2.2 + sp.phase));
      const sz = sp.size * (0.7 + 0.3 * tw);
      const sx = ((sp.x - camX * 0.12) % W + W) % W;
      const sy = ((sp.y - camY * 0.12) % H + H) % H;
      ctx.globalAlpha = 0.72 * tw * dim;
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.moveTo(sx, sy - sz);
      ctx.quadraticCurveTo(sx, sy, sx + sz, sy);
      ctx.quadraticCurveTo(sx, sy, sx, sy + sz);
      ctx.quadraticCurveTo(sx, sy, sx - sz, sy);
      ctx.quadraticCurveTo(sx, sy, sx, sy - sz);
      ctx.fill();
    }

    // Occasional sleek shooting star streak for life
    const cometCycle = t % 9.2;
    if (cometCycle < 1.1 && (t < 8.4 || t > 13.7)) {
      const cp = cometCycle / 1.1;
      const cx0 = 980 - cp * 820;
      const cy0 = 240 + cp * 380;
      const grad = ctx.createLinearGradient(cx0, cy0, cx0 + 130, cy0 - 60);
      grad.addColorStop(0, 'rgba(180,240,255,0.65)');
      grad.addColorStop(1, 'rgba(180,240,255,0)');
      ctx.globalAlpha = Math.sin(Math.PI * cp) * 0.75;
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx0, cy0);
      ctx.lineTo(cx0 + 130, cy0 - 60);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Soft vignette keeping attention dead-center
  function drawVignette() {
    const vg = ctx.createRadialGradient(486, 860, 420, 540, 960, 1280);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(5,2,18,0.52)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  }

  function drawShockRing(x, y, progress, color, maxR, lw = 8) {
    if (progress <= 0 || progress >= 1) return;
    const p = easeOutCubic(progress);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = (1 - p) * 0.85;
    ctx.lineWidth = Math.max(1.5, lw * (1 - p));
    ctx.beginPath();
    ctx.arc(x, y, maxR * p, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawBurstSparks(x, y, progress, color, count = 18, radius = 240, seed = 1) {
    if (progress <= 0 || progress >= 1) return;
    const r = seeded(seed);
    ctx.save();
    for (let i = 0; i < count; i++) {
      const ang = r() * Math.PI * 2;
      const spd = 0.45 + r() * 0.75;
      const d = easeOutCubic(progress) * radius * spd;
      const sx = x + Math.cos(ang) * d;
      const sy = y + Math.sin(ang) * d * 0.55;
      const sz = (1 - progress) * (3 + r() * 4.5);
      ctx.fillStyle = color;
      ctx.globalAlpha = (1 - progress) * 0.9;
      ctx.beginPath();
      ctx.arc(sx, sy, sz, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // --- Kinetic Caption Renderer (config-driven from words_ref.json) ---
  let lastBeatIdx = -2;
  const colorMap = wordsRef.colorTokens || {
    white: '#FFFFFF',
    cyan: '#38E8FF',
    gold: '#FFD147',
    red: '#FF4B4B',
  };

  function updateCaption(t) {
    let found = -1;
    for (let i = 0; i < wordsRef.beats.length; i++) {
      const b = wordsRef.beats[i];
      if (t >= b.start && t <= b.end) {
        found = i;
        break;
      }
    }
    if (found === -1) {
      captionBox.style.opacity = '0';
      lastBeatIdx = -1;
      return '';
    }

    const beat = wordsRef.beats[found];
    if (found !== lastBeatIdx) {
      lastBeatIdx = found;
      captionBox.innerHTML = '';
      let charCount = 0;
      beat.tokens.forEach((tok, idx) => {
        charCount += tok.text.length + (idx > 0 ? 1 : 0);
        const sp = document.createElement('span');
        sp.className = 'cap-tok';
        sp.textContent = tok.text;
        sp.dataset.color = colorMap[tok.color] || '#FFFFFF';
        sp.style.color = colorMap[tok.color] || '#FFFFFF';
        captionBox.appendChild(sp);
      });
      // Auto-shrink font so long phrases stay comfortably inside 842px safe box
      const fs = charCount > 17 ? 42 : charCount > 14 ? 48 : charCount > 11 ? 52 : 56;
      [...captionBox.children].forEach((c) => {
        c.style.fontSize = `${fs}px`;
      });
    }

    // Spring pop entry (0.84 -> 1.05 -> 1.0 in 0.13s); Frame 0 beat starts crisp & opaque for instant thumbnail hook!
    const age = t - beat.start;
    const rem = beat.end - t;
    const sc = found === 0 && age < 0.08 ? 1.0 : age < 0.13 ? lerp(0.84, 1.0, easeOutBack(age / 0.13, 2.6)) : 1.0;
    const op = found === 0 ? Math.min(1, rem / 0.04 + 0.35) : Math.min(1, age / 0.04) * Math.min(1, rem / 0.04 + 0.35);
    captionBox.style.opacity = clamp(op, 0, 1).toFixed(3);
    captionBox.style.transform = `scale(${sc.toFixed(4)})`;

    // Active word micro-pop / brightness highlight
    const kids = captionBox.children;
    beat.tokens.forEach((tok, i) => {
      const k = kids[i];
      if (!k) return;
      const isActive = t >= tok.start && t <= tok.end;
      k.style.opacity = isActive ? '1' : t > tok.end ? '0.92' : '0.68';
      k.style.transform = isActive ? 'scale(1.06)' : 'scale(1.0)';
      k.style.display = 'inline-block';
    });

    return beat.tokens.map((x) => x.text).join(' ');
  }

  // --- Shared helper: render exact column planets ---
  function renderColumnPlanets(t, opts = {}) {
    const mode = opts.mode || 'stack'; // 'stack' | 'pullback' | 'retract'
    const camZoom = opts.zoom ?? 1;
    const showLabels = opts.showLabels ?? true;
    const showEarthSlip = opts.showEarthSlip ?? false;

    const toScreenX = (wx) => W / 2 + (wx - (opts.camX ?? W / 2)) * camZoom;
    const toScreenY = (wy) => H / 2 + (wy - (opts.camY ?? H / 2)) * camZoom;

    // Right vertical apogee rail & ticks
    const railX = COL_X + 206;
    if (opts.showRail !== false) {
      ctx.save();
      ctx.strokeStyle = opts.railColor || 'rgba(141, 125, 255, 0.58)';
      ctx.lineWidth = Math.max(2, 3.0 / Math.max(1, camZoom * 0.6));
      ctx.setLineDash([10, 12]);
      ctx.beginPath();
      ctx.moveTo(COL_X, EARTH_Y + EARTH_R);
      ctx.lineTo(COL_X, MOON_Y - MOON_R);
      ctx.stroke();
      ctx.setLineDash([]);

      // Clean outer measuring rail at left (cumulative km ruler)
      if (camZoom < 1.8) {
        const rulerX = 118;
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(rulerX, EARTH_Y + EARTH_R);
        ctx.lineTo(rulerX, MOON_Y - MOON_R);
        ctx.stroke();
        // Ticks every 100,000 km
        ctx.font = '500 17px "JetBrains Mono", monospace';
        ctx.fillStyle = 'rgba(205, 198, 245, 0.72)';
        ctx.textAlign = 'right';
        for (const km of [0, 100000, 200000, 300000, 397392]) {
          const ty = EARTH_Y + EARTH_R + km * KM_PX;
          ctx.strokeStyle = km === 397392 ? '#3CF2A0' : 'rgba(255,255,255,0.35)';
          ctx.beginPath();
          ctx.moveTo(rulerX - 10, ty);
          ctx.lineTo(rulerX + 10, ty);
          ctx.stroke();
          ctx.fillStyle = km === 397392 ? '#3CF2A0' : 'rgba(186,178,232,0.68)';
          ctx.fillText(km === 0 ? '0' : km === 397392 ? '397k' : `${km / 1000}k`, rulerX - 14, ty + 6);
        }

        // Animated glowing fill bar tracking cumulative km!
        if (opts.fillKm > 0) {
          const fy = EARTH_Y + EARTH_R + Math.min(opts.fillKm, astro.surfaceToSurfaceApogeeKm) * KM_PX;
          const fg = ctx.createLinearGradient(0, EARTH_Y + EARTH_R, 0, fy);
          fg.addColorStop(0, '#38E8FF');
          fg.addColorStop(1, opts.fillKm > 390000 ? '#3CF2A0' : '#FFD147');
          ctx.strokeStyle = fg;
          ctx.lineWidth = 7;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(rulerX, EARTH_Y + EARTH_R);
          ctx.lineTo(rulerX, fy);
          ctx.stroke();
          ctx.fillStyle = '#FFD147';
          ctx.beginPath();
          ctx.arc(rulerX, fy, 7, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Draw top Earth & bottom Moon
    drawPlanet(ctx, planetLib, 'earth', COL_X, EARTH_Y, EARTH_R, { rotation: t * 0.04 });
    drawPlanet(ctx, planetLib, 'moon', COL_X, MOON_Y, MOON_R, { rotation: -0.1 });

    // Compute retract progress (24.75s -> 25.65s)
    const retractBase = mode === 'retract' ? smooth((t - 24.75) / 0.65) : 0;

    // Stacked 7 planets (EXACT tangential coordinates, ZERO overlap!)
    stackedPlanets.forEach((p, idx) => {
      let xOff = 0;
      let alpha = 1;
      let ringTiltBoost = 0;
      let scale = 1;

      if (mode === 'stack') {
        const dt = t - p.entryTime;
        if (p.hero) {
          // Jupiter: fast approach 14.80->15.095, 80ms VACUUM SUSPENSION 15.095->15.175, SLAM at 15.18!
          if (t < 14.78) return;
          if (t < 15.095) {
            const ap = easeInCubic((t - 14.78) / 0.315);
            xOff = lerp(690, 44, ap);
            alpha = clamp((t - 14.78) / 0.08, 0, 1);
            // Motion trail streaks behind speeding Jupiter!
            ctx.save();
            const grad = ctx.createLinearGradient(COL_X + xOff, p.cy, COL_X + xOff + 320, p.cy);
            grad.addColorStop(0, 'rgba(255, 196, 118, 0.38)');
            grad.addColorStop(1, 'rgba(255, 196, 118, 0)');
            ctx.fillStyle = grad;
            ctx.fillRect(COL_X + xOff, p.cy - p.r * 0.72, 340, p.r * 1.44);
            ctx.restore();
          } else if (t < 15.18) {
            // VACUUM BEAT: eerie tense micro-creep right next to center!
            const vp = (t - 15.095) / 0.085;
            xOff = lerp(44, 16, vp);
            scale = 1 + 0.03 * Math.sin(vp * Math.PI);
            // Subtle cyan/gold imploding target ring
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 209, 71, 0.85)';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(COL_X, p.cy, p.r * (1.28 - 0.24 * vp), 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          } else {
            // HITSTOP slam + damped lock overshoot!
            const settle = easeOutElasticSoft(clamp((t - 15.18) / 0.42, 0, 1));
            xOff = lerp(16, 0, settle);
            scale = 1 + 0.045 * Math.exp(-(t - 15.18) * 10) * Math.sin((t - 15.18) * 32);
            // Shockwave ring + dust burst right on slam!
            drawShockRing(COL_X, p.cy, (t - 15.18) / 0.55, '#FFD147', p.r * 2.15, 10);
            drawShockRing(COL_X, p.cy, (t - 15.22) / 0.48, '#38E8FF', p.r * 1.75, 5);
            drawBurstSparks(COL_X, p.cy, (t - 15.18) / 0.65, '#FFE299', 26, p.r * 2.1, 42);
          }
        } else {
          const pre = p.id === 'saturn' ? 0.36 : p.id === 'uranus' || p.id === 'neptune' ? 0.30 : 0.24;
          if (t < p.entryTime - pre) return;
          if (t < p.entryTime) {
            const u = easeOutCubic((t - (p.entryTime - pre)) / pre);
            xOff = p.side * lerp(620, 0, u);
            alpha = clamp((t - (p.entryTime - pre)) / 0.07, 0, 1);
            if (p.rings) ringTiltBoost = p.side * (1 - u) * 0.24;
          } else {
            const settle = clamp(dt / 0.30, 0, 1);
            scale = 1 + 0.04 * Math.exp(-dt * 11) * Math.sin(dt * 28);
            if (p.rings) ringTiltBoost = 0.08 * Math.exp(-dt * 7) * Math.sin(dt * 20);
            drawShockRing(COL_X, p.cy, dt / 0.36, p.tagColor, p.r * 1.9 + 24, p.r > 40 ? 6 : 3);
            if (p.id === 'neptune') drawBurstSparks(COL_X, p.cy, dt / 0.5, '#72b8ff', 14, p.r * 2.0, 99);
          }
        }
      } else if (mode === 'retract') {
        const stagger = idx * 0.025;
        const rp = easeInCubic(clamp((t - 24.75 - stagger) / 0.38, 0, 1));
        xOff = p.side * rp * 980;
        alpha = 1 - smooth((rp - 0.55) / 0.45);
        if (rp > 0.01 && rp < 0.99) {
          ctx.save();
          ctx.strokeStyle = p.tagColor;
          ctx.globalAlpha = 0.45 * (1 - rp);
          ctx.lineWidth = Math.max(4, p.r * 0.4);
          ctx.beginPath();
          ctx.moveTo(COL_X + xOff, p.cy);
          ctx.lineTo(COL_X + xOff * 0.35, p.cy);
          ctx.stroke();
          ctx.restore();
        }
        if (alpha <= 0.01) return;
      }

      drawPlanet(ctx, planetLib, p.id, COL_X + xOff, p.cy, p.r * scale, {
        alpha,
        rotation: ringTiltBoost + (p.id === 'jupiter' ? Math.sin(t * 0.3) * 0.03 : 0),
      });

      // Keep crisp small labels inside safe area in stack/pullback mode
      if (showLabels && mode !== 'retract' && alpha > 0.85 && camZoom < 1.35) {
        const sx = toScreenX(COL_X);
        const sy = toScreenY(p.cy);
        const sr = p.r * camZoom;
        const pillMap = {
          jupiter: [pills.stackJupiter, sx + sr + 16, sy, 0, 0.5],
          // Right-bottom sits cleanly in wide-open black space beneath Saturn's up-right tilted ring!
          saturn: [pills.stackSaturn, sx + sr * 0.92 + 12, sy + 92, 0, 0.5],
          uranus: [pills.stackUranus, sx + sr + 16, sy, 0, 0.5],
          neptune: [pills.stackNeptune, sx - sr - 16, sy, 1, 0.5],
        };
        if (pillMap[p.id]) {
          const [pl, px, py, ax, ay] = pillMap[p.id];
          const dt = mode === 'stack' ? t - p.entryTime : 1;
          const sc = dt > 0 ? easeOutBack(clamp(dt / 0.22, 0, 1)) : 0;
          placePill(pl, px, py, sc * 0.90, dt > 0 ? 1 : 0, ax, ay);
        }
      }
    });

    // Earth slip-in copy inside the exact 17.382 km emerald gap!
    if (showEarthSlip) {
      const slipP = opts.slipProgress ?? 1;
      const retractE = mode === 'retract' ? easeInCubic(clamp((t - 24.75) / 0.36, 0, 1)) : 0;
      const eX = COL_X + (1 - easeOutBack(clamp(slipP, 0, 1), 1.45)) * 185 + retractE * 960;
      const eAlpha = clamp(slipP * 3, 0, 1) * (1 - retractE);
      if (eAlpha > 0.01) {
        drawPlanet(ctx, planetLib, 'earth', eX, slipEarthY, EARTH_R, {
          alpha: eAlpha,
          haloBoost: 1.35,
          rotation: t * 0.12,
        });
      }
    }

    // Small Earth / Moon / Inner pills (kept on LEFT so right-upper telemetry card has 100% clear space!)
    if (showLabels && camZoom < 1.35 && mode !== 'retract') {
      const esx = toScreenX(COL_X - EARTH_R - 20);
      const esy = toScreenY(EARTH_Y);
      const msx = toScreenX(COL_X + MOON_R + 20);
      const msy = toScreenY(MOON_Y);
      placePill(pills.stackEarth, esx, esy, 0.90, 1, 1, 0.5);
      placePill(pills.stackMoon, msx, msy, 0.90, 1, 0, 0.5);
      const innerShow = mode === 'stack' ? clamp((t - 14.50) / 0.18, 0, 1) : 1;
      placePill(pills.stackInner, toScreenX(COL_X - 24), toScreenY(EARTH_Y + EARTH_R + 32), easeOutBack(innerShow) * 0.80, innerShow, 1, 0.5);
    }
  }

  // --- MAIN DETERMINISTIC FRAME RENDERER ---
  function renderAt(tRaw) {
    const t = clamp(tRaw, 0, config.video.duration);
    // Clear overlay SVG & DOM pills
    overlaySvg.innerHTML = '';
    hideAllPills();
    telCard.style.opacity = '0';
    summaryCard.style.opacity = '0';
    footnote.style.opacity = '0';
    flashOverlay.style.opacity = '0';
    whipStreak.style.opacity = '0';
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    let activeShot = 'unknown';

    // Update Graph Insert (only visible 8.38s - 13.72s)
    graphInsert.update(t);

    // =========================================================================
    // SHOT 1: HOOK IN MEDIAS RES (0.00 - 4.70s) — Red Caliper & Chasm Reveal
    // =========================================================================
    if (t < 4.70) {
      activeShot = '01_hook_caliper_wide';
      // Dynamic push/tilt so Frame 0 is already alive!
      const recP = easeOutCubic(clamp(t / 0.85, 0, 1));
      const driftY = Math.sin(t * 0.9) * 10 - t * 6;
      const shake = t > 0.85 && t < 1.15 ? Math.sin((t - 0.85) * 90) * Math.exp(-(t - 0.85) * 16) * 8 : 0;
      const whipOut = t > 4.56 ? easeInCubic((t - 4.56) / 0.14) : 0;
      drawBackground(t, shake * 2, driftY * 3 + whipOut * 220);

      // Frame 0: Earth starts mid-upper (y=560 -> 355), Moon already racing down (y=930 -> 1250)!
      const ex = 486 + shake;
      const ey = lerp(520, 360, recP) + driftY * 0.4;
      const er = lerp(102, 74, recP);
      const mx = 486 - shake * 0.6;
      const my = lerp(890, 1218, recP) + driftY * 0.2;
      const mr = lerp(34, 28, recP);

      // Subtle glowing orbital arc sweeping behind them
      ctx.save();
      ctx.strokeStyle = 'rgba(141, 125, 255, 0.22)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 14]);
      ctx.beginPath();
      ctx.arc(486, ey, Math.max(40, my - ey), Math.PI * 0.32, Math.PI * 0.68);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Ghost silhouettes of planets flickering subtly inside the empty chasm (curiosity gap!)
      if (t > 1.25 && t < 4.56) {
        const gp = smooth((t - 1.25) / 0.28) * (1 - whipOut);
        const midTop = ey + er + 14;
        const midBot = my - mr - 14;
        const span = midBot - midTop;
        const ghosts = [
          { r: span * 0.18, y: midTop + span * 0.22, col: '#f09f5e' }, // Jupiter hint
          { r: span * 0.15, y: midTop + span * 0.56, col: '#e8c474', ring: true }, // Saturn hint
          { r: span * 0.068, y: midTop + span * 0.78, col: '#5be6ea' },
          { r: span * 0.065, y: midTop + span * 0.92, col: '#5d86ff' },
        ];
        ghosts.forEach((gh, idx) => {
          const pulse = 0.22 + 0.18 * Math.sin(t * 5.2 - idx * 0.9);
          ctx.save();
          ctx.strokeStyle = gh.col;
          ctx.globalAlpha = gp * pulse;
          ctx.lineWidth = 3;
          ctx.setLineDash([8, 8]);
          ctx.beginPath();
          ctx.arc(486, gh.y, gh.r, 0, Math.PI * 2);
          ctx.stroke();
          if (gh.ring) {
            ctx.beginPath();
            ctx.ellipse(486, gh.y, gh.r * 1.95, gh.r * 0.36, -0.28, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        });
      }

      // Red laser caliper shooting rapidly downward between Earth & Moon!
      const laserTipY = lerp(ey + er + 18, my - mr - 4, easeOutCubic(clamp(t / 0.80, 0, 1)));
      ctx.save();
      // Outer red glow beam
      ctx.strokeStyle = 'rgba(255, 75, 75, 0.36)';
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(486, ey + er + 4);
      ctx.lineTo(486, laserTipY);
      ctx.stroke();
      // Core crimson beam
      ctx.strokeStyle = '#FF4B4B';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(486, ey + er + 4);
      ctx.lineTo(486, laserTipY);
      ctx.stroke();
      // Horizontal caliper end-brackets
      ctx.strokeStyle = '#FF4B4B';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(446, ey + er + 6);
      ctx.lineTo(526, ey + er + 6);
      if (t > 0.72) {
        ctx.moveTo(446, my - mr - 4);
        ctx.lineTo(526, my - mr - 4);
      }
      ctx.stroke();
      // Bright spark at laser tip
      ctx.fillStyle = '#fff3f0';
      ctx.beginPath();
      ctx.arc(486, laserTipY, 9 + 3 * Math.sin(t * 28), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (t > 0.82 && t < 1.38) {
        drawShockRing(486, my - mr, (t - 0.82) / 0.50, '#FF4B4B', 110, 6);
      }

      // Apply slight whip-zoom scale on exit into Jupiter ECU
      if (whipOut > 0) {
        ctx.save();
        ctx.translate(W / 2, H / 2);
        ctx.scale(1 + whipOut * 0.45, 1 + whipOut * 0.45);
        ctx.translate(-W / 2, -H / 2);
      }
      drawPlanet(ctx, planetLib, 'earth', ex, ey, er, { rotation: t * 0.08 });
      drawPlanet(ctx, planetLib, 'moon', mx, my, mr, { rotation: -0.05 });
      if (whipOut > 0) ctx.restore();

      // Big racing distance ticker beside the red beam
      const distKm = t < 0.85 ? lerp(42000, 405500, easeOutCubic(t / 0.85)) : 405500;
      telCard.style.opacity = clamp(1 - whipOut * 1.4, 0, 1).toFixed(3);
      telCard.style.left = '90px';
      telCard.style.top = '724px';
      telLabel.textContent = 'JARAK BUMI → BULAN';
      telValue.textContent = `${fmtId(distKm)} km`;
      telValue.style.color = t >= 0.85 ? '#FFD147' : '#FF4B4B';
      telSub.textContent = t >= 0.85 ? 'APOGEE (TERJAUH)' : 'MENGUKUR...';
      telSub.style.color = t >= 0.85 ? '#3CF2A0' : '#ff9898';

      placePill(pills.hookEarth, ex + er + 18, ey - 10, easeOutBack(clamp((t - 0.12) / 0.25, 0, 1)), 1 - whipOut, 0, 0.5);
      placePill(pills.hookMoon, mx + mr + 20, my + 2, easeOutBack(clamp((t - 0.25) / 0.25, 0, 1)), 1 - whipOut, 0, 0.5);
      if (t > 2.45) {
        const qp = easeOutBack(clamp((t - 2.45) / 0.28, 0, 1), 2.4);
        placePill(pills.hookQuestion, 486, 980, qp * (1 + 0.04 * Math.sin(t * 7)), 1 - whipOut, 0.5, 0.5, -2.5);
      }

      if (whipOut > 0.02) {
        whipStreak.style.opacity = (whipOut * 0.72).toFixed(3);
        whipStreak.style.transform = `translateY(${lerp(200, -180, whipOut).toFixed(0)}px)`;
      }

    // =========================================================================
    // SHOT 2: JUPITER vs EARTH SCALE SHOCK (4.70 - 8.50s)
    // =========================================================================
    } else if (t < 8.50) {
      activeShot = '02_jupiter_vs_earth_ecu';
      const lt = t - 4.70;
      const sliceOut = t > 8.38 ? easeInCubic((t - 8.38) / 0.12) : 0;
      const dollyP = easeOutCubic(clamp(lt / 2.2, 0, 1));
      drawBackground(t, lt * 28, -lt * 10);

      // True ratio 10.97× diameter! Earth diameter = 52 px (r=26) -> Jupiter r = 285 px!
      const earthR = lerp(34, 26, dollyP);
      const jupR = earthR * astro.jupiterToEarthDiameterRatio;
      const earthX = lerp(175, 168, dollyP) - sliceOut * 160;
      const earthY = 820;
      const jupX = lerp(940, 560, easeOutCubic(clamp(lt / 1.15, 0, 1))) + sliceOut * 180;
      const jupY = 820;

      // Subtle comparative equatorial grid line
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 232, 255, 0.25)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 10]);
      ctx.beginPath();
      ctx.moveTo(earthX - earthR - 14, earthY);
      ctx.lineTo(Math.min(900, jupX + jupR * 0.96), jupY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Jupiter massive rotating storm horizon + Earth tiny glowing blue marble!
      drawPlanet(ctx, planetLib, 'jupiter', jupX, jupY, jupR, { rotation: -0.04 + lt * 0.012, haloBoost: 1.25 });
      drawPlanet(ctx, planetLib, 'earth', earthX, earthY, earthR, { rotation: lt * 0.14, haloBoost: 1.4 });

      // 11× Earth diameter copy cascade across Jupiter's equator (7.20 -> 7.92s!)
      if (t > 7.12) {
        const count = Math.min(11, Math.floor((t - 7.12) / 0.068) + 1);
        const startX = jupX - jupR + earthR;
        for (let k = 0; k < count; k++) {
          const cx = startX + k * (earthR * 2);
          if (cx > 940) break;
          const age = t - (7.12 + k * 0.068);
          const sc = easeOutBack(clamp(age / 0.14, 0, 1), 2.5);
          ctx.save();
          ctx.globalAlpha = 0.94;
          ctx.strokeStyle = '#38E8FF';
          ctx.fillStyle = 'rgba(10, 18, 52, 0.72)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(cx, jupY, earthR * sc, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '800 20px "Inter Tight", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(k + 1), cx, jupY + 1);
          ctx.restore();
        }
      }

      // Clean diegetic caliper showing 11× diameter ratio
      if (t > 5.75) {
        const cp = smooth((t - 5.75) / 0.28);
        placePill(pills.jupTitle, 580, 466, easeOutBack(cp), 1 - sliceOut, 0.5, 0.5);
        placePill(pills.jupRatio, 486, 360, easeOutBack(clamp((t - 6.08) / 0.25, 0, 1), 2.3), 1 - sliceOut, 0.5, 0.5, -2);
        placePill(pills.jupVol, 486, 1218, easeOutBack(clamp((t - 6.35) / 0.25, 0, 1)), 1 - sliceOut, 0.5, 0.5);
      }
      placePill(pills.jupEarth, earthX, earthY + earthR + 36, easeOutBack(clamp((lt - 0.15) / 0.25, 0, 1)), 1 - sliceOut, 0.5, 0);

      if (sliceOut > 0.01) {
        whipStreak.style.opacity = (sliceOut * 0.65).toFixed(3);
        whipStreak.style.transform = `translateX(${lerp(200, -200, sliceOut).toFixed(0)}px)`;
      }

    // =========================================================================
    // SHOT 3: GRAPH INSERT OVER COSMIC BACKGROUND (8.50 - 13.70s)
    // =========================================================================
    } else if (t < 13.70) {
      activeShot = '03_apogee_graph_insert';
      drawBackground(t, 40 + (t - 8.5) * 14, (t - 8.5) * 8, 0.72);
      // Faint giant shadowed Earth silhouette far behind graph card for depth!
      ctx.save();
      ctx.globalAlpha = 0.08;
      drawPlanet(ctx, planetLib, 'earth', 920, 410, 290, { rotation: t * 0.02 });
      drawPlanet(ctx, planetLib, 'moon', 95, 1340, 120, { rotation: -0.2 });
      ctx.restore();
      footnote.style.opacity = '0.78';

    // =========================================================================
    // SHOT 4: HERO PLANETS-TO-SCALE STACK + 80ms VACUUM BEAT (13.70 - 19.35s)
    // =========================================================================
    } else if (t < 19.35) {
      activeShot = t >= 15.095 && t < 15.18 ? '04b_vacuum_pre_jupiter' : '04_planets_to_scale_stack';
      const isVac = t >= 15.095 && t < 15.18;
      // Subtle damped screen shake after Jupiter slam (15.18s) & Saturn (16.10s) & Neptune (18.10s)
      let sx = 0, sy = 0;
      if (t >= 15.18 && t < 15.65) {
        const dt = t - 15.18;
        sx += Math.sin(dt * 120) * Math.exp(-dt * 11) * 12;
        sy += Math.cos(dt * 105) * Math.exp(-dt * 12) * 9;
      }
      if (t >= 16.10 && t < 16.40) {
        const dt = t - 16.10;
        sx += Math.sin(dt * 95) * Math.exp(-dt * 14) * 5;
      }

      // Compute gentle zoom toward spare gap at the end of Shot 4 (18.85 -> 19.35s)!
      const zoomEnd = smooth((t - 18.78) / 0.57);
      const camZoom = lerp(1.0, 1.48, zoomEnd);
      const camX = lerp(W / 2, COL_X + 18, zoomEnd) + sx;
      const camY = lerp(H / 2, MOON_Y - 120, zoomEnd) + sy;

      // Vacuum Beat subtly dims stars & pulls focus right before Jupiter slams!
      const dim = isVac ? 0.52 : 1.0;
      drawBackground(t, (camX - W / 2) * 0.5, (t - 13.7) * 6, dim);

      // Compute exact cumulative km locked so far
      let lockedKm = 0;
      for (const p of stackedPlanets) {
        if (t >= p.entryTime) lockedKm = p.cumKm;
      }

      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.scale(camZoom, camZoom);
      ctx.translate(-camX, -camY);

      renderColumnPlanets(t, {
        mode: 'stack',
        zoom: camZoom,
        camX,
        camY,
        showLabels: t < 18.88,
        fillKm: lockedKm,
        railColor: t >= 18.85 ? '#3CF2A0' : 'rgba(141, 125, 255, 0.58)',
      });

      // Emerald spare-gap bracket lights up during [JEDA SFX 18.85-19.35s]!
      if (t >= 18.55) {
        const bp = smooth((t - 18.55) / 0.25);
        ctx.save();
        ctx.strokeStyle = '#3CF2A0';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.globalAlpha = bp;
        const bx = COL_X - 58;
        ctx.beginPath();
        ctx.moveTo(bx + 18, spareTopY);
        ctx.lineTo(bx, spareTopY);
        ctx.lineTo(bx, spareBotY);
        ctx.lineTo(bx + 18, spareBotY);
        ctx.stroke();
        // Luminous mint strip marking the empty corridor!
        ctx.fillStyle = 'rgba(60, 242, 160, 0.24)';
        ctx.fillRect(COL_X - 42, spareTopY, 84, sparePx);
        ctx.restore();
      }
      ctx.restore();

      // Jupiter impact flash (brief luminous cyan-gold bloom!)
      if (t >= 15.18 && t < 15.42) {
        flashOverlay.style.opacity = ((1 - (t - 15.18) / 0.24) * 0.72).toFixed(3);
      }

      // Telemetry counter card (upper-RIGHT clear zone: bottom ~386px, above Jupiter top ~391px!)
      if (t < 18.88) {
        const cIn = smooth((t - 13.70) / 0.22);
        telCard.style.opacity = cIn.toFixed(3);
        telCard.style.left = '590px';
        telCard.style.top = '278px';
        telLabel.textContent = 'TOTAL 7 PLANET';
        telValue.textContent = `${fmtId(lockedKm)} km`;
        telValue.style.color = lockedKm >= 380010 ? '#3CF2A0' : '#FFD147';
        const remain = Math.max(0, astro.surfaceToSurfaceApogeeKm - lockedKm);
        telSub.textContent = `SISA CELAH: ${fmtId(remain)} km`;
        telSub.style.color = lockedKm >= 380010 ? '#3CF2A0' : '#8fdcff';
      }

      // Spare room pill at reveal!
      if (t >= 18.82) {
        const spP = easeOutBack(clamp((t - 18.82) / 0.25, 0, 1));
        const bsy = H / 2 + ((spareTopY + spareBotY) / 2 - camY) * camZoom;
        const bsx = W / 2 + (COL_X - 88 - camX) * camZoom;
        placePill(pills.stackSpare, bsx, bsy, spP, 1, 1, 0.5);
      }

    // =========================================================================
    // SHOT 5: MACRO ECU (3.4× ZOOM) — EARTH SLIPS RIGHT INTO THE GAP! (19.35 - 21.85s)
    // =========================================================================
    } else if (t < 21.85) {
      activeShot = '05_earth_slip_macro_ecu';
      const lt = t - 19.35;
      const zoomIn = easeOutCubic(clamp(lt / 0.42, 0, 1));
      const camZoom = lerp(1.48, 3.45, zoomIn);
      const camX = lerp(COL_X + 18, COL_X + 10, zoomIn);
      const camY = lerp(MOON_Y - 120, slipEarthY - 6, zoomIn);
      const impactShake = t >= 19.95 && t < 20.24 ? Math.sin((t - 19.95) * 110) * Math.exp(-(t - 19.95) * 14) * 5 : 0;

      drawBackground(t, (camX - W / 2) * 0.4, 140 + lt * 10);

      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.scale(camZoom, camZoom);
      ctx.translate(-(camX + impactShake), -camY);

      // Sleek emerald spare corridor highlight (hugs Earth diameter tightly!)
      const cg = ctx.createLinearGradient(COL_X - 30, spareTopY, COL_X + 30, spareTopY);
      cg.addColorStop(0, 'rgba(60, 242, 160, 0.0)');
      cg.addColorStop(0.5, 'rgba(60, 242, 160, 0.18)');
      cg.addColorStop(1, 'rgba(60, 242, 160, 0.0)');
      ctx.fillStyle = cg;
      ctx.fillRect(COL_X - 34, spareTopY, 68, sparePx);

      // Dashed Earth target slot guide before Earth locks in
      if (t < 19.98) {
        ctx.save();
        ctx.strokeStyle = '#38E8FF';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 4]);
        ctx.globalAlpha = 0.72 * (1 - smooth((t - 19.88) / 0.12));
        ctx.beginPath();
        ctx.arc(COL_X, slipEarthY, EARTH_R, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Slipping Earth animation (19.45 -> 19.95s)
      const slipP = clamp((t - 19.45) / 0.50, 0, 1);
      renderColumnPlanets(t, {
        mode: 'pullback',
        zoom: camZoom,
        camX,
        camY,
        showLabels: false,
        showRail: false,
        showEarthSlip: true,
        slipProgress: slipP,
      });

      // Exact lock shockwave + dual emerald residual margins (+/- 2.320 km!)
      if (t >= 19.95) {
        drawShockRing(COL_X, slipEarthY, (t - 19.95) / 0.52, '#3CF2A0', EARTH_R * 2.8, 3.2);
        drawBurstSparks(COL_X, slipEarthY, (t - 19.95) / 0.55, '#7ef2ff', 18, EARTH_R * 2.5, 19);
      }
      if (t >= 20.42) {
        const gp = smooth((t - 20.42) / 0.25);
        ctx.save();
        ctx.globalAlpha = gp;
        ctx.strokeStyle = '#3CF2A0';
        ctx.lineWidth = 1.5;
        // Upper 2.320 km sliver bracket (between Neptune bottom and Earth top)
        ctx.beginPath();
        ctx.moveTo(COL_X + 26, spareTopY);
        ctx.lineTo(COL_X + 34, spareTopY);
        ctx.lineTo(COL_X + 34, slipEarthTop);
        ctx.lineTo(COL_X + 26, slipEarthTop);
        // Lower 2.320 km sliver bracket (between Earth bottom and Moon top)
        ctx.moveTo(COL_X + 26, slipEarthBot);
        ctx.lineTo(COL_X + 34, slipEarthBot);
        ctx.lineTo(COL_X + 34, spareBotY);
        ctx.lineTo(COL_X + 26, spareBotY);
        ctx.stroke();
        // Luminous green ticks inside exact gap
        ctx.fillStyle = 'rgba(60, 242, 160, 0.55)';
        ctx.fillRect(COL_X - 18, spareTopY, 36, slipEarthTop - spareTopY);
        ctx.fillRect(COL_X - 18, slipEarthBot, 36, spareBotY - slipEarthBot);
        ctx.restore();
      }
      ctx.restore();

      // Safe-area Hero payoff pills with crisp Kurzgesagt leader lines!
      if (t >= 19.96) {
        const p1 = easeOutBack(clamp((t - 19.96) / 0.28, 0, 1), 2.6);
        placePill(pills.slipHero, 486, 368, p1, 1, 0.5, 0.5, -2.5);
      }
      if (t >= 20.12) {
        const ep = easeOutBack(clamp((t - 20.12) / 0.22, 0, 1));
        const eSx = W / 2 + (COL_X - EARTH_R - camX) * camZoom;
        const eSy = H / 2 + (slipEarthY - camY) * camZoom;
        svgEl('line', { x1: 356, y1: eSy, x2: eSx - 6, y2: eSy, stroke: '#38E8FF', 'stroke-width': 3, opacity: clamp(ep, 0, 1) }, overlaySvg);
        svgEl('circle', { cx: eSx - 6, cy: eSy, r: 5, fill: '#38E8FF', opacity: clamp(ep, 0, 1) }, overlaySvg);
        placePill(pills.slipEarth, 352, eSy, ep, 1, 1, 0.5);
      }
      if (t >= 20.52) {
        const lp = easeOutBack(clamp((t - 20.52) / 0.24, 0, 1));
        const rSx = W / 2 + (COL_X + 34 - camX) * camZoom;
        const rSy = H / 2 + (spareBotY - 2.5 - camY) * camZoom;
        svgEl('polyline', {
          points: `${rSx + 4},${rSy} ${rSx + 30},${rSy} ${rSx + 44},${rSy + 78} 596,${rSy + 78}`,
          fill: 'none', stroke: '#3CF2A0', 'stroke-width': 3, opacity: clamp(lp, 0, 1),
        }, overlaySvg);
        svgEl('circle', { cx: rSx + 4, cy: rSy, r: 5, fill: '#3CF2A0', opacity: clamp(lp, 0, 1) }, overlaySvg);
        placePill(pills.slipLeftover, 600, rSy + 78, lp, 1, 0, 0.5);
      }
      footnote.style.opacity = '0.78';

    // =========================================================================
    // SHOT 6: COSMIC PULL-BACK + SUMMARY CARD + SEAMLESS LOOP TO FRAME 0 (21.85 - 26.80s)
    // =========================================================================
    } else {
      activeShot = t >= 26.58 ? '06b_seamless_loop_whip' : '06_cosmic_pullback_loop';
      const lt = t - 21.85;
      const pullP = easeOutCubic(clamp(lt / 1.35, 0, 1));
      const loopWhip = t >= 26.58 ? easeInOutCubic((t - 26.58) / 0.22) : 0;

      const camZoom = lerp(3.45, 0.84, pullP);
      const camX = lerp(COL_X + 10, 532, pullP);
      const camY = lerp(slipEarthY - 6, 931, pullP);

      drawBackground(t, (camX - W / 2) * 0.5, -lt * 18);

      if (t < 25.32) {
        ctx.save();
        ctx.translate(W / 2, H / 2);
        ctx.scale(camZoom, camZoom);
        ctx.translate(-camX, -camY);

        renderColumnPlanets(t, {
          mode: t >= 24.75 ? 'retract' : 'pullback',
          zoom: camZoom,
          camX,
          camY,
          showLabels: pullP > 0.72 && t < 24.75,
          showRail: t < 25.20,
          railColor: '#3CF2A0',
          fillKm: astro.eightPlanetsSumKm,
          showEarthSlip: true,
          slipProgress: 1,
        });
        ctx.restore();
      } else {
        // 25.32 -> 26.80s: Smooth seamless morph into EXACT Frame 0 positions & upright rotation (0.00 rad)!
        const morph = easeInOutCubic(clamp((t - 25.32) / 1.48, 0, 1));
        const ex = lerp(W / 2 + (COL_X - 532) * 0.84, 486, morph);
        const ey = lerp(H / 2 + (EARTH_Y - 931) * 0.84, 520, morph);
        const er = lerp(EARTH_R * 0.84, 102, morph);
        const mx = lerp(W / 2 + (COL_X - 532) * 0.84, 486, morph);
        const my = lerp(H / 2 + (MOON_Y - 931) * 0.84, 890, morph);
        const mr = lerp(MOON_R * 0.84, 34, morph);
        const eRot = lerp(t * 0.04, 0, smooth(morph));
        const mRot = lerp(-0.1, -0.05, smooth(morph));

        // Red laser spark re-igniting just like Frame 0!
        if (morph > 0.45) {
          const lp = (morph - 0.45) / 0.55;
          ctx.save();
          ctx.strokeStyle = 'rgba(255, 75, 75, 0.42)';
          ctx.lineWidth = 16 * lp;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(ex, ey + er + 4);
          ctx.lineTo(ex, ey + er + 18);
          ctx.stroke();
          ctx.strokeStyle = '#FF4B4B';
          ctx.lineWidth = 5 * lp;
          ctx.beginPath();
          ctx.moveTo(ex - 36 * lp, ey + er + 6);
          ctx.lineTo(ex + 36 * lp, ey + er + 6);
          ctx.stroke();
          ctx.fillStyle = '#fff3f0';
          ctx.beginPath();
          ctx.arc(ex, ey + er + 18, 9 * lp, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        drawPlanet(ctx, planetLib, 'earth', ex, ey, er, { rotation: eRot });
        drawPlanet(ctx, planetLib, 'moon', mx, my, mr, { rotation: mRot });
      }

      // Summary card pops cleanly at top during pullback hold (23.15 -> 25.15s)
      if (t >= 23.10 && t <= 25.30) {
        const sIn = smooth((t - 23.10) / 0.28);
        const sOut = smooth((t - 24.95) / 0.30);
        const so = sIn * (1 - sOut);
        summaryCard.style.opacity = so.toFixed(3);
        summaryCard.style.transform = `scale(${lerp(0.92, 1.0, easeOutBack(sIn)).toFixed(3)})`;
      }
      if (loopWhip > 0.01) {
        whipStreak.style.opacity = (Math.sin(loopWhip * Math.PI) * 0.45).toFixed(3);
      }
      footnote.style.opacity = t < 25.60 ? '0.78' : '0';
    }

    drawVignette();
    const caption = updateCaption(t);

    return { t, shot: activeShot, caption };
  }

  // Expose QA inspection hook
  window.__QA_STATE__ = {
    kmPx: KM_PX,
    earthY: EARTH_Y,
    earthR: EARTH_R,
    moonY: MOON_Y,
    moonR: MOON_R,
    sparePx,
    spareKm: sparePx / KM_PX,
    slipEarthY,
    slipClearTopPx: slipEarthTop - spareTopY,
    slipClearBotPx: spareBotY - slipEarthBot,
    stacked: stackedPlanets.map((p) => ({
      id: p.id,
      diameterKm: p.diameterKm,
      r: p.r,
      cy: p.cy,
      topY: p.topY,
      botY: p.botY,
      cumKm: p.cumKm,
    })),
    maxOverlapPx: (() => {
      let maxOv = 0;
      const eBot = EARTH_Y + EARTH_R;
      if (stackedPlanets[0].topY < eBot) maxOv = Math.max(maxOv, eBot - stackedPlanets[0].topY);
      for (let i = 0; i < stackedPlanets.length - 1; i++) {
        const gap = stackedPlanets[i + 1].topY - stackedPlanets[i].botY;
        if (gap < 0) maxOv = Math.max(maxOv, -gap);
      }
      if (slipEarthTop < spareTopY) maxOv = Math.max(maxOv, spareTopY - slipEarthTop);
      if (slipEarthBot > spareBotY) maxOv = Math.max(maxOv, slipEarthBot - spareBotY);
      return maxOv;
    })(),
  };

  window.getSafeAreaReport = () => {
    const sa = config.safeArea;
    const issues = [];
    const capRect = captionBox.getBoundingClientRect();
    if (parseFloat(captionBox.style.opacity || '0') > 0.1) {
      if (capRect.left < sa.leftPx - 1) issues.push(`caption left ${capRect.left.toFixed(1)} < ${sa.leftPx}`);
      if (capRect.right > sa.rightPx + 1) issues.push(`caption right ${capRect.right.toFixed(1)} > ${sa.rightPx}`);
      if (capRect.top < sa.topPx - 1) issues.push(`caption top ${capRect.top.toFixed(1)} < ${sa.topPx}`);
      if (capRect.bottom > sa.bottomPx + 1) issues.push(`caption bottom ${capRect.bottom.toFixed(1)} > ${sa.bottomPx}`);
    }
    for (const [key, p] of Object.entries(pills)) {
      if (parseFloat(p.style.opacity || '0') > 0.15) {
        const r = p.getBoundingClientRect();
        if (r.left < sa.leftPx - 2) issues.push(`pill ${key} left ${r.left.toFixed(1)} < ${sa.leftPx}`);
        if (r.right > sa.rightPx + 2) issues.push(`pill ${key} right ${r.right.toFixed(1)} > ${sa.rightPx}`);
        if (r.top < sa.topPx - 2) issues.push(`pill ${key} top ${r.top.toFixed(1)} < ${sa.topPx}`);
        if (r.bottom > sa.bottomPx + 2) issues.push(`pill ${key} bottom ${r.bottom.toFixed(1)} > ${sa.bottomPx}`);
      }
    }
    return { ok: issues.length === 0, issues, captionRect: { left: capRect.left, right: capRect.right, top: capRect.top, bottom: capRect.bottom } };
  };

  window.renderAt = renderAt;
  renderAt(0);
  window.__SCENE_READY__ = true;
}

boot().catch((err) => {
  console.error('BOOT FAILED:', err);
  window.__BOOT_ERROR__ = err.message;
});
