import { TILE, makeRng } from './level.js';
import { PLACES, CAMP } from './text.js';

// The Epsilon encampment: a map of its own, crossed on foot, reached from
// the encampment on Throme's map when the party chooses to raid it (main.js,
// "the encampment"). It uses the same Overworld class as the two worlds.
//
// Red tents in tidy rows, every one of them ready to be struck and packed,
// with ways between them only a tile wide. A camouflage field closes the
// whole camp in, and outside it the land is burning. In the middle is the
// command post, the story's objective. Off the narrow ways are three places
// the party can go into or leave alone: the armoury (three unidentified
// crystal of the kinds that are worn), the infirmary (seven unidentified,
// the healing kinds) and the jail (Alan, behind two guards: level.js,
// buildCampJail). The way out is the gap in the field the party came in by.
//
// Epsilon foot patrols jog fixed loops round groups of tents. They look
// straight ahead, down the way they are going (CONE), and keep after the
// party for as long as they can see it. A patrol that catches
// it starts a fight in the lane (level.js, buildCampAmbush). Breaking it
// (killing more than half) takes it off the map for good; getting away
// without breaking it alerts the camp, which puts another patrol out and
// makes them all faster (main.js, "the encampment").
//
// The camouflage field, the tidy camp packed to move, the foot patrols,
// the command post, the narrow ways, the three places and the alert are
// Doug's brief (2026-11-17). The layout and the numbers are invented.
//
// Tile ids match the column order of tiles_camp.png in tools/gen_assets.py
// (id = column + 1).

export const C = {
  GROUND: 1, GROUND_B: 2, TENT_A: 3, TENT_B: 4, TENT_LIT: 5, FIELD_A: 6, FIELD_B: 7,
  FIRE_A: 8, FIRE_B: 9, CRATES: 10, POST: 11, POST_FLAG: 12, ARMOURY: 13, INFIRMARY: 14,
  JAIL: 15, DOOR: 16, GAP: 17,
  // The tile of each place that is gone into: its tent, with the flap tied back. (DOOR is not used now.)
  ARMOURY_FLAP: 18, INFIRMARY_FLAP: 19, JAIL_FLAP: 20, POST_FLAP: 21,
};

const SOLID = new Set([
  C.TENT_A, C.TENT_B, C.TENT_LIT, C.FIELD_A, C.FIELD_B, C.FIRE_A, C.FIRE_B, C.CRATES,
  C.POST, C.POST_FLAG, C.ARMOURY, C.INFIRMARY, C.JAIL,
]);

const W = 34, H = 26;
const WALK_SPEED = 1.25;      // on foot: about thirteen ticks a tile (the Orion takes ten)

// The tents stand in blocks, as on Throme's city: each entry is a run of
// blocks' tiles as [first, last], and what lies between two runs is a way
// through, one tile wide. Fire is the outermost tile all round, and the
// field the tile inside that.
const COLS = [[3, 5], [7, 9], [11, 13], [15, 17], [19, 21], [23, 25], [27, 30]];
const ROWS = [[3, 4], [6, 7], [9, 10], [12, 13], [15, 16], [18, 19], [21, 22]];
// Ways cut through a block, as [x, y, w, h]: more ways round, and fewer dead ends.
const ALLEYS = [[8, 15, 1, 2], [20, 6, 1, 2], [28, 9, 1, 2], [4, 9, 1, 2], [24, 21, 1, 2], [16, 18, 1, 2]];
const CRATE_CHANCE = 0.12;    // of a tent's tile being stacked crates instead
const LIT_CHANCE = 0.18;      // of one with crystal light inside

// The command post fills the blocks in the middle, the passage between them
// with it; each of the other three places is one block. The way into each is
// a flap in the south side of the tent itself, the one tile of it that is
// not solid (Doug, 2026-12-23; it was a door on the passage outside).
const POST = [11, 9, 7, 5];   // [x, y, w, h]
const PLACE_BLOCKS = [
  { area: 'armoury', tile: C.ARMOURY, block: [23, 3, 3, 2], door: { x: 24, y: 4 } },
  { area: 'infirmary', tile: C.INFIRMARY, block: [3, 15, 3, 2], door: { x: 4, y: 16 } },
  { area: 'jail', tile: C.JAIL, block: [27, 18, 4, 2], door: { x: 28, y: 19 } },
];
const GAP = { x: 16, y: 24 };  // the way in and out, in the field on the south side
const START = { x: 16, y: 23 };

const CITIES = [
  { area: 'campOut', name: PLACES.campWayOut, x: GAP.x, y: GAP.y, exit: true, alwaysShown: true },
  { area: 'command', name: PLACES.command, x: 14, y: 13, alwaysShown: true, storyOnly: true },
  // Gan's tent, behind the command post's door: the fight with him
  // (level.js, buildCommandTent). Never on the map: it is here so that the
  // story can send the party into it.
  { area: 'tent', name: PLACES.command, x: 14, y: 13, inside: true },
  // `loot`: going in is a page and some unidentified crystal, once (main.js).
  // `done` is what the map says on one that is finished with. On the map
  // all three are only a marked tent (Doug, 2026-11-17); what each is, is
  // said once the party goes in.
  { area: 'armoury', name: PLACES.markedTent, ...PLACE_BLOCKS[0].door, alwaysShown: true, loot: 'worn', done: CAMP.taken },
  { area: 'infirmary', name: PLACES.markedTent, ...PLACE_BLOCKS[1].door, alwaysShown: true, loot: 'medical', done: CAMP.taken },
  { area: 'jail', name: PLACES.markedTent, ...PLACE_BLOCKS[2].door, alwaysShown: true, ruin: true, done: CAMP.jailEmptied },
];

