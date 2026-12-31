"""Preview walk cycles as an animated GIF, on scrolling ground.

  walk_gif.py OUT.gif PANEL... [--zoom 3]

Each PANEL is LABEL=SHEET:FIRST:COUNT:FRAME_W (frames FIRST..FIRST+COUNT-1 of
a sheet of FRAME_W-wide frames). A walk cycle is 28 game pixels of
stride split over its frames, so 4 frames step every 7 px (as the soldiers' and
the Protomac's do in src/world.js; the party's step every 9, STRIDE in
src/player.js) and 8 every 3.5. The ground moves with the stride, at about 1.25
game px a tick.
"""
import sys
from PIL import Image, ImageDraw

args = sys.argv[1:]
out = args[0]
zoom = int(args[args.index("--zoom") + 1]) if "--zoom" in args else 3
panels = []
for p in args[1:]:
    if "=" not in p or p.startswith("--"):
        continue
    label, spec = p.split("=", 1)
    path, first, count, fw = spec.split(":")
    sheet = Image.open(path).convert("RGBA")
    first, count, fw = int(first), int(count), int(fw)
    panels.append((label, [sheet.crop(((first + i) * fw, 0, (first + i + 1) * fw, sheet.height)) for i in range(count)], fw))

CYCLE = 28.0          # game px of stride for a whole walk cycle (4 frames x 7)
PW = max(fw for _, _, fw in panels) + 12
FH = max(fr[0].height for _, fr, _ in panels)
G = FH + 6  # the ground line
W, H = PW * len(panels), FH + 10
frames = []
# 8 GIF frames to a cycle (50 ms each; 1.25 px a tick would be 47), two cycles, so it loops exactly
STEPS = 8
for step in range(STEPS * 2):
    stride = step * CYCLE / STEPS
    img = Image.new("RGBA", (W, H), (58, 60, 78, 255))
    d = ImageDraw.Draw(img)
    gx = -stride % 16  # ground marks every 16 px
    for i, (label, fr, fw) in enumerate(panels):
        x0 = i * PW
        d.rectangle((x0, G, x0 + PW - 2, H), fill=(40, 34, 32, 255))
        for k in range(-1, PW // 16 + 2):
            mx = x0 + int(gx) + k * 16
            if x0 <= mx < x0 + PW - 2:
                d.rectangle((mx, G, mx + 1, G + 1), fill=(96, 80, 64, 255))
        f = fr[int(stride / (CYCLE / len(fr))) % len(fr)]
        img.alpha_composite(f, (x0 + (PW - fw) // 2, G - FH + 1))
    frames.append(img.resize((W * zoom, H * zoom), Image.NEAREST).convert("P", palette=Image.ADAPTIVE))
frames[0].save(out, save_all=True, append_images=frames[1:], duration=50, loop=0, disposal=2)
print(out, len(frames), "frames")
