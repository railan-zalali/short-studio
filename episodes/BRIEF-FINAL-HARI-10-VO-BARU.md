# Episode baru final Hari 10 mobil modern crumple zone + VO

Perintah Railan 2026-12-30: render videonya dan sesuaikan dengan VO. Baca dan pahami dulu AGENTS.md di root project serta isi docs/ (RENCANA-14-HARI.md bagian Hari 10, SCRIPT-VO-14-HARI.md, AUDIT-SUTRADARA.md bila ada), ikuti semua standarnya. Ini episode BARU, folder belum ada: buat episodes/hari-10-mobil-crumple/ dan bangun scene-nya dari nol mengikuti pola episode sebelumnya (Three.js renderAt(t), root node_modules saja, tanpa npm install/junction di folder episode, claude-animation-skills hanya pustaka gaya read-only bila relevan).

VO (master timing, 27,71 detik): episodes/vo-baru-hari-10-mobil-crumple.wav
Fakta wajib benar: moncong mobil modern sengaja melipat terukur (crumple zone) mengulur waktu benturan dan menurunkan deselerasi puncak, kabin sangkar baja boron superkeras tetap utuh, bodi kaku mobil tua meneruskan guncangan ke penumpang. VO 1,00x jangan di-stretch, caption 1-3 kata sinkron kata terucap ±0,06 dtk, faster-whisper language=id + koreksi onset RMS, visual event ≤1,5 dtk, vacuum beat 80-120 ms sebelum impact, hero impact 3 fase, tekstur/warna/bayangan/cahaya memperbagus tampilan, tidak crush hitam, tanpa gore/penumpang cedera.

Setelah render berhasil: QC jujur, PERBAIKI temuan kekuranganmu, render ulang sampai benar-benar final. Jangan berhenti di draft.

Target di folder episode: hari-10-mobil-crumple-final.mp4 (1080x1920, 30fps, H.264 yuv420p +faststart, AAC stereo 48kHz, -14 LUFS ±1, TP ≤ -1,5 dBTP), stem-musik-sfx.wav terpisah, config caption timing, contact-sheet dari MP4 final, LAPORAN-FINAL.md jujur (spek, QA 8 dimensi rata-rata ≥8,0 tanpa dimensi <7, kekurangan tersisa, daftar perbaikan). Kerja hanya di folder episode ini. Jangan ubah root/src/scripts/docs/AGENTS.md/episode lain. Jangan upload/posting.
