import { NAMES } from './text.js';

// Everyone who can be in the party. Up to four go out at a time, chosen at
// the Village; the rest wait there (main.js keeps track of who has joined
// and who is in the party). The game starts with Jasper, Michael and Atlas.
// Malloc and Judas are rescued from ruins; Burke is found in the laboratory on Molunis; Thomas is sent by Ryman; Alan is in the Epsilon's jail (see docs/roster.md).
//
// Movement numbers are pixels and 60 Hz ticks. Each character has one attack
// so far, on the attack button; player.js implements them. See docs/roster.md.

const STANDARD = {
  walkSpeed: 2.4,
  walkAccel: 0.16,     // speeding up
  walkFriction: 0.2,   // coasting to a stop with no input
  turnDecel: 0.4,      // braking when input opposes motion
  jumpVelocity: -6.5,  // peaks at 52 px: clears a pile three tiles high, not four
};

export const CHARACTERS = [
  {
    id: 'jasper',
    name: NAMES.jasper,
    sheet: 'assets/jasper.png',
    ridesPlate: true,  // hovers on scrap metal unless telekinesis is held
    maxHealth: 8,
    attack: 'telekinesis', // hold to lift nearby debris, release to throw it
    ...STANDARD,
  },
  {
    id: 'michael',
    name: NAMES.michael,
    sheet: 'assets/michael.png',
    attack: 'arrow',       // a slow arrowhead that steers toward the mouse
    maxHealth: 10,
    ...STANDARD,
  },
  {
    // Full plate: slowest walk, shortest jump, slow to get moving and to stop.
    id: 'atlas',
    name: NAMES.atlas,
    sheet: 'assets/atlas.png',
    attack: 'sword',       // slow, wide swing; he plants his feet for it
    maxHealth: 20,
    heavy: true,           // knocked back less; no armour (Doug, 2026-12-20: his health is the sponge)
    walkSpeed: 1.8,
    walkAccel: 0.09,
    walkFriction: 0.14,
    turnDecel: 0.22,
    jumpVelocity: -5.4,  // peaks at 36 px: clears a pile two tiles high, not three
  },
  {
    id: 'thomas',
    name: NAMES.thomas,
    sheet: 'assets/thomas.png',
    attack: 'shotgun',     // short-range spread, with recoil
    detectsCrystal: true,  // enemies carrying crystal glow blue while he is on screen
    ability: 'punch',      // on the ability button: the force punch from his ring (crystal.js)
    maxHealth: 10,
    ...STANDARD,
  },
  {
    id: 'malloc',
    name: NAMES.malloc,
    sheet: 'assets/malloc.png',
    attack: 'needles',     // hold for a long-range stream that ignores armour
    crystal: 'sapping',    // he comes wearing it (crystal.js): his kills heal him
    maxHealth: 6,          // Doug's call (2026-11-22)
    ...STANDARD,
  },
  {
    id: 'judas',
    name: NAMES.judas,
    sheet: 'assets/judas.png',
    attack: 'rifle',       // aims like a Protomac hunter, then one heavy shot
    clings: true,          // presses to a wall he moves into, climbs it, and jumps off it
    maxHealth: 9,
    ...STANDARD,
    airAccel: 0.3,         // quick in the air, so he can kick off a wall and come back to it
  },
  {
    id: 'burke',
    name: NAMES.burke,
    sheet: 'assets/burke.png',
    attack: null,          // he does not fight; Squishy does (world.js)
    golem: true,           // Squishy is with him while he is on screen
    maxHealth: 4,          // very fragile (it was 3 until Doug, 2026-12-22)
    ...STANDARD,
  },
  {
    // Rescued from the Epsilon's jail, in their encampment after the time skip.
    id: 'alan',
    name: NAMES.alan,
    sheet: 'assets/alan.png',
    attack: 'wrench',      // his omnitool, thrown: it spins out and comes back to his hand
    maxHealth: 9,
    ...STANDARD,
  },
];

export const STARTING_PARTY = ['jasper', 'michael', 'atlas'];
