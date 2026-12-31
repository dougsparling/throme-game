# Playtest findings

What the playtest bot has turned up, for follow-up. These are findings, not decisions. Findings 1, 2, 5, 6, 8, 9, 11, 12 and 13 have since been acted on in the game, and what that did is in [After the fixes](#after-the-fixes); everything else here is from before them. How the bot works and what it may know is in [its README](../tools/bot/README.md).

All of it is on normal unless it says otherwise, as of 2026-12-26, from about 3,900 whole games and 48,000 single fights. The game's code is that of `917e5e5` on `main`, with save slots added.

**How far to trust it.** The bot aims perfectly, reacts in a quarter of a second and swaps more than any person would. It is poor with Jasper's telekinesis and with anything perched out of a line of sight. So read the comparisons more than the absolute numbers, and be wary of anything that rests on Jasper, or on a game without Michael. Each finding says how sure it is.

## After the fixes

Forty whole games each, the usual way of playing, on the same seeds (2026-12-26). "Before" is the game the rest of this file is about. "Fixes" is `bba9c6c` on `main`: Malloc's needles short and spraying, sapping by toughness, wards 2 off a hit, armour a third off, recharging only on screen, vials from an enemy's first death only, no arrowhead left behind. The next four are that with one rule put back as it was.

| | Finished | Flawless | Falls a game | Damage, in games finished |
|---|---|---|---|---|
| Before | 34 | 17 | 1.5 | 175 |
| Fixes | 29 | 0 | 5.2 | 223 |
| Fixes, but needles as long and straight as before | 32 | 11 | 3.2 | 214 |
| Fixes, but sapping always heals | 32 | 3 | 3.9 | 219 |
| Fixes, but reloads and wards go on off screen | 31 | 3 | 5.1 | 212 |
| Fixes, but vials from every kill | 29 | 0 | 5.2 | 223 |
| Fixes, needles a tile longer (about 115 pixels), and ambushes that come from both sides at once | 28 | 2 | 3.9 | 216 |

- **The game is harder on the bot now, and it is people lost rather than games lost.** The games finished are within luck of each other. Seventeen flawless games to none is not.
- **Malloc's range is the largest part of it** of what was tried, then sapping. He is on screen 17% of the time instead of 33%, and is hurt nearly twice as fast while he is. No one rule put back undoes it all.
- **The launch towers are where it shows:** nobody fell at one before, and 54 did in 40 games after. The towers have not changed: parties get there worn down, with 1 to 4 health each.
- **The vial rule costs an ordinary player nothing:** the games were the same to the tick.
- **The last row changes two things at once,** so it does not say what each does.
- **Some of this is the bot.** It was tuned to the new rules only roughly, and may not be playing a short-range Malloc well. It has not been taught to knock the power cell with Atlas or Squishy.
- **Stuck games** (one to three in 40) have not been run down. The one in Judas's ruin is Atlas going back and forth under a vial on the warehouse roof, which the bot finds no way up to; there is a ladder, so it is probably the bot.

## Thomas at the port, and easy for an average player

Sixty whole games each on the same seeds (2026-12-26), with `tools/bot/bench.mjs`, which is now how to tell whether a change made the game harder ([README](../tools/bot/README.md)).

- **The port became much gentler** with Thomas crashing in and the port as a hub, in place of two parties: 0.05 people lost there a game against 1.95, 13.6 health against 23.2, and 4.7 minutes against 7.1. The usual player finished 29 of 60 against 35, which is within luck.
- **Crystal spent at the port is mostly wasted,** since the ship's hospital mends everyone just after. The bot at first healed there freely, got to Soltaris with 0.9 biomedical vials rather than 3.7, and finished 25. Nothing tells a player this.
- **Easy does what it is for.** The average player finished 46 of 60 on easy (6 lost, 8 stuck) and none on normal (57 lost, 3 stuck).
- **On normal the average player goes under early:** 47 of 60 never got past the Cisguard part. They lose people in the metro (58 in 60 games), on the road north (74) and in Cisguard (111). On easy it was 20 in Cisguard and 7 on the road.
- **On easy the raid on Molunis is the worst of it:** 34 people lost there, more than anywhere else, and 3 of the 6 games lost.

## Searchlights, the barrier, shuffling and the wider ambush

Sixty whole games each for three players on the same seeds (2026-12-29): `d646ad1` against `9e80263`, the commit before it. Also 40 games each with barrier, rage and reflect crystal handed out at the start, and about 100 stretches of play at random with barrier or rage worn, looking for what should not be possible.

- **Soltaris is a good deal harder, and it is the searchlights.** The usual player is caught 2.5 times a game against 1.0, and the average one on easy 2.8 against 0.9. The average player on easy finished 43 of 60 against 54 (13 seeds worse, 2 better: 1 in 140 by luck), losing 41 health there against 32, and more people to Genesis just after. The usual player finished 30 against 38, which is within luck.
- **It is both the bounce and the speed.** On Soltaris alone, 24 games of each: caught 0.7 times with neither, 1.5 with the bounce alone, 2.2 with the speed alone, 2.3 with both. At 1.15 or 1.2 with the bounce it was 1.4 and 1.2, which 24 games cannot tell apart. These games all ended in a loss on Soltaris, so compare them only with each other.
- **Nothing else moved by more than luck,** but for the Regan camp for the average player on normal, a little gentler (5.9 health against 7.4), which has not been looked into. The wider ambush is no easier or harder for the bot.
- **With barrier, rage and reflect handed out,** 26 of 40 finished both before and after. The bot uses the barrier only against shots and never shuffles on purpose, so this says little of what they are worth to a person.
- **Before these changes the Epsilon had already become harder** than on the 26th, as meant: the encampment and Gan cost the usual player 21 health against 11.
- **Found and fixed:** the barrier could put its wearer back inside a ledge they had just walked off.
- **Found, there before, and fixed since:** the ground had no side below the bottom of the map, so Jasper falling down a pit could drift in under it, and his plate brought him up inside the ground. The sides of a pit now go on down.
- **Stuck games** were as common as before (7 of 180 against 6), in the same places but for one of Jasper dithering in Saigon with nothing in his way.

## The quicker guns, and the encampment's way out

Sixty whole games each for three players on the same seeds (2026-12-30): `7d0b076` against `d646ad1`.

- **Planetary defence costs more,** as it was meant to since its guns were made quicker: the average player on easy loses 19 health there against 15 (by luck: under 1 in 1000). The usual player loses 9 against 7, which is within luck.
- **The raid after it costs the average player on easy less,** 21 against 26 (under 1 in 1000). Nothing was changed there on purpose, and it has not been looked into.
- **The encampment is no harder** for having somebody behind all three barricades on the way out: the usual player loses 20 there against 22, and on easy 11 against 10.
- **As many finish as before:** the usual player 28 of 60 against 30, the average one on easy 44 against 43, and on normal none, as ever.
- **Stuck games** were 11 of 180, against 7: four in ruins, three in the last ship, two in the raid, one in Saigon and one on the map.
- **Not in it:** the spring crystal's second jump working all the way down, which came just after.

## To follow up

| | Finding | Sure? | Next |
|---|---|---|---|
| 1 | Saigon can be farmed for vials | Yes, done in play | Decide if it matters |
| 2 | Malloc heals for free at planetary defence | Yes, done in play | Decide if it matters |
| 3 | Planetary defence can be run past | Yes, 40 of 40 | Changed 2026-12-29: see below |
| 4 | Burke wins raids with no attack pressed | Yes, 5 of 5 | Decide if it matters |
| 5 | A party may be unable to open the last ship's laser walls | Likely, from the bot's stalls and the distances | Try it by hand |
| 6 | A party may be unable to clear Judas's ruin without Michael | Unsure: may only be the bot | Try it by hand |
| 7 | Malloc is optional in name only | Yes, 9 of 32 without him against 28 | Decide if it matters |
| 8 | Shamblers get stuck for good behind a two-tile block | Yes, watched in 3 games | Probably a fix |
| 9 | A ward makes Gan easy for people who otherwise cannot beat him | Yes, 0 of 12 to 12 of 12 | Decide if it matters |
| 10 | The greenhouse's vial can be asked about for ever while Atlas is dead | Yes | Small: take it off the count, or the menu |
| 11 | Michael's arrowhead goes on without him when he is swapped out | Yes: Doug saw it, and it is in the code | Fix |
| 12 | Four wards and a swap each time make the party all but untouchable | Yes, 240 fights with no damage at all | Decide if it matters |
| 13 | Swapping out and back forgets the wait between shots | Yes | Probably a fix |
| 14 | The first camp is the hardest place to be slow in | Likely, but it is a bot being slow | Watch somebody new play it |
| 15 | The punch is wasted on Thomas, who comes wearing it | Yes, in single fights | Decide if it matters |
| 16 | Jasper can wait at the top of the screen, out of reach | Yes, in 8 of 12 places | Decide if it matters |
| 17 | The last third is long and samey | The times, yes; that it drags is a guess | Your call |

### 1. Saigon can be farmed for vials

Go in, kill the first enemies, pick up what they drop, and leave by the way in. The street is built afresh each time, enemies and vials included.

- 36 trips at about 11 seconds each brought 19 vials and cost no health.
- Some vials turn out to be reanimation, so this buys back the dead as well as health, which takes the edge off permanent death.
- It is open from the first time the party reaches Saigon. Other areas with a way out at the near end are built afresh in the same way, and have not been tried.

**Closed since:** an enemy carries a vial only the first time it is killed.

### 2. Malloc heals for free at planetary defence

Drones keep coming for as long as the party is short of the landing pad, and the sapping crystal gives its wearer a point for each kill. Malloc went from 2 health to full inside 20 seconds, three times out of three, and stayed there for over three minutes. Thomas, given the crystal, does it as well (2 to 10 in about 40 seconds). Atlas cannot: he does not reach the drones. The launch towers are no use for it: the healing stopped at 4 or 5. The overrides have not been tried.

### 3. Planetary defence can be run past

All eight characters, alone and never attacking, got through every time (40 runs) in about 16 seconds, for 1 or 2 health (Jasper 4). Fighting through takes about a minute and costs more. The concourse's hall can usually be run as well (33 of 40).

In whole games it is simply better: planetary defence in 17 seconds for 0.8 health, against 68 seconds for 5.3. Nowhere else pays: a party that runs past everything it can loses every time (0 of 40, most of them at Cisguard).

**Changed since (2026-12-29, eased 2026-12-30).** The guns there now lead their target, see further and open fire after half the warning; the wait between bursts is as it was. With 12 runs of each, holding right and jumping whatever is in the way: Malloc alone gets through 2 times in 12, Michael 11 for 7 of his 10 health, Atlas 10 for 9 of his 20, and a party of four every time for 7 of its 46 (it was 2). Running without attacking but dodging what is coming, which the bot does better than most people, still works, for 4 to 6 health. Fighting through as a party costs about 7, and cost 6.

### 4. Burke wins raids with no attack pressed

Squishy cannot be hurt, soaks up shots and swings at whatever is near him by himself. Burke alone won the raid's fight 5 times out of 5 in about 15 seconds for a point of health. He can do much the same in the Epsilon ambush (4 of 5) and the laboratory (3 of 5). He even beat Walter once in five that way, unhurt. In whole games he is as good as this suggests: see [Burke](#burke).

### 5. The laser walls in the last ship

The node behind the first wall is about 105 pixels past it. Thomas's shotgun carries about 70 and Alan's omnitool about 92, so it takes Michael, Malloc, Judas, or Jasper with something to throw. If those three are dead, and Jasper is dead too or has nothing in reach, there is no way on. The bot was stopped there in 7 of 48 games before it learned to board with somebody who can shoot. The breach is a way back out, so it only ends a game if nobody left alive can do it.

### 6. The sniper on the warehouse roof

The bot has never cleared Judas's ruin without Michael (0 of 32). The last sniper is on the roof, with no way up on foot, and crawls to stay over whoever is under it. Standing well back should bring it to the edge, where Malloc could hit it, and Jasper can fly up: the bot tries neither well.

### 7. Malloc is optional in name only

The same seeds, with one thing skipped (32 games each):

| | Finished | Falls a game |
|---|---|---|
| Usual (fetches Malloc, Judas and Alan) | 28 | 1.7 |
| Never fetching Judas | 24 | 1.8 |
| Skipping the camp's armoury, infirmary and jail | 21 | 3.6 |
| Never fetching Malloc | 9 | 4.2 |

Fetching nobody at all finished 1 of 40. The raid is what stops a party without Malloc (12 of the 23 that failed): it wants two good parties. Nothing tells a player who drives past his ruin what they are giving up.

### 8. Shamblers stuck behind a block

In the laboratory a group that comes up against a two-tile block stops there for good. All three end up on exactly the same spot, so they look like one. With no line past the block they neither rush nor bring up goo, and whoever is on the near side is safe for as long as they like. Five of 40 games never got out of the laboratory. In the three that were looked at, the bot and three shamblers stood either side of the block at tile 31, for hours of game time. That they cannot climb it is by design ([molunis.md](design/molunis.md)); that they stack up and give up probably is not.

### 9. A ward and Gan

Alone, with one kind of crystal on (12 tries each):

| Gan | None | Ward | Rage | Evasion | Others |
|---|---|---|---|---|---|
| Thomas, Michael | 12 | 12 | 12 | 12 | 12 |
| Atlas | 0 | 12 | 0 | 7 | 0 to 2 |
| Malloc | 0 | 9 | 10 | 1 | 0 to 1 |

Against Walter no crystal stands out: haste on Thomas came nearest (10 of 12, from 5). Against Genesis only Thomas managed alone, and vitality or a ward took him from 6 to 11 of 12.

### 10. The greenhouse's vial with no Atlas

While Atlas is dead the vial cannot be identified, but it stays in the count and IDENTIFY CRYSTAL stays on offer, with the same answer each time.

### 11. Michael's arrowhead outlives him

Loose it, swap him out, and it flies on: letting go of attack is what burns it out, and only while he is on screen. It then steers by the mouse of whoever came on. So the party shoots twice at once, and he need never wait or be in danger.

- The bot does this without meaning to: about 29 a game are left flying, and 21 of those hit something.
- Done on purpose at every chance, 35 of 40 games were finished with a third less damage taken (111 against 167) and half the falls (0.8 against 1.6). It takes 15 minutes longer, with all the menus.
- With the arrowhead taken away at the swap, the bot did about as well as ever (33 of 40 against 37, which is within luck). Fixing it should cost an ordinary player nothing.

`setCharacter` in `src/player.js` is where he goes; `dropArrow` there is what burns it out.

### 12. Four wards

A ward stops one hit outright and is back in five seconds, whoever is on screen. With one on each of the four, and a swap to whoever's is up, the party took no damage at all in 40 tries each at a launch tower, ruined Cisguard, Gan, a passage on Soltaris, the tower and the road north. The raid did 1 in all 40 together, and Walter and Genesis about 1 each time.

- Given four wards at the start, which cannot happen in play, 39 of 40 games were finished, all 39 without losing anybody, on about 9 health for the whole game (the usual is 167).
- It can be had in play: the Forge makes three of any kind already identified. A ward had turned up by then in 8 of the 39 games that got that far. All 8 then made three more, and finished with nobody lost.
- Farming Saigon (finding 1) makes it a matter of patience.
- Even one or two are the best thing to wear. Alone, on 40 tries at each of seven fights, a ward takes Atlas from winning 29% to 74%, Judas 45 to 78, Malloc 28 to 62, Michael 63 to 80 and Thomas 76 to 90.

Ways out, if it wants one: one ward in the party at a time, a wait shared between them, or a ward that only recharges on screen.

### 13. Swapping forgets the wait

A swap clears whatever wait there was before the next attack (`resetAttack` in `src/player.js`), and the world stands still for a swap. So Judas need not work his bolt, nor Atlas recover from a stroke. Against Gan it halves the time he is given (5.9 seconds for Judas's party against 10.4), but takes longer on the clock, and no less damage. Tedious more than strong.

### 14. The first camp on slow reactions

The bot usually notices things in a quarter of a second. Slower than that, whole games go wrong early:

| Notices in | First camp costs | Dead before the road north | Finished |
|---|---|---|---|
| 0.25 seconds | 0.9 health | 0.07 | 37 of 40 |
| 0.33 | 1.3 | 0.15 | 33 |
| 0.42 | 21 | 1.0 | 6 |
| 0.5 | 11 | 0.5 | 13 |
| 0.75 | 11 | 0.5 | 3 |
| 1 | 29 | 1.9 | 0 |

It is not the later fights: a healthy party of four won every one of 440 fights even at a second. It is the snipers in the Regan camp, with three people and nothing to heal them with, and then never getting those people back.

**Be careful with this one.** The slow bot also gets stuck a lot (20 of 40 at 0.42 seconds), and a person sees a shot coming in ways it does not. The finishing rates are not a forecast for people. That the first area is the least forgiving is worth checking with somebody who has never played.

An "average player" (0.58 seconds, a swap every 7 seconds at most, unsteady aim) finished none of 40 on normal, and 34 of 40 on easy.

### 15. The punch

Thomas comes wearing it and gains nothing from it. On anybody weaker up close it is second only to a ward: Malloc and Atlas go from never beating Gan alone to always (40 of 40), and Atlas from winning 29% of the test fights to 62%. In whole games moving it to Malloc made no difference that shows (38 of 40).

### 16. Out of reach

With up held, Jasper sat at the top of the screen for 90 seconds and was never touched in the Regan camp, Saigon, a ruin, the road north, Cisguard before and after the time skip, a raid and the tower. The launch tower and the Epsilon cost him a little, and Gan and Walter killed him. Nothing heals up there, but wards come back.

### 17. Where the time goes

A finished game is about 43 minutes, with the story pages turned at once: 27 in fights, 8 on the maps, 5 on pages, 2 in menus. Over 40% of it is three stretches:

| | Minutes | |
|---|---|---|
| Soltaris, up to the overrides | 8.3 | about four passages at 38 seconds each |
| The ships | 6.0 | four launch towers at 56 seconds each, then the last ship |
| The raid on Molunis | 4.3 | eight fights at 23 seconds each, all alike |

The bosses are short beside them: Gan about 24 seconds, Walter and Genesis about a minute each.

## Who does the work

From 40 games. Damage per minute is of time on screen, in areas. What Michael's arrowhead hits after he has gone (finding 11) is counted as his.

| | Time on screen | Damage | Per minute | Falls a game |
|---|---|---|---|---|
| Malloc | 30% | 30% | 246 | 0.33 |
| Michael | 34% | 29% | 215 | 0.38 |
| Thomas | 7% | 19% | 631 | cannot, until aboard the ship |
| Atlas | 16% | 12% | 185 | 0.45 |
| Judas | 8% | 8% | 240 | 0.35 |
| Alan | 1% | 1% | 334 | 0.03 |
| Jasper | 4% | 0% | 18 | 0.05 |

- **Malloc matters most.** With him in the party but kept off the screen the others fall 6.1 times a game, against 1.3. The game still gets finished about as often (27 of 32 either way), on reanimation crystal. That is in the bot's usual party. Over every party there is, Thomas makes the most difference (see [Parties](#parties)).
- **Then Thomas:** 3.9 falls a game without him. Alone, he beats Gan in about 9 seconds, 10 times out of 10. Only Michael can also do it alone.
- **Alan is better than he looks.** The bot leaves him out because he comes late and the party is full. But alone, with a ward and vitality, he won 95% of the test fights, the most of anyone, and parties with him along lose fewer people (2.4 a game against 3.5).
- **Jasper cannot be judged by this** (see above).
- Burke was never fetched in these games.

How often the game is finished without Atlas, Judas, Alan, Jasper or Thomas (21 to 27 of 32) is too close to tell apart from this many games.

## What works

- **Swapping all the time.** It is free and stops the action, so the party's health is one pool. The bot does it about 240 times a game.
- **Bears:** Michael's arrowhead from a distance, then Atlas, with the stroke timed as it comes in.
- **Soldiers:** anything quick. A field is back in two seconds, which can be sooner than Michael's next arrowhead arrives: he was held off for good from behind a crate twice.

## Ways of playing

Forty games each on the same seeds. Flawless is finished with nobody ever lost.

| | Finished | Flawless | Falls a game | |
|---|---|---|---|---|
| Easy | 40 | 38 | 0.1 | hardly a risk at all |
| **Every errand** | 39 | 28 | 0.6 | all the ruins, the laboratory, barracks and greenhouse: 7 minutes longer |
| Thomas whenever he is fit | 38 | 17 | 2.1 | |
| Using abilities | 37 | 13 | 1.8 | no real difference |
| Usual | 35 | 12 | 1.6 | |
| Sapping crystal on Atlas | 35 | 3 | 4.6 | worse: it belongs on Malloc |
| Jasper whenever he is fit | 35 | 15 | 1.6 | |
| Farming Saigon 25 times first | 34 | 18 | 1.1 | nobody lost the game; the other 6 got stuck |
| Atlas whenever he is fit | 33 | 6 | 1.9 | |
| Sapping crystal on Thomas | 32 | 5 | 3.9 | worse |
| Swapping only when nearly dead | 25 | 3 | 2.8 | clearly worse |
| Fetching nobody | 1 | 0 | 3.1 | |
| Running past everything | 0 | 0 | 5.1 | |

Differences of four or five games are within luck. What stands out is that exploring pays, swapping is the main skill, and fighting mostly cannot be skipped, which all seem like good signs.

To run them again: `node tools/bot/study.mjs games --plans all --seeds 40 --out plans.json`, and for the bosses `node tools/bot/study.mjs bosses --seeds 12 --out bosses.json`.

## Burke

Three ways of playing on the same 40 seeds. All fetch him from the laboratory. Where he shines is raids, launch towers, the way to the last ship, ruined Cisguard and the Epsilon ambush.

| | Finished | Flawless | Burke falls a game |
|---|---|---|---|
| Fetched, and left at the hub | 33 | 15 | 0.1 |
| Sent in where he shines | 35 | 9 | 0.8 |
| The same, with every errand done | 39 | 18 | 0.4 |
| In front everywhere (an earlier batch: he missed the raid) | 33 | 0 | 2.1 |

He does not make the game any more likely to be finished. What he changes is what those fights cost (all 40 games with every errand, against leaving him at the hub):

| | Without | With | Fights he led |
|---|---|---|---|
| A raid | 23 seconds, 3.3 health | 17 seconds, 1.0 | 0.4 health |
| A launch tower | 55 seconds, 3.5 | 38 seconds, 1.1 | 0.3 |
| Ruined Cisguard | 49 seconds, 12.6 | 52 seconds, 4.6 | 2.0 |

Every errand helps a little by itself, and he leads only when he is fit, so the last column flatters him.

- **Why it works:** the soldiers shoot, and Squishy soaks up shots. The way to play him is to stand well back and point.
- **What kills him:** one hit. He has 4 health, a crazed robot's blast does 5 and Gan's swoop 4. In front everywhere he fell to Gan in 31 of 40 games.
- **Nearly every one of those fights is one of the two longest stretches of the game** (finding 17), so he is also the best cure for them so far. He is optional, in a corner of Molunis, and nothing says what he is good for.

## Crystal

Every pair that can be worn, on everybody but Jasper, alone in seven fights (the raid's, a launch tower, ruined Cisguard, Gan, Walter, Genesis, a passage). The best were tried again 40 times each on new seeds:

| | Bare | Best found | |
|---|---|---|---|
| Alan | 54% | 95% | ward and vitality |
| Thomas | 76% | 93% | ward and time sense; haste and quiver is as good, and quicker |
| Judas | 45% | 83% | ward and vitality |
| Michael | 63% | 82% | ward and vitality |
| Atlas | 29% | 81% | ward and evasion |
| Burke | 45% | 78% | vitality and the punch, or ward and rage |
| Malloc | 28% | 75% | vitality and the punch |

- **No pair is broken by itself.** What is broken is many wards (finding 12).
- **Ward, then the punch, then vitality** are worth having on nearly anybody.
- **Armour does little:** most hits do 1 already, and it never takes one below 1.
- **Haste makes everybody but Thomas a little worse,** though that may be the bot overrunning.
- **Rage:** Thomas ends Gan in 4 seconds with it, and Burke in 7 with a ward beside it. Four of them in one party cost more health than none, for the rest after each.
- **Healing is not optional:** never using a vial, 6 of 40 games were finished.

## Parties

Every four of the eight, 14 games each, with every errand done: 89% of 980 games were finished, and no party did worse than half. That seems a very good sign.

- **Thomas makes the most difference:** 1.8 falls a game with him along, 4.1 without.
- **The best:** Michael, Atlas, Thomas and Alan (93% finished, half of them with nobody lost).
- **The worst:** Jasper, Thomas, Malloc and Judas (50%). Jasper and Judas together, or either with Burke, lose about 5 people a game.
- 14 games is few for any one party. The order among them is mostly luck.

## Everything in one game

With every optional place done as well, Malloc's lab, FREE and the offices on Soltaris included, 34 of 40 games were finished, 17 of them with nobody lost, in about 54 minutes.

## Not tested

Malloc's lab and FREE, ruin 7, the offices on Soltaris, and the barrier and phase control.
