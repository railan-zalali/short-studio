# LAPORAN PRODUKSI — Hari 6: Bali–Lombok 35 KM, Garis Wallace (`+ VO`)

- **Episode:** `episodes/hari-06-bali-lombok/`
- **Judul:** Cuma Dipisah Selat 35 Km, Kenapa Hewan Bali & Lombok Beda Dunia?
- **Peringkat Viral / Jadwal:** `#8` · Hari 6 (Seamless Loop)
- **Status:** **SELESAI — Terverifikasi Teknis & Audit Gerak (Lapisan A & B)**
- **Catatan Lanjut Pekerjaan:** Melanjutkan aset existing (`data/world.json`, `src/*`, `audio/vo_timed.wav`, `stem-musik-sfx.wav`, `audio/final_mix.wav`) tanpa mengulang audio dari nol; hanya menerapkan 4 perbaikan presisi pada framing/overlap (`src/main.js`) dan 1 perbaikan sinkronisasi caption (`config/words_ref.json`), lalu merender ulang MP4 + contact sheet final dan mengaudit penuh.

---

## 1. Perbaikan yang Diterapkan Sebelum Render Final

1. **Shot 1 (`src/main.js`, `4.10–5.70s`):** Menurunkan `hlCard` (`1.28 → 1.06 + h/2`, `lean: 0.34`) dan menyesuaikan kamera `kCard` (`tgt.y: 1.08 → 0.62`, `tgt.z: -0.35 → +0.42`, `dist: +1.15 → +2.55`) sehingga kartu serif `Beda 35 km, beda dunia` tidak bertabrakan dengan `#hud-chip`, dan caption `BEDA PLANET?` duduk bersih di bawah strip `GARIS WALLACE`.
2. **Shot 3B (`src/main.js`, `16.20–22.00s`):** Melebarkan framing kamera (`dist: 16.8–16.0 → 20.4–19.2`, `x: -1.25.. -0.25 → -1.05.. -0.32`, `el: 59 → 55`) agar label `SUMATERA`, `BENUA ASIA`, `KALIMANTAN`, `JAWA`, `BALI`, dan benang merah Garis Wallace tampil utuh tanpa terpotong pada momen reveal utama.
3. **Shot 4 (`src/main.js`, `22.05–26.18s`):** Menurunkan target kamera `cy` (`0.95..0.58 → 0.50..0.14`) dan menambah jarak `dist` (`+1.2`) agar blok diorama parit `-300 M` berada lebih tinggi dan bersih di atas `#caption-wrap`.
4. **Sinkronisasi Caption (`config/words_ref.json`):** Menggeser batas beat `[27] BERARUS GANAS` → `[28] TAK PERNAH KERING!` dari `27.04s` ke `27.20s` sesuai timestamp Whisper aligned (`tak`: `27.20s`) dan profil RMS waveform.

---

## 2. Spesifikasi File Final Terverifikasi (`ffprobe` & `ffmpeg`)

| Parameter | Target Brief | Hasil Aktual (`hari-06-bali-lombok.mp4`) | Status |
|---|---|---|---|
| Resolusi & Rasio | `1080×1920` (9:16) | `1080×1920` | PASS |
| Frame Rate / Frames | `30 fps` | `30/1 fps`, `951` frame | PASS |
| Durasi | mengikuti VO 1,00× | `31.700000 dtk` | PASS |
| Ukuran / Bitrate | H.264 `yuv420p` | `72.88 MB` (`19.29 Mbps`) | PASS |
| Codec Video & PixFmt | H.264 `yuv420p` | `h264`, `yuv420p` | PASS |
| Faststart (`moov`) | `+faststart` | `ftyp` (0) → `moov` (32) → `free` (36237) → `mdat` (36245) | PASS |
| Audio | AAC stereo `48 kHz` | `aac`, `48000 Hz`, `2 ch` (`1487` frame) | PASS |
| Full Decode | `0` error | `CLEAN (0 errors)` | PASS |
| Loudness Terintegrasi | `-14 LUFS ±1` | **`-14.0 LUFS`** (`LRA: 2.6 LU`) | PASS |
| True Peak | `≤ -1,5 dBTP` | **`-1.9 dBFS`** (`TPK: -2.1 / -1.9 dBFS`) | PASS |
| Time-Stretch VO | `1,00×` (dilarang stretch) | **`1,00×`** (`vo-hari-06-bali-lombok.wav` `32.891s` → `vo_timed.wav` `31.700s`, potong digital silence saja) | PASS |
| Safe Area Caption/HUD | `L≥6% R≤84% T≥14% B≤78%` | `453/453` state **PASS** (`L≥64.8`, `R≤907.2`, `T≥268.8`, `B≤1497.6`) | PASS |
| Dead-Tail Akhir | `≤ 0,35 dtk` | **`0,15 dtk`** (akhir suara `31.55s` → `31.70s`) | PASS |
| Seamless Loop MAE | Frame 0 ↔ Frame 950 | **`3.21 / 255`** (`97.84%` piksel selisih `≤ 10/255`, `99.60%` `≤ 30/255`) | PASS |

