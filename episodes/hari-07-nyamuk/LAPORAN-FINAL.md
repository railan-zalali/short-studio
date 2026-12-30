# LAPORAN PRODUKSI & AUDIT QA FINAL — HARI 7 (Tusukan Nyamuk 6 Pisau Bedah Mikro · VO Baru v3 Infinite Loop)

- **Episode:** `hari-07-nyamuk` (`SCRIPT #03` v3.0 — Jadwal Tayang Hari 7, `docs/RENCANA-14-HARI.md` & `docs/SCRIPT-VO-14-HARI.md`)
- **Perintah:** `episodes/BRIEF-FINAL-HARI-07-VO-BARU.md` (2026-12-30)
- **Output Final Baru:** `episodes/hari-07-nyamuk/hari-07-nyamuk-final.mp4` (**MP4 lama `hari-07-nyamuk.mp4` tetap utuh tidak ditimpa**)
- **Status Tayang:** **SIAP FINAL (LOKAL)** — *Tidak diunggah/diposting ke mana pun.*
- **Skor QA 8 Dimensi (Jujur):** **`9,10 / 10`** (Terendah: `8,6 / 10` · Hard Reject: **`0`**)

---

## 1. Spesifikasi Deliverable & Hasil QA Teknis (Layer A)

| Parameter | Nilai Terukur (MP4 Final) | Standar Wajib | Status |
|---|---|---|---|
| **Resolusi & Aspect** | `1080 × 1920` (9:16 vertical) | `1080 × 1920` | PASS |
| **Frame Rate & Frames** | `30/1 fps` terkunci (`839 frames`) | `30 fps` terkunci | PASS |
| **Durasi Video / Audio** | `27,966667 dtk` / `27,966667 dtk` (**`|Δt| = 0,0000 dtk`**) | Exact frame-locked (`|Δt| ≤ 0,045 s`) | PASS |
| **Codec Video** | `H.264` (`libx264`, CRF 17, `yuv420p`) | `H.264 yuv420p` | PASS |
| **Faststart Atom** | `['ftyp', 'moov', 'free', 'mdat']` | `+faststart` | PASS |
| **Ukuran File** | `13,55 MB` (`14.203.032` byte) | — | PASS |
| **Decode Integrity** | `0` error (`ffmpeg -v error -f null -`) | `0` error | PASS |
| **Audio Format** | `AAC` stereo, `48.000 Hz`, `2 ch` (`1.312` pkt) | `AAC stereo 48 kHz` | PASS |
| **Integrated Loudness** | **`-14,3 LUFS`** (`LRA 1,7 LU`) | `-14,0 ± 1,0 LUFS` | PASS |
| **True Peak / Max Vol** | **`-2,3 dBTP`** / `max_volume -2,3 dB` | `≤ -1,5 dBTP` | PASS |
| **Mean Volume** | `-16,3 dB` | — | INFO |
| **VO-over-Music (Aktif)** | **`+8,0 dB`** (`-17,4` vs `-25,4 dBFS`) | `+6,0 s.d. +9,0 dB` | PASS |
| **Pre-Impact Vacuum Beat** | `18,680–18,775 dtk` (`95 ms`): **`-27,76 dB` drop**, **`+27,58 dB` jump** | `80–120 ms` drop tajam | PASS |
| **Circular Seam Step (Audio)** | `music = 0`, `sfx = 0` (`wrapTailIntoHead`) | `< 0,05` | PASS |
| **Loop Seam QA (`loop-seam-qa.mjs`)** | **PASS**: `lead=0 ms + tail=20 ms = seam 20 ms`, `clickStep=0,00356`, `MAE=0,0037`, `dLuma=0,0001` | `seam ≤ 60 ms`, `click < 0,08`, `dLuma ≤ 0,12` | PASS |
| **Safe-Area DOM + End Overlay Clear** | **`471 / 471` state PASS** (`L≥64,8 R≤907,2 T≥268,8 B≤1497,6`); seluruh overlay akhir bersih `≥ 0,187 dtk` sebelum seam | `100% PASS` | PASS |
| **Lint VO v3 (`docs/SCRIPT-VO-14-HARI.md`)** | **`14 / 14` PASS** (`0` error, `0` peringatan) | Exit `0` | PASS |
| **Browser Console / Page Error** | `0` error (WebGL D3D11 AMD Radeon) | `0` error | PASS |

