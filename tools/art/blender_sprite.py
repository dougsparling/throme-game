"""Pose a rigged figure into the game's 12 frames and render them from the side.

  blender -b -P blender_sprite.py -- RIG.blend SPEC.json OUT.png [--w 48 --h 80 --px 66 --scale 4 --shift 0 --yaw 35]
  blender -b -P blender_sprite.py -- RIG.blend SPEC.json OUT.png --portrait [--span 0.62 --yaw 55]
  blender -b -P blender_sprite.py -- RIG.blend SPEC.json OUT.png --top --nes [--w 16 --h 16 --px 36]
  blender -b -P blender_sprite.py -- RIG.blend SPEC.json OUT.png --fall --nes --w 40 --h 32 --px 30 --scale 8

--top renders the figure from straight overhead instead, facing the top of
the frame: the idle pose and the four walk frames, for the walkers on the
maps crossed on foot (the game turns the frame to face the way it walks).
Nothing is drawn as near or far (there is no near side from above), and the
"dots" are left out (they are placed for the side view).

--fall renders three frames instead, for the party: thrown back off the feet
by a blow, nearly flat in the air, and lying on the back, the head at screen
left. Each is centred in its frame, which has to be wider than the others
(--w 40): a body lying down is as long as it was tall.

--portrait renders one picture instead of the frames: the idle pose, head and
shoulders, for the swap menu (48x42 by default: the size the game draws a
portrait at). `--span` is how many metres of the figure the frame is high,
from just over the top of the head down; `--yaw` defaults to 55, turned more
toward the front than the sprites, so that more of the face shows. The
spec's optional "portrait" block touches it up as "nes" does the small
sprites ("palette", "regions", "dots"), and its "eye" is used here too.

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
PORTRAIT = "--portrait" in a
TOP = "--top" in a  # from overhead: see above
FALL = "--fall" in a  # knocked down: see above
W, H, PX, S = opt("--w", 48), opt("--h", 42 if PORTRAIT else 80), opt("--px", 66.0), opt("--scale", 4)
SPAN = opt("--span", 0.62)  # (--portrait) metres of the figure the frame is high
# (--portrait) the spec's "portrait" block: "palette" entries changed or added,
# "regions" and "dots", as the "nes" block has them, for this size alone
PORT = SPEC.get("portrait", {}) if PORTRAIT else {}
# --nes: the low-res mode for the original 16x32 frames (off by default). Chibi
# proportions (a bigger head, shorter legs, a wider body), fewer colours, no crease
# shading, and forced one-pixel details. Settings: the spec's "nes" block (see 3D.md).
NES = "--nes" in a
NESP = {"wide": 1.3, "near_arm": 0.5, "edge": 0.06, "legs": 0.7, **SPEC.get("nes", {})} if NES else {}
SPEC.update(NESP.get("spec", {}))  # top-level keys changed at this size (a toaster's "tilt")
NES_HIP = SPEC.get("hip", [0, 0, 0.9])[2]  # the legs are shortened below this height

bpy.ops.wm.open_mainfile(filepath=src)
rig, body = bpy.data.objects["rig"], bpy.data.objects["body"]
rig.animation_data_clear()
scene = bpy.context.scene
NEAR, FAR = "r", "l"
TIPPED = [None]  # the rig's matrix before a prone frame tipped it over


def nes_proportions():
    """(--nes) After the pose is reset: scale the head up and the legs' length down
    (the calf and foot keep their own scale, so the feet stay their size)."""
    if not NES:
        return
    pbs = rig.pose.bones
    hs = NESP.get("head", 1.0 if (QUAD or STATIC) else 1.8)
    for hb in ("Head", "head"):
        if hb in pbs:
            pbs[hb].scale = (hs, hs, hs)
            if NESP.get("head_back"):  # metres back (and "head_up" up): the bigger head grows forward from the neck
                bpy.context.view_layer.update()
                pbs[hb].matrix = Matrix.Translation((0, NESP["head_back"], NESP.get("head_up", 0))) @ pbs[hb].matrix
    if not (QUAD or STATIC):
        ls = NESP["legs"]
        for side in "lr":
            for b in (f"calf_{side}", f"foot_{side}"):
                rig.data.bones[b].inherit_scale = "NONE"
            pbs[f"thigh_{side}"].scale = (1, ls, 1)
            pbs[f"calf_{side}"].scale = (1, ls, 1)
            ar = NESP.get("arms", 1.0)
            if ar != 1:
                pbs[f"upperarm_{side}"].scale = (ar, ar, ar)
    bpy.context.view_layer.update()


def nes_wide():
    """(--nes) Widen the figure: scale the rig across (world X and Y), not in height."""
    k = SPEC.get("nes", {}).get("wide", 1.0) if STATIC else NESP.get("wide", 1.3)  # (things without a skeleton: 1)
    if NES and k != 1:
        rig.scale = (rig.scale[0] * k, rig.scale[1] * k, rig.scale[2])
        bpy.context.view_layer.update()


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


def reach_to(side, target, pole=(0, 0, -1)):
    """Two-bone IK: put the hand at target (armature space), elbow bent toward pole."""
    up, lo = rig.pose.bones[f"upperarm_{side}"], rig.pose.bones[f"lowerarm_{side}"]
    l1, l2 = up.length, lo.length
    S, T = up.head.copy(), Vector(target)
    d = min((T - S).length, (l1 + l2) * 0.999)
    u = (T - S).normalized()
    a = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
    h = math.sqrt(max(0.0, l1 * l1 - a * a))
    p = Vector(pole) - u * Vector(pole).dot(u)
    p = p.normalized() if p.length > 1e-6 else Vector((0, 0, -1))
    E = S + u * a + p * h
    aim(f"upperarm_{side}", E - S)
    aim(f"lowerarm_{side}", (S + u * d) - rig.pose.bones[f"lowerarm_{side}"].head)


def arm_down(side, deg=78):
    turn(f"upperarm_{side}", deg if side == "l" else -deg, "Y")


ATTACK = SPEC.get("attack", "reach")  # "reach": near arm straight out; "hip_gun": a gun at the hip;
# "shoulder_rifle": a gun levelled at the shoulder in both hands
HOLD = next(([sp.get("hold", [0, 45])] for sp in SPEC.get("props", {}).values() if sp.get("type") == "staff"), [None])[0]


QUAD = "quad" in SPEC  # a four-legged rig from blender_quad.py


def drop(lift):
    """Stand on the ground: drop the figure so its lowest point is at z = lift."""
    dg = bpy.context.evaluated_depsgraph_get()
    m = body.evaluated_get(dg).to_mesh()
    low = min((body.matrix_world @ v.co).z for v in m.vertices)
    body.evaluated_get(dg).to_mesh_clear()
    rig.location.z -= low - lift
    bpy.context.view_layer.update()


def quad_pose(legs, arms=None, reach=False, lift=0.0, special=None):
    """legs: {"front_l": (upper, lower), ...} in degrees, forward positive; head and spine level."""
    for pb in rig.pose.bones:
        pb.matrix_basis = Matrix()
    bpy.context.view_layer.update()
    nes_proportions()
    for k, (u, l) in legs.items():
        fb, side = k.split("_")
        fwd(f"{fb}_up_{side}", u); fwd(f"{fb}_lo_{side}", l)
    if arms:  # for a quadruped, "arms" is the head's nod (degrees down) and the spine's pitch
        turn("spine", arms.get("pitch", 0), "X"); turn("head", -arms.get("nod", 0), "X")
    if NES:
        rig.scale = (1, 1, 1); nes_wide()
    drop(lift)


STATIC = bool(SPEC.get("static"))
STATIC_M0 = [None]  # no skeleton to speak of (blender_static.py): a toaster, an insect


def static_pose(legs=None, arms=None, reach=False, lift=0.0, special=None):
    """special: "up" or "down" flaps the wings (wing_l / wing_r) by "flap" degrees;
    "hop" lifts the whole thing and squashes it ("squash" < 1 is flatter)."""
    for pb in rig.pose.bones:
        pb.matrix_basis = Matrix()
    if STATIC_M0[0] is None:
        STATIC_M0[0] = rig.matrix_world.copy()
    rig.matrix_world = STATIC_M0[0]
    rig.scale = (1, 1, 1)
    if SPEC.get("tilt"):  # tip the top toward the camera, to show what is on top
        rig.matrix_world = Matrix.Rotation(math.radians(SPEC["tilt"]), 4, Vector(SCREEN_RIGHT)) @ rig.matrix_world
    bpy.context.view_layer.update()
    f = SPEC.get("flap", 35)
    if special in ("up", "down") and "wing_l" in rig.pose.bones:
        d = -f * 0.3 if special == "up" else f  # (a positive turn lowers wing_l; the mesh's wings already rest high)
        turn("wing_l", d, "Y"); turn("wing_r", -d, "Y")
    if special == "squash":
        rig.scale = (1.08, 1.08, SPEC.get("squash", 0.85))
        bpy.context.view_layer.update()
    nes_wide()
    drop(lift)


# Knocked down (--fall): how far over backward each frame is, in degrees.
FALL_TILT = {"fall1": 38, "fall2": 72, "fall3": 90}


def pose(legs, arms, reach=False, lift=0.0, special=None):
    """legs/arms: {side: (upper swing, lower swing)} in degrees, forward positive."""
    if STATIC:
        return static_pose(legs, arms, reach, lift, special)
    if QUAD:
        return quad_pose(legs, arms, reach, lift, special)
    for pb in rig.pose.bones:
        pb.matrix_basis = Matrix()
    if TIPPED[0]:  # undo the prone frame's tip-over
        rig.matrix_world = TIPPED[0]; TIPPED[0] = None
    if NES:
        rig.scale = (1, 1, 1)
    bpy.context.view_layer.update()
    nes_proportions()
    if SPEC.get("hunch"):  # degrees of forward bend through the spine, the head kept up
        h = SPEC["hunch"]
        # (fwd() swings a bone's far end forward: for the spine, pointing up, that is negative)
        fwd("spine_02", -h * 0.5); fwd("spine_03", -h * 0.5); fwd("neck_01", h * 0.6)
    for side in "lr":
        arm_down(side)
    for side, (th, ca) in legs.items():
        fwd(f"thigh_{side}", th); fwd(f"calf_{side}", ca)
        fwd(f"foot_{side}", -(th + ca) * 0.6)  # keep the foot roughly level
    for side, (up, lo) in arms.items():
        if reach or (side == FAR and HOLD):
            continue
        fwd(f"upperarm_{side}", up); fwd(f"lowerarm_{side}", lo)
    if HOLD:  # the far hand holds a staff upright in front, whatever the near arm does
        fwd(f"upperarm_{FAR}", HOLD[0]); fwd(f"lowerarm_{FAR}", HOLD[1])
    r = Vector((SCREEN_RIGHT[0], SCREEN_RIGHT[1], 0.0))
    if special == "prone":
        # lying on the belly, a rifle aimed ahead: posed upright in armature space
        # (up the body is +Z, which becomes forward), then the rig is tipped over
        up_, down_ = Vector((0, 0, 1)), Vector((0, -1, 0))
        sh = rig.pose.bones[f"upperarm_{NEAR}"].head
        grip = sh + up_ * 0.22 + down_ * 0.12 + Vector((0.12, 0, 0))
        reach_to(NEAR, grip, pole=down_)
        reach_to(FAR, grip + up_ * SPEC.get("pump", 0.34), pole=down_)
        fwd("neck_01", 35); fwd("Head", 25)  # chin up, looking ahead
        TIPPED[0] = rig.matrix_world.copy()
        rig.matrix_world = Matrix.Rotation(math.radians(90), 4, "X") @ rig.matrix_world
        bpy.context.view_layer.update()
    elif reach and ATTACK == "hip_gun":
        # both hands on a gun held level at the hip, pointing at screen right
        aim(f"upperarm_{NEAR}", r * 0.25 + Vector((0, 0, -1)))
        aim(f"lowerarm_{NEAR}", r + Vector((0, 0, SPEC.get("gun_lift", 0.3))))  # up a little: room below for the far arm
        # the far hand on the pump, a little ahead of the near hand along the gun
        grip = rig.pose.bones[f"hand_{NEAR}"].tail
        # from below: the hand just under the gun, the elbow down and back, so the
        # forearm comes up into the pump rather than reaching over it
        reach_to(FAR, grip + r * SPEC.get("pump", 0.28) + Vector((0, 0, -0.05)), pole=Vector((0, 0, -1)) - r * 1.0)
    elif reach and ATTACK == "shoulder_rifle":
        # a rifle levelled at the shoulder: the near hand on the grip just ahead of
        # the shoulder, the far hand further along under the barrel
        sh = rig.pose.bones[f"upperarm_{NEAR}"].head
        grip = sh + r * SPEC.get("rifle_fwd", 0.16) + Vector((0, 0, SPEC.get("rifle_drop", -0.07)))
        reach_to(NEAR, grip, pole=Vector((0, 0, -1)) - r * 0.6)
        reach_to(FAR, grip + r * SPEC.get("pump", 0.34) + Vector((0, 0, 0.02)), pole=Vector((0, 0, -1)))
    elif reach and ATTACK == "overhead":
        # the near arm raised high over the head, a little back, ready to smash down
        aim(f"upperarm_{NEAR}", Vector((0, 0, 1)) - r * 0.15)
        aim(f"lowerarm_{NEAR}", Vector((0, 0, 1)) - r * 0.35)
        fwd(f"upperarm_{FAR}", -12); fwd(f"lowerarm_{FAR}", 15)
    elif reach:
        # straight out toward screen right (the model's forward would point at the camera)
        aim(f"upperarm_{NEAR}", r + Vector((0, 0, 0.08)))
        aim(f"lowerarm_{NEAR}", r + Vector((0, 0, 0.08)))
        if not HOLD:
            fwd(f"upperarm_{FAR}", -12); fwd(f"lowerarm_{FAR}", 15)  # held back, out of the way
    if special == "retch":  # bent further over, the head out in front
        fwd("spine_02", -20); fwd("spine_03", -15); fwd("neck_01", -10)
    if special == "slump":  # bent over from the waist, the head down
        fwd("spine_01", -20); fwd("spine_02", -15); fwd("spine_03", -10); fwd("neck_01", -15)
    # Calling fire, with the far arm: it comes up in front of the face, against the sky.
    # (The near arm can only cross the hood, red on red, in a frame 16 pixels wide.)
    if special == "raise":  # the near arm, up and out in front
        aim(f"upperarm_{NEAR}", r + Vector((0, 0, 0.45)))
        aim(f"lowerarm_{NEAR}", r + Vector((0, 0, 1.1)))
    if special == "call1":  # half raised, the hand open at the chest
        aim(f"upperarm_{FAR}", r - Vector((0, 0, 1)))
        aim(f"lowerarm_{FAR}", Vector((0, 0, 1)) + r * 0.2)
    elif special == "call2":  # thrust up past the brow
        aim(f"upperarm_{FAR}", Vector((0, 0, 1)) + r * 0.6)
        aim(f"lowerarm_{FAR}", Vector((0, 0, 1)) + r * 0.1)
    if special in FALL_TILT:
        # over backward, in the plane of the picture: the head goes to screen left
        TIPPED[0] = rig.matrix_world.copy()
        rig.matrix_world = Matrix.Rotation(math.radians(FALL_TILT[special]), 4, Vector(VIEW)) @ rig.matrix_world
        bpy.context.view_layer.update()
    nes_wide()
    # stand on the ground: drop the figure so its lowest point touches z = 0
    dg = bpy.context.evaluated_depsgraph_get()
    m = body.evaluated_get(dg).to_mesh()
    low = min((body.matrix_world @ v.co).z for v in m.vertices)
    body.evaluated_get(dg).to_mesh_clear()
    rig.location.z -= low - lift
    if special in FALL_TILT:  # centred in the frame
        bpy.context.view_layer.update()
        m = body.evaluated_get(dg).to_mesh()
        across = [(body.matrix_world @ v.co).dot(r) for v in m.vertices]
        body.evaluated_get(dg).to_mesh_clear()
        rig.location -= r * (min(across) + max(across)) / 2
    if special == "ride":  # the far arm out behind: brought forward so his back is in the frame
        rig.location += r * NUDGE_RIDE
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
# extra frames after the twelve ("extras" in the spec, by name), as the drawn jobs had
EXTRA_POSES = {
    # clinging flat to a wall, crouched with the knees drawn up, hands up on the wall
    "cling": dict(legs={"r": (85, -120), "l": (75, -115)}, arms={"r": (40, 70), "l": (30, 70)}, lift=0.1),
    # the same, the rifle levelled (the attack's arms, with the gun shown)
    "cling_aim": dict(legs={"r": (85, -120), "l": (75, -115)}, arms={"r": (0, 0), "l": (0, 0)}, reach=True, lift=0.1),
    # shimmying along the wall (Doug, 2026-12-23): the near leg pushing down it
    # and the near arm reaching up, then the far ones, the others drawn up. The
    # game draws him facing the wall in these, and with his back to it in "cling"
    "climb1": dict(legs={"r": (15, -35), "l": (95, -125)}, arms={"r": (125, 30), "l": (-10, 60)}, lift=0.1),
    "climb2": dict(legs={"r": (95, -125), "l": (15, -35)}, arms={"r": (-25, 50), "l": (125, 30)}, lift=0.1),
    # down on one knee behind cover, the classic way (Doug, 2026-12-20): the near
    # leg an L with the knee out in front, the far knee down by the ground with
    # the shin folded behind, and the body above the hips as it stands (the
    # idle's arms). Folded a little past a strict kneel, which at the NES size's
    # short legs only came down two pixels.
    "crouch": dict(legs={"r": (100, -130), "l": (40, -165)}, arms={"r": (-4, 8), "l": (4, 8)}),
    # the same with the legs the other way about: shuffling along in a crouch
    # goes back and forth between the two (Doug, 2026-12-29)
    "crouch_step": dict(legs={"r": (40, -165), "l": (100, -130)}, arms={"r": (4, 8), "l": (-4, 8)}),
    # braced as if riding a hovering plate: feet apart, knees soft, arms out a little
    "ride": dict(legs={"r": (30, -30), "l": (-20, -20)}, arms={"r": (40, 15), "l": (-35, 15)}, special="ride"),
    # calling fire: one arm half raised beside the hood, then straight up
    "call1": dict(legs={"r": (0, 0), "l": (0, 0)}, arms={"r": (0, 0), "l": (4, 8)}, special="call1"),
    # lying prone, a rifle aimed ahead (the hunter); the gun shows as in an attack
    "prone": dict(legs={"r": (0, 0), "l": (-4, 0)}, arms={"r": (0, 0), "l": (0, 0)}, reach=True, special="prone"),
    # crawling on the belly (a Protomac sniper shimmying along, Doug 2026-12-20):
    # the prone frame with one lower leg kicked up, then the other
    "crawl1": dict(legs={"r": (0, -75), "l": (-4, 0)}, arms={"r": (0, 0), "l": (0, 0)}, reach=True, special="prone"),
    "crawl2": dict(legs={"r": (-6, -20), "l": (-20, -100)}, arms={"r": (0, 0), "l": (0, 0)}, reach=True, special="prone"),
    # down on one knee with the rifle levelled (a Returner soldier lining up a
    # burst, Doug 2026-12-20): the crouch's legs, the attack's arms
    "crouch_aim": dict(legs={"r": (100, -130), "l": (40, -165)}, arms={"r": (0, 0), "l": (0, 0)}, reach=True),
    # one hand held up, open, the staff in the other (an Epsilon carrier raising
    # someone on a column of air, Doug 2026-12-25)
    "raise": dict(legs={"r": (10, -5), "l": (-10, -5)}, arms={"r": (0, 0), "l": (4, 8)}, special="raise"),
    # retching (a shambler bringing up goo, Doug 2026-12-20): feet braced,
    # doubled over with the head thrust out low, the arms flung back
    "retch": dict(legs={"r": (25, -15), "l": (-20, -10)}, arms={"r": (-45, 10), "l": (-35, 10)}, special="retch"),
    "call2": dict(legs={"r": (0, 0), "l": (0, 0)}, arms={"r": (0, 0), "l": (4, 8)}, special="call2"),
    # spent (Squishy after a rage): down on both knees, slumped forward, head
    # hanging, arms limp to the ground in front
    "slump": dict(legs={"r": (95, -150), "l": (85, -150)}, arms={"r": (25, 10), "l": (15, 10)}, special="slump"),
}
# Knocked down (Doug, 2026-12-25): off the feet with the arms thrown forward,
# nearly flat with the legs up, then on the back, a knee up and an arm flung out.
FALL_POSES = [
    dict(legs={"r": (40, -30), "l": (15, -45)}, arms={"r": (75, 15), "l": (50, 20)}, special="fall1"),
    dict(legs={"r": (60, -35), "l": (35, -40)}, arms={"r": (105, 15), "l": (70, 20)}, special="fall2"),
    dict(legs={"r": (4, -6), "l": (35, -65)}, arms={"r": (165, 5), "l": (-25, 5)}, special="fall3"),
]


def quad_gait(t):
    """A diagonal-pair walk, t in [0, 1): the near front and far back legs together."""
    legs = {}
    for k, ph in (("front_r", 0.0), ("back_l", 0.0), ("front_l", 0.5), ("back_r", 0.5)):
        p = (t + ph) % 1
        swing = SPEC.get("stride", 28) * math.cos(2 * math.pi * p)
        lift_ = 30 * max(0.0, math.sin(2 * math.pi * (p - 0.5))) if p > 0.5 else 0.0  # fold the lower leg in the swing
        lo = -lift_ if k.startswith("front") else lift_  # front knees fold back, hind hocks forward
        legs[k] = (swing, lo)
    return dict(legs=legs, arms={})


if QUAD:
    S_ = SPEC.get("stride", 28)
    POSES = [dict(legs={k: (0, 0) for k in ("front_l", "front_r", "back_l", "back_r")}, arms={}),
             quad_gait(0.0), quad_gait(0.25), quad_gait(0.5), quad_gait(0.75),
             # a bound: the front legs reaching, the hind legs pushing back
             dict(legs={"front_l": (S_ * 1.4, -10), "front_r": (S_ * 1.2, -20), "back_l": (-S_ * 1.3, 10), "back_r": (-S_ * 1.1, 20)}, arms={"pitch": 6})]
    # the two game frames, by name: mid-stride with the front legs reaching, and gathered under
    EXTRA_POSES["reach"] = dict(legs={"front_l": (S_ * 1.4, -15), "front_r": (S_ * 1.0, -35), "back_l": (-S_ * 1.3, 15), "back_r": (-S_ * 0.9, 30)}, arms={"pitch": 4})
    EXTRA_POSES["gather"] = dict(legs={"front_l": (-S_ * 0.7, -20), "front_r": (-S_ * 0.5, -25), "back_l": (S_ * 0.8, 20), "back_r": (S_ * 0.6, 25)}, arms={"pitch": -3})
    # in the air: rising (nose up, front paws tucked, hind legs trailing straight back)
    # and coming down (nose down, front legs reaching forward for the ground, hind legs under)
    EXTRA_POSES["leap"] = dict(legs={"front_l": (S_ * 0.7, -90), "front_r": (S_ * 0.5, -100), "back_l": (-S_ * 3.3, 10), "back_r": (-S_ * 3.0, 15)}, arms={"pitch": -30})
    EXTRA_POSES["drop"] = dict(legs={"front_l": (S_ * 1.5, -10), "front_r": (S_ * 1.3, -15), "back_l": (-S_ * 0.3, 30), "back_r": (-S_ * 0.5, 35)}, arms={"pitch": 12})
if STATIC:
    POSES = [dict(legs={}, arms={}) for _ in range(6)]
    for nm in ("up", "down", "squash"):
        EXTRA_POSES[nm] = dict(legs={}, arms={}, special=nm)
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
if NES:  # "show": {name: colour} overrides the sprite's colours at this size
    PAL = {n: dict(e) for n, e in PAL.items()}
    for n, e in NESP.get("palette", {}).items():  # entries changed or added at this size
        PAL[n] = {**PAL.get(n, {}), **e}
    for n, c in NESP.get("show", {}).items():
        PAL[n]["show"] = c
    for n in NESP.get("flat", []):
        PAL[n]["flat"] = True
if PORT.get("palette"):
    PAL = {n: dict(e) for n, e in PAL.items()}
    for n, e in PORT["palette"].items():
        PAL[n] = {**PAL.get(n, {}), **e}
names = list(PAL)
K = len(names)


def feat(c, painted=False):
    """Brightness counts for less than colour, so lighting in the paint matters less.
    Painted colours are stored as the picture's display values; palette ones linear."""
    c = np.atleast_2d(c) if painted else np.atleast_2d(c) ** (1 / 2.2)
    l = c @ [0.3, 0.59, 0.11]
    return np.c_[l * SPEC.get("lum_weight", 0.6), (c[:, 0] - c[:, 1]) * 1.5, ((c[:, 0] + c[:, 1]) / 2 - c[:, 2]) * 1.5]


