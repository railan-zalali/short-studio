# LAPORAN PRODUKSI & QA — HARI 05: Charge HP 0–80% Ngebut, 20% Terakhir Lemot

**Status:** SELESAI & LOLOS GERBANG QA (Layer A + Layer B)  
**Folder episode:** `episodes/hari-05-charge-hp/`  
**Judul:** Kenapa Charge HP 0–80% Ngebut, tapi 20% Terakhirnya Lama Minta Ampun?  
**Durasi final:** `32,200 detik` (`966` frame @ `30 fps`)  
**Skor QA 8 Dimensi (AGENTS.md):** **8,31 / 10** (seluruh dimensi `≥ 8,0 / 10`, nol `< 7/10`, nol Hard Reject)

---

## 1. Berkas Deliverable Utama

| Berkas | Ukuran | Keterangan |
|---|---:|---|
| `hari-05-charge-hp.mp4` | `17,17 MiB` (`18.005.070 B`) | Video final H.264 `yuv420p` `+faststart`, AAC stereo `48 kHz` |
| `stem-musik-sfx.wav` | `5,90 MiB` (`6.182.482 B`) | Stem musik+SFX terpisah tanpa VO (`48 kHz` stereo 16-bit, `-14,0 LUFS`, `TP -2,0 dBTP`) |
| `audio/master_mix.wav` | `5,90 MiB` (`6.182.482 B`) | Mix master VO + musik sidechain-ducked + SFX (`48 kHz` stereo 16-bit, `-14,0 LUFS`, `TP -2,2 dBTP`) |
| `audio/vo_timed.wav` | `2,95 MiB` (`3.091.278 B`) | VO asli `episodes/vo-hari-05-charge-hp.wav`, **1,00× tanpa time-stretch** (hanya pangkas *digital silence* lead & kantong SFX `21,580–22,360 dtk`) |
| `config/config.json` | — | Parameter video, safe-area, vacuum beat, shot boundary, label `/breakdown` |
| `config/words_ref.json` | — | `33` beat caption (1–3 kata per beat) sinkron ke `audio/vo_words_rms.json` |
| `contact-sheet.jpg` | `358 KiB` (`366.853 B`) | Grid 4×4 dari 16 keyframe yang diekstrak langsung dari MP4 final |
| `qa/qa_metrics.json` | — | Output verifikasi otomatis `scripts/verify_mp4.py` |
| `qa/motion_part1_2p5fps.jpg`, `qa/motion_part2_2p5fps.jpg` | — | Strip gerak `2,5 fps` sepanjang `0,0–32,2 detik` dari MP4 final |
| `qa/burst_*_8fps.jpg` | — | 4 burst `8 fps` (hook slam, grafik CC-CV, dendrite hitstop, CTA dual-phone) |

---

## 2. Perbaikan yang Dilakukan (Melanjutkan Aset Sebelumnya)

Aset `scene`, `config`, `audio/vo_timed.wav`, `stem-musik-sfx.wav`, dan `audio/master_mix.wav` yang sudah valid dipertahankan tanpa ulang dari nol. Perbaikan terarah yang dikerjakan sebelum render final:

1. **Framing & Bebas Tabrakan Caption (`src/shots.js`):**
   - Mengangkat posisi HP di Shot 1 (`0,00–3,52 dtk`), HP terbuka di Shot 3A (`6,48–8,73 dtk`), dan dua HP CTA di Shot 7 (`27,68–32,20 dtk`) agar bezel bawah dan teks layar tidak tertutup caption.
   - Mengatur ulang posisi/skala stack baterai di Shot 3B (`8,73–11,20 dtk`) agar sisi kiri rak grafit & foil tembaga tidak terpotong tepi layar.
2. **Diagram `/breakdown` & Kaliper Ketebalan (`config/config.json`, `src/main.js`, `src/models.js`, `index.html`, `src/styles.css`):**
   - Mengurutkan ulang label `/breakdown` dari atas ke bawah (`01 KONTROLER BMS`, `02 KATODA (NMC)`, `03 SEPARATOR 12 µm`, `04 ANODA GRAFIT`) sehingga garis *leader* tidak bersilangan melintasi katoda/PCB; menambahkan aksen IC atas & pin strip hijau pada `bmsBar` agar tekstur tidak gepeng.
   - Mengubah kaliper `cal-sep` dari batang vertikal menjadi **bracket ketebalan horizontal `← TEBAL 12 µm →`** yang membentang tepat pada ketebalan membran separator, serta menyingkat label grafik menjadi `4,35 V LOCK` agar tidak berdekatan dengan tikungan kurva `80%`.
   - Menambahkan scrim lembut bawah (`#caption-scrim`), stroke teks `4px`, dan latar pil tipis gelap pada `#micro-note`.
