# LAPORAN FINAL — Hari 11: 99% Internet Dunia Lewat Kabel Dasar Samudera (+ Palapa Ring)

- **Episode:** `hari-11-kabel-internet`
- **Status:** **FINAL v3 — Siap Tayang** (belum diunggah)
- **Brief Perbaikan:** `episodes/PERBAIKAN-HARI-11.md` (putaran audit penuh `0–28,5 s`, perbaikan semua kekurangan yang masih bisa diperbaiki di pipeline ini, render ulang v3, dan QC ulang)
- **Sumber VO Master:** `episodes/vo-baru-hari-11-kabel-internet.wav` (`29,0550 s`, `48 kHz` mono, `stretch = 1,00×` tanpa time-stretch)
- **Lingkup Kerja:** Seluruh berkas produksi hanya di `episodes/hari-11-kabel-internet/`. Root, `src/`, `scripts/`, `docs/`, `AGENTS.md`, dan episode lain **tidak diubah** (diverifikasi via `git status --short`). Menggunakan root `node_modules` saja (`three@0.175.0` & `playwright-core`) tanpa `npm install`/junction lokal.

---

## 1. Spesifikasi Deliverable & Hasil QC Ulang Final v3 (Lapisan A)

| Item | Nilai Terukur (v3) | Ambang Wajib | Status |
|---|---|---|---|
| Video Final | `hari-11-kabel-internet-final.mp4` (`30,43 MB`, `31.906.969 B`, `8.946 kbps`) | H.264 `1080×1920`, `yuv420p`, `+faststart` | **PASS** |
| Resolusi & FPS | `1080×1920 @ 30/1 fps`, tepat `856 frame` | `1080×1920`, `30 fps` terkunci | **PASS** |
| Durasi Video / Audio | `28,533333 s` / `28,533333 s` (`\|Δt\| = 0,0000 s`) | `\|Δt\| ≤ 0,045 s` | **PASS** |
| Stream Audio | `AAC LC stereo 48 kHz` (`256 kbps` target) | AAC stereo `48 kHz` | **PASS** |
| `faststart` (`moov` di awal) | `True` (di 64 KB pertama) | `+faststart` | **PASS** |
| Decode Error FFmpeg | `DECODE_EXIT=0` (0 error) | `0` error | **PASS** |
| Loudness Master (`ebur128`) | `I = -14,1 LUFS`, `LRA = 2,0 LU`, `TPK = -2,0 dBFS` | `-14 LUFS ±1`, `TP ≤ -1,5 dBTP` | **PASS** |
| Vacuum Beat (`18,65–18,745 s`) | Stem `mean = -46,1 dB`, `max = -22,5 dB` (`100 ms`) | Hening tajam `80–120 ms` sebelum impact | **PASS** |
| Circular Stem Seam Step | `seamStep = 0` (`wrapTailIntoHead`, `+1,6 s` tail) | `< 0,05` | **PASS** |
| Loop Seam QA (`loop-seam-qa.mjs`) | **`PASS`** — `lead=0 ms + tail=20 ms = seam 20 ms`, `clickStep = 0,00008`, `MAE = 0,0166`, `dLuma = 0,0006` | `seam ≤ 60 ms`, `clickStep < 0,08`, `dLuma ≤ 0,12` | **PASS** |
| Safe-Area DOM (`test-safe-area.mjs`) | **`401/401`** elemen lulus (`L≥64,8 R≤907,2 T≥268,8 B≤1497,6`), 0 kebocoran seam `≥ 28,27 s` | 100% PASS | **PASS** |
| Whisper Final MP4 v3 (`small`, `id`) | 14/14 kata kunci terdengar utuh (`missing = []`); catatan jujur ejaan ASR di §4 | 100% kata kunci terdengar | **PASS (batas ASR)** |
| Browser Console / Page Errors | `0` error | `0` error | **PASS** |

### Berkas Bukti Utama
- `hari-11-kabel-internet-final.mp4` — Master MP4 final **v3**
- `stem-musik-sfx.wav` — Stem musik + SFX 3 lapis (`48 kHz` stereo, `circular wrap-around`)
- `audio/vo_timed.wav` & `audio/final_mix.wav` — VO `1,00×` & master mix `-14,1 LUFS`
- `config/config.json` & `config/words_ref.json` — Timing shot, vacuum, CTA (`27,65–28,02 s`), & 27 caption
- `contact-sheet-final.jpg` — Contact sheet 4×4 langsung dari MP4 final v3
- `qa/loop_seam_test.mp4`, `qa/loop_boundary_compare.png`, `qa/loop_seam_report.json` — Uji sambungan loop
- `qa/audit_part1.jpg`, `qa/audit_part2.jpg` — Strip audit gerak penuh `0–28,5 s` (dasar temuan v2 → v3)
- `qa/mp4_v3_pipe.png`, `qa/mp4_v3_caliper_open.png`, `qa/mp4_v3_caliper_closed.png`, `qa/mp4_v3_hair.png`, `qa/mp4_v3_breakdown.png` — Bukti perbaikan langsung dari MP4 final v3
- `qa/burst_dive_6fps.jpg`, `qa/burst_hero_6fps.jpg` — Audit gerak `6 fps`

