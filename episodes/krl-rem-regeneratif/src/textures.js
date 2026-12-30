// Procedural PBR textures (fBM noise, bump mapping, roughness variation)
// + Studio Softbox PMREM environment map for crisp metallic & glass reflections.
import * as THREE from 'three';

// Fast deterministic value noise + fBM
function hash2(ix, iy, seed = 1337) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function smooth(t) { return t * t * (3 - 2 * t); }

export function noise2(x, y, seed = 1337) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = smooth(x - ix), fy = smooth(y - iy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

export function fbm(x, y, octaves = 4, seed = 1337) {
  let sum = 0, amp = 0.5, freq = 1, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise2(x * freq, y * freq, seed + i * 31);
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return sum / norm;
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function configureTex(canvas, repeatX = 1, repeatY = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// 1. Softbox Keylight Studio Environment Map (PMREM)
export function buildSoftboxEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x1f3352);

  // Hemisphere gradient dome so reflections are never crushed black
  const domeGeo = new THREE.SphereGeometry(28, 32, 16);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      topColor: { value: new THREE.Color(0x3a649a) },
      midColor: { value: new THREE.Color(0x284366) },
      botColor: { value: new THREE.Color(0x162235) },
    },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topColor; uniform vec3 midColor; uniform vec3 botColor;
      varying vec3 vPos;
      void main() {
        float h = normalize(vPos).y;
        vec3 col = h > 0.0
          ? mix(midColor, topColor, pow(h, 0.7))
          : mix(midColor, botColor, pow(-h, 0.65));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  const addSoftbox = (w, h, color, intensity, pos, target) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide })
    );
    m.position.set(...pos);
    m.lookAt(...target);
    envScene.add(m);
  };

  // Warm key softbox (left-front-high)
  addSoftbox(14, 6, 0xfff0d6, 3.2, [-10, 11, 10], [0, 0, 0]);
  // Cool cyan rim softbox (right-rear-high)
  addSoftbox(16, 4.5, 0x8be2ff, 2.8, [12, 8, -11], [0, 0, 0]);
  // Overhead canopy fluorescent strip reflections
  addSoftbox(22, 1.4, 0xffffff, 2.6, [0, 14, 0], [0, 0, 0]);
  addSoftbox(18, 1.2, 0xffe4b8, 2.0, [-5, 13.5, -5], [0, 0, 0]);
  // Soft fill bounce panel low
  addSoftbox(18, 5, 0x4c74a8, 1.1, [8, 2.5, 14], [0, 1, 0]);

  const envRT = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return envRT.texture;
}

