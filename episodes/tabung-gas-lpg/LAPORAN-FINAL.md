# LAPORAN FINAL — `tabung-gas-lpg`

- **Tanggal Selesai:** 31 Desember 2026
- **Topik:** *Kenapa "Tabung LPG 3 Kg Meledak" Jarang Tabungnya yang Pecah?* (`SCRIPT #13` / Hari 12)
- **Berkas Final:** `episodes/tabung-gas-lpg/tabung-gas-lpg-final.mp4`
- **Pola Loop:** `Diegetic Cycle` (100% True Infinite Loop, *Visual CTA Card* fade-out `≥ 0,247 s` sebelum seam)
- **Sumber VO:** `episodes/vo-baru-tabung-gas-lpg.wav` (`28,895 s`, **stretch `1,00×` / nol stretch**, hanya pemangkasan jeda hening murni & penyisipan *pocket* `+0,10 s` untuk vacuum beat)

---

## 1. Verifikasi Deliverable & Teknis Otomatis (Layer A)

| Item | Target Brief / `AGENTS.md` | Hasil Aktual | Status |
|---|---|---|---|
| `tabung-gas-lpg-final.mp4` | `1080×1920`, `30 fps`, H.264 `yuv420p` `+faststart` | `1080×1920`, `30/1 fps` (`848` frame), H.264 High `yuv420p`, `11,20 Mbps`, `37,74 MB` (`39.575.856 B`) | **PASS** |
| Audio Stream | AAC stereo `48 kHz` | AAC LC `48 kHz` stereo (`1326` paket) | **PASS** |
| Durasi Video vs Audio | Terkunci `TOTAL_FRAMES / FPS` (`\|Δt\| ≤ 0,045 s`) | `video = 28,2667 s` · `audio = 28,2667 s` · `\|diff\| = 0 s` | **PASS** |
| Integrated Loudness | `-14,0 LUFS ± 1,0` | **`-14,4 LUFS`** (`LRA = 2,6 LU`) | **PASS** |
| True Peak | `≤ -1,5 dBTP` | **`-1,6 dBFS`** (final MP4 AAC) · `-1,9 dBFS` (master WAV) | **PASS** |
| Vacuum Beat (`22,73–22,84 s`) | `80–120 ms` sebelum hero impact | **`110 ms`** · `mean = -70,5 dB`, `max = -57,2 dB` di `stem-musik-sfx.wav` | **PASS** |
| Decode Check (`ffmpeg -f null -`) | `0` error | `decode_exit = 0` (`0` error) | **PASS** |
| Safe-Area Universal `9:16` | `L≥64,8 R≤907,2 T≥268,8 B≤1497,6` | **`396 / 396` state elemen PASS** (`0` pelanggaran, `0` leak caption/CTA seam `≥28,09 s`) | **PASS** |
| Whisper Final MP4 (`small`, `id`) | `100%` kata kunci terbaca benar | **`KEYWORDS_MISSING: []`** (`15/15` kata kunci terbaca; `"3"` sebagai digit) | **PASS** |
| Loop Seam QA (`loop-seam-qa.mjs`) | Seam silence `≤ 60 ms`, bebas klik, no flash | **`[PASS]`** · `lead=0 ms + tail=0 ms = seam 0 ms` · `clickStep=0,00006` · `MAE=0,013` · `dLuma=0,0085` | **PASS** |
| Artefak Wajib Folder Episode | MP4, stem, config caption, contact sheet, QA, laporan | Semua tersimpan di `episodes/tabung-gas-lpg/` | **PASS** |
| Batas Perubahan Repo | Hanya folder episode baru | Tidak menyentuh root, `src/`, `scripts/`, `docs/`, `AGENTS.md`, atau episode lain | **PASS** |

---

## 2. Daftar Berkas Output di `episodes/tabung-gas-lpg/`

