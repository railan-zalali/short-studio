# AUDIT SUTRADARA SENIOR — `RENCANA-14-HARI.md` & `SCRIPT-VO-14-HARI.md` (v1 → v2)

- **Tanggal Audit:** 30 Desember 2026
- **Objek Audit:** `docs/RENCANA-14-HARI.md` (v1) & `docs/SCRIPT-VO-14-HARI.md` (v1), disilangkan terhadap data produksi aktual `episodes/hari-01..07` dan standar `AGENTS.md`.
- **Tujuan Dokumen:** Rekam jejak permanen seluruh temuan lapangan, kelebihan, 12 kelemahan kritis (K1–K12), koreksi fakta ilmiah bersumber primer, serta keputusan kreatif pemilik channel yang menjadi dasar revisi v2.

---

## 1. Data Lapangan Repo (Realitas Produksi Hari 1–7 vs Klaim Dokumen v1)

Pengukuran langsung lewat `ffprobe` pada berkas WAV VO dan MP4 hasil render di `episodes/` menunjukkan celah sistematis antara asumsi kertas v1 dan realitas produksi:

| Episode | Klaim v1 (Durasi & Kata) | VO WAV Nyata (`ffprobe`) | MP4 Final Nyata | Laju Bicara Efektif | Skor QA (`LAPORAN.md`) |
|---|---|---:|---:|---:|---|
| Hari 1 — Layar HP | `~26,5 dtk`, 77 kata | `30,49 dtk` | `27,80 dtk` (VO) | `~2,52 kata/dtk` | `8,56 / 10` |
| Hari 2 — Planet Bumi–Bulan | `~26,8 dtk`, 78 kata | `34,17 dtk` | `34,20 dtk` (VO) | `~2,12 kata/dtk` | `8,90 / 10` *(pacing 8,1)* |
| Hari 3 — Nasi Goreng Tek-Tek | `~27,5 dtk`, 79 kata | `35,78 dtk` | `35,30 dtk` (VO) | `~2,21 kata/dtk` | `8,04 / 10` *(visual 7,83)* |
| Hari 4 — Aspal Gerimis | `~27,0 dtk`, 78 kata | `32,51 dtk` | `32,20 dtk` | `~2,40 kata/dtk` | `9,21 / 10` |
| Hari 5 — Charge HP | `~27,5 dtk`, 82 kata | `33,01 dtk` | `32,20 dtk` | `~2,48 kata/dtk` | `8,31 / 10` |
| Hari 6 — Bali–Lombok | `~26,5 dtk`, 78 kata | `32,89 dtk` | `31,70 dtk` | `~2,37 kata/dtk` | `8,00 / 10` *(tepat di ambang)* |
| Hari 7 — Nyamuk | `~28,5 dtk`, 81 kata | `31,77 dtk` | `31,60 dtk` | `~2,55 kata/dtk` | `8,76 / 10` |
| **Rata-rata Hari 1–7** | **`~27,2 dtk`, 79 kata** | **`32,95 dtk`** | **`32,14 dtk`** | **`~2,35 kata/dtk`** | **`8,54 / 10` *(self-graded)*** |

**Temuan Inti:** Laju bicara natural Gemini TTS (voice `Puck`) adalah **`~2,35 kata/detik`** (rentang `2,12–2,55`), **bukan** `2,8–3,0 kata/detik` seperti asumsi v1. Akibatnya, seluruh timestamp detik absolut di tabel beat v1 (seperti `"Vacuum 14,80–14,895 s"`) pasti meleset begitu VO direkam.

---

## 2. Kelebihan v1 (Fondasi Studio yang Dipertahankan)