// 2. Corrugated Stainless Steel JR 205 Commuter Line textures
export function makeKrlBodyTextures() {
  const w = 1024, h = 512;
  const col = makeCanvas(w, h);
  const bump = makeCanvas(w, h);
  const rough = makeCanvas(w, h);
  const cCtx = col.getContext('2d');
  const bCtx = bump.getContext('2d');
  const rCtx = rough.getContext('2d');

  // Base brushed stainless steel with subtle fBM patina
  const cImg = cCtx.createImageData(w, h);
  const bImg = bCtx.createImageData(w, h);
  const rImg = rCtx.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    // Corrugation ribs on lower half (0.58..0.94) and upper frieze (0.08..0.18)
    const inLower = v > 0.56 && v < 0.93;
    const inUpper = v > 0.06 && v < 0.19;
    const rib = (inLower || inUpper) ? 0.5 + 0.5 * Math.sin(v * Math.PI * 104) : 0.5;
    const stripeRed = v >= 0.52 && v <= 0.61;
    const stripeYel = v >= 0.61 && v <= 0.66;
    const stripeRedTop = v >= 0.03 && v <= 0.07;

    for (let x = 0; x < w; x++) {
      const u = x / w;
      const nBrush = noise2(u * 14, v * 160, 21) * 0.5 + fbm(u * 10, v * 10, 3, 77) * 0.5;
      const panelSeam = (Math.abs((u * 4) % 1) < 0.012 || Math.abs((u * 4) % 1) > 0.988) ? 0.62 : 1.0;
      const idx = (y * w + x) * 4;

      let R, G, B, rv;
      if (stripeRed || stripeRedTop) {
        R = (196 + nBrush * 28) * panelSeam;
        G = (34 + nBrush * 14) * panelSeam;
        B = (40 + nBrush * 14) * panelSeam;
        rv = 78 + nBrush * 48; // glossy painted stripe
      } else if (stripeYel) {
        R = (242 + nBrush * 12) * panelSeam;
        G = (188 + nBrush * 24) * panelSeam;
        B = (36 + nBrush * 16) * panelSeam;
        rv = 82 + nBrush * 42;
      } else {
        const base = (176 + rib * 30 + (nBrush - 0.5) * 26) * panelSeam;
        R = base * 0.98;
        G = base * 1.00;
        B = base * 1.04;
        rv = 62 + nBrush * 56 + (1 - rib) * 24;
      }

      cImg.data[idx] = Math.max(0, Math.min(255, R));
      cImg.data[idx + 1] = Math.max(0, Math.min(255, G));
      cImg.data[idx + 2] = Math.max(0, Math.min(255, B));
      cImg.data[idx + 3] = 255;

      const bv = Math.max(0, Math.min(255, (rib * 0.78 + nBrush * 0.22) * panelSeam * 255));
      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;

      const rg = Math.max(0, Math.min(255, rv));
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rg;
      rImg.data[idx + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Subtle side logo / livery lettering
  cCtx.fillStyle = '#FFFFFF';
  cCtx.font = '800 32px Inter, sans-serif';
  cCtx.fillText('COMMUTER LINE', 36, 300);
  cCtx.font = '700 20px JetBrains Mono, monospace';
  cCtx.fillStyle = 'rgba(255,244,210,0.92)';
  cCtx.fillText('JR 205 · 1.500V DC', 38, 330);

  return {
    map: configureTex(col, 1, 1, true),
    bumpMap: configureTex(bump, 1, 1, false),
    roughnessMap: configureTex(rough, 1, 1, false),
  };
}

// 3. Wet Station Platform Concrete (Procedural fBM + roughness wet puddles + tile joints)
export function makePlatformTextures() {
  const s = 512;
  const col = makeCanvas(s, s);
  const bump = makeCanvas(s, s);
  const rough = makeCanvas(s, s);
  const cCtx = col.getContext('2d');
  const bCtx = bump.getContext('2d');
  const rCtx = rough.getContext('2d');

  const cImg = cCtx.createImageData(s, s);
  const bImg = bCtx.createImageData(s, s);
  const rImg = rCtx.createImageData(s, s);

  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const u = x / s, v = y / s;
      const n1 = fbm(u * 8, v * 8, 4, 101);
      const n2 = fbm(u * 26, v * 26, 3, 211);
      const wet = Math.max(0, Math.min(1, (fbm(u * 3.5, v * 3.5, 3, 405) - 0.44) * 3.2));

      // Concrete slab grid joints
      const gx = (u * 4) % 1;
      const gy = (v * 4) % 1;
      const seam = (gx < 0.025 || gy < 0.025) ? 0.68 : 1.0;

      const idx = (y * s + x) * 4;
      const dryBase = 104 + n1 * 38 + n2 * 18;
      const lum = dryBase * (1 - wet * 0.34) * seam;

      cImg.data[idx] = Math.min(255, lum * 0.94);
      cImg.data[idx + 1] = Math.min(255, lum * 0.98);
      cImg.data[idx + 2] = Math.min(255, lum * 1.08);
      cImg.data[idx + 3] = 255;

      const bv = Math.min(255, (n2 * 0.65 + n1 * 0.35) * seam * 255);
      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;

      // Wet patches get very glossy (low roughness ~0.12 -> 30), dry concrete ~0.78 -> 200
      const rg = Math.min(255, Math.max(22, (1 - wet) * (175 + n2 * 45) + wet * 28));
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rg;
      rImg.data[idx + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: configureTex(col, 14, 2, true),
    bumpMap: configureTex(bump, 14, 2, false),
    roughnessMap: configureTex(rough, 14, 2, false),
  };
}

// 4. Yellow Tactile Guiding Block (bumped raised dots/bars)
export function makeTactileTextures() {
  const s = 256;
  const col = makeCanvas(s, s);
  const bump = makeCanvas(s, s);
  const cCtx = col.getContext('2d');
  const bCtx = bump.getContext('2d');

  cCtx.fillStyle = '#e5b224';
  cCtx.fillRect(0, 0, s, s);
  bCtx.fillStyle = '#404040';
  bCtx.fillRect(0, 0, s, s);

  for (let i = 0; i < 4; i++) {
    const x = 18 + i * 60;
    cCtx.fillStyle = '#ffd147';
    cCtx.fillRect(x, 12, 26, s - 24);
    bCtx.fillStyle = '#ececec';
    bCtx.fillRect(x, 12, 26, s - 24);
  }
  cCtx.strokeStyle = '#9b6e08';
  cCtx.lineWidth = 6;
  cCtx.strokeRect(3, 3, s - 6, s - 6);

  return {
    map: configureTex(col, 48, 1, true),
    bumpMap: configureTex(bump, 48, 1, false),
  };
}

// 5. Track Ballast Gravel Bed
export function makeBallastTextures() {
  const s = 512;
  const col = makeCanvas(s, s);
  const bump = makeCanvas(s, s);
  const rough = makeCanvas(s, s);
  const cCtx = col.getContext('2d');
  const bCtx = bump.getContext('2d');
  const rCtx = rough.getContext('2d');
  const cImg = cCtx.createImageData(s, s);
  const bImg = bCtx.createImageData(s, s);
  const rImg = rCtx.createImageData(s, s);

  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const u = x / s, v = y / s;
      const g = fbm(u * 38, v * 38, 3, 555);
      const speck = noise2(u * 96, v * 96, 888);
      const shade = 52 + g * 58 + speck * 32;
      const warm = (fbm(u * 12, v * 12, 2, 711) - 0.5) * 18;
      const idx = (y * s + x) * 4;
      cImg.data[idx] = Math.min(255, Math.max(0, shade + warm));
      cImg.data[idx + 1] = Math.min(255, Math.max(0, shade * 0.96 + warm * 0.4));
      cImg.data[idx + 2] = Math.min(255, Math.max(0, shade * 0.92 - warm * 0.4));
      cImg.data[idx + 3] = 255;

      const bv = Math.min(255, (g * 0.55 + speck * 0.45) * 255);
      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;

      const rg = Math.min(255, 195 + (1 - g) * 50);
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rg;
      rImg.data[idx + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: configureTex(col, 24, 5, true),
    bumpMap: configureTex(bump, 24, 5, false),
    roughnessMap: configureTex(rough, 24, 5, false),
  };
}

// 6. Cast-Iron Bogie / Oil-Weathered Metal
export function makeBogieMetalTextures() {
  const s = 256;
  const bump = makeCanvas(s, s);
  const rough = makeCanvas(s, s);
  const bCtx = bump.getContext('2d');
  const rCtx = rough.getContext('2d');
  const bImg = bCtx.createImageData(s, s);
  const rImg = rCtx.createImageData(s, s);
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const n = fbm((x / s) * 18, (y / s) * 18, 4, 303);
      const streak = noise2((x / s) * 6, (y / s) * 40, 909);
      const idx = (y * s + x) * 4;
      const bv = Math.floor((n * 0.65 + streak * 0.35) * 255);
      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
      const rg = Math.floor((0.28 + n * 0.44) * 255);
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rg;
      rImg.data[idx + 3] = 255;
    }
  }
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  return {
    bumpMap: configureTex(bump, 2, 2, false),
    roughnessMap: configureTex(rough, 2, 2, false),
  };
}

