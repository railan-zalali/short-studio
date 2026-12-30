// High-resolution procedural PBR & dynamic HUD CanvasTextures for Hari 5 (zero external images).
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

export function createStudioDeskTexture() {
  return makeCanvasTex(1024, 1024, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#324258');
    g.addColorStop(0.5, '#2b3a4f');
    g.addColorStop(1, '#243245');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Subtle micro-grain so desk looks tactile & matte-satin
    const rng = mulberry32(0x5a77e1);
    for (let i = 0; i < 4200; i++) {
      const a = 0.015 + rng() * 0.03;
      ctx.fillStyle = rng() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(8,14,24,${a})`;
      ctx.fillRect(rng() * w, rng() * h, 2, 2);
    }

    // Precision drafting grid
    ctx.strokeStyle = 'rgba(130, 186, 232, 0.14)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i <= w; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(56, 232, 255, 0.24)';
    ctx.lineWidth = 2.6;
    for (let i = 0; i <= w; i += 256) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
    }
  }, { repeat: [3, 3], isColor: true });
}

export function createBrushedMetalTexture(baseHex = '#9ba9ba') {
  const rng = mulberry32(0x41219);
  return makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) {
      const a = 0.04 + rng() * 0.08;
      ctx.fillStyle = rng() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(14,22,34,${a})`;
      ctx.fillRect(0, y, w, 1.5);
    }
  }, { repeat: [2, 2], isColor: true });
}

export function createBatteryPouchTexture() {
  return makeCanvasTex(640, 960, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#cfd8e4');
    g.addColorStop(0.28, '#95a3b5');
    g.addColorStop(0.55, '#b8c4d2');
    g.addColorStop(1, '#6f7e91');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Metallic diagonal sheen
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.18);
    ctx.lineTo(w, h * 0.05);
    ctx.lineTo(w, h * 0.16);
    ctx.lineTo(0, h * 0.30);
    ctx.closePath();
    ctx.fill();

    // Embossed inner frame
    ctx.strokeStyle = 'rgba(24, 34, 48, 0.36)';
    ctx.lineWidth = 6;
    ctx.strokeRect(28, 28, w - 56, h - 56);

    ctx.fillStyle = '#182434';
    ctx.font = '800 66px InterTight, sans-serif';
    ctx.fillText('Li-ion', 60, 148);
    ctx.fillStyle = '#243449';
    ctx.font = '600 36px JB, monospace';
    ctx.fillText('4.500 mAh', 60, 210);
    ctx.fillText('17,4 Wh · 3,87 V', 60, 258);
    ctx.fillStyle = '#1a3654';
    ctx.font = '700 28px JB, monospace';
    ctx.fillText('MAX CHARGE: 4,35 V', 60, 316);

    // Graphic cells zone indicator
    ctx.fillStyle = 'rgba(20, 32, 48, 0.10)';
    ctx.fillRect(60, 370, w - 120, 340);
    ctx.strokeStyle = '#0e7490';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 8]);
    ctx.strokeRect(60, 370, w - 120, 340);
    ctx.setLineDash([]);

    ctx.fillStyle = '#0e5a74';
    ctx.font = '700 26px JB, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('CC -> CV · BMS PROTECTED', w / 2, 535);
    ctx.fillStyle = '#2c3e54';
    ctx.font = '500 22px JB, monospace';
    ctx.fillText('ANODA  |  12 µm SEP  |  KATODA', w / 2, 580);
    ctx.textAlign = 'left';

    // Warning stripe & badges
    ctx.fillStyle = '#FFD147';
    ctx.fillRect(60, h - 134, 150, 14);
    ctx.fillStyle = '#1e2c3e';
    ctx.font = '700 26px JB, monospace';
    ctx.fillText('CE  ·  UN38.3  ·  Li-Polymer', 60, h - 76);
  }, { repeat: [1, 1], isColor: true });
}

