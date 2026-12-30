// Bespoke vintage halftone paper cut-out illustrations for Bali-Lombok Wallace Line!
// Crisp silhouettes designed to read unmistakably even at 180px mobile preview width.
import * as THREE from 'three';
import { canvas, halftone, cutout, sheet, PAPER, INK, YELLOW, RED } from './voxkit.js';

function drawTigerSource() {
  const c = canvas(480, 340, (g) => {
    g.clearRect(0, 0, 480, 340);
    // Bold Bali/Sumatra Tiger crouching facing right (+x) toward Lombok!
    g.save();
    g.translate(20, 20);
    g.fillStyle = '#d0d0d0';
    g.beginPath();
    // Tail sweeping left -> back -> ears -> fierce head -> chest -> front paw -> belly -> hind leg
    g.moveTo(18, 128);
    g.bezierCurveTo(2, 108, 12, 74, 46, 86);
    g.bezierCurveTo(72, 95, 76, 134, 98, 134);
    g.bezierCurveTo(132, 118, 198, 100, 266, 104);
    g.bezierCurveTo(304, 106, 326, 94, 346, 82);
    g.lineTo(356, 62); // ear back
    g.lineTo(372, 76);
    g.lineTo(388, 66); // ear front
    g.lineTo(398, 86);
    g.bezierCurveTo(426, 96, 444, 118, 434, 138); // snout
    g.bezierCurveTo(432, 152, 412, 162, 396, 160); // open jaw lower
    g.bezierCurveTo(392, 178, 368, 192, 356, 204);
    g.lineTo(378, 266); // front right leg forward
    g.bezierCurveTo(388, 286, 390, 298, 368, 300);
    g.lineTo(344, 298);
    g.lineTo(324, 232);
    g.lineTo(304, 296); // front left leg planted
    g.lineTo(276, 296);
    g.bezierCurveTo(286, 252, 282, 218, 258, 210);
    g.bezierCurveTo(214, 204, 166, 206, 140, 216);
    g.lineTo(148, 296); // hind front leg
    g.lineTo(118, 296);
    g.bezierCurveTo(106, 256, 100, 230, 82, 214);
    g.lineTo(68, 296); // hind rear leg
    g.lineTo(42, 294);
    g.bezierCurveTo(46, 240, 56, 188, 72, 160);
    g.bezierCurveTo(46, 156, 28, 148, 18, 128);
    g.closePath();
    const grad = g.createLinearGradient(0, 60, 0, 300);
    grad.addColorStop(0, '#c2c2c2');
    grad.addColorStop(0.55, '#9d9d9d');
    grad.addColorStop(1, '#5d5d5d');
    g.fillStyle = grad;
    g.fill();

    // Strong dark ink outline + iconic tiger stripes!
    g.save();
    g.clip();
    g.fillStyle = '#181818';
    const stripes = [
      [112, 122, 128, 194, 142, 186, 128, 120],
      [148, 114, 154, 190, 168, 186, 164, 110],
      [186, 104, 184, 182, 202, 178, 204, 102],
      [226, 102, 218, 186, 236, 182, 244, 102],
      [266, 104, 254, 192, 272, 190, 286, 104],
      [304, 100, 294, 176, 310, 172, 322, 100],
      [338, 92, 330, 146, 344, 144, 354, 90],
      [62, 194, 108, 198, 108, 212, 60, 208],
      [330, 216, 368, 212, 370, 224, 332, 228],
      [284, 240, 320, 240, 320, 252, 284, 252],
    ];
    for (const [x1, y1, x2, y2, x3, y3, x4, y4] of stripes) {
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.lineTo(x3, y3);
      g.lineTo(x4, y4);
      g.closePath();
      g.fill();
    }
    // Tail rings
    for (let i = 0; i < 4; i++) {
      g.fillRect(10 + i * 16, 78 + i * 10, 9, 44);
    }
    // White muzzle + belly highlight
    g.fillStyle = '#ececec';
    g.beginPath();
    g.ellipse(216, 208, 70, 18, 0.04, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.ellipse(414, 134, 22, 16, 0.1, 0, Math.PI * 2);
    g.fill();
    // Fierce eye + nose
    g.fillStyle = '#121212';
    g.beginPath();
    g.ellipse(396, 106, 6, 4.5, -0.2, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(432, 120);
    g.lineTo(440, 130);
    g.lineTo(426, 130);
    g.closePath();
    g.fill();
    g.restore();

    g.strokeStyle = '#141414';
    g.lineWidth = 4;
    g.stroke();
    g.restore();
  });
  return c;
}

function drawCockatooSource() {
  const spotCv = canvas(420, 420);
  const c = canvas(420, 420, (g) => {
    g.clearRect(0, 0, 420, 420);
    // Iconic Australasian Sulphur-Crested Cockatoo facing left (-x) toward Bali!
    const sg = spotCv.getContext('2d');
    sg.fillStyle = '#000000';
    sg.fillRect(0, 0, 420, 420);

    // Draw yellow crest in spot channel!
    sg.fillStyle = '#ffffff';
    sg.beginPath();
    sg.moveTo(156, 108);
    sg.bezierCurveTo(186, 42, 232, 26, 266, 36);
    sg.bezierCurveTo(234, 62, 214, 86, 200, 114);
    sg.closePath();
    sg.fill();
    sg.beginPath();
    sg.moveTo(176, 114);
    sg.bezierCurveTo(212, 62, 268, 52, 294, 72);
    sg.bezierCurveTo(256, 90, 232, 108, 214, 132);
    sg.closePath();
    sg.fill();
    sg.beginPath();
    sg.moveTo(192, 128);
    sg.bezierCurveTo(236, 96, 286, 96, 308, 120);
    sg.bezierCurveTo(272, 126, 240, 136, 216, 150);
    sg.closePath();
    sg.fill();

    // Main bird body
    g.fillStyle = '#e8e8e8';
    g.beginPath();
    g.moveTo(156, 108);
    g.bezierCurveTo(186, 42, 232, 26, 266, 36);
    g.bezierCurveTo(238, 58, 224, 78, 216, 90);
    g.bezierCurveTo(252, 62, 284, 60, 294, 72);
    g.bezierCurveTo(266, 86, 250, 98, 242, 108);
    g.bezierCurveTo(274, 102, 296, 108, 308, 120);
    g.bezierCurveTo(266, 126, 238, 140, 226, 158);
    g.bezierCurveTo(264, 184, 290, 236, 304, 296); // arched wing
    g.lineTo(356, 386); // tail tip
    g.lineTo(312, 392);
    g.lineTo(270, 326);
    g.lineTo(246, 314);
    g.bezierCurveTo(232, 336, 212, 348, 198, 356);
    g.lineTo(176, 362); // perch claw
    g.lineTo(166, 346);
    g.lineTo(182, 336);
    g.bezierCurveTo(154, 320, 130, 280, 122, 236);
    g.bezierCurveTo(116, 200, 118, 174, 126, 154);
    // Curved parrot beak facing left
    g.bezierCurveTo(96, 148, 80, 166, 84, 194);
    g.bezierCurveTo(96, 182, 112, 178, 124, 180);
    g.bezierCurveTo(118, 162, 120, 128, 156, 108);
    g.closePath();

    const grad = g.createLinearGradient(110, 80, 310, 360);
    grad.addColorStop(0, '#f4f4f4');
    grad.addColorStop(0.55, '#dcdcdc');
    grad.addColorStop(1, '#9a9a9a');
    g.fillStyle = grad;
    g.fill();

    // Wing feather shading
    g.save();
    g.clip();
    g.strokeStyle = '#4c4c4c';
    g.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.moveTo(192 + i * 18, 212 + i * 8);
      g.quadraticCurveTo(240 + i * 16, 260 + i * 12, 264 + i * 18, 334 + i * 10);
      g.stroke();
    }
    // Dark hook beak
    g.fillStyle = '#202020';
    g.beginPath();
    g.moveTo(132, 148);
    g.bezierCurveTo(96, 144, 78, 164, 84, 198);
    g.bezierCurveTo(98, 184, 116, 182, 130, 186);
    g.closePath();
    g.fill();
    // Cheek spot + crisp eye
    g.fillStyle = '#181818';
    g.beginPath();
    g.arc(148, 140, 8, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f8f8f8';
    g.beginPath();
    g.arc(145, 137, 2.5, 0, Math.PI * 2);
    g.fill();
    g.restore();

    g.strokeStyle = '#151515';
    g.lineWidth = 4.5;
    g.stroke();
  });
  c.spot = spotCv;
  return c;
}

function drawBirdCutSource(facing = 1, spotYellow = false) {
  const c = canvas(280, 180, (g) => {
    g.save();
    if (facing < 0) {
      g.translate(280, 0);
      g.scale(-1, 1);
    }
    // Sleek flying bird body + tail (wings attached separately for flapping!)
    g.fillStyle = spotYellow ? '#efefef' : '#3d3d3d';
    g.beginPath();
    g.moveTo(46, 86); // tail fork top
    g.lineTo(106, 94);
    g.bezierCurveTo(148, 76, 196, 74, 224, 82);
    g.lineTo(256, 88); // beak tip
    g.lineTo(222, 98);
    g.bezierCurveTo(188, 116, 140, 118, 98, 108);
    g.lineTo(36, 122); // tail fork bottom
    g.lineTo(74, 102);
    g.closePath();
    g.fill();
    g.strokeStyle = '#111111';
    g.lineWidth = 3.5;
    g.stroke();
    // Eye
    g.fillStyle = spotYellow ? '#111111' : '#f2f2f2';
    g.beginPath();
    g.arc(214, 88, 4.2, 0, Math.PI * 2);
    g.fill();
    g.restore();
  });
  if (spotYellow) {
    const sp = canvas(280, 180, (sg) => {
      sg.fillStyle = '#000';
      sg.fillRect(0, 0, 280, 180);
      sg.save();
      if (facing < 0) {
        sg.translate(280, 0);
        sg.scale(-1, 1);
      }
      // Yellow crest flare!
      sg.fillStyle = '#fff';
      sg.beginPath();
      sg.moveTo(208, 78);
      sg.lineTo(176, 46);
      sg.lineTo(196, 82);
      sg.closePath();
      sg.fill();
      sg.restore();
    });
    c.spot = sp;
  }
  return c;
}

function drawWingSource(spotYellow = false) {
  return canvas(220, 160, (g) => {
    g.fillStyle = spotYellow ? '#eaeaea' : '#2f2f2f';
    g.beginPath();
    g.moveTo(110, 146);
    g.bezierCurveTo(64, 116, 20, 62, 16, 18);
    g.bezierCurveTo(72, 22, 134, 52, 182, 108);
    g.bezierCurveTo(160, 132, 136, 146, 110, 146);
    g.closePath();
    g.fill();
    g.strokeStyle = '#111';
    g.lineWidth = 4;
    g.stroke();
    g.strokeStyle = spotYellow ? '#6e6e6e' : '#161616';
    g.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.moveTo(86 + i * 16, 116 + i * 4);
      g.lineTo(36 + i * 18, 34 + i * 16);
      g.stroke();
    }
  });
}

function drawVolcanoProfile(seed = 1, width = 4.2, height = 2.0, summitColor = '#4f4a44') {
  const c = canvas(640, 320, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.beginPath();
    g.moveTo(0, h);
    if (seed === 1) {
      // Gunung Agung (steep symmetrical stratovolcano cone on Bali)
      g.bezierCurveTo(w * 0.14, h * 0.86, w * 0.28, h * 0.48, w * 0.42, h * 0.14);
      g.lineTo(w * 0.47, h * 0.18);
      g.lineTo(w * 0.52, h * 0.13);
      g.bezierCurveTo(w * 0.68, h * 0.44, w * 0.82, h * 0.82, w, h);
    } else {
      // Gunung Rinjani (massive caldera ridge towering above Lombok!)
      g.bezierCurveTo(w * 0.12, h * 0.82, w * 0.24, h * 0.42, w * 0.36, h * 0.12);
      g.lineTo(w * 0.44, h * 0.18);
      g.lineTo(w * 0.54, h * 0.06); // iconic Rinjani peak 3.726m!
      g.lineTo(w * 0.63, h * 0.16);
      g.lineTo(w * 0.72, h * 0.28);
      g.bezierCurveTo(w * 0.82, h * 0.62, w * 0.90, h * 0.84, w, h);
    }
    g.closePath();
    const grad = g.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, summitColor);
    grad.addColorStop(0.5, '#7e766b');
    grad.addColorStop(1, '#4c463e');
    g.fillStyle = grad;
    g.fill();
    // Ridge shading lines
    g.save();
    g.clip();
    g.fillStyle = 'rgba(245,238,224,0.34)';
    g.beginPath();
    g.moveTo(0, h);
    g.lineTo(w * (seed === 1 ? 0.42 : 0.54), h * (seed === 1 ? 0.14 : 0.06));
    g.lineTo(w * 0.48, h);
    g.closePath();
    g.fill();
    g.restore();
    g.strokeStyle = INK;
    g.lineWidth = 4;
    g.stroke();
  });
  return { cv: c, width, height };
}

