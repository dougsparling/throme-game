// Tile maps. Two layers: `bg` is decoration, `fg` is what the player collides with.
// Tile ids match the column order in tools/gen_assets.py (id = column + 1).

import { PLACES, AREA, MAP, CAMP } from './text.js';

export const TILE = 16;
const DEBRIS_VARIANTS = 6; // pieces in assets/debris.png (tools/gen_assets.py, DEBRIS)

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
  // The Molunis concourse
  HALL_FLOOR: 42,
  HALL_BASE: 43,
  HALL_CEILING: 44,
  HALL_LIGHT: 45,
  GLASS: 46,
  MULLION: 47,
  TRANSOM: 48,
  HALL_WALL: 49,
  POSTER_ASCENT_TOP: 50,
  POSTER_ASCENT_BOTTOM: 51,
  POSTER_FLEET_TOP: 52,
  POSTER_FLEET_BOTTOM: 53,
  BANNER_TOP: 54,
  BANNER_BOTTOM: 55,
  HALL_SIGN_LEFT: 56,
  HALL_SIGN_RIGHT: 57,
  HALL_BLOCK: 58,
  GLASS_LEDGE: 59,
  BENCH: 60,
  SHUTTER: 61,
  PANEL: 62,
  // The surface of Molunis
  RED_SAND: 63,
  RED_SAND_DEEP: 64,
  RED_ROCK: 65,
  STRUT: 66,
  // The laboratory on Molunis
  LAB_WALL: 67,
  VAT_TOP: 68,
  VAT_BOTTOM: 69,
  VAT_BROKEN_TOP: 70,
  VAT_BROKEN_BOTTOM: 71,
  LAB_TABLE: 72,
  LAB_SHELF: 73,
  // Cisguard, the Scapers' facility
  FAC_WALL: 74,
  FAC_FLOOR: 75,
  FAC_BASE: 76,
  FAC_CEILING: 77,
  FAC_BLOCK: 78,
  SCREEN_ON: 79,      // the game flickers this to SCREEN_STATIC now and then (main.js, drawLayer)
  SCREEN_STATIC: 80,
  SCREEN_DEAD: 81,
  GLASS_BROKEN: 82,
  SHARDS: 83,
  CABLE_HANG: 84,
  CABLE_FLOOR: 85,
  POD_TOP: 86,
  POD_BOTTOM: 87,
  TERMINAL: 88,
  // Planetary defence on Molunis
  SCAFFOLD_DECK: 89,
  SCAFFOLD_POLE: 90,
  TOWER: 91,
  TOWER_TOP: 92,
  PAD: 93,
  BEACON_MAST: 94,    // these two on the tower's roof at the ancient port
  BEACON_LAMP: 95,
  // The Epsilon encampment
  E_TENT: 96,
  E_TENT_LIT: 97,
  E_TENT_PEAK: 98,
  BARS: 99,
  BARS_TOP: 100,
  // Inside the sandworm
  FLESH: 101,
  FLESH_DEEP: 102,
  FLESH_ROOF: 103,
  FLESH_WALL: 104,
  // The tower at the ancient port
  GRATE: 105,
  // Inside the Returners' last ship
  SHIP_WALL: 106,
  SHIP_PANEL: 107,
  SHIP_CONDUIT: 108,
  SHIP_STRIP: 109,
  SHIP_CEILING: 110,
  SHIP_FLOOR: 111,
  SHIP_BASE: 112,
  SHIP_BLOCK: 113,
  // Its bridge, on the way up to Soltaris
  SHIP_DISPLAY: 114,    // the game swaps this for SHIP_DISPLAY_B now and then (main.js, drawLayer)
  SHIP_DISPLAY_B: 115,
  SHIP_CONSOLE: 116,
  SHIP_SEAT: 117,
  SHIP_MEDICAL: 118,      // the bridge's medical station: where the field crystal kit is (buildDeck)
  // The barracks on Molunis
  BK_WALL: 119,
  WAR_BANNER_TOP: 120,
  WAR_BANNER_BOTTOM: 121,
  GUN_RACK_TOP: 122,
  GUN_RACK_BOTTOM: 123,
  BUNK_LEFT: 124,
  BUNK_RIGHT: 125,
  BUNK_OVER: 126,         // a bunk tipped over: cover, one high, or two with BUNK_OVER_TOP on it
  BUNK_OVER_TOP: 127,
  LITTER: 128,
  VIAL_RACK_TOP: 129,     // the crystal rack at the far end, torn open
  VIAL_RACK_BOTTOM: 130,
  BK_HANGER: 131,         // the rods a gun hangs by from the ceiling
  // The greenhouse on Molunis
  GH_FLOOR: 132,
  GH_SOIL: 133,
  PLANTER: 134,           // a raised bed: solid
  OVERGROWTH: 135,
  OVERGROWTH_TOP: 136,
  VINES: 137,
  TRELLIS: 138,           // a walkway: jumped up through and stood on, like the concourse's glass
  FRUIT: 139,
  GARDEN_RACK_TOP: 140,   // the rack of garden tools at the far end, with the vial
  GARDEN_RACK_BOTTOM: 141,
  // Inside Soltaris
  SOL_WALL: 142,
  SOL_RIB: 143,
  SOL_PIPES: 144,
  SOL_LIGHT: 145,
  SOL_CEILING: 146,
  SOL_FLOOR: 147,
  SOL_BASE: 148,
  SOL_BLOCK: 149,
  SOL_PLATFORM: 150,      // a platform round Genesis: jumped up through and stood on
  SOL_VEIN: 151,
  SOL_CONSOLE: 152,       // an override
  LADDER: 153,            // up to the roof of the tower at the port, on its wall
  LADDER_TOP: 154,        // and the end of it, out of the hatch on the roof
  // The offices inside Soltaris (buildOffice)
  OF_DESK: 155,           // the left half of a desk, and the right: solid
  OF_DESK_R: 156,
  OF_MONITOR: 157,        // on a desk, lit or dead
  OF_MONITOR_DEAD: 158,
  OF_RACK_TOP: 159,       // an equipment rack, two high: solid
  OF_RACK: 160,
  OF_BANK: 161,           // equipment built into the wall, and screens
  OF_BANK_B: 162,
  OF_CLUTTER: 163,        // bits of computer on the floor
  OF_CLUTTER_B: 164,
  OF_DOOR_TOP: 165,       // the door at the far end, shut; two ids on, the same open
  OF_DOOR: 166,
  OF_DOOR_OPEN_TOP: 167,
  OF_DOOR_OPEN: 168,
  // The bow of the Returners' ship, from the bridge (buildDeck): it slopes
  // down to the right, two panes' edges with glass between, space outside
  SHIP_GLASS: 169,        // the outside edge: solid
  SHIP_GLASS_STRUT: 170,  // the same, with a strut across the glass
  SHIP_GLASS_IN: 171,     // the inside edge, the bridge's wall below it
  SHIP_PROW: 172,         // the hull over the glass: solid
  SHIP_PROW_UNDER: 173,   // and under the floor, sloping back
  SHIP_HULL: 174,         // the bridge's roof, one tile thick with space over it: solid
  // A ladder up the side of something with somebody on top (streetKit, ladder):
  // half a tile wide, on the left or the right of its tile, each a rung to stand on
  RUNG_L: 175,
  RUNG_R: 176,
  // What is left of a building that can be stood on (buildStandoff): solid
  HALF_FLOOR: 177, HALF_WALL: 178, HALF_WINDOW: 179,
  // The concourse's banner, on the barracks' wall
  BK_BANNER_TOP: 180, BK_BANNER_BOTTOM: 181,
  // The trains in the Saigon subway (streetKit, trainCar), and the track they stand on: background, but for the roofs, which are stood on
  FAR_TRACK: 182,
  CAR_ROOF: 183,          // these three, the side and the panel each: the middle, then the left end, then the right
  CAR_SIDE: 186,
  CAR_WINDOW: 189, CAR_BROKEN_A: 190, CAR_BROKEN_B: 191,
  CAR_PANEL: 192,
  CAR_DOOR: 195, CAR_DOOR_LOW: 196,
  CAR_UNDER: 197, CAR_WHEEL: 198, CAR_COUPLER: 199,
};

const SOLID = new Set([
  T.STREET, T.GROUND, T.SLAB, T.CRATE, T.SAND, T.SAND_DEEP, T.CANOPY,
  T.ROOF, T.ROOF_LAMP, T.EARTH, T.TRACK, T.SEATS,
  T.DIRT, T.DIRT_DEEP, T.CRATER, T.ROCK, T.STATION_ROOF,
  T.HALL_FLOOR, T.HALL_BASE, T.HALL_CEILING, T.HALL_LIGHT, T.HALL_BLOCK, T.BENCH,
  T.RED_SAND, T.RED_SAND_DEEP, T.RED_ROCK,
  T.LAB_TABLE,
  T.FAC_FLOOR, T.FAC_BASE, T.FAC_CEILING, T.FAC_BLOCK,
  T.SCAFFOLD_DECK, T.TOWER_TOP, T.PAD,
  T.FLESH, T.FLESH_DEEP, T.FLESH_ROOF, T.FLESH_WALL,
  T.SHIP_CEILING, T.SHIP_FLOOR, T.SHIP_BASE, T.SHIP_BLOCK,
  T.SHIP_GLASS, T.SHIP_GLASS_STRUT, T.SHIP_PROW, T.SHIP_PROW_UNDER, T.SHIP_HULL,
  T.BUNK_OVER, T.BUNK_OVER_TOP,
  T.GH_FLOOR, T.GH_SOIL, T.PLANTER,
  T.SOL_CEILING, T.SOL_FLOOR, T.SOL_BASE, T.SOL_BLOCK,
  T.OF_DESK, T.OF_DESK_R, T.OF_RACK_TOP, T.OF_RACK,
  T.HALF_FLOOR, T.HALF_WALL, T.HALF_WINDOW,
]);

// What can be jumped up through from below and stood on: the gratings in the
// tower's floors (buildTower), the greenhouse's trellises, the platforms
// round Genesis, a ladder's rungs, the trains in the Saigon subway, and the concourse's glass walkways, which
// are drawn less than half a tile thick (Doug, 2026-12-20: they were solid, so
// drones caught on the empty part under the glass). Nothing collides with
// them from the side or from underneath, but for shots with a grating
// (solidAt); whatever comes down on one from above lands on it, and down and
// jump drops through.
const ONE_WAY = new Set([T.GRATE, T.GLASS_LEDGE, T.TRELLIS, T.SOL_PLATFORM, T.RUNG_L, T.RUNG_R, T.CAR_ROOF, T.CAR_ROOF + 1, T.CAR_ROOF + 2]);
const RUNGS = new Set([T.RUNG_L, T.RUNG_R]);

// What stands behind an area that somebody could climb: the fronts of ruined
// buildings and the camp's pavilions. Protomac blades do (world.js, SCALE).
const CLIMBABLE = new Set([
  T.WALL, T.WINDOW, T.BROKEN_A, T.BROKEN_B, T.CRACKED, T.GIRDER,
  T.TENT, T.TENT_DOOR, T.TENT_DARK,
]);

// Small deterministic generator, so a level looks the same on every load.
export function makeRng(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

class Level {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.fg = new Uint8Array(width * height);
    this.bg = new Uint8Array(width * height);
    this.spawn = { x: 2 * TILE, y: 0 };
    this.debrisSpots = []; // where loose debris starts: { x, y, variant } in pixels
    this.cellSpots = [];   // loose power cells behind laser walls: { x, y, wall } (world.js, updateCells)
    this.hunterSpots = []; // Protomac hunters: { x, y, facing, cover } in pixels
    this.sprung = false;   // an ambush: everyone in it comes for the party at once (world.js, springAmbush)
    this.name = '';
    this.backdrop = 'saigon'; // what is behind the level (backdrop.js, drawLevelBackdrop)
    this.lights = [];         // lit lanterns, for their glow: { x, y } in pixels
    this.npcs = [];           // people standing about: { who, x, y } with y at their feet
    this.kind = 'area';       // 'area' (cleared by reaching the far end), 'ruin', 'ambush', or one with rules of its own (main.js)
    this.mustKillAll = false; // the far end only clears the area once every enemy is dead
    this.beastSpots = [];     // every enemy but the hunters: { kind, x, y, pack, swarm }, and what else its kind needs; y is its feet, or where an insect or a drone hovers
    this.cacheSpot = null;    // a crystal cache: { x, y, vials }
    this.exitX = (width - 2) * TILE; // walking past this clears the area
    this.exitUnmarked = false;       // no EXIT over it: it is somebody to walk up to
    this.exitLeftX = null;           // if set, walking back past this is a way out too. From a ruin or an ambush it is the same as the far end; from an area it is only leaving, with nothing cleared (Saigon)
    // A way down into the next stage of the same area: dropping into this
    // stretch, { x0, x1 } in pixels, goes on to `next` (an id in AREAS)
    // instead of falling to death. The area is cleared at the end of the last stage.
    this.drop = null;
    this.next = null;
    this.banner = null;      // shown briefly on arrival
    this.beams = [];         // starlight falling through a broken roof: { x, w } in pixels
    // Things in the backdrop that the game draws itself (main.js), by where
    // they stand in the level, in pixels. `forge`: { roomX, x }, the room
    // the Forge is in from roomX to the far end, and the middle of the
    // Forge. `gate`: { x }, the middle of the gate the party came in by.
    this.forge = null;
    this.gate = null;
    this.pen = null;         // the stretch Returner soldiers keep to, { x0, x1 } in pixels: see buildRaid
    this.batteries = [];     // great guns standing in the background, { x, y } the ground under their left edge: see buildSpaceport
    this.stream = null;      // enemies that keep coming, { every, max, until }: drones (see buildSpaceport), or with `kind` and `floor` soldiers (padKit) or builders (buildOverride)
    this.music = null;       // the theme to play here (music.js); null for the area theme. Molunis's areas: 'molunisArea'
    // Someone to find, who joins the party: { who, x, y, needsClear, phased }
    // with x the left of their sprite and y their feet. `needsClear`: every
    // Protomac here has to be dead first. `phased`: they are half inside the
    // wall to their right.
    // `companion: 'squishy'` stands Squishy beside them. `near`: how many
    // pixels short of them is close enough (touching them, without it).
    // `ends`: the party leaves with them there and then, with no walking out.
    this.rescue = null;
    // A terminal, { x, y } with x its left and y the floor under it. Touching
    // it shows its pages (text.js, TERMINALS, by area) and clears the area.
    this.terminal = null;
    // Too dark to see but for what is lit (backdrop.js, drawDark): whoever is
    // on screen, a little way round them, and `lamps`: { x, y, r, faulty } in pixels.
    this.dark = false;
    this.lamps = [];
    this.farDoor = null;     // the tile of the door at the far end of an office on Soltaris, shut until its cabinet is over: see buildOffice
    this.den = null;         // FREE's room, in the buried lab: see buildMallocLab
    this.emptied = null;     // a ruin with someone in it: the line shown on the map once they are out (default: the ruin's)
    // The sides of buildings closing off each end, where a level has no way
    // out: everything left of tile `wallLeft` and from `wallRight` on is
    // solid, whatever tiles are drawn there (see buildStandoff).
    this.wallLeft = 0;
    this.wallRight = width;
    this.lastKneels = false; // the last of the Epsilon here does not die: he falls to his knees (world.js, main.js)
    // Walls that something in the level holds up, and that go when it is
    // destroyed (world.js, PORT): { x0, x1, y0, y1 } in tiles, inclusive,
    // `on` while it stands. A `laser` wall stops bodies but lets shots and
    // thrown debris through, so whatever powers it can be hit from this side.
    this.walls = [];
    this.conduits = []; // pipework that blows up if anyone comes too near: { x, top, bottom, bulbs }, in pixels, `bulbs` the heights of the two that burst (world.js, CONDUIT)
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
  // With `shot`, what a shot or a thrown piece of debris hits: a laser wall
  // (see `walls`) does not stop it, and the tower's grating does, though
  // the party jumps up through it (Doug, 2026-12-20: Michael was picking
  // off a floor from the one below).
  solidAt(tx, ty, shot = false) {
    if (tx < this.wallLeft || tx >= this.wallRight) return true;
    const id = this.get(this.fg, tx, ty);
    if (SOLID.has(id) || (shot && id === T.GRATE)) return true;
    for (const w of this.walls) {
      if (w.on && !(shot && w.laser) && tx >= w.x0 && tx <= w.x1 && ty >= w.y0 && ty <= w.y1) return true;
    }
    return false;
  }

  // Whether this tile is stood on from above and nothing else (a grating, a trellis).
  oneWayAt(tx, ty) { return ONE_WAY.has(this.get(this.fg, tx, ty)); }

  // Whether the pixels from `x` to `x + w` are over what there is to stand on
  // of the one-way tile at (tx, ty): all of it, or half for a ladder's rung.
  oneWayUnder(tx, ty, x, w) {
    const id = this.get(this.fg, tx, ty);
    if (!ONE_WAY.has(id)) return false;
    const from = tx * TILE + (id === T.RUNG_R ? TILE / 2 : 0), to = (tx + 1) * TILE - (id === T.RUNG_L ? TILE / 2 : 0);
    return x < to && x + w > from;
  }

  // Whether there is something behind this tile to climb.
  climbableAt(tx, ty) { return CLIMBABLE.has(this.get(this.bg, tx, ty)); }

  // A wall from `walls` as a rectangle in pixels.
  wallRect(w) {
    return { x: w.x0 * TILE, y: w.y0 * TILE, w: (w.x1 - w.x0 + 1) * TILE, h: (w.y1 - w.y0 + 1) * TILE };
  }

  // Coming down from `from` (the bottom of something, in pixels) to `to`,
  // across the columns `x` to `x + w`: the row of a grating whose top it
  // crossed, or -1. Only what was above the top beforehand lands on it.
  landsOnGrate(x, w, from, to) {
    const ty = Math.floor((Math.ceil(to) - 1) / TILE);
    if (from > ty * TILE + 0.01) return -1;
    const x0 = Math.floor(x / TILE), x1 = Math.floor((Math.ceil(x + w) - 1) / TILE);
    for (let tx = x0; tx <= x1; tx++) if (this.oneWayUnder(tx, ty, x, w)) return ty;
    return -1;
  }

  // Whether something standing with its feet at `feet`, across `x` to
  // `x + w`, stands on a grating and nothing else: so it can drop through.
  standsOnGrate(x, w, feet) {
    const ty = Math.round(feet / TILE);
    if (Math.abs(feet - ty * TILE) > 0.5) return false;
    const x0 = Math.floor(x / TILE), x1 = Math.floor((Math.ceil(x + w) - 1) / TILE);
    let grate = false;
    for (let tx = x0; tx <= x1; tx++) {
      if (this.solidAt(tx, ty)) return false;
      if (this.oneWayUnder(tx, ty, x, w)) grate = true;
    }
    return grate;
  }

  // True if the pixel rectangle overlaps any solid tile. `shot`: see solidAt.
  rectHitsSolid(x, y, w, h, shot = false) {
    const x0 = Math.floor(x / TILE), x1 = Math.floor((Math.ceil(x + w) - 1) / TILE);
    const y0 = Math.floor(y / TILE), y1 = Math.floor((Math.ceil(y + h) - 1) / TILE);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) if (this.solidAt(tx, ty, shot)) return true;
    }
    return false;
  }
}