export function createPcbBmsTexture() {
  const rng = mulberry32(0x9f32ab);
  return makeCanvasTex(640, 320, (ctx, w, h) => {
    ctx.fillStyle = '#134c3f';
    ctx.fillRect(0, 0, w, h);

    // Fine copper traces
    ctx.strokeStyle = 'rgba(72, 198, 154, 0.30)';
    ctx.lineWidth = 2;
    for (let x = 0; x < w; x += 24) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(242, 198, 92, 0.85)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 16; i++) {
      const y = 20 + i * 18;
      const m = 110 + Math.floor(rng() * 320);
      ctx.beginPath();
      ctx.moveTo(12, y);
      ctx.lineTo(m, y);
      ctx.lineTo(m + 20, y + 10);
      ctx.lineTo(w - 12, y + 10);
      ctx.stroke();
    }

    // Center BMS IC chip
    ctx.fillStyle = '#1a2029';
    ctx.fillRect(w / 2 - 96, h / 2 - 58, 192, 116);
    ctx.strokeStyle = '#9aa8ba';
    ctx.lineWidth = 3;
    ctx.strokeRect(w / 2 - 96, h / 2 - 58, 192, 116);
    ctx.fillStyle = '#FFD147';
    ctx.font = '700 32px JB, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('BMS IC', w / 2, h / 2 + 2);
    ctx.fillStyle = '#38E8FF';
    ctx.font = '600 18px JB, monospace';
    ctx.fillText('4.35V LIMIT', w / 2, h / 2 + 30);
    ctx.textAlign = 'left';

    // Gold SMD pads
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = rng() > 0.35 ? '#e8c468' : '#d5e0ec';
      ctx.fillRect(20 + rng() * (w - 40), 16 + rng() * (h - 32), 8, 6);
    }
  }, { repeat: [1, 1], isColor: true });
}

export function createGraphiteHexTexture() {
  return makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#252e3c';
    ctx.fillRect(0, 0, w, h);
    const r = 28;
    const dx = r * 1.5;
    const dy = r * Math.sqrt(3);
    ctx.strokeStyle = 'rgba(130, 176, 212, 0.55)';
    ctx.lineWidth = 3;
    for (let col = -1; col < w / dx + 2; col++) {
      for (let row = -1; row < h / dy + 2; row++) {
        const cx = col * dx;
        const cy = row * dy + (col % 2 ? dy / 2 : 0);
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ang = (Math.PI / 3) * k;
          const vx = cx + Math.cos(ang) * (r - 2);
          const vy = cy + Math.sin(ang) * (r - 2);
          if (k === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = 'rgba(56, 232, 255, 0.14)';
        ctx.beginPath();
        ctx.arc(cx, cy, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, { repeat: [2, 2], isColor: true });
}

export function createSeparatorTexture() {
  const rng = mulberry32(0x8831aa);
  return makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#8fe8ff';
    ctx.fillRect(0, 0, w, h);
    // Microporous polymer channels
    for (let i = 0; i < 650; i++) {
      const px = rng() * w;
      const py = rng() * h;
      const rad = 2 + rng() * 6;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.45)' : 'rgba(24,108,148,0.28)';
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.38)';
    ctx.lineWidth = 2;
    for (let y = 0; y < h; y += 32) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
  }, { repeat: [1, 2], isColor: true });
}

export function createCathodeTexture() {
  const rng = mulberry32(0x31ab77);
  return makeCanvasTex(512, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#2a4d84');
    g.addColorStop(1, '#1c3560');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Faceted oxide crystals
    for (let i = 0; i < 180; i++) {
      const cx = rng() * w;
      const cy = rng() * h;
      const s = 14 + rng() * 28;
      ctx.fillStyle = rng() > 0.4 ? `rgba(110,168,245,${0.12 + rng() * 0.16})` : `rgba(255,210,110,${0.08 + rng() * 0.10})`;
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.6);
      ctx.lineTo(cx + s * 0.5, cy);
      ctx.lineTo(cx, cy + s * 0.6);
      ctx.lineTo(cx - s * 0.5, cy);
      ctx.closePath();
      ctx.fill();
    }
  }, { repeat: [1, 1], isColor: true });
}