# entries with no "match" are for props and regions only, never matched to paint
match = feat(np.array([hexc(PAL[n].get("match", "#000000")) for n in names]))
miss = np.array([0 if "match" in PAL[n] else 1e9 for n in names])
cost = ((feat(vc, painted=True)[:, None] - match[None]) ** 2).sum(2) + miss[None]
# an entry can be kept to a band of height ("z": [lo, hi]): hair and boots can share a colour.
# Heights (and region boxes) are in the rig's rest pose, the T: hands are at shoulder height
vz = np.array([v.co.z for v in me.vertices])
for k, n in enumerate(names):
    if "z" in PAL[n]:
        lo, hi = PAL[n]["z"]
        cost[(vz < lo) | (vz > hi), k] += 1e6
lab = cost.argmin(1)
ed = np.array([e.vertices[:] for e in me.edges])
for _ in range(6):  # each point takes its neighbourhood's commonest material: no speckles
    votes = np.zeros((len(vc), K)); np.add.at(votes, (np.arange(len(vc)), lab), 1.5)
    np.add.at(votes, (ed[:, 0], lab[ed[:, 1]]), 1); np.add.at(votes, (ed[:, 1], lab[ed[:, 0]]), 1)
    lab = votes.argmax(1)
# regions named in the spec are painted outright (a visor too thin to survive matching)
co = np.array([v.co for v in me.vertices])
# (a region is one box or a list of boxes, applied in the spec's order)
for name, boxes in list(SPEC.get("regions", {}).items()) + list(NESP.get("regions", {}).items()) + list(PORT.get("regions", {}).items()):
    for (x0, x1, y0, y1, z0, z1) in (boxes if isinstance(boxes[0], list) else [boxes]):
        inside = (co[:, 0] >= x0) & (co[:, 0] <= x1) & (co[:, 1] >= y0) & (co[:, 1] <= y1) & (co[:, 2] >= z0) & (co[:, 2] <= z1)
        lab[inside] = names.index(name)

