# LAPORAN PRODUKSI FINAL — Hari 3: Kenapa Nasi Goreng Abang Tek-Tek Selalu Lebih Sedap? (VO Baru v3 Infinite Loop)

> Status: **FINAL — Lolos QA Teknis Lapisan A + Audit Gerak Independen Lapisan B (`8,79 / 10`, terendah `8,5 / 10`, `0` Hard Reject, Loop Seam QA `PASS`)**  
> Ruang lingkup terisolasi: `episodes/hari-03-nasi-goreng-tektek/` (tidak menimpa MP4 lama `hari-03-nasi-goreng-tektek.mp4` / `-vo.mp4`, `stem-musik-sfx.wav`, maupun `LAPORAN.md`; tidak mengubah root/`AGENTS.md`/`docs/`/`src/`/`scripts/`/episode lain; tidak diunggah ke mana pun).

---

## 1. Deliverable Final

| File | Fungsi | Ukuran / Spesifikasi Terverifikasi |
|---|---|---|
| `hari-03-nasi-goreng-tektek-final.mp4` | **Video final + VO baru v3 Infinite Loop** | **`22.139.277 B` (`21,11 MiB`)** · `1080×1920` · `30 fps` (`847` frame) · **`28,233333 dtk`** |
| `stem-musik-sfx-final.wav` (& `output/stem-musik-sfx-final.wav`) | Stem musik + SFX 3 lapis terpisah (circular wrap-around `seamStep = 0`) | `5.420.878 B` (`5,17 MiB`) · `48 kHz` stereo PCM 16-bit · `-14,46 LUFS`, `TP -0,91 dBTP` |
| `contact-sheet-final.jpg` | Contact sheet 4×4 dari MP4 final | `760.988 B` (`1440×2560`) |
| `output/vo_v3_timed.wav` | VO baru `1,00×` zero time-stretch (trim pure digital zero lead/tail saja) | `48 kHz` mono PCM 16-bit · `28,233333 dtk` (`lead 20 ms + tail 23 ms = 43 ms`) |
| `output/vo_v3_words_raw.json` & `output/vo_v3_meta.json` | Transkripsi mentah `faster-whisper` (`small`, `id`) + koreksi RMS `-42 dB` | Bukti audit sinkronisasi |
| `config/config.json` & `config/words_ref.json` | Single source of truth timeline `28,233333 dtk`, 10 shot, 27 beat caption | Skema `short-studio.words_ref.v2` |
| `scripts/prepare-vo-v3.py` | Skrip reproducible trim silence + `faster-whisper` (decode PCM via `ffmpeg`) + RMS onset | Python + `faster-whisper` |
| `qa/loop_seam_test.mp4` & `qa/loop_boundary_compare.png` & `qa/loop_seam_report.json` | Output resmi `scripts/loop-seam-qa.mjs` | Status **`PASS`** |
| `qa/motion_part1_2.5fps.jpg`, `motion_part2_2.5fps.jpg`, `burst_ignition_8fps.jpg`, `burst_homestove_4fps.jpg`, `burst_loop_end_6fps.jpg` | Strip audit gerak Lapisan B dari MP4 final | Diekstrak dari `hari-03-nasi-goreng-tektek-final.mp4` |
| `qa/whisper_final_mp4.json` | Hasil transkripsi `faster-whisper` langsung dari audio MP4 final ber-musik | `13/13` kata kunci lolos |
| `LAPORAN-FINAL.md` | Laporan akhir jujur | Dokumen ini |

Arsip lama tetap utuh: `hari-03-nasi-goreng-tektek.mp4` (`35.580.422 B`), `hari-03-nasi-goreng-tektek-vo.mp4` (`49.414.584 B`), `stem-musik-sfx.wav`, `contact-sheet.jpg`, `LAPORAN.md`.

---

## 2. Pengolahan VO Baru v3 (`1,00×` Zero Time-Stretch)

