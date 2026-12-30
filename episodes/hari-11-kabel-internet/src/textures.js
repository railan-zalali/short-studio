// Procedural PBR Textures (Noise, Bump/Normal, Roughness Variation, Caustics, Earth, Cable Layers)
// 100% deterministic, zero external assets!
import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix, iy, seed = 1337) {
  let n = ix * 374761393 + iy * 668265263 + seed * 1442695041;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967296;
}

function valueNoise2D(x, y, seed = 1337, period = 0) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const wrap = (v) => (period > 0 ? ((v % period) + period) % period : v);
  const x0 = wrap(ix);
  const x1 = wrap(ix + 1);
  const y0 = wrap(iy);
  const y1 = wrap(iy + 1);
  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);
  return (a + (b - a) * ux) + ((c - a) + (a - b - c + d) * ux) * uy;
}

function fbm2D(x, y, octaves = 4, seed = 1337, period = 0) {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    val += amp * valueNoise2D(x * freq, y * freq, seed + i * 97, period > 0 ? period * freq : 0);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return val / norm;
}

function finalizeTex(canvas, rx = 1, ry = 1, srgb = true) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

function heightToNormalCanvas(heights, size, strength = 2.6) {
  const [c, g] = makeCanvas(size, size);
  const img = g.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const dz = 1.0;
      const inv = 1 / Math.hypot(dx, dy, dz);
      const o = (y * size + x) * 4;
      d[o] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      d[o + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      d[o + 2] = Math.round((dz * inv * 0.5 + 0.5) * 255);
      d[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

// 1. Seabed rippled sand (Albedo + Normal + Roughness Variation)
export function createSeabedMaps() {
  const N = 512;
  const h = new Float32Array(N * N);
  const [albedoC, ag] = makeCanvas(N, N);
  const [roughC, rg] = makeCanvas(N, N);
  const aImg = ag.createImageData(N, N);
  const rImg = rg.createImageData(N, N);

  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const v = y / N;
      const warp = fbm2D(u * 4, v * 4, 3, 41, 4) * 0.24;
      const ripple = Math.sin((v * 5 + u * 2 + warp) * Math.PI * 2) * 0.5 + 0.5;
      const grain = fbm2D(u * 14, v * 14, 4, 88, 14);
      const dunes = fbm2D(u * 3 + 0.4, v * 3 + 0.7, 3, 173, 3);
      const specks = valueNoise2D(u * 48, v * 48, 131, 48);
      const elev = ripple * 0.22 + dunes * 0.46 + grain * 0.26 + specks * 0.06;
      h[y * N + x] = elev;

      // Rich deep abyssal sand-teal (smooth organic dunes, ZERO harsh striped rug!)
      const o = (y * N + x) * 4;
      const baseR = 10 + elev * 18 + (specks > 0.90 ? 10 : 0);
      const baseG = 28 + elev * 30 + (specks > 0.90 ? 14 : 0);
      const baseB = 42 + elev * 38 + (specks > 0.90 ? 12 : 0);
      aImg.data[o] = Math.min(255, baseR);
      aImg.data[o + 1] = Math.min(255, baseG);
      aImg.data[o + 2] = Math.min(255, baseB);
      aImg.data[o + 3] = 255;

      // Wet silt valleys shinier, ridge crests rougher
      const rv = Math.round(135 + (1 - dunes) * -28 + grain * 82);
      rImg.data[o] = rImg.data[o + 1] = rImg.data[o + 2] = Math.max(70, Math.min(242, rv));
      rImg.data[o + 3] = 255;
    }
  }
  ag.putImageData(aImg, 0, 0);
  rg.putImageData(rImg, 0, 0);
  const normC = heightToNormalCanvas(h, N, 2.8);

  return {
    map: finalizeTex(albedoC, 4, 4, true),
    normalMap: finalizeTex(normC, 4, 4, false),
    roughnessMap: finalizeTex(roughC, 4, 4, false),
  };
}

// 2. Polyethylene (PE) outer cable jacket (procedural polymer micro-grain + stripe + bump + roughness)
export function createCableJacketMaps() {
  const N = 512;
  const h = new Float32Array(N * N);
  const [albedoC, ag] = makeCanvas(N, N);
  const [roughC, rg] = makeCanvas(N, N);
  const aImg = ag.createImageData(N, N);
  const rImg = rg.createImageData(N, N);

  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const v = y / N;
      const micro = fbm2D(u * 20, v * 8, 4, 211, 8);
      const extrude = Math.sin(u * Math.PI * 2 * 32) * 0.5 + 0.5;
      const scuffs = valueNoise2D(u * 8, v * 32, 307, 8);
      const val = micro * 0.65 + extrude * 0.16 + scuffs * 0.19;
      h[y * N + x] = val;

      // Dark slate marine PE (NOT pure #000 black — keeps specular & contour!)
      const isBand = (v > 0.14 && v < 0.175) || (v > 0.82 && v < 0.855);
      const o = (y * N + x) * 4;
      if (isBand) {
        aImg.data[o] = 242;
        aImg.data[o + 1] = 196;
        aImg.data[o + 2] = 68;
      } else {
        aImg.data[o] = Math.round(38 + val * 30);
        aImg.data[o + 1] = Math.round(48 + val * 34);
        aImg.data[o + 2] = Math.round(62 + val * 38);
      }
      aImg.data[o + 3] = 255;

      const rv = Math.round(isBand ? 85 : 92 + val * 96);
      rImg.data[o] = rImg.data[o + 1] = rImg.data[o + 2] = rv;
      rImg.data[o + 3] = 255;
    }
  }
  ag.putImageData(aImg, 0, 0);
  rg.putImageData(rImg, 0, 0);
  // Crisp technical print markings along cable
  ag.save();
  ag.translate(256, 256);
  ag.rotate(-Math.PI / 2);
  ag.fillStyle = 'rgba(215, 232, 248, 0.52)';
  ag.font = '700 22px monospace';
  ag.textAlign = 'center';
  ag.fillText('SUBSEA OPTIC · LW 17MM · 10kV DC', 0, 8);
  ag.restore();

  const normC = heightToNormalCanvas(h, N, 2.4);
  return {
    map: finalizeTex(albedoC, 1, 2, true),
    normalMap: finalizeTex(normC, 1, 2, false),
    roughnessMap: finalizeTex(roughC, 1, 2, false),
  };
}

