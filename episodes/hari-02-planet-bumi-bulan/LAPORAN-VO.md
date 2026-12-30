# LAPORAN PRODUKSI PASS-2 + VO — HARI 2: Semua Planet Muat di Antara Bumi & Bulan?

- **Episode ID:** `hari-02-planet-bumi-bulan`
- **Gaya:** Kurzgesagt (*planets-to-scale*) + insert `/graph` (kurva orbit elips Bumi–Bulan)
- **Status Audio:** VO asli (`episodes/vo-hari-02-planet.wav`, `1,00×` tanpa *time-stretch*) + musik & SFX 3 lapis (*sidechain ducking* `+7,52 dB`, *vacuum beat* `85 ms`)
- **Isolasi Folder:** 100% berada di `c:\Railan\short-studio\episodes\hari-02-planet-bumi-bulan\`. MP4 Pass-1 (`hari-02-planet-bumi-bulan.mp4`) dan `LAPORAN.md` Pass-1 tetap utuh (tidak ditimpa). Tidak ada perubahan pada root/`src`/`scripts`/`docs`/`AGENTS.md`/episode lain, dan tidak ada upload/posting.

---

## 1. Deliverable Pass-2 + VO

| File | Keterangan | Ukuran |
|---|---|---:|
| [hari-02-planet-bumi-bulan-vo.mp4](file:///c:/Railan/short-studio/episodes/hari-02-planet-bumi-bulan/hari-02-planet-bumi-bulan-vo.mp4) | Video final Pass-2 + VO (`1080×1920`, `30 fps`, H.264 `yuv420p` `+faststart`, AAC `48 kHz` stereo, `34,20 dtk`) | `9,21 MB` (`9.655.462` B) |
| [stem-musik-sfx.wav](file:///c:/Railan/short-studio/episodes/hari-02-planet-bumi-bulan/stem-musik-sfx.wav) | Stem terpisah musik + SFX 3 lapis PCM 16-bit `48 kHz` stereo (`34,20 dtk`) | `6,26 MB` (`6.566.448` B) |
| [audio/vo_timed.wav](file:///c:/Railan/short-studio/episodes/hari-02-planet-bumi-bulan/audio/vo_timed.wav) | VO `1,00×` tanpa stretch (hanya pangkas silence awal `0,110 dtk` + highpass `65 Hz`, dead-tail `0,18 dtk`) | `3,13 MB` (`3.283.278` B) |
| [config/config.json](file:///c:/Railan/short-studio/episodes/hari-02-planet-bumi-bulan/config/config.json) | Konfigurasi durasi, timeline VO, cue visual, skala astronomi NASA, limiter `-1,8 dBTP` | — |
| [config/words_ref.json](file:///c:/Railan/short-studio/episodes/hari-02-planet-bumi-bulan/config/words_ref.json) | 29 beat caption kinetik hasil `faster-whisper small` (`id`) + koreksi onset RMS `10 ms` | — |
| [contact-sheet.jpg](file:///c:/Railan/short-studio/episodes/hari-02-planet-bumi-bulan/contact-sheet.jpg) | Grid 4×4 frame kunci dari `hari-02-planet-bumi-bulan-vo.mp4` | `197 KB` (`201.883` B) |
| `qa/` | Bukti audit otomatis & gerak: `motion_part1_3fps.jpg`, `motion_part2_3fps.jpg`, `burst_jupiter_8fps.jpg`, `burst_earthslip_8fps.jpg`, `burst_loop_end_6fps.jpg`, `loop_compare.jpg`, `verify_vacuum_85ms.jpg`, `verify_final_3.jpg`, `safe_area_report.json`, `audio_mix_audit.json` | — |
| [hari-02-planet-bumi-bulan.mp4](file:///c:/Railan/short-studio/episodes/hari-02-planet-bumi-bulan/hari-02-planet-bumi-bulan.mp4) | **MP4 Pass-1 tetap utuh** (`26,80 dtk`, `7.729.913` B, timestamp `2026-12-29 16:19:41`) | `7,37 MB` |

---

## 2. Verifikasi Teknis (Lapisan A — `ffprobe`, Decode, Loudness, Safe-Area, Whisper)

### Spesifikasi `ffprobe`
- **Container:** MP4 (`mov,mp4,m4a,3gp,3g2,mj2`), **`+faststart` PASS** (`ftyp@0`, `moov@32`, `free@38445`, `mdat@38453`)
- **Video:** `h264` (`High`), `1080×1920` (9:16), `yuv420p`, `30/1 fps` terkunci (`avg_frame_rate=30/1`), `nb_frames=1026`, `duration=34.200000 s`, bitrate total `2.258.587 bps`
- **Audio:** `aac` (`LC`), `48000 Hz`, `2 ch` (stereo), `nb_frames=1605`, `duration=34.200000 s`
- **Full Decode Test (`ffmpeg -v error -f null -`):** **`DECODE CLEAN: 0 errors`**

### Loudness (`ebur128=peak=true`) & Balance Mix
| File / Metrik | Nilai Terukur | Target | Status |
|---|---:|---:|---|
| `hari-02-planet-bumi-bulan-vo.mp4` | **`-14,0 LUFS`**, Peak **`-1,7 dBFS`**, `LRA 2,3 LU` | `-14 ±1 LUFS`, `≤ -1,5 dBTP` | **PASS** |
| `stem-musik-sfx.wav` | **`-19,2 LUFS`**, Peak **`-2,3 dBFS`**, `LRA 3,6 LU` | Headroom stem | **PASS** |
| Ducking balance (`voOverBedDb`) | VO `-15,37 dB` vs bed `-22,89 dB` (**`+7,52 dB`** selama `23,36 dtk` bicara aktif) | `+6 s.d. +9 dB` | **PASS** |
| Vacuum beat `85 ms` (`19,995–20,080 s`) di stem | Pre-riser `-18,51 dBFS` → vac `-76,90 dBFS` (**`-58,39 dB`**) → slam `-11,41 dBFS` (**`+65,49 dB`**) | Turun tajam `80–120 ms` | **PASS** |

*Catatan teknis audio:* Batas `alimiter` dan `mp4TargetTruePeak` diturunkan dari `-1,6` ke `-1,8 dBTP` sebelum render final agar pasca-encode AAC tetap aman di bawah `-1,5 dBTP` (terukur `-1,7 dBFS`).

### Safe-Area, Astronomi & Sinkronisasi VO
- **Safe-area universal (`L≥65, R≤907, T≥269, B≤1498`):** **`1.026 / 1.026 frame = 100% PASS`** (`failCount: 0`, tersimpan di `qa/safe_area_report.json`).
- **Overlap Planet (`__QA_STATE__.maxOverlapPx`):** **`0,0000 px`**; sisa setelah 7 planet `17.382 km` (`42,01 px`); margin Bumi kembaran atas/bawah `5,61 / 5,61 px` (`4.640 km` total).
- **Koreksi angka NASA terkoreksi:**
  - 7 planet selain Bumi: **`380.010 km`** (tampil eksak di kartu telemetri `t≈22,58–23,54 dtk`; caption mengikuti ucapan VO bulat `380.000 KM`).
  - Apogee rata-rata Bumi–Bulan: **`405.500 km`** (celah permukaan `397.392 km`).
  - + kembaran Bumi (`12.742 km`): `392.752 km` → sisa **`4.640 km`** (`+2.320 km` atas + `+2.320 km` bawah).
  - Jupiter: `139.820 km` = `10,97×` (**`11× lebar Bumi`**, `≈1.321× volume Bumi`).
- **VO `1,00×` tanpa time-stretch:** `vo-hari-02-planet.wav` (`34,171 dtk`) dipangkas *leading digital silence* `0,110 dtk` (`<-55 dB`), `firstOnset = 0,04 dtk`, `lastOffset = 34,02 dtk`, `deadTail = 0,18 dtk` (`≤0,35 dtk`).
- **Audit Whisper pasca-encode AAC (`faster-whisper small`, `language="id"`):**
  - `KEYWORD_CHECKS`: **`11 / 11 = TRUE`** (`planet`, `tata_surya`, `bumi`, `bulan`, `jupiter`, `11_kali`, `405500`, `380000`, `menyelip`, `4000_km`, `km`).
  - Transkrip mentah Whisper di audio campur: *"Semua planet di Tata Suria, ternyata muat kalau dijajarkan di antara bumi dan bulan. Terdengar mustahil buat kamu kan? Apalagi lebar jupiter saja 11 kali bumi. Tapi saat bulan di titik terjauhnya, jaraknya tembus 405.500 km. Kalau diametr 7 planet lain jublahkan, totalnya cuma 380.000 km. Bahkan kebaran bumi kamu pun masih muat ikut menyelip, dengan sisa 4000 km lebih. Jadi ruang kosong langit malam segila itu. Sampai-sampai!"*
  - *Catatan jujur:* Beberapa kata mengalami salah eja fonetik khas model `small` pada audio bermusik (*"Tata Suria"*, *"diametr"*, *"jublahkan"*, *"kebaran"*), namun seluruh kata benda & angka kunci terdeteksi benar dan terdengar jelas di atas bed (`+7,52 dB`).

---

## 3. Ringkasan Perbaikan yang Dilakukan Selama QA Sesi Ini

Dari audit awal render v1 dan inspeksi independen `3 fps` / `8 fps` pada video MP4:
1. **Perbaikan seam `whipStreak` di frame akhir loop (`34,033 dtk`):** `whipStreak.style.transform` tidak ter-reset setelah transisi `translateX` di Shot 2 sehingga menimbulkan garis bidang cokelat-kemerahan dan celah tepi kanan. Kini `transform` di-reset setiap frame dan transisi loop memakai halo orbital tipis → `burst_loop_end_6fps.jpg` & `loop_compare.jpg` mulus total.
2. **Menghapus jeda kosong `31,9–33,2 dtk` saat `retract`:** `retractStart` (`32,62`), `morphStart` (`32,68`), dan `summaryOut` (`32,66`) dibuat tumpang-tindih dengan kurva `easeOutCubic` sehingga Bumi & Bulan langsung membesar menuju posisi Frame 0 tepat saat planet-planet melesat keluar (`qa/verify_final_3.jpg` panel kanan `t=33,05 dtk`).
3. **Menghapus kliping garis penggaris di tepi kiri (`x=0` saat zoom `1,48×`):** Penggaris kumulatif kiri kini memudar halus saat `camZoom` naik dari `1,00` ke `1,20`.
4. **Keterbacaan & posisi badge macro Earth-slip:** Label `+2.320 km` atas/bawah dibungkus kotak pill gelap berbingkai hijau zamrud agar tajam di layar HP; garis penunjuk `Sisa total 4.640 km` diverifikasi tidak menyentuh teks (`qa/verify_final_3.jpg` panel tengah); badge `✓ MASIH MUAT!` dinaikkan ke `y=326` (pasca menangkap 2 frame overshoot `3,7 px` di `y=308` pada `26,30–26,33 dtk`, menghasilkan `1.026/1.026 = 100% PASS`).
5. **Penguatan ritme visual:** *Push-in* halus + *highlight sweep* banner `397.392 km` + denyut badge `TITIK TERJAUH` di grafik `405.500 km`, *scanning diameter gauge* di Jupiter (`7,05–8,40 dtk`), *pulse* turun biru di awal stack (`17,85 dtk`), dan percepatan masuk Merkurius/Venus/Mars (`18,18 / 18,52 / 18,88`).
6. **Headroom limiter audio:** `alimiter` & `mp4TargetTruePeak` diset `-1,8 dBTP` (menghasilkan `-1,7 dBFS` aktual pasca-encode AAC).

---

## 4. Scorecard Audit Gerak & Filmmaking (Lapisan B — 8 Dimensi)

Inspeksi dilakukan pada MP4 final `hari-02-planet-bumi-bulan-vo.mp4` melalui `contact-sheet.jpg`, `qa/motion_part1_3fps.jpg`, `qa/motion_part2_3fps.jpg`, `qa/burst_jupiter_8fps.jpg`, `qa/burst_earthslip_8fps.jpg`, `qa/burst_loop_end_6fps.jpg`, `qa/loop_compare.jpg`, `qa/verify_vacuum_85ms.jpg`, dan `qa/verify_final_3.jpg`.

| No | Dimensi Audit | Skor | Bukti & Catatan Jujur |
|---:|---|---:|---|
| 1 | **Hook (0–2 dtk)** | **8,6 / 10** | Frame 0 langsung bergerak (Bumi & Bulan menjauh, laser merah menembak, ticker `42.000 → 405.500 km`, caption `SEMUA PLANET DI` solid sejak Frame 0), diikuti siluet hantu planet `1,25 dtk`. |
| 2 | **Nilai & Twist Naskah** | **9,2 / 10** | Fakta NASA terkoreksi (`380.010 km`, apogee `405.500 km`, `11× lebar Bumi ≈ 1.321× volume`, dan twist kembaran Bumi menyelip menyisakan `4.640 km`). |
| 3 | **Ritme & Pacing** | **8,1 / 10** | Zero *dip-to-black* panjang, seam loop & void `1,2 dtk` sudah diatasi, `deadTail = 0,18 dtk`. *Minus jujur:* laju bicara VO alami `2,12 kata/dtk` sedikit lebih santai dibanding target naskah ideal `2,6–3,4 kata/dtk`, sehingga segmen kartu grafik `15,38–17,68 dtk` (`2,3 dtk`) dan `earth_slip` akhir (`27,7–29,7 dtk`) masih relatif tenang meski sudah diberi *push-in* dan *sweep*. |
| 4 | **Fisika & Kontinuitas** | **9,3 / 10** | `maxOverlapPx = 0,0000`, proporsi NASA eksak, *vacuum dim* `85 ms` (`qa/verify_vacuum_85ms.jpg` panel tengah `20,04 dtk`) + slam flash & shockwave (`20,12 dtk`) terverifikasi langsung, `Sisa total 4.640 km` bebas silang garis. |
| 5 | **Variasi Kamera & Dunia** | **8,8 / 10** | 6 bahasa kamera berbeda (*wide chasm*, *ECU Jupiter vs Earth*, *graph insert + orbit ellipse*, *full-column stack*, *macro 3,45–3,62× Earth-slip*, *cosmic pull-back loop*). Kliping penggaris kiri sudah bersih. |
| 6 | **Hidupnya Karakter & Prop** | **8,4 / 10** | Tanpa karakter rig kapsul; planet berotasi, bintang parallax 3 lapis, komet, *ring-flex* Saturnus, *scanning gauge* Jupiter, dan partikel lock. *Minus jujur:* tekstur planet masih prosedural 2D (bukan peta foto NASA 3D WebGL). |
| 7 | **Audio, VO & Foley** | **8,4 / 10** | VO asli `1,00×` jernih di atas bed (`+7,52 dB`), `-14,0 LUFS`, `-1,7 dBFS`, *vacuum beat* `85 ms` (`+65,49 dB` lonjakan di stem), 11/11 keyword Whisper lulus. *Minus jujur:* `LRA 2,3 LU` agak padat karena kompresi/limiter, dan SFX masih sintesis prosedural (belum dicampur sample WAV rekaman foley luar angkasa/logam nyata). |
| 8 | **Caption & Ending/Loop** | **8,9 / 10** | Safe-area `1.026/1.026 = 100% PASS`, sinkron RMS `±0,06 dtk`, highlight cyan/gold/red kontras, pill `+2.320 km` tajam, *seamless loop* mulus tanpa seam (`loop_compare.jpg` presisi). *Minus jujur:* caption menampilkan `380.000 KM` mengikuti ucapan VO sementara telemetri menampilkan `380.010 km` eksak, dan transkripsi otomatis beat `b25` (`SISA 4.640 KM LEBIH!`) menggabung 4 kata/angka singkat mengikuti frasa lisan. |

- **Rata-rata Skor:** **`8,71 / 10`** (**LOLOS ≥ 8,0**)
- **Skor terendah:** **`8,1 / 10`** (**LOLOS, tidak ada `< 7/10`**)
- **Pelanggaran Hard Reject:** **0**

---

## 5. Daftar Kekurangan Jujur (Apa Adanya)

1. **Tempo VO asli `2,12 kata/dtk` (`34,20 dtk`):** sedikit di bawah pedoman umum `2,6–3,4 kata/dtk` di `AGENTS.md`, namun sesuai brief wajib dipertahankan **`1,00×` tanpa time-stretch** agar warna suara dan prosodi alami tetap utuh.
2. **`✓ MASIH MUAT!` masih menumpuk sebagian di atas bola Uranus** pada shot macro `earth_slip` (`t=26,18–30,25 dtk`) karena Uranus & Neptunus memenuhi tengah frame; sudah digeser ke `y=326` agar tidak melanggar batas atas safe-area (`269 px`) bahkan di puncak pantulan spring.
3. **Sub-label kecil di kartu grafik `405.500 km`** (`Perigee..Apogee`, label sumbu) dan teks atribusi sumber NASA di bawah caption cukup kecil bila dilihat sekilas di layar HP lebar 180 px, namun angka hero (`405.500 km`, `380.010 km`, `4.640 km`, `11× LEBAR BUMI`) tetap sangat dominan dan terbaca.
4. **Perbedaan pembulatan lisan vs angka eksak:** caption mengikuti VO (`380.000 KM`, *"sisa 4.000 kilometer lebih"*), sedangkan telemetri & kartu ringkasan menampilkan nilai NASA eksak (`380.010 km`, `392.752 km`, `4.640 km`).
5. **Ejaan fonetik Whisper pada audio campur & `LRA 2,3 LU`:** `faster-whisper small` menulis *"Tata Suria"*, *"diametr"*, *"jublahkan"*, *"kebaran"* pada mix final (11/11 keyword wajib tetap `true`). Dinamika `LRA` cukup rapat (`2,3 LU`) untuk menjaga loudness `-14,0 LUFS` dengan true peak `-1,7 dBFS`.
6. **Tekstur & SFX prosedural:** planet dirender 2D Canvas prosedural dan foley 3 lapis dihasilkan secara matematis (tanpa sample WAV foley eksternal).
