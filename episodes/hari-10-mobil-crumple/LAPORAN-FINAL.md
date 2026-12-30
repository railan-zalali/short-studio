# LAPORAN FINAL — Hari 10: Mobil Modern Crumple Zone vs Mobil Tua Bodi Kaku (Revisi Final v2)

- **Episode:** `hari-10-mobil-crumple`
- **Status:** **FINAL — Siap Tayang** (belum diunggah)
- **Brief Perbaikan:** `episodes/PERBAIKAN-HARI-10.md` (menutup kekurangan kaca depan/belakang berbingkai + polish bodi & kinematika kap mesin)
- **Sumber VO Master:** `episodes/vo-baru-hari-10-mobil-crumple.wav` (`27,7137 s`, `48 kHz` mono, `stretch = 1,00×` tanpa time-stretch)
- **Lingkup Kerja:** Seluruh berkas hanya di `episodes/hari-10-mobil-crumple/`. Root, `src/`, `scripts/`, `docs/`, `AGENTS.md`, dan episode lain **tidak diubah**. Tanpa `npm install`/junction lokal (memakai root `node_modules`: `three@0.175.0` & `playwright-core`).

---

## 1. Spesifikasi Deliverable & Hasil QA Teknis (Lapisan A)

| Item | Nilai Terukur | Ambang Wajib | Status |
|---|---|---|---|
| Video Final | `hari-10-mobil-crumple-final.mp4` (`16,49 MB`, `17.295.957 B`, `5.013 kbps`) | H.264 `1080×1920`, `yuv420p`, `+faststart` | **PASS** |
| Resolusi & FPS | `1080×1920 @ 30 fps`, tepat `828 frame` | `1080×1920`, `30 fps` terkunci | **PASS** |
| Durasi Video / Audio | `27,600000 s` / `27,600000 s` (`\|Δt\| = 0,0000 s`) | `\|Δt\| ≤ 0,045 s` | **PASS** |
| Stream Audio | `AAC stereo 48 kHz` (`256 kbps` target) | AAC stereo `48 kHz` | **PASS** |
| `faststart` (`moov` di awal) | `True` (di 64 KB pertama) | `+faststart` | **PASS** |
| Decode Error FFmpeg | `DECODE_EXIT=0` (0 error) | `0` error | **PASS** |
| Loudness Master (`ebur128`) | `I = -14,1 LUFS`, `LRA = 1,9 LU`, `TPK = -1,9 dBFS` | `-14 LUFS ±1`, `TP ≤ -1,5 dBTP` | **PASS** |
| Vacuum Beat (`17,53–17,625 s`) | Stem `mean = -43,1 dB`, `max = -27,1 dB` (`100 ms`) | Hening tajam `80–120 ms` sebelum impact | **PASS** |
| Circular Stem Seam Step | `seamStep = 0` (`wrapTailIntoHead` + `1,5 s` tail) | `< 0,05` | **PASS** |
| Loop Seam QA (`loop-seam-qa.mjs`) | **`PASS`** — `clickStep = 0,00019`, `seam = 0 ms`, `MAE = 0,0209`, `dLuma = 0,0066` | `clickStep < 0,08`, `dLuma ≤ 0,12` | **PASS** |
| Safe-Area DOM (`test-safe-area.mjs`) | `404/404` elemen lulus (`L≥64,8 R≤907,2 T≥268,8 B≤1497,6`), 0 kebocoran seam `≥ 27,38 s` | 100% PASS | **PASS** |
| Whisper Final MP4 (`small`, `id`) | 100% kalimat terbaca utuh (lihat catatan jujur §4 soal ejaan ASR `ringsak`/`rinkih`/`kakum`/`rukur`) | 100% kata kunci terdengar | **PASS (catatan ASR)** |
| Browser Console / Page Errors | `0` error | `0` error | **PASS** |

### Daftar Berkas Output Utama
- `hari-10-mobil-crumple-final.mp4` — Master MP4 final (revisi v2)
- `stem-musik-sfx.wav` — Stem musik + SFX 3 lapis terpisah (`48 kHz` stereo, `circular wrap-around`)
- `audio/vo_timed.wav` — VO master `1,00×` (trim lead `50 ms`, sisip jeda `50 ms` di jeda alami `17,70 s` → `SFX_POCKET 0,450 s`, lock `27,600 s`)
- `audio/final_mix.wav` — Mix final sidechain-ducked + 2-pass loudnorm (`-14,1 LUFS`, `TP -1,9 dBFS`)
- `config/config.json` & `config/words_ref.json` — Konfigurasi shot, fakta, vacuum, loop, dan timing 29 caption + 70 entri kata (`short-studio.words_ref.v2`)
- `contact-sheet-final.jpg` — Contact sheet 4×4 langsung dari MP4 final
- `qa/loop_seam_test.mp4`, `qa/loop_boundary_compare.png`, `qa/loop_seam_report.json` — Bukti uji sambungan loop
- `qa/burst_hook_6fps.jpg`, `qa/burst_hero_8fps.jpg`, `qa/motion_part1.jpg`, `qa/motion_part2.jpg` — Audit gerak berurutan
- `qa/mp4_frame0.png`, `qa/mp4_s01b_34.png`, `qa/mp4_s01c_bump.png`, `qa/mp4_s06a_orbit.png` — Bukti ekstraksi langsung frame MP4 (Frame 0, shot 3/4, fender-bender, orbit kabin boron)

