# Prepare raw VO (episodes/vo-baru-hari-01-layar-hp.wav) for Hari 1 FINAL v3 WITHOUT time-stretch (1.00x).
# Preserves 100% of internal master timing; trims ONLY pure digital-zero lead/tail silence
# to hit exact frame-locked 30fps duration (807 frames = 26.900000s) and tight Infinite Loop seam (<=60 ms).
# Outputs:
#   audio/vo_timed.wav        (48 kHz mono PCM s16le, 1.00x, 26.900000s)
#   audio/vo_words_raw.json   (faster-whisper word timestamps + RMS onset/offset correction)
#   audio/vo_meta.json        (trim map, energy bounds, pause table, keyword audit)

import json
import subprocess
import wave
from pathlib import Path
import numpy as np

EPISODE_ROOT = Path(__file__).resolve().parent.parent
VO_SRC = EPISODE_ROOT.parent / "vo-baru-hari-01-layar-hp.wav"
AUDIO_DIR = EPISODE_ROOT / "audio"
VO_OUT = AUDIO_DIR / "vo_timed.wav"
WORDS_OUT = AUDIO_DIR / "vo_words_raw.json"
META_OUT = AUDIO_DIR / "vo_meta.json"

TARGET_SR = 48000
FPS = 30
TARGET_FRAMES = 807
TARGET_DUR = TARGET_FRAMES / FPS  # 26.900000s exact

# Single contiguous keep range (ZERO internal cuts, ZERO time-stretch!):
#   - Raw first nonzero sample > 1e-4 is at 0.0516s -> trim 0.052s (-180..-71 dB silence)
#   - Keep [0.052, 26.952] = 26.900000s exact (807 frames @ 30fps)
#   - Raw speech >-42 dB is [0.070, 26.940] -> shifted [0.018, 26.888] => lead 18ms + tail 12ms = 30ms seam!
KEEP_RANGES = [
    (0.052, 26.952),
]
TAIL_PAD_SEC = 0.0

REQUIRED_KEYWORDS = [
    "palu", "lutut", "layar", "retak", "tekanan", "sudut",
    "pasir", "kuarsa", "jebol", "1500", "pelindung",
]


def wav_duration(path: Path) -> float:
    with wave.open(str(path), "rb") as w:
        return w.getnframes() / float(w.getframerate())


