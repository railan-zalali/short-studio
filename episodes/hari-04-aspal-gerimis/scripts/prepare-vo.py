# Prepare Master VO for Hari 04 (episodes/vo-hari-04-aspal-gerimis.wav)
# - ZERO time-stretch (1.00x) to preserve 100% natural voice & prosody.
# - Trims ONLY pure silence / digital zero (-80 to -120 dB) in lead & SFX pocket:
#     * Lead:       0.000 -> 0.200s (leaves ~0.05s clean lead before onset at 0.25s)
#     * SFX pocket: 21.850 -> 22.100s (0.250s of pure -120 dB digital zero -> exact 0.50s pocket between 21.40s and 21.90s!)
# - Pads subtle silence at end so dead-tail is ~0.29s (<= 0.35s AGENTS.md limit) at exact 30fps boundary (32.20s = 966 frames).
# - Outputs 48 kHz mono PCM s16le with gentle 60 Hz rumble filter.
# - Runs faster-whisper (small, language="id", word_timestamps=True) + RMS -42dB onset correction.

import json
import subprocess
import wave
from pathlib import Path
import numpy as np

EPISODE_ROOT = Path(__file__).resolve().parent.parent
WORKSPACE_ROOT = EPISODE_ROOT.parent.parent
VO_SRC = WORKSPACE_ROOT / "episodes" / "vo-hari-04-aspal-gerimis.wav"
AUDIO_DIR = EPISODE_ROOT / "audio"
VO_OUT = AUDIO_DIR / "vo_timed.wav"
WORDS_OUT = AUDIO_DIR / "vo_whisper_raw.json"
SEGMENTS_OUT = AUDIO_DIR / "vo_meta.json"

TARGET_SR = 48000
TARGET_DURATION = 32.20  # 966 frames @ 30 fps; last speech ~31.91s -> dead-tail 0.29s

KEEP_RANGES = [
    (0.200, 21.850),   # Hook -> "...oli justru terangkat mengapung." + 0.25s clean decay to -120 dB
    (22.100, 32.514792),  # 0.25s lead-in from -120 dB -> "Membentuk..." -> "...lanjut pelan?"
]

REQUIRED_KEYWORDS = [
    "aspal", "licin", "gerimis", "pori", "oli", "karet",
    "mengapung", "sabun", "cengkeram", "ban", "menepi",
]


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
        initial_prompt=(
            "Jalan aspal paling licin mematikan justru bukan pas hujan deras, "
            "tapi sepuluh menit pertama gerimis! Kok bisa hujan rintik lebih bahaya buat ban kamu? "
            "Selama cuaca kering, pori aspal menimbun oli mesin dan debu karet ban. "
            "Begitu gerimis tipis turun, airnya belum cukup deras membilas. "
            "Karena lebih ringan, oli justru terangkat mengapung, membentuk selaput licin mirip sabun "
            "yang bikin daya cengkeram ban kamu anjlok drastis dalam sekejap! "
            "Pas gerimis baru turun, kamu tim menepi dulu atau lanjut pelan?"
        ),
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

    # Check exact RMS onset on key phrase restarts right after pauses!
    print("\nUnbiased Whisper Transcript:\n ", raw_text)
    print("\nAligned Whisper Transcript:\n ", ali_text)

    lower_raw = raw_text.lower()
    lower_ali = ali_text.lower()
    miss_raw = [k for k in REQUIRED_KEYWORDS if k not in lower_raw]
    miss_ali = [k for k in REQUIRED_KEYWORDS if k not in lower_ali]
    print(f"\nKeywords missing (unbiased small): {miss_raw}")
    print(f"Keywords missing (prompted small): {miss_ali}")

    # Apply RMS onset snaps for words immediately following pauses >= 0.20s
    pause_ends = [b for (_, b, d) in silences if d >= 0.20]
    for w in ali_words:
        for pe in pause_ends:
            if w["start"] >= pe - 0.50 and w["start"] <= pe + 0.12 and db[int(round(w["start"] * 100))] < -38.0:
                snapped = rms_refine_onset(db, pe, search_back=0.06, search_fwd=0.25, thresh=-38.0)
                print(f"  RMS snap '{w['word']}': {w['start']:.3f} -> {snapped:.3f} (pause end {pe:.3f})")
                w["start_raw"] = w["start"]
                w["start"] = snapped

    # Print exact word table for building config/words_ref.json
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