// 3. Brushed Copper High-Voltage Tube (10.000 V DC)
export function createCopperMaps() {
  const N = 512;
  const h = new Float32Array(N * N);
  const [albedoC, ag] = makeCanvas(N, N);
  const [roughC, rg] = makeCanvas(N, N);
  const aImg = ag.createImageData(N, N);
  const rImg = rg.createImageData(N, N);

  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const v = y / N;
      const brush = fbm2D(u * 6, v * 48, 3, 503, 6);
      const patina = fbm2D(u * 8, v * 8, 3, 521, 8);
      h[y * N + x] = brush;

      const o = (y * N + x) * 4;
      aImg.data[o] = Math.round(196 + brush * 48 - patina * 22);
      aImg.data[o + 1] = Math.round(108 + brush * 44 - patina * 12);
      aImg.data[o + 2] = Math.round(62 + brush * 26 + patina * 10);
      aImg.data[o + 3] = 255;

      const rv = Math.round(48 + brush * 58 + patina * 46);
      rImg.data[o] = rImg.data[o + 1] = rImg.data[o + 2] = rv;
      rImg.data[o + 3] = 255;
    }
  }
  ag.putImageData(aImg, 0, 0);
  rg.putImageData(rImg, 0, 0);
  return {
    map: finalizeTex(albedoC, 1, 2, true),
    normalMap: finalizeTex(heightToNormalCanvas(h, N, 2.2), 1, 2, false),
    roughnessMap: finalizeTex(roughC, 1, 2, false),
  };
}

