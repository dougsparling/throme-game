# The playtest bot

A bot that plays Throme from the title screen to the ending, by the keyboard and the mouse. It runs the real game in a headless browser, without drawing it and some thousands of times faster than it is played, so a whole game (about 45 minutes) takes it under a minute.

It needs what the tests need: a recent Node, and Playwright (`npm install`, `npx playwright install chromium-headless-shell`). Videos need ffmpeg.

```sh
node tools/bot/trial.mjs --to 99 --limit 600000 --seeds 48     # 48 whole games: how many finish, who died where, and what did the damage
node tools/bot/trial.mjs --beat 9 --roster --seeds 8           # one beat of the story, from the dev tools' jump to it, with everyone
node tools/bot/record.mjs --seed 6                             # one whole game, kept in tools/bot/runs/
node tools/bot/verify.mjs tools/bot/runs/honest-normal-6.json             # play it back at full speed and check it is the same game
node tools/bot/video.mjs tools/bot/runs/honest-normal-6.json run.mp4      # and a video of it (no sound)
node tools/bot/peek.mjs --seed 6 --at 700 --every 60           # what it is thinking, and with --shots DIR, pictures
```

## Has the game got harder?

```sh
BOT_WORKERS=9 taskpolicy -c utility nice -n 20 node tools/bot/bench.mjs                    # play, and compare with the last recorded run
BOT_WORKERS=9 taskpolicy -c utility nice -n 20 node tools/bot/bench.mjs --record "a note"  # and add this one to history.jsonl
node tools/bot/bench.mjs --list                                                            # the runs there are; --against COMMIT compares with one of them
```

For before a change to how the game plays goes onto `main`, not for every commit. It plays the same 60 seeds as three players: the bot's usual way, an average player (slower to react, swapping less, with an unsteady aim), and that average player on easy. For each part of the story it gives who was lost, the health lost and the time, next to the last run's, and lists what differs by more than luck.

- **Look at the parts, not only at how many finish.** Finishing is a coarse measure: 35 of 60 against 29 is within luck. A part is compared over the seeds that got there both times.
- **A change shows only from where it is on.** Before that the games are the same to the tick, unless something earlier has changed too.
- **It says when the bot has changed since the last run.** Then a difference may be the bot's. The bot plays by the game's rules as it was taught them, so after a change to the rules it may be playing badly rather than the game being harder: check what it is doing before believing it.
- `history.jsonl` is kept in git, a run to a line, and is only added to. A `+` after the commit means that there were changes not yet committed. The arithmetic is in `stats.mjs`, tested in `tests/bench.test.mjs`.

And for playtesting by experiment, rather than only playing:

```sh
node tools/bot/study.mjs games --seeds 48 --bench nobody,atlas --each 32 --out games.json   # whole games with a diary of each, and with somebody kept off the screen
node tools/bot/study.mjs games --plans all --seeds 40 --out plans.json                      # different ways of playing (PLANS in study.mjs)
node tools/bot/study.mjs bosses --seeds 12 --out bosses.json                                # everyone against each boss, with each kind of crystal
node tools/bot/study.mjs solo --seeds 10 [--pacifist] --out solo.json                       # everyone alone in every area, or without attacking
node tools/bot/exploits.mjs                                                                 # farming Saigon for vials (closed now: an enemy carries one only the first time), Malloc healing off the endless drones, standing still
```

Bear in mind who is playing: it is poor with Jasper's telekinesis and with anything perched out of a line of sight, so a bad result for him, or for a game without Michael, says more about it than about the game.

To watch a run in the game itself, with sound, at any speed, and skip to any area: `npm start`, then <http://127.0.0.1:8765/tools/bot/replay.html?run=runs/honest-normal-6.json>, or whichever recording it is.

## What it is allowed

Doug's brief (2026-12-25): the same inputs as a player, the mouse may snap to targets, and positions and tiles may be read as far as a player can see.

- It presses buttons and moves the mouse, and nothing else. It never calls anything in the game that does something.
- It goes by enemies and shots that are on the screen, and only once they have been there for a quarter of a second (`react` in `fight.js`).
- It knows the tiles of an area or a map only once they have been on the screen. It does know, as a player does on a second game, what each kind of enemy does (`SPECS`), how long each warning lasts, which way the way out is, and where on the map a place the story has revealed is.
- It ignores the dark in the buried lab.

## Two ways of playing

- **Honest:** one go, no loading. This is what says how hard the game is.
- **Retry** (`record.mjs --retry N`): each beat is tried on N seeds from a save slot made at the end of the last, and the best is kept. Loading brings different luck, as it does for a player: what is random is not saved. Do not read a completion rate off it.

## How it works

| File | |
|---|---|
| `harness.js` | Runs the game from outside: its loop, its randomness (seeded; drawing and sound have a stream of their own) and its keyboard and mouse. The same seed and buttons always give the same game. |
| `brain.js` | Looks at what is up (a menu, the map, an area) and hands over to one of the rest. `play` runs it, and notes every hit, death and stall. |
| `fight.js` | Areas. Every three ticks it tries out several dozen things it could do for the next three quarters of a second against what it can see, and does the best. Also who is on screen, and what to shoot. |
| `nav.js` | How each character moves, and the ways round an area worked out from it. |
| `map.js`, `hub.js` | Driving, round fire and patrols; and healing, crystal and the party at a hub. |
| `plan.js` | What the story wants next, and whatever needs its own handling: the raid, the encampment, the ships, Soltaris, Genesis. |
| `diary.js` | What a playtester would write down: who was on screen, what they did, how long each place took. |
| `player.js`, `replay.html`, `replay.js` | Playing a recording back. |

A recording holds seeds and buttons only, so it lasts until something in the game that matters to it changes: then the replay strays, says so, and has to be made again. So recordings are not kept in git.

## Trying one fight many times

`arena.mjs` runs a list of fights, a couple of thousand a minute: who is in the party, what each wears, which fight, and any of the bot's options (`fight.js` and `plan.js`, `this.options` and `bot.options`). `study.mjs parties` plays whole games with every party of four.

```sh
echo '[{"party":["atlas"],"wear":{"atlas":["ward","evasion"]},"fight":"gan","seeds":40,"first":1}]' > jobs.json
node tools/bot/arena.mjs --jobs jobs.json --out out.json     # raid, launch, ruined, gan, walter, genesis, epsilon, passage, road, metro, tower
```
