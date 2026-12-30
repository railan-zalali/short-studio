# Prepare Master VO for Hari 06 (episodes/vo-hari-06-bali-lombok.wav)
# - ZERO time-stretch (1.00x) to preserve 100% natural voice & prosody.
# - Trims ONLY pure silence / digital noise floor (<-48 dB):
#     * Lead:        0.000 -> 0.060s  (leaves ~0.04s clean lead before "Bali" onset at ~0.04s)
#     * Pre-Sumatra: 15.780 -> 16.280s (trims 0.50s dead silence; preserves natural breath at 16.35-16.65s!)
#     * SFX pocket:  22.780 -> 23.340s (trims 0.56s dead silence -> exact 0.52s SFX pocket after "Asia"!)
#     * Pre-Tembok:  29.300 -> 29.450s (trims 0.15s dead silence -> natural ~0.35s breath pause <= 0.45s)
# - Seamless Loop tail: pads only ~0.08s so video ends 0.15s after "Makanya..." at exact 30fps frame boundary (31.70s = 951 frames).
# - Outputs 48 kHz mono PCM s16le with gentle 60 Hz rumble filter.
# - Runs faster-whisper (small, language="id", word_timestamps=True) + RMS onset correction.

import json
import subprocess
import wave
from pathlib import Path
import numpy as np

EPISODE_ROOT = Path(__file__).resolve().parent.parent
WORKSPACE_ROOT = EPISODE_ROOT.parent.parent
VO_SRC = WORKSPACE_ROOT / "episodes" / "vo-hari-06-bali-lombok.wav"
AUDIO_DIR = EPISODE_ROOT / "audio"
VO_OUT = AUDIO_DIR / "vo_timed.wav"
WORDS_OUT = AUDIO_DIR / "vo_whisper_raw.json"
SEGMENTS_OUT = AUDIO_DIR / "vo_meta.json"

TARGET_SR = 48000
TARGET_DURATION = 31.70  # 951 frames @ 30 fps; last speech ~31.55s -> seamless loop tail 0.15s

KEEP_RANGES = [
    (0.060, 15.780),     # Hook + Burung + Zaman Es 120m (15.720s)
    (16.280, 22.780),    # breath + Sumatera..benua Asia + 0.17s decay (6.500s) -> total 22.220s
    (23.340, 29.300),    # 0.35s lead-in + Tapi Selat Lombok..kering + 0.08s decay (5.960s) -> total 28.180s
    (29.450, 32.890958), # 0.30s lead-in + Tembok gaib..Makanya (3.441s) -> total 31.621s
]

REQUIRED_KEYWORDS = [
    "bali", "lombok", "35", "kilometer", "burung", "zaman",
    "120", "meter", "asia", "jurang", "300", "kering", "nusantara",
]

FULL_PROMPT = (
    "Bali ke Lombok cuma tiga puluh lima kilometer, tapi kenapa hewan yang kamu lihat kayak beda planet? "
    "Burung pun sanggup terbang lewat, tapi tetap enggak nyebrang! "
    "Rahasianya ada di Zaman Es dua puluh ribu tahun lalu, saat laut dunia turun seratus dua puluh meter. "
    "Sumatera, Jawa, Kalimantan, sampai Bali kering menyatu sama benua Asia, "
    "tapi Selat Lombok adalah jurang laut sedalam tiga ratus meter berarus ganas yang tak pernah kering! "
    "Tembok gaib ini membelah Nusantara sampai sekarang, makanya..."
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
    parts = []
    labels = []
    for i, (a, b) in enumerate(KEEP_RANGES):
        dur = b - a
        parts.append(
            f"[0:a]atrim=start={a:.6f}:end={b:.6f},asetpts=PTS-STARTPTS,"
            f"afade=t=in:st=0:d=0.008,afade=t=out:st={dur - 0.008:.6f}:d=0.008[s{i}]"
        )
        labels.append(f"[s{i}]")
    fc = (
        ";".join(parts)
        + f";{''.join(labels)}concat=n={len(KEEP_RANGES)}:v=0:a=1,"
        + f"highpass=f=60,apad=whole_dur={TARGET_DURATION:.4f},atrim=0:{TARGET_DURATION:.4f}"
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
    print(f"VO_OUT: {VO_OUT.name} ({out_dur:.4f}s) | Stretch: 1.00x (none)")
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
    print(f"Energy bounds (>-42 dB): first={first_on:.3f}s last={last_off:.3f}s dead_tail={dead_tail:.3f}s")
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

    # Snap word starts following pauses >= 0.18s using real RMS energy threshold (-38 dB)
    pause_ends = [b for (_, b, d) in silences if d >= 0.18]
    for w in ali_words:
        idx_s = max(0, min(len(db) - 1, int(round(w["start"] * 100))))
        for pe in pause_ends:
            if w["start"] >= pe - 0.50 and w["start"] <= pe + 0.15 and db[idx_s] < -38.0:
                snapped = rms_refine_onset(db, pe, search_back=0.06, search_fwd=0.25, thresh=-38.0)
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
        "output_duration": round(out_dur, 4),
        "time_stretch": 1.0,
        "keep_ranges_raw": KEEP_RANGES,
        "speech_first_onset": round(first_on, 3),
        "speech_last_offset": round(last_off, 3),
        "dead_tail": round(dead_tail, 3),
        "pauses_ge_160ms": silences,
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
