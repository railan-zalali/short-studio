# Generate dramatic prosody-tuned Indonesian VO for pilot-zach-wajan V2,
# assemble with tight cinematic action pockets (hook <= 1.8s, dead tail <= 0.30s),
# and audit 100% keyword articulation + word timestamps using faster-whisper.

import asyncio
import json
import subprocess
import wave
from pathlib import Path
import numpy as np
import edge_tts

ROOT = Path(__file__).resolve().parent.parent
AUDIO_DIR = ROOT / "audio"
TMP_DIR = AUDIO_DIR / "_vo_v2_tmp"
VO_OUT = AUDIO_DIR / "vo_v2_timed.wav"
WORDS_OUT = AUDIO_DIR / "vo_v2_words.json"
SEGMENTS_OUT = AUDIO_DIR / "vo_v2_segments.json"

VOICE = "id-ID-ArdiNeural"
SAMPLE_RATE = 48000

# Tight Shorts pacing (~3.1 w/s): hook <= 1.8s, dramatic energy contour, dead-tail = 0.28s
BEATS = [
    {
        "id": "hook",
        "text": "Wajan game nahan peluru, sanggup tahan panah?",
        "rate": "+22%",
        "pitch": "+5Hz",
        "gap_after": 0.14,
    },
    {
        "id": "setup",
        "text": "Panah melesat dua ratus kilometer per jam. Banyak mengira besi pasti menang.",
        "rate": "+16%",
        "pitch": "+1Hz",
        "gap_after": 0.14,
    },
    {
        "id": "twist",
        "text": "Padahal bukan bahannya, tapi ketebalannya! Empat setengah mili lawan nol koma enam.",
        "rate": "+15%",
        "pitch": "-1Hz",
        "gap_after": 0.16,
    },
    {
        "id": "skillet_pre",
        "text": "Di wajan besi cor tebal,",
        "rate": "+14%",
        "pitch": "+2Hz",
        "gap_after": 0.54,  # 100ms vacuum drop + slow-mo CLANG + hairline crack impact pocket
    },
    {
        "id": "skillet_post",
        "text": "panah mental, tapi besi cor getas, bikin retak dan tangan terhentak!",
        "rate": "+15%",
        "pitch": "+3Hz",
        "gap_after": 0.16,
    },
    {
        "id": "pot_pre",
        "text": "Sementara di panci aluminium tipis,",
        "rate": "+15%",
        "pitch": "+1Hz",
        "gap_after": 0.38,  # sharp pierce-in & violent exit-tear pocket
    },
    {
        "id": "pot_post",
        "text": "langsung jebol tembus!",
        "rate": "+18%",
        "pitch": "+5Hz",
        "gap_after": 0.18,
    },
    {
        "id": "cta",
        "text": "Kalau pakai busur compound baja, menurutmu wajan ini kuat atau pecah?",
        "rate": "+14%",
        "pitch": "+3Hz",
        "gap_after": 0.28,  # crisp dead-tail <= 0.35s (Rule 1.4)
    },
]

REQUIRED_KEYWORDS = [
    "wajan", "peluru", "panah", "besi", "ketebalannya",
    "mental", "retak", "tangan", "panci", "tipis", "tembus", "pecah",
]


def run_ffmpeg(args):
    subprocess.run(["ffmpeg", "-y", "-v", "error", *args], check=True)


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


async def synth_beats():
    TMP_DIR.mkdir(parents=True, exist_ok=True)
    beat_files = []
    for i, b in enumerate(BEATS):
        mp3_path = TMP_DIR / f"{i:02d}_{b['id']}.mp3"
        wav_path = TMP_DIR / f"{i:02d}_{b['id']}.wav"
        comm = edge_tts.Communicate(
            text=b["text"],
            voice=VOICE,
            rate=b["rate"],
            pitch=b["pitch"],
        )
        await comm.save(str(mp3_path))
        # Decode to 48 kHz mono PCM, trim silence tightly, crisp vocal presence polish
        run_ffmpeg([
            "-i", str(mp3_path),
            "-af", (
                "highpass=f=80,"
                "silenceremove=start_periods=1:start_duration=0.008:start_threshold=-40dB,"
                "areverse,"
                "silenceremove=start_periods=1:start_duration=0.008:start_threshold=-40dB,"
                "areverse,"
                "equalizer=f=3200:t=q:w=1.4:g=2.2,"
                "acompressor=threshold=-18dB:ratio=2.4:attack=6:release=90:makeup=2dB,"
                "afade=t=in:st=0:d=0.006"
            ),
            "-ar", str(SAMPLE_RATE),
            "-ac", "1",
            "-c:a", "pcm_s16le",
            str(wav_path),
        ])
        dur = wav_duration(wav_path)
        beat_files.append((b, wav_path, dur))
        print(f"  [{i:02d} {b['id']:13s}] dur={dur:.3f}s | {b['text']}")
    return beat_files


