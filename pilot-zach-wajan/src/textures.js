import * as THREE from 'three';

// Deterministic RNG so every render is identical
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function tex(c, { repeat = [1, 1], srgb = false } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Smudgy / scratched steel: used as roughness + color variation
export function steelTextures(seed = 3) {
  const r = rng(seed);
  const S = 1024;
  const [c, g] = canvas(S);
  g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 240; i++) {
    const x = r() * S, y = r() * S, rad = 20 + r() * 120;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const v = r() < 0.5 ? 40 : 200;
    gr.addColorStop(0, `rgba(${v},${v},${v},${0.06 + r() * 0.1})`);
    gr.addColorStop(1, `rgba(${v},${v},${v},0)`);
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 1200; i++) {
    const x = r() * S, y = r() * S, a = r() * Math.PI, l = 4 + r() * 42;
    g.strokeStyle = `rgba(${r() < 0.5 ? 230 : 30},${r() < 0.5 ? 230 : 30},${r() < 0.5 ? 230 : 30},${0.08 + r() * 0.18})`;
    g.lineWidth = 0.6 + r() * 0.8;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  for (let i = 0; i < 450; i++) {
    g.fillStyle = `rgba(20,20,20,${0.1 + r() * 0.3})`;
    g.beginPath(); g.arc(r() * S, r() * S, 0.5 + r() * 2.2, 0, 7); g.fill();
  }
  const rough = tex(c);
  const [c2, g2] = canvas(S);
  g2.drawImage(c, 0, 0);
  g2.globalCompositeOperation = 'screen';
  g2.fillStyle = 'rgba(150,150,155,1)'; g2.fillRect(0, 0, S, S);
  const color = tex(c2, { srgb: true });
  return { rough, color };
}

// Pebbled matte-satin seasoned cast iron texture
export function castIronTextures(seed = 19) {
  const r = rng(seed);
  const S = 512;
  const [c, g] = canvas(S);
  const [b, gb] = canvas(S);
  const [rm, gr] = canvas(S);

  g.fillStyle = '#8b929d'; g.fillRect(0, 0, S, S);
  gb.fillStyle = '#808080'; gb.fillRect(0, 0, S, S);
  gr.fillStyle = '#a8a8a8'; gr.fillRect(0, 0, S, S);

  for (let i = 0; i < 140; i++) {
    const x = r() * S, y = r() * S, rad = 18 + r() * 78;
    const grad = g.createRadialGradient(x, y, 0, x, y, rad);
    const warm = r() < 0.4;
    grad.addColorStop(0, warm ? 'rgba(176,166,154,0.34)' : 'rgba(84,90,102,0.36)');
    grad.addColorStop(1, 'rgba(139,146,157,0)');
    g.fillStyle = grad; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);

    const rgrad = gr.createRadialGradient(x, y, 0, x, y, rad);
    const rv = r() < 0.5 ? 118 : 202;
    rgrad.addColorStop(0, `rgba(${rv},${rv},${rv},0.28)`);
    rgrad.addColorStop(1, 'rgba(168,168,168,0)');
    gr.fillStyle = rgrad; gr.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 11000; i++) {
    const x = r() * S, y = r() * S, rad = 0.7 + r() * 2.0;
    const v = 35 + Math.floor(r() * 185);
    gb.fillStyle = `rgba(${v},${v},${v},0.55)`;
    gb.beginPath(); gb.arc(x, y, rad, 0, Math.PI * 2); gb.fill();
    if (i % 2 === 0) {
      const cv = 82 + Math.floor(r() * 105);
      g.fillStyle = `rgba(${cv},${cv + 3},${cv + 7},0.35)`;
      g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
    }
  }
  for (let i = 0; i < 240; i++) {
    const rad = 14 + r() * (S * 0.48);
    const a0 = r() * Math.PI * 2;
    const span = 0.2 + r() * 0.65;
    g.strokeStyle = `rgba(218,224,234,${0.14 + r() * 0.16})`;
    g.lineWidth = 0.8 + r() * 1.5;
    g.beginPath(); g.arc(S * 0.5, S * 0.5, rad, a0, a0 + span); g.stroke();
  }
  for (let i = 0; i < 620; i++) {
    const x = r() * S, y = r() * S, a = r() * Math.PI, l = 10 + r() * 58;
    const bright = r() < 0.75;
    g.strokeStyle = bright ? `rgba(235,240,248,${0.16 + r() * 0.24})` : `rgba(52,56,64,${0.22 + r() * 0.22})`;
    g.lineWidth = 0.7 + r() * 1.1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    gr.strokeStyle = bright ? 'rgba(65,65,65,0.34)' : 'rgba(210,210,210,0.22)';
    gr.lineWidth = 0.9;
    gr.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); gr.stroke();
  }
  return {
    color: tex(c, { repeat: [1, 1], srgb: true }),
    bump: tex(b, { repeat: [2, 2] }),
    rough: tex(rm, { repeat: [1, 1] }),
  };
}

