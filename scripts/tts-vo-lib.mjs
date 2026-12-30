// Modul inti TTS Bahasa Indonesia untuk short-studio (v2 VO-First).
// Selaras dengan docs/AUDIT-SUTRADARA.md, docs/RENCANA-14-HARI.md, dan docs/SCRIPT-VO-14-HARI.md.
// Zero dependensi npm eksternal: memakai Node built-in, ffmpeg/ffprobe, python edge_tts, dan Gemini REST API.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const STUDIO_ROOT = path.resolve(__dirname, '..');
export const DEFAULT_SCRIPT_DOC = path.join(STUDIO_ROOT, 'docs', 'SCRIPT-VO-14-HARI.md');
export const DEFAULT_PLAN_DOC = path.join(STUDIO_ROOT, 'docs', 'RENCANA-14-HARI.md');
export const TTS_OUTPUT_DIR = path.join(STUDIO_ROOT, 'output', 'tts');

export const VO_LIMITS = {
  minWords: 68,
  maxWords: 80,
  maxHookWords: 5,
  maxPocketSec: 0.45,
  maxNumberPhrasesWarn: 2,
  wps: 2.35,
  tailCtaSec: 0.28,
  tailLoopSec: 0.035,
  leadLoopSec: 0.02,
  leadSilenceSec: 0.05,
  maxSeamSilenceSec: 0.06,
};

export const BASE_STYLE_PROMPT = `Young Indonesian male speaker (mid-20s), smart-friend science storyteller energy, close-mic conversational warmth, natural crisp Indonesian pacing (~2.35 words/sec), sharp final consonants.
Dynamic arc across five beats: ultra-punchy 1.8s opener -> brisk confident setup -> leaning-in suspense pausing slightly at the comma before the drop -> bright amazed reveal -> seamless forward-leaning loop bridge that flows without dropping pitch straight back into the opening hook.
Read ONLY the transcript text naturally; never read labels or punctuation names aloud.`;

export const GEMINI_VOICES = [
  { id: 'Puck', label: 'Puck (Terkunci Channel — Pria Muda Antusias)', default: true },
  { id: 'Orus', label: 'Orus (Pria Tegas)' },
  { id: 'Charon', label: 'Charon (Pria Dalam Informatif)' },
  { id: 'Fenrir', label: 'Fenrir (Pria Bersemangat)' },
  { id: 'Kore', label: 'Kore (Wanita Tegas)' },
  { id: 'Zephyr', label: 'Zephyr (Wanita Cerah)' },
];

export const EDGE_VOICES = [
  { id: 'id-ID-ArdiNeural', label: 'Ardi Neural (Pria Indonesia — Gratis Lokal)', default: true },
  { id: 'id-ID-GadisNeural', label: 'Gadis Neural (Wanita Indonesia — Gratis Lokal)' },
];

// Kamus fonetik resmi dari docs/SCRIPT-VO-14-HARI.md §0.C
export const PHONETIC_RULES = [
  { from: 'Karl von Drais', to: 'Karl fon Drais', regex: /\bKarl\s+von\s+Drais\b/gi, note: 'Huruf v Jerman berbunyi f' },
  { from: 'lithium-ion', to: 'litium-ion', regex: /\blithium-ion\b/gi, note: 'Hindari bunyi th belang' },
  { from: 'nge-charge', to: 'nge-cas', regex: /\bnge-?charge\b/gi, note: 'Bahasa lisan alami Indonesia' },
  { from: 'charge', to: 'cas', regex: /\bcharge\b/gi, note: 'Pelafalan lisan alami' },
  { from: 'Sundaland', to: 'Sunda-land', regex: /\bSundaland\b/g, note: 'Pemenggalan suku kata jelas' },
  { from: 'casing', to: 'ke-sing', regex: /\bcasing\b/gi, note: 'Cegah bacaan kaku ca-sing' },
  { from: 'bumper', to: 'bamper', regex: /\bbumper\b/gi, note: 'Pelafalan lisan Indonesia natural' },
  { from: 'LPG', to: 'el-pi-ji', regex: /\bLPG\b/g, note: 'Akronim bersih di TTS Indonesia' },
  { from: 'KRL', to: 'ka-er-el', regex: /\bKRL\b/g, note: 'Akronim jelas tidak terburu-buru' },
  { from: 'HP', to: 'ha-pe', regex: /\bHP\b/g, note: 'Cegah ejaan Inggris H-P' },
];

const NUM_WORD_RE = /^(nol|satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh|sebelas|belas|puluh|seratus|ratus|seribu|ribu|juta|miliar|\d+([.,]\d+)?)$/;