export function createLiveBatteryScreen() {
  const w = 720;
  const h = 1520;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  let lastKey = '';

  function draw({ pct = 40, mode = 'turbo', watts = 65, timeSec = 0, label = 'FAST CHARGING', subLabel = 'MODE CC · ARUS PENUH' }) {
    const pRound = Math.round(pct * 10) / 10;
    const tStep = Math.round(timeSec * 20);
    const key = `${pRound}|${mode}|${watts}|${tStep}|${label}`;
    if (key === lastKey) return;
    lastKey = key;

    const isWarn = mode === 'wall' || mode === 'slow';
    const isGold = mode === 'full';
    const accent = isWarn ? '#FF4B4B' : isGold ? '#FFD147' : '#38E8FF';
    const accent2 = isWarn ? '#FF9A52' : isGold ? '#FFA834' : '#34F5A4';

    // Vivid sapphire screen backdrop (no crushed black!)
    const bg = ctx.createLinearGradient(0, 0, w * 0.4, h);
    bg.addColorStop(0, isWarn ? '#2a1622' : isGold ? '#252216' : '#0d2238');
    bg.addColorStop(0.55, isWarn ? '#1e1c34' : '#142a46');
    bg.addColorStop(1, '#101d2e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Glowing radial aura behind battery cylinder
    const aura = ctx.createRadialGradient(w / 2, h * 0.48, 30, w / 2, h * 0.48, 420);
    aura.addColorStop(0, isWarn ? 'rgba(255,75,75,0.34)' : isGold ? 'rgba(255,209,71,0.30)' : 'rgba(56,232,255,0.34)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    // Dynamic notch pill
    ctx.fillStyle = '#070b11';
    ctx.beginPath();
    ctx.roundRect(w / 2 - 110, 42, 220, 62, 31);
    ctx.fill();
    ctx.fillStyle = '#243248';
    ctx.beginPath();
    ctx.arc(w / 2 + 56, 73, 14, 0, Math.PI * 2);
    ctx.fill();

    // Status pill label
    ctx.fillStyle = isWarn ? 'rgba(255,75,75,0.22)' : isGold ? 'rgba(255,209,71,0.20)' : 'rgba(56,232,255,0.18)';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(110, 178, w - 220, 74, 37);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = '700 32px JB, monospace';
    ctx.fillText(label, w / 2, 226);

    // Giant percentage display
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 202px InterTight, sans-serif';
    ctx.fillText(`${Math.floor(pct)}%`, w / 2, 464);

    // Battery body cylinder
    const bx = 178;
    const by = 528;
    const bw = 364;
    const bh = 660;

    // Top nub
    ctx.fillStyle = '#9bb0c8';
    ctx.beginPath();
    ctx.roundRect(w / 2 - 70, by - 36, 140, 32, 12);
    ctx.fill();

    // Outer glass shell
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.strokeStyle = 'rgba(218, 236, 255, 0.72)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 46);
    ctx.fill();
    ctx.stroke();

    // Liquid charge fill inside
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(bx + 18, by + 18, bw - 36, bh - 36, 32);
    ctx.clip();

    const fillFrac = Math.max(0.04, Math.min(1, pct / 100));
    const fillH = (bh - 36) * fillFrac;
    const fy = by + bh - 18 - fillH;

    const fg = ctx.createLinearGradient(bx, fy, bx, by + bh);
    fg.addColorStop(0, accent);
    fg.addColorStop(1, accent2);
    ctx.fillStyle = fg;
    ctx.fillRect(bx + 18, fy + 10, bw - 36, fillH);

    // Liquid wave crest
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(bx + 18, fy + 24);
    for (let x = 0; x <= bw - 36; x += 24) {
      const wave = Math.sin(x * 0.032 + timeSec * (isWarn ? 3 : 9)) * (isWarn ? 5 : 10);
      ctx.lineTo(bx + 18 + x, fy + wave);
    }
    ctx.lineTo(bx + bw - 18, fy + 38);
    ctx.closePath();
    ctx.fill();

    // Turbo rising bubbles
    if (!isWarn && mode !== 'full') {
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      for (let i = 0; i < 12; i++) {
        const bxP = bx + 44 + ((i * 73) % (bw - 88));
        const byP = by + bh - 26 - (((timeSec * 290 + i * 97) % Math.max(40, fillH)));
        ctx.beginPath();
        ctx.arc(bxP, byP, 5 + (i % 4) * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 80% threshold laser wall line!
    const y80 = by + 18 + (bh - 36) * 0.20;
    ctx.strokeStyle = isWarn ? '#FF4B4B' : '#FFD147';
    ctx.lineWidth = isWarn ? 10 : 6;
    ctx.setLineDash([18, 12]);
    ctx.beginPath();
    ctx.moveTo(bx + 12, y80);
    ctx.lineTo(bx + bw - 12, y80);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.restore();

    // "80%" marker badge neatly centered inside battery shell (never clipped by bezel!)
    ctx.fillStyle = isWarn ? '#CC1E1E' : '#FFD147';
    ctx.beginPath();
    ctx.roundRect(bx + bw - 146, by + 18 + (bh - 36) * 0.20 - 22, 128, 44, 22);
    ctx.fill();
    ctx.strokeStyle = isWarn ? '#FFE5E5' : '#181406';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = isWarn ? '#FFFFFF' : '#181406';
    ctx.font = '800 24px JB, monospace';
    ctx.fillText('BATAS 80', bx + bw - 82, by + 18 + (bh - 36) * 0.20 + 8);

    // Center lightning bolt inside battery
    ctx.save();
    ctx.translate(w / 2, by + bh * 0.56);
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.shadowColor = 'rgba(0,0,0,0.4)';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(14, -78);
    ctx.lineTo(-42, 8);
    ctx.lineTo(-4, 8);
    ctx.lineTo(-18, 82);
    ctx.lineTo(44, -12);
    ctx.lineTo(4, -12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Watt meter card at bottom
    ctx.fillStyle = 'rgba(12, 22, 36, 0.78)';
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(96, 1244, w - 192, 166, 30);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.font = '800 66px InterTight, sans-serif';
    ctx.fillText(`${watts} WATT`, w / 2, 1326);
    ctx.fillStyle = '#C8D8EC';
    ctx.font = '600 28px JB, monospace';
    ctx.fillText(subLabel, w / 2, 1378);

    // Home bar
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.roundRect(w / 2 - 120, h - 52, 240, 10, 5);
    ctx.fill();

    tex.needsUpdate = true;
  }

  draw({});
  return { tex, update: draw };
}

export function createCtaPhoneTexture(variant) {
  const is80 = variant === '80';
  const accent = is80 ? '#38E8FF' : '#FFD147';
  const accent2 = is80 ? '#2BD999' : '#FF8A2B';
  return makeCanvasTex(540, 1140, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, is80 ? '#0c2438' : '#2c2210');
    bg.addColorStop(1, '#101c2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#070b11';
    ctx.beginPath();
    ctx.roundRect(w / 2 - 80, 34, 160, 44, 22);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = '700 28px JB, monospace';
    ctx.fillText(is80 ? 'LIMIT AKTIF' : 'CAS PENUH', w / 2, 180);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 132px InterTight, sans-serif';
    ctx.fillText(is80 ? '80%' : '100%', w / 2, 336);

    const bx = 132, by = 388, bw = 276, bh = 490;
    ctx.fillStyle = '#9bb0c8';
    ctx.beginPath();
    ctx.roundRect(w / 2 - 52, by - 26, 104, 24, 10);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 36);
    ctx.fill();
    ctx.stroke();

    const frac = is80 ? 0.80 : 1.0;
    const fh = (bh - 30) * frac;
    const fg = ctx.createLinearGradient(0, by + bh - fh, 0, by + bh);
    fg.addColorStop(0, accent);
    fg.addColorStop(1, accent2);
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.roundRect(bx + 15, by + bh - 15 - fh, bw - 30, fh, 24);
    ctx.fill();

    ctx.fillStyle = is80 ? '#38E8FF' : '#FFD147';
    ctx.font = '700 32px Montserrat, sans-serif';
    ctx.fillText(is80 ? 'UMUR AWET' : 'DAYA MAKS', w / 2, 956);
    ctx.fillStyle = '#C8D8EC';
    ctx.font = '500 24px Inter, sans-serif';
    ctx.fillText(is80 ? 'Otomatis putus arus' : 'Isi penuh tiap hari', w / 2, 1004);
  }, { repeat: [1, 1], isColor: true });
}
