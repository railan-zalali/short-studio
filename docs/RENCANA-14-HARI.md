# BLUEPRINT SUTRADARA (v3 — 100% INFINITE LOOP): STATUS PRODUKSI, KALENDER 14 HARI & STRATEGI CHANNEL

- **Proyek:** `short-studio` (`1080×1920`, 9:16 Vertical WebGL/Three.js Shorts & Reels Engine)
- **Versi Dokumen:** `v3.0` (peningkatan penuh *True Infinite Loop* atas v2, tercatat di `docs/AUDIT-SUTRADARA.md`)
- **Kontrak Mutu Wajib:** Tunduk penuh pada `AGENTS.md` (Zero Hard-Reject, Scorecard 8 Dimensi `≥ 8,0/10`, safe-area `L≥6% R≤84% T≥14% B≤78%`, mastering `-14 LUFS`, `TP ≤ -1,5 dBTP`, **100% Infinite Loop + Visual CTA Card + Loop Seam QA Gate**). *Aturan detail tidak disalin ulang di sini agar tidak terjadi drift.*
- **Single Source of Truth Naskah VO:** Seluruh kalimat ucapan lisan (Hook, Setup, Pre-Impact, Twist, Loop) hidup **HANYA** di `docs/SCRIPT-VO-14-HARI.md` (`v3.0`, tervalidasi oleh `scripts/lint-vo.mjs`). Dokumen ini hanya merujuk nomor `#Script`, jangkar visual `@kata`, kontrak *Kinetic Loop*, fakta primer, dan paket upload.

---

## BAGIAN 1 — STATUS PRODUKSI NYATA & ARSITEKTUR STUDIO

### 1.1 Tabel Status Produksi Hari 1–14 (Data Lapangan per 30 Des 2026)

Kalibrasi nyata Gemini TTS (`Puck`) pada 7 episode perdana adalah **`~2,35 kata/detik`** (durasi Shorts/Reels bebas di rentang **`~29–34 detik`** untuk naskah `68–80 kata`). Seluruh episode Hari 1–7 akan memasuki fase **Remaster v2** (rekam VO baru dengan Split Hook `≤ 5 kata` + koreksi fakta + jangkar cue ulang), sedangkan Hari 8–14 adalah produksi baru dengan alur **VO-First**.

| Hari | Script | Folder / ID Episode | Pilar | Durasi WAV / MP4 (v1) | Skor QA v1 | Status v2 | Utang / Catatan Utama |
|---:|---:|---|---|---|---:|---|---|
| **1** | `#05` | `hari-01-layar-hp` | Sains Material | `30,49 s` / `27,80 s` | `8,56` | **Remaster v2** | Rekam VO v2 (Split Hook + CTA cek layar), jangkar ulang cue ke `@lantai`. |
| **2** | `#10` | `hari-02-planet-bumi-bulan` | Sains Astronomi | `34,17 s` / `34,20 s` | `8,90` | **Remaster v2** | Rekam VO v2 (loop gramatikal + ≤2 angka lisan), angka NASA `380.010 km` sudah akurat. |
| **3** | `#02` | `hari-03-nasi-goreng-tektek` | Sains Kuliner | `35,78 s` / `35,30 s` | `8,04` | **Remaster v2** | Bersihkan `.tmp-*`, lepaskan `node_modules` lokal, naikkan kualitas visual (`7,83 → ≥8,3`). |
| **4** | `#01` | `hari-04-aspal-gerimis` | Sains Fisika | `32,51 s` / `32,20 s` | `9,21` | **Remaster v2** | Rekam VO v2 (Split Hook 4 kata + CTA lokasi), hapus klaim "mirip es". |
| **5** | `#04` | `hari-05-charge-hp` | Teknologi | `33,01 s` / `32,20 s` | `8,31` | **Remaster v2** | Rekam VO v2 (Split Hook 5 kata, pangkas hook v1 19 kata). |
| **6** | `#08` | `hari-06-bali-lombok` | Geografi RI | `32,89 s` / `31,70 s` | `8,00` | **Remaster v2** | Perbaiki tata bahasa loop (`makanya → Bali dan Lombok...`), naikkan margin skor dari `8,00`. |
| **7** | `#03` | `hari-07-nyamuk` | Sains Biofisika | `31,77 s` / `31,60 s` | `8,76` | **Remaster v2** | Rekam VO v2 ("puluhan ribu kali" vs `100.000×` kaku), angka `18 µN vs 1–3 N` di `/graph`. |
| **8** | `#11` | `hari-08-jakarta-tenggelam` | Geografi RI | — | — | **BARU (VO-First)** | Menggantikan Semut Microwave. Riset ITB/BRIN terkunci. |
| **9** | `#06` | `hari-09-kalimantan-nol-api` | Geografi RI | — | — | **BARU (VO-First)** | Koreksi geologi: "Kalimantan di Indonesia" + mantel meleleh akibat pelepasan air. |
| **10** | `#07` | `hari-10-mobil-crumple-zone` | Teknologi | — | — | **BARU (VO-First)** | CTA diubah ke *relatable bumper repair confession*. |
| **11** | `#12` | `hari-11-kabel-dasar-laut` | Teknologi | — | — | **BARU (VO-First)** | Jangkar lokal **SKKL & Palapa Ring**; klaim GGC sudah dikoreksi. |
| **12** | `#13` | `hari-12-tabung-lpg-3kg` | Sains Dapur | — | — | **BARU (VO-First)** | Menggantikan Beton Romawi. Data SNI 1452 (`8 vs 108 bar`) + LEL-UEL terkunci. |
| **13** | `#14` | `hari-13-krl-regeneratif` | Teknologi | — | — | **BARU (VO-First)** | Menggantikan Tibet. Data `1.500 V DC` & hemat `15%–30%` terkunci. |
| **14** | `#09` | `hari-14-tambora-sepeda` | Sejarah Sains | — | — | **BARU (VO-First)** | Koreksi historiografi (riset Drais 1813 vs krisis 1816) + loop gramatikal. |

### 1.2 Arsitektur Produksi: *"Style-Port, Single-Engine"* + Alur *VO-First*

1. **Satu Mesin Render & Audio (`short-studio`):** Seluruh episode memakai `node_modules` tunggal di root (`three@0.175.0`, `playwright-core` lewat `/vendor/three/`), viewport terkunci `1080×1920` (`Emulation.setDeviceMetricsOverride`), dan skema tunggal `config/words_ref.json` (`short-studio.words_ref.v2`). **Dilarang** membuat Windows junction atau mengimpor `three@0.169` dari plugin eksternal.
2. **Seleksi Pustaka Gaya (`claude-animation-skills` sebagai Read-Only Recipe):**
   - **Dipakai Rutin:** `/vox` (peta timbul `world.json`, `onTwos`), `/breakdown` (*exploded view* 3D + leader lines terkunci di `R ≤ 84%`), `/kurzgesagt` (astronomi/skala), `/graph` (sisipan kurva angka `2–3 dtk`).
   - **Selektif:** `/zach-d-films` (hanya *post-processing*, *rippleOverlay*, percikan — **hindari close-up rig kapsul `human.js`**), `/anthropic` (*locked-horizon match-cut* untuk Hari 14), `/map-route` (skala jarak pendek Hari 6).
   - **Ditolak:** `/ps2`, `/sims`, `/roblox`, `/low-poly`, `/minecraft`, `/dan-koe`, `/minimalistic-graphics`, `/stick-figure`.
3. **Alur Wajib *VO-First* + *Full Loop-Engine Standard*:**
   - `node scripts/lint-vo.mjs docs/SCRIPT-VO-14-HARI.md` (wajib 14/14 lulus kontrak Infinite Loop) → rekam/sintesis WAV `Puck` memakai **Ghost-Head Prosody Splice** (`scripts/tts-vo-lib.mjs`: baca `Part B + Beat 1` lalu potong presisi sebelum onset Beat 1, `lead 0,02 s + tail 0,035 s ≤ 0,06 s`) → `faster-whisper` + koreksi RMS `-42 dB` → hasilkan `config/words_ref.json` → **scene membaca timestamp `@kata` + mengunci `Frame N-1 → Frame 0` (`v ≠ 0`) + Visual CTA Card fade-out `≥ 0,18 s` sebelum seam** → `generate-audio.mjs` memakai `scripts/loop-audio-utils.mjs` (*circular wrap-around* reverb/drone) → `test-safe-area.mjs` → `render.mjs` (durasi audio–video terkunci `TOTAL_FRAMES / FPS`) → mix sidechain ducking (`-14 LUFS`, `TP ≤ -1,5 dBTP`) → **`node scripts/loop-seam-qa.mjs <video.mp4>`** untuk mengaudit & menghasilkan `qa/loop_seam_test.mp4`.
   - **Dilarang** menempelkan VO baru ke MP4 lama memakai `ffmpeg -c:v copy` karena caption yang sudah *baked* pasti meleset dari `±0,06 detik` dan merusak seam loop.
4. **Utang Kebersihan Repo:** Arsipkan template lama yang tidak relevan (`APEX DROP`, `Seven Mornings`, `pilot-zach-wajan` V1) dan tambahkan `.gitignore` untuk `**/node_modules/`, `frames/`, `**/.tmp-*/`, dan `*.tmp*`. Siapkan `assets/foley/` berisi 8–12 sampel WAV `CC0` organik (`<1,5 dtk`) untuk dicampur dengan sintesis Node.js.

---

## BAGIAN 2 — KALENDER KONTEN 14 EPISODE (v2)

