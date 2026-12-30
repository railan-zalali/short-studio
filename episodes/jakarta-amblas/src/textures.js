// Procedural PBR texture factory for Jakarta Amblas 3D coastal cutaway.
// Generates deterministic procedural noise (value noise + fBM), bump maps,
// roughness variation maps, corrugated metal, terracotta tiles, soil strata,
// water caustics, and crisp high-DPI elevation ruler textures.
import * as THREE from 'three';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(x, y, seed) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

function tileableValueNoise(u, v, freq, seed) {
  const x = u * freq;
  const y = v * freq;
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = smooth(x - xi);
  const yf = smooth(y - yi);
  const x0 = ((xi % freq) + freq) % freq;
  const y0 = ((yi % freq) + freq) % freq;
  const x1 = (x0 + 1) % freq;
  const y1 = (y0 + 1) % freq;
  const v00 = hash2(x0, y0, seed);
  const v10 = hash2(x1, y0, seed);
  const v01 = hash2(x0, y1, seed);
  const v11 = hash2(x1, y1, seed);
  const a = v00 + (v10 - v00) * xf;
  const b = v01 + (v11 - v01) * xf;
  return a + (b - a) * yf;
}

function fbmTileable(u, v, baseFreq, octaves, seed) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let f = baseFreq;
  for (let o = 0; o < octaves; o++) {
    sum += tileableValueNoise(u, v, f, seed + o * 97) * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2;
  }
  return sum / norm;
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toTexture(canvas, { repeatX = 1, repeatY = 1, isColor = true, aniso = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = aniso;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSeawallConcreteTextures(seed = 101) {
  const w = 512, h = 512;
  const cCol = makeCanvas(w, h);
  const cBmp = makeCanvas(w, h);
  const cRgh = makeCanvas(w, h);
  const gCol = cCol.getContext('2d');
  const gBmp = cBmp.getContext('2d');
  const gRgh = cRgh.getContext('2d');

  const imgCol = gCol.createImageData(w, h);
  const imgBmp = gBmp.createImageData(w, h);
  const imgRgh = gRgh.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    // Wet tidal zone near bottom of wall (v > 0.52)
    const wet = smooth(Math.min(1, Math.max(0, (v - 0.44) / 0.22)));
    const algae = smooth(Math.min(1, Math.max(0, (v - 0.58) / 0.20)));
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const n1 = fbmTileable(u, v, 8, 4, seed);
      const n2 = fbmTileable(u * 2, v, 16, 3, seed + 17);
      const drip = fbmTileable(u, v * 0.25, 24, 3, seed + 41);
      const seamX = Math.abs((u * 4) % 1 - 0.5) > 0.485 ? 1 : 0;
      const seamY = Math.abs((v * 5) % 1 - 0.5) > 0.482 ? 1 : 0;
      const seam = Math.max(seamX, seamY);

      const base = 166 + (n1 - 0.5) * 44 + (n2 - 0.5) * 18 - drip * 22 - seam * 38;
      // Darken wet band slightly and tint bottom with subtle teal-green sea algae
      let r = base * (1 - wet * 0.34) - algae * 26;
      let g = base * (1 - wet * 0.26) - algae * 8;
      let b = base * (1 - wet * 0.20) - algae * 20;

      // Subtle rust bleed under top joints
      const rustMask = Math.max(0, drip - 0.62) * (1 - wet * 0.5) * 1.4;
      r += rustMask * 48;
      g += rustMask * 14;
      b -= rustMask * 18;

      const idx = (y * w + x) * 4;
      imgCol.data[idx] = Math.max(38, Math.min(240, r));
      imgCol.data[idx + 1] = Math.max(44, Math.min(240, g));
      imgCol.data[idx + 2] = Math.max(46, Math.min(240, b));
      imgCol.data[idx + 3] = 255;

      const bmp = Math.max(0, Math.min(255, 130 + (n1 - 0.5) * 90 + (n2 - 0.5) * 80 - seam * 105));
      imgBmp.data[idx] = imgBmp.data[idx + 1] = imgBmp.data[idx + 2] = bmp;
      imgBmp.data[idx + 3] = 255;

      // Roughness: dry concrete 0.88 -> wet tidal band 0.16..0.30!
      const dryRgh = 0.82 + (n2 - 0.5) * 0.18;
      const wetRgh = 0.16 + n1 * 0.18;
      const rghVal = Math.max(0.10, Math.min(0.98, dryRgh * (1 - wet) + wetRgh * wet));
      const rb = Math.round(rghVal * 255);
      imgRgh.data[idx] = imgRgh.data[idx + 1] = imgRgh.data[idx + 2] = rb;
      imgRgh.data[idx + 3] = 255;
    }
  }
  gCol.putImageData(imgCol, 0, 0);
  gBmp.putImageData(imgBmp, 0, 0);
  gRgh.putImageData(imgRgh, 0, 0);

  return {
    map: toTexture(cCol, { repeatX: 2.2, repeatY: 1, isColor: true }),
    bumpMap: toTexture(cBmp, { repeatX: 2.2, repeatY: 1, isColor: false }),
    roughnessMap: toTexture(cRgh, { repeatX: 2.2, repeatY: 1, isColor: false }),
  };
}

