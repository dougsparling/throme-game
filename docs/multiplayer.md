# Multiplayer: tech design

**Status: an idea, written up 2026-12-25. Nothing is built, and nobody has decided to build it.** The rules below are settled, if it is. Line counts and names are from the code on that date. The code was skimmed for this, not audited.

## What we want

Two or more people playing the same campaign over the network. One of them, the host, drives on the map, chooses the party, manages crystal and advances the story. In side-scrolling areas everyone plays at once, each as a different member of the party.

Not wanted: hotseat, strangers or matchmaking, players against each other, or protection from cheating. This is for friends.

## tl;dr

- The network is the easy part. The hard part is that the game assumes one player everywhere.
- The host's browser runs the real game. A small WebSocket server passes messages between it and the guests.
- Build two players on one keyboard first, in one area. It tests the hard part with no networking, and we can stop there if it isn't fun.

## Where the code stands

What helps:

- `player.update(input, world)` (`src/player.js`) takes its input as an argument. A second `Player` can be given input from anywhere.
- The game updates at a fixed 60 Hz, and drawing is a separate step.
- The map, hubs, story and saves can stay single-player code running on the host.

What gets in the way:

- **One player in the world.** `src/world.js` mentions `player` about 750 times. `World.update` takes one and hands it to every enemy, hazard and boss. It also keeps it as `this.player`, which decides things like whose sapping crystal heals on a kill.
- **One player in the main loop.** `src/main.js` has about 200 more mentions, mostly inside one large function: the camera, exits, death, swapping, terminals, rescues and scripted scenes.
- **One `Player` stands for the whole party.** Swapping changes which character it is, and `player.health` holds everyone's health. With several players, the party's health has to live outside any one of them.
- **Things that stop or slow the world for everyone:** the swap scene, menus, help, story pages and time sense.
- **What is on screen affects play.** Packs notice the party when they come into view (`rousePacks`), so the camera is part of the rules.

## Design

### Who runs the game

The host's browser runs everything. Guests send input and draw what they are told.

| Option | Verdict |
|---|---|
| Host's browser runs it, server relays | **Recommended.** The game stays as it is, and saves stay in the host's localStorage. |
| Server runs it | The simulation would have to be separated from the canvas, sound and `main.js`. It buys cheat protection and a game that outlives the host's tab, and we need neither. |
| Lockstep (everyone runs it, only inputs are sent) | Every machine has to compute exactly the same thing. There are about 120 uses of `Math.random` to replace, and one missed difference puts the players in different games. |
| Stream the host's canvas as video | The least code, since guests need no game state. But guests see the host's menus, text gets compressed, and there is no way to hide lag later. Worth remembering as a shortcut. |

### Messages

- **Guest to host:** the actions held and pressed, and the aim point in level pixels, each with a sequence number. The host remembers a press until its next tick, so a quick tap is not lost.
- **Host to guest, on entering an area:** the level, and who plays whom.
- **Host to guest, 20 to 30 times a second:** players, enemies, shots, crystal, the camera, and sounds to play. Guests smooth between snapshots.
- **Outside areas:** which screen the host is on and what it needs to draw. The first version can show guests a waiting screen instead.

Snapshots are written out field by field, not by serialising `World`: its objects point at each other (`this.player`, held debris). JSON is fine to start with. We should measure it before trying anything cleverer.

The level has to be sent, or rebuilt from a seed, because some areas are built with random choices.

### The server

A room code, a list of who is in the room, and forwarding. It holds no game state. Node has no built-in WebSocket server, so this means either the `ws` package or writing the protocol by hand. Either way it ends "no server side", and `ws` would be the game's first runtime dependency. Single-player should go on working without the server.

### Lag

The host has none. A guest waits a full round trip to see their own jump, plus the smoothing. That should be fine on a LAN and noticeable over the internet.

The fix is prediction: the guest moves their own character at once and corrects it when the host's answer arrives. Movement is mostly `Player` against the level, which makes this possible, but attacks and abilities also change the world and would have to wait for the host. It is left until last, and only if it is needed.

### Inside an area

- `World.update` takes a list of players. Each enemy picks a target from it, and anything that can hurt someone checks everyone.
- Shots, kills and thrown debris record who caused them, in place of `this.player`.
- With one player in the list, the game has to behave exactly as it does now. The existing tests guard that.

## Rules (settled by Doug, 2026-12-25)

1. Two players to start with. The party's limit of four is the natural ceiling.
2. Everyone plays a different living character. Nobody can be in two places.
3. One shared camera, which holds players to the screen. At 256 pixels wide that is tight, but it keeps packs, exits and boss fights working much as they do. Separate cameras would need new rules for all three.
4. Enemies go for the nearest player, and stay on them for a moment so that they don't dither.
5. A swap no longer stops the fight. The one swapping is out of play until the replacement lands.
6. Death stays permanent. A player whose character dies takes the next free member of the party, or watches if there is none. The party is lost when nobody is standing.
7. An area ends when everyone still standing is at the exit.
8. If a guest disconnects, their character leaves the screen and goes back to the party unharmed. If the host disconnects, the session ends, and the host's save is as good as it ever was.
9. When the party splits in two (the raid, the port, Soltaris), the host drives both, changing between them as in single-player. The players are never split between two parties, so only one area ever runs at a time. In an area, everyone plays members of the party that is there.

## Order of work

| Step | What | Size |
|---|---|---|
| 1 | Two players on one keyboard in the first Saigon area. Party health moves out of `Player`; the ordinary enemies learn to choose. | Medium |
| 2 | Decide whether it is fun. **Stop here if not.** | Doug |
| 3 | Relay server, room codes, guest input, snapshots, sound events. | Medium |
| 4 | Swapping, death, exits, rescues and terminals with several players. | Medium |
| 5 | The other areas, then bosses and scripted scenes, one at a time. | Large |
| 6 | Guests see the map, the hubs and the story. | Medium |
| 7 | Prediction, if lag needs it. | Medium |

Step 1's keyboard sharing is thrown away afterwards. The rest of it is kept.

## Risks

- **The bosses are the long tail.** Walter, Gan, FREE and Genesis are each written around one opponent, and scenes such as the finale take over the player. Each needs its own look and its own playtest.
- **It touches the busiest files.** `world.js` and `main.js` change constantly, so a long-lived branch will hurt. Small steps that leave single-player unchanged can go to `main` as they are done.
- **Balance.** Two players do twice the damage and draw half the fire. Enemy health or numbers will need to scale with the number of players.
- **The host's tab.** Browsers all but stop a tab that is in the background, so if the host switches tabs, everyone freezes.
- **Every later feature costs more**, because it has to work for several players too.

## Open questions

- Should guests see the map and the story as they happen, or is a waiting screen enough?
- Does time sense slow the other players?
- Does a guest choose their character, or does the host assign them?
- Where does the relay run, if this is to work beyond a LAN?
