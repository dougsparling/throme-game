// The party. Order is the layout of the swap menu: top-left, top-right,
// bottom-left, bottom-right.
//
// Movement numbers are pixels and 60 Hz ticks. Each character has one attack
// so far, on the attack button; player.js implements them. See docs/roster.md.

const STANDARD = {
  walkSpeed: 2.4,
  walkAccel: 0.16,     // speeding up
  walkFriction: 0.2,   // coasting to a stop with no input
  turnDecel: 0.4,      // braking when input opposes motion
  jumpVelocity: -6.2,  // about 3 tiles high
};

export const CHARACTERS = [
  {
    id: 'jasper',
    name: 'JASPER',
    sheet: 'assets/jasper.png',
    ridesPlate: true,  // hovers on scrap metal unless telekinesis is held
    maxHealth: 8,
    attack: 'telekinesis', // hold to lift nearby debris, release to throw it
    ...STANDARD,
  },
  {
    id: 'thomas',
    name: 'THOMAS',
    sheet: 'assets/thomas.png',
    attack: 'shotgun',     // short-range spread, with recoil
    detectsCrystal: true,  // enemies carrying crystal glow blue while he is on screen
    maxHealth: 10,
    ...STANDARD,
  },
  {
    id: 'malloc',
    name: 'MALLOC',
    sheet: 'assets/malloc.png',
    attack: 'needles',     // hold for a long-range stream that ignores armour
    maxHealth: 12,
    ...STANDARD,
  },
  {
    // Full plate: slowest walk, shortest jump, slow to get moving and to stop.
    id: 'atlas',
    name: 'ATLAS',
    sheet: 'assets/atlas.png',
    attack: 'sword',       // slow, wide swing; he plants his feet for it
    maxHealth: 20,
    armoured: true,        // takes half damage
    walkSpeed: 1.8,
    walkAccel: 0.09,
    walkFriction: 0.14,
    turnDecel: 0.22,
    jumpVelocity: -5.1,  // about 2 tiles high
  },
];