export function countWords(text) {
  const cleaned = String(text || '').trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function countNumberPhrases(text) {
  const tokens = String(text || '')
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

export function stripAngleTags(text) {
  return String(text || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function applyPhoneticDict(text) {
  let out = String(text || '');
  const applied = [];
  for (const rule of PHONETIC_RULES) {
    // Jangan ubah header label seperti STYLE:, [BEAT ...], SFX_POCKET:
    const before = out;
    out = out
      .split(/\r?\n/)
      .map((line) => {
        if (/^\s*(\[BEAT|STYLE:|SFX_POCKET:|##|###|-\s+\*\*)/i.test(line)) return line;
        return line.replace(rule.regex, rule.to);
      })
      .join('\n');
    if (out !== before) applied.push(`${rule.from} -> ${rule.to}`);
  }
  return { text: out, applied };
}

export function detectPhoneticHints(transcriptText) {
  const hints = [];
  const text = String(transcriptText || '');
  for (const rule of PHONETIC_RULES) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(text)) {
      hints.push({ from: rule.from, to: rule.to, note: rule.note });
    }
  }
  const digitMatches = text.match(/\b\d+(?:[.,]\d+)?%?\b/g);
  if (digitMatches && digitMatches.length > 0) {
    const unique = [...new Set(digitMatches)];
    hints.push({
      from: unique.join(', '),
      to: 'tulis huruf lisan (mis. "tiga ratus")',
      note: 'Aturan §0.C: angka lisan sebaiknya ditulis huruf penuh agar TTS tidak salah baca titik ribuan/desimal',
    });
  }
  return hints;
}

// Mem-parse input apapun:
// 1) Satu blok penuh "## SCRIPT #NN ..." dari SCRIPT-VO-14-HARI.md
// 2) Blok 5-beat ([BEAT 1] / STYLE: / TRANSCRIPT: / SFX_POCKET:)
// 3) Teks bebas / paragraf biasa (bisa pakai baris kosong atau "SFX_POCKET: 0.45 detik")
export function parseVoInput(rawInput, options = {}) {
  const raw = String(rawInput || '').replace(/\r\n/g, '\n').trim();
  const base = {
    modeDetected: 'plain',
    title: options.title || '',
    scriptId: options.scriptId || '',
    isLoop: false,
    visualCtaCard: '',
    loopBridgeTest: '',
    beats: [],
    sfxPocketSec: null,
    sfxPocketAfterBeat: null,
    anchorWord: '',
    keywords: [],
    highlights: [],
    cleanSingleTakeText: '',
    partAText: '',
    partBText: '',
    angleTags: [],
  };

  if (!raw) return { ...base, lint: lintVoParsed(base) };

  // Jika pengguna paste langsung section markdown lengkap dari SCRIPT-VO-14-HARI.md
  let working = raw;
  const scriptIdMatch = raw.match(/^##\s*SCRIPT\s*#(\d+)/m);
  if (scriptIdMatch) base.scriptId = scriptIdMatch[1].padStart(2, '0');
  const titleMatch = raw.match(/^###\s*(?:Topik:\s*)?(.+)$/m);
  if (titleMatch) base.title = titleMatch[1].trim();
  if (/Seamless Loop|Infinite Loop|\[BEAT\s*5\s*[—–-]\s*Loop\]/i.test(raw)) base.isLoop = true;

  const ctaMatch = raw.match(/Visual CTA Card[^:]*:\*\*\s*`([^`]+)`/m);
  if (ctaMatch) base.visualCtaCard = ctaMatch[1].trim();

  const bridgeMatch = raw.match(/Uji Sambungan Loop Harfiah:\*\*\s*(.+)$/m);
  if (bridgeMatch) base.loopBridgeTest = bridgeMatch[1].trim();

  const anchorMatch = raw.match(/@([A-Za-z0-9_-]+)/);
  if (anchorMatch) base.anchorWord = anchorMatch[1];

  const kwLine = raw.match(/Kata Kunci Wajib Lolos Whisper:\*\*\s*(.+)$/m);
  if (kwLine) {
    base.keywords = [...kwLine[1].matchAll(/`([^`]+)`/g)].map((m) => m[1].trim());
  }

  const hlLine = raw.match(/Highlight Caption:\*\*\s*(.+)$/m);
  if (hlLine) {
    base.highlights = [...hlLine[1].matchAll(/`([^`]+)`\s*\(([^)]+)\)/g)].map((m) => ({
      text: m[1].trim(),
      color: m[2].replace(/`/g, '').trim(),
    }));
  }

  const fencedMatch = raw.match(/```(?:text)?\n([\s\S]*?)```/);
  if (fencedMatch) {
    working = fencedMatch[1].trim();
  }

  // Deteksi format terstruktur v2 (mengandung TRANSCRIPT: atau [BEAT ...])
  const hasStructured = /^TRANSCRIPT:/im.test(working) || /^\[BEAT\s*\d+/im.test(working);

  if (hasStructured) {
    base.modeDetected = 'script_v2';
    const lines = working.split('\n');
    let currentBeat = null;

    const pushCurrent = () => {
      if (currentBeat && (currentBeat.transcript || currentBeat.style || currentBeat.label)) {
        currentBeat.transcript = currentBeat.transcript.trim();
        currentBeat.style = currentBeat.style.trim();
        base.beats.push(currentBeat);
      }
      currentBeat = null;
    };

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;

      const beatHeader = line.match(/^\[BEAT\s*(\d+)\s*(?:[—–-]\s*(.+?))?\]$/i);
      if (beatHeader) {
        pushCurrent();
        const label = (beatHeader[2] || `Beat ${beatHeader[1]}`).trim();
        if (/loop/i.test(label)) base.isLoop = true;
        currentBeat = {
          index: Number(beatHeader[1]),
          label,
          style: '',
          transcript: '',
        };
        continue;
      }

      const pocketMatch = line.match(/^SFX_POCKET\s*:\s*([0-9]+(?:[.,][0-9]+)?)\s*(?:detik|dtk|s|sec)?/i);
      if (pocketMatch) {
        pushCurrent();
        base.sfxPocketSec = Number(pocketMatch[1].replace(',', '.'));
        base.sfxPocketAfterBeat = base.beats.length;
        continue;
      }

      const styleMatch = line.match(/^STYLE\s*:\s*(.*)$/i);
      if (styleMatch) {
        if (!currentBeat) {
          currentBeat = { index: base.beats.length + 1, label: `Beat ${base.beats.length + 1}`, style: '', transcript: '' };
        }
        currentBeat.style = styleMatch[1].trim();
        continue;
      }

      const transMatch = line.match(/^TRANSCRIPT\s*:\s*(.*)$/i);
      if (transMatch) {
        if (!currentBeat) {
          currentBeat = { index: base.beats.length + 1, label: `Beat ${base.beats.length + 1}`, style: '', transcript: '' };
        }
        currentBeat.transcript = transMatch[1].trim();
        continue;
      }

      // Baris lanjutan teks di bawah TRANSCRIPT:
      if (currentBeat && currentBeat.transcript && !/^[-*#>]/.test(line)) {
        currentBeat.transcript += ' ' + line;
      }
    }
    pushCurrent();

    // Cek anchor word tepat sebelum SFX_POCKET bila belum ada
    if (!base.anchorWord && base.sfxPocketAfterBeat && base.beats[base.sfxPocketAfterBeat - 1]) {
      const preWords = base.beats[base.sfxPocketAfterBeat - 1].transcript
        .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
        .trim()
        .split(/\s+/)
        .filter(Boolean);
      if (preWords.length) base.anchorWord = preWords[preWords.length - 1];
    }
  } else {
    // Teks bebas / paragraf biasa — tetap dukung penanda SFX_POCKET bila user menuliskannya
    base.modeDetected = 'plain';
    const cleanedLines = working
      .split('\n')
      .filter((l) => !/^\s*(#{1,6}\s|-\s+\*\*(?:Pilar|Jangkar|Highlight|Kata Kunci|Uji Sambungan))/i.test(l));

    let currentChunk = [];
    const chunks = [];
    for (const rawLine of cleanedLines) {
      const line = rawLine.trim();
      const pocketMatch = line.match(/^SFX_POCKET\s*:\s*([0-9]+(?:[.,][0-9]+)?)\s*(?:detik|dtk|s|sec)?/i);
      if (pocketMatch) {
        if (currentChunk.length) {
          chunks.push(currentChunk.join(' '));
          currentChunk = [];
        }
        base.sfxPocketSec = Number(pocketMatch[1].replace(',', '.'));
        base.sfxPocketAfterBeat = chunks.length;
        continue;
      }
      if (!line) {
        if (currentChunk.length) {
          chunks.push(currentChunk.join(' '));
          currentChunk = [];
        }
      } else {
        currentChunk.push(line);
      }
    }
    if (currentChunk.length) chunks.push(currentChunk.join(' '));

    base.beats = chunks.map((text, i) => ({
      index: i + 1,
      label: i === 0 ? 'Hook / Pembuka' : `Bagian ${i + 1}`,
      style: '',
      transcript: text.trim(),
    }));
  }

  // Kumpulkan angle tags (<breath>, dsb.) sebelum pembersihan untuk linting
  for (const b of base.beats) {
    const tags = b.transcript.match(/<[^>]+>/g);
    if (tags) base.angleTags.push(...tags);
  }

  // Rakit cleanSingleTakeText (dengan baris kosong di posisi SFX_POCKET sesuai §0.A)
  const sanitizedBeats = base.beats.map((b) => stripAngleTags(b.transcript)).filter(Boolean);
  if (base.sfxPocketAfterBeat && base.sfxPocketAfterBeat > 0 && base.sfxPocketAfterBeat < sanitizedBeats.length) {
    base.partAText = sanitizedBeats.slice(0, base.sfxPocketAfterBeat).join(' ');
    base.partBText = sanitizedBeats.slice(base.sfxPocketAfterBeat).join(' ');
    base.cleanSingleTakeText = `${base.partAText}\n\n${base.partBText}`;
  } else {
    base.partAText = sanitizedBeats.join(' ');
    base.partBText = '';
    base.cleanSingleTakeText = base.partAText;
  }

  return {
    ...base,
    phoneticHints: detectPhoneticHints(base.cleanSingleTakeText),
    lint: lintVoParsed(base),
  };
}

export function lintVoParsed(parsed) {
  const allText = parsed.beats.map((b) => b.transcript).join(' ');
  const totalWords = countWords(stripAngleTags(allText));
  const hookWords = parsed.beats[0] ? countWords(stripAngleTags(parsed.beats[0].transcript)) : 0;
  const numberPhrases = countNumberPhrases(allText);
  const pocket = parsed.sfxPocketSec ?? 0;
  const tailSec = parsed.isLoop ? VO_LIMITS.tailLoopSec : VO_LIMITS.tailCtaSec;
  const leadSec = parsed.isLoop ? VO_LIMITS.leadLoopSec : VO_LIMITS.leadSilenceSec;
  const estSec = totalWords > 0 ? totalWords / VO_LIMITS.wps + pocket + tailSec + leadSec : 0;

  const errors = [];
  const warnings = [];

  if (totalWords === 0) {
    errors.push('Belum ada teks ucapan (TRANSCRIPT).');
  } else if (parsed.modeDetected === 'script_v2') {
    if (parsed.beats.length !== 5) {
      errors.push(`Jumlah beat = ${parsed.beats.length} (standar v2: 5 beat).`);
    }
    if (totalWords < VO_LIMITS.minWords || totalWords > VO_LIMITS.maxWords) {
      errors.push(`Total kata = ${totalWords} (target v2: ${VO_LIMITS.minWords}–${VO_LIMITS.maxWords} kata).`);
    }
    if (hookWords < 1 || hookWords > VO_LIMITS.maxHookWords) {
      errors.push(`Split Hook Beat 1 = ${hookWords} kata (maks ${VO_LIMITS.maxHookWords} kata / ≤ 2,0 dtk).`);
    }
    if (parsed.sfxPocketSec === null || Number.isNaN(parsed.sfxPocketSec)) {
      warnings.push('SFX_POCKET belum didefinisikan (disarankan 0.40–0.45 detik).');
    } else if (parsed.sfxPocketSec > VO_LIMITS.maxPocketSec) {
      errors.push(`SFX_POCKET = ${parsed.sfxPocketSec}s (batas keras AGENTS.md ≤ ${VO_LIMITS.maxPocketSec}s).`);
    }
    if (parsed.isLoop && parsed.beats[4]) {
      const b5 = stripAngleTags(parsed.beats[4].transcript).trim();
      if (/(?<!\.)\.$|[!?]$/.test(b5)) {
        errors.push('Beat 5 Loop tidak boleh diakhiri tanda berhenti mati (. / ! / ?); gunakan "..." atau ",".');
      }
    }
  } else {
    // Teks bebas: beri panduan ringan tanpa memblokir
    if (totalWords < VO_LIMITS.minWords || totalWords > VO_LIMITS.maxWords) {
      warnings.push(`Total ${totalWords} kata (rekomendasi Shorts v2: ${VO_LIMITS.minWords}–${VO_LIMITS.maxWords} kata).`);
    }
    if (parsed.sfxPocketSec !== null && parsed.sfxPocketSec > VO_LIMITS.maxPocketSec) {
      errors.push(`SFX_POCKET = ${parsed.sfxPocketSec}s (maks ${VO_LIMITS.maxPocketSec}s).`);
    }
  }

  if (parsed.angleTags.length > 0) {
    errors.push(`Tag <...> terlarang ditemukan: ${parsed.angleTags.join(', ')} (akan dibersihkan otomatis saat generate).`);
  }
  if (numberPhrases > VO_LIMITS.maxNumberPhrasesWarn) {
    warnings.push(`Frasa angka lisan = ${numberPhrases} (disarankan ≤ ${VO_LIMITS.maxNumberPhrasesWarn} frasa per episode).`);
  }

  return {
    status: errors.length ? 'fail' : warnings.length ? 'warn' : 'pass',
    totalWords,
    hookWords,
    beatCount: parsed.beats.length,
    sfxPocketSec: parsed.sfxPocketSec,
    numberPhrases,
    estSec: Number(estSec.toFixed(2)),
    estHookSec: Number((hookWords / VO_LIMITS.wps).toFixed(2)),
    tailSec,
    errors,
    warnings,
  };
}

// Membaca peta episode folder dari docs/RENCANA-14-HARI.md (Script #NN -> hari-XX-slug)
function loadEpisodeSlugMap(planPath = DEFAULT_PLAN_DOC) {
  const map = new Map();
  if (!fs.existsSync(planPath)) return map;
  const md = fs.readFileSync(planPath, 'utf8');
  // Baris tabel: | **1** | `#05` | `hari-01-layar-hp` | ...
  const re = /^\|\s*\*\*(\d+)\*\*\s*\|\s*`#(\d+)`\s*\|\s*`([^`]+)`/gm;
  let m;
  while ((m = re.exec(md))) {
    map.set(m[2].padStart(2, '0'), { day: Number(m[1]), episodeId: m[3].trim() });
  }
  return map;
}

export function loadScriptCatalog(scriptDocPath = DEFAULT_SCRIPT_DOC, planDocPath = DEFAULT_PLAN_DOC) {
  if (!fs.existsSync(scriptDocPath)) return [];
  const md = fs.readFileSync(scriptDocPath, 'utf8');
  const slugMap = loadEpisodeSlugMap(planDocPath);
  const sections = md.split(/^## SCRIPT #/m).slice(1);

  return sections.map((sec) => {
    const fullSection = '## SCRIPT #' + sec.trim();
    const headerLine = sec.split(/\r?\n/)[0].trim();
    const idMatch = headerLine.match(/^(\d+)/);
    const id = idMatch ? idMatch[1].padStart(2, '0') : '00';
    const dayMatch = headerLine.match(/HARI\s+(\d+)/i);
    const planInfo = slugMap.get(id);
    const day = planInfo?.day ?? (dayMatch ? Number(dayMatch[1]) : null);
    const episodeId = planInfo?.episodeId || `script-${id}`;

    const titleMatch = sec.match(/^###\s*(?:Topik:\s*)?(.+)$/m);
    const title = titleMatch ? titleMatch[1].trim() : headerLine;
    const pilarMatch = sec.match(/\*\*Pilar:\*\*\s*([^·\n]+)/);
    const endingMatch = sec.match(/\*\*Pola Ending:\*\*\s*([^·\n]+)/);
    const codeMatch = sec.match(/```text\r?\n([\s\S]*?)```/);
    const block = codeMatch ? codeMatch[1].trim() : '';

    const parsed = parseVoInput(fullSection, { scriptId: id, title });

    return {
      id,
      day,
      episodeId,
      suggestedFilename: `vo-${episodeId}`,
      title,
      pilar: pilarMatch ? pilarMatch[1].trim() : '',
      endingPattern: endingMatch ? endingMatch[1].trim() : '',
      isLoop: parsed.isLoop,
      rawBlock: block,
      fullSection,
      anchorWord: parsed.anchorWord,
      keywords: parsed.keywords,
      highlights: parsed.highlights,
      lint: parsed.lint,
    };
  });
}

// Baca GEMINI_API_KEY dari env atau file .env lokal (tanpa dependensi dotenv)
export function resolveGeminiApiKey(overrideKey = '') {
  if (overrideKey && overrideKey.trim()) return overrideKey.trim();
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY.trim();
  if (process.env.GOOGLE_API_KEY) return process.env.GOOGLE_API_KEY.trim();

  const envFile = path.join(STUDIO_ROOT, '.env');
  if (fs.existsSync(envFile)) {
    const content = fs.readFileSync(envFile, 'utf8');
    for (const line of content.split(/\r?\n/)) {
      const m = line.match(/^\s*(?:GEMINI_API_KEY|GOOGLE_API_KEY)\s*=\s*["']?([^"'\r\n#]+)["']?/);
      if (m && m[1].trim()) return m[1].trim();
    }
  }
  return '';
}

export async function checkEnvironment() {
  const result = {
    ffmpeg: false,
    ffprobe: false,
    edgeTts: false,
    whisper: false,
    geminiKeyConfigured: Boolean(resolveGeminiApiKey()),
  };

  try {
    await execFileAsync('ffmpeg', ['-version'], { timeout: 5000 });
    result.ffmpeg = true;
  } catch { /* ignore */ }

  try {
    await execFileAsync('ffprobe', ['-version'], { timeout: 5000 });
    result.ffprobe = true;
  } catch { /* ignore */ }

  try {
    const { stdout } = await execFileAsync(
      'python',
      ['-c', 'import importlib.util as u; print("edge", bool(u.find_spec("edge_tts"))); print("whisper", bool(u.find_spec("faster_whisper")))'],
      { timeout: 8000 }
    );
    result.edgeTts = /edge True/.test(stdout);
    result.whisper = /whisper True/.test(stdout);
  } catch { /* ignore */ }

  return result;
}

// --- Engine 1: Edge Neural TTS (Gratis, Zero API Key, Python edge_tts) ---
async function synthEdgeSegments(segments, { voice = 'id-ID-ArdiNeural', rate = '+0%', pitch = '+0Hz' }, tempDir) {
  const jobs = segments.map((seg, idx) => ({
    text: seg.text,
    voice: seg.voice || voice,
    rate: seg.rate || rate,
    pitch: seg.pitch || pitch,
    out: path.join(tempDir, `edge_${idx}.mp3`),
  }));

  const manifestPath = path.join(tempDir, 'edge_jobs.json');
  fs.writeFileSync(manifestPath, JSON.stringify(jobs), 'utf8');

  const pyCode = [
    'import asyncio, json, sys, edge_tts',
    'async def run():',
    '    jobs = json.load(open(sys.argv[1], "r", encoding="utf-8"))',
    '    for j in jobs:',
    '        c = edge_tts.Communicate(j["text"], j["voice"], rate=j["rate"], pitch=j["pitch"])',
    '        await c.save(j["out"])',
    'asyncio.run(run())',
  ].join('\n');

  await execFileAsync('python', ['-c', pyCode, manifestPath], { timeout: 120000 });
  return jobs.map((j) => j.out);
}

// --- Engine 2: Gemini 2.5 Preview TTS REST API (Voice Puck Resmi Channel) ---
async function synthGeminiSegment(text, { apiKey, model = 'gemini-2.5-flash-preview-tts', voice = 'Puck', stylePrompt = BASE_STYLE_PROMPT }, outWavPath) {
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum diisi. Masukkan API key Gemini di kolom pengaturan atau pilih engine "Edge Neural ID (Gratis)".');
  }

  const promptText = stylePrompt && stylePrompt.trim()
    ? `${stylePrompt.trim()}\n\nTranscript:\n${text}`
    : text;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: promptText }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: voice },
          },
        },
      },
    }),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`Gemini TTS API error (${res.status}): ${errBody.slice(0, 400)}`);
  }

  const data = await res.json();
  const part = data?.candidates?.[0]?.content?.parts?.find((p) => p?.inlineData?.data);
  if (!part?.inlineData?.data) {
    throw new Error('Gemini TTS tidak mengembalikan data audio.');
  }

  const mime = String(part.inlineData.mimeType || 'audio/L16;codec=pcm;rate=24000');
  const rawBuf = Buffer.from(part.inlineData.data, 'base64');

  // Jika sudah berupa WAV/MP3 container, tulis langsung; jika raw PCM L16, bungkus lewat ffmpeg
  if (/audio\/(wav|mpeg|mp3|ogg)/i.test(mime)) {
    fs.writeFileSync(outWavPath, rawBuf);
    return outWavPath;
  }

  const rateMatch = mime.match(/rate=(\d+)/i);
  const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
  const rawPcmPath = outWavPath + '.pcm';
  fs.writeFileSync(rawPcmPath, rawBuf);

  await execFileAsync('ffmpeg', [
    '-y', '-v', 'error',
    '-f', 's16le', '-ar', String(sampleRate), '-ac', '1',
    '-i', rawPcmPath,
    '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le',
    outWavPath,
  ], { timeout: 60000 });

  return outWavPath;
}

// Konversi & pangkas hening tepi setiap klip agar sambungan SFX_POCKET presisi tanpa klik
async function normalizeClipToWav(srcPath, destPath, { trimEdges = true } = {}) {
  const filters = [];
  if (trimEdges) {
    // Pangkas keheningan digital di awal & akhir klip (< -48 dB) tanpa memotong konsonan halus
    filters.push('silenceremove=start_periods=1:start_silence=0.02:start_threshold=-48dB');
    filters.push('areverse,silenceremove=start_periods=1:start_silence=0.02:start_threshold=-48dB,areverse');
  }
  filters.push('highpass=f=60');

  await execFileAsync('ffmpeg', [
    '-y', '-v', 'error',
    '-i', srcPath,
    '-af', filters.join(','),
    '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le',
    destPath,
  ], { timeout: 60000 });
  return destPath;
}

export async function probeAudioMetrics(wavPath) {
  const { stdout } = await execFileAsync('ffprobe', [
    '-v', 'error',
    '-show_entries', 'format=duration,size:stream=sample_rate,channels,codec_name',
    '-of', 'json',
    wavPath,
  ], { timeout: 15000 });
  const info = JSON.parse(stdout);
  const durationSec = Number(info?.format?.duration || 0);
  const sizeBytes = Number(info?.format?.size || 0);
  const stream = info?.streams?.[0] || {};

  let meanDb = null;
  let maxDb = null;
  try {
    const { stderr } = await execFileAsync('ffmpeg', [
      '-i', wavPath,
      '-af', 'volumedetect',
      '-f', 'null', '-',
    ], { timeout: 15000 });
    const meanMatch = stderr.match(/mean_volume:\s*([-\d.]+)\s*dB/);
    const maxMatch = stderr.match(/max_volume:\s*([-\d.]+)\s*dB/);
    if (meanMatch) meanDb = Number(meanMatch[1]);
    if (maxMatch) maxDb = Number(maxMatch[1]);
  } catch { /* ignore */ }

  return {
    durationSec: Number(durationSec.toFixed(3)),
    sizeBytes,
    sampleRate: Number(stream.sample_rate || 48000),
    channels: Number(stream.channels || 1),
    codec: stream.codec_name || 'pcm_s16le',
    meanDb,
    maxDb,
  };
}

function sanitizeSlug(name) {
  return String(name || 'vo-custom')
    .toLowerCase()
    .replace(/\.wav$/i, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'vo-custom';
}

// Cari titik potong presisi sebelum Ghost Head (Beat 1 yang ikut dibaca di akhir Part B)
// agar prosodi akhir Beat 5 menggantung alami tanpa falling cadence.
async function findGhostHeadCutSec(wavPath, { baseText, ghostText, totalDurSec }) {
  const ghostTokens = String(ghostText || '')
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const ghostWordCount = ghostTokens.length;
  const firstGhostWord = ghostTokens[0] || '';
  const baseWordCount = Math.max(1, countWords(baseText));

  // Jalur utama: faster-whisper + RMS valley snapping via scripts/tts-whisper.py --find-cut
  const whisperScript = path.join(__dirname, 'tts-whisper.py');
  if (fs.existsSync(whisperScript) && ghostWordCount > 0) {
    try {
      const { stdout } = await execFileAsync(
        'python',
        [whisperScript, '--find-cut', wavPath, String(ghostWordCount), firstGhostWord],
        { timeout: 120000, maxBuffer: 5 * 1024 * 1024 }
      );
      const res = JSON.parse(stdout);
      if (typeof res.cutSec === 'number' && res.cutSec > 0.3 && res.cutSec < totalDurSec - 0.15) {
        return { cutSec: res.cutSec, method: res.method || 'whisper_rms', detail: res };
      }
    } catch {
      // Fallback aman ke estimasi rasio kata + deteksi lembah hening FFmpeg di bawah
    }
  }

  // Fallback tanpa Whisper: estimasi proporsional lalu snap ke jeda hening terdekat
  const estCut = totalDurSec * (baseWordCount / (baseWordCount + Math.max(1, ghostWordCount)));
  let bestCut = estCut;
  try {
    const { stderr } = await execFileAsync(
      'ffmpeg',
      ['-i', wavPath, '-af', 'silencedetect=noise=-38dB:d=0.04', '-f', 'null', '-'],
      { timeout: 20000 }
    );
    const mids = [];
    const starts = [...stderr.matchAll(/silence_start:\s*([0-9.]+)/g)].map((m) => Number(m[1]));
    const ends = [...stderr.matchAll(/silence_end:\s*([0-9.]+)/g)].map((m) => Number(m[1]));
    for (let i = 0; i < Math.min(starts.length, ends.length); i++) {
      mids.push((starts[i] + ends[i]) / 2);
    }
    let minDiff = 0.55;
    for (const mid of mids) {
      const diff = Math.abs(mid - estCut);
      if (diff < minDiff && mid > 0.3 && mid < totalDurSec - 0.15) {
        minDiff = diff;
        bestCut = mid;
      }
    }
  } catch { /* ignore */ }

  return {
    cutSec: Number(Math.max(0.3, Math.min(totalDurSec - 0.15, bestCut)).toFixed(3)),
    method: 'fallback_proportional_silence',
    detail: { estCut: Number(estCut.toFixed(3)) },
  };
}

// Pipeline lengkap sintesis VO Bahasa Indonesia -> WAV 48 kHz mono PCM s16le siap pakai short-studio
export async function synthesizeVo(options) {
  const {
    rawText = '',
    engine = 'edge', // 'edge' | 'gemini'
    voice = engine === 'gemini' ? 'Puck' : 'id-ID-ArdiNeural',
    geminiModel = 'gemini-2.5-flash-preview-tts',
    geminiApiKey = '',
    stylePrompt = BASE_STYLE_PROMPT,
    takeMode = 'split-pocket', // 'single-take' | 'split-pocket' | 'per-beat'
    rate = '+0%',
    pitch = '+0Hz',
    applyPhonetics = false,
    sfxPocketOverride = null,
    deadTailOverride = null,
    leadSilenceSec = null,
    loopGhostSplice = true,
    filename = '',
    outDir = TTS_OUTPUT_DIR,
  } = options;

  let effectiveText = String(rawText || '');
  let phoneticApplied = [];
  if (applyPhonetics) {
    const res = applyPhoneticDict(effectiveText);
    effectiveText = res.text;
    phoneticApplied = res.applied;
  }

  const parsed = parseVoInput(effectiveText);
  if (parsed.lint.totalWords === 0) {
    throw new Error('Teks naskah kosong. Tempel naskah VO terlebih dahulu.');
  }

  const pocketSec = sfxPocketOverride !== null && sfxPocketOverride !== '' && !Number.isNaN(Number(sfxPocketOverride))
    ? Math.max(0, Math.min(1.5, Number(sfxPocketOverride)))
    : (parsed.sfxPocketSec ?? 0);

  const effectiveLeadSec = leadSilenceSec !== null && leadSilenceSec !== '' && !Number.isNaN(Number(leadSilenceSec))
    ? Math.max(0, Math.min(0.5, Number(leadSilenceSec)))
    : (parsed.isLoop ? VO_LIMITS.leadLoopSec : VO_LIMITS.leadSilenceSec);

  const tailSec = deadTailOverride !== null && deadTailOverride !== '' && !Number.isNaN(Number(deadTailOverride))
    ? Math.max(0.01, Math.min(1.0, Number(deadTailOverride)))
    : (parsed.isLoop ? VO_LIMITS.tailLoopSec : VO_LIMITS.tailCtaSec);

  const apiKey = engine === 'gemini' ? resolveGeminiApiKey(geminiApiKey) : '';

  fs.mkdirSync(outDir, { recursive: true });
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'short-studio-tts-'));

  try {
    // Susun segmen sintesis + celah antar segmen
    const segments = [];
    const gapsAfterSec = [];
    let pocketSegmentIndex = -1;

    const cleanBeats = parsed.beats.map((b) => ({
      ...b,
      cleanText: stripAngleTags(b.transcript),
    })).filter((b) => b.cleanText);

    if (takeMode === 'per-beat' && cleanBeats.length > 1) {
      for (let i = 0; i < cleanBeats.length; i++) {
        const b = cleanBeats[i];
        // Prosodi halus untuk Edge TTS bila mode per-beat (tanpa ekstrem)
        let beatRate = rate;
        let beatPitch = pitch;
        if (engine === 'edge' && rate === '+0%' && pitch === '+0Hz') {
          if (i === 0) { beatRate = '+4%'; beatPitch = '+2Hz'; } // Hook tajam
          else if (i === 2) { beatRate = '-2%'; beatPitch = '-1Hz'; } // Pre-impact menahan
          else if (i === 3) { beatRate = '+3%'; beatPitch = '+2Hz'; } // Twist terang
        }
        segments.push({
          text: b.cleanText,
          stylePrompt: b.style ? `${stylePrompt}\n\nBeat direction: ${b.style}` : stylePrompt,
          rate: beatRate,
          pitch: beatPitch,
        });
        if (i < cleanBeats.length - 1) {
          const isPocketHere = parsed.sfxPocketAfterBeat === i + 1 && pocketSec > 0;
          if (isPocketHere) {
            gapsAfterSec.push(pocketSec);
            pocketSegmentIndex = i;
          } else {
            gapsAfterSec.push(0.18); // Jeda napas natural antar beat
          }
        }
      }
    } else if (takeMode === 'split-pocket' && parsed.partBText && pocketSec > 0) {
      // 2 bagian utuh dengan SFX_POCKET presisi mutlak di antara Beat 3 & Beat 4
      segments.push({ text: parsed.partAText, stylePrompt, rate, pitch });
      segments.push({ text: parsed.partBText, stylePrompt, rate, pitch });
      gapsAfterSec.push(pocketSec);
      pocketSegmentIndex = 0;
    } else {
      // Single-Take penuh (1 panggilan)
      segments.push({ text: parsed.cleanSingleTakeText, stylePrompt, rate, pitch });
    }

    // Ghost-Head Prosody Splice (v3 Infinite Loop):
    // Tempel teks Beat 1 di belakang segmen terakhir agar intonasi Beat 5 menggantung alami,
    // lalu potong presisi tepat sebelum onset kata pertama Beat 1.
    const useGhostSplice = Boolean(loopGhostSplice && parsed.isLoop && cleanBeats.length >= 2 && segments.length >= 1);
    const ghostHeadText = useGhostSplice ? cleanBeats[0].cleanText : '';
    const lastSegBaseText = useGhostSplice ? segments[segments.length - 1].text : '';
    if (useGhostSplice) {
      const lastSeg = segments[segments.length - 1];
      const bridgedBase = lastSeg.text.trim().replace(/\.{2,}$/, ',');
      const ghostLower = ghostHeadText.charAt(0).toLowerCase() + ghostHeadText.slice(1);
      lastSeg.text = `${bridgedBase} ${ghostLower}`;
    }

    // Jalankan sintesis per engine
    const rawClipPaths = [];
    if (engine === 'edge') {
      const files = await synthEdgeSegments(segments, { voice, rate, pitch }, tempDir);
      rawClipPaths.push(...files);
    } else if (engine === 'gemini') {
      for (let i = 0; i < segments.length; i++) {
        const outP = path.join(tempDir, `gemini_${i}.wav`);
        await synthGeminiSegment(
          segments[i].text,
          { apiKey, model: geminiModel, voice, stylePrompt: segments[i].stylePrompt },
          outP
        );
        rawClipPaths.push(outP);
      }
    } else {
      throw new Error(`Engine TTS tidak dikenal: ${engine}`);
    }

    // Normalisasi setiap klip ke WAV 48kHz mono + ukur durasi untuk koordinat SFX_POCKET presisi
    const normClips = [];
    const clipDurations = [];
    let ghostSpliceInfo = { enabled: false };
    for (let i = 0; i < rawClipPaths.length; i++) {
      const normPath = path.join(tempDir, `norm_${i}.wav`);
      await normalizeClipToWav(rawClipPaths[i], normPath, { trimEdges: true });
      const m = await probeAudioMetrics(normPath);

      if (useGhostSplice && i === rawClipPaths.length - 1) {
        const cut = await findGhostHeadCutSec(normPath, {
          baseText: lastSegBaseText,
          ghostText: ghostHeadText,
          totalDurSec: m.durationSec,
        });
        const splicedPath = path.join(tempDir, `spliced_${i}.wav`);
        const fadeOutStart = Math.max(0, cut.cutSec - 0.007);
        await execFileAsync('ffmpeg', [
          '-y', '-v', 'error',
          '-i', normPath,
          '-af', `atrim=0:${cut.cutSec.toFixed(4)},asetpts=PTS-STARTPTS,afade=t=out:st=${fadeOutStart.toFixed(4)}:d=0.007`,
          '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le',
          splicedPath,
        ], { timeout: 60000 });
        const ms = await probeAudioMetrics(splicedPath);
        normClips.push(splicedPath);
        clipDurations.push(ms.durationSec);
        ghostSpliceInfo = {
          enabled: true,
          method: cut.method,
          ghostHeadText,
          rawLastClipDurSec: m.durationSec,
          cutSec: cut.cutSec,
          splicedLastClipDurSec: ms.durationSec,
          detail: cut.detail,
        };
      } else {
        normClips.push(normPath);
        clipDurations.push(m.durationSec);
      }
    }

    // Rakit timeline final: [leadSilence] + clip0 + [gap0] + clip1 + ... + [tailSilence]
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const baseName = sanitizeSlug(filename || (parsed.scriptId ? `vo-script-${parsed.scriptId}` : `vo-${stamp}`));
    const finalFileName = `${baseName}.wav`;
    const finalPath = path.join(outDir, finalFileName);

    const ffArgs = ['-y', '-v', 'error'];
    for (const clip of normClips) ffArgs.push('-i', clip);

    const filterParts = [];
    const concatInputs = [];
    let cursorSec = 0;
    let sfxPocketRange = null;

    if (effectiveLeadSec > 0) {
      filterParts.push(`anullsrc=r=48000:cl=mono,atrim=duration=${effectiveLeadSec.toFixed(4)}[lead]`);
      concatInputs.push('[lead]');
      cursorSec += effectiveLeadSec;
    }

    for (let i = 0; i < normClips.length; i++) {
      const d = clipDurations[i];
      const fade = Math.min(0.008, d / 4);
      filterParts.push(
        `[${i}:a]afade=t=in:st=0:d=${fade.toFixed(4)},afade=t=out:st=${Math.max(0, d - fade).toFixed(4)}:d=${fade.toFixed(4)}[c${i}]`
      );
      concatInputs.push(`[c${i}]`);
      cursorSec += d;

      if (i < gapsAfterSec.length && gapsAfterSec[i] > 0) {
        const g = gapsAfterSec[i];
        filterParts.push(`anullsrc=r=48000:cl=mono,atrim=duration=${g.toFixed(4)}[g${i}]`);
        concatInputs.push(`[g${i}]`);
        if (i === pocketSegmentIndex) {
          sfxPocketRange = {
            start: Number(cursorSec.toFixed(3)),
            end: Number((cursorSec + g).toFixed(3)),
            duration: Number(g.toFixed(3)),
            anchorWord: parsed.anchorWord || '',
          };
        }
        cursorSec += g;
      }
    }

    if (tailSec > 0) {
      filterParts.push(`anullsrc=r=48000:cl=mono,atrim=duration=${tailSec.toFixed(4)}[tail]`);
      concatInputs.push('[tail]');
    }

    const fc = `${filterParts.join(';')};${concatInputs.join('')}concat=n=${concatInputs.length}:v=0:a=1[out]`;
    ffArgs.push('-filter_complex', fc, '-map', '[out]', '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', finalPath);

    await execFileAsync('ffmpeg', ffArgs, { timeout: 60000 });

    const metrics = await probeAudioMetrics(finalPath);
    const speechWindowSec = Math.max(0.1, metrics.durationSec - effectiveLeadSec - tailSec - (sfxPocketRange?.duration || 0));
    const actualWps = Number((parsed.lint.totalWords / speechWindowSec).toFixed(2));
    const seamSilenceSec = Number((effectiveLeadSec + tailSec).toFixed(3));

    // Simpan sidecar metadata JSON agar riwayat & Whisper audit bisa langsung membacanya
    const meta = {
      fileName: finalFileName,
      filePath: finalPath,
      createdAt: new Date().toISOString(),
      engine,
      voice,
      geminiModel: engine === 'gemini' ? geminiModel : null,
      takeMode,
      rate: engine === 'edge' ? rate : null,
      pitch: engine === 'edge' ? pitch : null,
      phoneticApplied,
      scriptId: parsed.scriptId,
      title: parsed.title,
      isLoop: parsed.isLoop,
      loop: {
        enabled: parsed.isLoop,
        ghostHeadSpliced: ghostSpliceInfo.enabled,
        ghostHeadMethod: ghostSpliceInfo.method || null,
        ghostCutSec: ghostSpliceInfo.cutSec ?? null,
        leadSilenceSec: effectiveLeadSec,
        tailSilenceSec: tailSec,
        seamSilenceSec,
        seamPass: !parsed.isLoop || seamSilenceSec <= VO_LIMITS.maxSeamSilenceSec,
        visualCtaCard: parsed.visualCtaCard || '',
      },
      totalWords: parsed.lint.totalWords,
      actualWps,
      targetWps: VO_LIMITS.wps,
      leadSilenceSec: effectiveLeadSec,
      tailSec,
      sfxPocketRange,
      keywords: parsed.keywords,
      highlights: parsed.highlights,
      beats: parsed.beats,
      cleanTranscript: parsed.cleanSingleTakeText,
      metrics,
    };
    fs.writeFileSync(finalPath.replace(/\.wav$/i, '.meta.json'), JSON.stringify(meta, null, 2), 'utf8');

    return meta;
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

export async function convertWavToMp3(wavPath, mp3Path) {
  await execFileAsync('ffmpeg', [
    '-y', '-v', 'error',
    '-i', wavPath,
    '-codec:a', 'libmp3lame',
    '-b:a', '192k',
    '-ar', '48000',
    mp3Path,
  ], { timeout: 60000 });
  return mp3Path;
}

export function listGeneratedHistory(outDir = TTS_OUTPUT_DIR) {
  if (!fs.existsSync(outDir)) return [];
  const files = fs.readdirSync(outDir)
    .filter((f) => f.endsWith('.wav'))
    .map((f) => {
      const fullPath = path.join(outDir, f);
      const stat = fs.statSync(fullPath);
      const metaPath = fullPath.replace(/\.wav$/i, '.meta.json');
      let meta = null;
      if (fs.existsSync(metaPath)) {
        try { meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')); } catch { /* ignore */ }
      }
      return {
        fileName: f,
        sizeBytes: stat.size,
        mtimeMs: stat.mtimeMs,
        createdAt: meta?.createdAt || stat.mtime.toISOString(),
        engine: meta?.engine || 'unknown',
        voice: meta?.voice || '',
        durationSec: meta?.metrics?.durationSec ?? null,
        actualWps: meta?.actualWps ?? null,
        totalWords: meta?.totalWords ?? null,
        title: meta?.title || '',
        scriptId: meta?.scriptId || '',
        sfxPocketRange: meta?.sfxPocketRange || null,
      };
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs);
  return files.slice(0, 30);
}
