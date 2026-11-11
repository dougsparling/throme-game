import { makeRng } from './level.js';
import { PLACES } from './text.js';

// Molunis: the second overworld, beyond the gate in Saigon. The party
// crosses it in a hauler, slower than the Orion.
//
// Never said in the game, but it is a partially terraformed Mars: red sand,
// patches of hardy growth round abandoned domes, scaffolds of building
// work that stopped, derelict vehicles.
//
// From the campaign (chapters 3 and 4): the party arrives at the Molunis
// Saigon Concourse, an elongated dome of white stone with a sweeping window
// in front and a pillbox of communication gear on its roof. Long-distance
// grav haulers with no cockpit sit on parking tracks, their built-in
// intelligences long malfunctioned, and one track is empty. Outside: a
// parking lot of derelict grav vehicles, dark and light red sand, a pair of
// damaged rails running east as far as the eye can see with a large rusted
// box at their base, a small building to the east, fires on the northern
// horizon and an endless storm to the south. Invented: the rest of the map
// (domes, scaffolds, growth, scattered wrecks) and where everything sits.
//
// The concourse is the only place on the map so far. It is Molunis's hub
// (as the Village is Throme's): its menu has the roster and the gate back
// to Saigon.
//
// Tile ids match the column order of tiles_molunis.png in
// tools/gen_assets.py (id = column + 1).

export const M = {
  SAND: 1, SAND_B: 2, DUST: 3, GROWTH: 4, RAIL: 5, TRACK: 6, LOT: 7,
  DOME_TL: 8, DOME_TR: 9, DOME_BL: 10, DOME_BR: 11, DOME_SMALL: 12, SCAFFOLD: 13,
  WRECK_A: 14, WRECK_B: 15, HAULER_DEAD: 16,
  ROOF_N: 17, ROOF: 18, ROOF_S: 19, PILLBOX: 20, WINDOW: 21, DOOR: 22,
  BOX: 23, HUT: 24, ROCK: 25, FIRE_A: 26, FIRE_B: 27, STORM_A: 28, STORM_B: 29,
};

const SOLID = new Set([
  M.DOME_TL, M.DOME_TR, M.DOME_BL, M.DOME_BR, M.DOME_SMALL, M.SCAFFOLD,
  M.WRECK_A, M.WRECK_B, M.HAULER_DEAD, M.ROOF_N, M.ROOF, M.ROOF_S, M.PILLBOX, M.WINDOW,
  M.BOX, M.HUT, M.ROCK, M.FIRE_A, M.FIRE_B, M.STORM_A, M.STORM_B,
]);

const W = 40, H = 40;
const HAULER_SPEED = 1;        // sixteen ticks a tile; the Orion takes ten

// The concourse: its roof as [x, y, w, h], and its door on the east face.
const CONCOURSE = [2, 16, 6, 6];
const DOOR = { x: 8, y: 19 };

const CITIES = [
  // The hub of Molunis: the gate home is taken from its menu.
  { area: 'concourse', name: PLACES.concourse, x: DOOR.x, y: DOOR.y, hub: true, gate: true, alwaysShown: true },
];

// The parking tracks south of the concourse, as x positions; the haulers
// still parked there, which have stopped answering; and the track the
// party's hauler waits on.
const TRACKS = [3, 5, 7, 9];
const DEAD_HAULERS = [3, 7];   // 5 is the empty track from the notes
const TRACK_ROWS = [24, 28];   // first and last row
const START = { x: 9, y: 24 };

// The derelict parking lot north of the concourse: [x, y, w, h], and its wrecks.
const LOT = [2, 6, 11, 7];
const LOT_WRECKS = [[3, 7], [6, 7], [10, 8], [4, 10], [8, 11], [11, 11], [7, 9]];

const RAIL_ROW = 19;           // the rails run east from here
const BOX = { x: 10, y: 18 };  // the rusted box at their base
const HUT = { x: 17, y: 15 };  // the small building to the east

// Abandoned domes, by their top-left tile (2x2), and small ones (1x1).
const DOMES = [[15, 5], [26, 8], [33, 4], [31, 25], [20, 28], [12, 32], [35, 33], [24, 14]];
const SMALL_DOMES = [[22, 11], [29, 14], [36, 13], [18, 34], [27, 33], [14, 25]];
// Scaffolds: building work that stopped. Runs of tiles as [x, y, w, h].
const SCAFFOLDS = [[29, 29, 5, 1], [29, 30, 1, 2], [33, 30, 1, 2], [23, 3, 1, 4], [36, 22, 3, 1], [17, 22, 1, 3]];
// Single wrecks out on the sand.
const WRECKS = [[14, 23], [22, 22], [33, 17], [25, 36], [8, 33], [37, 9], [28, 21]];

const ROCK_COUNT = 55;

