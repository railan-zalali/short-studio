# LAPORAN FINAL — Hari 1: Layar HP Tahan Palu, Kok Pecah Jatuh Setinggi Lutut? (VO Baru + True Infinite Loop v3 — Revisi Perbaikan)

> Status: **FINAL & TERVERIFIKASI (Revisi `PERBAIKAN-HARI-01.md` selesai)** — `hari-01-layar-hp-final.mp4` · **16,84 MB** · `1080×1920` · `30 fps` · `26,900 dtk` / `807` frame
> Folder terisolasi: `episodes/hari-01-layar-hp/` (MP4 lama `hari-01-layar-hp.mp4` dan `hari-01-layar-hp-vo.mp4` **tidak ditimpa**; nol perubahan pada root / `src/` / `scripts/` / `docs/` / `AGENTS.md` / episode lain; nol package baru dipasang; nol upload).

---

## 1. Deliverable Final

| File | Fungsi | Ukuran / Keterangan |
|---|---|---|
| `hari-01-layar-hp-final.mp4` | Video final siap tayang (VO baru 1,00× + True Infinite Loop + perbaikan `PERBAIKAN-HARI-01.md`) | **16,84 MB** (`17.655.760` byte) · `1080×1920` · `30 fps` · `26,900 dtk` |
| `stem-musik-sfx-final.wav` | Stem musik + foley 4 lapis terpisah (tanpa VO, circular wrap-around) | **4,93 MB** · `48 kHz` stereo PCM 16-bit · `-14,0 LUFS`, `TP <= -2,2 dBTP` |
| `audio/vo_timed.wav` | VO baru `vo-baru-hari-01-layar-hp.wav` (`1,00×`, tanpa time-stretch, tanpa potong jeda internal) | `48 kHz` mono PCM 16-bit · `26,9000 dtk` (trim *digital zero* awal `0,052 s` & akhir `0,131 s`) |
| `audio/mix-final.wav` | Mix final (VO +7,50 dB di atas musik ducked + SFX + 8 ms micro-fade) | **4,93 MB** · `48 kHz` stereo PCM 16-bit |
| `audio/vo_words_raw.json` & `audio/vo_meta.json` | Timestamp `faster-whisper (small, id)` + koreksi onset/offset RMS `-42 dB` | `70` kata, `0` kata kunci hilang |
| `config/config.json` & `config/words_ref.json` | Konfigurasi `v3.0` (`short-studio.words_ref.v2`, 14 beat, loop `diegetic_cycle`, 33 caption) | `cornerHookHit = 1,55 s`, `cornerHookHitstopEnd = 1,63 s` |
| `contact-sheet-final.jpg` | Contact sheet 4×4 keyframe langsung dari `hari-01-layar-hp-final.mp4` terbaru | 16 keyframe |
| `qa/loop_seam_test.mp4` | Klip uji loop nyata (`2,5 s` akhir + `2,5 s` awal diulang `2×`) | Hasil `scripts/loop-seam-qa.mjs` |
| `qa/loop_boundary_compare.png` | Perbandingan *side-by-side* `Frame 806` (kiri) vs `Frame 0` (kanan) | `MAE = 0,0194`, `dLuma = 0,0006` |
| `qa/loop_seam_report.json` | Laporan JSON resmi gerbang QA loop | Status: **`PASS`** |
| `qa/strip_hook_6fps.jpg`, `qa/strip_cta_sep_4fps.jpg`, `qa/strip_loop_tail_6fps.jpg` | Strip audit gerak rapat pasca-perbaikan | Inspeksi Lapisan B |

---

## 2. Alur Kekurangan Awal → Perbaikan → Status

### A. Revisi `PERBAIKAN-HARI-01.md` (Putaran Terakhir)

| No | Kekurangan Awal (`LAPORAN-FINAL.md` §5) | Perbaikan yang Diterapkan | Hasil Verifikasi |
|---|---|---|---|
| 1 | *Transient* `cornerHookHit` di `1,58 s` menyentuh konsonan awal `"lutut"` (`1,60 s`) sehingga Whisper MP4 membaca `"nutut"`. | `cornerHookHit` digeser **30 ms lebih awal** ke **`1,55 s`** (`cornerHookHitstopEnd = 1,63 s`, `getImpactFlash` & hitstop visual ikut disinkronkan); `air` pra-benturan berakhir tepat di `1,51 s`; `addGlassShatter` diberi parameter `decayScale = 2,8` (`sweepLen = 0,20 s`, `intensity = 0,56`) dengan *tail taper* lembut; jendela `inHero` dipersempit ke `1,52–1,585 s`. | **TERATASI:** Whisper pada **MP4 mix final** membaca **`"Tahan palu, pecah setinggi lutut."`** — **`11/11` kata kunci lolos (`MISSING: []`)**. Kedua *vacuum beat* tetap tajam (`vac_hook` `+11,6 dB` jump mix / `-28,8 dB` drop stem; `vac_breach` `+47,3 dB` jump mix). |
| 2 | Shot 10 (`t ≈ 25,3–25,5 s`): sudut bawah HP kiri terlalu dekat dengan bumper emas HP kanan saat miring berlawanan arah. | Jarak horizontal kedua HP diperlebar **`±2,48 → ±3,08`**, kemiringan Z dibalik/dilandaukan (**`±5° → ∓1,5°`** agar sudut bawah tidak saling menghadap masuk), skala HP ber-bumper diseimbangkan (**`0,87` aktif / `0,80` nonaktif** vs HP polosan `0,90 / 0,82`), dan kamera dimundurkan ringan (`z = 41,2 → 38,8`). | **TERATASI:** Terverifikasi pada `qa/strip_cta_sep_4fps.jpg` (`23,75–25,55 s`): jarak aman lebar & konsisten sepanjang seluruh siklus *tilt/bob*, layar kedua HP & Visual CTA Card bersih tanpa tumpang tindih. |

