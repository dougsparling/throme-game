"""Pose a rigged figure into the game's 12 frames and render them from the side.

  blender -b -P blender_sprite.py -- RIG.blend SPEC.json OUT.png [--w 48 --h 80 --px 66 --scale 4 --shift 0 --yaw 35]

SPEC.json is the character's (see art/3d/atlas.json): its palette names each
material with the colour it has in the painted mesh ("match") and the colour
the sprite shows ("show"); "flat" ones (a glowing visor) are not shaded.

Frames: 0 idle, 1-4 walk (near leg forward, passing with the far leg lifted, far
leg forward, passing with the near leg lifted), 5 airborne, 6-11 the same with
the near arm thrust straight forward at shoulder height. The figure faces right
(it faces -Y in the scene; the camera sits on -X, so its right side is near).
Poses are swings about the world's axes at each joint, so they read the same
for any figure on Quaternius's skeleton. Each frame is rendered at `scale` times
the sprite size and reduced by taking the commonest colour in each block, which
keeps edges hard (no blending with the background).
"""
import sys, math
import bpy, numpy as np
from mathutils import Matrix, Vector

a = sys.argv[sys.argv.index("--") + 1:]
src, spec, out = a[:3]
import json
SPEC = json.load(open(spec))
opt = lambda k, d: type(d)(a[a.index(k) + 1]) if k in a else d
W, H, PX, S = opt("--w", 48), opt("--h", 80), opt("--px", 66), opt("--scale", 4)

bpy.ops.wm.open_mainfile(filepath=src)
rig, body = bpy.data.objects["rig"], bpy.data.objects["body"]
rig.animation_data_clear()
scene = bpy.context.scene
NEAR, FAR = "r", "l"


def turn(bone, deg, axis):
    """Swing a bone (and everything below it) about a world axis through its head."""
    pb = rig.pose.bones[bone]
    h = pb.head.copy()  # armature space, as pb.matrix is
    R = Matrix.Translation(h) @ Matrix.Rotation(math.radians(deg), 4, axis) @ Matrix.Translation(-h)
    pb.matrix = R @ pb.matrix
    bpy.context.view_layer.update()


fwd = lambda bone, deg: turn(bone, -deg, "X")  # positive: the far end swings forward (-Y)


def aim(bone, target):
    """Turn a bone (and everything below it) so it points along target (armature space)."""
    pb = rig.pose.bones[bone]
    h = pb.head.copy()
    q = (pb.tail - pb.head).normalized().rotation_difference(Vector(target).normalized())
    pb.matrix = Matrix.Translation(h) @ q.to_matrix().to_4x4() @ Matrix.Translation(-h) @ pb.matrix
    bpy.context.view_layer.update()


SCREEN_RIGHT = (0.0, -1.0, 0.0)  # set once the camera is placed


def arm_down(side, deg=78):
    turn(f"upperarm_{side}", deg if side == "l" else -deg, "Y")


def pose(legs, arms, reach=False, lift=0.0):
    """legs/arms: {side: (upper swing, lower swing)} in degrees, forward positive."""
    for pb in rig.pose.bones:
        pb.matrix_basis = Matrix()
    bpy.context.view_layer.update()
    for side in "lr":
        arm_down(side)
    for side, (th, ca) in legs.items():
        fwd(f"thigh_{side}", th); fwd(f"calf_{side}", ca)
        fwd(f"foot_{side}", -(th + ca) * 0.6)  # keep the foot roughly level
    for side, (up, lo) in arms.items():
        if reach:
            continue
        fwd(f"upperarm_{side}", up); fwd(f"lowerarm_{side}", lo)
    if reach:
        # straight out toward screen right (the model's forward would point at the camera)
        aim(f"upperarm_{NEAR}", (SCREEN_RIGHT[0], SCREEN_RIGHT[1], 0.08))
        aim(f"lowerarm_{NEAR}", (SCREEN_RIGHT[0], SCREEN_RIGHT[1], 0.08))
        fwd(f"upperarm_{FAR}", -12); fwd(f"lowerarm_{FAR}", 15)  # held back, out of the way
    # stand on the ground: drop the figure so its lowest point touches z = 0
    dg = bpy.context.evaluated_depsgraph_get()
    m = body.evaluated_get(dg).to_mesh()
    low = min((body.matrix_world @ v.co).z for v in m.vertices)
    body.evaluated_get(dg).to_mesh_clear()
    rig.location.z -= low - lift
    bpy.context.view_layer.update()


