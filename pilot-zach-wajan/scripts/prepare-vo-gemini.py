# Prepare Gemini Puck VO for pilot-zach-wajan-v2-gemini WITHOUT modifying any V1/V2 files.
# Strategy:
#   - ZERO time-stretch (1.00x) to preserve 100% natural voice & emotion.
#   - Trim ONLY dead leading/trailing silence and pure digital-zero (-120 dB) internal gaps:
#       * Lead:  0.000 -> 0.180 s trimmed (leaves ~0.05s before speech onset at 0.23s)
#       * Gap 1: 16.080 -> 16.860 s trimmed (0.780s pure -120dB zero inside 1.26s gap -> leaves ~0.48s impact pocket)
#       * Gap 2: 24.240 -> 25.000 s trimmed (0.760s pure -120dB zero inside 1.16s gap -> leaves ~0.40s pierce pocket)
#       * Tail:  31.310 -> end trimmed (leaves ~0.28s dead-tail after speech ends at 31.03s)
#   - Resample cleanly to 48 kHz mono PCM s16le with gentle 60 Hz rumble filter (no harsh EQ/comp).
#   - Run faster-whisper (small, id, word_timestamps=True) on final audio/vo_gemini_timed.wav.

import json
import subprocess
import wave
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
AUDIO_DIR = ROOT / "audio"
VO_SRC = AUDIO_DIR / "vo_gemini_puck.wav"
VO_OUT = AUDIO_DIR / "vo_gemini_timed.wav"
WORDS_OUT = AUDIO_DIR / "vo_gemini_words.json"
SEGMENTS_OUT = AUDIO_DIR / "vo_gemini_segments.json"

TARGET_SR = 48000

# Kept regions from raw vo_gemini_puck.wav (seconds)
# Cut boundaries sit strictly inside dead lead/tail or pure -120 dB digital silence!
KEEP_RANGES = [
    (0.180, 16.080),   # Hook -> "Di wajan besi cor tebal." (includes 0.05s lead + 0.16s decay)
    (16.860, 24.240),  # "Panah mental..." -> "Sementara di panci aluminium tipis." (includes 0.32s lead-in + 0.07s tail)
    (25.000, 31.310),  # "Langsung jebol tembus!" -> "kuat atau pecah?" (includes 0.33s lead-in + 0.28s dead-tail)
]

REQUIRED_KEYWORDS = [
    "wajan", "peluru", "panah", "besi", "ketebalannya",
    "mental", "retak", "tangan", "panci", "tipis", "tembus", "pecah",
]


def wav_duration(path: Path) -> float:
    with wave.open(str(path), "rb") as w:
        return w.getnframes() / float(w.getframerate())


def load_audio_16k_f32(path: Path) -> np.ndarray:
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