export function createAsphaltTextures(seed = 202) {
  const w = 512, h = 512;
  const cCol = makeCanvas(w, h);
  const cBmp = makeCanvas(w, h);
  const cRgh = makeCanvas(w, h);
  const gCol = cCol.getContext('2d');
  const gBmp = cBmp.getContext('2d');
  const gRgh = cRgh.getContext('2d');
  const imgCol = gCol.createImageData(w, h);
  const imgBmp = gBmp.createImageData(w, h);
  const imgRgh = gRgh.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const agg = fbmTileable(u, v, 32, 3, seed);
      const patch = fbmTileable(u, v, 5, 3, seed + 13);
      const puddle = smooth(Math.min(1, Math.max(0, (patch - 0.56) / 0.14)));

      // Crisp slate-grey asphalt (never pure black)
      let lum = 76 + (agg - 0.5) * 38 + (patch - 0.5) * 18;
      lum *= 1 - puddle * 0.28;
      const idx = (y * w + x) * 4;
      imgCol.data[idx] = Math.max(36, lum - 2);
      imgCol.data[idx + 1] = Math.max(40, lum);
      imgCol.data[idx + 2] = Math.max(48, lum + 8 + puddle * 14);
      imgCol.data[idx + 3] = 255;

      const bmp = Math.max(0, Math.min(255, (128 + (agg - 0.5) * 180) * (1 - puddle * 0.85) + 128 * puddle * 0.85));
      imgBmp.data[idx] = imgBmp.data[idx + 1] = imgBmp.data[idx + 2] = bmp;
      imgBmp.data[idx + 3] = 255;

      // Damp puddles glisten sharply (0.10) vs rough dry aggregate (0.88)
      const rgh = (0.84 + (agg - 0.5) * 0.18) * (1 - puddle) + 0.10 * puddle;
      const rb = Math.round(Math.max(0.08, Math.min(0.98, rgh)) * 255);
      imgRgh.data[idx] = imgRgh.data[idx + 1] = imgRgh.data[idx + 2] = rb;
      imgRgh.data[idx + 3] = 255;
    }
  }
  gCol.putImageData(imgCol, 0, 0);
  gBmp.putImageData(imgBmp, 0, 0);
  gRgh.putImageData(imgRgh, 0, 0);

  // Subtle dashed white road markings
  gCol.fillStyle = 'rgba(242, 238, 224, 0.82)';
  for (let i = 0; i < 4; i++) {
    gCol.fillRect(i * 128 + 20, 246, 70, 20);
  }
  return {
    map: toTexture(cCol, { repeatX: 1, repeatY: 1, isColor: true }),
    bumpMap: toTexture(cBmp, { repeatX: 1, repeatY: 1, isColor: false }),
    roughnessMap: toTexture(cRgh, { repeatX: 1, repeatY: 1, isColor: false }),
  };
}

