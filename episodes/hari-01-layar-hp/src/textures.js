// High-resolution procedural PBR canvas textures for Hari 01 (zero external images).

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeCanvasTex(w, h, draw, { repeat = [1, 1], isColor = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (isColor) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8;
  return t;
}

import * as THREE from 'three';

export function createCeramicTileTextures() {
  const rng = mulberry32(0x1a2b3c);
  const color = makeCanvasTex(1024, 1024, (ctx, w, h) => {
    // Warm sunlit cream-porcelain tile base
    ctx.fillStyle = '#ddd3c4';
    ctx.fillRect(0, 0, w, h);

    // 2x2 tiles per UV repeat with realistic grout lines
    const tiles = 2;
    const step = w / tiles;
    const grout = 14;

    for (let ty = 0; ty < tiles; ty++) {
      for (let tx = 0; tx < tiles; tx++) {
        const ox = tx * step + grout / 2;
        const oy = ty * step + grout / 2;
        const tw = step - grout;
        const th = step - grout;
        const shade = 226 + Math.floor((rng() - 0.5) * 14);
        const warm = 216 + Math.floor((rng() - 0.5) * 12);
        const blue = 200 + Math.floor((rng() - 0.5) * 12);

        const g = ctx.createLinearGradient(ox, oy, ox + tw, oy + th);
        g.addColorStop(0, `rgb(${shade + 5},${warm + 4},${blue + 2})`);
        g.addColorStop(1, `rgb(${shade - 10},${warm - 9},${blue - 9})`);
        ctx.fillStyle = g;
        ctx.fillRect(ox, oy, tw, th);

        // Soft stone/porcelain veining
        ctx.save();
        ctx.beginPath();
        ctx.rect(ox, oy, tw, th);
        ctx.clip();
        for (let v = 0; v < 10; v++) {
          ctx.strokeStyle = `rgba(145, 134, 120, ${0.06 + rng() * 0.08})`;
          ctx.lineWidth = 2 + rng() * 14;
          ctx.beginPath();
          let vx = ox + rng() * tw;
          let vy = oy + rng() * th;
          ctx.moveTo(vx, vy);
          for (let s = 0; s < 5; s++) {
            vx += (rng() - 0.25) * 140;
            vy += (rng() - 0.35) * 140;
            ctx.quadraticCurveTo(vx - 30, vy + 20, vx, vy);
          }
          ctx.stroke();
        }
        // Subtle mineral speckles
        for (let p = 0; p < 160; p++) {
          ctx.fillStyle = `rgba(120,110,98,${0.04 + rng() * 0.06})`;
          ctx.fillRect(ox + rng() * tw, oy + rng() * th, 2 + rng() * 3, 2 + rng() * 3);
        }
        // Bevel rim highlight
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 4;
        ctx.strokeRect(ox + 2, oy + 2, tw - 4, th - 4);
        ctx.restore();
      }
    }

    // Recessed warm-grey grout lines
    ctx.strokeStyle = '#998f82';
    ctx.lineWidth = grout;
    for (let i = 0; i <= tiles; i++) {
      const p = i * step;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(w, p);
      ctx.stroke();
    }
  }, { repeat: [4, 4], isColor: true });

  const rough = makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#383838'; // glossy porcelain glaze
    ctx.fillRect(0, 0, w, h);
    const step = w / 2;
    ctx.strokeStyle = '#d8d8d8'; // rough matte grout
    ctx.lineWidth = 8;
    for (let i = 0; i <= 2; i++) {
      const p = i * step;
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(w, p); ctx.stroke();
    }
  }, { repeat: [4, 4], isColor: false });

  return { color, rough };
}

