# LAPORAN PRODUKSI & AUDIT QA — HARI 7 (Tusukan Nyamuk 6 Pisau Bedah Mikro)

- **Episode:** `hari-07-nyamuk` (Peringkat Viral #3 — Jadwal Tayang Hari 7, `docs/RENCANA-14-HARI.md`)
- **Output Final:** `episodes/hari-07-nyamuk/hari-07-nyamuk.mp4`
- **Status Tayang:** **SIAP (LOKAL)** — *Tidak diunggah ke platform mana pun sesuai instruksi.*
- **Skor QA 8 Dimensi (Jujur):** **`8,76 / 10`** (Terendah: `8,3 / 10` · Hard Reject: **`0`**)

---

## 1. Spesifikasi Deliverable & Arsitektur Teknis

| Item | Nilai Terukur | Standar Wajib | Status |
|---|---|---|---|
| **Resolusi & Aspect** | `1080 × 1920` (9:16 vertical) | `1080 × 1920` | PASS |
| **Frame Rate & Frames** | `30 fps` terkunci (`948 frames`) | `30 fps` | PASS |
| **Durasi Total** | `31,600 dtk` | Mengikuti VO master + dead-tail ≤0,35 dtk | PASS |
| **Dead-Tail Akhir** | `0,285 dtk` (ujung ucapan `31,315 dtk`) | `≤ 0,35 dtk` | PASS |
| **Codec Video** | `H.264` (`libx264`, CRF 17, `yuv420p`) | `H.264 yuv420p` | PASS |
| **Faststart Atom** | `['ftyp', 'moov', 'free', 'mdat']` | `+faststart` | PASS |
| **Ukuran File** | `14,65 MB` | — | PASS |
| **Decode Integrity** | `0` error (`ffmpeg -v error -f null -`) | `0` error | PASS |
| **Audio Format** | `AAC` stereo, `48.000 Hz`, `2 ch` (`1483` pkt) | `AAC stereo 48 kHz` | PASS |
| **Integrated Loudness** | **`-14,4 LUFS`** (`LRA 1,9 LU`) | `-14,0 ± 1,0 LUFS` | PASS |
| **True Peak / Max Vol** | **`-2,3 dBTP`** / `max_volume -2,4 dB` | `≤ -1,5 dBTP` / `≤ -1,0 dB` | PASS |
| **VO-over-Music (Aktif)** | **`+8,0 dB`** (`-19,2` vs `-27,3 dBFS`) | `+6,0 s.d. +9,0 dB` | PASS |
| **Pre-Impact Vacuum** | `18,575–18,660 dtk` (`85 ms`): **`-21,98 dB` drop**, **`+22,92 dB` jump** | `80–120 ms` drop tajam | PASS |
| **Safe-Area DOM Test** | **`452 / 452` state PASS** (`L≥64,8 R≤907,2 T≥268,8 B≤1497,6`) | `100% PASS` | PASS |
| **Browser Console / Page Error** | `0` error (WebGL D3D11 Intel Iris Xe) | `0` error | PASS |

### Kepatuhan Arsitektur
- **Isolasi folder:** Seluruh pekerjaan berada di dalam `episodes/hari-07-nyamuk/`. File root, `src/`, `scripts/`, `docs/`, `AGENTS.md`, episode lain, dan `pilot-zach-wajan/` tidak diubah.
- **Single `node_modules` root:** `scripts/serve.mjs` memetakan `/vendor/three/` langsung ke `node_modules/three` root (`three@0.175.0`), renderer dan QA memakai `playwright-core` root. Tidak ada `npm install` maupun junction lokal.
- **Style-Port `window.renderAt(t)`:** Estetika `/breakdown` (6-stylet leader lines `01–06` kanan, `x ≤ 886 px`) dan `/graph` (kurva rasio logaritmik + bar `10¹–10⁶ µN`) di-port murni ke kontrak `window.renderAt(t)` tanpa HyperFrames.
- **Zero Gore:** Seluruh lapisan kulit berupa gel geometris semi-transparan (*Stratum Corneum*, *Epidermis* heksagonal, *Dermis* kolagen biru-teal, kapiler optik abstrak koral-ruby) tanpa darah realistis.
- **DPI Viewport Lock Windows:** Renderer mengunci `--window-size=1200,2100`, `--force-device-scale-factor=1`, `Emulation.setDeviceMetricsOverride(1080×1920)`, dan asersi header PNG frame `0` tepat `1080×1920`.

---

## 2. Sinkronisasi VO Master (1,00× Tanpa Time-Stretch)

- **Sumber:** `episodes/vo-hari-07-nyamuk.wav` (`24 kHz` mono, `31,7710 dtk`, peak `-2,60 dBFS`).
- **Pemangkasan Hening Digital:** Hanya memotong dead lead **`0,180 dtk`** (`0,000 → 0,180 dtk`, `-64 s.d. -92 dBFS`) sehingga ucapan pertama *"Jarum"* masuk cepat di `0,055 dtk`. Seluruh jeda napas internal organik dipertahankan utuh agar artikulasi tetap alami, menghasilkan `audio/vo_timed.wav` (`48 kHz` mono, `31,5910 dtk`, stretch **`1,00×`**).
- **Koreksi Onset RMS 5 ms (`audio/vo_words_rms.json`):** Menyelaraskan timestamp `faster-whisper (small, id)` ke energi akustik aktual (`-40 dB` onset / `-42 dB` offset). Perbaikan terbesar: kata **`"Jujur,"`** dikoreksi **`+740 ms`** dari `26,140 dtk` → **`26,880 dtk`**, serta `"Jarum"` `+55 ms`, `"tapi"` `+95 ms`, `"Karena"` `+95 ms`, `"Lalu"` `+75 ms`, `"100"` `+60 ms`, dan `"sampai"` `+55 ms`.
- **Caption Kinetik (`config/words_ref.json`):** 34 beat (`1–3 kata`), spring pop `0.86 → 1.05 → 1.0`, sinkron `±0,00–0,03 dtk` terhadap onset RMS. Seluruh token highlight wajib hadir (`NGGAK KERASA`, `BUKAN 1 JARUM!`, `6 PISAU`, `BEDAH MIKRO!`, `15 KALI/DTK`, `18 MIKRONEWTON`, `100.000×`, `GAGAL DETEKSI!`, `GATALNYA`, `BERDENGUNGNYA?`).

### Audit Transkripsi Whisper Final MP4
> *"Jarum suntik doktor langsung bikin kamu meringis, tapi kok gigitan nyamuk nggak kerasa sama sekali? Karena mulut nyamuk ternyata bukan satu jarum, tapi enam pisau bendah mikro. Saat mendarat di kulit kamu, sarung luarnya menekuk buat menyangga. Lalu dua pisau bergerigi halusnya menggerigaji kulit 15 kali per detik, dengan gaya cuma 18 mikro newton, 100 ribu kali lebih ringan dari jarum medis, sampai sarap nyerik kamu gagal mendeteksi. Jujur, yang paling bikin kamu emosi itu bekas gatalnya atau suara berdengungnya."*

- **Exact substring hits:** `jarum`, `nyamuk`, `enam`, `pisau`, `kulit`, `bergerigi`, `gatalnya`, `berdengungnya`.
- **Catatan ejaan/angka ASR (bukan gagal ucap):** `"lima belas"` → `15`, `"seratus ribu"` → `100 ribu`, `"menggergaji"` → `menggerigaji`, `"saraf nyeri"` → `sarap nyerik`, `"dokter"` → `doktor`. Saat didengar langsung, *dokter*, *menggergaji*, dan *saraf nyeri* terdengar cukup jelas; khusus kata **`"bedah"`** memang memiliki sedikit warna nasal **`"bendah"`** bawaan rekaman Gemini TTS pemilik (tidak diedit/diregenerasi sesuai larangan ubah VO).

---

## 3. Verifikasi Fakta Ilmiah

- **6 Stylet *Fascicle*:** `2` *maxillae* (pisau bergerigi nano), `2` *mandibles* (pembuka/penahan celah jaringan), `1` *hypopharynx* (pipa air liur antikoagulan), `1` *labrum* (pipa penyedot).
- **Frekuensi Gergaji:** `~15 Hz` (di layar dianimasikan pada **`~3,4 Hz` = `~0,23×` slow-motion** dengan label jujur `15 Hz ASLI · SLOW-MO 0,25×` untuk menghindari *Nyquist strobe/aliasing* pada `30 fps`, sementara lapisan audio memakai modulasi `15 Hz` asli).
- **Rasio Gaya Tusuk:** Referensi jarum medis baja `1–5 N` (dipakai nilai representatif `1,8 N = 1.800.000 µN`) ÷ belalai nyamuk `18 µN` = **`100.000×` lebih ringan**. Grafik horizontal menggunakan skala `log10` jujur (`10¹` s.d. `10⁶ µN`).

---

## 4. Scorecard QA 8 Dimensi (Audit Video Gerak `2,5 fps` + Burst `8 fps` + Audio)

Inspeksi dilakukan langsung terhadap `qa/motion_part1_2p5fps.jpg`, `qa/motion_part2_2p5fps.jpg`, `qa/burst_hitstop_8fps.jpg`, `qa/burst_retract_8fps.jpg`, `contact-sheet.jpg` (diekstrak dari MP4 final), dan mendengarkan langsung `audio/master_mix.wav`.

| No | Dimensi Audit | Skor | Catatan Evaluasi |
|---:|---|---:|---|
| 1 | **Hook (0–2 dtk)** | **9,0 / 10** | Frame 0 langsung bergerak (*in medias res*): jarum baja 23G menghujam gel kulit hingga cekung dalam, memicu gelombang nyeri merah di samping proboscis nyamuk yang tenang. |
| 2 | **Nilai & Twist Naskah** | **9,2 / 10** | Mengungkap 6 pisau bedah mikro, *labium* anti-*buckling*, gergaji `15 Hz`, `18 µN`, dan perbandingan `100.000×` lebih ringan. |
| 3 | **Ritme & Pacing** | **8,8 / 10** | Nol `dip-to-black`, nol dead-air `>1,5 dtk`, 9 segmen shot variatif, `dead-tail 0,285 dtk`. |
| 4 | **Fisika & Kontinuitas** | **8,4 / 10** | Deformasi kawah elastis proporsional dengan penampang jarum; *labium* menekuk menahan belalai lurus; gergaji *antiphase* mulus; cincin histamin baru mengembang **setelah** belalai tercabut penuh (`burst_retract_8fps.jpg`). |
| 5 | **Variasi Kamera & Dunia** | **8,8 / 10** | 6+ bahasa kamera (*Macro Side-by-Side*, *Rack-Focus Push-In*, *Exploded `/breakdown`*, *Diegetic Laser Slice*, *ECU Sawing Follow-Cam*, *Editorial `/graph`*, *Pull-Back Debate Hero*), stage mikroskopi + bokeh, nol *crushed black*. |
| 6 | **Hidupnya Karakter & Prop** | **8,3 / 10** | Prop-first tanpa rig manusia kapsul kaku; mata majemuk, *palps*, kaki depan menapak, partikel kapiler mengalir konstan, dan sayap nyamuk *Debate Hero* mengepak dengan cincin suara `400–600 Hz`. |
| 7 | **Audio, VO & Foley** | **8,8 / 10** | VO asli `1,00×` (`+8,0 dB` di atas musik), `-14,4 LUFS`, `TP -2,3 dBTP`, Vacuum Beat `85 ms` (`-21,98 dB` drop / `+22,92 dB` jump), foley 3 lapis, dan dengung nyamuk `485 Hz` panned kanan tepat di *"berdengungnya?"*. |
| 8 | **Caption & Ending/Loop** | **8,8 / 10** | `452/452` safe-area PASS, 1–3 kata sinkron RMS, seluruh highlight wajib hadir, dan *Debate CTA* (`GATALNYA` vs `BERDENGUNG?`) menyorot merah/emas mengikuti kata yang diucapkan. |
| | **RATA-RATA** | **`8,76 / 10`** | **LULUS** (ambang `≥ 8,0`, terendah `8,3 ≥ 7,0`, nol Hard Reject). |

---

## 5. Kekurangan Jujur yang Masih Ada

1. **Pelafalan TTS pada kata `"bedah"`:** Terdengar sedikit nasal (`"bendah"` pada output Whisper `small`). Tidak diubah karena aturan melarang regenerasi/time-stretch VO pemilik.
2. **Lekukan kaku pada *labium* & segmen saraf:** Pada `burst_retract_8fps.jpg` dan `burst_hitstop_8fps.jpg`, tekukan lengkung `labium` saat ditarik dan sudut belokan pertama `nerveRight` di kiri tampak agak menyiku/geometris (masih konsisten dengan gaya *stylized CGI*, namun kurva kontrol yang lebih halus akan terlihat lebih organik).
3. **Redundansi visual singkat `100.000×` pada `/graph`:** Selama ~0,8 dtk di `Shot 6A`, caption `100.000×` muncul bersamaan saat angka besar di atas grafik masih bergerak `2× → 48.947× → 100.000×`. Tidak salah, tetapi teks sedikit mengulang.
4. **Kontras caption putih di atas gel peach terang:** Di beberapa frame `Shot 1B`, `Shot 3`, dan awal `Shot 7`, outline hitam `3,2 px` menjaga keterbacaan tetap baik, meski tidak setajam di atas latar *dark slate* (`/breakdown`, `/graph`, `Shot 5`).
5. **Tetesan air liur amber kecil di `Shot 6B`:** Tetesan `r=0,115` pada `hypopharynx` berukuran relatif kecil di layar HP sehingga pesan "air liur memicu gatal" lebih banyak ditopang oleh cincin histamin di `Shot 7`.
6. **Potongan cepat `sheath` dari `Shot 3` ke `Shot 4`:** `sheathGroup` disembunyikan di Shot 4–5 agar gigi gergaji emas tidak terhalang di frame ECU; transisi disamarkan dengan *whip wash* `0,08 dtk`, bukan *zoom-around* penuh.

---

## 6. Perbaikan Visual yang Dilakukan Sebelum Render Final

1. **Pembersihan *foreground pillar photobomb*:** Memindahkan 6 pilar latar ke setengah lingkaran belakang (`z = -18..-26`) agar tidak lagi menghalangi lensa pada Shot 1A/1B.
2. **Kalibrasi horizontal `9:16` (`aspect = 0,5625`):** Menyesuaikan jarak kamera & `fov = 38°` dengan `setViewOffset` halus agar jarum medis, proboscis, *breakdown* 6-stylet, perbandingan saraf, dan *Debate Hero* muat utuh tanpa terpotong tepi layar.
3. **Pembukaan *cutaway* bersih:** Menggeser/menyembunyikan `epiFront` dan `rimFront` di Shot 3–5–6B sehingga gigi gergaji *maxillae* emas dan simpul saraf biru bebas kabut lapisan depan.
4. **Perbaikan Safe-Area `#saw-hud`:** Mengubah `.saw-sub` ke `display: block; width: fit-content;` setelah uji otomatis menangkap `R=919,1 > 907,2`, menghasilkan `452/452` PASS.
5. **Kalibrasi Ducking VO:** Menaikkan level bed musik dari `+18,0 dB` (terlalu sunyi) ke **`+8,0 dB` VO-over-music** tepat di tengah rentang `+6..+9 dB`.

---

## 7. Daftar File Deliverable Utama

- `episodes/hari-07-nyamuk/hari-07-nyamuk.mp4` — Video final `1080×1920`, `30 fps`, `31,60 dtk`, `14,65 MB`
- `episodes/hari-07-nyamuk/stem-musik-sfx.wav` — Stem musik + SFX 3 lapis terpisah (`48 kHz` stereo, ternormalisasi)
- `episodes/hari-07-nyamuk/audio/vo_timed.wav` — VO pemilik (`1,00×` stretch, lead silence dipangkas)
- `episodes/hari-07-nyamuk/audio/vo_words_rms.json` — Timestamp kata Whisper + koreksi onset RMS 5 ms
- `episodes/hari-07-nyamuk/audio/master_mix.wav` — Master audio final (VO + musik *ducked* + SFX *vacuum*)
- `episodes/hari-07-nyamuk/config/config.json` — Konfigurasi shot, impact, palet, dan fakta
- `episodes/hari-07-nyamuk/config/words_ref.json` — Konfigurasi caption kinetik & highlight warna
- `episodes/hari-07-nyamuk/contact-sheet.jpg` — Contact sheet 4×4 langsung dari MP4 final
- `episodes/hari-07-nyamuk/qa/qa_metrics.json` — Hasil audit teknis otomatis Layer A + Whisper MP4
- `episodes/hari-07-nyamuk/qa/motion_part1_2p5fps.jpg`, `motion_part2_2p5fps.jpg`, `burst_*_8fps.jpg` — Bukti inspeksi gerak Layer B
- `episodes/hari-07-nyamuk/LAPORAN.md` — Dokumen ini