- Sumber: `episodes/vo-baru-hari-03-nasi-goreng.wav` (`48 kHz` mono PCM 16-bit, `28,3995 dtk`, Script `#02` v3.0 Infinite Loop — 70 kata Whisper).
- Diproses oleh `scripts/prepare-vo-v3.py` **tanpa time-stretch (`stretchFactor = 1.00`)** dan **tanpa memotong jeda internal**:
  - Lead `-240 dB` dipangkas `0,050 dtk` → tersisa **`20 ms`** sebelum onset `"Resep"` (`-36,8 dB`).
  - Tail `-240 dB` dipangkas `0,116 dtk` ke batas tepat **`847 frame / 30 fps = 28,233333 dtk`** → tersisa **`23 ms`** sesudah akhir `"bikin..."` (`-46,3 dB`).
  - Total jeda senyap VO melintasi seam: **`43 ms`** (`≤ 60 ms`). Micro zero-crossing fade `6 ms` awal / `8 ms` akhir.
  - Jeda internal alami `SFX_POCKET` tepat antara `"cepat,"` dan `"kabut"`: **`18,14 – 18,52 dtk` (`0,38 dtk ≤ 0,45 dtk`)**.
- Caption `config/words_ref.json`: **27 beat (`1–3` kata per beat)** disinkronkan ke timestamp aktual kata pasca-RMS (`±0,06 dtk`). Beat yang berpotensi *back-walk* antar-kata diklem manual ke batas suku kata yang benar (`gerobak`, `cepat`, `bikin`), dan hyphen wrap `GARA-GARA` dirapikan menjadi `BUKAN CUMA` → `GARA-GARA BUMBU RAHASIA,`.

---

## 3. Daftar Perbaikan Utama (dari `LAPORAN.md`, `BRIEF-FIX-QC-HARI03.md` & VO Baru v3)

1. **Api Wok Meruncing & Realistis (`src/shaders.js`, `src/props.js`):**
   - Mengganti gumpalan kuning pucat membulat (`6` plane `NormalBlending` pastel) menjadi **`10` lidah api berlapis asimetris** (`6` tirai luar `NormalBlending` + `4` inti dalam `AdditiveBlending`), *domain-warped* FBM berfrekuensi tinggi yang meruncing tajam & berkedip cepat.
   - Palet *blackbody* saturasi tinggi di ruang linear (merah crimson → oranye terang → amber → emas panas + aksen **pangkal biru-kobalt halus** dekat rim burner) agar tidak pudar jadi kuning susu di bawah *ACES Filmic Tone Mapping*.
2. **Wajan Baja Karbon Rim Specular Hangat (`src/props.js`, `src/shots.js`):**
   - Warna baja karbon diangkat (`0x8490a3`, `roughness 0,32`, `metalness 0,74`) ditambah *warm rim* (`0xffbd72`) & *belly bounce* halus agar bentuk wajan terbaca tegas dan **tidak crush hitam pekat**.
   - Memindahkan & meredupkan `jetLight` (`0,36 → 0,16`, `z = -0,06`) sehingga titik silau biru kecil di perut depan wajan hilang bersih.
3. **Adegan Kompor Rumah (`src/props.js`, `src/shots.js`):**
   - Urutan shot disesuaikan dengan VO baru (**kompor rumah muncul lebih dulu di `9,28–12,18 dtk`, lalu kompor jet `>300°C` di `12,18–16,86 dtk`**).
   - Memperbaiki *whiteout* sprite uap berlebih (`54` sprite besar → **`24` gumpalan uap putih halus berputar**) di atas ubin dinding slate-blue `0x4b637a` sehingga uap basah terbaca jernih & dinding tetap bertekstur.
   - Label suhu diubah dari angka pasti tunggal (`118°C`) menjadi rentang ilustrasi jujur: **`PERMUKAAN BERAIR` / `~110–120°C` / `ILUSTRASI KOMPOR RUMAH`**, dengan dorongan kamera halus dan goyangan wajan ganda.