### Kepatuhan Ruang Lingkup & Zero Gore
- Seluruh perubahan dan output hanya di dalam `episodes/hari-07-nyamuk/`. File root, `src/`, `scripts/`, `docs/`, `AGENTS.md`, dan episode lain tidak diubah oleh pekerjaan ini.
- File lama (`hari-07-nyamuk.mp4`, `stem-musik-sfx.wav`, `contact-sheet.jpg`, `LAPORAN.md`) tetap utuh dan tidak ditimpa.
- **Zero Gore:** kulit tetap berupa gel geometris semi-transparan (*Stratum Corneum*, *Epidermis* heksagonal, *Dermis* kolagen biru-teal, kapiler optik abstrak koral-ruby) tanpa darah realistis.

---

## 2. Penyesuaian VO Baru (`1,00×`, Tanpa Time-Stretch)

- **Sumber Master:** `episodes/vo-baru-hari-07-nyamuk.wav` (`48 kHz` mono PCM 16-bit, `28,1307 dtk`, peak `0,00 dBFS`, RMS `-17,36 dBFS`).
- **Pemangkasan *Pure Digital Silence* Saja:**
  - `TRIM_LEAD = 0,050 dtk` (membuang pure digital zero `-180 dB`; onset suara `> -42 dB` tepat di **`0,020 dtk`**).
  - `TAIL_END = 28,016667 dtk` (RMS sudah `-89,3 dB`; akhir suara `> -42 dB` di **`27,945 dtk`**, menyisakan tail `0,022 dtk`).
  - Hasil `audio/vo_timed_baru.wav`: exact **`27,966667 dtk`** (`1.342.400` sampel, `839 frames @ 30 fps`), **time-stretch `1,00×`**.
  - Total *seam silence* VO murni: `20 ms + 22 ms = 42 ms ≤ 60 ms`.
  - Seluruh jeda napas dan artikulasi internal **100% dipertahankan** (termasuk `SFX_POCKET` natural `18,210–19,125 dtk`, diisi saw climax + tension riser → `95 ms` Vacuum Beat → 3-layer chitin micro-entry impact).
- **Koreksi Onset RMS 5 ms (`audio/vo_baru_words_rms.json`):** Menyelaraskan timestamp `faster-whisper (small, id, word_timestamps=True)` ke energi akustik aktual (`-40 dB` onset / `-42 dB` offset). Perbaikan terbesar: `"menggergaji"` **`+340 ms`** (`16,860 → 17,200 dtk`), `"Jadi"` **`+135 ms`**, `"Soalnya,"` **`+125 ms`**, `"enam"` **`+120 ms`**, `"Dengan"` **`+105 ms`**, `"nggak"` **`+100 ms`**, `"lalu"` **`+85 ms`**, `"sampai"` **`+60 ms`**, `"tapi"` **`+55 ms`**, `"kalau..."` **`+55 ms`**, `"Jarum"` **`+50 ms`**.
- **Caption Kinetik (`config/words_ref.json`, skema `short-studio.words_ref.v2`):** `39` beat (`1–3 kata`), spring pop `0.86 → 1.05 → 1.0`, sinkron RMS `±0,00–0,02 dtk`, dan caption penutup `"KALAU..."` selesai *fade-out* di `27,780 dtk` (`0,187 dtk` sebelum batas akhir `27,967 dtk`) agar `Frame 0` bebas kedipan.

### Audit Transkripsi Whisper Final MP4 (`faster-whisper small, id`)
> *"Nyamuk nggak punya jarum. Jarum suntik dokter bikin kamu langsung meringis, tapi gigitan nyamuk sering nggak kerasa. Soalnya, mulut nyamuk bukan jarum tunggal, melainkan enam pisau bedah mikro. Saat mendara di kulit kamu, sarung luarnya menekuk jadi penyangga, lalu sepasang bilah bergeriginya, menggergaji halus. Dengan gaya puluhan hibu kali lebih ringan dari jarum hedis, sampai sarap nyari kamu gagal mendeteksi. Jadi saat gantelnya baru terasa belakangan, ingat baik-baik kalau"*

