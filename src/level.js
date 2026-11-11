// Tile maps. Two layers: `bg` is decoration, `fg` is what the player collides with.
// Tile ids match the column order in tools/gen_assets.py (id = column + 1).

import { PLACES, AREA } from './text.js';

export const TILE = 16;

export const T = {
  EMPTY: 0,
  STREET: 1,
  GROUND: 2,
  SLAB: 3,
  WALL: 4,
  WINDOW: 5,
  BROKEN_A: 6,
  BROKEN_B: 7,
  CRACKED: 8,
  GIRDER: 9,
  CRATE: 10,
  POLE: 11,
  LAMP_DEAD: 12,
  // The Regan camp
  SAND: 13,
  SAND_DEEP: 14,
  TENT: 15,
  TENT_DOOR: 16,
  CANOPY: 17,
  TENT_DARK: 18,
  LANTERN: 19,
  STALL: 20,
  // The Saigon subway
  TUNNEL: 21,
  ROOF: 22,
  ROOF_LAMP: 23,
  EARTH: 24,
  TRACK: 25,
  STAIRS: 26,
  SEATS: 27,
  // The road north
  DIRT: 28,
  DIRT_DEEP: 29,
  CRATER: 30,
  ROCK: 31,
  TREE_TRUNK: 32,
  TREE_TOP: 33,
  STATION_ROOF: 34,
  PILLAR: 35,
  PUMP: 36,
  KIOSK: 37,
  KIOSK_WINDOW: 38,
  KIOSK_DOOR: 39,
  SIGN: 40,
  SIGN_POLE: 41,
};

const SOLID = new Set([
  T.STREET, T.GROUND, T.SLAB, T.CRATE, T.SAND, T.SAND_DEEP, T.CANOPY,
  T.ROOF, T.ROOF_LAMP, T.EARTH, T.TRACK, T.SEATS,
  T.DIRT, T.DIRT_DEEP, T.CRATER, T.ROCK, T.STATION_ROOF,
]);

// Small deterministic generator, so a level looks the same on every load.
export function makeRng(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export class Level {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.fg = new Uint8Array(width * height);
    this.bg = new Uint8Array(width * height);
    this.spawn = { x: 2 * TILE, y: 0 };
    this.debrisSpots = []; // where loose debris starts: { x, y, variant } in pixels
    this.hunterSpots = []; // Protomac hunters: { x, y, facing, cover } in pixels
    this.name = '';
    this.backdrop = 'saigon'; // what is behind the level: 'saigon', 'desert', 'subway' or 'burning'
    this.lights = [];         // lit lanterns, for their glow: { x, y } in pixels
    this.npcs = [];           // people standing about: { who, x, y } with y at their feet
    this.kind = 'area';       // 'area' (cleared by reaching the far end), 'ruin', or 'ambush'
    this.mustKillAll = false; // the far end only clears the area once every enemy is dead
    this.beastSpots = [];     // animals: { kind, x, y }; y is a bear's feet or where an insect hovers
    this.cacheSpot = null;    // a crystal cache: { x, y, pieces }
    this.exitX = (width - 2) * TILE; // walking past this clears the area
    this.exitLeftX = null;           // if set, walking back past this does too
    // A way down into the next stage of the same area: dropping into this
    // stretch, { x0, x1 } in pixels, goes on to `next` (an id in AREAS)
    // instead of falling to death. The area is cleared at the end of the last stage.
    this.drop = null;
    this.next = null;
    this.banner = null;      // shown briefly on arrival
    this.beams = [];         // starlight falling through a broken roof: { x, w } in pixels
    this.music = null;       // the theme to play here (music.js); null for the area theme. Molunis's areas: 'molunisArea'
    // Someone to find, who joins the party: { who, x, y, needsClear, phased }
    // with x the left of their sprite and y their feet. `needsClear`: every
    // Protomac here has to be dead first. `phased`: they are half inside the
    // wall to their right.
    this.rescue = null;
  }

  get pixelWidth() { return this.width * TILE; }
  get pixelHeight() { return this.height * TILE; }

  set(layer, x, y, id) {
    if (x >= 0 && x < this.width && y >= 0 && y < this.height) layer[y * this.width + x] = id;
  }

  get(layer, x, y) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return T.EMPTY;
    return layer[y * this.width + x];
  }

  // Walls at the left and right edges of the map; open above and below.
  solidAt(tx, ty) {
    if (tx < 0 || tx >= this.width) return true;
    return SOLID.has(this.get(this.fg, tx, ty));
  }

  // True if the pixel rectangle overlaps any solid tile.
  rectHitsSolid(x, y, w, h) {
    const x0 = Math.floor(x / TILE), x1 = Math.floor((Math.ceil(x + w) - 1) / TILE);
    const y0 = Math.floor(y / TILE), y1 = Math.floor((Math.ceil(y + h) - 1) / TILE);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) if (this.solidAt(tx, ty)) return true;
    }
    return false;
  }
}

