# BRIEF RENDER HARI 3 — Rahasia Nasi Goreng Abang Tek-Tek

Kamu agent Antigravity di project short-studio (D:\Railan\apl\short-studio). Railan mengizinkan pemakaian Antigravity khusus untuk render Hari 3 ini. Kerjakan sampai MP4 jadi dan terverifikasi, tanpa menunggu voiceover.

## Sumber wajib dibaca dulu
1. D:\Railan\apl\short-studio\AGENTS.md — standar wajib produksi (hook in medias res, anti Captain Obvious, beat visual <=1,5 dtk, tanpa dip-to-black, speed-ramp+hitstop, min. 4 teknik kamera, fisika hard-reject, karakter hidup bila ada karakter, vacuum beat + SFX 3 lapis, caption safe-area, QA 2 lapis scorecard >=8,0).
2. C:\Users\USER\.gemini\antigravity\brain\48afd389-76e7-4fbb-bf81-483ce55a1635\kalender-konten-14-hari-shorts.md — baca bagian Signature Brand DNA dan HARI 3 saja sebagai acuan episode ini.

## Batasan isolasi (PENTING — ada agent lain render Hari 1 & 2 bersamaan)
- HANYA bekerja di folder baru: D:\Railan\apl\short-studio\episodes\hari-03-nasi-goreng-tektek\
- DILARANG mengubah file asli/root project, src/, scripts/, pilot-zach-wajan/, output/, package.json, AGENTS.md, .gitignore, dan folder episode lain. Jangan install package baru ke root; pakai stack yang sudah ada (Three.js/WebGL short-studio dan/atau gaya zach-d-films+breakdown dari claude-animation-skills sebagai pustaka gaya, render dengan engine yang paling stabil di folder episodemu).
- Tanpa upload/posting ke mana pun. Tanpa voiceover/TTS (VO menyusul dari Railan).

## Episode
- Judul: Kenapa Nasi Goreng Abang Tek-Tek Lebih Enak dari Buatan Rumah?
- Gaya: zach-d-films (wajan menyala slow-mo) + insert breakdown (lapisan reaksi panas). Tekstur nasi/wajan/api, warna, bayangan, cahaya harus memperbagus tampilan; wajan tidak crush hitam pekat.
- Fakta: reaksi Maillard aktif mulai sekitar 140-165°C, karamelisasi sekitar 160-180°C; wok hei butuh kompor jet >300°C + pirolisis tetesan minyak yang tersambar api sesaat.
- Hook Frame 0: semburan api oranye menyambar di atas wok saat nasi terlempar ke udara, tracking follow-cam. Vacuum beat 90 ms tepat saat api menyambar minyak, whoosh flame roar + sizzle minyak panas (SFX 3 lapis).
- Ending debate CTA: rahasia utamanya di api atau tetap di bumbunya. Dead-tail <=0,35 dtk.

## Naskah VO acuan timing (JANGAN direkam/digenerate suaranya)
Resepnya sama persis, tapi nasi goreng abang tek-tek tetap terasa lebih sedap?
Bukan gara-gara bumbu rahasia atau kecap khusus.
Rahasianya ada di suhu wajan di atas tiga ratus derajat!
Kompor rumah biasanya cuma bikin nasi basah dan berair.
Tapi begitu wajan super panas dilempar, tetesan minyak halus menyambar api,
[JEDA SFX 0.45s: semburan api + sizzle]
melahirkan aroma asap khas yang disebut wok hei.
Di suhu itu, gula dan protein langsung terkaramelisasi dalam hitungan detik.
Menurutmu rahasia utamanya di api, atau tetap di bumbunya?

## Deliverable di folder episode
1. hari-03-nasi-goreng-tektek.mp4 — 1080x1920, 30 fps terkunci, H.264 yuv420p +faststart, durasi target 27-29 dtk mengikuti estimasi naskah 79 kata (~2,9 kata/dtk + jeda SFX). Audio AAC 48 kHz stereo berisi musik + SFX saja (tanpa VO), di-mix dengan headroom untuk VO nanti, loudness mendekati -14 LUFS, true peak <= -1,5 dBTP.
2. Caption kinetik 1-3 kata per beat, safe-area L>=6% R<=84% T>=14% B<=78%, putih #FFFFFF, highlight >300°C merah #FF4B4B, WOK HEI emas #FFD147, KARAMELISASI cyan #38E8FF, API / BUMBU? emas. Timing caption dari estimasi beat naskah dan WAJIB config-driven (file config/words_ref JSON) supaya nanti tinggal disinkronkan ulang ke VO asli tanpa mengubah scene.
3. stem-musik-sfx.wav — stem musik+SFX terpisah untuk merge VO nanti.
4. config.json / words_ref.json — timing beat, jeda SFX, dan titik semburan api.
5. contact-sheet.jpg — frame kunci berurutan.
6. LAPORAN.md — spesifikasi hasil ffprobe, skor QA 2 lapis per dimensi, catatan jujur kekurangan, dan langkah merge VO nanti.

## QA wajib sebelum menyatakan selesai
ffprobe + decode bersih, safe-area pass, inspeksi gerak >=2,5 fps sepanjang video dan >=6 fps di semburan api/transisi, nol hard-reject fisika (nasi terlempar mengikuti gravitasi dan kembali ke wok, api menyambar tetesan minyak bukan membakar nasi jadi arang), skor rata-rata >=8,0 dan tidak ada dimensi <7. Perbaiki dulu bila belum lolos.