### B. Ringkasan Perbaikan Utama dari Putaran Sebelumnya (`LAPORAN.md` lama + Audit 6 fps)

1. Sinkronisasi penuh ke VO baru `SCRIPT #05` (`vo-baru-hari-01-layar-hp.wav`, `1,00×` tanpa time-stretch / potong jeda internal), hook dibalik sesuai ucapan (`"Tahan palu,"` → palu *mid-swing*; `"pecah setinggi lutut."` → sudut HP jatuh retak), 33 beat caption via `faster-whisper (small, id)` + RMS `-42 dB`.
2. True Infinite Loop (`Diegetic Cycle` 14 bar musik `~124,91 BPM`, `wrapTailIntoHead`, `afade` `8 ms` pasca-`loudnorm`+`alimiter` → `clickStep = 0,00739`), Visual CTA Card selesai *fade-out* `0,20 s` sebelum seam bersama caption akhir.
3. Retak penampang Shot 8 ditingkatkan ke **3D jagged ribbon crack meshes** + 16 serpihan cyan `K⁺` + *shock ring* dimajukan ke `z = 2,38` (bebas terpotong slab); Shot 4 memakai tekstur denim twill prosedural + jahitan ganda + sneaker berpahat; pasir kuarsa Shot 7B/8 diubah ke kristal asimetris berfaset; *wind-up* palu Shot 11 tetap utuh di dalam frame; foley kaca 4 lapis (resonator 12 mode + 96 micro-pings + *early reflections*).

---

## 3. Hasil Verifikasi Teknis (Lapisan A — Terukur Langsung)

| Parameter | Target Standar | Hasil Aktual Final | Status |
|---|---|---|---|
| Resolusi & Rasio | `1080×1920` (9:16) | `1080×1920` | PASS |
| Frame Rate & Frame Count | `30 fps` terkunci | `30/1` (`avg_frame_rate=30/1`), `807` frame | PASS |
| Codec Video | H.264 `yuv420p` | `h264 High`, `yuv420p`, `4,99 Mbps` | PASS |
| `+faststart` | `moov` sebelum `mdat` | `ftyp@0, moov@32, free@30373, mdat@30381` | PASS |
| Codec Audio | AAC stereo `48 kHz` | `aac LC`, `48000 Hz`, `2 ch`, `256 kbps` | PASS |
| Durasi Video vs Audio | `|Δt| ≤ 0,045 s` | `26,900000 s` vs `26,900000 s` (`|Δt| = 0,0000 s`) | PASS |
| Loudness Integrated | `-14 LUFS (±1 LU)` | **`-14,33 LUFS`**, `LRA 1,10 LU` | PASS |
| True Peak | `≤ -1,5 dBTP` | **`-1,99 dBTP`** | PASS |
| Decode Check | `0` error | `ffmpeg -v error -f null -` → exit `0` | PASS |
| Safe-Area DOM | `L≥6% R≤84% T≥14% B≤78%` | **`180/180`** status elemen PASS (termasuk Visual CTA Card & tail bersih `t ≥ 26,80 s`) | PASS |
| Console / Page Error | `0` error | `0` error | PASS |
| Loop Seam Silence | `≤ 60 ms` | **`0 ms`** (mix) · `30 ms` (VO bersih: `10 ms` lead + `10 ms` tail @ `-42 dB`) | PASS |
| Loop Audio Click Step | `< 0,08` | **`0,00739`** (raw stem: `0,000000`) | PASS |
| Loop Visual Boundary | `Frame 806 → 0` mulus | **`MAE = 0,0194`**, **`dLuma = 0,0006`** | PASS |
| VO-over-Music SNR | `+6 s.d. +9 dB` | **`+7,50 dB`** | PASS |
| Vacuum 1 (`0,27–0,36 s`) | Drop `90 ms` pra-palu | `-15,5 dB → -25,2 dB → -13,6 dB` (`+11,6 dB` jump; stem `-28,8 dB` drop) | PASS |
| Vacuum 2 (`16,54–16,64 s`) | Drop `100 ms` pra-jebol | `-23,8 dB → -57,2 dB → -9,9 dB` (**`+47,3 dB` jump**) | PASS |
| Whisper Keyword (MP4 final mix) | 100% kata kunci terbaca | **`11/11` PASS (`MISSING: []`)** — `palu, lutut, layar, retak, tekanan, sudut, pasir, kuarsa, jebol, 1500, pelindung` | PASS |