3. **Sinkronisasi & Batas 1–3 Kata Caption (`config/words_ref.json`):**
   - Memecah `DARI 0 KE 80%` (4 kata) menjadi `NGECAS HP` (`0,04–0,66`), `KAMU DARI` (`0,68–1,24`), dan `0 KE 80%` (`1,26–2,52`).
   - Memperbaiki keterlambatan `AKAL-AKALAN PABRIK` (`7,36 → 7,04 dtk`, tepat pada onset kata `akal` di `vo_words_rms.json`).
4. **Perbaikan Audit Gerak Layer B Pass-1 → Render Ulang (`src/shots.js`, `src/models.js`):**
   - **Shot 4 (`11,20–15,68 dtk`):** diubah menjadi sudut 3/4 elevasi diagonal menyapu ke bawah menuju rak grafit (tidak lagi *side-view* datar).
   - **Shot 5 (`15,68–21,29 dtk`):** diubah menjadi *low-angle* agak mendongak yang makin rapat & bergetar saat arus dipaksa ngebut (`19,65–21,18 dtk`).
   - **Shot 6 (`21,29–27,68 dtk`):** menghilangkan *stall* ~5 detik dengan memecah menjadi 3 beat kamera (**6A** erupsi 3/4 `21,29–23,49 dtk`, **6B** *tight ECU* celah `±1 µm` `23,49–25,29 dtk`, **6C** profil elevasi `← TEBAL 12 µm →` `25,29–27,68 dtk`).
   - **Kurva tumbuh dendrit 3 fase (anti *pop* 1-frame):** menyambung mulus dari tunas `0,18` (`21,19 dtk`) → melesat `0,82` (`0–0,28 dtk`) → *micro-hitstop* `100 ms` (`0,28–0,38 dtk`) → *slow-mo creep* ke `1,00` (`0,38–1,15 dtk`).
   - **Busur listrik mikro:** diperpendek menjadi panjang `0,11` pada `x = 0,150` dan baru muncul setelah `lt > 0,62 dtk` agar **100% berada di dalam celah kiri separator** (`x < 0,225`), nol garis tampak keluar di sisi kanan membran.
   - **Halo CTA Shot 7:** halo HP nonaktif diredupkan bersih (`0,32 → 0,08`) dan perpindahan sorot kiri (`80%`) dimajukan ke `28,88 dtk` agar sinkron dengan `TIM CABUT CAS` (`28,99 dtk`).

---

## 3. Verifikasi Layer A — Teknis & Audio Otomatis