**Komposisi Pilar v2:** Sains Keseharian/Fisika/Kimia/Bio/Astronomi **6 ep (`42,9%`)** · Teknologi & Rekayasa **4 ep (`28,6%`)** · Geografi & Geofisika Nusantara **3 ep (`21,4%`)** · Sejarah Sains **1 ep (`7,1%`)**.

> **Anti Skor Palsu-Presisi:** Dokumen v2 mengganti angka "skor viral 9,35/10" dengan **Hipotesis Teruji** agar setiap episode menghasilkan data belajar nyata pada evaluasi Hari ke-21.

### Peta Jadwal Tayang 14 Hari

| Hari | Script | Judul Kerja | Gaya Engine Utama | Pola Kinetic Loop + Visual CTA | Hipotesis Utama yang Diuji |
|---:|---:|---|---|---|---|
| **1** | `#05` | Layar HP Tahan Palu vs Jatuh Lutut | 3D Glass + `/breakdown` + `/graph` | `Diegetic Cycle` + CTA Card Cek Layar | Loop jatuh-pecah + CTA card fisik dorong `APV ≥ 100%` & `Comments ≥ 4/1k`. |
| **2** | `#10` | Semua Planet Muat Bumi–Bulan | `/kurzgesagt` + `/graph` | `Spatial Return` + CTA Card Planet | Loop gramatikal + skala NASA dorong `APV ≥ 105%` & `Saves` tinggi. |
| **3** | `#02` | Nasi Goreng Abang Tek-Tek | 3D Wok Flame + `/breakdown` | `Motion Match-Cut` + CTA Card Debat | Lemparan wajan menyambung Frame 0 + kartu debat dorong `APV ≥ 100%` & `Comments ≥ 6/1k`. |
| **4** | `#01` | Aspal 10 Menit Pertama Gerimis | 3D Macro Tire + Cutaway + `/graph` | `Motion Match-Cut` + CTA Card Lokasi | Whip-pan ke ECU ban + kartu daerah dorong `Viewed ≥ 75%` & `Shares ≥ 6/1k`. |
| **5** | `#04` | Charge HP 0–80% vs 20% Terakhir | 3D Battery Dendrite + `/graph` | `Diegetic Cycle` + CTA Card 80% vs 100% | Zoom-out ke HUD 0→80% + Split Hook 5 kata naikkan `Viewed` & `APV ≥ 98%`. |
| **6** | `#08` | Bali & Lombok Beda Dunia | `/vox` Map + 3D Trench Slice | `Spatial Return` + CTA Card Selat | Visual surut laut `-120 m` + loop bersih dorong `APV ≥ 102%`. |
| **7** | `#03` | Nyamuk 6 Pisau Bedah Mikro | 3D Macro Bio-Mech + `/breakdown` | `Diegetic Cycle` + CTA Card Gatal/Ngiing | Zoom-dive dari bentol ke 6 bilah + Hook 4 kata dorong `Viewed ≥ 76%` & `APV ≥ 100%`. |
| **8** | `#11` | **Jakarta Tenggelam Bukan Karena Laut** | 3D Coastal Cutaway + `/graph` | `Spatial Return` + CTA Card Sumur Bor | Kamera naik menembus tanah ke tanggul Frame 0 dorong `Shares ≥ 6/1k` & `APV ≥ 100%`. |
| **9** | `#06` | Kalimantan Nol Gunung Api Aktif | `/vox` Map RI + 3D Subduction | `Spatial Return` + CTA Card Pulau | Kamera kembali ke overhead 127 pin merah dorong debat lintas pulau (`Comments ≥ 5/1k`). |
| **10** | `#07` | Mobil Modern Ringsek vs Mobil Tua | 3D Crash X-Ray + `/graph` | `Diegetic Cycle` + CTA Card Bumper | Whip-swipe kabin ke lintasan uji tabrak dorong `APV ≥ 100%` & `Comments ≥ 5/1k`. |
| **11** | `#12` | 99% Internet Kabel Laut + Palapa Ring | `/kurzgesagt` + `/breakdown` + `/vox` | `Spatial Return` + CTA Card Gangguan | Pull-back Palapa Ring ke orbit Frame 0 selamatkan topik global (`APV ≥ 100%`). |
| **12** | `#13` | **Tabung LPG 3 Kg Jarang Meledak** | 3D Kitchen Gas Flow + `/graph` | `Diegetic Cycle` + CTA Card Bau Gas | Asap ledakan tersibak kembali ke tabung utuh Frame 0 dorong `Shares ≥ 8/1k`. |
| **13** | `#14` | **Rem KRL Jadi Pembangkit Listrik** | 3D Bogie X-Ray + Catenary + `/graph` | `Motion Match-Cut` + CTA Card Komuter | Whip-follow KRL kedua masuk peron identik Frame 0 dorong `Comments ≥ 5/1k` & `APV ≥ 102%`. |
| **14** | `#09` | Tambora 1815 & Debat Lahirnya Sepeda | `/anthropic` + `/vox` + 3D Draisine | `Motion Match-Cut` + CTA Card Sejarah | Roda kayu mengunci garis horizon Frame 0 dorong `APV ≥ 105%` & `Shares ≥ 6/1k`. |

---

### HARI 1 — `SCRIPT #05` *(Remaster v2)*: Layar HP Tahan Palu, tapi Pecah Jatuh Setinggi Lutut
- **Naskah VO:** `→ docs/SCRIPT-VO-14-HARI.md` (`SCRIPT #05`) · **Gaya:** 3D Glass Physics + `/breakdown` 6 Layer + `/graph`
- **Fakta Primer:** Kaca *chemically strengthened aluminosilicate* menukar ion `Na⁺` dengan `K⁺` (~`400°C`) menciptakan kulit tegangan tekan luar (`~700–900 MPa`, tebal puluhan µm) dan inti tarik internal. Pasir kuarsa (Mohs `7` vs kaca `~5,5–6`) atau benturan sudut menembus kulit tekan hingga melepaskan energi retak `~1.400–1.500 m/s`.
- **Tabel Beat (Word-Anchored):**

| Proporsi | Jangkar `@kata` | Kamera & Aksi Visual | Fisika / Transisi |
|---:|---|---|---|
| `0–8%` | Frame 0 → `@lutut` | ECU sudut HP jatuh `10 cm` di atas keramik (`0,35×`), whip-cut palu memantul di tengah layar. | Hitstop mikro di benturan sudut; pantulan palu elastis. |
| `8–38%` | `@tengah` → `@padat` | Follow-cam jatuh setinggi lutut → `/breakdown` 6 lapisan layar & kulit tekan `K⁺`. | Label terkunci `R ≤ 84%`. |
| `38–60%` | `@sudut` → `@lantai` | Diegetic laser slice ke penampang kaca; butir pasir kuarsa Mohs `7` menancap di kulit tekan. | Tidak ada blok abstrak melayang. |
| `60–82%` | `@lantai` (`SFX_POCKET`) → `@detik` | **Vacuum `90 ms` → Hitstop jebol** → 32 serpihan kaca berotasi di CoM + `/graph` `1.500 M/DTK`. | Retak merambat radial dari titik benturan (geodesik). |
| `82–100%` | `@pelindung` → `@ini` | **Diegetic Cycle Loop:** HP tanpa casing terlepas turun mengikuti kurva jatuh menuju 1 frame sebelum `10 cm` di atas keramik Frame 0 (`v ≠ 0`) + Visual CTA Card *cek layar* (fade-out `≥ 0,18 s`). | Seam silence `≤ 0,06 s` (Infinite Loop). |

- **Brief Remaster v2 (dari `episodes/hari-01-layar-hp/`):** Pertahankan seluruh aset 3D & 32 serpihan CoM; rekam VO `SCRIPT #05` (Split Hook 5 kata), jangkarkan ulang Vacuum #2 ke `@lantai` dan `/graph` ke `@seribu`, perbarui caption akhir ke CTA cek layar.
- **Paket Upload:**
  - **Judul Shorts (≤60):** `Layar HP Tahan Palu, Kok Pecah Jatuh Setinggi Lutut?`
  - **Deskripsi + Sumber:** `Rahasia lapisan tegangan tekan ion kalium pada kaca aluminosilikat dan kenapa satu butir pasir kuarsa (Mohs 7) bisa memicu retakan 1.500 m/dtk. Sumber: Corning Gorilla Glass Technical Notes; Varshneya (Fundamentals of Inorganic Glasses). #sains #teknologi #hp`
  - **Pinned Comment:** `Jujur, layar HP kamu sekarang masih mulus, ada retak rambut, atau udah kayak jaring laba-laba?`
  - **Cover Frame:** Frame palu baja tepat menyentuh tengah layar vs retakan sudut dengan teks besar `TAHAN PALU?`.

---

### HARI 2 — `SCRIPT #10` *(Remaster v2)*: Semua Planet Tata Surya Muat di Antara Bumi dan Bulan
- **Naskah VO:** `→ docs/SCRIPT-VO-14-HARI.md` (`SCRIPT #10`) · **Gaya:** `/kurzgesagt` Planets-to-Scale + `/graph` Apogee
- **Fakta Primer:** NASA Planetary Fact Sheet (Mean Diameters): jarak apogee rata-rata pusat Bumi–Bulan **`405.500 km`** (celah permukaan `397.392 km`). Total 7 planet selain Bumi = **`380.010 km`** → tersisa `17.382 km`, cukup menyelipkan kembaran Bumi (`12.742 km`) dengan sisa bersih **`4.640 km`**. Jupiter `11×` lebar Bumi (`~1.321×` volume).
- **Tabel Beat (Word-Anchored):**