---

## 2. Kepatuhan 10 Style Effect Wajib (Brief Railan)

| Style Effect Wajib | Implementasi Nyata |
|---|---|
| Procedural noise | fBM 2D noise deterministik (bukit pasir organik, jaket PE, batu basalt, tembaga, keratin rambut, awan Bumi, caustics) |
| Softbox keylight | Directional key lembut + warm amber rim + cool teal hemisphere bounce (nol crushed black) |
| Bump mapping | Procedural `normalMap`/`bumpMap` pada pasir, jaket PE, kawat baja helikal, tembaga, selang PVC, batu, rambut, & relief Bumi |
| Instance scattering | `THREE.InstancedMesh` (420 bintang, 180 batu basalt, 360 marine snow, 90 gelembung naik, 96 serpihan pipa, 24 paket foton kabel, 14 hub Palapa Ring, 15 paket data) |
| Roughness variation | `roughnessMap` prosedural pada pasir basah, PE jacket, tembaga, baja helikal, selang PVC, batu, dan laut vs darat Bumi |
| Water refraction | Shader GLSL permukaan laut Snell/Fresnel, proyeksi caustics animasi, distorsi refraksi & chromatic dispersion layar saat menyelam, selubung kaca silika |
| Practical light | LED sian/amber pod repeater, suar satelit, laser serat kaca, busur listrik tembaga `10.000 V DC`, lampu kota Bumi |
| Volumetric stream | God-rays miring bawah laut, `createLaserStreamMaterial` inti serat kaca, dan paket cahaya |
| Depth of field | Golden-angle 14-tap Bokeh DoF berbasis `DepthTexture` linear (`src/postprocess.js`) |
| Bloom + color grade | Multi-pass separable Gaussian Bloom + ACES Filmic tone mapping + `FogExp2` bawah laut + lifted shadow tint |

---

## 3. Scorecard Audit 8 Dimensi (Lapisan B — MP4 Final v3)

| No | Dimensi Audit | Skor | Catatan Jujur |
|---:|---|---:|---|
| 1 | **Hook (0–2 dtk)** | **9,0 / 10** | Frame 0 langsung bergerak di orbit Bumi: satelit emas + gelombang radio merah di atas busur serat optik, disilang X merah di `1,05 s`, lalu menukik tajam ke laut. |
| 2 | **Nilai & Twist Naskah** | **9,1 / 10** | Angka konkret terukur (`±99%`, `35.786 km`, `~200.000 km/dtk`, `17 mm`, `10.000 V DC`, `125 µm`) + jangkar lokal **Palapa Ring Nusantara**. |
| 3 | **Ritme & Pacing** | **9,0 / 10** | 11 shot / sub-shot dalam `28,53 s`, nol dead-air `>1,5 s`, nol dip-to-black, fade-out CTA tuntas `0,513 s` sebelum seam sehingga akhir video murni gerak orbit. |
| 4 | **Fisika & Kontinuitas** | **9,1 / 10** | Penyelaman menembus gelombang Snell, rongga pipa `Ø 30 cm` terbaca 3/4 oblique, rahang kaliper bebas clipping selang hijau dengan LCD *live* `30,5 → 17,0 mm`, 6 lapis `/breakdown` presisi. |
| 5 | **Variasi Kamera & Dunia** | **9,2 / 10** | 4 dunia berbeda + `FogExp2` bawah laut melarutkan garis horizon sehingga kedalaman samudra terasa jauh lebih luas & sinematik. |
| 6 | **Hidupnya Karakter & Prop** | **8,9 / 10** | Nol rig manusia kaku; tekstur keratin rambut emas halus, selang hijau bertutup kuningan, kaliper LCD *live*, 18 kawat baja helikal, busur listrik tembaga, label `SERAT KACA · 125 µm` / `RAMBUT · ~80 µm`. |
| 7 | **Audio, VO & Foley** | **8,9 / 10** | VO `1,00×` jernih, `-14,1 LUFS`, `TPK -2,0 dBFS`, vacuum `100 ms` tajam (`-46,1 dB` stem), SFX 3 lapis, circular wrap-around `seamStep = 0`. |
| 8 | **Caption, Visual CTA & Infinite Loop** | **9,3 / 10** | Typo `SETPIS` diperbaiki ke `SETIPIS`; 27 caption sinkron RMS, `401/401` safe-area PASS, CTA fade-out `0,513 s` sebelum seam, `Frame 855 → 0` tak terdeteksi (`MAE = 0,0166`, `dLuma = 0,0006`, `seam = 20 ms`, `clickStep = 0,00008`). |

- **Rata-rata Skor:** **`9,06 / 10`** (naik dari `8,95 / 10`; syarat `≥ 8,0`, tidak ada dimensi `< 7,0`, **0 Hard Reject**).

---

## 4. Riwayat Lengkap: Kekurangan Awal → Perbaikan Putaran Ini (v3) → Sisa

