import { TILE, makeRng } from './level.js';
import { PLACES } from './text.js';

// Molunis: the second overworld, beyond the gate in Saigon. The party
// crosses it in a hauler, slower than the Orion.
//
// Never said in the game, but it is a Mars somebody started to settle and
// gave up on: red sand, abandoned domes, metal scaffolds of building work
// that stopped, derelict vehicles, and hauler tracks running out from the
// concourse to all of it. Nothing grows here, and nothing hints that it could.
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
// (domes, scaffolds, scattered wrecks, the tracks beyond the parking tracks)
// and where everything sits.
//
// The concourse is Molunis's hub (as the Village is Throme's). It is gone
// into by the airlock on its south side, where the haulers stand (AIRLOCK).
// Inside it is the first area on Molunis, the hall that runs from
// the gate to the Forge (level.js, buildConcourseHall).
//
// Tile ids match the column order of tiles_molunis.png in
// tools/gen_assets.py (id = column + 1).

const M = {
  SAND: 1, SAND_B: 2, DUST: 3, RAIL: 4, LOT: 5,
  DOME_TL: 6, DOME_TR: 7, DOME_BL: 8, DOME_BR: 9, DOME_SMALL: 10, SCAFFOLD: 11,
  WRECK_A: 12, WRECK_B: 13, HAULER_DEAD: 14,
  ROOF_N: 15, ROOF: 16, ROOF_S: 17, PILLBOX: 18, WINDOW: 19, DOOR: 20,
  BOX: 21, HUT: 22, ROCK: 23, FIRE_A: 24, FIRE_B: 25, STORM_A: 26, STORM_B: 27,
  // Hauler track: fifteen pieces, one for each set of sides a piece runs out
  // to. The tile is TRACK + mask, where the mask adds up NORTH, EAST, SOUTH
  // and WEST below.
  TRACK: 27,
  // Planetary defence's pad, the way between its guns, and its command post;
  // and a ship that has landed. After the track's fifteen.
  PAD: 43, PAD_LANE: 44, COMMAND: 45, SHIP: 46,
  // The barracks north of the concourse. After the spaceport's.
  BARRACKS_N: 47, BARRACKS_S: 48, BARRACKS_DOOR: 49,
  // The greenhouse: the one dome still whole, its airlock in its south-west quarter.
  GREEN_TL: 50, GREEN_TR: 51, GREEN_BL: 52, GREEN_BR: 53,
  // The wall round the barracks' compound, and its gate, broken in.
  WALL: 54, GATE_BROKEN: 55,
  // The airlock: its paving, wall, inner door, the sill of its outer door,
  // a dead hauler, the fifteen pieces of track again on paving (BAY_TRACK +
  // mask), and its roof: nine tiles by row and column (the edges and the
  // middle), then the one over the way in.
  BAY_FLOOR: 56, BAY_WALL: 57, BAY_INNER: 58, BAY_SILL: 59, BAY_HAULER: 60,
  BAY_TRACK: 60, BAY_ROOF: 76, BAY_ROOF_MOUTH: 85,
  // One of planetary defence's guns, in four quarters (BATTERY + 0 to 3, by
  // rows): aimed at the sky, and then switched off, hanging down.
  BATTERY: 86, BATTERY_OFF: 90,
};
const NORTH = 1, EAST = 2, SOUTH = 4, WEST = 8;
const TRACK_DIRS = [[0, -1, NORTH, SOUTH], [1, 0, EAST, WEST], [0, 1, SOUTH, NORTH], [-1, 0, WEST, EAST]]; // dx, dy, the side, the side opposite
const isTrack = (id) => id > M.TRACK && id <= M.TRACK + 15;

const SOLID = new Set([
  M.DOME_TL, M.DOME_TR, M.DOME_BL, M.DOME_BR, M.DOME_SMALL, M.SCAFFOLD,
  M.WRECK_A, M.WRECK_B, M.HAULER_DEAD, M.ROOF_N, M.ROOF, M.ROOF_S, M.PILLBOX, M.WINDOW,
  M.BOX, M.HUT, M.ROCK, M.FIRE_A, M.FIRE_B, M.STORM_A, M.STORM_B,
  M.BATTERY, M.BATTERY + 1, M.BATTERY + 2, M.BATTERY + 3, M.SHIP,
  M.BARRACKS_N, M.BARRACKS_S,
  M.GREEN_TL, M.GREEN_TR, M.GREEN_BR, M.WALL, // not GREEN_BL: the way in
  M.BAY_WALL, M.BAY_INNER, M.BAY_HAULER,
]);