| Proporsi | Jangkar `@kata` | Kamera & Aksi Visual | Fisika / Transisi |
|---:|---|---|---|
| `0–8%` | Frame 0 → `@sini` | Bumi & Bulan bergerak menjauh membuka jurang kosmik; laser merah melesat + siluet hantu planet. | Gerak aktif sejak Frame 0. |
| `8–40%` | `@sebelas` → `@kilometer` | ECU perbandingan Jupiter `11×` Bumi → `/graph` elips orbit perigee vs apogee `405.500 KM`. | Proporsi radius eksak NASA. |
| `40–62%` | `@seluruh` → `@Bulan` | Full-column stacking Merkurius s.d. Neptunus merapat tangensial (`380.010 KM`). | `maxOverlapPx = 0,0000`. |
| `62–84%` | `@Bulan` (`SFX_POCKET`) → `@tersisa` | **Vacuum `85 ms` → Hitstop lock** → ECU `3,4×` kembaran Bumi ikut menyelip, menyisakan celah `4.640 KM`. | Badge `✓ MASIH MUAT!` terkunci di `y ≥ 326`. |
| `84–100%` | `@Ruang` → `@sadari` | **Spatial Return Loop:** Cosmic pull-back berkecepatan konstan (`v ≠ 0`) ke posisi 1 frame sebelum Frame 0 + Visual CTA Card *fakta planet* (fade-out `≥ 0,18 s`). | Seam silence `≤ 0,06 s` (Infinite Loop). |

- **Brief Remaster v2 (dari `episodes/hari-02-planet-bumi-bulan/`):** Aset visual NASA sudah sangat kuat (`8,90`); cukup rekam VO `SCRIPT #10` (Split Hook 5 kata + loop gramatikal mulus + hanya 2 angka lisan), lalu retime `words_ref.json` dan jangkarkan Vacuum ke `@Bulan`.
- **Paket Upload:**
  - **Judul Shorts (≤60):** `Semua Planet Tata Surya Muat di Antara Bumi & Bulan!`
  - **Deskripsi + Sumber:** `Di titik apogee (405.500 km), total mean diameter 7 planet lain cuma 380.010 km — bahkan Bumi kedua masih muat menyelip! Sumber: NASA Planetary Fact Sheet (Mean Diameters & Lunar Apogee). #astronomi #sains #tatasurya`
  - **Pinned Comment:** `Kalau kamu kira Bulan itu dekat, fakta planet mana yang paling bikin kaget barusan?`
  - **Cover Frame:** Barisan 7 planet + Bumi kedua menyelip di celah bercahaya dengan badge `SISA 4.640 KM`.

---

### HARI 3 — `SCRIPT #02` *(Remaster v2)*: Kenapa Nasi Goreng Abang Tek-Tek Selalu Lebih Sedap?
- **Naskah VO:** `→ docs/SCRIPT-VO-14-HARI.md` (`SCRIPT #02`) · **Gaya:** 3D Wok Flame (`/zach` sparks/bloom) + `/breakdown` 5 Layer Panas
- **Fakta Primer:** Ko & Hu (*J. R. Soc. Interface*, 2020) memodelkan kinematika lemparan wajan (periode `0,3 dtk`, kombinasi translasi + rotasi) pada kompor restoran bersuhu ekstrem untuk mencegah nasi gosong sembari menuntaskan **Reaksi Maillard (`140–165°C`)** dan **karamelisasi (`160–180°C`)**. Wajan baja karbon kompor *high-pressure* mencapai suhu operasional **`>300°C`** sehingga kabut mikro minyak tersambar lidah api menghasilkan aroma asap volatil **`wok hei`**, sedangkan kompor rumah (`1,5–2,5 kW`) membuat suhu jatuh dan mengukus nasi jadi basah.
- **Tabel Beat (Word-Anchored):**

| Proporsi | Jangkar `@kata` | Kamera & Aksi Visual | Fisika / Transisi |
|---:|---|---|---|
| `0–8%` | Frame 0 → `@jauh` | Follow-cam naik bersama ratusan butir nasi & daun bawang di puncak lemparan di atas lidah api. | Gerak parabola realistis tanpa lag. |
| `8–38%` | `@rumah` → `@berair` | OTS gerobak → rack-focus bumbu → kontras kompor rumah mengeluarkan uap putih lembek. | Material baja karbon diberi *rim specular* hangat (anti *crushed black*). |
| `38–60%` | `@gerobak` → `@cepat` | Low-angle burner jet `>300°C` → side-profile siklus lempar `0,3 dtk` → ECU kabut minyak menyentuh api. | Kabut aerosol mengikuti vektor lemparan wajan. |
| `60–84%` | `@cepat` (`SFX_POCKET`) → `@karamelisasi` | **Vacuum `90 ms` → Hitstop jilatan api `wok hei`** (`0,24×`) → `/breakdown` 5 lapisan reaksi panas. | 5 label `R ≤ 84%`, nol overlap. |
| `84–100%` | `@Bukan` → `@bikin` | **Motion Match-Cut Loop:** Wajan melemparkan butiran nasi & kilat api ke puncak parabola 1 frame sebelum follow-cam Frame 0 (`v ≠ 0`) + Visual CTA Card *api vs bumbu* (fade-out `≥ 0,18 s`). | Seam silence `≤ 0,06 s` (Infinite Loop). |

- **Brief Remaster v2 (dari `episodes/hari-03-nasi-goreng-tektek/`):** (1) Hapus `.tmp-*` dan migrasikan import `three` & `playwright-core` ke root `node_modules`; (2) perbaiki pencahayaan wajan & detail nasi agar skor visual naik dari `7,83 → ≥8,3`; (3) rekam VO `SCRIPT #02` dan jangkarkan Vacuum ke `@cepat`.
- **Paket Upload:**
  - **Judul Shorts (≤60):** `Kenapa Nasi Goreng Abang Tek-Tek Lebih Enak dari Rumah?`
  - **Deskripsi + Sumber:** `Rahasia fisika lemparan wajan 0,3 detik, kompor high-pressure >300°C, reaksi Maillard, dan aroma asap wok hei. Sumber: Ko & Hu (2020), Journal of the Royal Society Interface ("The physics of tossing fried rice"). #nasigoreng #sains #kuliner`
  - **Pinned Comment:** `Tim kompor jos api besar atau tim bumbu baceman bawang + micin? Tulis kubumu!`
  - **Cover Frame:** Butiran nasi melayang diterangi bola api oranye dengan label `WOK HEI >300°C`.

---

### HARI 4 — `SCRIPT #01` *(Remaster v2)*: Kenapa Jalan Aspal Paling Licin di 10 Menit Pertama Gerimis?
- **Naskah VO:** `→ docs/SCRIPT-VO-14-HARI.md` (`SCRIPT #01`) · **Gaya:** 3D Macro Tire + Diegetic Asphalt Slice + `/graph`
- **Fakta Primer:** Selama cuaca kering, pori agregat aspal menimbun oli mesin (`~0,85–0,90 g/cm³`), solar, debu, dan karet ban. Saat gerimis awal turun, air (`1,00 g/cm³`) mengisi dasar pori dan mengangkat oli ke puncak kerikil membentuk lapisan emulsi kental (*first rain oil film*). Studi gesekan perkerasan (FZ Jülich / rekayasa jalan) mencatat `μ` kering `0,70–0,90`, hujan deras terbilas `0,40–0,55`, sedangkan fase *first rain* anjlok ke **`0,15–0,30`** (jauh lebih licin dari hujan deras, tanpa klaim berlebihan "mirip es").
- **Tabel Beat (Word-Anchored):**

| Proporsi | Jangkar `@kata` | Kamera & Aksi Visual | Fisika / Transisi |
|---:|---|---|---|
| `0–8%` | Frame 0 → `@mematikan` | Low-angle ECU ban motor miring menggesek film pelangi aspal dalam `0,35×` slow-mo. | Percikan air tangensial mengikuti rotasi roda. |
| `8–38%` | `@deras` → `@ban` | Whip-pan ke hujan deras stabil → laser merah membelah blok aspal kering memperlihatkan pori penuh oli. | Irisan diegetik langsung dari jalan. |
| `38–60%` | `@rintik` → `@mengapung` | Macro X-Ray daya apung: air masuk dasar pori, lapisan oli terangkat mengapung di puncak batu. | Gaya apung fluida akurat (`ρ_oli < ρ_air`). |
| `60–84%` | `@mengapung` (`SFX_POCKET`) → `@sekejap` | **Vacuum `95 ms` → Hitstop ban tergelincir** → `/graph` koefisien `μ`: `0,80 → 0,20 → 0,50`. | Hapus label "seperti es"; pakai `JAUH LEBIH LICIN`. |
| `84–100%` | `@Makanya` → `@pemotor` | **Motion Match-Cut Loop:** Kamera menyapu rendah dari pantulan lampu rem menyambung vektor gerak ECU ban miring 1 frame sebelum Frame 0 (`v ≠ 0`) + Visual CTA Card *tulis daerah* (fade-out `≥ 0,18 s`). | Seam silence `≤ 0,06 s` (Infinite Loop). |