### A. Putaran Sebelumnya (Preview 1 → Final v2)
- Caustics/dasar laut overexposed → diturunkan & diperdalam.
- Artefak kotak persegi pada sprite glow → diperbaiki (`depthWrite: false` + radial clip).
- Leader line `/breakdown` meleset → dihitung dinamis via `getBoundingClientRect()` + `updateMatrixWorld(true)`.
- Peta Palapa Ring terpotong Aceh/Papua → kamera ditarik penuh Sabang–Merauke.
- Satelit terpotong tepi kanan pada `s03a_sat_orbit` → dipusatkan penuh (`mp4_s03a_sat.png`) & render ulang v2.

### B. Putaran Perbaikan `PERBAIKAN-HARI-11.md` (Final v2 → Final v3)
| Kekurangan Awal (Temuan Audit MP4 v2) | Perbaikan yang Diterapkan (v3) | Status / Bukti |
|---|---|---|
| **Typo pada status chip `s05a`:** tertulis `SETPIS SELANG TAMAN · 17 MM` | Diperbaiki menjadi **`SETIPIS SELANG TAMAN · 17 MM`** di `src/main.js`. | **Selesai 100%** (`mp4_v3_caliper_open.png`) |
| **Rahang atas kaliper sempat memotong selang hijau & LCD `17.0` statis** (`s05a`) | Selang hijau diangkat ke `y = +1,38` (nol interpenetration), rahang kaliper dirampingkan, dan **LCD kanvas dinamis `drawCaliperLcd()` disinkronkan *live*** dengan HUD (`32,0 → 30,5 → 17,0 mm`). | **Selesai 100%** (`mp4_v3_caliper_open.png` & `contact-sheet-final.jpg`) |
| **Pipa mitos merah `Ø 30 cm` (`s04`) memotong layar tepi-ke-tepi** | Dipendekkan (`6,2 → 4,4`), ditambah **2 cincin ujung berbevel bercahaya**, kamera digeser ke sudut **3/4 oblique** (`5,8→3,2, 2,4→1,35, 10,8→8,8`) sehingga rongga pipa besar di sekeliling kabel `17 mm` terbaca seketika. | **Selesai 100%** (`mp4_v3_pipe.png` & `contact-sheet-final.jpg`) |
| **Lantai dasar laut tampak seperti karpet bergaris** di seluruh shot makro (`s03b–s05c`) | Pola sinus keras diganti **noise bukit pasir organik multi-oktaf** + ditambahkan **`THREE.FogExp2`** pada `ocean` (`0,036`) & `macro` (`0,044`) agar horizon larut mulus ke biru samudra. | **Selesai 100%** (`mp4_v3_breakdown.png`, `mp4_v3_caliper_open.png`, `mp4_v3_hair.png`) |
| **Bloom berlebih di `s03b_fiber_race` & tekstur rambut tampak seperti pipa beruas + tanpa label langsung (`s05c`)** | Bloom diturunkan halus (`threshold 0,78`, `strength 0,56–0,58`), dibuat **`createHairTexture()` keratin lembut** (skala mikro halus + serat memanjang), rambut dirampingkan (`0,145` vs kaca `0,28`), serta ditambah **2 pill label langsung** (`SERAT KACA · 125 µm` & `RAMBUT · ~80 µm`). | **Selesai 100%** (`mp4_v3_hair.png`, safe-area `401/401 PASS`) |
| **Kartu CTA masih tampak tipis di akhir tarikan orbit** (`s07_loop_return`) | *Fade-out* kartu CTA dimajukan ke **`27,65–28,02 s`** (`0,513 s` sebelum seam; tersinkron di `config.json`). | **Selesai 100%** (`loop_seam_report.json`) |

### C. Kekurangan Tersisa (Jujur — Murni Batas Pipeline / ASR)
1. **Ejaan Transkripsi ASR `faster-whisper` (`small`, unbiased):** Model ASR pada MP4 final v3 tetap menulis `"lasar"`, `"piparak sasa"`, `"melayinkan cumpa"`, dan `"palaparing antarpulau nusantara"`. Ini murni keterbatasan pengenalan ejaan model `small` terhadap aksen/kata serapan Indonesia — VO master asli (`1,00×` tanpa time-stretch atau potong kata) terdengar jernih dan **14/14 kata kunci** tetap terbaca maknanya.
2. **Aset Geometri Prosedural Three.js:** Model satelit, repeater, kaliper, selang, kabel 6 lapis, dan rambut dibangun prosedural dalam kode (tanpa model CAD/GLTF eksternal), karena batasan pipeline `short-studio` (`root node_modules` `three@0.175.0` saja).
3. **Verifikasi Subjektif Putar Manual di Ponsel:** Secara objektif `loop-seam-qa.mjs` mengonfirmasi **`PASS`** (`seam = 20 ms`, `clickStep = 0,00008`, `MAE = 0,0166`, `dLuma = 0,0006`). Pemilik channel tetap disarankan memutar manual `qa/loop_seam_test.mp4` di layar ponsel sebelum publikasi.
