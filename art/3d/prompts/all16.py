"""all16.py [ZOOM] [OUT]: the contact sheet of every NES-size sheet in art/3d/nes (one row each,
the whole sheet: idle, walk 1-4, jump, the same attacking, then extras), zoomed (default 4)."""
import sys, os
from PIL import Image, ImageDraw
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../nes"))
z = int(sys.argv[1]) if len(sys.argv) > 1 else 4
out = sys.argv[2] if len(sys.argv) > 2 else f"{ROOT}/all16.png"
order = "atlas thomas jasper michael judas malloc burke alan ryman soldier carrier scout gan redman woman hunter shambler squishy robot bear rat insect toaster".split()
fs = [f"{ROOT}/{n}16.png" for n in order if os.path.exists(f"{ROOT}/{n}16.png")]
ims = [Image.open(f).convert("RGBA") for f in fs]
LW = 64
W = LW + max(i.width for i in ims) * z + 8
H = sum(i.height * z + 6 for i in ims) + 4
o = Image.new("RGBA", (W, H), (90, 92, 112, 255))
d = ImageDraw.Draw(o)
y = 4
for f, im in zip(fs, ims):
    d.text((4, y + 4), os.path.basename(f)[:-6], fill=(235, 235, 235, 255))
    o.alpha_composite(im.resize((im.width * z, im.height * z), Image.NEAREST), (LW, y))
    y += im.height * z + 6
o.save(out)
print(out, o.size)