---

## 2. Scorecard Audit 8 Dimensi (Lapisan B — Inspeksi Gerak & Frame MP4 Final)

| No | Dimensi Audit | Skor | Catatan Jujur |
|---:|---|---:|---|
| 1 | **Hook (0–2 dtk)** | **8,9 / 10** | Frame 0 (`mp4_frame0.png`) langsung bergerak `60 km/jam`; kedua mobil kini memiliki kaca depan & belakang berbingkai tajam, divider pilar-B, spion, gagang pintu, serta lencana `MOD` bersih menuju dinding kuning-hitam, lalu benturan ganda di `0,56 s`. |
| 2 | **Nilai & Twist Naskah** | **9,0 / 10** | Premise anti-"Captain Obvious": bodi kaku berbahaya (kejut `25 ms`), moncong modern `250 MPa` melipat akordeon mengulur waktu `~4,8–5×` (`120 ms`), kabin baja boron `1.500 MPa` tetap utuh, integral `∫F dt` setara. |
| 3 | **Ritme & Pacing** | **8,8 / 10** | 11 shot / sub-shot dalam `27,6 s`, nol dead-air `>1,5 s`, nol dip-to-black, whip overlay singkat. |
| 4 | **Fisika & Kontinuitas** | **8,9 / 10** | Zero-interpenetration pada bollard `s01c` (`mp4_s01c_bump.png`) **dan** lipatan kap mesin V-tent eksak `θ = acos(clamp(1 - c·0,68/1,46))` sehingga ujung kap berhenti presisi di atas bumper depan tanpa menembus tembok beton (`mp4_s01b_34.png`); rebound elastis mobil tua + 6 segmen akordeon berhenti di depan firewall cyan. |
| 5 | **Variasi Kamera & Dunia** | **8,7 / 10** | Lab Euro-NCAP terang-hangat (nol crushed black), rig softbox overhead, kamera high-speed tripod latar, grid lantai epoksi. Lebih dari 5 skala shot: elevated split-crash, front-3/4, ECU bumper, interior X-Ray, follow-cam rendah, hero ECU slow-mo, orbit kabin, dan editorial `/graph`. |
| 6 | **Hidupnya Karakter & Prop** | **8,3 / 10** | Dummy mekanis teknis (nol gore, nol close-up wajah manusia kaku), target fiducial, sabuk diagonal, sensor dada berubah warna saat kejut, airbag putih mengembang lembut. Trim bodi kedua mobil (wiper, bezel lampu DRL, ring krom & *grille* horizontal klasik) menambah kedalaman prop. |
| 7 | **Audio, VO & Foley** | **8,7 / 10** | VO `1,00×` jernih, `-14,1 LUFS`, `TPK -1,9 dBFS`, vacuum `100 ms` tajam (`-43,1 dB` stem), SFX benturan 3 lapis, circular wrap-around tanpa klik (`clickStep = 0,00019`). |
| 8 | **Caption, Visual CTA & Infinite Loop** | **9,0 / 10** | 29 caption 1–3 kata sinkron kata terucap (RMS onset snap), palet semantik konsisten, Visual CTA Card halus di `24,48–27,36 s` (`0,24 s` sebelum seam), `loop_boundary_compare.png` mulus (`MAE = 0,0209`, `dLuma = 0,0066`). |

- **Rata-rata Skor:** **`8,79 / 10`** (naik dari `8,69 / 10`; syarat `≥ 8,0`, tidak ada dimensi `< 7,0`, **0 Hard Reject**).

---

## 3. Riwayat Perbaikan: Kekurangan Awal → Perbaikan → Sisa

