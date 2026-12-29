// Automated test that inspects the rendered 9:16 scene across the entire timeline
// and reports if any visible text element (or important HUD element) falls outside
// the vertical video safe area (TikTok / YouTube Shorts / Instagram Reels margins).
//
// Usage:
//   node scripts/test-safe-area.mjs
//   node scripts/test-safe-area.mjs --step=0.05
//   node scripts/test-safe-area.mjs --strict-opacity=0.01

import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { startStaticServer, ROOT } from './serve.mjs';
import { DURATION, SAFE_AREA, VIDEO_HEIGHT, VIDEO_WIDTH } from '../src/timeline.js';

const stepArg = process.argv.find((a) => a.startsWith('--step='));
const stepSec = stepArg ? Math.max(0.016, Number(stepArg.split('=')[1])) : 0.1;
const opacityArg = process.argv.find((a) => a.startsWith('--strict-opacity='));
const minOpacity = opacityArg ? Number(opacityArg.split('=')[1]) : 0.01;
const includeHudBoxes = !process.argv.includes('--text-only');

const TMP_DIR = path.join(ROOT, '.tmp-safe-test');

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
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser'
  );
  return candidates.find((p) => p && fs.existsSync(p)) || null;
}

function buildSampleTimes() {
  const times = new Set();
  for (let t = 0; t <= DURATION + 1e-6; t += stepSec) {
    times.add(Number(Math.min(t, DURATION).toFixed(4)));
  }
  // Exact key moments, transitions, scale-pop peaks, and end frame
  const critical = [
    0.0, 0.05, 0.14, 1.0, 1.99, 2.0, 2.25, 2.34, 2.35, 2.55,
    4.2, 4.92, 5.18, 6.25, 7.2, 8.48, 9.0, 9.18, 9.22, 9.35,
    9.7, 10.02, 10.12, 10.18, 10.22, 10.35, 10.43, 10.55, 11.2, 12.0,
  ];
  for (const t of critical) times.add(t);
  return Array.from(times).sort((a, b) => a - b);
}

async function launchBrowser(executablePath) {
  return chromium.launchPersistentContext(path.join(TMP_DIR, 'profile'), {
    headless: true,
    executablePath,
    viewport: { width: VIDEO_WIDTH, height: VIDEO_HEIGHT },
    deviceScaleFactor: 1,
    args: [
      '--use-gl=angle',
      '--use-angle=d3d11',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--disable-dev-shm-usage',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--mute-audio',
    ],
  });
}