function buildMolunis(map) {
  const rand = makeRng(4207);
  const key = (x, y) => y * W + x;
  const reserved = new Set();
  const keep = (x, y, w = 1, h = 1) => {
    for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) reserved.add(key(x + i, y + j));
  };

  for (let i = 0; i < W * H; i++) map.tiles[i] = rand() < 0.25 ? M.SAND_B : M.SAND;
  // Drifts of darker dust.
  for (let n = 0; n < 14; n++) {
    const cx = Math.floor(rand() * W), cy = Math.floor(rand() * H), r = 1 + Math.floor(rand() * 3);
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r && rand() < 0.8) map.set(x, y, M.DUST);
    }
  }

  // Fire on the northern horizon and the storm to the south: the edges of the map.
  for (let x = 0; x < W; x++) {
    for (const y of [0, 1]) map.set(x, y, M.FIRE_A);
    for (const y of [H - 2, H - 1]) map.set(x, y, M.STORM_A);
  }

  // The concourse.
  const [cx, cy, cw, ch] = CONCOURSE;
  for (let y = cy; y < cy + ch; y++) {
    for (let x = cx; x < cx + cw; x++) map.set(x, y, y === cy ? M.ROOF_N : y === cy + ch - 1 ? M.ROOF_S : M.ROOF);
    map.set(cx + cw, y, M.WINDOW);
  }
  map.set(cx + 2, cy + 2, M.PILLBOX);
  keep(cx, cy, cw + 1, ch);

  // The parking tracks and the haulers on them.
  for (const x of TRACKS) {
    for (let y = TRACK_ROWS[0]; y <= TRACK_ROWS[1]; y++) map.set(x, y, M.TRACK);
    if (DEAD_HAULERS.includes(x)) map.set(x, TRACK_ROWS[0] + 1, M.HAULER_DEAD);
    keep(x, TRACK_ROWS[0], 1, TRACK_ROWS[1] - TRACK_ROWS[0] + 1);
  }

  // The derelict lot.
  const [lx, ly, lw, lh] = LOT;
  for (let y = ly; y < ly + lh; y++) for (let x = lx; x < lx + lw; x++) map.set(x, y, M.LOT);
  for (const [i, [x, y]] of LOT_WRECKS.entries()) map.set(x, y, i % 2 ? M.WRECK_B : M.WRECK_A);
  keep(lx, ly, lw, lh);

  // The rails, the box at their base, the building to the east.
  for (let x = BOX.x + 1; x < W; x++) { map.set(x, RAIL_ROW, M.RAIL); reserved.add(key(x, RAIL_ROW)); }
  map.set(BOX.x, BOX.y, M.BOX);
  map.set(HUT.x, HUT.y, M.HUT);
  keep(BOX.x, BOX.y);
  keep(HUT.x, HUT.y);

  // Domes, with growth round them where somebody once tended it.
  for (const [x, y] of DOMES) {
    for (let j = -2; j <= 3; j++) for (let i = -2; i <= 3; i++) {
      if (rand() < 0.55 && map.get(x + i, y + j) !== M.RAIL && !SOLID.has(map.get(x + i, y + j))) map.set(x + i, y + j, M.GROWTH);
    }
    map.set(x, y, M.DOME_TL); map.set(x + 1, y, M.DOME_TR);
    map.set(x, y + 1, M.DOME_BL); map.set(x + 1, y + 1, M.DOME_BR);
    keep(x, y, 2, 2);
  }
  for (const [x, y] of SMALL_DOMES) { map.set(x, y, M.DOME_SMALL); keep(x, y); }
  for (const [x, y, w, h] of SCAFFOLDS) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) map.set(x + i, y + j, M.SCAFFOLD);
    keep(x, y, w, h);
  }
  for (const [i, [x, y]] of WRECKS.entries()) { map.set(x, y, i % 2 ? M.WRECK_B : M.WRECK_A); keep(x, y); }

  // The hauler's start and the concourse door stay clear.
  keep(START.x, START.y);
  keep(DOOR.x, DOOR.y);

  // Rocks. One only goes where all eight tiles round it are open, so rocks
  // can never close off a path.
  for (let placed = 0, tries = 0; placed < ROCK_COUNT && tries < 4000; tries++) {
    const x = Math.floor(rand() * W), y = Math.floor(rand() * H);
    if (reserved.has(key(x, y))) continue;
    let open = true;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (SOLID.has(map.get(x + i, y + j)) || map.get(x + i, y + j) === 0) open = false;
    if (!open) continue;
    map.set(x, y, M.ROCK);
    placed++;
  }
}

export const MOLUNIS = {
  width: W, height: H,
  cities: CITIES,
  start: START,
  speed: HAULER_SPEED,
  solid: SOLID,
  ground: M.SAND,
  build: buildMolunis,
  tileFor: () => M.DOOR,
  // The fire on the horizon flickers, and the storm churns.
  animate(map, tx, ty, id) {
    if (id === M.FIRE_A) return Math.floor(map.tick / 8 + tx * 3) % 2 ? M.FIRE_B : M.FIRE_A;
    if (id === M.STORM_A) return Math.floor(map.tick / 14 + tx * 2 + ty) % 2 ? M.STORM_B : M.STORM_A;
    return id;
  },
};

