# Brief perbaikan QC Hari 3 — nasi goreng tek-tek

Izin Railan (30 Des 2026): perbaiki bila ada masukan jujur, akses komputer disetujui. Tugas ini hanya episode Hari 3. Jangan upload/posting. Jangan timpa file asli.

Baca dulu AGENTS.md project. VO, naskah, caption timing TIDAK berubah.

## Cacat nyata dari QC file HD (35,3 dtk, 1080x1920 30fps, 49 MB)
1. Api di atas wajan terbaca sebagai gumpalan/lidah kuning pucat membulat, bukan api menyambar. Ini shot hook dan klimaks wok hei, jadi berdampak ke retensi dan kepercayaan visual.
2. Segmen kompor rumah sekitar 3,5 detik statis dan pucat; label suhu tampil sebagai angka pasti sekitar 110-114 C seolah fakta universal, padahal itu ilustrasi suhu permukaan nasi berair.
3. Diagram lapisan wok hei labelnya terlalu kecil dibaca di HP.
4. File 49 MB terlalu besar untuk kualitasnya; loudness -14,61 LUFS sedikit di bawah target -14.

## Perbaikan wajib
- Api: lidah api meruncing, gradasi oranye-kuning dengan pangkal kebiruan dekat burner, transparansi berlapis, gerak flicker cepat. Bukan gumpalan kuning opak membulat. Wajan tetap terbaca bentuknya, tidak hitam pekat.
- Kompor rumah: beri uap air terlihat dan gerakan kamera halus; label suhu menjadi rentang ilustrasi yang jujur, mis. permukaan nasi berair ~110-120 C (ilustrasi). Jangan angka pasti tunggal.
- Diagram lapisan: sederhanakan maksimal 4 lapisan, label minimal setara 30px pada 1080 lebar.
- Sisanya jangan diubah: urutan shot, VO, musik, caption, ending debat.

## Output dan verifikasi
- Render file baru: episodes/hari-03-nasi-goreng-tektek/hari-03-nasi-goreng-tektek-fixed.mp4 (1080x1920, 30fps, yuv420p, faststart, AAC 48kHz stereo, loudness -14 +/-0,5 LUFS, true peak <= -1 dBTP, target ukuran di bawah 30 MB tanpa buram).
- Verifikasi dari file: ffprobe, decode penuh 0 error, loudness, contact sheet hook api dan diagram. Tulis hasil singkat di episodes/hari-03-nasi-goreng-tektek/QC-FIX-REPORT.md.
- Bila kena limit model, berhenti dan laporkan, jangan retry melawan limit.
