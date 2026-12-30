// Layer A & B Automated QA Extractor for Hari 2 Pass-2 VO MP4
// Checks: ffprobe specs, +faststart moov/mdat order, ffmpeg full decode, ebur128 loudness & true peak,
// post-encode Whisper keyword audit on final AAC audio, contact-sheet.jpg, 3fps motion grids, 8fps hero bursts, loop compare!

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EP_ROOT = path.resolve(__dirname, '..');
const CONFIG = JSON.parse(fs.readFileSync(path.join(EP_ROOT, 'config', 'config.json'), 'utf8'));
const MP4 = path.join(EP_ROOT, 'hari-02-planet-bumi-bulan-vo.mp4');
const STEM = path.join(EP_ROOT, 'stem-musik-sfx.wav');
const QA_DIR = path.join(EP_ROOT, 'qa');
const CONTACT = path.join(EP_ROOT, 'contact-sheet.jpg');
const DUR = CONFIG.video.duration;
const HALF = (DUR / 2).toFixed(2);

fs.mkdirSync(QA_DIR, { recursive: true });

function run(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 25 * 1024 * 1024 });
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
}

function checkFaststart(mp4Path) {
  const fd = fs.openSync(mp4Path, 'r');
  const buf = Buffer.alloc(16);
  let pos = 0;
  const sz = fs.fstatSync(fd).size;
  const atoms = [];
  while (pos + 8 <= sz && atoms.length < 10) {
    fs.readSync(fd, buf, 0, 16, pos);
    let len = buf.readUInt32BE(0);
    const type = buf.toString('ascii', 4, 8);
    if (len === 1) len = Number(buf.readBigUInt64BE(8));
    if (len === 0) len = sz - pos;
    atoms.push({ type, pos, len });
    pos += len;
  }
  fs.closeSync(fd);
  const moov = atoms.find((a) => a.type === 'moov');
  const mdat = atoms.find((a) => a.type === 'mdat');
  return { ok: Boolean(moov && mdat && moov.pos < mdat.pos), atoms };
}

console.log('=== 1. FFPROBE & FASTSTART ===');
const probe = run('ffprobe', [
  '-v', 'error',
  '-show_entries', 'format=filename,format_name,duration,size,bit_rate:stream=index,codec_type,codec_name,profile,width,height,r_frame_rate,avg_frame_rate,pix_fmt,sample_rate,channels,nb_frames,duration',
  '-of', 'default=noprint_wrappers=1',
  MP4,
]);
console.log(probe.stdout.trim());
const fsCheck = checkFaststart(MP4);
console.log(`faststart: ${fsCheck.ok ? 'PASS' : 'FAIL'} (${fsCheck.atoms.map((a) => `${a.type}@${a.pos}`).join(', ')})`);

console.log('\n=== 2. DECODE CHECK (0 ERRORS REQUIRED) ===');
const dec = run('ffmpeg', ['-v', 'error', '-i', MP4, '-f', 'null', '-']);
console.log(dec.status === 0 && !dec.stderr.trim() ? 'DECODE CLEAN: 0 errors' : `DECODE ISSUES: ${dec.stderr}`);

console.log('\n=== 3. EBUR128 LOUDNESS (MP4 FINAL VO) ===');
const ebu = run('ffmpeg', ['-hide_banner', '-nostats', '-i', MP4, '-af', 'ebur128=peak=true', '-f', 'null', '-']);
const summaryIdx = ebu.stderr.indexOf('Summary:');
console.log(summaryIdx >= 0 ? ebu.stderr.slice(summaryIdx).trim() : ebu.stderr.slice(-600));

console.log('\n=== 4. EBUR128 LOUDNESS (SEPARATE STEM) ===');
const ebuStem = run('ffmpeg', ['-hide_banner', '-nostats', '-i', STEM, '-af', 'ebur128=peak=true', '-f', 'null', '-']);
const sIdx2 = ebuStem.stderr.indexOf('Summary:');
console.log(sIdx2 >= 0 ? ebuStem.stderr.slice(sIdx2).trim() : ebuStem.stderr.slice(-600));

console.log('\n=== 5. MIX & VACUUM AUDIT ===');
const auditPath = path.join(QA_DIR, 'audio_mix_audit.json');
if (fs.existsSync(auditPath)) console.log(fs.readFileSync(auditPath, 'utf8'));

console.log('\n=== 6. GENERATING CONTACT SHEET & MOTION AUDIT STRIPS ===');
const interval = (DUR / 16).toFixed(3);
const keyFilter =
  `select='isnan(prev_selected_t)+gte(t-prev_selected_t,${interval})',` +
  'scale=270:480,' +
  'tile=4x4:margin=6:padding=4:color=0x0b0724';
const cs = run('ffmpeg', ['-y', '-v', 'error', '-i', MP4, '-vf', keyFilter, '-frames:v', '1', '-q:v', '3', CONTACT]);
if (cs.status !== 0) console.warn('contact-sheet error:', cs.stderr);
else console.log(`Saved ${CONTACT}`);

