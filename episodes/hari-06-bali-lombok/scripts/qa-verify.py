import json
import struct
import subprocess
from pathlib import Path
import numpy as np
from faster_whisper import WhisperModel

EP = Path(__file__).resolve().parent.parent
MP4 = EP / "hari-06-bali-lombok.mp4"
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
    print("=== FINAL MP4 VACUUM BEAT ===")
    print(f"  pre (21.70-22.02s): {mdb(21.70, 22.02):.1f} dBFS")
    print(f"  vac (22.075-22.140s): {mdb(22.075, 22.140):.1f} dBFS")
    print(f"  hit (22.155-22.520s): {mdb(22.155, 22.520):.1f} dBFS")
    print(f"  jump: {mdb(22.155, 22.520) - mdb(22.075, 22.140):+.1f} dB")
    print(f"  speech RMS (0.1-5.6s): {mdb(0.1, 5.6):.1f} dBFS | natural pause bed (16.10-16.50s): {mdb(16.10, 16.50):.1f} dBFS")
    print(f"  VO vs bed delta: {mdb(0.1, 5.6) - mdb(16.10, 16.50):+.1f} dB")

    # 6. Seamless Loop Frame 0 vs Last Frame pixel MAE check!
    f0 = np.frombuffer(
        subprocess.run(["ffmpeg", "-v", "error", "-i", str(MP4), "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1"], capture_output=True, check=True).stdout,
        dtype=np.uint8,
    ).reshape(1920, 1080, 3).astype(np.float32)
    fLast = np.frombuffer(
        subprocess.run(["ffmpeg", "-v", "error", "-ss", "31.66", "-i", str(MP4), "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1"], capture_output=True, check=True).stdout,
        dtype=np.uint8,
    ).reshape(1920, 1080, 3).astype(np.float32)
    print(f"=== SEAMLESS LOOP MAE (Frame 0 vs Frame 950) === {np.mean(np.abs(f0 - fLast)):.2f} / 255")

    # 7. Extract sequential motion strips & high-fps bursts directly from encoded MP4!
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", "0", "-t", "16", "-i", str(MP4), "-vf", "fps=3,scale=180:320,tile=8x6", "-frames:v", "1", "-q:v", "3", str(QA / "motion_part1_3fps.jpg")], check=True)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", "16", "-t", "15.7", "-i", str(MP4), "-vf", "fps=3,scale=180:320,tile=8x6", "-frames:v", "1", "-q:v", "3", str(QA / "motion_part2_3fps.jpg")], check=True)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", "21.85", "-t", "2.0", "-i", str(MP4), "-vf", "fps=8,scale=216:384,tile=4x4", "-frames:v", "1", "-q:v", "3", str(QA / "burst_trench_8fps.jpg")], check=True)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", "29.90", "-t", "1.80", "-i", str(MP4), "-vf", "fps=6,scale=216:384,tile=4x3", "-frames:v", "1", "-q:v", "3", str(QA / "burst_loop_end_6fps.jpg")], check=True)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(MP4), "-frames:v", "1", str(QA / "_f0.png")], check=True)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", "31.66", "-i", str(MP4), "-frames:v", "1", str(QA / "_flast.png")], check=True)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(QA / "_flast.png"), "-i", str(QA / "_f0.png"), "-filter_complex", "[0:v]scale=360:640[a];[1:v]scale=360:640[b];[a][b]hstack", "-q:v", "3", str(QA / "loop_compare.jpg")], check=True)
    (QA / "_f0.png").unlink(missing_ok=True)
    (QA / "_flast.png").unlink(missing_ok=True)
    print("Motion strips & loop_compare.jpg saved to qa/.")

    # 8. Whisper audit directly on FINAL MP4 mixed audio track
    a16 = np.frombuffer(
        subprocess.run(["ffmpeg", "-v", "error", "-i", str(MP4), "-f", "f32le", "-ac", "1", "-ar", "16000", "pipe:1"], capture_output=True, check=True).stdout,
        dtype=np.float32,
    ).copy()
    model = WhisperModel("small", device="cpu", compute_type="int8")
    kws_num = ["bali", "lombok", "35", "burung", "120", "asia", "jurang", "300", "kering"]
    segs1, _ = model.transcribe(a16, language="id", vad_filter=False)
    t1 = " ".join(s.text.strip() for s in segs1)
    segs2, _ = model.transcribe(
        a16, language="id", vad_filter=False,
        initial_prompt=(
            "Bali ke Lombok cuma tiga puluh lima kilometer, tapi kenapa hewan yang kamu lihat kayak beda planet? "
            "Burung pun sanggup terbang lewat, tapi tetap enggak nyebrang! "
            "Rahasianya ada di Zaman Es dua puluh ribu tahun lalu, saat laut dunia turun seratus dua puluh meter. "
            "Sumatera, Jawa, Kalimantan, sampai Bali kering menyatu sama benua Asia, "
            "tapi Selat Lombok adalah jurang laut sedalam tiga ratus meter berarus ganas yang tak pernah kering! "
            "Tembok gaib ini membelah Nusantara sampai sekarang, makanya..."
        ),
    )
    t2 = " ".join(s.text.strip() for s in segs2)
    print("\n=== WHISPER FINAL MP4 (unbiased small) ===")
    print(" ", t1)
    print("  missing core:", [k for k in kws_num if k not in t1.lower()])
    print("=== WHISPER FINAL MP4 (prompted small) ===")
    print(" ", t2)
    kws_txt = ["bali", "lombok", "kilometer", "burung", "zaman es", "meter", "sumatera", "jawa", "kalimantan", "asia", "jurang", "arus", "kering", "nusantara"]
    print("  missing txt:", [k for k in kws_txt if k not in t2.lower()])


if __name__ == "__main__":
    main()
