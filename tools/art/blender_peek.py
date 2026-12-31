"""Quick look at a mesh: blender -b -P blender_peek.py -- IN.glb|IN.blend OUT.png

Renders front, side and back views side by side (Workbench), in grey clay, or for a
.blend in its painted colours, with the mesh's size and triangle count printed.
"""
import sys, math
import bpy
from mathutils import Vector

src, out = sys.argv[sys.argv.index("--") + 1:][:2]
if src.endswith(".blend"):
    bpy.ops.wm.open_mainfile(filepath=src)
else:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src)
objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
lo = Vector([min(p[i] for p in pts) for i in range(3)])
hi = Vector([max(p[i] for p in pts) for i in range(3)])
print("size", tuple(round(v, 3) for v in hi - lo), "tris", sum(len(o.data.polygons) for o in objs))

scene = bpy.context.scene
scene.render.engine = "BLENDER_WORKBENCH"
scene.display.shading.light = "STUDIO"
scene.display.shading.color_type = "VERTEX" if src.endswith(".blend") else "OBJECT"
scene.render.resolution_x, scene.render.resolution_y = 512, 512
scene.render.film_transparent = False
world = bpy.data.worlds.new("w"); scene.world = world
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
scene.collection.objects.link(cam); scene.camera = cam
cam.data.type = "ORTHO"
mid = (lo + hi) / 2
size = max(hi - lo) * 1.1
cam.data.ortho_scale = size

import tempfile, os
tiles = []
# glTF imports Y-up as Blender Z-up; the model faces -Y (towards a front camera at -Y)
for i, ang in enumerate((0, 90, 180)):
    a = math.radians(ang)
    cam.location = mid + Vector((math.sin(a) * size * 3, -math.cos(a) * size * 3, 0))
    cam.rotation_euler = (math.radians(90), 0, a)
    path = os.path.join(tempfile.gettempdir(), f"peek{i}.png")
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    tiles.append(bpy.data.images.load(path))

w = 512
sheet = bpy.data.images.new("sheet", w * len(tiles), w)
import array
px = array.array("f", [0.0] * (w * len(tiles) * w * 4))
for t, img in enumerate(tiles):
    src_px = img.pixels[:]
    for y in range(w):
        row = src_px[y * w * 4:(y + 1) * w * 4]
        start = (y * w * len(tiles) + t * w) * 4
        px[start:start + w * 4] = array.array("f", row)
sheet.pixels = px
sheet.filepath_raw = out; sheet.file_format = "PNG"; sheet.save()
