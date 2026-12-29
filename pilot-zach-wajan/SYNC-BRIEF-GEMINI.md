# BRIEF SINKRONISASI VO GEMINI KE PILOT-ZACH-WAJAN-V2

Railan meminta Antigravity menyinkronkan voiceover Gemini barunya ke pilot-zach-wajan-v2. Kerjakan sampai jadi MP4 final terverifikasi. Ini izin spesifik untuk tugas sinkronisasi ini saja.

## Input
- VO baru: `audio\vo_gemini_puck.wav` (WAV mono 24 kHz, 31,45 dtk, -17,86 LUFS, true peak -0,47 dB). Transkrip persis naskah V2: "Wajan game nahan peluru, sanggup tahan panah? Panah melesat 200 km per jam. Banyak mengira besi pasti menang. Padahal bukan bahannya, tapi ketebalannya. 4,5 mili lawan 0,6. Di wajan besi cor tebal, panah mental. Tapi besi cor getas, bikin retak dan tangan terhentak. Sementara di panci aluminium tipis, langsung jebol tembus. Kalau pakai busur kompaun baja, menurutmu wajan ini kuat atau pecah?"
- Video V2: `output\pilot-zach-wajan-v2.mp4` (22,33 dtk, 1080x1920, 60fps). Timing segmen VO lama di `audio\vo_v2_segments.json`, laporan di `LAPORAN-V2.md`, naskah di `vo-script-v2.txt`.
- Analisis silence VO Gemini (ffmpeg silencedetect -40dB, min 0,25 dtk): jeda antar kalimat umumnya 0,25-0,41 dtk, dua jeda panjang 15,97-17,19 dtk (1,22 dtk) dan 24,17-25,33 dtk (1,16 dtk), ekor hening 31,03-31,45 dtk.

## Masalah utama dan pendekatan WAJIB
VO Gemini 31,45 dtk jauh lebih lambat dari video 22,33 dtk.
- JANGAN time-stretch VO 1,4x (rusak/chipmunk). Stretch ringan maksimal 1,10-1,15x hanya bila perlu dan tetap natural.
- Trim silence antar kalimat seperlunya (terutama dua jeda 1,2 dtk itu dipangkas jadi sekitar 0,3-0,5 dtk, ekor dibuang) tanpa memotong napas/emosi.
- RETIME VIDEO mengikuti VO: perpanjang/tahan shot, atur ulang timing shot dan caption mengikuti kata VO baru. Pakai word timing (faster-whisper yang sudah dipakai proyek untuk vo_v2_words.json) untuk caption sync.
- Sejajarkan SFX dentuman wajan dengan jeda/beat sebelum "panah mental", dan SFX tembus panci sebelum "langsung jebol tembus".
- Hasil akhir boleh sekitar 28-32 detik. Yang penting: sinkron, emosi VO utuh, tidak ada dead-air panjang, dead-tail pendek (<=0,35 dtk).

## Output (file BARU, jangan menimpa apa pun)
- `output\pilot-zach-wajan-v2-gemini.mp4` — 1080x1920, 60fps, H.264 yuv420p, AAC stereo 48 kHz, loudness akhir sekitar -14 LUFS, true peak <= -1,5 dB.
- Caption timed sinkron ke VO Gemini (highlight kata kunci seperti V2, lolos safe-area).
- SFX + musik tetap ada, ducking di bawah VO agar VO jelas.
- File pendukung baru boleh dibuat (mis. `audio\vo_gemini_timed.wav`, `audio\vo_gemini_words.json`, `output\stills-v2-gemini\`).
- JANGAN menimpa `output\pilot-zach-wajan-v2.mp4`, file V1, atau file asli proyek lainnya.
- Tulis `LAPORAN-V2-GEMINI.md`: durasi final, berapa detik silence yang dipangkas, stretch berapa (atau nol), bagaimana shot di-retime, timing segmen final, hasil QA teknis (ffprobe, loudness, decode, safe-area, audit kata kunci).

## Batasan
- Tidak posting ke mana pun.
- Selesaikan render dan QA, lalu laporkan ringkas: path output, durasi, spesifikasi, cara selisih durasi diselesaikan.