export function createTigerCut(FIBRE, textureFn, width = 2.0) {
  const ht = halftone(drawTigerSource(), { pitch: 9, keep: 0.36, gamma: 0.95, ink: INK, paper: PAPER });
  return cutout(FIBRE, textureFn, ht, { width, edge: 0.045, thick: 0.022, base: true, squareBase: true, folds: [0], fold: 0.04 });
}

export function createCockatooCut(FIBRE, textureFn, width = 1.78) {
  const ht = halftone(drawCockatooSource(), { pitch: 9, keep: 0.36, gamma: 0.95, ink: INK, paper: PAPER, spot: YELLOW });
  return cutout(FIBRE, textureFn, ht, { width, edge: 0.045, thick: 0.022, base: true, squareBase: true, folds: [0], fold: 0.04 });
}

export function createFlappingBird(FIBRE, textureFn, { width = 0.72, facing = 1, spotYellow = false } = {}) {
  const group = new THREE.Group();
  const bodyCv = halftone(drawBirdCutSource(facing, spotYellow), { pitch: 8, keep: 0.55, spot: spotYellow ? YELLOW : null });
  const body = cutout(FIBRE, textureFn, bodyCv, { width, edge: 0.024, thick: 0.014 });
  group.add(body);

  const wingCv = halftone(drawWingSource(spotYellow), { pitch: 8, keep: 0.55 });
  const wingL = cutout(FIBRE, textureFn, wingCv, { width: width * 0.62, edge: 0.018, thick: 0.010, base: true });
  wingL.position.set(0, 0.03, 0.02);
  group.add(wingL);

  const wingR = cutout(FIBRE, textureFn, wingCv, { width: width * 0.58, edge: 0.018, thick: 0.010, base: true });
  wingR.position.set(0, 0.03, -0.02);
  group.add(wingR);

  group.userData.flap = (phase) => {
    const a = Math.sin(phase) * 0.92;
    wingL.rotation.x = a;
    wingR.rotation.x = -a;
    wingL.rotation.z = Math.cos(phase) * 0.14 * facing;
  };
  return group;
}

