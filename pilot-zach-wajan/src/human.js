import * as THREE from 'three';
import { materials } from './materials.js';
import { contactShadowTexture } from './textures.js';

let _humanAoTex;

// Natural deterministic eye-blink curve (0 = open, 1 = closed) every ~2.7-3.4s for ~0.14s
export function naturalBlink(t, phase = 0.8, period = 2.85) {
  const u = (t + phase) % period;
  const dur = 0.14;
  if (u < 0 || u > dur) return 0;
  return Math.sin((u / dur) * Math.PI);
}

// ---------- torso profile (radius by height in spine space) ----------
const KEYS = [
  [-0.16, 0.150], [-0.08, 0.165], [0.0, 0.160], [0.10, 0.148], [0.20, 0.160],
  [0.30, 0.178], [0.40, 0.188], [0.46, 0.180], [0.51, 0.150], [0.55, 0.100], [0.58, 0.055],
];
export function torsoR(y) {
  if (y <= KEYS[0][0]) return KEYS[0][1];
  for (let i = 0; i < KEYS.length - 1; i++) {
    const [y0, r0] = KEYS[i], [y1, r1] = KEYS[i + 1];
    if (y <= y1) {
      const t = (y - y0) / (y1 - y0);
      const s = t * t * (3 - 2 * t);
      return r0 + (r1 - r0) * s;
    }
  }
  return KEYS[KEYS.length - 1][1];
}
export const TORSO_SX = 1.13, TORSO_SZ = 0.66;

export function torsoShell(y0, y1, offset, { ridge = 0, segs = 64, rows = 36, flare = 0 } = {}) {
  const pts = [];
  for (let i = 0; i <= rows; i++) {
    const y = y0 + (y1 - y0) * (i / rows);
    const off = typeof offset === 'function' ? offset(y) : offset;
    const f = flare ? flare * Math.max(0, (y0 + 0.12 - y) / 0.12) ** 2 : 0;
    pts.push(new THREE.Vector2(torsoR(y) + off + f, y));
  }
  const g = new THREE.LatheGeometry(pts, segs, Math.PI, Math.PI * 2);
  g.scale(TORSO_SX, 1, TORSO_SZ);
  if (ridge) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), y = p.getY(i);
      if (z > 0) {
        const k = Math.exp(-((x / 0.045) ** 2)) * Math.min(1, z / 0.08);
        const yk = Math.min(1, Math.max(0, (y - y0) / 0.1)) * Math.min(1, Math.max(0, (y1 - y) / 0.08));
        p.setZ(i, z + ridge * k * yk);
      }
    }
  }
  g.computeVertexNormals();
  return g;
}

function rim(y, offset, tube, mat) {
  const r = torsoR(y) + offset;
  const g = new THREE.TorusGeometry(r, tube, 8, 64);
  g.rotateX(Math.PI / 2);
  g.scale(TORSO_SX, 1, TORSO_SZ);
  const m = new THREE.Mesh(g, mat);
  m.position.y = y;
  return m;
}

function cap(r, len, mat, seg = 20) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 8, seg), mat);
  m.position.y = -len / 2;
  m.castShadow = m.receiveShadow = true;
  return m;
}
function sph(r, mat, pos = [0, 0, 0], scl = [1, 1, 1], seg = 28) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)), mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.scale.set(scl[0], scl[1], scl[2]);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
function shadowAll(o) {
  o.traverse((c) => {
    if (c.isMesh && !c.userData.noShadow) { c.castShadow = true; c.receiveShadow = true; }
  });
}

