#!/usr/bin/env node
// Aplikasi TTS Bahasa Indonesia (Server Web + CLI) untuk short-studio.
// Alur Paste -> Generate -> Download, selaras penuh dengan Script VO v2.
//
// Jalankan Web Studio:
//   npm run tts
//   node scripts/tts-studio.mjs
//
// Jalankan langsung lewat CLI:
//   node scripts/tts-studio.mjs --list
//   node scripts/tts-studio.mjs --generate --script 01
//   node scripts/tts-studio.mjs --generate --text "Gerimis tipis lebih mematikan." --out vo-tes

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import {
  STUDIO_ROOT,
  TTS_OUTPUT_DIR,
  VO_LIMITS,
  BASE_STYLE_PROMPT,
  GEMINI_VOICES,
  EDGE_VOICES,
  PHONETIC_RULES,
  parseVoInput,
  applyPhoneticDict,
  loadScriptCatalog,
  checkEnvironment,
  synthesizeVo,
  convertWavToMp3,
  listGeneratedHistory,
} from './tts-vo-lib.mjs';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HTML_PATH = path.join(STUDIO_ROOT, 'tts-studio.html');
const WHISPER_HELPER = path.join(__dirname, 'tts-whisper.py');

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Payload terlalu besar (maks 2 MB).'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const str = Buffer.concat(chunks).toString('utf8').trim();
        resolve(str ? JSON.parse(str) : {});
      } catch (err) {
        reject(new Error(`JSON tidak valid: ${err.message}`));
      }
    });
    req.on('error', reject);
  });
}

function safeOutputPath(fileName) {
  const clean = path.basename(String(fileName || ''));
  if (!clean || clean.includes('..') || !/^[a-zA-Z0-9._-]+$/.test(clean)) return null;
  const resolved = path.resolve(TTS_OUTPUT_DIR, clean);
  if (!resolved.startsWith(path.resolve(TTS_OUTPUT_DIR))) return null;
  return resolved;
}

function streamFileWithRange(req, res, filePath, contentType, downloadName = null) {
  const stat = fs.statSync(filePath);
  const total = stat.size;
  const headers = {
    'Content-Type': contentType,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-store',
  };
  if (downloadName) {
    headers['Content-Disposition'] = `attachment; filename="${downloadName}"`;
  }

  const range = req.headers.range;
  if (range && !downloadName) {
    const match = range.match(/bytes=(\d*)-(\d*)/);
    if (match) {
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
      if (start >= 0 && start <= end && end < total) {
        res.writeHead(206, {
          ...headers,
          'Content-Range': `bytes ${start}-${end}/${total}`,
          'Content-Length': end - start + 1,
        });
        fs.createReadStream(filePath, { start, end }).pipe(res);
        return;
      }
    }
  }

  res.writeHead(200, { ...headers, 'Content-Length': total });
  fs.createReadStream(filePath).pipe(res);
}

