# LAPORAN FINAL — Rem KRL Menghasilkan Listrik Baru (Pengereman Regeneratif 1.500 V DC)

- **Episode:** `krl-rem-regeneratif`
- **Status:** **FINAL (v3) — Siap Tayang** (belum diunggah/diposting)
- **Brief:** `episodes/BRIEF-FINAL-KRL-REM-REGENERATIF.md` + `episodes/PERBAIKAN-KRL.md` (putaran perbaikan mendalam)
- **Sumber VO Master:** `episodes/vo-baru-krl-rem-regeneratif.wav` (`29,2450 s`, `48 kHz` mono, `stretch = 1,00×` tanpa *time-stretch*)
- **Lingkup Kerja:** Seluruh berkas dibuat & diperbarui murni di dalam `episodes/krl-rem-regeneratif/` (memakai root `node_modules`: `three@0.175.0` & `playwright-core`, tanpa `npm install`/junction lokal). Root, `src/`, `scripts/`, `docs/`, `AGENTS.md`, dan episode lain **tidak diubah**.

---

## 1. Spesifikasi Deliverable & Hasil QA Teknis (Lapisan A — Render Final v3)

| Item | Nilai Terukur (v3) | Ambang Wajib | Status |
|---|---|---|---|
| Video Final | `krl-rem-regeneratif-final.mp4` (`34,03 MB`, `35.688.082 B`, `9.879 kbps`) | H.264 `1080×1920`, `yuv420p`, `+faststart` | **PASS** |
| Resolusi & FPS | `1080×1920 @ 30 fps`, tepat `867 frame` | `1080×1920`, `30 fps` terkunci | **PASS** |
| Durasi Video / Audio | `28,900000 s` / `28,900000 s` (`\|Δt\| = 0,0000 s`) | `\|Δt\| ≤ 0,045 s` | **PASS** |
| Stream Audio | `AAC stereo 48 kHz` (`256 kbps` target) | AAC stereo `48 kHz` | **PASS** |
| `faststart` (`moov` di awal) | `True` (dalam 64 KB pertama) | `+faststart` | **PASS** |
| Decode Error FFmpeg | `DECODE_EXIT = 0` (0 error) | `0` error | **PASS** |
| Loudness Master (`ebur128`) | `I = -13,9 LUFS`, `LRA = 2,0 LU`, `TPK = -1,6 dBFS` | `-14 LUFS ±1`, `TP ≤ -1,5 dBTP` | **PASS** |
| Vacuum Beat (`18,90–19,00 s`) | Stem `RMS = -43,0 dB` (`100 ms` pra-impact `19,00 s`) | Hening tajam `80–120 ms` sebelum impact | **PASS** |
| VO-over-Music SNR (ducked) | `+12,5 dB` (`sidechain duck` aktif saat bicara) | VO menonjol jelas di atas musik | **PASS** |
| Circular Stem Seam Step | `seamStep = 0` (`wrapTailIntoHead` + `1,5 s` overhang) | `< 0,05` | **PASS** |
| Loop Seam QA (`loop-seam-qa.mjs`) | **`PASS`** — `seam = 0 ms`, `clickStep = 0,00003`, **`MAE = 0,0242`**, **`dLuma = 0,0031`** | `clickStep < 0,08`, `dLuma ≤ 0,12` | **PASS** |
| Audit Luma / Crush / Blown (`2 fps`) | `mean = 92,5` (`39,8–129,9`); **`crushed(<12) avg = 0,08% / max = 0,36%`**; **`blown(>248) avg = 0,18% / max = 1,63%`** | Tidak crush hitam & tidak silau whiteout | **PASS** |
| Safe-Area DOM (`test-safe-area.mjs`) | `647/647` elemen lulus (`L≥64,8 R≤907,2 T≥268,8 B≤1497,6`), 0 kebocoran seam `≥ 28,70 s` | 100% PASS | **PASS** |
| Whisper Final MP4 (`small`, `id`, blind) | 100% kalimat terbaca utuh (sama persis dengan WAV mentah; catatan ejaan ASR di §5) | 100% kata kunci terdengar | **PASS (catatan ASR)** |
| Browser Console / Page Errors | `0` error (Intel Iris Xe D3D11 WebGL) | `0` error | **PASS** |