// ---------- expressive head with true blinking & asymmetric brow acting ----------
function buildHead(M, { hood = false, cleanShaven = false } = {}) {
  const head = new THREE.Group();
  const jaw = new THREE.Group();
  jaw.position.set(0, 0.06, 0.0);
  head.add(jaw);
  const parts = {};

  head.add(sph(0.102, M.skin, [0, 0.096, 0], [0.9, 1.1, 1.0], 44));
  head.add(sph(0.082, M.skin, [0, 0.06, 0.022], [1.05, 0.86, 1.0], 36));
  jaw.add(sph(0.072, M.skin, [0, -0.008, 0.024], [1.02, 0.92, 0.98], 32));

  head.add(sph(0.0145, M.skin, [0, 0.082, 0.102], [0.85, 1.5, 1.0]));
  head.add(sph(0.0155, M.skin, [0, 0.065, 0.107], [1.18, 0.9, 1.04]));

  for (const s of [-1, 1]) {
    head.add(sph(0.0185, M.eyeWhite, [s * 0.036, 0.112, 0.080]));
    const iris = sph(0.0098, M.iris, [s * 0.036, 0.112, 0.0955], [1, 1, 0.45]);
    const pupil = sph(0.005, M.mouth, [s * 0.036, 0.112, 0.0995], [1, 1, 0.38]);
    head.add(iris, pupil);
    parts['iris' + s] = iris;
    parts['pupil' + s] = pupil;

    // Upper eyelid hemisphere capable of smoothly sweeping closed on blinks!
    const lid = new THREE.Mesh(
      new THREE.SphereGeometry(0.0205, 24, 14, 0, Math.PI * 2, 0, 1.65),
      M.skin
    );
    lid.position.set(s * 0.036, 0.112, 0.080);
    lid.rotation.x = -0.78;
    head.add(lid);
    parts['lid' + s] = lid;

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, 0.036, 4, 8), M.hair);
    brow.scale.z = 0.65;
    brow.rotation.z = Math.PI / 2 + s * 0.1;
    brow.position.set(s * 0.037, 0.139, 0.096);
    head.add(brow);
    parts['brow' + s] = brow;

    head.add(sph(0.022, M.skin, [s * 0.087, 0.098, -0.005], [0.38, 0.96, 0.7]));
  }

  if (!hood) {
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.107, 44, 22, 0, Math.PI * 2, 0, 1.42),
      M.hair
    );
    hair.scale.set(0.92, 1.09, 1.02);
    hair.position.set(0, 0.106, -0.008);
    hair.rotation.x = -0.36;
    head.add(hair);
    const quiff = sph(0.068, M.hair, [0.005, 0.180, 0.030], [1.15, 0.48, 0.88]);
    quiff.rotation.z = -0.14;
    head.add(quiff);
  } else {
    const fringe = sph(0.062, M.hair, [0, 0.155, 0.048], [1.05, 0.34, 0.5]);
    head.add(fringe);
  }

  if (!cleanShaven) {
    jaw.add(sph(0.018, M.beard, [0, -0.046, 0.086], [1.0, 0.9, 0.45]));
    const mst = new THREE.Mesh(new THREE.CapsuleGeometry(0.0052, 0.040, 4, 8), M.beard);
    mst.scale.z = 0.6;
    mst.rotation.z = Math.PI / 2;
    mst.position.set(0, 0.045, 0.104);
    head.add(mst);
    parts.mst = mst;
  }

  const mouthO = sph(0.021, M.mouth, [0, 0.024, 0.097], [1.18, 0.14, 0.42]);
  const teethO = sph(0.0155, M.teeth, [0, 0.033, 0.095], [1.18, 0.25, 0.38]);
  const tongueMat = new THREE.MeshStandardMaterial({ color: 0xbf5560, roughness: 0.65 });
  const tongueO = sph(0.0125, tongueMat, [0, 0.014, 0.096], [1.1, 0.55, 0.38]);
  head.add(mouthO, teethO, tongueO);

  const smileGeo = new THREE.TorusGeometry(0.024, 0.0056, 10, 24, Math.PI * 0.86);
  const smileLine = new THREE.Mesh(smileGeo, M.mouth);
  smileLine.position.set(0, 0.038, 0.098);
  smileLine.rotation.set(0, 0, Math.PI + 0.07 * Math.PI);
  head.add(smileLine);

  const smileTeeth = new THREE.Mesh(
    new THREE.TorusGeometry(0.022, 0.0042, 8, 20, Math.PI * 0.72),
    M.teeth
  );
  smileTeeth.position.set(0, 0.039, 0.099);
  smileTeeth.rotation.set(0, 0, Math.PI + 0.14 * Math.PI);
  head.add(smileTeeth);

  const frownArc = new THREE.Mesh(
    new THREE.TorusGeometry(0.022, 0.0046, 8, 20, Math.PI * 0.76),
    M.lip
  );
  frownArc.position.set(0, 0.014, 0.100);
  frownArc.rotation.set(0, 0, 0.12 * Math.PI);
  head.add(frownArc);

  if (hood) {
    const hoodMat = M.shirtArcher.clone();
    hoodMat.side = THREE.DoubleSide;
    const hd = new THREE.Mesh(
      new THREE.SphereGeometry(0.129, 44, 24, 0, Math.PI * 2, 0, 2.04),
      hoodMat
    );
    hd.scale.set(0.95, 1.07, 1.06);
    hd.position.set(0, 0.098, -0.020);
    hd.rotation.x = -0.64;
    head.add(hd);
    const hoodRim = new THREE.Mesh(new THREE.TorusGeometry(0.116, 0.013, 10, 32), hoodMat);
    hoodRim.position.set(0, 0.095, 0.018);
    hoodRim.scale.set(0.92, 1.09, 0.9);
    hoodRim.rotation.x = 0.25;
    head.add(hoodRim);
  }

  shadowAll(head);

  function setExpr({
    mouth: m = 0,
    smile = 0,
    frown = 0,
    browLift = 0,
    browTilt = 0,
    browAsym = 0, // asymmetric eyebrow acting (cocky/curious!)
    eyeOpen = 0,
    blink = 0,    // 0 = open, 1 = fully closed blink
    lookX = 0,
    lookY = 0,
  } = {}) {
    jaw.rotation.x = m * 0.18;

    const showO = m > 0.12;
    mouthO.visible = showO;
    teethO.visible = m > 0.22;
    tongueO.visible = m > 0.35;
    mouthO.scale.set(1.12 + m * 0.26, 0.18 + m * 1.12, 0.44);
    mouthO.position.y = 0.026 - m * 0.008;
    tongueO.position.y = 0.016 - m * 0.006;

    const showSmile = !showO && smile > 0.08;
    smileLine.visible = showSmile;
    smileLine.scale.set(0.85 + smile * 0.42, 0.55 + smile * 0.58, 1);
    smileLine.position.y = 0.044 - smile * 0.004;
    smileTeeth.visible = showSmile && smile > 0.52;
    smileTeeth.scale.set(0.85 + smile * 0.35, 0.55 + smile * 0.42, 1);
    smileTeeth.position.y = 0.045 - smile * 0.004;

    frownArc.visible = !showO && !showSmile;
    frownArc.scale.set(0.9 + frown * 0.15, 0.35 + frown * 0.65, 1);
    frownArc.position.y = 0.024 - frown * 0.009;

    if (parts.mst) parts.mst.position.y = 0.045 + m * 0.004 + smile * 0.003;

    parts['brow-1'].position.y = 0.139 + (browLift - browAsym * 0.45) * 0.016 - frown * 0.008;
    parts['brow1'].position.y = 0.139 + (browLift + browAsym * 0.65) * 0.016 - frown * 0.008;
    parts['brow-1'].rotation.z = Math.PI / 2 - 0.1 - browTilt;
    parts['brow1'].rotation.z = Math.PI / 2 + 0.1 + browTilt;

    // Lid rotation: open around -0.78 (higher = wider open), closed blink around +0.72 covering pupil cleanly
    const openAngle = -0.68 - eyeOpen * 0.32 - m * 0.24 + smile * 0.08;
    const closedAngle = 0.68;
    const lidRot = openAngle + (closedAngle - openAngle) * blink;

    for (const s of [-1, 1]) {
      parts['lid' + s].rotation.x = lidRot;
      parts['iris' + s].position.set(s * 0.036 + lookX * 0.007, 0.112 + lookY * 0.006, 0.0955);
      parts['pupil' + s].position.set(s * 0.036 + lookX * 0.007, 0.112 + lookY * 0.006, 0.0995);
    }
  }

  function setMouth(v) {
    setExpr({ mouth: v, browLift: v * 0.5, browTilt: -v * 0.18, eyeOpen: v * 0.8 });
  }

  return { head, jaw, setMouth, setExpr };
}

