# Roster

The four playable characters and their kits. This is a proposal to build from, not a spec. Numbers and controls come later.

## What is built

One attack each, on a single attack button, and one enemy to use them on. There is no fatigue yet.

| Character | Built | Behaviour |
|---|---|---|
| Jasper | Telekinesis | Hold attack: the plate drops and the loose debris nearest the mouse (within his reach) lifts into his grip. Release to throw it at the mouse. |
| Thomas | Auto shotgun | Hold to fire a short-range spread of six pellets at the mouse, six blasts a second. The recoil shoves him away from the shot, and firing at the ground lifts him: a full magazine carries him up a few tiles. Twelve shells, then a 2.5 second reload (automatic when empty, or R). Pellets knock debris around. The lift and the magazine are invented for the game. |
| Malloc | Toxic needles | Hold for a fast stream at the mouse that crosses the screen. Shots are flagged as ignoring armour; they pass through debris and stop at walls. A kill with them heals him one point: the body withers, red motes stream back to him, and he pulses red when they arrive. If he has been swapped out by then, the heal is lost. |
| Atlas | Greatsword | A slow overhead swing with a wide arc. He cannot walk, turn, or jump until it finishes. Knocks debris flying. |

### Health and damage

- Each character has their own health: Jasper 8, Thomas 10, Malloc 12, Atlas 20. Atlas also takes half damage.
- A hit knocks the character back and makes them invulnerable for three quarters of a second.
- Running out of health is a placeholder: that character is refilled and restarts the level. A knocked-out character forcing a swap is the intended design and is not built.
- Enemies have armour, a number subtracted from every hit unless the hit ignores armour.

| Attack | Damage | Against a hunter (armour 2, health 12) |
|---|---|---|
| Malloc's needles | 1 each, ignores armour | 1 each, about a second of sustained fire |
| Thomas's shotgun | 4 per pellet, 6 pellets | 2 per pellet that lands |
| Atlas's sword | 10 | 8 |
| Jasper, thrown debris | 8 | 6 |
| Jasper, thrown barricade | 14 | Kills outright |

