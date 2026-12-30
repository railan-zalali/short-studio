// Hari 06 — Bali–Lombok 35 KM, Garis Wallace
// Style-Port Single-Engine: /vox paper-collage + /map-route scale view + Real world.json Sunda Shelf + 3D Bathymetry Trench Slice!
import * as THREE from 'three';
import {
  W, H, V3, PAPER, INK, YELLOW, RED, CYAN,
  clamp, lerp, smooth, easeOutBack, hash, rng, onTwos, jitter, poses, POP, keys,
  canvas, lamp, moveLamp, createVoxStudio, paperMat, sheet, flat, rectCut,
  newsprint, gridPaper, desk, strip, headline, pin, thread, popup, paperMap,
} from './voxkit.js';
import { createTigerCut, createCockatooCut, createFlappingBird, createVolcanoCut, createPawMarker } from './fauna.js';
import { createTrenchDiorama, terrainMeters } from './trench.js';

const cfg = await (await fetch('./config/config.json')).json();
const wordsRef = await (await fetch('./config/words_ref.json')).json();
const worldData = await (await fetch('./data/world.json')).json();

// Ensure fonts are loaded BEFORE drawing any canvas textures!
await Promise.all([
  document.fonts.load('400 90px "Archivo Black"', 'BALI LOMBOK 35 KM'),
  document.fonts.load('500 90px "Newsreader"', 'Beda dunia'),
  document.fonts.load('800 58px "Montserrat"', 'GARIS WALLACE'),
  document.fonts.load('800 60px "InterTight"', '120'),
  document.fonts.load('500 22px "JB"', '0123456789 M'),
]);

if (new URLSearchParams(location.search).get('safe') === '1') {
  document.getElementById('safe-debug').classList.add('on');
}

// Create renderer + PCSS studio (ss=1.0 crisp AA + fast GPU render!)
const canvasEl = document.getElementById('scene-canvas');
const studio = createVoxStudio(canvasEl, 1.0);
const { scene, camera, texture, FIBRE, aim, develop } = studio;

// Shared studio lighting (warm desk lamp key + cool sky fill + gentle hemi = NO crushed blacks!)
const keyLight = lamp(scene, { dir: [-0.85, 1.25, 1.05], color: 0xfff2dc, intensity: 2.9, size: 0.16, span: 9.0, map: 2048 });
const fillLight = lamp(scene, { dir: [0.6, 1.1, 0.4], color: 0xdbeaf8, intensity: 1.05, size: 0.9, span: 9.0, map: 1024, bias: -0.001 });
scene.add(new THREE.HemisphereLight(0xfff8ec, 0x8f7b62, 0.85));

// ---------------------------------------------------------------- STAGE A: Zoomed Bali–Lombok /vox Desk Map (Shot 1 & Loop F0!)
const groupA = new THREE.Group();
scene.add(groupA);

groupA.add(desk(FIBRE, texture, { color: '#bca380', size: 58 }));

// Loose editorial papers around outer edges of the desk
function addDeskScrap(grp, m, x, y, z, yaw) {
  const g = flat(m);
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  grp.add(g);
}
addDeskScrap(groupA, sheet(FIBRE, rectCut(4.8, 4.0, 8), { tex: texture(gridPaper()), box: [-2.4, -2.0, 2.4, 2.0] }), 3.2, 0.015, 3.6, -0.14);
addDeskScrap(groupA, sheet(FIBRE, rectCut(4.4, 5.2, 3), { tex: texture(newsprint(600, 720, 4, 9)), box: [-2.2, -2.6, 2.2, 2.6] }), -3.8, 0.022, 3.4, 0.18);
addDeskScrap(groupA, sheet(FIBRE, rectCut(4.6, 3.6, 5), { tex: texture(newsprint(640, 500, 5, 4, '#e3dac8')), box: [-2.3, -1.8, 2.3, 1.8] }), -1.8, 0.012, -4.4, -0.10);
addDeskScrap(groupA, sheet(FIBRE, rectCut(3.6, 0.85, 16), { color: YELLOW, back: YELLOW }), 3.4, 0.032, -3.7, 0.24);

