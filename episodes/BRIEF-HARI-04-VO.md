# BRIEF RENDER HARI 4 + VO — Aspal Paling Licin di 10 Menit Pertama Gerimis

Kamu senior director/produser Shorts. Render episode ini SAMPAI SELESAI dan terverifikasi.

## Sumber wajib dibaca
1. `AGENTS.md` di root project — standar kualitas mutlak, jangan dilanggar.
2. `docs/RENCANA-14-HARI.md` — hanya bagian PERINGKAT VIRAL #1 (Hari 4, aspal gerimis) + Bagian 1 (audit & arsitektur kolaborasi Style-Port Single-Engine).
3. `docs/SCRIPT-VO-14-HARI.md` — Script #01 (Hari 4).
4. VO asli dari pemilik channel: `episodes/vo-hari-04-aspal-gerimis.wav` (±32,5 dtk).

## Aturan VO (wajib)
- VO adalah master timing. JANGAN time-stretch suara (1,00×). Hanya boleh memangkas digital silence di kantong jeda.
- Transkripsi VO dengan faster-whisper (language="id") + koreksi onset energi RMS untuk timestamp kata aktual; caption kinetik 1–3 kata sinkron ±0,06 dtk ke kata yang diucapkan.
- Sesuaikan durasi shot/beat mengikuti VO aktual, bukan sebaliknya. SFX vacuum beat 80–120 ms tepat sebelum hero impact; musik di-duck di bawah VO (VO +6 s.d. +9 dB).
- DILARANG merge `-c:v copy` tanpa re-render caption.

## Aturan kerja
- Kerjakan HANYA di folder baru `episodes/hari-04-aspal-gerimis/`. Jangan mengubah file root, `src/`, `scripts/`, `docs/`, `AGENTS.md`, folder episode lain, atau `pilot-zach-wajan/`.
- Satu node_modules root saja (three@0.175.0 + playwright-core via /vendor/three/). Dilarang junction/npm install di folder episode. claude-animation-skills hanya pustaka gaya read-only (porting modul ke window.renderAt(t)).
- Output: `hari-04-aspal-gerimis.mp4` (1080×1920, 30 fps, H.264 yuv420p +faststart, AAC stereo 48 kHz, -14 LUFS ±1, TP ≤ -1,5 dBTP), stem musik+SFX terpisah, config caption timing, contact sheet, `LAPORAN.md` (skor QA 8 dimensi, rata-rata ≥8,0, tidak ada dimensi <7; sebut kekurangan dengan jujur).
- Ikuti beat visual, fakta, caption highlight, dan ending Debate CTA dari rencana. Tekstur/warna/bayangan/cahaya harus memperbagus tampilan; tidak ada crushed black.
- JANGAN upload/posting ke mana pun.