const W = 40, H = 40;
const HAULER_SPEED = 1;        // sixteen ticks a tile; the Orion takes ten

// The concourse: its roof as [x, y, w, h].
const CONCOURSE = [2, 16, 6, 6];

// The airlock against its south side, as [x, y, w, h], walls included: a
// covered, paved hall with the haulers on their tracks in it, a shut inner
// door to the concourse, and an outer door standing open on the east side,
// three tiles high. The whole of it is the concourse's place on the map:
// anywhere in it goes back in, and a raider's buggy that gets into it is the
// end. The roof is drawn over it, and turns see-through while the party is
// under it (overworld.js, drawRoof). Drones do not follow the hauler in.
// Doug's brief (2026-12-24); the layout is invented, and so is the drones keeping out.
const AIRLOCK = [2, 22, 10, 8];
const INNER_DOOR = [{ x: 5, y: 22 }, { x: 6, y: 22 }];
const OUTER_DOOR = { x: 11, y: 27 }; // the middle of its three tiles
const inAirlock = (x, y) => x >= AIRLOCK[0] && x < AIRLOCK[0] + AIRLOCK[2] && y >= AIRLOCK[1] && y < AIRLOCK[1] + AIRLOCK[3];
const atOuterDoor = (x, y) => x === OUTER_DOOR.x && Math.abs(y - OUTER_DOOR.y) <= 1;

// The parking tracks in it, as x positions, and their first and last rows;
// the haulers still parked there, which have stopped answering; and where
// the party's own waits. 5 is the empty track from the notes.
const TRACKS = [3, 5, 7, 9];
const DEAD_HAULERS = [3, 7];
const TRACK_ROWS = [23, 26];
const START = { x: 9, y: 24 };

const LAB_DOOR = { x: 33, y: 6 }; // under the dome at [33, 4]

// The barracks: a long low block as [x, y, w, h], and its door on the east
// end, inside a walled compound ([x, y, w, h], the wall its edge) at the top
// of the map, its gate on the south side already broken in. Doug's brief
// (2026-12-21): north of the concourse, past the lot, walled, the gate
// breached. Where exactly is invented.
const BARRACKS = [4, 5, 4, 2];
const BARRACKS_DOOR = { x: 8, y: 6 };
const COMPOUND = [2, 3, 10, 7];
const GATE = { x: 9, y: 9 };

// The greenhouse: the dome at [24, 14], the one with every panel still in
// it. The way in is its lower left corner, where its airlock is and the
// track runs up to: the hauler parks on the dome itself, and that corner is
// the one piece of a dome that is not solid (Doug, 2026-12-23). Doug's brief
// (2026-12-21); which dome is invented.
const GREENHOUSE = [24, 14];
const GREENHOUSE_DOOR = { x: GREENHOUSE[0], y: GREENHOUSE[1] + 1 };

// Planetary defence (the spaceport, in the code), in the south-east corner:
// its pad as [x, y, w, h], its four great guns by their top-left tile (2x2),
// and the way in, the command post in the lane between them. The guns aim
// at the sky until the man in red switches them off, and hang down after
// (`disarmed` on the map; main.js sets it). Doug's brief (2026-12-24); the
// layout is invented.
const PAD = [29, 35, 9, 3];
const BATTERIES = [[29, 35], [31, 35], [34, 35], [36, 35]];
const SPACEPORT = { x: 33, y: 36 };

// Once the guns are off, ships come down at these places, one after
// another, and a raiding party's buggy drives out of each and makes for the
// airlock (overworld.js, startRaid). Each is moved to the nearest
// open tile, in case a rock is there. Spread round the map, so that they
// come at the concourse from every side. Invented.
const RAID_SITES = [{ x: 26, y: 26 }, { x: 16, y: 36 }, { x: 19, y: 4 }, { x: 37, y: 16 }];