- `tabung-gas-lpg-final.mp4` — Video final siap tayang (`37,74 MB`, `28,267 s`, `848` frame, Putaran Perbaikan 2)
- `stem-musik-sfx.wav` — Stem musik & SFX 3 lapis (`48 kHz` stereo, *circular wrap-around*)
- `config/config.json` & `config/words_ref.json` — Konfigurasi video, vacuum beat, dan caption 1–3 kata sinkron `±0,06 s`
- `audio/vo_timed.wav`, `audio/vo_whisper_raw.json`, `audio/vo_meta.json`, `audio/final_mix.wav`
- `contact-sheet-final.jpg` — Contact sheet `4×4` diekstrak langsung dari MP4 final
- `qa/motion_part1.jpg` & `qa/motion_part2.jpg` — Strip gerak `2,5 fps` sepanjang seluruh durasi MP4
- `qa/burst_hero_6fps.jpg` — Strip gerak `6 fps` segmen percikan saklar + hitstop + ledakan ruangan (`22,6–24,6 s`)
- `qa/loop_seam_test.mp4`, `qa/loop_boundary_compare.png`, `qa/loop_seam_report.json`
- `index.html`, `src/main.js`, `src/models.js`, `src/shots.js`, `src/textures.js`, `src/styles.css`
- `scripts/prepare-vo.py`, `scripts/generate-audio.mjs`, `scripts/serve.mjs`, `scripts/test-safe-area.mjs`, `scripts/render.mjs`
- `fonts/` — Font lokal (`Montserrat`, `Inter Tight`, `Inter`, `JetBrains Mono`)

---

## 3. Verifikasi 10 Style Effect Wajib (Railan)

1. **Procedural Noise:** fBM/value-noise prosedural di `src/textures.js` untuk dinding plester, lantai keramik teraso, kayu kabinet, permukaan *orange-peel* enamel hijau tabung LPG, meja teraso, *scorch decal*, serta shader GLSL fBM untuk aliran gas & kubah pembakaran.
2. **Softbox Keylight:** Peta lingkungan `PMREMGenerator.fromScene` dengan panel softbox hangat utama, panel jendela sejuk, strip rim belakang, dan pantulan lantai terakota + `DirectionalLight` `PCFSoftShadowMap` `2048×2048`.
3. **Bump Mapping:** `bumpMap` aktif pada keramik lantai (nat cekung), *subway backsplash*, dinding plester, kayu kabinet, meja teraso, baja sikat kompor/panci, selang karet oranye anyaman, dan bodi baja tabung LPG (termasuk jalur las horizontal).
4. **Instance Scattering:** 4 pool `InstancedMesh` — `240` kepulan uap gas LPG berat di lantai, `95` partikel debu cahaya jendela, `130` percikan bara/api bergravitasi pascaledakan, dan `110` serpihan jelaga/keramik di lantai.
5. **Roughness Variation:** `roughnessMap` khusus pada lantai, *backsplash*, plester, kayu, meja teraso, baja sikat kompor, dan cat tabung LPG (area aus *matte* di bibir bawah/las vs enamel mengilap di bodi).
6. **Water Refraction:** `MeshPhysicalMaterial` (`transmission`, `ior: 1,333` air / `1,50` kaca) pada teko kaca berisi air dan gelas minum di atas meja dapur, daun kaca jendela dapur, dan lensa kaca manometer regulator.
7. **Practical Light:** Lampu gantung dapur hangat, strip LED bawah kabinet, kilat busur listrik saklar lampu, dan cahaya jingga kubah pembakaran yang memantul di keramik, baja, dan kaca air.
8. **Volumetric Stream:** Shader GLSL kabut gas berat sian–ungu turun dari *nozzle* regulator menuju lantai dapur tertutup + dua lapis genangan gas lantai + berkas sinar matahari pagi diagonal (*volumetric sunbeam*) dari jendela.
9. **Depth of Field:** `BokehPass` terintegrasi di `EffectComposer` dengan *focus distance* & *aperture* dinamis per shot.
10. **Bloom + Color Grade:** `UnrealBloomPass` lembut (`strength 0,22`, `threshold 0,92`) + `ColorGradeShader` khusus (bayangan *cool slate* lembut, highlight hangat, saturasi `1,15`, vinyet ringan, *film grain* halus — **tanpa crushed black**).

