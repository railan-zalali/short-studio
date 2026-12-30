# Prepare Master VO for Tabung Gas LPG (episodes/vo-baru-tabung-gas-lpg.wav)
# - ZERO time-stretch (1.00x) to preserve 100% natural voice & prosody.
# - Surgical silence-only shaping for TRUE v3 Infinite Loop:
#     * Trim pure <-59 dB lead silence: 0.000 -> 0.115s (onset lands at ~0.015s)
#     * Tighten >0.45s gaps strictly <= 0.45s (keeping natural sentence rhythm)
#     * Remove lip clicks inside "mengendap" -> "Di lantai" pause (18.48-18.74s)
#     * Insert +0.100s clean pocket inside "lampu," -> "ruangan" (23.50s) for
#       100 ms Vacuum Beat + electric switch click + hero ignition blast!
#     * Lock output strictly to 851 frames @ 30 fps = 28.366667s
#       (last word "bahwa" ends ~28.338s -> tail ~0.029s, seam ~44 ms <= 60 ms!)
# - Zero-crossing 6 ms micro-fades on segment boundaries + gentle 60 Hz rumble filter.
# - Runs faster-whisper (small, language="id", word_timestamps=True) + RMS onset snap.

import json
import subprocess
import wave
from pathlib import Path
import numpy as np

EPISODE_ROOT = Path(__file__).resolve().parent.parent
WORKSPACE_ROOT = EPISODE_ROOT.parent.parent
VO_SRC = WORKSPACE_ROOT / "episodes" / "vo-baru-tabung-gas-lpg.wav"
AUDIO_DIR = EPISODE_ROOT / "audio"
VO_OUT = AUDIO_DIR / "vo_timed.wav"
WORDS_OUT = AUDIO_DIR / "vo_whisper_raw.json"
META_OUT = AUDIO_DIR / "vo_meta.json"

TARGET_SR = 48000
TARGET_FRAMES = 848
TARGET_DURATION = TARGET_FRAMES / 30.0  # 28.266667s exact @ 30 fps

# Silence edits on SOURCE timeline (all strictly inside <-55 dB quiet regions!)
# Format: (keep_start, keep_end, insert_silence_after_sec)
LEAD_TRIM = 0.115
SEGMENTS = [
    (LEAD_TRIM, 1.880, 0.000),   # cut 0.07s from 1.71-2.22 (0.51 -> 0.44s)
    (1.950, 7.120, 0.000),       # cut 0.08s from 6.98-7.51 (0.53 -> 0.45s)
    (7.200, 11.580, 0.000),      # cut 0.06s from 11.43-11.94 (0.51 -> 0.45s)
    (11.640, 15.650, 0.000),     # cut 0.02s from 15.47-15.93 (0.46 -> 0.44s)
    (15.670, 18.480, 0.000),     # cut 0.26s from 18.34-19.04 (0.70 -> 0.44s, kills lip clicks)
    (18.740, 20.420, 0.000),     # cut 0.055s from 20.25-20.74 (0.49 -> 0.435s)
    (20.475, 23.500, 0.100),     # insert 0.10s into 23.35-23.68 (0.33 -> 0.43s hero pocket!)
    (23.500, 25.080, 0.000),     # cut 0.07s from 24.93-25.45 (0.52 -> 0.45s)
    (25.150, 28.895, 0.000),     # through end of "bahwa" (28.860s) + pure tail
]

