# Prepare Master VO for Hari 02 (episodes/vo-hari-02-planet.wav)
# - ZERO time-stretch (1.00x) to preserve 100% natural voice & prosody.
# - Trims ONLY leading low-level silence floor (0.000 -> 0.110s, <-55 dB) so Hook starts crisp at ~0.04s.
# - Keeps all natural internal phrasing pauses & breaths intact (zero risk of clipping consonants/breaths).
# - Pads tiny tail so video ends at exact 30 fps frame boundary: 34.20s (1026 frames, dead_tail ~0.18s <= 0.35s).
# - Outputs 48 kHz mono PCM s16le to audio/vo_timed.wav with gentle 65 Hz highpass rumble cleanup.
# - Runs faster-whisper (small, language="id", word_timestamps=True) both unbiased & domain-prompted
#   and refines word onsets/offsets with 10 ms RMS energy (-42/-38 dB).

import json
import subprocess
import wave
from pathlib import Path
import numpy as np

EP_ROOT = Path(__file__).resolve().parent.parent
WORKSPACE_ROOT = EP_ROOT.parent.parent
VO_SRC = WORKSPACE_ROOT / "episodes" / "vo-hari-02-planet.wav"
AUDIO_DIR = EP_ROOT / "audio"
VO_OUT = AUDIO_DIR / "vo_timed.wav"
WORDS_OUT = AUDIO_DIR / "vo_whisper_raw.json"
META_OUT = AUDIO_DIR / "vo_meta.json"

TARGET_SR = 48000
TRIM_LEAD_SEC = 0.110  # raw 0.00-0.11s is -56..-66 dB; raw onset of "Semua" is at 0.15s -> timed 0.04s
TARGET_DURATION = 34.20  # 1026 frames @ 30 fps; last raw speech 34.13s -> timed 34.02s -> dead_tail 0.18s

REQUIRED_KEYWORDS = [
    "planet", "tata sur", "bumi", "bulan", "jupiter",
    "11", "405", "380", "km", "menyelip", "4000", "4.000",
]

FULL_PROMPT = (
    "Semua planet di tata surya ternyata muat kalau dijajarkan di antara Bumi dan Bulan. "
    "Terdengar mustahil buat kamu, kan? Apalagi lebar Jupiter saja sebelas kali Bumi. "
    "Tapi saat Bulan di titik terjauhnya, jaraknya tembus 405.500 kilometer. "
    "Kalau diameter tujuh planet lain dijumlahkan, totalnya cuma 380.000 kilometer. "
    "Bahkan kembaran Bumi kamu pun masih muat ikut menyelip, dengan sisa 4.000 kilometer lebih. "
    "Jadi ruang kosong langit malam segila itu, sampai-sampai..."
)


def wav_duration(p: Path) -> float:
    with wave.open(str(p), "rb") as w:
        return w.getnframes() / float(w.getframerate())


def load_pcm_f32(path: Path, sr_out: int) -> np.ndarray:
    proc = subprocess.run(
        [
            "ffmpeg", "-v", "error", "-i", str(path),
            "-f", "f32le", "-acodec", "pcm_f32le",
            "-ac", "1", "-ar", str(sr_out), "pipe:1",
        ],
        capture_output=True,
        check=True,
    )
    return np.frombuffer(proc.stdout, dtype=np.float32).copy()


def rms_db_frames(x: np.ndarray, sr: int, hop_sec: float = 0.01) -> np.ndarray:
    hop = int(sr * hop_sec)
    n = len(x) // hop
    rms = np.sqrt(np.mean(x[: n * hop].reshape(n, hop) ** 2, axis=1))
    return 20.0 * np.log10(np.maximum(rms, 1e-12))