- **Brief Remaster v2 (dari `episodes/hari-04-aspal-gerimis/`):** Episode v1 terkuat (`9,21`); pertahankan seluruh model 3D, hapus referensi "es" di label jika ada, rekam VO `SCRIPT #01` (Split Hook 4 kata + CTA cerita daerah) dan jangkarkan ulang cue ke `@mengapung`.
- **Paket Upload:**
  - **Judul Shorts (≤60):** `Kenapa Jalan Aspal Paling Licin di 10 Menit Gerimis?`
  - **Deskripsi + Sumber:** `Bukan hujan deras, tapi emulsi oli-air di 10 menit pertama gerimis yang membuat koefisien gesek ban anjlok dari 0,8 ke ~0,2 sebelum terbilas. Sumber: Pavement Friction & First-Rain Oil Film Mechanics (FZ Jülich / Highway Friction Studies). #motor #sains #tipsberkendara`
  - **Pinned Comment:** `Pernah hampir kepleset pas baru gerimis tipis? Tulis kejadian + daerah jalannya di bawah!`
  - **Cover Frame:** ECU ban motor miring di atas kilau pelangi oli dengan angka `μ ANJLOK 0,8 → 0,2`.

---

### HARI 5 — `SCRIPT #04` *(Remaster v2)*: Kenapa Charge HP 0–80% Ngebut, tapi 20% Terakhir Lemot?
- **Naskah VO:** `→ docs/SCRIPT-VO-14-HARI.md` (`SCRIPT #04`) · **Gaya:** 3D Battery Cell Cutaway + Dendrite Macro + `/graph` CC-CV
- **Fakta Primer:** Protokol pengisian Lithium-ion **CC-CV (*Constant Current – Constant Voltage*)**: pada `0–80%`, kisi anoda grafit lowong sehingga arus maksimum aman dipompa. Mendekati batas tegangan atas (`~4,2–4,4 V` di `~80%`), BMS memangkas arus eksponensial agar ion `Li⁺` tidak menumpuk di permukaan menjadi logam tajam (**dendrit / *lithium plating***) yang bisa menusuk membran separator tipis **`9–20 µm`** dan memicu *thermal runaway*.
- **Tabel Beat (Word-Anchored):**

| Proporsi | Jangkar `@kata` | Kamera & Aksi Visual | Fisika / Transisi |
|---:|---|---|---|
| `0–8%` | Frame 0 → `@Lemot` | Front HUD counter melesat ke `80%` lalu mengerem mendadak di garis merah, `81%` berkedip lambat. | Speed-ramp aliran partikel tajam sejak Frame 0. |
| `8–38%` | `@delapan` → `@kamu` | Laser slice bodi HP → zoom-through ke gulungan sel baterai anoda grafit, separator, katoda. | Transisi diegetik menembus objek asli. |
| `38–60%` | `@lowong` → `@dipaksa` | Follow-cam ion `Li⁺` mengunci cepat di celah heksagonal grafit hingga penuh sesak di `80%`. | Ion melambat saat interkalasi. |
| `60–84%` | `@dipaksa` (`SFX_POCKET`) → `@baterai` | **Vacuum `90 ms` → Hitstop jarum dendrit perak `1 µm` di depan separator `12 µm`** → `/graph` CC-CV `4,2–4,4 V`. | Pertumbuhan kristal fraktal tegak lurus ke separator. |
| `84–100%` | `@Jadi` → `@bateraimu` | **Diegetic Cycle Loop:** Kamera melesat keluar dari celah sel baterai kembali ke HUD indikator `0→80%` 1 frame sebelum Frame 0 (`v ≠ 0`) + Visual CTA Card *80% vs 100%* (fade-out `≥ 0,18 s`). | Seam silence `≤ 0,06 s` (Infinite Loop). |

- **Brief Remaster v2 (dari `episodes/hari-05-charge-hp/`):** Pangkas pembukaan panjang v1 (19 kata → Split Hook 5 kata), rekam VO `SCRIPT #04`, jangkarkan ulang dendrit Hitstop ke `@dipaksa` dan pastikan label CC-CV tidak memotong batas kanan `R ≤ 84%`.
- **Paket Upload:**
  - **Judul Shorts (≤60):** `Kenapa Charge HP 0–80% Ngebut, tapi 20% Terakhir Lemot?`
  - **Deskripsi + Sumber:** `Protokol CC-CV baterai Lithium-ion memang sengaja mengerem arus di atas 80% demi mencegah jarum logam (dendrit) menusuk membran separator ~12 mikron. Sumber: Battery University (BU-409 Charging Lithium-ion); Liu et al. (Nature Energy). #teknologi #baterai #smartphone`
  - **Pinned Comment:** `Baterai health HP kamu sekarang berapa persen, dan kamu tipe cabut di 80% atau gas 100%?`
  - **Cover Frame:** Jarum perak dendrit nyaris menyentuh membran tipis `12 µm` dengan badge `BATAS AMAN 80%`.

---

### HARI 6 — `SCRIPT #08` *(Remaster v2)*: Bali & Lombok Cuma 35 Km, tapi Hewannya Beda Dunia
- **Naskah VO:** `→ docs/SCRIPT-VO-14-HARI.md` (`SCRIPT #08`) · **Gaya:** `/vox` Pop-Up Map + `/map-route` Scale + 3D Bathymetry Trench
- **Fakta Primer:** Selat Lombok (`~35 km`) dilalui **Garis Wallace**. Pada Puncak Zaman Es Terakhir (*Last Glacial Maximum*, `~20.000–26.000 tahun lalu`), muka laut global turun **`~120 meter`**, mengeringkan Laut Jawa & Selat Bali menjadi daratan **Paparan Sunda (*Sundaland*)** yang menyatukan Sumatera–Jawa–Kalimantan–Bali ke benua Asia. Namun Selat Lombok berupa palung curam sedalam **`250–>300 meter`** berarus lintas samudra (*Indonesian Throughflow*) yang tidak pernah kering.
- **Tabel Beat (Word-Anchored):**

| Proporsi | Jangkar `@kata` | Kamera & Aksi Visual | Fisika / Transisi |
|---:|---|---|---|
| `0–8%` | Frame 0 → `@dunia` | Overhead `/vox` peta Bali–Lombok: benang merah Garis Wallace menegang + guntingan fauna Asia vs Australasia pop-up. | Stop-motion `onTwos(t)` 12 fps di atas kamera 30 fps. |
| `8–40%` | `@tiga` → `@meter` | Skala selat `35 KM` → kamera naik menyurutkan air laut Nusantara `0 M → -120 M` memunculkan Paparan Sunda. | Hanya batimetri `<120 m` yang mengering. |
| `40–60%` | `@Sumatera` → `@timurnya` | Jalur migrasi satwa darat menyambung ke Bali lalu terhenti mendadak di bibir timur Bali. | Kontur peta konsisten utara-selatan. |
| `60–84%` | `@timurnya` (`SFX_POCKET`) → `@dulu` | **Vacuum `90 ms` → Hitstop irisan jurang `300 M` Selat Lombok** + panah arus deras + `/graph` profil kedalaman. | Air tetap mengisi `180 m` di bawah garis `-120 m`. |
| `84–100%` | `@Tembok` → `@makanya` | **Spatial Return Loop:** Air laut naik kembali & kamera meluncur berkecepatan konstan (`v ≠ 0`) menuju 1 frame sebelum overhead `/vox` Frame 0 + Visual CTA Card *Selat Bali/Lombok* (fade-out `≥ 0,18 s`). | Seam silence `≤ 0,06 s` (Infinite Loop). |

- **Brief Remaster v2 (dari `episodes/hari-06-bali-lombok/`):** Skor v1 tepat di ambang (`8,00`); naikkan kualitas kontras kertas & bayangan kontak `/vox`, rekam VO `SCRIPT #08` (loop gramatikal bersih), dan jangkarkan irisan jurang ke `@timurnya`.
- **Paket Upload:**
  - **Judul Shorts (≤60):** `Cuma 35 Km, Kenapa Hewan Bali & Lombok Beda Dunia?`
  - **Deskripsi + Sumber:** `Saat Zaman Es muka laut turun 120 meter menyatukan Bali ke Asia, tapi Selat Lombok adalah jurang laut >300 meter berarus ganas yang tak pernah kering (Garis Wallace). Sumber: Voris (2000), Journal of Biogeography; NOAA ETOPO Bathymetry. #geografi #indonesia #gariswallace`
  - **Pinned Comment:** `Pernah nyebrang Selat Bali atau Selat Lombok naik kapal? Berasa nggak bedanya arus di sana?`
  - **Cover Frame:** Irisan 3D peta Bali–Lombok memperlihatkan jurang laut biru pekat dengan label `300 M TAK PERNAH KERING`.

---

### HARI 7 — `SCRIPT #03` *(Remaster v2)*: Tusukan Nyamuk Nggak Terasa Karena 6 Pisau Bedah Mikro
- **Naskah VO:** `→ docs/SCRIPT-VO-14-HARI.md` (`SCRIPT #03`) · **Gaya:** 3D Macro Bio-Mechanics (Zero Gore) + `/breakdown` 6 *Stylet* + `/graph`
- **Fakta Primer:** Kong & Wu (2009; *Phys. Rev. E* 2010): belalai nyamuk membungkus **`6` bilah (*fascicle*)** di dalam sarung *labium* — `2` pisau bergerigi (*maxillae* berosilasi `~15 Hz`), `2` pembuka jaringan (*mandibles*), `1` pipa air liur (*hypopharynx*), dan `1` pipa sedot (*labrum*). Gaya tusuk rata-rata nyamuk hanya **`16,5–18 µN`** (rentang `6–38 µN`), dibandingkan jarum medis standar **`~1–3 N`** → **puluhan ribu kali lebih ringan** sehingga saraf nyeri kulit jarang terpicu.
- **Tabel Beat (Word-Anchored):**

