# The code

How the code is laid out, and the tools for working on it. The rules to work by, and where the design is, are in [AGENTS.md](../AGENTS.md). Paths here are from the root of the repository.

## Serving it

`npm start -- PORT` (`tools/serve.mjs`). ES modules do not load from `file://`. It tells the browser never to cache, so a plain reload always runs the current code. Do not use a plain static server instead: most send no cache headers, and the browser can then run a mix of new and old modules after a change (a new `level.js` with an old `world.js` once turned the subway rats into insects stuck in the floor).

## Layout

| Path | Contents |
|---|---|
| `index.html` | Page shell and canvas |
| `src/main.js` | Asset loading, render loop, and the game's modes (title, story, village, level, clear, overworld, gameover, ending, gate, voyage, split, forge, choice) including the Village menu, story pages, what happens when a character dies, and ambushes |
| `src/backdrop.js` | What is behind each kind of area (skies, skylines, Saigon's cube, the concourse's gate and Forge) and the light thrown over its foreground |
| `src/view.js` | The screen size, 256 by 240 |
| `src/input.js` | Keyboard, mouse, gamepad and touch controls, turned into the actions and the aim point the game reads (`input`). Full screen. |
| `src/buttons.js` | What the buttons are called on the keyboard and on each sort of gamepad, swapped as the player changes from one to the other. |
| `src/level.js` | Tile ids, the `Level` class, the street-building kit, one builder per area, the ruin layouts, the ambush streets, and `AREAS` (area id to builder) |
| `src/title.js` | The title screen's logo: the letter shapes and the animated fill of each, drawn pixel by pixel every few ticks |
| `src/difficulty.js` | The difficulties chosen before a new game, and what each changes (damage taken, crystal carried, caches). |
| `src/crystal.js` | The kinds of crystal that are worn: what each does, in numbers, where each is from in the notes, and how often one turns up. The effects are in `player.js`. |
| `src/ending.js` | The ending's cutscene: the Nightstar and its cracks as textures wrapped on a ball, the sweep across the map with daylight coming in, and the hilltop. Its timings are at the top, in ticks. |
| `src/devtools.js` | The dev panel (see Debugging). Not part of the game. |
| `src/usbpad.js` | A stopgap for testing: a wired Xbox One pad read over USB, for a Mac with no driver for it. Turned on from the dev panel. Meant to come out again (how is at its top). |
| `src/save.js` | Reads and writes the saved game in localStorage, and the three slots that hold copies of it (`throme.slots`). What goes in a save, and when, is in `main.js` under "saving". |
| `src/savescreen.js` | Draws the screen for saving and loading. What choosing a row does is in `main.js` under "the save screen". |
| `src/story.js` | The story track: the ordered beats, each with the places it reveals, where it puts the Village, who joins, and its objective. The fields are described at the top of the file. Its words are in `text.json`. |
| `src/text.json` | Every piece of text the game shows, and the few words on the page around it: names, story pages, rescue scenes, help, menus, notices and labels. Change wording here only, and see The text, below. |
| `src/text.js` | Hands those words to the rest of the game, under the same names. |
| `src/textfill.js` | How a line with something to fill in (`{name}`) becomes a function: which lines have slots, and what the game calls each button. |
| `src/storypage.js` | Draws a page of story text, for the game and for the text editor's previews. |
| `tools/text/` | The text editor and the commands for changing and checking the text, and `notes.json`: what each line is for, and which are in Doug's own words. |
| `src/overworld.js` | The top-down map class shared by both worlds (driving on the grid, places, the gate, bikes, drawing), and Throme as a spec for it: ruin blocks, bike loops, cities, the Village, the burning belt and the shut-down line. The layout tables and the flashfire timing are at the top. |
| `src/molunis.js` | Molunis as a spec for the same class: its tiles, layout tables, the hauler's speed, and the concourse with its airlock (and the airlock's roof). |
| `src/camp.js` | The Epsilon encampment as a spec for the same class, crossed on foot: its tiles, the blocks of tents, its places, and the foot patrols' loops (which are out at each alert level). What happens there is in `main.js` under "the encampment". |
| `src/soltaris.js` | Soltaris as a spec for the same class, crossed on foot: its tiles, the plans of its two halves (drawn as text), the blast doors and the releases that open them, the doors set into the walls, the searchlights, and where the ship docks. What happens there is in `main.js` under "the voyage", "splitting the party" and "inside Soltaris". |
| `src/voyage.js` | The three cutscenes of the voyage: Throme's burning map pulling away, the sphere coming up out of the dark, and, at the very end, the ship leaving it. Their timings are at the top, in ticks. |
| `src/gatescene.js` | The cutscene of the party going through the gate in Saigon, from the side: the Protomac's ranks, the cube, the gate and its shimmer. Its layout and timings are at the top. `throme.gateScene` is it, and it plays between its beat's `pages.before` and `pages.after` in `text.json` (`throughGate` in `story.js`). |
| `src/sphere.js` | Soltaris from outside, as both `voyage.js` and `ending.js` draw it. |
| `src/characters.js` | Everyone who can join: sprite sheet, movement numbers, which attack each has, and who starts in the party |
| `src/player.js` | Physics, animation and attacks for whoever is on screen, including swapping in place. Tuning constants are at the top. |
| `src/world.js` | Everything else in a level. Every enemy is in one list, `beasts`, and does what its kind's entry in `BEHAVIOUR` says: loose debris and barricades, Protomac hunters, the bear, the rats, the shamblers and the insects, the machines of Cisguard, security drones, Squishy (Burke's golem), someone waiting to be rescued, shots in flight, sparks, dropped crystal, crystal caches. Enemy tuning constants are at the top. |
| `src/tally.js` | Damage taken and dealt and enemies destroyed over the whole game, for the report after the ending. Saved with the game. |
| `src/numbers.js` | The numbers that float over the party and enemies as health is lost, blocked or got back: `numbers.hurt(target, amount)` and `numbers.heal(target, amount)`. Any new way of changing health in an area has to call them (enemies: `damageHunter` and `mend` in `world.js` do). |
| `src/menu.js` | The paused swap menu, a four-square of the party's portraits (`assets/portraits/`). Also the forced pick after a death. |
| `src/music.js` | The synth, the score for each theme, and the `Music` player. |
| `src/sfx.js` | Sound effects: one function per sound, a `MIX` table of their volumes, and `sfx.play(name)` for the rest of the game to call. |
| `src/font.js` | 3x5 pixel font. Use this for all in-game text; canvas text is anti-aliased and looks wrong. |
| `tools/gen_assets.py` | Generates the PNGs in `assets/`, except the people's and creatures' sheets, which come from the 3D pipeline (see below) |
| `tools/serve.mjs` | Local web server with caching turned off |
| `tools/bot/` | A bot that plays the whole game by itself, for playtesting, with replays: [its README](../tools/bot/README.md) |
| `tools/art/` | The 3D pipeline that renders the people's and creatures' sheets and the portraits ([3D.md](../tools/art/3D.md)) |
| `tests/` | Headless checks (see Tests) |
| `package.json` | Development only: the test runner and its one dependency |
| `assets/` | Sprite sheets and tilesets: generated by `tools/gen_assets.py`, or rendered by the 3D pipeline and copied in by `tools/art/install_nes.py`. `assets/portraits/` holds a 48x42 face for everyone in the party and everyone who speaks in the story (the swap menu, story pages and the hub's screens), rendered by `art/3d/prompts/portraits.py` (see `tools/art/3D.md`, "Portraits"). Do not edit by hand. `tiles_saigon.png` holds every area's tiles, the Regan camp's included, despite the name. |
| `docs/` | [plot](plot.md) (the campaign's story and what the game changed from it) and [roster](roster.md) (the characters). The design itself is in [design/](design/), one file for each part of the game. |

## The text

The words are in `src/text.json`. The rules for changing them, and whose words are whose, are in [AGENTS.md](../AGENTS.md), "Working conventions". Doug writes in an editor:

```sh
npm run text        # then open http://127.0.0.1:8770/
```

It shows a scene at a time, all its pages together, each drawn as the game draws it, with the notes on what the line is for. Type in any case, with line breaks as they should appear; it saves as you go. It says when a line is too long for its place or has a letter the font lacks, and can play a story beat in the game. It marks every line he changes, or passes with "Fine as is", as his, and can hide those to show what is left. It listens on this machine only, and picks up changes made to the files by anything else.

Agents use the command line instead:

```sh
node tools/text/text.mjs get BEATS.intro              # lines, with their notes
node tools/text/text.mjs find KETTLE
node tools/text/text.mjs set MAP.flashfire 'FIRE!'     # refuses a line marked as the author's, without --force
node tools/text/text.mjs set LINE_PAGES - < pages.json # a whole list, as JSON
node tools/text/text.mjs check                         # also run by the tests
```

- Edit `text.json` itself only to add, move or rename keys, and run `check` after. JSON has no comments, so a note goes in `tools/text/notes.json` (`text.mjs note PATH TEXT`), under the line's path.
- `{attack}`, `{jump}`, `{ability}` and `{menu}` are the names of the buttons and work in any line. Other slots are what the game hands that line: `SLOTS` in `src/textfill.js` lists them, and a new line with one has to be added there. Any page of a story beat can use `{name}`.
- `mine` in `notes.json` holds the author's wording of each line marked as theirs, so that a later change by anyone else shows.

## Deploying

The site at <https://throme.cyberdeck.dev> is `index.html`, `src/` and `assets/` in an nginx image (`Dockerfile`, `deploy/nginx.conf`), with no build step. Argo CD runs what `deploy/k8s/` on `main` says.

```sh
deploy/deploy.sh               # test, build, push the image, commit its tag, push main, wait for the site, push to GitHub and itch.io
deploy/deploy.sh --skip-tests  # when they have just passed on this commit
```

- It wants a clean `main` that has everything the `gitea` remote has. The image's tag is the commit it was built from, and `/version.txt` on the site says which one is being served.
- To go back, `git revert` the "Deploy" commit and push `main`.
- Files are served with `private, no-cache`, so browsers ask each time and never mix old modules with new ones. With `no-cache` alone, Cloudflare told browsers to keep scripts and images for four hours.
- Saves are kept by the browser for the site's address, so changing the address loses them.
- What a link to the site shows where it is posted (picture, title, description) is the `og:` tags in `index.html`. They hold the site's whole address, so they change with it. The picture, `assets/link_card.png`, is the letters of `docs/images/title.png` in two rows, on the page's background at 1200x630. Slack shows only the square in the middle, and other apps the whole width, so what matters has to fit in the middle 630x630. Apps remember a picture by its address: give a new one a new file name, and keep the old name working (`deploy/nginx.conf`), or cards already posted lose their picture.
- `deploy/argocd-app.yaml` sets Argo CD up, and is applied by hand once.

### itch.io

The game is also at <https://dougsparling.itch.io/throme>. `tools/itch.sh` packs the last commit as `dist/throme-itch.zip` (`dist/` is not in git): the same files as the site, with nothing changed, since every path in the game is relative, which itch.io requires. `tools/itch.sh --push` also uploads it, and `deploy/deploy.sh` does that last, with the commit it has just put on the site (`ITCH=no` leaves it out).

- Uploading is done by [butler](https://itch.io/docs/butler/), itch.io's own tool. It needs `butler login` once on each machine.
- It goes to the channel `html5`. The first upload to a channel has to be marked "This file will be played in the browser" on the project's edit page; later ones replace it and stay marked.
- Embed it in the page at 768x780, which is three times the game's size with the line under it, and tick "Mobile friendly", with landscape as the orientation.
- Saves made there are separate from the site's.

## Tests

The game has no dependencies, but its tests drive it in a headless browser, so they need Node and Playwright:

```sh
npm install
npx playwright install chromium-headless-shell
npm test
```

`tests/game.test.mjs` starts `tools/serve.mjs` on a spare port, opens the game, and drives it through `window.throme` (see Debugging) with the frame loop off and `Math.random` seeded, so every run is the same. The tests check that mechanisms work (every area runs, a blade knocks a bear back, the Regan camp opens once its hunters are dead, a save comes back, the touch stick's timing), not how the game is tuned, so changing a number in `world.js` should not break them.

## Art pipeline

Tiles, props and some of the machines are drawn in code; the people's and most creatures' sheets are rendered from 3D models (`tools/art/3D.md`) and copied in. `tools/gen_assets.py` holds each sprite it draws as a grid of characters plus a palette and writes the PNGs. It uses only the Python standard library.

```sh
python3 tools/gen_assets.py                     # regenerate assets/
python3 tools/gen_assets.py --preview out.png   # also write a 5x contact sheet to look at
```

- Frame order in a sprite sheet and tile order in a tileset are shared with the JavaScript. Change both sides together.
- Each character sheet has 12 frames: idle, four walk, airborne, then the same six with the attack arm out. The party's sheets have a 13th, crouching (`CROUCH` in `player.js`; people who are not playable have only the 12), and their last is the same crouch with the legs the other way about, for shuffling along. Jasper has a 14th for riding the plate. Judas has a 14th and 15th for clinging to a wall, without and with the rifle levelled, and a 16th and 17th for shimmying along it, which the game draws facing the wall. The Returner soldier has a 13th, kneeling with the rifle levelled, to fire from, and the Epsilon carrier a 13th with a hand held up. 
- A new character or creature is made with the 3D pipeline (`tools/art/3D.md`): a character file in `tools/art/chars/`, and a rig.
- People who are not playable have sheets too, made the same way: Ryman (`ryman.png`), the old Regan woman (`woman.png`), the man in red (`redman.png`), the Returner soldier (`soldier.png`, an enemy), the Protomac blade (`blade.png`, an enemy: the snipers' model standing, with no rifle; its blade is drawn in code) and the two Epsilon (`carrier.png` and `scout.png`, enemies: the man in red's robes with grey skin, and a staff for the carrier) and Gan (`gan.png`, the scouts' leader: a deeper red, badges and a reservoir at his belt). Their portraits are in `assets/portraits/`; the idle frame is drawn whole where they stand in a level.
- The assemblers on Soltaris are drawn in code too: `builder.png` (20x18: two walking, torch raised, broken), `mender.png` (14x12: two walking, mending) and `fabricator.png` (34x32: two rolling, hatch open, broken), and `rigger.png` (20x18, as it hangs from the ceiling: two crawling, let go, broken). Access panels and conduits are drawn by the game (`drawSolThings` in `world.js`), and so is Genesis (`drawCoreThings`).
- The red drone (`seeker.png`) and the greenhouse's plant thing (`creeper.png`: two shuffling frames, reeling back, and the lash) and the others in the buried lab (`sibling.png`: two creeping frames and braced to spit, always drawn as if on a floor; the game turns them to the wall or ceiling and draws their eyes) are drawn in code with an outline and not from the 3D pipeline. The bear, the rat, the insect, Squishy, the shambler, Cisguard's three machines, the tower gun, the raiders' buggy and the Returners' grav bike at the port (both 64x32) are drawn from shapes with an automatic outline, not from grids. Two frames each, and Squishy has a third for his swing and a fourth, slumped, for when he is spent after Burke's rage; the shambler has a third, retching goo; the bear has two more, rising and coming down, for when it is in the air (its frames are 30x26, taller than it stands, to fit the leap).
- Besides the character sheets there are small single sprites: the scrap plate, debris, the barricade, the prone hunter (32x14, two tiles wide; then two crawling frames), and the Orion, the hauler and a Protomac bike seen from above. Those three are drawn nose-up and rotated by the game, and so are the Epsilon's skiff (`skiff.png`), and the raiders' buggy (`buggy_map.png`) on Molunis and the grav bike (`gravbike_map.png`) on Throme and their ship (`ship.png`) on the Molunis map. `tiles_molunis.png` is Molunis's map tiles, `tiles_soltaris.png` Soltaris's, and `tiles_camp.png` the Epsilon encampment's, where the Epsilon foot patrols (`foot_patrol.png`) are drawn the same way. On those two maps the party on foot is whoever is on screen, from overhead: `NAME_top.png`, 80x16, five 16x16 frames (standing, then the four of the walk) facing up, rendered from the 3D figures by `art/3d/prompts/top_all.py --install` (`--top` in `tools/art/blender_sprite.py`; see `tools/art/3D.md`). `walker.png` is the stand-in for anyone without one. `NAME_fall.png` is each of the party knocked down when they are killed: 120x32, three 40x32 frames (thrown back, nearly flat in the air, lying), rendered from the 3D figures by `art/3d/prompts/fall_all.py --install` (`--fall`).
- `tiles_saigon.png` has the tower's grating (the one tile that can be jumped up through: `ONE_WAY` in `level.js`) and the inside of the Returners' last ship (`SHIP_*`), its bridge's screens, consoles and seat among them, and `tiles_overworld.png` a Returner ship landed on the sand, with its landing lights off and on. Walter on the roof is the man in red's sheet, plus `walter_call.png`: two frames of him calling fire, arm half raised and straight up.
- The game only reads the PNGs. Other art can replace a generated sheet, as long as the frame layout matches. The people's and creatures' sheets have been replaced so: they are rendered from 3D models at the NES size (`tools/art/3D.md`, "NES size"; the sheets land in `art/3d/nes/`, which is not in git) and copied into `assets/` with `tools/art/install_nes.py`, which refuses a sheet whose size differs from the one it replaces. `gen_assets.py` does not draw them. The raiders' buggy (`buggy.png`) is a picture from the image model instead, halved to this size and picked by hand.
- Look at the preview after changing a sprite. A grid that reads fine as text can still look wrong as pixels.

## Debugging

`window.throme` exposes `player`, `level`, `world`, `overworld` (Throme), `molunis`, `map` (whichever the party is on), `story`, `crystal`, `save`, `clearGame`, `mode`, `fallen`, `recruited`, `party`, `recruit(id)`, `input`, `menu`, `characters`, `enterCity(city)`, `enterAmbush()`, `enterVillage()`, `hubMenu` (the hub's menu as `{ label, off }`), `rosterPick(id)` (pick someone on the hub's roster), `hubNote` (what that did), and `step(n)`, which advances the simulation `n` ticks. `enterCity(overworld.cityFor('cisguard'))` jumps straight into an area (`molunis.cityFor('spaceport')` for planetary defence, whose guns are `level.batteries`; `molunis.disarmed` once they are off), `molunis.startRaid()` lands the ships, `enterRaid()` drops the party into a raiding party's fight, and `overworld.parkAt({ x: 24, y: 26 })` puts the Orion at the south edge of the belt. This is enough to drive the game from a browser console or a headless browser, which is how the tests work.

There is also a dev panel for testing by hand: the backquote key (`` ` ``) opens it, and the game waits while it is up. It is plain HTML (`src/devtools.js`), not part of the game's look, and what its buttons do is in `src/main.js` under "dev tools". It can:

- **Jump to any beat.** Both maps are put back to how they start, every earlier beat is applied (places revealed, the Village moved, its objective cleared, the party moved to Molunis if the gate has been taken), and the beat's pages play as usual. Optional things (ruins, the laboratory, broken patrols) are reset; the party, its health and its crystal are kept.
- **Have everyone join**, Judas and Burke included, and fill the party to four (Thomas only once he will go out).
- **Raise and fully heal everyone.**
- **Change the party.** Clicking a name on its roster has them join, go into the party, or come out of it (never the last one; the fallen are left alone). It can also pick a random party of four from everyone who will go out, and put the party straight back at its world's hub with the hub's menu up, from anywhere.
- **Switch the Orion's grav unit on or off**: the speed it gets from Thomas at the abandoned Village. It is the same flag the scene there sets, and is saved, so with it on that scene does not come, and with it off it can come again.
- **Give one of each crystal that is worn**, to hand out at a hub.
- **Dress everyone in a random mix** of worn crystal: one or two kinds each, as many as they can wear, with the one-of-a-kind crystal (sapping, spring, rage, reflect, phase control) on one person at most. What they wore goes to the spares first. The roster shows what each wears.
- **Give medical crystal:** five biomedical, two reanimation and three unidentified.
- **Read a wired Xbox One pad over USB** (Chrome only), for a Mac with no driver for it, with a readout of what is pressed.
- **Play the ending**, from the start or from its second or third part. It goes back to wherever it was started from.

What else `window.throme` has, by where it is used (`dev.hooks` below is `throme.dev.hooks`, and a bare number is a beat to give `jumpTo`):

- **The panel.** `throme.dev` is the panel object, and `throme.dev.hooks` has what its buttons call: `jumpTo(beat)`, `fillRoster()`, `healAll()`, `toggle(id)`, `shuffle()`, `toHub()`, `giveCrystal()`, `dressAll()`, `giveMedical()`, `orionBoost()` and `ending(part)`.
- **The Forge and the gate.** `throme.forgeLeft` is how many charges are left to put into something on the Forge's screen (0 when it is not up), `throme.forgeRows` what is on it, `throme.forgeMix` the mix so far, `throme.forgeAdd(kind, by)` puts a charge into a kind (or with -1 takes one out), `throme.forgeCommit()` makes the mix, `throme.takeGate()` takes the gate (from Molunis only once the Forge is done), and `throme.timeSkipped` says whether the time skip has happened.
- **The burning map.** `overworld.burning` is true once Throme's map is in its burning state, `overworld.patch` has a tile's place in the fire cycle (or -1), and `dev.hooks.jumpTo(11)` goes straight there (`12` is the abandoned Village).
- **Handing out worn crystal.** `throme.assign(id, kind)` gives someone a kind of worn crystal (or none), `throme.assignPick(id)` does what picking them on the assignment screen does (it opens the list of kinds for them, which is `throme.assignKinds`), and `throme.assignChoose(kind)` chooses from that list.
- **Beats 13 to 22: the Epsilon, the encampment, Gan.** `dev.hooks.jumpTo(13)` is the drive back from Cisguard, where the Epsilon's skiff appears once the Orion is south of the belt (`overworld.parkAt({ x: 24, y: 32 })` brings it at once; `overworld.chaser` is the skiff, or null), `14` is the Epsilon's offer and the fight, `15` the last of them talking, `16` Thomas finding the beacon (reached by `throme.identify()` at the Village during `15`), `17` the encampment's pages and then the choice to raid it, `18` the command post (Gan's pages, then the fight with him), `19` Gan talking afterwards, `20` the ancient port (its pages, then straight into the tower), `21` Walter (his pages, then the fight on the roof) and `22` the ships landing round the port. `world.boss()` is Gan while he is fighting (his health is shown along the bottom), and `overworld.desertOpen` says whether the deep Sodam is on the map (`overworld.height` grows from 72 to 152 when it is). `throme.choice` is the labels of a choice that is up (raid or wait), or null, and `throme.choose(i)` takes one. `throme.campMap` is the encampment's map, `throme.campAlert` how many times it has been alerted, and `throme.enterCampMap()` goes straight in. `throme.notice` is the line shown on the map, if any. In that fight `world.kneeler` is the last of the Epsilon once he is beaten, `world.epsilonLeft()` counts the rest, and `throme.kneeling` is true while the scene over him plays.
- **The sandworm.** `overworld.worm` is the sandworm in the deep Sodam (or null: `t` ticks since its sign first showed, `rise` when it comes up), `overworld.wormRest` the ticks until the next, and `throme.enterWorm()` drops the party straight into one; inside, `world.drips` is the acid, `world.knotsOpen` says which of the three knots are open, `world.opened` that all of them are, and `world.nextMembrane()` is the nearest membrane still whole. On the map, `overworld.worm.gulp` counts the ticks of it swallowing the Orion (the map holds still meanwhile).
- **What the party has, the page showing, sound.** `throme.orionUpgraded` says whether the grav unit from the Village is in the Orion (`overworld.boost` is then over 1). `throme.storyCrystal` lists the kinds of crystal the story has given the party, and `throme.pageWords` is the text of the story pages being shown. `throme.music.muted` and `throme.sfx.muted` are the two sound switches.
- **The tower and Walter.** The tower is the one area that scrolls up and down (`level.vertical`): `throme.cameraY` is how far down the level the view is (0 everywhere else). On the roof `world.boss()` is Walter while he is fighting; `world.rings`, `world.flames` and `world.waves` are his anti-crystal rings, his columns of flashfire and the waves of fire, `player.nulled` says whether whoever is on screen has had their crystal switched off by a ring, `world.finale` is his end once it has begun (`{ walter, t }`, with its timings in `FINALE` in `world.js`), and `throme.wiping` is true while the whole party lies dead on the roof and he laughs over it.
- **The port, with Thomas and the second party.** At the port, `throme.helpCame` says whether Thomas has turned up (the scene 'crash'; only from a jump to `22` or before, not after). In the raid on Molunis `molunis.idle` is the party the player is not with. `throme.healable` is who is on the healing list, `throme.recallSquad()` sends the other party home, and `throme.partyLost()` loses the one the player is with.
- **The port, taking a ship.** At the port once the ships are down (`dev.hooks.jumpTo(22)`, then `23` for the bridge, with everyone coming aboard): `overworld.raid.ships` are the ships (`tower` is the launch tower beside each; `gone` once a worm has taken it, `rammed`, `flown`, and `buggy` its buggy if one is out), `overworld.standing()` those still on the pad, `overworld.hunting` whether they are sending buggies after the Orion, and each buggy has its `part` (see `huntGoal`). `throme.enterPort(i)` goes straight into the fight at ship `i`'s tower (the last ship's, or inside it once rammed), `throme.portShip` is the ship being fought at, and `throme.raidBuggy` the buggy whose fight the party is in. `overworld.scene` is what the map is showing after one of those fights (`kind` 'topple' or 'ram', `t` ticks into it), and `world.left(kind)` counts what is left of a kind in a fight (`'beam'`, `'node'`).
- **Walls in an area, difficulty.** In an area `level.walls` are the walls that something holds up (a laser wall and its node): `on` while they stand. `throme.difficulty` is the difficulty in play (`'normal'` or `'easy'`, `src/difficulty.js`) and `throme.setDifficulty(id)` changes it.
- **The voyage, the bridge, splitting the party.** On the way to Soltaris (`dev.hooks.jumpTo(23)` is the captured bridge and then the ship lifting off, `24` Throme falling away, the talk aboard and then the bridge, `25` the arrival): `throme.mode` is 'liftoff' while the ship lifts off, with `level.risen` how far the land has dropped outside, `throme.voyage` is the cutscene (`kind` 'surface', 'approach' or 'depart', `t` the ticks into it), `throme.soltaris` the map, and `throme.docked` whether the ship is in its clamp there. On the bridge `throme.deckNear()` is what attack would use (`{ console }` or `{ npc }`, or null), `throme.deckUse(near)` uses it, and `level.consoles` are the three that can be read (`read`, and `shows`: which record each showed). `throme.split` is who is in which party while the party is being split (`[id, 0 or 1]`, or null), `throme.splitToggle(id)` moves someone across, `throme.splitGo()` sets out (false if a party is empty or over four), and `throme.otherSquad` is the other party's ids.
- **Inside Soltaris, and Genesis.** Inside Soltaris (`25`, then split; `26` is the two parties together in the crystal chamber, `27` Genesis beaten, who stays behind, and the ending: who is alive decides how it goes, so let people fall first to see the other ways): `soltaris.thrown` is the switches thrown, `soltaris.lit` the sections lit ('a0' to 'b3'), `soltaris.lights` the searchlights, and `throme.enterPassage('pass_b_p')` goes into a passage by one of its ends (`p`/`q` the first in each half, `r`/`s` the second). In there `world.hatches` are the panels done with and `world.conduits` the conduits. `soltaris.overrides` is the overrides thrown, `throme.regroup()` opens everything and brings the parties together, and `throme.enterCore()` goes in to Genesis: there `world.core()` is it (`phase`, `doing`, `wait` before the next thing), its plates are the `'plate'`s in `world.beasts`, `world.beams` its beams, `world.live` its floor, and `throme.voice` the line it is saying.
- **Crystal in the field, the buried lab, FREE.** `throme.openField()` opens Thomas's crystal menu out in the field. In the buried lab (`throme.enterCity(overworld.cityFor('mlab'))` from any beat after Gan's; it shows the hatch's pages, and opens only with Malloc in the party) each of the others has `hold`, the way out from the surface it is on ({ x: 0, y: 1 } on the ceiling, null while it falls), and `level.dark` puts the dark on or off. `player.phased` is the ticks left of whoever is on screen being phased. FREE is the one in `world.beasts` with `kind` 'free' (`world.boss()` once he is awake): `phased`, and `state` 'wait', 'drift', 'form', 'burst', 'spent', 'linger' or 'beaten'. `crystal.freed` is whether he has been beaten.
- **The view, and the ending.** `throme.cameraX` is how far along the level the view is. `throme.playEnding(part)` is the same as `dev.hooks.ending(part)`, and `throme.ending` is the cutscene itself (`name` is the part it is on, `t` the ticks into it).
