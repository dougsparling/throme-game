"""Give a painted mesh a trivial rig so blender_sprite.py can render it: a root
bone, and for an insect a hinge bone per wing.

  blender -b -P blender_static.py -- IN.blend OUT.blend [--wings Z]

With --wings Z, points above height Z (in the painted mesh, 1.8 tall, facing -Y)
are the wings: those on +X follow `wing_l`, on -X `wing_r`, hinged on the body's
centre line at that height. Everything else follows `root`.
"""
import sys
import bpy, numpy as np
from mathutils import Vector

a = sys.argv[sys.argv.index("--") + 1:]
src, out = a[:2]
wz = float(a[a.index("--wings") + 1]) if "--wings" in a else None
bpy.ops.wm.open_mainfile(filepath=src)
body = bpy.data.objects["body"]
co = np.array([v.co for v in body.data.vertices])
bpy.ops.object.armature_add(location=(0, 0, 0))
arm = bpy.context.object
arm.name = "rig"
bpy.ops.object.mode_set(mode="EDIT")
eb = arm.data.edit_bones
for b in list(eb):
    eb.remove(b)
r = eb.new("root"); r.head, r.tail = Vector((0, 0, 0)), Vector((0, 0, 0.5))
if wz is not None:
    cy = float(np.median(co[co[:, 2] > wz][:, 1])) if (co[:, 2] > wz).any() else 0.0
    for side, s in (("l", 1), ("r", -1)):
        b = eb.new(f"wing_{side}"); b.head = Vector((0.05 * s, cy, wz)); b.tail = Vector((0.5 * s, cy, wz)); b.parent = r
bpy.ops.object.mode_set(mode="OBJECT")
for g in list(body.vertex_groups):
    body.vertex_groups.remove(g)
G = {n: body.vertex_groups.new(name=n) for n in [b.name for b in arm.data.bones]}
n = {"root": 0, "wing_l": 0, "wing_r": 0}
for v in body.data.vertices:
    k = "root"
    if wz is not None and v.co.z > wz:
        k = "wing_l" if v.co.x > 0 else "wing_r"
    G[k].add([v.index], 1.0, "REPLACE"); n[k] += 1
print("weights", n)
body.parent = arm
md = body.modifiers.new("rig", "ARMATURE"); md.object = arm
bpy.ops.wm.save_as_mainfile(filepath=out)
print("saved", out)
