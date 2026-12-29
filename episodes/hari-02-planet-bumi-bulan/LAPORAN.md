# LAPORAN PRODUKSI — HARI 2: Semua Planet Muat di Antara Bumi & Bulan?

- **Episode ID:** `hari-02-planet-bumi-bulan`
- **Gaya:** Kurzgesagt (*planets-to-scale*) + insert `/graph` (kurva orbit elips Bumi–Bulan)
- **Status Audio:** Musik + SFX 3 lapis **tanpa VO/TTS** (VO menyusul dari Railan)
- **Isolasi Folder:** 100% berada di `D:\Railan\apl\short-studio\episodes\hari-02-planet-bumi-bulan\` — tidak ada file root/episode lain yang disentuh, tidak ada package baru diinstall, tidak ada upload.

---

## 1. Deliverable

| File | Keterangan | Ukuran |
|---|---|---:|
| [hari-02-planet-bumi-bulan.mp4](file:///D:/Railan/apl/short-studio/episodes/hari-02-planet-bumi-bulan/hari-02-planet-bumi-bulan.mp4) | Video final `1080×1920`, `30 fps`, H.264 `yuv420p` `+faststart`, AAC `48 kHz` stereo (musik+SFX saja) | `7,37 MB` (`7.729.913` B) |
| [stem-musik-sfx.wav](file:///D:/Railan/apl/short-studio/episodes/hari-02-planet-bumi-bulan/stem-musik-sfx.wav) | Stem terpisah PCM 16-bit `48 kHz` stereo dengan headroom untuk merge VO | `4,91 MB` |
| [config/config.json](file:///D:/Railan/apl/short-studio/episodes/hari-02-planet-bumi-bulan/config/config.json) | Konfigurasi durasi, layout, skala astronomi NASA, timestamp *vacuum beat*, hitstop, SFX | — |
| [config/words_ref.json](file:///D:/Railan/apl/short-studio/episodes/hari-02-planet-bumi-bulan/config/words_ref.json) | Caption kinetik *config-driven* (`~2,9 kata/dtk`) siap diswap dengan output `faster-whisper` saat VO masuk | — |
| [contact-sheet.jpg](file:///D:/Railan/apl/short-studio/episodes/hari-02-planet-bumi-bulan/contact-sheet.jpg) | Grid 4×4 frame kunci berurutan | — |
| `qa/` | Bukti inspeksi gerak: `motion_part1_3fps.jpg`, `motion_part2_3fps.jpg`, `burst_jupiter_8fps.jpg`, `burst_earthslip_8fps.jpg`, `burst_loop_end_6fps.jpg`, `loop_compare.jpg`, `stills_a2.jpg`, `stills_b2.jpg` | — |

---

## 2. Verifikasi Teknis (Lapisan A — `ffprobe`, Decode, Loudness, Safe-Area)

### Spesifikasi `ffprobe`
- **Container:** MP4 (`mov,mp4,m4a,3gp,3g2,mj2`), `+faststart` terverifikasi (`moov` 30.369 B **sebelum** `mdat` 7.699.504 B)
- **Video:** `h264` (`High`), `1080×1920` (9:16), `yuv420p`, `30/1 fps` terkunci (`avg_frame_rate=30/1`), `nb_frames=804`, `duration=26.800000 s`, bitrate total `2.307 kbps`
- **Audio:** `aac` (`LC`), `48000 Hz`, `2 ch` (stereo), `nb_frames=1258`, `duration=26.800000 s`
- **Full Decode Test (`ffmpeg -v error -f null -`):** **CLEAN — 0 error**
- **Browser Console / Page Error:** **0 pageerror, 0 console error**

### Loudness (`ebur128=peak=true`)
| File | Integrated Loudness | True Peak | LRA | Target |
|---|---:|---:|---:|---|
| `hari-02-planet-bumi-bulan.mp4` | **`-14,1 LUFS`** | **`-1,8 dBFS`** | `1,6 LU` | `-14 LUFS`, `≤ -1,5 dBTP` — **PASS** |
| `stem-musik-sfx.wav` | **`-18,8 LUFS`** | **`-2,7 dBFS`** | `3,4 LU` | Headroom siap mix VO — **PASS** |

### Bukti Pre-Impact Vacuum Beat (terukur langsung di `stem-musik-sfx.wav`)
- Pre-riser (`14,85–15,08 s`): **`-18,4 dBFS`**
- Vacuum Beat `80 ms` (`15,105–15,165 s`): **`-43,1 dBFS`** (`-24,7 dB` drop mendadak)
- Jupiter Deep Bass Lock (`15,18–15,45 s`): **`-11,5 dBFS`** (**`+31,6 dB`** lonjakan benturan!)

### Safe-Area Universal & Geometrik Astronomi
- **Safe-area (`L≥65, R≤907, T≥269, B≤1498`):** **804 / 804 frame = 100% PASS** (0 pelanggaran caption maupun pill; putaran render 1 sempat menemukan 3 frame overshoot `jupEarth` kiri `59,4 px` di `t=4,97–5,03 s`, sudah diperbaiki dengan clamp `lx ∈ [84, 888-w]`).
- **Overlap Planet (`__QA_STATE__.maxOverlapPx`):** **`0,0000 px`** (seluruh planet berbaris secara tangensial sempurna dengan skala `KM_PX = 980 / 405500 px/km`).
- **Margin Bumi selipan di celah `17.382 km`:** `5,61 px` di atas + `5,61 px` di bawah = **`11,21 px` (`4.640 km`)** sisa celah bersih tanpa tumpang tindih.

---

## 3. Audit Fakta Penting (WAJIB Dibaca Sebelum Rekam VO!)

Saat memverifikasi penjumlahan diameter **NASA Planetary Fact Sheet** secara matematis, ditemukan **ketidaksinkronan angka pada naskah brief**:

| Metrik | Angka di Brief | Fakta NASA (Mean Diameter) | Fakta NASA (Equatorial) |
|---|---:|---:|---:|
| 7 planet selain Bumi | `~367.940 km` | **`380.010 km`** | `387.941 km` |
| + Bumi (`12.742` / `12.756 km`) | `~380.700 km` | **`392.752 km`** | `400.697 km` |
| Jarak apogee rata-rata (pusat–pusat) | `405.500 km` | **`405.500 km`** | `405.500 km` |
| Celah permukaan-ke-permukaan | — | **`397.392 km`** | `397.385 km` |
| Sisa setelah 7 planet | — | **`17.382 km`** | `9.444 km` |
| Sisa setelah 8 planet (+Bumi) | — | **`4.640 km`** | *−3.312 km (tidak muat di rata-rata, hanya muat di apogee maks 406.700 km jika polar/mean)* |

- **Sumber salah hitung brief:** `380.700 - 12.756 = 367.944 km` — kemungkinan angka total 7 planet (`~380k km`) tidak sengaja dikurangi diameter Bumi dua kali.
- **Keputusan render ini:** Agar **nol hard-reject** (*"skala planet dan angka jarak konsisten, tidak ada planet tumpang tindih mustahil"*), seluruh geometri visual, label planet, grafik, dan caption memakai **angka NASA Mean Diameters yang konsisten (`380.010 km` / caption `380.000 KM`, `+Bumi = 392.752 km`, sisa `4.640 km`)**.
- **Rekomendasi saat merekam VO:** Ubah 1 frasa saja dari *"tiga ratus enam puluh delapan ribu kilometer"* menjadi **"tiga ratus delapan puluh ribu kilometer"** (serta catatan bonus: *"ratusan kali Bumi"* untuk Jupiter sebenarnya secara volume `~1.321×` dan diameter `10,97× ≈ 11×`). Jika Railan tetap merekam *"368.000"*, cukup edit 1 token di [config/words_ref.json](file:///D:/Railan/apl/short-studio/episodes/hari-02-planet-bumi-bulan/config/words_ref.json) (meski kurang akurat secara astronomi).

---

## 4. Audit Gerak & Scorecard 8 Dimensi (Lapisan B — `3 fps` & `8 fps`)

Inspeksi dilakukan langsung pada MP4 hasil render melalui `motion_part1_3fps.jpg`, `motion_part2_3fps.jpg`, `burst_jupiter_8fps.jpg`, `burst_earthslip_8fps.jpg`, `burst_loop_end_6fps.jpg`, `loop_compare.jpg`, dan `contact-sheet.jpg`.

| No | Dimensi Audit | Skor | Bukti / Catatan Jujur |
|---:|---|---:|---|
| 1 | **Hook (0–2 dtk)** | **9,0 / 10** | Frame 0 langsung menampilkan Bumi & Bulan menjauh, laser merah menembak turun, ticker `42.000 km → 405.500 km`, caption `SEMUA PLANET` aktif di Frame 0, dan siluet hantu planet berdenyut mulai `1,25 s`. |
| 2 | **Nilai & Twist Naskah** | **9,2 / 10** | Tidak sekadar "muat"; ada skala `11× lebar Bumi` (`≈1.321× volume`), grafik Perigee vs Rata-rata (`384.400 km`) vs Apogee (`405.500 km`), angka exact NASA, dan twist Bumi ikut menyelip menyisakan `4.640 km`. |
| 3 | **Ritme & Pacing** | **8,6 / 10** | Zero *dip-to-black*, transisi *whip/slice/zoom-through* (`0,12 s`), *retract* + *morph loop* tanpa jeda kosong di `25,3–26,8 s`, dead-tail estimasi `0,24 s` (`≤0,35 s`). *Minus kecil:* rentang `t=1,0–2,4 s` masih terasa sedikit tenang dibanding bagian *stack*. |
| 4 | **Fisika & Kontinuitas** | **9,5 / 10** | `maxOverlapPx = 0,0000`, proporsi planet 100% sesuai NASA mean diameters terhadap `405.500 km`, arah cahaya konsisten kanan-atas (termasuk bayangan planet di cincin Saturnus), dan `loop_compare.jpg` mengonfirmasi rotasi Bumi kembali tegak `0 rad` tepat di frame akhir. |
| 5 | **Variasi Kamera & Dunia** | **9,2 / 10** | 6 skala/teknik kamera berbeda: *wide receding chasm*, ECU *Jupiter vs Earth*, *dark cosmic graph insert* + diagram elips, *full-column scale stack*, **3,4× macro ECU** saat Bumi menyelip, dan *cosmic pull-back* kembali ke Frame 0. |
| 6 | **Hidupnya Karakter & Prop** | **8,6 / 10** | Tidak memakai karakter rig; planet berotasi halus, *sparkle* bintang berkelip parallax 3 lapis, komet melintas, *ring-flex* Saturnus, dan *screen shake* + *double shockwave* saat Jupiter mengunci. *Minus kecil:* planet gas memakai tekstur prosedural Canvas2D (bukan *real equirectangular NASA map* berputar 3D penuh). |
| 7 | **Audio, VO & Foley** | **8,0 / 10** | *Vacuum beat* `80 ms` terukur tajam (`+31,6 dB` lonjakan ke *deep bass lock* Jupiter), *ascending chime* tiap planet, loudness MP4 `-14,1 LUFS` / `-1,8 dBFS`, stem terpisah `-18,8 LUFS` / `-2,7 dBFS`. *Minus jujur:* belum ada VO (menunggu rekaman) dan seluruh foley masih sintesis prosedural (belum dicampur sample WAV ruang angkasa nyata); `LRA` MP4 `1,6 LU` agak rapat karena limiter menjaga `-1,8 dBTP` pada musik tanpa jeda VO. |
| 8 | **Caption & Ending/Loop** | **9,0 / 10** | 100% *config-driven* (`words_ref.json`), safe-area `804/804 PASS`, Montserrat ExtraBold dengan highlight cyan/emas/merah sesuai Brand DNA, dan *seamless visual loop* ke Frame 0. *Minus jujur:* timing kata masih estimasi `~2,9 kata/dtk`, perlu disinkron ulang setelah VO direkam. |

- **Rata-rata Skor:** **`8,9 / 10`** (**LOLOS ≥ 8,0**)
- **Dimensi terendah:** `8,0 / 10` (**LOLOS tidak ada `< 7/10`**)
- **Pelanggaran Hard Reject:** **0**

---

## 5. Catatan Jujur Kekurangan

1. **Belum ada Voiceover:** timing caption dan dinamika `LRA` saat ini memakai estimasi naskah (`~2,9 kata/dtk`). Setelah VO masuk, *ducking* vokal akan otomatis meningkatkan dinamika (`LRA`) dan menonjolkan kontras *vacuum beat*.
2. **Koreksi angka `368.000` → `380.000`:** lihat Bagian 3 di atas. Jangan lupa pilih salah satu saat merekam VO agar lisan dan visual sinkron 100%.
3. **Rentang `1,0–2,4 s` relatif lebih tenang:** masih aman karena *ghost silhouettes* sudah muncul di `1,25 s` dan laser berdenyut, namun saat VO masuk nanti bagian ini akan makin padat.
4. **Tekstur planet prosedural 2D:** terlihat bersih dan sangat cocok gaya Kurzgesagt, namun bukan globe WebGL 3D dengan peta foto NASA asli.

---

## 6. Langkah Merge Voiceover Nanti (Tanpa Perlu Ubah Scene!)

1. Simpan rekaman VO yang sudah dipotong keheningan awalnya (`48 kHz` atau `24 kHz` mono) sebagai:
   `D:\Railan\apl\short-studio\episodes\hari-02-planet-bumi-bulan\vo_raw.wav`
2. Jalankan `faster-whisper` (tanpa *time-stretch*) untuk menghasilkan timestamp kata asli → perbarui array `beats` di `config/words_ref.json` (tambahkan warna token `cyan`/`gold`/`red` untuk kata kunci utama).
3. Jika durasi/timestamp VO bergeser >`0,25 dtk`, cukup sesuaikan angka `entryTime` & `vacuumBeat` di `config/config.json` lalu jalankan `node scripts/generate-audio.mjs` dan `node scripts/render.mjs`.
4. Jika durasi VO **sudah pas ~26,5 dtk** (langsung tempel audio ke video yang ada + *sidechain duck* stem):

```powershell
cd "D:\Railan\apl\short-studio\episodes\hari-02-planet-bumi-bulan"
ffmpeg -y -i hari-02-planet-bumi-bulan.mp4 -i stem-musik-sfx.wav -i vo_raw.wav `
  -filter_complex "[1:a]volume=0.82[bed];[2:a]aresample=48000,pan=stereo|c0=c0|c1=c0,volume=1.0,asplit=2[vo_sc][vo_mix];[bed][vo_sc]sidechaincompress=threshold=0.04:ratio=6:attack=15:release=220[bed_duck];[bed_duck][vo_mix]amix=inputs=2:normalize=0:dropout_transition=0,loudnorm=I=-14:TP=-1.6:LRA=11,alimiter=limit=-1.8dB:level=false[aout]" `
  -map 0:v:0 -map "[aout]" -c:v copy -c:a aac -b:a 192k -ar 48000 -movflags +faststart `
  hari-02-planet-bumi-bulan-FINAL-VO.mp4
```

5. Setelah merge VO final, jalankan ulang Lapisan A (`ffprobe`, `ebur128`, decode 0 error) dan audit artikulasi Whisper pada audio final MP4.
