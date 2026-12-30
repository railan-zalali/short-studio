// Automated strict 9:16 safe-area check for ALL captions, breakdown labels, graph & CTA elements.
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
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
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
      args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-webgl', '--ignore-gpu-blocklist', '--mute-audio'],
    });
    const page = context.pages()[0] || (await context.newPage());
    await page.goto(`${url}/index.html`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => window.__SCENE_READY__ === true, { timeout: 30000 });

    const safe = {
      left: cfg.video.width * cfg.safeArea.left,
      right: cfg.video.width * cfg.safeArea.right,
      top: cfg.video.height * cfg.safeArea.top,
      bottom: cfg.video.height * cfg.safeArea.bottom,
    };

    const times = wordsRef.captions.flatMap((c) => [c.start + 0.08, (c.start + c.end) / 2, c.end - 0.06]);
    times.push(8.35, 10.2, 13.7, 23.15, 24.4, 25.1, 26.2, 26.86);

    const cdp = await page.context().newCDPSession(page);
    await page.setViewportSize({ width: cfg.video.width, height: cfg.video.height });
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: cfg.video.width,
      height: cfg.video.height,
      deviceScaleFactor: 1,
      mobile: false,
    });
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

      for (const t of times) {
        window.renderAt(t);
        const cap = document.getElementById('caption');
        if ((cap.textContent || '').trim()) checkEl(t, `cap: ${cap.textContent}`, cap);
        if (t > 7.9 && t < 8.7) {
          checkEl(t, 'bd-header', document.getElementById('bd-header'));
          document.querySelectorAll('.bd-lb').forEach((el, i) => checkEl(t, `bd-lb-${i + 1}`, el));
        }
        if (t > 10.0 && t < 10.5) {
          checkEl(t, 'slice-badge-top', document.getElementById('slice-badge-top'));
          checkEl(t, 'slice-badge-mid', document.getElementById('slice-badge-mid'));
          checkEl(t, 'slice-caliper', document.getElementById('slice-caliper'));
        }
        if (t > 13.45 && t < 14.1) checkEl(t, 'slice-corner-alert', document.getElementById('slice-corner-alert'));
        if (t > 22.9 && t < 23.4) {
          checkEl(t, 'graph-title', document.getElementById('graph-title'));
          checkEl(t, 'graph-num-wrap', document.getElementById('graph-num-wrap'));
          checkEl(t, 'graph-dist-card', document.getElementById('graph-dist-card'));
          checkEl(t, 'graph-note', document.getElementById('graph-note'));
        }
        if (t > 24.1 && t < 25.4) {
          checkEl(t, 'cta-left', document.getElementById('cta-left'));
          checkEl(t, 'cta-right', document.getElementById('cta-right'));
        }
        if (t > 24.1 && t < 26.5) {
          checkEl(t, 'loop-cta-card', document.getElementById('loop-cta-card'));
        }
        if (t >= 26.80) {
          const opCap = parseFloat(getComputedStyle(cap).opacity || '0');
          const opLcc = parseFloat(getComputedStyle(document.getElementById('loop-cta-card')).opacity || '0');
          if (opCap > 0.01 || opLcc > 0.01) {
            violations.push({ t, name: 'loop-tail-overlay-not-faded', ov: [`capOpacity=${opCap}`, `ctaCardOpacity=${opLcc}`], bounds: {} });
          }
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
      console.log('SAFE-AREA PASS: 100% of captions, labels, graph & CTA stay strictly inside safe box.');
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
