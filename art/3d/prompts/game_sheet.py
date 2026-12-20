"""game_sheet.py SHEET.png FRAME_W OUT.png I [I...]: pick frames out of a rendered
sheet (frames FRAME_W wide, all the sheet's height) into the game's layout, in order."""
import sys
from PIL import Image
src, fw, out = sys.argv[1], int(sys.argv[2]), sys.argv[3]
idx = [int(i) for i in sys.argv[4:]]
a = Image.open(src).convert("RGBA")
o = Image.new("RGBA", (fw * len(idx), a.height), (0, 0, 0, 0))
for k, i in enumerate(idx):
    o.alpha_composite(a.crop((i * fw, 0, (i + 1) * fw, a.height)), (k * fw, 0))
o.save(out)
print(out, o.size)