export function createPlasterTextures(hexColor, seed = 303) {
  const w = 256, h = 256;
  const cCol = makeCanvas(w, h);
  const cBmp = makeCanvas(w, h);
  const cRgh = makeCanvas(w, h);
  const gCol = cCol.getContext('2d');
  const gBmp = cBmp.getContext('2d');
  const gRgh = cRgh.getContext('2d');
  const base = new THREE.Color(hexColor);
  const imgCol = gCol.createImageData(w, h);
  const imgBmp = gBmp.createImageData(w, h);
  const imgRgh = gRgh.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    const damp = smooth(Math.min(1, Math.max(0, (v - 0.72) / 0.28)));
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const n = fbmTileable(u, v, 10, 4, seed);
      const fine = fbmTileable(u, v, 28, 2, seed + 29);
      const mod = 0.88 + n * 0.20 + (fine - 0.5) * 0.08 - damp * 0.22;
      const idx = (y * w + x) * 4;
      imgCol.data[idx] = Math.min(255, Math.max(30, base.r * 255 * mod));
      imgCol.data[idx + 1] = Math.min(255, Math.max(32, base.g * 255 * mod));
      imgCol.data[idx + 2] = Math.min(255, Math.max(36, base.b * 255 * mod));
      imgCol.data[idx + 3] = 255;

      const bmp = Math.max(0, Math.min(255, 128 + (fine - 0.5) * 140 + (n - 0.5) * 70));
      imgBmp.data[idx] = imgBmp.data[idx + 1] = imgBmp.data[idx + 2] = bmp;
      imgBmp.data[idx + 3] = 255;

      const rgh = Math.round(Math.max(0.45, Math.min(0.96, 0.78 + (n - 0.5) * 0.22 - damp * 0.26)) * 255);
      imgRgh.data[idx] = imgRgh.data[idx + 1] = imgRgh.data[idx + 2] = rgh;
      imgRgh.data[idx + 3] = 255;
    }
  }
  gCol.putImageData(imgCol, 0, 0);
  gBmp.putImageData(imgBmp, 0, 0);
  gRgh.putImageData(imgRgh, 0, 0);
  return {
    map: toTexture(cCol, { isColor: true }),
    bumpMap: toTexture(cBmp, { isColor: false }),
    roughnessMap: toTexture(cRgh, { isColor: false }),
  };
}

export function createCorrugatedZincTextures(tint = '#7d929f', seed = 404) {
  const w = 256, h = 256;
  const cCol = makeCanvas(w, h);
  const cBmp = makeCanvas(w, h);
  const cRgh = makeCanvas(w, h);
  const gCol = cCol.getContext('2d');
  const gBmp = cBmp.getContext('2d');
  const gRgh = cRgh.getContext('2d');
  const base = new THREE.Color(tint);
  const imgCol = gCol.createImageData(w, h);
  const imgBmp = gBmp.createImageData(w, h);
  const imgRgh = gRgh.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const ridge = 0.5 + 0.5 * Math.sin(u * Math.PI * 2 * 18);
      const n = fbmTileable(u, v, 6, 3, seed);
      const rust = smooth(Math.min(1, Math.max(0, (n - 0.58) / 0.22)));
      let r = base.r * 255 * (0.82 + ridge * 0.26) * (1 - rust * 0.2) + rust * 112;
      let g = base.g * 255 * (0.82 + ridge * 0.26) * (1 - rust * 0.45) + rust * 52;
      let b = base.b * 255 * (0.82 + ridge * 0.26) * (1 - rust * 0.65) + rust * 24;
      const idx = (y * w + x) * 4;
      imgCol.data[idx] = Math.min(255, Math.max(20, r));
      imgCol.data[idx + 1] = Math.min(255, Math.max(20, g));
      imgCol.data[idx + 2] = Math.min(255, Math.max(20, b));
      imgCol.data[idx + 3] = 255;

      const bmp = Math.round(ridge * 220 + n * 35);
      imgBmp.data[idx] = imgBmp.data[idx + 1] = imgBmp.data[idx + 2] = bmp;
      imgBmp.data[idx + 3] = 255;

      const rgh = Math.round(Math.min(0.95, 0.34 + rust * 0.52 + (1 - ridge) * 0.10) * 255);
      imgRgh.data[idx] = imgRgh.data[idx + 1] = imgRgh.data[idx + 2] = rgh;
      imgRgh.data[idx + 3] = 255;
    }
  }
  gCol.putImageData(imgCol, 0, 0);
  gBmp.putImageData(imgBmp, 0, 0);
  gRgh.putImageData(imgRgh, 0, 0);
  return {
    map: toTexture(cCol, { repeatX: 1.4, repeatY: 1, isColor: true }),
    bumpMap: toTexture(cBmp, { repeatX: 1.4, repeatY: 1, isColor: false }),
    roughnessMap: toTexture(cRgh, { repeatX: 1.4, repeatY: 1, isColor: false }),
  };
}