| Proporsi | Jangkar `@kata` | Kamera & Aksi Visual | Fisika / Transisi |
|---:|---|---|---|
| `0–8%` | Frame 0 → `@jarum` | Macro `400×` sarung *labium* terbuka memperlihatkan 6 bilah berkilau di sebelah pipa jarum medis raksasa. | Zero gore; gel kulit geometris bening. |
| `8–40%` | `@meringis` → `@mikro` | `/breakdown` vertikal 6 bilah (`01–06`) dengan *leader lines* rapi di `R ≤ 84%`. | Label muncul bertahap `≤ 1,2 s/beat`. |
| `40–60%` | `@mendarat` → `@halus` | Cross-section gel kulit: *labium* menekuk menahan *buckling*, 2 bilah *maxillae* menggergaji berlawanan fase `15 Hz`. | Gerak *antiphase* menjaga gaya bersih stabil. |
| `60–84%` | `@halus` (`SFX_POCKET`) → `@mendeteksi` | **Vacuum `85 ms` → Hitstop bilah melewati simpul saraf biru tanpa menyalakannya** + `/graph` `18 µN vs 1–3 N`. | Pakai label `PULUHAN RIBU× LEBIH RINGAN`. |
| `84–100%` | `@Jadi` → `@kalau` | **Diegetic Cycle Loop:** Cincin gatal berdenyut lalu kamera *zoom-dive* cepat 400× ke sarung *labium* membuka 1 frame sebelum Frame 0 (`v ≠ 0`) + Visual CTA Card *gatal vs ngiing* (fade-out `≥ 0,18 s`). | Seam silence `≤ 0,06 s` (Infinite Loop). |

- **Brief Remaster v2 (dari `episodes/hari-07-nyamuk/`):** Visual v1 sudah solid (`8,76`); rekam VO `SCRIPT #03` (Split Hook 4 kata + "puluhan ribu kali" yang kebal koreksi), update teks grafik dari `100.000×` ke `18 µN vs 1–3 N (PULUHAN RIBU×)`, jangkarkan Vacuum ke `@halus`.
- **Paket Upload:**
  - **Judul Shorts (≤60):** `Nyamuk Nggak Punya 1 Jarum, tapi 6 Pisau Bedah Mikro!`
  - **Deskripsi + Sumber:** `Dengan 2 pisau bergerigi 15 Hz dan gaya tusuk cuma ~18 mikronewton (puluhan ribu kali lebih ringan dari jarum suntik medis 1–3 N), saraf nyeri kulit gagal mendeteksi gigitan nyamuk. Sumber: Kong & Wu (2010), Physical Review E. #biologi #sains #nyamuk`
  - **Pinned Comment:** `Jujur, lebih bikin emosi gatalnya pas bangun tidur, atau suara ngiiing pas lampu baru dimatiin?`
  - **Cover Frame:** 6 bilah mikro berkilau di samping ujung jarum baja raksasa dengan teks `6 PISAU BEDAH!`.

---

### HARI 8 — `SCRIPT #11` *(BARU — Menggantikan Semut Microwave)*: Jakarta Tenggelam Bukan Karena Laut Naik
- **Naskah VO:** `→ docs/SCRIPT-VO-14-HARI.md` (`SCRIPT #11`) · **Gaya:** `short-studio` 3D Coastal Cross-Section + Aquifer Compaction + `/graph`
- **Fakta Primer:** Riset Geodesi ITB (Dr. Heri Andreas) & BRIN (PS-InSAR): kenaikan muka laut global/regional hanya **`~3–5 mm/tahun`** (`0,3–0,5 cm/tahun`), sedangkan penurunan muka tanah (*land subsidence*) Jakarta rata-rata **`3,5–10 cm/tahun`** dan mencapai **`15–25+ cm/tahun`** di titik kritis Jakarta Utara (Pluit/Muara Baru) — **puluhan kali lebih cepat** daripada naiknya laut. Pemicu utamanya penyedotan air tanah berlebihan dari akuifer sedimen aluvial hingga rongga lempung/pasir memadat permanen.
- **Tabel Beat (Word-Anchored):**

| Proporsi | Jangkar `@kata` | Kamera & Aksi Visual | Fisika / Transisi |
|---:|---|---|---|
| `0–8%` | Frame 0 → `@laut` | Low-angle tanggul beton pesisir Jakarta Utara: permukaan air laut bergerak tenang **lebih tinggi dari atap rumah** di balik dinding! | Air laut beriak halus dengan garis elevasi neon cyan. |
| `8–38%` | `@utara` → `@pelan` | Split perbandingan elevasi: garis biru laut hanya naik tipis `+4 MM/THN` di samping penggaris raksasa. | Skala vertikal presisi (proporsi 1:50 jelas). |
| `38–60%` | `@geodesi` → `@disedot` | Laser slice membelah tanah kota ke bawah: pipa sumur bor menyedot biru air tanah keluar dari pori lapisan lempung aluvial. | Aliran partikel air tersedot ke atas lewat pipa bor. |
| `60–84%` | `@disedot` (`SFX_POCKET`) → `@laut` | **Vacuum `90 ms` → Hitstop lapisan lempung mengempis turun drastis** menarik gedung & jalan ikut amblas + `/graph` `+4 mm` vs `-20 cm/thn`. | Deformasi tanah vertikal ke bawah bertahap; bangunan turun sejajar fondasi. |
| `84–100%` | `@Fakta` → `@bahwa` | **Spatial Return Loop:** Kamera melesat naik menembus lapisan tanah kembali ke sudut rendah tanggul laut Jakarta Utara 1 frame sebelum Frame 0 (`v ≠ 0`) + Visual CTA Card *sumur bor* (fade-out `≥ 0,18 s`). | Seam silence `≤ 0,06 s` (Infinite Loop). |

- **Paket Upload:**
  - **Judul Shorts (≤60):** `Jakarta Tenggelam Bukan Karena Laut Naik, tapi Tanahnya!`
  - **Deskripsi + Sumber:** `Air laut global cuma naik ~3–5 mm/tahun, tapi tanah Jakarta Utara amblas 15–25 cm/tahun akibat penyedotan air tanah berlebih yang memadatkan lapisan aluvial. Sumber: Kelompok Keahlian Geodesi ITB (Heri Andreas et al.); BRIN PS-InSAR Jakarta Subsidence Assessments. #jakarta #geografi #sains`
  - **Pinned Comment:** `Di daerah tempat tinggalmu sekarang, masih banyak yang pakai sumur bor atau sudah full air perpipaan?`
  - **Cover Frame:** Irisan tanggul pesisir dengan air laut di atas atap rumah dan teks merah `TANAH TURUN -20 CM/THN`.

---

### HARI 9 — `SCRIPT #06` *(BARU — Koreksi Geologi)*: Dikepung 127 Gunung Api, Kenapa Kalimantan di Indonesia Nol?
- **Naskah VO:** `→ docs/SCRIPT-VO-14-HARI.md` (`SCRIPT #06`) · **Gaya:** `/vox` Relief Map RI + 3D Subduction Cross-Section + `/graph`
- **Fakta Primer:** Data Badan Geologi / PVMBG: Indonesia memiliki **`127` gunung api aktif**, namun **Kalimantan di Indonesia memiliki `0`** *(catatan ilmiah: di Borneo bagian Sabah/Malaysia terdapat kerucut vulkanik muda Bombalai, sehingga klaim dibatasi presisi ke "Kalimantan di Indonesia")*. Di selatan Sumatera–Jawa, Lempeng Indo-Australia menunjam hingga `~100–150 km`, **melepas air (dehidrasi mineral)** yang menurunkan titik leleh **mantel di atasnya** sehingga terbentuk magma. Kalimantan duduk `>500 km` dari jalur subduksi di atas inti benua purba dingin & tebal (**Kraton Sundaland**), meski tetap memiliki sesar lokal aktif (Sesar Meratus & Tarakan, data BMKG).
- **Tabel Beat (Word-Anchored):**

| Proporsi | Jangkar `@kata` | Kamera & Aksi Visual | Fisika / Transisi |
|---:|---|---|---|
| `0–8%` | Frame 0 → `@api` | Overhead `/vox` peta RI: 127 pin api merah menyala beruntun mengepung Nusantara, lalu stempel `0` menghantam Kalimantan. | Stop-motion `onTwos(t)` 12 fps + bayangan meja hangat. |
| `8–38%` | `@selatan` → `@magma` | Laser slice utara-selatan memotong Jawa → Kalimantan: lempeng menunjam `120 km`, melepas gelembung biru `H₂O` yang memicu mantel di atasnya meleleh oranye naik jadi gunung api. | **Koreksi geologi:** pelelehan terjadi di baji mantel di atas lempeng, bukan di lempengnya. |
| `38–60%` | `@Kalimantan` → `@atas` | Whip-pan ke utara melintasi Laut Jawa dengan kaliper jarak `>500 KM` dari jalur tunjaman. | Skala jarak konsisten dengan peta Shot 1. |
| `60–84%` | `@atas` (`SFX_POCKET`) → `@ada` | **Vacuum `90 ms` → Hitstop blok granit tebal Kraton Sundaland mengunci kokoh** → X-Ray garis kuning tipis Sesar Meratus & Tarakan berkedip. | Jujur ilmiah: `0` erupsi, tapi sesar lokal tetap tampil. |
| `84–100%` | `@Posisi` → `@kenapa` | **Spatial Return Loop:** Kamera terangkat mulus dari blok Kraton kembali ke sudut overhead `/vox` Nusantara 1 frame sebelum Frame 0 (`v ≠ 0`) + Visual CTA Card *pilih pulau* (fade-out `≥ 0,18 s`). | Seam silence `≤ 0,06 s` (Infinite Loop). |

