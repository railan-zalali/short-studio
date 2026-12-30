# Episode baru final tabung gas LPG jarang meledak + VO

Perintah Railan 2026-12-31: render konten selanjutnya di Antigravity, sesuaikan dengan VO, 1 konten 1 percakapan. Baca dan pahami AGENTS.md root + isi docs/, ikuti standarnya. Episode BARU: buat episodes/tabung-gas-lpg/, bangun scene dari nol pola episode sebelumnya (Three.js renderAt(t), root node_modules saja, tanpa npm install/junction, claude-animation-skills hanya pustaka gaya read-only).

VO master timing 28,90 detik: episodes/vo-baru-tabung-gas-lpg.wav
Fakta: tabung LPG 3 kg diuji pecah >100 bar (SNI), biang ledakan biasanya gas bocor selang/regulator, LPG lebih berat dari udara mengendap di lantai dapur tertutup, percikan saklar memicu ledakan ruangan, baja tabung sering masih utuh. Visual aman: tanpa korban, ledakan ruangan stylized singkat, tekankan pencegahan (ventilasi, cek selang/regulator).

STYLE EFFECT WAJIB (Railan): procedural noise, softbox keylight, bump mapping, instance scattering, roughness variation, water refraction (di mana ada air/kaca), practical light, volumetric stream, depth of field, bloom + color grade. Tekstur/warna/bayangan/cahaya memperbagus tampilan, tidak crush hitam.

VO 1,00x jangan di-stretch, caption 1-3 kata sinkron ±0,06 dtk (faster-whisper id + onset RMS), visual event ≤1,5 dtk, vacuum beat 80-120 ms sebelum hero impact, ending loop/debat.

Setelah render: cek catatan jujur/kekurangan, PERBAIKI, render ulang sampai benar-benar final.

Target: tabung-gas-lpg-final.mp4 (1080x1920 30fps H.264 yuv420p +faststart, AAC stereo 48kHz, -14 LUFS ±1, TP ≤-1,5 dBTP), stem-musik-sfx.wav, config caption, contact-sheet, LAPORAN-FINAL.md jujur (QA 8 dimensi ≥8,0 tanpa <7, kekurangan awal->perbaikan->sisa). Hanya folder episode. Jangan ubah root/src/scripts/docs/AGENTS.md/episode lain. Jangan upload/posting.
