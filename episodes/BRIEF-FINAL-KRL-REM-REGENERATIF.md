# Episode baru final KRL rem regeneratif menghasilkan listrik + VO

Perintah Railan 2026-12-31: render konten selanjutnya di Antigravity, sesuaikan dengan VO, 1 konten 1 percakapan. Baca dan pahami AGENTS.md root + isi docs/, ikuti standarnya. Episode BARU: buat episodes/krl-rem-regeneratif/, bangun scene dari nol pola episode sebelumnya (Three.js renderAt(t), root node_modules saja, tanpa npm install/junction, claude-animation-skills hanya pustaka gaya read-only).

VO master timing 29,25 detik: episodes/vo-baru-krl-rem-regeneratif.wav
Fakta: desing rem KRL masuk stasiun = motor traksi berbalik jadi generator saat melambat, energi dikirim balik lewat kabel atas 1.500 V DC mendorong KRL lain, hemat listrik hingga ±30%.

STYLE EFFECT WAJIB (Railan): procedural noise, softbox keylight, bump mapping, instance scattering, roughness variation, water refraction (di mana ada air/kaca), practical light, volumetric stream, depth of field, bloom + color grade. Tekstur/warna/bayangan/cahaya memperbagus tampilan, tidak crush hitam.

VO 1,00x jangan di-stretch, caption 1-3 kata sinkron kata terucap ±0,06 dtk (faster-whisper id + onset RMS), visual event ≤1,5 dtk, vacuum beat 80-120 ms sebelum hero impact, ending loop/debat.

Setelah render berhasil: cek catatan jujur/kekurangan QC-mu, PERBAIKI temuannya, render ulang sampai benar-benar final. Jangan berhenti di draft.

Target folder episode: krl-rem-regeneratif-final.mp4 (1080x1920 30fps H.264 yuv420p +faststart, AAC stereo 48kHz, -14 LUFS ±1, TP ≤-1,5 dBTP), stem-musik-sfx.wav, config caption, contact-sheet dari MP4 final, LAPORAN-FINAL.md jujur (spek, QA 8 dimensi ≥8,0 tanpa <7, kekurangan awal->perbaikan->sisa). Kerja hanya di folder episode. Jangan ubah root/src/scripts/docs/AGENTS.md/episode lain. Jangan upload/posting.
