// Procedural Noise, Bump Maps, Roughness Variation & Label Textures for Tabung Gas LPG 3 kg
// Zero external images — 100% deterministic canvas synthesis with rich micro-detail & NO crushed blacks.
import * as THREE from 'three';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeHash2D(seed) {
  return (x, y) => {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
    n = (n ^ (n >>> 13)) >>> 0;
    n = Math.imul(n, 1274126177) >>> 0;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
}

function valueNoise2D(x, y, hash) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi);
  const b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1);
  const d = hash(xi + 1, yi + 1);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

export function fbm2D(x, y, seed = 17, octaves = 4) {
  const hash = makeHash2D(seed);
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2D(x * freq, y * freq, hash) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return sum / norm;
}

function configureTex(canvas, isColor = true, repeatX = 1, repeatY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// 1. Kitchen Floor Ceramic Tile Set (warm limestone-terrazzo + recessed grout bump + roughness variation)
export function createFloorTileTextures(repeatX = 5, repeatY = 5) {
  const size = 512;
  const cCol = document.createElement('canvas');
  const cBmp = document.createElement('canvas');
  const cRgh = document.createElement('canvas');
  cCol.width = cBmp.width = cRgh.width = size;
  cCol.height = cBmp.height = cRgh.height = size;
  const gx = cCol.getContext('2d');
  const bx = cBmp.getContext('2d');
  const rx = cRgh.getContext('2d');

  const imgCol = gx.createImageData(size, size);
  const imgBmp = bx.createImageData(size, size);
  const imgRgh = rx.createImageData(size, size);

  const tiles = 2;
  const tilePx = size / tiles;
  const grout = 5;
  const rng = mulberry32(4201);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const tx = Math.floor(x / tilePx);
      const ty = Math.floor(y / tilePx);
      const lx = x % tilePx;
      const ly = y % tilePx;
      const isGrout = lx < grout || ly < grout || lx >= tilePx - grout || ly >= tilePx - grout;
      const edgeDist = Math.min(lx, ly, tilePx - 1 - lx, tilePx - 1 - ly);
      const checker = (tx + ty) % 2 === 0;

      const n1 = fbm2D(x * 0.028, y * 0.028, 31 + tx * 7 + ty * 13, 4);
      const n2 = fbm2D(x * 0.11, y * 0.11, 91, 3);

      if (isGrout) {
        const g = 52 + n2 * 16;
        imgCol.data[i] = g + 6;
        imgCol.data[i + 1] = g + 3;
        imgCol.data[i + 2] = g - 2;
        imgCol.data[i + 3] = 255;

        imgBmp.data[i] = imgBmp.data[i + 1] = imgBmp.data[i + 2] = Math.round(35 + n2 * 28);
        imgBmp.data[i + 3] = 255;

        imgRgh.data[i] = imgRgh.data[i + 1] = imgRgh.data[i + 2] = Math.round(220 + n2 * 30);
        imgRgh.data[i + 3] = 255;
      } else {
        const bevel = Math.min(1, (edgeDist - grout) / 9);
        const baseR = checker ? 118 : 74;
        const baseG = checker ? 112 : 76;
        const baseB = checker ? 104 : 80;
        const speck = (n2 > 0.72 ? -12 : 0) + (n1 - 0.5) * 20;
        imgCol.data[i] = Math.min(255, Math.max(0, baseR + speck));
        imgCol.data[i + 1] = Math.min(255, Math.max(0, baseG + speck));
        imgCol.data[i + 2] = Math.min(255, Math.max(0, baseB + speck * 0.9));
        imgCol.data[i + 3] = 255;

        const bmpVal = Math.round(145 + bevel * 70 + (n1 - 0.5) * 24 + (n2 - 0.5) * 18);
        imgBmp.data[i] = imgBmp.data[i + 1] = imgBmp.data[i + 2] = Math.min(255, Math.max(0, bmpVal));
        imgBmp.data[i + 3] = 255;

        // Satin glazed tile with slight scuff roughness variation
        const rghVal = Math.round(92 + (1 - bevel) * 45 + (n1 - 0.5) * 58 + (n2 - 0.5) * 24);
        imgRgh.data[i] = imgRgh.data[i + 1] = imgRgh.data[i + 2] = Math.min(235, Math.max(55, rghVal));
        imgRgh.data[i + 3] = 255;
      }
    }
  }
  gx.putImageData(imgCol, 0, 0);
  bx.putImageData(imgBmp, 0, 0);
  rx.putImageData(imgRgh, 0, 0);

  // Subtle terrazzo mineral flecks
  for (let k = 0; k < 220; k++) {
    const px = rng() * size;
    const py = rng() * size;
    const rad = 0.8 + rng() * 2.1;
    gx.fillStyle = rng() > 0.45 ? 'rgba(130,122,110,0.22)' : 'rgba(235,230,218,0.28)';
    gx.beginPath();
    gx.arc(px, py, rad, 0, Math.PI * 2);
    gx.fill();
  }

  return {
    map: configureTex(cCol, true, repeatX, repeatY),
    bumpMap: configureTex(cBmp, false, repeatX, repeatY),
    roughnessMap: configureTex(cRgh, false, repeatX, repeatY),
  };
}

