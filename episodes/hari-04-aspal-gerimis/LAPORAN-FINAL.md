# LAPORAN FINAL — HARI 4: Kenapa Jalan Aspal Paling Licin di 10 Menit Pertama Gerimis? (VO Baru + v3 True Infinite Loop)

- **Episode ID:** `hari-04-aspal-gerimis` (`SCRIPT #01` di `docs/SCRIPT-VO-14-HARI.md` v3.0 & `docs/RENCANA-14-HARI.md` v3.0)
- **Master VO Baru:** `episodes/vo-baru-hari-04-aspal-gerimis.wav` (`28,7177 s`, 48 kHz mono PCM s16le) → diproses ke `audio/vo_timed.wav` (**`1,00×` zero time-stretch**; hanya memangkas *lead* digital zero `0,000–0,050 s`, menyisipkan `+0,050 s` hening bersih di jeda alami `-55 dB` `18,990 s` pasca *"mengapung"* → `SFX_POCKET = 0,410 s ≤ 0,45 s`, dan mengunci ujung ke batas exact frame **`28,500000 s = 855 frame @ 30 fps`**)
- **Pola Ending:** **100% True Infinite Loop (`Motion Match-Cut`)** + **Visual CTA Card** (`24,92–28,28 s`, tuntas *fade-out* `0,22 s` sebelum seam)
- **Isolasi Kerja:** 100% perubahan saya terbatas di `episodes/hari-04-aspal-gerimis/`. MP4 lama (`hari-04-aspal-gerimis.mp4`), `LAPORAN.md` lama, file root, `src/`, `scripts/`, `docs/`, `AGENTS.md`, dan episode lain **tidak diubah/ditimpa**. Tidak ada upload ke platform mana pun.

---

## 1. Deliverable

