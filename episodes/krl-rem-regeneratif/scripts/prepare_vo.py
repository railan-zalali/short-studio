import json
import math
import os
import wave
import numpy as np

EP_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
VO_IN = os.path.abspath(os.path.join(EP_ROOT, "..", "vo-baru-krl-rem-regeneratif.wav"))
AUDIO_DIR = os.path.join(EP_ROOT, "audio")
CFG_DIR = os.path.join(EP_ROOT, "config")
os.makedirs(AUDIO_DIR, exist_ok=True)
os.makedirs(CFG_DIR, exist_ok=True)

FPS = 30
TOTAL_FRAMES = 867  # 28.900000 s exact!
EXACT_DUR = TOTAL_FRAMES / FPS
TRIM_START = 0.040  # keeps 20 ms lead before -38dB onset at 0.06s

with wave.open(VO_IN, "rb") as wf:
    sr = wf.getframerate()
    n_ch = wf.getnchannels()
    raw = wf.readframes(wf.getnframes())

pcm = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
if n_ch > 1:
    pcm = pcm.reshape(-1, n_ch).mean(axis=1)

# Trim head 40ms (zero stretch: 1.00x!) and exact-lock to EXACT_DUR
s0 = int(round(TRIM_START * sr))
target_len = int(round(EXACT_DUR * sr))
trimmed = pcm[s0:]
if len(trimmed) < target_len:
    out = np.pad(trimmed, (0, target_len - len(trimmed)), mode="constant")
else:
    out = trimmed[:target_len].copy()

# Gentle micro-fade zero-crossing 6ms in, 10ms out
fi = int(0.006 * sr)
fo = int(0.010 * sr)
out[:fi] *= 0.5 * (1.0 - np.cos(np.pi * np.arange(fi) / fi))
out[-fo:] *= 0.5 * (1.0 + np.cos(np.pi * np.arange(fo) / fo))

vo_out = os.path.join(AUDIO_DIR, "vo_timed.wav")
with wave.open(vo_out, "wb") as wf:
    wf.setnchannels(1)
    wf.setsampwidth(2)
    wf.setframerate(sr)
    pcm16 = np.clip(np.round(out * 32767.0), -32768, 32767).astype(np.int16)
    wf.writeframes(pcm16.tobytes())

# Measure actual lead/tail silence on vo_timed.wav
win = int(sr * 0.01)
n_win = len(out) // win
rms = np.sqrt(np.mean(out[: n_win * win].reshape(n_win, win) ** 2, axis=1))
db = 20.0 * np.log10(np.maximum(rms, 1e-7))
first_act = int(np.argmax(db > -40.0))
last_act = len(db) - 1 - int(np.argmax(db[::-1] > -40.0))
lead_ms = first_act * 10
tail_ms = (len(db) - 1 - last_act) * 10
print(f"vo_timed.wav: dur={len(out)/sr:.6f}s, sr={sr}, stretch=1.00x")
print(f"  lead={lead_ms}ms, tail={tail_ms}ms, vo_seam={lead_ms+tail_ms}ms (<=60ms goal)")

# Load raw whisper words & shift by -TRIM_START
with open(os.path.join(AUDIO_DIR, "vo_whisper_raw.json"), "r", encoding="utf-8") as f:
    raw_w = json.load(f)

words = []
for w in raw_w["words"]:
    t_start = max(0.0, round(w["whisper_start"] - TRIM_START, 3))
    t_onset = max(0.0, round(w["onset_rms"] - TRIM_START, 3))
    t_end = min(EXACT_DUR, round(w["whisper_end"] - TRIM_START, 3))
    # Use RMS onset when valid and close to whisper start (<=80ms)
    sync_t = t_onset if abs(t_onset - t_start) <= 0.085 else t_start
    words.append({
        "word": w["word"],
        "start": sync_t,
        "whisperStart": t_start,
        "end": t_end,
        "rmsOnsetVerified": abs(t_onset - t_start) <= 0.085,
        "prob": w["prob"],
    })

# Ensure strictly snapped start/end from actual words
# Helper to fetch word start/end by index
def ws(i): return words[i]["start"]
def we(i): return words[i]["end"]

# Manual check of word indices from analyze_vo output:
# 0:Rem 1:KRL 2:menghasilkan 3:listrik 4:baru.
# 5:Pernah 6:dengar 7:suara 8:desing 9:melengking 10:saat 11:KRL 12:mengerem 13:masuk 14:stasiun?
# 15:Itu 16:bukan 17:sekadar 18:gesekan 19:kampas 20:rem 21:biasa,
# 22:melainkan 23:motor 24:traksi 25:kereta 26:yang 27:membalik 28:cara 29:kerjanya.
# 30:Saat 31:melambat, 32:gerak 33:roda 34:ratusan 35:ton 36:memutar 37:motor 38:menjadi 39:generator.
# 40:Energi 41:listriknya 42:langsung 43:dikirim 44:balik,
# 45:lewat 46:kabel 47:atas 48:seribu 49:lima 50:ratus 51:volt 52:buat 53:mendorong 54:KRL 55:lain,
# 56:menghemat 57:listrik 58:hingga 59:tiga 60:puluh 61:persen.
# 62:Jadi 63:setiap 64:kali 65:terdengar 66:desingan 67:masuk 68:peron, 69:kamu 70:tahu 71:kalau...

