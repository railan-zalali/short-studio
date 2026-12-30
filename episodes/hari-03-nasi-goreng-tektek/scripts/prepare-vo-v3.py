"""Prepare Hari 3 NEW VO (v3 Infinite Loop) at 1.00x (ZERO time-stretch).

Input : ../vo-baru-hari-03-nasi-goreng.wav (48 kHz mono PCM, read-only)
Output:
  - output/vo_v3_timed.wav       (48 kHz mono PCM, exact 847 frames = 28.233333 s)
  - output/vo_v3_words_raw.json  (faster-whisper language='id' + RMS onset corrected)
  - output/vo_v3_meta.json       (trim + silence + seam diagnostics)
"""
import json
import subprocess
import wave
from pathlib import Path
import numpy as np
from faster_whisper import WhisperModel

EP_DIR = Path(__file__).resolve().parent.parent
SRC_WAV = EP_DIR.parent / 'vo-baru-hari-03-nasi-goreng.wav'
OUT_DIR = EP_DIR / 'output'
OUT_WAV = OUT_DIR / 'vo_v3_timed.wav'
OUT_WORDS = OUT_DIR / 'vo_v3_words_raw.json'
OUT_META = OUT_DIR / 'vo_v3_meta.json'

FPS = 30
LEAD_CUT_SEC = 0.050          # removes pure -240 dB zero, keeps ~20 ms before onset (-36.8 dB @ 0.070 s)
TARGET_FRAMES = 847           # 847 / 30 = 28.233333 s (trim only pure -240 dB dead tail)
SR = 48000
TARGET_SAMPLES = round(TARGET_FRAMES / FPS * SR)


def read_wav_f32(path: Path):
    with wave.open(str(path), 'rb') as wf:
        sr, ch, sw, n = wf.getframerate(), wf.getnchannels(), wf.getsampwidth(), wf.getnframes()
        raw = wf.readframes(n)
    assert ch == 1 and sw == 2 and sr == SR, f'Unexpected WAV format: sr={sr}, ch={ch}, sw={sw}'
    return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0, sr


def write_wav_s16(path: Path, x: np.ndarray, sr: int = SR):
    path.parent.mkdir(parents=True, exist_ok=True)
    pcm = np.clip(np.round(x * 32767.0), -32768, 32767).astype(np.int16)
    with wave.open(str(path), 'wb') as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def rms_db_frames(x: np.ndarray, sr: int, hop_sec: float = 0.01):
    hop = int(sr * hop_sec)
    n = len(x) // hop
    frames = x[: n * hop].reshape(n, hop)
    rms = np.sqrt(np.mean(frames ** 2, axis=1) + 1e-12)
    return 20.0 * np.log10(rms + 1e-12)


def find_onset_near(db, t_est, search_back=0.12, search_fwd=0.22, thr=-42.0, hop=0.01):
    i_est = int(round(t_est / hop))
    i0 = max(0, int(round((t_est - search_back) / hop)))
    i1 = min(len(db) - 1, int(round((t_est + search_fwd) / hop)))
    # If already inside active speech, walk back gently only if near silence
    if i0 <= i_est < len(db) and db[i_est] > thr:
        # Walk back up to 0.06s to catch exact consonant start if previous frame was silence
        k = i_est
        while k > i0 and db[k - 1] > thr:
            k -= 1
        if k > i0:
            return round(k * hop, 3), True
        return round(t_est, 3), False
    # Otherwise search forward from i_est for first frame > thr
    for k in range(max(0, i_est), i1 + 1):
        if db[k] > thr:
            return round(k * hop, 3), True
    return round(t_est, 3), False


def find_last_active(db, thr=-42.0, hop=0.01):
    idx = np.where(db > thr)[0]
    return round((int(idx[-1]) + 1) * hop, 3) if len(idx) else 0.0


