# LAPORAN PILOT — "Bisakah wajan menahan panah?" (`pilot-zach-wajan`)

Video explainer 3D kartun vertikal 9:16 bergaya `zach-d-films` dalam Bahasa Indonesia telah selesai dikerjakan, **disinkronkan presisi dengan Voiceover (VO) unggahan Railan**, lolos uji otomatis safe-area caption, dan dirender penuh ke MP4 **1080×1920 @ 60 fps**.

> [!NOTE]
> **Catatan Skenario Visual:** Proyek ini adalah animasi *what-if* visual (eksplorasi perbedaan ketebalan visual antara wajan besi dan panci tipis dalam konteks kartun 3D), **bukan** uji balistik atau klaim fakta keamanan definitif.

## 1. Status Isolasi & Output

Seluruh file pilot berada eksklusif di dalam `C:\Railan\short-studio\pilot-zach-wajan\`. Tidak ada file asli `C:\Railan\short-studio\` maupun plugin `animation-skills` yang diubah atau dihapus. Dependensi Node menggunakan directory junction `node_modules` → `C:\Users\ASUS\.gemini\config\plugins\animation-skills\kit\node_modules` (`three@0.169.0`, `playwright@1.49.1`, `@fontsource/montserrat@5.1.0`) serta memakai ulang binary Chromium cached (`ms-playwright\chromium-1260\chrome-win64\chrome.exe`) dan model `faster-whisper-small` lokal tanpa download baru.

Output utama di dalam folder pilot:
- **`output\pilot-zach-wajan.mp4`** — **video final dengan VO Railan + SFX + musik latar auto-ducked** (`1080×1920`, `60 fps`, `20,0 dtk`)
- **`output\pilot-zach-wajan-no-vo.mp4`** — cadangan versi sebelumnya tanpa VO (`24,0 dtk`, SFX/musik saja)
- **`output\audio.wav`** — master audio final gabungan VO + SFX + musik (`48 kHz` stereo, `20,0 dtk`, `3,66 MB`)
- **`audio\vo_source.wav`** — salinan file VO asli unggahan Railan (`17,131 dtk`, `24 kHz` mono PCM WAV)
- **`audio\vo_timed.wav`** — track VO terpotong rapi di jeda senyap (`48 kHz` stereo, `20,0 dtk`, tanpa *time-stretch* / ubah pitch)
- **`audio\vo_words.json`** — timestamp per kata hasil transkripsi lokal `faster-whisper-small`
- **`output\stills\`** — 14 PNG frame kunci tiap shot (sinkron dengan timeline 20,0 dtk final)
- **`vo-script.txt`** — naskah VO asli lengkap dengan panduan timing awal
- **`LAPORAN.md`** — laporan verifikasi ini

## 2. Spesifikasi Terverifikasi (`ffprobe` + `ffmpeg`)

Hasil verifikasi langsung pada `C:\Railan\short-studio\pilot-zach-wajan\output\pilot-zach-wajan.mp4`:

| Parameter | Nilai Terverifikasi |
|---|---|
| Container / Format | `mov,mp4,m4a,3gp,3g2,mj2` (`isom`, `faststart`) |
| Ukuran File | `10.728.878 byte` (~`10,23 MB`) |
| Durasi | `20.000000` detik (video), `19.989333` detik (audio) |
| Bitrate Total | `4.291.551 bps` (~`4,29 Mbps`) |
| Codec Video | `h264` (`libx264`, profile `High`, level `4.2`, CRF `17`, preset `medium`) |
| Resolusi & Pixel Format | `1080×1920` (9:16), `yuv420p`, progressive |
| Frame Rate | `60/1` fps (`avg_frame_rate=60/1`, `1.200` frame) |
| Codec Audio | `aac` (`LC`), stereo (`2 ch`), `192 kbps`, **`48000 Hz`** (`938` frame) |
| Loudness / Volume (`volumedetect`) | `mean_volume: -17.0 dB`, `max_volume: -1.3 dB` |
| Integritas Decode (`ffmpeg -v error -f null NUL`) | `exit 0` (tanpa error) |

### Alasan FPS: 60 fps (Feasible)
Adaptasi engine `zach-d-films` berjalan murni deterministik terhadap `t` pada resolusi native `1080×1920` dengan GPU hardware D3D11 (`Intel(R) Iris(R) Xe Graphics`). Kecepatan render `~3,69 fps` (termasuk `EffectComposer`, `MSAA 4×`, `BokehPass`, `UnrealBloomPass`, `PCFSoftShadowMap 2048×2048`, grading, dan pipe PNG ke FFmpeg), sehingga **1.200 frame @ 60 fps** selesai dalam **355,0 detik (~5,9 menit)**.

## 3. Penyesuaian Sync VO (`17,131 dtk` → `20,000 dtk`)

Agar suara asli Railan tetap 100% natural (tanpa *time-stretch* atau perubahan pitch), `scripts/generate-audio.mjs` hanya memotong di dua jeda senyap terverifikasi (`silencedetect` + `faster-whisper`) menggunakan *cosine crossfade* `12 ms` untuk memberi ruang dramatis pada dua benturan utama, lalu menambahkan *outro sting*:
1. **Segmen 1 (`00.00–09.58s` asli → `00.00–09.58s` video):** *"Bisakah wajan menahan panah? Banyak yang mengira, besi pasti selalu menang. Tapi ketebalan yang menentukan. Di wajan besi tebal,"*
2. **Jeda dramatis `+0,80 dtk` (`09.58–10.38s`):** tepat untuk benturan **slow-mo `CLANG` wajan besi** di `09.72s` + percikan api + *red force ripple*.
3. **Segmen 2 (`09.58–12.96s` asli → `10.38–13.76s` video):** *"panah langsung mental. Sementara di panci tipis,"*
4. **Jeda dramatis `+0,60 dtk` (`13.76–14.36s`):** tepat untuk **robekan `CRUNCH/RIP` panci tipis** di `13.86s` & `14.12s`.
5. **Segmen 3 (`12.96–17.131s` asli → `14.36–18.531s` video):** *"langsung tembus. Wajan menang, tapi jangan coba di rumah."*
6. **Outro sting (`18.53–20.00s`):** *hold* senyum hero shot sampai akor penutup mereda bersih.

Audio latar & sub drone otomatis di-*duck* hingga `35%` saat VO aktif berbicara, dengan filter `highpass=75Hz` + kompresi vokal ringan (`2.2:1`) pada VO agar tetap jernih dominan di depan.

## 4. Ringkasan 6 Shot & Caption Timed (Sinkron VO)

| Shot | Waktu | Visual & Aksi | Caption Timed (`Montserrat ExtraBold`, 1–3 kata) | Transisi |
|---|---|---|---|---|
| **1 — HOOK** | `00.00–02.12s` | Pemanah (kiri, ber-hood & quiver) membidik karakter (kanan, kaus mustard) yang memegang wajan besi di depan dada. Ujung panah melayang di udara di depan wajan. | `00.10–01.10`: `BISAKAH WAJAN`<br>`01.10–02.08`: `MENAHAN PANAH?` | Whip cut (`02.12s`) |
| **2 — MISKONSEPSI** | `02.12–05.20s` | Close-medium karakter tersenyum pede sambil mengetuk belakang wajan dua kali (`03.62s` tepat kata *"besi"* dan `04.22s`). | `02.18–03.45`: `BANYAK MENGIRA`<br>`03.55–04.22`: `BESI PASTI`<br>`04.22–04.98`: `SELALU MENANG` | **Dip to black** (`04.94–05.48s`) |
| **3 — TWIST** | `05.20–07.95s` | Potongan melintang bentuk-L berdampingan: `WAJAN / TEBAL` (besi gelap + kaliper oranye) vs `PANCI / TIPIS` (aluminium mengilap + kaliper navy). | `05.46–06.84`: `TAPI KETEBALAN`<br>`06.84–07.82`: `YANG MENENTUKAN` | Whip cut (`07.95s`) |
| **4 — MEKANISME (slow-mo)** | `07.95–11.90s` | Panah meluncur kiri→kanan, menghantam pusat wajan (`09.72s`), memicu percikan emas, *red force ripple*, recoil wajan & *shake*. Panah memantul utuh kembali ke kiri-tengah; karakter kaget lalu tersenyum lega. | `08.16–09.65`: `WAJAN BESI`<br>`09.65–11.78`: `PANAH MENTAL` | Whip cut (`11.90s`) |
| **5 — PEMBANDING** | `11.90–15.62s` | Panci aluminium tipis berpegangan horizontal di pedestal kayu gelap. Panah sama menembus dinding depan (`13.86s`) dan keluar belakang (`14.12s`, kelopak logam 3D + serpihan); ekor & ujung panah utuh di frame. | `12.06–13.78`: `PANCI TIPIS`<br>`13.78–15.50`: `LANGSUNG TEMBUS` | Whip cut (`15.62s`) |
| **6 — PAYOFF** | `15.62–20.00s` | Full-body hero shot: karakter mengangkat wajan tinggi dengan senyum lebar, pemanah menurunkan busur dan mengangkat jempol lurus ke atas (`+Y`). | `15.78–16.78`: `WAJAN MENANG`<br>`16.88–17.75`: `JANGAN COBA`<br>`17.75–19.70`: `DI RUMAH` | Fade-out audio |

## 5. Naskah Voiceover Kata per Kata

> **"Bisakah wajan menahan panah? Banyak yang mengira, besi pasti selalu menang. Tapi ketebalan yang menentukan. Di wajan besi tebal, panah langsung mental. Sementara di panci tipis, langsung tembus. Wajan menang — tapi jangan coba di rumah!"**

*(Selaras dengan rekaman VO unggahan Railan di `audio\vo_source.wav`.)*

## 6. Ringkasan QA

- **Uji otomatis Safe-Area Caption (`scripts/test-safe-area.mjs`):** `PASS` pada **42/42 state caption** (margin `L >= 64.8px`, `R <= 907.2px`, `T >= 268.8px`, `B <= 1497.6px` pada `1080×1920`).
- **Audit Visual Stills (3 putaran + spot-check akhir):** `0 FAIL` (*Round 1*: 12 FAIL → *Round 2*: 3 FAIL → *Round 3*: 0 FAIL, 9 PASS, 5 MINOR → spot-check `01`/`02`/`09`: **3/3 PASS**, tanpa regresi). Detail tekstur wajan *planar-UV*, panci aluminium *brushed*, kayu pedestal bebas stretch, contact AO di bawah kaki & stand, langit biru studio konsisten, dan *rim light* telah diverifikasi.
- **Console / Page Errors:** `0`.
- **Integritas MP4 final:** `decode_exit=0`, `mean_volume: -17.0 dB`, `max_volume: -1.3 dB`.

## 7. Cara Render Ulang (Perintah Persis)

```powershell
Set-Location "C:\Railan\short-studio\pilot-zach-wajan"

