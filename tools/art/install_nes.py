"""install_nes.py [NAME...]: copy the 3D pipeline's NES-size sheets into assets/.

The sheets come from art/3d/prompts/nes_all.py (see 3D.md, "NES size"): people's
art/3d/nes/NAME16.png, and for creatures and things the game's frames picked out
as NAME16_game.png. Each must be the same size as the sheet it replaces, frame
for frame (the game's layout; see README.md), or it is skipped; a person's may
be wider, by whole frames, when frames have been added (their order is the game's). tools/gen_assets.py
leaves these names alone (FROM_3D there). Run with a python that has Pillow.
"""
import os
import sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
NES = os.path.join(ROOT, "art", "3d", "nes")
PEOPLE = "alan atlas blade burke carrier gan jasper judas malloc michael ryman scout soldier thomas woman".split()
THINGS = "bear hunter insect rat robot shambler squishy toaster".split()
# The man in red's sheet has his two calling frames on the end; the game takes
# those from walter_call.png, so only the first twelve go in redman.png.
SOURCES = {**{n: f"{n}16.png" for n in PEOPLE}, **{n: f"{n}16_game.png" for n in THINGS},
           "redman": "redman16.png", "walter_call": "walter_call16.png"}

# Sheets whose size has changed on purpose, with the game changed to match.
RESIZED = {"hunter": (96, 14),  # two tiles wide, and two crawling frames (Doug, 2026-12-20; world.js, HUNTER_SPRITE_W)
           "squishy": (80, 24),  # a fourth frame, spent after a rage (Doug, 2026-12-20; world.js, drawGolem)
           "shambler": (60, 24)}  # a third frame, retching goo (Doug, 2026-12-20; world.js, SHAMBLE)  # a fourth frame, spent after a rage (Doug, 2026-12-20; world.js, drawGolem)

names = sys.argv[1:] or list(SOURCES)
for n in names:
    src, dst = os.path.join(NES, SOURCES[n]), os.path.join(ROOT, "assets", f"{n}.png")
    new = Image.open(src).convert("RGBA")
    if not os.path.exists(dst):  # a new sheet: nothing to match yet
        new.save(dst)
        print(f"{n}.png <- {SOURCES[n]} (new)")
        continue
    old = Image.open(dst)
    if n == "redman":
        new = new.crop((0, 0, 12 * 16, new.height))
    # A person's sheet may have gained frames on the end (the party's crouch), so
    # only the frame size has to match; anything else must be the same size.
    fits = new.height == old.height and new.width % 16 == 0 if n in PEOPLE else new.size == RESIZED.get(n, old.size)
    if not fits:
        print(f"SKIPPED {n}: {SOURCES[n]} is {new.size}, assets/{n}.png is {old.size}")
        continue
    new.save(dst)
    print(f"{n}.png <- {SOURCES[n]}")
