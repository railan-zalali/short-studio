# BRIEF LANJUTAN RENDER HARI 3 — Nasi Goreng Tek-Tek (PC DSK)

Kamu agent Antigravity di project short-studio PC DSK (C:\Railan\short-studio). Railan mengizinkan pemakaian Antigravity khusus untuk MELANJUTKAN render Hari 3 ini sampai MP4 jadi dan terverifikasi. Voiceover menyusul dari Railan: jangan buat VO/TTS, jangan upload/posting ke mana pun.

## Kondisi awal (jangan mulai dari nol)
Folder episode sudah tersalin dari PC lain ke C:\Railan\short-studio\episodes\hari-03-nasi-goreng-tektek\ dan berisi scene yang sudah dibangun (index.html, src/, scripts/, config/, fonts/), output/stem-musik-sfx.wav, dan output/stills/. Yang BELUM ada: MP4 final dan LAPORAN.md. Tugasmu: audit kondisi scene/stem yang ada, perbaiki seperlunya, render MP4 final, QA, dan laporkan. Jangan membuang pekerjaan yang sudah ada tanpa alasan teknis yang jelas di laporan.

## Sumber wajib dibaca dulu
1. C:\Railan\short-studio\AGENTS.md bila ada di root project ini; bila tidak ada, pakai standar di brief asal.
2. C:\Railan\short-studio\episodes\BRIEF-HARI-03.md — brief asal Hari 3 (abaikan path D:\Railan\apl\... di dalamnya, itu path PC lama; semua path sekarang di C:\Railan\short-studio\...).

## Batasan isolasi
- HANYA bekerja di C:\Railan\short-studio\episodes\hari-03-nasi-goreng-tektek\
- DILARANG mengubah file asli/root project, folder Hari 1 dan Hari 2, pilot-zach-wajan/, output/ root, package.json root, AGENTS.md. Jangan install package baru ke root.

## Episode (ringkas dari brief asal)
- Judul: Kenapa Nasi Goreng Abang Tek-Tek Lebih Enak dari Buatan Rumah? Gaya zach-d-films (wajan menyala slow-mo) + insert breakdown lapisan reaksi panas.
- Fakta: Maillard ~140-165°C, karamelisasi ~160-180°C, wok hei butuh kompor jet >300°C + pirolisis tetesan minyak tersambar api.
- Hook Frame 0: semburan api oranye menyambar di atas wok saat nasi terlempar, tracking follow-cam. Vacuum beat 90 ms saat api menyambar minyak, whoosh + sizzle 3 lapis.
- Naskah VO acuan timing ada di BRIEF-HARI-03.md (79 kata, target durasi 27-29 dtk, jeda SFX 0,45 dtk di semburan api). Ending debate CTA api vs bumbu, dead-tail <=0,35 dtk.

## Deliverable di folder episode
1. hari-03-nasi-goreng-tektek.mp4 di folder episode (sejajar pola Hari 1/2) — 1080x1920, 30 fps terkunci, H.264 yuv420p +faststart, audio AAC 48 kHz stereo musik+SFX saja tanpa VO, headroom untuk VO nanti, loudness mendekati -14 LUFS, true peak <= -1,5 dBTP.
2. Caption kinetik 1-3 kata/beat, safe-area L>=6% R<=84% T>=14% B<=78%, highlight >300°C merah #FF4B4B, WOK HEI emas #FFD147, KARAMELISASI cyan #38E8FF, API / BUMBU? emas, timing config-driven agar bisa disinkronkan ulang ke VO asli.
3. Pastikan stem-musik-sfx.wav, config/words_ref timing, dan contact-sheet.jpg ada dan konsisten dengan MP4 final (perbarui bila scene berubah).
4. LAPORAN.md — spesifikasi ffprobe, skor QA 2 lapis per dimensi, catatan jujur kekurangan, langkah merge VO nanti.

## QA wajib sebelum menyatakan selesai
ffprobe + decode bersih, safe-area pass, inspeksi gerak >=2,5 fps sepanjang video dan >=6 fps di semburan api/transisi, nol hard-reject fisika (nasi terlempar mengikuti gravitasi dan kembali ke wok, api menyambar tetesan minyak), tekstur/warna/bayangan/cahaya terbaca dan wajan tidak crush hitam pekat, skor rata-rata >=8,0 dan tidak ada dimensi <7. Perbaiki dulu bila belum lolos.
