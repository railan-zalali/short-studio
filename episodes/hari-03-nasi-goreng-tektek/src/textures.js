import * as THREE from 'three';
import { rng } from './anim.js';

function makeCanvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function toTex(c, { repeat = [1, 1], srgb = false, wrap = THREE.RepeatWrapping } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = wrap;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Seasoned carbon-steel wok textures — deliberately bright gunmetal-slate with oiled warm patina
// so the wok NEVER crushes to flat pitch black in night/studio lighting!
export function wokTextures(seed = 42) {
  const r = rng(seed);
  const S = 1024;
  const [c, g] = makeCanvas(S);
  const [rm, gr] = makeCanvas(S);
  const [bm, gb] = makeCanvas(S);

  // Albedo base: mid-value seasoned blue-steel grey (#6c7888) transitioning vertically from bronze-warm belly to silver-grey rim
  const baseGrad = g.createLinearGradient(0, 0, 0, S);
  baseGrad.addColorStop(0.00, '#7c6b5a'); // warm heat-blued/bronze patina base
  baseGrad.addColorStop(0.28, '#5f6c7d'); // deep seasoned slate-steel (bright enough to read!)
  baseGrad.addColorStop(0.62, '#6d7b8e'); // mid oiled carbon steel
  baseGrad.addColorStop(0.88, '#8d99aa'); // brushed upper rim catching lights
  baseGrad.addColorStop(1.00, '#a3afbe'); // rolled rim lip highlights
  g.fillStyle = baseGrad;
  g.fillRect(0, 0, S, S);

  gr.fillStyle = '#626262';
  gr.fillRect(0, 0, S, S);
  gb.fillStyle = '#808080';
  gb.fillRect(0, 0, S, S);

  // Spun lathe concentric horizontal striations (wrap cleanly around U)
  for (let y = 0; y < S; y += 2) {
    const k = r();
    const a = 0.05 + k * 0.14;
    const bright = r() < 0.52;
    g.fillStyle = bright ? `rgba(218,228,242,${a})` : `rgba(42,50,62,${a * 0.85})`;
    g.fillRect(0, y, S, 1 + Math.floor(r() * 2));

    const rv = bright ? 62 + Math.floor(r() * 48) : 122 + Math.floor(r() * 56);
    gr.fillStyle = `rgba(${rv},${rv},${rv},0.28)`;
    gr.fillRect(0, y, S, 2);

    const bv = bright ? 150 + Math.floor(r() * 48) : 82 + Math.floor(r() * 44);
    gb.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
    gb.fillRect(0, y, S, 2);
  }

  // Soft polymerized oil blotches & heat temper iridescence (warm amber + blue-violet steel tint)
  for (let i = 0; i < 120; i++) {
    const x = r() * S;
    const y = r() * S;
    const rad = 28 + r() * 115;
    const grad = g.createRadialGradient(x, y, 0, x, y, rad);
    const kind = r();
    if (kind < 0.36) {
      grad.addColorStop(0, 'rgba(176,128,74,0.22)'); // warm seasoned oil sheen
    } else if (kind < 0.62) {
      grad.addColorStop(0, 'rgba(92,130,182,0.20)'); // heat-tempered blue steel
    } else {
      grad.addColorStop(0, 'rgba(205,216,232,0.16)'); // bright bare metallic gleam
    }
    grad.addColorStop(1, 'rgba(110,124,142,0)');
    g.fillStyle = grad;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);

    const rgrad = gr.createRadialGradient(x, y, 0, x, y, rad);
    const rv = r() < 0.5 ? 48 : 148;
    rgrad.addColorStop(0, `rgba(${rv},${rv},${rv},0.30)`);
    rgrad.addColorStop(1, 'rgba(98,98,98,0)');
    gr.fillStyle = rgrad;
    gr.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  // Fine hammered dimple micro-texture + spatula swirl scratches
  for (let i = 0; i < 2400; i++) {
    const x = r() * S;
    const y = r() * S;
    const rad = 2.0 + r() * 5.2;
    const v = 96 + Math.floor(r() * 88);
    gb.fillStyle = `rgba(${v},${v},${v},0.20)`;
    gb.beginPath();
    gb.arc(x, y, rad, 0, Math.PI * 2);
    gb.fill();
  }
  for (let i = 0; i < 720; i++) {
    const x = r() * S;
    const y = r() * S;
    const a = (r() - 0.5) * 0.6;
    const l = 18 + r() * 86;
    g.strokeStyle = r() < 0.72 ? `rgba(232,240,252,${0.14 + r() * 0.16})` : `rgba(50,58,72,${0.14 + r() * 0.12})`;
    g.lineWidth = 0.7 + r() * 1.1;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }

  return {
    color: toTex(c, { srgb: true }),
    rough: toTex(rm),
    bump: toTex(bm),
  };
}

// Brushed stainless steel for Gerobak Tek-Tek stove deck
export function stainlessTextures(seed = 17) {
  const r = rng(seed);
  const S = 512;
  const [c, g] = makeCanvas(S);
  const [rm, gr] = makeCanvas(S);
  g.fillStyle = '#aeb8c6';
  g.fillRect(0, 0, S, S);
  gr.fillStyle = '#5c5c5c';
  gr.fillRect(0, 0, S, S);
  for (let i = 0; i < 2000; i++) {
    const y = r() * S;
    const x = r() * S;
    const l = 48 + r() * 240;
    const light = r() < 0.55;
    g.strokeStyle = light ? `rgba(245,250,255,${0.08 + r() * 0.16})` : `rgba(82,92,108,${0.08 + r() * 0.14})`;
    g.lineWidth = 0.7 + r() * 0.9;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + l, y);
    g.stroke();
    gr.strokeStyle = light ? 'rgba(54,54,54,0.22)' : 'rgba(132,132,132,0.22)';
    gr.beginPath();
    gr.moveTo(x, y);
    gr.lineTo(x + l, y);
    gr.stroke();
  }
  return {
    color: toTex(c, { repeat: [2, 2], srgb: true }),
    rough: toTex(rm, { repeat: [2, 2] }),
  };
}

