# BUKU NASKAH VOICEOVER 14 EPISODE (v3.0 — 100% INFINITE LOOP) — SINGLE SOURCE OF TRUTH (GEMINI TTS & `short-studio`)

- **Versi Dokumen:** `v3.0` (peningkatan penuh *True Infinite Loop* atas v2, tercatat di `docs/AUDIT-SUTRADARA.md`)
- **Pasangan Dokumen:** `docs/RENCANA-14-HARI.md` (seluruh teks ucapan lisan hidup **hanya** di dokumen ini; `RENCANA` hanya merujuk nomor `#Script`).
- **Kalibrasi Laju Nyata Gemini TTS (`Puck`):** **`2,35 kata/detik`** (diukur langsung dari 7 berkas WAV Hari 1–7, bukan asumsi `2,9`).
- **Target Naskah v3 (100% Infinite Loop):**
  - **Total kata lisan:** **`68 – 80 kata`** (`≈ 29 – 34 detik` + `SFX_POCKET` `≤ 0,45 dtk` + *seam silence* `≤ 0,06 dtk`, cocok untuk YouTube Shorts, TikTok & Instagram Reels).
  - **Split Hook (`[BEAT 1 — Hook]`):** **`3 – 5 kata`** (`≤ 2,0 detik`) — wajib tajam berdiri sendiri di putaran pertama **sekaligus** menyambung 100% gramatikal dari ujung Beat 5 di putaran ulang.
  - **Wajib `[BEAT 5 — Loop]` (14/14 Episode):** Seluruh episode berakhir dengan kalimat jembatan menggantung (berakhiran `...` atau `,`, dilarang `.`, `!`, `?` mati) + baris **`Uji Sambungan Loop Harfiah:`** + **`Visual CTA Card`** halus di 2–3 detik terakhir (*fade-out* `≥ 0,18 dtk` sebelum seam) agar *Comments/1k* tetap tinggi tanpa memutus suara loop.
  - **Angka lisan:** Maksimal **`2 frasa bilangan`** per episode (dibulatkan natural); angka presisi tampil di caption & `/graph`.
  - **Zero Tag `<...>`:** Nol tag `<breath>` / `<short pause>` agar tidak pernah dibacakan harfiah; gunakan tanda baca alami (`.`, `,`, `?`, `!`, `...`).
- **Suara Tunggal Channel (Terkunci):** **`Puck`** (Gemini 2.5 Flash/Pro Preview TTS) — laki-laki muda Indonesia (`22–28 tahun`), gaya *"teman pintar yang antusias membocorkan mekanisme tersembunyi"*. Dilarang mengganti suara antar-episode.
- **Validasi Otomatis Wajib:** Jalankan `node scripts/lint-vo.mjs docs/SCRIPT-VO-14-HARI.md` sebelum merekam WAV.

---

## 0. PANDUAN REKAM GEMINI TTS & PROTOKOL INFINITE LOOP (GHOST-HEAD PROSODY SPLICE)

### A. Mode 1 — Split-Pocket + Ghost-Head Prosody Splice (DEFAULT v3 & DIREKOMENDASIKAN)
Agar ujung `[BEAT 5 — Loop]` tidak mengalami *falling cadence* (nada turun seperti akhir kalimat mati saat TTS berhenti), pipeline `scripts/tts-vo-lib.mjs` menjalankan **Ghost-Head Prosody Splice** otomatis:
1. Tempelkan *Base Style Prompt* berikut ke kotak **Style Instructions**:

```text
Young Indonesian male speaker (mid-20s), smart-friend science storyteller energy, close-mic conversational warmth, natural crisp Indonesian pacing (~2.35 words/sec), sharp final consonants.
Dynamic arc across five beats: ultra-punchy 1.8s opener -> brisk confident setup -> leaning-in suspense pausing slightly at the comma before the drop -> bright amazed reveal -> seamless forward-leaning loop bridge that flows without dropping pitch straight back into the opening hook.
Read ONLY the transcript text naturally; never read labels or punctuation names aloud.
```

2. **Part A (`Beat 1–3`)** disintesis utuh, diikuti celah presisi `SFX_POCKET` (`0.40` atau `0.45 detik`).
3. **Part B (`Beat 4–5` + Ghost Head):** TTS membacakan `Beat 4 + Beat 5 + <teks Beat 1>` secara bersambung (mengganti `...` di ujung Beat 5 dengan koma halus) sehingga intonasi kata terakhir Beat 5 menggantung alami menuju kata pertama Beat 1. Pipeline kemudian memotong presisi tepat sebelum onset kata pertama Beat 1 (via `faster-whisper` + RMS onset `-42 dB`, atau fallback proporsional bila Whisper tak tersedia) dengan *micro-fade* `6–8 ms` di *zero-crossing*.
4. **Kunci Seam Silence `≤ 60 ms`:** `leadSilence = 0,02 dtk` + `tailLoop = 0,035 dtk` (total celah sambungan `0,055 dtk ≤ 0,060 dtk`).

### B. Mode 2 — Single-Take Manual / Per-Beat (CADANGAN RETAKE)
Jika merekam manual di Google AI Studio, tempelkan kalimat Beat 1 sekali lagi di akhir paragraf (sebagai *ghost head*), lalu pangkas audio di titik onset tepat sebelum pengulangan Beat 1 tersebut. Gunakan Mode Per-Beat hanya jika satu beat tertentu perlu *retake* intonasi.

> **ATURAN MUTLAK:** Label `[BEAT ...]`, `STYLE:`, `TRANSCRIPT:`, dan `SFX_POCKET:` adalah **arahan sutradara — JANGAN PERNAH ikut masuk kolom teks ucapan**.

### C. Kamus Ejaan Fonetik Bahasa Indonesia (TTS ↔ Caption Layar)

| Kata Asli / Teknis | Ditulis di `TRANSCRIPT:` TTS | Teks di Caption Layar (`words_ref.json`) | Alasan Fonetik |
|---|---|---|---|
| `HP` | `ha-pe` | `HP` | Mencegah TTS mengeja *"H-P"* bahasa Inggris atau menelan suku kata. |
| `casing` | `ke-sing` | `CASING` | Mencegah bacaan kaku *"ca-sing"*. |
| `charge` / `nge-charge` | `nge-cas` | `CHARGE` / `CAS` | Bahasa lisan alami Indonesia. |
| `lithium-ion` | `litium-ion` | `LITHIUM-ION` | Menghindari bunyi *"th"* belang. |
| `bumper` | `bamper` | `BUMPER` | Pelafalan lisan Indonesia natural. |
| `LPG` | `el-pi-ji` | `LPG 3 KG` | Menjamin ejaan akronim bersih di TTS Indonesia. |
| `KRL` | `ka-er-el` | `KRL` | Mencegah TTS membaca akronim secara terburu-buru. |
| `Sundaland` | `Sunda-land` | `SUNDALAND` | Pemenggalan suku kata jelas bagi TTS & Whisper. |
| `Karl von Drais` | `Karl fon Drais` | `KARL VON DRAIS` | Huruf `v` Jerman berbunyi `f`. |
| `wok hei` | `wok hei` | `WOK HEI` | Vokal tegas; Whisper boleh membaca `wok hey` / `wok hai`. |
| Angka lisan | Huruf penuh (`tiga ratus`, `seratus`, dst.) | Angka singkat (`>300°C`, `108 BAR`, `1.500 V`) | Menghindari salah baca titik ribuan/desimal. |