// Brittle cast-iron radial fracture crack texture (dark jagged fissure + warm metallic edge glint)
export function crackTexture(seed = 88) {
  const r = rng(seed);
  const S = 512;
  const [c, g] = canvas(S);
  g.clearRect(0, 0, S, S);
  const cx = S * 0.5;
  const cy = S * 0.5;

  // Impact crater / dent scuff at center
  const dent = g.createRadialGradient(cx, cy, 2, cx, cy, 42);
  dent.addColorStop(0.0, 'rgba(255, 195, 110, 0.92)');
  dent.addColorStop(0.28, 'rgba(220, 96, 36, 0.65)');
  dent.addColorStop(0.62, 'rgba(18, 22, 28, 0.78)');
  dent.addColorStop(1.0, 'rgba(18, 22, 28, 0.0)');
  g.fillStyle = dent;
  g.beginPath(); g.arc(cx, cy, 42, 0, Math.PI * 2); g.fill();

  const drawCrackBranch = (x0, y0, angle, length, width, depth) => {
    if (depth > 2 || length < 16) return;
    const steps = 8;
    let x = x0, y = y0, a = angle;
    const pts = [[x, y]];
    for (let s = 1; s <= steps; s++) {
      a += (r() - 0.5) * 0.55;
      const seg = length / steps;
      x += Math.cos(a) * seg;
      y += Math.sin(a) * seg;
      pts.push([x, y]);
      if (depth === 0 && (s === 3 || s === 5) && r() < 0.75) {
        drawCrackBranch(x, y, a + (r() < 0.5 ? 0.65 : -0.65), length * 0.48, width * 0.6, depth + 1);
      }
    }
    // Hot glowing edge highlight for high visibility on dark iron
    g.strokeStyle = 'rgba(255, 145, 58, 0.85)';
    g.lineWidth = width + 3.0;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    pts.forEach(([px, py], idx) => (idx === 0 ? g.moveTo(px, py) : g.lineTo(px, py)));
    g.stroke();

    // Sharp dark fractured steel crevice inside
    g.strokeStyle = 'rgba(10, 12, 16, 0.98)';
    g.lineWidth = width;
    g.beginPath();
    pts.forEach(([px, py], idx) => (idx === 0 ? g.moveTo(px, py) : g.lineTo(px, py)));
    g.stroke();

    // Bright chipped silver rim highlight offset 1.5px
    g.strokeStyle = 'rgba(235, 242, 252, 0.55)';
    g.lineWidth = Math.max(1.0, width * 0.35);
    g.beginPath();
    pts.forEach(([px, py], idx) => (idx === 0 ? g.moveTo(px + 2, py - 1.5) : g.lineTo(px + 2, py - 1.5)));
    g.stroke();
  };

  const arms = 6;
  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * Math.PI * 2 + (r() - 0.5) * 0.38;
    drawCrackBranch(cx, cy, a, 125 + r() * 80, 4.4, 0);
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Subtle architectural studio floor grid with soft radial fade (grounds world, eliminates empty void!)
export function studioFloorTexture() {
  const S = 1024;
  const [c, g] = canvas(S);
  g.clearRect(0, 0, S, S);

  // Soft floor tint disc
  const baseGrad = g.createRadialGradient(S / 2, S / 2, 40, S / 2, S / 2, S * 0.48);
  baseGrad.addColorStop(0.0, 'rgba(210, 232, 255, 0.34)');
  baseGrad.addColorStop(0.55, 'rgba(148, 198, 244, 0.18)');
  baseGrad.addColorStop(1.0, 'rgba(118, 184, 242, 0.0)');
  g.fillStyle = baseGrad;
  g.fillRect(0, 0, S, S);

  // Clean subtle measurement grid
  const step = 64;
  g.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  g.lineWidth = 1.6;
  for (let i = 0; i <= S; i += step) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, S); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(S, i); g.stroke();
  }
  // Concentric studio range rings
  g.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  g.lineWidth = 2.2;
  for (const rad of [140, 280, 420]) {
    g.beginPath(); g.arc(S / 2, S / 2, rad, 0, Math.PI * 2); g.stroke();
  }

  // Mask edges smoothly to transparent so there is never a hard plane seam
  g.globalCompositeOperation = 'destination-in';
  const mask = g.createRadialGradient(S / 2, S / 2, S * 0.12, S / 2, S / 2, S * 0.49);
  mask.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  mask.addColorStop(0.72, 'rgba(255,255,255,0.65)');
  mask.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  g.fillStyle = mask;
  g.fillRect(0, 0, S, S);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function featherTexture(seed = 31) {
  const r = rng(seed);
  const [c, g] = canvas(256, 256);
  g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    const v = 175 + Math.floor(r() * 65);
    g.strokeStyle = `rgb(${v},${v},${v})`;
    g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(0, y); g.lineTo(128, Math.max(0, y - 18)); g.lineTo(256, y); g.stroke();
  }
  g.strokeStyle = 'rgba(255,255,255,0.85)';
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 256); g.stroke();
  return tex(c, { srgb: true });
}