# Define clean 1-3 word captions anchored tightly to spoken words (±0.06s)!
# Fade-out ends at 28.66s (0.24s before loop seam 28.90s!)
captions = [
    {"start": ws(0),  "end": ws(2) - 0.02,  "tokens": [{"text": "REM KRL", "color": "gold"}]},
    {"start": ws(2),  "end": ws(3) - 0.02,  "tokens": [{"text": "MENGHASILKAN", "color": "white"}]},
    {"start": ws(3),  "end": we(4) + 0.24,  "tokens": [{"text": "LISTRIK BARU!", "color": "cyan"}]},

    {"start": ws(5),  "end": ws(8) - 0.02,  "tokens": [{"text": "PERNAH DENGAR", "color": "white"}]},
    {"start": ws(8),  "end": ws(10) - 0.02, "tokens": [{"text": "DESING MELENGKING", "color": "gold"}]},
    {"start": ws(10), "end": ws(12) - 0.02, "tokens": [{"text": "SAAT KRL", "color": "white"}]},
    {"start": ws(12), "end": we(14) + 0.08, "tokens": [{"text": "MENGEREM STASIUN?", "color": "cyan"}]},

    {"start": ws(15), "end": ws(17) - 0.02, "tokens": [{"text": "ITU BUKAN", "color": "white"}]},
    {"start": ws(18), "end": ws(20) - 0.02, "tokens": [{"text": "GESEKAN KAMPAS", "color": "red"}]},
    {"start": ws(20), "end": we(21) + 0.14, "tokens": [{"text": "REM BIASA!", "color": "red"}]},

    {"start": ws(22), "end": ws(25) - 0.02, "tokens": [{"text": "MOTOR TRAKSI", "color": "gold"}]},
    {"start": ws(25), "end": ws(27) - 0.02, "tokens": [{"text": "KERETA YANG", "color": "white"}]},
    {"start": ws(27), "end": we(29) + 0.18, "tokens": [{"text": "MEMBALIK KERJANYA", "color": "cyan"}]},

    {"start": ws(30), "end": ws(32) - 0.02, "tokens": [{"text": "SAAT MELAMBAT", "color": "white"}]},
    {"start": ws(32), "end": ws(36) - 0.02, "tokens": [{"text": "RODA RATUSAN TON", "color": "gold"}]},
    {"start": ws(36), "end": ws(38) - 0.02, "tokens": [{"text": "MEMUTAR MOTOR", "color": "white"}]},
    {"start": ws(38), "end": we(39) + 0.22, "tokens": [{"text": "JADI GENERATOR!", "color": "gold"}]},

    {"start": ws(40), "end": ws(42) - 0.02, "tokens": [{"text": "ENERGI LISTRIK", "color": "gold"}]},
    {"start": ws(42), "end": we(44) + 0.02, "tokens": [{"text": "DIKIRIM BALIK!", "color": "cyan"}]},

    {"start": 19.34,  "end": ws(48) - 0.02, "tokens": [{"text": "KABEL ATAS", "color": "white"}]},
    {"start": ws(48), "end": ws(52) - 0.02, "tokens": [{"text": "1.500 VOLT DC", "color": "cyan"}]},
    {"start": ws(52), "end": ws(54) - 0.02, "tokens": [{"text": "DORONG", "color": "white"}]},
    {"start": ws(54), "end": we(55) + 0.12, "tokens": [{"text": "KRL LAIN!", "color": "gold"}]},

    {"start": ws(56), "end": ws(59) - 0.02, "tokens": [{"text": "HEMAT LISTRIK", "color": "white"}]},
    {"start": ws(59), "end": we(61) + 0.16, "tokens": [{"text": "HINGGA 30%!", "color": "cyan"}]},

    {"start": ws(62), "end": ws(65) - 0.02, "tokens": [{"text": "SETIAP KALI", "color": "white"}]},
    {"start": ws(65), "end": ws(68) - 0.02, "tokens": [{"text": "DESINGAN", "color": "gold"}]},
    {"start": ws(68), "end": ws(69) - 0.02, "tokens": [{"text": "MASUK PERON", "color": "white"}]},
    {"start": ws(69), "end": 28.64,         "tokens": [{"text": "KAMU TAHU KALAU...", "color": "gold"}]},
]