---

## 4. Evaluasi Jujur: Kekurangan Awal → Perbaikan → Sisa Minor

### A. Kekurangan Awal yang Ditemukan di Preview V1 & V2 → Perbaikan
1. **Exposure V1 terlalu terang / *washed-out*:** Pencahayaan awal terlalu tinggi + warna dinding/lantai terlalu pucat membuat kontras datar. → *Diperbaiki:* Dinding diperdalam ke *muted taupe*, lantai ke *slate-charcoal checker*, kayu ke *roasted walnut*, dan `toneMappingExposure` diturunkan `1,14 → 0,88` dengan rig lampu seimbang.
2. **Teks `"LPG 3 KG"` terbalik di interior X-Ray V1:** `shellCut` memakai `DoubleSide` sehingga teks depan terlihat terbalik dari sisi dalam. → *Diperbaiki:* Dipisah menjadi `shellCut` (`FrontSide`) dan `innerWall` baja gelap pekat (`BackSide`) sehingga ilusi ketebalan baja `~2 mm` bersih dan tajam.
3. **Aliran gas V1/V2 terlihat seperti pipa kaku & terlalu pekat:** `TubeGeometry` memakai fade pada `vUv.y` alih-alih panjang sumbu + Fresnel luar. → *Diperbaiki:* Diubah ke fade `vUv.x` + *soft-core normal falloff* + puff lebih kecil (`0,22 m`, opacity `0,24`), menghasilkan aliran kabut sian–ungu lembut yang menuruni tabung mengikuti gravitasi.
4. **Kilat saklar V1/V2 *blow-out* putih & panel pembatas `alcoveEnd` menutup jalur pandang ledakan:** `switchArcLight 22` memutihkan seluruh frame, partikel bara terlalu tebal, dan papan vertikal kanan menghalangi visual antara tabung dan saklar. → *Diperbaiki:* Lampu sekitar diredupkan sesaat saat vacuum/spark, `switchArcLight` diturunkan ke `0,85–1,75`, partikel bara diperhalus (`0,0055×0,036`), dan `alcoveEnd` diperkecil menjadi penyangga belakang sehingga tabung hijau utuh & kubah api lantai terlihat jernih sekaligus.
5. **Satu tile hitam parsial pada preview V2 (`Still 02`):** Glit *tile swap* WebGL D3D11 saat `captureScreenshot`. → *Diperbaiki:* Ditambahkan `gl.finish()` tepat setelah `composer.render()`; `0` tile hitam pada preview V3 maupun seluruh `848` frame MP4 final.
6. **Overlap `loop-cta-card` terhadap tabung hijau di V1:** Posisi `top: 1010px` menutupi bodi tabung. → *Diperbaiki:* Dipindah ke ruang dinding bersih `top: 444px` di atas tabung.
7. **Kualitas *framing* establishing V1 memotong teko kaca & kompor:** Kamera terlalu dekat/tinggi. → *Diperbaiki:* Ditarik ke `pz = 1,82` sehingga jendela, lampu gantung, kompor + panci, teko & gelas air refraktif, dan tabung LPG di kolong bawah terlihat utuh.
8. **Vacuum beat V1 menyisakan `-25,8 dB` di 5 ms ujung:** Ramp-up terlalu dini. → *Diperbaiki:* `fo` digeser `+8 ms`, menghasilkan **`mean = -70,5 dB`, `max = -57,2 dB`** penuh sepanjang `110 ms`.
9. **Seam silence VO awal `0,077 s` (> `60 ms`):** `tail` tersisa `0,067 s`. → *Diperbaiki:* Pemangkasan hening murni di jeda alami mengunci total `848` frame (`28,2667 s`) dengan `lead 10 ms + tail 37 ms = 47 ms` pada WAV (`0 ms` di pemeriksaan RMS akhir MP4).