### Daftar Berkas Output Utama
- `krl-rem-regeneratif-final.mp4` — Master MP4 final (revisi v3)
- `stem-musik-sfx.wav` — Stem musik + SFX 3 lapis terpisah (`48 kHz` stereo, *circular wrap-around*)
- `audio/vo_timed.wav` — VO master `1,00×` (trim lead `40 ms`, lock exact `28,900000 s`; `lead = 20 ms`, `tail = 40 ms`, `vo_seam = 60 ms`)
- `audio/mix-final.wav` — Mix final sidechain-ducked + 2-pass `loudnorm` (`-13,9 LUFS`, `TP -1,6 dBFS`)
- `audio/vo_whisper_raw.json` — Transkripsi `faster-whisper` (`small`, `id`) + amplop RMS `10 ms`
- `config/config.json` & `config/words_ref.json` — Konfigurasi 9 shot, fakta `1.500 V DC`, vacuum, loop, dan 29 caption + 72 kata (`short-studio.words_ref.v2`)
- `contact-sheet-final.jpg` — Contact sheet 4×4 langsung dari MP4 final v3
- `qa/loop_seam_test.mp4`, `qa/loop_boundary_compare.png`, `qa/loop_seam_report.json` — Bukti uji sambungan loop v3
- `qa/motion_part1.jpg`, `qa/motion_part2.jpg`, `qa/burst_hero_6fps.jpg`, `qa/burst_loop_6fps.jpg` — Audit gerak berurutan dari MP4 final v3

---

## 2. Verifikasi 10 Style Effect Wajib (Railan Checklist)

| No | Efek Wajib | Implementasi Nyata di `episodes/krl-rem-regeneratif/src/` |
|---:|---|---|
| 1 | **Procedural noise** | `noise2()` + `fbm()` di `textures.js` & custom GLSL untuk beton peron, ballast, stainless steel, langit senja, genangan air, dan aliran energi. |
| 2 | **Softbox keylight** | `PMREMGenerator` environment map (`buildSoftboxEnvironment`) berisi panel warm key, cool cyan rim, overhead canopy strips, dan fill bounce. |
| 3 | **Bump mapping** | `bumpMap` prosedural pada corrugated steel JR 205, **cakram rem berventilasi cross-drilled**, beton peron, ubin taktil kuning, ballast rel, dan cast-iron bogie. |
| 4 | **Instance scattering** | `InstancedMesh`: `920` batu ballast (terkunci di koridor rel), bantalan beton & klip penambat di 2 jalur, dropper katenari, `64` elektron emas, `48` percikan pantograf, `220` streaks gerimis (*near-camera cull* `3,6 m`). |
| 5 | **Roughness variation** | `roughnessMap` prosedural pada beton basah-kering peron, corrugated steel & stripe cat mengilap, bogie berminyak, ballast kasar. |
| 6 | **Water / glass refraction** | Shader genangan air hujan ber-ripple + pantulan dinamis terkendali (`clamp 0,88`) di apron depan, serta kaca jendela KRL `MeshPhysicalMaterial` (`transmission`, `ior: 1.52`, `clearcoat: 1.0`). |
| 7 | **Practical light** | Headlight LED ganda KRL, taillamp merah, lampu neon kanopi hangat, lampu sinyal hijau, papan LED tujuan & stasiun, serta dynamic `PointLight` pada pantograf & motor traksi (tersembunyi di ruang bogie). |
| 8 | **Volumetric stream** | Kerucut cahaya headlight & lampu kanopi (GLSL additive Fresnel + scrolling noise) serta tabung *volumetric electric stream* di busbar internal dan kabel atas `1.500 V DC`. |
| 9 | **Depth of field** | Custom `CinematicGradeDofShader` pass pada `EffectComposer` dengan *shallow tilt-shift bokeh* adaptif per shot. |
| 10 | **Bloom + color grade** | `EffectComposer`: `RenderPass` → `UnrealBloomPass` selektif (`threshold: 0,96`, `strength: 0,24`) → `ColorGrade+DoF ShaderPass` (**highlight roll-off lembut** `col/(1+0.16*col)` + shadow floor biru-hangat; **avg crush `0,08%`, avg blown `0,18%`**) → `OutputPass` (`ACESFilmic`). |

---

## 3. Scorecard Audit 8 Dimensi (Lapisan B — Inspeksi Gerak & Frame MP4 Final v3)

