# Throme

A side-scrolling action game based on Throme, a tabletop campaign Doug ran in 2008: NES *Teenage Mutant Ninja Turtles* (1989) in style, with side-scrolling areas tied together by top-down maps, a roster of eight, and permanent death. It is built from the first area to the ending.

This file is where work on the game starts: the index, and the rules that hold whatever you are working on. `README.md` is for people, and nothing in it is needed here. The design as built, with the reasons for it, is in [docs/design/](docs/design/).

## Where things are

**Before changing how something in the game works, looks or reads, read its entry in `docs/design/`.** Entries hold Doug's decisions and what he has already tried and rejected, which the code does not show. Each has its own heading, so read one entry and not the whole file (each paragraph is one long line):

```sh
grep -n "^## " docs/design/*.md        # every entry
grep -rn "searchlight" docs/design src  # or by what it is about
```

| Working on | Read |
|---|---|
| Party, roster, swapping, crouching, death, crystal (every kind, and its numbers), hubs, Thomas in the field, difficulty, damage numbers, saving, title, controls, the order of the story | [systems.md](docs/design/systems.md) |
| Throme's map, the belt, the Village, the Regan camp, Saigon, the road north, Cisguard, ruins, the Protomac, ambushes, going through the gate | [throme.md](docs/design/throme.md) |
| Molunis: the concourse, its hall and airlock, drones, barracks, greenhouse, laboratory, planetary defence, the raid (Returner soldiers and buggies), the Forge | [molunis.md](docs/design/molunis.md) |
| After the time skip: the burning map, the abandoned Village, Cisguard again, the Epsilon, the beacon, the encampment, Gan | [burning-throme.md](docs/design/burning-throme.md) |
| The deep Sodam: the sandworm, the buried lab, FREE, the port and its tower, Walter, Thomas crashing in and the port as the hub, taking a ship | [sodam.md](docs/design/sodam.md) |
| The voyage, Soltaris, the assemblers, Genesis, who stays, the ending | [soltaris.md](docs/design/soltaris.md) |
| Music and sound effects | [sound.md](docs/design/sound.md) |
| What is in the campaign notes and not used | [unused.md](docs/design/unused.md) |
| The characters: sheets, how each joins, what each does in a fight, personalities | [docs/roster.md](docs/roster.md) |
| The campaign's story, and what the game changed from it | [docs/plot.md](docs/plot.md) |
| The playtest bot: running it, watching its runs, what it may know | [tools/bot/README.md](tools/bot/README.md) |
| Whether a change made the game harder or easier: `tools/bot/bench.mjs`, before a gameplay change goes onto `main` | [tools/bot/README.md](tools/bot/README.md) |
| What the bot has found: exploits, dead ends, where the time goes, for follow-up | [docs/playtest.md](docs/playtest.md) |
| Multiplayer: a tech design, not built or decided on | [docs/multiplayer.md](docs/multiplayer.md) |
| Putting the game on its website | [docs/code.md](docs/code.md), "Deploying" |
| The code: what each file holds, the text editor, the art pipeline, tests, `window.throme` and the dev panel | [docs/code.md](docs/code.md) |

- **The story in order** is `TRACK` in `src/story.js`, one beat to a line with a comment on what happens: `sed -n '/^const TRACK/,/^];/p' src/story.js`. Each beat's words are under its id in `BEATS` in `src/text.json`.
- `docs/ideas.md` is Doug's own scratch list, not a list of work to do.

## Stack and commands

Plain JavaScript (ES modules) drawing to a 2D canvas: no engine, no dependencies, no build step, no server side. Only the tests (Playwright) and making art (Python) need anything more.

```sh
npm start -- 8766     # serve the game (8765, the default, may be Doug's: leave it running)
npm test              # headless; needs a recent Node (22 works, 16 does not); setup is in docs/code.md, "Tests"
node tools/text/text.mjs get|find|set|note|check   # the game's text
python3 tools/gen_assets.py                        # the art that is drawn in code
```

- 256x240, scaled up by whole numbers in a window, and to fill the screen in full screen or by touch. Tiles are 16x16, character frames 16x32. Fixed 60 Hz update; movement is in pixels per tick.
- Text on the canvas uses the pixel font in `src/font.js`.
- Serve it with `npm start` and not another static server, which can leave the browser running old modules with new ones.
- `assets/` is generated: do not edit it by hand. Sound is synthesised, with no samples.
- To try a change, drive the game through `window.throme` ([docs/code.md](docs/code.md), "Debugging"); `throme.dev.hooks.jumpTo(n)` goes to any beat.

