#!/usr/bin/env python3
"""Generate the game's pixel art as PNG files.

Art is authored here as character grids plus a palette, so it stays diffable
and needs no image editor. Standard library only.

    python3 tools/gen_assets.py            # writes assets/*.png, but for FROM_3D and PICKED below
    python3 tools/gen_assets.py --preview out.png   # also writes an upscaled contact sheet
"""
import os
import math
import random
import struct
import sys
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CLEAR = (0, 0, 0, 0)


def rgb(hexstr, a=255):
    hexstr = hexstr.lstrip("#")
    return (int(hexstr[0:2], 16), int(hexstr[2:4], 16), int(hexstr[4:6], 16), a)


class Image:
    def __init__(self, w, h, fill=CLEAR):
        self.w, self.h = w, h
        self.px = [[fill] * w for _ in range(h)]

    def set(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.px[y][x] = c

    def get(self, x, y):
        return self.px[y][x] if 0 <= x < self.w and 0 <= y < self.h else CLEAR

    def rect(self, x, y, w, h, c):
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                self.set(xx, yy, c)

    def blit(self, src, dx, dy):
        for y in range(src.h):
            for x in range(src.w):
                c = src.px[y][x]
                if c[3]:
                    self.set(dx + x, dy + y, c)

    def scaled(self, n):
        out = Image(self.w * n, self.h * n)
        for y in range(out.h):
            for x in range(out.w):
                out.px[y][x] = self.px[y // n][x // n]
        return out

    def save(self, path):
        raw = b"".join(b"\x00" + bytes(v for p in row for v in p) for row in self.px)

        def chunk(tag, data):
            return (struct.pack(">I", len(data)) + tag + data
                    + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF))

        if os.path.dirname(path):
            os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "wb") as f:
            f.write(b"\x89PNG\r\n\x1a\n"
                    + chunk(b"IHDR", struct.pack(">IIBBBBB", self.w, self.h, 8, 6, 0, 0, 0))
                    + chunk(b"IDAT", zlib.compress(raw, 9))
                    + chunk(b"IEND", b""))


def from_grid(rows, palette, width):
    img = Image(width, len(rows))
    for y, row in enumerate(rows):
        if len(row) != width:
            raise ValueError(f"row {y} is {len(row)} wide, expected {width}: {row!r}")
        for x, ch in enumerate(row):
            if ch != ".":
                img.px[y][x] = palette[ch]
    return img


# --------------------------------------------------------------------------
# Jasper Toloway. 16x32 per frame, facing right.
# Long straight brown hair, pale skin, blue eyes, cloth tunic, leather pants,
# boots, kusari chain coiled at the hip (all from his character sheet).
# --------------------------------------------------------------------------

JASPER_PAL = {
    "K": rgb("16121f"),  # outline
    "H": rgb("7a4a28"),  # hair
    "h": rgb("a8703c"),  # hair highlight
    "S": rgb("f4d8bc"),  # skin
    "s": rgb("c99a7a"),  # skin shade
    "E": rgb("4ab4ff"),  # eye
    "T": rgb("3a9aa0"),  # tunic
    "t": rgb("236a74"),  # tunic shade (sleeve)
    "B": rgb("4a3420"),  # belt
    "C": rgb("c4c8d8"),  # chain
    "P": rgb("8a6444"),  # near leg
    "p": rgb("5e4230"),  # far leg
    "O": rgb("4a3a5a"),  # near boot
    "o": rgb("342a44"),  # far boot
}

HEAD = [
    ".....KKKKK......",
    "...KKHHHHHKK....",
    "..KHHHHhhHHHK...",
    "..KHHHHHHHHHK...",
    "..KHHHHSSSSSK...",
    "..KHHHSSSESSK...",
    "..KHHHSSSSSSK...",
    "..KHHHsSSSSK....",
    "..KHHHKsSSK.....",
    "..KHHHKKSSK.....",
]

TORSO = [
    "..KHHKTTTTKK....",
    "..KHKTTTTTTTK...",
    "..KHKTTTTTTTK...",
    "..KKKTTTTTTTK...",
    "...KTTTTTTTTK...",
    "...KTTTTTTTK....",
    "...KBBBBBBBK....",
    "...KTCTTTTTK....",
    "...KTCCTTTTK....",
    "...KTTTTTTTK....",
]

# Arm overlays: (x, y, palette key), y relative to the top of the sprite.
ARM_NEUTRAL = [(7, 11, "t"), (7, 12, "t"), (7, 13, "t"), (7, 14, "t"), (7, 15, "S")]
ARM_FORWARD = [(7, 11, "t"), (8, 12, "t"), (9, 13, "t"), (10, 14, "t"), (11, 15, "S"), (11, 14, "K"), (12, 15, "K")]
ARM_BACK = [(7, 11, "t"), (6, 12, "t"), (5, 13, "t"), (4, 14, "t"), (3, 15, "S"), (3, 14, "K"), (2, 15, "K")]
# Arm held straight out: the attack pose, for a character with no `attack_arm` of their own.
ARM_COMMAND = [(8, 12, "t"), (9, 12, "t"), (10, 12, "t"), (11, 12, "t"),
               (12, 12, "t"), (13, 12, "t"), (14, 12, "S"),
               (12, 11, "K"), (13, 11, "K"), (14, 11, "K"), (15, 12, "K"),
               (12, 13, "K"), (13, 13, "K"), (14, 13, "K")]

LEGS_IDLE = [
    "...KPPPPPPPK....",
    "...KpppKPPPK....",
    "...KppK.KPPK....",
    "...KppK.KPPK....",
    "...KppK.KPPK....",
    "...KppK.KPPK....",
    "...KppK.KPPK....",
    "...KooK.KOOK....",
    "...KooK.KOOK....",
    "...KooKKKOOKK...",
    "...KoooKKOOOK...",
    "...KKKKKKKKKK...",
]

LEGS_SPREAD = [
    "...KPPPPPPPK....",
    "...KpppPPPPK....",
    "..KpppKKPPPPK...",
    "..KppK..KPPPK...",
    ".KppK....KPPK...",
    ".KppK....KPPK...",
    "KppK......KPPK..",
    "KooK......KOOK..",
    "KooK......KOOK..",
    "KooKK.....KOOKK.",
    "KoooK.....KOOOK.",
    "KKKKK.....KKKKK.",
]

LEGS_PASS = [
    "...KPPPPPPPK....",
    "...KPPPPpppK....",
    "....KPPPpppK....",
    "....KPPKpppK....",
    "....KPPKKppK....",
    "....KPPK.KooK...",
    "....KPPK.KooK...",
    "....KOOK..KK....",
    "....KOOK........",
    "....KOOKK.......",
    "....KOOOK.......",
    "....KKKKK.......",
]

LEGS_JUMP = [
    "...KPPPPPPPK....",
    "..KpppKPPPPK....",
    ".KppKK.KPPPPK...",
    ".KppK...KPPPK...",
    "KooK.....KPPK...",
    "KooK.....KOOK...",
    "KKKK.....KOOKK..",
    ".........KOOOK..",
    ".........KKKKK..",
    "................",
    "................",
    "................",
]

# Braced stance for riding the plate: feet apart, knees soft.
LEGS_RIDE = [
    "...KPPPPPPPK....",
    "...KpppKPPPPK...",
    "..KpppK.KPPPK...",
    "..KppK...KPPK...",
    "..KppK...KPPK...",
    "..KppK...KPPK...",
    "..KppK...KPPK...",
    "..KooK...KOOK...",
    "..KooK...KOOK...",
    "..KooKK..KOOKK..",
    "..KoooK..KOOOK..",
    "..KKKKK..KKKKK..",
]

SWAP_LEGS = str.maketrans("PpOo", "pPoO")


class Character:
    """A character built from shared leg and arm animation plus their
    own palette, head and torso. Palettes must define the keys the shared
    grids use: K outline, S hand, t sleeve, P/p legs, O/o boots.

    `behind` and `in_front` are optional functions that draw extra pixels
    under or over the body (a sword on the back, the tails of a coat).

    `attack_arm` is the arm overlay for the attack pose. `behind_when_attacking`
    is False when the thing on the character's back is what they attack with."""

    def __init__(self, pal, head, torso, behind=None, in_front=None,
                 attack_arm=ARM_COMMAND, behind_when_attacking=True):
        self.pal, self.head, self.torso = pal, head, torso
        self.behind, self.in_front = behind, in_front
        self.attack_arm = attack_arm
        self.behind_when_attacking = behind_when_attacking

    def frame(self, legs, arm, upper_dy=0, swap=False, attacking=False):
        if swap:
            legs = [row.translate(SWAP_LEGS) for row in legs]
        frame = Image(16, 32)
        if self.behind and (self.behind_when_attacking or not attacking):
            self.behind(frame, self.pal)
        upper = from_grid(self.head + self.torso, self.pal, 16)
        for x, y, key in arm:
            upper.set(x, y, self.pal[key])
        frame.blit(upper, 0, upper_dy)
        frame.blit(from_grid(legs, self.pal, 16), 0, 20)
        if self.in_front:
            self.in_front(frame, self.pal)
        return frame

    def sheet(self, extra=()):
        # Frame order is part of the contract with src/player.js.
        frames = [
            self.frame(LEGS_IDLE, ARM_NEUTRAL),                           # 0 idle
            self.frame(LEGS_SPREAD, ARM_BACK, upper_dy=1),                # 1 walk contact
            self.frame(LEGS_PASS, ARM_NEUTRAL),                           # 2 walk pass
            self.frame(LEGS_SPREAD, ARM_FORWARD, upper_dy=1, swap=True),  # 3 walk contact
            self.frame(LEGS_PASS, ARM_NEUTRAL, swap=True),                # 4 walk pass
            self.frame(LEGS_JUMP, ARM_FORWARD),                           # 5 airborne
        ]
        # 6-11: the same six poses with the attack arm out.
        a = self.attack_arm
        frames += [
            self.frame(LEGS_IDLE, a, attacking=True),
            self.frame(LEGS_SPREAD, a, upper_dy=1, attacking=True),
            self.frame(LEGS_PASS, a, attacking=True),
            self.frame(LEGS_SPREAD, a, upper_dy=1, swap=True, attacking=True),
            self.frame(LEGS_PASS, a, swap=True, attacking=True),
            self.frame(LEGS_JUMP, a, attacking=True),
        ]
        # Extras are (legs, arm), or (legs, arm, True) for one with the attack arm out.
        frames += [self.frame(e[0], e[1], attacking=len(e) > 2 and e[2]) for e in extra]
        sheet = Image(16 * len(frames), 32)
        for i, f in enumerate(frames):
            sheet.blit(f, i * 16, 0)
        return sheet


JASPER = Character(JASPER_PAL, HEAD, TORSO)


def jasper_sheet():
    return JASPER.sheet(extra=[(LEGS_RIDE, ARM_COMMAND)])              # 12 riding the plate


# --------------------------------------------------------------------------
# Thomas Zackary. Short brown hair, light tan skin, blue eyes, tall and
# skinny, in the crystal-enhanced leather duster from his character sheet.
# --------------------------------------------------------------------------

THOMAS_PAL = {
    "K": rgb("16121f"),
    "H": rgb("6a4526"), "h": rgb("8e6238"),
    "S": rgb("e8c09a"), "s": rgb("b98a66"),
    "E": rgb("4ab4ff"),
    "D": rgb("a06c3a"),  # duster
    "L": rgb("cc9458"),  # lapel
    "t": rgb("6e4826"),  # sleeve
    "B": rgb("2e2218"),
    "P": rgb("56627a"), "p": rgb("3a4458"),
    "O": rgb("3e2c22"), "o": rgb("2a1e18"),
    "G": rgb("9aa0b0"),  # shotgun barrel
    "g": rgb("5a3c24"),  # shotgun furniture
}

# The auto shotgun, levelled. The muzzle is the rightmost pixel of row 12.
ARM_SHOTGUN = [(7, 11, "t"), (8, 12, "t"),
               (9, 11, "K"), (10, 11, "K"), (11, 11, "K"), (12, 11, "K"), (13, 11, "K"), (14, 11, "K"), (15, 11, "K"),
               (9, 12, "G"), (10, 12, "G"), (11, 12, "G"), (12, 12, "G"), (13, 12, "G"), (14, 12, "G"), (15, 12, "G"),
               (8, 13, "t"), (9, 13, "g"), (10, 13, "g"), (11, 13, "S"), (12, 13, "g"), (13, 13, "g"), (14, 13, "K"), (15, 13, "K"),
               (9, 14, "K"), (10, 14, "K"), (11, 14, "K"), (12, 14, "K"), (13, 14, "K")]

THOMAS_HEAD = [
    ".....KKKKK......",
    "...KKHHHHHKK....",
    "..KHHHHhhHHHK...",
    "..KHHHHHHHHHK...",
    "..KHHHSSSSSSK...",
    "..KHHSSSSESSK...",
    "...KHSSSSSSSK...",
    "...KKsSSSSSK....",
    "....KKsSSSK.....",
    ".....KKSSK......",
]

THOMAS_TORSO = [
    "....KKDDDDKK....",
    "...KDDDDDDDDK...",
    "...KDDLDDDDDK...",
    "...KDDLDDDDDK...",
    "...KDDDLDDDDK...",
    "...KDDDLDDDK....",
    "...KBBBBBBBK....",
    "...KDDDDDDDK....",
    "...KDDDDDDDK....",
    "...KDDDDDDDK....",
]


def thomas_coat_tails(frame, pal):
    for y in range(20, 25):
        frame.set(3, y, pal["K"])
        frame.set(4, y, pal["t"])
        frame.set(5, y, pal["D"])
        frame.set(6, y, pal["D"])
    for x in range(3, 8):
        frame.set(x, 25, pal["K"])
    frame.set(7, 24, pal["K"])


THOMAS = Character(THOMAS_PAL, THOMAS_HEAD, THOMAS_TORSO, in_front=thomas_coat_tails, attack_arm=ARM_SHOTGUN)


# --------------------------------------------------------------------------
# Malloc. Shoulder-length black hair that stands on end (it is protoplasm,
# not hair), short beard, black eyes, unnaturally white skin, leather jacket.
# --------------------------------------------------------------------------

MALLOC_PAL = {
    "K": rgb("16121f"),
    "H": rgb("2a2a3e"), "h": rgb("56567a"),
    "S": rgb("f0ece8"),
    "b": rgb("3a3848"),  # beard
    "E": rgb("0c0c14"),
    "J": rgb("5a5272"),  # jacket
    "j": rgb("9a94b4"),  # zip
    "t": rgb("3c3650"),
    "B": rgb("241f2e"),
    "P": rgb("5e4a3c"), "p": rgb("3e3028"),
    "O": rgb("34303e"), "o": rgb("24212c"),
}

MALLOC_HEAD = [
    "...K.KKKK.K.....",
    "..KHKHHHHKHK....",
    "..KHHHHhHHHHK...",
    "..KHHHHHHHHHK...",
    "..KHHHHSSSSSK...",
    "..KHHHSSSESSK...",
    "..KHHHSSSSSSK...",
    "..KHHHbSSSSK....",
    "..KHHHKbbbK.....",
    "..KHHKKKSSK.....",
]

MALLOC_TORSO = [
    "..KHHKJJJJKK....",
    "..KHKJJJJJJJK...",
    "...KKJJJjJJJK...",
    "...KJJJJjJJJK...",
    "...KJJJJjJJJK...",
    "...KJJJJjJJK....",
    "...KBBBBBBBK....",
    "...KJJJJJJJK....",
    "...KJJJJJJJK....",
    "...KJJJJJJJK....",
]

MALLOC = Character(MALLOC_PAL, MALLOC_HEAD, MALLOC_TORSO)


# --------------------------------------------------------------------------
# Atlas Jenkins. Full plate armour, red, with a dead guardian's greatsword
# across his back. He has no character sheet; the red is from Doug's memory.
# --------------------------------------------------------------------------

ATLAS_PAL = {
    "K": rgb("16121f"),
    "R": rgb("c8322c"),  # plate
    "r": rgb("f47860"),  # plate highlight
    "d": rgb("861e22"),  # plate shade
    "V": rgb("ffe27a"),  # visor slit
    "S": rgb("6a6c7c"),  # gauntlet
    "t": rgb("9a2426"),  # arm
    "B": rgb("3a2c20"),
    "P": rgb("b42c28"), "p": rgb("7c1c20"),
    "O": rgb("6a6c7c"), "o": rgb("44465a"),
    "W": rgb("d0d4e0"),  # blade
    "G": rgb("c8a040"),  # crossguard
    "g": rgb("5a3c24"),  # grip
}

ATLAS_HEAD = [
    ".....KKKKKK.....",
    "....KRRRRRRK....",
    "...KRRrRRRRRK...",
    "...KRRRRRRRRK...",
    "...KRRRKKKKKK...",
    "...KRRRKVVVVK...",
    "...KRRRKKKKKK...",
    "...KRRRRRRRRK...",
    "....KdRRRRRK....",
    ".....KKddKK.....",
]

ATLAS_TORSO = [
    "..KKRRRRRRRKK...",
    ".KRRrRRRRRRRRK..",
    ".KRRRRRRRRRRRK..",
    ".KdRRRRrRRRRdK..",
    "..KRRRRrRRRRK...",
    "..KdRRRRRRRdK...",
    "..KBBBBBBBBBK...",
    "..KRRdRRRdRRK...",
    "..KRRdRRRdRRK...",
    "..KKRRRRRRRKK...",
]


def atlas_sword(frame, pal):
    frame.rect(0, 2, 4, 25, pal["K"])
    frame.rect(1, 3, 2, 3, pal["g"])
    frame.rect(0, 6, 4, 1, pal["G"])
    frame.rect(1, 7, 2, 19, pal["W"])


# In his attack frames the sword is off his back; the game draws the swing.
ATLAS = Character(ATLAS_PAL, ATLAS_HEAD, ATLAS_TORSO, behind=atlas_sword, behind_when_attacking=False)


# --------------------------------------------------------------------------
# Michael Farraday. No character sheet. The log has him burned by exposure
# early on (session 1.1) and wearing a Protomac battle suit he took from a
# prisoner (session 1.3), so he is drawn in a grey battle suit with a burn
# scar. Dark hair is invented.
# --------------------------------------------------------------------------

MICHAEL_PAL = {
    "K": rgb("16121f"),
    "H": rgb("2e2420"), "h": rgb("4e3c32"),
    "S": rgb("d8b090"), "s": rgb("a88466"),
    "E": rgb("8ac8a0"),
    "R": rgb("b8605a"),  # burn scar
    "U": rgb("6a7268"),  # battle suit
    "u": rgb("8a948a"),  # suit plates
    "t": rgb("4e564e"),
    "B": rgb("2a2e2a"),
    "P": rgb("5a625a"), "p": rgb("3e443e"),
    "O": rgb("2e2a28"), "o": rgb("201e1c"),
}

MICHAEL_HEAD = [
    ".....KKKKK......",
    "...KKHHHHHKK....",
    "..KHHhHHHHHHK...",
    "..KHHHHHHHHHK...",
    "..KHHHSSSSSSK...",
    "..KHHSSRSESSK...",
    "...KHSRRSSSSK...",
    "...KKsSRSSSK....",
    "....KKsSSSK.....",
    ".....KKSSK......",
]

MICHAEL_TORSO = [
    "...KKUUUUUKK....",
    "..KuUUUUUUUuK...",
    "..KuUUuuUUUuK...",
    "...KUUuuUUUUK...",
    "...KUUUUUUUUK...",
    "...KUUuuUUUK....",
    "...KBBBBBBBK....",
    "...KUUUUUUUK....",
    "...KUuUUUuUK....",
    "...KUUUUUUUK....",
]

MICHAEL = Character(MICHAEL_PAL, MICHAEL_HEAD, MICHAEL_TORSO)


# --------------------------------------------------------------------------
# Judas Jenkins. From his character sheet: long wavy red hair, light brown
# skin, brown eyes, skinny, a flak jacket and his signature rifle.
# --------------------------------------------------------------------------

JUDAS_PAL = {
    "K": rgb("16121f"),
    "H": rgb("a83a1c"), "h": rgb("e0642c"),
    "S": rgb("b88660"), "s": rgb("8a6244"),
    "E": rgb("3a2014"),
    "F": rgb("5a5a3a"),  # flak jacket
    "f": rgb("7a7a52"),
    "t": rgb("44442c"),
    "B": rgb("2a2418"),
    "P": rgb("4a4232"), "p": rgb("322c22"),
    "O": rgb("2e2a24"), "o": rgb("201c18"),
    "G": rgb("6a6e78"),  # rifle barrel
    "g": rgb("4a3020"),  # rifle stock
}

JUDAS_HEAD = [
    "....KKKKKK......",
    "..KKHHhHHHKK....",
    ".KHHhHHHhHHHK...",
    ".KHHHHHHHHHHK...",
    ".KHHHHSSSSSSK...",
    ".KHHHSSSSESSK...",
    ".KHhHSSSSSSSK...",
    ".KHHHHsSSSSK....",
    ".KHhHHKsSSK.....",
    "..KHHKKKSSK.....",
]

JUDAS_TORSO = [
    ".KHHHKFFFFKK....",
    "..KHKFFfFFFFK...",
    "..KHKFFfFFFFK...",
    "...KKFFfFFFFK...",
    "...KFFFfFFFFK...",
    "...KFFFFFFFK....",
    "...KBBBBBBBK....",
    "...KFFFFFFFK....",
    "...KFFFFFFFK....",
    "...KFFFFFFFK....",
]

# The rifle, shouldered and levelled: longer than Thomas's shotgun.
ARM_RIFLE = [(7, 11, "t"), (8, 12, "t"),
             (6, 11, "K"), (7, 10, "K"), (8, 11, "K"), (9, 11, "K"), (10, 11, "K"), (11, 11, "K"), (12, 11, "K"), (13, 11, "K"), (14, 11, "K"), (15, 11, "K"),
             (6, 12, "g"), (7, 12, "g"), (9, 12, "G"), (10, 12, "G"), (11, 12, "G"), (12, 12, "G"), (13, 12, "G"), (14, 12, "G"), (15, 12, "G"),
             (6, 13, "K"), (7, 13, "g"), (8, 13, "g"), (9, 13, "S"), (10, 13, "K"), (11, 13, "K"),
             (12, 13, "K"), (13, 13, "K"), (14, 13, "K"), (15, 13, "K")]