// High-resolution custom Bali–Lombok regional paper map
const mapABox = [-4.5, -3.4, 4.5, 3.4];
const ppuA = 190;
const drawBaliLombokMap = () => {
  const w = Math.round((mapABox[2] - mapABox[0]) * ppuA);
  const h = Math.round((mapABox[3] - mapABox[1]) * ppuA);
  // Projection helper (centered at -8.46 LS, 115.72 BT, 1 unit = 32 km)
  const toPx = (lat, lon) => {
    const x = (lon - 115.72) * 3.15;
    const z = -(lat + 8.46) * 3.20;
    return [(x - mapABox[0]) * ppuA, (z - mapABox[1]) * ppuA];
  };
  const poly = (g, pts) => {
    g.beginPath();
    pts.forEach(([la, lo], i) => {
      const [px, py] = toPx(la, lo);
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    });
    g.closePath();
  };

  // Detailed real-geography outlines (East Java tip, Bali + Bukit + Nusa Penida, Lombok + Gilis, West Sumbawa)
  const EAST_JAVA = [[-7.6, 114.0], [-7.6, 114.42], [-8.06, 114.44], [-8.28, 114.37], [-8.55, 114.43], [-8.76, 114.62], [-8.78, 114.0]];
  const BALI = [
    [-8.16, 114.44], [-8.10, 114.68], [-8.06, 115.05], [-8.09, 115.32], [-8.22, 115.56],
    [-8.34, 115.69], [-8.48, 115.60], [-8.53, 115.51], [-8.60, 115.34], [-8.72, 115.26],
    [-8.84, 115.19], [-8.83, 115.08], [-8.71, 115.13], [-8.62, 114.96], [-8.47, 114.70],
    [-8.35, 114.54], [-8.25, 114.43],
  ];
  const PENIDA = [[-8.68, 115.46], [-8.67, 115.60], [-8.78, 115.62], [-8.81, 115.50], [-8.73, 115.44]];
  const LOMBOK = [
    [-8.34, 116.06], [-8.24, 116.22], [-8.22, 116.46], [-8.31, 116.69], [-8.50, 116.68],
    [-8.74, 116.58], [-8.89, 116.52], [-8.94, 116.36], [-8.89, 116.16], [-8.85, 115.96],
    [-8.76, 115.83], [-8.68, 115.96], [-8.58, 116.08], [-8.45, 116.04],
  ];
  const SUMBAWA = [[-8.0, 116.78], [-8.0, 117.3], [-9.2, 117.3], [-9.05, 116.74], [-8.78, 116.74], [-8.44, 116.82]];

  return canvas(w, h, (g) => {
    // Rich muted teal-slate sea
    g.fillStyle = '#6c9cb0';
    g.fillRect(0, 0, w, h);

    // Dramatic deep Lombok Strait bathymetry trough shading (-120m / -200m / -300m)!
    const [tx, ty] = toPx(-8.55, 115.80);
    for (const [rx, ry, col] of [
      [155, 580, 'rgba(32,88,120,0.42)'],
      [105, 520, 'rgba(18,62,96,0.52)'],
      [62, 460, 'rgba(11,44,74,0.62)'],
    ]) {
      g.fillStyle = col;
      g.beginPath();
      g.ellipse(tx, ty, rx, ry, -0.14, 0, Math.PI * 2);
      g.fill();
    }
    // Bathymetry dashed contour ring label
    g.strokeStyle = 'rgba(180,236,255,0.40)';
    g.lineWidth = 2;
    g.setLineDash([8, 8]);
    g.beginPath();
    g.ellipse(tx, ty, 108, 525, -0.14, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);

    // Graticule lines
    g.strokeStyle = 'rgba(28,50,62,0.18)';
    g.lineWidth = 2;
    for (let la = -9.5; la <= -7.5; la += 0.5) {
      const [, py] = toPx(la, 115.72);
      g.beginPath();
      g.moveTo(0, py);
      g.lineTo(w, py);
      g.stroke();
    }
    for (let lo = 114; lo <= 117.5; lo += 0.5) {
      const [px] = toPx(-8.46, lo);
      g.beginPath();
      g.moveTo(px, 0);
      g.lineTo(px, h);
      g.stroke();
    }

    // Coastal shallow ripple rings around islands
    for (const shape of [EAST_JAVA, BALI, PENIDA, LOMBOK, SUMBAWA]) {
      poly(g, shape);
      g.strokeStyle = 'rgba(220,242,248,0.28)';
      g.lineWidth = 26;
      g.stroke();
      g.strokeStyle = 'rgba(34,76,94,0.26)';
      g.lineWidth = 14;
      g.stroke();
    }

    // Landmasses in warm Vox parchment
    for (const shape of [EAST_JAVA, BALI, PENIDA, LOMBOK, SUMBAWA]) {
      poly(g, shape);
      g.fillStyle = '#e5d6b6';
      g.fill();
      g.strokeStyle = '#332e27';
      g.lineWidth = 4;
      g.stroke();
    }

    // Volcanic relief stipple cones (Gunung Agung on Bali, Gunung Rinjani on Lombok!)
    for (const [la, lo, rPx, name] of [
      [-8.34, 115.51, 56, 'G. AGUNG'],
      [-8.41, 116.46, 78, 'G. RINJANI'],
    ]) {
      const [px, py] = toPx(la, lo);
      const gr = g.createRadialGradient(px - 10, py - 10, 6, px, py, rPx);
      gr.addColorStop(0, '#a89a82');
      gr.addColorStop(0.55, '#cbbba0');
      gr.addColorStop(1, 'rgba(229,214,182,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(px, py, rPx, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#38322a';
      g.beginPath();
      g.moveTo(px, py - 10);
      g.lineTo(px + 9, py + 7);
      g.lineTo(px - 9, py + 7);
      g.closePath();
      g.fill();
      g.font = '700 18px "JB", monospace';
      g.fillStyle = '#3a3228';
      g.textAlign = 'center';
      g.fillText(name, px, py + 28);
    }

    // Subtle printed island names
    g.font = '400 54px "Archivo Black", sans-serif';
    g.fillStyle = 'rgba(42,36,30,0.48)';
    g.textAlign = 'center';
    let p = toPx(-8.46, 115.05);
    g.fillText('BALI', p[0], p[1] + 22);
    p = toPx(-8.64, 116.29);
    g.fillText('LOMBOK', p[0], p[1] + 20);
    g.font = '700 22px "JB", monospace';
    g.fillStyle = 'rgba(220,248,255,0.88)';
    p = toPx(-8.96, 115.80);
    g.fillText('SELAT LOMBOK (-300 m)', p[0], p[1]);

    // Worn fold creases
    const r = rng(42);
    for (const cx of [-1.5, 1.5]) {
      const px = (cx - mapABox[0]) * ppuA;
      for (let i = 0; i < h; i += 8) {
        g.fillStyle = `rgba(252,246,232,${(0.16 + 0.45 * r() * r()).toFixed(2)})`;
        g.fillRect(px - 3, i, 6, 8);
      }
      g.fillStyle = 'rgba(54,44,34,0.22)';
      g.fillRect(px + 3, 0, 2, h);
    }
    const pz = (0.2 - mapABox[1]) * ppuA;
    for (let i = 0; i < w; i += 8) {
      g.fillStyle = `rgba(252,246,232,${(0.16 + 0.42 * r() * r()).toFixed(2)})`;
      g.fillRect(i, pz - 2, 8, 5);
    }

    // Crisp cream printed frame border
    g.strokeStyle = PAPER;
    g.lineWidth = 42;
    g.strokeRect(0, 0, w, h);
    g.strokeStyle = '#332e27';
    g.lineWidth = 4;
    g.strokeRect(21, 21, w - 42, h - 42);
  });
};

const mapAMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(mapABox[2] - mapABox[0], mapABox[3] - mapABox[1], 32, 24),
  paperMat(FIBRE, { map: texture(drawBaliLombokMap()), rough: 0.48, side: THREE.DoubleSide })
);
mapAMesh.rotation.x = -Math.PI / 2;
mapAMesh.position.y = 0.08;
mapAMesh.receiveShadow = mapAMesh.castShadow = true;
// subtle paper curl wave
{
  const P = mapAMesh.geometry.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i);
    const y = P.getY(i);
    P.setZ(i, 0.03 * Math.cos(x * 0.9) + 0.02 * Math.sin(y * 1.1));
  }
  mapAMesh.geometry.computeVertexNormals();
  const uv1 = mapAMesh.geometry.attributes.uv.clone();
  for (let i = 0; i < uv1.array.length; i++) uv1.array[i] *= 3.8;
  mapAMesh.geometry.setAttribute('uv1', uv1);
}
groupA.add(mapAMesh);

// Push pins & iconic red twisted Garis Wallace yarn slicing straight through Selat Lombok!
const pinAN = pin(RED);
pinAN.position.set(0.55, 0.11, -2.55);
const pinAS = pin(RED);
pinAS.position.set(-0.20, 0.11, 2.55);
groupA.add(pinAN, pinAS);

const wallaceYarnA = thread(texture, 0.044, RED, 120);
groupA.add(wallaceYarnA);

// Paper strips for Bali / Lombok / 35 KM badge / Garis Wallace tag
const tagBaliA = flat(strip(FIBRE, texture, 'FAUNA ASIA', { size: 0.16, bg: PAPER, fg: INK, seed: 2 }));
tagBaliA.position.set(-1.38, 0.12, 1.48);
tagBaliA.rotation.y = 0.05;
groupA.add(tagBaliA);

const tagLombokA = flat(strip(FIBRE, texture, 'AUSTRALASIA', { size: 0.155, bg: PAPER, fg: INK, seed: 4 }));
tagLombokA.position.set(1.52, 0.12, 1.50);
tagLombokA.rotation.y = -0.05;
groupA.add(tagLombokA);

const badge35 = strip(FIBRE, texture, 'CUMA 35 KM', { size: 0.21, bg: YELLOW, fg: INK, seed: 5, pad: 0.34 });
const badge35Wrap = new THREE.Group();
badge35Wrap.add(badge35);
groupA.add(badge35Wrap);

const badgeWallaceA = flat(strip(FIBRE, texture, 'GARIS WALLACE', { size: 0.16, bg: RED, fg: '#ffffff', seed: 9 }));
badgeWallaceA.position.set(0.16, 0.13, 2.02);
badgeWallaceA.rotation.y = -0.05;
groupA.add(badgeWallaceA);

// Bespoke halftone fauna cut-outs standing face-to-face across Selat Lombok!
const tigerMesh = createTigerCut(FIBRE, texture, 1.98);
const tigerPop = popup(tigerMesh, { x: -1.30, y: 0.11, z: 0.30, lean: 0.26, yaw: 0.08 });
groupA.add(tigerPop);

const cockatooMesh = createCockatooCut(FIBRE, texture, 1.62);
const cockatooPop = popup(cockatooMesh, { x: 1.42, y: 0.11, z: 0.24, lean: 0.26, yaw: -0.08 });
groupA.add(cockatooPop);