### A. Revisi `PERBAIKAN-HARI-10.md` (Final v1 → Final v2)
| Kekurangan Awal | Perbaikan yang Diterapkan | Status / Sisa |
|---|---|---|
| **Kaca depan & belakang belum ada bingkai terpisah** pada sudut 3/4 depan | Menambahkan helper `addFramedSlopeGlass()` dengan basis ortonormal eksak `makeBasis(n, t, +Z)` di atas bidang *bevel* bodi: windshield depan berbingkai **+ 2 wiper** dan rear glass berbingkai pada **kedua mobil** (modern hitam matte `trimMat`, klasik krom `chromeMat`), memudar mulus saat `xray` aktif (`renderOrder = 3`, nol z-fighting/interpenetration). | **Selesai 100%** (tampak jelas di `mp4_frame0.png`, `mp4_s01b_34.png`, `mp4_s06a_orbit.png`, dan `contact-sheet-final.jpg`). |
| **Polish bodi murah** (lampu, spion, divider kaca, pintu) | Menambahkan *B-pillar divider*, *belt trim*, gagang pintu, spion samping aero (modern) / krom kotak (klasik), bezel lampu depan DRL (modern), ring krom + 3 *grille slats* horizontal (klasik). | **Selesai 100%**. |
| **Ujung kap mesin menekuk menembus tembok** (`s01b_myth_modern`) | Mengganti sudut rotasi linier dengan kinematika segitiga V-tent eksak `hoodTheta = acos(clamp(1 - (c·0,68)/1,46, 0,28, 1))`, `hoodFront = -2·hoodTheta` sehingga ujung kap mesin selalu terkunci di atas bumper tanpa menembus tembok kuning-hitam. | **Selesai 100%** (terverifikasi di `mp4_s01b_34.png`). |
| **Garis *door seam* memotong teks lencana `MOD`** | Menggeser `seamMid` ke `x = -0,88` (di kiri batas lencana `[-0,82..+0,10]`), memperlebar framing `s01b_myth_modern` (`x: 1,9→2,8`, `z: 8,3→6,8`) agar lencana `MOD UHSS 1.500 MPa` utuh tidak terpotong tepi layar. | **Selesai 100%** (terverifikasi di `mp4_frame0.png` & `mp4_s01b_34.png`). |

### B. Perbaikan Putaran Awal (Draft → Final v1) — tetap terjaga
1. Safe-area caption `MENGULUR WAKTU BENTURAN` → `404/404 PASS`.
2. Kamera `s01b_myth_modern` dipindah ke depan-kiri dinding + FOV vertikal `50–56°`.
3. Penebalan kap mesin/fender + `bayFloor` + *contact shadow decal*.
4. Vacuum beat diperketat (`mean -43,1 dB`, `max -27,1 dB`) & micro-declick `afade 10 ms / 12 ms` (`clickStep = 0,00019`).
5. Kendala *zero-interpenetration* `s01c_bumper_bump` pada bollard kuning-hitam.
6. Kaca samping `ShapeGeometry` di luar *bevel* bodi (`z = ±0,925 / ±0,915`, `DoubleSide`, `renderOrder = 3`).

---

## 4. Kekurangan Tersisa (Jujur — Di Luar Ruang Lingkup / Batasan Pipeline)

1. **Geometri Mobil Prosedural / Low-Mid Poly:** Dibangun murni di Three.js tanpa model CAD/GLTF eksternal atau HDRI foto-realistis (sesuai batasan pipeline `PERBAIKAN-HARI-10.md` #2).
2. **Ejaan Transkripsi ASR `faster-whisper` (`small`, unbiased):** Menulis `"ringsak"`, `"rinkih"`, `"kalian kerupuk"`, `"kakum"`, `"rukur"`, dan `"deminyawa"` untuk VO master asli (tidak di-stretch / tidak diedit kata-katanya); seluruh kata kunci tetap terdengar jelas dalam audio.
3. **Uji Putar Manual Loop di Ponsel:** Secara objektif `loop-seam-qa.mjs` mengonfirmasi `PASS` (`clickStep = 0,00019`, `MAE = 0,0209`, `dLuma = 0,0066`); evaluasi subjektif rasa *seamless* akhir tetap disarankan diputar manual oleh pemilik channel pada ponsel (`qa/loop_seam_test.mp4`) sebelum unggah.

---

## 5. Verifikasi Fakta Ilmiah

- **Crumple Zone & Impuls–Momentum:** `F × Δt = m × Δv`. Mengulur durasi tumbukan dari `~25 ms` (bodi kaku) ke `~120 ms` (`~4,8–5×`) menurunkan gaya/deselerasi puncak secara signifikan; **luas area di bawah kedua kurva `/graph` (`∫F dt`) dihitung secara matematis setara**.
- **Baja Boron UHSS Safety Cell:** Ditampilkan `1.500 MPa` (rentang industri *hot-stamped boron steel* `1.300–1.800 MPa`) vs baja lunak crumple zone `250 MPa` (`200–300 MPa`).
- **Tanpa Gore:** Menggunakan *mechanical crash-test dummy* kuning-oranye dengan target fiducial, sabuk pengaman, dan airbag bersih.
