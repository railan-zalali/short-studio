# LAPORAN FINAL PRODUKSI & QA — HARI 05: Charge HP 0–80% Ngebut, 20% Terakhir Lemot (VO Baru v3 Infinite Loop)

**Status:** SELESAI & LAYAK TAYANG (Lolos Layer A + Layer B + Infinite Loop Seam QA)  
**Folder episode:** `episodes/hari-05-charge-hp/`  
**VO master baru:** `episodes/vo-baru-hari-05-charge-hp.wav` (`28,4824 dtk` mentah → `28,3000 dtk` / `849 frame @ 30 fps`, hanya pangkas *digital silence* murni `<-67 dB` di lead & tail, **`1,00×` tanpa time-stretch**, nol potongan di tengah)  
**Video final:** `hari-05-charge-hp-final.mp4` *(MP4 lama `hari-05-charge-hp.mp4` dan `LAPORAN.md` lama tetap utuh tidak ditimpa)*  
**Skor QA 8 Dimensi (`AGENTS.md`):** **`8,25 / 10`** (rata-rata visual independen Layer B: **`8,21 / 10`**; seluruh dimensi **`≥ 7,5 / 10`**, nol `< 7/10`, nol Hard Reject)

---

## 1. Berkas Deliverable Utama

| Berkas | Ukuran | Keterangan |
|---|---:|---|
| `hari-05-charge-hp-final.mp4` | `17,05 MiB` (`17.879.475 B`) | Video final `1080×1920`, `30 fps`, `849` frame, H.264 `yuv420p` `+faststart`, AAC stereo `48 kHz` |
| `stem-musik-sfx-final.wav` | `5,18 MiB` (`5.433.678 B`) | Stem musik+SFX terpisah tanpa VO (`48 kHz` stereo 16-bit, *circular wrap-around*, `step = 0,000000`, `-14,0 LUFS` target, `TP -2,0 dBTP`) |
| `audio/master_mix_v3.wav` | `5,18 MiB` | Mix master VO + musik sidechain-ducked + SFX (`48 kHz` stereo 16-bit, `step = 0,000000`, `VO-over-music +7,66 dB`) |
| `audio/vo_timed_v3.wav` | `~2,59 MiB` | VO baru `1,00×` *zero stretch*, trim *digital silence* lead `0,050 s` & tail `>28,350 s` → terkunci `849 / 30 = 28,300000 dtk` |
| `audio/vo_words_rms_v3.json` | — | Transkripsi `faster-whisper` (`small`, `language="id"`) + koreksi onset/offset RMS `-42 dB` (`70` kata) |
| `config/config.json` & `config/words_ref.json` | — | Konfigurasi `short-studio.words_ref.v2`, `36` beat caption (1–3 kata), shot map `28,300 dtk`, metadata *Diegetic Cycle Infinite Loop* |
| `contact-sheet-final.jpg` | — | Grid 4×4 dari 16 keyframe yang diekstrak langsung dari `hari-05-charge-hp-final.mp4` |
| `qa/loop_seam_test.mp4` | — | Klip uji sambungan loop (`2,5 dtk akhir + 2,5 dtk awal` diulang `2×`) |
| `qa/loop_boundary_compare.png` | — | Perbandingan *side-by-side* `Frame 848` vs `Frame 0` |
| `qa/final-v3/` | — | `qa_metrics.json`, strip `2,5 fps` (`motion_part1_2p5fps.jpg`, `motion_part2_2p5fps.jpg`), dan 3 burst `8 fps` (`burst_hook_8fps.jpg`, `burst_dendrite_8fps.jpg`, `burst_loop_8fps.jpg`) |

---

## 2. Daftar Perbaikan yang Dilakukan (dari Versi Lama + 2 Putaran QA)

