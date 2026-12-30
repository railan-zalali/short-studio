# BRIEF RENDER HARI 6 + VO — Bali–Lombok 35 KM, Garis Wallace

Kamu senior director/produser Shorts. Render episode ini SAMPAI SELESAI dan terverifikasi.

## Sumber wajib dibaca
1. `AGENTS.md` root — standar mutlak.
2. `docs/RENCANA-14-HARI.md` — bagian PERINGKAT VIRAL #8 (Hari 6, Bali–Lombok) + Bagian 1 (Style-Port Single-Engine).
3. `docs/SCRIPT-VO-14-HARI.md` — Script #08 (Hari 6).
4. VO asli: `episodes/vo-hari-06-bali-lombok.wav` (±32,9 dtk).

## Aturan VO
VO master timing, JANGAN time-stretch (1,00×), hanya pangkas digital silence. faster-whisper (language="id") + koreksi onset RMS; caption 1–3 kata sinkron ±0,06 dtk. Shot mengikuti VO aktual. Vacuum beat 80–120 ms sebelum hero trench slice; musik duck di bawah VO (+6 s.d. +9 dB). DILARANG merge `-c:v copy` tanpa re-render caption. Ending seamless loop ke Frame 0.

## Aturan kerja
HANYA folder baru `episodes/hari-06-bali-lombok/`. Jangan ubah root/docs/AGENTS.md/episode lain. Satu node_modules root (three@0.175.0 + playwright-core via /vendor/three/); dilarang junction/npm install di episode; claude-animation-skills hanya pustaka gaya read-only (porting /vox paperMap + world.json ke window.renderAt(t), label R ≤ 84%).
Output: `hari-06-bali-lombok.mp4` (1080×1920, 30 fps, H.264 yuv420p +faststart, AAC stereo 48 kHz, -14 LUFS ±1, TP ≤ -1,5 dBTP), stem musik+SFX, config caption timing, contact sheet, `LAPORAN.md` (QA 8 dimensi rata-rata ≥8,0, tidak ada <7, kekurangan jujur). Ikuti beat/fakta/caption rencana. Tekstur/warna/bayangan/cahaya memperbagus tampilan, tidak crushed black. JANGAN upload/posting.
