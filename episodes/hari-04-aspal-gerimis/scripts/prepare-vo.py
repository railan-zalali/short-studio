# Prepare NEW Master VO for Hari 04 (episodes/vo-baru-hari-04-aspal-gerimis.wav)
# - ZERO time-stretch (1.00x) to preserve 100% natural voice & prosody.
# - Surgical silence-only shaping for TRUE v3 Infinite Loop:
#     * Trim pure -120 dB lead silence: 0.000 -> 0.050s (onset lands at ~0.020s)
#     * Insert 0.050s clean digital silence inside natural -55 dB pause at 18.990s
#       ("mengapung" -> "membentuk") => clean 0.410s SFX_POCKET (<= 0.45s AGENTS.md)
#     * End locked to exact 30 fps boundary: 28.500000s = 855 frames
#       ("pemotor" finishes ~28.470s => tail ~0.030s => seam ~50 ms <= 60 ms!)
# - Zero-crossing 6 ms micro-fades on head/tail + gentle 60 Hz rumble filter.
# - Runs faster-whisper (small, language="id", word_timestamps=True) + RMS onset snap.

import json
import subprocess
import wave
from pathlib import Path
import numpy as np

EPISODE_ROOT = Path(__file__).resolve().parent.parent
WORKSPACE_ROOT = EPISODE_ROOT.parent.parent
VO_SRC = WORKSPACE_ROOT / "episodes" / "vo-baru-hari-04-aspal-gerimis.wav"
AUDIO_DIR = EPISODE_ROOT / "audio"
VO_OUT = AUDIO_DIR / "vo_timed.wav"
WORDS_OUT = AUDIO_DIR / "vo_whisper_raw.json"
SEGMENTS_OUT = AUDIO_DIR / "vo_meta.json"

TARGET_SR = 48000
TARGET_DURATION = 28.500000  # exact 855 frames @ 30 fps
LEAD_TRIM_SEC = 0.050
POCKET_SPLIT_RAW = 18.990
POCKET_INSERT_SEC = 0.050

REQUIRED_KEYWORDS = [
    "gerimis", "mematikan", "aspal", "licin", "sepuluh", "pori",
    "oli", "karet", "mengapung", "sabun", "cengkeram", "pemotor",
]

FULL_SCRIPT_PROMPT = (
    "Gerimis tipis lebih mematikan. "
    "Jalan aspal paling licin justru bukan saat hujan deras, tapi sepuluh menit pertama gerimis! "
    "Selama cuaca kering, pori aspal menimbun oli mesin dan debu karet ban. "
    "Begitu rintik pertama turun, airnya belum cukup membilas. "
    "Karena lebih ringan, oli justru terangkat mengapung, "
    "membentuk lapisan licin seperti sabun yang bikin daya cengkeram ban anjlok drastis dalam sekejap! "
    "Makanya jangan pernah tertipu hujan kecil, karena bagi pemotor..."
)


def wav_duration(path: Path) -> float:
    with wave.open(str(path), "rb") as w:
        return w.getnframes() / float(w.getframerate())


def load_audio_16k_f32(path: Path) -> np.ndarray:
    proc = subprocess.run(
        [
            "ffmpeg", "-v", "error", "-i", str(path),
            "-f", "f32le", "-acodec", "pcm_f32le",
            "-ac", "1", "-ar", "16000", "pipe:1",
        ],
        capture_output=True,
        check=True,
    )
    return np.frombuffer(proc.stdout, dtype=np.float32).copy()