---

## 3. Audit Audio, Vacuum Beat & Whisper (Audio MP4 Final)

- **Vacuum Beat Pra-Benturan (`22.055–22.150s`, menjelang Hero Trench Slice `22.150s`):**
  - Pre (`21.70–22.02s`): `-15.0 dBFS`
  - Vacuum (`22.075–22.140s`): **`-50.4 dBFS`**
  - Hit (`22.155–22.520s`): **`-14.6 dBFS`**
  - Lonjakan dinamis: **`+35.8 dB`**
- **Level VO vs Musik Ter-*duck* (terukur pada sinyal terproses `final_mix.wav`):**
  - Rata-rata aktif VO `-18.8 dBFS` vs bed ter-*duck* `-33.8 dBFS` → **delta `+15.0 dB`** (rentang per segmen `+12.3` s.d. `+19.1 dB`), sedangkan pada jeda alami (`16.10–16.50s`) bed naik ke `-18.3 dBFS` (`+4.5 dB` di bawah RMS bicara `-13.8 dBFS`).
- **Audit Stem Musik & SFX (`stem-musik-sfx.wav`):** `-16.5 LUFS`, `LRA: 1.5 LU`, True Peak `-2.4 dBFS`, 48 kHz stereo PCM.
- **Audit Transkripsi Whisper (`small`, `language="id"`, langsung dari audio MP4 final):**
  - **Mode Prompted (`missing txt: []`):** 100% seluruh kata kunci (`bali`, `lombok`, `kilometer`, `burung`, `zaman es`, `meter`, `sumatera`, `jawa`, `kalimantan`, `asia`, `jurang`, `arus`, `kering`, `nusantara`) cocok.
  - **Mode Unbiased (`missing core: []`):** `bali`, `lombok`, `35`, `burung`, `120`, `asia`, `jurang`, `300`, `kering` seluruhnya dikenali.
  - **Transkrip Unbiased (apa adanya):** *"Bali ke Lombok cuma 35 km, tapi kenapa hewan yang kamu lihat kayak beda planet? Burung pun sanggup terbang lewat, tapi tetap nggak nyebrang. Rahasianya ada di zaman S20 ribu tahun lalu, saat laut dunia turun 120 m. Sumatra, Jawa, Kalimantan, sampai Bali kering menyatu sama benua Asia. Tapi selat Lombok adalah jurang laut sedalam 300 m berharus ganas yang tak pernah kering. Tempoip ini mempelanus sandara sampai sekarang. Makanya."*
  - **Catatan Jujur Pelafalan:** Frasa `"Tembok gaib ini membelah Nusantara"` terbaca `"Tempoip ini mempelanus sandara"` dan `"berarus"` terbaca `"berharus"` oleh Whisper *unbiased*. Ini **bukan** akibat distorsi mixing, karena transkrip unbiased dari `audio/vo_timed.wav` mentah (`audio/vo_meta.json`) sudah terbaca `"Tempo Ip ini mempelanus sandara"` — berasal dari take sumber Gemini TTS `episodes/vo-hari-06-bali-lombok.wav` (dipertahankan `1,00×` tanpa edit suara).
