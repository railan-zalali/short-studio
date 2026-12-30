# BUKU NASKAH VOICEOVER 14 EPISODE — FORMAT `STYLE` / `TRANSCRIPT` / `SFX_POCKET` (GEMINI TTS & `short-studio`)

- **Pasangan Dokumen:** `docs/RENCANA-14-HARI.md` (Urutan naskah mengikuti **Peringkat Potensi Viral #01 s.d. #14**, lengkap dengan label **Jadwal Tayang Hari 1 s.d. Hari 14**).
- **Target Durasi & Kepadatan:** **`75 – 85 kata lisan`** per episode *(tidak menghitung header `[BEAT ...]`, label `STYLE:`, `TRANSCRIPT:`, `SFX_POCKET:`, maupun tag napas `<breath>` / `<short pause>`)* → menghasilkan durasi bicara efektif **`~25 – 29 detik`** pada ritme `~2,8 – 3,0 kata/detik` (+ `SFX_POCKET` `0,40–0,50 dtk`), *dead-tail* akhir `≤ 0,30 dtk`.
- **Persona Suara Terkunci:** Laki-laki muda Indonesia (`22–28 tahun`), energik, artikulasi tajam, gaya **"teman pintar yang antusias membocorkan rahasia sains ke kamu"** (bukan gaya pembaca berita kaku, bukan gaya guru mendikte).
- **Format Baru (5-Beat Terpisah + Arahan Prosodi Inggris):** Setiap episode dipecah menjadi `[BEAT 1 — Hook]`, `[BEAT 2 — Setup]`, `[BEAT 3 — Pre-Impact]`, `SFX_POCKET: X.XX detik`, `[BEAT 4 — Post-Impact / Twist]`, dan `[BEAT 5 — CTA]` *(atau `[BEAT 5 — Loop]` untuk episode Seamless Loop `#08, #09, #10, #12, #14`)*.

---

## 0. PANDUAN WAJIB SEBELUM GENERATE DI GEMINI TTS

### A. Cara Input Format `STYLE` / `TRANSCRIPT` / `SFX_POCKET` ke Gemini TTS
Saat menggunakan **Google AI Studio (Gemini 2.5 Flash/Pro Preview TTS)** — direkomendasikan voice **`Puck`** atau **`Orus`** — **instruksi gaya berbahasa Inggris** memberi kontrol prosodi, jarak mikrofon (*close-mic*), perubahan tempo, dan naik-turun intonasi yang jauh lebih konsisten dibanding tag emosi Bahasa Indonesia di dalam teks.

> **ATURAN MUTLAK:** Label `[BEAT ...]`, `STYLE:`, `TRANSCRIPT:`, dan `SFX_POCKET: X.XX detik` adalah **arahan sutradara — JANGAN PERNAH ikut dibacakan**. Hanya teks setelah `TRANSCRIPT:` yang boleh masuk ke kolom ucapan TTS.

**Mode 1 — Per-Beat (Paling Direkomendasikan untuk Kontrol Presisi):**
1. Buat 5 klip terpisah (`beat1.wav` s.d. `beat5.wav`) untuk satu episode.
2. Di setiap beat, salin isi baris `STYLE:` ke kotak **Style Instructions**, lalu salin isi baris `TRANSCRIPT:` ke kotak **Text / Script**.
3. Simpan celah digital `-120 dB` tepat di antara akhir `beat3.wav` dan awal `beat4.wav` selebar nilai `SFX_POCKET` (mis. `0.45 detik` atau `0.50 detik`) saat menyusun `vo_timed.wav`.
4. Untuk episode **Seamless Loop** (`#08, #09, #10, #12, #14`), jangan tambahkan jeda panjang di akhir `beat5.wav` — pangkas hingga tersisa `0,08–0,15 dtk` agar kalimat penutup langsung menyambung mulus ke Frame 0 `[BEAT 1 — Hook]`.

**Mode 2 — Satu Take (Single-Pass Opsional):**
Jika ingin merekam satu file WAV utuh sekaligus, tempelkan base prompt ini ke **Style Instructions**, lalu gabungkan hanya 5 baris `TRANSCRIPT:` (sisipkan jeda napas/titik koma di antara Beat 3 → Beat 4, lalu lebarkan heningnya di editor sesuai `SFX_POCKET`):

```text
Young Indonesian male speaker (mid-20s), smart-friend science storyteller energy, close-mic conversational warmth, brisk YouTube Shorts pacing (~2.9 words/sec), sharp final consonants (distinguish words like panah vs panas, mikron, persen, derajat).
Shift emotion dynamically from curious hook -> confident fast setup -> leaning-in suspense before impact -> punchy amazed reveal -> playful debate challenge or seamless rising loop.
Treat angle-bracket cues like <breath> and <short pause> strictly as natural non-verbal vocal/timing cues; NEVER read them aloud.
```

> **Catatan Kompatibilitas Tag `<breath>` & `<short pause>`:**
> Gemini 2.5 Preview TTS dapat memperlakukan `<breath>` / `<short pause>` sebagai tarikan napas dan jeda mikro alami. **Jika antarmuka/wrapper TTS tertentu masih membacakan kata `"breath"` atau `"short pause"` secara harfiah**, hapus tag `<[^>]+>\s*` sebelum *Generate*, lalu sisipkan jeda mikro `0,15–0,25 dtk` secara manual saat merakit `vo_timed.wav`.

### B. Kamus Ejaan Fonetik Bahasa Indonesia (Anti-Salah Ucap TTS & Anti-Salah Baca Whisper)
Naskah di bawah sudah memakai ejaan fonetik konsisten dengan tanda hubung untuk akronim dan kata serapan rawan meleset, sementara kolom **Teks Visual Caption (`words_ref.json`)** tetap memakai ejaan baku layar:

| Kata Asli / Teknis | Ditulis di `TRANSCRIPT:` TTS | Teks di Caption Layar (`words_ref.json`) | Alasan Fonetik |
|---|---|---|---|
| `HP` | `ha-pe` | `HP` | Mencegah TTS mengeja *"H-P"* bahasa Inggris atau terlalu cepat tertelan. |
| `casing` | `ke-sing` | `CASING` | Mencegah bacaan kaku *"ca-sing"* atau *"ce-sing"*. |
| `MIT` | `em-ai-ti` | `MIT 2023` | Menjamin pelafalan akronim kampus tepat seperti lidah Indonesia-Inggris natural. |
| `charge` / `nge-charge` | `nge-cas` / `cas` | `CHARGE` / `CAS` | Bahasa lisan sehari-hari Gen-Z Indonesia & ritme suku kata rapat. |
| `lithium-ion` | `litium-ion` | `LITHIUM-ION` | Menghindari bunyi *"th"* Inggris yang terdengar belang. |
| `micronewton` | `mikro-nyuton` | `MIKRONEWTON (µN)` | Memastikan *"newton"* dibaca *"nyuton"*, bukan *"new-ton"*. |
| `microwave` | `maikrowef` | `MICROWAVE` | Mencegah pelafalan kaku *"mi-cro-wa-ve"*. |
| `GHz` | `gigaherts` | `2,45 GHZ` | Memastikan angka desimal & satuan frekuensi diucapkan utuh. |
| `Sundaland` | `Sunda-land` | `SUNDALAND` | Mencegah penggabungan suku kata yang membingungkan Whisper. |
| `Draisine` | `Drai-zin` | `DRAISINE 1817` | Pelafalan Jerman bersih untuk sepeda pertama Karl von Drais. |
| `Karl von Drais` | `Karl fon Drais` | `KARL VON DRAIS` | Huruf `v` Jerman berbunyi `f`. |
| `bumper` | `bamper` | `BUMPER` | Pelafalan lisan Indonesia alami. |
| `wok hei` | `wok hei` | `WOK HEI` | Dipertahankan (Whisper boleh membaca `wok hey` / `wok hai` selama vokal tegas). |
| Angka (`1.500`, `405.500`, `127`) | Ditulis huruf penuh (`seribu lima ratus`, dst.) | Ditulis angka pendek (`1.500 M/DTK`, `405.500 KM`, `127`) | Menjamin jumlah kata lisan terukur presisi `75–85 kata` dan bebas salah baca titik ribuan/desimal. |

### C. Protokol Wajib 4 Langkah Setelah WAV Gemini TTS Selesai (Dilarang `ffmpeg -c:v copy` Mentah!)
1. **Rakit, Trim & `SFX_POCKET` (`1,00×` Zero Time-Stretch):** Pangkas *digital silence* awal hingga tersisa `0,05 dtk`, pastikan jeda hening antara `[BEAT 3 — Pre-Impact]` dan `[BEAT 4 — Post-Impact / Twist]` tepat selebar `SFX_POCKET` (`Vacuum Beat 80–95 ms` + `Hero Impact SFX 0,32–0,42 dtk`), dan sisakan *dead-tail* akhir `0,25–0,30 dtk` (`0,08–0,15 dtk` untuk Seamless Loop).
2. **Ekstrak Timestamp Kata + Koreksi RMS `-42 dB`:** Jalankan `faster-whisper` (`small`/`medium`, `language="id"`, `word_timestamps=True`), lalu koreksi onset kata pertama sesudah `SFX_POCKET` memakai deteksi energi akustik RMS `-42 dB` supaya caption tidak bocor muncul `0,15 dtk` lebih awal.
3. **Update `config/words_ref.json` & Re-Render Pass-2:** Masukkan timestamp kata aktual ke `words_ref.json` (toleransi `≤ ±0,06 dtk`), jalankan `node scripts/test-safe-area.mjs` → `node scripts/render.mjs --skip-audio`, lalu *mix* VO dengan `stem-musik-sfx.wav` menggunakan *sidechain ducking* (`-14 LUFS`, `TP ≤ -1,5 dBTP`).
4. **Gate Akhir Artikulasi Whisper:** Jalankan `faster-whisper` sekali lagi pada MP4 final ber-musik; pastikan daftar **Kata Kunci Wajib Lolos** di bawah tiap episode terbaca 100% akurat.

---

## SCRIPT #01 — PERINGKAT VIRAL #1 (Jadwal Tayang: HARI 4)
### Judul: Kenapa Jalan Aspal Justru Paling Licin Mematikan di 10 Menit Pertama Gerimis?
- **Pilar:** Sains Fisika Keseharian · **Jumlah Kata Lisan:** `78 kata` · **Estimasi Durasi Final:** `~27,0 detik`
- **Ending:** Debate CTA

#### Naskah Siap Salin-Tempel ke Gemini TTS:
```text
[BEAT 1 — Hook]
STYLE: Urgent, sharp, slightly incredulous, brisk pace, close-mic conversational energy, punchy emphasis on the contrast at the end.
TRANSCRIPT: Jalan aspal paling licin mematikan justru bukan pas hujan deras, tapi sepuluh menit pertama gerimis!

[BEAT 2 — Setup]
STYLE: Crisp, confident, smart-friend explanatory tone, steady mid-range pitch, fast articulation so every noun lands cleanly.
TRANSCRIPT: Kok bisa hujan rintik lebih bahaya buat ban kamu? Selama cuaca kering, pori aspal menimbun oli mesin dan debu karet ban.

[BEAT 3 — Pre-Impact]
STYLE: Leaning in conspiratorially, tension tightening, slight slowdown on the final three words before the cut.
TRANSCRIPT: <breath> Begitu gerimis tipis turun, airnya belum cukup deras membilas. Karena lebih ringan, oli justru terangkat mengapung,

SFX_POCKET: 0.50 detik

[BEAT 4 — Post-Impact / Twist]
STYLE: Sudden burst of alarm and clarity, energetic rapid delivery, sharp final consonants on the impact words.
TRANSCRIPT: membentuk selaput licin mirip sabun yang bikin daya cengkeram ban kamu anjlok drastis dalam sekejap!

[BEAT 5 — CTA]
STYLE: Friendly, playful challenge, lively conversational tempo, inviting upward inflection on the final option.
TRANSCRIPT: <short pause> Pas gerimis baru turun, kamu tim menepi dulu atau lanjut pelan?
```

#### Pemetaan Pocket SFX & Highlight Caption (`words_ref.json`):
- **Pocket Vacuum + SFX Utama (`SFX_POCKET: 0.50 detik`):** Vacuum drop `95 ms` sesudah kata *"mengapung"* → SFX 3 lapis *tire hydro-oil screech + wet slap + sub-thump 55 Hz* tepat saat Hitstop ban kehilangan traksi, disusul masuknya Beat 4 *"membentuk selaput licin..."*.
- **Token Highlight Warna Wajib:** `10 MENIT` (`#FF4B4B`), `GERIMIS!` (`#FFD147`), `HUJAN RINTIK` (`#38E8FF`), `OLI MESIN` (`#FFD147`), `TERANGKAT MENGAPUNG` (`#38E8FF`), `SELAPUT LICIN` (`#FF4B4B`), `ANJLOK DRASTIS!` (`#FF4B4B`), `MENEPI DULU` (`#38E8FF`), `LANJUT PELAN?` (`#FFD147`).
- **Kata Kunci Wajib Lolos Audit Whisper:** `aspal`, `licin`, `gerimis`, `pori`, `oli`, `karet`, `mengapung`, `sabun`, `cengkeram`, `ban`, `menepi`.

---

## SCRIPT #02 — PERINGKAT VIRAL #2 (Jadwal Tayang: HARI 3 — *Sinkron Episode `hari-03-nasi-goreng-tektek`*)
### Judul: Kenapa Nasi Goreng Abang Tek-Tek Selalu Lebih Enak dari Buatan Rumah?
- **Pilar:** Sains Kimia & Termodinamika Kuliner · **Jumlah Kata Lisan:** `79 kata` · **Estimasi Durasi Final:** `~27,5 detik`
- **Ending:** Debate CTA

#### Naskah Siap Salin-Tempel ke Gemini TTS:
```text
[BEAT 1 — Hook]
STYLE: Curious, slightly baffled, lively close-mic tone, playful upward inflection on the final question.
TRANSCRIPT: Resepnya sama persis, tapi kok nasi goreng abang tek-tek selalu lebih sedap dari buatan kamu di rumah?

[BEAT 2 — Setup]
STYLE: Confident, enthusiastic smart-friend tone, crisp rapid articulation, slight smirk on the kitchen comparison.
TRANSCRIPT: Bukan gara-gara bumbu rahasia atau kecap khusus! Kompor tekanan tinggi bikin suhu wajan tembus tiga ratus derajat, sedangkan kompor rumah cuma bikin nasi lembek berair.

[BEAT 3 — Pre-Impact]
STYLE: Building anticipation, leaner close-mic delivery, subtle slowdown on the last three words right before the flame hit.
TRANSCRIPT: <breath> Nah, begitu wajan super panas itu dilempar tinggi, kabut minyak halusnya langsung menyambar api,

SFX_POCKET: 0.45 detik

[BEAT 4 — Post-Impact / Twist]
STYLE: Explosive culinary awe, bright punchy burst of energy, sharp crisp consonants, fast release.
TRANSCRIPT: melahirkan aroma asap khas wok hei dan karamelisasi sedap dalam hitungan detik!

[BEAT 5 — CTA]
STYLE: Casual, cheeky foodie challenge, brisk tempo, inviting upward pitch at the end.
TRANSCRIPT: <short pause> Menurut kamu, rahasia utamanya menang di api atau tetap di bumbunya?
```

#### Pemetaan Pocket SFX & Highlight Caption (`words_ref.json`):
- **Pocket Vacuum + SFX Utama (`SFX_POCKET: 0.45 detik`):** Sinkron langsung dengan `config.json` Hari 3 (`vacuumWindows: [17.21, 17.30]`, `sfxPocket: 0.45s` → `hero_flame_roar` + `hero_sizzle_bed`) tepat sesudah kata *"api"* sebelum *"melahirkan aroma asap..."*.
- **Token Highlight Warna Wajib:** `LEBIH SEDAP` (`#FFD147`), `>300°C!` / `300 DERAJAT!` (`#FF4B4B`), `LEMBEK BERAIR` (`#38E8FF`), `MENYAMBAR API` (`#FF4B4B`), `WOK HEI` (`#FFD147`), `KARAMELISASI` (`#38E8FF`), `DI API` (`#FF4B4B`), `BUMBUNYA?` (`#FFD147`).
- **Kata Kunci Wajib Lolos Audit Whisper:** `resepnya`, `nasi goreng`, `bumbu`, `kecap`, `tiga ratus derajat`, `kompor`, `minyak`, `api`, `aroma`, `karamelisasi`. *(Catatan: kata asing `wok hei` boleh terbaca `wok hey` / `wok hai` di Whisper selama bunyi vokalnya tegas).*

---

## SCRIPT #03 — PERINGKAT VIRAL #3 (Jadwal Tayang: HARI 7)
### Judul: Kenapa Tusukan Nyamuk Nggak Terasa Sakit? Ternyata Bukan 1 Jarum, tapi 6 Pisau Bedah!
- **Pilar:** Sains Biofisika Mikro · **Jumlah Kata Lisan:** `81 kata` · **Estimasi Durasi Final:** `~28,5 detik`
- **Ending:** Debate CTA

#### Naskah Siap Salin-Tempel ke Gemini TTS:
```text
[BEAT 1 — Hook]
STYLE: Intrigued, relatable wince-to-wonder shift, brisk pace, upward inflection on the final question.
TRANSCRIPT: Jarum suntik dokter langsung bikin kamu meringis, tapi kok gigitan nyamuk nggak kerasa sama sekali?

[BEAT 2 — Setup]
STYLE: Crisp, authoritative yet fascinated tone, fast articulation, sharp pop on the number six.
TRANSCRIPT: Karena mulut nyamuk ternyata bukan satu jarum, tapi enam pisau bedah mikro! Saat mendarat di kulit kamu, sarung luarnya menekuk buat menyangga,

[BEAT 3 — Pre-Impact]
STYLE: Eerie, hushed close-mic fascination, steady tension building, slight slowdown on the final three words.
TRANSCRIPT: <breath> lalu dua pisau bergerigi halusnya menggergaji kulit lima belas kali per detik,

SFX_POCKET: 0.45 detik

[BEAT 4 — Post-Impact / Twist]
STYLE: Amazed, punchy rush of disbelief, sparkling clarity on every number, forceful finish.
TRANSCRIPT: dengan gaya cuma delapan belas mikro-nyuton! Seratus ribu kali lebih ringan dari jarum medis, sampai saraf nyeri kamu gagal mendeteksi!

[BEAT 5 — CTA]
STYLE: Playful, relatable banter, smiling brisk cadence, inviting upward tilt at the end.
TRANSCRIPT: <short pause> Jujur, yang paling bikin kamu emosi itu bekas gatalnya atau suara berdengungnya?
```

#### Pemetaan Pocket SFX & Highlight Caption (`words_ref.json`):
- **Pocket Vacuum + SFX Utama (`SFX_POCKET: 0.45 detik`):** Vacuum drop `85 ms` sesudah *"per detik"* → SFX 3 lapis *micro-chitin buzz 15 Hz + soft membrane slip + low sub-pulse* tepat saat bilah melewati simpul saraf biru tanpa menyalakannya.
- **Token Highlight Warna Wajib:** `NGGAK KERASA` (`#38E8FF`), `BUKAN 1 JARUM` (`#FF4B4B`), `6 PISAU MIKRO!` (`#FFD147`), `15 KALI/DTK` (`#38E8FF`), `18 MIKRONEWTON` (`#38E8FF`), `100.000×` (`#FFD147`), `GAGAL DETEKSI!` (`#FF4B4B`), `GATALNYA` (`#FF4B4B`), `BERDENGUNGNYA?` (`#FFD147`).
- **Kata Kunci Wajib Lolos Audit Whisper:** `jarum`, `nyamuk`, `enam`, `pisau`, `kulit`, `bergerigi`, `menggergaji`, `lima belas`, `seratus ribu`, `saraf`, `gatalnya`, `berdengungnya`.

---

## SCRIPT #04 — PERINGKAT VIRAL #4 (Jadwal Tayang: HARI 5)
### Judul: Kenapa Charge HP dari 0 ke 80% Ngebut Banget, tapi 20% Terakhirnya Lama Minta Ampun?
- **Pilar:** Teknologi & Elektrokimia Harian · **Jumlah Kata Lisan:** `82 kata` · **Estimasi Durasi Final:** `~27,5 detik`
- **Ending:** Debate CTA

#### Naskah Siap Salin-Tempel ke Gemini TTS:
```text
[BEAT 1 — Hook]
STYLE: Relatable exasperation mixed with curiosity, brisk everyday pace, upward inflection on the complaint.
TRANSCRIPT: Nge-cas ha-pe kamu dari nol ke delapan puluh persen ngebut banget, kok dua puluh persen terakhirnya lama minta ampun?

[BEAT 2 — Setup]
STYLE: Reassuring, sharp tech-explainer tone, steady mid-range pitch, crisp fast delivery.
TRANSCRIPT: Ini bukan akal-akalan pabrik, tapi sistem penyelamat baterai litium-ion! Saat masih kosong, arus penuh bebas memompa ion masuk ke celah grafit.

[BEAT 3 — Pre-Impact]
STYLE: Tightening tension, warning undertone leaning close to the mic, slight slowdown on the final three words.
TRANSCRIPT: <breath> Tapi lewat delapan puluh persen, slot parkirnya penuh sesak. Kalau arus tetap dipaksa ngebut,

SFX_POCKET: 0.50 detik

[BEAT 4 — Post-Impact / Twist]
STYLE: Sharp, stunned warning energy, sudden punch on the needle image, clean rapid consonants.
TRANSCRIPT: ionnya malah menumpuk jadi jarum logam tajam yang bisa menusuk membran tipis dua belas mikron!

[BEAT 5 — CTA]
STYLE: Friendly, teasing tech-debate tone, quick upbeat cadence, upward pitch at the end.
TRANSCRIPT: <short pause> Kalau kamu sendiri, tim cabut cas di delapan puluh atau wajib seratus persen?
```

#### Pemetaan Pocket SFX & Highlight Caption (`words_ref.json`):
- **Pocket Vacuum + SFX Utama (`SFX_POCKET: 0.50 detik`):** Vacuum drop `90 ms` sesudah *"dipaksa ngebut"* → SFX 3 lapis *crystalline metallic crackle + electric arc snap + sub-warning thud* tepat saat jarum dendrit berhenti `1 mikron` di depan membran separator `12 µm`.
- **Token Highlight Warna Wajib:** `0 KE 80%` (`#38E8FF`), `20% TERAKHIR` (`#FF4B4B`), `PENYELAMAT BATERAI` (`#FFD147`), `CELAH GRAFIT` (`#38E8FF`), `PENUH SESAK!` (`#FFD147`), `JARUM LOGAM` (`#FF4B4B`), `12 MIKRON!` (`#38E8FF`), `CABUT 80%` (`#38E8FF`), `100 PERSEN?` (`#FFD147`).
- **Kata Kunci Wajib Lolos Audit Whisper:** `delapan puluh`, `dua puluh`, `baterai`, `arus`, `grafit`, `jarum`, `logam`, `membran`, `dua belas`, `mikron`, `seratus`.

---

## SCRIPT #05 — PERINGKAT VIRAL #5 (Jadwal Tayang: HARI 1 — *Sinkron Episode `hari-01-layar-hp`*)
### Judul: Kenapa Layar HP Tahan Palu di Tengah, tapi Pecah Jatuh Setinggi Lutut?
- **Pilar:** Sains Material & Teknologi Harian · **Jumlah Kata Lisan:** `77 kata` · **Estimasi Durasi Final:** `~26,5 detik`
- **Ending:** Debate CTA

#### Naskah Siap Salin-Tempel ke Gemini TTS:
```text
[BEAT 1 — Hook]
STYLE: Curious, slightly incredulous, brisk pace, close-mic conversational energy, upward inflection on the final question.
TRANSCRIPT: Layar ha-pe kamu tahan palu di tengah, tapi pecah jatuh setinggi lutut?

[BEAT 2 — Setup]
STYLE: Confident, smart-friend explanatory tone, fast and crisp articulation, steady mid-range pitch.
TRANSCRIPT: Ini bukan karena kacanya murahan. Kaca ha-pe modern justru dikeraskan dengan tekanan luar super padat, biar tahan gores dan benturan rata.

[BEAT 3 — Pre-Impact]
STYLE: Leaning in closer, slight tension building, subtle slowdown on the last three words before the cut.
TRANSCRIPT: <breath> Masalahnya, kalau yang kena duluan itu sudut tipisnya, atau satu butir pasir tajam,

SFX_POCKET: 0.45 detik

[BEAT 4 — Post-Impact / Twist]
STYLE: Punchy, sudden burst of energy, amazed and intense, rapid delivery with sharp final consonants.
TRANSCRIPT: pelindung tekannya jebol. Tegangan yang tadinya mengunci kaca malah meledak keluar, dan retaknya menjalar hampir seribu lima ratus meter per detik!

[BEAT 5 — CTA]
STYLE: Playful, casual, friendly challenge, brisk tempo, inviting upward pitch at the end.
TRANSCRIPT: <short pause> Kalau ha-pe jatuh, kamu tim ke-sing tebal atau nekat polosan?
```

#### Pemetaan Pocket SFX & Highlight Caption (`words_ref.json`):
- **Pocket Vacuum + SFX Utama (`SFX_POCKET: 0.45 detik`):** Sinkron dengan Vacuum Beat ke-2 Hari 1 (`15,61–15,70 dtk` di `config.json`) sesudah *"pasir tajam"* → *ceramic micro-snap + high-velocity glass shatter sweep + sub-bass boom* sebelum Beat 4 *"pelindung tekannya jebol."*.
- **Token Highlight Warna Wajib:** `TAHAN PALU` (`#FFD147`), `SETINGGI LUTUT?` (`#FF4B4B`), `TEKANAN LUAR` (`#38E8FF`), `SUDUT TIPISNYA` (`#FF4B4B`), `PASIR TAJAM` (`#FFD147`), `JEBOL!` (`#FF4B4B`), `1.500 M/DTK!` (`#38E8FF`), `CASING TEBAL` (`#FFD147`), `POLOSAN?` (`#38E8FF`).
- **Kata Kunci Wajib Lolos Audit Whisper:** `layar`, `palu`, `lutut`, `kaca`, `tekanan`, `sudut`, `pasir`, `jebol`, `retak`, `seribu lima ratus`, `tebal`, `polosan`.

---

## SCRIPT #06 — PERINGKAT VIRAL #6 (Jadwal Tayang: HARI 9)
### Judul: Dikepung Cincin Api Paling Aktif di Dunia, Kenapa Pulau Kalimantan Nol Gunung Berapi?
- **Pilar:** Geografi & Geofisika Nusantara · **Jumlah Kata Lisan:** `80 kata` · **Estimasi Durasi Final:** `~27,5 detik`
- **Ending:** Debate CTA

#### Naskah Siap Salin-Tempel ke Gemini TTS:
```text
[BEAT 1 — Hook]
STYLE: Awestruck, bold opener with crisp punch on the contrast between 127 and zero, upward pitch at the end.
TRANSCRIPT: Indonesia dikepung seratus dua puluh tujuh gunung api aktif, tapi kok Pulau Kalimantan punya nol?

[BEAT 2 — Setup]
STYLE: Focused, brisk documentary energy, smart-friend pace, crisp geography nouns, curious pivot on the question.
TRANSCRIPT: Di selatan Jawa dan Sumatera, lempeng samudra menunjam seratus dua puluh kilometer lalu meleleh jadi dapur magma. Kenapa pulau raksasa ini lolos?

[BEAT 3 — Pre-Impact]
STYLE: Deepening wonder, slightly lower resonant pitch, subtle slowdown on the last three words before the reveal.
TRANSCRIPT: <breath> Ternyata Kalimantan berdiri jauh lima ratus kilometer di atas inti benua purba,

SFX_POCKET: 0.45 detik

[BEAT 4 — Post-Impact / Twist]
STYLE: Energetic, grand reveal with a grounded cautionary flick on the final fault-line caveat, crisp articulation.
TRANSCRIPT: perisai batu tebal Kraton Sunda-land yang membeku stabil jutaan tahun! Meski aman dari erupsi, tanahnya tetap punya sesar lokal!

[BEAT 5 — CTA]
STYLE: Warm, engaging geographic debate tone, relaxed brisk pace, inviting upward ending.
TRANSCRIPT: <short pause> Kamu lebih pilih tinggal di tanah vulkanik subur atau Kalimantan yang tenang?
```

#### Pemetaan Pocket SFX & Highlight Caption (`words_ref.json`):
- **Pocket Vacuum + SFX Utama (`SFX_POCKET: 0.45 detik`):** Vacuum drop `90 ms` sesudah *"inti benua purba"* → SFX 3 lapis *tectonic granite lock + deep stone resonance + 50 Hz continental boom* tepat saat blok Kraton Sundaland mengunci stabil.
- **Token Highlight Warna Wajib:** `127 GUNUNG API` (`#FF4B4B`), `PUNYA NOL?` (`#38E8FF`), `MENUNJAM 120 KM` (`#FF4B4B`), `DAPUR MAGMA` (`#FFD147`), `500 KILOMETER` (`#38E8FF`), `KRATON SUNDALAND` (`#FFD147`), `SESAR LOKAL!` (`#FF4B4B`), `TANAH SUBUR` (`#FFD147`), `KALIMANTAN?` (`#38E8FF`).
- **Kata Kunci Wajib Lolos Audit Whisper:** `seratus dua puluh tujuh`, `gunung api`, `Kalimantan`, `nol`, `lempeng`, `magma`, `lima ratus`, `benua`, `kraton`, `stabil`, `sesar`, `vulkanik`.

---

## SCRIPT #07 — PERINGKAT VIRAL #7 (Jadwal Tayang: HARI 10)
### Judul: Kenapa Mobil Modern Tabrakan Ringan Langsung Ringsek, sedangkan Mobil Tua Besinya Utuh?
- **Pilar:** Teknologi & Fisika Keselamatan Otomotif · **Jumlah Kata Lisan:** `78 kata` · **Estimasi Durasi Final:** `~27,5 detik`
- **Ending:** Debate CTA

#### Naskah Siap Salin-Tempel ke Gemini TTS:
```text
[BEAT 1 — Hook]
STYLE: Skeptical, provocative street-smart hook, brisk conversational cadence, slight smirk on the final question.
TRANSCRIPT: Mobil zaman sekarang tabrakan dikit langsung ringsek, apa benar cuma kaleng kerupuk dibanding mobil tua?

[BEAT 2 — Setup]
STYLE: Firm, myth-busting authority, fast tight delivery, sharp punch on the millisecond risk.
TRANSCRIPT: Justru bodi kaku mobil tua yang paling bahaya buat nyawa kamu! Kalau besi menolak penyok, mobil berhenti dalam dua puluh lima milidetik dan guncangannya menghantam dada.

[BEAT 3 — Pre-Impact]
STYLE: Focused engineering tone, building kinetic anticipation, slight slowdown on the last two words before impact.
TRANSCRIPT: <breath> Makanya moncong mobil modern sengaja dirancang melipat terukur,

SFX_POCKET: 0.50 detik

[BEAT 4 — Post-Impact / Twist]
STYLE: Empowering, punchy burst of engineering awe, brisk energetic flow, solid landing on boron steel.
TRANSCRIPT: mengulur waktu benturan lima kali lebih lama, sementara kabin kamu dilindungi sangkar baja boron super keras!

[BEAT 5 — CTA]
STYLE: Friendly, sharp challenge, quick conversational rhythm, inviting upward inflection at the end.
TRANSCRIPT: <short pause> Jadi kamu pilih bodi luar tetap mulus atau bamper ringsek asal kabin selamat?
```

#### Pemetaan Pocket SFX & Highlight Caption (`words_ref.json`):
- **Pocket Vacuum + SFX Utama (`SFX_POCKET: 0.50 detik`):** Vacuum drop `95 ms` sesudah *"melipat terukur"* → SFX 3 lapis *metal crunch transient + progressive steel accordion fold + deep impact sub-drop* tepat saat *crash box* melipat di depan sangkar baja boron. *(Catatan fonetik: `bumper` ditulis `bamper` di `TRANSCRIPT:`, tulis `BUMPER` di caption layar).*
- **Token Highlight Warna Wajib:** `KALENG KERUPUK?` (`#FF4B4B`), `PALING BAHAYA!` (`#FF4B4B`), `25 MILIDETIK` (`#FFD147`), `MELIPAT TERUKUR` (`#38E8FF`), `5× LEBIH LAMA` (`#38E8FF`), `BAJA BORON` (`#FFD147`), `BODI MULUS` (`#FF4B4B`), `KABIN SELAMAT?` (`#38E8FF`).
- **Kata Kunci Wajib Lolos Audit Whisper:** `mobil`, `ringsek`, `kaku`, `penyok`, `dua puluh lima`, `milidetik`, `melipat`, `benturan`, `lima kali`, `kabin`, `baja`, `boron`, `selamat`.

---

## SCRIPT #08 — PERINGKAT VIRAL #8 (Jadwal Tayang: HARI 6)
### Judul: Cuma Dipisah Selat 35 Kilometer, Kenapa Hewan Bali dan Lombok Seperti dari Dua Planet Berbeda?
- **Pilar:** Geografi & Biogeografi Nusantara · **Jumlah Kata Lisan:** `78 kata` · **Estimasi Durasi Final:** `~26,5 detik`
- **Ending:** Seamless Audio-Visual Loop *(Beat 5 menyambung langsung ke Frame 0 Beat 1)*

#### Naskah Siap Salin-Tempel ke Gemini TTS:
```text
[BEAT 1 — Hook]
STYLE: Wonder-struck, crisp geographic hook, lively pace, curious upward lift on the ending.
TRANSCRIPT: Bali ke Lombok cuma tiga puluh lima kilometer, tapi kenapa hewan yang kamu lihat kayak beda planet?

[BEAT 2 — Setup]
STYLE: Brisk storyteller tone, smart-friend momentum, vivid clear pronunciation of every number.
TRANSCRIPT: Burung pun sanggup terbang lewat, tapi tetap enggan nyebrang! Rahasianya ada di Zaman Es dua puluh ribu tahun lalu, saat laut dunia turun seratus dua puluh meter.

[BEAT 3 — Pre-Impact]
STYLE: Building suspense, leaning in with rising urgency, slight slowdown right before the trench opens.
TRANSCRIPT: <breath> Sumatera, Jawa, Kalimantan, sampai Bali kering menyatu sama benua Asia,

SFX_POCKET: 0.45 detik

[BEAT 4 — Post-Impact / Twist]
STYLE: Dramatic, stunned reveal, deep chesty resonance on the abyss depth, crisp rapid phrasing.
TRANSCRIPT: tapi Selat Lombok adalah jurang laut sedalam tiga ratus meter berarus ganas yang tak pernah kering!

[BEAT 5 — Loop]
STYLE: Smooth, breathless cliffhanger bridge, slightly faster upbeat lift with suspended pitch so it loops straight into Beat 1.
TRANSCRIPT: Tembok gaib ini membelah Nusantara sampai sekarang, makanya...
```

#### Pemetaan Pocket SFX & Highlight Caption (`words_ref.json`):
- **Pocket Vacuum + SFX Utama (`SFX_POCKET: 0.45 detik`):** Vacuum drop `90 ms` sesudah *"benua Asia"* → SFX 3 lapis *abyssal water rush + paper trench tear + deep oceanic sub-drop* tepat saat irisan parit `300 meter` Selat Lombok terbuka.
- **Token Highlight Warna Wajib:** `35 KILOMETER` (`#FFD147`), `BEDA PLANET?` (`#38E8FF`), `ZAMAN ES` (`#38E8FF`), `TURUN 120 METER` (`#FFD147`), `MENYATU ASIA` (`#FFD147`), `JURANG 300 METER!` (`#FF4B4B`), `TAK PERNAH KERING!` (`#38E8FF`), `SAMPAI SEKARANG...` (`#FFD147`).
- **Kata Kunci Wajib Lolos Audit Whisper:** `Bali`, `Lombok`, `tiga puluh lima`, `kilometer`, `burung`, `Zaman Es`, `seratus dua puluh`, `meter`, `Asia`, `jurang`, `tiga ratus`, `kering`, `Nusantara`.

---

## SCRIPT #09 — PERINGKAT VIRAL #9 (Jadwal Tayang: HARI 14 — *Finale Batch 2 Minggu*)
### Judul: Bagaimana Letusan Satu Gunung di NTB Menghapus Musim Panas Eropa dan Melahirkan Sepeda Pertama?
- **Pilar:** Sejarah Sains, Geoklimatologi & Inovasi · **Jumlah Kata Lisan:** `79 kata` · **Estimasi Durasi Final:** `~27,5 detik`
- **Ending:** Seamless Audio-Visual Loop *(Beat 5 menyambung langsung ke Frame 0 Beat 1)*

#### Naskah Siap Salin-Tempel ke Gemini TTS:
```text
[BEAT 1 — Hook]
STYLE: Playful disbelief, bright cinematic hook, brisk conversational punch on the twist.
TRANSCRIPT: Sepeda yang kamu kenal hari ini ternyata lahir gara-gara letusan satu gunung di Indonesia!

[BEAT 2 — Setup]
STYLE: Sweeping historical storyteller tone, urgent crisp pace, vivid emphasis on the volcanic scale.
TRANSCRIPT: Tahun seribu delapan ratus lima belas, Gunung Tambora di Sumbawa menyemburkan enam puluh juta ton gas sulfur ke stratosfer, memantulkan cahaya matahari dan menghapus musim panas Eropa.

[BEAT 3 — Pre-Impact]
STYLE: Darkening suspense, tighter close-mic voice, slight slowdown on the last three words before the mechanical reveal.
TRANSCRIPT: <breath> Salju turun di bulan Juni, panen gagal total, dan ribuan kuda mati kelaparan,

SFX_POCKET: 0.50 detik

[BEAT 4 — Post-Impact / Twist]
STYLE: Triumphant, spark-of-invention energy, crisp joyful articulation on the inventor and machine name.
TRANSCRIPT: krisis tanpa kuda itulah yang memaksa Karl fon Drais menciptakan mesin lari Drai-zin beroda dua!

[BEAT 5 — Loop]
STYLE: Awed, forward-leaning narrative bridge, suspended upward momentum with zero trailing drop so it loops cleanly back to Beat 1.
TRANSCRIPT: Gila kan, satu letusan Nusantara memicu efek domino yang melahirkan...
```

#### Pemetaan Pocket SFX & Highlight Caption (`words_ref.json`):
- **Pocket Vacuum + SFX Utama (`SFX_POCKET: 0.50 detik`):** Vacuum drop `95 ms` sesudah *"mati kelaparan"* → SFX 3 lapis *hardwood axle lock + spoke click + warm low bass thump* tepat saat cetak biru rangka *Draisine 1817* mengunci utuh. *(Catatan fonetik: `Karl von Drais` → `Karl fon Drais`, `Draisine` → `Drai-zin`; tulis baku di caption layar).*
- **Token Highlight Warna Wajib:** `SEPEDA PERTAMA` (`#FFD147`), `GUNUNG INDONESIA!` (`#FF4B4B`), `TAMBORA 1815` (`#FF4B4B`), `60 JUTA TON` (`#FFD147`), `STRATOSFER` (`#38E8FF`), `TANPA MUSIM PANAS!` (`#38E8FF`), `KUDA KELAPARAN` (`#FF4B4B`), `DRAISINE 1817!` (`#FFD147`).
- **Kata Kunci Wajib Lolos Audit Whisper:** `sepeda`, `gunung`, `Indonesia`, `Tambora`, `Sumbawa`, `enam puluh juta`, `sulfur`, `matahari`, `Eropa`, `salju`, `kuda`, `beroda dua`, `Nusantara`.

---

## SCRIPT #10 — PERINGKAT VIRAL #10 (Jadwal Tayang: HARI 2 — *Sinkron Episode `hari-02-planet-bumi-bulan` Terkoreksi NASA*)
### Judul: Semua Planet Tata Surya Ternyata Muat Dijajarkan di Antara Bumi dan Bulan?
- **Pilar:** Sains Astronomi & Skala Kosmik · **Jumlah Kata Lisan:** `78 kata` · **Estimasi Durasi Final:** `~26,8 detik`
- **Ending:** Seamless Audio-Visual Loop *(Beat 5 menyambung ke Frame 0 + sudah memakai angka NASA `380.000 km` & `11×` lebar Bumi yang selaras 100% dengan visual MP4 Hari 2!)*

#### Naskah Siap Salin-Tempel ke Gemini TTS:
```text
[BEAT 1 — Hook]
STYLE: Bright, wide-eyed cosmic hook, energetic upbeat tempo, punchy confidence on the impossible claim.
TRANSCRIPT: Semua planet di tata surya ternyata muat kalau dijajarkan di antara Bumi dan Bulan!

[BEAT 2 — Setup]
STYLE: Smart-friend playful skepticism pivoting to crisp clarity, steady energetic pace, clean rhythmic numbers.
TRANSCRIPT: Terdengar mustahil buat kamu, kan? Apalagi lebar Jupiter saja sebelas kali Bumi. Tapi saat Bulan di titik terjauhnya, jaraknya tembus empat ratus lima ribu lima ratus kilometer.

[BEAT 3 — Pre-Impact]
STYLE: Focused suspense building to the payoff, leaning closer, subtle slowdown on the last three words.
TRANSCRIPT: <breath> Kalau diameter tujuh planet lain dijumlahkan, totalnya cuma tiga ratus delapan puluh ribu kilometer,

SFX_POCKET: 0.40 detik

[BEAT 4 — Post-Impact / Twist]
STYLE: Explosive delighted surprise, beaming energy, crisp rapid articulation on the bonus Earth twist.
TRANSCRIPT: bahkan kembaran Bumi kamu pun masih muat ikut menyelip dengan sisa empat ribu kilometer lebih!

[BEAT 5 — Loop]
STYLE: Hushed amazement surging upward, breezy brisk bridge with suspended pitch leading seamlessly back into Beat 1.
TRANSCRIPT: Jadi ruang kosong langit malam segila itu, sampai-sampai...
```

#### Pemetaan Pocket SFX & Highlight Caption (`words_ref.json`):
- **Pocket Vacuum + SFX Utama (`SFX_POCKET: 0.40 detik`):** Sinkron dengan `hari-02-planet-bumi-bulan` (`Vacuum Beat 80 ms` + `Jupiter/Neptune lock chime + sisa ruang`) sebelum masuknya kejutan Bumi kedua ikut menyelip (*"bahkan kembaran Bumi kamu pun..."*).
- **Token Highlight Warna Wajib:** `SEMUA PLANET` (`#38E8FF`), `11× LEBAR BUMI` (`#FFD147`), `405.500 KM` (`#FFD147`), `380.000 KM` (`#FFD147`), `MASIH MUAT!` (`#38E8FF`), `SISA 4.640 KM` (`#38E8FF`).
- **Kata Kunci Wajib Lolos Audit Whisper:** `planet`, `tata surya`, `Bumi`, `Bulan`, `Jupiter`, `sebelas kali`, `empat ratus lima ribu`, `tiga ratus delapan puluh ribu`, `kilometer`, `menyelip`.

---

## SCRIPT #11 — PERINGKAT VIRAL #11 (Jadwal Tayang: HARI 8)
### Judul: Kenapa Microwave Bisa Mendidihkan Ayam, tapi Semut yang Jalan di Dalamnya Bisa Selamat?
- **Pilar:** Sains Fisika Gelombang Elektromagnetik · **Jumlah Kata Lisan:** `78 kata` · **Estimasi Durasi Final:** `~27,0 detik`
- **Ending:** Debate / Confession CTA

#### Naskah Siap Salin-Tempel ke Gemini TTS:
```text
[BEAT 1 — Hook]
STYLE: Curious, slightly amused disbelief, crisp fast pace, upward inflection on the survival mystery.
TRANSCRIPT: Maikrowef sanggup mendidihkan ayam dalam semenit, tapi kenapa semut di dalamnya bisa jalan santai tetap hidup?

[BEAT 2 — Setup]
STYLE: Confident, energetic myth-busting tone, steady mid-range pitch, crystal-clear delivery of the frequency.
TRANSCRIPT: Bukan karena semut kebal radiasi! Gelombang dua koma empat lima gigaherts memantul di dinding besi dan membentuk pola gelombang berdiri.

[BEAT 3 — Pre-Impact]
STYLE: Closer, intriguing explanation with rising tension, subtle slowdown on the final three words before the cut.
TRANSCRIPT: <breath> Artinya, setiap jarak enam senti ada titik panas membara, sekaligus titik mati yang dingin total,

SFX_POCKET: 0.45 detik

[BEAT 4 — Post-Impact / Twist]
STYLE: Delighted, clever reveal, brisk playful energy, snappy consonants on the escape twist.
TRANSCRIPT: dan semut tiga milimeter gampang banget merasakan hangat lalu ngumpet di zona dingin itu!

[BEAT 5 — CTA]
STYLE: Cheeky, smiling confession prompt, warm conversational tempo, inviting upward pitch at the end.
TRANSCRIPT: <short pause> Ngaku, kamu dulu kira piring maikrowef berputar cuma pajangan atau biar matang rata?
```

#### Pemetaan Pocket SFX & Highlight Caption (`words_ref.json`):
- **Pocket Vacuum + SFX Utama (`SFX_POCKET: 0.45 detik`):** Vacuum drop `85 ms` sesudah *"dingin total"* → SFX 3 lapis *resonant microwave hum cut + crisp thermal ping + low sub-lock* tepat saat semut `3 mm` berbelok masuk ke koridor biru *node* dingin. *(Catatan fonetik: `microwave` → `maikrowef`, `GHz` → `gigaherts`; tulis `MICROWAVE` dan `2,45 GHZ` di caption layar).*
- **Token Highlight Warna Wajib:** `AYAM MENDIDIH` (`#FF4B4B`), `SEMUT SELAMAT?!` (`#FFD147`), `2,45 GHZ` (`#38E8FF`), `GELOMBANG BERDIRI` (`#FFD147`), `TIAP 6 SENTI` (`#FFD147`), `TITIK DINGIN!` (`#38E8FF`), `SEMUT 3 MILI` (`#FFD147`), `CUMA PAJANGAN` (`#FF4B4B`), `MATANG RATA?` (`#38E8FF`).
- **Kata Kunci Wajib Lolos Audit Whisper:** `ayam`, `semut`, `radiasi`, `gelombang`, `dinding`, `enam senti`, `panas`, `dingin`, `tiga milimeter`, `piring`, `berputar`, `matang`.

---

## SCRIPT #12 — PERINGKAT VIRAL #12 (Jadwal Tayang: HARI 11)
### Judul: 99% Internet Dunia Ternyata Nggak Lewat Satelit di Langit, tapi Kabel Setipis Selang Air di Dasar Samudra!
- **Pilar:** Teknologi Infrastruktur Global · **Jumlah Kata Lisan:** `77 kata` · **Estimasi Durasi Final:** `~26,5 detik`
- **Ending:** Seamless Audio-Visual Loop *(Beat 5 menyambung langsung ke Frame 0 Beat 1)*

#### Naskah Siap Salin-Tempel ke Gemini TTS:
```text
[BEAT 1 — Hook]
STYLE: Bold, punchy myth-buster hook, rapid crisp delivery, authoritative emphasis on ninety-nine percent.
TRANSCRIPT: Sembilan puluh sembilan persen internet dunia nggak lewat satelit, tapi kabel di dasar samudra!

[BEAT 2 — Setup]
STYLE: Sharp, confident tech-friend tone, energetic forward momentum, crisp contrasting pacing between the two distances.
TRANSCRIPT: Kenapa bukan satelit? Karena satelit terlalu jauh di tiga puluh enam ribu kilometer, sedangkan laser di serat kaca melesat dua ratus ribu kilometer per detik!

[BEAT 3 — Pre-Impact]
STYLE: Leaning in with hushed awe, steady tension tightening, subtle slowdown on the final three words.
TRANSCRIPT: <breath> Di dasar laut sedalam empat kilometer, kabelnya cuma setipis selang air tujuh belas milimeter,

SFX_POCKET: 0.45 detik

[BEAT 4 — Post-Impact / Twist]
STYLE: Electric, stunned intensity, crisp fast punch on ten thousand volts and hair-thin glass.
TRANSCRIPT: membungkus listrik sepuluh ribu volt dan inti kaca setipis sehelai rambut manusia!

[BEAT 5 — Loop]
STYLE: Conspiratorial, energetic wrap-back bridge, suspended upward pitch flowing directly into Beat 1.
TRANSCRIPT: Bahkan video di layar kamu ini barusan meluncur dari dasar laut, karena...
```

#### Pemetaan Pocket SFX & Highlight Caption (`words_ref.json`):
- **Pocket Vacuum + SFX Utama (`SFX_POCKET: 0.45 detik`):** Vacuum drop `85 ms` sesudah *"tujuh belas milimeter"* → SFX 3 lapis *hydraulic sheath snap + optical laser chime + deep abyssal sub-boom* tepat saat 6 lapisan kabel `/breakdown` mekar terbuka.
- **Token Highlight Warna Wajib:** `99% INTERNET` (`#38E8FF`), `BUKAN SATELIT!` (`#FF4B4B`), `36.000 KM` (`#FF4B4B`), `200.000 KM/DTK!` (`#38E8FF`), `CUMA 17 MM!` (`#FFD147`), `10.000 VOLT` (`#FF4B4B`), `KACA RAMBUT!` (`#38E8FF`), `LEWAT DASAR LAUT...` (`#FFD147`).
- **Kata Kunci Wajib Lolos Audit Whisper:** `sembilan puluh sembilan`, `internet`, `satelit`, `kabel`, `samudra`, `serat kaca`, `dua ratus ribu`, `selang`, `tujuh belas`, `milimeter`, `sepuluh ribu`, `volt`, `rambut`.

---

## SCRIPT #13 — PERINGKAT VIRAL #13 (Jadwal Tayang: HARI 12)
### Judul: Rahasia Beton Romawi 2.000 Tahun yang Bisa Menambal Retaknya Sendiri di Air Laut!
- **Pilar:** Sejarah Rekayasa Material Kuno vs Modern · **Jumlah Kata Lisan:** `81 kata` · **Estimasi Durasi Final:** `~27,5 detik`
- **Ending:** Debate CTA

#### Naskah Siap Salin-Tempel ke Gemini TTS:
```text
[BEAT 1 — Hook]
STYLE: Intrigued, incredulous comparison hook, crisp energetic pace, upward inflection on the final question.
TRANSCRIPT: Beton modern bisa hancur puluhan tahun, kok dermaga Romawi dua ribu tahun malah makin kuat dihantam laut?

[BEAT 2 — Setup]
STYLE: Smart, vivid engineering storyteller tone, rapid articulate phrasing, excited rise on the hot-mixing discovery.
TRANSCRIPT: Beton modern pakai rangka besi yang kalau kena air garam bakal berkarat, mekar, lalu memecah beton dari dalam. Sedangkan tim em-ai-ti membongkar rahasia kapur tohor panas dua ratus derajat!

[BEAT 3 — Pre-Impact]
STYLE: Hushed close-mic anticipation, subtle tension build, gentle slowdown on the last three words before the seal.
TRANSCRIPT: <breath> Begitu beton Romawi itu retak dan air laut merembes masuk,

SFX_POCKET: 0.45 detik

[BEAT 4 — Post-Impact / Twist]
STYLE: Amazed, punchy breakthrough energy, rapid bright delivery with crisp final consonants.
TRANSCRIPT: butiran kapur putihnya langsung larut lalu mengkristal menambal retak itu sendiri dalam dua minggu!

[BEAT 5 — CTA]
STYLE: Thoughtful, friendly debate invitation, brisk casual cadence, light upward tilt on the ending.
TRANSCRIPT: <short pause> Menurut kamu, beton Romawi lebih jenius atau memang beda fungsi saja?
```

#### Pemetaan Pocket SFX & Highlight Caption (`words_ref.json`):
- **Pocket Vacuum + SFX Utama (`SFX_POCKET: 0.45 detik`):** Vacuum drop `90 ms` sesudah *"merembes masuk"* → SFX 3 lapis *mineral crystal crackle + stone lock seal + warm low thump* tepat saat jembatan kristal putih `CaCO₃` merajut dan menutup retakan. *(Catatan fonetik: `MIT` ditulis `em-ai-ti` agar pelafalannya bersih, tulis `MIT 2023` di caption layar).*
- **Token Highlight Warna Wajib:** `PULUHAN TAHUN` (`#FF4B4B`), `ROMAWI 2.000 THN` (`#FFD147`), `BESI BERKARAT` (`#FF4B4B`), `RISET MIT` (`#38E8FF`), `PANAS 200°C!` (`#FFD147`), `TAMBAL SENDIRI` (`#38E8FF`), `DALAM 2 MINGGU!` (`#FFD147`), `LEBIH JENIUS` (`#38E8FF`), `BEDA FUNGSI?` (`#FFD147`).
- **Kata Kunci Wajib Lolos Audit Whisper:** `beton`, `dermaga`, `Romawi`, `dua ribu`, `besi`, `berkarat`, `kapur`, `dua ratus`, `derajat`, `retak`, `mengkristal`, `menambal`, `dua minggu`.

---

## SCRIPT #14 — PERINGKAT VIRAL #14 (Jadwal Tayang: HARI 13)
### Judul: Kenapa Hampir Semua Pesawat Komersial Menghindari Terbang Lurus di Atas Tibet?
- **Pilar:** Geografi Ekstrem & Keselamatan Penerbangan · **Jumlah Kata Lisan:** `77 kata` · **Estimasi Durasi Final:** `~27,0 detik`
- **Ending:** Seamless Audio-Visual Loop *(Beat 5 menyambung langsung ke Frame 0 Beat 1)*

#### Naskah Siap Salin-Tempel ke Gemini TTS:
```text
[BEAT 1 — Hook]
STYLE: Urgent, mystery-box aviation hook, brisk close-mic pace, intriguing upward lift at the end.
TRANSCRIPT: Buka radar pesawat sekarang, kenapa hampir semua pesawat komersial menghindari terbang lurus di atas Tibet?

[BEAT 2 — Setup]
STYLE: Calm-yet-tense cockpit explainer energy, crisp fast articulation, firm stress on fifteen minutes and three thousand meters.
TRANSCRIPT: Bukan zona mistis, tapi jebakan oksigen lima belas menit! Kalau tekanan kabin bocor, masker penumpang cuma tahan lima belas menit, jadi pilot wajib menukik ke batas aman tiga ribu meter.

[BEAT 3 — Pre-Impact]
STYLE: Lean-in warning tone, taut silence gathering, deliberate slowdown on the final two words before the terrain reveal.
TRANSCRIPT: <breath> Masalahnya, tepat di bawah jalur udara Tibet,

SFX_POCKET: 0.45 detik

[BEAT 4 — Post-Impact / Twist]
STYLE: Sudden jolting realization, punchy high-contrast energy, crisp sharp stop on the collision warning.
TRANSCRIPT: rata-rata tanahnya saja sudah empat ribu lima ratus meter! Nekat turun justru nabrak gunung!

[BEAT 5 — Loop]
STYLE: Smooth, brisk narrative wrap-back, slightly lifted forward pitch with zero trailing drop so it loops straight into Beat 1.
TRANSCRIPT: Makanya pesawat rela memutar jauh demi nyawa kamu; kalau masih penasaran...
```

#### Pemetaan Pocket SFX & Highlight Caption (`words_ref.json`):
- **Pocket Vacuum + SFX Utama (`SFX_POCKET: 0.45 detik`):** Vacuum drop `90 ms` sesudah *"jalur udara Tibet"* → SFX 3 lapis *cockpit terrain chime + heavy paper-rock plateau slam + deep tectonic sub-drop* tepat saat tembok `4.500 METER` mengubur garis hijau `3.000 METER`.
- **Token Highlight Warna Wajib:** `HINDARI TIBET?` (`#FFD147`), `JEBAKAN OKSIGEN` (`#FF4B4B`), `CUMA 15 MENIT!` (`#FF4B4B`), `TURUN 3.000 M` (`#38E8FF`), `TANAH 4.500 M!` (`#FFD147`), `NABRAK GUNUNG!` (`#FF4B4B`), `RELA MEMUTAR` (`#38E8FF`).
- **Kata Kunci Wajib Lolos Audit Whisper:** `radar`, `pesawat`, `Tibet`, `oksigen`, `lima belas`, `menit`, `kabin`, `masker`, `tiga ribu`, `empat ribu lima ratus`, `meter`, `gunung`, `memutar`.

---

## LAMPIRAN TEKNIS — SKEMA TUNGGAL `config/words_ref.json` (STANDAR STUDIO MULAI HARI 4–14)

Untuk mengakhiri masalah *drift* skema JSON antara Hari 1 (`captions`+`words`), Hari 2 (`beats`), dan Hari 3 (`words`+`captions`), seluruh episode baru wajib memakai **satu skema kanonik `short-studio.words_ref.v2`** berikut agar satu skrip `sync-vo.py` dapat memproses ke-14 episode secara otomatis:

```json
{
  "schema": "short-studio.words_ref.v2",
  "episodeId": "hari-04-aspal-gerimis",
  "sourceAudio": "audio/vo_timed.wav",
  "stretchFactor": 1.0,
  "sfxPocket": {
    "start": 14.80,
    "vacuumEnd": 14.895,
    "end": 15.30,
    "label": "tire_hydro_oil_slip"
  },
  "beats": [
    {
      "id": 1,
      "start": 0.05,
      "end": 0.92,
      "tokens": [
        { "text": "JALAN", "color": "white" },
        { "text": "ASPAL", "color": "gold" }
      ]
    },
    {
      "id": 2,
      "start": 0.92,
      "end": 1.84,
      "tokens": [
        { "text": "10 MENIT", "color": "red" },
        { "text": "GERIMIS!", "color": "gold" }
      ]
    }
  ],
  "words": [
    { "word": "Jalan", "start": 0.05, "end": 0.34, "rmsOnsetVerified": true },
    { "word": "aspal", "start": 0.34, "end": 0.72, "rmsOnsetVerified": true }
  ]
}
```
