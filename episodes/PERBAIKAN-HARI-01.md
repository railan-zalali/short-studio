# Perbaikan kekurangan Hari 1 (dari LAPORAN-FINAL.md §5)

Railan menegaskan: cek catatan jujur/kekurangan setelah render, perbaiki sampai benar-benar final. Perbaiki yang bisa diperbaiki, render ulang hari-01-layar-hp-final.mp4 (timpa versi final ini, MP4 lama lain jangan disentuh), perbarui LAPORAN-FINAL.md dan contact-sheet-final.jpg.

1. Transient cornerHookHit di 1,58 dtk menyentuh konsonan awal "lutut" (1,60 dtk) sampai Whisper MP4 membaca "nutut". Geser cornerHookHit 20-30 ms lebih awal (sekitar 1,55 dtk) dengan fade lebih cepat, verifikasi Whisper pada MP4 mix membaca "lutut" dengan benar dan vacuum/hook tetap tajam.
2. Shot 10 t≈25,3-25,5 dtk: sudut bawah HP kiri terlalu dekat bumper emas HP kanan. Beri jarak aman yang jelas sepanjang kemiringan, tanpa menutupi layar/CTA.
3. Foley prosedural dan ejaan ASR master tidak perlu dikejar (batasan pipeline/sumber), catat tetap jujur.

Setelah render: verifikasi ulang spek, loudness, safe-area, loop seam, Whisper kata kunci pada MP4 mix, QA 8 dimensi. Laporkan kekurangan awal -> perbaikan -> sisa.