# a stiff skirt: armour plates (or a coat) hanging below the belt follow the
# pelvis, not the thighs (weighted to the legs they swing and stretch like
# trousers); "skirt_stiff" under 1 lets a long coat swing partway with each leg
skirt_top = SPEC.get("skirt", [0, 0])[1]
if skirt_top:
    gidx = {g.name: g.index for g in body.vertex_groups}
    pelvis = body.vertex_groups["pelvis"]
    legs_ = {gidx[n] for n in gidx if n.startswith(("thigh", "calf", "pelvis", "spine_01"))}
    # arms by distance from the bones, not by weight: a coat panel hanging beside
    # the hand gets bound to the hand, and raising the arm drags it along
    segs = []
    for side in "lr":
        for b in ("lowerarm", "hand"):
            eb = rig.data.bones[f"{b}_{side}"]
            segs.append((Vector(eb.head_local), Vector(eb.tail_local)))
    pose_rest = [rig.matrix_world @ a for a, _ in segs]

    def near_arm(p, r=SPEC.get("sleeve_radius", 0.07)):
        for a, b in segs:
            ab = b - a
            t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
            if (a + ab * t - p).length < r:
                return True
        return False

    sm = SPEC.get("skirt_material", "armour")  # a name, or a list of names
    SKIRT_MATS = {names.index(n) for n in ([sm] if isinstance(sm, str) else sm)}
    moved = 0
    for v in me.vertices:
        if lab[v.index] not in SKIRT_MATS:
            continue
        if not (SPEC["skirt"][0] <= v.co.z <= skirt_top) or not v.groups:
            continue
        if near_arm(v.co):
            continue  # a sleeve or hand hanging beside the skirt
        for g in list(v.groups):
            body.vertex_groups[g.group].remove([v.index])
        stiff = SPEC.get("skirt_stiff", 1.0)  # below 1, a long coat swings partway with the leg
        pelvis.add([v.index], stiff, "REPLACE")
        if stiff < 1:
            body.vertex_groups["thigh_l" if v.co.x > 0 else "thigh_r"].add([v.index], 1 - stiff, "REPLACE")
        moved += 1
        if NES and v.co.z < NES_HIP:  # shorter legs: the coat's hem comes up with them
            v.co.z = NES_HIP - (NES_HIP - v.co.z) * NESP["legs"]
    print("skirt points", moved)