---

## 4. Audit Gerak & Filmmaking (Lapisan B — Scorecard 8 Dimensi)

Inspeksi dilakukan langsung pada `contact-sheet-final.jpg` terbaru, `qa/loop_boundary_compare.png`, `qa/strip_hook_6fps.jpg`, `qa/strip_cta_sep_4fps.jpg`, dan `qa/strip_loop_tail_6fps.jpg`.

| No | Dimensi Audit | Skor | Catatan Evaluasi Jujur |
|---|---|---:|---|
| 1 | **Hook (0–2 dtk)** | **9,5 / 10** | Frame 0 langsung menampilkan palu *mid-swing* (`v ≠ 0`) → vacuum `90 ms` → hitstop pantulan tepat di `"palu,"` (`0,36 s`) → whip-cut sudut HP jatuh retak bersih di `1,55 s` tepat sebelum onset `"lutut."` (`1,60 s`), bebas *masking* vokal. |
| 2 | **Nilai & Twist Naskah** | **9,2 / 10** | Kulit tegangan tekan `K⁺` vs inti tarik internal, sudut tipis & pasir kuarsa Mohs `7`, kecepatan rambat retak `1.500 m/dtk` (`4,4×` suara, `15 cm ≈ 100 µs`). |
| 3 | **Ritme & Pacing** | **8,7 / 10** | 14 beat/shot bervariasi, `0` *dip-to-black*, transisi whip ≤ `0,14 s`, jeda alami master VO diisi *riser*/shimmer & kamera aktif. |
| 4 | **Fisika & Kontinuitas** | **9,2 / 10** | Nol *hard-reject*: retak radial dari sudut kontak, 32 serpihan kaca CoM memantul di keramik, shock ring Shot 8 di depan slab kaca, kepala palu Shot 11 utuh di frame, **jarak dua HP Shot 10 lega di sepanjang kemiringan**. |
| 5 | **Variasi Kamera & Dunia** | **9,2 / 10** | 7 bahasa kamera: 3/4 bench palu, ECU corner drop, follow-cam lutut (denim + sneaker), `/breakdown` 6 layer, laser cross-section + indenter, kristal kuarsa mikro, `/graph` `1.500 M/DTK`, dual compare & siklus diegetik. |
| 6 | **Hidupnya Karakter & Prop** | **8,5 / 10** | Tanpa rig manusia kapsul kaku; denim twill/sneaker Shot 4 hidup; antisipasi *wind-up* palu + hitstop + follow-through solid. |
| 7 | **Audio, VO & Foley** | **8,8 / 10** | Naik dari `8,4 → 8,8`: VO asli `1,00×` natural (+7,5 dB di atas musik), **`11/11` kata kunci lolos Whisper pada MP4 mix**, 2 vacuum beat tajam (`+47,3 dB` breach), circular wrap-around (`clickStep 0,00739`). Masih dibatasi jujur karena foley kaca prosedural. |
| 8 | **Caption, Visual CTA & Infinite Loop** | **9,5 / 10** | Sync kata akurat `faster-whisper + RMS -42 dB`, highlight warna semantik, Visual CTA Card halus di area aman tanpa menutupi HP, jarak dua HP bersih, *fade-out* tuntas `0,20 s` sebelum seam, **`Frame 806 → Frame 0` mulus (`MAE 0,0194`, `dLuma 0,0006`, `seam 0 ms`)**. |

**Rata-rata Skor: `9,08 / 10` (terendah `8,5 / 10`, nol pelanggaran Hard Reject) → FINAL & LAYAK TAYANG.**

---

## 5. Catatan Jujur Sisa Keterbatasan (Batasan Pipeline / Sumber)

1. **Foley kaca masih prosedural:** Tidak memakai sample rekaman WAV kaca pecah asli karena `assets/foley/` belum tersedia di repo; kualitas sudah dioptimalkan dengan bank resonator 12 mode aluminosilikat + 96 micro-pings + *early reflections*.
2. **Ejaan minor ASR otomatis pada kata non-kunci:** Whisper menulis `"seperpadat"` / `"dibisnya"` / `"kacah"` akibat artikulasi natural cepat dari VO sumber master; teks caption layar sudah memakai ejaan baku yang tepat (`SUPER PADAT`, `TIPISNYA`, `KACA`).
3. **Uji dengar/tonton manual:** Klip `qa/loop_seam_test.mp4` sudah lulus seluruh metrik objektif; tetap disarankan diputar sekali di speaker HP sebelum upload.
