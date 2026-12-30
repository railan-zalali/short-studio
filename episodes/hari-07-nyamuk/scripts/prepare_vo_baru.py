# Prepare NEW owner VO for Hari 7 (SCRIPT #03 v3.0 — 100% Infinite Loop) with ZERO time-stretch (1.00x).
# Trims ONLY pure digital silence at lead (0.050s) and tail (28.016667s) so total duration is
# frame-locked to EXACTLY 839 frames @ 30 fps = 27.966667s, leaving seam silence <= 50 ms!
# Preserves ALL internal speech and pauses 100% intact.

import json
import subprocess
import wave
from pathlib import Path
import numpy as np

EP_ROOT = Path(__file__).resolve().parent.parent
WS_ROOT = EP_ROOT.parent.parent
VO_SRC = WS_ROOT / "episodes" / "vo-baru-hari-07-nyamuk.wav"
AUDIO_DIR = EP_ROOT / "audio"
VO_OUT = AUDIO_DIR / "vo_timed_baru.wav"
OUT_JSON = AUDIO_DIR / "vo_baru_words_rms.json"

TARGET_SR = 48000
FPS = 30
TOTAL_FRAMES = 839  # 839 / 30 = 27.966667 s (lead 20ms + tail 27ms = 47ms <= 60ms!)
EXACT_DUR = TOTAL_FRAMES / float(FPS)
TRIM_LEAD = 0.050   # Raw onset > -42 dB is 0.070s -> leaves exact 0.020s lead!
TAIL_END = TRIM_LEAD + EXACT_DUR  # 28.016667s (raw RMS is already -89.3 dB here!)

REQUIRED_KEYWORDS = [
    "nyamuk", "jarum", "meringis", "enam", "pisau", "kulit",
    "sepasang", "bergerigi", "menggergaji", "ringan", "saraf", "gatal",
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
    assert TAIL_END <= src_dur, f"TAIL_END {TAIL_END} > src_dur {src_dur}"
    fc = (
        f"[0:a]atrim=start={TRIM_LEAD:.6f}:end={TAIL_END:.6f},asetpts=PTS-STARTPTS,"
        f"afade=t=in:st=0:d=0.007,afade=t=out:st={EXACT_DUR - 0.008:.6f}:d=0.008,"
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
    print(
        f"VO built: {VO_OUT.name} | src={src_dur:.4f}s | out={out_dur:.6f}s "
        f"({len(arr)} samples, {TOTAL_FRAMES}f@{FPS}) | lead_trim={TRIM_LEAD:.3f}s | stretch=1.00x"
    )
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
    tail_sil = out_dur - last_off
    print(
        f"RMS >-42dB bounds: first={first_on:.3f}s | last={last_off:.3f}s | "
        f"tail={tail_sil:.3f}s | seam={first_on + tail_sil:.3f}s ({(first_on + tail_sil)*1000:.0f} ms)"
    )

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

    words = []
    for idx, rw in enumerate(raw_words):
        st, en = rw["w_start"], rw["w_end"]
        i_st = min(len(db) - 1, max(0, int(round(st / hop))))
        if db[i_st] < -40.0:
            snapped = find_next_onset(db, hop, st, min(en + 0.35, out_dur), thresh=-40.0)
            if snapped < en + 0.25:
                st = snapped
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

    for i in range(1, len(words)):
        if words[i]["start"] < words[i - 1]["start"] + 0.02:
            words[i]["start"] = round(words[i - 1]["start"] + 0.02, 3)

    full = " ".join(s["text"] for s in segs)
    print("\nTRANSCRIPT:", full)
    low = full.lower()
    exact_hits = [k for k in REQUIRED_KEYWORDS if k in low]
    exact_miss = [k for k in REQUIRED_KEYWORDS if k not in low]
    print("Exact substring hits:", exact_hits)
    print("Exact substring misses:", exact_miss)

    print("\nRMS-CORRECTED WORDS:")
    for w in words:
        flag = " <--SNAP" if abs(w["delta_ms"]) >= 25 else ""
        print(
            f"  {w['idx']:02d}: {w['start']:6.3f} - {w['end']:6.3f} "
            f"(raw {w['w_start']:6.3f}, d={w['delta_ms']:+5.0f}ms)  {w['word']}{flag}"
        )

    payload = {
        "source_file": "episodes/vo-baru-hari-07-nyamuk.wav",
        "source_duration": round(src_dur, 4),
        "timed_duration": round(out_dur, 6),
        "total_frames_30fps": TOTAL_FRAMES,
        "trimmed_lead_sec": TRIM_LEAD,
        "tail_end_src_sec": round(TAIL_END, 6),
        "time_stretch": 1.0,
        "speech_first_onset": round(first_on, 3),
        "speech_last_offset": round(last_off, 3),
        "dead_tail_sec": round(tail_sil, 3),
        "seam_silence_sec": round(first_on + tail_sil, 3),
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