const CITIES = [
  // The hub of Molunis: anywhere in the airlock (`rect`). A hauler put down
  // there is on its track.
  { area: 'concourse', name: PLACES.concourse, x: START.x, y: START.y, rect: AIRLOCK, hub: true, alwaysShown: true },
  // The hall inside the concourse, from the gate to the Forge: an area, but
  // not a place on the map. It is never shown; the party is dropped into it
  // on arriving, and goes back in from the concourse's menu.
  { area: 'hall', name: PLACES.concourse, x: START.x, y: START.y, inside: true },
  // The laboratory: the airlock of the dome in the north-east. Optional;
  // Burke is inside (level.js, buildBurkeLab). Invented.
  { area: 'lab', name: PLACES.lab, x: LAB_DOOR.x, y: LAB_DOOR.y, alwaysShown: true },
  // The barracks, north of the concourse. Optional: drones, guns, and
  // crystal at the far end (level.js, buildBarracks).
  { area: 'barracks', name: PLACES.barracks, x: BARRACKS_DOOR.x, y: BARRACKS_DOOR.y, alwaysShown: true },
  // The greenhouse, in the one dome still whole. Optional: plant things and
  // insects, food, and one vial at the far end (level.js, buildGreenhouse).
  { area: 'greenhouse', name: PLACES.greenhouse, x: GREENHOUSE_DOOR.x, y: GREENHOUSE_DOOR.y, alwaysShown: true },
  // Planetary defence: on the map once the party has reached the Forge.
  { area: 'spaceport', name: PLACES.spaceport, x: SPACEPORT.x, y: SPACEPORT.y },
];

// Past the airlock, track runs out to every dome and scaffold on the map,
// the small building and planetary defence, but not to the barracks
// (invented). What steers a new stretch: a tile of sand costs 10, a tile of
// track already laid costs TRACK_REUSE (so stretches share a trunk and branch
// off it), a corner costs TRACK_TURN (so they run straight where they can),
// and a tile beside other track costs TRACK_BESIDE more (so two stretches do
// not run side by side).
const TRACK_REUSE = 3, TRACK_TURN = 40, TRACK_BESIDE = 30;

// The derelict parking lot north of the concourse, between it and the
// barracks: [x, y, w, h], and its wrecks. Columns 9 and 10 are kept clear,
// the way up from the concourse to the barracks' gate.
const LOT = [2, 11, 11, 4];
const LOT_WRECKS = [[3, 11], [6, 12], [4, 14], [7, 14], [11, 13], [12, 11], [7, 11]];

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