- **Exact substring hits (10/12):** `nyamuk`, `jarum`, `meringis`, `enam`, `pisau`, `kulit`, `sepasang`, `bergerigi`, `menggergaji`, `ringan`.
- **Peningkatan dibanding VO lama:** Kata **`"dokter"`** dan **`"bedah"`** kini terbaca sempurna oleh Whisper (di VO lama sempat terbaca `"doktor"` dan `"bendah"`).
- **Catatan ejaan fonetik ASR (bukan gagal ucap):** `"mendarat"` → `"mendara"`, `"puluhan ribu"` → `"puluhan hibu"`, `"medis"` → `"hedis"`, `"saraf nyeri"` → `"sarap nyari"`, `"gatalnya"` → `"gantelnya"` (di caption layar tetap memakai ejaan baku Indonesia).

---

## 3. Daftar Perbaikan yang Dilakukan (dari `LAPORAN.md` Lama + Audit Gerak Sendiri)

1. **Sinkronisasi Penuh ke VO Baru v3 Infinite Loop (`27,97 dtk`):** Seluruh shot, impact, SFX, musik, caption, dan `/graph` disusun ulang dari awal mengikuti master timing `vo_baru_words_rms.json` (1,00× tanpa stretch).
2. **Kontrak *Diegetic Cycle Infinite Loop* (`Frame 838 → Frame 0`, `v ≠ 0`):** Ujung `Shot 7` (`27,28–27,967 dtk`) melakukan *zoom-dive* kontinu menuju koordinat, sudut, pencahayaan, dan kecepatan masuk tepat 1 frame sebelum `Frame 0`, tanpa whip/flash di seam, diverifikasi `loop-seam-qa.mjs` (**`MAE=0,0037`, `dLuma=0,0001`, `seam=20 ms`, `clickStep=0,00356`**).
3. **Visual CTA Card v3 (Menggantikan Tim A/B Lama):** Menambahkan `#cta-card` halus (*"Lebih emosi gatalnya atau suara ngiing? Jawab di komentar ↓"*) pada `25,10–27,76 dtk` yang selesai *fade-out* `0,207 dtk` sebelum akhir video.
4. **Fakta Ilmiah Kebal Koreksi pada `/graph`:** Mengganti klaim `100.000×` kaku menjadi **`18 µN VS 1–3 N`** dengan rentang bar jujur (`1–3 juta µN` vs `16,5–18 µN`), counter `≈ 100.000×` (titik tengah rentang `55K–166K×`), dan sitasi `*Kong & Wu (2010), Phys. Rev. E: 16,5–18 µN · Jarum medis 1–3 N (55K–166K×)`.
5. **Perbaikan Lekukan *Labium* & Saraf (Temuan `LAPORAN.md` §5.2):** Meningkatkan `SHEATH_SEGS` dari `18` → **`28`** segmen dengan kurva `CatmullRomCurve3` `centripetal` `15` titik kontrol sehingga tekukan *labium* mulus tanpa sudut patah. Memisahkan ujung `nerveLeft` (`x=-1,18`) dan `nerveRight` (`x=-0,45`) sehingga *V-kink* tumpang-tindih hilang.
6. **Perbaikan Redundansi & Margin `/graph` (Temuan `LAPORAN.md` §5.3):** Mengubah ukuran `#graph-num` (`100→88 px`), `#graph-x` (`66→58 px`), `#graph-unit` (`26→23 px`) agar margin kanan lega dan tidak bertabrakan dengan caption `"PULUHAN RIBU×"`.
7. **Peningkatan Kontras Caption di Atas Gel Peach (Temuan `LAPORAN.md` §5.4):** Menambahkan `#caption-scrim` gradien gelap tipis (`opacity 0,44`) di belakang caption pada shot 3D terang + menebalkan outline `-webkit-text-stroke: 3,8 px`.
8. **Pembesaran Tetesan Air Liur Amber (Temuan `LAPORAN.md` §5.5):** Memperbesar `salivaDrops` (`r=0,115 → 0,185`) dengan halo glow additive dan menurunkannya lebih awal di akhir `Shot 6B` & awal `Shot 7` agar hubungan *"air liur → histamin → gatal"* langsung terbaca di layar HP.
9. **Transisi *Sheath Peel* Halus `Shot 3 → Shot 4` (Temuan `LAPORAN.md` §5.6):** Mengganti pop hilang mendadak `sheathGroup` dengan animasi *arc-peel* keluar ke kiri (`0,0–0,55 dtk` di `Shot 4`).
10. **Circular Wrap-Around Audio & Kalibrasi Ducking:** Menggunakan `scripts/loop-audio-utils.mjs` untuk melipat buntut reverb/drone/swoosh `1,5 dtk` kembali ke `t = 0` (`seamStep=0`), menaikkan `MUSIC_GAIN` dari `1,08 → 1,32` sehingga **`VO-over-music = +8,0 dB`** (tepat di tengah standar `+6..+9 dB`), serta mengisi jeda `SFX_POCKET` (`18,21–18,67 dtk`) dengan *saw climax riser* menuju Vacuum Beat `95 ms`.
11. **Perbaikan Crossfade Overlap (Dari Audit `8 fps` Pass #1):** Mempercepat *fade-out* `#histamine-chip` (`24,60–25,04 dtk`) agar bersih sebelum `#cta-card` masuk (`25,10 dtk`), dan mempercepat *fade-out* `#force-hud` (`19,63–19,815 dtk`) agar bersih sebelum `/graph` (`19,92 dtk`), lalu merender ulang MP4 final.

---

## 4. Scorecard QA 8 Dimensi (Audit Video Gerak `2,5 fps` + Burst `8 fps` + Loop Boundary)

Inspeksi dilakukan langsung terhadap `qa/final/motion_part1_2p5fps.jpg`, `qa/final/motion_part2_2p5fps.jpg`, `qa/final/burst_hook_8fps.jpg`, `qa/final/burst_saw_8fps.jpg`, `qa/final/burst_hitstop_8fps.jpg`, `qa/final/burst_saliva_8fps.jpg`, `qa/loop_boundary_compare.png`, dan `contact-sheet-final.jpg` dari render final `hari-07-nyamuk-final.mp4`.

| No | Dimensi Audit | Skor | Catatan Evaluasi |
|---:|---|---:|---|
| 1 | **Hook (0–2 dtk)** | **9,2 / 10** | *Split Hook* 4 kata (*"Nyamuk nggak punya jarum"*): Frame 0 langsung bergerak (*in medias res*) — jarum 23G meluncur turun mengetuk kulit tepat di *"JARUM!"*, *proboscis* kanan menyibak *labium*. |
| 2 | **Nilai & Twist Naskah** | **9,3 / 10** | 6 pisau bedah mikro, *labium* anti-buckling, gergaji `15 Hz`, `18 µN vs 1–3 N` (*Kong & Wu 2010*), *"puluhan ribu kali"* kebal koreksi, dan loop gramatikal mulus. |
| 3 | **Ritme & Pacing** | **9,0 / 10** | Nol `dip-to-black`, 9 segmen shot variatif, jeda `SFX_POCKET` diisi tension riser + vacuum beat, dan `seam silence 20 ms`. |
| 4 | **Fisika & Kontinuitas** | **8,9 / 10** | *Labium* `28` segmen melengkung mulus, `nerveLeft`/`nerveRight` terpisah organik, transisi *sheath peel* tanpa pop, tetesan air liur amber terbaca jelas sebelum kubah histamin mekar. |
| 5 | **Variasi Kamera & Dunia** | **8,9 / 10** | 6+ bahasa kamera (*Macro Side-by-Side*, *Push-In Compare*, *Exploded `/breakdown`*, *Diegetic Laser Slice*, *ECU Antiphase Saw*, *Editorial `/graph`*, *Split Nerve Compare*, *Diegetic Cycle Dive*). |
| 6 | **Hidupnya Karakter & Prop** | **8,6 / 10** | Prop-first tanpa rig manusia kapsul kaku; mata majemuk, *palps*, partikel kapiler mengalir konstan, sayap nyamuk mengepak dengan cincin dengung `485 Hz`. |
| 7 | **Audio, VO & Foley** | **9,1 / 10** | VO baru `1,00×` (`+8,0 dB` di atas musik), `-14,3 LUFS`, `TP -2,3 dBTP`, Vacuum Beat `95 ms` (`-27,76 dB` drop / `+27,58 dB` jump), circular wrap-around `clickStep=0,00356`, kata `"dokter"` & `"bedah"` terbaca jernih di Whisper MP4. |
| 8 | **Caption, Visual CTA & Infinite Loop** | **9,8 / 10** | `471/471` safe-area & end-overlay PASS, nol overlap `#histamine-chip`/`#cta-card`, scrim kontras tinggi, Visual CTA Card elegan, sambungan `Frame 838 → Frame 0` nyaris tak terdeteksi (`MAE=0,0037`, `dLuma=0,0001`). |
| | **RATA-RATA** | **`9,10 / 10`** | **LULUS** (ambang `≥ 8,0`, terendah `8,6 ≥ 7,0`, nol Hard Reject). |

---

## 5. Kekurangan Jujur yang Masih Tersisa

1. **Artefak ejaan fonetik minor pada transkripsi Whisper `small`:** Meskipun `"dokter"` dan `"bedah"` kini terbaca benar, ASR masih mengeja beberapa kata secara fonetik (`"mendara"`, `"hibu"`, `"hedis"`, `"sarap nyari"`, `"gantelnya"`). Ini bawaan artikulasi TTS/model ASR `small` — VO tidak diregenerasi maupun di-stretch sesuai brief.
2. **Jeda internal `0,915 dtk` di `SFX_POCKET` (`18,21–19,125 dtk`):** Bawaan jeda rekaman `vo-baru-hari-07-nyamuk.wav`. Sesuai larangan memotong/stretch VO master, jeda ini dibiarkan utuh dan dijembatani penuh oleh *saw climax riser → Vacuum Beat 95 ms → 3-layer chitin micro-entry impact* sehingga tidak terasa *dead-air*.
3. **Animasi gerak *stylized* `0,25×` pada gigi gergaji `15 Hz`:** Di layar dianimasikan pada `~3,4 Hz` demi mencegah *Nyquist strobe* pada `30 fps` (diberi label jujur `15 Hz ASLI · SLOW-MO 0,25×`, sementara lapisan audio memakai modulasi `15 Hz` asli).
4. **Inspeksi audio manual langsung:** Pemeriksaan audio dilakukan melalui metrik objektif (`ebur128`, `volumedetect`, `loop-seam-qa.mjs`, `faster-whisper`) dan inspeksi gelombang RMS; belum ada uji dengar oleh 5–10 penonton manusia nyata (disarankan saat pra-upload).

---

## 6. Daftar Deliverable Final di `episodes/hari-07-nyamuk/`

- `hari-07-nyamuk-final.mp4` — Video final `1080×1920`, `30 fps`, `839 frames`, `27,967 dtk`, `13,55 MB`
- `stem-musik-sfx-final.wav` — Stem musik + SFX 3 lapis terpisah (`48 kHz` stereo, circular wrap-around, `5,11 MB`)
- `contact-sheet-final.jpg` — Contact sheet 4×4 langsung dari MP4 final
- `audio/vo_timed_baru.wav` — VO baru `1,00×` (`27,967 dtk`, pure digital silence lead/tail saja dipangkas)
- `audio/vo_baru_words_rms.json` — Timestamp kata Whisper + koreksi onset RMS 5 ms
- `audio/master_mix_final.wav` — Master audio final (VO + musik *ducked* `+8,0 dB` + SFX *vacuum* `95 ms`)
- `config/config.json` & `config/words_ref.json` — Konfigurasi v3 (`short-studio.words_ref.v2`)
- `qa/loop_seam_test.mp4` & `qa/loop_boundary_compare.png` — Bukti uji sambungan Infinite Loop (`2×` siklus)
- `qa/final/qa_metrics_final.json` & `qa/final/*.jpg` — Metrik teknis Layer A & motion/burst strips Layer B
- `LAPORAN-FINAL.md` — Dokumen ini

*(File lama `hari-07-nyamuk.mp4`, `stem-musik-sfx.wav`, `contact-sheet.jpg`, dan `LAPORAN.md` tetap tersimpan utuh.)*