// Serif newsprint headline card standing behind them (highlighter swipe!)
const hlCard = headline(FIBRE, texture, ['Beda 35 km,', 'beda dunia'], { width: 3.65, highlight: 'beda dunia', seed: 3 });
hlCard.position.y = 1.06 + hlCard.userData.height / 2;
const hlPop = popup(hlCard, { x: 0.0, y: 0.11, z: -1.35, lean: 0.34 });
groupA.add(hlPop);

// Tiny paper burst scraps when 35 KM badge slaps!
const scrapBits = [];
{
  const rr = rng(88);
  for (let i = 0; i < 20; i++) {
    const s = 0.07 + rr() * 0.07;
    const m = sheet(FIBRE, rectCut(s, s * 0.7, i + 10, 0.008), {
      color: i % 3 === 0 ? YELLOW : i % 3 === 1 ? PAPER : RED,
      back: PAPER,
      thick: 0.01,
    });
    groupA.add(m);
    const a = rr() * 6.2832;
    const sp = 1.4 + rr() * 2.1;
    scrapBits.push({ m, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: 2.2 + rr() * 2.0, rx: (rr() - 0.5) * 14, rz: (rr() - 0.5) * 14 });
  }
}

// ---------------------------------------------------------------- STAGE B: Low Across-Strait /map-route View (Shot 2: 5.92–9.50s)
const groupB = new THREE.Group();
scene.add(groupB);

// Coastal atmospheric sky cyclorama backdrop (warm tropical daylight, NO void!)
const skyBCanvas = canvas(512, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0.0, '#6a97b2');
  gr.addColorStop(0.55, '#b6ced6');
  gr.addColorStop(1.0, '#e3dac4');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
});
const skyB = new THREE.Mesh(
  new THREE.PlaneGeometry(46, 26),
  new THREE.MeshBasicMaterial({ map: texture(skyBCanvas), side: THREE.DoubleSide })
);
skyB.position.set(0, 7.5, -14);
groupB.add(skyB);

// Shimmering teal Selat Lombok water plane
const straitGeo = new THREE.PlaneGeometry(36, 26, 48, 32);
straitGeo.rotateX(-Math.PI / 2);
const straitWater = new THREE.Mesh(
  straitGeo,
  new THREE.MeshStandardMaterial({ color: '#397b99', roughness: 0.28, metalness: 0.14, normalMap: FIBRE, normalScale: new THREE.Vector2(0.25, 0.25) })
);
straitWater.receiveShadow = true;
groupB.add(straitWater);

// Sculpted halftone paper volcanoes flanking the strait: Gunung Agung (left) vs Gunung Rinjani (right)!
const agungCut = createVolcanoCut(FIBRE, texture, { seed: 1, width: 6.4, summitColor: '#5c554c' });
agungCut.position.set(-4.35, -0.05, -2.5);
agungCut.rotation.y = 0.22;
groupB.add(agungCut);

const rinjaniCut = createVolcanoCut(FIBRE, texture, { seed: 2, width: 7.4, summitColor: '#4c5358' });
rinjaniCut.position.set(4.55, -0.05, -4.6);
rinjaniCut.rotation.y = -0.18;
groupB.add(rinjaniCut);

// Low landmass foreground ledges (Bali left, Lombok right)
const ledgeMat = paperMat(FIBRE, { color: '#dac9a5', rough: 0.65 });
const baliLedge = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.34, 8.0), ledgeMat);
baliLedge.position.set(-4.8, 0.08, -1.6);
baliLedge.receiveShadow = baliLedge.castShadow = true;
const lombokLedge = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.34, 8.0), ledgeMat);
lombokLedge.position.set(4.9, 0.08, -2.2);
lombokLedge.receiveShadow = lombokLedge.castShadow = true;
groupB.add(baliLedge, lombokLedge);

// Red glowing translucent Wallace Line shimmer wall bisecting the strait!
const wallBTex = texture(
  canvas(64, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0.0, 'rgba(255,60,50,0.0)');
    gr.addColorStop(0.22, 'rgba(255,60,50,0.38)');
    gr.addColorStop(0.85, 'rgba(255,60,50,0.26)');
    gr.addColorStop(1.0, 'rgba(255,60,50,0.0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,140,124,0.92)';
    g.fillRect(w / 2 - 3, 0, 6, h);
  })
);
const wallB = new THREE.Mesh(
  new THREE.PlaneGeometry(0.32, 6.2),
  new THREE.MeshBasicMaterial({ map: wallBTex, transparent: true, side: THREE.DoubleSide, depthWrite: false })
);
wallB.position.set(0.0, 2.7, -1.8);
groupB.add(wallB);

// Dashed /map-route arc sweeping from Bali shore (-2.1) to Lombok shore (+2.1)
const routeDashes = [];
for (let i = 0; i < 16; i++) {
  const seg = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.045, 0.07),
    new THREE.MeshBasicMaterial({ color: RED })
  );
  groupB.add(seg);
  routeDashes.push(seg);
}
const pinBBali = pin(YELLOW);
pinBBali.position.set(-2.1, 0.24, -1.1);
const pinBLombok = pin(RED);
pinBLombok.position.set(2.1, 0.24, -1.1);
groupB.add(pinBBali, pinBLombok);

// Two articulated flapping halftone paper birds that approach the Wallace barrier and TURN BACK!
const birdAsian = createFlappingBird(FIBRE, texture, { width: 0.92, facing: 1, spotYellow: false });
const birdCockatoo = createFlappingBird(FIBRE, texture, { width: 0.98, facing: -1, spotYellow: true });
groupB.add(birdAsian, birdCockatoo);

// ---------------------------------------------------------------- STAGE C: Wide Natural Earth Nusantara Map + Sunda Shelf Drain (Shot 3 & 6A)
const groupC = new THREE.Group();
scene.add(groupC);
groupC.add(desk(FIBRE, texture, { color: '#bca380', size: 68 }));

// Accurate approximate Paparan Sunda (Sunda Shelf <120m!) polygon in [lat, lon]
// Covers Malacca Strait, southern South China Sea (Malaya-Borneo), Karimata Strait, Java Sea, Bali Strait!
// Intentionally EXCLUDES Makassar Strait, Sulawesi Sea, Flores Sea, Indian Ocean, AND Lombok Strait!
const SUNDA_SHELF = [
  [8.2, 98.5], [10.8, 101.2], [9.5, 105.0], [7.8, 108.5], [6.2, 111.5], [5.8, 115.6],
  [2.5, 110.2], [0.8, 109.2], [-2.5, 110.4], [-3.8, 114.2], [-4.6, 116.2],
  [-6.8, 115.8], [-8.0, 115.68], [-8.85, 115.58], [-8.95, 114.4],
  [-8.0, 111.0], [-7.0, 106.5], [-6.2, 104.2], [-2.0, 100.8], [3.0, 98.0], [6.2, 97.6],
];

// Also Sahul Shelf edge in bottom-right corner (Australia-New Guinea) for extra scientific authenticity!
const SAHUL_HINT = [
  [-9.8, 129.0], [-8.5, 134.5], [-9.2, 139.0], [-14.0, 141.0], [-16.0, 130.0], [-13.5, 125.0],
];

let mapC = null;
const mapCBox = [-6.5, -4.6, 6.5, 3.8];
const scaleRC = 18.0;

