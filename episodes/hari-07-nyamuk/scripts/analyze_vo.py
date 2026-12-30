import json
import subprocess
import wave
from pathlib import Path
import numpy as np

EP_ROOT = Path(__file__).resolve().parent.parent
WS_ROOT = EP_ROOT.parent.parent
VO_RAW = WS_ROOT / "episodes" / "vo-hari-07-nyamuk.wav"
OUT_DIR = EP_ROOT / "audio"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def load_wav_f32(path: Path):
    with wave.open(str(path), "rb") as w:
        sr = w.getframerate()
        ch = w.getnchannels()
        sw = w.getsampwidth()
        n = w.getnframes()
        raw = w.readframes(n)
    assert sw == 2, f"Expected 16-bit PCM, got {sw * 8}-bit"
    arr = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    if ch > 1:
        arr = arr.reshape(-1, ch).mean(axis=1)
    return arr, sr, n / float(sr)


def load_16k(path: Path) -> np.ndarray:
    proc = subprocess.run(
        [
            "ffmpeg", "-v", "error",
            "-i", str(path),
            "-f", "f32le", "-acodec", "pcm_f32le",
            "-ac", "1", "-ar", "16000", "pipe:1",
        ],
        capture_output=True,
        check=True,
    )
    return np.frombuffer(proc.stdout, dtype=np.float32).copy()


def analyze_pauses(arr: np.ndarray, sr: int, thresh_db: float, min_dur: float = 0.12):
    win = int(sr * 0.01)  # 10 ms
    nwin = len(arr) // win
    frames = arr[: nwin * win].reshape(nwin, win)
    rms = np.sqrt(np.mean(frames ** 2, axis=1))
    peak = np.max(np.abs(frames), axis=1)
    db = 20.0 * np.log10(np.maximum(rms, 1e-7))
    pdb = 20.0 * np.log10(np.maximum(peak, 1e-7))

    pauses = []
    i = 0
    while i < nwin:
        if db[i] < thresh_db:
            j = i
            while j < nwin and db[j] < thresh_db:
                j += 1
            dur = (j - i) * 0.01
            if dur >= min_dur:
                min_pk = float(np.min(pdb[i:j]))
                max_pk = float(np.max(pdb[i:j]))
                pauses.append({
                    "start": round(i * 0.01, 3),
                    "end": round(j * 0.01, 3),
                    "dur": round(dur, 3),
                    "max_rms_db": round(float(np.max(db[i:j])), 1),
                    "max_peak_db": round(max_pk, 1),
                    "min_peak_db": round(min_pk, 1),
                })
            i = j
        else:
            i += 1
    return pauses, db, pdb


def main():
    arr, sr, dur = load_wav_f32(VO_RAW)
    print(f"RAW VO: {VO_RAW.name} | sr={sr} Hz | dur={dur:.4f}s | peak={20*np.log10(np.max(np.abs(arr))+1e-9):.2f} dBFS | rms={20*np.log10(np.sqrt(np.mean(arr**2))+1e-9):.2f} dBFS")

    for th in [-65.0, -50.0, -42.0]:
        pauses, _, _ = analyze_pauses(arr, sr, th, min_dur=0.14)
        print(f"\nPauses below {th:.0f} dB RMS (>=0.14s):")
        for p in pauses:
            print(f"  {p['start']:6.3f} -> {p['end']:6.3f} ({p['dur']:.3f}s) maxRMS={p['max_rms_db']:.1f}dB maxPeak={p['max_peak_db']:.1f}dB")

    # Find exact digital silence bounds (-90 dB peak)
    _, db, pdb = analyze_pauses(arr, sr, -90.0)
    active42 = np.where(db > -42.0)[0]
    active60 = np.where(db > -60.0)[0]
    print(f"\nEnergy bounds > -60 dB RMS: {active60[0]*0.01:.3f}s -> {(active60[-1]+1)*0.01:.3f}s")
    print(f"Energy bounds > -42 dB RMS: {active42[0]*0.01:.3f}s -> {(active42[-1]+1)*0.01:.3f}s")

    # Save raw whisper transcription
    from faster_whisper import WhisperModel
    audio16 = load_16k(VO_RAW)
    model = WhisperModel("small", device="cpu", compute_type="int8")
    segments, info = model.transcribe(audio16, language="id", word_timestamps=True, vad_filter=False)
    words = []
    segs = []
    for s in segments:
        segs.append({"start": round(float(s.start), 3), "end": round(float(s.end), 3), "text": s.text.strip()})
        if s.words:
            for w in s.words:
                words.append({"start": round(float(w.start), 3), "end": round(float(w.end), 3), "word": w.word.strip(), "prob": round(float(w.probability), 3)})

    full = " ".join(s["text"] for s in segs)
    print(f"\nWHISPER RAW (small, id, lang_prob={info.language_probability:.3f}):")
    print(" ", full)
    print("\nSEGMENTS:")
    for s in segs:
        print(f"  [{s['start']:6.3f} - {s['end']:6.3f}] {s['text']}")
    print("\nWORDS:")
    for i, w in enumerate(words):
        print(f"  {i:02d}: {w['start']:6.3f} - {w['end']:6.3f} (p={w['prob']:.2f}) {w['word']}")

    out = {
        "raw_duration": round(dur, 4),
        "raw_sr": sr,
        "transcript": full,
        "segments": segs,
        "words": words,
    }
    (OUT_DIR / "vo_raw_whisper.json").write_text(json.dumps(out, indent=2, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    main()