// 7. LED Destination & Station Signs
export function makeSignTexture(title, sub, bg = '#0b1829', accent = '#ffd147') {
  const c = makeCanvas(512, 160);
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 52px Montserrat, Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 76);
  ctx.fillStyle = accent;
  ctx.font = '600 28px JetBrains Mono, monospace';
  ctx.fillText(sub, 256, 122);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// 8. Soft Radial Spark / Particle Glow Sprite
export function makeGlowSpriteTexture(inner = '#ffffff', mid = '#ffd147') {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0.0, inner);
  g.addColorStop(0.28, mid);
  g.addColorStop(0.65, mid + '55');
  g.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 9. Ventilated Cross-Drilled Steel Brake Rotor Texture (albedo + bump) for crisp S03 ECU!
export function makeBrakeRotorTextures() {
  const s = 512;
  const col = makeCanvas(s, s);
  const bump = makeCanvas(s, s);
  const cCtx = col.getContext('2d');
  const bCtx = bump.getContext('2d');
  const cx = s / 2, cy = s / 2;

  // Base metallic steel disc
  cCtx.fillStyle = '#4f5a68';
  cCtx.fillRect(0, 0, s, s);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, s, s);

  // Concentric brushed machining grooves
  for (let r = 82; r < 248; r += 3) {
    const v = 135 + Math.round(Math.sin(r * 0.65) * 18 + (r % 9 === 0 ? -16 : 0));
    cCtx.beginPath();
    cCtx.arc(cx, cy, r, 0, Math.PI * 2);
    cCtx.strokeStyle = `rgb(${v},${v + 4},${v + 12})`;
    cCtx.lineWidth = 2.6;
    cCtx.stroke();

    bCtx.beginPath();
    bCtx.arc(cx, cy, r, 0, Math.PI * 2);
    bCtx.strokeStyle = r % 6 === 0 ? '#a8a8a8' : '#707070';
    bCtx.lineWidth = 2;
    bCtx.stroke();
  }

  // Cross-drilled ventilation holes & radial cooling slots
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    // Radial heat slot
    cCtx.save();
    cCtx.translate(cx, cy);
    cCtx.rotate(ang);
    cCtx.strokeStyle = '#202630';
    cCtx.lineWidth = 6;
    cCtx.beginPath();
    cCtx.moveTo(118, 0);
    cCtx.lineTo(222, 24);
    cCtx.stroke();
    cCtx.restore();

    bCtx.save();
    bCtx.translate(cx, cy);
    bCtx.rotate(ang);
    bCtx.strokeStyle = '#181818';
    bCtx.lineWidth = 7;
    bCtx.beginPath();
    bCtx.moveTo(118, 0);
    bCtx.lineTo(222, 24);
    bCtx.stroke();
    bCtx.restore();

    // 3 cross-drilled cooling holes between slots
    for (let h = 0; h < 3; h++) {
      const ha = ang + Math.PI / 12 + (h - 1) * 0.06;
      const hr = 132 + h * 36;
      const hx = cx + Math.cos(ha) * hr;
      const hy = cy + Math.sin(ha) * hr;
      cCtx.beginPath();
      cCtx.arc(hx, hy, 8, 0, Math.PI * 2);
      cCtx.fillStyle = '#151c26';
      cCtx.fill();
      bCtx.beginPath();
      bCtx.arc(hx, hy, 9, 0, Math.PI * 2);
      bCtx.fillStyle = '#0c0c0c';
      bCtx.fill();
    }
  }

  // Dark inner mounting hat + 8 steel hub bolts
  cCtx.beginPath();
  cCtx.arc(cx, cy, 92, 0, Math.PI * 2);
  cCtx.fillStyle = '#2b3544';
  cCtx.fill();
  cCtx.lineWidth = 6;
  cCtx.strokeStyle = '#68778c';
  cCtx.stroke();
  for (let b = 0; b < 8; b++) {
    const ba = (b / 8) * Math.PI * 2;
    cCtx.beginPath();
    cCtx.arc(cx + Math.cos(ba) * 68, cy + Math.sin(ba) * 68, 9, 0, Math.PI * 2);
    cCtx.fillStyle = '#cfd8e4';
    cCtx.fill();
    cCtx.strokeStyle = '#1a2230';
    cCtx.lineWidth = 2;
    cCtx.stroke();
  }
  cCtx.beginPath();
  cCtx.arc(cx, cy, 38, 0, Math.PI * 2);
  cCtx.fillStyle = '#18202c';
  cCtx.fill();

  return {
    map: configureTex(col, 1, 1, true),
    bumpMap: configureTex(bump, 1, 1, false),
  };
}
