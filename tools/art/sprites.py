"""Turning a rendered sheet into the game's hi-res sprite sheet.

The renders use a LoRA that draws on an exact 8x8 grid, so one cell of the
render is one pixel of the sprite. A render is a flat light grey background
with figures standing on it; `figures` finds them in reading order and
cleans each up, and `assemble` fits them into frames of the game's layout.
"""
import numpy as np
from PIL import Image
from scipy import ndimage

GRID = 8


def cell_mode(a, cw, ch):
    """The commonest colour of each cw x ch cell (fractional sizes allowed)."""
    H, W = a.shape[:2]
    rows, cols = max(1, round(H / ch)), max(1, round(W / cw))
    out = np.zeros((rows, cols, 4), np.uint8)
    for y in range(rows):
        for x in range(cols):
            c = a[int(y * H / rows):int((y + 1) * H / rows), int(x * W / cols):int((x + 1) * W / cols)].reshape(-1, 4)
            opaque = c[c[:, 3] > 0]
            if len(opaque) * 2 < len(c):
                continue
            q = (opaque[:, :3] // 8).astype(np.int32)
            key = q[:, 0] * 1024 + q[:, 1] * 32 + q[:, 2]
            vals, counts = np.unique(key, return_counts=True)
            sel = opaque[key == vals[counts.argmax()]]
            out[y, x, :3] = np.median(sel[:, :3], axis=0)
            out[y, x, 3] = 255
    return out


def _background(small):
    rgb = small[:, :, :3].astype(int)
    border = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
    vals, counts = np.unique(border // 8, axis=0, return_counts=True)
    return border[(border // 8 == vals[counts.argmax()]).all(1)].mean(0)


def _clean(small, bg, tol=40, shadow_min=90):
    """Background to transparent, then the shadow or floor line under the feet."""
    small = small.copy()
    rgb = small[:, :, :3].astype(int)
    small[np.linalg.norm(rgb - bg, axis=2) < tol, 3] = 0
    greyish = (rgb.max(2) - rgb.min(2) < 24) & (rgb.mean(2) > shadow_min)
    rows = np.nonzero(small[:, :, 3].any(1))[0]
    if not len(rows):
        return small
    greyish[:rows.max() - max(3, (rows.max() - rows.min()) // 8)] = False
    while True:
        clear = small[:, :, 3] == 0
        near = np.zeros_like(clear)
        near[1:] |= clear[:-1]; near[:-1] |= clear[1:]; near[:, 1:] |= clear[:, :-1]; near[:, :-1] |= clear[:, 1:]
        grow = near & greyish & ~clear
        if not grow.any():
            return small
        small[grow, 3] = 0


def _despeck(a, most=2):
    """Islands of `most` pixels or fewer, not touching the figure, are leftovers of the background."""
    labels, n = ndimage.label(a[:, :, 3] > 0, np.ones((3, 3)))
    if n > 1:
        sizes = ndimage.sum(np.ones_like(labels), labels, range(1, n + 1))
        for i, size in enumerate(sizes, 1):
            if size <= most:
                a[labels == i, 3] = 0
    return a


def _crop(a):
    ys, xs = np.nonzero(a[:, :, 3])
    return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1] if len(ys) else a


def figures(path):
    """Each separate figure on the render, cleaned and cropped, in reading order."""
    raw = np.array(Image.open(path).convert("RGBA"))
    small = cell_mode(raw, GRID, GRID)
    bg = _background(small)
    fg = np.linalg.norm(small[:, :, :3].astype(int) - bg, axis=2) > 40
    labels, _ = ndimage.label(ndimage.binary_closing(fg, np.ones((3, 3))), np.ones((3, 3)))
    # (slice, label): a figure is its own connected pixels, not everything in its box,
    # or a neighbour's outstretched hand or boot comes along with it
    boxes = [(b, lab) for lab, b in enumerate(ndimage.find_objects(labels), 1)
             if b is not None and b[0].stop - b[0].start >= 4 or b[1].stop - b[1].start >= 6]
    # rows: a figure starts a new row when its top is below the middle of the row so far
    boxes.sort(key=lambda b: b[0][0].start)
    rows, cur = [], []
    for b in boxes:
        if cur and b[0][0].start > np.mean([(c[0][0].start + c[0][0].stop) / 2 for c in cur]):
            rows.append(cur); cur = []
        cur.append(b)
    if cur:
        rows.append(cur)
    out = []
    for row in rows:
        for (ys, xs), lab in sorted(row, key=lambda b: b[0][1].start):
            window = (slice(max(0, ys.start - 2), ys.stop + 2), slice(max(0, xs.start - 2), xs.stop + 2))
            piece = small[window].copy()
            piece[~ndimage.binary_dilation(labels[window] == lab), 3] = 0
            out.append(_crop(_despeck(_clean(piece, bg))))
    return out


def assemble(figs, frame, anchor="head", colours=32):
    """Figures into one row of frames, frame = (w, h). All are scaled by the same
    factor, only if one is too big, so they stay the same size as each other.
    anchor "head": feet on the bottom row, head centred (people, whose arms and
    legs swing); "bottom": the figure's own bounding box centred, on the bottom row."""
    fw, fh = frame
    s = min(1.0, *[min(fw / f.shape[1], fh / f.shape[0]) for f in figs])
    sheet = np.zeros((fh, fw * len(figs), 4), np.uint8)
    for i, f in enumerate(figs):
        if s < 1:
            f = _crop(cell_mode(f, 1 / s, 1 / s))
        h, w = f.shape[:2]
        if anchor == "head":
            top = f[:max(1, h // 4)]
            cols = np.nonzero(top[:, :, 3].any(0))[0]
            cx = (cols.min() + cols.max()) / 2 if len(cols) else w / 2
        else:
            cx = w / 2
        x0 = int(round(fw / 2 - cx))
        if w <= fw:  # centring the head must not push the figure out of its frame
            x0 = min(max(x0, 0), fw - w)
        x0 += i * fw
        y0 = fh - h
        for y in range(h):
            for x in range(w):
                X = x0 + x
                if f[y, x, 3] and i * fw <= X < (i + 1) * fw and 0 <= y0 + y < fh:
                    sheet[y0 + y, X] = f[y, x]
    img = Image.fromarray(sheet, "RGBA")
    if colours:  # one palette for the whole sheet, so its frames match
        alpha = img.getchannel("A")
        q = img.convert("RGB").quantize(colours, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
        q.putalpha(alpha.point(lambda a: 255 if a else 0))
        img = q
    return img, s