// Warm beechwood texture for wok handle & spatula
export function woodTextures(seed = 9) {
  const r = rng(seed);
  const S = 512;
  const [c, g] = makeCanvas(S);
  g.fillStyle = '#9f6d40';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 140; i++) {
    const x = r() * S;
    g.strokeStyle = r() < 0.5 ? 'rgba(66,38,18,0.24)' : 'rgba(205,156,98,0.22)';
    g.lineWidth = 1.5 + r() * 4.5;
    g.beginPath();
    g.moveTo(x, 0);
    for (let y = 0; y <= S; y += 32) {
      g.lineTo(x + Math.sin(y * 0.018 + i) * 7, y);
    }
    g.stroke();
  }
  return toTex(c, { srgb: true });
}

// Warm night-market ceramic backsplash tiles (gives believable kitchen/gerobak depth!)
export function tileTextures(seed = 21) {
  const r = rng(seed);
  const S = 512;
  const [c, g] = makeCanvas(S);
  const [rm, gr] = makeCanvas(S);
  g.fillStyle = '#29384d';
  g.fillRect(0, 0, S, S);
  gr.fillStyle = '#c0c0c0';
  gr.fillRect(0, 0, S, S);

  const cols = 4;
  const rows = 8;
  const tw = S / cols;
  const th = S / rows;
  for (let row = 0; row < rows; row++) {
    const ox = (row % 2) * (tw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const shade = 48 + Math.floor(r() * 20);
      const blue = 78 + Math.floor(r() * 24);
      g.fillStyle = `rgb(${shade},${shade + 14},${blue})`;
      g.fillRect(col * tw + ox + 4, row * th + 4, tw - 8, th - 8);
      // Slight glossy highlight edge
      g.fillStyle = 'rgba(180,210,245,0.06)';
      g.fillRect(col * tw + ox + 6, row * th + 6, tw - 12, 8);
      gr.fillStyle = `rgb(${55 + Math.floor(r() * 26)},${55 + Math.floor(r() * 26)},${55 + Math.floor(r() * 26)})`;
      gr.fillRect(col * tw + ox + 4, row * th + 4, tw - 8, th - 8);
    }
  }
  return {
    color: toTex(c, { repeat: [4, 2], srgb: true }),
    rough: toTex(rm, { repeat: [4, 2] }),
  };
}

// Generic stylized Kecap Manis bottle label (no real brand trademark)
export function kecapLabelTexture() {
  const [c, g] = makeCanvas(512, 256);
  g.fillStyle = '#f6ecd7';
  g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#7e1e16';
  g.fillRect(0, 0, 512, 42);
  g.fillRect(0, 214, 512, 42);
  g.strokeStyle = '#c8922b';
  g.lineWidth = 6;
  g.strokeRect(18, 56, 476, 144);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#2a160c';
  g.font = '800 72px Cap, Montserrat, Arial, sans-serif';
  g.fillText('KECAP', 256, 118);
  g.fillStyle = '#992c1c';
  g.font = '700 32px Cap, Montserrat, Arial, sans-serif';
  g.fillText('MANIS SPESIAL', 256, 168);
  return toTex(c, { srgb: true, wrap: THREE.ClampToEdgeWrapping });
}