# the far arm and leg (the figure's left) are drawn in the darker shade
gname = {g.index: g.name for g in body.vertex_groups}
far = np.zeros(len(me.vertices))
NEARARM = np.zeros(len(me.vertices))  # (--nes "near_arm": the near arm in the light shade)
for v in me.vertices:
    if v.groups:
        g = max(v.groups, key=lambda g: g.weight)
        n = gname[g.group]
        far[v.index] = n.endswith("_l") and not n.startswith("clavicle")
        NEARARM[v.index] = n.endswith("_r") and not n.startswith(("clavicle", "thigh", "calf", "foot", "ball"))
if TOP:  # from above, neither side is the far one
    far[:] = 0
    NEARARM[:] = 0

# (--nes) merge materials: entries showing the same colour become one (so small
# patches of a near twin don't count as specks), and "merge": {name: into} by hand
if NES:
    into = {}
    for k, n in enumerate(names):
        tgt = NESP.get("merge", {}).get(n)
        if tgt is None:
            tgt = next(m for m in names if PAL[m]["show"].lower() == PAL[n]["show"].lower() and
                       bool(PAL[m].get("flat")) == bool(PAL[n].get("flat")))
        into[k] = names.index(tgt)
    for k, t in into.items():
        while into[t] != t:
            t = into[t]
        lab[lab == k] = t