def build_vo():
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    src_dur = wav_duration(VO_SRC)
    fc = (
        f"[0:a]atrim=start={TRIM_LEAD_SEC:.6f}:end={src_dur:.6f},asetpts=PTS-STARTPTS,"
        f"afade=t=in:st=0:d=0.008,"
        f"highpass=f=65,"
        f"apad=whole_dur={TARGET_DURATION:.4f},atrim=0:{TARGET_DURATION:.4f}"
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
    print(f"VO_OUT: {VO_OUT.name} ({out_dur:.4f}s) | lead_trim={TRIM_LEAD_SEC:.3f}s | stretch=1.00x")
    return src_dur, out_dur


def analyze_energy():
    x48 = load_pcm_f32(VO_OUT, TARGET_SR)
    db = rms_db_frames(x48, TARGET_SR, 0.01)
    active = np.where(db > -42.0)[0]
    first_on = round(float(active[0] * 0.01), 3)
    last_off = round(float((active[-1] + 1) * 0.01), 3)
    dead_tail = round(len(x48) / TARGET_SR - last_off, 3)

    pauses = []
    i = 0
    while i < len(db):
        if db[i] < -42.0:
            j = i
            while j < len(db) and db[j] < -42.0:
                j += 1
            dur = (j - i) * 0.01
            if dur >= 0.14:
                pauses.append({
                    "start": round(i * 0.01, 3),
                    "end": round(j * 0.01, 3),
                    "dur": round(dur, 3),
                    "minDb": round(float(db[i:j].min()), 1),
                    "meanDb": round(float(db[i:j].mean()), 1),
                })
            i = j
        else:
            i += 1
    print(f"RMS bounds (>-42 dB): first={first_on:.3f}s last={last_off:.3f}s dead_tail={dead_tail:.3f}s")
    for p in pauses:
        print(f"  pause {p['start']:6.3f} -> {p['end']:6.3f} ({p['dur']:.3f}s) min={p['minDb']}dB mean={p['meanDb']}dB")
    return db, first_on, last_off, dead_tail, pauses


def snap_rms_onset(db: np.ndarray, t_approx: float, back=0.12, fwd=0.45, thr=-38.0) -> float:
    i0 = max(0, int(round((t_approx - back) * 100)))
    i1 = min(len(db), int(round((t_approx + fwd) * 100)))
    for i in range(i0, i1):
        if db[i] > thr and db[min(i + 1, len(db) - 1)] > thr - 4.0:
            return round(i * 0.01, 3)
    return round(t_approx, 3)


def run_whisper(src_dur, out_dur, db, first_on, last_off, dead_tail, pauses):
    from faster_whisper import WhisperModel
    audio16 = load_pcm_f32(VO_OUT, 16000)
    model = WhisperModel("small", device="cpu", compute_type="int8")

    # Pass 1: unbiased transcription (no prompt)
    segs_raw, _ = model.transcribe(audio16, language="id", word_timestamps=True, vad_filter=False)
    raw_words = []
    raw_text_parts = []
    for s in segs_raw:
        raw_text_parts.append(s.text.strip())
        if s.words:
            for w in s.words:
                raw_words.append({
                    "start": round(float(w.start), 3),
                    "end": round(float(w.end), 3),
                    "word": w.word.strip(),
                    "prob": round(float(w.probability), 3),
                })
    raw_text = " ".join(raw_text_parts)

    # Pass 2: domain-guided prompt ONLY for cleaner word-boundary alignment
    segs_ali, _ = model.transcribe(
        audio16, language="id", word_timestamps=True, vad_filter=False, initial_prompt=FULL_PROMPT
    )
    ali_words = []
    ali_text_parts = []
    for s in segs_ali:
        ali_text_parts.append(s.text.strip())
        if s.words:
            for w in s.words:
                ali_words.append({
                    "start": round(float(w.start), 3),
                    "end": round(float(w.end), 3),
                    "word": w.word.strip(),
                    "prob": round(float(w.probability), 3),
                })
    ali_text = " ".join(ali_text_parts)

    # RMS onset refinement for sentence-opening / post-pause words
    pause_ends = [p["end"] for p in pauses if p["dur"] >= 0.18]
    rms_corrections = []
    for idx, w in enumerate(ali_words):
        if idx == 0:
            snapped = first_on
            if abs(snapped - w["start"]) >= 0.02:
                rms_corrections.append({"idx": idx, "word": w["word"], "whisper": w["start"], "rms": snapped})
                w["start_raw"] = w["start"]
                w["start"] = snapped
                w["rmsOnsetVerified"] = True
            else:
                w["rmsOnsetVerified"] = True
            continue
        prev_end = ali_words[idx - 1]["end"]
        idx_s = max(0, min(len(db) - 1, int(round(w["start"] * 100))))
        if (w["start"] - prev_end) >= 0.14 or db[idx_s] < -38.0:
            best_pe = None
            for pe in pause_ends:
                if abs(pe - w["start"]) <= 0.45:
                    best_pe = pe
                    break
            if best_pe is not None and db[idx_s] < -36.0:
                snapped = snap_rms_onset(db, best_pe, back=0.06, fwd=0.30, thr=-38.0)
                if abs(snapped - w["start"]) >= 0.02:
                    rms_corrections.append({"idx": idx, "word": w["word"], "whisper": w["start"], "rms": snapped})
                    w["start_raw"] = w["start"]
                    w["start"] = snapped
                    w["rmsOnsetVerified"] = True
                    if w["end"] <= w["start"]:
                        w["end"] = round(w["start"] + 0.18, 3)

    # Also compute exact 10ms RMS onset/offset of the key SFX pocket after "380.000 km"
    sfx_pocket = max((p for p in pauses if 23.0 <= p["start"] <= 24.5), key=lambda p: p["dur"], default=None)

    print("\nUnbiased transcript:", raw_text)
    print("Aligned transcript :", ali_text)
    print(f"SFX pocket detected: {sfx_pocket}")
    print(f"RMS corrections ({len(rms_corrections)}): {rms_corrections}")
    print("\nALIGNED WORDS:")
    for idx, w in enumerate(ali_words):
        flag = " *RMS" if w.get("rmsOnsetVerified") else ""
        print(f"  {idx:02d}: {w['start']:6.3f} -> {w['end']:6.3f}  ({w['prob']:.2f})  {w['word']}{flag}")

    WORDS_OUT.write_text(
        json.dumps({"unbiased": raw_words, "aligned": ali_words}, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )
    meta = {
        "source": str(VO_SRC.name),
        "timed": str(VO_OUT.name),
        "sourceDuration": round(src_dur, 4),
        "timedDuration": round(out_dur, 4),
        "trimLeadSec": TRIM_LEAD_SEC,
        "stretchFactor": 1.0,
        "firstOnset": first_on,
        "lastOffset": last_off,
        "deadTail": dead_tail,
        "sfxPocket": sfx_pocket,
        "pauses": pauses,
        "rmsCorrections": rms_corrections,
        "unbiasedTranscript": raw_text,
        "alignedTranscript": ali_text,
        "wordCount": len(ali_words),
        "wordsPerSec": round(len(ali_words) / (last_off - first_on), 2),
    }
    META_OUT.write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    s_dur, o_dur = build_vo()
    db, fo, lo, dt, sil = analyze_energy()
    run_whisper(s_dur, o_dur, db, fo, lo, dt, sil)
