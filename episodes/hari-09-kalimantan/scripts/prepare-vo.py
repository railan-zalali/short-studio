# Prepare Master VO for Hari 09 (episodes/vo-baru-hari-09-kalimantan.wav)
# - ZERO time-stretch (1.00x) to preserve 100% natural voice & prosody.
# - Trims ONLY -140 dB pure digital zero at head (0.040s) and tail (0.094s)
#   so duration is frame-locked to exact 1002 frames @ 30fps = 33.400000s,
#   and seam silence (lead + tail) <= 0.060s for True Infinite Loop.
# - Keeps ALL internal pauses untouched (including natural 0.48s pocket before "perisai").
# - Runs faster-whisper (small, language="id", word_timestamps=True) + RMS onset refinement.

import json
import subprocess
import wave
from pathlib import Path
import numpy as np

EPISODE_ROOT = Path(__file__).resolve().parent.parent
WORKSPACE_ROOT = EPISODE_ROOT.parent.parent
VO_SRC = WORKSPACE_ROOT / "episodes" / "vo-baru-hari-09-kalimantan.wav"
AUDIO_DIR = EPISODE_ROOT / "audio"
VO_OUT = AUDIO_DIR / "vo_timed.wav"
WORDS_OUT = AUDIO_DIR / "vo_whisper_raw.json"
META_OUT = AUDIO_DIR / "vo_meta.json"

TARGET_SR = 48000
TRIM_START = 0.040  # pure -140 dB silence is 0.000-0.049s; leaves ~0.02s lead
TARGET_DURATION = 33.400000  # exact 1002 frames @ 30 fps
TRIM_END = TRIM_START + TARGET_DURATION  # 33.440s (speech decays below -42 dB by 33.390s)

REQUIRED_KEYWORDS = [
    "kalimantan", "nol", "gunung api", "indonesia", "127",
    "lempeng", "air", "mantel", "magma", "perisai", "kraton",
    "sesar", "lokal", "geologis",
]

