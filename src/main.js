import { createShortScene } from './scene.js';
import { DURATION, FPS, SAFE_AREA, TOTAL_FRAMES, VIDEO_HEIGHT, VIDEO_WIDTH, clamp } from './timeline.js';

const params = new URLSearchParams(window.location.search);
const isRenderMode = params.get('render') === '1';

if (isRenderMode) {
  document.body.classList.add('render-mode');
}

// Keep CSS safe-area guide and HUD inset synced to the single source of truth in timeline.js
const rootStyle = document.documentElement.style;
rootStyle.setProperty('--safe-top', `${SAFE_AREA.top * 100}%`);
rootStyle.setProperty('--safe-right', `${SAFE_AREA.right * 100}%`);
rootStyle.setProperty('--safe-bottom', `${SAFE_AREA.bottom * 100}%`);
rootStyle.setProperty('--safe-left', `${SAFE_AREA.left * 100}%`);

const fmtMargin = (side, frac, dim) =>
  `${side} ${Math.round(frac * 100)}% · ${Math.round(dim * frac)}px`;
const safeLabelTop = document.getElementById('safe-label-top');
const safeLabelBottom = document.getElementById('safe-label-bottom');
const safeLabelLeft = document.getElementById('safe-label-left');
const safeLabelRight = document.getElementById('safe-label-right');
if (safeLabelTop) safeLabelTop.textContent = fmtMargin('TOP', SAFE_AREA.top, VIDEO_HEIGHT);
if (safeLabelBottom) safeLabelBottom.textContent = fmtMargin('BOTTOM', SAFE_AREA.bottom, VIDEO_HEIGHT);
if (safeLabelLeft) safeLabelLeft.textContent = fmtMargin('LEFT', SAFE_AREA.left, VIDEO_WIDTH);
if (safeLabelRight) safeLabelRight.textContent = fmtMargin('RIGHT', SAFE_AREA.right, VIDEO_WIDTH);

const safeParam = params.get('safe');
let showSafeGuide = safeParam === '1' ? true : safeParam === '0' ? false : !isRenderMode;
function syncSafeGuide() {
  document.body.classList.toggle('show-safe', showSafeGuide);
  document.body.classList.toggle('hide-safe', !showSafeGuide);
  const btnSafe = document.getElementById('btn-safe');
  if (btnSafe) {
    btnSafe.classList.toggle('is-active', showSafeGuide);
    btnSafe.textContent = showSafeGuide ? 'Safe Area' : 'Show Safe';
  }
}
syncSafeGuide();

const canvas = document.getElementById('scene-canvas');
const hudElements = {
  kicker: document.getElementById('hud-kicker'),
  headline: document.getElementById('hud-headline'),
  rule: document.getElementById('hud-rule'),
  pills: document.getElementById('hud-pills'),
  rankBar: document.getElementById('hud-rank'),
  cta: document.getElementById('hud-cta'),
  stageBadge: document.getElementById('hud-stage'),
  progressFill: document.getElementById('hud-progress'),
  slowmoFrame: document.getElementById('slowmo-frame'),
  flashLayer: document.getElementById('flash-layer'),
};

const width = VIDEO_WIDTH;
const height = VIDEO_HEIGHT;
const sceneApi = createShortScene(canvas, { width, height, hudElements });

// Public timeline metadata & deterministic render function used by scripts/render.mjs
window.__TIMELINE__ = {
  fps: FPS,
  duration: DURATION,
  totalFrames: TOTAL_FRAMES,
  width: VIDEO_WIDTH,
  height: VIDEO_HEIGHT,
};

const btnPlay = document.getElementById('btn-play');
const btnRestart = document.getElementById('btn-restart');
const btnSafe = document.getElementById('btn-safe');
const scrubber = document.getElementById('scrubber');
const timecode = document.getElementById('timecode');
scrubber.max = String(DURATION);

let currentTime = Number(params.get('t') || 0);
let playing = !isRenderMode && !params.has('t');
let lastStamp = null;

function syncControls(t) {
  scrubber.value = String(t);
  timecode.textContent = `${t.toFixed(2)} / ${DURATION.toFixed(1)}s`;
  btnPlay.textContent = playing ? 'Pause' : 'Play';
}

/**
 * Renders the 3D scene and HUD deterministically at exact time `t` (in seconds).
 * Calling this repeatedly with any value in [0, DURATION] produces identical frames.
 */
window.renderAtTime = (tSeconds) => {
  currentTime = clamp(Number(tSeconds) || 0, 0, DURATION);
  const info = sceneApi.renderAtTime(currentTime);
  if (!isRenderMode) {
    syncControls(currentTime);
  }
  return info;
};

// Render initial frame immediately so first paint is never blank
window.renderAtTime(currentTime);
window.__SCENE_READY__ = true;

if (!isRenderMode) {
  btnPlay.addEventListener('click', () => {
    playing = !playing;
    lastStamp = null;
    syncControls(currentTime);
  });

  btnRestart.addEventListener('click', () => {
    currentTime = 0;
    playing = true;
    lastStamp = null;
    window.renderAtTime(0);
  });

  if (btnSafe) {
    btnSafe.addEventListener('click', () => {
      showSafeGuide = !showSafeGuide;
      syncSafeGuide();
    });
  }

  scrubber.addEventListener('input', () => {
    playing = false;
    lastStamp = null;
    window.renderAtTime(Number(scrubber.value));
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      playing = !playing;
      lastStamp = null;
      syncControls(currentTime);
    } else if (e.code === 'KeyR') {
      currentTime = 0;
      playing = true;
      lastStamp = null;
      window.renderAtTime(0);
    } else if (e.code === 'KeyG') {
      showSafeGuide = !showSafeGuide;
      syncSafeGuide();
    }
  });

  function tick(now) {
    if (playing) {
      if (lastStamp === null) lastStamp = now;
      const dt = Math.min(0.05, (now - lastStamp) / 1000);
      lastStamp = now;
      currentTime += dt;
      if (currentTime > DURATION) currentTime = 0;
      window.renderAtTime(currentTime);
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