async function main() {
  const exe = findBrowserExecutable();
  if (!exe) {
    console.error('FAIL: No installed Chrome/Chromium/Edge binary found.');
    process.exit(1);
  }

  fs.mkdirSync(TMP_DIR, { recursive: true });
  process.env.TMP = TMP_DIR;
  process.env.TEMP = TMP_DIR;

  const { server, url } = await startStaticServer(ROOT, 0);
  let context;

  try {
    try {
      context = await launchBrowser(exe);
    } catch {
      // Fallback to software WebGL if GPU launch fails
      context = await chromium.launchPersistentContext(path.join(TMP_DIR, 'profile-sw'), {
        headless: true,
        executablePath: exe,
        viewport: { width: VIDEO_WIDTH, height: VIDEO_HEIGHT },
        deviceScaleFactor: 1,
        args: [
          '--use-gl=angle',
          '--use-angle=swiftshader',
          '--enable-unsafe-swiftshader',
          '--ignore-gpu-blocklist',
          '--disable-dev-shm-usage',
          '--no-first-run',
          '--mute-audio',
        ],
      });
    }

    const page = context.pages()[0] || (await context.newPage());
    await page.goto(`${url}/?render=1`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => window.__SCENE_READY__ === true, { timeout: 30000 });

    const sampleTimes = buildSampleTimes();
    const safeRect = {
      left: VIDEO_WIDTH * SAFE_AREA.left,
      right: VIDEO_WIDTH * (1 - SAFE_AREA.right),
      top: VIDEO_HEIGHT * SAFE_AREA.top,
      bottom: VIDEO_HEIGHT * (1 - SAFE_AREA.bottom),
    };

    const result = await page.evaluate(
      ({ times, safe, minOp, checkBoxes }) => {
        const stage = document.getElementById('stage-wrap');
        const stageRect = stage.getBoundingClientRect();
        const EPS = 0.5; // subpixel rounding tolerance (px)

        function isVisible(el) {
          let cur = el;
          let effOpacity = 1;
          while (cur && cur !== document.body) {
            if (cur.hasAttribute('data-guide-chrome')) return false;
            const cs = getComputedStyle(cur);
            if (cs.display === 'none' || cs.visibility === 'hidden') return false;
            effOpacity *= parseFloat(cs.opacity || '1');
            cur = cur.parentElement;
          }
          return effOpacity > minOp;
        }

        function describeEl(el) {
          if (el.id) return `#${el.id}`;
          const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/).filter(Boolean).join('.') : '';
          return cls ? `${el.tagName.toLowerCase()}.${cls}` : el.tagName.toLowerCase();
        }

        function checkRect(t, kind, selector, text, rect) {
          if (rect.width <= 0.1 || rect.height <= 0.1) return null;
          const relLeft = rect.left - stageRect.left;
          const relTop = rect.top - stageRect.top;
          const relRight = rect.right - stageRect.left;
          const relBottom = rect.bottom - stageRect.top;

          const overflows = [];
          if (relLeft < safe.left - EPS) overflows.push(`left by ${(safe.left - relLeft).toFixed(1)}px`);
          if (relRight > safe.right + EPS) overflows.push(`right by ${(relRight - safe.right).toFixed(1)}px`);
          if (relTop < safe.top - EPS) overflows.push(`top by ${(safe.top - relTop).toFixed(1)}px`);
          if (relBottom > safe.bottom + EPS) overflows.push(`bottom by ${(relBottom - safe.bottom).toFixed(1)}px`);

          if (overflows.length === 0) return null;
          return {
            t,
            kind,
            selector,
            text: text.replace(/\s+/g, ' ').trim().slice(0, 48),
            rect: {
              left: Number(relLeft.toFixed(1)),
              top: Number(relTop.toFixed(1)),
              right: Number(relRight.toFixed(1)),
              bottom: Number(relBottom.toFixed(1)),
            },
            overflows,
          };
        }

        const violations = [];
        let checkedTextNodes = 0;

        for (const t of times) {
          window.renderAtTime(t);

          // 1. Check every visible non-empty text node via Range.getClientRects()
          const walker = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
          let node;
          while ((node = walker.nextNode())) {
            const raw = (node.nodeValue || '').trim();
            if (!raw) continue;
            const parent = node.parentElement;
            if (!parent || !isVisible(parent)) continue;

            checkedTextNodes++;
            const range = document.createRange();
            range.selectNodeContents(node);
            const rects = Array.from(range.getClientRects());
            for (const r of rects) {
              const v = checkRect(t, 'text', describeEl(parent), raw, r);
              if (v) violations.push(v);
            }
          }

          // 2. Optionally check important HUD pill/bar containers (borders/dots/progress track)
          if (checkBoxes) {
            const important = stage.querySelectorAll('.pill, .hud-rank, .hud-cta, .hud-rule, .hud-progress-track');
            for (const el of important) {
              if (!isVisible(el)) continue;
              const r = el.getBoundingClientRect();
              const v = checkRect(t, 'element', describeEl(el), (el.textContent || '').trim(), r);
              if (v) violations.push(v);
            }
          }
        }

        return {
          stageSize: { width: Math.round(stageRect.width), height: Math.round(stageRect.height) },
          checkedTextNodes,
          violations,
        };
      },
      { times: sampleTimes, safe: safeRect, minOp: minOpacity, checkBoxes: includeHudBoxes }
    );

    console.log(`Safe-area test (${result.stageSize.width}x${result.stageSize.height}, ${sampleTimes.length} timestamps, ${result.checkedTextNodes} text checks)`);
    console.log(
      `Safe box: left=${safeRect.left.toFixed(1)}px, right=${safeRect.right.toFixed(1)}px, ` +
        `top=${safeRect.top.toFixed(1)}px, bottom=${safeRect.bottom.toFixed(1)}px ` +
        `(margins: L ${Math.round(SAFE_AREA.left * 100)}%, R ${Math.round(SAFE_AREA.right * 100)}%, ` +
        `T ${Math.round(SAFE_AREA.top * 100)}%, B ${Math.round(SAFE_AREA.bottom * 100)}%)`
    );

    if (result.violations.length === 0) {
      console.log('PASS: All visible text and HUD elements remain strictly inside the 9:16 safe area.');
      process.exitCode = 0;
      return;
    }

    // Group violations by element + text + failing sides for a crisp human-readable report
    const grouped = new Map();
    for (const v of result.violations) {
      const sides = v.overflows.map((o) => o.split(' ')[0]).sort().join('+');
      const key = `${v.kind}|${v.selector}|${v.text}|${sides}`;
      const maxPx = Math.max(...v.overflows.map((o) => Number(o.match(/([\d.]+)px/)?.[1] || 0)));
      if (!grouped.has(key)) {
        grouped.set(key, {
          ...v,
          firstT: v.t,
          lastT: v.t,
          count: 1,
          worstPx: maxPx,
          worstOverflows: v.overflows,
          worstRect: v.rect,
        });
      } else {
        const g = grouped.get(key);
        g.lastT = v.t;
        g.count++;
        if (maxPx > g.worstPx) {
          g.worstPx = maxPx;
          g.worstOverflows = v.overflows;
          g.worstRect = v.rect;
        }
      }
    }

    console.error(`\nFAIL: ${grouped.size} unique safe-area violation(s) (${result.violations.length} total hits):`);
    for (const g of grouped.values()) {
      const label = g.text ? `"${g.text}"` : '(no text)';
      const span = g.firstT === g.lastT ? `t=${g.firstT.toFixed(2)}s` : `t=${g.firstT.toFixed(2)}..${g.lastT.toFixed(2)}s (${g.count}x)`;
      console.error(
        `  - [${g.kind}] ${g.selector} ${label} @ ${span}\n` +
          `      overflow: ${g.worstOverflows.join(', ')}\n` +
          `      bounds:   L=${g.worstRect.left} T=${g.worstRect.top} R=${g.worstRect.right} B=${g.worstRect.bottom}`
      );
    }
    process.exitCode = 1;
  } finally {
    if (context) await context.close().catch(() => {});
    server.close();
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('SAFE-AREA TEST ERROR:', err);
  process.exit(1);
});