// The patrols' loops, each round a group of blocks along the passages
// outside them, as [x0, y0, x1, y1] in tiles. `start` is how many ticks
// round the loop each begins; `reverse` sends it the other way. The first
// PATROLS_OUT are out from the start; one more comes out each time the camp
// is alerted, up to all of them. Each has an `id` of its own, so that one
// broken for good stays broken across a save. No loop runs over a place's
// way in, or within two tiles of the way out.
const PATROLS = [
  { id: 0, loop: [2, 2, 10, 8], start: 0 },
  { id: 1, loop: [18, 2, 31, 8], start: 60, reverse: true },
  { id: 2, loop: [18, 8, 26, 14], start: 30 },
  { id: 3, loop: [2, 14, 10, 20], start: 90, reverse: true },
  { id: 4, loop: [22, 14, 31, 23], start: 20 },
  // Out once the camp is alerted, one at a time.
  { id: 5, loop: [2, 8, 10, 14], start: 40, reverse: true },
  { id: 6, loop: [18, 14, 26, 20], start: 0 },
  { id: 7, loop: [10, 2, 18, 8], start: 70, reverse: true },
];
const PATROLS_OUT = 5;
// A patrol jogs at 1.4 pixels a tick against the party's 1.25, and each
// alert adds ALERT_SPEED to that: at the most alert, 2. Slowed a little
// from 1.6 and 0.3 on Doug's call (2026-11-17).
const PATROL_SPEED = 1.4;
// What one sees: the way straight ahead of it, a tile wide and four long, up
// to the first tent; nothing beside or behind it. It chases for as long as
// it has the party in sight, and LOST ticks more: long enough to follow
// round a corner it was close behind, and not one it was four tiles short
// of. So running straight on is no good, and stepping aside in time is.
// Doug's brief (2026-12-25); LOST is invented.
const CONE = [1, 1, 1, 1];
const LOST = 24;
const CONE_ALPHA = 0.3;       // their light is only a hint of where they look (Doug, 2026-12-25: far more see-through than the drones' on Molunis)
export const ALERT_SPEED = 0.2;
export const ALERT_MOST = PATROLS.length - PATROLS_OUT;

function buildCamp(map) {
  const rand = makeRng(6290);
  for (let i = 0; i < W * H; i++) map.tiles[i] = rand() < 0.3 ? C.GROUND_B : C.GROUND;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const edge = Math.min(x, y, W - 1 - x, H - 1 - y);
      if (edge === 0) map.set(x, y, C.FIRE_A);
      else if (edge === 1) map.set(x, y, C.FIELD_A);
    }
  }
  for (const [x0, x1] of COLS) {
    for (const [y0, y1] of ROWS) {
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const r = rand();
          map.set(x, y, r < CRATE_CHANCE ? C.CRATES : r < CRATE_CHANCE + LIT_CHANCE ? C.TENT_LIT : (x + y) % 3 ? C.TENT_A : C.TENT_B);
        }
      }
    }
  }
  for (const [x, y, w, h] of ALLEYS) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) map.set(x + i, y + j, C.GROUND);
  }
  const [px, py, pw, ph] = POST;
  for (let y = py; y < py + ph; y++) for (let x = px; x < px + pw; x++) map.set(x, y, C.POST);
  map.set(px + Math.floor(pw / 2), py + Math.floor(ph / 2), C.POST_FLAG);
  for (const { tile, block: [bx, by, bw, bh] } of PLACE_BLOCKS) {
    for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) map.set(x, y, tile);
  }
  map.set(GAP.x, GAP.y, C.GROUND);
}

// The patrols that are out at alert level `alert` (0 to ALERT_MOST), less
// any in `gone`. Each as Overworld.addBike wants it.
export function campPatrols(alert, gone = []) {
  return PATROLS.slice(0, PATROLS_OUT + alert).filter((p) => !gone.includes(p.id)).map(({ id, loop: [x0, y0, x1, y1], start, reverse }) => {
    const centre = (tx, ty) => ({ x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 });
    const path = [centre(x0, y0), centre(x1, y0), centre(x1, y1), centre(x0, y1)];
    if (reverse) path.reverse();
    return { id, path, start };
  });
}

const FLAPS = { armoury: C.ARMOURY_FLAP, infirmary: C.INFIRMARY_FLAP, jail: C.JAIL_FLAP };

export const CAMP_MAP = {
  width: W, height: H,
  cities: CITIES,
  start: START,
  speed: WALK_SPEED,
  patrolSpeed: PATROL_SPEED,
  cone: CONE,
  coneAlpha: CONE_ALPHA,
  tracks: true,
  chaseTicks: LOST,
  solid: SOLID,
  ground: C.GROUND,
  build: buildCamp,
  tileFor: (city) => city.exit ? C.GAP : FLAPS[city.area] || C.POST_FLAP,
  // Inside the field everything is lit by the fire beyond it, through the
  // shimmer: a red wash, and ash on the air, as on the burning map.
  wash: true,
  // The field shimmers, and the fire outside it flickers.
  animate(map, tx, ty, id) {
    if (id === C.FIELD_A) return Math.floor(map.tick / 10 + tx + ty * 2) % 2 ? C.FIELD_B : C.FIELD_A;
    if (id === C.FIRE_A) return Math.floor(map.tick / 7 + tx * 3 + ty) % 2 ? C.FIRE_B : C.FIRE_A;
    return id;
  },
};