### D. Alur Wajib Pasca-WAV (*VO-First* + *Infinite Loop Verification*)
1. **Rakit `audio/vo_timed.wav` (`1,00×` Zero Time-Stretch):** Terapkan Ghost-Head Splice, kunci `leadSilence = 0,02 dtk`, `SFX_POCKET ≤ 0,45 dtk`, dan `tailLoop = 0,035 dtk` (total seam `≤ 0,06 dtk`).
2. **Ekstrak Timestamp Kata + Koreksi Onset RMS `-42 dB`:** Jalankan `faster-whisper` (`language="id"`, `word_timestamps=True`) + koreksi RMS → hasilkan `config/words_ref.json` (`short-studio.words_ref.v2`).
3. **Render + Circular Wrap-Around Audio:** Scene mengunci `Frame N-1 → Frame 0` (Kinetic Loop Matrix), caption & Visual CTA Card selesai *fade-out* `≥ 0,18 dtk` sebelum akhir; `generate-audio.mjs` memakai `scripts/loop-audio-utils.mjs` (*circular wrap-around* reverb/drone) dan durasi audio–video dikunci presisi ke `TOTAL_FRAMES / FPS`.
4. **Gerbang Akhir Whisper + Loop Seam QA:** Jalankan `faster-whisper` pada MP4 final + `node scripts/loop-seam-qa.mjs <video.mp4>` untuk menghasilkan & mengaudit `qa/loop_seam_test.mp4`.

---

## SCRIPT #01 — JADWAL TAYANG: HARI 4 *(Remaster v3 — Infinite Loop)*
### Topik: Kenapa Jalan Aspal Paling Licin di 10 Menit Pertama Gerimis?
- **Pilar:** Sains Fisika Keseharian · **Pola Ending:** Infinite Loop (`Motion Match-Cut`) · **Status:** Remaster VO + Render Ulang

```text
[BEAT 1 — Hook]
STYLE: Urgent, sharp, punchy 4-word opener, crisp close-mic hit.
TRANSCRIPT: Gerimis tipis lebih mematikan.

[BEAT 2 — Setup]
STYLE: Confident smart-friend explainer, steady energetic pace, crisp consonants.
TRANSCRIPT: Jalan aspal paling licin justru bukan saat hujan deras, tapi sepuluh menit pertama gerimis! Selama cuaca kering, pori aspal menimbun oli mesin dan debu karet ban.

[BEAT 3 — Pre-Impact]
STYLE: Leaning in closer, tension rising, slight hold on the final word before the drop.
TRANSCRIPT: Begitu rintik pertama turun, airnya belum cukup membilas. Karena lebih ringan, oli justru terangkat mengapung,

SFX_POCKET: 0.45 detik

[BEAT 4 — Post-Impact / Twist]
STYLE: Sudden burst of alarm and clarity, energetic delivery, crisp impact consonants.
TRANSCRIPT: membentuk lapisan licin seperti sabun yang bikin daya cengkeram ban anjlok drastis dalam sekejap!

[BEAT 5 — Loop]
STYLE: Smooth forward-leaning warning, suspended upward pitch flowing directly into Beat 1.
TRANSCRIPT: Makanya jangan pernah tertipu hujan kecil, karena bagi pemotor...
```

- **Uji Sambungan Loop Harfiah:** *"...Makanya jangan pernah tertipu hujan kecil, karena bagi pemotor → gerimis tipis lebih mematikan."* (**100% gramatikal**)
- **Visual CTA Card (2–3 dtk akhir, fade-out ≥ 0,18s sebelum seam):** `Pernah hampir kepleset gerimis? Tulis daerahnya di komentar ↓`
- **Jangkar Cue Visual (`@kata`):** Vacuum drop `95 ms` tepat sesudah `@mengapung` → Hitstop ban *hydro-oil slip* → `/graph` koefisien gesek `0,80 → 0,20 → 0,50` saat `@anjlok` → whip-pan lampu rem menuju ECU ban Frame 0 saat `@pemotor`.
- **Highlight Caption:** `GERIMIS TIPIS` (`#FFD147`), `MEMATIKAN` (`#FF4B4B`), `10 MENIT` (`#FF4B4B`), `OLI MESIN` (`#FFD147`), `TERANGKAT MENGAPUNG` (`#38E8FF`), `LAPISAN SABUN` (`#FF4B4B`), `ANJLOK DRASTIS!` (`#FF4B4B`), `BAGI PEMOTOR...` (`#38E8FF`).
- **Kata Kunci Wajib Lolos Whisper:** `gerimis`, `mematikan`, `aspal`, `licin`, `sepuluh`, `pori`, `oli`, `karet`, `mengapung`, `sabun`, `cengkeram`, `pemotor`.

---

## SCRIPT #02 — JADWAL TAYANG: HARI 3 *(Remaster v3 — Infinite Loop)*
### Topik: Kenapa Nasi Goreng Abang Tek-Tek Selalu Lebih Sedap?
- **Pilar:** Sains Kimia & Termodinamika Kuliner · **Pola Ending:** Infinite Loop (`Motion Match-Cut`) · **Status:** Remaster VO + Render Ulang

```text
[BEAT 1 — Hook]
STYLE: Punchy, curious contrast, lively close-mic opener.
TRANSCRIPT: Resep sama, rasa beda jauh.

[BEAT 2 — Setup]
STYLE: Confident, playful smart-friend tone, slight smirk on the home stove comparison.
TRANSCRIPT: Kenapa nasi goreng abang tek-tek selalu lebih sedap dari buatan di rumah? Bukan cuma gara-gara bumbu rahasia! Kompor rumah biasanya cuma bikin nasi lembek berair.

[BEAT 3 — Pre-Impact]
STYLE: Building culinary intensity, crisp number, slight pause right before flame ignition.
TRANSCRIPT: Di gerobak, kompor tekanan tinggi mendorong suhu wajan menembus tiga ratus derajat. Saat nasi dilempar cepat,

SFX_POCKET: 0.45 detik

[BEAT 4 — Post-Impact / Twist]
STYLE: Explosive culinary awe, bright punchy burst, sharp articulation.
TRANSCRIPT: kabut minyak halusnya langsung menyambar lidah api, melahirkan aroma asap khas wok hei dan karamelisasi!

[BEAT 5 — Loop]
STYLE: Confident forward-leaning bridge, suspended upward pitch flowing directly into Beat 1.
TRANSCRIPT: Bukan sulap bumbu semata, tapi kekuatan api bikin...
```

- **Uji Sambungan Loop Harfiah:** *"...Bukan sulap bumbu semata, tapi kekuatan api bikin → resep sama, rasa beda jauh."* (**100% gramatikal**)
- **Visual CTA Card (2–3 dtk akhir, fade-out ≥ 0,18s sebelum seam):** `Tim api besar atau tim racikan bumbu? Debat di komentar ↓`
- **Jangkar Cue Visual (`@kata`):** Vacuum drop `90 ms` sesudah `@cepat` → Hitstop jilatan api `wok hei` → `/breakdown` 5 lapisan reaksi panas saat `@karamelisasi` → lemparan wajan melontarkan nasi kembali ke puncak parabola Frame 0 saat `@bikin`.
- **Highlight Caption:** `RESEP SAMA` (putih), `BEDA JAUH` (`#FFD147`), `LEMBEK BERAIR` (`#38E8FF`), `>300°C!` (`#FF4B4B`), `MENYAMBAR API` (`#FF4B4B`), `WOK HEI` (`#FFD147`), `KARAMELISASI!` (`#38E8FF`), `KEKUATAN API...` (`#FF4B4B`).
- **Kata Kunci Wajib Lolos Whisper:** `resep`, `nasi goreng`, `bumbu`, `kompor`, `lembek`, `wajan`, `tiga ratus`, `derajat`, `minyak`, `api`, `aroma`, `karamelisasi`.