// 2. Subway Ceramic Backsplash Tiles (crisp white-sage glaze + recessed grout)
export function createBacksplashTextures(repeatX = 4, repeatY = 2) {
  const w = 512;
  const h = 256;
  const cCol = document.createElement('canvas');
  const cBmp = document.createElement('canvas');
  const cRgh = document.createElement('canvas');
  cCol.width = cBmp.width = cRgh.width = w;
  cCol.height = cBmp.height = cRgh.height = h;
  const gx = cCol.getContext('2d');
  const bx = cBmp.getContext('2d');
  const rx = cRgh.getContext('2d');

  const cols = 4;
  const rows = 4;
  const tw = w / cols;
  const th = h / rows;
  const grout = 4;
  const rng = mulberry32(9902);

  // Grout base
  gx.fillStyle = '#5c6462';
  gx.fillRect(0, 0, w, h);
  bx.fillStyle = '#2e2e2e';
  bx.fillRect(0, 0, w, h);
  rx.fillStyle = '#e8e8e8';
  rx.fillRect(0, 0, w, h);

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (tw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * tw + offset + grout * 0.5;
      const y = r * th + grout * 0.5;
      const bw = tw - grout;
      const bh = th - grout;
      const tint = Math.round((rng() - 0.5) * 14);
      const R = 176 + tint;
      const G = 186 + tint;
      const B = 182 + tint;

      const grad = gx.createLinearGradient(x, y, x, y + bh);
      grad.addColorStop(0, `rgb(${R + 8},${G + 8},${B + 8})`);
      grad.addColorStop(0.5, `rgb(${R},${G},${B})`);
      grad.addColorStop(1, `rgb(${R - 9},${G - 9},${B - 8})`);
      gx.fillStyle = grad;
      gx.fillRect(x, y, bw, bh);

      bx.fillStyle = '#dcdcdc';
      bx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      bx.strokeStyle = '#999999';
      bx.lineWidth = 3;
      bx.strokeRect(x + 1, y + 1, bw - 2, bh - 2);

      const rv = Math.round(48 + rng() * 34);
      rx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rx.fillRect(x, y, bw, bh);
    }
  }

  return {
    map: configureTex(cCol, true, repeatX, repeatY),
    bumpMap: configureTex(cBmp, false, repeatX, repeatY),
    roughnessMap: configureTex(cRgh, false, repeatX, repeatY),
  };
}