export function createOledScreenTexture() {
  return makeCanvasTex(720, 1500, (ctx, w, h) => {
    // Deep sapphire -> violet -> warm coral sunrise lockscreen (vivid, zero crush!)
    const g = ctx.createLinearGradient(0, 0, w * 0.4, h);
    g.addColorStop(0, '#132046');
    g.addColorStop(0.44, '#362d78');
    g.addColorStop(0.76, '#b8505f');
    g.addColorStop(1, '#f49a58');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Horizon glow orb
    const sun = ctx.createRadialGradient(w * 0.65, h * 0.72, 16, w * 0.65, h * 0.72, w * 0.85);
    sun.addColorStop(0, 'rgba(255, 224, 166, 0.72)');
    sun.addColorStop(0.45, 'rgba(255, 130, 95, 0.25)');
    sun.addColorStop(1, 'rgba(255, 130, 95, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    // Abstract soft mountain ridges for depth
    ctx.fillStyle = 'rgba(18, 22, 48, 0.48)';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.74);
    ctx.quadraticCurveTo(w * 0.28, h * 0.63, w * 0.56, h * 0.76);
    ctx.quadraticCurveTo(w * 0.82, h * 0.84, w, h * 0.70);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Dynamic pill notch
    ctx.fillStyle = '#090b10';
    ctx.beginPath();
    ctx.roundRect(w / 2 - 108, 44, 216, 62, 31);
    ctx.fill();
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(w / 2 + 56, 75, 14, 0, Math.PI * 2);
    ctx.fill();

    // Status icons (top-right subtle bars)
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 4; i++) {
      const bh = 8 + i * 5;
      ctx.fillRect(w - 130 + i * 10, 82 - bh, 6, bh);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.strokeRect(w - 82, 66, 36, 18);
    ctx.fillRect(w - 78, 70, 26, 10);

    // Date & Clock (Indonesian!)
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '600 38px Inter, sans-serif';
    ctx.fillText('Senin, 12 Mei', w / 2, 248);
    ctx.font = '800 206px InterTight, sans-serif';
    ctx.fillText('09:41', w / 2, 448);

    // Glassy notification pill
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.beginPath();
    ctx.roundRect(62, h - 250, w - 124, 112, 30);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFD147';
    ctx.font = '700 26px Inter, sans-serif';
    ctx.fillText('Sains & Fisika', 102, h - 202);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '500 24px Inter, sans-serif';
    ctx.fillText('Kaca layar retak ~1.500 m/dtk!', 102, h - 166);

    // Bottom home indicator
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.roundRect(w / 2 - 128, h - 52, 256, 10, 5);
    ctx.fill();
  }, { repeat: [1, 1], isColor: true });
}

export function createBatteryTexture() {
  return makeCanvasTex(520, 760, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#424b58');
    g.addColorStop(1, '#2a313b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Satin foil sheen bands
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(0, h * 0.28, w, 65);
    ctx.fillRect(0, h * 0.65, w, 30);

    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, w - 48, h - 48);

    ctx.fillStyle = '#eef2f6';
    ctx.font = '700 50px Inter, sans-serif';
    ctx.fillText('Li-ion', 56, 126);
    ctx.fillStyle = '#c5d0de';
    ctx.font = '500 32px JB, monospace';
    ctx.fillText('4.500 mAh', 56, 180);
    ctx.fillText('17,4 Wh · 3,87 V', 56, 224);

    // Safety marks
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 3;
    ctx.strokeRect(56, 270, 88, 48);
    ctx.fillStyle = '#c5d0de';
    ctx.font = '600 22px JB, monospace';
    ctx.fillText('CE  UL', 64, 302);

    ctx.fillStyle = '#FFD147';
    ctx.fillRect(56, h - 108, 120, 12);
    ctx.fillStyle = '#9aa8ba';
    ctx.font = '500 22px JB, monospace';
    ctx.fillText('RECHARGEABLE PACK', 56, h - 62);
  }, { repeat: [1, 1], isColor: true });
}

