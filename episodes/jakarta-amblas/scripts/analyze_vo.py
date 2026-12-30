import json
import subprocess
import wave
from pathlib import Path
import numpy as np

WORKSPACE_ROOT = Path(__file__).resolve().parent.parent.parent.parent
VO_SRC = WORKSPACE_ROOT / "episodes" / "vo-baru-jakarta-amblas.wav"
OUT_JSON = Path(__file__).resolve().parent.parent / "audio" / "vo_probe.json"

with wave.open(str(VO_SRC), "rb") as w:
    sr = w.getframerate()
    nframes = w.getnframes()
    ch = w.getnchannels()
    data = np.frombuffer(w.readframes(nframes), dtype=np.int16).astype(np.float32) / 32768.0
    if ch > 1:
        data = data.reshape(-1, ch).mean(axis=1)

dur = nframes / float(sr)
win = int(sr * 0.01)
nwin = len(data) // win
rms = np.sqrt(np.mean(data[: nwin * win].reshape(nwin, win) ** 2, axis=1))
db = 20 * np.log10(np.maximum(rms, 1e-7))

active42 = np.where(db > -42.0)[0]
active50 = np.where(db > -50.0)[0]
first42, last42 = active42[0] * 0.01, (active42[-1] + 1) * 0.01
first50, last50 = active50[0] * 0.01, (active50[-1] + 1) * 0.01

print(f"VO_SRC: {VO_SRC.name} sr={sr} ch={ch} dur={dur:.6f}s")
print(f"Active (>-50 dB): {first50:.3f} -> {last50:.3f} (tail={dur-last50:.3f}s)")
print(f"Active (>-42 dB): {first42:.3f} -> {last42:.3f} (tail={dur-last42:.3f}s)")

silences = []
i = 0
while i < nwin:
    if db[i] < -42.0:
        j = i
        while j < nwin and db[j] < -42.0:
            j += 1
        d = (j - i) * 0.01
        if d >= 0.14:
            silences.append((round(i * 0.01, 3), round(j * 0.01, 3), round(d, 3)))
        i = j
    else:
        i += 1
print("Silences >= 0.14s (<-42 dB):")
for a, b, d in silences:
    print(f"  {a:6.3f} -> {b:6.3f} ({d:.3f}s)")

print("\nHead 150ms (10ms dB):")
print([round(float(x), 1) for x in db[:15]])
print("Tail 200ms (10ms dB):")
print([round(float(x), 1) for x in db[-20:]])

# Load 16k audio for faster-whisper
proc = subprocess.run(
    ["ffmpeg", "-v", "error", "-i", str(VO_SRC), "-f", "f32le", "-acodec", "pcm_f32le", "-ac", "1", "-ar", "16000", "pipe:1"],
    capture_output=True, check=True,
)
audio_np = np.frombuffer(proc.stdout, dtype=np.float32).copy()

from faster_whisper import WhisperModel
model = WhisperModel("small", device="cpu", compute_type="int8")

segs, _ = model.transcribe(audio_np, language="id", word_timestamps=True, vad_filter=False)
raw_words = []
parts = []
for s in segs:
    parts.append(s.text.strip())
    if s.words:
        for wd in s.words:
            raw_words.append({
                "start": round(float(wd.start), 3),
                "end": round(float(wd.end), 3),
                "word": wd.word.strip(),
                "prob": round(float(wd.probability), 3),
            })

raw_text = " ".join(parts)
print(f"\nUNBIASED TRANSCRIPT ({len(raw_words)} words):\n  {raw_text}\n")
for idx, wd in enumerate(raw_words):
    print(f"  {idx:02d}: {wd['start']:6.3f} - {wd['end']:6.3f} ({wd['prob']:.2f}) {wd['word']}")

OUT_JSON.write_text(json.dumps({
    "duration": round(dur, 6),
    "first_42": round(first42, 3),
    "last_42": round(last42, 3),
    "silences": silences,
    "transcript": raw_text,
    "words": raw_words,
}, indent=2, ensure_ascii=False), encoding="utf-8")