mats = []
for k in range(K):
    m = bpy.data.materials.new(f"m{k}")
    m.diffuse_color = ((k + 1) / 64, 0, 0, 1)  # an ID, read back from the ID render (up to 63 materials; it was 16, which clipped past 15)
    mats.append(m)
me.materials.clear()
for m in mats: me.materials.append(m)
for poly in me.polygons:
    poly.material_index = int(np.bincount(lab[list(poly.vertices)], minlength=K).argmax())
print("materials", dict(zip(names, np.bincount(lab, minlength=K).tolist())))


import bmesh


def box(bm, a, b, w, t, mat):
    """A box from a to b, w across (in the plane with Y) and t thick along Y."""
    n = (b - a).normalized()
    side = n.cross(Vector((0, 1, 0))).normalized() * w / 2
    up = Vector((0, 1, 0)) * t / 2
    vs = [bm.verts.new(p) for p in (a - side - up, a + side - up, a + side + up, a - side + up,
                                     b - side - up, b + side - up, b + side + up, b - side + up)]
    for f in ((0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)):
        bm.faces.new([vs[i] for i in f]).material_index = names.index(mat)


def finish(bm, name):
    m = bpy.data.meshes.new(name); bm.to_mesh(m); bm.free()
    for mt in mats: m.materials.append(mt)
    o = bpy.data.objects.new(name, m)
    scene.collection.objects.link(o)
    m.color_attributes.new("depth", "FLOAT_COLOR", "POINT")
    m.color_attributes.active_color = m.color_attributes["depth"]
    return o


def prop_sword(sp):
    """A sheathed sword on the back: blade, crossguard and grip as boxes, on a spine bone."""
    hilt, tip = Vector(sp["hilt"]), Vector(sp["tip"])
    ax = (hilt - tip).normalized()
    across = ax.cross(Vector((0, 1, 0))).normalized()
    bm = bmesh.new()
    g = sp.get("grip_len", 0.22)
    box(bm, tip, hilt, sp.get("width", 0.10), 0.04, sp["blade"])
    box(bm, hilt - across * 0.17, hilt + across * 0.17, 0.05, 0.06, sp["guard"])
    box(bm, hilt, hilt + ax * g, 0.045, 0.045, sp["grip"])
    box(bm, hilt + ax * g, hilt + ax * (g + 0.06), 0.08, 0.07, sp["guard"])
    o = finish(bm, "sword")
    o.parent, o.parent_type, o.parent_bone = rig, "BONE", sp.get("bone", "spine_03")
    bpy.context.view_layer.update()
    o.matrix_world = Matrix()
    return o


def prop_gun(sp):
    """A long gun along +X, the grip at the origin; placed in the near hand each frame."""
    bm = bmesh.new()
    V = lambda x, z: Vector((x, 0, z))
    L = sp.get("length", 0.8)
    box(bm, V(-0.12, 0.03), V(0.16, 0.03), 0.10, 0.06, sp["metal"])          # receiver
    box(bm, V(0.16, 0.05), V(L - 0.12, 0.05), 0.045, 0.045, sp["metal"])     # barrel
    box(bm, V(0.22, 0.0), V(0.42, 0.0), 0.05, 0.06, sp["wood"])              # pump
    box(bm, V(-0.40, -0.03), V(-0.12, 0.02), 0.09, 0.05, sp["wood"])         # stock
    box(bm, V(0.0, -0.06), V(0.08, -0.06), 0.10, 0.05, sp["metal"])          # magazine
    return finish(bm, "gun")


def prop_skirt(sp):
    """Coat tails or a robe skirt: a flared shell from the waist down, open at the
    front, deformed by the pelvis and (more toward the hem) the thigh on its side."""
    top, bottom = sp["top"], sp["bottom"]
    if NES and bottom < NES_HIP and "quad" not in SPEC:
        bottom = NES_HIP - (NES_HIP - bottom) * NESP["legs"]
    co = np.array([v.co for v in me.vertices])
    ring = co[np.abs(co[:, 2] - top) < 0.03]
    ring = ring[np.abs(ring[:, 0]) < 0.35]  # the body, not hands hanging at that height
    cx, cy = (ring[:, 0].min() + ring[:, 0].max()) / 2, (ring[:, 1].min() + ring[:, 1].max()) / 2
    ax = (ring[:, 0].max() - ring[:, 0].min()) / 2 + sp.get("pad", 0.02)
    ay = (ring[:, 1].max() - ring[:, 1].min()) / 2 + sp.get("pad", 0.02)
    N, M = 32, 8
    gap = math.radians(sp.get("open", 50)) / 2
    angs = np.linspace(gap, 2 * math.pi - gap, N)  # 0 is the front (-Y)
    bm = bmesh.new()
    grid = []
    for r in range(M + 1):
        t = r / M
        z = top + (bottom - top) * t
        f = 1 + (sp.get("flare", 1.3) - 1) * t ** 1.5
        grid.append([bm.verts.new((cx + math.sin(a) * ax * f, cy - math.cos(a) * ay * f, z)) for a in angs])
    k = names.index(sp["material"])
    for r in range(M):
        for i in range(N - 1):
            bm.faces.new((grid[r][i], grid[r][i + 1], grid[r + 1][i + 1], grid[r + 1][i])).material_index = k
    o = finish(bm, "skirt")
    stiff = sp.get("stiff", 0.6)
    gp = o.vertex_groups.new(name="pelvis")
    gl, gr = o.vertex_groups.new(name="thigh_l"), o.vertex_groups.new(name="thigh_r")
    flag = np.zeros(len(o.data.vertices))
    for v in o.data.vertices:
        t = (top - v.co.z) / (top - bottom)
        side = max(-1.0, min(1.0, (v.co.x - cx) / ax))  # +1 the figure's left
        leg = (1 - stiff) * t
        gp.add([v.index], 1 - leg, "REPLACE")
        gl.add([v.index], leg * (1 + side) / 2, "REPLACE")
        gr.add([v.index], leg * (1 - side) / 2, "REPLACE")
        flag[v.index] = v.co.x > cx + 0.02  # the far half in the darker shade
    o.parent = rig
    md = o.modifiers.new("rig", "ARMATURE"); md.object = rig
    o["far"] = flag.tolist()
    return o