---

## SCRIPT #03 — JADWAL TAYANG: HARI 7 *(Remaster v3 — Infinite Loop)*
### Topik: Tusukan Nyamuk Nggak Terasa Karena 6 Pisau Bedah Mikro
- **Pilar:** Sains Biofisika Mikro · **Pola Ending:** Infinite Loop (`Diegetic Cycle`) · **Status:** Remaster VO + Render Ulang

```text
[BEAT 1 — Hook]
STYLE: Bold, startling myth-buster opener, sharp delivery.
TRANSCRIPT: Nyamuk nggak punya jarum.

[BEAT 2 — Setup]
STYLE: Crisp, fascinated explainer tone, clean pop on the number six.
TRANSCRIPT: Jarum suntik dokter bikin kamu langsung meringis, tapi gigitan nyamuk sering nggak kerasa! Soalnya mulut nyamuk bukan jarum tunggal, melainkan enam pisau bedah mikro.

[BEAT 3 — Pre-Impact]
STYLE: Hushed close-mic wonder, tension tightening right before the micro-entry.
TRANSCRIPT: Saat mendarat di kulit kamu, sarung luarnya menekuk jadi penyangga, lalu sepasang bilah bergeriginya menggergaji halus,

SFX_POCKET: 0.45 detik

[BEAT 4 — Post-Impact / Twist]
STYLE: Amazed, energetic reveal, clear punch on the nerve bypass.
TRANSCRIPT: dengan gaya puluhan ribu kali lebih ringan dari jarum medis, sampai saraf nyeri kamu gagal mendeteksi!

[BEAT 5 — Loop]
STYLE: Conspiratorial forward-leaning reminder, suspended upward inflection straight into Beat 1.
TRANSCRIPT: Jadi saat gatalnya baru terasa belakangan, ingat baik-baik kalau...
```

- **Uji Sambungan Loop Harfiah:** *"...Jadi saat gatalnya baru terasa belakangan, ingat baik-baik kalau → nyamuk nggak punya jarum."* (**100% gramatikal**)
- **Visual CTA Card (2–3 dtk akhir, fade-out ≥ 0,18s sebelum seam):** `Lebih emosi gatalnya atau suara ngiing? Jawab di komentar ↓`
- **Jangkar Cue Visual (`@kata`):** `/breakdown` 6 *stylet* mekar saat `@enam`; Vacuum `85 ms` sesudah `@halus` → Hitstop bilah melewati simpul saraf biru; `/graph` `18 µN vs 1–3 N` saat `@ringan`; kamera zoom-dive dari cincin gatal ke sarung *labium* membuka Frame 0 saat `@kalau`.
- **Highlight Caption:** `NGGAK PUNYA JARUM` (`#FF4B4B`), `6 PISAU MIKRO` (`#FFD147`), `MENGGERGAJI 15 HZ` (`#38E8FF`), `18 MIKRONEWTON` (`#38E8FF`), `GAGAL DETEKSI!` (`#FF4B4B`), `INGAT BAIK-BAIK...` (`#FFD147`).
- **Kata Kunci Wajib Lolos Whisper:** `nyamuk`, `jarum`, `meringis`, `enam`, `pisau`, `kulit`, `sepasang`, `bergerigi`, `menggergaji`, `ringan`, `saraf`, `gatalnya`.

---

## SCRIPT #04 — JADWAL TAYANG: HARI 5 *(Remaster v3 — Infinite Loop)*
### Topik: Kenapa Charge HP 0–80% Ngebut, tapi 20% Terakhir Lemot?
- **Pilar:** Teknologi & Elektrokimia Harian · **Pola Ending:** Infinite Loop (`Diegetic Cycle`) · **Status:** Remaster VO + Render Ulang

```text
[BEAT 1 — Hook]
STYLE: Relatable, punchy complaint-hook, crisp stop on the final word.
TRANSCRIPT: Dua puluh persen terakhir lemot.

[BEAT 2 — Setup]
STYLE: Reassuring, sharp tech-explainer pace, clean pronunciation of lithium-ion.
TRANSCRIPT: Nge-cas ha-pe sampai delapan puluh persen ngebut banget, tapi sisanya lama minta ampun! Ini bukan akal-akalan pabrik, melainkan sistem penyelamat baterai litium-ion kamu.

[BEAT 3 — Pre-Impact]
STYLE: Warning undertone leaning close to the mic, slight tension pause before the drop.
TRANSCRIPT: Saat masih lowong, arus besar bebas mendorong ion masuk celah grafit. Kalau lewat batasnya tetap dipaksa,

SFX_POCKET: 0.45 detik

[BEAT 4 — Post-Impact / Twist]
STYLE: Sharp stunned warning, crisp punch on the metal needle threat.
TRANSCRIPT: ionnya menumpuk jadi jarum logam tajam yang bisa menusuk membran pelindung super tipis di dalam baterai!

[BEAT 5 — Loop]
STYLE: Reassuring forward-leaning wrap, suspended upward pitch flowing directly into Beat 1.
TRANSCRIPT: Jadi jangan salahkan adaptornya lagi, karena demi keselamatan bateraimu...
```

- **Uji Sambungan Loop Harfiah:** *"...Jadi jangan salahkan adaptornya lagi, karena demi keselamatan bateraimu → dua puluh persen terakhir lemot."* (**100% gramatikal**)
- **Visual CTA Card (2–3 dtk akhir, fade-out ≥ 0,18s sebelum seam):** `Tim cabut di 80% atau gas sampai 100%? Tulis di komentar ↓`
- **Jangkar Cue Visual (`@kata`):** Surge HUD `0→80%` di `@delapan`; Vacuum `90 ms` sesudah `@dipaksa` → Hitstop jarum dendrit `1 µm` dari separator `12 µm`; `/graph` kurva CC-CV `4,2–4,4 V` saat `@membran`; zoom-out dari sel baterai kembali ke HUD indikator `0→80%` Frame 0 saat `@bateraimu`.
- **Highlight Caption:** `20% TERAKHIR` (`#FF4B4B`), `LEMOT!` (`#FFD147`), `0 KE 80%` (`#38E8FF`), `PENYELAMAT BATERAI` (`#FFD147`), `CELAH GRAFIT` (`#38E8FF`), `JARUM LOGAM!` (`#FF4B4B`), `MEMBRAN 12 µM` (`#38E8FF`), `DEMI KESELAMATAN...` (`#38E8FF`).
- **Kata Kunci Wajib Lolos Whisper:** `dua puluh`, `persen`, `lemot`, `delapan puluh`, `baterai`, `arus`, `grafit`, `jarum`, `logam`, `membran`, `adaptornya`.

---

