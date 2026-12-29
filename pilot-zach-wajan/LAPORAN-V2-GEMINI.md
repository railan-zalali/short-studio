# LAPORAN SINKRONISASI VO GEMINI — `pilot-zach-wajan-v2-gemini`

Sinkronisasi penuh voiceover Gemini baru (`audio\vo_gemini_puck.wav`) ke proyek `pilot-zach-wajan-v2` dengan **retime video mengikuti VO**, **nol time-stretch**, dan **tanpa menimpa satu pun file V1/V2 asli**.

---

## 1. Output Utama & File Pendukung Baru

| File | Keterangan |
|---|---|
| **`output\pilot-zach-wajan-v2-gemini.mp4`** | Video final (`1080×1920`, `60 fps`, `29,60 dtk`, `18,68 MB`, `H.264 yuv420p`, `AAC stereo 48 kHz`, `-14,1 LUFS`, True Peak `-1,9 dBFS`) |
| **`output\audio-v2-gemini.wav`** | Master audio 48 kHz stereo (`29,60 dtk`, `5,42 MB`): VO Gemini + musik tegang di-*duck* + SFX 3 lapis + Pre-Impact Vacuum Beat |
| **`audio\vo_gemini_timed.wav`** | VO Gemini Puck ter-trim (`29,590 dtk`, `48 kHz` mono `pcm_s16le`, `highpass=60 Hz`, **stretch `1,00×`**) |
| **`audio\vo_gemini_words.json`** | Timestamp per kata (`64 kata`) hasil `faster-whisper` (`small`, `id`, `word_timestamps=True`) |
| **`audio\vo_gemini_segments.json`** | Metadata trim, batas onset/offset energi, dead-tail, dan transkrip segmen |
| **`output\stills-v2-gemini\`** | 14 PNG keyframe `1080×1920` lintas seluruh 7 shot |
| **`index-gemini.html`**, **`src\main-gemini.js`**, **`src\shots-gemini.js`** | Halaman & timeline 3D/caption/SFX ter-retime khusus Gemini (berbagi `human.js`, `props.js`, `materials.js`, `textures.js`, `anim.js` tanpa mengubah file asli) |
| **`scripts\prepare-vo-gemini.py`** | Skrip trim silence presisi + resampling 48 kHz + ekstraksi timestamp Whisper |
| **`scripts\generate-audio-gemini.mjs`** | Engine audio 3 lapis + ducking + Vacuum Beat tersinkronisasi |
| **`scripts\test-safe-area-gemini.mjs`** | Uji otomatis safe-area 9:16 untuk seluruh 91 state caption & mikro-disclaimer |
| **`scripts\render-gemini.mjs`** | Renderer Playwright + FFmpeg (`1080×1920` terverifikasi dengan `Emulation.setDeviceMetricsOverride`, `clip`, asersi PNG IHDR frame 0, `loudnorm=I=-14:TP=-2.2:LRA=11`) |

**Integritas file asli:** Seluruh file V1 & V2 (`output\pilot-zach-wajan.mp4`, `output\pilot-zach-wajan-v2.mp4`, `output\audio-v2.wav`, `src\shots.js`, `src\main.js`, `scripts\render.mjs`, `index.html`, `audio\vo_gemini_puck.wav`, dsb.) tetap utuh — seluruh file V1/V2 masih bertimestamp asli (`12/29/2026 8:38:34 AM`).

---

## 2. Penyelesaian Selisih Durasi (31,45 dtk → 29,60 dtk)

- **Time-stretch VO:** **`1,00×` (NOL / tidak di-stretch sama sekali)** agar warna suara, intonasi, dan emosi asli Gemini Puck tetap 100% natural.
- **Total silence yang dipangkas:** **`1,861 dtk`** (hanya pada bagian lead/tail mati dan **digital zero `-120 dB` murni** — napas alami pada `21,74–22,04 dtk` sekitar `-50 dB` serta jeda dramatis `"kuat / atau pecah?"` di `30,08–30,38 dtk` tetap dipertahankan utuh).

| Titik Potong (waktu raw `vo_gemini_puck.wav`) | Durasi Dipangkas | Alasan & Hasil di `vo_gemini_timed.wav` |
|---|---|---|
| Lead `0,000 → 0,180 dtk` | **`0,180 dtk`** | Menyisakan `0,050 dtk` sebelum onset kata pertama (`0,230 dtk` raw) |
| Jeda 1 `16,080 → 16,860 dtk` (dalam jeda `1,26 dtk`) | **`0,780 dtk`** | Digital zero `-120 dB` murni; menyisakan pocket **`0,480 dtk`** (`15,74 → 16,22 dtk`) untuk Vacuum Beat `95 ms` + `skillet_clang_hero` + pantulan sebelum `"Panah mental"` |
| Jeda 2 `24,240 → 25,000 dtk` (dalam jeda `1,16 dtk`) | **`0,760 dtk`** | Digital zero `-120 dB` murni; menyisakan pocket **`0,400 dtk`** (`23,21 → 23,61 dtk`) untuk Vacuum Beat `85 ms` + `tin_pierce_in`/`out` sebelum `"Langsung jebol tembus"` |
| Tail `31,310 → 31,451 dtk` | **`0,141 dtk`** | Menyisakan **dead-tail `0,280 dtk`** pada WAV (`0,290 dtk` pada MP4 `29,60 dtk`, memenuhi batas `≤ 0,35 dtk`) |
| **Total** | **`1,861 dtk`** | `31,451 − 1,861 = 29,590 dtk` (video final `29,600 dtk`) |

- Kepadatan VO Gemini: `64 kata / 29,59 dtk = 2,16 kata/dtk` (berada tepat di target brief `28–32 detik`).

---

## 3. Retiming 7 Shot, Caption & SFX/Vacuum Beat

Setiap batas shot, aksi utama, whip-cut, SFX 3 lapis, dan caption berwarna dipetakan langsung ke `audio\vo_gemini_words.json` **dikoreksi terhadap onset energi RMS `-42 dB`** (mencegah caption pasca-jeda muncul terlalu awal akibat bias timestamp Whisper, misalnya `"panah"` pada `16,04 dtk` Whisper vs onset akustik `16,22 dtk` → caption dipasang di `16,20 dtk`).

| Shot | Range V2 | Range Gemini (Dur) | Perubahan | Timing VO & Beat Aksi Utama |
|---|---|---|---|---|
| **1 — Hook OTS** | `0,00–2,15` | **`0,00–2,72` (`2,72 dtk`)** | `+0,57 dtk` | `0,05–2,49`: *"Wajan game nahan peluru, sanggup tahan panah?"* · `T_RELEASE = 2,38 dtk` (`bow_twang`) |
| **2 — Follow-Cam** | `2,15–4,30` | **`2,72–5,38` (`2,66 dtk`)** | `+0,51 dtk` | `2,85–5,15`: *"Panah melesat 200 km per jam."* · Pill `200 KM/JAM` pop `3,50 dtk` (tepat di kata `"200"`) |
| **3 — Knock 3/4** | `4,30–6,20` | **`5,38–7,72` (`2,34 dtk`)** | `+0,44 dtk` | `5,50–7,57`: *"Banyak mengira besi pasti menang."* · Ketukan `6,26 dtk` (`"besi"`) & `7,16 dtk` (`"menang"`) |
| **4 — Laser Cutaway** | `6,20–10,92` | **`7,72–14,24` (`6,52 dtk`)** | `+1,80 dtk` | `7,88–14,01`: *"Padahal bukan bahannya, tapi ketebalannya. 4,5 mili, lawan 0,6."* · Laser `9,40–10,46 dtk` · `4,5 MM` `11,18 dtk` · `0,6 MM` `12,50 dtk` · `7,5× LEBIH TEBAL` `13,27 dtk` |
| **5 — Hero Impact** | `10,92–15,98` | **`14,24–20,92` (`6,68 dtk`)** | `+1,62 dtk` | `14,47–15,74`: *"Di wajan besi cor tebal."* → **Vacuum `15,78–15,875` (`95 ms`)** → **`skillet_clang_hero` + hitstop `15,88 dtk`** → `ricochet_zing` `16,06` → `16,22–20,68`: *"Panah mental, tapi besi cor getas. Bikin retak dan tangan terhentak."* (`iron_crack` `18,92`, tangan mengibas `19,52–20,92`) |
| **6 — Thin Pot** | `15,98–18,96` | **`20,92–24,94` (`4,02 dtk`)** | `+1,04 dtk` | `21,23–23,21`: *"Sementara di panci aluminium tipis."* → **Vacuum `23,25–23,335` (`85 ms`)** → **`tin_pierce_in` `23,34`** → **`tin_pierce_out` `23,50`** → `23,61–24,76`: *"Langsung jebol tembus!"* (`pot_clatter` `23,92`) |
| **7 — Hero CTA** | `18,96–22,34` | **`24,94–29,60` (`4,66 dtk`)** | `+1,28 dtk` | `25,14–29,31`: *"Kalau pakai busur kompaun baja, menurutmu wajan ini kuat atau pecah?"* · Pill `KUAT` `27,86 dtk` · `PECAH?` `28,84 dtk` · Dead-tail `0,29 dtk` |

**Transisi:** Nol `dip-to-black` (`FADES = []`). Whip-cut rapat (`≤ 0,085 dtk` half-width) pada `[2,72, 5,38, 7,72, 14,24, 20,92, 24,94]`.

**Perbaikan teknis penting saat render:** Capture pertama dengan Playwright default menghasilkan `1062×1768` akibat pembatasan tinggi jendela Chrome Windows. `scripts\render-gemini.mjs` diperbaiki dengan `Emulation.setDeviceMetricsOverride`, `--window-size=1200,2100`, `--force-device-scale-factor=1`, `clip: 1080×1920`, serta asersi PNG IHDR frame 0 sebelum merender penuh `1.776` frame.

---

## 4. Hasil QA Teknis (Lapisan A) — LULUS SEMUA

| Parameter | Hasil Terverifikasi pada File Final | Target | Status |
|---|---|---|---|
| **Resolusi & FPS** | `1080×1920` (9:16), `60/1 fps` (`1.776` frame), `yuv420p` | `1080×1920`, `60 fps`, `yuv420p` | **PASS** |
| **Durasi & Ukuran** | `29,600 dtk`, `19.583.196 byte` (`18,68 MB`, `5,29 Mbps`) | `28–32 dtk` | **PASS** |
| **Faststart (`moov`)** | `moov_pos: 36` sebelum `mdat_pos: 48265` | `+faststart` | **PASS** |
| **Stream Audio** | `aac`, stereo `2 ch`, `48.000 Hz`, `29,589 dtk` | AAC stereo `48 kHz` | **PASS** |
| **Loudness (`ebur128`)** | Integrated **`-14,1 LUFS`**, LRA `3,9 LU` | Sekitar `-14 LUFS` | **PASS** |
| **True Peak (`ebur128`)** | **`-1,9 dBFS`** (`volumedetect` `max_volume: -2,1 dB`, `mean_volume: -16,8 dB`) | `≤ -1,5 dB` | **PASS** |
| **Dinamika Vacuum Beat** | Vacuum 1 (`15,79–15,86 dtk`): `-44,42 dB` → CLANG: `-12,42 dB` (**`+32,0 dB`**); Vacuum 2 (`23,26–23,32 dtk`): `-45,33 dB` → Pierce: `-17,23 dB` (**`+28,1 dB`**) | Drop `80–120 ms` tajam | **PASS** |
| **Integritas Decode** | `ffmpeg -v error -i ... -f null -` → **`DECODE_EXIT=0`**, `0` console/page error | `0` error | **PASS** |
| **Safe-Area Caption** | **`91/91` state caption & mikro-disclaimer PASS** (`L≥64,8`, `R≤907,2`, `T≥268,8`, `B≤1497,6`) | `100% PASS` | **PASS** |
| **Audit Whisper MP4 Final** | **`MISSING: []`**, **`PANAS_BUG: False`** (`wajan`, `peluru`, `panah`, `besi`, `ketebalannya`, `mental`, `retak`, `tangan`, `panci`, `tipis`, `tembus`, `pecah` semua terbaca) | `100%` kata kunci | **PASS** |

*Catatan transkrip Whisper:* Pada audio MP4 final, `"jebol"` dieja fonetis `"jubol"` oleh model `faster-whisper small` dan `"compound"` dieja `"kompown"` (`"pakai"` → `"pake"`), pola ejaan serapan yang wajar serupa V2 (`"jibol"`, `"kompon"`).

---

## 5. Catatan Audit Gerak Lapisan B (Transparansi Visual)

Inspeksi langsung video `output\pilot-zach-wajan-v2-gemini.mp4` (`2,5 fps` penuh + `6 fps` pada benturan wajan `14,8–17,5 dtk` & panci tipis `22,9–24,7 dtk`):

- **Sinkron & fisika inti (PASS):**
  - Nol `dip-to-black`, whip-cut tegas, dead-tail `0,29 dtk`.
  - Benturan wajan (`15,88 dtk`): hitstop dengan lenturan batang panah terlihat jelas, pantulan berotasi di pusat massa (CoM) ke kiri-bawah jauh dari wajah/leher karakter.
  - Panci aluminium tipis (`23,34–23,50 dtk`): panah benar-benar **tembus keluar** membawa sisa momentum ke kanan, sementara panci terhempas dan jatuh dari meja.
  - Cutaway laser diegetik (`4,5 MM`, `0,6 MM`, `7,5× LEBIH TEBAL`) terbaca tajam.
- **Poin observasi (tidak diubah karena tugas ini khusus sinkronisasi VO tanpa merombak visual V2):**
  - *Warisan V2:* Pada Shot 1 (`0,0–2,4 dtk`) batang panah & tangan penarik berada di luar tepi kiri frame (identik dengan kamera `src\shots.js` V2); transisi ripple merah ke retakan oranye di Shot 5 cukup cepat (`~0,16 dtk`); lengan kiri menahan tepi luar wajan tanpa pegangan kuping.
  - *Efek perpanjangan durasi (`22,34 → 29,60 dtk`):* Ritme lebih tenang (`2,16 kata/dtk`), sehingga ada jeda visual orbit agak panjang sebelum laser Shot 4 (`7,72–9,36 dtk`), sebelum panah masuk di Shot 6 (`20,92–23,20 dtk`), dan sebelum pill `KUAT` muncul di Shot 7 (`24,94–27,86 dtk`).
  - *Skor visual jujur audit gerak (7 dimensi non-audio):* rata-rata **`7,84 / 10`** (Hook `6,5`, Nilai/Twist `9,0`, Ritme `7,2`, Fisika `8,2`, Variasi Kamera `8,5`, Karakter `7,0`, Caption/Ending `8,5`). Jika suatu saat ingin naik ke V3, 3 peningkatan paling efektif adalah: (1) geser kamera Shot 1 agar panah terpasang di tali terlihat penuh sejak Frame 0, (2) tambah micro-event/percepatan di awal Shot 4/6/7, dan (3) cross-fade ripple ke retakan + beri margin ekstra `R≤82%` untuk pill `PECAH?`.

---

## 6. Perintah Render Ulang Versi Gemini

```powershell
Set-Location "D:\Railan\apl\short-studio\pilot-zach-wajan"

# 1. Trim silence + resample 48 kHz + Whisper word timings
python scripts/prepare-vo-gemini.py

# 2. Uji safe-area seluruh 91 state caption & mikro-disclaimer
node scripts/test-safe-area-gemini.mjs

# 3. Render ulang 1080x1920 @ 60 fps (-14 LUFS, TP <= -1,5 dB)
node scripts/render-gemini.mjs --fps=60 --format=png --out=pilot-zach-wajan-v2-gemini.mp4
```
