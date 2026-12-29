import { createCoachScene } from './coach-scene.js';
import { DURATION, FPS, SAFE_AREA, TOTAL_FRAMES, VIDEO_HEIGHT, VIDEO_WIDTH, clamp } from './coach-timeline.js';

const params = new URLSearchParams(window.location.search);
const isRenderMode = params.get('render') === '1';

if (isRenderMode) {
  document.body.classList.add('render-mode');
}

const rootStyle = document.documentElement.style;
rootStyle.setProperty('--safe-top', `${SAFE_AREA.top * 100}%`);
rootStyle.setProperty('--safe-right', `${SAFE_AREA.right * 100}%`);
rootStyle.setProperty('--safe-bottom', `${SAFE_AREA.bottom * 100}%`);
rootStyle.setProperty('--safe-left', `${SAFE_AREA.left * 100}%`);

const safeParam = params.get('safe');
let showSafeGuide = safeParam === '1' ? true : safeParam === '0' ? false : !isRenderMode;
function syncSafeGuide() {
  document.body.classList.toggle('show-safe', showSafeGuide);
  document.body.classList.toggle('hide-safe', !showSafeGuide);
}
syncSafeGuide();

const hudElements = {
  topMeta: document.getElementById('top-meta'),
  dayName: document.getElementById('day-name'),
  dayIndex: document.getElementById('day-index'),
  topRuleFill: document.getElementById('top-rule-fill'),
  kickerRow: document.getElementById('kicker-row'),
  kickerText: document.getElementById('kicker-text'),
  quoteLead: document.getElementById('quote-lead'),
  quotePunch: document.getElementById('quote-punch'),
  accentUnderlineFill: document.getElementById('accent-underline-fill'),
  quoteNote: document.getElementById('quote-note'),
  hudFooter: document.getElementById('hud-footer'),
  weekStrip: document.getElementById('week-strip'),
  seriesTag: document.getElementById('series-tag'),
  monogram: document.getElementById('coach-monogram'),
  coachName: document.getElementById('coach-name'),
  coachPractice: document.getElementById('coach-practice'),
  coachHandle: document.getElementById('coach-handle'),
  progressFill: document.getElementById('progress-fill'),
};

async function init() {
  const res = await fetch('./coach-lines.json');
  const config = await res.json();

  const canvas = document.getElementById('coach-canvas');
  const sceneApi = createCoachScene(canvas, {
    width: VIDEO_WIDTH,
    height: VIDEO_HEIGHT,
    config,
    hudElements,
  });

  const initialDay = params.get('day') || config.days[0].slug;
  sceneApi.setDay(initialDay);

  window.__TIMELINE__ = {
    fps: FPS,
    duration: DURATION,
    totalFrames: TOTAL_FRAMES,
    width: VIDEO_WIDTH,
    height: VIDEO_HEIGHT,
    days: config.days.map((d) => d.slug),
  };

  const daySelect = document.getElementById('day-select');
  const btnPlay = document.getElementById('btn-play');
  const btnRestart = document.getElementById('btn-restart');
  const btnSafe = document.getElementById('btn-safe');
  const scrubber = document.getElementById('scrubber');
  const timecode = document.getElementById('timecode');
  scrubber.max = String(DURATION);

  for (const d of config.days) {
    const opt = document.createElement('option');
    opt.value = d.slug;
    opt.textContent = `${String(d.index).padStart(2, '0')} · ${d.day}`;
    if (d.slug === initialDay) opt.selected = true;
    daySelect.appendChild(opt);
  }

  let currentTime = Number(params.get('t') || 0);
  let playing = !isRenderMode && !params.has('t');
  let lastStamp = null;

  function syncControls(t) {
    scrubber.value = String(t);
    timecode.textContent = `${t.toFixed(2)} / ${DURATION.toFixed(1)}s`;
    btnPlay.textContent = playing ? 'Pause' : 'Play';
  }

  window.setDay = (slug) => {
    const d = sceneApi.setDay(slug);
    daySelect.value = d.slug;
    return sceneApi.renderAtTime(currentTime);
  };

  window.renderAtTime = (tSeconds) => {
    currentTime = clamp(Number(tSeconds) || 0, 0, DURATION);
    const info = sceneApi.renderAtTime(currentTime);
    if (!isRenderMode) syncControls(currentTime);
    return info;
  };

  window.renderAtTime(currentTime);
  window.__SCENE_READY__ = true;

  if (!isRenderMode) {
    daySelect.addEventListener('change', () => {
      currentTime = 0;
      playing = true;
      lastStamp = null;
      window.setDay(daySelect.value);
    });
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
    btnSafe.addEventListener('click', () => {
      showSafeGuide = !showSafeGuide;
      syncSafeGuide();
    });
    scrubber.addEventListener('input', () => {
      playing = false;
      lastStamp = null;
      window.renderAtTime(Number(scrubber.value));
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
}

init().catch((err) => {
  console.error('COACH SCENE INIT ERROR:', err);
});
