# Brief perbaikan QC Hari 2 — planet Bumi-Bulan

Izin Railan (30 Des 2026): perbaiki bila ada masukan jujur, akses komputer disetujui. Tugas ini hanya episode Hari 2. Jangan upload/posting. Jangan timpa file asli.

Baca dulu AGENTS.md project dan config episode ini. VO, naskah, caption timing, dan fakta TIDAK berubah: apogee 405.500 km, total 7 planet 380.010 km, sisa kembaran Bumi 4.640 km.

## Cacat nyata dari QC file HD (34,2 dtk, 1080x1920 30fps)
1. Frame 0 hook terlalu kecil: Bumi dan Bulan mungil di ruang kosong besar, label 42.000 km tidak terbaca di HP. Melanggar gerbang frame-0 AGENTS.md.
2. Grafik jarak menahan nilai akhir 405.500 km sekitar 2,5 detik nyaris statis sebelum tumpukan planet mulai.
3. Label nama planet pada tumpukan terlalu kecil untuk dibaca di HP.

## Perbaikan wajib
- Frame 0: Bumi minimal 2,5x lebih besar dari sekarang, Bulan dan garis jarak merah jelas, satu label besar terbaca (mis. SEMUA PLANET MUAT?) di safe-area. Anomali visual harus langsung terbaca tanpa caption.
- Setelah grafik mencapai 405.500 km, tahan maksimal 1,2 detik lalu mulai transisi tumpukan planet lebih awal; isi waktu dengan gerakan tumpukan, bukan hold. Sinkron VO-caption tetap.
- Label planet pada tumpukan minimal setara 28px pada 1080 lebar, kontras tinggi, tidak tertutup planet lain.
- Sisanya jangan diubah: urutan shot, VO, musik, caption, ending loop.

## Output dan verifikasi
- Render file baru: episodes/hari-02-planet-bumi-bulan/hari-02-planet-bumi-bulan-fixed.mp4 (1080x1920, 30fps, yuv420p, faststart, AAC 48kHz stereo, loudness sekitar -14 LUFS, true peak <= -1 dBTP).
- Verifikasi dari file: ffprobe, decode penuh 0 error, loudness, contact sheet frame 0 dan tumpukan planet. Tulis hasil singkat di episodes/hari-02-planet-bumi-bulan/QC-FIX-REPORT.md.
- Bila kena limit model, berhenti dan laporkan, jangan retry melawan limit.
