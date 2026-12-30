# Prepare owner VO for Hari 7 (nyamuk 6 pisau) with ZERO time-stretch (1.00x).
# Trims ONLY leading dead silence (0.000 -> 0.180s), keeps natural internal breath pauses intact,
# preserves 0.28s dead-tail at the end, resamples to 48 kHz mono PCM s16le with gentle 60 Hz HPF,
# runs faster-whisper (small, id, word_timestamps=True), then applies 5ms RMS onset correction.

import json
import subprocess
import wave
from pathlib import Path
import numpy as np

EP_ROOT = Path(__file__).resolve().parent.parent
WS_ROOT = EP_ROOT.parent.parent
VO_SRC = WS_ROOT / "episodes" / "vo-hari-07-nyamuk.wav"
AUDIO_DIR = EP_ROOT / "audio"
VO_OUT = AUDIO_DIR / "vo_timed.wav"
OUT_JSON = AUDIO_DIR / "vo_words_rms.json"

TARGET_SR = 48000
TRIM_LEAD = 0.180  # Leaves 0.050s before speech onset (raw onset 0.230s)
TAIL_END = 31.771  # Raw last active > -42dB is 31.490s -> dead-tail = 0.281s

REQUIRED_KEYWORDS = [
    "jarum", "nyamuk", "enam", "pisau", "kulit",
    "bergerigi", "menggergaji", "lima belas", "seratus ribu",
    "saraf", "gatalnya", "berdengungnya",
]


def load_wav_f32(path: Path):
    with wave.open(str(path), "rb") as w:
        sr = w.getframerate()
        n = w.getnframes()
        raw = w.readframes(n)
    arr = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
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


def build_vo():
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    _, _, src_dur = load_wav_f32(VO_SRC)
    end_t = min(TAIL_END, src_dur)
    seg_dur = end_t - TRIM_LEAD
    fc = (
        f"[0:a]atrim=start={TRIM_LEAD:.4f}:end={end_t:.4f},asetpts=PTS-STARTPTS,"
        f"afade=t=in:st=0:d=0.008,afade=t=out:st={seg_dur - 0.015:.4f}:d=0.015,"
        f"highpass=f=60"
    )
    subprocess.run(
        [
            "ffmpeg", "-y", "-v", "error",
            "-i", str(VO_SRC),
            "-filter_complex", fc,
            "-ar", str(TARGET_SR),
            "-ac", "1",
            "-c:a", "pcm_s16le",
            str(VO_OUT),
        ],
        check=True,
    )
    arr, sr, out_dur = load_wav_f32(VO_OUT)
    print(f"VO built: {VO_OUT.name} | src={src_dur:.4f}s | out={out_dur:.4f}s | trimmed_lead={TRIM_LEAD:.3f}s | stretch=1.00x")
    return arr, sr, src_dur, out_dur


def compute_rms_db(arr: np.ndarray, sr: int, hop_s: float = 0.005):
    win = int(sr * hop_s)
    n = len(arr) // win
    frames = arr[: n * win].reshape(n, win)
    rms = np.sqrt(np.mean(frames ** 2, axis=1))
    db = 20.0 * np.log10(np.maximum(rms, 1e-7))
    return db, hop_s


def find_next_onset(db, hop_s, t_start, t_max, thresh=-40.0):
    i0 = max(0, int(round(t_start / hop_s)))
    i1 = min(len(db), int(round(t_max / hop_s)))
    for i in range(i0, i1):
        if db[i] > thresh:
            return round(i * hop_s, 3)
    return round(t_start, 3)


def find_prev_offset(db, hop_s, t_min, t_end, thresh=-42.0):
    i0 = max(0, int(round(t_min / hop_s)))
    i1 = min(len(db) - 1, int(round(t_end / hop_s)))
    for i in range(i1, i0 - 1, -1):
        if db[i] > thresh:
            return round((i + 1) * hop_s, 3)
    return round(t_end, 3)


