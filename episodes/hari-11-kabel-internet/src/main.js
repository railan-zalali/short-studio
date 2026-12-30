// Hari 11 — Deterministic window.renderAt(t) Cinematography Engine (1080x1920 @ 30fps, 856 frames, Spatial Return Loop!)
import * as THREE from 'three';
import { createCinemaPost } from './postprocess.js';
import { buildAllWorlds } from './worlds.js';

const W = 1080;
const H = 1920;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;
const smooth = (a, b, x) => {
  const u = clamp((x - a) / Math.max(1e-6, b - a));
  return u * u * (3 - 2 * u);
};
const easeOutBack = (x) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const t = clamp(x);
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

// Reusable objects (zero per-frame GC churn!)
const dummy = new THREE.Object3D();
const tmpV = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();

function projectToScreen(vec3, camera) {
  tmpV.copy(vec3).project(camera);
  return {
    x: (tmpV.x * 0.5 + 0.5) * W,
    y: (-tmpV.y * 0.5 + 0.5) * H,
    z: tmpV.z,
  };
}

async function init() {
  const canvasEl = document.getElementById('scene-canvas');
  if (new URLSearchParams(location.search).get('safe') === '1') {
    document.getElementById('safe-debug').classList.add('on');
  }

  const [, cfg, wordsRef, worldData] = await Promise.all([
    document.fonts.ready,
    fetch('./config/config.json').then((r) => r.json()),
    fetch('./config/words_ref.json').then((r) => r.json()),
    fetch('./data/world.json').then((r) => r.json()),
  ]);

  const renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // ACES + sRGB handled cleanly in postprocess!

  const post = createCinemaPost(renderer, W, H);
  const camera = new THREE.PerspectiveCamera(48, W / H, 0.1, 160);
  const scene = new THREE.Scene();

  const worlds = await buildAllWorlds(worldData);
  scene.add(worlds.space.group, worlds.ocean.group, worlds.macro.group, worlds.palapa.group);

  // DOM refs
  const whipEl = document.getElementById('whip-overlay');
  const flashEl = document.getElementById('impact-flash');
  const refractVig = document.getElementById('refraction-vignette');
  const hudChip = document.getElementById('hud-chip');
  const hudText = document.getElementById('hud-chip-text');
  const satSlashSvg = document.getElementById('sat-slash-svg');
  const slashA = document.getElementById('slash-a');
  const slashB = document.getElementById('slash-b');
  const pctCard = document.getElementById('pct-card');
  const pctNum = document.getElementById('pct-num');
  const raceCard = document.getElementById('race-card');
  const rcSatBar = document.getElementById('rc-sat-bar');
  const rcFibBar = document.getElementById('rc-fib-bar');
  const rcSatMs = document.getElementById('rc-sat-ms');
  const rcFibMs = document.getElementById('rc-fib-ms');
  const calCard = document.getElementById('caliper-card');
  const calNum = document.getElementById('cal-num');
  const bdLayer = document.getElementById('breakdown-layer');
  const bdSvg = document.getElementById('breakdown-svg');
  const bdPills = [0, 1, 2, 3, 4, 5].map((i) => document.getElementById(`bd-${i}`));
  const hairCard = document.getElementById('hair-card');
  const hairLblFiber = document.getElementById('hair-lbl-fiber');
  const hairLblHair = document.getElementById('hair-lbl-hair');
  const palapaCard = document.getElementById('palapa-card');
  const loopCta = document.getElementById('loop-cta-card');
  const capEl = document.getElementById('caption');

  let lastCapIdx = -999;

  function updateCaption(t) {
    let idx = -1;
    for (let i = 0; i < wordsRef.captions.length; i++) {
      const c = wordsRef.captions[i];
      if (t >= c.start && t <= c.end) {
        idx = i;
        break;
      }
    }
    // Hard seam safety: force zero caption >= 28.26s (0.273s before seam!)
    if (idx < 0 || t >= 28.26) {
      capEl.style.opacity = '0';
      if (lastCapIdx !== -1) {
        capEl.innerHTML = '';
        lastCapIdx = -1;
      }
      return '';
    }
    const c = wordsRef.captions[idx];
    if (idx !== lastCapIdx) {
      capEl.innerHTML = c.tokens.map((tk) => `<span class="tk-${tk.c || 'white'}">${tk.t}</span>`).join(' ');
      lastCapIdx = idx;
    }
    const dtIn = t - c.start;
    const sc = dtIn < 0.11 ? lerp(0.86, 1.05, smooth(0, 0.08, dtIn)) - (dtIn > 0.08 ? lerp(0, 0.05, (dtIn - 0.08) / 0.03) : 0) : 1.0;
    const fadeOut = c.end - t < 0.06 ? clamp((c.end - t) / 0.06) : 1.0;
    capEl.style.transform = `scale(${sc.toFixed(3)})`;
    capEl.style.opacity = String(fadeOut);
    return c.tokens.map((x) => x.t).join(' ');
  }

  function showOnly(key) {
    worlds.space.group.visible = key === 'space';
    worlds.ocean.group.visible = key === 'ocean';
    worlds.macro.group.visible = key === 'macro';
    worlds.palapa.group.visible = key === 'palapa';
    // Exponential underwater fog dissolves harsh seabed horizon lines into luminous ocean depth!
    if (key === 'ocean') scene.fog = new THREE.FogExp2('#072c44', 0.036);
    else if (key === 'macro') scene.fog = new THREE.FogExp2('#06243a', 0.044);
    else scene.fog = null;
  }

  function setHud(show, text = '', cls = '') {
    hudChip.style.opacity = show ? '1' : '0';
    if (show) {
      hudText.textContent = text;
      hudChip.className = 'status-chip' + (cls ? ' ' + cls : '');
    }
  }

  function updateSpacePackets(t) {
    const sp = worlds.space;
    sp.globeArcCurves.forEach((curve, i) => {
      for (let k = 0; k < 2; k++) {
        const u = (t * (0.42 + (i % 3) * 0.12) + i * 0.19 + k * 0.5) % 1.0;
        curve.getPointAt(u, tmpV);
        dummy.position.copy(tmpV);
        dummy.scale.setScalar(0.9 + 0.35 * Math.sin(t * 9 + i));
        dummy.updateMatrix();
        sp.globePacketMesh.setMatrixAt(i * 2 + k, dummy.matrix);
      }
    });
    sp.globePacketMesh.instanceMatrix.needsUpdate = true;
    sp.cloudMesh.rotation.y = t * 0.015;
    sp.earthPivot.rotation.y = -2.52 + t * 0.012;
  }

  function updateOceanAmbient(t) {
    const oc = worlds.ocean;
    oc.waterSurfaceMat.uniforms.uTime.value = t;
    oc.godRays.forEach((m) => { m.uniforms.uTime.value = t; });
    oc.causticsTex.offset.set(Math.sin(t * 0.18) * 0.25, t * 0.09);

    oc.snowSeeds.forEach((s, i) => {
      const y = ((s.y - t * s.v) % 12 + 12) % 12 + 0.2;
      const x = s.x + Math.sin(t * 0.6 + s.p) * 0.35;
      dummy.position.set(x, y, s.z);
      dummy.scale.setScalar(s.s);
      dummy.updateMatrix();
      oc.snowInst.setMatrixAt(i, dummy.matrix);
    });
    oc.snowInst.instanceMatrix.needsUpdate = true;

    oc.bubbleSeeds.forEach((b, i) => {
      const y = ((b.y + t * b.v) % 10.5) + 0.2;
      const x = b.x + Math.sin(t * 1.4 + b.p) * 0.28;
      dummy.position.set(x, y, b.z);
      dummy.scale.setScalar(b.s * (0.7 + 0.3 * Math.sin(t * 3 + b.p)));
      dummy.updateMatrix();
      oc.bubbleInst.setMatrixAt(i, dummy.matrix);
    });
    oc.bubbleInst.instanceMatrix.needsUpdate = true;

    oc.trunkCurves.forEach((curve, cIdx) => {
      for (let k = 0; k < 8; k++) {
        const u = ((t * (0.28 + cIdx * 0.06) + k / 8 + cIdx * 0.13) % 1.0);
        curve.getPointAt(u, tmpV);
        dummy.position.copy(tmpV);
        dummy.position.y += 0.02;
        dummy.scale.setScalar(cIdx === 1 ? 1.15 : 0.85);
        dummy.updateMatrix();
        oc.trunkPktInst.setMatrixAt(cIdx * 8 + k, dummy.matrix);
      }
    });
    oc.trunkPktInst.instanceMatrix.needsUpdate = true;
    const pulse = 0.78 + 0.35 * Math.sin(t * 8.0);
    oc.podLight.intensity = 3.8 * pulse;
    oc.podGlow.scale.set(1.65 * pulse, 1.65 * pulse, 1);
  }

  function updateMacroAmbient(t) {
    const mc = worlds.macro;
    mc.mCaustic.material.map.offset.set(t * 0.06, Math.cos(t * 0.22) * 0.18);
    mc.mRayMat.uniforms.uTime.value = t;
    mc.mDustSeeds.forEach((s, i) => {
      dummy.position.set(s.x + Math.sin(t * 0.4 + s.p) * 0.3, s.y + Math.cos(t * 0.3 + s.p) * 0.22, s.z);
      dummy.scale.setScalar(s.s);
      dummy.updateMatrix();
      mc.mDustInst.setMatrixAt(i, dummy.matrix);
    });
    mc.mDustInst.instanceMatrix.needsUpdate = true;
  }

  function renderAt(tRaw) {
    const DURATION = cfg.video.duration;
    const t = clamp(tRaw, 0, DURATION);

    // Reset overlays every frame (pure deterministic function of t!)
    whipEl.style.opacity = '0';
    flashEl.style.opacity = '0';
    refractVig.style.opacity = '0';
    satSlashSvg.style.opacity = '0';
    pctCard.style.opacity = '0';
    raceCard.style.opacity = '0';
    calCard.style.opacity = '0';
    bdLayer.style.opacity = '0';
    hairCard.style.opacity = '0';
    hairLblFiber.style.opacity = '0';
    hairLblHair.style.opacity = '0';
    palapaCard.style.opacity = '0';
    loopCta.style.opacity = '0';
    bdSvg.innerHTML = '';

    // Hide macro sub-groups by default
    worlds.macro.raceGroup.visible = false;
    worlds.macro.pipeMythGroup.visible = false;
    worlds.macro.caliperGroup.visible = false;
    worlds.macro.breakdownGroup.visible = false;
    worlds.macro.hairGroup.visible = false;

    // Brief kinetic whip overlays on hard transitions (zero dip-to-black!)
    for (const wt of cfg.whipCuts) {
      const dt = Math.abs(t - wt);
      if (dt < 0.08) {
        whipEl.style.opacity = String((1 - dt / 0.08) * 0.65);
      }
    }

    let shotId = '';
    let postOpts = {
      focusDist: 10,
      focusRange: 5,
      dofAmount: 0.35,
      bloomStrength: 0.56,
      bloomThreshold: 0.68,
      waterRefract: 0.0,
      time: t,
      exposure: 1.08,
      warmth: 0.0,
      clearColor: '#071a2d',
    };

    // Frame 0 exact baseline pose (used by BOTH t=0 and Loop Return t -> DURATION!)
    const f0CamPos = new THREE.Vector3(0.4, 3.6, 15.8);
    const f0Look = new THREE.Vector3(0.0, 0.9, 0.0);
    const f0SatPos = new THREE.Vector3(0.2, 4.9, 5.2);

    // =======================================================================
    // SHOT 1A — ORBIT EARTH + GEO SATELLITE RED-X SLASH (0.00 -> 2.68s)
    // =======================================================================
    if (t < 2.68) {
      shotId = 's01a_orbit_hook';
      showOnly('space');
      updateSpacePackets(t);

      const plunge = smooth(1.88, 2.68, t);
      const driftX = Math.sin(t * 0.9) * 0.25;
      camera.fov = lerp(48, 62, plunge);
      camera.position.set(
        lerp(f0CamPos.x + driftX, 0.2, plunge),
        lerp(f0CamPos.y, 1.4, plunge),
        lerp(f0CamPos.z - t * 0.35, 8.6, plunge)
      );
      camera.lookAt(lerp(f0Look.x, 0.0, plunge), lerp(f0Look.y, 0.0, plunge), 0);
      camera.updateProjectionMatrix();

      const sp = worlds.space;
      sp.satGroup.visible = true;
      sp.satGroup.scale.setScalar(1.0);
      sp.satBeamLine.visible = false;
      sp.satGroup.position.set(f0SatPos.x, f0SatPos.y + Math.sin(t * 1.8) * 0.14, f0SatPos.z);
      sp.satGroup.rotation.set(0.28 + Math.sin(t * 1.2) * 0.04, -0.35 + t * 0.18, -0.18);
      sp.satBeacon.material.opacity = 0.6 + 0.4 * Math.sin(t * 12);

      // Slow red radio waves descending toward Earth
      sp.satWaves.forEach((ring, i) => {
        const cyc = ((t * 0.85 + i / sp.satWaves.length) % 1.0);
        ring.visible = t < 1.95;
        ring.position.set(sp.satGroup.position.x, sp.satGroup.position.y - 0.8 - cyc * 3.1, sp.satGroup.position.z - cyc * 1.6);
        ring.scale.setScalar(0.55 + cyc * 1.45);
        ring.material.opacity = (1 - cyc) * 0.85 * (t > 1.05 ? 0.35 : 1.0);
      });

      // Red X slash centered directly on satellite dish!
      if (t >= 1.00 && t < 2.25) {
        const u = clamp((t - 1.00) / 0.22);
        const sc = easeOutBack(u);
        satSlashSvg.style.opacity = String(u < 1 ? 1 : 1 - smooth(1.85, 2.25, t));
        document.getElementById('sat-slash-g').setAttribute('transform', `translate(530 435) scale(${sc.toFixed(3)})`);
        slashA.style.opacity = u > 0 ? '1' : '0';
        slashB.style.opacity = u > 0.35 ? '1' : '0';
      }

      setHud(true, 'ORBIT GEO · 35.786 KM', t >= 1.05 ? 'red' : '');
      postOpts.focusDist = 11.2;
      postOpts.dofAmount = 0.32;
      postOpts.bloomStrength = 0.68;
      postOpts.clearColor = '#061529';
    }

    // =======================================================================
    // SHOT 1B — GLSL WATER SURFACE REFRACTION DIVE (2.68 -> 4.90s)
    // =======================================================================
    else if (t < 4.90) {
      shotId = 's01b_surface_dive';
      showOnly('ocean');
      updateOceanAmbient(t);

      const u = (t - 2.68) / (4.90 - 2.68);
      camera.fov = 54;
      // Plunge right THROUGH animated Snell water surface (y = 10.2) down into deep luminous blue!
      camera.position.set(
        Math.sin(u * 2.2) * 1.1,
        lerp(13.2, 2.8, Math.pow(u, 0.72)),
        lerp(9.5, 4.8, u)
      );
      camera.lookAt(0, lerp(7.0, 0.8, u), -4.5);
      camera.updateProjectionMatrix();

      // Peak water refraction distortion right around piercing surface (t ~ 2.86s!)
      const pierceDist = Math.abs(t - 2.86);
      postOpts.waterRefract = pierceDist < 0.55 ? lerp(1.0, 0.28, pierceDist / 0.55) : 0.26;
      refractVig.style.opacity = String(0.55 + (pierceDist < 0.4 ? 0.35 : 0));
      if (pierceDist < 0.14) flashEl.style.opacity = String((1 - pierceDist / 0.14) * 0.42);

      // Animated 99% Hero Metric Card
      const cardIn = smooth(2.85, 3.15, t);
      pctCard.style.opacity = String(cardIn);
      pctNum.textContent = String(Math.round(lerp(0, 99, smooth(2.85, 3.65, t))));
      setHud(true, '99% DATA ANTARBENUA', 'cyan');

      postOpts.focusDist = 7.5;
      postOpts.dofAmount = 0.42;
      postOpts.bloomStrength = 0.62;
      postOpts.clearColor = '#093450';
    }

    // =======================================================================
    // SHOT 2 — ABYSSAL TRUNK TRACKING + OPTICAL REPEATER (4.90 -> 8.05s)
    // =======================================================================
    else if (t < 8.05) {
      shotId = 's02_abyss_trunk';
      showOnly('ocean');
      updateOceanAmbient(t);

      const u = (t - 4.90) / (8.05 - 4.90);
      camera.fov = 48;
      // Low sweeping tracking shot gliding past optical repeater pod
      const camZ = lerp(9.4, -3.6, u);
      camera.position.set(
        Math.sin(u * Math.PI) * 1.65 - 0.3,
        1.55 + Math.cos(u * Math.PI * 2) * 0.25,
        camZ
      );
      camera.lookAt(0.0, 0.32, camZ - 5.2);
      camera.updateProjectionMatrix();

      setHud(true, 'DASAR SAMUDRA · -4.000 M', 'gold');
      postOpts.waterRefract = 0.18;
      refractVig.style.opacity = '0.32';
      postOpts.focusDist = 5.4;
      postOpts.dofAmount = 0.48;
      postOpts.bloomStrength = 0.68;
      postOpts.clearColor = '#082c42';
    }

    // =======================================================================
    // SHOT 3A — ORBITAL PROFILE: SATELIT TERLALU JAUH (8.05 -> 9.80s)
    // =======================================================================
    else if (t < 9.80) {
      shotId = 's03a_sat_orbit';
      showOnly('space');
      updateSpacePackets(t);

      const u = (t - 8.05) / (9.80 - 8.05);
      const sp = worlds.space;
      sp.satGroup.visible = true;
      sp.satBeamLine.visible = true;

      camera.fov = 48;
      camera.position.set(lerp(-1.4, 1.1, u), lerp(6.2, 6.8, u), lerp(24.6, 22.8, u));
      camera.lookAt(0.0, 6.7, 0.0);
      camera.updateProjectionMatrix();

      sp.satGroup.position.set(0.0, 9.2 + Math.sin(t * 2) * 0.14, 0.0);
      sp.satGroup.scale.setScalar(0.84);
      sp.satGroup.rotation.set(0.24, -0.35 + u * 0.25, 0.06);

      // Slow red latency beam stretching from Earth up to GEO Satellite
      const pA = new THREE.Vector3(0.0, 5.7, 1.6);
      const pB = sp.satGroup.position.clone().add(new THREE.Vector3(0, -0.65, 0));
      const len = pA.distanceTo(pB);
      sp.satBeamLine.position.copy(pA).add(pB).multiplyScalar(0.5);
      sp.satBeamLine.scale.set(1, len, 1);
      sp.satBeamLine.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pB.clone().sub(pA).normalize());
      sp.satWaves.forEach((ring, i) => {
        const cyc = ((t * 0.55 + i / sp.satWaves.length) % 1.0);
        ring.visible = true;
        ring.position.lerpVectors(pA, pB, cyc);
        ring.scale.setScalar(0.55);
        ring.material.opacity = 0.85 * Math.sin(Math.PI * cyc);
      });

      // Race Card animates GEO satellite dragging slowly
      raceCard.style.opacity = String(smooth(8.12, 8.35, t));
      rcSatBar.style.width = `${lerp(8, 86, smooth(8.2, 9.75, t)).toFixed(1)}%`;
      rcFibBar.style.width = '4%';
      rcSatMs.textContent = `~${Math.round(lerp(120, 600, smooth(8.2, 9.7, t)))} ms`;
      rcFibMs.textContent = 'siap...';
      setHud(true, 'ORBIT GEO · 35.786 KM', 'red');

      postOpts.focusDist = 14.5;
      postOpts.dofAmount = 0.28;
      postOpts.bloomStrength = 0.65;
      postOpts.clearColor = '#061529';
    }

    // =======================================================================
    // SHOT 3B — MACRO GLASS WAVEGUIDE LASER RACE (9.80 -> 13.18s)
    // =======================================================================
    else if (t < 13.18) {
      shotId = 's03b_fiber_race';
      showOnly('macro');
      updateMacroAmbient(t);

      const mc = worlds.macro;
      mc.raceGroup.visible = true;
      mc.laserStreamMat.uniforms.uTime.value = t;

      const u = (t - 9.80) / (13.18 - 9.80);
      const px = lerp(-4.8, 4.8, (t * 1.15) % 1.0);
      mc.racePhoton.position.set(px, 0, 0);
      mc.raceLight.position.set(px, 0.3, 0.8);

      camera.fov = 44;
      camera.position.set(lerp(-3.2, 3.0, u), 0.8 + Math.sin(u * Math.PI) * 0.65, lerp(5.4, 4.3, u));
      camera.lookAt(lerp(-0.4, 0.6, u), 0.1, 0);
      camera.updateProjectionMatrix();

      // Latency Race Card: fiber BLASTS past!
      raceCard.style.opacity = '1';
      rcSatBar.style.width = '94%';
      rcFibBar.style.width = `${lerp(12, 22, smooth(10.0, 11.4, t)).toFixed(1)}%`;
      rcSatMs.textContent = '~600 ms (lambat)';
      rcFibMs.textContent = '~60 ms (kilat!)';
      setHud(true, 'PULSA LASER · ~200.000 KM/DTK', 'cyan');

      postOpts.waterRefract = 0.08;
      postOpts.focusDist = 4.9;
      postOpts.dofAmount = 0.42;
      postOpts.bloomStrength = 0.56;
      postOpts.bloomThreshold = 0.78;
      postOpts.clearColor = '#07243a';
    }

    // =======================================================================
    // SHOT 4 — ABYSSAL -4.000M: GIANT PIPE MYTH DISSOLVES (13.18 -> 16.32s)
    // =======================================================================
    else if (t < 16.32) {
      shotId = 's04_pipe_myth';
      showOnly('macro');
      updateMacroAmbient(t);

      const mc = worlds.macro;
      mc.pipeMythGroup.visible = true;

      const u = (t - 13.18) / (16.32 - 13.18);
      const dissolve = smooth(14.95, 15.85, t);
      mc.giantPipe.visible = dissolve < 0.99;
      mc.giantPipeWire.visible = dissolve < 0.99;
      mc.pipeRingL.visible = dissolve < 0.99;
      mc.pipeRingR.visible = dissolve < 0.99;
      mc.giantPipe.material.opacity = (1 - dissolve) * 0.30;
      mc.giantPipeWire.material.opacity = (1 - dissolve) * 0.44;
      mc.pipeRingL.material.opacity = (1 - dissolve) * 0.88;
      mc.pipeRingR.material.opacity = (1 - dissolve) * 0.88;

      // Exploding shatter shards from giant ghost pipe!
      mc.shardInst.visible = dissolve > 0.02 && dissolve < 0.98;
      mc.shardSeeds.forEach((s, i) => {
        const rr = s.r0 + dissolve * s.vr;
        dummy.position.set(
          s.x + dissolve * (s.x * 0.25),
          Math.sin(s.a) * rr + dissolve * s.vy,
          Math.cos(s.a) * rr
        );
        dummy.rotation.set(s.spin * dissolve, s.spin * dissolve * 0.7, 0);
        dummy.scale.setScalar((1 - dissolve) * 1.15);
        dummy.updateMatrix();
        mc.shardInst.setMatrixAt(i, dummy.matrix);
      });
      mc.shardInst.instanceMatrix.needsUpdate = true;

      camera.fov = 48;
      // Elevated 3/4 oblique view reveals BOTH round hollow ends of the giant Ø 30 cm pipe!
      camera.position.set(lerp(5.8, 3.2, u), lerp(2.4, 1.35, u), lerp(10.8, 8.8, u));
      camera.lookAt(0.0, 0.0, 0.0);
      camera.updateProjectionMatrix();

      setHud(true, dissolve > 0.35 ? 'BUKAN PIPA RAKSASA!' : 'MITOS: PIPA Ø 30 CM?', dissolve > 0.35 ? 'cyan' : 'red');
      postOpts.waterRefract = 0.14;
      refractVig.style.opacity = '0.26';
      postOpts.focusDist = 10.6;
      postOpts.dofAmount = 0.32;
      postOpts.bloomStrength = 0.56;
      postOpts.clearColor = '#082a42';
    }

    // =======================================================================
    // SHOT 5A — GARDEN HOSE vs 17 MM CABLE + DIGITAL CALIPER (16.32 -> 18.65s)
    // =======================================================================
    else if (t < 18.65) {
      shotId = 's05a_caliper_hose';
      showOnly('macro');
      updateMacroAmbient(t);

      const mc = worlds.macro;
      mc.caliperGroup.visible = true;
      const u = (t - 16.32) / (18.65 - 16.32);

      // Caliper top jaw slides smoothly down WITHOUT clipping hose above (y = +1.38)!
      const clampU = smooth(16.75, 17.52, t);
      mc.calJawGroup.position.y = lerp(0.55, 0.0, clampU);

      camera.fov = 48;
      camera.position.set(lerp(2.4, 1.0, u), lerp(0.85, 0.35, u), lerp(8.8, 7.6, u));
      camera.lookAt(0.35, 0.32, 0.0);
      camera.updateProjectionMatrix();

      // Synchronize BOTH HUD readout AND diegetic caliper LCD screen to 32.0 -> 17.0 mm!
      calCard.style.opacity = String(smooth(16.45, 16.70, t));
      const mmVal = lerp(32.0, 17.0, clampU);
      calNum.textContent = mmVal.toFixed(1).replace('.', ',');
      mc.drawCaliperLcd(mmVal.toFixed(1));
      setHud(true, 'SETIPIS SELANG TAMAN · 17 MM', 'gold');

      // Micro charge pulse right before vacuum!
      if (t >= 18.50) {
        const pre = (t - 18.50) / 0.15;
        postOpts.bloomStrength = lerp(0.54, 0.88, pre);
      }

      postOpts.waterRefract = 0.10;
      postOpts.focusDist = 7.9;
      postOpts.dofAmount = 0.34;
      postOpts.clearColor = '#07283e';
    }

    // =======================================================================
    // SHOT 5B — VACUUM (100ms) -> HITSTOP (90ms) -> 6-LAYER /breakdown (18.65 -> 21.85s)
    // =======================================================================
    else if (t < 21.85) {
      shotId = 's05b_breakdown_6';
      showOnly('macro');
      updateMacroAmbient(t);

      const mc = worlds.macro;
      mc.breakdownGroup.visible = true;
      mc.copperArcMat.uniforms.uTime.value = t;
      mc.bdLaserMat.uniforms.uTime.value = t;

      // Phase 1: Vacuum beat charge (18.65 -> 18.75s)
      // Phase 2: Hitstop impact freeze-frame flash (18.75 -> 18.84s)
      // Phase 3: Explosive 6-layer vertical separation!
      let expU = 0;
      if (t < 18.75) {
        expU = 0.03 * smooth(18.65, 18.75, t);
        postOpts.exposure = lerp(1.08, 0.94, smooth(18.65, 18.75, t));
      } else if (t < 18.84) {
        expU = 0.18;
        flashEl.style.opacity = String((1 - (t - 18.75) / 0.09) * 0.72);
        postOpts.exposure = 1.24;
        postOpts.bloomStrength = 0.95;
      } else {
        expU = easeOutBack(smooth(18.84, 19.65, t));
        postOpts.exposure = lerp(1.22, 1.08, smooth(18.84, 19.35, t));
        postOpts.bloomStrength = lerp(0.92, 0.68, smooth(18.84, 19.6, t));
      }

      const copperGlow = smooth(19.25, 19.85, t);
      mc.copperArcMat.uniforms.uIntensity.value = copperGlow * 1.15;
      mc.copperLight.intensity = copperGlow * 5.2;

      // Smoothly fan out all 6 layers vertically with gentle living rotation
      mc.bdLayers.forEach((m, i) => {
        m.position.y = mc.bdRestY[i] * expU;
        m.rotation.y = (t - 18.8) * (i % 2 === 0 ? 0.35 : -0.42);
      });
      mc.breakdownGroup.rotation.set(0.14, -0.35 + Math.sin((t - 18.8) * 0.8) * 0.16, -0.06);

      camera.fov = 48;
      const pushU = smooth(18.75, 21.85, t);
      camera.position.set(lerp(-0.2, 0.15, pushU), lerp(0.35, 0.05, pushU), lerp(11.6, 10.6, pushU));
      camera.lookAt(0.18, 0.15, 0.0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);
      mc.breakdownGroup.updateMatrixWorld(true);

      // Draw crisp SVG leader lines dynamically from pill DOM bounds straight into exact 3D layer!
      if (t >= 19.00) {
        bdLayer.style.opacity = '1';
        const svgLines = [];
        const stageRect = document.getElementById('stage').getBoundingClientRect();
        bdPills.forEach((pill, i) => {
          const appear = smooth(19.00 + i * 0.15, 19.22 + i * 0.15, t);
          pill.style.opacity = String(appear);
          if (appear < 0.05) return;

          mc.bdLayers[i].getWorldPosition(tmpV2);
          const sc = projectToScreen(tmpV2, camera);
          const pr = pill.getBoundingClientRect();
          const pRight = pr.right - stageRect.left;
          const pMidY = (pr.top + pr.bottom) * 0.5 - stageRect.top;
          const lineCols = ['#38E8FF', '#FFD147', '#FF4B4B', '#38E8FF', '#FFD147', '#38E8FF'];
          const col = lineCols[i];
          const elbowX = pRight + Math.min(46, Math.max(18, (sc.x - pRight) * 0.42));
          svgLines.push(
            `<polyline points="${pRight.toFixed(1)},${pMidY.toFixed(1)} ${elbowX.toFixed(1)},${pMidY.toFixed(1)} ${sc.x.toFixed(1)},${sc.y.toFixed(1)}" fill="none" stroke="${col}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" opacity="${(appear * 0.94).toFixed(2)}"/>` +
            `<circle cx="${sc.x.toFixed(1)}" cy="${sc.y.toFixed(1)}" r="7.5" fill="${col}" stroke="#FFFFFF" stroke-width="2.5" opacity="${appear.toFixed(2)}"/>`
          );
        });
        bdSvg.innerHTML = svgLines.join('');
      }

      setHud(true, 'BEDAH 6 LAPIS KABEL · 10.000 V DC', copperGlow > 0.3 ? 'red' : 'cyan');
      postOpts.focusDist = 10.8;
      postOpts.dofAmount = 0.28;
      postOpts.clearColor = '#072236';
    }

    // =======================================================================
    // SHOT 5C — ECU 125 µm SILICA GLASS FIBER vs HUMAN HAIR (21.85 -> 24.32s)
    // =======================================================================
    else if (t < 24.32) {
      shotId = 's05c_hair_macro';
      showOnly('macro');
      updateMacroAmbient(t);

      const mc = worlds.macro;
      mc.hairGroup.visible = true;
      mc.hLaserMat.uniforms.uTime.value = t;
      const hx = lerp(-3.6, 3.6, (t * 0.95) % 1.0);
      mc.hSpark.position.set(hx, 0.56, 0.28);

      const u = (t - 21.85) / (24.32 - 21.85);
      camera.fov = 42;
      camera.position.set(lerp(-1.4, 1.4, u), lerp(0.55, 0.15, u), lerp(4.8, 3.85, u));
      camera.lookAt(0, 0.0, 0);
      camera.updateProjectionMatrix();

      const hairOp = smooth(21.95, 22.25, t);
      hairCard.style.opacity = String(hairOp);
      hairLblFiber.style.opacity = String(hairOp);
      hairLblHair.style.opacity = String(hairOp);
      setHud(true, 'SKALA MIKRO · SETIPIS RAMBUT', 'cyan');

      postOpts.waterRefract = 0.06;
      postOpts.focusDist = 4.3;
      postOpts.dofAmount = 0.42;
      postOpts.bloomStrength = 0.58;
      postOpts.bloomThreshold = 0.78;
      postOpts.clearColor = '#072438';
    }

    // =======================================================================
    // SHOT 6 — /vox 3D INDONESIA ARCHIPELAGO + PALAPA RING (24.32 -> 27.18s)
    // =======================================================================
    else if (t < 27.18) {
      shotId = 's06_palapa_ring';
      showOnly('palapa');

      const pl = worlds.palapa;
      const u = (t - 24.32) / (27.18 - 24.32);

      // Ignite West -> Central -> East Palapa Ring optical arcs!
      pl.palapaTubes.forEach((tube, i) => {
        const startU = (i / pl.palapaTubes.length) * 0.55;
        const glow = smooth(startU, startU + 0.18, u);
        tube.visible = glow > 0.02;
        tube.material.opacity = glow * 0.95;
      });
      pl.palapaCurves.forEach((curve, i) => {
        const pu = ((t * 0.72 + i * 0.17) % 1.0);
        curve.getPointAt(pu, tmpV);
        dummy.position.copy(tmpV);
        dummy.scale.setScalar(u > (i / 15) * 0.55 ? 1.15 : 0.0);
        dummy.updateMatrix();
        pl.prPktInst.setMatrixAt(i, dummy.matrix);
      });
      pl.prPktInst.instanceMatrix.needsUpdate = true;

      camera.fov = 53;
      camera.position.set(lerp(-0.3, 0.2, u), lerp(21.4, 19.0, u), lerp(16.6, 14.4, u));
      camera.lookAt(0.0, 0.0, 0.2);
      camera.updateProjectionMatrix();

      palapaCard.style.opacity = String(smooth(24.42, 24.75, t));
      setHud(true, 'SKKL & PALAPA RING NUSANTARA', 'gold');

      // Show Visual CTA Card cleanly inside safe area starting at 24.75s (legend stays right below!)
      if (t >= 24.75) {
        setHud(false);
        loopCta.style.opacity = String(smooth(24.75, 25.00, t));
      }

      postOpts.focusDist = 20.0;
      postOpts.dofAmount = 0.16;
      postOpts.bloomStrength = 0.62;
      postOpts.warmth = 0.38;
      postOpts.clearColor = '#0b2d47';
    }

    // =======================================================================
    // SHOT 7 — SPATIAL RETURN INFINITE LOOP (27.18 -> 28.533333s)
    // Seamless pull-back back into exact Frame 0 Earth + Satellite orbit (v ≠ 0)!
    // =======================================================================
    else {
      shotId = 's07_loop_return';
      showOnly('space');
      updateSpacePackets(t - DURATION); // matches t=0 packet wrap seamlessly!

      const u = (t - 27.18) / (DURATION - 27.18);
      // Cubic ease smoothly arrives at Frame 0 coordinates while KEEPING slight velocity v ≠ 0!
      const k = smooth(0, 1, u);
      camera.fov = lerp(52, 48, k);
      camera.position.set(
        lerp(-0.8, f0CamPos.x, k),
        lerp(1.4, f0CamPos.y, k),
        lerp(10.8, f0CamPos.z, k)
      );
      camera.lookAt(lerp(0.0, f0Look.x, k), lerp(0.2, f0Look.y, k), 0);
      camera.updateProjectionMatrix();

      const sp = worlds.space;
      sp.satGroup.visible = true;
      sp.satGroup.scale.setScalar(1.0);
      sp.satBeamLine.visible = false;
      sp.satGroup.position.set(f0SatPos.x, lerp(f0SatPos.y + 1.8, f0SatPos.y, k), f0SatPos.z);
      sp.satGroup.rotation.set(lerp(0.15, 0.28, k), lerp(-0.85, -0.35, k), -0.18);
      sp.satWaves.forEach((ring, i) => {
        const cyc = (((t - DURATION) * 0.85 + i / sp.satWaves.length) % 1.0 + 1.0) % 1.0;
        ring.visible = true;
        ring.position.set(sp.satGroup.position.x, sp.satGroup.position.y - 0.8 - cyc * 3.1, sp.satGroup.position.z - cyc * 1.6);
        ring.scale.setScalar(0.55 + cyc * 1.45);
        ring.material.opacity = (1 - cyc) * 0.85 * k;
      });

      // Visual CTA Card finishes fade-out cleanly at 28.02s (0.513s BEFORE seam!)
      const ctaOp = 1 - smooth(27.65, 28.02, t);
      loopCta.style.opacity = String(ctaOp);
      setHud(false);

      postOpts.focusDist = 11.2;
      postOpts.dofAmount = 0.32;
      postOpts.bloomStrength = 0.68;
      postOpts.clearColor = '#061529';
    }

    const capText = updateCaption(t);
    post.render(scene, camera, postOpts);
    return { t, shot: shotId, caption: capText };
  }

  window.renderAt = renderAt;
  window.__CFG__ = cfg;
  renderAt(0.0);
  window.__SCENE_READY__ = true;
}

init().catch((err) => {
  console.error('SCENE INIT FAILED:', err);
  window.__SCENE_ERROR__ = String(err);
});