// 3. Plaster Kitchen Wall (warm cream/sand with procedural trowel texture)
export function createPlasterTextures(repeatX = 2.5, repeatY = 2) {
  const size = 512;
  const cCol = document.createElement('canvas');
  const cBmp = document.createElement('canvas');
  const cRgh = document.createElement('canvas');
  cCol.width = cBmp.width = cRgh.width = size;
  cCol.height = cBmp.height = cRgh.height = size;
  const gx = cCol.getContext('2d');
  const bx = cBmp.getContext('2d');
  const rx = cRgh.getContext('2d');
  const imgC = gx.createImageData(size, size);
  const imgB = bx.createImageData(size, size);
  const imgR = rx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const n1 = fbm2D(x * 0.018, y * 0.018, 121, 4);
      const n2 = fbm2D(x * 0.09, y * 0.09, 251, 3);
      const shift = (n1 - 0.5) * 18 + (n2 - 0.5) * 9;
      imgC.data[i] = Math.min(255, Math.max(0, 142 + shift));
      imgC.data[i + 1] = Math.min(255, Math.max(0, 134 + shift));
      imgC.data[i + 2] = Math.min(255, Math.max(0, 124 + shift));
      imgC.data[i + 3] = 255;

      const b = Math.round(128 + (n1 - 0.5) * 90 + (n2 - 0.5) * 55);
      imgB.data[i] = imgB.data[i + 1] = imgB.data[i + 2] = Math.min(255, Math.max(0, b));
      imgB.data[i + 3] = 255;

      const r = Math.round(196 + (n1 - 0.5) * 34 + (n2 - 0.5) * 18);
      imgR.data[i] = imgR.data[i + 1] = imgR.data[i + 2] = Math.min(245, Math.max(150, r));
      imgR.data[i + 3] = 255;
    }
  }
  gx.putImageData(imgC, 0, 0);
  bx.putImageData(imgB, 0, 0);
  rx.putImageData(imgR, 0, 0);

  return {
    map: configureTex(cCol, true, repeatX, repeatY),
    bumpMap: configureTex(cBmp, false, repeatX, repeatY),
    roughnessMap: configureTex(cRgh, false, repeatX, repeatY),
  };
}

// 4. Warm Wood Cabinet Grain
export function createWoodTextures(repeatX = 1.5, repeatY = 1.5) {
  const size = 512;
  const cCol = document.createElement('canvas');
  const cBmp = document.createElement('canvas');
  const cRgh = document.createElement('canvas');
  cCol.width = cBmp.width = cRgh.width = size;
  cCol.height = cBmp.height = cRgh.height = size;
  const gx = cCol.getContext('2d');
  const bx = cBmp.getContext('2d');
  const rx = cRgh.getContext('2d');
  const imgC = gx.createImageData(size, size);
  const imgB = bx.createImageData(size, size);
  const imgR = rx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const warp = fbm2D(x * 0.012, y * 0.035, 311, 3) * 10;
      const ring = Math.sin((x * 0.095 + warp) * 1.6) * 0.5 + 0.5;
      const fine = fbm2D(x * 0.14, y * 0.025, 319, 3);
      const v = ring * 0.65 + fine * 0.35;

      imgC.data[i] = Math.round(92 + v * 46);
      imgC.data[i + 1] = Math.round(62 + v * 32);
      imgC.data[i + 2] = Math.round(36 + v * 20);
      imgC.data[i + 3] = 255;

      const b = Math.round(90 + v * 120);
      imgB.data[i] = imgB.data[i + 1] = imgB.data[i + 2] = b;
      imgB.data[i + 3] = 255;

      const r = Math.round(115 + (1 - v) * 65);
      imgR.data[i] = imgR.data[i + 1] = imgR.data[i + 2] = r;
      imgR.data[i + 3] = 255;
    }
  }
  gx.putImageData(imgC, 0, 0);
  bx.putImageData(imgB, 0, 0);
  rx.putImageData(imgR, 0, 0);

  return {
    map: configureTex(cCol, true, repeatX, repeatY),
    bumpMap: configureTex(cBmp, false, repeatX, repeatY),
    roughnessMap: configureTex(cRgh, false, repeatX, repeatY),
  };
}