def main():
    arr, sr, src_dur, out_dur = build_vo()
    db, hop = compute_rms_db(arr, sr, 0.005)
    active = np.where(db > -42.0)[0]
    first_on = active[0] * hop
    last_off = (active[-1] + 1) * hop
    print(f"RMS >-42dB bounds: first={first_on:.3f}s | last={last_off:.3f}s | dead_tail={out_dur - last_off:.3f}s")

    # Detect pauses >= 0.16s below -42 dB RMS
    pauses = []
    i = 0
    while i < len(db):
        if db[i] < -42.0:
            j = i
            while j < len(db) and db[j] < -42.0:
                j += 1
            d = (j - i) * hop
            if d >= 0.16:
                pauses.append((round(i * hop, 3), round(j * hop, 3), round(d, 3)))
            i = j
        else:
            i += 1
    print("Pauses (<-42dB, >=0.16s):")
    for a, b, d in pauses:
        print(f"  {a:6.3f} -> {b:6.3f} ({d:.3f}s)")

    from faster_whisper import WhisperModel
    audio16 = load_16k(VO_OUT)
    model = WhisperModel("small", device="cpu", compute_type="int8")
    segments, _ = model.transcribe(audio16, language="id", word_timestamps=True, vad_filter=False)

    raw_words = []
    segs = []
    for s in segments:
        segs.append({"start": round(float(s.start), 3), "end": round(float(s.end), 3), "text": s.text.strip()})
        if s.words:
            for w in s.words:
                raw_words.append({
                    "w_start": round(float(w.start), 3),
                    "w_end": round(float(w.end), 3),
                    "word": w.word.strip(),
                    "prob": round(float(w.probability), 3),
                })

    # RMS onset/offset snapping:
    # - Never start a word inside silence before a pause ends!
    # - Never end a word across silence after speech dropped!
    words = []
    for idx, rw in enumerate(raw_words):
        st, en = rw["w_start"], rw["w_end"]
        # If the word start falls inside a silence > 50ms, snap forward to speech onset
        i_st = min(len(db) - 1, max(0, int(round(st / hop))))
        if db[i_st] < -40.0:
            snapped = find_next_onset(db, hop, st, min(en + 0.35, out_dur), thresh=-40.0)
            if snapped < en + 0.25:
                st = snapped
        # Also if there is a major pause overlapping [st, en] at the beginning of a word, snap past it
        for pa, pb, pd in pauses:
            if pd >= 0.16 and st >= pa - 0.08 and st < pb and en > pb + 0.04:
                st = find_next_onset(db, hop, pb - 0.02, en, thresh=-40.0)
            if pd >= 0.16 and en > pa + 0.05 and en <= pb + 0.06 and st < pa - 0.05:
                en = find_prev_offset(db, hop, st, pa + 0.02, thresh=-42.0)
        if en <= st + 0.04:
            en = min(out_dur, st + 0.08)
        words.append({
            "idx": idx,
            "word": rw["word"],
            "w_start": rw["w_start"],
            "w_end": rw["w_end"],
            "start": round(st, 3),
            "end": round(en, 3),
            "delta_ms": round((st - rw["w_start"]) * 1000.0, 1),
            "prob": rw["prob"],
        })

    # Ensure strictly non-overlapping monotonic starts
    for i in range(1, len(words)):
        if words[i]["start"] < words[i - 1]["start"] + 0.02:
            words[i]["start"] = round(words[i - 1]["start"] + 0.02, 3)

    full = " ".join(s["text"] for s in segs)
    print("\nTRANSCRIPT:", full)
    low = full.lower()
    exact_hits = [k for k in REQUIRED_KEYWORDS if k in low]
    exact_miss = [k for k in REQUIRED_KEYWORDS if k not in low]
    print("Exact substring hits:", exact_hits)
    print("Exact substring misses (check spelling/phonetics):", exact_miss)

    print("\nRMS-CORRECTED WORDS:")
    for w in words:
        flag = " <--SNAP" if abs(w["delta_ms"]) >= 25 else ""
        print(f"  {w['idx']:02d}: {w['start']:6.3f} - {w['end']:6.3f} (raw {w['w_start']:6.3f}, d={w['delta_ms']:+5.0f}ms)  {w['word']}{flag}")

    payload = {
        "source_file": "episodes/vo-hari-07-nyamuk.wav",
        "source_duration": round(src_dur, 4),
        "timed_duration": round(out_dur, 4),
        "trimmed_lead_sec": TRIM_LEAD,
        "time_stretch": 1.0,
        "speech_first_onset": round(first_on, 3),
        "speech_last_offset": round(last_off, 3),
        "dead_tail_sec": round(out_dur - last_off, 3),
        "word_count": len(words),
        "words_per_sec": round(len(words) / out_dur, 2),
        "transcript": full,
        "pauses_42db": pauses,
        "segments": segs,
        "words": words,
    }
    OUT_JSON.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\nSaved {OUT_JSON}")


if __name__ == "__main__":
    main()