- **Paket Upload:**
  - **Judul Shorts (≤60):** `Dikepung 127 Gunung Api, Kenapa Kalimantan Punya Nol?`
  - **Deskripsi + Sumber:** `Bukan kebetulan — Kalimantan di Indonesia berdiri >500 km dari zona subduksi di atas perisai benua purba Kraton Sundaland, meski tetap memiliki sesar lokal aktif. Sumber: PVMBG Badan Geologi ESDM; BMKG Peta Sesar Aktif Indonesia. #kalimantan #geografi #indonesia`
  - **Pinned Comment:** `Kalau bisa pilih tempat tinggal jangka panjang: tanah vulkanik subur di Jawa/Sumatera atau Kalimantan yang bebas erupsi?`
  - **Cover Frame:** Peta `/vox` Indonesia dipenuhi pin api merah dengan Kalimantan gelap bertanda besar `0 AKTIF`.

---

### HARI 10 — `SCRIPT #07` *(BARU)*: Kenapa Mobil Modern Tabrakan Langsung Ringsek?
- **Naskah VO:** `→ docs/SCRIPT-VO-14-HARI.md` (`SCRIPT #07`) · **Gaya:** 3D Crash Mechanics + Boron X-Ray + `/graph` Impulse Curve
- **Fakta Primer:** Teorema Impuls–Momentum (`F × Δt = m × Δv`): bodi kaku berhenti dalam `~25 ms` sehingga puncak perlambatan menghantam dada penumpang. *Crumple Zone* (`~200–300 MPa`) sengaja melipat terprogram untuk mengulur waktu tumbukan `4–5×` (`~100–125 ms`), sedangkan ruang kabin dikurung sangkar **baja boron UHSS (`1.300–1.800 MPa`)** agar tidak penyok.
- **Tabel Beat (Word-Anchored):**

| Proporsi | Jangkar `@kata` | Kamera & Aksi Visual | Fisika / Transisi |
|---:|---|---|---|
| `0–8%` | Frame 0 → `@ringkih` | Split-profile crash `60 km/jam`: moncong modern melipat akordeon, bodi klasik tetap utuh tapi memantul keras. | Rebound sasis kaku elastis berlawanan arah datang. |
| `8–38%` | `@kaleng` → `@penumpang` | Interior X-Ray mobil kaku: gelombang kejut merah (`rippleOverlay`) menjalar utuh dalam `25 ms` menghantam sensor dada *crash dummy* mekanis. | Pakai *crash-test dummy* mekanis (bukan rig manusia kapsul). |
| `38–60%` | `@moncong` → `@kali` | Cutaway 2 warna baja mobil modern: depan kuning lunak `250 MPa` vs sangkar kabin cyan `1.500 MPa`. | Kaliper kekuatan tarik di pilar A/B. |
| `60–84%` | `@kali` (`SFX_POCKET`) → `@kokoh` | **Vacuum `90 ms` → Hitstop akordeon melipat berhenti 1 mm sebelum sangkar boron biru** + `/graph` kurva impuls (`∫F dt` setara!). | Luas di bawah kurva merah & cyan harus setara secara fisika. |
| `84–100%` | `@Jadi` → `@bahwa` | **Diegetic Cycle Loop:** Pintu kabin terbuka lalu whip-swipe cepat kembali ke lintasan split-crash `60 km/jam` 1 frame sebelum Frame 0 (`v ≠ 0`) + Visual CTA Card *biaya bumper* (fade-out `≥ 0,18 s`). | Seam silence `≤ 0,06 s` (Infinite Loop). |

- **Paket Upload:**
  - **Judul Shorts (≤60):** `Mobil Sekarang Ringsek Bukan Kaleng Kerupuk — Ini Fisikanya!`
  - **Deskripsi + Sumber:** `Crumple zone memperpanjang waktu tumbukan hingga 5× untuk memangkas puncak gaya kejut ke tubuh penumpang, sementara kabin dikurung sangkar baja boron >1.300 MPa. Sumber: IIHS Crashworthiness & Crumple Zone Physics; Euro NCAP Structural Standards. #otomotif #fisika #mobil`
  - **Pinned Comment:** `Paham sih buat keselamatan — tapi pas kesenggol pelan di kemacetan, tetap nyesek nggak liat tagihan bumper?`
  - **Cover Frame:** X-Ray mobil tabrakan: moncong oranye melipat di depan sangkar kabin biru menyala `BAJA BORON 1.500 MPa`.

---

### HARI 11 — `SCRIPT #12` *(BARU — Diperkuat Jangkar Palapa Ring RI)*: 99% Internet Dunia Lewat Kabel Dasar Laut
- **Naskah VO:** `→ docs/SCRIPT-VO-14-HARI.md` (`SCRIPT #12`) · **Gaya:** `/kurzgesagt` Orbit Dive + `/breakdown` 17 mm Cable + `/vox` Palapa Ring RI
- **Fakta Primer:** `>99%` trafik data antarbenua melalui kabel serat optik bawah laut (pulsa laser `~200.000 km/detik` di serat kaca `n ≈ 1,47`, vs satelit GEO di `35.786 km`). Di dasar laut dalam (`>4.000 m`), kabel *Lightweight* berdiameter hanya **`17–21 mm`** berisi tabung tembaga **`~10.000 V DC`** (untuk *repeater* optik) dan serat kaca **`125 µm`**. Di Indonesia, tulang punggung antarpulau juga dihubungkan lewat jaringan **SKKL & Palapa Ring** (sementara konten populer seperti YouTube dipercepat server lokal *Google Global Cache* di ISP).
- **Tabel Beat (Word-Anchored):**

| Proporsi | Jangkar `@kata` | Kamera & Aksi Visual | Fisika / Transisi |
|---:|---|---|---|
| `0–8%` | Frame 0 → `@satelit` | `/kurzgesagt` pancaran sinyal satelit `35.786 KM` dicoret merah → kamera *zoom-dive* vertikal menembus samudra menuju kilatan laser dasar laut. | Transisi zoom-through tanpa gelap. |
| `8–38%` | `@Sembilan` → `@cepat` | Perbandingan kecepatan titik cahaya satelit vs pulsa serat optik `200.000 KM/DTK`. | Rasio latensi proporsional. |
| `38–60%` | `@dasar` → `@milimeter` | Lantai abisal `-4.000 M` dengan *marine snow*; kaliper digital menjepit kabel cuma `17 MM` di samping siluet selang taman. | Dasar pasir bertekstur (anti *empty-void*). |
| `60–84%` | `@milimeter` (`SFX_POCKET`) → `@manusia` | **Vacuum `85 ms` → Hitstop `/breakdown` 6 lapis kabel** (`10.000 VOLT` tembaga + serat kaca `125 µm` berpendar laser). | Leader lines terkunci `R ≤ 84%`. |
| `84–100%` | `@Dari` → `@ini` | **Spatial Return Loop:** Garis cahaya **Palapa Ring** menyala lalu kamera pull-back orbital berkecepatan konstan (`v ≠ 0`) menuju 1 frame sebelum sinyal satelit Frame 0 + Visual CTA Card *kabel laut putus* (fade-out `≥ 0,18 s`). | Seam silence `≤ 0,06 s` (Infinite Loop). |

- **Paket Upload:**
  - **Judul Shorts (≤60):** `99% Internet Dunia Lewat Selang 17 mm di Dasar Laut!`
  - **Deskripsi + Sumber:** `Bukan lewat satelit — trafik data antarbenua hingga tulang punggung Palapa Ring antarpulau Indonesia mengalir lewat kabel serat optik dasar laut setipis 17 mm bertegangan 10.000 Volt. Sumber: TeleGeography Submarine Cable Map; BAKTI Kominfo Palapa Ring. #internet #teknologi #palaparing`
  - **Pinned Comment:** `Baru sadar kan internet antar-pulau di Indonesia juga disambung kabel dasar laut? Pernah kena gangguan pas kabel laut putus?`
  - **Cover Frame:** Exploded view 6 lapisan kabel dasar laut dengan kaliper `17 MM` dan kilat `10.000 VOLT`.

---

### HARI 12 — `SCRIPT #13` *(BARU — Menggantikan Beton Romawi)*: Kenapa "Tabung LPG 3 Kg Meledak" Jarang Tabungnya yang Pecah?
- **Naskah VO:** `→ docs/SCRIPT-VO-14-HARI.md` (`SCRIPT #13`) · **Gaya:** `short-studio` 3D Kitchen Cutaway + Heavy-Gas Flow + `/graph` SNI 1452
- **Fakta Primer:** **SNI 1452** (Tabung Baja LPG): tekanan kerja LPG normal `~8 bar` (`~25–30°C`), uji hidrostatik `31 kg/cm² (~30,4 bar)`, dan **tekanan pecah minimum (*burst pressure*) `110 kg/cm² (~107,8 bar)`** (>13× tekanan kerja!). Sebaliknya, uap propana–butana **`1,5–2,0×` lebih berat dari udara** sehingga gas bocor dari selang/regulator mengendap menggenangi lantai dapur tertutup. Begitu kadarnya masuk **zona ledak `1,8%–9,5%` (LEL–UEL)** dan kena percikan kecil (sakelar lampu/kompor), awan gas ruangan yang meledak (sementara tabung bajanya sering masih utuh!). *(Catatan keselamatan: tabung tetap dilarang kena api langsung/panas ekstrem karena risiko BLEVE).*
- **Tabel Beat (Word-Anchored):**