| No | Dimensi Audit | Skor v2 | Skor v3 | Catatan Jujur |
|---:|---|---:|---:|---|
| 1 | **Hook (0–2 dtk)** | 9,0 | **9,2 / 10** | Frame 0 langsung bergerak (`v = 10,5 m/s`): bogie, roda baja, rotor berventilasi & kaliper merah 2-piston tajam, **nol garis hujan glitch di lensa**. |
| 2 | **Nilai & Twist Naskah** | 9,1 | **9,1 / 10** | Fakta akurat: desing VVVF/chopper = motor traksi membalik menjadi generator saat pengereman, listrik kembali ke kabel `1.500 V DC` untuk KRL lain, hemat `15%–30%`. |
| 3 | **Ritme & Pacing** | 8,8 | **8,9 / 10** | 9 shot dinamis dalam `28,90 s` dengan variasi sudut per `≤ 1,5 s`, akselerasi KRL 2 lebih hidup (`1,45·Δt²`), nol dead-air, nol dip-to-black. |
| 4 | **Fisika & Kontinuitas** | 8,9 | **9,2 / 10** | Gauge `1.067 mm`, roda berputar sinkron translasi, contact shoe tepat di `Y = 5,15 m`, nol batu nyasar di apron, kaliper merah & bearing cap presisi bebas potong `sideFrame`. |
| 5 | **Variasi Kamera & Dunia** | 9,1 | **9,2 / 10** | Stasiun KRL Jabodetabek *twilight* terang-hangat (`mean luma = 92,5`, `crushed avg = 0,08%`, `blown avg = 0,18%`), refleksi genangan air kaya warna tanpa whiteout. |
| 6 | **Hidupnya Karakter & Prop** | 8,4 | **8,9 / 10** | Peningkatan detail mekanis nyata: rotor rem berlubang *cross-drilled* & *radial slots* + baut mounting hat, kaliper 2-piston ber-bracket, flange motor traksi 6 baut, kumparan cyan→emas. |
| 7 | **Audio, VO & Foley** | 8,8 | **8,8 / 10** | VO `1,00×` jernih, `-13,9 LUFS`, `TP -1,6 dBFS`, vacuum `100 ms` tajam (`-43,0 dB`), SFX 3 lapis autentik, `seamStep = 0`, `clickStep = 0,00003`. |
| 8 | **Caption, Visual CTA & Infinite Loop** | 9,1 | **9,3 / 10** | Caption penutup disempurnakan `"KAMU TAHU KALAU..."` (100% sesuai kata terucap), pill backdrop `0,62`, Visual CTA Card bersih fade-out `0,26 s` sebelum seam, `MAE = 0,0242`, `dLuma = 0,0031`. |

- **Rata-rata Skor v3:** **`9,08 / 10`** *(naik dari `8,90 / 10` di v2; syarat `≥ 8,0`, tidak ada dimensi `< 7,0`, **0 Hard Reject**).*

---

## 4. Riwayat Perbaikan: Kekurangan Awal → Perbaikan → Sisa