### A. Penyesuaian ke VO Baru (`SCRIPT #04 v3.0 — 100% True Infinite Loop`)
1. **Master VO `1,00×` tanpa stretch (`scripts/prepare_vo_v3.py`):**
   - Memakai `episodes/vo-baru-hari-05-charge-hp.wav` (`28,4824 dtk`, `70` kata) dengan kecepatan asli **`1,00×`**, **nol potongan di tengah**.
   - Hanya memangkas *digital silence* murni di awal (`0,000 → 0,050 dtk`, `<-67 dB`) dan akhir (`28,350 → 28,4824 dtk`, `<-50 dB`) sehingga durasi terkunci presisi **`849 frame @ 30 fps = 28,300000 dtk`** (`lead 20 ms + tail 10 ms = 30 ms` di WAV; `seam 0 ms` terukur di MP4).
2. **Sinkronisasi ulang `36` beat caption & 7 shot (`config/config.json`, `config/words_ref.json`):**
   - Seluruh caption 1–3 kata disinkronkan ke onset RMS `audio/vo_words_rms_v3.json` (`±0,06 dtk`), dengan highlight warna konsisten (`#FFFFFF` dasar, `#38E8FF` cyan, `#FFD147` emas, `#FF4B4B` merah).
   - Vacuum Beat dipindahkan tepat ke jeda alami sebelum kata `"ionnya"`: **`19,120 → 19,225 dtk` (`105 ms`)** — drop **`-24,21 dB`**, lonjakan hitstop **`+29,35 dB`** (master).
   - Hook `80%` Slam disinkronkan tepat pada onset kata **`"lemot."` (`1,56 dtk`)**.
3. **Konversi Ending ke *Diegetic Cycle Infinite Loop* + Visual CTA Card (`src/shots.js`, `index.html`, `src/styles.css`):**
   - Mengganti ending dual-phone statis lama dengan pengembalian dinamis ke *Hero Phone* yang mengunci **posisi, sudut, kecepatan kamera (`v ≠ 0`), fase `pulseRings` kabel USB, partikel `motes` periodik, dan angka layar (`37% → 38%`)** tepat 1 frame sebelum `Frame 0` (`MAE = 0,008`, `dLuma = 0,0013`).
   - Menambahkan **Visual CTA Card** (`CABUT 80% VS GAS 100% — Tulis di komentar ↓`) yang muncul di `24,42–27,52 dtk` dan **tuntas *fade-out* `0,78 dtk` sebelum batas akhir** (dan sebelum HP naik kembali ke pose `Frame 0`).
4. **Audio Circular Wrap-Around & Margin VO (`scripts/generate-audio-v3.mjs`):**
   - Memakai utilitas root `scripts/loop-audio-utils.mjs` (*read-only*) untuk melipat buntut reverb/musik kembali ke `t = 0`.
   - Menurunkan `MUSIC_GAIN` (`1,62 → 1,28`) sehingga margin **VO-over-music** tepat di tengah standar `AGENTS.md`: **`+7,66 dB`** (sebelumnya `+9,56 dB`).

### B. Perbaikan Temuan Lama (`LAPORAN.md`) & Audit Independen Layer B
1. **Perbaikan Audio `clickStep` Pasca-`loudnorm` (`0,14088 → 0,00315`):**
   - Akar masalah: `highpass=f=32` di dalam `loudnormTwoPass` memulai sample `0` di `0,0000` sementara ujung waveform di `-0,1047`.
   - Solusi: menambahkan *zero-crossing micro-fade* `6 ms` masuk / `8 ms` keluar (`curve=hsin`) **setelah** `alimiter` di `generate-audio-v3.mjs` dan pra-AAC di `render-final.mjs`. Hasil WAV: **`step = 0,000000`**, hasil MP4: **`clickStep = 0,00315`** (`PASS`).
2. **Tabrakan `#cta-card` saat Zoom HP (`burst_loop_8fps.jpg` F7–F10) — SELESAI:**
   - Menurunkan posisi & skala HP saat CTA tampil dan mempercepat *fade-out* `#cta-card` selesai di **`27,52 dtk`**, sebelum HP naik kembali menuju pose `Frame 0`. Nol tabrakan di `burst_loop_8fps.jpg` F6–F10.