def judas_rifle_slung(frame, pal):
    """The rifle across his back when he is not using it."""
    for i in range(12):
        frame.set(2 + i // 3, 22 - i, pal["K"])
        frame.set(3 + i // 3, 22 - i, pal["G"] if i > 4 else pal["g"])


JUDAS = Character(JUDAS_PAL, JUDAS_HEAD, JUDAS_TORSO, behind=judas_rifle_slung,
                  attack_arm=ARM_RIFLE, behind_when_attacking=False)

# Clinging to a wall, which is behind him (to the left as drawn): knees drawn
# up in front, both boots planted flat against the wall, one above the other,
# and a hand reaching back to it.
LEGS_CLING = [
    "...KPPPPPPPK....",
    "...KPPPPPPPPK...",
    "..KKKpPPPPPPPK..",
    "..KooKpPPPPPPPK.",
    "..KooKKKKPPPPPK.",
    "..KKKK..KPPPPK..",
    ".......KPPPPK...",
    "......KPPPKK....",
    "..KKKKPPPK......",
    "..KOOOPPK.......",
    "..KOOOKK........",
    "..KKKK..........",
]
assert all(len(row) == 16 for row in LEGS_CLING)
# The hand reaching down and back to the wall.
ARM_WALL = ARM_BACK + [(4, 15, "K"), (3, 16, "K"), (5, 14, "K"), (6, 13, "K")]


def judas_sheet():
    return JUDAS.sheet(extra=[(LEGS_CLING, ARM_WALL),                 # 12 clinging to a wall
                              (LEGS_CLING, ARM_RIFLE, True)])         # 13 the same, rifle levelled


# --------------------------------------------------------------------------
# Dr. Burke Saterlee. From his character sheet: balding, white skin, blue
# eyes, short and skinny, nearsighted (so: spectacles). The stained surgeon's
# coat is invented.
# --------------------------------------------------------------------------

BURKE_PAL = {
    "K": rgb("16121f"),
    "H": rgb("8a7a6a"),
    "S": rgb("f0d8c8"), "s": rgb("c8a898"),
    "E": rgb("4ab4ff"),
    "L": rgb("c8d0d8"),  # spectacles
    "W": rgb("d8d8cc"),  # coat
    "w": rgb("a8a89c"),
    "X": rgb("8a3a30"),  # stains
    "t": rgb("b8b8ac"),
    "P": rgb("3a3a44"), "p": rgb("2a2a32"),
    "O": rgb("2e2420"), "o": rgb("201a16"),
}

BURKE_HEAD = [
    "................",
    ".....KKKKK......",
    "...KKSSSSSKK....",
    "..KHSSSSSSSSK...",
    "..KHHSSSSSSSK...",
    "..KHSSKLLKLLK...",
    "..KHSSSLELLEK...",
    "...KsSSSSSSK....",
    "....KKsSSSK.....",
    ".....KKSSK......",
]

BURKE_TORSO = [
    "....KKWWWWKK....",
    "...KWWWwWWWWK...",
    "...KWWWwWWXWK...",
    "...KWWWwWWWWK...",
    "...KWXWwWWWWK...",
    "...KWWWwWWWK....",
    "...KWWWwWWWK....",
    "...KWWWwWWXK....",
    "...KWWWwWWWK....",
    "...KWWWwWWWK....",
]

BURKE = Character(BURKE_PAL, BURKE_HEAD, BURKE_TORSO)


# --------------------------------------------------------------------------
# Squishy, Burke's flesh golem (an Ally on Burke's sheet, which also gives
# him the delusion that Squishy is a work of art). Drawn from shapes like the
# animals: a hunched mass of grey-pink flesh, stitched together, long arms,
# a small head sunk into the shoulders. 20x24, facing right. Frames: two
# shambling steps, then a swing with the arm out.
# --------------------------------------------------------------------------

def squishy_frame(step, swing=False):
    flesh, dark, stitch, eye = rgb("b08a84"), rgb("7a5a58"), rgb("3a1e22"), rgb("ffe27a")
    img = Image(20, 24)
    lx = (5, 11) if step == 0 else (7, 9)
    for x in lx:                                   # legs
        img.rect(x, 17, 3, 6, dark)
    ellipse(img, 9, 11, 7, 7, flesh)               # body
    ellipse(img, 12, 5, 3.5, 3, flesh)             # head, sunk in
    if swing:
        img.rect(13, 9, 6, 3, flesh)               # arm thrown forward
        img.rect(17, 8, 3, 5, dark)                # fist
    else:
        img.rect(13, 9, 3, 9, flesh)               # arm hanging
        img.rect(13, 17, 4, 3, dark)
    img.rect(2, 10, 3, 8, dark)                    # far arm
    for y in range(13, 17):                        # belly in shadow
        for x in range(3, 16):
            if img.get(x, y) == flesh:
                img.set(x, y, dark)
    for x, y in ((6, 6), (6, 7), (6, 8), (6, 9), (5, 8), (7, 8),     # stitches
                 (9, 12), (10, 13), (11, 14), (8, 13), (12, 13)):
        img.set(x, y, stitch)
    img.set(13, 4, eye)
    img.set(11, 4, eye)
    return outlined(img, rgb("16121f"))


def squishy_sheet():
    sheet = Image(60, 24)
    sheet.blit(squishy_frame(0), 0, 0)
    sheet.blit(squishy_frame(1), 20, 0)
    sheet.blit(squishy_frame(0, swing=True), 40, 0)
    return sheet


# --------------------------------------------------------------------------
# A shambler: one of the things loose in the laboratory on Molunis. Made the
# way Squishy was, and it shows, but nobody finished it: grey-green flesh,
# one eye, a raw patch where the stitching gave, both arms held out in
# front. 20x24, facing right. Two shambling steps. Invented for the game.
# --------------------------------------------------------------------------

def shambler_frame(step):
    flesh, dark, stitch, eye, raw = rgb("8f9c86"), rgb("5a6658"), rgb("2a2420"), rgb("d8ffb0"), rgb("8a3a3a")
    img = Image(20, 24)
    lx = (5, 10) if step == 0 else (7, 9)
    for x in lx:                                   # legs
        img.rect(x, 17, 3, 6, dark)
    img.rect(11, 12 - step, 6, 2, dark)            # far arm, reaching
    ellipse(img, 8, 12, 6, 6.5, flesh)             # body
    ellipse(img, 11, 5, 3, 3, flesh)               # head, lolling forward
    img.rect(12, 9 + step, 6, 2, flesh)            # near arm, reaching
    img.rect(17, 9 + step, 2, 3, dark)             # hand
    for y in range(14, 18):                        # belly in shadow
        for x in range(2, 15):
            if img.get(x, y) == flesh:
                img.set(x, y, dark)
    for x, y in ((5, 7), (5, 8), (5, 9), (5, 10), (4, 9), (6, 9),    # stitches
                 (8, 13), (9, 14), (10, 15), (7, 14)):
        img.set(x, y, stitch)
    for x, y in ((8, 9), (9, 9), (9, 10), (10, 10)):                 # where they gave
        img.set(x, y, raw)
    img.set(12, 4, eye)
    return outlined(img, rgb("16121f"))


def shambler_sheet():
    sheet = Image(40, 24)
    sheet.blit(shambler_frame(0), 0, 0)
    sheet.blit(shambler_frame(1), 20, 0)
    return sheet


# --------------------------------------------------------------------------
# The machines of Cisguard (Doug's brief). Drawn from shapes, facing right.
#   toaster  16x16, two frames: at rest, and primed with its slots glowing.
#   roller   12x14, two frames: the probe on top crackling two ways.
#   robot    20x30, three frames: two shambling steps, and the arm raised.
# --------------------------------------------------------------------------

STEEL, STEEL_LIT, STEEL_DARK, RUST = rgb("7a8088"), rgb("b4bac2"), rgb("454a52"), rgb("7a4a34")


def toaster_frame(primed):
    img = Image(16, 16)
    img.rect(2, 3, 12, 10, STEEL)                  # the box
    img.rect(2, 3, 12, 1, STEEL_LIT)
    img.rect(2, 3, 1, 10, STEEL_LIT)
    img.rect(13, 4, 1, 9, STEEL_DARK)
    img.rect(2, 12, 12, 1, STEEL_DARK)
    slot = rgb("ffb040") if primed else rgb("1a1c22")
    img.rect(4, 4, 3, 2, slot)                     # two slots in the top
    img.rect(9, 4, 3, 2, slot)
    if primed:
        img.rect(4, 2, 3, 1, rgb("ff5a3c"))        # heat coming off them
        img.rect(9, 2, 3, 1, rgb("ff5a3c"))
    img.rect(11, 8, 2, 3, rgb("ff5a3c") if primed else rgb("5a2a22"))  # its lever
    img.rect(4, 8, 5, 1, STEEL_DARK)               # a dent
    img.set(6, 10, RUST)
    img.set(7, 10, RUST)
    for x in (3, 11):                              # feet
        img.rect(x, 13, 2, 2, STEEL_DARK)
    return outlined(img, rgb("16121f"))


def toaster_sheet():
    sheet = Image(32, 16)
    sheet.blit(toaster_frame(False), 0, 0)
    sheet.blit(toaster_frame(True), 16, 0)
    return sheet


def roller_frame(alt):
    img = Image(12, 14)
    img.rect(2, 7, 8, 4, STEEL)                    # the body
    img.rect(2, 7, 8, 1, STEEL_LIT)
    img.set(8, 9, rgb("ff5a3c"))                   # its eye
    for x in (2, 7):                               # wheels
        img.rect(x, 10, 3, 3, STEEL_DARK)
        img.set(x + 1, 11, STEEL_LIT if alt else STEEL)
    img.rect(5, 3, 1, 4, STEEL_DARK)               # the probe
    spark, hot = rgb("7ae8ff"), rgb("e8fbff")
    img.set(5, 2, hot)
    for x, y in (((4, 1), (6, 2), (7, 0)) if alt else ((6, 1), (4, 2), (3, 0))):
        img.set(x, y, spark)
    return outlined(img, rgb("16121f"))


def roller_sheet():
    sheet = Image(24, 14)
    sheet.blit(roller_frame(False), 0, 0)
    sheet.blit(roller_frame(True), 12, 0)
    return sheet


def robot_frame(step, raised=False):
    img = Image(20, 30)
    lx = (5, 11) if step == 0 else (7, 9)
    for x in lx:                                   # legs
        img.rect(x, 20, 3, 9, STEEL_DARK)
        img.rect(x, 27, 4, 2, STEEL)
    img.rect(3, 13, 3, 9, STEEL_DARK)              # far arm, hanging
    img.rect(5, 8, 10, 13, STEEL)                  # the chest, hunched forward
    img.rect(5, 8, 10, 1, STEEL_LIT)
    img.rect(5, 8, 1, 13, STEEL_LIT)
    img.rect(14, 9, 1, 12, STEEL_DARK)
    img.rect(7, 12, 6, 5, STEEL_DARK)              # a plate missing
    img.rect(8, 13, 2, 2, rgb("7ae8ff"))           # what is behind it
    img.set(11, 15, RUST)
    img.set(12, 16, RUST)
    img.rect(9, 3, 6, 5, STEEL)                    # the head
    img.rect(9, 3, 6, 1, STEEL_LIT)
    img.rect(12, 5, 2, 1, rgb("ff5a3c"))           # one eye
    if raised:
        img.rect(13, 1, 3, 9, STEEL)               # arm up over its head
        img.rect(12, 0, 5, 3, STEEL_DARK)          # the fist
    else:
        img.rect(13, 10, 3, 9, STEEL)              # arm hanging in front
        img.rect(13, 18, 4, 4, STEEL_DARK)
    img.set(6, 19, RUST)
    img.set(7, 20, RUST)
    return outlined(img, rgb("16121f"))


def robot_sheet():
    sheet = Image(60, 30)
    sheet.blit(robot_frame(0), 0, 0)
    sheet.blit(robot_frame(1), 20, 0)
    sheet.blit(robot_frame(0, raised=True), 40, 0)
    return sheet


# --------------------------------------------------------------------------
# Elder Ryman Toloway. Not playable; the game shows only his face, from
# assets/portraits/, or his idle frame if that is missing. Ceremonial garb
# from his notes: fine brown fabric open over a white undershirt, with a flap
# of black fabric reaching the belt line. He is over a thousand years old; the
# long white hair is invented.
# --------------------------------------------------------------------------

RYMAN_PAL = {
    "K": rgb("16121f"),
    "H": rgb("c8c8d4"), "h": rgb("ffffff"),
    "S": rgb("e0b898"), "s": rgb("b08a6c"),
    "E": rgb("4ab4ff"),
    "G": rgb("7a5230"),  # garb
    "W": rgb("f0ece8"),  # undershirt
    "F": rgb("2a2430"),  # black flap
    "t": rgb("5c3c22"),
    "P": rgb("6a4628"), "p": rgb("46301c"),
    "O": rgb("3e2c22"), "o": rgb("2a1e18"),
}

RYMAN_TORSO = [
    "..KHHKGGGGKK....",
    "..KHKGGWWGGGK...",
    "..KHKGGWWGGGK...",
    "..KKKGGWWGGGK...",
    "...KGGGFFGGGK...",
    "...KGGGFFGGK....",
    "...KGGGFFGGK....",
    "...KGGGFFGGK....",
    "...KGGGGGGGK....",
    "...KGGGGGGGK....",
]

RYMAN = Character(RYMAN_PAL, HEAD, RYMAN_TORSO)


# The old Regan woman who hands over the lost pages. Not playable: she stands
# in the camp. The notes call her a crafty saleswoman in a dingy dark tent;
# her look is invented.
WOMAN_PAL = {
    "K": rgb("16121f"),
    "H": rgb("9a9aa8"), "h": rgb("c8c8d4"),
    "S": rgb("c89a78"), "s": rgb("9a7458"),
    "E": rgb("1c1c24"),
    "D": rgb("4a3a5a"),  # shawl
    "L": rgb("6a5680"),  # shawl edge
    "t": rgb("3a2e48"),
    "B": rgb("2a2230"),
    "P": rgb("3e3448"), "p": rgb("2c2434"),
    "O": rgb("3e2c22"), "o": rgb("2a1e18"),
}

WOMAN = Character(WOMAN_PAL, THOMAS_HEAD, THOMAS_TORSO)


# The man in red. Not playable: he stands at the console of planetary defence,
# and is fought on the roof of the tower at the ancient port. The red robes
# are from the session log; the hood and the rest are invented.
RED_PAL = {
    "K": rgb("16121f"),
    "R": rgb("b0201c"), "r": rgb("e04a3a"), "d": rgb("6e1216"),
    "F": rgb("2a1418"),  # his face, in the hood's shadow
    "E": rgb("ffd27a"),
    "Y": rgb("c8a040"),  # sash
    "S": rgb("d8b090"),
    "t": rgb("8e1a1a"),
    "P": rgb("a01e1c"), "p": rgb("6e1216"),
    "O": rgb("3a1a1a"), "o": rgb("2a1214"),
}

RED_HEAD = [
    ".....KKKKKK.....",
    "....KRRrRRRK....",
    "...KRRrRRRRRK...",
    "...KRRRRRRRRK...",
    "...KRRRFFFFFK...",
    "...KRRFFEFEFK...",
    "...KRRFFFFFFK...",
    "...KRRRFFFFK....",
    "....KdRRRRK.....",
    ".....KKddKK.....",
]

RED_TORSO = [
    "..KKRRRRRRRKK...",
    ".KRRrRRRRRRRRK..",
    ".KRRRRRdRRRRRK..",
    ".KdRRRRdRRRRdK..",
    "..KRRRRdRRRRK...",
    "..KdRRRdRRRdK...",
    "..KYYYYYYYYYK...",
    "..KRRdRRRdRRK...",
    "..KRRdRRRdRRK...",
    "..KKRRRRRRRKK...",
]

RED_MAN = Character(RED_PAL, RED_HEAD, RED_TORSO)

# Walter (the man in red) calling down flashfire, on the roof of the tower
# at the ancient port: his arm half raised, then straight up beside his
# hood with the hand open. Two frames, 16x32 each, the same body as his
# sheet's idle frame. The game draws the glow in his hand. Invented.
ARM_HALF_RAISED = [(8, 11, "t"), (9, 10, "t"), (10, 9, "t"), (11, 8, "t"), (12, 7, "t"), (13, 6, "S"), (14, 5, "S"),
                   (9, 11, "K"), (10, 10, "K"), (11, 9, "K"), (12, 8, "K"), (13, 7, "K"), (14, 6, "K"), (15, 5, "K"),
                   (13, 5, "K"), (14, 4, "K")]
ARM_RAISED = [(13, y, "t") for y in range(3, 12)] + [(14, y, "K") for y in range(3, 12)] + [(12, 11, "t"), (12, 10, "K")] \
    + [(13, 1, "S"), (13, 2, "S"), (14, 1, "S"), (14, 2, "K"), (12, 1, "K"), (12, 2, "K"), (13, 0, "K"), (14, 0, "K"), (15, 1, "K")]


def walter_calling():
    sheet = Image(32, 32)
    sheet.blit(RED_MAN.frame(LEGS_IDLE, ARM_HALF_RAISED), 0, 0)
    sheet.blit(RED_MAN.frame(LEGS_IDLE, ARM_RAISED), 16, 0)
    return sheet


# The Epsilon: enemies, after the time skip. The same red robes with grey
# skin under the hood (factions/epsilion.txt: "grey-skinned men [in] red
# robes"). Two sheets. The scout is the robe alone, one hand glowing when
# the attack arm is out. The carrier wears armour under the robe (a steel
# sash here) and carries a quarterstaff, upright in front of him.
EPSILON_PAL = dict(RED_PAL, F=rgb("6c727c"), E=rgb("d8f4ff"), S=rgb("9aa0a8"))
SCOUT_PAL = dict(EPSILON_PAL, S=rgb("ffb0a0"))
CARRIER_PAL = dict(EPSILON_PAL, Y=rgb("8a94a8"), R=rgb("9a1c1a"), r=rgb("c83a30"))


def carrier_staff(frame, pal):
    for y in range(3, 29):
        frame.set(13, y, rgb("c8a040") if y % 7 else rgb("fff0b0"))
        frame.set(14, y, pal["K"])
    frame.set(13, 2, pal["K"])
    frame.set(13, 29, pal["K"])


SCOUT = Character(SCOUT_PAL, RED_HEAD, RED_TORSO)


# Gan, who leads the scouts: the boss in the command post. A scout's robe
# in a deeper red, a gold sash, and the front of it squared over with
# badges of Epsil (the carriers' sleeves in the faction notes: square
# symbols, badges of honour). Invented: how he looks.
GAN_PAL = dict(SCOUT_PAL, R=rgb("801418"), r=rgb("b02a26"), d=rgb("4a0c10"), Y=rgb("e0b040"),
               B=rgb("4a8aff"), W=rgb("ffd866"))
GAN_TORSO = [
    "..KKRRRRRRRKK...",
    ".KRRrRRRRRRRRK..",
    ".KRWRRRdRRRWRK..",
    ".KdRRRRdRRRRdK..",
    "..KRBRRdRRBRK...",
    "..KdRRRdRRRdK...",
    "..KYYYYYYYYYK...",
    "..KRRdRRRdRRK...",
    "..KRRdRRRdRRK...",
    "..KKRRRRRRRKK...",
]


def gan_reservoir(frame, pal):
    # The scouts' crystal reservoir, a cup hung from chains at his belt.
    for y in (26, 27):
        frame.set(3, y, rgb("8a94a8"))
    frame.set(2, 28, pal["K"])
    frame.set(3, 28, rgb("9ae8ff"))
    frame.set(4, 28, pal["K"])
    frame.set(3, 29, pal["K"])


GAN = Character(GAN_PAL, RED_HEAD, GAN_TORSO, in_front=gan_reservoir)
CARRIER = Character(CARRIER_PAL, RED_HEAD, RED_TORSO, in_front=carrier_staff, attack_arm=ARM_FORWARD)


# A Returner soldier: black armour, a sealed helmet, a rifle (the notes on
# the Returners have black-armoured marines). Built like the playable
# characters so that it walks and levels its rifle the same way.
SOLDIER_PAL = {
    "K": rgb("16121f"),
    "A": rgb("3c4150"), "a": rgb("626a80"), "d": rgb("25272f"),
    "V": rgb("a0ecff"),  # visor
    "B": rgb("8a2a2a"),  # their red, at the belt
    "S": rgb("2a2c36"),
    "t": rgb("343846"),
    "P": rgb("343846"), "p": rgb("25272f"),
    "O": rgb("1c1d24"), "o": rgb("121318"),
    "G": rgb("8a8f9c"), "g": rgb("4a4d58"),  # rifle
}

SOLDIER_HEAD = [
    ".....KKKKKK.....",
    "....KAAaAAAK....",
    "...KAAaAAAAAK...",
    "...KAAAAAAAAK...",
    "...KAAKKKKKKK...",
    "...KAAKVVVVVK...",
    "...KAAKKKKKKK...",
    "...KAAAAAAAAK...",
    "....KdAAAAAK....",
    ".....KKddKK.....",
]

SOLDIER_TORSO = [
    "..KKAAAAAAAKK...",
    ".KAAaAAAAAAAAK..",
    ".KAAAAAAAAAAAK..",
    ".KdAAAAaAAAAdK..",
    "..KAAAAaAAAAK...",
    "..KdAAAAAAAdK...",
    "..KBBBBBBBBBK...",
    "..KAAdAAAdAAK...",
    "..KAAdAAAdAAK...",
    "..KKAAAAAAAKK...",
]

SOLDIER = Character(SOLDIER_PAL, SOLDIER_HEAD, SOLDIER_TORSO, attack_arm=ARM_RIFLE)


# The piece of scrap metal Jasper rides. 20x5.
SCRAP_PAL = {
    "K": rgb("16121f"),
    "M": rgb("8e94a4"),
    "m": rgb("5a6072"),
    "L": rgb("c2c8d6"),
    "R": rgb("a2582e"),
}

SCRAP = [
    "..KKKKKKKKKKKKKKK...",
    ".KLLLMMMLLMMMMRMMKK.",
    "KMMMRMMMMMMMmMMMMMmK",
    ".KKmmmmmRmmmmmmmmKK.",
    "...KKKKKKKKKKKKKK...",
]


def scrap_sprite():
    return from_grid(SCRAP, SCRAP_PAL, 20)


# Loose debris Jasper can pick up and throw: scrap metal. Six 8x8 pieces in
# a row. level.js deals them out by index, so the count is shared with it
# (DEBRIS_VARIANTS).
DEBRIS_PAL = {
    **SCRAP_PAL,
    "r": rgb("6e3a22"),   # deep rust
    "G": rgb("5a7a96"),   # what is left of a car's window
    "g": rgb("33485e"),
    "P": rgb("7c8468"),   # paint, faded
    "p": rgb("565e4a"),
}

DEBRIS = [
    [   # a bent length of rebar
        "KKK.....",
        "KLK.....",
        "KRK.....",
        "KMK.....",
        "KRK.....",
        "KMKKKKKK",
        "KmRMRMLK",
        "KKKKKKKK",
    ],
    [   # scaffold tube, with its coupler and the stub of an upright
        "...KK...",
        "..KLMK..",
        "..KMmK..",
        "KKKRRKKK",
        "KLLRrLMK",
        "KmmRrmmK",
        "KKKRrKKK",
        "..KKKK..",
    ],
    [   # a gear
        ".K.KK.K.",
        "KMKLMKMK",
        ".KLMMMK.",
        "KLMKKMMK",
        "KMMKKMmK",
        ".KMRmmK.",
        "KmKmmKmK",
        ".K.KK.K.",
    ],
    [   # an offcut of I-beam
        "KKKKKKKK",
        "KLLLLMMK",
        "KKKMmKKK",
        "..KMmK..",
        "..KRmK..",
        "KKKMmKKK",
        "KMMRmmmK",
        "KKKKKKKK",
    ],
    [   # torn plate, riveted
        "K..KK...",
        "KKKLMKK.",
        "KLMMMMMK",
        "KMKMMRmK",
        "KMMMRrmK",
        ".KMmmKmK",
        ".KmKKmK.",
        "..K..K..",
    ],
    [   # a pipe elbow
        "........",
        "KKKKKK..",
        "KLLLMMK.",
        "KMRmmmMK",
        "KKKKKmMK",
        "....KRmK",
        "....KMmK",
        "....KKKK",
    ],
]


# What Protomac hunters lie behind: the door off a car, stood on its edge.
# The glass is mostly gone from the window. 14x14.
COVER = [
    "..KKKKKKKKK...",
    ".KLLMMMMMMmK..",
    ".KMKKKKKKKMK..",
    ".KMKGGGgKKMmK.",
    ".KMKGgKK.KMmK.",
    ".KMKgK...KMmK.",
    "KKMKKKKKKKMmKK",
    "KLLPPPPPPPPPmK",
    "KPPPPPPPPKKPpK",
    "KPRPPPPPPPPPpK",
    "KPPPPPRrPPPppK",
    "KPPRPPPPPPrppK",
    "KppppprpppppmK",
    "KKKKKKKKKKKKKK",
]


def cover_sprite():
    return from_grid(COVER, DEBRIS_PAL, 14)


# Protomac hunter, prone behind a rifle, facing right. 26x10. Camouflaged
# battle suit and goggles, per the faction notes. The first 23 columns are
# the body; the rifle sticks out past it.
HUNTER_PAL = {
    "K": rgb("16121f"),
    "C": rgb("5c6e52"),  # camouflage
    "c": rgb("3e4c3e"),
    "d": rgb("7c8a5e"),
    "G": rgb("b8f0d8"),  # goggles
    "S": rgb("c9a07a"),  # hands
    "R": rgb("3a3a48"),  # rifle
    "o": rgb("2c2a34"),  # boots
}

HUNTER = [
    "..................KKKK....",
    ".................KCCCCK...",
    "...........KKKKKKKCGGCK...",
    "......KKKKKCCdCCCCCCCCKKKK",
    "..KKKKccCCCCCdCCCCCSSRRRRR",
    ".KooccccCCCdCCCCCCcKKKKKKK",
    "KooocccccCCCCCCCcccK......",
    "KKKKKKKKKKccCCCcccK.......",
    "..........KccKKccK........",
    "..........KKK..KKK........",
]


def hunter_sprite():
    return from_grid(HUNTER, HUNTER_PAL, 26)


# --------------------------------------------------------------------------
# Animals of the ruins, invented for the game, and machines and other things
# drawn as they are: with shapes instead of grids, a body and then an outline
# round whatever was drawn.
# --------------------------------------------------------------------------

def ellipse(img, cx, cy, rx, ry, c):
    for y in range(img.h):
        for x in range(img.w):
            if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1:
                img.set(x, y, c)


def outlined(img, c):
    """Put colour `c` on every empty pixel that touches a drawn one."""
    out = Image(img.w, img.h)
    for y in range(img.h):
        for x in range(img.w):
            p = img.get(x, y)
            if p[3]:
                out.px[y][x] = p
            elif any(img.get(x + dx, y + dy)[3] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                out.px[y][x] = c
    return out


def leg(img, x, dx, length, c):
    """A leg three wide from (x, 12) slanting `dx` pixels by its foot, `length` long."""
    for i in range(length):
        img.rect(x + round(dx * i / max(1, length - 1)), 12 + i, 3, 1, c)


BEAR_H = 26  # a bear frame's height (20 standing, the rest for a leap)


def bear_frame(legs, tilt=0.0):
    """A mutated bear, facing right. 30xBEAR_H. Heavy shoulders, bone spines
    through the hide, and the green eyes and teeth the notes give spitbeasts.
    `legs` is the x of each of its four legs, or (x, slant, length) for a leg
    off the ground. `tilt` degrees raises the nose (negative lowers it)."""
    fur, dark, bone, green = rgb("4a3c34"), rgb("2e2622"), rgb("d8d0b8"), rgb("7aff8a")
    img = Image(30, 20)
    for l in legs:
        x, dx, n = l if isinstance(l, tuple) else (l, 0, 7)
        leg(img, x, dx, n, dark)
    ellipse(img, 13, 9, 12, 5.5, fur)        # body
    ellipse(img, 10, 6, 6, 4.5, fur)         # shoulders
    ellipse(img, 23, 8, 4.5, 4, fur)         # head
    img.rect(25, 9, 4, 3, fur)               # snout
    for y in range(11, 15):                  # belly in shadow
        for x in range(2, 24):
            if img.get(x, y) == fur:
                img.set(x, y, dark)
    for x, y in ((6, 1), (10, 0), (14, 2)):  # spines
        img.rect(x, y, 1, 3, bone)
    img.set(24, 7, green)
    for x in (26, 28):
        img.set(x, 12, green)
    # frames are 26 tall: the bear stands on the bottom, with room above for a leap
    tall = Image(30, BEAR_H)
    tall.blit(img, 0, BEAR_H - 20)
    img = tall
    if tilt:  # turn the whole bear about its middle (nearest pixel), then set it back down on the bottom
        a = math.radians(tilt)
        ca, sa = math.cos(a), math.sin(a)
        cx, cy = 14.5, BEAR_H - 9.5
        tipped = Image(img.w, img.h)
        for y in range(img.h):
            for x in range(img.w):
                # where this pixel comes from: turned back the other way (y is down)
                u, v = x + 0.5 - cx, y + 0.5 - cy
                p = img.get(math.floor(cx + u * ca - v * sa), math.floor(cy + u * sa + v * ca))
                if p[3]:
                    tipped.px[y][x] = p
        low = max(y for y in range(img.h) for x in range(img.w) if tipped.get(x, y)[3])
        img = Image(img.w, img.h)
        img.blit(tipped, 0, img.h - 2 - low)  # one row spare for the outline, as the standing frames have
    return outlined(img, rgb("16121f"))


def bear_sheet():
    sheet = Image(120, BEAR_H)
    sheet.blit(bear_frame((3, 8, 16, 21)), 0, 0)    # standing, and one stride
    sheet.blit(bear_frame((1, 10, 14, 23)), 30, 0)  # the other stride
    # in the air: rising, nose up, hind legs trailing back and front paws tucked;
    # then coming down, nose down, front legs reaching for the ground
    sheet.blit(bear_frame(((5, -8, 4), (9, -8, 4), (17, 4, 4), (21, 4, 4)), tilt=30), 60, 0)
    sheet.blit(bear_frame(((4, 3, 4), (8, 3, 4), (18, 4, 6), (22, 4, 6)), tilt=-6), 90, 0)
    return sheet


def insect_frame(wings_up):
    """A flying insect, facing right. 8x7. A dark body with a glowing tail."""
    img = Image(8, 7)
    img.rect(2, 3, 4, 2, rgb("2a2430"))
    img.set(1, 4, rgb("7aff8a"))
    img.set(6, 3, rgb("ff5a3c"))             # eye
    wing = rgb("b8c8e0", 200)
    if wings_up:
        img.rect(3, 1, 3, 2, wing)
    else:
        img.rect(3, 5, 3, 1, wing)
        img.rect(2, 2, 4, 1, wing)
    return outlined(img, rgb("16121f"))


def insect_sheet():
    sheet = Image(16, 7)
    sheet.blit(insect_frame(True), 0, 0)
    sheet.blit(insect_frame(False), 8, 0)
    return sheet


def drone_frame(lit):
    """A security drone, 10x10: a small metal orb with a black bar round its
    middle, sensors on top and a pair of emitters underneath (chapter 3
    notes). `lit` is the emitters charged, just before it fires."""
    img = Image(10, 10)
    ellipse(img, 4.5, 4.5, 3.6, 3.6, rgb("9aa0aa"))
    for x, y in ((3, 2), (4, 2), (3, 3)):
        img.set(x, y, rgb("d8dce4"))                # where the light catches it
    img.rect(1, 4, 8, 2, rgb("16121f"))             # the bar
    img.set(6, 4, rgb("ff5a3c"))                    # its eye, in the bar
    img.rect(4, 0, 2, 1, rgb("5a606a"))             # sensors
    img.set(2, 1, rgb("5a606a"))
    emitter = rgb("d8f8ff") if lit else rgb("3a7a9a")
    img.rect(2, 8, 2, 1, emitter)
    img.rect(6, 8, 2, 1, emitter)
    img = outlined(img, rgb("16121f"))
    if lit:
        img.set(2, 9, rgb("7ae8ff"))
        img.set(7, 9, rgb("7ae8ff"))
    return img


def drone_patrol_sprite():
    """A group of drones seen from above, for the Molunis map: three orbs
    flying in a wedge, nose up. 16x16."""
    img = Image(16, 16)
    for cx, cy in ((7.5, 4.5), (3.5, 10.5), (11.5, 10.5)):
        ellipse(img, cx, cy, 2.6, 2.6, rgb("9aa0aa"))
        img.set(int(cx - 1), int(cy - 1), rgb("d8dce4"))
        img.rect(int(cx - 2), int(cy), 5, 1, rgb("16121f"))
        img.set(int(cx), int(cy), rgb("ff5a3c"))
    return outlined(img, rgb("16121f"))


def drone_sheet():
    sheet = Image(20, 10)
    sheet.blit(drone_frame(False), 0, 0)
    sheet.blit(drone_frame(True), 10, 0)
    return sheet


def seeker_frame(lit):
    """The red drone, 10x10: the same orb painted red, with no emitters, a
    hazard band round it in place of the black bar, and a warhead nose
    underneath. `lit` is it diving, its eye and band white-hot. Doug's brief
    (2026-12-21): a red drone that seeks the party and blows up on it."""
    img = Image(10, 10)
    ellipse(img, 4.5, 4.5, 3.6, 3.6, rgb("b8302a"))
    for x, y in ((3, 2), (4, 2), (3, 3)):
        img.set(x, y, rgb("ff8a70"))
    band = rgb("ffd040") if not lit else rgb("fff6c8")
    for x in range(1, 9):
        img.set(x, 4, band if x % 2 else rgb("16121f"))
        img.set(x, 5, rgb("16121f") if x % 2 else band)
    img.set(6, 4, rgb("ffffff") if lit else rgb("ff5a3c"))  # its eye
    img.rect(4, 0, 2, 1, rgb("5a606a"))
    img.rect(3, 8, 4, 1, rgb("6a1a16"))                # the warhead
    img = outlined(img, rgb("16121f"))
    if lit:
        img.set(4, 9, rgb("ffb040"))
        img.set(5, 9, rgb("ffb040"))
    return img


def creeper_frame(pose):
    """The greenhouse's plant thing, 24x28, facing right: a thick stalk on
    root legs, broad leaves, and a pod for a head that splits into a maw.
    One arm is a coil of vine. `pose` 0 and 1 are the shuffle, 2 is reeling
    back to whip (head and arm drawn back), 3 is the lash (lunging, the arm
    thrown forward: the vine itself is drawn by the game). Doug's brief
    (2026-12-21)."""
    img = Image(24, 28)
    stalk, stalk_dark, maw, pod = rgb("4a7a3a"), rgb("2a4a24"), rgb("c83a5a"), rgb("6a9a4a")
    lean = (0, 0, -3, 3)[pose]
    feet = ((6, 13), (8, 11), (7, 12), (6, 14))[pose]
    for x in feet:                                            # root legs
        img.rect(x, 21, 3, 6, stalk_dark)
        img.set(x - 1, 26, stalk_dark)
        img.set(x + 3, 26, stalk_dark)
    ellipse(img, 11 + lean / 2, 16, 6, 7, stalk)              # the stalk
    for x, y, d in ((4, 15, -1), (17, 17, 1)):                # broad leaves
        for i in range(5):
            img.rect(x + d * i + lean // 2, y - i // 2, 2, 2, rgb("5aa04a") if i % 2 else rgb("3a7a3a"))
    hx, hy = 12 + lean, 6 + (1 if pose == 3 else 0)
    ellipse(img, hx, hy, 5, 5, pod)                           # the pod
    open_ = pose in (2, 3)
    img.rect(hx + 1, hy - (2 if open_ else 1), 5, 4 if open_ else 2, maw)  # the maw
    img.rect(hx + 2, hy - 1, 3, 1, rgb("ffd8e0"))             # teeth
    img.set(hx - 2, hy - 2, rgb("ffe060"))                    # an eye-spot
    # The vine arm: coiled at the side, drawn back, or thrown forward.
    if pose == 2:
        for i in range(6):
            img.set(5 - i // 2, 10 + i, stalk_dark)
        img.rect(1, 9, 3, 3, stalk_dark)
    elif pose == 3:
        img.rect(16, 12, 7, 2, stalk_dark)
    else:
        ellipse(img, 17, 14 + pose, 2.5, 2.5, stalk_dark)
        img.set(17, 14 + pose, stalk)
    return outlined(img, rgb("16121f"))


def creeper_sheet():
    sheet = Image(24 * 4, 28)
    for i in range(4):
        sheet.blit(creeper_frame(i), 24 * i, 0)
    return sheet


def sibling_frame(pose):
    """One of the others in the lab under the Sodam, 16x16, facing right, on
    whatever is under it (the game turns it to the wall or the ceiling): a
    man, near enough, down on all fours, thin and pale and black-haired as
    Malloc is, his elbows and knees bent up higher than his back. `pose` 0
    and 1 creep, 2 is braced to spit, head up. Its eyes are drawn by the
    game, over the dark. Doug's brief (2026-12-21): like Malloc, climbing
    the walls and ceiling."""
    img = Image(16, 16)
    skin, lit, shade, hair = rgb("8ea69a"), rgb("c4d6c6"), rgb("50665e"), rgb("241c30")

    def limb(points, color):
        for (x0, y0), (x1, y1) in zip(points, points[1:]):
            steps = max(abs(x1 - x0), abs(y1 - y0), 1)
            for i in range(steps + 1):
                img.set(round(x0 + (x1 - x0) * i / steps), round(y0 + (y1 - y0) * i / steps), color)

    step = (0, 2, 0)[pose]
    limb([(4, 10), (6, 6), (5 + step, 14)], shade)             # the far leg and arm
    limb([(9, 10), (11, 7), (10 - step, 14)], shade)
    limb([(4, 10), (8, 9), (10, 9)], skin)                     # the back, a thin line
    limb([(4, 11), (8, 10), (10, 10)], lit)
    limb([(5, 12), (8, 11)], shade)
    limb([(3, 10), (2, 5), (1 + step, 14)], lit)               # the near leg, its knee up past the back
    limb([(9, 10), (8, 6), (13 - step, 14)], lit)              # and the near arm
    hx, hy = (12, 7) if pose != 2 else (12, 5)
    img.rect(hx - 1, hy, 4, 4, lit)                            # the head
    img.rect(hx - 2, hy - 1, 4, 2, hair)
    img.rect(hx - 2, hy, 1, 4, hair)
    img.rect(hx + 1, hy + 1, 2, 1, rgb("101018"))              # the sockets
    if pose == 2:
        img.rect(hx + 1, hy + 3, 2, 1, rgb("4a1420"))          # its mouth, open
    return outlined(img, rgb("0c0a12"))


def sibling_sheet():
    sheet = Image(48, 16)
    for i in range(3):
        sheet.blit(sibling_frame(i), 16 * i, 0)
    return sheet


def seeker_sheet():
    sheet = Image(20, 10)
    sheet.blit(seeker_frame(False), 0, 0)
    sheet.blit(seeker_frame(True), 10, 0)
    return sheet


def turret_frame(lit):
    """A gun emplacement, 16x12, facing right: a housing, a sensor head and
    a barrel angled down at whoever is below. `lit` is the moment before and
    while it fires. Invented for the game."""
    img = Image(16, 12)
    img.rect(3, 6, 9, 5, rgb("4a4e5c"))
    img.rect(3, 6, 9, 1, rgb("7a8092"))
    img.rect(4, 10, 7, 1, rgb("2a2c36"))
    img.rect(5, 2, 5, 4, rgb("3c4150"))
    img.rect(5, 2, 5, 1, rgb("626a80"))
    for i in range(5):
        img.rect(9 + i, 5 + i // 2, 2, 2, rgb("2a2c36"))     # the barrel
    img.set(7, 4, rgb("ffe27a") if lit else rgb("ff5a3c"))    # its eye
    img = outlined(img, rgb("16121f"))
    if lit:
        img.rect(14, 8, 2, 2, rgb("ffe27a"))
    return img


def turret_sheet():
    sheet = Image(32, 12)
    sheet.blit(turret_frame(False), 0, 0)
    sheet.blit(turret_frame(True), 16, 0)
    return sheet


BATTERY_ANGLES = (58, 36, 14, -8, -30)  # degrees above level, from on guard to switched off


def battery_frame(i):
    """One of planetary defence's great guns from the side, 48x48, facing
    right: two long barrels on a turntable. Its concrete ring is two tiles
    wide, at the bottom left, and the barrels reach out past it. Frame 0 is on
    guard, aimed at the sky; in the last its muzzles hang to the ground and
    its light is out. Doug's brief (2026-12-24); the look is invented."""
    ring, img, far = Image(48, 48), Image(48, 48), Image(48, 48)
    a = math.radians(BATTERY_ANGLES[i])
    dx, dy = math.cos(a), -math.sin(a)
    px, py = 15.0, 29.0                                       # what the barrels turn on

    def bar(on, d0, d1, off0, off1, c):                      # from d0 to d1 along the barrels, `off` below their line
        for n in range(int((d1 - d0) * 3) + 1):
            for m in range(int((off1 - off0) * 3) + 1):
                d, off = d0 + n / 3, off0 + m / 3
                on.set(int(round(px + dx * d - dy * off)), int(round(py + dy * d + dx * off)), c)

    # The ring it stands in.
    ring.rect(1, 41, 30, 7, rgb("7c746a"))
    ring.rect(1, 41, 30, 1, rgb("a49a8c"))
    ring.rect(0, 44, 32, 4, rgb("5c5650"))
    ring.rect(0, 44, 32, 1, rgb("7c746a"))
    for x in range(1, 31):
        if (x // 3) % 2 == 0:
            ring.rect(x, 42, 1, 2, rgb("d8a020"))
    ring.rect(0, 47, 32, 1, rgb("3c3834"))
    # The far barrel, darker, above the near one.
    bar(far, 0, 27, -4.6, -2.8, TOWER_STEEL_DARK)
    bar(far, 25, 28, -5.2, -2.4, rgb("3c4150"))
    # The near one: the sleeve it recoils in, the barrel, and its muzzle.
    bar(img, -9, -2, -3.0, 3.0, TOWER_STEEL_DARK)             # the counterweight
    bar(img, 0, 27, -0.6, 1.6, TOWER_STEEL)
    bar(img, 0, 27, -0.6, -0.4, rgb("9aa2b6"))
    bar(img, 3, 13, -1.8, 2.8, TOWER_STEEL)
    bar(img, 3, 13, -1.8, -1.4, TOWER_STEEL_LIT)
    bar(img, 25, 28, -1.4, 2.4, TOWER_STEEL_DARK)
    # The housing it turns in.
    for y in range(23, 41):
        half = 5 + (y - 23) // 3
        img.rect(14 - half, y, half * 2, 1, TOWER_STEEL)
        img.set(14 - half, y, TOWER_STEEL_LIT)
    img.rect(9, 23, 10, 1, TOWER_STEEL_LIT)
    img.rect(5, 36, 18, 1, TOWER_STEEL_DARK)
    ellipse(img, 15, 29, 3, 3, TOWER_STEEL_DARK)              # the pivot
    img.rect(14, 28, 2, 2, TOWER_STEEL_LIT)
    img.rect(8, 33, 3, 2, rgb("ff5a3c") if i < len(BATTERY_ANGLES) - 1 else rgb("2a2c36"))  # its light
    out = Image(48, 48)
    out.blit(ring, 0, 0)
    out.blit(outlined(far, rgb("16121f")), 0, 0)
    out.blit(outlined(img, rgb("16121f")), 0, 0)
    return out


def buggy_frame(lit):
    """A raiding party's buggy from the side, 64x32, facing right: a long
    low black hull on three big wheels with a cab at the front and a gun on
    the roof. `lit` is the gun about to fire. Invented for the game."""
    img = Image(64, 32)
    hull, light, shade = rgb("3c4150"), rgb("626a80"), rgb("25272f")
    img.rect(4, 14, 54, 11, hull)
    img.rect(4, 14, 54, 1, light)
    img.rect(4, 23, 54, 2, shade)
    img.rect(58, 17, 4, 6, shade)                             # the ram
    img.rect(7, 18, 44, 2, rgb("c8302a"))                     # their red
    for x in (22, 38):
        img.rect(x, 15, 1, 8, shade)                          # plate seams
    img.rect(40, 6, 15, 8, hull)                              # the cab
    img.rect(40, 6, 15, 1, light)
    img.rect(44, 8, 9, 4, rgb("5a8ea0"))
    img.rect(44, 8, 9, 1, rgb("a0ecff"))
    img.rect(15, 7, 11, 7, rgb("4a4e5c"))                     # the gun's housing
    img.rect(15, 7, 11, 1, rgb("7a8092"))
    img.rect(26, 9, 12, 3, rgb("2a2c36"))                     # and its barrel
    img.rect(19, 10, 2, 2, rgb("ffe27a") if lit else rgb("ff5a3c"))
    img.rect(6, 10, 1, 4, rgb("7a8092"))                      # an aerial
    for cx in (13.5, 31.5, 49.5):
        ellipse(img, cx, 26, 5.2, 5.2, rgb("1c1d24"))
        ellipse(img, cx, 26, 2, 2, rgb("6a707a"))
    img = outlined(img, rgb("16121f"))
    if lit:
        img.rect(38, 9, 2, 3, rgb("ffe27a"))
    return img


def buggy_sheet():
    sheet = Image(128, 32)
    sheet.blit(buggy_frame(False), 0, 0)
    sheet.blit(buggy_frame(True), 64, 0)
    return sheet


def gravbike_frame(lit):
    """A Returner grav bike from the side, 64x32, facing right, in place of
    the buggy at the ancient port: a long, low, sleek black hull tapering to
    a point at the front, a gun pod on its back, riding on purple light with
    nothing under it but the glow. `lit` is the gun about to fire. Doug's
    brief (2026-12-20): sleek black, glowing purple underneath, their higher
    technology. The shape is invented. The bottom row is the ground."""
    img = Image(64, 32)
    hull, sheen, shade = rgb("17151d"), rgb("3a3550"), rgb("0c0b10")
    # The hull: a wedge, deepest at the back, its top sloping down to the nose.
    for x in range(4, 62):
        top = 10 + max(0, (x - 40) // 4)          # the nose dips
        bottom = 21 - max(0, (x - 50) // 3)       # and the belly tucks up to meet it
        if x < 8:
            top += 8 - x                          # the tail rounds off
        img.rect(x, top, 1, bottom - top, hull)
        img.set(x, top, sheen)                    # light along the top edge
        img.set(x, bottom - 1, shade)
    img.rect(10, 14, 36, 1, rgb("26222f"))        # a panel line
    img.rect(30, 8, 13, 3, hull)                  # the canopy hump
    img.rect(33, 8, 8, 2, rgb("5a2a8a"))          # dark purple glass
    img.rect(34, 8, 5, 1, rgb("b070ff"))
    img.rect(12, 5, 12, 5, rgb("1e1b27"))         # the gun pod
    img.rect(12, 5, 12, 1, sheen)
    img.rect(24, 7, 11, 2, rgb("0c0b10"))         # and its barrel
    img.rect(16, 7, 2, 2, rgb("ffffff") if lit else rgb("b050ff"))
    img.rect(48, 15, 10, 1, rgb("7a3ad0"))        # a running light along the nose
    img = outlined(img, rgb("07060a"))
    if lit:
        img.rect(35, 7, 2, 2, rgb("f0d0ff"))      # the muzzle, about to fire
    # The emitters along the belly, and the glow under them down to the
    # ground, fading as it goes.
    img.rect(8, 22, 44, 1, rgb("d090ff"))
    img.rect(6, 23, 48, 1, rgb("a050f0"))
    for y, a in ((24, 200), (25, 150), (26, 110), (27, 80), (28, 55), (29, 40), (30, 28), (31, 20)):
        spread = (y - 23)
        img.rect(6 - spread // 2, y, 48 + spread, 1, rgb("8a30e0", a))
    return img


def gravbike_sheet():
    sheet = Image(128, 32)
    sheet.blit(gravbike_frame(False), 0, 0)
    sheet.blit(gravbike_frame(True), 64, 0)
    return sheet


def rat_frame(legs):
    """A giant rat, facing right. 16x10. Lean and low, with a bare tail, red
    eyes and yellow teeth. Invented for the game. `legs` is the x of each leg."""
    fur, dark, pink = rgb("5a5048"), rgb("3a322c"), rgb("a07a74")
    img = Image(16, 10)
    for x in legs:
        img.rect(x, 6, 2, 2, dark)
        img.rect(x, 8, 2, 1, pink)           # feet
    ellipse(img, 7, 4.4, 5, 2.4, fur)        # body, arched
    ellipse(img, 6, 3.6, 3, 2, fur)          # haunch
    ellipse(img, 11.6, 5, 2.5, 1.8, fur)     # head
    img.set(14, 5, fur)                      # snout
    img.set(14, 6, fur)
    ellipse(img, 10.4, 2.6, 1.1, 1.1, dark)  # ear
    img.set(10, 2, pink)
    for x in range(3, 11):                   # belly in shadow
        if img.get(x, 6) == fur:
            img.set(x, 6, dark)
    img.set(12, 4, rgb("ff4a3a"))            # eye
    img = outlined(img, rgb("16121f"))
    img.set(15, 6, rgb("e8d890"))            # teeth, outside the outline
    for x, y in ((1, 5), (0, 6), (0, 7)):    # and the tail, which is thin
        img.set(x, y, pink)
    return img


def rat_sheet():
    sheet = Image(32, 10)
    sheet.blit(rat_frame((4, 9)), 0, 0)
    sheet.blit(rat_frame((2, 11)), 16, 0)
    return sheet


def debris_sheet():
    sheet = Image(8 * len(DEBRIS), 8)
    for i, grid in enumerate(DEBRIS):
        sheet.blit(from_grid(grid, DEBRIS_PAL, 8), i * 8, 0)
    return sheet


# --------------------------------------------------------------------------
# Saigon tiles. 16x16 each. Order is part of the contract with src/level.js
# (tile id = column + 1).
#
# Saigon is the ruin of a high-tech city: composite wall panels, slit
# windows, exposed girders. Nothing is powered. The only light is the green
# glow of something radioactive on the horizon, so highlights lean green.
# --------------------------------------------------------------------------

def tile_street(rng):
    t = Image(16, 16, rgb("3a4846"))
    t.rect(0, 0, 16, 1, rgb("a6d8b0"))
    t.rect(0, 1, 16, 1, rgb("5c7a6c"))
    seam = rgb("252f2e")
    t.rect(0, 8, 16, 1, seam)
    t.rect(7, 2, 1, 6, seam)
    t.rect(13, 9, 1, 7, seam)
    for x, y in ((2, 3), (3, 4), (3, 5), (4, 6), (10, 10), (10, 11), (9, 12), (9, 13)):
        t.set(x, y, seam)
    for _ in range(6):
        t.set(rng.randrange(16), rng.randrange(3, 16), rgb("465654"))
    return t


def tile_ground(rng):
    t = Image(16, 16, rgb("171e1d"))
    for _ in range(14):
        t.set(rng.randrange(16), rng.randrange(16), rgb("222c2a"))
    for _ in range(5):
        t.set(rng.randrange(16), rng.randrange(16), rgb("101615"))
    return t


def tile_slab(rng):
    t = Image(16, 16, rgb("76847e"))
    t.rect(0, 0, 16, 1, rgb("c8e6cc"))
    t.rect(0, 0, 1, 16, rgb("a4b8aa"))
    t.rect(0, 15, 16, 1, rgb("3e4a46"))
    t.rect(15, 0, 1, 16, rgb("4c5a54"))
    for x, y in ((9, 3), (9, 4), (10, 5), (10, 6), (11, 7), (4, 10), (5, 11), (5, 12)):
        t.set(x, y, rgb("4c5a54"))
    for _ in range(5):
        t.set(rng.randrange(2, 14), rng.randrange(2, 14), rgb("8a9a92"))
    return t


def panel(rng):
    """Composite wall panel: the basic building material of the old city."""
    t = Image(16, 16, rgb("1c2927"))
    t.rect(0, 0, 16, 1, rgb("263632"))
    t.rect(0, 0, 1, 16, rgb("263632"))
    t.rect(0, 15, 16, 1, rgb("141e1d"))
    t.rect(15, 0, 1, 16, rgb("141e1d"))
    for x, y in ((2, 2), (13, 2), (2, 13), (13, 13)):
        t.set(x, y, rgb("2e423c"))
    for _ in range(2):  # water stains
        x, y = rng.randrange(3, 13), rng.randrange(1, 6)
        t.rect(x, y, 1, rng.randrange(3, 9), rgb("182321"))
    return t


def tile_wall(rng):
    return panel(rng)


def tile_window(rng):
    t = panel(rng)
    t.rect(2, 5, 12, 6, rgb("34483f"))
    t.rect(3, 6, 10, 4, rgb("060a0a"))
    for x, y in ((3, 6), (4, 6), (3, 7), (12, 9), (11, 9), (12, 8)):
        t.set(x, y, rgb("5a8a78"))
    return t


def broken_top(rng, profile, rebar):
    """A panel whose top has crumbled away. `profile` is the height of the
    break in 2px columns; `rebar` lists x positions of exposed rods."""
    t = panel(rng)
    for x in range(16):
        cut = profile[x // 2]
        for y in range(cut):
            t.set(x, y, CLEAR)
        t.set(x, cut, rgb("33463f"))
    for x in rebar:
        cut = profile[x // 2]
        for y in range(max(0, cut - 4), cut):
            t.set(x, y, rgb("7a4a30"))
    return t


def tile_broken_a(rng):
    return broken_top(rng, [10, 8, 9, 5, 4, 6, 11, 12], rebar=(5, 12))


def tile_broken_b(rng):
    return broken_top(rng, [3, 5, 4, 9, 12, 10, 7, 6], rebar=(9,))


def tile_cracked(rng):
    t = panel(rng)
    hole = {6: (6, 9), 7: (5, 10), 8: (4, 10), 9: (5, 11), 10: (6, 10), 11: (7, 9)}
    for y, (x0, x1) in hole.items():
        for x in range(x0, x1 + 1):
            t.set(x, y, CLEAR)
    for x, y in ((11, 5), (12, 4), (13, 3), (4, 11), (3, 12), (2, 13)):
        t.set(x, y, rgb("0e1514"))
    return t


def tile_girder(rng):
    t = Image(16, 16)
    t.rect(6, 0, 4, 16, rgb("5e3c2a"))
    t.rect(6, 0, 1, 16, rgb("7e5236"))
    t.rect(9, 0, 1, 16, rgb("3c261c"))
    for y in (3, 11):
        t.rect(5, y, 6, 1, rgb("3c261c"))
    return t


def tile_crate(rng):
    t = Image(16, 16, rgb("34564c"))
    t.rect(0, 0, 16, 1, rgb("6a9a84"))
    t.rect(0, 0, 1, 16, rgb("4a7466"))
    t.rect(0, 15, 16, 1, rgb("172a26"))
    t.rect(15, 0, 1, 16, rgb("1f3832"))
    for x in (4, 8, 12):
        t.rect(x, 2, 1, 12, rgb("244038"))
    t.rect(2, 7, 12, 2, rgb("a89848"))  # faded hazard stripe
    for x in (3, 7, 11):
        t.rect(x, 7, 2, 2, rgb("1c1c24"))
    for x, y in ((2, 3), (3, 3), (11, 12), (12, 12), (12, 11), (6, 13)):
        t.set(x, y, rgb("6a4630"))  # rust
    return t


def tile_pole(rng):
    t = Image(16, 16)
    t.rect(7, 0, 2, 16, rgb("34443f"))
    t.rect(7, 0, 1, 16, rgb("4a5e56"))
    return t


def tile_lamp_dead(rng):
    t = Image(16, 16)
    t.rect(7, 9, 2, 7, rgb("34443f"))
    t.rect(7, 9, 1, 7, rgb("4a5e56"))
    t.rect(4, 3, 8, 6, rgb("2a3834"))
    t.rect(5, 4, 6, 4, rgb("0a0f0e"))
    t.rect(3, 2, 10, 1, rgb("3c4e48"))
    for x, y in ((5, 4), (6, 4), (10, 7)):
        t.set(x, y, rgb("4a6a5e"))
    return t


# --------------------------------------------------------------------------
# Regan camp tiles, in the same sheet after Saigon's. A trading camp in the
# Sodam Desert: white and grey plastic pavilions ringed by blue-white
# lanterns (chapter 1 notes). The lanterns are lit; they are the camp's light.
# --------------------------------------------------------------------------

def tile_sand(rng):
    t = Image(16, 16, rgb("3a4050"))
    t.rect(0, 0, 16, 1, rgb("8e98ae"))
    t.rect(0, 1, 16, 1, rgb("5a6478"))
    for x0, y, n in ((2, 5, 5), (9, 8, 6), (1, 12, 4), (11, 13, 4)):  # wind ripples
        t.rect(x0, y, n, 1, rgb("48506a"))
    for _ in range(8):
        t.set(rng.randrange(16), rng.randrange(3, 16), rgb("2e3442"))
    return t


def tile_sand_deep(rng):
    t = Image(16, 16, rgb("222632"))
    for _ in range(12):
        t.set(rng.randrange(16), rng.randrange(16), rgb("2c3140"))
    for _ in range(5):
        t.set(rng.randrange(16), rng.randrange(16), rgb("181b24"))
    return t


def tent_panel(rng, base, seam, lit, patch):
    """A plastic pavilion wall: a pale sheet with a seam and a patch or two."""
    t = Image(16, 16, base)
    t.rect(0, 0, 1, 16, lit)
    t.rect(15, 0, 1, 16, seam)
    t.rect(7, 0, 1, 16, seam)
    for _ in range(2):
        x, y = rng.randrange(1, 11), rng.randrange(1, 11)
        t.rect(x, y, 4, 3, patch)
        t.rect(x, y, 4, 1, seam)
    return t


def tile_tent(rng):
    return tent_panel(rng, rgb("7c8496"), rgb("5c6476"), rgb("9ea6b8"), rgb("6a7284"))


def tile_tent_door(rng):
    t = tile_tent(rng)
    t.rect(3, 2, 10, 14, rgb("11131b"))
    t.rect(3, 2, 10, 1, rgb("5c6476"))
    for y in range(3, 16):  # a flap pulled to one side
        t.set(3 + (y - 3) // 5, y, rgb("9ea6b8"))
    return t


def tile_canopy(rng):
    """The roof of a pavilion. Solid: it can be stood on."""
    t = Image(16, 16)
    t.rect(0, 0, 16, 9, rgb("a8b0c2"))
    t.rect(0, 0, 16, 1, rgb("e4ecfa"))
    t.rect(0, 1, 16, 1, rgb("c2cadc"))
    t.rect(0, 9, 16, 2, rgb("6a7284"))
    for x in (0, 4, 8, 12):  # scalloped edge
        t.rect(x, 11, 3, 2, rgb("7c8496"))
        t.rect(x + 1, 13, 1, 1, rgb("5c6476"))
    t.rect(7, 2, 1, 7, rgb("8e96a8"))
    return t


def tile_tent_dark(rng):
    return tent_panel(rng, rgb("3a3644"), rgb("26232e"), rgb("4c4858"), rgb("302c3a"))


def tile_lantern(rng):
    t = Image(16, 16)
    t.rect(7, 10, 2, 6, rgb("4a5262"))
    t.rect(7, 10, 1, 6, rgb("6a7284"))
    t.rect(4, 3, 8, 7, rgb("3a4254"))
    t.rect(5, 4, 6, 5, rgb("bfe0ff"))
    t.rect(6, 5, 4, 3, rgb("ffffff"))
    t.rect(3, 2, 10, 1, rgb("5a6478"))
    return t


def tile_stall(rng):
    """A trader's table of scrap. The Regans take no money, only trade."""
    t = Image(16, 16)
    t.rect(0, 8, 16, 2, rgb("6a5236"))
    t.rect(0, 8, 16, 1, rgb("8e7048"))
    t.rect(1, 10, 2, 6, rgb("4a3824"))
    t.rect(13, 10, 2, 6, rgb("4a3824"))
    for x, y, w, h, c in ((2, 5, 3, 3, "8e94a4"), (6, 4, 2, 4, "a2582e"), (9, 6, 4, 2, "5a6072"), (12, 3, 2, 5, "c2c8d6")):
        t.rect(x, y, w, h, rgb(c))
        t.rect(x, y, w, 1, rgb("d8e4f8"))
    return t


# --------------------------------------------------------------------------
# The Saigon subway: crumbling white stone tunnels with dead lights in the
# roof and barricades of torn-out seating (chapter 5 notes). Underground
# there is almost no light, so everything is dim.
# --------------------------------------------------------------------------

def tile_tunnel(rng):
    """The tunnel wall: courses of white stone, gone grey in the dark."""
    t = Image(16, 16, rgb("4a524c"))
    mortar = rgb("2a302c")
    for y in (0, 8):
        t.rect(0, y, 16, 1, mortar)
        t.rect(0, y + 1, 16, 1, rgb("5c6660"))
    for x in (5, 13):
        t.rect(x, 1, 1, 7, mortar)
    for x in (1, 9):
        t.rect(x, 9, 1, 7, mortar)
    for _ in range(3):  # chips where the stone has crumbled
        x, y = rng.randrange(1, 14), rng.randrange(2, 14)
        t.rect(x, y, 2, 1, rgb("343a36"))
    for _ in range(4):
        t.set(rng.randrange(16), rng.randrange(16), rgb("566058"))
    return t


def tile_roof(rng):
    """The underside of the tunnel roof. Solid; its lower edge faces the party."""
    t = Image(16, 16, rgb("3a423e"))
    t.rect(0, 0, 16, 2, rgb("262c29"))
    t.rect(0, 12, 16, 2, rgb("6e7a72"))     # the lip
    t.rect(0, 14, 16, 1, rgb("4a544e"))
    t.rect(0, 15, 16, 1, rgb("16121f"))
    for x in (3, 11):
        t.rect(x, 2, 1, 10, rgb("2e3532"))
    for _ in range(3):
        t.set(rng.randrange(16), rng.randrange(3, 11), rgb("4a544e"))
    return t


def tile_roof_lamp(rng):
    """The roof with a dead light set into it: a long fixture, its glass black."""
    t = tile_roof(rng)
    t.rect(2, 10, 12, 5, rgb("262c29"))
    t.rect(3, 11, 10, 3, rgb("08100c"))
    for x, y in ((4, 11), (5, 11), (11, 13)):
        t.set(x, y, rgb("3a5a4c"))
    return t


def tile_earth(rng):
    """Packed earth and rubble above the tunnel."""
    t = Image(16, 16, rgb("0e1210"))
    for _ in range(16):
        t.set(rng.randrange(16), rng.randrange(16), rgb("161c19"))
    for _ in range(3):
        x, y = rng.randrange(14), rng.randrange(14)
        t.rect(x, y, 2, 2, rgb("1c2420"))
    return t


def tile_track(rng):
    """The tunnel floor: a rail on its sleepers, over ballast."""
    t = Image(16, 16, rgb("252b28"))
    for x in (1, 9):                        # sleepers
        t.rect(x, 2, 6, 3, rgb("3a2a22"))
        t.rect(x, 2, 6, 1, rgb("5a4232"))
    t.rect(0, 0, 16, 2, rgb("6a7078"))      # the rail
    t.rect(0, 0, 16, 1, rgb("a8b0b8"))
    for _ in range(18):
        t.set(rng.randrange(16), rng.randrange(5, 16), rgb("343c38"))
    for _ in range(6):
        t.set(rng.randrange(16), rng.randrange(5, 16), rgb("1a1e1c"))
    return t


def tile_stairs(rng):
    """Steps going down to the right, into the dark. Background."""
    t = Image(16, 16)
    for i in range(4):
        x, y = i * 4, i * 4
        t.rect(x, y, 16 - x, 1, rgb("8a968c"))
        t.rect(x, y + 1, 16 - x, 3, rgb("4a524c"))
        t.rect(x, y + 1, 1, 3, rgb("2a302c"))
    return t


def tile_seats(rng):
    """Torn-out seating heaped into a barricade: frames, a bench, cushions."""
    t = Image(16, 16)
    frame, dark = rgb("6a7078"), rgb("2a2e34")
    t.rect(0, 4, 16, 12, rgb("1c2024"))
    t.rect(1, 3, 9, 5, rgb("6a3a34"))       # a cushion, faded red
    t.rect(1, 3, 9, 1, rgb("8a524a"))
    t.rect(7, 8, 8, 4, rgb("5a3430"))
    t.rect(7, 8, 8, 1, rgb("7a4a42"))
    for x in (2, 6, 12):
        t.rect(x, 8, 1, 8, frame)
    t.rect(0, 12, 16, 1, frame)
    t.rect(11, 1, 1, 7, frame)              # a seat back stood on end
    t.rect(11, 1, 4, 1, frame)
    t.rect(0, 15, 16, 1, dark)
    return t


# --------------------------------------------------------------------------
# The road north: open dirt between the burning belt and Cisguard, cratered,
# with dead trees and an abandoned gas station half way. The game tints it
# red with the light of the flashfires, so these are drawn in dull earth
# colours and let the tint do the rest.
# --------------------------------------------------------------------------

def tile_dirt(rng):
    """The road surface: packed dirt with ruts."""
    t = Image(16, 16, rgb("4a382c"))
    t.rect(0, 0, 16, 1, rgb("9a7a5a"))
    t.rect(0, 1, 16, 1, rgb("6a5240"))
    for y in (4, 9):                        # wheel ruts
        t.rect(0, y, 16, 1, rgb("3a2c22"))
    for _ in range(10):
        t.set(rng.randrange(16), rng.randrange(2, 16), rgb("5a4636"))
    for _ in range(4):
        t.set(rng.randrange(16), rng.randrange(2, 16), rgb("2e231b"))
    return t


def tile_dirt_deep(rng):
    t = Image(16, 16, rgb("2a1f18"))
    for _ in range(14):
        t.set(rng.randrange(16), rng.randrange(16), rgb("34271e"))
    for _ in range(3):
        x, y = rng.randrange(14), rng.randrange(14)
        t.rect(x, y, 2, 2, rgb("40322a"))   # stones
    return t


def tile_crater(rng):
    """The bottom of a crater: scorched dirt, ash, a few embers still in it."""
    t = Image(16, 16, rgb("261a14"))
    t.rect(0, 0, 16, 1, rgb("5a4a42"))
    for _ in range(12):
        t.set(rng.randrange(16), rng.randrange(1, 16), rgb("3a302c"))
    for _ in range(5):
        t.set(rng.randrange(16), rng.randrange(1, 5), rgb("6a625e"))  # ash
    for _ in range(3):
        t.set(rng.randrange(16), rng.randrange(1, 4), rgb("ff7a3a"))  # embers
    return t


def tile_rock(rng):
    """A boulder on the road. Solid."""
    t = Image(16, 16)
    ellipse(t, 7.5, 9, 8, 7.5, rgb("5a4a40"))
    ellipse(t, 6, 6, 4.5, 3.5, rgb("7a6656"))
    t.rect(0, 15, 16, 1, rgb("2a1f18"))
    for x, y in ((10, 5), (11, 6), (11, 7), (4, 11), (5, 12)):
        t.set(x, y, rgb("3a2e26"))
    return t


def tile_tree_trunk(rng):
    """A dead tree's trunk, burnt black."""
    t = Image(16, 16)
    t.rect(6, 0, 4, 16, rgb("2a1c16"))
    t.rect(6, 0, 1, 16, rgb("3e2a20"))
    t.rect(5, 13, 6, 3, rgb("2a1c16"))      # flaring at the root
    t.rect(10, 5, 3, 1, rgb("2a1c16"))      # a snapped branch
    return t


def tile_tree_top(rng):
    """The top of a dead tree: bare branches."""
    t = Image(16, 16)
    dark = rgb("2a1c16")
    t.rect(7, 6, 2, 10, dark)
    for x, y in ((6, 5), (5, 4), (4, 3), (3, 2), (2, 2), (9, 5), (10, 4), (11, 3),
                 (12, 2), (12, 1), (7, 3), (7, 2), (8, 1), (4, 8), (3, 7), (11, 8), (12, 7), (13, 7)):
        t.set(x, y, dark)
    for x in (5, 6):
        t.set(x, 9, dark)
    for x in (9, 10):
        t.set(x, 9, dark)
    return t


def tile_station_roof(rng):
    """The gas station's canopy: a flat roof with a faded stripe. Solid."""
    t = Image(16, 16)
    t.rect(0, 0, 16, 10, rgb("8a8478"))
    t.rect(0, 0, 16, 1, rgb("b8b0a0"))
    t.rect(0, 4, 16, 2, rgb("7a2a22"))      # the stripe
    t.rect(0, 9, 16, 1, rgb("4a4640"))
    t.rect(0, 10, 16, 1, rgb("16121f"))
    t.rect(rng.randrange(2, 12), 1, 3, 1, rgb("6a645a"))  # a stain
    return t


def tile_pillar(rng):
    t = Image(16, 16)
    t.rect(5, 0, 6, 16, rgb("6a645a"))
    t.rect(5, 0, 1, 16, rgb("8a8478"))
    t.rect(10, 0, 1, 16, rgb("3e3a34"))
    t.rect(6, rng.randrange(3, 12), 2, 1, rgb("4a4640"))  # a chip out of it
    return t


def tile_pump(rng):
    """A fuel pump, long dry: a box with a dead display and a hose."""
    t = Image(16, 16)
    t.rect(3, 1, 9, 15, rgb("7a3a30"))
    t.rect(3, 1, 9, 1, rgb("9a5a4a"))
    t.rect(4, 3, 7, 4, rgb("16121f"))       # display
    t.rect(5, 4, 2, 1, rgb("3a3438"))
    t.rect(4, 9, 7, 2, rgb("b8b0a0"))       # label band
    t.rect(12, 5, 2, 1, rgb("2a2628"))      # the hose
    t.rect(13, 6, 1, 7, rgb("2a2628"))
    t.rect(12, 12, 2, 2, rgb("4a4640"))
    t.rect(2, 15, 11, 1, rgb("3e3a34"))
    return t


def kiosk_wall(rng):
    t = Image(16, 16, rgb("5a4c40"))
    t.rect(0, 0, 16, 1, rgb("6e5e50"))
    t.rect(0, 15, 16, 1, rgb("3a3028"))
    for _ in range(2):  # cracks in the render
        x, y = rng.randrange(2, 13), rng.randrange(1, 8)
        for i in range(rng.randrange(3, 7)):
            t.set(x + (i % 2), y + i, rgb("3a3028"))
    return t


def tile_kiosk(rng):
    return kiosk_wall(rng)


def tile_kiosk_window(rng):
    t = kiosk_wall(rng)
    t.rect(1, 3, 14, 9, rgb("3a3028"))
    t.rect(2, 4, 12, 7, rgb("0a0808"))
    for x, y in ((2, 4), (3, 4), (2, 5), (12, 9), (13, 10), (13, 9), (9, 4)):
        t.set(x, y, rgb("8a8478"))          # what is left of the glass
    return t


def tile_kiosk_door(rng):
    """A doorway with no door. Stacks: the wall above it is the lintel."""
    t = kiosk_wall(rng)
    t.rect(3, 0, 10, 16, rgb("3a3028"))
    t.rect(4, 0, 8, 16, rgb("0a0808"))
    return t


def tile_sign(rng):
    """The station's sign: a board on a pole, its name long gone. A ring is
    all that is left of the mark."""
    t = Image(16, 16)
    t.rect(1, 2, 14, 11, rgb("8a8478"))
    t.rect(1, 2, 14, 1, rgb("b8b0a0"))
    t.rect(1, 12, 14, 1, rgb("4a4640"))
    ellipse(t, 7.5, 7, 3.5, 3.5, rgb("7a2a22"))
    ellipse(t, 7.5, 7, 1.6, 1.6, rgb("8a8478"))
    t.rect(7, 13, 2, 3, rgb("4a3a30"))
    return t


def tile_sign_pole(rng):
    t = Image(16, 16)
    t.rect(7, 0, 2, 16, rgb("4a3a30"))
    t.rect(7, 0, 1, 16, rgb("6a5444"))
    return t


TILES = [tile_street, tile_ground, tile_slab, tile_wall, tile_window,
         tile_broken_a, tile_broken_b, tile_cracked, tile_girder,
         tile_crate, tile_pole, tile_lamp_dead,
         tile_sand, tile_sand_deep, tile_tent, tile_tent_door, tile_canopy,
         tile_tent_dark, tile_lantern, tile_stall,
         tile_tunnel, tile_roof, tile_roof_lamp, tile_earth, tile_track,
         tile_stairs, tile_seats,
         tile_dirt, tile_dirt_deep, tile_crater, tile_rock, tile_tree_trunk, tile_tree_top,
         tile_station_roof, tile_pillar, tile_pump, tile_kiosk, tile_kiosk_window,
         tile_kiosk_door, tile_sign, tile_sign_pole]


# --------------------------------------------------------------------------
# The Molunis concourse. Not a ruin: a terminal that has been kept spotless
# for a thousand years. White stone, glass from floor to ceiling, light
# strips overhead. The posters, the banner with the red-bordered yellow
# circle and the runes nobody can read are from the chapter 3 notes; the
# ships climbing to the stars are Doug's brief. The glass tiles are mostly
# clear, so the red land outside (drawn by the game) shows through them.
# --------------------------------------------------------------------------

HALL_WHITE, HALL_LIT, HALL_SHADE, HALL_DEEP = rgb("d8d4c8"), rgb("f4f2ea"), rgb("a8a498"), rgb("7a7870")


def scrawl(t, rng, x, y, w, colour):
    """A line of writing nobody can read: glyphs three pixels wide and three
    high, each a few strokes."""
    for gx in range(x, x + w - 2, 4):
        for px, py in ((0, 0), (1, 0), (2, 0), (0, 1), (2, 1), (0, 2), (1, 2), (2, 2), (1, 1)):
            if rng.random() < 0.5:
                t.set(gx + px, y + py, colour)


def tile_hall_floor(rng):
    """Polished white stone, bright enough to show the ceiling lights."""
    t = Image(16, 16, HALL_WHITE)
    t.rect(0, 0, 16, 1, rgb("ffffff"))
    t.rect(0, 1, 16, 1, HALL_LIT)
    t.rect(0, 15, 16, 1, HALL_SHADE)
    t.rect(15, 2, 1, 14, HALL_SHADE)              # the joint between slabs
    for x, y, n in ((2, 5, 5), (9, 9, 4)):        # the sheen
        for i in range(n):
            t.set(x + i, y - i // 2, HALL_LIT)
    return t


def tile_hall_base(rng):
    t = Image(16, 16, HALL_SHADE)
    t.rect(0, 0, 16, 1, HALL_DEEP)
    t.rect(7, 1, 1, 15, HALL_DEEP)
    return t


def tile_hall_ceiling(rng):
    t = Image(16, 16, HALL_WHITE)
    t.rect(0, 14, 16, 1, HALL_SHADE)
    t.rect(0, 15, 16, 1, HALL_DEEP)
    t.rect(0, 0, 1, 14, HALL_SHADE)
    return t


def tile_hall_light(rng):
    """A ceiling panel with a light strip let into its underside. Still lit."""
    t = tile_hall_ceiling(rng)
    t.rect(2, 12, 12, 2, rgb("d8f8ff"))
    t.rect(2, 14, 12, 2, rgb("ffffff"))
    return t


def tile_glass(rng):
    """A pane of the outer wall: clear, with the faintest tint and a glint."""
    t = Image(16, 16, rgb("a8d8e8", 10))
    for i in range(3):
        t.set(4 + i, 9 - i, rgb("ffffff", 34))
    return t


def tile_mullion(rng):
    """Glass, with the white upright that holds two panes."""
    t = tile_glass(rng)
    t.rect(6, 0, 4, 16, HALL_WHITE)
    t.rect(6, 0, 1, 16, HALL_LIT)
    t.rect(9, 0, 1, 16, HALL_SHADE)
    return t


def tile_transom(rng):
    """Glass, with the rail that crosses the panes."""
    t = tile_glass(rng)
    t.rect(0, 6, 16, 3, HALL_WHITE)
    t.rect(0, 6, 16, 1, HALL_LIT)
    t.rect(0, 8, 16, 1, HALL_SHADE)
    return t


def tile_hall_wall(rng):
    """A stretch of white wall between the windows."""
    t = Image(16, 16, HALL_WHITE)
    t.rect(0, 0, 1, 16, HALL_LIT)
    t.rect(15, 0, 1, 16, HALL_SHADE)
    return t


def poster(rng, draw):
    """A poster 16x32 on the white wall, as its top and bottom tiles. `draw`
    paints the picture on a 12x20 image; a block of runes goes under it."""
    full = Image(16, 32, HALL_WHITE)
    full.rect(0, 0, 1, 32, HALL_LIT)
    full.rect(15, 0, 1, 32, HALL_SHADE)
    full.rect(1, 2, 14, 28, rgb("2a2622"))        # the frame
    art = Image(12, 20)
    draw(art, rng)
    full.blit(art, 2, 3)
    full.rect(2, 23, 12, 6, rgb("e8e0c8"))
    scrawl(full, rng, 3, 24, 11, rgb("3a3a52"))
    full.rect(3, 28, 7, 1, rgb("9a2a22"))
    top, bottom = Image(16, 16), Image(16, 16)
    for y in range(16):
        for x in range(16):
            top.set(x, y, full.get(x, y))
            bottom.set(x, y, full.get(x, y + 16))
    return top, bottom


def art_ascent(art, rng):
    """One ship climbing out of a red world toward the stars, on a column of fire."""
    art.rect(0, 0, 12, 20, rgb("0a1030"))
    for _ in range(9):
        art.set(rng.randrange(12), rng.randrange(11), rgb("ffffff"))
    ellipse(art, 5.5, 23, 9, 6, rgb("a83a24"))                # the world it leaves
    for y in range(8, 18):                                    # the fire under it
        art.set(5, y, rgb("ffd060"))
        art.set(6, y, rgb("ff8a2a") if y > 10 else rgb("ffd060"))
    for x, y in ((5, 2), (6, 2), (5, 3), (6, 3), (5, 4), (6, 4), (5, 5), (6, 5), (5, 6), (6, 6), (4, 6), (7, 6), (4, 7), (7, 7)):
        art.set(x, y, rgb("e8ecf4"))
    art.set(5, 1, rgb("e8ecf4"))
    art.set(6, 4, rgb("5ad8ff"))


def art_fleet(art, rng):
    """Long, sleek ships rising together against the stars, with an eye
    watching from behind them (chapter 3 notes, the hallway posters)."""
    art.rect(0, 0, 12, 20, rgb("101028"))
    for _ in range(10):
        art.set(rng.randrange(12), rng.randrange(20), rgb("c8d0ff"))
    ellipse(art, 5.5, 4, 4.5, 2.5, rgb("e8d890"))             # the eye
    ellipse(art, 5.5, 4, 1.6, 1.6, rgb("16121f"))
    for x0, y0 in ((1, 16), (5, 13), (8, 17)):                # three ships, nose up and to the right
        for i in range(5):
            art.set(x0 + i // 2, y0 - i, rgb("e8ecf4"))
        art.set(x0 - 1, y0 + 1, rgb("ff8a2a"))
        art.set(x0 - 1, y0 + 2, rgb("ffd060"))


def tile_poster_ascent_top(rng): return poster(rng, art_ascent)[0]
def tile_poster_ascent_bottom(rng): return poster(rng, art_ascent)[1]
def tile_poster_fleet_top(rng): return poster(rng, art_fleet)[0]
def tile_poster_fleet_bottom(rng): return poster(rng, art_fleet)[1]


def banner(rng, bottom, wall=None):
    """A banner hung from the ceiling in front of the glass (or of `wall`):
    blue, with the red-bordered yellow circle, and runes along its top and
    bottom."""
    wall = wall or tile_glass
    t = wall(rng)
    t.rect(2, 0, 12, 16, rgb("24409a"))
    t.rect(2, 0, 1, 16, rgb("3a5ac0"))
    t.rect(13, 0, 1, 16, rgb("182c6a"))
    if not bottom:
        t.rect(2, 0, 12, 1, HALL_DEEP)                        # the rail it hangs from
        scrawl(t, rng, 3, 2, 11, rgb("c8d0ff"))
        ellipse(t, 7.5, 15.5, 4.6, 4.6, rgb("c8322c"))
        ellipse(t, 7.5, 15.5, 3.2, 3.2, rgb("ffd040"))
    else:
        ellipse(t, 7.5, -0.5, 4.6, 4.6, rgb("c8322c"))
        ellipse(t, 7.5, -0.5, 3.2, 3.2, rgb("ffd040"))
        scrawl(t, rng, 3, 7, 11, rgb("c8d0ff"))
        for x in range(2, 14):                                # a swallow-tailed end
            cut = 3 - abs(x - 7.5) // 2
            for y in range(16 - int(cut), 16):
                t.set(x, y, wall(rng).get(x, y))
    return t


def tile_banner_top(rng): return banner(rng, False)
def tile_banner_bottom(rng): return banner(rng, True)


def hall_sign(rng, right):
    """Half of a sign hung from the ceiling: a dark board two tiles wide,
    lit runes on it and an arrow at its right end."""
    t = tile_glass(rng)
    t.rect(7 if not right else 8, 0, 1, 4, HALL_DEEP)         # a hanger
    t.rect(0 if right else 1, 4, 15, 9, rgb("1a2030"))
    t.rect(0 if right else 1, 4, 15, 1, rgb("3a4660"))
    scrawl(t, rng, 2, 6, 10 if right else 13, rgb("7ae8ff"))
    scrawl(t, rng, 2, 10, 7 if right else 13, rgb("5a90b0"))
    if right:
        for i in range(3):
            t.rect(10 + i, 6 + i, 1, 5 - 2 * i, rgb("ffd040"))
    return t


def tile_hall_sign_left(rng): return hall_sign(rng, False)
def tile_hall_sign_right(rng): return hall_sign(rng, True)


def tile_hall_block(rng):
    """A block of the same white stone: plinths, steps and counters."""
    t = Image(16, 16, HALL_WHITE)
    t.rect(0, 0, 16, 1, rgb("ffffff"))
    t.rect(0, 0, 1, 16, HALL_LIT)
    t.rect(15, 0, 1, 16, HALL_SHADE)
    t.rect(0, 15, 16, 1, HALL_SHADE)
    t.rect(3, 4, 10, 1, HALL_LIT)
    return t


def tile_glass_ledge(rng):
    """A walkway of thick glass on a steel edge. Solid."""
    t = Image(16, 16)
    t.rect(0, 0, 16, 6, rgb("a8d8e8", 120))
    t.rect(0, 0, 16, 1, rgb("ffffff"))
    t.rect(0, 1, 16, 1, rgb("d8f8ff", 200))
    t.rect(0, 5, 16, 1, rgb("5a7078"))
    t.rect(0, 6, 16, 1, rgb("2a3a40"))
    t.set(4, 3, rgb("ffffff", 160))
    t.set(11, 2, rgb("ffffff", 160))
    return t


def tile_hall_bench(rng):
    """Metal furniture: a bench of brushed steel. Solid, like a crate."""
    t = Image(16, 16)
    t.rect(0, 5, 16, 4, rgb("9aa0aa"))
    t.rect(0, 5, 16, 1, rgb("d8dce4"))
    t.rect(0, 8, 16, 1, rgb("5a606a"))
    for x in (1, 13):
        t.rect(x, 9, 2, 7, rgb("6a707a"))
        t.rect(x, 9, 1, 7, rgb("8a909a"))
    t.rect(0, 0, 2, 5, rgb("7a808a"))                         # an arm rest
    return t


def tile_shutter(rng):
    """One of the closed gates along the inner wall: heavy horizontal plates
    (chapter 3 notes)."""
    t = Image(16, 16, rgb("6a707a"))
    for y in (0, 4, 8, 12):
        t.rect(0, y, 16, 1, rgb("9aa0aa"))
        t.rect(0, y + 3, 16, 1, rgb("3a4048"))
    t.rect(0, 0, 1, 16, rgb("3a4048"))
    return t


def tile_panel(rng):
    """The panel beside a gate that asks for a crystal nobody has."""
    t = tile_hall_wall(rng)
    t.rect(5, 4, 6, 9, rgb("1a2030"))
    t.rect(6, 5, 4, 3, rgb("7ae8ff"))
    t.set(7, 10, rgb("ff5a3c"))
    return t


# The surface of Molunis, where a drone patrol catches the hauler: red sand,
# rock, and the stumps of building work that stopped. Nothing grows.

def tile_red_sand(rng):
    t = Image(16, 16, rgb("a03c26"))
    t.rect(0, 0, 16, 1, rgb("c85a38"))
    t.rect(0, 1, 16, 1, rgb("b04a2e"))
    for _ in range(10):
        t.set(rng.randrange(16), rng.randrange(2, 16), rgb("8a3220"))
    for x0, y, n in ((2, 6, 5), (9, 11, 4)):                  # wind ripples
        t.rect(x0, y, n, 1, rgb("b85034"))
    return t


def tile_red_sand_deep(rng):
    t = Image(16, 16, rgb("7a2a1c"))
    for _ in range(12):
        t.set(rng.randrange(16), rng.randrange(16), rgb("5e2016"))
    return t


def tile_red_rock(rng):
    """A block of dark red rock. Solid: cover, and a step up."""
    t = Image(16, 16, rgb("5e2218"))
    t.rect(0, 0, 16, 2, rgb("8a3a28"))
    t.rect(0, 0, 2, 16, rgb("74301f"))
    t.rect(14, 2, 2, 14, rgb("3e140e"))
    t.rect(2, 14, 12, 2, rgb("3e140e"))
    for x, y, n in ((4, 5, 4), (8, 9, 5), (3, 11, 3)):        # cracks
        t.rect(x, y, n, 1, rgb("3e140e"))
    return t


def tile_strut(rng):
    """A steel upright left standing where something was going to be built."""
    t = Image(16, 16)
    t.rect(6, 0, 4, 16, rgb("6a707a"))
    t.rect(6, 0, 1, 16, rgb("9aa0aa"))
    t.rect(9, 0, 1, 16, rgb("3a4048"))
    t.rect(3, 7, 10, 2, rgb("7a4a34"))                        # a rusted tie
    return t


# The laboratory on Molunis: a dark panelled room of growing vats, some of
# them burst from the inside. Invented for the game (Doug's brief: an indoor
# laboratory full of shambling things like Squishy).

LAB_BASE, LAB_SEAM, LAB_EDGE = rgb("2a3238"), rgb("1c2226"), rgb("38444c")
VAT_FRAME, VAT_FRAME_LIT, VAT_FRAME_DARK = rgb("6a707a"), rgb("9aa0aa"), rgb("3a4048")


def tile_lab_wall(rng):
    t = Image(16, 16, LAB_BASE)
    t.rect(0, 0, 16, 1, LAB_EDGE)
    t.rect(0, 15, 16, 1, LAB_SEAM)
    t.rect(15, 0, 1, 16, LAB_SEAM)
    for x in (3, 11):                                         # rivets
        t.set(x, 3, LAB_EDGE)
        t.set(x, 12, LAB_SEAM)
    return t


def vat(rng, bottom, broken):
    """Half of a growing vat against the wall: a glass tube two tiles tall
    with a metal cap and base. Whole ones are full of green fluid with
    something dim hanging in it. Broken ones are dark and jagged."""
    t = tile_lab_wall(rng)
    fluid, fluid_lit, shape = rgb("2e6a4a"), rgb("4a9a6a"), rgb("183a2a")
    t.rect(3, 0, 10, 16, rgb("0c1210") if broken else fluid)
    if not broken:
        t.rect(4, 0, 1, 16, fluid_lit)                        # the glass catching light
        if bottom:
            t.rect(6, 0, 4, 9, shape)                         # a body
            t.rect(5, 1, 1, 6, shape)
            t.rect(10, 1, 1, 6, shape)
            t.rect(6, 9, 1, 3, shape)
            t.rect(9, 9, 1, 3, shape)
        else:
            t.rect(6, 9, 4, 4, shape)                         # its head
            t.rect(7, 13, 2, 3, shape)
            for x, y in ((11, 6), (10, 3), (11, 11)):         # bubbles
                t.set(x, y, fluid_lit)
    else:
        glass = rgb("7ab89a")
        if bottom:
            for x, h in ((3, 6), (4, 3), (5, 1), (10, 2), (11, 4), (12, 7)):   # what is left of the glass
                t.rect(x, 13 - h, 1, h, glass)
            t.rect(5, 11, 6, 2, fluid)                        # the dregs
        else:
            for x, h in ((3, 5), (4, 2), (11, 1), (12, 4)):
                t.rect(x, 3, 1, h, glass)
    t.rect(2, 0, 1, 16, VAT_FRAME_DARK)
    t.rect(13, 0, 1, 16, VAT_FRAME_DARK)
    if bottom:
        t.rect(1, 13, 14, 3, VAT_FRAME)
        t.rect(1, 13, 14, 1, VAT_FRAME_LIT)
        t.set(4, 14, rgb("ff5a3c") if broken else rgb("7ae8ff"))  # its light
    else:
        t.rect(1, 0, 14, 3, VAT_FRAME)
        t.rect(1, 0, 14, 1, VAT_FRAME_LIT)
        t.rect(1, 2, 14, 1, VAT_FRAME_DARK)
    return t


def tile_vat_top(rng): return vat(rng, False, False)
def tile_vat_bottom(rng): return vat(rng, True, False)
def tile_vat_broken_top(rng): return vat(rng, False, True)
def tile_vat_broken_bottom(rng): return vat(rng, True, True)


def tile_lab_table(rng):
    """A steel table, stained. Solid: it can be stood on."""
    t = Image(16, 16)
    t.rect(0, 0, 16, 4, VAT_FRAME)
    t.rect(0, 0, 16, 1, VAT_FRAME_LIT)
    t.rect(0, 3, 16, 1, VAT_FRAME_DARK)
    t.rect(5, 1, 5, 2, rgb("6a2a2a"))                         # the stain
    t.rect(9, 2, 3, 1, rgb("6a2a2a"))
    for x in (1, 13):
        t.rect(x, 4, 2, 12, VAT_FRAME_DARK)
    t.rect(3, 9, 10, 1, VAT_FRAME_DARK)
    return t


def tile_lab_shelf(rng):
    """Shelves of jars on the wall."""
    t = tile_lab_wall(rng)
    for y in (6, 13):
        t.rect(1, y, 14, 1, VAT_FRAME)
    jars = ((2, rgb("4a9a6a")), (6, rgb("c8a040")), (10, rgb("8a3a3a")), (13, rgb("4a9a6a")))
    for i, (x, c) in enumerate(jars):
        y = 6 if i % 2 == 0 else 13
        t.rect(x, y - 4, 2, 4, c)
        t.rect(x, y - 5, 2, 1, VAT_FRAME_LIT)
    t.rect(4, 10, 3, 3, rgb("c8c4b8"))                        # something in a dish
    return t


TILES += [tile_hall_floor, tile_hall_base, tile_hall_ceiling, tile_hall_light,
          tile_glass, tile_mullion, tile_transom, tile_hall_wall,
          tile_poster_ascent_top, tile_poster_ascent_bottom, tile_poster_fleet_top, tile_poster_fleet_bottom,
          tile_banner_top, tile_banner_bottom, tile_hall_sign_left, tile_hall_sign_right,
          tile_hall_block, tile_glass_ledge, tile_hall_bench, tile_shutter, tile_panel,
          tile_red_sand, tile_red_sand_deep, tile_red_rock, tile_strut,
          tile_lab_wall, tile_vat_top, tile_vat_bottom, tile_vat_broken_top, tile_vat_broken_bottom,
          tile_lab_table, tile_lab_shelf]


# --------------------------------------------------------------------------
# Cisguard: the Scapers' facility. Dark, ruined and high-tech (Doug's
# brief): screens that flicker, broken glass, cables everywhere, and at the
# end a room of people in tanks stacked up the walls.
# --------------------------------------------------------------------------

FAC_WALL, FAC_SEAM, FAC_EDGE = rgb("14181e"), rgb("0a0c10"), rgb("222a32")
FAC_METAL, FAC_METAL_LIT, FAC_METAL_DARK = rgb("3a424c"), rgb("5a6470"), rgb("20262c")
CABLE_A, CABLE_B, CABLE_C = rgb("0a0a0c"), rgb("5a2a22"), rgb("2a4a5a")


def tile_fac_wall(rng):
    t = Image(16, 16, FAC_WALL)
    t.rect(0, 0, 16, 1, FAC_EDGE)
    t.rect(0, 15, 16, 1, FAC_SEAM)
    t.rect(0, 0, 1, 16, FAC_SEAM)
    t.rect(4, 7, 8, 1, FAC_SEAM)
    return t


def tile_fac_floor(rng):
    t = Image(16, 16, FAC_METAL)
    t.rect(0, 0, 16, 1, FAC_METAL_LIT)
    t.rect(0, 15, 16, 1, FAC_METAL_DARK)
    t.rect(15, 1, 1, 15, FAC_METAL_DARK)
    for x in range(2, 14, 4):                                 # grating
        t.rect(x, 4, 2, 8, FAC_METAL_DARK)
    return t


def tile_fac_base(rng):
    t = Image(16, 16, FAC_METAL_DARK)
    t.rect(0, 0, 16, 1, FAC_SEAM)
    t.rect(7, 1, 1, 15, FAC_SEAM)
    return t


def tile_fac_ceiling(rng):
    t = Image(16, 16, FAC_METAL_DARK)
    t.rect(0, 13, 16, 2, FAC_METAL)
    t.rect(0, 15, 16, 1, FAC_SEAM)
    t.rect(0, 0, 1, 13, FAC_SEAM)
    return t


def tile_fac_block(rng):
    """The casing of a dead machine. Solid: cover, and a step up."""
    t = Image(16, 16, FAC_METAL)
    t.rect(0, 0, 16, 1, FAC_METAL_LIT)
    t.rect(0, 0, 1, 16, FAC_METAL_LIT)
    t.rect(15, 0, 1, 16, FAC_METAL_DARK)
    t.rect(0, 15, 16, 1, FAC_METAL_DARK)
    t.rect(3, 3, 10, 5, FAC_SEAM)                             # a vent
    for y in (4, 6):
        t.rect(4, y, 8, 1, FAC_METAL_DARK)
    t.set(12, 11, rgb("ff5a3c"))
    t.set(4, 11, FAC_METAL_DARK)
    return t


def screen(rng, kind):
    """A screen on the wall: lit with rows of text, full of static, or dead
    and cracked."""
    t = tile_fac_wall(rng)
    t.rect(1, 2, 14, 11, FAC_METAL_DARK)
    if kind == "on":
        t.rect(2, 3, 12, 9, rgb("0c2a2a"))
        for y, n in ((4, 8), (6, 5), (8, 9), (10, 3)):
            t.rect(3, y, n, 1, rgb("4ad8c8"))
        t.set(12, 10, rgb("e8fbff"))
    elif kind == "static":
        t.rect(2, 3, 12, 9, rgb("1a2226"))
        for _ in range(34):
            t.set(rng.randrange(2, 14), rng.randrange(3, 12), rng.choice((rgb("8a9aa0"), rgb("4a5a60"), rgb("d8e8ea"))))
        t.rect(2, 7, 12, 1, rgb("4ad8c8"))
    else:
        t.rect(2, 3, 12, 9, rgb("06080a"))
        for x, y in ((5, 4), (6, 5), (7, 6), (8, 7), (7, 8), (9, 8), (10, 9), (6, 7), (5, 8)):  # the crack
            t.set(x, y, rgb("3a4a52"))
    return t


def tile_screen_on(rng): return screen(rng, "on")
def tile_screen_static(rng): return screen(rng, "static")
def tile_screen_dead(rng): return screen(rng, "dead")


def tile_glass_broken(rng):
    """A window in the wall with most of its glass gone."""
    t = tile_fac_wall(rng)
    t.rect(1, 1, 14, 14, rgb("05070a"))
    glass, edge = rgb("3a6a72"), rgb("7ab8c0")
    for x, h in ((1, 7), (2, 5), (3, 2), (11, 3), (12, 6), (13, 9), (14, 10)):
        t.rect(x, 15 - h, 1, h, glass)
        t.set(x, 15 - h, edge)
    for x, h in ((1, 4), (2, 2), (13, 3), (14, 5)):
        t.rect(x, 1, 1, h, glass)
    t.rect(0, 0, 16, 1, FAC_METAL)
    t.rect(0, 15, 16, 1, FAC_METAL)
    return t


def tile_shards(rng):
    """Broken glass on the floor."""
    t = Image(16, 16)
    for x, y in ((2, 15), (3, 14), (3, 15), (7, 15), (8, 15), (8, 14), (9, 13), (12, 15), (13, 15), (13, 14), (5, 15)):
        t.set(x, y, rgb("7ab8c0") if (x + y) % 3 else rgb("d8f4f8"))
    return t


def cables(rng, floor):
    """Cables: hanging in loops from above, or lying in a heap below."""
    t = Image(16, 16)
    if floor:
        for x in range(16):
            t.set(x, 15 - (1 if x % 5 in (1, 2) else 0), CABLE_A)
            t.set(x, 14 - (x * 7 % 3), CABLE_B if x % 2 else CABLE_C)
        t.rect(5, 12, 3, 1, CABLE_A)
        t.rect(10, 11, 4, 1, CABLE_C)
        t.set(13, 10, rgb("7ae8ff"))                          # a live end
    else:
        for x0, drop, c in ((1, 9, CABLE_A), (5, 14, CABLE_B), (9, 6, CABLE_C), (12, 11, CABLE_A)):
            t.rect(x0, 0, 1, drop, c)
            t.set(x0 + 1, drop - 1, c)
            t.set(x0 + 2, drop - 2, c)
            t.rect(x0 + 3, 0, 1, drop - 2, c)
        t.set(6, 14, rgb("7ae8ff"))
    return t


def tile_cable_hang(rng): return cables(rng, False)
def tile_cable_floor(rng): return cables(rng, True)


def pod(rng, bottom):
    """Half of a tank with someone in it: thin, grey, cabled at the head.
    They stack up the walls of the last room."""
    t = Image(16, 16, FAC_SEAM)
    fluid, lit, skin, shade = rgb("12303a"), rgb("2a6a7a"), rgb("8a9088"), rgb("5a625c")
    t.rect(2, 0, 12, 16, fluid)
    t.rect(3, 0, 1, 16, lit)
    if bottom:
        t.rect(7, 0, 3, 5, skin)                              # hips
        t.rect(7, 5, 1, 8, skin)                              # legs, like sticks
        t.rect(9, 5, 1, 8, skin)
        t.rect(8, 1, 1, 3, shade)
        t.rect(1, 13, 14, 3, FAC_METAL)
        t.rect(1, 13, 14, 1, FAC_METAL_LIT)
        t.set(4, 14, rgb("4ad8c8"))
    else:
        t.rect(1, 0, 14, 3, FAC_METAL)
        t.rect(1, 2, 14, 1, FAC_METAL_DARK)
        t.rect(7, 5, 3, 3, skin)                              # head
        t.set(8, 6, shade)
        t.rect(8, 3, 1, 2, CABLE_A)                           # the cable into it
        t.rect(8, 8, 1, 1, skin)
        t.rect(6, 9, 5, 7, skin)                              # ribs
        for y in (10, 12, 14):
            t.rect(7, y, 3, 1, shade)
        t.rect(5, 9, 1, 7, skin)                              # arms
        t.rect(11, 9, 1, 7, skin)
    t.rect(1, 0, 1, 16, FAC_METAL_DARK)
    t.rect(14, 0, 1, 16, FAC_METAL_DARK)
    return t


def tile_pod_top(rng): return pod(rng, False)
def tile_pod_bottom(rng): return pod(rng, True)


def tile_terminal(rng):
    """The one working terminal: a desk with a lit screen."""
    t = Image(16, 16)
    t.rect(2, 1, 12, 9, FAC_METAL)
    t.rect(2, 1, 12, 1, FAC_METAL_LIT)
    t.rect(3, 2, 10, 7, rgb("0c2a2a"))
    for y, n in ((3, 6), (5, 8), (7, 2)):
        t.rect(4, y, n, 1, rgb("7af0e0"))
    t.rect(6, 7, 1, 1, rgb("e8fbff"))                         # the cursor
    t.rect(6, 10, 4, 2, FAC_METAL_DARK)
    t.rect(1, 12, 14, 2, FAC_METAL)                           # the keys
    t.rect(1, 12, 14, 1, FAC_METAL_LIT)
    t.rect(3, 14, 2, 2, FAC_METAL_DARK)
    t.rect(11, 14, 2, 2, FAC_METAL_DARK)
    return t


TILES += [tile_fac_wall, tile_fac_floor, tile_fac_base, tile_fac_ceiling, tile_fac_block,
          tile_screen_on, tile_screen_static, tile_screen_dead, tile_glass_broken, tile_shards,
          tile_cable_hang, tile_cable_floor, tile_pod_top, tile_pod_bottom, tile_terminal]


# The spaceport on Molunis: a landing pad at the end of a field of
# scaffolding and gun towers. Invented for the game (Doug's brief). All
# metal, like everything else out there.

SCAF_POLE, SCAF_POLE_DARK = rgb("7a4a34"), rgb("5a3a26")
SCAF_PLANK, SCAF_PLANK_LIT, SCAF_PLANK_DARK = rgb("8a8c92"), rgb("b4b6bc"), rgb("54565e")
TOWER_STEEL, TOWER_STEEL_LIT, TOWER_STEEL_DARK = rgb("4a4e5c"), rgb("7a8092"), rgb("2a2c36")


def scaffold_frame(t):
    """Two rusted poles and the bracing between them, from row 4 down."""
    t.rect(1, 4, 2, 12, SCAF_POLE)
    t.rect(13, 4, 2, 12, SCAF_POLE)
    t.rect(1, 4, 1, 12, rgb("9a6a4a"))
    for i in range(10):
        t.set(3 + i, 5 + i, SCAF_POLE_DARK)
        t.set(12 - i, 5 + i, SCAF_POLE_DARK)


def tile_scaffold_deck(rng):
    """Scaffolding with steel decking on top. Solid: it is stood on, climbed
    over, and hidden under."""
    t = Image(16, 16)
    scaffold_frame(t)
    t.rect(0, 0, 16, 4, SCAF_PLANK)
    t.rect(0, 0, 16, 1, SCAF_PLANK_LIT)
    t.rect(0, 3, 16, 1, SCAF_PLANK_DARK)
    for x in (0, 8):
        t.rect(x, 1, 1, 2, SCAF_PLANK_DARK)                   # where two decks meet
    return t


def tile_scaffold_pole(rng):
    """The frame under a deck, down to the sand. Not solid."""
    t = Image(16, 16)
    scaffold_frame(t)
    t.rect(1, 0, 2, 4, SCAF_POLE)
    t.rect(13, 0, 2, 4, SCAF_POLE)
    t.rect(1, 0, 1, 4, rgb("9a6a4a"))
    t.rect(3, 2, 10, 1, SCAF_POLE_DARK)                       # a tie
    return t


def tile_tower(rng):
    """The trunk of a gun tower: heavier steel than the scaffolding."""
    t = Image(16, 16)
    for x in (2, 11):
        t.rect(x, 0, 3, 16, TOWER_STEEL)
        t.rect(x, 0, 1, 16, TOWER_STEEL_LIT)
        t.rect(x + 2, 0, 1, 16, TOWER_STEEL_DARK)
    for i in range(6):
        t.rect(5 + i, 2 + i * 2, 1, 2, TOWER_STEEL_DARK)
        t.rect(10 - i, 2 + i * 2, 1, 2, TOWER_STEEL_DARK)
    t.rect(2, 0, 12, 2, TOWER_STEEL)
    t.rect(2, 0, 12, 1, TOWER_STEEL_LIT)
    return t


def tile_tower_top(rng):
    """The platform a tower's gun sits on: armour plate with a warning stripe. Solid."""
    t = Image(16, 16)
    t.rect(0, 0, 16, 9, TOWER_STEEL)
    t.rect(0, 0, 16, 1, TOWER_STEEL_LIT)
    t.rect(0, 8, 16, 1, TOWER_STEEL_DARK)
    for x in range(16):
        t.rect(x, 3, 1, 3, rgb("d8a020") if (x // 3) % 2 == 0 else rgb("16121f"))
    t.rect(2, 9, 3, 7, TOWER_STEEL)                           # down into the trunk
    t.rect(11, 9, 3, 7, TOWER_STEEL)
    t.rect(2, 9, 1, 7, TOWER_STEEL_LIT)
    t.rect(11, 9, 1, 7, TOWER_STEEL_LIT)
    t.rect(5, 9, 6, 2, TOWER_STEEL_DARK)
    return t


def tile_pad(rng):
    """The landing pad: plates under a skin of red dust. Solid ground."""
    t = Image(16, 16, rgb("5c5650"))
    t.rect(0, 0, 16, 2, rgb("7c746a"))
    t.rect(0, 2, 16, 1, rgb("3c3834"))
    t.rect(7, 3, 1, 13, rgb("46423c"))                        # a seam
    for _ in range(14):
        t.set(rng.randrange(16), 3 + rng.randrange(13), rgb("7a3a2a"))
    t.rect(1, 0, 5, 1, rgb("d8a020"))                         # a marking, mostly worn off
    return t


def tile_beacon_mast(rng):
    """The mast on the roof of the tower at the ancient port."""
    t = Image(16, 16)
    t.rect(7, 0, 2, 16, TOWER_STEEL)
    t.rect(7, 0, 1, 16, TOWER_STEEL_LIT)
    t.rect(4, 5, 8, 1, TOWER_STEEL_DARK)
    t.rect(5, 12, 6, 1, TOWER_STEEL_DARK)
    return t


def tile_beacon_lamp(rng):
    """The top of the mast: a dish, and the lamp over it."""
    t = Image(16, 16)
    t.rect(7, 9, 2, 7, TOWER_STEEL)
    t.rect(7, 9, 1, 7, TOWER_STEEL_LIT)
    t.rect(2, 8, 12, 2, TOWER_STEEL)
    t.rect(1, 6, 2, 3, TOWER_STEEL_LIT)
    t.rect(13, 6, 2, 3, TOWER_STEEL_LIT)
    t.rect(5, 2, 6, 6, rgb("16121f"))
    t.rect(6, 3, 4, 4, rgb("ff9a2a"))
    t.rect(7, 3, 2, 2, rgb("ffe27a"))
    return t


TILES += [tile_scaffold_deck, tile_scaffold_pole, tile_tower, tile_tower_top,
          tile_pad, tile_beacon_mast, tile_beacon_lamp]


def tile_sheet():
    rng = random.Random(2346)  # fixed seed so regenerated art is stable
    sheet = Image(16 * len(TILES), 16)
    for i, fn in enumerate(TILES):
        sheet.blit(fn(rng), i * 16, 0)
    return sheet


# --------------------------------------------------------------------------
# Overworld. Top-down, 16x16 tiles. Order is part of the contract with
# src/overworld.js (tile id = column + 1).
# --------------------------------------------------------------------------

def ow_sand(rng):
    t = Image(16, 16, rgb("1d2a28"))
    for _ in range(10):
        t.set(rng.randrange(16), rng.randrange(16), rgb("26352f"))
    for _ in range(6):
        t.set(rng.randrange(16), rng.randrange(16), rgb("172220"))
    return t


def ow_sand_b(rng):
    t = ow_sand(rng)
    for x0, y, n in ((2, 4, 6), (8, 9, 6), (1, 13, 5)):  # dune ripples
        t.rect(x0, y, n, 1, rgb("2c3d36"))
        t.set(x0 + n, y + 1, rgb("2c3d36"))
    return t


def ow_road(rng):
    """Old paving. No lane markings, so one tile works in either direction."""
    t = Image(16, 16, rgb("2b3536"))
    t.rect(0, 0, 16, 1, rgb("364243"))
    t.rect(0, 0, 1, 16, rgb("364243"))
    for x, y in ((4, 3), (5, 4), (5, 5), (6, 6), (11, 9), (11, 10), (10, 11), (12, 12), (3, 12)):
        t.set(x, y, rgb("1a2222"))
    for _ in range(5):
        t.set(rng.randrange(16), rng.randrange(16), rgb("3c4a48"))
    return t


def ow_ruin(rng, kind):
    """One low building of a ruined block, seen from above and a little in
    front: its roof, then its front wall underneath, then the shadow it
    throws. A block of these reads as a row of low ruins.
      'roof'    the roof is still on, cracked, with a hole in it
      'caved'   the roof has gone in: walls round a dark floor full of rubble
      'stub'    half the building is down, and what is left is lower"""
    roof, lit, shade, wall, dark, floor = rgb("52665e"), rgb("8fb8a0"), rgb("2c3a36"), rgb("3a4a46"), rgb("0c1211"), rgb("141c1a")
    t = Image(16, 16, floor)
    top = 4 if kind == "stub" else 0
    t.rect(0, top, 15, 11 - top, roof)                 # the roof
    t.rect(0, top, 15, 1, lit)                         # its parapet, catching the light
    t.rect(0, top, 1, 11 - top, lit)
    t.rect(14, top + 1, 1, 10 - top, shade)
    t.rect(1, 10, 14, 1, shade)
    if kind == "roof":
        for x, y in ((4, 3), (5, 4), (6, 4), (7, 5), (10, 7), (11, 7), (11, 8)):   # cracks
            t.set(x, y, shade)
        t.rect(9, 2, 3, 3, dark)                       # a hole
        t.set(9, 2, shade)
    elif kind == "caved":
        t.rect(2, 2, 11, 8, dark)                      # open to the sky
        t.rect(2, 2, 11, 1, rgb("060a0a"))
        for x, y in ((3, 4), (5, 7), (6, 5), (8, 8), (9, 4), (11, 6), (4, 8), (10, 8)):
            t.set(x, y, rgb("5c6e66"))                 # what fell in
        t.rect(6, 6, 3, 2, wall)
        t.rect(6, 0, 4, 2, dark)                       # a bite out of the back wall
    else:
        for x, h in ((1, 2), (2, 3), (5, 1), (6, 2), (9, 3), (10, 1), (13, 2)):    # the stumps of what stood behind
            t.rect(x, 4 - h, 1, h, wall)
        for x, y in ((3, 6), (4, 7), (8, 6), (11, 8), (12, 8)):
            t.set(x, y, shade)
    t.rect(0, 11, 15, 4, wall)                         # the front wall
    t.rect(0, 11, 1, 4, roof)
    for x in (3, 8, 12):                               # dead windows
        t.rect(x, 12, 2, 2, dark)
    if kind == "caved":
        t.rect(6, 11, 4, 4, floor)                     # and a gap where the door was
        t.set(6, 14, wall)
    return t


def ow_ruin_a(rng):
    return ow_ruin(rng, "roof")


def ow_ruin_b(rng):
    return ow_ruin(rng, "caved")


def ow_ruin_c(rng):
    return ow_ruin(rng, "stub")


def ow_rubble(rng):
    t = ow_sand(rng)
    for x, y, w, h in ((3, 6, 6, 5), (8, 4, 5, 5), (7, 9, 6, 4), (2, 10, 4, 3)):
        t.rect(x, y, w, h, rgb("4a5c56"))
        t.rect(x, y, w, 1, rgb("8fb8a0"))
        t.rect(x, y + h - 1, w, 1, rgb("2c3a36"))
    return t


def ow_city(rng, cleared=False):
    """A city seen from far off: a clump of broken towers. Cleared cities
    carry a yellow marker (invented for the game)."""
    t = ow_sand(rng)
    body = rgb("33423e") if cleared else rgb("46585a")
    top = rgb("5c7a6c") if cleared else rgb("a6e8b8")
    for x, y, w in ((1, 7, 3), (5, 3, 3), (9, 5, 2), (12, 8, 3)):
        t.rect(x, y, w, 14 - y, body)
        t.rect(x, y, w, 1, top)
        t.rect(x + w - 1, y + 1, 1, 13 - y, rgb("1c2927"))
    t.set(6, 2, top)          # broken tops
    t.set(13, 7, top)
    t.rect(0, 14, 16, 1, rgb("141c1a"))
    if cleared:
        t.rect(6, 9, 4, 4, rgb("16121f"))
        t.rect(7, 10, 2, 2, rgb("ffd866"))
    return t


def ow_city_clear(rng):
    return ow_city(rng, cleared=True)


def ow_village(rng):
    """The Village from above: the Exernev in the middle of a loose convoy of
    smaller grav vehicles, each with a lantern and a little rune glow."""
    t = ow_sand(rng)
    hull, lit, shade = rgb("5a6a52"), rgb("8aa07a"), rgb("2c3a2e")
    for x, y, w, h in ((5, 5, 6, 6), (1, 2, 3, 2), (11, 1, 4, 3), (0, 9, 3, 3), (12, 10, 3, 2), (6, 13, 4, 2)):
        t.rect(x, y + 1, w, h, rgb("141c1a"))   # shadow: they are off the ground
        t.rect(x, y, w, h, hull)
        t.rect(x, y, w, 1, lit)
        t.rect(x + w - 1, y + 1, 1, h - 1, shade)
        t.set(x + w // 2, y + h // 2, rgb("ffd27a"))  # lantern
        t.set(x, y + h, rgb("5a9aff"))                # runes
    return t


def ow_camp(rng):
    """The Regan camp from above: pale pavilions ringed by blue-white lanterns."""
    t = ow_sand(rng)
    for x, y, w, h in ((2, 3, 5, 4), (9, 2, 5, 5), (4, 9, 4, 4), (10, 9, 4, 4)):
        t.rect(x, y + 1, w, h, rgb("141c1a"))
        t.rect(x, y, w, h, rgb("8a92a4"))
        t.rect(x, y, w, 1, rgb("c2cadc"))
        t.rect(x + w - 1, y + 1, 1, h - 1, rgb("5c6476"))
    for x, y in ((0, 0), (15, 0), (0, 15), (15, 15), (7, 0), (8, 15), (0, 8), (15, 7)):
        t.set(x, y, rgb("bfe0ff"))
    return t


def ow_ruins(rng):
    """A ruin worth going into: a few walls still standing round a dark hole."""
    t = ow_sand(rng)
    wall, lit, shade = rgb("4a5c56"), rgb("8fb8a0"), rgb("2c3a36")
    t.rect(4, 5, 8, 7, rgb("060a0a"))
    for x, y, w, h in ((2, 3, 8, 2), (2, 3, 2, 8), (11, 6, 3, 7), (5, 12, 5, 2)):
        t.rect(x, y, w, h, wall)
        t.rect(x, y, w, 1, lit)
        t.rect(x, y + h - 1, w, 1, shade)
    t.set(7, 8, rgb("bfe0ff"))  # something glints inside
    return t


def ow_burn(rng):
    """The burning belt at rest: scorched ground, cracked, with a little heat
    still showing in the cracks."""
    t = Image(16, 16, rgb("1a1413"))
    for _ in range(12):
        t.set(rng.randrange(16), rng.randrange(16), rgb("261c1a"))
    for _ in range(6):
        t.set(rng.randrange(16), rng.randrange(16), rgb("0e0a0a"))
    for x, y in ((3, 2), (4, 3), (4, 4), (5, 5), (6, 5), (11, 8), (12, 9), (12, 10), (11, 11), (2, 12), (3, 13), (9, 13)):
        t.set(x, y, rgb("0a0606"))
    for x, y in ((5, 4), (12, 8), (3, 12)):
        t.set(x, y, rgb("6a2a14"))
    return t


def ow_ember(rng):
    """About to flare: the cracks light up."""
    t = ow_burn(rng)
    for x, y in ((3, 2), (4, 3), (4, 4), (5, 5), (6, 5), (11, 8), (12, 9), (12, 10), (11, 11), (2, 12), (3, 13), (9, 13)):
        t.set(x, y, rgb("ff8a3c"))
    for x, y in ((5, 4), (12, 8), (3, 12), (8, 7), (13, 3), (7, 11)):
        t.set(x, y, rgb("ffd866"))
    for _ in range(8):
        t.set(rng.randrange(16), rng.randrange(16), rgb("8a3418"))
    return t


def ow_flare(rng, shift):
    """A flashfire, from above: tongues of flame over the whole tile. Two
    frames, the tongues offset between them."""
    t = Image(16, 16, rgb("a8300c"))
    for _ in range(26):
        t.set(rng.randrange(16), rng.randrange(16), rgb("d8501a"))
    for i, (x, y, h) in enumerate(((1, 3, 6), (4, 8, 6), (7, 1, 7), (10, 7, 7), (13, 2, 6), (5, 0, 4), (12, 11, 4))):
        x, y = (x + shift * 2) % 15, (y + shift * 3 * (1 if i % 2 else -1)) % 11
        t.rect(x, y, 2, h, rgb("ff8a3c"))
        t.rect(x, y + 1, 1, h - 2, rgb("ffd866"))
        t.set(x, y + h // 2, rgb("fff4c0"))
    return t


def ow_flare_a(rng):
    return ow_flare(rng, 0)


def ow_flare_b(rng):
    return ow_flare(rng, 1)


def ow_dune(rng, humps=1):
    """The deep Sodam, south of the city: a dune crest running across the
    tile, lit on its north face and in shadow on the south. The crest is a
    wave that comes back to where it started at the tile's edge, so any of
    them can sit beside any other. Two kinds, with one hump and with two, so
    that a long ridge does not repeat."""
    t = ow_sand(rng)
    for x in range(16):
        y = 6 + round(2.2 * math.sin(x * humps * math.pi / 8))
        t.set(x, y - 1, rgb("34483f"))
        t.set(x, y, rgb("3e5448"))
        for d in range(1, 4):
            t.set(x, y + d, rgb("141e1c") if d < 3 else rgb("172220"))
    return t


def ow_dune_a(rng):
    return ow_dune(rng)


def ow_dune_b(rng):
    return ow_dune(rng, humps=2)


def ow_port(rng):
    """The ancient port from far off: a long low hangar with its roof
    fallen in, and a tower leaning over it. Invented."""
    t = ow_sand(rng)
    body, top, shade = rgb("46585a"), rgb("a6e8b8"), rgb("1c2927")
    t.rect(1, 9, 14, 5, body)
    t.rect(1, 9, 14, 1, top)
    t.rect(5, 10, 6, 3, rgb("060a0a"))      # the roof gone
    t.rect(1, 13, 14, 1, shade)
    for i in range(8):                       # the tower, leaning east
        t.rect(11 + i // 3, 8 - i, 2, 1, body)
        t.set(12 + i // 3, 8 - i, shade)
    t.rect(13, 0, 3, 1, top)
    t.rect(0, 14, 16, 1, rgb("141c1a"))
    return t


def ow_pad(rng, cracked=False):
    """The ancient port's landing pad from above: big slabs of old concrete
    with seams between them, pale and worn. Cracked: broken across, with
    sand in the cracks and a corner gone. Invented."""
    slab, seam, worn = rgb("3e4a48"), rgb("2a3433"), rgb("485654")
    t = Image(16, 16, slab)
    t.rect(0, 0, 16, 1, seam)
    t.rect(0, 0, 1, 16, seam)
    t.rect(8, 1, 1, 15, rgb("374341"))                # the expansion joint down each slab
    for _ in range(9):
        t.set(rng.randrange(1, 16), rng.randrange(1, 16), worn)
    for _ in range(5):
        t.set(rng.randrange(1, 16), rng.randrange(1, 16), rgb("343f3d"))
    if cracked:
        dark, sand = rgb("141c1b"), rgb("26352f")
        x, y = rng.randrange(2, 6), 1
        while y < 15:                                 # a crack wandering across
            t.set(x, y, dark)
            if rng.random() < 0.5:
                x = max(1, min(14, x + rng.choice((-1, 1))))
                t.set(x, y, dark)
            y += 1
        for x, y in ((11, 4), (12, 5), (12, 6), (13, 7)):
            t.set(x, y, dark)
        t.rect(11, 11, 5, 5, sand)                    # a corner broken out, and sand in it
        t.rect(11, 11, 5, 1, dark)
        t.rect(11, 11, 1, 5, dark)
        t.set(13, 13, rgb("2c3d36"))
    return t


def ow_pad_crack(rng):
    return ow_pad(rng, cracked=True)


def ow_launch(rng):
    """A launch tower on the pad, from above: a square lattice of girders
    round an open shaft, braced corner to corner, with its shadow thrown
    across the concrete. Solid. Invented."""
    t = ow_pad(rng)
    shadow, outline = rgb("141c1b"), rgb("0c1211")
    girder, lit, brace, shaft = rgb("6e8a80"), rgb("c8f0d8"), rgb("8fb8a0"), rgb("060a0a")
    t.rect(4, 4, 12, 12, shadow)                      # its shadow, off to the south-east
    t.rect(0, 0, 13, 13, outline)
    t.rect(1, 1, 11, 11, girder)
    t.rect(3, 3, 7, 7, shaft)                         # the shaft
    for i in range(7):                                # bracing across it
        t.set(3 + i, 3 + i, brace)
        t.set(9 - i, 3 + i, brace)
    t.rect(1, 1, 11, 1, lit)                          # the top of the frame, catching the light
    t.rect(1, 1, 1, 11, lit)
    for x, y in ((1, 1), (11, 1), (1, 11), (11, 11)):  # the four corner posts
        t.rect(x, y, 1, 1, lit)
    t.set(6, 6, rgb("ff5a3c"))                        # a warning lamp down the shaft, long dead
    return t


def ow_hatch(rng):
    """The hatch of the buried lab in the deep Sodam: a round steel lid with
    hazard stripes, set in old concrete, sand in its rim. Invented."""
    t = ow_pad(rng)
    for y in range(16):
        for x in range(16):
            d = (x - 7.5) ** 2 + (y - 7.5) ** 2
            if d < 50:
                t.set(x, y, rgb("0c1211") if d >= 38 else rgb("c8b040") if d >= 27 and (x + y) // 2 % 2 else rgb("20262c") if d >= 27 else rgb("6e8a80"))
    t.rect(5, 7, 6, 2, rgb("0c1211"))                 # where a handle would be: there is none, only its plate
    t.rect(5, 5, 5, 1, rgb("c8f0d8"))
    return t


def ow_ship(rng, lit=False):
    """A Returner ship down on the pad by the ancient port, beside a launch
    tower, with the concrete scorched under it. Solid. Lit: its landing
    lights on, red at the wingtips and white at the nose (the game blinks
    between the two). Invented."""
    t = ow_pad(rng)
    for _ in range(40):
        x, y = rng.randrange(16), rng.randrange(16)
        if (x - 7.5) ** 2 + (y - 7.5) ** 2 < 60:
            t.set(x, y, rgb("1a0e08"))
    t.blit(ship_sprite(), 0, 0)
    if lit:
        t.set(2, 13, rgb("ff3a2a"))
        t.set(13, 13, rgb("ff3a2a"))
        t.set(7, 1, rgb("ffffff"))
        t.set(8, 1, rgb("ffffff"))
    return t


def ow_ship_lit(rng):
    return ow_ship(rng, lit=True)


OW_TILES = [ow_sand, ow_sand_b, ow_road, ow_ruin_a, ow_ruin_b, ow_rubble, ow_city, ow_city_clear, ow_village, ow_camp, ow_ruins,
            ow_burn, ow_ember, ow_flare_a, ow_flare_b, ow_ruin_c, ow_dune_a, ow_dune_b, ow_port, ow_ship, ow_ship_lit,
            ow_pad, ow_pad_crack, ow_launch, ow_hatch]


def ow_old_road(rng, kind):
    """What is left of the road through the deep Sodam: a square of flat
    paving in four slabs, straight-edged so that it reads as something laid
    and not as rock, with a piece out of a corner where the sand has come in.
    Three kinds, by what has gone: a corner, a whole slab, two corners."""
    t = ow_sand(rng)
    gone = {"slab": [(11, 12, 5, 4), (13, 10, 3, 2)], "split": [(8, 0, 8, 7), (0, 13, 3, 3)], "corner": [(0, 0, 4, 3), (0, 3, 2, 2), (12, 13, 4, 3)]}[kind]
    lit, base, shade, joint = rgb("7c8e86"), rgb("56665f"), rgb("1a2422"), rgb("33413c")
    paved = {(x, y) for y in range(1, 15) for x in range(1, 15)
             if not any(gx <= x < gx + w and gy <= y < gy + h for gx, gy, w, h in gone)}
    for x, y in paved:
        t.set(x, y, joint if x == 8 or y == 7 else base)
        if (x, y - 1) not in paved:
            t.set(x, y, lit)
    for x, y in paved:                                        # a shadow on the sand under it
        if (x, y + 1) not in paved:
            t.set(x, y + 1, shade)
    cx, cy = {"slab": (3, 2), "split": (2, 8), "corner": (10, 2)}[kind]
    for _ in range(6):                                        # a crack
        if (cx, cy) in paved:
            t.set(cx, cy, shade)
        cx, cy = cx + rng.choice((0, 1)), cy + 1
    return t


def ow_old_road_a(rng): return ow_old_road(rng, "slab")
def ow_old_road_b(rng): return ow_old_road(rng, "split")
def ow_old_road_c(rng): return ow_old_road(rng, "corner")


# After the rest so that no ids move.
OW_TILES += [ow_old_road_a, ow_old_road_b, ow_old_road_c]


def overworld_sheet():
    rng = random.Random(4410)
    sheet = Image(16 * len(OW_TILES), 16)
    for i, fn in enumerate(OW_TILES):
        sheet.blit(fn(rng), i * 16, 0)
    return sheet


# --------------------------------------------------------------------------
# Molunis from above. 16x16 tiles. Order is part of the contract with
# src/molunis.js (tile id = column + 1). Red sand, white stone, metal and
# rust, and nothing growing anywhere. Never named as Mars.
# --------------------------------------------------------------------------

def mo_sand(rng):
    t = Image(16, 16, rgb("6a2e22"))
    for _ in range(12):
        t.set(rng.randrange(16), rng.randrange(16), rgb("7a3a2a"))
    for _ in range(6):
        t.set(rng.randrange(16), rng.randrange(16), rgb("56241a"))
    return t


def mo_sand_b(rng):
    t = mo_sand(rng)
    for x0, y, n in ((1, 3, 6), (8, 8, 7), (3, 12, 5)):  # wind ripples
        t.rect(x0, y, n, 1, rgb("8a4630"))
        t.set(x0 + n, y + 1, rgb("8a4630"))
    return t


def mo_dust(rng):
    t = Image(16, 16, rgb("4a1e16"))
    for _ in range(14):
        t.set(rng.randrange(16), rng.randrange(16), rgb("5a261c"))
    for _ in range(4):
        t.set(rng.randrange(16), rng.randrange(16), rgb("3a1610"))
    return t


def mo_rail(rng):
    """The pair of damaged rails running east, on their sleepers."""
    t = mo_sand(rng)
    for x in range(1, 16, 4):
        t.rect(x, 3, 2, 10, rgb("3a2a22"))
    for y in (5, 10):
        t.rect(0, y, 16, 1, rgb("8a7468"))
        t.rect(0, y + 1, 16, 1, rgb("4a3a32"))
    t.rect(9, 5, 3, 1, rgb("6a2e22"))   # a break in one rail
    return t


def mo_track(rng, mask=5, ground=mo_sand):
    """A piece of hauler track: a pale slab with a guide channel down the
    middle. `mask` says which sides it runs out to: 1 north, 2 east, 4 south,
    8 west, added together (5 is a straight north-south run)."""
    t = ground(rng)
    arms = {1: (0, -1), 2: (1, 0), 4: (0, 1), 8: (-1, 0)}

    def cells(lo, hi):
        """The centre square from lo to hi, and the same width out each arm."""
        on = set((x, y) for x in range(lo, hi + 1) for y in range(lo, hi + 1))
        for bit, (dx, dy) in arms.items():
            if not mask & bit:
                continue
            for a in range(lo, hi + 1):
                for d in range(16):
                    x, y = (a, d) if dx == 0 else (d, a)
                    if (dy < 0 and y < lo) or (dy > 0 and y > hi) or (dx < 0 and x < lo) or (dx > 0 and x > hi):
                        on.add((x, y))
        return on

    slab = cells(3, 12)
    # Off the tile counts as slab where an arm runs out, so edges only show at the sides.
    def is_slab(x, y):
        return (x, y) in slab or ((x < 0 or x > 15 or y < 0 or y > 15) and (min(max(x, 0), 15), min(max(y, 0), 15)) in slab)
    for x, y in slab:
        colour = rgb("8a8478")
        if not is_slab(x - 1, y) or not is_slab(x, y - 1):
            colour = rgb("b8b0a0")
        elif not is_slab(x + 1, y) or not is_slab(x, y + 1):
            colour = rgb("5a564e")
        t.set(x, y, colour)
    for x, y in cells(6, 9):
        t.set(x, y, rgb("4a463e"))
    for x, y in cells(7, 8):
        t.set(x, y, rgb("2a2622"))
    for _ in range(4):
        x, y = rng.randrange(16), rng.randrange(16)
        if (x, y) in slab:
            t.set(x, y, rgb("9a5a3a"))  # blown sand
    return t


def mo_track_piece(mask):
    return lambda rng: mo_track(rng, mask)


def mo_lot(rng):
    """The parking lot: paving under a skin of red dust."""
    t = Image(16, 16, rgb("6a5a52"))
    t.rect(0, 0, 16, 1, rgb("7a6a60"))
    t.rect(0, 0, 1, 16, rgb("7a6a60"))
    for _ in range(18):
        t.set(rng.randrange(16), rng.randrange(16), rgb("7a3a2a"))
    t.rect(14, 2, 1, 12, rgb("b8b0a0"))  # a faded bay line
    return t


def mo_dome(rng, corner, intact=False):
    """One quarter of an abandoned dome 32 across: a pale shell, ribbed,
    with a few panels gone dark. `corner` is 0-3: TL, TR, BL, BR. An
    `intact` one has every panel."""
    t = mo_sand(rng)
    ox, oy = (0 if corner in (0, 2) else -16), (0 if corner in (0, 1) else -16)
    for y in range(16):
        for x in range(16):
            dx, dy = x - ox - 16 + 0.5, y - oy - 16 + 0.5
            r = (dx * dx + dy * dy) ** 0.5
            if r < 15:
                shade = rgb("c8c0b0") if dx + dy < -8 else rgb("a8a094") if dx + dy < 8 else rgb("7a746a")
                if abs(dx) < 1 or abs(dy) < 1 or abs(abs(dx) - abs(dy)) < 0.8:
                    shade = rgb("6a645a")              # ribs
                t.set(x, y, shade)
            elif r < 16:
                t.set(x, y, rgb("2a1610"))             # where it meets the sand
    if intact:
        return t
    # Broken panels: a few holes of different sizes, scattered at random
    # (their own generator, so the tiles after these do not change).
    holes = random.Random(311 + corner * 7)
    for _ in range(holes.randrange(1, 4)):
        for _ in range(20):
            px, py = holes.randrange(1, 14), holes.randrange(1, 14)
            if t.get(px, py) in (rgb("c8c0b0"), rgb("a8a094"), rgb("7a746a")):
                break
        w, h = holes.choice(((1, 1), (2, 1), (1, 2), (2, 2), (3, 2)))
        for j in range(h):
            for i in range(w):
                if t.get(px + i, py + j) not in (rgb("6a2e22"), rgb("2a1610")):
                    t.set(px + i, py + j, rgb("2a2a34"))
        if w * h > 1:
            t.set(px - 1, py, rgb("4a4640"))                  # a bent edge
    return t


def mo_dome_tl(rng): return mo_dome(rng, 0)
def mo_dome_tr(rng): return mo_dome(rng, 1)
def mo_dome_bl(rng): return mo_dome(rng, 2)
def mo_dome_br(rng): return mo_dome(rng, 3)


def mo_dome_small(rng):
    t = mo_sand(rng)
    ellipse(t, 7.5, 7.5, 7, 7, rgb("a8a094"))
    ellipse(t, 6, 6, 4, 4, rgb("c8c0b0"))
    t.rect(7, 1, 1, 14, rgb("6a645a"))
    t.rect(1, 7, 14, 1, rgb("6a645a"))
    t.rect(9, 9, 3, 2, rgb("2a2a34"))
    return t


def mo_scaffold(rng):
    """Scaffolding from above: a lattice of rusted poles under steel decking.
    All metal: nothing here is wood."""
    t = mo_sand(rng)
    pole, plank = rgb("7a4a34"), rgb("8a8c92")
    for x in (1, 7, 13):
        t.rect(x, 0, 2, 16, pole)
    for y in (2, 9):
        t.rect(0, y, 16, 3, plank)
        t.rect(0, y + 2, 16, 1, rgb("54565e"))
    for i in range(16):
        t.set(i, i, rgb("5a3a26"))                     # bracing
    return t


def mo_wreck(rng, bent):
    """A derelict grav vehicle from above, windows broken, parts missing."""
    t = mo_sand(rng)
    hull, lit, dark = rgb("7a7a84"), rgb("a8a8b4"), rgb("3a3a44")
    t.rect(4, 3, 8, 11, rgb("2a1610"))                 # shadow
    t.rect(3, 2, 8, 11, hull)
    t.rect(3, 2, 8, 1, lit)
    t.rect(4, 3, 6, 3, rgb("1a1a22"))                  # broken windscreen
    t.set(6, 4, rgb("8ab8c8"))
    t.rect(4, 8, 6, 4, dark)                           # open engine bay
    if bent:
        t.rect(10, 9, 3, 4, hull)                      # a panel torn loose
        t.rect(2, 11, 2, 2, rgb("9a5a3a"))             # rust
    else:
        t.rect(3, 12, 2, 1, rgb("9a5a3a"))
    return t


def mo_wreck_a(rng): return mo_wreck(rng, False)
def mo_wreck_b(rng): return mo_wreck(rng, True)


def mo_hauler_dead(rng, ground=mo_sand):
    """A hauler still on its parking track, dark: its mind has gone."""
    t = mo_track(rng, ground=ground)
    t.blit(hauler_sprite(dead=True), 0, 0)
    return t


def roof(rng, edge):
    t = Image(16, 16, rgb("d8d4c8"))
    for _ in range(6):
        t.set(rng.randrange(16), rng.randrange(16), rgb("c8c4b8"))
    if edge == "n":
        t.rect(0, 0, 16, 2, rgb("f0ece0"))
    if edge == "s":
        t.rect(0, 12, 16, 4, rgb("a8a498"))
        t.rect(0, 15, 16, 1, rgb("2a1610"))
    return t


def mo_roof_n(rng): return roof(rng, "n")
def mo_roof(rng): return roof(rng, "")
def mo_roof_s(rng): return roof(rng, "s")


def mo_pillbox(rng):
    """The pillbox on the concourse roof, with its communication gear."""
    t = roof(rng, "")
    t.rect(3, 3, 10, 10, rgb("a8a498"))
    t.rect(3, 3, 10, 1, rgb("f0ece0"))
    t.rect(7, 1, 2, 7, rgb("5a5a64"))                  # mast
    t.rect(5, 5, 6, 1, rgb("5a5a64"))
    t.set(8, 1, rgb("ff5a3c"))                         # its light
    return t


def mo_window(rng):
    """The concourse's sweeping window, seen edge on from above."""
    t = Image(16, 16, rgb("d8d4c8"))
    t.rect(0, 0, 9, 16, rgb("b8b4a8"))
    t.rect(9, 0, 5, 16, rgb("3a5a6a"))
    t.rect(10, 0, 1, 16, rgb("8ab8c8"))
    t.rect(14, 0, 2, 16, rgb("2a1610"))
    return t


def mo_door(rng):
    """The great glass door in the concourse's window. The game has it only at the laboratory, as the way in."""
    t = mo_window(rng)
    t.rect(9, 2, 7, 12, rgb("6a2e22"))
    t.rect(9, 2, 1, 12, rgb("f0ece0"))
    t.rect(9, 2, 7, 1, rgb("f0ece0"))
    t.rect(9, 13, 7, 1, rgb("f0ece0"))
    t.rect(11, 5, 3, 6, rgb("8ab8c8"))
    return t


def mo_box(rng):
    """The large rusted box at the foot of the rails."""
    t = mo_sand(rng)
    t.rect(3, 3, 12, 12, rgb("2a1610"))
    t.rect(2, 2, 12, 12, rgb("8a4a2a"))
    t.rect(2, 2, 12, 1, rgb("b8683a"))
    t.rect(3, 6, 10, 1, rgb("5a2a1a"))
    t.rect(3, 10, 10, 1, rgb("5a2a1a"))
    for x, y in ((5, 4), (9, 8), (11, 12), (4, 12)):
        t.set(x, y, rgb("3a1a10"))
    return t


def mo_hut(rng):
    """The small building to the east: a flat white roof, one hatch."""
    t = mo_sand(rng)
    t.rect(3, 3, 12, 11, rgb("2a1610"))
    t.rect(2, 2, 12, 11, rgb("c8c4b8"))
    t.rect(2, 2, 12, 1, rgb("f0ece0"))
    t.rect(6, 6, 4, 4, rgb("6a6a74"))
    t.rect(7, 7, 2, 2, rgb("3a3a44"))
    return t


def mo_rock(rng):
    t = mo_sand(rng)
    ellipse(t, 8, 9, 6, 5, rgb("3a1a12"))
    ellipse(t, 7, 7, 6, 5, rgb("8a4a34"))
    ellipse(t, 6, 6, 3, 2, rgb("aa6648"))
    return t


def mo_fire(rng, shift):
    """Fire on the northern horizon, as the edge of the map."""
    t = Image(16, 16, rgb("2a0a06"))
    for x in range(16):
        h = 6 + ((x * 7 + shift * 5) % 9)
        t.rect(x, 16 - h, 1, h, rgb("c8401c"))
        t.rect(x, 16 - h, 1, max(1, h // 3), rgb("ffb040"))
    return t


def mo_fire_a(rng): return mo_fire(rng, 0)
def mo_fire_b(rng): return mo_fire(rng, 1)


def mo_storm(rng, shift):
    """The endless storm to the south: dust churning, too thick to drive into."""
    t = Image(16, 16, rgb("3a1a14"))
    for i in range(5):
        y = (i * 4 + shift * 2) % 16
        for x in range(16):
            yy = (y + (x // 4 + shift) % 3) % 16
            t.set(x, yy, rgb("5a2a1e"))
    for _ in range(10):
        t.set(rng.randrange(16), rng.randrange(16), rgb("2a100c"))
    return t


def mo_storm_a(rng): return mo_storm(rng, 0)
def mo_storm_b(rng): return mo_storm(rng, 1)


MO_TILES = [mo_sand, mo_sand_b, mo_dust, mo_rail, mo_lot,
            mo_dome_tl, mo_dome_tr, mo_dome_bl, mo_dome_br, mo_dome_small, mo_scaffold,
            mo_wreck_a, mo_wreck_b, mo_hauler_dead,
            mo_roof_n, mo_roof, mo_roof_s, mo_pillbox, mo_window, mo_door,
            mo_box, mo_hut, mo_rock, mo_fire_a, mo_fire_b, mo_storm_a, mo_storm_b]
# Then the fifteen pieces of hauler track, by which sides each runs out to.
MO_TILES += [mo_track_piece(mask) for mask in range(1, 16)]


# The spaceport, in the south-east corner, and what lands once its guns are
# off. These come after the track so that the track's ids do not move.

def mo_pad(rng):
    """The landing pad from above."""
    t = Image(16, 16, rgb("5c5650"))
    t.rect(0, 0, 16, 1, rgb("7c746a"))
    t.rect(0, 0, 1, 16, rgb("7c746a"))
    for _ in range(16):
        t.set(rng.randrange(16), rng.randrange(16), rgb("7a3a2a"))
    for x in (2, 7, 12):
        t.rect(x, 7, 3, 1, rgb("d8a020"))                     # a dashed line
    return t


def mo_pad_lane(rng):
    """The way through between the guns: plates worn by hauler skids."""
    t = mo_pad(rng)
    t.rect(1, 7, 15, 1, rgb("5c5650"))                        # no line here
    for x in (4, 11):
        t.rect(x, 1, 1, 15, rgb("46423c"))
    return t


def mo_command(rng):
    """The way into planetary defence: the hatch of its command post, sunk in the pad."""
    t = mo_pad(rng)
    t.rect(2, 2, 12, 12, rgb("16121f"))
    t.rect(3, 3, 10, 10, rgb("4a4e5c"))
    t.rect(3, 3, 10, 1, rgb("7a8092"))
    t.rect(5, 6, 6, 7, rgb("16121f"))
    t.rect(6, 7, 4, 6, rgb("2a2c36"))
    t.rect(6, 9, 4, 1, rgb("4a4e5c"))
    t.rect(6, 11, 4, 1, rgb("4a4e5c"))
    t.rect(4, 4, 2, 1, rgb("ff5a3c"))
    t.rect(10, 4, 2, 1, rgb("7ae8ff"))
    return t


def ship_sprite():
    """A Returner ship from above, nose up: a black wedge with two engines.
    16x16. The game drops it onto the map once the guns are off; the black
    is from the notes on the Returners, the shape is invented."""
    img = Image(16, 16)
    for y in range(1, 14):
        half = 1 + (y * 5) // 13
        img.rect(8 - half, y, half * 2, 1, rgb("2e323e"))
    img.rect(7, 2, 1, 10, rgb("565c70"))                      # the spine
    img.rect(7, 5, 2, 3, rgb("a0ecff"))                       # canopy
    img.rect(3, 10, 2, 3, rgb("8a2a2a"))                      # their red, on the wings
    img.rect(11, 10, 2, 3, rgb("8a2a2a"))
    img.rect(4, 13, 2, 1, rgb("ffb040"))                      # engines
    img.rect(10, 13, 2, 1, rgb("ffb040"))
    return outlined(img, rgb("16121f"))


def mo_ship(rng):
    """A ship that has landed: scorched sand under it. Solid."""
    t = mo_sand(rng)
    for _ in range(40):
        x, y = rng.randrange(16), rng.randrange(16)
        if (x - 7.5) ** 2 + (y - 7.5) ** 2 < 60:
            t.set(x, y, rgb("2a1610"))
    t.blit(ship_sprite(), 0, 0)
    return t


MO_TILES += [mo_pad, mo_pad_lane, mo_command, mo_ship]


# The barracks north of the concourse (Doug's brief, 2026-12-21): a long low
# prefab block with a corrugated olive roof, two tiles deep, and its door on
# the east end. After the spaceport's so that no ids move. Invented.
def mo_barracks(rng, south):
    t = Image(16, 16, rgb("4a4e3c"))
    for x in range(0, 16, 3):
        t.rect(x, 0, 1, 16, rgb("5e6450"))                    # corrugation
        t.rect(x + 1, 0, 1, 16, rgb("3a3e2e"))
    if not south:
        t.rect(0, 0, 16, 2, rgb("2a1610"))
        t.rect(0, 2, 16, 1, rgb("7a7e66"))                    # the roof's edge
    else:
        t.rect(0, 12, 16, 1, rgb("2e3224"))
        t.rect(0, 13, 16, 3, rgb("2a1610"))                   # its shadow on the sand
        t.rect(5, 5, 6, 4, rgb("7a1e1a"))                     # a painted roundel
        t.rect(7, 6, 2, 2, rgb("ffd040"))
    return t


def mo_barracks_n(rng): return mo_barracks(rng, False)
def mo_barracks_s(rng): return mo_barracks(rng, True)


def mo_barracks_door(rng):
    """The barracks' east end, with its door standing open: the way in."""
    t = mo_sand(rng)
    t.rect(0, 0, 5, 16, rgb("3a3e2e"))                        # the end wall
    t.rect(0, 0, 5, 1, rgb("7a7e66"))
    t.rect(4, 0, 1, 16, rgb("2a1610"))
    t.rect(1, 3, 3, 8, rgb("0c0c08"))                         # the doorway, dark
    t.rect(5, 2, 4, 2, rgb("5e6450"))                         # the door, swung out
    t.rect(5, 3, 1, 9, rgb("5e6450"))
    t.rect(5, 14, 11, 2, rgb("56241a"))
    return t


MO_TILES += [mo_barracks_n, mo_barracks_s, mo_barracks_door]


# The greenhouse (Doug's brief, 2026-12-21): the one dome with every panel
# still in it, greened from the inside, and an airlock on the side the track
# comes in on (its west side, in its south-west quarter). After the
# barracks so that no ids move.
def mo_greenhouse(rng, corner):
    t = mo_dome(rng, corner, intact=True)
    tint = {rgb("c8c0b0"): rgb("b8d0a8"), rgb("a8a094"): rgb("8aaa80"), rgb("7a746a"): rgb("5a7a56")}
    for y in range(16):
        for x in range(16):
            c = t.get(x, y)
            if c in tint:
                t.set(x, y, tint[c])
    for x, y in ((6, 9), (10, 6), (9, 11), (12, 12), (4, 13)):  # leaves pressed to the glass
        px, py = (x if corner in (0, 2) else 15 - x), (y if corner in (0, 1) else 15 - y)
        if t.get(px, py) in tint.values():
            t.set(px, py, rgb("3a6a3a"))
    if corner == 2:
        t.rect(1, 2, 5, 6, rgb("5a5e5a"))                     # the airlock
        t.rect(1, 2, 5, 1, rgb("8a8e86"))
        t.rect(2, 3, 3, 4, rgb("16121f"))
        t.set(3, 4, rgb("7ae8ff"))
    return t


def mo_greenhouse_tl(rng): return mo_greenhouse(rng, 0)
def mo_greenhouse_tr(rng): return mo_greenhouse(rng, 1)
def mo_greenhouse_bl(rng): return mo_greenhouse(rng, 2)
def mo_greenhouse_br(rng): return mo_greenhouse(rng, 3)


MO_TILES += [mo_greenhouse_tl, mo_greenhouse_tr, mo_greenhouse_bl, mo_greenhouse_br]


# The barracks' perimeter (Doug, 2026-12-21): a wall of olive concrete
# blocks round the compound, and the gate, already broken in: its two
# leaves torn down and lying flat across the way in, its posts snapped.
# After the greenhouse so that no ids move.
def mo_wall(rng):
    t = mo_sand(rng)
    t.rect(1, 1, 14, 14, rgb("2a1610"))                        # its shadow
    t.rect(0, 0, 14, 14, rgb("5e6450"))
    for y in (0, 5, 10):                                       # courses of blocks
        t.rect(0, y, 14, 1, rgb("7a7e66"))
        for x in range(0 if y % 10 == 0 else 3, 14, 6):
            t.rect(x, y + 1, 1, 4, rgb("3a3e2e"))
    for _ in range(3):
        t.set(rng.randrange(14), rng.randrange(14), rgb("3a3e2e"))
    return t


def mo_gate_broken(rng):
    """The way in through the wall: snapped posts at either side and the
    gate's leaves lying flat in the sand, buckled. It can be driven over."""
    t = mo_sand(rng)
    for x in (0, 13):
        t.rect(x, 0, 3, 4, rgb("5e6450"))                      # a post's stump
        t.rect(x, 0, 3, 1, rgb("7a7e66"))
    t.rect(2, 5, 7, 4, rgb("4a4e3c"))                          # one leaf, flat
    t.rect(2, 5, 7, 1, rgb("6a6e5a"))
    t.rect(4, 6, 1, 3, rgb("2e3224"))
    t.rect(8, 9, 6, 5, rgb("4a4e3c"))                          # the other, twisted
    t.rect(8, 9, 6, 1, rgb("6a6e5a"))
    t.set(10, 11, rgb("2e3224"))
    t.set(12, 12, rgb("8a4a2a"))                               # rust
    for x, y in ((1, 12), (6, 14), (14, 6)):                   # bits of it
        t.set(x, y, rgb("5e6450"))
    return t


MO_TILES += [mo_wall, mo_gate_broken]


# The airlock on the concourse's south side, where the haulers stand on their
# tracks (Doug's brief, 2026-12-24): paved, walled, open to the sand on the
# east, and roofed. The game draws the roof over everything else, and makes it
# see-through while the party is under it. Its look is invented. After
# the compound's wall so that no ids move.
def mo_bay_floor(rng):
    """Paving: big pale slabs, scuffed, with a little sand blown in."""
    t = Image(16, 16, rgb("6c6e78"))
    t.rect(0, 0, 16, 1, rgb("7e808a"))
    t.rect(0, 0, 1, 16, rgb("7e808a"))
    t.rect(0, 15, 16, 1, rgb("565862"))
    t.rect(15, 0, 1, 16, rgb("565862"))
    for _ in range(5):
        t.set(rng.randrange(1, 15), rng.randrange(1, 15), rgb("5e606a"))
    for _ in range(3):
        t.set(rng.randrange(1, 15), rng.randrange(1, 15), rgb("7a4a3e"))
    return t


def mo_bay_wall(rng):
    """The airlock's wall from above: the concourse's white stone, thick."""
    t = Image(16, 16, rgb("d8d4c8"))
    t.rect(0, 0, 16, 1, rgb("f0ece0"))
    t.rect(0, 0, 1, 16, rgb("f0ece0"))
    t.rect(0, 15, 16, 1, rgb("a8a498"))
    t.rect(15, 0, 1, 16, rgb("a8a498"))
    t.rect(4, 4, 8, 8, rgb("c8c4b8"))
    return t


def mo_bay_inner(rng):
    """The inner door, shut, between the airlock and the concourse."""
    t = mo_bay_wall(rng)
    t.rect(0, 3, 16, 13, rgb("16121f"))
    t.rect(0, 5, 16, 9, rgb("4a4e5c"))
    t.rect(0, 5, 16, 1, rgb("7a8092"))
    t.rect(0, 9, 16, 1, rgb("2a2c36"))
    t.rect(6, 11, 4, 2, rgb("8ab8c8"))
    return t


def hazard(t, x0, y0, w, h):
    for y in range(y0, y0 + h):
        for x in range(x0, x0 + w):
            t.set(x, y, rgb("d8a020") if (x + y) // 3 % 2 else rgb("1c1a20"))


def mo_bay_sill(rng):
    """The outer door's sill: paving with a striped edge."""
    t = mo_bay_floor(rng)
    hazard(t, 11, 0, 4, 16)
    return t


def mo_bay_hauler(rng): return mo_hauler_dead(rng, mo_bay_floor)


def mo_bay_track_piece(mask):
    return lambda rng: mo_track(rng, mask, mo_bay_floor)


def mo_bay_roof(col, row, mouth=False):
    """The roof, by where the tile is in it: `col` and `row` are 0 at the
    west or north edge, 2 at the east or south, 1 between. `mouth` is over
    the way in, with a striped lip."""
    def draw(rng):
        t = Image(16, 16, rgb("a4a8b2"))
        t.rect(0, 0, 16, 1, rgb("c4c8d0"))                     # panel seams
        t.rect(0, 15, 16, 1, rgb("7c808c"))
        for x in (0, 8):
            t.rect(x, 0, 1, 16, rgb("8a8e9a"))
            t.rect(x + 1, 0, 1, 16, rgb("b8bcc6"))
        for _ in range(4):
            t.set(rng.randrange(16), rng.randrange(16), rgb("9a7468"))  # dust
        if row == 0: t.rect(0, 0, 16, 3, rgb("e4e6ea"))
        if col == 0: t.rect(0, 0, 3, 16, rgb("e4e6ea"))
        if col == 2: t.rect(12, 0, 4, 16, rgb("6a6e7a"))
        if row == 2: t.rect(0, 12, 16, 4, rgb("6a6e7a"))
        if mouth: hazard(t, 10, 0, 6, 16)
        return t
    return draw


MO_TILES += [mo_bay_floor, mo_bay_wall, mo_bay_inner, mo_bay_sill, mo_bay_hauler]
MO_TILES += [mo_bay_track_piece(mask) for mask in range(1, 16)]
MO_TILES += [mo_bay_roof(col, row) for row in range(3) for col in range(3)]
MO_TILES += [mo_bay_roof(2, 1, mouth=True)]


# Planetary defence's guns on the map, two tiles by two: four quarters aimed
# at the sky (up the screen), then the same four switched off, the barrels
# hanging down over the ring. Doug's brief (2026-12-24).
def mo_battery(corner, off):
    def tile(rng):
        t = Image(32, 32, rgb("5c5650"))
        dust = random.Random(77 + off)
        for _ in range(60):
            t.set(dust.randrange(32), dust.randrange(32), rgb("7a3a2a"))
        ellipse(t, 15.5, 19, 14.5, 11.5, rgb("16121f"))
        ellipse(t, 15.5, 18.5, 13.5, 10.5, rgb("7c746a"))
        ellipse(t, 15.5, 18, 13.5, 10, rgb("a49a8c"))
        ellipse(t, 15.5, 18.5, 11, 8, rgb("3c3834"))          # the pit it turns in
        gun = Image(32, 32)
        def barrels(y, h, muzzle):
            for x in (11, 17):
                gun.rect(x, y, 4, h, TOWER_STEEL)
                gun.rect(x, y, 1, h, rgb("9aa2b6"))
                gun.rect(x + 3, y, 1, h, TOWER_STEEL_DARK)
                gun.rect(x - 1 if x == 11 else x, muzzle, 5, 2, TOWER_STEEL_LIT)
                gun.rect(x + 1, muzzle, 2, 1, rgb("16121f"))
        if not off:
            barrels(2, 14, 2)
        gun.rect(8, 14, 16, 9, TOWER_STEEL)
        gun.rect(8, 14, 16, 1, TOWER_STEEL_LIT)
        gun.rect(8, 14, 1, 9, TOWER_STEEL_LIT)
        gun.rect(8, 21, 16, 2, TOWER_STEEL_DARK)
        gun.rect(14, 16, 4, 2, rgb("ff5a3c") if not off else rgb("16121f"))
        if off:
            barrels(18, 11, 27)
        t.blit(outlined(gun, rgb("16121f")), 0, 0)
        q = Image(16, 16)
        q.blit(t, -16 * (corner % 2), -16 * (corner // 2))
        return q
    return tile


MO_TILES += [mo_battery(corner, off) for off in (0, 1) for corner in range(4)]


# A raiding party's buggy from above, nose up, for the Molunis map. 16x16.
BUGGY_MAP_PAL = {
    "K": rgb("16121f"),
    "A": rgb("3c4150"),
    "V": rgb("a0ecff"),
    "W": rgb("1c1d24"),
    "R": rgb("c8302a"),
    "G": rgb("8a8f9c"),
}

BUGGY_MAP = [
    "................",
    "......KKKK......",
    ".....KAAAAK.....",
    "...KKKAVVAKKK...",
    "...KWKAAAAKWK...",
    "...KKKAAAAKKK...",
    ".....KARRAK.....",
    ".....KAAAAK.....",
    ".....KAGGAK.....",
    "...KKKAGGAKKK...",
    "...KWKAAAAKWK...",
    "...KKKAAAAKKK...",
    ".....KAAAAK.....",
    "......KKKK......",
    "................",
    "................",
]


# A Returner grav bike from above, nose up, for Throme's map at the port:
# a slim black dart with purple light round its edge. 16x16. Doug's brief
# (2026-12-20); the shape is invented.
GRAVBIKE_MAP_PAL = {
    "K": rgb("07060a"),
    "A": rgb("17151d"),
    "S": rgb("3a3550"),
    "V": rgb("b070ff"),
    "P": rgb("8a30e0", 170),
}

GRAVBIKE_MAP = [
    "................",
    ".......KK.......",
    "......KSAK......",
    "......KAAK......",
    ".....KAVVAK.....",
    ".....KAAAAK.....",
    "....PKASAAKP....",
    "....PKAAAAKP....",
    "...PKAAAAAAKP...",
    "...PKASAAAAKP...",
    "...PKAAAAAAKP...",
    "...PKAAKKAAKP...",
    "....PKKPPKKP....",
    ".....PP..PP.....",
    "................",
    "................",
]


# What Thomas comes to the port in, from above, nose up: a skiff's nose, half
# a hauler, plates that do not match, and a purple grav unit showing on
# every side. Doug's brief (2026-12-25): cobbled together, with a purple glow.
HEAP_PAL = {
    "K": rgb("120c12"),
    "R": rgb("8a4a34"),  # rusted plate
    "r": rgb("5e3026"),
    "S": rgb("8a90a0"),  # bare steel
    "s": rgb("565c6c"),
    "T": rgb("5a7a6a"),  # a panel off the Village's convoy
    "Y": rgb("d8a840"),  # rope and wire
    "V": rgb("c890ff"),  # the grav units
    "P": rgb("8a30e0", 170),
}

HEAP = [
    "................",
    ".....KKKK.......",
    "....KSSsRK......",
    "...PKSsRRKP.....",
    "..PVKSRRRKKKP...",
    "..PVKYRYrTTKVP..",
    "...PKRRrsTTKVP..",
    "...KKYKKKTTKP...",
    "..KSSKVVKYYKK...",
    "..KssKVVKTTRRK..",
    "..KSSYKKRRTRrK..",
    ".PVKsYRRRrYRrKP.",
    ".PVKKRRrrSSKKVP.",
    "..PPKrRKKSsKPVP.",
    "....KKKPPKKK.P..",
    "......PPPP......",
]


def molunis_sheet():
    rng = random.Random(4207)
    sheet = Image(16 * len(MO_TILES), 16)
    for i, fn in enumerate(MO_TILES):
        sheet.blit(fn(rng), i * 16, 0)
    return sheet


def hauler_sprite(dead=False):
    """A long-distance grav hauler from above, nose up. 16x16. No cockpit:
    a sensor band across the nose where a cockpit would be, three cargo pods
    behind, and the red-bordered yellow circle of its maker on the roof (all
    from the chapter 3 notes, which also have their minds long malfunctioned).
    A dead one is drawn dark."""
    body, lit, shade = (rgb("8a8478"), rgb("b8b0a0"), rgb("5a564e")) if not dead else (rgb("4a4842"), rgb("5a5852"), rgb("2e2c28"))
    sensor = rgb("5ad8ff") if not dead else rgb("1a2a30")
    t = Image(16, 16)
    t.rect(3, 1, 10, 14, rgb("16121f"))
    t.rect(4, 2, 8, 12, body)
    t.rect(4, 2, 8, 1, lit)
    t.rect(11, 3, 1, 11, shade)
    t.rect(5, 3, 6, 1, sensor)                         # the sensor band
    for y in (6, 9, 12):
        t.rect(4, y, 8, 1, shade)                      # seams between the pods
    t.rect(6, 7, 4, 3, rgb("c8302a"))                  # the insignia: red ring
    t.rect(7, 8, 2, 1, rgb("ffd040"))                  # yellow circle
    for y in (3, 8, 13):
        t.set(2, y, rgb("5a9aff") if not dead else rgb("2a2e3a"))  # grav glow
        t.set(13, y, rgb("5a9aff") if not dead else rgb("2a2e3a"))
    return t


# The Orion from above, nose up. 16x16. Green panelling patched with wood,
# black-framed windows at the front, a glass dome, blue runes glowing along
# the underside (all from the vehicle notes).
ORION_PAL = {
    "K": rgb("16121f"),
    "G": rgb("4e8a5c"),  # panelling
    "g": rgb("356446"),
    "W": rgb("0c1018"),  # windows
    "D": rgb("a8d8e8"),  # dome
    "P": rgb("8a6444"),  # wood patch
    "b": rgb("5a9aff"),  # rune glow
}

ORION = [
    "....KKKKKKKK....",
    "...KGGGGGGGGK...",
    "..bKGWWGGWWGKb..",
    "..bKGWWGGWWGKb..",
    "...KGGGGGGGGK...",
    "...KGgGGGGgGK...",
    "..bKGGGDDGGGKb..",
    "..bKGGGDDGGGKb..",
    "...KGGGGGGGGK...",
    "...KGPPGGGGGK...",
    "..bKGPPGGGgGKb..",
    "..bKGGGGGGGGKb..",
    "...KGGGGGPPGK...",
    "...KgGGGGPPgK...",
    "..bKKggggggKKb..",
    "....KKKKKKKK....",
]

# A Protomac grav bike and rider from above, nose up. 16x16. Camouflaged
# rider with goggles and a bio-light at the front, per the faction notes.
BIKE_PAL = {
    "K": rgb("16121f"),
    "M": rgb("6a7080"),  # bike body
    "L": rgb("e8ffd0"),  # bio-light
    "H": rgb("9aa0b0"),  # handlebars
    "C": rgb("5c6e52"),  # rider
    "c": rgb("3e4c3e"),
    "G": rgb("b8f0d8"),  # goggles
    "r": rgb("ff7a5a"),  # rune orb
}

BIKE = [
    "................",
    "................",
    ".......LL.......",
    "......KLLK......",
    "......KMMK......",
    ".....KMMMMK.....",
    "....HKMCCMKH....",
    ".....KCGGCK.....",
    ".....KCCCCK.....",
    ".....KCCCCK.....",
    ".....KMccMK.....",
    "......KMMK......",
    "......KMMK......",
    "......KrrK......",
    ".......KK.......",
    "................",
]


# The Epsilon's skiff, seen from above, nose up: what runs the Orion down
# on the burning map. Invented.
SKIFF_PAL = {
    "K": rgb("16121f"),
    "R": rgb("b0201c"), "r": rgb("e04a3a"), "d": rgb("6e1216"),
    "Y": rgb("ffd27a"),  # its crystal light
    "G": rgb("3a1a1a"),
}

SKIFF = [
    "................",
    ".......KK.......",
    "......KYYK......",
    "......KrrK......",
    ".....KrRRrK.....",
    ".....KRGGRK.....",
    "....KRRGGRRK....",
    "....KRdRRdRK....",
    "...KRRdRRdRRK...",
    "...KRddRRddRK...",
    "...KdKdRRdKdK...",
    "...KK.KddK.KK...",
    "......KYYK......",
    ".......KK.......",
    "................",
    "................",
]


# --------------------------------------------------------------------------
# The Epsilon encampment, in an area: their tents, red cloth on poles, and
# the jail's bars. The tents are decoration (nothing stands on cloth).
# Invented, after the red robes.
# --------------------------------------------------------------------------

def etent_panel(rng, lit):
    t = Image(16, 16, rgb("6a1414"))
    t.rect(0, 0, 1, 16, rgb("8a2420"))
    t.rect(15, 0, 1, 16, rgb("4a0c0e"))
    t.rect(7, 0, 1, 16, rgb("4a0c0e"))
    for _ in range(3):
        x, y = rng.randrange(1, 13), rng.randrange(1, 14)
        t.rect(x, y, 3, 1, rgb("7a1c1a"))
    if lit:
        # Crystal light inside, showing through a seam.
        t.rect(6, 4, 3, 8, rgb("b04a3a"))
        t.rect(7, 2, 1, 12, rgb("ffb0a0"))
        t.rect(7, 5, 1, 6, rgb("ffe0c8"))
    return t


def tile_etent(rng):
    return etent_panel(rng, False)


def tile_etent_lit(rng):
    return etent_panel(rng, True)


def tile_etent_peak(rng):
    """The sloping top of a tent: cloth below the slope, open sky above."""
    t = Image(16, 16)
    for y in range(16):
        for x in range(16):
            if y >= abs(x - 7.5) * 1.6 - 4:
                t.set(x, y, rgb("6a1414"))
    for x in range(16):
        t.set(x, max(0, int(abs(x - 7.5) * 1.6 - 4)), rgb("a83a30"))
    t.rect(7, 0, 2, 3, rgb("c8a040"))  # the pole through the top
    return t


def tile_bars(rng):
    """A cell's bars: dark iron, the space between them clear."""
    t = Image(16, 16)
    for x in (1, 6, 11):
        t.rect(x, 0, 2, 16, rgb("2a2a30"))
        t.rect(x, 0, 1, 16, rgb("6a6a74"))
    return t


def tile_bars_top(rng):
    t = tile_bars(rng)
    t.rect(0, 0, 16, 3, rgb("2a2a30"))
    t.rect(0, 0, 16, 1, rgb("6a6a74"))
    return t


TILES += [tile_etent, tile_etent_lit, tile_etent_peak, tile_bars, tile_bars_top]


# --------------------------------------------------------------------------
# Inside the sandworm of the deep Sodam: wet flesh. The floor is ridged and
# glistening, the roof hangs in folds, and the wall at the far end is a
# knot of muscle. Invented.
# --------------------------------------------------------------------------

FLESH, FLESH_LIT, FLESH_DARK, FLESH_WET = rgb("8a3a3a"), rgb("c86a5a"), rgb("4a1420"), rgb("f0b0a0")


def tile_flesh(rng):
    t = Image(16, 16, FLESH)
    t.rect(0, 0, 16, 2, FLESH_LIT)
    for x in range(0, 16, 5):                       # ridges across the floor
        t.rect(x, 2, 1, 14, FLESH_DARK)
    for _ in range(5):
        t.set(rng.randrange(16), rng.randrange(3, 16), rgb("6a2a30"))
    t.set(rng.randrange(1, 15), 0, FLESH_WET)       # a glint of wet
    t.set(rng.randrange(1, 15), 1, FLESH_WET)
    return t


def tile_flesh_deep(rng):
    t = Image(16, 16, rgb("5a1e28"))
    for _ in range(10):
        t.set(rng.randrange(16), rng.randrange(16), FLESH_DARK)
    for x in range(2, 16, 5):
        t.rect(x, 0, 1, 16, rgb("4a1420"))
    return t


def tile_flesh_roof(rng):
    """The roof: folds hanging down, wet on their lower edges."""
    t = Image(16, 16, rgb("5a1e28"))
    for x in range(16):
        y = 11 + round(3 * math.sin(x * math.pi / 8))   # a fold, meeting itself at the tile's edge
        t.rect(x, y, 1, 16 - y, rgb("2a0a12"))
        t.set(x, y - 1, FLESH)
        t.set(x, y - 2, FLESH_LIT if x % 4 else FLESH_WET)
    for _ in range(6):
        t.set(rng.randrange(16), rng.randrange(8), FLESH_DARK)
    return t


def tile_flesh_wall(rng):
    """A knot of muscle: fibres in bands, bunched."""
    t = Image(16, 16, rgb("7a2a34"))
    for y in range(0, 16, 4):
        for x in range(16):
            t.set(x, y + round(math.sin((x + y) * 0.7)), rgb("4a1420"))
            t.set(x, y + 1 + round(math.sin((x + y) * 0.7)), rgb("a84a4a"))
    t.set(rng.randrange(16), rng.randrange(16), FLESH_WET)
    return t


TILES += [tile_flesh, tile_flesh_deep, tile_flesh_roof, tile_flesh_wall]


def tile_grate(rng):
    """A grating in the tower's floor, over the head of each flight of
    steps: open bars, a thin lit edge on top. It can be jumped up through
    from below and stood on (level.js, ONE_WAY). Invented."""
    t = Image(16, 16)
    t.rect(0, 0, 16, 2, FAC_METAL)
    t.rect(0, 0, 16, 1, FAC_METAL_LIT)
    t.rect(0, 2, 16, 1, FAC_METAL_DARK)
    for x in range(1, 16, 3):
        t.rect(x, 3, 1, 3, FAC_METAL_DARK)
    t.rect(0, 6, 16, 1, FAC_METAL_DARK)
    return t


TILES += [tile_grate]


# --------------------------------------------------------------------------
# Inside the Returners' last ship (level.js, buildShip): black and sleek,
# sparse and military. Gloss-black wall panels, thin conduits along the top,
# a grating underfoot, and every so often an access panel framed in
# black-and-yellow hazard stripes. Doug's brief (2026-12-19); invented.
# --------------------------------------------------------------------------

SHIP_BLACK, SHIP_SHEEN, SHIP_EDGE, SHIP_SEAM = rgb("0c0d10"), rgb("181a20"), rgb("262a32"), rgb("050506")
SHIP_PIPE, SHIP_PIPE_LIT = rgb("23272e"), rgb("3a404a")
HAZARD_Y, HAZARD_K = rgb("d0a82a"), rgb("121214")


def tile_ship_wall(rng):
    """A gloss-black panel: a seam at its edge and a faint sheen across it."""
    t = Image(16, 16, SHIP_BLACK)
    t.rect(0, 0, 1, 16, SHIP_SEAM)
    t.rect(0, 15, 16, 1, SHIP_SEAM)
    for i in range(6):                                        # the sheen, a slanted line
        t.set(4 + i, 11 - i, SHIP_SHEEN)
    t.set(13, 2, SHIP_SHEEN)
    return t


def tile_ship_panel(rng):
    """An access panel in the wall, framed in hazard stripes."""
    t = tile_ship_wall(rng)
    for y in range(2, 14):
        for x in range(2, 14):
            if x in (2, 13) or y in (2, 13):
                t.set(x, y, HAZARD_Y if (x + y) // 2 % 2 else HAZARD_K)
    t.rect(4, 4, 8, 8, SHIP_SHEEN)
    t.rect(4, 4, 8, 1, SHIP_EDGE)
    t.rect(10, 7, 1, 2, SHIP_SEAM)                            # its catch
    return t


def tile_ship_conduit(rng):
    """The top of the wall: two thin conduits running along under the ceiling, and a clamp."""
    t = tile_ship_wall(rng)
    for y in (2, 6):
        t.rect(0, y, 16, 2, SHIP_PIPE)
        t.rect(0, y, 16, 1, SHIP_PIPE_LIT)
    t.rect(7, 1, 2, 8, SHIP_EDGE)
    if rng.random() < 0.3:
        t.set(8, 11, rgb("3a8aa0"))                          # a status pip, dim
    return t


def tile_ship_strip(rng):
    """The same, with a strip of cold light under the conduits: one now and then."""
    t = tile_ship_conduit(rng)
    t.rect(2, 10, 12, 1, rgb("8ab4c8"))
    t.rect(2, 11, 12, 1, rgb("2a3a44"))
    return t


def tile_ship_ceiling(rng):
    """The ceiling: black, with a hard lit edge where it meets the corridor."""
    t = Image(16, 16, SHIP_SEAM)
    t.rect(0, 13, 16, 2, SHIP_BLACK)
    t.rect(0, 15, 16, 1, SHIP_EDGE)
    t.rect(0, 0, 1, 13, SHIP_BLACK)
    return t


def tile_ship_floor(rng):
    """A grating underfoot: bars over the dark, a lit edge along the top."""
    t = Image(16, 16, SHIP_SEAM)
    t.rect(0, 0, 16, 2, SHIP_PIPE)
    t.rect(0, 0, 16, 1, SHIP_PIPE_LIT)
    for x in range(0, 16, 3):
        t.rect(x, 2, 1, 11, SHIP_PIPE)
    t.rect(0, 7, 16, 1, SHIP_PIPE)
    t.rect(0, 13, 16, 3, SHIP_BLACK)
    return t


def tile_ship_base(rng):
    t = Image(16, 16, SHIP_BLACK)
    t.rect(0, 0, 16, 1, SHIP_SEAM)
    t.rect(7, 1, 1, 15, SHIP_SEAM)
    return t


def tile_ship_block(rng):
    """A locker bolted to the deck, matte black with a hazard band: cover, and a step up."""
    t = Image(16, 16, SHIP_SHEEN)
    t.rect(0, 0, 16, 1, SHIP_EDGE)
    t.rect(0, 0, 1, 16, SHIP_EDGE)
    t.rect(15, 0, 1, 16, SHIP_SEAM)
    t.rect(0, 15, 16, 1, SHIP_SEAM)
    for x in range(1, 15):
        t.set(x, 3, HAZARD_Y if x // 2 % 2 else HAZARD_K)
        t.set(x, 4, HAZARD_Y if (x + 1) // 2 % 2 else HAZARD_K)
    t.rect(3, 8, 10, 1, SHIP_SEAM)
    t.set(12, 11, rgb("ff5a3c"))
    return t


TILES += [tile_ship_wall, tile_ship_panel, tile_ship_conduit, tile_ship_strip,
          tile_ship_ceiling, tile_ship_floor, tile_ship_base, tile_ship_block]


# --------------------------------------------------------------------------
# The bridge of the same ship, on the way up to Soltaris (level.js,
# buildDeck): the corridor's black panels, with big screens set into the
# walls, consoles along the floor and the pilot's seat in the bow. The windows
# are holes in the wall: the starfield behind them is drawn by the game
# (backdrop.js, 'space'). Doug's brief (2026-12-21); invented.
# --------------------------------------------------------------------------

DISPLAY_BG, DISPLAY_LINE, DISPLAY_DIM, DISPLAY_HOT = rgb("061418"), rgb("4ac8d8"), rgb("1a5a64"), rgb("d8fcff")


def display_frame(t):
    """The bezel round a screen's tile: screens are walls of tiles, a seam between each."""
    t.rect(0, 0, 16, 1, SHIP_SEAM)
    t.rect(0, 0, 1, 16, SHIP_SEAM)
    t.rect(0, 15, 16, 1, SHIP_EDGE)
    t.rect(15, 0, 1, 16, SHIP_EDGE)


def tile_ship_display(rng):
    """A big screen's tile: rows of readout, a few of them bright."""
    t = Image(16, 16, DISPLAY_BG)
    for y in range(3, 14, 2):
        w = rng.randrange(3, 12)
        t.rect(2, y, w, 1, DISPLAY_HOT if rng.random() < 0.15 else DISPLAY_LINE if rng.random() < 0.6 else DISPLAY_DIM)
    display_frame(t)
    return t


def tile_ship_display_b(rng):
    """The same screen a moment later: a trace across it, and a grid. The game swaps the two now and then."""
    t = Image(16, 16, DISPLAY_BG)
    for x in range(2, 15, 4):
        t.rect(x, 2, 1, 12, DISPLAY_DIM)
    y = 8
    for x in range(1, 15):
        y = max(3, min(12, y + rng.choice((-2, -1, 0, 1, 2))))
        t.set(x, y, DISPLAY_LINE)
    t.set(rng.randrange(3, 13), rng.randrange(3, 13), DISPLAY_HOT)
    display_frame(t)
    return t


def tile_ship_console(rng):
    """A console at the foot of the wall: a slanted desk of lit keys on a black pedestal."""
    t = tile_ship_wall(rng)
    t.rect(1, 5, 14, 3, SHIP_EDGE)                            # the slanted top
    t.rect(1, 5, 14, 1, SHIP_PIPE_LIT)
    for x in range(2, 14, 2):
        t.set(x, 6, [DISPLAY_LINE, rgb("ffd866"), rgb("ff5a3c"), DISPLAY_DIM][rng.randrange(4)])
    t.rect(3, 8, 10, 8, SHIP_SHEEN)                           # the pedestal
    t.rect(3, 8, 10, 1, SHIP_SEAM)
    t.rect(7, 10, 2, 4, SHIP_SEAM)
    return t


def tile_ship_seat(rng):
    """The pilot's seat: a high black back and a headrest, side on."""
    t = tile_ship_wall(rng)
    t.rect(4, 1, 5, 11, SHIP_EDGE)                            # the back
    t.rect(5, 2, 3, 9, SHIP_SHEEN)
    t.rect(4, 11, 9, 2, SHIP_EDGE)                            # the seat
    t.rect(4, 11, 9, 1, SHIP_PIPE_LIT)
    t.rect(7, 13, 2, 3, SHIP_SEAM)                            # its pillar
    t.rect(3, 15, 10, 1, SHIP_PIPE)
    t.set(9, 6, rgb("ff5a3c"))                                # a lit stud on the arm
    return t


def tile_ship_medical(rng):
    """The medical station on the bridge: a console in white, a red cross lit on its face.
    Doug's brief (2026-12-21): a medical-coded console; the look is invented."""
    t = tile_ship_wall(rng)
    white, shade = rgb("d8dce4"), rgb("9aa0ac")
    t.rect(1, 5, 14, 3, shade)                                # the slanted top
    t.rect(1, 5, 14, 1, white)
    for x in range(2, 14, 3):
        t.set(x, 6, rgb("7ae8ff"))
    t.rect(3, 8, 10, 8, white)                                # the pedestal
    t.rect(3, 8, 10, 1, shade)
    t.rect(7, 9, 2, 6, rgb("e0302a"))                         # the cross
    t.rect(5, 11, 6, 2, rgb("e0302a"))
    return t


TILES += [tile_ship_display, tile_ship_display_b, tile_ship_console, tile_ship_seat, tile_ship_medical]


# --------------------------------------------------------------------------
# The barracks on Molunis, north of the concourse: the settlement's garrison,
# left in a hurry. Drab prefab walls, war banners with a yellow circle over
# black chevrons by turns with the concourse's own (tile_bk_banner_top), racks with nothing in them, bunks
# stacked two and three high, overturned bunks for cover, rubbish
# everywhere, and at the far end the crystal rack somebody tore open. Doug's
# brief (2026-12-21); the look is invented.
# --------------------------------------------------------------------------

BK_WALL, BK_SEAM, BK_EDGE, BK_DARK = rgb("3e4234"), rgb("2a2c22"), rgb("545a46"), rgb("1e2018")
BK_STEEL, BK_STEEL_LIT, BK_STEEL_DARK = rgb("5a5e5a"), rgb("8a8e86"), rgb("34362f")
BK_CLOTH, BK_CLOTH_LIT, BK_CLOTH_DARK = rgb("8a8466"), rgb("a8a282"), rgb("5e5a44")


def tile_bk_wall(rng):
    """Prefab wall panels, olive drab, bolted at the seams."""
    t = Image(16, 16, BK_WALL)
    t.rect(0, 0, 16, 1, BK_EDGE)
    t.rect(0, 15, 16, 1, BK_SEAM)
    t.rect(15, 0, 1, 16, BK_SEAM)
    for y in (2, 13):
        t.set(2, y, BK_EDGE)
        t.set(13, y, BK_EDGE)
    for _ in range(3):                                        # scuffs
        t.set(rng.randrange(1, 15), rng.randrange(1, 15), BK_DARK)
    return t


def war_banner(rng, bottom):
    """A war banner on the wall: dark red, the yellow circle ringed in
    black with a red middle, and black chevrons under it. Torn at the foot."""
    t = tile_bk_wall(rng)
    red, red_lit, red_dark = rgb("7a1e1a"), rgb("9a2e26"), rgb("4a100e")
    t.rect(3, 0, 10, 16, red)
    t.rect(3, 0, 1, 16, red_lit)
    t.rect(12, 0, 1, 16, red_dark)
    if not bottom:
        t.rect(2, 0, 12, 2, BK_STEEL_DARK)                    # the pole it hangs from
        t.rect(2, 0, 12, 1, BK_STEEL_LIT)
        ellipse(t, 7.5, 9, 3.8, 3.8, rgb("16121f"))
        ellipse(t, 7.5, 9, 3.0, 3.0, rgb("ffd040"))
        ellipse(t, 7.5, 9, 1.2, 1.2, rgb("c8322c"))
    else:
        for y in (1, 5):                                      # chevrons
            for i in range(4):
                t.rect(4 + i, y + i, 1, 2, rgb("16121f"))
                t.rect(11 - i, y + i, 1, 2, rgb("16121f"))
        for x in range(3, 13):                                # a ragged foot
            cut = rng.randrange(1, 5)
            for y in range(16 - cut, 16):
                t.set(x, y, BK_WALL)
    return t


def tile_war_banner_top(rng): return war_banner(rng, False)
def tile_war_banner_bottom(rng): return war_banner(rng, True)


def gun_rack(rng, bottom):
    """A gun rack on the wall, empty: steel uprights, cradles for four
    rifles, and the pale stencils where the rifles used to hang."""
    t = tile_bk_wall(rng)
    t.rect(1, 0, 14, 16, BK_DARK)
    t.rect(1, 0, 1, 16, BK_STEEL)
    t.rect(14, 0, 1, 16, BK_STEEL)
    ghost = rgb("4e5444")
    for x in (3, 6, 9, 12):
        if not bottom:
            t.rect(x, 2, 1, 14, ghost)                        # where a barrel stood
            t.rect(x - 1, 4, 3, 1, BK_STEEL_LIT)              # its clip
        else:
            t.rect(x, 0, 1, 7, ghost)
            t.rect(x - 1, 7, 2, 4, ghost)                     # where a stock sat
            t.rect(x - 1, 11, 3, 2, BK_STEEL)                 # the cradle
            t.rect(x - 1, 11, 3, 1, BK_STEEL_LIT)
    if bottom:
        t.rect(1, 14, 14, 2, BK_STEEL_DARK)
    else:
        t.rect(1, 0, 14, 1, BK_STEEL_LIT)
    return t


def tile_gun_rack_top(rng): return gun_rack(rng, False)
def tile_gun_rack_bottom(rng): return gun_rack(rng, True)


def bunk(rng, right):
    """Half of a bunk two tiles long, one of a stack: a steel frame, a bare
    mattress, and nobody in it. The post is at the outer end."""
    t = tile_bk_wall(rng)
    t.rect(0, 9, 16, 4, BK_CLOTH)                             # the mattress
    t.rect(0, 9, 16, 1, BK_CLOTH_LIT)
    t.rect(0, 12, 16, 1, BK_CLOTH_DARK)
    t.rect(0, 13, 16, 2, BK_STEEL)                            # the rail under it
    t.rect(0, 13, 16, 1, BK_STEEL_LIT)
    px = 14 if right else 0
    t.rect(px, 0, 2, 16, BK_STEEL)                            # the post
    t.rect(px, 0, 1, 16, BK_STEEL_LIT)
    if rng.random() < 0.5:                                    # a stain, or a tear
        t.rect(rng.randrange(3, 11), 10, 3, 1, BK_CLOTH_DARK)
    return t


def tile_bunk_left(rng): return bunk(rng, False)
def tile_bunk_right(rng): return bunk(rng, True)


def overturned(rng, top):
    """A bunk tipped on its side, frame toward the room: cover. Solid. A
    stack of two is two high."""
    t = Image(16, 16)
    t.rect(1, 0, 14, 16, BK_CLOTH_DARK)                       # the mattress, behind
    t.rect(2, 0, 12, 16, BK_CLOTH)
    t.rect(0, 0, 2, 16, BK_STEEL)                             # the frame
    t.rect(14, 0, 2, 16, BK_STEEL)
    t.rect(0, 0, 1, 16, BK_STEEL_LIT)
    for y in (3, 8, 13):                                      # slats
        t.rect(2, y, 12, 1, BK_STEEL_DARK)
    if top:
        t.rect(0, 0, 16, 2, BK_STEEL)
        t.rect(0, 0, 16, 1, BK_STEEL_LIT)
    else:
        t.rect(0, 15, 16, 1, BK_STEEL_DARK)
    return t


def tile_bunk_over(rng): return overturned(rng, False)
def tile_bunk_over_top(rng): return overturned(rng, True)


def tile_litter(rng):
    """Rubbish on the floor in front of the wall: a boot, a helmet,
    papers, a ration tin."""
    t = tile_bk_wall(rng)
    ellipse(t, 4, 13, 3, 2.5, rgb("4a5a3a"))                  # a helmet
    t.rect(1, 14, 7, 2, rgb("2e3824"))
    t.rect(9, 12, 5, 3, rgb("2a2018"))                        # a boot
    t.rect(12, 9, 2, 4, rgb("2a2018"))
    for _ in range(4):                                        # papers
        x, y = rng.randrange(0, 13), rng.randrange(8, 14)
        t.rect(x, y, 3, 2, rgb("c8c4b0"))
    t.rect(7, 14, 2, 2, rgb("8a8e86"))                        # a tin
    return t


def vial_rack(rng, bottom):
    """The crystal rack at the far end: a steel cabinet of cradles, its door
    wrenched off its hinge and hanging, most cradles empty, two still lit.
    Below, glints of what fell."""
    t = tile_bk_wall(rng)
    t.rect(1, 0, 14, 16, BK_STEEL_DARK)
    t.rect(1, 0, 1, 16, BK_STEEL)
    t.rect(14, 0, 1, 16, BK_STEEL)
    glow = rgb("7ae8ff")
    for row, y in enumerate((3, 9) if not bottom else (1,)):
        for i, x in enumerate((3, 6, 9, 12)):
            t.rect(x, y, 2, 4, BK_DARK)                       # a cradle
            if not bottom and (row, i) in ((0, 2), (1, 0)):
                t.rect(x, y + 1, 2, 3, glow)                  # still lit: what is left
    if not bottom:
        t.rect(1, 0, 14, 1, BK_STEEL_LIT)
        t.rect(14, 1, 2, 13, BK_STEEL)                        # the door, hanging open
        t.rect(15, 1, 1, 13, BK_STEEL_LIT)
    else:
        t.rect(1, 6, 14, 1, BK_STEEL)
        t.rect(14, 0, 2, 9, BK_STEEL)
        t.rect(11, 12, 2, 1, glow)
        t.rect(0, 13, 16, 3, rgb("2a2c22"))
        for x, y in ((3, 13), (9, 14), (12, 13)):             # fallen vials in the rubbish
            t.rect(x, y, 2, 1, glow)
            t.set(x, y - 1, rgb("d8f8ff"))
    return t


def tile_vial_rack_top(rng): return vial_rack(rng, False)
def tile_vial_rack_bottom(rng): return vial_rack(rng, True)


def tile_bk_hanger(rng):
    """The wall behind a gun hung from the ceiling: the two steel rods it hangs by."""
    t = tile_bk_wall(rng)
    for x in (5, 10):
        t.rect(x, 0, 1, 16, BK_STEEL)
        t.set(x, rng.randrange(2, 14), BK_STEEL_LIT)
    return t


TILES += [tile_bk_wall, tile_war_banner_top, tile_war_banner_bottom, tile_gun_rack_top, tile_gun_rack_bottom,
          tile_bunk_left, tile_bunk_right, tile_bunk_over, tile_bunk_over_top, tile_litter,
          tile_vial_rack_top, tile_vial_rack_bottom, tile_bk_hanger]


# --------------------------------------------------------------------------
# The greenhouse on Molunis, inside the one dome still whole: a tall glass
# hall gone wild. Planting beds, overgrowth up the panes, vines hanging from
# the frames, trellis walkways, fruit, and a rack of garden tools at the
# far end. Doug's brief (2026-12-21); the look is invented. The glass
# itself is the concourse's.
# --------------------------------------------------------------------------

LEAF, LEAF_LIT, LEAF_DARK, STEM = rgb("3a7a3a"), rgb("5aa04a"), rgb("1e4a24"), rgb("4a3a22")
SOIL, SOIL_DARK = rgb("4a3022"), rgb("2e1c14")


def leaves(t, rng, n, x0=0, y0=0, w=16, h=16):
    for _ in range(n):
        x, y = x0 + rng.randrange(w), y0 + rng.randrange(h)
        c = rng.choice((LEAF, LEAF, LEAF_LIT, LEAF_DARK))
        t.rect(x, y, 2, 1, c)
        t.set(x, y + 1, c)


def tile_gh_floor(rng):
    """A path of pale tiles, soil and moss in the joints."""
    t = Image(16, 16, rgb("9a9484"))
    t.rect(0, 0, 16, 1, rgb("c8c0ac"))
    t.rect(7, 1, 1, 15, SOIL)
    t.rect(0, 8, 16, 1, SOIL)
    for x in (2, 11, 13):
        t.set(x, 0, LEAF_LIT)                                 # moss creeping over the edge
    t.rect(8, 9, 8, 7, rgb("8a8474"))
    return t


def tile_gh_soil(rng):
    t = Image(16, 16, SOIL_DARK)
    for _ in range(10):
        t.set(rng.randrange(16), rng.randrange(16), SOIL)
    return t


def tile_planter(rng):
    """A raised bed: a steel box of soil with plants spilling over. Solid."""
    t = Image(16, 16)
    t.rect(0, 5, 16, 11, rgb("5a5e5a"))
    t.rect(0, 5, 16, 1, rgb("8a8e86"))
    t.rect(1, 6, 14, 3, SOIL)
    t.rect(0, 15, 16, 1, rgb("34362f"))
    for x in range(0, 16, 3):                                 # what grows in it
        h = rng.randrange(2, 6)
        t.rect(x, 5 - h, 1, h, STEM)
        t.rect(x - 1, 5 - h, 3, 2, rng.choice((LEAF, LEAF_LIT)))
    leaves(t, rng, 4, 0, 6, 16, 6)                            # spilling over the side
    return t


def tile_overgrowth(rng):
    """A tangle of leaves against the glass. Decoration; it lets the light through here and there."""
    t = tile_glass(rng)
    t.rect(3, 0, 2, 16, STEM)
    t.rect(10, 0, 2, 16, STEM)
    leaves(t, rng, 38)
    return t


def tile_overgrowth_top(rng):
    """The top of the tangle: fronds against the glass."""
    t = tile_glass(rng)
    t.rect(3, 8, 2, 8, STEM)
    t.rect(10, 5, 2, 11, STEM)
    leaves(t, rng, 18, 0, 6, 16, 10)
    for x, y in ((2, 7), (9, 4), (12, 3)):
        t.rect(x, y, 3, 2, LEAF_LIT)
    return t


def tile_vines(rng):
    """Vines hanging from the frames, over the glass."""
    t = tile_glass(rng)
    for x in (2, 7, 12):
        length = rng.randrange(8, 17)
        for y in range(length):
            t.set(x + (y // 4) % 2, y, LEAF_DARK if y % 3 else LEAF)
        t.rect(x - 1, length - 2, 3, 2, LEAF_LIT)
    return t


def tile_trellis(rng):
    """A trellis walkway: a thin lattice deck, overgrown. Stood on, jumped up through."""
    t = Image(16, 16)
    t.rect(0, 0, 16, 3, rgb("6a5a3a"))
    t.rect(0, 0, 16, 1, rgb("9a8a5a"))
    for x in range(1, 16, 4):
        t.rect(x, 3, 1, 3, rgb("4a3e28"))                     # the lattice under it
    leaves(t, rng, 6, 0, 0, 16, 5)
    for x in (4, 13):
        t.rect(x, 3, 1, rng.randrange(4, 10), LEAF_DARK)      # tendrils
    return t


def tile_fruit(rng):
    """A bush heavy with fruit, near the end: the food."""
    t = tile_glass(rng)
    ellipse(t, 8, 9, 7, 6.5, LEAF_DARK)
    ellipse(t, 7, 8, 5.5, 5, LEAF)
    leaves(t, rng, 8, 2, 3, 12, 10)
    for x, y in ((4, 7), (9, 5), (11, 10), (6, 11), (12, 6)):
        t.rect(x, y, 2, 2, rgb("e0702a"))
        t.set(x, y, rgb("ffb060"))
    t.rect(7, 14, 2, 2, STEM)
    return t


def garden_rack(rng, bottom):
    """A rack of garden tools against the glass: a hoe, a rake, shears, a
    pruning hook, a spade. In the bottom half, on its shelf, a vial."""
    t = tile_glass(rng)
    t.rect(1, 0, 1, 16, rgb("5a5e5a"))
    t.rect(14, 0, 1, 16, rgb("5a5e5a"))
    handle, metal = rgb("8a6a3a"), rgb("b8c0c8")
    if not bottom:
        t.rect(1, 2, 14, 1, rgb("8a8e86"))                    # the bar they hang from
        for x in (3, 6, 9, 12):
            t.rect(x, 3, 1, 13, handle)
        t.rect(2, 3, 3, 1, metal)                             # hoe
        for i in range(4):
            t.set(5 + i % 2, 3 + i, metal)                    # rake teeth
        t.rect(9, 4, 2, 3, metal)                             # shears
        t.rect(12, 3, 2, 1, metal)                            # the hook
        t.set(13, 4, metal)
    else:
        for x in (3, 6, 9, 12):
            t.rect(x, 0, 1, 8, handle)
        t.rect(11, 6, 3, 3, metal)                            # the spade's blade
        t.rect(1, 11, 14, 2, rgb("5a5e5a"))                   # the shelf
        t.rect(1, 11, 14, 1, rgb("8a8e86"))
        t.rect(6, 7, 2, 4, rgb("7ae8ff"))                     # the vial
        t.set(6, 7, rgb("ffffff"))
        t.rect(6, 6, 2, 1, rgb("5a5e5a"))
        t.rect(2, 13, 2, 3, rgb("5a5e5a"))                    # its feet
        t.rect(12, 13, 2, 3, rgb("5a5e5a"))
    return t


def tile_garden_rack_top(rng): return garden_rack(rng, False)
def tile_garden_rack_bottom(rng): return garden_rack(rng, True)


TILES += [tile_gh_floor, tile_gh_soil, tile_planter, tile_overgrowth, tile_overgrowth_top,
          tile_vines, tile_trellis, tile_fruit, tile_garden_rack_top, tile_garden_rack_bottom]


# --------------------------------------------------------------------------
# Alan Zackary, rescued from the Epsilon's jail. From his notes: a young
# man, attractive, a crystal engineer who carries talking equipment, an
# omnitool among it (the intelligent wrench). Fair hair, the mechanic's
# coveralls, the goggles and the tool belt are invented.
# --------------------------------------------------------------------------

ALAN_PAL = {
    "K": rgb("16121f"),
    "H": rgb("c8a050"), "h": rgb("e4c470"),
    "S": rgb("e4b896"), "s": rgb("b48a6a"),
    "E": rgb("4a8a6a"),
    "G": rgb("7ae8ff"),  # goggle lenses
    "g": rgb("3a4450"),  # goggle strap
    "U": rgb("3e6a74"), "u": rgb("5a8e96"),  # coveralls
    "B": rgb("6a4a2a"),  # tool belt
    "W": rgb("b0b8c4"),  # tools
    "t": rgb("34595f"),
    "P": rgb("3e6a74"), "p": rgb("2c4e56"),
    "O": rgb("3a2c22"), "o": rgb("2a201a"),
}

ALAN_HEAD = [
    ".....KKKKK......",
    "...KKhHHhHKK....",
    "..KHhHHHhHHHK...",
    "..KgGGgggGGgK...",
    "..KHHHSSSSSSK...",
    "..KHHSSSESSSK...",
    "...KHSSSSSSSK...",
    "...KKsSSSSSK....",
    "....KKsSSSK.....",
    ".....KKSSK......",
]

ALAN_TORSO = [
    "...KKUUUUUKK....",
    "..KuUUUUUUUuK...",
    "..KuUUuUUUUuK...",
    "...KUUuUUUUUK...",
    "...KUUuUUUUUK...",
    "...KUUuUUUUK....",
    "...KBWBBBWBK....",
    "...KUUUUUUUK....",
    "...KUuUUUuUK....",
    "...KUUUUUUUK....",
]

# Throwing: the arm out, the omnitool leaving his hand.
ARM_THROW = ARM_FORWARD + [(12, 14, "W"), (13, 13, "W"), (13, 12, "K"), (12, 12, "W"), (14, 13, "K")]

ALAN = Character(ALAN_PAL, ALAN_HEAD, ALAN_TORSO, attack_arm=ARM_THROW)


# --------------------------------------------------------------------------
# The encampment from above. Tiles for its map (src/camp.js); the order is
# part of the contract with it (tile id = column + 1). Red tents in rows
# with trodden ways between them, the shimmering field round the whole,
# and fire outside it. Invented.
# --------------------------------------------------------------------------

def cp_ground(rng):
    t = Image(16, 16, rgb("2a1e1a"))
    for _ in range(12):
        t.set(rng.randrange(16), rng.randrange(16), rgb("34261f"))
    for _ in range(6):
        t.set(rng.randrange(16), rng.randrange(16), rgb("1e1512"))
    return t


def cp_ground_b(rng):
    t = cp_ground(rng)
    for x, y in ((3, 4), (4, 4), (10, 9), (11, 9), (12, 10), (6, 13)):  # footprints
        t.set(x, y, rgb("181010"))
    return t


def cp_tent(rng, base, lit, shade, glow=None):
    """A tent from above: a peaked roof, its ridge across the middle, and a
    shadow on the ground under its south edge."""
    t = cp_ground(rng)
    t.rect(1, 2, 14, 13, shade)
    t.rect(1, 1, 14, 12, base)
    t.rect(1, 1, 14, 5, lit)
    t.rect(1, 6, 14, 1, rgb("3a0a0c"))  # the ridge
    t.rect(7, 1, 2, 12, rgb("4a0c0e"))  # the seam down the middle
    t.set(1, 1, rgb("c8a040"))
    t.set(14, 1, rgb("c8a040"))
    if glow:
        t.rect(7, 3, 2, 2, glow)
        t.rect(7, 9, 2, 2, glow)
    return t


def cp_tent_a(rng):
    return cp_tent(rng, rgb("7a1a18"), rgb("9a2a22"), rgb("140808"))


def cp_tent_b(rng):
    return cp_tent(rng, rgb("5e1416"), rgb("7a1e1c"), rgb("140808"))


def cp_tent_lit(rng):
    return cp_tent(rng, rgb("7a1a18"), rgb("9a2a22"), rgb("140808"), glow=rgb("ffb0a0"))


def cp_field(rng, shift):
    """The camouflage field: a wall of shimmer. Bands of pale light run
    across it; two frames, the bands moved between them."""
    t = Image(16, 16, rgb("2a1a2e"))
    for y in range(16):
        band = (y + shift * 4) % 8
        if band < 2:
            t.rect(0, y, 16, 1, rgb("6a4a7a") if band == 0 else rgb("4a3458"))
    for _ in range(7):
        t.set(rng.randrange(16), rng.randrange(16), rgb("d8c8f0"))
    return t


def cp_field_a(rng):
    return cp_field(rng, 0)


def cp_field_b(rng):
    return cp_field(rng, 1)


def cp_fire(rng, shift):
    """Outside the field: the burning land the passage came through."""
    t = ow_flare(rng, shift)
    for _ in range(10):
        t.set(rng.randrange(16), rng.randrange(16), rgb("6a1a0a"))
    return t


def cp_fire_a(rng):
    return cp_fire(rng, 0)


def cp_fire_b(rng):
    return cp_fire(rng, 1)


def cp_crates(rng):
    t = cp_ground(rng)
    for x, y in ((2, 2), (8, 3), (4, 8), (10, 9)):
        t.rect(x, y + 1, 5, 5, rgb("120a08"))
        t.rect(x, y, 5, 5, rgb("6a4a2a"))
        t.rect(x, y, 5, 1, rgb("8e6a3e"))
        t.rect(x + 2, y, 1, 5, rgb("4a321e"))
    return t


def cp_post(rng):
    """The command post's roof: a great dark pavilion."""
    t = Image(16, 16, rgb("3a0e10"))
    t.rect(0, 0, 16, 1, rgb("5a1818"))
    t.rect(0, 15, 16, 1, rgb("200608"))
    t.rect(7, 0, 2, 16, rgb("2a080a"))
    for x in (2, 12):
        t.rect(x, 3, 2, 10, rgb("4a1214"))
    return t


def cp_post_flag(rng):
    t = cp_post(rng)
    t.rect(5, 4, 6, 8, rgb("c8a040"))
    t.rect(6, 5, 4, 6, rgb("8a1a18"))
    t.rect(7, 6, 2, 4, rgb("ffd27a"))
    return t


def cp_armoury(rng):
    t = cp_tent(rng, rgb("5e1416"), rgb("7a1e1c"), rgb("140808"))
    for i in range(9):  # two staves crossed on the roof
        t.set(3 + i, 2 + i, rgb("c8a040"))
        t.set(12 - i, 2 + i, rgb("c8a040"))
    return t


def cp_infirmary(rng):
    t = cp_tent(rng, rgb("8a7a78"), rgb("b8aca8"), rgb("140808"))
    t.rect(6, 3, 4, 8, rgb("7a1a18"))
    t.rect(4, 5, 8, 4, rgb("7a1a18"))
    return t


def cp_jail(rng):
    t = cp_ground(rng)
    t.rect(1, 2, 14, 13, rgb("0c0808"))
    t.rect(1, 1, 14, 13, rgb("2a2a30"))
    for x in range(2, 15, 3):
        t.rect(x, 1, 1, 13, rgb("6a6a74"))
    t.rect(1, 1, 14, 1, rgb("8a8a94"))
    return t


def cp_door(rng):
    """Where a tent was gone into, its flap open on the ground. Not used now: see cp_flap."""
    t = cp_ground(rng)
    t.rect(4, 0, 8, 7, rgb("100606"))
    t.rect(4, 0, 2, 9, rgb("9a2a22"))
    t.rect(10, 0, 2, 9, rgb("9a2a22"))
    t.set(7, 3, rgb("ffb0a0"))
    return t


def cp_gap(rng):
    """The way in and out: a gap in the field, its edges fraying."""
    t = cp_ground(rng)
    for y in range(16):
        if y % 3:
            t.set(0, y, rgb("6a4a7a"))
            t.set(15, y, rgb("6a4a7a"))
        t.set(1, y, rgb("4a3458") if y % 2 else rgb("2a1a2e"))
        t.set(14, y, rgb("4a3458") if y % 2 else rgb("2a1a2e"))
    return t


CP_TILES = [cp_ground, cp_ground_b, cp_tent_a, cp_tent_b, cp_tent_lit, cp_field_a, cp_field_b,
            cp_fire_a, cp_fire_b, cp_crates, cp_post, cp_post_flag, cp_armoury, cp_infirmary,
            cp_jail, cp_door, cp_gap]


def cp_flap(rng, tent):
    """The tile of a tent that is gone into: the same roof, and in its south
    side the flap, its two halves tied back from the dark inside, with a
    little light from in there on the ground (Doug, 2026-12-23)."""
    t = tent(rng)
    t.rect(4, 6, 8, 9, rgb("1a0a0a"))              # the edge of the opening
    t.rect(5, 7, 6, 8, rgb("080303"))              # inside
    for y in range(7, 15):                         # the flaps, wider toward the top
        w = max(1, 3 - (y - 7) // 3)
        t.rect(5, y, w, 1, rgb("c8483a"))
        t.rect(11 - w, y, w, 1, rgb("c8483a"))
    t.rect(4, 6, 8, 1, rgb("e88a6a"))              # the pole across the top
    t.set(5, 10, rgb("c8a040"))                    # the ties
    t.set(10, 10, rgb("c8a040"))
    t.rect(6, 14, 4, 1, rgb("ffb0a0"))
    t.rect(5, 15, 6, 1, rgb("7a3a30"))
    return t


def cp_armoury_flap(rng): return cp_flap(rng, cp_armoury)
def cp_infirmary_flap(rng): return cp_flap(rng, cp_infirmary)
def cp_jail_flap(rng): return cp_flap(rng, cp_jail)
def cp_post_flap(rng): return cp_flap(rng, cp_post)


# After the rest so that no ids move.
CP_TILES += [cp_armoury_flap, cp_infirmary_flap, cp_jail_flap, cp_post_flap]


def camp_sheet():
    rng = random.Random(6611)
    sheet = Image(16 * len(CP_TILES), 16)
    for i, fn in enumerate(CP_TILES):
        sheet.blit(fn(rng), i * 16, 0)
    return sheet


# --------------------------------------------------------------------------
# Soltaris, the obsidian sphere, from above (src/soltaris.js). Inside the
# shell: a floor of grey-violet panels, lighter than anything solid, with
# hairline seams and a rare gap with dim light deep in it; walls of black
# obsidian, with an airlock door at each end; the dark roofs of rooms, doors
# and releases set into their walls, and blast doors across the ways through
# (Doug, 2026-12-24). Outside the walls, stars, and the clamps
# the ship docks in. Doug's brief (2026-12-21): "a mostly empty space of
# obsidian"; then (the same day) the floor lighter, what cannot be walked
# through kept dark obsidian, the party inside and the ship docking outside.
# The look is invented. Order is part of the contract with src/soltaris.js.
# --------------------------------------------------------------------------

SO_FLOOR, SO_FLOOR_B, SO_SHEEN, SO_SEAM = rgb("2b2939"), rgb("2f2d3f"), rgb("3e3c54"), rgb("1c1a28")
SO_GLASS, SO_EDGE, SO_LIT, SO_DEEP = rgb("0b0a12"), rgb("2a2840"), rgb("3a3856"), rgb("050409")


def so_obsidian(rng, base=SO_FLOOR):
    """A floor panel: a seam along two edges and a faint sheen."""
    t = Image(16, 16, base)
    t.rect(0, 0, 16, 1, SO_SEAM)
    t.rect(0, 0, 1, 16, SO_SEAM)
    if rng.random() < 0.5:
        for i in range(rng.randrange(2, 5)):                  # the sheen, slanted
            t.set(5 + i, 12 - i, SO_SHEEN)
    return t


def so_obsidian_b(rng):
    t = so_obsidian(rng, SO_FLOOR_B)
    t.rect(1, 8, 15, 1, SO_SEAM)                              # split down the middle
    return t


def so_seam(rng):
    """Where four panels meet, with a stud."""
    t = so_obsidian(rng)
    t.rect(0, 8, 16, 1, SO_SEAM)
    t.rect(8, 0, 1, 16, SO_SEAM)
    t.rect(7, 7, 3, 3, SO_GLASS)
    t.set(8, 8, SO_SHEEN)
    return t


def so_void(rng, twinkle=False):
    """Outside the walls: nothing, and stars."""
    t = Image(16, 16, rgb("020208"))
    for _ in range(3):
        t.set(rng.randrange(16), rng.randrange(16), rgb("3a4468"))
    t.set(rng.randrange(16), rng.randrange(16), rgb("ffffff") if twinkle else rgb("8a98b8"))
    return t


def so_void_b(rng):
    return so_void(rng, True)


def so_wall(rng, variant=0):
    """The shell's wall: black obsidian blocks, bevelled, with a faint seam."""
    t = Image(16, 16, SO_GLASS)
    t.rect(0, 0, 16, 1, SO_EDGE)
    t.rect(0, 0, 1, 16, SO_EDGE)
    t.rect(0, 15, 16, 1, SO_DEEP)
    t.rect(15, 0, 1, 16, SO_DEEP)
    if variant:
        t.rect(1, 8, 14, 1, SO_DEEP)
        t.rect(1, 9, 14, 1, rgb("16152a"))
    elif rng.random() < 0.5:
        t.set(4, 4, SO_EDGE)
        t.set(11, 11, SO_EDGE)
    return t


def so_gap(rng):
    """A rare hole in the floor, a dim light deep inside it."""
    t = so_obsidian(rng)
    t.rect(5, 5, 6, 6, SO_GLASS)
    t.rect(6, 6, 4, 4, rgb("3a1408"))
    t.rect(7, 7, 2, 2, rgb("9a4a14"))
    return t


def so_airlock(rng):
    """A door through the wall, open: a lit frame either side and a hatch in the floor."""
    t = Image(16, 16, SO_FLOOR)
    t.rect(0, 0, 3, 16, SO_GLASS)
    t.rect(13, 0, 3, 16, SO_GLASS)
    t.rect(2, 0, 1, 16, rgb("4ac8d8"))
    t.rect(13, 0, 1, 16, rgb("4ac8d8"))
    for y in range(1, 16, 3):
        t.rect(4, y, 8, 1, SO_SEAM)                           # treads
    return t


def so_clamp(rng):
    """The docking clamp outside the wall, the ship comes to rest in: two arms out into the stars. Solid."""
    t = so_void(rng)
    for x0 in (0, 13):
        t.rect(x0, 0, 3, 16, SO_GLASS)
        t.rect(x0, 0, 3, 1, SO_LIT)
        t.set(x0 + 1, 7, rgb("ffb040"))
    return t


def so_wall_b(rng):
    return so_wall(rng, 1)


def so_blast(rng, side, is_open=False):
    """Half of a blast door, two tiles wide: a thick leaf banded in steel, hazard stripes along both edges and a red
    lamp where it meets the other; or drawn back into the wall, with green. `side` 0 is the left half."""
    t = so_obsidian(rng)
    steel, lit, dark = rgb("5a5a70"), rgb("9a9ab4"), rgb("32324a")
    amber, black = rgb("e0a020"), rgb("16141c")
    x = (lambda x, w=1: x) if side == 0 else (lambda x, w=1: 16 - x - w)
    if is_open:
        t.rect(0, 1, 16, 1, black)                            # the tracks it runs in
        t.rect(0, 14, 16, 1, black)
        t.rect(x(0, 4), 0, 4, 16, steel)                      # the end of the leaf, still showing
        t.rect(x(3), 0, 1, 16, lit)
        for y in range(0, 16, 4):
            t.rect(x(1, 2), y, 2, 2, amber)
        t.rect(x(4), 6, 1, 4, rgb("5aff9a"))
        return t
    t.rect(0, 0, 16, 16, steel)
    t.rect(0, 3, 16, 1, lit)
    t.rect(0, 12, 16, 1, dark)
    for y0 in (0, 13):                                        # the stripes
        for xx in range(16):
            for yy in range(3):
                t.set(xx, y0 + yy, amber if (xx + yy) % 6 < 3 else black)
    for xx in (3, 9):                                         # bands, bolted
        t.rect(x(xx, 2), 3, 2, 10, dark)
        t.set(x(xx), 5, lit)
        t.set(x(xx), 10, lit)
    t.rect(x(13, 3), 3, 3, 10, dark)                          # where the leaves meet
    t.rect(x(15), 3, 1, 10, black)
    t.rect(x(14, 2), 6, 2, 4, rgb("ff4a3a"))
    t.rect(x(15), 7, 1, 2, rgb("ffc0a0"))
    return t


def turned(fn):
    """Four tiles of one set into a wall, by the side it opens on: up, right, down and left. `fn` draws it opening down."""
    def turn(n):
        def tile(rng):
            t = fn(rng)
            for _ in range(n):                                # a quarter turn clockwise
                r = Image(16, 16)
                for y in range(16):
                    for x in range(16):
                        r.set(15 - y, x, t.get(x, y))
                t = r
            return t
        return tile
    return [turn(2), turn(3), turn(0), turn(1)]


def so_recess(rng):
    """A doorway set into the wall: jambs, and a step of floor in its shadow."""
    t = so_wall(rng)
    t.rect(2, 5, 12, 11, rgb("211f2d"))
    t.rect(2, 13, 12, 1, SO_SEAM)
    for x in (1, 14):
        t.rect(x, 4, 1, 12, rgb("6a688a"))
    return t


def so_doorway(rng):
    """One that can be gone through: open, dark inside, a lit frame."""
    t = so_recess(rng)
    t.rect(1, 1, 14, 5, rgb("7a7a94"))
    t.rect(3, 2, 10, 4, SO_DEEP)
    t.rect(3, 6, 10, 1, rgb("4ac8d8"))
    t.rect(4, 7, 8, 2, rgb("2a4a5a"))                         # its light on the floor
    t.set(2, 3, rgb("a8f0ff"))
    t.set(13, 3, rgb("a8f0ff"))
    return t


def so_shut(rng, lamp):
    """The same with its two leaves shut."""
    t = so_recess(rng)
    t.rect(1, 1, 14, 5, rgb("4a4a5e"))
    t.rect(3, 2, 10, 4, rgb("34334a"))
    t.rect(3, 2, 10, 1, rgb("55546e"))
    t.rect(7, 2, 2, 4, SO_DEEP)
    t.rect(6, 1, 4, 1, lamp)
    return t


def so_sealed(rng):
    """A door that never opens: a bar welded across it, and a red lamp."""
    t = so_shut(rng, rgb("ff4a3a"))
    t.rect(2, 3, 12, 1, rgb("8a7a5a"))
    return t


def so_spent(rng):
    """An office with nothing left in it: shut, its lamp out."""
    return so_shut(rng, rgb("16141c"))


def so_release(rng, pulled=False):
    """A blast door's release, in a recess in the wall: a striped plate and a big handle, up or pulled down."""
    t = so_recess(rng)
    t.rect(1, 0, 14, 6, rgb("4a4a5e"))
    for x in range(2, 14):
        t.rect(x, 1, 1, 4, rgb("e0a020") if x % 6 < 3 else rgb("16141c"))
    t.rect(5, 1, 6, 4, SO_DEEP)
    c = rgb("5aff9a") if pulled else rgb("ff4a3a")
    t.rect(7, 2, 2, 7 if pulled else 3, rgb("9a9ab4"))
    t.rect(5, 8 if pulled else 4, 6, 2, c)
    t.rect(5, 8 if pulled else 4, 6, 1, rgb("ffffff"))
    return t


def so_release_on(rng):
    return so_release(rng, True)


def so_room(rng):
    """A room nobody can get into, or an office, from above: what can be seen of it is its dark roof."""
    t = Image(16, 16, rgb("191826"))
    t.rect(0, 0, 16, 1, rgb("201f30"))
    t.rect(0, 0, 1, 16, rgb("201f30"))
    return t


def so_room_b(rng):
    """The same with a vent in it."""
    t = so_room(rng)
    t.rect(4, 4, 9, 8, SO_GLASS)
    for y in (5, 7, 9):
        t.rect(5, y, 7, 1, rgb("2e2c42"))
    return t


# The crystal chamber, from outside: a great opaque block of machinery between
# the two overrides, veins of blue running through it and lights that come and
# go. Doug's brief (2026-12-21): opaque, hinting at complexity, glowing bobs,
# veins of blue. The look is invented.
CH_BODY, CH_LIT, CH_DEEP = rgb("121a26"), rgb("26384e"), rgb("070b12")


def so_chamber(rng):
    """Its casing: small plates packed close, no two alike."""
    t = Image(16, 16, CH_BODY)
    t.rect(0, 0, 16, 1, CH_LIT)
    t.rect(0, 0, 1, 16, CH_LIT)
    t.rect(0, 15, 16, 1, CH_DEEP)
    t.rect(15, 0, 1, 16, CH_DEEP)
    for x, y, w, h in ((2, 2, 5, 4), (9, 3, 4, 7), (3, 8, 4, 5), (9, 12, 5, 2)):
        t.rect(x, y, w, h, CH_DEEP)
        t.rect(x, y, w, 1, CH_LIT)
    t.set(11, 6, rgb("2a6a8a"))
    return t


def so_vein(rng, lit=False):
    """The casing with a vein across it each way: a pulse goes along them (the game swaps the two)."""
    t = so_chamber(rng)
    c, edge = (rgb("a8f0ff"), rgb("3a9ad0")) if lit else (rgb("2a7ab0"), rgb("16405e"))
    y = 7
    for x in range(16):
        dy = (0, 0, -1, -1, 0, 1, 1, 0)[x % 8]
        t.rect(x, y + dy - 1, 1, 4, edge)
        t.rect(x, y + dy, 1, 2, c)
    for yy in range(16):
        dx = (0, 1, 1, 0, 0, -1, -1, 0)[yy % 8]
        t.rect(7 + dx - 1, yy, 4, 1, edge)
        t.rect(7 + dx, yy, 2, 1, c)
    return t


def so_chamber_lit(rng):
    return so_vein(rng, True)


def so_vein_dim(rng):
    return so_vein(rng, False)


def so_bob(rng, lit=False):
    """A round light set in the casing."""
    t = so_chamber(rng)
    ring, glow, hot = (rgb("3a9ad0"), rgb("7ae0ff"), rgb("ffffff")) if lit else (rgb("26384e"), rgb("1c4a66"), rgb("2a7ab0"))
    for y in range(16):
        for x in range(16):
            d = math.hypot(x - 7.5, y - 7.5)
            if d < 6.4:
                t.set(x, y, CH_DEEP if d > 5.4 else ring if d > 4.2 else glow if d > 2 else hot)
    return t


def so_bob_lit(rng):
    return so_bob(rng, True)


def so_entry(rng):
    """An entryway to the crystal chamber: a step lit blue from the glass behind it."""
    t = Image(16, 16, rgb("23384c"))
    for d in range(0, 8, 2):
        c = rgb("4aa8d0") if d % 4 == 0 else rgb("2a5a78")
        t.rect(d, d, 16 - 2 * d, 1, c)
        t.rect(d, 15 - d, 16 - 2 * d, 1, c)
        t.rect(d, d, 1, 16 - 2 * d, c)
        t.rect(15 - d, d, 1, 16 - 2 * d, c)
    return t


# Which half this is, for the party in it: a stripe along the hallway's
# floor now and then, and a pair of small lights set into it at its edges
# that blink. Red in the first party's half, blue in the second's (Doug,
# 2026-12-24). Each is drawn both ways: for a hallway across the map, and up it.
SO_HALVES = {"a": (rgb("5a2630"), rgb("44242e"), rgb("ff6a5a")), "b": (rgb("28487a"), rgb("243250"), rgb("6ab4ff"))}


def so_trim(rng, half, upright, light=None):
    """`light` None for the stripe, or whether the pair of lights is lit."""
    t = so_obsidian(rng)
    stripe, dim, bright = SO_HALVES[half]
    if light is None:
        spots = [(1, 6, 14, 1), (1, 9, 14, 1)]
        c = stripe
    else:
        spots = [(7, 2, 2, 2), (7, 12, 2, 2)]
        c = bright if light else dim
    for x, y, w, h in spots:
        t.rect(*((y, x, h, w) if upright else (x, y, w, h)), c)
    return t


SO_TRIM = [(lambda rng, h=h, u=u, l=l: so_trim(rng, h, u, l)) for h in "ab" for u in (False, True) for l in (None, False, True)]

SO_TILES = [so_obsidian, so_obsidian_b, so_seam, so_void, so_void_b, so_wall, so_wall_b, so_gap, so_airlock, so_clamp,
            so_chamber, so_chamber_lit, so_vein_dim, so_bob, so_bob_lit, so_entry, so_room, so_room_b,
            lambda rng: so_blast(rng, 0), lambda rng: so_blast(rng, 1), lambda rng: so_blast(rng, 0, True), lambda rng: so_blast(rng, 1, True),
            *turned(so_doorway), *turned(so_sealed), *turned(so_spent), *turned(so_release), *turned(so_release_on), *SO_TRIM]


# Inside Soltaris, side on (level.js, buildPassage): the shell's black glass
# for walls, lighter ribs, pipework along the top and a strip of amber light.
# Invented.
SOL_WALL, SOL_WALL_LIT, SOL_RIB, SOL_RIB_LIT = rgb("1a1926"), rgb("24233a"), rgb("34334a"), rgb("55546e")
SOL_AMBER, SOL_AMBER_DIM = rgb("ffb040"), rgb("6a4420")


def tile_sol_wall(rng):
    """Black glass, with a slant of sheen."""
    t = Image(16, 16, SOL_WALL)
    t.rect(0, 0, 1, 16, SO_DEEP)
    t.rect(0, 15, 16, 1, SO_DEEP)
    for i in range(5):
        t.set(5 + i, 10 - i, SOL_WALL_LIT)
    return t


def tile_sol_rib(rng):
    """An upright rib of the shell's frame."""
    t = tile_sol_wall(rng)
    t.rect(5, 0, 6, 16, SOL_RIB)
    t.rect(5, 0, 1, 16, SOL_RIB_LIT)
    t.rect(10, 0, 1, 16, SO_DEEP)
    t.rect(7, 4, 2, 2, SO_DEEP)
    t.rect(7, 11, 2, 2, SO_DEEP)
    return t


def tile_sol_pipes(rng):
    """Pipework along the top of the wall."""
    t = tile_sol_wall(rng)
    for y in (3, 9):
        t.rect(0, y, 16, 4, SOL_RIB)
        t.rect(0, y, 16, 1, SOL_RIB_LIT)
        t.rect(0, y + 3, 16, 1, SO_DEEP)
    t.rect(6, 2, 3, 12, SOL_RIB_LIT)
    return t


def tile_sol_light(rng):
    """The same, with a strip of amber light under it."""
    t = tile_sol_pipes(rng)
    t.rect(2, 14, 12, 1, SOL_AMBER)
    t.rect(2, 15, 12, 1, SOL_AMBER_DIM)
    return t


def tile_sol_ceiling(rng):
    t = Image(16, 16, SO_GLASS)
    t.rect(0, 0, 1, 16, SO_DEEP)
    t.rect(0, 13, 16, 3, SOL_RIB)
    t.rect(0, 15, 16, 1, SOL_RIB_LIT)
    return t


def tile_sol_floor(rng):
    t = Image(16, 16, SO_FLOOR)
    t.rect(0, 0, 16, 2, SO_SHEEN)
    t.rect(0, 0, 16, 1, rgb("6a688a"))
    t.rect(0, 3, 16, 1, SO_SEAM)
    t.rect(0, 4, 1, 12, SO_SEAM)
    return t


def tile_sol_base(rng):
    t = Image(16, 16, SO_GLASS)
    t.rect(0, 0, 16, 1, SO_DEEP)
    t.rect(8, 0, 1, 16, SO_DEEP)
    return t


def tile_sol_block(rng):
    """Something half built and left on the floor: cover, and a step up."""
    t = Image(16, 16, SOL_RIB)
    t.rect(0, 0, 16, 1, rgb("7a7a94"))
    t.rect(0, 0, 1, 16, SOL_RIB_LIT)
    t.rect(15, 0, 1, 16, SO_DEEP)
    t.rect(0, 15, 16, 1, SO_DEEP)
    t.rect(3, 4, 10, 8, SO_GLASS)
    for x in (4, 7, 10):
        t.rect(x, 5, 2, 6, SOL_WALL_LIT)
    t.set(12, 13, SOL_AMBER)
    return t


TILES += [tile_sol_wall, tile_sol_rib, tile_sol_pipes, tile_sol_light, tile_sol_ceiling, tile_sol_floor, tile_sol_base, tile_sol_block]


def tile_sol_platform(rng):
    """A platform in Genesis's chamber: a thin lit slab, jumped up through and stood on (ONE_WAY)."""
    t = Image(16, 16)
    t.rect(0, 0, 16, 4, rgb("34506a"))
    t.rect(0, 0, 16, 1, rgb("a8f0ff"))
    t.rect(0, 3, 16, 1, rgb("0b1420"))
    for x in (3, 11):
        t.rect(x, 4, 2, 1, rgb("3a9ad0"))
    return t


def tile_sol_vein(rng):
    """The wall of the inner chamber: black glass with blue in it."""
    t = tile_sol_wall(rng)
    y = rng.randrange(4, 11)
    for x in range(16):
        y = max(2, min(13, y + rng.choice((-1, 0, 0, 1))))
        t.set(x, y, rgb("16344a"))
        if rng.random() < 0.15:
            t.set(x, y, rgb("1c4a66"))
    return t


def tile_sol_console(rng):
    """The override: a console with one big lever's worth of red light on it."""
    t = tile_sol_wall(rng)
    t.rect(1, 4, 14, 4, SOL_RIB)
    t.rect(1, 4, 14, 1, SOL_RIB_LIT)
    t.rect(5, 5, 6, 2, rgb("ff4a3a"))
    t.rect(3, 8, 10, 8, SOL_RIB)
    t.rect(3, 8, 10, 1, SO_DEEP)
    t.rect(6, 10, 4, 4, rgb("3a9ad0"))
    t.rect(7, 11, 2, 2, rgb("a8f0ff"))
    return t


TILES += [tile_sol_platform, tile_sol_vein, tile_sol_console]


# The ladder up to the roof of the tower at the ancient port (Doug,
# 2026-12-23: it was drawn with the subway's stairs), and the end of it
# standing up out of the hatch on the roof. After the rest so no ids move.
def ladder_rails(t, top):
    for x in (3, 11):
        t.rect(x, top, 2, 16 - top, FAC_METAL_LIT)
        t.rect(x + 1, top, 1, 16 - top, FAC_METAL_DARK)


def ladder_rungs(t, rows):
    for y in rows:                                            # four pixels apart, across tiles as well
        t.rect(5, y, 6, 1, rgb("8a94a0"))
        t.rect(5, y + 1, 6, 1, rgb("0a0c10"))


def tile_ladder(rng):
    t = tile_fac_wall(rng)
    ladder_rails(t, 0)
    ladder_rungs(t, (1, 5, 9, 13))
    return t


def tile_ladder_top(rng):
    """On the roof: the open hatch, and the rails bent over above it."""
    t = Image(16, 16)
    ladder_rails(t, 5)
    for x in (3, 11):
        t.rect(x, 4, 3, 1, FAC_METAL_LIT)
    ladder_rungs(t, (9,))
    t.rect(1, 13, 14, 3, FAC_METAL_DARK)                      # the rim of the hatch
    t.rect(1, 13, 14, 1, FAC_METAL_LIT)
    t.rect(4, 14, 8, 2, rgb("050608"))
    return t


TILES += [tile_ladder, tile_ladder_top]


# The offices inside Soltaris (level.js, buildOffice), side on: desks and
# racks for cover, banks of equipment along the walls, small computer parts
# all over the floor, and the door at the far end. Invented.
OF_DESK, OF_DESK_LIT, OF_DESK_DARK = rgb("5c5a70"), rgb("9a98b4"), rgb("33314a")
OF_SCREEN, OF_SCREEN_LIT = rgb("12303a"), rgb("4ac8d8")


def tile_of_desk(rng, side):
    """Half of a desk, two tiles wide: a slab top, drawers at the left end and a panel across the rest. Solid."""
    t = Image(16, 16, OF_DESK_DARK)
    t.rect(0, 0, 16, 3, OF_DESK)
    t.rect(0, 0, 16, 1, OF_DESK_LIT)
    t.rect(0, 3, 16, 1, SO_DEEP)
    t.rect(0, 15, 16, 1, SO_DEEP)
    if side == 0:
        t.rect(1, 4, 11, 11, OF_DESK)
        for y in (4, 8, 12):
            t.rect(1, y + 3, 11, 1, SO_DEEP)
            t.rect(5, y + 1, 3, 1, OF_DESK_LIT)
    else:
        t.rect(12, 4, 3, 11, OF_DESK)
        t.rect(2, 5, 8, 1, rgb("3e3c56"))
    return t


def tile_of_monitor(rng, lit):
    """What stands on a desk: a screen on a foot, and a keyboard. Nothing behind it."""
    t = Image(16, 16)
    t.rect(3, 4, 11, 8, SO_DEEP)
    t.rect(4, 5, 9, 6, OF_SCREEN if lit else rgb("16151f"))
    if lit:
        for y, w in ((6, 5), (8, 7), (9, 3)):
            t.rect(5, y, w, 1, OF_SCREEN_LIT)
    else:
        for i in range(4):                                    # cracked
            t.set(6 + i, 6 + i, rgb("4a4a5e"))
    t.rect(7, 12, 3, 3, OF_DESK_DARK)
    t.rect(4, 15, 9, 1, OF_DESK_LIT)
    return t


def tile_of_rack(rng, top):
    """Half of an equipment rack, two tiles high: a steel case, units in it, a lamp to each. Solid."""
    t = Image(16, 16, SOL_RIB)
    t.rect(0, 0, 1, 16, SOL_RIB_LIT)
    t.rect(15, 0, 1, 16, SO_DEEP)
    if top:
        t.rect(0, 0, 16, 2, rgb("8a88a4"))
    else:
        t.rect(0, 14, 16, 2, SO_DEEP)
    for y in range(3, 14, 4):
        t.rect(2, y, 12, 3, SO_GLASS)
        for x in range(3, 9, 2):
            t.set(x, y + 1, SOL_RIB_LIT)
        t.set(11, y + 1, rng.choice((SOL_AMBER, OF_SCREEN_LIT, rgb("5aff9a"))))
        t.set(12, y + 1, rng.choice((SOL_AMBER_DIM, OF_SCREEN)))
    return t


def tile_of_bank(rng, screens):
    """Equipment built into the wall, behind everything: units and cable, or small screens."""
    t = Image(16, 16, rgb("201f30"))
    t.rect(0, 0, 16, 1, SO_DEEP)
    t.rect(0, 0, 1, 16, SO_DEEP)
    if screens:
        for x, y in ((2, 2), (9, 2), (2, 9), (9, 9)):
            t.rect(x, y, 5, 5, SO_DEEP)
            t.rect(x + 1, y + 1, 3, 3, OF_SCREEN)
            if rng.random() < 0.5:
                t.rect(x + 1, y + 2, 2, 1, rgb("2a7a8a"))
        return t
    for y in (2, 6, 10, 13):
        t.rect(2, y, 12, 2, SOL_WALL)
        t.set(12, y, rng.choice((SOL_AMBER_DIM, rgb("2a7a8a"), rgb("2f7a4e"))))
    t.rect(4, 2, 1, 13, SOL_RIB)                              # a cable down it
    return t


def tile_of_clutter(rng, variant):
    """Bits of computer on the floor: boards, keys, a dead screen, cable. Nothing behind them."""
    t = Image(16, 16)
    if variant:
        t.rect(1, 13, 7, 3, SO_DEEP)                          # a screen on its back
        t.rect(2, 13, 5, 1, rgb("2a5a68"))
        for x in range(9, 15):                                # cable
            t.set(x, 14 + (x % 3 == 0), rgb("7a5a2a"))
        t.rect(11, 12, 3, 2, rgb("2f7a4e"))
        t.set(12, 12, SOL_AMBER)
    else:
        t.rect(1, 14, 8, 2, OF_DESK)                          # a keyboard
        for x in range(2, 9, 2):
            t.set(x, 14, OF_DESK_LIT)
        t.rect(10, 13, 4, 3, rgb("2f7a4e"))                   # a board
        t.set(11, 13, SOL_AMBER)
        t.set(13, 14, rgb("a8f0ff"))
        t.set(15, 15, OF_DESK_LIT)
    return t


def tile_of_door(rng, top, is_open):
    """Half of the door at the far end, two tiles high: shut with a red lamp, or open with a green one."""
    t = tile_sol_wall(rng)
    t.rect(1, 0, 14, 16, SOL_RIB_LIT)
    t.rect(3, 3 if top else 0, 10, 13 if top else 16, SO_DEEP if is_open else SOL_RIB)
    if not is_open:
        t.rect(7, 3 if top else 0, 2, 13 if top else 16, SO_DEEP)
    if top:
        t.rect(6, 1, 4, 1, rgb("5aff9a") if is_open else rgb("ff4a3a"))
    return t


TILES += [lambda r: tile_of_desk(r, 0), lambda r: tile_of_desk(r, 1), lambda r: tile_of_monitor(r, True), lambda r: tile_of_monitor(r, False),
          lambda r: tile_of_rack(r, True), lambda r: tile_of_rack(r, False), lambda r: tile_of_bank(r, False), lambda r: tile_of_bank(r, True),
          lambda r: tile_of_clutter(r, 0), lambda r: tile_of_clutter(r, 1),
          lambda r: tile_of_door(r, True, False), lambda r: tile_of_door(r, False, False), lambda r: tile_of_door(r, True, True), lambda r: tile_of_door(r, False, True)]


# The bow of the Returners' ship, from its bridge (level.js, buildDeck): the
# hull slopes down to the right at 45 degrees. A band of glass runs down it
# between two metal edges, the outer one a tile to the right of the inner.
SHIP_PANE, SHIP_PANE_LIT = rgb("5a9ab8", 46), rgb("b8e8ff", 110)
SHIP_FRAME, SHIP_FRAME_LIT = rgb("3a404a"), rgb("7a8494")


def tile_ship_glass(rng, strut=False):
    """The outside edge: glass below and left of it, nothing past it."""
    t = Image(16, 16)
    for y in range(16):
        for x in range(y + 1):
            t.set(x, y, SHIP_PANE_LIT if y - x == 11 else SHIP_PANE)
        if strut and y >= 8:
            for k in range(3):
                t.set(15 - y + k, y, SHIP_FRAME if k else SHIP_FRAME_LIT)
        for k in range(3):
            if y - k >= 0:
                t.set(y - k, y, SHIP_FRAME_LIT if k == 0 else SHIP_FRAME)
    return t


def tile_ship_glass_in(rng):
    """The inside edge: the bridge's wall below and left of it, glass past it."""
    t = tile_ship_wall(rng)
    for y in range(16):
        for x in range(y, 16):
            t.set(x, y, SHIP_PANE_LIT if x - y in (7, 8) else SHIP_PANE)
        t.set(y, y, SHIP_FRAME_LIT)
        for k in (1, 2):
            if y - k >= 0:
                t.set(y - k, y, SHIP_FRAME)
    return t


def tile_ship_prow(rng, under=False):
    """The hull itself, over the glass and at the point, or sloping back under the floor."""
    t = Image(16, 16)
    for y in range(16):
        edge = 15 - y if under else y
        for x in range(edge + 1):
            t.set(x, y, SHIP_FRAME_LIT if x == edge else SHIP_EDGE if edge - x < 3 else SHIP_BLACK)
    return t


def tile_ship_hull(rng):
    """The roof of the bridge: the ship's skin on top, the ceiling underneath."""
    t = tile_ship_ceiling(rng)
    t.rect(0, 0, 16, 1, SHIP_FRAME_LIT)
    t.rect(0, 1, 16, 2, SHIP_EDGE)
    t.rect(0, 3, 16, 1, SHIP_SEAM)
    return t


TILES += [tile_ship_glass, lambda r: tile_ship_glass(r, True), tile_ship_glass_in, tile_ship_prow, lambda r: tile_ship_prow(r, True), tile_ship_hull]


# The assemblers that built Soltaris and never stopped (world.js,
# ASSEMBLERS). Drawn from shapes, facing right. Each but the mender has a last
# frame lying broken, which a mender can put back together. Doug's brief
# (2026-12-21): a mender small, tough and fast and unarmed; a bulky one that
# turns out drones, slow, and keeps away. The look is invented.
ASM, ASM_LIT, ASM_DARK, ASM_JOINT = rgb("8a6a3a"), rgb("d0a860"), rgb("54401f"), rgb("3a3a4a")


def builder_frame(pose):
    """The common assembler, 20x18: a low body on four jointed legs, a torch on an arm.
    `pose` 0 and 1 walk, 2 has the torch raised, 3 is broken."""
    img = Image(20, 18)
    if pose == 3:
        img.rect(3, 12, 11, 4, ASM_DARK)
        img.rect(4, 12, 8, 1, ASM)
        img.rect(1, 15, 5, 1, ASM_JOINT)
        img.rect(12, 15, 6, 1, ASM_JOINT)
        img.rect(14, 13, 3, 1, ASM_JOINT)
        img.set(10, 14, rgb("4a1a14"))
        return outlined(img, rgb("16121f"))
    step = 1 if pose == 1 else 0
    for x, d in ((4, -1), (7, 0), (11, 0), (14, 1)):
        foot = x + d * 2 + (step if x in (4, 11) else -step)
        img.rect(x, 11, 1, 3, ASM_JOINT)
        img.rect(foot, 13, 1, 4, ASM_JOINT)
    img.rect(3, 6, 12, 6, ASM)
    img.rect(3, 6, 12, 1, ASM_LIT)
    img.rect(3, 11, 12, 1, ASM_DARK)
    img.rect(5, 8, 3, 2, ASM_DARK)
    img.rect(12, 8, 2, 2, rgb("ff5a3c"))
    if pose == 2:
        img.rect(14, 2, 1, 5, ASM_JOINT)
        img.rect(15, 1, 3, 2, ASM_LIT)
        img.set(18, 1, rgb("e8fbff"))
    else:
        img.rect(15, 7, 3, 1, ASM_JOINT)
        img.rect(17, 8, 1, 3, ASM_LIT)
    return outlined(img, rgb("16121f"))


def rigger_frame(pose):
    """The rigger, 20x18, as it hangs from the ceiling: claws up, and a blunt weight under it.
    `pose` 0 and 1 crawl, 2 has let go, 3 is broken, lying on the floor."""
    img = Image(20, 18)
    iron, iron_lit = rgb("5a5f78"), rgb("9aa2c0")
    if pose == 3:
        img.rect(3, 12, 10, 4, iron)
        img.rect(3, 12, 10, 1, iron_lit)
        img.rect(14, 13, 4, 3, ASM_DARK)
        img.rect(1, 15, 4, 1, ASM_JOINT)
        img.set(8, 14, rgb("4a1a14"))
        return outlined(img, rgb("16121f"))
    step = 1 if pose == 1 else 0
    for x, d in ((4, -1), (8, -1), (11, 1), (15, 1)):
        if pose == 2:
            img.rect(x, 3, 1, 3, ASM_JOINT)                   # drawn in
            continue
        claw = x + d + (step if x in (4, 11) else -step)
        img.rect(x, 3, 1, 3, ASM_JOINT)
        img.rect(claw, 1, 2, 2, iron_lit)
    img.rect(3, 6, 14, 4, ASM)
    img.rect(3, 6, 14, 1, ASM_LIT)
    img.rect(5, 10, 10, 5, iron)                              # the weight
    img.rect(5, 14, 10, 1, iron_lit)
    img.rect(6, 15, 8, 1, iron)
    img.rect(8, 7, 4, 2, rgb("ffe27a") if pose == 2 else rgb("ff5a3c"))
    return outlined(img, rgb("16121f"))


def mender_frame(pose):
    """The mender, 14x12: a plated shell on quick little legs, a green lamp. Pose 2 is mending, a tool out."""
    img = Image(14, 12)
    for x in ((3, 6, 9) if pose != 1 else (4, 7, 10)):
        img.rect(x, 8, 1, 3, ASM_JOINT)
    img.rect(2, 4, 9, 5, rgb("c4cada"))
    img.rect(3, 3, 7, 1, rgb("ffffff"))
    img.rect(2, 8, 9, 1, rgb("7a8094"))
    img.rect(5, 4, 1, 4, rgb("7a8094"))
    img.rect(8, 5, 2, 2, rgb("5aff9a"))
    if pose == 2:
        img.rect(11, 5, 1, 3, ASM_JOINT)
        img.set(12, 8, rgb("e8fbff"))
    return outlined(img, rgb("16121f"))


def fabricator_frame(pose):
    """The fabricator, 34x32: a furnace on treads. Pose 1 rolls, 2 has its hatch open and glowing, 3 is broken."""
    img = Image(34, 32)
    top = 6 if pose != 3 else 14
    img.rect(3, 24, 28, 6, ASM_JOINT)                         # treads
    img.rect(3, 24, 28, 1, rgb("5a5a6e"))
    for x in range(4 + (2 if pose == 1 else 0), 30, 5):
        img.rect(x, 26, 3, 3, rgb("5a5a6e"))
    img.rect(5, top, 24, 25 - top, ASM)                       # the body
    img.rect(5, top, 24, 1, ASM_LIT)
    img.rect(5, top, 1, 25 - top, ASM_LIT)
    img.rect(28, top, 1, 25 - top, ASM_DARK)
    img.rect(5, 23, 24, 1, ASM_DARK)
    if pose == 3:
        img.rect(9, 17, 12, 4, ASM_DARK)
        img.rect(20, 14, 6, 2, rgb("1a1216"))
        return outlined(img, rgb("16121f"))
    glow = pose == 2
    img.rect(9, 11, 12, 9, ASM_DARK)                          # the hatch
    img.rect(10, 12, 10, 7, rgb("ff8a3a") if glow else rgb("241a14"))
    if glow:
        img.rect(12, 14, 6, 3, rgb("ffe27a"))
    img.rect(24, 9, 3, 2, rgb("ff5a3c"))                      # its eye
    img.rect(8, 2, 3, 5, ASM_DARK)                            # stacks
    img.rect(13, 3, 3, 4, ASM_DARK)
    return outlined(img, rgb("16121f"))


def strip(frames):
    sheet = Image(frames[0].w * len(frames), frames[0].h)
    for i, f in enumerate(frames):
        sheet.blit(f, i * f.w, 0)
    return sheet


def soltaris_sheet():
    rng = random.Random(7121)
    sheet = Image(16 * len(SO_TILES), 16)
    for i, fn in enumerate(SO_TILES):
        sheet.blit(fn(rng), i * 16, 0)
    return sheet


# The party on foot, on the maps crossed that way, from above, nose up: a head
# and shoulders, for whoever has no NAME_top.png of their own. Invented.
WALKER_PAL = {
    "K": rgb("16121f"),
    "H": rgb("6a4526"), "h": rgb("8e6238"),
    "C": rgb("4e8a5c"), "c": rgb("356446"),
    "S": rgb("e8c09a"),
}

WALKER = [
    "................",
    "................",
    "................",
    "......KKKK......",
    ".....KhHHhK.....",
    ".....KHHHHK.....",
    "...KKKHHHHKKK...",
    "..KCCCKHHKCCCK..",
    "..KCcCCCCCCcCK..",
    "..KSCcCCCCcCSK..",
    "...KKCCCCCCKK...",
    ".....KCCCCK.....",
    "......KKKK......",
    "................",
    "................",
    "................",
]


# A ladder up the side of something with a sniper on it (level.js, streetKit,
# `ladder`): platforms half a tile wide, one to a tile, on the left of the tile
# or the right, between two thin rails (Doug, 2026-12-26). After the rest so
# no ids move.
def tile_rung(rng, x):
    t = Image(16, 16)
    for rail in (x, x + 7):
        t.rect(rail, 0, 1, 16, rgb("4c545e"))
    t.rect(x, 0, 8, 1, rgb("c4ccd4"))
    t.rect(x, 1, 8, 1, rgb("8a94a0"))
    t.rect(x, 2, 8, 1, rgb("23272e"))
    return t


TILES += [lambda r: tile_rung(r, 0), lambda r: tile_rung(r, 8)]


# What is left of a building that can be stood on (level.js, buildStandoff):
# the old city's panels, but solid, and so lighter than the ones that are only
# behind (tile_wall). A floor with its concrete broken along the edge, the
# wall under it, and the same with a window.
def tile_half_wall(rng):
    t = Image(16, 16, rgb("3a4d48"))
    t.rect(0, 0, 16, 1, rgb("4c625b"))
    t.rect(0, 0, 1, 16, rgb("4c625b"))
    t.rect(0, 15, 16, 1, rgb("26332f"))
    t.rect(15, 0, 1, 16, rgb("26332f"))
    for x, y in ((2, 2), (13, 2), (2, 13), (13, 13)):
        t.set(x, y, rgb("5d766d"))
    for _ in range(2):  # water stains
        x, y = rng.randrange(3, 13), rng.randrange(1, 6)
        t.rect(x, y, 1, rng.randrange(3, 9), rgb("30413c"))
    return t


def tile_half_floor(rng):
    t = tile_half_wall(rng)
    t.rect(0, 0, 16, 1, rgb("c8e6cc"))
    t.rect(0, 1, 16, 3, rgb("76847e"))
    for x in range(16):  # the underside of the slab, crumbled
        t.rect(x, 4, 1, rng.randrange(0, 3), rgb("5a6862"))
    for x in (4, 11):    # and the rods in it
        t.rect(x, 5, 1, rng.randrange(2, 5), rgb("7a4a30"))
    return t


def tile_half_window(rng):
    t = tile_half_wall(rng)
    t.rect(2, 5, 12, 6, rgb("5d766d"))
    t.rect(3, 6, 10, 4, rgb("0c1212"))
    for x, y in ((3, 6), (4, 6), (3, 7), (12, 9), (11, 9), (12, 8)):
        t.set(x, y, rgb("7aa896"))
    return t


TILES += [tile_half_floor, tile_half_wall, tile_half_window]

# --------------------------------------------------------------------------
# The concourse's banner again, on the barracks' wall. Doug's brief
# (2026-12-30).
# --------------------------------------------------------------------------


def tile_bk_banner_top(rng): return banner(rng, False, tile_bk_wall)
def tile_bk_banner_bottom(rng): return banner(rng, True, tile_bk_wall)


TILES += [tile_bk_banner_top, tile_bk_banner_bottom]


# An Epsilon foot patrol in the encampment, from above, nose up: a red hood,
# with a staff over the shoulder. Invented.
PATROL_PAL = {
    "K": rgb("16121f"),
    "R": rgb("b0201c"), "r": rgb("e04a3a"), "d": rgb("6e1216"),
    "Y": rgb("c8a040"),
    "F": rgb("6c727c"),
}

PATROL = [
    "................",
    "...........Y....",
    "..........Y.....",
    "......KKKY......",
    ".....KrRYRK.....",
    ".....KRYFRK.....",
    "...KKKYRRRKKK...",
    "..KRRYdRRdRRRK..",
    "..KRYRRRRRRrRK..",
    "..KYRdRRRRdRRK..",
    "..YKKRRRRRRKK...",
    ".Y...KdRRdK.....",
    "Y.....KKKK......",
    "................",
    "................",
    "................",
]




# Sheets drawn by the 3D pipeline (tools/art/3D.md, at the NES size) and copied
# into assets/ by tools/art/install_nes.py: this script leaves them alone. The
# functions that drew them here stay, for the previews and in case one is wanted
# back, but lack the frames added since (the party's crouch, for one).
FROM_3D = {f"{n}.png" for n in (
    "alan atlas bear burke carrier gan hunter insect jasper judas malloc michael rat redman "
    "robot ryman scout shambler soldier squishy thomas toaster walter_call woman").split()}


# Sheets picked from the image model's candidates (tools/art/README.md), halved
# to the NES size, and copied into assets/ by hand: left alone as well.
#   buggy  candidate 4 (Doug, 2026-12-20); the raiders' buggy, its lamp lit in the second frame
PICKED = {"buggy.png"}


def put(img, name):
    if name not in FROM_3D and name not in PICKED:
        img.save(os.path.join(ROOT, "assets", name))

def main():
    ow_tiles = overworld_sheet()
    orion, bike = from_grid(ORION, ORION_PAL, 16), from_grid(BIKE, BIKE_PAL, 16)
    put(ow_tiles, "tiles_overworld.png")
    put(orion, "orion.png")
    put(bike, "bike.png")
    put(molunis_sheet(), "tiles_molunis.png")
    put(hauler_sprite(), "hauler.png")
    put(RYMAN.sheet(), "ryman.png")
    put(WOMAN.sheet(), "woman.png")
    put(bear_sheet(), "bear.png")
    put(insect_sheet(), "insect.png")
    put(drone_sheet(), "drone.png")
    put(seeker_sheet(), "seeker.png")
    put(creeper_sheet(), "creeper.png")
    put(sibling_sheet(), "sibling.png")
    put(drone_patrol_sprite(), "drone_patrol.png")
    put(RED_MAN.sheet(), "redman.png")
    put(walter_calling(), "walter_call.png")
    put(SOLDIER.sheet(), "soldier.png")
    put(SCOUT.sheet(), "scout.png")
    put(GAN.sheet(), "gan.png")
    put(CARRIER.sheet(), "carrier.png")
    put(from_grid(SKIFF, SKIFF_PAL, 16), "skiff.png")
    put(turret_sheet(), "turret.png")
    put(strip([battery_frame(i) for i in range(len(BATTERY_ANGLES))]), "battery.png")
    put(buggy_sheet(), "buggy.png")
    put(from_grid(BUGGY_MAP, BUGGY_MAP_PAL, 16), "buggy_map.png")
    put(gravbike_sheet(), "gravbike.png")
    put(from_grid(GRAVBIKE_MAP, GRAVBIKE_MAP_PAL, 16), "gravbike_map.png")
    put(from_grid(HEAP, HEAP_PAL, 16), "heap.png")
    put(ship_sprite(), "ship.png")
    put(camp_sheet(), "tiles_camp.png")
    put(soltaris_sheet(), "tiles_soltaris.png")
    put(strip([builder_frame(i) for i in range(4)]), "builder.png")
    put(strip([rigger_frame(i) for i in range(4)]), "rigger.png")
    put(strip([mender_frame(i) for i in range(3)]), "mender.png")
    put(strip([fabricator_frame(i) for i in range(4)]), "fabricator.png")
    put(from_grid(WALKER, WALKER_PAL, 16), "walker.png")
    put(from_grid(PATROL, PATROL_PAL, 16), "foot_patrol.png")
    rat = rat_sheet()
    put(rat, "rat.png")
    sheets = {
        "jasper": jasper_sheet(),
        "thomas": THOMAS.sheet(),
        "malloc": MALLOC.sheet(),
        "atlas": ATLAS.sheet(),
        "michael": MICHAEL.sheet(),
        "judas": judas_sheet(),
        "burke": BURKE.sheet(),
        "alan": ALAN.sheet(),
    }
    put(squishy_sheet(), "squishy.png")
    put(shambler_sheet(), "shambler.png")
    put(toaster_sheet(), "toaster.png")
    put(roller_sheet(), "roller.png")
    put(robot_sheet(), "robot.png")
    scrap = scrap_sprite()
    tiles = tile_sheet()
    for name, sheet in sheets.items():
        put(sheet, f"{name}.png")
    put(scrap, "scrap.png")
    debris = debris_sheet()
    put(debris, "debris.png")
    cover, hunter = cover_sprite(), hunter_sprite()
    put(cover, "cover.png")
    put(hunter, "hunter.png")
    put(tiles, "tiles_saigon.png")
    print(", ".join(f"{n}.png {s.w}x{s.h}" for n, s in sheets.items())
          + f", scrap.png {scrap.w}x{scrap.h}, tiles_saigon.png {tiles.w}x{tiles.h}")

    if "--preview" in sys.argv:
        path = sys.argv[sys.argv.index("--preview") + 1]
        scale = 5
        rows = list(sheets.values())
        out = Image(max(tiles.w, max(s.w for s in rows) + scrap.w + 8) * scale + 16,
                    (sum(s.h + 2 for s in rows) + tiles.h + 20) * scale + 24, rgb("12301f"))
        y = 8
        for s in rows:
            out.blit(s.scaled(scale), 8, y)
            y += (s.h + 2) * scale
        out.blit(scrap.scaled(scale), 8 + (rows[0].w + 8) * scale, 8 + 27 * scale)
        out.blit(debris.scaled(scale), 8 + (rows[0].w + 8) * scale, 8 + 40 * scale)
        out.blit(hunter.scaled(scale), 8 + (rows[0].w + 8) * scale, 8 + 60 * scale)
        out.blit(cover.scaled(scale), 8 + (rows[0].w + 40) * scale, 8 + 56 * scale)
        out.blit(rat.scaled(scale), 8 + (rows[0].w + 8) * scale, 8 + 80 * scale)
        out.blit(tiles.scaled(scale), 8, y)
        y += (tiles.h + 2) * scale
        out.blit(ow_tiles.scaled(scale), 8, y)
        out.blit(orion.scaled(scale), 8 + (ow_tiles.w + 4) * scale, y)
        out.blit(bike.scaled(scale), 8 + (ow_tiles.w + 24) * scale, y)
        out.save(path)
        print(f"preview {path}")


if __name__ == "__main__":
    main()