def find_first_active(db, thr=-42.0, hop=0.01):
    idx = np.where(db > thr)[0]
    return round(int(idx[0]) * hop, 3) if len(idx) else 0.0


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    x, sr = read_wav_f32(SRC_WAV)
    src_dur = len(x) / sr

    i_start = int(round(LEAD_CUT_SEC * sr))
    trimmed = x[i_start:].copy()
    if len(trimmed) >= TARGET_SAMPLES:
        out = trimmed[:TARGET_SAMPLES].copy()
    else:
        out = np.pad(trimmed, (0, TARGET_SAMPLES - len(trimmed)), mode='constant')

    # Micro zero-crossing fade (6 ms lead, 8 ms tail) so zero click/pop across loop seam
    fi = int(sr * 0.006)
    fo = int(sr * 0.008)
    out[:fi] *= np.linspace(0.0, 1.0, fi, dtype=np.float32)
    out[-fo:] *= np.linspace(1.0, 0.0, fo, dtype=np.float32)
    write_wav_s16(OUT_WAV, out, sr)

    db = rms_db_frames(out, sr, 0.01)
    first_act = find_first_active(db, -42.0, 0.01)
    last_act = find_last_active(db, -42.0, 0.01)
    out_dur = len(out) / sr
    tail_sil = round(out_dur - last_act, 4)

    # Decode via ffmpeg to 16 kHz float32 (bypasses PyAV metadata_errors bug)
    proc = subprocess.run(
        ['ffmpeg', '-v', 'error', '-i', str(OUT_WAV), '-f', 'f32le', '-ac', '1', '-ar', '16000', '-'],
        capture_output=True, check=True
    )
    audio_16k = np.frombuffer(proc.stdout, dtype=np.float32)

    model = WhisperModel('small', device='cpu', compute_type='int8')
    segments, _ = model.transcribe(audio_16k, language='id', word_timestamps=True, vad_filter=False, beam_size=5)

    words_raw = []
    full_text = []
    for seg in segments:
        full_text.append(seg.text.strip())
        if seg.words:
            for w in seg.words:
                txt = w.word.strip()
                t0, t1 = float(w.start), float(w.end)
                t0_corr, corr = find_onset_near(db, t0, search_back=0.12, search_fwd=0.22, thr=-42.0, hop=0.01)
                if t0_corr >= t1:
                    t0_corr = round(t0, 3)
                    corr = False
                words_raw.append({
                    'word': txt,
                    'startRaw': round(t0, 3),
                    'start': round(t0_corr, 3),
                    'end': round(t1, 3),
                    'prob': round(float(w.probability), 3),
                    'rmsCorrected': bool(corr and abs(t0_corr - t0) >= 0.015),
                })

    # Find internal silences >= 0.15 s (< -42 dB)
    silent = db < -42.0
    sil_segs = []
    i = 0
    while i < len(silent):
        if silent[i]:
            j = i
            while j < len(silent) and silent[j]:
                j += 1
            dur_s = (j - i) * 0.01
            if dur_s >= 0.15:
                sil_segs.append({'start': round(i * 0.01, 3), 'end': round(j * 0.01, 3), 'dur': round(dur_s, 3)})
            i = j
        else:
            i += 1

    meta = {
        'sourceWav': str(SRC_WAV),
        'sourceDurationSec': round(src_dur, 4),
        'timedWav': str(OUT_WAV),
        'stretchFactor': 1.0,
        'fps': FPS,
        'totalFrames': TARGET_FRAMES,
        'durationSec': round(out_dur, 6),
        'leadTrimmedSec': LEAD_CUT_SEC,
        'tailTrimmedSec': round(src_dur - LEAD_CUT_SEC - out_dur, 4),
        'leadSilenceSec': first_act,
        'lastActiveSec': last_act,
        'tailSilenceSec': tail_sil,
        'seamSilenceSec': round(first_act + tail_sil, 4),
        'silencesOver150ms': sil_segs,
        'transcript': ' '.join(full_text),
    }

    OUT_WORDS.write_text(json.dumps({'duration': round(out_dur, 6), 'transcript': ' '.join(full_text), 'words': words_raw}, indent=2, ensure_ascii=False), encoding='utf-8')
    OUT_META.write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding='utf-8')

    print(f"VO v3 timed: {OUT_WAV} ({out_dur:.4f}s, {TARGET_FRAMES} frames @ {FPS}fps, stretch=1.00x)")
    print(f"Seam silence: lead={first_act*1000:.0f}ms + tail={tail_sil*1000:.0f}ms = {(first_act+tail_sil)*1000:.0f}ms (target <=60ms)")
    print(f"Transcript: {meta['transcript']}")
    print(f"Silences >=150ms: {sil_segs}")
    print('Words:')
    for idx, w in enumerate(words_raw):
        flag = ' *RMS' if w['rmsCorrected'] else ''
        print(f"  [{idx:02d}] {w['start']:6.3f} -> {w['end']:6.3f} (raw {w['startRaw']:6.3f})  {w['word']:18s} p={w['prob']:.2f}{flag}")


if __name__ == '__main__':
    main()
