"""fall_all.py [NAME...] [--install]: the party knocked down, for when one of them falls.

Renders each party member with --fall (blender_sprite.py): three frames, 40x32,
thrown back, nearly flat in the air, and lying on the back. Into
art/3d/fall/NAME_fall.png, with a contact sheet of them all at
art/3d/fall/all.png. --install copies each into assets/ as NAME_fall.png, which
the game loads (main.js) and draws (player.js, drawFallen). The NES-size
proportions (--nes) are used as for the other sprites. Four are rendered at a
time. Run with the ComfyUI venv python (Pillow).
"""
import subprocess, sys, os, shutil
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../.."))
OUT = f"{ROOT}/art/3d/fall"
W, H, PX = 40, 32, 30  # the scale of the 16x32 sheets (nes_all.py)
PEOPLE = "jasper michael atlas thomas malloc judas burke alan".split()
RIG = {"atlas": "atlas_slim", "thomas": "thomas_detail"}  # as in nes_all.py

args = [a for a in sys.argv[1:] if not a.startswith("--")]
install = "--install" in sys.argv
os.makedirs(OUT, exist_ok=True)


def render(n):
    out = f"{OUT}/{n}_fall.png"
    if os.path.exists(out):
        os.remove(out)  # so that a failure cannot pass for the last one
    cmd = ["blender", "-b", "-P", f"{ROOT}/tools/art/blender_sprite.py", "--", f"{ROOT}/art/raw/3d/{RIG.get(n, n)}_rig.blend",
           f"{ROOT}/tools/art/chars/{n}.json", out, "--w", str(W), "--h", str(H), "--px", str(PX), "--scale", "8", "--nes", "--fall"]
    # its own temporary folder: blender_sprite.py keeps its passes in a file of one name
    tmp = f"{OUT}/tmp_{n}"
    os.makedirs(tmp, exist_ok=True)
    r = subprocess.run(cmd, capture_output=True, text=True, env={**os.environ, "TMPDIR": tmp})
    shutil.rmtree(tmp)
    if not os.path.exists(out):
        print("FAILED", n, *(r.stdout.splitlines() + r.stderr.splitlines())[-8:], sep="\n  ")
        return
    if install:
        shutil.copy(out, f"{ROOT}/assets/{n}_fall.png")
    print("done", n, flush=True)


with ThreadPoolExecutor(4) as pool:
    list(pool.map(render, args or PEOPLE))

done = [n for n in PEOPLE if os.path.exists(f"{OUT}/{n}_fall.png")]
sheet = Image.new("RGBA", (W * 6, H * ((len(done) + 1) // 2)), (70, 74, 88, 255))
for i, n in enumerate(done):
    sheet.alpha_composite(Image.open(f"{OUT}/{n}_fall.png").convert("RGBA"), (W * 3 * (i % 2), H * (i // 2)))
sheet.resize((sheet.width * 5, sheet.height * 5), Image.NEAREST).save(f"{OUT}/all.png")