// The pieces a ruined street is built from. Every area so far is one of
// these with a different layout. Built in code for now; this should move to
// a real map format.
// `ground` is the pair of tiles the floor is made of: [surface, underneath].
function streetKit(name, W, seed, ground = [T.STREET, T.GROUND]) {
  const H = 15, FLOOR = 13;
  const lv = new Level(W, H);
  lv.name = name;
  lv.spawn = { x: 1 * TILE + 3, y: (FLOOR - 3) * TILE };
  const rand = makeRng(seed);

  for (let x = 0; x < W; x++) {
    lv.set(lv.fg, x, FLOOR, ground[0]);
    lv.set(lv.fg, x, FLOOR + 1, ground[1]);
  }

  // The row of the first solid tile in a column, under the open air. Under
  // a roof (the subway) the solid rows above the open air are skipped.
  const top = (tx) => {
    let ty = 0;
    while (ty < H && lv.solidAt(tx, ty)) ty++;
    while (ty < H && !lv.solidAt(tx, ty)) ty++;
    return ty;
  };

  return {
    lv, FLOOR,

    // A stretch of collapsed street: a pit.
    gap(x, w) {
      for (let i = x; i < x + w; i++) {
        lv.set(lv.fg, i, FLOOR, T.EMPTY);
        lv.set(lv.fg, i, FLOOR + 1, T.EMPTY);
      }
    },

    // Background ruin: each column of the building has crumbled to a different
    // height. Some columns leave a bare girder standing above the break.
    ruin(x, w, h) {
      for (let i = 0; i < w; i++) {
        const lost = rand() < 0.6 ? Math.floor(rand() * 4) : 0;
        const topY = FLOOR - Math.max(2, h - lost);
        lv.set(lv.bg, x + i, topY, rand() < 0.5 ? T.BROKEN_A : T.BROKEN_B);
        for (let y = topY + 1; y < FLOOR; y++) {
          const fromFloor = FLOOR - y;
          let id = T.WALL;
          if (i % 2 === 1 && fromFloor % 3 === 2) id = T.WINDOW;
          else if (rand() < 0.07) id = T.CRACKED;
          lv.set(lv.bg, x + i, y, id);
        }
        if (lost >= 2 && rand() < 0.5) {
          for (let y = topY - 1; y >= topY - lost && y >= 0; y--) lv.set(lv.bg, x + i, y, T.GIRDER);
        }
      }
    },

    // A plastic pavilion `w` tiles wide with walls `h` tiles high and a
    // doorway in the middle. Its canopy is solid and can be stood on. A
    // `dark` one is the dingy sort, with a cloth roof that cannot.
    pavilion(x, w, h, dark = false) {
      const door = x + Math.floor(w / 2);
      for (let i = 0; i < w; i++) {
        for (let up = 1; up <= h; up++) {
          const doorway = !dark && x + i === door && up <= 2;
          lv.set(lv.bg, x + i, FLOOR - up, dark ? T.TENT_DARK : doorway ? T.TENT_DOOR : T.TENT);
        }
        if (dark) lv.set(lv.bg, x + i, FLOOR - h - 1, T.TENT_DARK);
        else lv.set(lv.fg, x + i, FLOOR - h - 1, T.CANOPY);
      }
    },

    // A lit lantern on a pole.
    lantern(x) {
      lv.set(lv.bg, x, FLOOR - 4, T.LANTERN);
      for (let y = FLOOR - 3; y < FLOOR; y++) lv.set(lv.bg, x, y, T.POLE);
      lv.lights.push({ x: x * TILE + 8, y: (FLOOR - 4) * TILE + 6 });
    },

    // A trader's table.
    stall(x) {
      lv.set(lv.bg, x, FLOOR - 1, T.STALL);
    },

    // A bear, on whatever is highest in the column.
    bear(tx) {
      lv.beastSpots.push({ kind: 'bear', x: tx * TILE, y: top(tx) * TILE });
    },

    // `count` giant rats on the street round tile `tx`, a little apart.
    rats(tx, count) {
      for (let i = 0; i < count; i++) {
        lv.beastSpots.push({ kind: 'rat', x: tx * TILE + i * 14, y: FLOOR * TILE });
      }
    },

    // `count` insects hanging in the air `up` tiles above the street, round tile `tx`.
    insects(tx, up, count) {
      for (let i = 0; i < count; i++) {
        lv.beastSpots.push({ kind: 'insect', x: tx * TILE + (i - count / 2) * 10, y: (FLOOR - up) * TILE + (i % 2) * 8 });
      }
    },

    // A crystal cache on the ground at tile `tx`, holding three to five pieces.
    cache(tx) {
      lv.cacheSpot = { x: tx * TILE + 2, y: top(tx) * TILE - 10, pieces: 3 + Math.floor(rand() * 3) };
    },

    // Someone standing on the ground at tile `tx`.
    npc(who, tx) {
      lv.npcs.push({ who, x: tx * TILE, y: FLOOR * TILE });
    },

    deadLamp(x) {
      lv.set(lv.bg, x, FLOOR - 4, T.LAMP_DEAD);
      for (let y = FLOOR - 3; y < FLOOR; y++) lv.set(lv.bg, x, y, T.POLE);
    },

    // A block of solid tiles; `up` is how many tiles above the street its top row is.
    solid(id, x, up, w = 1, h = 1) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) lv.set(lv.fg, x + i, FLOOR - up + j, id);
    },

    // The steps at the far end that every area finishes on.
    exitSteps() {
      this.solid(T.SLAB, W - 4, 1, 2, 1);
      this.solid(T.SLAB, W - 3, 2, 1, 1);
    },

    // Loose debris for Jasper to throw. Each piece sits on whatever is highest
    // in its column, so some end up on ledges.
    debris(columns) {
      for (const [i, tx] of columns.entries()) {
        lv.debrisSpots.push({ x: tx * TILE + 4, y: top(tx) * TILE - 8, variant: i % 3 });
      }
    },

    // A Protomac hunter, prone on whatever is highest in the column and
    // watching the way the party comes from. Most lie behind a barricade.
    // `facing` is which way they start out looking (and which side the
    // barricade goes): -1 left, 1 right.
    hunter(tx, cover, facing = -1) {
      lv.hunterSpots.push({ x: tx * TILE, y: top(tx) * TILE - 10, facing, cover });
    },
  };
}

