# Render ulang final Hari 1 layar HP tahan palu + VO baru

Perintah Railan 2026-12-30: render ulang videonya dan sesuaikan dengan VO baru. Baca dan pahami dulu AGENTS.md di root project serta isi docs/ (RENCANA-14-HARI.md, SCRIPT-VO-14-HARI.md, AUDIT-SUTRADARA.md bila ada), ikuti semua standarnya.

VO baru (master timing, 27,08 detik): episodes/vo-baru-hari-01-layar-hp.wav
Folder episode: episodes/hari-01-layar-hp/ (scene/config/stem/LAPORAN lama sudah ada; pakai ulang yang valid, sesuaikan timing/caption/shot ke VO baru; VO 1,00x jangan di-stretch, caption 1-3 kata sinkron kata terucap ±0,06 dtk, faster-whisper language=id + koreksi onset RMS). Angka retakan ±1.500 m/dtk sesuai VO.

Setelah render berhasil: baca catatan jujur/kekurangan LAPORAN lama + QC-mu, PERBAIKI temuannya, render ulang sampai benar-benar final. Jangan berhenti di draft.

Target di folder episode: hari-01-layar-hp-final.mp4 (1080x1920, 30fps, H.264 yuv420p +faststart, AAC stereo 48kHz, -14 LUFS ±1, TP ≤ -1,5 dBTP), jangan timpa MP4 lama. Stem terpisah bila berubah, contact-sheet dari MP4 final, LAPORAN-FINAL.md jujur (spek, QA 8 dimensi rata-rata ≥8,0 tanpa dimensi <7, kekurangan tersisa, daftar perbaikan). Ending debat casing tebal vs polosan atau loop sesuai docs. Jangan ubah root/src/scripts/docs/AGENTS.md/episode lain. Jangan upload/posting.
