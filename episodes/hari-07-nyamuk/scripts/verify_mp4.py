# Layer A + Layer B QA verification suite for Hari 7 FINAL MP4.
# Audits technical specs, loudnorm LUFS/TP, +faststart, decode errors, vacuum beat drop,
# Whisper ASR on final MP4 audio, and builds 2.5fps motion strips + 8fps hero/loop bursts.

import json
import re
import struct
import subprocess
from pathlib import Path
import numpy as np

EP_ROOT = Path(__file__).resolve().parent.parent
MP4 = EP_ROOT / "hari-07-nyamuk-final.mp4"
STEM = EP_ROOT / "stem-musik-sfx-final.wav"
QA_DIR = EP_ROOT / "qa" / "final"
QA_DIR.mkdir(parents=True, exist_ok=True)

REQUIRED_KEYWORDS = [
    "nyamuk", "jarum", "meringis", "enam", "pisau", "kulit",
    "sepasang", "bergerigi", "menggergaji", "ringan", "saraf", "gatal",
]


def check_faststart(path: Path):
    data = path.read_bytes()[:65536]
    pos = 0
    atoms = []
    while pos + 8 <= len(data):
        sz = struct.unpack(">I", data[pos:pos + 4])[0]
        name = data[pos + 4:pos + 8].decode("ascii", errors="replace")
        atoms.append(name)
        if sz < 8:
            break
        pos += sz
    moov_first = "moov" in atoms and ("mdat" not in atoms or atoms.index("moov") < atoms.index("mdat"))
    return moov_first, atoms[:6]


def run(cmd):
    return subprocess.run(cmd, capture_output=True, text=True, check=False)