// 4. Braided / Helical Steel Armor Wire Texture
export function createSteelArmorMaps() {
  const N = 512;
  const h = new Float32Array(N * N);
  const [albedoC, ag] = makeCanvas(N, N);
  const [roughC, rg] = makeCanvas(N, N);
  const aImg = ag.createImageData(N, N);
  const rImg = rg.createImageData(N, N);

  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const v = y / N;
      const strand = Math.abs(Math.sin((u * 12 + v * 6) * Math.PI));
      const grain = fbm2D(u * 24, v * 24, 3, 701, 24);
      const elev = Math.pow(strand, 0.65) * 0.8 + grain * 0.2;
      h[y * N + x] = elev;

      const o = (y * N + x) * 4;
      const lum = Math.round(115 + elev * 98);
      aImg.data[o] = Math.round(lum * 0.94);
      aImg.data[o + 1] = Math.round(lum * 0.98);
      aImg.data[o + 2] = Math.min(255, Math.round(lum * 1.06));
      aImg.data[o + 3] = 255;

      const rv = Math.round(52 + (1 - elev) * 110);
      rImg.data[o] = rImg.data[o + 1] = rImg.data[o + 2] = rv;
      rImg.data[o + 3] = 255;
    }
  }
  ag.putImageData(aImg, 0, 0);
  rg.putImageData(rImg, 0, 0);
  return {
    map: finalizeTex(albedoC, 2, 2, true),
    normalMap: finalizeTex(heightToNormalCanvas(h, N, 4.0), 2, 2, false),
    roughnessMap: finalizeTex(roughC, 2, 2, false),
  };
}

// 5. Garden Hose (Green PVC ribbed rubber with realistic wear/roughness)
export function createGardenHoseMaps() {
  const N = 512;
  const h = new Float32Array(N * N);
  const [albedoC, ag] = makeCanvas(N, N);
  const [roughC, rg] = makeCanvas(N, N);
  const aImg = ag.createImageData(N, N);
  const rImg = rg.createImageData(N, N);

  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const v = y / N;
      const rib = Math.sin(u * Math.PI * 2 * 18) * 0.5 + 0.5;
      const weave = Math.sin((u * 14 + v * 14) * Math.PI * 2) * Math.sin((u * 14 - v * 14) * Math.PI * 2) * 0.5 + 0.5;
      const noise = fbm2D(u * 12, v * 12, 3, 919, 12);
      h[y * N + x] = rib * 0.5 + weave * 0.25 + noise * 0.25;

      const stripe = Math.abs(u - 0.25) < 0.025 || Math.abs(u - 0.75) < 0.025;
      const o = (y * N + x) * 4;
      if (stripe) {
        aImg.data[o] = 228;
        aImg.data[o + 1] = 242;
        aImg.data[o + 2] = 104;
      } else {
        aImg.data[o] = Math.round(34 + noise * 26 + rib * 16);
        aImg.data[o + 1] = Math.round(148 + noise * 40 + rib * 28);
        aImg.data[o + 2] = Math.round(92 + noise * 24 + rib * 18);
      }
      aImg.data[o + 3] = 255;

      const rv = Math.round(70 + (1 - rib) * 60 + noise * 55);
      rImg.data[o] = rImg.data[o + 1] = rImg.data[o + 2] = rv;
      rImg.data[o + 3] = 255;
    }
  }
  ag.putImageData(aImg, 0, 0);
  rg.putImageData(rImg, 0, 0);
  return {
    map: finalizeTex(albedoC, 1, 2, true),
    normalMap: finalizeTex(heightToNormalCanvas(h, N, 3.0), 1, 2, false),
    roughnessMap: finalizeTex(roughC, 1, 2, false),
  };
}

