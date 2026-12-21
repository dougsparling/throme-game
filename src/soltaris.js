import { makeRng } from './level.js';
import { PLACES } from './text.js';

// Soltaris: the sphere round the sun that Throme calls the Nightstar, and
// the game's last place. The party reaches it in the Returners' ship
// (main.js, "the voyage"). This map is inside the shell: a long hall,
// walled all round in black obsidian, floored with lighter panels, with a
// ridge or a spire here and there and, very rarely, a gap with dim light
// deep in it. Outside the walls are the stars, and the ship docks out
// there: first in the clamp at the south end, by the airlock marked A,
// where the first party goes in; then in the one at the north end, by B,
// for the second. The crystal chamber's two entryways are A and B (the
// ship's records, text.js), so each party works its way through its half
// and the two meet in the middle.
//
// For now it is mostly empty on purpose (Doug's brief, 2026-12-21: "a
// mostly empty space of obsidian"; then the same day the party inside,
// the ship docking outside, A at one end and B at the other, the map
// taller, the floor lighter and everything solid dark). The look and the
// layout are invented.
//
// Tile ids match the column order of tiles_soltaris.png in
// tools/gen_assets.py (id = column + 1).

export const S = {
  GLASS: 1, GLASS_B: 2, SEAM: 3, RIDGE: 4, SPIRE: 5, VOID: 6, VOID_B: 7, WALL: 8, GAP: 9, AIRLOCK: 10, CLAMP: 11, WALL_B: 12,
};

const SOLID = new Set([S.RIDGE, S.SPIRE, S.VOID, S.VOID_B, S.WALL, S.WALL_B, S.CLAMP]);

const W = 40, H = 72;
const WALK_SPEED = 1.25;        // on foot, as in the Epsilon encampment
const SPACE = 3;                // tiles of stars outside the walls, all round
const WALL = 2;                 // tiles of wall inside them
const MID = 20;                 // the column the airlocks and clamps are on

// Each end: the clamp the ship docks in, out among the stars; the airlock
// beside it (its inner tile is the place on the map); and where the party
// let off there steps out onto the floor, clear of the airlock's name.
// A is the south end, B the north. The ship docks at A first, then B.
export const DOCKS = {
  a: { clamp: { x: MID, y: H - SPACE }, door: { x: MID, y: H - SPACE - WALL }, step: { x: MID, y: H - SPACE - WALL - 2 }, dir: 0 },
  b: { clamp: { x: MID, y: SPACE - 1 }, door: { x: MID, y: SPACE + WALL - 1 }, step: { x: MID, y: SPACE + WALL + 1 }, dir: 2 },
};

const CITIES = [
  // The airlock at B, where the ship stays docked once both parties are in:
  // the hub of Soltaris. Its menu is the ship's (main.js).
  { area: 'dock', name: PLACES.dockB, ...DOCKS.b.door, hub: true, alwaysShown: true },
  // The airlock at A, which the ship has left: only a name on the map.
  { area: 'docka', name: PLACES.dockA, ...DOCKS.a.door, storyOnly: true, alwaysShown: true },
  // The bridge, on the way here. Never on the map: it is here so that the
  // story can send the party into it (level.js, buildDeck).
  { area: 'deck', name: PLACES.deck, ...DOCKS.b.door, inside: true },
];

function buildSoltaris(map) {
  const rand = makeRng(5150);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const edge = Math.min(x, y, W - 1 - x, H - 1 - y);
      const r = rand();
      let id = r < 0.25 ? S.GLASS_B : r < 0.3 ? S.SEAM : S.GLASS;
      if (edge < SPACE) id = r < 0.15 ? S.VOID_B : S.VOID;
      else if (edge < SPACE + WALL) id = r < 0.2 ? S.WALL_B : S.WALL;
      map.tiles[y * W + x] = id;
    }
  }
  // A little on the floor: ridges in short runs, a few spires, a rare gap.
  // Nothing near either airlock.
  const lo = SPACE + WALL, hiX = W - lo - 1, hiY = H - lo - 1;
  const clear = (x, y) => Math.abs(x - MID) < 5 && (y < lo + 5 || y > hiY - 5);
  const open = (x, y) => x > lo && y > lo && x < hiX && y < hiY && !clear(x, y);
  const anywhere = () => [lo + 1 + Math.floor(rand() * (hiX - lo - 1)), lo + 1 + Math.floor(rand() * (hiY - lo - 1))];
  for (let i = 0; i < 26; i++) {
    let [x, y] = anywhere();
    const across = rand() < 0.5, length = 2 + Math.floor(rand() * 4);
    for (let j = 0; j < length; j++) {
      if (open(x, y)) map.set(x, y, S.RIDGE);
      if (across) x++; else y++;
    }
  }
  for (let i = 0; i < 18; i++) { const [x, y] = anywhere(); if (open(x, y)) map.set(x, y, S.SPIRE); }
  for (let i = 0; i < 7; i++) { const [x, y] = anywhere(); if (open(x, y)) map.set(x, y, S.GAP); }
  // Each end: the clamp outside, and the airlock through the wall.
  for (const d of Object.values(DOCKS)) {
    map.set(d.clamp.x, d.clamp.y, S.CLAMP);
    for (let k = 0; k < WALL; k++) map.set(d.door.x, d.door.y + (d === DOCKS.a ? k : -k), S.AIRLOCK);
  }
}

export const SOLTARIS = {
  width: W, height: H,
  cities: CITIES,
  start: DOCKS.a.step,
  speed: WALK_SPEED,
  solid: SOLID,
  ground: S.GLASS,
  build: buildSoltaris,
  tileFor: () => S.AIRLOCK,
  // The stars outside twinkle, and the light in a gap comes and goes.
  animate(map, tx, ty, id) {
    if (id === S.VOID || id === S.VOID_B) return (Math.floor(map.tick / 40) + tx * 7 + ty * 3) % 5 === 0 ? S.VOID_B : S.VOID;
    if (id === S.GAP) return Math.floor(map.tick / 50 + tx) % 3 === 0 ? S.GLASS : id;
    return id;
  },
};
