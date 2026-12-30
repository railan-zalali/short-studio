# BLUEPRINT SUTRADARA: AUDIT PROYEK, KALENDER VIRAL 14 HARI & STRATEGI CHANNEL

- **Proyek:** `short-studio` (`1080×1920`, 9:16 Vertical WebGL/Three.js Shorts Engine)
- **Posisi Dokumen:** Dokumen Induk Produksi & Strategi Channel Sains / Teknologi / Geografi / Sejarah Bahasa Indonesia
- **Standar Mutu Wajib:** `AGENTS.md` (Zero Hard-Reject, Scorecard 8 Dimensi `≥ 8,0/10`)
- **Pasangan Dokumen VO:** Lihat `docs/SCRIPT-VO-14-HARI.md` untuk seluruh naskah siap salin-tempel ke Gemini TTS beserta pemetaan pocket SFX & `words_ref.json`.

---

## BAGIAN 1 — ANALISIS MENDALAM PROJECT `short-studio`

### 1.1 Kontrak Kualitas `AGENTS.md` (Garis Merah Sutradara)

Seluruh penilaian dan rencana di dokumen ini tunduk penuh pada aturan keras di `AGENTS.md`. Tidak ada video yang boleh dianggap "selesai" hanya karena berhasil me-render MP4 bebas error konsol. Setiap episode wajib melewati **8 Hukum Mutlak**:

1. **Anti-"Captain Obvious":** Dilarang membuat video yang kesimpulannya sudah tertebak sejak detik pertama. Wajib memuat minimal **1 twist berlawanan intuisi** + **angka skala spesifik yang bisa diverifikasi**.
2. **Hook *In Medias Res* (`0,0 – 2,0 dtk`):** Frame `0` wajib langsung menampilkan gerak, ancaman fisik, atau anomali skala. Kalimat pertama maksimal `1,8 detik` dan langsung membuka *curiosity gap* atau perdebatan.
3. **Ritme Anti Dead-Air (`≤ 1,5 dtk` per Visual Event):** Dilarang menahan gambar statis `>1,2–1,5 detik`. **Nol `dip-to-black`** di tengah video; gunakan *whip-pan* (`≤0,12 dtk`), *match-cut* aksi, *zoom-through*, *diegetic laser slice*, atau *hard-cut* di puncak transien suara.
4. **Kurva Waktu 3 Fase di Momen Benturan (*Hero Impact*):** Wajib melalui (1) *Fast Approach / Follow-Cam* → (2) *Hitstop / Ultra-Slow-Mo* (`0,06–0,12 dtk` atau `0,15×–0,25×`) tepat saat kontak/puncak fenomena → (3) *Kinetic Follow-Through*.
5. **Matriks Variasi `≥ 4` Teknik Kamera + *Hybrid Prop-First*:** Kombinasikan *Dynamic OTS/Establishing*, *ECU Macro*, *Tracking/Follow-Cam*, *Diegetic 3D Cutaway/X-Ray*, serta *Editorial Insert (`/graph`, `/breakdown`, `/vox`)*. Sesuai keputusan arsitektur visual kita, **rig manusia kapsul prosedural dibatasi hanya untuk siluet atau aksi cepat `<1,2 detik`** — dilarang keras close-up statis yang memperlihatkan sambungan bola/kapsul kaku.
6. **Gerbang Fisika *Hard-Reject*:** Rotasi pantulan/serpihan wajib pada **Center of Mass (CoM)** dengan gravitasi terskala slow-motion (`g_eff = g × slowScale²`), prop menempel presisi tanpa melayang, penampang perbandingan wajib lahir secara **diegetik** dari objek 3D aslinya, dan dunia 3D wajib punya *grounding* (lantai/meja/horizon/bayangan kontak, tanpa *crushed black* dan tanpa *edge-crop* canggung).
7. **Sound Design 3 Lapis + *Pre-Impact Vacuum Beat*:** Wajib ada *drop* hening tajam **`80–120 ms`** tepat sebelum puncak benturan/fenomena. Setiap SFX utama terdiri dari *Transient* (`2–8 kHz`) + *Material Body* + *Sub-Bass Weight* (`45–90 Hz`). Mastering final **`-14 LUFS` (`±1 LU`)**, **True Peak `≤ -1,0 dBTP`** (target aman `-1,5 dBTP`), VO menonjol `+6 s.d. +9 dB` di atas musik yang di-*duck*, dan **100% kata kunci VO lolos audit transkripsi `faster-whisper`**.
8. **Caption Kinetik Presisi & Penutup Anti Dead-Tail:** Maksimal `1–3 kata` per beat di dalam safe-area universal 9:16 (`L ≥ 6%`, `R ≤ 84%`, `T ≥ 14%`, `B ≤ 78%` = `x: 65..907 px`, `y: 269..1498 px`), wajib *color-highlight* kata kunci (`#FFD147` emas, `#FF4B4B` merah, `#38E8FF` cyan), sinkronisasi ke kata aktual **`±0,06 detik`**, dan **dead-tail akhir `≤ 0,25–0,35 detik`** dengan *Debate CTA* atau *Seamless Loop*.

---

### 1.2 Audit Jujur Struktur Repo, Pipeline Render & Episode Saat Ini

