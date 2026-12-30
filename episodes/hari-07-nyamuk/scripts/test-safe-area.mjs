// Automated strict 9:16 safe-area + Infinite Loop overlay fade-out check.
// Bounds: L>=6%, R<=84%, T>=14%, B<=78% => x: 64.8..907.2, y: 268.8..1497.6.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { startStaticServer, EPISODE_ROOT, WORKSPACE_ROOT } from './serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(path.join(WORKSPACE_ROOT, 'node_modules', 'playwright-core'));

const cfg = JSON.parse(fs.readFileSync(path.join(EPISODE_ROOT, 'config', 'config.json'), 'utf8'));
const wordsRef = JSON.parse(fs.readFileSync(path.join(EPISODE_ROOT, 'config', 'words_ref.json'), 'utf8'));
const TMP_DIR = path.join(EPISODE_ROOT, '.tmp-safe-final');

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
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
  );
  return candidates.find((p) => p && fs.existsSync(p)) || null;
}

async function main() {
  const exe = findBrowserExecutable();
  if (!exe) throw new Error('No Chrome/Chromium/Edge binary found.');
  fs.mkdirSync(TMP_DIR, { recursive: true });
  process.env.TMP = TMP_DIR;
  process.env.TEMP = TMP_DIR;

  const { server, url } = await startStaticServer(0);
  let context;
  try {
    context = await chromium.launchPersistentContext(path.join(TMP_DIR, 'profile'), {
      headless: true,
      executablePath: exe,
      viewport: { width: cfg.video.width, height: cfg.video.height },
      deviceScaleFactor: 1,
      args: [
        '--use-gl=angle',
        '--use-angle=d3d11',
        '--enable-webgl',
        '--ignore-gpu-blocklist',
        '--window-size=1200,2100',
        '--force-device-scale-factor=1',
        '--mute-audio',
      ],
    });
    const page = context.pages()[0] || (await context.newPage());
    await page.goto(`${url}/index.html`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => window.__SCENE_READY__ === true, { timeout: 45000 });

    const safe = {
      left: cfg.video.width * cfg.safeArea.left,
      right: cfg.video.width * cfg.safeArea.right,
      top: cfg.video.height * cfg.safeArea.top,
      bottom: cfg.video.height * cfg.safeArea.bottom,
    };

    const times = wordsRef.captions.flatMap((c) => [c.start + 0.06, (c.start + c.end) / 2, Math.max(c.start + 0.02, c.end - 0.04)]);
    times.push(0.8, 3.8, 5.2, 10.6, 13.8, 16.5, 19.3, 21.4, 23.2, 24.9, 26.2, 27.1);
    const tailCheckTimes = [27.79, 27.85, 27.933];

    const res = await page.evaluate(({ times, tailCheckTimes, safe }) => {
      const stage = document.getElementById('stage').getBoundingClientRect();
      const violations = [];
      const tailLeaks = [];
      let checked = 0;

      const checkEl = (t, name, el) => {
        if (!el) return;
        const cs = getComputedStyle(el);
        if (parseFloat(cs.opacity) < 0.05) return;
        let p = el.parentElement;
        while (p && p.id !== 'stage') {
          if (parseFloat(getComputedStyle(p).opacity) < 0.05) return;
          p = p.parentElement;
        }
        const r = el.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) return;
        const L = r.left - stage.left;
        const R = r.right - stage.left;
        const T = r.top - stage.top;
        const B = r.bottom - stage.top;
        const ov = [];
        if (L < safe.left - 0.5) ov.push(`L=${L.toFixed(1)}<${safe.left.toFixed(1)}`);
        if (R > safe.right + 0.5) ov.push(`R=${R.toFixed(1)}>${safe.right.toFixed(1)}`);
        if (T < safe.top - 0.5) ov.push(`T=${T.toFixed(1)}<${safe.top.toFixed(1)}`);
        if (B > safe.bottom + 0.5) ov.push(`B=${B.toFixed(1)}>${safe.bottom.toFixed(1)}`);
        checked++;
        if (ov.length) {
          violations.push({ t: Number(t.toFixed(2)), name, ov, bounds: { L: +L.toFixed(1), T: +T.toFixed(1), R: +R.toFixed(1), B: +B.toFixed(1) } });
        }
      };

      for (const t of times) {
        window.renderAt(t);
        const cap = document.getElementById('caption');
        if ((cap.textContent || '').trim()) checkEl(t, `cap: ${cap.textContent}`, cap);
        checkEl(t, 'scale-chip-needle', document.getElementById('scale-chip-needle'));
        checkEl(t, 'scale-chip-mosq', document.getElementById('scale-chip-mosq'));
        checkEl(t, 'bd-header', document.getElementById('bd-header'));
        document.querySelectorAll('.bd-lb').forEach((el, i) => checkEl(t, `bd-lb-${i + 1}`, el));
        checkEl(t, 'slice-lbl-epi', document.getElementById('slice-lbl-epi'));
        checkEl(t, 'slice-lbl-derm', document.getElementById('slice-lbl-derm'));
        checkEl(t, 'slice-chip-labium', document.getElementById('slice-chip-labium'));
        checkEl(t, 'saw-hud', document.getElementById('saw-hud'));
        checkEl(t, 'force-hud', document.getElementById('force-hud'));
        checkEl(t, 'graph-title', document.getElementById('graph-title'));
        checkEl(t, 'graph-ratio-wrap', document.getElementById('graph-ratio-wrap'));
        checkEl(t, 'log-card', document.getElementById('log-card'));
        checkEl(t, 'graph-note', document.getElementById('graph-note'));
        document.querySelectorAll('.cmp-pill').forEach((el, i) => checkEl(t, `cmp-pill-${i + 1}`, el));
        checkEl(t, 'histamine-chip', document.getElementById('histamine-chip'));
        checkEl(t, 'cta-card', document.getElementById('cta-card'));
        checkEl(t, 'micro-note', document.getElementById('micro-note'));
      }

      for (const t of tailCheckTimes) {
        window.renderAt(t);
        ['caption', 'cta-card-layer', 'histamine-chip', 'micro-note'].forEach((id) => {
          const el = document.getElementById(id);
          const op = parseFloat(getComputedStyle(el).opacity);
          if (op > 0.01) tailLeaks.push({ t, id, opacity: op });
        });
      }
      return { checked, violations, tailLeaks };
    }, { times, tailCheckTimes, safe });

    console.log(`Strict Safe Box (${cfg.video.width}x${cfg.video.height}): L>=${safe.left.toFixed(1)} R<=${safe.right.toFixed(1)} T>=${safe.top.toFixed(1)} B<=${safe.bottom.toFixed(1)}`);
    console.log(`Checked ${res.checked} element states.`);
    if (res.violations.length || res.tailLeaks.length) {
      if (res.violations.length) console.error('SAFE-AREA FAIL:', JSON.stringify(res.violations, null, 2));
      if (res.tailLeaks.length) console.error('TAIL OVERLAY LEAK (>=0.18s rule):', JSON.stringify(res.tailLeaks, null, 2));
      process.exitCode = 1;
    } else {
      console.log('SAFE-AREA & LOOP OVERLAY PASS: 100% inside safe box; all end overlays clear >=0.18s before seam!');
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