// The Regan camp, in the Sodam Desert: a trading camp of white and grey
// plastic pavilions ringed by blue-white lanterns (chapter 1 notes). The
// opening area. Protomac raiders have dug in among the tents (the areas doc
// has "Protomac ambushers dug into the sand"); the old woman with the lost
// pages waits by her dark tent at the far end. Flat ground and no pits: this
// is where the game is learned. The layout is invented.
export function buildReganCamp() {
  const k = streetKit(PLACES.regan, 80, 3301, [T.SAND, T.SAND_DEEP]);
  k.lv.backdrop = 'desert';
  k.lv.mustKillAll = true; // the party is here to drive the raiders off, not to get past them

  k.stall(5);
  k.lantern(7);
  k.pavilion(9, 6, 3);
  k.solid(T.CRATE, 15, 1);             // steps up to the first canopy
  k.solid(T.CRATE, 16, 2, 1, 2);
  k.lantern(23);
  k.stall(25);
  k.pavilion(27, 7, 4);
  k.solid(T.CRATE, 35, 1);
  k.lantern(37);
  k.pavilion(43, 5, 3);
  k.stall(49);
  k.lantern(51);
  k.solid(T.CRATE, 56, 1);
  k.solid(T.CRATE, 57, 2, 1, 2);
  k.pavilion(58, 7, 4);
  k.lantern(66);
  k.lantern(71);
  k.pavilion(72, 6, 3, true);          // the old woman's tent
  k.npc('woman', 75);

  k.debris([4, 12, 18, 24, 34, 38, 46, 52, 60, 67]);

  k.hunter(20, true);
  k.hunter(30, false);                 // up on a canopy
  k.hunter(40, true);
  k.hunter(54, true);
  k.hunter(61, false);
  k.hunter(69, true);
  return k.lv;
}

