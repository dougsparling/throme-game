"""List a painted mesh's main colours, to pick a character's palette "match" values.

  blender -b -P blender_colours.py -- IN.blend [K]

Clusters the painted colours (as stored: display values, the same as "match"
expects) and prints each with its point count and where it sits in height
(10th to 90th percentile, rest pose before rigging: the A-pose).
"""
import sys
import bpy, numpy as np

a = sys.argv[sys.argv.index("--") + 1:]
K = int(a[1]) if len(a) > 1 else 8
bpy.ops.wm.open_mainfile(filepath=a[0])
me = bpy.data.objects["body"].data
vc = np.array([c.color[:3] for c in me.color_attributes["col"].data])
z = np.array([v.co.z for v in me.vertices])
cent = vc[np.random.default_rng(0).choice(len(vc), K, replace=False)]
for _ in range(30):
    lab = ((vc[:, None] - cent[None]) ** 2).sum(2).argmin(1)
    cent = np.array([vc[lab == k].mean(0) if (lab == k).any() else cent[k] for k in range(K)])
for k in np.argsort(-np.bincount(lab, minlength=K)):
    m = lab == k
    print("#%02x%02x%02x" % tuple((np.clip(cent[k], 0, 1) * 255).astype(int)), int(m.sum()),
          "z %.2f-%.2f" % (np.percentile(z[m], 10), np.percentile(z[m], 90)))