export function createTerracottaTileTextures(seed = 505) {
  const w = 256, h = 256;
  const cCol = makeCanvas(w, h);
  const cBmp = makeCanvas(w, h);
  const cRgh = makeCanvas(w, h);
  const gCol = cCol.getContext('2d');
  const gBmp = cBmp.getContext('2d');
  const gRgh = cRgh.getContext('2d');
  const imgCol = gCol.createImageData(w, h);
  const imgBmp = gBmp.createImageData(w, h);
  const imgRgh = gRgh.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    const row = Math.floor(v * 10);
    const rv = (v * 10) % 1;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const col = Math.floor((u + (row % 2) * 0.04) * 14);
      const cu = ((u + (row % 2) * 0.04) * 14) % 1;
      const curve = Math.sin(cu * Math.PI);
      const tileVar = hash2(col, row, seed);
      const noise = fbmTileable(u, v, 16, 2, seed + 7);
      const shadow = (rv < 0.14 ? 0.58 : 1.0) * (0.72 + curve * 0.34);

      const idx = (y * w + x) * 4;
      imgCol.data[idx] = Math.min(255, Math.max(40, (182 + tileVar * 34 + (noise - 0.5) * 24) * shadow));
      imgCol.data[idx + 1] = Math.min(255, Math.max(28, (88 + tileVar * 26 + (noise - 0.5) * 16) * shadow));
      imgCol.data[idx + 2] = Math.min(255, Math.max(20, (58 + tileVar * 16) * shadow));
      imgCol.data[idx + 3] = 255;

      const bmp = Math.round(Math.max(0, Math.min(255, (curve * 185 + rv * 55) * (rv < 0.12 ? 0.35 : 1.0))));
      imgBmp.data[idx] = imgBmp.data[idx + 1] = imgBmp.data[idx + 2] = bmp;
      imgBmp.data[idx + 3] = 255;

      const rgh = Math.round((0.64 + (1 - tileVar) * 0.22) * 255);
      imgRgh.data[idx] = imgRgh.data[idx + 1] = imgRgh.data[idx + 2] = rgh;
      imgRgh.data[idx + 3] = 255;
    }
  }
  gCol.putImageData(imgCol, 0, 0);
  gBmp.putImageData(imgBmp, 0, 0);
  gRgh.putImageData(imgRgh, 0, 0);
  return {
    map: toTexture(cCol, { repeatX: 1.3, repeatY: 1, isColor: true }),
    bumpMap: toTexture(cBmp, { repeatX: 1.3, repeatY: 1, isColor: false }),
    roughnessMap: toTexture(cRgh, { repeatX: 1.3, repeatY: 1, isColor: false }),
  };
}