FULL_PROMPT = (
    "Kalimantan punya nol gunung api, padahal Indonesia dikepung seratus dua puluh tujuh gunung api aktif. "
    "Di selatan Jawa dan Sumatera, lempeng samudra menunjam dalam, "
    "melepas air hingga mantel di atasnya meleleh jadi magma. "
    "Sedangkan Kalimantan di Indonesia duduk jauh, ratusan kilometer dari jalur tunjaman itu, tepat di atas "
    "perisai benua purba Kraton Sundaland yang dingin dan tebal. "
    "Meski bebas erupsi, sesar lokal tetap ada. "
    "Posisi geologis yang tenang inilah alasan utama kenapa..."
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
    # Trim pure -140 dB head/tail zeros ONLY; 1.00x zero stretch; gentle 6ms micro-fades at zero-crossings
    fc = (
        f"atrim=start={TRIM_START:.6f}:end={TRIM_END:.6f},asetpts=PTS-STARTPTS,"
        f"afade=t=in:st=0:d=0.006,"
        f"highpass=f=65,"
        f"apad=whole_dur={TARGET_DURATION:.6f},atrim=0:{TARGET_DURATION:.6f},"
        f"afade=t=out:st={TARGET_DURATION - 0.008:.6f}:d=0.008"
    )
    subprocess.run(
        [
            "ffmpeg", "-y", "-v", "error",
            "-i", str(VO_SRC),
            "-af", fc,
            "-ar", str(TARGET_SR),
            "-ac", "1",
            "-c:a", "pcm_s16le",
            str(VO_OUT),
        ],
        check=True,
    )
    out_dur = wav_duration(VO_OUT)
    print(f"VO_SRC: {VO_SRC.name} ({src_dur:.4f}s)")
    print(f"VO_OUT: {VO_OUT.name} ({out_dur:.6f}s) | Stretch: 1.00x (none) | Trim: [{TRIM_START:.3f}, {TRIM_END:.3f}]")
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
            if dur >= 0.16:
                silences.append((round(i * 0.01, 3), round(j * 0.01, 3), round(dur, 3)))
            i = j
        else:
            i += 1
    print(f"Energy bounds (>-42 dB): first={first_on:.3f}s last={last_off:.3f}s dead_tail={dead_tail:.3f}s seam={first_on + dead_tail:.3f}s")
    print("Pauses >=0.16s:")
    for a, b, d in silences:
        print(f"  {a:6.3f} -> {b:6.3f} ({d:.3f}s)")
    return db, first_on, last_off, dead_tail, silences


def rms_refine_onset(db: np.ndarray, t_approx: float, search_back=0.10, search_fwd=0.55, thresh=-38.0) -> float:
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

    # Pass 1: unbiased transcription (no prompt) for honest keyword audit
    segs_raw, _ = model.transcribe(audio_np, language="id", word_timestamps=True, vad_filter=False)
    raw_words = []
    raw_text_parts = []
    for seg in segs_raw:
        raw_text_parts.append(seg.text.strip())
        if seg.words:
            for w in seg.words:
                raw_words.append({
                    "start": round(float(w.start), 3),
                    "end": round(float(w.end), 3),
                    "word": w.word.strip(),
                    "prob": round(float(w.probability), 3),
                })
    raw_text = " ".join(raw_text_parts)

    # Pass 2: domain-guided vocabulary prompt ONLY for cleaner word-boundary alignment
    segs_ali, _ = model.transcribe(
        audio_np,
        language="id",
        word_timestamps=True,
        vad_filter=False,
        initial_prompt=FULL_PROMPT,
    )
    ali_words = []
    ali_text_parts = []
    for seg in segs_ali:
        ali_text_parts.append(seg.text.strip())
        if seg.words:
            for w in seg.words:
                ali_words.append({
                    "start": round(float(w.start), 3),
                    "end": round(float(w.end), 3),
                    "word": w.word.strip(),
                    "prob": round(float(w.probability), 3),
                })
    ali_text = " ".join(ali_text_parts)

    print("\nUnbiased Whisper Transcript:\n ", raw_text)
    print("\nAligned Whisper Transcript:\n ", ali_text)

    lower_raw = raw_text.lower()
    lower_ali = ali_text.lower()
    miss_raw = [k for k in REQUIRED_KEYWORDS if k not in lower_raw]
    miss_ali = [k for k in REQUIRED_KEYWORDS if k not in lower_ali]
    print(f"\nKeywords missing (unbiased small): {miss_raw}")
    print(f"Keywords missing (prompted small): {miss_ali}")

    # Snap word starts following pauses >= 0.16s using real RMS energy threshold (-38 dB)
    pause_ends = [b for (_, b, d) in silences if d >= 0.16]
    for w in ali_words:
        idx_s = max(0, min(len(db) - 1, int(round(w["start"] * 100))))
        if idx_s == 0 and w["start"] < 0.02 and first_on > 0.015:
            w["start_raw"] = w["start"]
            w["start"] = round(first_on, 3)
            print(f"  RMS snap FIRST '{w['word']}': {w['start_raw']:.3f} -> {w['start']:.3f}")
            continue
        for pe in pause_ends:
            if w["start"] >= pe - 0.60 and w["start"] <= pe + 0.15 and db[idx_s] < -38.0:
                snapped = rms_refine_onset(db, pe, search_back=0.05, search_fwd=0.25, thresh=-38.0)
                print(f"  RMS snap '{w['word']}': {w['start']:.3f} -> {snapped:.3f} (pause end {pe:.3f})")
                w["start_raw"] = w["start"]
                w["start"] = snapped
                break

    print("\nALIGNED WORDS:")
    for idx, w in enumerate(ali_words):
        print(f"  {idx:02d}: {w['start']:6.3f} - {w['end']:6.3f}  ({w['prob']:.2f}) {w['word']}")

    WORDS_OUT.write_text(
        json.dumps({"unbiased": raw_words, "aligned": ali_words}, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )
    meta = {
        "source": str(VO_SRC.name),
        "source_duration": round(src_dur, 4),
        "output_duration": round(out_dur, 6),
        "time_stretch": 1.0,
        "trim_start_sec": TRIM_START,
        "trim_end_sec": TRIM_END,
        "speech_first_onset": round(first_on, 3),
        "speech_last_offset": round(last_off, 3),
        "dead_tail": round(dead_tail, 3),
        "seam_silence_sec": round(first_on + dead_tail, 3),
        "pauses_ge_160ms": silences,
        "unbiased_transcript": raw_text,
        "aligned_transcript": ali_text,
        "keywords_missing_unbiased": miss_raw,
        "keywords_missing_aligned": miss_ali,
        "word_count_aligned": len(ali_words),
        "words_per_sec": round(len(ali_words) / (last_off - first_on), 2),
    }
    META_OUT.write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    s_dur, o_dur = build_vo()
    db, fo, lo, dt, sil = analyze_energy()
    run_whisper(s_dur, o_dur, db, fo, lo, dt, sil)
