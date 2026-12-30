// Shared procedural canvas textures for Hari 7 (zero external images, crisp PBR maps).
import * as THREE from 'three';

function makeCanvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeDataCanvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  return tex;
}

// Microscopy brushed slate stage surface with fine etched micrometer grid ticks
export function createStageGridTexture() {
  const tex = makeCanvas(1024, 1024, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, w * 0.52);
    g.addColorStop(0, '#314357');
    g.addColorStop(0.55, '#223142');
    g.addColorStop(1, '#182433');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Fine brushed metal grain
    for (let y = 0; y < h; y += 2) {
      const a = 0.015 + (((y * 7919) % 100) / 100) * 0.025;
      ctx.fillStyle = `rgba(180,210,240,${a.toFixed(3)})`;
      ctx.fillRect(0, y, w, 1);
    }

    // Subtle micrometer grid
    ctx.strokeStyle = 'rgba(110, 185, 225, 0.14)';
    ctx.lineWidth = 1.5;
    const step = 64;
    for (let i = 0; i <= w; i += step) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(145, 220, 255, 0.28)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i <= w; i += step * 4) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
    }

    // Concentric reticle ring
    ctx.strokeStyle = 'rgba(56, 232, 255, 0.20)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(w / 2, h / 2, 210, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([8, 10]);
    ctx.beginPath(); ctx.arc(w / 2, h / 2, 340, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    // Small calibration label
    ctx.fillStyle = 'rgba(185, 230, 255, 0.42)';
    ctx.font = '600 18px monospace';
    ctx.fillText('100 µm / DIV · 400× MACRO', 42, h - 42);
  });
  return tex;
}

// Brushed surgical steel map for the giant syringe needle
export function createSteelTexture() {
  const tex = makeCanvas(512, 1024, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0.0, '#96a2b2');
    g.addColorStop(0.24, '#e6eef7');
    g.addColorStop(0.45, '#b6c2d0');
    g.addColorStop(0.7, '#eef4fb');
    g.addColorStop(1.0, '#7c8899');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Fine circumferential lathe lines
    for (let y = 0; y < h; y += 2) {
      const a = 0.03 + (((y * 2657) % 100) / 100) * 0.05;
      ctx.fillStyle = y % 4 === 0 ? `rgba(255,255,255,${a})` : `rgba(40,55,75,${a})`;
      ctx.fillRect(0, y, w, 1);
    }

    // Subtle etched gauge markings
    ctx.fillStyle = 'rgba(28, 40, 56, 0.45)';
    for (let y = 140; y < h - 80; y += 52) {
      const long = ((y - 140) / 52) % 2 === 0;
      ctx.fillRect(190, y, long ? 64 : 36, 4);
    }
    ctx.font = 'bold 28px monospace';
    ctx.fillText('23G', 190, 120);
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

// Geometric translucent hydrogel cellular cross-section pattern (ZERO gore!)
export function createEpidermisCellTexture() {
  return makeCanvas(512, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#efc5ab');
    g.addColorStop(0.45, '#de9c8d');
    g.addColorStop(1, '#ba7884');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Crisp geometric cellular honeycomb polygons
    ctx.strokeStyle = 'rgba(255, 240, 228, 0.34)';
    ctx.lineWidth = 2;
    const r = 22;
    const dx = r * 1.5;
    const dy = r * Math.sqrt(3);
    for (let col = -1; col < w / dx + 2; col++) {
      for (let row = -1; row < h / dy + 2; row++) {
        const cx = col * dx;
        const cy = row * dy + (col % 2 ? dy / 2 : 0);
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ang = (k * Math.PI) / 3;
          const px = cx + Math.cos(ang) * r * 0.88;
          const py = cy + Math.sin(ang) * r * 0.88;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = ((col * 7 + row * 13) % 5 === 0)
          ? 'rgba(255, 242, 232, 0.14)'
          : 'rgba(135, 70, 82, 0.08)';
        ctx.fill();
        ctx.stroke();
      }
    }
  });
}