// The pieces a ruined street is built from. Every area but the tower is one
// of these with a different layout. Built in code for now; this should move
// to a real map format.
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
    const under = (ty) => lv.solidAt(tx, ty) || (ONE_WAY.has(lv.get(lv.fg, tx, ty)) && !RUNGS.has(lv.get(lv.fg, tx, ty))); // a walkway holds debris too, but a ladder is nobody's place
    let ty = 0;
    while (ty < H && under(ty)) ty++;
    while (ty < H && !under(ty)) ty++;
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

    // A car of a train left standing on the subway's far track, its left end
    // at tile `x`. It is background, but its roof is a platform, jumped up
    // through and dropped through, with a ladder up to it at each end (Doug,
    // 2026-12-31). `plan` is a letter to a tile:
    // `w` a window, `b` a broken one, `r` a broken one with a giant rat behind
    // it, `d` doors, and anything else a plain piece of its side. The rats of
    // a car are one pack: when one hears the party they start to come out, and
    // once the party is past the `middle` all of them do (world.js, RATS).
    trainCar(x, plan) {
      const TOP = FLOOR - 4, last = plan.length - 1, pack = `car${x}`;
      for (let i = 0; i <= last; i++) {
        const at = x + i, end = i === 0 ? 1 : i === last ? 2 : 0; // which of three: the middle, the left end, the right
        const put = (row, id) => lv.set(lv.bg, at, TOP + row, id);
        lv.set(lv.fg, at, TOP, T.CAR_ROOF + end);
        put(1, { w: T.CAR_WINDOW, b: T.CAR_BROKEN_A, r: i % 2 ? T.CAR_BROKEN_A : T.CAR_BROKEN_B, d: T.CAR_DOOR }[plan[i]] || T.CAR_SIDE + end);
        put(2, plan[i] === 'd' ? T.CAR_DOOR_LOW : T.CAR_PANEL + end);
        put(3, [1, 2, last - 2, last - 1].includes(i) ? T.CAR_WHEEL : T.CAR_UNDER);
        if (plan[i] === 'r') lv.beastSpots.push({ kind: 'rat', x: at * TILE + 2, y: (TOP + 1) * TILE + 13, pack, inside: true, middle: (x + plan.length / 2) * TILE });
      }
      this.ladder(x, 4, -1);
      this.ladder(x + last, 4, 1);
    },

    // `count` shamblers standing about on the floor round tile `tx`. They
    // are a group: when one of them notices the party or is hurt, they all come.
    shamblers(tx, count) {
      const swarm = `shamblers${tx}`;
      for (let i = 0; i < count; i++) {
        lv.beastSpots.push({ kind: 'shambler', x: tx * TILE + i * 22, y: FLOOR * TILE, swarm });
      }
    },

    // `count` insects hanging in the air `up` tiles above the street, round tile `tx`.
    // One swarm: each notices the party for itself, but hurting one brings them all.
    insects(tx, up, count) {
      const swarm = `insects${tx}`;
      for (let i = 0; i < count; i++) {
        lv.beastSpots.push({ kind: 'insect', x: tx * TILE + (i - count / 2) * 10, y: (FLOOR - up) * TILE + (i % 2) * 8, swarm });
      }
    },

    // A swarm of `count` security drones hanging `up` tiles above the floor
    // round tile `tx`. One pack: they all come at once.
    drones(tx, up, count) {
      const pack = `drones${tx}`;
      for (let i = 0; i < count; i++) {
        lv.beastSpots.push({ kind: 'drone', x: tx * TILE + (i - count / 2) * 14, y: (FLOOR - up) * TILE + (i % 3) * 10, pack });
      }
    },

    // A crystal cache on the ground at tile `tx`, holding three to five vials.
    cache(tx) {
      lv.cacheSpot = { x: tx * TILE + 2, y: top(tx) * TILE - 10, vials: 3 + Math.floor(rand() * 3) };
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

    // A ladder in the column `x`, up to something whose top row is `up` tiles
    // above the street: a stack of platforms half a tile wide, one to a tile,
    // against its `side` of the column (-1 left, 1 right). They are jumped up
    // through and dropped through. `from` is the lowest. It is the way up for
    // a party with nobody who can shoot, to every roof with a sniper on it
    // that cannot be got to otherwise (Doug, 2026-12-26).
    ladder(x, up, side, from = 1) {
      for (let i = from; i < up; i++) lv.set(lv.fg, x, FLOOR - i, side < 0 ? T.RUNG_L : T.RUNG_R);
    },

    // Loose debris for Jasper to throw: scrap metal. Each piece sits on
    // whatever is highest in its column, so some end up on ledges.
    debris(columns) {
      for (const [i, tx] of columns.entries()) {
        lv.debrisSpots.push({ x: tx * TILE + 4, y: top(tx) * TILE - 8, variant: i % DEBRIS_VARIANTS });
      }
    },

    // A Protomac hunter, prone on whatever is highest in the column and
    // watching the way the party comes from, behind a barricade with `cover`.
    // `facing` is which way they start out looking (and which side the
    // barricade goes): -1 left, 1 right.
    hunter(tx, cover, facing = -1) {
      lv.hunterSpots.push({ x: tx * TILE, y: top(tx) * TILE - 10, facing, cover });
    },

    // A Protomac blade (world.js, PROTOMAC), standing on whatever is highest
    // in the column. He comes for the party once he sees it. Where the
    // Protomac hold a place, about half are blades on the ground and the
    // rest snipers, on the high ground where there is any (Doug, 2026-12-20).
    blade(tx) {
      lv.beastSpots.push({ kind: 'blade', x: tx * TILE + 3, y: top(tx) * TILE });
    },

    // An Epsilon tent: red cloth `h` tiles high under a sloping top, `w`
    // tiles wide, with crystal light showing through a seam here and there.
    // Decoration: nothing stands on cloth.
    redTent(x, w, h) {
      for (let i = 0; i < w; i++) {
        for (let up = 1; up <= h; up++) lv.set(lv.bg, x + i, FLOOR - up, rand() < 0.15 ? T.E_TENT_LIT : T.E_TENT);
        lv.set(lv.bg, x + i, FLOOR - h - 1, T.E_TENT_PEAK);
      }
    },

    // A plant thing from the greenhouse (world.js, WHIP), on whatever is
    // highest in the column. Each notices the party for itself.
    creeper(tx) {
      lv.beastSpots.push({ kind: 'creeper', x: tx * TILE + 2, y: top(tx) * TILE });
    },

    // One of the Epsilon standing on the floor at tile `tx`: 'carrier' or 'scout'.
    // They are one pack: when one goes for the party, they all do.
    epsilon(kind, tx) {
      lv.beastSpots.push({ kind, x: tx * TILE + 3, y: FLOOR * TILE, pack: 'epsilon' });
    },
  };
}

// The Regan camp, in the Sodam Desert: a trading camp of white and grey
// plastic pavilions ringed by blue-white lanterns (chapter 1 notes). The
// opening area. Protomac raiders have dug in among the tents (the areas doc
// has "Protomac ambushers dug into the sand"); the old woman with the lost
// pages waits by her dark tent at the far end. Flat ground and no pits: this
// is where the game is learned. The layout is invented.
function buildReganCamp() {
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
  k.ladder(26, 5, 1);                  // up to the sniper
  k.pavilion(27, 7, 4);
  k.solid(T.CRATE, 35, 1);
  k.lantern(37);
  k.pavilion(43, 5, 3);
  k.stall(49);
  k.lantern(51);
  k.solid(T.CRATE, 56, 1);
  k.solid(T.CRATE, 57, 2, 1, 2);
  k.ladder(57, 5, 1, 3);               // on from the crates
  k.pavilion(58, 7, 4);
  k.lantern(66);
  k.lantern(71);
  k.pavilion(72, 6, 3, true);          // the old woman's tent
  k.npc('woman', 75);
  // The way out is her tent, once the raiders are dead: walking into it is
  // going to her, and no sign says so (Doug, 2026-12-20). There is no far end.
  k.lv.exitX = Infinity;
  k.lv.exitRect = { x0: 72 * TILE, x1: 78 * TILE, y0: (k.FLOOR - 4) * TILE, y1: k.FLOOR * TILE, unmarked: true };

  k.debris([4, 12, 18, 24, 34, 38, 46, 52, 60, 67]);

  k.blade(20);
  k.hunter(30, false);                 // up on a canopy
  k.blade(40);
  k.blade(54);
  k.hunter(61, false);
  k.hunter(69, true);
  return k.lv;
}

// Saigon outskirts: a street on the edge of a dead high-tech city. Shells of
// panelled buildings with their tops crumbled away, exposed girders, dead
// street lamps, looted supply containers. Nothing here has power.
function buildSaigonStreet() {
  const k = streetKit(PLACES.saigon, 96, 2350);
  k.lv.landmark = 'cube'; // the cube that holds the gate, in the backdrop from half way along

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
  k.ladder(53, 3, 1);                  // and from this one it is a jump to each of the next two (Doug, 2026-12-26)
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
  // The way the party came in is a way back out: nothing keeps it here.
  k.lv.spawn = { x: 4 * TILE, y: (k.FLOOR - 3) * TILE };
  k.lv.exitLeftX = 2 * TILE;

  k.debris([6, 9, 11, 15, 18, 26, 40, 45, 55, 61, 66, 78, 83]);

  k.blade(31);           // on the street before the first pit
  k.hunter(27, false);   // up on the hanging floor, with a view down the street
  k.blade(51);
  k.hunter(60, false);   // on a high ledge
  k.blade(71);
  k.hunter(86, true);    // guarding the way down
  return k.lv;
}

// Under Saigon: the subway, reached by dropping down the stairwell at the
// end of the street. A long tunnel of crumbling white stone with dead lights
// in its roof (chapter 5 notes) and two tracks: the party walks along the
// near one, and trains stand abandoned on the far one, their windows broken.
// Giant rats live in them, and come out of the windows (world.js, RATS). The
// trains are Doug's (2026-12-31), in place of a low bare tunnel with packs of rats
// loose in it. Starlight comes down where the roof has fallen in. The rats
// are invented for the game; the notes have beetles swarming out of the walls
// instead. The layout is invented too. Reaching the far end, where the roof
// is open, clears Saigon. There is no going back up the stairwell.
function buildSaigonSubway() {
  const W = 180;
  const k = streetKit(PLACES.subway, W, 4471, [T.TRACK, T.GROUND]);
  const lv = k.lv;
  lv.backdrop = 'subway';
  lv.banner = AREA.subwayBanner;
  const ROOF = 5; // the row the roof hangs from: high enough to stand on the trains, and too low for Jasper to fly over what is on them

  // The roof: earth from the top of the map down to it, then the tunnel wall
  // and the far track. There is a dead light in every seventh roof tile.
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < ROOF; y++) lv.set(lv.fg, x, y, T.EARTH);
    lv.set(lv.fg, x, ROOF, x % 7 === 3 ? T.ROOF_LAMP : T.ROOF);
    for (let y = ROOF + 1; y < k.FLOOR; y++) lv.set(lv.bg, x, y, y === k.FLOOR - 1 ? T.FAR_TRACK : T.TUNNEL);
  }
  // A hole all the way up. With `light`, starlight falls through it.
  const open = (x, w, light = true) => {
    for (let i = x; i < x + w; i++) for (let y = 0; y <= ROOF; y++) lv.set(lv.fg, i, y, T.EMPTY);
    if (light) lv.beams.push({ x: x * TILE, w: w * TILE });
  };
  open(3, 2, false);   // the stairwell the party dropped down
  for (const [x, w] of [[25, 2], [46, 3], [80, 2], [101, 3], [151, 3]]) open(x, w); // fallen in, between the trains
  open(W - 4, 4);      // the way back up to the street

  // Seating torn out of the trains, heaped up where there is none.
  k.solid(T.SEATS, 44, 1);
  k.solid(T.SEATS, 83, 1, 2, 1);
  k.solid(T.SEATS, 120, 1);
  k.solid(T.SEATS, 149, 1);

  k.debris([6, 14, 23, 28, 36, 43, 49, 57, 67, 74, 79, 90, 99, 104, 112, 122, 130, 141, 148, 154, 163, 172]); // before the trains, or it would be on top of them

  // The trains, with room between them, and more rats the deeper in. Some have
  // nobody in them, and windows broken all the same (Doug, 2026-12-31).
  k.trainCar(10, '-wrdwbwdwrw-');
  k.trainCar(30, '-wbdwwbdbww-');  // empty
  k.trainCar(51, '-rwdbrwdbwr-');
  lv.set(lv.bg, 63, k.FLOOR - 1, T.CAR_COUPLER);
  k.trainCar(64, '-bwdbbwdwwb-');  // empty
  k.trainCar(86, '-brdwrbdrww-');
  k.trainCar(106, '-wwdbwbdbbw-'); // empty
  k.trainCar(124, '-wrdrwbdrbr-');
  lv.set(lv.bg, 136, k.FLOOR - 1, T.CAR_COUPLER);
  k.trainCar(137, '-rbdwrwdr-');
  k.trainCar(157, '-wrdbrwdbrw-');

  // Under the stairwell. There is no way back up it: the only way out of the
  // subway is its far end (Doug, 2026-11-22).
  lv.spawn = { x: 3 * TILE + 11, y: 0 };
  lv.exitLeftX = null;
  return lv;
}

// The Molunis concourse, on the far side of the gate: the first area on
// Molunis. Not a ruin. A terminal kept spotless for a thousand years: white
// stone, an outer wall of glass from floor to ceiling with the red land and
// the flashing sky beyond it, light strips still burning, posters and
// banners in writing nobody can read. The party comes in by the gate at the
// near end and fights along the hall through swarms of security drones to
// the room at the far end where the Forge stands.
//
// From the chapter 3 notes: the long room with the window as long and tall
// as it is, the closed gates with their plated shutters and crystal panels,
// the banners with the red-bordered yellow circle, the posters, the metal
// furniture, the golden archway, and the tall grey featureless room with
// the Forge in it and a massive gate to its right. The drones are from the
// notes too (they come out of the Forge). Posters of ships climbing to the
// stars are invented, and so are the layout, the glass walkways, and
// leaving the park out.
function buildConcourseHall() {
  const W = 124;
  const k = streetKit(PLACES.concourse, W, 9127, [T.HALL_FLOOR, T.HALL_BASE]);
  const lv = k.lv;
  lv.backdrop = 'concourse';
  lv.music = 'molunisArea';
  const FORGE_ROOM = W - 22;        // the tile the Forge's room starts at
  const ALCOVE = 4;                 // the gate's alcove at the near end
  const CEILING = 1;                // the row the hall's ceiling is on

  // The ceiling: two rows of stone, a light strip in every third panel. The
  // Forge's room is a row taller.
  for (let x = 0; x < W; x++) {
    lv.set(lv.fg, x, 0, T.HALL_CEILING);
    if (x < FORGE_ROOM) lv.set(lv.fg, x, CEILING, x % 3 === 1 ? T.HALL_LIGHT : T.HALL_CEILING);
  }

  // The outer wall, in bays of eight tiles between white uprights. Most
  // bays are glass with a rail across; every third is white wall with
  // posters on it. The gate's alcove and the Forge's room are left bare:
  // the game draws those walls itself.
  const BAY = 8;
  for (let x = ALCOVE; x < FORGE_ROOM; x++) {
    const bay = Math.floor((x - ALCOVE) / BAY), inBay = (x - ALCOVE) % BAY;
    const walled = bay % 3 === 2;
    for (let y = CEILING + 1; y < k.FLOOR; y++) {
      let id = walled ? T.HALL_WALL : y === 5 ? T.TRANSOM : T.GLASS;
      if (inBay === 0) id = walled ? T.HALL_WALL : T.MULLION;
      lv.set(lv.bg, x, y, id);
    }
    if (walled && (inBay === 2 || inBay === 5)) {
      const fleet = (bay + inBay) % 2 === 0;
      lv.set(lv.bg, x, 7, fleet ? T.POSTER_FLEET_TOP : T.POSTER_ASCENT_TOP);
      lv.set(lv.bg, x, 8, fleet ? T.POSTER_FLEET_BOTTOM : T.POSTER_ASCENT_BOTTOM);
    }
  }
  // A banner hanging in front of the glass, and a sign hung from the ceiling.
  const banner = (x) => { lv.set(lv.bg, x, 2, T.BANNER_TOP); lv.set(lv.bg, x, 3, T.BANNER_BOTTOM); };
  const sign = (x) => { lv.set(lv.bg, x, 2, T.HALL_SIGN_LEFT); lv.set(lv.bg, x + 1, 2, T.HALL_SIGN_RIGHT); };
  // One of the closed gates, three tiles wide and four high, with its panel.
  const shutter = (x) => {
    for (let i = 0; i < 3; i++) for (let up = 1; up <= 4; up++) lv.set(lv.bg, x + i, k.FLOOR - up, T.SHUTTER);
    lv.set(lv.bg, x + 3, k.FLOOR - 2, T.PANEL);
  };
  for (const x of [7, 15, 31, 39, 55, 63, 79, 87]) banner(x);
  for (const x of [10, 34, 58, 82]) sign(x);
  for (const x of [21, 45, 69, 93]) shutter(x);   // the four closed gates, one in each walled bay

  // Furniture, plinths and glass walkways: cover from the drones, and a way
  // up to them for anyone who cannot fly.
  k.solid(T.BENCH, 9, 1, 2, 1);
  k.solid(T.GLASS_LEDGE, 13, 4, 4, 1);
  k.solid(T.HALL_BLOCK, 18, 1);
  k.solid(T.HALL_BLOCK, 19, 2, 1, 2);

  k.solid(T.BENCH, 27, 1, 2, 1);
  k.solid(T.GLASS_LEDGE, 30, 3, 3, 1);
  k.solid(T.GLASS_LEDGE, 35, 5, 4, 1);
  k.solid(T.HALL_BLOCK, 41, 1, 2, 1);

  k.solid(T.HALL_BLOCK, 49, 1);
  k.solid(T.HALL_BLOCK, 50, 2, 1, 2);
  k.solid(T.HALL_BLOCK, 51, 3, 1, 3);
  k.solid(T.GLASS_LEDGE, 52, 3, 5, 1);
  k.solid(T.BENCH, 60, 1, 2, 1);

  k.solid(T.GLASS_LEDGE, 66, 4, 3, 1);
  k.solid(T.HALL_BLOCK, 72, 1, 2, 1);
  k.solid(T.GLASS_LEDGE, 76, 3, 4, 1);
  k.solid(T.GLASS_LEDGE, 82, 5, 3, 1);
  k.solid(T.BENCH, 88, 1, 2, 1);
  k.solid(T.HALL_BLOCK, 96, 1);
  k.solid(T.HALL_BLOCK, 97, 2, 1, 2);

  // Loose metal for Jasper: fittings and tools the staff left lying.
  k.debris([6, 11, 17, 24, 29, 37, 43, 48, 57, 62, 68, 74, 81, 90, 95, 100, 106, 112]);

  // The drones: a swarm in each stretch, bigger the nearer the Forge, and
  // the last of them in its room.
  k.drones(16, 6, 3);
  k.drones(30, 7, 3);
  k.drones(44, 6, 4);
  k.drones(58, 7, 4);
  k.drones(72, 6, 4);
  k.drones(86, 7, 5);
  k.drones(FORGE_ROOM + 9, 8, 5);

  lv.gate = { x: 2 * TILE };
  lv.forge = { roomX: FORGE_ROOM * TILE, x: (FORGE_ROOM + 11) * TILE };
  lv.spawn = { x: 1 * TILE + 3, y: (k.FLOOR - 3) * TILE };
  return lv;
}