export function createSoilStrataTextures(kind = 'clay', seed = 606) {
  const w = 512, h = 256;
  const cCol = makeCanvas(w, h);
  const cBmp = makeCanvas(w, h);
  const cRgh = makeCanvas(w, h);
  const gCol = cCol.getContext('2d');
  const gBmp = cBmp.getContext('2d');
  const gRgh = cRgh.getContext('2d');
  const imgCol = gCol.createImageData(w, h);
  const imgBmp = gBmp.createImageData(w, h);
  const imgRgh = gRgh.createImageData(w, h);

  const palettes = {
    topsoil: [[96, 74, 54], [74, 58, 44], [122, 95, 68]],
    clay:    [[168, 128, 86], [138, 96, 62], [186, 148, 102]],
    aquifer: [[46, 118, 152], [32, 86, 124], [84, 178, 208]],
    bedrock: [[74, 82, 94], [58, 66, 78], [98, 108, 120]],
    seabed:  [[146, 134, 108], [108, 104, 86], [166, 156, 128]],
  };
  const pal = palettes[kind] || palettes.clay;

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const warp = fbmTileable(u, v, 4, 3, seed) * 0.10;
      const band = 0.5 + 0.5 * Math.sin((v + warp) * Math.PI * 2 * (kind === 'clay' ? 8 : kind === 'aquifer' ? 6 : 4));
      const grit = fbmTileable(u, v, kind === 'aquifer' ? 32 : 20, 3, seed + 51);
      const pore = kind === 'aquifer' ? (grit > 0.62 ? 1 : 0) : 0;

      const c0 = pal[0], c1 = pal[1], c2 = pal[2];
      let r = c0[0] * (1 - band) + c1[0] * band + (c2[0] - c0[0]) * Math.max(0, grit - 0.55) * 1.6;
      let g = c0[1] * (1 - band) + c1[1] * band + (c2[1] - c0[1]) * Math.max(0, grit - 0.55) * 1.6;
      let b = c0[2] * (1 - band) + c1[2] * band + (c2[2] - c0[2]) * Math.max(0, grit - 0.55) * 1.6;

      if (pore) {
        r += 40; g += 88; b += 110;
      }

      const idx = (y * w + x) * 4;
      imgCol.data[idx] = Math.max(28, Math.min(245, r));
      imgCol.data[idx + 1] = Math.max(32, Math.min(245, g));
      imgCol.data[idx + 2] = Math.max(36, Math.min(245, b));
      imgCol.data[idx + 3] = 255;

      const bmp = Math.max(0, Math.min(255, 110 + band * 55 + (grit - 0.5) * 150 - pore * 70));
      imgBmp.data[idx] = imgBmp.data[idx + 1] = imgBmp.data[idx + 2] = bmp;
      imgBmp.data[idx + 3] = 255;

      let rgh = kind === 'aquifer' ? (pore ? 0.14 : 0.48) : kind === 'bedrock' ? 0.72 + (grit - 0.5) * 0.25 : 0.85 + (grit - 0.5) * 0.20;
      const rb = Math.round(Math.max(0.10, Math.min(0.98, rgh)) * 255);
      imgRgh.data[idx] = imgRgh.data[idx + 1] = imgRgh.data[idx + 2] = rb;
      imgRgh.data[idx + 3] = 255;
    }
  }
  gCol.putImageData(imgCol, 0, 0);
  gBmp.putImageData(imgBmp, 0, 0);
  gRgh.putImageData(imgRgh, 0, 0);
  return {
    map: toTexture(cCol, { repeatX: 1.6, repeatY: 1, isColor: true }),
    bumpMap: toTexture(cBmp, { repeatX: 1.6, repeatY: 1, isColor: false }),
    roughnessMap: toTexture(cRgh, { repeatX: 1.6, repeatY: 1, isColor: false }),
  };
}