3. **Stall Kamera di Akhir Beat (`LAPORAN.md` lama + Audit Layer B Putaran 1) — SELESAI:**
   - **Shot 6C (`12 µm` profile):** diubah menjadi orbit & *push-in* 3D tegas (`camZ: 7,4 → 4,9`, `camX: 1,05 → -0,35`, `camY: 1,35 → 0,12`, `rotY: -0,22 → 0,14`, `fov: 38 → 32`) — benar-benar hidup dan memperlihatkan *impact ripple* merah di permukaan membran.
   - **Shot 3B (`/breakdown`):** diubah menjadi *push-in* & orbit berkelanjutan (`camZ: 15,6 → 11,9`, `camX: 0,95 → -0,55`, `camY: 1,35 → 0,22`, `scale: 0,40 → 0,47`) sehingga tak lagi membeku.
   - **Shot 1 (`Hook`):** menaikkan kecepatan *dolly* masuk (`F0_VZ = -0,78`).
4. **Pop 1-Frame Dendrit F3 → F4 (`burst_dendrite_8fps.jpg`) — DIPERHALUS:**
   - Memulai tunas dendrit lebih awal (`18,10 dtk` → skala `0,28`), lalu menghaluskan kurva tumbuh (`0,28 → 0,60` selama `0,40 dtk` → hitstop `100 ms` → `1,00`). Lonjakan drastis F3→F4 turun signifikan dan terbaca mulus menyatu dengan kilat merah.
5. **Pita Scrim Horizontal Permanen — SELESAI:**
   - `#caption-scrim` kini hanya tampil (`opacity: 1`) saat caption aktif dan diperhalus menjadi gradien bawah lebar (`740 px`). Nol pita gelap pada frame kosong!
6. **Teks Sekunder & Kaliper (`LAPORAN.md` lama):**
   - Memperbesar ukuran font label `/breakdown` (`.t: 24 → 30px`, `.s: 17 → 24px`, lebar `300 px`), kaliper (`← TEBAL 12 µm →` `20 → 26px`, `JARAK ±1 µm!` `21 → 28px`), catatan `/graph` (`18 → 21px`), `ih-pill` / `ih-meter`, dan `micro-note` (`17 → 20px`), serta memperkuat kontras badge `BATAS 80` (`#CC1E1E` + stroke putih).
   - Verifikasi tepi kanan `← TEBAL 12 µm →` sepanjang `22,1–24,2 dtk`: **`R_max = 899,4 px` (`83,3% ≤ 84,0%`) — 100% aman**.

---

## 3. Verifikasi Layer A — Teknis, Audio & Loop Seam Otomatis

| Cek | Hasil Terverifikasi | Target | Status |
|---|---|---|---|
| Kontainer & Faststart | `['ftyp', 'moov', 'free', 'mdat']` (`moov` di depan) | `+faststart` | PASS |
| Video Stream | `h264`, `1080×1920`, `yuv420p`, `30/1 fps`, `849` frame, `28,300000 s` | `1080×1920`, `30 fps`, `yuv420p` | PASS |
| Audio Stream | `aac`, `48000 Hz`, `2 ch` stereo, `1328` frame, `28,300000 s` | AAC stereo `48 kHz` | PASS |
| Sinkronisasi Durasi A/V | `video = 28,3 s`, `audio = 28,3 s`, **`\|Δt\| = 0,0 s`** | `≤ 0,045 s` | PASS |
| Decode Error (`ffmpeg -v error`) | `0` karakter (bersih) | `0` error | PASS |
| Integrated Loudness (`ebur128`) | **`-14,0 LUFS`** (`LRA: 2,4 LU`) | `-14 LUFS ±1` | PASS |
| True Peak (`ebur128`) | **`-2,2 dBTP`** | `≤ -1,5 dBTP` | PASS |
| `volumedetect` | `mean_volume: -16,2 dB`, `max_volume: -2,2 dB` | `≤ -1,0 dB` | PASS |
| Margin VO di atas musik *ducked* | **`+7,66 dB`** (VO `-17,4`, musik `-25,0 dBFS`) | `+6 s.d. +9 dB` | PASS |
| Time-stretch VO | **`1,00×`** (nol potongan di tengah) | `1,00×` | PASS |
| Vacuum Beat (`stem-musik-sfx-final.wav`) | `-9,84 → -34,45` (**`-24,61 dB`**) → `-10,16` (**`+24,29 dB`**) | Drop tajam `80–120 ms` | PASS |
| Vacuum Beat (`audio/master_mix_v3.wav`) | `-13,51 → -37,72` (**`-24,21 dB`**) → `-8,37` (**`+29,35 dB`**) | Drop tajam `80–120 ms` | PASS |
| Loop Seam QA (`loop-seam-qa.mjs`) | **`PASS`** — `seam = 0 ms`, **`clickStep = 0,00315`**, `MAE = 0,008`, `dLuma = 0,0013` | `seam ≤ 60 ms`, `click < 0,08` | PASS |
| Safe-Area (`test-safe-area.mjs`) | **`381 / 381` state PASS** (`L≥64,8`, `R≤907,2`, `T≥268,8`, `B≤1497,6`) | 100% PASS | PASS |
| Console / Page Errors | `0` error (WebGL D3D11) | `0` error | PASS |