// 6. Rock / Basalt bump & roughness for instanced seabed boulders
export function createRockMaps() {
  const N = 256;
  const h = new Float32Array(N * N);
  const [albedoC, ag] = makeCanvas(N, N);
  const [roughC, rg] = makeCanvas(N, N);
  const aImg = ag.createImageData(N, N);
  const rImg = rg.createImageData(N, N);

  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const v = y / N;
      const n = fbm2D(u * 8, v * 8, 4, 411, 8);
      h[y * N + x] = n;
      const o = (y * N + x) * 4;
      aImg.data[o] = Math.round(38 + n * 48);
      aImg.data[o + 1] = Math.round(62 + n * 58);
      aImg.data[o + 2] = Math.round(78 + n * 62);
      aImg.data[o + 3] = 255;
      const rv = Math.round(145 + n * 95);
      rImg.data[o] = rImg.data[o + 1] = rImg.data[o + 2] = Math.min(250, rv);
      rImg.data[o + 3] = 255;
    }
  }
  ag.putImageData(aImg, 0, 0);
  rg.putImageData(rImg, 0, 0);
  return {
    map: finalizeTex(albedoC, 1, 1, true),
    normalMap: finalizeTex(heightToNormalCanvas(h, N, 4.5), 1, 1, false),
    roughnessMap: finalizeTex(roughC, 1, 1, false),
  };
}

// 6b. Human Hair Keratin Texture (silky warm bronze-amber strand under microscope!)
export function createHairTexture() {
  const N = 256;
  const h = new Float32Array(N * N);
  const [hairC, hg] = makeCanvas(N, N);
  const hImg = hg.createImageData(N, N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const v = y / N;
      // Subtle overlapping cuticle scales (very gentle!) + silky longitudinal keratin sheen along u
      const scale = Math.sin(v * Math.PI * 2 * 10 + fbm2D(u * 6, v * 4, 2, 731, 4) * 1.4) * 0.5 + 0.5;
      const strand = fbm2D(u * 32, v * 3, 3, 743, 3);
      h[y * N + x] = scale * 0.14 + strand * 0.25;
      const o = (y * N + x) * 4;
      hImg.data[o] = Math.round(138 + strand * 38 + scale * 12);
      hImg.data[o + 1] = Math.round(92 + strand * 28 + scale * 9);
      hImg.data[o + 2] = Math.round(46 + strand * 16 + scale * 5);
      hImg.data[o + 3] = 255;
    }
  }
  hg.putImageData(hImg, 0, 0);
  return {
    map: finalizeTex(hairC, 1, 2, true),
    normalMap: finalizeTex(heightToNormalCanvas(h, N, 0.7), 1, 2, false),
  };
}

