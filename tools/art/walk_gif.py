"""Preview walk cycles as an animated GIF, on scrolling ground.

  walk_gif.py OUT.gif PANEL... [--zoom 3]

Each PANEL is LABEL=SHEET:FIRST:COUNT:FRAME_W (frames FIRST..FIRST+COUNT-1 of
a sheet of FRAME_W-wide frames, 80 high). A walk cycle is 28 game pixels of
stride split over its frames, so 4 frames step every 7 px (as the soldiers' and
the Protomac's do in src/world.js; the party's step every 9, STRIDE in
src/player.js) and 8 every 3.5. The ground moves with the stride, at about 1.25
game px a tick.

--res 1: the sheets are at the game's own resolution (the NES-size 16x32 sheets),
not the hi-res 2x; frames are then as tall as the sheet, not 80.
"""
import sys
from PIL import Image, ImageDraw

args = sys.argv[1:]
out = args[0]
zoom = int(args[args.index("--zoom") + 1]) if "--zoom" in args else 3
RES = int(args[args.index("--res") + 1]) if "--res" in args else 2  # sheet pixels per game pixel
panels = []
for p in args[1:]:
    if "=" not in p or p.startswith("--"):
        continue
    label, spec = p.split("=", 1)
    path, first, count, fw = spec.split(":")
    sheet = Image.open(path).convert("RGBA")
    first, count, fw = int(first), int(count), int(fw)
    FH = 80 if RES == 2 else sheet.height
    panels.append((label, [sheet.crop(((first + i) * fw, 0, (first + i + 1) * fw, FH)) for i in range(count)], fw))

CYCLE = 28.0          # game px of stride for a whole walk cycle (4 frames x 7)
PW = max(fw for _, _, fw in panels) + (24 if RES == 2 else 12)
FH = 80 if RES == 2 else max(fr[0].height for _, fr, _ in panels)
G = FH + 6  # the ground line
W, H = PW * len(panels), FH + 22 if RES == 2 else FH + 10
frames = []
# 8 GIF frames to a cycle (50 ms each; 1.25 px a tick would be 47), two cycles, so it loops exactly
STEPS = 8
for step in range(STEPS * 2):
    stride = step * CYCLE / STEPS
    img = Image.new("RGBA", (W, H), (58, 60, 78, 255))
    d = ImageDraw.Draw(img)
    gx = -(stride * RES) % (16 * RES)  # ground marks every 16 game px (32 hi-res)
    for i, (label, fr, fw) in enumerate(panels):
        x0 = i * PW
        d.rectangle((x0, G, x0 + PW - 2, H), fill=(40, 34, 32, 255))
        for k in range(-1, PW // (16 * RES) + 2):
            mx = x0 + int(gx) + k * 16 * RES
            if x0 <= mx < x0 + PW - 2 * RES:
                d.rectangle((mx, G, mx + 2 * RES - 1, G + RES), fill=(96, 80, 64, 255))
        f = fr[int(stride / (CYCLE / len(fr))) % len(fr)]
        img.alpha_composite(f, (x0 + (PW - fw) // 2, G + 1 - FH + 1) if RES == 2 else (x0 + (PW - fw) // 2, G - FH + 1))
        if RES == 2:
            d.text((x0 + 3, 2), label, fill=(230, 230, 230, 255))
    frames.append(img.resize((W * zoom, H * zoom), Image.NEAREST).convert("P", palette=Image.ADAPTIVE))
frames[0].save(out, save_all=True, append_images=frames[1:], duration=50, loop=0, disposal=2)
print(out, len(frames), "frames")
