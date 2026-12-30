# Layer A + Layer B QA verification suite for Hari 5 v3 FINAL MP4 (hari-05-charge-hp-final.mp4).
# Audits technical specs, loudnorm LUFS/TP, +faststart, decode errors, vacuum beat drop,
# Whisper ASR on final MP4 audio, and builds 2.5fps motion strips + 8fps hero/loop bursts.

import json
import re
import struct
import subprocess
from pathlib import Path
import numpy as np

EP_ROOT = Path(__file__).resolve().parent.parent
MP4 = EP_ROOT / "hari-05-charge-hp-final.mp4"
STEM = EP_ROOT / "stem-musik-sfx-final.wav"
MASTER = EP_ROOT / "audio" / "master_mix_v3.wav"
QA_DIR = EP_ROOT / "qa" / "final-v3"
QA_DIR.mkdir(parents=True, exist_ok=True)

REQUIRED_KEYWORDS = [
    "dua puluh", "persen", "lemot", "80", "baterai",
    "arus", "grafit", "logam", "membran",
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

    dec = run(["ffmpeg", "-v", "error", "-i", str(MP4), "-f", "null", "-"])
    dec_errs = dec.stderr.strip()
    report["decode_errors"] = dec_errs
    print(f"Decode errors: {len(dec_errs)} chars {'(CLEAN!)' if not dec_errs else dec_errs[:200]}")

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

    def measure_band_db(audio_path: Path, t0: float, t1: float):
        p = subprocess.run([
            "ffmpeg", "-v", "error", "-ss", f"{t0:.4f}", "-t", f"{t1 - t0:.4f}",
            "-i", str(audio_path), "-f", "f32le", "-acodec", "pcm_f32le", "-ac", "1", "-ar", "48000", "pipe:1",
        ], capture_output=True, check=True)
        a = np.frombuffer(p.stdout, dtype=np.float32)
        rms = float(np.sqrt(np.mean(a ** 2) + 1e-12))
        return round(20.0 * np.log10(max(rms, 1e-9)), 2)

    for label, pth in [("stem", STEM), ("master", MASTER)]:
        if pth.exists():
            pre_db = measure_band_db(pth, 18.72, 19.10)
            vac_db = measure_band_db(pth, 19.135, 19.212)
            hit_db = measure_band_db(pth, 19.225, 19.420)
            report[f"vacuum_check_{label}"] = {
                "pre_db": pre_db,
                "vacuum_db": vac_db,
                "hit_db": hit_db,
                "drop_db": round(vac_db - pre_db, 2),
                "jump_db": round(hit_db - vac_db, 2),
            }
            print(f"Vacuum Beat ({label}):", report[f"vacuum_check_{label}"])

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
        print(f"  saved strip: {out_p.name}")

    build_strip("motion_part1_2p5fps.jpg", 0.0, 14.4, 2.5, 6, 6)
    build_strip("motion_part2_2p5fps.jpg", 14.4, 13.9, 2.5, 6, 6)
    build_strip("burst_hook_8fps.jpg", 1.15, 1.5, 8.0, 6, 2)
    build_strip("burst_dendrite_8fps.jpg", 18.95, 1.5, 8.0, 6, 2)
    build_strip("burst_loop_8fps.jpg", 26.85, 1.45, 8.0, 6, 2)

    (QA_DIR / "qa_metrics.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\nSaved {QA_DIR / 'qa_metrics.json'}")


if __name__ == "__main__":
    main()
