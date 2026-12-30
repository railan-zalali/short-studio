#!/usr/bin/env node
// Validator otomatis naskah VO v3 (100% Infinite Loop, tanpa dependensi eksternal).
// Aturan v3: 68–80 kata total, Beat 1 <= 5 kata, SFX_POCKET <= 0.45 dtk,
// 100% [BEAT 5 — Loop] berujung menggantung (tanpa . / ! / ? mati),
// wajib Uji Sambungan Loop Harfiah + Visual CTA Card, nol tag <...>, warn angka > 2.

import fs from 'node:fs';
import path from 'node:path';

const LIMITS = {
  minWords: 68,
  maxWords: 80,
  maxHookWords: 5,
  maxPocketSec: 0.45,
  maxNumberPhrasesWarn: 2,
  wps: 2.35,
  seamSilenceSec: 0.055, // lead 0.02s + tail 0.035s (<= 0.06s)
};

const NUM_WORD_RE = /^(nol|satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh|sebelas|belas|puluh|seratus|ratus|seribu|ribu|juta|miliar|\d+([.,]\d+)?)$/;

function countWords(text) {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

function countNumberPhrases(text) {
  const tokens = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);

  let phrases = 0;
  let inPhrase = false;
  for (const tok of tokens) {
    const isNum = NUM_WORD_RE.test(tok);
    if (isNum && !inPhrase) {
      phrases += 1;
      inPhrase = true;
    } else if (!isNum) {
      inPhrase = false;
    }
  }
  return phrases;
}