export function leatherTexture(seed = 37) {
  const r = rng(seed);
  const [c, g] = canvas(256);
  g.fillStyle = '#7c7c7c'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2200; i++) {
    const x = r() * 256, y = r() * 256, rad = 1 + r() * 3.2;
    const v = 60 + Math.floor(r() * 120);
    g.fillStyle = `rgba(${v},${v},${v},0.35)`;
    g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
  }
  return tex(c, { repeat: [2, 2] });
}

export function contactShadowTexture() {
  const [c, g] = canvas(256);
  const gr = g.createRadialGradient(128, 128, 8, 128, 128, 124);
  gr.addColorStop(0.0, 'rgba(16, 36, 68, 0.62)');
  gr.addColorStop(0.45, 'rgba(18, 42, 78, 0.34)');
  gr.addColorStop(0.78, 'rgba(22, 50, 90, 0.08)');
  gr.addColorStop(1.0, 'rgba(22, 50, 90, 0.0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function brushedTinTextures(seed = 29) {
  const r = rng(seed);
  const S = 512;
  const [c, g] = canvas(S);
  const [rm, gr] = canvas(S);
  g.fillStyle = '#cfd5dd'; g.fillRect(0, 0, S, S);
  gr.fillStyle = '#4f4f4f'; gr.fillRect(0, 0, S, S);
  for (let i = 0; i < 1800; i++) {
    const y = r() * S, x = r() * S, l = 40 + r() * 200;
    const light = r() < 0.55;
    g.strokeStyle = light ? `rgba(255,255,255,${0.08 + r() * 0.14})` : `rgba(120,128,138,${0.08 + r() * 0.14})`;
    g.lineWidth = 0.6 + r() * 0.8;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y); g.stroke();
    gr.strokeStyle = light ? 'rgba(42,42,42,0.22)' : 'rgba(130,130,130,0.22)';
    gr.lineWidth = 0.7;
    gr.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y); gr.stroke();
  }
  for (let y = 0; y < S; y += 32) {
    g.fillStyle = 'rgba(255,255,255,0.05)';
    g.fillRect(0, y, S, 3);
  }
  return {
    color: tex(c, { repeat: [2, 1], srgb: true }),
    rough: tex(rm, { repeat: [2, 1] }),
  };
}

