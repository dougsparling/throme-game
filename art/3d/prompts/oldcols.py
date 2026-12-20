# List the old 16x32 sprite's colours (frame 0) with counts and rows, for palette "show" values.
import sys
from PIL import Image
from collections import Counter
im = Image.open(f"assets/{sys.argv[1]}.png").convert("RGBA").crop((0, 0, 16, 32))
c = Counter(); rows = {}
for y in range(32):
    for x in range(16):
        p = im.getpixel((x, y))
        if p[3] > 0:
            h = "#%02x%02x%02x" % p[:3]; c[h] += 1; rows.setdefault(h, []).append(y)
for h, n in c.most_common():
    print(h, n, "rows %d-%d" % (min(rows[h]), max(rows[h])))