// 7. Earth albedo + relief bump + roughness + clouds + city lights (using real Natural Earth world.json!)
export async function createEarthTextures(world) {
  const W = 2048;
  const H = 1024;
  const [albC, ag] = makeCanvas(W, H);
  const [rghC, rg] = makeCanvas(W, H);
  const [bmpC, bg] = makeCanvas(W, H);
  const [emC, eg] = makeCanvas(W, H);

  // Ocean rich sapphire gradient
  const og = ag.createLinearGradient(0, 0, 0, H);
  og.addColorStop(0, '#11446c');
  og.addColorStop(0.5, '#0b3860');
  og.addColorStop(1, '#104168');
  ag.fillStyle = og;
  ag.fillRect(0, 0, W, H);

  // Bathymetry glow texture
  const rnd = makeRng(202611);
  for (let i = 0; i < 60; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const rad = 40 + rnd() * 140;
    const gr = ag.createRadialGradient(x, y, 4, x, y, rad);
    gr.addColorStop(0, 'rgba(32, 128, 178, 0.24)');
    gr.addColorStop(1, 'rgba(32, 128, 178, 0)');
    ag.fillStyle = gr;
    ag.beginPath(); ag.arc(x, y, rad, 0, Math.PI * 2); ag.fill();
  }

  // Ocean shiny (low roughness), land matte (high roughness)
  rg.fillStyle = '#3c3c3c';
  rg.fillRect(0, 0, W, H);
  bg.fillStyle = '#202020';
  bg.fillRect(0, 0, W, H);
  eg.fillStyle = '#000000';
  eg.fillRect(0, 0, W, H);

  const traceRings = (ctx, rings) => {
    ctx.beginPath();
    for (const ring of rings) {
      for (let i = 0; i < ring.length; i += 2) {
        const lon = ring[i] / 100;
        const lat = ring[i + 1] / 100;
        const px = ((lon + 180) / 360) * W;
        const py = ((90 - lat) / 180) * H;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    }
  };

  // Subtle cyan continental shelf glow
  ag.save();
  traceRings(ag, world.land);
  ag.strokeStyle = 'rgba(56, 200, 232, 0.36)';
  ag.lineWidth = 7;
  ag.stroke();
  ag.fillStyle = '#1b4f48';
  ag.fill();
  ag.restore();

  // Draw NOAA ETOPO1 relief inside land mask!
  if (world.relief) {
    const img = await new Promise((ok, no) => {
      const im = new Image();
      im.onload = () => ok(im);
      im.onerror = no;
      im.src = 'data:image/jpeg;base64,' + world.relief;
    });
    ag.save();
    traceRings(ag, world.land);
    ag.clip();
    ag.globalCompositeOperation = 'overlay';
    ag.globalAlpha = 0.55;
    ag.drawImage(img, 0, 0, W, H);
    ag.restore();

    bg.save();
    traceRings(bg, world.land);
    bg.clip();
    bg.drawImage(img, 0, 0, W, H);
    bg.restore();
  }

  // Lakes back to water
  traceRings(ag, world.lakes);
  ag.fillStyle = '#125078';
  ag.fill();

  rg.save();
  traceRings(rg, world.land);
  rg.fillStyle = '#d4d4d4';
  rg.fill();
  rg.restore();

  // Glowing golden city clusters along Indonesia, SE Asia, East Asia, Europe, US
  const hubs = [
    [106.8, -6.2], [112.7, -7.2], [103.8, 1.3], [119.4, -5.1], [115.2, -8.6],
    [109.3, -0.0], [128.1, -3.7], [140.7, -2.5], [100.5, 13.7], [114.2, 22.3],
    [121.5, 31.2], [139.7, 35.7], [120.9, 14.6], [115.8, -32.0], [151.2, -33.8],
    [72.8, 19.1], [55.3, 25.2], [2.3, 48.8], [-0.1, 51.5], [13.4, 52.5],
    [-74.0, 40.7], [-118.2, 34.0], [-122.4, 37.7], [116.4, 39.9], [104.0, 30.6],
  ];
  hubs.forEach(([lon, lat]) => {
    const px = ((lon + 180) / 360) * W;
    const py = ((90 - lat) / 180) * H;
    const gr = eg.createRadialGradient(px, py, 1, px, py, 16);
    gr.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    gr.addColorStop(0.4, 'rgba(255, 160, 60, 0.45)');
    gr.addColorStop(1, 'rgba(255, 160, 60, 0)');
    eg.fillStyle = gr;
    eg.beginPath(); eg.arc(px, py, 16, 0, Math.PI * 2); eg.fill();
    for (let k = 0; k < 14; k++) {
      const ox = px + (rnd() - 0.5) * 32;
      const oy = py + (rnd() - 0.5) * 20;
      eg.fillStyle = `rgba(255, 215, 110, ${(0.35 + rnd() * 0.55).toFixed(2)})`;
      eg.fillRect(ox, oy, 2, 2);
    }
  });

  // Procedural wispy clouds layer
  const [cldC, cg] = makeCanvas(1024, 512);
  const cImg = cg.createImageData(1024, 512);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 1024; x++) {
      const u = x / 1024;
      const v = y / 512;
      const n = fbm2D(u * 10, v * 5, 5, 811, 10);
      const band = Math.pow(Math.max(0, n - 0.48) / 0.52, 1.5);
      const o = (y * 1024 + x) * 4;
      cImg.data[o] = 236;
      cImg.data[o + 1] = 246;
      cImg.data[o + 2] = 255;
      cImg.data[o + 3] = Math.round(band * 205);
    }
  }
  cg.putImageData(cImg, 0, 0);

  return {
    map: finalizeTex(albC, 1, 1, true),
    roughnessMap: finalizeTex(rghC, 1, 1, false),
    bumpMap: finalizeTex(bmpC, 1, 1, false),
    emissiveMap: finalizeTex(emC, 1, 1, true),
    cloudsMap: finalizeTex(cldC, 1, 1, true),
  };
}