## Rules that hold everywhere

**In play**

- **Controls are the directions and three buttons** (attack, jump, menu), plus ability. New things to do go on those, not on new keys. Text names a button by its key, through `{attack}`, `{jump}`, `{ability}` and `{menu}`. It has to work by touch as well.
- Keep the help screen (`HELP` in `src/text.json`) up to date when the controls or rules change.
- **Death is permanent**, and healing happens at a hub, but for the few exceptions in the design (the sapping crystal, Thomas or the field kit). Don't add healing in the field.
- **Atlas has to be able to get through everywhere:** no jump over two tiles high, no pit over two wide on the way.
- **Enemies warn before they hit.** Doug has slowed them more than once because the game asked for reflexes that were too fast.
- **Raises add, cuts multiply** where several things change one number (`combine` in `src/crystal.js`).
- Anything that changes health in an area has to call `numbers.hurt` or `numbers.heal` (`src/numbers.js`).
- Bump `VERSION` in `src/save.js` when the shape of a save changes. No code to convert old saves.
- Every power traces back to a character sheet or something that happened at the table.
- New music quotes the leitmotifs ([sound.md](docs/design/sound.md)).

**What the player must not be told.** Nothing the player reads or sees may give these away early:

- That time has passed in the gate, or how long, before the Scaper at Cisguard says "months". It is months, not the campaign's fifteen years.
- Who the man in red is, before Gan names Walter. The ripple in the gate, as if someone had gone through ahead of the party, is never explained.
- That the Epsilon's crystal holds a beacon, or anything unusual, before Thomas identifies it.
- That Genesis is wrong, and is itself what shakes the star, before the very end (`FAREWELL.after`). That it is the voice from the concourse is never confirmed.
- That casting the anti-crystal may cost the world its crystal, before the epilogue. The party knows only that nobody can say what it will do.
- Malloc's real name, ever.

**Tone and look**

- Post-apocalyptic science fantasy played fairly straight, with room for in-jokes from the campaign (the Jasper/Atlas throw is the model).
- Molunis is lifeless: nothing grows there and nothing should hint at it, the greenhouse aside.
- Darkness in a fight belongs to the buried lab alone, but for the few seconds the screen dims after a rage.

## Setting in brief

- Throme is Earth, a thousand years after its advanced civilization evacuated and left the rest behind. The survivors are nomadic tribes who call the surviving technology "magic".
- A Dyson sphere (the Nightstar) encloses the sun, so the world sits in **perpetual starlight**. Darkness and light sources matter.
- **The look is ruin.** Crumbling buildings from a high-tech age: composite panels, exposed girders, broken tops. There is no electricity, so no working lamps or lit windows. Light comes from stars, fire, crystal, or radioactive remains. The first area is lit by a green radioactive glow on the horizon.
- **Crystal** is a nanomachine swarm that grants powers. Passive crystal powers are always on. Active ones cost fatigue.
- The party belongs to the **Toloway** tribe, who live in a convoy of hovering grav vehicles called The Village.
- Hazards include flashfires, radiation zones (Eddies), time distortions (Splits), and failing weather machines (Shapers).
- Factions: Protomac (camouflaged riflemen and shamans), Epsilon (red-robed crystal users), Scapers (dreamers defended by silver crystal robots), Xanfir (hulking suited warriors), Returners (black-armored marines from off-world).
- Creatures: spitbeasts (acid-spitting pack cats), seekshells (burrowing explosive drones), Lurkers (shadow forms in the Scape, the virtual world). The three in the game so far, a fast mutated bear, flying insects and giant rats in the Saigon subway, are invented.

## Source material

The original campaign notes are not in the repository. Where they are on this machine is in `AGENTS.local.md`, which git ignores. Treat them as read-only.

| Path | Contents |
|---|---|
| `players/*.gcs` | Character sheets (GURPS Character Sheet XML). The campaign used GURPS 4th edition, not D&D. |
| `players/Malloc.doc`, `players/Atlas' backstory.txt` | Character backstories |
| `log.txt` | Session-by-session log of what actually happened |
| `sessions/` | GM prep notes per chapter, plus a plot summary |
| `world-ideas.txt`, `crystal.txt`, `technology.txt` | Setting, crystal rules, weapons and armor |
| `factions/`, `enemies/`, `creatures/`, `neutral/`, `allies/` | Stat blocks and descriptions, a ready-made enemy and boss list |
| `vehicles/` | Grav vehicles, including the Orion and Icarus |