export function startTtsServer(port = Number(process.env.PORT || 4175)) {
  fs.mkdirSync(TTS_OUTPUT_DIR, { recursive: true });

  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      try {
        const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
        const pathname = decodeURIComponent(reqUrl.pathname);

        // Halaman utama Web Studio
        if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html' || pathname === '/tts-studio.html')) {
          if (!fs.existsSync(HTML_PATH)) {
            res.writeHead(404);
            res.end('tts-studio.html tidak ditemukan.');
            return;
          }
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
          fs.createReadStream(HTML_PATH).pipe(res);
          return;
        }

        // Bootstrap data: 14 script live dari docs/SCRIPT-VO-14-HARI.md + status engine + riwayat
        if (req.method === 'GET' && pathname === '/api/bootstrap') {
          const [env, scripts] = await Promise.all([
            checkEnvironment(),
            Promise.resolve(loadScriptCatalog()),
          ]);
          sendJson(res, 200, {
            env,
            limits: VO_LIMITS,
            baseStylePrompt: BASE_STYLE_PROMPT,
            geminiVoices: GEMINI_VOICES,
            edgeVoices: EDGE_VOICES,
            phoneticRules: PHONETIC_RULES.map(({ from, to, note }) => ({ from, to, note })),
            scripts,
            history: listGeneratedHistory(),
          });
          return;
        }

        if (req.method === 'GET' && pathname === '/api/history') {
          sendJson(res, 200, { history: listGeneratedHistory() });
          return;
        }

        // Parse & lint real-time naskah yang ditempel user
        if (req.method === 'POST' && pathname === '/api/parse') {
          const body = await readJsonBody(req);
          const parsed = parseVoInput(body.rawText || '');
          sendJson(res, 200, { parsed });
          return;
        }

        // Terapkan kamus fonetik resmi Bahasa Indonesia (§0.C)
        if (req.method === 'POST' && pathname === '/api/phonetic') {
          const body = await readJsonBody(req);
          const result = applyPhoneticDict(body.rawText || '');
          sendJson(res, 200, result);
          return;
        }

        // Generate Audio TTS Bahasa Indonesia
        if (req.method === 'POST' && pathname === '/api/generate') {
          const body = await readJsonBody(req);
          const meta = await synthesizeVo({
            rawText: body.rawText,
            engine: body.engine || 'edge',
            voice: body.voice,
            geminiModel: body.geminiModel || 'gemini-2.5-flash-preview-tts',
            geminiApiKey: body.geminiApiKey || '',
            stylePrompt: body.stylePrompt ?? BASE_STYLE_PROMPT,
            takeMode: body.takeMode || 'split-pocket',
            rate: body.rate || '+0%',
            pitch: body.pitch || '+0Hz',
            applyPhonetics: Boolean(body.applyPhonetics),
            sfxPocketOverride: body.sfxPocketOverride ?? null,
            deadTailOverride: body.deadTailOverride ?? null,
            leadSilenceSec: body.leadSilenceSec ?? null,
            loopGhostSplice: body.loopGhostSplice !== false,
            filename: body.filename || '',
          });

          const encoded = encodeURIComponent(meta.fileName);
          sendJson(res, 200, {
            meta,
            audioUrl: `/api/audio/${encoded}?t=${Date.now()}`,
            downloadWavUrl: `/api/audio/${encoded}?download=1`,
            downloadMp3Url: `/api/audio/${encoded}?format=mp3&download=1`,
            history: listGeneratedHistory(),
          });
          return;
        }

        // Stream / Download WAV atau MP3
        if (req.method === 'GET' && pathname.startsWith('/api/audio/')) {
          const fileName = pathname.slice('/api/audio/'.length);
          const wavPath = safeOutputPath(fileName);
          if (!wavPath || !wavPath.endsWith('.wav') || !fs.existsSync(wavPath)) {
            sendJson(res, 404, { error: 'File audio tidak ditemukan.' });
            return;
          }
          const format = reqUrl.searchParams.get('format') || 'wav';
          const isDownload = reqUrl.searchParams.get('download') === '1';

          if (format === 'mp3') {
            const mp3Path = wavPath.replace(/\.wav$/i, '.mp3');
            if (!fs.existsSync(mp3Path) || fs.statSync(mp3Path).mtimeMs < fs.statSync(wavPath).mtimeMs) {
              await convertWavToMp3(wavPath, mp3Path);
            }
            streamFileWithRange(req, res, mp3Path, 'audio/mpeg', isDownload ? path.basename(mp3Path) : null);
            return;
          }

          streamFileWithRange(req, res, wavPath, 'audio/wav', isDownload ? path.basename(wavPath) : null);
          return;
        }

        // Simpan 1-klik langsung ke folder episodes/
        if (req.method === 'POST' && pathname === '/api/save-episode') {
          const body = await readJsonBody(req);
          const wavPath = safeOutputPath(body.fileName);
          if (!wavPath || !fs.existsSync(wavPath)) {
            sendJson(res, 404, { error: 'File audio sumber tidak ditemukan.' });
            return;
          }
          const episodesDir = path.join(STUDIO_ROOT, 'episodes');
          fs.mkdirSync(episodesDir, { recursive: true });
          const targetName = path.basename(String(body.targetName || path.basename(wavPath)))
            .replace(/[^a-zA-Z0-9._-]+/g, '-');
          const safeTarget = targetName.endsWith('.wav') ? targetName : `${targetName}.wav`;
          const destPath = path.resolve(episodesDir, safeTarget);
          if (!destPath.startsWith(path.resolve(episodesDir))) {
            sendJson(res, 400, { error: 'Nama file tujuan tidak valid.' });
            return;
          }
          fs.copyFileSync(wavPath, destPath);
          sendJson(res, 200, {
            savedPath: path.relative(STUDIO_ROOT, destPath).replace(/\\/g, '/'),
            absolutePath: destPath,
          });
          return;
        }

        // Audit artikulasi faster-whisper + hasilkan words_ref.json (v2)
        if (req.method === 'POST' && pathname === '/api/whisper') {
          const body = await readJsonBody(req);
          const wavPath = safeOutputPath(body.fileName);
          if (!wavPath || !fs.existsSync(wavPath)) {
            sendJson(res, 404, { error: 'File WAV tidak ditemukan untuk diaudit.' });
            return;
          }
          const metaPath = wavPath.replace(/\.wav$/i, '.meta.json');
          const { stdout } = await execFileAsync('python', [WHISPER_HELPER, wavPath, metaPath], {
            timeout: 180000,
            maxBuffer: 10 * 1024 * 1024,
          });
          const audit = JSON.parse(stdout);
          const wordsRefName = path.basename(wavPath).replace(/\.wav$/i, '.words_ref.json');
          const wordsRefPath = path.join(TTS_OUTPUT_DIR, wordsRefName);
          fs.writeFileSync(wordsRefPath, JSON.stringify(audit.wordsRef, null, 2), 'utf8');

          sendJson(res, 200, {
            ...audit,
            wordsRefFileName: wordsRefName,
            downloadWordsRefUrl: `/api/words-ref/${encodeURIComponent(wordsRefName)}`,
          });
          return;
        }

        if (req.method === 'GET' && pathname.startsWith('/api/words-ref/')) {
          const fileName = pathname.slice('/api/words-ref/'.length);
          const refPath = safeOutputPath(fileName);
          if (!refPath || !refPath.endsWith('.json') || !fs.existsSync(refPath)) {
            sendJson(res, 404, { error: 'File words_ref.json tidak ditemukan.' });
            return;
          }
          streamFileWithRange(req, res, refPath, 'application/json; charset=utf-8', path.basename(refPath));
          return;
        }

        if (req.method === 'DELETE' && pathname.startsWith('/api/history/')) {
          const fileName = pathname.slice('/api/history/'.length);
          const wavPath = safeOutputPath(fileName);
          if (!wavPath || !wavPath.endsWith('.wav')) {
            sendJson(res, 400, { error: 'Nama file tidak valid.' });
            return;
          }
          for (const ext of ['.wav', '.mp3', '.meta.json', '.words_ref.json']) {
            const p = wavPath.replace(/\.wav$/i, ext);
            if (fs.existsSync(p)) fs.unlinkSync(p);
          }
          sendJson(res, 200, { ok: true, history: listGeneratedHistory() });
          return;
        }

        sendJson(res, 404, { error: 'Endpoint tidak ditemukan.' });
      } catch (err) {
        sendJson(res, 500, { error: err?.message || String(err) });
      }
    });

    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