// 8. Palapa Ring Indonesia Map Canvas (Real Natural Earth + NOAA ETOPO1 relief)
export async function createIndonesiaMapTexture(world, bbox = { lonMin: 92, lonMax: 144, latMin: -12, latMax: 8 }) {
  const W = 2048;
  const H = 1024;
  const [c, g] = makeCanvas(W, H);
  const [bumpC, bg] = makeCanvas(W, H);

  const proj = (lon, lat) => [
    ((lon - bbox.lonMin) / (bbox.lonMax - bbox.lonMin)) * W,
    ((bbox.latMax - lat) / (bbox.latMax - bbox.latMin)) * H,
  ];

  // Rich luminous bathymetric ocean gradient
  const og = g.createLinearGradient(0, 0, 0, H);
  og.addColorStop(0, '#0f4c6e');
  og.addColorStop(0.5, '#0b3e5e');
  og.addColorStop(1, '#092e4a');
  g.fillStyle = og;
  g.fillRect(0, 0, W, H);

  // Subtle vintage cartography graticule grid
  g.strokeStyle = 'rgba(110, 210, 240, 0.14)';
  g.lineWidth = 1.6;
  for (let lon = 95; lon <= 140; lon += 5) {
    const [px] = proj(lon, 0);
    g.beginPath(); g.moveTo(px, 0); g.lineTo(px, H); g.stroke();
  }
  for (let lat = -10; lat <= 5; lat += 5) {
    const [, py] = proj(110, lat);
    g.beginPath(); g.moveTo(0, py); g.lineTo(W, py); g.stroke();
  }

  // Bathymetric noise texture
  const rnd = makeRng(11044);
  for (let i = 0; i < 45; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const gr = g.createRadialGradient(x, y, 10, x, y, 120 + rnd() * 120);
    gr.addColorStop(0, 'rgba(56, 200, 232, 0.10)');
    gr.addColorStop(1, 'rgba(56, 200, 232, 0)');
    g.fillStyle = gr;
    g.beginPath(); g.arc(x, y, 220, 0, Math.PI * 2); g.fill();
  }

  bg.fillStyle = '#202020';
  bg.fillRect(0, 0, W, H);

  const traceLocal = (ctx, rings) => {
    ctx.beginPath();
    for (const r of rings) {
      let inside = false;
      for (let i = 0; i < r.length; i += 2) {
        const lon = r[i] / 100;
        const lat = r[i + 1] / 100;
        if (lon >= bbox.lonMin - 4 && lon <= bbox.lonMax + 4 && lat >= bbox.latMin - 4 && lat <= bbox.latMax + 4) {
          inside = true;
          break;
        }
      }
      if (!inside) continue;
      for (let i = 0; i < r.length; i += 2) {
        const [px, py] = proj(r[i] / 100, r[i + 1] / 100);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    }
  };

  // Shallow cyan coastal halo rings
  g.save();
  traceLocal(g, world.land);
  g.strokeStyle = 'rgba(56, 232, 255, 0.24)';
  g.lineWidth = 26;
  g.lineJoin = 'round';
  g.stroke();
  g.strokeStyle = 'rgba(130, 238, 255, 0.36)';
  g.lineWidth = 10;
  g.stroke();
  // Warm parchment-olive tactile /vox landmass
  g.fillStyle = '#d9cfb2';
  g.fill();
  g.strokeStyle = '#1b2d3b';
  g.lineWidth = 3;
  g.stroke();
  g.restore();

  // Lakes back to water
  traceLocal(g, world.lakes);
  g.fillStyle = '#0f4c6e';
  g.fill();

  // Raised relief bump inside land!
  bg.save();
  traceLocal(bg, world.land);
  bg.fillStyle = '#bcbcbc';
  bg.fill();
  bg.restore();

  // Subtle folded paper crease lines (/vox feel!)
  [0.25, 0.5, 0.75].forEach((u) => {
    const px = u * W;
    g.fillStyle = 'rgba(255,248,232,0.08)';
    g.fillRect(px - 2, 0, 4, H);
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.fillRect(px + 2, 0, 2, H);
  });

  // Subtle border frame
  g.strokeStyle = 'rgba(255, 209, 71, 0.42)';
  g.lineWidth = 6;
  g.strokeRect(12, 12, W - 24, H - 24);

  return {
    map: finalizeTex(c, 1, 1, true),
    bumpMap: finalizeTex(bumpC, 1, 1, false),
    proj,
    bbox,
    W,
    H,
  };
}

// 9. Procedural Caustic Voronoi-like pattern canvas for underwater light projection
export function createCausticsTexture() {
  const N = 512;
  const [c, g] = makeCanvas(N, N);
  const img = g.createImageData(N, N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const v = y / N;
      const a = fbm2D(u * 5, v * 5, 3, 601, 5);
      const b = fbm2D(u * 5 + 1.37, v * 5 + 2.71, 3, 619, 5);
      const cell = Math.abs(a - b) * 2.8;
      const ridge = Math.pow(Math.max(0, 1 - cell), 2.4);
      const val = Math.max(0, Math.min(1, ridge * 0.95));
      const o = (y * N + x) * 4;
      img.data[o] = Math.round(70 + val * 145);
      img.data[o + 1] = Math.round(180 + val * 75);
      img.data[o + 2] = 255;
      img.data[o + 3] = Math.round(val * 220);
    }
  }
  g.putImageData(img, 0, 0);
  return finalizeTex(c, 3, 3, true);
}

