"""top_all.py [NAME...] [--install]: the walkers seen from overhead, for the
maps crossed on foot (the Epsilon encampment and Soltaris).

Renders each party member from straight above (--top in blender_sprite.py),
16x16, five frames: standing, then the four of the walk, facing the top of
the frame. Into art/3d/top/NAME_top.png, with a contact sheet of them all at
art/3d/top/all.png. --install copies each into assets/ as NAME_top.png, which
the game loads (main.js) and draws for whoever the party has on screen.
The NES-size proportions (--nes) and the character files' "nes" blocks are
used as for the side sprites. Run with the ComfyUI venv python (Pillow).
"""
import subprocess, sys, os, shutil
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../.."))
OUT = f"{ROOT}/art/3d/top"
PX = 22  # a 1.8 m figure's height in pixels at this scale: about 12 across the shoulders from above
PEOPLE = "jasper michael atlas thomas malloc judas burke alan".split()
RIG = {"atlas": "atlas_slim", "thomas": "thomas_detail"}  # as in nes_all.py

args = [a for a in sys.argv[1:] if not a.startswith("--")]
install = "--install" in sys.argv
os.makedirs(OUT, exist_ok=True)
for n in args or PEOPLE:
    out = f"{OUT}/{n}_top.png"
    cmd = ["blender", "-b", "-P", f"{ROOT}/tools/art/blender_sprite.py", "--", f"{ROOT}/art/raw/3d/{RIG.get(n, n)}_rig.blend",
           f"{ROOT}/tools/art/chars/{n}.json", out, "--w", "16", "--h", "16", "--px", str(PX), "--scale", "8", "--nes", "--top"]
    r = subprocess.run(cmd, capture_output=True, text=True)
    bad = [l for l in r.stdout.splitlines() + r.stderr.splitlines() if "Error" in l or "Traceback" in l]
    if bad or not os.path.exists(out):
        print("FAILED", n, *bad[-6:], sep="\n  ")
        continue
    if install:
        shutil.copy(out, f"{ROOT}/assets/{n}_top.png")
    print("done", n, flush=True)

from PIL import Image
done = [n for n in PEOPLE if os.path.exists(f"{OUT}/{n}_top.png")]
sheet = Image.new("RGBA", (80, 16 * len(done)), (40, 40, 48, 255))
for i, n in enumerate(done):
    sheet.alpha_composite(Image.open(f"{OUT}/{n}_top.png").convert("RGBA"), (0, 16 * i))
sheet.resize((sheet.width * 6, sheet.height * 6), Image.NEAREST).save(f"{OUT}/all.png")
