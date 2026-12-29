// Automated 9:16 safe-area test across ALL 7 weekday coach shorts.
// Verifies every visible text node & important HUD container stays strictly inside
// SAFE_AREA (L 6%, R 16%, T 14%, B 22%) throughout [0.00s, 12.00s].

import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { startStaticServer, ROOT } from './serve.mjs';
import { DURATION, SAFE_AREA, VIDEO_HEIGHT, VIDEO_WIDTH } from '../src/coach-timeline.js';

const TMP_DIR = path.join(ROOT, '.tmp-coach-safe');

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
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
  );
  return candidates.find((p) => p && fs.existsSync(p)) || null;
}

async function main() {
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'coach-lines.json'), 'utf8'));
  const exe = findBrowserExecutable();
  if (!exe) {
    console.error('FAIL: No browser binary found.');
    process.exit(1);
  }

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
      args: [
        '--use-gl=angle',
        '--use-angle=d3d11',
        '--enable-webgl',
        '--ignore-gpu-blocklist',
        '--disable-dev-shm-usage',
        '--no-first-run',
        '--mute-audio',
      ],
    });
    const page = context.pages()[0] || (await context.newPage());
    await page.goto(`${url}/coach.html?render=1`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => window.__SCENE_READY__ === true, { timeout: 30000 });

    const safeRect = {
      left: VIDEO_WIDTH * SAFE_AREA.left,
      right: VIDEO_WIDTH * (1 - SAFE_AREA.right),
      top: VIDEO_HEIGHT * SAFE_AREA.top,
      bottom: VIDEO_HEIGHT * (1 - SAFE_AREA.bottom),
    };
    const sampleTimes = [0.0, 0.25, 0.75, 1.5, 2.8, 3.6, 4.8, 6.0, 7.2, 8.4, 10.5, 11.4, DURATION];

    let totalChecks = 0;
    const allViolations = [];

    for (const d of cfg.days) {
      await page.evaluate((slug) => window.setDay(slug), d.slug);
      const res = await page.evaluate(
        ({ times, safe }) => {
          const stage = document.getElementById('stage-wrap');
          const sr = stage.getBoundingClientRect();
          const EPS = 0.5;
          const isVisible = (el) => {
            let cur = el;
            let op = 1;
            while (cur && cur !== document.body) {
              if (cur.hasAttribute('data-guide-chrome')) return false;
              const cs = getComputedStyle(cur);
              if (cs.display === 'none' || cs.visibility === 'hidden') return false;
              op *= parseFloat(cs.opacity || '1');
              cur = cur.parentElement;
            }
            return op > 0.01;
          };
          let checks = 0;
          const violations = [];
          const check = (t, label, text, r) => {
            if (r.width <= 0.1 || r.height <= 0.1) return;
            const L = r.left - sr.left;
            const T = r.top - sr.top;
            const R = r.right - sr.left;
            const B = r.bottom - sr.top;
            const ov = [];
            if (L < safe.left - EPS) ov.push(`left ${(safe.left - L).toFixed(1)}px`);
            if (R > safe.right + EPS) ov.push(`right ${(R - safe.right).toFixed(1)}px`);
            if (T < safe.top - EPS) ov.push(`top ${(safe.top - T).toFixed(1)}px`);
            if (B > safe.bottom + EPS) ov.push(`bottom ${(B - safe.bottom).toFixed(1)}px`);
            if (ov.length) violations.push({ t, label, text: text.slice(0, 42), ov, L: +L.toFixed(1), T: +T.toFixed(1), R: +R.toFixed(1), B: +B.toFixed(1) });
          };

          for (const t of times) {
            window.renderAtTime(t);
            const walker = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
            let node;
            while ((node = walker.nextNode())) {
              const txt = (node.nodeValue || '').trim();
              if (!txt || !node.parentElement || !isVisible(node.parentElement)) continue;
              checks++;
              const range = document.createRange();
              range.selectNodeContents(node);
              for (const r of Array.from(range.getClientRects())) {
                check(t, node.parentElement.className || node.parentElement.tagName, txt, r);
              }
            }
            for (const el of stage.querySelectorAll('.week-chip, .monogram, .progress-track, .accent-underline-track')) {
              if (!isVisible(el)) continue;
              check(t, el.className, (el.textContent || '').trim(), el.getBoundingClientRect());
            }
          }
          // Report quote bottom pixel vs footer top pixel for overlap check
          window.renderAtTime(8.4);
          const qBottom = document.getElementById('quote-block').getBoundingClientRect().bottom - sr.top;
          const fTop = document.getElementById('hud-footer').getBoundingClientRect().top - sr.top;
          return { checks, violations, gapPx: Math.round(fTop - qBottom), qBottom: Math.round(qBottom), fTop: Math.round(fTop) };
        },
        { times: sampleTimes, safe: safeRect }
      );
      totalChecks += res.checks;
      console.log(`  ${d.day.padEnd(10)} checks=${res.checks}  quoteBottom=${res.qBottom}px  footerTop=${res.fTop}px  artifactGap=${res.gapPx}px  violations=${res.violations.length}`);
      for (const v of res.violations) allViolations.push({ day: d.day, ...v });
    }

    if (allViolations.length === 0) {
      console.log(`\nPASS: All 7 weekdays (${totalChecks} text checks) strictly inside 9:16 safe area.`);
      process.exitCode = 0;
    } else {
      console.error(`\nFAIL: ${allViolations.length} safe-area violations:`);
      for (const v of allViolations.slice(0, 20)) {
        console.error(`  [${v.day} t=${v.t}s] ${v.label} "${v.text}": ${v.ov.join(', ')}`);
      }
      process.exitCode = 1;
    }
  } finally {
    if (context) await context.close().catch(() => {});
    server.close();
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('COACH SAFE TEST ERROR:', err);
  process.exit(1);
});