## SCRIPT #05 — JADWAL TAYANG: HARI 1 *(Remaster v3 — Infinite Loop)*
### Topik: Layar HP Tahan Palu di Tengah, tapi Pecah Jatuh Setinggi Lutut
- **Pilar:** Sains Material & Teknologi · **Pola Ending:** Infinite Loop (`Diegetic Cycle`) · **Status:** Remaster VO + Render Ulang

```text
[BEAT 1 — Hook]
STYLE: Punchy paradox opener, sharp contrast between hammer and knee height.
TRANSCRIPT: Tahan palu, pecah setinggi lutut.

[BEAT 2 — Setup]
STYLE: Confident smart-friend tone, crisp articulation on tempered glass pressure.
TRANSCRIPT: Kok bisa layar ha-pe kamu tahan dipukul rata di tengah, tapi retak jatuh dari kantong celana? Kacanya memang dikeraskan dengan kulit tekanan luar super padat.

[BEAT 3 — Pre-Impact]
STYLE: Leaning in closer, suspense tightening on the quartz sand grain before the cut.
TRANSCRIPT: Masalahnya, kalau yang menghantam duluan itu sudut tipisnya, atau sebutir pasir kuarsa tajam di lantai,

SFX_POCKET: 0.45 detik

[BEAT 4 — Post-Impact / Twist]
STYLE: Explosive energetic reveal, sharp consonants on the crack velocity.
TRANSCRIPT: kulit pelindungnya jebol! Tegangan yang mengunci kaca meledak keluar, merambatkan retakan hingga seribu lima ratus meter per detik!

[BEAT 5 — Loop]
STYLE: Crisp forward-leaning thesis bridge, suspended upward pitch straight into Beat 1.
TRANSCRIPT: Itulah kenapa tanpa pelindung sudut, kaca sekuat ini...
```

- **Uji Sambungan Loop Harfiah:** *"...Itulah kenapa tanpa pelindung sudut, kaca sekuat ini → tahan palu, pecah setinggi lutut."* (**100% gramatikal**)
- **Visual CTA Card (2–3 dtk akhir, fade-out ≥ 0,18s sebelum seam):** `Lirik layar HP kamu sekarang: masih mulus atau sudah retak? ↓`
- **Jangkar Cue Visual (`@kata`):** Hammer bounce di `@palu`; `/breakdown` 6 layer kaca di `@tekanan`; Vacuum `90 ms` sesudah `@lantai` → Hitstop pasir kuarsa Mohs `7` jebol kulit tekan `K⁺` + 32 serpihan CoM; `/graph` `1.500 M/DTK` saat `@seribu`; kamera whip-follow HP terlepas kembali menuju `10 cm` di atas keramik Frame 0 saat `@ini`.
- **Highlight Caption:** `TAHAN PALU` (`#FFD147`), `SETINGGI LUTUT` (`#FF4B4B`), `TEKANAN LUAR` (`#38E8FF`), `SUDUT TIPIS` (`#FF4B4B`), `PASIR KUARSA` (`#FFD147`), `JEBOL!` (`#FF4B4B`), `1.500 M/DTK!` (`#38E8FF`), `KACA SEKUAT INI...` (`#FFD147`).
- **Kata Kunci Wajib Lolos Whisper:** `palu`, `pecah`, `lutut`, `layar`, `retak`, `tekanan`, `sudut`, `pasir`, `kuarsa`, `jebol`, `seribu lima ratus`, `pelindung`.

---

## SCRIPT #06 — JADWAL TAYANG: HARI 9 *(Baru / v3 Infinite Loop)*
### Topik: Dikepung 127 Gunung Api, Kenapa Kalimantan di Indonesia Nol?
- **Pilar:** Geografi & Geofisika Nusantara · **Pola Ending:** Infinite Loop (`Spatial Return`) · **Status:** Siap Rekam VO

```text
[BEAT 1 — Hook]
STYLE: Crisp, awestruck 5-word opener, punchy emphasis on zero.
TRANSCRIPT: Kalimantan punya nol gunung api.

[BEAT 2 — Setup]
STYLE: Brisk documentary energy, crisp geography terms, accurate emphasis on mantle melting.
TRANSCRIPT: Padahal Indonesia dikepung seratus dua puluh tujuh gunung api aktif! Di selatan Jawa dan Sumatera, lempeng samudra menunjam dalam, melepas air hingga mantel di atasnya meleleh jadi magma.

[BEAT 3 — Pre-Impact]
STYLE: Deeper resonant curiosity, slight slowdown before revealing the ancient shield.
TRANSCRIPT: Sedangkan Kalimantan di Indonesia duduk jauh ratusan kilometer dari jalur tunjaman itu, tepat di atas

SFX_POCKET: 0.45 detik

[BEAT 4 — Post-Impact / Twist]
STYLE: Grand reveal with a grounded factual flick on the local fault caveat.
TRANSCRIPT: perisai benua purba Kraton Sunda-land yang dingin dan tebal! Meski bebas erupsi, sesar lokal tetap ada.

[BEAT 5 — Loop]
STYLE: Grounded forward-leaning bridge, suspended upward pitch flowing directly into Beat 1.
TRANSCRIPT: Posisi geologis yang tenang inilah alasan utama kenapa...
```

- **Uji Sambungan Loop Harfiah:** *"...Posisi geologis yang tenang inilah alasan utama kenapa → Kalimantan punya nol gunung api."* (**100% gramatikal**)
- **Visual CTA Card (2–3 dtk akhir, fade-out ≥ 0,18s sebelum seam):** `Pilih tinggal di tanah vulkanik subur atau Kalimantan? Tulis ↓`
- **Jangkar Cue Visual (`@kata`):** `/vox` 127 pin merah menyala di `@seratus`; 3D subduksi Jawa `120 km` + pelepasan air ke mantel di `@melepas`; Vacuum `90 ms` sesudah `@atas` → Hitstop blok Kraton Sundaland `>500 KM`; garis kuning Sesar Meratus & Tarakan berkedip di `@sesar`; kamera naik kembali ke sudut overhead `/vox` Nusantara Frame 0 saat `@kenapa`.
- **Highlight Caption:** `KALIMANTAN` (`#38E8FF`), `0 GUNUNG API` (`#FFD147`), `127 AKTIF` (`#FF4B4B`), `MANTEL MELELEH` (`#FF4B4B`), `>500 KILOMETER` (`#38E8FF`), `KRATON SUNDALAND` (`#FFD147`), `SESAR LOKAL` (`#FF4B4B`), `ALASAN UTAMA...` (`#38E8FF`).
- **Kata Kunci Wajib Lolos Whisper:** `Kalimantan`, `nol`, `gunung api`, `seratus dua puluh tujuh`, `lempeng`, `air`, `mantel`, `magma`, `perisai`, `kraton`, `sesar`, `geologis`.

---

## SCRIPT #07 — JADWAL TAYANG: HARI 10 *(Baru / v3 Infinite Loop)*
### Topik: Kenapa Mobil Modern Tabrakan Langsung Ringsek?
- **Pilar:** Teknologi & Keselamatan Otomotif · **Pola Ending:** Infinite Loop (`Diegetic Cycle`) · **Status:** Siap Rekam VO