| Proporsi | Jangkar `@kata` | Kamera & Aksi Visual | Fisika / Transisi |
|---:|---|---|---|
| `0–8%` | Frame 0 → `@meledak` | Dapur pasca-ledakan berdebu: lemari miring, tapi di sudut lantai **tabung baja hijau 3 kg berdiri utuh tak pecah** dengan highlight cyan! | Visual paradoks instan di Frame 0. |
| `8–38%` | `@Setiap` → `@bar` | Diegetic X-Ray dinding baja tabung `~2 mm` + `/graph` batang tekanan kerja `8 BAR` vs uji pecah SNI 1452 `108 BAR` (`>13×`). | Label `SNI 1452` bersih di `R ≤ 84%`. |
| `38–60%` | `@Biang` → `@mengendap` | Macro regulator longgar: kabut gas ungu-biru bocor keluar dan **jatuh mengalir ke lantai** (bukan melayang ke plafon!). | Gravitasi fluida berat (`ρ_LPG ≈ 1,8 × ρ_udara`). |
| `60–84%` | `@mengendap` (`SFX_POCKET`) → `@meledak` | **Vacuum `90 ms` → Hitstop percikan biru mikro di dalam sakelar lampu** → gelombang api cepat menyapu genangan lantai (`1,8%–9,5%`), tabung tetap utuh! | Mikro-disclaimer aman di sudut bawah: `*Jauhkan tabung dari api/panas ekstrem`. |
| `84–100%` | `@Baja` → `@bahwa` | **Diegetic Cycle Loop:** Asap kilat api tersibak cepat mengembalikan pandangan persis ke tabung hijau 3 kg utuh 1 frame sebelum Frame 0 (`v ≠ 0`) + Visual CTA Card *bau gas* (fade-out `≥ 0,18 s`). | Seam silence `≤ 0,06 s` (Infinite Loop). |

- **Paket Upload:**
  - **Judul Shorts (≤60):** `"Tabung Gas Meledak"? Ternyata Jarang Tabungnya yang Pecah!`
  - **Deskripsi + Sumber:** `Sesuai SNI 1452, tabung baja LPG 3 kg diuji pecah minimal 110 kg/cm² (~108 bar). Yang meledak di dapur umumnya awan gas bocor yang lebih berat dari udara dan mengendap di lantai hingga mencapai zona 1,8%–9,5%. Sumber: BSN SNI 1452 (Tabung Baja LPG); OSHA Flammable Limits Propane/Butane. #edukasi #dapur #keselamatan`
  - **Pinned Comment:** `Kalau cium bau gas di dapur, aturan emasnya: JANGAN pencet sakelar lampu, langsung buka pintu/jendela & lepas regulator! Kamu udah biasa lakuin ini?`
  - **Cover Frame:** Kabut gas ungu menggenang di lantai dapur menuju sakelar bercahaya + badge `SNI: >108 BAR`.

---

### HARI 13 — `SCRIPT #14` *(BARU — Menggantikan Pesawat Hindari Tibet)*: Rem KRL Menghasilkan Listrik Baru
- **Naskah VO:** `→ docs/SCRIPT-VO-14-HARI.md` (`SCRIPT #14`) · **Gaya:** `short-studio` 3D Bogie/Motor X-Ray + Catenary Pulse + `/graph`
- **Fakta Primer:** Armada KRL Jabodetabek (termasuk seri JR 205 eks-Jepang) beroperasi pada jaringan listrik aliran atas **`1.500 Volt DC`**. Saat kereta mengerem mendekati stasiun, motor traksi tidak sekadar bergesekan kampas, melainkan **berbalik fungsi menjadi generator** (*regenerative braking*), mengubah energi kinetik kereta ratusan ton menjadi arus listrik yang dikirim balik lewat pantograf ke kabel atas `1.500 V DC` untuk dipakai KRL lain yang sedang berakselerasi di petak listrik yang sama — menghemat **`15%–30%`** energi traksi (studi rekayasa rel DC / KAI Commuter & Tokyo Metro).
- **Tabel Beat (Word-Anchored):**

| Proporsi | Jangkar `@kata` | Kamera & Aksi Visual | Fisika / Transisi |
|---:|---|---|---|
| `0–8%` | Frame 0 → `@baru` | Low-angle tracking bogie & roda baja KRL mengerem masuk peron: panah cahaya emas tiba-tiba mengalir **terbalik naik** dari roda menuju atap! | Roda berputar sinkron dengan translasi rel. |
| `8–38%` | `@desing` → `@kerjanya` | Zoom-through casing baja bawah lantai ke motor traksi 3D; cincin gelombang suara desing berdenyut lalu panah arus berbalik arah (`MOTOR → GENERATOR`). | Transisi X-Ray diegetik dari gerbong asli. |
| `38–60%` | `@melambat` → `@balik` | Massa momentum gerbong ratusan ton menekan kumparan rotor memicu kilatan arus naik melalui lengan pantograf ke kabel atas. | Kontak geser pantograf menempel presisi di kawat catenary. |
| `60–84%` | `@balik` (`SFX_POCKET`) → `@persen` | **Vacuum `85 ms` → Hitstop pulsa emas `1.500 V DC` melesat di kabel atas** menghantam pantograf KRL kedua yang langsung meluncur berangkat + `/graph` hemat `15%–30%`. | Vektor arus mengalir dari kereta mengerem ke kereta berakselerasi. |
| `84–100%` | `@Jadi` → `@kalau` | **Motion Match-Cut Loop:** Kamera menyapu cepat menyusuri kabel emas menuju bogie KRL kedua masuk peron 1 frame sebelum Frame 0 (`v ≠ 0`) + Visual CTA Card *anak KRL* (fade-out `≥ 0,18 s`). | Seam silence `≤ 0,06 s` (Infinite Loop). |

- **Paket Upload:**
  - **Judul Shorts (≤60):** `Saat KRL Mengerem, Motornya Berubah Jadi Pembangkit Listrik!`
  - **Deskripsi + Sumber:** `Suara desing saat KRL mengerem bukan sekadar kampas rem — itu pengereman regeneratif yang mengubah motor traksi jadi generator, mengirim balik listrik ke kabel 1.500 V DC untuk KRL lain (hemat 15%–30%). Sumber: Kajian Sistem Kelistrikan KRL 1500V DC; Tokyo Metro & DC Rail Regenerative Braking Studies. #krl #komuter #teknologi`
  - **Pinned Comment:** `Anak KRL lintas mana nih? Kamu baru tahu hari ini atau dari dulu penasaran sama bunyi desing remnya?`
  - **Cover Frame:** X-Ray KRL mengerem dengan kilatan listrik emas mengalir naik lewat pantograf ke KRL lain (`1.500 V DC`).

---

