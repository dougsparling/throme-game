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


def _despeck(a, most=6):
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


def figures(path, rows=None, tails=False):
    """Each figure on the render, cleaned and cropped, in reading order.

    `rows` is how many figures each row should have. Figures that touch (a
    levelled rifle reaching the next figure's back) are cut apart at their
    thinnest column, and loose bits are given to the nearest figure, until each
    row has its count; a render whose rows cannot be made to match gives []."""
    raw = np.array(Image.open(path).convert("RGBA"))
    small = cell_mode(raw, GRID, GRID)
    bg = _background(small)
    fg = np.linalg.norm(small[:, :, :3].astype(int) - bg, axis=2) > 40
    joined = ndimage.binary_closing(fg, np.ones((3, 3)))  # a figure's loose parts (a gap of a cell)
    labels, n = ndimage.label(joined, np.ones((3, 3)))
    masks = [labels == i for i in range(1, n + 1)]
    masks = [m for m in masks if m.sum() >= 6]
    # rows: a figure starts a new row when its top is below the middle of the row so far
    def top(m): return np.nonzero(m.any(1))[0][0]
    def bottom(m): return np.nonzero(m.any(1))[0][-1]
    def left(m): return np.nonzero(m.any(0))[0][0]
    def right(m): return np.nonzero(m.any(0))[0][-1]
    masks.sort(key=top)
    grouped, cur = [], []
    for m in masks:
        if cur and top(m) > np.mean([(top(c) + bottom(c)) / 2 for c in cur]):
            grouped.append(cur); cur = []
        cur.append(m)
    if cur:
        grouped.append(cur)
    # stray bits that started a row of their own go to the nearest row
    if rows:
        while len(grouped) > len(rows):
            smallest = min(range(len(grouped)), key=lambda i: sum(m.sum() for m in grouped[i]))
            bits = grouped.pop(smallest)
            centre = np.mean([(top(m) + bottom(m)) / 2 for m in bits])
            near = min(range(len(grouped)), key=lambda i: abs(np.mean([(top(m) + bottom(m)) / 2 for m in grouped[i]]) - centre))
            grouped[near] += bits
        if len(grouped) != len(rows):
            return []
    final = []
    for r, row in enumerate(grouped):
        row = sorted(row, key=left)
        want = rows[r] if rows else len(row)
        while len(row) > want:  # the smallest piece joins its nearest neighbour
            i = min(range(len(row)), key=lambda i: row[i].sum())
            if row[i].sum() > 0.25 * max(m.sum() for m in row):
                return []  # a whole extra figure, not a loose bit: the count is wrong
            piece = row.pop(i)
            c = (left(piece) + right(piece)) / 2
            j = min(range(len(row)), key=lambda j: min(abs(left(row[j]) - c), abs(right(row[j]) - c)))
            row[j] = row[j] | piece
        while len(row) < want:  # the widest piece is two figures touching: cut at its thinnest column
            i = max(range(len(row)), key=lambda i: right(row[i]) - left(row[i]))
            m = row[i]
            l, rt = left(m), right(m)
            if rt - l < 8:
                return []
            cols = m.sum(0)
            lo, hi = l + (rt - l) // 5, rt - (rt - l) // 5
            # every figure faces right, so what sticks out (a hand, a barrel)
            # reaches forward into the next one: cut at the far end of the thin
            # stretch, where it meets the next figure's back, not in its middle
            # (an arm and its hand are both thin next to a body)
            seg = cols[lo:hi + 1]
            thin = seg <= max(seg.min() + 2, 0.3 * cols.max())
            # creatures are the other way round: a tail trails back from the
            # next one, so cut at the near end, where it leaves the one in front
            j = int(np.argmin(seg))
            if tails:
                while j > 0 and thin[j - 1]:
                    j -= 1
                cut = lo + j
            else:
                while j + 1 < len(seg) and thin[j + 1]:
                    j += 1
                cut = lo + j + 1
            a, b = m.copy(), m.copy()
            a[:, cut:] = False
            b[:, :cut] = False
            row[i:i + 1] = [a, b]
            row.sort(key=left)
        final += row
    if rows:  # a piece much shorter than the others is half a figure, cut wrongly
        # (measured after the cutting, so a chain of touching figures counts as several)
        tall = np.median([bottom(m) - top(m) for m in final])
        mass = np.median([m.sum() for m in final])
        if any(bottom(m) - top(m) < tall * 0.5 or m.sum() < mass * 0.3 for m in final):
            return []
    out = []
    for m in final:
        ys, xs = np.nonzero(m)
        window = (slice(max(0, ys.min() - 2), ys.max() + 3), slice(max(0, xs.min() - 2), xs.max() + 3))
        piece = small[window].copy()
        piece[~ndimage.binary_dilation(m[window]), 3] = 0
        out.append(_crop(_despeck(_clean(piece, bg))))
    return out


def reach(frame):
    """How far something sticks out in front of a figure (facing right), in
    pixels: its furthest-forward row between 15% and 70% of the way down, less
    the median front edge of all its rows. An outstretched arm or a levelled
    rifle sticks out well past the median; arms at the sides do not, and what is
    carried behind (a sword's hilt) is not at the front."""
    a = frame[:, :, 3] > 0
    rows = [y for y in range(a.shape[0]) if a[y].any()]
    if not rows:
        return 0
    front = np.array([np.nonzero(a[y])[0].max() for y in rows])
    n = len(rows)
    return int(front[int(n * 0.15):int(n * 0.70)].max() - np.median(front))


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


def dim_lamp(img, fw):
    """A lamp that tells firing from idle, on a sheet whose two frames are the same
    figure. A lit yellow lamp is darkened to an unlit brown in the first frame; a
    red one (the buggy usually comes out with a red roof light) is left red in the
    first frame and lit yellow in the second, as the old sheet had it. Only the top
    third of the figure counts, so a red stripe along the body is left alone."""
    a = np.array(img)
    f = a[:, :fw]
    r, g, b = (f[:, :, i].astype(int) for i in range(3))
    lit = (f[:, :, 3] > 0) & (r > 170) & (g > 120) & (b < 110) & (r - b > 90)
    if lit.any():
        f[lit, :3] = (f[lit, :3] * 0.4).astype(np.uint8)
        return Image.fromarray(a, "RGBA")
    rows = np.nonzero(f[:, :, 3].any(1))[0]
    top = rows[0] + (rows[-1] - rows[0]) // 3
    red = (f[:, :, 3] > 0) & (r > 150) & (r - g > 80) & (r - b > 80)
    red[top:] = False
    g2 = a[:, fw:2 * fw]
    g2[red, :3] = (255, 214, 90)
    return Image.fromarray(a, "RGBA")


def dim_thrusters(img, fw):
    """The first frame with its bright blue (thrusters flaring) dimmed, on a sheet
    whose two frames are the same figure: two drawn drones never kept one shape."""
    a = np.array(img)
    f = a[:, :fw]
    r, g, b = (f[:, :, i].astype(int) for i in range(3))
    hot = (f[:, :, 3] > 0) & (b > 150) & (b - r > 60)
    f[hot, :3] = (f[hot, :3] * np.array([0.35, 0.5, 0.6])).astype(np.uint8)
    return Image.fromarray(a, "RGBA")