```text
[BEAT 1 — Hook]
STYLE: Firm myth-buster opener, sharp punch on both contrasting words.
TRANSCRIPT: Ringsek bukan berarti ringkih.

[BEAT 2 — Setup]
STYLE: Street-smart authority, brisk pace, firm emphasis on chest impact danger.
TRANSCRIPT: Banyak yang bilang mobil sekarang kaleng kerupuk karena tabrakan ringan langsung penyok! Padahal bodi kaku mobil tua justru berbahaya, karena guncangan benturannya langsung menghantam dada penumpang.

[BEAT 3 — Pre-Impact]
STYLE: Focused engineering suspense, building momentum toward the accordion fold.
TRANSCRIPT: Makanya moncong mobil modern sengaja dirancang melipat terukur saat menabrak, mengulur waktu benturan lima kali

SFX_POCKET: 0.45 detik

[BEAT 4 — Post-Impact / Twist]
STYLE: Empowering engineering awe, crisp landing on boron steel safety cell.
TRANSCRIPT: lebih lama, sementara kabin kamu dilindungi sangkar baja boron super keras yang tetap utuh kokoh!

[BEAT 5 — Loop]
STYLE: Assured forward-leaning conclusion, suspended upward pitch flowing directly into Beat 1.
TRANSCRIPT: Jadi saat melihat moncong mobil hancur demi nyawa, ingat bahwa...
```

- **Uji Sambungan Loop Harfiah:** *"...Jadi saat melihat moncong mobil hancur demi nyawa, ingat bahwa → ringsek bukan berarti ringkih."* (**100% gramatikal**)
- **Visual CTA Card (2–3 dtk akhir, fade-out ≥ 0,18s sebelum seam):** `Paham demi selamat, tapi tetap nyesek liat biaya bumper? ↓`
- **Jangkar Cue Visual (`@kata`):** Split crash Frame 0; X-Ray gelombang kejut merah menghantam dummy `25 ms` di `@dada`; Vacuum `90 ms` sesudah `@kali` → Hitstop akordeon *crumple zone* `250 MPa` berhenti di depan sangkar boron `1.500 MPa`; `/graph` kurva impuls `25 ms vs 120 ms` di `@kabin`; kamera whip-swipe dari pintu kabin terbuka menuju lintasan uji tabrak `60 km/jam` Frame 0 saat `@bahwa`.
- **Highlight Caption:** `BUKAN RINGKIH!` (`#38E8FF`), `KALENG KERUPUK?` (`#FF4B4B`), `BODI KAKU BAHAYA` (`#FF4B4B`), `MELIPAT TERUKUR` (`#38E8FF`), `5× LEBIH LAMA!` (`#FFD147`), `BAJA BORON` (`#FFD147`), `KABIN UTUH` (`#38E8FF`), `DEMI NYAWA...` (`#FFD147`).
- **Kata Kunci Wajib Lolos Whisper:** `ringsek`, `ringkih`, `mobil`, `penyok`, `kaku`, `guncangan`, `melipat`, `lima`, `kabin`, `baja`, `boron`, `nyawa`.

---

## SCRIPT #08 — JADWAL TAYANG: HARI 6 *(Remaster v3 — Infinite Loop)*
### Topik: Bali & Lombok Dipisah 35 Km, tapi Hewannya Beda Dunia (Garis Wallace)
- **Pilar:** Geografi & Biogeografi Nusantara · **Pola Ending:** Infinite Loop (`Spatial Return`) · **Status:** Remaster VO + Render Ulang

```text
[BEAT 1 — Hook]
STYLE: Wonder-struck, crisp 5-word geographic opener.
TRANSCRIPT: Bali dan Lombok beda dunia.

[BEAT 2 — Setup]
STYLE: Brisk storyteller pace, vivid pronunciation of the Ice Age sea-level drop.
TRANSCRIPT: Jaraknya cuma tiga puluh lima kilometer, tapi hewannya kayak beda planet! Rahasianya terjadi di Zaman Es, saat air laut dunia surut drastis lebih dari seratus meter.

[BEAT 3 — Pre-Impact]
STYLE: Rising geographic suspense, leaning in right before the deep trench reveal.
TRANSCRIPT: Sumatera, Jawa, Kalimantan, sampai Bali mengering menyatu jadi daratan Asia. Tapi di sebelah timurnya,

SFX_POCKET: 0.45 detik

[BEAT 4 — Post-Impact / Twist]
STYLE: Dramatic stunned reveal, deep chesty resonance on the abyssal strait.
TRANSCRIPT: Selat Lombok adalah jurang laut curam berarus ganas yang tidak pernah mengering sedikit pun sejak dulu!

[BEAT 5 — Loop]
STYLE: Smooth, forward-leaning bridge with suspended upward pitch flowing straight into Beat 1.
TRANSCRIPT: Tembok laut purba itu tetap bertahan sampai sekarang, makanya...
```

- **Uji Sambungan Loop Harfiah:** *"...Tembok laut purba itu tetap bertahan sampai sekarang, makanya → Bali dan Lombok beda dunia."* (**100% gramatikal**)
- **Visual CTA Card (2–3 dtk akhir, fade-out ≥ 0,18s sebelum seam):** `Pernah nyebrang Selat Bali / Lombok? Berasa arusnya? ↓`
- **Jangkar Cue Visual (`@kata`):** `/vox` benang merah Garis Wallace `35 KM` di `@tiga`; drainase permukaan laut `-120 M` memunculkan Paparan Sunda di `@seratus`; Vacuum `90 ms` sesudah `@timurnya` → Hitstop irisan jurang `300 METER` Selat Lombok; air laut naik kembali & kamera meluncur masuk ke lintasan Frame 0 `/vox` saat `@makanya`.
- **Highlight Caption:** `BEDA DUNIA` (`#38E8FF`), `CUMA 35 KM` (`#FFD147`), `ZAMAN ES` (`#38E8FF`), `TURUN 120 METER` (`#FFD147`), `MENYATU ASIA` (`#FFD147`), `JURANG 300 M!` (`#FF4B4B`), `TAK PERNAH KERING` (`#38E8FF`), `SAMPAI SEKARANG...` (`#FFD147`).
- **Kata Kunci Wajib Lolos Whisper:** `Bali`, `Lombok`, `tiga puluh lima`, `kilometer`, `Zaman Es`, `seratus`, `meter`, `Asia`, `jurang`, `mengering`, `purba`, `makanya`.

---

## SCRIPT #09 — JADWAL TAYANG: HARI 14 *(Finale — Baru / v3 Infinite Loop)*
### Topik: Letusan Tambora 1815, Tahun Tanpa Musim Panas 1816 & Debat Lahirnya Sepeda
- **Pilar:** Sejarah Sains & Rekayasa · **Pola Ending:** Infinite Loop (`Motion Match-Cut`) · **Status:** Siap Rekam VO

```text
[BEAT 1 — Hook]
STYLE: Intriguing, cinematic 5-word historical hook, bright punch.
TRANSCRIPT: Sepeda modern dipicu letusan Tambora.

[BEAT 2 — Setup]
STYLE: Sweeping historical storyteller pace, vivid emphasis on the global volcanic impact.
TRANSCRIPT: Tahun seribu delapan ratus lima belas, Gunung Tambora di Sumbawa menyemburkan awan gas sulfur raksasa ke stratosfer, memantulkan cahaya matahari hingga menghapus musim panas Eropa.

[BEAT 3 — Pre-Impact]
STYLE: Darkening suspense shifting to smart nuance on the 1813 prior experiments.
TRANSCRIPT: Salju turun di bulan Juni, panen gagal, dan pakan kuda melambung gila. Meski sudah bereksperimen sebelumnya,

SFX_POCKET: 0.45 detik

[BEAT 4 — Post-Impact / Twist]
STYLE: Triumphant spark-of-invention energy, crisp articulation on the inventor's name.
TRANSCRIPT: krisis tanpa kuda membuat mesin lari roda dua Karl fon Drais mendadak jadi solusi paling dicari!

[BEAT 5 — Loop]
STYLE: Awed forward-leaning bridge with suspended upward momentum looping straight into Beat 1.
TRANSCRIPT: Bencana besar di Sumbawa mengguncang Eropa, sampai sejarawan pun memperdebatkan bagaimana...
```