// Studio floor measurement grid (soft radial fade so world never feels like empty void)
export function floorGridTexture() {
  const S = 1024;
  const [c, g] = makeCanvas(S);
  g.clearRect(0, 0, S, S);
  const bg = g.createRadialGradient(S / 2, S / 2, 40, S / 2, S / 2, S * 0.48);
  bg.addColorStop(0.0, 'rgba(130, 168, 212, 0.22)');
  bg.addColorStop(0.6, 'rgba(72, 102, 144, 0.12)');
  bg.addColorStop(1.0, 'rgba(30, 48, 76, 0.0)');
  g.fillStyle = bg;
  g.fillRect(0, 0, S, S);
  g.strokeStyle = 'rgba(180, 210, 245, 0.18)';
  g.lineWidth = 1.6;
  for (let i = 0; i <= S; i += 64) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, S); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(S, i); g.stroke();
  }
  g.globalCompositeOperation = 'destination-in';
  const m = g.createRadialGradient(S / 2, S / 2, S * 0.14, S / 2, S / 2, S * 0.49);
  m.addColorStop(0, 'rgba(255,255,255,1)');
  m.addColorStop(0.7, 'rgba(255,255,255,0.55)');
  m.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = m;
  g.fillRect(0, 0, S, S);
  return toTex(c, { srgb: true, wrap: THREE.ClampToEdgeWrapping });
}

export function smokeTexture(warm = false) {
  const [c, g] = makeCanvas(256);
  const gr = g.createRadialGradient(128, 128, 10, 128, 128, 122);
  if (warm) {
    gr.addColorStop(0.0, 'rgba(255, 224, 178, 0.70)');
    gr.addColorStop(0.38, 'rgba(232, 188, 138, 0.36)');
    gr.addColorStop(0.72, 'rgba(188, 152, 122, 0.12)');
    gr.addColorStop(1.0, 'rgba(160, 130, 110, 0.0)');
  } else {
    gr.addColorStop(0.0, 'rgba(228, 238, 248, 0.65)');
    gr.addColorStop(0.45, 'rgba(195, 210, 228, 0.28)');
    gr.addColorStop(1.0, 'rgba(170, 188, 210, 0.0)');
  }
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 256);
  return toTex(c, { srgb: true, wrap: THREE.ClampToEdgeWrapping });
}

export function glowTexture(inner = 'rgba(255,214,120,1)', mid = 'rgba(255,120,30,0.48)') {
  const [c, g] = makeCanvas(256);
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 126);
  gr.addColorStop(0.0, inner);
  gr.addColorStop(0.28, mid);
  gr.addColorStop(0.65, 'rgba(255,70,12,0.12)');
  gr.addColorStop(1.0, 'rgba(255,40,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 256);
  return toTex(c, { srgb: true, wrap: THREE.ClampToEdgeWrapping });
}

// Pill badge for CTA choices & callouts
export function pillTexture(text, { bg = 'rgba(13,20,32,0.92)', accent = '#ffd147', textColor = '#ffffff', sub = '' } = {}) {
  const w = 640;
  const h = sub ? 186 : 148;
  const [c, g] = makeCanvas(w, h);
  g.clearRect(0, 0, w, h);
  const r = 48;
  g.fillStyle = bg;
  g.strokeStyle = accent;
  g.lineWidth = 10;
  g.beginPath();
  g.roundRect(14, 14, w - 28, h - 28, r);
  g.fill();
  g.stroke();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = textColor;
  g.font = '800 58px Cap, Montserrat, Arial, sans-serif';
  g.fillText(text, w / 2, sub ? h * 0.42 : h * 0.52);
  if (sub) {
    g.fillStyle = accent;
    g.font = '500 30px JB, monospace';
    g.fillText(sub, w / 2, h * 0.74);
  }
  return toTex(c, { srgb: true, wrap: THREE.ClampToEdgeWrapping });
}