def main():
    assert MP4.exists(), f"Missing {MP4}"
    report = {}

    # 1. ffprobe stream & container specs
    pr = run([
        "ffprobe", "-v", "error",
        "-show_entries", "format=duration,size,bit_rate:stream=codec_type,codec_name,width,height,r_frame_rate,avg_frame_rate,pix_fmt,sample_rate,channels,nb_frames,duration",
        "-of", "json", str(MP4),
    ])
    probe = json.loads(pr.stdout)
    report["probe"] = probe
    faststart_ok, atoms = check_faststart(MP4)
    report["faststart"] = {"ok": faststart_ok, "leading_atoms": atoms}
    print(f"MP4: {MP4.name} | size={int(probe['format']['size'])/1024/1024:.2f} MB | dur={float(probe['format']['duration']):.4f}s | faststart={faststart_ok} ({atoms})")
    for s in probe["streams"]:
        print("  stream:", s)

    # 2. Full decode integrity check
    dec = run(["ffmpeg", "-v", "error", "-i", str(MP4), "-f", "null", "-"])
    dec_errs = dec.stderr.strip()
    report["decode_errors"] = dec_errs
    print(f"Decode errors: {len(dec_errs)} chars {'(CLEAN!)' if not dec_errs else dec_errs[:200]}")

    # 3. Loudness (ebur128) & True Peak + volumedetect
    eb = run(["ffmpeg", "-i", str(MP4), "-af", "ebur128=peak=true", "-f", "null", "-"])
    m_i = re.findall(r"I:\s+([-\d.]+)\s+LUFS", eb.stderr)
    m_tp = re.findall(r"Peak:\s+([-\d.]+)\s+dBFS", eb.stderr)
    m_lra = re.findall(r"LRA:\s+([-\d.]+)\s+LU", eb.stderr)
    vd = run(["ffmpeg", "-i", str(MP4), "-af", "volumedetect", "-f", "null", "-"])
    m_max = re.findall(r"max_volume:\s+([-\d.]+)\s+dB", vd.stderr)
    m_mean = re.findall(r"mean_volume:\s+([-\d.]+)\s+dB", vd.stderr)
    report["loudness"] = {
        "integrated_lufs": float(m_i[-1]) if m_i else None,
        "true_peak_dbtp": float(m_tp[-1]) if m_tp else None,
        "lra_lu": float(m_lra[-1]) if m_lra else None,
        "max_volume_db": float(m_max[-1]) if m_max else None,
        "mean_volume_db": float(m_mean[-1]) if m_mean else None,
    }
    print("Loudness:", report["loudness"])

    # 4. Pre-Impact Vacuum Beat energy jump on stem-musik-sfx-final.wav (18.680-18.775 vs 18.775-18.920)
    def measure_band_db(audio_path: Path, t0: float, t1: float):
        p = subprocess.run([
            "ffmpeg", "-v", "error", "-ss", f"{t0:.4f}", "-t", f"{t1-t0:.4f}",
            "-i", str(audio_path), "-f", "f32le", "-acodec", "pcm_f32le", "-ac", "1", "-ar", "48000", "pipe:1",
        ], capture_output=True, check=True)
        a = np.frombuffer(p.stdout, dtype=np.float32)
        rms = float(np.sqrt(np.mean(a ** 2) + 1e-12))
        return round(20.0 * np.log10(max(rms, 1e-9)), 2)

    pre_saw = measure_band_db(STEM, 18.30, 18.64)
    vac_db = measure_band_db(STEM, 18.698, 18.765)
    hit_db = measure_band_db(STEM, 18.775, 18.920)
    report["vacuum_check_stem"] = {
        "pre_saw_db": pre_saw,
        "vacuum_db": vac_db,
        "hit_db": hit_db,
        "drop_db": round(vac_db - pre_saw, 2),
        "jump_db": round(hit_db - vac_db, 2),
    }
    print("Vacuum Beat (stem):", report["vacuum_check_stem"])

    # 5. Whisper ASR audit on final MP4 audio track
    from faster_whisper import WhisperModel
    p16 = subprocess.run([
        "ffmpeg", "-v", "error", "-i", str(MP4),
        "-f", "f32le", "-acodec", "pcm_f32le", "-ac", "1", "-ar", "16000", "pipe:1",
    ], capture_output=True, check=True)
    arr16 = np.frombuffer(p16.stdout, dtype=np.float32).copy()
    model = WhisperModel("small", device="cpu", compute_type="int8")
    segs, _ = model.transcribe(arr16, language="id", vad_filter=False)
    tx = " ".join(s.text.strip() for s in segs)
    low = tx.lower()
    hits = [k for k in REQUIRED_KEYWORDS if k in low]
    misses = [k for k in REQUIRED_KEYWORDS if k not in low]
    report["whisper_final_mp4"] = {"transcript": tx, "exact_hits": hits, "exact_misses": misses}
    print("Whisper final MP4:", tx)
    print("  hits:", hits)
    print("  misses:", misses)

    # 6. Layer B motion strips & 8fps hero/loop bursts (directly from encoded MP4!)
    def build_strip(out_name, start_s, dur_s, fps_s, cols, rows, tile_w=180, tile_h=320):
        out_p = QA_DIR / out_name
        cmd = [
            "ffmpeg", "-y", "-v", "error",
            "-ss", f"{start_s:.3f}", "-t", f"{dur_s:.3f}",
            "-i", str(MP4),
            "-vf", f"fps={fps_s},scale={tile_w}:{tile_h},tile={cols}x{rows}:margin=4:padding=4",
            "-frames:v", "1", "-q:v", "3", str(out_p),
        ]
        subprocess.run(cmd, check=True)
        print(f"  saved motion strip: {out_p.name}")

    build_strip("motion_part1_2p5fps.jpg", 0.0, 14.0, 2.5, 7, 5)
    build_strip("motion_part2_2p5fps.jpg", 14.0, 13.96, 2.5, 7, 5)
    build_strip("burst_hook_8fps.jpg", 0.0, 1.5, 8.0, 6, 2)
    build_strip("burst_saw_8fps.jpg", 15.0, 1.5, 8.0, 6, 2)
    build_strip("burst_hitstop_8fps.jpg", 18.4, 1.5, 8.0, 6, 2)
    build_strip("burst_saliva_8fps.jpg", 24.3, 1.5, 8.0, 6, 2)

    (QA_DIR / "qa_metrics_final.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\nSaved {QA_DIR / 'qa_metrics_final.json'}")


if __name__ == "__main__":
    main()
