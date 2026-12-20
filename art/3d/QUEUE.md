# 3D sprite queue (started 2026-12-19)

This is the standing brief for the 3D sprite batch. It is written so that a fresh
agent with no other context can pick it up. To resume: read this file, then
`art/3d/NOTES.md` (the log of what was done, and the "For Doug" list), then
carry on from the first item that is not ticked. Tick items here (`[x]`) as they
finish.

## The brief

Run every remaining character through the 3D sprite pipeline: a first version
of each, complete, consistent and free of obvious flaws, not perfect.

Repo: /path/to/throme-game (branch art-2x). Read first:
- `tools/art/3D.md`: the recipe, the character-file format and the pitfalls.
  Follow it step by step.
- `tools/art/chars/thomas.json` and `atlas.json`: the approved examples.
- `tools/art/jobs.py`: `PEOPLE` and `THINGS` give each look. Stay faithful to
  them. The old sprites are `assets/<name>.png` (take `show` colours from them).
  The drawn candidates are `art/candidates/<name>/`.
- `art/3d/NOTES.md`: what has been done, and the helpers made for it
  (`art/3d/prompts/`: `prompts.json`, `stage.sh`, `finish.sh`, `game_sheet.py`).

Outputs per character: `tools/art/chars/NAME.json`, `art/3d/NAME48.png` (12
frames, 48×80), `art/3d/NAME_walk.gif` (walk and attack rows); raw files under
`art/raw/NAME3d/` and `art/raw/3d/NAME*`. Never overwrite atlas or thomas files.

Doug's settled choices: 3/4 view, flat lighting with detail in the darker
shade, 4-frame walk, the game's 12-frame layout. Looks follow jobs.py, except
Malloc has no frag vest, Judas no body armour and Jasper no chain. Turnaround
prompts say "empty-handed": props (guns, staff) are added in Blender.

Rules:
- ComfyUI at 127.0.0.1:8188 belongs to this job. Doug allows restarting it
  (`~/Programming/diffusion/ComfyUI/go.sh`, in the background) if it hangs.
  Run long steps in the background, and overlap one character's GPU work with
  the next one's Blender work.
- Run Blender headless only (`blender -b`). Never touch a Blender GUI window: it is Doug's.
- Look at every output (seed pictures, mesh peeks, a 4× sheet). Reject obvious
  flaws (a slab or card behind the figure, arms fused to the body, wrong colours,
  missing head or hands, a garbled walk). Give each step about three attempts,
  then settle for the best and note the flaw.
- Any change to `blender_sprite.py` must leave Atlas and Thomas pixel-identical:
  re-render both and compare.
- Don't commit. Don't touch `src/`, `build.py` or the drawn candidates.
- Log each character in `art/3d/NOTES.md`. Put creative or human-judgment calls
  in its "For Doug" list. Don't block on them: make a sensible choice and go on.
- Fix a recurring pipeline problem once in `tools/art`, and note it in 3D.md.

## Queue

People (the 12 standard frames):
- [x] jasper
- [x] michael
- [x] judas (`shoulder_rifle` attack)
- [x] malloc
- [x] burke
- [x] alan
- [x] ryman
- [x] soldier (`shoulder_rifle`)
- [x] carrier (`staff` prop in the far hand)
- [x] scout
- [x] gan
- [x] redman (the man in red, Walter)
- [x] woman (prompt for a woman: "the same woman", "her left side")

Robes: a body in close clothes plus the `skirt` prop (see Ryman).

Creatures on two legs (Quaternius rig). For each, make the 12-frame preview and walk
GIF, and also `art/3d/NAME_game.png` in the game's layout at the drawn job's frame
size (feet on the bottom row):
- [x] shambler, 40×48: [walk, near leg forward; walk, far leg forward]. Hunched,
  rotting green lab-grown zombie, glowing pale green eyes, one arm reaching.
  Model it upright, then add the hunch in posing (`hunch`).
- [x] squishy, 40×48: the two walk frames, plus one huge fist punched forward.
  Lumpy flesh golem, pinkish-brown stitched skin, small head, yellow eyes, huge fists.
- [x] robot, 40×60: the two walk frames, plus one arm raised high overhead ready to
  smash. Cisguard's 40-health armoured charger: bulky and boxy like the old
  `assets/robot.png`, not lean. Grey, boxy head with a red eye, glowing cyan chest screen.

Four legs:
- [x] bear, 60×40, two frames mid-stride (front legs reaching; legs gathered).
  Make a simple quadruped armature in Blender (spine, neck/head, four two-bone
  legs) and a diagonal-pair walk. Doug wants the green glowing eyes and the pale
  bone spikes along the back to come through clearly: make them large in the
  Krea 2 prompt, and give each its own palette entry (eyes `flat`). About three
  attempts. If the walk won't come right, stop, write up what was tried and
  the options under "For Doug", and skip the rat below.
- [x] rat, 32×20, two running frames (legs stretched; legs gathered), on the
  bear's quadruped rig. Only if the bear worked. Giant brown sewer rat, long pink tail, red eye.

Extra poses on rigs already made (added 2026-12-19). Append the extra frames to the
end of each character's sheet, as the drawn jobs did (see `EXTRAS` in jobs.py),
and say in NOTES.md which frame index each pose is:
- [x] judas: two frames clinging flat against a wall, crouched sideways with knees
  drawn up. The first has the rifle down, the second levelled.