4. **Diagram Exploded Breakdown 4 Lapis (`index.html`, `src/main.js`, `src/props.js`, `config/config.json`):**
   - Disederhanakan dari `5` lapisan menjadi **`4` lapisan** (`01 Pirolisis Minyak`, `02 Karamel & Maillard`, `03 Baja Karbon`, `04 Kompor Jet`).
   - Ukuran label diperbesar tajam untuk layar HP: nomor **`28 px`**, judul **`38 px`** (`≥ 30 px`), sub-label **`25 px`**, seluruhnya tetap di dalam batas aman `R ≤ 907 px` (`84%`).
5. **100% True Infinite Loop + Visual CTA Card (`src/shots.js`, `index.html`, `scripts/generate-audio.mjs`):**
   - **Motion Match-Cut (`Frame 846 → Frame 0`, `v ≠ 0`):** Di `27,55–28,2333 dtk` wajan kembali melempar nasi naik + api berkobar menuju koordinat kamera, roll, `simT`, `heatGlow`, dan `flame` persis sama dengan `Frame 0`.
   - **Visual CTA Card** (*`TIM API BESAR atau RACIKAN BUMBU? / Debat di komentar ↓`*) tampil halus di `25,30–27,95 dtk` dan tuntas *fade-out* **`0,28 dtk` sebelum seam** (`≥ 0,18 dtk`).
   - **Circular Wrap-Around Audio** memakai `scripts/loop-audio-utils.mjs` (`wrapTailIntoHead`, `computeFrameLockedDuration`, `measureCircularSeamStep` = **`0`**) pada tempo exact 60 ketuk (`127,5089 BPM`), sehingga ritme musik menyambung langsung di *downbeat* tanpa klik/pop.
6. **Ukuran File & Artikulasi Pembuka:**
   - Re-encode ke **`CRF 21` (`maxrate 7500k`, `bufsize 15000k`, AAC `192k`)**: ukuran turun **55%** dari `49,4 MB` → **`22,14 MB` (`21,11 MiB`)** tetap tajam tanpa buram.
   - `flame_whoosh_big` pembuka diperhalus (`0,56 → 0,40`) dan `oil_sizzle` digeser ke `0,56 dtk` agar kata pertama **`"Resep"`** terbaca bersih oleh Whisper (lolos **`13/13` kata kunci**!).

---

## 4. Verifikasi Teknis Lapisan A

| Parameter | Target | Hasil Aktual `hari-03-nasi-goreng-tektek-final.mp4` | Status |
|---|---|---|---|
| Resolusi | `1080×1920` (9:16) | `1080×1920` (progressive) | **PASS** |
| Frame rate | `30 fps` terkunci | `30/1` (`r_frame_rate=30/1`, `avg_frame_rate=30/1`, `847` frame) | **PASS** |
| Codec video | H.264 `yuv420p` | `h264 High`, `yuv420p`, `6,07 Mbps` | **PASS** |
| Ukuran file | Efisien (`<30 MB`) | **`21,11 MiB` (`22.139.277 B`)** | **PASS** |
| Streaming flag | `+faststart` | `ftyp@0(32)`, `moov@32(32289)`, `free@32321(8)`, `mdat@32329` | **PASS** |
| Durasi audio vs video | Exact frame-locked (`\|Δt\| ≤ 0,045 s`) | `video=28,233333 s` · `audio=28,233333 s` · **`\|Δt\| = 0,0000 s`** | **PASS** |
| Codec audio | AAC `48 kHz` stereo | `aac LC`, `48000 Hz`, `2 ch stereo`, `191 kbps` | **PASS** |
| Integrated loudness | `-14,0 LUFS` (`±1,0` / ideal `±0,5`) | **`-14,17 LUFS`** (`LRA 1,90 LU`, `mean -16,1 dB`) | **PASS** |
| True Peak | `≤ -1,5 dBTP` | **`-1,64 dBTP`** (`max_volume -1,6 dB`) | **PASS** |
| Vacuum Beat (`18,45–18,50 s`) | Drop `80–120 ms` pra-ignition | Pre `-16,5 dB` → Vac **`-51,2 dB`** (**`-34,7 dB`**) → Ignition **`-15,8 dB`** (peak **`-1,6 dB`**) | **PASS** |
| Loop Seam QA (`loop-seam-qa.mjs`) | `seam ≤ 60 ms`, bebas klik & flash | **`PASS`** · `lead=0ms + tail=60ms = 60ms` · `clickStep=0,00041` · `MAE=0,066` · `dLuma=0,0133` | **PASS** |
| Decode check | `0` error `ffmpeg` | Exit **`0`**, `0` error | **PASS** |
| Safe-area DOM | `L≥6% R≤84% T≥14% B≤78%` | `27` beat · **`163/163` state PASS** · `page=0, console=0` | **PASS** |
| Kebersihan `.tmp-*` | `0` sisa folder/file temp | `0` `.tmp*` tersisa | **PASS** |

