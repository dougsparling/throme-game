"""Guess a painted mesh's joints for blender_rig.py.

  blender -b -P blender_joints.py -- IN.blend OUT.json [BASE.json]

The mesh stands in an A-pose, feet at the origin, facing -Y, 1.8 tall (as
blender_paint.py leaves it). Heights along the body are fixed shares of the
height; widths come from the mesh: where the legs are, where the hands hang,
how broad the shoulders are. BASE.json, if given, supplies everything else
(palette, regions, props), and the joints are written over it.
"""
import sys, json
import bpy, numpy as np

a = sys.argv[sys.argv.index("--") + 1:]
src, out = a[:2]
J = json.load(open(a[2])) if len(a) > 2 else {}
bpy.ops.wm.open_mainfile(filepath=src)
co = np.array([v.co for v in bpy.data.objects["body"].data.vertices])
H = co[:, 2].max()
L = co[co[:, 0] > 0]  # the figure's left half; the right mirrors it


def slab(z, pts=L, dz=0.02):
    return pts[np.abs(pts[:, 2] - z) < dz]


r = lambda v: round(float(v), 3)

# legs: the middle of the left leg's cross-section, low down
leg = slab(0.30 * H)
leg = leg[leg[:, 0] > 0.03]
lx, ly = (leg[:, 0].min() + leg[:, 0].max()) / 2, (leg[:, 1].min() + leg[:, 1].max()) / 2
foot = L[(L[:, 2] < 0.04 * H) & (np.abs(L[:, 0] - lx) < 0.08)]
ankle = slab(0.07 * H)
ankle = ankle[np.abs(ankle[:, 0] - lx) < 0.1]

# hands: the outermost points; the arm runs from the shoulder to them
low = L[L[:, 2] < 0.6 * H]  # hands hang below the chest; elbows can stick out as far
hand = low[low[:, 0] > 0.85 * low[:, 0].max()]
hz = hand[:, 2]
wrist = np.array([np.percentile(hand[:, 0], 20), np.median(hand[:, 1]), np.percentile(hz, 80)])
hand_end = np.array([np.percentile(hand[:, 0], 80), np.median(hand[:, 1]), hz.min() + 0.02])
chest = slab(0.76 * H)
sh = np.array([0.7 * chest[:, 0].max(), np.median(chest[:, 1]), 0.745 * H])
elbow = sh + (wrist - sh) * 0.52

J.update({
    "pelvis": r(0.433 * H), "spine": [r(0.49 * H), r(0.567 * H), r(0.656 * H)],
    "neck": r(0.822 * H), "head": [r(0.867 * H), r(H)],
    "shoulder": [r(v) for v in sh], "elbow": [r(v) for v in elbow],
    "wrist": [r(v) for v in wrist], "hand_end": [r(v) for v in hand_end],
    "hip": [r(lx * 0.9), r(ly), r(0.405 * H)], "knee": [r(lx), r(ly - 0.03), r(0.222 * H)],
    "ankle": [r(lx), r(np.median(ankle[:, 1])), r(0.067 * H)],
    "toe": [r(lx), r(foot[:, 1].min() + 0.02), r(0.017 * H)],
})
json.dump(J, open(out, "w"), indent=1)
print({k: J[k] for k in ("shoulder", "wrist", "hip", "knee", "ankle", "toe")})
