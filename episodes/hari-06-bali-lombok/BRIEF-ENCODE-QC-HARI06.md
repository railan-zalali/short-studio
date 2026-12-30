# Brief encode HD + QC Hari 6 — Bali-Lombok/Garis Wallace

Izin Railan (30 Des 2026): perbaiki bila ada masukan jujur, akses komputer disetujui. Tugas ini hanya episode Hari 6. Jangan upload/posting. Jangan timpa file asli hari-06-bali-lombok.mp4 (76 MB). JANGAN render ulang scene dan jangan ubah VO/caption.

## Tugas
1. Encode versi HD dari hari-06-bali-lombok.mp4 menjadi file baru episodes/hari-06-bali-lombok/hari-06-bali-lombok-HD.mp4: 1080x1920, fps sama dengan sumber (30fps bila sumber 30), H.264 yuv420p, CRF sekitar 19, faststart, AAC 48kHz stereo, loudness sekitar -14 LUFS, true peak <= -1 dBTP, ukuran target 12-25 MB dan wajib di bawah 50 MB.
2. Buat contact sheet 12 frame merata + frame 0 + frame terakhir sebagai JPG kecil di folder episode: qc-h6-sheet.jpg, qc-h6-first.jpg, qc-h6-last.jpg.
3. Verifikasi dari file HD: ffprobe lengkap, decode penuh 0 error, loudness/true peak, durasi, ukuran. Cek jujur: hook frame 0, keterbacaan teks/safe-area, angka 35 km / 120 m / 300 m konsisten dengan VO, ending loop. Tulis semuanya di episodes/hari-06-bali-lombok/QC-H6-REPORT.md, termasuk cacat apa pun yang terlihat. Jangan mengarang lolos bila ada cacat.
4. Bila kena limit model, berhenti dan laporkan, jangan retry melawan limit.