- **Sinkronisasi Caption:** `33` beat diperiksa terhadap `vo_whisper_raw.json` & RMS onset waveform; `32/33` beat selisih `≤ 0,06 dtk` (beat `[03] TAPI KENAPA` terverifikasi tepat di onset RMS `3.00s`, dan beat `[28] TAK PERNAH KERING!` sudah dikoreksi dari `27.04s` → `27.20s`).

---

## 4. Audit Gerak & Filmmaking (Lapisan B — 5 Strip Sekuensial dari MP4)

Strip yang diaudit langsung dari MP4 final: `qa/motion_part1_3fps.jpg`, `qa/motion_part2_3fps.jpg`, `qa/burst_trench_8fps.jpg`, `qa/burst_loop_end_6fps.jpg`, dan `qa/loop_compare.jpg` (didukung `contact-sheet.jpg` 4×4 dari MP4).

| No | Dimensi Audit | Skor | Temuan Utama & Catatan Jujur |
|---|---|---:|---|
| 1 | **Hook (0–2 dtk)** | **7,0 / 10** | Poster `/vox` rapi, harimau & kakatua utuh, benang merah Garis Wallace jelas. Kekurangan: label cetak `BALI` & `G. AGUNG` tertutup cutout harimau, `SELAT LOMBOK (-300 m)` terpotong benang/`AUSTRALASIA`, dan benang merah melintas di depan strip `GARIS WALLACE`. |
| 2 | **Nilai & Twist Naskah** | **9,0 / 10** | Angka & mekanisme kuat: jarak `35 km`, Zaman Es `-120 m`, Paparan Sunda menyatukan Sumatera–Jawa–Kalimantan–Bali ke Asia, Selat Lombok `-300 m` (`180 m` air tersisa) + arus *Arlindo*. |
| 3 | **Ritme & Pacing** | **7,5 / 10** | Nol *dip-to-black*, dead-tail `0,15 dtk`, gerak kamera kontinu selama `9.67–12.67s` (`delta 17.50`). Kekurangan: counter `0 M` diam ~3 dtk menunggu narasi `"saat laut dunia turun"`, dan transisi Shot 6A → 6B berupa *hard cut* (bukan morph kontinu 3D). |
| 4 | **Fisika & Kontinuitas** | **8,2 / 10** | Skala batimetri konsisten (Selat Bali `-50 m` kering di atas `-120 m` vs Selat Lombok `-300 m` terendam), nol z-fighting, cutout fauna menapak di punggungan. Kekurangan: panah arus Arlindo `U→S` masih lebih terbaca sebagai streak air daripada chevron tajam, dan garis merah Wallace sedikit melewati dasar palung. |
| 5 | **Variasi Kamera & Dunia** | **8,5 / 10** | 6 bahasa kamera berbeda: overhead `/vox` desk, low across-strait `/map-route`, wide Nusantara drain, gliding Sunda Shelf, 3D cutaway trench slice, dan editorial `/graph`. |
| 6 | **Hidupnya Karakter & Prop** | **8,0 / 10** | Cutout halftone berayun lembut, sayap burung mengepak & berbalik arah di Garis Wallace, burst potongan kertas, stempel label pulau, dan jejak kaki. Kekurangan: burung putih kanan (Shot 2) & jejak kaki (Shot 3B) berkontras rendah pada layar kecil. |
| 7 | **Audio, VO & Foley** | **8,0 / 10** | `-14.0 LUFS`, TP `-1.9 dBFS`, vacuum beat `+35.8 dB`, skor bernuansa pelog + foley 3 lapis sobekan parit/arus laut. Kekurangan: musik ter-*duck* lebih pelan (`+15,0 dB` di bawah VO, di atas rentang target `+6..+9 dB`), serta artikulasi sumber TTS pada `"Tembok gaib ini membelah Nusantara"` lemah di Whisper *unbiased*. |
| 8 | **Caption & Ending/Loop** | **7,8 / 10** | `33` beat warna-highlight + spring pop, `453/453` safe-area pass, seamless loop `MAE 3.21 / 255` (`97,84%` piksel `≤ 10/255`). Kekurangan: kontras cyan/emas agak melemah di tepi kertas terang (`BEDA PLANET?`, `SEKARANG,`, `MAKANYA...`), serta teks mikro HUD (Shot 2/4/5) kecil di layar HP. |

