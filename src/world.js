import { VIEW_W } from './view.js';
import { T, TILE } from './level.js';
import { sfx } from './sfx.js';
import { POWERS, HONED, combine } from './crystal.js';
import { difficulty } from './difficulty.js';
import { numbers } from './numbers.js';
import { tally } from './tally.js';

// Everything in a level that is not the player: loose debris and barricades,
// every enemy, Squishy, shots in flight, sparks, what the sapping crystal
// drains, dropped crystal, and crystal caches.
// Units are pixels and 60 Hz ticks.

const DEBRIS_GRAVITY = 0.3;
const MAX_FALL = 7;
const DEBRIS_HURT_SPEED = 3;   // thrown debris only hurts while it is moving this fast
const DEBRIS_DAMAGE = 8;
const COVER_DAMAGE = 14;       // a barricade is heavier than a scrap of pipe

// Protomac hunters lie prone and shoot at whoever they have a clear line to.
// The prone hunter: a 22x10 hitbox, and a 32x14 sprite (two tiles wide, Doug
// 2026-12-20) standing on the hitbox's bottom, its feet HUNTER_SPRITE_X
// pixels behind the hitbox and its rifle at the hitbox's front edge.
const HUNTER_W = 22, HUNTER_H = 10, HUNTER_SPRITE_W = 32, HUNTER_SPRITE_H = 14, HUNTER_SPRITE_X = 5;
const HUNTER_HP = 12;
const HUNTER_ARMOUR = 2;       // subtracted from every hit that does not ignore armour
const HUNTER_RANGE = 210;
const HUNTER_AIM_TICKS = 50;   // time between spotting a target and firing
const HUNTER_SIGHT_TICKS = 28; // the sight line shows for this much of the aim
const HUNTER_COOLDOWN = 80;
const BULLET_SPEED = 4.5;
const BULLET_DAMAGE = 2;
// Of a hunter carrying crystal, which they drop when they die, unless the
// level has a `crystalChance` of its own.
const CRYSTAL_CHANCE = 0.3;
const HUNTER_LEAD = 1;         // how much of the target's movement a hunter allows for: 0 none, 1 all of it
// With no line to whoever is on screen, a hunter on screen shimmies along
// on his belly toward them to get one, `HUNTER_CRAWL` pixels a tick. He
// never goes off the edge of what he lies on, nor climbs (Doug, 2026-12-20).
const HUNTER_CRAWL = 0.3;
const HUNTER_CRAWL_STRIDE = 6; // pixels crawled per frame of the crawl

const CRYSTAL_W = 6, CRYSTAL_H = 5;

// Animals. All invented for the game.
//
// Two of them run along the ground: the bear of the ruins and the giant rat
// of the Saigon subway. Each charges whoever it notices, or whoever hurts it,
// hops low obstacles, will not run into a pit, and leaps at anyone hanging
// in the air above it. The bear leaps a pit up to `gap` tiles across, to
// land level with where it took off or lower, rather than stopping at the
// edge (Doug, 2026-11-22: it stood there and was easy pickings); a wider
// pit stops it.
// After landing a hit it backs off for a moment, then comes again.
// The bear is one heavy brute. Rats are quick and weak, each a little faster
// or slower than the next, and there are many, but they take turns (RATS).
const RUNNERS = {
  bear: {
    w: 26, h: 16, spriteW: 30, spriteH: 26, hp: 28, // the frame is taller than the bear standing, for its leap
    back: 4, rear: 7, // how far it stands over that box, and rising in a leap: only what is aimed at it goes by these (hits)
    speed: 2.45,     // just faster than anyone walks (2.4), or than Jasper flies (Doug, 2026-12-22)
    spread: 0,       // how much one animal's speed varies from the next, as a fraction
    accel: 0.14,     // slow to get going and to turn round (the same day)
    notice: 150,     // pixels, sideways
    damage: 4,
    recover: 50,     // ticks it backs off after a hit
    backOff: 0.5,    // how fast it backs off, as a fraction of its speed
    hop: -5.2, leap: -6.8,
    climb: 2,        // tiles high it can get over (see HOP_SPARE)
    gap: 2,          // tiles across it can leap a pit, at a run (it springs `hop` high)
    stride: 10,      // pixels run per frame of the run cycle
  },
  rat: {
    w: 12, h: 7, spriteW: 16, spriteH: 10, hp: 3,
    speed: 2.7, spread: 0.15, // (Doug, 2026-12-20)
    accel: 0.35,
    notice: 130,
    damage: 1,
    recover: 30,
    backOff: 0.8,
    hop: -4, leap: -4.6, // and as high as a train, after somebody who is up there (RATS)
    stride: 5,
  },
  // The shamblers of the laboratory on Molunis: things made the way Squishy
  // was, and not finished. Slow, hard to kill, and many. They stand
  // about in groups, and when one of a group notices the party it grunts and
  // all of them come (Doug, 2026-12-25). They cannot get over anything two
  // tiles high, but they lunge up at anyone hanging over them.
  shambler: {
    w: 14, h: 22, spriteW: 20, spriteH: 24, hp: 14,
    speed: 0.9, spread: 0.25,
    accel: 0.08,
    notice: 120,
    damage: 2,
    recover: 45,
    backOff: 0.3,
    hop: -4.6, leap: -6.6,
    stride: 6,
    grunts: true,
    attacks: true,   // stops now and then to rush or to bring up goo (SHAMBLE)
  },
  // The plant things of the greenhouse on Molunis: a stalk on root legs
  // with a pod for a head and a vine for an arm. They shuffle at the party
  // and, now and then, reel back and whip the vine out at it (WHIP).
  creeper: {
    w: 14, h: 24, spriteW: 24, spriteH: 28, hp: 16,
    speed: 0.7, spread: 0.2,
    accel: 0.08,
    notice: 170,
    damage: 2,       // brushing past one
    recover: 45,
    backOff: 0.3,
    hop: -4.6, leap: -5.4,
    stride: 7,
    whips: true,
  },
};

// The rats of the subway live in the trains left there (level.js, trainCar).
// When the party comes within `wakes` pixels of a car (so before it is all on
// the screen) its rats wake: their eyes show in the broken windows for `eyes`
// ticks, and then they come out, one every `every` ticks, until there are
// `most` on the screen, and only from a window that is on it too. But once the
// party is past the middle of a car, all that are still in it come out at once,
// so running through brings the lot, and none is left behind. Each climbs onto
// the sill for `sill` ticks and drops to the track, or goes up onto the roof if
// the party is up there. Up there is no way out of it: they leap up to `spring`
// pixels, onto the roof or at Jasper flying, cross from car to car, and drop
// through after somebody who goes back down (Doug, 2026-12-31: to catch
// Jasper). But after somebody standing on a train, who may want a rest, only so
// many go up out of a window that there are `up` there with them, and from the
// track one, once there has been none up there for `quiet` ticks; each waits
// that long between goes, and the ones below do not attack. Out, it keeps about
// `hang[0]` pixels off (each `hang[1]` more than the last). As soon as one that
// is down and near enough is ready, it goes for the party, and every other that
// is ready too, or will be within `join` ticks, goes with it: they run on the
// spot for `tell` ticks, and run in to bite, for `run` ticks at most. After
// somebody running from them they are `after` times as fast, or nobody who kept
// running would ever be caught. Each is ready again `rest` ticks after it is
// done. One that is not on its way in does no harm to touch. When any of them
// dies, all the rest run from the party for `flee` ticks, stand for `pause`,
// and come again; those on a sill go back in, and nobody comes out or bites
// meanwhile. So killing one buys time, and killing the next buys more. Doug's
// briefs (2026-12-31): the packs that all came charging in at once were too
// punishing; and, having played it with them taking turns, that they go
// together, the middle of the car, and the running on the spot. The numbers are
// invented.
const RATS = {
  wakes: 200, eyes: 45, every: 70, most: 4, sill: 30,
  hang: [48, 13], amble: 1.1, far: 130, // farther off than `far`, it runs to catch up
  tell: 20, run: 110, rest: 60, join: 40, after: 1.5,
  flee: 45, pause: 50,
  spring: 80, up: 2, quiet: 150,
};
const RAT_BITING = new Set(['tell', 'charge']);

// A plant thing that has been shuffling for between `walk[0]` and
// `walk[1]` ticks stops, if whoever is on screen is within `range` and it
// can see them, and reels back for `reel` ticks, following them with its
// aim. Then it whips the vine out from its head along that line, at any
// angle, `speed` pixels a tick, up to `length` or the first wall. If the tip
// catches whoever is on screen it does `damage` (unless it was dodged or
// sent back) and reels them in: they are dragged straight at the plant,
// `reelSpeed` pixels a tick, wherever they were, until they are `reelTo`
// from its head and over what it stands on (they are drawn in with their
// feet `reelLift` above its own), a wall holds them for `stuck` ticks, or
// `reelMost` ticks have gone. The vine comes back at `back` a tick. Anything of
// the party's that hits the vine while it is out (a shot, a blow, thrown
// debris) cuts it: the attack is over, whoever it held is let go, and the plant
// takes `cut`, a fixed amount. Doug's brief (2026-12-21): reels back before a long
// whip at any angle, deals damage and draws the character in, from any
// distance or height, and can be struck to stop it. The numbers are invented.
const WHIP = {
  walk: [50, 130], range: 150, reel: 40,
  speed: 6, length: 170, back: 10,
  damage: 2, reelSpeed: 4.5, reelTo: 18, reelLift: 4, reelMost: 120, stuck: 20,
  cut: 1,
};

// A plant thing that has got no nearer whoever is on screen for `patience`
// ticks, with no line to whip them along either (something too high to hop
// is in the way, or they are up out of reach), gathers itself for `tell`
// ticks, throws its vine at a platform picked at random from those over it
// that the vine will reach (WHIP.length), and hauls itself up at `speed`.
// Cutting the vine drops it. Up there with nobody in reach, and them
// lower down, it steps off the edge after them instead. Doug's brief
// (2026-12-23); the numbers, and coming down again, are invented.
const HOIST = { patience: 60, tell: 26, speed: 3 };

// A shambler that has been walking for between `walk[0]` and `walk[1]`
// ticks (Doug, 2026-12-20: 1 to 2.5 seconds; it was 2 to 4), or `first`
// before its first (Doug, 2026-12-25: sooner; the numbers are invented),
// stops and flashes for `tell` ticks, then either rushes along the floor at
// `rushSpeed`, if its target is on its level within `runway` pixels with
// nothing in the way and no drop, or brings up a ball of goo that arcs onto
// them (`goo`: under `gravity`, `flight` ticks in the air at most and at
// least, never into the roof). The rush goes `rushFar`
// pixels at most and stops at a wall or an edge; it does `rushDamage`.
// After the goo it stands retching for `retch` ticks. Doug's brief
// (2026-12-20); the numbers are invented. One held up by something too high
// to get over goes on as if it were walking, so it brings goo up over it,
// and the ones behind it stop `queue` pixels short of it.
const SHAMBLE = {
  walk: [60, 150], first: [15, 45], tell: 45,
  runway: 170, rushSpeed: 1.8, rushAccel: 0.2, rushFar: 220, rushDamage: 3,
  retch: 26, queue: 12,
  goo: { gravity: 0.16, damage: 2, radius: 4, flight: [28, 70], color: '#9ac040' },
};
const BEAST_GRAVITY = 0.38;

// The others in the lab under the Sodam (level.js, buildMallocLab): made as
// Malloc was, and never let out. They go on all fours along whatever they
// are on, floor, wall or ceiling, round its corners, and wait in the dark
// with only their eyes to see. They are in groups, and when one of a group
// notices the party all of it comes (so does any other on the screen when
// one is hit). One that is roused creeps for `creep` ticks at a time, making
// for a place `aside` pixels to one side of whoever is on screen and `over`
// above them, then stops, and if it can see them within `range` its eyes
// flare for `tell` ticks and it spits `barbs` small barbs, `every` ticks
// apart, for `damage` each. Hurt by `grasp` or more since it last took
// hold, it loses its grip and drops to the floor. Doug's brief (2026-12-21):
// like Malloc, lurking and climbing the walls and ceiling, small shots of
// chip damage. The numbers are invented.
const SUBJECTS = {
  sibling: {
    w: 12, h: 12, spriteW: 16, spriteH: 16, hp: 9, armour: 0,
    speed: 1.1, notice: 140, creep: [35, 90], aside: 48, over: 64,
    range: 150, tell: 30, barbs: 3, every: 7, barbSpeed: 2.6, barbLife: 70, damage: 1,
    touch: 1, grasp: 3, stride: 5, color: '#a8ffc0',
  },
};
// Getting over things. Each walker's `climb` is how many tiles high it can
// get over (1 if it does not say): it hops just hard enough to clear what
// is in front of it with HOP_SPARE pixels to spare, so that it has a moment
// over the top to get onto it. Nothing climbs more than CLIMB_MOST, and
// nothing that walks steps off a drop of more than MAX_DROP (see atEdge),
// so whatever gets up onto something can get down the far side. Protomac
// blades also climb, hand over hand, and get down the same way (SCALE).
const HOP_SPARE = 5;
const CLIMB_MOST = 2;
const MAX_DROP = CLIMB_MOST;

// Insects fly. They drift toward whoever they notice (or whoever hurts one of
// their swarm) and every so often dart at them. One sting each, then they pull
// back. They are what makes the air unsafe for Jasper.
const INSECT_W = 6, INSECT_H = 5, INSECT_SPRITE_W = 8, INSECT_SPRITE_H = 7;
// What the party's attacks can hit reaches this far past the body on every
// side, so a small weaving target is fair to aim at: 12 by 11. The sting and
// the walls still use the body.
const INSECT_HIT_PAD = 3;
const INSECT_HP = 2;
// Jasper flies at 2.2. Even the dart is a little slower than that, so he can
// always pull away from them, slowly.
const INSECT_SPEED = 1.4, INSECT_DART = 1.8; // (Doug, 2026-12-20)
const INSECT_NOTICE = 170;
const INSECT_DART_EVERY = 95, INSECT_DART_TICKS = 16;
const INSECT_DAMAGE = 1;

// Security drones, on Molunis: small metal orbs that fly (chapter 3 notes,
// which give them a zapper and have them blow up when they are destroyed).
// A drone does not close in. It takes a place off to one side of whoever it
// is after and a little above them, hangs there, and shoots: its emitters
// light for DRONE_TELL ticks, then it fires at where its target is standing.
// The bolt is slow enough to step out of. They come in swarms.
const DRONE_W = 8, DRONE_H = 8, DRONE_SPRITE_W = 10, DRONE_SPRITE_H = 10;
const DRONE_HIT_PAD = 2;
const DRONE_HP = 3;
const DRONE_SPEED = 1.5;
const DRONE_NOTICE = 150;
const DRONE_STANDOFF = 52, DRONE_HEIGHT = 26; // where it hangs: this far to the side of its target, and above them
const DRONE_SPACING = 14;                     // how far apart the drones of a swarm hang
// Any two drones closer than DRONE_APART push away from each other, harder
// the closer they are, so swarms that meet do not bunch up on the same
// places (Doug, 2026-12-20).
const DRONE_APART = 26, DRONE_PUSH = 2.5;
const DRONE_FIRE_EVERY = 190, DRONE_TELL = 26;
const DRONE_RANGE = 150;                      // it will not fire from further off than this
const ZAP_SPEED = 2.3, ZAP_DAMAGE = 1, ZAP_LIFE = 90;
// The red drone: a drone with no gun that flies at whoever is on screen and
// blows up on them. One swarm in five has one in it, in place of one of its
// drones, wherever swarms of drones are placed (`chance`); in the barracks
// every swarm has one (`level.seekers`). Drones that keep coming one at a
// time (planetary defence's) never are. Roused, it flashes for `tell` ticks,
// then steers at its target, `steer` of the way a tick toward `speed`
// straight at them, so a quick sidestep makes it overshoot and come round.
// It blows up on touching them: `damage`, and a throw of `throwX` sideways
// and `throwY` up on top of a hit's usual knock. Shot down, it only pops.
// Doug's brief (2026-12-21); the numbers are invented.
const SEEKER = { chance: 0.2, tell: 30, speed: 2.2, steer: 0.06, damage: 4, throwX: 5, throwY: 4 };
// A blow sent back by the reflect crystal (hurtPlayer) throws what struck
// it as a sword stroke does (player.js, the swing).
const REFLECT_THROW_X = 4.5, REFLECT_THROW_Y = -3.2;

// The machines of Cisguard: what is left of the Scapers' facility, still
// walking its halls (invented). They run on the ground like the animals
// but each has its own way of going about it.
//   toaster  A box. It primes itself by bouncing about, then crosses to its
//            target in one wild bound and slams down, as often past them as
//            short of them. After that it has to cool, and sits there: that
//            is the time to hit it. It starts priming as soon as it is on
//            screen, and again as soon as it has cooled, with one bounce
//            and not three: three quarters of a second from coming down to
//            the next bound, near enough (Doug, 2026-12-22).
//   roller   Small, wheeled, with a crackling probe. It comes on at a steady
//            clip and rolls straight up the side of anything in its way. It
//            does not need to touch: the probe arcs across a short gap.
//   robot    A shambling humanoid. Very slow, armoured, and it takes a great
//            deal of killing. In reach it raises an arm, then brings it down.
//            Further off, on the same level, it braces, shaking, and then
//            charges: straight along the floor the way it was facing,
//            getting faster all the way. It cannot turn or stop short. If it
//            hits someone it throws them; if it misses and runs into a wall
//            or anything in its way, it is stunned for a moment, with its
//            armour off. It carries on down a step of one tile (Doug,
//            2026-12-23). At a longer drop, or out of breath, it skids to a
//            stop and stands a moment. Doug's brief (2026-11-22); invented.
//   crazed   The same robot after the time skip, its armour gone and
//            something in it burnt out. It runs straight at the party, and
//            when it gets there it lights up for a moment and blows itself
//            apart: that hurts anyone near. Destroyed first, it only falls
//            to bits. It can be knocked back, and Jasper can throw it. It
//            leaps barriers up to two tiles high without breaking stride.
//   popper   The toaster after the time skip, gone the same way: its armour
//            off, and a bomb. It primes and bounds as the toaster does, but
//            as high as its target is, so flying over it is no way past;
//            and it leads them, more or less. Before each bound it stops
//            and flashes, its aim already fixed: the bound itself is too
//            quick to dodge, so changing course then is the way out of it.
//            Whatever it is doing, it blows
//            itself apart the moment it touches them. If it misses it cools
//            and goes again. Destroyed first, it only falls to bits. Doug's
//            brief (2026-12-25); the name and the numbers are invented.
const MACHINES = {
  toaster: {
    w: 14, h: 14, spriteW: 16, spriteH: 16, hp: 10, armour: 1,
    // It starts priming the moment it is on screen: no creeping up on it.
    bounces: 3, bounce: -3.2,      // how it primes the first time
    again: 1,                      // and how many bounces after that
    jitter: 0.7,                   // it skitters this fast to one side or the other on each bounce
    leap: -7.2, leapSpread: 0.25,  // the bound: up, and how much higher or lower one bound is than the next
    maxLeap: 5.5,                  // the most it can go sideways a tick
    wild: 46,                      // it comes down within this many pixels of its target, short or long: either side of them
    slamReach: 20, damage: 4,      // the slam catches anyone on the ground this close to where it lands
    cool: 26,                      // ticks it sits cooling afterward
  },
  roller: {
    w: 10, h: 10, spriteW: 12, spriteH: 14, hp: 4, armour: 0,
    notice: 150,
    speed: 1.4,                    // slower than anyone walks, even Atlas (1.8)
    arc: 20, damage: 1, every: 50, // the probe: how far it reaches, and how often
  },
  robot: {
    w: 14, h: 28, spriteW: 20, spriteH: 30, hp: 40, armour: 2,
    notice: 130,
    speed: 0.55, accel: 0.05,
    hop: -4.6,                     // over anything a tile high, no more
    reach: 20, windup: 36,         // in reach it raises its arm for this long, then
    damage: 5, recover: 55,        // brings it down, and takes this long to straighten up
    // The charge.
    chargeFrom: 40, chargeTo: 128, chargeDy: 20, // it charges at someone this far off, on its own level or a tile up or down
    brace: 42,                     // ticks it braces, shaking, first
    run0: 0.6, runAccel: 0.075, runMax: 3.6, // pixels a tick it starts at, gains each tick, and tops out at
    runFar: 14 * TILE,             // the farthest it runs before it gives out
    ramDamage: 5, ramThrow: 2.4,   // what hitting someone does, and how much harder it throws them than a hit
    skid: 0.18,                    // pixels a tick it loses, skidding to a stop
    stunned: 110,                  // ticks it stands stunned after running into something
    chargeRest: 70,                // ticks before it will charge again
  },
  crazed: {
    w: 14, h: 28, spriteW: 20, spriteH: 30, armour: 0, sprite: 'robot',
    hp: 11,                        // it lives through one stroke of Atlas's sword (10), until that is honed (Doug, 2026-12-25)
    notice: 170,
    speed: 1.7, accel: 0.12,       // fast for a machine, but a little slower than Atlas walks (1.8)
    hop: -4.6, climb: 2,           // it leaps what is in its way at a run, up to this many tiles high (Doug, 2026-12-23)
    near: 20, fuse: 18,            // this close it lights up, and this many ticks later it goes off
    radius: 34, damage: 5,         // the blast, from its middle to the middle of whoever it catches
  },
  popper: {
    w: 14, h: 14, spriteW: 16, spriteH: 16, hp: 5, armour: 0, sprite: 'toaster',
    bounces: 3, bounce: -3.2, again: 1, jitter: 0.7, // as the toaster's, down to `cool`
    leap: -7.2, leapSpread: 0.25,  // this, or as much more as it takes to get up to its target
    maxLeap: 5.5,
    wild: 24,                      // closer than the toaster: it has to touch them
    lock: 34,                      // ticks it stops and flashes before a bound, its aim fixed: somewhere between where they are and where they are going
    cool: 26,
    radius: 34, damage: 6,         // the blast: more than the slam (4) or a crazed robot's (5)
  },
};

// What a level can have built into it to be got past (level.hazards). Each
// goes round a cycle of about `every` ticks, `phase` ticks into it at the start:
// live for the first `on`, quiet, then showing it is about to go for the
// last `warn`. How long it is quiet for is different each time (HAZARD_QUIET),
// so that it cannot be learnt: the warning, always as long, is what to go by
// (Doug, 2026-12-29). One that goes off with another has it as `pair`, and
// goes by its clock. Ruined Cisguard has both kinds. Invented.
//   arc   lightning between a node in the ceiling and one in the floor at
//         `x`: the whole height of the hall, so it has to be timed.
//   jet   fire out of a vent at `x`, up from the floor or down from the
//         ceiling (`from`), `reach` pixels long. A jet from the ceiling
//         leaves room to walk under; one from the floor leaves room to fly over.
// `top` and `bottom` are the ceiling's underside and the floor, in pixels.
const HAZARD_QUIET = [0.6, 1.5]; // times the quiet there is in `every`, at the least and the most
const HAZARDS = {
  arc: { halfWidth: 4, damage: 4 },
  jet: { halfWidth: 6, damage: 3, grow: 8 }, // it takes `grow` ticks to reach full length, and as long to die back
};

// The Returners, and guns on mountings. All three shoot the same way: a
// burst of `burst` shots `gap` ticks apart, each thrown off by up to
// `spread` radians either side, so a burst is a fan and not a line. The
// gun shows it is about to fire for `tell` ticks first, and needs a clear
// line to its target within `range`. `every` is the wait between bursts.
//   soldier  A Returner on foot, in black armour. Keeps a middle distance:
//            walks in if the party is further off than `far`, backs away
//            if it is nearer than `near`, and drops to one knee to fire:
//            kneeling is the warning (Doug, 2026-12-20).
//   turret   A gun on top of a tower at planetary defence, or on a bracket
//            (Cisguard, the barracks, the port). It does not move. A level can
//            have better ones (`level.guns`, over the numbers here): `lead` is
//            how much of its target's movement across it allows for, and with
//            `tracks` it turns and aims afresh for each shot of a burst.
//   buggy    A raiding party's buggy, stopped for the fight. It does not
//            move either. Its roof gun covers both sides; the fight
//            is won once it and every soldier are gone (main.js), and it
//            takes a lot of hitting.
// A soldier has a force field (`shield`): it stops one hit of any kind
// outright, then is down for that many ticks before it comes back, however
// often he is hit meanwhile. So the first hit of an attack is wasted, and
// picking at one from a distance, a hit every few seconds, does nothing.
// Black-armoured Returner marines with regenerating force fields are from
// the campaign notes. The burst rifle, the towers, the buggy and how the
// field works are invented.
//
// A soldier also has a jet (invented, so that they do not get stuck
// behind things): every `jetEvery` ticks or so, or sooner if he has been
// blocked or without a line to his target for `jetStuck` ticks, he goes
// straight up, `jetHeight` above the ground. From `jetTell` ticks in he
// fires `jetBursts` bursts of `burst` shots (`gap` apart, thrown off by up
// to `jetSpread`, which is wild), `jetBurstEvery` ticks apart, and then he
// drops (Doug, 2026-12-19 and 2026-12-20: up and down only, no swooping
// across, one wild burst).
// No more than JET_ALOFT of them are up at once.
//
// He notices the party as soon as he is on the screen with it, however far
// off, and has his rifle ready within `firstShot` ticks. At the distance he
// likes he paces, turning about every `pace` ticks, and never just stands
// waiting for his rifle (Doug, 2026-12-24).
//
// The buggy also lobs shells (invented): one every `shellEvery` ticks
// or so, wherever on the level its target is, in sight or not. A shell
// takes `shellFlight` ticks to arrive, and all that time the ground where
// it will come down glows, as wide as the blast (`shellRadius`). It is
// aimed within `shellScatter` of where its target is heading. It comes
// down out of the sky over the last `shellFall` ticks and does
// `shellDamage` to the party if they are in the blast. It does nothing to
// the Returners themselves.
const RETURNERS = {
  soldier: {
    w: 10, h: 28, spriteW: 16, spriteH: 32, hp: 14, armour: 1,
    // Slow, kneeling a good while before a burst, and a long wait between
    // bursts (Doug, 2026-12-20).
    notice: 170, speed: 0.8, accel: 0.08, near: 70, far: 110, hop: -5, climb: 2,
    shield: 120,
    range: 190, every: 150, tell: 40, burst: 3, gap: 7, spread: 0.3, shotSpeed: 3.6, damage: 1,
    kneelMuzzle: 17,               // the rifle's height below the top of him, kneeling (11 standing)
    jetEvery: 400, jetStuck: 45, jetRange: 230, jetTicks: 80, jetTell: 40, jetHeight: 58, jetSpeed: 2.2,
    jetBursts: 1, jetBurstEvery: 45, jetSpread: 0.65,
    firstShot: 60, pace: 40,
  },
  turret: {
    w: 12, h: 8, spriteW: 16, spriteH: 12, hp: 14, armour: 1, pad: 2,
    range: 170, every: 150, tell: 26, burst: 3, gap: 6, spread: 0.16, shotSpeed: 3.4, damage: 1,
  },
  buggy: {
    w: 60, h: 26, spriteW: 64, spriteH: 32, hp: 60, armour: 1,
    range: 180, every: 170, tell: 26, burst: 3, gap: 6, spread: 0.2, shotSpeed: 3.4, damage: 1,
    shellFirst: 200, shellEvery: 330, shellFlight: 110, shellFall: 40, shellWhistle: 75,
    shellRadius: 30, shellScatter: 22, shellLead: 18, shellDamage: 5,
  },
};
const JET_ALOFT = 2;          // soldiers in the air at once, at most
const SHELL_BOOM = 14;        // ticks the blast is drawn for

// The Epsilon: crystal users in red robes, grey-skinned under the hood. Two
// kinds, from the two stat blocks in the faction notes; what each does
// here is invented.
//   carrier  Armour under the robe and a quarterstaff. He walks straight
//            in, and in reach raises the staff for `windup` ticks and
//            brings it down on whatever is in front of him, then needs
//            `recover` before he comes on again. From further off, with
//            others there to make use of it, he lifts his target instead
//            (LOFT).
//   scout    Keeps a middle distance (`near` to `far`) and casts: his hand
//            glows for `tell` ticks, then a slow red bolt goes where his
//            target was standing. The gun code is the Returners' (one shot
//            to a burst). He has their force field too (`shield`: the
//            sheet's "force field, ablative"), and he is hard to see: he
//            fades from sight `cloak` ticks after he last cast or was hit
//            (the sheet's "Crystal Invisibility"). He can still be hit.
// The scout casts every one to two seconds (`every`, give or take `vary` of
// it). Both were made harder by Doug, 2026-12-29: they were too easy, met as
// they are by a party that is fresh.
// Where a level says so (`lastKneels`) the last of them left does not die:
// see kneel.
const EPSILON = {
  carrier: {
    w: 10, h: 28, spriteW: 16, spriteH: 32, hp: 30, armour: 1,
    notice: 400, speed: 1.7, accel: 0.14, hop: -5.2, climb: 2,
    reach: 28, windup: 16, recover: 45, damage: 3, lofts: true, staff: true,
  },
  scout: {
    w: 10, h: 28, spriteW: 16, spriteH: 32, hp: 20, armour: 0,
    notice: 400, speed: 1.75, accel: 0.12, hop: -5, climb: 2, near: 70, far: 110,
    pounce: { closer: 35, within: 30 }, // with somebody up in a carrier's column: this much nearer, and the next cast within so many ticks
    shield: 150, cloak: 45,
    range: 200, every: 90, vary: 1 / 3, tell: 34, burst: 1, gap: 1, spread: 0.05, shotSpeed: 2.6, damage: 2,
    shot: 'hex', color: '#ff5a6a', tellSfx: 'charge', fireSfx: 'zap',
  },
  // Gan, who leads the scouts: the fight in the command post. Only his name
  // and rank are in the notes ("Gan - Scout leader"). What he does is the
  // scout's sheet, and more of it: Crystal Flight (he hangs in the air and
  // only comes down at the end of a swoop), the force field (it is back
  // sooner than a scout's), invisibility (when the field goes down he fades
  // and comes back on the far side of the party) and the innate attack
  // (bolts that do little). The swoop's blood theft is the carriers' and
  // Walter's (the notes' Blood Theft): what it takes he gains. Invented:
  // the pattern and the numbers.
  //   hover    `hoverRange` to one side of his target and `hoverHeight`
  //            over their feet: in reach of a jump, just. Every
  //            `boltEvery` his hand glows for `boltTell`, then `bolts`
  //            bolts, `boltGap` apart.
  //   rise     every `swoopEvery`, he pulls up and back for `swoopTell`,
  //            his robes lit, then
  //   swoop    dives at where his target was standing (or hanging on a
  //            wall, or hovering: a jump is what gets out of it), and slides
  //            on along the floor for `swoopSlide` ticks. Whoever it hits
  //            takes `swoopDamage`, and he heals by `theft`.
  //   spent    on the floor for `spent` ticks: the time to get at him.
  // At `rage` of his health or less he is quicker to fire, his bolts come
  // in fans of `rageFan`, and he swoops `rageSwoops` times running.
  gan: {
    w: 10, h: 28, spriteW: 16, spriteH: 32, hp: 90, armour: 0,
    shield: 210, blink: 36,
    hoverRange: 88, hoverHeight: 52, hoverSpeed: 1.7, first: 70,
    boltEvery: 80, boltTell: 24, bolts: 2, boltGap: 12, boltSpeed: 2.4, damage: 1, fanSpread: 0.24, color: '#ff5a6a',
    swoopEvery: 300, swoopTell: 42, swoopSpeed: 5, swoopDamage: 4, theft: 3, swoopSlide: 24, spent: 60, over: 24, // `over`: pixels above somebody on a wall that he starts from
    rage: 0.5, rageBoltEvery: 56, rageFan: 3, rageSwoops: 2, rageSwoopEvery: 240,
  },
};
// A carrier's column of air. From `from` to `to` pixels off, as the crow
// flies (so hovering over his head is no way out of it), with a clear
// line and another of the Epsilon on their feet, he stops and holds up a
// hand. The air stirs round his target's feet for `tell` ticks, and for the
// last `fixed` of them stays where it is: whoever has got more than `half`
// from its middle by then is missed. The column is as tall as the screen,
// or as the room there is, and whoever it has caught is drawn up or down to
// half way up it, and hangs there, `drift` pixels up and down every `sway`
// ticks, a clean target for the rest. They can attack from up there, and edge
// sideways very slowly (player.js, updateLofted) until they are out of the
// column and drop. Any hit on him ends it, and it lasts from `most[0]` to
// `most[1]` ticks (two to three seconds; Doug, 2026-12-29: over four, and
// nobody was still up there by then). One carrier does it at a time, `rest`
// ticks at least after the last. Doug's brief (2026-12-25; the height and the
// distance the same day, after playing it); the tell, the numbers and its
// needing others are invented.
const LOFT = {
  from: 56, to: 170, tell: 44, fixed: 20, half: 18, most: [120, 180], rest: 260, first: 70, recover: 40,
  fall: 3, // what coming down costs whoever was held to the end of it; not whoever got out, or hit him (Doug, 2026-12-29)
  drift: 8, sway: 110, floor: 15, // tiles down to look for the floor (a screen's height): there is none over a pit
};
// How many of the Epsilon in a fight carry crystal, at least and at most.
// The last of them drops his as he kneels, so the party comes away with this many.
const EPSILON_CRYSTAL = [2, 3];
// Inside the sandworm of the deep Sodam (level.js, buildWorm). Invented,
// to Doug's brief (2026-11-22).
//   polyp     comes up out of the floor near the party: the floor bulges
//             for `bulge` ticks, it rises over `rise`, and then whips at
//             anyone within `reach` (it draws back for `windup` first, and
//             needs `cool` after). It sinks back after `life` ticks if it
//             has not been cut down. They come one every `every` ticks or
//             so, no more than `most` at once, and faster with the weak
//             spot on the screen (level.polyps).
//   nodule    hangs on the wall, and bursts at a touch: `crystalChance` of
//             it holding a vial of crystal, and otherwise it sprays acid
//             (ACID).
//   membrane  in front of each knot of muscle that closes the gut. It does
//             nothing but take hitting (each has its own health: the level
//             says); when it bursts its knot opens (level.knots), and the
//             way on is beyond.
const WORM = {
  polyp: { w: 10, h: 26, hp: 6, armour: 0, bulge: 36, rise: 16, reach: 30, windup: 22, cool: 55, damage: 2, life: 480 },
  nodule: { w: 8, h: 8, hp: 1, armour: 0, pad: 2, crystalChance: 0.25 },
  membrane: { w: 22, h: 46, hp: 120, armour: 0 },
};
// The ships at the ancient port (level.js, buildLaunch, buildApproach,
// buildShip). None of them moves or fights back. Invented, to Doug's brief
// (2026-12-19).
//   beam     one of the two that hold up a launch tower, braced against it
//            (`lean` is which way). With both down the tower falls (main.js).
//   node     what powers a laser wall inside the ship (`wall`), on the far
//            side of it: destroyed, it switches the wall off.
// A laser wall burns whoever walks into it for `damage` (LASER).
const PORT = {
  beam: { w: 16, h: 64, hp: 90, armour: 1 },
  node: { w: 10, h: 10, hp: 5, armour: 0, pad: 3 },
};
const LASER = { damage: 2 };
const CELL_SPEED = 6; // a power cell knocked into a node (updateCells)
// The cabinet at the far end of an office on Soltaris (level.js,
// buildOffice): it stands there until something of the party's hits it, and
// then it goes over (`fall` ticks), and spills what is in it (`vials`).
// Doug's brief (2026-12-24); the numbers are invented.
const CABINET = { w: 20, h: 38, hp: 1, armour: 0, fall: 22, vials: 3 };

// Acid: drips form on the roof and fall (level.drips), over whoever has
// stood still too long as well as anywhere on the screen, and a nodule that
// held no crystal bursts into a spray of drops. Any of it that lands on
// someone hurts, and so does the splash where it lands, close by.
// Whoever stands still for `still` ticks (moving less than `stillSlack`
// pixels sideways) has one form right over them, and another every
// `stillEvery` while they stay.
// Drops are big and fall slowly, to be seen in time (Doug, 2026-12-20).
const ACID = { form: 42, gravity: 0.1, maxFall: 3, hitPad: 1, splash: 9, damage: 2, sprayDamage: 1, spray: 5, nearSpotEvery: 0.5, still: 120, stillEvery: 90, stillSlack: 6 };

// Walter, the man in red, on the roof of the tower at the ancient port
// (level.js, buildTowerRoof). From his notes (neutral/Walter O'Dim): an
// Epsilon carrier (the carrier's sheet: crystal health, armour, a
// quarterstaff and the parry to go with it, Flight, and Weather Control,
// which moves a flashfire), with anti-crystal, a crystal reservoir under
// his cloak, the attack that steals an opponent's blood (Atlas's
// backstory: the guardian's blood pours out of him into a sphere in the
// red-robed man's hand), and overconfidence. Doug picked these, and dropped
// the carrier's barrier (2026-11-22). How each works in the fight, the
// pattern and the numbers are invented.
//   field   The reservoir keeps a field round him that lets only `field` of
//           any hit through, of any kind. It goes down whenever he attacks
//           (WALTER_OPEN), and while he is on the floor after a dive or
//           laughing: those are the times to hit him. Doug's call
//           (2026-11-22).
//   staff   In `reach` he swings his staff: `windup`, `staffDamage`, then
//           `recover`.
//   close   He comes in to use it: at `closeSpeed`, for up to `closeFor`,
//           and swings once in reach. Within `far` (where he stalks to) it
//           is half of what he chooses, and further off one choice among
//           the rest; it is the one thing he may do twice running.
//           Doug's brief (2026-12-20): the staff is his main attack, and
//           flashfire is only for whoever keeps their distance.
//   theft   His hand glows for `drainTell`. Then, with a clear line to
//           whoever is on screen within `drainRange`, a thread of their
//           blood runs to a sphere in his hand: a point every `drainEvery`
//           (healing him as much), up to `drainMost`. A wall or a crate
//           between them cuts it, and so does hitting him. Then he throws
//           the sphere, slowly: `sphereShare` of a point of damage for each
//           point in it.
//   anti    The reservoir under his cloak goes dark for `pulseTell`, and a
//           ring rolls out along the roof both ways at `pulseSpeed`, `pulseH`
//           high. It can be jumped. Whoever it reaches is not hurt, but
//           their crystal does nothing for `nullTicks` (player.js, nullify),
//           and they are knocked the way it is rolling (`pulsePush`, and up
//           `pulseLift`): at the roof's edge, over it. Doug's brief
//           (2026-12-20): no damage, but it has to be dodged there.
//   fire    Only at whoever is further off than `fireBeyond` (he stalks to `far`).
//           He raises his hand to the sky for `fireTell` and drags flashfire
//           in off the horizon: a column of it from the top of the screen to
//           the roof, `fireWidth` wide, that comes down `fireFrom` out from
//           him (a streak and glowing cracks for `fireWarn` first) and sweeps
//           slowly toward whoever is on screen at `fireSpeed` for `fireOn`.
//           Too tall to jump: walk away from it, which anyone can, or go
//           through it and be burnt once, for `fireDamage`. Doug's brief
//           (2026-11-22): screen height, sweeping slowly.
//   flight  From `diveFrom` of his health he takes to the air: after one or
//           two things done on foot he goes up `flyHeight`, over the reach
//           of anyone on the roof or of Squishy, and keeps `aside` to one
//           side of whoever is on screen, following them wherever they
//           hang back to, with his field up. Up there his hand glows for
//           `castTell` and he throws `castShots` spheres of blood in a fan,
//           `castDamage` each, slow enough to stand between; or, by the
//           same rule as on foot, calls the fire. After `flyFor` ticks he
//           dives, always: four seconds from the roof to the dive. Doug,
//           2026-12-23: more time in the air, the flights capped at about
//           that and ending in a dive, and harder for Burke to hang back
//           from while Squishy does the work. No blood theft from up there:
//           nobody but a gun could cut the thread. The rest is invented.
//   dive    How a flight ends: up `diveHeight` at least,
//           for `diveTell`, his knife glinting, then down at where his
//           target stood, for `diveDamage`, taking `theft` of it for
//           himself. Then he is on the floor, `spent`. From `chainFrom` of
//           his health he is up again after `again` ticks and dives once more
//           before that.
//   chain   From `chainFrom` of his health, after the ring comes a wave of
//           fire rolling the length of the roof from the far side of whoever
//           is on screen, `waveH` high: the one to be jumped and then the other.
//   sore    What he has been struck with lately, whatever his field let through
//           of it, wearing off by `soreEase` a tick. At `soreMost`, about
//           three of Atlas's blows, with whoever is on screen (or Squishy)
//           within `near`, he does not stand there: he breaks away from them
//           at the pace he comes in at, for up to `breakFor` ticks or until he
//           is `far` off, and has made up his mind what to do next soon
//           after. He gets up off the floor for it, but does
//           not cut short an attack. With less than `breakRoom` of roof
//           behind him he goes past them instead. Doug, 2026-12-29: Atlas
//           could stand by him and strike him for as long as he liked.
//   laugh   When someone in the party falls he stops to laugh (main.js,
//           "Walter"), for `laugh` ticks once whoever steps in is on the roof.
// The blow that would kill him starts the finale (FINALE).
const WALTER = {
  w: 10, h: 28, spriteW: 16, spriteH: 32, hp: 160, armour: 1,
  speed: 1.15, accel: 0.12, near: 52, far: 100, hop: -5.2, climb: 2,
  first: 80, think: [55, 95],
  field: 0.3,
  reach: 22, windup: 18, recover: 34, staffCool: 70, staffDamage: 3, closeSpeed: 1.6, closeFor: 120, fireBeyond: 80,
  drainTell: 34, drainRange: 190, drainEvery: 26, drainMost: 4, sphereSpeed: 2, sphereRadius: 2, sphereShare: 0.75,
  pulseTell: 42, pulseSpeed: 2.3, pulseReach: 240, pulseH: 14, nullTicks: 480, pulsePush: 2.6, pulseLift: 2.4,
  fireTell: 44, fireWarn: 36, fireOn: 200, fireWidth: 22, fireFrom: 28, fireSpeed: 0.7, fireDamage: 3,
  diveFrom: 2 / 3, diveTell: 46, diveHeight: 74, diveSpeed: 5.5, diveDamage: 4, theft: 3, spent: 80, again: 22,
  flyFor: 194, flyHeight: 88, aside: 56, flySpeed: 2.6, airThink: [24, 40], castTell: 26, castShots: 3, castSpread: 0.38, castDamage: 1,
  soreMost: 22, soreEase: 0.05, breakFor: 80, breakRoom: 70, breakThink: 24,
  chainFrom: 1 / 3, waveSpeed: 1.9, waveH: 20, waveDamage: 3, waveDelay: 50,
  laugh: 170, laughEvery: 55,
};
// How far down from the top of him (and of whoever he steals from) the
// thread runs: high enough that only the crates, two tiles high, cut it.
const WALTER_HAND = 9;
// The states of him in which his field is down.
const WALTER_OPEN = new Set(['windup', 'tell', 'drain', 'pulse', 'fire', 'cast', 'rise', 'dive', 'spent', 'laugh', 'beaten']);
// His hand, raised to call fire (walter_call.png), in that sheet's frame:
// half raised for the first `half` ticks of it, then straight up.
const WALTER_CALL = { half: 14, hand: [[13, 9], [13, 2]] };

// His end (main.js, "Walter"). The blow that would kill him stops
// everything: held still for `freeze`, then the view crosses to him while
// he sinks to his knees, by `kneel`. He raises his hand to the sky, slowly,
// calling down one last flashfire, and by `raised` it is up. Nothing
// comes. At `strike` it does, onto him alone, and by `burnt` there is
// nothing left of him but cinders on the wind. At `end` the next beat
// begins; the screen fades out over the last `fade`. Doug's brief
// (2026-11-22); the timing is invented.
export const FINALE = {
  freeze: 45, kneel: 105, raised: 215, strike: 335, burnt: 455, end: 700, fade: 150,
  sounds: [[105, 'rumble'], [335, 'inferno']],
};

// The Protomac who fight hand to hand: a blade in a battle suit, beside the
// snipers (HUNTER_*). He walks in, raises his blade for `windup` ticks and
// cuts what is in front of him for `damage`, then takes `recover` to come on
// again; the same as the Epsilon carrier's staff (updateMelee). Doug's brief
// (2026-12-20); the numbers are invented, the suit is the snipers'.
const PROTOMAC = {
  blade: {
    w: 10, h: 28, spriteW: 16, spriteH: 32, hp: HUNTER_HP, armour: HUNTER_ARMOUR,
    notice: 170, speed: 1.45, accel: 0.14, hop: -5.2, climb: 2,
    reach: 18, windup: 16, recover: 40, damage: 3, swingSfx: 'whoosh', scales: true,
  },
};

// How a blade climbs (`scales`; planClimb and followClimb). Walking and
// hopping come first; once those have got him no nearer for `wait` ticks (a
// wall too high to hop, an edge too high to step off, or someone well above
// or below him within `near` pixels across) he finds the shortest way there
// over the sides of anything solid and the fronts of the buildings behind
// (level.js, climbableAt), up to `range` tiles off to either side. He climbs
// at `speed` pixels a tick, jumps up to `leap` tiles for a hold, and lets
// go and drops where the ground is no more than `drop` tiles down. He cuts
// from where he hangs. Doug's brief (2026-12-23); the numbers are invented.
const SCALE = { wait: 20, near: 72, range: 14, speed: 1.1, leap: 2, drop: 6 };
const BLADE_SWING = 7;          // ticks the cut is drawn sweeping through
const BLADE_LENGTH = 10;        // pixels of steel, drawn in code (drawBladeOf)

// FREE, at the end of the buried lab: a mirror of Malloc, with the phasing
// under his control. Phased, nothing touches him and nothing is in his way:
// he drifts at `drift` pixels a tick through walls, tables and people to a
// spot he likes (freeSpot: `range` pixels off, in sight, and above all away
// from where whoever is on screen is facing or aiming; `close` off, right
// behind them, if all they have is a sword or Squishy). He is there at least
// `least` ticks, and until their aim is off him by `off` radians, or `most`
// at the outside; then he takes `form` ticks to come solid, fires `needles`
// quick needles `every` ticks apart for `damage` each, stands for `spent`,
// and lingers for `linger`, running at `speed` (the party walks at 2.4). Solid,
// he can be hit: he is committed until he is no longer spent, but after that he
// is gone again the moment something is coming at him from within `dodge` pixels,
// and `flinch` damage in one appearance sends him off at once whatever he
// is doing; he never loses more than `cap` in one, so that no one weapon
// is the end of him in a moment. Below half his health he fires `more`
// needles, may come solid in the air (up to `up` tiles), and now and then
// (`feint`) comes only half way and goes. Not much health: it is the blinking
// that keeps him alive. He does not die (freeFalls). Doug's brief (2026-12-21):
// a mirror of Malloc who phases to get the angle, comes back for a short burst
// of quick, light shots, with little health and quicker than the party. Eased the
// same day, after he had fought him: solid for longer, a little slower, less
// health (it was 60), and up to 15 lost in one appearance (it was 10). The
// other numbers are invented.
const FREE = {
  w: 10, h: 28, spriteW: 16, spriteH: 32, hp: 45, armour: 0,
  drift: 3, range: 90, close: 46, least: 60, most: 120, off: 1.1,
  form: 22, spent: 40, needles: 5, more: 7, every: 4, needleSpeed: 4.6, needleLife: 60, spread: 0.1, damage: 1,
  linger: 38, speed: 2.6, dodge: 46, flinch: 15, cap: 15, feint: 0.3, up: 2, color: '#d8ffe0',
};
// The assemblers that built Soltaris, and go on building it, under Genesis.
//   builder     The common one, on four quick legs. It walks in, raises its
//               torch for `windup` ticks and burns whoever is in front of it.
//               Every so often, with someone past its reach but no more than
//               three tiles off and nothing between, it stops and charges
//               (`zap`): a short bolt, weaker, that anything solid stops, and
//               so does being out of range by then.
//   mender      Small, tough and fast, and has nothing to fight with. It
//               makes for the nearest assembler lying broken, and in `mend`
//               ticks has it back up as good as new; knocked off it, it
//               has to start again. With nothing to mend it keeps away.
//   fabricator  A furnace on treads: bulky, armoured and slow. It keeps
//               `shy` pixels off, and every `every` ticks its hatch glows for
//               `tell` and out comes a drone, up to `most` in the air.
//               Anyone who comes close to it, or tries to go over it, is
//               shocked (`zap`): it stops and crackles for `charge` ticks,
//               and then all round it, as far as `range`, for more than the
//               builder's bolt, and they are thrown back.
//   rigger      It hung loads from the ceiling. Now it runs along there to
//               get in front of whoever is on screen, as far ahead as they
//               will go, running or flying, while it shakes for `tell` ticks
//               and lets itself down its cable at `lower` a tick, and `room`
//               more (never more than `lead` pixels ahead). It goes at
//               `speed`, or `gain` faster than they do, or it would never
//               get in front of anyone who keeps moving (Doug, 2026-12-22).
//               It comes down to the height they are at and hangs there for
//               `hang` ticks, in the way: following them up and down at
//               `follow`, burning whoever touches it for `damage`, and
//               letting nobody through. Then, or once they are further off
//               than `lost`, it is back up at `climb` and after them again,
//               no sooner than `rest`. It comes out of a duct in the
//               ceiling, which is a panel (`roof`). Doug's brief
//               (2026-12-24: something to force a pause, for whoever blows
//               straight through).
//   panel       An access panel in the wall, that they come out of. It is
//               only wall: nothing hurts it (Doug, 2026-12-24). It rattles
//               for `rattle` ticks, and then opens. The first is out after
//               `first` ticks and one every `gap`, for a good while.
// Neither a panel nor a fabricator adds to a fight that is full already
// (CROWD).
// A builder, a fabricator or a rigger whose health runs out does not go: it
// breaks down (`falls`) and lies there with its health over again. Take that off it
// too and it is gone for good; leave it, and a mender may get to it.
// Doug's brief (2026-12-21): the mender small, tough, fast and unarmed, the
// broken ones that have to be destroyed twice, the bulky one that turns out
// drones and avoids the party, the panels; and (2026-12-22) more out of each
// panel over longer, the builder's bolt, the fabricator's shock, and the
// rigger, all as harmless machines put to fighting. The numbers are invented.
// That Genesis ran the building of Soltaris, and the self-replicating assemblers,
// are from the chapter 3 notes and Hans Toloway's journal.
const ASSEMBLERS = {
  builder: {
    w: 14, h: 13, spriteW: 20, spriteH: 18, hp: 10, armour: 0, falls: true, fallenH: 6,
    notice: 200, speed: 1.4, accel: 0.13, hop: -5.2, climb: 2,
    reach: 18, down: 22, windup: 24, recover: 50, damage: 2, swingSfx: 'zap', // `down`: how far below its feet it can burn, over the edge of something (Doug, 2026-12-24)
    zap: { range: 48, charge: 54, every: 190, damage: 1, atOnce: 2, show: 10 },
  },
  mender: {
    w: 11, h: 9, spriteW: 14, spriteH: 12, hp: 20, armour: 1,
    speed: 2.3, accel: 0.22, hop: -5.2, climb: 2, mend: 100, near: 10, shy: 80,
  },
  fabricator: {
    w: 28, h: 26, spriteW: 34, spriteH: 32, hp: 40, armour: 2, falls: true, fallenH: 18,
    notice: 190, speed: 0.55, accel: 0.04, shy: 120, every: 108, tell: 45, most: 5, // a drone every 153 ticks, `every` and `tell` together (Doug, 2026-12-24)
    zap: { near: 30, range: 34, charge: 28, every: 100, damage: 3, throwX: 5, throwY: -2.5 },
  },
  rigger: {
    w: 16, h: 16, spriteW: 20, spriteH: 18, hp: 10, armour: 0, falls: true, fallenH: 6,
notice: 260, speed: 3, gain: 2.8, accel: 0.24, tell: 12, room: 34, lead: 150, lower: 5, hang: 110, follow: 2, lost: 120, damage: 3, climb: 4, rest: 45,
  },
  panel: { w: 16, h: 24, hp: 1, armour: 0, near: 84, roofNear: 210, rattle: 45, first: 24, gap: 95 },
};
// How many machines, drones and all, can be up and within `reach` pixels of
// whoever is on screen before the panels and the fabricators hold off; and a
// panel lets nothing out once they are further from it than `reach`, so
// that nothing gathers behind them. Without this a longer way through only
// meant more of them at once (Doug, 2026-12-22: the fights were too much).
const CROWD = { most: 4, reach: 190 };
// Pipework on Soltaris, from floor to ceiling, with two bulbs in it. It is
// harmless until someone comes within `near` pixels to either side, at any
// height, or is on course to be right at it by the time it blows (up to
// `lead` pixels off), so that running straight through is what it catches,
// and stopping short or turning back is the way past (Doug, 2026-12-23;
// with `near` alone a runner was long gone). Then it glows for `fuse` ticks
// and both bulbs blow together, once, hurting anything within `radius` of
// either, the assemblers too, so they can be led past one. Between them they
// reach the whole height of the hall, so nobody flies over (Doug's brief,
// 2026-12-21 and, for the height and the bulbs, 2026-12-22); the numbers are
// invented.
const CONDUIT = { near: 34, lead: 150, fuse: 48, radius: 40, damage: 4, hits: 12 };

// Genesis: the core of Soltaris, a ball of light hanging in the middle of
// its chamber, behind four curved plates of armour that go round and round
// it. Nothing gets through a plate. There are gaps between them, and Jasper
// can tear one off (it is his to throw, then, at the core or anything
// else): another grows in its place `regrow` ticks later. It never moves,
// and it is never the core itself that is the danger but what comes out of
// it, one thing after another (CORE_MOVES), more and faster as its health
// goes (its three `phases`):
//   spiral  arms of slow orbs winding outward
//   burst   rings of orbs, each with a gap in it somewhere
//   aimed   fans of quicker orbs at whoever is on screen
//   beam    thin lines first, then beams along them that sweep round
//   floor   the floor of the room crackles, and then nobody can stand on it
// And anyone who stays where they are for `still.after` ticks has an orb
// sent straight at them, and another every `still.every` until they move.
// So nowhere is safe for long. If the whole party is lost the next goes
// straight in, and it has back half of what it had lost (main.js, "the
// chamber"). Doug's brief (2026-12-21): the ring of platforms, bullets and
// lasers that keep everyone moving, the plates and tearing them off, about
// five seconds to grow back, the half; and (2026-12-22) wider gaps between
// the plates with more health to make up for it, and slower orbs, the
// chamber being so small. The numbers are invented.
export const CORE = {
  w: 32, h: 32, pad: 8, hp: 330, armour: 0, r: 17, // `pad` is what lets Atlas's sword reach it
  plates: 4, arc: 0.95, plateR: 29, thick: 6, spin: [0.011, -0.014, 0.018], regrow: 300,
  touch: 2, last: 210, // ticks it takes to go, at the end
  phases: [2 / 3, 1 / 3], rest: [55, 40, 26],
  orb: { damage: 1, life: 300 },
  still: { after: 75, every: 50, near: 18, speed: 1.8 },
  spiral: { ticks: [160, 185, 210], every: [14, 11, 10], arms: [2, 3, 3], speed: 1, turn: 0.29 },
  burst: { volleys: [2, 3, 3], every: 58, count: 16, gap: 3, speed: 1.15 },
  aimed: { volleys: [4, 5, 6], every: 33, fan: 3, spread: 0.22, speed: 1.55 },
  beam: { warn: 62, ticks: [90, 110, 130], beams: [1, 2, 3], sweep: 0.0095, half: 3, damage: 2, speed: 1.2 }, // `speed` of the orbs that come with them at the last
  floor: { warn: 80, ticks: 130, every: 420, damage: 2, up: 7 },
};
const CORE_MOVES = [
  ['spiral', 'aimed', 'beam'],
  ['burst', 'beam', 'spiral', 'aimed'],
  ['beam', 'burst', 'spiral', 'beam', 'aimed'],
];

// Everything with a table of numbers: its width, sprite, health and so on.
const specOf = (kind) => (kind === 'free' ? FREE : null) || (kind === 'core' ? CORE : null) || ASSEMBLERS[kind] || SUBJECTS[kind] || MACHINES[kind] || RETURNERS[kind] || EPSILON[kind] || PROTOMAC[kind] || WORM[kind] || PORT[kind] || (kind === 'cabinet' ? CABINET : null) || (kind === 'walter' ? WALTER : null);

// What Jasper's magnetism can take hold of besides debris: enemies made of
// metal (invented). The small ones he lifts and throws like scrap:
// `hits` is what one does to an enemy it is thrown into, and it takes
// THROWN_IMPACT itself, through its armour, from whatever it hits first (an
// enemy, a wall, the floor). After that the throw is spent: it drops, and
// picks itself up where it lands. A `heavy` one is too much to lift. It is
// only dragged along the ground toward him, as far as DRAG_STOP short of
// him, and can do nothing while he has it: over an edge, if he stands on the
// far side of a pit.
const MAGNETIC = {
  drone: { hits: DEBRIS_DAMAGE },
  roller: { hits: DEBRIS_DAMAGE },
  toaster: { hits: COVER_DAMAGE },
  robot: { heavy: true },
  crazed: { hits: COVER_DAMAGE },
  popper: { hits: COVER_DAMAGE },
  builder: { hits: DEBRIS_DAMAGE },
  mender: { hits: DEBRIS_DAMAGE },
  rigger: { hits: COVER_DAMAGE },
  fabricator: { heavy: true },
  plate: { hits: COVER_DAMAGE },
  // A tower's gun is bolted down. He cannot move it, but while he has hold
  // of it, it shakes on its mounting and cannot fire.
  turret: { fixed: true },
};
const FIELD_FLASH = 10;       // ticks a force field flares as it goes down
const FIELD_WAVE = 2.5;       // pixels a field's edge wiggles at most, just after it goes down (drawField)

// A shell of light round someone: the Returners' force field (and the
// Epsilon's), and the reflect crystal's (player.js). An oval of dots with a
// glint running round it. `flare` (0 to 1, or 0) is it flaring as it takes a
// hit: filled, white and swelling. `down` (0 to 1) is how far it still has
// to go before it is back: its edge wiggles, as if waves were running round
// it, as much as `down`, and lies still once it is ready again (Doug,
// 2026-12-21). `colour` is the dots, `glint` the glint, `fill` the flare's
// colour as r, g, b.
export function drawField(ctx, cx, cy, rx, ry, tick, { flare = 0, down = 0, colour, glint, fill }) {
  const grow = flare ? 1 + (1 - flare) * FIELD_FLASH * 0.4 : 0;
  rx += grow;
  ry += grow;
  if (flare) {
    ctx.fillStyle = `rgba(${fill}, ${0.45 * flare})`;
    for (let y = -Math.floor(ry); y <= ry; y++) {
      const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))));
      ctx.fillRect(Math.round(cx - half), Math.round(cy + y), half * 2, 1);
    }
  }
  const round = (tick / 40) * Math.PI * 2, wave = FIELD_WAVE * down;
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    const near = Math.cos(a - round) > 0.9;
    const out = wave * Math.sin(a * 5 - tick * 0.35); // waves running round the edge
    ctx.fillStyle = flare ? '#ffffff' : near ? glint : colour;
    ctx.fillRect(Math.round(cx + Math.cos(a) * (rx + out) - 0.5), Math.round(cy + Math.sin(a) * (ry + out) - 0.5), 1, 1);
  }
}
// Whether an enemy cannot be seen, or barely: FREE phased, Gan crossing over, a scout who has faded.
export const outOfSight = (b) => !!b.phased || b.blink > 0 || (!!EPSILON[b.kind]?.cloak && b.seen < CLOAK_FADE && b.state !== 'idle');
const CLOAK_FADE = 20;        // ticks a scout takes to fade from sight
const KNEEL_SINK = 7;         // how far down the last of the Epsilon, or Walter, is drawn on his knees
const THROWN_IMPACT = 3;
const PUNCH_VX = 8, PUNCH_VY = -3; // how the force punch throws what it hits, before knock scales it

// Being knocked off its feet by a melee hit (see knock). The hit's own speed
// is scaled by these: sideways, upward, and how much of it a heavy machine
// takes. LANDING is what is left of the sideways speed when anything thrown
// or knocked comes down (see updateThrown).
const KNOCK_X = 0.75, KNOCK_Y = 1.25, KNOCK_HEAVY = 0.5, LANDING = 0.4;
const KNOCKED_MACHINES = new Set(['builder', 'mender', 'rigger', 'sibling', 'toaster', 'roller', 'soldier', 'crazed', 'popper', 'carrier', 'scout', 'blade']);
const DRAG_SPEED = 1, DRAG_ACCEL = 0.08, DRAG_STOP = 22;

// Two things can take an enemy out of its own control.
//   grip    Jasper's magnetism has hold of it: 'held' (in the air by his
//           hand), 'dragged' (along the ground), or 'pinned' (held still
//           where it is bolted down).
//   thrown  It is in the air with no say in where it goes, until it lands
//           (see updateThrown): 'flying' if Jasper or the force punch threw
//           it and it has yet to hit anything, which hurts what it hits and
//           itself, or 'tumbling' if a blade knocked it (see knock), Jasper dropped
//           it, or its throw is spent.
//
// Jasper lets go of what he holds: `thrown`, with the speed he has just
// given it, or simply dropped. Debris goes loose.
export function letGo(o, thrown = false) {
  if (!o.kind) { o.state = 'loose'; return; }
  if (o.grip === 'held') o.thrown = thrown ? 'flying' : 'tumbling';
  o.grip = null;
}

// The magnetic shimmer round whatever Jasper is holding.
export function drawShimmer(ctx, x, y, w, h, tick) {
  ctx.fillStyle = 'rgba(150, 170, 255, 0.85)';
  const phase = Math.floor(tick / 4) % 4;
  const ring = [[-2, 1], [w - 5, -2], [w + 1, 2], [w, h], [2, h + 1], [-1, h - 2]];
  for (let i = 0; i < 3; i++) {
    const [ox, oy] = ring[(phase + i * 2) % ring.length];
    ctx.fillRect(x + ox, y + oy, 1, 1);
  }
}

// Squishy, Burke's flesh golem. He cannot be hurt. He shambles toward the
// mouse (or after Burke, with no mouse) and clubs anything in reach. Shots
// fired at the party stop in him: sending him in first is what Burke did
// at the table. If he falls off the map, Burke calls him back: he
// reassembles beside Burke out of a swirl of red motes. He is only here
// while Burke is on screen.
const GOLEM_W = 14, GOLEM_H = 22, GOLEM_SPRITE_W = 20, GOLEM_SPRITE_H = 24;
const GOLEM_SPEED = 1.1;       // a shamble (Doug, 2026-12-29)
const GOLEM_ACCEL = 0.15;
const GOLEM_HOP = -5.4;        // over anything up to two tiles high, by himself (Doug, 2026-12-30)
const GOLEM_REACH = 16;        // in front of him
const GOLEM_DAMAGE = 8;        // medium: as much as a thrown scrap, and less than Atlas's sword (10)
const GOLEM_SWING = 14;        // ticks the swing is drawn for
const GOLEM_COOLDOWN = 40;
const GOLEM_SUMMON = 36;       // ticks to reassemble
const GOLEM_SOAK_FLASH = 6;    // ticks he flashes after soaking up a shot
const GOLEM_GRAZE = 1;         // what an animal takes for pushing past him
const GOLEM_GRAZE_EVERY = 20;  // ticks before the same animal takes it again
const GOLEM_FOLLOW = 22;       // with no mouse, how far behind Burke he walks

// A terminal: touching it is how some areas are cleared (Cisguard).
const TERMINAL_W = 16, TERMINAL_H = 32;

// A cache: the reason to go into a ruin. Touching it spills its crystal.
const CACHE_W = 12, CACHE_H = 10;

// An enemy killed by whoever wears the sapping crystal (Malloc, unless it
// has been handed on) may be drained (see `drains`): what is left of it
// streams back as red motes, and they heal when it arrives. A hunter's body
// withers as it goes.
const WITHER_TICKS = 34;
const DRAIN_MOTES = 9;

// A vial of crystal: a little stoppered glass vial, 6x5, the silver swarm
// inside it catching a glint that comes and goes. Also used for the count in
// the heads-up display.
export function drawCrystal(ctx, x, y, tick = 0) {
  ctx.fillStyle = '#16121f';        // outline
  ctx.fillRect(x + 2, y, 2, 2);
  ctx.fillRect(x + 1, y + 1, 4, 4);
  ctx.fillRect(x, y + 2, 6, 2);
  ctx.fillStyle = '#9a6a3a';        // the stopper
  ctx.fillRect(x + 2, y, 2, 1);
  ctx.fillStyle = '#5a6278';        // the glass
  ctx.fillRect(x + 1, y + 2, 4, 2);
  ctx.fillStyle = '#b8c6e0';        // the crystal in it
  ctx.fillRect(x + 2, y + 2, 2, 2);
  ctx.fillRect(x + 1, y + 3, 4, 1);
  if (Math.floor(tick / 10) % 4 === 0) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 2, y + 2, 1, 1);
  }
}

// What each kind of enemy does each tick when it is its own master (not
// thrown, and not in Jasper's grip). A new kind needs an entry here.
const BEHAVIOUR = {
  hunter: (w, b, p) => w.updateHunter(b, p),
  ...Object.fromEntries(Object.entries(RUNNERS).map(([kind, r]) => [kind, (w, b, p) => w.updateRunner(b, p, r)])),
  rat: (w, b, p) => w.updateRat(b, p),
  insect: (w, b, p) => w.updateInsect(b, p),
  drone: (w, b, p) => w.updateDrone(b, p),
  toaster: (w, b, p) => w.updateToaster(b, p),
  roller: (w, b, p) => w.updateRoller(b, p),
  robot: (w, b, p) => w.updateRobot(b, p),
  crazed: (w, b, p) => w.updateCrazed(b, p),
  popper: (w, b, p) => w.updateToaster(b, p),
  soldier: (w, b, p) => w.updateSoldier(b, p),
  turret: (w, b, p) => w.updateTurret(b, p),
  buggy: (w, b, p) => w.updateBuggy(b, p),
  polyp: (w, b, p) => w.updatePolyp(b, p),
  nodule: () => {},
  membrane: () => {},
  beam: () => {},
  node: () => {},
  cabinet: () => {},
  carrier: (w, b, p) => w.updateMelee(b, p, EPSILON.carrier),
  blade: (w, b, p) => w.updateMelee(b, p, PROTOMAC.blade),
  scout: (w, b, p) => w.updateScout(b, p),
  gan: (w, b, p) => w.updateGan(b, p),
  walter: (w, b, p) => w.updateWalter(b, p),
  sibling: (w, b, p) => w.updateSibling(b, p),
  free: (w, b, p) => w.updateFree(b, p),
  builder: (w, b, p) => (b.state === 'wreck' ? w.lieBroken(b) : w.updateBuilder(b, p)),
  mender: (w, b, p) => w.updateMender(b, p),
  fabricator: (w, b, p) => (b.state === 'wreck' ? w.lieBroken(b) : w.updateFabricator(b, p)),
  rigger: (w, b, p) => (b.state === 'wreck' ? w.lieBroken(b) : w.updateRigger(b, p)),
  panel: (w, b, p) => w.updatePanel(b, p),
  core: (w, b, p) => w.updateCore(b, p),
  plate: (w, b) => w.updatePlate(b),
};

// The barrier: ticks between one enemy ringing on it and the same one doing it
// again, pixels a tick that count as jumping from place to place and not as
// moving, and how fast something that came down on it is eased off.
const PANE_RING = 20, PANE_LEAP = 24, PANE_EASE = 2;
const PANE_BEAR = 1.5; // and how fast a bear has to be going to break it, of the 2.45 it charges at
// What can be broken but is nobody: not counted among the enemies destroyed.
const NOT_ENEMIES = new Set(['plate', 'panel', 'cabinet', 'beam', 'node', 'membrane', 'nodule']);
const UNSLEEPING = new Set(['turret', 'buggy', 'core', 'polyp']); // never noticing anyone, they stay `idle` while they shoot (calm)
// The kinds that wait to notice the party and come in numbers: hitting one
// sets every other one of its kind on the screen on the party (damageHunter).
const GROUPED = new Set([...Object.keys(RUNNERS), 'insect', 'drone', 'toaster', 'roller', 'robot', 'crazed', 'popper', 'soldier', 'carrier', 'scout', 'blade', 'sibling', 'builder', 'fabricator', 'rigger']);

// A Protomac blade's steel from the hand at (hx, hy), at angle `a`. The
// gate's cutscene draws it too (gatescene.js).
export function drawSteel(ctx, hx, hy, a) {
  const at = (i) => [Math.round(hx + Math.cos(a) * i), Math.round(hy + Math.sin(a) * i)];
  ctx.fillStyle = '#16121f';
  for (let i = 0; i <= BLADE_LENGTH; i++) { const [x, y] = at(i); ctx.fillRect(x - 1, y - 1, 3, 3); }
  for (let i = 0; i <= BLADE_LENGTH; i++) {
    const [x, y] = at(i);
    ctx.fillStyle = i < 2 ? '#4a3a2a' : i === 2 ? '#8a8a6a' : i % 4 === 0 ? '#ffffff' : '#c8ccd6';
    ctx.fillRect(x, y, 1, 1);
  }
}

export class World {
  // `sprites` has an image, by name, for each kind of enemy that is not drawn
  // in code (or for the `sprite` it is drawn as), and for debris, cover,
  // squishy and walterCall.
  constructor(level, sprites) {
    this.level = level;
    this.sprites = sprites;
    this.debris = [];
    this.shots = [];
    this.cells = [];     // loose power cells behind laser walls: { x, y, w, h, wall, state } (see updateCells)
    this.shells = [];    // the buggy's shells on their way: { x, y, t, from, radius, damage, fall, whistle, boom }
    this.sparks = [];
    this.withering = []; // hunters drained as they died, mid-collapse: { x, y, facing, t }
    this.motes = [];     // what is drained out of the dead, on its way to whoever is on screen
    this.crystals = [];  // dropped crystal waiting to be picked up: { x, y, vx, vy, t, medical }
    this.crystalFound = 0; // vials picked up and not yet counted; the game takes them from here
    this.tick = 0;
    this.beasts = [];    // every enemy, and what else can be broken (NOT_ENEMIES)
    this.rousedPacks = new Set(); // packs that have gone for the party (see rousePacks)
    this.rats = { shy: 0, out: 0, climb: 0, count: 0, passed: new Set() }; // the ticks until which they are scared, none comes out, and none climbs onto a train from the track; how many have come out; and the cars the party has got half way along (leadRats)
    this.toppled = null; // an office's cabinet, once it has been knocked over: { x, floor, way, t }
    this.medicalFound = 0; // of the crystal picked up this tick, how much was healing crystal from a cabinet
    this.cache = null;   // a crystal cache, if the level has one: { x, y, vials, open }
    this.golem = null;   // Squishy, while Burke is on screen
    this.rescue = level.rescue ? { ...level.rescue, done: false } : null; // someone to find
    this.rescued = null; // set to who was just found; the game takes it from here
    this.terminalUsed = false; // the level's terminal was touched; the game takes it from here
    this.kneeler = null; // the last of the Epsilon, on his knees (see kneel); the game takes it from here
    this.drips = [];     // acid on the roof and in the air, inside the worm: { x, y, vx, vy, t, spray }
    this.polypWait = level.polyps ? level.polyps.every : 0;
    this.dripWait = level.drips ? level.drips.every : 0;
    this.opened = false; // inside the worm: every membrane has burst and every knot is open
    this.knotsOpen = []; // which of the knots are open
    // Walter's (see WALTER): his rings of anti-crystal, the flashfire he
    // calls onto the roof, and its rolling waves; and his end, once it has
    // begun (FINALE): { walter, t }. The game takes it from there.
    this.rings = [];     // { x, r, speed, reach, h, hit }
    this.flames = [];    // his flashfire: { x, dir, t, warn, on, w, speed }
    this.waves = [];     // { x, dir, speed, h, wait }
    this.cinders = [];   // what is left of him: { x, y, vx, vy, life }
    this.finale = null;
    this.loftRest = LOFT.first; // ticks until a carrier can lift someone
    this.letFall = null; // the carrier who has just let go of whoever is on screen, until they land (updateFall)
    this.conduits = level.conduits.map((c) => ({ ...c, state: 'quiet', t: 0 })); // quiet | fuse | spent (CONDUIT)
    this.bolts = [];     // builders' bolts and fabricators' shocks, for the moment they show: { x0, y0, x1, y1, t }
    this.hatches = [];   // access panels done with, standing open: { x, y, roof }
    this.beams = [];     // Genesis's beams: { a, turn, t, warn, ticks }
    this.live = null;    // and its floor: { t }, warning and then live
    this.coreDown = 0;   // ticks since Genesis was beaten; the game takes it from there (main.js, "the chamber")
    this.freeDown = 0;   // ticks since FREE was beaten; the game takes it from there (main.js, "the buried lab")
    for (const s of level.beastSpots) {
      this.addBeast(s.kind, s.x, s.y, s.pack, s.swarm);
      const b = this.beasts[this.beasts.length - 1];
      if (s.hp) b.hp = b.maxHp = s.hp; // a membrane: each its own toughness
      if (s.knot !== undefined) b.knot = s.knot;
      if (s.wall !== undefined) b.wall = s.wall; // what it holds up (level.walls)
      if (s.lean) b.lean = s.lean;
      if (s.closer) b.closer = s.closer; // a scout who stands this much nearer than the rest, so as not to be on the same spot
      if (s.kind === 'free') Object.assign(b, { state: 'wait', phased: true }); // until the game wakes him
      if (s.brood) Object.assign(b, { brood: [...s.brood], delay: s.delay }); // an access panel
      if (s.roof) Object.assign(b, { roof: true, w: 24, h: 10, y: s.y }); // a duct in the ceiling
      if (s.inside) Object.assign(b, { inside: true, middle: s.middle }); // behind a window: not there to be seen or hit until it comes out (RATS)
      if (s.hangs) b.hold = { x: 0, y: 1 }; // on the ceiling (the others in the lab: updateSibling)
      if (s.sprite) b.sprite = s.sprite; // drawn as something else (the grav bike at the port)
    }
    // A red drone in place of one drone of a swarm, now and then (SEEKER).
    const swarms = new Map();
    for (const b of this.beasts) if (b.kind === 'drone' && b.pack) swarms.set(b.pack, [...(swarms.get(b.pack) || []), b]);
    for (const swarm of swarms.values()) {
      if (!level.seekers && Math.random() >= SEEKER.chance) continue;
      const b = swarm[swarm.length - 1];
      b.seeker = true;
      b.sprite = 'seeker';
    }
    // In the tower, the floor each starts on, which it keeps (see inSight).
    if (level.floorOf) for (const b of this.beasts) b.floor = level.floorOf(b.y + b.h);
    // A nodule in the worm holds a vial of crystal, or acid.
    for (const b of this.beasts) if (b.kind === 'nodule') b.crystal = Math.random() < WORM.nodule.crystalChance * difficulty.crystal;
    // Some of the Epsilon carry crystal: which of them is chance, how many is not.
    const robes = this.beasts.filter((b) => EPSILON[b.kind]);
    const carrying = Math.min(robes.length, EPSILON_CRYSTAL[0] + Math.floor(Math.random() * (EPSILON_CRYSTAL[1] - EPSILON_CRYSTAL[0] + 1)));
    for (let i = robes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [robes[i], robes[j]] = [robes[j], robes[i]];
    }
    for (const b of robes.slice(0, carrying)) b.crystal = true;
    for (const s of level.cellSpots) this.cells.push({ ...s, w: 8, h: 12, state: 'rest' });
    if (level.cacheSpot) this.cache = { ...level.cacheSpot, vials: level.cacheSpot.vials + difficulty.cache, open: false };
    for (const s of level.debrisSpots) this.addDebris(s.x, s.y, { variant: s.variant });
    for (const s of level.hunterSpots) this.addHunter(s.x, s.y, s.facing, s.cover);
  }

  // Which of the enemies here have been killed before: `looted`, a list of
  // their places in `beasts`, which is added to as more are. Each of them
  // can have a vial of crystal only the first time, so going in and out of
  // somewhere for its first few enemies brings nothing (Doug, 2026-12-26).
  loot(looted) {
    this.looted = looted;
    for (const [i, b] of this.beasts.entries()) {
      if (b.kind !== 'hunter' && b.kind !== 'nodule' && !PROTOMAC[b.kind] && !EPSILON[b.kind]) continue;
      b.rolls = i;
      if (looted.includes(i)) b.crystal = false;
    }
  }

  addDebris(x, y, { variant = 0, cover = false } = {}) {
    const size = cover ? 14 : 8;
    const d = {
      x, y, vx: 0, vy: 0, w: size, h: size, variant, cover,
      state: 'rest', // rest | loose | held
    };
    this.debris.push(d);
    return d;
  }

  // `x`, `y` is the top-left of the hunter's body. With `cover`, a barricade
  // is stood up between the hunter and whatever they are facing.
  addHunter(x, y, facing, cover) {
    this.beasts.push({
      kind: 'hunter', x, y, vx: 0, vy: 0, w: HUNTER_W, h: HUNTER_H, facing,
      hp: HUNTER_HP, maxHp: HUNTER_HP, armour: HUNTER_ARMOUR,
      state: 'idle', // idle | aim | cool
      timer: 0, flash: 0, hurtFlash: 0, aimAt: null,
      crystal: Math.random() < (this.level.crystalChance ?? CRYSTAL_CHANCE) * difficulty.crystal, // carrying a vial (more often on easy: difficulty.js)
    });
    if (cover) {
      const cx = facing > 0 ? x + HUNTER_W + 8 : x - 8 - 14;
      this.addDebris(cx, y + HUNTER_H - 14, { cover: true });
    }
  }

  // `x`, `y` is where its feet are (a bear) or where it hovers (an insect).
  // `pack` names the pack it belongs to, if it runs with one (see rousePacks).
  // `swarm` names a looser group: its members wait and notice the party each
  // for themselves, but hurting any one of them sets all of them on the party.
  // (Shamblers and the others in the lab come all at once as soon as one
  // notices: updateRunner, updateSibling.)
  addBeast(kind, x, y, pack = null, swarm = null) {
    const common = { kind, pack, swarm, vx: 0, vy: 0, facing: -1, armour: 0, hurtFlash: 0, state: 'idle', timer: Math.floor(Math.random() * 60) };
    const r = RUNNERS[kind];
    if (r) {
      const speed = r.speed * (1 + (Math.random() * 2 - 1) * r.spread);
      this.beasts.push({ ...common, x, y: y - r.h, w: r.w, h: r.h, hp: r.hp, maxHp: r.hp, speed, onGround: false, stride: 0 });
    } else if (specOf(kind)) {
      const m = specOf(kind);
      this.beasts.push({ ...common, x, y: y - m.h, w: m.w, h: m.h, pad: m.pad || 0, hp: m.hp, maxHp: m.hp, armour: m.armour, onGround: false, stride: 0, timer: 0 });
      // A gun starts some way into its wait, so that a row of them is out of step.
      if (m.burst) Object.assign(this.beasts[this.beasts.length - 1], { gunTimer: Math.floor(Math.random() * m.every), burstLeft: 0, telling: false, shieldDown: 0 });
      if (m.shield && !m.burst) this.beasts[this.beasts.length - 1].shieldDown = 0; // a field, and no gun to go with it (Gan)
      if (m.cloak) this.beasts[this.beasts.length - 1].seen = m.cloak * 2; // in plain sight to begin with
      if (m.jetEvery) Object.assign(this.beasts[this.beasts.length - 1], { jet: 0, jetWait: Math.floor(m.jetEvery * (0.4 + Math.random())), stuck: 0 });
      if (m.shellEvery) this.beasts[this.beasts.length - 1].shellTimer = m.shellFirst;
      if (PROTOMAC[kind]) this.beasts[this.beasts.length - 1].crystal = Math.random() < (this.level.crystalChance ?? CRYSTAL_CHANCE) * difficulty.crystal; // as the snipers do
    } else if (kind === 'drone') {
      const slot = this.beasts.filter((b) => b.kind === 'drone' && b.pack === pack).length; // its place in the swarm
      this.beasts.push({ ...common, x, y, w: DRONE_W, h: DRONE_H, pad: DRONE_HIT_PAD, hp: DRONE_HP, maxHp: DRONE_HP, slot, timer: Math.floor(Math.random() * DRONE_FIRE_EVERY) });
    } else this.beasts.push({ ...common, x, y, w: INSECT_W, h: INSECT_H, pad: INSECT_HIT_PAD, hp: INSECT_HP, maxHp: INSECT_HP, phase: Math.random() * 6 });
  }

  // Everything the party can hurt.
  targets() {
    return this.beasts.filter((b) => b.kind !== 'panel' && b.kind !== 'plate' && !b.inside); // not an access panel, nor Genesis's armour, nor a rat still in its train
  }

  // How many Protomac are left, snipers and blades: some areas cannot be
  // left, and some people cannot be reached, until there are none.
  huntersLeft() {
    return this.beasts.filter((b) => b.kind === 'hunter' || PROTOMAC[b.kind]).length;
  }

  // How many are left that keep a way shut or someone pinned down: Protomac
  // hunters and the Epsilon (the jail in their encampment). Animals and
  // machines do not count.
  foesLeft() {
    return this.huntersLeft() + this.epsilonLeft();
  }

  // The enemy whose health is shown along the bottom of the screen, if
  // there is one still fighting (Gan, Walter, FREE or Genesis, a membrane in
  // the worm, or a support beam of a launch tower).
  boss() {
    // A membrane only once it is in sight: the nearest still whole. A
    // support beam the same, the nearest to whoever is on screen.
    return this.beasts.find((b) => (b.kind === 'gan' && !b.kneeling) || (b.kind === 'walter' && !this.finale)
      || (b.kind === 'free' && b.state !== 'wait' && !b.kneeling) || (b.kind === 'core' && !b.kneeling)
      || (b.kind === 'membrane' && b === this.nextMembrane() && this.view && b.x < this.view.x + this.view.w)
      || (b.kind === 'beam' && b === this.nearestOf(b.kind) && this.onScreen(b))) || null;
  }

  // The one of a kind nearest to whoever is on screen.
  nearestOf(kind) {
    const px = this.player ? this.player.x : 0;
    let best = null;
    for (const b of this.beasts) if (b.kind === kind && (!best || Math.abs(b.x - px) < Math.abs(best.x - px))) best = b;
    return best;
  }

  // How many of a kind are left (the support beams round a launch tower).
  left(kind) {
    return this.beasts.filter((b) => b.kind === kind).length;
  }

  // The nearest membrane still whole, in the worm.
  nextMembrane() {
    let best = null;
    for (const b of this.beasts) if (b.kind === 'membrane' && (!best || b.x < best.x)) best = b;
    return best;
  }

  // How many of the Epsilon are still fighting.
  epsilonLeft() {
    return this.beasts.filter((b) => EPSILON[b.kind] && !b.kneeling).length;
  }

  // The last of the Epsilon does not die (where the level says so): he
  // falls to his knees where he is, and nothing more can be done to him
  // here. Whatever was in the air on its way to the party is gone, and if
  // he carried crystal the party has it already, or in the street it is on
  // the ground (`lastTalks`). The game takes it from there
  // (main.js, "the last of the Epsilon").
  kneel(b) {
    b.hp = 1;
    b.kneeling = true;
    b.crystal = false;
    b.grip = null;
    b.telling = false;
    b.burstLeft = 0;
    b.state = 'kneel';
    this.shots = this.shots.filter((s) => !s.hostile);
    this.kneeler = b;
    this.kneltAt = this.tick;
  }

  // Whether a rectangle overlaps what can be hit of a target: its body, plus
  // its `pad` if it has one (insects do).
  hits(t, x, y, w, h) {
    if (t.phased === true) return false; // FREE, not all there: it goes through him
    const p = t.pad || 0, r = RUNNERS[t.kind];
    const up = r && r.back ? (!t.onGround && t.vy < 0 ? r.rear : r.back) : p; // the bear is drawn taller than its box
    return t.x - p < x + w && t.x + t.w + p > x && t.y - up < y + h && t.y + t.h + p > y;
  }

  // ---- queries and effects used by the player's attacks --------------------

  // Something Jasper can take hold of within `range` pixels of a point: a
  // piece of debris, or an enemy made of metal (MAGNETIC), that he does not
  // have already. Barricades count: he can pull a hunter's cover away.
  // With `aim` (the point under the mouse) it is the one nearest the
  // mouse. Without, it is the nearest, and anything in front (see
  // `facing`) is preferred over anything behind.
  nearestGrabbable(x, y, range, facing = 0, aim = null) {
    let best = null, bestScore = Infinity;
    for (const d of [...this.debris, ...this.beasts, ...(this.level.metal || [])]) {
      if (d.kind ? !MAGNETIC[d.kind] || d.state === 'wreck' || d.grip || d.thrown || d.hp <= 0 : d.state === 'held') continue;
      const dx = d.x + d.w / 2 - x;
      const dist = Math.hypot(dx, d.y + d.h / 2 - y);
      if (dist >= range) continue;
      const score = aim
        ? Math.hypot(d.x + d.w / 2 - aim.x, d.y + d.h / 2 - aim.y)
        : dist + (facing && Math.sign(dx) === -facing ? range : 0);
      if (score < bestScore) { best = d; bestScore = score; }
    }
    return best;
  }

  // Jasper takes hold of something `nearestGrabbable` found.
  grab(o) {
    if (!o.kind) {
      o.state = 'held';
      o.vx = o.vy = 0;
      return;
    }
    if (MAGNETIC[o.kind].heavy) o.grip = 'dragged';
    else if (MAGNETIC[o.kind].fixed) {
      o.grip = 'pinned';
      o.telling = false; // whatever burst it was about to fire, or was firing, is off
      o.burstLeft = 0;
    } else {
      o.grip = 'held';
      o.vx = o.vy = 0;
    }
    o.state = 'chase'; // whatever it was in the middle of, it is not doing it now
  }

  // What he has hold of cannot be lifted: it is too heavy and is dragged,
  // or it is bolted down and only held still. Either way there is nothing to throw.
  heavy(o) {
    return o.grip === 'dragged' || o.grip === 'pinned';
  }

  // Something with weight to it (Atlas; `heft`, main.js) hangs in his grip
  // from a point, middle `x` and top `y`: hauled toward it bit by bit, past it, and back.
  swing(o, x, y) {
    const { pull, sway } = o.heft;
    o.vx = (o.vx + (x - o.w / 2 - o.x) * pull) * sway;
    o.vy = (o.vy + (y - o.y) * pull) * sway;
    if (this.level.rectHitsSolid(o.x + o.vx, o.y, o.w, o.h)) o.vx *= -0.25; else o.x += o.vx;
    if (this.level.rectHitsSolid(o.x, o.y + o.vy, o.w, o.h)) o.vy = 0; else o.y += o.vy;
  }

  // He is dragging `o` toward `x`. Called every tick that he is.
  pull(o, x) {
    o.pullTo = x;
  }

  // A melee hit on everything overlapping a rectangle: debris is knocked away
  // and hunters take `damage`. `already` is a Set used to hit each thing only
  // once per swing. `source` is what damageHunter is told did it: 'honed'
  // for Atlas's sword once the crystal is in it. With `from`, points it is
  // struck from, nothing behind a solid wall from all of them is hit.
  strike(x, y, w, h, vx, vy, damage, already, source = 'melee', from = null) {
    const walled = (o) => from && !from.some((p) => this.bladeReaches(p, o, y, y + h));
    const overlaps = (o) => o.x < x + w && o.x + o.w > x && o.y < y + h && o.y + o.h > y;
    this.struckFrom = { x: x + w / 2, y: y + h / 2 }; // for Genesis's plates
    for (const c of this.cells) if (this.cellReached(c, x, y, w, h)) this.knockCell(c);
    const vine = this.vineAt(x, y, w, h);
    if (vine) this.cutVine(vine, x + w / 2, y + h / 2);
    for (const d of this.debris) {
      if (d.state === 'held' || already.has(d) || !overlaps(d) || walled(d)) continue;
      already.add(d);
      const heft = d.cover ? 0.7 : 1;
      d.vx = vx * heft;
      d.vy = vy * heft;
      d.state = 'loose';
      this.spark(d.x + d.w / 2, d.y + d.h / 2, '#ffffff', 4);
    }
    for (const hunter of this.targets()) {
      if (already.has(hunter) || !this.hits(hunter, x, y, w, h) || walled(hunter)) continue;
      already.add(hunter);
      if (this.damageHunter(hunter, damage, false, source) > 0) this.knock(hunter, vx, vy);
    }
  }

  // Whether there is a way with nothing solid in it from `p` to some part of
  // `o` between the heights `y0` and `y1`: its near side, high, middle or
  // low. A laser wall is solid to this, and a grating is not. What is part
  // of a wall itself (a duct in the ceiling) can always be hit.
  bladeReaches(p, o, y0, y1) {
    const l = this.level;
    if (l.rectHitsSolid(o.x, o.y, o.w, o.h)) return true;
    const x = Math.max(o.x + 1, Math.min(o.x + o.w - 1, p.x));
    const top = Math.max(o.y + 1, y0), low = Math.min(o.y + o.h - 1, y1);
    return [top, (top + low) / 2, low].some((y) => {
      const n = Math.ceil(Math.hypot(x - p.x, y - p.y) / 2);
      for (let i = 0; i <= n; i++) {
        const k = n ? i / n : 0;
        if (l.solidAt(Math.floor((p.x + (x - p.x) * k) / TILE), Math.floor((p.y + (y - p.y) * k) / TILE))) return false;
      }
      return true;
    });
  }

  // The force punch (crystal.js): a blast over a box in front of whoever
  // threw it, toward `dir`. It is a melee hit that throws harder, and what
  // it throws is a missile until it lands: it hurts whatever it comes down
  // on, and itself (see updateThrown). What cannot be knocked off its feet
  // is only hurt.
  punch(x, y, w, h, dir) {
    const hit = new Set();
    this.strike(x, y, w, h, dir * PUNCH_VX, PUNCH_VY, POWERS.punch.damage, hit);
    for (const b of hit) {
      if (b.thrown !== 'tumbling') continue;
      b.thrown = 'flying';
      b.launched = POWERS.punch.hits; // what it does to what it lands on
    }
    // The blast itself: a fan of light going out from the hand.
    const ox = dir > 0 ? x : x + w, oy = y + h / 2;
    for (let i = 0; i < 9; i++) {
      const a = (Math.random() - 0.5) * 1.4, speed = 2 + Math.random() * 3;
      this.sparks.push({ x: ox, y: oy + (Math.random() - 0.5) * 10, vx: dir * Math.cos(a) * speed, vy: Math.sin(a) * speed, life: 7 + Math.floor(Math.random() * 6), color: i % 3 ? '#7ae8ff' : '#ffffff' });
    }
  }

  // A melee hit that got through throws what it hit: off its feet and away,
  // with no say in the matter until it lands (see updateThrown). Hit again
  // in the air, it is thrown again, so a well-timed blade keeps a bear off.
  // Invented for the game. Not everything goes: hunters stand their ground,
  // fliers are not on the ground to begin with, a tower's gun and the buggy
  // are too much to move, and so is anything Jasper has hold of. The big
  // robot is only shoved back a little, and carries on with what it was doing.
  knock(b, vx, vy) {
    if (b.hp <= 0 || b.grip === 'held' || b.grip === 'pinned' || b.state === 'wreck') return;
    if (b.jet > 0) { b.vx = vx; b.vy = vy; return; } // on his jet he is shoved, and flies back
    if (b.kind === 'gan') { b.vx = vx * KNOCK_HEAVY; b.vy = vy * KNOCK_HEAVY; return; } // and Gan, who is always flying, though less
    if (b.kind === 'robot') { b.vx = vx * KNOCK_HEAVY; return; }
    if (!RUNNERS[b.kind] && !KNOCKED_MACHINES.has(b.kind)) return;
    b.vx = vx * KNOCK_X;
    b.vy = vy * KNOCK_Y;
    b.thrown = 'tumbling'; // cutting short a throw, if it was flying
    b.grip = null;         // out of a drag
    b.telling = false;     // a soldier's burst is off
    b.burstLeft = 0;
  }

  // An enemy gets back `amount` of its health, or as much as it has lost.
  mend(b, amount) {
    const got = Math.min(amount, b.maxHp - b.hp);
    numbers.heal(b, got);
    b.hp += got;
  }

  // One more enemy destroyed, for the report after the ending (tally.js),
  // once each. Not one that blew itself up or slunk away, which never comes
  // here, nor what is only scenery. A boss who is beaten and lives counts.
  count(b) {
    if (b.counted || NOT_ENEMIES.has(b.kind)) return;
    b.counted = true;
    tally.destroyed++;
  }

  // Returns the damage that got through. `source` is what did it: a shot's
  // kind, 'melee', 'debris' and so on, or nothing for a conduit going off,
  // which is not the party's doing.
  damageHunter(hunter, damage, ignoresArmour, source = null) {
    if (hunter.kind === 'core' && (source === 'melee' || source === 'honed') && this.struckFrom && this.plateTowards(hunter, this.struckFrom)) {
      // A blow lands on whichever plate is between it and the core.
      const a = Math.atan2(this.struckFrom.y - (hunter.y + 16), this.struckFrom.x - (hunter.x + 16));
      this.spark(hunter.x + 16 + Math.cos(a) * CORE.plateR, hunter.y + 16 + Math.sin(a) * CORE.plateR, '#ffffff', 5);
      sfx.play('field');
      numbers.hurt(this.plateTowards(hunter, this.struckFrom), 0);
      return 0;
    }
    if (hunter.kind === 'plate' || hunter.kind === 'panel') return 0; // nothing hurts them
    if (hunter.kind === 'cabinet') { if (hunter.hp > 0) this.topple(hunter); return damage; }
    if (hunter.kneeling || hunter.phased) return 0; // he is beaten (see kneel, freeFalls), or not all there
    // Everything that comes here, but for a conduit going off, is the
    // party's doing: in a rage it hits harder (not what the reflect crystal
    // sent back: that is the same as it was), and Atlas's sword half as hard
    // again once it is honed. The two add (crystal.js, combine).
    const raging = source && this.player && this.player.rage > 0 && source !== 'reflect' && source !== 'cut'; // a cut vine's damage is fixed
    damage *= combine(raging ? POWERS.rage.damage : 1, source === 'honed' ? HONED.damage : 1);
    if (hunter.kind === 'walter' && this.finale) return 0;
    const cx = hunter.x + hunter.w / 2, cy = hunter.y + hunter.h / 2;
    const field = hunter.kind && specOf(hunter.kind) && specOf(hunter.kind).shield;
    if (field && hunter.shieldDown === 0) {
      // The force field takes it, whatever it was, and goes down.
      hunter.shieldDown = field;
      hunter.fieldFlash = FIELD_FLASH;
      if (hunter.state === 'idle') this.rouse(hunter);
      this.spark(cx, cy, '#7ae8ff', 10);
      this.spark(cx, cy, '#ffffff', 4);
      sfx.play('zap');
      numbers.hurt(hunter, 0);
      return 0;
    }
    if (hunter.state === 'raise' || hunter.state === 'loft') this.endLoft(hunter); // any hit at all breaks a carrier's hold
    let dealt = ignoresArmour ? damage : Math.max(0, damage - hunter.armour);
    if (hunter.kind === 'walter') hunter.sore = (hunter.sore || 0) + dealt; // for what it was worth, field or no field
    // Walter's field, while it is up, lets only a part of any hit through.
    if (hunter.kind === 'walter' && dealt > 0 && !WALTER_OPEN.has(hunter.state)) {
      dealt *= WALTER.field;
      hunter.fieldHit = FIELD_FLASH;
      this.spark(cx, cy, '#ff8a7a', 3);
      sfx.play('field');
    }
    if (hunter.kind === 'free') dealt = Math.min(dealt, FREE.cap - (hunter.came - hunter.hp)); // on his way out already
    if (dealt <= 0) {
      this.spark(cx, cy, '#9aa0b0', 2); // glanced off the battle suit
      numbers.hurt(hunter, 0);
      return 0;
    }
    numbers.hurt(hunter, Math.min(dealt, Math.max(0, hunter.hp))); // no more than it had left, which is nothing if something else has just killed it
    hunter.hp -= dealt;
    hunter.hurtFlash = 5;
    if (hunter.hp <= 0 && !(specOf(hunter.kind)?.falls && hunter.state !== 'wreck')) this.count(hunter); // an assembler only once it is broken for good
    if (hunter.kind === 'free' && hunter.hp <= 0) { this.freeFalls(hunter); return dealt; }
    if (hunter.kind === 'core' && hunter.hp <= 0) { this.coreFalls(hunter); return dealt; }
    if (hunter.kind === 'walter') {
      // Hit, he lets go of the blood he was taking. And he does not die of it (FINALE).
      if (hunter.state === 'drain') this.walterThrows(hunter);
      if (hunter.hp <= 0) { hunter.hp = 1; this.beginFinale(hunter); return dealt; }
    }
    // An animal that is hurt comes for the party, however far off it was hit
    // from: there is no picking one off from out of its sight. A hunter
    // stays where it lies.
    if (hunter.kind !== 'hunter' && hunter.state === 'idle') this.rouse(hunter);
    // And so does the rest of its swarm, even if the hit killed it outright.
    if (hunter.swarm) {
      for (const b of this.beasts) if (b.swarm === hunter.swarm && b.state === 'idle') this.rouse(b);
    }
    // And every other one of its kind on the screen: hitting one of a group
    // sets all of them on the party (Doug, 2026-12-20).
    if (GROUPED.has(hunter.kind) && this.view) {
      for (const b of this.beasts) {
        if (b !== hunter && b.kind === hunter.kind && b.state === 'idle' && !b.inside && b.hp > 0 && this.onScreen(b) && this.inSight(b)) this.rouse(b);
      }
    }
    this.spark(cx, cy, '#ff7a5a', 3);
    // A kill by the party, with the sapping crystal worn, drains the body.
    // (An assembler only the once, however often it is broken and mended.)
    if (hunter.hp <= 0 && source && !hunter.drained && this.player && this.player.wears('sapping') && this.drains(hunter)) this.wither(hunter);
    else if (hunter.hp <= 0) this.spark(cx, cy, '#ffd9a0', 14);
    return dealt;
  }

  // Whether a kill gives the sapping crystal's wearer anything: the tougher
  // it was, the likelier (POWERS.sapping.sure). Rolled once to an enemy.
  drains(hunter) {
    hunter.drained = true;
    return Math.random() < hunter.maxHp / POWERS.sapping.sure;
  }

  // The sapping death: the body stays where it fell and collapses, and motes
  // rise out of it. One of them carries the healing.
  wither(hunter) {
    // Only hunters have the collapsing body; an animal just gives up its motes.
    if (hunter.kind === 'hunter') this.withering.push({ x: hunter.x, y: hunter.y, facing: hunter.facing, t: 0 });
    for (let i = 0; i < DRAIN_MOTES; i++) {
      this.motes.push({
        x: hunter.x + Math.random() * hunter.w, y: hunter.y + Math.random() * hunter.h,
        vx: (Math.random() - 0.5) * 2.4, vy: -0.6 - Math.random() * 1.6,
        age: -i * 3,          // they leave the body a few ticks apart
        heals: i === 0,
      });
    }
  }

  addShot(shot) {
    this.shots.push(shot);
  }

  spark(x, y, color, count = 3) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2, speed = 0.4 + Math.random() * 1.4;
      this.sparks.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 0.5,
        life: 8 + Math.floor(Math.random() * 8), color,
      });
    }
  }

  // True if nothing solid lies on the straight line between two points.
  // Only level tiles block sight; barricades do not, because the hunter
  // behind one shoots over it.
  lineOfSight(x0, y0, x1, y1) {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.ceil(dist / 4);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
      if (this.level.solidAt(Math.floor(x / TILE), Math.floor(y / TILE), true)) return false;
    }
    return true;
  }

  // ---- simulation ---------------------------------------------------------

  // `view` is what of the level is on screen, { x, y, w, h }, if the game said.
  update(player, view = null) {
    this.tick++;
    this.player = player; // kept for what is not passed it
    this.view = view;
    this.updateFall(player);
    player.lofted = null; // a carrier lifting them sets it again (updateLoft)
    if (this.loftRest > 0) this.loftRest--;
    player.reeled = null; // a plant thing reeling them in sets it again (whip)
    const level = this.level;

    for (const d of this.debris) if (d.state === 'loose') this.updateDebris(d);
    this.debris = this.debris.filter((d) => d.y < level.pixelHeight + 40);

    this.springAmbush(player);
    this.rousePacks(view);
    this.leadRats(player);
    for (const b of this.beasts) {
      if (b.hurtFlash > 0) b.hurtFlash--;
      if (b.shieldDown > 0) b.shieldDown--;
      if (b.fieldFlash > 0) b.fieldFlash--;
      const pane = player.barrierRect(), was = pane && { x: b.x, y: b.y, hold: b.hold, way: b.way, speed: Math.abs(b.vx) };
      this.shutOut = pane && this.solidToPane(b) && this.pastMiddle(b, pane) ? b : null;
      if (b.thrown) this.updateThrown(b);
      else if (b.grip) this.updateGripped(b);
      else if (b.kneeling) { b.vx *= 0.8; this.moveBeast(b); }
      else BEHAVIOUR[b.kind](this, b, player);
      if (this.shutOut) this.holdBack(b, was, pane);
      this.shutOut = null;
      if (b.hp <= 0 && b.state !== 'wreck' && specOf(b.kind) && specOf(b.kind).falls) this.breakDown(b);
      if (b.y > level.pixelHeight + 40) { b.hp = 0; this.count(b); } // fell out of the world
      // The dead drop whatever crystal they carried. Where the last of the
      // Epsilon kneels, he drops none: the fade comes before anyone could get
      // to it, so what he had is the party's at once (Doug, 2026-12-23). Not
      // where the party goes up to him to end it (`lastTalks`): there is time.
      if (b.hp <= 0 && b.rolls !== undefined && this.looted && !this.looted.includes(b.rolls)) this.looted.push(b.rolls);
      const lastRobe = b.hp <= 0 && b.crystal && level.lastKneels && !level.lastTalks && EPSILON[b.kind] && this.beasts.every((o) => !EPSILON[o.kind] || o.hp <= 0);
      if (lastRobe) this.crystalFound++;
      else if (b.hp <= 0 && b.crystal) this.crystals.push({ x: b.x + b.w / 2 - CRYSTAL_W / 2, y: b.y, vy: -2.2, t: 0 });
      else if (b.hp <= 0 && b.kind === 'nodule') this.acidSpray(b.x + b.w / 2, b.y + b.h / 2);
      if (b.hp <= 0 && b.kind === 'rat') this.scatterRats();
      if (b.hp <= 0 && WORM[b.kind] && !b.sank) this.burstFlesh(b);
      if (b.hp <= 0 && PORT[b.kind]) this.portThingGone(b);
      if (b.hp <= 0 && b.kind === 'buggy') {
        // The buggy goes up properly.
        for (let i = 0; i < 5; i++) {
          const ex = b.x + Math.random() * b.w, ey = b.y + Math.random() * b.h;
          this.spark(ex, ey, '#ffffff', 6);
          this.spark(ex, ey, '#ffb040', 12);
          this.spark(ex, ey, '#c8302a', 6);
        }
        sfx.play('pop');
      } else if (b.hp <= 0 && (b.kind === 'drone' || b.kind === 'turret' || MACHINES[b.kind] || ASSEMBLERS[b.kind])) {
        // A drone, a gun or a machine that is destroyed blows up. Only for show.
        const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
        this.spark(cx, cy, '#ffffff', 8);
        this.spark(cx, cy, '#ffb040', 14);
        this.spark(cx, cy, '#7ae8ff', 6);
        sfx.play('pop');
      }
    }
    if (level.lastKneels && !this.kneeler) {
      const robes = this.beasts.filter((b) => EPSILON[b.kind]);
      if (robes.length && robes.every((b) => b.hp <= 0)) this.kneel(robes[robes.length - 1]);
    }
    this.beasts = this.beasts.filter((b) => b.hp > 0 && !b.emptied);
    this.streamDrones(player, view);
    this.updateHazards(player);
    this.bolts = this.bolts.filter((l) => --l.t > 0);
    this.updateConduits(player);
    this.updateCoreThings(player);
    this.updateLasers(player);
    this.updateCells();
    this.updateWormGut(player, view);
    this.updateWalterThings(player);

    this.updateToppled();

    // A cache spills its crystal when touched.
    const cache = this.cache;
    if (cache && !cache.open && !player.dead
      && cache.x < player.x + player.w && cache.x + CACHE_W > player.x
      && cache.y < player.y + player.h && cache.y + CACHE_H > player.y) {
      cache.open = true;
      for (let i = 0; i < cache.vials; i++) {
        this.crystals.push({
          x: cache.x + CACHE_W / 2 - CRYSTAL_W / 2, y: cache.y - 2,
          vx: (i - (cache.vials - 1) / 2) * 0.9, vy: -3 - Math.random() * 1.5, t: -i * 2,
        });
      }
      this.spark(cache.x + CACHE_W / 2, cache.y, '#bfe0ff', 12);
    }

    // Dropped crystal falls to the ground and waits. Touching it picks it up.
    for (const c of this.crystals) {
      c.t++;
      c.vy = Math.min(MAX_FALL, c.vy + DEBRIS_GRAVITY);
      if (c.vx) {
        c.x += c.vx;
        if (level.rectHitsSolid(c.x, c.y, CRYSTAL_W, CRYSTAL_H)) { c.x -= c.vx; c.vx = 0; }
      }
      c.y += c.vy;
      const grate = c.vy > 0 ? level.landsOnGrate(c.x, CRYSTAL_W, c.y + CRYSTAL_H - c.vy, c.y + CRYSTAL_H) : -1;
      if (grate >= 0) { c.y = grate * TILE - CRYSTAL_H; c.vy = 0; c.vx = 0; }
      else if (c.vy > 0 && level.rectHitsSolid(c.x, c.y, CRYSTAL_W, CRYSTAL_H)) {
        c.y = Math.floor((Math.ceil(c.y + CRYSTAL_H) - 1) / TILE) * TILE - CRYSTAL_H;
        c.vy = 0;
        c.vx = 0;
      }
      const reach = 3; // a little generous
      if (c.t > 12 && !player.dead
        && c.x < player.x + player.w + reach && c.x + CRYSTAL_W > player.x - reach
        && c.y < player.y + player.h + reach && c.y + CRYSTAL_H > player.y - reach) {
        c.taken = true;
        this.crystalFound++;
        if (c.medical) this.medicalFound++;
        this.spark(c.x + CRYSTAL_W / 2, c.y + CRYSTAL_H / 2, '#e8f4ff', 8);
      }
    }
    this.crystals = this.crystals.filter((c) => !c.taken && c.y < level.pixelHeight + 40);

    this.updateGolem(player);
    if (this.freeDown > 0) this.freeDown++;
    if (this.coreDown > 0) this.coreDown++;

    // Touching the level's terminal.
    const term = level.terminal;
    if (term && !this.terminalUsed && !player.dead
      && player.x < term.x + TERMINAL_W && player.x + player.w > term.x && player.y < term.y && player.y + player.h > term.y - TERMINAL_H) {
      this.terminalUsed = true;
    }

    // Reaching someone who needs rescuing: touching them (or getting `near`),
    // or hopping over their head. Where there are Protomac or Epsilon
    // pinning them down (`needsClear`), those have to be dealt with first.
    const r = this.rescue;
    if (r && !r.done && !player.dead && (!r.needsClear || this.foesLeft() === 0)
      && player.x < r.x + 18 && player.x + player.w > r.x - (r.near || 2) && player.y < r.y && player.y + player.h > r.y - 56) {
      r.done = true;
      this.rescued = r.who;
      this.spark(r.x + 8, r.y - 16, '#e8f4ff', 12);
    }

    for (const s of this.shots) this.updateShot(s, player);
    this.shots = this.shots.filter((s) => s.life > 0);
    for (const s of this.shells) this.updateShell(s, player);
    this.shells = this.shells.filter((s) => s.t > 0 || s.boom > 0);

    for (const p of this.sparks) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.12;
      p.life--;
    }
    this.sparks = this.sparks.filter((p) => p.life > 0);

    for (const body of this.withering) body.t++;
    this.withering = this.withering.filter((body) => body.t < WITHER_TICKS);

    // Motes drift up out of the body, then home in on whoever is on screen,
    // faster the longer they have been going.
    const tx = player.x + player.w / 2, ty = player.y + 12;
    for (const m of this.motes) {
      if (++m.age < 0) continue;
      const dx = tx - m.x, dy = ty - m.y, dist = Math.hypot(dx, dy) || 1;
      const pull = Math.min(0.5, m.age / 60);
      m.vx = m.vx * 0.9 + (dx / dist) * pull * 4;
      m.vy = m.vy * 0.9 + (dy / dist) * pull * 4;
      m.x += m.vx;
      m.y += m.vy;
      if (dist < 7 || m.age > 240) {
        m.done = true;
        if (m.heals) player.absorb(POWERS.sapping.heal);
      }
    }
    this.motes = this.motes.filter((m) => !m.done);
  }

  // Alan's omnitool (player.js, throwWrench). It spins out the way it was
  // thrown for its `out` ticks, or until it hits a wall, then turns and
  // flies straight back to whoever is on screen, through anything in the
  // way, and is caught. It hurts each enemy it passes through, once on the
  // way out and once on the way back, and nothing stops it. Invented: the
  // omnitool is from Alan's notes, throwing it is not.
  updateWrench(s, player) {
    s.spin++;
    s.life--;
    if (!s.back) {
      s.x += s.vx;
      s.y += s.vy;
      if (--s.out <= 0 || this.level.solidAt(Math.floor(s.x / TILE), Math.floor(s.y / TILE), true)) {
        if (s.out > 0) this.spark(s.x, s.y, '#ffffff', 3); // it rang off a wall
        s.back = true;
        s.struck.clear();
      }
    } else {
      const tx = player.x + player.w / 2, ty = player.y + player.h / 2 - 4;
      const dx = tx - s.x, dy = ty - s.y, far = Math.hypot(dx, dy);
      if (far <= s.speed + 2 || player.dead) { s.life = 0; return; } // caught
      s.x += (dx / far) * s.speed * 1.1;
      s.y += (dy / far) * s.speed * 1.1;
    }
    if (!s.back && this.plateAt(s.x, s.y)) { this.ring(s.x, s.y); s.back = true; s.struck.clear(); }
    const vine = this.vineAt(s.x - 4, s.y - 4, 8, 8);
    if (vine) this.cutVine(vine, s.x, s.y);
    for (const t of this.targets()) {
      if (s.struck.has(t) || !this.hits(t, s.x - 4, s.y - 4, 8, 8)) continue;
      s.struck.add(t);
      this.damageHunter(t, s.damage, false, 'wrench');
      this.spark(s.x, s.y, '#e8f0ff', 4);
    }
  }

  updateShot(s, player) {
    if (s.kind === 'wrench') { this.updateWrench(s, player); return; }
    if (s.follows && s.follows.lead.life <= 0) {
      // The one it was following is gone: it is steered from here on.
      s.follows = null;
      const len = Math.hypot(s.vx, s.vy) || 1;
      s.vx *= s.speed / len;
      s.vy *= s.speed / len;
    }
    if (s.follows) {
      // The second of Michael's pair: along the way the first one went.
      const f = s.follows, p = f.lead.trail[Math.min(++f.at, f.lead.trail.length - 1)];
      f.dx *= 0.85;
      f.dy *= 0.85;
      s.vx = p.x + f.dx - s.x;
      s.vy = p.y + f.dy - s.y;
    } else if (s.guided && player.aimPoint) {
      // Michael's arrowhead turns toward the mouse, a little at a time.
      const want = Math.atan2(player.aimPoint.y - s.y, player.aimPoint.x - s.x);
      const now = Math.atan2(s.vy, s.vx);
      let turn = want - now;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn)); // the short way round
      const angle = now + Math.max(-s.turn, Math.min(s.turn, turn));
      s.vx = Math.cos(angle) * s.speed;
      s.vy = Math.sin(angle) * s.speed;
    }
    if (s.gravity) s.vy += s.gravity; // goo, lobbed
    if (s.kind === 'arrow' && this.tick % 2 === 0) {
      this.sparks.push({ x: s.x - s.vx * 2, y: s.y - s.vy * 2, vx: (Math.random() - 0.5) * 0.4, vy: -0.2, life: 10, color: Math.random() < 0.5 ? '#ff7a2a' : '#ffd060' });
    }
    s.x += s.vx;
    s.y += s.vy;
    s.life--;
    if (s.trail) s.trail.push({ x: s.x, y: s.y });
    const inside = (o) => s.x >= o.x && s.x < o.x + o.w && s.y >= o.y && s.y < o.y + o.h;

    if (this.level.solidAt(Math.floor(s.x / TILE), Math.floor(s.y / TILE), true)) {
      this.spark(s.x - s.vx, s.y - s.vy, s.color, 2);
      s.life = 0;
      return;
    }

    if (s.hostile) {
      // A barrier stops a shot that reaches it from in front: one that is in
      // it, or went through it this tick.
      const pane = player.barrierRect();
      if (pane && s.y >= pane.y && s.y < pane.y + pane.h) {
        const mid = pane.x + pane.w / 2, was = s.x - s.vx;
        if ((s.x >= pane.x && s.x < pane.x + pane.w) || (was - mid) * (s.x - mid) < 0) {
          this.spark(mid, s.y, '#7ae8ff', 5);
          this.spark(mid, s.y, '#ffffff', 2);
          sfx.play('zap');
          numbers.hurt(player, 0);
          s.life = 0;
          return;
        }
      }
      // Squishy soaks up whatever is fired at the party that reaches him
      // first. It does nothing to him. Not while he is still reassembling.
      const g = this.golem;
      if (g && g.state !== 'gone' && g.state !== 'summon' && inside(g)) {
        this.spark(s.x, s.y, '#b08a84', 4);
        g.soak = GOLEM_SOAK_FLASH;
        s.life = 0;
        return;
      }
      const struck = s.radius ? this.hits(player, s.x - s.radius, s.y - s.radius, s.radius * 2, s.radius * 2) : inside(player);
      if (struck && player.reflects(s)) {
        // The reflect crystal: it turns round and goes back the way it
        // came, the party's now, and can hit whoever fired it.
        s.vx = -s.vx;
        s.vy = -s.vy;
        s.hostile = false;
        s.reflected = true;
        s.guided = false;
        s.life = Math.max(s.life, ZAP_LIFE);
        this.spark(s.x, s.y, '#ffd040', 6);
        this.spark(s.x, s.y, '#ffffff', 3);
        return;
      }
      if (struck && player.hurt(s.damage, Math.sign(s.vx), s)) {
        this.spark(s.x, s.y, '#ff7a5a', 4);
        s.life = 0;
      }
      return;
    }

    for (const d of this.debris) {
      if (d.state === 'held' || !inside(d)) continue;
      if (d.cover) {
        // A barricade stops everything the party fires.
        this.spark(s.x, s.y, '#c2c8d6', 2);
        s.life = 0;
        return;
      }
      // Shot pellets knock small debris about. Malloc's needles pass through it.
      if (s.kind === 'pellet') {
        d.vx += s.vx * 0.45;
        d.vy = Math.min(d.vy, -1.6);
        d.state = 'loose';
        this.spark(s.x, s.y, s.color, 2);
        s.life = 0;
        return;
      }
    }

    const plate = this.plateAt(s.x, s.y) || this.plateAt(s.x - s.vx / 2, s.y - s.vy / 2);
    if (plate) {
      this.ring(s.x, s.y, plate);
      if (s.kind === 'arrow') this.arrowLanded = true;
      s.life = 0;
      return;
    }
    const vine = this.vineAt(s.x - 3, s.y - 3, 6, 6);
    if (vine) {
      this.cutVine(vine, s.x, s.y);
      if (s.kind === 'arrow') this.arrowLanded = true;
      s.life = 0;
      return;
    }

    for (const hunter of this.targets()) {
      if (!this.hits(hunter, s.x, s.y, 0, 0)) continue;
      if (s.kind === 'arrow') this.arrowLanded = true; // Michael has to wait before the next
      // Sent back by the reflect crystal, it goes through armour, though not a
      // force field: nearly everyone who shoots has armour enough to stop
      // their own shots outright (Doug, 2026-12-29).
      this.damageHunter(hunter, s.damage, !!s.ignoresArmour || !!s.reflected, s.reflected ? 'reflect' : s.kind);
      s.life = 0;
      return;
    }
  }

  updateDebris(d) {
    const level = this.level;
    d.vy = Math.min(MAX_FALL, d.vy + DEBRIS_GRAVITY);

    // Anything thrown hard enough hurts the hunter it lands on, and cuts a vine.
    if (Math.hypot(d.vx, d.vy) > DEBRIS_HURT_SPEED) {
      const vine = this.vineAt(d.x, d.y, d.w, d.h);
      if (vine) this.cutVine(vine, d.x + d.w / 2, d.y + d.h / 2);
      if (this.plateAt(d.x + d.w / 2, d.y + d.h / 2)) { this.ring(d.x + d.w / 2, d.y + d.h / 2); d.vx *= -0.3; d.vy = -2; }
      for (const hunter of this.targets()) {
        if (this.hits(hunter, d.x, d.y, d.w, d.h)) {
          this.damageHunter(hunter, d.cover ? COVER_DAMAGE : DEBRIS_DAMAGE, false, 'debris');
          d.vx *= -0.3;
          d.vy = -2;
          break;
        }
      }
      // Small debris bounces off a standing barricade, same as a shot would.
      if (!d.cover) {
        for (const c of this.debris) {
          if (!c.cover || c.state !== 'rest') continue;
          if (d.x < c.x + c.w && d.x + d.w > c.x && d.y < c.y + c.h && d.y + d.h > c.y) {
            this.spark(d.x + d.w / 2, d.y + d.h / 2, '#c2c8d6', 3);
            d.x -= d.vx; // back out of it before bouncing
            d.vx *= -0.35;
            d.vy = -1.5;
            break;
          }
        }
      }
    }

    d.x += d.vx;
    if (level.rectHitsSolid(d.x, d.y, d.w, d.h, true)) {
      if (d.vx > 0) d.x = Math.floor((Math.ceil(d.x + d.w) - 1) / TILE) * TILE - d.w;
      else d.x = (Math.floor(d.x / TILE) + 1) * TILE;
      if (Math.abs(d.vx) > 2) this.spark(d.x + d.w / 2, d.y + d.h / 2, '#ffd9a0', 3);
      d.vx *= -0.35;
    }

    d.y += d.vy;
    let grounded = false;
    const grate = d.vy > 0 ? level.landsOnGrate(d.x, d.w, d.y + d.h - d.vy, d.y + d.h) : -1;
    if (grate >= 0 && !level.rectHitsSolid(d.x, d.y, d.w, d.h, true)) {
      // Down onto a grating or a walkway.
      d.y = grate * TILE - d.h;
      d.vy = d.vy > 2.5 ? -d.vy * 0.3 : 0;
      d.vx *= 0.7;
      grounded = d.vy === 0;
    } else if (level.rectHitsSolid(d.x, d.y, d.w, d.h, true)) {
      if (d.vy > 0) {
        d.y = Math.floor((Math.ceil(d.y + d.h) - 1) / TILE) * TILE - d.h;
        d.vy = d.vy > 2.5 ? -d.vy * 0.3 : 0;
        d.vx *= 0.7;
        grounded = d.vy === 0;
      } else {
        d.y = (Math.floor(d.y / TILE) + 1) * TILE;
        d.vy = 0;
      }
    }
    if (grounded && Math.abs(d.vx) < 0.15) {
      d.vx = 0;
      d.state = 'rest';
    }
  }

  // ---- animals ------------------------------------------------------------

  // Move something with weight: sideways, then down, stopping at solid tiles.
  moveBeast(b) {
    const level = this.level;
    b.vy = Math.min(MAX_FALL, b.vy + BEAST_GRAVITY);
    b.blocked = false;
    b.x += b.vx;
    if (level.rectHitsSolid(b.x, b.y, b.w, b.h)) {
      b.x = b.vx > 0 ? Math.floor((Math.ceil(b.x + b.w) - 1) / TILE) * TILE - b.w : (Math.floor(b.x / TILE) + 1) * TILE;
      b.vx = 0;
      b.blocked = true;
    }
    b.y += b.vy;
    b.onGround = false;
    const grate = b.vy > 0 ? level.landsOnGrate(b.x, b.w, b.y + b.h - b.vy, b.y + b.h) : -1;
    if (grate >= 0 && !level.rectHitsSolid(b.x, b.y, b.w, b.h)) {
      b.y = grate * TILE - b.h;
      b.vy = 0;
      b.onGround = true;
    } else if (level.rectHitsSolid(b.x, b.y, b.w, b.h)) {
      if (b.vy > 0) {
        b.y = Math.floor((Math.ceil(b.y + b.h) - 1) / TILE) * TILE - b.h;
        b.onGround = true;
      } else {
        b.y = (Math.floor(b.y / TILE) + 1) * TILE;
      }
      b.vy = 0;
    }
  }

  // Whether `b`, on the ground and wanting to go `want` (-1 or 1, or a
  // fraction), would step off an edge: a drop of more than MAX_DROP tiles
  // in front of its feet, or a pit. Nothing that walks will. Two tiles is
  // the most anything climbs (CLIMB_MOST), so whatever got up onto
  // something can get down off the far side of it.
  atEdge(b, want) {
    if (!want || !b.onGround) return false;
    const front = want > 0 ? b.x + b.w + 4 : b.x - 4;
    const tx = Math.floor(front / TILE), ty = Math.floor((b.y + b.h) / TILE);
    for (let d = 0; d <= MAX_DROP; d++) if (this.level.solidAt(tx, ty + d)) return false;
    return true;
  }

  // Whether there is a trellis (or a grating) to go on along in front of
  // `b`, which atEdge does not count as ground.
  walkwayAhead(b, want) {
    return this.level.oneWayAt(Math.floor((want > 0 ? b.x + b.w + 4 : b.x - 4) / TILE), Math.floor((b.y + b.h) / TILE));
  }

  // How many tiles across the pit in front of `b` is, going `want`, to the
  // first column with ground at its feet's level or a little below (no more
  // than MAX_DROP) and room above it to land. Infinity if there is none
  // within a few tiles.
  gapAhead(b, want) {
    const dir = Math.sign(want);
    // From the column under its back foot: it may already be half over the
    // edge, braking, and the pit is measured from the edge, not from its nose.
    const back = Math.floor((dir > 0 ? b.x : b.x + b.w - 1) / TILE), ty = Math.floor((b.y + b.h) / TILE);
    let width = 0;
    for (let i = 0; i <= 8; i++) {
      const col = back + dir * i;
      let ground = false;
      for (let d = 0; d <= MAX_DROP; d++) if (this.level.solidAt(col, ty + d)) ground = true;
      if (!ground) width++;
      else if (width > 0) return this.level.solidAt(col, ty - 1) ? Infinity : width; // a wall on the far side: nowhere to land
    }
    return Infinity;
  }

  // How hard `b` hops when it walks into something going `want`: just hard
  // enough to clear what is in front of it, if that is no more than `climb`
  // tiles high (and never less hard than its own `hop`, which may be more).
  // Taller than that, it does not hop at all: it stands, rather than
  // bouncing off it for ever. The height is counted up from its feet in the
  // column it is walking into.
  hopFor(b, want, hop, climb) {
    const front = want > 0 ? b.x + b.w + 1 : b.x - 1;
    const tx = Math.floor(front / TILE), feet = Math.floor((b.y + b.h - 1) / TILE);
    let high = 0;
    while (high <= climb && this.level.solidAt(tx, feet - high)) high++;
    if (high === 0) return hop;   // something else stopped it: a hop of its own
    if (high > climb) return 0;   // too high to get over
    const need = Math.sqrt(2 * BEAST_GRAVITY * (high * TILE + HOP_SPARE)) + BEAST_GRAVITY;
    return Math.min(hop, -need);
  }

  // For something that takes what is in its way at a run: if there is a wall
  // no more than `climb` tiles high in front of `b`, near enough that a leap
  // now is over the top by the time it gets there, how hard to leap. 0 if not.
  leapFor(b, hop, climb) {
    const dir = Math.sign(b.vx), l = this.level;
    if (!dir || !b.onGround) return 0;
    const front = dir > 0 ? b.x + b.w : b.x - 1, feet = Math.floor((b.y + b.h - 1) / TILE);
    for (let i = 0; i <= 2; i++) {
      const tx = Math.floor(front / TILE) + dir * i;
      let high = 0;
      while (high <= climb && l.solidAt(tx, feet - high)) high++;
      if (!high) continue;
      if (high > climb) return 0;
      const vy = Math.min(hop, -(Math.sqrt(2 * BEAST_GRAVITY * (high * TILE + HOP_SPARE)) + BEAST_GRAVITY));
      let ticks = 0, up = 0;
      for (let v = vy; up < high * TILE && ticks < 40; ticks++) { v += BEAST_GRAVITY; up -= v; }
      const gap = dir > 0 ? tx * TILE - (b.x + b.w) : b.x - (tx + 1) * TILE;
      return gap <= Math.abs(b.vx) * (ticks + 1) ? vy : 0;
    }
    return 0;
  }

  // Walk `b` toward `want` (-1, 0 or 1, or a fraction): speed up or slow
  // down by `accel` a tick toward `want * speed`, hop by `hop` over whatever
  // it walks into, then move it. With `brake` it slows faster when it wants
  // to stop.
  walk(b, want, speed, accel, { hop = 0, brake = true } = {}) {
    b.vx += Math.max(-accel, Math.min(accel, want * speed - b.vx));
    if (!want && brake) b.vx *= 0.8;
    if (want && hop && b.onGround && b.blocked) b.vy = this.hopFor(b, want, hop, (specOf(b.kind) && specOf(b.kind).climb) || 1);
    this.moveBeast(b);
    if (b.onGround) b.stride += Math.abs(b.vx);
  }

  // An enemy Jasper's magnetism has hold of. It does nothing of its own
  // while he has it.
  updateGripped(b) {
    if (b.grip !== 'dragged') return; // he moves it himself (player.js), or it cannot move
    const dx = b.pullTo - (b.x + b.w / 2);
    const want = Math.abs(dx) > DRAG_STOP ? Math.sign(dx) : 0;
    b.vx += Math.max(-DRAG_ACCEL, Math.min(DRAG_ACCEL, want * DRAG_SPEED - b.vx));
    this.moveBeast(b);
    if (b.onGround && Math.abs(b.vx) > 0.3 && this.tick % 5 === 0) this.spark(b.x + b.w / 2, b.y + b.h, '#ffd9a0', 1); // its feet scraping
  }

  // An enemy thrown or knocked through the air (see letGo). It falls where
  // it was sent, and comes to when it lands, having lost some of its way:
  // on the ground, or in the air if it is something that flies.
  updateThrown(b) {
    b.climb = null; // knocked off whatever he was climbing
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const hard = Math.hypot(b.vx, b.vy) > DEBRIS_HURT_SPEED;
    if (b.thrown === 'flying' && this.plateAt(cx, cy)) { this.ring(cx, cy); b.vx *= -0.3; b.vy = -2; b.thrown = 'tumbling'; }
    if (b.thrown === 'flying' && hard) {
      // Until it hits something it hurts what it hits, and itself.
      for (const t of this.targets()) {
        if (t === b || t.grip === 'held' || !this.hits(t, b.x, b.y, b.w, b.h)) continue;
        this.damageHunter(t, b.launched ?? MAGNETIC[b.kind].hits, false, 'thrown');
        this.damageHunter(b, THROWN_IMPACT, true, 'thrown');
        b.vx *= -0.3;
        b.vy = -2;
        b.thrown = 'tumbling';
        break;
      }
    }
    this.moveBeast(b);
    if (b.thrown === 'flying' && (b.blocked || b.onGround || b.vy === 0)) { // a wall, the floor or a roof
      if (hard) {
        this.damageHunter(b, THROWN_IMPACT, true, 'thrown');
        this.spark(cx, cy, '#ffd9a0', 4);
      }
      b.thrown = 'tumbling';
    }
    if (b.thrown === 'tumbling' && (b.onGround || b.kind === 'drone')) {
      b.thrown = null;
      b.launched = undefined;
      b.vx *= LANDING;
      b.state = b.kind === 'rat' ? 'prowl' : RUNNERS[b.kind] ? 'charge' : MACHINES[b.kind]?.bounces ? 'idle' : 'chase'; // a toaster or a popper starts priming again
      b.timer = 0;
      if (b.onGround) this.spark(b.x + b.w / 2, b.y + b.h, '#c2c8d6', 3);
    }
  }

  // A pack goes together. As soon as one of its animals is on screen, has
  // noticed the party or has been hurt, every one of them still waiting
  // charges. So a pack is never seen standing about: the camera can look
  // further ahead than any one animal notices.
  rousePacks(view) {
    const roused = this.rousedPacks; // kept, so killing the one that was seen still brings the rest
    for (const b of this.beasts) {
      if (!b.pack || roused.has(b.pack)) continue;
      if (b.state !== 'idle' || b.hp < b.maxHp || (view && !b.inside && this.onScreen(b) && this.inSight(b))) roused.add(b.pack);
    }
    for (const b of this.beasts) {
      if (b.pack && b.state === 'idle' && roused.has(b.pack)) this.rouse(b);
    }
  }

  // In an ambush nobody waits to notice the party: all of them, on both sides
  // and off the screen as well, come for it from the first moment, so that
  // going one way does not leave the other lot standing about (Doug,
  // 2026-12-26). Snipers keep to their places, and have no need to be roused:
  // they shoot at whatever they can see, and crawl for a line (updateHunter).
  // Being spotted on Soltaris is not this: what is there is hidden along a
  // long way.
  springAmbush(player) {
    if (!this.level.sprung || this.sprung || player.dead) return;
    this.sprung = true;
    for (const b of this.beasts) if (b.kind !== 'hunter' && b.state === 'idle') this.rouse(b);
  }

  // Whether nothing is after the party: no enemy on the screen (or a step
  // off it) that is awake, and no shot of theirs. Then nobody has to stand
  // about waiting for anything (player.js, settle; Doug, 2026-12-29). One that
  // has noticed the party once is awake from then on: a sniper with nobody in
  // sight, and a toaster between leaps, go back to `idle`. Guns are never
  // asleep.
  calm() {
    let calm = true;
    for (const b of this.beasts) {
      if (b.state !== 'idle') b.noticed = true;
      if (b.hp > 0 && (b.noticed || UNSLEEPING.has(b.kind)) && !NOT_ENEMIES.has(b.kind) && !b.kneeling && b.state !== 'wreck'
        && this.onScreen(b, TILE) && this.inSight(b)) calm = false;
    }
    return calm && !this.shots.some((s) => s.hostile && s.life > 0 && this.onScreen({ x: s.x, y: s.y, w: 1, h: 1 }));
  }

  // Whether `b` is on the screen, or within `spare` pixels of it. With no
  // height to go by, being in the stretch of the level on screen is enough.
  onScreen(b, spare = 0) {
    const v = this.view;
    if (!v) return true;
    const across = b.x + b.w > v.x - spare && b.x < v.x + v.w + spare;
    return across && (v.h === undefined || (b.y + b.h > v.y - spare && b.y < v.y + v.h + spare));
  }

  // In the tower each floor's machines wait until the party is on that
  // floor (level.floorOf: climbing the steps up to it does not count), and
  // then notice them only once they are on the screen with them.
  inSight(b) {
    if (!this.level.vertical) return true;
    const p = this.player;
    return this.onScreen(b) && (!p || b.floor === this.level.floorOf(p.y + p.h));
  }

  // Set an enemy that was waiting onto the party.
  rouse(b) {
    if (b.kind === 'rat') { b.state = b.inside ? 'wake' : 'prowl'; b.timer = RATS.eyes; }
    else if (RUNNERS[b.kind]) b.state = 'charge';
    else if (MACHINES[b.kind]?.bounces) { b.state = 'prime'; b.bounced = b.leapt ? MACHINES[b.kind].bounces - MACHINES[b.kind].again : 0; }
    else {
      b.state = 'chase';
      if (b.kind === 'soldier') b.gunTimer = Math.min(b.gunTimer, Math.floor(Math.random() * RETURNERS.soldier.firstShot));
      if (b.kind === 'insect') b.timer = Math.floor(Math.random() * INSECT_DART_EVERY);
    }
  }

  // A blow from `from` landing on whoever is on screen. The reflect crystal
  // may send it back (crystal.js): then it lands on `from` instead, for the
  // same damage, and throws it as a sword stroke would. Returns what
  // player.hurt does: whether the blow landed on the party.
  hurtPlayer(player, damage, dir, from) {
    this.reflected = false;
    if (this.barred(from)) { this.ringPane(from, from.y + from.h / 2); return false; }
    if (player.reflects(from)) {
      this.reflected = true;
      this.spark(player.x + player.w / 2 - dir * 4, player.y + 12, '#ffd040', 8);
      this.spark(player.x + player.w / 2 - dir * 4, player.y + 12, '#ffffff', 3);
      if (this.damageHunter(from, damage, false, 'reflect') > 0) this.knock(from, -dir * REFLECT_THROW_X, REFLECT_THROW_Y);
      return false;
    }
    return player.hurt(damage, dir, from);
  }

  // ---- the barrier (crystal.js) ----
  // Nothing of the enemy's gets through the pane from in front: no shot
  // (updateShot), body, blow, vine or blast. What comes over or under it
  // does. Not stopped: what is in the air or the floor already (fire, a
  // column of air, the drain on Walter's hand), and anything on the
  // wearer's side of it, which can also leave through it. And a bear at a
  // run breaks it (holdBack).

  // Whether the pane and `b` are solid to each other: not scenery, wrecks,
  // someone kneeling, or FREE while he is out of phase.
  solidToPane(b) {
    return b.hp > 0 && !b.inside && !NOT_ENEMIES.has(b.kind) && b.state !== 'wreck' && !b.kneeling && !b.phased && b.grip !== 'held';
  }

  // Whether `b` is on the far side of the pane, by its middle.
  pastMiddle(b, pane) {
    return (b.x + b.w / 2 - (pane.x + pane.w / 2)) * pane.side > 0;
  }

  // How far `b` is in past the face of the pane, or less than 0.
  pastPane(b, pane) {
    return pane.side > 0 ? pane.x + pane.w - b.x : b.x + b.w - pane.x;
  }

  // The enemies the pane is into, from in front; or, with `any`, from either side.
  foesIn(pane, any = false) {
    return this.beasts.filter((b) => this.solidToPane(b) && (any || this.pastMiddle(b, pane))
      && b.x < pane.x + pane.w && b.x + b.w > pane.x && b.y < pane.y + pane.h && b.y + b.h > pane.y);
  }

  // Whether the pane is between whoever is on screen and `from`, whose turn it is.
  barred(from) {
    const pane = this.player.barrierRect();
    return !!pane && !!from && from === this.shutOut && from.y < pane.y + pane.h && from.y + from.h > pane.y;
  }

  inPane(x, y) {
    const pane = this.player.barrierRect();
    return !!pane && x >= pane.x && x < pane.x + pane.w && y >= pane.y && y < pane.y + pane.h;
  }

  // Something struck the pane. Not again for a moment for the same enemy, or
  // one leaning on it would ring all the time.
  ringPane(b, y) {
    if (this.tick < (b.rangUntil || 0)) return;
    b.rangUntil = this.tick + PANE_RING;
    const pane = this.player.barrierRect();
    this.spark(pane.x + pane.w / 2, Math.max(pane.y, Math.min(pane.y + pane.h, y)), '#7ae8ff', 5);
    sfx.play('zap');
    numbers.hurt(this.player, 0);
  }

  // `b` was in front of the pane before it moved (`was`): it stays there. It
  // is put back by as much as it came in, and eased out if it came down on
  // top of it. One that jumps from place to place is let.
  holdBack(b, was, pane) {
    const moved = b.x - was.x, into = this.pastPane(b, pane);
    if (b.hp <= 0 || into <= 0 || (!moved && b.y === was.y) || Math.abs(moved) > PANE_LEAP) return;
    if (b.y >= pane.y + pane.h || b.y + b.h <= pane.y) return; // over it, or under
    if (b.kind === 'sibling' && b.hold) { // it goes by whole pixels along what it is on
      Object.assign(b, { x: was.x, y: was.y, hold: was.hold, way: was.way });
      return;
    }
    // A bear at a run goes straight through it, as Thomas says one might (Doug, 2026-12-29).
    if (b.kind === 'bear' && b.state === 'charge' && !b.thrown && -moved * pane.side >= PANE_BEAR) {
      for (let y = pane.y + 2; y < pane.y + pane.h; y += 6) this.spark(pane.x + pane.w / 2, y, y % 12 < 6 ? '#7ae8ff' : '#ffffff', 4);
      sfx.play('shatter');
      this.player.breakBarrier();
      return;
    }
    const came = Math.max(0, -moved * pane.side);
    const x = b.x + pane.side * Math.min(into, came + PANE_EASE);
    if (!this.level.rectHitsSolid(x, b.y, b.w, b.h)) b.x = x;
    if (b.vx * pane.side < 0) b.vx = 0;
    if (b.kind === 'robot' && b.state === 'charge' && was.speed > 1) this.robotCrashes(b, -pane.side); // as into a wall
  }

  touches(b, player) {
    return !player.dead && b.x < player.x + player.w && b.x + b.w > player.x && b.y < player.y + player.h && b.y + b.h > player.y;
  }

  // Whatever runs along the ground; `r` is its entry in RUNNERS.
  updateRunner(b, player, r) {
    const px = player.x + player.w / 2, bx = b.x + b.w / 2;
    const dx = px - bx;
    const above = b.y - (player.y + player.h); // how far the target's feet are over its back

    if (b.state === 'idle') {
      if (Math.abs(dx) < r.notice && Math.abs(player.y - b.y) < 90) {
        b.state = 'charge';
        if (r.grunts) sfx.play('grunt');
        if (b.swarm) for (const o of this.beasts) if (o.swarm === b.swarm && o.state === 'idle') this.rouse(o);
      }
    } else if (b.state === 'recover') {
      if (--b.timer <= 0) b.state = 'charge';
    }
    if (r.attacks && this.shamble(b, player, dx)) return;
    if (r.whips && this.whip(b, player, dx)) return;

    let want = 0;
    if (b.state === 'charge') want = Math.abs(dx) > 6 ? Math.sign(dx) : 0;
    else if (b.state === 'recover') want = -Math.sign(dx) * r.backOff;
    if (want) b.facing = b.state === 'recover' ? -Math.sign(want) : Math.sign(want);

    if (b.stepOff) { // a plant thing coming down off its perch
      if (!b.onGround || b.blocked) { b.perched = b.blocked && b.onGround; b.stepOff = 0; }
      else want = b.facing = b.stepOff;
    }
    if (!b.stepOff && this.atEdge(b, want) && !(r.whips && this.walkwayAhead(b, want))) {
      // At a pit: the bear leaps it if the far side is near enough, at a run.
      if (r.gap && b.state === 'charge' && this.gapAhead(b, want) <= r.gap) {
        b.vy = r.hop;
        b.vx = want * b.speed;
      } else want = 0;
    }
    if (b.onGround && b.state === 'charge') {
      // Over low obstacles, and up at anyone hanging in the air overhead.
      if (b.blocked) b.vy = this.hopFor(b, b.facing, r.hop, r.climb || 1);
      else if (Math.abs(dx) < 34 && above > 6 && above < 80) b.vy = r.leap;
    }
    const wait = r.attacks && b.state === 'charge' && want ? this.queueBehind(b, want) : null;
    const queued = wait !== null;
    if (queued) want = this.atEdge(b, wait) ? 0 : wait;
    this.walk(b, want, b.speed, r.accel, { brake: queued });
    if (r.attacks) b.heldUp = b.state === 'charge' && (queued || (b.blocked && b.onGround));

    if (b.state === 'charge' && this.touches(b, player) && this.hurtPlayer(player, r.damage, Math.sign(dx) || 1, b)) {
      b.state = 'recover';
      b.timer = r.recover;
      this.spark(px, player.y + 12, '#ff7a5a', 6);
    }
  }

  // ---- the rats (RATS) ----
  // Which of them come out next, and when they go for the party.
  leadRats(player) {
    const rats = this.beasts.filter((b) => b.kind === 'rat'), turn = this.rats;
    if (!rats.length || player.dead) return;
    for (const b of rats) if (b.inside && player.x + player.w / 2 >= b.middle) turn.passed.add(b.pack);
    const out = rats.filter((b) => !b.inside), above = player.mode !== 'hover' && this.onTrain(player); // having a rest on a train
    for (const b of out) if (RAT_BITING.has(b.state)) b.rested = this.tick + (above ? RATS.quiet : RATS.rest);
    if (!above || this.ratsUp() > 0) turn.climb = this.tick + RATS.quiet;
    if (this.tick < turn.shy) return;
    const comesOut = (b) => Object.assign(b, { inside: false, state: 'sill', timer: RATS.sill, facing: Math.sign(player.x - b.x) || 1, place: turn.count++ });
    for (const b of rats) if (b.inside && turn.passed.has(b.pack)) comesOut(b);
    if (this.tick >= turn.out && out.filter((b) => this.onScreen(b)).length < RATS.most) {
      // Whichever is furthest on the way the party is facing, so that somebody running has some in front.
      const on = (b) => (b.x - player.x) * player.facing;
      const next = rats.filter((b) => b.inside && b.state === 'wake' && b.timer <= 0 && this.onScreen(b)).sort((a, b) => on(b) - on(a))[0];
      if (next) {
        comesOut(next);
        turn.out = this.tick + RATS.every;
      }
    }
    const off = (b) => Math.abs(b.x + b.w / 2 - player.x - player.w / 2);
    const ready = out.filter((b) => b.state === 'prowl' && b.onGround && !b.thrown && !b.grip && off(b) < RATS.far && this.onScreen(b) && (!above || this.onTrain(b)));
    if (!ready.some((b) => this.tick >= (b.rested || 0))) return;
    for (const b of ready) if (this.tick + RATS.join >= (b.rested || 0)) Object.assign(b, { state: 'tell', timer: RATS.tell });
  }

  // One of them has died: the rest think better of it for a while.
  scatterRats() {
    this.rats.shy = this.tick + RATS.flee + RATS.pause;
    for (const b of this.beasts) {
      if (b.kind !== 'rat' || b.inside || b.hp <= 0) continue;
      if (b.state === 'sill') Object.assign(b, { inside: true, state: 'wake', timer: RATS.eyes });
      else Object.assign(b, { state: 'flee', timer: RATS.flee });
    }
  }

  updateRat(b, player) {
    const r = RUNNERS.rat, dx = player.x + player.w / 2 - (b.x + b.w / 2), toward = Math.sign(dx) || 1;
    if (b.state === 'idle') {
      if (Math.abs(dx) < (b.inside ? RATS.wakes : r.notice) && Math.abs(player.y - b.y) < 90 && !player.dead) this.rouse(b); // and the rest of its pack with it: rousePacks
      if (b.inside || b.state === 'idle') return;
    }
    if (b.inside) { if (b.timer > 0 && this.tick >= this.rats.shy) b.timer--; return; }
    if (b.state === 'sill') {
      if (--b.timer > 0) return;
      // Down to the track, or up onto the roof if that is where the party is.
      Object.assign(b, { state: 'prowl', vx: toward * 0.8, vy: -1.4 });
      this.ratClimbs(b, player);
      return;
    }

    let want = 0, speed = b.speed;
    if (b.state === 'flee') {
      want = -toward;
      if (--b.timer <= 0) Object.assign(b, { state: 'pause', timer: RATS.pause });
    } else if (b.state === 'pause') {
      if (--b.timer <= 0) b.state = 'prowl';
    } else if (b.state === 'recover') {
      want = -toward * r.backOff;
      if (--b.timer <= 0) b.state = 'prowl';
    } else if (b.state === 'tell') {
      if (--b.timer <= 0) Object.assign(b, { state: 'charge', timer: RATS.run });
    } else if (b.state === 'charge') {
      if (Math.abs(dx) > 6) want = toward;
      if (--b.timer === 0) b.state = 'prowl'; // out of its reach
    } else {
      // Keeping its distance, each a little farther off than the last.
      const off = Math.abs(dx), hang = RATS.hang[0] + ((b.place || 0) % RATS.most) * RATS.hang[1];
      if (off > hang + 8) want = toward;
      else if (off < hang - 8) want = -toward;
      if (off < RATS.far) speed = RATS.amble;
    }
    if (want === toward && speed === b.speed && player.vx * toward > 1) speed *= RATS.after;
    b.facing = b.state === 'flee' ? -toward : toward;
    const feet = b.y + b.h, onTop = b.onGround && this.onTrain(b), coming = b.state === 'charge' || b.state === 'prowl';
    if (b.onGround) b.climbing = false;
    if (onTop && coming && player.y + player.h > feet + TILE) { b.y += 1; b.onGround = false; } // down through the roof after them
    else if (onTop && want && !this.walkwayAhead(b, want)) { if (player.y + player.h <= feet + TILE) b.vy = r.hop; } // over to the next car, or off the end
    else if (!onTop && this.atEdge(b, want)) want = 0;
    else if (b.onGround && want && b.blocked) b.vy = this.hopFor(b, Math.sign(want), r.hop, 1);
    else if (b.onGround && b.state === 'charge') {
      const above = b.y - (player.y + player.h); // up at anyone over it, on a train or in the air
      if (Math.abs(dx) < 34 && above > 6) { if (player.mode === 'hover') this.ratLeaps(b, above + b.h); else if (above < 80) b.vy = r.leap; }
    } else if (b.onGround && !onTop && b.state === 'prowl' && Math.random() < 0.05) this.ratClimbs(b, player);
    this.walk(b, want, speed, r.accel);

    if (b.state === 'charge' && this.touches(b, player) && this.hurtPlayer(player, r.damage, toward, b)) {
      Object.assign(b, { state: 'recover', timer: r.recover });
      this.spark(player.x + player.w / 2, player.y + 12, '#ff7a5a', 6);
    }
  }

  // Whether somebody is standing on a train (or its ladder), and how many rats are.
  onTrain(o) { return this.level.standsOnGrate(o.x, o.w, o.y + o.h); }
  ratsUp() { return this.beasts.filter((b) => b.kind === 'rat' && !b.inside && (b.climbing || this.onTrain(b)) && this.onScreen(b)).length; }

  // Up into the air, just high enough for its feet to clear `high` pixels.
  ratLeaps(b, high) {
    if (high > RATS.spring) return;
    b.vy = -Math.sqrt(2 * BEAST_GRAVITY * (high + HOP_SPARE)) - BEAST_GRAVITY;
    b.onGround = false;
  }

  // Up through the roof of the train it is under (or in), if the party is as high as that.
  ratClimbs(b, player) {
    const tx = Math.floor((b.x + b.w / 2) / TILE), feet = b.y + b.h;
    let top = null; // the highest there is to stand on, over any rungs
    for (let ty = Math.ceil(feet / TILE) - 1; ty >= 0 && feet - ty * TILE <= RATS.spring; ty--) if (this.level.oneWayAt(tx, ty)) top = ty * TILE;
    if (top === null || player.y + player.h > top + 4 || (player.mode !== 'hover' && (b.onGround ? this.tick < this.rats.climb : this.ratsUp() >= RATS.up))) return;
    this.ratLeaps(b, feet - top);
    b.climbing = true;
    this.rats.climb = this.tick + RATS.quiet;
  }

  // Its eyes, in the dark behind the window, once it is awake.
  drawRatEyes(ctx, b, camX) {
    if (b.state !== 'wake' || (this.tick + Math.floor(b.x)) % 90 < 5) return; // blinking
    const x = Math.round(b.x - camX) + 3, y = Math.round(b.y) + 1;
    ctx.fillStyle = '#ff4a3a';
    ctx.fillRect(x, y, 1, 1);
    ctx.fillRect(x + 3, y, 1, 1);
  }

  // A shambler's attacks (SHAMBLE). Returns true while it is busy with one,
  // when it has done its own moving for the tick.
  shamble(b, player, dx) {
    const m = SHAMBLE;
    if (b.walkFor === undefined) b.walkFor = this.shambleWait(m.first);
    if (b.state === 'charge') {
      if (b.onGround && (Math.abs(b.vx) > 0.2 || b.heldUp)) b.walked = (b.walked || 0) + 1;
      if (b.walked >= b.walkFor && b.onGround && !player.dead && this.onScreen(b)) {
        b.state = 'tell';
        b.timer = m.tell;
        b.facing = Math.sign(dx) || b.facing;
        sfx.play('grunt');
      }
      return false;
    }
    if (b.state === 'tell') {
      this.walk(b, 0, b.speed, 0.2, { brake: true });
      if (--b.timer <= 0) {
        b.facing = Math.sign(dx) || b.facing;
        if (this.clearRunway(b, player)) {
          b.state = 'rush';
          b.heldUp = false;
          b.rushed = 0;
          sfx.play('grunt');
        } else {
          this.lobGoo(b, player);
          b.state = 'retch';
          b.timer = m.retch;
        }
      }
      return true;
    }
    if (b.state === 'rush') {
      const x = b.x;
      const edge = this.atEdge(b, b.facing);
      if (!edge) this.walk(b, b.facing, m.rushSpeed, m.rushAccel, { brake: false });
      b.rushed += Math.abs(b.x - x);
      if (this.touches(b, player) && this.hurtPlayer(player, m.rushDamage, b.facing, b)) {
        this.spark(player.x + player.w / 2, player.y + 12, '#ff7a5a', 8);
        this.endShamble(b, 'recover', RUNNERS.shambler.recover);
      } else if (edge || b.blocked || b.rushed >= m.rushFar) this.endShamble(b, 'charge');
      return true;
    }
    if (b.state === 'retch') {
      this.walk(b, 0, b.speed, 0.2, { brake: true });
      if (--b.timer <= 0) this.endShamble(b, 'charge');
      return true;
    }
    return false;
  }

  // A plant thing's vine (WHIP). Returns true while it is busy with it,
  // when it has done its own moving for the tick. `b.vine` is the vine
  // while it is out: { angle, len, back, caught }, from `vineRoot`, with
  // `reeling` once it has hold of them, `held` once it has hold of a perch
  // (hoist), and `cut` once it has been.
  whip(b, player, dx) {
    const m = WHIP;
    if (b.walkFor === undefined) b.walkFor = this.whipWait();
    const root = this.vineRoot(b);
    const px = player.x + player.w / 2, py = player.y + player.h / 2 - 2;
    if (b.state === 'charge') {
      b.walked = (b.walked || 0) + 1;
      if (b.walked >= b.walkFor && b.onGround && !player.dead && this.onScreen(b)
        && Math.hypot(px - root.x, py - root.y) < m.range && this.lineOfSight(root.x, root.y, px, py)) {
        b.state = 'reel';
        b.timer = m.reel;
        b.facing = Math.sign(dx) || b.facing;
        b.balked = 0;
        sfx.play('grunt');
      } else this.balk(b, player, dx, root, px, py);
      return false;
    }
    if (b.state === 'heave' || b.state === 'hoist') { this.hoist(b); return true; }
    if (b.state === 'reel') {
      // Drawn back, following them.
      this.walk(b, 0, b.speed, 0.2, { brake: true });
      b.facing = Math.sign(dx) || b.facing;
      b.aim = Math.atan2(py - root.y, px - root.x);
      if (--b.timer <= 0) {
        b.state = 'lash';
        b.vine = { angle: b.aim, len: 0, back: false, caught: false };
        sfx.play('whoosh');
      }
      return true;
    }
    if (b.state === 'lash') {
      this.walk(b, 0, b.speed, 0.2, { brake: true });
      const v = b.vine;
      if (!v) { this.endWhip(b); return true; }
      const cos = Math.cos(v.angle), sin = Math.sin(v.angle);
      if (!v.back) {
        // Out along its line, a few pixels at a time so that it cannot step over anyone.
        for (let i = 0; i < m.speed && !v.back; i += 2) {
          v.len += 2;
          const tx = root.x + cos * v.len, ty = root.y + sin * v.len;
          if (v.len >= m.length || this.level.solidAt(Math.floor(tx / TILE), Math.floor(ty / TILE), true)) {
            if (v.len < m.length) this.spark(tx, ty, '#5aa04a', 3);
            v.back = true;
          } else if (this.barred(b) && this.inPane(tx, ty)) {
            this.ringPane(b, ty);
            v.back = true;
          } else if (!player.dead && tx >= player.x && tx < player.x + player.w && ty >= player.y && ty < player.y + player.h) {
            v.caught = true;
            this.hurtPlayer(player, m.damage, Math.sign(cos) || 1, b);
            this.spark(tx, ty, '#ff7a5a', 6);
            // Caught, unless it missed them or went back: reeled in.
            if (!this.reflected && !player.evaded) v.reeling = { t: 0, stuck: 0, last: Infinity };
            else v.back = true;
          }
        }
      } else if (v.reeling) {
        // Dragging them in: the vine stays fast to them.
        const cx = player.x + player.w / 2, cy = player.y + player.h / 2;
        const far = Math.hypot(cx - root.x, cy - root.y);
        const r = v.reeling;
        r.stuck = far > r.last - 0.5 ? r.stuck + 1 : 0;
        r.last = far;
        // All the way in: beside it, and over what it is standing on, so
        // that on a walkway they come down on it and not back through it
        // (Doug, 2026-12-23).
        const feet = b.y + b.h, tx = Math.floor(cx / TILE), ty = Math.round(feet / TILE);
        const over = player.y + player.h <= feet + 0.01 && (this.level.solidAt(tx, ty) || this.level.oneWayAt(tx, ty));
        const home = far <= m.reelTo && (over || !b.onGround);
        if (home) player.vx = player.vy = 0; // set down, not flung on past it
        if (player.dead || home || r.stuck >= m.stuck || ++r.t >= m.reelMost) {
          v.reeling = null;
          v.back = true;
        } else {
          v.angle = Math.atan2(cy - root.y, cx - root.x);
          v.len = far;
          player.reeled = { x: root.x, y: feet - m.reelLift - player.h / 2, speed: m.reelSpeed };
        }
      } else if ((v.len -= m.back) <= 0) this.endWhip(b);
      return true;
    }
    return false;
  }

  // A plant thing walking: count how long it has been getting nowhere, and
  // when that is long enough, up it goes (HOIST).
  balk(b, player, dx, root, px, py) {
    const reach = Math.hypot(px - root.x, py - root.y) < WHIP.range && this.lineOfSight(root.x, root.y, px, py);
    const nearing = Math.abs(dx) > 6 && b.vx * Math.sign(dx) > 0.3;
    if (reach || player.dead) b.balked = 0;
    else b.balked = nearing ? Math.max(0, (b.balked || 0) - 2) : (b.balked || 0) + 1;
    if (b.balked < HOIST.patience || !b.onGround || !this.onScreen(b)) return;
    b.balked = 0;
    const feet = b.y + b.h;
    // Up on something, whether it hauled itself there or started there.
    const up = b.perched || this.level.standsOnGrate(b.x, b.w, feet);
    if (up && player.y + player.h > feet + TILE) { b.stepOff = Math.sign(dx) || b.facing; return; }
    const spot = this.hoistSpot(b);
    if (!spot) return;
    b.perch = spot;
    b.state = 'heave';
    b.timer = HOIST.tell;
    b.facing = Math.sign(spot.x - b.x) || b.facing;
    sfx.play('grunt');
  }

  // Somewhere over a plant thing for it to haul itself up to: { x, y }, its
  // top left once it is there, or null. Each platform (a run of tiles that
  // can be stood on) is as likely as the next, however long it is, and only
  // places it can really get to count.
  hoistSpot(b) {
    const l = this.level, platforms = [];
    const mid = Math.floor((b.x + b.w / 2) / TILE), reach = Math.ceil(WHIP.length / TILE);
    const last = Math.round((b.y + b.h) / TILE) - 1;
    for (let ty = 2; ty <= last; ty++) {
      let run = null;
      for (let tx = mid - reach; tx <= mid + reach; tx++) {
        if (!(l.solidAt(tx, ty) || l.oneWayAt(tx, ty)) || l.solidAt(tx, ty - 1) || l.solidAt(tx, ty - 2)) { run = null; continue; }
        const spot = { x: tx * TILE + (TILE - b.w) / 2, y: ty * TILE - b.h };
        if (!this.canHoist(b, spot)) continue;
        if (!run) platforms.push(run = []);
        run.push(spot);
      }
    }
    if (!platforms.length) return null;
    const on = platforms[Math.floor(Math.random() * platforms.length)];
    return on[Math.floor(Math.random() * on.length)];
  }

  // Where the vine takes hold for a perch: over the near corner of the tile
  // it will stand on, so that the top of a wall it is up against will do.
  hoistHold(b, spot) {
    return { x: spot.x + b.w / 2 + Math.sign(b.x - spot.x) * (TILE / 2 + 1), y: spot.y + b.h - 2 };
  }

  // Whether the vine reaches that perch with nothing solid in its way, and
  // the plant can be drawn up to it after.
  canHoist(b, spot) {
    const hold = this.hoistHold(b, spot);
    const root = this.vineRoot({ x: b.x, y: b.y, w: b.w, facing: Math.sign(spot.x - b.x) || b.facing });
    const far = Math.hypot(hold.x - root.x, hold.y - root.y);
    if (far > WHIP.length) return false;
    for (let d = 0; d < far; d += 4) {
      const x = root.x + (hold.x - root.x) * d / far, y = root.y + (hold.y - root.y) * d / far;
      if (this.level.solidAt(Math.floor(x / TILE), Math.floor(y / TILE))) return false;
    }
    const at = { x: b.x, y: b.y, w: b.w, h: b.h };
    for (let i = 0; i < 200; i++) {
      const got = this.haul(at, spot);
      if (got !== 'going') return got === 'there';
    }
    return false;
  }

  // Draw something one tick nearer `spot`: straight at it, or straight up
  // past whatever is in the way, or across. 'there', 'going' or 'stuck'.
  haul(o, spot) {
    const dx = spot.x - o.x, dy = spot.y - o.y, far = Math.hypot(dx, dy), n = HOIST.speed;
    if (far <= n) { o.x = spot.x; o.y = spot.y; return 'there'; }
    const step = (d) => Math.sign(d) * Math.min(n, Math.abs(d));
    for (const [mx, my] of [[dx / far * n, dy / far * n], [0, step(dy)], [step(dx), 0]]) {
      if ((!mx && !my) || this.level.rectHitsSolid(o.x + mx, o.y + my, o.w, o.h)) continue;
      o.x += mx;
      o.y += my;
      return 'going';
    }
    return 'stuck';
  }

  // A plant thing on its way up: gathering itself, the vine going out to
  // the platform, then hauled up it.
  hoist(b) {
    if (b.state === 'heave') {
      this.walk(b, 0, b.speed, 0.2, { brake: true });
      if (--b.timer > 0) return;
      // Knocked about meanwhile, it may not reach any more.
      if (!b.onGround || !this.canHoist(b, b.perch)) { this.endWhip(b); return; }
      b.state = 'hoist';
      b.vine = { angle: 0, len: 0, back: false, caught: false, held: false };
      sfx.play('whoosh');
    }
    const v = b.vine;
    const root = this.vineRoot(b), hold = this.hoistHold(b, b.perch);
    const far = Math.hypot(hold.x - root.x, hold.y - root.y);
    if (!v || v.cut || far > WHIP.length + TILE) { this.endWhip(b); return; } // cut, or thrown clear: it drops
    v.angle = Math.atan2(hold.y - root.y, hold.x - root.x);
    if (!v.held) {
      this.walk(b, 0, b.speed, 0.2, { brake: true });
      v.len = Math.min(far, v.len + WHIP.speed);
      if (v.len >= far) { v.held = true; this.spark(hold.x, hold.y, '#5aa04a', 4); }
      return;
    }
    b.vx = b.vy = 0;
    b.onGround = false;
    const got = this.haul(b, b.perch);
    v.len = far;
    if (got === 'going') return;
    if (got === 'there') { b.onGround = true; b.perched = true; }
    this.endWhip(b);
  }

  // The plant thing whose vine, while it is out, crosses the rectangle, or null.
  vineAt(x, y, w, h) {
    for (const b of this.beasts) {
      const v = b.vine;
      if (!v || v.cut || (b.state !== 'lash' && b.state !== 'hoist') || b.thrown || b.hp <= 0) continue;
      const root = this.vineRoot(b), cos = Math.cos(v.angle), sin = Math.sin(v.angle);
      for (let d = 6; d <= v.len; d += 3) {
        const px = root.x + cos * d, py = root.y + sin * d;
        if (px >= x && px < x + w && py >= y && py < y + h) return b;
      }
    }
    return null;
  }

  // Something of the party's hit a vine: the attack is over, whoever it
  // held is let go, and the plant takes the cut (WHIP).
  cutVine(b, x, y) {
    const v = b.vine;
    v.cut = true;
    v.reeling = null;
    v.back = true;
    this.spark(x, y, '#5aa04a', 8);
    this.spark(x, y, '#ffffff', 3);
    sfx.play('crack');
    this.damageHunter(b, WHIP.cut, true, 'cut');
  }

  // Where the vine comes from: the plant's head.
  vineRoot(b) {
    return { x: b.x + b.w / 2 + b.facing * 4, y: b.y + 6 };
  }

  whipWait() {
    const [least, most] = WHIP.walk;
    return Math.round(least + Math.random() * (most - least));
  }

  endWhip(b) {
    b.state = 'charge';
    b.vine = null;
    b.walked = 0;
    b.walkFor = this.whipWait();
  }

  shambleWait([least, most] = SHAMBLE.walk) {
    return Math.round(least + Math.random() * (most - least));
  }

  endShamble(b, state, timer = 0) {
    b.state = state;
    b.timer = timer;
    b.walked = 0;
    b.walkFor = this.shambleWait();
  }

  // Whether another shambler just ahead of `b`, the way it is going, is held
  // up by something: then it waits behind, rather than all of them standing
  // on the same spot. Returns how it should walk: 0 to stand where it is,
  // back a little if it is too close, or null if nobody is in its way.
  queueBehind(b, dir) {
    let room = Infinity;
    for (const o of this.beasts) {
      if (o === b || o.kind !== b.kind || !o.heldUp || o.hp <= 0 || Math.abs(o.y - b.y) > 4) continue;
      const ahead = (o.x - b.x) * Math.sign(dir);
      if (ahead > 0 || (ahead === 0 && this.beasts.indexOf(o) < this.beasts.indexOf(b))) room = Math.min(room, ahead);
    }
    if (room > SHAMBLE.queue) return null;
    return room < SHAMBLE.queue - 2 ? -Math.sign(dir) * 0.3 : 0;
  }

  // Whether `b` can rush straight along the floor at its target: on its
  // level, near enough, nothing in the way, and no drop between.
  clearRunway(b, player) {
    const level = this.level, feet = b.y + b.h;
    if (player.dead || Math.abs(player.y + player.h - feet) > 12) return false;
    const to = player.x + player.w / 2, from = b.x + b.w / 2, dir = Math.sign(to - from) || b.facing;
    if (Math.abs(to - from) > SHAMBLE.runway) return false;
    const row = Math.floor(feet / TILE);
    for (let x = from; dir > 0 ? x <= to : x >= to; x += dir * 4) {
      if (level.rectHitsSolid(x - b.w / 2, b.y, b.w, b.h - 1)) return false;
      if (!level.solidAt(Math.floor(x / TILE), row)) return false;
    }
    return true;
  }

  // A ball of goo from the shambler's mouth, on an arc that comes down on
  // its target: as high as it can go under the roof, in at most
  // goo.flight[1] ticks and at least goo.flight[0]. If that would only hit
  // what is in front of it, it goes up more steeply, over the top.
  lobGoo(b, player) {
    const g = SHAMBLE.goo, level = this.level;
    const my = b.y + 4;
    let mx = b.x + b.w / 2 + b.facing * 8;
    if (level.solidAt(Math.floor(mx / TILE), Math.floor(my / TILE))) mx = b.x + b.w / 2; // up against a wall
    const tx = player.x + player.w / 2, ty = player.y + player.h / 2;
    const dx = tx - mx, dy = ty - my;
    // Room overhead: up to the first solid row above the mouth.
    let roof = my;
    while (roof > 0 && !level.solidAt(Math.floor(mx / TILE), Math.floor((roof - 1) / TILE))) roof -= 1;
    const room = my - roof - 6;
    let T = Math.max(g.flight[0], Math.min(g.flight[1], Math.abs(dx) / 2));
    let vy = dy / T - (g.gravity * T) / 2;
    while (T > g.flight[0] && vy < 0 && (vy * vy) / (2 * g.gravity) > room) {
      T -= 2;
      vy = dy / T - (g.gravity * T) / 2;
    }
    for (let t = T; t <= g.flight[1]; t += 2) {
      const up = dy / t - (g.gravity * t) / 2;
      if (up < 0 && (up * up) / (2 * g.gravity) > room) break;
      if (!this.arcClear(mx, my, dx / t, up, t)) continue;
      T = t;
      vy = up;
      break;
    }
    this.addShot({
      kind: 'goo', hostile: true, damage: g.damage, radius: g.radius, gravity: g.gravity,
      x: mx, y: my, vx: dx / T, vy, life: T + 90, color: g.color,
    });
    this.spark(mx, my, g.color, 4);
    sfx.play('squelch');
  }

  // Whether goo sent off from (x, y) at (vx, vy) flies `ticks` ticks without hitting anything solid.
  arcClear(x, y, vx, vy, ticks) {
    for (let t = 0; t < ticks; t++) {
      vy += SHAMBLE.goo.gravity;
      x += vx;
      y += vy;
      if (this.level.solidAt(Math.floor(x / TILE), Math.floor(y / TILE), true)) return false;
    }
    return true;
  }

  // ---- the machines of Cisguard ---------------------------------------------

  // How far the middle of whoever is on screen is from the middle of `b`.
  offset(b, player) {
    return { dx: player.x + player.w / 2 - (b.x + b.w / 2), dy: player.y + player.h / 2 - (b.y + b.h / 2) };
  }

  // A toaster's or a popper's bound: one arc aimed somewhere round a place
  // (dx, dy) from its middle, short of it or past it, and never quite the
  // same height twice. `feet` is the height it comes down to, and `lead` how
  // fast the place is taken to have been moving since the aim was fixed.
  bound(b, m, dx, dy, feet, lead = 0) {
    let up = m.leap * (1 + (Math.random() * 2 - 1) * m.leapSpread);
    // A popper goes as high as its target is: the top of the arc is level with them.
    if (m.radius && dy < 0) up = Math.min(up, -Math.sqrt(2 * BEAST_GRAVITY * -dy) - BEAST_GRAVITY);
    // How long the arc takes to come down to `feet`, which may be well below
    // where it starts: it bounds off whatever it is standing on.
    const drop = feet - (b.y + b.h);
    let ticks = 0;
    for (let y = 0, vy = up; ticks < 240; ticks++) {
      vy = Math.min(MAX_FALL, vy + BEAST_GRAVITY);
      y += vy;
      if (vy > 0 && y >= drop) break;
    }
    ticks = Math.max(1, ticks);
    const aim = dx + lead * ((m.lock || 0) + ticks) + (Math.random() * 2 - 1) * m.wild;
    b.vy = up;
    b.leapVx = Math.max(-m.maxLeap, Math.min(m.maxLeap, aim / ticks));
    b.state = 'leap';
    b.flown = false;
    b.leapt = true;
    sfx.play('charge');
  }

  // A toaster, or a popper: the same but for how it aims, and what it does when it gets there.
  updateToaster(b, player) {
    const m = MACHINES[b.kind];
    const { dx, dy } = this.offset(b, player);
    if (b.state !== 'leap' && b.state !== 'lock' && b.state !== 'cool' && dx) b.facing = Math.sign(dx);

    if (b.state === 'idle') {
      if (this.view && this.onScreen(b) && this.inSight(b) && !player.dead) this.rouse(b);
    } else if (b.state === 'prime' && b.onGround) {
      if (b.bounced < m.bounces) {
        b.vy = m.bounce * (0.8 + Math.random() * 0.5);
        b.vx = (Math.random() < 0.5 ? -1 : 1) * m.jitter;
        b.bounced++;
      } else if (m.lock) {
        b.state = 'lock';
        b.timer = m.lock;
        b.vx = 0;
        b.aim = { x: player.x + player.w / 2, y: player.y + player.h / 2, feet: player.y + player.h, vx: player.vx * Math.random() };
        sfx.play('charge');
      } else this.bound(b, m, dx, dy, player.y + player.h);
    } else if (b.state === 'lock') {
      if (--b.timer <= 0) this.bound(b, m, b.aim.x - (b.x + b.w / 2), b.aim.y - (b.y + b.h / 2), b.aim.feet, b.aim.vx);
    } else if (b.state === 'cool') {
      if (this.tick % 9 === 0) this.sparks.push({ x: b.x + 3 + Math.random() * 8, y: b.y, vx: 0, vy: -0.5, life: 16, color: '#8a9098' }); // steam
      if (--b.timer <= 0) b.state = 'idle';
    }

    // Clipping the corner of something on the way up does not stop the bound.
    if (b.state === 'leap') b.vx = b.leapVx;
    this.moveBeast(b);

    if (m.radius && b.state !== 'idle' && this.touches(b, player)) {
      this.blowApart(b, player, m);
      return;
    }
    if (b.state === 'leap') {
      if (!b.onGround) b.flown = true;
      // Landing on someone is the slam too (a popper has no slam).
      const landed = b.onGround && b.flown;
      const onTop = !m.radius && this.touches(b, player);
      if (landed || onTop) {
        const cx = b.x + b.w / 2, feet = b.y + b.h;
        const caught = onTop || (m.slamReach && Math.abs(dx) < m.slamReach && Math.abs(player.y + player.h - feet) < 10);
        if (caught) this.hurtPlayer(player, m.damage, Math.sign(dx) || 1, b);
        if (landed) {
          this.spark(cx - 8, feet, '#c2c8d6', 5);
          this.spark(cx + 8, feet, '#c2c8d6', 5);
          sfx.play('pop');
          b.vx = 0;
          b.state = 'cool';
          b.timer = m.cool;
        }
      }
    }
  }

  updateRoller(b, player) {
    const m = MACHINES.roller, level = this.level;
    const { dx, dy } = this.offset(b, player);
    if (b.state === 'idle') {
      if (Math.abs(dx) < m.notice && Math.abs(dy) < 100 && !player.dead && this.inSight(b)) this.rouse(b);
    }
    const want = b.state === 'chase' && Math.abs(dx) > 4 ? Math.sign(dx) : 0;
    if (want) b.facing = want;

    // Along the ground at a steady clip. Where something is in the way it
    // rolls straight up the side of it, and over the top.
    b.vx = want * m.speed;
    if (want && level.rectHitsSolid(b.x + b.vx, b.y, b.w, b.h)) {
      b.vx = 0;
      b.vy = 0;
      if (!level.rectHitsSolid(b.x, b.y - m.speed, b.w, b.h)) b.y -= m.speed;
      b.onGround = false;
      b.stride += m.speed;
    } else {
      this.moveBeast(b);
      b.stride += Math.abs(b.vx);
    }

    // The probe arcs to anyone close enough.
    if (b.timer > 0) b.timer--;
    if (b.state === 'chase' && b.timer <= 0 && Math.hypot(dx, dy) < m.arc && this.hurtPlayer(player, m.damage, Math.sign(dx) || 1, b)) {
      b.timer = m.every;
      const px = player.x + player.w / 2, py = player.y + player.h / 2;
      for (let i = 1; i <= 4; i++) this.spark(b.x + b.w / 2 + (dx * i) / 4, b.y + (dy * i) / 4, '#7ae8ff', 1);
      this.spark(px, py, '#e8fbff', 5);
      sfx.play('zap');
    }
  }

  updateRobot(b, player) {
    const m = MACHINES.robot;
    const { dx, dy } = this.offset(b, player);
    let want = 0;
    if (b.chargeRest > 0) b.chargeRest--;

    if (b.state === 'idle') {
      if (Math.abs(dx) < m.notice && Math.abs(dy) < 90 && !player.dead) this.rouse(b);
    } else if (b.state === 'chase') {
      b.facing = Math.sign(dx) || b.facing;
      if (Math.abs(dx) < m.reach && Math.abs(dy) < 40 && !player.dead) {
        b.state = 'windup';
        b.timer = m.windup;
      } else if (!player.dead && b.onGround && !b.chargeRest && Math.abs(dx) >= m.chargeFrom && Math.abs(dx) <= m.chargeTo
        && Math.abs(player.y + player.h - (b.y + b.h)) < m.chargeDy) { // by their feet, so crouching a step down is no way out of it
        b.state = 'brace';
        b.timer = m.brace;
      } else want = Math.sign(dx);
    } else if (b.state === 'windup') {
      if (--b.timer <= 0) {
        // The arm comes down on whatever is in front of it.
        const x = b.facing > 0 ? b.x + b.w / 2 : b.x + b.w / 2 - m.reach - 6;
        const hit = !player.dead && player.x < x + m.reach + 6 && player.x + player.w > x && player.y < b.y + b.h && player.y + player.h > b.y - 6;
        if (hit) this.hurtPlayer(player, m.damage, b.facing, b);
        this.spark(b.facing > 0 ? b.x + b.w + 8 : b.x - 8, b.y + b.h, '#c2c8d6', 8);
        sfx.play('pop');
        b.state = 'recover';
        b.timer = m.recover;
      }
    } else if (b.state === 'recover') {
      if (--b.timer <= 0) b.state = 'chase';
    } else if (b.state === 'brace') {
      // Shaking where it stands, steam at its feet: the warning.
      if (this.tick % 6 === 0) this.spark(b.x + b.w / 2 - b.facing * 6, b.y + b.h - 2, '#c2c8d6', 2);
      if (--b.timer <= 0) {
        b.state = 'charge';
        b.vx = b.facing * m.run0;
        b.run = 0;
        sfx.play('rev');
      }
    } else if (b.state === 'charge' || b.state === 'skid') {
      return this.robotRun(b, player, m);
    } else if (b.state === 'stunned') {
      if (this.tick % 9 === 0) this.spark(b.x + b.w / 2, b.y + 2, '#7ae8ff', 1);
      if (--b.timer <= 0) {
        b.armour = m.armour;
        b.state = 'chase';
        b.chargeRest = m.chargeRest;
      }
    }

    this.walk(b, want, m.speed, m.accel, { hop: m.hop });
  }

  // The robot's charge, and the skid at the end of it. It goes straight on
  // the way it set out, faster every tick, until it hits someone, hits
  // something, comes to a drop of more than a tile, or has gone as far as it can.
  robotRun(b, player, m) {
    const dir = Math.sign(b.vx) || b.facing;
    const speed = Math.abs(b.vx);
    if (b.state === 'charge') {
      b.vx = dir * Math.min(m.runMax, speed + m.runAccel);
      b.run += Math.abs(b.vx);
      if (this.tick % 4 === 0) this.spark(b.x + b.w / 2 - dir * 8, b.y + b.h - 1, '#ffd9a0', 1); // its feet striking sparks
      if (!player.dead && player.invulnerable === 0 && this.hits(player, b.x, b.y, b.w, b.h)) {
        if (this.hurtPlayer(player, m.ramDamage, dir, b)) player.vx += dir * m.ramThrow;
        b.state = 'skid';
      } else {
        // Out of floor ahead, or out of breath: it skids.
        const ahead = dir > 0 ? b.x + b.w + 2 : b.x - 2;
        const col = Math.floor(ahead / TILE), row = Math.floor((b.y + b.h + 2) / TILE);
        // A step down of one tile is still floor, and on the way down one it just keeps going.
        const floorAhead = !b.onGround || this.level.solidAt(col, row) || this.level.solidAt(col, row + 1);
        if (!floorAhead || b.run >= m.runFar) b.state = 'skid';
      }
    } else {
      b.vx = dir * Math.max(0, speed - m.skid);
    }
    this.moveBeast(b);
    if (b.onGround) b.stride += Math.abs(b.vx);
    if (b.blocked && speed > 1) {
      this.robotCrashes(b, dir);
    } else if (b.blocked || (b.state === 'skid' && Math.abs(b.vx) < 0.05)) {
      // Stopped: at the end of a skid, or against something before it had
      // got going (too slow to hurt itself).
      b.vx = 0;
      b.state = 'recover';
      b.timer = m.recover;
      b.chargeRest = m.chargeRest;
    }
  }

  // It ran into something: stunned, and its armour is no use for a moment.
  robotCrashes(b, dir) {
    const m = MACHINES.robot;
    b.state = 'stunned';
    b.timer = m.stunned;
    b.vx = 0;
    b.armour = 0;
    this.spark(b.x + b.w / 2 + dir * 8, b.y + b.h / 2, '#ffffff', 10);
    sfx.play('crash');
  }

  // A crazed robot or a popper going off: `m` has the blast's radius and damage.
  blowApart(b, player, m) {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const px = player.x + player.w / 2, py = player.y + player.h / 2;
    if (!player.dead && Math.hypot(px - cx, py - cy) < m.radius) this.barred(b) ? this.ringPane(b, cy) : player.hurt(m.damage, Math.sign(px - cx) || 1, b);
    for (let i = 0; i < 4; i++) {
      const ex = cx + (Math.random() * 2 - 1) * m.radius * 0.6, ey = cy + (Math.random() * 2 - 1) * m.radius * 0.6;
      this.spark(ex, ey, '#ffffff', 6);
      this.spark(ex, ey, '#ffb040', 12);
      this.spark(ex, ey, '#c8302a', 8);
    }
    sfx.play('boom');
    b.hp = 0;
  }

  // A crazed robot: straight at the party, and when it is on them it lights
  // up and, a moment later, blows itself apart.
  updateCrazed(b, player) {
    const m = MACHINES.crazed;
    const { dx, dy } = this.offset(b, player);
    let want = 0;
    if (b.state === 'idle') {
      if (Math.abs(dx) < m.notice && Math.abs(dy) < 100 && !player.dead) this.rouse(b);
    } else {
      b.facing = Math.sign(dx) || b.facing;
      want = Math.abs(dx) > 4 ? Math.sign(dx) : 0;
      if (b.state === 'chase' && Math.abs(dx) < m.near && Math.abs(dy) < 40 && !player.dead) {
        b.state = 'fuse';
        b.timer = m.fuse;
        sfx.play('charge');
      } else if (b.state === 'fuse' && --b.timer <= 0) {
        this.blowApart(b, player, m);
        return;
      }
    }
    if (want && want === Math.sign(b.vx)) b.vy = this.leapFor(b, m.hop, m.climb) || b.vy;
    this.walk(b, want, m.speed, m.accel, { hop: m.hop });
  }

  // Where a hazard is in its cycle: 'live', 'warning' or null (quiet). For
  // a jet, `length` is how far the fire reaches just now, in pixels.
  hazardState(h) {
    const { t, cycle } = this.hazardClock(h);
    if (t >= cycle - h.warn) return { state: 'warning', length: 0, t };
    if (t >= h.on) return { state: null, length: 0, t };
    const grow = HAZARDS.jet.grow;
    const length = h.kind === 'jet' ? Math.round(h.reach * Math.min(1, (t + 1) / grow, (h.on - t) / grow)) : h.bottom - h.top;
    return { state: 'live', length, t };
  }

  // Its clock: `t` ticks into a cycle of `cycle`.
  hazardClock(h) {
    const own = h.pair || h;
    return (own.clock ||= { t: own.phase % own.every, cycle: own.every });
  }

  // A tick on. As it goes off, how long until the next time is settled.
  turnHazard(h) {
    if (h.pair) return;
    const c = this.hazardClock(h);
    if (++c.t < c.cycle) return;
    const [least, most] = HAZARD_QUIET, quiet = h.every - h.on - h.warn;
    c.t = 0;
    c.cycle = h.on + Math.round(quiet * (least + Math.random() * (most - least))) + h.warn;
  }

  // The level's arcs and jets: whoever is in one while it is live is hurt.
  updateHazards(player) {
    const view = this.view;
    for (const h of this.level.hazards || []) this.turnHazard(h);
    for (const h of this.level.hazards || []) {
      const { state, length, t } = this.hazardState(h);
      const seen = !view || (h.x > view.x - 16 && h.x < view.x + view.w + 16);
      if (seen && state === 'warning' && t === this.hazardClock(h).cycle - h.warn && h.kind === 'arc') sfx.play('static', h.warn / 60);
      if (state !== 'live') continue;
      if (seen && t === 0) { if (h.kind === 'arc') sfx.play('arc', h.on / 60); else sfx.play('jet'); }
      const half = HAZARDS[h.kind].halfWidth;
      const y0 = h.kind === 'arc' || h.from === 'ceiling' ? h.top : h.bottom - length;
      const y1 = h.kind === 'arc' || h.from === 'floor' ? h.bottom : h.top + length;
      if (!player.dead && player.x < h.x + half && player.x + player.w > h.x - half && player.y < y1 && player.y + player.h > y0) {
        const hit = player.hurt(HAZARDS[h.kind].damage, Math.sign(player.x + player.w / 2 - h.x) || 1, h);
        if (hit && h.kind === 'arc') this.spark(player.x + player.w / 2, player.y + player.h / 2, '#e8fbff', 6);
      }
    }
  }

  // Builders that keep coming, on the way to an override: one more from
  // just off one side of the screen, then the other, whichever has room.
  streamBuilder(st, view) {
    if (this.beasts.filter((b) => b.kind === 'builder' && b.state !== 'wreck').length >= st.max || this.crowded(this.player)) return;
    const m = ASSEMBLERS.builder;
    this.streamSide = !this.streamSide;
    for (const left of [this.streamSide, !this.streamSide]) {
      const x = left ? view.x - m.w - 4 : view.x + view.w + 4;
      if (x < TILE || x + m.w > this.level.pixelWidth - TILE || this.level.rectHitsSolid(x, st.floor - m.h, m.w, m.h)) continue;
      this.addBeast('builder', x, st.floor);
      this.beasts[this.beasts.length - 1].state = 'chase';
      return;
    }
  }

  // ---- Genesis (CORE) ------------------------------------------------------

  core() { return this.beasts.find((b) => b.kind === 'core') || null; }
  corePhase(b) { return CORE.phases.filter((p) => b.hp <= b.maxHp * p).length; }

  // The plate covering a direction from the core, if one does.
  plateAcross(a) {
    return this.beasts.find((p) => p.kind === 'plate' && p.state === 'orbit' && p.grown >= 1
      && Math.abs(Math.atan2(Math.sin(p.angle - a), Math.cos(p.angle - a))) < CORE.arc / 2) || null;
  }
  plateTowards(core, at) { return this.plateAcross(Math.atan2(at.y - (core.y + 16), at.x - (core.x + 16))); }
  // The plate at a point, if there is one.
  plateAt(x, y) {
    if (this.level.kind !== 'core') return null;
    const core = this.core();
    if (!core || core.kneeling) return null;
    const dx = x - (core.x + 16), dy = y - (core.y + 16);
    return Math.abs(Math.hypot(dx, dy) - CORE.plateR) <= CORE.thick / 2 + 1 ? this.plateAcross(Math.atan2(dy, dx)) : null;
  }
  // Something ringing off a plate.
  ring(x, y, plate = this.plateAt(x, y)) {
    if (plate) numbers.hurt(plate, 0);
    this.spark(x, y, '#ffffff', 3);
    this.spark(x, y, '#7ae8ff', 2);
    sfx.play('field');
  }

  addPlate(core, slot, grown) {
    this.beasts.push({
      kind: 'plate', slot, state: 'orbit', grown, angle: 0, x: core.x, y: core.y, w: 14, h: 14, vx: 0, vy: 0, facing: 1,
      hp: 1, maxHp: 1, armour: 0, hurtFlash: 0, timer: 0, pack: null, swarm: null,
    });
    this.movePlate(core, this.beasts[this.beasts.length - 1]);
  }
  movePlate(core, p) {
    p.angle = core.spin + (p.slot / CORE.plates) * Math.PI * 2;
    p.x = core.x + 16 + Math.cos(p.angle) * CORE.plateR - p.w / 2;
    p.y = core.y + 16 + Math.sin(p.angle) * CORE.plateR - p.h / 2;
  }
  // One that is no longer going round, torn off, is gone once it has come down.
  updatePlate(p) {
    if (p.state !== 'orbit') p.hp = 0;
  }

  updateCore(b, player) {
    const at = this.corePhase(b), cx = b.x + 16, cy = b.y + 16;
    if (!b.slots) {
      b.slots = Array(CORE.plates).fill(0);
      b.spin = 0;
      b.move = -1;
      b.wait = 90; // a moment to take it in
      b.floorWait = CORE.floor.every;
      for (let i = 0; i < CORE.plates; i++) this.addPlate(b, i, 1);
    }
    if (at !== b.phase) {
      if (b.phase !== undefined && at > b.phase) { this.spark(cx, cy, '#a8f0ff', 24); sfx.play('shatter'); }
      b.phase = at;
    }
    b.spin += CORE.spin[at];
    // The plates: one that has been torn off is grown again after a while.
    for (let i = 0; i < CORE.plates; i++) {
      const on = this.beasts.find((p) => p.kind === 'plate' && p.slot === i && p.state === 'orbit' && !p.grip && !p.thrown);
      if (on) { on.grown = Math.min(1, on.grown + 1 / 30); this.movePlate(b, on); continue; }
      if (!b.slots[i]) b.slots[i] = CORE.regrow;
      else if (--b.slots[i] === 0) this.addPlate(b, i, 0);
    }
    if (player.dead) return;
    if (Math.hypot(player.x + player.w / 2 - cx, player.y + player.h / 2 - cy) < CORE.r + 8) player.hurt(CORE.touch, Math.sign(player.x + player.w / 2 - cx) || 1, b);
    const px = player.x + player.w / 2, py = player.y + player.h / 2, S = CORE.still;
    if (!b.seen || Math.hypot(px - b.seen.x, py - b.seen.y) > S.near) b.seen = { x: px, y: py, t: 0 };
    else if (++b.seen.t >= S.after && (b.seen.t - S.after) % S.every === 0) { this.orb(cx, cy, Math.atan2(py - cy, px - cx), S.speed); sfx.play('zap'); }
    // What comes out of it, in turn. In the last phase the beams come with something else as well.
    if (b.wait > 0) { b.wait--; b.t = 0; } else {
      if (!b.t) { b.move = (b.move + 1) % CORE_MOVES[at].length; b.doing = CORE_MOVES[at][b.move]; b.ran = at; b.a = Math.random() * Math.PI * 2; b.way = Math.random() < 0.5 ? -1 : 1; }
      b.t++;
      if (this.coreMove(b, player, b.doing, b.ran, cx, cy)) { b.wait = CORE.rest[at]; b.t = 0; }
    }
    // The floor, from the second phase on, whatever else it is doing.
    if (at > 0 && !this.live && --b.floorWait <= 0) { this.live = { t: 0 }; b.floorWait = CORE.floor.every; sfx.play('charge'); }
  }

  orb(cx, cy, a, speed) {
    this.addShot({
      kind: 'orb', hostile: true, damage: CORE.orb.damage, x: cx + Math.cos(a) * CORE.r, y: cy + Math.sin(a) * CORE.r,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: CORE.orb.life, color: '#a8f0ff', radius: 2,
    });
  }

  // One tick, `b.t` in, of what it is doing. True once it is done.
  coreMove(b, player, doing, at, cx, cy) {
    const t = b.t - 1, m = CORE[doing];
    const toward = Math.atan2(player.y + player.h / 2 - cy, player.x + player.w / 2 - cx);
    if (doing === 'spiral') {
      if (t % m.every[at] === 0) {
        for (let i = 0; i < m.arms[at]; i++) this.orb(cx, cy, b.a + (i / m.arms[at]) * Math.PI * 2, m.speed);
        b.a += m.turn * b.way;
        if (t % (m.every[at] * 3) === 0) sfx.play('zap');
      }
      return b.t >= m.ticks[at];
    }
    if (doing === 'burst') {
      if (t % m.every === 0) {
        // The gap is off to one side of whoever is on screen: near enough to get to.
        const gap = toward + (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.5);
        for (let i = 0; i < m.count; i++) if (i >= m.gap) this.orb(cx, cy, gap + ((i - (m.gap - 1) / 2) / m.count) * Math.PI * 2, m.speed);
        sfx.play('pop');
      }
      return b.t >= m.volleys[at] * m.every;
    }
    if (doing === 'aimed') {
      if (t % m.every === 0) { for (let i = 0; i < m.fan; i++) this.orb(cx, cy, toward + (i - (m.fan - 1) / 2) * m.spread, m.speed); sfx.play('zap'); }
      return b.t >= m.volleys[at] * m.every;
    }
    // The beams start well clear of whoever is on screen, and sweep toward them the short way.
    if (t === 0) {
      const n = m.beams[at];
      for (let i = 0; i < n; i++) this.beams.push({ a: toward - b.way * (n === 3 ? 0.9 : 1.1) + (i / n) * Math.PI * 2, turn: b.way * m.sweep, t: 0, warn: m.warn, ticks: m.ticks[at] });
      sfx.play('charge');
    }
    if (at === 2 && t > m.warn && t % 40 === 0) for (let i = 0; i < 2; i++) this.orb(cx, cy, toward + (i - 0.5) * 0.5, m.speed);
    return b.t >= m.warn + m.ticks[at];
  }

  // The beams and the floor.
  updateCoreThings(player) {
    const core = this.level.kind === 'core' && this.core();
    if (!core) return;
    const cx = core.x + 16, cy = core.y + 16, F = CORE.floor;
    for (const l of this.beams) {
      if (++l.t < l.warn) continue;
      if (l.t === l.warn) sfx.play('rush');
      l.a += l.turn;
      if (player.dead) continue;
      // The nearest point of whoever is on screen to the line, near enough: their middle, their head and their feet.
      const ux = Math.cos(l.a), uy = Math.sin(l.a), px = player.x + player.w / 2 - cx;
      for (const y of [player.top + 4, player.y + player.h / 2, player.y + player.h - 4]) {
        const py = y - cy, along = px * ux + py * uy, off = Math.abs(px * uy - py * ux);
        if (along > CORE.r && off < CORE.beam.half + 3) { player.hurt(CORE.beam.damage, Math.sign(px) || 1, l); break; }
      }
    }
    this.beams = this.beams.filter((l) => l.t < l.warn + l.ticks);
    if (this.live) {
      const t = ++this.live.t, floor = (this.level.height - 2) * TILE;
      if (t === F.warn) sfx.play('zap');
      if (t >= F.warn && t % 30 === 0) sfx.play('zap');
      if (t >= F.warn && !player.dead && player.y + player.h > floor - F.up) player.hurt(F.damage, Math.sign(cx - player.x) || 1, this.live);
      if (t >= F.warn + F.ticks) this.live = null;
    }
  }

  // Another party has come in after the last was lost: it has back half of what it had lost.
  coreRecovers() {
    const b = this.core();
    if (!b || b.kneeling) return;
    this.mend(b, (b.maxHp - b.hp) / 2);
    b.wait = 120;
    b.t = 0;
    this.shots = this.shots.filter((s) => !s.hostile);
    this.beams = [];
    this.live = null;
    this.spark(b.x + 16, b.y + 16, '#5aff9a', 30);
  }

  // Beaten: everything it had in the air goes out, and its armour falls off it.
  coreFalls(b) {
    b.hp = 1;
    b.kneeling = true;
    this.coreDown = 1;
    this.shots = this.shots.filter((s) => !s.hostile);
    this.beams = [];
    this.live = null;
    for (const p of this.beasts) if (p.kind === 'plate' && p.state === 'orbit') Object.assign(p, { state: 'off', thrown: 'tumbling', vx: Math.cos(p.angle) * 2.5, vy: -2 });
    sfx.play('shatter');
  }

  drawCoreThings(ctx, camX) {
    const b = this.level.kind === 'core' && this.core();
    if (!b) return;
    const cx = Math.round(b.x + 16 - camX), cy = Math.round(b.y + 16), tick = this.tick;
    const disc = (r, colour) => { ctx.fillStyle = colour; for (let j = -r; j < r; j++) { const h = Math.round(Math.sqrt(r * r - (j + 0.5) ** 2)); ctx.fillRect(cx - h, cy + j, h * 2, 1); } };
    // A line out from the core, `half` pixels either side of it, as far as the walls.
    const line = (a, half, colour, dashed) => {
      ctx.fillStyle = colour;
      const ux = Math.cos(a), uy = Math.sin(a), flat = Math.abs(ux) > Math.abs(uy);
      for (let d = CORE.r; d < 260; d++) {
        if (dashed && (d + tick) % 8 < 4) continue;
        const x = Math.round(cx + ux * d), y = Math.round(cy + uy * d);
        if (flat) ctx.fillRect(x, y - half, 1, half * 2 + 1); else ctx.fillRect(x - half, y, half * 2 + 1, 1);
      }
    };
    if (this.live) {
      const t = this.live.t, y = (this.level.height - 2) * TILE, on = t >= CORE.floor.warn;
      for (let x = 0; x < VIEW_W; x += 4) {
        const h = on ? 3 + Math.floor(Math.abs(Math.sin(x * 1.7 + tick * 0.9)) * 7) : (x / 4 + Math.floor(tick / 4)) % 5 === 0 ? 3 : 1;
        ctx.fillStyle = on ? (x / 4 + tick) % 3 ? '#7ae8ff' : '#ffffff' : '#3a9ad0';
        ctx.fillRect(x, y - h, on ? 2 : 3, h);
      }
    }
    for (const l of this.beams) {
      if (l.t < l.warn) { line(l.a, 0, 'rgba(255, 90, 106, 0.8)', true); continue; }
      const thin = l.t > l.warn + l.ticks - 8;
      if (!thin) line(l.a, CORE.beam.half, 'rgba(255, 90, 106, 0.55)');
      line(l.a, thin ? 0 : 1, '#ffe8ec');
    }
    // The core: blue, going to red as it is hurt; coming apart, white.
    const hurt = 1 - b.hp / b.maxHp, going = b.kneeling ? Math.min(1, this.coreDown / CORE.last) : 0;
    const beat = Math.round(Math.sin(tick / (b.phase === 2 ? 5 : 11)) * 1.5);
    const mix = (from, to, k) => `rgb(${from.map((v, i) => Math.round(v + (to[i] - v) * k)).join(', ')})`;
    const shake = going ? (tick % 2 ? 1 : -1) : 0;
    ctx.save();
    ctx.translate(shake, 0);
    disc(CORE.r + 4 + beat, 'rgba(90, 190, 255, 0.18)');
    disc(CORE.r, '#0b1420');
    disc(CORE.r - 2, mix([42, 122, 176], [176, 42, 74], b.kneeling ? 1 : hurt));
    disc(CORE.r - 6 + beat, mix([122, 224, 255], [255, 122, 138], b.kneeling ? 1 : hurt));
    disc(CORE.r - 11 + beat, b.hurtFlash > 0 ? '#ffd9a0' : '#ffffff');
    if (going) disc(Math.max(1, Math.round((CORE.r - 2) * going)), '#ffffff');
    if (going) for (let i = 0; i < 9; i++) if ((i * 0.1) < going) line(i * 2.4 + 0.3, 0, `rgba(255, 255, 255, ${(0.7 * going).toFixed(2)})`);
    ctx.restore();
    // The plates: curved, drawn a dot at a time; one in Jasper's hands is only a piece of metal.
    for (const p of this.beasts) {
      if (p.kind !== 'plate') continue;
      if (p.state !== 'orbit' || p.grip || p.thrown) {
        const x = Math.round(p.x - camX), y = Math.round(p.y);
        ctx.fillStyle = '#16121f'; ctx.fillRect(x, y + 3, 14, 8);
        ctx.fillStyle = '#8a90a4'; ctx.fillRect(x + 1, y + 4, 12, 6);
        ctx.fillStyle = '#e8ecf4'; ctx.fillRect(x + 1, y + 4, 12, 1);
        continue;
      }
      ctx.globalAlpha = 0.25 + 0.75 * p.grown;
      const half = (CORE.arc / 2) * p.grown;
      for (let d = -CORE.thick / 2; d <= CORE.thick / 2; d++) {
        const r = CORE.plateR + d;
        ctx.fillStyle = d === CORE.thick / 2 ? '#e8ecf4' : d === -CORE.thick / 2 ? '#16121f' : '#6a7084';
        for (let a = -half; a <= half; a += 0.6 / r) ctx.fillRect(Math.round(cx + Math.cos(p.angle + a) * r), Math.round(cy + Math.sin(p.angle + a) * r), 1, 1);
      }
      ctx.globalAlpha = 1;
    }
  }

  // ---- the assemblers of Soltaris (ASSEMBLERS) -----------------------------

  // Its health has run out: it goes down where it is, with as much again to
  // take off it before it is gone.
  breakDown(b) {
    const m = specOf(b.kind);
    b.hp = b.maxHp;
    b.state = 'wreck';
    b.thrown = b.grip = null;
    b.armour = 0;
    b.vx *= 0.4;
    b.y += b.h - m.fallenH;
    b.h = m.fallenH;
    const cx = b.x + b.w / 2;
    this.spark(cx, b.y, '#ffffff', 6);
    this.spark(cx, b.y, '#ffb040', 10);
    sfx.play('pop');
  }

  lieBroken(b) {
    b.vx *= 0.8;
    this.moveBeast(b);
    if (this.tick % 40 === 0) this.spark(b.x + b.w / 2, b.y, '#7ae8ff', 1);
  }

  // A mender has put it back together. (Unless there is no longer room for it to stand.)
  getUp(b) {
    const m = specOf(b.kind);
    if (this.level.rectHitsSolid(b.x, b.y + b.h - m.h, m.w, m.h)) return;
    b.y += b.h - m.h;
    b.h = m.h;
    b.hp = 0; // broken: all of its health is new
    this.mend(b, b.maxHp);
    b.armour = m.armour;
    b.state = 'chase';
    b.timer = 0;
    this.spark(b.x + b.w / 2, b.y + b.h / 2, '#5aff9a', 12);
    sfx.play('rev');
  }

  // A builder: a melee machine that now and then stops to charge a bolt
  // (ASSEMBLERS.builder.zap).
  updateBuilder(b, player) {
    const m = ASSEMBLERS.builder, z = m.zap;
    // From its torch, held up, to the middle of whoever is on screen.
    const x0 = b.x + b.w / 2 + b.facing * 5, y0 = b.y - 2;
    const x1 = player.x + player.w / 2, y1 = player.y + player.h / 2;
    const gap = Math.abs(x1 - (b.x + b.w / 2)) - (b.w + player.w) / 2; // between the two of them
    const reaches = () => !player.dead && gap <= z.range && Math.abs(y1 - y0) <= z.range && this.lineOfSight(x0, y0, x1, y1);
    if (b.state === 'charging') {
      b.facing = Math.sign(x1 - x0) || b.facing;
      if (--b.timer <= 0) {
        const barred = this.barred(b), hit = !barred && reaches();
        if (barred && reaches()) this.ringPane(b, y0);
        // Out of reach or behind something, it goes to ground just ahead.
        this.bolts.push(hit ? { x0, y0, x1, y1, t: z.show } : { x0, y0, x1: x0 + b.facing * 14, y1: b.y + b.h, t: z.show });
        if (hit && player.hurt(z.damage, b.facing, b)) this.spark(x1, y1, '#e8fbff', 6);
        sfx.play('zap');
        b.state = 'recover';
        b.timer = m.recover;
        b.zapWait = z.every;
      }
      this.walk(b, 0, m.speed, m.accel);
      return;
    }
    // Not all at once: each starts at its own point in the wait.
    b.zapWait = Math.max(0, (b.zapWait ?? 30 + Math.floor(Math.random() * z.every)) - 1);
    if (b.state === 'chase' && b.zapWait === 0 && b.onGround && gap > m.reach && reaches()
      && this.beasts.filter((o) => o.state === 'charging').length < z.atOnce) {
      b.state = 'charging';
      b.timer = z.charge;
      sfx.play('charge');
    }
    this.updateMelee(b, player, m);
  }

  // A builder charging, its torch brighter and brighter; a fabricator, light
  // crawling all over it; and the bolts.
  drawBolts(ctx, camX) {
    const z = ASSEMBLERS.builder.zap;
    for (const b of this.beasts) {
      if (b.state === 'shock') {
        const k = 1 - b.shock / ASSEMBLERS.fabricator.zap.charge, x = Math.round(b.x - camX), y = Math.round(b.y);
        ctx.fillStyle = `rgba(122, 232, 255, ${(0.12 + 0.35 * k).toFixed(2)})`;
        ctx.fillRect(x - 3, y - 4, b.w + 6, b.h + 4);
        for (let i = 0; i < 4 + 8 * k; i++) {
          const s = Math.sin(i * 12.9 + Math.floor(this.tick / 3) * 78.2) * 43758.5, u = s - Math.floor(s);
          ctx.fillStyle = i % 2 ? '#ffffff' : '#7ae8ff';
          ctx.fillRect(x - 3 + Math.round(u * (b.w + 4)), y - 4 + Math.round((u * 7.3 % 1) * b.h), 2 + i % 3, 1);
        }
        continue;
      }
      if (b.state !== 'charging') continue;
      const k = 1 - b.timer / z.charge, r = 2 + Math.round(5 * k);
      const x = Math.round(b.x + b.w / 2 + b.facing * 5 - camX), y = Math.round(b.y) - 2;
      ctx.fillStyle = `rgba(122, 232, 255, ${(0.2 + 0.35 * k).toFixed(2)})`;
      ctx.fillRect(x - r, y - r + 1, r * 2, r * 2 - 2);
      ctx.fillRect(x - r + 1, y - r, r * 2 - 2, r * 2);
      ctx.fillStyle = Math.floor(this.tick / (k > 0.6 ? 2 : 4)) % 2 ? '#ffffff' : '#7ae8ff';
      ctx.fillRect(x - 1, y - 1, 3, 3);
      const a = this.tick / 5; // a spark going round it
      ctx.fillRect(Math.round(x + Math.cos(a) * (r + 2)), Math.round(y + Math.sin(a) * (r + 2)), 1, 1);
    }
    for (const l of this.bolts) {
      const n = Math.max(3, Math.ceil(Math.hypot(l.x1 - l.x0, l.y1 - l.y0) / 6));
      let px = l.x0, py = l.y0;
      for (let i = 1; i <= n; i++) {
        const j = i < n ? Math.sin(i * 12.9 + Math.floor(l.t / 2) * 78.2) * 5 : 0;
        const x = l.x0 + (l.x1 - l.x0) * i / n, y = l.y0 + (l.y1 - l.y0) * i / n + j;
        for (let s = 0; s < 6; s++) {
          ctx.fillStyle = l.t % 4 < 2 ? '#ffffff' : '#7ae8ff';
          ctx.fillRect(Math.round(px + (x - px) * s / 6 - camX), Math.round(py + (y - py) * s / 6), 2, 2);
        }
        px = x; py = y;
      }
    }
  }

  // Whether there are as many machines round whoever is on screen as there
  // should be (CROWD). For a fabricator (`maker`) neither it nor the drones
  // count: they have their own limit (`most`).
  crowded(player, maker = null) {
    const px = player.x + player.w / 2;
    return this.beasts.filter((o) => (ASSEMBLERS[o.kind] || (o.kind === 'drone' && !maker)) && o !== maker && o.kind !== 'panel' && o.state !== 'wreck' && o.state !== 'idle'
      && Math.abs(o.x + o.w / 2 - px) < CROWD.reach).length >= CROWD.most;
  }

  updateMender(b, player) {
    const m = ASSEMBLERS.mender;
    const middle = (o) => o.x + o.w / 2;
    let job = null;
    for (const o of this.beasts) {
      if (o.state !== 'wreck' || o.hp <= 0) continue;
      if (!job || Math.abs(middle(o) - middle(b)) < Math.abs(middle(job) - middle(b))) job = o;
    }
    let want = 0;
    if (job) {
      const dx = middle(job) - middle(b), dy = job.y + job.h - (b.y + b.h);
      if (Math.abs(dx) < m.near && Math.abs(dy) < TILE) {
        if (b.state !== 'mend' || b.job !== job) { b.state = 'mend'; b.job = job; b.timer = m.mend; }
        b.facing = Math.sign(dx) || b.facing;
        if (this.tick % 5 === 0) this.spark(middle(job), job.y, this.tick % 2 ? '#5aff9a' : '#e8fbff', 1);
        if (--b.timer <= 0) { b.state = 'chase'; b.job = null; this.getUp(job); }
      } else {
        b.state = 'chase';
        want = Math.sign(dx);
      }
    } else {
      // Nothing to do: out of the way, but not far.
      b.state = 'chase';
      const dx = middle(player) - middle(b), off = Math.abs(dx);
      want = off < m.shy ? -Math.sign(dx) || 1 : off > m.shy * 2 ? Math.sign(dx) : 0;
    }
    if (want) b.facing = want;
    if (this.atEdge(b, want)) want = 0;
    this.walk(b, want, m.speed, m.accel, { hop: m.hop });
  }

  updateFabricator(b, player) {
    const m = ASSEMBLERS.fabricator;
    const { dx } = this.offset(b, player);
    let want = 0;
    b.zapWait = Math.max(0, (b.zapWait || 0) - 1);
    // How far whoever is on screen is from the nearest part of it.
    const off = Math.hypot(Math.max(b.x - player.x - player.w, player.x - b.x - b.w, 0), Math.max(b.y - player.y - player.h, player.y - b.y - b.h, 0));
    if (b.state === 'chase' && b.zapWait === 0 && off < m.zap.near && !player.dead) {
      b.state = 'shock';
      b.shock = m.zap.charge;
      sfx.play('charge');
    }
    if (b.state === 'idle') {
      if (Math.abs(dx) < m.notice && !player.dead) { this.rouse(b); b.timer = Math.floor(m.every * 0.6); }
    } else if (b.state === 'shock') {
      if (--b.shock <= 0) this.fabricatorShocks(b, player, off, Math.sign(dx) || b.facing);
    } else if (b.state === 'chase') {
      b.facing = Math.sign(dx) || b.facing;
      if (Math.abs(dx) < m.shy) want = -Math.sign(dx) || 1;
      if (++b.timer >= m.every && !player.dead && this.beasts.filter((o) => o.kind === 'drone').length < m.most && !this.crowded(player, b)) {
        b.state = 'tell';
        b.timer = m.tell;
        sfx.play('charge');
      }
    } else if (b.state === 'tell' && --b.timer <= 0) {
      this.addBeast('drone', b.x + b.w / 2 - DRONE_W / 2, b.y - DRONE_H - 2, 'made');
      const d = this.beasts[this.beasts.length - 1];
      d.state = 'chase';
      d.vy = -1.5;
      this.spark(b.x + b.w / 2, b.y, '#ffb040', 8);
      b.state = 'chase';
      b.timer = 0;
    }
    if (this.atEdge(b, want)) want = 0;
    this.walk(b, want, m.speed, m.accel);
  }

  // The fabricator lets go of its charge, all round it.
  fabricatorShocks(b, player, off, dir) {
    const z = ASSEMBLERS.fabricator.zap, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + (i / 8) * Math.PI; // over it, from one side to the other
      this.bolts.push({ x0: cx + Math.cos(a) * 12, y0: cy + Math.sin(a) * 12, x1: cx + Math.cos(a) * (z.range + b.w / 2), y1: cy + 8 + Math.sin(a) * (z.range + b.h / 2 + 8), t: 10 });
    }
    sfx.play('zap');
    sfx.play('crack');
    b.state = 'chase';
    b.zapWait = z.every;
    if (player.dead || off > z.range || !this.lineOfSight(cx, b.y + 4, player.x + player.w / 2, player.y + player.h / 2)) return;
    if (this.hurtPlayer(player, z.damage, dir, b)) {
      player.vx = dir * z.throwX;
      player.vy = z.throwY;
      this.spark(player.x + player.w / 2, player.y + player.h / 2, '#e8fbff', 10);
    }
  }

  // The rigger (ASSEMBLERS): along the ceiling to get ahead of whoever is
  // on screen, down its cable into their way, and back up.
  updateRigger(b, player) {
    const m = ASSEMBLERS.rigger, level = this.level;
    const mid = b.x + b.w / 2, roofAt = (x) => level.solidAt(Math.floor(x / TILE), Math.floor((b.y - 1) / TILE));
    if (b.state === 'idle') {
      if (Math.abs(this.offset(b, player).dx) < m.notice && !player.dead) this.rouse(b);
      return;
    }
    // How they are moving, evened out: Thomas goes along in jerks when he
    // rides his shotgun, and up and down.
    const py = player.y + player.h / 2;
    b.seen = b.seen || { vx: player.vx, y: py };
    b.seen.vx += (player.vx - b.seen.vx) * 0.12;
    b.seen.y += (py - b.seen.y) * 0.12;
    if (b.state === 'chase') {
      // Off the ceiling (knocked down, or mended): up it goes.
      if (!roofAt(mid)) { b.state = 'climb'; return; }
      b.vy = 0;
      b.timer = Math.max(0, b.timer - 1);
      // Ahead of them, by as far as they will come while it lets itself down
      // to their height, which is sooner for someone in the air, and a
      // little more. Over them, if they are not going anywhere.
      const way = Math.abs(b.seen.vx) > 0.4 ? Math.sign(b.seen.vx) : 0;
      const down = m.tell + Math.max(0, b.seen.y - (b.y + b.h / 2)) / m.lower;
      const ahead = Math.max(-m.lead, Math.min(m.lead, b.seen.vx * down + way * m.room));
      const dx = player.x + player.w / 2 + ahead - mid;
      const top = Math.max(m.speed, Math.abs(b.seen.vx) + m.gain);
      const want = player.dead ? 0 : Math.max(-top, Math.min(top, b.seen.vx + (Math.abs(dx) < 3 ? 0 : Math.max(-1, Math.min(1, dx / 14)) * m.speed)));
      b.vx += Math.max(-m.accel * 2, Math.min(m.accel * 2, want - b.vx));
      if (b.vx) b.facing = Math.sign(b.vx);
      const x = b.x + b.vx, front = b.vx > 0 ? x + b.w : x;
      if (roofAt(front) && !level.rectHitsSolid(x, b.y, b.w, b.h)) b.x = x; else b.vx = 0;
      b.stride += Math.abs(b.vx);
      // One at a time, or there is no way out from under them.
      const others = this.beasts.some((o) => o !== b && o.kind === 'rigger' && (o.state === 'tell' || o.state === 'hang'));
      if (!player.dead && Math.abs(dx) < 7 && b.timer === 0 && !others) { b.state = 'tell'; b.timer = m.tell; b.vx = 0; sfx.play('clanks'); }
    } else if (b.state === 'tell') {
      if (this.tick % 4 === 0) this.spark(mid, b.y, '#ffd9a0', 1);
      if (--b.timer <= 0) { b.state = 'hang'; b.timer = m.hang; b.down = false; }
    } else if (b.state === 'hang') {
      // Down the cable to their height, quickly, and then up and down with them.
      b.vx = b.vy = 0;
      const off = py - (b.y + b.h / 2), most = b.down ? m.follow : m.lower;
      const step = Math.max(-most, Math.min(most, off));
      if (!level.rectHitsSolid(b.x, b.y + step, b.w, b.h)) b.y += step; else b.down = true;
      if (Math.abs(off) <= most) b.down = true;
      if (!player.phased && this.touches(b, player)) {
        // In the way: it burns, and they are put back on the side they came from.
        const side = Math.sign(player.x - player.vx + player.w / 2 - mid) || -b.facing;
        this.hurtPlayer(player, m.damage, side, b);
        if (b.thrown) return; // sent back at it
        const x = side < 0 ? b.x - player.w : b.x + b.w;
        if (!level.rectHitsSolid(x, player.y, player.w, player.h)) { player.x = x; if (player.vx * side < 0) player.vx = 0; }
      }
      if (--b.timer <= 0 || player.dead || Math.abs(player.x + player.w / 2 - mid) > m.lost) b.state = 'climb';
    } else if (b.state === 'climb') {
      // On its cable.
      b.vx = b.vy = 0;
      if (level.rectHitsSolid(b.x, b.y - m.climb, b.w, b.h)) {
        b.y = Math.floor(b.y / TILE) * TILE;
        if (roofAt(mid)) { b.state = 'chase'; b.timer = m.rest; } else b.x += b.x % TILE < TILE / 2 ? -1 : 1; // the edge of something: round it
      } else b.y -= m.climb;
    }
  }

  drawRigger(ctx, b, camX) {
    const m = ASSEMBLERS.rigger, x = Math.round(b.x - camX) - 2;
    if (x < -24 || x > VIEW_W + 8) return;
    const wreck = b.state === 'wreck', down = !!b.thrown;
    const shake = b.state === 'tell' ? (Math.floor(this.tick / 2) % 2 ? 1 : -1) : 0;
    const y = wreck ? Math.round(b.y + b.h) - m.spriteH + 1 : Math.round(b.y) - 1;
    if (b.state === 'climb' || b.state === 'hang') {
      // Its cable, up to the ceiling.
      let top = Math.floor(b.y / TILE);
      while (top > 0 && !this.level.solidAt(Math.floor((b.x + b.w / 2) / TILE), top)) top--;
      ctx.fillStyle = '#9aa2c0';
      ctx.fillRect(x + 10, (top + 1) * TILE, 1, Math.max(0, y - (top + 1) * TILE + 2));
    }
    if (b.state === 'tell') {
      // Where it is about to come down.
      ctx.fillStyle = `rgba(255, 90, 60, ${Math.floor(this.tick / 3) % 2 ? 0.4 : 0.2})`;
      let floor = Math.floor((b.y + b.h) / TILE);
      while (floor < this.level.height && !this.level.solidAt(Math.floor((b.x + b.w / 2) / TILE), floor)) floor++;
      ctx.fillRect(x + 2, floor * TILE - 2, 16, 2);
    }
    const frame = wreck ? 3 : b.state === 'tell' || b.state === 'hang' ? 2 : Math.floor(b.stride / 5) % 2;
    ctx.save();
    ctx.translate(x + shake, y);
    if (down) { ctx.translate(0, m.spriteH); ctx.scale(1, -1); } // on its back
    ctx.drawImage(this.sprites.rigger, frame * m.spriteW, 0, m.spriteW, m.spriteH, 0, 0, m.spriteW, m.spriteH);
    if (b.hurtFlash > 0) { ctx.globalAlpha = 0.6; ctx.fillStyle = '#ffffff'; ctx.fillRect(3, wreck ? 12 : 4, 14, wreck ? 4 : 10); }
    ctx.restore();
    if (b.grip === 'held') { ctx.fillStyle = 'rgba(150, 170, 255, 0.85)'; ctx.fillRect(x + 1, y + Math.floor(this.tick / 4) % 14, 1, 1); ctx.fillRect(x + 18, y + 14 - Math.floor(this.tick / 4) % 14, 1, 1); }
  }

  updatePanel(b, player) {
    const m = ASSEMBLERS.panel;
    b.timer++;
    if (b.state === 'idle') {
      if (b.delay != null ? b.timer < b.delay : Math.abs(this.offset(b, player).dx) > (b.roof ? m.roofNear : m.near)) return; // a duct sooner, or they would be past it
      b.state = 'rattle';
      b.timer = 0;
      sfx.play('clanks');
    } else if (b.state === 'rattle') {
      if (b.timer < m.rattle) return;
      b.state = 'open';
      b.timer = m.gap - m.first;
      sfx.play('crash');
    }
    if (b.state !== 'open' || b.timer < m.gap) return;
    if (b.brood.length && (Math.abs(this.offset(b, player).dx) > CROWD.reach || this.crowded(player))) return;
    b.timer = 0;
    const kind = b.brood.shift();
    if (!kind) { b.emptied = true; this.hatches.push({ x: b.x, y: b.y, roof: b.roof }); return; }
    this.addBeast(kind, b.x + b.w / 2 - specOf(kind).w / 2, b.y + b.h);
    const out = this.beasts[this.beasts.length - 1];
    out.state = 'chase';
    if (b.roof) out.y = b.y; else out.vy = -2;
    this.spark(b.x + b.w / 2, b.y + 6, '#ffb040', 5);
  }

  updateConduits(player) {
    for (const c of this.conduits) {
      if (c.state === 'spent') continue;
      const off = (o) => Math.min(...c.bulbs.map((y) => Math.hypot(o.x + o.w / 2 - c.x, o.y + o.h / 2 - y)));
      if (c.state === 'quiet') {
        const dx = c.x - (player.x + player.w / 2), far = Math.abs(dx);
        const coming = far < CONDUIT.lead && dx * player.vx > 0 && far <= Math.abs(player.vx) * CONDUIT.fuse;
        if (!player.dead && (far < CONDUIT.near || coming)) { c.state = 'fuse'; c.t = 0; sfx.play('charge'); }
        continue;
      }
      if (++c.t < CONDUIT.fuse) continue;
      c.state = 'spent';
      sfx.play('boom');
      for (const y of c.bulbs) {
        this.spark(c.x, y, '#ffffff', 14);
        this.spark(c.x, y, '#ffb040', 22);
        this.spark(c.x, y, '#c8302a', 12);
      }
      if (!player.dead && off(player) < CONDUIT.radius) player.hurt(CONDUIT.damage, Math.sign(player.x + player.w / 2 - c.x) || 1, c);
      for (const b of this.beasts) if (off(b) < CONDUIT.radius) this.damageHunter(b, CONDUIT.hits, false);
    }
  }

  // The conduits, and the access panels: shut, rattling with light at their
  // edges, or open.
  drawSolThings(ctx, camX) {
    const box = (x, y, w, h, colour) => { ctx.fillStyle = colour; ctx.fillRect(x, y, w, h); };
    for (const c of this.conduits) {
      const x = Math.round(c.x - camX) - 5, h = c.bottom - c.top;
      if (x < -20 || x > VIEW_W + 20) continue;
      const spent = c.state === 'spent', hot = c.state === 'fuse' ? c.t / CONDUIT.fuse : 0;
      const beat = hot && Math.floor(this.tick / (hot > 0.6 ? 2 : 5)) % 2;
      const lit = hot ? (beat ? '#ffe27a' : '#ff8a3a') : '#34334a', edge = hot ? '#ffffff' : '#55546e', band = hot ? '#c8502a' : '#4a4a5e';
      if (hot) box(x - 3, c.top, 16, h, `rgba(255, 140, 50, ${(0.12 + 0.3 * hot).toFixed(2)})`);
      box(x, c.top, 10, h, '#0b0a12');
      box(x + 1, c.top, 8, h, lit);
      box(x + 2, c.top, 2, h, edge);
      for (const y of [c.top, Math.round((c.top + c.bottom) / 2) - 2, c.bottom - 4]) box(x - 1, y, 12, 4, band);
      for (const y of c.bulbs) {
        if (spent) {
          // Burst: black where it was, and the torn ends of the pipe.
          box(x - 1, y - 13, 12, 26, '#0b0a12');
          box(x - 5, y - 9, 20, 18, 'rgba(5, 4, 9, 0.6)');
          box(x - 1, y - 15, 12, 3, '#4a4a5e');
          box(x - 1, y + 12, 12, 3, '#4a4a5e');
          continue;
        }
        // It swells as it heats.
        const r = 10 + Math.round(2 * hot);
        if (hot) box(x + 5 - r - 3, y - r - 3, r * 2 + 6, r * 2 + 6, `rgba(255, 140, 50, ${(0.12 + 0.3 * hot).toFixed(2)})`);
        for (let row = -r; row < r; row++) {
          const half = Math.round(Math.sqrt(r * r - (row + 0.5) ** 2));
          box(x + 5 - half, y + row, half * 2, 1, '#0b0a12');
          if (half > 1 && row > -r && row < r - 1) box(x + 6 - half, y + row, half * 2 - 2, 1, lit);
        }
        box(x + 5 - 6, y - 5, 2, 8, edge);
        box(x - 1, y - r - 2, 12, 3, band);
        box(x - 1, y + r - 1, 12, 3, band);
      }
    }
    // A duct along the ceiling, that riggers come out of: its flap hangs once it is open.
    const duct = (px, py, state, t) => {
      const x = Math.round(px - camX) + (state === 'rattle' ? (Math.floor(t / 2) % 2 ? 1 : -1) : 0), y = Math.round(py);
      if (x < -48 || x > VIEW_W + 24) return;
      if (state === 'rattle') box(x - 1, y, 26, 11, Math.floor(t / 4) % 2 ? '#ffb040' : '#c8602a');
      box(x - 12, y, 48, 8, '#0b0a12'); // the run of it, either side
      box(x - 11, y, 46, 7, '#34334a');
      box(x - 11, y + 1, 46, 1, '#55546e');
      box(x, y, 24, 10, '#0b0a12');
      if (state === 'open') { box(x + 2, y + 1, 20, 8, '#1a0e0a'); box(x + 1, y + 9, 2, 9, '#4a4a5e'); return; }
      box(x + 1, y, 22, 9, '#3a3950');
      for (let i = 0; i < 6; i++) box(x + 3 + i * 3, y + 2, 1, 5, '#16152a');
    };
    const panel = (px, py, state, t) => {
      const shake = state === 'rattle' ? (Math.floor(t / 2) % 2 ? 1 : -1) : 0;
      const x = Math.round(px - camX) + shake, y = Math.round(py);
      if (x < -24 || x > VIEW_W + 8) return;
      if (state === 'rattle') box(x - 1, y - 1, 18, 26, Math.floor(t / 4) % 2 ? '#ffb040' : '#c8602a'); // light leaking round it
      box(x, y, 16, 24, '#0b0a12');
      if (state === 'open') { box(x + 2, y + 2, 12, 22, '#1a0e0a'); box(x + 2, y + 20, 12, 4, '#6a3018'); return; }
      box(x + 1, y + 1, 14, 22, '#3a3950');
      box(x + 1, y + 1, 14, 1, '#6a688a');
      for (let i = 0; i < 4; i++) box(x + 4, y + 6 + i * 3, 8, 1, '#16152a'); // its slats
    };
    for (const h of this.hatches) (h.roof ? duct : panel)(h.x, h.y, 'open', 0);
    for (const b of this.beasts) if (b.kind === 'panel') (b.roof ? duct : panel)(b.x, b.y, b.state, b.timer);
  }

  // Where a level has drones that keep coming (`level.stream`): one more
  // every so often, from just off the left of the screen and just off the
  // right in turn, already after the party.
  streamDrones(player, view) {
    const st = this.level.stream;
    if (!st || !view || player.dead || player.x >= st.until || this.tick % st.every !== 0) return;
    if (st.kind === 'builder') { this.streamBuilder(st, view); return; }
    if (st.kind === 'soldier') { this.streamSoldier(st, view); return; }
    if (this.beasts.filter((b) => b.kind === 'drone').length >= st.max) return;
    this.streamSide = !this.streamSide;
    // Nothing comes from the left while the left of the screen is the start of the level.
    const fromLeft = this.streamSide && view.x > 24;
    const x = fromLeft ? view.x - 14 : Math.min(this.level.pixelWidth - 12, view.x + view.w + 6);
    this.addBeast('drone', x, 36 + Math.random() * 50, 'stream');
    const d = this.beasts[this.beasts.length - 1];
    d.state = 'chase';
    d.timer = Math.floor(Math.random() * DRONE_FIRE_EVERY * 0.6);
  }

  // Returner soldiers that keep coming (`level.stream` with `kind:
  // 'soldier'`): one more every so often, walking in from just off the
  // left of the screen, already after the party. Never more than `max` at
  // once, and none while the start of the level is on screen.
  streamSoldier(st, view) {
    if (this.beasts.filter((b) => b.kind === 'soldier').length >= st.max) return;
    const x = view.x - 14, m = RETURNERS.soldier;
    if (x < (this.level.wallLeft + 1) * TILE || this.level.rectHitsSolid(x, st.floor - m.h, m.w, m.h)) return;
    this.addBeast('soldier', x, st.floor);
    const s = this.beasts[this.beasts.length - 1];
    s.state = 'chase';
    s.facing = 1;
  }

  // ---- an office on Soltaris ----------------------------------------------

  // Its cabinet is hit: over it goes, away from whoever is on screen, and
  // the door at the far end opens.
  topple(b) {
    b.hp = 0;
    const px = this.player ? this.player.x + this.player.w / 2 : 0;
    this.toppled = { x: b.x, floor: b.y + b.h, way: px < b.x + b.w / 2 ? 1 : -1, t: 0 };
    this.spark(b.x + b.w / 2, b.y + 8, '#c4cada', 8);
    sfx.play('rack');
    const d = this.level.farDoor;
    if (d) {
      this.level.set(this.level.bg, d.x, d.y, T.OF_DOOR_OPEN_TOP);
      this.level.set(this.level.bg, d.x, d.y + 1, T.OF_DOOR_OPEN);
    }
  }

  // It comes down, and the crystal in it goes everywhere.
  updateToppled() {
    const c = this.toppled;
    if (!c || c.t > CABINET.fall || ++c.t !== CABINET.fall) return;
    sfx.play('crash');
    const cx = c.x + CABINET.w / 2 + c.way * CABINET.h / 2, n = CABINET.vials + difficulty.cache;
    this.spark(cx, c.floor - 6, '#bfe0ff', 14);
    this.spark(cx, c.floor - 4, '#8a90a4', 10);
    for (let i = 0; i < n; i++) {
      this.crystals.push({ x: cx - CRYSTAL_W / 2, y: c.floor - CABINET.w - 4, vx: (i - (n - 1) / 2) * 0.8, vy: -2.6 - Math.random() * 1.2, t: -i * 2, medical: true });
    }
  }

  // Standing, or on its way over: tipped about the corner of its foot on the side it falls to.
  drawCabinet(ctx, x, floor, way = 1, fallen = 0) {
    const { w, h } = CABINET, box = (bx, by, bw, bh, c) => { ctx.fillStyle = c; ctx.fillRect(bx, by, bw, bh); };
    ctx.save();
    ctx.translate(Math.round(x) + (way > 0 ? w : 0), floor);
    ctx.rotate(way * fallen * Math.PI / 2);
    ctx.translate(way > 0 ? -w : 0, -h);
    box(0, 0, w, h, '#0b0a12');
    box(1, 1, w - 2, h - 2, '#8a90a4');
    box(1, 1, w - 2, 1, '#c4cada');
    box(9, 2, 2, h - 4, '#4a4a5e'); // where its doors meet
    if (fallen >= 1) box(3, 4, w - 6, h - 9, '#16152a'); // burst open
    else {
      box(3, 5, 5, 7, '#c4cada');
      box(12, 5, 5, 7, '#c4cada');
      box(7, 18, 1, 5, '#e8fbff');
      box(12, 18, 1, 5, '#e8fbff');
      box(3, 29, w - 6, 2, Math.floor(this.tick / 16) % 2 ? '#a8f0ff' : '#4ac8d8'); // the light of what is in it
    }
    ctx.restore();
  }

  // ---- the ships at the ancient port ---------------------------------------

  // A support beam or a node destroyed. A node's laser wall goes with it.
  portThingGone(b) {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    if (b.wall !== undefined) {
      const w = this.level.walls[b.wall], r = this.level.wallRect(w);
      w.on = false;
      for (let y = r.y; y < r.y + r.h; y += 8) this.spark(r.x + r.w / 2, y, '#ff4a3a', 2);
    }
    if (b.kind === 'node') {
      this.spark(cx, cy, '#ffffff', 6);
      this.spark(cx, cy, '#ff4a3a', 10);
      sfx.play('pop');
      return;
    }
    for (let i = 0; i < 6; i++) {
      const ex = b.x + Math.random() * b.w, ey = b.y + Math.random() * b.h;
      this.spark(ex, ey, '#ffffff', 4);
      this.spark(ex, ey, '#ffb040', 8);
    }
    sfx.play('crash');
  }

  // A power cell stands loose just behind each laser wall, for whoever has
  // nothing that reaches the node (Atlas, Squishy). Any blow that goes
  // into the field from this side knocks it, and it always flies straight
  // into the node and takes it out, whatever way it was hit (Doug,
  // 2026-12-26; that it is a power cell is invented).
  cellReached(c, x, y, w, h) {
    if (c.state !== 'rest' || !this.level.walls[c.wall].on) return false;
    const from = c.x - TILE / 2 - 2; // half way through the field is far enough
    return x < c.x + c.w && x + w > from && y < c.y + c.h && y + h > c.y;
  }
  knockCell(c) {
    c.state = 'flying';
    this.spark(c.x + c.w / 2, c.y + c.h / 2, '#ffffff', 5);
    sfx.play('rush');
  }
  updateCells() {
    for (const c of this.cells) {
      if (c.state !== 'flying') continue;
      const node = this.beasts.find((b) => b.kind === 'node' && b.wall === c.wall && b.hp > 0);
      if (!node) { c.state = 'gone'; this.spark(c.x + c.w / 2, c.y + c.h / 2, '#7ae8ff', 8); continue; }
      const dx = node.x + node.w / 2 - (c.x + c.w / 2), dy = node.y + node.h / 2 - (c.y + c.h / 2), dist = Math.hypot(dx, dy);
      if (dist <= CELL_SPEED) {
        c.state = 'gone';
        this.damageHunter(node, node.hp, true, 'cell');
        this.spark(node.x + node.w / 2, node.y + node.h / 2, '#7ae8ff', 10);
        continue;
      }
      c.x += (dx / dist) * CELL_SPEED;
      c.y += (dy / dist) * CELL_SPEED;
      if (this.tick % 2 === 0) this.spark(c.x + c.w / 2, c.y + c.h / 2, '#7ae8ff', 1);
    }
    this.cells = this.cells.filter((c) => c.state !== 'gone');
  }
  drawCells(ctx, camX) {
    for (const c of this.cells) {
      const x = Math.round(c.x - camX), y = Math.round(c.y);
      if (x < -20 || x > ctx.canvas.width + 20) continue;
      const box = (dx, dy, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(x + dx, y + dy, w, h); };
      box(0, 0, 8, 12, '#23272e');
      box(1, 1, 6, 10, '#c4a030');          // yellow, to be seen against the hull
      box(1, 4, 6, 4, '#23272e');
      box(2, 5, 4, 2, Math.floor(this.tick / 16) % 2 ? '#a8f0ff' : '#4ac8d8'); // the charge in it
      box(2, 0, 4, 1, '#9aa0ac');
    }
  }

  // Walking into a laser wall burns.
  updateLasers(player) {
    if (player.dead) return;
    for (const w of this.level.walls) {
      if (!w.on || !w.laser) continue;
      const r = this.level.wallRect(w);
      if (player.x < r.x + r.w + 1 && player.x + player.w > r.x - 1 && player.y < r.y + r.h && player.y + player.h > r.y) {
        if (player.hurt(LASER.damage, player.x + player.w / 2 < r.x + r.w / 2 ? -1 : 1, w)) this.spark(r.x + r.w / 2, player.y + 12, '#ff4a3a', 6);
      }
    }
  }

  // ---- the Returners, and planetary defence's tower guns ----------------------------

  // Work a burst-firing gun (see RETURNERS) whose muzzle is at `mx`, `my`.
  // Returns true while it is showing that it is about to fire, or firing.
  gun(b, g, player, mx, my) {
    const tx = player.x + player.w / 2, ty = player.y + 14;
    // Where to fire: at the target, or with `lead`, at where it will be when the shot gets there.
    const aim = () => {
      const at = g.lead ? this.leadPoint({ x: mx, y: my }, { x: tx, y: ty }, player, g.shotSpeed, [g.lead, 0]) : { x: tx, y: ty };
      return Math.atan2(at.y - my, at.x - mx);
    };
    if (b.burstLeft > 0) {
      if (--b.gunTimer <= 0) {
        if (g.tracks) b.aimAngle = aim();
        const angle = b.aimAngle + (Math.random() * 2 - 1) * g.spread;
        this.addShot({
          kind: g.shot || 'bullet', hostile: true, damage: g.damage,
          x: mx, y: my, vx: Math.cos(angle) * g.shotSpeed, vy: Math.sin(angle) * g.shotSpeed,
          life: Math.ceil(g.range / g.shotSpeed) + 20, color: g.color || '#ffd070',
        });
        sfx.play(g.fireSfx || 'hunterShot');
        b.burstLeft--;
        b.gunTimer = b.burstLeft ? g.gap : Math.floor(g.every * (1 + (Math.random() * 2 - 1) * (g.vary ?? 0.2)));
      }
      return true;
    }
    if (b.telling) {
      if (--b.gunTimer <= 0) {
        // It fires at where its target is as the burst starts.
        b.telling = false;
        b.burstLeft = g.burst;
        b.aimAngle = aim();
      }
      return true;
    }
    if (b.gunTimer > 0) { b.gunTimer--; return false; }
    if (player.dead || Math.hypot(tx - mx, ty - my) > g.range || !this.lineOfSight(mx, my, tx, ty) || !this.inSight(b)) return false;
    b.telling = true;
    b.gunTimer = g.tell;
    sfx.play(g.tellSfx || 'rack');
    return true;
  }

  // ---- the Epsilon ----------------------------------------------------------

  // Walk in, wind up, strike what is in front, and stand back a moment: the
  // carrier's staff, the Protomac blade and the builder's torch. `m` is the
  // kind's entry.
  updateMelee(b, player, m) {
    if (b.swing > 0) b.swing--;
    const step = b.climb && b.climb.step;
    if (step && (step.how === 'leap' || step.how === 'drop')) { this.followClimb(b, player, m); return; } // in the air
    if (b.state === 'raise' || b.state === 'loft') { this.updateLoft(b, player); return; }
    const { dx, dy } = this.offset(b, player);
    if (m.lofts && b.state === 'chase' && this.canLoft(b, player, dx, dy)) { this.beginLoft(b, player); return; }
    let want = 0;
    if (b.state === 'idle') {
      if (Math.abs(dx) < m.notice && !player.dead) this.rouse(b);
    } else if (b.state === 'chase') {
      b.facing = Math.sign(dx) || b.facing;
      if (Math.abs(dx) < m.reach && Math.abs(dy) < 30 && !player.dead) {
        b.state = 'windup';
        b.timer = m.windup;
      } else want = Math.abs(dx) > 6 ? Math.sign(dx) : 0;
    } else if (b.state === 'windup') {
      // Somebody just below the edge it is on: a builder leans over and burns
      // downward, its torch dripping sparks first.
      const below = !!m.down && player.y >= b.y + b.h - 4, x1 = player.x + player.w / 2;
      if (below && b.timer % 5 === 0) this.spark(b.x + b.w / 2 + b.facing * 7, b.y + b.h, '#7ae8ff', 2);
      if (--b.timer <= 0) {
        // The staff comes down, or the blade cuts, on whatever is in front of him.
        const x = b.facing > 0 ? b.x + b.w / 2 : b.x + b.w / 2 - m.reach - 4;
        const hit = !player.dead && player.x < x + m.reach + 4 && player.x + player.w > x && player.y + player.h > b.y - 4
          && (below ? player.y < b.y + b.h + m.down && this.lineOfSight(x1, b.y + 2, x1, player.y + 4) : player.y < b.y + b.h);
        if (below) this.bolts.push({ x0: b.x + b.w / 2 + b.facing * 7, y0: b.y + b.h - 4, x1: hit ? x1 : b.x + b.w / 2 + b.facing * 12, y1: hit ? player.y + 6 : b.y + b.h + m.down, t: m.zap.show });
        if (hit && this.hurtPlayer(player, m.damage, b.facing, b)) this.spark(player.x + player.w / 2, player.y + 12, '#ff7a5a', 6);
        if (m.swingSfx || m.staff) b.swing = BLADE_SWING;
        if (!m.swingSfx) this.spark(b.x + b.w / 2 + b.facing * m.reach, b.y + b.h - 2, '#ffd27a', 5);
        sfx.play(m.swingSfx || 'punch');
        b.state = 'recover';
        b.timer = m.recover;
      }
    } else if (b.state === 'recover') {
      if (--b.timer <= 0) b.state = 'chase';
    }
    if (b.climb) {
      // Striking and recovering, he hangs where he is.
      if (b.state === 'chase') this.followClimb(b, player, m); else b.vx = b.vy = 0;
      return;
    }
    const edge = this.atEdge(b, want);
    if (m.scales) {
      const stuck = b.state === 'chase' && b.onGround && !player.dead
        && (edge || (want && b.blocked && this.hopFor(b, want, m.hop, m.climb) === 0) || (Math.abs(dy) > 30 && Math.abs(dx) < SCALE.near));
      b.stalled = stuck ? (b.stalled || 0) + 1 : 0;
      if (b.stalled >= SCALE.wait) {
        b.stalled = 0;
        const path = this.planClimb(b, player, m);
        if (path && path.some((s) => s.how !== 'walk')) { b.climb = { step: null }; this.followClimb(b, player, m); return; }
      }
    }
    if (edge) want = 0;
    this.walk(b, want, m.speed, m.accel, { hop: m.hop });
  }

  // ---- a carrier's column of air (LOFT) ----

  // The floor under whoever is on screen, or null if it is too far down.
  floorUnder(player) {
    const tx = Math.floor((player.x + player.w / 2) / TILE), ty = Math.floor((player.y + player.h - 1) / TILE);
    for (let y = ty; y <= ty + LOFT.floor; y++) if (this.level.solidAt(tx, y)) return y * TILE;
    return null;
  }

  // The top of a column at `x` standing on `floor`: the first ceiling over
  // whoever is on screen, or the top of the screen.
  columnTop(x, player) {
    const top = (this.view && this.view.y) || 0, tx = Math.floor(x / TILE);
    for (let y = Math.floor(player.y / TILE); y * TILE >= top; y--) if (this.level.solidAt(tx, y)) return (y + 1) * TILE;
    return top;
  }

  canLoft(b, player, dx, dy) {
    if (this.loftRest > 0 || player.dead || player.phased > 0 || !b.onGround || !this.onScreen(b)) return false;
    const far = Math.hypot(dx, dy);
    if (far < LOFT.from || far > LOFT.to) return false;
    if (this.beasts.some((o) => o !== b && (o.state === 'raise' || o.state === 'loft'))) return false;
    if (!this.beasts.some((o) => o !== b && EPSILON[o.kind] && o.hp > 0 && !o.kneeling && o.state !== 'idle')) return false;
    return this.floorUnder(player) !== null && this.lineOfSight(b.x + b.w / 2, b.y + 8, player.x + player.w / 2, player.y + 8);
  }

  beginLoft(b, player) {
    b.state = 'raise';
    b.timer = LOFT.tell;
    b.vx = 0;
    const x = player.x + player.w / 2;
    b.column = { x, floor: this.floorUnder(player), top: this.columnTop(x, player), t: 0 };
    sfx.play('charge');
  }

  endLoft(b) {
    b.state = 'recover';
    b.timer = LOFT.recover;
    b.column = null;
    this.loftRest = LOFT.rest;
  }

  updateLoft(b, player) {
    const c = b.column, x = player.x + player.w / 2;
    b.facing = Math.sign(c.x - (b.x + b.w / 2)) || b.facing;
    this.walk(b, 0, EPSILON.carrier.speed, EPSILON.carrier.accel, {});
    if (player.dead || player.phased > 0) { this.endLoft(b); return; }
    if (b.state === 'raise') {
      if (b.timer > LOFT.fixed) {
        const floor = this.floorUnder(player);
        if (floor !== null) { c.x = x; c.floor = floor; c.top = this.columnTop(x, player); }
      }
      if (--b.timer > 0) return;
      if (Math.abs(x - c.x) > LOFT.half) { this.endLoft(b); return; } // they got out of it
      b.state = 'loft';
      c.lasts = LOFT.most[0] + Math.floor(Math.random() * (LOFT.most[1] - LOFT.most[0] + 1));
      sfx.play('whoosh');
      // The scouts make for whoever is up there, and cast.
      const { within } = EPSILON.scout.pounce;
      for (const o of this.beasts) if (o.kind === 'scout' && o.state === 'chase' && !o.telling && !o.burstLeft) o.gunTimer = Math.min(o.gunTimer, Math.floor(Math.random() * within));
    }
    c.t++;
    if (c.t > c.lasts) { this.letFall = b; this.endLoft(b); return; } // never got out: down they come
    if (Math.abs(x - c.x) > LOFT.half) { this.endLoft(b); return; }
    if (c.t % 45 === 0) sfx.play('whoosh');
    player.lofted = { feet: (c.floor + c.top + player.h) / 2 - LOFT.drift * Math.sin((c.t / LOFT.sway) * Math.PI * 2) };
  }

  // Whoever was held to the last, on the way down: they land hard. Not if they
  // catch themselves first, on a wall or a plate, or are taken up again.
  updateFall(player) {
    if (!this.letFall) return;
    if (!player.dead && player.mode === 'foot' && !player.cling && !player.lofted && !player.reeled && !(player.phased > 0)) {
      if (!player.onGround) return;
      if (player.hurt(LOFT.fall, 0, this.letFall)) {
        this.spark(player.x + player.w / 2, player.y + player.h - 2, '#c2c8d6', 8);
        sfx.play('punch');
      }
    }
    this.letFall = null;
  }

  // The column: dust stirring at its foot while his hand goes up, then
  // streaks of air running up it.
  drawColumn(ctx, camX, b) {
    const c = b.column, x = Math.round(c.x - camX), up = b.state === 'loft';
    const tall = up ? Math.min(c.floor - c.top, c.t * 14) : 10, half = LOFT.half - 2;
    if (up) {
      ctx.fillStyle = 'rgba(170, 220, 255, 0.10)';
      ctx.fillRect(x - half, c.floor - tall, half * 2, tall);
    }
    for (let i = 0; i < (up ? 28 : 9); i++) {
      const turn = this.tick / (up ? 9 : 13) + i * 2.4, front = Math.cos(turn) > 0;
      const y = c.floor - ((this.tick * (up ? 2.6 : 0.5) + i * 23) % tall);
      ctx.fillStyle = front ? 'rgba(225, 245, 255, 0.75)' : 'rgba(150, 195, 230, 0.35)';
      const h = up ? 7 : 2, top = Math.max(c.floor - tall, y - h);
      ctx.fillRect(Math.round(x + Math.sin(turn) * half), Math.round(top), up ? 1 : 2, Math.max(1, Math.round(y - top)));
    }
  }

  // What holds a climber up with his feet in tile `x`, `y` (he is two tiles
  // tall): 'stand' on something, 'back' on a building front behind him,
  // 'side' on the side or the corner of something solid beside him; null if
  // nothing does, or there is no room.
  holdAt(x, y) {
    const l = this.level;
    if (y < 1 || y >= l.height || l.solidAt(x, y) || l.solidAt(x, y - 1)) return null;
    if (l.solidAt(x, y + 1)) return 'stand';
    if (l.climbableAt(x, y) || l.climbableAt(x, y - 1)) return 'back';
    return this.sideOf(x, y) ? 'side' : null;
  }

  // Which side the solid thing he is hanging on is: -1, 1, or 0 for neither.
  // The edge of the map is not one.
  sideOf(x, y) {
    for (const d of [-1, 1]) {
      if (x + d < 0 || x + d >= this.level.width) continue;
      for (let k = -1; k <= 1; k++) if (this.level.solidAt(x + d, y + k)) return d;
    }
    return 0;
  }

  // The shortest way for a climber to where he can strike `player`, or
  // failing that to the nearest place he can stay: a list of steps,
  // { x, y, hold, how }, with `how` 'walk', 'climb', 'leap' or 'drop'. Empty
  // if he is there already, or there is nowhere better; null if nothing is
  // holding him up, or he is on a bare side with nowhere to stay.
  planClimb(b, player, m) {
    const px = player.x + player.w / 2, py = player.y + player.h / 2;
    const x0 = Math.floor((b.x + b.w / 2) / TILE), y0 = Math.floor((b.y + b.h - 1) / TILE);
    const start = { x: x0, y: y0, hold: this.holdAt(x0, y0), from: null };
    if (!start.hold) return null;
    const off = (c) => ({ dx: Math.abs(c.x * TILE + TILE / 2 - px), dy: Math.abs((c.y + 1) * TILE - b.h / 2 - py) });
    const key = (x, y) => y * this.level.width + x;
    const seen = new Set([key(x0, y0)]), queue = [start];
    let best = null, least = Infinity;
    if (start.hold !== 'side') { const o = off(start); best = start; least = o.dx + o.dy - TILE / 2; } // worth moving for only if it is a good deal nearer
    for (let i = 0; i < queue.length; i++) {
      const c = queue[i], { dx, dy } = off(c);
      if (dx < m.reach - 4 && dy < 24) { best = c; break; }
      if (c.hold !== 'side' && dx + dy < least) { best = c; least = dx + dy; }
      const add = (x, y, how) => {
        if (Math.abs(x - x0) > SCALE.range || seen.has(key(x, y))) return;
        const hold = this.holdAt(x, y);
        // From one bare side to another there is only air (a pit two wide).
        if (!hold || (y === c.y && c.hold === 'side' && hold === 'side')) return;
        seen.add(key(x, y));
        queue.push({ x, y, hold, from: c, how: how || (c.hold === 'stand' && hold === 'stand' ? 'walk' : 'climb') });
      };
      add(c.x - 1, c.y);
      add(c.x + 1, c.y);
      add(c.x, c.y - 1, 'climb');
      add(c.x, c.y + 1, 'climb');
      if (c.hold === 'stand') {
        // Up through open air, to the first hold there is.
        for (let d = 1; d <= SCALE.leap && !this.level.solidAt(c.x, c.y - d - 1); d++) add(c.x, c.y - d, 'leap');
      } else {
        for (let d = 1; d <= SCALE.drop && !this.level.solidAt(c.x, c.y + d); d++) {
          if (this.level.solidAt(c.x, c.y + d + 1)) { add(c.x, c.y + d, 'drop'); break; }
        }
      }
    }
    if (!best) return null;
    const path = [];
    for (let c = best; c.from; c = c.from) path.unshift(c);
    return path;
  }

  // Take the next step of the way there, working it out afresh at each. He
  // goes back to walking once what is left of it can be walked.
  followClimb(b, player, m) {
    const c = b.climb;
    if (!c.step) {
      const path = player.dead ? null : this.planClimb(b, player, m);
      const x = Math.floor((b.x + b.w / 2) / TILE), y = Math.floor((b.y + b.h - 1) / TILE);
      if (!path || !path.some((s) => s.how !== 'walk')) {
        if (this.holdAt(x, y) === 'stand' || !this.holdAt(x, y)) { b.climb = null; b.vx = b.vy = 0; return; }
        if (!path || !path.length) { b.vx = b.vy = 0; return; } // hanging there, as near as he can get
      }
      const s = c.step = path[0];
      const side = s.hold === 'side' ? this.sideOf(s.x, s.y) : 0;
      c.side = side;
      c.tx = s.x * TILE + (side ? (side > 0 ? TILE - b.w : 0) : (TILE - b.w) / 2);
      c.ty = (s.y + 1) * TILE - b.h;
      if (s.how === 'leap') { b.vy = -Math.sqrt(2 * BEAST_GRAVITY * (b.y - c.ty + HOP_SPARE)) - BEAST_GRAVITY; b.onGround = false; }
      else b.vy = 0;
      b.vx = 0;
    }
    const s = c.step;
    if (s.how === 'leap' || s.how === 'drop') {
      b.vx = 0;
      this.moveBeast(b);
      if (s.how === 'drop' ? b.onGround : b.y <= c.ty) { if (s.how === 'leap') { b.y = c.ty; b.vy = 0; } c.step = null; }
      else if (s.how === 'leap' && b.vy >= 0) b.climb = null; // missed it
      return;
    }
    const speed = s.how === 'walk' ? m.speed : SCALE.speed;
    const toward = (from, to) => from + Math.max(-speed, Math.min(speed, to - from));
    b.vx = s.how === 'walk' ? Math.sign(c.tx - b.x) * speed : 0; // for the walk it is drawn with
    b.vy = 0;
    b.x = toward(b.x, c.tx);
    b.y = toward(b.y, c.ty);
    b.onGround = s.how === 'walk';
    b.stride += speed;
    if (c.side) b.facing = c.side;
    if (b.x === c.tx && b.y === c.ty) { b.onGround = s.hold === 'stand'; c.step = null; }
  }

  updateScout(b, player) {
    const m = EPSILON.scout;
    const { dx } = this.offset(b, player);
    if (b.state === 'idle' && Math.abs(dx) < m.notice && !player.dead) this.rouse(b);
    let want = 0;
    if (b.state === 'chase') {
      b.facing = Math.sign(dx) || b.facing;
      const busy = this.gun(b, m, player, b.facing > 0 ? b.x + b.w + 4 : b.x - 4, b.y + 12);
      // Nearer still with somebody held up in a column of air. What `closer`
      // adds counts for less then, but still for something, so that they do
      // not end up on one spot.
      const held = this.beasts.some((o) => o.state === 'loft');
      const closer = held ? m.pounce.closer + (b.closer || 0) * 0.6 : b.closer || 0;
      // Not while he is casting: he stands to do it.
      if (!busy) want = Math.abs(dx) > m.far - closer ? Math.sign(dx) : Math.abs(dx) < m.near - closer ? -Math.sign(dx) : 0;
      // Casting or being hit shows him; then he fades again.
      b.seen = busy || b.hurtFlash > 0 || b.fieldFlash > 0 ? m.cloak : Math.max(0, b.seen - 1);
    }
    // Where a level keeps them off its ways out (`scoutPen`), he stops short
    // of them, and comes back if he has been knocked past.
    const pen = this.level.scoutPen;
    if (pen && b.state === 'chase') {
      if (b.x < pen.x0) want = b.telling || b.burstLeft ? 0 : 1;
      else if (b.x + b.w > pen.x1) want = b.telling || b.burstLeft ? 0 : -1;
      else if ((want < 0 && b.x - 2 < pen.x0) || (want > 0 && b.x + b.w + 2 > pen.x1)) want = 0;
    }
    if (this.atEdge(b, want)) want = 0;
    this.walk(b, want, m.speed, m.accel, { hop: m.hop });
  }

  // ---- inside the worm (see WORM and ACID) ---------------------------------

  updateWormGut(player, view) {
    const level = this.level;
    if (!level.drips && !level.polyps) return;
    const spot = this.nextMembrane();
    const spotSeen = spot && view && spot.x < view.x + view.w + 8 && spot.x + spot.w > view.x;
    // A membrane gone: its knot opens.
    for (const [i, s] of (level.knots || []).entries()) {
      if (this.knotsOpen[i] || this.beasts.some((b) => b.kind === 'membrane' && b.knot === i)) continue;
      this.knotsOpen[i] = true;
      for (let x = s.x0; x <= s.x1; x++) {
        for (let y = s.y0; y <= s.y1; y++) {
          level.set(level.fg, x, y, 0);
          if ((x + y) % 2 === 0) this.spark(x * TILE + 8, y * TILE + 8, '#c86a5a', 3);
        }
      }
      sfx.play('boom');
      this.opened = this.knotsOpen.filter(Boolean).length === level.knots.length;
    }
    // Drips forming on the roof, wherever is on the screen.
    const d = level.drips;
    if (d && view && !player.dead && --this.dripWait <= 0) {
      this.dripWait = Math.round(d.every * (spotSeen ? ACID.nearSpotEvery : 1) * (0.6 + Math.random() * 0.8));
      const x = view.x + 8 + Math.random() * (view.w - 16);
      if (!level.solidAt(Math.floor(x / TILE), Math.floor(d.top / TILE))) this.drips.push({ x, y: d.top, vx: 0, vy: 0, t: 0 });
    }
    // And over anyone who stands still.
    if (d && !player.dead) {
      const px = player.x + player.w / 2;
      if (this.stillAt === undefined || Math.abs(px - this.stillAt) > ACID.stillSlack) { this.stillAt = px; this.stillFor = 0; }
      else if (++this.stillFor >= ACID.still && (this.stillFor - ACID.still) % ACID.stillEvery === 0
        && !level.solidAt(Math.floor(px / TILE), Math.floor(d.top / TILE))) this.drips.push({ x: px, y: d.top, vx: 0, vy: 0, t: 0 });
    }
    for (const drop of this.drips) {
      drop.t++;
      if (!drop.spray && drop.t < ACID.form) continue; // still swelling on the roof
      drop.vy = Math.min(drop.vy + ACID.gravity, drop.spray ? Infinity : ACID.maxFall);
      drop.x += drop.vx;
      drop.y += drop.vy;
      const pad = ACID.hitPad; // the drop is drawn 4 across
      const hit = !player.dead && drop.x > player.x - pad && drop.x < player.x + player.w + pad && drop.y > player.y && drop.y < player.y + player.h;
      const landed = level.solidAt(Math.floor(drop.x / TILE), Math.floor(drop.y / TILE));
      if (hit || landed) {
        drop.done = true;
        const damage = drop.spray ? ACID.sprayDamage : ACID.damage;
        const near = !player.dead && Math.abs(player.x + player.w / 2 - drop.x) < ACID.splash + player.w / 2 && Math.abs(player.y + player.h - drop.y) < ACID.splash;
        if (hit || near) player.hurt(damage, Math.sign(player.x + player.w / 2 - drop.x) || 1, drop);
        this.spark(drop.x, drop.y - 2, '#a8f060', 5);
        this.spark(drop.x, drop.y - 2, '#e8ffb0', 2);
        if (!drop.spray) sfx.play('squelch');
      }
    }
    this.drips = this.drips.filter((drop) => !drop.done && drop.y < level.pixelHeight);
    // Polyps coming up out of the floor near the party.
    const pp = level.polyps;
    if (pp && view && !player.dead && --this.polypWait <= 0) {
      this.polypWait = Math.round(pp.every * (spotSeen ? ACID.nearSpotEvery : 1) * (0.6 + Math.random() * 0.8));
      if (this.beasts.filter((b) => b.kind === 'polyp').length < pp.most + (spotSeen ? 1 : 0)) {
        const side = Math.random() < 0.5 ? -1 : 1;
        for (let tries = 0; tries < 6; tries++) {
          const x = player.x + player.w / 2 + side * (36 + Math.random() * 80) * (tries % 2 ? -1 : 1);
          const tx = Math.floor(x / TILE);
          if (x < view.x + 8 || x > view.x + view.w - 8 || level.solidAt(tx, pp.floor - 1) || !level.solidAt(tx, pp.floor)) continue;
          if (spot && x > spot.x - 12) continue;
          this.addBeast('polyp', x - WORM.polyp.w / 2, pp.floor * TILE);
          const b = this.beasts[this.beasts.length - 1];
          b.floor = pp.floor * TILE;
          b.state = 'bulge';
          b.timer = 0;
          b.y = b.floor; // under the floor, to begin with
          sfx.play('squelch');
          break;
        }
      }
    }
  }

  // A polyp (see WORM.polyp). It does not walk, and nothing moves it.
  updatePolyp(b, player) {
    const m = WORM.polyp;
    b.timer++;
    const { dx } = this.offset(b, player);
    if (b.state !== 'lash') b.facing = Math.sign(dx) || b.facing;
    if (b.state === 'bulge') {
      if (b.timer >= m.bulge) { b.state = 'rise'; b.timer = 0; }
    } else if (b.state === 'rise') {
      b.y = b.floor - m.h * Math.min(1, b.timer / m.rise);
      if (b.timer >= m.rise) { b.state = 'idle'; b.timer = 0; }
    } else if (b.state === 'idle') {
      b.life = (b.life || 0) + 1;
      if (b.life > m.life) { b.state = 'sink'; b.timer = 0; }
      else if (!player.dead && Math.abs(dx) < m.reach + b.w / 2 + player.w / 2 && player.y < b.y + b.h && player.y + player.h > b.y - 6) { b.state = 'windup'; b.timer = 0; }
    } else if (b.state === 'windup') {
      if (b.timer >= m.windup) {
        // The lash: a stroke out to `reach` the way it faces.
        const x0 = b.facing > 0 ? b.x + b.w : b.x - m.reach, y0 = b.y + 2;
        if (!player.dead && player.x < x0 + m.reach && player.x + player.w > x0 && player.y < y0 + 12 && player.y + player.h > y0) {
          if (this.hurtPlayer(player, m.damage, b.facing, b)) this.spark(player.x + player.w / 2, player.y + 10, '#ff7a5a', 5);
        }
        sfx.play('whoosh');
        b.state = 'lash';
        b.timer = 0;
      }
    } else if (b.state === 'lash') {
      if (b.timer >= 10) { b.state = 'cool'; b.timer = 0; }
    } else if (b.state === 'cool') {
      if (b.timer >= m.cool) { b.state = 'idle'; b.timer = 0; }
    } else if (b.state === 'sink') {
      b.y = b.floor - m.h * Math.max(0, 1 - b.timer / m.rise);
      if (b.timer >= m.rise) { b.sank = true; b.hp = 0; }
    }
  }

  // A nodule that held no crystal bursts into a spray of acid.
  acidSpray(x, y) {
    for (let i = 0; i < ACID.spray; i++) {
      const a = -Math.PI / 2 + (i - (ACID.spray - 1) / 2) * 0.55;
      this.drips.push({ x, y, vx: Math.cos(a) * 1.6, vy: Math.sin(a) * 2.2, t: 0, spray: true });
    }
    sfx.play('squelch');
  }

  // Anything of the worm's that is cut down bursts.
  burstFlesh(b) {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const big = b.kind === 'membrane';
    this.spark(cx, cy, '#c86a5a', big ? 30 : 8);
    this.spark(cx, cy, '#f0b0a0', big ? 14 : 3);
    if (big) this.spark(cx, cy, '#a8f060', 12);
  }

  // A support beam or a laser wall's node (PORT).
  drawPortThing(ctx, b, camX) {
    const x = Math.round(b.x - camX), y = Math.round(b.y), flash = b.hurtFlash > 0;
    if (x < -120 || x > ctx.canvas.width + 120) return;
    const worn = 1 - b.hp / b.maxHp; // how far gone it is
    if (b.kind === 'beam') {
      // A steel girder, braced from the pad up against the tower: the
      // bottom of it (what can be hit) upright, then leaning in.
      const foot = y + b.h, lean = b.lean || 1, shake = flash ? (Math.floor(this.tick / 2) % 2 ? 1 : -1) : 0;
      for (let up = 0; up < 200; up += 2) {
        const off = up < b.h ? 0 : Math.round((up - b.h) * 0.55) * lean;
        const px = x + off + shake, py = foot - up - 2;
        ctx.fillStyle = flash ? '#ffffff' : '#4a4e58';
        ctx.fillRect(px, py, b.w, 2);
        ctx.fillStyle = flash ? '#ffffff' : '#6a707c';
        ctx.fillRect(px + 2, py, 2, 2);
        ctx.fillRect(px + b.w - 4, py, 2, 2);
        ctx.fillStyle = '#2a2c34';
        ctx.fillRect(px + 6, py, 4, 2);
        if (up % 12 === 0) { ctx.fillStyle = '#9aa0ac'; ctx.fillRect(px + 3, py, 1, 1); ctx.fillRect(px + b.w - 4, py, 1, 1); }
      }
      // Its foot, bolted to the pad.
      ctx.fillStyle = '#2a2c34';
      ctx.fillRect(x - 3, foot - 4, b.w + 6, 4);
      // Cracks, and sparks, as it gives.
      ctx.fillStyle = '#ffb040';
      for (let i = 0; i < Math.floor(worn * 8); i++) ctx.fillRect(x + 3 + ((i * 5) % (b.w - 6)), foot - 10 - i * 7, 3, 1);
      if (worn > 0.5 && this.tick % 20 === 0) this.spark(b.x + Math.random() * b.w, b.y + Math.random() * b.h, '#ffb040', 2);
      return;
    }
    // A node: a cable up to the ceiling, and a box with a core that throbs red.
    ctx.fillStyle = '#1a1c22';
    ctx.fillRect(x + 4, y - 40, 2, 40);
    ctx.fillStyle = flash ? '#ffffff' : '#3a3e48';
    ctx.fillRect(x, y, b.w, b.h);
    const glow = 0.6 + 0.4 * Math.sin(this.tick / 6);
    ctx.fillStyle = `rgba(255, 74, 58, ${glow})`;
    ctx.fillRect(x + 3, y + 3, 4, 4);
    ctx.fillStyle = `rgba(255, 74, 58, ${0.18 * glow})`;
    ctx.fillRect(x - 3, y - 3, b.w + 6, b.h + 6);
  }

  // The laser walls (level.walls with `laser`): an emitter in the ceiling
  // and one in the floor, and while it is on, red light between them,
  // never quite still.
  drawLasers(ctx, camX) {
    for (const w of this.level.walls) {
      if (!w.laser) continue;
      const r = this.level.wallRect(w), x = Math.round(r.x - camX) + r.w / 2;
      if (x < -20 || x > ctx.canvas.width + 20) continue;
      ctx.fillStyle = '#2a2c34';
      ctx.fillRect(x - 5, r.y, 10, 4);
      ctx.fillRect(x - 5, r.y + r.h - 4, 10, 4);
      ctx.fillStyle = w.on ? '#ff4a3a' : '#3a1a18';
      ctx.fillRect(x - 3, r.y + 3, 6, 1);
      ctx.fillRect(x - 3, r.y + r.h - 4, 6, 1);
      if (!w.on) continue;
      ctx.fillStyle = 'rgba(255, 60, 40, 0.18)';
      ctx.fillRect(x - 6, r.y + 4, 12, r.h - 8);
      for (const dx of [-3, 0, 3]) {
        ctx.fillStyle = (this.tick + dx) % 7 < 2 ? '#ffd0c0' : '#ff4a3a';
        ctx.fillRect(x + dx - (Math.floor(this.tick / 3 + dx) % 2), r.y + 4, 1, r.h - 8);
      }
    }
  }

  // The worm's things, drawn in code: there are no sheets for them.
  drawWormThing(ctx, b, camX) {
    const x = Math.round(b.x - camX), y = Math.round(b.y);
    if (x < -40 || x > VIEW_W + 40) return;
    const flash = b.hurtFlash > 0;
    if (b.kind === 'nodule') {
      // A swollen sac on a stalk, throbbing.
      const swell = Math.floor(this.tick / 12 + b.x) % 3 === 0 ? 1 : 0;
      ctx.fillStyle = '#4a1420';
      ctx.fillRect(x + 3, y - 4, 2, 5);
      ctx.fillStyle = flash ? '#ffffff' : '#8aa048';
      ctx.fillRect(x - swell, y + 1 - swell, b.w + swell * 2, b.h - 1 + swell * 2);
      ctx.fillRect(x + 1 - swell, y - swell, b.w - 2 + swell * 2, b.h + swell * 2);
      ctx.fillStyle = '#c8e070';
      ctx.fillRect(x + 2, y + 2, 2, 2);
      return;
    }
    if (b.kind === 'membrane') {
      // A raw membrane on the knot, beating: an oval, swelling and
      // slackening, with a hot core and veins crawling over it.
      const beat = Math.abs(Math.sin(this.tick / 14));
      const cx = x + b.w / 2, cy = y + b.h / 2;
      const oval = (rx, ry, color) => {
        ctx.fillStyle = color;
        for (let j = -ry; j <= ry; j++) {
          const half = Math.round(rx * Math.sqrt(1 - (j * j) / (ry * ry)));
          ctx.fillRect(Math.round(cx - half), Math.round(cy + j), half * 2, 1);
        }
      };
      const g = Math.round(beat * 2);
      oval(b.w / 2 + 3 + g, b.h / 2 + 3 + g, '#2a0a12');
      oval(b.w / 2 + g, b.h / 2 + g, flash ? '#ffffff' : '#a83a40');
      oval(b.w / 2 - 4 + g, b.h / 2 - 7 + g, flash ? '#ffffff' : '#d85a50');
      oval(4 + g, 9 + g * 2, flash ? '#ffffff' : `rgb(255, ${150 + Math.round(beat * 80)}, 120)`);
      ctx.fillStyle = '#4a1420';
      for (let i = 0; i < 5; i++) {
        const vy = (i * 9 + Math.floor(this.tick / 5)) % (b.h - 10);
        ctx.fillRect(Math.round(cx - b.w / 2 + 4 + ((i * 7) % (b.w - 8))), y + 5 + vy, 1, 5);
      }
      return;
    }
    // A polyp: a fleshy stalk with a hooked head, coming up out of the floor.
    if (b.state === 'bulge') {
      // Only the floor bulging, more as it comes.
      const n = Math.ceil(4 * b.timer / WORM.polyp.bulge);
      ctx.fillStyle = Math.floor(this.tick / 4) % 2 ? '#c86a5a' : '#8a3a3a';
      ctx.fillRect(x + 5 - n * 2, b.floor - n, n * 4, n);
      return;
    }
    const h = Math.max(0, Math.round(b.floor - b.y));
    const sway = b.state === 'windup' ? -b.facing * 4 : b.state === 'lash' ? b.facing * 10 : Math.round(Math.sin(this.tick / 10 + b.x) * 2);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - 30, 0, b.w + 60, b.floor); // nothing of it shows below the floor
    ctx.clip();
    for (let i = 0; i < h; i += 2) {
      const bend = Math.round(sway * (i / WORM.polyp.h) ** 2);
      ctx.fillStyle = flash ? '#ffffff' : i % 6 < 2 ? '#a04a4a' : '#7a2a34';
      ctx.fillRect(x + 2 + bend, b.floor - i - 2, b.w - 4, 2);
    }
    const tip = Math.round(sway);
    ctx.fillStyle = flash ? '#ffffff' : '#d87a6a';
    ctx.fillRect(x + tip, b.floor - h, b.w, 6);
    ctx.fillStyle = '#f0e0c0';
    ctx.fillRect(x + tip + (b.facing > 0 ? b.w - 2 : 0), b.floor - h + 4, 2, 3); // its hook
    if (b.state === 'lash') {
      ctx.fillStyle = 'rgba(240, 176, 160, 0.6)';
      ctx.fillRect(b.facing > 0 ? x + b.w : x - WORM.polyp.reach, b.floor - h + 2, WORM.polyp.reach, 3);
    }
    ctx.restore();
  }

  // Acid on the roof and in the air.
  drawDrips(ctx, camX) {
    for (const drop of this.drips) {
      const x = Math.round(drop.x - camX), y = Math.round(drop.y);
      if (x < -8 || x > VIEW_W + 8) continue;
      if (!drop.spray && drop.t < ACID.form) {
        const n = 1 + Math.floor(5 * drop.t / ACID.form); // swelling
        ctx.fillStyle = '#a8f060';
        ctx.fillRect(x - Math.floor(n / 2), y, n, n + 1);
        continue;
      }
      if (drop.spray) {
        ctx.fillStyle = '#6aa030';
        ctx.fillRect(x - 1, y - 4, 2, 3);
        ctx.fillStyle = '#c8ff80';
        ctx.fillRect(x - 1, y - 1, 2, 3);
        continue;
      }
      // A falling drop: a tail, and a fat bright head with a dark rim.
      ctx.fillStyle = '#16121f';
      ctx.fillRect(x - 3, y - 2, 6, 6);
      ctx.fillRect(x - 1, y - 7, 2, 5);
      ctx.fillStyle = '#6aa030';
      ctx.fillRect(x - 1, y - 6, 2, 4);
      ctx.fillStyle = '#c8ff80';
      ctx.fillRect(x - 2, y - 1, 4, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 1, y, 1, 1);
    }
  }

  // ---- Gan (see EPSILON.gan) ----------------------------------------------

  updateGan(b, player) {
    const m = EPSILON.gan, level = this.level;
    const raging = b.hp <= b.maxHp * m.rage;
    const px = player.x + player.w / 2, cx = b.x + b.w / 2;
    // Where his target's feet are. A jump does not lift his hover with it.
    if (player.onGround || b.feet === undefined) b.feet = player.y + player.h;
    // Up off the floor and staying there: Judas on a wall, or Jasper in the
    // air. His swoop goes for them where they are, and not for the floor
    // under them (Doug, 2026-12-26: a wall was a safe place to shoot from).
    const perched = !!player.cling || (player.mode === 'hover' && !player.onGround);
    if (b.state === 'idle' || b.state === 'chase') { // `chase`: roused by a hit
      b.state = 'hover';
      b.side = Math.sign(cx - px) || 1;
      b.boltTimer = m.first;
      b.swoopTimer = Math.floor(m.swoopEvery * 0.6);
      b.blink = 0;
      b.telling = false;
      b.burstLeft = 0;
    }
    // His field has just gone down: he fades, and crosses to the far side.
    if (b.shieldDown > 0 && !b.fieldWasDown) {
      b.fieldWasDown = true;
      if (b.state === 'hover') {
        b.blink = m.blink;
        b.side = -b.side;
        b.telling = false;
        b.burstLeft = 0;
      }
    } else if (b.shieldDown === 0) b.fieldWasDown = false;
    if (b.blink > 0) b.blink--;
    b.facing = Math.sign(px - cx) || b.facing;
    const lo = level.wallLeft * TILE + 6, hi = level.wallRight * TILE - 6 - b.w;
    const hoverY = Math.max(8, b.feet - m.hoverHeight - b.h);

    if (b.state === 'hover') {
      let tx = px + b.side * m.hoverRange - b.w / 2;
      // Backed into a wall: over their head to the other side.
      if (tx < lo || tx > hi) { b.side = -b.side; tx = px + b.side * m.hoverRange - b.w / 2; }
      this.flyTo(b, Math.max(lo, Math.min(hi, tx)), hoverY + Math.sin(this.tick / 14) * 3, b.blink > 0 ? 4 : m.hoverSpeed);
      if (b.blink === 0 && !player.dead) this.ganBolts(b, player, m, raging);
      if (b.swoopTimer > 0) b.swoopTimer--;
      else if (!b.telling && !b.burstLeft && b.blink === 0 && !player.dead) {
        this.ganRise(b, m.swoopTell, lo, hi, hoverY);
        b.swoopsLeft = raging ? m.rageSwoops : 1;
      }
    } else if (b.state === 'rise') {
      // Up and back, gathering himself; over the head of whoever is off the floor.
      this.flyTo(b, b.riseX, perched ? Math.max(4, Math.min(b.riseY, player.y - m.over)) : b.riseY, perched ? 2.4 : 1.4);
      this.spark(cx, b.y + b.h, '#ff5a6a', 1);
      if (--b.timer <= 0) {
        // At where they stand now.
        const tx = px - b.w / 2, ty = perched ? player.y + player.h / 2 - b.h / 2 : b.feet - b.h;
        const dx = tx - b.x, dy = perched ? ty - b.y : Math.max(8, ty - b.y), away = Math.hypot(dx, dy) || 1;
        b.vx = (dx / away) * m.swoopSpeed;
        b.vy = (dy / away) * m.swoopSpeed;
        b.state = 'swoop';
        b.timer = 0;
        b.sliding = 0;
        b.struck = false;
        sfx.play('jet');
      }
    } else if (b.state === 'swoop') {
      b.timer++;
      if (b.sliding > 0) {
        b.vx *= 0.92;
        b.vy = 0;
        b.sliding--;
      }
      // Diving, nothing stops him short of the floor his target stands on
      // (he goes past ledges, not into them) or the walls. Sliding, what
      // is on the floor does.
      const wasX = b.x;
      b.x = Math.max(lo, Math.min(hi, b.x + b.vx));
      if (b.x !== wasX + b.vx || (b.sliding && level.rectHitsSolid(b.x, b.y, b.w, b.h))) { b.x = wasX; b.vx = 0; b.sliding = 1; }
      if (!b.sliding) {
        b.y = Math.max(4, b.y + b.vy);
        if (b.y >= b.feet - b.h) {
          // Down: he slides on along the floor.
          b.y = b.feet - b.h;
          while (level.rectHitsSolid(b.x, b.y, b.w, b.h) && b.y > 0) b.y -= 1;
          b.vy = 0;
          b.sliding = m.swoopSlide;
        }
      }
      for (let i = 0; i < 2; i++) this.sparks.push({ x: cx - b.vx * 2, y: b.y + 6 + Math.random() * (b.h - 8), vx: -b.vx * 0.2, vy: (Math.random() - 0.5) * 0.6, life: 6 + Math.floor(Math.random() * 6), color: i ? '#ff5a6a' : '#ffe0d8' });
      // The knife, and the blood it takes.
      if (!b.struck && this.touches(b, player) && this.hurtPlayer(player, m.swoopDamage, Math.sign(b.vx) || b.facing, b)) {
        b.struck = true;
        this.mend(b, m.theft);
        this.spark(px, player.y + 12, '#ff2a2a', 10);
        this.spark(cx, b.y + 10, '#ff2a2a', 6);
        sfx.play('punch');
      }
      if (b.sliding === 1 || b.timer > 100) {
        b.state = 'spent';
        b.timer = m.spent;
        b.vy = 0;
      }
    } else if (b.state === 'spent') {
      // On the floor, getting his breath back.
      this.walk(b, 0, 1, 0.2);
      if (--b.timer <= 0) {
        if (--b.swoopsLeft > 0 && !player.dead) {
          b.side = Math.sign(cx - px) || b.side;
          this.ganRise(b, Math.floor(m.swoopTell * 0.75), lo, hi, hoverY);
        } else {
          b.state = 'hover';
          b.side = Math.sign(cx - px) || b.side;
          b.swoopTimer = raging ? m.rageSwoopEvery : m.swoopEvery;
          b.boltTimer = Math.max(b.boltTimer, 30);
        }
      }
    }
  }

  // Into the wind-up before a swoop: a little way up and back from where he is.
  ganRise(b, ticks, lo, hi, hoverY) {
    b.state = 'rise';
    b.timer = ticks;
    b.riseX = Math.max(lo, Math.min(hi, b.x + b.side * 16));
    b.riseY = Math.max(4, hoverY - 16);
    b.telling = false;
    b.burstLeft = 0;
    sfx.play('charge');
  }

  // His bolts, while he hovers: his hand glows, then a few go at whoever he
  // is after, one at a time. A fan of them each time, once he is raging.
  ganBolts(b, player, m, raging) {
    const mx = b.facing > 0 ? b.x + b.w + 3 : b.x - 3, my = b.y + 14;
    if (b.burstLeft > 0) {
      if (--b.gunTimer > 0) return;
      const fan = raging ? m.rageFan : 1;
      const aim = Math.atan2(player.y + 14 - my, player.x + player.w / 2 - mx);
      for (let i = 0; i < fan; i++) {
        const angle = aim + (i - (fan - 1) / 2) * m.fanSpread;
        this.addShot({
          kind: 'hex', hostile: true, damage: m.damage, x: mx, y: my,
          vx: Math.cos(angle) * m.boltSpeed, vy: Math.sin(angle) * m.boltSpeed, life: 150, color: m.color,
        });
      }
      sfx.play('zap');
      b.burstLeft--;
      b.gunTimer = m.boltGap;
    } else if (b.telling) {
      if (--b.gunTimer <= 0) { b.telling = false; b.burstLeft = m.bolts; b.gunTimer = 1; }
    } else if (--b.boltTimer <= 0) {
      b.boltTimer = raging ? m.rageBoltEvery : m.boltEvery;
      b.telling = true;
      b.gunTimer = m.boltTell;
      sfx.play('charge');
    }
  }

  // Fly toward a point, easing in so as to settle there, and round walls,
  // not through them (as a soldier on his jet does).
  flyTo(b, tx, ty, speed) {
    const level = this.level;
    const dx = tx - b.x, dy = ty - b.y, away = Math.hypot(dx, dy) || 1;
    const sp = Math.min(speed, away / 8);
    b.vx += ((dx / away) * sp - b.vx) * 0.1;
    b.vy += ((dy / away) * sp - b.vy) * 0.1;
    b.x += b.vx;
    // Into the side of something: back off it, and up, to go over the top.
    if (level.rectHitsSolid(b.x, b.y, b.w, b.h)) { b.x -= b.vx; b.vx *= -0.4; b.vy = Math.min(b.vy, -1.2); }
    b.y += b.vy;
    if (level.rectHitsSolid(b.x, b.y, b.w, b.h)) { b.y -= b.vy; b.vy *= -0.4; }
    b.onGround = false;
  }

  // ---- Walter (see WALTER and FINALE) ----------------------------------------

  updateWalter(b, player) {
    const m = WALTER;
    const ratio = b.hp / b.maxHp;
    const { dx, dy } = this.offset(b, player);
    if (b.state === 'idle' || b.state === 'chase') {
      b.state = 'stalk';
      b.think = m.first;
      b.staffCool = 0;
      b.last = null;
    }
    if (b.staffCool > 0) b.staffCool--;
    if (b.fieldHit > 0) b.fieldHit--;
    if (b.sore > 0) b.sore -= m.soreEase;
    if (b.sore >= m.soreMost && ['stalk', 'close', 'recover', 'spent'].includes(b.state) && b.onGround && !player.dead) this.walterBreaks(b, player);
    // Off the roof somehow (nothing should put him there): back in the middle of it.
    if (b.y > this.level.roofY) {
      const s = this.roofSpan();
      b.x = (s.x0 + s.x1) / 2 - b.w / 2;
      b.y = this.level.roofY - b.h - TILE * 3;
      b.vx = b.vy = 0;
      b.state = 'stalk';
    }
    const flying = b.state === 'rise' || b.state === 'dive';
    if (!flying && b.state !== 'spent' && b.state !== 'laugh' && dx && !player.dead) b.facing = Math.sign(dx);
    let want = 0;

    if (b.state === 'stalk') {
      const far = Math.abs(dx);
      if (b.breaking && (--b.breaking.left <= 0 || Math.abs(b.x - b.breaking.from) > m.far || this.atEdge(b, b.breaking.dir))) { b.breaking = null; b.think = Math.min(b.think, m.breakThink); }
      if (b.breaking) want = b.breaking.dir;
      else if (far > m.far) want = Math.sign(dx);
      else if (far < m.near && b.staffCool > 0) want = -Math.sign(dx) * 0.7; // backing off after a swing
      if (b.breaking) {
        // Nothing else until he is clear of them.
      } else if (!player.dead && far < m.reach && Math.abs(dy) < 26 && b.staffCool === 0 && b.onGround) {
        b.state = 'windup';
        b.timer = m.windup;
      } else if (--b.think <= 0 && !player.dead && b.onGround) this.walterChooses(b, player, ratio);
    } else if (b.state === 'close') {
      // In at them with the staff, until in reach or out of time.
      const far = Math.abs(dx);
      if (!player.dead && far < m.reach && Math.abs(dy) < 26 && b.staffCool === 0 && b.onGround) {
        b.state = 'windup';
        b.timer = m.windup;
      } else if (player.dead || --b.timer <= 0) this.walterStalks(b);
      else if (far > 6) want = Math.sign(dx);
    } else if (b.state === 'windup') {
      if (--b.timer <= 0) {
        const x = b.facing > 0 ? b.x + b.w / 2 : b.x + b.w / 2 - m.reach - 4;
        const hit = !player.dead && player.x < x + m.reach + 4 && player.x + player.w > x && player.y < b.y + b.h && player.y + player.h > b.y - 4;
        if (hit && this.hurtPlayer(player, m.staffDamage, b.facing, b)) this.spark(player.x + player.w / 2, player.y + 12, '#ff7a5a', 6);
        this.spark(b.facing > 0 ? b.x + b.w + 8 : b.x - 8, b.y + b.h - 2, '#ffd27a', 5);
        sfx.play('punch');
        b.state = 'recover';
        b.timer = m.recover;
        b.staffCool = m.staffCool;
      }
    } else if (b.state === 'recover') {
      if (--b.timer <= 0) this.walterStalks(b);
    } else if (b.state === 'tell') {
      // The hand glows: blood is about to be taken.
      if (--b.timer <= 0) {
        if (this.walterReaches(b, player)) {
          b.state = 'drain';
          b.drain = { t: 0, taken: 0 };
          sfx.play('drain');
        } else this.walterStalks(b);
      }
    } else if (b.state === 'drain') {
      const d = b.drain;
      d.t++;
      if (!this.walterReaches(b, player)) this.walterThrows(b);
      else if (d.t % m.drainEvery === 0) {
        // A point of their blood, and his.
        player.damage(1);
        player.invulnerable = Math.max(player.invulnerable, 8);
        this.mend(b, 1);
        d.taken++;
        this.spark(player.x + player.w / 2, player.y + 12, '#ff2a2a', 4);
        if (d.taken % 2) sfx.play('drain');
        if (d.taken >= m.drainMost || player.dead) this.walterThrows(b);
      }
    } else if (b.state === 'pulse') {
      if (--b.timer <= 0) {
        this.rings.push({ x: b.x + b.w / 2, r: 4, speed: m.pulseSpeed, reach: m.pulseReach, h: m.pulseH, hit: false });
        sfx.play('nullify');
        // Low on health, a wave of fire after it, from the far side of whoever he is after.
        if (ratio <= m.chainFrom) {
          const from = dx > 0 ? this.roofSpan().x1 - 4 : this.roofSpan().x0 + 4;
          this.waves.push({ x: from, dir: dx > 0 ? -1 : 1, speed: m.waveSpeed, h: m.waveH, wait: m.waveDelay });
        }
        this.walterStalks(b);
      }
    } else if (b.state === 'fly') {
      if (b.flight <= 0) this.walterDives(b, player);
      else if (--b.think <= 0 && !player.dead) {
        const off = Math.abs(dx);
        if (off > m.fireBeyond && b.flight > m.fireTell && !this.flames.length) { b.state = 'fire'; b.timer = m.fireTell; sfx.play('rumble'); }
        else if (b.flight > m.castTell) { b.state = 'cast'; b.timer = m.castTell; sfx.play('charge'); }
      }
    } else if (b.state === 'cast') {
      if (--b.timer <= 0) {
        this.walterCasts(b, player);
        this.walterStalks(b);
      }
    } else if (b.state === 'fire') {
      // His hand up, dragging the fire in off the horizon.
      if (this.tick % 3 === 0) this.sparks.push({ x: b.x + b.w / 2 + b.facing * 3, y: b.y - 2, vx: (Math.random() - 0.5) * 0.4, vy: -1.5 - Math.random(), life: 14, color: '#ff8a3a' });
      if (--b.timer <= 0) {
        this.walterCallsFire(b, player);
        this.walterStalks(b);
      }
    } else if (b.state === 'rise') {
      this.flyTo(b, b.riseX, b.riseY, 1.8);
      if (this.tick % 4 === 0) this.spark(b.x + b.w / 2 + b.facing * 5, b.y + 12, '#ffffff', 1); // the knife
      if (--b.timer <= 0) {
        const tx = player.x + player.w / 2 - b.w / 2, ty = b.feet - b.h;
        const ddx = tx - b.x, ddy = Math.max(8, ty - b.y), away = Math.hypot(ddx, ddy) || 1;
        b.vx = (ddx / away) * m.diveSpeed;
        b.vy = (ddy / away) * m.diveSpeed;
        b.state = 'dive';
        b.struck = false;
        b.timer = 0;
        sfx.play('jet');
      }
    } else if (b.state === 'dive') {
      b.timer++;
      const lo = this.roofSpan().x0 + 2, hi = this.roofSpan().x1 - 2 - b.w;
      b.x = Math.max(lo, Math.min(hi, b.x + b.vx));
      b.y += b.vy;
      for (let i = 0; i < 2; i++) this.sparks.push({ x: b.x + b.w / 2 - b.vx * 2, y: b.y + 4 + Math.random() * (b.h - 6), vx: -b.vx * 0.2, vy: (Math.random() - 0.5) * 0.5, life: 7, color: i ? '#ff5a6a' : '#ffe0d8' });
      if (!b.struck && this.touches(b, player) && this.hurtPlayer(player, m.diveDamage, Math.sign(b.vx) || b.facing, b)) {
        b.struck = true;
        this.mend(b, m.theft);
        this.spark(player.x + player.w / 2, player.y + 12, '#ff2a2a', 10);
        sfx.play('punch');
      }
      if (this.level.rectHitsSolid(b.x, b.y, b.w, b.h) || b.timer > 90) {
        // Down: on the floor, or whatever he came down on.
        while (this.level.rectHitsSolid(b.x, b.y, b.w, b.h) && b.y > 0) b.y -= 1;
        b.vx *= 0.3;
        b.vy = 0;
        b.state = 'spent';
        b.again = !b.again && ratio <= m.chainFrom; // low on health, once more before he stays down
        b.timer = b.again ? m.again : m.spent;
        b.onFoot = 1 + (Math.random() < 1 / 3 ? 1 : 0);
        this.spark(b.x + b.w / 2, b.y + b.h, '#c2c8d6', 8);
      }
    } else if (b.state === 'spent') {
      if (--b.timer <= 0) { if (b.again && !player.dead) this.walterDives(b, player); else this.walterStalks(b); }
    } else if (b.state === 'laugh') {
      if (b.timer !== Infinity && --b.timer <= 0) this.walterStalks(b);
      else if (this.tick % m.laughEvery === 0 && !player.dead) sfx.play('laugh');
    }

    if (b.state === 'rise' || b.state === 'dive') return;
    if (b.aloft) {
      // Off to the side of them he is on, drifting, never past the edges of the roof.
      b.flight--;
      const s = this.roofSpan(), side = Math.sign(b.x + b.w / 2 - (player.x + player.w / 2)) || 1;
      const x = player.x + player.w / 2 - b.w / 2 + side * m.aside + Math.sin(this.tick / 26) * 14;
      this.flyTo(b, Math.max(s.x0 + 8, Math.min(s.x1 - 8 - b.w, x)), Math.max(4, this.level.roofY - m.flyHeight - b.h + Math.sin(this.tick / 17) * 4), m.flySpeed);
      return;
    }
    if (this.atEdge(b, want)) want = 0;
    this.walk(b, want, b.state === 'close' || b.breaking ? m.closeSpeed : m.speed, m.accel, { hop: m.hop });
  }

  // Struck too often where he stands: away from whoever is at him (WALTER, `sore`).
  walterBreaks(b, player) {
    const m = WALTER, at = b.x + b.w / 2, s = this.roofSpan();
    const near = [player, this.golem].filter((o) => o && Math.abs(o.x + o.w / 2 - at) < m.near && Math.abs(o.y + o.h - b.y - b.h) < 40)
      .sort((o, q) => Math.abs(o.x + o.w / 2 - at) - Math.abs(q.x + q.w / 2 - at))[0];
    if (!near) return;
    b.again = false; // up already: not to dive a second time
    this.walterStalks(b);
    b.sore = 0;
    let dir = Math.sign(at - (near.x + near.w / 2)) || -b.facing;
    if ((dir > 0 ? s.x1 - at : at - s.x0) < m.breakRoom) dir = -dir;
    b.breaking = { dir, left: m.breakFor, from: b.x };
  }

  // Back to stalking whoever is on screen, with a moment before the next thing he does.
  // In the air, to flying.
  walterStalks(b) {
    const [lo, hi] = b.aloft ? WALTER.airThink : WALTER.think;
    b.state = b.aloft ? 'fly' : 'stalk';
    b.breaking = null;
    b.think = lo + Math.floor(Math.random() * (hi - lo));
    b.drain = null;
  }

  // What he does next: never the same thing twice running, but for coming in
  // with the staff.
  walterChooses(b, player, ratio) {
    const m = WALTER;
    if (ratio <= m.diveFrom && !(b.onFoot > 0)) {
      b.aloft = true;
      b.flight = m.flyFor;
      b.last = null;
      this.walterStalks(b);
      sfx.play('jet');
      return;
    }
    if (b.onFoot > 0) b.onFoot--;
    const options = [];
    const off = Math.abs(this.offset(b, player).dx), near = off <= m.far;
    if (this.walterReaches(b, player)) options.push('tell', 'tell');
    options.push('pulse');
    if (off > m.fireBeyond) options.push('fire'); // flashfire only for whoever keeps their distance
    options.push(...(near ? Array(options.length).fill('close') : ['close'])); // half the time, up close
    const pick = options.filter((o) => o !== b.last || o === 'close');
    const choice = pick[Math.floor(Math.random() * pick.length)];
    b.last = choice;
    b.state = choice;
    b.vx = 0;
    if (choice === 'close') b.timer = m.closeFor;
    else if (choice === 'tell') { b.timer = m.drainTell; sfx.play('charge'); }
    else if (choice === 'pulse') { b.timer = m.pulseTell; sfx.play('charge'); }
    else { b.timer = m.fireTell; sfx.play('rumble'); }
  }

  // Up, his knife out, for the dive: from the roof, or out of a flight.
  walterDives(b, player) {
    const m = WALTER, s = this.roofSpan();
    b.aloft = false;
    b.state = 'rise';
    b.timer = m.diveTell;
    b.feet = player.y + player.h;
    b.riseX = Math.max(s.x0 + 8, Math.min(s.x1 - 8 - b.w, b.x - Math.sign(player.x - b.x) * 20));
    b.riseY = Math.max(4, Math.min(b.y, b.feet - m.diveHeight - b.h));
    sfx.play('charge');
  }

  // From the air: spheres of blood in a fan, the middle one at whoever is on screen.
  walterCasts(b, player) {
    const m = WALTER, hx = b.x + b.w / 2 + b.facing * 5, hy = b.y + WALTER_HAND;
    const at = Math.atan2(player.y + 14 - hy, player.x + player.w / 2 - hx);
    for (let i = 0; i < m.castShots; i++) {
      const a = at + (i - (m.castShots - 1) / 2) * m.castSpread;
      this.addShot({ kind: 'blood', hostile: true, damage: m.castDamage, x: hx, y: hy, radius: m.sphereRadius + 1,
        vx: Math.cos(a) * m.sphereSpeed, vy: Math.sin(a) * m.sphereSpeed, life: 220, color: '#c0102a' });
    }
    sfx.play('lob');
  }

  // Whether the thread of blood can reach whoever is on screen: near
  // enough, with nothing solid between his hand and them.
  walterReaches(b, player) {
    if (player.dead) return false;
    const hx = b.x + b.w / 2 + b.facing * 5, hy = b.y + WALTER_HAND;
    const px = player.x + player.w / 2, py = player.y + WALTER_HAND;
    return Math.hypot(px - hx, py - hy) < WALTER.drainRange && this.lineOfSight(hx, hy, px, py);
  }

  // The thread is cut, or he has all he wants: the sphere goes at them.
  walterThrows(b) {
    const d = b.drain;
    const player = this.player;
    if (d && d.taken > 0 && player && !player.dead) {
      const m = WALTER;
      const hx = b.x + b.w / 2 + b.facing * 5, hy = b.y + WALTER_HAND;
      const px = player.x + player.w / 2, py = player.y + 14, far = Math.hypot(px - hx, py - hy) || 1;
      this.addShot({
        kind: 'blood', hostile: true, damage: Math.ceil(d.taken * m.sphereShare), x: hx, y: hy, radius: m.sphereRadius + d.taken,
        vx: ((px - hx) / far) * m.sphereSpeed, vy: ((py - hy) / far) * m.sphereSpeed, life: 220, color: '#c0102a',
      });
      sfx.play('lob');
    }
    this.walterStalks(b);
  }

  // Flashfire: a column from the sky, coming down a little way out from him
  // on the side whoever is on screen is, never on top of them, and sweeping
  // slowly toward them. It never comes nearer an edge of the roof than a
  // tile (fireRange), so whoever it drives there has that last tile to
  // stand on, if they can keep their footing.
  walterCallsFire(b, player) {
    const m = WALTER, px = player.x + player.w / 2;
    const dir = Math.sign(px - (b.x + b.w / 2)) || b.facing;
    const [lo, hi] = this.fireRange(m.fireWidth);
    let x = b.x + b.w / 2 + dir * m.fireFrom;
    const clear = m.fireWidth / 2 + player.w / 2 + 4; // not on them
    x = dir > 0 ? Math.min(x, px - clear) : Math.max(x, px + clear);
    this.flames.push({ x: Math.max(lo, Math.min(hi, x)), dir, t: 0, warn: m.fireWarn, on: m.fireOn, w: m.fireWidth, speed: m.fireSpeed });
  }

  // The stretch of roof between its two edges (or its walls, if it had any).
  roofSpan() {
    return this.level.roofEdge || { x0: this.level.wallLeft * TILE, x1: this.level.wallRight * TILE };
  }

  // Where the middle of a column of fire `w` wide can be: never nearer
  // either edge of the roof than a tile.
  fireRange(w) {
    const s = this.roofSpan();
    return [s.x0 + TILE + w / 2, s.x1 - TILE - w / 2];
  }

  // Everyone in the party who falls on the roof, he laughs at (main.js).
  // Over the last of them, for good.
  walterLaughs(forever = false) {
    const b = this.beasts.find((o) => o.kind === 'walter');
    if (!b || this.finale) return;
    b.drain = null;
    b.aloft = b.again = false; // down he comes to do it
    b.breaking = null;
    b.state = 'laugh';
    b.vx = 0;
    b.timer = forever ? Infinity : WALTER.laugh;
    sfx.play('laugh');
  }

  // His rings, the fire, and the waves of it. What touches whoever is on
  // screen does what it does to them.
  updateWalterThings(player) {
    if (this.finale) return;
    const m = WALTER, feet = player.y + player.h, px = player.x + player.w / 2;
    for (const ring of this.rings) {
      ring.r += ring.speed;
      const low = feet > this.level.roofY - ring.h;
      const back = Math.abs(px - (ring.x - ring.r)) < 6, ahead = Math.abs(px - (ring.x + ring.r)) < 6;
      if (!ring.hit && !player.dead && low && (back || ahead)) {
        ring.hit = true;
        player.nullify(m.nullTicks);
        player.shove(ahead ? 1 : -1, m.pulsePush, m.pulseLift);
        this.spark(px, player.y + 14, '#c07ae8', 10);
        sfx.play('nullify');
      }
    }
    this.rings = this.rings.filter((r) => r.r < r.reach);
    for (const f of this.flames) {
      f.t++;
      if (f.t === f.warn) sfx.play('flare');
      if (f.t < f.warn) continue;
      const [lo, hi] = this.fireRange(f.w);
      f.x = Math.max(lo, Math.min(hi, f.x + f.dir * f.speed));
      // Burning where it meets the roof.
      for (let i = 0; i < 2; i++) this.sparks.push({ x: f.x + (Math.random() - 0.5) * f.w, y: this.level.roofY - 2, vx: (Math.random() - 0.5) * 1.5, vy: -1 - Math.random() * 1.5, life: 8 + Math.floor(Math.random() * 6), color: Math.random() < 0.5 ? '#ffe27a' : '#ff6a20' });
      if (!player.dead && player.x + player.w > f.x - f.w / 2 && player.x < f.x + f.w / 2) {
        if (player.hurt(m.fireDamage, px < f.x ? -1 : 1, f)) this.spark(px, player.y + 14, '#ffb040', 8);
      }
    }
    this.flames = this.flames.filter((f) => f.t < f.warn + f.on);
    for (const w of this.waves) {
      if (w.wait > 0) { w.wait--; continue; }
      w.x += w.dir * w.speed;
      if (!player.dead && Math.abs(px - w.x) < 7 && feet > this.level.roofY - w.h && player.hurt(m.waveDamage, w.dir, w)) this.spark(px, player.y + 20, '#ffb040', 6);
    }
    this.waves = this.waves.filter((w) => w.x > this.roofSpan().x0 - 8 && w.x < this.roofSpan().x1 + 8);
  }

  // The blow that would have killed him: everything stops (FINALE).
  beginFinale(b) {
    b.state = 'beaten';
    b.hurtFlash = 0; // the freeze has its own flash (drawWalter)
    b.vx = b.vy = 0;
    b.drain = null;
    b.grip = null;
    b.thrown = null;
    this.shots = this.shots.filter((s) => !s.hostile);
    this.rings = [];
    this.waves = [];
    this.flames = [];
    this.finale = { walter: b, t: 0 };
    this.spark(b.x + b.w / 2, b.y + 12, '#ffffff', 16);
  }

  // One tick of his end. Only what has to do with him moves.
  updateFinale() {
    const f = this.finale, b = f.walter, F = FINALE;
    f.t++;
    // Beaten in the air, he falls to the roof once the freeze is over.
    if (f.t > F.freeze && b.y + b.h < this.level.roofY) {
      b.vy += BEAST_GRAVITY;
      b.y += b.vy;
      while (this.level.rectHitsSolid(b.x, b.y, b.w, b.h) && b.y > 0) { b.y = Math.ceil(b.y) - 1; b.vy = 0; }
    }
    const cx = b.x + b.w / 2, feet = b.y + b.h;
    // Calling the fire: sparks rising from his hand, fewer as nothing comes.
    if (f.t > F.kneel && f.t < F.strike && this.tick % (f.t < F.raised ? 4 : 11) === 0) {
      this.sparks.push({ x: cx + b.facing * 3, y: feet - 34, vx: (Math.random() - 0.5) * 0.3, vy: -1.2 - Math.random(), life: 12, color: '#ff8a3a' });
    }
    // The fire comes down, and he burns.
    if (f.t >= F.strike && f.t < F.burnt) {
      for (let i = 0; i < 3; i++) this.sparks.push({ x: cx + (Math.random() - 0.5) * 22, y: feet - Math.random() * 30, vx: (Math.random() - 0.5) * 1.6, vy: -1 - Math.random() * 2, life: 10 + Math.floor(Math.random() * 10), color: Math.random() < 0.5 ? '#ffe27a' : '#ff6a20' });
    }
    if (f.t >= F.strike + 50 && f.t < F.burnt + 40) {
      // What is left of him goes on the wind.
      const left = 1 - (f.t - F.strike - 50) / (F.burnt + 40 - F.strike - 50);
      for (let i = 0; i < 2; i++) {
        this.cinders.push({
          x: cx + (Math.random() - 0.5) * 10, y: feet - Math.random() * 26 * Math.max(0.2, left),
          vx: 0.4 + Math.random() * 1.2, vy: -0.4 - Math.random() * 0.8, life: 80 + Math.floor(Math.random() * 80),
        });
      }
    }
    for (const c of this.cinders) {
      c.x += c.vx;
      c.y += c.vy;
      c.vx += 0.01;
      c.vy += (Math.random() - 0.55) * 0.06;
      c.life--;
    }
    this.cinders = this.cinders.filter((c) => c.life > 0);
    for (const p of this.sparks) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.05;
      p.life--;
    }
    this.sparks = this.sparks.filter((p) => p.life > 0);
  }

  // Walter, as he is: on his feet, laughing, in the air, or at his end.
  drawWalter(ctx, b, camX) {
    const m = WALTER, sw = m.spriteW, sh = m.spriteH;
    const x = Math.round(b.x - camX) - (sw - b.w) / 2, y = Math.round(b.y) - (sh - b.h);
    const f = this.finale, F = FINALE, t = f ? f.t : 0;
    // The thread of blood, from them to the sphere in his hand.
    const hx = Math.round(b.x + b.w / 2 + b.facing * 5 - camX), hy = Math.round(b.y + WALTER_HAND);
    if (b.state === 'drain' && b.drain && this.player) {
      const px = this.player.x + this.player.w / 2 - camX, py = this.player.y + WALTER_HAND;
      const n = Math.ceil(Math.hypot(px - hx, py - hy) / 3);
      for (let i = 0; i <= n; i++) {
        const k = i / n, wob = Math.sin(k * 9 + this.tick / 3) * 2 * Math.sin(k * Math.PI);
        const flow = ((i + Math.floor(this.tick / 2)) % 4) === 0;
        ctx.fillStyle = flow ? '#ff5a5a' : '#8a0a18';
        ctx.fillRect(Math.round(px + (hx - px) * k), Math.round(py + (hy - py) * k + wob), flow ? 2 : 1, flow ? 2 : 1);
      }
    }
    if (f && t >= F.burnt) {
      // Nothing left but the mark where he knelt.
      ctx.fillStyle = 'rgba(10, 6, 6, 0.8)';
      ctx.fillRect(Math.round(b.x - camX) - 6, Math.round(b.y + b.h) - 1, b.w + 12, 2);
      return;
    }
    const kneeling = f && t >= F.freeze;
    const sink = kneeling ? Math.round(KNEEL_SINK * Math.min(1, (t - F.freeze) / (F.kneel - F.freeze))) : 0;
    const walking = b.onGround && Math.abs(b.vx) > 0.2 && !f;
    const lit = !f && ['windup', 'tell', 'drain', 'cast', 'fire', 'pulse'].includes(b.state);
    const frame = f ? 0 : !b.onGround ? 5 : walking ? 1 + Math.floor(b.stride / 7) % 4 : 0;
    const bob = b.state === 'laugh' ? (Math.floor(this.tick / 6) % 2) : 0; // shaking with it
    ctx.save();
    if (b.facing < 0) { ctx.translate(x + sw, y + bob); ctx.scale(-1, 1); } else ctx.translate(x, y + bob);
    if (f && t >= F.strike) {
      // Burning: white, then orange, then black, shrinking down into the
      // roof. The colour goes over his shape alone, on a canvas of its own.
      const k = (t - F.strike) / (F.burnt - F.strike);
      const left = Math.max(0, 1 - k * 1.1);
      const h = Math.round((sh - sink) * left);
      if (h > 0) {
        const tint = this.tintCanvas || (this.tintCanvas = Object.assign(document.createElement('canvas'), { width: sw, height: sh }));
        const tc = tint.getContext('2d');
        tc.globalCompositeOperation = 'source-over';
        tc.clearRect(0, 0, sw, sh);
        tc.drawImage(this.sprites.walterCall, sw, 0, sw, sh - sink, 0, sh - h, sw, h); // his arm still up
        tc.globalCompositeOperation = 'source-atop';
        tc.fillStyle = k < 0.15 ? '#ffffff' : k < 0.45 ? '#ff8a20' : '#1a0806';
        tc.fillRect(0, 0, sw, sh);
        ctx.globalAlpha = Math.min(1, left * 1.5);
        ctx.drawImage(tint, 0, 0);
      }
      ctx.restore();
      this.drawStrike(ctx, b, camX, t);
      return;
    }
    // Calling fire, in the fight or at the last: his arm half raised, then straight up (walter_call.png).
    const call = f ? (t < F.kneel - 20 ? -1 : t < (F.kneel + F.raised) / 2 ? 0 : 1)
      : b.state === 'fire' ? (WALTER.fireTell - b.timer < WALTER_CALL.half ? 0 : 1) : -1;
    if (call >= 0) ctx.drawImage(this.sprites.walterCall, call * sw, 0, sw, sh - sink, 0, sink, sw, sh - sink);
    else if (sink) ctx.drawImage(this.sprites.walter, 0, 0, sw, sh - sink, 0, sink, sw, sh - sink);
    else ctx.drawImage(this.sprites.walter, (frame + (lit ? 6 : 0)) * sw, 0, sw, sh, 0, 0, sw, sh);
    if (b.state === 'rise' && Math.floor(this.tick / 3) % 2) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(this.sprites.walter, 5 * sw, 0, sw, sh, 0, 0, sw, sh);
      ctx.globalCompositeOperation = 'source-over';
    }
    // The reservoir under his cloak: a glow at his belt, gone dark before the ring.
    const dark = b.state === 'pulse';
    ctx.fillStyle = dark ? (Math.floor(this.tick / 3) % 2 ? '#2a0a3a' : '#c07ae8') : Math.floor(this.tick / 20) % 2 ? '#ff7a6a' : '#d03a3a';
    ctx.fillRect(7, 18 + sink, 2, 2);
    if (call >= 0) {
      // The raised hand: lit while he calls the fire; at the last, a flicker now and then, and nothing.
      const [hx, hy] = WALTER_CALL.hand[call];
      const glow = f ? (t >= F.raised && Math.floor(this.tick / 9) % 3 === 0) : true;
      if (glow) {
        ctx.fillStyle = Math.floor(this.tick / 3) % 2 ? '#ffffff' : '#ff8a3a';
        ctx.fillRect(hx - 1, hy - 1 + sink, 3, 3);
      }
    } else if (lit && b.state !== 'pulse') {
      // His hand lit, blood red, to steal with.
      ctx.fillStyle = Math.floor(this.tick / 3) % 2 ? '#ffffff' : '#ff2a3a';
      ctx.fillRect(sw - 4, 13, 3, 3);
    }
    if (b.hurtFlash > 0 || (f && t < F.freeze)) {
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(2, sh - b.h + sink, sw - 4, b.h - 4);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    if (!f && !WALTER_OPEN.has(b.state)) {
      // His field, while it is up: a faint red shell round him, which
      // flares where a hit lands on it.
      const cx = Math.round(b.x + b.w / 2 - camX), cy = Math.round(b.y + b.h / 2);
      const rx = b.w / 2 + 5, ry = b.h / 2 + 4, hit = (b.fieldHit || 0) / FIELD_FLASH;
      for (let i = 0; i < 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        if (!hit && (i + Math.floor(this.tick / 4)) % 4) continue; // only a glimmer at rest
        ctx.fillStyle = hit ? `rgba(255, 200, 190, ${0.5 + hit * 0.5})` : 'rgba(255, 90, 80, 0.55)';
        ctx.fillRect(Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry), 1, 1);
      }
    }
    if (f) this.drawStrike(ctx, b, camX, t);
  }

  // The last flashfire, straight down out of the sky onto him alone.
  drawStrike(ctx, b, camX, t) {
    const F = FINALE;
    const LAST = 70; // ticks it comes down for: after that he burns on by himself
    if (t >= F.strike - 6 && t < F.strike + LAST) {
      const k = Math.min(1, (t - F.strike + 6) / 10), after = Math.max(0, t - F.strike - 20) / (LAST - 20);
      const fade = 1 - after;
      const cx = Math.round(b.x + b.w / 2 - camX), half = Math.max(1, Math.round((4 + 8 * k) * (1 - after * 0.8)));
      const top = Math.round(this.view ? this.view.y : 0), bottom = Math.round(b.y + b.h);
      for (let yy = top; yy < bottom; yy += 2) {
        const w = half + Math.round(Math.sin(yy / 7 + this.tick / 2) * 2 + Math.random() * 2);
        ctx.fillStyle = `rgba(255, ${Math.round(120 + 100 * Math.random())}, 40, ${0.75 * fade})`;
        ctx.fillRect(cx - w, yy, w * 2, 2);
        ctx.fillStyle = `rgba(255, 250, 220, ${0.8 * fade})`;
        ctx.fillRect(cx - Math.round(w / 3), yy, Math.round(w / 3) * 2, 2);
      }
    }
  }

  // His rings, the fire on the roof, the waves, and the cinders of him.
  drawWalterThings(ctx, camX) {
    const floor = this.level.roofY;
    for (const ring of this.rings) {
      for (const side of [-1, 1]) {
        const x = Math.round(ring.x + side * ring.r - camX);
        for (let i = 0; i < ring.h; i++) {
          ctx.fillStyle = (i + Math.floor(this.tick / 2)) % 3 ? 'rgba(192, 122, 232, 0.85)' : '#f0d8ff';
          ctx.fillRect(x - 1 + Math.round(Math.sin(i + this.tick / 3)), floor - 1 - i, 2, 1);
        }
        ctx.fillStyle = 'rgba(60, 20, 90, 0.5)';
        ctx.fillRect(x - side * 6, floor - 3, 6, 3);
      }
    }
    for (const f of this.flames) {
      const cx = Math.round(f.x - camX), top = Math.round(this.view ? this.view.y : 0);
      if (f.t < f.warn) {
        // Coming: a thin streak down out of the sky, and the roof's cracks
        // glowing where it will strike.
        const on = f.t > f.warn * 0.5 ? Math.floor(this.tick / 3) % 2 : Math.floor(this.tick / 8) % 2;
        ctx.fillStyle = on ? 'rgba(255, 140, 60, 0.7)' : 'rgba(255, 80, 30, 0.35)';
        ctx.fillRect(cx, top, 1, floor - top);
        for (let i = -f.w / 2; i < f.w / 2; i += 3) {
          ctx.fillStyle = on ? '#ff6a20' : '#7a2010';
          ctx.fillRect(cx + i, floor - 1 - ((i * 7 + 99) % 3), 2, 1);
        }
        continue;
      }
      // The column, from the top of the screen to the roof, roaring and
      // writhing, with a white-hot core; it flares as it strikes, and
      // thins as it dies.
      const left = f.warn + f.on - f.t;
      const k = Math.min(1, (f.t - f.warn) / 6) * (left < 20 ? left / 20 : 1);
      const half = Math.max(1, Math.round((f.w / 2) * k + (f.t - f.warn < 6 ? 4 : 0)));
      for (let yy = top; yy < floor; yy += 2) {
        const w = half + Math.round(Math.sin(yy / 9 + this.tick / 3) * 2 + Math.random() * 2);
        ctx.fillStyle = `rgba(255, ${Math.round(90 + 80 * Math.random())}, 30, 0.8)`;
        ctx.fillRect(cx - w, yy, w * 2, 2);
        ctx.fillStyle = 'rgba(255, 240, 190, 0.85)';
        ctx.fillRect(cx - Math.round(w / 3), yy, Math.max(1, Math.round(w / 3) * 2), 2);
      }
    }
    for (const wv of this.waves) {
      if (wv.wait > 0) continue;
      const x = Math.round(wv.x - camX);
      for (let i = -6; i <= 6; i += 2) {
        const h = Math.round(wv.h * (1 - Math.abs(i) / 8) * (0.8 + 0.2 * Math.sin(this.tick / 2 + i)));
        ctx.fillStyle = 'rgba(255, 90, 30, 0.85)';
        ctx.fillRect(x + i, floor - h, 2, h);
        ctx.fillStyle = 'rgba(255, 230, 120, 0.9)';
        ctx.fillRect(x + i, floor - Math.round(h / 2), 2, Math.round(h / 2));
      }
    }
    for (const c of this.cinders) {
      ctx.fillStyle = c.life > 60 ? (c.life % 7 < 3 ? '#ffb040' : '#ff6a20') : c.life > 25 ? '#7a2a14' : '#2a1410';
      ctx.fillRect(Math.round(c.x - camX), Math.round(c.y), 1, 1);
    }
  }

  updateSoldier(b, player) {
    const m = RETURNERS.soldier, level = this.level;
    const { dx, dy } = this.offset(b, player);
    if (b.state === 'idle' && !player.dead && (this.view && this.onScreen(b) || (Math.abs(dx) < m.notice && Math.abs(dy) < 100))) this.rouse(b);

    if (b.jet > 0) { this.updateJet(b, player); return; }
    let want = 0;
    if (b.state === 'chase') {
      b.facing = Math.sign(dx) || b.facing;
      const mx = b.facing > 0 ? b.x + b.w + 5 : b.x - 5, my = b.y + 11;
      // The jet: when it is due, or when he has been getting nowhere.
      if (b.jetWait > 0) b.jetWait--;
      const stuck = b.blocked || !this.lineOfSight(mx, my, player.x + player.w / 2, player.y + 14);
      b.stuck = stuck ? b.stuck + 1 : Math.max(0, b.stuck - 1);
      if (!player.dead && !level.lowCeiling && b.onGround && !b.telling && !b.burstLeft && Math.abs(dx) < m.jetRange
        && (b.jetWait === 0 || (b.stuck > m.jetStuck && b.jetWait < m.jetEvery / 2))
        && this.beasts.filter((o) => o.jet > 0).length < JET_ALOFT) {
        b.jet = m.jetTicks;
        b.jetFloor = b.y + b.h;
        b.vy = -2.5;
        sfx.play('jet');
        this.updateJet(b, player);
        return;
      }
      const busy = this.gun(b, m, player, mx, b.y + m.kneelMuzzle);
      // Not while the rifle is up: they kneel to fire.
      if (!busy) {
        want = Math.abs(dx) > m.far ? Math.sign(dx) : Math.abs(dx) < m.near ? -Math.sign(dx) : 0;
        if (want) b.pace = 0;
        else {
          // Where he wants to be: up and down, until the rifle is ready.
          if (!b.pace || b.blocked) { b.paceDir = -(b.paceDir || Math.sign(dx)); b.pace = Math.round(m.pace * (0.6 + Math.random() * 0.8)); }
          b.pace--;
          want = b.paceDir;
        }
      }
    }
    // Nor out of the stretch a level keeps them to (`level.pen`), either way:
    // backing off must not lead whoever is after them out of the fight.
    const pen = level.pen;
    if (pen && ((want < 0 && b.x <= pen.x0) || (want > 0 && b.x + b.w >= pen.x1))) want = 0;
    // Nor off an edge, forwards or backwards.
    if (this.atEdge(b, want)) want = 0;
    this.walk(b, want, m.speed, m.accel, { hop: m.hop });
  }

  // A soldier on his jet (see RETURNERS): straight up from where he took
  // off, with no gravity, and he stops at a roof.
  updateJet(b, player) {
    const m = RETURNERS.soldier, level = this.level;
    const aloft = m.jetTicks - b.jet;
    const px = player.x + player.w / 2, py = player.y + 14;
    const cx = b.x + b.w / 2;
    const tx = cx;
    const ty = Math.max(8, b.jetFloor - m.jetHeight - b.h) + Math.sin(this.tick / 9) * 2;
    const dx = tx - cx, dy = ty - b.y, away = Math.hypot(dx, dy) || 1;
    const speed = Math.min(m.jetSpeed, away / 8); // easing in, so he settles
    b.vx += ((dx / away) * speed - b.vx) * 0.1;
    b.vy += ((dy / away) * speed - b.vy) * 0.1;
    b.facing = Math.sign(px - cx) || b.facing;
    b.x += b.vx;
    if (level.rectHitsSolid(b.x, b.y, b.w, b.h)) { b.x -= b.vx; b.vx *= -0.4; }
    b.y += b.vy;
    if (level.rectHitsSolid(b.x, b.y, b.w, b.h)) { b.y -= b.vy; b.vy *= -0.4; }
    b.onGround = false;
    b.blocked = false;
    // The flame under him.
    for (let i = 0; i < 2; i++) {
      this.sparks.push({
        x: cx - b.facing * 3 + (Math.random() * 4 - 2), y: b.y + b.h - 2,
        vx: -b.vx * 0.3 + (Math.random() - 0.5) * 0.6, vy: 1.6 + Math.random(),
        life: 5 + Math.floor(Math.random() * 6), color: i ? '#ffb040' : '#e8fbff',
      });
    }
    // Once he has his angle: his burst (or `jetBursts` of them, well apart),
    // while he has a line.
    const since = aloft - m.jetTell, inBurst = since >= 0 && since % m.jetBurstEvery < m.burst * m.gap
      && Math.floor(since / m.jetBurstEvery) < m.jetBursts;
    b.hosing = inBurst && !player.dead; // the rifle up (the firing frame)
    const mx = b.facing > 0 ? b.x + b.w + 5 : b.x - 5, my = b.y + 11;
    if (b.hosing && (since % m.jetBurstEvery) % m.gap === 0 && this.lineOfSight(mx, my, px, py)) {
      const angle = Math.atan2(py - my, px - mx) + (Math.random() * 2 - 1) * m.jetSpread;
      this.addShot({
        kind: 'bullet', hostile: true, damage: m.damage,
        x: mx, y: my, vx: Math.cos(angle) * m.shotSpeed, vy: Math.sin(angle) * m.shotSpeed,
        life: Math.ceil(m.range / m.shotSpeed) + 20, color: '#ffd070',
      });
      sfx.play('hunterShot');
    }
    if (--b.jet <= 0 || player.dead) {
      // Spent: he drops, and takes a moment before the rifle comes up again.
      b.jet = 0;
      b.hosing = false;
      b.stuck = 0;
      b.jetWait = Math.floor(m.jetEvery * (0.7 + Math.random() * 0.6));
      b.telling = false;
      b.burstLeft = 0;
      b.gunTimer = Math.max(b.gunTimer, 50);
    }
  }

  // A tower's gun. The muzzle is out past the edge of the platform it sits
  // on, so the platform does not block its own line down; anyone at the
  // foot of the tower is under the platform and out of its sight.
  updateTurret(b, player) {
    const { dx } = this.offset(b, player);
    const g = { ...RETURNERS.turret, ...this.level.guns };
    if (g.tracks || (!b.telling && !b.burstLeft)) b.facing = Math.sign(dx) || b.facing;
    this.gun(b, g, player, b.facing > 0 ? b.x + b.w + 3 : b.x - 3, b.y + 5);
  }

  // The buggy sits where it stopped, nose toward the way the party came.
  // The gun on its roof fires to either side.
  updateBuggy(b, player) {
    b.vx = 0;
    this.moveBeast(b);
    const g = RETURNERS.buggy;
    this.gun(b, g, player, b.x + b.w / 2, b.y - 2);
    if (!player.dead && --b.shellTimer <= 0) {
      b.shellTimer = Math.floor(g.shellEvery * (0.8 + Math.random() * 0.4));
      this.lobShell(b, g, player);
    }
  }

  // The buggy lobs a shell at about where its target is heading (see
  // RETURNERS). It lands on the first ground under that spot.
  lobShell(b, g, player) {
    const level = this.level;
    const cx = b.x + b.w / 2;
    let x = player.x + player.w / 2 + player.vx * g.shellLead + (Math.random() * 2 - 1) * g.shellScatter;
    x = Math.max(8, Math.min(level.pixelWidth - 8, x));
    const tx = Math.floor(x / TILE);
    let ty = Math.max(0, Math.floor((player.y + player.h - 1) / TILE));
    while (ty > 0 && level.solidAt(tx, ty)) ty--;
    while (ty < level.height && !level.solidAt(tx, ty)) ty++;
    this.shells.push({
      x, y: ty * TILE, t: g.shellFlight, from: Math.sign(cx - x) || 1,
      radius: g.shellRadius, damage: g.shellDamage, fall: g.shellFall, whistle: g.shellWhistle, boom: 0,
    });
    // Up it goes, out of the back of the buggy.
    for (let i = 0; i < 10; i++) {
      this.sparks.push({ x: cx + (Math.random() * 6 - 3), y: b.y - 2, vx: (Math.random() - 0.5) * 0.8, vy: -2 - Math.random() * 3, life: 8 + Math.floor(Math.random() * 8), color: i % 2 ? '#ffb040' : '#ffffff' });
    }
    sfx.play('lob');
  }

  // A shell on its way, then its blast. Only the party is hurt by it.
  updateShell(s, player) {
    if (s.boom > 0) { s.boom--; return; }
    if (--s.t === s.whistle) sfx.play('whistle');
    if (s.t > 0) return;
    s.boom = SHELL_BOOM;
    for (let i = 0; i < 6; i++) {
      const ex = s.x + (Math.random() * 2 - 1) * s.radius * 0.7, ey = s.y - Math.random() * 10;
      this.spark(ex, ey, '#ffffff', 4);
      this.spark(ex, ey, '#ffb040', 9);
      this.spark(ex, ey, '#c8302a', 5);
    }
    sfx.play('boom');
    // Whoever has any part of them inside the blast.
    const nx = Math.max(player.x, Math.min(player.x + player.w, s.x));
    const ny = Math.max(player.y, Math.min(player.y + player.h, s.y));
    if (!player.dead && Math.hypot(nx - s.x, ny - s.y) < s.radius) {
      player.hurt(s.damage, Math.sign(player.x + player.w / 2 - s.x) || 1, s);
    }
  }

  updateDrone(b, player) {
    if (b.seeker) { this.updateSeeker(b, player); return; }
    const level = this.level;
    const px = player.x + player.w / 2, py = player.y + player.h / 2;
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const dist = Math.hypot(px - cx, py - cy) || 1;

    if (b.state === 'idle') {
      // Hanging where it was posted, bobbing.
      b.vx *= 0.9;
      b.vy = Math.sin((this.tick + b.slot * 40) / 16) * 0.2;
      if (dist < DRONE_NOTICE && !player.dead && this.inSight(b)) this.rouse(b);
    } else if (b.state === 'chase') {
      // To its place: the side of the target it is already on, further out
      // and higher for each drone of the swarm, so that they spread.
      if (!b.side || Math.abs(cx - px) > DRONE_STANDOFF) b.side = cx < px ? -1 : 1;
      const tx = px + b.side * (DRONE_STANDOFF + (b.slot % 3) * DRONE_SPACING);
      const ty = py - DRONE_HEIGHT - (b.slot % 2) * DRONE_SPACING - Math.floor(b.slot / 3) * DRONE_SPACING;
      const dx = tx - cx, dy = ty - cy, away = Math.hypot(dx, dy) || 1;
      const speed = Math.min(DRONE_SPEED, away / 8); // easing in, so it settles
      // Pushed off any other drone that is too close.
      let sx = 0, sy = 0;
      for (const o of this.beasts) {
        if (o === b || o.kind !== 'drone' || o.hp <= 0 || o.state === 'idle') continue;
        const ox = cx - (o.x + o.w / 2), oy = cy - (o.y + o.h / 2), d = Math.hypot(ox, oy);
        if (d >= DRONE_APART) continue;
        const push = (1 - d / DRONE_APART) * DRONE_PUSH;
        if (d > 0.01) { sx += (ox / d) * push; sy += (oy / d) * push; } else { sx += b.slot % 2 ? push : -push; } // right on top: split sideways
      }
      b.vx += ((dx / away) * speed + sx - b.vx) * 0.1;
      b.vy += ((dy / away) * speed + sy + Math.sin((this.tick + b.slot * 40) / 16) * 0.15 - b.vy) * 0.1;
      b.facing = px < cx ? -1 : 1;
      if (++b.timer >= DRONE_FIRE_EVERY && dist < DRONE_RANGE && !player.dead) {
        b.state = 'tell';
        b.timer = 0;
        sfx.play('charge');
      }
    } else if (b.state === 'tell') {
      // Emitters lit: it holds still, then fires at where its target is now.
      b.vx *= 0.8;
      b.vy *= 0.8;
      if (++b.timer >= DRONE_TELL) {
        this.addShot({
          kind: 'zap', hostile: true, damage: ZAP_DAMAGE,
          x: cx, y: cy + 3,
          vx: ((px - cx) / dist) * ZAP_SPEED, vy: ((py - (cy + 3)) / dist) * ZAP_SPEED,
          life: ZAP_LIFE, color: '#7ae8ff',
        });
        sfx.play('zap');
        b.state = 'chase';
        b.timer = Math.floor(Math.random() * 40);
      }
    }

    // They fly round walls, not through them.
    b.x += b.vx;
    if (level.rectHitsSolid(b.x, b.y, b.w, b.h)) { b.x -= b.vx; b.vx *= -0.4; }
    b.y += b.vy;
    if (level.rectHitsSolid(b.x, b.y, b.w, b.h)) { b.y -= b.vy; b.vy *= -0.4; }
  }

  // The red drone (SEEKER). Waits as a drone does; roused, it flashes, then
  // flies at whoever is on screen and blows up on them.
  updateSeeker(b, player) {
    const level = this.level;
    const px = player.x + player.w / 2, py = player.y + player.h / 2;
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const dist = Math.hypot(px - cx, py - cy) || 1;
    if (b.state === 'idle') {
      b.vx *= 0.9;
      b.vy = Math.sin((this.tick + b.slot * 40) / 16) * 0.2;
      if (dist < DRONE_NOTICE && !player.dead && this.inSight(b)) this.rouse(b);
    } else if (!b.armed) {
      // Waking: it holds where it is, flashing.
      b.vx *= 0.85;
      b.vy *= 0.85;
      b.waking = (b.waking || 0) + 1;
      if (b.waking === 1) sfx.play('charge');
      if (b.waking >= SEEKER.tell) b.armed = true;
    } else {
      b.vx += ((px - cx) / dist * SEEKER.speed - b.vx) * SEEKER.steer;
      b.vy += ((py - cy) / dist * SEEKER.speed - b.vy) * SEEKER.steer;
      b.facing = b.vx < 0 ? -1 : 1;
      if (this.tick % 3 === 0) this.sparks.push({ x: cx - b.vx * 3, y: cy - b.vy * 3, vx: 0, vy: 0, life: 8, color: '#ff7a3a' });
      if (this.touches(b, player)) {
        // It blows up on them.
        const dir = Math.sign(px - cx) || 1;
        if (this.hurtPlayer(player, SEEKER.damage, dir, b)) {
          player.vx += dir * SEEKER.throwX * (player.character.heavy ? 0.5 : 1);
          if (player.mode === 'foot') player.vy = Math.min(player.vy, -SEEKER.throwY);
        }
        b.hp = 0;
        this.spark(cx, cy, '#ffffff', 10);
        this.spark(cx, cy, '#ffb040', 16);
        this.spark(cx, cy, '#c8302a', 10);
        sfx.play('boom');
        return;
      }
    }
    b.x += b.vx;
    if (level.rectHitsSolid(b.x, b.y, b.w, b.h)) { b.x -= b.vx; b.vx *= -0.4; }
    b.y += b.vy;
    if (level.rectHitsSolid(b.x, b.y, b.w, b.h)) { b.y -= b.vy; b.vy *= -0.4; }
  }

  // The plant things' vines while they are out: a green line from the head
  // along the aim, knotted, with a barbed tip.
  drawVines(ctx, camX) {
    for (const b of this.beasts) {
      const v = b.vine;
      if (!v || (b.state !== 'lash' && b.state !== 'hoist') || b.thrown) continue;
      const root = this.vineRoot(b), cos = Math.cos(v.angle), sin = Math.sin(v.angle);
      for (let d = 0; d <= v.len; d += 1) {
        const x = Math.round(root.x + cos * d - camX), y = Math.round(root.y + sin * d + Math.sin(d / 6 + this.tick / 3) * (v.back ? 0.5 : 1.2));
        ctx.fillStyle = '#16121f';
        ctx.fillRect(x - 1, y - 1, 3, 3);
        ctx.fillStyle = Math.floor(d / 7) % 3 === 0 ? '#5aa04a' : '#2a6a2a';
        ctx.fillRect(x, y, 1, 1);
      }
      const tx = Math.round(root.x + cos * v.len - camX), ty = Math.round(root.y + sin * v.len);
      ctx.fillStyle = '#c83a5a';
      ctx.fillRect(tx - 1, ty - 1, 3, 3);
    }
  }

  // ---- FREE ----

  // How far off a point is from where whoever is on screen is aiming (or
  // facing, with no mouse), in radians: 0 is dead ahead of them.
  aimedOff(player, x, y) {
    const cx = player.x + player.w / 2, cy = player.y + 10, a = player.aimPoint;
    const way = a ? Math.atan2(a.y - cy, a.x - cx) : player.facing > 0 ? 0 : Math.PI;
    const d = Math.atan2(y - cy, x - cx) - way;
    return Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
  }

  // Where he would like to come solid next: { x, y }, his top left. Every
  // place in his room with room for him is looked at: on the floor and the
  // tables, and once he is hurt in the air over them.
  freeSpot(b, player) {
    const level = this.level, den = level.den, floor = den.floor * TILE;
    const px = player.x + player.w / 2, py = player.y + 10;
    const range = player.character.attack === 'sword' || player.character.golem ? FREE.close : FREE.range;
    let best = null, most = -Infinity;
    for (let x = den.x0; x + b.w <= den.x1; x += 12) {
      for (let up = 0; up <= (b.hp < b.maxHp / 2 ? 1 + FREE.up : 1); up++) {
        const y = floor - up * TILE - b.h;
        if (level.rectHitsSolid(x, y, b.w, b.h)) continue;
        if (up === 1 && !level.rectHitsSolid(x, y + 1, b.w, b.h)) continue; // not on a table after all
        const cx = x + b.w / 2, cy = y + 10, away = Math.hypot(cx - px, cy - py);
        if (away < 34 || !this.lineOfSight(cx, cy, px, py)) continue;
        const score = this.aimedOff(player, cx, cy) * 40 - Math.abs(away - range) * 0.4
          - (b.last !== undefined && Math.abs(b.last - x) < 50 ? 35 : 0) + Math.random() * 24;
        if (score > most) { most = score; best = { x, y }; }
      }
    }
    return best;
  }

  // Whether something of the party's is about to land on him: a shot or
  // thrown debris coming his way, or a sword or a golem in reach.
  freeThreatened(b, player) {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const coming = (o) => {
      const dx = cx - o.x, dy = cy - o.y;
      return Math.hypot(dx, dy) < FREE.dodge && dx * o.vx + dy * o.vy > 0;
    };
    if (this.shots.some((s) => !s.hostile && coming(s))) return true;
    if (this.debris.some((d) => d.state === 'loose' && Math.hypot(d.vx, d.vy) > DEBRIS_HURT_SPEED && coming(d))) return true;
    const near = (o) => Math.abs(o.x + o.w / 2 - cx) < FREE.dodge && Math.abs(o.y + o.h / 2 - cy) < FREE.dodge;
    return (!!player.swing && near(player)) || (!!this.golem && this.golem.state === 'active' && near(this.golem));
  }

  freeBlinks(b) {
    b.phased = true;
    b.state = 'drift';
    b.timer = 0;
    b.spot = null;
    b.last = b.x;
    b.vx = b.vy = 0;
    this.spark(b.x + b.w / 2, b.y + b.h / 2, FREE.color, 8);
    sfx.play('whoosh');
  }

  updateFree(b, player) {
    const m = FREE;
    if (b.state === 'wait') return;
    const px = player.x + player.w / 2;

    if (b.state === 'drift') {
      b.timer++;
      const seen = b.spot && this.aimedOff(player, b.spot.x + b.w / 2, b.spot.y + 10) < m.off;
      if (!b.spot || (seen && b.timer % 14 === 0)) b.spot = this.freeSpot(b, player) || b.spot; // they turned: somewhere else
      // A trail of motes is all there is to follow him by.
      if (this.tick % 4 === 0) this.sparks.push({ x: b.x + Math.random() * b.w, y: b.y + Math.random() * b.h, vx: 0, vy: -0.2, life: 14, color: '#5ec07a' });
      if (!b.spot) return;
      const dx = b.spot.x - b.x, dy = b.spot.y - b.y, far = Math.hypot(dx, dy);
      b.facing = Math.sign(px - b.x - b.w / 2) || 1;
      if (far > m.drift) { b.x += (dx / far) * m.drift; b.y += (dy / far) * m.drift; return; }
      b.x = b.spot.x;
      b.y = b.spot.y;
      if (player.dead || b.timer < m.least || (seen && b.timer < m.most)) return;
      if (!this.lineOfSight(b.x + b.w / 2, b.y + 10, px, player.y + 10)) { b.spot = null; return; }
      b.phased = false;
      b.state = 'form';
      b.timer = m.form;
      b.came = b.hp;
      b.feint = b.hp < b.maxHp / 2 && Math.random() < m.feint;
      sfx.play('charge');
      return;
    }

    // Solid: he can be hit, and enough of it sends him off.
    b.timer--;
    if (b.came - b.hp >= m.flinch) { this.freeBlinks(b); return; }
    let want = 0;
    if (b.state === 'form') {
      b.facing = Math.sign(px - b.x - b.w / 2) || b.facing;
      if (b.timer <= 0) {
        if (b.feint) { this.freeBlinks(b); return; }
        b.state = 'burst';
        b.timer = 0;
        b.left = b.hp < b.maxHp / 2 ? m.more : m.needles;
      }
    }
    if (b.state === 'burst' && b.timer <= 0) {
      b.facing = Math.sign(px - b.x - b.w / 2) || b.facing;
      const mx = b.x + b.w / 2 + b.facing * 9, my = b.y + 8;
      const a = Math.atan2(player.y + 12 - my, px - mx) + (Math.random() - 0.5) * m.spread;
      this.addShot({ kind: 'barb', hostile: true, damage: m.damage, x: mx, y: my, vx: Math.cos(a) * m.needleSpeed, vy: Math.sin(a) * m.needleSpeed, life: m.needleLife, color: m.color });
      sfx.play('needle');
      b.timer = m.every;
      if (--b.left <= 0) { b.state = 'spent'; b.timer = m.spent; }
    } else if (b.state === 'spent' && b.timer <= 0) {
      b.state = 'linger';
      b.timer = m.linger;
    } else if (b.state === 'linger') {
      if (b.timer <= 0 || this.freeThreatened(b, player)) { this.freeBlinks(b); return; }
      want = -Math.sign(px - b.x - b.w / 2) || 1; // off, quicker than anyone can follow
      b.facing = want;
    }
    this.walk(b, want, m.speed, 0.4);
  }

  // Beaten, he goes to his knees where he is and nothing more can be done to
  // him; the game takes it from there (freeDown).
  freeFalls(b) {
    b.hp = 1;
    b.kneeling = true;
    b.phased = false;
    b.state = 'beaten';
    this.shots = this.shots.filter((s) => !s.hostile);
    this.spark(b.x + b.w / 2, b.y + b.h / 2, FREE.color, 24);
    this.freeDown = 1;
    sfx.play('nullify');
  }

  // Malloc's own sheet in pale colours (main.js makes it). Phased he is
  // barely a shimmer; coming solid he flickers in.
  drawFree(ctx, b, camX) {
    if (b.state === 'wait') return;
    const m = FREE, arm = b.state === 'form' || b.state === 'burst';
    const frame = b.kneeling ? 12 : (!b.onGround && !b.phased ? 5 : Math.abs(b.vx) > 0.3 ? 1 + Math.floor(b.stride / 9) % 4 : 0) + (arm ? 6 : 0);
    ctx.save();
    ctx.globalAlpha = b.phased ? (Math.floor(this.tick / 5) % 3 ? 0.12 : 0.22)
      : b.state === 'form' ? (Math.floor(this.tick / 2) % 2 ? 0.9 : 0.4) : b.kneeling && Math.floor(this.tick / 4) % 3 === 0 ? 0.5 : 1;
    const x = Math.round(b.x - camX) - (m.spriteW - b.w) / 2, y = Math.round(b.y) - (m.spriteH - b.h);
    if (b.facing < 0) { ctx.translate(x + m.spriteW, y); ctx.scale(-1, 1); } else ctx.translate(x, y);
    const at = [frame * m.spriteW, 0, m.spriteW, m.spriteH, 0, 0, m.spriteW, m.spriteH];
    ctx.drawImage(this.sprites.free, ...at);
    if (b.hurtFlash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(this.sprites.free, ...at); }
    ctx.restore();
  }

  // One of the others in the lab (SUBJECTS). `b.hold` is the way out from
  // the surface it is on (up, for the floor), or null while it is falling,
  // and `b.way` which way along it, 1 or -1, it is going.
  updateSibling(b, player) {
    const m = SUBJECTS.sibling;
    if (b.held === undefined) { b.held = b.hp; b.way = 1; b.crept = 0; if (b.hold === undefined) b.hold = null; }
    if (b.held - b.hp >= m.grasp && b.hold && b.hold.y !== -1) { b.hold = null; b.vx = b.vy = 0; } // shot off the wall
    if (b.vx || b.vy) b.hold = null; // thrown, and just landed
    const { dx, dy } = this.offset(b, player);
    b.facing = Math.sign(dx) || b.facing;

    if (!b.hold) {
      this.moveBeast(b);
      b.vx *= 0.8;
      if (!b.onGround) return;
      b.x = Math.round(b.x);
      b.y = Math.round(b.y);
      b.vx = b.vy = b.crept = 0;
      b.hold = { x: 0, y: -1 };
      b.held = b.hp;
      if (b.state !== 'idle') this.siblingCreeps(b, player);
    }

    const near = Math.hypot(dx, dy);
    const sees = !player.dead && this.lineOfSight(b.x + b.w / 2, b.y + b.h / 2, player.x + player.w / 2, player.y + 10);
    if (b.state === 'idle') {
      if (near >= m.notice || !sees) return;
      this.rouse(b);
      // The rest of its group comes with it, wherever they are (Doug, 2026-12-25).
      if (b.swarm) for (const o of this.beasts) if (o.swarm === b.swarm && o.state === 'idle') this.rouse(o);
    }
    if (b.state === 'chase' && --b.timer <= 0) {
      if (near < m.range && sees && this.onScreen(b)) {
        b.state = 'tell';
        b.timer = m.tell;
        sfx.play('charge');
      } else this.siblingCreeps(b, player);
    } else if (b.state === 'tell' && --b.timer <= 0) {
      b.state = 'spit';
      b.timer = 0;
      b.left = m.barbs;
    }
    if (b.state === 'spit' && --b.timer <= 0) {
      const mx = b.x + b.w / 2 + b.hold.x * 5, my = b.y + b.h / 2 + b.hold.y * 5;
      const a = Math.atan2(player.y + 12 - my, player.x + player.w / 2 - mx);
      this.addShot({ kind: 'barb', hostile: true, damage: m.damage, x: mx, y: my, vx: Math.cos(a) * m.barbSpeed, vy: Math.sin(a) * m.barbSpeed, life: m.barbLife, color: m.color });
      sfx.play('needle');
      b.timer = m.every;
      if (--b.left <= 0) this.siblingCreeps(b, player);
    }
    if (b.state === 'chase') {
      b.crept += m.speed;
      b.stride += m.speed;
      while (b.crept >= 1 && b.hold) { b.crept--; this.creep(b); }
    }
    if (this.touches(b, player)) this.hurtPlayer(player, m.touch, Math.sign(dx) || 1, b);
  }

  // Off again along whatever it is on, the way that takes it nearer to the
  // place it wants: above whoever is on screen and to one side.
  siblingCreeps(b, player) {
    const m = SUBJECTS.sibling, { dx, dy } = this.offset(b, player);
    b.state = 'chase';
    b.timer = m.creep[0] + Math.floor(Math.random() * (m.creep[1] - m.creep[0]));
    if (!b.hold) return;
    const gx = dx - Math.sign(dx || 1) * m.aside, gy = dy - m.over;
    const along = gx * -b.hold.y + gy * b.hold.x; // how far that is the way `way` 1 goes
    b.way = Math.abs(along) < 8 ? (Math.random() < 0.5 ? 1 : -1) : Math.sign(along);
  }

  // One pixel along the surface it is on. Into a corner it turns up the
  // next surface; past an edge it turns down round it.
  creep(b) {
    const level = this.level, n = b.hold;
    const t = { x: -n.y * b.way, y: n.x * b.way };
    const take = (hold, to) => { b.hold = hold; b.way = -hold.y * to.x + hold.x * to.y; };
    if (level.rectHitsSolid(b.x + t.x, b.y + t.y, b.w, b.h)) { take({ x: -t.x || 0, y: -t.y || 0 }, n); return; }
    b.x += t.x;
    b.y += t.y;
    if (level.rectHitsSolid(b.x - n.x, b.y - n.y, b.w, b.h)) return;
    b.x -= n.x;
    b.y -= n.y;
    take(t, { x: -n.x, y: -n.y });
    if (!level.rectHitsSolid(b.x - t.x, b.y - t.y, b.w, b.h)) b.hold = null; // nothing there after all
  }

  // The body, turned to whatever it is on. Its eyes are drawn over the
  // dark (drawEyes), so that they are what is seen of it from a distance.
  drawSibling(ctx, b, camX) {
    const m = SUBJECTS.sibling, n = b.hold || { x: 0, y: -1 };
    ctx.save();
    ctx.translate(Math.round(b.x - camX) + b.w / 2, Math.round(b.y) + b.h / 2);
    ctx.rotate(n.y === 1 ? Math.PI : n.x === 1 ? Math.PI / 2 : n.x === -1 ? -Math.PI / 2 : 0);
    if (this.siblingFaces(b) < 0) ctx.scale(-1, 1);
    const frame = b.state === 'tell' || b.state === 'spit' ? 2 : b.state === 'chase' ? Math.floor(b.stride / m.stride) % 2 : 0;
    const at = [-m.spriteW / 2, b.h / 2 - m.spriteH];
    ctx.drawImage(this.sprites.sibling, frame * m.spriteW, 0, m.spriteW, m.spriteH, ...at, m.spriteW, m.spriteH);
    if (b.hurtFlash > 0) {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 2; i++) ctx.drawImage(this.sprites.sibling, frame * m.spriteW, 0, m.spriteW, m.spriteH, ...at, m.spriteW, m.spriteH);
    }
    ctx.restore();
  }

  // Which way along its surface it looks: the way it goes, or toward the party once it has stopped.
  siblingFaces(b) {
    if (!b.hold) return b.facing;
    if (b.state === 'chase' || !this.player) return b.way || 1;
    const { dx, dy } = this.offset(b, this.player);
    return dx * -b.hold.y + dy * b.hold.x < 0 ? -1 : 1;
  }

  // The eyes of whatever is waiting in the dark, over the dark. They blink,
  // and flare white before it spits.
  drawEyes(ctx, camX) {
    for (const b of this.beasts) {
      if (!SUBJECTS[b.kind]) continue;
      const telling = b.state === 'tell' || b.state === 'spit';
      if (!telling && Math.floor(this.tick / 6 + b.x) % 31 === 0) continue;
      const n = b.hold || { x: 0, y: -1 }, f = this.siblingFaces(b), t = { x: -n.y * f, y: n.x * f };
      const cx = b.x + b.w / 2 - camX, cy = b.y + b.h / 2;
      ctx.fillStyle = telling && Math.floor(this.tick / 3) % 2 ? '#ffffff' : '#a8ffc0';
      const up = telling ? 4 : 2; // its head comes up to spit
      for (const along of [4, 6]) ctx.fillRect(Math.round(cx + t.x * along + n.x * up - 0.5), Math.round(cy + t.y * along + n.y * up - 0.5), telling ? 2 : 1, telling ? 2 : 1);
    }
  }

  updateInsect(b, player) {
    const level = this.level;
    const tx = player.x + player.w / 2, ty = player.y + 10;
    const dx = tx - (b.x + b.w / 2), dy = ty - (b.y + b.h / 2);
    const dist = Math.hypot(dx, dy) || 1;
    b.timer++;

    if (b.state === 'idle') {
      // Hanging in the air, bobbing.
      b.vx *= 0.9;
      b.vy = Math.sin((this.tick + b.phase * 20) / 12) * 0.3;
      if (dist < INSECT_NOTICE) { b.state = 'chase'; b.timer = Math.floor(Math.random() * INSECT_DART_EVERY); }
    } else if (b.state === 'chase') {
      // Drift in, weaving.
      const weave = Math.sin((this.tick + b.phase * 20) / 9) * 0.8;
      b.vx += ((dx / dist) * INSECT_SPEED - (dy / dist) * weave - b.vx) * 0.08;
      b.vy += ((dy / dist) * INSECT_SPEED + (dx / dist) * weave - b.vy) * 0.08;
      if (b.timer >= INSECT_DART_EVERY && dist < 110) {
        b.state = 'dart';
        b.timer = 0;
        b.vx = (dx / dist) * INSECT_DART;
        b.vy = (dy / dist) * INSECT_DART;
      }
    } else if (b.state === 'dart') {
      if (b.timer >= INSECT_DART_TICKS) { b.state = 'chase'; b.timer = 0; }
    } else if (--b.pause <= 0) { // 'back': pulling away after a sting
      b.state = 'chase';
      b.timer = 0;
    }
    if (b.vx) b.facing = Math.sign(b.vx);

    // They fly round walls, not through them.
    b.x += b.vx;
    if (level.rectHitsSolid(b.x, b.y, b.w, b.h)) { b.x -= b.vx; b.vx *= -0.4; }
    b.y += b.vy;
    if (level.rectHitsSolid(b.x, b.y, b.w, b.h)) { b.y -= b.vy; b.vy *= -0.4; }

    if (b.state !== 'back' && b.state !== 'idle' && this.touches(b, player) && this.hurtPlayer(player, INSECT_DAMAGE, Math.sign(dx) || 1, b)) {
      b.state = 'back';
      b.pause = 40;
      b.vx = -(dx / dist) * 2.2;
      b.vy = -(dy / dist) * 2.2 - 0.6;
    }
  }

  // ---- Squishy -------------------------------------------------------------

  updateGolem(player) {
    const wanted = player.character.golem && !player.dead;
    if (!wanted) {
      if (this.golem && this.golem.state !== 'gone') {
        this.spark(this.golem.x + GOLEM_W / 2, this.golem.y + GOLEM_H / 2, '#b08a84', 10); // off he goes
      }
      this.golem = null;
      return;
    }
    if (!this.golem) this.golem = { x: 0, y: 0, vx: 0, vy: 0, w: GOLEM_W, h: GOLEM_H, facing: player.facing, onGround: false, stride: 0, swing: 0, cooldown: 0, state: 'gone', timer: 0 };
    const g = this.golem;

    if (g.state === 'gone') {
      // Reassemble beside Burke, on the side he is facing if there is room.
      for (const side of [player.facing, -player.facing, 0]) {
        const x = player.x + player.w / 2 - GOLEM_W / 2 + side * 18;
        const y = player.y + player.h - GOLEM_H;
        if (!this.level.rectHitsSolid(x, y, GOLEM_W, GOLEM_H)) { g.x = x; g.y = y; break; }
      }
      g.vx = g.vy = 0;
      g.facing = player.facing;
      g.state = 'summon';
      g.timer = GOLEM_SUMMON;
    }
    if (g.state === 'summon') {
      // Red motes swirl in to where he will stand.
      const cx = g.x + GOLEM_W / 2, cy = g.y + GOLEM_H / 2;
      const a = this.tick * 0.5, r = 6 + g.timer * 0.6;
      this.sparks.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, vx: -Math.cos(a) * 0.8, vy: -Math.sin(a) * 0.8, life: 8, color: '#ff4a4a' });
      if (--g.timer <= 0) { g.state = 'active'; this.spark(cx, cy, '#b08a84', 8); }
      return;
    }

    // Spent after Burke's rage: slumped where he is, doing nothing, until
    // the rest is over (player.js). Shots still stop in him.
    if (player.spent > 0) {
      g.swing = 0;
      g.vx *= 0.8;
      this.moveBeast(g);
      if (g.y > this.level.pixelHeight + 40) g.state = 'gone';
      return;
    }

    // Where he cannot follow Burke up (Genesis's chamber), he falls apart and is called to him.
    if (this.level.golemFollows) {
      const parted = player.onGround && Math.abs(g.y + GOLEM_H - (player.y + player.h)) > TILE;
      g.apart = parted ? (g.apart || 0) + (g.onGround ? 1 : 0) : 0; // in the air he may be on his way
      if (g.apart > 30) { g.apart = 0; this.spark(g.x + GOLEM_W / 2, g.y + GOLEM_H / 2, '#b08a84', 10); g.state = 'gone'; return; }
    }

    // Walk toward the mouse, or after Burke.
    const gx = g.x + GOLEM_W / 2;
    const px = player.x + player.w / 2;
    const goal = player.aimPoint ? player.aimPoint.x : px - player.facing * GOLEM_FOLLOW;
    const dx = goal - gx;
    const want = Math.abs(dx) > 4 ? Math.sign(dx) : 0;
    if (want && !g.swing) g.facing = want;
    g.vx += Math.max(-GOLEM_ACCEL, Math.min(GOLEM_ACCEL, want * GOLEM_SPEED - g.vx));
    if (g.onGround && g.blocked && want) g.vy = GOLEM_HOP;
    // Burke's attack button: up he goes, as high as Burke would (Doug, 2026-12-23).
    if (player.golemJump > 0 && g.onGround) {
      g.vy = player.jumpVelocity;
      player.golemJump = 0;
      sfx.play('grunt');
    }
    this.moveBeast(g);
    if (g.onGround) g.stride += Math.abs(g.vx);

    // Club anything in reach: under him, or in front. He turns to face
    // whatever is nearest before he swings.
    if (g.cooldown > 0) g.cooldown--;
    if (g.swing > 0) g.swing--;
    const near = this.targets().filter((t) => t.x < g.x + GOLEM_W + GOLEM_REACH && t.x + t.w > g.x - GOLEM_REACH
      && t.y < g.y + GOLEM_H && t.y + t.h > g.y - 4);
    // A power cell on the other side of a laser wall, too.
    if (!near.length && g.cooldown === 0) near.push(...this.cells.filter((c) => this.cellReached(c, g.x, g.y, GOLEM_W + GOLEM_REACH, GOLEM_H)));
    if (near.length && g.cooldown === 0) {
      const t = near.reduce((a, b) => (Math.abs(a.x + a.w / 2 - gx) < Math.abs(b.x + b.w / 2 - gx) ? a : b));
      g.facing = t.x + t.w / 2 >= gx ? 1 : -1;
      const rx = g.facing > 0 ? g.x : g.x - GOLEM_REACH;
      this.strike(rx, g.y - 4, GOLEM_W + GOLEM_REACH, GOLEM_H + 4, g.facing * 3.5, -2.5, GOLEM_DAMAGE, new Set());
      g.swing = GOLEM_SWING;
      g.cooldown = player.quick(GOLEM_COOLDOWN);
      sfx.play('grunt');
    }

    // Animals do not stop for him: they are after Burke. But pushing past
    // him costs them a little, and more the longer they take over it.
    // Drones never touch him; they shoot. Hunters lie still.
    for (const b of this.beasts) {
      if (b.kind === 'drone' || b.kind === 'hunter' || b.hp <= 0 || this.tick < (b.grazedUntil || 0)) continue;
      if (b.x < g.x + GOLEM_W && b.x + b.w > g.x && b.y < g.y + GOLEM_H && b.y + b.h > g.y) {
        this.damageHunter(b, GOLEM_GRAZE, true, 'golem');
        b.grazedUntil = this.tick + GOLEM_GRAZE_EVERY;
      }
    }

    if (g.y > this.level.pixelHeight + 40) g.state = 'gone'; // fell off: Burke calls him back
  }

  drawGolem(ctx, camX) {
    const g = this.golem;
    if (!g || g.state === 'gone') return;
    const x = Math.round(g.x - camX) - (GOLEM_SPRITE_W - GOLEM_W) / 2, y = Math.round(g.y) - (GOLEM_SPRITE_H - GOLEM_H);
    const frame = this.player && this.player.spent > 0 && g.state === 'active' ? 3 // slumped, spent after a rage
      : g.swing > 0 ? 2 : Math.abs(g.vx) > 0.2 ? Math.floor(g.stride / 8) % 2 : 0;
    ctx.save();
    if (g.state === 'summon') ctx.globalAlpha = 1 - g.timer / GOLEM_SUMMON;
    if (g.facing < 0) { ctx.translate(x + GOLEM_SPRITE_W, y); ctx.scale(-1, 1); } else ctx.translate(x, y);
    ctx.drawImage(this.sprites.squishy, frame * GOLEM_SPRITE_W, 0, GOLEM_SPRITE_W, GOLEM_SPRITE_H, 0, 0, GOLEM_SPRITE_W, GOLEM_SPRITE_H);
    if (g.soak > 0) {
      // A shot just went into him.
      g.soak--;
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(4, 3, GOLEM_SPRITE_W - 8, GOLEM_SPRITE_H - 8);
    }
    ctx.restore();
  }

  hunterMuzzle(hunter) {
    return {
      x: hunter.facing > 0 ? hunter.x + HUNTER_W : hunter.x, // the rifle's end is at the hitbox's front
      y: hunter.y + 4,
    };
  }

  // Where a bullet fired now from `m` would meet the target if the target
  // held its present velocity: the first time t at which the distance to the
  // target equals the distance a bullet has flown.
  // `speed` is the shot's, and `lead` how much of the target's movement is
  // allowed for, across and up and down.
  leadPoint(m, target, player, speed = BULLET_SPEED, lead = [HUNTER_LEAD, HUNTER_LEAD]) {
    const vx = player.vx * lead[0], vy = player.vy * lead[1];
    const rx = target.x - m.x, ry = target.y - m.y;
    const a = vx * vx + vy * vy - speed * speed;
    const b = 2 * (rx * vx + ry * vy);
    const c = rx * rx + ry * ry;
    const disc = b * b - 4 * a * c;
    if (a >= 0 || disc < 0) return target; // faster than a bullet: no leading it
    const t = (-b - Math.sqrt(disc)) / (2 * a);
    return { x: target.x + vx * t, y: target.y + vy * t };
  }

  updateHunter(hunter, player) {
    if (hunter.flash > 0) hunter.flash--;

    const target = { x: player.x + player.w / 2, y: player.y + 14 };
    if (hunter.state !== 'cool') hunter.facing = target.x < hunter.x + hunter.w / 2 ? -1 : 1;
    const m = this.hunterMuzzle(hunter);
    const sees = Math.hypot(target.x - m.x, target.y - m.y) < HUNTER_RANGE
      && this.lineOfSight(m.x, m.y, target.x, target.y);

    hunter.crawling = false;
    if (hunter.state === 'idle') {
      if (sees) { hunter.state = 'aim'; hunter.timer = HUNTER_AIM_TICKS; }
      else if (!player.dead && (this.sprung || this.onScreen(hunter)) && this.inSight(hunter)) this.crawl(hunter, target.x);
    } else if (hunter.state === 'aim') {
      if (!sees) { hunter.state = 'idle'; hunter.aimAt = null; return; }
      // They lead the target: the sight line and the shot go to where it
      // will be if it keeps moving as it is. Changing direction dodges.
      const at = this.leadPoint(m, target, player);
      hunter.aimAt = at;
      if (hunter.timer === HUNTER_SIGHT_TICKS) sfx.play('rack'); // the sight line goes on: a shot is coming
      if (--hunter.timer <= 0) {
        const dist = Math.hypot(at.x - m.x, at.y - m.y) || 1;
        this.addShot({
          kind: 'bullet', hostile: true, damage: BULLET_DAMAGE,
          x: m.x, y: m.y,
          vx: ((at.x - m.x) / dist) * BULLET_SPEED, vy: ((at.y - m.y) / dist) * BULLET_SPEED,
          life: 70, color: '#ff8a5a',
        });
        hunter.flash = 4;
        sfx.play('hunterShot');
        hunter.aimAt = null;
        hunter.state = 'cool';
        hunter.timer = HUNTER_COOLDOWN;
      }
    } else if (--hunter.timer <= 0) {
      hunter.state = 'idle';
    }
  }

  // A hunter with no shot shimmies toward `tx`: along what he lies on, never
  // off its edge, into a wall or up anything.
  crawl(hunter, tx) {
    const dx = tx - (hunter.x + hunter.w / 2);
    if (Math.abs(dx) < 6) return;
    const dir = Math.sign(dx), x = hunter.x + dir * HUNTER_CRAWL, level = this.level;
    const front = dir > 0 ? x + hunter.w - 1 : x;
    const under = Math.floor((hunter.y + hunter.h) / TILE);
    if (level.rectHitsSolid(x, hunter.y, hunter.w, hunter.h) || !level.solidAt(Math.floor(front / TILE), under)) return;
    hunter.x = x;
    hunter.crawled = (hunter.crawled || 0) + HUNTER_CRAWL;
    hunter.crawling = true;
  }

  // ---- drawing ------------------------------------------------------------

  drawDebris(ctx, camX) {
    for (const d of this.debris) {
      const x = Math.round(d.x - camX), y = Math.round(d.y);
      if (x < -16 || x > VIEW_W + 16) continue;
      if (d.cover) ctx.drawImage(this.sprites.cover, x, y);
      else ctx.drawImage(this.sprites.debris, d.variant * 8, 0, 8, 8, x, y, 8, 8);
      if (d.state === 'held') {
        drawShimmer(ctx, x, y, d.w, d.h, this.tick);
      }
    }
  }

  // A Protomac blade's steel, in the sprite's own pixels (facing right; the
  // caller has flipped for left). Held forward in a low guard; raised over
  // his head while he winds up; swept down through a smear as he cuts.
  drawBladeOf(ctx, b) {
    let hx = 12, hy = 19, a = -0.35;
    const smear = [];
    if (b.state === 'windup') { hx = 9; hy = 2; a = -1.95; }
    else if (b.climb && !b.onGround && !b.swing) { hx = 8; hy = 19; a = -2.1; } // slung on his back
    else if (b.swing > 0) {
      const t = 1 - b.swing / BLADE_SWING; // 0 to 1 through the cut
      hx = 13; hy = 12; a = -1.75 + t * 2.4;
      for (let k = 1; k <= 3; k++) smear.push(a - k * 0.3);
    }
    for (const [k, sa] of smear.entries()) {
      ctx.fillStyle = `rgba(255, 255, 255, ${0.35 / (k + 1)})`;
      for (let i = 3; i <= BLADE_LENGTH; i++) ctx.fillRect(Math.round(hx + Math.cos(sa) * i), Math.round(hy + Math.sin(sa) * i), 1, 1);
    }
    drawSteel(ctx, hx, hy, a);
  }

  // A Protomac hunter, lying prone.
  drawHunter(ctx, hunter, camX) {
    const x = Math.round(hunter.x - camX), y = Math.round(hunter.y);
    if (x < -40 || x > VIEW_W + 40) return;

    // Camouflage: hard to make out until they start aiming.
    ctx.save();
    ctx.globalAlpha = hunter.state === 'idle' && hunter.hurtFlash === 0 ? 0.55 : 1;
    const top = y + HUNTER_H - HUNTER_SPRITE_H;
    if (hunter.facing < 0) {
      ctx.translate(x + HUNTER_W + HUNTER_SPRITE_X, top);
      ctx.scale(-1, 1);
    } else {
      ctx.translate(x - HUNTER_SPRITE_X, top);
    }
    const frame = hunter.crawling ? 1 + Math.floor(hunter.crawled / HUNTER_CRAWL_STRIDE) % 2 : 0; // prone, or crawling
    ctx.drawImage(this.sprites.hunter, frame * HUNTER_SPRITE_W, 0, HUNTER_SPRITE_W, HUNTER_SPRITE_H, 0, 0, HUNTER_SPRITE_W, HUNTER_SPRITE_H);
    if (hunter.hurtFlash > 0) {
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(HUNTER_SPRITE_X, HUNTER_SPRITE_H - HUNTER_H + 1, HUNTER_W, HUNTER_H - 3);
    }
    ctx.restore();

    const m = this.hunterMuzzle(hunter);
    const mx = Math.round(m.x - camX), my = Math.round(m.y);
    if (hunter.flash > 0) {
      ctx.fillStyle = '#ffb040';
      ctx.fillRect(mx - 2, my - 2, 5, 5);
      ctx.fillStyle = '#fffbe0';
      ctx.fillRect(mx - 1, my - 1, 3, 3);
    } else if (hunter.state === 'aim') {
      // The rifle's red glow, then a sight line shortly before the shot.
      ctx.fillStyle = Math.floor(this.tick / 4) % 2 ? '#ff5a3c' : '#a02a20';
      ctx.fillRect(mx - 1, my - 1, 2, 2);
      if (hunter.timer <= HUNTER_SIGHT_TICKS && hunter.aimAt) {
        const dx = hunter.aimAt.x - m.x, dy = hunter.aimAt.y - m.y;
        const dist = Math.hypot(dx, dy);
        ctx.fillStyle = 'rgba(255, 90, 60, 0.6)';
        for (let i = 6; i < dist; i += 5) {
          ctx.fillRect(Math.round(m.x + (dx / dist) * i - camX), Math.round(m.y + (dy / dist) * i), 1, 1);
        }
      }
    }

    if (hunter.hp < HUNTER_HP) {
      ctx.fillStyle = '#16121f';
      ctx.fillRect(x + 3, y - 5, 14, 3);
      ctx.fillStyle = '#ff5a3c';
      ctx.fillRect(x + 4, y - 4, Math.max(1, Math.round(12 * hunter.hp / HUNTER_HP)), 1);
    }
  }

  // The level's hazards (see HAZARDS): the node or vent each comes from,
  // what it does while it warns, and the arc or the fire itself.
  drawHazards(ctx, camX) {
    this.drawDrips(ctx, camX);
    const tick = this.tick;
    const rnd = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
    for (const [n, h] of (this.level.hazards || []).entries()) {
      const x = Math.round(h.x - camX);
      if (x < -20 || x > VIEW_W + 20) continue;
      const { state, length } = this.hazardState(h);
      if (h.kind === 'arc') {
        // A node in the ceiling and one in the floor.
        for (const y of [h.top, h.bottom - 3]) {
          ctx.fillStyle = '#2a3440';
          ctx.fillRect(x - 4, y, 8, 3);
          ctx.fillStyle = state ? '#e8fbff' : '#3a6a7a';
          ctx.fillRect(x - 1, y + 1, 2, 1);
        }
        if (state === 'warning') {
          // They spit: short sparks from each node, more of them as it gets closer.
          ctx.fillStyle = '#7ae8ff';
          for (let i = 0; i < 3; i++) {
            if (rnd(tick + i, n) < 0.5) continue;
            ctx.fillRect(x - 5 + Math.floor(rnd(tick, i + n) * 10), h.top + 3 + Math.floor(rnd(i, tick + n) * 7), 1, 2);
            ctx.fillRect(x - 5 + Math.floor(rnd(tick + 9, i + n) * 10), h.bottom - 12 + Math.floor(rnd(i + 5, tick + n) * 8), 1, 2);
          }
        } else if (state === 'live') {
          // A jagged line from node to node, a new one every other tick.
          const step = 8, seed = Math.floor(tick / 2);
          let px = x;
          for (let y = h.top + 3; y < h.bottom - 3; y += step) {
            const last = y + step >= h.bottom - 3;
            const nx = last ? x : x + Math.round((rnd(seed, y + n) * 2 - 1) * 5);
            const lo = Math.min(px, nx), wide = Math.abs(nx - px) + 1;
            ctx.fillStyle = 'rgba(122, 232, 255, 0.45)';
            ctx.fillRect(lo - 1, y, wide + 2, step);
            ctx.fillStyle = '#e8fbff';
            ctx.fillRect(px, y, 1, step / 2);
            ctx.fillRect(lo, y + step / 2 - 1, wide, 1);
            ctx.fillRect(nx, y + step / 2, 1, step / 2);
            px = nx;
          }
        }
        continue;
      }
      // A jet: the vent, then the fire.
      const up = h.from === 'floor';
      const vy = up ? h.bottom - 2 : h.top;
      ctx.fillStyle = '#16121f';
      ctx.fillRect(x - 6, vy, 12, 2);
      if (state === 'warning') {
        // The vent glows, and spits an ember or two.
        ctx.fillStyle = Math.floor(tick / 3) % 2 ? '#ff8a3a' : '#c8302a';
        ctx.fillRect(x - 5, vy, 10, 2);
        ctx.fillStyle = '#ffd27a';
        for (let i = 0; i < 2; i++) {
          const d = 3 + Math.floor(rnd(tick + i, n) * 10);
          ctx.fillRect(x - 4 + Math.floor(rnd(tick, n + i) * 8), up ? h.bottom - 2 - d : h.top + 2 + d, 1, 1);
        }
      } else if (state === 'live') {
        // Fire in slices, wide at the vent and ragged toward the tip.
        for (let d = 0; d < length; d += 2) {
          const along = d / Math.max(1, length);
          const half = Math.max(1, Math.round(6 * (1 - along * 0.75) + (rnd(Math.floor(tick / 2) + d, n) * 2 - 1) * 2));
          const y = up ? h.bottom - 2 - d - 2 : h.top + 2 + d;
          ctx.fillStyle = along > 0.75 ? '#c8302a' : along > 0.45 ? '#ff8a3a' : '#ffb040';
          ctx.fillRect(x - half, y, half * 2, 2);
          if (along < 0.5 && half > 2) {
            ctx.fillStyle = along < 0.2 ? '#ffffff' : '#ffe27a';
            ctx.fillRect(x - half + 2, y, half * 2 - 4, 2);
          }
        }
      }
    }
  }

  drawBeasts(ctx, camX) {
    this.drawSolThings(ctx, camX);
    this.drawCoreThings(ctx, camX);
    if (this.toppled) {
      const c = this.toppled;
      this.drawCabinet(ctx, c.x - camX, c.floor, c.way, Math.min(1, c.t / CABINET.fall) ** 2);
    }
    const cache = this.cache;
    if (cache) {
      // A sealed canister, or what is left of it once it has been opened.
      const x = Math.round(cache.x - camX), y = Math.round(cache.y);
      ctx.fillStyle = '#16121f';
      ctx.fillRect(x, y + 1, CACHE_W, CACHE_H - 1);
      ctx.fillStyle = cache.open ? '#3a4254' : '#6a7284';
      ctx.fillRect(x + 1, y + 2, CACHE_W - 2, CACHE_H - 3);
      ctx.fillStyle = '#a89848';
      ctx.fillRect(x + 1, y + 5, CACHE_W - 2, 1);
      if (cache.open) {
        ctx.fillStyle = '#0a0c12';
        ctx.fillRect(x + 2, y + 2, CACHE_W - 4, 2);
      } else {
        ctx.fillStyle = Math.floor(this.tick / 16) % 2 ? '#bfe0ff' : '#7aa0d8';
        ctx.fillRect(x + 4, y, 4, 2);
      }
    }

    this.drawShellMarks(ctx, camX);

    // Bodies withering: flushed red, sinking toward the ground, fading.
    for (const body of this.withering) {
      const left = 1 - body.t / WITHER_TICKS;
      const x = Math.round(body.x - camX), y = Math.round(body.y);
      ctx.save();
      ctx.translate(body.facing < 0 ? x + HUNTER_W + HUNTER_SPRITE_X : x - HUNTER_SPRITE_X, y + HUNTER_H);
      ctx.scale(body.facing < 0 ? -1 : 1, 0.25 + 0.75 * left);
      ctx.globalAlpha = Math.min(1, left * 1.6);
      ctx.drawImage(this.sprites.hunter, 0, 0, HUNTER_SPRITE_W, HUNTER_SPRITE_H, 0, -HUNTER_SPRITE_H, HUNTER_SPRITE_W, HUNTER_SPRITE_H);
      ctx.globalAlpha = 0.55 * left * (body.t % 6 < 3 ? 1 : 0.5); // the throb
      ctx.fillStyle = '#ff2a2a';
      ctx.fillRect(HUNTER_SPRITE_X + 1, -7, HUNTER_W, 6);
      ctx.restore();
    }

    this.drawWalterThings(ctx, camX);
    this.drawCells(ctx, camX);
    this.drawLasers(ctx, camX);
    this.drawVines(ctx, camX);
    for (const b of this.beasts) {
      if (b.kind === 'panel' || b.kind === 'core' || b.kind === 'plate') continue; // drawn before this
      if (b.inside) { this.drawRatEyes(ctx, b, camX); continue; }
      if (b.kind === 'hunter') { this.drawHunter(ctx, b, camX); continue; }
      if (b.kind === 'walter') { this.drawWalter(ctx, b, camX); continue; }
      if (b.kind === 'free') { this.drawFree(ctx, b, camX); continue; }
      if (b.kind === 'rigger') { this.drawRigger(ctx, b, camX); continue; }
      if (SUBJECTS[b.kind]) { this.drawSibling(ctx, b, camX); continue; }
      if (WORM[b.kind]) { this.drawWormThing(ctx, b, camX); continue; }
      if (PORT[b.kind]) { this.drawPortThing(ctx, b, camX); continue; }
      if (b.kind === 'cabinet') {
        this.drawCabinet(ctx, b.x - camX, b.y + b.h);
        // The map's slow pulse round it (overworld.js, draw), down to the
        // floor: something to be done with it (Doug, 2026-12-24).
        const x = Math.round(b.x - camX), y = Math.round(b.y);
        ctx.fillStyle = `rgba(170, 255, 190, ${0.6 + 0.35 * Math.sin(this.tick / 20)})`;
        ctx.fillRect(x - 4, y - 4, b.w + 8, 2);
        ctx.fillRect(x - 4, y - 2, 2, b.h + 2);
        ctx.fillRect(x + b.w + 2, y - 2, 2, b.h + 2);
        continue;
      }
      if (b.column) this.drawColumn(ctx, camX, b);
      const r = RUNNERS[b.kind];
      const bear = b.kind === 'bear';
      const drone = b.kind === 'drone';
      const m = specOf(b.kind);
      const robed = !!EPSILON[b.kind];
      const firing = b.telling || b.burstLeft > 0 || (robed && b.state === 'windup'); // a Returner's gun is up, or an Epsilon's hand or staff
      const sw = r || m ? (r || m).spriteW : drone ? DRONE_SPRITE_W : INSECT_SPRITE_W, sh = r || m ? (r || m).spriteH : drone ? DRONE_SPRITE_H : INSECT_SPRITE_H;
      // A gun in Jasper's grip shakes on its mounting.
      // So does the robot bracing to charge.
      const shake = b.grip === 'pinned' || (b.kind === 'robot' && b.state === 'brace') ? (Math.floor(this.tick / 2) % 2 ? 1 : -1) : 0;
      const x = Math.round(b.x - camX) - (sw - b.w) / 2 + shake, y = Math.round(b.y) - (sh - b.h);
      if (x < -40 || x > VIEW_W + 40) continue;
      const frame = bear && !b.onGround ? (b.vy < 0 ? 2 : 3) // in the air: rising, then coming down
        : r && b.state === 'retch' ? 2 // a shambler bringing up goo
        : r && (b.state === 'reel' || b.state === 'heave') ? 2 // a plant thing drawn back to whip, or to haul itself up
        : r && (b.state === 'lash' || b.state === 'hoist') ? 3 // and whipping, or on its way
        : b.kind === 'rat' && b.state === 'tell' ? Math.floor(b.timer / 3) % 2 // running on the spot, about to go
        : r ? (Math.abs(b.vx) > 0.3 ? Math.floor(b.stride / r.stride) % 2 : 0)
        : b.state === 'wreck' ? 3 // an assembler, broken down
        : b.kind === 'mender' ? (b.state === 'mend' ? 2 : Math.floor(b.stride / 5) % 2)
        : b.kind === 'builder' ? (b.state === 'windup' || b.state === 'charging' ? 2 : Math.floor(b.stride / 6) % 2)
        : b.kind === 'fabricator' ? (b.state === 'tell' ? 2 : b.state === 'shock' ? 0 : Math.floor(b.stride / 4) % 2)
        : b.kind === 'toaster' || b.kind === 'popper' ? (b.state === 'prime' || b.state === 'lock' || b.state === 'leap' ? 1 : 0)
        : b.kind === 'roller' ? Math.floor(this.tick / 4) % 2
        : b.kind === 'robot' ? (b.state === 'windup' ? 2 : b.state === 'brace' || b.state === 'stunned' ? 0 : Math.floor(b.stride / (b.state === 'charge' ? 7 : 5)) % 2)
        : b.kind === 'crazed' ? (b.state === 'fuse' ? 2 : Math.floor(b.stride / 5) % 2)
        : b.column ? 12 // a carrier with his hand up
        : b.kind === 'soldier' && firing && b.onGround && !b.jet ? 12 // kneeling to fire
        : b.kind === 'soldier' || robed ? (b.jet > 0 || !b.onGround ? 5 : Math.abs(b.vx) > 0.2 ? 1 + Math.floor(b.stride / 7) % 4 : 0) + (firing || b.hosing ? 6 : 0)
        : PROTOMAC[b.kind] && b.climb && !b.onGround && b.state === 'chase' ? (Math.floor(b.stride / 9) % 2 ? 11 : 5) // hand over hand
        : PROTOMAC[b.kind] ? (!b.onGround ? 5 : Math.abs(b.vx) > 0.2 ? 1 + Math.floor(b.stride / 7) % 4 : 0) + (b.state === 'windup' ? 6 : 0)
        : b.kind === 'turret' || b.kind === 'buggy' ? (firing ? 1 : 0)
        : drone && b.seeker ? (b.state !== 'idle' && Math.floor(this.tick / (b.armed ? 4 : 2)) % 2 ? 1 : 0) // the red drone, flashing once roused
        : drone ? (b.state === 'tell' ? 1 : 0) : Math.floor(this.tick / 3) % 2;
      ctx.save();
      const hover = b.sprite === 'gravbike' ? -(Math.floor(this.tick / 18) % 2) // bobbing on its light
        : b.kind === 'rat' && b.state === 'tell' ? -(Math.floor(b.timer / 3) % 2) : 0; // and a rat on its toes
      if (b.facing < 0) { ctx.translate(x + sw, y + hover); ctx.scale(-1, 1); } else ctx.translate(x, y + hover);
      if (b.kneeling) {
        // On his knees: the idle frame sunk into the ground to the shins.
        ctx.drawImage(this.sprites[b.kind], 0, 0, sw, sh - KNEEL_SINK, 0, KNEEL_SINK, sw, sh - KNEEL_SINK);
        ctx.restore();
        continue;
      }
      // A scout nobody has seen lately is a shimmer, and now and then not that.
      if (m && m.cloak && b.seen < CLOAK_FADE && b.state !== 'idle') ctx.globalAlpha = Math.max(Math.floor(this.tick / 6 + b.x) % 5 ? 0.1 : 0.22, b.seen / CLOAK_FADE);
      // Gan, gone from sight while he crosses to the far side.
      if (b.blink > 0) ctx.globalAlpha = Math.floor(this.tick / 4) % 4 ? 0.08 : 0.25;
      // The staff he holds upright is the last three columns of his sheet: not there while it is coming down (below).
      const seen = m && m.staff && b.swing > 0 ? sw - 3 : sw;
      // A rat on its way out over the sill comes up from behind it.
      const under = b.kind === 'rat' && b.state === 'sill' ? Math.max(0, Math.round(sh * (b.timer * 2 / RATS.sill - 1))) : 0;
      if (under < sh) ctx.drawImage(this.sprites[b.sprite || (m && m.sprite) || b.kind], frame * sw, 0, seen, sh - under, 0, under, seen, sh - under);
      // A shambler about to rush or retch flashes, and so does a drone about to
      // fire, or a fabricator about to let one out.
      if (b.state === 'tell' && b.kind !== 'rat' && Math.floor(this.tick / 4) % 2) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.sprites[b.kind], frame * sw, 0, sw, sh, 0, 0, sw, sh);
        ctx.drawImage(this.sprites[b.kind], frame * sw, 0, sw, sh, 0, 0, sw, sh);
        ctx.globalCompositeOperation = 'source-over';
      }
      // Gan about to swoop, and swooping: he flickers bright.
      if (b.kind === 'gan' && (b.state === 'rise' || b.state === 'swoop') && Math.floor(this.tick / 3) % 2) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.sprites.gan, frame * sw, 0, sw, sh, 0, 0, sw, sh);
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.globalAlpha = 1;
      if (PROTOMAC[b.kind]) this.drawBladeOf(ctx, b);
      if (b.column) {
        // His raised hand, lit.
        ctx.fillStyle = Math.floor(this.tick / 3) % 2 ? '#ffffff' : '#aae0ff';
        ctx.fillRect(10, 4, 3, 3);
      }
      if (m && m.staff && b.swing > 0) {
        // The staff coming down, from over his shoulder to the floor in front, as far as it reaches.
        const a = -1.5 + (1 - b.swing / BLADE_SWING) * 2.1, long = m.reach;
        for (let i = 4; i <= long; i++) {
          ctx.fillStyle = i > long - 3 ? '#ffffff' : i % 7 ? '#c8a040' : '#fff0b0';
          ctx.fillRect(Math.round(sw / 2 + Math.cos(a) * i), Math.round(15 + Math.sin(a) * i), 2, 2);
        }
      }
      if (robed && firing) {
        // The scout's hand, or the head of the carrier's staff, lit.
        ctx.fillStyle = Math.floor(this.tick / 3) % 2 ? '#ffffff' : m.color || '#ffd27a';
        if (b.kind === 'scout' || b.kind === 'gan') ctx.fillRect(sw - 4, 13, 3, 3); else ctx.fillRect(sw - 4, 2, 3, 3);
      }
      const goingOff = b.state === 'fuse' || (b.kind === 'popper' && (b.state === 'lock' || b.state === 'leap'));
      if ((b.kind === 'crazed' || b.kind === 'popper') && (goingOff ? Math.floor(this.tick / 2) % 2 : Math.floor(this.tick / 9 + b.x) % 3 === 0)) {
        // Something in it is burning: it flickers red, and flashes as it goes off.
        ctx.globalAlpha = goingOff ? 0.75 : 0.4;
        ctx.fillStyle = goingOff ? '#ffe27a' : '#ff3a20';
        ctx.fillRect(4, sh - b.h + 1, sw - 8, b.h - 6);
        ctx.globalAlpha = 1;
      }
      if (b.hurtFlash > 0) {
        ctx.globalAlpha = 0.6;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(2, sh - b.h, sw - 4, b.h - 4);
      }
      ctx.restore();
      if (m && m.shield && !(m.cloak && b.seen === 0 && !b.fieldFlash)) {
        // The force field: a shell of light round him (drawField). As it
        // goes down it flares; while it is down it is fainter and its edge
        // wiggles, less and less, until it is back and still.
        const down = b.shieldDown > 0 ? b.shieldDown / m.shield : 0;
        drawField(ctx, Math.round(b.x - camX) + b.w / 2, Math.round(b.y) + b.h / 2, b.w / 2 + 4, b.h / 2 + 3, this.tick, {
          flare: b.fieldFlash > 0 ? b.fieldFlash / FIELD_FLASH : 0, down,
          colour: down ? 'rgba(122, 232, 255, 0.45)' : 'rgba(122, 232, 255, 0.8)', glint: down ? 'rgba(122, 232, 255, 0.8)' : '#e8fbff', fill: '200, 245, 255',
        });
      }
      if (b.kind === 'robot' && b.state === 'stunned') {
        // Stunned: sparks going round over its head.
        const cx = Math.round(b.x - camX + b.w / 2), cy = Math.round(b.y) - 4;
        for (let i = 0; i < 3; i++) {
          const a = this.tick / 8 + (i / 3) * Math.PI * 2;
          ctx.fillStyle = i ? '#7ae8ff' : '#ffffff';
          ctx.fillRect(Math.round(cx + Math.cos(a) * 8), Math.round(cy + Math.sin(a) * 2), 2, 1);
        }
      }
      if (b.grip === 'held' || b.grip === 'dragged' || b.grip === 'pinned') {
        drawShimmer(ctx, Math.round(b.x - camX), Math.round(b.y), b.w, b.h, this.tick);
      }
      if ((bear || b.kind === 'robot' || b.kind === 'buggy' || b.kind === 'fabricator' || b.state === 'wreck') && b.hp < b.maxHp) {
        const hx = Math.round(b.x - camX + (b.w - 26) / 2); // the bar is 18 wide, centred over it
        ctx.fillStyle = '#16121f';
        ctx.fillRect(hx + 4, Math.round(b.y) - 9, 18, 3);
        ctx.fillStyle = '#ff5a3c';
        ctx.fillRect(hx + 5, Math.round(b.y) - 8, Math.max(1, Math.round(16 * b.hp / b.maxHp)), 1);
      }
    }
    this.drawBolts(ctx, camX);
  }

  // Where a shell is going to come down: a patch of glowing ground as wide
  // as the blast, with a ring round it that closes on the middle as the
  // shell arrives, pulsing faster all the while.
  drawShellMarks(ctx, camX) {
    for (const s of this.shells) {
      if (s.boom > 0) continue;
      const x = Math.round(s.x - camX), y = Math.round(s.y);
      if (x < -s.radius || x > VIEW_W + s.radius) continue;
      const total = RETURNERS.buggy.shellFlight;
      const near = 1 - s.t / total; // 0 as it is fired, 1 as it lands
      const pulse = 0.5 + 0.5 * Math.sin(near * near * 60);
      const rx = s.radius, ry = 5;
      ctx.fillStyle = `rgba(255, 215, 110, ${0.3 + 0.3 * near + 0.2 * pulse})`;
      for (let dy = -ry; dy <= 1; dy++) {
        const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry))));
        ctx.fillRect(x - half, y + dy, half * 2, 1);
      }
      // The light it throws up off the ground.
      ctx.fillStyle = `rgba(255, 215, 110, ${0.06 + 0.12 * pulse})`;
      ctx.fillRect(x - rx + 4, y - ry - 8, rx * 2 - 8, 8);
      ctx.fillRect(x - rx + 10, y - ry - 14, rx * 2 - 20, 6);
      const ring = rx * (1 - 0.75 * near);
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2 + this.tick / 20;
        const sy = Math.sin(a) * ry * (ring / rx);
        if (sy > 1) continue; // the near side is below the ground line
        ctx.fillStyle = i % 2 ? '#ffffff' : '#ff5a3c';
        ctx.fillRect(Math.round(x + Math.cos(a) * ring), Math.round(y + sy), 1, 1);
      }
      ctx.fillStyle = pulse > 0.5 ? '#ffffff' : '#ffd070';
      ctx.fillRect(x - 2, y - 1, 5, 1);
      ctx.fillRect(x, y - 3, 1, 3);
    }
  }

  drawShots(ctx, camX) {
    for (const s of this.shells) {
      const x = Math.round(s.x - camX), y = Math.round(s.y);
      if (s.boom > 0) {
        // The blast: a dome of fire that swells and thins.
        const k = 1 - s.boom / SHELL_BOOM, r = s.radius * (0.5 + 0.5 * k);
        ctx.fillStyle = k < 0.25 ? '#ffffff' : `rgba(255, ${Math.round(190 - 110 * k)}, 50, ${0.75 * (1 - k)})`;
        for (let dy = -Math.floor(r * 0.8); dy <= 0; dy++) {
          const half = Math.round(r * Math.sqrt(Math.max(0, 1 - (dy * dy) / (r * r * 0.64))));
          ctx.fillRect(x - half, y + dy, half * 2, 1);
        }
      } else if (s.t <= s.fall) {
        // Coming down out of the sky, from the buggy's side, trailing fire.
        const k = s.t / s.fall;
        const sx = Math.round(x + s.from * 36 * k), sy = Math.round(y - (y + 12) * k);
        const ux = -s.from * 36 / s.fall, uy = (y + 12) / s.fall, len = Math.hypot(ux, uy);
        for (let i = 6; i >= 1; i--) {
          ctx.fillStyle = i > 3 ? 'rgba(200, 48, 42, 0.7)' : '#ffb040';
          ctx.fillRect(Math.round(sx - (ux / len) * i * 3) - 1, Math.round(sy - (uy / len) * i * 3) - 1, 3, 3);
        }
        ctx.fillStyle = '#16121f';
        ctx.fillRect(sx - 3, sy - 3, 6, 6);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx - 2, sy - 2, 4, 4);
      }
    }
    for (const s of this.shots) {
      const x = Math.round(s.x - camX), y = Math.round(s.y);
      if (s.kind === 'arrow') {
        // An arrowhead pointing the way it flies: a filled triangle.
        const len = Math.hypot(s.vx, s.vy) || 1, ux = s.vx / len, uy = s.vy / len;
        for (let i = 0; i <= 5; i++) {
          const half = Math.round(i * 0.55);
          for (let j = -half; j <= half; j++) {
            ctx.fillStyle = i < 2 ? '#fff0b0' : Math.abs(j) === half && i > 2 ? '#a83a10' : s.color;
            ctx.fillRect(Math.round(x - ux * i - uy * j), Math.round(y - uy * i + ux * j), 1, 1);
          }
        }
        continue;
      }
      if (s.kind === 'wrench') {
        // The omnitool, turning end over end: a handle with a jaw at one end.
        const a = s.spin * 0.45, ux = Math.cos(a), uy = Math.sin(a);
        for (let i = -4; i <= 4; i++) {
          ctx.fillStyle = i >= 3 ? '#e8f0ff' : '#16121f';
          ctx.fillRect(Math.round(x + ux * i) - 1, Math.round(y + uy * i) - 1, 2, 2);
        }
        for (let i = -3; i <= 3; i++) {
          ctx.fillStyle = s.color;
          ctx.fillRect(Math.round(x + ux * i), Math.round(y + uy * i), 1, 1);
        }
        // The jaw: two prongs across the end.
        ctx.fillStyle = s.color;
        ctx.fillRect(Math.round(x + ux * 5 - uy * 2), Math.round(y + uy * 5 + ux * 2), 1, 1);
        ctx.fillRect(Math.round(x + ux * 5 + uy * 2), Math.round(y + uy * 5 - ux * 2), 1, 1);
        continue;
      }
      if (s.kind === 'orb') {
        // Genesis's: round, white in the middle, easy to see coming.
        ctx.fillStyle = '#0b1420';
        ctx.fillRect(x - 3, y - 2, 6, 4);
        ctx.fillRect(x - 2, y - 3, 4, 6);
        ctx.fillStyle = Math.floor((this.tick + s.life) / 6) % 2 ? '#7ae0ff' : '#3aa0e0';
        ctx.fillRect(x - 2, y - 2, 4, 4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - 1, y - 1, 2, 2);
        continue;
      }
      if (s.kind === 'goo') {
        // A wet ball of goo, trailing drips.
        ctx.fillStyle = '#16121f';
        ctx.fillRect(x - 3, y - 2, 6, 5);
        ctx.fillRect(x - 2, y - 3, 4, 7);
        ctx.fillStyle = '#5a7a20';
        ctx.fillRect(x - 2, y - 2, 4, 5);
        ctx.fillRect(x - 3, y - 1, 6, 3);
        ctx.fillStyle = s.color;
        ctx.fillRect(x - 2, y - 2, 3, 3);
        ctx.fillStyle = '#e0ff90';
        ctx.fillRect(x - 1, y - 1, 1, 1);
        if (this.tick % 3 === 0) this.sparks.push({ x: s.x - s.vx, y: s.y + 2, vx: 0, vy: 0.4, life: 8, color: '#5a7a20' });
        continue;
      }
      if (s.kind === 'needle') {
        ctx.fillStyle = '#5ec07a';
        ctx.fillRect(Math.round(x - s.vx * 0.6) - 1, Math.round(y - s.vy * 0.6), 2, 1);
        ctx.fillStyle = s.color;
        ctx.fillRect(x - 1, y, 3, 1);
      } else if (s.kind === 'barb') {
        // What the others in the lab spit, and FREE fires: a needle like
        // Malloc's, along the way it flies.
        for (let i = 3; i >= 0; i--) {
          ctx.fillStyle = i > 1 ? '#3a8a5a' : i ? s.color : '#ffffff';
          ctx.fillRect(Math.round(x - s.vx * i * 0.6), Math.round(y - s.vy * i * 0.6), 2, 2);
        }
      } else if (s.kind === 'zap') {
        // A drone's bolt: a short bright dash along the way it flies.
        ctx.fillStyle = '#2a6a9a';
        ctx.fillRect(Math.round(x - s.vx * 1.6) - 1, Math.round(y - s.vy * 1.6) - 1, 3, 3);
        ctx.fillStyle = s.color;
        ctx.fillRect(Math.round(x - s.vx * 0.8) - 1, Math.round(y - s.vy * 0.8) - 1, 3, 3);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - 1, y - 1, 2, 2);
      } else if (s.kind === 'blood') {
        // A sphere of stolen blood, wobbling as it goes.
        const r = s.radius + (Math.floor(this.tick / 4) % 2);
        for (let dy = -r; dy <= r; dy++) {
          const half = Math.round(Math.sqrt(Math.max(0, r * r - dy * dy)));
          ctx.fillStyle = dy < -r / 3 ? '#ff4a4a' : '#9a0a18';
          ctx.fillRect(x - half, y + dy, half * 2, 1);
        }
        ctx.fillStyle = '#ffd0d0';
        ctx.fillRect(x - Math.ceil(r / 2), y - Math.ceil(r / 2), 1, 1);
      } else if (s.kind === 'hex') {
        // A scout's bolt, or Gan's: a slow red knot of light with a tail.
        ctx.fillStyle = '#6e1216';
        ctx.fillRect(Math.round(x - s.vx * 2) - 1, Math.round(y - s.vy * 2) - 1, 3, 3);
        ctx.fillStyle = s.color;
        ctx.fillRect(Math.round(x - s.vx) - 2, Math.round(y - s.vy) - 2, 4, 4);
        ctx.fillStyle = this.tick % 4 < 2 ? '#ffffff' : '#ffd0c0';
        ctx.fillRect(x - 1, y - 1, 3, 3);
      } else if (s.kind === 'bullet') {
        ctx.fillStyle = '#a02a20';
        ctx.fillRect(Math.round(x - s.vx) - 1, Math.round(y - s.vy) - 1, 2, 2);
        ctx.fillStyle = s.color;
        ctx.fillRect(x - 1, y - 1, 3, 2);
      } else {
        ctx.fillStyle = s.life > 5 ? s.color : '#c8742c';
        ctx.fillRect(x, y, 2, 2);
      }
    }
    for (const p of this.sparks) {
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - camX), Math.round(p.y), 1, 1);
    }
    for (const c of this.crystals) drawCrystal(ctx, Math.round(c.x - camX), Math.round(c.y), this.tick + c.x);
    for (const m of this.motes) {
      if (m.age < 0) continue;
      const x = Math.round(m.x - camX), y = Math.round(m.y);
      ctx.fillStyle = '#7a0c14';
      ctx.fillRect(Math.round(x - m.vx), Math.round(y - m.vy), 2, 2);
      ctx.fillStyle = m.heals ? '#ffb0a0' : '#ff3a3a';
      ctx.fillRect(x, y, 2, 2);
    }
  }
}
