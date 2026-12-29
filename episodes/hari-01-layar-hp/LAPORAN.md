# LAPORAN PRODUKSI — Hari 1: Kenapa Layar HP Retak Jatuh Setinggi Lutut?

> Status: **MP4 jadi & terverifikasi (tanpa VO — musik + SFX saja sesuai brief)**
> Folder terisolasi: `D:\Railan\apl\short-studio\episodes\hari-01-layar-hp\` (nol file root / episode lain diubah, nol package baru dipasang, nol upload).

---

## 1. Deliverable

| File | Fungsi | Ukuran / Keterangan |
|---|---|---|
| `hari-01-layar-hp.mp4` | Video final siap merge VO | **13,46 MB** · `1080×1920` · `30 fps` · `27,000 dtk` |
| `stem-musik-sfx.wav` | Stem musik + SFX 3 lapis terpisah | **4,94 MB** · `48 kHz` stereo PCM 16-bit · `-14,0 LUFS`, `TP -2,3 dBFS` |
| `config/config.json` | Konfigurasi resolusi, FPS, shot, vakum, titik benturan, label breakdown & grafik | Config-driven |
| `config/words_ref.json` | Estimasi timing 77 kata + 34 beat caption warna (siap ganti saat VO asli siap) | Config-driven |
| `contact-sheet.jpg` | Contact sheet 4×4 frame kunci berurutan dari MP4 final | 16 keyframe |
| `LAPORAN.md` | Laporan QA teknis, scorecard 8 dimensi, catatan jujur, & panduan merge VO | Dokumen ini |

---

## 2. Hasil Verifikasi Teknis (Lapisan A — `ffprobe` / `ffmpeg`)

| Parameter | Target Brief / Brand DNA | Hasil Aktual MP4 Final | Status |
|---|---|---|---|
| Resolusi | `1080×1920` (9:16) | `1080×1920` | PASS |
| Frame rate | `30 fps` terkunci | `30/1` (`avg_frame_rate=30/1`, `810` frame) | PASS |
| Codec video | H.264 `yuv420p` | `h264 High`, `yuv420p`, `3,99 Mbps` | PASS |
| Streaming flag | `+faststart` | `ftyp@0, moov@32, free@30769, mdat@30777` (`moov` sebelum `mdat`) | PASS |
| Durasi & dead-tail | `26–28 dtk`, tail `≤ 0,35 dtk` | `27,000 dtk` (kata terakhir est. `26,70 dtk`, tail `0,30 dtk`) | PASS |
| Codec audio | AAC `48 kHz` stereo | `aac LC`, `48000 Hz`, `2 ch`, `256 kbps` | PASS |
| Loudness (MP4) | Mendekati `-14 LUFS` (`±1 LU`) | **`-14,9 LUFS`**, `LRA 1,8 LU` | PASS |
| True Peak (MP4) | `≤ -1,5 dBTP` | **`-2,1 dBFS`** (stem WAV: `-2,3 dBFS`, `-14,0 LUFS`) | PASS |
| Decode check | `0` error | `ffmpeg -v error -f null -` → exit `0` | PASS |
| Safe-area | `L≥6% R≤84% T≥14% B≤78%` | `180/180` status elemen **PASS** (`L≥64,8 R≤907,2 T≥268,8 B≤1497,6`) | PASS |
| Console / Page error | `0` error | `0` page error, `0` console error | PASS |
| Vacuum Beat 1 (`0,63–0,72 dtk`) | Drop 90 ms pra-benturan | `-16,3 dB` → **`-26,4 dB`** (`-10,1 dB`) → hit `-15,2 dB` | PASS |
| Vacuum Beat 2 (`15,61–15,70 dtk`) | Drop 90 ms pra-benturan | `-13,8 dB` → **`-24,2 dB`** (`-10,4 dB`) → hit `-15,0 dB` | PASS |

---

## 3. Audit Gerak & Filmmaking (Lapisan B — Inspeksi Video)

Inspeksi dilakukan langsung dari MP4 hasil render pada **2,5 fps sepanjang 27 dtk** (`68` frame berurutan) dan **6 fps** pada setiap jendela benturan/transisi (`0,35–2,00 dtk`, `3,50–5,15 dtk`, `15,30–18,60 dtk`, plus uji ulang celah sepatu `3,50–4,50 dtk`).

| No | Dimensi Audit | Skor | Catatan Evaluasi |
|---|---|---:|---|
| 1 | **Hook (0–2 dtk)** | **9,0 / 10** | Frame 0 langsung menampilkan HP mulus berputar jatuh ~10 cm di atas sudut ubin keramik, turun slow-mo → vakum 90 ms → hitstop & jaring retak dari sudut (`0,72 dtk`) → whip-cut ke palu baja menghantam tengah layar (`1,48 dtk`). |
| 2 | **Nilai & Twist Naskah** | **9,0 / 10** | Anti-"Captain Obvious": menjelaskan mekanisme tegangan tekan luar (`K⁺`) vs inti tarik internal, fakta kecepatan rambat retak `1.400–1.500 m/s` (`~4,4×` suara, `15 cm ≈ 100 µs`). |
| 3 | **Ritme & Pacing** | **8,5 / 10** | 12 beat/shot berbeda (rata-rata `1,1–2,2 dtk`), **0 dip-to-black** (whip-wash ≤ `0,15 dtk` / hard-cut aksi), jeda SFX bersih `0,45 dtk` (`15,65–16,10 dtk`), dead-tail akhir `0,30 dtk`. |
| 4 | **Fisika & Kontinuitas** | **8,5 / 10** | Nol hard-reject: retak merambat radial **murni dari sudut benturan** (`setDrawRange` diurutkan berdasarkan jarak geodesik), 32 serpihan kaca berotasi pada **centroid (CoM)** + gravitasi terskala slow-mo dan memantul di lantai ubin, siluet kaki/sepatu sudah digeser (`x=-2,1`) bebas tabrakan dengan HP jatuh di Shot 3. |
| 5 | **Variasi Kamera & Dunia** | **9,0 / 10** | 7 bahasa kamera berbeda: ECU macro sudut jatuh, 3/4 bench palu, follow-cam tinggi lutut, *exploded breakdown* 6 layer, *diegetic cross-section* laser + indenter, *editorial vector graph* (`1.500 M/DTK`), dan *dual hero CTA* — semua berlatar lantai keramik hangat atau studio slate terang tanpa *crushed black*. |
| 6 | **Hidupnya Karakter & Prop** | **8,0 / 10** | Tidak memakai rig karakter kapsul kaku; prop mekanik (HP 6 layer, palu baja, kristal kuarsa, siluet lutut bernapas halus, case TPU) memiliki antisipasi, hitstop, dan follow-through alami. |
| 7 | **Audio, VO & Foley** | **7,5 / 10** | VO belum ada (sesuai brief). Musik + SFX 3 lapis (transient + body inharmonik + sub-bass) dan 2 vakum 90 ms sudah teruji di `volumedetect`. Skor dibatasi jujur karena **audit artikulasi Whisper VO belum dilakukan** dan foley sintetis prosedural masih kalah natural dibanding rekaman sample WAV kaca asli. |
| 8 | **Caption & Ending/Loop** | **9,0 / 10** | Font Montserrat ExtraBold 1–3 kata, warna highlight tepat sesuai brief (`TAHAN PALU` emas, `SUDUT TIPISNYA` merah, `1.500 M/DTK!` cyan, `TEBAL` / `POLOSAN?` emas), *spring pop*, 100% *safe-area*, CTA debat tajam. Timing caption berbasis estimasi (`words_ref.json`) siap diganti ke `vo_words.json` asli. |

**Rata-rata Skor: `8,56 / 10` (minimal `7,5 / 10`, nol pelanggaran Hard Reject) → LOLOS.**

---

## 4. Catatan Jujur Kekurangan & Potensi Upgrade

1. **Belum ada VO asli (sesuai instruksi):** Ritme audio & caption masih berbasis estimasi `~2,92 kata/dtk` (`77` kata). Ketika VO asli direkam/digenerate nanti, durasi beberapa kalimat bisa bergeser `±0,2–0,6 dtk` sehingga caption & titik jeda `0,45 dtk` perlu disinkronkan ulang di `config/words_ref.json`.
2. **Foley kaca sintetis:** Suara *ceramic snap* + *glass shatter sweep* dirakit secara prosedural di Node.js (3 lapis tanpa dependensi luar). Hasilnya bersih, tajam, dan ada bobot sub-bass, tetapi untuk kualitas layar lebar bisa diperkaya lagi dengan layer sample foley WAV rekaman kaca pecah asli.
3. **Lapisan kaca di Shot 7 (`15,92 dtk`):** Retak penampang digambar sebagai garis tajam 1-piksel (*WebGL `LineSegments`* — keterbatasan native ANGLE/D3D11 yang mengunci `linewidth = 1`). Di layar HP sudah terbaca, terutama karena bayangan gelap pendamping, tetapi ketebalan retak bisa dibuat lebih dramatis memakai strip mesh/ribbon bila diinginkan.
4. **Siluet lutut Shot 3:** Desain celana jeans/sepatu sengaja disederhanakan sebagai acuan skala (`~50 cm`). Jika ingin lebih sinematik, dapat ditambah lipatan kain/tekstur denim di iterasi mendatang.
5. **Headroom LRA:** Karena tanpa VO yang memberi dinamika bicara, `LRA` stem musik+SFX berada di `1,8 LU` (cukup padat agar *mobile speaker* konsisten). Saat merge VO nanti, wajib di-*duck* agar dialog menonjol `+6 s.d. +9 dB` di atas musik.

---

## 5. Cara Merge Voiceover Asli Nanti (Tanpa Ubah Scene 3D)

1. Simpan VO bersih (`24/48 kHz` mono, sudah di-trim silence awal/akhir, `1,00×` tanpa *time-stretch*) sebagai `audio/vo_final.wav`.
2. Ekstrak timestamp per kata (`faster-whisper`) → perbarui `config/words_ref.json` (`captions` dan `words`) sehingga toleransi sinkronisasi `≤ ±0,06 dtk`.
3. Bila hanya ada selisih kecil dan tidak perlu ubah animasi, langsung gabungkan `vo_final.wav` + `stem-musik-sfx.wav` (dengan *ducking* musik `-9 s.d. -11 dB` saat VO aktif + `loudnorm` akhir `-14 LUFS / TP ≤ -1,5 dBTP`):
   ```powershell
   ffmpeg -y -i hari-01-layar-hp.mp4 -i stem-musik-sfx.wav -i vo_final.wav `
     -filter_complex "[1:a]volume=0.32[bed];[2:a]volume=1.0,asplit=2[vo][sc];[bed][sc]sidechaincompress=threshold=0.03:ratio=4:attack=15:release=180[duck];[duck][vo]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[aout]" `
     -map 0:v:0 -map "[aout]" -c:v copy -c:a aac -b:a 192k -ar 48000 -ac 2 -movflags +faststart hari-01-layar-hp-with-vo.mp4
   ```
4. Bila caption juga perlu ikut timestamp VO baru, jalankan ulang `node scripts/test-safe-area.mjs` lalu `node scripts/render.mjs --skip-audio` (durasi render ~55 dtk di GPU AMD) sebelum menjalankan perintah *merge* di atas.
5. Jalankan ulang verifikasi `faster-whisper` pada audio final untuk memastikan **100% kata kunci** (`palu`, `lutut`, `tekanan luar`, `sudut tipisnya`, `pasir tajam`, `seribu lima ratus meter per detik`, `casing tebal`, `polosan`) terdengar jelas.