### B. Putaran Perbaikan (`episodes/PERBAIKAN-TABUNG-GAS.md`) — 4 Temuan Awal → Perbaikan → Verifikasi
1. **Kedip `#micro-note` di batas loop (`Frame 847 → 0`):** Sebelumnya `#micro-note` disembunyikan pada `t ≥ 28,08 s` sehingga muncul kembali di `Frame 0`. → *Diperbaiki:* Dibuat konstan `opacity: 0,84` di seluruh `848` frame. *Hasil:* `loop_boundary_compare.png` identik mulus tanpa kedip (`MAE` turun **`0,0156 → 0,0130`**).
2. **Partikel debu bokeh dekat lensa di `Frame 847`:** Sebelumnya satu partikel debu krem melintas terlalu dekat kamera dan berubah menjadi lingkaran bokeh besar di kiri bawah. → *Diperbaiki:* Pool debu dibatasi di belakang `z ≤ -0,36` + *near-camera cull* (`< 0,95 m` menyusut halus ke `0`). *Hasil:* `0` bola bokeh liar di batas loop maupun sepanjang film.
3. **Overlap caption `"BAJANYA PECAH SENDIRI"` dengan sablon `"UJI PECAH > 108 BAR"` pada `S1c_MythSteel` (`4,8–6,6 s`):** → *Diperbaiki:* Kamera `S1c_MythSteel` dimundurkan (`rad 0,84 → 1,16`) dan `lookAt.y` diturunkan (`0,24 → 0,10`, `FOV 41`). *Hasil:* Di `qa/motion_part1.jpg` baris 3 seluruh sablon tabung bersih di atas kotak caption.
4. **Kubah api *stylized* satu bola dengan tepi geometris halus:** → *Diperbaiki:* Diganti menjadi **gelombang pembakaran turbulen 3 lobus (`fbm` 4-oktaf + *vertex displacement* + *soft core falloff*)** bergulir rendah di lantai dapur. *Hasil:* Di `qa/burst_hero_6fps.jpg` tidak ada lagi tepi bulat kaku, percikan bara tetap tajam, dan tabung hijau utuh terlihat jelas. Selain itu *fade* caption dirapatkan (`0,06/0,08 s → 0,045/0,045 s`) agar transisi `"RUANGAN LANGSUNG"` → `"MELEDAK!"` makin tajam.

### C. Sisa Kekurangan Minor (Jujur & Tercatat)
1. **Gelombang api tetap bergaya *stylized* aman (non-fotorealistik):** Sengaja dipertahankan demi keamanan kebijakan platform (tanpa korban/kekerasan) serta keterbacaan visual bahwa tabung baja tetap utuh di tengah kilat api.
2. **Sedikit variasi warna sesaat saat `bloom` di puncak busur listrik saklar (`22,92 s`):** Sengaja diberi kontras dramatis tinggi agar kilat saklar menonjol sekejap sesudah *vacuum beat* `110 ms` (`-70,5 dB`).
3. **Sablon bodi saat *motion-blur*/transisi cepat `S1b → S1c`:** Hanya terjadi pada 1 frame *whip* `0,08 s` sebagai bagian dari efek *whip-pan*.

---

## 5. Scorecard Audit 8 Dimensi (Layer B — Inspeksi Video Final MP4 Putaran Perbaikan)

Dasar audit: inspeksi langsung `qa/motion_part1.jpg` (`2,5 fps`), `qa/burst_hero_6fps.jpg` (`6 fps`), `qa/loop_boundary_compare.png`, `qa/stills/05_myth_steel.png`, `qa/stills/14_hero_blast.png`, `qa/stills/16_loop_end.png`, serta seluruh metrik `ffprobe`, `ebur128`, `loop-seam-qa.mjs`, dan `faster-whisper`.

