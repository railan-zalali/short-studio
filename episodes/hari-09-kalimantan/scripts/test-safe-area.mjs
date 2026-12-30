// Strict universal 9:16 safe-area test for ALL captions, HUD chips, cards, pills, and Visual CTA Card!
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { startStaticServer, EPISODE_ROOT, WORKSPACE_ROOT } from './serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(path.join(WORKSPACE_ROOT, 'node_modules', 'playwright-core'));

const cfg = JSON.parse(fs.readFileSync(path.join(EPISODE_ROOT, 'config', 'config.json'), 'utf8'));
const wordsRef = JSON.parse(fs.readFileSync(path.join(EPISODE_ROOT, 'config', 'words_ref.json'), 'utf8'));
const TMP_DIR = path.join(EPISODE_ROOT, '.tmp-safe');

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
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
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
        '--use-gl=angle', '--use-angle=d3d11', '--enable-webgl', '--ignore-gpu-blocklist',
        '--window-size=1200,2100', '--force-device-scale-factor=1', '--mute-audio',
      ],
    });
    const page = context.pages()[0] || (await context.newPage());
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: cfg.video.width,
      height: cfg.video.height,
      deviceScaleFactor: 1,
      mobile: false,
    });
    page.on('pageerror', (e) => console.error('PAGEERROR:', e.message));
    page.on('console', (m) => { if (m.type() === 'error') console.error('CONSOLE ERR:', m.text()); });

    await page.goto(`${url}/index.html`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => window.__SCENE_READY__ === true || window.__SCENE_ERROR__, { timeout: 45000 });
    const err = await page.evaluate(() => window.__SCENE_ERROR__ || null);
    if (err) throw new Error('Scene init error: ' + err);

    const safe = {
      left: cfg.video.width * cfg.safeArea.left,
      right: cfg.video.width * cfg.safeArea.right,
      top: cfg.video.height * cfg.safeArea.top,
      bottom: cfg.video.height * cfg.safeArea.bottom,
    };

    const times = wordsRef.captions.flatMap((c) => [c.start + 0.08, (c.start + c.end) / 2, Math.max(c.start + 0.02, c.end - 0.05)]);
    times.push(0.0, 0.5, 1.44, 2.5, 3.8, 5.5, 6.6, 8.5, 10.5, 12.6, 14.5, 16.5, 19.5, 22.0, 23.18, 24.5, 27.5, 29.0, 30.8, 32.0, 33.10, 33.3667);

    const res = await page.evaluate(({ times, safe }) => {
      const stage = document.getElementById('stage').getBoundingClientRect();
      const violations = [];
      let checked = 0;

      const checkEl = (t, name, el) => {
        if (!el) return;
        const cs = getComputedStyle(el);
        if (parseFloat(cs.opacity) < 0.05) return;
        const parent = el.parentElement;
        if (parent && parent.id === 'sub-layer' && parseFloat(getComputedStyle(parent).opacity) < 0.05) return;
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

      const checkIds = [
        'micro-note', 'hud-chip', 'volcano-card',
        'sub-ocean', 'sub-java', 'sub-h2o', 'sub-mantle',
        'caliper-card', 'kraton-card', 'fault-card', 'cta-card',
      ];
      for (const t of times) {
        window.renderAt(t);
        const cap = document.getElementById('caption');
        if ((cap.textContent || '').trim()) checkEl(t, `cap: ${cap.textContent}`, cap);
        for (const id of checkIds) {
          checkEl(t, id, document.getElementById(id));
        }
      }
      return { checked, violations };
    }, { times, safe });

    console.log(`Strict Safe Box (${cfg.video.width}x${cfg.video.height}): L>=${safe.left.toFixed(1)} R<=${safe.right.toFixed(1)} T>=${safe.top.toFixed(1)} B<=${safe.bottom.toFixed(1)}`);
    console.log(`Checked ${res.checked} element states.`);
    if (res.violations.length) {
      console.error('SAFE-AREA FAIL:', JSON.stringify(res.violations, null, 2));
      process.exitCode = 1;
    } else {
      console.log('SAFE-AREA PASS: 100% of captions, HUD chips, cards, pills & Visual CTA Card strictly inside safe box!');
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