// Generic ruins: optional places off the main path, with no story. A cache of
// crystal sits toward the far end, well short of the way out, and animals
// live in between: bears on the ground, insects in the air. The near end is
// always a way out, so the party can turn back; the far end is one once the
// cache is open. Invented for the game; see docs/design/throme.md, "Ruins".
//
// There are two layouts. Each builds its ground and says where its animals
// and its cache go.
const RUIN_LAYOUTS = [
  // A long street broken by four pits.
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
function buildRuin(layout, seed) {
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
// invented for the game; the characters are from the campaign's second party.

// Malloc, found half phased into a wall and stuck there. Animals in the
// ruin, as in the others.
function buildMallocRuin() {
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

// Judas, pinned down inside a warehouse by Protomac dug in around it. He
// can only be got out once they are all dead.
function buildJudasRuin() {
  const k = streetKit(PLACES.ruins, 64, 9902);
  const lv = k.lv;
  lv.kind = 'ruin';
  k.ruin(2, 6, 5);
  k.deadLamp(10);
  k.solid(T.CRATE, 14, 1, 2, 1);
  k.ruin(18, 7, 7);
  k.solid(T.SLAB, 20, 4, 4, 1);
  k.ladder(19, 4, 1);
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
  k.ladder(52, 6, -1);                 // round the back
  k.solid(T.CRATE, 47, 2, 1, 2);       // his cover: he crouches right behind it
  k.solid(T.CRATE, 48, 1);
  k.ruin(55, 7, 6);

  k.debris([6, 12, 17, 25, 32, 38, 44, 57]);
  k.hunter(22, false, 1);              // up on the hanging floor, covering the door
  k.blade(31);
  k.hunter(37, true, 1);
  k.hunter(45, false, -1);             // on the warehouse roof
  k.blade(57);                         // round the back
  lv.rescue = { who: 'judas', x: 49 * TILE, y: k.FLOOR * TILE, needsClear: true, crouched: true };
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
// look and the layout are invented.
function buildRoadNorth() {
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
  lv.cacheSpot = { x: 52 * TILE + 2, y: k.FLOOR * TILE - 10, vials: 4 }; // on the floor inside, under the roof

  crater(57, 3);
  tree(62, 2);
  k.solid(T.ROCK, 66, 1);
  crater(70, 2);
  tree(75, 4);
  crater(79, 3);
  tree(85, 2);
  // A heap of rocks to finish on.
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

// Cisguard: the Scapers' facility, at the end of the road north. A dark,
// ruined, high-tech place: screens that still flicker, windows with the
// glass gone, cables hanging from the ceiling and heaped on the floor. Its
// machines still walk the halls (world.js: toasters, rollers and robots),
// and two ceiling guns still work.
// The last room is the Scapers themselves, thin as sticks, in tanks stacked
// up the walls; the one working terminal there is the only way to speak to
// them, and touching it is what clears the area. There is no way out at the
// far end.
//
// Invented: the look, the three machines, the room of tanks and the
// terminal. From the chapter 2 notes: the Scapers dreaming in pods. The
// notes' Cisguard is a walled prison under a shattered dome guarded by
// silver crystal robots; this replaces that. The layout is invented. No
// pits: none of the machines looks where it is going.
// `after` is Cisguard after the time skip: the same halls with nothing
// lit, the machines gone but for crazed robots and poppers, arcs and jets of fire to be
// timed, and nearly every tank in the last room broken. Invented.
function buildCisguard(after = false) {
  const W = 150;
  const k = streetKit(PLACES.cisguard, W, 9103, [T.FAC_FLOOR, T.FAC_BASE]);
  const lv = k.lv;
  lv.backdrop = 'subway';           // nothing behind it: the walls cover everything
  // Its own theme the first time. After the time skip it is entered from
  // the burning map, and plays that map's fight theme like everything else.
  lv.music = after ? null : 'cisguard';
  const rand = makeRng(5521);
  const CEILING = 1;
  const PODS = W - 26;              // the tile the last room starts at

  for (let x = 0; x < W; x++) {
    lv.set(lv.fg, x, 0, T.FAC_BASE);
    lv.set(lv.fg, x, CEILING, T.FAC_CEILING);
    for (let y = CEILING + 1; y < k.FLOOR; y++) lv.set(lv.bg, x, y, T.FAC_WALL);
  }

  // The halls: banks of screens (some lit, some static, most dead), windows
  // with the glass gone, cables from the ceiling, cables and glass underfoot.
  for (let x = 2; x < PODS - 1; x++) {
    const bank = Math.floor(x / 7);
    if (bank % 3 === 0 && x % 7 >= 1 && x % 7 <= 4) {
      for (const y of [6, 7]) {
        const roll = rand();
        lv.set(lv.bg, x, y, after ? (roll < 0.12 ? T.SCREEN_STATIC : T.SCREEN_DEAD) : roll < 0.3 ? T.SCREEN_ON : roll < 0.45 ? T.SCREEN_STATIC : T.SCREEN_DEAD);
      }
    } else if (bank % 3 === 1 && x % 7 >= 2 && x % 7 <= 4) {
      for (const y of [8, 9]) lv.set(lv.bg, x, y, T.GLASS_BROKEN);
      if (rand() < 0.7) lv.set(lv.bg, x, k.FLOOR - 1, T.SHARDS);
    }
    if (rand() < 0.3) {
      lv.set(lv.bg, x, CEILING + 1, T.CABLE_HANG);
      if (rand() < 0.4) lv.set(lv.bg, x, CEILING + 2, T.CABLE_HANG);
    }
    if (rand() < 0.22 && lv.get(lv.bg, x, k.FLOOR - 1) === T.FAC_WALL) lv.set(lv.bg, x, k.FLOOR - 1, T.CABLE_FLOOR);
  }

  // Dead machines to climb on and get behind. Nothing over two tiles high.
  k.solid(T.FAC_BLOCK, 12, 1, 2, 1);
  k.solid(T.FAC_BLOCK, 22, 2, 1, 2);
  k.solid(T.FAC_BLOCK, 23, 1);
  k.solid(T.FAC_BLOCK, 27, 2, 3, 2);  // a toaster's perch
  k.solid(T.FAC_BLOCK, 33, 1, 3, 1);
  k.solid(T.FAC_BLOCK, 34, 2);
  k.solid(T.FAC_BLOCK, 38, 4, 4, 1);  // a gantry
  k.solid(T.FAC_BLOCK, 47, 2, 2, 2);
  k.solid(T.FAC_BLOCK, 58, 1, 2, 1);
  k.solid(T.FAC_BLOCK, 62, 4, 5, 1);
  k.solid(T.FAC_BLOCK, 71, 1);
  k.solid(T.FAC_BLOCK, 72, 2, 1, 2);
  k.solid(T.FAC_BLOCK, 82, 2, 2, 2);
  k.solid(T.FAC_BLOCK, 88, 4, 4, 1);
  k.solid(T.FAC_BLOCK, 96, 1, 3, 1);
  k.solid(T.FAC_BLOCK, 105, 2, 1, 2);
  k.solid(T.FAC_BLOCK, 106, 1);
  k.solid(T.FAC_BLOCK, 108, 2, 2, 2); // and another
  k.solid(T.FAC_BLOCK, 114, 1, 2, 1);

  k.debris([5, 10, 17, 26, 31, 41, 45, 52, 60, 67, 75, 80, 91, 99, 103, 110, 118]);

  // The machines. Rollers first, then toasters among them, then the robots.
  // A toaster starts `up` tiles off the floor, on top of a dead machine or a
  // gantry: from there its bound clears what is on the floor between it and
  // the party.
  const machine = (kind, tx, up = 0) => lv.beastSpots.push({ kind, x: tx * TILE, y: (k.FLOOR - up) * TILE });
  if (after) {
    // What is left walking: crazed robots, alone and in pairs.
    for (const tx of [18, 36, 43, 51, 60, 61, 70, 77, 84, 92, 99, 102, 110, 116, 120]) machine('crazed', tx);
    // And poppers, up where the toasters were: for whoever would fly over it all.
    for (const [tx, up] of [[28, 2], [47.5, 2], [64, 4], [82.5, 2], [89.5, 4], [108.5, 2]]) machine('popper', tx, up);
    // Arcs across the whole height of the hall, clear of the dead machines,
    // and vents in the floor and the ceiling. A pair of vents a tile apart
    // (floor, then ceiling) goes off together, so the one in the floor
    // cannot be flown over: it has to be timed by everyone.
    const top = (CEILING + 1) * TILE, bottom = k.FLOOR * TILE;
    lv.hazards = [];
    const arc = (tx, phase) => lv.hazards.push({ kind: 'arc', x: tx * TILE + TILE / 2, top, bottom, every: 170, on: 50, warn: 36, phase });
    const jet = (tx, from, phase, pair = null) => lv.hazards.push({ kind: 'jet', from, x: tx * TILE + TILE / 2, top, bottom, reach: (from === 'floor' ? 5 : 6) * TILE, every: 180, on: 64, warn: 30, phase, pair });
    for (const [i, tx] of [20, 31, 53, 68, 86, 101, 121].entries()) arc(tx, i * 47);
    for (const [i, tx] of [9, 25, 44, 56, 74, 79, 93, 103, 111, 117].entries()) {
      jet(tx, 'floor', i * 61);
      if (i % 2 === 0) jet(tx + 1, 'ceiling', i * 61, lv.hazards.at(-1));
    }
    for (const [i, tx] of [15, 49, 65, 97].entries()) jet(tx, 'ceiling', 90 + i * 53);
  } else {
  machine('roller', 16);
  machine('roller', 19);
  machine('toaster', 28, 2);
  machine('roller', 37);
  machine('robot', 43);
  machine('toaster', 47.5, 2);
  machine('roller', 55);
  machine('roller', 57);
  machine('toaster', 64, 4);     // on the gantry
  machine('robot', 69);
  machine('roller', 76);
  machine('toaster', 82.5, 2);
  machine('toaster', 89.5, 4);   // on the gantry
  machine('roller', 92);
  machine('roller', 94);
  machine('robot', 100);
  machine('toaster', 108.5, 2);
  machine('roller', 111);
  machine('robot', 117);
  machine('robot', 120);

  // Two guns that still work, each on a bracket four tiles up, hung from
  // the ceiling by its cables, over a stretch the robots hold: the first
  // robot, and the pair before the last room. The same gun as the
  // planetary defence's towers: the bracket is cover from straight underneath.
  const gun = (tx) => {
    for (let y = CEILING + 1; y < k.FLOOR - 5; y++) lv.set(lv.bg, tx, y, T.CABLE_HANG);
    k.solid(T.FAC_BLOCK, tx, 4);
    lv.beastSpots.push({ kind: 'turret', x: tx * TILE + 2, y: (k.FLOOR - 4) * TILE });
  };
  gun(45);
  gun(119);
  }

  // The last room: tanks from floor to ceiling, in pairs with a strip of
  // wall between, and the terminal in the middle of the floor.
  // Afterwards all but a few are broken: glass gone, nobody in them.
  const TERMINAL = PODS + 13;
  const WHOLE = new Set([`${TERMINAL - 1},8`, `${TERMINAL},4`, `${TERMINAL + 2},6`, `${TERMINAL - 4},6`]);
  for (let x = PODS; x < W - 1; x++) {
    if ((x - PODS) % 3 === 2) continue;
    for (let y = CEILING + 1; y + 1 < k.FLOOR; y += 2) {
      const broken = after && !WHOLE.has(`${x},${y}`);
      lv.set(lv.bg, x, y, broken ? T.GLASS_BROKEN : T.POD_TOP);
      lv.set(lv.bg, x, y + 1, broken ? T.GLASS_BROKEN : T.POD_BOTTOM);
    }
    if (after && rand() < 0.6) lv.set(lv.bg, x, k.FLOOR - 1, T.SHARDS);
  }
  lv.set(lv.bg, TERMINAL, k.FLOOR - 1, T.TERMINAL);
  lv.terminal = { x: TERMINAL * TILE, y: k.FLOOR * TILE };
  if (after) lv.terminalWords = 'cisguardAfter'; // what it says (text.js, TERMINALS), where that is not the area's own
  lv.exitX = lv.pixelWidth + TILE;  // no way out at the far end: the terminal is the way

  return lv;
}

// Caught on the overworld: the party is on foot in the middle of a short
// street with Protomac dug in around it, and can fight out either way. Two
// screens wide, with an exit at each end. Invented for the game.
//
// There are three streets. Each builds its ground and returns the places a
// hunter could be, as [tile x, behind a barricade?, facing]. An ambush picks
// a street and puts three to six Protomac in places chosen at random, up to
// half of them blades, so some ambushes leave one side clear.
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
    k.ladder(7, 3, -1);
    k.ladder(24, 3, 1);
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
    k.ladder(9, 4, 1);
    k.ladder(22, 4, -1);
    k.debris([13, 18, 4, 27]);
    return [
      [6, true, 1], [2, false, 1], [10, false, 1],
      [24, true, -1], [28, false, -1], [20, false, -1],
    ];
  },
];

// Where the party starts in an ambush: the middle of the stretch, on the
// ground, or on top of whatever stands there (one site has rock in the
// middle). Never inside it. A floor overhead is left overhead.
function ambushSpawn(lv, mid = 16) {
  const x = mid * TILE - 5;
  let ty = lv.height - 4; // feet on the ground: two rows of ground, two of character
  while (ty > 0 && (lv.solidAt(mid - 1, ty) || lv.solidAt(mid, ty) || lv.solidAt(mid - 1, ty + 1) || lv.solidAt(mid, ty + 1))) ty--;
  return { x, y: ty * TILE };
}

// Of each Protomac in a bike patrol carrying a vial. A little under what it
// is elsewhere (world.js, CRYSTAL_CHANCE): hunting patrols down for crystal
// paid too well, and everything after got easier for it (Doug, 2026-12-29).
const PATROL_CRYSTAL = 0.25;

// `rand` returns numbers in [0, 1). `street` forces one of the three.
export function buildAmbush(rand = Math.random, street = Math.floor(rand() * AMBUSH_STREETS.length)) {
  const W = 32;
  const k = streetKit(PLACES.ambush, W, 5120 + street);
  k.lv.crystalChance = PATROL_CRYSTAL;
  k.lv.kind = 'ambush';
  k.lv.sprung = true;
  const spots = AMBUSH_STREETS[street](k);

  // Shuffle the places, then fill the first three to six.
  for (let i = spots.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [spots[i], spots[j]] = [spots[j], spots[i]];
  }
  const count = Math.min(spots.length, 3 + Math.floor(rand() * 4));
  // Half of them (rounded down) blades, on the ground (where the barricades
  // go); whoever is up high stays a sniper.
  let blades = Math.floor(count / 2);
  for (const [tx, cover, facing] of spots.slice(0, count)) {
    if (cover && blades > 0) { k.blade(tx); blades--; } else k.hunter(tx, cover, facing);
  }

  k.lv.spawn = ambushSpawn(k.lv);
  k.lv.exitLeftX = 2 * TILE;
  return k.lv;
}

// The Epsilon have run the Orion down on the burning map (overworld.js,
// the skiff). A bowl, with the party at the bottom of it: open street in the
// middle, and to either side what is left of a building, its floors broken
// off in steps, up to a wall that shuts off each end. There is no way out
// and no pit, so nobody (the last of the Epsilon included) can leave by
// falling. The Epsilon start up on the half-buildings and come down off
// them: two carriers from the top, one a side, who close in, and far enough
// off to begin with that one can lift the party on the way (world.js, LOFT);
// and four scouts, who hang back unseen on the floors in between and fire
// down. It ends when the last of them is on his knees, or the party is dead.
// Five Epsilon, two carriers and three scouts, waiting for the party after
// the time skip is from the chapter 5 notes; the bowl is Doug's brief
// (2026-12-26; it was an ambush's street until then), and the layout invented.
function buildStandoff() {
  // Twenty-two tiles of open street: more than a screen, so that there is
  // room to move before either side is on them (Doug, 2026-12-29; it was ten).
  const W = 46, EDGE = 2;
  const k = streetKit(PLACES.standoff, W, 6644);
  const lv = k.lv;
  lv.kind = 'standoff';
  lv.banner = PLACES.standoff;
  lv.lastKneels = true;
  lv.lastTalks = true; // and it is over when somebody goes up to him (main.js, "the last of the Epsilon")
  lv.wallLeft = EDGE;
  lv.wallRight = W - EDGE;

  // The far walls of the buildings, and what stands behind the street.
  k.ruin(2, 3, 12);
  k.ruin(5, 4, 9);
  k.ruin(9, 3, 6);
  k.ruin(15, 5, 4);
  k.ruin(26, 6, 3);
  k.ruin(W - 12, 3, 6);
  k.ruin(W - 9, 4, 9);
  k.ruin(W - 5, 3, 12);
  // The buildings at each end: whole walls, right up off the top of the
  // screen, of the same lit masonry as the floors and not the dark of the
  // ruins behind, so that they are plainly walls, and Judas's to climb
  // (Doug, 2026-12-29: they looked like nothing being there at all).
  for (const x of [0, 1, W - 2, W - 1]) {
    for (let y = 0; y < k.FLOOR; y++) lv.set(lv.fg, x, y, (x + y) % 3 === 0 && y % 2 ? T.HALF_WINDOW : T.HALF_WALL);
  }
  // Their floors, each two tiles above the last, which is as high as Atlas
  // jumps, and as the Epsilon climb or step down: [tile, tiles wide, tiles up].
  for (const [x, w, up] of [[2, 3, 6], [5, 4, 4], [9, 3, 2], [W - 12, 3, 2], [W - 9, 4, 4], [W - 5, 3, 6]]) {
    for (let i = x; i < x + w; i++) {
      for (let h = 1; h <= up; h++) k.solid(h === up ? T.HALF_FLOOR : h % 2 && i % 2 ? T.HALF_WINDOW : T.HALF_WALL, i, h);
    }
  }
  k.debris([6, 10, 14, 18, 22, 27, 31, 35, 39]);

  const stand = (kind, tx, up, closer = 0) => lv.beastSpots.push({ kind, x: tx * TILE + 3, y: (k.FLOOR - up) * TILE, pack: 'epsilon', closer });
  stand('carrier', 4, 6);
  stand('carrier', W - 5, 6);
  stand('scout', 7, 4);
  stand('scout', W - 8, 4);
  stand('scout', W - 10, 2, 30);
  stand('scout', 9, 2, 30);

  lv.spawn = { x: (W / 2) * TILE - 5, y: (k.FLOOR - 2) * TILE };
  lv.exitX = Infinity;  // no way out at either end
  lv.exitLeftX = null;
  return lv;
}

// A ruin on the passage to the Epsilon encampment, after the time skip:
// optional, with a cache like any other, and on fire. Flame comes up
// through cracks in the street on a cycle (Cisguard's jets, out of doors),
// and bears and insects have not left. It works as the other ruins do.
// Invented.
function buildBurningRuin() {
  const lv = buildRuin(1, 5527);
  const FLOOR = lv.height - 2;
  lv.banner = AREA.burningRuinBanner;
  lv.hazards = [];
  // Never beside a pit, a step or the cache, and never one right after another.
  for (const [i, tx] of [9, 21, 29, 46, 57].entries()) {
    lv.hazards.push({ kind: 'jet', from: 'floor', x: tx * TILE + TILE / 2, top: 0, bottom: FLOOR * TILE, reach: 4 * TILE, every: 200, on: 70, warn: 36, phase: i * 67 });
  }
  return lv;
}

// An Epsilon foot patrol has caught the party inside the encampment
// (camp.js). The same shape as an ambush on Throme, but longer: a lane of
// nearly three screens, with the party in the middle and a way out at each end.
// Here it is a lane between red tents, inside the camouflage field, with
// the fire beyond it (backdrop.js, 'camp'), and what comes at the party is
// the Epsilon: three or four, more the more the camp is alerted (`alert`,
// 0 to camp.js's ALERT_MOST), at least one of them with a staff. Stacked
// crates are the cover. Invented, to Doug's brief (2026-11-17): the same
// armaments as the Epsilon who ran the party down. Past the fighting there is
// open ground to each way out, and the scouts keep off it (`scoutPen`):
// backed up against an exit they could not be reached without leaving (Doug,
// 2026-12-29, when it was made twelve tiles longer).
const CAMP_SPOTS = [10, 13, 16, 28, 30, 34]; // where an Epsilon can stand: clear of the crates
const CAMP_CLEAR = 8;                        // tiles at each end the scouts keep off
const CAMP_PATROL_MOST = 6;
export function buildCampAmbush(rand = Math.random, alert = 0) {
  const W = 44;
  const k = streetKit(PLACES.campAmbush, W, 7301, [T.DIRT, T.DIRT_DEEP]);
  const lv = k.lv;
  lv.kind = 'ambush';
  lv.sprung = true;
  lv.backdrop = 'camp';
  lv.music = 'burningArea';
  k.redTent(1, 4, 5);
  k.redTent(7, 5, 4);
  k.redTent(14, 4, 5);
  k.redTent(25, 5, 4);
  k.redTent(32, 5, 5);
  k.redTent(39, 4, 4);
  k.solid(T.CRATE, 18, 1, 2, 1);
  k.solid(T.CRATE, 18, 2);
  k.solid(T.CRATE, 24, 1, 2, 1);
  k.solid(T.CRATE, 25, 2);
  k.solid(T.CRATE, 12, 1);
  k.solid(T.CRATE, 31, 1);
  k.debris([5, 15, 20, 23, 29, 38]);

  const spots = [...CAMP_SPOTS];
  for (let i = spots.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [spots[i], spots[j]] = [spots[j], spots[i]];
  }
  const count = Math.min(CAMP_PATROL_MOST, 3 + Math.floor(rand() * 2) + alert);
  for (const [i, tx] of spots.slice(0, count).entries()) k.epsilon(i === 0 || rand() < 0.4 ? 'carrier' : 'scout', tx);

  lv.spawn = ambushSpawn(lv, W / 2);
  lv.exitLeftX = 2 * TILE;
  lv.scoutPen = { x0: CAMP_CLEAR * TILE, x1: (W - CAMP_CLEAR) * TILE };
  return lv;
}

// Leaving the encampment once it is alerted: the way out is barricaded, and
// the Epsilon hold it. The party comes in at the left with the camp at its
// back (the end is shut: there is no going back in this way) and has to
// fight through three barricades of stacked crates, each with Epsilon
// behind it, to the gap in the field at the far end. That end only lets
// the party out once every one of them is down. Three or four of them, and
// one more for each time the camp has been alerted, at most seven; each
// barricade's lot comes on together. Doug's brief (2026-11-17); the layout
// and the numbers are invented.
// The spots are filled in order, so one behind each barricade comes first:
// [tile, which barricade's lot], clear of the crates.
const BREAKOUT_SPOTS = [[15, 0], [25, 1], [34, 2], [36, 2], [17, 0], [27, 1], [29, 1]];
const BREAKOUT_MOST = 7;
export function buildCampBreakout(rand = Math.random, alert = 1) {
  const W = 42, EDGE = 2;
  const k = streetKit(PLACES.campWayOut, W, 7419, [T.DIRT, T.DIRT_DEEP]);
  const lv = k.lv;
  lv.kind = 'breakout';
  lv.banner = CAMP.breakoutBanner;
  lv.backdrop = 'camp';
  lv.music = 'burningArea';
  lv.mustKillAll = true;
  lv.wallLeft = EDGE;
  k.redTent(0, 6, 7);  // the camp behind, shut
  k.redTent(8, 4, 4);
  k.redTent(19, 4, 5);
  k.redTent(29, 3, 4);
  // The barricades: crates two high, the last three high with a step up to it.
  k.solid(T.CRATE, 12, 2, 1, 2);
  k.solid(T.CRATE, 13, 1);
  k.solid(T.CRATE, 22, 2, 1, 2);
  k.solid(T.CRATE, 21, 1);
  k.solid(T.CRATE, 32, 3, 1, 3);
  k.solid(T.CRATE, 31, 2, 1, 2);
  k.solid(T.CRATE, 30, 1);
  k.debris([7, 10, 18, 24, 29]);
  const count = Math.min(BREAKOUT_MOST, 3 + Math.floor(rand() * 2) + alert);
  for (const [i, [tx, lot]] of BREAKOUT_SPOTS.slice(0, count).entries()) {
    lv.beastSpots.push({ kind: i % 3 === 1 ? 'scout' : 'carrier', x: tx * TILE + 3, y: k.FLOOR * TILE, pack: `breakout${lot}` });
  }
  lv.spawn = { x: 4 * TILE, y: (k.FLOOR - 3) * TILE };
  lv.exitLeftX = null;
  return lv;
}

// The jail in the encampment: a long tent, two Epsilon guards with staves and
// a scout (Doug, 2026-12-29), and at the far end a cage with Alan Zackary in
// it. There is no way out until all the guards are down (`mustKillAll` stops
// both ends), and then he is let out. Otherwise it works as a ruin with
// someone in it. Invented, to Doug's brief (2026-11-17).
function buildCampJail() {
  const W = 32;
  const k = streetKit(PLACES.jail, W, 7377, [T.DIRT, T.DIRT_DEEP]);
  const lv = k.lv;
  lv.kind = 'ruin';
  lv.banner = CAMP.jailBanner;
  lv.backdrop = 'camp';
  lv.music = 'burningArea';
  lv.mustKillAll = true;
  k.redTent(0, W, 7);
  // The cage: bars from the floor, three tiles high, in front of the cloth.
  // They are on the foreground layer to be drawn over it, but nothing stops
  // on them.
  for (let x = 23; x <= 27; x++) {
    lv.set(lv.fg, x, k.FLOOR - 3, T.BARS_TOP);
    for (let up = 1; up <= 2; up++) lv.set(lv.fg, x, k.FLOOR - up, T.BARS);
  }
  k.solid(T.CRATE, 9, 1);
  k.solid(T.CRATE, 20, 1);
  k.debris([7, 11, 17, 21]);
  k.epsilon('carrier', 13);
  k.epsilon('carrier', 17);
  k.epsilon('scout', 21);
  lv.rescue = { who: 'alan', x: 25 * TILE, y: k.FLOOR * TILE, needsClear: true };
  lv.emptied = CAMP.jailEmptied;
  lv.spawn = { x: 3 * TILE, y: (k.FLOOR - 3) * TILE };
  lv.exitLeftX = 2 * TILE;
  return lv;
}

// The command post in the middle of the Epsilon encampment: Gan's tent,
// and the fight with him (world.js, EPSILON.gan). One long room of red
// cloth with the supplies stacked at each end, a table of maps in the
// middle, and crates and a ledge to get up on, since he is out of reach in
// the air most of the time. It cannot be left: it ends when he is on his
// knees (`lastKneels`), and then he talks (story.js). Invented.
function buildCommandTent() {
  const W = 26, EDGE = 2;
  const k = streetKit(PLACES.command, W, 8812, [T.DIRT, T.DIRT_DEEP]);
  const lv = k.lv;
  lv.kind = 'boss';
  lv.banner = PLACES.command;
  lv.backdrop = 'camp';
  lv.music = 'burningArea';
  lv.lastKneels = true;
  lv.wallLeft = EDGE;
  lv.wallRight = W - EDGE;
  k.redTent(0, W, k.FLOOR - 1); // up off the top of the screen: inside, there is no sky
  // The stores, stacked to the roof at each end.
  for (const x of [0, 1, W - 2, W - 1]) k.solid(T.CRATE, x, k.FLOOR, 1, k.FLOOR);
  k.stall(12);
  k.stall(13);
  // Somewhere to stand that is nearer him.
  k.solid(T.CRATE, 5, 1);
  k.solid(T.CRATE, W - 6, 1);
  k.solid(T.SLAB, 8, 3, 2, 1);
  k.solid(T.SLAB, W - 10, 3, 2, 1);
  k.debris([4, 10, 15, 21]);
  lv.beastSpots.push({ kind: 'gan', x: (W - 7) * TILE + 3, y: k.FLOOR * TILE });
  lv.spawn = { x: 4 * TILE, y: (k.FLOOR - 2) * TILE };
  lv.exitX = Infinity;  // no way out at either end
  lv.exitLeftX = null;
  return lv;
}

// Inside the sandworm of the deep Sodam, after it swallows the Orion
// (overworld.js, updateWorm). A long gut with a roof of hanging folds and
// a ridged floor, humped here and there, and no way back out of the mouth.
// Acid forms on the roof and drips (`drips`), polyps come up out of the
// floor near the party and lash at it (`polyps`), and nodules hang on the
// walls: a vial of crystal in one in four, acid in the rest. Three times
// along it a knot of muscle closes the way on (`knots`), each with a
// membrane in front of it, the first the toughest and each after about
// half as tough as the one before: break one and its knot opens. Beyond
// the last is the way out, back to the map. The pieces are in world.js
// (WORM, ACID). Invented, to Doug's brief (2026-11-22): the three
// membranes, halving, are his.
const WORM_KNOTS = [26, 50, 74];        // where each knot is, in tiles
const MEMBRANES = [120, 60, 30];        // the health of each knot's membrane
export function buildWorm(rand = Math.random) {
  const W = 80, EDGE = 2;
  const k = streetKit(PLACES.worm, W, 9091, [T.FLESH, T.FLESH_DEEP]);
  const lv = k.lv;
  lv.kind = 'worm';
  lv.banner = PLACES.worm;
  lv.backdrop = 'worm';
  lv.wallLeft = EDGE;
  for (let x = 0; x < W; x++) for (let y = 0; y < 2; y++) lv.set(lv.fg, x, y, T.FLESH_ROOF);
  for (const x of [0, 1]) for (let y = 2; y < k.FLOOR; y++) lv.set(lv.fg, x, y, T.FLESH_WALL);
  // Humps in the floor, a tile or two high.
  for (const [x, w, up] of [[9, 3, 1], [17, 2, 2], [33, 3, 1], [40, 2, 2], [57, 4, 1], [64, 2, 1], [68, 2, 2]]) k.solid(T.FLESH, x, up, w, up);
  // The knots, roof to floor, each with its membrane half sunk in it, not
  // hanging in front of it.
  lv.knots = WORM_KNOTS.map((knot) => ({ x0: knot, x1: knot + 1, y0: 2, y1: k.FLOOR - 1 }));
  for (const [i, knot] of WORM_KNOTS.entries()) {
    for (const x of [knot, knot + 1]) for (let y = 2; y < k.FLOOR; y++) lv.set(lv.fg, x, y, T.FLESH_WALL);
    lv.beastSpots.push({ kind: 'membrane', x: knot * TILE - 12, y: (k.FLOOR - 1) * TILE, hp: MEMBRANES[i], knot: i });
  }
  // Nodules on the walls, six to nine tiles apart, none by a knot. Most
  // hang a jump up; about one in three hangs up by the roof, out of reach
  // of any jump but the spring crystal's second, for whoever can shoot or throw.
  const last = WORM_KNOTS[WORM_KNOTS.length - 1];
  for (let x = 6; x < last - 3; x += 6 + Math.floor(rand() * 4)) {
    if (WORM_KNOTS.some((knot) => x > knot - 3 && x < knot + 4)) continue;
    const up = rand() < 0.35 ? 9 + Math.floor(rand() * 2) : 3 + Math.floor(rand() * 2);
    lv.beastSpots.push({ kind: 'nodule', x: x * TILE + 4, y: (k.FLOOR - up) * TILE });
  }
  lv.drips = { every: 75, top: 2 * TILE };
  lv.polyps = { every: 170, most: 3, floor: k.FLOOR };
  k.debris([5, 14, 22, 30, 37, 45, 54, 61, 70]); // scrap it has swallowed before, for Jasper
  lv.spawn = { x: 3 * TILE, y: (k.FLOOR - 2) * TILE };
  lv.exitLeftX = null;           // no way back out of the mouth
  lv.exitX = (W - 2) * TILE;     // past the last knot, once it is open
  return lv;
}

// A drone patrol has caught the hauler out on Molunis. The same shape as an
// ambush on Throme: a short stretch, two screens long, with the party in
// the middle and a way out at each end. Here it is open red sand under the
// flashing sky, with rock for cover and the steel stumps of building work
// that stopped, and what comes at the party is drones, in the air on both
// sides. Invented for the game, as the Throme ambush is.
//
// Each site builds its ground and returns the places a cluster of drones
// can hang, as [tile, tiles above the sand]. Two or three are filled, so
// sometimes one side is clear.
const DRONE_SITES = [
  // Open sand, a rock each side of the middle.
  (k) => {
    k.solid(T.RED_ROCK, 11, 1, 2, 1);
    k.solid(T.RED_ROCK, 20, 1);
    k.solid(T.RED_ROCK, 21, 2, 1, 2);
    k.strut(5, 5);
    k.strut(27, 4);
    k.debris([8, 14, 18, 24]);
    return [[4, 6], [9, 7], [23, 6], [28, 7]];
  },
  // A stand of steel uprights, and a ledge of rock to climb.
  (k) => {
    k.solid(T.RED_ROCK, 13, 1, 6, 1);
    k.solid(T.RED_ROCK, 15, 2, 2, 1);
    for (const x of [7, 9, 22, 25]) k.strut(x, 4 + (x % 3));
    k.debris([4, 10, 20, 27]);
    return [[3, 5], [8, 8], [24, 8], [29, 5]];
  },
  // A hollow in the middle, between two banks of rock.
  (k) => {
    k.solid(T.RED_ROCK, 6, 1, 4, 1);
    k.solid(T.RED_ROCK, 7, 2, 2, 1);
    k.solid(T.RED_ROCK, 22, 1, 4, 1);
    k.solid(T.RED_ROCK, 23, 2, 2, 1);
    k.strut(3, 6);
    k.strut(29, 6);
    k.debris([11, 15, 17, 21]);
    return [[5, 7], [10, 6], [21, 6], [27, 7]];
  },
];

// `rand` returns numbers in [0, 1). `site` forces one of the three.
export function buildDroneAmbush(rand = Math.random, site = Math.floor(rand() * DRONE_SITES.length)) {
  const W = 32;
  const k = streetKit(PLACES.ambush, W, 6230 + site, [T.RED_SAND, T.RED_SAND_DEEP]);
  k.lv.kind = 'ambush';
  k.lv.sprung = true;
  k.lv.backdrop = 'molunis';
  k.lv.music = 'molunisArea';
  // A steel upright `h` tiles tall, standing in the sand.
  k.strut = (x, h) => { for (let up = 1; up <= h; up++) k.lv.set(k.lv.bg, x, k.FLOOR - up, T.STRUT); };
  const spots = DRONE_SITES[site](k);

  // Shuffle the places, then put a cluster of two or three drones in the
  // first two or three of them.
  for (let i = spots.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [spots[i], spots[j]] = [spots[j], spots[i]];
  }
  const clusters = 2 + Math.floor(rand() * 2);
  for (const [tx, up] of spots.slice(0, clusters)) k.drones(tx, up, 2 + Math.floor(rand() * 2));

  k.lv.spawn = ambushSpawn(k.lv);
  k.lv.exitLeftX = 2 * TILE;
  return k.lv;
}

// Guns better than the usual (world.js, RETURNERS.turret), at planetary
// defence and the last ship, outside and in: they see further, open fire
// after half the warning, and `lead` whoever they are firing at, turning to
// follow them through the burst. The wait between bursts is the usual one:
// half of it cost an average player on easy somebody nearly every time
// (Doug, 2026-12-30: a faster first burst instead). Holding right and jumping
// got anybody through planetary defence for a point or two (docs/playtest.md,
// 3), and the ship's could be dashed under; Doug, 2026-12-29: a blind run
// should not be viable. Turning, stopping, cover and jumping (they do not
// allow for up and down) still throw them off.
const SHARP_GUNS = { lead: 1, tracks: true, range: 200, tell: 12, spread: 0.08 };
// Inside the ship they are met one at a time, and one short burst was over
// before anybody got to the gun: a longer one, a second in all, follows them
// under it and out the other side.
const SHIP_GUNS = { ...SHARP_GUNS, burst: 6, gap: 10 };

// Planetary defence, in the south-east corner of Molunis (called the
// spaceport in the code, which is what it was until Doug, 2026-12-24): the
// command and control centre of the great guns that kept everyone off the
// planet, at the far end of a field of scaffolding that was never finished
// and never taken down, under gun towers that still work. It is meant to be
// hard. The scaffolding has to be climbed and crossed, with pits under parts
// of it; each tower has a gun on top that fires bursts down at whoever it
// can see (a deck overhead, or the foot of the tower itself, is cover); and
// drones keep coming in from both ends of the screen for as long as the
// party is short of the pad, so that standing still is never safe for long.
//
// The pad is the end: four of the great guns, and the man in red at the
// console among them. Walking up to him clears the area, and he switches
// the guns off (main.js, "the great guns"; story.js).
//
// Nothing here needs a jump higher than two tiles or a pit wider than two,
// so Atlas can get through. All of it is invented (the brief: scaffolding
// to negotiate, towers with gun emplacements, drones from both sides, the
// man in red, and the guns he disables at the end).
function buildSpaceport() {
  const W = 152;
  const k = streetKit(PLACES.spaceport, W, 8841, [T.RED_SAND, T.RED_SAND_DEEP]);
  const lv = k.lv, FLOOR = k.FLOOR;
  lv.backdrop = 'molunis';
  lv.music = 'molunisArea';
  lv.banner = AREA.spaceportBanner;
  const PAD = W - 18;               // the tile the landing pad starts at

  // The frame under a piece of decking, down to whatever it stands on (or
  // out of sight, over a pit).
  const frame = (x, row) => {
    for (let y = row; y < lv.height && !lv.solidAt(x, y); y++) lv.set(lv.bg, x, y, T.SCAFFOLD_POLE);
  };
  // Decking `w` tiles long, `up` tiles above the sand, on a frame at each
  // end and every third tile between. There is room to walk under it at
  // three tiles up, and it is a roof against the towers.
  const deck = (x, up, w) => {
    for (let i = 0; i < w; i++) {
      lv.set(lv.fg, x + i, FLOOR - up, T.SCAFFOLD_DECK);
      if (i === 0 || i === w - 1 || i % 3 === 0) frame(x + i, FLOOR - up + 1);
    }
  };
  // Scaffolding built solid from the sand up: something to climb.
  const stack = (x, up, w) => k.solid(T.SCAFFOLD_DECK, x, up, w, up);
  // A gun tower `h` tiles tall, with its gun on top.
  const tower = (x, h) => {
    for (let up = 1; up < h; up++) lv.set(lv.bg, x, FLOOR - up, T.TOWER);
    lv.set(lv.fg, x, FLOOR - h, T.TOWER_TOP);
    lv.beastSpots.push({ kind: 'turret', x: x * TILE + 2, y: (FLOOR - h) * TILE });
  };

  // The way in: open sand, one roof, and the first tower to learn from.
  deck(11, 3, 4);
  tower(16, 6);

  // A mound of scaffolding to go up and over, between two towers.
  stack(20, 1, 2);
  stack(22, 2, 3);
  deck(25, 3, 4);
  stack(29, 2, 2);
  stack(31, 1, 1);
  tower(36, 7);

  // A pit, crossed on two islands of decking.
  k.gap(39, 9);
  deck(39, 1, 3);
  deck(44, 1, 3);
  // Two towers with a roof between them.
  tower(50, 6);
  deck(52, 3, 3);
  tower(56, 7);

  // The wall: four tiles of scaffolding, in two-tile steps, and a pit behind it.
  stack(60, 2, 2);
  stack(62, 4, 3);
  stack(65, 2, 2);
  k.gap(67, 2);
  tower(70, 7);

  // The long pit, with a tower at each end of it.
  tower(72, 6);
  k.gap(74, 14);
  deck(75, 1, 3);
  deck(80, 1, 3);
  deck(84, 2, 3);
  tower(90, 7);

  // A long deck. Under it is shelter from the guns but no way through.
  stack(94, 1, 2);
  deck(96, 3, 12);
  stack(104, 2, 1);
  tower(110, 7);
  tower(114, 6);

  // The last stretch before the pad.
  k.gap(117, 2);
  stack(122, 1, 2);
  stack(124, 2, 2);
  k.gap(127, 2);
  tower(130, 7);

  lv.guns = SHARP_GUNS;

  // The pad, its guns, and the man in red at the console.
  for (let x = PAD; x < W; x++) lv.set(lv.fg, x, FLOOR, T.PAD);
  const red = W - 10;
  for (const x of [red - 8, red - 5, red + 3, red + 6]) lv.batteries.push({ x: x * TILE, y: FLOOR * TILE });
  lv.set(lv.bg, red + 1, FLOOR - 1, T.TERMINAL);
  k.npc('red', red);
  // Coming up to him is the end of it, not walking on past him (Doug, 2026-12-23).
  lv.exitX = red * TILE - 2 * TILE;
  lv.exitUnmarked = true;

  k.debris([4, 7, 18, 33, 48, 58, 66, 89, 93, 108, 120, 133]);

  // Drones, for as long as the party is short of the pad: one every
  // `every` ticks, from the left and the right in turn, and never more than
  // `max` of them in the air.
  lv.stream = { every: 210, max: 4, until: PAD * TILE };
  return lv;
}

// A raiding party, caught out on the sand by the hauler. Their buggy is
// stopped in the middle of a stretch of open ground, its gun covering the
// way the party comes from, and its soldiers are on foot round it. The
// fight is won by destroying the buggy and killing every soldier.
// Either end is a way out, and leaving puts the buggy back on the map,
// still on its way to the concourse. Invented for the game.
//
// `where` is 'molunis', or where a buggy at the ancient port on Throme
// caught the Orion: 'pad' (on the concrete) or 'sand'. There it is under
// the burning sky, with Throme's rock and the port's broken slabs, and
// there is no way out at either end (Doug's brief, 2026-12-19): the fight
// is won or lost.
const RAID_LOOKS = {
  molunis: { ground: [T.RED_SAND, T.RED_SAND_DEEP], rock: T.RED_ROCK, strut: T.STRUT },
  pad: { ground: [T.STREET, T.GROUND], rock: T.SLAB, strut: T.GIRDER },
  sand: { ground: [T.SAND, T.SAND_DEEP], rock: T.ROCK, strut: T.GIRDER },
};
export function buildRaid(rand = Math.random, where = 'molunis') {
  const W = 60, look = RAID_LOOKS[where];
  const k = streetKit(where === 'molunis' ? PLACES.raid : PLACES.portRaid, W, 7715, look.ground);
  const lv = k.lv, FLOOR = k.FLOOR;
  lv.kind = 'raid';
  lv.backdrop = where === 'molunis' ? 'molunis' : 'burning';
  lv.music = where === 'molunis' ? 'molunisArea' : null;
  lv.banner = where === 'molunis' ? PLACES.raid : PLACES.portRaid;
  // The fight is kept to the middle. There are twelve tiles of empty sand
  // at each end between it and the way out, and the soldiers will not walk
  // into them, so that nobody leaves by accident chasing one that is
  // backing off. The party starts six tiles in.
  const EDGE = 12;
  lv.pen = { x0: EDGE * TILE, x1: (W - EDGE) * TILE };

  k.solid(look.rock, 14, 1, 2, 1);
  k.solid(look.rock, 23, 1);
  k.solid(look.rock, 24, 2, 1, 2);
  k.solid(look.rock, 41, 1, 2, 1);
  for (const [x, h] of [[4, 5], [10, 4], [18, 5], [46, 4], [52, 6], [56, 4]]) {
    for (let up = 1; up <= h; up++) lv.set(lv.bg, x, FLOOR - up, look.strut);
  }
  k.debris([11, 17, 21, 27]);

  // It is nearly four tiles long. At the port it is a grav bike: the same
  // in the fight, drawn differently (Doug, 2026-12-20).
  lv.beastSpots.push({ kind: 'buggy', x: 30 * TILE, y: FLOOR * TILE, sprite: where === 'molunis' ? null : 'gravbike' });
  // Three to five soldiers, in places chosen from these.
  const spots = [18, 21, 26, 28, 36, 39, 44];
  for (let i = spots.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [spots[i], spots[j]] = [spots[j], spots[i]];
  }
  for (const tx of spots.slice(0, 3 + Math.floor(rand() * 3))) {
    lv.beastSpots.push({ kind: 'soldier', x: tx * TILE + 3, y: FLOOR * TILE });
  }

  lv.spawn = { x: 8 * TILE, y: (FLOOR - 3) * TILE };
  lv.exitLeftX = 2 * TILE;
  if (where !== 'molunis') {
    // No way out: the sides of the fight are closed off.
    lv.exitLeftX = null;
    lv.exitX = Infinity;
    lv.wallLeft = 2;
    lv.wallRight = W - 2;
  }
  return lv;
}

// The laboratory, out on Molunis: optional, and where Burke is. One long low
// room behind a dome's airlock: dark panelled walls, rows of growing vats,
// steel tables. Some of the vats have burst from inside, and what was in
// them is shambling about the floor: things made the way Squishy was, and
// not finished. They are slow and take a lot of killing, and there are a
// lot of them. Burke is at the far end with Squishy, behind a barricade two
// tiles high, which the shamblers cannot get over and the party can.
//
// It works as a ruin with someone in it, but that walking up to Burke ends it
// there and then (`ends`). Until that the near end is a way out.
//
// Invented for the game (the brief: Burke in an indoor laboratory full
// of shambling zombie-like creatures like Squishy). Burke, Squishy, and
// Burke's belief that Squishy is a work of art are from his sheet; that the
// shamblers are his earlier attempts is invented.
function buildBurkeLab() {
  const W = 84;
  const k = streetKit(PLACES.lab, W, 3391, [T.HALL_FLOOR, T.HALL_BASE]);
  const lv = k.lv;
  lv.kind = 'ruin';
  lv.backdrop = 'subway';           // nothing behind it: the walls cover everything
  lv.music = 'molunisArea';
  lv.banner = AREA.labBanner;
  lv.emptied = MAP.labEmptied;
  const CEILING = 5;                // a low room, so nobody can fly out of reach

  for (let x = 0; x < W; x++) {
    for (let y = 0; y < CEILING; y++) lv.set(lv.fg, x, y, T.HALL_BASE);
    lv.set(lv.fg, x, CEILING, x % 5 === 2 ? T.HALL_LIGHT : T.HALL_CEILING);
    for (let y = CEILING + 1; y < k.FLOOR; y++) lv.set(lv.bg, x, y, T.LAB_WALL);
  }

  // A vat against the wall, standing on the floor.
  const vat = (x, broken = false) => {
    lv.set(lv.bg, x, k.FLOOR - 2, broken ? T.VAT_BROKEN_TOP : T.VAT_TOP);
    lv.set(lv.bg, x, k.FLOOR - 1, broken ? T.VAT_BROKEN_BOTTOM : T.VAT_BOTTOM);
  };
  const shelf = (x) => lv.set(lv.bg, x, k.FLOOR - 4, T.LAB_SHELF);

  // Rows of vats. More of them are broken the further in.
  const VATS = [
    [7, 0], [9, 0], [11, 1], [13, 0],
    [20, 0], [22, 1], [24, 1], [26, 0],
    [33, 1], [35, 0], [37, 1], [39, 1],
    [46, 1], [48, 1], [50, 0], [52, 1],
    [58, 1], [60, 1], [62, 1], [64, 1],
    [76, 0], [78, 0],                 // Burke's own, still whole
  ];
  for (const [x, broken] of VATS) vat(x, !!broken);
  for (const x of [4, 16, 17, 29, 30, 42, 55, 67, 73, 74]) shelf(x);

  // Tables to get up on, out of reach for a moment.
  k.solid(T.LAB_TABLE, 15, 1, 2, 1);
  k.solid(T.LAB_TABLE, 28, 1, 3, 1);
  k.solid(T.HALL_BLOCK, 31, 2, 1, 2);
  k.solid(T.LAB_TABLE, 41, 1, 2, 1);
  k.solid(T.LAB_TABLE, 54, 1, 3, 1);
  k.solid(T.HALL_BLOCK, 53, 2, 1, 2);
  // Burke's barricade: cabinets pushed together, two high.
  k.solid(T.HALL_BLOCK, 69, 2, 2, 2);
  k.solid(T.LAB_TABLE, 75, 1, 2, 1); // his workbench

  k.debris([6, 12, 19, 25, 32, 38, 44, 49, 57, 63, 66]);

  k.shamblers(17, 3);
  k.shamblers(22, 3);
  k.shamblers(34, 3);
  k.shamblers(43, 5);
  k.shamblers(57, 4);
  k.shamblers(62, 4);

  lv.rescue = { who: 'burke', x: 73 * TILE, y: k.FLOOR * TILE, companion: 'squishy', near: 24, ends: true }; // Doug, 2026-12-23: walk up to him and that is it
  lv.spawn = { x: 4 * TILE, y: (k.FLOOR - 3) * TILE };
  lv.exitLeftX = 2 * TILE;
  return lv;
}

// The lab under the deep Sodam where Malloc woke: optional, and shut unless
// he is in the party to go through its door (main.js, "the buried lab").
// Dark, but for a few vats still lit, their lamps failing, and whoever is
// on screen. The door says LAB M-A1, and its subjects are numbered M-A1100
// to M-A110F. The others made as Malloc was are on the floor, the walls and
// the ceiling (world.js, SUBJECTS), in groups that each come all at once,
// and FREE, the boss, is alone in the last room. (There are more of them
// than numbers on the door since Doug, 2026-12-25, wanted bigger groups.) The
// ceiling comes and goes, with lintels hanging from it, so there are corners
// for them to come round, and it is never so high that Atlas's sword cannot
// reach them with a jump.
// At the far end is the room with the operating tables, and Malloc's file:
// touching it with him there shows its pages, puts the lights on and clears
// the area. The way in is a way out, and clears nothing.
//
// Doug's brief (2026-12-21): the door only Malloc can open, the number on
// it, the dark, and things like him that climb and spit. Waking alone on an
// operating table in the dark, the light switch and the door he kicked down
// are from his backstory (players/Malloc.doc). The layout is invented.
function buildMallocLab() {
  const W = 104;
  const k = streetKit(AREA.mlabBanner, W, 1100, [T.FAC_FLOOR, T.FAC_BASE]);
  const lv = k.lv;
  lv.backdrop = 'subway';           // nothing behind it: the walls cover everything
  lv.music = 'cisguard';
  lv.banner = AREA.mlabBanner;
  lv.dark = true;
  const FILE = W - 6;

  // The ceiling, by stretches: [first tile, its lowest solid row].
  const ROOF = [[0, 7], [9, 6], [27, 7], [33, 6], [50, 7], [57, 6], [76, 7], [83, 6]];
  const roofAt = (x) => ROOF.filter(([from]) => x >= from).pop()[1];
  for (let x = 0; x < W; x++) {
    for (let y = 0; y <= roofAt(x); y++) lv.set(lv.fg, x, y, T.FAC_CEILING);
    for (let y = roofAt(x) + 1; y < k.FLOOR; y++) lv.set(lv.bg, x, y, T.LAB_WALL);
  }
  // A lintel: the wall between two rooms, with the way through under it three tiles high.
  for (const x of [9, 26, 33, 49, 57, 75, 83]) {
    for (let y = roofAt(x) + 1; y < k.FLOOR - 3; y++) lv.set(lv.fg, x, y, T.FAC_BLOCK);
  }

  const vat = (x, broken) => {
    lv.set(lv.bg, x, k.FLOOR - 2, broken ? T.VAT_BROKEN_TOP : T.VAT_TOP);
    lv.set(lv.bg, x, k.FLOOR - 1, broken ? T.VAT_BROKEN_BOTTOM : T.VAT_BOTTOM);
    if (!broken) lv.lamps.push({ x: x * TILE + 8, y: (k.FLOOR - 1) * TILE, r: 34, faulty: x % 3 === 0 });
  };
  for (const [x, broken] of [[12, 0], [14, 1], [22, 1], [24, 1], [36, 1], [38, 0], [46, 1], [54, 1], [60, 1], [62, 1], [66, 0], [72, 1], [80, 1], [86, 1]]) vat(x, !!broken);
  for (const x of [5, 6, 18, 30, 31, 42, 52, 69, 78, 79]) lv.set(lv.bg, x, k.FLOOR - 4, T.LAB_SHELF);

  // Tables, some shoved together, and cabinets: cover from what comes down off the ceiling.
  k.solid(T.LAB_TABLE, 16, 1, 2, 1);
  k.solid(T.HALL_BLOCK, 29, 1);
  k.solid(T.LAB_TABLE, 40, 1, 3, 1);
  k.solid(T.HALL_BLOCK, 43, 2, 1, 2);
  k.solid(T.LAB_TABLE, 53, 1, 1, 1);
  k.solid(T.LAB_TABLE, 63, 1, 2, 1);
  k.solid(T.HALL_BLOCK, 70, 2, 1, 2);
  k.solid(T.LAB_TABLE, 79, 1, 2, 1);
  // The last room: the operating tables, in a row. One of them was his.
  for (const x of [87, 90, 93]) k.solid(T.LAB_TABLE, x, 1, 2, 1);

  k.debris([4, 13, 19, 25, 31, 37, 45, 55, 61, 68, 74, 81, 89, 95]);

  // The others: on the ceiling, or on the floor with their backs to the wall.
  // In groups, by the tiles they are at: when one of a group notices the
  // party, all of it comes (`swarm`).
  const group = (above, below) => {
    const swarm = `subjects${above[0]}`;
    for (const x of above) lv.beastSpots.push({ kind: 'sibling', x: x * TILE + 2, y: (roofAt(x) + 1) * TILE + 12, hangs: true, swarm });
    for (const x of below) lv.beastSpots.push({ kind: 'sibling', x: x * TILE + 2, y: k.FLOOR * TILE, swarm });
  };
  group([19], [24]);
  group([30, 36], [35]);
  group([39, 45], [38, 47]);
  group([52], [55, 59]);
  group([62, 67, 72], [67, 73]);
  group([78, 81], [81]);
  // And FREE, who has the last room to himself (world.js).
  // He keeps out of sight until somebody is well inside (`wake`), and then
  // the way back shuts behind them (tiles `door`) until he is beaten.
  lv.den = { x0: 84 * TILE + 4, x1: W * TILE - 4, floor: k.FLOOR, wake: 87 * TILE, door: [83, k.FLOOR - 3, k.FLOOR - 1] };
  lv.beastSpots.push({ kind: 'free', x: 95 * TILE, y: k.FLOOR * TILE });

  lv.lamps.push({ x: 2 * TILE, y: (k.FLOOR - 2) * TILE, r: 52 }); // what gets in at the door
  lv.lamps.push({ x: FILE * TILE + 8, y: (k.FLOOR - 1) * TILE, r: 36, faulty: true });
  lv.set(lv.bg, FILE, k.FLOOR - 1, T.TERMINAL);
  lv.terminal = { x: FILE * TILE, y: k.FLOOR * TILE };
  lv.terminalLabel = AREA.file;
  lv.terminalNeeds = 'malloc';      // without him it says nothing much, and clears nothing
  lv.rackVials = 3;
  lv.exitX = lv.pixelWidth + TILE;  // no way out at the far end
  lv.spawn = { x: 1 * TILE + 3, y: (k.FLOOR - 3) * TILE };
  lv.exitLeftX = 2 * TILE;          // the way in is a way out, and clears nothing
  return lv;
}

// The barracks on Molunis, north of the concourse: optional. The garrison's
// quarters, left in a hurry: war banners on the walls, gun racks with
// nothing in them, bunks stacked two or three high with nobody in them,
// rubbish everywhere. Security drones still hang in its rooms, every swarm with a
// red one in it (world.js, SEEKER), and guns hang from the ceiling on
// rods. Bunks tipped over are the cover, one high (crouch behind it) or
// two (stand behind it), and they stop the drones' bolts as well as the
// guns'. At the far end is the crystal rack somebody emptied: touching it
// shows its pages, gives the five vials that fell from it (main.js,
// BARRACKS_VIALS) and clears the area. The way in is a way out, and clears
// nothing.
//
// Doug's brief (2026-12-21): the banners, the empty racks and bunks, the
// debris, the rack at the end and the scene there, drones and guns, and
// overturned bunks as cover one and two high. The layout is invented.
function buildBarracks() {
  const W = 100;
  const k = streetKit(PLACES.barracks, W, 5527, [T.FAC_FLOOR, T.FAC_BASE]);
  const lv = k.lv;
  lv.backdrop = 'subway';           // nothing behind it: the walls cover everything
  lv.music = 'molunisArea';
  lv.banner = AREA.barracksBanner;
  lv.seekers = true;                // a red drone in every swarm
  const CEILING = 4;
  const RACK = W - 6;               // the crystal rack

  for (let x = 0; x < W; x++) {
    for (let y = 0; y <= CEILING; y++) lv.set(lv.fg, x, y, T.FAC_CEILING);
    for (let y = CEILING + 1; y < k.FLOOR; y++) lv.set(lv.bg, x, y, T.BK_WALL);
  }
  const banner = (x, war) => {
    lv.set(lv.bg, x, CEILING + 2, war ? T.WAR_BANNER_TOP : T.BK_BANNER_TOP);
    lv.set(lv.bg, x, CEILING + 3, war ? T.WAR_BANNER_BOTTOM : T.BK_BANNER_BOTTOM);
  };
  const gunRack = (x) => { lv.set(lv.bg, x, k.FLOOR - 3, T.GUN_RACK_TOP); lv.set(lv.bg, x, k.FLOOR - 2, T.GUN_RACK_BOTTOM); };
  // Bunks against the wall, two tiles long and `high` to a stack.
  const bunks = (x, high = 3) => {
    for (let up = 1; up <= high; up++) { lv.set(lv.bg, x, k.FLOOR - up, T.BUNK_LEFT); lv.set(lv.bg, x + 1, k.FLOOR - up, T.BUNK_RIGHT); }
  };
  // A bunk tipped over, one high or two: cover.
  const tipped = (x, high) => {
    k.solid(T.BUNK_OVER, x, 1);
    if (high === 2) k.solid(T.BUNK_OVER_TOP, x, 2);
  };
  // A gun on a bracket hung from the ceiling by two rods, four tiles up, as in Cisguard.
  const gun = (tx) => {
    for (let y = CEILING + 1; y < k.FLOOR - 4; y++) lv.set(lv.bg, tx, y, T.BK_HANGER);
    k.solid(T.FAC_BLOCK, tx, 4);
    lv.beastSpots.push({ kind: 'turret', x: tx * TILE + 2, y: (k.FLOOR - 4) * TILE });
  };

  for (const [i, x] of [5, 17, 29, 41, 53, 65, 77, 92].entries()) banner(x, i % 2 === 0); // the garrison's and the concourse's, by turns (Doug, 2026-12-30)
  for (const x of [8, 9, 24, 36, 48, 49, 60, 72, 84]) gunRack(x);
  for (const x of [2, 12, 20, 32, 44, 56, 68, 80]) bunks(x, x % 3 === 0 ? 2 : 3);
  for (const x of [7, 15, 23, 27, 35, 39, 47, 51, 59, 63, 71, 75, 83, 86, 91]) {
    if (lv.get(lv.bg, x, k.FLOOR - 1) === T.BK_WALL) lv.set(lv.bg, x, k.FLOOR - 1, T.LITTER);
  }

  // The way in: a bunk to learn the cover on, and the first swarm.
  tipped(11, 1);
  tipped(16, 2);
  k.drones(20, 5, 3);
  // A gun over the second room, with cover either side of it.
  tipped(24, 2);
  gun(30);
  tipped(34, 1);
  k.drones(38, 5, 3);
  tipped(42, 2);
  // Two guns, far apart, and a swarm between.
  gun(48);
  tipped(52, 1);
  tipped(55, 2);
  k.drones(58, 5, 4);
  tipped(62, 1);
  gun(66);
  tipped(70, 2);
  // The last stretch: a pair of guns, and the biggest swarm, in front of the rack.
  tipped(74, 1);
  gun(78);
  tipped(81, 2);
  k.drones(84, 5, 4);
  gun(88);
  tipped(90, 1);

  // Loose junk for Jasper: helmets, tins, bits of bunk.
  k.debris([4, 9, 14, 19, 26, 31, 37, 44, 50, 57, 61, 67, 73, 79, 85, 92]);

  // The rack, and what is in front of it.
  lv.set(lv.bg, RACK, k.FLOOR - 2, T.VIAL_RACK_TOP);
  lv.set(lv.bg, RACK, k.FLOOR - 1, T.VIAL_RACK_BOTTOM);
  lv.terminal = { x: RACK * TILE, y: k.FLOOR * TILE };
  lv.terminalLabel = AREA.rack;
  lv.rackVials = 5;
  lv.rackSort = 'barracks';         // what the vials are (main.js, BARRACKS_VIALS)
  lv.exitX = lv.pixelWidth + TILE;  // no way out at the far end: the rack is the way
  lv.spawn = { x: 1 * TILE + 3, y: (k.FLOOR - 3) * TILE };
  lv.exitLeftX = 2 * TILE;          // the way in is a way out, and clears nothing
  return lv;
}

// The greenhouse on Molunis, inside the one dome still whole: optional. A
// tall hall of glass with the red land outside, gone wild: overgrowth up
// the panes, vines hanging from the frames, raised beds to stand on and
// trellis walkways overhead. The things that grow here shuffle about and
// whip vines at the party from a distance, at any angle, reeling whoever
// they catch in (world.js, WHIP), and most have a swarm of insects over
// them. At the far end the party finds fruit, eats (everyone in the party
// recovers two health) and finds a vial on a rack of garden tools: touching
// the rack shows the pages, and clears the area. The vial is for a blade,
// and Thomas works that out (main.js, identifyCrystal). The way in is a way
// out, and clears nothing.
//
// Doug's brief (2026-12-21): the greenhouse with a high ceiling, the plant
// monster and its vine whip, the insects, the food and the rack. The layout
// is invented.
function buildGreenhouse() {
  const W = 96;
  const k = streetKit(PLACES.greenhouse, W, 6413, [T.GH_FLOOR, T.GH_SOIL]);
  const lv = k.lv;
  lv.backdrop = 'molunis';          // the red land and the flashing sky, through the glass
  lv.music = 'molunisArea';
  lv.banner = AREA.greenhouseBanner;
  const RACK = W - 5;

  // The glass: panes in bays of six between white uprights, a rail across,
  // and the frame of the roof along the top row.
  for (let x = 0; x < W; x++) {
    for (let y = 1; y < k.FLOOR; y++) lv.set(lv.bg, x, y, x % 6 === 0 ? T.MULLION : y === 6 ? T.TRANSOM : T.GLASS);
    lv.set(lv.bg, x, 0, T.TRANSOM);
  }
  // Vines hanging from the roof, and overgrowth climbing the panes.
  for (let x = 1; x < W; x += 2) if ((x * 7) % 5 < 3) lv.set(lv.bg, x, 1, T.VINES);
  const tangle = (x, h) => {
    for (let up = 1; up < h; up++) lv.set(lv.bg, x, k.FLOOR - up, T.OVERGROWTH);
    lv.set(lv.bg, x, k.FLOOR - h, T.OVERGROWTH_TOP);
  };
  for (const [x, h] of [[2, 4], [3, 6], [9, 3], [14, 7], [15, 5], [22, 4], [29, 8], [30, 6], [37, 3], [44, 6], [45, 9], [52, 4],
    [58, 5], [59, 7], [66, 3], [72, 8], [73, 5], [79, 4], [85, 6], [86, 3]]) tangle(x, h);
  // A trellis walkway, overhead.
  const walk = (x, up, w) => { for (let i = 0; i < w; i++) lv.set(lv.fg, x + i, k.FLOOR - up, T.TRELLIS); };

  // Raised beds to stand on, and the walkways above them.
  k.solid(T.PLANTER, 10, 1, 3, 1);
  walk(16, 4, 5);
  k.solid(T.PLANTER, 24, 1, 2, 1);
  k.solid(T.PLANTER, 25, 2, 1, 1);
  walk(27, 5, 6);
  walk(35, 8, 4);
  k.solid(T.PLANTER, 40, 1, 3, 1);
  walk(46, 4, 4);
  walk(51, 7, 5);
  k.solid(T.PLANTER, 57, 1, 2, 1);
  walk(62, 4, 6);
  walk(69, 8, 4);
  k.solid(T.PLANTER, 75, 1, 3, 1);
  walk(79, 5, 5);
  // The fruit: bushes of it, along the far end.
  for (const x of [84, 86, 88]) lv.set(lv.bg, x, k.FLOOR - 1, T.FRUIT);

  // Broken pots and tools for Jasper.
  k.debris([5, 13, 20, 26, 34, 39, 48, 55, 61, 68, 77, 82]);

  // What lives here: plant things on the floor and the beds, and insects
  // under the glass. After the first, which is alone to learn the vine on,
  // each plant has a swarm hanging over it: backing off from insects is
  // what the vine punishes (Doug, 2026-12-21).
  k.creeper(14);
  const pair = (tx, up, count, side) => { k.creeper(tx); k.insects(tx + side, up, count); };
  pair(26, 6, 3, 2);
  pair(41, 7, 3, -2);
  pair(55, 6, 4, 2);
  pair(64, 7, 3, 2);
  pair(76, 6, 4, -2);
  pair(85, 7, 3, -2);

  // The rack of garden tools at the far end, with the vial.
  lv.set(lv.bg, RACK, k.FLOOR - 2, T.GARDEN_RACK_TOP);
  lv.set(lv.bg, RACK, k.FLOOR - 1, T.GARDEN_RACK_BOTTOM);
  lv.terminal = { x: RACK * TILE, y: k.FLOOR * TILE };
  lv.terminalLabel = AREA.rack;
  lv.rackVials = 1;
  lv.rackSort = 'greenhouse';       // what the vial is (main.js, identifyCrystal)
  lv.feast = 2;                     // everyone in the party recovers this much (main.js)
  lv.exitX = lv.pixelWidth + TILE;  // no way out at the far end: the rack is the way
  lv.spawn = { x: 1 * TILE + 3, y: (k.FLOOR - 3) * TILE };
  lv.exitLeftX = 2 * TILE;          // the way in is a way out, and clears nothing
  return lv;
}

// The communications tower at the ancient port, where the glow was seen
// (story.js). The one area that scrolls up instead of along: eight storeys,
// one screen and a half wide, climbed by flights of steps that switch back
// and forth. Each flight rises toward a wall, and over its last three steps
// the floor above is a grating (ONE_WAY), which the party jumps up through
// from the top step and stands on. The steps go up a tile at a time, the
// dead machines in the way are two tiles high at most, and there are no
// pits, so Atlas can get through. A gun hangs from the ceiling at the far
// end of most hallways, over the foot of the next flight, and fires down the
// hallway at whoever is coming: the dead machines along the way are cover.
// The machines are Cisguard's (rollers, toasters) and planetary defence's
// drones, a different mix on each floor. At the top, the hatch onto the roof
// is the way out. The ground floor's door, the way the party came in, is a
// way out too, and clears nothing.
//
// Invented, to Doug's brief (2026-11-22): a vertical climb up alternating
// staircases to the top, turrets down the hallways between them, and the
// machines of Cisguard and the drones back again in mixtures per floor.
const TOWER = {
  W: 24,             // tiles: the walls are the outermost columns
  STOREY: 6,         // tiles from one floor to the next
  FLOORS: 8,         // the ground floor and seven above it; the top one has the hatch
};
function buildTower() {
  const { W, STOREY, FLOORS } = TOWER;
  const H = 2 + (FLOORS - 1) * STOREY + STOREY; // ground, the storeys, and the roof over the top floor
  const lv = new Level(W, H);
  lv.name = PLACES.tower;
  lv.banner = PLACES.tower;
  lv.backdrop = 'tower';
  lv.vertical = true;
  lv.wallLeft = 1;
  lv.wallRight = W - 1;
  const rand = makeRng(7333);
  const surface = (i) => H - 2 - i * STOREY; // the row each floor stands on

  // Walls, floors, and the dark panelling behind, with windows here and
  // there onto the burning land.
  for (let y = 0; y < H; y++) {
    lv.set(lv.fg, 0, y, T.FAC_BLOCK);
    lv.set(lv.fg, W - 1, y, T.FAC_BLOCK);
    for (let x = 1; x < W - 1; x++) lv.set(lv.bg, x, y, T.FAC_WALL);
  }
  for (let x = 1; x < W - 1; x++) {
    lv.set(lv.fg, x, H - 2, T.FAC_FLOOR);
    lv.set(lv.fg, x, H - 1, T.FAC_BASE);
    lv.set(lv.fg, x, 0, T.FAC_CEILING);
  }
  for (let i = 1; i < FLOORS; i++) {
    // The grating the flight below comes up through: at the right on odd floors, the left on even ones.
    const grate = i % 2 ? [W - 4, W - 2] : [1, 3];
    for (let x = 1; x < W - 1; x++) lv.set(lv.fg, x, surface(i), x < grate[0] || x > grate[1] ? T.FAC_FLOOR : T.GRATE);
  }
  for (let i = 0; i < FLOORS; i++) {
    const top = surface(i) - STOREY + 1; // the first open row under the floor above
    // Windows: a pair of panes, glass gone, two of them along each storey.
    for (const wx of [5 + Math.floor(rand() * 4), 14 + Math.floor(rand() * 4)]) {
      for (const dy of [1, 2]) for (const dx of [0, 1]) lv.set(lv.bg, wx + dx, top + dy, T.EMPTY);
      lv.set(lv.bg, wx + Math.floor(rand() * 2), surface(i) - 1, T.SHARDS);
    }
    // Banks of dead screens, and cables down from the ceiling.
    for (let x = 2; x < W - 2; x++) {
      if (lv.get(lv.bg, x, top + 1) === T.FAC_WALL && rand() < 0.18) lv.set(lv.bg, x, top + 2, rand() < 0.1 ? T.SCREEN_STATIC : T.SCREEN_DEAD);
      if (rand() < 0.22) lv.set(lv.bg, x, top, T.CABLE_HANG);
      if (rand() < 0.15 && lv.get(lv.bg, x, surface(i) - 1) === T.FAC_WALL) lv.set(lv.bg, x, surface(i) - 1, T.CABLE_FLOOR);
    }
  }

  // The flights. On even floors the hallway runs to the right and the steps
  // climb toward the right wall; on odd floors, the other way. Each step
  // is a tile up and a tile across, filled in under it.
  const STEPS = STOREY - 1;
  const flightStart = (i) => (i % 2 === 0 ? W - 2 - STEPS + 1 : STEPS); // the lowest step's column
  for (let i = 0; i < FLOORS - 1; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    for (let j = 1; j <= STEPS; j++) {
      const x = flightStart(i) + dir * (j - 1);
      lv.set(lv.fg, x, surface(i) - j, T.FAC_FLOOR);
      for (let y = surface(i) - j + 1; y < surface(i); y++) lv.set(lv.fg, x, y, T.FAC_BASE);
    }
  }

  // What is on each floor, along the hallway from where the party comes in
  // to the foot of the next flight. `at` is tiles along that way from the
  // far end of the grating (or, on the ground floor, from the door).
  // blocks:  dead machines, [at, `w` wide, `h` high]: cover, and a toaster's perch
  // gun:     a gun hung from the ceiling over the foot of the next flight
  // roller, toaster (on the machine before it), drones (`n` of them, a swarm)
  const FLOORPLAN = [
    { blocks: [[7, 2, 1]], roller: [11, 13], gun: false },
    { blocks: [[6, 2, 1]], roller: [10], gun: true },
    { blocks: [[4, 1, 2], [9, 2, 1]], toaster: [4], roller: [12], gun: true },
    { blocks: [[7, 2, 1]], drones: [[9, 3]], gun: true },
    { blocks: [[3, 1, 2], [9, 1, 2]], toaster: [3, 9], roller: [6, 12], gun: false },
    { blocks: [[5, 2, 1], [10, 1, 2]], toaster: [10], drones: [[7, 3]], gun: true },
    { blocks: [[4, 2, 1], [10, 2, 1]], roller: [7, 8], toaster: [4], drones: [[10, 2]], gun: true },
    { blocks: [[6, 2, 1], [11, 2, 1]], roller: [9], drones: [[5, 3]], gun: true, hatch: true },
  ];
  for (const [i, plan] of FLOORPLAN.entries()) {
    const dir = i % 2 === 0 ? 1 : -1;
    const start = i === 0 ? 2 : dir > 0 ? 4 : W - 5; // where the hallway begins
    const along = (at) => start + dir * at;            // a tile `at` along it
    const feet = surface(i);
    for (const [at, w, h] of plan.blocks) {
      for (let dx = 0; dx < w; dx++) for (let dy = 1; dy <= h; dy++) lv.set(lv.fg, along(at) + dir * dx, feet - dy, T.FAC_BLOCK);
    }
    for (const at of plan.roller || []) lv.beastSpots.push({ kind: 'roller', x: along(at) * TILE + 3, y: feet * TILE });
    for (const at of plan.toaster || []) {
      const block = plan.blocks.find(([b]) => b === at);
      lv.beastSpots.push({ kind: 'toaster', x: along(at) * TILE + 1, y: (feet - (block ? block[2] : 0)) * TILE });
    }
    for (const [at, n] of plan.drones || []) {
      for (let d = 0; d < n; d++) lv.beastSpots.push({ kind: 'drone', x: along(at) * TILE + (d - n / 2) * 14, y: (feet - 3) * TILE + (d % 2) * 8, pack: `tower${i}` });
    }
    if (plan.gun) {
      // On a bracket from the ceiling, two tiles out from the foot of the flight, facing back down the hallway.
      const gx = i === FLOORS - 1 ? 4 : flightStart(i) - dir * 2;
      const ceiling = feet - STOREY + 1;
      for (let y = ceiling; y < feet - 3; y++) lv.set(lv.bg, gx, y, T.CABLE_HANG);
      lv.set(lv.fg, gx, feet - 3, T.FAC_BLOCK);
      lv.beastSpots.push({ kind: 'turret', x: gx * TILE + 2, y: (feet - 3) * TILE });
    }
    if (plan.hatch) {
      // The hatch onto the roof: a ladder up the wall at the far end, and the way out at its top.
      for (let y = feet - STOREY + 1; y < feet; y++) lv.set(lv.bg, 2, y, T.LADDER);
      lv.exitRect = { x0: 1 * TILE, x1: 3 * TILE, y0: (feet - 3) * TILE, y1: feet * TILE };
    }
  }

  // Scrap for Jasper, on every floor.
  for (let i = 0; i < FLOORS; i++) {
    const dir = i % 2 === 0 ? 1 : -1, start = i === 0 ? 2 : dir > 0 ? 4 : W - 5;
    for (const at of [1, 8]) {
      const tx = start + dir * at;
      let y = surface(i) - 1;
      while (y > 0 && lv.solidAt(tx, y)) y--;
      lv.debrisSpots.push({ x: tx * TILE + 4, y: (y + 1) * TILE - 8, variant: (i + at) % DEBRIS_VARIANTS });
    }
  }

  lv.spawn = { x: 2 * TILE + 3, y: (H - 5) * TILE };
  lv.exitX = Infinity;                 // the way out is the hatch at the top (exitRect)
  lv.exitLeftX = 2 * TILE;             // and the door the party came in by, on the ground floor only
  lv.exitLeftBelow = (H - 2 - STOREY) * TILE;
  lv.music = null;
  lv.clanks = true;                    // heard as the party comes in (main.js)
  // Which floor something is on, from where its feet are: 0 for the ground
  // floor. Someone on a flight of steps is still on the floor it rises
  // from, until they are standing on the one above. What is on a floor
  // waits until the party is on it (world.js, inSight).
  const ground = surface(0) * TILE, storey = STOREY * TILE;
  lv.floorOf = (feet) => Math.max(0, Math.floor((ground - feet + 0.5) / storey));
  lv.floorSurface = (floor) => ground - floor * storey; // where feet are, standing on a floor (the camera goes by it)
  return lv;
}

// The roof of the tower, where Walter is waiting. A flat roof open at
// each end, with a long drop off either edge (a fall, like any pit: Doug's
// brief, 2026-11-22), the stump of the mast in the middle and crates the
// party can get behind: cover from his blood theft, which needs a clear line
// to whoever it takes from. Fire on the horizon all round, and the
// Returners' ships in the sky with their landing lights blinking
// (backdrop.js, 'roof'). No way out: the fight ends when he does. What he
// does is in world.js (WALTER). Invented, to Doug's brief (2026-11-22).
function buildTowerRoof() {
  const W = 26, EDGE = 2; // the roof, and EDGE tiles of nothing beyond it at each end
  const k = streetKit(PLACES.roof, W, 6121, [T.FAC_FLOOR, T.FAC_BASE]);
  const lv = k.lv;
  lv.kind = 'walter';
  lv.banner = PLACES.roof;
  lv.backdrop = 'roof';
  lv.music = 'walter';
  // Off either edge, nothing: the burning land a long way below.
  k.gap(0, EDGE);
  k.gap(W - EDGE, EDGE);
  lv.roofEdge = { x0: EDGE * TILE, x1: (W - EDGE) * TILE };
  // The mast's stump, and the mast going up behind into the sky.
  const MAST = W / 2;
  k.solid(T.FAC_BLOCK, MAST - 1, 2, 2, 2);
  for (let y = 1; y < k.FLOOR - 2; y++) lv.set(lv.bg, MAST, y, T.BEACON_MAST);
  lv.set(lv.bg, MAST, 0, T.BEACON_LAMP);
  // Crates to get behind, and vents to stand on.
  k.solid(T.CRATE, 6, 2, 1, 2);
  k.solid(T.CRATE, W - 7, 2, 1, 2);
  k.solid(T.FAC_BLOCK, 9, 1);
  k.solid(T.FAC_BLOCK, W - 10, 1);
  // The hatch the party came up through.
  lv.set(lv.bg, 3, k.FLOOR - 1, T.LADDER_TOP);
  k.debris([4, 10, 16, 21]);
  lv.beastSpots.push({ kind: 'walter', x: (W - 6) * TILE, y: k.FLOOR * TILE });
  lv.roofY = k.FLOOR * TILE;           // where the fire he calls burns, and his ring rolls
  lv.spawn = { x: 4 * TILE, y: (k.FLOOR - 2) * TILE };
  lv.exitX = Infinity;
  lv.exitLeftX = null;
  return lv;
}

// ---- the ships at the ancient port ------------------------------------------
// Once Walter is dead the Returners' ships sit on the port's pad, each
// beside a launch tower (overworld.js, "the ships"). Driving the Orion into
// a tower is a fight on foot across the pad to its foot (buildLaunch),
// where two support beams hold it up; bringing both down topples it, and
// the dust and the noise bring a sandworm up under the ship beside it. The
// last ship is taken instead: the party fights its way across the pad to
// the foot of it (buildApproach), the Orion rams the hull,
// and the party fights through the inside to the bridge (buildShip).
// Returner soldiers keep coming in from the left (`stream`) until it is
// over. Doug's brief (2026-12-19); the layouts and numbers are invented.

// The open pad, and its cover: what both fights outside a ship are laid out on.
function padKit(name, W, seed) {
  const k = streetKit(name, W, seed, [T.STREET, T.GROUND]);
  const lv = k.lv;
  lv.backdrop = 'burning';
  lv.banner = name;
  lv.wallLeft = 1;
  lv.wallRight = W - 1;
  lv.exitX = Infinity;
  lv.exitLeftX = null;
  lv.spawn = { x: 3 * TILE, y: (k.FLOOR - 3) * TILE };
  // Soldiers keep coming in from just off the left of the screen.
  lv.stream = { kind: 'soldier', every: 330, max: 2, floor: k.FLOOR * TILE };
  // Floodlight poles, long dead, along the pad.
  for (let x = 6; x < W - 12; x += 13) k.deadLamp(x);
  return k;
}

function buildLaunch() {
  const W = 64;
  const k = padKit(PLACES.launch, W, 4471);
  const lv = k.lv, FLOOR = k.FLOOR;
  lv.kind = 'launch';
  // Cover: broken slabs and the Returners' crates.
  k.solid(T.SLAB, 10, 1, 2, 1);
  k.solid(T.CRATE, 17, 2, 1, 2);
  k.solid(T.SLAB, 24, 1, 3, 1);
  k.solid(T.CRATE, 31, 1);
  k.solid(T.CRATE, 37, 2, 1, 2);
  k.solid(T.SLAB, 43, 1, 2, 1);
  for (const tx of [14, 21, 28, 34, 41, 46]) lv.beastSpots.push({ kind: 'soldier', x: tx * TILE + 3, y: FLOOR * TILE });
  k.debris([8, 13, 20, 27, 35, 42, 49]);
  // The tower: its body going up out of sight, with girders crossing it,
  // and a support beam braced against it on each side.
  const TOWER_X = W - 9;
  for (let y = 0; y < FLOOR; y++) {
    for (let x = TOWER_X; x < TOWER_X + 3; x++) lv.set(lv.bg, x, y, x === TOWER_X + 1 && y % 3 === 1 ? T.GIRDER : T.TOWER);
  }
  lv.beastSpots.push({ kind: 'beam', x: (TOWER_X - 4) * TILE, y: FLOOR * TILE, lean: 1 });
  lv.beastSpots.push({ kind: 'beam', x: (TOWER_X + 5) * TILE, y: FLOOR * TILE, lean: -1 });
  return lv;
}

// The last ship: open pad all the way to the foot of it, with crates for
// cover, soldiers in three pairs behind them and two more in front of the
// first, and the guns on its hull.
function buildApproach() {
  const W = 62;
  const k = padKit(PLACES.approach, W, 2713);
  const lv = k.lv, FLOOR = k.FLOOR;
  lv.kind = 'approach';
  k.solid(T.SLAB, 9, 1, 2, 1);
  k.solid(T.CRATE, 27, 1);
  k.solid(T.SLAB, 40, 1, 2, 1);
  for (const tx of [11, 14]) lv.beastSpots.push({ kind: 'soldier', x: tx * TILE + 3, y: FLOOR * TILE });
  for (const [tx, guards] of [[18, [21, 23]], [32, [35, 37]], [45, [48, 50]]]) {
    k.solid(T.CRATE, tx, 2, 1, 2);
    for (const g of guards) lv.beastSpots.push({ kind: 'soldier', x: g * TILE + 3, y: FLOOR * TILE });
  }
  k.debris([6, 12, 16, 25, 30, 38, 43, 52]);
  // The ship's hull, filling the far end, with two guns on it, one above the other.
  const HULL = W - 6;
  for (let y = 2; y < FLOOR; y++) for (let x = HULL; x < W; x++) lv.set(lv.fg, x, y, T.FAC_BLOCK);
  for (let y = 0; y < 2; y++) for (let x = HULL + 2; x < W; x++) lv.set(lv.fg, x, y, T.FAC_BLOCK);
  for (const up of [5, 9]) {
    lv.set(lv.fg, HULL - 1, FLOOR - up, T.FAC_BLOCK); // its bracket
    lv.beastSpots.push({ kind: 'turret', x: (HULL - 1) * TILE + 2, y: (FLOOR - up) * TILE });
  }
  lv.guns = SHARP_GUNS;
  lv.exitX = (HULL - 2) * TILE; // the foot of the ship
  return lv;
}

// Inside the last ship, from the breach the Orion made to the bridge. A
// long corridor with a low ceiling, black and sleek, sparse and military
// (gloss-black panels, conduits along the top, a grating underfoot, access
// panels in hazard stripes now and then), with guns hung from the ceiling, soldiers,
// and three laser walls. Each wall is powered from a node on the far side
// of it, near enough for anyone who shoots to hit from this side (a laser
// wall lets shots through, not people), and whoever has only a blade or
// Squishy knocks a loose power cell into it (world.js, updateCells; Doug,
// 2026-12-26: a party without a long shot had no way on). The breach is a
// way back out to the map. Reaching the bridge clears it. Doug's brief
// (2026-12-19); the layout is invented.
const SHIP_LASERS = [[28, 31, 2], [58, 61, 4], [84, 86, 1]]; // [the wall's tile, the node's tile, how far below the ceiling the node is]
function buildShip() {
  const W = 96;
  const k = streetKit(PLACES.shipInside, W, 5512, [T.SHIP_FLOOR, T.SHIP_BASE]);
  const lv = k.lv, FLOOR = k.FLOOR, CEIL = FLOOR - 6; // the ceiling's row: five tiles of headroom under it
  lv.kind = 'ship';
  lv.banner = PLACES.shipInside;
  lv.backdrop = 'subway'; // nothing shows: the walls fill the view
  lv.wallLeft = 1;
  for (let x = 0; x < W; x++) {
    for (let y = 0; y <= CEIL; y++) lv.set(lv.fg, x, y, T.SHIP_CEILING);
    for (let y = CEIL + 1; y < FLOOR; y++) lv.set(lv.bg, x, y, T.SHIP_WALL);
    lv.set(lv.bg, x, CEIL + 1, x % 11 === 5 ? T.SHIP_STRIP : T.SHIP_CONDUIT); // conduits along the top, a light now and then
    if (x % 9 === 4) lv.set(lv.bg, x, FLOOR - 2, T.SHIP_PANEL);               // and an access panel every so often
  }
  // The breach the Orion tore in the hull, where the party comes in.
  for (let y = CEIL + 1; y < FLOOR; y++) lv.set(lv.bg, 1, y, T.EMPTY);
  for (let y = CEIL + 2; y < FLOOR - 1; y++) lv.set(lv.bg, 2, y, T.EMPTY);
  // Cover.
  for (const [x, h] of [[13, 1], [21, 2], [40, 1], [47, 2], [70, 1], [76, 2]]) k.solid(T.SHIP_BLOCK, x, h, 1, h);
  // Guns on brackets from the ceiling, facing back down the corridor.
  lv.guns = SHIP_GUNS;
  for (const gx of [19, 46, 74]) {
    lv.set(lv.fg, gx, CEIL + 1, T.SHIP_BLOCK);
    lv.beastSpots.push({ kind: 'turret', x: gx * TILE + 2, y: (CEIL + 2) * TILE + 8 });
  }
  for (const tx of [10, 16, 24, 38, 43, 52, 66, 69, 79, 92]) lv.beastSpots.push({ kind: 'soldier', x: tx * TILE + 3, y: FLOOR * TILE });
  // The laser walls, floor to ceiling, and the node behind each.
  for (const [wx, nx, down] of SHIP_LASERS) {
    lv.walls.push({ x0: wx, x1: wx, y0: CEIL + 1, y1: FLOOR - 1, on: true, laser: true });
    lv.beastSpots.push({ kind: 'node', x: nx * TILE + 3, y: (CEIL + 1 + down) * TILE + 10, wall: lv.walls.length - 1 });
    lv.cellSpots.push({ x: (wx + 1) * TILE + 2, y: FLOOR * TILE - 12, wall: lv.walls.length - 1 });
  }
  k.debris([5, 12, 22, 26, 36, 44, 55, 65, 72, 82, 90]); // loose fittings, for Jasper
  lv.spawn = { x: 3 * TILE, y: (FLOOR - 3) * TILE };
  lv.exitLeftX = 2 * TILE;     // back out through the breach
  lv.exitX = (W - 3) * TILE;   // the bridge
  lv.lowCeiling = true;        // soldiers keep their jets off in here (world.js)
  return lv;
}

// The bridge of the ship, on the way up to Soltaris: no fight, nothing to
// leave by. The party has the run of it for a day; whoever is on screen is
// Jasper, and there is no attacking or ability here (main.js, "the
// bridge"). The corridor's black panels, a high ceiling, walls of big
// screens, windows onto the stars (the backdrop, 'space', drawn through
// holes in the wall), an angular bow of glass at the right-hand end with
// the navigation console in it, three consoles, each with a part of what the
// ship knows about Soltaris (text.js, DECK), and the medical station with
// the field crystal kit, all four marked as the map marks a place to go,
// and three more consoles for show. The rest of the party stands
// about where `crew` puts them: someone at each spot, in order, facing the
// way it says. Seeing to all four is the way out. Doug's brief
// (2026-12-21); the layout is invented.
const DECK_CONSOLES = [7, 21, 31];          // tiles
const DECK_MEDICAL = 26;                    // the medical station's tile
export const DECK_PANELS = [[18, 'comms'], [34, 'status'], [43, 'nav']]; // [tile, what it says]; the last is in the bow, and flies the ship
const DECK_CREW = [[4, 1], [11, -1], [16, 1], [24, -1], [28, 1], [36, 1], [39, -1]]; // [tile, facing]
// With `landed` it is the same bridge still down on the pad at the ancient
// port, for the cutscene of it lifting off (main.js, "the lift-off"):
// Throme out of the windows, nothing to read, and the crew by the bow,
// where the view is.
const DECK_LANDED = [[39, -1], [37, 1], [35, 1], [36, 1], [24, -1], [16, 1], [11, -1], [4, 1]];
const DECK_BOW = 34; // the bow's outside edge would cross the top of the screen at this tile, and slopes down a tile for a tile
export function buildDeck(crew = [], landed = false) {
  const W = 50;
  const k = streetKit(PLACES.deck, W, 6120, [T.SHIP_FLOOR, T.SHIP_BASE]);
  const lv = k.lv, FLOOR = k.FLOOR, CEIL = 3; // the ceiling's bottom row: nine tiles of headroom
  lv.kind = 'deck';
  lv.banner = PLACES.deck;
  lv.backdrop = landed ? 'liftoff' : 'space';
  lv.risen = 0; // pixels the land has dropped away outside (landed)
  lv.peaceful = true;
  lv.wallLeft = 1;
  lv.wallRight = DECK_PANELS[DECK_PANELS.length - 1][0] + 2; // no further than the tile past the console in the bow, under the glass
  // The bow is the right-hand end: the hull slopes down to a point there,
  // and from the ceiling to the floor the slope is glass, with whatever is
  // outside (the backdrop) past it. The roof is one tile thick, with the
  // outside over it (Doug, 2026-12-25).
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < lv.height; y++) {
      const edge = DECK_BOW + y; // the bow's outside edge on this row
      if (y >= FLOOR) {
        const tip = DECK_BOW + FLOOR;
        lv.set(lv.fg, x, y, x < tip ? (y === FLOOR ? T.SHIP_FLOOR : T.SHIP_BASE) : x === tip ? (y === FLOOR ? T.SHIP_PROW : T.SHIP_PROW_UNDER) : T.EMPTY);
      } else if (y <= CEIL) {
        if (y === CEIL && x <= edge) lv.set(lv.fg, x, y, x < edge ? T.SHIP_HULL : T.SHIP_PROW);
      } else if (x === edge) lv.set(lv.fg, x, y, y % 3 === 0 ? T.SHIP_GLASS_STRUT : T.SHIP_GLASS);
      else if (x === edge - 1) lv.set(lv.bg, x, y, T.SHIP_GLASS_IN);
      else if (x < edge - 1) lv.set(lv.bg, x, y, y > CEIL + 1 ? T.SHIP_WALL : x % 7 === 3 ? T.SHIP_STRIP : T.SHIP_CONDUIT);
    }
  }
  const fill = (x0, y0, w, h, id) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) lv.set(lv.bg, x, y, id); };
  // Windows: holes in the wall, the stars behind.
  fill(3, CEIL + 3, 4, 4, T.EMPTY);
  fill(14, CEIL + 3, 3, 3, T.EMPTY);
  fill(24, CEIL + 3, 3, 3, T.EMPTY);
  // The pilot's seat, in the bow at the navigation console: both far enough
  // back that whoever stands up does not hit their head on the glass (Doug).
  lv.set(lv.bg, 41, FLOOR - 1, T.SHIP_SEAT);
  // Walls of screens.
  fill(8, CEIL + 2, 5, 4, T.SHIP_DISPLAY);
  fill(18, CEIL + 2, 5, 3, T.SHIP_DISPLAY);
  fill(28, CEIL + 2, 7, 4, T.SHIP_DISPLAY);
  fill(18, CEIL + 6, 2, 2, T.SHIP_DISPLAY);
  fill(33, CEIL + 7, 2, 2, T.SHIP_DISPLAY);
  for (const x of [10, 26, 36]) lv.set(lv.bg, x, FLOOR - 2, T.SHIP_PANEL);
  // The consoles the party reads.
  lv.consoles = DECK_CONSOLES.map((tx) => {
    lv.set(lv.bg, tx, FLOOR - 1, T.SHIP_CONSOLE);
    return { x: tx * TILE, y: FLOOR * TILE, read: false };
  });
  // And the medical station, which has to be seen to as well: the field crystal kit (text.js, DECK.kit).
  lv.set(lv.bg, DECK_MEDICAL, FLOOR - 1, T.SHIP_MEDICAL);
  lv.consoles.push({ x: DECK_MEDICAL * TILE, y: FLOOR * TILE, read: false, kit: true });
  // The rest are the ship's own business: they say what it is doing
  // (text.js, DECK.panels), and nothing comes of reading them.
  lv.panels = DECK_PANELS.map(([tx, says]) => {
    lv.set(lv.bg, tx, FLOOR - 1, T.SHIP_CONSOLE);
    return { x: tx * TILE, y: FLOOR * TILE, says };
  });
  const spots = landed ? DECK_LANDED : DECK_CREW;
  for (const [i, who] of crew.slice(0, spots.length).entries()) {
    const [tx, facing] = spots[i];
    lv.npcs.push({ who, x: tx * TILE, y: FLOOR * TILE, facing });
  }
  lv.spawn = { x: 20 * TILE, y: (FLOOR - 3) * TILE };
  lv.exitX = lv.pixelWidth + TILE; // no way out at the far end: the consoles are the way
  lv.music = landed ? 'burning' : 'title'; // the crystal theme: quiet, for once
  if (landed) for (const k of lv.consoles) k.read = true;
  return lv;
}