// --- Mode CLI Langsung ---
function parseCliArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        args[key] = true;
      } else {
        args[key] = next;
        i++;
      }
    }
  }
  return args;
}

async function runCli() {
  const args = parseCliArgs(process.argv.slice(2));

  if (args.list) {
    const catalog = loadScriptCatalog();
    console.log(`Daftar ${catalog.length} Script VO v2 (docs/SCRIPT-VO-14-HARI.md):\n`);
    for (const s of catalog) {
      const dayLabel = s.day ? `Hari ${String(s.day).padStart(2, '0')}` : 'Hari --';
      console.log(`  #${s.id} | ${dayLabel} | ${s.lint.totalWords} kata (~${s.lint.estSec}s) | ${s.title}`);
    }
    return;
  }

  if (args.generate) {
    let rawText = '';
    let filename = args.out || '';

    if (args.script) {
      const wanted = String(args.script).replace(/^#/, '').padStart(2, '0');
      const found = loadScriptCatalog().find((s) => s.id === wanted);
      if (!found) {
        console.error(`Script #${wanted} tidak ditemukan di docs/SCRIPT-VO-14-HARI.md`);
        process.exit(1);
      }
      rawText = found.fullSection;
      if (!filename) filename = found.suggestedFilename;
      console.log(`Memuat Script #${found.id} (${found.title})...`);
    } else if (args.file) {
      const fp = path.resolve(process.cwd(), String(args.file));
      rawText = fs.readFileSync(fp, 'utf8');
      if (!filename) filename = path.basename(fp, path.extname(fp));
    } else if (args.text) {
      rawText = String(args.text);
    } else {
      console.error('Gunakan --script <01..14>, --file <path>, atau --text "<teks>"');
      process.exit(1);
    }

    const engine = args.engine || 'edge';
    const voice = args.voice || (engine === 'gemini' ? 'Puck' : 'id-ID-ArdiNeural');
    const takeMode = args.mode || 'split-pocket';
    const loopGhostSplice = !args['no-ghost-splice'];

    console.log(`Generating TTS [${engine} / ${voice} / ${takeMode}${loopGhostSplice ? ' / ghost-splice' : ''}]...`);
    const meta = await synthesizeVo({
      rawText,
      engine,
      voice,
      takeMode,
      rate: args.rate || '+0%',
      pitch: args.pitch || '+0Hz',
      applyPhonetics: Boolean(args.phonetic),
      loopGhostSplice,
      filename,
    });

    console.log(`\nSelesai!`);
    console.log(`  WAV     : ${path.relative(STUDIO_ROOT, meta.filePath)}`);
    console.log(`  Durasi  : ${meta.metrics.durationSec} detik (${meta.totalWords} kata, ${meta.actualWps} kata/dtk)`);
    console.log(`  Format  : ${meta.metrics.sampleRate} Hz, ${meta.metrics.channels}ch, ${meta.metrics.codec}`);
    if (meta.loop?.enabled) {
      console.log(`  Loop    : seam=${(meta.loop.seamSilenceSec * 1000).toFixed(0)} ms (${meta.loop.seamPass ? 'PASS' : 'WARN'}) | ghostSplice=${meta.loop.ghostHeadSpliced ? meta.loop.ghostHeadMethod : 'off'}`);
    }
    if (meta.sfxPocketRange) {
      console.log(`  Pocket  : ${meta.sfxPocketRange.start}s - ${meta.sfxPocketRange.end}s (${meta.sfxPocketRange.duration}s)`);
    }
    return;
  }

  // Default: jalankan server web lokal
  const port = Number(args.port || process.env.PORT || 4175);
  const { url } = await startTtsServer(port);
  console.log(`========================================================`);
  console.log(`  SHORT-STUDIO TTS BAHASA INDONESIA (v2 VO-First)`);
  console.log(`  Buka di browser : ${url}`);
  console.log(`  Alur            : Paste / Pilih Script -> Generate -> Download`);
  console.log(`  Output folder   : output/tts/`);
  console.log(`========================================================`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli().catch((err) => {
    console.error('Error:', err.message || err);
    process.exit(1);
  });
}