- **Uji Sambungan Loop Harfiah:** *"...Bencana besar di Sumbawa mengguncang Eropa, sampai sejarawan pun memperdebatkan bagaimana → sepeda modern dipicu letusan Tambora."* (**100% gramatikal & jujur secara historiografi**)
- **Visual CTA Card (2–3 dtk akhir, fade-out ≥ 0,18s sebelum seam):** `Murni efek domino Tambora atau kebetulan riset 1813? ↓`
- **Jangkar Cue Visual (`@kata`):** `/anthropic` horizon match-cut roda kayu → letusan Tambora di Frame 0; plume stratosfer `60 JUTA TON SO₂` di `@sulfur`; `/vox` peta salju Juni 1816 di `@Juni`; catatan cetak biru `1813` kilas singkat di `@sebelumnya`; Vacuum `90 ms` sesudah `@sebelumnya` → Hitstop rangka *Draisine 1817* mengunci utuh → roda menggelinding kencang menyambung kecepatan horizon Frame 0 saat `@bagaimana`.
- **Highlight Caption:** `TAMBORA 1815` (`#FF4B4B`), `60 JUTA TON SO₂` (`#FFD147`), `TANPA MUSIM PANAS` (`#38E8FF`), `SALJU JUNI 1816` (`#38E8FF`), `RISET SEJAK 1813` (`#FFD147`), `KRISIS KUDA` (`#FF4B4B`), `DRAISINE 1817!` (`#FFD147`), `SEJARAWAN DEBAT...` (`#38E8FF`).
- **Kata Kunci Wajib Lolos Whisper:** `sepeda`, `Tambora`, `seribu delapan ratus lima belas`, `Sumbawa`, `sulfur`, `stratosfer`, `Eropa`, `Juni`, `kuda`, `dua`, `solusi`, `sejarawan`.

---

## SCRIPT #10 — JADWAL TAYANG: HARI 2 *(Remaster v3 — Infinite Loop)*
### Topik: Semua Planet Tata Surya Muat di Antara Bumi dan Bulan
- **Pilar:** Sains Astronomi & Skala Kosmik · **Pola Ending:** Infinite Loop (`Spatial Return`) · **Status:** Remaster VO + Render Ulang

```text
[BEAT 1 — Hook]
STYLE: Bright, wide-eyed 5-word cosmic opener, confident punch.
TRANSCRIPT: Semua planet muat di sini.

[BEAT 2 — Setup]
STYLE: Playful skepticism turning to crisp clarity, clean rhythmic delivery on Jupiter and apogee.
TRANSCRIPT: Kedengarannya mustahil, kan? Padahal lebar Jupiter saja sebelas kali Bumi! Tapi saat Bulan berada di titik terjauhnya, jarak pusatnya tembus empat ratus lima ribu kilometer.

[BEAT 3 — Pre-Impact]
STYLE: Focused suspense building to the cosmic lock, leaning closer before the drop.
TRANSCRIPT: Kalau seluruh planet lain dijajarkan rapat saling menempel di celah gelap antara Bumi dan Bulan,

SFX_POCKET: 0.40 detik

[BEAT 4 — Post-Impact / Twist]
STYLE: Delighted explosive surprise, beaming energy on the bonus Earth twist.
TRANSCRIPT: semuanya masuk dengan rapi, bahkan kembaran Bumi kamu sendiri masih muat ikut menyelip dengan ruang tersisa!

[BEAT 5 — Loop]
STYLE: Hushed amazement surging upward, suspended pitch flowing directly into Beat 1.
TRANSCRIPT: Ruang kosong langit malam segila itu, buktinya tanpa kamu sadari...
```

- **Uji Sambungan Loop Harfiah:** *"...Ruang kosong langit malam segila itu, buktinya tanpa kamu sadari → semua planet muat di sini."* (**100% gramatikal**)
- **Visual CTA Card (2–3 dtk akhir, fade-out ≥ 0,18s sebelum seam):** `Fakta planet mana yang paling bikin kaget barusan? ↓`
- **Jangkar Cue Visual (`@kata`):** Chasm Bumi–Bulan membuka di Frame 0; ECU Jupiter `11×` di `@sebelas`; `/graph` apogee `405.500 KM` di `@empat`; Vacuum `85 ms` sesudah `@Bulan` → Hitstop Jupiter lock & total NASA `380.010 KM`; ECU `3,4×` kembaran Bumi menyelip sisa `4.640 KM` di `@menyelip`; cosmic pull-back berkecepatan konstan menuju 1 frame sebelum Frame 0 saat `@sadari`.
- **Highlight Caption:** `SEMUA PLANET` (`#38E8FF`), `MUAT DI SINI!` (`#FFD147`), `11× LEBAR BUMI` (`#FFD147`), `405.500 KM` (`#FFD147`), `TOTAL 380.010 KM` (`#38E8FF`), `MASIH MUAT!` (`#38E8FF`), `SISA 4.640 KM` (`#FFD147`).
- **Kata Kunci Wajib Lolos Whisper:** `planet`, `muat`, `Jupiter`, `sebelas`, `Bumi`, `Bulan`, `empat ratus lima ribu`, `kilometer`, `menempel`, `menyelip`, `langit`.

---

## SCRIPT #11 — JADWAL TAYANG: HARI 8 *(Baru / v3 Infinite Loop)*
### Topik: Jakarta Tenggelam Bukan Karena Laut Naik, tapi Tanahnya Amblas
- **Pilar:** Geografi & Hidrogeologi Nusantara · **Pola Ending:** Infinite Loop (`Spatial Return`) · **Status:** Siap Rekam VO

```text
[BEAT 1 — Hook]
STYLE: Sharp, counter-intuitive 5-word opener, firm punch on the negation.
TRANSCRIPT: Jakarta tenggelam bukan karena laut.

[BEAT 2 — Setup]
STYLE: Authoritative smart-friend tone, crisp contrast on slow global sea-level rise.
TRANSCRIPT: Banyak yang mengira pesisir utara terancam cuma gara-gara es kutub mencair! Padahal permukaan laut global cuma naik sekitar empat milimeter per tahun, sangat pelan.

[BEAT 3 — Pre-Impact]
STYLE: Tightening geological tension, close-mic urgency right before the underground collapse visual.
TRANSCRIPT: Riset geodesi membuktikan titik kritis Jakarta Utara amblas hingga dua puluh sentimeter per tahun. Saat air tanah disedot,

SFX_POCKET: 0.45 detik

[BEAT 4 — Post-Impact / Twist]
STYLE: Striking clarity, crisp downward weight on the soil compaction reveal.
TRANSCRIPT: rongga lapisan tanah di bawah kota mengempis padat, bikin daratan turun jauh lebih cepat daripada laut!

[BEAT 5 — Loop]
STYLE: Grave forward-leaning bridge, suspended upward inflection flowing directly into Beat 1.
TRANSCRIPT: Fakta bawah tanah ini membuktikan kenyataan paling mengejutkan, bahwa...
```