def gait(t):
    """The walk as one continuous cycle, t in [0, 1): 0 has the near leg forward
    and planted, 0.25 the far leg passing (lifted), 0.5 the far leg forward,
    0.75 the near leg passing. Arms swing against the legs."""
    legs, arms = {}, {}
    for side, ph in ((NEAR, 0.0), (FAR, 0.5)):
        p = (t + ph) % 1
        thigh = 26 * math.cos(2 * math.pi * p)
        # the knee gives a little in stance and folds up through the swing
        flex = 60 * math.sin(math.pi * (p - 0.5) / 0.5) if p >= 0.5 else 8 * math.sin(math.pi * p / 0.5)
        if 0.38 < p < 0.5:  # pushing off: the trailing knee starts to bend
            flex = 30 * (p - 0.38) / 0.12
        legs[side] = (thigh, -flex)
        arms[side] = (-22 * math.cos(2 * math.pi * p), 10 + 10 * max(0, -math.cos(2 * math.pi * p)))
    return dict(legs=legs, arms=arms)


# (thigh, calf) per leg and (upper, fore) per arm, near (r) and far (l)
POSES = [
    dict(legs={"r": (0, 0), "l": (0, 0)}, arms={"r": (-4, 8), "l": (4, 8)}),                 # idle
    gait(0.0), gait(0.25), gait(0.5), gait(0.75),                                            # walk
    dict(legs={"r": (45, -70), "l": (10, -45)}, arms={"r": (30, 30), "l": (-20, 30)}),       # airborne
]
WALK = opt("--walk", 0)  # render only a walk cycle of this many frames (plain, then arm out)
if WALK:
    POSES = [gait(i / WALK) for i in range(WALK)]

# ---- flat colour regions: group the painted colours into a few materials ----
import colorsys
K = opt("--materials", 7)
me = body.data
vc = np.array([c.color[:3] for c in me.color_attributes["col"].data])
hexc = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]) ** 2.2  # to linear
PAL = SPEC["palette"]
names = list(PAL)
K = len(names)


def feat(c):
    """Brightness counts for less than colour, so lighting in the paint matters less."""
    c = np.atleast_2d(c) ** (1 / 2.2)
    l = c @ [0.3, 0.59, 0.11]
    return np.c_[l * 0.6, (c[:, 0] - c[:, 1]) * 1.5, ((c[:, 0] + c[:, 1]) / 2 - c[:, 2]) * 1.5]


# entries with no "match" are for props and regions only, never matched to paint
match = feat(np.array([hexc(PAL[n].get("match", "#000000")) for n in names]))
miss = np.array([0 if "match" in PAL[n] else 1e9 for n in names])
lab = (((feat(vc)[:, None] - match[None]) ** 2).sum(2) + miss[None]).argmin(1)
ed = np.array([e.vertices[:] for e in me.edges])
for _ in range(6):  # each point takes its neighbourhood's commonest material: no speckles
    votes = np.zeros((len(vc), K)); np.add.at(votes, (np.arange(len(vc)), lab), 1.5)
    np.add.at(votes, (ed[:, 0], lab[ed[:, 1]]), 1); np.add.at(votes, (ed[:, 1], lab[ed[:, 0]]), 1)
    lab = votes.argmax(1)
# regions named in the spec are painted outright (a visor too thin to survive matching)
co = np.array([v.co for v in me.vertices])
for name, (x0, x1, y0, y1, z0, z1) in SPEC.get("regions", {}).items():
    inside = (co[:, 0] >= x0) & (co[:, 0] <= x1) & (co[:, 1] >= y0) & (co[:, 1] <= y1) & (co[:, 2] >= z0) & (co[:, 2] <= z1)
    lab[inside] = names.index(name)