// 10. Satellite solar panel grid texture
export function createSolarPanelTexture() {
  const [c, g] = makeCanvas(256, 512);
  g.fillStyle = '#0d2952';
  g.fillRect(0, 0, 256, 512);
  g.strokeStyle = '#5bb8ff';
  g.lineWidth = 3;
  for (let x = 0; x <= 256; x += 64) {
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke();
  }
  for (let y = 0; y <= 512; y += 32) {
    g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke();
  }
  g.strokeStyle = '#ffd147';
  g.lineWidth = 6;
  g.strokeRect(3, 3, 250, 506);
  return finalizeTex(c, 1, 1, true);
}

// 11. Soft radial glow sprite for practical lights / bokeh particles (ZERO square border!)
export function createGlowSprite(colorInner = '#ffffff', colorOuter = 'rgba(56,232,255,0)') {
  const [c, g] = makeCanvas(128, 128);
  g.clearRect(0, 0, 128, 128);
  const gr = g.createRadialGradient(64, 64, 1, 64, 64, 58);
  gr.addColorStop(0.0, colorInner);
  gr.addColorStop(0.28, colorOuter.replace(',0)', ',0.55)'));
  gr.addColorStop(0.65, colorOuter.replace(',0)', ',0.14)'));
  gr.addColorStop(1.0, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(64, 64, 60, 0, Math.PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}