// Saigon outskirts: a street on the edge of a dead high-tech city. Shells of
// panelled buildings with their tops crumbled away, exposed girders, dead
// street lamps, looted supply containers. Nothing here has power.
export function buildSaigonStreet() {
  const k = streetKit(PLACES.saigon, 96, 2350);

  k.ruin(4, 7, 7);
  k.deadLamp(3);
  k.solid(T.CRATE, 13, 1);

  k.deadLamp(17);
  k.solid(T.SLAB, 20, 1, 3, 1);        // collapsed wall, stepped
  k.solid(T.SLAB, 21, 2, 2, 1);
  k.solid(T.SLAB, 22, 3, 1, 1);
  k.solid(T.SLAB, 25, 4, 4, 1);        // a floor that is still hanging on
  k.ruin(24, 9, 10);

  k.gap(35, 3);                        // collapsed street
  k.deadLamp(39);
  k.solid(T.CRATE, 42, 1, 2, 1);       // looted supply containers
  k.solid(T.CRATE, 43, 2);

  k.ruin(47, 5, 5);
  k.solid(T.SLAB, 54, 3, 3, 1);
  k.solid(T.SLAB, 59, 5, 3, 1);
  k.deadLamp(57);
  k.ruin(63, 10, 11);
  k.solid(T.SLAB, 64, 6, 4, 1);

  k.gap(75, 2);
  k.solid(T.CRATE, 79, 1);
  k.deadLamp(82);
  k.ruin(84, 4, 8);

  // The way into the subway: a roof on two posts over a stairwell that has
  // lost its stairs. Dropping in goes on to the subway. Invented layout.
  k.solid(T.SLAB, 88, 5, 7, 1);
  for (const x of [88, 94]) for (let up = 1; up <= 4; up++) k.lv.set(k.lv.bg, x, k.FLOOR - up, T.POLE);
  k.gap(90, 3);
  k.lv.set(k.lv.bg, 90, k.FLOOR, T.STAIRS);
  k.lv.set(k.lv.bg, 91, k.FLOOR + 1, T.STAIRS);
  k.lv.drop = { x0: 90 * TILE, x1: 93 * TILE };
  k.lv.next = 'subway';
  k.lv.exitX = Infinity;

  k.debris([6, 9, 11, 15, 18, 26, 40, 45, 55, 61, 66, 78, 83]);

  k.hunter(31, true);    // on the street before the first pit
  k.hunter(27, false);   // up on the hanging floor, with a view down the street
  k.hunter(51, true);
  k.hunter(60, false);   // on a high ledge
  k.hunter(71, true);
  k.hunter(86, true);    // guarding the way down
  return k.lv;
}

// Under Saigon: the subway, reached by dropping down the stairwell at the
// end of the street. A tunnel of crumbling white stone with dead lights in
// its roof and barricades of torn-out seating (chapter 5 notes). The roof is
// low, three tiles over the track and four where it has sagged less, so
// there is no jumping over trouble. Starlight comes down where it has
// fallen in. The giant rats are invented for the game (Doug's call); the
// notes have beetles swarming out of the walls instead. The layout is
// invented too. Reaching the far end, where the roof is open, clears Saigon.
export function buildSaigonSubway() {
  const W = 84;
  const k = streetKit(PLACES.subway, W, 4471, [T.TRACK, T.GROUND]);
  const lv = k.lv;
  lv.backdrop = 'subway';
  lv.banner = AREA.subwayBanner;
  const LOW = 9, HIGH = 8; // rows the roof hangs from

  // The roof: earth from the top of the map down to it, then the tunnel wall.
  // `lamps` puts a dead light in every few roof tiles.
  const roof = (x0, x1, row) => {
    for (let x = x0; x < x1; x++) {
      for (let y = 0; y < row; y++) lv.set(lv.fg, x, y, T.EARTH);
      lv.set(lv.fg, x, row, x % 7 === 3 ? T.ROOF_LAMP : T.ROOF);
      for (let y = row + 1; y < k.FLOOR; y++) {
        lv.set(lv.fg, x, y, T.EMPTY); // a higher roof replaces a lower one laid first
        lv.set(lv.bg, x, y, T.TUNNEL);
      }
    }
  };
  // A hole all the way up. With `light`, starlight falls through it.
  const open = (x, w, light = true) => {
    for (let i = x; i < x + w; i++) for (let y = 0; y <= HIGH + 1; y++) lv.set(lv.fg, i, y, T.EMPTY);
    if (light) lv.beams.push({ x: x * TILE, w: w * TILE });
  };

  roof(0, W, LOW);
  roof(24, 34, HIGH);
  roof(50, 60, HIGH);
  open(1, 2, false);   // the stairwell the party dropped down
  open(20, 2);         // fallen in
  open(44, 3);
  open(66, 2);
  open(W - 4, 4);      // the way back up to the street

  // Barricades of seating, only where the roof is high enough to get over them.
  k.solid(T.SEATS, 28, 1);
  k.solid(T.SEATS, 55, 1, 2, 1);

  k.debris([5, 12, 18, 23, 31, 38, 46, 52, 58, 64, 71, 77]);

  // Packs of rats, bigger the deeper in.
  k.rats(10, 3);
  k.rats(19, 3);
  k.rats(30, 4);
  k.rats(40, 4);
  k.rats(48, 3);
  k.rats(58, 5);
  k.rats(68, 4);
  k.rats(75, 5);

  lv.spawn = { x: 1 * TILE + 11, y: 0 };
  return lv;
}

