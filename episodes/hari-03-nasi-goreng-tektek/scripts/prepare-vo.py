# Prepare Hari 3 original VO (episodes/vo-hari-03-nasi-goreng.wav)
# - ZERO time-stretch (1.00x)
# - Trims ONLY dead lead silence, pure -240 dB digital zero in the SFX pocket,
#   and quiet silence (-52..-89 dB) before CTA; pads clean tail (~0.29s dead-tail).
# - Outputs 48 kHz mono PCM s16le to output/vo_timed.wav
# - Runs faster-whisper (small, language="id", word_timestamps=True)
# - Refines word onsets/offsets with 10 ms RMS energy (-42 dB threshold)

import json
import subprocess
import wave
from pathlib import Path
import numpy as np

EP_ROOT = Path(__file__).resolve().parent.parent
VO_SRC = EP_ROOT.parent / "vo-hari-03-nasi-goreng.wav"
OUT_DIR = EP_ROOT / "output"
VO_OUT = OUT_DIR / "vo_timed.wav"
WORDS_OUT = OUT_DIR / "vo_words_raw.json"
META_OUT = OUT_DIR / "vo_meta.json"

TARGET_SR = 48000

# Cut strictly inside silence:
# - Lead 0.000..0.210 (-68..-81 dB) -> leaves 0.05s before speech onset (0.26s raw)
# - SFX pocket digital zero 25.300..25.520 (-240 dB) -> leaves ~0.46s pocket between "api." & "Melahirkan"
# - Pre-CTA quiet pause 31.020..31.280 (-52..-89 dB) -> keeps tiny breath at 31.33s, total pause ~0.46s
KEEP_RANGES = [
    (0.210, 25.300),
    (25.520, 31.020),
    (31.280, 35.7848),
]
TAIL_PAD_SEC = 0.210  # raw tail after last syllable (35.70s) is 0.085s -> total dead-tail ~0.295s

REQUIRED_KEYWORDS = [
    "resepnya", "nasi goreng", "bumbu", "kacap", "kecap", "300", "tiga ratus",
    "derajat", "kompor", "minyak", "api", "aroma", "karamelisasi",
]


def wav_duration(p: Path) -> float:
    with wave.open(str(p), "rb") as w:
        return w.getnframes() / float(w.getframerate())


