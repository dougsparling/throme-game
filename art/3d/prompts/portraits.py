"""portraits.py [--install] [NAME...]: head-and-shoulders portraits (--portrait in blender_sprite.py).

One 48x42 picture each, the size the game draws a portrait at: everyone in
the party (the swap menu) and everyone who speaks in the story's pages. They
go to art/3d/portraits/NAME.png; --install copies them (all, or the ones
named) into assets/portraits/, where the game loads them, without rendering.
Framing is the script's default (0.62 m of the figure from just over the
head, the camera at 55 degrees), Doug's pick (2026-12-21); `TWEAK` holds
anyone's own extra arguments, and a char file's "portrait" block its
touch-ups (Atlas's visor, Thomas's eye).
"""
import subprocess, sys, os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../.."))
OUT = f"{ROOT}/art/3d/portraits"
# The party, then the speakers in the story who are not in it (story.js, `speaker`):
# the man in red is `red` there and `redman` here, an Epsilon is the scout.
PEOPLE = "jasper michael atlas thomas malloc judas burke alan ryman woman redman scout gan".split()
RIG = {"atlas": "atlas_slim", "thomas": "thomas_detail", "redman": "walter"}  # as nes_all.py
TWEAK = {}  # name: [extra blender_sprite.py arguments]


def blender(n):
    out = f"{OUT}/{n}.png"
    cmd = ["blender", "-b", "-P", f"{ROOT}/tools/art/blender_sprite.py", "--", f"{ROOT}/art/raw/3d/{RIG.get(n, n)}_rig.blend",
           f"{ROOT}/tools/art/chars/{n}.json", out, "--portrait", *TWEAK.get(n, [])]
    r = subprocess.run(cmd, capture_output=True, text=True)
    bad = [l for l in r.stdout.splitlines() + r.stderr.splitlines() if "Error" in l or "Traceback" in l]
    print("FAILED" if bad or not os.path.exists(out) else "ok", out, *bad[-6:], sep="\n  " if bad else " ")


args = [x for x in sys.argv[1:] if x != "--install"]
if "--install" in sys.argv:
    import shutil
    os.makedirs(f"{ROOT}/assets/portraits", exist_ok=True)
    for n in args or PEOPLE:
        shutil.copy(f"{OUT}/{n}.png", f"{ROOT}/assets/portraits/{n}.png")
        print("installed", n)
else:
    os.makedirs(OUT, exist_ok=True)
    for n in args or PEOPLE:
        blender(n)