Aiming is with the mouse (Doug's call, NES fidelity be damned). Guns fire at the cursor from any angle, and whoever is attacking turns to face it, so a character can run one way and shoot the other. Atlas turns toward the cursor before a swing and otherwise just swings. Without a mouse, shots go the way the character faces and holding down angles them 25 degrees toward the ground.

### Protomac hunters

The first enemy, from the faction notes: camouflaged riflemen in battle suits.

- They lie prone and do not move. They are semi-transparent until they spot someone.
- A hunter needs a clear line to the character on screen, within most of a screen's width. Only level geometry blocks the line.
- On spotting a target the hunter aims for a little under a second: a red glow at the muzzle, then a dotted sight line, then one bullet aimed at where the target will be if it keeps moving as it is (they lead their shots, so flying past in a straight line does not work). Changing direction after the shot dodges it.
- Most lie behind a sheet-metal barricade. It stops everything the party fires and bounces thrown debris. The hunter shoots over it.

Ways through a barricade, one per character:

| Character | Approach |
|---|---|
| Jasper | Grab the barricade with telekinesis, which exposes the hunter, then throw it at them. |
| Atlas | Walk up and swing. The sword knocks the barricade into the hunter. |
| Malloc | Get above the barricade and fire down over the top. |
| Thomas | Same as Malloc, or get behind or above the hunter. |

The prone pose, the line-of-sight rule, and grabbable cover are Doug's direction. The numbers are invented for the game.

## Shared rules

- Swap between characters at any time. Each has their own health bar.
- **Fatigue meter:** active crystal powers drain it. Passive powers are free. This mirrors the campaign's crystal rules.
- Each character has one job nobody else does well, so swapping is a decision and not just a spare life.

| Character | Role | Reach | Toughness | Speed |
|---|---|---|---|---|
| Jasper Toloway | Long reach, utility | Longest melee | Low, plus a shield | Medium |
| Thomas Zackary | All-rounder, ranged | Short-range gun | Medium, regenerates | Medium |
| Malloc | Armor-piercing ranged, explorer | Long, low damage | High, heals on kills | Medium (slow while phased) |
| Atlas Jenkins | Damage sponge | Wide melee | Highest | Slowest |

## Jasper Toloway

Heir to the tribe's founding family. Commands magnetism. Overconfident, and it shows.

- **Main attack:** kusari (weighted chain). Longest melee reach in the party, slow to recover.
- **Secondary:** thrown dagger.
- **Scrap plate (default movement):** Jasper was opposed to walking and got around the campaign standing on a piece of scrap metal he held up with magnetism. In the game he rides it by default and can fly anywhere on screen. This is from Doug's memory of the campaign.
- **One job at a time:** his telekinesis cannot hold the plate and do something else. While the telekinesis button is held the plate drops and he is on foot, walking and jumping like everyone else. Release it and the plate flies back under him. The trade-off is invented for the game.
- **Magnetism (active):** yank guns and shields from enemies, drag metal crates, fling scrap. Using any of these grounds him. Not built yet; the button currently only drops the plate.
- **Force field (passive):** absorbs a few hits, then recharges.
- **Precognition (passive):** enemy attacks telegraph slightly early while Jasper is on screen.
- **Weakness:** lowest strength in the party. Weak once enemies get inside the chain.

Source: character sheet (Kusari skill, magnetic Telekinesis, ablative force field, Precognition). The session log has him crushing a reactor door and stealing a metal bench.

## Thomas Zackary

The tribe's crystal tinkerer. Curious, charitable, and a magnet for strange events.

- **Main attack:** auto shotgun with endless ammo. Short-range spread.
- **Force Punch (active):** melee hit from his ring that stuns and launches enemies into each other.
- **Bracer shield (active):** held block that stops projectiles.
- **Time sense (active):** brief slow-motion.
- **Light crystal (active):** flare that lights dark rooms.
- **Regeneration (passive):** recovers health during combat.
- **Detect Crystal (passive, built):** enemies carrying crystal glow faintly blue while he is on screen, including ones still hidden.
- **Weakness:** skinny, so he takes extra knockback. Weirdness Magnet could trigger random hazards near him.

Source: character sheet (crystal-enhanced shotgun, ring, bracers, Enhanced Time Sense, Light college, Regeneration, Detect, Skinny, Weirdness Magnet).

## Malloc

Woke up on an operating table with a serial number on his arm (M-A110C) and no memory. His body is regenerating protoplasm. Rhymes when he can.

- **Main attack:** a toxic needle stream that ignores armor but only does chip damage. Long range. (Doug's call: this is his primary, ahead of fists.)
- **Secondary:** fists up close, and a 9mm pistol.
- **Phasing (active):** walks through doors and walls. He moves slowly and cannot regenerate while phased.
- **Draining (built):** stands in for the Regeneration on his sheet. Regeneration over time would be hard to balance against Village-only healing, so he recovers one health for each enemy his needles kill (Doug's call). This is the only healing away from the Village.
- **Healing (active):** spends fatigue to restore benched characters. Not built, and in doubt for the same reason.
- **Regrowth:** candidate for a once-per-area self-revive after a knockout. On the sheet, regrowing a limb knocks him unconscious.
- **Souvenirs:** he keeps a trophy from every won battle. This is the collectible system: one souvenir per boss.
- **Weakness:** chronic headaches. They could occasionally scramble his powers.

Source: character sheet and backstory document (Insubstantiality with slowed time, Regeneration only while substantial, Healing, armor-ignoring toxic attack, Brawling, Chronic Pain, souvenir quirk).

## Atlas Jenkins

A self-appointed knight in a world that has forgotten knights. Took a dead guardian's oath and his greatsword. Not terribly bright. Light on powers by design: his whole job is absorbing damage.

- **Main attack:** greatsword. Wide, slow arc that hits several enemies. Highest melee damage.
- **Armor (passive):** full plate made by his sister Espia. Largest health bar, reduced damage, almost no knockback.
- **Look:** the armor is **red**. This is from Doug's memory of the campaign, not the notes, and it is the key detail for his sprite.
- **Guard stance:** plants himself and blocks frontal hits. Not a crystal power, costs no fatigue.
- **No fatigue powers.** His fatigue meter goes unused, or he does not have one.
- **Weakness:** shortest jump, slowest walk, no ranged option.
- **Upgrades:** Espia can improve the armor between areas. In the campaign she was given a blade arm and gun arm salvaged from crystal defense robots.

Source: backstory text, the notes on guardians, and the session log. **Atlas has no character sheet in the notes**, so this kit is inferred, with Doug's correction that he was mostly a damage sponge.

Optional, from the log and not yet agreed: Atlas enters the Scape (the virtual world) at one point, and the Orion vehicle answers to him. Either could tie him to bonus stages or the overworld.

## Easter egg: the Jasper throw

In the campaign, Jasper used Atlas as an unwilling weapon several times. Mechanically it works because Jasper's magnetism moves metal and Atlas is a man in a metal suit.

- **Trigger:** hold the swap button when swapping from Atlas to Jasper. A plain tap swaps normally, so players find this by accident.
- **Effect:** Jasper grabs the outgoing Atlas and hurls him across the screen. Atlas is a heavy piercing projectile that flattens enemies and smashes breakable walls.
- **Cost:** Atlas takes a little damage and cannot be swapped in for a few seconds.
- **Drill variant:** holding down while throwing drives Atlas through a cracked floor. The session log records him being "used to drill into the marble ground".

The trigger, cost, and drill input are invented for the game. The throwing is canon.

## Bench

Not in the starting four. Candidates for unlockables or NPCs.

- **Judas Jenkins:** stealth sniper. Battle rifle, wall-clinging, camouflage, sees through walls, sinks through stone. Left out because the stone-sinking overlaps Malloc's phasing.
- **Burke Saterlee:** doctor with a dart rifle (tranquilizer and poison darts) and a flesh golem companion named Squishy that he upgrades with harvested parts.
- **Michael Farraday:** a failed mage with built-in radar. No character sheet in the notes.

## Known gaps

- Malloc's needle stream is now the party's only long-range attack. It needs armored enemies to have a purpose; against unarmored ones it should lose to everything else.
- Nobody on the roster has a sleep or poison attack now that Burke is benched.
- Atlas with no powers needs to feel good on toughness and sword alone. Worth testing early.
- Jasper's free flight skips every jump and pit. Levels need reasons for him to land (things to grab, low ceilings, enemies that punish hovering), or the other three never get used for traversal.