// Generic ruins: optional places off the main path, with no story. A cache of
// crystal sits toward the far end, well short of the way out, and animals live in between: bears on the
// ground, insects in the air. Either end is a way out, so the party can turn
// back. Invented for the game; see docs/progression.md.
//
// There are two layouts. Each builds its ground and says where its animals
// and its cache go.
const RUIN_LAYOUTS = [
  // A long street broken by four pits. (This layout was the Crossroads
  // placeholder area before the ruins existed.)
  {
    width: 104,
    build(k) {
      k.ruin(3, 6, 5);
      k.deadLamp(10);
      k.solid(T.CRATE, 12, 1, 2, 1);
      k.solid(T.CRATE, 13, 2);
      k.ruin(17, 8, 6);

      k.gap(26, 2);
      k.solid(T.SLAB, 29, 3, 3, 1);
      k.deadLamp(33);
      k.ruin(36, 7, 9);
      k.solid(T.SLAB, 38, 1, 3, 1);
      k.solid(T.SLAB, 39, 2, 2, 1);
      k.solid(T.SLAB, 42, 4, 4, 1);

      k.gap(48, 2);
      k.solid(T.CRATE, 52, 1);
      k.gap(55, 2);
      k.ruin(58, 9, 7);
      k.solid(T.CRATE, 59, 1, 2, 1);
      k.deadLamp(68);
      k.solid(T.SLAB, 70, 2, 3, 1);

      k.gap(75, 2);
      k.ruin(79, 8, 10);
      k.solid(T.SLAB, 80, 5, 4, 1);
      k.solid(T.CRATE, 89, 1, 2, 1);
      k.solid(T.CRATE, 90, 2);
      k.deadLamp(93);
      k.ruin(95, 6, 6);

      k.debris([5, 8, 15, 20, 34, 40, 50, 57, 66, 77, 86, 92, 98]);

      k.bear(20);
      k.insects(33, 5, 3);
      k.bear(64);
      k.insects(72, 6, 4);
      k.bear(85);
      k.insects(94, 4, 3);
      k.cache(91); // eleven tiles short of the exit, so its crystal cannot be left behind by walking out
    },
  },

  // Shorter: two pits, and the cache between the last two buildings with a
  // bear in front of it.
  {
    width: 64,
    build(k) {
      k.ruin(3, 7, 6);
      k.solid(T.CRATE, 11, 1);
      k.gap(14, 2);
      k.solid(T.SLAB, 17, 3, 4, 1);
      k.deadLamp(21);
      k.ruin(22, 9, 9);
      k.solid(T.SLAB, 24, 1, 2, 1);
      k.solid(T.SLAB, 25, 2, 1, 1);

      k.gap(36, 2);
      k.ruin(40, 8, 7);
      k.solid(T.SLAB, 42, 4, 4, 1);
      k.solid(T.CRATE, 50, 1, 2, 1);
      k.solid(T.CRATE, 51, 2);
      k.deadLamp(53);
      k.ruin(54, 7, 8);

      k.debris([6, 12, 19, 28, 33, 44, 48, 56]);

      k.insects(19, 6, 3);
      k.bear(30);
      k.insects(45, 6, 4);
      k.bear(48);
      k.cache(52); // ten tiles short of the exit
    },
  },
];

// `layout` picks one of the two; `seed` varies how its buildings crumbled.
export function buildRuin(layout, seed) {
  const { width, build } = RUIN_LAYOUTS[layout];
  const k = streetKit(PLACES.ruins, width, seed);
  k.lv.kind = 'ruin';
  build(k);
  k.lv.spawn = { x: 4 * TILE, y: (k.FLOOR - 3) * TILE };
  k.lv.exitLeftX = 2 * TILE;
  return k.lv;
}