def build_trimmed_vo():
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    src_dur = wav_duration(VO_SRC)
    parts = []
    labels = []
    for i, (a, b) in enumerate(KEEP_RANGES):
        dur = b - a
        parts.append(
            f"[0:a]atrim=start={a:.4f}:end={b:.4f},asetpts=PTS-STARTPTS,"
            f"afade=t=in:st=0:d=0.010,afade=t=out:st={dur - 0.010:.4f}:d=0.010[s{i}]"
        )
        labels.append(f"[s{i}]")
    fc = (
        ";".join(parts)
        + f";{''.join(labels)}concat=n={len(KEEP_RANGES)}:v=0:a=1,"
        + f"highpass=f=60,apad=pad_dur={TAIL_PAD_SEC:.4f}"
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
    trimmed = src_dur + TAIL_PAD_SEC - out_dur
    print(f"Source: {VO_SRC.name} ({src_dur:.4f}s)")
    print(f"Output: {VO_OUT.name} ({out_dur:.4f}s) | Trimmed: {trimmed:.4f}s | TailPad: {TAIL_PAD_SEC:.3f}s | Stretch: 1.00x")
    return src_dur, out_dur, trimmed


def rms_profile_10ms(path: Path):
    with wave.open(str(path), "rb") as w:
        sr = w.getframerate()
        data = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
    win = int(sr * 0.01)
    nwin = len(data) // win
    rms = np.sqrt(np.mean(data[: nwin * win].reshape(nwin, win) ** 2, axis=1))
    db = 20.0 * np.log10(np.maximum(rms, 1e-7))
    return sr, len(data) / sr, db


def analyze_silences(db, total_dur):
    active = np.where(db > -42.0)[0]
    first_on = float(active[0] * 0.01)
    last_off = float((active[-1] + 1) * 0.01)
    dead_tail = float(total_dur - last_off)
    print(f"Energy bounds (>-42dB): first={first_on:.3f}s, last={last_off:.3f}s, dead_tail={dead_tail:.3f}s")
    silences = []
    i = 0
    while i < len(db):
        if db[i] < -42.0:
            j = i
            while j < len(db) and db[j] < -42.0:
                j += 1
            dur = (j - i) * 0.01
            if dur >= 0.18:
                silences.append({"start": round(i * 0.01, 3), "end": round(j * 0.01, 3), "dur": round(dur, 3)})
            i = j
        else:
            i += 1
    print("Remaining pauses (>=0.18s @ -42dB):")
    for s in silences:
        print(f"  {s['start']:6.3f} -> {s['end']:6.3f} ({s['dur']:.3f}s)")
    return first_on, last_off, dead_tail, silences


def snap_onset_rms(words, db, total_dur):
    # Refine word starts after pauses (and word 0) using exact -42 dB RMS onset!
    refined = []
    n = len(db)
    for idx, w in enumerate(words):
        t0, t1 = w["t0"], w["t1"]
        prev_end = words[idx - 1]["t1"] if idx > 0 else 0.0
        gap_before = t0 - prev_end
        if idx == 0 or gap_before >= 0.12:
            # Search from max(prev_end + 0.02, t0 - 0.12) to min(t1 - 0.02, t0 + 0.25)
            lo = int(max(0, (0.0 if idx == 0 else max(prev_end + 0.02, t0 - 0.15)) * 100))
            hi = int(min(n - 1, min(t1 - 0.02, t0 + 0.30) * 100))
            hits = np.where(db[lo : hi + 1] > -42.0)[0]
            if len(hits) > 0:
                onset = (lo + int(hits[0])) * 0.01
                t0 = round(float(onset), 3)
        # Also trim trailing silence at phrase boundaries or end
        next_start = words[idx + 1]["t0"] if idx + 1 < len(words) else total_dur
        if idx == len(words) - 1 or (next_start - t1) >= 0.12:
            lo = int(max(0, (t0 + 0.04) * 100))
            hi = int(min(n - 1, min(next_start - 0.01, t1 + 0.18) * 100))
            hits = np.where(db[lo : hi + 1] > -42.0)[0]
            if len(hits) > 0:
                off = (lo + int(hits[-1]) + 1) * 0.01
                t1 = round(float(off), 3)
        refined.append({
            "w": w["w"],
            "t0": t0,
            "t1": max(t1, round(t0 + 0.08, 3)),
            "whisper_t0": w["t0"],
            "whisper_t1": w["t1"],
            "p": w["p"],
        })
    return refined


def run_whisper(src_dur, out_dur, trimmed, db):
    from faster_whisper import WhisperModel
    fo, lo, dt, silences = analyze_silences(db, out_dur)

    proc = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(VO_OUT), "-f", "f32le", "-acodec", "pcm_f32le", "-ac", "1", "-ar", "16000", "pipe:1"],
        capture_output=True,
        check=True,
    )
    audio16 = np.frombuffer(proc.stdout, dtype=np.float32).copy()

    print("\nRunning faster-whisper (small, id) on audio/vo_timed.wav ...")
    model = WhisperModel("small", device="cpu", compute_type="int8")
    segments, _ = model.transcribe(audio16, language="id", word_timestamps=True, vad_filter=False)

    raw_words = []
    seg_list = []
    full_parts = []
    for seg in segments:
        txt = seg.text.strip()
        full_parts.append(txt)
        seg_list.append({"start": round(float(seg.start), 3), "end": round(float(seg.end), 3), "text": txt})
        for w in (seg.words or []):
            raw_words.append({
                "w": w.word.strip(),
                "t0": round(float(w.start), 3),
                "t1": round(float(w.end), 3),
                "p": round(float(w.probability), 3),
            })

    refined = snap_onset_rms(raw_words, db, out_dur)
    full_text = " ".join(full_parts)

    WORDS_OUT.write_text(json.dumps(refined, indent=2, ensure_ascii=False), encoding="utf-8")

    lower = full_text.lower()
    missing = [kw for kw in REQUIRED_KEYWORDS if kw not in lower and kw.replace("1500", "seribu lima ratus") not in lower]

    meta = {
        "source": str(VO_SRC.name),
        "source_duration": round(src_dur, 4),
        "output_duration": round(out_dur, 4),
        "trimmed_seconds": round(trimmed, 4),
        "tail_pad_sec": TAIL_PAD_SEC,
        "time_stretch": 1.0,
        "keep_ranges_raw": KEEP_RANGES,
        "speech_first_onset": round(fo, 3),
        "speech_last_offset": round(lo, 3),
        "dead_tail": round(dt, 3),
        "word_count": len(refined),
        "words_per_sec_speech": round(len(refined) / max(0.01, lo - fo), 2),
        "words_per_sec_total": round(len(refined) / out_dur, 2),
        "silences_ge_018": silences,
        "required_keywords_missing": missing,
        "transcript": full_text,
        "whisper_segments": seg_list,
    }
    META_OUT.write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")

    print("\nTRANSCRIPT:", full_text)
    print(f"Keywords missing: {missing}")
    print("\nWORDS (RMS onset refined):")
    for i, w in enumerate(refined):
        d0 = w["t0"] - w["whisper_t0"]
        d1 = w["t1"] - w["whisper_t1"]
        print(f"  {i:02d}: {w['t0']:6.3f} - {w['t1']:6.3f} (dt0={d0:+.3f} dt1={d1:+.3f} p={w['p']:.2f}) {w['w']}")


if __name__ == "__main__":
    s, o, tr = build_trimmed_vo()
    _, dur, db = rms_profile_10ms(VO_OUT)
    run_whisper(s, dur, tr, db)
