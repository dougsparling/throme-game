"""Colour a Hunyuan3D mesh from its front reference and save it lighter.

  blender -b -P blender_paint.py -- IN.glb REF.png OUT.blend [--faces 80000] [--side SIDE.png] [--decard]

With --side (the figure in profile from its left, facing left in the picture),
each point is coloured from whichever view faces it more squarely.

The reference is projected straight through the model from the front (along Y),
so every point takes the colour of the figure where it sits in the picture: the
sides and back get the front's colours, which at sprite size is what we want.
The mesh is decimated first so rigging later stays quick.
"""
import sys
import bpy, numpy as np
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1:]
src, ref, out = args[:3]
faces = int(args[args.index("--faces") + 1]) if "--faces" in args else 80000

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
bpy.context.view_layer.objects.active = objs[0]
for o in objs: o.select_set(True)
if len(objs) > 1: bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
ob.name = "body"

# Hunyuan3D sometimes builds a thin flat card behind a narrow figure, through its
# middle: drop points that face front or back and are under 3 cm thick, or have
# nothing behind them at all
if "--decard" in args:
    import bmesh
    from mathutils.bvhtree import BVHTree
    bm = bmesh.new(); bm.from_mesh(ob.data); bm.normal_update()
    tree = BVHTree.FromBMesh(bm)
    scale = 1.8 / (max(v.co.z for v in bm.verts) - min(v.co.z for v in bm.verts))
    thin = []
    for v in bm.verts:
        n = v.normal
        if abs(n.y) < 0.5:
            continue
        hit = tree.ray_cast(v.co - n * 1e-4, -n)
        if hit[0] is None or hit[3] * scale < 0.03:  # a single open sheet has no back
            thin.append(v)
    # the card is flat: keep only thin points at the commonest depth, which spares
    # thin armour plates elsewhere
    ys = np.array([v.co.y for v in thin])
    hist, edges = np.histogram(ys, bins=60)
    plane = (edges[hist.argmax()] + edges[hist.argmax() + 1]) / 2
    thin = [v for v in thin if abs(v.co.y - plane) < 0.02 / scale]
    print("card points", len(thin), "of", len(bm.verts))
    bmesh.ops.delete(bm, geom=thin, context="VERTS")
    bm.to_mesh(ob.data); bm.free()

# keep the largest connected piece
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.separate(type="LOOSE")
bpy.ops.object.mode_set(mode="OBJECT")
parts = [o for o in bpy.context.scene.objects if o.type == "MESH"]
keep = max(parts, key=lambda o: len(o.data.vertices))
for o in parts:
    if o is not keep:
        bpy.data.objects.remove(o)
ob = keep
ob.name = "body"
bpy.context.view_layer.objects.active = ob
ob.select_set(True)
print("pieces", len(parts))

# put the feet on the ground at the origin, height 1.8 (a person in metres)
co = np.array([v.co for v in ob.data.vertices])
lo, hi = co.min(0), co.max(0)
k = 1.8 / (hi[2] - lo[2])
for v in ob.data.vertices:
    v.co = Vector(((v.co.x - (lo[0] + hi[0]) / 2) * k, (v.co.y - (lo[1] + hi[1]) / 2) * k, (v.co.z - lo[2]) * k))

mod = ob.modifiers.new("dec", "DECIMATE")
mod.ratio = min(1.0, faces / len(ob.data.polygons))
bpy.ops.object.modifier_apply(modifier="dec")
bpy.ops.object.shade_smooth()

