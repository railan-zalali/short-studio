# Perbaikan kekurangan Hari 9 (dari LAPORAN-FINAL.md §6)

Railan menegaskan: cek catatan jujur/kekurangan setelah render, perbaiki sampai benar-benar final. Perbaiki semua di bawah, render ulang hari-09-kalimantan-final.mp4 (timpa versi final ini), perbarui LAPORAN-FINAL.md dan contact-sheet.jpg. Sekalian turunkan ukuran file final yang sekarang 88 MB ke kisaran wajar Shorts (target <35 MB) tanpa menurunkan resolusi/fps/kualitas visual nyata (CRF lebih efisien), tetap 1080x1920 30fps yuv420p faststart AAC 48kHz -14 LUFS ±1.

1. Label SUMATERA Shot 2 (3,25-7,35 dtk) terpotong tepi kiri saat kamera menyapu. Atur posisi/kamera/label agar tidak terpotong, atau fade label sebelum keluar frame dengan rapi.
2. Caption "NOL GUNUNG API" 1,5-2,6 dtk di atas garis benang merah/pin yang ramai. Perkuat scrim/kontras atau geser timing posisi agar terbaca bersih.
3. #hud-chip dan #micro-note muncul tajam 1 frame di seam loop (opacity 1 di Frame 0, fade-out di Frame 1001). Samakan state Frame 0 dan frame terakhir agar loop benar-benar mulus tanpa pop.
4. Badge 3D "> 500 KM" 22,3-22,7 dtk beririsan di belakang caliper-card saat fade-out. Atur urutan fade/posisi agar tidak tumpang tindih.

Setelah render: verifikasi ulang spek, ukuran, loudness, safe-area, loop seam visual+audio, Whisper kata kunci, QA 8 dimensi. Laporkan kekurangan awal -> perbaikan -> sisa.