// 5. Terrazzo Granite Countertop
export function createCountertopTextures(repeatX = 3, repeatY = 1) {
  const size = 512;
  const cCol = document.createElement('canvas');
  const cBmp = document.createElement('canvas');
  const cRgh = document.createElement('canvas');
  cCol.width = cBmp.width = cRgh.width = size;
  cCol.height = cBmp.height = cRgh.height = size;
  const gx = cCol.getContext('2d');
  const bx = cBmp.getContext('2d');
  const rx = cRgh.getContext('2d');

  gx.fillStyle = '#9c968d';
  gx.fillRect(0, 0, size, size);
  bx.fillStyle = '#909090';
  bx.fillRect(0, 0, size, size);
  rx.fillStyle = '#484848';
  rx.fillRect(0, 0, size, size);

  const rng = mulberry32(5512);
  const chipColors = ['#9c958b', '#75706a', '#c4b39c', '#eeeae2', '#5d666e', '#b99f84'];
  for (let i = 0; i < 620; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const w = 2 + rng() * 9;
    const h = 2 + rng() * 7;
    gx.save();
    gx.translate(x, y);
    gx.rotate(rng() * Math.PI);
    gx.fillStyle = chipColors[Math.floor(rng() * chipColors.length)];
    gx.globalAlpha = 0.45 + rng() * 0.45;
    gx.fillRect(-w / 2, -h / 2, w, h);
    gx.restore();

    const bv = Math.round(115 + rng() * 70);
    bx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bx.fillRect(x, y, w * 0.7, h * 0.7);

    const rv = Math.round(38 + rng() * 64);
    rx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rx.fillRect(x, y, w, h);
  }

  return {
    map: configureTex(cCol, true, repeatX, repeatY),
    bumpMap: configureTex(cBmp, false, repeatX, repeatY),
    roughnessMap: configureTex(cRgh, false, repeatX, repeatY),
  };
}

// 6. Iconic Indonesian 3 kg LPG "Gas Melon" Painted Steel (lime-emerald enamel, scuffs, red safety band, stencil text!)
export function createLpgBodyTextures() {
  const w = 1024;
  const h = 512;
  const cCol = document.createElement('canvas');
  const cBmp = document.createElement('canvas');
  const cRgh = document.createElement('canvas');
  cCol.width = cBmp.width = cRgh.width = w;
  cCol.height = cBmp.height = cRgh.height = h;
  const gx = cCol.getContext('2d');
  const bx = cBmp.getContext('2d');
  const rx = cRgh.getContext('2d');

  // Procedural orange-peel steel coat
  const imgC = gx.createImageData(w, h);
  const imgB = bx.createImageData(w, h);
  const imgR = rx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const n1 = fbm2D(x * 0.035, y * 0.035, 701, 4);
      const n2 = fbm2D(x * 0.14, y * 0.14, 709, 3);
      // Slight real-world patina & scuff marks near bottom and weld band
      const vNorm = y / h;
      const edgeWear = (vNorm < 0.09 || vNorm > 0.87) ? Math.max(0, (n1 - 0.45) * 1.4) : 0;
      const sc = (n1 - 0.5) * 18 + (n2 - 0.5) * 9;

      // Iconic vibrant emerald "Melon" LPG green (deep rich powder-coat enamel!)
      imgC.data[i] = Math.min(255, Math.max(0, 58 + sc + edgeWear * 26));
      imgC.data[i + 1] = Math.min(255, Math.max(0, 148 + sc * 0.9 - edgeWear * 16));
      imgC.data[i + 2] = Math.min(255, Math.max(0, 46 + sc * 0.5 + edgeWear * 12));
      imgC.data[i + 3] = 255;

      // Orange peel + fine steel grain bump
      const b = Math.round(128 + (n2 - 0.5) * 48 + (n1 - 0.5) * 28);
      imgB.data[i] = imgB.data[i + 1] = imgB.data[i + 2] = Math.min(255, Math.max(0, b));
      imgB.data[i + 3] = 255;

      // Glossy powder coat with matte worn scuffs
      const r = Math.round(68 + n1 * 56 + edgeWear * 95);
      imgR.data[i] = imgR.data[i + 1] = imgR.data[i + 2] = Math.min(235, Math.max(45, r));
      imgR.data[i + 3] = 255;
    }
  }
  gx.putImageData(imgC, 0, 0);
  bx.putImageData(imgB, 0, 0);
  rx.putImageData(imgR, 0, 0);

  // Subtle horizontal center weld seam darkening & raised bump
  const weldY = h * 0.50;
  gx.fillStyle = 'rgba(42, 86, 26, 0.35)';
  gx.fillRect(0, weldY - 5, w, 10);
  bx.fillStyle = '#e8e8e8';
  bx.fillRect(0, weldY - 4, w, 8);
  rx.fillStyle = '#b4b4b4';
  rx.fillRect(0, weldY - 5, w, 10);

  // Iconic red shoulder safety ring stripe
  gx.fillStyle = '#c8342a';
  gx.fillRect(0, h * 0.145, w, 24);
  gx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  gx.fillRect(0, h * 0.145, w, 4);

  // Front & back stenciled markings (SNI 1452 & 3 KG — generic educational style)
  for (const cx of [w * 0.25, w * 0.75]) {
    gx.save();
    gx.textAlign = 'center';
    gx.fillStyle = '#ffffff';
    gx.font = '800 54px "Montserrat", sans-serif';
    gx.fillText('LPG 3 KG', cx, h * 0.42);
    gx.fillStyle = '#ffd147';
    gx.font = '700 22px "JetBrains Mono", monospace';
    gx.fillText('UJI PECAH > 108 BAR', cx, h * 0.62);
    gx.fillStyle = 'rgba(255,255,255,0.92)';
    gx.font = '600 18px "Inter", sans-serif';
    gx.fillText('STANDAR SNI 1452', cx, h * 0.68);
    gx.fillStyle = '#d62f26';
    gx.fillRect(cx - 105, h * 0.725, 210, 30);
    gx.fillStyle = '#ffffff';
    gx.font = '700 16px "Inter", sans-serif';
    gx.fillText('JAUHKAN DARI API', cx, h * 0.725 + 21);
    gx.restore();
  }

  // Soft scuff scratches (roughness + slight metallic glint)
  const rng = mulberry32(31415);
  for (let i = 0; i < 45; i++) {
    const sx = rng() * w;
    const sy = rng() * h;
    const len = 12 + rng() * 34;
    const ang = (rng() - 0.5) * 0.7;
    gx.save();
    gx.translate(sx, sy);
    gx.rotate(ang);
    gx.fillStyle = 'rgba(210,224,200,0.22)';
    gx.fillRect(-len / 2, 0, len, 1.5);
    gx.restore();

    rx.save();
    rx.translate(sx, sy);
    rx.rotate(ang);
    rx.fillStyle = 'rgb(195,195,195)';
    rx.fillRect(-len / 2, 0, len, 2.2);
    rx.restore();
  }

  return {
    map: configureTex(cCol, true, 1, 1),
    bumpMap: configureTex(cBmp, false, 1, 1),
    roughnessMap: configureTex(cRgh, false, 1, 1),
  };
}

