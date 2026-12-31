# 3D sprite batch (2026-12-19): everyone else

Recipe: `tools/art/3D.md`. Prompts: `art/3d/prompts/prompts.json` (made by
`mkprompts.py` there). Helpers: `art/3d/prompts/stage.sh NAME SEED [MESHSEED]`
(split, mesh, paint, list colours) and `finish.sh NAME [joints|rig]` (rig,
sheet, walk GIF). Outputs: `tools/art/chars/NAME.json`, `art/3d/nes/NAME16.png`,
`art/3d/nes/NAME16_walk.gif`. Also in `art/3d/prompts/`: `epsilon.py` (palette builder shared by the red-robed Epsilon),
`run_turns.sh NAME...` (queues 4-seed turnarounds; reads prompts.json each time).
Turnarounds for the creatures (shambler, squishy, robot, bear) were queued to
run after the people, then hunter, toaster, insect, rat, all in one chain
(`art/raw/creature_turns.log`). If that background
waiters died (agent restart), re-run `art/3d/prompts/run_turns.sh NAME...` for
any `art/raw/NAME3d/` missing its 4 seed pictures.

This log is from when the sheets were rendered at 48x80 (`NAME48.png`) as well,
beside a set drawn by the image model (`jobs.py`, `art/candidates/`), and there
were first versions of some of them (`_v1`, `thomas_wide`). All of that was taken
out on 2026-12-30 (it is in git history, commit 629f203). The rigs in use are
`RIG` in `nes_all.py`.

## For Doug

- Burke's lab coat was prompted pale sky-blue, not white: a white coat on the
  white turnaround background gets eaten by the background clean-up. The sprite
  shows it white through the palette (`show`), so it only affects the mesh.
