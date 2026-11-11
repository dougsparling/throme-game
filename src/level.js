// Tile maps. Two layers: `bg` is decoration, `fg` is what the player collides with.
// Tile ids match the column order in tools/gen_assets.py (id = column + 1).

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
};

const SOLID = new Set([T.STREET, T.GROUND, T.SLAB, T.CRATE, T.SAND, T.SAND_DEEP, T.CANOPY]);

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
    this.backdrop = 'saigon'; // what is behind the level: 'saigon' or 'desert'
    this.lights = [];         // lit lanterns, for their glow: { x, y } in pixels
    this.npcs = [];           // people standing about: { who, x, y } with y at their feet
    this.kind = 'area';       // 'area' (cleared by reaching the far end), 'ruin', or 'ambush'
    this.mustKillAll = false; // the far end only clears the area once every enemy is dead
    this.beastSpots = [];     // animals: { kind, x, y }; y is a bear's feet or where an insect hovers
    this.cacheSpot = null;    // a crystal cache: { x, y, pieces }
    this.exitX = (width - 2) * TILE; // walking past this clears the area
    this.exitLeftX = null;           // if set, walking back past this does too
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

  const top = (tx) => {
    let ty = 0;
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
  const k = streetKit('THE REGAN CAMP', 80, 3301, [T.SAND, T.SAND_DEEP]);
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
  const k = streetKit('SAIGON', 96, 2350);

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
  k.ruin(85, 8, 8);
  k.exitSteps();

  k.debris([6, 9, 11, 15, 18, 26, 40, 45, 55, 61, 66, 78, 83]);

  k.hunter(31, true);    // on the street before the first pit
  k.hunter(27, false);   // up on the hanging floor, with a view down the street
  k.hunter(51, true);
  k.hunter(60, false);   // on a high ledge
  k.hunter(71, true);
  k.hunter(89, true);
  return k.lv;
}

// Generic ruins: optional places off the main path, with no story. A cache of
// crystal sits near the far end, and animals live in between: bears on the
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
      k.cache(98);
    },
  },

  // Shorter: two pits, and the cache at the back of a gutted building with a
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
      k.bear(56);
      k.cache(59);
    },
  },
];

// `layout` picks one of the two; `seed` varies how its buildings crumbled.
export function buildRuin(layout, seed) {
  const { width, build } = RUIN_LAYOUTS[layout];
  const k = streetKit('RUINS', width, seed);
  k.lv.kind = 'ruin';
  build(k);
  k.lv.spawn = { x: 4 * TILE, y: (k.FLOOR - 3) * TILE };
  k.lv.exitLeftX = 2 * TILE;
  return k.lv;
}

// The road north: the last stretch to Cisguard, on foot, after the Scapers
// switch the Orion off (session log 2.1). The log has a booth on this road
// with a dead woman in a hazard suit inside; the booth here is the roofed
// shell half way along. The log names no enemies on the road. The animals
// are the ones from the generic ruins, and the layout is invented.
export function buildRoadNorth() {
  const k = streetKit('THE ROAD NORTH', 92, 6117);

  k.deadLamp(4);
  k.ruin(7, 5, 4);
  k.solid(T.CRATE, 14, 1);
  k.gap(18, 2);
  k.deadLamp(22);
  k.solid(T.SLAB, 27, 1, 3, 1);        // a slab heaved up out of the road
  k.solid(T.SLAB, 28, 2, 2, 1);
  k.ruin(33, 6, 6);
  k.gap(41, 2);

  for (let x = 46; x < 50; x++) {      // the booth: whole walls, still roofed
    for (let up = 1; up <= 3; up++) k.lv.set(k.lv.bg, x, k.FLOOR - up, up === 2 && x % 2 ? T.WINDOW : T.WALL);
  }
  k.solid(T.SLAB, 45, 4, 6, 1);
  k.deadLamp(52);

  k.gap(56, 3);
  k.solid(T.CRATE, 61, 1, 2, 1);
  k.solid(T.CRATE, 62, 2);
  k.ruin(65, 7, 8);
  k.solid(T.SLAB, 67, 4, 4, 1);
  k.gap(74, 2);
  k.deadLamp(78);
  k.ruin(80, 6, 5);
  k.exitSteps();

  k.debris([6, 12, 16, 24, 31, 37, 44, 53, 60, 69, 77, 83]);

  k.insects(24, 5, 3);
  k.bear(36);
  k.insects(48, 7, 4);                 // over the booth
  k.bear(63);
  k.insects(70, 6, 3);
  k.bear(82);
  return k.lv;
}

// Cisguard: a walled prison under a shattered dome. PLACEHOLDER: the layout is
// invented and it borrows Saigon's tiles and enemies. In the campaign it was
// guarded by silver crystal robots (chapter 2 notes).
export function buildCisguard() {
  const k = streetKit('CISGUARD', 112, 9103);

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
  const k = streetKit('AMBUSH', W, 5120 + street);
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
  ruin1: () => buildRuin(0, 7741),
  ruin2: () => buildRuin(1, 4410),
  ruin3: () => buildRuin(1, 1029),
  ruin4: () => buildRuin(0, 6203),
  road: buildRoadNorth,
  cisguard: buildCisguard,
};
