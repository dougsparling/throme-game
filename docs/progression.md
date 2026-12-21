# Progression

How the world map carries the player through the [plot](plot.md). Each section says what of it is built.

**Built so far:** steps 1 to 8 of the build order. The story track, text screens, map reveal, saving, the Village, crystal, the Regan camp, generic ruins, and the larger map with the burning belt and the shut-down line exist. The track runs: intro, the Regan camp (the game drops straight into it, and every hunter there has to be killed), take the pages to Ryman, Saigon, report to Ryman, Cisguard, report to Ryman, the gate, the concourse hall on Molunis to the Forge, the spaceport, then defending the concourse from the raid, and stops there ("to be continued"). The Village moves to a new place on the map for the later reports. Saigon is its street, then a drop into the subway (low roof, packs of giant rats); the mall, the Klein and the gate are told in the text for now. Six ruins appear on the map as the story goes: three with Saigon, three with Cisguard. One of each three holds someone to rescue (Malloc, then Judas) instead of a cache. Ryman's last beat opens the gate in Saigon; taking it is the objective, and the first trip is a beat of its own (the arrival at the concourse). Molunis's map has the concourse, the laboratory (optional, with Burke) and the spaceport; see Molunis below. After the raid the Forge makes the anti-crystal and three vials of the party's choosing, and the party goes straight back through the gate to Saigon. That is the time skip: the gate is damaged behind the party and the map is in its burning state (step 9; see The time skip). The party finds the Village abandoned, then goes back to Cisguard, which can be entered again and is a different place (arcs, jets of fire, crazed robots; `cisguardAfter` in `src/level.js`). A Scaper there says it has been months, and the track stops.

## Decisions

Doug's calls, 2026-11-10:

1. **Crystal is the loot.** Unidentified crystal drops from fallen foes, Protomac hunters included. Ryman identifies it at the Village. Some of it heals; a rarer kind raises a fallen ally at half health. It is held by the party as a whole and used only at the Village.
2. **The game opens at the Regan camp**, where the story started.
3. **The main areas come in sequence.** The player is funnelled from one to the next. Off the main path are generic ruins: optional, risky, and worth entering for crystal.
4. **Molunis gets its own overworld**, crossed in a grav hauler, with its own music.

## The shape of it

- One map of Throme, used for the whole game, so that the time skip shows the player a place they know.
- The map starts mostly unknown. Places appear on it as the elders decipher the Book of Toloway. A place that is not on the map cannot be entered.
- A story track decides what is on the map and where the party is meant to go next.
- The Village is the hub between chapters.

## Story track

One objective at a time. Each row reveals the next destination.

| # | Objective | Where | What it reveals |
|---|---|---|---|
| 1 | Drive the Protomac from the Regan camp | Regan camp | The lost pages |
| 1b | Take the pages to Ryman | The Village | Saigon appears |
| 2 | Explore Saigon | Saigon: streets, mall, subway | The deal with Sari; the Village rendezvous |
| 3 | Report to Ryman | The Village | Cisguard appears |
| 4 | Ask the Scapers about the ticket | The road north, then Cisguard | Where the gate leads |
| 5 | Report to Ryman | The Village | The town meeting; the schematic crystal |
| 6 | Open the gate | Saigon: the crowd and the cube | Molunis |
| 7 | Molunis | The Molunis overworld and its areas | The way home |
| 8 | Get out of Saigon | Saigon, after the time skip | The changed map |

After row 8 the plot doc has no more story, so neither does this.

## The Throme map