mapC = await paperMap(FIBRE, texture, worldData, {
  lat: -3.4,
  lon: 112.2,
  box: mapCBox,
  scaleR: scaleRC,
  creaseX: [-2.6, 2.2],
  creaseZ: [-1.4, 1.4],
  land: '#e3d5b7',
  sea: '#1d5375', // Deep abyssal blue ocean so drained golden Sunda Shelf pops violently!
  ppu: 210,
  onDrawOverlay: (g, { at, x0, z0, ppu, stage }) => {
    if (stage === 'under_land') {
      // Paint dry-exposed Paparan Sunda (Sunda Shelf) directly under the landmasses!
      // When the translucent 3D sea overlay drains away, this golden land bridge appears!
      const drawPoly = (pts) => {
        g.beginPath();
        pts.forEach(([la, lo], i) => {
          const [x, z] = at(la, lo);
          if (i === 0) g.moveTo((x - x0) * ppu, (z - z0) * ppu);
          else g.lineTo((x - x0) * ppu, (z - z0) * ppu);
        });
        g.closePath();
      };
      drawPoly(SUNDA_SHELF);
      g.fillStyle = '#c8aa74';
      g.fill();
      g.strokeStyle = 'rgba(255,222,140,0.65)';
      g.lineWidth = 6;
      g.setLineDash([12, 10]);
      g.stroke();
      g.setLineDash([]);

      drawPoly(SAHUL_HINT);
      g.fillStyle = 'rgba(196,172,126,0.62)';
      g.fill();
    } else if (stage === 'over_land') {
      // Subtle printed label "PAPARAN SUNDA" across Java Sea / South China Sea!
      const [sx, sz] = at(-3.6, 111.0);
      g.font = '700 26px "JB", monospace';
      g.fillStyle = 'rgba(66,46,20,0.58)';
      g.textAlign = 'center';
      g.fillText('PAPARAN SUNDA', (sx - x0) * ppu, (sz - z0) * ppu);
      // Label deep abyssal Selat Makassar & Samudra Hindia
      const [mx, mz] = at(-2.0, 118.2);
      g.font = '700 20px "JB", monospace';
      g.fillStyle = 'rgba(180,235,255,0.78)';
      g.fillText('SELAT MAKASSAR', (mx - x0) * ppu, (mz - z0) * ppu);
    }
  },
});
groupC.add(mapC.mesh);

// Animated translucent 3D Modern Ocean overlay covering the Sunda Shelf (drains away 12.87 -> 15.42s!)
const sundaOceanCanvas = canvas(
  Math.round((mapCBox[2] - mapCBox[0]) * 120),
  Math.round((mapCBox[3] - mapCBox[1]) * 120),
  (g, w, h) => {
    const ppu = 120;
    const toPx = (la, lo) => {
      const [x, z] = mapC.at(la, lo);
      return [(x - mapCBox[0]) * ppu, (z - mapCBox[1]) * ppu];
    };
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(38, 122, 160, 0.94)';
    g.beginPath();
    SUNDA_SHELF.forEach(([la, lo], i) => {
      const [px, py] = toPx(la, lo);
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    });
    g.closePath();
    g.fill();
    // Cut out landmass footprints? Better: let modern landmasses stay slightly proud OR tint softly
    // Actually we punch land out via destination-out so islands ALWAYS look crisp cream!
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = '#000';
    for (const r of worldData.land) {
      let far = true;
      for (let i = 0; i < r.length; i += 2) {
        const [x, z] = mapC.at(r[i + 1] / 100, r[i] / 100);
        if (x > mapCBox[0] - 1 && x < mapCBox[2] + 1 && z > mapCBox[1] - 1 && z < mapCBox[3] + 1) {
          far = false;
          break;
        }
      }
      if (far) continue;
      g.beginPath();
      for (let i = 0; i < r.length; i += 2) {
        const [px, py] = toPx(r[i + 1] / 100, r[i] / 100);
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
  }
);
const sundaOceanMat = new THREE.MeshBasicMaterial({
  map: texture(sundaOceanCanvas),
  transparent: true,
  opacity: 0.94,
  depthWrite: false,
});
const sundaOceanMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(mapCBox[2] - mapCBox[0], mapCBox[3] - mapCBox[1]),
  sundaOceanMat
);
sundaOceanMesh.rotation.x = -Math.PI / 2;
sundaOceanMesh.position.set((mapCBox[0] + mapCBox[2]) / 2, 0.155, (mapCBox[1] + mapCBox[3]) / 2);
groupC.add(sundaOceanMesh);

// Sequential bold paper label strips for Shot 3B ("Sumatera, Jawa, Kalimantan, sampai Bali ... benua Asia")
const labelDefsC = [
  { id: 'sumatera',   text: 'SUMATERA',   lat: -0.8, lon: 101.8, bg: YELLOW, t0: cfg.impacts.sundaLabels.sumatera, rot: -0.14 },
  { id: 'jawa',       text: 'JAWA',       lat: -7.1, lon: 108.8, bg: YELLOW, t0: cfg.impacts.sundaLabels.jawa, rot: 0.04 },
  { id: 'kalimantan', text: 'KALIMANTAN', lat: 0.4,  lon: 113.8, bg: YELLOW, t0: cfg.impacts.sundaLabels.kalimantan, rot: -0.04 },
  { id: 'bali',       text: 'BALI',       lat: -8.6, lon: 115.0, bg: RED,    fg: '#ffffff', t0: cfg.impacts.sundaLabels.bali, rot: -0.06 },
  { id: 'asia',       text: 'BENUA ASIA', lat: 4.8,  lon: 102.5, bg: PAPER,  t0: cfg.impacts.sundaLabels.asia, rot: 0.03 },
];
const labelsC = labelDefsC.map((d, idx) => {
  const [x, z] = mapC.at(d.lat, d.lon);
  const m = strip(FIBRE, texture, d.text, { size: d.id === 'bali' ? 0.18 : 0.22, bg: d.bg, fg: d.fg || INK, seed: 20 + idx });
  const g = flat(m);
  g.position.set(x, mapC.y(x, z) + 0.16, z);
  g.rotation.y = d.rot;
  groupC.add(g);
  return { g, x, z, t0: d.t0, rot: d.rot };
});

// Marching halftone pawprint trail from Asia -> Sumatera -> Jawa -> Bali (stops at Lombok Strait!)
const pawLatLon = [
  [5.2, 100.8], [3.6, 100.4], [2.1, 100.9], [0.5, 101.9], [-1.3, 103.0],
  [-3.1, 104.3], [-4.8, 105.4], [-6.1, 106.3], [-6.7, 107.8], [-7.0, 109.5],
  [-7.2, 111.2], [-7.5, 112.9], [-8.0, 114.2], [-8.4, 115.1],
];
const paws = pawLatLon.map(([la, lo], i) => {
  const [x, z] = mapC.at(la, lo);
  const next = pawLatLon[Math.min(pawLatLon.length - 1, i + 1)];
  const [nx, nz] = mapC.at(next[0], next[1]);
  const m = createPawMarker(FIBRE, texture, 0.24);
  const g = flat(m);
  g.position.set(x, mapC.y(x, z) + 0.12, z);
  g.rotation.y = Math.atan2(nx - x, nz - z) + Math.PI;
  groupC.add(g);
  return { g, i };
});

// Full Iconic Red Twisted Garis Wallace Yarn curving down Makassar Strait -> Lombok Strait!
const wallaceNusantaraLL = [
  [6.0, 120.5], [3.5, 120.0], [1.0, 119.2], [-1.5, 118.4], [-3.8, 117.7],
  [-5.8, 116.8], [-7.5, 116.05], [-8.55, 115.80], [-10.6, 115.5],
];
const wallaceYarnC = thread(texture, 0.052, RED, 180);
groupC.add(wallaceYarnC);
const wallaceNusPts = (() => {
  const curve = new THREE.CatmullRomCurve3(
    wallaceNusantaraLL.map(([la, lo]) => {
      const [x, z] = mapC.at(la, lo);
      return new V3(x, mapC.y(x, z) + 0.16, z);
    })
  );
  return curve.getPoints(80).map((p) => [p.x, p.y, p.z]);
})();

const pinCStart = pin(RED);
const [pcx0, pcz0] = mapC.at(6.0, 120.5);
pinCStart.position.set(pcx0, mapC.y(pcx0, pcz0) + 0.04, pcz0);
const pinCEnd = pin(RED);
const [pcx1, pcz1] = mapC.at(-8.55, 115.80);
pinCEnd.position.set(pcx1, mapC.y(pcx1, pcz1) + 0.04, pcz1);
groupC.add(pinCStart, pinCEnd);

// ---------------------------------------------------------------- STAGE D: Hero 3D Bathymetry Trench Slice (Shot 4: 22.05–26.18s)
const groupD = new THREE.Group();
scene.add(groupD);

// Atmospheric editorial backdrop for Shot 4 (warm cream sky -> soft slate coastal depth, NO crushed black!)
const skyDCanvas = canvas(512, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0.0, '#1f364b');
  gr.addColorStop(0.45, '#3b5d76');
  gr.addColorStop(0.75, '#7a98ab');
  gr.addColorStop(1.0, '#2a3d4e');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
});
const skyD = new THREE.Mesh(
  new THREE.PlaneGeometry(54, 34),
  new THREE.MeshBasicMaterial({ map: texture(skyDCanvas), side: THREE.DoubleSide })
);
skyD.position.set(0, 4.0, -14);
groupD.add(skyD);