- [x] jasper: one frame standing braced, feet apart, knees soft, as if riding a
  hovering plate. Draw no plate: the game draws its own.
- [x] redman: Walter's two fire-calling frames, one arm half raised beside the
  hood with the hand open, then raised straight up. Also save these as
  `art/3d/walter_call48.png`.

More things:
- [x] hunter, 52×20, one frame: a Protomac sniper in a green camouflage battle suit and
  helmet, lying prone on his belly, aiming a long rifle to the right. This is a
  person pass plus a prone pose and a long gun prop.
- [x] toaster, 32×32, two frames (idle; about to fire). The name is a nickname, not a literal
  toaster (Doug): a boxy grey toaster-shaped robot with two slots on top. The
  firing frame's slots glow bright orange-hot and should read clearly (the drawn
  ones barely glowed). No skeleton needed: a squash or bounce will do.
- [x] insect, 16×14, two frames (wings up; wings down). Replace the drawn one with something
  like a bee, which reads better small: dark shell, red eye, pale wings. If it
  still doesn't read at 16×14, make the frame a little bigger and say so under
  "For Doug" (the game's hitbox may need to follow).

Not queued (Doug agreed): roller, turret, drone, buggy, cover, scrap, debris.
The drawn ones stand.

## Pass 2 (Doug, 2026-12-19): Malloc redo, then NES size

The first pass above is finished. The same rules apply. Tick these off as you
finish them.

- [x] malloc redo. Doug: "his drawn sprite was quite good, but the 3d model looks
  like a dad you'd expect home on the couch." Compare `art/candidates/malloc/1.png`
  (the drawn one, the target look) with `art/3d/malloc48.png`. What makes the drawn one
  work: a lean, wiry, upright figure; all near-black (a fitted black leather biker
  jacket, black leather trousers, black boots); a chalk-white face that is clearly
  visible, with black hair falling behind the face, not over it; a sinister, angular
  look. What's wrong with the 3D one: a loose purple car coat with a belt, brown
  trousers, a soft rounded build, and hair covering the face. Re-roll the Krea
  turnaround with a slim, fitted, cropped black leather jacket (no belt), black
  leather trousers, a gaunt pale face, and hair swept back from the face; try
  several seeds and pick the most menacing. Take the palette from the drawn
  sprite. Drop the brown trousers. Replace malloc48.png and malloc_walk.gif, keeping
  the old ones as `malloc48_v1.png` and `malloc_walk_v1.gif`.
- [x] NES-size mode: every character at the original NES size, 16×32 frames, same
  12-frame layout, plus a walking GIF for each (`art/3d/nes/NAME16.png`,
  `art/3d/nes/NAME16_walk.gif`; creatures at their original game size, see
  `art/HANDOFF.md` and `tools/art/jobs.py`). The plain downscale
  (`blender_sprite.py --w 16 --h 32 --px 30 --shift 1`) was okay for Thomas but
  mushy for Atlas: realistic proportions don't survive. Build a low-res option in
  `blender_sprite.py` (a flag, default off: Atlas and Thomas full-size renders
  must stay pixel-identical). In it, scale the head bone 1.5–1.8×, shorten the
  legs, merge the palette down to a few colours, drop the crease shading, keep a
  one-pixel dark outline, and allow per-character forced details in the char
  JSON (e.g. Atlas's visor slit, eyes as single pixels). Try it on Atlas and
  Thomas first and compare against the old NES sprites
  (`art/raw/3d/nes16_test_jasper_vs_old.png` shows the early test); tune until
  they read, then run everyone. Put a combined contact sheet of all NES walks at
  `art/3d/nes/all16.png`.

## Pass 3 (Doug, 2026-12-19)

Same rules. Tick each item off as it finishes.

- [x] Atlas NES: his legs should be red, like the old NES sprite (change it in his
  `"nes"` block only; the full-size Atlas stays as it is).
- [x] Malloc NES: "a bit blobby". His head is a big white ball with one black dot
  for an eye, and reads as a cartoon ghost. Make the head smaller than the chibi
  default, keep more black hair showing around and behind the face so the face is
  a narrow pale shape inside dark hair, add a darker shading pixel or two so it
  isn't a flat white disc, and keep the black beard as a dark chin. Use the drawn
  sprite `art/candidates/malloc/1.png` and the full-size `art/3d/malloc48.png` as
  the target look.
- [x] Toaster redo. Doug: "the toaster shouldn't be a literal toaster, just a boxy
  little robot dude. I do like the squishing animation tho." Re-roll the Krea
  turnaround as a small, squat, boxy robot character: a box-shaped body with a
  face or visor (glowing eye(s)), little stubby legs or feet, maybe short arms; no
  bread slots, no kitchen-appliance look. Keep the squash-and-bounce animation from
  the first version (the no-skeleton mode with its squash). Keep a clear priming
  or firing tell, as a glow that brightens or turns orange-hot in the firing frame
  (eyes, vents or a chest panel). Redo both the full-size `art/3d/toaster_game.png`
  (32×32) and the NES `art/3d/nes/toaster16*` (16×16) and walk GIFs. Keep the old
  ones with a `_v1` suffix. Rebuild `art/3d/nes/all16.png` at the end.

## When finished

Report per item: done or not, the files, one line on quality; then the "For Doug"
list; then the tool changes.
