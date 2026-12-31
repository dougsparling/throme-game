# zoom.py NAME [frames...]: a 6x crop of the top of chosen frames, for checking faces,
# as art/3d/NAME_zoom.png. Run from the top of the repository.
import sys
from PIL import Image
n = sys.argv[1]; fr = [int(f) for f in sys.argv[2:]] or [0, 6]
a = Image.open(f"art/3d/{n}48.png").convert("RGBA")
o = Image.new("RGBA", (48 * len(fr), 44), (90, 92, 112, 255))
for i, f in enumerate(fr):
    o.alpha_composite(a.crop((f * 48, 0, f * 48 + 48, 44)), (i * 48, 0))
o.resize((o.width * 6, o.height * 6), Image.NEAREST).save(f"art/3d/{n}_zoom.png")
