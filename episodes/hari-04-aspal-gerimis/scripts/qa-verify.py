import json
import struct
import subprocess
from pathlib import Path
import numpy as np
from faster_whisper import WhisperModel

EP = Path(__file__).resolve().parent.parent
MP4 = EP / "hari-04-aspal-gerimis.mp4"
QA = EP / "qa"
QA.mkdir(parents=True, exist_ok=True)


def rms_db(arr):
    return float(20 * np.log10(max(1e-6, float(np.sqrt(np.mean(arr ** 2))))))


def main():
    # 1. ffprobe specs
    p = subprocess.run(
        ["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", str(MP4)],
        capture_output=True, text=True, check=True,
    )
    info = json.loads(p.stdout)
    print("=== FFPROBE ===")
    print("duration:", info["format"]["duration"], "size_MB:", round(int(info["format"]["size"]) / 1024 / 1024, 2), "bit_rate:", info["format"]["bit_rate"])
    for s in info["streams"]:
        dim = f"{s.get('width')}x{s.get('height')}" if s["codec_type"] == "video" else f"{s.get('sample_rate')}Hz {s.get('channels')}ch"
        print(" ", s["codec_type"], s["codec_name"], s.get("pix_fmt"), dim, "fps:", s.get("avg_frame_rate"), "nb_frames:", s.get("nb_frames"))

    # 2. +faststart check (moov before mdat)
    atoms = []
    with open(MP4, "rb") as f:
        pos = 0
        while pos < 80_000_000 and len(atoms) < 6:
            f.seek(pos)
            hdr = f.read(8)
            if len(hdr) < 8:
                break
            sz, typ = struct.unpack(">I4s", hdr)
            name = typ.decode("latin1")
            atoms.append((name, sz, pos))
            if sz == 0:
                break
            if sz == 1:
                sz = struct.unpack(">Q", f.read(8))[0]
            pos += sz
    print("=== MP4 ATOMS (faststart) ===", atoms)

    # 3. Full decode test
    dec = subprocess.run(["ffmpeg", "-v", "error", "-i", str(MP4), "-f", "null", "-"], capture_output=True, text=True)
    print("=== FULL DECODE ===", "CLEAN (0 errors)" if dec.returncode == 0 and not dec.stderr else dec.stderr)

    # 4. EBU R128 loudness & True Peak on final MP4
    eb = subprocess.run(["ffmpeg", "-nostats", "-i", str(MP4), "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True)
    eb_lines = [l.strip() for l in eb.stderr.splitlines() if any(k in l for k in ("I:", "LRA:", "Peak:"))]
    print("=== EBUR128 (FINAL MP4) ===")
    for l in eb_lines[-4:]:
        print(" ", l)

    # 5. Vacuum beat + VO active level check directly on FINAL MP4 decoded audio
    mp4_48 = np.frombuffer(
        subprocess.run(["ffmpeg", "-v", "error", "-i", str(MP4), "-f", "f32le", "-ac", "1", "-ar", "48000", "pipe:1"], capture_output=True, check=True).stdout,
        dtype=np.float32,
    )
    def mdb(a, b):
        return rms_db(mp4_48[int(a * 48000):int(b * 48000)])
    print(f"=== FINAL MP4 VACUUM BEAT ===")
    print(f"  pre (21.10-21.38s): {mdb(21.10, 21.38):.1f} dBFS")
    print(f"  vac (21.425-21.49s): {mdb(21.425, 21.490):.1f} dBFS")
    print(f"  hit (21.50-21.82s): {mdb(21.50, 21.82):.1f} dBFS")
    print(f"  jump: {mdb(21.50, 21.82) - mdb(21.425, 21.490):+.1f} dB")
    # Measure VO-vs-bed in silence gap vs speech segment
    print(f"  speech RMS (0.2-5.1s): {mdb(0.2, 5.1):.1f} dBFS | pause RMS (21.42-21.49s): {mdb(21.42, 21.49):.1f} dBFS | natural pause (17.1-17.6s bed only): {mdb(17.1, 17.6):.1f} dBFS")

    # 6. Extract sequential motion strips & high-fps bursts directly from encoded MP4!
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", "0", "-t", "16", "-i", str(MP4), "-vf", "fps=3,scale=180:320,tile=8x6", "-frames:v", "1", "-q:v", "3", str(QA / "motion_part1_3fps.jpg")], check=True)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", "16", "-t", "16.2", "-i", str(MP4), "-vf", "fps=3,scale=180:320,tile=8x7", "-frames:v", "1", "-q:v", "3", str(QA / "motion_part2_3fps.jpg")], check=True)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", "21.25", "-t", "2.0", "-i", str(MP4), "-vf", "fps=8,scale=216:384,tile=4x4", "-frames:v", "1", "-q:v", "3", str(QA / "burst_hero_impact_8fps.jpg")], check=True)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", "0.00", "-t", "2.67", "-i", str(MP4), "-vf", "fps=6,scale=216:384,tile=4x4", "-frames:v", "1", "-q:v", "3", str(QA / "burst_hook_6fps.jpg")], check=True)
    print("Motion strips saved to qa/.")

    # 7. Whisper audit directly on FINAL MP4 mixed audio track
    a16 = np.frombuffer(
        subprocess.run(["ffmpeg", "-v", "error", "-i", str(MP4), "-f", "f32le", "-ac", "1", "-ar", "16000", "pipe:1"], capture_output=True, check=True).stdout,
        dtype=np.float32,
    ).copy()
    model = WhisperModel("small", device="cpu", compute_type="int8")
    kws = ["aspal", "licin", "gerimis", "pori", "oli", "karet", "mengapung", "sabun", "cengkeram", "ban", "menepi"]
    segs1, _ = model.transcribe(a16, language="id", vad_filter=False)
    t1 = " ".join(s.text.strip() for s in segs1)
    segs2, _ = model.transcribe(
        a16, language="id", vad_filter=False,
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
    t2 = " ".join(s.text.strip() for s in segs2)
    print("\n=== WHISPER FINAL MP4 (unbiased small) ===")
    print(" ", t1)
    print("  missing:", [k for k in kws if k not in t1.lower()])
    print("=== WHISPER FINAL MP4 (prompted small) ===")
    print(" ", t2)
    print("  missing:", [k for k in kws if k not in t2.lower()])


if __name__ == "__main__":
    main()