// Groups of security drones roam the sand, each round a fixed loop, given by
// its corners in tiles, with how many ticks round it the group starts. The
// legs run along rows and columns; a leg may double back on itself. They
// behave as the Protomac bikes do on Throme, but only see ahead (CONE): a
// group whose light falls on the hauler breaks off and chases it for a
// moment, and one that catches it starts a fight on foot. Between them the
// loops watch nearly all of the open sand, the edges of the map included, so
// there is no safe way round (Doug, 2026-12-25). They are kept clear of
// everything solid, and their light off every way in, so that nobody is
// caught coming out. Where they run is invented; the drones are from the notes.
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const PATROLS = [
  { loop: box(1, 2, 13, 10), start: 0 },                     // round the barracks' compound
  { loop: box(1, 15, 15, 30), start: 150 },                  // round the concourse, clear of the airlock's door
  { loop: box(1, 34, 16, 37), start: 60, reverse: true },    // the south-west corner
  { loop: box(17, 30, 26, 37), start: 40 },                  // the south edge
  { loop: [[28, 28], [38, 28], [38, 37], [38, 32], [28, 32]], start: 120 }, // the south-east corner, short of planetary defence
  { loop: box(34, 12, 39, 26), start: 90, reverse: true },   // the east edge
  { loop: box(20, 18, 30, 25), start: 200 },                 // the middle
  { loop: box(14, 2, 21, 12), start: 30, reverse: true },    // the north edge
  { loop: box(25, 2, 30, 12), start: 170 },                  // and further along it
  { loop: box(36, 2, 39, 11), start: 0, reverse: true },     // the north-east corner, past the laboratory
];
// What a group sees: this many tiles across, one, two and three tiles ahead
// of it, and nothing behind or beside it (Doug, 2026-12-25). Its light covers
// just that. It keeps after the hauler for long enough to catch one that was
// at the far end of it and only runs (invented).
const CONE = [1, 3, 5];
const CHASE = 90;
// A group flies at 1.45 pixels a tick against the hauler's 1: the same edge
// a bike has over the Orion. Wait for a gap; do not race them.
const PATROL_SPEED = 1.45;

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

  // The airlock: walls, floor, the inner door and the outer one.
  const [ax, ay, aw, ah] = AIRLOCK;
  for (let y = ay; y < ay + ah; y++) for (let x = ax; x < ax + aw; x++) {
    const edge = x === ax || x === ax + aw - 1 || y === ay || y === ay + ah - 1;
    map.set(x, y, atOuterDoor(x, y) ? M.BAY_SILL : edge ? M.BAY_WALL : M.BAY_FLOOR);
  }
  for (const { x, y } of INNER_DOOR) map.set(x, y, M.BAY_INNER);
  keep(ax, ay, aw, ah);
  keep(OUTER_DOOR.x + 1, OUTER_DOOR.y - 1, 2, 3);

  // The parking tracks in it.
  // `links` is which sides each tile of track runs out to; the tiles are
  // set from it once all of the track is laid.
  const links = new Map();
  const link = (x, y, side) => links.set(key(x, y), (links.get(key(x, y)) || 0) | side);
  for (const x of TRACKS) {
    for (let y = TRACK_ROWS[0]; y <= TRACK_ROWS[1]; y++) {
      if (y > TRACK_ROWS[0]) link(x, y, NORTH);
      link(x, y, SOUTH);
    }
  }
  // A cross track joins their south ends, and runs out of the door.
  const crossY = OUTER_DOOR.y;
  for (let x = TRACKS[0]; x <= OUTER_DOOR.x; x++) {
    if (x > TRACKS[0]) link(x, crossY, WEST);
    link(x, crossY, EAST);
    if (TRACKS.includes(x)) link(x, crossY, NORTH);
  }

  // The derelict lot.
  const [lx, ly, lw, lh] = LOT;
  for (let y = ly; y < ly + lh; y++) for (let x = lx; x < lx + lw; x++) map.set(x, y, M.LOT);
  for (const [i, [x, y]] of LOT_WRECKS.entries()) map.set(x, y, i % 2 ? M.WRECK_B : M.WRECK_A);
  keep(lx, ly, lw, lh);

  // Planetary defence's pad, the lane through it, and its guns.
  const [px, py, pw, ph] = PAD;
  for (let y = py; y < py + ph; y++) for (let x = px; x < px + pw; x++) map.set(x, y, M.PAD);
  for (let y = py; y < py + ph; y++) map.set(SPACEPORT.x, y, M.PAD_LANE);
  for (const [x, y] of BATTERIES) for (let q = 0; q < 4; q++) map.set(x + q % 2, y + (q >> 1), M.BATTERY + q);
  keep(px, py, pw, ph);

  // The barracks, its compound's wall, and the broken gate.
  const [wx, wy, ww, wh] = COMPOUND;
  for (let y = wy; y < wy + wh; y++) for (let x = wx; x < wx + ww; x++) {
    if (x === wx || x === wx + ww - 1 || y === wy || y === wy + wh - 1) map.set(x, y, M.WALL);
  }
  map.set(GATE.x, GATE.y, M.GATE_BROKEN);
  const [bx, by, bw, bh] = BARRACKS;
  for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) map.set(x, y, y === by ? M.BARRACKS_N : M.BARRACKS_S);
  keep(wx, wy, ww, wh);
  keep(GATE.x, GATE.y + 1);

  // The rails, the box at their base, the building to the east.
  for (let x = BOX.x + 1; x < W; x++) { map.set(x, RAIL_ROW, M.RAIL); reserved.add(key(x, RAIL_ROW)); }
  map.set(BOX.x, BOX.y, M.BOX);
  map.set(HUT.x, HUT.y, M.HUT);
  keep(BOX.x, BOX.y);
  keep(HUT.x, HUT.y);

  for (const [x, y] of DOMES) {
    const whole = x === GREENHOUSE[0] && y === GREENHOUSE[1];
    map.set(x, y, whole ? M.GREEN_TL : M.DOME_TL); map.set(x + 1, y, whole ? M.GREEN_TR : M.DOME_TR);
    map.set(x, y + 1, whole ? M.GREEN_BL : M.DOME_BL); map.set(x + 1, y + 1, whole ? M.GREEN_BR : M.DOME_BR);
    keep(x, y, 2, 2);
  }
  for (const [x, y] of SMALL_DOMES) { map.set(x, y, M.DOME_SMALL); keep(x, y); }
  for (const [x, y, w, h] of SCAFFOLDS) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) map.set(x + i, y + j, M.SCAFFOLD);
    keep(x, y, w, h);
  }
  for (const [i, [x, y]] of WRECKS.entries()) { map.set(x, y, i % 2 ? M.WRECK_B : M.WRECK_A); keep(x, y); }

  // The ways in stay clear.
  keep(LAB_DOOR.x, LAB_DOOR.y);
  keep(BARRACKS_DOOR.x, BARRACKS_DOOR.y);
  for (const site of RAID_SITES) keep(site.x, site.y);

  // Track out to everything, nearest first, so that the far stretches branch
  // off the near ones. Each is [x, y, w, h] of what it runs to.
  const ends = [
    ...DOMES.map(([x, y]) => [x, y, 2, 2]), ...SMALL_DOMES.map(([x, y]) => [x, y, 1, 1]),
    ...SCAFFOLDS, [HUT.x, HUT.y, 1, 1], [SPACEPORT.x, PAD[1], 1, 1],
  ];
  const far = ([x, y]) => Math.abs(x - START.x) + Math.abs(y - crossY);
  ends.sort((a, b) => far(a) - far(b));
  for (const end of ends) layTrack(map, links, end);
  for (const [k, mask] of links) {
    const x = k % W, y = Math.floor(k / W);
    map.set(x, y, (inAirlock(x, y) ? M.BAY_TRACK : M.TRACK) + mask);
  }
  for (const x of DEAD_HAULERS) map.set(x, TRACK_ROWS[0] + 1, M.BAY_HAULER);

  // The drone patrols. Their loops stay clear of rocks.
  for (const { loop, start, reverse } of PATROLS) {
    for (const [i, [x0, y0]] of loop.entries()) {
      const [x1, y1] = loop[(i + 1) % loop.length];
      for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) reserved.add(key(x, y));
    }
    const path = loop.map(([x, y]) => ({ x: x * TILE + TILE / 2, y: y * TILE + TILE / 2 }));
    if (reverse) path.reverse();
    map.addBike(path, start);
  }

  // Rocks. One only goes where all eight tiles round it are open, so rocks
  // can never close off a path.
  for (let placed = 0, tries = 0; placed < ROCK_COUNT && tries < 4000; tries++) {
    const x = Math.floor(rand() * W), y = Math.floor(rand() * H);
    if (reserved.has(key(x, y)) || isTrack(map.get(x, y))) continue;
    let open = true;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (SOLID.has(map.get(x + i, y + j)) || map.get(x + i, y + j) === 0) open = false;
    if (!open) continue;
    map.set(x, y, M.ROCK);
    placed++;
  }
}