def prop_staff(sp):
    """A staff along +Z from 0 to 1, scaled to length and stood in the far hand each frame."""
    bm = bmesh.new()
    w = sp.get("width", 0.05)
    box(bm, Vector((0, 0, 0)), Vector((0, 0, 1)), w, w, sp["wood"])
    return finish(bm, "staff")


def place_staff(o, sp):
    """Upright in the far hand, from just off the ground to `above` over the hand."""
    h = rig.matrix_world @ rig.pose.bones[f"hand_{FAR}"].tail
    lo = sp.get("foot", 0.04)
    top = h.z + sp.get("above", 0.75)
    o.matrix_world = Matrix.Translation((h.x, h.y, lo)) @ Matrix.Diagonal((1, 1, top - lo, 1))


def prop_spikes(sp):
    """Spikes along the top of the back (a quadruped's spine): pyramids standing on the
    mesh's top line, leaning back, between fractions `from` and `to` of nose-to-tail."""
    co = np.array([v.co for v in me.vertices])
    ylo, yhi = co[:, 1].min(), co[:, 1].max()
    n = sp.get("count", 7)
    bm = bmesh.new()
    k = names.index(sp["material"])
    for i in range(n):
        f = sp.get("from", 0.3) + (sp.get("to", 0.8) - sp.get("from", 0.3)) * i / max(1, n - 1)
        y = ylo + (yhi - ylo) * f
        col = co[(np.abs(co[:, 1] - y) < 0.04) & (np.abs(co[:, 0]) < 0.12)]
        if not len(col):
            continue
        z = col[:, 2].max() - 0.03
        hgt = sp.get("height", 0.3) * (0.7 + 0.3 * math.sin(math.pi * i / max(1, n - 1)))
        w = sp.get("base", 0.09) / 2
        base = [bm.verts.new((dx, y + dy, z)) for dx, dy in ((-w, -w), (w, -w), (w, w), (-w, w))]
        tip = bm.verts.new((0, y + sp.get("lean", 0.12) * hgt / 0.3, z + hgt))
        for a_, b_ in ((0, 1), (1, 2), (2, 3), (3, 0)):
            bm.faces.new((base[a_], base[b_], tip)).material_index = k
        bm.faces.new(base[::-1]).material_index = k
    o = finish(bm, "spikes")
    o.parent, o.parent_type, o.parent_bone = rig, "BONE", sp.get("bone", "spine")
    bpy.context.view_layer.update()
    o.matrix_world = Matrix()
    return o


def prop_tail(sp):
    """A long thin tail from the rump backward (+Y), drooping a little, on the tail bone
    (a quadruped's). `length` in metres, `width` at the root, tapering to a point."""
    co = np.array([v.co for v in me.vertices])
    yr = sp["start"] if "start" in sp else co[:, 1].max() - sp.get("inset", 0.05)  # "start": where it leaves the body
    col = co[(co[:, 1] > yr - 0.1) & (np.abs(co[:, 0]) < 0.15)]
    z0 = float(np.median(col[:, 2])) if len(col) else 0.5
    L, w = sp.get("length", 1.5), sp.get("width", 0.08)
    bm = bmesh.new()
    k = names.index(sp["material"])
    n = 6
    for i in range(n):
        t0, t1 = i / n, (i + 1) / n
        a = Vector((0, yr + L * t0, z0 - sp.get("droop", 0.25) * t0 ** 1.5))
        b = Vector((0, yr + L * t1, z0 - sp.get("droop", 0.25) * t1 ** 1.5))
        r_ = w * (1 - t0 * 0.8) / 2  # a square section (box() assumes a bone not along Y)
        vs = [bm.verts.new(c + Vector((dx, 0, dz))) for c in (a, b) for dx, dz in ((-r_, -r_), (r_, -r_), (r_, r_), (-r_, r_))]
        for f in ((0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)):
            bm.faces.new([vs[i] for i in f]).material_index = k
    o = finish(bm, "tail")
    o.parent, o.parent_type, o.parent_bone = rig, "BONE", sp.get("bone", "tail")
    bpy.context.view_layer.update()
    o.matrix_world = Matrix()
    return o


def place_gun(o):
    h = rig.matrix_world @ rig.pose.bones[f"hand_{NEAR}"].tail
    x = Vector(SCREEN_RIGHT).normalized()
    z = Vector((0, 0, 1)); y = z.cross(x)
    o.matrix_world = Matrix.Translation(h) @ Matrix((x, y, z)).transposed().to_4x4()


PROPS = []
for name, sp in SPEC.get("props", {}).items():
    make = {"gun": prop_gun, "skirt": prop_skirt, "staff": prop_staff, "spikes": prop_spikes, "tail": prop_tail}.get(sp.get("type"), prop_sword)
    PROPS.append((make(sp), sp))


def ramp(c):
    """Shadow, base and light for one material: shadows lean purple, lights warm."""
    h, l, s_ = colorsys.rgb_to_hls(*np.clip(c, 0, 1) ** (1 / 2.2))  # work in display space
    toward = lambda h, t, a: (h + ((t - h + 0.5) % 1 - 0.5) * a) % 1
    sh = colorsys.hls_to_rgb(toward(h, 0.72, 0.07), max(0, l * 0.66), s_ * 0.85)
    mid = colorsys.hls_to_rgb(h, l, s_)
    lt = colorsys.hls_to_rgb(toward(h, 0.14, 0.10), min(1, l * 1.25 + 0.06), s_)
    return np.array([sh, mid, lt]) ** 2.2  # back to linear, as the image stores it


RAMPS = np.array([[hexc(PAL[n]["show"])] * 3 if PAL[n].get("flat") else ramp(hexc(PAL[n]["show"])) for n in names])
_na = NESP.get("near_arm", 0.5) if NES else SPEC.get("near_arm", 0)  # (also at full size, from the spec: Malloc's leather sheen)
_na = 0.5 if _na is True else float(_na or 0)
RAMPS = np.concatenate([RAMPS, RAMPS[:, 1:2] + (RAMPS[:, 2:3] - RAMPS[:, 1:2]) * _na], axis=1)  # [3]: the near arm (--nes)
OUTLINE = hexc(SPEC.get("outline", "#16121f"))
# (--nes) forced details: "dots": [{"at": [x, y, z], "to": [x, y, z] (optional: a line),
# "colour": palette name or "#rrggbb"}], points in the rest pose like region boxes. Each
# end follows the mesh point nearest it; painted where that point is not hidden.
DOTS = []
EYE = NESP if NES else SPEC.get("nes", {}) if PORTRAIT else {}  # (--portrait: the NES size's eye as well)
PORTRAIT_DOTS = []
if EYE.get("eye") and "head" in SPEC:  # "eye": colour: one pixel on the near side of the face
    h0, h1 = SPEC["head"]
    (NESP.setdefault("dots", []) if NES else PORTRAIT_DOTS).append({"at": EYE.get("eye_at", [-0.045, -0.1, h0 + 0.45 * (h1 - h0)]), "colour": EYE["eye"]})