// ---- inside Soltaris ----
// The passages, the offices, the ways to the overrides, and wherever the
// party is when a searchlight finds it: black glass walls, ribs and pipework,
// and the assemblers that built the place (world.js, ASSEMBLERS). They come out of
// access panels in the wall, which rattle first, and some of the pipework
// blows up if anyone goes near. Doug's brief (2026-12-21); the layouts are
// invented.
function solKit(name, W, seed) {
  const k = streetKit(name, W, seed, [T.SOL_FLOOR, T.SOL_BASE]);
  const lv = k.lv, FLOOR = k.FLOOR, CEIL = 3; // the ceiling's bottom row: nine tiles of headroom
  lv.backdrop = 'subway'; // nothing shows: the walls fill the view
  for (let x = 0; x < W; x++) {
    for (let y = 0; y <= CEIL; y++) lv.set(lv.fg, x, y, y === CEIL ? T.SOL_CEILING : T.SOL_BASE);
    for (let y = CEIL + 1; y < FLOOR; y++) lv.set(lv.bg, x, y, x % 8 === 0 ? T.SOL_RIB : T.SOL_WALL);
    lv.set(lv.bg, x, CEIL + 1, x % 8 === 4 ? T.SOL_LIGHT : T.SOL_PIPES);
  }
  // An access panel at tile `tx`, and what comes out of it, one at a time.
  // It opens when someone comes near, or `delay` ticks in, if given.
  k.panel = (tx, brood, delay = null) => lv.beastSpots.push({ kind: 'panel', x: tx * TILE, y: FLOOR * TILE, brood, delay });
  // The same in the ceiling, two tiles wide: a duct, which riggers come out of.
  k.duct = (tx, brood, delay = null) => lv.beastSpots.push({ kind: 'panel', roof: true, x: tx * TILE, y: (CEIL + 1) * TILE, brood, delay });
  // A pipe the whole height of the hall, a bulb in each half of it.
  k.conduit = (tx) => {
    const top = (CEIL + 1) * TILE, bottom = FLOOR * TILE, middle = (top + bottom) / 2;
    lv.conduits.push({ x: tx * TILE + 8, top, bottom, bulbs: [middle - 36, middle + 36] });
  };
  k.stands = (kind, tx) => lv.beastSpots.push({ kind, x: tx * TILE, y: FLOOR * TILE });
  k.blocks = (list) => { for (const [x, h] of list) k.solid(T.SOL_BLOCK, x, h, 1, h); };
  lv.exitLeftX = 2 * TILE;
  return k;
}

