import json
import math
import os
import wave
import numpy as np
from faster_whisper import WhisperModel

VO_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "vo-baru-krl-rem-regeneratif.wav"))
OUT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "audio"))
os.makedirs(OUT_DIR, exist_ok=True)

with wave.open(VO_PATH, "rb") as wf:
    sr = wf.getframerate()
    n_ch = wf.getnchannels()
    sampwidth = wf.getsampwidth()
    n_frames = wf.getnframes()
    raw = wf.readframes(n_frames)

assert sampwidth == 2, f"Expected 16-bit PCM, got {sampwidth*8}-bit"
pcm = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
if n_ch > 1:
    pcm = pcm.reshape(-1, n_ch).mean(axis=1)

duration = len(pcm) / sr
print(f"VO: {VO_PATH}")
print(f"sr={sr}, ch={n_ch}, duration={duration:.4f}s, peak={np.max(np.abs(pcm)):.4f}")

# RMS envelope in 10ms bins
win = int(sr * 0.01)
n_win = len(pcm) // win
rms = np.sqrt(np.mean(pcm[: n_win * win].reshape(n_win, win) ** 2, axis=1))
db = 20.0 * np.log10(np.maximum(rms, 1e-7))

# Find silence spans <= -38 dBFS lasting >= 0.12s
thresh = -38.0
pauses = []
in_sil = False
sil_start = 0
for i, val in enumerate(db):
    if val <= thresh and not in_sil:
        in_sil = True
        sil_start = i
    elif val > thresh and in_sil:
        in_sil = False
        dur = (i - sil_start) * 0.01
        if dur >= 0.10:
            pauses.append({"start": round(sil_start * 0.01, 3), "end": round(i * 0.01, 3), "dur": round(dur, 3)})
if in_sil:
    dur = (n_win - sil_start) * 0.01
    if dur >= 0.01:
        pauses.append({"start": round(sil_start * 0.01, 3), "end": round(n_win * 0.01, 3), "dur": round(dur, 3)})

# Leading & trailing silence at -42 dB
first_act = int(np.argmax(db > -42.0)) if np.any(db > -42.0) else 0
last_act = len(db) - 1 - int(np.argmax(db[::-1] > -42.0)) if np.any(db > -42.0) else len(db) - 1
lead_sil = round(first_act * 0.01, 3)
tail_sil = round((len(db) - 1 - last_act) * 0.01, 3)
print(f"lead_sil={lead_sil}s, tail_sil={tail_sil}s, seam_raw={lead_sil + tail_sil:.3f}s")
print("Pauses (>=0.10s @ -38dB):", json.dumps(pauses, ensure_ascii=False))

# Check available faster-whisper model size
model_name = os.environ.get("WHISPER_MODEL", "medium")
try:
    model = WhisperModel(model_name, device="cpu", compute_type="int8")
except Exception as e:
    print(f"Fallback to small model: {e}")
    model_name = "small"
    model = WhisperModel(model_name, device="cpu", compute_type="int8")

# Resample to 16 kHz float32 for faster-whisper directly (avoids PyAV metadata_errors issue)
if sr != 16000:
    ratio = sr / 16000.0
    n16 = int(round(len(pcm) / ratio))
    # Simple anti-aliased downsample for exact integer ratios like 48000->16000
    if sr % 16000 == 0:
        fac = sr // 16000
        trim = (len(pcm) // fac) * fac
        pcm_16k = pcm[:trim].reshape(-1, fac).mean(axis=1).astype(np.float32)
    else:
        pcm_16k = np.interp(np.linspace(0, len(pcm) - 1, n16), np.arange(len(pcm)), pcm).astype(np.float32)
else:
    pcm_16k = pcm.astype(np.float32)

segments, info = model.transcribe(
    pcm_16k,
    language="id",
    word_timestamps=True,
    vad_filter=False,
    beam_size=5,
    initial_prompt="Rem KRL menghasilkan listrik baru. Pernah dengar suara desing melengking saat KRL mengerem masuk stasiun? Itu bukan sekadar gesekan kampas rem biasa, melainkan motor traksi kereta yang membalik cara kerjanya. Saat melambat, gerak roda ratusan ton memutar motor menjadi generator. Energi listriknya langsung dikirim balik lewat kabel atas seribu lima ratus volt buat mendorong KRL lain, menghemat listrik hingga tiga puluh persen. Jadi setiap kali terdengar desingan masuk peron, kamu tahu kalau...",
)

words = []
segs = []
for seg in segments:
    segs.append({"start": round(seg.start, 3), "end": round(seg.end, 3), "text": seg.text.strip()})
    for w in (seg.words or []):
        # Snap word start to nearby RMS onset within [-0.08, +0.06]
        ws = float(w.start)
        we = float(w.end)
        idx0 = max(0, int((ws - 0.08) * 100))
        idx1 = min(n_win - 1, int((ws + 0.06) * 100))
        onset = ws
        # Find sharp rise from local min
        if idx1 > idx0:
            sub = db[idx0 : idx1 + 1]
            # First frame rising above -34 dB after a dip, if whisper landed in silence
            w_idx = min(n_win - 1, max(0, int(ws * 100)))
            if db[w_idx] < -34.0:
                above = np.where(sub > -34.0)[0]
                if len(above) > 0:
                    onset = (idx0 + int(above[0])) * 0.01
        words.append({
            "word": w.word.strip(),
            "whisper_start": round(ws, 3),
            "whisper_end": round(we, 3),
            "onset_rms": round(onset, 3),
            "prob": round(float(w.probability), 3),
        })

# Also transcribe without initial prompt to audit genuine articulation!
segments_blind, _ = model.transcribe(
    pcm_16k,
    language="id",
    word_timestamps=True,
    vad_filter=False,
    beam_size=5,
)
blind_text = " ".join(s.text.strip() for s in segments_blind)
blind_words = []
# re-run isn't needed if we just print text; let's collect text

print("\n=== MODEL:", model_name, "===")
print("PROMPTED FULL TEXT:", " ".join(s["text"] for s in segs))
print("BLIND FULL TEXT   :", blind_text)
print("\nWORDS:")
for i, w in enumerate(words):
    print(f"  {i:02d}: {w['whisper_start']:6.3f}-{w['whisper_end']:6.3f} (rms={w['onset_rms']:6.3f}) p={w['prob']:.2f}  {w['word']}")

out = {
    "vo_path": VO_PATH,
    "sample_rate": sr,
    "channels": n_ch,
    "duration_sec": round(duration, 4),
    "peak": round(float(np.max(np.abs(pcm))), 4),
    "lead_silence_sec": lead_sil,
    "tail_silence_sec": tail_sil,
    "pauses_neg38db": pauses,
    "whisper_model": model_name,
    "blind_transcript": blind_text,
    "segments": segs,
    "words": words,
    "rms_db_10ms": [round(float(x), 1) for x in db],
}
with open(os.path.join(OUT_DIR, "vo_whisper_raw.json"), "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=2)
print("\nSaved vo_whisper_raw.json")