export function createVolcanoCut(FIBRE, textureFn, { seed = 1, width = 3.8, summitColor = '#4f4a44' } = {}) {
  const v = drawVolcanoProfile(seed, width, width * 0.5, summitColor);
  const ht = halftone(v.cv, { pitch: 10, keep: 0.34, gamma: 0.92 });
  return cutout(FIBRE, textureFn, ht, { width, edge: 0.038, thick: 0.024, base: true, squareBase: true, folds: [-width * 0.15, width * 0.16], fold: 0.05 });
}

// Simple clean halftone pawprint decal for Sunda Shelf migration!
export function createPawMarker(FIBRE, textureFn, size = 0.22) {
  const cv = canvas(128, 128, (g) => {
    g.fillStyle = INK;
    g.beginPath();
    g.ellipse(64, 78, 28, 22, 0, 0, Math.PI * 2);
    g.fill();
    for (const [tx, ty] of [[34, 46], [54, 34], [74, 34], [94, 46]]) {
      g.beginPath();
      g.ellipse(tx, ty, 11, 14, 0, 0, Math.PI * 2);
      g.fill();
    }
  });
  const m = sheet(
    FIBRE,
    [[-size / 2, -size / 2], [size / 2, -size / 2], [size / 2, size / 2], [-size / 2, size / 2]],
    { tex: textureFn(cv), box: [-size / 2, -size / 2, size / 2, size / 2], thick: 0.006, color: RED, back: RED }
  );
  // Make transparent parts discard via alphaTest on material!
  m.material[0].transparent = true;
  m.material[0].alphaTest = 0.35;
  m.material[0].color.set('#3d2b18');
  return m;
}
