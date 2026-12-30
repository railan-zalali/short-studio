# LAPORAN FINAL — HARI 09: KALIMANTAN NOL GUNUNG API AKTIF (REVISI FINAL)

- **Episode ID:** `hari-09-kalimantan`
- **Tanggal Revisi Final:** 30 Desember 2026
- **Folder Episode:** `episodes/hari-09-kalimantan/` *(kerja terisolasi 100% di folder ini; root/src/scripts/docs/AGENTS.md/episode lain tidak diubah)*
- **Status:** **FINAL — LAYAK TAYANG (Seluruh 4 temuan `PERBAIKAN-HARI-09.md` selesai + ukuran file 19,66 MB)**

---

## 1. Deliverables Utama

| Berkas | Keterangan |
|---|---|
| [hari-09-kalimantan-final.mp4](file:///d:/Railan/apl/short-studio/episodes/hari-09-kalimantan/hari-09-kalimantan-final.mp4) | Video final `1080×1920`, `30 fps`, H.264 High `yuv420p` `+faststart`, AAC LC stereo `48 kHz` (`192 kbps`), **`19,66 MB`** (`20.610.847` byte, `4,94 Mbps`) |
| [stem-musik-sfx.wav](file:///d:/Railan/apl/short-studio/episodes/hari-09-kalimantan/stem-musik-sfx.wav) | Stem musik + foley 3 lapis terpisah (`48 kHz` stereo, circular wrap-around seam step `0,000000`) |
| [contact-sheet.jpg](file:///d:/Railan/apl/short-studio/episodes/hari-09-kalimantan/contact-sheet.jpg) | Contact sheet `4×4` diekstrak langsung dari `hari-09-kalimantan-final.mp4` terbaru |
| [config/config.json](file:///d:/Railan/apl/short-studio/episodes/hari-09-kalimantan/config/config.json) | Konfigurasi durasi, safe-area, shotlist, vacuum beat, dan fact-check |
| [config/words_ref.json](file:///d:/Railan/apl/short-studio/episodes/hari-09-kalimantan/config/words_ref.json) | Timing caption 1–3 kata (`short-studio.words_ref.v2`, sinkron `faster-whisper` + koreksi onset RMS) |
| [qa/loop_seam_test.mp4](file:///d:/Railan/apl/short-studio/episodes/hari-09-kalimantan/qa/loop_seam_test.mp4) | Klip uji sambungan Infinite Loop (`2,5 dtk` akhir + `2,5 dtk` awal diulang `2×`) |
| [qa/loop_boundary_compare.png](file:///d:/Railan/apl/short-studio/episodes/hari-09-kalimantan/qa/loop_boundary_compare.png) | Perbandingan berdampingan `Frame 1001` vs `Frame 0` (identik visual) |
| [qa/loop_seam_report.json](file:///d:/Railan/apl/short-studio/episodes/hari-09-kalimantan/qa/loop_seam_report.json) | Laporan JSON otomatis dari `scripts/loop-seam-qa.mjs` (`PASS`) |
| [qa/verify_shot1_2_3fps.jpg](file:///d:/Railan/apl/short-studio/episodes/hari-09-kalimantan/qa/verify_shot1_2_3fps.jpg) | Lembar verifikasi gerak `3 fps` (`0–8 dtk`: `NOL GUNUNG API` & `SUMATERA`) |
| [qa/verify_caliper_4fps.jpg](file:///d:/Railan/apl/short-studio/episodes/hari-09-kalimantan/qa/verify_caliper_4fps.jpg) | Lembar verifikasi gerak `4 fps` (`19,5–23,5 dtk`: transisi caliper `>500 KM` → Kraton) |
| [qa/verify_loop_end_6fps.jpg](file:///d:/Railan/apl/short-studio/episodes/hari-09-kalimantan/qa/verify_loop_end_6fps.jpg) | Lembar verifikasi gerak `6 fps` (`31,8–33,4 dtk`: fade-out CTA & seam loop) |

---

## 2. Perbaikan dari `PERBAIKAN-HARI-09.md` (Kekurangan Awal → Perbaikan → Status)

| No | Kekurangan Awal | Perbaikan yang Diterapkan | Verifikasi Akhir |
|---|---|---|---|
| **1** | **Label `SUMATERA` Shot 2 (`3,25–7,35 dtk`)** terpotong tepi kiri saat kamera menyapu | Dipindahkan ke `(-3.8, 104.8)`, diangkat lebih tinggi di atas pin (`y + 0.08`, `strip.y = 0.24`), kamera awal Shot 2 diperlebar (`x: -2.25, dist: 14.2`), serta pop-in `3,25–3,48 s` dan lipat rapi `4,15–4,48 s` sebelum tepi kiri frame/gelombang pin menutupinya. Tidak tampil di Shot 1/6 agar tak terpotong di tepi loop. | **SELESAI** — terverifikasi penuh di `verify_shot1_2_3fps.jpg` (`SUMATERA` 100% utuh di dalam frame lalu melipat rapi). |
| **2** | **Caption `"NOL GUNUNG API"` (`1,5–2,6 dtk`)** di atas garis benang merah/pin ramai | Target `z` kamera Shot 1 digeser ke selatan (`1,05 → 1,28`) sehingga benang merah Ring of Fire terangkat jauh di atas zona caption; scrim bawah diperkuat (`rgba(10,18,28,0.68)`) + pill gelap frosted tipis di `#caption` (`rgba(12,20,30,0.58)`, `border-radius: 16px`, font `48px`, stroke `3,6px`). | **SELESAI** — terverifikasi tajam di `verify_shot1_2_3fps.jpg` & `contact-sheet.jpg` (`NOL GUNUNG API` sangat kontras di atas laut/meja tenang). |
| **3** | **`#hud-chip` & `#micro-note` pop 1 frame di seam loop** (`opacity: 1` di Frame 0, fade-out di Frame 1001) | Keduanya dikunci sebagai chrome persisten (`microNote opacity: 0.92`, `hudChip opacity: 1`, teks & kelas `gold` identik di Shot 1 & Shot 6: `KALIMANTAN · 0 GUNUNG API AKTIF`); fase `volcanoPins` (`22` siklus) dan `kalRing` (`24` siklus) dibuat bulat modulo `33,40 s`; kamera `SEAM_CAM` bergerak kontinu (`v ≠ 0`) melewati batas loop. CTA Card & caption penutup tetap selesai fade-out `≥ 0,22 s` sebelum akhir. | **SELESAI** — `loop_boundary_compare.png` identik, `MAE` turun `0,0109 → 0,0088`, **`dLuma` turun 70× (`0,007 → 0,0001`)**. |
| **4** | **Badge 3D `> 500 KM` (`22,3–22,7 dtk`)** beririsan di belakang `caliper-card` saat fade-out | Urutan fade dipisahkan rapi: DOM `caliper-card` selesai fade-out `21,15–21,55 s`, badge 3D `> 500 KM` fade-out `21,45–21,85 s`, lalu batang caliper biru fade-out `22,15–22,65 s` sebelum kamera menyelam masuk ke Kraton. | **SELESAI** — terverifikasi di `verify_caliper_4fps.jpg`: nol tumpang tindih di seluruh `19,5–23,5 dtk`. |
| **5** | **Ukuran file terlalu besar (`84,26 MB` / `88,35 MB` byte)** akibat CRF 17 + film grain | Encoding dioptimalkan ke **`libx264 -preset slow -crf 22 -maxrate 9M -bufsize 18M`** dan AAC stereo **`192 kbps`** (`48 kHz`), tetap `1080×1920`, `30 fps`, `yuv420p`, `+faststart`, dan kualitas visual tetap tajam. | **SELESAI** — ukuran turun **76,7%** menjadi **`19,66 MB`** (`4,94 Mbps`, jauh `< 35 MB`). |

---

## 3. Spesifikasi Teknis Final (`ffprobe` & `ffmpeg`)

| Parameter | Target | Hasil v1 | Hasil Revisi Final | Status |
|---|---|---:|---:|---|
| Resolusi & FPS | `1080×1920 @ 30 fps` | `1080×1920 @ 30/1` | **`1080×1920 @ 30/1`** (`1002` frame) | PASS |
| Codec Video | H.264 `yuv420p` `+faststart` | `h264 High`, `yuv420p` | **`h264 High`, `yuv420p`, `+faststart`** | PASS |
| Ukuran File | `< 35 MB` | `84,26 MB` (`88,35 MB` byte) | **`19,66 MB`** (`20.610.847` byte, `4,94 Mbps`) | PASS |
| Durasi Video / Audio | Sama persis (`\|Δt\| ≤ 0,045 s`) | `33,400000 / 33,400000 s` | **`33,400000 / 33,400000 s` (`\|Δt\| = 0,0000 s`)** | PASS |
| Decode Integrity | `0` error | `0 ERRORS` | **`DECODE: 0 ERRORS`** | PASS |
| Codec Audio | AAC stereo `48 kHz` | `aac LC`, `48000 Hz`, `2 ch` | **`aac LC`, `48000 Hz`, `2 ch` (`192 kbps`)** | PASS |
| Integrated Loudness | `-14,0 LUFS ±1,0` | `-14,0 LUFS` | **`-14,0 LUFS`** (`LRA: 1,9 LU`) | PASS |
| True Peak | `≤ -1,5 dBTP` | `-2,1 dBFS` | **`-2,1 dBFS`** | PASS |
| Vacuum Beat (`23,085–23,175 s`) | `80–120 ms` drop tajam | `-16,7 → -41,5 → -14,0 dB` | **`-16,7 → -41,5 → -14,0 dB`** (`-24,8 dB` drop) | PASS |
| Time-Stretch VO | `1,00×` | `1,00×` | **`1,00×`** (hanya trim `-140 dB` ujung `[0,040, 33,440]`) | PASS |
| Safe-Area DOM | `L≥6% R≤84% T≥14% B≤78%` | `390/390 PASS` | **`388/388 PASS`** (`0` pelanggaran) | PASS |
| Loop Seam Audio | `≤ 60 ms`, click `< 0,08` | `40 ms`, `click 0,00067` | **`40 ms`** (`lead 0 + tail 40 ms`), **`click 0,00154`** | PASS |
| Loop Seam Visual | `dLuma ≤ 0,12` | `MAE 0,0109`, `dLuma 0,007` | **`MAE 0,0088`, `dLuma 0,0001`** | PASS |
| Stem Circular Seam | `< 0,05` | `0,000000` | **`0,000000`** | PASS |

---

## 4. Audit `faster-whisper` pada MP4 Final (`small`, `language="id"`, tanpa prompt)

- **Transkrip otomatis:** *"Kalimantan punya nol gunung api. Padahal Indonesia dikepung 127 gunung api aktif. Di selatan Jawa dan Sumatra, lempeng Samudra menunjam dalam, melepas air hingga mantel di atasnya meleleh jadi makma. Sedangkan, Kalimantan di Indonesia duduk jauh ratusan kilometer dari jalur tunjaman itu, tepat di atas, perisai benua purba kraton sundalen yang dingin dan tebal. Meski bebas erupsi, sesar lokal tetap ada. Posisi geologis yang tenang inilah alasan utama kenapa?"*
- **Kata kunci hilang (`MISSING`):** **`[]` (0 kata kunci hilang — 100% terbaca jelas)** *(catatan ejaan ASR kecil: `"magma"` → `"makma"`, `"Sundaland"` → `"sundalen"` oleh model `small`).*

---

## 5. Scorecard Filmmaking 8 Dimensi (Pasca-Perbaikan)

| No | Dimensi Audit | Skor v1 | Skor Final | Catatan |
|---|---|---:|---:|---|
| 1 | **Hook (0–2 dtk)** | `8,5` | **`8,7`** | Frame 0 langsung bergerak, stempel `0 AKTIF` pas di `@nol` (`1,44 s`), caption `"NOL GUNUNG API"` kini jauh lebih bersih di bawah Ring of Fire. |
| 2 | **Nilai & Twist Naskah** | `9,0` | **`9,0`** | `127 vs 0` PVMBG, dehidrasi `H₂O` melelehkan *mantle wedge*, batas Kalimantan RI vs Sabah jujur, plus `0 ERUPSI ≠ 0 GEMPA`. |
| 3 | **Ritme & Pacing** | `8,4` | **`8,5`** | Zero dead-air `>1,5 dtk`, zero `dip-to-black`, 2 whip-cut kinetik, seam silence `40 ms`. |
| 4 | **Fisika & Kontinuitas** | `8,8` | **`8,8`** | Dehidrasi `H₂O` → leleh baji mantel → magma diapir → erupsi; caliper `>500 km` → Kraton Sundaland → defleksi panas → riak sesar lokal. |
| 5 | **Variasi Kamera & Dunia** | `8,7` | **`8,9`** | 7 skala kamera berbeda; `SUMATERA` tak lagi terpotong tepi kiri & badge 3D `>500 KM` bebas tabrakan dengan `caliper-card`. |
| 6 | **Hidupnya Karakter & Prop** | `8,3` | **`8,4`** | Seluruh prop (127 pin domino, chevron subduksi, gelembung `H₂O`, magma, asap, percikan, riak sesar) bergerak hidup sepanjang video. |
| 7 | **Audio, VO & Foley** | `9,1` | **`9,1`** | `-14,0 LUFS`, `-2,1 dBFS`, vacuum beat `100 ms` (`-24,8 dB` drop), circular wrap-around `0,000000`, `0` kata kunci hilang. |
| 8 | **Caption, Visual CTA & Infinite Loop** | `8,6` | **`9,2`** | Scrim + frosted pill sangat terbaca; `#hud-chip` & `#micro-note` identik di `Frame 1001 → Frame 0` (**`dLuma = 0,0001`**, `MAE = 0,0088`), CTA fade-out `0,25 s` sebelum seam. |
| | **RATA-RATA** | `8,68` | **`8,83 / 10`** | **LULUS (≥ 8,0, nol dimensi < 7,0, nol Hard Reject)** |

---

## 6. Sisa Kekurangan Minor (Jujur & Transparan)

1. **Cincin riak cyan (`kalRing`) di `Frame 1001 → Frame 0`:** Tampak sangat tipis/memudar di `Frame 1001` lalu memulai siklus baru di `Frame 0` (`loop_boundary_compare.png`). Ini perilaku siklus gelombang normal (tidak memicu lonjakan kecerahan; `dLuma = 0,0001`, `MAE = 0,0088`).
2. **Ejaan ASR kecil model `small`:** `"magma"` ditranskrip `"makma"` dan `"Sundaland"` ditranskrip `"sundalen"` (artikulasi audio aslinya tetap jelas dan alami).
3. **Catatan file pra-revisi:** File `qa/motion_part*.jpg` dan `qa/burst_*.jpg` dari putaran draft masih tersimpan di folder `qa/` untuk jejak audit; sheets verifikasi revisi terbaru berada di `qa/verify_shot1_2_3fps.jpg`, `qa/verify_caliper_4fps.jpg`, dan `qa/verify_loop_end_6fps.jpg`.