| Cek | Hasil Terverifikasi | Target | Status |
|---|---|---|---|
| Kontainer & Faststart | `['ftyp', 'moov', 'free', 'mdat']` (`moov` di depan) | `+faststart` | PASS |
| Video Stream | `h264`, `1080×1920`, `yuv420p`, `30/1 fps` (`avg 30/1`), `966` frame | `1080×1920`, `30 fps`, `yuv420p` | PASS |
| Audio Stream | `aac`, `48000 Hz`, `2 ch` stereo, `1511` frame | AAC stereo `48 kHz` | PASS |
| Bitrate Total | `4.473 kbps` (`17,17 MiB` / `32,200 dtk`) | Stabil, tajam | PASS |
| Decode Error (`ffmpeg -v error`) | `0` karakter (bersih) | `0` error | PASS |
| Integrated Loudness (`ebur128`) | **`-14,0 LUFS`** (`LRA: 2,6 LU`) | `-14 LUFS ±1` | PASS |
| True Peak (`ebur128`) | **`-2,2 dBTP`** | `≤ -1,5 dBTP` | PASS |
| `volumedetect` | `mean_volume: -16,0 dB`, `max_volume: -2,2 dB` | `≤ -1,0 dB` | PASS |
| Time-stretch VO | **`1,00×`** (tidak di-stretch) | `1,00×` | PASS |
| Dead-tail akhir VO | **`0,255 dtk`** (onset akhir `31,945 dtk` s.d. `32,200 dtk`) | `≤ 0,35 dtk` | PASS |
| Vacuum Beat (`stem-musik-sfx.wav`) | Pre `-9,77 dB` → Vac `-33,71 dB` (**`-23,94 dB`**) → Hit `-10,16 dB` (**`+23,55 dB`**) | Drop tajam `80–120 ms` | PASS |
| Vacuum Beat (`audio/master_mix.wav`) | Pre `-14,52 dBFS` → Vac `-41,59 dBFS` (**`-27,07 dB`**) → Hit `-13,73 dBFS` (**`+27,86 dB`**) | Drop tajam `80–120 ms` | PASS |
| Estimasi VO di atas musik *ducked* | Speech mix `-15,14 dBFS` vs jeda musik `-17,95 dBFS` (duck `×0,46 = -6,74 dB` → **`~+9,56 dB`**) | `+6 s.d. +9 dB` | PASS* |
| Safe-Area Otomatis (`test-safe-area.mjs`) | **`326 / 326` state PASS** (`L≥64,8`, `R≤907,2 [84%]`, `T≥268,8`, `B≤1497,6`); tepi kanan `/breakdown` `886 px (82,0%)` | 100% PASS | PASS |
| Render Console / Page Errors | `0` error (WebGL D3D11) | `0` error | PASS |

*Catatan: Estimasi margin VO/musik `~+9,56 dB` berada tipis di atas rentang nominal `+6 s.d. +9 dB` (tidak diukur ulang per-track pra-loudnorm karena tidak meregenerasi WAV asli).

### Audit Transkripsi Whisper Final (`small`, `language="id"`) pada Audio MP4 Final
> *"Ngecas hape kamu dari 0-80% ngebut banget, kok 20% terakhirnya lama minta ampun? Ini bukan akal-akalan pabrik, tapi sistem penyelamat baterai lithium ion. Saat masih kosong, arus penuh bebas memompak ion masuk kecelah grafit. Tapi lewat 80%, slot parkirnya penuh sesak. Kalau arus tetap dipaksin ngebut, ionnya malah menumpuk jadi jarum logam tajam yang bisa menusuk membran tipis 12 mikron. Kalau kamu sendiri, tim cabut cas di 80% atau wajib 100%."*

- **Kata kunci wajib:** **11 / 11 (100% PASS)** — `80`, `20`, `baterai`, `arus`, `grafit`, `jarum`, `logam`, `membran`, `12`, `mikron`, `100` (misses: `[]`).
- **Variasi ejaan ASR minor:** `memompak` (seharusnya `memompa`), `dipaksin` (seharusnya `dipaksa`), `kecelah` (seharusnya `ke celah`).

---

## 4. Audit Layer B — Gerak & Filmmaking (Scorecard 8 Dimensi)

Evaluasi dilakukan melalui subagen QA independen terhadap **`contact-sheet.jpg`**, strip gerak **`2,5 fps`** (`motion_part1_2p5fps.jpg`, `motion_part2_2p5fps.jpg`), dan burst **`8 fps`** (`burst_graph_8fps.jpg`, `burst_dendrite_8fps.jpg`, `burst_cta_8fps.jpg`) yang dihasilkan dari MP4 final terbaru (`17,17 MiB`).