// The four passages, by half and number (soltaris.js, `passage`): what
// stands in each, [tile, height]; the conduits' tiles; the panels, and the
// ducts, [tile, what comes out]; and what is there already. The second of
// each half is the harder. They fill again every time they are gone into.
// Every fight on the way to Genesis has a fabricator in it, menders, and (but
// for the offices) one rigger; they are long, so that it all comes a little
// at a time (both Doug, 2026-12-22).
const PASSAGES = {
  b1: {
    blocks: [[14, 1], [26, 1], [40, 2], [56, 1], [70, 2], [84, 1]], conduits: [10, 20, 33, 46, 62, 77, 86],
    panels: [[22, ['builder', 'mender', 'builder', 'builder']], [66, ['builder', 'builder', 'mender', 'mender']]], ducts: [[48, ['rigger']]],
    stands: [['fabricator', 52]], debris: [6, 15, 23, 31, 39, 47, 55, 63, 71, 79, 87],
  },
  a1: {
    blocks: [[12, 2], [24, 1], [42, 1], [58, 2], [72, 1], [86, 1]], conduits: [8, 18, 30, 47, 64, 79, 83],
    panels: [[28, ['builder', 'builder', 'mender', 'mender']], [68, ['builder', 'mender', 'builder', 'builder']]], ducts: [[38, ['rigger']]],
    stands: [['fabricator', 50]], debris: [6, 14, 22, 30, 38, 46, 54, 62, 70, 78, 87],
  },
  b2: {
    blocks: [[13, 1], [28, 2], [44, 1], [60, 2], [76, 1], [86, 1]], conduits: [9, 19, 32, 40, 54, 70, 82],
    panels: [[23, ['builder', 'mender', 'builder', 'builder']], [66, ['builder', 'builder', 'mender', 'mender']]], ducts: [[36, ['rigger']]],
    stands: [['fabricator', 49], ['mender', 57]], debris: [6, 14, 22, 30, 38, 46, 54, 62, 70, 78, 87],
  },
  a2: {
    blocks: [[11, 1], [25, 2], [39, 1], [55, 2], [71, 2], [85, 1]], conduits: [8, 18, 31, 44, 60, 76, 80],
    panels: [[21, ['builder', 'builder', 'mender', 'mender']], [66, ['builder', 'mender', 'builder', 'builder']]], ducts: [[50, ['rigger']]],
    stands: [['fabricator', 35], ['mender', 47]], debris: [6, 14, 22, 30, 38, 46, 54, 62, 70, 78, 86],
  },
};
export function buildPassage(id, fromRight = false) {
  const W = 96, P = PASSAGES[id];
  const k = solKit(PLACES.passage, W, 8800 + id.charCodeAt(0) * 7 + Number(id[1])), lv = k.lv;
  lv.kind = 'passage';
  lv.banner = PLACES.passage;
  k.blocks(P.blocks);
  for (const tx of P.conduits) k.conduit(tx);
  for (const [tx, brood] of P.panels) k.panel(tx, brood);
  for (const [tx, brood] of P.ducts) k.duct(tx, brood);
  for (const [kind, tx] of P.stands) k.stands(kind, tx);
  k.debris(P.debris);
  lv.spawn = { x: (fromRight ? W - 5 : 4) * TILE, y: (k.FLOOR - 3) * TILE };
  return lv;
}

