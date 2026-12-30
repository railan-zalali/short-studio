import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function finalizeTex(canvas, repeatX = 1, repeatY = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Bright Euro-NCAP style epoxy concrete floor with calibration grid & lane stripes
export function createLabFloorTexture() {
  const [c, g] = makeCanvas(1024, 1024);
  g.fillStyle = '#c5ced9';
  g.fillRect(0, 0, 1024, 1024);

  // Subtle concrete grain
  let seed = 0x51a9d3;
  const rnd = () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 6500; i++) {
    const x = rnd() * 1024;
    const y = rnd() * 1024;
    const v = 180 + Math.floor(rnd() * 38);
    g.fillStyle = `rgba(${v},${v + 5},${v + 12},0.16)`;
    g.fillRect(x, y, 2 + rnd() * 3, 2 + rnd() * 3);
  }

  // Tile seams
  g.strokeStyle = 'rgba(72, 88, 108, 0.28)';
  g.lineWidth = 4;
  for (let k = 0; k <= 1024; k += 256) {
    g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 1024); g.stroke();
    g.beginPath(); g.moveTo(0, k); g.lineTo(1024, k); g.stroke();
  }
  // Fine calibration sub-grid
  g.strokeStyle = 'rgba(92, 110, 130, 0.14)';
  g.lineWidth = 1.5;
  for (let k = 0; k <= 1024; k += 64) {
    g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 1024); g.stroke();
    g.beginPath(); g.moveTo(0, k); g.lineTo(1024, k); g.stroke();
  }

  return finalizeTex(c, 8, 5, true);
}

export function createLabFloorRoughness() {
  const [c, g] = makeCanvas(512, 512);
  g.fillStyle = '#929292';
  g.fillRect(0, 0, 512, 512);
  g.strokeStyle = '#c8c8c8';
  g.lineWidth = 6;
  for (let k = 0; k <= 512; k += 128) {
    g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 512); g.stroke();
    g.beginPath(); g.moveTo(0, k); g.lineTo(512, k); g.stroke();
  }
  let seed = 0x2299ef;
  const rnd = () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 2400; i++) {
    const v = 115 + Math.floor(rnd() * 60);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(rnd() * 512, rnd() * 512, 3, 3);
  }
  return finalizeTex(c, 8, 5, false);
}

// High-visibility crash barrier yellow-black chevron stripes
export function createBarrierStripeTexture() {
  const [c, g] = makeCanvas(512, 512);
  g.fillStyle = '#F2C12E';
  g.fillRect(0, 0, 512, 512);
  g.fillStyle = '#222832';
  const step = 96;
  for (let x = -512; x < 1024; x += step) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + step * 0.48, 0);
    g.lineTo(x + step * 0.48 - 256, 512);
    g.lineTo(x - 256, 512);
    g.closePath();
    g.fill();
  }
  // Top and bottom dark safety trim
  g.fillStyle = '#1b212a';
  g.fillRect(0, 0, 512, 26);
  g.fillRect(0, 486, 512, 26);
  return finalizeTex(c, 2, 1, true);
}

// Warm-cool acoustic wall panels for crash-test studio backdrop
export function createLabWallTexture() {
  const [c, g] = makeCanvas(512, 512);
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#5a6e86');
  grad.addColorStop(0.55, '#6c8098');
  grad.addColorStop(1, '#54667c');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);

  g.strokeStyle = 'rgba(30, 42, 56, 0.25)';
  g.lineWidth = 3;
  for (let x = 0; x <= 512; x += 128) {
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke();
  }
  for (let y = 0; y <= 512; y += 128) {
    g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke();
  }
  // Subtle horizontal hazard accent band
  g.fillStyle = '#F2C12E';
  g.fillRect(0, 432, 512, 14);
  g.fillStyle = '#38E8FF';
  g.fillRect(0, 448, 512, 5);
  return finalizeTex(c, 6, 1, true);
}

// Crash test lane calibration runway strip
export function createRunwayStripTexture(label = '60 KM/H TEST LANE') {
  const [c, g] = makeCanvas(1024, 256);
  g.fillStyle = '#434f5e';
  g.fillRect(0, 0, 1024, 256);

  // Subtle tire rubber tracks
  g.fillStyle = 'rgba(30, 36, 44, 0.32)';
  g.fillRect(0, 36, 1024, 34);
  g.fillRect(0, 186, 1024, 34);

  // Outer yellow lines
  g.fillStyle = '#F5C42F';
  g.fillRect(0, 8, 1024, 12);
  g.fillRect(0, 236, 1024, 12);

  // Dashed center line
  g.fillStyle = '#E8EEF5';
  for (let x = 0; x < 1024; x += 96) {
    g.fillRect(x, 123, 52, 10);
  }

  // Distance tick markers
  g.fillStyle = 'rgba(255,255,255,0.82)';
  g.font = '700 22px monospace';
  g.fillText(label, 42, 108);
  for (let i = 0; i < 8; i++) {
    const x = i * 128 + 16;
    g.fillStyle = 'rgba(255, 209, 71, 0.72)';
    g.fillRect(x, 22, 6, 20);
    g.fillRect(x, 214, 6, 20);
  }
  return finalizeTex(c, 3, 1, true);
}

// Crash-test fiducial target marker (quadrant yellow-black circle)
export function createFiducialTexture() {
  const [c, g] = makeCanvas(256, 256);
  g.fillStyle = '#FFD147';
  g.beginPath(); g.arc(128, 128, 124, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#181e26';
  g.beginPath(); g.moveTo(128, 128); g.arc(128, 128, 110, 0, Math.PI / 2); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(128, 128); g.arc(128, 128, 110, Math.PI, Math.PI * 1.5); g.closePath(); g.fill();
  g.strokeStyle = '#181e26';
  g.lineWidth = 10;
  g.beginPath(); g.arc(128, 128, 116, 0, Math.PI * 2); g.stroke();
  return finalizeTex(c, 1, 1, true);
}

// Tire tread bump/albedo
export function createTireTreadTexture() {
  const [c, g] = makeCanvas(256, 256);
  g.fillStyle = '#252b33';
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#171b20';
  for (let y = 0; y < 256; y += 32) {
    g.fillRect(0, y, 256, 8);
    g.fillRect(62, y + 8, 12, 24);
    g.fillRect(182, y + 8, 12, 24);
  }
  return finalizeTex(c, 1, 6, true);
}

// Side door test decal
export function createDoorDecalTexture(tag, sub, accent = '#38E8FF') {
  const [c, g] = makeCanvas(512, 256);
  g.clearRect(0, 0, 512, 256);
  g.fillStyle = 'rgba(20, 30, 44, 0.85)';
  g.roundRect(14, 48, 300, 152, 20);
  g.fill();
  g.strokeStyle = accent;
  g.lineWidth = 6;
  g.roundRect(14, 48, 300, 152, 20);
  g.stroke();

  g.fillStyle = accent;
  g.font = '800 38px sans-serif';
  g.fillText(tag, 38, 114);
  g.fillStyle = '#FFFFFF';
  g.font = '700 26px monospace';
  g.fillText(sub, 38, 162);

  // Target circle on right
  g.fillStyle = '#FFD147';
  g.beginPath(); g.arc(412, 128, 70, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#181e26';
  g.beginPath(); g.moveTo(412, 128); g.arc(412, 128, 62, 0, Math.PI / 2); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(412, 128); g.arc(412, 128, 62, Math.PI, Math.PI * 1.5); g.closePath(); g.fill();
  return finalizeTex(c, 1, 1, true);
}
