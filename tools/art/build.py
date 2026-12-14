"""Put the chosen hi-res art in the game.

  build.py

For each art/candidates/<asset>/ that still has a PNG in it, copies the
lowest-numbered one to assets/hd/<asset>.png; picking is deleting the others.
An empty folder, or none, leaves the old art in use. Writes
assets/hd/manifest.json, the list the game loads hi-res sheets from (src/hd.js),
and checks that each sheet is exactly twice the size of the old one.
"""
import json, shutil
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
CAND, HD = ROOT / "art" / "candidates", ROOT / "assets" / "hd"


def main():
    HD.mkdir(exist_ok=True)
    for old in HD.glob("*.png"):
        old.unlink()
    chosen = []
    for d in sorted(p for p in CAND.iterdir() if p.is_dir()) if CAND.exists() else []:
        pngs = sorted(d.glob("*.png"), key=lambda p: int(p.stem) if p.stem.isdigit() else 99)
        if not pngs:
            continue
        asset = f"{d.name}.png"
        w, h = Image.open(ROOT / "assets" / asset).size
        W, H = Image.open(pngs[0]).size
        if (W, H) != (w * 2, h * 2):
            print(f"skipped {d.name}: {pngs[0].name} is {W}x{H}, wanted {w * 2}x{h * 2}")
            continue
        shutil.copy(pngs[0], HD / asset)
        chosen.append(asset)
        print(f"{d.name}: {pngs[0].name}" + ("" if len(pngs) == 1 else f" (of {len(pngs)}, not picked yet)"))
    (HD / "manifest.json").write_text(json.dumps({"sheets": chosen}, indent=1) + "\n")


if __name__ == "__main__":
    main()