# 1. Uji safe-area seluruh 14 beat caption
node scripts/test-safe-area.mjs

# 2. Regenerasi audio VO + SFX + musik ducked ke output\audio.wav
node scripts/generate-audio.mjs

# 3. Render ulang 14 stills kunci ke output\stills\
node scripts/render.mjs --stills

# 4. Render ulang video final 1080x1920 @ 60 fps (audio 48 kHz AAC)
node scripts/render.mjs --fps=60 --format=png --out=pilot-zach-wajan.mp4
```

## 8. Keterbatasan Apa Adanya

1. **Sinkronisasi Berbasis Silence Split:** VO dipotong otomatis di jeda senyap (`9.58s` & `12.96s` dari `vo_source.wav`) untuk memberi ruang dramatis pada benturan slow-mo dan tembus panci; tidak ada perubahan kecepatan atau pitch suara asli.
2. **Visual Karakter Prosedural:** Beberapa detail primitif khas kartun `zach-d-films` tetap terasa ringan di close-up ekstrem (mis. sambungan siku/lutut kapsul di sudut tajam `03`/`04` dan kelopak logam keluar panci tipis yang halus di `12`).
3. **Skenario Visual *What-If*:** Animasi ini murni ilustrasi *what-if*, bukan klaim hasil pengujian keamanan nyata.