for d_ in NESP.get("dots", []) if NES else SPEC.get("dots", []) + PORTRAIT_DOTS + PORT.get("dots", []):  # (full size: the spec's own "dots")
    rest = np.array([v.co for v in me.vertices])
    ends = [int(((rest - np.array(d_[k])) ** 2).sum(1).argmin()) for k in ("at", "to") if k in d_]
    c_ = d_["colour"]
    rgb = hexc(c_) if c_.startswith("#") else RAMPS[names.index(c_), 1]
    DOTS.append((ends, rgb, d_.get("reach")))

# "stamps": [{"at": [x, y, z], "rows": ["M.M", ...], "colours": {"M": "#rrggbb"}}]: a pattern of
# whole pixels, its top left pixel where the mesh point nearest "at" lands ("." is left as it
# is), for what has to be exact to the pixel (Walter's teeth). Hidden as the dots are. In the
# "nes" block for the small sprites, "portrait" for the portrait, the spec itself at full size.
STAMPS = []
for s_ in [] if TOP else (NESP if NES else PORT if PORTRAIT else SPEC).get("stamps", []):
    rest = np.array([v.co for v in me.vertices])
    STAMPS.append((int(((rest - np.array(s_["at"])) ** 2).sum(1).argmin()), s_["rows"], {k: hexc(c) for k, c in s_["colours"].items()}))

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
VIEW_H = SPAN if PORTRAIT else 1.8 * H / PX  # metres the frame's height spans: the figure (1.8 m) is PX pixels tall
# Blender's ortho scale spans the larger side: for frames wider than tall (a bear,
# a prone hunter) that is the width
cam.data.ortho_scale = VIEW_H * max(1.0, W / H)
px = VIEW_H / H
YAW = opt("--yaw", 55.0 if PORTRAIT else 35.0)  # degrees the camera turns from the side toward the front (a 3/4 view)
ya = math.radians(-90 + YAW)
VIEW = np.array([math.sin(ya), -math.cos(ya), 0.0])  # camera position direction, unit
cam.location = (10 * VIEW[0], 10 * VIEW[1], VIEW_H / 2 - px)
cam.rotation_euler = (math.radians(90), 0, ya)
SCREEN_RIGHT = (-VIEW[1], VIEW[0], 0.0)
NUDGE_RIDE = 0.06  # metres: a pixel at the NES size
SHIFT = opt("--shift", 0.0)  # sprite pixels to set the figure back (left), making room for a reach
cam.location.x += SCREEN_RIGHT[0] * SHIFT * px
cam.location.y += SCREEN_RIGHT[1] * SHIFT * px
DEPTH_FROM = 1.5  # metres along VIEW that count as depth 0 (the nearest)
if TOP:
    # Straight down, turned so that the way the figure faces (-Y) is up the frame.
    VIEW = np.array([0.0, 0.0, 1.0])
    cam.location = (0.0, 0.0, 10.0)  # then centred on the idle pose, below
    cam.rotation_euler = (0.0, 0.0, math.pi)
    SCREEN_RIGHT = (-1.0, 0.0, 0.0)
    DEPTH_FROM = 2.4  # over the top of the head, so the head, shoulders and feet all differ
    DOTS = []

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


KEEP = [bool(PAL[n].get("keep")) for n in names]  # "keep": lone pixels survive (a glowing eye),
KEEP_IDX = np.array([k for k, v in enumerate(KEEP) if v], dtype=int)  # and take their block from a quarter of it
DEPTH_STEP = opt("--edge", float(NESP.get("edge", SPEC.get("edge", 0.12))))  # metres nearer that draws a line on the farther pixel
LIT = []
frames = []
JOBS = [(p, reach, NESP.get("lift", 0.04 if NES else 0.25) if not WALK and p is POSES[5] else 0.0) for reach in (False, True) for p in POSES]
if TOP:
    JOBS = [(p, False, 0.0) for p in POSES[:5]]  # idle and the walk
if FALL:
    JOBS = [(p, False, 0.0) for p in FALL_POSES]
if PORTRAIT:
    JOBS = [(POSES[0], False, 0.0)]  # the idle pose only
for name in ([] if WALK or PORTRAIT or TOP or FALL else SPEC.get("extras", [])):
    e = {**EXTRA_POSES[name], **SPEC.get("poses", {}).get(name, {})}  # "poses" in the spec: this character's own version, or part of one
    JOBS.append((dict(legs=e["legs"], arms=e["arms"], special=e.get("special")), e.get("reach", False), e.get("lift", 0.0)))
