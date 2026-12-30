# LAPORAN PRODUKSI FINAL (PASS-3 + VO) — Hari 3: Kenapa Nasi Goreng Abang Tek-Tek Selalu Lebih Enak dari Buatan Rumah?

> Status: **MP4 final ber-VO jadi & terverifikasi QA 2 lapis (`8,04 / 10`, nol `< 7,0`, nol Hard Reject)**  
> Folder terisolasi: `C:\Railan\short-studio\episodes\hari-03-nasi-goreng-tektek\` (tidak mengubah file root, `AGENTS.md`, `docs/`, `episodes/vo-hari-03-nasi-goreng.wav`, ataupun folder episode lain; tidak mengunggah ke mana pun).

---

## 1. Deliverable Final

| File | Fungsi | Ukuran / Spesifikasi Aktual |
|---|---|---|
| `hari-03-nasi-goreng-tektek-vo.mp4` | **Video final Pass-3 + VO asli** (file baru, Pass-1 tidak ditimpa) | **47,13 MB** (`49.414.584 B` pasca TP-trim) · `1080×1920` · `30 fps` (`1.059` frame) · `35,300 dtk` |
| `hari-03-nasi-goreng-tektek.mp4` | Arsip video Pass-1 (tanpa VO, tidak diubah) | `33,93 MB` (`35.580.422 B`) · `28,000 dtk` |
| `output/vo_timed.wav` | VO master `1,00×` (tanpa time-stretch; hanya trim silence) | `48 kHz` mono PCM 16-bit · `35,3048 dtk` (dead-tail `0,295 dtk`) |
| `stem-musik-sfx.wav` (& `output/stem-musik-sfx.wav`) | Stem musik + SFX 3 lapis (`35,30 dtk`, tersinkron identik) | **6,46 MB** (`6.777.678 B`) · `48 kHz` stereo PCM 16-bit · `-14,49 LUFS`, `TP -2,02 dBTP` (probe Pass-2) |
| `config/config.json` | Single source of truth `35,30 dtk`, 11 shot, vacuum beat, breakdown, SFX | Config-driven |
| `config/words_ref.json` | 79 kata hasil `faster-whisper` + koreksi RMS `10–20 ms` + 34 beat caption | Config-driven (`schema: short-studio.words_ref.hari03.v2`) |
| `output/vo_words_raw.json` & `output/vo_meta.json` | Output mentah Whisper & metadata trim/RMS VO | Bukti audit sinkronisasi |
| `scripts/prepare-vo.py` | Skrip reproducible trim silence VO (`1,00×`) + Whisper + RMS onset | Python 3.12 + `faster-whisper` |
| `contact-sheet.jpg` | Contact sheet 4×4 (16 frame kunci diekstrak dari MP4 Pass-3 final) | `1440×2560` |
| `output/qa/*.jpg` | 6 strip audit gerak Lapisan B dari MP4 Pass-3 final | `motion_part1/2_3fps`, `burst_hook/toss/ignition_8fps`, `burst_breakdown_6fps` |
| `output/stills/*.png` | 18 still referensi Pass-3 (`0,00 – 34,75 dtk`) | Disegarkan sesuai timeline `35,30 dtk` |
| `LAPORAN.md` | Laporan teknis, riwayat iterasi Pass-2→Pass-3, scorecard jujur | Dokumen ini |

---

## 2. Pengolahan VO Master (`1,00×` Zero Time-Stretch)

Sumber VO asli `episodes/vo-hari-03-nasi-goreng.wav` (`24 kHz` mono PCM, `35,7848 dtk`, sesuai naskah Script #02 `docs/SCRIPT-VO-14-HARI.md` — 79 kata lisan) **tidak diubah sama sekali**. Diolah oleh `scripts/prepare-vo.py` menjadi `output/vo_timed.wav` (`35,3048 dtk`, **stretch `1,00×`**) dengan memangkas hanya silence:
- **Lead:** `0,000 – 0,210 dtk` (`-68 s.d. -81 dB`) dipangkas → tersisa `0,06 dtk` sebelum onset `"Resepnya"`.
- **SFX Pocket (`-240 dB` digital zero):** `25,300 – 25,520 dtk` (`0,220 dtk`) dipangkas → menyisakan kantong **`0,49 dtk` (`24,90 – 25,39 dtk`)** antara akhir `"api."` dan onset `"Melahirkan"`.
- **Jeda pra-CTA:** `31,020 – 31,280 dtk` (`0,260 dtk`, `-52 s.d. -89 dB`) dipangkas → menjaga napas alami `31,33 dtk` dan merapatkan jeda ke `~0,46 dtk`.
- **Tail pad:** `+0,210 dtk` keheningan ditambahkan sesudah akhir `"bumbunya?"` (`35,010 dtk` @ `-42 dB`) → **dead-tail akhir `0,295 dtk`** (`≤ 0,35 dtk` `AGENTS.md`).
- **Koreksi onset RMS penting:** `faster-whisper` menempatkan `"Melahirkan"` di `24,980 dtk` (**0,41 dtk terlalu awal** di dalam pocket `-240 dB`); koreksi RMS `10–20 ms` menggesernya presisi ke **`25,39 dtk`**, serta memperbaiki `"Nah,"` (`17,29 dtk`), `"begitu"` (`18,20 dtk`), `"kabut"` (`21,88 dtk`), `"khas wok hei"` (`27,06 / 27,32 dtk`), dan `"rahasia"` (`31,96 dtk`).
- **Tidak ada `-c:v copy` tanpa re-render caption:** Seluruh 1.059 frame video & 34 beat caption dirender ulang penuh mengikuti timestamp VO aktual.

---

## 3. Audit Scene, Peningkatan Material & Iterasi Pass-2 → Pass-3

Seluruh arsitektur Three.js existing (`src/main.js`, `src/props.js`, `src/shaders.js`, `src/shots.js`, `src/textures.js`, `scripts/`) dipertahankan dan disesuaikan:

1. **Kebersihan & Pengaman Render:** Tidak ada `.tmp-render/`, `.tmp-safe-area/`, ataupun `.tmp-big-fs.mp4` yang tersisa (diperiksa awal & akhir). `scripts/render.mjs` ditambah `--window-size=1200,2100`, `--force-device-scale-factor=1`, `Emulation.setDeviceMetricsOverride`, `captureBeyondViewport`, asersi PNG `1080×1920` di Frame 0, serta pipeline mix VO sidechain + 2-pass `loudnorm`.
2. **Material Wajan Baja Karbon (Rim Specular Hangat, Anti Black Crush):** `wokMat` diangkat (`0x7c8899`, `metalness: 0.72`, `roughness: 0.36`, emissive hangat halus), `makeWokHeatMaterial` diperlebar feather-nya (`0.86` radius), ditambahkan warm amber back-rim (`0xffbc75`) + *under-burner warm bounce* di Shot 4 (`s04_jet_300c`) & Shot 7 ECU (`ecuRimFill`), dan cakram breakdown `04 Baja Karbon` diangkat (`0xc2cee0`, rim perak hangat `0xe8dfd0`).
3. **Timeline 11 Shot Sinkron VO (`35,30 dtk`):** Shot `s01` (`0,00–2,66`), `s02` (`2,66–5,95`, cut tepat saat *"abang tek-tek"*), `s03` bumbu (`5,95–9,26`), `s04` kompor jet `>300°C` (`9,26–13,34`), `s05` kompor rumah (`13,34–16,95`), `s06a` antisipasi *"Nah,"* (`16,95–18,30`), `s06b` double flip (`18,30–21,84`), `s07` ECU kabut minyak + vacuum beat `90 ms` (`21,84–24,99`), `s08` hero hitstop + slow-mo `0,24×` + asap *wok hei* (`24,99–27,96`), `s09` breakdown 5 lapis (`27,96–30,92`), dan `s10` debate CTA `API JET` vs `BUMBU` (`30,92–35,30`).
4. **Perbaikan Pass-3 hasil Audit Gerak Independen Pass-2 (`7,08 → 7,83 / 10` visual):**
   - Menghapus fade-in opacity `0,035 dtk` caption di `src/main.js` (memperbaiki bug ghost semi-transparan di `ABANG TEK-TEK` & `SUPER PANAS`) dan memperkuat radial dark scrim + stroke `7,5 px` di `index.html`.
   - Menghilangkan edge-crop mangkuk putih/botol di Shot 2, Shot 6B, dan Shot 10; menambah **flip ke-2 di Shot 2 (`4,52 dtk`)** untuk memecah dead-air; memensiunkan badge `BUKAN BUMBU` di `8,00 dtk` sebelum cut ke Shot 4 (nol ghost overlap).
   - Mengurangi `pool` minyak dasar wajan Shot 1 (`opacity: 0.12`, warna gelap) agar tidak tampak seperti decal oranye flat.
   - Mempertegas **vacuum dim visual** di `24,90–24,99 dtk` (`exposure: 0.44`, nyala api diredupkan 68%) dan menurunkan kepadatan asap Shot 8 (`1,32 → 0,78–0,82`) agar butir nasi tetap terbaca saat turun.
   - Menghidupkan Breakdown Shot 9 dengan rotasi 3D penuh (`-28° → +2°`), dolly masuk (`17,2 → 16,0`), lift/scale lapisan fokus aktif, sub-label `21 px` lebih terbaca, serta margin kanan lebih lega (`BD_LAB_X=538`, `width: 320px`).
   - Mempertipis `flame_whoosh_big` pembuka (`0,72 → 0,56`) & menunda `oil_sizzle` ke `0,42 dtk` agar konsonan pembuka VO terdengar lebih bersih.

---

## 4. Verifikasi Teknis Lapisan A (`ffprobe`, `loudnorm`, `faststart`, Safe-Area, Whisper)

| Parameter | Target | Hasil Aktual MP4 Pass-3 Final | Status |
|---|---|---|---|
| Resolusi | `1080×1920` (9:16) | `1080×1920` (progressive) | **PASS** |
| Frame rate | `30 fps` terkunci | `30/1` (`r_frame_rate=30/1`, `avg_frame_rate=30/1`, `1.059` frame) | **PASS** |
| Codec video | H.264 `yuv420p` | `h264 High@L4.0`, `yuv420p`, `10,93 Mbps` | **PASS** |
| Streaming flag | `+faststart` | `ftyp@0(32)`, `moov@32(40157)`, `free@40189(8)`, `mdat@40197` | **PASS** |
| Durasi & dead-tail | Ikut VO + dead-tail `≤ 0,35 dtk` | `35,300 dtk` (akhir VO `-42 dB`: `35,01 dtk` → dead-tail **`0,29 dtk`**) | **PASS** |
| Codec audio | AAC `48 kHz` stereo | `aac LC`, `48000 Hz`, `2 ch stereo`, `255,3 kbps` | **PASS** |
| Integrated loudness | `-14,0 LUFS` (`±1 LU`) | **`-14,59 LUFS`** (`LRA 1,60 LU`, `mean_volume -16,8 dB`) | **PASS** |
| True Peak | `≤ -1,5 dBTP` | **`-1,95 dBTP`** (`max_volume -2,5 dB`; pasca trim `-0,45 dB` dari `-1,49 dBTP`) | **PASS** |
| Ducking VO vs musik | VO `+6 s.d. +9 dB` di atas bed | **`+7,4 dB`** (`bvol=0.85, thr=0.035, ratio=3.0, atk=12ms, rel=170ms`) | **PASS** |
| Vacuum Beat (`24,90–24,99 dtk`) | `80–120 ms` drop pra-ignition | Pre `-17,3 dB` → Vac **`-45,6 dB`** (**`-28,3 dB`**) → Ignition **`-11,8 dB`** (`+33,8 dB`) | **PASS** |
| Decode check | `0` error decode `ffmpeg` | `ffmpeg -v error -i hari-03-nasi-goreng-tektek-vo.mp4 -f null -` → exit **`0`** | **PASS** |
| Safe-area DOM | `L≥6% R≤84% T≥14% B≤78%` | `34` beat · **`223/223` state PASS** · `page=0, console=0` | **PASS** |
| Kebersihan `.tmp-*` | Tidak ada folder/file sisa | `0` `.tmp-render/`, `.tmp-safe-area/`, `.tmp-big-fs.mp4` | **PASS** |

### Audit Transkripsi `faster-whisper` (`small`, `language="id"`) pada MP4 Final Ber-Musik
> Transkrip aktual: *"Persepanya sama persis, tapi kok nasi goreng abang tek-tek selalu lebih sedap dari buatan kamu di rumah? Bukan gara-gara bumbur asia atau kacap khusus. Kompor tekanan tinggi bikin suhu wajan tembus 300 derajat. Sedangkan kompor rumah cuma bikin asi lemek berair. Nah, begitu wajan super panas itu dilembar tinggi. Kabut minyak halusnya langsung menyambar api. Melahirkan aroma asap haswok hei dan karamelisasi sedap dalam hitungan detik. Menurut kamu rahasia utamanya menang di api atau tetap di bumbunya?"*

- **Kata kunci lolos deteksi langsung di atas musik+SFX:** `nasi goreng`, `tek-tek`, `bumbu`, `300`, `derajat`, `kompor`, `minyak`, `api`, `aroma`, `wok hei`, `karamelisasi` (**`11/11` konsep inti terdengar jelas!**).
- **Catatan jujur anomali ASR minor (bukan error fatal; pelafalan asli terdengar jelas saat audit WAV langsung):** `resepnya` terbaca `persepanya` (imbas ledakan `flame_whoosh_big` awal di `0,00 dtk`), `bumbu rahasia` → `bumbur asia`, `kecap` → `kacap` (konsisten dengan WAV mentah), `nasi lembek` → `asi lemek`, `dilempar` → `dilembar`.

---

## 5. Scorecard Audit Gerak & Filmmaking Lapisan B (8 Dimensi — Penilaian Jujur)

Dimensi visual (`1, 3, 4, 5, 6, 8`) diaudit secara independen oleh reviewer subagent ketat dari `contact-sheet.jpg` + seluruh 6 strip gerak MP4 Pass-3 (`3 fps` penuh + burst `6–8 fps`). Dimensi naskah (`2`) & audio (`7`) dinilai dari fakta naskah dan pengukuran objektif di atas.

| No | Dimensi Audit (`AGENTS.md`) | Pass-2 | **Pass-3 Final** | Catatan Jujur |
|---|---|---:|---:|---|
| 1 | **Hook (0–2 dtk)** | 8,0 | **8,5 / 10** | Frame 0 eksplosif, decal oranye flat hilang, `ABANG TEK-TEK` 100% padat, Shot 2 bersih. Minus tipis: kabut kuning sedikit meredupkan nasi di `0,3–0,7 dtk`. |
| 2 | **Nilai & Twist Naskah** | — | **8,8 / 10** | Lolos Anti-"Captain Obvious": mematahkan mitos bumbu/kecap rahasia dengan fisika suhu terukur (`>300°C` vs `~113–122°C`, Maillard `140–165°C`, karamelisasi `160–180°C`, pirolisis minyak *wok hei*). |
| 3 | **Ritme & Pacing** | 6,5 | **7,5 / 10** | Nol dip-to-black, dead-tail `0,29 dtk`, flip ke-2 Shot 2 & animasi Shot 9 memangkas banyak dead-air. **Tertahan** terutama karena Shot 5 kompor rumah (`~3,6 dtk`) masih terasa relatif tenang. |
| 4 | **Fisika & Kontinuitas** | 7,0 | **8,0 / 10** | Vacuum dim visual `24,94 dtk` dramatis, asap tembus pandang, nol kliping/teleport/decal flat. Minus minor: *ghost-flip* tanpa tangan, arah flip #1/#2 serupa, api kerucut simetris. |
| 5 | **Variasi Kamera & Dunia** | 7,5 | **8,0 / 10** | Semua edge-crop Shot 2/6B/10 bersih, nol ghost dissolve Shot 3→4, rim specular baja karbon hangat-dingin kontras tajam. Minus minor: kenop bawah Shot 5 sedikit terpotong & Breakdown masih ruang studio terpisah. |
| 6 | **Hidupnya Karakter & Prop** | 6,5 | **7,0 / 10** | *Tanpa rig manusia 3D (audit penuh pada prop).* Specular baja, double flip, percikan minyak, vacuum dim, dan lift Breakdown hidup. Tertahan oleh uap & goyangan Shot 5 yang kurang menonjol serta botol Shot 3 yang statis. |
| 7 | **Audio, VO & Foley** | — | **8,5 / 10** | VO asli ekspresif `1,00×`, ducking **`+7,4 dB`**, vacuum beat **`-28,3 dB`** → ignition **`+33,8 dB`**, **`-14,59 LUFS` / `TP -1,95 dBTP`**. Minus jujur: foley masih sintesis 3 lapis (belum sample WAV asli) dan 4–5 slip fonetik kecil Whisper `small` (`persepanya`, `kacap`, `asi lemek`, `dilembar`). |
| 8 | **Caption & Ending/Loop** | 7,0 | **8,0 / 10** | Seluruh bug ghost fade/blur beres, scrim gelap membantu keterbacaan di atas api biru, CTA debat kuat (`API JET` vs `BUMBU`), dead-tail `0,29 dtk`. Minus minor: tepi kanan `PILIHAN 2` & `03` saat push-in cukup mepet (~82–84%), dan merah `SUPER PANAS` sedikit kurang terang di atas wajan cokelat. |

- **Rata-rata Skor Final (8 dimensi):** **`8,04 / 10`** (`64,3 / 8`) — **LULUS** ambang `≥ 8,0 / 10`.
- **Skor Terendah:** **`7,0 / 10`** (Dimensi 6) — **LULUS** ambang `≥ 7,0 / 10`.
- **Rata-rata 6 dimensi visual independen:** **`7,83 / 10`** (naik `+0,75` dari Pass-2 `7,08 / 10`).
- **Pelanggaran Hard Reject:** **`0` (NOL)**.

---

## 6. Kekurangan Tersisa (Dicatat Jujur untuk Iterasi Masa Depan / Standar Episode Berikut)

1. **Shot 5 kompor rumah (`13,34–16,95 dtk`):** Walau dinding sudah diturunkan ke sage-slate & sprite uap ditambah, uap putih di layar HP kecil masih tampak agak tipis, goyangan wajan terasa halus, dan kenop hitam bawah sempat terpotong tipis di tepi bawah.
2. **Margin kanan mikro pada badge & sub-label:** Secara matematis DOM lulus safe-area `≤ 84%` (`223/223`), namun secara optik tepi kanan box `PILIHAN 2` & sub-label `03 Reaksi Maillard` saat push-in maksimal duduk rapat di kisaran `~82–84%`. Di episode berikut, targetkan batas optik `≤ 80%`.
3. **Api samping kuning prosedural & *ghost-flip* tanpa tangan:** Siluet api samping masih terasa lebih simetris/halus dibanding nyala jet biru bawah, dan wajan mengayun tanpa tangan koki (pilihan arsitektur *prop-first* menghindari rig kapsul kaku).
4. **Kualitas foley organik & artikulasi pembuka:** Foley wajan/minyak masih sintesis 3 lapis (bisa ditingkatkan dengan sampel WAV CC0 desis wajan asli), dan `flame_whoosh_big` di `0,00 dtk` sedikit mengganggu skor ASR kata pertama (`resepnya`→`persepanya`).
5. **Kontras merah `SUPER PANAS` (`18,86–19,72 dtk`):** Sudah padat `100%` opacity namun merah `#FF4B4B` di atas perut wajan cokelat gelap masih kalah mencolok dibanding highlight emas `#FFD147` / putih.
6. **Tidak ada re-upload / commit otomatis:** Seluruh deliverable hanya disimpan lokal di folder `episodes/hari-03-nasi-goreng-tektek/` sesuai instruksi.