// 7. Brushed Stainless Steel (stove top, hood, sink/pot)
export function createBrushedSteelTextures(repeatX = 2, repeatY = 2) {
  const size = 256;
  const cCol = document.createElement('canvas');
  const cBmp = document.createElement('canvas');
  const cRgh = document.createElement('canvas');
  cCol.width = cBmp.width = cRgh.width = size;
  cCol.height = cBmp.height = cRgh.height = size;
  const gx = cCol.getContext('2d');
  const bx = cBmp.getContext('2d');
  const rx = cRgh.getContext('2d');
  const rng = mulberry32(8088);

  gx.fillStyle = '#c8ced4';
  gx.fillRect(0, 0, size, size);
  bx.fillStyle = '#808080';
  bx.fillRect(0, 0, size, size);
  rx.fillStyle = '#606060';
  rx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const shade = Math.round(188 + (rng() - 0.5) * 30);
    gx.fillStyle = `rgba(${shade},${shade + 4},${shade + 8},0.55)`;
    gx.fillRect(0, y, size, 1);

    const b = Math.round(110 + (rng() - 0.5) * 60);
    bx.fillStyle = `rgb(${b},${b},${b})`;
    bx.fillRect(0, y, size, 1);

    const r = Math.round(62 + rng() * 58);
    rx.fillStyle = `rgb(${r},${r},${r})`;
    rx.fillRect(0, y, size, 1);
  }

  return {
    map: configureTex(cCol, true, repeatX, repeatY),
    bumpMap: configureTex(cBmp, false, repeatX, repeatY),
    roughnessMap: configureTex(cRgh, false, repeatX, repeatY),
  };
}