export function createPcbTexture() {
  const rng = mulberry32(0x9f32ab);
  return makeCanvasTex(600, 480, (ctx, w, h) => {
    ctx.fillStyle = '#144236'; // rich emerald solder mask (reads great, not black!)
    ctx.fillRect(0, 0, w, h);

    // Copper ground plane grid
    ctx.strokeStyle = 'rgba(62, 165, 130, 0.28)';
    ctx.lineWidth = 1.5;
    for (let x = 0; x < w; x += 24) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += 24) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    // Gold PCB traces
    ctx.strokeStyle = 'rgba(232, 190, 96, 0.78)';
    ctx.lineWidth = 2.6;
    for (let i = 0; i < 28; i++) {
      const y = 20 + i * 16;
      const mid = 120 + Math.floor(rng() * 260);
      ctx.beginPath();
      ctx.moveTo(12, y);
      ctx.lineTo(mid, y);
      ctx.lineTo(mid + 16, y + 12);
      ctx.lineTo(w - 14, y + 12);
      ctx.stroke();
    }
    // SMD pads & vias
    for (let i = 0; i < 65; i++) {
      const px = 24 + rng() * (w - 48);
      const py = 24 + rng() * (h - 48);
      ctx.fillStyle = rng() > 0.4 ? '#e8c468' : '#d8dee6';
      ctx.fillRect(px, py, 7 + rng() * 6, 5 + rng() * 5);
    }
  }, { repeat: [1, 1], isColor: true });
}

export function createWoodHandleTexture() {
  const rng = mulberry32(0x7c4512);
  return makeCanvasTex(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#8b5e3c';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 80; i++) {
      const x = rng() * w;
      ctx.strokeStyle = `rgba(60, 34, 18, ${0.12 + rng() * 0.18})`;
      ctx.lineWidth = 1.5 + rng() * 5;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + (rng() - 0.5) * 18, h * 0.33, x + (rng() - 0.5) * 18, h * 0.66, x + (rng() - 0.5) * 10, h);
      ctx.stroke();
    }
  }, { repeat: [1, 1], isColor: true });
}

export function createStudioMatTexture() {
  return makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#2d3748';
    ctx.fillRect(0, 0, w, h);
    // Clean drafting measurement grid
    ctx.strokeStyle = 'rgba(180, 204, 232, 0.15)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= w; i += 32) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 209, 71, 0.28)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i <= w; i += 128) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
    }
  }, { repeat: [3, 3], isColor: true });
}

export function createBrushedMetalTexture(baseHex = '#b8c1cc') {
  const rng = mulberry32(0x4121);
  return makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) {
      const a = 0.03 + rng() * 0.07;
      ctx.fillStyle = rng() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(20,28,38,${a})`;
      ctx.fillRect(0, y, w, 1.5);
    }
  }, { repeat: [2, 2], isColor: true });
}

export function createDenimTexture() {
  const rng = mulberry32(0xde91);
  return makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#334663';
    ctx.fillRect(0, 0, w, h);
    // Authentic diagonal denim twill weave
    for (let i = -h; i < w + h; i += 4) {
      const a = 0.04 + rng() * 0.07;
      ctx.strokeStyle = rng() > 0.45 ? `rgba(170,196,232,${a})` : `rgba(18,26,40,${a * 1.4})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i - h * 0.65, h);
      ctx.stroke();
    }
    // Subtle vertical slub fabric variation
    for (let x = 0; x < w; x += 3) {
      ctx.fillStyle = rng() > 0.5 ? `rgba(255,255,255,${rng() * 0.045})` : `rgba(10,16,28,${rng() * 0.06})`;
      ctx.fillRect(x, 0, 2, h);
    }
    // Subtle vertical outer-seam double amber topstitching
    const sx = Math.round(w * 0.25);
    ctx.strokeStyle = 'rgba(218, 174, 96, 0.58)';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    ctx.beginPath(); ctx.moveTo(sx - 5, 0); ctx.lineTo(sx - 5, h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx + 5, 0); ctx.lineTo(sx + 5, h); ctx.stroke();
    ctx.setLineDash([]);
    // Slight crease darkening along seam
    const grad = ctx.createLinearGradient(sx - 18, 0, sx + 18, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.5, 'rgba(10,15,24,0.28)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(sx - 18, 0, 36, h);
  }, { repeat: [1, 2], isColor: true });
}