def build_vo():
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    src_dur = wav_duration(VO_SRC)
    tail_end = TARGET_DURATION - (POCKET_SPLIT_RAW - LEAD_TRIM_SEC + POCKET_INSERT_SEC) + POCKET_SPLIT_RAW
    tail_end = min(src_dur, tail_end)

    fc = (
        f"[0:a]atrim=start={LEAD_TRIM_SEC:.6f}:end={POCKET_SPLIT_RAW:.6f},asetpts=PTS-STARTPTS,"
        f"afade=t=in:st=0:d=0.006,afade=t=out:st={POCKET_SPLIT_RAW - LEAD_TRIM_SEC - 0.008:.6f}:d=0.008[s0];"
        f"anullsrc=r={TARGET_SR}:cl=mono:d={POCKET_INSERT_SEC:.6f}[gap];"
        f"[0:a]atrim=start={POCKET_SPLIT_RAW:.6f}:end={tail_end:.6f},asetpts=PTS-STARTPTS,"
        f"afade=t=in:st=0:d=0.008[s1];"
        f"[s0][gap][s1]concat=n=3:v=0:a=1,"
        f"highpass=f=60,apad=whole_dur={TARGET_DURATION:.6f},atrim=0:{TARGET_DURATION:.6f},"
        f"afade=t=out:st={TARGET_DURATION - 0.008:.6f}:d=0.008"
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
    print(f"VO_SRC: {VO_SRC.name} ({src_dur:.4f}s)")
    print(f"VO_OUT: {VO_OUT.name} ({out_dur:.6f}s) | Stretch: 1.00x | leadTrim={LEAD_TRIM_SEC}s pocketInsert={POCKET_INSERT_SEC}s")
    return src_dur, out_dur


def analyze_energy():
    with wave.open(str(VO_OUT), "rb") as w:
        sr = w.getframerate()
        data = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
    win = int(sr * 0.01)
    nwin = len(data) // win
    rms = np.sqrt(np.mean(data[: nwin * win].reshape(nwin, win) ** 2, axis=1))
    db = 20 * np.log10(np.maximum(rms, 1e-6))
    active = np.where(db > -42.0)[0]
    first_on = float(active[0] * 0.01)
    last_off = float((active[-1] + 1) * 0.01)
    dead_tail = float(len(data) / sr - last_off)

    silences = []
    i = 0
    while i < nwin:
        if db[i] < -42.0:
            j = i
            while j < nwin and db[j] < -42.0:
                j += 1
            dur = (j - i) * 0.01
            if dur >= 0.14:
                silences.append((round(i * 0.01, 3), round(j * 0.01, 3), round(dur, 3)))
            i = j
        else:
            i += 1
    print(f"Energy bounds (>-42 dB): lead={first_on:.3f}s last={last_off:.3f}s tail={dead_tail:.3f}s seam={first_on+dead_tail:.3f}s")
    print("Pauses >=0.14s:")
    for a, b, d in silences:
        print(f"  {a:6.3f} -> {b:6.3f} ({d:.3f}s)")
    return db, first_on, last_off, dead_tail, silences


def rms_refine_onset(db: np.ndarray, t_approx: float, search_back=0.08, search_fwd=0.25, thresh=-38.0) -> float:
    i0 = max(0, int(round((t_approx - search_back) * 100)))
    i1 = min(len(db), int(round((t_approx + search_fwd) * 100)))
    for i in range(i0, i1):
        if db[i] > thresh:
            return round(i * 0.01, 3)
    return round(t_approx, 3)


def run_whisper(src_dur, out_dur, db, first_on, last_off, dead_tail, silences):
    from faster_whisper import WhisperModel
    audio_np = load_audio_16k_f32(VO_OUT)
    model = WhisperModel("small", device="cpu", compute_type="int8")

    segs_raw, _ = model.transcribe(audio_np, language="id", word_timestamps=True, vad_filter=False)
    raw_words, raw_parts = [], []
    for seg in segs_raw:
        raw_parts.append(seg.text.strip())
        if seg.words:
            for w in seg.words:
                raw_words.append({
                    "start": round(float(w.start), 3),
                    "end": round(float(w.end), 3),
                    "word": w.word.strip(),
                    "prob": round(float(w.probability), 3),
                })
    raw_text = " ".join(raw_parts)

    segs_ali, _ = model.transcribe(
        audio_np,
        language="id",
        word_timestamps=True,
        vad_filter=False,
        initial_prompt=FULL_SCRIPT_PROMPT,
    )
    ali_words, ali_parts = [], []
    for seg in segs_ali:
        ali_parts.append(seg.text.strip())
        if seg.words:
            for w in seg.words:
                ali_words.append({
                    "start": round(float(w.start), 3),
                    "end": round(float(w.end), 3),
                    "word": w.word.strip(),
                    "prob": round(float(w.probability), 3),
                })
    ali_text = " ".join(ali_parts)

    print("\nUnbiased Whisper Transcript:\n ", raw_text)
    print("\nAligned Whisper Transcript:\n ", ali_text)

    miss_raw = [k for k in REQUIRED_KEYWORDS if k not in raw_text.lower()]
    miss_ali = [k for k in REQUIRED_KEYWORDS if k not in ali_text.lower()]
    print(f"\nKeywords missing (unbiased small): {miss_raw}")
    print(f"Keywords missing (prompted small): {miss_ali}")

    # Snap first word onset and post-pause words cleanly via RMS
    pause_ends = [b for (_, b, d) in silences if d >= 0.18]
    if ali_words and ali_words[0]["start"] < first_on:
        ali_words[0]["start_raw"] = ali_words[0]["start"]
        ali_words[0]["start"] = round(first_on, 3)
    for w in ali_words:
        for pe in pause_ends:
            idx = min(len(db) - 1, max(0, int(round(w["start"] * 100))))
            if pe - 0.35 <= w["start"] <= pe + 0.12 and db[idx] < -38.0:
                snapped = rms_refine_onset(db, pe, search_back=0.05, search_fwd=0.22, thresh=-38.0)
                print(f"  RMS snap '{w['word']}': {w['start']:.3f} -> {snapped:.3f} (pause end {pe:.3f})")
                w["start_raw"] = w["start"]
                w["start"] = snapped

    print("\nALIGNED WORDS:")
    for idx, w in enumerate(ali_words):
        print(f"  {idx:02d}: {w['start']:6.3f} - {w['end']:6.3f}  ({w['prob']:.2f}) {w['word']}")

    WORDS_OUT.write_text(
        json.dumps({"unbiased": raw_words, "aligned": ali_words}, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )
    meta = {
        "source": VO_SRC.name,
        "source_duration": round(src_dur, 4),
        "output_duration": round(out_dur, 6),
        "total_frames_30fps": int(round(out_dur * 30)),
        "time_stretch": 1.0,
        "lead_trim_sec": LEAD_TRIM_SEC,
        "pocket_split_raw_sec": POCKET_SPLIT_RAW,
        "pocket_insert_sec": POCKET_INSERT_SEC,
        "lead_silence_sec": round(first_on, 3),
        "speech_last_offset": round(last_off, 3),
        "tail_silence_sec": round(dead_tail, 3),
        "seam_silence_sec": round(first_on + dead_tail, 3),
        "pauses_ge_140ms": silences,
        "unbiased_transcript": raw_text,
        "aligned_transcript": ali_text,
        "keywords_missing_unbiased": miss_raw,
        "keywords_missing_aligned": miss_ali,
        "word_count_aligned": len(ali_words),
        "words_per_sec": round(len(ali_words) / (last_off - first_on), 2),
    }
    SEGMENTS_OUT.write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    s_dur, o_dur = build_vo()
    db, fo, lo, dt, sil = analyze_energy()
    run_whisper(s_dur, o_dur, db, fo, lo, dt, sil)
