// Layer A & B Automated QA Extractor for Hari 2 MP4
// Checks: ffprobe specs, ffmpeg full decode, ebur128 loudness & true peak,
// builds contact-sheet.jpg (key frames), motion-2.5fps grid, and 6fps burst strips!

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EP_ROOT = path.resolve(__dirname, '..');
const MP4 = path.join(EP_ROOT, 'hari-02-planet-bumi-bulan.mp4');
const STEM = path.join(EP_ROOT, 'stem-musik-sfx.wav');
const QA_DIR = path.join(EP_ROOT, 'qa');
const CONTACT = path.join(EP_ROOT, 'contact-sheet.jpg');

fs.mkdirSync(QA_DIR, { recursive: true });

function run(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
}

console.log('=== 1. FFPROBE ===');
const probe = run('ffprobe', [
  '-v', 'error',
  '-show_entries', 'format=filename,format_name,duration,size,bit_rate:stream=index,codec_type,codec_name,profile,width,height,r_frame_rate,avg_frame_rate,pix_fmt,sample_rate,channels,nb_frames,duration',
  '-of', 'default=noprint_wrappers=1',
  MP4,
]);
console.log(probe.stdout.trim());

console.log('\n=== 2. DECODE CHECK (0 ERRORS REQUIRED) ===');
const dec = run('ffmpeg', ['-v', 'error', '-i', MP4, '-f', 'null', '-']);
console.log(dec.status === 0 && !dec.stderr.trim() ? 'DECODE CLEAN: 0 errors' : `DECODE ISSUES: ${dec.stderr}`);

console.log('\n=== 3. EBUR128 LOUDNESS (MP4 FINAL) ===');
const ebu = run('ffmpeg', ['-hide_banner', '-nostats', '-i', MP4, '-af', 'ebur128=peak=true', '-f', 'null', '-']);
const summaryIdx = ebu.stderr.indexOf('Summary:');
console.log(summaryIdx >= 0 ? ebu.stderr.slice(summaryIdx).trim() : ebu.stderr.slice(-600));

console.log('\n=== 4. EBUR128 LOUDNESS (SEPARATE STEM) ===');
const ebuStem = run('ffmpeg', ['-hide_banner', '-nostats', '-i', STEM, '-af', 'ebur128=peak=true', '-f', 'null', '-']);
const sIdx2 = ebuStem.stderr.indexOf('Summary:');
console.log(sIdx2 >= 0 ? ebuStem.stderr.slice(sIdx2).trim() : ebuStem.stderr.slice(-600));

console.log('\n=== 5. GENERATING CONTACT SHEET & MOTION AUDIT STRIPS ===');
// Contact sheet: 16 evenly representative moments across 0..26.8s (4x4 grid, labeled timestamps)
const keyFilter =
  "select='isnan(prev_selected_t)+gte(t-prev_selected_t,1.67)'," +
  "scale=270:480," +
  "tile=4x4:margin=6:padding=4:color=0x0b0724";
const cs = run('ffmpeg', ['-y', '-v', 'error', '-i', MP4, '-vf', keyFilter, '-frames:v', '1', '-q:v', '3', CONTACT]);
if (cs.status !== 0) console.warn('contact-sheet error:', cs.stderr);
else console.log(`Saved ${CONTACT}`);

// Motion strip A: >=2.5 fps (3.0 fps!) across ENTIRE 26.8s -> 80 frames split into 2 crisp grids (10x4 each)
const m1 = run('ffmpeg', [
  '-y', '-v', 'error', '-ss', '0', '-t', '13.4', '-i', MP4,
  '-vf', "fps=3,scale=180:320,tile=10x4:margin=3:padding=2:color=0x0b0724",
  '-frames:v', '1', '-q:v', '3', path.join(QA_DIR, 'motion_part1_3fps.jpg'),
]);
const m2 = run('ffmpeg', [
  '-y', '-v', 'error', '-ss', '13.4', '-t', '13.4', '-i', MP4,
  '-vf', "fps=3,scale=180:320,tile=10x4:margin=3:padding=2:color=0x0b0724",
  '-frames:v', '1', '-q:v', '3', path.join(QA_DIR, 'motion_part2_3fps.jpg'),
]);
if (m1.status !== 0 || m2.status !== 0) console.warn('motion 3fps error:', m1.stderr, m2.stderr);

// Motion strip B: >=6 fps (8 fps!) at HERO Jupiter vacuum + slam (14.70 -> 16.20s, 12 frames)
const b1 = run('ffmpeg', [
  '-y', '-v', 'error', '-ss', '14.70', '-t', '1.50', '-i', MP4,
  '-vf', "fps=8,scale=216:384,tile=6x2:margin=4:padding=2:color=0x0b0724",
  '-frames:v', '1', '-q:v', '3', path.join(QA_DIR, 'burst_jupiter_8fps.jpg'),
]);
// Motion strip C: >=6 fps (8 fps!) at transition + spare reveal + Earth slip (18.80 -> 20.80s, 16 frames)
const b2 = run('ffmpeg', [
  '-y', '-v', 'error', '-ss', '18.80', '-t', '2.00', '-i', MP4,
  '-vf', "fps=8,scale=180:320,tile=8x2:margin=3:padding=2:color=0x0b0724",
  '-frames:v', '1', '-q:v', '3', path.join(QA_DIR, 'burst_earthslip_8fps.jpg'),
]);
// Motion strip D: Seamless loop check (Frame 26.3 -> 26.8s next to Frame 0.0 -> 0.5s!)
const b3 = run('ffmpeg', [
  '-y', '-v', 'error', '-ss', '25.80', '-t', '1.00', '-i', MP4,
  '-vf', "fps=6,scale=180:320,tile=6x1:margin=3:padding=2",
  '-frames:v', '1', '-q:v', '3', path.join(QA_DIR, 'burst_loop_end_6fps.jpg'),
]);
if (b1.status !== 0 || b2.status !== 0 || b3.status !== 0) console.warn('burst errors:', b1.stderr, b2.stderr, b3.stderr);

// Frame 0 vs last frame visual check side-by-side
const loopCheck = run('ffmpeg', [
  '-y', '-v', 'error',
  '-ss', '0', '-i', MP4,
  '-sseof', '-0.05', '-i', MP4,
  '-filter_complex', '[0:v]scale=360:640[a];[1:v]scale=360:640[b];[a][b]hstack',
  '-frames:v', '1', '-q:v', '3', path.join(QA_DIR, 'loop_compare.jpg'),
]);
if (loopCheck.status !== 0) console.warn('loop compare error:', loopCheck.stderr);

console.log('QA sheets ready in:', QA_DIR);
