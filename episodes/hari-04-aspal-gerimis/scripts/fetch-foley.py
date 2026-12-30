# Fetches verified Public Domain / CC0 real recordings from Wikimedia Commons into audio/foley/
# and converts them cleanly to 48 kHz stereo PCM WAV for Hari 04 mixing.
import json
import subprocess
import urllib.parse
import urllib.request
from pathlib import Path

EP = Path(__file__).resolve().parent.parent
FOLEY_DIR = EP / "audio" / "foley"
FOLEY_DIR.mkdir(parents=True, exist_ok=True)
HEADERS = {"User-Agent": "short-studio-foley-fetcher/1.0 (https://localhost)"}


def fetch_commons_file(title: str, out_stem: str):
    params = urllib.parse.urlencode({
        "action": "query",
        "titles": f"File:{title}",
        "prop": "imageinfo",
        "iiprop": "url|extmetadata|mime|size",
        "format": "json",
    })
    url = f"https://commons.wikimedia.org/w/api.php?{params}"
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=20) as r:
        data = json.loads(r.read().decode("utf-8"))
    pages = list(data["query"]["pages"].values())
    ii = pages[0].get("imageinfo", [None])[0]
    if not ii:
        print(f"NOT FOUND: {title}")
        return None
    lic = ii.get("extmetadata", {}).get("LicenseShortName", {}).get("value", "unknown")
    sz = ii.get("size", 0)
    mime = ii.get("mime", "")
    durl = ii["url"]
    print(f"FOUND {title}: license={lic}, size={sz}, mime={mime}")
    if not any(tag in lic.lower() for tag in ("public domain", "cc0", "pd", "zero")):
        print(f"  SKIP (not PD/CC0): {lic}")
        return None
    raw = FOLEY_DIR / f"{out_stem}.src"
    req2 = urllib.request.Request(durl, headers=HEADERS)
    with urllib.request.urlopen(req2, timeout=30) as r2:
        raw.write_bytes(r2.read())
    dest = FOLEY_DIR / f"{out_stem}.wav"
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-i", str(raw), "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(dest)],
        check=True,
    )
    raw.unlink(missing_ok=True)
    dur_p = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(dest)],
        capture_output=True, text=True, check=True,
    )
    print(f"  -> saved {dest.name} ({float(dur_p.stdout.strip()):.2f}s, {dest.stat().st_size // 1024} KB)")
    return {"file": dest.name, "source": title, "license": lic, "url": durl}


def search_commons(query: str):
    p = urllib.parse.urlencode({
        "action": "query",
        "list": "search",
        "srnamespace": 6,
        "srsearch": f"{query} filetype:audio",
        "srlimit": 6,
        "format": "json",
    })
    req = urllib.request.Request(f"https://commons.wikimedia.org/w/api.php?{p}", headers=HEADERS)
    with urllib.request.urlopen(req, timeout=15) as r:
        res = json.loads(r.read().decode("utf-8"))["query"]["search"]
    return [x["title"].removeprefix("File:") for x in res]


def main():
    meta = []
    for title, stem in [
        ("Rain (1).ogg", "rain_shower_pd"),
        ("Rain.ogg", "rain_light_pd"),
        ("Motorbike 1.ogg", "motorbike_pd"),
        ("Jawa250 motorbike exhaust sound.ogg", "exhaust_pd"),
    ]:
        try:
            m = fetch_commons_file(title, stem)
            if m:
                meta.append(m)
        except Exception as e:
            print(f"ERR {title}: {e}")

    print("\nSearching Wikimedia Commons for splash / brake / skid / droplet PD/CC0...")
    for q in ["water splash", "water drop", "car brake", "tire", "screech"]:
        try:
            hits = search_commons(q)
            print(f"  {q}: {hits}")
            for h in hits[:3]:
                if any(k in h.lower() for k in ("splash", "drop", "drip", "skid", "tire", "brake", "screech")):
                    stem = q.replace(" ", "_") + "_" + "".join(c if c.isalnum() else "_" for c in h[:18]).strip("_").lower()
                    if not (FOLEY_DIR / f"{stem}.wav").exists():
                        m = fetch_commons_file(h, stem)
                        if m:
                            meta.append(m)
                            break
        except Exception as e:
            print(f"  SEARCH ERR {q}: {e}")

    (FOLEY_DIR / "licenses.json").write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\nDone! {len(meta)} verified PD/CC0 WAV files saved to {FOLEY_DIR}")


if __name__ == "__main__":
    main()