// Dynamic digital thermometer canvas texture
export function createGaugeTexture() {
  const [c, g] = makeCanvas(560, 240);
  const tex = toTex(c, { srgb: true, wrap: THREE.ClampToEdgeWrapping });
  const update = (tempC, label, accent, hotProgress = 0) => {
    g.clearRect(0, 0, 560, 240);
    g.fillStyle = 'rgba(10, 15, 24, 0.90)';
    g.strokeStyle = accent;
    g.lineWidth = 8;
    g.beginPath();
    g.roundRect(10, 10, 540, 220, 34);
    g.fill();
    g.stroke();

    // Header tag
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillStyle = '#a8b7cc';
    g.font = '500 28px JB, monospace';
    g.fillText(label, 40, 54);

    // Big temp readout
    g.fillStyle = accent;
    g.font = '800 92px Cap, Montserrat, Arial, sans-serif';
    g.fillText(`${tempC}°C`, 38, 128);

    // Temperature bar
    const bx = 40;
    const by = 186;
    const bw = 480;
    const bh = 22;
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.beginPath();
    g.roundRect(bx, by, bw, bh, 11);
    g.fill();

    const grad = g.createLinearGradient(bx, 0, bx + bw, 0);
    grad.addColorStop(0.0, '#38bdf8');
    grad.addColorStop(0.42, '#ffd147');
    grad.addColorStop(0.75, '#ff7b24');
    grad.addColorStop(1.0, '#ff4b4b');
    g.fillStyle = grad;
    g.beginPath();
    g.roundRect(bx, by, Math.max(24, bw * Math.min(1, hotProgress)), bh, 11);
    g.fill();

    tex.needsUpdate = true;
  };
  update(120, 'SUHU WAJAN', '#38E8FF', 0.35);
  return { tex, update };
}

// Breakdown layer surface textures
export function maillardDiscTexture(seed = 51) {
  const r = rng(seed);
  const S = 512;
  const [c, g] = makeCanvas(S);
  g.fillStyle = '#75411d';
  g.fillRect(0, 0, S, S);
  // Stylized molecular sugar+amino lattice hexagons + golden toasted rice glow
  const rad = g.createRadialGradient(256, 256, 16, 256, 256, 250);
  rad.addColorStop(0, '#f0a642');
  rad.addColorStop(0.55, '#c46c27');
  rad.addColorStop(1, '#5e2e12');
  g.fillStyle = rad;
  g.fillRect(0, 0, S, S);

  g.strokeStyle = 'rgba(255, 226, 160, 0.55)';
  g.lineWidth = 3;
  for (let i = 0; i < 36; i++) {
    const cx = 60 + r() * 392;
    const cy = 60 + r() * 392;
    const hr = 18 + r() * 24;
    g.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const px = cx + Math.cos(a) * hr;
      const py = cy + Math.sin(a) * hr;
      if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
    g.stroke();
  }
  for (let i = 0; i < 95; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(255,235,190,0.75)' : 'rgba(255,155,64,0.65)';
    g.beginPath();
    g.arc(r() * S, r() * S, 3 + r() * 7, 0, Math.PI * 2);
    g.fill();
  }
  return toTex(c, { srgb: true });
}

export function caramelDiscTexture(seed = 67) {
  const r = rng(seed);
  const S = 512;
  const [c, g] = makeCanvas(S);
  const rad = g.createRadialGradient(256, 256, 10, 256, 256, 256);
  rad.addColorStop(0, '#ffd27a');
  rad.addColorStop(0.45, '#e88b26');
  rad.addColorStop(0.85, '#994712');
  rad.addColorStop(1, '#58250a');
  g.fillStyle = rad;
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 20; i++) {
    g.strokeStyle = 'rgba(255, 240, 200, 0.36)';
    g.lineWidth = 2 + r() * 4;
    g.beginPath();
    g.arc(256, 256, 24 + i * 11, r() * Math.PI * 2, r() * Math.PI * 2 + 1.8);
    g.stroke();
  }
  // Subtle cyan scientific ring overlay
  g.strokeStyle = 'rgba(56, 232, 255, 0.72)';
  g.lineWidth = 5;
  g.beginPath();
  g.arc(256, 256, 178, 0, Math.PI * 2);
  g.stroke();
  return toTex(c, { srgb: true });
}

export function burnerDiscTexture() {
  const S = 512;
  const [c, g] = makeCanvas(S);
  g.fillStyle = '#1f2630';
  g.fillRect(0, 0, S, S);
  g.strokeStyle = '#38bdf8';
  g.lineWidth = 10;
  g.beginPath();
  g.arc(256, 256, 195, 0, Math.PI * 2);
  g.stroke();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const x = 256 + Math.cos(a) * 145;
    const y = 256 + Math.sin(a) * 145;
    const gr = g.createRadialGradient(x, y, 2, x, y, 26);
    gr.addColorStop(0, '#ffede0');
    gr.addColorStop(0.4, '#ff7b2b');
    gr.addColorStop(1, 'rgba(56,189,248,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, 26, 0, Math.PI * 2);
    g.fill();
  }
  return toTex(c, { srgb: true });
}