// Lay the cheapest stretch of track from the track already laid to the
// structure at `end` ([x, y, w, h]), and run its last tile into the
// structure. It goes over open ground only, never along the rails (it may
// cross them, and the rails stay on top), and not through the lot, and it
// leaves the airlock only by the track through its door.
function layTrack(map, links, [ex, ey, ew, eh]) {
  const key = (x, y) => y * W + x;
  const blocked = (x, y) => {
    const id = map.get(x, y);
    return id === 0 || SOLID.has(id) || id === M.GREEN_BL || id === M.LOT || id === M.PAD || id === M.PAD_LANE || inAirlock(x, y) || (x === LAB_DOOR.x && y === LAB_DOOR.y) || (x === BARRACKS_DOOR.x && y === BARRACKS_DOOR.y) || id === M.GATE_BROKEN;
  };
  // The side of the structure a tile is against, or 0.
  const against = (x, y) => {
    for (const [dx, dy, side] of TRACK_DIRS) {
      const nx = x + dx, ny = y + dy;
      if (nx >= ex && nx < ex + ew && ny >= ey && ny < ey + eh) return side;
    }
    return 0;
  };

  // The search is over a tile and the way the track is heading into it
  // (0-3, or 4 where it starts from track already laid).
  const state = (x, y, d) => key(x, y) * 5 + d;
  const cost = new Map(), from = new Map(), open = [];
  for (const k of links.keys()) { cost.set(k * 5 + 4, 0); open.push(k * 5 + 4); }
  let found = null;
  while (open.length) {
    let best = 0;
    for (let i = 1; i < open.length; i++) if (cost.get(open[i]) < cost.get(open[best])) best = i;
    const s = open.splice(best, 1)[0];
    const d = s % 5, k = (s - d) / 5, x = k % W, y = Math.floor(k / W);
    if (against(x, y) && map.get(x, y) !== M.RAIL) { found = s; break; }
    for (const [nd, [dx, dy]] of TRACK_DIRS.entries()) {
      const nx = x + dx, ny = y + dy;
      if (blocked(nx, ny)) continue;
      const onRail = map.get(x, y) === M.RAIL;
      if (onRail && nd !== d) continue;                       // straight across the rails
      if (map.get(nx, ny) === M.RAIL && dx !== 0) continue;   // never along them
      let step = (links.has(key(nx, ny)) ? TRACK_REUSE : 10) + (d !== 4 && nd !== d ? TRACK_TURN : 0);
      // New track keeps off the side of track already there.
      if (!links.has(key(nx, ny))) {
        for (const [ax, ay] of TRACK_DIRS) {
          if ((nx + ax !== x || ny + ay !== y) && links.has(key(nx + ax, ny + ay))) step += TRACK_BESIDE;
        }
      }
      const ns = state(nx, ny, nd), c = cost.get(s) + step;
      if (cost.has(ns) && cost.get(ns) <= c) continue;
      if (!cost.has(ns)) open.push(ns);
      cost.set(ns, c);
      from.set(ns, s);
    }
  }
  if (found === null) return; // walled in: it goes without

  const link = (k, side) => { if (map.get(k % W, Math.floor(k / W)) !== M.RAIL) links.set(k, (links.get(k) || 0) | side); };
  const tile = (s) => (s - s % 5) / 5;
  link(tile(found), against(tile(found) % W, Math.floor(tile(found) / W)));
  for (let s = found; from.has(s); s = from.get(s)) {
    const [, , side, opposite] = TRACK_DIRS[s % 5];
    link(tile(s), opposite);
    link(tile(from.get(s)), side);
  }
}

