# Render ulang final Hari 7 nyamuk enam pisau + VO baru

Perintah Railan 2026-12-30: render ulang videonya dan sesuaikan dengan VO baru. Baca dan pahami dulu AGENTS.md di root project serta isi docs/ (RENCANA-14-HARI.md, SCRIPT-VO-14-HARI.md, AUDIT-SUTRADARA.md bila ada), ikuti semua standarnya.

VO baru (master timing, 28,13 detik): episodes/vo-baru-hari-07-nyamuk.wav
Folder episode: episodes/hari-07-nyamuk/ (scene/config/stem/LAPORAN lama sudah ada; periksa dan pakai ulang yang valid, sesuaikan timing/caption/shot ke VO baru; VO 1,00x jangan di-stretch, caption 1-3 kata sinkron kata terucap ±0,06 dtk, transkripsi faster-whisper language=id + koreksi onset RMS).

Setelah render berhasil: baca catatan jujur/kekurangan di LAPORAN lama dan hasil QC-mu sendiri, lalu PERBAIKI temuan kekurangan itu dan render ulang sampai benar-benar final. Jangan berhenti di draft. Iterasi perbaikan di folder episode ini saja.

Target akhir di folder episode:
- hari-07-nyamuk-final.mp4 (1080x1920, 30fps, H.264 yuv420p +faststart, AAC stereo 48kHz, -14 LUFS ±1, true peak ≤ -1,5 dBTP), jangan timpa MP4 lama.
- stem-musik-sfx terpisah bila berubah, contact-sheet dari MP4 final, LAPORAN-FINAL.md jujur (spek terverifikasi, QA 8 dimensi rata-rata ≥8,0 dan tidak ada dimensi <7, kekurangan tersisa apa adanya, daftar perbaikan yang dilakukan).
- Zero gore: kulit tembus pandang geometris, tanpa darah realistis.
- Jangan ubah root/src/scripts/docs/AGENTS.md/episode lain. Jangan upload/posting ke mana pun.
