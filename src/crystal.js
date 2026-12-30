// Crystal a character wears. It turns up among unidentified crystal like the
// other kinds, and is handed out at a hub: up to two vials to a character
// (SLOTS, below), changed freely there. What the party has not handed out it holds in common.
// Someone who falls keeps theirs; it has to be taken off them at a hub.
//
// Six kinds are boons that are always on (passive crystal powers, in the
// campaign's terms: crystal.txt). Three give an ability, used with the
// ability button (active powers; there is no fatigue here, each has a wait
// of its own instead). A character has one ability at most, since they wear
// one active kind at most. Where each comes from:
//   vitality  "Crystal HP (30)" on the Epsilon Carrier (factions/epsilion.txt)
//   haste     "Crystal Flight (move 14)" on the Epsilon Scout
//   ward      "Crystal Damage Resistance (force field, ablative)" on the Scout
//   armour    "Crystal Armor (DR 10)" in the stat blocks
//   evasion   "Crystal Enhanced Defenses (Dodge +3)" in the stat blocks
//   quiver    half as many shots again to Thomas's shotgun and Malloc's
//             needles, and a second to Michael's arrowhead and Judas's
//             rifle, which have one (player.js, MAGAZINES), and
//             nothing for anyone else (`only`). Doug's brief (2026-12-23),
//             from nothing in the notes.
//   punch     "Force Punch" on Thomas's sheet (his ring): he comes wearing one
//             (`crystal` in characters.js)
//   barrier   "Create Barrier" on the Epsilon Carrier; Thomas's bracers
//   timesense "Enhanced Time Sense" on Thomas's sheet
//   rage      Doug's brief (2026-12-20), from nothing in the notes: a burst of
//             fury that leaves its wearer spent. The numbers are his.
//             Found only in the Epsilon's armoury, one vial (main.js,
//             identifyCrystal; Doug, 2026-12-23: it turned up among
//             unidentified crystal, and in the barracks, until then).
//   spring    a second jump: found once, in Alan's old room at the abandoned
//             Village (main.js, "back at the Village"), and never anywhere
//             else (`found`). Invented, to Doug's brief (2026-11-22). It was
//             high jump, gathered on the ground, until he found that not
//             so interesting to play with (2026-12-23).
//   sapping   Malloc's: he comes wearing it when he is rescued (`crystal` in
//             characters.js), and there is no other. Whoever wears it heals
//             for enemies they kill, the tougher the likelier: the draining that stands in for the
//             Regeneration on his sheet (docs/roster.md). It needs no
//             identifying. A crystal of its own is Doug's brief (2026-11-22).
//   reflect   found only in the barracks on Molunis, among the vials fallen
//             from its rack (main.js, BARRACKS_VIALS). Unlike the other
//             found kinds, it and rage are unidentified until Ryman or Thomas looks at
//             it. Doug's brief (2026-12-21), from nothing in the notes.
//   phase     phase control, lifted off FREE at the end of the buried lab in
//             the deep Sodam (main.js, "the buried lab"), and there is no
//             other. Malloc puts it on there and then, and knows what it
//             does, so it needs no identifying. The phasing is the
//             Insubstantiality on Malloc's sheet, which has it with a slowed
//             time rate; as crystal it is Doug's brief (2026-12-21). It
//             unlocks what is latent in him (`only`): anyone else can wear
//             it, and it takes up the place, but it does nothing for them.
// The numbers, and crystal as something found and worn, are invented.
// Names and descriptions are in text.js (CRYSTAL_KINDS).
//
// The effects themselves are in player.js, except vitality, which main.js
// applies to the character's `maxHealth` (see applyCrystal there), and the
// slowing of time, which main.js does by running the level less often.
export const POWERS = {
  vitality: { health: 4 },     // more health, at the top of the bar
  // Times walking and flying speed, and times the wait from one attack to
  // the next, Judas's aim and Atlas's stroke included, but no reload. Michael
  // waits on his arrowhead more than on his hand, so that flies `speed` times
  // as fast as well (Doug, 2026-12-29: speed alone was worth nothing in a
  // fight, however much of it there was).
  haste: { speed: 1.2, wait: 0.8 },
  ward: { off: 2, recharge: 300 }, // takes this much off one hit, then is down this many ticks on screen
  armour: { cut: 0.33 },       // the part of every hit it stops. What is left over of a point is carried to the next hit (player.js, damage)
  evasion: { chance: 1 / 3 },   // of a hit missing altogether
  quiver: { only: ['thomas', 'malloc', 'michael', 'judas'], ammo: 1.5 }, // times what a magazine holds, rounded: one becomes two
  // A blast from the hand: it hurts what is just in front and throws it,
  // and what it throws hurts what it lands on. `cool` is ticks between punches.
  punch: { ability: true, damage: 6, hits: 6, reach: 30, cool: 50 },
  // A pane held up while the button is down, on the side it went up on. It
  // stops shots, enemies and their blows, and its wearer walking into them
  // (world.js, "the barrier"; it was only shots until Doug, 2026-12-29). It lasts `max` ticks, refills at half that rate while it is
  // down, and needs `least` in it to go up. No attacking from behind it.
  barrier: { ability: true, max: 240, least: 40 },
  // Everything in the level but the wearer runs at one tick in `rate`, for
  // `ticks` ticks; `cool` is ticks from using it to using it again.
  timesense: { ability: true, ticks: 180, rate: 3, cool: 1200 },
  // For `ticks` the wearer does `damage` times the damage (it was twice; Doug, 2026-12-21), moves `speed`
  // times as fast, jumps `jump` times as high, and takes `off` less from
  // every hit (never less than 1). Then they are spent: crouched where they
  // land for `rest` ticks, unable to jump, attack or swap out, and no faster
  // than a shuffle (player.js, CROUCH_SPEED). `cool` is ticks from using it to using it again. The
  // screen goes red while it lasts and dims through the rest.
  // On Burke it is Squishy who is spent, and Burke walks on (Doug, 2026-12-20).
  rage: { ability: true, found: true, ticks: 420, rest: 180, damage: 1.75, speed: 1.5, jump: 1.5, off: 1, cool: 1200 },
  // In the air from a jump, jump pressed again near the top (moving up or
  // down at no more than `window` pixels a tick) springs once more, at
  // `jump` times the speed of the first. The numbers are invented.
  spring: { found: true, window: 3, jump: 1.2 },
  // Each kill the wearer makes heals them `heal` (world.js, wither).
  sapping: { found: true, heal: 1, sure: 20 }, // a point, more often the tougher what was killed: always from `sure` health up, and in proportion below it (Doug, 2026-12-26)
  // Of a hit going back where it came from, instead of landing: a shot
  // turns round and flies back the way it came, now the party's, and can
  // hit whoever fired it, through armour but not a force field; a blow lands on whoever struck it, for the same
  // damage, and throws them as a blow from the party would (world.js,
  // hurtPlayer). The wearer is shut in a yellow field all the while it is worn.
  // Two in five, and no wait between them, so that it is a little ahead of
  // evasion and the ward (Doug, 2026-12-29; it was one in four, with a wait).
  reflect: { found: true, chance: 0.4 },
  // While the button is held, for `max` ticks at most, nothing touches the
  // wearer, shots included, and they move at `speed` times their pace and
  // cannot attack; `cool` is ticks from the end of it to using it again.
  // Walls still stop them. Held, ten seconds and five are Doug's (2026-12-21).
  phase: { ability: true, found: true, only: ['malloc'], max: 600, speed: 0.6, cool: 300 },
};
export const POWER_IDS = Object.keys(POWERS);