- **Uji Sambungan Loop Harfiah:** *"...Fakta bawah tanah ini membuktikan kenyataan paling mengejutkan, bahwa → Jakarta tenggelam bukan karena laut."* (**100% gramatikal**)
- **Visual CTA Card (2–3 dtk akhir, fade-out ≥ 0,18s sebelum seam):** `Di daerahmu masih pakai sumur bor atau full perpipaan? ↓`
- **Jangkar Cue Visual (`@kata`):** Tanggul Jakarta Utara dengan permukaan laut lebih tinggi dari atap rumah di Frame 0; `/graph` garis biru laut `+4 mm/thn` vs terjun merah tanah `-20 cm/thn` di `@empat` & `@dua`; Diegetic cutaway pompa menyedot akuifer aluvial; Vacuum `90 ms` sesudah `@disedot` → Hitstop lapisan lempung mengempis turun drastis → kamera naik menembus tanah kembali ke sudut rendah tanggul laut Frame 0 saat `@bahwa`.
- **Highlight Caption:** `BUKAN KARENA LAUT!` (`#FF4B4B`), `LAUT +4 MM/THN` (`#38E8FF`), `TANAH -20 CM/THN!` (`#FF4B4B`), `AIR TANAH DISEDOT` (`#FFD147`), `TANAH MENGEMPIS` (`#FF4B4B`), `PULUHAN× LEBIH CEPAT` (`#FFD147`), `KENYATAAN MENGEJUTKAN...` (`#38E8FF`).
- **Kata Kunci Wajib Lolos Whisper:** `Jakarta`, `tenggelam`, `laut`, `utara`, `empat`, `milimeter`, `geodesi`, `amblas`, `dua puluh`, `sentimeter`, `air tanah`, `mengempis`, `kenyataan`.

---

## SCRIPT #12 — JADWAL TAYANG: HARI 11 *(Baru / v3 Infinite Loop)*
### Topik: 99% Internet Dunia Lewat Kabel Dasar Laut (+ Palapa Ring RI)
- **Pilar:** Teknologi Infrastruktur Global & Nusantara · **Pola Ending:** Infinite Loop (`Spatial Return`) · **Status:** Siap Rekam VO

```text
[BEAT 1 — Hook]
STYLE: Bold, crisp 5-word myth-buster opener, firm stress on satellite.
TRANSCRIPT: Internet dunia bukan lewat satelit.

[BEAT 2 — Setup]
STYLE: Energetic tech-explainer pace, sharp contrast between space orbit and undersea fiber speed.
TRANSCRIPT: Sembilan puluh sembilan persen data antarbenua justru mengalir lewat kabel di dasar samudra! Satelit terlalu jauh di angkasa, sedangkan laser di serat kaca melesat jauh lebih cepat.

[BEAT 3 — Pre-Impact]
STYLE: Hushed close-mic wonder, slight slowdown on the 17-millimeter surprise.
TRANSCRIPT: Di dasar laut dalam, wujud kabelnya bukan pipa raksasa, melainkan cuma setipis selang tujuh belas milimeter,

SFX_POCKET: 0.45 detik

[BEAT 4 — Post-Impact / Twist]
STYLE: Electric stunned intensity, crisp punch on high voltage and hair-thin glass.
TRANSCRIPT: membungkus tabung listrik tegangan tinggi dan inti serat kaca murni setipis sehelai rambut manusia!

[BEAT 5 — Loop]
STYLE: Conspiratorial proud wrap-back with Indonesia anchor, suspended upward pitch flowing directly into Beat 1.
TRANSCRIPT: Dari antarbenua sampai Palapa Ring antar-pulau Nusantara, buktinya sampai hari ini...
```

- **Uji Sambungan Loop Harfiah:** *"...Dari antarbenua sampai Palapa Ring antar-pulau Nusantara, buktinya sampai hari ini → internet dunia bukan lewat satelit."* (**100% gramatikal & bebas misinformasi *Google Global Cache***)
- **Visual CTA Card (2–3 dtk akhir, fade-out ≥ 0,18s sebelum seam):** `Pernah kena gangguan internet pas kabel laut putus? ↓`
- **Jangkar Cue Visual (`@kata`):** `/kurzgesagt` sinyal satelit `35.786 KM` dicoret merah → dive ke dasar samudra di Frame 0; kaliper `17 MM` disandingkan selang taman di `@tujuh`; Vacuum `85 ms` sesudah `@milimeter` → Hitstop `/breakdown` 6 lapis kabel (`10.000 VOLT` + serat kaca `125 µm`); `/vox` peta jaringan kabel laut Palapa Ring Nusantara di `@Palapa` lalu pull-back orbital ke lintasan masuk Frame 0 saat `@ini`.
- **Highlight Caption:** `BUKAN SATELIT!` (`#FF4B4B`), `99% KABEL LAUT` (`#38E8FF`), `200.000 KM/DTK` (`#FFD147`), `CUMA 17 MM!` (`#FFD147`), `10.000 VOLT` (`#FF4B4B`), `KACA 125 µM` (`#38E8FF`), `PALAPA RING RI` (`#FFD147`).
- **Kata Kunci Wajib Lolos Whisper:** `internet`, `satelit`, `sembilan puluh sembilan`, `kabel`, `samudra`, `laser`, `serat kaca`, `selang`, `tujuh belas`, `milimeter`, `listrik`, `rambut`, `Palapa`.

---

## SCRIPT #13 — JADWAL TAYANG: HARI 12 *(Baru / v3 Infinite Loop)*
### Topik: Kenapa "Tabung LPG 3 Kg Meledak" Sebenarnya Hampir Tak Pernah Tabungnya yang Pecah?
- **Pilar:** Sains Keselamatan Dapur & Termodinamika · **Pola Ending:** Infinite Loop (`Diegetic Cycle`) · **Status:** Siap Rekam VO

```text
[BEAT 1 — Hook]
STYLE: Startling, crisp 4-word myth-buster opener, firm pause after final word.
TRANSCRIPT: Tabung gas jarang meledak.

[BEAT 2 — Setup]
STYLE: Confident, reassuring engineering-explainer tone, crisp delivery on SNI pressure test.
TRANSCRIPT: Setiap dengar berita tabung el-pi-ji tiga kilo meledak, banyak yang mengira bajanya pecah sendiri! Padahal standar nasional menguji kekuatan pecahnya lebih dari seratus bar.

[BEAT 3 — Pre-Impact]
STYLE: Leaning in with serious kitchen-safety tension, subtle hold right before ignition reveal.
TRANSCRIPT: Biang kerok sebenarnya adalah gas bocor dari selang atau regulator. Karena lebih berat dari udara, gas mengendap

SFX_POCKET: 0.45 detik

[BEAT 4 — Post-Impact / Twist]
STYLE: Sudden burst of urgent clarity, crisp punch on the light-switch spark.
TRANSCRIPT: di lantai dapur tertutup! Begitu kadarnya pas dan kena percikan sakelar lampu, ruangan langsung meledak!

[BEAT 5 — Loop]
STYLE: Grounded factual forward-leaning wrap, suspended upward pitch flowing directly into Beat 1.
TRANSCRIPT: Baja tebalnya sering masih utuh di lokasi, membuktikan bahwa...
```

