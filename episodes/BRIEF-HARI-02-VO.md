# BRIEF PASS-2 HARI 2 + VO — Semua Planet Muat di Antara Bumi–Bulan

Kamu senior director/produser Shorts. Finalisasi episode ini dengan VO asli SAMPAI SELESAI dan terverifikasi.

## Sumber wajib dibaca
1. `AGENTS.md` root — standar mutlak.
2. `docs/RENCANA-14-HARI.md` — bagian PERINGKAT VIRAL #10 (Hari 2) termasuk catatan direktur finalisasi + Bagian 1.
3. `docs/SCRIPT-VO-14-HARI.md` — Script #10 (Hari 2).
4. VO asli: `episodes/vo-hari-02-planet.wav` (±34,2 dtk).
5. Folder existing `episodes/hari-02-planet-bumi-bulan/` (scene, config, stem, MP4 pass-1 skor 8,90).

## Tugas
Audit scene existing, jangan mulai dari nol. Angka wajib NASA terkoreksi: 7 planet 380.010 km, apogee 405.500 km, sisa 4.640 km setelah Bumi kembaran menyelip, Jupiter 11× lebar Bumi — visual dan VO harus konsisten, jangan pakai angka lama 368.000 km.
VO master timing (±34,2 dtk > pass-1 26,8 dtk): JANGAN time-stretch (1,00×), hanya pangkas digital silence; perpanjang/atur shot mengikuti VO, visual beat ≤1,5 dtk, seamless loop ke Frame 0 tetap mulus. faster-whisper (language="id") + koreksi onset RMS; update config/words_ref.json; caption 1–3 kata sinkron ±0,06 dtk. DILARANG merge `-c:v copy` tanpa re-render caption. Vacuum beat sebelum Jupiter lock; musik duck di bawah VO (+6 s.d. +9 dB).
Output file BARU `episodes/hari-02-planet-bumi-bulan/hari-02-planet-bumi-bulan-vo.mp4` (1080×1920, 30 fps, H.264 yuv420p +faststart, AAC stereo 48 kHz, -14 LUFS ±1, TP ≤ -1,5 dBTP), jangan timpa pass-1. Stem/config/contact sheet konsisten, `LAPORAN.md` final (QA 8 dimensi rata-rata ≥8,0, tidak ada <7, kekurangan jujur). Hanya folder Hari 2. JANGAN upload/posting.