def build_vo():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    src_dur = wav_duration(VO_SRC)
    parts = []
    labels = []
    for i, (a, b) in enumerate(KEEP_RANGES):
        dur = b - a
        parts.append(
            f"[0:a]atrim=start={a:.4f}:end={b:.4f},asetpts=PTS-STARTPTS,"
            f"afade=t=in:st=0:d=0.008,afade=t=out:st={dur - 0.008:.4f}:d=0.008[s{i}]"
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
    print(f"VO src: {VO_SRC.name} ({src_dur:.4f}s)")
    print(f"VO out: {VO_OUT} ({out_dur:.4f}s) | delta={out_dur - src_dur:+.4f}s | stretch=1.00x")
    return src_dur, out_dur


def load_pcm_f32(path: Path, sr_out: int):
    proc = subprocess.run(
        [
            "ffmpeg", "-v", "error", "-i", str(path),
            "-f", "f32le", "-acodec", "pcm_f32le",
            "-ac", "1", "-ar", str(sr_out), "pipe:1",
        ],
        capture_output=True, check=True,
    )
    return np.frombuffer(proc.stdout, dtype=np.float32).copy()


def rms_db_frames(x: np.ndarray, sr: int, hop_sec: float = 0.01):
    hop = int(sr * hop_sec)
    n = len(x) // hop
    rms = np.sqrt(np.mean(x[: n * hop].reshape(n, hop) ** 2, axis=1))
    return 20.0 * np.log10(np.maximum(rms, 1e-12))


def find_onset_near(db, t_est, search_back=0.12, search_fwd=0.22, thr=-42.0, hop=0.01):
    i0 = max(0, int((t_est - search_back) / hop))
    i1 = min(len(db) - 1, int((t_est + search_fwd) / hop))
    # Find transition from < thr to >= thr (require 2 consecutive frames >= thr)
    for i in range(i0, i1):
        if db[i] >= thr and db[min(i + 1, len(db) - 1)] >= thr - 3:
            if i == 0 or db[i - 1] < thr:
                return round(i * hop, 3)
    return None


def main():
    src_dur, out_dur = build_vo()

    # Compute 10 ms RMS curve at 48 kHz
    x48 = load_pcm_f32(VO_OUT, TARGET_SR)
    db = rms_db_frames(x48, TARGET_SR, 0.01)
    active = np.where(db > -42.0)[0]
    first_on = round(float(active[0] * 0.01), 3)
    last_off = round(float((active[-1] + 1) * 0.01), 3)
    dead_tail = round(out_dur - last_off, 3)
    print(f"RMS bounds (>-42 dB): first_onset={first_on:.3f}s  last_offset={last_off:.3f}s  dead_tail={dead_tail:.3f}s")

    # Find pauses >= 0.15s @ -42 dB
    pauses = []
    i = 0
    while i < len(db):
        if db[i] < -42.0:
            j = i
            while j < len(db) and db[j] < -42.0:
                j += 1
            if (j - i) * 0.01 >= 0.15:
                pauses.append({
                    "start": round(i * 0.01, 3),
                    "end": round(j * 0.01, 3),
                    "dur": round((j - i) * 0.01, 3),
                    "minDb": round(float(db[i:j].min()), 1),
                    "meanDb": round(float(db[i:j].mean()), 1),
                })
            i = j
        else:
            i += 1
    print("Pauses (>=0.15s @ -42 dB):")
    for p in pauses:
        print(f"  {p['start']:6.3f} -> {p['end']:6.3f} ({p['dur']:.3f}s) min={p['minDb']}dB mean={p['meanDb']}dB")

    # Transcribe with faster-whisper small
    from faster_whisper import WhisperModel
    audio16 = load_pcm_f32(VO_OUT, 16000)
    model = WhisperModel("small", device="cpu", compute_type="int8")
    segments, info = model.transcribe(
        audio16, language="id", word_timestamps=True, vad_filter=False
    )
    segs = []
    words = []
    for s in segments:
        segs.append({"start": round(float(s.start), 3), "end": round(float(s.end), 3), "text": s.text.strip()})
        if s.words:
            for w in s.words:
                words.append({
                    "start": round(float(w.start), 3),
                    "end": round(float(w.end), 3),
                    "word": w.word.strip(),
                    "prob": round(float(w.probability), 3),
                })

    # RMS onset refinement for sentence-opening / post-pause words
    rms_corrections = []
    for idx, w in enumerate(words):
        prev_end = words[idx - 1]["end"] if idx > 0 else 0.0
        if idx == 0 or (w["start"] - prev_end) >= 0.14:
            # Check if there's a pause ending near w["start"]
            best = None
            for p in pauses:
                if abs(p["end"] - w["start"]) <= 0.35:
                    best = p["end"]
                    break
            if best is None and idx == 0:
                best = first_on
            if best is not None and abs(best - w["start"]) >= 0.025:
                rms_corrections.append({"idx": idx, "word": w["word"], "whisperStart": w["start"], "rmsStart": best})
                old_s = w["start"]
                w["whisperStart"] = old_s
                w["start"] = best
                w["rmsOnsetVerified"] = True
                if w["end"] <= w["start"]:
                    w["end"] = round(w["start"] + 0.18, 3)

    # Specifically check post-SFX-pocket word ("Melahirkan") with fine RMS scan
    sfx_p = max((p for p in pauses if p["minDb"] <= -100.0), key=lambda p: p["dur"], default=None)
    print(f"\nSFX pocket detected: {sfx_p}")
    print(f"RMS onset corrections: {rms_corrections}")

    # Also print fine 10ms RMS around key boundaries
    for lbl, a, b in [("LEAD", 0.0, 0.25), ("SFX_POCKET", 24.75, 25.60), ("PRE_CTA", 30.40, 31.25), ("TAIL", 34.75, out_dur)]:
        i0 = max(0, int(a / 0.01)); i1 = min(len(db), int(b / 0.01))
        vals = [f"{k*0.01:.2f}:{db[k]:.0f}" for k in range(i0, i1, 2)]
        print(f"  {lbl}: " + " ".join(vals[:18]))
        if len(vals) > 18:
            print("    " + " ".join(vals[18:]))

    WORDS_OUT.write_text(json.dumps(words, indent=2, ensure_ascii=False), encoding="utf-8")
    meta = {
        "source": str(VO_SRC),
        "timed": str(VO_OUT),
        "sourceDuration": round(src_dur, 4),
        "timedDuration": round(out_dur, 4),
        "stretchFactor": 1.0,
        "keepRangesRaw": KEEP_RANGES,
        "tailPadSec": TAIL_PAD_SEC,
        "firstOnset": first_on,
        "lastOffset": last_off,
        "deadTail": dead_tail,
        "sfxPocket": sfx_p,
        "pauses": pauses,
        "rmsCorrections": rms_corrections,
        "segments": segs,
        "transcript": " ".join(s["text"] for s in segs),
    }
    META_OUT.write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")

    print("\nSEGMENTS:")
    for s in segs:
        print(f"  [{s['start']:6.3f} -> {s['end']:6.3f}] {s['text']}")
    print("\nWORDS:")
    for idx, w in enumerate(words):
        flag = " *RMS" if w.get("rmsOnsetVerified") else ""
        print(f"  {idx:02d}: {w['start']:6.3f} -> {w['end']:6.3f}  ({w['prob']:.2f})  {w['word']}{flag}")


if __name__ == "__main__":
    main()