// The six offices, by section (soltaris.js, `office`): rooms off the
// hallways that nobody has to go into, for the crystal in the cabinet at the
// far end. What a passage has, over two thirds of the length: a fabricator,
// panels, conduits and menders, the later ones harder, but no rigger (Doug,
// 2026-12-24: there would be nothing for one to hang from in an office). `desks`,
// two tiles wide and one high, to crouch behind; `racks`, two high, to stand
// behind. The way in is a way out, whenever the party has seen enough, and
// clears nothing: it all fills again. The door at the far end stays shut
// until the cabinet has been knocked over (world.js, topple), which any hit
// does, and that finishes the office for good. Doug's brief (2026-12-24):
// in place of lockers lying about, racks and banks of equipment, desks for
// cover, computer debris, the passages' mix of enemies, a cabinet to
// overturn, and being able to look in and leave. The layouts and the numbers
// are invented.
const OFFICE_W = 64;
const OFFICES = {
  a0: {
    desks: [10, 19, 33, 45], racks: [26, 51], banks: [[8, 6], [17, 5], [29, 8], [43, 7]], conduits: [14, 30, 48],
    panels: [[22, ['builder', 'mender', 'builder']], [41, ['builder', 'builder']]], stands: [['fabricator', 38]],
  },
  b0: {
    desks: [9, 22, 30, 44], racks: [17, 40], banks: [[7, 7], [20, 7], [33, 5], [46, 6]], conduits: [13, 27, 49],
    panels: [[19, ['builder', 'builder']], [37, ['builder', 'mender', 'builder']]], stands: [['fabricator', 35]],
  },
  a1: {
    desks: [11, 24, 38, 48], racks: [18, 31, 44], banks: [[9, 7], [21, 8], [34, 6], [46, 5]], conduits: [8, 21, 35, 51],
    panels: [[15, ['builder', 'mender', 'builder']], [41, ['builder', 'builder', 'mender']]], stands: [['fabricator', 34]],
  },
  b1: {
    desks: [13, 21, 35, 47], racks: [10, 29, 42], banks: [[12, 6], [24, 5], [31, 9], [45, 6]], conduits: [17, 26, 39, 51],
    panels: [[24, ['builder', 'builder', 'mender']], [45, ['builder', 'mender', 'builder']]], stands: [['fabricator', 38]],
  },
  a2: {
    desks: [9, 20, 34, 46], racks: [15, 27, 41, 51], banks: [[7, 6], [18, 8], [30, 7], [43, 7]], conduits: [12, 24, 38, 49],
    panels: [[17, ['builder', 'mender', 'builder']], [44, ['builder', 'builder', 'mender', 'builder']]], stands: [['fabricator', 32], ['mender', 48]],
  },
  b2: {
    desks: [12, 25, 32, 45], racks: [8, 20, 38, 50], banks: [[10, 7], [22, 8], [34, 6], [43, 6]], conduits: [16, 29, 41, 53],
    panels: [[22, ['builder', 'builder', 'mender', 'builder']], [43, ['builder', 'mender', 'builder']]], stands: [['fabricator', 36], ['mender', 47]],
  },
};
export function buildOffice(id) {
  const W = OFFICE_W, P = OFFICES[id];
  const seed = 8990 + id.charCodeAt(0) * 7 + Number(id[1]);
  const k = solKit(PLACES.office, W, seed), lv = k.lv, FLOOR = k.FLOOR, rand = makeRng(seed + 1);
  lv.kind = 'office';
  lv.banner = PLACES.office;
  // Along the walls: banks of equipment, a row of screens over them.
  for (const [x, w] of P.banks) {
    for (let i = 0; i < w; i++) {
      for (let up = 1; up <= 5; up++) lv.set(lv.bg, x + i, FLOOR - up, up === 4 ? T.OF_BANK_B : T.OF_BANK);
    }
  }
  // What stands on a desk, or lies on the floor, is in the layer in front,
  // so that the banks show behind it. It is not solid.
  for (const [i, x] of P.desks.entries()) {
    k.solid(T.OF_DESK, x, 1);
    k.solid(T.OF_DESK_R, x + 1, 1);
    lv.set(lv.fg, x + (i % 2), FLOOR - 2, rand() < 0.5 ? T.OF_MONITOR : T.OF_MONITOR_DEAD);
  }
  for (const x of P.racks) {
    k.solid(T.OF_RACK_TOP, x, 2);
    k.solid(T.OF_RACK, x, 1);
  }
  for (const tx of P.conduits) k.conduit(tx);
  for (const [tx, brood] of P.panels) k.panel(tx, brood);
  for (const [kind, tx] of P.stands) k.stands(kind, tx);
  // Computer parts all over: most only lie there, and plenty can be thrown.
  for (let x = 4; x < W - 10; x++) {
    if (!lv.get(lv.fg, x, FLOOR - 1) && rand() < 0.4) lv.set(lv.fg, x, FLOOR - 1, rand() < 0.5 ? T.OF_CLUTTER : T.OF_CLUTTER_B);
  }
  k.debris([5, 7, 12, 16, 19, 23, 28, 32, 36, 40, 43, 47, 50, 53]);
  lv.beastSpots.push({ kind: 'cabinet', x: (W - 8) * TILE, y: FLOOR * TILE });
  lv.farDoor = { x: W - 3, y: FLOOR - 2 };
  lv.set(lv.bg, W - 3, FLOOR - 2, T.OF_DOOR_TOP);
  lv.set(lv.bg, W - 3, FLOOR - 1, T.OF_DOOR);
  lv.exitX = (W - 3) * TILE;
  lv.spawn = { x: 4 * TILE, y: (FLOOR - 3) * TILE };
  return lv;
}