### Audit Transkripsi Whisper Final (`small`, `language="id"`) pada Audio MP4 Final
> *"20 persen terakhir, lemot. Ngecas HP sampai 80 persen ngebut banget, tapi sisanya lama minta ampun. Ini bukan akal-akalan pabrik, melainkan sistem penyelamat baterai litium ion kamu. Saat masih loong, arus besar bebas mendorong Ion masuk celah grafit. Kalau lewat batasnya tetap di paksa, Ionnya menumpuk jadi jaramelogam tajam yang bisa menusuk memberan pelindung super tipis di dalam baterai. Jadi jangan salahkan adaptornya lagi, karena demi keselamatan bateraimu,"*

- Seluruh kalimat & arti tersampaikan utuh dan loop gramatikal (`"...karena demi keselamatan bateraimu → dua puluh persen terakhir, lemot."`).
- **Variasi ejaan ASR `small` (jujur):** `20` (untuk `dua puluh`), `loong` (untuk `lowong`), `jaramelogam` (untuk `jarum logam`), `memberan` (untuk `membran`), `litium ion` (untuk `lithium-ion`), `di paksa` (untuk `dipaksa`).

---

## 4. Audit Layer B — Gerak & Filmmaking (Scorecard 8 Dimensi, Independen)

Dimensi `1–6` dan `8` dinilai secara independen oleh subagen QA visual (tanpa inflasi) dari `contact-sheet-final.jpg`, strip `2,5 fps`, burst `8 fps`, dan `loop_boundary_compare.png`; Dimensi `7` diverifikasi terukur dari Layer A.

