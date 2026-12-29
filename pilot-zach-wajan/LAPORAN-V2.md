# LAPORAN REMASTER V2 — "Wajan Game vs Panah 200 km/jam" (`pilot-zach-wajan-v2`)

Remaster penuh V2 dari `pilot-zach-wajan` yang dibangun langsung mematuhi seluruh standar filmmaker & content creator di [`c:\Railan\short-studio\AGENTS.md`](../AGENTS.md). Seluruh file V1 asli (`output\pilot-zach-wajan.mp4`, `audio\vo_source.wav`, `LAPORAN.md`) tetap utuh tidak ditimpa.

## 1. Output Utama V2

- **`output\pilot-zach-wajan-v2.mp4`** — video final remaster V2 (`1080×1920`, `60 fps`, `22,33 dtk`, `15,15 MB`, `-14.1 LUFS`)
- **`output\audio-v2.wav`** — master audio 3 lapis + Pre-Impact Vacuum Beat + VO V2 (`48 kHz` stereo, `22,34 dtk`, `4,09 MB`)
- **`audio\vo_v2_timed.wav`** — VO V2 (`id-ID-ArdiNeural`, kontur prosodi dramatis per beat, `66 kata` = `2,96 kata/dtk`, dead-tail `0,28 dtk`)
- **`audio\vo_v2_words.json`** & **`audio\vo_v2_segments.json`** — timestamp per kata & segmen hasil audit `faster-whisper`
- **`output\stills-v2\`** — 14 PNG keyframe lintas seluruh 7 shot V2
- **`vo-script-v2.txt`** — naskah VO V2 (anti-"Captain Obvious", berangka, twist fisika besi cor getas, ending debat CTA)
- **`scripts\generate-vo-v2.py`** — skrip otomatis pembangkit VO V2 + audit artikulasi Whisper

## 2. Perbandingan Ringkas V1 vs V2

| Dimensi | V1 (`pilot-zach-wajan.mp4`) | V2 (`pilot-zach-wajan-v2.mp4`) |
|---|---|---|
| **Premise & Nilai** | *"Besi tebal kuat, panci tipis tembus"* (terlalu jelas) | Anchor PUBG + `200 km/jam` + `4,5 mm` vs `0,6 mm` (`7,5×`) + twist **besi cor getas → retak halus & tangan terhentak** |
| **Kepadatan & Ending** | 37 kata (`1,85 kata/dtk`), ending *"jangan coba di rumah"* + `1,47 dtk` diam | 66 kata (`2,96 kata/dtk`), ending debat **`KUAT` atau `PECAH?`** + mikro-disclaimer aman + dead-tail **`0,28 dtk`** |
| **Transisi & Ritme** | Ada `dip-to-black` `0,54 dtk` & ~35% layar statis | **Nol `dip-to-black`**, gerak bermakna setiap `≤1,2 dtk`, 7 shot dengan **6 teknik kamera berbeda** |
| **Fisika 3D** | Panah melayang lepas dari tali; pantulan menampar leher; panah berhenti di panci | Nock terkunci `0,000 m` di tali; hitstop `0,10 dtk` + batang melentur; **pantulan rotasi Center of Mass** ke kiri-bawah; panci tipis **tembus penuh & terhempas jatuh dari meja** |
| **Infografik & Dunia** | Blok huruf `L` abstrak melayang di void biru kosong | **Laser slice diegetik membelah 3D wajan & panci asli** di atas meja uji studio bergrid lantai + kaliper `4,5 mm` vs `0,6 mm` |
| **Karakter 3D** | Close-up 3 dtk di siku kapsul & senyum torus beku | Lengan gulung 3/4 menyamarkan sambungan siku, kedip natural, gaze lead, antisipasi ketukan, gerak mengibas tangan terhentak |
| **Audio & VO** | VO datar (`"panah"` terbaca `"panas"` 2×), SFX beep polos | VO berdinamika (`100%` kata kunci terbaca akurat oleh Whisper), **Vacuum Beat `100 ms`**, SFX 3 lapis, `-14,1 LUFS` |
| **Caption** | Putih polos, desync `0,5–0,7 dtk`, menghapus kata `TEBAL` | Highlight warna (`gold`/`red`/`cyan`), sync `±0,03 dtk` ke `vo_v2_words.json`, **81/81 state PASS safe-area** |

## 3. Verifikasi QA Lapisan A (Teknis Otomatis)

| Parameter | Hasil Terverifikasi | Status |
|---|---|---|
| Resolusi & Frame Rate | `1080×1920` (9:16), `60/1 fps` (`1.340` frame), `yuv420p` | PASS |
| Durasi & Bitrate | `22,333 dtk` (`15,15 MB`, `~5,69 Mbps`, `faststart`) | PASS |
| Audio Spec | `aac` stereo `48.000 Hz`, `mean_volume: -16.5 dB` | PASS |
| Loudness (`ebur128`) | Integrated **`-14.1 LUFS`**, True Peak **`-2.0 dBFS`** (`max_volume: -2.1 dB`) | PASS |
| Integritas Decode (`ffmpeg`) | `exit 0` (nol error), `0` console/page error | PASS |
| Safe-Area Caption (`test-safe-area.mjs`) | **`81/81` state caption & mikro-disclaimer PASS** | PASS |
| Audit Whisper pada MP4 Final | **`100%` kata kunci terbaca benar** (`missing=[]`, `panas_bug=False`) | PASS |

## 4. Verifikasi QA Lapisan B (Audit Gerak MP4 & Scorecard 8 Poin)

Diinspeksi langsung dalam gerak pada `output\pilot-zach-wajan-v2.mp4` (`2,6 fps` penuh + `6 fps` pada benturan wajan `11,6–14,1 dtk` & panci tipis `17,2–18,96 dtk`):

| No | Dimensi Audit | Skor V2 | Catatan Inspeksi Gerak |
|---|---|---|---|
| 1 | **Hook (0–2 dtk)** | **8,8 / 10** | Frame 0 langsung tegang (busur terbentang OTS + anchor PUBG), snap release `1,92 dtk` |
| 2 | **Nilai & Twist Naskah** | **9,2 / 10** | `200 km/jam`, `4,5 mm` vs `0,6 mm` (`7,5×`), twist besi cor getas retak + tangan terhentak |
| 3 | **Ritme & Pacing** | **9,0 / 10** | `2,96 kata/dtk`, nol `dip-to-black`, nol dead-air `>1,2 dtk`, dead-tail `0,28 dtk` |
| 4 | **Fisika & Kontinuitas** | **9,1 / 10** | Nock `0,000 m`, hitstop + batang melentur mulus, pantulan CoM ke kiri-bawah, panci tembus & terhempas |
| 5 | **Variasi Kamera & Dunia** | **9,0 / 10** | 6 teknik kamera (OTS, Follow-Cam, 3/4 Medium, Laser Cutaway, Hitstop Push-In, Hero Low-Angle) + grid lantai & meja uji |
| 6 | **Hidupnya Karakter & Prop** | **8,3 / 10** | Lengan gulung 3/4 rapi, kedip natural, gaze lead, recoil + reaksi tangan terhentak, asap tipis di retakan |
| 7 | **Audio, VO & Foley** | **8,8 / 10** | VO jelas 100% Whisper pass, Vacuum Beat `100 ms` terasa nendang, SFX 3 lapis, `-14,1 LUFS` |
| 8 | **Caption & Ending/Loop** | **9,2 / 10** | Sync presisi, kata kunci berwarna lengkap, mikro-disclaimer aman, pill debat `KUAT` vs `PECAH?` |
| — | **RATA-RATA SKOR** | **8,93 / 10** | **LOLOS LAYAK TAYANG** (`≥ 8,0/10`, min `≥ 7`, **NOL Hard Reject**) |

## 5. Perintah Render Ulang V2

```powershell
Set-Location "C:\Railan\short-studio\pilot-zach-wajan"

# 1. Regenerasi VO V2 + audit Whisper (opsional jika naskah berubah)
python scripts/generate-vo-v2.py

# 2. Uji safe-area seluruh 81 state caption & mikro-disclaimer
node scripts/test-safe-area.mjs

# 3. Render ulang video final V2 1080x1920 @ 60 fps (-14 LUFS)
node scripts/render.mjs --fps=60 --format=png --out=pilot-zach-wajan-v2.mp4
```