// Crystal there is only one of, which a party can finish the game without:
// the kinds found in one place, and what goes into Atlas's sword (HONED).
// The report after the ending counts them (main.js, reportRows).
export const SECRETS = [...POWER_IDS.filter((k) => POWERS[k].found), 'honed'];

// How factors on the same number combine (Doug, 2026-12-21): the ones that
// raise it add their raises (x1.5 and x1.75 make x2.25, not x2.625), and the ones
// that lower it multiply (x0.5 and x0.5 make x0.25, never nothing). The
// raises are applied, then the cuts.
export function combine(...factors) {
  let raise = 1, cut = 1;
  for (const f of factors) {
    if (f > 1) raise += f - 1;
    else cut *= f;
  }
  return raise * cut;
}

// Atlas's sword, once the gardener's crystal from the greenhouse has soaked
// into it (main.js, "Atlas's sword"): it hits `damage` times as hard, and
// its blade glows blue. Doug's brief (2026-12-21).
export const HONED = { damage: 1.5 };

// A character wears two vials at most: two passive kinds, or one active
// (an ability: `ability` above) and one passive. Never two abilities, so
// there is only ever one on the ability button, and never two of a kind.
// Doug's brief (2026-12-19); it was one vial each.
export const SLOTS = 2;
// Whether a kind does anything for this character (by id): some are only for the ones named.
export const worksOn = (k, id) => !POWERS[k].only || POWERS[k].only.includes(id);
export const isActive = (k) => !!POWERS[k].ability;
export function canWear(kinds) {
  return kinds.length <= SLOTS && kinds.filter(isActive).length <= 1 && new Set(kinds).size === kinds.length;
}
// What `worn` becomes with `kind` put on: an ability takes the place of
// the one worn, and a passive kind the place of the passive one beside an
// ability. Null if there is no room: two passive kinds worn, one has to come off first.
export function putOn(worn, kind) {
  if (worn.includes(kind)) return worn;
  if (isActive(kind) && worn.some(isActive)) return worn.map((k) => (isActive(k) ? kind : k));
  if (worn.length < SLOTS) return [...worn, kind];
  if (!isActive(kind) && worn.some(isActive)) return worn.map((k) => (isActive(k) ? k : kind));
  return null;
}
// The kinds that can turn up among unidentified crystal, and that the Forge can make.
export const RANDOM_POWER_IDS = POWER_IDS.filter((k) => !POWERS[k].found);

// Of an unidentified vial turning out to be one of these (each kind as
// likely as the next). Reanimation is rolled first; the rest are biomedical.
export const POWER_CHANCE = 0.2;

// Crystal that only the story gives. It never turns up among unidentified
// crystal, the Forge does not make it and nobody wears it, but it is listed
// with what the party holds, and among the kinds on the assignment screen.
// The party has one of a kind from the beat that `gives` it on (story.js),
// so none of it is saved.
//   anti    the anti-crystal the Forge makes from the schematic (docs/plot.md)
//   beacon  taken off the Epsilon: it pulls toward their encampment (invented)
export const STORY_CRYSTAL = ['anti', 'beacon'];
