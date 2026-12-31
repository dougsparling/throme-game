"""Every sheet the art pipeline makes: what to ask for, and how the figures that
come back map onto the game's sheets.

A job is one render. `outputs` maps an asset name (a file in assets/) to the
figures, by index in reading order, that make its frames, left to right. The
frame size is the hi-res one: twice the old sheet's, or for people PERSON_FRAME.

Looks: the party follows the character sheets (players/*.gcs in the campaign
notes) plus the game's notes in tools/gen_assets.py, except that Malloc has no
frag vest, Judas no body armour and Jasper no chain (Doug, 2026-12-13). The
colours follow the current sprites.
"""

LORA = ("Pixelart Sideview_1280_000000750.safetensors", 1.0)
TRIGGER = "pixelart-sideview"
BACKGROUND = "Background: a large empty flat light grey space with nothing else in it, even flat lighting."

# ---- people: the 12-frame layout of tools/gen_assets.py's Character.sheet ----
# 0 idle, 1-4 walk (contact, pass, other contact, pass), 5 airborne,
# 6-11 the same six with the attack arm out.

# The model draws five to a row, and a walk's two "legs passing" frames can be
# the same figure, so a person is two rows of five: idle, left leg forward,
# passing, right leg forward, jumping; then the same with the attack arm out.
# ORDER puts the figures back in the game's frame order.
POSES = ["standing idle with arms at his sides", "walking with the left leg forward",
         "walking with the legs passing under him", "walking with the right leg forward",
         "jumping in the air with knees tucked up"]
ORDER = [0, 1, 2, 3, 2, 4, 5, 6, 7, 8, 7, 9]
# A person's hi-res frame is bigger than twice the old 16x32: 48x80, the feet
# where they were and the figure free to stand taller and wider (src/hd.js, since taken out: see README.md).
PERSON_FRAME = (48, 80)

PEOPLE = {
    # name: (who, what he carries in the top row, the attack pose for the bottom row)
    "atlas": ("stocky knight in full red plate armour, a rounded red helmet with a narrow visor slit glowing yellow, "
              "broad red pauldrons, a brown leather belt, steel-grey boots",
              ", a huge greatsword sheathed on his back with its gold crossguard above his shoulder",
              "empty-handed with one arm thrust straight out in front at shoulder height, no sword on his back"),
    "jasper": ("pale young man with long straight brown hair and bright blue eyes, in a teal cloth tunic, "
               "leather gloves, brown leather trousers and dark boots", "",
               "with one arm thrust straight out in front at shoulder height, fingers spread"),
    "michael": ("man with short dark hair and a burn scar across one cheek, in a grey military battle suit and dark boots", "",
                # steering his arrowhead: pointing, not a palm (Doug, 2026-12-13)
                "with one arm stretched straight out in front at shoulder height, pointing ahead with his index finger"),
    "judas": ("skinny man with long wavy red hair and light brown skin, in a grey urban camouflage suit "
              "under an olive flak jacket, with leather gloves and dark boots",
              ", a rifle slung on his back",
              "holding his rifle levelled at the shoulder, aiming straight ahead"),
    "malloc": ("man with unnaturally white skin, black eyes, a short black beard and shoulder-length wavy black hair "
               "standing on end, in a dark leather jacket, leather trousers and heavy boots", "",
               "with one arm thrust straight out in front at shoulder height, fingers spread"),
    "burke": ("short skinny balding man with blue eyes and round spectacles, in a white lab coat, "
              "leather gloves and heavy boots", "",
              "with one arm thrust straight out in front at shoulder height, fingers spread"),
    "alan": ("young man in his twenties with bright golden-yellow blond hair and cyan-lensed goggles pushed up on his forehead, in teal mechanic's coveralls "
             "with a tool belt and brown boots", "",
             "with his throwing arm flung straight out in front, as if he has just thrown something"),
    "thomas": ("tall skinny man with short brown hair and light tan skin, in a long tan leather duster and heavy boots", "",
               "holding an automatic shotgun levelled at the hip, aiming straight ahead"),
    "ryman": ("ancient elder with long white hair, in ceremonial garb of fine brown fabric open over a white undershirt, "
              "with a flap of black fabric hanging to his belt", "",
              "with one arm thrust straight out in front at shoulder height, fingers spread"),
    "woman": ("crafty old saleswoman with grey hair tied back, in a long dark purple dress and a shawl", "",
              "with one arm thrust straight out in front at shoulder height, fingers spread"),
    "redman": ("tall man in long red robes with a deep hood that hides his face in shadow, two small glowing yellow eyes "
               "in the dark of the hood, a gold sash at his waist", "",
               "with one arm thrust straight out in front at shoulder height, fingers spread"),
    "scout": ("man with ash-grey skin the colour of stone, grey face and grey hands, in long red robes with the hood up", "",
              "with one arm thrust straight out in front at shoulder height, his open hand glowing"),
    "gan": ("clean-shaven man with ash-grey skin the colour of stone, grey face and grey hands, in deep crimson robes with the hood up, a gold sash, square badges covering the front "
            "of his robe, and a glass reservoir hanging at his belt", "",
            "with one arm thrust straight out in front at shoulder height, fingers spread"),
    "carrier": ("grey-skinned man in long red robes with the hood up and a steel sash of armour across his chest",
                ", holding a tall wooden quarterstaff upright in front of him",
                "holding the quarterstaff upright and reaching straight out in front with his other arm"),
    "soldier": ("soldier in black armour with a sealed black helmet and a glowing cyan visor slit", "",
                "holding a rifle levelled at the shoulder, aiming straight ahead"),
}