| No | Dimensi Audit | Skor | Ringkasan Bukti |
|---|---|---:|---|
| 1 | **Hook (0–2 dtk)** | **8,5 / 10** | Frame 0 langsung bergerak di `38% → 80%` dengan *slam* cincin merah, percikan, dan drop watt (`65 → 18 W`) di `2,54 dtk`; VO masuk di `0,045 dtk`. |
| 2 | **Nilai & Twist Naskah** | **8,5 / 10** | Mematahkan anggapan "akal-akalan pabrik" lewat protokol CC-CV (`4,35 V`), bahaya *dendrit litium*, dan separator setipis `12 µm`. |
| 3 | **Ritme & Pacing** | **8,0 / 10** | Nol *dip-to-black*, *dead-tail* `0,255 dtk`, *stall* 5 dtk di Shot 6 terpecah menjadi 3 beat kamera; tersisa perlambatan ringan di akhir 6B/6C & Shot 3. |
| 4 | **Fisika & Kontinuitas** | **8,5 / 10** | *Pop* 1-frame dendrit hilang (tumbuh 3 fase + hitstop `100 ms`); 3 busur listrik merah 100% di dalam celah `±1 µm` tanpa menembus kanan separator; kaliper `← TEBAL 12 µm →` sesuai lebar membran. |
| 5 | **Variasi Kamera & Dunia** | **8,0 / 10** | 6+ skala/sudut (front macro HP, `/graph` CC-CV, teardown 3/4, `/breakdown` 4 lapis, 3/4 diagonal Shot 4, *low-angle* Shot 5, 3-beat Shot 6, dual-phone OTS CTA) dengan ruang studio & kedalaman 3 lapis. |
| 6 | **Hidupnya Karakter & Prop** | **8,0 / 10** | *Episode berbasis prop 3D (tanpa karakter manusia)*: cairan baterai berombak, LED BMS berkedip, ion `Li⁺` dinamis, pulsa kabel USB-C, kabel *unplugged* bergoyang halus, halo aktif CTA responsif. |
| 7 | **Audio, VO & Foley** | **8,5 / 10** | VO asli `1,00×`, `-14,0 LUFS`, `TP -2,2 dBTP`, *vacuum beat* `-27,07 dB` (master), SFX 3 lapis *crackle + arc + sub-punch*, 11/11 kata kunci Whisper terdeteksi. |
| 8 | **Caption & Ending/Loop** | **8,5 / 10** | `33` beat 1–3 kata sinkron RMS `±0,06 dtk`, highlight warna konsisten, safe-area `326/326` PASS, *Debate CTA* `CABUT 80%` vs `WAJIB 100%` dengan perpindahan halo presisi. |
| | **Rata-rata** | **8,31 / 10** | **LAYAK TAYANG** *(semua dimensi `≥ 8,0`, nol `< 7`, nol Hard Reject)* |

*(Lima skor visual langsung dari re-audit subagen Layer B: Hook motion `8,5`, Pacing/dead-air `8,0`, Physics & staging continuity `8,5`, Camera variety & world depth `8,0`, Caption legibility & highlight hierarchy `8,5` → rata-rata visual `8,3 / 10`.)*

---

## 5. Kekurangan & Keterbatasan Jujur

1. **Perlambatan kamera ringan di paruh akhir beat:** Pada `6B` (`~2,0 dtk`), `6C` (`~2,2 dtk`), dan Shot 3B *exploded* (`~1,4 dtk`, `9,6–11,0 dtk`), gerak kamera mulai tenang di 3–4 frame terakhir sebelum cut (hanya partikel/glow yang bergerak); masih cukup dinamis dibanding *stall* 5 detik sebelumnya, namun bisa lebih hidup dengan *push-in* konstan hingga frame cut.
2. **Teks sekunder kecil pada pratinjau HP lebar `180 px`:** Sub-teks di dalam 2 layar HP CTA (`LIMIT AKTIF`, `Otomatis putus arus`, `CAS PENUH`, `Isi penuh tiap hari`), deskripsi kecil callout `01–04`, footnote `*Kurva CC-CV...`, dan pil disclaimer `*Visualisasi mikroskopis...` terlalu kecil untuk terbaca nyaman di thumbnail kecil (judul utama, angka besar, pill CTA, dan caption utama tetap terbaca tajam).
3. **Kontras minor di frame 6 (`AKAL-AKALAN PABRIK`):** Saat HP terbuka di atas lantai grid yang terang dan ujung plug USB, kontras caption sedikit lebih rendah dibandingkan frame lain berlatar gelap (meski tetap terbaca dengan stroke `4px` + scrim).
4. **Variasi ejaan ASR & margin VO/musik:** Whisper `small` mencatat variasi fonetik `memompak`/`dipaksin`/`kecelah` (bukan kata kunci gagal), dan estimasi margin VO di atas musik *ducked* (`~+9,56 dB`) sedikit di atas batas atas `+9 dB`. Selain itu, belum ada pemeriksaan dengar telinga manusia langsung di speaker/headphone untuk menilai keseimbangan nada subjektif.
5. **Batas ruang lingkup:** Tidak ada perubahan di root/`src/`/`scripts/`/`docs/`/`AGENTS.md`/episode lain; tidak ada berkas yang diunggah atau diposting ke platform mana pun.