// Two ruins that each hold someone who can join the party. They are found
// like any ruin, and leaving one after the rescue finishes it. Both are
// invented for the game (Doug's direction); the characters are from the
// campaign's second party.

// Malloc, found half phased into a wall and stuck there. Animals in the
// ruin, as in the others.
export function buildMallocRuin() {
  const k = streetKit(PLACES.ruins, 64, 8821);
  k.lv.kind = 'ruin';
  k.ruin(3, 7, 6);
  k.solid(T.CRATE, 11, 1);
  k.gap(15, 2);
  k.deadLamp(19);
  k.ruin(21, 8, 8);
  k.solid(T.SLAB, 23, 3, 4, 1);
  k.gap(33, 2);
  k.ruin(37, 7, 6);
  k.solid(T.CRATE, 40, 1, 2, 1);
  k.solid(T.CRATE, 41, 2);
  k.ruin(50, 10, 9);
  k.solid(T.SLAB, 55, 2, 1, 2);        // what is left of a wall, with Malloc in it
  k.debris([7, 13, 20, 28, 31, 39, 46, 52]);
  k.insects(18, 6, 3);
  k.bear(28);
  k.insects(44, 5, 4);
  k.bear(48);
  k.lv.rescue = { who: 'malloc', x: 55 * TILE - 8, y: k.FLOOR * TILE, phased: true };
  k.lv.spawn = { x: 4 * TILE, y: (k.FLOOR - 3) * TILE };
  k.lv.exitLeftX = 2 * TILE;
  return k.lv;
}

// Thomas, pinned down inside a warehouse by Protomac dug in around it. He
// can only be got out once they are all dead.
export function buildThomasRuin() {
  const k = streetKit(PLACES.ruins, 64, 9902);
  const lv = k.lv;
  lv.kind = 'ruin';
  k.ruin(2, 6, 5);
  k.deadLamp(10);
  k.solid(T.CRATE, 14, 1, 2, 1);
  k.ruin(18, 7, 7);
  k.solid(T.SLAB, 20, 4, 4, 1);
  k.gap(28, 2);
  k.solid(T.CRATE, 33, 1);
  k.deadLamp(36);

  // The warehouse: whole walls with slit windows, a doorway on the near
  // side, and a roof that can be stood on.
  for (let x = 40; x < 52; x++) {
    for (let up = 1; up <= 5; up++) {
      const door = x === 41 && up <= 2;
      if (!door) lv.set(lv.bg, x, k.FLOOR - up, up === 4 && x % 3 === 0 ? T.WINDOW : T.WALL);
    }
  }
  k.solid(T.SLAB, 40, 6, 12, 1);
  k.solid(T.CRATE, 47, 1);             // his cover
  k.ruin(55, 7, 6);

  k.debris([6, 12, 17, 25, 32, 38, 44, 57]);
  k.hunter(22, false, 1);              // up on the hanging floor, covering the door
  k.hunter(31, true, 1);
  k.hunter(37, true, 1);
  k.hunter(45, false, -1);             // on the warehouse roof
  k.hunter(57, true, -1);              // round the back
  lv.rescue = { who: 'thomas', x: 49 * TILE, y: k.FLOOR * TILE, needsClear: true };
  lv.spawn = { x: 4 * TILE, y: (k.FLOOR - 3) * TILE };
  lv.exitLeftX = 2 * TILE;
  return lv;
}