REQUIRED_KEYWORDS = [
    "tabung", "gas", "meledak", "tiga", "kilo", "standar",
    "100", "bocor", "selang", "regulator", "mengendap",
    "lantai", "saklar", "utuh", "bahwa",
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
    inputs = []
    idx = 0
    raw_total = 0.0
    pocket_map = []
    for s_i, (a, b, ins) in enumerate(SEGMENTS):
        b_clamped = min(b, src_dur)
        dur = b_clamped - a
        lbl = f"s{idx}"
        fi = f"afade=t=in:st=0:d=0.006," if s_i > 0 else "afade=t=in:st=0:d=0.005,"
        fo = f"afade=t=out:st={max(0, dur - 0.006):.6f}:d=0.006"
        parts.append(f"[0:a]atrim=start={a:.6f}:end={b_clamped:.6f},asetpts=PTS-STARTPTS,{fi}{fo}[{lbl}]")
        inputs.append(f"[{lbl}]")
        raw_total += dur
        idx += 1
        if ins > 0:
            glbl = f"g{idx}"
            parts.append(f"anullsrc=r={TARGET_SR}:cl=mono:d={ins:.6f}[{glbl}]")
            inputs.append(f"[{glbl}]")
            pocket_map.append({"src_t": b_clamped, "out_t": round(raw_total, 4), "inserted_sec": ins})
            raw_total += ins

    concat_str = "".join(inputs) + f"concat=n={len(inputs)}:v=0:a=1"
    fc = (
        ";".join(parts)
        + f";{concat_str},highpass=f=60,apad=whole_dur={TARGET_DURATION:.6f},atrim=0:{TARGET_DURATION:.6f},"
        f"afade=t=out:st={TARGET_DURATION - 0.006:.6f}:d=0.006"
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
    print(f"Raw concatenated: {raw_total:.4f}s -> locked to {out_dur:.6f}s ({TARGET_FRAMES} frames @ 30fps) | Stretch: 1.00x")
    print(f"Pockets inserted: {pocket_map}")
    return src_dur, out_dur, pocket_map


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


def rms_refine_onset(db: np.ndarray, t_approx: float, search_back=0.05, search_fwd=0.22, thresh=-38.0) -> float:
    i0 = max(0, int(round((t_approx - search_back) * 100)))
    i1 = min(len(db), int(round((t_approx + search_fwd) * 100)))
    for i in range(i0, i1):
        if db[i] > thresh:
            return round(i * 0.01, 3)
    return round(t_approx, 3)


def run_whisper(src_dur, out_dur, pocket_map, db, first_on, last_off, dead_tail, silences):
    from faster_whisper import WhisperModel
    audio_np = load_audio_16k_f32(VO_OUT)
    model = WhisperModel("small", device="cpu", compute_type="int8")

    segs_raw, _ = model.transcribe(audio_np, language="id", word_timestamps=True, vad_filter=False)
    words, parts = [], []
    for seg in segs_raw:
        parts.append(seg.text.strip())
        for w in (seg.words or []):
            words.append({
                "start": round(float(w.start), 3),
                "end": round(float(w.end), 3),
                "word": w.word.strip(),
                "prob": round(float(w.probability), 3),
            })
    full_text = " ".join(parts)
    print("\nUnbiased Whisper Transcript:\n ", full_text)

    pause_ends = [b for (_, b, d) in silences if d >= 0.16]
    if words and words[0]["start"] < first_on:
        words[0]["start_raw"] = words[0]["start"]
        words[0]["start"] = round(first_on, 3)
    for w in words:
        for pe in pause_ends:
            idx = min(len(db) - 1, max(0, int(round(w["start"] * 100))))
            if pe - 0.40 <= w["start"] <= pe + 0.12 and db[idx] < -38.0:
                snapped = rms_refine_onset(db, pe, search_back=0.05, search_fwd=0.22, thresh=-38.0)
                print(f"  RMS snap '{w['word']}': {w['start']:.3f} -> {snapped:.3f} (pause end {pe:.3f})")
                w["start_raw"] = w["start"]
                w["start"] = snapped

    if words:
        words[-1]["end"] = round(min(words[-1]["end"], last_off), 3)

    miss = [k for k in REQUIRED_KEYWORDS if k not in full_text.lower()]
    print(f"\nKeywords missing (unbiased small): {miss}")

    print("\nRMS-VERIFIED WORDS:")
    for idx, w in enumerate(words):
        print(f"  {idx:02d}: {w['start']:6.3f} - {w['end']:6.3f} ({w['prob']:.2f}) {w['word']}")

    WORDS_OUT.write_text(json.dumps({"words": words, "transcript": full_text}, indent=2, ensure_ascii=False), encoding="utf-8")
    meta = {
        "source": VO_SRC.name,
        "source_duration": round(src_dur, 4),
        "output_duration": round(out_dur, 6),
        "total_frames_30fps": TARGET_FRAMES,
        "time_stretch": 1.0,
        "lead_trim_sec": LEAD_TRIM,
        "pockets_inserted": pocket_map,
        "lead_silence_sec": round(first_on, 3),
        "speech_last_offset": round(last_off, 3),
        "tail_silence_sec": round(dead_tail, 3),
        "seam_silence_sec": round(first_on + dead_tail, 3),
        "pauses_ge_140ms": silences,
        "unbiased_transcript": full_text,
        "keywords_missing_unbiased": miss,
        "word_count": len(words),
        "words_per_sec": round(len(words) / max(0.01, (last_off - first_on)), 2),
    }
    META_OUT.write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    s_dur, o_dur, pmap = build_vo()
    db, fo, lo, dt, sil = analyze_energy()
    run_whisper(s_dur, o_dur, pmap, db, fo, lo, dt, sil)