// Studio floor surface below trench block (world grounding!)
const floorD = new THREE.Mesh(
  new THREE.PlaneGeometry(42, 32),
  new THREE.MeshStandardMaterial({ color: '#243547', roughness: 0.90, metalness: 0.05 })
);
floorD.rotation.x = -Math.PI / 2;
floorD.position.y = -1.20;
floorD.receiveShadow = true;
groupD.add(floorD);

const trench = createTrenchDiorama(FIBRE, texture);
groupD.add(trench.group);

// Tiny halftone Tiger on Bali ridge & Cockatoo on Lombok ridge (visual continuity!)
const miniTiger = createTigerCut(FIBRE, texture, 1.05);
miniTiger.position.set(-1.72, trench.terrainH(-1.72, 0.2) + 0.02, 0.2);
groupD.add(miniTiger);

const miniCockatoo = createCockatooCut(FIBRE, texture, 0.88);
miniCockatoo.position.set(3.02, trench.terrainH(3.02, 0.2) + 0.02, 0.2);
groupD.add(miniCockatoo);

// ---------------------------------------------------------------- DOM / HUD / GRAPH SETUP
const whipEl = document.getElementById('whip-overlay');
const flashEl = document.getElementById('impact-flash');
const microNote = document.getElementById('micro-note');
const hudChip = document.getElementById('hud-chip');
const hudChipText = document.getElementById('hud-chip-text');
const routeCard = document.getElementById('route-card');
const straitBali = document.getElementById('strait-bali');
const straitLombok = document.getElementById('strait-lombok');
const straitWallChip = document.getElementById('strait-wall-chip');
const seaGauge = document.getElementById('sea-gauge');
const sgNum = document.getElementById('sg-num');
const sgFill = document.getElementById('sg-fill');
const trenchLayer = document.getElementById('trench-layer');
const captionEl = document.getElementById('caption');

// Shot 5 Editorial /graph Bathymetry Profile geometry (exact math from trench.js terrainMeters(x)!)
const graphLayer = document.getElementById('graph-layer');
const gNumEl = document.getElementById('graph-num');
const gClipRect = document.getElementById('graph-clip-rect');
const gIceLine = document.getElementById('g-ice-line');
const gIceLbl = document.getElementById('g-ice-lbl');
const gWaterPoly = document.getElementById('graph-water-poly');
const gLblBali = document.getElementById('g-lbl-bali');
const gLblBali2 = document.getElementById('g-lbl-bali2');
const gLblLom = document.getElementById('g-lbl-lom');
const gLblLom2 = document.getElementById('g-lbl-lom2');
const gTip = document.getElementById('graph-tip');
const gcBali = document.getElementById('gc-bali');
const gcLombok = document.getElementById('gc-lombok');

const gx0 = 150, gx1 = 866;
const gyForM = (m) => 635 + ((0 - m) / 300) * (1055 - 635); // 0m=635, -120m=803, -300m=1055
const profSamples = [];
{
  const N = 140;
  let dLine = '';
  let dArea = '';
  let dWater = '';
  let waterStarted = false;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const tx = lerp(-4.8, 4.0, u);
    const m = clamp(terrainMeters(tx), -300, 42);
    const sx = lerp(gx0, gx1, u);
    const sy = gyForM(m);
    profSamples.push({ u, sx, sy, m });
    dLine += (i === 0 ? 'M ' : 'L ') + `${sx.toFixed(1)} ${sy.toFixed(1)} `;
    dArea += (i === 0 ? `M ${sx.toFixed(1)} 1075 L ` : 'L ') + `${sx.toFixed(1)} ${sy.toFixed(1)} `;
    if (tx > -0.6 && tx < 2.2 && m < -120) {
      if (!waterStarted) {
        dWater += `M ${sx.toFixed(1)} ${gyForM(-120).toFixed(1)} `;
        waterStarted = true;
      }
      dWater += `L ${sx.toFixed(1)} ${sy.toFixed(1)} `;
    } else if (waterStarted) {
      dWater += `L ${sx.toFixed(1)} ${gyForM(-120).toFixed(1)} Z `;
      waterStarted = false;
    }
  }
  dArea += `L ${gx1} 1075 Z`;
  document.getElementById('graph-profile-line').setAttribute('d', dLine);
  document.getElementById('graph-profile-area').setAttribute('d', dArea);
  gWaterPoly.setAttribute('d', dWater);
}

// Caption state helper (auto-scales long beats cleanly inside safe box!)
let lastCapKey = '';
function updateCaption(t) {
  let active = null;
  for (const c of wordsRef.captions) {
    if (t >= c.start && t < c.end) {
      active = c;
      break;
    }
  }
  if (!active) {
    captionEl.style.opacity = '0';
    lastCapKey = '';
    return '';
  }
  const key = `${active.start}`;
  const fullText = active.tokens.map((x) => x.text).join(' ');
  if (key !== lastCapKey) {
    lastCapKey = key;
    captionEl.innerHTML = active.tokens
      .map((tk) => `<span class="tok c-${tk.color || 'white'}">${tk.text}</span>`)
      .join('');
    // Size nicely to guarantee 1-line crisp readability strictly inside 828px!
    const len = fullText.length;
    captionEl.style.fontSize = len > 18 ? '46px' : len > 14 ? '52px' : '58px';
  }
  const dt = t - active.start;
  const pop = dt < 0.11 ? lerp(0.86, 1.0, easeOutBack(dt / 0.11)) : 1.0;
  captionEl.style.opacity = '1';
  captionEl.style.transform = `scale(${pop.toFixed(4)})`;
  return fullText;
}