# Verify word-count <= 3 per caption & monotonic non-overlapping
for i, c in enumerate(captions):
    c["start"] = round(c["start"], 3)
    c["end"] = round(min(28.64, c["end"]), 3)
    txt = " ".join(t["text"] for t in c["tokens"])
    wc = len(txt.split())
    if wc > 3:
        print(f"WARNING caption {i} has {wc} words: {txt}")
    if i > 0 and c["start"] < captions[i - 1]["end"]:
        captions[i - 1]["end"] = round(c["start"] - 0.01, 3)

# Ensure Beat 1 start == 0.02s for instant visual readability
captions[0]["start"] = 0.02

words_ref = {
    "schema": "short-studio.words_ref.v2",
    "episodeId": "krl-rem-regeneratif",
    "sourceAudio": "audio/vo_timed.wav",
    "stretchFactor": 1.0,
    "loop": {
        "enabled": True,
        "type": "motion_match_cut",
        "ghostHeadSpliced": False,
        "leadSilenceSec": round(lead_ms / 1000.0, 3),
        "tailSilenceSec": round(tail_ms / 1000.0, 3),
        "seamSilenceSec": round((lead_ms + tail_ms) / 1000.0, 3),
        "ctaCardText": "Anak KRL lintas mana nih? Baru tahu soal bunyi desing ini? ↓",
        "ctaFadeOutBeforeEndSec": 0.24,
    },
    "sfxPocket": {
        "anchorWord": "balik",
        "start": 18.89,
        "vacuumStart": 18.90,
        "vacuumEnd": 19.00,
        "impactAt": 19.00,
        "end": 19.36,
        "label": "catenary_1500v_surge",
    },
    "captions": captions,
    "words": words,
}

with open(os.path.join(CFG_DIR, "words_ref.json"), "w", encoding="utf-8") as f:
    json.dump(words_ref, f, ensure_ascii=False, indent=2)

config = {
    "episodeId": "krl-rem-regeneratif",
    "title": "Rem KRL Menghasilkan Listrik Baru (Pengereman Regeneratif 1.500 V DC)",
    "video": {
        "width": 1080,
        "height": 1920,
        "fps": FPS,
        "duration": EXACT_DUR,
        "totalFrames": TOTAL_FRAMES,
    },
    "safeArea": {
        "left": 0.06,
        "right": 0.84,
        "top": 0.14,
        "bottom": 0.78,
    },
    "audio": {
        "sampleRate": 48000,
        "targetLufs": -14.0,
        "truePeakDb": -1.8,
        "vacuums": [
            {"id": "vac_hero_1500v", "start": 18.90, "end": 19.00, "depth": 0.96, "label": "Pre-1500V surge vacuum"}
        ],
    },
    "shots": [
        {"id": "s01_hook_bogie",     "start": 0.00,  "end": 2.58,  "label": "Hook Follow-Cam Bogie"},
        {"id": "s02_desing_panto",   "start": 2.58,  "end": 6.24,  "label": "ECU Pantograf & Desing"},
        {"id": "s03_kampas_myth",    "start": 6.24,  "end": 9.38,  "label": "Bukan Kampas Biasa"},
        {"id": "s04_xray_motor",     "start": 9.38,  "end": 13.10, "label": "Diegetic X-Ray Motor"},
        {"id": "s05_generator_mass", "start": 13.10, "end": 17.24, "label": "Generator Ratusan Ton"},
        {"id": "s06_busbar_climb",   "start": 17.24, "end": 19.00, "label": "Energi Naik + Vacuum"},
        {"id": "s07_hero_1500v",     "start": 19.00, "end": 22.88, "label": "Hero Impact 1.500V DC"},
        {"id": "s08_graph_savings",  "start": 22.88, "end": 25.24, "label": "Editorial Graph Hemat 30%"},
        {"id": "s09_loop_return",    "start": 25.24, "end": EXACT_DUR, "label": "Motion Match-Cut Loop"},
    ],
    "facts": {
        "catenaryVoltageDC": 1500,
        "energySavingsRangePct": [15, 30],
        "typicalTrainsetMassTons": "250–300+",
    },
    "loop": {
        "type": "motion_match_cut",
        "ctaStart": 25.35,
        "ctaEnd": 28.64,
        "fadeOutBeforeEndSec": 0.26,
    },
}

with open(os.path.join(CFG_DIR, "config.json"), "w", encoding="utf-8") as f:
    json.dump(config, f, ensure_ascii=False, indent=2)

print(f"Wrote {len(captions)} captions, {len(words)} words, {len(config['shots'])} shots.")
for c in captions:
    print(f"  {c['start']:6.3f}-{c['end']:6.3f}: {' '.join(t['text'] for t in c['tokens'])}")
