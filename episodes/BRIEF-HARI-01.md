# BRIEF RENDER HARI 1 — Layar HP Retak Jatuh Setinggi Lutut

Kamu agent Antigravity di project short-studio (D:\Railan\apl\short-studio). Railan mengizinkan pemakaian Antigravity khusus untuk render Hari 1 ini. Kerjakan sampai MP4 jadi dan terverifikasi, tanpa menunggu voiceover.

## Sumber wajib dibaca dulu
1. D:\Railan\apl\short-studio\AGENTS.md — standar wajib produksi (hook in medias res, anti Captain Obvious, beat visual <=1,5 dtk, tanpa dip-to-black, speed-ramp+hitstop, min. 4 teknik kamera, fisika hard-reject, karakter hidup bila ada karakter, vacuum beat + SFX 3 lapis, caption safe-area, QA 2 lapis scorecard >=8,0).
2. C:\Users\USER\.gemini\antigravity\brain\48afd389-76e7-4fbb-bf81-483ce55a1635\kalender-konten-14-hari-shorts.md — baca bagian Signature Brand DNA dan HARI 1 saja sebagai acuan episode ini.

## Batasan isolasi (PENTING — ada agent lain render Hari 2 & 3 bersamaan)
- HANYA bekerja di folder baru: D:\Railan\apl\short-studio\episodes\hari-01-layar-hp\
- DILARANG mengubah file asli/root project, src/, scripts/, pilot-zach-wajan/, output/, package.json, AGENTS.md, .gitignore, dan folder episode lain. Jangan install package baru ke root; pakai stack yang sudah ada (Three.js/WebGL short-studio dan/atau gaya breakdown+graph dari claude-animation-skills sebagai pustaka gaya, render dengan engine yang paling stabil di folder episodemu).
- Tanpa upload/posting ke mana pun. Tanpa voiceover/TTS (VO menyusul dari Railan).

## Episode
- Judul: Kenapa Layar HP Retak Cuma Jatuh dari Tinggi Lutut?
- Gaya: breakdown (HP pecah per layer) + insert graph (kecepatan retak). Tekstur, warna, bayangan, cahaya harus memperbagus tampilan; material kaca/keramik terbaca, tidak crush hitam.
- Fakta: kecepatan rambat retak kaca tempered/aluminosilicate sekitar 1.400-1.500 m/s.
- Hook Frame 0: HP sudah berputar jatuh 10 cm di atas sudut ubin keramik, slow-mo turun lalu hitstop saat sudut menyentuh ubin. Vacuum beat 90 ms sebelum benturan, ceramic snap + glass shatter sweep + sub thump (SFX 3 lapis).
- Ending debate CTA: tim casing tebal atau nekat polosan. Dead-tail <=0,35 dtk.

## Naskah VO acuan timing (JANGAN direkam/digenerate suaranya)
Layar HP kamu tahan palu di tengah, tapi pecah jatuh setinggi lutut?
Ini bukan karena kacanya murahan.
Kaca HP modern justru dikeraskan dengan tekanan luar super padat, biar tahan gores dan benturan rata.
Masalahnya, kalau yang kena duluan itu sudut tipisnya, atau satu butir pasir tajam,
[JEDA SFX 0.45s: klik benturan mikro + jaring retak]
pelindung tekannya jebol.
Tegangan yang tadinya mengunci kaca malah meledak keluar, dan retaknya menjalar hampir seribu lima ratus meter per detik!
Kalau HP jatuh, kamu tim casing tebal atau nekat polosan?

## Deliverable di folder episode
1. hari-01-layar-hp.mp4 — 1080x1920, 30 fps terkunci, H.264 yuv420p +faststart, durasi target 26-28 dtk mengikuti estimasi naskah 78 kata (~2,9 kata/dtk + jeda SFX). Audio AAC 48 kHz stereo berisi musik + SFX saja (tanpa VO), di-mix dengan headroom untuk VO nanti, loudness mendekati -14 LUFS, true peak <= -1,5 dBTP.
2. Caption kinetik 1-3 kata per beat, safe-area L>=6% R<=84% T>=14% B<=78%, putih #FFFFFF, highlight TAHAN PALU emas #FFD147, SUDUT TIPISNYA merah #FF4B4B, 1.500 M/DTK cyan #38E8FF, TEBAL / POLOSAN? emas. Timing caption dari estimasi beat naskah dan WAJIB config-driven (file config/words_ref JSON) supaya nanti tinggal disinkronkan ulang ke VO asli tanpa mengubah scene.
3. stem-musik-sfx.wav — stem musik+SFX terpisah untuk merge VO nanti.
4. config.json / words_ref.json — timing beat, jeda SFX, dan titik benturan.
5. contact-sheet.jpg — frame kunci berurutan.
6. LAPORAN.md — spesifikasi hasil ffprobe, skor QA 2 lapis per dimensi, catatan jujur kekurangan, dan langkah merge VO nanti.

## QA wajib sebelum menyatakan selesai
ffprobe + decode bersih, safe-area pass, inspeksi gerak >=2,5 fps sepanjang video dan >=6 fps di benturan/transisi, nol hard-reject fisika (retak menjalar dari titik sudut, serpihan berotasi di pusat massa + gravitasi wajar), skor rata-rata >=8,0 dan tidak ada dimensi <7. Perbaiki dulu bila belum lolos.