function makeHand(M, mat, side) {
  const g = new THREE.Group();
  g.add(sph(0.041, mat, [0, -0.004, 0], [0.95, 1.0, 0.92]));
  g.add(sph(0.045, mat, [0, -0.042, 0.004], [0.88, 1.02, 0.68]));
  const fingers = [];
  for (let i = 0; i < 4; i++) {
    const f = sph(0.0145, mat, [-0.026 + i * 0.0175, -0.082, 0.022], [1, 1, 1.25]);
    g.add(f);
    fingers.push(f);
  }
  const thumb = new THREE.Group();
  thumb.position.set(side * -0.032, -0.042, 0.024);
  const thumbMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.0135, 0.038, 6, 10), mat);
  thumbMesh.position.y = 0.018;
  thumb.add(thumbMesh);
  // Naturally tucked thumb (NOT sticking straight up like a hitchhiker!)
  thumb.rotation.set(0.85, 0, side * 0.68);
  g.add(thumb);
  shadowAll(g);

  // Clean closed fist for realistic iron knocking (thumb tucked across curled fingers!)
  g.setKnuckleFist = (amt = 0) => {
    thumbMesh.scale.setScalar(1.0);
    thumb.rotation.set(0.85 + amt * 0.62, 0, side * (0.68 + amt * 0.42));
    thumb.position.set(side * (-0.032 + amt * 0.012), -0.042 - amt * 0.012, 0.024 + amt * 0.012);
    for (let i = 0; i < 4; i++) {
      fingers[i].position.z = 0.022 + amt * 0.014;
      fingers[i].position.y = -0.082 + amt * 0.016;
    }
  };

  // Clear unmistakable thumbs-up silhouette
  g.setThumbUp = (amt = 0) => {
    thumbMesh.scale.set(1 + amt * 0.45, 1 + amt * 0.78, 1 + amt * 0.45);
    thumb.rotation.set(0.85 * (1 - amt), 0, side * (0.68 * (1 - amt) + 0.05 * amt));
    thumb.position.set(side * (-0.032 + amt * 0.008), -0.042 + amt * 0.032, 0.024 - amt * 0.010);
  };
  return g;
}

