// Automated strict universal 9:16 safe-area test for ALL captions, HUD chips, cards, /breakdown pills & CTA.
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
    page.on('pageerror', (e) => console.error('PAGEERROR:', e.message));
    page.on('console', (m) => { if (m.type() === 'error') console.error('CONSOLE:', m.text()); });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: cfg.video.width,
      height: cfg.video.height,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await page.goto(`${url}/index.html`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => window.__SCENE_READY__ === true || Boolean(window.__SCENE_ERROR__), { timeout: 45000 });
    const initErr = await page.evaluate(() => window.__SCENE_ERROR__ || null);
    if (initErr) throw new Error(`Scene init error: ${initErr}`);

    const safe = {
      left: cfg.video.width * cfg.safeArea.left,
      right: cfg.video.width * cfg.safeArea.right,
      top: cfg.video.height * cfg.safeArea.top,
      bottom: cfg.video.height * cfg.safeArea.bottom,
    };

    const times = wordsRef.captions.flatMap((c) => [c.start + 0.08, (c.start + c.end) / 2, Math.max(c.start + 0.02, c.end - 0.05)]);
    times.push(0.0, 1.2, 3.2, 6.2, 8.8, 10.8, 14.8, 17.6, 19.6, 20.8, 22.8, 24.5, 25.4, 27.6, 28.27, 28.50);

    const res = await page.evaluate(({ times, safe }) => {
      const stage = document.getElementById('stage').getBoundingClientRect();
      const violations = [];
      let checked = 0;

      const checkEl = (t, name, el) => {
        if (!el) return;
        const cs = getComputedStyle(el);
        if (parseFloat(cs.opacity) < 0.05) return;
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
        'micro-note', 'hud-chip', 'pct-card', 'race-card', 'caliper-card',
        'bd-0', 'bd-1', 'bd-2', 'bd-3', 'bd-4', 'bd-5',
        'hair-card', 'hair-lbl-fiber', 'hair-lbl-hair', 'palapa-card', 'loop-cta-card',
      ];
      for (const t of times) {
        window.renderAt(t);
        const cap = document.getElementById('caption');
        if ((cap.textContent || '').trim()) checkEl(t, `cap: ${cap.textContent}`, cap);
        for (const id of checkIds) {
          if (id.startsWith('bd-') && (t < 19.0 || t >= 21.85)) continue;
          checkEl(t, id, document.getElementById(id));
        }
        // Assert clean Frame N-1 / seam handoff: NO caption or CTA visible >= 28.27s!
        if (t >= 28.27) {
          const ctaOp = parseFloat(getComputedStyle(document.getElementById('loop-cta-card')).opacity);
          const capOp = parseFloat(getComputedStyle(cap).opacity);
          if (ctaOp > 0.01) violations.push({ t, name: 'loop-cta-card seam leak', ov: [`opacity=${ctaOp}`] });
          if (capOp > 0.01) violations.push({ t, name: 'caption seam leak', ov: [`opacity=${capOp}`] });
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
      console.log('SAFE-AREA PASS: 100% of captions, HUD chips, cards, /breakdown pills & CTA strictly inside safe box!');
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