| File | Keterangan | Ukuran |
|---|---|---:|
| [hari-04-aspal-gerimis-final.mp4](file:///d:/Railan/apl/short-studio/episodes/hari-04-aspal-gerimis/hari-04-aspal-gerimis-final.mp4) | Video final baru **`1080×1920`, `30 fps`, H.264 `yuv420p` `+faststart`, AAC `48 kHz` stereo 256 kbps, `28,500 s` (`855` frame)** | `30,56 MB` (`8.995 kbps`) |
| [stem-musik-sfx.wav](file:///d:/Railan/apl/short-studio/episodes/hari-04-aspal-gerimis/stem-musik-sfx.wav) | Stem musik + foley hujan/mesin/splash PD + SFX 3 lapis *circular wrap-around* (`48 kHz` stereo PCM, `-16,5 LUFS`, `-2,2 dBTP`, `seamStep = 0`) | `5,22 MB` |
| [audio/vo_timed.wav](file:///d:/Railan/apl/short-studio/episodes/hari-04-aspal-gerimis/audio/vo_timed.wav) | VO baru `1,00×` (*zero time-stretch*), `lead = 0,020 s`, `tail = 0,020 s`, `seam = 0,040 s` | `28,500 s` |
| [audio/final_mix.wav](file:///d:/Railan/apl/short-studio/episodes/hari-04-aspal-gerimis/audio/final_mix.wav) | Mix VO sidechain-ducked 2-pass `loudnorm` (`-13,9 LUFS`, `-2,1 dBTP`) | `5,22 MB` |
| [audio/foley/licenses.json](file:///d:/Railan/apl/short-studio/episodes/hari-04-aspal-gerimis/audio/foley/licenses.json) | 4 rekaman WAV **Public Domain** Wikimedia Commons (`foley_drizzle.wav`, `foley_heavy_rain.wav`, `foley_engine.wav`, `foley_splash.wav`) dengan mapping nama file yang sudah disinkronkan | `~5,97 MB` |
| [config/config.json](file:///d:/Railan/apl/short-studio/episodes/hari-04-aspal-gerimis/config/config.json) | Timeline shot `28,50 s`, `SFX_POCKET`, *Vacuum Beat* `95 ms`, Visual CTA Card, dan fakta terverifikasi tanpa klaim es | — |
| [config/words_ref.json](file:///d:/Railan/apl/short-studio/episodes/hari-04-aspal-gerimis/config/words_ref.json) | Skema `short-studio.words_ref.v2`, 35 beat caption (`1–3 kata`, 68 kata) hasil `faster-whisper` + koreksi RMS `-38 dB` | — |
| [contact-sheet-final.jpg](file:///d:/Railan/apl/short-studio/episodes/hari-04-aspal-gerimis/contact-sheet-final.jpg) | Grid 4×4 frame kunci diekstrak langsung dari `hari-04-aspal-gerimis-final.mp4` | `444 KB` |
| `qa/` | `loop_seam_test.mp4`, `loop_boundary_compare.png`, `loop_seam_report.json`, `motion_final_part1_3fps.jpg`, `motion_final_part2_3fps.jpg`, `burst_final_hero_8fps.jpg`, `burst_final_hook_6fps.jpg`, `stills-preview-sheet.jpg` | — |

---

## 2. Daftar Perbaikan yang Dilakukan (Dibanding Versi Lama)

1. **Sinkronisasi Penuh ke VO Baru (`vo-baru-hari-04-aspal-gerimis.wav`, v3 Infinite Loop):**
   - Seluruh 10 shot, whip-cuts, laser slice, kurva `/graph`, riser, *Vacuum Beat* (`18,770–18,865 s`), *Hitstop* (`18,865–18,955 s`), dan 35 beat caption `1–3 kata` dijadwalkan ulang presisi ke kata terucap (`±0,02–0,05 s`).
   - Kata `jangan` yang ditarik Whisper melintasi jeda di-snap manual ke onset RMS nyata (`25,140 → 25,620 s`).
   - `SFX_POCKET` dipangkas ketat ke `0,410 s` (`18,760–19,170 s`, lolos batas `≤ 0,45 s`).
2. **Perbaikan Model 3D Motor & Pengendara (`src/models.js`):**
   - **`buildLoftedShell`:** ditambah penutup ujung (*closed fan caps*) dan *centerline spine ridge* agar tidak ada ujung cangkang terbuka.
   - **Tangki bahan bakar 14-stasiun (`radialSegs = 44`):** menggantikan tangki 7-stasiun lama menjadi bentuk *teardrop sport-naked* mulus dengan lekukan lutut (*knee pockets*), ring tutup tangki rata, serta *radiator shroud* tipis berkontur (tidak lagi berbentuk pelat kaku tebal).
   - **Headlight nacelle:** menggantikan `BoxGeometry(0.42, 0.36, 0.24)` yang kotak menjadi cangkang lofted *streetfighter* melengkung dengan lensa proyektor dan sepasang alis DRL miring.
   - **Jaket & punggung pengendara:** menggantikan `ExtrudeGeometry` kotak datar di punggung dengan torso lofted atletis (`32` segmen), *speed hump* aerodinamis halus, dan strip reflektif cyan melengkung mengikuti kontur bahu.
3. **Koreksi Akurasi Ilmiah (`index.html`, `src/main.js`, `config/config.json`):**
   - Menghapus klaim *"ZONA LICIN ES · ~0,15–0,25"* sesuai `docs/AUDIT-SUTRADARA.md` §4 → diganti **`ZONA LICIN EMULSI · 0,15–0,30`** dengan tinggi pita grafik SVG tepat pada `µ = 0,15–0,30`.
   - Status state `/graph` diganti dari *"LICIN EKSTREM"* ke **`LICIN EMULSI`**.
4. **Upgrade Audio Foley & Circular Wrap-Around Loop (`scripts/generate-audio.mjs`):**
   - Menambahkan *equal-power crossfade looper* (`12.000` sampel / `250 ms`) pada rekaman **Public Domain** `foley_drizzle.wav`, `foley_heavy_rain.wav`, dan `foley_engine.wav` untuk menghilangkan potensi klik periodik di batas loop file sumber.
   - Mengganti lapisan decit ban prosedural gelombang sinus ganda menjadi **model multi-band *wet-rubber stick-slip shear*** (noise bandpass termodulasi + hiss geser air + bobot ban rendah) yang lebih natural untuk selip film oli basah.
   - Menerapkan *circular wrap-around* dari `scripts/loop-audio-utils.mjs` (`+1,5 s` tail pad dilipat kembali ke `t = 0` + 5 ms de-click) → **`seamStep = 0`** pada stem.
   - Menyesuaikan level *bed* (`0,45 → 0,56`) sehingga rasio **VO-over-bed** tepat di tengah standar studio (**`+7,9 dB`**, rentang wajib `+6 s.d. +9 dB`).
   - Menyinkronkan nama file di `audio/foley/licenses.json` agar 100% cocok dengan file aktual di disk.
5. **True Infinite Loop Visual + Visual CTA Card (`src/shots.js`, `index.html`, `src/styles.css`):**
   - Shot 7 lama (*TIM A Menepi vs TIM B Lanjut Pelan*) diganti menjadi adegan jalan senja berlanjut (**Motion Match-Cut**): motor melaju melewati halte teduh di kiri jauh sambil menampilkan **Visual CTA Card** (`Pernah hampir kepleset gerimis? Tulis daerahnya di komentar ↓`, tampil `24,92–28,28 s`, selesai *fade-out* `0,22 s` sebelum seam), lalu kamera & lean motor menyapu mulus ke koordinat, sudut, fase gulir aspal, putaran roda, hujan, dan kilau oli 1 frame sebelum `Frame 0`.

---

## 3. Verifikasi Teknis (Lapisan A)

### Spesifikasi `ffprobe` & Container
- **Container:** MP4 `+faststart` (`ftyp` @ `0`, **`moov` 32.533 B @ `32` sebelum `mdat` 32.010.465 B @ `32573`**)
- **Video:** `h264`, `yuv420p`, `1080×1920`, `30/1 fps`, **`855` frame**, **`28,500000 s`**, bitrate total `8.995 kbps`
- **Audio:** `aac`, `48000 Hz`, `2 ch` stereo, `1337` frame, **`28,500000 s`** (`|Δt| = 0,0000 s`)
- **Full Decode (`ffmpeg -v error -f null -`):** **CLEAN (0 error)**
- **Browser Errors:** **0 `pageerror`, 0 `console.error`** (WebGL GPU D3D11 AMD Radeon)
- **Safe-Area Universal (`L≥64.8, R≤907.2, T≥268.8, B≤1497.6`):** **`306 / 306` state elemen = 100% PASS** (termasuk verifikasi nol kebocoran opacity caption & CTA pada `t ≥ 28,32 s`)

### Loudness (`ebur128=peak=true`) & Dinamika
| File | Integrated Loudness | True Peak | LRA | Status |
|---|---:|---:|---:|---|
| `hari-04-aspal-gerimis-final.mp4` | **`-13,9 LUFS`** | **`-2,0 dBFS`** | **`1,9 LU`** | Target `-14 ±1`, `TP ≤ -1,5 dBTP` — **PASS** |
| `audio/final_mix.wav` | `-13,9 LUFS` | `-2,1 dBFS` | `1,9 LU` | **PASS** |
| `stem-musik-sfx.wav` | `-16,5 LUFS` | `-2,2 dBFS` | `4,2 LU` | **PASS** |

- **Vacuum Beat pada MP4 Final (`18,770–18,865 s`, pasca *"mengapung"*):**
  - Pre-riser (`18,45–18,75 s`): **`-19,3 dBFS`**
  - Vacuum `95 ms` (`18,785–18,855 s`): **`-49,3 dBFS`** (`-30,0 dB` drop)
  - Hero Impact (`18,865–19,16 s`): **`-17,3 dBFS`** (**`+32,0 dB` lonjakan benturan**)
- **Rasio VO vs Bed:** aktif bicara (`0,02–5,50 s`) **`-13,2 dBFS`** vs bed jeda alami (`24,12–24,68 s`) **`-21,1 dBFS`** = **`+7,9 dB`** (**PASS**, rentang `+6 s.d. +9 dB`).

### Loop Seam QA Otomatis (`node scripts/loop-seam-qa.mjs`)
- **Status:** **`PASS`**
- **Durasi video vs audio:** `video=28.5s | audio=28.5s | |diff|=0s`
- **Audio seam:** `clickStep = 0.02199` (jauh di bawah ambang `0.08`), *lead+tail* VO murni = **`40 ms`** (`20 + 20 ms ≤ 60 ms`), *full-mix* seam = `0 ms` (tertutup ambien hujan & drone mulus)
- **Visual Frame `854 → 0`:** **`MAE = 0.0177`**, **`dLuma = 0.0001`** (buktinya terlihat berdampingan di `qa/loop_boundary_compare.png`)

### Audit `faster-whisper` (`small`, `language="id"`) pada Audio MP4 Final
- **Unbiased:** *"Grimis tipis, lebih mematikan. Jalan aspal paling licin justru bukan saat hujan deras, tapi sepuluh menit pertama grimis. Selama cuaca kering, pori aspal menimbun oli mesin dan debuk karet ban. Begitu rintik pertama turun, airnya belum cukup membilas. Karena lebih ringan, oli justru terangkat mengapung, membentuk lapisan licin seperti sabun yang bikin daya cenkeramban angelok drastis dalam sekejap. Makanya, jangan pernah tertipuh hujan kecil, karena bagi pemotor,"*
  - Dua token fonetis cepat (`gerimis`, `cengkeram`) terbaca `'grimis'`/`'cenkeramban'` persis sama dengan WAV sumber kering (bukan degradasi mix).
- **Prompted:** **`68 / 68` kata terbaca benar (`missing: []`)**.

---

## 4. Audit Gerak & Scorecard 8 Dimensi (Lapisan B)

Inspeksi visual dilakukan berurutan pada hasil encode MP4 final melalui `contact-sheet-final.jpg`, `qa/loop_boundary_compare.png`, `qa/motion_final_part1_3fps.jpg`, `qa/motion_final_part2_3fps.jpg`, `qa/burst_final_hero_8fps.jpg`, dan `qa/burst_final_hook_6fps.jpg`.

| No | Dimensi Audit | Skor | Bukti / Catatan Jujur |
|---:|---|---:|---|
| 1 | **Hook (0–2 dtk)** | **9,4 / 10** | Frame `0` langsung *in medias res* (`Gerimis tipis, lebih mematikan.`, 4 kata `≤ 2,0 s`) dengan motor *lofted* & pengendara miring di atas film oli pelangi + *counter-steer*, whip-cut tajam ke hujan deras (`2,24 s`). |
| 2 | **Nilai & Twist Naskah** | **9,4 / 10** | *Counter-intuitive twist* kuat (`0,88` vs `1,00 g/cm³`, grafik `µ`: `0,80 → 0,20 → 0,50`) tanpa klaim berlebihan "mirip es". |
| 3 | **Ritme & Pacing** | **9,1 / 10** | Nol *dip-to-black*, whip transisi `≤ 0,11 s`, `s01b` dan `s04a` dibagi 2 sudut kamera dinamis, `SFX_POCKET` `0,41 s`, seam VO `40 ms`. (Ada jeda napas alami VO `0,73 s` di `24,01–24,74 s` yang dijembatani whip-cut ke Shot 7). |
| 4 | **Fisika & Kontinuitas** | **9,3 / 10** | Pivot miring tepat di garis kontak ban, tangan pengendara mengunci grip setang saat *counter-steer*, busur ban `LatheGeometry` menapak lapisan oli dengan *hitstop* `90 ms`, riak tekanan, gelembung sabun, dan selip lateral `g_eff`. |
| 5 | **Variasi Kamera & Dunia** | **9,0 / 10** | 7 skala kamera berbeda (rear-3/4 low, front-3/4, rear-left wobble, diegetic laser slice, macro pores, X-Ray buoyancy, editorial `/graph`, loop ride). Catatan kecil: di puncak push-in `s01b` (`~4,8–5,5 s`), tepi atas helm hampir menyentuh chip `HUJAN DERAS`. |
| 6 | **Hidupnya Karakter & Prop** | **9,2 / 10** | Peningkatan jelas dibanding versi lama: tangki *teardrop* 14-stasiun tertutup halus, *headlight nacelle* melengkung + DRL, serta jaket/punggung pengendara lofted mulus dengan *speed hump* dan *gaze-leading* helm. |
| 7 | **Audio, VO & Foley** | **9,1 / 10** | VO `1,00×` + EQ kejelasan vokal, 4 rekaman WAV Public Domain asli *crossfade-looped*, model decit ban basah *multi-band stick-slip*, *circular wrap-around* `seamStep=0`, `-13,9 LUFS`, `-2,0 dBTP`, Vacuum Beat `+32,0 dB`, VO-over-bed **`+7,9 dB`**. |
| 8 | **Caption, Visual CTA & Infinite Loop** | **9,5 / 10** | `306/306` cek safe-area **PASS**, sync kata RMS-snapped (`±0,02–0,05 s`), Visual CTA Card bersih (`24,92–28,28 s`, hilang `0,22 s` sebelum akhir), dan sambungan `Frame 854 → 0` nyaris tak terdeteksi (`MAE=0,0177`, `dLuma=0,0001`, `clickStep=0,022`). |

- **Rata-rata Skor Final:** **`9,25 / 10`** (**LULUS ≥ 8,0**)
- **Dimensi terendah:** **`9,0 / 10`** (**LULUS, tidak ada `< 7/10`**)
- **Pelanggaran Hard Reject:** **0**

---

## 5. Kekurangan Tersisa (Jujur Apa Adanya)

1. **Decit ban basah masih berbasis sintesis (ditingkatkan ke *multi-band stick-slip shear*):** pencarian Wikimedia Commons saat produksi terkena `cirrussearch-too-busy-error`, sehingga belum tersedia rekaman decit ban murni berlisensi PD/CC0. Hujan gerimis, hujan deras, mesin motor, dan percikan air memakai **4 rekaman asli Public Domain**.
2. **Transkripsi Whisper *unbiased* masih membaca `'gerimis'` → `'grimis'` dan `'cengkeram'` → `'cenkeramban'`:** berasal dari artikulasi cepat pada rekaman VO baru asli (`1,00×` tidak boleh di-stretch/diganti); dengan *prompt* konteks Bahasa Indonesia `68/68` kata terbaca utuh.
3. **Batas atas helm pada puncak push-in `s01b` (`~4,8–5,5 s`):** sedikit menyentuh bagian bawah tepi chip `HUJAN DERAS · TERBILAS BERSIH` (masih terbaca jelas, tidak memotong teks, dan bukan edge-crop bingkai luar).
4. **Kualitas render real-time WebGL (`three@0.175.0` stylized PBR):** refleksi dan material bukan *offline path-tracing* (seperti Blender Cycles), melainkan *stylized PBR* real-time yang tajam dan konsisten untuk ritme Shorts.
5. **LRA akhir `1,9 LU`:** agak rapat karena VO asli memiliki dinamika konsisten + `loudnorm` + limiter `-2,0 dBFS`; kontras benturan utama tetap sangat terasa lewat lonjakan Vacuum Beat `+32,0 dB`.