// Collagen geometric dermis weave (cool teal translucent gel — advertiser-friendly!)
export function createDermisGelTexture() {
  return makeCanvas(512, 384, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#3a627f');
    g.addColorStop(0.55, '#2b4d68');
    g.addColorStop(1, '#203c54');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Sweeping collagen fiber bands (subtle architectural lines)
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 18; i++) {
      const y0 = (i / 18) * h;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(92, 200, 238, 0.18)' : 'rgba(210, 235, 255, 0.09)';
      ctx.beginPath();
      for (let x = 0; x <= w; x += 24) {
        const y = y0 + Math.sin((x / w) * Math.PI * 2 + i * 0.7) * 14;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  });
}

// Skin top micro-ridge relief texture (geometric glass-gel surface, subtle hexagonal facets)
export function createSkinTopTexture() {
  return makeCanvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#e7bca2';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255, 240, 224, 0.30)';
    ctx.lineWidth = 2;
    const step = 32;
    for (let i = -h; i < w + h; i += step) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + h * 0.55, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i, h); ctx.lineTo(i + h * 0.55, 0); ctx.stroke();
    }
    // Soft glossy pore micro-highlights
    for (let i = 0; i < 90; i++) {
      const x = ((i * 1973) % w);
      const y = ((i * 3511) % h);
      ctx.fillStyle = 'rgba(255, 245, 236, 0.14)';
      ctx.beginPath(); ctx.arc(x, y, 4 + (i % 4), 0, Math.PI * 2); ctx.fill();
    }
  });
}

export function createChitinBump() {
  const t = makeDataCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) {
      const v = 105 + Math.round(Math.sin((y / h) * Math.PI * 16) * 42);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, w, 5);
    }
  });
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 3);
  return t;
}

// Iridescent wing vein texture for stylized mosquito silhouette in Debate CTA
export function createWingTexture() {
  return makeCanvas(512, 192, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, 'rgba(180, 232, 255, 0.48)');
    g.addColorStop(0.6, 'rgba(255, 224, 148, 0.30)');
    g.addColorStop(1, 'rgba(140, 210, 255, 0.18)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(8, h * 0.5);
    ctx.bezierCurveTo(w * 0.3, h * 0.08, w * 0.85, h * 0.12, w - 8, h * 0.48);
    ctx.bezierCurveTo(w * 0.85, h * 0.86, w * 0.3, h * 0.90, 8, h * 0.5);
    ctx.fill();

    ctx.strokeStyle = 'rgba(220, 245, 255, 0.72)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Crisp longitudinal wing veins
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(255, 235, 190, 0.55)';
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath();
      ctx.moveTo(18, h * 0.5);
      ctx.quadraticCurveTo(w * 0.45, h * (0.5 + k * 0.14), w * 0.92, h * (0.48 + k * 0.11));
      ctx.stroke();
    }
  });
}

// Soft radial glow sprite for nerve nodes, saliva drops & spark bursts
export function createGlowSpriteTexture(inner = 'rgba(56,232,255,1)', mid = 'rgba(56,232,255,0.35)') {
  return makeCanvas(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    g.addColorStop(0, inner);
    g.addColorStop(0.4, mid);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

// Mosquito thorax & abdomen banded chitin texture
export function createBodyBandTexture() {
  return makeCanvas(256, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#36485d');
    g.addColorStop(1, '#1e2a38');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Crisp silvery-white Aedes/Culex-inspired banding
    for (let y = 24; y < h; y += 54) {
      ctx.fillStyle = 'rgba(218, 234, 250, 0.52)';
      ctx.fillRect(0, y, w, 12);
      ctx.fillStyle = 'rgba(255, 209, 71, 0.16)';
      ctx.fillRect(0, y + 12, w, 3);
    }
  });
}
