import { makeRng } from './level.js';
import { PLACES } from './text.js';

// Soltaris: the sphere round the sun that Throme calls the Nightstar, and
// the game's last place. The party reaches it in the Returners' ship
// (main.js, "the voyage"), which docks in a clamp near the south edge of
// this map, and the party splits in two and goes on foot across the
// shell: a plain of black glass panels under the stars, with a ridge or
// a spire here and there and, very rarely, a gap with dim light deep in
// it. Past the rim, nothing.
//
// For now it is mostly empty on purpose (Doug's brief, 2026-12-21: "a
// mostly empty space of obsidian"). Soltaris being a Dyson sphere is from
// the brief, and so is the docking; the look is invented.
//
// Tile ids match the column order of tiles_soltaris.png in
// tools/gen_assets.py (id = column + 1).

export const S = {
  GLASS: 1, GLASS_B: 2, SEAM: 3, RIDGE: 4, SPIRE: 5, VOID: 6, VOID_B: 7, RIM: 8, GAP: 9, BERTH: 10, CLAMP: 11,
};

const SOLID = new Set([S.RIDGE, S.SPIRE, S.VOID, S.VOID_B, S.RIM, S.CLAMP]);

const W = 40, H = 40;
const WALK_SPEED = 1.25;        // on foot, as in the Epsilon encampment

// Where the ship docks, the berth beside it (the hub: going in is going back
// aboard), and where the two parties step out onto the glass.
export const CLAMP = { x: 20, y: 35 };
const BERTH = { x: 20, y: 34 };
export const STEP_OFF = [{ x: 18, y: 34 }, { x: 22, y: 34 }]; // either side of the berth, clear of its name
const RIM = 2;                  // tiles of nothing round the edge, past the rim

const CITIES = [
  // The hub of Soltaris: the ship, docked. Its menu is the ship's (main.js).
  { area: 'dock', name: PLACES.dock, ...BERTH, hub: true, alwaysShown: true },
  // The bridge, on the way here. Never on the map: it is here so that the
  // story can send the party into it (level.js, buildDeck).
  { area: 'deck', name: PLACES.deck, ...BERTH, inside: true },
];

function buildSoltaris(map) {
  const rand = makeRng(5150);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const edge = Math.min(x, y, W - 1 - x, H - 1 - y);
      const r = rand();
      let id = r < 0.25 ? S.GLASS_B : r < 0.3 ? S.SEAM : S.GLASS;
      if (edge < RIM) id = r < 0.15 ? S.VOID_B : S.VOID;
      else if (y === RIM && edge === RIM) id = S.RIM; // the far edge, curving away
      map.tiles[y * W + x] = id;
    }
  }
  // A little on the plain: ridges in short runs, a few spires, a rare gap.
  // Nothing near where the ship docks.
  const clear = (x, y) => Math.abs(x - CLAMP.x) < 5 && y > CLAMP.y - 6;
  const open = (x, y) => x > RIM && y > RIM && x < W - RIM - 1 && y < H - RIM - 1 && !clear(x, y);
  for (let i = 0; i < 14; i++) {
    let x = RIM + 1 + Math.floor(rand() * (W - 2 * RIM - 2)), y = RIM + 1 + Math.floor(rand() * (H - 2 * RIM - 2));
    const across = rand() < 0.5, length = 2 + Math.floor(rand() * 4);
    for (let j = 0; j < length; j++) {
      if (open(x, y)) map.set(x, y, S.RIDGE);
      if (across) x++; else y++;
    }
  }
  for (let i = 0; i < 10; i++) {
    const x = RIM + 1 + Math.floor(rand() * (W - 2 * RIM - 2)), y = RIM + 1 + Math.floor(rand() * (H - 2 * RIM - 2));
    if (open(x, y)) map.set(x, y, S.SPIRE);
  }
  for (let i = 0; i < 4; i++) {
    const x = RIM + 1 + Math.floor(rand() * (W - 2 * RIM - 2)), y = RIM + 1 + Math.floor(rand() * (H - 2 * RIM - 2));
    if (open(x, y)) map.set(x, y, S.GAP);
  }
  map.set(CLAMP.x, CLAMP.y, S.CLAMP);
}

export const SOLTARIS = {
  width: W, height: H,
  cities: CITIES,
  start: STEP_OFF[0],
  speed: WALK_SPEED,
  solid: SOLID,
  ground: S.GLASS,
  build: buildSoltaris,
  tileFor: () => S.BERTH,
  // The stars past the rim twinkle, and the light in a gap comes and goes.
  animate(map, tx, ty, id) {
    if (id === S.VOID || id === S.VOID_B) return (Math.floor(map.tick / 40) + tx * 7 + ty * 3) % 5 === 0 ? S.VOID_B : S.VOID;
    if (id === S.GAP) return Math.floor(map.tick / 50 + tx) % 3 === 0 ? S.GLASS : id;
    return id;
  },
};
