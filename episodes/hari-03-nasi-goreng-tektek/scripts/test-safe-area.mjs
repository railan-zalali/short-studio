// Automated universal 9:16 safe-area test for ALL captions + breakdown UI elements.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { startStaticServer, ROOT } from './serve.mjs';

const TMP_DIR = path.join(ROOT, '.tmp-safe-area');
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'config', 'config.json'), 'utf8'));

function findBrowser() {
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
  const exe = findBrowser();
  if (!exe) throw new Error('No browser executable found.');
  fs.mkdirSync(TMP_DIR, { recursive: true });
  const { server, url } = await startStaticServer(ROOT, 0);
  let context;
  const pageErrors = [];
  const consoleErrors = [];
  try {
    context = await chromium.launchPersistentContext(path.join(TMP_DIR, 'profile'), {
      headless: true,
      executablePath: exe,
      viewport: { width: cfg.video.width, height: cfg.video.height },
      deviceScaleFactor: 1,
      args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-webgl', '--ignore-gpu-blocklist', '--mute-audio'],
    });
    const page = context.pages()[0] || (await context.newPage());
    page.on('pageerror', (e) => pageErrors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });

    await page.goto(`${url}/index.html?render=1`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => window.__SCENE_READY__ === true, { timeout: 45000 });

    const safe = {
      left: cfg.video.width * cfg.safeArea.left,
      right: cfg.video.width * (1 - cfg.safeArea.right),
      top: cfg.video.height * cfg.safeArea.top,
      bottom: cfg.video.height * (1 - cfg.safeArea.bottom),
    };

    const res = await page.evaluate(({ safe }) => {
      const stage = document.getElementById('stage').getBoundingClientRect();
      const cap = document.getElementById('cap');
      const bdHd = document.getElementById('bd-hd');
      const bdLabs = [...document.querySelectorAll('.bd-lb')];
      const hudCards = [...document.querySelectorAll('.hud-card')];
      const loopCta = document.getElementById('loop-cta');
      const violations = [];
      let checked = 0;

      const checkEl = (t, label, el) => {
        const st = getComputedStyle(el);
        if (st.display === 'none' || parseFloat(st.opacity) < 0.05) return;
        const r = el.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) return;
        const L = r.left - stage.left;
        const R = r.right - stage.left;
        const T = r.top - stage.top;
        const B = r.bottom - stage.top;
        checked++;
        const ov = [];
        if (L < safe.left - 0.5) ov.push(`L=${L.toFixed(1)}<${safe.left.toFixed(1)}`);
        if (R > safe.right + 0.5) ov.push(`R=${R.toFixed(1)}>${safe.right.toFixed(1)}`);
        if (T < safe.top - 0.5) ov.push(`T=${T.toFixed(1)}<${safe.top.toFixed(1)}`);
        if (B > safe.bottom + 0.5) ov.push(`B=${B.toFixed(1)}>${safe.bottom.toFixed(1)}`);
        if (ov.length) violations.push({ t: +t.toFixed(2), label, bounds: { L: +L.toFixed(1), T: +T.toFixed(1), R: +R.toFixed(1), B: +B.toFixed(1) }, ov });
      };

      const times = window.CAPTIONS.flatMap((c) => [c.start + 0.06, (c.start + c.end) / 2, c.end - 0.06]);
      times.push(0.0, 7.2, 10.6, 15.8, 22.5, 23.2, 23.6, 24.4, 24.9, 25.8, 26.8, 27.6, 28.05, window.DURATION);
      for (const t of times) {
        window.renderAt(t);
        if ((cap.textContent || '').trim()) checkEl(t, `CAP:${cap.textContent}`, cap);
        hudCards.forEach((el) => checkEl(t, `HUD:${el.id}`, el));
        if (loopCta) checkEl(t, 'LOOP_CTA', loopCta);
        if (t >= 22.95 && t <= 25.05) {
          checkEl(t, 'BD_HEADER', bdHd);
          bdLabs.forEach((el, i) => checkEl(t, `BD_LABEL_${i + 1}`, el));
        }
      }
      return { checked, violations, captionCount: window.CAPTIONS.length };
    }, { safe });

    console.log(`Safe box (${cfg.video.width}x${cfg.video.height}): L>=${safe.left.toFixed(1)} T>=${safe.top.toFixed(1)} R<=${safe.right.toFixed(1)} B<=${safe.bottom.toFixed(1)}`);
    console.log(`Captions: ${res.captionCount} beats | Checked DOM states: ${res.checked}`);
    console.log(`Browser errors: page=${pageErrors.length}, console=${consoleErrors.length}`);
    if (pageErrors.length || consoleErrors.length) {
      console.error({ pageErrors, consoleErrors });
      process.exitCode = 1;
    }
    if (res.violations.length) {
      console.error('SAFE-AREA FAIL:', JSON.stringify(res.violations, null, 2));
      process.exitCode = 1;
    } else {
      console.log('SAFE-AREA PASS: Every caption & breakdown overlay stays strictly inside 9:16 safe bounds.');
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