| No | Dimensi Audit | Skor | Catatan Evaluasi Jujur |
|---|---|---:|---|
| 1 | **Hook (0–2 dtk)** | **9,0 / 10** | Frame 0 langsung bergerak mendekati paradoks tabung hijau utuh di dapur berdebu dengan halo sian + `"TABUNG GAS JARANG MELEDAK!"` tegas dalam `1,6 s`. |
| 2 | **Nilai & Twist Naskah** | **9,2 / 10** | *Myth-buster* kuat berbasis data **SNI 1452 (`8 bar` vs `108 bar`, `>13×`)**, massa jenis LPG (`1,5–2×` udara), zona `LEL–UEL 1,8%–9,5%`, plus pesan pencegahan jelas. |
| 3 | **Ritme & Pacing** | **9,0 / 10** | Seluruh shot berubah setiap `1,4–2,8 s` dengan aksi visual `≤ 1,5 s`, `0` *dip-to-black*, semua jeda alami rapat (`≤ 0,46 s`), dan seam audio `0 ms`. |
| 4 | **Fisika & Kontinuitas** | **9,0 / 10** | Gas bocor mengalir **turun** sesuai gravitasi, selang menempel presisi regulator→kompor, bara mengikuti parabola gravitasi, dan api turbulen 3 lobus bergulir rendah di lantai meninggalkan tabung utuh. |
| 5 | **Variasi Kamera & Dunia** | **9,3 / 10** | 8 variasi framing/sudut, framing `S1c` kini bersih, refraksi air/kaca nyata, dan 10 style effect aktif penuh tanpa *crushed black* maupun bola bokeh liar. |
| 6 | **Hidupnya Aset & Prop** | **8,7 / 10** | Tanpa rig manusia kaku; kehidupan hadir dari kilau air kaca, debu terkendali di berkas jendela, pintu kabinet miring, panci bergeser, jendela terbuka untuk ventilasi, dan kilat saklar realistis. |
| 7 | **Audio, VO & Foley** | **9,0 / 10** | VO `1,00×` jernih (`100%` kata kunci lolos Whisper), vacuum beat `110 ms` sangat sunyi (`-70,5 dB`), *desis* gas + klik saklar + percikan busur + *whoomp* ledakan 3 lapis, mastering `-14,4 LUFS`, `TP -1,6 dBFS`, circular wrap-around tanpa klik. |
| 8 | **Caption, Visual CTA & Loop** | **9,2 / 10** | `396/396` safe-area PASS, **nol overlap** caption di `S1c`, handoff caption `0,045 s` tajam, Visual CTA bersih di atas tabung (fade-out `0,247 s` sebelum seam), `#micro-note` konstan tanpa kedip, `MAE=0,0130`, `dLuma=0,0085`. |

- **Rata-rata Skor:** **`9,05 / 10`** *(naik dari `8,91 / 10`)* — ambang minimal `≥ 8,0 / 10`, nol dimensi `< 7,0`, nol pelanggaran Hard Reject.

---

## 6. Paket Upload & Sumber Fakta

- **Judul Shorts (≤60 char):** `"Tabung Gas Meledak"? Jarang Tabungnya yang Pecah!`
- **Deskripsi:** `Menurut standar SNI 1452, tabung baja LPG 3 kg diuji pecah minimal 110 kg/cm² (~108 bar), lebih dari 13× tekanan kerja normal (~8 bar). Biang ledakan dapur biasanya gas bocor dari selang/regulator yang lebih berat dari udara dan mengendap di lantai tertutup hingga mencapai zona 1,8%–9,5%. Selalu cek selang/regulator, buka ventilasi, dan jauhkan tabung dari api atau panas ekstrem. Sumber: BSN SNI 1452; OSHA Flammable Limits (Propane/Butane). #edukasi #sains #dapur #lpg`
- **Pinned Comment:** `Kalau cium bau gas di dapur, aturan emasnya: JANGAN pencet sakelar lampu — buka pintu/jendela dan lepas regulator! Langkah pertamamu biasanya apa?`
