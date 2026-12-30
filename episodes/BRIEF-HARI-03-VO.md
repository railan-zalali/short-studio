# BRIEF PASS-2 HARI 3 + VO — Nasi Goreng Tek-Tek / Wok Hei

Kamu senior director/produser Shorts. Finalisasi episode ini dengan VO asli SAMPAI SELESAI dan terverifikasi.

## Sumber wajib dibaca
1. `AGENTS.md` di root project — standar kualitas mutlak.
2. `docs/RENCANA-14-HARI.md` — bagian PERINGKAT VIRAL #2 (Hari 3) termasuk catatan direktur finalisasi Hari 3, + Bagian 1.
3. `docs/SCRIPT-VO-14-HARI.md` — Script #02 (Hari 3).
4. VO asli dari pemilik channel: `episodes/vo-hari-03-nasi-goreng.wav` (±35,8 dtk).
5. Folder existing `episodes/hari-03-nasi-goreng-tektek/` (scene, config, stem musik+SFX, MP4 pass-1 tanpa VO).

## Tugas
- Audit scene existing, jangan mulai dari nol. Perbaiki seperlunya (termasuk bersihkan .tmp-render/, .tmp-safe-area/, .tmp-big-fs.mp4 bila masih ada; material wajan baja karbon wajib rim specular hangat, tidak crush hitam pekat).
- VO adalah master timing (±35,8 dtk, lebih panjang dari pass-1 28 dtk): JANGAN time-stretch suara (1,00×), hanya pangkas digital silence di kantong jeda. Perpanjang/atur ulang durasi shot mengikuti VO aktual agar visual beat tetap ≤1,5 dtk, tidak ada dead-air.
- Transkripsi VO faster-whisper (language="id") + koreksi onset RMS; update config/words_ref.json; caption 1–3 kata sinkron ±0,06 dtk. DILARANG merge `-c:v copy` tanpa re-render caption. Vacuum beat 80–120 ms sebelum hero ignition; musik duck di bawah VO (+6 s.d. +9 dB).
- Output file BARU `episodes/hari-03-nasi-goreng-tektek/hari-03-nasi-goreng-tektek-vo.mp4` (1080×1920, 30 fps, H.264 yuv420p +faststart, AAC stereo 48 kHz, -14 LUFS ±1, TP ≤ -1,5 dBTP), jangan menimpa MP4 pass-1. Stem/config/contact sheet diperbarui konsisten, `LAPORAN.md` final (skor QA 8 dimensi, rata-rata ≥8,0, tidak ada <7; kekurangan disebut jujur).
- Hanya kerjakan folder Hari 3 ini. Jangan mengubah file root/docs/AGENTS.md/folder episode lain. JANGAN upload/posting ke mana pun.