# Extra frames after the twelve, as a third row: (pose, ...) per person.
EXTRAS = {
    "jasper": ["standing braced with feet apart and knees soft, as if riding a hovering metal plate"],
    "judas": ["clinging flat against a wall, crouched sideways with his knees drawn up",
              "clinging flat against a wall, crouched sideways with his knees drawn up, rifle levelled ahead"],
    "redman": ["standing with one arm half raised beside his hood, hand open",
               "standing with one arm raised straight up above his hood, hand open"],
}


# One-armed attacks (not a rifle or a staff held in both hands) also say where
# the other arm is: left to itself the model drew it hanging at the side as
# well, two arms on the near side (Burke, 2026-12-13).
OTHER_ARM = ", the other arm hidden behind the body"


def person(name):
    who, carry, attack = PEOPLE[name]
    extras = EXTRAS.get(name, [])
    she = name == "woman"
    poses = [p.replace("his", "her").replace("him", "her") for p in POSES] if she else POSES
    if attack.startswith("with "):  # one arm out; "holding ..." uses both hands
        attack += OTHER_ARM
    rows = [("from left to right", "; ".join(p + carry for p in poses)),
            # the attack spelled out on every figure: told "the same five poses, but in
            # each one ...", the model copies the top row for the first figure or two
            ("every one of them attacking, from left to right", "; ".join(f"{p}, {attack}" for p in ["standing"] + poses[1:]))]
    if extras:
        rows.append(("from left to right", "; ".join(extras)))
    names = ["Top", "Middle" if extras else "Bottom", "Bottom"]
    text = " ".join(f"{names[i]} row, exactly {len(r[1].split('; '))} figures, {r[0]}: {r[1]}." for i, r in enumerate(rows))
    prompt = (f"{TRIGGER}, a game sprite sheet of one character: {len(rows)} rows of figures of the same {who}, "
              f"every figure the same size and colours, all seen exactly from the side and facing right, evenly spaced "
              f"on a grid with wide empty gaps between them, a crisp dark outline on each. {text} {BACKGROUND}")
    order = ORDER + [10 + i for i in range(len(extras))]
    outputs = {name: order[:12 + {"jasper": 1, "judas": 2}.get(name, 0)]}
    if name == "redman":
        outputs["walter_call"] = [10, 11]
    return dict(prompt=prompt, size=(1536, 1792) if extras else (1536, 1280), count=10 + len(extras),
                rows=[5, 5] + ([len(extras)] if extras else []), attack=True, outputs=outputs,
                frames={a: PERSON_FRAME for a in outputs}, anchor="head")


# ---- creatures, machines and props: short rows of frames ----
# name: (what, [frame descriptions], hi-res frame size, canvas)

