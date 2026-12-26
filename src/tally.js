// What the whole game has added up to, for the report after the ending
// (ending.js): damage taken and dealt, and enemies destroyed. The rest of
// what the report shows follows from the roster and the crystal held.
// Doug's brief (2026-12-26).
//
// Damage is counted where its number floats up (numbers.js, `hurt`), and on
// the map where a flashfire does it (main.js). An enemy counts when the party
// brings it down or it falls out of the area (world.js, `count`). It is saved
// with the game, so a fight that is lost to an older save is not counted.
class Tally {
  constructor() { this.set(); }

  set({ taken = 0, dealt = 0, destroyed = 0 } = {}) { Object.assign(this, { taken, dealt, destroyed }); }
}

export const tally = new Tally();