### HARI 14 — `SCRIPT #09` *(BARU — Finale + Koreksi Historiografi)*: Tambora 1815, Tahun Tanpa Musim Panas & Debat Sepeda 1817
- **Naskah VO:** `→ docs/SCRIPT-VO-14-HARI.md` (`SCRIPT #09`) · **Gaya:** `/anthropic` Horizon Match-Cut + `/kurzgesagt` Plume + `/vox` Europe Freeze + 3D Draisine
- **Fakta Primer:** April **1815**, **Gunung Tambora** (Sumbawa, NTB) meletus VEI-7 menyemburkan **`~60 juta ton SO₂`** ke stratosfer (`>40 km`), memicu **`1816`: *Year Without a Summer*** (salju Juni di Eropa, gagal panen, harga pakan kuda melambung). **Nuansa Historiografi Akurat:** Hipotesis Hans-Erhard Lessing (bahwa Tambora langsung memicu lahirnya sepeda) diperdebatkan sejarawan modern karena **Karl von Drais** sudah bereksperimen dengan kereta tanpa kuda (*Fahrmaschine*) sejak **1813** — namun krisis pakan & kuda 1816 membuat *Laufmaschine*/*Draisine* (1817) menjadi solusi paling mendesak dan relevan di masanya.
- **Tabel Beat (Word-Anchored):**

| Proporsi | Jangkar `@kata` | Kamera & Aksi Visual | Fisika / Transisi |
|---:|---|---|---|
| `0–8%` | Frame 0 → `@Tambora` | Roda kayu *Draisine* melaju cepat di garis lengkung horizon → `/anthropic` *locked-horizon match-cut* langsung berubah jadi puncak Tambora meledak! | Nol slip roda; garis horizon terkunci di piksel sama. |
| `8–38%` | `@seribu` → `@Eropa` | `/kurzgesagt` kolom `60 JUTA TON SO₂` menembus stratosfer `40+ KM` memantulkan sinar matahari + `/vox` peta Eropa membeku. | Sudut pantulan sinar pada selimut aerosol akurat. |
| `38–60%` | `@Salju` → `@sebelumnya` | Pop-up `JUNI 1816` salju & grafik harga pakan kuda melonjak + kilas blueprint berstempel `1813` (menghormati riset awal Drais). | Label `R ≤ 84%`. |
| `60–84%` | `@sebelumnya` (`SFX_POCKET`) → `@dicari` | **Vacuum `90 ms` → Hitstop rangka kayu *Draisine 1817* mengunci presisi** pada poros roda & setang kemudi. | Nol *mesh clipping* pada poros as. |
| `84–100%` | `@Bencana` → `@bagaimana` | **Motion Match-Cut Loop:** Roda kayu *Draisine* menggelinding konstan (`v ≠ 0`) mengunci garis lengkung horizon `/anthropic` 1 frame sebelum Frame 0 + Visual CTA Card *debat Tambora* (fade-out `≥ 0,18 s`). | Seam silence `≤ 0,06 s` (Infinite Loop). |

- **Paket Upload:**
  - **Judul Shorts (≤60):** `Benarkah Sepeda Lahir Gara-Gara Letusan Tambora 1815?`
  - **Deskripsi + Sumber:** `Letusan Tambora 1815 (60 juta ton SO₂) memicu Tahun Tanpa Musim Panas 1816 dan krisis pakan kuda Eropa. Meski Karl von Drais sudah mulai riset sejak 1813, krisis 1816 membuat Draisine 1817 jadi sorotan sejarah. Sumber: Oppenheimer (2003), Progress in Physical Geography; Lessing (2003) & historiografi Laufmaschine 1813–1817. #sejarah #tambora #indonesia`
  - **Pinned Comment:** `Menurutmu ini murni efek domino Tambora 1815, atau kebetulan waktu yang pas karena Drais memang udah riset sejak 1813?`
  - **Cover Frame:** Split horizon `/anthropic`: awan letusan Tambora 1815 menyambung langsung ke roda kayu *Draisine 1817*.

---

## BAGIAN 3 — STRATEGI CHANNEL, SOP *VO-FIRST*, RISK REGISTER & KPI HARI KE-21

### 3.1 DNA Channel & 4 Franchise Lanjutan (Hari 15–90)

- **Core Brand Promise:** *"Dalam ~30 detik, kamu melihat mekanisme fisik tersembunyi di balik hal sehari-hari di Indonesia — dibedah lewat skala 3D dan sumber nyata."*
- **Signature 0,5 Detik:** Palet semantik terkunci (`#FFFFFF` jembatan · `#FFD147` objek/mekanisme · `#FF4B4B` bahaya/batas · `#38E8FF` angka/twist), satu momen *Diegetic Slice/Breakdown*, satu shot `/graph`, suara tunggal **`Puck`**, dan *sonic watermark* **`85–95 ms Pre-Impact Vacuum Drop`**.
- **Empat Franchise Lanjutan (Batch 2):**
  1. **`BEDAH LAPIS` (`/breakdown`):** Helm SNI vs Helm Murah · Kaca Anti-Peluru · Chip `3 nm` EUV.
  2. **`ANOMALI NUSANTARA` (`/vox` + 3D Slice):** Palung Weber Laut Banda (`7.440 m`) · Letusan Toba VEI-8 · Selat Malaka.
  3. **`FISIKA JALANAN & DAPUR` (3D Macro):** Minyak Terbakar Disiram Air (`1.700×` ekspansi uap) · Burung di Kabel `20.000 V` · Rel Kereta Tanpa Celah.
  4. **`EFEK DOMINO REKAYASA` (`/anthropic` + 3D):** Jendela Pesawat Dilarang Kotak (`Comet 1954`) · Sejarah Bensin Timbal & Freon.

### 3.2 Jadwal Upload & SOP Produksi Batch *VO-First*

- **Jam Upload (Schedule minimal 12–24 jam sebelumnya):**
  - **Senin–Sabtu:** `18.15 – 18.45 WIB` (`19.15 WITA` / `20.15 WIT`) — puncak komuter & santai malam nasional.
  - **Minggu (Uji A/B):** `11.45 WIB` (puncak *share* grup keluarga untuk episode *high-share* seperti Hari 7 Nyamuk & Hari 14 Tambora) vs `18.15 WIB`.
- **Alur Batch Mingguan (Buffer Minimal 3 MP4 Final Siap Tayang):**
  1. **Jumat Sore (Gate Naskah):** Jalankan `node scripts/lint-vo.mjs docs/SCRIPT-VO-14-HARI.md` — wajib exit `0` (14/14 lulus kontrak Infinite Loop).
  2. **Sabtu Pagi (Sesi VO Batch 30–45 Menit):** Rekam/sintesis 4–7 episode sekaligus di `scripts/tts-studio.mjs` (`Puck`, mode `split-pocket` + **Ghost-Head Prosody Splice** aktif), kunci `SFX_POCKET ≤ 0,45 s` dan *seam silence* `≤ 0,06 s`, jalankan `faster-whisper` + koreksi RMS `-42 dB` → simpan `config/words_ref.json` (`v2`).
  3. **Sabtu Siang – Minggu Pagi (Build & Render Berjangkar Kata + Loop):** Agen merakit/meremaster scene mengikuti `words_ref.json` & Kinetic Loop Matrix (`Frame N-1 → Frame 0`, `v ≠ 0`, Visual CTA Card fade-out `≥ 0,18 s`), memakai `scripts/loop-audio-utils.mjs` (*circular wrap-around* reverb/drone), menjalankan `test-safe-area.mjs`, `render.mjs`, mix sidechain ducking (`-14 LUFS`, `TP ≤ -1,5 dBTP`), verifikasi Whisper akhir, dan **`node scripts/loop-seam-qa.mjs <video.mp4>`**.
  4. **Minggu Siang (Audit Independen Anti-Self-Grading):** Reviewer terpisah menjalankan inspeksi video Lapisan B (`≥ 2,5 fps` + `6 fps` burst) **termasuk uji dengar & tonton `qa/loop_seam_test.mp4`**. Sebelum *Schedule*, lakukan **uji tonton 5–10 penonton nyata** untuk 3 episode perdana: tanya *"di detik ke berapa kamu sadar videonya mengulang?"*.

### 3.3 Risk Register Produksi & Kebijakan Platform

| Risiko | Probabilitas | Mitigasi Wajib |
|---|---|---|
| **Bias *self-grading* QA** (agen pembuat memberi skor pas `8,00`) | Tinggi | Pisahkan sesi/subagen auditor Lapisan B + kalibrasi ulang dengan data nyata `Viewed vs Swiped` & uji 5–10 orang. |
| **Label Konten Sintetis / AI (YouTube & TikTok)** | Sedang | Karena memakai suara TTS sintetis + animasi 3D non-fotorealistik, cek toggle *Altered or Synthetic Content* di YouTube Studio (animasi 3D bergaya non-realistik biasanya tidak wajib, namun wajib jujur jika ada visual menyerupai rekaman nyata; selalu patuhi kebijakan terbaru platform). |
| **Komentar koreksi sains/sejarah** | Sedang | Setiap episode wajib mencantumkan sumber primer di Deskripsi (sudah tersedia di Paket Upload §2) & menghindari klaim absolut yang masih diperdebatkan (mis. Tambora, Kalimantan Indonesia, GGC). |
| **Keamanan praktis (LPG 3 kg, Gerimis)** | Rendah–Sedang | Tampilkan mikro-disclaimer keselamatan di sudut aman (`*Jauhkan tabung dari api/panas ekstrem`), bukan sebagai punchline penutup. |
| **Hak cipta sampel foley WAV** | Rendah | Hanya simpan sampel `CC0 / Public Domain` di `assets/foley/` beserta catatan lisensinya. |

### 3.4 Metrik KPI & Ambang Keputusan (Evaluasi Resmi: **HARI KE-21**)

Evaluasi digeser dari Hari ke-16 ke **Hari ke-21** agar seluruh episode (termasuk Hari 12–14) selesai melewati fase *seed testing* Shorts (`3–7 hari`) dan data perbandingan pilar cukup valid.

| Metrik YouTube Analytics / Reels | Merah (Bahaya) | Kuning (Sehat) | Hijau (Viral) | Fokus Perbaikan |
|---|---|---|---|---|
| **`Viewed vs Swiped Away`** | `< 62%` | `65% – 73%` | `≥ 75% – 83%+` | Kualitas Split Hook `≤ 5 kata` + Frame 0 gerak. |
| **`Average Percentage Viewed` (APV)** *(~30–34 dtk)* | `< 75%` | `80% – 94%` | `≥ 95% – 115%+` | Kepadatan tengah, jangkar `SFX_POCKET`, *Seamless Loop*. |
| **`Comments per 1.000 Views`** | `< 1,5 / 1k` | `2,0 – 4,0 / 1k` | `≥ 5,0+ / 1k` | Kekuatan CTA variatif + *Pinned Comment*. |
| **`Shares per 1.000 Views`** | `< 2,0 / 1k` | `3,0 – 5,5 / 1k` | `≥ 6,5+ / 1k` | Nilai manfaat sosial / kejutan lokal. |

**Keputusan Tegas di Hari ke-21:**
1. **SCALE:** Pasangan `[Pilar + Gaya]` yang mencetak `Viewed ≥ 73%` DAN (`APV ≥ 90%` atau `Shares ≥ 6/1k`) pada minimal 2 episode → naikkan porsinya ke **50% Batch 2** dan rilis sekuel langsung dalam 5 hari.
2. **PIVOT PACKAGING:** Jika `Viewed < 62%` tapi `APV ≥ 90%`, pertahankan topiknya dan uji ulang **Varian Hook A/B** (ganti Frame 0 ke ECU ekstrem). Jika `Viewed ≥ 75%` tapi `APV < 75%`, cari titik drop `>5%` di grafik retensi dan pangkas naskah pilar itu ke `~60–65 kata`.
3. **KILL:** Pilar/gaya yang gagal di **minimal 3 episode teruji QA `≥ 8,0`** (`Viewed < 60%`, `APV < 75%`, `Shares < 2/1k`) → hentikan di Batch 2 tanpa kompromi.