def build_trimmed_vo():
    src_dur = wav_duration(VO_SRC)
    parts = []
    labels = []
    for i, (a, b) in enumerate(KEEP_RANGES):
        parts.append(
            f"[0:a]atrim=start={a:.4f}:end={b:.4f},asetpts=PTS-STARTPTS,"
            f"afade=t=in:st=0:d=0.008,afade=t=out:st={b - a - 0.008:.4f}:d=0.008[s{i}]"
        )
        labels.append(f"[s{i}]")
    fc = (
        ";".join(parts)
        + f";{''.join(labels)}concat=n={len(KEEP_RANGES)}:v=0:a=1,"
        + "highpass=f=60"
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
    out_dur = wav_duration(VO_OUT)
    trimmed = src_dur - out_dur
    print(f"Source: {VO_SRC.name} ({src_dur:.4f}s)")
    print(f"Output: {VO_OUT.name} ({out_dur:.4f}s) | Trimmed: {trimmed:.4f}s | Stretch: 1.00x (none)")
    return src_dur, out_dur, trimmed


def analyze_silences_and_bounds():
    with wave.open(str(VO_OUT), "rb") as w:
        sr = w.getframerate()
        data = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
    win = int(sr * 0.01)
    nwin = len(data) // win
    rms = np.sqrt(np.mean(data[: nwin * win].reshape(nwin, win) ** 2, axis=1))
    db = 20 * np.log10(np.maximum(rms, 1e-6))
    active = np.where(db > -42.0)[0]
    first_on = active[0] * 0.01
    last_off = (active[-1] + 1) * 0.01
    print(f"Speech energy bounds (>-42dB): first={first_on:.3f}s, last={last_off:.3f}s, dead_tail={len(data)/sr - last_off:.3f}s")
    silences = []
    i = 0
    while i < nwin:
        if db[i] < -42.0:
            j = i
            while j < nwin and db[j] < -42.0:
                j += 1
            dur = (j - i) * 0.01
            if dur >= 0.20:
                silences.append((round(i * 0.01, 3), round(j * 0.01, 3), round(dur, 3)))
            i = j
        else:
            i += 1
    print("Remaining pauses (>=0.20s @ -42dB):")
    for a, b, d in silences:
        print(f"  {a:6.3f} -> {b:6.3f} ({d:.3f}s)")
    return first_on, last_off, len(data) / sr - last_off, silences


def run_whisper(src_dur, out_dur, trimmed, first_on, last_off, dead_tail):
    from faster_whisper import WhisperModel
    print("\nRunning faster-whisper on audio/vo_gemini_timed.wav ...")
    audio_np = load_audio_16k_f32(VO_OUT)
    model = WhisperModel("small", device="cpu", compute_type="int8")
    segments, _ = model.transcribe(
        audio_np,
        language="id",
        word_timestamps=True,
        vad_filter=False,
    )
    words = []
    full_parts = []
    seg_list = []
    for seg in segments:
        txt = seg.text.strip()
        full_parts.append(txt)
        seg_list.append({
            "start": round(float(seg.start), 3),
            "end": round(float(seg.end), 3),
            "text": txt,
        })
        if seg.words:
            for w in seg.words:
                words.append({
                    "start": round(float(w.start), 3),
                    "end": round(float(w.end), 3),
                    "word": w.word.strip(),
                })
    full_text = " ".join(full_parts)
    WORDS_OUT.write_text(json.dumps(words, indent=2, ensure_ascii=False), encoding="utf-8")

    # Build clean semantic segment table matching V2 structure
    def find_span(start_idx, end_idx):
        return {
            "start": round(words[start_idx]["start"], 3),
            "end": round(words[end_idx]["end"], 3),
            "dur": round(words[end_idx]["end"] - words[start_idx]["start"], 3),
        }

    meta = {
        "voice": "Gemini Puck (audio/vo_gemini_puck.wav)",
        "source_duration": round(src_dur, 4),
        "total_duration": round(out_dur, 4),
        "trimmed_seconds": round(trimmed, 4),
        "time_stretch": 1.0,
        "keep_ranges_raw": KEEP_RANGES,
        "speech_first_onset": round(first_on, 3),
        "speech_last_offset": round(last_off, 3),
        "dead_tail": round(dead_tail, 3),
        "word_count": len(words),
        "words_per_sec": round(len(words) / out_dur, 2),
        "transcript": full_text,
        "whisper_segments": seg_list,
    }
    SEGMENTS_OUT.write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")

    print("Whisper Transcript:\n ", full_text)
    lower = full_text.lower()
    missing = [kw for kw in REQUIRED_KEYWORDS if kw not in lower]
    panas_bug = "panas" in lower
    print(f"Keywords check: missing={missing}, 'panas'_misheard={panas_bug}")
    print(f"Saved {WORDS_OUT.name} ({len(words)} words) and {SEGMENTS_OUT.name}")
    print("\nWORDS_TABLE:")
    for idx, w in enumerate(words):
        print(f"  {idx:02d}: {w['start']:6.3f} - {w['end']:6.3f}  {w['word']}")


if __name__ == "__main__":
    s, o, tr = build_trimmed_vo()
    fo, lo, dt, _ = analyze_silences_and_bounds()
    run_whisper(s, o, tr, fo, lo, dt)
