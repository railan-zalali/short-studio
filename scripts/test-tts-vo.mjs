#!/usr/bin/env node
// Self-check otomatis untuk aplikasi TTS Bahasa Indonesia (short-studio v2).
// Memverifikasi parser 14 script VO v2, kamus fonetik, server HTTP, dan generate audio WAV+MP3 nyata.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  TTS_OUTPUT_DIR,
  loadScriptCatalog,
  parseVoInput,
  applyPhoneticDict,
  probeAudioMetrics,
} from './tts-vo-lib.mjs';
import { startTtsServer } from './tts-studio.mjs';
import {
  computeFrameLockedDuration,
  wrapTailIntoHead,
  measureCircularSeamStep,
} from './loop-audio-utils.mjs';
import { runLoopSeamQa } from './loop-seam-qa.mjs';

// 1. Verifikasi seluruh 14 script di docs/SCRIPT-VO-14-HARI.md (v3 100% Infinite Loop)
const catalog = loadScriptCatalog();
assert.equal(catalog.length, 14, `Harus memuat 14 script, ditemukan ${catalog.length}`);

const loopIds = catalog.filter((s) => s.isLoop).map((s) => s.id).sort();
assert.equal(loopIds.length, 14, `Seluruh 14 script v3 wajib Infinite Loop, ditemukan ${loopIds.length}`);

