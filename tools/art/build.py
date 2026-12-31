"""Put the chosen hi-res art in the game.

  build.py

For each art/candidates/<asset>/ that still has a PNG in it, copies the
lowest-numbered one to assets/hd/<asset>.png; picking is deleting the others.
An empty folder, or none, leaves the old art in use. Writes
assets/hd/manifest.json, the list the game loaded hi-res sheets from (src/hd.js,
since taken out: see README.md), and checks each sheet's size against the old
one's: twice it, or for a sheet whose frames are bigger than twice the old ones
(people: jobs.PERSON_FRAME), the same number of frames at that size. For those
the manifest also gives the frame sizes and where the head starts, which
src/hd.js needed.
"""


import json, shutil, sys
from pathlib import Path
import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from jobs import JOBS

ROOT = Path(__file__).resolve().parents[2]
CAND, HD = ROOT / "art" / "candidates", ROOT / "assets" / "hd"


def frame_of(asset):
    """The hi-res frame size and frame count a job gives an asset, or None."""
    for job in JOBS.values():
        if asset in job["outputs"]:
            return job["frames"][asset], len(job["outputs"][asset])
    return None


def main():
    HD.mkdir(exist_ok=True)
    for old in HD.glob("*.png"):
        old.unlink()
    chosen, frames = [], {}
    for d in sorted(p for p in CAND.iterdir() if p.is_dir()) if CAND.exists() else []:
        pngs = sorted(d.glob("*.png"), key=lambda p: int(p.stem) if p.stem.isdigit() else 99)
        if not pngs:
            continue
        asset = f"{d.name}.png"
        w, h = Image.open(ROOT / "assets" / asset).size
        img = Image.open(pngs[0])
        W, H = img.size
        geo = frame_of(d.name)
        if geo and geo[0] != (2 * w // geo[1], 2 * h):
            (FW, FH), n = geo
            if (W, H) != (FW * n, FH):
                print(f"skipped {d.name}: {pngs[0].name} is {W}x{H}, wanted {FW * n}x{FH}")
                continue
            rows = np.nonzero(np.array(img.convert("RGBA"))[:, :FW, 3].any(1))[0]
            frames[asset] = {"old": [w // n, h], "hd": [FW, FH], "head": int(rows.min()) if len(rows) else 0}
        elif (W, H) != (w * 2, h * 2):
            print(f"skipped {d.name}: {pngs[0].name} is {W}x{H}, wanted {w * 2}x{h * 2}")
            continue
        shutil.copy(pngs[0], HD / asset)
        chosen.append(asset)
        print(f"{d.name}: {pngs[0].name}" + ("" if len(pngs) == 1 else f" (of {len(pngs)}, not picked yet)"))
    (HD / "manifest.json").write_text(json.dumps({"sheets": chosen, "frames": frames}, indent=1) + "\n")


if __name__ == "__main__":
    main()