export function woodTexture(seed = 7) {
  const r = rng(seed);
  const [c, g] = canvas(512, 512);
  g.fillStyle = '#8b5e36'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 120; i++) {
    const x = r() * 512;
    g.strokeStyle = `rgba(${r() < 0.5 ? 58 : 152},${r() < 0.5 ? 36 : 108},${r() < 0.5 ? 18 : 62},${0.16 + r() * 0.26})`;
    g.lineWidth = 1.5 + r() * 4.5;
    g.beginPath(); g.moveTo(x, 0);
    for (let y = 0; y <= 512; y += 32) g.lineTo(x + Math.sin(y * 0.015 + i) * 7, y);
    g.stroke();
  }
  return tex(c, { repeat: [1, 1], srgb: true });
}

export function fabricTexture(seed = 11) {
  const r = rng(seed);
  const [c, g] = canvas(256);
  g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) for (let x = 0; x < 256; x += 2) {
    const v = 110 + ((x + y) % 4 ? 20 : -20) + r() * 30;
    g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 2, 2);
  }
  return tex(c, { repeat: [6, 6] });
}

export function skinTexture(seed = 5) {
  const r = rng(seed);
  const [c, g] = canvas(256);
  g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3000; i++) {
    const v = 100 + r() * 60;
    g.fillStyle = `rgba(${v},${v},${v},0.5)`;
    g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2);
  }
  return tex(c, { repeat: [3, 3] });
}

export function glowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const [c, g] = canvas(128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, inner);
  gr.addColorStop(0.25, inner.replace(/[\d.]+\)$/, '0.6)'));
  gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function smokeTexture() {
  const [c, g] = canvas(128);
  const gr = g.createRadialGradient(64, 64, 6, 64, 64, 62);
  gr.addColorStop(0.0, 'rgba(230, 236, 245, 0.75)');
  gr.addColorStop(0.45, 'rgba(200, 210, 224, 0.36)');
  gr.addColorStop(1.0, 'rgba(180, 195, 212, 0.0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Crisp two-line badge texture for cutaway measurements & ratios
export function badgeTexture(line1, line2, accent = '#ffd147') {
  const [c, g] = canvas(512, 230);
  g.clearRect(0, 0, 512, 230);
  const r = 34;
  g.fillStyle = 'rgba(11, 19, 32, 0.90)';
  g.strokeStyle = accent;
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(r + 12, 16);
  g.lineTo(500 - r, 16);
  g.quadraticCurveTo(500, 16, 500, 16 + r);
  g.lineTo(500, 214 - r);
  g.quadraticCurveTo(500, 214, 500 - r, 214);
  g.lineTo(r + 12, 214);
  g.quadraticCurveTo(12, 214, 12, 214 - r);
  g.lineTo(12, 16 + r);
  g.quadraticCurveTo(12, 16, r + 12, 16);
  g.closePath();
  g.fill();
  g.stroke();

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#e5eefb';
  g.font = '800 50px Cap, Montserrat, Arial, sans-serif';
  g.fillText(line1, 256, 78);
  g.fillStyle = accent;
  g.font = '800 66px Cap, Montserrat, Arial, sans-serif';
  g.fillText(line2, 256, 154);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Single-line high-contrast pill badge (e.g. "200 KM/JAM", "7,5× LEBIH TEBAL", "KUAT", "PECAH?")
export function pillTexture(text, { bg = 'rgba(11,19,32,0.92)', accent = '#ffd147', textColor = '#ffffff' } = {}) {
  const [c, g] = canvas(640, 148);
  g.clearRect(0, 0, 640, 148);
  const r = 56;
  g.fillStyle = bg;
  g.strokeStyle = accent;
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(r + 14, 16);
  g.lineTo(626 - r, 16);
  g.quadraticCurveTo(626, 16, 626, 16 + r);
  g.lineTo(626, 132 - r);
  g.quadraticCurveTo(626, 132, 626 - r, 132);
  g.lineTo(r + 14, 132);
  g.quadraticCurveTo(14, 132, 14, 132 - r);
  g.lineTo(14, 16 + r);
  g.quadraticCurveTo(14, 16, r + 14, 16);
  g.closePath();
  g.fill();
  g.stroke();

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = textColor;
  g.font = '800 60px Cap, Montserrat, Arial, sans-serif';
  g.fillText(text, 320, 76);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