Rough layout. Saigon is across the Sodam Desert from where the Village starts, on the east side of the map, so the drive there passes the first three ruins (Doug's call; the notes put Saigon "ten clicks" from the Village). Cisguard is far to the north (a three-week trip in the log). One ruin sits north of the belt and just short of the line, in sight of the road to Cisguard.

```
            CISGUARD
     - - Orion shut-down line - -
                 ruins
     ~~~~~~ burning belt ~~~~~~~

            Village (row 3)        ruins   Village (row 5)
        ruins       ruins
   ruins                                   SAIGON

   Village (start)  REGAN CAMP      ruins
               Sodam Desert
```

What is on it:

| Thing | Behaviour | Status |
|---|---|---|
| Ruin blocks | Walls. The Orion moves on the grid between them. | Built |
| Protomac bikes | Circle fixed loops, chase the Orion if it comes within a tile, and start an ambush if they catch it. Five outriders ride back and forth along the streets round the outside of the city (Doug, 2026-11-22: skirting the edge was too easy) | Built |
| Main areas | Appear when the story reveals them. Entered once per visit, in order. | Built |
| The Village | A hub node. It sits in a different place in different chapters (the campaign used rendezvous points). | Built |
| Generic ruins | Optional side areas. See below. | Built |
| The burning belt | Flashfire tiles that flare on a timer. Crossing it is a timing puzzle on the grid. From log 2.1: "carefully make their way across the burning terrain by going slowly". | Built |
| The shut-down line | The Scapers disable the Orion short of Cisguard (log 2.1). The Orion stops here and the last stretch is a road level on foot. | Built |

The map is 48 by 72 tiles: the old 48 by 36 map is its southern half.

### The belt and the line, as built

- **The belt** is six rows across the whole map (rows 20 to 25). Fire travels along each row at a tile every 12 ticks, alternate rows in opposite directions. About ten tiles in every seventeen are alight, leaving a gap of about seven that travels with the fire, and a tile's cracks glow for 36 ticks before it lights. (It was six alight in seventeen; Doug, 2026-11-22, wanted the crossing to need sideways movement, not just waiting in one spot. Eleven in seventeen was brutally hard; ten is right.)
- A flashfire under the Orion throws it back to the last tile it rested on outside the belt. Every living character loses 1 health, but never their last point: nobody dies on the map. The health cost and the throw-back are invented (approved by Doug); the log has a heat blast stripping the Orion's armour.
- A blind dash straight across never works, and nor does sitting in one column: a gap passes over a tile in under a second and a half, and the gap in the row ahead often does not reach the same column in time (going straight up works in 14 columns of 48, and only at the right moment). Driving along with a gap until the one in the row ahead crosses it always gets across, even a little slower than the Orion goes. The best crossing takes about four and a half seconds, five and a half at worst.
- **The line** is row 14. Driving north onto it with Cisguard on the map shows two pages (the Orion goes dark) and starts the road north on foot. Clearing the road leads straight into Cisguard without going back to the map. Clearing Cisguard puts the party on the map at Cisguard with the Orion working, and the line is gone, so the way back to the Village is across the belt again.
- Before Cisguard is on the map the Orion simply will not cross the line. This is invented, to keep the main areas in order (approved by Doug).
- **The road north** is a dirt road under a sky full of distant flashfires, with three bears, three swarms of insects, and an abandoned gas station half way along whose kiosk (the booth from log 2.1) holds a crystal cache. Clearing the road sends the party straight on to Cisguard, so crystal left lying there is lost, and the cache is gone once the road is cleared. The log names no enemies on the road; the animals are borrowed from the ruins (approved by Doug). A party that has walked the road and then loads a saved game goes from the line straight into Cisguard.
- Ryman warns about the belt when he sends the party to Cisguard. The Village's two later rendezvous points are both south of the belt.
- All of the numbers are guesses to tune by playing.

### Areas with stages and states

An area is a chain of levels, and the same place can hold a different chain on each visit.

| Saigon visit | Stages |
|---|---|
| Row 2 | Streets, mall, subway, ending at the Klein hideout |
| Row 6 | Short: the Protomac crowd, the cube, through the gate |
| Row 8 | The same streets burning, then down through the cube floor into the subway |

## The Village

Where each chapter turns over. On the map it is a node the party drives to.

- **Briefings.** Ryman gives the next objective. This is where the story is told.
- **Identification.** Ryman identifies crystal the party brings back.
- **Healing and raising.** See the next section.
- Later, possibly: Espia improving Atlas's armour (from the roster doc).

After the time skip the Village is grounded and under raid, at a fixed place.

## Crystal

The loot and the healing economy in one.

### How it works

1. Fallen foes sometimes drop **unidentified crystal**. The party picks it up. In the field it is all the same: a silver glob.
2. At the Village, Ryman identifies each vial (on Molunis, Thomas does it at the concourse). Most turn out to be one of the kinds below. The first time a kind turns up he explains what it is for, once, whichever of the two is asked.
3. Identified crystal is spent at a hub: the Village, or the concourse while Thomas is there.

| Kind | Rarity | Effect |
|---|---|---|
| Biomedical | Common | Heals. Spent at the Village to restore health. |
| Reanimation | Rare | Raises a fallen ally at half health |
| Worn kinds | About 1 in 5 | A boon for whoever wears it. One vial each, handed out at a hub. See below. |
| Kinds that give an ability | Not built | To be decided: which abilities, and what button they go on. |
| Story crystal | Given by the story | The anti-crystal (from Thomas's scene at the Forge) and the beacon (taken off the Epsilon). Never found among unidentified crystal, never made by the Forge, and nobody can wear it. Listed in yellow with what the party holds, and among the kinds on the ASSIGN CRYSTAL screen. The beacon is what points the party at the Epsilon encampment. |

### Crystal that is worn

Built (Doug's brief, 2026-11-15). It turns up among unidentified crystal like the rest, so any vial can be one; this drops the earlier idea that only crystal users carry the exotic kinds.

| Kind | Effect | From the notes |
|---|---|---|
| Vitality | 4 more health | "Crystal HP (30)", Epsilon Carrier |
| Haste | Walks and flies 20% faster | "Crystal Flight (move 14)", Epsilon Scout |
| Ward | Stops one hit outright, then is down for 15 seconds | "Crystal Damage Resistance (force field, ablative)", Epsilon Scout |
| Armour | 1 off every hit, which still does at least 1 | "Crystal Armor (DR 10)" |
| Evasion | One hit in four misses | "Crystal Enhanced Defenses (Dodge +3)" |

- One vial to a character. The hub's ASSIGN CRYSTAL screen lists everyone who has joined with what they wear; picking someone opens a list of every kind there is a spare of, the one they wear, and none, and choosing from it gives them that. What they wore goes back to the spares.
- Someone who falls keeps theirs. It does not go back to the spares until it is taken off them on that screen. Someone raised still wears it.
- Vitality raises the top of the health bar. Someone unhurt stays unhurt when it goes on; someone hurt gains nothing until healed.
- None of the five heals, on purpose: Malloc's draining stays the only healing away from a hub.
- The numbers are invented and are guesses to tune.

Other passive traits in the notes that would work the same way, not built: regeneration (on four of the sheets; set aside because it undercuts hub-only healing), heat tolerance (Malloc's and Thomas's sheets; flashfire on the map would not hurt the wearer), danger sense or precognition (enemy tells shown earlier), and detect crystal (Thomas's glow, for whoever wears it).

Candidates for crystal that gives an ability, from the same sources, not built: Thomas's force punch, a held barrier (Epsilon's Create Barrier, Thomas's bracers), his time sense (a moment of slow motion), invisibility (the Epsilon Scout), and Malloc's phasing through walls.

Permadeath stays as built, with one way back: a reanimation crystal.

### Where this comes from

Most of this is already in the campaign's crystal rules:

- Crystal passes to a new host on death, and extraction "always succeeds on an incapacitated or slain foe". Foes dropping it is in keeping.
- Ryman has a crystal extractor and the extraction skill, and the rules say the skill "can also be used to determine what Crystal a given target possesses". Identification is his job on the sheet.
- Ryman's crystal college is healing, and he knows a restoration spell. In log 2.2 he cures the party's radiation sickness.

Invented for the game: crystal as a countable pickup, the biomedical and reanimation kinds, and raising the dead.

### As built

| Number | Value |
|---|---|
| Chance a hunter carries a vial | 3 in 10 |
| Chance a vial turns out to be reanimation | 12 in 100; the rest are biomedical |
| Health one biomedical crystal restores | 6, to whoever the player picks |
| Health on being raised | Half, rounded up |

- A dropped vial has to be touched to be picked up. One left behind when the party leaves the area is lost, and so is one that falls down a pit.
- Ryman identifies everything the party holds at once.
- Healing opens a list of everyone living, in the party or waiting at the Village, with their health. Picking someone spends one crystal on them. The list opens on whoever is missing the most, and stays open so several can be spent in a row.
- All of the numbers are guesses to tune by playing.

### Settled

- **Who drops it:** Protomac hunters carry crystal too. This stretches the notes, where crystal belongs to crystal users, and is accepted. The exotic kinds are saved for the real crystal users (Epsilon, Scapers and their robots).
- **Whose it is:** one inventory for the whole party, so nothing is lost when a character dies. The kinds that are worn are the exception: a vial is on one character, swapped at a hub, and stays on them if they fall until it is taken back.
- **Where it is used:** only at a hub, for now: the Village, or the concourse while Thomas is there (invented, Doug's design). Getting back there is the cost of healing.

- **Thomas sees it:** enemies carrying crystal have a subtle blue glow while Thomas is on screen. This is the Detect Crystal on his sheet. Built: it shows even on a hunter who is still hidden.
- **Malloc heals without it:** he recovers one health for each enemy his needles kill. Built. It is the only healing away from the Village, and it replaces the regeneration over time on his sheet, which would be hard to balance here.

## Generic ruins

Optional places off the main path. No story, no name: a ruin to go into for crystal.

- **Reward:** a cache of unidentified crystal.
- **Risk:** animals, not tribes. Two to start with, both invented for the game:
  - A mutated bear: fast, closes distance, hits hard.
  - Flying insects: they go where Jasper goes, so hovering above the fight stops being safe.
- The notes have creatures that could fill the same roles or join them later: spitbeasts (pack cats that spit acid), the black beetle swarms in the Saigon subway, and the leaping many-eyed beasts of the Western Scarps.

### As built

- Four ruins on the map, in two layouts: a long street broken by four pits (the old Crossroads placeholder), and a shorter one with the cache at the back of a gutted building.
- Two more ruins hold a person in place of a cache: Malloc (revealed with Saigon) and Judas (revealed with Cisguard). Rescuing them recruits them; see [the roster](roster.md).
- The cache holds three to five vials. Touching it spills them; they still have to be picked up.
- Either end of a ruin is a way out. Opening the cache and leaving finishes the ruin: it cannot be entered again. Leaving without opening it leaves the ruin open, and the animals are back next time.
- **The bear:** 28 health, a little faster than anyone walks and than Jasper flies. It charges whoever it notices, hops low obstacles, will not run into a pit, and leaps about four tiles at anyone in the air above it. 4 damage, then it backs off for most of a second.
- **The insects:** swarms of three or four, 2 health each. They drift toward whoever they notice a little slower than Jasper flies, weave, and dart from close in. 1 damage a sting, then they pull back.
- Animals carry no crystal. Malloc's needles drain them as they do hunters.
- All of the numbers are guesses to tune by playing.

## Molunis

**Built:** the map, 40 by 40, with the concourse, its parking tracks (two dead haulers and the empty track), the derelict lot, the rails and the rusted box, the building to the east, and invented domes, metal scaffolds and wrecks. Hauler tracks run out from the parking tracks to every dome, scaffold and building (invented; the map lays them itself, branching off a shared trunk). Nothing grows anywhere on it: the map is meant to be lifeless (Doug's call). Fire along the north edge and storm along the south are the map's walls. The party's hauler crosses it at 16 ticks a tile. The gate goes both ways from the concourse and from Saigon; the hauler waits wherever it was left. The first area is inside the concourse: the hall from the gate to the Forge, fought through swarms of security drones (see the areas doc). The first trip through the gate goes straight into it, and reaching the Forge is the end of the track for now. Five groups of security drones roam the map on fixed loops at 1.45 pixels a tick against the hauler's 1 (the same edge a bike has over the Orion); one that catches the hauler starts a fight on foot out on the sand, and winning it removes that group for good. The loops and the fight are invented. After the Forge the spaceport appears in the south-east corner, with a hauler track running to it (see the areas doc). Clearing it lights the beacon, and the objective becomes protecting the concourse: once the hauler is within 70% of the spaceport's distance from the concourse door, four ships land (north, east, south and the middle of the map, 150 ticks apart) and a buggy drives out of each toward the door at 0.13 pixels a tick. The hauler running into one starts a fight on foot; winning removes the buggy, and removing all four ends the track. A buggy that reaches the door ends the game without erasing the save, and since a raid is never saved, continuing starts it again. The spaceport, the beacon and the raid are Doug's brief (2026-11-12), not the campaign's order of events. During the raid P sends a second party out from the concourse in a second hauler and switches between the two (Doug's design). Not built: the maintenance tunnels, quarter gravity and the heat. Its music is composed (below).

A second overworld, on another planet. The party arrives through the gate without the Orion and crosses the map in one of the grav haulers parked in the concourse. The chapter 3 notes describe them: long-distance haulers bearing the Dyson insignia, no cockpit, each with an intelligence that has long since malfunctioned.

- **Look:** lifeless. Red sand, metal structures and domes, and nothing that hints at vegetation, under a sky of constant flashes, with fires to the north and endless storm to the south (chapter 4 notes).
- **Places on it**, all from the notes: the concourse where the gate is, the Forge inside it, the hatch down to the maintenance tunnels, the wreck of the Returner ship burning in the distance, the rails running to the horizon.
- **Rules that differ:** quarter gravity on the surface, so jumps go three times as far (chapter 4 notes). The air outside is too hot to breathe; the notes have it draining fatigue and burning slowly.
- **What moves on it:** security drones before Genesis dies, Returner marines after.

### Music

The Molunis map gets its own track and a second leitmotif.

- **The machine motif:** high-tech and mechanical, against the ruin motif's falling line. The reference is "Devil's Lab" from Final Fantasy VI: industrial, clanking, relentless.
- **The track:** more mysterious than the Throme overworld theme.
- The ruin motif can surface inside it. Molunis is where the ruin was made.

**Composed** (`src/music.js`), as two tracks:

- **The machine motif:** D A D Eb in even eighths, then D held: level and climbing where the ruin motif is uneven and falling. D phrygian, for the flat second's cold edge. On Eb chords it is played Eb Bb Eb F, to stay in the mode.
- **Molunis overworld** (`molunis`, 72 bpm, 8 bars, twice round): the machine motif as a clanking ostinato on D that ignores the chords, over a resonant machine hum, a low pedal and the storm, with ticking sixteenths. The first time a glass bell plays the motif slowly; the second time the ruin motif rises out of it, bent into the mode (A F Eb D).
- **The burning map** (`burning`, 44 bpm, 8 bars, twice round): Throme's map after the time skip. The ruin motif at half speed, an octave down, over the open fifth, a lot of wind, a boom every sixteen beats and a bell that sighs F to E after it. First time: the motif, then an answer that stops on C sharp over an A chord. Second time: the tune from a step higher, then the motif down to D over B flat.
- **Fights on the burning map** (`burningArea`, 138 bpm, 16 bars, twice round): the ruin motif in two beats, as an ostinato, over a pedal bass and a kick on every beat. Four bars each on D, E flat and E, then two on F and two on A. Snare and hats come in at E flat, sixteenths and the motif at full length at E, and a snare roll over the A. Second time round a tremolo swells over the long tune. Any area entered from the burning map plays it unless its level sets `music`.
- **Molunis destinations** (`molunisArea`, 112 bpm, 16 bars, twice round): the machine motif drives the bass in eighths without a break and is the lead's hook, over stamping kicks, anvil backbeats, ticks and steam. In the second half the bent ruin motif plays at full length on each chord over the same machine bass and comes home on D. The concourse hall plays it; any other area gets it by setting `music` to `'molunisArea'`.

## The time skip

In the game the skip is months, not the campaign's fifteen years (Doug, 2026-11-16: fifteen years does not fit what is to come). Nothing in the game says how long it has been until a Scaper at Cisguard says so.

Row 8 returns the party to the same map, changed. From the chapter 5 notes:

- Saigon and hundreds of square kilometres round it are burning, under a rain of red ash.
- Flashfires and eddies cover land that used to be safe.
- The Protomac control most of the usable land: more patrols.
- The Epsilon are waiting at Saigon.
- The Village is grounded. The Regan camp is gone.

In practice this is a second state of the same map: a different palette, more hazard tiles, a different set of things moving on it.

**Built** (`burnThrome` in `src/overworld.js`): a red wash and falling red ash; 54 patches of flashfire south of the belt, thickest round Saigon, each lighting all at once on the belt's cycle; no patrols and no ruins (Doug's call: the chance at their crystal and people has passed); the Regan camp off the map; the gate in Saigon dead; the burning sky behind any fight entered from the map; and the Village abandoned where the story last put it, with a beat on going in and a hub with no Ryman (Thomas sees to crystal there). **Not built:** eddies and a burning Saigon area.

**The Epsilon** (Doug's brief, 2026-11-16) are not at Saigon. They catch the party on the map instead:

1. After Cisguard the objective is to go back to the Village. Four rows south of the belt a red skiff appears off the screen and runs the Orion down at 4 pixels a tick (the Orion does 1.6). There is no avoiding it.
2. Pages: the Epsilon's offer (go free, if the quest is called off), which is refused without a word.
3. The fight: the ambush street under the burning sky, walled at both ends, no pits, two carriers and three scouts. It ends with the party dead or the last of the Epsilon on his knees. A party lost with others waiting at the Village is hunted down again at once.
4. The last one kneels, the view sweeps to him, and the screen fades out slowly. Pages: he talks until whoever was on screen kills him.
5. The objective is the Village again, and nothing says why it matters. One vial of their crystal is a beacon, and the player first hears of it when Thomas identifies crystal there: it is listed with the rest, and his pages follow. From then it is story crystal. It puts two places on the map, both in a district of ruin in the north-east that only exists in the burning state: the Epsilon encampment at the end of a winding passage one tile wide, and a burning ruin with a cache down a spur off it. Four patches of flashfire burn along the way.
6. Going into the encampment is a beat: what the beacon shows (a camp behind a camouflage field, tents packed to move, foot patrols, a command post), then the choice to raid it now or wait. Raiding it is crossing its own map on foot past Epsilon foot patrols, which alert the camp when one gets away, to the command post (a page, and the end of what is built). The armoury, the infirmary and the jail (Alan) are optional, off the narrow ways. Doug's brief (2026-11-17); see AGENTS.md.

Two or three of the five Epsilon carry crystal, by count and not by chance, and whatever is left lying is picked up when the fight ends, so the party comes away with two or three vials, one of which turns out to be the beacon.

7. The command post is Gan, the leader of the scouts. Pages: he knows Walter, but Walter comes and goes as he pleases, and the Epsilon never betray their own. The fight is in his tent and cannot be left; he ends on his knees, ready to talk: Walter went to an ancient port deep in the Sodam, picked over long ago, for reasons nobody knows. The party is put back on Throme's map with the encampment cleared, and 120 rows of empty desert open south of the city with the port at the far end (a page, and the end of what is built). Doug's brief (2026-11-22); see AGENTS.md.

8. The ancient port looks abandoned, but a glow shows high up in its communications tower, and inside there is clanking. The party climbs the tower, a vertical area of switchback flights under guns and Cisguard's machines and drones, to the hatch at the top. On the roof is Walter: surprised to be found, too late regardless, with the Returners on their way carrying what the Forge made, after which he will not need the others. The fight on the roof cannot be left; it ends with the flashfire he calls down at the last burning him away. Then his laughter echoes after him, and five Returner ships land beside the launch towers on the port's concrete pad on Throme's map, and the track stops. Doug's brief (2026-11-22); see AGENTS.md.

Open: what the ancient port is for (the chapter 5 notes have the Protomac launching a high-altitude grav vehicle, the Agaros, from "an ancient port", which may be the same place), what the Returners bring and what they do once they are down, and who "the others" are that Walter will no longer need.

## What has to exist first

- **Saving.** A game this long cannot restart from the beginning on every reload. **Built:** automatic, one slot, saved on the map.
- **A way to tell story beats:** text screens at the least, for briefings and deals.
- **The story track** itself, and map nodes that appear when it says so.

## Suggested build order

1. Story track, map reveal, and text screens, using the three areas that exist. **Done.**
2. Saving. **Done.**
3. The Village as a hub. **Done**, as a menu with Ryman's briefings. Identification and healing arrive with crystal in step 4.
4. Crystal: drops, identification, healing, raising. **Done.**
5. The Regan camp as the opening level. **Done.**
6. Generic ruins, with the bear and the insects. **Done.**
7. The larger map, the burning belt, and the shut-down line. **Done.**
8. Molunis, with its track. **Done**: the raid on the concourse, the Forge, and the gate home, which is the time skip.
9. The time-skip state of the map. **Done** as far as the list under The time skip.
10. The Epsilon's ambush, the beacon and the passage. **Done.** The encampment itself is a place with no area.

Steps 1 to 4 make the existing game into a loop that can be played and tuned. The rest is content.