def assemble_vo(beat_files):
    lead_in = 0.05
    t_cursor = lead_in
    timeline = []
    filter_parts = []
    inputs = []

    for idx, (b, wav_path, dur) in enumerate(beat_files):
        inputs.extend(["-i", str(wav_path)])
        delay_ms = int(round(t_cursor * 1000))
        filter_parts.append(f"[{idx}:a]adelay={delay_ms}|{delay_ms},apad=pad_dur=30[a{idx}]")
        timeline.append({
            "id": b["id"],
            "text": b["text"],
            "start": round(t_cursor, 4),
            "end": round(t_cursor + dur, 4),
            "dur": round(dur, 4),
            "gap_after": b["gap_after"],
        })
        t_cursor += dur + b["gap_after"]

    total_dur = round(t_cursor, 3)
    mix_inputs = "".join(f"[a{i}]" for i in range(len(beat_files)))
    filter_complex = (
        ";".join(filter_parts)
        + f";{mix_inputs}amix=inputs={len(beat_files)}:normalize=0:duration=longest,"
        + f"atrim=0:{total_dur:.4f},asetpts=PTS-STARTPTS"
    )

    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    run_ffmpeg([
        *inputs,
        "-filter_complex", filter_complex,
        "-ar", str(SAMPLE_RATE),
        "-ac", "1",
        "-c:a", "pcm_s16le",
        str(VO_OUT),
    ])

    meta = {
        "voice": VOICE,
        "total_duration": total_dur,
        "hook_duration": timeline[0]["dur"],
        "dead_tail": BEATS[-1]["gap_after"],
        "word_count": sum(len(b["text"].split()) for b in BEATS),
        "words_per_sec": round(sum(len(b["text"].split()) for b in BEATS) / total_dur, 2),
        "segments": timeline,
    }
    SEGMENTS_OUT.write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")
    print(
        f"\nAssembled {VO_OUT} | total={total_dur:.3f}s | hook={meta['hook_duration']:.3f}s | "
        f"words={meta['word_count']} ({meta['words_per_sec']} w/s)"
    )
    return meta


def audit_with_whisper():
    from faster_whisper import WhisperModel
    print("\nRunning faster-whisper audit (small, language='id', numpy 16kHz input)...")
    audio_np = load_audio_16k_f32(VO_OUT)
    model = WhisperModel("small", device="cpu", compute_type="int8")
    segments, _info = model.transcribe(
        audio_np,
        language="id",
        word_timestamps=True,
        vad_filter=False,
    )
    words = []
    full_text_parts = []
    for seg in segments:
        full_text_parts.append(seg.text.strip())
        if seg.words:
            for w in seg.words:
                words.append({
                    "start": round(float(w.start), 3),
                    "end": round(float(w.end), 3),
                    "word": w.word.strip(),
                })
    full_text = " ".join(full_text_parts)
    WORDS_OUT.write_text(json.dumps(words, indent=2, ensure_ascii=False), encoding="utf-8")
    print("Whisper Transcript:\n ", full_text)

    lower = full_text.lower()
    missing = [kw for kw in REQUIRED_KEYWORDS if kw not in lower]
    panas_bug = "panas" in lower
    print(f"Keywords check: missing={missing}, 'panas'_misheard={panas_bug}")
    if missing or panas_bug:
        print("WARNING: Articulation audit flagged issue!")
    else:
        print("PASS: 100% of required keywords heard clearly by Whisper!")
    return words, full_text


async def main():
    beat_files = await synth_beats()
    assemble_vo(beat_files)
    audit_with_whisper()
    for f in TMP_DIR.glob("*"):
        f.unlink(missing_ok=True)
    try:
        TMP_DIR.rmdir()
    except OSError:
        pass


if __name__ == "__main__":
    asyncio.run(main())
