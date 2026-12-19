"""Colour a Hunyuan3D mesh from its front reference and save it lighter.

  blender -b -P blender_paint.py -- IN.glb REF.png OUT.blend [--faces 80000] [--side SIDE.png]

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
    cx = int((x0 + x1) / 2)
    for i in np.nonzero(~fg[pys, pxs])[0]:  # off the silhouette: step inwards to the figure
        for s_ in np.linspace(0, 1, 40):
            xx = int(round(pxs[i] + (cx - pxs[i]) * s_))
            if fg[pys[i], xx]:
                cols[i] = px[pys[i], xx]; break
    return cols


cols = project(ref, 0)
if "--side" in args:
    side = project(args[args.index("--side") + 1], 1)  # facing left: image left is -Y, the front
    n = np.array([v.normal for v in ob.data.vertices])
    use_side = np.abs(n[:, 0]) > np.abs(n[:, 1]) * 1.2
    cols[use_side] = side[use_side]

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