1. **Gerbang QA Terukur & Objektif:** Safe-area DOM diuji per frame (`L≥6% R≤84% T≥14% B≤78%`), loudness diukur 2-pass (`-14 LUFS`, `TP ≤ -1,5 dBTP`), vacuum beat terverifikasi via `volumedetect`, dan artikulasi dicek dengan `faster-whisper`.
2. **Struktur VO 5-Beat + `SFX_POCKET`:** Desain naskah yang memutus kalimat tepat di puncak ketegangan agar SFX benturan bernapas di jeda antar-beat adalah pendekatan *sound-first* yang sangat kuat.
3. **Kamus Fonetik TTS ↔ Caption & Daftar Kata Kunci Whisper:** Memisahkan ejaan baca (`ha-pe`, `mikro-nyuton`) dari teks layar (`HP`, `µN`) menekan kesalahan pelafalan sekaligus menjaga estetika caption.
4. **Pemilihan Topik Berakar Lokal yang Kuat:** Aspal Gerimis, Nasi Goreng Tek-Tek, Charge HP, Kalimantan, dan Bali–Lombok memiliki relevansi tinggi dengan pengalaman keseharian audiens Indonesia.
5. **Disiplin Koreksi Data Nyata:** Tim sudah membuktikan kesiapan mengoreksi kesalahan matematika/sains sebelum rilis (koreksi diameter planet NASA Hari 2 dari `367.940 km` ke `380.010 km`).
6. **Kerangka Keputusan Metrik (*Scale / Pivot / Kill*):** Ambang numerik jelas untuk `Viewed vs Swiped Away`, `APV`, `Comments/1k`, dan `Shares/1k`.
7. **Identitas Visual & Audio Konsisten:** Palet semantik terkunci (`#FFFFFF`, `#FFD147`, `#FF4B4B`, `#38E8FF`), *sonic watermark* vacuum drop, dan aturan infografik diegetik 3D.

---

## 3. Dua Belas Kelemahan Kritis v1 (K1–K12) & Solusi v2

