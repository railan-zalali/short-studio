# Helper faster-whisper + koreksi onset RMS -42 dB untuk aplikasi TTS short-studio.
# Menghasilkan audit kata kunci + struktur words_ref.json (short-studio.words_ref.v2).

import json
import re
import subprocess
import sys
import wave
from pathlib import Path
import numpy as np


def rms_profile_10ms(wav_path: Path):
    with wave.open(str(wav_path), "rb") as w:
        sr = w.getframerate()
        nch = w.getnchannels()
        raw = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
        if nch > 1:
            raw = raw.reshape(-1, nch).mean(axis=1)
    win = max(1, int(sr * 0.01))
    nwin = len(raw) // win
    rms = np.sqrt(np.mean(raw[: nwin * win].reshape(nwin, win) ** 2, axis=1))
    db = 20.0 * np.log10(np.maximum(rms, 1e-7))
    return sr, len(raw) / float(sr), db


def snap_onset_rms(words, db, total_dur):
    refined = []
    n = len(db)
    for idx, w in enumerate(words):
        t0, t1 = w["start"], w["end"]
        prev_end = words[idx - 1]["end"] if idx > 0 else 0.0
        if idx == 0 or (t0 - prev_end) >= 0.12:
            lo = int(max(0, (0.0 if idx == 0 else max(prev_end + 0.02, t0 - 0.15)) * 100))
            hi = int(min(n - 1, min(t1 - 0.02, t0 + 0.30) * 100))
            hits = np.where(db[lo : hi + 1] > -42.0)[0]
            if len(hits) > 0:
                t0 = round(float((lo + int(hits[0])) * 0.01), 3)
        next_start = words[idx + 1]["start"] if idx + 1 < len(words) else total_dur
        if idx == len(words) - 1 or (next_start - t1) >= 0.12:
            lo = int(max(0, (t0 + 0.04) * 100))
            hi = int(min(n - 1, min(next_start - 0.01, t1 + 0.18) * 100))
            hits = np.where(db[lo : hi + 1] > -42.0)[0]
            if len(hits) > 0:
                t1 = round(float((lo + int(hits[-1]) + 1) * 0.01), 3)
        refined.append({
            "word": w["word"],
            "start": t0,
            "end": max(t1, round(t0 + 0.08, 3)),
            "prob": w["prob"],
            "rmsOnsetVerified": True,
        })
    return refined


def _norm_tok(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", s.lower())


def find_ghost_cut(wav_path: Path, ghost_word_count: int, first_ghost_word: str):
    _, total_dur, db = rms_profile_10ms(wav_path)
    proc = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(wav_path), "-f", "f32le", "-acodec", "pcm_f32le", "-ac", "1", "-ar", "16000", "pipe:1"],
        capture_output=True,
        check=True,
    )
    audio16 = np.frombuffer(proc.stdout, dtype=np.float32).copy()

    from faster_whisper import WhisperModel
    model = WhisperModel("small", device="cpu", compute_type="int8")
    segments, _ = model.transcribe(audio16, language="id", word_timestamps=True, vad_filter=False)

    raw_words = []
    for seg in segments:
        for w in (seg.words or []):
            raw_words.append({
                "word": w.word.strip(),
                "start": round(float(w.start), 3),
                "end": round(float(w.end), 3),
                "prob": round(float(w.probability), 3),
            })

    refined = snap_onset_rms(raw_words, db, total_dur)
    target_tok = _norm_tok(first_ghost_word)
    n_words = len(refined)
    cut_idx = None

    # Cari token pertama ghost-head di rentang tail transkripsi
    search_start = max(1, n_words - max(ghost_word_count + 3, 6))
    for i in range(search_start, n_words):
        tok = _norm_tok(refined[i]["word"])
        if target_tok and (tok == target_tok or (len(target_tok) >= 4 and (tok.startswith(target_tok[:4]) or target_tok.startswith(tok[:4])))):
            cut_idx = i
            break

    method = "whisper_rms_exact"
    if cut_idx is None:
        if n_words > ghost_word_count:
            cut_idx = n_words - ghost_word_count
            method = "whisper_rms_tail_count"
        else:
            print(json.dumps({"error": "Not enough words to locate ghost head", "wordCount": n_words, "totalDur": round(total_dur, 3)}))
            sys.exit(1)

    prev_end = refined[cut_idx - 1]["end"]
    ghost_start = refined[cut_idx]["start"]

    # Pilih lembah RMS terendah di antara akhir Beat 5 & onset kata pertama Ghost Head
    win_lo = max(0, int(max(prev_end - 0.02, 0.0) * 100))
    win_hi = min(len(db) - 1, int(min(ghost_start + 0.01, total_dur) * 100))
    if win_hi >= win_lo:
        valley_idx = win_lo + int(np.argmin(db[win_lo : win_hi + 1]))
        cut_sec = round(float(valley_idx * 0.01), 3)
    else:
        cut_sec = round(float(max(prev_end, ghost_start - 0.015)), 3)

    # Jaga agar titik potong berada pada batas aman
    cut_sec = round(float(min(max(cut_sec, prev_end - 0.01), max(prev_end, ghost_start))), 3)

    print(json.dumps({
        "cutSec": cut_sec,
        "method": method,
        "matchedWord": refined[cut_idx]["word"],
        "prevWord": refined[cut_idx - 1]["word"],
        "prevEnd": prev_end,
        "ghostStart": ghost_start,
        "totalDur": round(total_dur, 3),
    }, ensure_ascii=False))