// Motion strip A: >=2.5 fps (3.0 fps!) across ENTIRE 34.20s -> 2 crisp grids (10x6 = 60 cells covers up to 20s each)
const m1 = run('ffmpeg', [
  '-y', '-v', 'error', '-ss', '0', '-t', HALF, '-i', MP4,
  '-vf', 'fps=3,scale=180:320,tile=10x6:margin=3:padding=2:color=0x0b0724',
  '-frames:v', '1', '-q:v', '3', path.join(QA_DIR, 'motion_part1_3fps.jpg'),
]);
const m2 = run('ffmpeg', [
  '-y', '-v', 'error', '-ss', HALF, '-t', HALF, '-i', MP4,
  '-vf', 'fps=3,scale=180:320,tile=10x6:margin=3:padding=2:color=0x0b0724',
  '-frames:v', '1', '-q:v', '3', path.join(QA_DIR, 'motion_part2_3fps.jpg'),
]);
if (m1.status !== 0 || m2.status !== 0) console.warn('motion 3fps error:', m1.stderr, m2.stderr);

// Hero burst 1: >=6 fps (8 fps!) Jupiter vacuum + slam
const jStart = (CONFIG.timeline.vacuumBeat.start - 0.45).toFixed(2);
const b1 = run('ffmpeg', [
  '-y', '-v', 'error', '-ss', jStart, '-t', '1.50', '-i', MP4,
  '-vf', 'fps=8,scale=216:384,tile=6x2:margin=4:padding=2:color=0x0b0724',
  '-frames:v', '1', '-q:v', '3', path.join(QA_DIR, 'burst_jupiter_8fps.jpg'),
]);
// Hero burst 2: >=6 fps (8 fps!) SFX pocket -> Earth slip -> lock
const eStart = (CONFIG.timeline.beats.find((b) => b.id === 'earth_slip').start - 0.25).toFixed(2);
const b2 = run('ffmpeg', [
  '-y', '-v', 'error', '-ss', eStart, '-t', '2.50', '-i', MP4,
  '-vf', 'fps=8,scale=180:320,tile=10x2:margin=3:padding=2:color=0x0b0724',
  '-frames:v', '1', '-q:v', '3', path.join(QA_DIR, 'burst_earthslip_8fps.jpg'),
]);
// Hero burst 3: Seamless loop tail (6 fps last 1.0s)
const lStart = (DUR - 1.00).toFixed(2);
const b3 = run('ffmpeg', [
  '-y', '-v', 'error', '-ss', lStart, '-t', '1.00', '-i', MP4,
  '-vf', 'fps=6,scale=180:320,tile=6x1:margin=3:padding=2',
  '-frames:v', '1', '-q:v', '3', path.join(QA_DIR, 'burst_loop_end_6fps.jpg'),
]);
// Side-by-side Frame 0 vs final frame
const loopCheck = run('ffmpeg', [
  '-y', '-v', 'error',
  '-ss', '0', '-i', MP4,
  '-sseof', '-0.05', '-i', MP4,
  '-filter_complex', '[0:v]scale=360:640[a];[1:v]scale=360:640[b];[a][b]hstack',
  '-frames:v', '1', '-q:v', '3', path.join(QA_DIR, 'loop_compare.jpg'),
]);
if (b1.status !== 0 || b2.status !== 0 || b3.status !== 0 || loopCheck.status !== 0) {
  console.warn('burst/loop errors:', b1.stderr, b2.stderr, b3.stderr, loopCheck.stderr);
}

console.log('\n=== 7. POST-ENCODE WHISPER KEYWORD AUDIT ON FINAL MP4 ===');
const pyAudit = `
import json, subprocess, numpy as np
from faster_whisper import WhisperModel
p = subprocess.run(["ffmpeg","-v","error","-i",r"""${MP4}""","-f","f32le","-acodec","pcm_f32le","-ac","1","-ar","16000","pipe:1"], capture_output=True, check=True)
audio = np.frombuffer(p.stdout, dtype=np.float32).copy()
m = WhisperModel("small", device="cpu", compute_type="int8")
segs, _ = m.transcribe(audio, language="id", vad_filter=False)
txt = " ".join(s.text.strip() for s in segs)
print("FINAL_TRANSCRIPT:", txt)
low = txt.lower()
checks = {
  "planet": "planet" in low,
  "tata_surya": ("tata surya" in low or "tata suria" in low),
  "bumi": "bumi" in low,
  "bulan": "bulan" in low,
  "jupiter": "jupiter" in low,
  "11_kali": ("11 kali" in low or "sebelas kali" in low),
  "405500": ("405" in low and "500" in low),
  "380000": ("380" in low),
  "menyelip": ("menyelip" in low or "menyelib" in low),
  "4000_km": ("4000" in low or "4.000" in low or "empat ribu" in low),
  "km": ("km" in low or "kilometer" in low),
}
print("KEYWORD_CHECKS:", json.dumps(checks))
`;
const wa = run('python', ['-c', pyAudit]);
console.log(wa.stdout.trim());
if (wa.stderr.trim()) console.warn(wa.stderr.trim().slice(-400));

console.log('\nQA sheets ready in:', QA_DIR);