// The road north: the last stretch to Cisguard, on foot, after the Scapers
// switch the Orion off (session log 2.1). Open dirt, cratered, with the
// burning belt behind it: flashfires on the horizon light everything red.
// Half way is an abandoned gas station. Its kiosk is the log's booth on this
// road, where the party found a woman in a hazard suit and a spent crystal
// container; here the container is a cache, and not spent. The craters are
// shallow, a tile deep, so walking into one is not a fall. The log names no
// enemies on the road; the animals are the ones from the generic ruins. The
// look and the layout are invented (Doug's direction).
export function buildRoadNorth() {
  const W = 92;
  const k = streetKit(PLACES.road, W, 6117, [T.DIRT, T.DIRT_DEEP]);
  const lv = k.lv;
  lv.backdrop = 'burning';

  // A dip in the road `w` tiles wide, one tile deep.
  const crater = (x, w) => {
    for (let i = x; i < x + w; i++) {
      lv.set(lv.fg, i, k.FLOOR, T.EMPTY);
      lv.set(lv.fg, i, k.FLOOR + 1, T.CRATER);
    }
  };
  // A dead tree, `h` tiles of trunk under its branches.
  const tree = (x, h) => {
    for (let up = 1; up <= h; up++) lv.set(lv.bg, x, k.FLOOR - up, T.TREE_TRUNK);
    lv.set(lv.bg, x, k.FLOOR - h - 1, T.TREE_TOP);
  };

  tree(3, 2);
  k.solid(T.ROCK, 13, 1);
  crater(17, 3);
  tree(23, 3);
  k.solid(T.ROCK, 28, 1, 2, 1);
  k.solid(T.ROCK, 29, 2);
  crater(33, 2);

  // The gas station: a sign on a tall pole, a canopy on two pillars over two
  // pumps, and the kiosk behind with the cache inside. The canopy and the
  // kiosk roof can be stood on.
  for (let up = 1; up <= 5; up++) lv.set(lv.bg, 38, k.FLOOR - up, T.SIGN_POLE);
  lv.set(lv.bg, 38, k.FLOOR - 6, T.SIGN);
  k.solid(T.STATION_ROOF, 40, 4, 9, 1);
  for (const x of [41, 47]) for (let up = 1; up <= 3; up++) lv.set(lv.bg, x, k.FLOOR - up, T.PILLAR);
  lv.set(lv.bg, 43, k.FLOOR - 1, T.PUMP);
  lv.set(lv.bg, 45, k.FLOOR - 1, T.PUMP);
  for (let x = 49; x < 54; x++) {
    for (let up = 1; up <= 3; up++) {
      const id = x === 50 && up <= 2 ? T.KIOSK_DOOR : x === 52 && up === 2 ? T.KIOSK_WINDOW : T.KIOSK;
      lv.set(lv.bg, x, k.FLOOR - up, id);
    }
  }
  k.solid(T.STATION_ROOF, 49, 4, 5, 1);
  lv.cacheSpot = { x: 52 * TILE + 2, y: k.FLOOR * TILE - 10, pieces: 4 }; // on the floor inside, under the roof

  crater(57, 3);
  tree(62, 2);
  k.solid(T.ROCK, 66, 1);
  crater(70, 2);
  tree(75, 4);
  crater(79, 3);
  tree(85, 2);
  // A heap of rocks to finish on, where the other areas have steps.
  k.solid(T.ROCK, W - 4, 1, 2, 1);
  k.solid(T.ROCK, W - 3, 2);

  k.debris([6, 11, 16, 25, 31, 36, 44, 55, 61, 68, 77, 83]);

  k.insects(24, 5, 3);
  k.bear(35);
  k.insects(45, 7, 4);                 // over the canopy
  k.bear(56);                          // just past the kiosk, coming back for it
  k.insects(70, 6, 3);
  k.bear(82);
  return lv;
}

// Cisguard: a walled prison under a shattered dome. PLACEHOLDER: the layout is
// invented and it borrows Saigon's tiles and enemies. In the campaign it was
// guarded by silver crystal robots (chapter 2 notes).
export function buildCisguard() {
  const k = streetKit(PLACES.cisguard, 112, 9103);

  k.ruin(2, 10, 11);
  k.deadLamp(13);
  k.solid(T.SLAB, 15, 2, 2, 2);        // a stub of the outer wall
  k.ruin(18, 6, 8);

  k.gap(25, 2);
  k.solid(T.SLAB, 28, 1, 4, 1);        // stairs up to a walkway
  k.solid(T.SLAB, 29, 2, 3, 1);
  k.solid(T.SLAB, 30, 3, 2, 1);
  k.solid(T.SLAB, 33, 3, 5, 1);
  k.deadLamp(40);
  k.solid(T.CRATE, 42, 1, 3, 1);
  k.solid(T.CRATE, 43, 2);

  k.ruin(47, 12, 12);
  k.solid(T.SLAB, 49, 4, 3, 1);
  k.solid(T.SLAB, 54, 6, 3, 1);
  k.gap(60, 2);
  k.solid(T.SLAB, 63, 2, 2, 2);
  k.deadLamp(66);
  k.ruin(68, 8, 9);

  k.gap(77, 2);
  k.solid(T.CRATE, 80, 1);
  k.solid(T.SLAB, 83, 3, 4, 1);
  k.gap(88, 2);
  k.ruin(91, 10, 11);
  k.solid(T.SLAB, 93, 5, 4, 1);
  k.solid(T.CRATE, 98, 1, 2, 1);
  k.deadLamp(102);
  k.exitSteps();

  k.debris([4, 9, 14, 20, 31, 39, 46, 51, 58, 67, 74, 82, 90, 101]);

  k.hunter(21, true);
  k.hunter(35, false);
  k.hunter(52, true);
  k.hunter(55, false);
  k.hunter(71, true);
  k.hunter(85, false);
  k.hunter(95, false);
  k.hunter(105, true);
  return k.lv;
}