// Caught in a searchlight: a stretch of the same, a way out at each end,
// three panels, one of them already rattling, a duct with a rigger in it, and a
// fabricator in the way to either end (Doug, 2026-12-22: it was too easy to
// run past everything). `rand` returns numbers in [0, 1).
export function buildSpotted(rand = Math.random) {
  const W = 88;
  const k = solKit(PLACES.spotted, W, 8900), lv = k.lv;
  lv.kind = 'ambush';
  k.blocks([[12, 1], [24, 1], [36, 1], [51, 1], [63, 1], [75, 1]]);
  const spots = [9, 16, 21, 32, 40, 48, 55, 67, 71, 79];
  for (let i = spots.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [spots[i], spots[j]] = [spots[j], spots[i]];
  }
  const broods = [['builder', 'mender', 'builder'], ['builder', 'builder', 'mender'], ['builder', 'mender', 'builder']];
  for (const [i, brood] of broods.entries()) k.panel(spots[i], brood, i ? null : 20);
  for (const tx of spots.slice(3, 8)) k.conduit(tx);
  k.duct(rand() < 0.5 ? 18 : 68, ['rigger']);
  k.stands('fabricator', 27);
  k.stands('fabricator', 59);
  k.debris([6, 14, 20, 30, 38, 46, 53, 61, 69, 77, 83]);
  lv.spawn = ambushSpawn(lv, W / 2);
  return lv;
}