- **Uji Sambungan Loop Harfiah:** *"...Baja tebalnya sering masih utuh di lokasi, membuktikan bahwa → tabung gas jarang meledak."* (**100% gramatikal**)
- **Visual CTA Card (2–3 dtk akhir, fade-out ≥ 0,18s sebelum seam):** `Kalau cium bau gas, langkah pertamamu apa? Tulis di komentar ↓`
- **Jangkar Cue Visual (`@kata`):** Tabung hijau 3 kg utuh di tengah ruangan pasca-ledakan dapur di Frame 0; `/graph` perbandingan tekanan kerja `8 BAR` vs uji pecah SNI 1452 `108 BAR` di `@seratus`; Diegetic cutaway gas bocor berwarna biru-ungu (`1,5–2×` massa jenis udara) meluncur jatuh menggenangi lantai dapur di `@mengendap`; Vacuum `90 ms` sesudah `@mengendap` → Hitstop percikan mikro sakelar lampu menyulut zona ledak `1,8%–9,5%` → asap ledakan tersibak tepat mengembalikan pandangan ke tabung hijau utuh Frame 0 saat `@bahwa`. Mikro-disclaimer sudut aman: `*Jangan jemur/dekat api (risiko BLEVE)`.
- **Highlight Caption:** `JARANG MELEDAK!` (`#38E8FF`), `SNI 1452: >108 BAR` (`#FFD147`), `GAS BOCOR!` (`#FF4B4B`), `MENGENDAP DI LANTAI` (`#FFD147`), `ZONA 1,8%–9,5%` (`#FF4B4B`), `PERCIKAN SAKELAR!` (`#FF4B4B`), `BAJA MASIH UTUH...` (`#38E8FF`).
- **Kata Kunci Wajib Lolos Whisper:** `tabung`, `gas`, `meledak`, `tiga`, `kilo`, `standar`, `seratus`, `bocor`, `regulator`, `mengendap`, `lantai`, `sakelar`, `utuh`.

---

## SCRIPT #14 — JADWAL TAYANG: HARI 13 *(Baru / v3 Infinite Loop)*
### Topik: Saat KRL Mengerem di Stasiun, Motornya Berubah Jadi Pembangkit Listrik!
- **Pilar:** Teknologi Transportasi & Fisika Energi · **Pola Ending:** Infinite Loop (`Motion Match-Cut`) · **Status:** Siap Rekam VO

```text
[BEAT 1 — Hook]
STYLE: Crisp, intriguing 5-word tech opener, upbeat emphasis on generating power.
TRANSCRIPT: Rem ka-er-el menghasilkan listrik baru.

[BEAT 2 — Setup]
STYLE: Relatable commuter tone shifting to fascinated engineering insight, brisk crisp pace.
TRANSCRIPT: Pernah dengar suara desing melengking saat ka-er-el mengerem masuk stasiun? Itu bukan sekadar gesekan kampas rem biasa, melainkan motor traksi kereta yang membalik cara kerjanya!

[BEAT 3 — Pre-Impact]
STYLE: Building kinetic energy, leaning in as heavy train momentum converts into current.
TRANSCRIPT: Saat melambat, gerak roda ratusan ton memutar motor menjadi generator. Energi listriknya langsung dikirim balik,

SFX_POCKET: 0.45 detik

[BEAT 4 — Post-Impact / Twist]
STYLE: Bright, amazed tech payoff, crisp numbers on 1500V catenary and energy savings.
TRANSCRIPT: lewat kabel atas seribu lima ratus volt buat mendorong ka-er-el lain, menghemat listrik hingga tiga puluh persen!

[BEAT 5 — Loop]
STYLE: Warm insider commuter wrap, suspended upward pitch flowing directly into Beat 1.
TRANSCRIPT: Jadi setiap kali terdengar desingan masuk peron, kamu tahu kalau...
```

- **Uji Sambungan Loop Harfiah:** *"...Jadi setiap kali terdengar desingan masuk peron, kamu tahu kalau → rem ka-er-el menghasilkan listrik baru."* (**100% gramatikal**)
- **Visual CTA Card (2–3 dtk akhir, fade-out ≥ 0,18s sebelum seam):** `Anak KRL lintas mana nih? Baru tahu soal bunyi desing ini? ↓`
- **Jangkar Cue Visual (`@kata`):** Follow-cam rendah roda & bogie KRL mengerem masuk peron stasiun Jabodetabek + visual gelombang akustik desing VVVF/chopper di Frame 0; Diegetic X-Ray motor traksi berbalik arah panah arus (kinetik → listrik) di `@generator`; Vacuum `85 ms` sesudah `@balik` → Hitstop pulsa cahaya emas melesat naik lewat pantograf menyusuri kabel aliran atas `1.500 V DC` mendorong KRL kedua → kamera menyapu cepat ke roda bogie kereta masuk peron identik Frame 0 saat `@kalau`; `/graph` hemat energi `15%–30%` di `@tiga`.
- **Highlight Caption:** `REM JADI LISTRIK!` (`#FFD147`), `BUKAN KAMPAS BIASA` (`#38E8FF`), `MOTOR → GENERATOR` (`#FFD147`), `KABEL 1.500 VOLT` (`#38E8FF`), `DORONG KRL LAIN!` (`#FFD147`), `HEMAT 15–30%!` (`#38E8FF`), `DESINGAN PERON...` (`#FFD147`).
- **Kata Kunci Wajib Lolos Whisper:** `rem`, `listrik`, `desing`, `mengerem`, `stasiun`, `motor`, `kereta`, `roda`, `generator`, `seribu lima ratus`, `volt`, `tiga puluh`, `persen`, `peron`.

---

## LAMPIRAN TEKNIS — SKEMA TUNGGAL `config/words_ref.json` (`v2` + Metadata Infinite Loop)

Seluruh episode baru maupun remaster Hari 1–7 memakai skema kanonik berikut agar `sync-vo.py`, `tts-whisper.py`, dan `loop-seam-qa.mjs` berjalan otomatis lintas episode:

```json
{
  "schema": "short-studio.words_ref.v2",
  "episodeId": "hari-08-jakarta-tenggelam",
  "sourceAudio": "audio/vo_timed.wav",
  "stretchFactor": 1.0,
  "loop": {
    "enabled": true,
    "type": "spatial_return",
    "ghostHeadSpliced": true,
    "leadSilenceSec": 0.02,
    "tailSilenceSec": 0.035,
    "seamSilenceSec": 0.055,
    "ctaCardText": "Di daerahmu masih pakai sumur bor atau full perpipaan? ↓",
    "ctaFadeOutBeforeEndSec": 0.22
  },
  "sfxPocket": {
    "anchorWord": "disedot",
    "start": 18.42,
    "vacuumEnd": 18.51,
    "end": 18.87,
    "label": "aquifer_compaction_drop"
  },
  "beats": [
    {
      "id": 1,
      "start": 0.02,
      "end": 1.92,
      "tokens": [
        { "text": "JAKARTA TENGGELAM", "color": "white" },
        { "text": "BUKAN LAUT!", "color": "red" }
      ]
    }
  ],
  "words": [
    { "word": "Jakarta", "start": 0.02, "end": 0.40, "rmsOnsetVerified": true }
  ]
}
```
