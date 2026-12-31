"""Cut a front-and-side turnaround render into two square reference images.

  split_turn.py TURN.png OUTDIR

Whitens the background (flood-filled from the edges), splits in the
middle of the widest gap between the figures, and pads each figure to a white
square: OUTDIR/front.png and OUTDIR/left.png, ready for mesh3d.py.
"""
import sys
from PIL import Image, ImageDraw
import numpy as np

src, outdir = sys.argv[1:3]
im = Image.open(src).convert("RGB")
for x in range(0, im.width, 64):
    for y in (0, im.height - 1):
        if min(im.getpixel((x, y))) > 200:
            ImageDraw.floodfill(im, (x, y), (255, 255, 255), thresh=28)
for y in range(0, im.height, 64):
    for x in (0, im.width - 1):
        if min(im.getpixel((x, y))) > 200:
            ImageDraw.floodfill(im, (x, y), (255, 255, 255), thresh=28)
# then any pale, greyish pixel joined to the background: soft floor shadows and
# vignettes, which Hunyuan3D otherwise models as a slab behind the figure
a = np.asarray(im).astype(int)
pale = (a.min(2) > 190) & (a.max(2) - a.min(2) < 22)
bg = np.zeros(pale.shape, bool)
bg[0, :] = bg[-1, :] = bg[:, 0] = bg[:, -1] = True
bg &= pale
while True:  # grow the background through pale pixels
    g = bg.copy()
    g[1:] |= bg[:-1]; g[:-1] |= bg[1:]; g[:, 1:] |= bg[:, :-1]; g[:, :-1] |= bg[:, 1:]
    g &= pale
    if (g == bg).all():
        break
    bg = g
a[bg] = 255
im = Image.fromarray(a.astype(np.uint8))
a = np.asarray(im)
fg = a.min(2) < 250
w = a.shape[1]; mid = w // 2
# the gap between the figures: the longest run of (near) empty columns between
# a quarter and four fifths of the way across. A wide front figure (arms out) can
# reach past the middle, and the emptiest column within 200 px of it can cut off
# its arm (the robot, 2026-12-19).
cnt = fg.sum(0)
lo_, hi_ = int(w * 0.25), int(w * 0.8)
thr = cnt[lo_:hi_].min() + 3
best, run, gap = 0, 0, mid
for x in range(lo_, hi_):
    run = run + 1 if cnt[x] <= thr else 0
    if run > best:
        best, gap = run, x - run // 2
for name, (x0, x1) in (("front", (0, gap)), ("left", (gap, w))):
    ys, xs = np.nonzero(fg[:, x0:x1])
    crop = im.crop((x0 + xs.min(), ys.min(), x0 + xs.max() + 1, ys.max() + 1))
    s = int(max(crop.size) * 1.15)
    sq = Image.new("RGB", (s, s), (255, 255, 255))
    sq.paste(crop, ((s - crop.width) // 2, (s - crop.height) // 2))
    sq.resize((1024, 1024)).save(f"{outdir}/{name}.png")
    print(name, crop.size)
