// Procedural high-resolution planet textures & consistent-light Kurzgesagt+ renderer
// Offscreen caches keep 1080x1920 @ 30fps deterministic, razor-sharp even at 3.4x macro zoom!

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(x, a, b) {
  return Math.max(a, Math.min(b, x));
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

const PLANET_META = {
  earth: {
    size: 512,
    haloColor: 'rgba(56, 182, 255, 0.55)',
    rimColor: 'rgba(130, 232, 255, 0.92)',
    base: '#1f74df',
    nightTint: 'rgba(9, 10, 48, 0.80)',
    hasOceanSpec: true,
  },
  moon: {
    size: 384,
    haloColor: 'rgba(176, 166, 235, 0.36)',
    rimColor: 'rgba(232, 228, 255, 0.72)',
    base: '#d8d2ea',
    nightTint: 'rgba(13, 9, 44, 0.84)',
  },
  mercury: {
    size: 256,
    haloColor: 'rgba(162, 152, 198, 0.30)',
    rimColor: 'rgba(222, 214, 240, 0.65)',
    base: '#a79fb8',
    nightTint: 'rgba(15, 10, 44, 0.84)',
  },
  venus: {
    size: 320,
    haloColor: 'rgba(255, 195, 102, 0.45)',
    rimColor: 'rgba(255, 232, 168, 0.85)',
    base: '#f2c16b',
    nightTint: 'rgba(28, 12, 42, 0.80)',
  },
  mars: {
    size: 320,
    haloColor: 'rgba(255, 106, 77, 0.42)',
    rimColor: 'rgba(255, 174, 140, 0.82)',
    base: '#df5c43',
    nightTint: 'rgba(24, 9, 36, 0.82)',
  },
  jupiter: {
    size: 640,
    haloColor: 'rgba(242, 155, 88, 0.42)',
    rimColor: 'rgba(255, 222, 180, 0.80)',
    base: '#e8b382',
    nightTint: 'rgba(19, 10, 42, 0.78)',
  },
  saturn: {
    size: 560,
    haloColor: 'rgba(242, 206, 122, 0.40)',
    rimColor: 'rgba(255, 240, 196, 0.80)',
    base: '#efd293',
    nightTint: 'rgba(20, 12, 42, 0.76)',
    rings: true,
    ringTilt: -0.31,
  },
  uranus: {
    size: 448,
    haloColor: 'rgba(72, 232, 236, 0.44)',
    rimColor: 'rgba(176, 252, 255, 0.86)',
    base: '#7ae8e6',
    nightTint: 'rgba(10, 16, 52, 0.78)',
    iceRing: true,
    ringTilt: 1.18,
  },
  neptune: {
    size: 448,
    haloColor: 'rgba(74, 118, 255, 0.50)',
    rimColor: 'rgba(138, 186, 255, 0.88)',
    base: '#3d6df2',
    nightTint: 'rgba(8, 10, 44, 0.80)',
  },
};

function drawContinents(ctx, S, rnd) {
  // Stylized crisp Kurzgesagt-inspired Earth continents (Indonesian archipelago hint + Eurasia/Africa feel!)
  const landColor = '#34d18c';
  const landShade = '#20a770';
  const shapes = [
    // Upper-left large landmass
    [[-0.36, -0.38], [-0.08, -0.44], [0.06, -0.22], [-0.04, -0.05], [-0.28, 0.04], [-0.46, -0.14]],
    // Right-center landmass
    [[0.16, -0.26], [0.48, -0.32], [0.62, -0.05], [0.46, 0.14], [0.22, 0.05], [0.14, -0.10]],
    // Southern island cluster (subtle nod to maritime Nusantara!)
    [[0.02, 0.22], [0.16, 0.20], [0.24, 0.30], [0.08, 0.34], [-0.06, 0.28]],
    [[0.30, 0.32], [0.46, 0.28], [0.54, 0.42], [0.36, 0.48]],
    [[-0.34, 0.24], [-0.16, 0.28], [-0.12, 0.54], [-0.30, 0.62], [-0.42, 0.40]],
  ];
  const r = S * 0.48;
  const cx = S / 2;
  const cy = S / 2;
  for (const pts of shapes) {
    ctx.beginPath();
    pts.forEach(([px, py], i) => {
      const x = cx + px * r;
      const y = cy + py * r;
      if (i === 0) ctx.moveTo(x, y);
      else {
        const [qx, qy] = pts[i - 1];
        const mx = cx + ((px + qx) / 2) * r;
        const my = cy + ((py + qy) / 2) * r;
        ctx.quadraticCurveTo(cx + qx * r, cy + qy * r, mx, my);
      }
    });
    ctx.closePath();
    ctx.fillStyle = landColor;
    ctx.fill();
    ctx.lineWidth = S * 0.012;
    ctx.strokeStyle = landShade;
    ctx.stroke();
  }
  // Polar ice caps
  ctx.fillStyle = 'rgba(232, 248, 255, 0.88)';
  ctx.beginPath();
  ctx.ellipse(cx, cy - r * 0.90, r * 0.42, r * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.92, r * 0.36, r * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Crisp soft cloud wisps
  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  for (let i = 0; i < 11; i++) {
    const x = cx + (rnd() - 0.5) * r * 1.45;
    const y = cy + (rnd() - 0.5) * r * 1.4;
    const w = r * (0.24 + rnd() * 0.28);
    const h = r * (0.045 + rnd() * 0.04);
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
    ctx.fill();
  }
}

function drawCraters(ctx, cx, cy, r, rnd, dark, mid, light, count) {
  // Maria / dark basins
  for (let i = 0; i < 5; i++) {
    const a = rnd() * Math.PI * 2;
    const d = rnd() * r * 0.58;
    const rx = r * (0.16 + rnd() * 0.18);
    const ry = rx * (0.68 + rnd() * 0.35);
    ctx.fillStyle = mid;
    ctx.beginPath();
    ctx.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, rx, ry, rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  // Sharp shadowed craters
  for (let i = 0; i < count; i++) {
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * r * 0.82;
    const x = cx + Math.cos(a) * d;
    const y = cy + Math.sin(a) * d;
    const cr = r * (0.04 + rnd() * 0.095);
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.arc(x - cr * 0.12, y + cr * 0.10, cr * 1.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(x, y, cr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mid;
    ctx.beginPath();
    ctx.arc(x + cr * 0.14, y - cr * 0.12, cr * 0.78, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGasBands(ctx, cx, cy, r, rnd, palette, wavyAmp, stormOpts = null) {
  // Smooth base vertical gradient
  const grad = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
  palette.forEach((c, idx) => grad.addColorStop(idx / (palette.length - 1), c));
  ctx.fillStyle = grad;
  ctx.fillRect(cx - r - 2, cy - r - 2, r * 2 + 4, r * 2 + 4);

  // Layered turbulent horizontal bands
  const bandCount = stormOpts ? 18 : 13;
  for (let i = 0; i < bandCount; i++) {
    const fy = -0.94 + (i / (bandCount - 1)) * 1.88;
    const y0 = cy + fy * r;
    const bh = r * (0.045 + rnd() * 0.11);
    ctx.fillStyle = palette[i % palette.length];
    ctx.globalAlpha = 0.58 + rnd() * 0.34;
    ctx.beginPath();
    const steps = 16;
    for (let s = 0; s <= steps; s++) {
      const fx = -1.06 + (s / steps) * 2.12;
      const x = cx + fx * r;
      const wy = Math.sin(fx * Math.PI * (2 + (i % 3)) + i * 1.7) * r * wavyAmp;
      if (s === 0) ctx.moveTo(x, y0 - bh / 2 + wy);
      else ctx.lineTo(x, y0 - bh / 2 + wy);
    }
    for (let s = steps; s >= 0; s--) {
      const fx = -1.06 + (s / steps) * 2.12;
      const x = cx + fx * r;
      const wy = Math.sin(fx * Math.PI * (2 + (i % 3)) + i * 1.7 + 0.6) * r * wavyAmp;
      ctx.lineTo(x, y0 + bh / 2 + wy);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Fine bright cloud chevrons / festoons
  for (let i = 0; i < (stormOpts ? 26 : 12); i++) {
    const x = cx + (rnd() - 0.5) * r * 1.7;
    const y = cy + (rnd() - 0.5) * r * 1.5;
    const w = r * (0.14 + rnd() * 0.34);
    const h = r * (0.016 + rnd() * 0.025);
    ctx.fillStyle = rnd() < 0.55 ? 'rgba(255,248,232,0.28)' : 'rgba(92,42,32,0.22)';
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
    ctx.fill();
  }

  // Jupiter Great Red Spot + swirling collar
  if (stormOpts && stormOpts.redSpot) {
    const sx = cx + r * 0.24;
    const sy = cy + r * 0.23;
    const rx = r * 0.21;
    const ry = r * 0.125;
    ctx.save();
    // Turbulent collar wake
    ctx.fillStyle = 'rgba(252, 232, 200, 0.72)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, rx * 1.24, ry * 1.28, -0.04, 0, Math.PI * 2);
    ctx.fill();
    // Outer brick red
    const sg = ctx.createRadialGradient(sx + rx * 0.12, sy - ry * 0.1, rx * 0.08, sx, sy, rx);
    sg.addColorStop(0, '#f38c5a');
    sg.addColorStop(0.52, '#d45134');
    sg.addColorStop(1, '#9c3124');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(sx, sy, rx, ry, -0.04, 0, Math.PI * 2);
    ctx.fill();
    // Inner swirl ring
    ctx.strokeStyle = 'rgba(255, 206, 160, 0.55)';
    ctx.lineWidth = r * 0.016;
    ctx.beginPath();
    ctx.ellipse(sx + rx * 0.04, sy, rx * 0.60, ry * 0.54, -0.04, 0.2, Math.PI * 1.75);
    ctx.stroke();
    // Tiny cream secondary white oval
    ctx.fillStyle = 'rgba(255, 244, 224, 0.85)';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.12, cy + r * 0.42, r * 0.075, r * 0.045, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function buildSprite(id) {
  const meta = PLANET_META[id];
  const S = meta.size;
  const cx = S / 2;
  const cy = S / 2;
  const r = S * 0.48;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  const rnd = mulberry32(id.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 77));

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  // Base fill
  ctx.fillStyle = meta.base;
  ctx.fillRect(0, 0, S, S);

  if (id === 'earth') {
    const og = ctx.createRadialGradient(cx + r * 0.35, cy - r * 0.32, r * 0.12, cx, cy, r * 1.15);
    og.addColorStop(0, '#4bc4ff');
    og.addColorStop(0.55, '#1e7be8');
    og.addColorStop(1, '#0e449c');
    ctx.fillStyle = og;
    ctx.fillRect(0, 0, S, S);
    drawContinents(ctx, S, rnd);
  } else if (id === 'moon') {
    drawCraters(ctx, cx, cy, r, rnd, 'rgba(136,128,162,0.72)', 'rgba(176,170,202,0.45)', 'rgba(244,240,255,0.52)', 22);
  } else if (id === 'mercury') {
    drawCraters(ctx, cx, cy, r, rnd, 'rgba(104,96,128,0.72)', 'rgba(136,128,162,0.48)', 'rgba(218,210,236,0.45)', 20);
  } else if (id === 'venus') {
    drawGasBands(ctx, cx, cy, r, rnd, ['#ffe2a2', '#f0b860', '#d88e42', '#fae09e', '#e5a44d', '#f7cf86'], 0.055);
  } else if (id === 'mars') {
    const mg = ctx.createRadialGradient(cx + r * 0.35, cy - r * 0.25, r * 0.1, cx, cy, r * 1.1);
    mg.addColorStop(0, '#ff8d6b');
    mg.addColorStop(0.6, '#da543b');
    mg.addColorStop(1, '#9c3128');
    ctx.fillStyle = mg;
    ctx.fillRect(0, 0, S, S);
    // Darker basalt plains + Valles Marineris scar
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = 'rgba(138, 42, 34, 0.42)';
      ctx.beginPath();
      ctx.ellipse(cx + (rnd() - 0.5) * r * 1.1, cy + (rnd() - 0.5) * r * 1.1, r * (0.18 + rnd() * 0.22), r * (0.12 + rnd() * 0.14), rnd(), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(102, 26, 22, 0.65)';
    ctx.lineWidth = r * 0.032;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.16, cy + r * 0.04);
    ctx.quadraticCurveTo(cx + r * 0.14, cy + r * 0.14, cx + r * 0.44, cy + r * 0.02);
    ctx.stroke();
    // North polar ice cap
    ctx.fillStyle = 'rgba(255, 240, 234, 0.85)';
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 0.90, r * 0.32, r * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'jupiter') {
    drawGasBands(
      ctx,
      cx,
      cy,
      r,
      rnd,
      ['#b98e70', '#edd4b2', '#d28655', '#f9ebd2', '#b96944', '#f2cfa2', '#e49f68', '#c6734d', '#f5e2c2', '#a87d63'],
      0.032,
      { redSpot: true }
    );
  } else if (id === 'saturn') {
    drawGasBands(
      ctx,
      cx,
      cy,
      r,
      rnd,
      ['#c9ab78', '#f5dfaa', '#dfc07c', '#faecc4', '#caa262', '#ecd194', '#fae9c2', '#b99b68'],
      0.016
    );
  } else if (id === 'uranus') {
    const ug = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
    ug.addColorStop(0, '#c6faf8');
    ug.addColorStop(0.45, '#7de6e6');
    ug.addColorStop(1, '#3fb9ca');
    ctx.fillStyle = ug;
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(220,255,255,0.20)' : 'rgba(42,158,176,0.18)';
      ctx.fillRect(0, cy - r + i * (r * 0.34), S, r * 0.14);
    }
  } else if (id === 'neptune') {
    drawGasBands(
      ctx,
      cx,
      cy,
      r,
      rnd,
      ['#2d4fc4', '#4d82ff', '#3159d8', '#6da2ff', '#2746b4', '#4c7dff', '#1e3a9c'],
      0.030
    );
    // Great Dark Spot
    ctx.fillStyle = 'rgba(20, 32, 118, 0.58)';
    ctx.beginPath();
    ctx.ellipse(cx + r * 0.14, cy + r * 0.16, r * 0.18, r * 0.10, -0.08, 0, Math.PI * 2);
    ctx.fill();
    // Bright methane cirrus streaks
    ctx.fillStyle = 'rgba(202, 232, 255, 0.55)';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.roundRect(cx - r * 0.35 + rnd() * r * 0.6, cy - r * 0.5 + i * r * 0.24, r * (0.28 + rnd() * 0.22), r * 0.025, r * 0.015);
      ctx.fill();
    }
  }

  // --- Consistent upper-right sunlit shading (SINGLE light direction across entire film!) ---
  // Smooth spherical shading — bright sunlit upper-right limb (NO dark moat!) fading into indigo night crescent!
  const shade = ctx.createRadialGradient(
    cx + r * 0.48,
    cy - r * 0.40,
    r * 0.12,
    cx - r * 0.24,
    cy + r * 0.24,
    r * 1.38
  );
  shade.addColorStop(0.0, 'rgba(255, 250, 236, 0.22)');
  shade.addColorStop(0.36, 'rgba(255, 248, 235, 0.03)');
  shade.addColorStop(0.64, 'rgba(18, 12, 54, 0.28)');
  shade.addColorStop(0.84, meta.nightTint);
  shade.addColorStop(1.0, 'rgba(10, 6, 38, 0.88)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, S, S);

  // Crisp Kurzgesagt crescent shadow edge on lower-left
  ctx.fillStyle = 'rgba(12, 8, 42, 0.22)';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.34, cy - r * 0.25, r * 0.99, 0, Math.PI * 2, true);
  ctx.fill('evenodd');

  // Feathered inner Fresnel atmospheric rim glow (tightly clipped, zero detached wireframe!)
  const rimGrad = ctx.createRadialGradient(
    cx - r * 0.12,
    cy + r * 0.10,
    r * 0.84,
    cx,
    cy,
    r
  );
  rimGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
  rimGrad.addColorStop(0.65, 'rgba(255, 255, 255, 0)');
  rimGrad.addColorStop(1.0, meta.rimColor);
  ctx.globalAlpha = 0.62;
  ctx.fillStyle = rimGrad;
  ctx.fillRect(0, 0, S, S);

  // Subtle specular sheen for Earth & gas giants
  ctx.globalAlpha = meta.hasOceanSpec ? 0.26 : 0.12;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(cx + r * 0.38, cy - r * 0.36, r * 0.24, r * 0.13, -0.58, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.restore();
  return { canvas: c, meta, ratio: S / (2 * r) };
}

export function createPlanetLibrary() {
  const sprites = {};
  for (const id of Object.keys(PLANET_META)) {
    sprites[id] = buildSprite(id);
  }
  return sprites;
}

function drawSaturnRings(ctx, x, y, r, isFront, tilt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);

  // Clip half-plane: back half (y <= 0) vs front half (y >= 0)
  ctx.beginPath();
  if (isFront) ctx.rect(-r * 2.6, 0, r * 5.2, r * 1.4);
  else ctx.rect(-r * 2.6, -r * 1.4, r * 5.2, r * 1.4);
  ctx.clip();

  const bands = [
    // [radiusMult, widthMult, color, alpha]
    [1.30, 0.11, '#b89b6e', 0.48], // C ring faint inner
    [1.54, 0.24, '#f0d79e', 0.92], // B ring bright dense
    [1.70, 0.07, '#c7aa77', 0.78],
    // Cassini Division sits cleanly between 1.735 and 1.815!
    [1.92, 0.18, '#e3c88e', 0.80], // A ring outer
    [2.05, 0.035, '#fff0c8', 0.50], // F ring razor crisp
  ];
  for (const [rm, wm, col, alpha] of bands) {
    ctx.strokeStyle = col;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = r * wm;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * rm, r * rm * 0.21, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Planet umbra shadow cast across back-left rings (opposite upper-right light!)
  if (!isFront) {
    ctx.globalAlpha = 0.62;
    ctx.fillStyle = '#090624';
    ctx.beginPath();
    ctx.moveTo(-r * 0.42, -r * 0.04);
    ctx.lineTo(-r * 2.15, -r * 0.46);
    ctx.lineTo(-r * 1.55, -r * 0.56);
    ctx.lineTo(r * 0.22, -r * 0.08);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawUranusRing(ctx, x, y, r, isFront, tilt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.beginPath();
  if (isFront) ctx.rect(-r * 1.8, 0, r * 3.6, r * 1.2);
  else ctx.rect(-r * 1.8, -r * 1.2, r * 3.6, r * 1.2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(182, 250, 255, 0.44)';
  ctx.lineWidth = Math.max(1.5, r * 0.032);
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.48, r * 0.22, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(140, 232, 240, 0.24)';
  ctx.lineWidth = Math.max(1.0, r * 0.02);
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.66, r * 0.25, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawPlanet(ctx, lib, id, x, y, radius, opts = {}) {
  if (radius <= 0.1) return;
  const sprite = lib[id];
  const { meta, canvas, ratio } = sprite;
  const alpha = opts.alpha ?? 1;
  const rotation = opts.rotation ?? 0;
  const haloBoost = opts.haloBoost ?? 1;

  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);

  // 1. Soft atmospheric outer glow halo
  const haloR = radius * (1.85 + 0.28 * (haloBoost - 1));
  const hg = ctx.createRadialGradient(x, y, radius * 0.72, x, y, haloR);
  hg.addColorStop(0, meta.haloColor);
  hg.addColorStop(0.5, meta.haloColor.replace(/[\d.]+\)$/, '0.16)'));
  hg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.arc(x, y, haloR, 0, Math.PI * 2);
  ctx.fill();

  // 2. Back rings (Saturn / Uranus)
  if (meta.rings && opts.showRings !== false) drawSaturnRings(ctx, x, y, radius, false, meta.ringTilt + rotation * 0.2);
  if (meta.iceRing && opts.showRings !== false) drawUranusRing(ctx, x, y, radius, false, meta.ringTilt);

  // 3. Textured planet body (supersampled)
  const drawSize = radius * 2 * ratio;
  if (rotation !== 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.drawImage(canvas, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
    ctx.restore();
  } else {
    ctx.drawImage(canvas, x - drawSize / 2, y - drawSize / 2, drawSize, drawSize);
  }

  // 4. Front rings overlapping planet face
  if (meta.rings && opts.showRings !== false) drawSaturnRings(ctx, x, y, radius, true, meta.ringTilt + rotation * 0.2);
  if (meta.iceRing && opts.showRings !== false) drawUranusRing(ctx, x, y, radius, true, meta.ringTilt);

  ctx.restore();
}