> **Catatan Temuan Awal Repo:** Folder `docs/` pada workspace PC ini (`c:\Railan\short-studio\docs\`) ditemukan **kosong total** (`0 file`, belum pernah ter-commit pada 3 commit Git yang ada). Di dalam `episodes/BRIEF-HARI-01..03.md` terungkap bahwa draf kalender terdahulu hanya tersimpan di direktori lokal `brain` pada PC lama (`D:\Railan\apl\short-studio` / user `USER`) sehingga hilang saat migrasi ke PC ini. Dokumen ini sekaligus menjadi sumber kebenaran (*single source of truth*) yang ter-commit resmi di Git.

#### A. APA YANG KUAT (Pertahankan & Jadikan Fondasi Utama)

1. **Arsitektur Render Deterministik Berbasis Fungsi Waktu (`window.renderAt(t)`):**
   - Baik pipeline root maupun `episodes/hari-01..03` merender frame demi frame secara murni dari parameter `t` lewat Playwright headless + FFmpeg (`yuv420p`, `+faststart`). Ini menghilangkan *frame drop* WebGL real-time dan menjamin gerakan partikel, kamera, serta *hitstop* 100% presisi di setiap percobaan render.
   - Perbaikan viewport Windows di `pilot-zach-wajan/scripts/render-gemini.mjs` (`Emulation.setDeviceMetricsOverride`, `--window-size=1200,2100`, `--force-device-scale-factor=1`, asersi header PNG frame `0` tepat `1080×1920`) sangat krusial karena mencegah bug pemotongan resolusi layar laptop (`1062×1768`). **Teknik ini wajib menjadi standar baku di semua skrip render episode.**
2. **Gate Otomatis Safe-Area DOM (`test-safe-area.mjs`) & Audio Sintesis Terukur (`generate-audio.mjs`):**
   - Pengujian bounding-box seluruh caption dan label per interval waktu terbukti nyata menangkap *overshoot* `5,6 px` di Hari 2 sebelum rilis.
   - Mesin WAV stereo 48 kHz Node.js + normalisasi 2-pass `loudnorm` FFmpeg mampu menciptakan *Pre-Impact Vacuum Beat* yang terukur tajam (`+28 s.d. +32 dB` lonjakan energi saat benturan).
3. ** Kualitas Eksekusi Episode Hari 1 & Hari 2 (Bukti Metode *Prop-First* Berhasil):**
   - **Hari 1 (`hari-01-layar-hp`, Skor `8,56/10`):** Sangat kuat. Memadukan objek 3D berlapis tanpa karakter kapsul kaku, perambatan retak diurutkan menurut jarak geodesik dari sudut benturan, 32 serpihan kaca berotasi pada titik pusat massa (CoM), dan menggabungkan *exploded breakdown* + *insert graph* dalam satu alur mulus.
   - **Hari 2 (`hari-02-planet-bumi-bulan`, Skor `8,90/10`):** Eksekusi terbaik sejauh ini. Tangensial planet presisi (`maxOverlapPx = 0,0000`), *seamless loop* frame akhir menyambung mulus ke Frame `0`, dan tim render berhasil menangkap **kesalahan matematika fatal pada draf brief lama** (`367.940 km` yang salah hitung dikurangi Bumi dua kali → dikoreksi ke data mean diameter NASA **`380.010 km`** untuk 7 planet, menyisakan `4.640 km` setelah Bumi ikut menyelip di apogee `405.500 km`).
4. **Pipeline Sinkronisasi VO Tanpa Time-Stretch (`pilot-zach-wajan/scripts/prepare-vo-gemini.py`):**
   - Keputusan menjaga kecepatan suara asli Gemini TTS (`1,00×` stretch), memangkas hanya *digital silence* (`-120 dB`) di kantong jeda, serta mengoreksi timestamp `faster-whisper` menggunakan **onset energi akustik RMS `-42 dB`** adalah solusi rekayasa audio kelas profesional. Ini wajib diangkat ke level studio utama.

#### B. APA YANG LEMAH & BERBAHAYA (Wajib Diperbaiki Segera)

1. **JEBAKAN FATAL "Merge VO Pakai `ffmpeg -c:v copy` Tanpa Re-Render":**
   - Di bagian akhir `hari-01/LAPORAN.md` dan `hari-02/LAPORAN.md` tertulis bahwa bila VO asli sudah direkam, video bisa langsung digabung dengan `-c:v copy` tanpa me-render ulang visual. **Sebagai Senior Director, saya TOLAK jalan pintas ini!**
   - **Alasannya:** Caption kinetik di Hari 1–3 sudah **terbakar (*baked*) ke piksel MP4** menggunakan estimasi rata-rata `~2,92 kata/detik`. Eksperimen nyata pada `pilot-zach-wajan-v2-gemini` membuktikan bahwa suara Gemini TTS (`Puck`) berbicara secara organik dengan variasi kecepatan kalimat (`2,16 – 2,65 kata/dtk`). Jika Anda hanya menempelkan VO lewat `-c:v copy`, caption di layar akan mendahului atau tertinggal `0,4 – 1,8 detik` dari ucapan — **langsung melanggar Hard Gate `AGENTS.md` Bab 6.1 (`toleransi ±0,06 detik`)** dan menghancurkan retensi penonton.
   - **Aturan Baru Wajib:** Render *Pass-1* (tanpa VO) hanya boleh dipakai sebagai *visual blocking & stem check*. Begitu WAV Gemini TTS selesai dibuat, **wajib jalankan `faster-whisper` + koreksi RMS onset → update `config/words_ref.json` (dan titik *vacuum/hitstop* di `config.json` bila kalimat bergeser `>0,20 dtk`) → jalankan *Pass-2 re-render* (`~55–75 detik` di GPU) + mix sidechain ducking**.
2. **Inkonsistensi Skema `words_ref.json` & Duplikasi Kode Antar-Episode:**
   - Saat ini 3 episode memakai 3 format JSON berbeda: Hari 1 memakai `{ captions, words }`, Hari 2 memakai `{ schema, beats }`, dan Hari 3 memakai `{ words, captions }` dengan struktur properti berbeda. Ini menghambat pembuatan satu skrip otomatis `sync-vo.py` untuk semua episode.
   - Setiap folder `episodes/hari-XX/` juga menyalin ulang `fonts/*.woff2`, `serve.mjs`, `render.mjs`, dan `test-safe-area.mjs` (~850 baris duplikat per episode).
3. **Kerapuhan Dependensi Lintas-PC pada Hari 3 (`hari-03-nasi-goreng-tektek`):**
   - Berbeda dengan Hari 1 & Hari 2 yang meminjam `node_modules` root secara bersih (`playwright-core` + `/vendor/three/`), Hari 3 mengimpor `playwright` penuh dan `./node_modules/three/...` lokal warisan junction `animation-skills/kit`. Saat folder dipindah dari PC lama (`D:\Railan\apl\...`) ke PC ini (`C:\Railan\...`), ia membawa folder `node_modules` sendiri serta menyisakan direktori sementara `.tmp-render/`, `.tmp-safe-area/`, `.tmp-big-fs.mp4`, dan belum memiliki `LAPORAN.md` final yang terverifikasi bersih.
4. **Absennya `.gitignore` di Root Project:**
   - Ribuan file di dalam `node_modules/`, `frames/frame_00000..00719.png`, dan `.tmp-*` ikut terpantau Git hingga membuat perintah `git status` mengalami *timeout*. Setelah render Hari 3 selesai, tambahkan `.gitignore` untuk mengabaikan `**/node_modules/`, `frames/`, `**/.tmp-*/`, dan `*.tmp*` (tetap simpan `docs/`, kode `src/`, `scripts/`, `config/`, `LAPORAN.md`, dan `contact-sheet.jpg`).
5. **Keterbatasan Foley Sintetis Murni & Rig Karakter Kapsul:**
   - Di `pilot-zach-wajan-v2-gemini`, ketika tempo bicara melambat (`64 kata / 29,59 dtk = 2,16 kata/dtk`), durasi shot melebar sehingga kekakuan sambungan kapsul `human.js` terekspos dan menjatuhkan skor visual ke **`7,84/10` (gagal ambang `8,0`)**, ditambah busur terpotong di tepi kiri pada Shot 1.
   - Foley prosedural Node.js sangat bagus untuk denting metal/laser/space lock, namun terdengar agak sintetis untuk suara organik (pecahan kaca mikro, desis minyak panas, gemuruh air/erupsi). Mulai episode berikutnya, siapkan folder kecil `assets/foley/` berisi 8–12 sampel WAV domain publik (`CC0`) berdurasi `<1,5 dtk` untuk dicampur bersama lapisan sub-bass & transien sintetis Node.js.

#### C. APA YANG HARUS DIBUANG / DIARSIPKAN (Jangan Dipakai Lagi)

| Elemen di Repo Saat Ini | Keputusan Sutradara | Alasan Tegas |
|---|---|---|
| **Root `APEX DROP` Marble Race** (`index.html`, `src/scene.js`, `src/timeline.js`, `frames/*.png`, `output/apex_drop_*.mp4`) | **ARSIPKAN / BUANG DARI PIPELINE AKTIF** | Template balap kelereng bahasa Inggris 12 detik ("PICK ONE COLOR"). Sama sekali tidak relevan dengan positioning channel sains/teknologi/geografi/sejarah Indonesia dan menghabiskan ratusan MB frame PNG di Git. |
| **Root `Seven Mornings` Executive Coach** (`coach.html`, `coach-lines.json`, `src/coach-*.js`, `output/coach/*`) | **ARSIPKAN / BUANG DARI PIPELINE AKTIF** | Template kutipan motivasi bisnis bahasa Inggris ("Grant Callahan"). Mengaburkan fokus studio dan tidak boleh dicampur dengan aset channel. |
| **`pilot-zach-wajan` Versi V1 (`output/pilot-zach-wajan.mp4` & `vo-script.txt`)** | **DILARANG TAYANG** | Melanggar hampir semua aturan `AGENTS.md`: memakai `dip-to-black` di detik `5,8`, kesimpulan datar, dan ditutup kalimat mematikan interaksi *"jangan coba di rumah!"*. (Jika topik Wajan PUBG ingin ditayangkan kelak, wajib *remaster* V3 dari versi V2-Gemini dengan perbaikan framing busur Shot 1 & pemadatan naskah ke `80 kata`). |
| **Penyimpanan Rencana di Luar Repo (`brain/` lokal Antigravity)** | **HENTIKAN TOTAL** | Menyebabkan kehilangan `RENCANA-14-HARI.md` saat berganti PC. Seluruh dokumen kreatif, kalender, dan naskah VO wajib hidup di `docs/` dalam repo Git. |

---

### 1.3 Audit Kolaborasi `short-studio` × `claude-animation-skills`

Saya telah membedah kode sumber plugin `animation-skills` yang terinstal di `C:\Users\ASUS\.gemini\config\plugins\animation-skills\` (`kit/anim.py`, `kit/package.json`, `kit/words.py`, serta ke-15 folder `skills/*`).

#### A. Seleksi Tegas 15 Skill `animation-skills` untuk Channel Ini

| Tier | Nama Skill | Relevansi & Peran Spesifik di Channel Ini |
|---|---|---|
| **TIER 1: SENJATA UTAMA (Wajib Dipakai Rutin)** | **`/vox`** | **Mesin utama pilar Geografi & Sejarah.** Memiliki generator peta timbul dunia berbasis data domain publik Natural Earth + NOAA ETOPO1 (`world.json`), tekstur lipatan kertas, benang merah rute, pin, guntingan *halftone*, dan *highlighter swipe* bergaya stop-motion `12 fps` (`onTwos(t)`). |
| **TIER 1: SENJATA UTAMA** | **`/breakdown`** | **Mesin utama pilar Teknologi & Sains Material/Biologi.** Pola *exploded-view* 3D berlapis dengan *leader lines* dan penomoran `01–06` di sisi kanan sangat efektif membuat penonton *pause* dan *save* video (sudah terbukti di Hari 1 & Hari 3). |
| **TIER 1: SENJATA UTAMA** | **`/kurzgesagt`** | **Mesin utama Astronomi, Skala Ekstrem & Atmosfer.** Estetika kontras tinggi biru-ungu kosmik, *crescent rim lighting*, dan *pill badge* skala presisi (terbukti mencetak `8,9/10` di Hari 2). |
| **TIER 1: SENJATA UTAMA** | **`/graph`** | **Shot Sisipan Wajib (`2,0–3,5 dtk`) di Hampir Semua Episode.** Mengubah angka abstrak (anjloknya friksi aspal, lonjakan G-force, batas tegangan baterai `80%`) menjadi garis kurva yang menggambar diri sendiri sambil angka besarnya berlari naik/turun. |
| **TIER 2: PENDUKUNG SELEKTIF** | **`/zach-d-films`** (`/zach-3d-films`) | **Ambil efek fisik & post-processing-nya, BUKAN ketergantungan pada `human.js`.** Modul `EffectComposer` (`BokehPass`, `UnrealBloomPass`), `rippleOverlay` (gelombang kejut merah), `sparks`, dan helper keyframe `anim.js` sangat bagus. Namun batasi manusia kapsul hanya sebagai siluet skala/aksi `<1,2 dtk`. |
| **TIER 2: PENDUKUNG SELEKTIF** | **`/anthropic`** | **Transisi Sinematik Sejarah (*Locked-Horizon Match-Cut*).** Satu garis lengkung horizon terkunci di piksel yang sama sementara dunia berganti total melalui shader prosedural — sempurna untuk lompatan lintas waktu/benua (mis. langit Tambora 1815 hard-cut ke Eropa bersalju Juni 1816). |
| **TIER 2: PENDUKUNG SELEKTIF** | **`/map-route`** | **Pendukung Geografi Skala Kota/Selat.** Cocok untuk memperlihatkan perbandingan jarak pendek yang terasa dekat di darat/selat (`35 km` Bali–Lombok setara perjalanan komuter kota) dengan kartu jarak/waktu. |
| **TIER 3: TOLAK / JANGAN DIPAKAI** | `/ps2`, `/sims`, `/roblox`, `/low-poly`, `/minecraft`, `/dan-koe`, `/minimalistic-graphics`, `/stick-figure` | **DITOLAK UNTUK CHANNEL INI.** Gaya *retro gaming/meme* (`/ps2`, `/roblox`, `/sims`, `/minecraft`, `/low-poly`) merusak wibawa ilmiah; `/dan-koe` & `/minimalistic-graphics` terlalu kosong abstrak untuk sains fisik; `/stick-figure` memakai mesin Canvas 2D stickman + bash `make.sh` yang bertabrakan dengan identitas 3D/editorial tajam kita. |

#### B. Empat Risiko Teknis Fatal Bila Menggabungkan Keduanya Secara Mentah

1. **Bentrok Versi Three.js (`three@0.175.0` di `short-studio` vs `three@0.169.0` di `animation-skills/kit`):**
   - **DILARANG KERAS** membuat Windows Directory Junction `node_modules` dari `animation-skills/kit/node_modules` ke dalam folder episode `short-studio`, apalagi mencampur import dari keduanya! Selain perbedaan *color management*, unit pencahayaan, dan *postprocessing addons* antara `r169` dan `r175`, junction absolut ke `C:\Users\<NAMA_USER>\.gemini\...` langsung rusak begitu repo dibuka di PC lain (akar masalah yang terjadi di `pilot-zach-wajan` dan `hari-03`).
2. **Ketidakcocokan Mesin Render `HyperFrames` (`kit/anim.py`) dengan Standar `AGENTS.md`:**
   - Seluruh *quick skills* di `animation-skills` (`/vox`, `/breakdown`, `/graph`, `/kurzgesagt`) aslinya dirender melalui `npx hyperframes@0.8.34` menjadi **klip bisu berdurasi 4–6 detik** tanpa audio, tanpa caption kinetik, dan tanpa *Vacuum Beat*.
   - Lebih berbahaya lagi: `kit/anim.py` memakai safe-area Instagram simetris (`SAFE_SIDE = 100 px`, artinya batas kanan mengizinkan teks sampai `x = 980 px` atau **`90,7%`** lebar layar). Pada YouTube Shorts dan TikTok, kolom kanan `84%–100%` (`x > 907 px`) tertutup tombol Like, Dislike, Comment, Share, dan ikon musik! Memakai `anim.py` mentah akan menyebabkan label `/breakdown` atau `/vox` tertutup UI YouTube Shorts.
3. **Ketidakcocokan Pipeline Voice/Timing Bawaan (`Kokoro` & `Parakeet`):**
   - `animation-skills` menggunakan `kokoro-onnx` (suara bahasa Inggris) dan model ASR `Parakeet` via `sherpa-onnx` (`kit/words.py`) yang dioptimalkan untuk fonem Inggris, bukan Bahasa Indonesia.
4. **Perbedaan Kontrak Fungsi Waktu:**
   - Root `short-studio` memanggil `window.renderAtTime(t)`, `zach-d-films` & `episodes/hari-01..03` memanggil `window.renderAt(t)`, sedangkan `HyperFrames` mendengarkan event `hf-seek`.

#### C. Rekomendasi Tegas Arsitektur Kolaborasi: *"Style-Port, Single-Engine"*

> **Keputusan Arsitektur:** Jadikan **`short-studio` sebagai SATU-SATUNYA Mesin Render, Audio, Caption, dan QA**, serta jadikan **`claude-animation-skills` murni sebagai Pustaka Resep Visual, Geometri, Shader & Data (`Read-Only Style Kit`)**.

Pembagian kerjanya secara konkret:
1. **Satu `node_modules` Tunggal di Root `short-studio`:** Seluruh episode hanya menggunakan `three@0.175.0` dan `playwright-core` dari root `c:\Railan\short-studio\node_modules` (dipetakan lewat `/vendor/three/` pada `serve.mjs` seperti pola bersih Hari 1). Nol `npm install` dan nol junction di dalam `episodes/hari-XX/`.
2. **Porting Modul Gaya ke Kontrak `window.renderAt(t)`:**
   - Saat butuh peta `/vox`, salin logika pembuatan mesh kertas (`paperMap`, `popup`, `thread`, `headline`, `onTwos(t)`) dan aset `world.json` ke modul scene episode, lalu jalankan di atas `three@0.175.0` dan kamera deterministik `short-studio`.
   - Saat butuh `/breakdown` atau `/graph`, integrasikan sebagai **1–2 shot diegetik di dalam `shots.js` episode yang sama** (seperti kesuksesan Hari 1 & Hari 3), dengan memaksa batas kanan seluruh label tunduk pada `R ≤ 84%` (`x ≤ 907 px`) dan diuji otomatis lewat `test-safe-area.mjs`.
3. **Standarisasi Satu Skema `config/words_ref.json` & Audio `short-studio`:**
   - Seluruh musik, SFX 3 lapis (+ campuran sampel foley WAV `CC0`), *Vacuum Beat* `80–120 ms`, normalisasi `-14 LUFS`, serta sinkronisasi VO Gemini TTS + `faster-whisper` (`language="id"`, koreksi onset RMS `-42 dB`) dikerjakan 100% oleh pipeline `short-studio`.

---

### 1.4 Contoh Ide Lemah yang Ditolak Sutradara (Benchmark Anti-"Captain Obvious")

Agar standar tim tetap tajam, berikut 3 contoh ide yang sering diusulkan channel edukasi pemula namun **SAYA TOLAK MENTAH-MENTAH** di ruang produksi ini:

1. **DITOLAK:** *"Besi Tebal vs Kaleng Tipis: Mana yang Tembus Dipanah?"* (tanpa twist kerapuhan besi cor) → **Alasan:** Penonton anak SD pun sudah tahu panci tipis pasti jebol dalam `0,5 detik` pertama, lalu langsung *swipe away*.
2. **DITOLAK:** *"Kenapa Langit Berwarna Biru di Siang Hari?"* → **Alasan:** Materi buku IPA kelas 5 SD tanpa konflik harian, tanpa ancaman fisik di Frame `0`, dan mustahil memicu perdebatan di kolom komentar.
3. **DITOLAK:** *"5 Fakta Unik Sejarah Indonesia yang Jarang Diketahui"* → **Alasan:** Format *listicle* kompilasi memecah fokus retensi; begitu fakta ke-2 terasa biasa saja, penonton langsung pergi. Satu Short 28 detik wajib membedah **SATU anomali tajam sampai ke akar mekanismenya**.

---

## BAGIAN 2 — KALENDER KONTEN 14 EPISODE (DIURUTKAN DARI POTENSI VIRAL #1 → #14)

### 2.1 Komposisi Pilar & Peta Strategis Peringkat Viral vs Hari Tayang

Komposisi 14 episode ini dirancang presisi mengikuti jangkar **40% Sains Keseharian / 25% Teknologi & Rekayasa / 20% Geografi Ekstrem / 15% Sejarah Sains & Rekayasa**:
- **Sains (Fisika, Kimia, Astronomi, Biofisika):** **6 Episode (`42,9%`)**
- **Teknologi & Rekayasa Modern:** **3 Episode Murni (`21,4%`)** *(+ irisan rekayasa material kaca di Hari 1 & keselamatan struktur = ~25% efektif)*
- **Geografi & Geofisika Ekstrem (Nusantara & Global):** **3 Episode (`21,4%`)**
- **Sejarah Sains & Rekayasa Peradaban:** **2 Episode (`14,3%`)**

> **Strategi Penjadwalan Cerdas:** Daftar detail di bawah **diurutkan langsung dari Peringkat Potensi Viral #1 (tertinggi) hingga #14**, sekaligus dipetakan ke **Jadwal Tayang Hari 1 s.d. Hari 14**. Hari 1–3 mempertahankan 3 episode yang sudah/sedang di-render agar buffer peluncuran Anda langsung siap, lalu **Peringkat #1 dijatuhkan pada Hari 4** untuk memicu ledakan algoritma gelombang kedua, dan puncak akhir pekan (**Hari 7 & Hari 14**) diisi episode berdaya *share/save* tertinggi.

| Rank Viral | Jadwal Tayang | Pilar | Judul Episode | Gaya Engine Utama | Hook | Retensi | Engage | Produksi | **Skor Viral** | Pola Ending |
|---:|---:|---|---|---|---:|---:|---:|---:|---:|---|
| **#1** | **Hari 4** | Sains Fisika | Kenapa Jalan Aspal Paling Mematikan Justru di 10 Menit Pertama Gerimis? | 3D Macro Tire + Laser Slice + `/graph` | 9,6 | 9,4 | 9,6 | 8,8 | **9,35** | Debate CTA |
| **#2** | **Hari 3** *(Render)* | Sains Kuliner | Kenapa Nasi Goreng Abang Tek-Tek Selalu Lebih Enak dari Buatan Rumah? | 3D Wok Flame (`/zach` FX) + `/breakdown` | 9,5 | 9,2 | 9,7 | 8,6 | **9,25** | Debate CTA |
| **#3** | **Hari 7** *(Minggu 1)* | Sains Biofisika | Tusukan Nyamuk Nggak Terasa Sakit Karena Punya 6 Pisau Bedah Mikro! | 3D Macro Bio-Mech + `/breakdown` + `/graph` | 9,6 | 9,4 | 9,2 | 8,6 | **9,20** | Debate CTA |
| **#4** | **Hari 5** | Teknologi Harian | Kenapa Charge HP 0 ke 80% Ngebut, tapi 20% Terakhirnya Lama Banget? | 3D Battery Dendrite Cutaway + `/graph` | 9,3 | 9,1 | 9,5 | 8,8 | **9,18** | Debate CTA |
| **#5** | **Hari 1** *(Selesai)* | Sains Material | Kenapa Layar HP Tahan Palu di Tengah, tapi Pecah Jatuh Setinggi Lutut? | 3D Glass Impact + `/breakdown` + `/graph` | 9,4 | 9,0 | 9,3 | 8,9 | **9,15** | Debate CTA |
| **#6** | **Hari 9** | Geografi RI | Dikepung Cincin Api Dunia, Kenapa Pulau Kalimantan Nol Gunung Berapi? | `/vox` Map RI + 3D Subduction Slice | 9,4 | 9,1 | 9,6 | 8,3 | **9,10** | Debate CTA |
| **#7** | **Hari 10** | Teknologi Otomotif | Kenapa Mobil Modern Tabrakan Langsung Ringsek, tapi Mobil Tua Utuh? | 3D Accordion Crash + Boron X-Ray + `/graph` | 9,3 | 9,2 | 9,6 | 8,1 | **9,05** | Debate CTA |
| **#8** | **Hari 6** | Geografi RI | Cuma Dipisah Selat 35 Km, Kenapa Hewan Bali & Lombok Beda Dunia? | `/vox` Pop-Up Sundaland + 3D Trench Slice | 9,2 | 9,2 | 9,1 | 8,5 | **9,00** | Seamless Loop |
| **#9** | **Hari 14** *(Minggu 2)* | Sejarah Sains | Letusan Gunung di NTB yang Menghapus Musim Panas Eropa & Melahirkan Sepeda! | `/vox` World Aerosol + `/anthropic` Cut + 3D Wheel | 9,3 | 9,3 | 9,2 | 8,0 | **8,95** | Seamless Loop |
| **#10** | **Hari 2** *(Selesai)* | Sains Astronomi | Semua Planet Tata Surya Muat Dijajarkan di Antara Bumi dan Bulan? | `/kurzgesagt` Scale Stack + `/graph` | 9,0 | 8,9 | 8,6 | 9,2 | **8,93** | Seamless Loop |
| **#11** | **Hari 8** | Sains Gelombang | Kenapa Semut Bisa Selamat Jalan-Jalan di Dalam Microwave yang Menyala? | 3D Standing-Wave Thermal Grid + Macro Scale | 9,3 | 9,0 | 8,8 | 8,4 | **8,88** | Debate CTA |
| **#12** | **Hari 11** | Teknologi Global | 99% Internet Dunia Nggak Lewat Satelit, tapi Kabel Setipis Selang di Dasar Laut! | `/kurzgesagt` Orbit vs `/breakdown` 17mm Cable | 8,9 | 8,9 | 8,7 | 8,8 | **8,83** | Seamless Loop |
| **#13** | **Hari 12** | Sejarah Rekayasa | Rahasia Beton Romawi 2.000 Tahun yang Menambal Retaknya Sendiri di Air Laut! | 3D Concrete Fracture + Lime Clast Crystal | 8,9 | 9,0 | 8,9 | 8,4 | **8,80** | Debate CTA |
| **#14** | **Hari 13** | Geografi Aviasi | Kenapa Hampir Semua Pesawat Komersial Menghindari Terbang di Atas Tibet? | `/vox` Pop-Up Tibet + 3D Altitude Slice | 9,0 | 8,9 | 8,5 | 8,7 | **8,78** | Seamless Loop |

---

### PERINGKAT VIRAL #1 (Jadwal Tayang: HARI 4)
#### Judul: Kenapa Jalan Aspal Justru Paling Licin Mematikan di 10 Menit Pertama Gerimis?
- **Pilar & Gaya Engine:** Sains Fisika Keseharian · `short-studio` 3D Macro Tire/Asphalt + Diegetic Cross-Section + `/graph` Friction Curve
- **Skor Prediksi Sutradara:** Hook `9,6` · Retention `9,4` · Engagement `9,6` · Kemudahan Produksi `8,8` → **Rata-rata: `9,35 / 10`**
- **Hook 0–3 Detik (*In Medias Res*):**
  - *Visual Frame 0:* Kamera rendah menyusuri aspal basah gelap; ban motor miring tajam mengalami *micro-slip* ke samping dalam *slow-motion* memercikkan selaput pelangi tipis tepat `5 cm` di depan lensa (`0,0–1,4 dtk`), lalu *whip-cut* ke hujan deras yang justru mencengkeram ban stabil (`1,4–2,8 dtk`).
  - *Kalimat Pertama VO (`≤1,8 dtk`):* *"Jalan aspal paling licin mematikan justru bukan pas hujan deras, tapi sepuluh menit pertama gerimis!"*
- **Fakta Inti Terverifikasi:**
  - Selama hari-hari kering, pori mikro aspal menimbun tetesan oli mesin, solar, debu silika, dan partikel karet ban.
  - Karena massa jenis minyak/oli (`~0,85–0,90 g/cm³`) lebih ringan daripada air (`1,00 g/cm³`), air gerimis awal belum cukup deras membilasnya, melainkan mengangkat residu oli dari dasar pori ke puncak kerikil aspal menjadi **lapisan emulsi oli-air** yang licin seperti sabun.
  - Berdasarkan pengukuran rekayasa jalan raya, koefisien gesek ban (`μ`) pada aspal kering berkisar **`0,70 – 0,85`**, pada aspal basah hujan deras stabil sekitar **`0,40 – 0,55`**, namun pada fenomena *first rain / oil film* anjlok drastis ke **`0,15 – 0,30`** (mendekati licinnya permukaan es!), sebelum akhirnya terbilas bersih setelah hujan deras mengguyur `15–20 menit`.
- **Alasan Viralnya (Psikologi Penonton Indonesia):**
  - **Stop-Scroll:** Lebih dari 80% rumah tangga Indonesia menggunakan sepeda motor dan hampir semuanya pernah merasakan ban "ngebuang" saat gerimis tanggung.
  - **Watch-to-End:** Penonton penasaran melihat pembelahan mikroskopis pori aspal — bagaimana air yang sedikit justru mengangkat minyak ke atas, lalu kapan jalanan kembali aman.
  - **Comment / Share / Save:** Sangat tinggi *share*-nya ke grup WhatsApp keluarga/komunitas motor sebagai pengingat keselamatan nyata, sementara komentar terbelah soal kebiasaan pengendara saat gerimis turun.
- **Beat Visual & Kamera (Mengikuti `AGENTS.md` — `27,5 dtk`, 8 Teknik/Shot):**

| Rentang (dtk) | Teknik Kamera | Beat Aksi Visual (`≤ 1,5 dtk` per event) | Speed-Ramp / Hitstop / Fisika | Caption 1–3 Kata (Highlight Warna, Safe Area) |
|---|---|---|---|---|
| `0,00 – 2,60` | **1. Low-Angle Tracking ECU** | Frame 0 ban motor miring menggesek film pelangi aspal; `1,35s` koreksi kemudi mikro; `1,85s` percikan gerimis tipis. | Slow-mo `0,35×` di awal slip, partikel air mengikuti vektor tangensial rotasi roda. | `BUKAN HUJAN DERAS` (putih) → `10 MENIT` (`#FF4B4B`) `GERIMIS!` (`#FFD147`) |
| `2,60 – 5,80` | **2. Split Dynamic 3/4 Wheel** | Whip-pan `0,10s` ke ban membelah genangan hujan deras yang bersih (`2,7s`); alur *tread* ban membuang air jernih ke samping (`4,2s`). | Aliran air keluar dari alur ban mengikuti arah putaran roda secara akurat. | `HUJAN DERAS` (`#38E8FF`) → `MALAH LEBIH AMAN?` (putih) |
| `5,80 – 9,60` | **3. Diegetic Laser Slice → Macro Cutaway** | Laser merah membelah blok aspal 3D kering (`5,9s`); kamera *zoom-through* ke lembah pori batu aspal tempat endapan oli hitam & debu karet menumpuk (`7,4s`, `8,7s`). | Irisan lahir langsung dari permukaan jalan Shot 2 (anti blok abstrak melayang). | `PORI ASPAL KERING` (putih) → `TIMBUN OLI` (`#FFD147`) `& DEBU` |
| `9,60 – 14,80` | **4. Macro Fluid Buoyancy X-Ray** | Tetes gerimis pertama jatuh masuk pori (`9,8s`); `11,2s` oli (`0,88 g/cm³`) terangkat mengapung di atas air (`1,00 g/cm³`); `13,4s` menyatu jadi selaput pelangi di puncak agregat batu. | Gaya apung fluida benar: air masuk ke dasar pori, lapisan minyak naik ke puncak kontak. | `GERIMIS TIPIS` (`#38E8FF`) → `ANGKAT OLI` (`#FFD147`) → `JADI SABUN LICIN` (`#FF4B4B`) |
| `14,80 – 18,90` | **5. Hero Impact ECU Contact Patch** | **Vacuum Beat `95 ms` (`14,80–14,895s`)** → karet ban menekan puncak aspal → **Hitstop `0,09s` (`14,90s`)** → ban tergelincir *hydro-oil slide* di atas film tipis tanpa menyentuh batu! | 3 fase penuh: *fast load* → *hitstop* deformasi dinding ban → *kinetic lateral slip*. | `[JEDA SFX 0,45s]` → `BAN KEHILANGAN` (putih) → `CENGKERAMAN!` (`#FF4B4B`) |
| `18,90 – 23,40` | **6. Editorial Insert `/graph`** | Kurva koefisien gesek menggambar tajam: `0,80` (kering) terjun bebas ke zona merah `0,20` di menit `0–10`, lalu naik kembali ke `0,50` saat guyuran deras menit `20+` membilas oli (`21,6s`). | Angka ticker berjalan mulus, seluruh label di dalam `x: 80..890 px` (`R ≤ 84%`). | `GESEK ANJLOK` (`#FF4B4B`) → `0,8 KE 0,2!` (`#38E8FF`) → `BARU BERSIH` (`#FFD147`) |
| `23,40 – 27,50` | **7. Low Hero Dual-Choice OTS** | Hard-cut aksi ke siluet motor menepi berteduh vs motor melaju pelan stabil di jalur bersih; dua pill kontras muncul (`25,1s`, `26,3s`). Berhenti presisi `0,28s` pasca VO. | Lampu rem merah memantul halus di aspal basah (*world grounding* kuat). | `PAS GERIMIS TURUN` (putih) → `MENEPI` (`#38E8FF`) / `LANJUT PELAN?` (`#FFD147`) |

- **Ending & Alasan:** **Debate CTA** (*"Pas gerimis baru turun, kamu tim menepi dulu atau tetap lanjut pelan-pelan?"*). Membelah dua kebiasaan nyata pemotor Indonesia (yang langsung neduh vs yang justru tancap gas biar nggak keburu hujan deras!), mendorong ribuan komentar pengalaman pribadi.
- **Referensi Script VO:** `docs/SCRIPT-VO-14-HARI.md` → **Script #01 (Hari 4)** (`78 kata lisan`).

---

### PERINGKAT VIRAL #2 (Jadwal Tayang: HARI 3 — *Sedang/Selesai Render Pass-1*)
#### Judul: Kenapa Nasi Goreng Abang Tek-Tek Selalu Lebih Enak dari Buatan Rumah?
- **Pilar & Gaya Engine:** Sains Kimia & Termodinamika Kuliner · `short-studio` 3D Wok Simulation (`/zach-d-films` bloom/sparks tanpa rig manusia kaku) + `/breakdown` 5 Lapisan Reaksi Panas
- **Skor Prediksi Sutradara:** Hook `9,5` · Retention `9,2` · Engagement `9,7` · Kemudahan Produksi `8,6` → **Rata-rata: `9,25 / 10`**
- **Hook 0–3 Detik (*In Medias Res*):**
  - *Visual Frame 0:* Semburan lidah api oranye-biru menyambar bibir wajan baja cekung saat ratusan butir nasi & potongan daun bawang sedang melayang di puncak lemparan parabola, kamera *tracking follow-cam* ikut naik bersama nasi (`0,0–2,35 dtk`).
  - *Kalimat Pertama VO (`≤1,8 dtk`):* *"Resepnya sama persis, tapi kok nasi goreng abang tek-tek selalu lebih sedap?"*
- **Fakta Inti Terverifikasi:**
  - Kompor rumahan standar hanya berdaya sekitar `1,5–2,5 kW`, sehingga saat nasi dingin masuk, suhu permukaan wajan drop dan hanya mengukus kelembapan nasi menjadi basah/lembek.
  - Gerobak tek-tek memakai **kompor *high-pressure* (kompor jos)** dengan wajan baja karbon tipis yang mencapai suhu permukaan **`>300°C`** (studi aerodinamika *wok tossing* Ko & Hu, *Journal of the Royal Society Interface* 2020).
  - Saat nasi dilempar bolak-balik, kabut mikro tetesan minyak terlempar ke zona uap panas dan tersambar jilatan api sesaat (*pirolisis & oksidasi lipid volatil*) yang menciptakan aroma asap khas **`wok hei`**, sementara **Reaksi Maillard (`140–165°C`)** pada asam amino + gula dan **karamelisasi (`160–180°C`)** tuntas dalam hitungan detik sebelum air sempat keluar membasahi nasi.
- **Alasan Viralnya:**
  - **Stop-Scroll:** Visual api menyambar butiran nasi melayang + misteri kuliner nomor satu orang Indonesia sepanjang masa.
  - **Watch-to-End:** Penonton ingin tahu mekanisme *wok hei* yang tidak bisa ditiru kompor biasa, lalu menatap *exploded breakdown* 5 lapisan reaksi panas.
  - **Comment / Share / Save:** Debat abadi kuliner Indonesia (*"tetap kalah sama micin/bumbu baceman bawang!"* vs *"bener, kompor jos kuncinya!"*) menjamin ledakan rasio komentar tertinggi di batch ini.
- **Beat Visual & Kamera (Audit & Sinkronisasi ke `episodes/hari-03-nasi-goreng-tektek/config/config.json` — `28,0 dtk`):**
  - **10 Shot Aktif, 6 Bahasa Kamera:** (1) *Follow-Cam Flame Toss* (`0,0–2,35s`), (2) *OTS Gerobak Tek-Tek* (`2,35–4,20s`), (3) *Macro Bumbu & Kecap Rack-Focus* (`4,20–6,80s`), (4) *Low-Angle Jet Burner `>300°C`* (`6,80–10,20s`), (5) *Kontras Kompor Rumah Nasi Basah Beruap* (`10,20–13,40s`), (6) *Side-Profile Parabola Wok Flip* (`13,40–15,30s`), (7) *ECU Kabut Minyak Mendekati Lidah Api* (`15,30–17,30s`), (8) **Vacuum Beat `90 ms` (`17,21–17,30s`) → Hero Ignition Hitstop (`17,30–17,39s`, slow-mo `0,24×`) + Halo Api `Wok Hei`** (`17,30–20,70s`), (9) **Exploded `/breakdown` 5 Lapisan Reaksi Panas** (`20,70–24,55s`: Kompor Jet `>300°C`, Baja Karbon, Maillard `140–165°C`, Karamelisasi `160–180°C`, Pirolisis Minyak), (10) *Hero Debate CTA Api vs Bumbu* (`24,55–28,00s`).
  - **Catatan Direktur untuk Finalisasi Hari 3:** Sebelum upload, pastikan folder `.tmp-render/`, `.tmp-safe-area/`, dan `.tmp-big-fs.mp4` dibersihkan, jalankan *Pass-2 re-render* begitu VO Gemini masuk ke `words_ref.json`, dan pastikan material wajan baja karbon memiliki *rim specular* hangat agar tidak *crush* hitam pekat di layar HP OLED.
- **Ending & Alasan:** **Debate CTA** (*"Menurut kamu, rahasia utamanya menang di api besar, atau tetap di racikan bumbunya?"*). Topik selera makan membuat setiap penonton merasa punya otoritas menjawab.
- **Referensi Script VO:** `docs/SCRIPT-VO-14-HARI.md` → **Script #02 (Hari 3)** (`79 kata lisan`).

---

### PERINGKAT VIRAL #3 (Jadwal Tayang: HARI 7 — *Puncak Akhir Pekan Minggu 1*)
#### Judul: Kenapa Tusukan Nyamuk Nggak Terasa Sakit? Ternyata Bukan 1 Jarum, tapi 6 Pisau Bedah!
- **Pilar & Gaya Engine:** Sains Biofisika Mikro · `short-studio` 3D Macro Bio-Mechanics (Zero Gore, Translucent Geometric Skin) + `/breakdown` 6 Bilah *Proboscis* + `/graph` Skala Gaya Tusuk
- **Skor Prediksi Sutradara:** Hook `9,6` · Retention `9,4` · Engagement `9,2` · Kemudahan Produksi `8,6` → **Rata-rata: `9,20 / 10`**
- **Hook 0–3 Detik (*In Medias Res*):**
  - *Visual Frame 0:* Dalam perbesaran makro `400×`, sarung luar belalai nyamuk (*labium*) melengkung mundur di permukaan blok gel kulit geometris bening sementara berkas jarum di dalamnya tiba-tiba **mekar membelah diri di udara menjadi 6 bilah pisau mikro berkilau**, disandingkan tepat di sebelah ujung jarum suntik dokter yang tampak sebesar pipa baja raksasa (`0,0–2,7 dtk`).
  - *Kalimat Pertama VO (`≤1,8 dtk`):* *"Jarum suntik dokter langsung terasa perih, tapi kenapa gigitan nyamuk nggak kerasa sama sekali?"*
- **Fakta Inti Terverifikasi:**
  - Apa yang kita kira "satu jarum" nyamuk sebenarnya adalah sarung pelindung (*labium*) yang membungkus **`6` instrumen mikro terpisah (*fascicle*)**: **`2` pisau bergerigi nano (*maxillae*)**, **`2` pengait pembuka jaringan (*mandibles*)**, **`1` pipa penyuntik air liur (*hypopharynx*)**, dan **`1` pipa penyedot (*labrum*)**.
  - Dua bilah *maxillae* tidak menusuk paksa lurus ke bawah, melainkan **menggergaji maju-mundur pada frekuensi sekitar `15 Hz`**, sementara sarung *labium* menahan agar bilah kitin setipis rambut itu tidak melengkung (*buckling*).
  - Hasil pengukuran biomekanika menunjukkan gaya tusuk nyamuk hanya sekitar **`16 – 18 mikronewton (µN)`**, sedangkan jarum suntik medis baja membutuhkan **`1 – 5 Newton`** — artinya tusukan nyamuk **lebih dari `100.000 kali` lebih ringan** sehingga nyaris tidak memicu reseptor saraf nyeri kulit! Rasa gatal baru muncul belakangan akibat reaksi histamin tubuh terhadap air liur antikoagulannya.
- **Alasan Viralnya:**
  - **Stop-Scroll:** Visual "1 jarum nyamuk membelah jadi 6 pisau bergerigi" di sebelah pipa jarum suntik raksasa langsung menghancurkan asumsi seumur hidup penonton.
  - **Watch-to-End:** Penonton menahan napas mengikuti *exploded breakdown* fungsi ke-6 bilah satu per satu dan terpukau oleh perbandingan angka `100.000 kali lebih ringan`.
  - **Comment / Share / Save:** Semua orang di iklim tropis Indonesia digigit nyamuk setiap minggu; fakta "gatalnya baru muncul pas nyamuknya sudah kabur" memicu komentar emosional + *save* tinggi.
- **Beat Visual & Kamera (`28,5 dtk`, 6 Bahasa Kamera, 100% Advertiser-Friendly Tanpa Darah Gore):**

| Rentang (dtk) | Teknik Kamera | Beat Aksi Visual (`≤ 1,5 dtk` per event) | Speed-Ramp / Hitstop / Fisika | Caption 1–3 Kata (Highlight Warna, Safe Area) |
|---|---|---|---|---|
| `0,00 – 2,80` | **1. Extreme Macro Scale Side-by-Side** | Frame 0 ujung pipa baja jarum medis raksasa menekan permukaan gel kulit elastis hingga melesak dalam (`0,9s`), sementara siluet belalai nyamuk tipis mendarat tanpa lekukan (`2,0s`). | Deformasi permukaan elastis proporsional dengan luas penampang ujung jarum. | `JARUM DOKTER PERIH` (putih) → `KOK NYAMUK` (`#FFD147`) `NGGAK KERASA?` (`#38E8FF`) |
| `2,80 – 7,60` | **2. Exploded `/breakdown` 3D 6-Stylet** | Whip-zoom `0,11s`; sarung *labium* terbuka dan 6 bilah *stylets* melayang terpisah vertikal dengan *leader lines* `01–06` (`2 Pisau Gergaji`, `2 Pembuka`, `1 Pipa Liur`, `1 Pipa Sedot`). | Label berurutan tiap `0,55s`, seluruh kolom teks terkunci di `R ≤ 84%` (`x ≤ 900 px`). | `BUKAN 1 JARUM!` (`#FF4B4B`) → `TAPI 6 PISAU` (`#FFD147`) `BEDAH MIKRO!` (`#38E8FF`) |
| `7,60 – 13,20` | **3. Diegetic Cross-Section Microsaw** | Irisan blok kulit berlapis transparan (tanpa darah realistis, menggunakan cahaya pendar koridor); `8,8s` sarung luar menekuk ke belakang sebagai penyangga anti-patah; `10,8s` gigi nano *maxillae* menggergaji `15 Hz`. | Osilasi bolak-balik bilah kiri-kanan berlawanan fase (*antiphase*) sehingga gaya bersih tetap stabil. | `MENGGERGAJI HALUS` (`#FFD147`) → `15 KALI` (`#38E8FF`) `PER DETIK` (putih) |
| `13,20 – 17,60` | **4. Hero Micro-Entry & Nerve Bypass** | **Vacuum Beat `85 ms` (`13,20–13,285s`)** → ujung gergaji menembus batas lapisan atas → **Hitstop mikro `0,08s` (`13,29s`)** → meluncur mulus melewati simpul cahaya saraf biru tanpa menyalakannya (`15,4s`). | Simpul saraf tetap redup (tidak terpicu), kontras dengan jarum baja yang memicu gelombang merah. | `[JEDA SFX 0,40s]` → `SARAF NYERI` (putih) → `GAGAL DETEKSI!` (`#38E8FF`) |
| `17,60 – 22,20` | **5. Editorial Insert `/graph` Force Scale** | Grafik batang logaritmik menyala: Jarum Medis `>1.000.000 µN` vs Belalai Nyamuk cuma `18 µN` → badge **`100.000× LEBIH RINGAN`** mengunci dengan getaran mikro (`20,1s`). | Skala rasio terverifikasi (`1,8 N / 18 µN = 100.000×`). | `100.000 KALI` (`#38E8FF`) → `LEBIH RINGAN!` (`#FFD147`) |
| `22,20 – 28,50` | **6. Macro Saliva Drop & Debate Hero** | Tetesan cairan kuning amber (air liur antikoagulan) masuk lewat pipa ke-5 (`22,6s`), baru memicu cincin pendar merah "GATAL" setelah belalai tercabut naik (`24,5s`); *pull-back* ke dua kartu pilihan (`26,2s`). | Belalai tercabut lurus mulus sebelum cincin histamin mengembang. Dead-tail `0,26s`. | `BARU GATAL` (`#FF4B4B`) `PAS KABUR!` → `BENCI SUARANYA` (`#38E8FF`) / `GATALNYA?` (`#FFD147`) |

- **Ending & Alasan:** **Debate CTA** (*"Jujur, yang paling bikin kamu emosi dari nyamuk itu bekas gatalnya, atau suara ngiiing di dekat telinga?"*). Pertanyaan ultra-relatable yang memancing ribuan komentar curhat malam hari (dan menginspirasi *spin-off* episode akustik sayap nyamuk `400–600 Hz`!).
- **Referensi Script VO:** `docs/SCRIPT-VO-14-HARI.md` → **Script #03 (Hari 7)** (`81 kata lisan`).

---

### PERINGKAT VIRAL #4 (Jadwal Tayang: HARI 5)
#### Judul: Kenapa Charge HP dari 0 ke 80% Ngebut Banget, tapi 20% Terakhirnya Lama Minta Ampun?
- **Pilar & Gaya Engine:** Teknologi & Elektrokimia Harian · `short-studio` 3D Battery Cell Cutaway + Macro Ion/Dendrite Simulation + `/graph` CC-CV Power Curve
- **Skor Prediksi Sutradara:** Hook `9,3` · Retention `9,1` · Engagement `9,5` · Kemudahan Produksi `8,8` → **Rata-rata: `9,18 / 10`**
- **Hook 0–3 Detik (*In Medias Res*):**
  - *Visual Frame 0:* Angka indikator baterai 3D berlari kencang `65%..78%..80%` dengan aliran partikel energi hijau deras, lalu tepat di angka **`80%`** menghantam penghalang cahaya merah hingga aliran partikel mengerem mendadak dalam *hitstop* (`0,0–2,5 dtk`).
  - *Kalimat Pertama VO (`≤1,8 dtk`):* *"Nge-charge HP dari nol ke delapan puluh persen ngebut banget, kok dua puluh persen terakhirnya lama minta ampun?"*
- **Fakta Inti Terverifikasi:**
  - Baterai Lithium-ion diisi menggunakan protokol dua tahap **CC-CV (*Constant Current – Constant Voltage*)**.
  - Pada tahap `0–80%` (*Constant Current*), kisi lapisan grafit pada anoda masih kosong sehingga charger aman memompa arus maksimum penuh.
  - Saat tegangan sel menyentuh batas atas aman (**`~4,2 – 4,4 Volt`**, sekitar kapasitas `80%`), chip *Battery Management System* (BMS) wajib pindah ke *Constant Voltage* dan memangkas arus secara eksponensial. Jika arus tinggi tetap dipaksakan ketika "slot parkir" grafit penuh, ion litium gagal masuk (*interkalasi*) dan justru mengendap di permukaan menjadi logam litium tajam berbentuk jarum (**`lithium plating / dendrit`**) yang dapat menusuk membran **separator setipis `9 – 20 mikrometer`** dan memicu korsleting panas (*thermal runaway*)!
- **Alasan Viralnya:**
  - **Stop-Scroll:** Mengangkat rasa penasaran dan kekesalan harian setiap pemilik *smartphone* *fast-charging*.
  - **Watch-to-End:** Visualisasi "parkiran grafit penuh" dan tumbuhnya "jarum logam dendrit yang mengancam membran `12 mikron`" mengubah kimia abstrak menjadi ketegangan fisik nyata.
  - **Comment / Share / Save:** Memicu perdebatan sengit antara penganut *Battery Health 80% Limit* vs pengguna *"bayar mahal-mahal masa cuma dipakai 80%, gas 100%!"*.
- **Beat Visual & Kamera (`27,0 dtk`, 6 Bahasa Kamera):**

| Rentang (dtk) | Teknik Kamera | Beat Aksi Visual (`≤ 1,5 dtk` per event) | Speed-Ramp / Hitstop / Fisika | Caption 1–3 Kata (Highlight Warna, Safe Area) |
|---|---|---|---|---|
| `0,00 – 2,50` | **1. Front Macro HUD Surge** | Counter `50%→80%` melesat dalam `1,1s` dengan kilatan arus turbo, lalu *slam* tertahan kaku di `80%` (`1,25s`), angka `81%` baru berkedip pelan (`2,2s`). | Speed-ramp tajam dari aliran partikel cepat ke deselerasi mendadak di ambang `80%`. | `0 KE 80% NGEBUT` (`#38E8FF`) → `KOK SISANYA` (putih) `LEMOT?` (`#FF4B4B`) |
| `2,50 – 6,20` | **2. Diegetic Laser Slice HP → Baterai** | Bodi HP 3D terbelah memperlihatkan sel *pouch* baterai (`2,7s`); kamera *zoom-through* menembus gulungan lapisan anoda grafit, separator tipis, dan katoda (`4,6s`). | Transisi zoom menembus objek asli tanpa hard-cut ke diagram datar. | `BUKAN TRIK PABRIK!` (`#FFD147`) → `INTIP DALAM` (putih) `BATERAI` (`#38E8FF`) |
| `6,20 – 10,80` | **3. Tracking Follow-Cam Ion Litium** | Kamera meluncur bersama bola-bola ion `Li⁺` bercahaya emas yang masuk rapi ke rak-rak heksagonal grafit yang masih lowong (`0–80%`), satu per satu mengunci cepat. | Ion melambat saat mengunci ke celah kisi kristal grafit (*interkalasi*). | `SAAT MASIH KOSONG` (putih) → `ION MASUK` (`#FFD147`) `BEBAS NGEBUT` (`#38E8FF`) |
| `10,80 – 16,40` | **4. ECU Macro Separator & Dendrite Threat** | Rak grafit penuh sesak di `80%` (`11,2s`); simulasi "kalau arus tetap dipaksa": ion menumpuk di luar lalu tumbuh jadi **kristal jarum perak tajam (dendrit)** (`13,0s`) → **Vacuum Beat `90 ms` (`14,31–14,40s`)** → ujung jarum berhenti `1 mikron` sebelum merobek membran separator `12 µm` (**Hitstop `14,40s`** + kilat merah peringatan)! | Pertumbuhan kristal fraktal runcing dari permukaan anoda mengarah tegak lurus ke separator tipis `12 µm`. | `LEWAT 80% PENUH!` (`#FFD147`) → `[JEDA SFX 0,45s]` → `TUMBUH JARUM` (`#FF4B4B`) `LOGAM TAJAM!` |
| `16,40 – 21,80` | **5. Editorial Insert `/graph` CC-CV** | Grafik kembar: garis tegangan terkunci di `4,2–4,4 V` sementara garis arus Watt menukik tajam bak perosotan setelah titik `80%`, membran `12 MIKRON` aman terlindungi (`19,5s`). | Sinkron antara titik potong `80%` dan penurunan arus eksponensial CC-CV. | `SEPARATOR TIPIS` (`#38E8FF`) `12 MIKRON` → `ARUS WAJIB` (putih) `DIREM!` (`#FFD147`) |
| `21,80 – 27,00` | **6. Dual Hero Phone Stand OTS** | Kamera keluar halus ke dua HP di meja studio: kiri otomatis putus arus di `80%` (hijau/cyan), kanan terisi penuh `100%` (emas). Dead-tail `0,28s`. | Bayangan kontak meja bersih, pantulan layar kaca halus. | `KAMU TIM MANA:` (putih) → `CABUT 80%` (`#38E8FF`) / `MENTOK 100%?` (`#FFD147`) |

- **Ending & Alasan:** **Debate CTA** (*"Kalau kamu sendiri, tim batasi cas di delapan puluh persen, atau wajib colok sampai seratus persen?"*). Salah satu topik paling memancing perdebatan di komunitas pengguna Android & iPhone Indonesia.
- **Referensi Script VO:** `docs/SCRIPT-VO-14-HARI.md` → **Script #04 (Hari 5)** (`82 kata lisan`).

---

### PERINGKAT VIRAL #5 (Jadwal Tayang: HARI 1 — *Sudah Render Pass-1*)
#### Judul: Kenapa Layar HP Tahan Palu di Tengah, tapi Pecah Jatuh Setinggi Lutut?
- **Pilar & Gaya Engine:** Sains Material & Teknologi Harian · `short-studio` 3D Glass Physics + `/breakdown` 6 Layer HP + `/graph` Kecepatan Retak (`episodes/hari-01-layar-hp/`, Skor QA Saat Ini: `8,56/10`)
- **Skor Prediksi Sutradara:** Hook `9,4` · Retention `9,0` · Engagement `9,3` · Kemudahan Produksi `8,9` → **Rata-rata: `9,15 / 10`**
- **Hook 0–3 Detik (*In Medias Res*):**
  - *Visual Frame 0:* HP mulus sudah melayang jatuh terbalik hanya `10 cm` di atas sudut ubin keramik dalam *slow-motion*, *Vacuum Beat* `90 ms` (`0,63–0,72s`), sudut menghantam keramik dalam *hitstop* memicu jaring retak (`0,72s`), lalu *whip-cut* ke palu baja menghantam tengah layar tanpa pecah (`1,48s`).
  - *Kalimat Pertama VO (`≤1,8 dtk`):* *"Layar HP kamu tahan palu di tengah, kok pecah jatuh setinggi lutut?"*
- **Fakta Inti Terverifikasi:**
  - Kaca *chemically strengthened aluminosilicate* (seperti Gorilla Glass) direndam garam kalium cair (`~400°C`) sehingga ion natrium kecil (`Na⁺`) ditukar dengan ion kalium lebih besar (`K⁺`). Ini menciptakan **kulit tegangan tekan (*compressive stress*) super padat** di lapisan luar (~`700–900 MPa`, tebal hanya puluhan mikrometer) yang menyeimbangkan **inti tegangan tarik (*tensile stress*)** di bagian tengah kaca.
  - Pukulan tumpul rata di tengah layar disebar dan ditahan oleh kulit tekan tersebut. Namun benturan terpusat di **sudut tipis** atau tusukan **satu butir pasir kuarsa tajam (kekerasan Mohs `7`, lebih keras dari kaca Mohs `~5,5–6`)** sanggup menembus kulit tipis itu hingga masuk ke zona tarik.
  - Begitu zona tarik tersentuh, energi elastis yang terkunci di dalam kaca meledak keluar dan merambatkan retakan dengan kecepatan **`~1.400 – 1.500 meter/detik`** (`>4,3×` kecepatan suara di udara!).
- **Alasan Viralnya:**
  - **Stop-Scroll:** Paradoks visual palu baja mental vs jatuh dari kantong celana pecah berantakan adalah pengalaman traumatis hampir semua penonton.
  - **Watch-to-End:** Visualisasi pertukaran ion & ledakan energi internal `1.500 m/s` memberikan momen "Aha!" yang memuaskan.
  - **Comment / Share / Save:** Debat klasik *tim casing armor tebal* vs *tim HP tipis polosan*.
- **Beat Visual & Kamera (Terverifikasi di `episodes/hari-01-layar-hp/` — `27,0 dtk`, 7 Bahasa Kamera):**
  - Mencakup: (1) *ECU Macro Corner Drop + Vacuum 90ms + Hitstop `0,72s`*, (2) *3/4 Bench Hammer Bounce `1,48s`*, (3) *Follow-Cam Knee-Height Drop `3,5s`*, (4) *Exploded `/breakdown` 6 Layer HP*, (5) *Diegetic Laser Cross-Section Lapisan Tekan `K⁺` vs Inti Tarik*, (6) *Macro Butir Pasir Kuarsa Menembus Kulit Tekan + Vacuum Kedua `15,61s` + 32 Serpihan CoM*, (7) *Editorial `/graph` `1.500 M/DTK` + Dual Hero Case vs Polosan*.
  - **Catatan Direktur untuk Finalisasi Hari 1:** Jangan gunakan perintah `-c:v copy` di `LAPORAN.md` lama bila timestamp kata Gemini TTS bergeser `>0,06 dtk` dari `words_ref.json`. Update `config/words_ref.json` dari output `faster-whisper` VO asli, jalankan `render.mjs --skip-audio` (~55 dtk), baru *mix* `stem-musik-sfx.wav` dengan *sidechain ducking*.
- **Ending & Alasan:** **Debate CTA** (*"Kalau HP kamu sekarang, tim pakai casing tebal atau nekat polosan?"*). Penonton langsung melihat HP di genggaman mereka sendiri dan terdorong mengetik pilihan.
- **Referensi Script VO:** `docs/SCRIPT-VO-14-HARI.md` → **Script #05 (Hari 1)** (`77 kata lisan`).

---

### PERINGKAT VIRAL #6 (Jadwal Tayang: HARI 9)
#### Judul: Dikepung Cincin Api Paling Aktif di Dunia, Kenapa Pulau Kalimantan Nol Gunung Berapi?
- **Pilar & Gaya Engine:** Geografi & Geofisika Nusantara · `/vox` Relief Map Indonesia (`world.json`) + `short-studio` 3D Tectonic Subduction Cross-Section + `/graph` Perbandingan `127 vs 0`
- **Skor Prediksi Sutradara:** Hook `9,4` · Retention `9,1` · Engagement `9,6` · Kemudahan Produksi `8,3` → **Rata-rata: `9,10 / 10`**
- **Hook 0–3 Detik (*In Medias Res*):**
  - *Visual Frame 0:* Di atas meja peta timbul `/vox` Nusantara, **`127` titik segitiga merah menyala beruntun** disertai deru bass mengepung Sumatera, Jawa, Bali, Nusa Tenggara, Maluku, hingga Sulawesi — sementara tepat di jantung lingkaran api itu, **Pulau Kalimantan gelap tenang dengan angka raksasa `0 GUNUNG API` menghantam kertas** (`0,0–2,7 dtk`).
  - *Kalimat Pertama VO (`≤1,8 dtk`):* *"Indonesia dikepung seratus dua puluh tujuh gunung api aktif, tapi kok Kalimantan punya nol?"*
- **Fakta Inti Terverifikasi:**
  - Data resmi Badan Geologi / PVMBG mencatat Indonesia memiliki **`127` gunung api aktif** (terbanyak di dunia), namun **Pulau Kalimantan memiliki `0` gunung api aktif**.
  - Penyebab utamanya adalah struktur tektonik: Kalimantan duduk tepat di tengah inti benua purba yang tebal, dingin, dan sudah membeku stabil selama puluhan juta tahun bernama **Kraton Sundaland (*Sundaland Craton*)**, berjarak **ratusan kilometer (`>500 km`)** dari jalur tumbukan lempeng aktif.
  - Di selatan Sumatera–Jawa–Nusa Tenggara, Lempeng Indo-Australia menunjam (*subduksi*) miring ke bawah kerak hingga kedalaman **`~100 – 150 km`**, tempat batuan meleleh menjadi dapur magma yang menerobos naik jadi deretan gunung berapi. Di bawah Kalimantan, tidak ada lempeng samudra aktif yang menunjam melelehkan magma.
  - *Nuansa Fakta Penting (Anti Misinformasi):* Meski `0` gunung api aktif dan jauh lebih tenang, data BMKG mencatat Kalimantan **bukan 100% nol gempa** karena masih memiliki sesar darat lokal tua (seperti Sesar Meratus dan Sesar Tarakan).
- **Alasan Viralnya:**
  - **Stop-Scroll:** Peta kepungan titik api merah Nusantara dengan lubang kosong tepat di Kalimantan adalah visual kontras geografis paling mencolok di Indonesia.
  - **Watch-to-End:** Pembelahan melintang 3D kerak bumi dari Samudra Hindia → Jawa → Laut Jawa → Kalimantan menjelaskan fenomena yang selama ini cuma dihafal tanpa pernah dilihat bentuk bawah tanahnya.
  - **Comment / Share / Save:** Memicu kebanggaan daerah dan diskusi masif lintas pulau di komentar (warga Kalimantan, Jawa, Sumatera, Sulawesi, hingga bahasan lokasi IKN dan sesar lokal).
- **Beat Visual & Kamera (`28,5 dtk`, 6 Bahasa Kamera):**

| Rentang (dtk) | Teknik Kamera | Beat Aksi Visual (`≤ 1,5 dtk` per event) | Speed-Ramp / Hitstop / Fisika | Caption 1–3 Kata (Highlight Warna, Safe Area) |
|---|---|---|---|---|
| `0,00 – 2,70` | **1. Top-Down Tilted `/vox` Relief Map** | Frame 0 benang api merah & 127 pin vulkanik menyala melingkari kepulauan RI (`0,0–1,4s`); kamera *push-in* cepat saat stempel `0` menghantam Kalimantan (`1,9s`). | Gerak pop-up kertas `onTwos(t)` 12 fps berpadu kamera mulus 30 fps. | `127 GUNUNG API` (`#FF4B4B`) → `KOK KALIMANTAN` (putih) `NOL?!` (`#38E8FF`) |
| `2,70 – 7,80` | **2. Diegetic Map Slice → 3D Crust Cutaway** | Pisau cahaya membelah peta lurus dari Samudra Hindia memotong Jawa ke Kalimantan (`2,9s`); blok kerak bumi terangkat 3D memperlihatkan ketebalan lapisan batuan (`5,2s`). | Skala arah Utara-Selatan konsisten dengan peta di Shot 1. | `BELAH KERAK` (`#FFD147`) `BUMI KITA!` (putih) |
| `7,80 – 13,60` | **3. Side-Profile Subduction Tracking** | Di bawah Jawa, pelat Lempeng Indo-Australia menunjam miring ke kedalaman `120 km` (`8,4s`); batuan membara meleleh di mantel dan naik menembus kerak jadi kerucut gunung api (`11,2s`). | Sudut subduksi realistis (`~45°`), aliran magma naik vertikal akibat daya apung termal. | `DI BAWAH JAWA` (putih) → `LEMPENG MENUNJAM` (`#FF4B4B`) `120 KM!` (`#FFD147`) |
| `13,60 – 18,80` | **4. Hero Shield Lock — Kraton Sundaland** | Kamera *whip-pan* mengikuti Laut Jawa ke utara → **Vacuum Beat `90 ms` (`15,11–15,20s`)** → blok perisai granit tebal **Kraton Sundaland** mengunci kokoh (**Hitstop `15,20s`**) sejauh `>500 km` dari tungku subduksi (`17,0s`). | Kaliper jarak menyala `>500 KM DARI TUNJAMAN`, nol kantong magma di bawahnya. | `[JEDA SFX 0,45s]` → `PERISAI PURBA` (`#38E8FF`) `KRATON STABIL!` (`#FFD147`) |
| `18,80 – 23,60` | **5. Macro Fault X-Ray + `/graph` Insert** | Twist faktual: garis tipis **Sesar Meratus & Tarakan** tetap berkedip kuning halus di daratan Kalimantan (`19,5s`), disusul bar perbandingan risiko vulkanik `0` vs gempa sesar kecil (`21,8s`). | Jujur ilmiah: membedakan "nol gunung api" dari "masih ada sesar lokal". | `TAPI INGAT:` (`#FFD147`) → `MASIH ADA` (putih) `SESAR LOKAL!` (`#FF4B4B`) |
| `23,60 – 28,50` | **6. Elevated Hero Nusantara Overview** | Kamera naik menatap seluruh Nusantara bercahaya; Kalimantan berpendar cyan tenang di tengah cincin merah menyala (`25,4s`). Dead-tail `0,28s`. | Bayangan lampu meja `/vox` hangat di tepi lipatan peta. | `PULAU PALING` (putih) `TENANG DI RI?` (`#38E8FF`) → `SETUJU / NGGAK?` (`#FFD147`) |

- **Ending & Alasan:** **Debate CTA** (*"Kalau disuruh pilih tempat tinggal jangka panjang, kamu pilih pulau tanah vulkanik subur atau Kalimantan yang bebas gunung api?"*). Mengangkat dilema geografi nyata Indonesia (tanah Jawa super subur karena abu vulkanik vs Kalimantan minim ancaman erupsi!), memicu diskusi cerdas dan panjang.
- **Referensi Script VO:** `docs/SCRIPT-VO-14-HARI.md` → **Script #06 (Hari 9)** (`80 kata lisan`).

---

### PERINGKAT VIRAL #7 (Jadwal Tayang: HARI 10)
#### Judul: Kenapa Mobil Modern Tabrakan Ringan Langsung Ringsek, sedangkan Mobil Tua Besinya Utuh?
- **Pilar & Gaya Engine:** Teknologi & Fisika Keselamatan Otomotif · `short-studio` 3D Crash Mechanics + Diegetic X-Ray Boron Safety Cell + `/graph` G-Force Impulse Curve
- **Skor Prediksi Sutradara:** Hook `9,3` · Retention `9,2` · Engagement `9,6` · Kemudahan Produksi `8,1` → **Rata-rata: `9,05 / 10`**
- **Hook 0–3 Detik (*In Medias Res*):**
  - *Visual Frame 0:* Moncong mobil modern menghantam dinding uji beton `60 km/jam` dan langsung melipat remuk seperti akordeon dalam *ultra-slow-mo*, sementara tepat di sebelahnya (*split/side-by-side*), bodi baja mobil klasik tetap utuh kaku namun boneka uji di dalamnya terhempas merah menyala oleh gelombang kejut (`0,0–2,8 dtk`).
  - *Kalimat Pertama VO (`≤1,8 dtk`):* *"Mobil sekarang tabrakan dikit langsung ringsek, apa benar cuma kaleng kerupuk dibanding mobil tua?"*
- **Fakta Inti Terverifikasi:**
  - Dalam fisika tumbukan, Teorema Impuls–Momentum menyatakan **`Gaya Rata-Rata × Waktu Benturan = Perubahan Momentum` (`F × Δt = m × Δv`)**.
  - Jika bodi depan mobil dibuat kaku tak mau penyok seperti mobil tua, mobil berhenti mendadak dalam waktu sangat singkat (**`< 25 – 30 milidetik`**), sehingga seluruh energi kinetik berubah menjadi lonjakan gaya perlambatan mematikan yang diteruskan langsung ke dada dan organ dalam penumpang!
  - Moncong mobil modern sengaja memakai rangka **Crumple Zone** (baja lunak/aluminium `~200–300 MPa` dengan tekukan terprogram) yang melipat bertahap untuk **memperpanjang durasi benturan `4 – 5 kali lipat` menjadi `~100 – 150 milidetik`**, menyerap `60–70%` energi kinetik dan memangkas lonjakan *G-force* secara drastis.
  - Sebaliknya, ruang kabin penumpang di belakangnya dikurung oleh **Safety Cell baja boron (*Ultra-High-Strength Steel*) berkekuatan tarik `1.300 – 1.800 MPa`** (`5–6×` lebih kuat dari baja moncongnya!) agar kabin tetap utuh dan pintu tetap bisa dibuka.
- **Alasan Viralnya:**
  - **Stop-Scroll:** Langsung menyerang mitos jalanan paling populer di Indonesia: *"mobil zaman sekarang kaleng kerupuk!"*.
  - **Watch-to-End:** Kontras visual X-Ray antara gelombang kejut merah yang menghantam kabin mobil kaku vs lipatan akordeon yang melindungi sangkar baja boron `1.500 MPa` sangat memuaskan secara visual.
  - **Comment / Share / Save:** Kolom komentar otomotif Indonesia dijamin meledak antara penggemar mobil tua besi tebal vs yang baru paham fisika *crumple zone* (plus komplain jujur soal mahalnya biaya ketok magic tabrakan pelan!).
- **Beat Visual & Kamera (`28,5 dtk`, 6 Bahasa Kamera, Boneka Uji *Crash-Test Dummy* Mekanis — Bukan Rig Manusia Kaku):**

| Rentang (dtk) | Teknik Kamera | Beat Aksi Visual (`≤ 1,5 dtk` per event) | Speed-Ramp / Hitstop / Fisika | Caption 1–3 Kata (Highlight Warna, Safe Area) |
|---|---|---|---|---|
| `0,00 – 2,80` | **1. Side-Profile Split Impact** | Frame 0 dua sasis mobil menghantam blok uji bersamaan; atas melipat remuk di moncong, bawah tetap kaku memantul keras (`1,2s`, `2,1s`). | Momentum pantulan sasis kaku menghasilkan *rebound* balik tajam. | `MOBIL SEKARANG` (putih) → `KALENG KERUPUK?!` (`#FF4B4B`) |
| `2,80 – 7,20` | **2. Interior X-Ray Shockwave (Rigid Car)** | Kamera masuk menembus bodi mobil kaku: karena berhenti dalam `25 ms`, gelombang kejut merah (`rippleOverlay`) menjalar utuh tanpa redaman langsung menghantam sensor dada *crash dummy* (`4,8s`). | Dummy terdorong maju mengikuti inersia sebelum tertahan sabuk dengan lonjakan G merah. | `BODI KAKU UTUH` (`#FFD147`) → `ENERGI HANTAM` (`#FF4B4B`) `PENUMPANG!` |
| `7,20 – 12,40` | **3. Diegetic Cutaway Dual-Steel Architecture** | Kulit luar mobil modern terkelupas transparan memperlihatkan 2 warna logam berbeda: **Zona Remuk Depan (`250 MPa`, kuning/oranye)** vs **Sangkar Kabin Baja Boron (`1.500 MPa`, biru cyan menyala)** (`9,6s`). | Kaliper kekuatan tarik muncul pada pilar A/B dan *crash box* depan. | `SENGAJA DIBUAT` (putih) → `2 ZONA BAJA` (`#38E8FF`) `BERBEDA!` (`#FFD147`) |
| `12,40 – 18,20` | **4. Hero Impact ECU Accordion Rail** | **Vacuum Beat `95 ms` (`13,40–13,495s`)** → *crash box* depan menyentuh penghalang → **Hitstop `0,09s` (`13,50s`)** → melipat rapi berurutan bak akordeon dalam slow-mo `0,18×` (`13,6–16,5s`), tepat berhenti di depan dinding sangkar boron biru yang tak bergeming `1 milimeter` pun! | Lipatan plastis progresif dari depan ke belakang; partikel serpihan kaca lampu berotasi di CoM. | `[JEDA SFX 0,48s]` → `WAKTU BENTURAN` (`#38E8FF`) → `5× LEBIH LAMA!` (`#FFD147`) |
| `18,20 – 23,40` | **5. Editorial Insert `/graph` G-Force Spike** | Kurva merah mobil kaku melonjak lancip mematikan di `25 ms`, sedangkan kurva cyan *crumple zone* merata rendah sepanjang `120 ms` — memangkas puncak kejut drastis (`20,8s`). | Luas di bawah kurva (`∫F dt = Δp`) dijaga setara secara visual agar akurat fisika! | `GAYA KEJUT` (putih) → `LANGSUNG ANJLOK!` (`#38E8FF`) |
| `23,40 – 28,50` | **6. Dynamic 3/4 Hero Safety Cell** | Kamera mengorbit rendah: moncong depan hancur total, namun pintu kabin sangkar biru terbuka mulus otomatis (`25,2s`). Mikro-teks aman di sudut. Dead-tail `0,28s`. | Pintu berayun pada engselnya membuktikan nol deformasi pilar kabin. | `PILIH MANA:` (putih) → `BODI UTUH` (`#FF4B4B`) / `KABIN SELAMAT?` (`#38E8FF`) |

- **Ending & Alasan:** **Debate CTA** (*"Jadi kalau tabrakan pelan di kemacetan Jakarta, kamu lebih rela bumper ringsek mahal atau balik ke bodi besi kaku zaman dulu?"*). Menyentuh sisi dompet vs nyawa sehingga komentar tidak satu suara, melainkan debat seru soal *low-speed bumper repair cost* vs *high-speed survival*!
- **Referensi Script VO:** `docs/SCRIPT-VO-14-HARI.md` → **Script #07 (Hari 10)** (`78 kata lisan`).

---

### PERINGKAT VIRAL #8 (Jadwal Tayang: HARI 6)
#### Judul: Cuma Dipisah Selat 35 Kilometer, Kenapa Hewan Bali dan Lombok Seperti dari Dua Planet Berbeda?
- **Pilar & Gaya Engine:** Geografi & Biogeografi Ekstrem Nusantara · `/vox` Pop-Up Paper Map (`world.json`) + `/map-route` Scale Badge + `short-studio` 3D Sea-Level Bathymetry Trench
- **Skor Prediksi Sutradara:** Hook `9,2` · Retention `9,2` · Engagement `9,1` · Kemudahan Produksi `8,5` → **Rata-rata: `9,00 / 10`**
- **Hook 0–3 Detik (*In Medias Res*):**
  - *Visual Frame 0:* Peta timbul `/vox` Bali dan Lombok; benang merah tajam ditarik membelah **Selat Lombok** yang sempit (`35 KM`), sementara siluet guntingan kertas *halftone* harimau/tupai Asia di sisi Bali tertahan di bibir jurang dan berhadapan dengan siluet kakatua Australasia di sisi Lombok (`0,0–2,7 dtk`).
  - *Kalimat Pertama VO (`≤1,8 dtk`):* *"Bali ke Lombok cuma tiga puluh lima kilometer, tapi kenapa hewannya kayak beda planet?"*
- **Fakta Inti Terverifikasi:**
  - Jarak tersempit Bali dan Lombok di Selat Lombok hanya sekitar **`35 kilometer`** (pulau seberang terlihat jelas dengan mata telanjang saat cuaca cerah, dan burung sanggup terbang melintasinya dengan mudah). Namun di sinilah letak **Garis Wallace** yang memisahkan zona fauna Asia dan Wallacea/Australasia.
  - Kunci fisika-geologinya ada pada **Puncak Zaman Es Terakhir (*Last Glacial Maximum*, `~20.000 – 26.000 tahun lalu`)**: pembekuan es kutub membuat permukaan laut dunia **turun sekitar `120 meter`**.
  - Akibatnya, Laut Jawa dan Selat Bali yang dangkal mengering total menjadi daratan raksasa **Paparan Sunda (*Sunda Shelf*)** yang menyatukan daratan Asia, Sumatera, Kalimantan, Jawa, hingga Bali — sehingga satwa darat Asia bebas berjalan kaki sampai Bali.
  - Sebaliknya, **Selat Lombok adalah parit laut dalam sedalam `250 hingga >300 meter`** yang dialiri arus lintas samudra (*Indonesian Throughflow*) super deras dari Pasifik ke Hindia, sehingga **tidak pernah mengering sedikit pun** dan menjadi tembok air abadi selama jutaan tahun!
- **Alasan Viralnya:**
  - **Stop-Scroll:** Siapa pun yang pernah liburan atau lihat peta Bali–Lombok tahu betapa dekatnya dua pulau itu; paradoks "burung pun segan nyebrang" langsung mengunci rasa ingin tahu.
  - **Watch-to-End:** Momen ketika permukaan air laut di peta 3D disurutkan `120 meter` hingga Jawa–Sumatera–Kalimantan–Bali tiba-tiba menyatu jadi satu benua daratan sementara Selat Lombok tetap menganga curam adalah visual geografi kelas dunia.
  - **Comment / Share / Save:** Nilai edukasi & kebanggaan Nusantara sangat tinggi → memicu rasio **Save** (simpan buat ditonton ulang/ditunjukkan ke teman) dan **Rewatch** lewat *seamless loop*.
- **Beat Visual & Kamera (`28,0 dtk`, 6 Bahasa Kamera, Ending *Seamless Loop*):**

| Rentang (dtk) | Teknik Kamera | Beat Aksi Visual (`≤ 1,5 dtk` per event) | Speed-Ramp / Hitstop / Fisika | Caption 1–3 Kata (Highlight Warna, Safe Area) |
|---|---|---|---|---|
| `0,00 – 2,70` | **1. Overhead Angled `/vox` Desk Map** | Frame 0 benang merah **Garis Wallace** mengiris Selat Lombok; badge kuning `CUMA 35 KM` menempel (`1,1s`); guntingan kertas fauna Asia vs Australasia pop-up berhadapan (`1,9s`). | Stop-motion kertas `12 fps` (`onTwos`) dengan bayangan lampu meja tajam. | `CUMA 35 KM` (`#FFD147`) → `KOK HEWANNYA` (putih) `BEDA DUNIA?!` (`#38E8FF`) |
| `2,70 – 6,80` | **2. Low Across-Strait `/map-route` Scale** | Kamera turun sejajar permukaan selat dari pantai timur Bali melihat siluet Gunung Rinjani Lombok di kejauhan (`3,0s`), garis ukur `35 KM` melintas cepat (`5,1s`). | Perspektif jarak kelengkungan atmosfer proporsional. | `KELIHATAN MATA` (putih) → `TAPI NGGAK` (`#FF4B4B`) `NYEBRANG!` |
| `6,80 – 12,60` | **3. Wide Nusantara Sea-Level Drain** | Kamera naik melihat seluruh Nusantara; pengukur kedalaman turun **`0 M → -120 M`** (`7,4–10,2s`): air Laut Jawa surut mengering, memperlihatkan **daratan raksasa Paparan Sunda** menyatukan Asia sampai Bali (`11,0s`). | Kontur batimetri akurat: hanya laut `<120 m` yang terekspos jadi daratan kecokelatan. | `ZAMAN ES:` (`#38E8FF`) `LAUT TURUN` → `120 METER!` (`#FFD147`) |
| `12,60 – 18,40` | **4. Hero Diegetic Trench Slice + Vacuum** | Kamera menukik tajam membelah Selat Bali (kering dangkal) vs **Selat Lombok** → **Vacuum Beat `90 ms` (`14,81–14,90s`)** → dinding jurang **sedalam `300 METER`** terbuka (**Hitstop `14,90s`**) disertai panah arus deras *Indonesian Throughflow* (`16,5s`). | Air tetap mengisi parit `180 m` di bawah garis surut `-120 m`; vektor arus mengalir Utara → Selatan. | `[JEDA SFX 0,45s]` → `JURANG DALAM` (`#FF4B4B`) `300 METER!` (`#FFD147`) |
| `18,40 – 23,40` | **5. Editorial Insert `/graph` Depth Profile** | Grafik penampang kedalaman: Selat Bali (`~50 m`, kering di atas garis putus `-120 m`) vs Selat Lombok (`300 m`, tetap tenggelam biru pekat) (`20,6s`). | Skala vertikal konsisten, teks dalam `x: 75..895 px`. | `TAK PERNAH` (putih) `MENGERING!` (`#38E8FF`) |
| `23,40 – 28,00` | **6. Cosmic Pull-Back → Seamless Morph F0** | Air laut naik kembali ke level modern (`24,5s`); kamera *pull-back* ke sudut meja `/vox` identik dengan Frame `0` tepat saat benang merah Garis Wallace menegang kembali (`27,8s → 0,0s`). | Posisi kamera, pencahayaan, dan rotasi kertas pada frame terakhir = Frame `0` (`0,0 px` lompatan). | `GARIS GAIB` (`#FFD147`) `WALLACE` (`#FF4B4B`) → `SAMPAI HARI INI...` (`#38E8FF`) |

- **Ending & Alasan:** **Seamless Audio-Visual Loop** (*"...menjadi tembok tak kasatmata yang membelah Nusantara sampai hari ini, makanya..."* → menyambung langsung ke *"Bali ke Lombok cuma tiga puluh lima kilometer..."*). Visual meja peta `/vox` sangat mudah dikunci kembali ke koordinat Frame `0`, mendorong *Average Percentage Viewed* menembus `>105%`.
- **Referensi Script VO:** `docs/SCRIPT-VO-14-HARI.md` → **Script #08 (Hari 6)** (`78 kata lisan`).

---

### PERINGKAT VIRAL #9 (Jadwal Tayang: HARI 14 — *Finale Epik Batch 2 Minggu*)
#### Judul: Bagaimana Letusan Satu Gunung di NTB Menghapus Musim Panas Eropa dan Melahirkan Sepeda Pertama?
- **Pilar & Gaya Engine:** Sejarah Sains, Geoklimatologi & Inovasi Teknologi · `/vox` World Aerosol Map + `/anthropic` Locked-Horizon Match-Cut (`1815 → 1816 → 1817`) + `short-studio` 3D Draisine Wheel
- **Skor Prediksi Sutradara:** Hook `9,3` · Retention `9,3` · Engagement `9,2` · Kemudahan Produksi `8,0` → **Rata-rata: `8,95 / 10`**
- **Hook 0–3 Detik (*In Medias Res*):**
  - *Visual Frame 0:* Roda sepeda kayu berputar kencang di jalan berlumpur Eropa tahun 1817, lalu melalui *locked-horizon match-cut* gaya `/anthropic`, garis tanah yang sama pecah menyemburkan kolom letusan raksasa merah-hitam **Gunung Tambora 1815** menembus batas atmosfer Bumi (`0,0–2,8 dtk`).
  - *Kalimat Pertama VO (`≤1,8 dtk`):* *"Sepeda yang kamu kenal hari ini ternyata lahir gara-gara letusan satu gunung di Indonesia!"*
- **Fakta Inti Terverifikasi:**
  - Pada **April 1815**, **Gunung Tambora** di Pulau Sumbawa, NTB meletus pada skala **VEI-7** (letusan gunung berapi terbesar dalam sejarah modern tercatat manusia).
  - Letusan ini menyuntikkan sekitar **`60 juta ton` gas sulfur dioksida (`SO₂`)** menembus lapisan **stratosfer (`>40 km`)**, yang bereaksi membentuk selimut aerosol asam sulfat pemantul cahaya Matahari di seluruh bola Bumi.
  - Dampaknya memicu anomali iklim global **`1816`: "Tahun Tanpa Musim Panas" (*Year Without a Summer*)** — salju dan embun beku turun pada bulan Juni–Juli di Eropa dan Amerika Utara, menghancurkan panen gandum dan *oat*.
  - Kelangkaan pakan membuat ribuan **kuda** (alat transportasi utama saat itu) mati kelaparan atau terpaksa disembelih. Krisis mobilitas tanpa kuda inilah yang mendorong penemu Jerman **Karl von Drais** menciptakan **`Laufmaschine` / `Draisine`** pada tahun **`1817`** — kendaraan roda dua segaris tanpa kuda pertama yang menjadi cikal bakal seluruh sepeda dan sepeda motor modern!
- **Alasan Viralnya:**
  - **Stop-Scroll:** Menghubungkan dua hal yang tampak mustahil berkaitan ("sepeda modern" dan "gunung meletus di Sumbawa NTB") menciptakan *curiosity gap* instan yang tak tertahankan.
  - **Watch-to-End:** Format rantai sebab-akibat (*domino/butterfly effect* 4 tahap: `Tambora 1815 → Aerosol Stratosfer → Kuda Mati 1816 → Sepeda 1817`) memaksa penonton bertahan sampai mata rantai terakhir terhubung.
  - **Comment / Share / Save:** Rasa takjub sejarah Indonesia yang mengubah wajah teknologi dunia selalu menghasilkan *Share* & *Save* luar biasa tinggi di audiens Indonesia.
- **Beat Visual & Kamera (`29,5 dtk`, 6 Bahasa Kamera, Ending *Seamless Loop*):**

| Rentang (dtk) | Teknik Kamera | Beat Aksi Visual (`≤ 1,5 dtk` per event) | Speed-Ramp / Hitstop / Fisika | Caption 1–3 Kata (Highlight Warna, Safe Area) |
|---|---|---|---|---|
| `0,00 – 2,80` | **1. Low Tracking Wheel → `/anthropic` Horizon Cut** | Frame 0 roda kayu *Draisine* melintas cepat di atas lengkung horizon → pada `1,35s` dunia hard-cut di garis horizon yang sama menjadi puncak Tambora Sumbawa yang meledak ke angkasa! | Kecepatan sudut roda selaras dengan kecepatan translasi tanah (nol slip roda). | `SEPEDA PERTAMA` (`#FFD147`) → `LAHIR DARI` (putih) `GUNUNG NTB?!` (`#FF4B4B`) |
| `2,80 – 8,20` | **2. `/kurzgesagt` Stratosphere Plume Cutaway** | Kolom abu dan gas menembus batas troposfer ke **stratosfer `40+ KM`** (`3,6s`); partikel kuning **`60 JUTA TON SO₂`** menyebar membentuk perisai pemantul sinar Matahari kembali ke antariksa (`6,2s`). | Sinar Matahari datang paralel dan terpantul mengikuti sudut hukum pemantulan pada selimut aerosol. | `TAMBORA 1815` (`#FF4B4B`) → `60 JUTA TON` (`#FFD147`) `GAS SULFUR!` (`#38E8FF`) |
| `8,20 – 13,80` | **3. `/vox` World Map Spread → Europe Freeze** | Di atas peta kertas dunia `/vox`, noda kuning sulfat menyelimuti belahan Bumi utara (`8,6–10,8s`); pop-up kartu `JUNI 1816` berdiri saat butiran salju menghantam ladang gandum Eropa yang layu hitam (`12,0s`). | Transisi warna peta dari hijau hangat ke abu-biru beku bertekstur kertas. | `TAHUN 1816:` (putih) → `EROPA TANPA` (`#38E8FF`) `MUSIM PANAS!` |
| `13,80 – 18,40` | **4. Editorial `/graph` Harvest Crash & Horse Crisis** | Grafik panen gandum/pakan menukik merah sementara harga pakan melonjak tajam (`14,5s`); ikon siluet kereta kuda berhenti kosong ditinggal tanpa penarik (`16,8s`). | Bar & kurva berada aman di dalam `x: 80..890 px`. | `PAKAN HABIS` (`#FF4B4B`) → `KUDA TAK BISA` (putih) `DIPAKAI!` (`#FFD147`) |
| `18,40 – 24,20` | **5. Hero Blueprint Assembly — Draisine 1817** | **Vacuum Beat `95 ms` (`18,80–18,895s`)** → rangka kayu *Draisine* Karl von Drais mengunci bersama dua roda segaris & setang kemudi (**Hitstop `18,90s`**) dengan cetak biru dimensi emas (`21,4s`). | Rangkaian komponen menyatu presisi pada poros as roda tanpa *clipping* mesh. | `[JEDA SFX 0,48s]` → `LAHIR MESIN` (`#38E8FF`) `TANPA KUDA` (`#FFD147`) `1817!` |
| `24,20 – 29,50` | **6. Dynamic Tracking Morph → Frame 0 Loop** | Roda kayu *Draisine* mulai menggelinding kencang (`25,0s`), bertransformasi kilat melewati sepeda besi hingga kembali menjadi siluet roda kayu di garis horizon identik Frame `0` (`29,2s → 0,0s`). | Match-cut kecepatan putar & posisi piksel horizon 100% menyambung ke Frame `0`. | `EFEK DOMINO` (`#38E8FF`) `NUSANTARA` (`#FFD147`) → `YANG MELAHIRKAN...` (putih) |

- **Ending & Alasan:** **Seamless Audio-Visual Loop** (*"...satu bencana di Nusantara memicu efek domino yang melahirkan..."* → langsung masuk ke Frame `0`: *"Sepeda yang kamu kenal hari ini..."*). Kisah efek kupu-kupu adalah format paling adiktif untuk diputar ulang dari awal.
- **Referensi Script VO:** `docs/SCRIPT-VO-14-HARI.md` → **Script #09 (Hari 14)** (`79 kata lisan`).

---

### PERINGKAT VIRAL #10 (Jadwal Tayang: HARI 2 — *Sudah Render Pass-1, Wajib Pakai Angka NASA Terkoreksi*)
#### Judul: Semua Planet Tata Surya Ternyata Muat Dijajarkan di Antara Bumi dan Bulan?
- **Pilar & Gaya Engine:** Sains Astronomi & Skala Kosmik · `/kurzgesagt` Planets-to-Scale + `/graph` Lunar Apogee Curve (`episodes/hari-02-planet-bumi-bulan/`, Skor QA Saat Ini: `8,90/10`)
- **Skor Prediksi Sutradara:** Hook `9,0` · Retention `8,9` · Engagement `8,6` · Kemudahan Produksi `9,2` → **Rata-rata: `8,93 / 10`**
- **Hook 0–3 Detik (*In Medias Res*):**
  - *Visual Frame 0:* Bumi di puncak dan Bulan di dasar layar langsung bergerak menjauh membuka jurang kosmik gelap; garis laser pengukur merah menembak turun dengan angka jarak berlari kencang menuju **`405.500 KM`** sementara siluet hantu planet-planet mulai berdenyut di celahnya (`0,0–2,6 dtk`).
  - *Kalimat Pertama VO (`≤1,8 dtk`):* *"Semua planet tata surya ternyata muat kalau dijajarkan di antara Bumi dan Bulan!"*
- **Fakta Inti Terverifikasi (KOREKSI PENTING DARI BRIEF LAMA):**
  - Orbit Bulan berbentuk elips: jarak rata-ratanya `384.400 km`, namun pada titik terjauh rata-rata (**apogee**), jarak pusat Bumi ke pusat Bulan mencapai **`405.500 km`** (menyisakan celah bersih permukaan-ke-permukaan **`397.392 km`** setelah dikurangi jari-jari Bumi `6.371 km` dan Bulan `1.737 km`).
  - Berdasarkan **NASA Planetary Fact Sheet (Mean Diameters)**, total diameter rata-rata **7 planet selain Bumi** (Merkurius `4.879` + Venus `12.104` + Mars `6.779` + Jupiter `139.820` + Saturnus `116.460` + Uranus `50.724` + Neptunus `49.244 km`) adalah tepat **`380.010 km`** (dibulatkan lisan: **tiga ratus delapan puluh ribu kilometer** — *BUKAN `368.000 km` seperti salah hitung di brief PC lama!*).
  - Artinya masih tersisa ruang **`17.382 km`**, sehingga **bahkan kembaran Bumi sendiri (`12.742 km`) masih muat ikut menyelip** dan tetap menyisakan celah kosong **`4.640 km`**! (Catatan tambahan akurat: diameter Jupiter adalah **`11 kali` lebar Bumi**, dengan volume lebih dari `1.300 kali` Bumi).
- **Alasan Viralnya:**
  - **Stop-Scroll:** Otak manusia selalu salah membayangkan Bulan itu "dekat" dan planet gas raksasa itu "mustahil muat".
  - **Watch-to-End:** Penonton menunggu satu per satu planet dikunci (*stacking anticipation*), terutama saat Jupiter yang raksasa menghantam masuk disusul kejutan Bumi kedua ikut menyelip di celah terakhir.
  - **Comment / Share / Save:** Fakta skala antariksa dengan *seamless loop* murni selalu memiliki rasio *Save* dan *Rewatch* tinggi.
- **Beat Visual & Kamera (Terverifikasi di `episodes/hari-02-planet-bumi-bulan/` — `26,8 dtk`, 6 Bahasa Kamera):**
  - Mencakup: (1) *Wide Receding Earth–Moon Chasm + Laser Ticker*, (2) *ECU Jupiter `11×` Lebar Bumi (`1.321×` Volume)*, (3) *Editorial `/graph` Perigee vs Rata-rata vs Apogee `405.500 KM`*, (4) *Full-Column Scale Stack + Vacuum Beat `80 ms` (`15,105s`) + Jupiter Deep Bass Lock (`+31,6 dB`)*, (5) *`3,4×` Macro ECU Bumi Ikut Menyelip Sisa `4.640 KM` (`maxOverlapPx = 0,0000`)*, (6) *Cosmic Pull-Back Seamless Loop ke Frame `0`*.
  - **Catatan Direktur untuk Finalisasi Hari 2:** Karena visual yang sudah dirender di `hari-02-planet-bumi-bulan.mp4` **sudah memakai angka NASA yang benar (`380.000 KM` dan sisa `4.640 KM`)**, naskah VO di `docs/SCRIPT-VO-14-HARI.md` sudah saya selaraskan ke **`tiga ratus delapan puluh ribu kilometer`** dan **`sebelas kali lebar Bumi`** agar visual dan suara 100% konsisten! Tetap jalankan *Pass-2 caption retime* setelah VO direkam.
- **Ending & Alasan:** **Seamless Audio-Visual Loop** (*"...jadi ruang kosong di langit malam itu jauh lebih luas dari tebakan mata kamu, sampai-sampai..."* → masuk ke Frame `0`).
- **Referensi Script VO:** `docs/SCRIPT-VO-14-HARI.md` → **Script #10 (Hari 2)** (`78 kata lisan`).

---

### PERINGKAT VIRAL #11 (Jadwal Tayang: HARI 8)
#### Judul: Kenapa Microwave Bisa Mendidihkan Ayam, tapi Semut yang Jalan di Dalamnya Bisa Selamat?
- **Pilar & Gaya Engine:** Sains Fisika Gelombang Elektromagnetik · `short-studio` 3D Standing-Wave Thermal Grid + Diegetic Chamber Cutaway + `/graph` Sine Interference
- **Skor Prediksi Sutradara:** Hook `9,3` · Retention `9,0` · Engagement `8,8` · Kemudahan Produksi `8,4` → **Rata-rata: `8,88 / 10`**
- **Hook 0–3 Detik (*In Medias Res*):**
  - *Visual Frame 0:* Di dalam ruang oven microwave yang menyala, potongan makanan di piring kaca mendidih mengeluarkan uap panas oranye, namun kamera *macro tracking* meluncur turun ke lantai ruang oven menyorot **seekor semut kecil 3D yang berjalan santai melewati celah di antara dua kubah cahaya merah membara tanpa terbakar sedikit pun** (`0,0–2,7 dtk`).
  - *Kalimat Pertama VO (`≤1,8 dtk`):* *"Microwave sanggup mendidihkan ayam dalam semenit, tapi kenapa semut di dalamnya bisa jalan santai tetap hidup?"*
- **Fakta Inti Terverifikasi:**
  - Oven microwave rumahan memancarkan gelombang elektromagnetik frekuensi **`2,45 GHz`**, yang berdasarkan persamaan `λ = c / f` memiliki panjang gelombang sekitar **`12,2 sentimeter`**.
  - Saat memantul di dinding logam ruang oven, gelombang datang dan pantul saling berinterferensi membentuk **gelombang berdiri (*standing wave*)**: ada titik puncak energi panas maksimum (**antinode**) dan ada **titik mati nol energi (*node*)** yang terpisah setiap setengah panjang gelombang (**`~6,1 sentimeter`**) — itulah alasan piring microwave wajib berputar agar makanan tidak dingin sebelah!
  - Seekor semut yang panjangnya hanya **`2 – 4 milimeter`** jauh lebih kecil daripada jarak `6,1 cm` antar-titik panas tersebut. Dengan sensor panas tubuhnya, semut yang bergerak bebas mudah melangkah masuk ke **zona *node* dingin**, ditambah rasio luas permukaan terhadap volume tubuhnya sangat besar sehingga sedikit panas langsung terlepas ke udara sebelum sempat memasak cairan tubuhnya!
- **Alasan Viralnya:**
  - **Stop-Scroll:** Anomali dapur nyata yang sering dialami orang (buka microwave habis manasin makanan, tiba-tiba ada semut jalan hidup-hidup di pinggir ruangannya!).
  - **Watch-to-End:** Melihat gelombang tak kasatmata divisualkan menjadi "peta ranjau kubah panas merah dan lorong dingin biru berjarak `6,1 cm`" membuat fisika SMA langsung terasa nyata dan seru.
  - **Comment / Share / Save:** Banyak penonton langsung mengecek piring putar microwave di rumah dan berdebat pengalaman aneh mereka di dapur.
- **Beat Visual & Kamera (`27,5 dtk`, 6 Bahasa Kamera, Mikro-Disclaimer Simulasi di Sudut Aman):**

| Rentang (dtk) | Teknik Kamera | Beat Aksi Visual (`≤ 1,5 dtk` per event) | Speed-Ramp / Hitstop / Fisika | Caption 1–3 Kata (Highlight Warna, Safe Area) |
|---|---|---|---|---|
| `0,00 – 2,70` | **1. Low Macro Tracking Inside Oven** | Frame 0 piring makanan mengepul panas di latar tengah sementara di latar depan semut 3 mm berjalan gesit menghindari pendaran panas (`0,0–2,7s`). | Gerak kaki semut *tripod gait* serangga natural (bukan meluncur kaku). | `AYAM MENDIDIH` (`#FF4B4B`) → `KOK SEMUT` (`#FFD147`) `SELAMAT?!` (`#38E8FF`) |
| `2,70 – 7,40` | **2. Diegetic X-Ray Magnetron Wave Beam** | Dinding microwave berubah semi-transparan; dari lubang *magnetron*, gelombang sinus bercahaya **`2,45 GHZ`** memancar memantul dinding logam dan mengunci jadi pola gelombang berdiri (`5,2s`). | Interferensi gelombang akurat: *node* tetap diam di nol, *antinode* berosilasi maksimum. | `GELOMBANG` (putih) `2,45 GHZ` (`#38E8FF`) → `MEMANTUL MENGUNCI!` (`#FFD147`) |
| `7,40 – 12,80` | **3. Top-Down Thermal Chessboard Cutaway** | Lantai microwave menyala seperti papan ranjau 3D: pulau merah membara (*antinode*) berselang-seling dengan **lembah biru dingin (*node*)**; kaliper mengukur jarak tepat **`6,1 CM`** (`9,8s`), memperlihatkan kenapa piring kaca harus berputar (`11,5s`). | Piring kaca berputar konstan melewati titik merah agar makanan panas merata. | `ADA TITIK MATI` (`#38E8FF`) → `TIAP 6,1 CM!` (`#FFD147`) |
| `12,80 – 18,00` | **4. Hero Macro Scale — Ant Dodging Antinode** | Kamera menukik ECU di belakang semut `3 mm` → mendekati tepi kubah merah → **Vacuum Beat `85 ms` (`14,15–14,235s`)** → antena mendeteksi gradien hangat (**Hitstop `14,24s`**) → semut berbelok tajam masuk ke lorong biru dingin yang baginya selebar lapangan bola (`16,2s`)! | Skala proporsional: tubuh semut `3 mm` = `1/20` lebar jarak `6,1 cm`. | `[JEDA SFX 0,40s]` → `SEMUT 3 MILI` (`#FFD147`) → `NGUMPET DI` (putih) `ZONA DINGIN!` (`#38E8FF`) |
| `18,00 – 22,60` | **5. Editorial Insert `/graph` Heat Loss Ratio** | Grafik pelepasan panas per volume: tubuh mungil semut membuang panas seketika ke udara sekitar, sedangkan daging tebal menahan panas air di dalam (`20,4s`). | Mikro-teks sudut bawah aman: `*Simulasi fisika gelombang`. | `PANAS LANGSUNG` (putih) `TERLEPAS!` (`#38E8FF`) |
| `22,60 – 27,50` | **6. Dynamic OTS Turntable Reveal** | Kamera keluar melalui kaca pintu microwave; piring putar dicabut vs dipasang memperlihatkan fungsi aslinya (`24,6s`). Dead-tail `0,27s`. | Refleksi kaca pintu tipis tanpa menutupi kontras subjek. | `BARU SADAR` (putih) `FUNGSI PIRING` (`#FFD147`) `PUTARNYA?` (`#38E8FF`) |

- **Ending & Alasan:** **Debate / Confession CTA** (*"Ngaku, sebelum tahu ada titik dingin enam senti ini, kamu kira piring microwave muter cuma buat gaya atau biar matang rata?"*). Mengubah pengetahuan baru menjadi momen pengakuan ringan yang mengundang komentar jujur dan lucu.
- **Referensi Script VO:** `docs/SCRIPT-VO-14-HARI.md` → **Script #11 (Hari 8)** (`78 kata lisan`).

---

### PERINGKAT VIRAL #12 (Jadwal Tayang: HARI 11)
#### Judul: 99% Internet Dunia Ternyata Nggak Lewat Satelit di Langit, tapi Kabel Setipis Selang Air di Dasar Samudra!
- **Pilar & Gaya Engine:** Teknologi Infrastruktur Global · `/kurzgesagt` Earth–Satellite Latency Scale + `short-studio` 3D Abyssal Ocean Floor + `/breakdown` 6 Lapisan Kabel Optik `17 mm`
- **Skor Prediksi Sutradara:** Hook `8,9` · Retention `8,9` · Engagement `8,7` · Kemudahan Produksi `8,8` → **Rata-rata: `8,83 / 10`**
- **Hook 0–3 Detik (*In Medias Res*):**
  - *Visual Frame 0:* Tanda silang merah besar memutus pancaran sinyal lambat ke satelit jauh di antariksa, lalu kamera *zoom-dive* vertikal menembus permukaan laut gelap sedalam `4.000 meter` mengikuti kilatan laser cahaya biru yang melesat di dalam seutas kabel tipis di dasar samudra (`0,0–2,7 dtk`).
  - *Kalimat Pertama VO (`≤1,8 dtk`):* *"Sembilan puluh sembilan persen internet dunia ternyata nggak lewat satelit, tapi kabel di dasar samudra!"*
- **Fakta Inti Terverifikasi:**
  - Lebih dari **`99%` trafik data internasional** (video, pesan instan, *cloud*, hingga transaksi perbankan antarbenua) dikirim melalui jaringan **kabel serat optik bawah laut**, bukan satelit.
  - Alasannya fisika jarak & kapasitas: satelit geostasioner mengorbit di ketinggian **`35.786 km`** (membuat sinyal bolak-balik tertahan jeda ratusan milidetik dan lebar pita terbatas), sedangkan pulsa laser di dalam inti serat kaca silika melesat sekitar **`200.000 km/detik`** (`~2/3` kecepatan cahaya vakum karena indeks bias kaca `n ≈ 1,47`) membawa puluhan hingga ratusan Terabit per detik!
  - Fakta paling mengejutkan: di hamparan dasar laut dalam (`>4.000 meter`), kabel tipe *Lightweight* ini bukan pipa raksasa, melainkan **hanya berdiameter `17 – 21 milimeter`** (seukuran selang air taman!), membungkus tabung tembaga bertegangan **`~10.000 Volt DC`** (untuk menyalakan penguat optik tiap `50–80 km`) dan helai serat kaca murni setipis rambut manusia (**`125 mikrometer`**). *(Di perairan pantai dangkal barulah kabel dilapisi perisai baja tebal `~50 mm` agar tahan jangkar kapal).*
- **Alasan Viralnya:**
  - **Stop-Scroll:** Menghancurkan ilusi kata *"Cloud"* dan *"Wireless"* — internet yang sedang dipakai penonton menonton video ini ternyata mengalir lewat selang `17 mm` di dasar laut gelap!
  - **Watch-to-End:** *Exploded breakdown* isi perut kabel `17 mm` (ada listrik `10.000 Volt` + serat kaca setipis rambut di tengah tekanan dasar samudra + siluet hiu penasaran di kegelapan) menjaga mata tetap menempel.
  - **Comment / Share / Save:** Sangat tinggi rasio *Save* dan *Rewatch* karena padat fakta rekayasa modern.
- **Beat Visual & Kamera (`28,0 dtk`, 6 Bahasa Kamera, Ending *Seamless Loop*):**

| Rentang (dtk) | Teknik Kamera | Beat Aksi Visual (`≤ 1,5 dtk` per event) | Speed-Ramp / Hitstop / Fisika | Caption 1–3 Kata (Highlight Warna, Safe Area) |
|---|---|---|---|---|
| `0,00 – 2,70` | **1. `/kurzgesagt` Space-to-Abyss Dive** | Frame 0 sinyal satelit jauh dicoret merah (`0,8s`); kamera menukik menembus samudra menuju benang cahaya bercahaya di lantai abisal (`1,5–2,7s`). | Transisi *zoom-through* mulus dari ruang angkasa ke kedalaman laut tanpa cut gelap. | `99% INTERNET` (`#38E8FF`) → `BUKAN LEWAT` (putih) `SATELIT!` (`#FF4B4B`) |
| `2,70 – 7,20` | **2. Wide Cosmic Scale `/graph` Comparison** | Perbandingan skala jarak: Satelit GEO `35.786 KM` di atas Bumi vs jalur kabel dasar samudra dengan pulsa laser melesat **`200.000 KM/DTK`** (`5,1s`). | Kecepatan titik cahaya kabel jauh melampaui titik sinyal satelit secara proporsional. | `LASER MELESAT` (`#FFD147`) → `200.000 KM/DTK!` (`#38E8FF`) |
| `7,20 – 12,40` | **3. Macro Abyssal Floor + Caliper Surprise** | Di kedalaman `-4.000 M` (partikel *marine snow* melayang lembut), kaliper digital menjepit kabel dasar laut: angkanya cuma **`17–21 MM`** disandingkan siluet selang taman (`9,8s`)! | Pencahayaan *rim-light* biru laut dalam; dasar pasir bertekstur (*anti empty-void*). | `DI LAUT DALAM` (putih) → `CUMA SETIPIS` (`#FFD147`) `17 MILIMETER!` (`#38E8FF`) |
| `12,40 – 18,60` | **4. Hero `/breakdown` 6-Layer Subsea Cable** | **Vacuum Beat `85 ms` (`12,80–12,885s`)** → kulit kabel terkelupas mekar aksial (**Hitstop `12,89s`**) memperlihatkan `6` lapis berlabel `01–06`: Jaket Polietilen, Pita Tahan Air, Kawat Baja, **Tabung Tembaga `10.000 VOLT`**, Jeli Pelindung, dan **Serat Kaca `125 µm`**! | Leader lines terkunci rapi di `R ≤ 84%`; kilatan pulsa cahaya warna-warni mengalir di inti kaca. | `[JEDA SFX 0,42s]` → `ADA LISTRIK` (`#FF4B4B`) `10.000 VOLT` → `& KACA RAMBUT!` (`#38E8FF`) |
| `18,60 – 23,60` | **5. Low-Angle Shark Silhouette & Coastal Armor** | Siluet bayangan hiu/jangkar melintas di latar (`19,5s`), memperlihatkan transisi ke kabel pantai lapis baja tebal `50 MM` di perairan dangkal (`21,5s`). | Gerak ekor siluet hiu halus di latar belakang *depth-of-field*. | `DEKAT PANTAI` (putih) → `DILAPIS BAJA` (`#FFD147`) `ANTI JANGKAR!` |
| `23,60 – 28,00` | **6. Fiber Core Zoom-Out → Space Frame 0** | Kamera masuk ke kilatan cahaya biru serat kaca yang menembak naik kembali ke peta bola Bumi antariksa identik dengan Frame `0` (`27,7s → 0,0s`). | Match-cut posisi bola Bumi & garis orbit Frame `0`. | `DETIK INI JUGA` (putih) → `VIDEO INI LEWAT` (`#38E8FF`) `DASAR LAUT...` (`#FFD147`) |

- **Ending & Alasan:** **Seamless Audio-Visual Loop** (*"...bahkan video yang sedang kamu tonton detik ini pun barusan melesat lewat dasar laut, karena..."* → menyambung ke *"Sembilan puluh sembilan persen internet dunia..."*). Menyadarkan penonton bahwa video yang sedang berputar di tangan mereka adalah bukti langsungnya.
- **Referensi Script VO:** `docs/SCRIPT-VO-14-HARI.md` → **Script #12 (Hari 11)** (`77 kata lisan`).

---

### PERINGKAT VIRAL #13 (Jadwal Tayang: HARI 12)
#### Judul: Rahasia Beton Romawi 2.000 Tahun yang Bisa Menambal Retaknya Sendiri di Air Laut!
- **Pilar & Gaya Engine:** Sejarah Rekayasa Material Kuno vs Modern · `short-studio` 3D Macro Concrete Fracture + Self-Healing Crystal Growth + Diegetic Split Comparison
- **Skor Prediksi Sutradara:** Hook `8,9` · Retention `9,0` · Engagement `8,9` · Kemudahan Produksi `8,4` → **Rata-rata: `8,80 / 10`**
- **Hook 0–3 Detik (*In Medias Res*):**
  - *Visual Frame 0:* Ombak besar menghantam dua pilar dermaga berdampingan: pilar beton modern berumur `50 tahun` pecah terkelupas memperlihatkan besi berkarat kemerahan, sedangkan pilar beton Romawi berumur **`2.000 TAHUN`** justru berkilau menutup celah retakannya sendiri dalam *time-lapse* makro (`0,0–2,8 dtk`).
  - *Kalimat Pertama VO (`≤1,8 dtk`):* *"Beton modern bisa hancur dalam puluhan tahun, kok dermaga Romawi dua ribu tahun malah makin kuat?"*
- **Fakta Inti Terverifikasi:**
  - Beton bertulang modern sangat kuat menahan beban tarik awal, namun ketika air garam merembes lewat retak mikro, **besi tulangan (*rebar*) mengalami korosi/karat yang memuai berkali-kali lipat volumenya**, sehingga mendesak dan memecahkan beton dari dalam (*spalling*).
  - Selama berabad-abad, ilmuwan mengira bintik-bintik kapur putih kecil berukuran milimeter (**`lime clasts`**) di dalam beton Romawi kuno hanyalah sisa adukan yang kurang rata.
  - Namun studi terobosan **MIT tahun 2023 (*Science Advances*, tim Prof. Admir Masic)** membuktikan orang Romawi sengaja memakai teknik **`hot-mixing`** — mencampur **kapur tohor kering (*quicklime* / `CaO`)** langsung dengan abu vulkanik (*pozzolana*) dan air hingga bereaksi eksotermik panas tinggi (**`~200°C`**), yang menciptakan bongkahan *lime clasts* rapuh kaya kalsium.
  - Saat beton Romawi retak, jalurnya otomatis mengarah ke bongkahan kapur putih itu; begitu air merembes masuk, kalsiumnya larut dan **mengkristal ulang menjadi kalsium karbonat (`CaCO₃`) yang menambal rapat retakannya sendiri** (dalam uji laboratorium MIT, retakan bocor tertutup tuntas dalam **`2 minggu`**!).
- **Alasan Viralnya:**
  - **Stop-Scroll:** Penonton Indonesia sangat akrab dengan pemandangan jalan/jembatan beton yang baru dicor sebentar sudah retak, sehingga kontras "teknologi 2.000 tahun lalu bisa sembuh sendiri" langsung memikat.
  - **Watch-to-End:** Animasi mikroskopis pertumbuhan kristal putih `CaCO₃` yang menjembatani dan mengunci jurang retakan beton dari dalam adalah visual *satisfying* berdaya tahan tonton tinggi.
  - **Comment / Share / Save:** Memicu perdebatan panas di komentar antara fakta teknik sipil (beton Romawi tidak pakai besi sehingga kurang cocok untuk gedung pencakar langit tipis) vs sindiran warga soal kualitas proyek jalan!
- **Beat Visual & Kamera (`28,0 dtk`, 6 Bahasa Kamera):**

| Rentang (dtk) | Teknik Kamera | Beat Aksi Visual (`≤ 1,5 dtk` per event) | Speed-Ramp / Hitstop / Fisika | Caption 1–3 Kata (Highlight Warna, Safe Area) |
|---|---|---|---|---|
| `0,00 – 2,80` | **1. Split Low-Angle Wave Impact** | Frame 0 ombak menghantam dua blok beton; kiri (`50 THN`) rontok serpihan di sekitar besi berkarat, kanan (`2.000 THN`) kokoh tak bergeming (`1,4s`). | Serpihan beton rontok berotasi di CoM jatuh ke air. | `BETON MODERN` (putih) `CEPAT RETAK` (`#FF4B4B`) → `KOK ROMAWI` (`#FFD147`) `2.000 TAHUN?!` |
| `2,80 – 7,20` | **2. Diegetic X-Ray Modern Rebar Rust** | Irisan beton modern: air garam masuk ke celah rambut (`3,4s`) → batang besi baja berkarat oranye-merah dan **memuai mendesak beton** hingga pecah terbelah dari dalam (`5,6s`). | Ekspansi radial silinder karat mendorong retak tarik keluar secara mekanis. | `BESI BERKARAT` (`#FF4B4B`) → `MEKAR PECAHKAN` (putih) `BETON!` |
| `7,20 – 12,60` | **3. Macro Cutaway Roman Hot-Mixing (`200°C`)** | Beralih ke penampang beton Romawi berabu vulkanik gelap penuh bintik putih **`lime clasts`** (`7,8s`); kilas pendaran reaksi panas **`HOT-MIXING 200°C`** kapur tohor mengunci kantong kalsium aktif (`10,4s`). | Pendar panas eksotermik merata di sekeliling butir kapur putih. | `RAHASIA MIT 2023:` (`#38E8FF`) → `ADUKAN PANAS` (`#FFD147`) `200 DERAJAT!` (`#FF4B4B`) |
| `12,60 – 18,80` | **4. Hero Macro Fracture & Self-Healing Lock** | Retakan tajam menjalar membelah matriks beton dan menabrak bongkahan kapur putih → **Vacuum Beat `90 ms` (`14,11–14,20s`)** → air laut menyentuh kapur (**Hitstop `14,20s`**) → jembatan kristal putih **`CaCO₃`** tumbuh cepat merajut dan mengunci rapat bibir retakan (`14,5–18,2s`)! | Pertumbuhan jembatan kristal menyambung dari kedua dinding retakan hingga menyatu penuh. | `[JEDA SFX 0,45s]` → `AIR MASUK` (`#38E8FF`) → `TAMBAL RETAK` (`#FFD147`) `OTOMATIS!` |
| `18,80 – 23,20` | **5. Editorial Insert `/graph` Leak Test** | Grafik kebocoran air uji lab MIT: aliran bocor turun dari `100%` menjadi **`0%` dalam `14 HARI`** (`20,8s`). | Teks & kurva terkunci aman dalam `x: 80..895 px`. | `BOCOR TERTUTUP` (putih) → `DALAM 2 MINGGU!` (`#38E8FF`) |
| `23,20 – 28,00` | **6. Hero Pantheon / Seawall Dual Shot** | Kamera mengorbit megah di depan pilar beton Romawi utuh vs pilar modern; dua pill pertanyaan debat muncul (`25,4s`). Dead-tail `0,28s`. | Pencahayaan matahari mediterania hangat dengan bayangan air realistis. | `TEKNOLOGI KUNO` (`#FFD147`) → `LEBIH CERDAS` (`#38E8FF`) / `BEDA FUNGSI?` (putih) |

- **Ending & Alasan:** **Debate CTA** (*"Menurut kamu, teknologi Romawi ini memang lebih jenius, atau beton modern sengaja mengejar kekuatan gedung tinggi?"*). Mengundang mahasiswa teknik sipil, tukang bangunan, dan penonton awam saling beradu argumen di komentar!
- **Referensi Script VO:** `docs/SCRIPT-VO-14-HARI.md` → **Script #13 (Hari 12)** (`81 kata lisan`).

---

### PERINGKAT VIRAL #14 (Jadwal Tayang: HARI 13)
#### Judul: Kenapa Hampir Semua Pesawat Komersial Menghindari Terbang Lurus di Atas Tibet?
- **Pilar & Gaya Engine:** Geografi Ekstrem & Rekayasa Keselamatan Penerbangan · `/vox` Pop-Up Relief Map (`world.json`) + `short-studio` 3D Altitude Decompression Slice + `/graph` Oxygen Countdown
- **Skor Prediksi Sutradara:** Hook `9,0` · Retention `8,9` · Engagement `8,5` · Kemudahan Produksi `8,7` → **Rata-rata: `8,78 / 10`**
- **Hook 0–3 Detik (*In Medias Res*):**
  - *Visual Frame 0:* Di atas peta radar penerbangan Asia bergaya `/vox`, ratusan titik pesawat menyemut di India, Tiongkok Timur, dan Asia Tenggara, namun tepat di tengah **Dataran Tinggi Tibet** menganga lubang kosong raksasa saat pop-up pegunungan kertas menghantam naik memutus benang merah jalur lurus pesawat (`0,0–2,6 dtk`).
  - *Kalimat Pertama VO (`≤1,8 dtk`):* *"Buka radar pesawat sekarang, kenapa hampir semua pesawat komersial menghindari terbang di atas Tibet?"*
- **Fakta Inti Terverifikasi:**
  - Bukan karena mitos segitiga misterius, melainkan aturan keselamatan darurat penerbangan yang dikenal sebagai **jebakan oksigen `15 menit`**.
  - Saat terbang jelajah di `~10.500 meter` (`35.000 kaki`), jika kabin tiba-tiba kehilangan tekanan udara (*dekompresi*), generator kimia pada masker oksigen kuning penumpang **hanya sanggup menyuplai oksigen sekitar `12 – 15 menit`**.
  - Karena itu, SOP darurat penerbangan dunia mewajibkan pilot segera menukikkan pesawat turun ke ketinggian bernapas aman **`3.000 meter` (`10.000 kaki`)** sebelum oksigen masker habis.
  - Masalah fatalnya: **Dataran Tinggi Tibet memiliki ketinggian tanah rata-rata `4.500 meter` (`14.800 kaki`)** dengan puncak-puncak pegunungan menjulang hingga `>8.000 meter`! Artinya di atas Tibet, batas aman `3.000 meter` itu **berada `1.500 meter` di bawah permukaan tanah** (pesawat mustahil turun ke `3.000 m` tanpa menabrak gunung, sementara bertahan di `>6.000 m` akan membuat penumpang kehabisan oksigen setelah menit ke-15!), ditambah masalah *single-engine drift-down ceiling* dan minimnya bandara darurat.
- **Alasan Viralnya:**
  - **Stop-Scroll:** Ajakan *"Buka radar pesawat sekarang..."* + visual lubang kosong di tengah peta penerbangan Asia langsung membangkitkan rasa ingin tahu detektif.
  - **Watch-to-End:** Momen irisan vertikal 3D yang memperlihatkan garis hijau `BATAS NAPAS 3.000 M` terkubur jauh di bawah batu gunung Tibet `4.500 M` adalah salah satu visual geografi-fisika paling jernih dan tak terlupakan.
  - **Comment / Share / Save:** Sangat cocok memanfaatkan aset asli `/vox` yang sudah dibangun khusus untuk relief ETOPO1 Tibet, namun ditingkatkan dengan 3D altitude slice + *seamless loop*.
- **Beat Visual & Kamera (`27,5 dtk`, 6 Bahasa Kamera, Ending *Seamless Loop*):**

| Rentang (dtk) | Teknik Kamera | Beat Aksi Visual (`≤ 1,5 dtk` per event) | Speed-Ramp / Hitstop / Fisika | Caption 1–3 Kata (Highlight Warna, Safe Area) |
|---|---|---|---|---|
| `0,00 – 2,60` | **1. Overhead `/vox` Flight-Radar Map** | Frame 0 arus pesawat mengelilingi lubang kosong Tibet; benang merah mencoba melintas lurus tapi terputus saat pop-up pegunungan Himalaya-Tibet terangkat tajam (`1,6s`). | Gerak pop-up `onTwos(t)` dengan highlighter kuning menyapu kata `TIBET`. | `LUBANG KOSONG` (`#FF4B4B`) → `DI LANGIT` (putih) `TIBET!` (`#FFD147`) |
| `2,60 – 7,40` | **2. Interior Cabin Cutaway → Oxygen Mask Drop** | Zoom-through ke siluet kabin pesawat di ketinggian `10.500 M`; lampu peringatan berkedip, masker kuning jatuh berayun dengan *timer* mundur **`15:00 → 00:00`** (`5,2s`). | Ayunan tali masker mengikuti gravitasi teredam (*damped pendulum*). | `MASKER OKSIGEN` (`#FFD147`) → `CUMA TAHAN` (putih) `15 MENIT!` (`#FF4B4B`) |
| `7,40 – 12,40` | **3. Side-Profile Standard Emergency Dive** | Di atas daratan biasa/laut, pesawat menukik mulus dari `10.500 M` turun menembus pita hijau **`BATAS NAPAS AMAN: 3.000 M`** sebelum timer habis (`9,8s`). | Sudut tukik darurat pesawat proporsional tanpa jungkir balik kartun. | `WAJIB TURUN KE` (putih) → `3.000 METER!` (`#38E8FF`) |
| `12,40 – 18,40` | **4. Hero Terrain Clash — Tibet `4.500 M` Wall** | Pesawat yang sama masuk di atas Tibet → **Vacuum Beat `90 ms` (`13,81–13,90s`)** → blok dataran tinggi Tibet menjulang di **`4.500 METER`** (**Hitstop `13,90s`**), mengubur garis hijau `3.000 M` sedalam `1.500 M` di bawah batu pegunungan (`15,8s`)! | Kontras visual absolut: pita hijau `3.000 M` tertimpa massa batu gelap `4.500–8.800 M`. | `[JEDA SFX 0,45s]` → `TANAHNYA SAJA` (`#FFD147`) `4.500 METER!` (`#FF4B4B`) |
| `18,40 – 22,80` | **5. Editorial Insert `/graph` + Engine Drift-Down** | Grafik ketinggian 1-mesin mati (*drift-down*) + jarak ke bandara darurat terdekat yang terhalang tembok puncak `>6.000 M` (`20,6s`). | Label berada penuh di dalam safe-area `x: 75..895 px`. | `TURUN = NABRAK` (`#FF4B4B`) → `DI ATAS =` (putih) `HABIS OKSIGEN!` (`#38E8FF`) |
| `22,80 – 27,50` | **6. `/vox` Red Yarn Reroute → Seamless Frame 0** | Kamera kembali ke atas meja peta `/vox`; benang merah pesawat melengkung rapi memutari pinggiran Tibet kembali ke komposisi identik Frame `0` (`27,2s → 0,0s`). | Koordinat kamera `aim()` dan bayangan lampu meja mengunci tepat ke nilai Frame `0`. | `PILIH MEMUTAR` (`#38E8FF`) `DEMI SELAMAT` (`#FFD147`) → `MAKANYA COBA...` (putih) |

- **Ending & Alasan:** **Seamless Audio-Visual Loop** (*"...makanya maskapai rela memutar ribuan kilometer demi nyawa penumpang, jadi jangan heran waktu kamu..."* → menyambung ke *"Buka radar pesawat sekarang..."*).
- **Referensi Script VO:** `docs/SCRIPT-VO-14-HARI.md` → **Script #14 (Hari 13)** (`77 kata lisan`).

---

## BAGIAN 3 — STRATEGI CHANNEL & SISTEM OPERASI PERTUMBUHAN

### 3.1 DNA Channel & 4 Pola Seri Berkelanjutan (Hari 15 – Hari 90+)

Channel Shorts yang meledak lalu bertahan lama tidak pernah hidup dari "topik acak setiap hari", melainkan dari **Format Berulang (*Repeatable Franchises*)** dengan satu janji tajam ke penonton.

#### A. Janji Utama ke Penonton (*Core Brand Promise*)
> **"Dalam 28 detik, kamu melihat mekanisme fisik tersembunyi di balik hal yang tiap hari kamu anggap biasa — dibedah dengan skala dan angka nyata, bukan sekadar katanya."**

#### B. Ciri Khas Visual & Audio (*Signature Recognition* dalam 0,5 Detik Tanpa Lihat Nama Akun)
1. **Palet Warna Semantik Terkunci:**
   - Putih bersih `#FFFFFF` = narasi jembatan.
   - **Emas `#FFD147`** = objek utama, mekanisme kunci, atau kekuatan material.
   - **Merah `#FF4B4B`** = ancaman, batas bahaya, kegagalan struktur, atau suhu ekstrem.
   - **Cyan `#38E8FF`** = angka terukur, fakta *twist* ilmiah, atau zona aman.
2. **Satu Momen *Diegetic Slice / Breakdown* + Satu Shot `/graph`:** Setiap video selalu memiliki momen objek/peta dibelah secara 3D di depan mata ditambah 1 shot grafik `2–3 detik` yang mengunci angkanya.
3. **Tanda Tangan Audio (*Sonic Watermark*):** Setiap video memiliki **`85–95 ms Pre-Impact Vacuum Drop`** (hening kedap mendadak tepat sebelum klimaks visual) yang langsung disambar *sub-bass thump `55 Hz`* + sapaan akrab **`"kamu"`** dari persona suara teman pintar.

#### C. Empat Format Seri Berulang Setelah 14 Hari Pertama

| Nama Seri Internal | Mesin Visual Utama | Formula Hook & Mekanisme | Contoh Ide Episode Lanjutan (Batch Hari 15–30) |
|---|---|---|---|
| **Seri 1: `BEDAH LAPIS`** | `short-studio` 3D Prop + `/breakdown` + `/graph` | *"Benda tipis/kecil X sanggup menahan Y — rahasianya ada di lapisan ke-Z."* | • Helm SNI vs Helm Murah Saat Menghantam Aspal<br>• Kenapa Kaca Anti-Peluru Wajib Berlapis Plastik Lunak?<br>• Bagaimana Chip HP `3 nm` Dibuat dengan Menembak Tetesan Timah `50.000×/detik`? |
| **Seri 2: `ANOMALI NUSANTARA & PETA TERLARANG`** | `/vox` Paper Map + 3D Crust/Ocean Slice | *"Lihat titik kosong/garis sempit di peta ini — di bawahnya tersembunyi struktur raksasa."* | • Palung Weber Laut Banda: Titik Terdalam RI (`7.440 m`) yang Menelan Gunung Everest<br>• Kenapa Letusan Danau Toba Purba (`VEI-8`) Nyaris Memusnahkan Manusia?<br>• Kenapa Selat Malaka Jadi Leher Botol Ekonomi Dunia? |
| **Seri 3: `FISIKA JALANAN & DAPUR`** | `short-studio` 3D Macro Physics + X-Ray | *"Hal yang sering kamu lakukan di dapur/jalan ini punya reaksi fisika ekstrem dalam sepersekian detik."* | • Kenapa Menyiram Segelas Air ke Minyak Terbakar Memicu Bola Api `1.700×` Lipat?<br>• Kenapa Burung Santai di Kabel PLN `20.000 Volt` Tanpa Kesetrum?<br>• Kenapa Rel Kereta Cepat Tanpa Celah Nggak Bengkok Dijemur Panas Tropis? |
| **Seri 4: `EFEK KUPU-KUPU SEJARAH`** | `/anthropic` Horizon Cut + `/vox` + 3D Prop | *"Satu kesalahan kecil / bencana di tahun X memaksa lahirnya teknologi Y yang kamu pakai hari ini."* | • Tragedi Pesawat Jet Pertama `1954`: Kenapa Jendela Pesawat Dilarang Keras Berbentuk Kotak?<br>• Satu Ilmuwan yang Meracuni Udara Dunia dengan Bensin Timbal sekaligus Menciptakan Freon CFC |

---

### 3.2 Jadwal, Jam Posting Indonesia & SOP Produksi Batch

#### A. Rekomendasi Jam Posting Harian (`1 Short / Hari`)

Untuk mengunci audiens **Gen-Z & Milenial Indonesia (`17–32 tahun`)** lintas tiga zona waktu nasional sekaligus memberi algoritma waktu *seed testing* panjang sebelum jam tidur:

| Hari | Jam Upload (WIB) | Waktu Setara WITA / WIT | Alasan Psikologis & Algoritmik |
|---|---|---|---|
| **Senin – Jumat** | **`18.15 – 18.45 WIB`** | `19.15–19.45 WITA` / `20.15–20.45 WIT` | **Golden Window Nasional.** Menangkap jam komuter pulang kerja/kuliah & selesai makan malam/Maghrib di Jawa–Sumatera (WIB) tepat bersamaan dengan *prime-time* santai malam di Kalimantan–Bali–Sulawesi (WITA) dan Indonesia Timur (WIT). Memberi `3,5–4 jam` trafik aktif penuh sebelum pukul `22.30 WIB`. |
| **Sabtu** | **`18.00 – 18.30 WIB`** | `19.00–19.30 WITA` / `20.00–20.30 WIT` | Konsistensi sinyal ritme harian sebelum penonton keluar malam Minggu. |
| **Minggu** *(Slot Uji A/B)* | **`11.45 WIB` atau `18.00 WIB`** | `12.45 WITA` / `13.45 WIT` *(atau malam)* | Minggu siang adalah puncak *scroll* santai & kirim video ke grup keluarga/teman. Gunakan Minggu untuk episode *high-share* (Hari 7 Nyamuk, Hari 14 Tambora). Setelah 2 minggu, kunci jam Minggu yang menghasilkan *Viewed vs Swiped Away* tertinggi di 2 jam pertama. |

> **Aturan Disiplin Upload:** Gunakan fitur **Schedule** di YouTube Studio minimal `12–24 jam` sebelum tayang agar pemrosesan HD `1080×1920` dan indeksasi metadata audio/teks YouTube selesai 100% sebelum frame pertama dikirim ke *seed audience*.

#### B. SOP Siklus Produksi Batch (Wajib Buffer Minimal 3 Episode!)

Jangan pernah memproduksi Short dengan sistem kejar tayang harian. Ikuti alur 2-Pass terkunci:
1. **Pra-Peluncuran (Sebelum Hari 1 Upload):** Selesaikan rekaman Gemini TTS + *Pass-2 caption/audio sync* untuk **Hari 1, Hari 2, dan Hari 3** terlebih dahulu. Baru mulai posting Hari 1 ketika **minimal 3 MP4 final ber-VO sudah lulus QA 2 Lapis** di disk.
2. **Rabu – Jumat:** Agent membangun scene & merender *Pass-1* (blocking visual + `stem-musik-sfx.wav`) untuk 3–4 episode berikutnya.
3. **Sabtu Pagi (Sesi VO Batch 45 Menit):** Generate 4–7 file WAV VO sekaligus di Gemini TTS menggunakan `docs/SCRIPT-VO-14-HARI.md`. Dengarkan telinga langsung; bila ada satu kata aneh intonasinya, *regenerate* saat itu juga.
4. **Sabtu Sore (Sesi Otomasi Sync & Pass-2 Render):** Jalankan `prepare-vo-gemini.py` (trim `-120 dB` digital silence di pocket SFX, `1,00×` tanpa time-stretch, ekstrak `faster-whisper` + koreksi RMS `-42 dB`) → update `config/words_ref.json` → jalankan `test-safe-area.mjs` + `render.mjs` (~1 menit/episode di GPU) + mix sidechain ducking + verifikasi transkrip Whisper kata kunci 100%.
5. **Minggu Siang:** Audit gerak Lapisan B (`2,5 fps` + `6 fps` burst), pastikan skor `≥ 8,0/10`, lalu *Schedule* 7 episode seminggu penuh di YouTube Studio.

---

### 3.3 Metrik Wajib Pantau & Ambang Keputusan Tegas (Scale / Pivot / Kill)

Pada YouTube Shorts, *thumbnail CTR* di beranda hampir tidak menentukan viralitas karena `>85%` impresi datang langsung dari **Shorts Feed**. Pantau **4 Metrik Inti** ini pada jam ke-24, jam ke-48, dan evaluasi batch pada Hari ke-16:

| Metrik YouTube Analytics | Zona Bahaya (Merah) | Zona Sehat (Kuning) | Zona Viral (Hijau) | Apa yang Sebenarnya Diukur? |
|---|---|---|---|---|
| **1. `Viewed vs Swiped Away`** *(Rasio Bertahan vs Geser)* | **`< 62%`** | `65% – 73%` | **`≥ 75% – 83%+`** | **Kualitas Detik `0,0 – 2,5`** (Frame `0` gerak visual + kalimat pertama VO + warna caption pertama). |
| **2. `Average Percentage Viewed` (APV)** *(untuk durasi `26–29 dtk`)* | **`< 78%`** | `82% – 96%` | **`≥ 98% – 125%+`** | **Kepadatan Pacing, Twist Tengah & Dead-Tail Akhir** (termasuk apakah *Seamless Loop* berhasil memicu putar ulang). |
| **3. `Comments per 1.000 Views`** | **`< 1,5 / 1k`** | `2,0 – 4,0 / 1k` | **`≥ 5,0+ / 1k`** | **Ketajaman Debate CTA** di 3 detik terakhir (apakah membelah dua kubu opini penonton). |
| **4. `Shares per 1.000 Views`** | **`< 2,0 / 1k`** | `3,0 – 5,5 / 1k` | **`≥ 6,5+ / 1k`** | **Kekuatan Fakta & Relevansi Sosial** (apakah penonton merasa pintar/peduli saat mengirimkannya ke teman/grup WA). |

#### Tiga Aturan Keputusan Tegas Tanpa Kompromi (Evaluasi Hari ke-16):

1. **KAPAN FORMAT DITERUSKAN & DIGANDAKAN (*SCALE*):**
   - Jika sebuah pasangan `[Pilar + Gaya Visual]` mencetak **`Viewed vs Swiped ≥ 73%`** DAN **`APV ≥ 92%`** (atau **`Shares ≥ 6 / 1k`**) pada minimal 2 episode:
   - **Tindakan:** Gandakan porsinya menjadi **50% dari kalender Batch 2 (Hari 15–28)** dan segera buat *episode sekuel langsung* dalam 5 hari (mis. jika *Aspal 10 Menit Gerimis* meledak, segera rilis *Minyak Terbakar Disiram Air* atau *Rem ABS vs Non-ABS di Pasir*).
2. **KAPAN FORMAT DIUBAH / DIBEDAH ULANG (*PIVOT PACKAGING*):**
   - **Kasus A — Isi Bagus tapi Hook Lemah (`Viewed vs Swiped < 62%`, namun `APV ≥ 90%`):** Penonton yang bertahan sangat suka isinya, tapi mayoritas keburu *swipe* di detik pertama. **Jangan buang topiknya!** Buat ulang topik sejenis dengan mengganti Frame `0` menjadi benturan jarak dekat (*ECU macro*) dan pangkas kalimat pertama menjadi `< 7 kata` paling provokatif.
   - **Kasus B — Hook Kuat tapi Tengah Bocor (`Viewed vs Swiped ≥ 75%`, namun `APV < 78%`):** Buka grafik kurva retensi per detik, cari titik terjun `>5%`. Bila jatuh di tengah penjelasan mekanisme, berarti naskah terlalu panjang/teknis → **pangkas durasi format tersebut dari `28 detik` menjadi `21–23 detik` (`~62–66 kata`)** dan percepat masuknya *Hero Impact*.
   - **Kasus C — Views Tinggi tapi Komentar Sepi (`< 1,5 / 1k`):** Ganti *Seamless Loop* pada pilar tersebut menjadi *Debate CTA dua kubu* (atau sematkan *Pinned Comment* provokatif dari akun kreator sendiri tepat saat video tayang!).
3. **KAPAN FORMAT DIBUANG TANPA AMPUN (*KILL*):**
   - Jika satu pilar topik atau gaya visual sudah dicoba **minimal 3 episode berbeda** (semua sudah lolos QA `≥ 8,0/10`) namun ketiganya konsisten berada di **`Viewed vs Swiped < 60%` DAN `APV < 78%` DAN `Shares < 2 / 1k`**:
   - **Tindakan:** **HENTIKAN & BUANG** pilar/gaya visual tersebut dari batch berikutnya. Jangan jatuh cinta pada kerumitan kode shader-nya — di YouTube Shorts, perhatian penonton Indonesia adalah satu-satunya hakim tertinggi.
