# Episode baru final Jakarta tenggelam bukan karena laut + VO

Perintah Railan 2026-12-31: render konten selanjutnya di Antigravity, sesuaikan dengan VO, 1 konten 1 percakapan. Baca dan pahami AGENTS.md root + isi docs/, ikuti standarnya. Episode BARU: buat episodes/jakarta-amblas/, bangun scene dari nol pola episode sebelumnya (Three.js renderAt(t), root node_modules saja, tanpa npm install/junction, claude-animation-skills hanya pustaka gaya read-only).

VO master timing 30,02 detik: episodes/vo-baru-jakarta-amblas.wav
Fakta: permukaan laut global naik ±4 mm/tahun, titik kritis Jakarta Utara amblas hingga ±20 cm/tahun (riset geodesi), penyedotan air tanah membuat lapisan tanah mengempis padat, daratan turun jauh lebih cepat dari laut naik.

STYLE EFFECT WAJIB (Railan): procedural noise, softbox keylight, bump mapping, instance scattering, roughness variation, water refraction (di mana ada air/kaca), practical light, volumetric stream, depth of field, bloom + color grade. Tekstur/warna/bayangan/cahaya memperbagus tampilan, tidak crush hitam.

VO 1,00x jangan di-stretch, caption 1-3 kata sinkron ±0,06 dtk (faster-whisper id + onset RMS), visual event ≤1,5 dtk, vacuum beat 80-120 ms sebelum hero impact, ending loop/debat.

Setelah render: cek catatan jujur/kekurangan, PERBAIKI, render ulang sampai benar-benar final.

Target: jakarta-amblas-final.mp4 (1080x1920 30fps H.264 yuv420p +faststart, AAC stereo 48kHz, -14 LUFS ±1, TP ≤-1,5 dBTP), stem-musik-sfx.wav, config caption, contact-sheet, LAPORAN-FINAL.md jujur (QA 8 dimensi ≥8,0 tanpa <7, kekurangan awal->perbaikan->sisa). Hanya folder episode. Jangan ubah root/src/scripts/docs/AGENTS.md/episode lain. Jangan upload/posting.