function setWhip(t) {
  let w = 0;
  for (const wc of cfg.whipCuts) {
    const d = Math.abs(t - wc);
    if (d < 0.08) w = Math.max(w, 1 - d / 0.08);
  }
  whipEl.style.opacity = (w * 0.65).toFixed(3);
}

// ---------------------------------------------------------------- MASTER DETERMINISTIC RENDERER
function renderAt(rawT) {
  const t = clamp(rawT, 0, cfg.video.duration);
  const s = onTwos(t);

  // Seamless loop exactness check: wrap tiny epsilon at very end of Shot 6 directly onto exact t=0.000!
  const isLoopTail = t >= cfg.impacts.loopMorphEnd - 0.001;
  const isShot1 = t < cfg.impacts.straitCut;
  const isShot2 = t >= cfg.impacts.straitCut && t < cfg.impacts.sundaCut;
  const isShot3 = t >= cfg.impacts.sundaCut && t < cfg.impacts.heroSlice - 0.10;
  const isShot4 = t >= cfg.impacts.heroSlice - 0.10 && t < cfg.impacts.graphCut;
  const isShot5 = t >= cfg.impacts.graphCut && t < cfg.impacts.loopCut;
  const isShot6A = t >= cfg.impacts.loopCut && t < cfg.impacts.loopMorphStart;
  const isShot6B = t >= cfg.impacts.loopMorphStart;

  groupA.visible = isShot1 || isShot6B;
  groupB.visible = isShot2;
  groupC.visible = isShot3 || isShot6A;
  groupD.visible = isShot4;

  // Hide all DOM panels initially, then activate strictly for current shot!
  microNote.style.opacity = isShot5 ? '0' : '0.88';
  hudChip.style.opacity = '0';
  routeCard.style.opacity = '0';
  straitBali.style.opacity = '0';
  straitLombok.style.opacity = '0';
  straitWallChip.style.opacity = '0';
  seaGauge.style.opacity = '0';
  trenchLayer.style.opacity = '0';
  graphLayer.style.opacity = '0';
  flashEl.style.opacity = '0';

  let shotId = 's01';
  let focusPos = new V3(0, 0.3, 0);
  let blurAmt = 0.45;
  let bgHex = '#b69f7f';
  let warmAmt = 1.0;

  // ============== SHOT 1 (0.00 - 5.92s) & SEAMLESS LOOP MORPH (29.85 - 31.70s) ==============
  if (isShot1 || isShot6B) {
    shotId = isShot1 ? 's01_vox_bali_lombok' : 's06_loop_to_f0';
    const localT = isLoopTail ? 0 : isShot6B ? 0 : t;
    // Frame 0 EXACT anchor state (wide enough so BOTH Tiger & Cockatoo + tags sit cleanly inside safe frame!)
    const f0Cam = { x: 0.10, y: 0.55, z: 0.10, dist: 14.8, el: 48, az: -4, fov: 40 };

    // Red Wallace yarn humming gently across Selat Lombok
    const yPts = [];
    for (let i = 0; i <= 40; i++) {
      const u = i / 40;
      const x = lerp(0.55, -0.20, u);
      const z = lerp(-2.55, 2.55, u);
      const vib = Math.sin(u * Math.PI) * Math.sin(s * 9.0 + u * 8.0) * (isShot1 && localT > 0.0 ? 0.025 : 0.0);
      yPts.push([x + vib, 0.14 + Math.sin(u * Math.PI) * 0.02, z]);
    }
    wallaceYarnA.lay(yPts, 0);

    // Fauna standing face-to-face RIGHT from Frame 0 (in medias res + seamless loop match!)
    const swayT = isShot6B ? 0 : jitter(11, localT, 0.015);
    const leanExtra = isShot1 ? smooth(3.0, 4.1, localT) * 0.08 : 0;
    tigerPop.open(1.0);
    tigerPop.position.x = -1.30 + leanExtra;
    tigerPop.rotation.y = 0.08 + swayT;
    cockatooPop.open(1.0);
    cockatooPop.position.x = 1.42 - leanExtra;
    cockatooPop.rotation.y = -0.08 - swayT;

    // 35 KM yellow strip slaps down at 1.40s (hidden at Frame 0 & Shot 6B return!)
    const bPop = isShot1 && localT >= cfg.impacts.hookBadgePop ? poses([1.0, 0.32, 0.04, 0], localT, cfg.impacts.hookBadgePop) : 9;
    badge35Wrap.visible = bPop < 5;
    badge35Wrap.position.set(0.14, 0.44 + bPop * 0.25, 0.56 + bPop * 1.0);
    badge35Wrap.rotation.set(-0.42 - bPop * 0.4, 0.0, -0.05 + jitter(65, localT, 0.008));

    // Paper scraps burst when 35 KM slams
    const scAge = isShot1 ? localT - cfg.impacts.hookBadgePop : -1;
    scrapBits.forEach((b) => {
      b.m.visible = scAge > 0 && scAge < 1.3;
      if (b.m.visible) {
        const y = Math.max(0.12, 0.45 + b.vy * scAge - 6.8 * scAge * scAge);
        b.m.position.set(0.14 + b.vx * scAge * 0.55, y, 0.56 + b.vz * scAge * 0.55);
        b.m.rotation.set(b.rx * scAge, b.rz * scAge, b.rx * scAge * 0.5);
      }
    });

    // Serif headline card flips up behind fauna at 4.10s + highlighter swipe 4.65 -> 5.45s!
    const hc = isShot1 && localT >= cfg.impacts.headlinePop ? poses(POP, localT, cfg.impacts.headlinePop) : 0;
    hlPop.open(hc);
    const sw = isShot1 ? smooth(cfg.impacts.highlightStart, cfg.impacts.highlightEnd, onTwos(localT)) : 0;
    hlCard.userData.swipe(sw);

    // Camera motion (smooth push-in & tilt in Shot 1; seamless settle straight to f0Cam in Shot 6B!)
    if (isShot1) {
      const kPush = smooth(0.0, 3.6, localT);
      const kCard = smooth(3.7, 5.7, localT);
      const tgt = {
        x: lerp(f0Cam.x, 0.10, kPush),
        y: lerp(f0Cam.y, 0.62, kCard),
        z: lerp(f0Cam.z, 0.0, kPush) + kCard * 0.42,
      };
      aim({
        ...tgt,
        dist: lerp(f0Cam.dist, 12.6, kPush) + kCard * 2.55,
        el: lerp(f0Cam.el, 41, kPush) - kCard * 4.5,
        az: lerp(f0Cam.az, 3.0, kPush),
        fov: f0Cam.fov,
      });
      moveLamp(keyLight, tgt.x, tgt.z, 8.5);
      moveLamp(fillLight, tgt.x, tgt.z, 8.5);
      focusPos.set(tgt.x, 0.65, tgt.z);

      // Hide top HUD chip once serif headline card pops up so they NEVER overlap!
      hudChip.style.opacity = (1 - smooth(3.85, 4.18, localT)).toFixed(2);
      hudChip.className = 'gold';
      hudChipText.textContent = localT < 3.0 ? 'GARIS WALLACE · SELAT LOMBOK' : 'FAUNA ASIA VS AUSTRALASIA';
    } else {
      // Smooth glide from slightly higher angle right into EXACT f0Cam!
      const uSafe = clamp((t - cfg.impacts.loopMorphStart) / (cfg.impacts.loopMorphEnd - cfg.impacts.loopMorphStart));
      const ease = uSafe * uSafe * (3 - 2 * uSafe);
      aim({
        x: lerp(0.35, f0Cam.x, ease),
        y: lerp(1.0, f0Cam.y, ease),
        z: lerp(0.4, f0Cam.z, ease),
        dist: lerp(18.0, f0Cam.dist, ease),
        el: lerp(58, f0Cam.el, ease),
        az: lerp(-10, f0Cam.az, ease),
        fov: f0Cam.fov,
      });
      moveLamp(keyLight, 0, 0, 9.0);
      moveLamp(fillLight, 0, 0, 9.0);
      focusPos.set(f0Cam.x, f0Cam.y, f0Cam.z);
      hudChip.style.opacity = ease.toFixed(2);
      hudChip.className = 'gold';
      hudChipText.textContent = 'GARIS WALLACE · SELAT LOMBOK';
    }
    blurAmt = 0.40;
    bgHex = '#b69f7f';
    warmAmt = 1.0;
  }

  // ============== SHOT 2: Low Across-Strait /map-route View (5.92 - 9.50s) ==============
  else if (isShot2) {
    shotId = 's02_strait_route';
    const lt = t - cfg.impacts.straitCut;
    const dur = cfg.impacts.sundaCut - cfg.impacts.straitCut;

    // Gentle ripples on strait water
    const wp = straitGeo.attributes.position;
    for (let i = 0; i < wp.count; i++) {
      const wx = wp.getX(i);
      const wz = wp.getZ(i);
      wp.setY(i, Math.sin(wx * 0.7 + t * 2.8) * 0.05 + Math.cos(wz * 0.9 - t * 2.1) * 0.035);
    }
    wp.needsUpdate = true;

    // Glowing dashed /map-route arc drawing left -> right across strait (0.15s -> 1.5s)
    const arcDraw = smooth(0.12, 1.45, lt);
    routeDashes.forEach((seg, i) => {
      const u = i / (routeDashes.length - 1);
      seg.visible = u <= arcDraw;
      const x = lerp(-2.1, 2.1, u);
      const y = 0.45 + Math.sin(u * Math.PI) * 1.45;
      seg.position.set(x, y, -1.1);
      seg.rotation.z = Math.cos(u * Math.PI) * 0.78;
    });

    // Flapping halftone birds fly toward Wallace barrier then bank sharply back at t = 8.05s!
    const turnT = cfg.impacts.birdTurn;
    const approach = smooth(0.0, turnT - cfg.impacts.straitCut, lt);
    const retreat = smooth(turnT - cfg.impacts.straitCut, dur - 0.15, lt);
    const bxA = lerp(-2.85, -0.58, approach) - retreat * 1.85;
    const bxC = lerp(2.85, 0.58, approach) + retreat * 1.85;
    birdAsian.position.set(bxA, 2.35 + Math.sin(t * 5.0) * 0.16 + retreat * 0.5, -0.55);
    birdAsian.rotation.set(0, retreat > 0.08 ? Math.PI * clamp(retreat * 2.2) : 0, retreat > 0.05 ? 0.35 : -0.06);
    birdAsian.userData.flap(t * 16.5);

    birdCockatoo.position.set(bxC, 2.75 + Math.cos(t * 4.5) * 0.16 + retreat * 0.45, -0.75);
    birdCockatoo.rotation.set(0, retreat > 0.08 ? -Math.PI * clamp(retreat * 2.2) : 0, retreat > 0.05 ? -0.35 : 0.06);
    birdCockatoo.userData.flap(t * 14.2 + 1.2);

    wallB.material.opacity = 0.75 + 0.25 * Math.sin(t * 7.0);

    // Smooth camera sweeping forward so BOTH Agung & Rinjani silhouettes read cleanly!
    aim({
      x: lerp(-0.20, 0.35, smooth(0, dur, lt)),
      y: lerp(1.85, 2.25, smooth(0, dur, lt)),
      z: -1.8,
      dist: lerp(16.2, 14.0, smooth(0, dur, lt)),
      el: lerp(11, 15, smooth(0, dur, lt)),
      az: lerp(-7, 5, smooth(0, dur, lt)),
      fov: 44,
    });
    moveLamp(keyLight, 0, -1.5, 11.0);
    moveLamp(fillLight, 0, -1.5, 11.0);
    focusPos.set(0, 1.9, -1.4);
    blurAmt = 0.32;
    bgHex = '#9cbcd0';
    warmAmt = 0.55;

    routeCard.style.opacity = smooth(0.05, 0.32, lt).toFixed(2);
    straitBali.style.opacity = smooth(0.15, 0.45, lt).toFixed(2);
    straitLombok.style.opacity = smooth(0.15, 0.45, lt).toFixed(2);
    straitWallChip.style.opacity = smooth(0.75, 1.15, lt).toFixed(2);
  }

  // ============== SHOT 3 (9.50 - 22.05s) & SHOT 6A (28.34 - 29.85s): Wide Nusantara + Sunda Shelf Drain ==============
  else if (isShot3 || isShot6A) {
    const isRise = isShot6A;
    shotId = isRise ? 's06a_sea_rise_wallace' : t < 16.20 ? 's03a_ice_age_drain' : 's03b_sunda_shelf';

    // Drain sea level 0m -> -120m (12.87s -> 15.42s), hold dry (-120m) during Shot 3B, rise back -120m -> 0m in Shot 6A!
    let drain = 0;
    if (isRise) {
      drain = 1 - smooth(cfg.impacts.loopCut, cfg.impacts.loopCut + 1.15, t);
    } else {
      drain = smooth(cfg.impacts.drainStart, cfg.impacts.drainEnd, t);
    }
    const seaMeters = Math.round(lerp(0, -120, drain));
    sundaOceanMat.opacity = clamp(0.94 * (1 - drain), 0, 0.94);
    sundaOceanMesh.visible = sundaOceanMat.opacity > 0.02;

    // Sequential paper label stamps in Shot 3B
    labelsC.forEach((l) => {
      if (isRise) {
        l.g.visible = false;
      } else {
        const k = t >= l.t0 ? poses([1.0, 0.30, 0.05, 0], t, l.t0) : 9;
        l.g.visible = k < 5;
        l.g.position.y = mapC.y(l.x, l.z) + 0.14 + k * 0.45;
        l.g.rotation.y = l.rot + jitter(30, t, 0.008) * k;
      }
    });

    // Marching halftone pawprint trail Asia -> Sumatera -> Jawa -> Bali (stops at Lombok Strait!)
    paws.forEach((p) => {
      if (isRise) {
        p.g.visible = false;
      } else {
        const pt0 = 16.80 + p.i * 0.28;
        p.g.visible = t >= pt0;
      }
    });

    // Full red Garis Wallace twisted yarn illuminates vividly in Shot 6A (and subtle hint in Shot 3B!)
    if (isRise) {
      const kDraw = smooth(cfg.impacts.loopCut + 0.05, cfg.impacts.loopCut + 0.95, t);
      const count = Math.max(2, Math.floor(wallaceNusPts.length * kDraw));
      wallaceYarnC.lay(wallaceNusPts.slice(0, count), 0);
      wallaceYarnC.visible = true;
      pinCStart.visible = true;
      pinCEnd.visible = true;
    } else {
      const kHint = smooth(19.6, 20.6, t);
      wallaceYarnC.visible = kHint > 0.05;
      pinCStart.visible = kHint > 0.5;
      pinCEnd.visible = kHint > 0.5;
      if (wallaceYarnC.visible) {
        const count = Math.max(2, Math.floor(wallaceNusPts.length * kHint));
        wallaceYarnC.lay(wallaceNusPts.slice(0, count), 0);
      }
    }

    // Dynamic gliding camera over Nusantara!
    if (isRise) {
      const u = smooth(cfg.impacts.loopCut, cfg.impacts.loopMorphStart, t);
      aim({
        x: lerp(-0.1, 0.85, u),
        y: 0.2,
        z: lerp(-0.3, 0.85, u),
        dist: lerp(19.6, 11.4, u),
        el: lerp(65, 52, u),
        az: lerp(-5, -9, u),
        fov: 42,
      });
      hudChip.style.opacity = '1';
      hudChip.className = 'red';
      hudChipText.textContent = 'GARIS WALLACE · MEMBELAH NUSANTARA';
    } else if (t < 16.20) {
      const u = smooth(cfg.impacts.sundaCut, 16.20, t);
      aim({
        x: lerp(-0.65, -0.45, u),
        y: 0.2,
        z: lerp(-0.5, -0.25, u),
        dist: lerp(21.0, 17.6, u),
        el: lerp(66, 58, u),
        az: lerp(-6, 1, u),
        fov: 42,
      });
      seaGauge.style.opacity = smooth(cfg.impacts.sundaCut + 0.12, cfg.impacts.sundaCut + 0.50, t).toFixed(2);
      sgNum.textContent = `${seaMeters} M`;
      sgFill.style.width = `${(drain * 100).toFixed(1)}%`;
    } else {
      // Smooth glide keeping Sumatera, Malaya/Benua Asia, Kalimantan, Jawa & Bali ALL visible in frame!
      const u = smooth(16.20, 22.00, t);
      aim({
        x: lerp(-1.05, -0.32, u),
        y: 0.2,
        z: lerp(-0.62, -0.15, u),
        dist: lerp(20.4, 19.2, u),
        el: lerp(59, 55, u),
        az: lerp(-4, 2, u),
        fov: 42,
      });
      seaGauge.style.opacity = '1';
      sgNum.textContent = `-120 M`;
      sgFill.style.width = '100%';
    }
    moveLamp(keyLight, 0, -0.4, 10.5);
    moveLamp(fillLight, 0, -0.4, 10.5);
    focusPos.set(0, 0.2, 0.1);
    blurAmt = 0.28;
    bgHex = '#b69f7f';
    warmAmt = 0.90;
  }

  // ============== SHOT 4: HERO DIEGETIC 3D BATHYMETRY TRENCH SLICE (22.05 - 26.18s) ==============
  else if (isShot4) {
    shotId = 's04_hero_trench';
    const hitT = t - cfg.impacts.heroSlice;
    const isHitstop = hitT >= 0 && hitT < 0.09;
    const animT = hitT < 0 ? 22.05 : isHitstop ? 22.15 : t - 0.09;
    const curInt = hitT < 0 ? 0.08 : smooth(0.0, 0.45, hitT);

    trench.update(animT, -120, curInt);

    // Impact micro-flash & camera punch right as Vacuum ends & Trench slices open!
    const shake = hitT >= 0 ? Math.exp(-hitT * 8.5) * 0.22 : 0;
    if (hitT >= 0 && hitT < 0.22) {
      flashEl.style.opacity = ((1 - hitT / 0.22) * 0.68).toFixed(3);
    }

    // 3-phase dynamic hero framing pulled wide enough to show Selat Bali (-50m DRY) AND Selat Lombok (-300m SUBMERGED) + BOTH fauna!
    const uFront = smooth(cfg.impacts.heroSlice, 23.75, t);
    const uOrbit = smooth(23.75, 25.35, t);
    const uDip = smooth(25.35, 26.18, t);

    const cx = lerp(-0.05, 0.32, uOrbit) + shake * Math.sin(hitT * 62);
    const cy = lerp(0.50, 0.14, uDip) + shake * Math.cos(hitT * 48);
    const cz = lerp(0.20, -0.25, uDip);
    const dist = lerp(22.4, 19.6, uFront) - uOrbit * 1.2 + uDip * 0.6;
    const el = lerp(12, 22, uOrbit) - uDip * 7;
    const az = lerp(0, 18, uOrbit) - uDip * 7;

    aim({ x: cx, y: cy, z: cz, dist, el, az, fov: 44 });
    moveLamp(keyLight, 0.2, 0.5, 9.5);
    moveLamp(fillLight, 0.2, 0.5, 9.5);
    focusPos.set(0.65, 0.45, 1.2);
    blurAmt = 0.22;
    bgHex = '#233a4f';
    warmAmt = 0.28;

    trenchLayer.style.opacity = hitT >= 0.05 ? smooth(0.05, 0.28, hitT).toFixed(2) : '0';
  }

  // ============== SHOT 5: Editorial /graph Bathymetry Profile (26.18 - 28.34s) ==============
  else if (isShot5) {
    shotId = 's05_depth_graph';
    graphLayer.style.opacity = '1';
    const lt = t - cfg.impacts.graphCut;
    const pDraw = smooth(cfg.impacts.graphDrawStart, cfg.impacts.graphDrawEnd, t);

    gClipRect.setAttribute('width', ((gx1 - gx0) * pDraw).toFixed(1));
    gIceLine.setAttribute('opacity', smooth(0.05, 0.25, lt).toFixed(2));
    gIceLbl.setAttribute('opacity', smooth(0.10, 0.32, lt).toFixed(2));
    gWaterPoly.setAttribute('opacity', smooth(0.45, 0.90, pDraw).toFixed(2));
    gLblBali.setAttribute('opacity', smooth(0.26, 0.42, pDraw).toFixed(2));
    gLblBali2.setAttribute('opacity', smooth(0.28, 0.45, pDraw).toFixed(2));
    gLblLom.setAttribute('opacity', smooth(0.68, 0.88, pDraw).toFixed(2));
    gLblLom2.setAttribute('opacity', smooth(0.70, 0.90, pDraw).toFixed(2));

    // Live depth ticker tracking curve tip!
    const idx = Math.min(profSamples.length - 1, Math.floor(pDraw * (profSamples.length - 1)));
    const pt = profSamples[idx];
    gTip.setAttribute('cx', pt.sx.toFixed(1));
    gTip.setAttribute('cy', pt.sy.toFixed(1));
    gTip.setAttribute('opacity', pDraw > 0.02 ? '1' : '0');
    const dispM = pt.m < -8 ? Math.round(pt.m) : Math.round(lerp(0, -300, smooth(0.42, 0.72, pDraw)));
    const deepest = Math.min(0, Math.round(pt.m));
    gNumEl.textContent = pDraw > 0.68 ? '-300' : String(Math.abs(deepest) > 10 ? deepest : dispM);

    // Animated comparison bars (proportional to 300m!)
    const pBar = smooth(0.65, 1.35, lt);
    gcBali.style.width = `${((50 / 300) * 100 * pBar).toFixed(1)}%`;
    gcLombok.style.width = `${(100 * pBar).toFixed(1)}%`;

    // Keep subtle background render idle
    groupA.visible = true;
    aim({ x: 0, y: 0.4, z: 0.2, dist: 12, el: 50, az: -4, fov: 40 });
    blurAmt = 0.0;
    bgHex = '#122130';
  }

  // Render Three.js scene with tactile /vox post-processing!
  if (!isShot5) {
    develop(t, focusPos, blurAmt, bgHex, warmAmt);
  }
  setWhip(t);
  const cap = updateCaption(t);
  return { t: Number(t.toFixed(3)), shot: shotId, caption: cap };
}

window.renderAt = renderAt;
renderAt(0);
window.__SCENE_READY__ = true;
