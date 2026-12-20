# Where the hi-res art stands (2026-12-19)

**People are now made from 3D models: recipe in `tools/art/3D.md`.** Drawn
sheets never alternated the legs in the walk, so on 2026-12-19 Doug moved
people to Krea 2 turnaround → Hunyuan3D mesh → Blender (Quaternius skeleton,
flat cel shading, 3/4 view, 48×80). Done and liked by Doug: slim Atlas
(`tools/art/chars/atlas.json`) and Thomas in the detailed duster
(`tools/art/chars/thomas.json`), sheets in `art/3d/atlas_slim48.png` and
`art/3d/thomas_detail48.png`. Doug's choices: the 3/4 view, flat lighting with
detail in the darker shade, the 4-frame walk (not 8), slim Atlas. Doug is
starting fresh runs of other characters himself. Not wired into the game yet.
The drawn candidates below still cover creatures and things.

**To resume the 3D batch: `art/3d/QUEUE.md`** has the whole brief and a
ticked queue. A fresh agent can start from it.

**Later on 2026-12-19:** Doug called the drawn sprites settled for now; the work
is the 3D renders. A subagent is running the 3D recipe for the other 13 people
(log and a "For Doug" list in `art/3d/NOTES.md`). After the people, the creatures
go 3D: shambler, squishy and robot (bipeds, their drawn walks are copies), the
bear (eyes and spikes pronounced in the prompt; needs a four-legged rig), a
bee-like insect, the toaster as a boxy toaster-shaped robot, and Judas's
clinging frames as a custom pose. Doug's calls are at the end of
`art/review/NOTES.md`.

**Queued after the 3D batch: sprites at the original NES size too.**
`blender_sprite.py --w 16 --h 32 --px 30 --shift 1` already renders the 16×32 sheet
from the same rig; Doug found the plain result "not horrible". To add: a low-res
mode (head bone scaled 1.5–1.8× and shorter legs for chibi proportions, fewer
materials, no crease shading, per-character forced details such as Atlas's visor
slit), tried on Atlas and Thomas first, then run for everyone alongside 48×80.
Don't edit `blender_sprite.py` while the subagent batch is still running.

## The drawn batch (2026-12-14)

**The batch finished about 02:30: every asset has four candidates in
`art/candidates/<asset>/`. Nothing is running.** Next is Doug's: delete the
candidates he doesn't want, then `python3 tools/art/build.py` and reload the
game. Overnight fixes and per-asset notes are in `art/review/NOTES.md`.
Known open issues: the buggy's roof light comes out red, so its two frames are
the same (no lamp tell while firing); the drone's two frames differ in shape;
Judas's clinging frames look swapped; the carrier's idle frame lacks his staff.

(The rest is from when the batch was running.)

Branch `art-2x` in throme-game (not pushed). Pipeline docs: `tools/art/README.md`.

## Running unattended
- `tools/art/overnight.sh` started: `make.py` (all 30 jobs, 4 candidates each,
  round-robin, max 14 seeds a job), `caffeinate -w` on it, `watchdog.py`.
- Logs: `art/raw/make.log`, `art/raw/watchdog.log`, `art/raw/comfy.log`.
  Progress: `art/raw/state.json` (`made` per job).
- Restarting is safe at any time: `tools/art/overnight.sh` (it kills the old ones).
  Doug allowed killing and restarting ComfyUI (`~/Programming/diffusion/ComfyUI/go.sh`)
  when it acts up; the watchdog does it on: no answer 3 min, one render over 15 min,
  swap 3 GB above where it was at the last restart.
- Changing jobs.py or sprites.py needs a restart (make.py loads them once).
  After a sprites.py fix: stop, `make.py --reassemble` (rebuilds candidates from
  every saved render, rendering nothing), restart.

## Doug's decisions this session
- 2x canvas, mechanics unchanged; title/logo and code-drawn backdrops untouched
  (they draw at 2x as before). Tiles and map tokens not in scope yet.
- Four candidates per asset; Doug picks by deleting files in
  `art/candidates/<asset>/`, then `python3 tools/art/build.py`.
- Party looks: GURPS sheets + game notes, minus Malloc's frag vest, Judas's body
  armour, Jasper's chain. Michael points (index finger) to steer his arrowhead.
- img2img from the old frames is a noted fallback, not to be tried unless sizes
  or proportions give trouble (README "Not tried yet").
- About 8 hours of rendering is fine.

## Spot checking (asked for: rerun obvious flaws)
- Look at each new candidate; write findings in `art/review/NOTES.md`; delete a
  candidate with an obvious flaw and set its job's `made` down in state.json
  (with make.py stopped), or fix the prompt if a flaw recurs.
- Known recurring issues: the model drops the attack at the ends of a row
  (stand-ins handle it); jump attack often = plain jump; Jasper's riding frame
  draws the hover plate (the game draws its own); Judas's clinging frames can come
  out swapped; Alan's fair hair came out grey-white once.
- Creatures (after the people) have not been looked at yet: they are fitted into
  frames of exactly 2x the old size and shrunk if too big; bigger frames like the
  people's 48x80 are an option in jobs.py if they come out small or mushy.