# a stiff skirt: armour plates hanging below the belt follow the pelvis, not the
# thighs (weighted to the legs they swing and stretch like red trousers)
skirt_top = SPEC.get("skirt", [0, 0])[1]
if skirt_top:
    gidx = {g.name: g.index for g in body.vertex_groups}
    pelvis = body.vertex_groups["pelvis"]
    legs_ = {gidx[n] for n in gidx if n.startswith(("thigh", "calf", "pelvis", "spine_01"))}
    moved = 0
    for v in me.vertices:
        if lab[v.index] != names.index(SPEC.get("skirt_material", "armour")):
            continue
        if not (SPEC["skirt"][0] <= v.co.z <= skirt_top) or not v.groups:
            continue
        if max(v.groups, key=lambda g: g.weight).group not in legs_:
            continue  # a hand or forearm hanging beside the skirt
        for g in list(v.groups):
            body.vertex_groups[g.group].remove([v.index])
        pelvis.add([v.index], 1.0, "REPLACE")
        moved += 1
    print("skirt points", moved)

# the far arm and leg (the figure's left) are drawn in the darker shade
gname = {g.index: g.name for g in body.vertex_groups}
far = np.zeros(len(me.vertices))
for v in me.vertices:
    if v.groups:
        g = max(v.groups, key=lambda g: g.weight)
        n = gname[g.group]
        far[v.index] = n.endswith("_l") and not n.startswith("clavicle")

mats = []
for k in range(K):
    m = bpy.data.materials.new(f"m{k}")
    m.diffuse_color = ((k + 1) / 16, 0, 0, 1)  # an ID, read back from the ID render
    mats.append(m)
me.materials.clear()
for m in mats: me.materials.append(m)
for poly in me.polygons:
    poly.material_index = int(np.bincount(lab[list(poly.vertices)], minlength=K).argmax())
print("materials", dict(zip(names, np.bincount(lab, minlength=K).tolist())))


def prop_sword(sp):
    """A sheathed sword on the back: blade, crossguard and grip as boxes, on a spine bone."""
    import bmesh
    hilt, tip = Vector(sp["hilt"]), Vector(sp["tip"])
    ax = (hilt - tip).normalized()
    across = ax.cross(Vector((0, 1, 0))).normalized()
    bm = bmesh.new()
    parts = []

    def box(a, b, w, t, mat):
        d = (b - a); n = d.normalized()
        side = n.cross(Vector((0, 1, 0))).normalized() * w / 2
        up = Vector((0, 1, 0)) * t / 2
        vs = [bm.verts.new(p) for p in (a - side - up, a + side - up, a + side + up, a - side + up,
                                         b - side - up, b + side - up, b + side + up, b - side + up)]
        for f in ((0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)):
            face = bm.faces.new([vs[i] for i in f]); face.material_index = names.index(mat)

    box(tip, hilt, sp.get("width", 0.10), 0.04, sp["blade"])
    box(hilt - across * 0.17, hilt + across * 0.17, 0.05, 0.06, sp["guard"])
    box(hilt, hilt + ax * sp.get("grip_len", 0.22), 0.045, 0.045, sp["grip"])
    box(hilt + ax * sp.get("grip_len", 0.22), hilt + ax * (sp.get("grip_len", 0.22) + 0.06), 0.08, 0.07, sp["guard"])
    m = bpy.data.meshes.new("sword"); bm.to_mesh(m); bm.free()
    for mt in mats: m.materials.append(mt)
    o = bpy.data.objects.new("sword", m)
    scene.collection.objects.link(o)
    o.parent, o.parent_type, o.parent_bone = rig, "BONE", sp.get("bone", "spine_03")
    bpy.context.view_layer.update()
    o.matrix_world = Matrix()
    m.color_attributes.new("depth", "FLOAT_COLOR", "POINT")
    m.color_attributes.active_color = m.color_attributes["depth"]
    return o