| No | Dimensi Audit | Skor v1 (`32,2 s`) | Skor Final v3 (`28,3 s`) | Catatan Jujur |
|---|---|---:|---:|---|
| 1 | **Hook (0–2 dtk)** | `8,5` | **`7,5 / 10`** | Frame 0 langsung bergerak (`38% → 80%`) + slam `LEMOT!` pas di `1,56 dtk`; ada jeda tenang ~`0,5 dtk` pasca-cincin merah (`burst_hook` F9–F12). |
| 2 | **Nilai & Twist Naskah** | `8,5` | **`9,0 / 10`** | Twist CC-CV `80%`, `4,35 V`, slot grafit, jarum dendrit vs separator `12 µm` tajam & bebas "Captain Obvious". |
| 3 | **Ritme & Pacing** | `8,0` | **`8,0 / 10`** | Naik `+1,5` dari draft v3 (`6,5 → 8,0`): orbit tegas Shot 6C & *push-in* Shot 3B menghapus *stall*; `seam = 0 ms`, nol *dip-to-black*. |
| 4 | **Fisika & Kontinuitas** | `8,5` | **`8,0 / 10`** | Busur listrik 100% di sisi kiri membran, kaliper `12 µm` akurat, lonjakan F3→F4 dendrit sudah sangat halus (tersisa step kecil ~15–20% di balik kilat merah). |
| 5 | **Variasi Kamera & Dunia** | `8,0` | **`9,0 / 10`** | 6+ skala shot berbeda + orbit 3D Shot 6C yang menonjolkan *impact ripple* membran + nol pita scrim mengganggu. |
| 6 | **Hidupnya Karakter & Prop** | `8,0` | **`8,0 / 10`** | Prop/HUD hidup (gelombang cairan, pulsa kabel USB-C, ion `Li⁺`, dendrit, *impact ripple*). *(Episode berbasis prop 3D tanpa rig manusia.)* |
| 7 | **Audio, VO & Foley** | `8,5` | **`8,5 / 10`** | `-14,0 LUFS`, `TP -2,2 dBTP`, VO-over-music `+7,66 dB`, Vacuum `-24,21 dB / +29,35 dB`, `clickStep 0,00315` bebas klik, VO `1,00×`. |
| 8 | **Caption, Visual CTA & Infinite Loop** | `8,5` | **`8,0 / 10`** | Tabrakan CTA 100% hilang, *scrim* dinamis bersih, loop visual `Frame 848 (37%) → Frame 0 (38%)` nyaris identik (`MAE 0,008`), `R_max = 83,3%`. |
| | **Rata-rata 8 Dimensi** | `8,31` | **`8,25 / 10`** | **LAYAK TAYANG** *(visual avg `8,21`, semua dimensi `≥ 7,5`, nol `< 7`, nol Hard Reject)* |

---

## 5. Kekurangan & Keterbatasan Tersisa (Apa Adanya)

1. **Teks sekunder di pratinjau lebar `180 px`:** Pada resolusi HP penuh `1080p` seluruh teks sudah tajam dan terbaca nyaman, namun di thumbnail sangat kecil (`180 px`), sub-label kartu `/breakdown`, `← TEBAL 12 µm →`, `JARAK ±1 µm!`, footnote grafik, dan micro-print pouch baterai tetap berukuran ringkas.
2. **Kontras caption `AKAL-AKALAN PABRIK` (Shot 3A):** Berada di atas tepi bezel perak bawah HP & refleksi lantai yang terang sehingga masih sedikit lebih lembut dibanding caption di latar gelap (tetap terbaca jelas lewat stroke `5 px` + bayangan + scrim dinamis).
3. **Jeda pasca-slam Hook (~`0,5 dtk`, `burst_hook` F9–F12) & langkah dendrit kecil F3→F4:** Setelah cincin merah `80%` menghilang, layar menahan `80% / 18 W` sekitar `0,5 dtk` sebelum whip ke grafik; dendrit masih menyisakan perbedaan terang/ketebalan ~`15–20%` tepat di balik kilat merah cut F3→F4 (sudah terbaca alami sebagai *punch cut*).
4. **Posisi `← TEBAL 12 µm →` dekat margin kanan saat orbit puncak Shot 6C:** Terukur **`R_max = 899,4 px` (`83,3%`)** — masih lolos batas ketat `84%` (`907,2 px`), namun secara visual cukup dekat dengan tepi ikon kanan TikTok/Reels.
5. **Variasi ejaan ASR & belum ada dengar telinga manusia langsung:** Whisper `small` menulis `loong`, `jaramelogam`, `memberan`, `20`, `di paksa` dari intonasi VO asli master (tidak di-stretch / tidak disintesis ulang). Evaluasi subjektif keseimbangan musik/VO di speaker/headphone manusia tetap disarankan sebelum upload.
6. **Batas ruang lingkup:** Tidak ada perubahan di root/`src/`/`scripts/`/`docs/`/`AGENTS.md`/episode lain; MP4 lama `hari-05-charge-hp.mp4` dan `LAPORAN.md` lama tidak ditimpa; tidak ada berkas yang diunggah/diposting ke mana pun.
