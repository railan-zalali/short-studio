// Hari 09 — Kalimantan Nol Gunung Api Aktif (Hybrid /vox Map RI + 3D Subduction & Kraton Sundaland Diorama)
// Deterministic window.renderAt(t) engine — 1080x1920 @ 30fps, 1002 frames (33.400s), True Spatial Return Infinite Loop!
import * as THREE from 'three';
import {
  W, H, RAD, V3, PAPER, INK, YELLOW, RED, CYAN,
  clamp, lerp, smooth, easeOutBack, onTwos, jitter, poses, POP, hash, rng, canvas,
  lamp, moveLamp, createVoxStudio, strip, headline, desk, pin, thread, popup, paperMap, flat, rectCut, sheet,
} from './voxkit.js';
import {
  VOLCANOES_127, KALIMANTAN_CENTER, KALIMANTAN_ID_POLY,
  SUNDA_TRENCH_LINE, RING_OF_FIRE_ARC, FAULT_MERATUS, FAULT_TARAKAN,
} from './volcanoes.js';
import { createSubductionDiorama } from './subduction.js';

const canvasEl = document.getElementById('scene-canvas');
const safeDebug = document.getElementById('safe-debug');
if (new URLSearchParams(location.search).get('safe') === '1') safeDebug.classList.add('on');

// DOM Refs
const whipEl = document.getElementById('whip-overlay');
const flashEl = document.getElementById('impact-flash');
const microNote = document.getElementById('micro-note');
const hudChip = document.getElementById('hud-chip');
const hudChipText = document.getElementById('hud-chip-text');
const volcanoCard = document.getElementById('volcano-card');
const vcNum = document.getElementById('vc-num');
const subLayer = document.getElementById('sub-layer');
const subOcean = document.getElementById('sub-ocean');
const subJava = document.getElementById('sub-java');
const subH2o = document.getElementById('sub-h2o');
const subMantle = document.getElementById('sub-mantle');
const caliperCard = document.getElementById('caliper-card');
const ccNum = document.getElementById('cc-num');
const ccFill = document.getElementById('cc-fill');
const kratonCard = document.getElementById('kraton-card');
const kbThin = document.getElementById('kb-thin');
const kbThick = document.getElementById('kb-thick');
const faultCard = document.getElementById('fault-card');
const ctaCard = document.getElementById('cta-card');
const capEl = document.getElementById('caption');

let lastCapIdx = -999;

function updateCaption(t, wordsRef) {
  let idx = -1;
  for (let i = 0; i < wordsRef.captions.length; i++) {
    const c = wordsRef.captions[i];
    if (t >= c.start && t <= c.end) {
      idx = i;
      break;
    }
  }
  if (idx < 0) {
    capEl.style.opacity = '0';
    if (lastCapIdx !== -1) {
      capEl.innerHTML = '';
      lastCapIdx = -1;
    }
    return '';
  }
  const c = wordsRef.captions[idx];
  if (idx !== lastCapIdx) {
    capEl.innerHTML = c.tokens
      .map((tk) => `<span class="tok c-${tk.c || 'white'}">${tk.t}</span>`)
      .join(' ');
    lastCapIdx = idx;
  }
  // Smooth spring-pop entrance + crisp tail fade
  const dtIn = t - c.start;
  const sc = dtIn < 0.11 ? lerp(0.86, 1.04, smooth(0, 0.08, dtIn)) - (dtIn > 0.08 ? lerp(0, 0.04, (dtIn - 0.08) / 0.03) : 0) : 1.0;
  const fadeOut = c.end - t < 0.07 ? clamp((c.end - t) / 0.07) : 1.0;
  capEl.style.transform = `scale(${sc.toFixed(3)})`;
  capEl.style.opacity = String(fadeOut);
  return c.tokens.map((x) => x.t).join(' ');
}

function makeZeroBadgeCanvas() {
  return canvas(512, 512, (g, w, h) => {
    const cx = w / 2, cy = h / 2;
    // Cream cut-paper disc + bold ink ring + radiant cyan inner shield ring
    g.fillStyle = PAPER;
    g.beginPath(); g.arc(cx, cy, 232, 0, Math.PI * 2); g.fill();
    g.lineWidth = 22; g.strokeStyle = INK; g.stroke();

    g.fillStyle = '#123a52';
    g.beginPath(); g.arc(cx, cy, 188, 0, Math.PI * 2); g.fill();
    g.lineWidth = 10; g.strokeStyle = CYAN; g.stroke();

    g.fillStyle = YELLOW;
    g.font = '800 248px "InterTight", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('0', cx, cy - 16);

    g.fillStyle = '#ffffff';
    g.font = '700 38px "JB", monospace';
    g.fillText('AKTIF', cx, cy + 124);
  });
}