One `.gcs` file embeds a large base64 portrait. Parse the XML and skip the `portrait` element instead of printing the file.

## Not decided yet

- What the ancient port is for (the chapter 5 notes have the Protomac launching a high-altitude grav vehicle, the Agaros, from "an ancient port", which may be the same place), and who "the others" are that Walter says he will no longer need.
- What happens when one of the two parties at Soltaris is lost. For now it is the end; Doug may come back to it.
- Whether the two parties at Soltaris can be split again once they have set out, other than by swapping people through the roster aboard the ship.
- Level format. Areas are built in code from a shared kit. They should move to a data format once levels grow.

Don't assume answers to these. Ask.

## Built but not reachable, or not finished

Left for later on purpose. Don't fill these in unasked.

- **Molunis** has five places on its map: the concourse (the hall is inside it), the barracks, the greenhouse, the laboratory and planetary defence. It has none of the rules from the notes (quarter gravity, the heat).
- **Malloc and Judas** are optional, so a party can go without the sapping crystal he brings, the only healing away from the hubs.
- **After the time skip** there is the map, the Village, Cisguard, the Epsilon's ambush, the passage and its ruin, the encampment and Gan, the deep Sodam (empty but for the buried lab, on purpose) with the sandworm, and the tower at the ancient port with Walter on its roof: no burning Saigon area, no eddies, and nothing else that starts a fight.

## Working conventions

- **Doug edits the text while you work, in the same files.** Expect changes in `src/text.json` and `tools/text/notes.json` that you did not make, and leave them as they are.
  - Commit only your own changes, and check the diff of those two files first: his edits go in when he asks. Never stash, discard, restore or overwrite changes of his that are not committed; if they are in the way of something, ask him.
  - Where two versions of the text conflict, his wording stays. If both are his, ask him which.
  - The game and the text editor may already be running on their usual ports for him, so give yours another (`npm start -- 8766`), and leave his running.
- **The design goes in `docs/design/`**, in the entry it belongs to, in the same change as the code; a new entry gets a `## ` heading. [plot](docs/plot.md), [roster](docs/roster.md) and [code](docs/code.md) (a new file, tool or `window.throme` hook) are kept current the same way. This file is read at the start of every session, so keep it short: only what is needed whatever the task, and a line in the table for any new doc.
- **Change the text only with the text tool**, `node tools/text/text.mjs` (`get`, `find`, `set`, `note`, `check`; [docs/code.md](docs/code.md), "The text"), never by editing `src/text.json` or `tools/text/notes.json` directly, with a script or otherwise. It reads the files afresh for each change, so it does not undo what Doug has just saved, and it refuses to change a line of his. Look at a line with `get` just before changing it. Only where the tool cannot do it (adding, moving or renaming keys) edit the file itself: read it again right before, change nothing else, run `check` after, and tell Doug, since an editor he has open needs reloading.
- Text the player sees goes in `src/text.json`, never inline in code. Put what a new line is for in its note. Crystal comes in vials, never pieces, in the game's text and in these docs. A line with something filled in has a slot for it (`{name}`, `{count}`), listed in `SLOTS` in `src/textfill.js`.
- **Tests never copy the game's text**, whole lines or phrases, nor how many pages something has: he rewords and splits it all the time. In `tests/game.test.mjs` compare with `WORDS` (`src/text.json`), and use `tells(WORDS.BEATS.camp.pages)` for whether those pages are up; both are there inside `page.evaluate` too. The one exception is a check that something is not given away.
- **All of the game's text goes through Doug.** He is rewriting it by hand, and `mine` in `tools/text/notes.json` holds every line he has written or passed.
  - **A line of his is never changed on your own judgment**, not even for a typo, a fact the game has since changed, or a line that no longer fits. That goes for taking one out, too. Leave it as it is, carry on with the rest of the work, and bring it to him: the path, what it says now, what you suggest and why. If the game is wrong or broken until it changes, say so first.
  - **Once he agrees to the wording**, put it in with `set --force`, exactly as agreed. The editor then shows the line as changed since he wrote it, until he passes it.
  - **Lines not marked as his** can be written and changed as the work needs. They are drafts: he will come to them in the editor. End by listing the paths of any you added or changed.
  - **Never mark a line as his**, and never edit `mine` by hand. Only the editor does that, when he uses it.
- When a design decision comes from the campaign, say where (sheet, log entry, or backstory) so it can be checked.
- When something is invented for the game, mark it as invented.
