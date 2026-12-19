"""Preview walk cycles as an animated GIF, on scrolling ground at the game's pace.

  walk_gif.py OUT.gif PANEL... [--zoom 3]

Each PANEL is LABEL=SHEET:FIRST:COUNT:FRAME_W (frames FIRST..FIRST+COUNT-1 of
a sheet of FRAME_W-wide frames, 80 high). A walk frame lasts 7 game pixels of
stride (src/world.js) split over the cycle's frames, so 4 frames step every
7 px and 8 every 3.5; the ground moves with the stride, at about the party's
1.25 game px a tick.
"""
import sys
from PIL import Image, ImageDraw

args = sys.argv[1:]
out = args[0]
zoom = int(args[args.index("--zoom") + 1]) if "--zoom" in args else 3
panels = []
for p in args[1:]:
    if "=" not in p:
        continue
    label, spec = p.split("=", 1)
    path, first, count, fw = spec.split(":")
    sheet = Image.open(path).convert("RGBA")
    first, count, fw = int(first), int(count), int(fw)
    panels.append((label, [sheet.crop(((first + i) * fw, 0, (first + i + 1) * fw, 80)) for i in range(count)], fw))

CYCLE = 28.0          # game px of stride for a whole walk cycle (4 frames x 7)
PW = max(fw for _, _, fw in panels) + 24
W, H = PW * len(panels), 80 + 22
frames = []
ticks = 0
# 8 GIF frames to a cycle (50 ms each; the game takes 47), two cycles, so it loops exactly
STEPS = 8
for step in range(STEPS * 2):
    stride = step * CYCLE / STEPS
    img = Image.new("RGBA", (W, H), (58, 60, 78, 255))
    d = ImageDraw.Draw(img)
    gx = -(stride * 2) % 32  # ground marks every 16 game px (32 hi-res)
    for i, (label, fr, fw) in enumerate(panels):
        x0 = i * PW
        d.rectangle((x0, 86, x0 + PW - 2, H), fill=(40, 34, 32, 255))
        for k in range(-1, PW // 32 + 2):
            mx = x0 + int(gx) + k * 32
            if x0 <= mx < x0 + PW - 4:
                d.rectangle((mx, 86, mx + 3, 88), fill=(96, 80, 64, 255))
        f = fr[int(stride / (CYCLE / len(fr))) % len(fr)]
        img.alpha_composite(f, (x0 + (PW - fw) // 2, 87 - 80 + 1))
        d.text((x0 + 3, 2), label, fill=(230, 230, 230, 255))
    frames.append(img.resize((W * zoom, H * zoom), Image.NEAREST).convert("P", palette=Image.ADAPTIVE))
frames[0].save(out, save_all=True, append_images=frames[1:], duration=50, loop=0, disposal=2)
print(out, len(frames), "frames")
