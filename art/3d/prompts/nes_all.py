"""nes_all.py [NAME...]: the NES-size sheets (--nes in blender_sprite.py) and walk GIFs.

People: 16x32 frames, the game's 12 (plus extras), art/3d/nes/NAME16.png and
NAME16_walk.gif. Creatures and things: frames at their original game size
(half the hi-res jobs.py size; the bear's are taller, for its leap), the whole
posed sheet as NAME16.png, the game's frames picked out as NAME16_game.png, and
a GIF. Run with the ComfyUI venv python (Pillow).
Then all16.py makes the contact sheet art/3d/nes/all16.png.
"""
import subprocess, sys, os
ROOT = "/path/to/throme-game"
PY = os.path.expanduser("~/Programming/diffusion/ComfyUI/.venv/bin/python")
OUT = f"{ROOT}/art/3d/nes"
PX = 30  # a person's 1.8 m in pixels before the chibi proportions (they end about 29 tall)
PEOPLE = "atlas thomas jasper michael judas malloc burke alan ryman soldier carrier scout gan redman woman hunter blade".split()
RIG = {"atlas": "atlas_slim", "thomas": "thomas_detail", "blade": "hunter", "redman": "walter"}  # blade: a Protomac with a sword, on the sniper's rig
# name: (w, h, px, shift, extra args, game frames, gif panels as (label, first, count))
THINGS = {
    "shambler": (20, 24, 23, 1.5, [], [7, 9, 12], [("walk", 1, 4), ("reach", 7, 4), ("retch", 12, 1)]),
    "squishy": (20, 24, 22, 1.5, [], [1, 3, 6, 12], [("walk", 1, 4), ("punch", 7, 4), ("spent", 12, 1)]),
    "robot": (20, 30, 20, 0.5, [], [1, 3, 6], [("walk", 1, 4), ("smash", 7, 4)]),
    "bear": (30, 26, 17, 0, ["--yaw", "15"], [12, 13, 14, 15], [("walk", 1, 4), ("game", 12, 2), ("jump", 14, 2)]),
    "rat": (16, 10, 6, 1, ["--yaw", "15"], [12, 13], [("walk", 1, 4), ("game", 12, 2)]),
    "insect": (8, 7, 7.5, 0, [], [12, 13], [("flap", 12, 2)]),
    "toaster": None,  # idle and fire: two specs, below
}


def blender(rig, spec, out, w, h, px, shift, extra=()):
    cmd = ["blender", "-b", "-P", f"{ROOT}/tools/art/blender_sprite.py", "--", f"{ROOT}/art/raw/3d/{rig}_rig.blend", spec, out,
           "--w", str(w), "--h", str(h), "--px", str(px), "--scale", "8", "--shift", str(shift), "--nes", *extra]
    r = subprocess.run(cmd, capture_output=True, text=True)
    bad = [l for l in r.stdout.splitlines() + r.stderr.splitlines() if "Error" in l or "Traceback" in l]
    if bad or not os.path.exists(out):
        print("FAILED", out, *bad[-6:], sep="\n  ")
    return out


def gif(out, panels):
    subprocess.run([PY, f"{ROOT}/tools/art/walk_gif.py", out, *panels, "--res", "1", "--zoom", "6"], capture_output=True)


def pick(sheet, fw, out, idx):
    subprocess.run([PY, f"{ROOT}/art/3d/prompts/game_sheet.py", sheet, str(fw), out, *map(str, idx)], capture_output=True)


names = sys.argv[1:] or PEOPLE + list(THINGS)
for n in names:
    spec = f"{ROOT}/tools/art/chars/{n}.json"
    if n in PEOPLE:
        s = blender(RIG.get(n, n), spec, f"{OUT}/{n}16.png", 16, 32, PX, 1)
        if n == "atlas":
            # His crouch (the last two frames) has a spec of its own (Doug, 2026-12-29: it looked funny, the
            # knees wanted to come up). His armour's stiff skirt and hanging arm hid the legs, and the tip of
            # the sword on his back poked out under his feet, so there it has neither skirt nor sword, longer
            # legs, the arm bent, and he is turned a little further side-on.
            from PIL import Image
            c = blender(RIG[n], f"{ROOT}/tools/art/chars/atlas_crouch.json", f"{ROOT}/art/raw/atlas3d/nes_crouch.png", 16, 32, PX, 1, ["--yaw", "30"])
            A, C = Image.open(s).convert("RGBA"), Image.open(c).convert("RGBA")
            A.paste(C.crop((12 * 16, 0, 14 * 16, 32)), (12 * 16, 0)); A.save(s)
        gif(f"{OUT}/{n}16_walk.gif", [f"walk={s}:1:4:16", f"attack={s}:7:4:16"])
        if n == "hunter":  # the game's prone frame, 32x14: two tiles wide (Doug, 2026-12-20; it was 26x10)
            g = blender(n, spec, f"{ROOT}/art/raw/hunter3d/sheet32.png", 32, 14, 21, 8)
            pick(g, 32, f"{OUT}/hunter16_game.png", [12, 13, 14])  # prone, then crawling (Doug, 2026-12-20)
    elif n == "toaster":
        # pass 3: the boxy robot redo (rig toaster2; v1 was toaster, px 11, default yaw)
        a = blender("toaster2", spec, f"{ROOT}/art/raw/toaster23d/nes_idle.png", 16, 16, 13.5, 0, ["--yaw", "55"])
        b = blender("toaster2", f"{ROOT}/tools/art/chars/toaster_fire.json", f"{ROOT}/art/raw/toaster23d/nes_fire.png", 16, 16, 13.5, 0, ["--yaw", "55"])
        from PIL import Image  # (run under the venv python if Pillow is missing)
        A, B = Image.open(a), Image.open(b)
        o = Image.new("RGBA", (A.width, 32)); o.paste(A, (0, 0)); o.paste(B, (0, 16)); o.save(f"{OUT}/toaster16.png")
        g = Image.new("RGBA", (32, 16)); g.paste(A.crop((0, 0, 16, 16)), (0, 0)); g.paste(B.crop((12 * 16, 0, 13 * 16, 16)), (16, 0))
        g.save(f"{OUT}/toaster16_game.png")
        gif(f"{OUT}/toaster16_walk.gif", [f"game={OUT}/toaster16_game.png:0:2:16"])
    else:
        w, h, px, sh, ex, game, panels = THINGS[n]
        s = blender(n, spec, f"{OUT}/{n}16.png", w, h, px, sh, ex)
        pick(s, w, f"{OUT}/{n}16_game.png", game)
        gif(f"{OUT}/{n}16_walk.gif", [f"{l}={s}:{a}:{c}:{w}" for l, a, c in panels])
    print("done", n, flush=True)