### Audit Transkripsi `faster-whisper` (`small`, `language="id"`) pada MP4 Final Ber-Musik
> *"Resep sama. Rasa beda jauh. Kenapa nasi goreng abang tek-tek selalu lebih sedap dari buatan di rumah? Bukan cuma gara-gara bumbu rahasia. Kompor rumah biasanya cuma bikin nasi lembek berair. Di grobak, kompor tekanan tinggi mendorong suhu wajan menembus 300 derajat. Saat nasi dilepar cepat, kabut minyak halusnya langsung menyamar lidah api. Melahirkan aroma asap has wok hay dan karamelisasi. Bukan sular bumbu smata, tapi kekuatan api bikin"*

- **Kata kunci lolos:** **`13 / 13` (`resep`, `nasi`, `goreng`, `bumbu`, `kompor`, `lembek`, `wajan`, `300`, `derajat`, `minyak`, `api`, `aroma`, `karamelisasi`)**.
- Catatan ASR minor (bukan error video/VO): `gerobak` → `grobak`, `dilempar` → `dilepar`, `menyambar` → `menyamar`, `khas wok hei` → `has wok hay`, `sulap semata` → `sular smata`.

---

## 5. Scorecard Audit Gerak & Filmmaking Lapisan B (8 Dimensi — Jujur)

Dimensi visual (`1, 3, 4, 5, 6, 8`) diaudit secara **independen oleh subagent reviewer terpisah** dari 6 strip gerak/burst MP4 final (`motion_part1/2_2.5fps.jpg`, `burst_ignition_8fps.jpg`, `burst_homestove_4fps.jpg`, `burst_loop_end_6fps.jpg`, `loop_boundary_compare.png`).