def main():
    if len(sys.argv) >= 2 and sys.argv[1] == "--find-cut":
        if len(sys.argv) < 5:
            print(json.dumps({"error": "Usage: tts-whisper.py --find-cut <wav_path> <ghost_word_count> <first_ghost_word>"}))
            sys.exit(2)
        find_ghost_cut(Path(sys.argv[2]), int(sys.argv[3]), sys.argv[4])
        return

    if len(sys.argv) < 2:
        print(json.dumps({"error": "Usage: tts-whisper.py <wav_path> [meta_json_path]"}))
        sys.exit(2)

    wav_path = Path(sys.argv[1])
    meta_path = Path(sys.argv[2]) if len(sys.argv) > 2 else wav_path.with_suffix(".meta.json")
    meta = json.loads(meta_path.read_text(encoding="utf-8")) if meta_path.exists() else {}

    _, total_dur, db = rms_profile_10ms(wav_path)
    proc = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(wav_path), "-f", "f32le", "-acodec", "pcm_f32le", "-ac", "1", "-ar", "16000", "pipe:1"],
        capture_output=True,
        check=True,
    )
    audio16 = np.frombuffer(proc.stdout, dtype=np.float32).copy()

    from faster_whisper import WhisperModel
    model = WhisperModel("small", device="cpu", compute_type="int8")
    segments, _ = model.transcribe(audio16, language="id", word_timestamps=True, vad_filter=False)

    raw_words = []
    parts = []
    for seg in segments:
        parts.append(seg.text.strip())
        for w in (seg.words or []):
            raw_words.append({
                "word": w.word.strip(),
                "start": round(float(w.start), 3),
                "end": round(float(w.end), 3),
                "prob": round(float(w.probability), 3),
            })

    refined = snap_onset_rms(raw_words, db, total_dur)
    transcript = " ".join(parts).strip()
    lower = transcript.lower()

    keywords = meta.get("keywords") or []
    keyword_checks = [
        {"keyword": kw, "found": kw.lower() in lower}
        for kw in keywords
    ]
    missing = [k["keyword"] for k in keyword_checks if not k["found"]]

    pocket = meta.get("sfxPocketRange") or {}
    pocket_start = pocket.get("start")
    pocket_end = pocket.get("end")

    words_ref = {
        "schema": "short-studio.words_ref.v2",
        "episodeId": meta.get("fileName", wav_path.name).replace("vo-", "").replace(".wav", ""),
        "sourceAudio": f"audio/{wav_path.name}",
        "stretchFactor": 1.0,
        "sfxPocket": {
            "anchorWord": pocket.get("anchorWord", ""),
            "start": pocket_start,
            "vacuumEnd": round(pocket_start + 0.09, 3) if isinstance(pocket_start, (int, float)) else None,
            "end": pocket_end,
        },
        "words": refined,
    }

    out = {
        "transcript": transcript,
        "wordCount": len(refined),
        "durationSec": round(total_dur, 3),
        "keywordChecks": keyword_checks,
        "keywordsMissing": missing,
        "keywordsPass": len(missing) == 0,
        "wordsRef": words_ref,
    }
    print(json.dumps(out, ensure_ascii=False))


if __name__ == "__main__":
    main()