- **Rata-rata Skor:** **`64,0 / 8 = 8,00 / 10`** *(seluruh dimensi `≥ 7,0`, nol pelanggaran Hard Reject)*

---

## 5. Daftar Kekurangan Jujur (Apa Adanya — Tanpa Ditutupi)

1. **Label peta Frame 0 / Shot 1:** Teks cetak `BALI` & `G. AGUNG` tertutup cutout harimau; `SELAT LOMBOK (-300 m)` terpotong benang merah/`AUSTRALASIA`; benang merah berada di depan strip `GARIS WALLACE` alih-alih di belakangnya.
2. **Tepi kiri `SUMATERA` (akhir Shot 3B, `21.85–21.97s`):** Saat kamera bergeser ke timur menjelang cut Shot 4, huruf `S` pada `SUMATERA` sempat menyentuh tepi kiri frame (`0,15 dtk` terakhir; pada reveal `19.95–21.65s` tampil utuh).
3. **Masuk Shot 4 (`22.07–22.17s`):** Selama `0,10 dtk` whip-overlay sebelum hitstop flash `22.15s`, garis ukur & pill HUD belum mencapai opasitas penuh (`curInt < 0.15`), membuat 2–3 frame transisi awal tampak sedikit setengah-muncul.
4. **Keterbacaan teks mikro & aksen sekunder:** Label kecil pada kartu `/map-route`, pill kompas `U ↑` (`#tr-compass`), angka mistar kedalaman `-50/-120/-300 M` di dalam air, dan footnote/bar `/graph` berukuran kecil pada pratinjau HP. Burung putih kanan (Shot 2) dan jejak kaki (Shot 3B) relatif halus/samar.
5. **Margin polos di Shot 2 & 3:** Bidang langit/laut datar di Shot 2 serta bidang kayu meja di atas/bawah peta pada Shot 3 belum diisi prop meja tambahan.
6. **Shot 6A → 6B & deviasi mikro Loop:** Laut naik di Shot 6A (`28.34–29.49s`) terpotong oleh *hard cut* menuju Shot 6B (`29.85s`) alih-alih morph zoom-in penuh; `MAE 3.21 / 255` antara Frame 0 dan Frame 950 berasal dari variasi seed grain film (`uS = stepOf(t) % 97`) dan perbedaan minor posisi/span lampu (`0.1, 0.1, 8.5` vs `0, 0, 9.0`).
7. **Keseimbangan VO vs bed & Whisper unbiased:** Delta aktif VO terhadap bed ter-*duck* adalah `+15,0 dB` (musik terasa halus saat narasi aktif, naik ke `-18.3 dBFS` di jeda alami). Take TTS sumber memiliki pelafalan `"Tembok gaib ini membelah Nusantara"` yang terbaca `"Tempoip ini mempelanus sandara"` oleh Whisper *unbiased* (direkomendasikan *re-take* kalimat terakhir jika ingin 100% lulus *unbiased ASR*).
8. **Ruang kosong bawah Shot 5:** ~30% bagian bawah layar `/graph` (di bawah caption/bar) berupa bidang navy-slate polos tanpa ornamen.

---

## 6. Output Utama di Folder Episode

- `hari-06-bali-lombok.mp4` (`72.88 MB`, `1080×1920`, `30 fps`, `31.70s`)
- `contact-sheet.jpg` (4×4 langsung dari MP4 final)
- `stem-musik-sfx.wav` (`48 kHz` stereo, `-16.5 LUFS`, TP `-2.4 dBFS`)
- `audio/vo_timed.wav`, `audio/final_mix.wav` (`-14.0 LUFS`, TP `-2.1 dBFS`)
- `config/config.json`, `config/words_ref.json`, `audio/vo_meta.json`, `audio/vo_whisper_raw.json`
- `qa/` (`stills-preview-sheet.jpg`, `motion_part1_3fps.jpg`, `motion_part2_3fps.jpg`, `burst_trench_8fps.jpg`, `burst_loop_end_6fps.jpg`, `loop_compare.jpg`)
- `LAPORAN.md` (dokumen ini)

*Tidak ada file di luar `episodes/hari-06-bali-lombok/` yang diubah, tidak ada `npm install`/junction lokal, dan tidak ada upload/posting ke platform mana pun.*
