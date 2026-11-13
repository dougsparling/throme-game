# Throme

A side-scrolling action game based on Throme, a tabletop campaign Doug ran in 2008. This file describes what we're building and where the source material lives.

## What we're going for

- **Genre:** side-scrolling action in the style of the NES *Teenage Mutant Ninja Turtles* (1989).
- **Structure:** side-scrolling areas tied together by a top-down overworld map. The party crosses the overworld in a grav vehicle and enters areas from it.
- **The map:** 48 by 72 tiles. The south is a ruined city with the Sodam Desert in its south-west corner, where the game starts; Saigon is on the city's east side. The city is a grid of small blocks of low ruined buildings (three to five tiles a side) with paved streets between them, one tile wide (alleys) or two. Some blocks are gone, some are cut by an alley, some have lost a corner. Rubble in the two-wide streets narrows them to one, always on the side the patrols do not use, and never closes anything off. Ten Protomac bikes circle groups of blocks along the streets. Cisguard is far to the north, past the burning belt and the shut-down line, which both run the whole width of the map.
- **Molunis:** a second overworld, 40 by 40, reached through the gate in Saigon once Ryman's last beat opens it. Never named as such in the game, it is a Mars somebody began to settle and abandoned: red sand, abandoned domes, stalled metal scaffolding, derelict vehicles, and hauler tracks running out from the concourse's parking tracks to every dome and structure. It is meant to be lifeless: nothing grows there and nothing should hint at vegetation. The party crosses it in a grav hauler, slower than the Orion (16 ticks a tile to its 10); the Orion stays in Saigon. The concourse is its hub, and taking the gate from there goes back to Saigon. The other places on it are the laboratory (below), optional, and the spaceport (below), in the south-east corner. The party cannot leave the concourse for the map until the hall has been fought through to the Forge. Inside the concourse is Molunis's first area, the hall (below). The concourse, the haulers, the parking lot, the rails and the box, the building to the east, the fires to the north and the storm to the south are from the chapter 3 and 4 notes; the rest of the layout is invented. Five groups of security drones roam it on fixed loops (see Ambushes). It has its own music.
- **The burning belt:** six rows of flashfire. Fire travels along each row, alternate rows in opposite directions, and a tile's cracks glow before it lights. A flashfire that catches the Orion throws it back to where it entered the belt and takes one health from every living character, but never the last point. Going one row at a time and waiting for the gap always gets across.
- **The shut-down line:** a few tiles north of the belt the Scapers switch the Orion off. The party walks the road north (a dirt road lit red by flashfires on the horizon, with bears, insects, and a crystal cache in an abandoned gas station), which leads straight into Cisguard. Clearing Cisguard frees the Orion, which is then waiting there, and the line is gone. Before Cisguard is on the map the Orion will not cross the line at all.
- **Party and roster:** seven playable characters in all. Up to four go out as the party, each with their own health bar; one is on screen at a time. In an area a swap is a short scene with the action stopped (the outgoing character hops off the bottom of the screen, the replacement hops up into their place), and only someone on the ground can be swapped out; on the map it is instant. Swapping Atlas out for Jasper is the easter egg from the campaign: Jasper's magnetism lifts Atlas and flings him off the screen instead. The rest wait at the hub, where the party is chosen from the roster. The game starts with Jasper, Michael and Atlas (the campaign's first party, less Herald). Thomas and Malloc are optional: each is rescued from a ruin. Burke is optional too: he is found in the laboratory on Molunis. Judas is not reachable yet: the idea for later is that he is one of the Returners on Molunis and turns on them at a critical moment (see [docs/roster.md](docs/roster.md)). Someone who joins with the party full waits at the hub.
- **Death is permanent.** A character who runs out of health or falls down a pit leaves the party (the Village keeps them on the roster, as fallen), and the player picks a survivor to carry on. If the whole party falls but others wait at the Village, the area is lost and a new party goes out from the Village. When nobody is left at all the game ends. The one way back is a reanimation crystal, spent from the roster at the Village.
- **Crystal:** the loot and the healing. About three hunters in ten carry a piece and drop it when they die; touching it picks it up. It is unidentified until Ryman looks at it at the Village, where it turns out to be biomedical (heals 6 health) or, rarely, reanimation (raises a fallen character at half health). The party holds it in common and can only use it at the Village. Thomas sees who is carrying it: they glow faintly blue while he is on screen. Away from the Village the only healing is Malloc's, one health for each enemy his needles kill.
- **Title screen:** the game opens on it. THROME in block letters, each letter filled with one of the game's places and animated: the green radioactive glow, flashfire, Cisguard's steel, Molunis's red sand, the concourse's glass, and space (`src/title.js`). Under it: continue (with a saved game), new game, and options (mute, full screen, help), so sound and screen can be set before going in. Its music is the crystal theme.
- **Flow:** a new game opens with pages of story text, then drops the party straight into the first area, the Regan camp. After that it plays from the overworld. A story track decides which places are on the map and where the party is sent next. An objective is either an area to clear or a report to Ryman at the Village; reaching it shows the next pages and reveals the next place. Walking past the far end of an area clears it (Saigon's far end is the end of its second stage, the subway), except the Regan camp, which is only cleared once every hunter in it is dead, and Cisguard, which has no far end and is cleared at its terminal. The track currently runs the Regan camp, Ryman, Saigon, Ryman, Cisguard, Ryman, taking the gate to Molunis, the concourse hall to the Forge, the spaceport, then defending the concourse from the raid, and stops there. An objective can also be `defend`: destroy every raiding party on the Molunis map.
- **Fades:** going between the map and an area the screen fades to black and back (about a quarter of a second each way). Nothing moves and no input is taken during the fade, and keys held going in are let go, so a held key does nothing on the other side until it is pressed again.
- **Hubs:** each world has one: the place on its map marked `hub`. A lost party starts again from the hub of the world it was lost on.
- **The Village:** Throme's hub. A place on the map that the story moves between chapters (it is a convoy). Visiting it opens a menu: speak to Ryman (he gives the briefings), the roster (choose the party, raise the fallen), have him identify crystal, and heal (pick who each biomedical crystal goes to).
- **The concourse:** Molunis's hub. No Ryman there: its menu has the gate back to Saigon and the roster, and, while the hall is still the objective, the way on to the Forge.
- **The concourse hall:** the first area on Molunis. The first trip through the gate drops the party straight into it: a long hall of white stone with an outer wall of glass (red sand and a flashing sky beyond), light strips, banners, signs and posters in writing nobody can read, some of ships climbing to the stars. The party fights along it through swarms of security drones to the tall grey room at the far end where the Forge stands (scenery, like Saigon's cube). Reaching the far end clears it. It is meant to look like a modern marvel, not a ruin. A party driven out goes back in from the concourse menu.
- **The laboratory:** an optional place on the Molunis map, in the north-east. A long, low, dark room of growing vats, many burst, full of shamblers: things made the way Squishy was and not finished. They are slow, take a lot of killing, grunt when they notice the party, and lunge at anyone overhead. Burke is at the far end with Squishy, behind a barricade they cannot get over. It works as a ruin with someone in it (see Ruins). Invented; see [docs/areas.md](docs/areas.md).
- **The spaceport:** an area in the south-east corner of the Molunis map, on the map once the party has reached the Forge (the man in red goes there, and the party follows). Outdoors, and meant to be hard: scaffolding to climb and cross with pits under parts of it, ten gun towers whose guns fire bursts down at whoever they can see (a deck overhead or the foot of the tower is cover), and drones that keep coming in from both sides of the screen until the party reaches the landing pad. Nothing needs a jump over two tiles high or a pit over two wide, so Atlas can get through. At the far end the man in red lights the beacon. Invented, layout included.
- **The raid:** lighting the beacon brings ships. The party is back at the hauler with the objective of protecting the concourse. Once the hauler has covered some of the way back (30% of the distance), four ships land round the map one after another. While they do, the hauler and everything else on the map stop, and the view goes to each ship in turn, watches it down, and comes back to the hauler (jump or attack cuts this short and lands them all). Then a buggy drives out of each, all four at once, a second later, and makes for the concourse door at about two seconds a tile. Red arrows point to buggies that are off screen. Running the hauler into a buggy starts a fight on foot: open sand, the buggy stopped in the middle with a gun on its roof, and three to five Returner soldiers, who keep a middle distance and fire three-shot bursts with a wide spread. Each soldier has a force field that stops one hit of any kind, then is down for two seconds. Every so often, or sooner if he is stuck behind something or has no line to the party, a soldier jets into the air, swoops over the party's head to the far side and fires a steady stream down at them for a second or two before dropping; no more than two are up at once. The buggy also lobs shells, from any distance and whether or not it can see the party: the ground glows where one will land for nearly two seconds first, the blast is about four tiles wide and does 5, and it does nothing to the soldiers. Destroying the buggy wins the fight and takes it off the map; walking out of either end leaves it on the map, still going. If a buggy reaches the concourse the game is over. That does not erase the save, and a raid is not saved, so carrying on from the title screen starts the raid again from the landings. Destroying all four ends the track for now. Once the ships are landing, P on the map sends a second party out from the concourse in a second hauler: whoever is waiting there, up to four (the first four if there are more). P then goes back and forth between the two, each with its own people and hauler; the one the player is not with waits where it was left. If one party is wiped out and nobody is waiting at the concourse, play carries on as the other. When the raid ends the other party goes back to waiting. None of this is saved. Invented. The game's text has no name for the Returners yet.
- **Cisguard:** the Scapers' facility, entered straight from the road north. Dark, ruined and high-tech: flickering screens, broken glass, cables everywhere. Three kinds of machine walk its halls. The toaster is a box that starts priming the moment it is on screen: it skitters about in three bounces, crosses to its target in one wild bound that lands short of them or past them, slams down, then has to sit and cool, and starts again. The roller is small and wheeled, comes on at a steady clip, rolls straight up the side of anything in its way, and shocks for 1 from a short distance. The robot is a shambling humanoid: very slow, armoured, 40 health, with a heavy overhead slam it winds up for. The last room is the Scapers, emaciated, in tanks stacked up the walls; the terminal there is the only way to speak to them, and using it clears the area. All of this is invented and replaces the notes' walled prison and silver crystal robots; see [docs/areas.md](docs/areas.md).
- **Drones:** small flying orbs. A drone hangs off to one side of its target and a little above, lights its emitters for a moment, then fires a slow bolt at where the target is standing. They come in swarms that rouse together, and blow up (harmlessly) when destroyed.
- **Saving:** automatic, one slot, in the browser's localStorage. The game saves whenever the party is on the map, when a story beat starts, and when a character dies. Loading always puts the party on the map; areas are not saved part-way. Losing everyone erases the save. With a save present the title screen offers to continue. Bump `VERSION` in `src/save.js` when the shape of a save changes.
- **Ruins:** optional places on the map with no story. Each holds a cache of three to five unidentified crystal toward its far end (ten tiles or more short of the way out, so the crystal is not left behind by accident), and animals in between: bears on the ground and insects in the air. Either end is a way out. Opening the cache and leaving finishes the ruin for good; leaving without it leaves the ruin open, and its animals come back. Two ruins hold a person in place of a cache: Malloc, stuck half phased into a wall, and Thomas, pinned down in a warehouse by Protomac who must all die first. Reaching them recruits them, and leaving afterwards finishes the ruin.
- **Ambushes:** bikes circle fixed loops round groups of city blocks but chase the Orion briefly if it comes within a tile of them. A bike that catches the Orion on the overworld drops the party into one of three short streets with three to six enemies placed at random and an exit at each end. Getting out either way returns to the map, and killing more than half of the enemies first removes that bike for good. Bikes deal no damage on the map itself. Molunis has the same thing with drones: groups of them fly fixed loops, faster than the hauler, chase it if it comes within a tile, and one that catches it drops the party onto a short stretch of red sand under the flashing sky, with rock for cover, an exit at each end, and four to nine drones in two or three clusters hanging at random on either side. Destroying more than half of them removes that group for good.
- **Characters:** the roster comes from the campaign's player characters. Every power should trace back to a character sheet or something that happened at the table. See [docs/roster.md](docs/roster.md).
- **Tone:** post-apocalyptic science fantasy played fairly straight, with room for in-jokes from the campaign (the Jasper/Atlas throw is the model).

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

The original campaign notes are in `/path/to/campaign-notes`. Treat them as read-only.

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

## Tech

- **Platform:** web, so it is easy to share. The game is static files with no server-side component.
- **Engine:** none. Plain JavaScript (ES modules) drawing to a 2D canvas. No dependencies and no build step. A tile-based side-scroller does not need more, and it keeps hosting to "copy the folder".
- **Controls:** the directions and three buttons, the same everywhere. **Attack** is the primary button: in an area it attacks, and everywhere else it chooses, confirms, turns a story page, and on the map enters the place under the vehicle. **Jump** is the secondary: in an area it jumps (so does up), and everywhere else it goes back, skips the rest of a set of story pages (not in its first half second, in case it was a jump meant for the area just left), and on the map during a raid changes party. **Menu** (start, on a pad) in an area is the swap menu and nothing else; on the map it opens a small menu with the swap, the help, mute and full screen (where the browser can). On the keyboard: arrows or WASD, attack on X, Shift or the mouse button, jump on Z or Space, menu on Enter or Tab, and the mouse aims. The keyboard also has extras with no button of their own: Escape goes back, H opens the help from anywhere, M mutes, P changes party, and R reloads Thomas's shotgun early (it reloads by itself when empty). New things to do should go on the three buttons, not on new keys. In an area the camera leans toward the mouse (up to a quarter of the screen with the mouse at an edge), so there is more to see and aim at on that side. The look is NES; the aiming is not. On a touch screen the page puts controls over its edges instead: a direction pad on the left, on the right a jump button and a stick that is the attack button and the aim in one (a finger down on it attacks, and dragging it aims, as far as the edge of the screen at a full drag; a tap aims at the nearest enemy in view), and a menu button in the top corner. The pad, stick and jump button carry no labels. There the canvas fills the height of the page, not a whole-number scale, and it is landscape only (held upright, the page asks to be turned). The touch controls are in `index.html` (layout) and `src/input.js`; the rest of the game only sees the same actions and aim point as from the keyboard and mouse. The help screen's controls, and what it says about aiming, change to match when the page is played by touch. The help screen (`help` in `src/text.js`) lists the controls and rules and pauses the game; it scrolls, so it can grow. Keep it up to date when either changes.
- **Resolution:** 256x240 (the NES resolution), scaled up by whole numbers. Tiles are 16x16. Character frames are 16x32.
- **Timing:** fixed 60 Hz update step. Movement constants are in pixels per tick.
- **Sound:** synthesised with the Web Audio API (no samples). Throme's two looping themes, overworld and area, share one leitmotif, the ruin motif (A F E D, long-short-medium-medium, in D minor). Molunis has two more, overworld and destination, on a second leitmotif, the machine motif (D A D Eb in even eighths, then D held, in D phrygian), with the ruin motif surfacing in them bent into the same mode (A F Eb D). The title screen has a fifth, the crystal theme, after the Prelude of the Final Fantasy games: a harp running each of the overworld's chords up through the octaves and back, alone for the first half of the loop, then with the ruin motif over it. New themes should quote one or both. A level picks its theme with `music` (null for the area theme; Molunis's areas should use `'molunisArea'`). Sound effects cover every gun (the party's and the Protomac's), the Protomac working their rifles as the sight line appears (the warning before a shot), Michael's launch, Jasper's hum while he holds something and the rush when he throws it, Squishy's grunt, Malloc's heartbeat when he heals, biomedical healing, a choir when someone is raised, and the drones: their emitters charging (the warning before a bolt), the bolt, and the bang when one is destroyed. The raid adds a soldier's jet lighting, the buggy's shell going up, its whistle coming down (the warning) and the blast. M mutes music and effects together.

### Running it

ES modules do not load from `file://`, so serve the folder:

```sh
python3 tools/serve.py
# then open http://127.0.0.1:8765/
python3 tools/serve.py 8765 <this machine's address>   # to reach it from a phone on the same network
```

It tells the browser never to cache, so a plain reload always runs the current code. Do not use `python3 -m http.server` instead: it sends no cache headers, and the browser can then run a mix of new and old modules after a change (a new `level.js` with an old `world.js` once turned the subway rats into insects stuck in the floor).

### Layout

| Path | Contents |
|---|---|
| `index.html` | Page shell and canvas |
| `src/main.js` | Asset loading, render loop, and the game's modes (title, story, village, level, clear, overworld, gameover) including the Village menu, story pages, what happens when a character dies, and ambushes |
| `src/backdrop.js` | What is behind each kind of area (skies, skylines, Saigon's cube, the concourse's gate and Forge) and the light thrown over its foreground |
| `src/view.js` | The screen size, 256 by 240 |
| `src/input.js` | Keyboard, mouse and touch controls, turned into the actions and the aim point the game reads (`input`). Full screen. |
| `src/level.js` | Tile ids, the `Level` class, the street-building kit, one builder per area, the ruin layouts, the ambush streets, and `AREAS` (area id to builder) |
| `src/title.js` | The title screen's logo: the letter shapes and the animated fill of each, drawn pixel by pixel every few ticks |
| `src/devtools.js` | The dev panel (see Debugging). Not part of the game. |
| `src/save.js` | Reads and writes the one saved game in localStorage. What goes in a save, and when, is in `main.js` under "saving". |
| `src/story.js` | The story track: the ordered beats, each with the places it reveals, where it puts the Village, who joins, and its objective. The fields are described at the top of the file. Its words are in `text.js`. |
| `src/text.js` | Every piece of text the game shows, and the few words on the page around it: names, story pages, rescue scenes, help, menus, notices and labels. Edit wording here only. |
| `src/overworld.js` | The top-down map class shared by both worlds (driving on the grid, places, the gate, bikes, drawing), and Throme as a spec for it: ruin blocks, bike loops, cities, the Village, the burning belt and the shut-down line. The layout tables and the flashfire timing are at the top. |
| `src/molunis.js` | Molunis as a spec for the same class: its tiles, layout tables, the hauler's speed, and the concourse. |
| `src/characters.js` | Everyone who can join: sprite sheet, movement numbers, which attack each has, and who starts in the party |
| `src/player.js` | Physics, animation and attacks for whoever is on screen, including swapping in place. Tuning constants are at the top. |
| `src/world.js` | Everything else in a level: loose debris and barricades, Protomac hunters, the bear, the rats, the shamblers and the insects, the machines of Cisguard, security drones, Squishy (Burke's golem), someone waiting to be rescued, shots in flight, sparks, dropped crystal, crystal caches. Enemy tuning constants are at the top. |
| `src/menu.js` | The paused swap menu, a four-square of the party's portraits cropped from the idle frames. Also the forced pick after a death. |
| `src/music.js` | The synth, the scores for both themes, and the `Music` player. |
| `src/sfx.js` | Sound effects: one function per sound, a `MIX` table of their volumes, and `sfx.play(name)` for the rest of the game to call. |
| `src/font.js` | 3x5 pixel font. Use this for all in-game text; canvas text is anti-aliased and looks wrong. |
| `tools/gen_assets.py` | Generates every PNG in `assets/` |
| `tools/serve.py` | Local web server with caching turned off |
| `assets/` | Generated sprite sheets and tilesets. Do not edit by hand. `tiles_saigon.png` holds every area's tiles, the Regan camp's included, despite the name. |
| `docs/` | Design docs: [plot](docs/plot.md), [progression](docs/progression.md) (how the map carries the plot; the build plan), [roster](docs/roster.md), [areas](docs/areas.md) |

### Art pipeline

All art is drawn in code. `tools/gen_assets.py` holds each sprite as a grid of characters plus a palette and writes the PNGs. It uses only the Python standard library.

```sh
python3 tools/gen_assets.py                     # regenerate assets/
python3 tools/gen_assets.py --preview out.png   # also write an 8x contact sheet to look at
```

- Frame order in a sprite sheet and tile order in a tileset are shared with the JavaScript. Change both sides together.
- Each character sheet has 12 frames: idle, four walk, airborne, then the same six with the attack arm out. Jasper has a 13th for riding the plate. Judas has a 13th and 14th for clinging to a wall, without and with the rifle levelled.
- Characters share leg and arm animation. A new character is a palette, a head grid, and a torso grid passed to the `Character` class, plus optional extras drawn behind or in front (Atlas's sword, Thomas's coat tails).
- People who are not playable have sheets too, built the same way: Ryman (`ryman.png`), the old Regan woman (`woman.png`), the man in red (`redman.png`) and the Returner soldier (`soldier.png`, an enemy). The game crops the idle frame for a portrait, and draws it whole where they stand in a level.
- The bear, the rat, the insect, Squishy, the shambler, Cisguard's three machines, the tower gun and the raiders' buggy (64x32) are drawn from shapes with an automatic outline, not from grids. Two frames each, and Squishy has a third for his swing.
- Besides the character sheets there are small single sprites: the scrap plate, debris, the barricade, the prone hunter, and the Orion, the hauler and a Protomac bike seen from above. Those three are drawn nose-up and rotated by the game, and so are the raiders' buggy (`buggy_map.png`) and their ship (`ship.png`) on the Molunis map. `tiles_molunis.png` is Molunis's map tiles.
- The game only reads the PNGs. Hand-drawn art can replace a generated sheet later, as long as the frame layout matches.
- Look at the preview after changing a sprite. A grid that reads fine as text can still look wrong as pixels.

### Debugging

`window.throme` exposes `player`, `level`, `world`, `overworld` (Throme), `molunis`, `map` (whichever the party is on), `story`, `crystal`, `save`, `clearGame`, `mode`, `fallen`, `recruited`, `party`, `recruit(id)`, `input`, `menu`, `characters`, `enterCity(city)`, `enterAmbush()`, `enterVillage()`, and `step(n)`, which advances the simulation `n` ticks. `enterCity(overworld.cityFor('cisguard'))` jumps straight into an area (`molunis.cityFor('spaceport')` for the spaceport), `molunis.startRaid()` lands the ships, `enterRaid()` drops the party into a raiding party's fight, and `overworld.parkAt({ x: 24, y: 26 })` puts the Orion at the south edge of the belt. This is enough to drive the game from a browser console or a headless browser.

There is also a dev panel for testing by hand: the backquote key (`` ` ``) opens it, and the game waits while it is up. It is plain HTML (`src/devtools.js`), not part of the game's look, and what its buttons do is in `src/main.js` under "dev tools". It can:

- **Jump to any beat.** Both maps are put back to how they start, every earlier beat is applied (places revealed, the Village moved, its objective cleared, the party moved to Molunis if the gate has been taken), and the beat's pages play as usual. Optional things (ruins, the laboratory, broken patrols) are reset; the party, its health and its crystal are kept.
- **Have everyone join**, Judas and Burke included, and fill the party to four.
- **Raise and fully heal everyone.**

`throme.dev` is the panel object.

## Not decided yet

- The ending. [docs/plot.md](docs/plot.md) has the story up to where the campaign stopped, told as one party from the start (the campaign's second party is dropped).
- The open questions listed in [docs/progression.md](docs/progression.md).
- Level format. Areas are built in code from a shared kit. They should move to a data format once levels grow.

Don't assume answers to these. Ask.

## Built but not reachable, or not finished

Left for later on purpose. Don't fill these in unasked.

- **Judas** is fully built but has no way in. The idea for later: he is with the Returners and turns on them. Until then only `throme.recruit('judas')` reaches him.
- **Molunis** has three places on its map: the concourse (the hall is inside it), the laboratory and the spaceport. It has none of the rules from the notes (quarter gravity, the heat).
- **Thomas and Malloc** are optional, so a party can go without Malloc's healing, the only healing away from the Village.
- **The story** stops once the raid on the concourse is beaten ("to be continued"). The man in red stands at the spaceport's beacon and is otherwise only in the pages.

## Working conventions

- Design docs go in `docs/`.
- Text the player sees goes in `src/text.js`, never inline in code. A line with something filled in (a name, a count) is a small function there.
- When a design decision comes from the campaign, say where (sheet, log entry, or backstory) so it can be checked.
- When something is invented for the game, mark it as invented.