export const MOLUNIS = {
  width: W, height: H,
  cities: CITIES,
  start: START,
  speed: HAULER_SPEED,
  patrolSpeed: PATROL_SPEED,
  cone: CONE,
  chaseTicks: CHASE,
  solid: SOLID,
  ground: M.SAND,
  build: buildMolunis,
  // The greenhouse's place is a corner of its dome, and still looks it.
  tileFor: (city) => city.area === 'spaceport' ? M.COMMAND : city.area === 'barracks' ? M.BARRACKS_DOOR
    : city.area === 'greenhouse' ? M.GREEN_BL : city.area === 'concourse' ? M.BAY_TRACK + NORTH + SOUTH : M.DOOR,
  // The airlock's roof, over everything in it.
  roof: {
    rect: AIRLOCK,
    tileAt(x, y) {
      if (atOuterDoor(x, y)) return M.BAY_ROOF_MOUTH;
      const [x0, y0, w, h] = AIRLOCK;
      const place = (v, n) => (v === 0 ? 0 : v === n - 1 ? 2 : 1);
      return M.BAY_ROOF + place(y - y0, h) * 3 + place(x - x0, w);
    },
  },
  // What comes once the guns are off: where the ships land, the tile a
  // landed ship is, where their buggies are going, and where one has only to get into.
  raid: { sites: RAID_SITES, shipTile: M.SHIP, target: OUTER_DOOR, within: AIRLOCK },
  // The fire on the horizon flickers, and the storm churns. Planetary
  // defence's guns hang down once they are switched off.
  animate(map, tx, ty, id) {
    if (map.disarmed && id >= M.BATTERY && id < M.BATTERY + 4) return id - M.BATTERY + M.BATTERY_OFF;
    if (id === M.FIRE_A) return Math.floor(map.tick / 8 + tx * 3) % 2 ? M.FIRE_B : M.FIRE_A;
    if (id === M.STORM_A) return Math.floor(map.tick / 14 + tx * 2 + ty) % 2 ? M.STORM_B : M.STORM_A;
    return id;
  },
};

