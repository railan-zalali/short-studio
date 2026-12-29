# BRIEF RENDER HARI 2 — Semua Planet Muat di Antara Bumi dan Bulan

Kamu agent Antigravity di project short-studio (D:\Railan\apl\short-studio). Railan mengizinkan pemakaian Antigravity khusus untuk render Hari 2 ini. Kerjakan sampai MP4 jadi dan terverifikasi, tanpa menunggu voiceover.

## Sumber wajib dibaca dulu
1. D:\Railan\apl\short-studio\AGENTS.md — standar wajib produksi (hook in medias res, anti Captain Obvious, beat visual <=1,5 dtk, tanpa dip-to-black, speed-ramp+hitstop, min. 4 teknik kamera/framing, fisika/skala hard-reject, vacuum beat + SFX 3 lapis, caption safe-area, QA 2 lapis scorecard >=8,0).
2. C:\Users\USER\.gemini\antigravity\brain\48afd389-76e7-4fbb-bf81-483ce55a1635\kalender-konten-14-hari-shorts.md — baca bagian Signature Brand DNA dan HARI 2 saja sebagai acuan episode ini.

## Batasan isolasi (PENTING — ada agent lain render Hari 1 & 3 bersamaan)
- HANYA bekerja di folder baru: D:\Railan\apl\short-studio\episodes\hari-02-planet-bumi-bulan\
- DILARANG mengubah file asli/root project, src/, scripts/, pilot-zach-wajan/, output/, package.json, AGENTS.md, .gitignore, dan folder episode lain. Jangan install package baru ke root; pakai stack yang sudah ada (Three.js/WebGL short-studio dan/atau gaya kurzgesagt+graph dari claude-animation-skills sebagai pustaka gaya, render dengan engine yang paling stabil di folder episodemu).
- Tanpa upload/posting ke mana pun. Tanpa voiceover/TTS (VO menyusul dari Railan).

## Episode
- Judul: Semua Planet Tata Surya Muat di Antara Bumi & Bulan?
- Gaya: kurzgesagt (planets-to-scale) + insert graph. Tekstur planet, warna, bayangan, cahaya harus memperbagus tampilan; skala diameter planet relatif harus benar secara visual.
- Fakta: total diameter ekuatorial 8 planet sekitar 380.700 km; 7 planet selain Bumi sekitar 367.940 km; jarak terjauh Bumi-Bulan (apogee) sekitar 405.500 km.
- Hook Frame 0: Bumi dan Bulan berjauhan, garis pengukur merah langsung menarik cepat + angka melonjak. Vacuum beat 80 ms sebelum Jupiter menghantam slot ruang, deep space bass lock + chime berurutan tiap planet masuk (SFX 3 lapis).
- Ending seamless loop: kalimat akhir menyambung ke Frame 0, potong cepat 0,2 dtk, dead-tail <=0,35 dtk.

## Naskah VO acuan timing (JANGAN direkam/digenerate suaranya)
Semua planet di tata surya ternyata muat kalau dijajarkan di antara Bumi dan Bulan.
Terdengar mustahil, kan? Apalagi Jupiter saja ukurannya ratusan kali Bumi.
Tapi jarak terjauh Bumi ke Bulan itu sekitar empat ratus lima ribu lima ratus kilometer.
Kalau tujuh planet lain dijumlahkan diameternya, totalnya cuma tiga ratus enam puluh delapan ribu kilometer.
[JEDA SFX 0.40s: lock planet terakhir + chime sisa ruang]
Bahkan Bumi pun masih muat menyelip!
Jadi ruang kosong langit itu jauh lebih gila dari yang kita kira, sampai...

## Deliverable di folder episode
1. hari-02-planet-bumi-bulan.mp4 — 1080x1920, 30 fps terkunci, H.264 yuv420p +faststart, durasi target 26-28 dtk mengikuti estimasi naskah 76 kata (~2,9 kata/dtk + jeda SFX). Audio AAC 48 kHz stereo berisi musik + SFX saja (tanpa VO), di-mix dengan headroom untuk VO nanti, loudness mendekati -14 LUFS, true peak <= -1,5 dBTP.
2. Caption kinetik 1-3 kata per beat, safe-area L>=6% R<=84% T>=14% B<=78%, putih #FFFFFF, highlight SEMUA PLANET cyan #38E8FF, 405.500 KM emas #FFD147, 368.000 KM emas, MASIH MUAT cyan. Timing caption dari estimasi beat naskah dan WAJIB config-driven (file config/words_ref JSON) supaya nanti tinggal disinkronkan ulang ke VO asli tanpa mengubah scene.
3. stem-musik-sfx.wav — stem musik+SFX terpisah untuk merge VO nanti.
4. config.json / words_ref.json — timing beat, jeda SFX, dan titik lock planet.
5. contact-sheet.jpg — frame kunci berurutan.
6. LAPORAN.md — spesifikasi hasil ffprobe, skor QA 2 lapis per dimensi, catatan jujur kekurangan, dan langkah merge VO nanti.

## QA wajib sebelum menyatakan selesai
ffprobe + decode bersih, safe-area pass, inspeksi gerak >=2,5 fps sepanjang video dan >=6 fps di transisi/lock planet, nol hard-reject (skala planet dan angka jarak konsisten, tidak ada planet tumpang tindih mustahil), skor rata-rata >=8,0 dan tidak ada dimensi <7. Perbaiki dulu bila belum lolos.