// ---------- full character ----------
export function makeHuman(outfit = 'defender') {
  const M = materials();
  const isArcher = outfit === 'archer';
  const shirtMat = isArcher ? M.shirtArcher : M.shirtMustard;
  const sleeveMat = isArcher ? M.shirtArcher : M.shirtMustard;
  const legMat = isArcher ? M.clothGrey : M.pantsNavy;
  const handMat = M.skin;

  const root = new THREE.Group();
  _humanAoTex = _humanAoTex || contactShadowTexture();
  const aoDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 0.48),
    new THREE.MeshBasicMaterial({ map: _humanAoTex, transparent: true, opacity: 0.72, depthWrite: false })
  );
  aoDisc.rotation.x = -Math.PI / 2;
  aoDisc.position.y = 0.004;
  aoDisc.renderOrder = -1;
  aoDisc.userData.noShadow = true;
  root.add(aoDisc);

  const pelvis = new THREE.Group();
  pelvis.position.y = 0.95;
  root.add(pelvis);
  const spine = new THREE.Group();
  pelvis.add(spine);
  const chest = new THREE.Group();
  chest.position.y = 0.2;
  spine.add(chest);
  const j = { root, pelvis, spine, chest };

  const lower = new THREE.Mesh(torsoShell(-0.18, 0.2, 0.008), legMat);
  spine.add(lower);
  const upperG = torsoShell(0.18, 0.56, 0.016);
  upperG.translate(0, -0.2, 0);
  chest.add(new THREE.Mesh(upperG, shirtMat));

  const shirtMid = new THREE.Mesh(torsoShell(-0.02, 0.21, 0.018), shirtMat);
  spine.add(shirtMid);
  const belt = rim(-0.02, 0.022, 0.016, M.leather);
  spine.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.038, 0.014), M.rivet);
  buckle.position.set(0, -0.02, torsoR(-0.02) * TORSO_SZ + 0.032);
  spine.add(buckle);

  if (isArcher) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.54, 0.26), M.leatherDark);
    strap.position.set(0.02, 0.14, 0.01);
    strap.rotation.z = 0.56;
    chest.add(strap);
    const quiver = new THREE.Group();
    quiver.position.set(-0.09, 0.12, -0.17);
    quiver.rotation.set(0.08, 0.1, -0.45);
    const qBody = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.046, 0.42, 16), M.leather);
    quiver.add(qBody);
    const qRim = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.008, 6, 16), M.leatherDark);
    qRim.rotation.x = Math.PI / 2;
    qRim.position.y = 0.21;
    quiver.add(qRim);
    for (let i = 0; i < 4; i++) {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.18, 6), M.wood);
      shaft.position.set((i - 1.5) * 0.018, 0.26, ((i % 2) - 0.5) * 0.02);
      shaft.rotation.z = (i - 1.5) * 0.08;
      quiver.add(shaft);
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.024, 0.065), i % 2 === 0 ? M.featherRed : M.feather);
      fl.position.set((i - 1.5) * 0.02, 0.34, ((i % 2) - 0.5) * 0.022);
      quiver.add(fl);
    }
    chest.add(quiver);
  } else {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.009, 8, 28), M.shirtMustardCuff);
    collar.rotation.x = Math.PI / 2 + 0.10;
    collar.position.set(0, 0.348, 0.006);
    chest.add(collar);
  }

  const neck = new THREE.Group();
  neck.position.y = 0.36;
  chest.add(neck);
  const neckM = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.12, 20), M.skin);
  neckM.position.y = 0.04;
  neck.add(neckM);
  const H = buildHead(M, { hood: isArcher, cleanShaven: !isArcher });
  H.head.position.y = 0.085;
  neck.add(H.head);
  j.neck = neck;
  j.head = H.head;

  // Arms & legs — Defender wears clean 3/4 rolled-sleeve Henley so capsule elbow seam is MASKED!
  const hands = {};
  for (const s of [1, -1]) {
    const k = s > 0 ? 'l' : 'r';
    const sh = new THREE.Group();
    sh.position.set(s * 0.192, 0.258, -0.005);
    chest.add(sh);
    sh.add(sph(0.075, sleeveMat, [s * -0.012, -0.012, 0]));
    sh.add(cap(0.055, 0.25, sleeveMat));

    const el = new THREE.Group();
    el.position.y = -0.295;
    sh.add(el);
    // Sleeve covers elbow ball smoothly on BOTH characters — zero wooden mannequin seam!
    el.add(sph(0.055, sleeveMat));
    if (isArcher) {
      el.add(cap(0.046, 0.24, sleeveMat));
      const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.044, 0.17, 20), M.leather);
      bracer.position.y = -0.17;
      el.add(bracer);
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.039, 0.05, 16), M.skin);
      cuff.position.y = -0.255;
      el.add(cuff);
    } else {
      // Rolled-sleeve forearm cuff masks elbow-to-forearm transition naturally!
      const upperForeSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.053, 0.051, 0.075, 20), sleeveMat);
      upperForeSleeve.position.y = -0.035;
      el.add(upperForeSleeve);
      const rolledCuff = new THREE.Mesh(new THREE.TorusGeometry(0.049, 0.010, 10, 24), M.shirtMustardCuff);
      rolledCuff.rotation.x = Math.PI / 2;
      rolledCuff.position.y = -0.072;
      el.add(rolledCuff);
      const skinForearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.041, 0.16, 8, 20), M.skin);
      skinForearm.position.y = -0.17;
      el.add(skinForearm);
      const wristBridge = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.038, 0.07, 16), M.skin);
      wristBridge.position.y = -0.245;
      el.add(wristBridge);
    }

    const wr = new THREE.Group();
    wr.position.y = -0.265;
    el.add(wr);
    const hand = makeHand(M, handMat, s);
    wr.add(hand);
    hands[k] = hand;
    j[k + 'Sh'] = sh;
    j[k + 'El'] = el;
    j[k + 'Wr'] = wr;

    const hip = new THREE.Group();
    hip.position.set(s * 0.095, -0.06, 0);
    pelvis.add(hip);
    hip.add(cap(0.080, 0.36, legMat));
    const kn = new THREE.Group();
    kn.position.y = -0.43;
    hip.add(kn);
    kn.add(sph(0.069, legMat));
    kn.add(cap(0.059, 0.38, legMat));
    const an = new THREE.Group();
    an.position.y = -0.45;
    kn.add(an);
    const bootMat = isArcher ? M.leather : M.sneaker;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.058, 0.055, 18), legMat);
    cuff.position.y = 0.04;
    an.add(cuff);
    const foot = sph(0.052, bootMat, [0, -0.022, 0.048], [0.96, 0.62, 2.2]);
    const sole = sph(0.050, M.shoeSole, [0, -0.048, 0.048], [1.0, 0.28, 2.25]);
    an.add(foot, sole);
    j[k + 'Hip'] = hip;
    j[k + 'Kn'] = kn;
    j[k + 'An'] = an;
  }

  shadowAll(root);

  const human = {
    root,
    j,
    hands,
    setMouth: H.setMouth,
    setExpr: H.setExpr,
    setPose(p = {}) {
      for (const k of [
        'pelvis', 'spine', 'chest', 'neck', 'head',
        'lSh', 'lEl', 'lWr', 'rSh', 'rEl', 'rWr',
        'lHip', 'lKn', 'lAn', 'rHip', 'rKn', 'rAn',
      ]) {
        const v = p[k] || [0, 0, 0];
        j[k].rotation.set(v[0], v[1], v[2], 'YXZ');
      }
      j.pelvis.position.y = 0.95 + (p.drop || 0);
    },
  };
  human.setPose({});
  H.setExpr({});
  return human;
}

export function lerpPose(a, b, t) {
  const o = {};
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    if (k === 'drop') { o.drop = (a.drop || 0) + ((b.drop || 0) - (a.drop || 0)) * t; continue; }
    const va = a[k] || [0, 0, 0], vb = b[k] || [0, 0, 0];
    o[k] = [0, 1, 2].map((i) => va[i] + (vb[i] - va[i]) * t);
  }
  return o;
}
