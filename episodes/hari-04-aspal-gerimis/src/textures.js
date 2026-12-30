// High-resolution procedural PBR CanvasTextures for Hari 04 (zero external assets).
// Asphalt macro aggregate, lane markings, motorcycle V-groove tire tread, brushed brake rotor, concrete shelter.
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

export function makeCanvasTex(w, h, draw, { repeat = [1, 1], isColor = true, clampEdge = false } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (isColor) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = clampEdge ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.wrapT = clampEdge ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8;
  return t;
}

export function createAsphaltTextures() {
  const rng = mulberry32(0x4a5b6c);
  const color = makeCanvasTex(1024, 1024, (ctx, w, h) => {
    // Rich dusk-slate bitumen (bright enough so ZERO crushed black!)
    ctx.fillStyle = '#333b46';
    ctx.fillRect(0, 0, w, h);

    // Subtle tire wear polish streaks along Z (vertical in UV)
    for (let s = 0; s < 18; s++) {
      const sx = (s / 18) * w + (rng() - 0.5) * 32;
      const sw = 18 + rng() * 54;
      const gr = ctx.createLinearGradient(sx, 0, sx + sw, 0);
      gr.addColorStop(0, 'rgba(30,36,44,0)');
      gr.addColorStop(0.5, rng() > 0.45 ? 'rgba(66,76,90,0.22)' : 'rgba(26,31,38,0.24)');
      gr.addColorStop(1, 'rgba(30,36,44,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(sx, 0, sw, h);
    }

    // Fine mineral grit & crushed basalt/granite aggregate chips
    for (let i = 0; i < 11000; i++) {
      const x = rng() * w;
      const y = rng() * h;
      const sz = 1.4 + Math.pow(rng(), 2.2) * 7.5;
      const lum = Math.floor(42 + rng() * 72);
      const warm = rng() > 0.65 ? 8 : 0;
      const blue = rng() > 0.5 ? 6 : 0;
      ctx.fillStyle = `rgba(${lum + warm},${lum + 2},${lum + blue},${0.35 + rng() * 0.45})`;
      ctx.beginPath();
      ctx.ellipse(x, y, sz * (0.6 + rng() * 0.6), sz * (0.5 + rng() * 0.5), rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    // Brighter quartz micro-flecks catching streetlights
    for (let i = 0; i < 1800; i++) {
      const x = rng() * w;
      const y = rng() * h;
      const r = 0.8 + rng() * 2.2;
      ctx.fillStyle = `rgba(175,186,200,${0.18 + rng() * 0.28})`;
      ctx.fillRect(x, y, r, r);
    }

    // Subtle hairline weathering cracks
    ctx.strokeStyle = 'rgba(20,24,30,0.38)';
    for (let k = 0; k < 5; k++) {
      ctx.lineWidth = 1.2 + rng() * 1.4;
      let cx = rng() * w;
      let cy = rng() * h;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let p = 0; p < 8; p++) {
        cx += (rng() - 0.5) * 48;
        cy += 24 + rng() * 52;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  }, { repeat: [4, 14], isColor: true });

  const roughRng = mulberry32(0x4a5b6d);
  const rough = makeCanvasTex(512, 512, (ctx, w, h) => {
    // Base slightly damp matte-gloss asphalt (darker = glossier, lighter = rougher)
    ctx.fillStyle = '#929292';
    ctx.fillRect(0, 0, w, h);

    // Glossy shallow puddle patches & sheen ribbons
    for (let i = 0; i < 24; i++) {
      const px = roughRng() * w;
      const py = roughRng() * h;
      const rx = 28 + roughRng() * 90;
      const ry = 40 + roughRng() * 140;
      const gr = ctx.createRadialGradient(px, py, 4, px, py, Math.max(rx, ry));
      gr.addColorStop(0, 'rgba(34,34,34,0.82)');
      gr.addColorStop(0.65, 'rgba(65,65,65,0.45)');
      gr.addColorStop(1, 'rgba(146,146,146,0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Micro aggregate roughness grain
    for (let i = 0; i < 5500; i++) {
      const v = Math.floor(70 + roughRng() * 130);
      ctx.fillStyle = `rgba(${v},${v},${v},0.45)`;
      ctx.fillRect(roughRng() * w, roughRng() * h, 2 + roughRng() * 3, 2 + roughRng() * 3);
    }
  }, { repeat: [4, 14], isColor: false });

  const bumpRng = mulberry32(0x4a5b6e);
  const bump = makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#404040';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 6500; i++) {
      const lum = Math.floor(90 + bumpRng() * 165);
      ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
      const s = 1.4 + Math.pow(bumpRng(), 1.8) * 5.0;
      ctx.beginPath();
      ctx.arc(bumpRng() * w, bumpRng() * h, s * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  }, { repeat: [4, 14], isColor: false });

  return { color, rough, bump };
}

export function createTireTreadTextures() {
  const rng = mulberry32(0x7c8d9e);
  const w = 512;
  const h = 1024;

  const drawSipes = (ctx, grooveColor, bgColor, edgeHighlight = null) => {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, w, h);

    // Subtle rubber micro-molding grain
    if (bgColor !== '#e8e8e8') {
      for (let i = 0; i < 4000; i++) {
        const g = Math.floor(rng() * 16);
        ctx.fillStyle = edgeHighlight ? `rgba(${42 + g},${46 + g},${54 + g},0.22)` : `rgba(${100 + g},${100 + g},${100 + g},0.16)`;
        ctx.fillRect(rng() * w, rng() * h, 2, 2);
      }
    }

    // Dual circumferential center channels
    ctx.fillStyle = grooveColor;
    ctx.fillRect(w * 0.455, 0, w * 0.024, h);
    ctx.fillRect(w * 0.521, 0, w * 0.024, h);

    // Sport-commuter swept chevron V-grooves (tile cleanly along Y!)
    const rows = 10;
    const step = h / rows;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let r = -1; r <= rows + 1; r++) {
      const y0 = r * step;
      // Left swept main water-evacuation channel
      const drawArm = (side) => {
        const cx = w * 0.5;
        const x1 = cx + side * w * 0.055;
        const y1 = y0 + step * 0.10;
        const x2 = cx + side * w * 0.24;
        const y2 = y0 + step * 0.42;
        const x3 = cx + side * w * 0.43;
        const y3 = y0 + step * 0.72;

        if (edgeHighlight) {
          ctx.strokeStyle = edgeHighlight;
          ctx.lineWidth = 22;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.quadraticCurveTo(x2, y2, x3, y3);
          ctx.stroke();
        }
        ctx.strokeStyle = grooveColor;
        ctx.lineWidth = 15;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo(x2, y2, x3, y3);
        ctx.stroke();

        // Secondary shoulder drainage sipe
        const sx1 = cx + side * w * 0.14;
        const sy1 = y0 + step * 0.54;
        const sx2 = cx + side * w * 0.36;
        const sy2 = y0 + step * 0.90;
        ctx.strokeStyle = grooveColor;
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(sx1, sy1);
        ctx.lineTo(sx2, sy2);
        ctx.stroke();
      };
      drawArm(-1);
      drawArm(1);
    }
  };

  // Rich charcoal-rubber color (NOT crushed pitch-black so tread reads clearly!)
  const color = makeCanvasTex(w, h, (ctx) => {
    drawSipes(ctx, '#181c22', '#353b44', 'rgba(84,94,108,0.40)');
  }, { repeat: [1, 1], isColor: true });

  const bump = makeCanvasTex(w, h, (ctx) => {
    drawSipes(ctx, '#000000', '#e8e8e8', null);
  }, { repeat: [1, 1], isColor: false });

  const rough = makeCanvasTex(w, h, (ctx) => {
    drawSipes(ctx, '#d4d4d4', '#8e8e8e', null);
  }, { repeat: [1, 1], isColor: false });

  return { color, bump, rough };
}

export function createBrakeRotorTexture() {
  return makeCanvasTex(512, 512, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    ctx.clearRect(0, 0, w, h);

    // Outer stainless rotor track
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.48, 0, Math.PI * 2);
    ctx.arc(cx, cy, w * 0.30, 0, Math.PI * 2, true);
    ctx.fillStyle = '#aeb7c4';
    ctx.fill();

    // Brushed radial lathe rings
    for (let r = w * 0.31; r < w * 0.47; r += 3.5) {
      ctx.strokeStyle = r % 7 < 3.5 ? 'rgba(255,255,255,0.20)' : 'rgba(65,75,90,0.20)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Inner dark-anodized carrier spider
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.31, 0, Math.PI * 2);
    ctx.arc(cx, cy, w * 0.14, 0, Math.PI * 2, true);
    ctx.fillStyle = '#363d48';
    ctx.fill();

    // Drilled cooling holes (punch transparent!)
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      for (const rr of [0.355, 0.405, 0.448]) {
        const ox = a + (rr - 0.355) * 1.4;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(ox) * w * rr, cy + Math.sin(ox) * w * rr, 6.5, 0, Math.PI * 2);
        ctx.fill();
      }
      if (i % 3 === 0) {
        const b = a + 0.25;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(b) * w * 0.225, cy + Math.sin(b) * w * 0.225, 19, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalCompositeOperation = 'source-over';

    // Brass bobbin rivets
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.fillStyle = '#d4a64a';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * w * 0.305, cy + Math.sin(a) * w * 0.305, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  }, { repeat: [1, 1], isColor: true, clampEdge: true });
}

export function createStoneTexture() {
  const rng = mulberry32(0x99f01a);
  return makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#626a75';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 3600; i++) {
      const l = Math.floor(55 + rng() * 115);
      ctx.fillStyle = `rgba(${l},${l + 2},${l + 6},0.55)`;
      const r = 1.5 + rng() * 5.0;
      ctx.fillRect(rng() * w, rng() * h, r, r);
    }
    // Mineral sparkle grains
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = 'rgba(220,226,236,0.38)';
      ctx.fillRect(rng() * w, rng() * h, 2, 2);
    }
  }, { repeat: [1, 1], isColor: true });
}