// Caught on the overworld: the party is on foot in the middle of a short
// street with Protomac dug in around it, and can fight out either way. Two
// screens wide, with an exit at each end. Invented for the game.
//
// There are three streets. Each builds its ground and returns the places a
// hunter could be, as [tile x, behind a barricade?, facing]. An ambush picks
// a street and puts three to six hunters in places chosen at random, so some
// ambushes leave one side clear.
const AMBUSH_STREETS = [
  // Two containers hide the party from the hunters on the ground, but not
  // from the ones up on the ledges.
  (k) => {
    k.ruin(2, 8, 6);
    k.deadLamp(16);
    k.ruin(20, 9, 7);
    k.solid(T.CRATE, 13, 1);
    k.solid(T.CRATE, 18, 1);
    k.solid(T.SLAB, 4, 3, 3, 1);
    k.solid(T.SLAB, 25, 3, 3, 1);
    k.debris([8, 15, 17, 23]);
    return [
      [10, true, 1], [5, false, 1], [3, false, 1], [7, true, 1],
      [21, true, -1], [26, false, -1], [28, false, -1], [24, true, -1],
    ];
  },

  // The street has fallen in on both sides, leaving the party on an island.
  // High ground beyond each pit.
  (k) => {
    k.ruin(1, 6, 8);
    k.ruin(22, 8, 6);
    k.deadLamp(15);
    k.gap(11, 2);
    k.gap(19, 2);
    k.solid(T.SLAB, 5, 1, 3, 1);
    k.solid(T.SLAB, 5, 2, 2, 1);
    k.solid(T.CRATE, 25, 1, 3, 1);
    k.solid(T.CRATE, 26, 2, 2, 1);
    k.debris([14, 17, 9, 23]);
    return [
      [8, true, 1], [5, false, 1], [2, false, 1],
      [23, true, -1], [26, false, -1], [28, false, -1],
    ];
  },

  // Under a floor that is still standing. Nobody on top of it can see the
  // party until it steps out from underneath.
  (k) => {
    k.ruin(8, 16, 11);
    k.deadLamp(5);
    k.deadLamp(26);
    k.solid(T.SLAB, 10, 4, 12, 1);
    k.debris([13, 18, 4, 27]);
    return [
      [6, true, 1], [2, false, 1], [10, false, 1],
      [24, true, -1], [28, false, -1], [20, false, -1],
    ];
  },
];

// `rand` returns numbers in [0, 1). `street` forces one of the three.
export function buildAmbush(rand = Math.random, street = Math.floor(rand() * AMBUSH_STREETS.length)) {
  const W = 32;
  const k = streetKit(PLACES.ambush, W, 5120 + street);
  k.lv.kind = 'ambush';
  const spots = AMBUSH_STREETS[street](k);

  // Shuffle the places, then fill the first three to six.
  for (let i = spots.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [spots[i], spots[j]] = [spots[j], spots[i]];
  }
  const count = Math.min(spots.length, 3 + Math.floor(rand() * 4));
  for (const [tx, cover, facing] of spots.slice(0, count)) k.hunter(tx, cover, facing);

  k.lv.spawn = { x: 16 * TILE - 5, y: (k.FLOOR - 2) * TILE };
  k.lv.exitLeftX = 2 * TILE;
  return k.lv;
}

// Area id to builder. The overworld's cities refer to these ids.
export const AREAS = {
  regan: buildReganCamp,
  saigon: buildSaigonStreet,
  subway: buildSaigonSubway, // the second stage of Saigon; no place on the map of its own
  ruin1: () => buildRuin(0, 7741),
  ruin2: () => buildRuin(1, 4410),
  ruin3: () => buildRuin(1, 1029),
  ruin4: () => buildRuin(0, 6203),
  ruin5: buildMallocRuin,
  ruin6: buildThomasRuin,
  road: buildRoadNorth,
  cisguard: buildCisguard,
};