for (const s of catalog) {
  const p = parseVoInput(s.fullSection);
  assert.equal(p.modeDetected, 'script_v2', `Script #${s.id} harus terdeteksi script_v2`);
  assert.equal(p.beats.length, 5, `Script #${s.id} harus punya 5 beat`);
  assert.equal(p.isLoop, true, `Script #${s.id} wajib isLoop=true`);
  assert.ok(p.visualCtaCard.length > 10, `Script #${s.id} wajib punya Visual CTA Card`);
  assert.ok(p.loopBridgeTest.includes('→'), `Script #${s.id} wajib punya Uji Sambungan Loop Harfiah`);
  assert.equal(p.lint.errors.length, 0, `Script #${s.id} lint error: ${p.lint.errors.join('; ')}`);
  assert.ok(p.sfxPocketSec !== null && p.sfxPocketSec <= 0.45, `Script #${s.id} SFX_POCKET tidak valid`);
  assert.ok(!/\[BEAT|STYLE:|TRANSCRIPT:|SFX_POCKET:/i.test(p.cleanSingleTakeText), `Script #${s.id} masih bocor label sutradara`);
  assert.ok(p.partAText.length > 10 && p.partBText.length > 10, `Script #${s.id} gagal pisah part A/B untuk SFX_POCKET`);
}
console.log('✓ 1/6: 14/14 script docs/SCRIPT-VO-14-HARI.md terparse & lolos kontrak v3 100% Infinite Loop.');

// 2. Verifikasi kamus fonetik & pembersihan tag <...> pada paste baru
const rawSample = `[BEAT 1 — Hook]
STYLE: Punchy opener
TRANSCRIPT: Tabung LPG <breath> dan HP pakai casing!

SFX_POCKET: 0.45 detik

[BEAT 2 — Twist]
TRANSCRIPT: Naik KRL lewat Sundaland bareng Karl von Drais.`;

const phon = applyPhoneticDict(rawSample);
assert.ok(phon.text.includes('el-pi-ji'), 'LPG harus berubah ke el-pi-ji');
assert.ok(phon.text.includes('ha-pe'), 'HP harus berubah ke ha-pe');
assert.ok(phon.text.includes('ke-sing'), 'casing harus berubah ke ke-sing');
assert.ok(phon.text.includes('ka-er-el'), 'KRL harus berubah ke ka-er-el');
assert.ok(phon.text.includes('Sunda-land'), 'Sundaland harus berubah ke Sunda-land');
assert.ok(phon.text.includes('Karl fon Drais'), 'Karl von Drais harus berubah ke Karl fon Drais');

const parsedCustom = parseVoInput(rawSample);
assert.equal(parsedCustom.angleTags.length, 1, 'Tag <breath> harus terdeteksi oleh linter');
assert.ok(!parsedCustom.cleanSingleTakeText.includes('<breath>'), 'Tag <breath> wajib dibuang di teks bersih');
console.log('✓ 2/6: Kamus fonetik §0.C & pembersihan tag <...> lulus.');

// 3. Verifikasi HTTP Server + end-to-end Paste -> Generate (Ghost-Head Loop Splice) -> Download (WAV & MP3)
const { server, url } = await startTtsServer(0);
const testSlug = 'vo-selftest-smoke';
try {
  const bootRes = await fetch(`${url}/api/bootstrap`);
  assert.equal(bootRes.status, 200);
  const boot = await bootRes.json();
  assert.equal(boot.scripts.length, 14);
  assert.equal(boot.env.ffmpeg, true, 'FFmpeg wajib tersedia');
  assert.equal(boot.env.edgeTts, true, 'Edge TTS wajib tersedia');

  const htmlRes = await fetch(`${url}/`);
  assert.equal(htmlRes.status, 200);
  const html = await htmlRes.text();
  assert.ok(html.includes('short-studio TTS Indonesia'));
  console.log('✓ 3/6: Server HTTP, HTML UI, dan /api/bootstrap lulus.');

  // Generate audio Infinite Loop nyata dengan SFX_POCKET 0.45 detik + Ghost-Head Prosody Splice
  const genRes = await fetch(`${url}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      rawText: `[BEAT 1 — Hook]\nTRANSCRIPT: Gerimis tipis lebih mematikan.\n\nSFX_POCKET: 0.45 detik\n\n[BEAT 5 — Loop]\nTRANSCRIPT: Makanya jangan pernah tertipu hujan kecil, karena bagi pemotor...`,
      engine: 'edge',
      voice: 'id-ID-ArdiNeural',
      takeMode: 'split-pocket',
      loopGhostSplice: true,
      filename: testSlug,
    }),
  });
  assert.equal(genRes.status, 200, `Generate gagal: ${genRes.status}`);
  const genData = await genRes.json();
  assert.equal(genData.meta.fileName, `${testSlug}.wav`);
  assert.equal(genData.meta.metrics.sampleRate, 48000);
  assert.equal(genData.meta.metrics.channels, 1);
  assert.equal(genData.meta.metrics.codec, 'pcm_s16le');
  assert.equal(genData.meta.isLoop, true);
  assert.equal(genData.meta.loop.ghostHeadSpliced, true, 'Ghost-Head Prosody Splice wajib aktif pada naskah loop');
  assert.ok(genData.meta.loop.seamSilenceSec <= 0.06, `Seam silence harus <= 0.06s, terukur ${genData.meta.loop.seamSilenceSec}s`);
  assert.ok(genData.meta.metrics.durationSec > 2.5, 'Durasi WAV terlalu pendek');
  assert.ok(genData.meta.sfxPocketRange && Math.abs(genData.meta.sfxPocketRange.duration - 0.45) < 0.02, 'SFX_POCKET harus presisi 0.45s');

  // Uji endpoint download WAV & MP3
  const wavDl = await fetch(`${url}${genData.downloadWavUrl}`);
  assert.equal(wavDl.status, 200);
  assert.ok((await wavDl.arrayBuffer()).byteLength > 10000);

  const mp3Dl = await fetch(`${url}${genData.downloadMp3Url}`);
  assert.equal(mp3Dl.status, 200);
  assert.ok((await mp3Dl.arrayBuffer()).byteLength > 2000);

  const probed = await probeAudioMetrics(path.join(TTS_OUTPUT_DIR, `${testSlug}.wav`));
  assert.equal(probed.sampleRate, 48000);

  console.log(`✓ 4/6: Ghost-Head Loop Splice & Download WAV/MP3 lulus (${probed.durationSec}s, method=${genData.meta.loop.ghostHeadMethod}, seam=${Math.round(genData.meta.loop.seamSilenceSec * 1000)}ms).`);
} finally {
  server.close();
  for (const ext of ['.wav', '.mp3', '.meta.json', '.words_ref.json']) {
    const p = path.join(TTS_OUTPUT_DIR, `${testSlug}${ext}`);
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }
}

// 5. Verifikasi unit loop-audio-utils.mjs (Circular Wrap-Around + Frame-Locked Duration)
const locked = computeFrameLockedDuration(31.249, 30, 48000);
assert.equal(locked.totalFrames, 937);
assert.equal(locked.exactDurationSec, Number((937 / 30).toFixed(6)));

const sr = 48000;
const targetN = sr * 2;
const paddedN = targetN + sr; // +1 detik buntut reverb sintetis
const rawL = new Float32Array(paddedN);
const rawR = new Float32Array(paddedN);
for (let i = 0; i < paddedN; i++) {
  const t = i / sr;
  const env = i < targetN ? 0.4 : 0.4 * Math.exp(-(i - targetN) / (sr * 0.25));
  rawL[i] = Math.sin(2 * Math.PI * 110 * t + 0.7) * env;
  rawR[i] = Math.cos(2 * Math.PI * 110 * t + 0.3) * env;
}
const { outL, outR } = wrapTailIntoHead(rawL, rawR, targetN, 240);
assert.equal(outL.length, targetN);
const seamStep = measureCircularSeamStep(outL, outR);
assert.ok(seamStep < 0.02, `Circular wrap-around harus bebas klik (<0.02), terukur ${seamStep}`);
console.log(`✓ 5/6: Circular wrap-around reverb & frame-locked duration lulus (boundary step=${seamStep}).`);

// 6. Verifikasi end-to-end loop-seam-qa.mjs pada MP4 loop sintetis
const qaTmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'short-studio-loopqa-'));
try {
  const synthMp4 = path.join(qaTmpDir, 'synth-loop.mp4');
  execFileSync('ffmpeg', [
    '-y', '-v', 'error',
    '-f', 'lavfi', '-i', 'color=c=0x112233:s=270x480:r=30:d=4',
    '-f', 'lavfi', '-i', 'sine=frequency=220:sample_rate=48000:duration=4',
    '-t', '4.000000',
    '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-ac', '2',
    synthMp4,
  ]);
  const report = runLoopSeamQa(synthMp4, { qaDir: path.join(qaTmpDir, 'qa'), windowSec: 1.5 });
  assert.equal(report.status, 'PASS', `loop-seam-qa harus PASS pada video loop bersih: ${JSON.stringify(report)}`);
  assert.ok(fs.existsSync(report.outputs.seamTestClip), 'loop_seam_test.mp4 wajib terbentuk');
  assert.ok(fs.existsSync(report.outputs.boundaryCompareImage), 'loop_boundary_compare.png wajib terbentuk');
  assert.ok(fs.existsSync(report.outputs.reportJson), 'loop_seam_report.json wajib terbentuk');
  console.log(`✓ 6/6: loop-seam-qa.mjs end-to-end PASS (seam=${Math.round(report.audioSeam.seamSilenceSec * 1000)}ms, click=${report.audioSeam.boundaryClickStep}, dLuma=${report.visualBoundary.deltaLuma}).`);
} finally {
  fs.rmSync(qaTmpDir, { recursive: true, force: true });
}

console.log('\nSEMUA PENGUJIAN v3 INFINITE LOOP STUDIO LULUS.');