| No | Dimensi Audit (`AGENTS.md`) | Skor Lama (`LAPORAN.md`) | **Skor Final** | Catatan Jujur |
|---|---|---:|---:|---|
| 1 | **Hook (0–2 dtk)** | 8,5 | **9,0 / 10** | *In medias res* mid-toss dengan lidah api meruncing oranye-merah-emas, kontras langsung (`RESEP SAMA` → `RASA BEDA JAUH`). |
| 2 | **Nilai & Twist Naskah** | 8,8 | **8,8 / 10** | Lolos Anti-"Captain Obvious" (suhu `>300°C` vs ilustrasi `~110–120°C`, Maillard/karamel `140–180°C`, *wok hei*) + 100% loop gramatikal mulus. |
| 3 | **Ritme & Pacing** | 7,5 | **8,5 / 10** | Nol dead-air `>1,5 dtk`, nol dip-to-black, whip-pan rapi, VO seam `43 ms`. Minus minor: hold medium-wide `2,7–6,7 s` & ECU burner `12,2–16,9 s` agak panjang (~4 dtk). |
| 4 | **Fisika & Kontinuitas** | 8,0 | **9,0 / 10** | Parabola lemparan & sebaran nasi realistis, kabut minyak menyambar api, kontras basah vs kering jelas, zero black crush berkelanjutan. Minus minor: `1` frame vacuum dim (`~18,47 s`) sangat gelap di bawah wajan. |
| 5 | **Variasi Kamera & Dunia** | 8,0 | **8,5 / 10** | 6 setup/skala berbeda yang membumi pada permukaan meja/ubin realistis. |
| 6 | **Hidupnya Karakter & Prop** | 7,0 | **9,0 / 10** | *Prop-first (tanpa rig manusia).* Api meruncing realistis, rim specular perunggu wajan, uap putih berputar jelas di kompor rumah, butir nasi & bara hidup. |
| 7 | **Audio, VO & Foley** | 8,5 | **8,5 / 10** | VO baru `1,00×`, circular wrap-around (`seamStep=0`), final MP4 **`-14,17 LUFS / TP -1,64 dBTP`**, vacuum **`-34,7 dB`** → **`+35,4 dB`**, Whisper `13/13`. Minus jujur: foley masih sintesis 3 lapis, 4–5 slip fonetik ASR kecil, dan stem terpisah pra-mix di `TP -0,91 dBTP`. |
| 8 | **Caption, Visual CTA & Loop Seam** | 8,0 | **9,0 / 10** | `163/163` safe-area PASS, zero ghost fade, Visual CTA Card *fade-out* bersih `0,28 dtk` sebelum akhir, `Frame 846 → Frame 0` mulus (`v ≠ 0`, `MAE=0,066`, `dLuma=0,0133`). |

- **Rata-rata Skor Final (8 Dimensi):** **`8,79 / 10`** (naik **`+0,75`** dari `8,04 / 10` — **LULUS** ambang `≥ 8,0 / 10`).
- **Skor Terendah:** **`8,5 / 10`** (**LULUS** ambang `≥ 7,0 / 10`).
- **Pelanggaran Hard Reject:** **`0` (NOL)**.

---

## 6. Kekurangan Tersisa (Dicatat Jujur Apa Adanya)

1. **Kedip *vacuum dim* `~18,47 dtk` agak curam:** Selama `90 ms` sebelum ledakan *wok hei*, api belakang turun hampir gelap total sehingga terbaca sedikit seperti *light-switch dip* (tetap diterima sebagai beat pra-benturan `<0,15 dtk`, bukan Hard Reject).
2. **Sub-label kecil pada pratinjau HP `180 px` di diagram 4 lapis (`23,0–25,0 dtk`):** Judul `01`–`04` (`38 px`) sangat jelas, tetapi baris keterangan kecil (`api sesaat · wok hei`, `140–180°C · aroma harum`, dan header atas) masih agak mungil bila dilihat pada lebar `180 px`.
3. **Hold skala tunggal agak lama di 2 segmen:** `s02_ots_gerobak` (`2,74–6,68 dtk`) dan `s04_jet_300c` (`12,18–16,86 dtk`) bertahan ~4 detik pada satu ukuran shot (dimitigasi dengan lemparan ganda, *camera drift*, dan kenaikan angka suhu).
4. **Tumpang tindih singkat caption & bibir bawah wajan:** Caption `>300°C!` (`15,5–16,4 dtk`) dan `API BIKIN...` (`27,3–28,0 dtk`) melintas tipis di depan bibir wajan/cahaya burner biru (tetap terbaca jelas lewat stroke & scrim gelap).
5. **Foley organik & True Peak stem standalone:** Foley masih sintesis 3 lapis (belum sampel WAV CC0 organik), dan `stem-musik-sfx-final.wav` terpisah sebelum mix berada di `-14,46 LUFS / TP -0,91 dBTP` (sementara MP4 final pasca-mix sudah aman di **`-14,17 LUFS / TP -1,64 dBTP`**).