PROPS = []
for name, sp in SPEC.get("props", {}).items():
    PROPS.append((prop_sword(sp), sp))


def ramp(c):
    """Shadow, base and light for one material: shadows lean purple, lights warm."""
    h, l, s_ = colorsys.rgb_to_hls(*np.clip(c, 0, 1) ** (1 / 2.2))  # work in display space
    toward = lambda h, t, a: (h + ((t - h + 0.5) % 1 - 0.5) * a) % 1
    sh = colorsys.hls_to_rgb(toward(h, 0.72, 0.12), max(0, l * 0.62), min(1, s_ * 1.1))
    mid = colorsys.hls_to_rgb(h, l, s_)
    lt = colorsys.hls_to_rgb(toward(h, 0.14, 0.10), min(1, l * 1.25 + 0.06), s_)
    return np.array([sh, mid, lt]) ** 2.2  # back to linear, as the image stores it


RAMPS = np.array([[hexc(PAL[n]["show"])] * 3 if PAL[n].get("flat") else ramp(hexc(PAL[n]["show"])) for n in names])
OUTLINE = hexc(SPEC.get("outline", "#16121f"))

# depth: written as a colour each frame (distance from the camera along X)
dep = me.color_attributes.new("depth", "FLOAT_COLOR", "POINT")
me.color_attributes.active_color = dep

scene.render.engine = "BLENDER_WORKBENCH"
sh = scene.display.shading
sh.show_specular_highlight = False
sh.show_object_outline = False
sh.show_cavity = False
scene.display.render_aa = "OFF"
scene.render.film_transparent = True
scene.render.resolution_x, scene.render.resolution_y = W * S, H * S
scene.view_settings.view_transform = "Standard"
scene.render.image_settings.color_depth = "16"
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
scene.collection.objects.link(cam); scene.camera = cam
cam.data.type = "ORTHO"
cam.data.ortho_scale = 1.8 * H / PX  # the larger side (height) spans this many metres
px = cam.data.ortho_scale / H
YAW = opt("--yaw", 35.0)  # degrees the camera turns from the side toward the front (a 3/4 view)
ya = math.radians(-90 + YAW)
VIEW = np.array([math.sin(ya), -math.cos(ya), 0.0])  # camera position direction, unit
cam.location = (10 * VIEW[0], 10 * VIEW[1], cam.data.ortho_scale / 2 - px)
cam.rotation_euler = (math.radians(90), 0, ya)
SCREEN_RIGHT = (-VIEW[1], VIEW[0], 0.0)
SHIFT = opt("--shift", 0.0)  # sprite pixels to set the figure back (left), making room for a reach
cam.location.x += SCREEN_RIGHT[0] * SHIFT * px
cam.location.y += SCREEN_RIGHT[1] * SHIFT * px

import tempfile, os
path = os.path.join(tempfile.gettempdir(), "sprite_pass.png")


sh.cavity_type = "BOTH"
sh.cavity_ridge_factor, sh.cavity_valley_factor = 0.0, opt("--valley", 1.5)
sh.curvature_ridge_factor, sh.curvature_valley_factor = 0.0, opt("--valley", 1.5)


def shot(light, colour, cavity=False):
    sh.light, sh.color_type = light, colour
    sh.show_cavity = cavity
    if colour == "SINGLE":
        sh.single_color = (0.5, 0.5, 0.5)
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(path)
    a = np.array(img.pixels[:]).reshape(H * S, W * S, 4)
    bpy.data.images.remove(img)
    return a


def blocks(a):
    return a.reshape(H, S, W, S, -1).transpose(0, 2, 1, 3, 4).reshape(H, W, S * S, -1)