for p, reach, lift in JOBS:
    if True:
        pose(**p, reach=reach, lift=lift)
        for o, sp in PROPS:
            if sp.get("type") == "gun":
                place_gun(o)
            elif sp.get("type") == "staff":
                place_staff(o, sp)
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        if TOP and p is POSES[0]:  # centred on the figure standing, and kept there for the walk
            em = body.evaluated_get(dg).to_mesh()
            ps_ = np.array([(body.matrix_world @ v.co)[:2] for v in em.vertices])
            body.evaluated_get(dg).to_mesh_clear()
            cam.location.x, cam.location.y = (ps_.min(0) + ps_.max(0)) / 2
            bpy.context.view_layer.update()
        if PORTRAIT:  # the top of the frame a little over the top of the head
            em = body.evaluated_get(dg).to_mesh()
            top = max((body.matrix_world @ v.co).z for v in em.vertices)
            body.evaluated_get(dg).to_mesh_clear()
            cam.location.z = top + opt("--headroom", 0.03) - VIEW_H / 2
            bpy.context.view_layer.update()
        for ob, flag in [(body, far)] + [(o, np.array(o["far"]) if "far" in o else np.zeros(len(o.data.vertices))) for o, _ in PROPS]:
            em = ob.evaluated_get(dg).to_mesh()
            xs = np.array([np.dot(ob.matrix_world @ v.co, VIEW) for v in em.vertices])
            ob.evaluated_get(dg).to_mesh_clear()
            d = np.clip((DEPTH_FROM - xs) / 3.0, 0, 1)  # near the camera is small
            ob.data.color_attributes["depth"].data.foreach_set("color", np.c_[d, flag, NEARARM if ob is body else np.zeros_like(d), np.ones_like(d)].ravel())
            ob.data.update()
        for o, sp in PROPS:
            o.hide_render = (reach and sp.get("hide_when_reaching", False)) or (not reach and sp.get("type") == "gun")
        dots = []
        if DOTS or STAMPS:
            em = body.evaluated_get(dg).to_mesh()
            cl = Vector(cam.location)
            for ends, rgb, only in DOTS:
                if only is not None and bool(only) != bool(reach):
                    continue
                ps = [body.matrix_world @ em.vertices[i].co for i in ends]
                n_ = 1 if len(ps) == 1 else 8
                for t in np.linspace(0, 1, n_):
                    p_ = ps[0].lerp(ps[-1], t)
                    u = (p_ - cl).dot(Vector(SCREEN_RIGHT)) / px
                    col_, row_ = int(math.floor(W / 2 + u)), int(math.floor(H / 2 + (p_.z - cl.z) / px))
                    dd = float(np.clip((DEPTH_FROM - np.dot(p_, VIEW)) / 3.0, 0, 1))
                    dots.append((row_, col_, rgb, dd))
            for i, rows_, cols_ in STAMPS:
                p_ = body.matrix_world @ em.vertices[i].co
                u = (p_ - cl).dot(Vector(SCREEN_RIGHT)) / px
                col_, row_ = int(math.floor(W / 2 + u)), int(math.floor(H / 2 + (p_.z - cl.z) / px))
                dd = float(np.clip((DEPTH_FROM - np.dot(p_, VIEW)) / 3.0, 0, 1))
                dots += [(row_ - r, col_ + c, cols_[ch], dd) for r, line_ in enumerate(rows_) for c, ch in enumerate(line_) if ch in cols_]
            body.evaluated_get(dg).to_mesh_clear()

        ids = blocks(shot("FLAT", "MATERIAL"))
        lit = blocks(shot("FLAT", "SINGLE", cavity=True))
        dp = blocks(shot("FLAT", "VERTEX"))
        idk = np.where(ids[..., 3] > 0.5, np.rint(ids[..., 0] * 64).astype(int) - 1, -1)
        kmap = np.full((H, W), -1)
        vmap = np.zeros((H, W))
        depth = np.full((H, W), 9.0)
        farmap = np.zeros((H, W), bool)
        nearmap = np.zeros((H, W), bool)
        for y in range(H):
            for x in range(W):
                c = np.bincount(idk[y, x] + 1, minlength=K + 1)
                k = c.argmax() - 1
                if KEEP_IDX.size:  # a "keep" material wins its block with a quarter of the samples
                    kk = KEEP_IDX[c[KEEP_IDX + 1].argmax()]
                    if c[kk + 1] * 4 >= S * S:
                        k = kk
                if k < 0:
                    continue
                m = idk[y, x] == k
                v = lit[y, x, m, 0].mean()
                LIT.append(v)
                kmap[y, x], vmap[y, x] = k, v
                depth[y, x] = dp[y, x, m, 0].min()
                farmap[y, x] = dp[y, x, m, 1].mean() > 0.5
                nearmap[y, x] = dp[y, x, m, 2].mean() > 0.5
        # despeckle: a pixel no neighbour shares its material with takes their commonest
        for y in range(H):
            for x in range(W):
                if kmap[y, x] < 0:
                    continue
                nb = [kmap[yy, xx] for yy, xx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1))
                      if 0 <= yy < H and 0 <= xx < W and kmap[yy, xx] >= 0]
                if nb and kmap[y, x] not in nb and not KEEP[kmap[y, x]]:
                    kmap[y, x] = max(set(nb), key=nb.count)
        # inner lines: a pixel with a clearly nearer neighbour is an edge behind something
        solid = kmap >= 0
        line = np.zeros_like(solid)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nb = np.roll(depth, (dy, dx), (0, 1))
            line |= solid & (nb < depth - DEPTH_STEP / 3.0) & (nb < 9)
        frames.append((kmap, vmap, line, farmap, depth, dots, nearmap))

# flat colour; the darker shade only where the cavity pass darkens (creases and
# seams) and on the far limbs; inner lines in the darker shade, or the outline
# colour where the pixel is already dark
base = np.median(LIT)
CREASE = opt("--crease", 0.88)
# per material: true (the default threshold), false (none: noisy cloth), or a number
# (a stricter threshold, so only deep folds show)
CREASES = np.array([CREASE if PAL[n].get("crease", True) is True else
                    (0.0 if PAL[n].get("crease") is False else float(PAL[n]["crease"])) for n in names])
if NES and not NESP.get("creases"):
    CREASES[:] = 0.0  # no crease shading at this size: only the far limbs and inner lines
out_frames = []
for kmap, vmap, line, farmap, depth, dots, nearmap in frames:
    small = np.zeros((H, W, 4))
    solid = kmap >= 0
    crease = solid & (vmap < base * CREASES[np.maximum(kmap, 0)])
    # a crease pixel with no crease neighbour is a speck of surface noise, not a fold
    nb = np.zeros_like(crease)
    nb[1:] |= crease[:-1]; nb[:-1] |= crease[1:]; nb[:, 1:] |= crease[:, :-1]; nb[:, :-1] |= crease[:, 1:]
    crease &= nb
    dark = solid & (crease | farmap)
    band = np.where(dark, 0, 1)
    if NESP.get("near_arm") or (not NES and SPEC.get("near_arm")):  # a number: how far toward the light shade (true: half way)
        band[solid & nearmap & ~dark] = 3
    small[solid, :3] = RAMPS[kmap[solid], band[solid]]
    small[solid, 3] = 1
    lk = kmap[line]
    small[line, :3] = np.where(dark[line][:, None], OUTLINE[None], RAMPS[lk, 0])
    for row_, col_, rgb, dd in dots:  # (--nes) forced details, where not hidden
        if 0 <= row_ < H and 0 <= col_ < W and solid[row_, col_] and dd <= depth[row_, col_] + (NESP if NES else SPEC).get("dot_depth", 0.05):
            small[row_, col_, :3] = rgb
    out_frames.append(small)
frames = out_frames

sheet = np.concatenate(frames, axis=1)  # rows bottom-up, as Blender stores them
solid = sheet[:, :, 3] > 0
edge = np.zeros_like(solid)
edge[1:] |= solid[:-1]; edge[:-1] |= solid[1:]; edge[:, 1:] |= solid[:, :-1]; edge[:, :-1] |= solid[:, 1:]
edge &= ~solid
if NES:  # no outline spilling across from the next frame (a sword hilt at its left edge)
    sp_ = solid.reshape(H, -1, W)
    e_ = np.zeros_like(sp_)
    e_[1:] |= sp_[:-1]; e_[:-1] |= sp_[1:]; e_[:, :, 1:] |= sp_[:, :, :-1]; e_[:, :, :-1] |= sp_[:, :, 1:]
    edge = (e_ & ~sp_).reshape(H, -1)
sheet[edge] = [*OUTLINE, 1]
# Whatever runs into the side or the top of its frame (a reaching arm, a stride,
# a back too wide for 16 pixels) is closed off there with the outline, not cut
# off raw (Doug, 2026-12-20: Jasper's back on his plate). The bottom is the
# ground the feet stand on, and is left alone.
fr_ = sheet.reshape(H, -1, W, 4)  # rows bottom-up, so the top is row H - 1
for c_ in (0, W - 1):
    col_ = fr_[:, :, c_]
    col_[col_[..., 3] > 0] = [*OUTLINE, 1]
top_ = fr_[H - 1]
top_[top_[..., 3] > 0] = [*OUTLINE, 1]
# the palette is held linear; the PNG is written as given, so encode for display
sheet[..., :3] = np.clip(sheet[..., :3], 0, 1) ** (1 / 2.2)
im = bpy.data.images.new("sheet", sheet.shape[1], sheet.shape[0], alpha=True)
im.pixels = sheet.ravel()
im.filepath_raw = out; im.file_format = "PNG"; im.save()
print("cavity percentiles", (np.percentile(LIT, [5, 10, 25, 50, 75]) / base).round(2))
print("saved", out, sheet.shape[1], "x", sheet.shape[0])
