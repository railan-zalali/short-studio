// Automated safe-area check for all timed captions in pilot-zach-wajan-v2-gemini.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { startStaticServer, ROOT } from './serve.mjs';
import { CAPTIONS, DURATION } from '../src/shots-gemini.js';
import { SAFE_AREA, VIDEO_HEIGHT, VIDEO_WIDTH } from '../src/anim.js';

const TMP_DIR = path.join(ROOT, '.tmp-safe-test-gemini');

function findBrowserExecutable() {
  const candidates = [];
  const localAppData = process.env.LOCALAPPDATA || '';
  if (localAppData) {
    const pwDir = path.join(localAppData, 'ms-playwright');
    if (fs.existsSync(pwDir)) {
      const entries = fs.readdirSync(pwDir).filter((d) => d.startsWith('chromium-')).sort().reverse();
      for (const e of entries) {
        candidates.push(path.join(pwDir, e, 'chrome-win64', 'chrome.exe'));
        candidates.push(path.join(pwDir, e, 'chrome-win', 'chrome.exe'));
      }
    }
  }
  candidates.push(
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
  );
  return candidates.find((p) => p && fs.existsSync(p)) || null;
}

async function main() {
  const exe = findBrowserExecutable();
  if (!exe) throw new Error('No installed Chrome/Chromium/Edge binary found.');
  fs.mkdirSync(TMP_DIR, { recursive: true });
  process.env.TMP = TMP_DIR;
  process.env.TEMP = TMP_DIR;

  const { server, url } = await startStaticServer(ROOT, 0);
  let context;
  try {
    context = await chromium.launchPersistentContext(path.join(TMP_DIR, 'profile'), {
      headless: true,
      executablePath: exe,
      viewport: { width: VIDEO_WIDTH, height: VIDEO_HEIGHT },
      deviceScaleFactor: 1,
      args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-webgl', '--ignore-gpu-blocklist', '--mute-audio'],
    });
    const page = context.pages()[0] || (await context.newPage());
    await page.goto(`${url}/index-gemini.html?render=1`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => window.__SCENE_READY__ === true, { timeout: 30000 });

    const safe = {
      left: VIDEO_WIDTH * SAFE_AREA.left,
      right: VIDEO_WIDTH * (1 - SAFE_AREA.right),
      top: VIDEO_HEIGHT * SAFE_AREA.top,
      bottom: VIDEO_HEIGHT * (1 - SAFE_AREA.bottom),
    };

    const times = CAPTIONS.flatMap(([a, , b]) => [a + 0.06, (a + b) / 2, b - 0.08]);
    times.push(0.0, DURATION);

    const res = await page.evaluate(({ times, safe }) => {
      const stage = document.getElementById('stage').getBoundingClientRect();
      const cap = document.getElementById('cap');
      const note = document.getElementById('micro-note');
      const violations = [];
      let checked = 0;

      const checkRect = (t, label, el) => {
        const r = el.getBoundingClientRect();
        const L = r.left - stage.left;
        const R = r.right - stage.left;
        const T = r.top - stage.top;
        const B = r.bottom - stage.top;
        const ov = [];
        if (L < safe.left - 0.5) ov.push(`left ${L.toFixed(1)} < ${safe.left.toFixed(1)}`);
        if (R > safe.right + 0.5) ov.push(`right ${R.toFixed(1)} > ${safe.right.toFixed(1)}`);
        if (T < safe.top - 0.5) ov.push(`top ${T.toFixed(1)} < ${safe.top.toFixed(1)}`);
        if (B > safe.bottom + 0.5) ov.push(`bottom ${B.toFixed(1)} > ${safe.bottom.toFixed(1)}`);
        if (ov.length) violations.push({ t: Number(t.toFixed(2)), text: label, bounds: { L: +L.toFixed(1), T: +T.toFixed(1), R: +R.toFixed(1), B: +B.toFixed(1) }, ov });
      };

      for (const t of times) {
        window.renderAt(t);
        const text = (cap.textContent || '').trim();
        if (text) {
          checked++;
          checkRect(t, text, cap);
        }
        if (note && parseFloat(getComputedStyle(note).opacity) > 0.05) {
          checked++;
          checkRect(t, `[micro-note] ${note.textContent}`, note);
        }
      }
      return { checked, violations };
    }, { times, safe });

    console.log(`Safe box (${VIDEO_WIDTH}x${VIDEO_HEIGHT}): L=${safe.left.toFixed(1)} T=${safe.top.toFixed(1)} R=${safe.right.toFixed(1)} B=${safe.bottom.toFixed(1)}`);
    console.log(`Checked ${res.checked} caption/note states.`);
    if (res.violations.length) {
      console.error('FAIL:', JSON.stringify(res.violations, null, 2));
      process.exitCode = 1;
    } else {
      console.log('PASS: Every caption beat stays strictly inside the 9:16 safe area.');
    }
  } finally {
    if (context) await context.close().catch(() => {});
    server.close();
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
