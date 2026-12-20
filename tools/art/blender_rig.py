"""Fit Quaternius's skeleton (Universal Animation Library 2) to a painted mesh.

  blender -b -P blender_rig.py -- IN.blend RIG.glb OUT.blend JOINTS.json

JOINTS.json gives the figure's joints in metres (feet on the ground at the
origin, facing -Y, the figure's left on +X), left side only; the right mirrors:
  {"pelvis": z, "spine": [z1, z2, z3], "neck": z, "head": [z, top],
   "shoulder": [x, y, z], "elbow": [...], "wrist": [...], "hand_end": [...],
   "hip": [...], "knee": [...], "ankle": [...], "toe": [...]}

How it keeps Quaternius's bone axes, so their clips (and poses written for their
rig) play unchanged: the arms are built along his T-pose direction at our
lengths, then turned down about the shoulder to lie in the mesh's A-pose arms.
The mesh is bound there with automatic weights, the arms are posed back up to
the T, and that pose is applied as the rest pose (mesh and skeleton together).
"""
import sys, json, math
import bpy
from mathutils import Vector, Matrix

a = sys.argv[sys.argv.index("--") + 1:]
src, rig, out, joints = a[:4]
J = json.load(open(joints))
bpy.ops.wm.open_mainfile(filepath=src)
body = bpy.data.objects["body"]
bpy.ops.import_scene.gltf(filepath=rig)
for o in list(bpy.context.scene.objects):
    if o.type == "MESH" and o is not body:
        bpy.data.objects.remove(o)
arm = next(o for o in bpy.context.scene.objects if o.type == "ARMATURE")
arm.name = "rig"
bpy.ops.object.select_all(action="DESELECT")
bpy.context.view_layer.objects.active = arm
arm.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

V = lambda p, s=1: Vector((p[0] * s, p[1], p[2]))
bpy.ops.object.mode_set(mode="EDIT")
eb = arm.data.edit_bones


def place(name, head, tail):
    b = eb[name]
    roll_axis = b.z_axis.copy()
    b.head, b.tail = head, tail
    b.align_roll(roll_axis)  # keep the bone's twist as Quaternius had it


def follow(parent, children, old_ref, new_ref, k):
    """Move bones hanging off a placed bone (fingers, toes) with it, scaled by k."""
    for n in children:
        b = eb[n]
        b.head = new_ref + (b.head - old_ref) * k
        b.tail = new_ref + (b.tail - old_ref) * k


z = J["spine"]
place("pelvis", Vector((0, 0, J["pelvis"])), Vector((0, 0, z[0])))
place("spine_01", Vector((0, 0, z[0])), Vector((0, 0, z[1])))
place("spine_02", Vector((0, 0, z[1])), Vector((0, 0, z[2])))
place("spine_03", Vector((0, 0, z[2])), Vector((0, 0, J["neck"])))
place("neck_01", Vector((0, 0, J["neck"])), Vector((0, 0, J["head"][0])))
place("Head", Vector((0, 0, J["head"][0])), Vector((0, 0, J["head"][1])))

for side, s in (("l", 1), ("r", -1)):
    sh, el, wr, he = (V(J[k], s) for k in ("shoulder", "elbow", "wrist", "hand_end"))
    l1, l2, l3 = (el - sh).length, (wr - el).length, (he - wr).length
    x = Vector((s, 0, 0))  # Quaternius's T-pose arm direction
    old_hand = eb[f"hand_{side}"].head.copy()
    old_len = (eb[f"hand_{side}"].tail - eb[f"hand_{side}"].head).length + 0.12
    place(f"clavicle_{side}", Vector((0.03 * s, 0, sh.z + 0.03)), sh)
    place(f"upperarm_{side}", sh, sh + x * l1)
    place(f"lowerarm_{side}", sh + x * l1, sh + x * (l1 + l2))
    place(f"hand_{side}", sh + x * (l1 + l2), sh + x * (l1 + l2 + 0.4 * l3))
    fingers = [b.name for b in eb[f"hand_{side}"].children_recursive]
    follow(f"hand_{side}", fingers, old_hand, eb[f"hand_{side}"].head, l3 / old_len)
    # turn the arm down about the shoulder into the mesh's A-pose
    ang = math.atan2(-(wr - sh).z, abs((wr - sh).x))
    R = Matrix.Translation(sh) @ Matrix.Rotation(ang * s, 4, "Y") @ Matrix.Translation(-sh)
    for b in [eb[f"upperarm_{side}"]] + list(eb[f"upperarm_{side}"].children_recursive):
        b.transform(R)
    J.setdefault("_ang", {})[side] = ang * s

    hip, kn, an, toe = (V(J[k], s) for k in ("hip", "knee", "ankle", "toe"))
    place(f"thigh_{side}", hip, kn)
    place(f"calf_{side}", kn, an)
    ball = Vector((an.x, (an.y + toe.y) / 2, toe.z))
    place(f"foot_{side}", an, ball)
    place(f"ball_{side}", ball, toe)
    place(f"ball_leaf_{side}", toe, toe + Vector((0, -0.05, 0)))

bpy.ops.object.mode_set(mode="OBJECT")

