import * as THREE from 'three';
import { buildLabEnvironment, buildModernCar, buildClassicCar, buildSparksPool, buildSpeedStreaks } from './models.js';
import { createShotController } from './shots.js';

async function init() {
  const [cfg, wordsRef] = await Promise.all([
    fetch('./config/config.json').then((r) => r.json()),
    fetch('./config/words_ref.json').then((r) => r.json()),
  ]);

  if (new URLSearchParams(window.location.search).get('safe') === '1') {
    document.getElementById('safe-debug').style.display = 'block';
  }

  const W = cfg.video.width;
  const H = cfg.video.height;
  const canvas = document.getElementById('scene-canvas');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(W, H, false);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  // Bright cool Euro-NCAP studio atmosphere (NO crushed black void!)
  scene.background = new THREE.Color(0x5b7088);
  scene.fog = new THREE.Fog(0x637890, 18, 42);

  const camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 80);

  // Studio 3-point + soft overhead rig lighting
  const hemi = new THREE.HemisphereLight(0xf3f7fc, 0x7b8899, 1.35);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.85);
  keyLight.position.set(7.5, 11.5, 8.5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 36;
  const sd = 9.5;
  keyLight.shadow.camera.left = -sd;
  keyLight.shadow.camera.right = sd;
  keyLight.shadow.camera.top = sd;
  keyLight.shadow.camera.bottom = -sd;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x88dcff, 0.92);
  rimLight.position.set(-8.0, 6.0, -5.5);
  scene.add(rimLight);

  const fillLight = new THREE.DirectionalLight(0xdce8f8, 0.65);
  fillLight.position.set(-5.0, 4.0, 8.0);
  scene.add(fillLight);

  const { bollardGroup } = buildLabEnvironment(scene);
  const modernCar = buildModernCar();
  const classicCar = buildClassicCar();
  scene.add(modernCar.group);
  scene.add(classicCar.group);

  const sparks = buildSparksPool(scene, 42);
  const streaks = buildSpeedStreaks(scene);

  const controller = createShotController({
    scene,
    camera,
    modernCar,
    classicCar,
    sparks,
    streaks,
    bollardGroup,
    cfg,
    wordsRef,
  });

  window.renderAt = (t) => {
    const meta = controller.renderAt(t);
    renderer.render(scene, camera);
    return meta;
  };

  // Pre-warm fonts & first frame
  await document.fonts.ready;
  window.renderAt(0.0);
  window.__SCENE_READY__ = true;
}

init().catch((err) => {
  console.error('SCENE INIT FAILED:', err);
  window.__SCENE_ERROR__ = String(err);
});