function parseScripts(markdown) {
  const sections = markdown.split(/^## SCRIPT #/m).slice(1);
  return sections.map((sec) => {
    const headerLine = sec.split(/\r?\n/)[0].trim();
    const idMatch = headerLine.match(/^(\d+)/);
    const id = idMatch ? idMatch[1].padStart(2, '0') : '??';
    const titleMatch = sec.match(/^###\s+(.+)$/m);
    const title = titleMatch ? titleMatch[1].trim() : headerLine;

    const codeBlockMatch = sec.match(/```text\r?\n([\s\S]*?)```/);
    const block = codeBlockMatch ? codeBlockMatch[1] : '';

    const transcripts = [...block.matchAll(/^TRANSCRIPT:\s*(.+)$/gm)].map((m) => m[1].trim());
    const beatHeaders = [...block.matchAll(/^\[BEAT\s*\d+\s*(?:[—–-]\s*(.+?))?\]$/gim)].map((m) => (m[1] || '').trim());
    const pocketMatch = block.match(/^SFX_POCKET:\s*([0-9]+(?:[.,][0-9]+)?)\s*detik/m);
    const sfxPocket = pocketMatch ? Number(pocketMatch[1].replace(',', '.')) : null;
    const angleTags = transcripts.flatMap((t) => t.match(/<[^>]+>/g) || []);

    const isLoopBeat5 = /loop/i.test(beatHeaders[4] || '');
    const beat5Text = transcripts[4] || '';
    const beat5HasDeadStop = /(?<!\.)\.$|[!?]$/.test(beat5Text.trim());
    const hasLoopTestLine = /Uji Sambungan Loop Harfiah:\*\*.+→/m.test(sec);
    const hasVisualCtaCard = /Visual CTA Card[^:]*:\*\*\s*`[^`]+`/m.test(sec);

    const hookWords = transcripts[0] ? countWords(transcripts[0]) : 0;
    const allText = transcripts.join(' ');
    const totalWords = countWords(allText);
    const numberPhrases = countNumberPhrases(allText);
    const estSec = totalWords / LIMITS.wps + (sfxPocket ?? 0) + LIMITS.seamSilenceSec;

    return {
      id,
      title,
      beatCount: transcripts.length,
      hookWords,
      totalWords,
      sfxPocket,
      angleTags,
      numberPhrases,
      estSec,
      isLoopBeat5,
      beat5HasDeadStop,
      hasLoopTestLine,
      hasVisualCtaCard,
    };
  });
}

const targetArg = process.argv[2] || 'docs/SCRIPT-VO-14-HARI.md';
const targetPath = path.resolve(process.cwd(), targetArg);

if (!fs.existsSync(targetPath)) {
  console.error(`File tidak ditemukan: ${targetPath}`);
  process.exit(2);
}

const scripts = parseScripts(fs.readFileSync(targetPath, 'utf8'));
if (scripts.length === 0) {
  console.error('Tidak ditemukan blok "## SCRIPT #NN" pada file target.');
  process.exit(2);
}

let errors = 0;
let warnings = 0;

console.log(`Lint VO v3 (100% Infinite Loop): ${path.relative(process.cwd(), targetPath)} (${scripts.length} naskah, kalibrasi ${LIMITS.wps} kata/dtk)\n`);
console.log('ID  | Kata  | Hook | Pocket | Est    | Angka | Loop | Status');
console.log('----|-------|------|--------|--------|-------|------|----------------------------');

for (const s of scripts) {
  const errs = [];
  const warns = [];

  if (s.beatCount !== 5) errs.push(`beats=${s.beatCount} (harus 5)`);
  if (s.totalWords < LIMITS.minWords || s.totalWords > LIMITS.maxWords) {
    errs.push(`kata=${s.totalWords} (batas ${LIMITS.minWords}-${LIMITS.maxWords})`);
  }
  if (s.hookWords < 1 || s.hookWords > LIMITS.maxHookWords) {
    errs.push(`hook=${s.hookWords} (maks ${LIMITS.maxHookWords})`);
  }
  if (s.sfxPocket === null || Number.isNaN(s.sfxPocket)) {
    errs.push('SFX_POCKET hilang');
  } else if (s.sfxPocket > LIMITS.maxPocketSec) {
    errs.push(`pocket=${s.sfxPocket}s (maks ${LIMITS.maxPocketSec}s)`);
  }
  if (s.angleTags.length > 0) {
    errs.push(`tag terlarang: ${s.angleTags.join(', ')}`);
  }
  if (!s.isLoopBeat5) {
    errs.push('Beat 5 wajib [BEAT 5 — Loop]');
  }
  if (s.beat5HasDeadStop) {
    errs.push('ujung Beat 5 tidak boleh berakhir tanda berhenti mati (. / ! / ?)');
  }
  if (!s.hasLoopTestLine) {
    errs.push('baris "Uji Sambungan Loop Harfiah" (dengan ->) hilang');
  }
  if (!s.hasVisualCtaCard) {
    errs.push('baris "Visual CTA Card" hilang');
  }
  if (s.numberPhrases > LIMITS.maxNumberPhrasesWarn) {
    warns.push(`angka lisan=${s.numberPhrases} (> ${LIMITS.maxNumberPhrasesWarn})`);
  }

  errors += errs.length;
  warnings += warns.length;

  const loopOk = s.isLoopBeat5 && !s.beat5HasDeadStop && s.hasLoopTestLine && s.hasVisualCtaCard;
  const status = errs.length
    ? `FAIL: ${errs.join('; ')}`
    : warns.length
      ? `WARN: ${warns.join('; ')}`
      : 'PASS';

  const pocketStr = s.sfxPocket !== null ? `${s.sfxPocket.toFixed(2)}s` : 'N/A ';
  console.log(
    `#${s.id} | ${String(s.totalWords).padStart(5)} | ${String(s.hookWords).padStart(4)} | ${pocketStr.padStart(6)} | ${s.estSec.toFixed(1).padStart(5)}s | ${String(s.numberPhrases).padStart(5)} | ${(loopOk ? 'OK' : 'FAIL').padStart(4)} | ${status}`
  );
}

console.log('\nRingkasan:', `${scripts.length} naskah diperiksa, ${errors} error, ${warnings} peringatan.`);
process.exit(errors > 0 ? 1 : 0);