# small loose pieces (a fingertip the mesh cut off at the glove) get bound to
# whatever they hang beside, the hip, and stay there in the air: drop them
import bmesh
bm = bmesh.new(); bm.from_mesh(body.data)
seen, drop = set(), []
for v0 in bm.verts:
    if v0.index in seen:
        continue
    isl, stack = [], [v0]
    seen.add(v0.index)
    while stack:
        v = stack.pop(); isl.append(v)
        for e in v.link_edges:
            o = e.other_vert(v)
            if o.index not in seen:
                seen.add(o.index); stack.append(o)
    if len(isl) < 0.01 * len(bm.verts):
        drop += isl
bmesh.ops.delete(bm, geom=drop, context="VERTS")
bm.to_mesh(body.data); bm.free()
print("loose points dropped", len(drop))

# bind
bpy.ops.object.select_all(action="DESELECT")
body.select_set(True); arm.select_set(True)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.parent_set(type="ARMATURE_AUTO")
groups = {g.name for g in body.vertex_groups}
print("weighted groups", len(groups))

# Automatic weights bind anything near a hand to it: a coat panel hanging beside
# the hand in the A-pose would follow the arm up into a wing. A point further
# than the arm's thickness from every arm bone loses its arm weights.
R = J.get("arm_radius", 0.1)
ARM = ("upperarm", "lowerarm", "hand", "thumb", "index", "middle", "ring", "pinky")
# (the finger bones too: long fingers reach past the hand bone, and freed
# fingertips were left hanging in the air where the A-pose had them)
segs = [(b.head_local.copy(), b.tail_local.copy()) for b in arm.data.bones
        if b.name.startswith(ARM)]


def dist(p):
    d = 9.0
    for a_, b_ in segs:
        ab = b_ - a_
        t = max(0.0, min(1.0, (p - a_).dot(ab) / ab.length_squared))
        d = min(d, (a_ + ab * t - p).length)
    return d


gname = {g.index: g.name for g in body.vertex_groups}
arm_groups = [g for g in body.vertex_groups if g.name.startswith(ARM)]
freed = 0
on_arm, off_arm = set(), set()
for v in body.data.vertices:
    if not any(gname[g.group].startswith(ARM) and g.weight > 0.01 for g in v.groups):
        continue
    if dist(v.co) <= R:
        on_arm.add(v.index)
        continue
    off_arm.add(v.index)
    for g in arm_groups:
        g.remove([v.index])
    if not any(g.weight > 0.01 for g in v.groups):
        body.vertex_groups["pelvis" if v.co.z < J["spine"][1] else "spine_03"].add([v.index], 1.0, "REPLACE")
    freed += 1
print("freed from the arms", freed)
# automatic weights can leave points with no weight at all (a fingertip, past the
# hand's heat): they stay put in the air when the arm moves. Each takes the weights
# of a weighted neighbour, spreading along the mesh's edges.
me_ = body.data
W_ = {v.index: [(g.group, g.weight) for g in v.groups if g.weight > 0.01] for v in me_.vertices}
nbr = {i: [] for i in W_}
for e in me_.edges:
    a_, b_ = e.vertices
    nbr[a_].append(b_); nbr[b_].append(a_)
todo = {i for i, w in W_.items() if not w}
print("unweighted points", len(todo))
while todo:
    done = {}
    for i in todo:
        src_ = next((n for n in nbr[i] if W_[n]), None)
        if src_ is not None:
            done[i] = W_[src_]
    if not done:
        break
    for i, ws in done.items():
        W_[i] = ws
        for g, w in ws:
            body.vertex_groups[g].add([i], w, "REPLACE")
    todo -= set(done)
# where the mesh fused a hand to the coat, faces join the two; cut them, or they
# stretch into wedges when the arm moves
import bmesh
bm = bmesh.new(); bm.from_mesh(body.data)
cut = [f for f in bm.faces if any(v.index in on_arm for v in f.verts) and any(v.index in off_arm for v in f.verts)]
bmesh.ops.delete(bm, geom=cut, context="FACES")
bm.to_mesh(body.data); bm.free()
print("faces cut between arm and body", len(cut))

# arms back up to the T, then make that the rest pose for both
bpy.ops.object.mode_set(mode="POSE")
for side in ("l", "r"):
    pb = arm.pose.bones[f"upperarm_{side}"]
    sh = pb.head.copy()
    R = Matrix.Translation(sh) @ Matrix.Rotation(-J["_ang"][side], 4, "Y") @ Matrix.Translation(-sh)
    pb.matrix = R @ pb.matrix
bpy.context.view_layer.update()
bpy.ops.object.mode_set(mode="OBJECT")
bpy.context.view_layer.objects.active = body
mod = next(m for m in body.modifiers if m.type == "ARMATURE")
bpy.ops.object.modifier_copy(modifier=mod.name)
bpy.ops.object.modifier_apply(modifier=mod.name)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="POSE")
bpy.ops.pose.select_all(action="SELECT")
bpy.ops.pose.armature_apply(selected=False)
bpy.ops.object.mode_set(mode="OBJECT")
bpy.ops.wm.save_as_mainfile(filepath=out)
print("saved", out)
