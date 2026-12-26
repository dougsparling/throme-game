# Playtest findings

What the playtest bot has turned up, for follow-up. Nothing here has been acted on: these are findings, not decisions. How the bot works and what it may know is in [its README](../tools/bot/README.md).

All of it is on normal, as of `e05bd6c` (2026-12-26), from about 400 whole games, plus everyone alone in every area ten times over.

**How far to trust it.** The bot aims perfectly, reacts in a quarter of a second and swaps more than any person would. It is poor with Jasper's telekinesis and with anything perched out of a line of sight. So read the comparisons more than the absolute numbers, and be wary of anything that rests on Jasper, or on a game without Michael. Each finding says how sure it is.

## To follow up

| | Finding | Sure? | Next |
|---|---|---|---|
| 1 | Saigon can be farmed for vials | Yes, done in play | Decide if it matters |
| 2 | Malloc heals for free at planetary defence | Yes, done in play | Decide if it matters |
| 3 | Planetary defence can be run past | Yes, 40 of 40 | Decide if it matters |
| 4 | Burke wins raids with no attack pressed | Yes, 5 of 5 | Decide if it matters |
| 5 | A party may be unable to open the last ship's laser walls | Likely, from the bot's stalls and the distances | Try it by hand |
| 6 | A party may be unable to clear Judas's ruin without Michael | Unsure: may only be the bot | Try it by hand |
| 7 | The last third is long and samey | The times, yes; that it drags is a guess | Your call |

### 1. Saigon can be farmed for vials

Go in, kill the first enemies, pick up what they drop, and leave by the way in. The street is built afresh each time, enemies and vials included.

- 36 trips at about 11 seconds each brought 19 vials and cost no health.
- Some vials turn out to be reanimation, so this buys back the dead as well as health, which takes the edge off permanent death.
- It is open from the first time the party reaches Saigon. Other areas with a way out at the near end are built afresh in the same way, and have not been tried.

To see it: `node tools/bot/exploits.mjs`

### 2. Malloc heals for free at planetary defence

Drones keep coming for as long as the party is short of the landing pad, and the sapping crystal gives its wearer a point for each kill. Malloc went from 2 health to full inside 20 seconds, three times out of three, and stayed there for over three minutes. The soldiers at the launch towers and the builders at the overrides keep coming too, and have not been tried.

### 3. Planetary defence can be run past

All eight characters, alone and never attacking, got through every time (40 runs) in about 16 seconds, for 1 or 2 health (Jasper 4). Fighting through takes about a minute and costs more. The concourse's hall can usually be run as well (33 of 40).

### 4. Burke wins raids with no attack pressed

Squishy cannot be hurt, soaks up shots and swings at whatever is near him by himself. Burke alone won the raid's fight 5 times out of 5 in about 15 seconds for a point of health. He can do much the same in the Epsilon ambush (4 of 5) and the laboratory (3 of 5). He even beat Walter once in five that way, unhurt.

### 5. The laser walls in the last ship

The node behind the first wall is about 105 pixels past it. Thomas's shotgun carries about 70 and Alan's omnitool about 92, so it takes Michael, Malloc, Judas, or Jasper with something to throw. If those three are dead, and Jasper is dead too or has nothing in reach, there is no way on. The bot was stopped there in 7 of 48 games before it learned to board with somebody who can shoot. The breach is a way back out, so it only ends a game if nobody left alive can do it.

### 6. The sniper on the warehouse roof

The bot has never cleared Judas's ruin without Michael (0 of 32). The last sniper is on the roof, with no way up on foot, and crawls to stay over whoever is under it. Standing well back should bring it to the edge, where Malloc could hit it, and Jasper can fly up: the bot tries neither well.

### 7. Where the time goes

A finished game is about 43 minutes, with the story pages turned at once: 27 in fights, 8 on the maps, 5 on pages, 2 in menus. Over 40% of it is three stretches:

| | Minutes | |
|---|---|---|
| Soltaris, up to the overrides | 8.3 | about four passages at 38 seconds each |
| The ships | 6.0 | four launch towers at 56 seconds each, then the last ship |
| The raid on Molunis | 4.3 | eight fights at 23 seconds each, all alike |

The bosses are short beside them: Gan about 24 seconds, Walter and Genesis about a minute each.

## Who does the work

From 48 games. Damage per minute is of time on screen, in areas.

| | Time on screen | Damage | Per minute | Falls a game |
|---|---|---|---|---|
| Malloc | 33% | 35% | 252 | 0.27 |
| Michael | 36% | 27% | 178 | 0.31 |
| Thomas | 6% | 17% | 642 | cannot, until aboard the ship |
| Atlas | 14% | 12% | 206 | 0.27 |
| Judas | 7% | 8% | 249 | 0.33 |
| Alan | 1% | 1% | 304 | 0 |
| Jasper | 3% | 0% | 16 | 0.12 |

- **Malloc matters most.** With him kept off the screen the others fall 6.1 times a game, against 1.3. The game still gets finished about as often (27 of 32 either way), on reanimation crystal.
- **Then Thomas:** 3.9 falls a game without him. Alone, he beats Gan in about 9 seconds, 10 times out of 10. Only Michael can also do it alone.
- **Alan comes too late to be used.** The party is full by then, and he is not better than anyone in it.
- **Jasper cannot be judged by this** (see above).
- Burke was never fetched: the bot skips the laboratory.

How often the game is finished without Atlas, Judas, Alan, Jasper or Thomas (21 to 27 of 32) is too close to tell apart from this many games.

## What works

- **Swapping all the time.** It is free and stops the action, so the party's health is one pool. The bot does it about 240 times a game.
- **Bears:** Michael's arrowhead from a distance, then Atlas, with the stroke timed as it comes in.
- **Soldiers:** anything quick. A field is back in two seconds, which can be sooner than Michael's next arrowhead arrives: he was held off for good from behind a crate twice.

## Not tested

The barracks, the greenhouse, Malloc's lab and ruins 1 to 4 and 7 in a whole game; abilities (it never presses the button); easy.