- Judas: jobs.py says a grey urban camouflage suit, but the old sprite's legs
  are olive-brown; the sheet follows the old sprite (#4a4232). Easy to switch
  to a grey in `tools/art/chars/judas.json` ("camo" entries).
- Malloc: his hair hangs rather than standing on end (no seed drew it on end;
  at 62 px tall it would be a pixel or two either way). Trousers shown in the
  old sprite's brown, though the description says leather and the model made
  them black.
- Carrier: his armour came out as a riveted steel vest under a diagonal red
  strap, not a "steel sash of armour across his chest". Reads as armoured at
  sprite size; a re-roll with a sash-only prompt is possible if the vest is
  wrong for the Epsilon.
- Scout: his attack is a plain reach; the "open hand glowing" isn't drawn.
  The game may already draw its own glow for the bolt; if not, a per-frame
  flat colour on the near hand in attack frames is a small renderer addition.
- The woman's shawl is lilac (#9a84b4): the old sprite has no shawl of its
  own colour. One palette entry in `tools/art/chars/woman.json` to change.
- Bear: eyes and spikes are clear, but the legs read faintly (shaggy belly
  fur, short legs in the mesh). Options: re-roll the turnaround asking for a
  lean, long-legged, short-furred bear; or accept it, since the game shows
  the bear small and fast. The spikes are procedural (no seed drew them).
- Malloc (pass 2): the model gave him a short beard and normal skin; the
  sprite shows chalk white and keeps the beard (dark chin). His hair is
  swept back and hangs behind, as asked, so the wild curly mass of the drawn
  sprite is gone; he reads leaner and more sinister than v1, a bit less
  feral than the drawn one. Old version kept as `malloc48_v1.png`.
- NES size: Atlas's legs are steel grey (as the 3D model), where the old NES
  sprite had red legs; one `nes.palette` entry would make them red. His sword
  shows only as a hilt pixel or two (as at full size).
- NES size: all characters are chibi by the same defaults (head ×1.8, legs
  ×0.7, ×1.3 wide); if Doug wants them more or less cartoony it is three
  numbers in `blender_sprite.py` (or per character in `"nes"`).
- NES creatures are drawn at the old game sizes (insect 8×7, rat 16×10...);
  the insect at 8×7 barely shows its wing beat, the toaster is rounded. The
  drawn NES originals may still be better for those two.
- Squishy wears a ragged loincloth with a rope belt: the prompt added it
  (jobs.py doesn't say what he wears). Dark brown, small at sprite size.
- (pass 3) Atlas NES legs are a darker red (#a02826) than his armour, with
  dark boots and a brown belt line, so the walk still reads; the exact old
  sprite red (#b42c28) made the legs vanish into the body. One value in his `nes.palette`.
- (pass 3) Malloc NES is also narrower than the other people (`wide` 1.12, not
  1.3), as he is lean in the drawn sprite. His face is a small pale shape inside
  the hair; the beard is a one-pixel dark chin at best.
- (pass 3) Toaster: a boxy little robot now (visor, two eyes, stubby arms and
  legs, antenna). The tell is the eyes going from orange to white-hot and the
  front vent lighting orange, with the squash. It is drawn 55° round toward
  the front rather than the people's 35°, so it looks more at the camera.
  The antenna is a 1-2 px nub and the near arm still pokes out a little.
  The earlier note about the NES toaster being rounded is superseded.

## Tool changes

- `blender_sprite.py`: `"attack": "shoulder_rifle"` (a gun levelled at the
  shoulder in both hands; `rifle_fwd`, `rifle_drop`, `pump`), and a
  `"type": "staff"` prop (upright in the far hand in every frame; `wood`,
  `hold` [upper, fore] swing of the far arm, `above`, `width`). Atlas and
  Thomas re-render pixel-identical.
- `blender_sprite.py`: `skirt_material` may be a list of palette names (a
  garment matched as several shades).
- `blender_sprite.py`: `"hunch"` (degrees of forward bend through the spine,
  head kept up; for the shambler) and `"attack": "overhead"` (the near arm
  raised high over the head; for the robot's smash). Atlas and Thomas still
  re-render pixel-identical.
- `art/3d/prompts/game_sheet.py`: picks frames out of a rendered sheet into a
  game-layout sheet (the creatures' `NAME_game.png`).
- `blender_sprite.py`: palette `"keep": true` lets a material's lone pixels
  survive the despeckle pass (Walter's one-pixel eyes). Atlas/Thomas unchanged.
- `blender_sprite.py`: material IDs now k/64 (were k/16: palettes over 15
  entries clipped). `keep` materials also win their 4×4 block from a quarter
  of its samples (small eyes).
- `split_turn.py`: the split between the two figures is now the longest run
  of near-empty columns across the middle half of the picture, not the
  emptiest column within 200 px of the centre: a wide front figure (the
  robot, squishy: arms out past the middle) had its far arm cut off, and the
  mesh then lost that arm. The people's splits were fine (checked in their peeks).
- `blender_static.py` (new) and a `"static"` mode in `blender_sprite.py`:
  objects without a skeleton (toaster, insect): extras `up`/`down` flap the
  wings (`--wings Z` in blender_static.py marks points above Z as wings),
  `squash` squashes the body.
- `blender_sprite.py` camera: Blender's ortho scale spans the LARGER side of
  the frame, so frames wider than tall (bear 60×40, hunter 52×20, insect
  16×14) were scaled by width and the camera sat too high, cutting off the
  feet. Now the height always spans `1.8*H/PX` m. Atlas/Thomas identical.
- `blender_sprite.py`: extra pose `prone` (tips the rig onto its belly, rifle
  aimed ahead, chin up) for the hunter.
- `blender_sprite.py`: `"tilt"` (degrees; static objects) tips the top toward
  the camera, so what is on top shows (the toaster's slots).
- `blender_sprite.py`: `"tail"` prop (a tapering rod from `start` along +Y on
  the quadruped's tail bone; the rat).
- `blender_rig.py`: finger bones count as arm when freeing far points from the
  arms; points left with no weight take a neighbour's; loose islands under 1%
  of the mesh are dropped. (Only affects new rigs; Atlas's and Thomas's rig
  files were not rebuilt.)
- NES-size test (Doug asked): the same rig rendered at 16×32 with
  `--w 16 --h 32 --px 26 --scale 8`, Jasper beside the old sprite:
  `art/raw/3d/nes16_test_jasper_vs_old.png`. Doug: "not horrible"; queued for
  after the first pass.

- (pass 2) `blender_sprite.py --nes`: the NES-size mode (see 3D.md "NES
  size"): chibi proportions, palette merges, no creases, near arm lit,
  forced `dots`, extra `regions`/`palette` at that size, per-frame outline
  (no outline spilling in from the next frame). Default off.
- (pass 2) `blender_sprite.py`: full-size spec keys `near_arm` (number) and
  `dots` (+ `dot_depth`), used by Malloc; `--px` accepts fractions. Atlas and
  Thomas still pixel-identical.
- (pass 2) `walk_gif.py --res 1` (sheets at game resolution; default output
  byte-identical to before). New `art/3d/prompts/nes_all.py`, `all16.py`.
- (pass 3) No tool code changed (`blender_sprite.py` untouched, so no Atlas/Thomas
  re-check needed). `art/3d/prompts/nes_all.py`: the toaster renders from the
  new `toaster2` rig at `--px 13.5 --yaw 55`.

## Characters

### Jasper: done
- Turnaround seed 1 (all four were usable; 2 turned its profile slightly 3/4), mesh seed 1.
- Tunic hem meshed as a fringe of noise at the slits; invisible at sprite size.
- Glove fingertips were left hanging in the air at the A-pose hand position:
  they lay further than `arm_radius` (0.2) from every arm bone. `arm_radius`
  0.3 fixed it. (Also made `blender_rig.py` measure the finger bones as arm.)
- Palette from the old sprite: tunic #3a9aa0, trim #236a74, gloves/belt
  #5e4230, trousers #8a6444, boots darkened purple #3e3250, hair #7a4a28.
- Attack: reach.

### Michael: done
- Turnaround seed 1, mesh seed 1. No seed drew the burn scar, so it is a
  painted region on the near cheek (#b8605a, the old sprite's scar colour).
- Suit #6a7268, harness/belt/gloves #3e443e, from the old sprite. `arm_radius` 0.3.
- Attack: plain reach (open hand, not the pointing finger; fine for a first version).

### Judas: done
- Turnaround seed 1 (seed 2's profile came out 3/4), mesh seed 1.
- The model gave him pale skin, not light brown; the palette shows the old
  sprite's #b88660. His long hair hides most of the face from the 3/4 view,
  as on the old sprite.
- The camo is several near-black-to-grey clusters; each maps to the old
  sprite's olive-brown trousers (#4a4232), crease shading off. Jacket #5a5a3a.
- Attack: the new `shoulder_rifle` (a 1.0 m rifle, grey metal, brown stock).

### Malloc: done
- Turnaround seed 1, mesh seed 1. No seed drew the hair standing on end (it
  hangs in loose curls); beard and chalk skin came through.
- The face needed a skin region over it: matching gave most of it to the
  beard and hair. Jacket #5a5272, trousers the old sprite's brown #5e4a3c
  (the model made them black leather), boots #24212c, hair #2a2a3e.
- Attack: reach.

### Burke: done
- Turnaround seed 3 (1 and 2 turned the profile 3/4), mesh seed 1. Coat
  prompted pale sky-blue (see For Doug), shown #d8d8cc as the old sprite.
- The side view's paint spilled coat white onto the trousers: trousers and
  boots are forced by height regions below the hem. Gloves are a region past
  the wrists only (matching the glove colour caught coat shadows).
- Spectacles: a thin dark rim band across the face; reads as a line or two of
  pixels at best. Coat hem follows the pelvis (`skirt`).
- Attack: reach.

### Alan: done
- Turnaround seed 1 (true profile; seed 2 turned 3/4), mesh seed 1.
- Goggles: painted regions on the forehead, cyan lenses (`flat`) on a dark
  strap. Rolled sleeves show bare forearms (as in the turnaround).
- Coveralls #3e6a74 with darker patches #2c4e56, belt #6a4a2a, boots the old
  sprite's dark brown #3a2c22 (the model made them tan work boots).
- Attack: reach (the throw's follow-through). No prop.

### Ryman: done
- Turnaround seed 1 (a hip-length jacket over a white undershirt, black front
  flaps, gold-trimmed cuffs, as prompted), mesh seed 1.
- The robe is the procedural `skirt` prop from the waist to mid-calf (brown,
  open 45° at the front so the legs show in the stride), over the jacket,
  whose own tails follow the pelvis. First robe test: it works.
- Coat #7a5230, flaps #2a2430, trousers #6a4628, hair #c8c8d4 (old sprite).
- Attack: reach.

### Soldier: done
- Turnaround seed 2 (seed 1 drew three figures), mesh seed 1. The model drew
  near-black armour; the palette maps its five black shades to the old sprite's
  slate #3c4150 (legs #343846), grey plates #565c72, red belt #8a2a2a, the
  visor slit flat #a0ecff.
- Attack: `shoulder_rifle` (grey 1.0 m rifle).

### Carrier: done
- Turnaround seed 1, mesh seed 1. The model gave him a full riveted steel
  vest with a red strap across it, not a sash of plates across the chest
  (see For Doug).
- Robe: the `skirt` prop from waist to ankle (red, open 45° at the front),
  grey face and hands as regions, steel #8a94a8.
- Staff: the new `staff` prop, gold #c8a040 as the old sprite's, upright in
  the far hand in every frame; the attack frames reach out with the near arm
  past it. Palette built by `art/3d/prompts/epsilon.py` (shared with the
  other Epsilon).

### Scout: done
- Turnaround seed 1, mesh seed 1. Body in a close red suit with the hood up,
  robe from the `skirt` prop, gold sash as a band region all round the waist,
  grey face and hands. Red #b0201c as the old sprite.
- Attack: reach. The glowing hand from the description is not drawn (no
  per-frame colour change in the renderer yet).

### Gan: done
- Turnaround seed 1, mesh seed 1. The model put only four badges on his
  tunic; the sprite paints a 4×3 grid of gold and blue squares (flat) on the
  chest instead, so they read at 62 px. Gold sash a band region.
- The glass reservoir hangs below the waist in the turnaround, which the robe
  prop covers; it is drawn as a small pale-blue (#b8e0f0, flat) vial on the
  sash on the near hip instead.
- Crimson #801418 as the old sprite. Attack: reach.

### Redman (Walter): done
- Turnaround seed 1 (hood with a black face and yellow eyes, as prompted),
  mesh seed 1. Face a flat shadow region #2a1418, eyes two one-pixel flat
  #ffd27a regions with the new `keep` flag (the despeckle pass was eating
  them), gold sash band, hands #d8b090 as the old sprite. Robe from the prop.
- Attack: reach.
- Redone 2026-12-21 (Doug: pale face, beady eyes, big grin, V-neck over a
  black undershirt, round pins). New turnaround `art/raw/walter3d/` seed 1,
  mesh `walter.glb`, rig `walter_rig.blend` (`RIG` maps redman to walter in
  `nes_all.py` and `portraits.py`); spec stays `chars/redman.json`. The paint
  gives the face; the eyes and grin are dots, the pins regions (too small
  to paint). A close-fitting suit now, so no robe prop. `#7b675b` is the sash
  only at waist height; above it shades the face. The old mesh and rig
  (`redman.glb`, `redman_rig.blend`) are untouched.
- Fixed 2026-12-21: the paint is white where it missed (his flank, the hood's
  rim, the boots), and matching took that for skin. Pale paint is cloth or boot
  now (`miss*`), and skin is regions only: face, neck, hands. The robe prop is
  back (Doug: he is meant to be in a robe), and his grin is `stamps`. In
  `call1` and `call2` he raises the far arm now, in front of his face: the
  near one was lost against the hood. The game's glow is on the hand
  (`WALTER_CALL` in `world.js`: move it if the pose changes).

### Extra poses: done
- New in `blender_sprite.py`: `"extras": [names]` in a character file renders
  named poses after the 12 frames (`EXTRA_POSES`: `cling`, `cling_aim`,
  `ride`, `call1`, `call2`). Atlas/Thomas unchanged (they have no extras).
- Judas: frame 12 clinging (crouched, knees drawn up, hands up), frame 13 the
  same with the rifle levelled. `art/3d/judas48.png` is now 14 frames.
- Jasper: frame 12 riding (braced, feet apart front to back, knees soft, arms
  out a little; no plate). `art/3d/jasper48.png` is 13 frames. The stance is
  subtle from this angle (the legs can only part front to back).
- Redman: frames 12 and 13 calling fire (near arm half raised, forearm up by
  the hood; then straight up). Also `art/3d/walter_call48.png` (those two).

### Woman: done
- Turnaround seed 1 (a fitted dark purple bodice and leggings, lilac shawl
  knotted at the chest, grey bun), mesh seed 1. The long dress is the `skirt`
  prop from the waist to the ankles, open only 20° at the front.
- Dress #4a3a5a, hair #9a9aa8, skin #c89a78 (old sprite). The shawl is lilac
  #9a84b4, a new colour (see For Doug).
- Attack: reach.

### Quadruped support (used for the bear)
-  `tools/art/blender_quad.py`
  (rigs a painted all-fours mesh with its own armature, distance weights,
  writes the joints into the spec under "quad") and a quad mode in
  `blender_sprite.py` (`"quad"` in the spec: diagonal-pair walk, `stride`,
  `extras` "reach" and "gather" for the game's two frames). Atlas/Thomas
  unchanged. Usage for the bear (after stage.sh bear SEED):
  `blender -b -P tools/art/blender_quad.py -- art/raw/3d/bear.blend art/raw/3d/bear_rig.blend tools/art/chars/bear.json`
  then the usual blender_sprite.py line with a suitable `--w 60 --h 40 --px`.

### Shambler: done
- All four seeds were flawed: 1 drew three figures, 2-4 turned the profile 3/4.
  Used seed 1 cropped to its first two figures (`art/raw/shambler3d/1c.png`),
  mesh seed 1. The side paint left pale streaks down the flanks; the palette
  maps the pale clusters to skin above the waist and trousers below.
- `hunch` 35 (a new spine bend), reaching arm from the attack frames.
  Glowing eyes #d8ffb0 (flat, `keep`), wounds #7a3048, skin #8f9c86, trousers #3a342e.
- Game sheet `art/3d/shambler_game.png` (40×48 ×2): frames 7 and 9 of a
  40×48 render (`--px 46 --shift 3`, in `art/raw/shambler3d/sheet40.png`):
  walking with the arm reaching, near leg forward, then far leg forward.
- BUG FIXED on the way: `blender_sprite.py` encoded material IDs as k/16, so
  a palette over 15 entries clipped (the 16th on all came out as the 15th).
  Now k/64. Atlas/Thomas identical; the soldier (17 entries: his rifle was
  wrong) and carrier (15) were re-rendered.

### Bear: done (first version; legs weak)
- Turnaround seed 1 (all four good bears with green eyes, but NO seed drew
  bone spikes, despite the prompt), mesh seed 1 (clean, 2.2 m long).
- Rig: `tools/art/blender_quad.py` (own armature, distance weights). The
  belly height is measured on the centre line only (a wider strip caught the
  inner legs); `--belly` overrides it.
- Spikes: a new `spikes` prop in `blender_sprite.py` (7 pale #d8d0b8
  pyramids on the back's top line, on the spine bone). Eyes: two big flat
  #7aff8a regions (`keep`). Both read clearly.
- Rendered at `--w 60 --h 40 --px 33 --yaw 15` (after the camera fix below; stride 30) (a 15° view, more side-on than
  the people's 35°, so the legs show). `art/3d/bear48.png` is that sheet
  (60×40 frames: idle, 4-frame diagonal walk, bound, 6 repeats, then 12 =
  reach, 13 = gather, 14 = leap, 15 = drop), `art/3d/bear_game.png` = frames 12 to 15
  (the last two added 2026-12-20 for the bear in the air: rising nose up 30 degrees
  with the hind legs trailing, then nose down with the front legs reaching for the
  ground; the leap needs taller frames, so the bear now renders at `--h 52`, 60x52,
  and 30x26 at NES size, standing on the bottom with room above),
  `art/3d/bear_walk.gif`.
- Weak point: the mesh's shaggy belly fur hangs low, so the legs are short
  under a big body; at the widest stride the legs smear a little. The first
  renders also cut the legs off: see the camera fix under Tool changes.

### Seed choices for the creatures (historical; all resolved below)
- Seeds chosen: squishy 4 and robot 2 (their first meshes lost the far arm:
  the split bug above; re-staged with the fixed split, peeks tagged `s2`), hunter 1, toaster 2,
  insect 4. Rat: every seed's profile is cut off at the tail and the eyes are
  black, not red; re-roll on a wider canvas (e.g. `--size 1792x896`) if the
  rat gets done. Stages for hunter, toaster, insect are running in the
  background (`stage.sh`), robot's too.

### Hunter: done
- Turnaround seed 1, mesh seed 1. Standard 12 frames (walk, rifle at the
  shoulder) plus frame 12 `prone`. Camo #5c6e52/#3e4c3e, gear #2c2a34, skin
  #c9a07a, goggles on the helmet #b8f0d8 (flat), 1.3 m rifle.
- Game sheet `art/3d/hunter_game.png` (52×20 ×1): frame 12 of a
  `--w 52 --h 20 --px 34 --shift 16` render (`art/raw/hunter3d/sheet52.png`).
  Reads as a prone sniper: body, helmet, goggles, rifle out front.

### Robot: done (first version)
- Turnaround seed 2, mesh seed 1 after the split fix (the first mesh had lost
  its far arm). Grey #7a8088 with dark joints #454a52, cyan screen #7ae8ff and
  red eye #ff5a3c as flat regions. The painted mesh is noisy, so creases are
  only the deepest (`crease` 0.55) and most shades map to the one grey.
- Attack: the new `overhead` (near arm straight up, ready to smash).
- Game sheet `art/3d/robot_game.png` (40×60 ×3): frames 1, 3 and 6 of a
  `--w 40 --h 60 --px 44 --shift 1` render (`art/raw/robot3d/sheet40.png`):
  near leg forward, far leg forward, arm raised.
- Weak point: the boxy body bends like flesh in the walk (the rig is a
  human's), so it reads a bit lumpy; colours and silhouette are right.

### Toaster: done
- Turnaround seed 2 (a boxy grey toaster-shaped robot: two slots on top, a
  sensor on the front, stubby legs), mesh seed 1. No skeleton:
  `blender_static.py` gives it a root bone; `"static": true` in the spec.
- A level camera can't see the slots on top, so the new `tilt` (25°) tips it
  toward the camera in every frame. Slots are two flat regions: dark #1a1c22
  idle; bright orange #ffb040 in the firing frame (a second spec,
  `tools/art/chars/toaster_fire.json` since 2026-12-20, same but for the slot colour). The
  firing frame is also squashed (`squash` 0.88). Red sensor #ff5a3c.
- Game sheet `art/3d/toaster_game.png` (32×32 ×2): idle, then about to fire,
  from `--w 32 --h 32 --px 22` renders (`art/raw/toaster3d/sheet_idle.png`,
  `sheet_fire.png`). The glowing slots read clearly.

### Squishy: done
- Turnaround seed 4 (the only one with the fists well clear of the body),
  mesh seed 1 after the split fix (the first mesh, and a mesh seed 2 tried
  before the fix was found, had lost the far forearm).
- Skin #b08a84 / #7a5a58, stitches and loincloth #3a1e22, small yellow eyes
  #ffe27a (flat, `keep`). `arm_radius` 0.4 for the huge arms.
- Game sheet `art/3d/squishy_game.png` (40×48 ×3): frames 1, 3 and 6 of a
  `--w 40 --h 48 --px 44 --shift 3` render (`art/raw/squishy3d/sheet40.png`):
  near leg forward, far leg forward, fist punched forward. The punch is at
  shoulder height, so the fist sits in front of his small head; it reads as
  a punch but could come down a little.
- The loincloth is an invention (not in jobs.py); see For Doug.

### Insect: done
- Re-imagined as a bee, as Doug asked: turnaround seed 4 (a dark bee with
  big red eyes, brown-banded abdomen, four pale wings spread), mesh seed 1.
  `blender_static.py --wings 1.0` makes everything above 1.0 m a wing on a
  hinge bone; extras `up` and `down` flap them.
- Shell #2a2430, bands #5a4030, wings #b8c8e0, red eye #ff5a3c (flat, `keep`).
- Game sheet `art/3d/insect_game.png` (16×14 ×2): wings up, wings down, from
  `--w 16 --h 14 --px 11` (`art/raw/insect3d/sheet16.png`). It reads at
  16×14 (dark body, red eye, pale wings), so the frame size stays the same.
  A 20×18 try is in `art/raw/insect3d/sheet20.png` if Doug wants it bigger.

### Rat: done
- First turnarounds (art/raw/rat3d/1-4) cut the tail off and drew black eyes.
  Re-rolled at 1792×896 asking for the whole rat and red eyes
  (`art/raw/rat3dw/`; the prompt edit is in prompts.json only, not
  mkprompts.py): red eyes came, the tail was still cut at the edge. Seed 1,
  copied to `art/raw/rat3d/w1.png`, mesh seed 1.
- Quad rig as the bear. The mesh's thin tail vanishes at this size, so a
  new `tail` prop (a tapering pink #a07a74 rod from the rump, drooping) draws
  it. Fur #5a5048, feet #a07a74, red eye #ff4a3a (flat, `keep`).
- `art/3d/rat48.png` (32×20 frames, `--px 12 --yaw 15 --shift 2`),
  `art/3d/rat_walk.gif`, game sheet `art/3d/rat_game.png` = frames 12 (legs
  stretched) and 13 (gathered). Reads as a rat with a pink tail and a red
  eye; the legs are only a few pixels and the tail runs off the left edge
  in the stretched frame.

## Pass 2 (2026-12-19, second agent): Malloc redo, then NES size

### Malloc redo: done
- New prompt `malloc2` in `art/3d/prompts/prompts.json` (lean, gaunt, sharp
  face, cropped fitted black leather biker jacket with no belt, tight black
  leather trousers and boots, hair swept back behind the shoulders, the face
  clear). Six seeds in `art/raw/malloc23d/` (5 and 6 never finished or turned
  the profile 3/4; 2 also turned it). Seed 3 picked: the gauntest face and a
  true profile. Mesh seed 1, clean (arms clear, slim).
- The model drew ordinary skin and a beard; the palette shows the drawn
  sprite's chalk white (a little cooler, `#efeff3`, so the far hand's shade is
  grey, not khaki). Jacket `#2f2c3b`, trousers `#221f2f`, boots `#131121`, hair
  `#0a0818`, outline `#05040e` (darker than the usual, so the black reads).
  Bands by height: boots below 0.19, trousers to 1.02, jacket to 1.58, hair
  above; the back of the head and hair down to the collar are a hair region,
  the face front a skin region so the hair doesn't cover it.
- Two new full-size spec keys (Atlas/Thomas unaffected): `near_arm` 0.3 (the
  near arm a little toward the light shade: it reads as leather sheen and
  separates the arm from the jacket) and `dots` (one black eye pixel, with
  `dot_depth` 0.3 because a near hair strand sits in front of the face).
  A silver zip region was tried and dropped: at 48 px it was a 2 px stripe.
- Files: `tools/art/chars/malloc.json` (new), `art/3d/malloc48.png`,
  `art/3d/malloc_walk.gif`; the old ones are `malloc48_v1.png`,
  `malloc_walk_v1.gif`, `tools/art/chars/malloc_v1.json`, and the rig
  `art/raw/3d/malloc_v1_rig.blend` (`malloc_rig.blend` is now the new one,
  also kept as `malloc2_rig.blend`).

### NES size: done
- `--nes` in `blender_sprite.py` (off by default; Atlas/Thomas full size
  re-render pixel-identical, checked after each change). Settings in the char
  file's `"nes"` block, documented in `tools/art/3D.md` ("NES size").
  Defaults: head ×1.8, legs ×0.7 (coat hems and robes come up with them),
  body ×1.3 wide, no crease shading, near arm half way to the light shade,
  inner lines at 0.06 m, jump lift 0.04 m, the person's 1.8 m = 30 px (they
  come out about 29-31 tall, like the old sprites).
- Tuned on Atlas and Thomas first: Atlas's visor is a black band region plus
  a yellow `dots` line, the steel kept to the legs (it speckled the chest),
  head moved back 0.06 m; Thomas's face is a skin region (the hair covered it),
  a blue eye dot, leather and shirt merged into the coat.
- Others: eye dots for Jasper (blue), Michael, Burke (blue), Ryman, the woman,
  Malloc (black); squishy keeps his small head (head 1, legs 0.85); robot head
  1.3 and `--px 20`; toaster merges its darks into the mid grey (the top was a
  black blob), insect `--px 7.5` (5.5, the plain half, was a dot).
- Sizes: people 16×32 (12 frames + extras, as the full sheets); shambler and
  squishy 20×24, robot 20×30, bear 30×20, rat 16×10, insect 8×7, toaster
  16×16, hunter's prone frame 26×10. Creatures: `NAME16.png` is the whole
  posed sheet, `NAME16_game.png` the game's frames (same picks as the
  full-size `_game` sheets). `walter_call16.png` = redman16 frames 12, 13.
  Toaster16.png is two rows (idle spec, firing spec).
- Driver: `~/Programming/diffusion/ComfyUI/.venv/bin/python art/3d/prompts/nes_all.py [NAME...]`
  writes `art/3d/nes/NAME16.png` + `NAME16_walk.gif` (creatures also
  `NAME16_game.png`). Then the contact sheet `art/3d/nes/all16.png`
  (`art/3d/prompts/all16.py`). Re-running a name is safe; a full run takes
  about a minute.
- `walk_gif.py --res 1` for sheets at the game's own resolution.
- Quality: people all read (face, eye, clothes colours, the walk alternates).
  Weakest: the robot (lumpy, as at full size), squishy (a pink lump), the
  insect (wings up and down barely differ at 8×7), the toaster (rounded, not
  boxy). Bear, rat, hunter's prone frame and the Epsilon/Walter read well.

## Pass 3 (2026-12-19, third agent): Atlas NES legs, Malloc NES head, toaster redo

All three items done (see below). Nothing left running.

### Atlas NES legs: done
- `tools/art/chars/atlas.json` `"nes"` block only: `palette.steel` now shows
  red `#a02826` (a shade darker than the armour `#c8322c`, so the legs still
  part from the body; the old sprite's `#b42c28` merged into it) above 0.2 m,
  a new `boots` entry (the same steel match, `#44465a` as the old sprite)
  below 0.2 m, and a `belt` band region (0.94-1.0 m) so a brown belt line
  splits torso from legs. Full-size Atlas untouched (only the nes block changed).
- Pass-2 versions kept: `art/raw/3d/atlas16_pass2.png`, `atlas16_walk_pass2.gif`,
  `atlas_pass2.json`.

### Malloc NES head: done
- `tools/art/chars/malloc.json` `"nes"` block: `head` 1.45 (was the 1.8
  default), `wide` 1.12 (was 1.3: lean and wiry, like the drawn sprite);
  regions: hair over the whole head behind y=0 and over the crown above
  1.78 m, the face a narrower skin box in front, a grey `skinsh` (#a9a7b8)
  strip at the back of the near cheek, a dark `beard` (#1c1a2a) band at the chin.
  The face is now a 3-px-wide pale shape framed by black hair, with a shade
  column and a dark chin; eye dot as before.
- Pass-2 versions kept: `art/raw/3d/malloc16_pass2.png`, `malloc16_walk_pass2.gif`,
  `malloc_pass2.json`.

### Toaster redo: done
- Prompt `toaster2` in `art/3d/prompts/prompts.json` (a squat boxy robot
  character, one cube body that is head and torso, dark visor with two round
  glowing orange eyes, a vent grille below, stubby arms and legs, antenna; "no
  slots, not an appliance"). Seeds in `art/raw/toaster23d/` (1-4). Seed 1
  picked: one box body; seeds 2 and 3 split it into a head on a torso, which
  reads less like a box. Mesh seed 1, clean (`paint_1.1.png`).
- Raw pipeline name `toaster2` (`art/raw/3d/toaster2.glb/.blend/_rig.blend`,
  `blender_static.py`, no wings), so v1's `toaster*` raw files stay.
- Spec `tools/art/chars/toaster.json` (v1 kept as `toaster_v1.json`); firing
  spec `tools/art/chars/toaster_fire.json` (moved there 2026-12-20; v1 kept as `art/raw/toaster3d/toaster_fire_v1.json`),
  the same but for two colours. Greys `#7a8088`/`#454a52` as before; visor
  `#16171c`, grille and eyes flat regions. Idle: eyes orange `#e0701e`,
  grille dark. Firing: eyes white-hot `#fff4b0`, grille orange `#ff9a30`, and
  the body squashed (`squash` 0.88, the v1 animation). `tilt` 10 (was 25 for
  the slots).
- Camera `--yaw 55` (more front than the people's 35, so the face and both
  eyes show; 35 showed one eye and the near arm poked out like a beak).
- Full size: `art/3d/toaster_game.png` (32x32 x2: frame 0 of
  `art/raw/toaster23d/sheet_idle.png`, frame 12 (squash) of `sheet_fire.png`;
  `--w 32 --h 32 --px 27 --yaw 55`), new `art/3d/toaster_walk.gif` (the two
  game frames alternating). v1: `toaster_game_v1.png`.
- NES: `nes_all.py toaster` now renders the `toaster2` rig at px 13.5, yaw 55.
  The `nes` block merges the mid greys into the main grey (noise at 16 px),
  widens the visor region, and forces the two eyes as `dots` (the regions
  alone gave one eye pixel). `art/3d/nes/toaster16.png`, `toaster16_game.png`,
  `toaster16_walk.gif`; v1 as `*_v1`. `all16.png` rebuilt (pass-2 copy in
  `art/raw/3d/all16_pass2.png`).