export function createWaterNormalTexture(seed = 707) {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const hgt = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const wave1 = Math.sin((u * 3 + v * 2) * Math.PI * 2) * 0.30;
      const wave2 = Math.sin((u * 5 - v * 4) * Math.PI * 2) * 0.18;
      const f = fbmTileable(u, v, 8, 4, seed);
      hgt[y * size + x] = wave1 + wave2 + (f - 0.5) * 1.1;
    }
  }
  const strength = 2.4;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (hgt[y * size + xp] - hgt[y * size + xm]) * strength;
      const dy = (hgt[yp * size + x] - hgt[ym * size + x]) * strength;
      const dz = 1.0;
      const len = Math.hypot(dx, dy, dz);
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round((dx / len * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round((dy / len * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round((dz / len * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return toTexture(c, { repeatX: 3.5, repeatY: 3.5, isColor: false });
}

export function createCausticsTexture(seed = 808) {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const rng = mulberry32(seed);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);

  // Voronoi cellular ridges -> realistic shimmering underwater caustics
  const pts = [];
  for (let i = 0; i < 24; i++) {
    pts.push([rng(), rng()]);
  }
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      let d1 = 9, d2 = 9;
      for (let i = 0; i < pts.length; i++) {
        let dx = Math.abs(u - pts[i][0]);
        let dy = Math.abs(v - pts[i][1]);
        if (dx > 0.5) dx = 1 - dx;
        if (dy > 0.5) dy = 1 - dy;
        const d = Math.hypot(dx, dy);
        if (d < d1) { d2 = d1; d1 = d; }
        else if (d < d2) { d2 = d; }
      }
      const edge = Math.exp(-Math.abs(d2 - d1) * 34);
      const val = Math.min(1, edge * 1.15);
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round(val * 145);
      img.data[idx + 1] = Math.round(val * 242);
      img.data[idx + 2] = Math.round(val * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return toTexture(c, { repeatX: 2.5, repeatY: 2.5, isColor: true });
}

export function createElevationRulerTexture() {
  const w = 256, h = 1024;
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');

  // Brushed pale aluminum gauge backing
  const grad = g.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#cfd8e0');
  grad.addColorStop(0.5, '#f4f7f9');
  grad.addColorStop(1, '#bcc7d2');
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);

  // Side border ticks
  g.fillStyle = '#182430';
  g.fillRect(0, 0, 14, h);
  g.fillRect(w - 14, 0, 14, h);

  // Subtle horizontal brushed lines
  g.fillStyle = 'rgba(20, 32, 44, 0.05)';
  for (let y = 0; y < h; y += 6) g.fillRect(14, y, w - 28, 2);

  // Hazard yellow-black cap stripe
  g.save();
  g.beginPath();
  g.rect(14, 0, w - 28, 66);
  g.clip();
  g.fillStyle = '#ffd147';
  g.fillRect(14, 0, w - 28, 66);
  g.fillStyle = '#1d242b';
  for (let x = -80; x < w + 80; x += 48) {
    g.beginPath();
    g.moveTo(x, 66);
    g.lineTo(x + 24, 66);
    g.lineTo(x + 56, 0);
    g.lineTo(x + 32, 0);
    g.closePath();
    g.fill();
  }
  g.restore();

  // Graduated ruler ticks from +10 cm down to -30 cm
  g.font = '800 32px Inter, Arial, sans-serif';
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  for (let i = 0; i <= 40; i++) {
    const y = 110 + i * 21;
    const isMajor = i % 5 === 0;
    const isTen = i % 10 === 0;
    g.fillStyle = isTen ? '#13202d' : '#3d4f60';
    const tw = isTen ? 78 : isMajor ? 52 : 28;
    g.fillRect(14, y - (isTen ? 3 : 2), tw, isTen ? 6 : 4);
    if (isTen) {
      const val = 10 - i; // +10, 0, -10, -20, -30 cm
      const lbl = val > 0 ? `+${val}` : `${val}`;
      g.fillStyle = val === 0 ? '#0d6e85' : val <= -20 ? '#c9221d' : '#13202d';
      g.fillText(`${lbl}`, 106, y);
      g.font = '700 20px monospace';
      g.fillText('cm', 184, y + 2);
      g.font = '800 32px Inter, Arial, sans-serif';
    }
  }

  // Highlight cyan hairline band at 0 cm +4mm mark
  g.fillStyle = 'rgba(0, 196, 224, 0.25)';
  g.fillRect(14, 110 + 10 * 21 - 12, w - 28, 24);
  g.fillStyle = '#00a8c8';
  g.fillRect(14, 110 + 10 * 21 - 3, w - 28, 6);

  // Subtle vertical specular glass sheen
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export function createSoftGlowTexture() {
  const size = 128;
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.58)');
  grad.addColorStop(0.62, 'rgba(255,255,255,0.16)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkyscraperWindowTexture(seed = 909) {
  const w = 128, h = 256;
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');
  const rng = mulberry32(seed);
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#6e94ad');
  grad.addColorStop(0.6, '#567892');
  grad.addColorStop(1, '#3f5d75');
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);

  // Architectural glass mullions & subtle warm/cool lit office panes
  for (let y = 10; y < h - 8; y += 14) {
    for (let x = 8; x < w - 8; x += 14) {
      const lit = rng();
      if (lit > 0.72) {
        g.fillStyle = 'rgba(255, 224, 168, 0.52)';
      } else if (lit > 0.35) {
        g.fillStyle = 'rgba(182, 224, 245, 0.30)';
      } else {
        g.fillStyle = 'rgba(42, 66, 86, 0.38)';
      }
      g.fillRect(x, y, 9, 9);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}