DEPTH_STEP = opt("--edge", 0.12)  # metres nearer that draws a line on the farther pixel
LIT = []
frames = []
for reach in (False, True):
    for p in POSES:
        pose(**p, reach=reach, lift=0.25 if not WALK and p is POSES[5] else 0.0)
        dg = bpy.context.evaluated_depsgraph_get()
        for ob, flag in [(body, far)] + [(o, np.zeros(len(o.data.vertices))) for o, _ in PROPS]:
            em = ob.evaluated_get(dg).to_mesh()
            xs = np.array([np.dot(ob.matrix_world @ v.co, VIEW) for v in em.vertices])
            ob.evaluated_get(dg).to_mesh_clear()
            d = np.clip((1.5 - xs) / 3.0, 0, 1)  # near the camera is small
            ob.data.color_attributes["depth"].data.foreach_set("color", np.c_[d, flag, np.zeros_like(d), np.ones_like(d)].ravel())
            ob.data.update()
        for o, sp in PROPS:
            o.hide_render = reach and sp.get("hide_when_reaching", False)
        ids = blocks(shot("FLAT", "MATERIAL"))
        lit = blocks(shot("FLAT", "SINGLE", cavity=True))
        dp = blocks(shot("FLAT", "VERTEX"))
        idk = np.where(ids[..., 3] > 0.5, np.rint(ids[..., 0] * 16).astype(int) - 1, -1)
        kmap = np.full((H, W), -1)
        vmap = np.zeros((H, W))
        depth = np.full((H, W), 9.0)
        farmap = np.zeros((H, W), bool)
        for y in range(H):
            for x in range(W):
                c = np.bincount(idk[y, x] + 1, minlength=K + 1)
                k = c.argmax() - 1
                if k < 0:
                    continue
                m = idk[y, x] == k
                v = lit[y, x, m, 0].mean()
                LIT.append(v)
                kmap[y, x], vmap[y, x] = k, v
                depth[y, x] = dp[y, x, m, 0].min()
                farmap[y, x] = dp[y, x, m, 1].mean() > 0.5
        # despeckle: a pixel no neighbour shares its material with takes their commonest
        for y in range(H):
            for x in range(W):
                if kmap[y, x] < 0:
                    continue
                nb = [kmap[yy, xx] for yy, xx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1))
                      if 0 <= yy < H and 0 <= xx < W and kmap[yy, xx] >= 0]
                if nb and kmap[y, x] not in nb:
                    kmap[y, x] = max(set(nb), key=nb.count)
        # inner lines: a pixel with a clearly nearer neighbour is an edge behind something
        solid = kmap >= 0
        line = np.zeros_like(solid)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nb = np.roll(depth, (dy, dx), (0, 1))
            line |= solid & (nb < depth - DEPTH_STEP / 3.0) & (nb < 9)
        frames.append((kmap, vmap, line, farmap))

# flat colour; the darker shade only where the cavity pass darkens (creases and
# seams) and on the far limbs; inner lines in the darker shade, or the outline
# colour where the pixel is already dark
base = np.median(LIT)
CREASE = opt("--crease", 0.88)
out_frames = []
for kmap, vmap, line, farmap in frames:
    small = np.zeros((H, W, 4))
    solid = kmap >= 0
    dark = solid & ((vmap < base * CREASE) | farmap)
    band = np.where(dark, 0, 1)
    small[solid, :3] = RAMPS[kmap[solid], band[solid]]
    small[solid, 3] = 1
    lk = kmap[line]
    small[line, :3] = np.where(dark[line][:, None], OUTLINE[None], RAMPS[lk, 0])
    out_frames.append(small)
frames = out_frames

sheet = np.concatenate(frames, axis=1)  # rows bottom-up, as Blender stores them
solid = sheet[:, :, 3] > 0
edge = np.zeros_like(solid)
edge[1:] |= solid[:-1]; edge[:-1] |= solid[1:]; edge[:, 1:] |= solid[:, :-1]; edge[:, :-1] |= solid[:, 1:]
edge &= ~solid
sheet[edge] = [*OUTLINE, 1]
im = bpy.data.images.new("sheet", sheet.shape[1], sheet.shape[0], alpha=True)
im.pixels = sheet.ravel()
im.filepath_raw = out; im.file_format = "PNG"; im.save()
print("cavity percentiles", (np.percentile(LIT, [5, 10, 25, 50, 75]) / base).round(2))
print("saved", out, sheet.shape[1], "x", sheet.shape[0])