THINGS = {
    "bear": ("a fast mutated bear with shaggy dark brown fur, pale bone spikes along its back and glowing green eyes, "
             "on all fours", ["mid-stride with its front legs reaching", "mid-stride with its legs gathered under it"], (60, 40)),
    "rat": ("a giant brown sewer rat with a long pink tail and a red eye", ["running, legs stretched", "running, legs gathered"], (32, 20)),
    "insect": ("a small flying insect with a dark shell and pale buzzing wings and a red eye",
               ["wings raised", "wings lowered"], (16, 14)),
    "shambler": ("a hunched rotting green shambler, a lab-grown zombie with dark wounds and glowing pale green eyes, "
                 "one arm reaching forward", ["lurching with the left foot forward", "lurching with the right foot forward"], (40, 48)),
    "squishy": ("a lumpy flesh golem with pinkish-brown stitched skin, a small head with yellow eyes and huge fists",
                ["shambling with the left foot forward", "shambling with the right foot forward",
                 "swinging one huge fist forward"], (40, 48)),
    "robot": ("a tall grey bipedal security robot with a boxy head, a red eye and a glowing cyan screen on its chest",
              ["walking with the left leg forward", "walking with the right leg forward",
               "raising one arm high, ready to smash down"], (40, 60)),
    "roller": ("a small grey wheeled security robot on two wheels with a twin antenna glowing cyan on top",
               ["rolling", "rolling, antenna flashing"], (24, 28)),
    "toaster": ("a boxy grey toaster-shaped robot with two slots on top", ["idle, slots dark",
                                                                          "about to fire, both slots glowing orange-hot"], (32, 32)),
    "turret": ("a squat dark grey gun turret on a low base with a barrel pointing right", ["idle with a red light",
                                                                                           "firing, a yellow muzzle flash"], (32, 24)),
    "drone": ("a small round hovering security drone, white shell, blue thruster glow underneath, a red eye",
              ["hovering", "hovering, thrusters flaring"], (20, 20)),
    "hunter": ("a sniper in a green camouflage battle suit and helmet lying prone on his belly, aiming a long rifle to the right",
               ["lying still"], (52, 20)),
    "buggy": ("an armoured six-wheeled raider buggy, dark grey with a red stripe along the side, a gun mounted on top "
              "and a glass windshield at the front and a yellow lamp lit on the roof", ["driving"], (128, 64)),
    "scrap": ("a flat ragged plate of scrap metal, grey and rust-flecked", ["lying flat"], (40, 10)),
    "cover": ("a heavy chest-high crate of dented metal with a sandbag slumped on it", ["standing"], (28, 28)),
    "debris": ("small chunks of debris: broken concrete, twisted metal, a brick, a rusty pipe, a tyre, a girder fragment",
               ["a concrete chunk", "a twisted metal scrap", "a brick", "a rusty pipe", "a small tyre", "a girder fragment"], (16, 16)),
}


def thing(name):
    what, frames, size = THINGS[name]
    n = len(frames)
    # On a wide canvas the model draws four of a two-frame creature whatever the
    # words say, so ask for four (the two poses twice) and keep the first two.
    drawn = frames * 2 if n == 2 else frames
    m = len(drawn)
    if m == 1:
        body = f"one {what}, {frames[0]}, alone in the centre of the frame, seen exactly from the side, facing right"
        prompt = f"{TRIGGER}, a game sprite: {body}, a crisp dark outline. {BACKGROUND}"
    else:
        listing = "; ".join(drawn)
        prompt = (f"{TRIGGER}, a game sprite sheet: one row of {m} figures of the same {what}, every figure the same size "
                  f"and colours, all seen exactly from the side and facing right, evenly spaced from left to right with wide "
                  f"empty gaps between them, standing on a line across the middle of the image with empty space below, "
                  f"a crisp dark outline on each. From left to right: {listing}. {BACKGROUND}")
    if name == "debris":
        prompt = prompt.replace("of the same " + what, "of " + what).replace(", every figure the same size and colours", "")
    # Size comes from room, not words: the LoRA draws one sprite pixel per 8x8
    # cell, and in a row the model makes each figure about as wide as its share
    # of the canvas (four bears on 1920 came out ~52 cells wide for a 60 frame).
    # A lone figure fills about half. Height gets room to spare, so feet are
    # not cut off at the bottom edge.
    fw, fh = size
    slot_w = fw * 8 if m > 1 else fw * 16
    w, h = max(m * slot_w, 512), max(fh * 24, 512)
    k = min(1.0, (2.4e6 / (w * h)) ** 0.5)
    canvas = (int(w * k) // 64 * 64, int(h * k) // 64 * 64)
    job = dict(prompt=prompt, size=canvas, count=m, rows=[m], attack=False, outputs={name: list(range(n))},
               frames={name: size}, anchor="bottom")
    if name == "buggy":
        # A row of buggies always comes out five small ones, so it is drawn alone
        # and big, lamp lit, and the first frame (not firing) has the lamp dimmed.
        # Alone on 4:3 it filled only about half its frame: ask for it large, on
        # a canvas of its own shape.
        job.update(outputs={name: [0, 0]}, dim_lamp=True, size=(2048, 1024),
                   prompt=prompt.replace("alone in the centre of the frame", "large, filling most of the width of the image"))
    if name == "drone":
        # The hovering and flaring drones came out different shapes in every
        # render, so the flaring one is both frames, dimmed for the first.
        job.update(outputs={name: [1, 1]}, dim_thrusters=True)
    return job


JOBS = {**{n: person(n) for n in PEOPLE}, **{n: thing(n) for n in THINGS}}
# The carrier's staff stands in front of him, so it is most of his front edge and
# an arm reaching past it measures only 4-6 (a missing arm still measures 0).
JOBS["carrier"]["reach"] = 3