// The way to an override, one from each half: a longer passage with no let-up.
// Builders keep walking in from off the screen, both sides, from the first
// step to the console at the far end, and touching that is throwing it. The
// near end is a way back out to the map. Doug's brief (2026-12-21): a fight
// right up until both are thrown; the layout is invented.
const OVERRIDES = {
  a: {
    blocks: [[14, 1], [30, 2], [46, 1], [62, 2], [78, 1], [94, 2]], conduits: [11, 22, 36, 52, 68, 84, 100],
    panels: [[18, ['builder', 'mender', 'builder', 'builder']], [56, ['builder', 'builder', 'mender', 'mender']], [88, ['builder', 'mender', 'builder', 'builder']]], ducts: [[40, ['rigger']]],
    stands: [['fabricator', 72], ['mender', 104]], debris: [6, 15, 23, 31, 39, 47, 55, 63, 71, 79, 87, 95, 103],
  },
  b: {
    blocks: [[12, 2], [28, 1], [44, 2], [60, 1], [76, 2], [92, 1]], conduits: [9, 20, 34, 50, 65, 83, 98],
    panels: [[16, ['builder', 'builder', 'mender', 'mender']], [54, ['builder', 'mender', 'builder', 'builder']], [86, ['builder', 'mender', 'builder', 'builder']]], ducts: [[38, ['rigger']]],
    stands: [['fabricator', 68], ['mender', 102]], debris: [6, 14, 22, 30, 38, 46, 54, 62, 70, 78, 86, 94, 102],
  },
};
export function buildOverride(half) {
  const W = 120, P = OVERRIDES[half];
  const k = solKit(half === 'a' ? PLACES.entryA : PLACES.entryB, W, half === 'a' ? 8950 : 8960), lv = k.lv;
  lv.kind = 'override';
  lv.banner = lv.name;
  k.blocks(P.blocks);
  for (const tx of P.conduits) k.conduit(tx);
  for (const [tx, brood] of P.panels) k.panel(tx, brood);
  for (const [tx, brood] of P.ducts) k.duct(tx, brood);
  for (const [kind, tx] of P.stands) k.stands(kind, tx);
  k.debris(P.debris);
  for (let x = W - 9; x < W; x++) for (let y = 5; y < k.FLOOR; y++) lv.set(lv.bg, x, y, T.SOL_VEIN);
  lv.set(lv.bg, W - 4, k.FLOOR - 1, T.SOL_CONSOLE);
  lv.terminal = { x: (W - 4) * TILE, y: k.FLOOR * TILE };
  lv.terminalLabel = AREA.override;
  lv.stream = { kind: 'builder', every: 420, max: 4, until: Infinity, floor: k.FLOOR * TILE };
  lv.exitX = lv.pixelWidth + TILE; // the console is the way on
  lv.spawn = { x: 4 * TILE, y: (k.FLOOR - 3) * TILE };
  return lv;
}

// Genesis: the inner chamber, one screen and no way out. The core hangs in
// the middle (world.js, CORE) with a ring of platforms round it, each jumped
// up through and dropped through. Every one is two tiles above the last with
// a tile between them at most, which is Atlas's jump and no more, and from
// the ones either side of the core his sword reaches it. There is none
// right under it, only a step up at each wall: Atlas could stand there and
// hack at it (Doug, 2026-12-22). Doug's brief (2026-12-21); the layout is
// invented.
const CORE_AT = { x: 8 * TILE, y: 7 * TILE };
const RING = [[1, 11, 2], [13, 11, 2], [3, 9, 2], [11, 9, 2], [2, 7, 2], [12, 7, 2], [3, 5, 2], [11, 5, 2], [6, 3, 4]]; // [tile, row, how wide]
export function buildCore() {
  const W = 16;
  const k = streetKit(PLACES.core, W, 9001, [T.SOL_FLOOR, T.SOL_BASE]), lv = k.lv;
  lv.kind = 'core';
  lv.music = 'genesis';
  lv.banner = PLACES.core;
  lv.backdrop = 'subway';
  for (let x = 0; x < W; x++) for (let y = 0; y < k.FLOOR; y++) lv.set(lv.bg, x, y, x === 0 || x === W - 1 ? T.SOL_RIB : (x * 7 + y * 5) % 9 ? T.SOL_WALL : T.SOL_VEIN);
  for (const [x, y, w] of RING) for (let i = 0; i < w; i++) lv.set(lv.fg, x + i, y, T.SOL_PLATFORM);
  lv.beastSpots.push({ kind: 'core', x: CORE_AT.x - 16, y: CORE_AT.y + 16 });
  k.debris([1, 14]);
  lv.golemFollows = true; // Squishy cannot climb: he is called up to wherever Burke is
  lv.spawn = { x: 2 * TILE, y: (k.FLOOR - 3) * TILE };
  lv.exitX = lv.pixelWidth + TILE;
  return lv;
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
  ruin6: buildJudasRuin,
  ruin7: buildBurningRuin,   // on the passage to the Epsilon encampment, after the time skip
  jail: buildCampJail,       // inside the Epsilon encampment (camp.js): Alan, behind his guards
  tent: buildCommandTent,    // the command post in the encampment: Gan
  standoff: buildStandoff,   // the Epsilon's ambush on the burning map; no place on the map of its own
  road: buildRoadNorth,
  cisguard: () => buildCisguard(),
  cisguardAfter: () => buildCisguard(true), // Cisguard again, after the time skip: entered from the same place on the map
  hall: buildConcourseHall, // inside the concourse on Molunis; no place on the map of its own
  lab: buildBurkeLab,       // on Molunis: optional, with Burke in it
  barracks: buildBarracks,  // on Molunis, north of the concourse: optional, crystal at the end
  mlab: buildMallocLab,     // under the deep Sodam: optional, and only with Malloc
  greenhouse: buildGreenhouse, // on Molunis, in the dome still whole: optional, Atlas's sword
  spaceport: buildSpaceport, // on Molunis: planetary defence, where the man in red switches the guns off
  tower: buildTower,         // the communications tower at the ancient port; no place on the map of its own
  roof: buildTowerRoof,      // its roof: Walter
  launch: buildLaunch,       // a launch tower at the port, once the ships are down
  approach: buildApproach,   // the way to the foot of the last ship
  ship: buildShip,           // inside the last ship, to the bridge
  deck: buildDeck,           // its bridge, on the way up to Soltaris (main.js fills in who is standing about)
};