def project(path, horiz, flip=False):
    """Colour every point from one picture, projected along the axis it doesn't use."""
    img = bpy.data.images.load(path)
    w, h = img.size
    px = np.array(img.pixels[:]).reshape(h, w, 4)[:, :, :3]  # row 0 is the bottom
    fg = (px.min(2) < 0.9)
    ys, xs = np.nonzero(fg)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    co = np.array([v.co for v in ob.data.vertices])
    lo, hi = co.min(0), co.max(0)
    u = (co[:, horiz] - lo[horiz]) / (hi[horiz] - lo[horiz])
    if flip:
        u = 1 - u
    t = (co[:, 2] - lo[2]) / (hi[2] - lo[2])
    pxs = np.clip((x0 + u * (x1 - x0)).round().astype(int), 0, w - 1)
    pys = np.clip((y0 + t * (y1 - y0)).round().astype(int), 0, h - 1)
    cols = px[pys, pxs].copy()
    # off the silhouette: the nearest figure pixel in the same row, either way (stepping
    # toward the middle finds only background between the legs); none close: unknown
    for i in np.nonzero(~fg[pys, pxs])[0]:
        row = np.nonzero(fg[pys[i]])[0]
        if len(row) and np.abs(row - pxs[i]).min() < 0.04 * (x1 - x0 + y1 - y0):
            cols[i] = px[pys[i], row[np.abs(row - pxs[i]).argmin()]]
        else:
            cols[i] = np.nan
    return cols


# each point takes its colour from a view that can actually see it: a point behind
# something (a thigh behind the skirt) would otherwise take that thing's colour
import bmesh
from mathutils.bvhtree import BVHTree
bm = bmesh.new(); bm.from_mesh(ob.data); bm.normal_update()
tree = BVHTree.FromBMesh(bm)
pts = [v.co.copy() for v in bm.verts]
nrm = np.array([v.normal[:] for v in bm.verts])
bm.free()


def seen(direction):
    """Points with nothing between them and a camera far off along direction."""
    d = Vector(direction)
    return np.array([tree.ray_cast(p + d * 1e-3, d)[0] is None for p in pts])


front = project(ref, 0)
views = [(front, seen((0, -1, 0)), -nrm[:, 1]),         # front: the camera is on -Y
         (front, seen((0, 1, 0)), nrm[:, 1] * 0.99)]    # the back, as the front mirrored
if "--side" in args:
    side = project(args[args.index("--side") + 1], 1)  # from his left (+X), facing left
    views.append((side, seen((1, 0, 0)), nrm[:, 0]))
    views.append((side, seen((-1, 0, 0)), -nrm[:, 0]))  # his right: the left view mirrored
best = np.full(len(pts), -9.0)
cols = np.zeros((len(pts), 3))
for c, vis, facing in views:
    take = vis & (facing > best) & ~np.isnan(c).any(1)
    cols[take], best[take] = c[take], facing[take]
known = best > -9
print("seen by a view", int(known.sum()), "of", len(pts))
# the rest (seen by no view: between the legs, under the arms) from their neighbours
ed = np.array([e.vertices[:] for e in ob.data.edges])
for _ in range(200):
    if known.all():
        break
    acc = np.zeros((len(pts), 3)); cnt = np.zeros(len(pts))
    for i, j in ((0, 1), (1, 0)):
        k = known[ed[:, i]]
        np.add.at(acc, ed[k, j], cols[ed[k, i]]); np.add.at(cnt, ed[k, j], 1)
    fill = ~known & (cnt > 0)
    cols[fill] = acc[fill] / cnt[fill, None]
    known |= fill

attr = ob.data.color_attributes.new("col", "FLOAT_COLOR", "POINT")
attr.data.foreach_set("color", np.c_[cols, np.ones(len(cols))].ravel())

mat = bpy.data.materials.new("vcol"); mat.use_nodes = True
nt = mat.node_tree
bsdf = nt.nodes["Principled BSDF"]
vc = nt.nodes.new("ShaderNodeVertexColor"); vc.layer_name = "col"
nt.links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])
ob.data.materials.clear(); ob.data.materials.append(mat)
print("faces", len(ob.data.polygons), "verts", len(ob.data.vertices))
bpy.ops.wm.save_as_mainfile(filepath=out)