### A. Putaran Perbaikan `PERBAIKAN-KRL.md` (Final v2 → Final v3)
| Kekurangan Awal (v2) | Perbaikan yang Diterapkan (v3) | Hasil Terukur / Status |
|---|---|---|
| **Silau *blown highlights* (`>248`) mencapai `4,33%` di `S04/S05` (`12,5–14,5 s`)** akibat `motorLight` terlalu kuat & bloom rendah. | Turunkan `motorLight` (`5,2 → 2,05`), sembunyikan di dalam ruang bogie (`y = AXLE_Y - 0,02`), perketat `UnrealBloomPass` (`threshold: 0,90 → 0,96`, `strength: 0,30 → 0,24`), dan tambah **filmic highlight roll-off** (`col/(1+0,16*col)`) di `CinematicGradeDofShader`. | **Selesai 100%** — `blown(>248)` turun dari **`max 4,33% / avg 0,43%`** menjadi **`max 1,63% / avg 0,18%`**. |
| **Cakram rem & kaliper di `S03` tampak datar/kotak polos**, serta `box` axle memotong pusat poros. | Buat tekstur prosedural **`makeBrakeRotorTextures()`** (alur konsentris, 12 slot radial, 36 lubang ventilasi, mounting hat 8 baut + `bumpMap`), ganti kaliper jadi rakitan **2-piston ber-bracket** di tepi kanan rotor (`z = +0,17`, `y = 0,02`, bebas potong `sideFrame`), dan ganti bearing cap jadi silinder ramping tersembunyi + *machined hub cap*. | **Selesai 100%** (terbukti jelas di `contact-sheet-final.jpg`, `motion_part1.jpg`, dan `loop_boundary_compare.png`). |
| **1 batang garis hujan putih tebal lewat dekat lensa di `Frame 0`** & `burst_loop_6fps.jpg` panel 7. | Persempit sebaran `rainSeeds.z`, tipiskan ukuran (`0,012 → 0,007`), turunkan opacity (`0,22 → 0,14`), dan tambah **distance cull `3,6 m`** dari kamera di `main.js`. | **Selesai 100%** — Frame 0 & `loop_boundary_compare.png` bersih tanpa garis glitch. |
| **Refleksi genangan air terlalu putih** (`blown = 1,49%` di `t = 27,5 s`). | Turunkan `warmRefl` (`0,52 → 0,26`) dan `sparkRefl` (`1,15 → 0,58`) dengan `clamp(..., 0,88)` di shader genangan. | **Selesai 100%** — pantulan biru-emas kaya warna, tidak memutih. |
| **Caption penutup `"KAMU TAHU..."` memotong kata `"kalau"`** & `#micro-note` agak tipis. | Ubah menjadi **`"KAMU TAHU KALAU..."`** (3 kata, tepat sesuai VO terucap, tetap fade-out di `28,64 s` / `0,26 s` sebelum seam) + naikkan kontras `#micro-note` (`0,52 → 0,72`). | **Selesai 100%** (`647/647 SAFE-AREA PASS`). |
| **Akselerasi KRL 2 di `S07` terasa agak pelan** saat menerima pulsa `1.500 V DC`. | Naikkan percepatan KRL 2 (`0,88·Δt² → 1,45·Δt²`, `v2 = 2,9·Δt`). | **Selesai 100%**. |
| **Detail flange motor traksi X-Ray** (`S04/S05`) masih sederhana. | Tambahkan **cincin mounting flange + 6 baut baja** pada ujung stator motor traksi. | **Selesai 100%**. |

### B. Riwayat Putaran Sebelumnya (Draft → v2) — tetap terjaga
- Peron penumpang dipindah ke belakang Track 2 + gantry *cantilever* (tiang belakang saja) sehingga seluruh bogie & roda terbuka bersih.
- Framing Hero `1.500 V DC` diperlebar (`z=17,8, fov=60`) agar KRL 1, kabel emas, dan KRL 2 tampil bersama.
- Sebaran batu ballast dikunci ke koridor rel (`z ≤ 2,90`, nol batu nyasar di apron).
- Papan `STASIUN KRL · JARINGAN 1.500 V DC` digeser ke celah antar-tiang gantry.
- Audio SNR diseimbangkan ke `+12,5 dB`, `I = -13,9 LUFS`, `TP = -1,6 dBFS`, `seam = 0 ms`.

---

## 5. Sisa Kekurangan (Jujur — Batasan Pipeline / ASR Eksternal)

1. **Geometri Prosedural Three.js:** Armada KRL JR 205, stasiun, dan motor traksi dibangun prosedural tanpa model CAD/GLTF eksternal atau HDRI foto-realistis (batasan pipeline `short-studio`).
2. **Ejaan Transkripsi ASR `faster-whisper` (`small`, blind, diuji ulang langsung pada MP4 v3):** Menulis `"REM-KAL"`, `"mengrem"`, dan `"melahinkan"` untuk VO master asli (tidak di-stretch / tidak diubah). Transkripsi WAV mentah dan MP4 final v3 **100% identik kata demi kata**, membuktikan mix musik/SFX tidak mengaburkan artikulasi VO.
3. **Verifikasi Subjektif Audio Loop di Ponsel:** Secara objektif `loop-seam-qa.mjs` lulus dengan margin sangat lebar (`seam = 0 ms`, `clickStep = 0,00003`, `MAE = 0,0242`, `dLuma = 0,0031`). Uji dengar manual `qa/loop_seam_test.mp4` di ponsel disarankan sebelum unggah.