// 8. Regulator Pressure Gauge Dial Face
export function createGaugeDialTexture() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f5f2ea';
  ctx.beginPath();
  ctx.arc(s / 2, s / 2, s * 0.48, 0, Math.PI * 2);
  ctx.fill();

  // Arcs: green normal, yellow warn, red overpressure
  const drawArc = (a0, a1, col) => {
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, s * 0.36, a0, a1);
    ctx.strokeStyle = col;
    ctx.lineWidth = 18;
    ctx.stroke();
  };
  drawArc(Math.PI * 0.78, Math.PI * 1.45, '#3aa856');
  drawArc(Math.PI * 1.45, Math.PI * 1.85, '#f0b829');
  drawArc(Math.PI * 1.85, Math.PI * 2.22, '#e23b3b');

  // Ticks
  ctx.strokeStyle = '#1b222c';
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.78 + (i / 10) * Math.PI * 1.44;
    ctx.lineWidth = i % 2 === 0 ? 5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(s / 2 + Math.cos(a) * 74, s / 2 + Math.sin(a) * 74);
    ctx.lineTo(s / 2 + Math.cos(a) * 98, s / 2 + Math.sin(a) * 98);
    ctx.stroke();
  }
  ctx.fillStyle = '#1b222c';
  ctx.textAlign = 'center';
  ctx.font = '800 28px "JetBrains Mono", monospace';
  ctx.fillText('BAR', s / 2, s * 0.76);
  ctx.font = '700 22px "Montserrat", sans-serif';
  ctx.fillText('8', s / 2 - 44, s * 0.62);
  ctx.fillText('108', s / 2 + 40, s * 0.62);

  // Needle pointing at normal ~8 bar
  ctx.strokeStyle = '#d12c2c';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(s / 2, s / 2);
  ctx.lineTo(s / 2 - 52, s / 2 + 24);
  ctx.stroke();
  ctx.fillStyle = '#1b222c';
  ctx.beginPath();
  ctx.arc(s / 2, s / 2, 12, 0, Math.PI * 2);
  ctx.fill();

  return configureTex(c, true, 1, 1);
}

// 9. Braided Orange Rubber LPG Hose Texture (ribbed bump!)
export function createHoseTextures() {
  const size = 256;
  const cCol = document.createElement('canvas');
  const cBmp = document.createElement('canvas');
  cCol.width = cBmp.width = size;
  cCol.height = cBmp.height = size;
  const gx = cCol.getContext('2d');
  const bx = cBmp.getContext('2d');

  gx.fillStyle = '#dc6b28';
  gx.fillRect(0, 0, size, size);
  bx.fillStyle = '#808080';
  bx.fillRect(0, 0, size, size);

  // Diagonal woven braid
  for (let i = -size; i < size * 2; i += 16) {
    gx.strokeStyle = 'rgba(255, 162, 84, 0.35)';
    gx.lineWidth = 5;
    gx.beginPath(); gx.moveTo(i, 0); gx.lineTo(i + size, size); gx.stroke();
    gx.strokeStyle = 'rgba(130, 52, 14, 0.32)';
    gx.beginPath(); gx.moveTo(i, size); gx.lineTo(i + size, 0); gx.stroke();

    bx.strokeStyle = 'rgba(220,220,220,0.65)';
    bx.lineWidth = 5;
    bx.beginPath(); bx.moveTo(i, 0); bx.lineTo(i + size, size); bx.stroke();
    bx.strokeStyle = 'rgba(60,60,60,0.6)';
    bx.beginPath(); bx.moveTo(i, size); bx.lineTo(i + size, 0); bx.stroke();
  }

  return {
    map: configureTex(cCol, true, 1, 8),
    bumpMap: configureTex(cBmp, false, 1, 8),
  };
}

// 10. Soft radial puff sprite texture (for volumetric vapor/smoke/ember particles)
export function createSoftPuffTexture() {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s / 2);
  grad.addColorStop(0.0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.58)');
  grad.addColorStop(0.72, 'rgba(255,255,255,0.16)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// 11. Subtle Scorch Decal (post-ignition floor/wall tint)
export function createScorchDecalTexture() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(s / 2, s / 2, 8, s / 2, s / 2, s * 0.48);
  grad.addColorStop(0.0, 'rgba(38, 30, 26, 0.72)');
  grad.addColorStop(0.45, 'rgba(54, 42, 34, 0.42)');
  grad.addColorStop(0.78, 'rgba(72, 58, 46, 0.16)');
  grad.addColorStop(1.0, 'rgba(72, 58, 46, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
