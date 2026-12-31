"""Rig a painted four-legged mesh (a bear, a rat) with a simple armature of our own.

  blender -b -P blender_quad.py -- IN.blend OUT.blend SPEC.json [--leg_r 0.2]

The mesh stands on all fours, feet at z = 0, facing -Y (head toward -Y), its
left side on +X, as blender_paint.py leaves a turnaround's mesh. The armature:
a spine from the hips to the shoulders, a head bone forward from the shoulders,
a tail bone back from the hips, and four two-bone legs,
`{front,back}_{up,lo}_{l,r}`. Weights are by distance, not Blender's bone heat
(which fails on rough meshes): points in a leg's column below the belly follow
that leg (the upper bone above the knee, blended across it), points ahead of the
shoulders follow the head, points behind the hips the tail, the rest the spine.
The measured joints are written into SPEC.json under "quad".
"""
import sys, json
import bpy, numpy as np
from mathutils import Vector

a = sys.argv[sys.argv.index("--") + 1:]
src, out, spec = a[:3]
opt = lambda k, d: type(d)(a[a.index(k) + 1]) if k in a else d
bpy.ops.wm.open_mainfile(filepath=src)
body = bpy.data.objects["body"]
co = np.array([v.co for v in body.data.vertices])
H = co[:, 2].max()
y0, y1 = co[:, 1].min(), co[:, 1].max()  # nose (front, -Y) to tail

# feet: the low points, in four groups by side and by front or back
low = co[co[:, 2] < 0.12 * H]
ymid = (low[:, 1].min() + low[:, 1].max()) / 2
feet = {}
for fb, sel in (("front", low[:, 1] < ymid), ("back", low[:, 1] >= ymid)):
    for side, s2 in (("l", low[:, 0] > 0), ("r", low[:, 0] <= 0)):
        p = low[sel & s2]
        feet[(fb, side)] = np.median(p, axis=0)
# the belly: the lowest body point between the legs, along the middle
yf = (feet[("front", "l")][1] + feet[("front", "r")][1]) / 2
yb = (feet[("back", "l")][1] + feet[("back", "r")][1]) / 2
mid = co[(np.abs(co[:, 0]) < 0.02 * H) & (co[:, 1] > yf + 0.25 * (yb - yf)) & (co[:, 1] < yb - 0.25 * (yb - yf))]
belly = opt("--belly", float(np.percentile(mid[:, 2], 3)) if len(mid) else 0.45 * H)
top = belly + 0.12 * H  # where the legs join the body
back = np.percentile(co[(co[:, 1] > yf) & (co[:, 1] < yb), 2], 90)
spine_z = (belly + back) / 2

J = {"H": float(H), "belly": float(belly), "top": float(top), "spine_z": float(spine_z),
     "front_y": float(yf), "back_y": float(yb), "nose_y": float(y0), "tail_y": float(y1),
     "feet": {f"{fb}_{s}": [float(v) for v in p] for (fb, s), p in feet.items()}}

bpy.ops.object.armature_add(location=(0, 0, 0))
arm = bpy.context.object
arm.name = "rig"
bpy.ops.object.mode_set(mode="EDIT")
eb = arm.data.edit_bones
for b in list(eb):
    eb.remove(b)


def bone(name, h, t, parent=None):
    b = eb.new(name)
    b.head, b.tail = Vector(h), Vector(t)
    if parent:
        b.parent = eb[parent]
    return b


bone("spine", (0, yb, spine_z), (0, yf, spine_z))
bone("head", (0, yf, spine_z), (0, y0, spine_z), "spine")
bone("tail", (0, yb, spine_z), (0, y1, spine_z), "spine")
for (fb, side), p in feet.items():
    x, y = p[0], p[1]
    knee = top * 0.5
    bone(f"{fb}_up_{side}", (x, y, top), (x, y - 0.01, knee), "spine")
    bone(f"{fb}_lo_{side}", (x, y - 0.01, knee), (x, y, 0.02), f"{fb}_up_{side}")
bpy.ops.object.mode_set(mode="OBJECT")

# weights by distance
for g in list(body.vertex_groups):
    body.vertex_groups.remove(g)
G = {b.name: body.vertex_groups.new(name=b.name) for b in arm.data.bones}
R = opt("--leg_r", 0.2)  # metres from a foot's column that still counts as that leg
counts = {}
for v in body.data.vertices:
    x, y, z = v.co
    best, bd = None, 9.0
    for (fb, side), p in feet.items():
        d = ((x - p[0]) ** 2 + (y - p[1]) ** 2) ** 0.5
        if d < bd:
            best, bd = (fb, side), d
    if z < top and bd < R:
        fb, side = best
        knee = top * 0.5
        t = max(0.0, min(1.0, (z - (knee - 0.06 * H)) / (0.12 * H)))  # 1 above the knee band, 0 below
        if t > 0:
            G[f"{fb}_up_{side}"].add([v.index], t, "REPLACE")
        if t < 1:
            G[f"{fb}_lo_{side}"].add([v.index], 1 - t, "REPLACE")
        k = f"{fb}_{side}"
    elif y < yf - 0.05 * H:
        G["head"].add([v.index], 1.0, "REPLACE"); k = "head"
    elif y > yb + 0.1 * H:
        G["tail"].add([v.index], 1.0, "REPLACE"); k = "tail"
    else:
        G["spine"].add([v.index], 1.0, "REPLACE"); k = "spine"
    counts[k] = counts.get(k, 0) + 1
print("weights", counts)
body.parent = arm
md = body.modifiers.new("rig", "ARMATURE"); md.object = arm
S = json.load(open(spec))
S["quad"] = J
json.dump(S, open(spec, "w"), indent=1)
bpy.ops.wm.save_as_mainfile(filepath=out)
print("joints", {k: (round(v, 3) if isinstance(v, float) else v) for k, v in J.items() if k != "feet"})
print("saved", out)