async function init() {
  await Promise.all([
    document.fonts.ready,
    fetch('./config/config.json').then((r) => r.json()),
    fetch('./config/words_ref.json').then((r) => r.json()),
    fetch('./data/world.json').then((r) => r.json()),
  ]).then(async ([, cfg, wordsRef, world]) => {
    const studio = createVoxStudio(canvasEl, 1.0);
    const { scene, camera, texture, FIBRE, aim, develop } = studio;

    // ------------------------------------------------------------- SCENE A: /vox Nusantara Map
    const mapGroup = new THREE.Group();
    scene.add(mapGroup);
    const mapScene = mapGroup;

    const mapLights = new THREE.Group();
    const keyLamp = lamp(mapLights, { dir: [-0.9, 1.25, 1.05], color: 0xfff0dc, intensity: 2.95, size: 0.18, span: 9.5 });
    lamp(mapLights, { dir: [0.35, 1.35, -0.45], color: 0xd6e8f8, intensity: 0.95, size: 1.0, span: 10, map: 1024, bias: -0.001 });
    mapLights.add(new THREE.HemisphereLight(0xfff7ea, 0xa89172, 0.72));
    mapGroup.add(mapLights);
    mapGroup.add(desk(FIBRE, texture, { color: '#beaa88', size: 60 }));

    // Real Natural Earth + NOAA ETOPO1 Map centered right on Indonesia / Kalimantan!
    const map = await paperMap(FIBRE, texture, world, {
      lat: -2.2,
      lon: 113.8,
      box: [-6.4, -3.6, 6.4, 3.6],
      creaseX: [-2.1, 2.1],
      creaseZ: [0.1],
      land: '#e6d8b9',
      sea: '#488196',
      ppu: 240,
      scaleR: 17.5, // Zoomed cleanly so entire Nusantara fills 9:16 comfortably!
      onDrawOverlay(g, { at, x0, z0, ppu, stage }) {
        if (stage === 'under_land') {
          // Subtle crimson glow band along Sunda Trench (subduction zone!)
          g.save();
          g.beginPath();
          SUNDA_TRENCH_LINE.forEach(([la, lo], idx) => {
            const [x, z] = at(la, lo);
            if (idx === 0) g.moveTo((x - x0) * ppu, (z - z0) * ppu);
            else g.lineTo((x - x0) * ppu, (z - z0) * ppu);
          });
          g.strokeStyle = 'rgba(224, 38, 28, 0.30)';
          g.lineWidth = 42;
          g.lineCap = 'round';
          g.lineJoin = 'round';
          g.stroke();
          g.strokeStyle = 'rgba(255, 195, 70, 0.38)';
          g.lineWidth = 8;
          g.setLineDash([18, 12]);
          g.stroke();
          g.restore();
        }
        if (stage === 'over_land') {
          // Soft translucent cyan shield tint inside Indonesian Kalimantan (excludes Sabah/Sarawak/Brunei!)
          g.save();
          g.beginPath();
          KALIMANTAN_ID_POLY.forEach(([la, lo], idx) => {
            const [x, z] = at(la, lo);
            if (idx === 0) g.moveTo((x - x0) * ppu, (z - z0) * ppu);
            else g.lineTo((x - x0) * ppu, (z - z0) * ppu);
          });
          g.closePath();
          g.fillStyle = 'rgba(56, 232, 255, 0.28)';
          g.fill();
          g.strokeStyle = '#12506b';
          g.lineWidth = 7;
          g.stroke();
          g.strokeStyle = '#38e8ff';
          g.lineWidth = 3;
          g.stroke();
          g.restore();
        }
      },
    });
    mapScene.add(map.mesh);

    // Build 127 real-approximated active volcano pins along Indonesia's Ring of Fire!
    const pinGeoHead = new THREE.SphereGeometry(0.068, 10, 8);
    const pinGeoTip = new THREE.ConeGeometry(0.042, 0.14, 8);
    const pinMatBase = new THREE.MeshStandardMaterial({ color: '#e0261c', emissive: '#ff4818', emissiveIntensity: 0.72, roughness: 0.35 });
    const pinMatStem = new THREE.MeshStandardMaterial({ color: '#2b2420', roughness: 0.7 });
    const volcanoPins = [];

    VOLCANOES_127.forEach((v, idx) => {
      const [px, pz] = map.at(v.lat, v.lon);
      const py = map.y(px, pz);
      const grp = new THREE.Group();
      const stem = new THREE.Mesh(pinGeoTip, pinMatStem);
      stem.rotation.x = Math.PI;
      stem.position.y = 0.06;
      const head = new THREE.Mesh(pinGeoHead, pinMatBase.clone());
      head.position.y = 0.14;
      grp.add(stem, head);
      grp.position.set(px, py, pz);
      mapScene.add(grp);
      volcanoPins.push({ grp, head, x: px, y: py, z: pz, idx, arc: v.arc });
    });

    // Red Yarn thread tracing the Sunda -> Banda -> Halmahera Ring of Fire!
    const ringPts = RING_OF_FIRE_ARC.map(([la, lo]) => {
      const [x, z] = map.at(la, lo);
      return [x, map.y(x, z) + 0.04, z];
    });
    const ringYarn = thread(texture, 0.032, RED, 240);
    ringYarn.lay(ringPts, 1);
    mapScene.add(ringYarn);

    // Hero "0 AKTIF" upright paper stamp badge hovering cleanly above Kalimantan!
    const [kx, kz] = map.at(KALIMANTAN_CENTER.lat, KALIMANTAN_CENTER.lon);
    const ky = map.y(kx, kz);
    const zeroDisc = new THREE.Group();
    const zBack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.58, 0.055, 40),
      new THREE.MeshStandardMaterial({ color: INK, roughness: 0.72 })
    );
    const zFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.575, 40),
      new THREE.MeshStandardMaterial({ map: texture(makeZeroBadgeCanvas()), roughness: 0.42 })
    );
    zFace.rotation.x = -Math.PI / 2;
    zFace.position.y = 0.03;
    zeroDisc.add(zBack, zFace);
    zeroDisc.position.set(kx, ky + 0.16, kz);
    zeroDisc.rotation.x = 0.24; // tilts gently toward camera, "0" reads 100% upright!
    zBack.castShadow = true;
    mapScene.add(zeroDisc);

    // Clean cyan ring ripple lying flat around Kalimantan stamp
    const kalRing = new THREE.Mesh(
      new THREE.RingGeometry(0.54, 0.62, 48),
      new THREE.MeshBasicMaterial({ color: CYAN, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    kalRing.rotation.x = -Math.PI / 2;
    kalRing.position.set(kx, ky + 0.04, kz);
    mapScene.add(kalRing);

    // Paper label strip for KALIMANTAN (placed neatly above Borneo!)
    const kalStrip = strip(FIBRE, texture, 'KALIMANTAN (RI)', { size: 0.16, bg: YELLOW, fg: INK, pad: 0.34, seed: 4 });
    const kalPopup = popup(kalStrip, { x: kx, y: ky + 0.04, z: kz - 0.62, lean: 0.42 });
    kalStrip.position.y = 0.22;
    mapScene.add(kalPopup);

    // Paper label strips for SUMATERA (lifted above pin wave, 100% unclipped in early Shot 2!) & JAWA
    const [sumX, sumZ] = map.at(-3.8, 104.8);
    const sumStrip = strip(FIBRE, texture, 'SUMATERA', { size: 0.12, bg: PAPER, fg: INK, pad: 0.26, seed: 7 });
    const sumPop = popup(sumStrip, { x: sumX, y: map.y(sumX, sumZ) + 0.08, z: sumZ, lean: 0.42 });
    sumStrip.position.y = 0.24;
    mapScene.add(sumPop);

    const [javX, javZ] = map.at(-7.6, 110.2);
    const javStrip = strip(FIBRE, texture, 'JAWA', { size: 0.13, bg: PAPER, fg: INK, pad: 0.32, seed: 9 });
    const javPop = popup(javStrip, { x: javX, y: map.y(javX, javZ) + 0.04, z: javZ + 0.42, lean: 0.38 });
    javStrip.position.y = 0.16;
    mapScene.add(javPop);

    // Editorial /vox Serif Headline Card popping up in Shot 2 ("Dikepung 127 / gunung api")
    const hlCard = headline(FIBRE, texture, ['Dikepung 127', 'gunung api'], { width: 3.1, highlight: '127', seed: 12 });
    const hlPop = popup(hlCard, { x: kx + 0.1, y: ky + 0.06, z: kz - 1.52, lean: 0.34 });
    hlCard.position.y = 0.20 + hlCard.userData.height / 2;
    mapScene.add(hlPop);

    // Subtle North-South Slice Line flashing across Java -> Kalimantan right before cutting to 3D diorama!
    const slicePlaneMat = new THREE.MeshBasicMaterial({ color: '#ffd426', transparent: true, opacity: 0, side: THREE.DoubleSide });
    const sliceBeam = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 4.4), slicePlaneMat);
    sliceBeam.position.set(kx - 0.55, 0.32, 0.35);
    mapScene.add(sliceBeam);

    // ------------------------------------------------------------- SCENE B: 3D Subduction Diorama
    const diorama = createSubductionDiorama(texture);
    diorama.root.visible = false;
    scene.add(diorama.root);

    const mapFog = new THREE.Fog('#c8b290', 18, 36);
    const subFog = new THREE.Fog('#284862', 16, 34);

    // Smooth camera helpers for Spatial Return Infinite Loop (Frame N-1 -> Frame 0!)
    // Exact identical seam state at t = 0.000s & t = 33.400s, with continuous non-zero glide across seam!
    const SEAM_CAM = { x: 0.12, y: 0.22, z: 1.05, dist: 13.6, el: 56, az: -6 };
    const getLoopCameraParams = (u) => ({
      x: lerp(SEAM_CAM.x, kx * 0.42, u),
      y: SEAM_CAM.y,
      z: lerp(SEAM_CAM.z, 1.28, u), // slight south shift lifts red Ring of Fire ABOVE "NOL GUNUNG API" caption!
      dist: lerp(SEAM_CAM.dist, 12.2, u),
      el: lerp(SEAM_CAM.el, 54, u),
      az: lerp(SEAM_CAM.az, -10, u), // continuous negative azimuth drift through seam (v != 0)!
    });

    const DURATION = cfg.video.duration;

    window.renderAt = function (tRaw) {
      const t = clamp(Number(tRaw) || 0, 0, DURATION);
      const t2 = onTwos(t);
      const isMap = t < 7.72 || t >= 29.85;

      // Crisp kinetic transitions (NO dip-to-black!)
      const whip1 = Math.max(0, 1 - Math.abs(t - 7.72) / 0.10);
      const whip2 = Math.max(0, 1 - Math.abs(t - 29.85) / 0.10);
      whipEl.style.opacity = String(clamp(Math.max(whip1, whip2) * 0.88));

      // Impact flash on Kraton Sundaland slam (23.18s) & zero stamp (1.44s)
      const flKraton = t >= 23.18 && t <= 23.52 ? Math.exp(-(t - 23.18) * 10.5) * 0.68 : 0;
      const flZero = t >= 1.44 && t <= 1.66 ? Math.exp(-(t - 1.44) * 14) * 0.30 : 0;
      flashEl.style.opacity = String(Math.max(flKraton, flZero));

      // Persistent editorial micro-note inside safe zone (identical opacity across Frame 1001 -> Frame 0!)
      microNote.style.opacity = '0.92';
      if (t >= 15.65 && t < 23.08) {
        microNote.textContent = '*Kalimantan RI (Sabah/Malaysia punya G. Bombalai purba)';
      } else {
        microNote.textContent = '*Ilustrasi kartografi & penampang geologi · PVMBG & BMKG';
      }

      // Persistent HUD Chip (identical gold text & opacity=1 across Frame 1001 -> Frame 0 — zero loop pop!)
      let shotName = 's01';
      if (t < 3.25) {
        shotName = 's01_vox_zero_hook';
        hudChip.className = 'gold';
        hudChipText.textContent = 'KALIMANTAN · 0 GUNUNG API AKTIF';
      } else if (t < 7.72) {
        shotName = 's02_ring_of_fire_127';
        hudChip.className = 'red';
        hudChipText.textContent = 'INDONESIA · CINCIN API PASIFIK';
      } else if (t < 12.00) {
        shotName = 's03a_subduction_slab';
        hudChip.className = 'cyan';
        hudChipText.textContent = 'ZONA SUBDUKSI · SELATAN JAWA';
      } else if (t < 15.65) {
        shotName = 's03b_mantle_melting';
        hudChip.className = 'gold';
        hudChipText.textContent = 'DEHIDRASI AIR → MANTEL MELELEH';
      } else if (t < 23.08) {
        shotName = 's04_caliper_500km';
        hudChip.className = 'cyan';
        hudChipText.textContent = 'KALIMANTAN · JAUH DARI TUNJAMAN';
      } else if (t < 26.62) {
        shotName = 's05a_kraton_sundaland';
        hudChip.className = 'cyan';
        hudChipText.textContent = 'KRATON SUNDALAND · DINGIN & TEBAL';
      } else if (t < 29.85) {
        shotName = 's05b_local_faults';
        hudChip.className = 'red';
        hudChipText.textContent = 'BUKAN 0 GEMPA · SESAR LOKAL AKTIF';
      } else {
        shotName = 's06_spatial_loop';
        hudChip.className = 'gold';
        hudChipText.textContent = 'KALIMANTAN · 0 GUNUNG API AKTIF';
      }
      hudChip.style.opacity = '1';

      // Shot 2: 0 -> 127 Volcano Counter Card
      const vOp = smooth(3.30, 3.60, t) * (1 - smooth(7.45, 7.68, t));
      volcanoCard.style.opacity = String(vOp);
      if (vOp > 0.01) {
        const countU = clamp((t - 3.38) / (5.85 - 3.38));
        vcNum.textContent = String(Math.round(lerp(0, 127, smooth(0, 1, countU))));
      }

      // Shot 3: Subduction & Mantle Wedge Pills
      const sOp = smooth(7.85, 8.20, t) * (1 - smooth(15.35, 15.62, t));
      subLayer.style.opacity = String(sOp);
      subOcean.style.opacity = String(smooth(8.0, 8.4, t));
      subJava.style.opacity = String(smooth(8.4, 8.8, t));
      subH2o.style.opacity = String(smooth(12.05, 12.40, t));
      subMantle.style.opacity = String(smooth(13.10, 13.48, t));

      // Shot 4: >500 KM Caliper Card (fades out cleanly BEFORE dive brings 3D "> 500 KM" badge near corner!)
      const cOp = smooth(18.55, 18.88, t) * (1 - smooth(21.15, 21.55, t));
      caliperCard.style.opacity = String(cOp);
      if (cOp > 0.01) {
        const cu = clamp((t - 18.65) / 1.45);
        const km = Math.round(lerp(0, 500, smooth(0, 1, cu)));
        ccNum.textContent = cu >= 0.96 ? '>500' : String(km);
        ccFill.style.width = `${(smooth(0, 1, cu) * 100).toFixed(1)}%`;
      }

      // Shot 5A: Kraton Sundaland Comparison Card
      const kOp = smooth(23.28, 23.62, t) * (1 - smooth(26.35, 26.60, t));
      kratonCard.style.opacity = String(kOp);
      if (kOp > 0.01) {
        const ku = smooth(23.45, 24.40, t);
        kbThin.style.width = `${(ku * 32).toFixed(1)}%`;
        kbThick.style.width = `${(ku * 94).toFixed(1)}%`;
      }

      // Shot 5B: Honest Active Fault Caveat Card
      const fOp = smooth(26.68, 27.02, t) * (1 - smooth(29.55, 29.82, t));
      faultCard.style.opacity = String(fOp);

      // Shot 6: Visual CTA Card (strictly faded out by 33.15s = 0.25s before end!)
      const ctaIn = smooth(30.05, 30.38, t);
      const ctaOut = 1 - smooth(32.85, 33.15, t);
      ctaCard.style.opacity = String(ctaIn * ctaOut);

      // ===================================================== RENDER ACTIVE 3D SCENE
      mapGroup.visible = isMap;
      diorama.root.visible = !isMap;

      if (isMap) {
        scene.fog = mapFog;
        // Animate 127 Volcano pins!
        // In Shot 1 (0..3.25) & Shot 6 (29.85..33.40): ALL 127 pins softly glow so loop seam matches 100%!
        // In Shot 2 (3.25..7.72): dramatic rolling domino pop-wave igniting 0 -> 127!
        const inWave = t >= 3.25 && t < 7.72;
        const pinFreq = (Math.PI * 2 * 22) / DURATION; // exact integer cycles for seamless loop!
        volcanoPins.forEach((p, idx) => {
          const frac = idx / 126;
          if (!inWave) {
            const pulse = 0.72 + 0.35 * Math.sin(t * pinFreq + idx * 0.45);
            p.grp.scale.setScalar(0.95 + 0.14 * pulse);
            p.head.material.emissiveIntensity = 0.65 + 0.45 * pulse;
            p.grp.visible = true;
          } else {
            const ti = lerp(3.32, 6.12, frac);
            const age = t - ti;
            if (age < -0.05) {
              p.grp.scale.setScalar(0.28);
              p.head.material.emissiveIntensity = 0.08;
            } else {
              const s = easeOutBack(clamp((age + 0.05) / 0.26));
              p.grp.scale.setScalar(lerp(0.28, 1.32, s) * (age > 0.3 ? lerp(1.0, 0.85, clamp((age - 0.3) / 0.5)) : 1.0));
              p.head.material.emissiveIntensity = 1.6 + Math.max(0, 1 - age * 3.0) * 2.0;
            }
            p.grp.visible = true;
          }
        });

        // Kalimantan "0" stamp slam & breathing ripple
        const zPop = t < 1.40
          ? 0.0
          : t < 3.25
            ? poses(POP, t, 1.44)
            : t >= 29.85
              ? smooth(30.00, 30.35, t) * (1 - smooth(33.05, 33.28, t))
              : 0.90;
        zeroDisc.visible = zPop > 0.01;
        zeroDisc.scale.setScalar(Math.max(0.01, zPop));
        zeroDisc.position.y = ky + 0.16 + (t >= 1.44 && t < 1.65 ? Math.max(0, 1 - (t - 1.44) / 0.21) * 0.26 : 0);

        const rPulse = ((t * 24) / DURATION) % 1; // exact 24 cycles over 33.40s -> zero seam jump!
        kalRing.scale.setScalar(0.88 + rPulse * 1.45);
        kalRing.material.opacity = (1 - rPulse) * 0.78;

        // Labels cleanly framed inside viewport (SUMATERA pops in ONLY during early Shot 2 while 100% unclipped!)
        kalPopup.open(1.0);
        javPop.open(1.0);
        const sumOpen = inWave
          ? smooth(3.25, 3.48, t) * (1 - smooth(4.15, 4.48, t))
          : 0;
        sumPop.open(sumOpen);

        // Hide redundant 3D headline card in Shot 2 so DOM volcano-card owns hierarchy cleanly!
        hlPop.open(0);
        hlCard.userData.swipe(0);

        // Laser slice flash right before switching to 3D Subduction Cross-Section
        const slAmt = smooth(7.35, 7.70, t);
        sliceBeam.visible = t >= 7.30 && t <= 7.74;
        slicePlaneMat.opacity = slAmt * 0.92;
        sliceBeam.position.z = lerp(-2.2, 0.4, slAmt);

        // Spatial Return Camera Choreography (Frame N-1 smoothly enters Frame 0 with v != 0!)
        let camP;
        if (t < 3.25) {
          const u = t / 3.25;
          const loop0 = getLoopCameraParams(u);
          const sh = t >= 1.44 && t < 1.72 ? Math.exp(-(t - 1.44) * 14) * 0.14 : 0;
          camP = {
            ...loop0,
            x: loop0.x + Math.sin(t * 72) * sh,
            z: loop0.z + Math.cos(t * 64) * sh,
          };
        } else if (t < 7.72) {
          // Wide sweeping Ring of Fire flyover framing Sumatra cleanly on start -> Java -> East -> Kalimantan!
          const u = smooth(3.25, 7.35, t);
          camP = {
            x: lerp(-2.25, 0.35, u),
            y: 0.25,
            z: lerp(1.15, 0.90, u),
            dist: lerp(14.2, 15.0, smooth(0.15, 1.0, u)),
            el: lerp(52, 57, u),
            az: lerp(-12, 8, u),
          };
        } else {
          // Spatial Return Loop (29.85 -> 33.40): glides continuously right into SEAM_CAM pose & direction!
          const u = (t - 29.85) / (DURATION - 29.85);
          camP = {
            x: lerp(kx * 0.72, SEAM_CAM.x, u),
            y: SEAM_CAM.y,
            z: lerp(0.50, SEAM_CAM.z, u),
            dist: lerp(11.6, SEAM_CAM.dist, u),
            el: lerp(50, SEAM_CAM.el, u),
            az: lerp(8, SEAM_CAM.az, u),
          };
        }

        aim({ ...camP, fov: 42 });
        moveLamp(keyLamp, camP.x, camP.z, 9.5);
        develop(t, new V3(camP.x, camP.y, camP.z), 0.36, '#c3ac8a', 1.0);
      } else {
        // 3D Subduction Cross-Section Diorama! (Pulled out properly for portrait 9:16!)
        scene.fog = subFog;
        diorama.update(t, cfg);

        let sc;
        if (t < 12.00) {
          // Shot 3A: Clean wide side profile — depth ruler (0-160 km), ocean, trench & diving slab 100% clear above caption!
          const u = smooth(7.72, 12.00, t);
          sc = {
            tx: lerp(-1.55, -1.20, u),
            ty: lerp(-1.18, -1.48, u),
            tz: 0,
            dist: lerp(15.8, 14.2, u),
            el: lerp(13, 9, u),
            az: lerp(-7, -2, u),
          };
        } else if (t < 15.65) {
          // Shot 3B: Macro focus on H2O dehydration -> organic mantle melting -> erupting volcano cone!
          const u = smooth(12.00, 15.65, t);
          sc = {
            tx: lerp(-0.95, -0.70, u),
            ty: lerp(-1.45, -0.35, u),
            tz: 0.2,
            dist: lerp(10.8, 11.4, u),
            el: lerp(8, 12, u),
            az: lerp(-5, 6, u),
          };
        } else if (t < 23.08) {
          // Shot 4: Wide panoramic horizontal caliper pan across Java Sea (>500 KM clearly framed!)
          const u = smooth(15.65, 20.60, t);
          const dive = smooth(20.90, 23.08, t);
          sc = {
            tx: lerp(0.15, 1.55, u) + dive * 2.1,
            ty: lerp(-0.45, -0.55, u) - dive * 0.90,
            tz: 0,
            dist: lerp(15.8, 18.2, u) - dive * 4.8,
            el: lerp(12, 15, u) - dive * 6,
            az: lerp(4, 2, u) + dive * 8,
          };
        } else if (t < 26.62) {
          // Shot 5A: Sculpted Hero 3/4 orbit showcasing engraved Kraton Sundaland + Borneo forest above!
          const u = smooth(23.08, 26.62, t);
          const sh = t >= 23.18 && t < 23.56 ? Math.exp(-(t - 23.18) * 11) * 0.18 : 0;
          sc = {
            tx: lerp(3.85, 4.15, u) + Math.sin(t * 78) * sh,
            ty: lerp(-1.05, -0.85, u) + Math.cos(t * 68) * sh,
            tz: 0.1,
            dist: lerp(12.8, 11.8, u),
            el: lerp(11, 16, u),
            az: lerp(14, -4, u),
          };
        } else {
          // Shot 5B: High 3/4 X-Ray pass revealing Sesar Meratus & Tarakan with glowing tags!
          const u = smooth(26.62, 29.85, t);
          sc = {
            tx: lerp(4.15, 4.35, u),
            ty: lerp(-0.18, -0.10, u),
            tz: 0.15,
            dist: lerp(11.6, 12.4, u),
            el: lerp(32, 42, u),
            az: lerp(10, -8, u),
          };
        }

        aim({ x: sc.tx, y: sc.ty, z: sc.tz, dist: sc.dist, el: sc.el, az: sc.az, fov: 42 });
        develop(t, new V3(sc.tx, sc.ty, sc.tz), 0.22, '#233f56', 0.45);
      }

      const capText = updateCaption(t, wordsRef);
      return { shot: shotName, caption: capText, isMap };
    };

    window.renderAt(0);
    window.__SCENE_READY__ = true;
  });
}

init().catch((err) => {
  console.error('SCENE INIT ERROR:', err);
  window.__SCENE_ERROR__ = String(err && err.stack || err);
});