export function createRubberBlockTexture() {
  const rng = mulberry32(0x31ab77);
  return makeCanvasTex(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#383f4a';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2400; i++) {
      const l = Math.floor(42 + rng() * 38);
      ctx.fillStyle = `rgba(${l},${l + 2},${l + 6},0.35)`;
      ctx.fillRect(rng() * w, rng() * h, 2 + rng() * 3, 2 + rng() * 3);
    }
    // Horizontal molded tire sipe grooves for close-up readability
    ctx.fillStyle = '#1b1f26';
    for (let x = 90; x < w; x += 155) {
      ctx.fillRect(x, 0, 18, h);
      ctx.fillStyle = 'rgba(120,132,148,0.35)';
      ctx.fillRect(x - 4, 0, 4, h);
      ctx.fillStyle = '#1b1f26';
    }
  }, { repeat: [1, 1], isColor: true });
}

export function createCrossSectionSideTexture() {
  // Rich packed bitumen matrix background behind the 3D stone pebbles
  const rng = mulberry32(0x1122aa);
  return makeCanvasTex(1024, 512, (ctx, w, h) => {
    const gr = ctx.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#3a424d');
    gr.addColorStop(0.22, '#2d333c');
    gr.addColorStop(0.55, '#4c463d'); // compacted base course gravel tint
    gr.addColorStop(1, '#3b3730');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, w, h);

    // Embedded cross-section stones (lower sub-base layers)
    for (let i = 0; i < 260; i++) {
      const x = rng() * w;
      const y = 30 + Math.pow(rng(), 0.72) * (h - 40);
      const rx = 6 + rng() * 26;
      const ry = 5 + rng() * 18;
      const isDeep = y > h * 0.56;
      const lum = isDeep ? Math.floor(88 + rng() * 64) : Math.floor(60 + rng() * 78);
      ctx.fillStyle = `rgb(${lum + (isDeep ? 14 : 2)},${lum + (isDeep ? 6 : 3)},${lum})`;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,24,28,0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }, { repeat: [1, 1], isColor: true, clampEdge: true });
}

export function createDuskSkyTexture() {
  return makeCanvasTex(512, 1024, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    // Rich stormy dusk slate-blue gradient (NEVER flat black!)
    g.addColorStop(0.0, '#1e2c40');
    g.addColorStop(0.32, '#2b3f58');
    g.addColorStop(0.58, '#40566e');
    g.addColorStop(0.78, '#5a6a7d');
    g.addColorStop(1.0, '#2a3646');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Soft overcast cloud bands catching city glow
    const rng = mulberry32(0x707099);
    for (let i = 0; i < 28; i++) {
      const cx = rng() * w;
      const cy = h * (0.08 + rng() * 0.54);
      const rx = 80 + rng() * 160;
      const ry = 18 + rng() * 44;
      const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
      const warm = cy > h * 0.45;
      cg.addColorStop(0, warm ? 'rgba(130,148,172,0.16)' : 'rgba(72,96,128,0.18)');
      cg.addColorStop(1, 'rgba(40,56,78,0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }, { repeat: [1, 1], isColor: true, clampEdge: true });
}