| Kode | Kelemahan Kritis di v1 | Dampak terhadap Retensi / Produksi | Solusi di v2 |
|---|---|---|---|
| **K1** | **Salah kalibrasi durasi** (hitung `÷ 2,9`, padahal nyata `÷ 2,35`). | Setiap video melar 4–8 detik dari rencana; semua *blocking* waktu bergeser. | Kalibrasi resmi dikunci ke **`2,35 kata/detik`**. Target naskah **68–80 kata** (`≈ 29–34 dtk`), cocok untuk Shorts/Reels. |
| **K2** | **Hook melanggar batas `≤ 1,8 dtk` buatan sendiri** (Beat 1 berisi 12–19 kata = 5–8 detik!). | Penonton keburu *swipe away* sebelum konflik selesai diucapkan. | Terapkan **Split Hook**: Beat 1 wajib **3–5 kata** (`≤ 2,0 dtk`), penjelasannya masuk ke Beat 2. |
| **K3** | **Terlalu banyak angka panjang diucapkan lisan** (4–5 frasa angka per naskah). | Lisan jadi padat, rawan salah baca TTS/Whisper, dan membuat otak penonton lelah. | Maksimal **2 frasa angka lisan** (dibulatkan natural); angka presisi tampil di caption & `/graph`. |
| **K4** | **Timestamp visual dikunci sebelum VO ada** (detik absolut di tabel beat). | Pemborosan kerja; seluruh *cue* harus dihitung ulang setelah WAV masuk. | Ganti kolom detik absolut dengan **Word-Anchored Cue** (`@kata`) + proporsi `%`. Alur wajib: *VO → Whisper → Cue → Render*. |
| **K5** | **Duplikasi & *drift* antar-dokumen** (teks Hook & CTA di `RENCANA` berbeda dari `SCRIPT-VO`). | Sumber kebenaran ganda menyebabkan caption tidak cocok dengan suara. | `SCRIPT-VO-14-HARI.md` menjadi **satu-satunya sumber kata lisan**. `RENCANA` hanya merujuk `#Script` dan tujuan visualnya. |
| **K6** | **Risiko ketidakakuratan ilmiah/sejarah** di 8 titik (lihat §4 di bawah). | Komentar koreksi pedas merusak otoritas channel sains. | Seluruh 8 titik diverifikasi ke sumber primer & diperbaiki di naskah + paket deskripsi bersumber. |
| **K7** | **Kejenuhan topik global** (Semut Microwave, Beton Romawi, Tibet, Kabel Laut sudah viral berkali-kali termasuk versi dubbing). | Penonton merasa *"udah pernah lihat"* lalu *swipe* di detik pertama. | 3 topik diganti ke topik lokal baru (**Jakarta Tenggelam**, **Tabung LPG 3 kg**, **KRL Regeneratif**); Kabel Laut diberi jangkar **SKKL / Palapa Ring**. |
| **K8** | **CTA monoton & sebagian bukan debat sungguhan** (9/14 pakai *"kamu tim A atau B?"*; pilihan *"kabin selamat vs bodi mulus"* jawabannya sudah jelas). | Penonton enggan komentar karena pertanyaannya terasa template. | Variasikan ke 5 pola CTA: pengakuan (*confession*), pengalaman nyata, tebak/uji lokal, dilema sungguhan (maks 4 ep), dan *seamless loop*. |
| **K9** | **Tata bahasa *Seamless Loop* patah** (#08 *"…makanya…" → "…tapi kenapa…"*; #09 *"…melahirkan…" → "…ternyata lahir…"*). | Transisi loop terdengar janggal saat video berputar ulang. | Setiap *Seamless Loop* diuji sambungan harfiah `akhir Beat 5 + awal Beat 1` agar 100% gramatikal. |
| **K10** | **Skor viral palsu-presisi & skor QA *self-graded*** (rentang 8,78–9,35; "Kemudahan Produksi" ikut menghitung viralitas; Hari 3 = 8,04 & Hari 6 = 8,00). | Menciptakan rasa aman semu sebelum teruji di audiens nyata. | Ganti skor viral dengan **Hipotesis Teruji per Episode**; tambahkan aturan reviewer terpisah + uji tonton 5–10 orang nyata. |
| **K11** | **Dokumen monolit 109 KB + data repo usang** (menyalin `AGENTS.md`, path `C:\Users\ASUS\...`, klaim `docs/` kosong, Hari 3 belum selesai). | Membebani konteks kerja dan menyesatkan agen/operator baru. | Bab 1.1 cukup tautan ke `AGENTS.md`; Bab 1.2 diganti **Tabel Status Produksi 1–14** yang hidup & akurat. |
| **K12** | **Absennya Paket Upload, Varian Hook A/B, Risk Register, & jadwal evaluasi KPI terlalu cepat (Hari 16).** | Video siap render tapi lambat tayang; algoritma Shorts baru stabil di hari ke-3–7; aturan *Kill 3 ep/pilar* mustahil terpenuhi di Hari 14. | Tambahkan blok **Paket Upload** (judul ≤60 char, deskripsi + sumber, hashtag, *pinned comment*, *cover frame*), *risk register*, dan geser evaluasi KPI ke **Hari 21**. |

### Catatan Teknis Tambahan Produksi VO (Diperbaiki di v2)
- **Single-Take menjadi Mode Utama (Default):** Mode per-beat (5× generate terpisah) berisiko menghasilkan perubahan *timbre* dan *room tone* antar-kalimat. v2 memakai **Single-Take** lalu dipotong bersih di jeda `SFX_POCKET`; mode per-beat tetap tersedia sebagai opsi cadangan bila satu kalimat perlu *retake*.
- **Hapus Tag `<breath>` & `<short pause>`:** Tidak terdokumentasi resmi pada API Gemini TTS dan berisiko dibaca harfiah. Diganti tanda baca alami (`.`, `,`, `—`, `?`).
- **Kunci 1 Suara Utama:** Tetapkan **`Puck`** sebagai suara tunggal seluruh channel (bukan *"Puck atau Orus"*) agar audiens mengenali identitas suara dalam 0,5 detik.
- **Seragamkan `SFX_POCKET ≤ 0,45 dtk`:** Mematuhi batas keheningan maksimum `0,45 dtk` di `AGENTS.md` Bab 5.1 (mengganti nilai `0,50 dtk` di v1).

---

## 4. Audit & Koreksi Fakta Ilmiah Bersumber Primer (K6 + 3 Topik Baru)

| Episode | Klaim v1 / Topik Baru | Temuan Verifikasi Sumber Primer | Keputusan Koreksi v2 |
|---|---|---|---|
| **#01 Aspal Gerimis** | `μ = 0,15–0,30` "mendekati licinnya es" | Studi gesekan perkerasan (FZ Jülich / rekayasa jalan): kering `0,70–0,90`, hujan deras `0,40–0,55`, *first rain* emulsi oli-air turun ke `~0,15–0,30`. Namun es `0,05–0,15`. | Pertahankan `0,15–0,30`, **hapus** perbandingan "seperti es"; tekankan "lebih licin dibanding hujan deras". |
| **#02 Nasi Goreng** | Mengutip Ko & Hu 2020 untuk suhu `>300°C` | Ko & Hu (*J. R. Soc. Interface*, 2020) membahas kinematika lemparan wajan (periode `0,3 dtk`, translasi+rotasi) dan menyebut zona api/wajan restoran bisa ekstrem (hingga `~1.000–1.200°C` di sumber panas) sehingga lemparan cepat mencegah gosong sembari memicu Maillard. | Pisahkan sitasi secara presisi: Ko & Hu (2020) untuk mekanika lemparan `0,3 dtk` + suhu tinggi pemicu Maillard/wok hei; suhu operasional permukaan wajan `>300°C`. |
| **#03 Nyamuk** | "`100.000×` lebih ringan dari jarum medis" | Kong & Wu (2009; *Phys. Rev. E* 2010): gaya tusuk nyamuk rata-rata **`16,5–18 µN`** (rentang `6–38 µN`). Jarum medis standar **`~1–3 N`** (bervariasi menurut *gauge*). | Gunakan istilah kebal koreksi: **"puluhan ribu kali lebih ringan"** di VO, dengan angka terukur `18 µN vs ~1–3 N` di `/graph`. |
| **#06 Kalimantan** | "**Pulau** Kalimantan nol" + "lempeng menunjam lalu **meleleh**" | (1) Di Borneo bagian Malaysia (Sabah) terdapat kerucut vulkanik **Bombalai** yang diperkirakan aktif hingga Pleistosen akhir/Holosen. (2) Secara geologi, lempeng menunjam **melepas air** yang menurunkan titik leleh **mantel di atasnya** (bukan lempengnya langsung meleleh). | Koreksi tegas: **"Kalimantan di Indonesia"** (`0` dari `127` gunung api aktif PVMBG) dan **"lempeng melepas air hingga mantel di atasnya meleleh jadi magma"**. |
| **#09 Tambora → Sepeda** | "Sepeda lahir **gara-gara** Tambora" | Hipotesis H.-E. Lessing (1990-an) **diperdebatkan sejarawan sepeda**: Karl von Drais sudah bereksperimen dengan kereta bertenaga manusia (*Fahrmaschine*) sejak **1813** (sebelum Tambora 1815), namun krisis pakan & kuda 1816 akibat Tambora mendorong kebutuhan mendesak atas *Laufmaschine* 1817. | Ubah sudut menjadi *twist* jujur yang lebih kuat: *"Sering disebut gara-gara Tambora — padahal penemunya sudah mulai 1813, tapi krisis kuda akibat Tambora 1815 bikin sepeda jadi kebutuhan mendesak!"* |
| **#12 Kabel Laut** | "Video **ini barusan** meluncur dari dasar laut" | Trafik YouTube di Indonesia umumnya disajikan dari server lokal **Google Global Cache (GGC)** di ISP/IIX; trafik antarbenua & antarpulau Indonesia mengalir lewat **SKKL & Palapa Ring**. | Ganti klaimnya: *"Bukan cuma internet antarbenua — koneksi antar-pulau di Indonesia pun disambung kabel dasar laut Palapa Ring!"* |
| **#11 BARU — Jakarta Tenggelam** | *(Menggantikan Semut Microwave)* | Riset Geodesi ITB (Dr. Heri Andreas) & BRIN (PS-InSAR): kenaikan muka laut global hanya **`3–5 mm/tahun`** (`0,3–0,5 cm`), sedangkan tanah Jakarta amblas rata-rata **`3,5–10 cm/tahun`** dan hingga **`15–25+ cm/tahun`** di Jakarta Utara — **puluhan kali lebih cepat** akibat penyedotan air tanah berlebihan + pemadatan sedimen aluvial. | Angka lisan dibulatkan: "beberapa milimeter" vs "belasan sentimeter per tahun"; data presisi ITB/BRIN di `/graph` & deskripsi. |
| **#13 BARU — Tabung LPG 3 kg** | *(Menggantikan Beton Romawi)* | **SNI 1452**: tekanan kerja LPG dalam tabung `~8 bar`, uji hidrostatik `31 kg/cm² (~30,4 bar)`, **tekanan pecah minimum `110 kg/cm² (~107,8 bar)`** (>13× tekanan normal). Gas LPG `1,5–2×` lebih berat dari udara → mengendap di lantai ruang tertutup; **zona ledak di udara (`LEL–UEL`) `1,8%–9,5%`**. | Fokus pada *myth-buster*: yang meledak di dapur hampir selalu **awan gas bocor di lantai**, bukan tabungnya yang pecah! Sertakan mikro-disclaimer anti-jemur/BLEVE di sudut aman. |
| **#14 BARU — KRL Regeneratif** | *(Menggantikan Tibet)* | KRL Jabodetabek (termasuk armada JR 205 eks-Jepang) beroperasi di jaringan **`1.500 Volt DC`**. Saat mengerem, motor traksi berbalik jadi generator, mengalirkan listrik kembali ke kabel atas untuk KRL lain di petak yang sama — menghemat **`15%–30%`** energi traksi (studi perkeretaapian DC / KAI Commuter & Tokyo Metro). | Fokus pada fenomena harian jutaan penumpang KRL: suara desing rem = motor berubah jadi pembangkit listrik! |

---

## 5. Keputusan Pemilik Channel (Terkunci untuk Eksekusi v2)

Hasil sesi `/grill-me` (30 Desember 2026):
1. **Durasi Bebas untuk Shorts/Reels:** Target naskah **68–80 kata** (`≈ 29–34 detik` pada laju nyata `2,35 kata/dtk`). Disiplin **Split Hook `≤ 5 kata`** dan **maksimal 2 frasa angka lisan** tetap berlaku penuh demi retensi. `AGENTS.md` tidak diubah.
2. **Ke-14 Naskah Ditulis Ulang Penuh:** Termasuk Hari 1–7, dilengkapi **Brief Remaster** per episode untuk fase rekam VO + render ulang berikutnya.
3. **Bentuk File Pengembangan:** `docs/AUDIT-SUTRADARA.md` (baru) + revisi langsung `docs/RENCANA-14-HARI.md` dan `docs/SCRIPT-VO-14-HARI.md` (riwayat v1 tersimpan aman di Git).
4. **Penggantian 3 Topik Jenuh:**
   - Hari 8 (#11): Semut Microwave → **Jakarta Tenggelam**
   - Hari 12 (#13): Beton Romawi → **Tabung LPG 3 kg**
   - Hari 13 (#14): Pesawat Hindari Tibet → **KRL Pengereman Regeneratif**
   - Hari 11 (#12): Kabel Laut dipertahankan + jangkar **SKKL / Palapa Ring**.
5. **Otomasi Linting VO:** Membuat `scripts/lint-vo.mjs` (tanpa dependensi tambahan) untuk memvalidasi otomatis batas kata (68–80), Split Hook (≤ 5 kata), `SFX_POCKET` (≤ 0,45 dtk), zero tag `<...>`, dan peringatan angka lisan (> 2 frasa).

---

## 6. Upgrade Arsitektur v2 → v3 (Standar 100% True Infinite Loop)

Hasil audit sutradara lanjutan & sesi `/grill-me` (30 Desember 2026) untuk mengubah seluruh 14 episode menjadi **Infinite Loop murni** (detik terakhir menyambung mulus ke detik pertama tanpa terdeteksi):

### 6.1 Lima Celah "Fake Loop" v2 yang Ditutup di v3
1. **Cakupan Loop Parsial (4/14):** Sepuluh episode masih ditutup CTA lisan biasa yang memutus arus rewatch.
2. **Falling Cadence di TTS:** Menulis `...` di ujung Beat 5 tetap membuat Gemini/Edge TTS menjatuhkan nada akhir dan menyisakan jeda `0,10–0,15 dtk`.
3. **Patahan Reverb & Padding AAC:** Buntut reverb/ambience musik terpotong mentah di `t = DURATION` memicu *click/pop*, sementara padding frame AAC bisa menambah jeda mikro di pemutar Shorts/Reels.
4. **Visual Return Statis (`v = 0`) & Flicker Overlay:** Mengembalikan kamera sambil berhenti statis di akhir langsung membongkar titik sambung; caption/CTA yang belum selesai *fade-out* berkedip di `Frame 0`.
5. **Ketiadaan Gerbang QA Seam Otomatis:** Linter belum mengunci kontrak loop 100% dan pipeline belum membuat klip uji sambungan nyata (`tail + head`).

### 6.2 Enam Keputusan Terkunci v3 (Full Loop-Engine Standard)
1. **100% Infinite Loop + Visual CTA Card:** Seluruh 14/14 episode memakai `[BEAT 5 — Loop]` murni secara suara; pertanyaan komentar dipindahkan ke **Visual CTA Card halus di 2–3 dtk terakhir** (*fade-out* `≥ 0,18 dtk` sebelum akhir) + **Pinned Comment**.
2. **Ghost-Head Prosody Splice (`scripts/tts-vo-lib.mjs`):** Saat mensintesis `Part B`, TTS membacakan `Beat 4 + Beat 5 + <teks Beat 1>` agar prosodi kata terakhir Beat 5 menggantung alami, lalu dipotong presisi via Whisper/RMS tepat sebelum onset kata pertama Beat 1 dengan total *seam silence* `lead + tail ≤ 0,06 dtk` (`0,02 + 0,035 = 0,055 dtk`).
3. **Kinetic Loop Matrix (`Frame N-1 → Frame 0`, `v ≠ 0`):** Setiap episode dikunci ke salah satu pola (*Spatial Return*, *Motion Match-Cut*, atau *Diegetic Cycle*) sehingga `Frame N-1` memiliki posisi, arah gerak, dan pencahayaan 1 frame sebelum `Frame 0`.
4. **Circular Wrap-Around Audio & Frame-Locked MP4 (`scripts/loop-audio-utils.mjs`):** Buntut reverb/drone dilipat kembali ke `t = 0` dengan *seam crossfade* bebas klik, dan durasi audio–video dikunci presisi ke `TOTAL_FRAMES / FPS`.
5. **Gerbang QA Loop Otomatis (`scripts/lint-vo.mjs` + `scripts/loop-seam-qa.mjs`):** Linter memvalidasi 14/14 kontrak loop + sambungan harfiah; `loop-seam-qa.mjs` menghasilkan klip uji `qa/loop_seam_test.mp4` (`2,5 dtk terakhir + 2,5 dtk pertama` diulang `2×`) + metrik delta audio & visual.
6. **Standar Resmi Studio (`AGENTS.md`):** Seluruh kontrak di atas dinaikkan ke `AGENTS.md` agar otomatis dipatuhi semua sesi produksi berikutnya.
