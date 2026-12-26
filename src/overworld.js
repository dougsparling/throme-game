import { VIEW_W, VIEW_H } from './view.js';
import { TILE, makeRng } from './level.js';
import { drawText, textWidth, drawCentred } from './font.js';
import { PLACES, MAP, CAMP } from './text.js';

// The overworld: a top-down map the party crosses in a vehicle, one tile at
// a time. Places on it are the way into the side-scrolling areas. There are
// two worlds, each its own map: Throme, crossed in the Orion, and Molunis
// (molunis.js), crossed in a hauler. The `Overworld` class at the bottom is
// shared; a world is a spec of its size, tiles, places, vehicle and layout.
//
// Throme: the south of the map is a ruined city, a grid of small blocks of
// low buildings with streets and alleys between them, and Protomac grav
// bikes circling groups of blocks along the streets (they break off to
// chase the Orion if it comes close). Rubble narrows the wider streets. The
// Sodam Desert is the city's south-west corner, with the Village's first
// stop in it; Saigon is on the east side. Cisguard is far to the
// north, past two things that lie right across the map:
//   the burning belt     flashfires that sweep along each row. Crossing is a
//                        matter of waiting for the gap.
//   the shut-down line   where the Scapers switch the Orion off. The party
//                        walks the rest of the way.
//
// After the time skip (the party comes back through the gate from Molunis) the
// same map is in a second state, `burning`: see burnThrome.
//
// From the campaign: the Orion, Protomac bike teams flying circles round
// cities and landmarks (Protomac faction notes), and the trip north in
// session log 2.1 (a heat blast hits the Orion, the party crosses "the
// burning terrain by going slowly", and the Scapers disable the Orion short
// of Cisguard). Invented: the map itself, where the cities sit on it, and how
// the flashfires move.
//
// Units are pixels and 60 Hz ticks. Tile ids match the column order of
// tiles_overworld.png in tools/gen_assets.py (id = column + 1).

export const O = { SAND: 1, SAND_B: 2, ROAD: 3, RUIN: 4, RUIN_B: 5, RUBBLE: 6, CITY: 7, CITY_CLEAR: 8, VILLAGE: 9, CAMP: 10, RUINS: 11, BURN: 12, EMBER: 13, FLARE_A: 14, FLARE_B: 15, RUIN_C: 16, DUNE_A: 17, DUNE_B: 18, PORT: 19, SHIP: 20, SHIP_LIT: 21, PAD: 22, PAD_CRACK: 23, LAUNCH: 24, HATCH: 25, OLD_ROAD_A: 26, OLD_ROAD_B: 27, OLD_ROAD_C: 28 };
const SOLID = new Set([O.RUIN, O.RUIN_B, O.RUIN_C, O.RUBBLE, O.SHIP, O.SHIP_LIT, O.LAUNCH]);
// What the sandworm cannot come up through, besides what is solid: the port's concrete.
const HARD = new Set([O.PAD, O.PAD_CRACK, O.HATCH]);

const W = 48, H = 72;
const SODAM_ROWS = 120;       // the deep Sodam, south of the city: see buildSodam (80 until Doug's call, 2026-12-20)
const PORT_ROW = H + SODAM_ROWS - 7; // the ancient port's door, near the far end of the deep Sodam
const ORION_SPEED = 1.6;      // ten ticks a tile

// The burning belt: these rows, the whole width of the map.
const BELT_TOP = 20, BELT_ROWS = 6;
// Fire travels along each row, alternate rows in opposite directions. A tile
// goes round a cycle of FLARE_PERIOD ticks: alight for the first
// BELT_FLARE_TICKS, then quiet, then its cracks glow for FLARE_WARNING ticks
// before it lights again. The fire moves a tile every FLARE_LAG ticks
// (slower than the Orion), so each row has a gap about seven tiles wide in
// every seventeen, travelling along it. A gap passes over any one tile in
// under a second and a half, too short to wait out the row ahead, so the way
// across is mostly to drive along with a gap until the one in the row ahead
// crosses it. Going straight up a column works in under a third of them, and
// only at the right moment; following the gaps always gets across. (144 lit
// was too hard, 72 let the Orion sit still; 120 is right: Doug, 2026-11-22.) The patches of flashfire on the burning map are lit for
// FLARE_TICKS of the same cycle.
const FLARE_PERIOD = 204, FLARE_TICKS = 72, BELT_FLARE_TICKS = 120, FLARE_WARNING = 36, FLARE_LAG = 12;
const FLARE_ROW_SHIFT = 53;   // how far out of step each row is with the one above
const BURN_INVULNERABLE = 60; // ticks the Orion blinks after being thrown back

// The shut-down line: the Orion cannot drive north onto this row while
// Cisguard is uncleared.
const LINE_Y = 14;

// `area` is an id in level.js's AREAS. Positions are in tiles.
// The Village is on this list too. It is a hub, not an area: it has no level,
// is never cleared, and the story moves it about (it is a convoy).
const CITIES = [
  { area: 'village', name: PLACES.village, x: 4, y: 67, hub: true },
  { area: 'regan', name: PLACES.regan, x: 10, y: 67, camp: true },
  // Saigon is across the desert from where the Village starts, so the way
  // there passes the first ruins. It holds the gate to Molunis, once the story opens it.
  { area: 'saigon', name: PLACES.saigon, x: 44, y: 57, gate: true },
  // Generic ruins: optional, and all called the same thing.
  { area: 'ruin1', name: PLACES.ruins, x: 24, y: 51, ruin: true },
  { area: 'ruin2', name: PLACES.ruins, x: 33, y: 67, ruin: true },
  { area: 'ruin3', name: PLACES.ruins, x: 2, y: 56, ruin: true },
  { area: 'ruin4', name: PLACES.ruins, x: 40, y: 45, ruin: true },
  // Two more, each with someone to rescue: Malloc, then Judas. Judas's is
  // north of the belt and just short of the line, in sight of the road to
  // Cisguard, so the party passes it on the way.
  { area: 'ruin5', name: PLACES.ruins, x: 12, y: 52, ruin: true },
  { area: 'ruin6', name: PLACES.ruins, x: 28, y: 17, ruin: true },
  { area: 'cisguard', name: PLACES.cisguard, x: 24, y: 5 },
  // The road the party walks from the shut-down line to Cisguard. It is
  // never shown on the map; it is here so that having walked it is saved.
  { area: 'road', name: PLACES.road, x: 24, y: LINE_Y, leadsTo: 'cisguard' },
  // After the time skip (burnThrome's passage, and story.js). `late`: the
  // map as first built knows nothing of these.
  // A ruin on the passage: optional, with a cache, and it is still there
  // when the others are gone.
  { area: 'ruin7', name: PLACES.burningRuins, x: 34, y: 5, ruin: true, late: true },
  // The Epsilon encampment at the end of the passage. It has no area: going
  // in is a beat of the story the first time (`storyOnly`), and then the
  // choice to raid it, which is a map of its own (camp.js; main.js, "the
  // encampment"). It can be gone into again and again (`again`) until it is
  // cleared, by leaving it after reaching its command post.
  { area: 'camp', name: PLACES.camp, x: 43, y: 5, tents: true, late: true, storyOnly: true, again: true },
  // The street where the Epsilon catch the party. Never on the map: it is
  // here, like the road, so that the story can send the party into it.
  { area: 'standoff', name: PLACES.standoff, x: 43, y: 5, late: true, inside: true },
  // The ancient port, far down in the deep Sodam (buildSodam). It has no
  // area yet: going in is the beat.
  { area: 'port', name: PLACES.port, x: 31, y: PORT_ROW, late: true, storyOnly: true, port: true },
  // A hatch the wind has uncovered, between the desert's first two walls of
  // rock: the lab Malloc woke in. Optional, and it opens only with him in
  // the party (main.js, "the buried lab"). On the map once the desert is.
  { area: 'mlab', name: PLACES.mlab, x: 21, y: H + 36, late: true, hatch: true },
  // Its tower, and the roof of it. Never on the map: the story sends the
  // party into them from the port (main.js, "Walter").
  { area: 'tower', name: PLACES.tower, x: 31, y: PORT_ROW, late: true, inside: true },
  { area: 'roof', name: PLACES.roof, x: 31, y: PORT_ROW, late: true, inside: true },
];

// The ruined city: everything south of the belt except the desert in the
// south-west corner. It is a grid of small blocks of low ruined buildings
// with streets between them. Each entry below is a run of blocks' tiles as
// [first, last]; what lies between two runs is the street, one tile wide
// (an alley) or two. Column 24-25 is the road north.
const CITY_COLS = [[1, 3], [6, 9], [11, 14], [17, 19], [21, 23], [26, 29], [31, 34], [37, 39], [41, 43]];
const CITY_ROWS = [[29, 31], [34, 36], [38, 41], [44, 46], [49, 50], [53, 55], [58, 60], [62, 65], [68, 70]];
const CITY_TOP = 28, CITY_BOTTOM = 71;        // streets are paved between these rows
// The Sodam Desert: no blocks here, where the Village and the Regan camp are.
const inDesert = (x, y) => x <= 15 && y >= 58;
const EMPTY_LOTS = 0.16;      // of blocks that are simply gone: an open lot
const ALLEYS = 0.35;          // of blocks four or more wide that an alley cuts in two
const NOTCHES = 0.4;          // of blocks with a corner fallen away

// Blocks of ruin outside the city, as [x, y, w, h] in tiles: past the
// shut-down line, where nobody patrols.
const BLOCKS = [[6, 3, 6, 4], [35, 6, 7, 4]];

// Protomac bikes circle groups of blocks, along the streets just outside
// them. Each is [first column, last column, first row, last row] of the
// blocks it goes round (indexes into CITY_COLS and CITY_ROWS). `start` is
// how many ticks round the loop it begins; `reverse` sends it anticlockwise.
// Their loops are kept clear of rubble, so where rubble narrows a street it
// is the patrol's side that stays open.
// Keep every loop two tiles or more from any place and from the Village's
// stops: a bike chases from a tile away, and nobody should be caught on the
// way out of a ruin.
const BIKES = [
  { round: [1, 2, 2, 3], start: 0 },
  { round: [4, 5, 6, 6], start: 40, reverse: true },
  { round: [6, 7, 4, 5], start: 90 },
  { round: [7, 7, 5, 7], start: 0, reverse: true },
  { round: [5, 6, 7, 8], start: 100 },
  { round: [3, 3, 6, 7], start: 60, reverse: true },
  { round: [0, 0, 2, 4], start: 20 },
  { round: [4, 6, 0, 1], start: 150, reverse: true },
  { round: [8, 8, 1, 2], start: 70 },
  { round: [2, 3, 0, 2], start: 200 },
  // Outriders: bikes that ride up and down the streets round the outside of
  // the city, so that skirting its edge is no safer than going through it.
  // `run` is a line of tiles, there and back (corners allowed). Two keep off
  // the rows round Saigon's door and the Village's stop on the east edge.
  { run: [[36, 28], [45, 28], [45, 44]], start: 0 },     // the north-east corner and down the east edge
  { run: [[45, 59], [45, 71], [37, 71]], start: 120 },   // the south-east corner
  { run: [[0, 37], [0, 28], [9, 28]], start: 60 },       // the north-west corner
  { run: [[16, 71], [25, 71]], start: 30 },              // the south edge, out of the desert
  { run: [[0, 52], [0, 57]], start: 0 },                 // the west edge, above the desert
];

// The east edge is four tiles of open street past the city's last blocks,
// too wide for one bike to watch. A row of narrow blocks against the edge of
// the map takes it down to two.
const EDGE_BLOCKS = [46, 47];

// Stretches of old road outside the city, as [x, y, w, h].
const ROADS = [
  [24, 6, 2, 22],  // the road north, through the belt to Cisguard
  [4, 66, 12, 2],  // out of the desert, from the Village's first stop into the city
];

// Where the Village stops later in the story (story.js). Kept clear.
const VILLAGE_STOPS = [[17, 48], [45, 48]];

const START = { x: 6, y: 67 }; // where the Orion begins: between the Village and the Regan camp

const STREET_RUBBLE = 70;     // pieces of rubble dropped in the city's streets, to narrow them
const RUBBLE_COUNT = 60;      // and scattered over open ground everywhere else

const VEHICLE_SIZE = 12;      // hitbox; the sprite is 16x16
const BIKE_SPEED = 2.3;       // faster than the Orion: wait for a gap, do not race them
const CHASE_TRIGGER = 1;      // a bike breaks off its loop if the Orion is within this many tiles (a map's spec can have a cone instead: `cone`, see `sees`)
const CHASE_TICKS = 45;       // how long it keeps after the Orion before giving up (`chaseTicks` in a map's spec)
const CHASE_COOLDOWN = 90;    // ticks after giving up before it will chase again
const BIKE_SIZE = 10;
const BIKE_SHOVE = 2.6;
// The light a bike throws ahead of it: a cone from LIGHT_NEAR to LIGHT_FAR
// pixels in front of its middle, this many pixels to each side at each end.
// Only for show: what a bike notices is CHASE_TRIGGER.
// (Where patrols see in a cone, the light is that cone: coneLight.)
const LIGHT_NEAR = 8, LIGHT_FAR = 30, LIGHT_NEAR_HALF = 1, LIGHT_FAR_HALF = 9;
// The light of a patrol that sees in a cone (coneLight): the size of its
// pixels, its steps from dim to bright, on its loop and once it has seen the
// vehicle, and the order the dither fills in between them.
const CONE_PIXEL = 2;
const CONE_CALM = ['rgba(232, 255, 208, 0.08)', 'rgba(232, 255, 208, 0.18)', 'rgba(232, 255, 208, 0.32)', 'rgba(240, 255, 224, 0.5)'];
const CONE_CHASE = ['rgba(255, 60, 60, 0.16)', 'rgba(255, 60, 60, 0.32)', 'rgba(255, 60, 60, 0.48)', 'rgba(255, 120, 90, 0.64)'];
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const ROOF_CLEAR = 0.35;      // how solid a roof is while the vehicle is under it (Molunis's airlock)
const inRect = ([x, y, w, h], tx, ty) => tx >= x && tx < x + w && ty >= y && ty < y + h;
const HIT_INVULNERABLE = 90;  // ticks the bikes leave the Orion alone after an ambush
// The raid on Molunis (see startRaid). The hauler does 1 pixel a tick, so it
// is a good deal faster than a buggy, but it cannot be everywhere: whatever
// it does not run down gets to the airlock's door, and to whoever is
// standing in it (Doug, 2026-12-24: twice as fast as they were, and two to a ship).
// The landings are shown: the vehicle and everything else on the map stop,
// and the view goes to each ship in turn, watches it down, waits a moment
// and moves on, then comes back. Jump or attack cuts it short.
const RAID_PAN = 5;           // the most the view moves in a tick, in pixels
const RAID_HOLD = 35;         // ticks it stays on a ship that has landed
const RAID_SWEEP_EASE = 0.08; // staggered landings: the view's speed toward where it is going, as a part of the way there a tick
const RAID_SWEEP_GRIP = 0.12; // and how quickly it comes up to that speed
const RAID_LAND = 120;        // ticks a ship takes to come down
const RAID_DESCENT = 1;       // pixels a tick it comes down the screen
const RAID_DEPLOY = 60;       // ticks after landing before its buggy drives out
const RAID_SPEED = 0.26;      // a buggy: about a second a tile
const RAID_BUGGIES = 2;       // each ship sends out this many, one after another: the next once the last is destroyed
const RAID_AGAIN = 60;        // ticks after that before it drives out
export const RAID_FLED_COOL = 240; // ticks a buggy cannot be caught again after the party leaves a fight with it

// The ships at the ancient port on Throme, once they are down (see
// updateHunt). Each sends out a buggy after the Orion while it is near the
// pad, and another five seconds after that one is gone (Doug, 2026-12-19).
const HUNT_SPEED = 1.15;      // pixels a tick: the Orion does 1.6, or 2 with the grav unit
const HUNT_AGAIN = 300;       // ticks before a ship sends out another, after its buggy is destroyed or eaten
const HUNT_FIRST = 45;        // ticks before the first goes out, once the Orion is in range
const HUNT_RANGE = 24;        // tiles from the pad's middle the Orion has to be within for them to come after it
const HUNT_CLOSE = 3;         // tiles: this close, a buggy drives straight at the Orion, whatever its part
const HUNT_AHEAD = 4;         // tiles ahead of the Orion that a buggy heading it off makes for
const HUNT_FLANK = 3;         // and to its side, for one coming round the flank
const FIRE_SOUND = 22;        // ticks between the shots heard from a party under fire
const HEAP_SPEED = 1.4;       // Thomas's heap, in pixels a tick: a hair slower than the Orion without its grav unit (1.6), and it does not get one
export const HUNT_FIGHT_COOL = 150; // ticks the buggies leave the Orion alone after a fight with one
// The part each ship's buggy plays, by the ship (see huntGoal).
const HUNT_PARTS = ['chase', 'ahead', 'cutoff', 'flank', 'flank'];
const NOOK_SEEN = 2.3; // tiles from which a door or a release set into a wall is marked (Soltaris; Doug, 2026-12-24)
// The scenes on the map after a fight at the port (see updateScene), in ticks.
const DOOR_HOLD = 60;         // ticks the view rests on a door that has just opened (Soltaris)
const SCENE_EASE = 0.08;      // the view's speed toward where it is going, as a part of the way there a tick
const TOPPLE = { fall: 30, falling: 36, worm: 70, wormSpeed: 1.8, swallow: 8, dust: 110 };
// Thomas's arrival (updateCrash): `pan` ticks looking up toward the gap he
// comes by, then in at `speed`; the tower takes `falling` to go over,
// teetering for the first `teeter` of that; the
// worm comes under it `worm` ticks after he hits it, goes about under the
// concrete for `linger`, and wanders off at `wormSpeed`.
const CRASH = { pan: 70, speed: 1.8, skid: 40, falling: 150, teeter: 0.5, worm: 190, wormSpeed: 1.6, linger: 150, dust: 110 };
const RAM = { start: 35, accel: 0.12, most: 4.5, hold: 70, shake: 18 };
const FLIGHT = { lift: 50, speed: 3.2, land: 50, height: 20 };
// The ship leaving Throme: lifting off beside the Village, then up the map
// faster and faster and off the top of it (`hold` ticks after it is gone).
const WALKER_FRAME_TICKS = 5; // a frame of the walk on foot: the four take about a tile and a half
const ASCENT = { lift: 60, height: 24, accel: 0.06, most: 6, hold: 30 };
// Seconds from lift-off to the end of the ascent, for a ship whose top is
// `y` pixels down the map: the view stops at the map's top edge, so it is
// gone once it is up past that. The surface theme fades over this time
// (main.js, "the voyage").
function ascentSeconds(y) {
  let vy = 0, ticks = 0;
  while (y + TILE > 0 && ticks < 3600) { vy = Math.min(ASCENT.most, vy + ASCENT.accel); y -= vy; ticks++; }
  return (ticks + ASCENT.hold) / 60;
}
// And coming in to dock at Soltaris: up from below the screen, slowing into
// the clamp, then a moment before the party steps out.
const DOCK = { rise: 210, height: 14, hold: 50 };
// And pulling out again, with those let off standing by: `wait` ticks in the
// clamp first, then backward out of it, gathering speed, until it is off the
// screen, and `hold` ticks of empty stars.
const UNDOCK = { wait: 45, accel: 0.014, most: 1.6, hold: 25 };

// The Epsilon's skiff (see spawnChaser). The Orion does 1.6.
const SKIFF_SPEED = 4;        // it cannot be outrun, and it turns as fast as it flies
const SKIFF_FROM = 9;         // tiles from the Orion it appears, at least: off the screen
const SKIFF_SIZE = 10;

// The sandworm of the deep Sodam (see updateWorm). First the sign: a
// patch of sand three tiles square churning as something moves fast under
// it. It makes for where the vehicle will be when the worm comes up, going
// by the way it is moving now, so driving straight on is driving into it.
// WORM_LOCK ticks before it comes up it stops following and trembles; then
// the worm bursts out of it, three tiles across, and anything in it is
// swallowed. The vehicle only turns at the edge of a tile, so getting out
// of the way in that moment is a near thing in the Orion as it was, and
// easier once it is faster.
const WORM_SIZE = 3 * TILE;     // the patch, and the worm's mouth
const WORM_FROM = [5, 8];       // tiles from the vehicle the sign first shows, at least and at most
const WORM_RISE = [120, 240];   // ticks from the first sign to the worm coming up: two to four seconds
const WORM_LOCK = 24;           // ticks before it comes up that the sign stops following
const WORM_SPEED = 4;           // pixels a tick the sign moves, at most (the Orion does 1.6, or 2), tile by tile
const WORM_UP = 80;             // ticks the worm is out of the sand
const WORM_BITE = 54;           // for the first so many of them it swallows what it touches
// Swallowing the vehicle (drawGulp), in ticks from when it is caught: the
// mouth holds it until the first, drags it down by the second, and has
// closed over it and gone by the third. WORM_GULP is the whole of it.
const WORM_GULP_PHASES = [30, 70, 100];
const WORM_GULP = 115;
const WORM_REACH = 24;          // pixels from its middle that it swallows, each way
const WORM_REST = [150, 330];   // ticks after one goes down before the next sign
const WORM_FIRST = 90;          // ticks into the desert before the first

const ASH = 46;               // flecks of red ash in the air over the burning map
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // up, right, down, left
const DIR_NAMES = ['up', 'right', 'down', 'left']; // the input action for each

// Put a bike on the map, circling the blocks `spec.round` names. Returns
// the tiles its loop runs along, as [x, y].
function addLoop(map, spec) {
  const centre = (tx, ty) => ({ x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 });
  if (spec.run) {
    // There and back along a line of tiles.
    const tiles = [];
    for (let i = 1; i < spec.run.length; i++) {
      let [x, y] = spec.run[i - 1];
      const [x1, y1] = spec.run[i];
      for (;;) { tiles.push([x, y]); if (x === x1 && y === y1) break; x += Math.sign(x1 - x); y += Math.sign(y1 - y); }
    }
    const pts = spec.run.map(([x, y]) => centre(x, y));
    map.addBike([...pts, ...pts.slice(1, -1).reverse()], spec.start);
    return tiles;
  }
  const [c0, c1, r0, r1] = spec.round;
  // The ring of street just outside those blocks, as corner points in pixels.
  const x0 = CITY_COLS[c0][0] - 1, x1 = CITY_COLS[c1][1] + 1, y0 = CITY_ROWS[r0][0] - 1, y1 = CITY_ROWS[r1][1] + 1;
  const tiles = [];
  for (let i = x0; i <= x1; i++) tiles.push([i, y0], [i, y1]);
  for (let j = y0; j <= y1; j++) tiles.push([x0, j], [x1, j]);
  const path = [centre(x0, y0), centre(x1, y0), centre(x1, y1), centre(x0, y1)];
  if (spec.reverse) path.reverse();
  map.addBike(path, spec.start);
  return tiles;
}

function buildThrome(map) {
  const rand = makeRng(1568);
  const W = map.width, H = map.spec.height; // the deep Sodam is built after, by buildSodam
  for (let i = 0; i < W * H; i++) map.tiles[i] = rand() < 0.22 ? O.SAND_B : O.SAND;

  // Tiles that must stay clear of rubble: bike loops, the cities, the
  // Village's later stops, and the rows each side of the belt and the line.
  const reserved = new Set();
  const loops = new Set();   // the tiles the bikes' loops run along
  const key = (x, y) => y * W + x;
  const ruin = () => { const r = rand(); return r < 0.45 ? O.RUIN : r < 0.75 ? O.RUIN_B : O.RUIN_C; };
  const inCol = (x) => CITY_COLS.some(([a, b]) => x >= a && x <= b);
  const inRow = (y) => CITY_ROWS.some(([a, b]) => y >= a && y <= b);

  // The city's streets are paved, alleys and all.
  for (let y = CITY_TOP; y <= CITY_BOTTOM; y++) {
    for (let x = 0; x < W; x++) if (!inDesert(x, y) && !(inCol(x) && inRow(y))) map.set(x, y, O.ROAD);
  }
  // Its blocks. Some are gone altogether, some are cut by an alley, and
  // some have lost a corner.
  for (const [x0, x1] of CITY_COLS) {
    for (const [y0, y1] of CITY_ROWS) {
      if (inDesert(x0, y0) || inDesert(x1, y1) || rand() < EMPTY_LOTS) continue;
      const w = x1 - x0 + 1;
      const alley = w >= 4 && rand() < ALLEYS ? x0 + 1 + Math.floor(rand() * (w - 2)) : -1;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) map.set(x, y, x === alley ? O.ROAD : ruin());
      if (rand() < NOTCHES) map.set(rand() < 0.5 ? x0 : x1, rand() < 0.5 ? y0 : y1, O.SAND);
    }
  }
  for (const [x, y, w, h] of BLOCKS) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) map.set(x + i, y + j, ruin());
  }
  // The narrow blocks along the east edge, with their own dice so the rest
  // of the city comes out as it was.
  const edgeRand = makeRng(4647);
  for (const [y0, y1] of CITY_ROWS) {
    for (let y = y0; y <= y1; y++) for (const x of EDGE_BLOCKS) {
      const r = edgeRand();
      map.set(x, y, r < 0.45 ? O.RUIN : r < 0.75 ? O.RUIN_B : O.RUIN_C);
    }
  }

  for (const spec of BIKES) for (const [x, y] of addLoop(map, spec)) loops.add(key(x, y));
  for (const k of loops) reserved.add(k);

  // Whether everything open can be reached from everything else.
  const openCount = () => { let n = 0; for (let i = 0; i < W * H; i++) if (!SOLID.has(map.tiles[i])) n++; return n; };
  const reachable = () => {
    const seen = new Uint8Array(W * H), queue = [key(START.x, START.y)];
    seen[queue[0]] = 1;
    let n = 0;
    while (queue.length) {
      const k = queue.pop(), x = k % W, y = Math.floor(k / W);
      n++;
      for (const [dx, dy] of DIRS) {
        const nx = x + dx, ny = y + dy;
        if (map.solidAt(nx, ny) || seen[key(nx, ny)]) continue;
        seen[key(nx, ny)] = 1;
        queue.push(key(nx, ny));
      }
    }
    return n;
  };
  const connected = () => reachable() === openCount();

  // The ruins and Saigon are each the way into something bigger: a building
  // three tiles by three, with the place as the door in the middle of one
  // side. So that the building is part of a block and not a plug in a
  // street, the place may shift up to SITE_SHIFT tiles from where CITIES
  // puts it: of everywhere it could go, it takes the spot that swallows the
  // least street, then the nearest, with a door facing south preferred (the
  // tiles are drawn from the south). The street outside the door stays open,
  // no bike's loop comes within two tiles of the door, and everything can
  // still be reached. Ruins are shells with the roof gone; Saigon still has
  // its roof.
  const SITE_SHIFT = 4;
  const nearLoop = (x, y) => {
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (loops.has(key(x + i, y + j))) return true;
    return false;
  };
  const sites = new Set();
  for (const c of map.cities) {
    if (c.late || (!c.ruin && c.area !== 'saigon')) continue;
    const options = [];
    for (let oy = -SITE_SHIFT; oy <= SITE_SHIFT; oy++) {
      for (let ox = -SITE_SHIFT; ox <= SITE_SHIFT; ox++) {
        const x = c.x + ox, y = c.y + oy; // the door
        if (nearLoop(x, y)) continue;
        for (const [n, [dx, dy]] of [[0, -1], [0, 1], [-1, 0], [1, 0]].entries()) { // which way the building lies from its door
          const ax = x - dx, ay = y - dy; // the tile outside the door
          if (!map.get(ax, ay) || map.solidAt(ax, ay) || map.inBelt(ay)) continue;
          const tiles = [];
          for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) tiles.push([x + dx + i, y + dy + j]);
          if (tiles.some(([tx, ty]) => !map.get(tx, ty) || loops.has(key(tx, ty)) || map.inBelt(ty) || ty <= LINE_Y + 1 && ty >= LINE_Y)) continue;
          const street = tiles.filter(([tx, ty]) => !map.solidAt(tx, ty)).length;
          options.push({ x, y, ax, ay, tiles, cost: street * 10 + Math.abs(ox) + Math.abs(oy) + (n ? 3 : 0) });
        }
      }
    }
    options.sort((a, b) => a.cost - b.cost);
    for (const o of options) {
      const before = o.tiles.map(([x, y]) => map.get(x, y));
      for (const [x, y] of o.tiles) map.set(x, y, c.ruin ? O.RUIN_B : O.RUIN);
      map.set(o.x, o.y, O.SAND);
      if (connected()) {
        c.x = o.x;
        c.y = o.y;
        sites.add(c);
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) reserved.add(key(o.ax + i, o.ay + j));
        break;
      }
      for (const [n, [x, y]] of o.tiles.entries()) map.set(x, y, before[n]); // no good: put it back and try the next
    }
  }

  // Every other place stands in a little square of bare ground, three tiles
  // by three, so that it shows up among the buildings.
  const places = [...map.cities.filter((c) => !sites.has(c) && !c.late).map((c) => [c.x, c.y]), ...VILLAGE_STOPS, [START.x, START.y]];
  for (const [x, y] of places) {
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        if (map.get(x + i, y + j) && !map.inBelt(y + j)) map.set(x + i, y + j, O.SAND);
        reserved.add(key(x + i, y + j));
      }
    }
  }
  for (const c of sites) reserved.add(key(c.x, c.y));

  for (const [x, y, w, h] of ROADS) {
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) if (!map.solidAt(x + i, y + j)) map.set(x + i, y + j, O.ROAD);
    }
  }

  // The belt, and a clear row on each side of it for the Orion to wait in.
  // The line is kept clear too, so it can be reached from every column.
  for (let x = 0; x < W; x++) {
    for (let y = BELT_TOP; y < BELT_TOP + BELT_ROWS; y++) map.set(x, y, O.BURN);
    for (const y of [BELT_TOP - 1, BELT_TOP + BELT_ROWS, LINE_Y, LINE_Y + 1]) reserved.add(key(x, y));
  }

  // Rubble. In the city it is dropped in the streets: it turns a street two
  // tiles wide into one, on the side the patrols do not use, so the way past
  // is the way they come. Elsewhere it is scattered over open ground. A
  // piece is only left where everything open can still be reached from
  // everything else, so rubble can never close off a path.
  const drop = (count, wanted) => {
    for (let placed = 0, tries = 0; placed < count && tries < 6000; tries++) {
      const x = Math.floor(rand() * W), y = Math.floor(rand() * H);
      const was = map.get(x, y);
      if (SOLID.has(was) || reserved.has(key(x, y)) || map.inBelt(y) || !wanted(x, y, was)) continue;
      map.set(x, y, O.RUBBLE);
      if (!connected()) { map.set(x, y, was); continue; }
      placed++;
    }
  };
  // In a street, and not next to another piece: chokepoints, not walls.
  const alone = (x, y) => {
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (map.get(x + i, y + j) === O.RUBBLE) return false;
    return true;
  };
  // Only where the street is two wide (the piece is in a two-by-two square
  // of open street), so there is always a way round it. Never in an alley.
  const wide = (x, y) => [[-1, -1], [0, -1], [-1, 0], [0, 0]].some(([ox, oy]) => {
    for (let j = 0; j <= 1; j++) for (let i = 0; i <= 1; i++) if (map.solidAt(x + ox + i, y + oy + j)) return false;
    return true;
  });
  drop(STREET_RUBBLE, (x, y, was) => was === O.ROAD && y >= CITY_TOP && alone(x, y) && wide(x, y));
  drop(RUBBLE_COUNT, (x, y, was) => {
    if (was === O.ROAD) return false;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (SOLID.has(map.get(x + i, y + j))) return false;
    return true;
  });
}


// After the time skip. The same map in a second state, put on by
// `Overworld.burn()` when the party comes back through the gate:
//   flashfires   patches of two to four tiles in the streets and on open
//                ground south of the belt, thickest round Saigon. A patch
//                lights all at once, on the belt's cycle (its cracks glow
//                first), and each patch keeps its own time. Like the belt
//                they throw the Orion back and never close anything off:
//                waiting for a patch to go out always gets past it.
//   patrols      none. The bikes are gone from the streets.
//   the ruins    gone too, with whatever and whoever was still in them:
//                each is shut and off the map.
//   the Regan camp is gone from the map.
//   the look     drawn under a red wash, with red ash falling (see draw).
// From the chapter 5 notes (docs/plot.md, "What the party would learn next"): Saigon
// and the land round it burning under a rain of red ash, flashfires over
// land that used to be safe, the Protomac holding most of it, the Regan
// camp gone. Where the fires are is invented, and so is the map having no
// patrols and no ruins (Doug's call; the notes have more patrols).
const FIRE_PATCHES = 54;      // how many patches of flashfire
const FIRE_NEAR = 26;         // tiles from Saigon within which they are thickest
const FIRE_FAR_CHANCE = 0.3;  // of a patch far from Saigon being kept
// And lines of it across every way through, so that no direction is a clear
// run (Doug, 2026-12-23): the open ground south of the belt is shared out
// into pockets round points no more than POCKET tiles' drive from one, and
// every way from one pocket into the next has fire across it, in patches of
// LINE_PATCH tiles at most, each keeping its own time. The two rows under
// the belt are left clear, for whoever it throws back. Invented.
const POCKET = 9, LINE_PATCH = 4;

// The passage: a district of ruin in the north-east, past the belt and
// east of Cisguard, with one narrow way wound through it. It is only there
// in the burning state, where nothing was before but open ground and one
// block of ruin (nobody has had a reason to look). At its far end is the
// Epsilon encampment; half way along, down a short spur, a ruin that is
// still burning. Both are put on the map by the story (story.js). Flashfire
// burns in the passage itself, and across the spur. Invented.
//   #  ruin    .  the way through    R  the ruin    E  the encampment
const PASSAGE_AT = { x: 31, y: 2 };
const PASSAGE = [
  '#################',
  '#.......##......#',
  '#.#####.##.####.#',
  '#.#R....##.#E.#.#',
  '#.#####.##.##.#.#',
  '#.#####....##...#',
  '#.###############',
];
// Its flashfire, as [x, y, length, dx, dy, phase]: each a patch like any other.
const PASSAGE_FIRES = [[34, 3, 3, 1, 0, 0], [36, 5, 2, 1, 0, 140], [41, 4, 2, 0, 1, 70], [46, 5, 2, 0, 1, 30]];

// The lines of flashfire between pockets of open ground (POCKET).
function fireLines(map, places) {
  const rand = makeRng(7331), W = map.width, H = map.spec.height, TOP = BELT_TOP + BELT_ROWS + 2;
  const key = (x, y) => y * W + x;
  const open = (x, y) => x >= 0 && x < W && y >= TOP && y < H && !map.solidAt(x, y);
  const clear = (x, y) => !places.some(([px, py]) => Math.abs(px - x) <= 1 && Math.abs(py - y) <= 1);
  // Which pocket each tile is in, and how far it is from that pocket's middle.
  const pocket = new Int16Array(W * H).fill(-1), far = new Int16Array(W * H).fill(32767);
  const spread = (seeds) => {
    const queue = [];
    for (const [x, y, p] of seeds) if (open(x, y) && far[key(x, y)] > 0) { far[key(x, y)] = 0; pocket[key(x, y)] = p; queue.push([x, y]); }
    for (let i = 0; i < queue.length; i++) {
      const [x, y] = queue[i], k = key(x, y);
      for (const [dx, dy] of DIRS) {
        const n = key(x + dx, y + dy);
        if (!open(x + dx, y + dy) || far[n] <= far[k] + 1) continue;
        far[n] = far[k] + 1;
        pocket[n] = pocket[k];
        queue.push([x + dx, y + dy]);
      }
    }
  };
  // Every place is the middle of one, with the clear ground round it, so
  // that no line has to cross there. Then one more wherever is furthest off.
  let count = 0;
  for (const [px, py] of places) {
    const seeds = [];
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) seeds.push([px + i, py + j, count]);
    spread(seeds);
    count++;
  }
  for (;;) {
    let best = -1;
    for (let y = TOP; y < H; y++) for (let x = 0; x < W; x++) if (open(x, y) && (best < 0 || far[key(x, y)] > far[best])) best = key(x, y);
    if (best < 0 || far[best] <= POCKET) break;
    spread([[best % W, Math.floor(best / W), count++]]);
  }
  // Fire on one side of every edge between two pockets.
  const burns = (x, y) => map.patch[key(x, y)] >= 0;
  const line = new Set();
  for (let y = TOP; y < H; y++) for (let x = 0; x < W; x++) {
    if (!open(x, y)) continue;
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const nx = x + dx, ny = y + dy;
      if (!open(nx, ny) || pocket[key(nx, ny)] === pocket[key(x, y)]) continue;
      const sides = pocket[key(x, y)] < pocket[key(nx, ny)] ? [[x, y], [nx, ny]] : [[nx, ny], [x, y]];
      if (sides.some(([sx, sy]) => burns(sx, sy) || line.has(key(sx, sy)))) continue;
      const at = sides.find(([sx, sy]) => clear(sx, sy));
      if (at) line.add(key(...at));
    }
  }
  // In patches, each with its own time.
  while (line.size) {
    const patch = [line.values().next().value], phase = Math.floor(rand() * FLARE_PERIOD);
    line.delete(patch[0]);
    for (let i = 0; i < patch.length; i++) {
      const x = patch[i] % W, y = Math.floor(patch[i] / W);
      map.set(x, y, O.BURN);
      map.patch[patch[i]] = phase;
      for (const [dx, dy] of DIRS) if (patch.length < LINE_PATCH && line.delete(key(x + dx, y + dy))) patch.push(key(x + dx, y + dy));
    }
  }
}

function burnThrome(map) {
  const rand = makeRng(2023);
  const W = map.width, H = map.spec.height; // the city's rows, whether or not the Sodam is open
  const camp = map.cities.find((c) => c.camp);
  if (camp.revealed) map.set(camp.x, camp.y, map.spec.ground);
  camp.revealed = false;
  camp.gone = true;

  // The ruins: the chance to search them has passed. One that was a way
  // into a building (its door is in the middle of one wall) is walled up;
  // one out on open ground is just gone.
  for (const c of map.cities.filter((c) => c.ruin && !c.late)) {
    const inWall = (map.solidAt(c.x - 1, c.y) && map.solidAt(c.x + 1, c.y)) || (map.solidAt(c.x, c.y - 1) && map.solidAt(c.x, c.y + 1));
    map.set(c.x, c.y, inWall ? O.RUIN_B : map.spec.ground);
    c.revealed = false;
    c.gone = true;
  }

  map.bikes = [];

  // No fire on a place or beside one (nobody comes out of an area into it),
  // nor where the Village stops or the Orion started.
  const places = [...map.cities.map((c) => [c.x, c.y]), ...VILLAGE_STOPS, [START.x, START.y]];
  const free = (x, y) => y > BELT_TOP + BELT_ROWS + 1 && !map.solidAt(x, y) && map.patch[y * W + x] < 0
    && !places.some(([px, py]) => Math.abs(px - x) <= 1 && Math.abs(py - y) <= 1);
  const saigon = map.cityFor('saigon');
  for (let placed = 0, tries = 0; placed < FIRE_PATCHES && tries < 6000; tries++) {
    const x = Math.floor(rand() * W), y = Math.floor(rand() * H);
    if (!free(x, y)) continue;
    if (Math.abs(x - saigon.x) + Math.abs(y - saigon.y) > FIRE_NEAR && rand() > FIRE_FAR_CHANCE) continue;
    const [dx, dy] = DIRS[Math.floor(rand() * 4)], length = 2 + Math.floor(rand() * 3), phase = Math.floor(rand() * FLARE_PERIOD);
    for (let i = 0; i < length && free(x + dx * i, y + dy * i); i++) {
      map.set(x + dx * i, y + dy * i, O.BURN);
      map.patch[(y + dy * i) * W + x + dx * i] = phase;
    }
    placed++;
  }

  fireLines(map, places);

  // The passage, with its own run of numbers so that nothing above changes.
  const crumble = makeRng(4107);
  for (const [j, row] of PASSAGE.entries()) {
    for (const [i, ch] of [...row].entries()) {
      const r = crumble();
      map.set(PASSAGE_AT.x + i, PASSAGE_AT.y + j, ch === '#' ? (r < 0.45 ? O.RUIN : r < 0.75 ? O.RUIN_B : O.RUIN_C) : map.spec.ground);
    }
  }
  map.set(PASSAGE_AT.x + 1, PASSAGE_AT.y + PASSAGE.length, map.spec.ground); // outside the way in
  for (const [x, y, length, dx, dy, phase] of PASSAGE_FIRES) {
    for (let i = 0; i < length; i++) {
      map.set(x + dx * i, y + dy * i, O.BURN);
      map.patch[(y + dy * i) * W + x + dx * i] = phase;
    }
  }
  // Whatever of it the story has already put on the map.
  for (const c of map.cities) if (c.revealed && !c.gone) map.set(c.x, c.y, map.tileFor(c));
}

// The deep Sodam: the desert south of the city, rows H to H + SODAM_ROWS.
// It is off the map (the map ends at the city's last street) until Gan
// says where Walter went (story.js, opensDesert), and then it is open for
// good. Nearly empty: sand, long dunes, rock here and there and nothing
// else, a long way to drive, and at the far end the ancient port: a hangar
// with its communications tower, on a great pad of ruined concrete with
// launch towers standing far apart on it. It is
// built along with the rest of the map, with its own run of numbers so
// that nothing above changes, and kept out of sight by the map's height.
// The Sodam is from the chapter 1 notes ("an expanse of land that holds
// many forgotten treasures"); the deep Sodam, its size and the port's
// layout are invented, and the port is Doug's brief (2026-11-22), the pad
// and its towers too.
const PORT_AT = { x: 31, y: PORT_ROW };  // the port's door (CITIES)
const PORT_HANGAR = [-3, 1, 7, 3];    // the hangar, as [x, y, w, h] from the port's door
const PORT_PAD = [-13, -9, 27, 15];   // the pad, as [x, y, w, h] from the door, round the hangar
const PAD_DRIFT = [0.35, 0.08];       // of the pad's tiles that the sand has taken back: round its edge, and inside
const PAD_CRACKED = 0.15;              // of the rest, cracked
const PAD_RUBBLE = 6;                 // pieces of rubble lying on it, each on its own
// The launch towers, as [x, y] from the door, and which side of each a
// ship comes down on once Walter is dead (main.js, "the ships"). In the
// order the ships land: round the pad counterclockwise, from the south-east.
const PORT_TOWERS = [[10, 3, -1], [10, -7, -1], [0, -8, 1], [-10, -7, 1], [-10, 3, 1]];
const PORT_LANDINGS = PORT_TOWERS.map(([dx, dy, side]) => ({ x: PORT_AT.x + dx + side, y: PORT_AT.y + dy }));
// A sixth, on the pad's top edge to the north-east, that no ship comes down
// beside: it is there for Thomas to run into (the scene 'crash').
const SPARE_TOWER = [5, -8];
const PAD_MIDDLE = { x: PORT_AT.x + PORT_PAD[0] + PORT_PAD[2] / 2, y: PORT_AT.y + PORT_PAD[1] + PORT_PAD[3] / 2 }; // in tiles
const SODAM_DUNES = 87;               // ridges, each a run of dune tiles
const SODAM_ROCK = 112;               // pieces of rock, each on its own
// Walls of rock right across the desert, each with one way through, at
// alternate ends: the drive south goes side to side. As rows down from the
// city; each is 1 to 3 rows thick, ragged. The gap is SODAM_GAP wide, and
// starts SODAM_GAP_IN tiles in from its side, give or take. Doug's brief
// (2026-12-20): deeper, with obstacles that force passage side to side.
const SODAM_WALLS = [24, 48, 72, 96];
const SODAM_GAP = 6, SODAM_GAP_IN = [2, 7];

// What is left of a road, from the city's last street through every gap in
// the walls to the port, winding, with a fork off it to the buried hatch:
// something to follow, so that neither is missed. It was two tiles wide,
// and ROAD_LEFT of it is still there, spread evenly enough that the next
// piece is always in sight. It is only to look at: the sand is loose under
// it, and the worm comes up through it. Doug's brief (2026-12-23): sparse,
// about one tile in four. The way it winds is invented.
const ROAD_LEFT = 1 / 4, ROAD_STRETCH = 4; // of its tiles, and how many tiles along each share is taken from

function layOldRoad(map, gaps) {
  const rand = makeRng(8128), top = map.spec.height, W = map.width;
  const port = map.cities.find((c) => c.port), hatch = map.cities.find((c) => c.hatch);
  const between = (a, b, k, aside) => [a[0] + (b[0] - a[0]) * k + aside, a[1] + (b[1] - a[1]) * k];
  // Straight through each gap, and a bend or two on the way to the next.
  const main = [[24, top - 1], [27, top + 5], [17, top + 12]];
  for (const [n, [x, y]] of gaps.entries()) {
    main.push([x, y - 3], [x, y + 5]);
    const next = gaps[n + 1] ? [gaps[n + 1][0], gaps[n + 1][1] - 3] : [port.x, port.y + PORT_PAD[1]];
    const from = [x, y + 5];
    // Past the first wall it keeps to its side for a while, so that the fork to the hatch leaves it.
    if (n === 0) main.push([x + 2, hatch.y - 1], [x + 7, hatch.y + 6]);
    else main.push(between(from, next, 0.35, 5 * (n % 2 ? 1 : -1)), between(from, next, 0.68, 4 * (n % 2 ? -1 : 1)));
  }
  main.push([port.x, port.y + PORT_PAD[1]]);
  const fork = [[gaps[0][0] + 2, hatch.y - 1], [gaps[0][0] + 7, hatch.y - 3], [hatch.x - 6, hatch.y + 1], [hatch.x - 2, hatch.y]];
  for (const points of [main, fork]) {
    // A smooth curve through the points, as the pairs of tiles it was laid on.
    const line = [], had = new Set();
    for (let i = 0; i + 1 < points.length; i++) {
      const [p0, p1, p2, p3] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
      const steps = Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) * 4);
      let was = null;
      for (let s = 0; s <= steps; s++) {
        const k = s / steps;
        const [x, y] = [0, 1].map((a) => 0.5 * (2 * p1[a] + (p2[a] - p0[a]) * k + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * k * k + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * k * k * k));
        const across = was && Math.abs(x - was[0]) > Math.abs(y - was[1]);
        was = [x, y];
        const tx = Math.round(x), ty = Math.round(y);
        for (const [wx, wy] of [[tx, ty], across ? [tx, ty + 1] : [tx + 1, ty]]) {
          if (wx < 0 || wx >= W || wy < top || had.has(wy * W + wx)) continue;
          had.add(wy * W + wx);
          line.push([wx, wy]);
        }
      }
    }
    for (let i = 0; i < line.length; i += ROAD_STRETCH * 2) {
      const share = line.slice(i, i + ROAD_STRETCH * 2).filter(([x, y]) => [O.SAND, O.SAND_B, O.DUNE_A, O.DUNE_B].includes(map.get(x, y)));
      for (let n = Math.round(share.length * ROAD_LEFT); n > 0; n--) {
        const [[x, y]] = share.splice(Math.floor(rand() * share.length), 1);
        map.set(x, y, [O.OLD_ROAD_A, O.OLD_ROAD_B, O.OLD_ROAD_C][Math.floor(rand() * 3)]);
      }
    }
  }
}

function buildSodam(map) {
  const rand = makeRng(5150);
  const W = map.width, top = map.spec.height, H = map.height;
  for (let y = top; y < H; y++) for (let x = 0; x < W; x++) map.set(x, y, rand() < 0.22 ? O.SAND_B : O.SAND);
  const port = map.cities.find((c) => c.port);
  const [px, py, pw, ph] = PORT_PAD;
  const nearPort = (x, y) => x >= port.x + px - 2 && x < port.x + px + pw + 2 && y >= port.y + py - 2;
  // Ridges run east or west across the sand along one row (the crest's
  // wave meets itself at every tile's edge, so a ridge has no seams).
  for (let i = 0; i < SODAM_DUNES; i++) {
    let x = Math.floor(rand() * W);
    const y = top + 2 + Math.floor(rand() * (SODAM_ROWS - 3));
    const dx = rand() < 0.5 ? 1 : -1, length = 5 + Math.floor(rand() * 10);
    for (let j = 0; j < length; j++, x += dx) {
      const kind = rand() < 0.35 ? O.DUNE_B : O.DUNE_A;
      if (y < H && !nearPort(x, y)) map.set(x, y, kind);
    }
  }
  // The walls, the first with its gap on the west side.
  const gaps = []; // the middle of each, for the road
  for (const [n, row] of SODAM_WALLS.entries()) {
    const y0 = top + row, inset = SODAM_GAP_IN[0] + Math.floor(rand() * (SODAM_GAP_IN[1] - SODAM_GAP_IN[0] + 1));
    const gap = n % 2 === 0 ? inset : W - inset - SODAM_GAP;
    gaps.push([gap + SODAM_GAP / 2 - 1, y0 + 1]);
    for (let x = 0; x < W; x++) {
      if (x >= gap && x < gap + SODAM_GAP) continue;
      // Always the middle row, so that the wall has no gaps on the diagonal.
      const up = rand() < 0.5, down = rand() < 0.5;
      for (let j = up ? 0 : 1; j <= (down ? 2 : 1); j++) map.set(x, y0 + j, O.RUBBLE);
    }
  }
  const nearWall = (y) => SODAM_WALLS.some((row) => y >= top + row - 2 && y <= top + row + 4);
  // Rock, never next to anything solid, so that nothing is ever closed off,
  // and not by the walls, where it could narrow a way through.
  for (let placed = 0, tries = 0; placed < SODAM_ROCK && tries < 3000; tries++) {
    const x = Math.floor(rand() * W), y = top + 2 + Math.floor(rand() * (SODAM_ROWS - 2));
    if (nearPort(x, y) || nearWall(y)) continue;
    let clear = true;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (map.solidAt(x + i, y + j)) clear = false;
    if (!clear) continue;
    map.set(x, y, O.RUBBLE);
    placed++;
  }
  // The roof of the buried lab: a slab of old concrete round its hatch, five
  // tiles by five, which the worm cannot come up through.
  const hatch = map.cities.find((c) => c.hatch);
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
    const corner = Math.abs(i) === 2 && Math.abs(j) === 2;
    map.set(hatch.x + i, hatch.y + j, corner ? O.SAND_B : (i * 3 + j * 5 + 20) % 7 === 0 ? O.PAD_CRACK : O.PAD);
  }
  // The pad: old concrete, cracked and broken, the sand drifted over it
  // round the edges and in patches inside.
  for (let j = 0; j < ph; j++) {
    for (let i = 0; i < pw; i++) {
      const x = port.x + px + i, y = port.y + py + j;
      if (y >= H) continue;
      const edge = i === 0 || j === 0 || i === pw - 1 || j === ph - 1;
      map.set(x, y, rand() < PAD_DRIFT[edge ? 0 : 1] ? (rand() < 0.5 ? O.SAND_B : O.SAND) : rand() < PAD_CRACKED ? O.PAD_CRACK : O.PAD);
    }
  }
  // The hangar behind the door.
  const [hx, hy, hw, hh] = PORT_HANGAR;
  for (let j = 0; j < hh; j++) {
    for (let i = 0; i < hw; i++) map.set(port.x + hx + i, port.y + hy + j, rand() < 0.5 ? O.RUIN : rand() < 0.5 ? O.RUIN_B : O.RUIN_C);
  }
  map.set(port.x, port.y, O.PAD);
  // The launch towers, with clear concrete round each where a ship will come down.
  for (const [dx, dy] of PORT_TOWERS) {
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) map.set(port.x + dx + i, port.y + dy + j, O.PAD);
    map.set(port.x + dx, port.y + dy, O.LAUNCH);
  }
  map.set(port.x + SPARE_TOWER[0], port.y + SPARE_TOWER[1], O.LAUNCH);
  map.lastGap = { x: gaps[gaps.length - 1][0], y: gaps[gaps.length - 1][1] }; // the way through the last wall: Thomas comes by it
  // Rubble here and there, never by a tower or the door, and never closing anything off.
  const keepClear = (x, y) => [...PORT_TOWERS, SPARE_TOWER].some(([dx, dy]) => Math.abs(x - port.x - dx) <= 2 && Math.abs(y - port.y - dy) <= 1)
    || (Math.abs(x - port.x) <= 4 && y >= port.y - 1 && y <= port.y + hy + hh);
  for (let placed = 0, tries = 0; placed < PAD_RUBBLE && tries < 500; tries++) {
    const x = port.x + px + 1 + Math.floor(rand() * (pw - 2)), y = port.y + py + 1 + Math.floor(rand() * (ph - 2));
    if (y >= H || keepClear(x, y)) continue;
    let clear = true;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (map.solidAt(x + i, y + j)) clear = false;
    if (!clear) continue;
    map.set(x, y, O.RUBBLE);
    placed++;
  }

  layOldRoad(map, gaps);
}

// Throme, as a spec for the Overworld class.
export const THROME = {
  width: W, height: H,
  cities: CITIES,
  start: START,
  speed: ORION_SPEED,
  solid: SOLID,
  ground: O.SAND,
  belt: { top: BELT_TOP, rows: BELT_ROWS },
  lineY: LINE_Y,
  // The line stops the Orion until Cisguard is cleared. After the time skip there is nobody left to hold it.
  lineUp: (map) => !map.burning && !map.cityFor('cisguard').cleared,
  build: buildThrome,
  burn: burnThrome,
  desert: { rows: SODAM_ROWS, build: buildSodam },
  tileFor: (city) => city.hatch ? O.HATCH : city.port ? O.PORT : city.hub ? O.VILLAGE : city.camp || city.tents ? O.CAMP : city.ruin ? O.RUINS : city.cleared ? O.CITY_CLEAR : O.CITY,
  // The Returners' ships, once they are down round the port: landing lights
  // blinking (main.js, "the ships"). They only land; nothing drives out.
  // They come down one after another round the pad, each starting down
  // before the last is down, so that the whole of it is soon over, while the
  // view sweeps round the pad's middle (`round`) after them (startRaid).
  // Once they are down they hunt the Orion near the pad with buggies (`hunt`),
  // and each stands beside its launch tower (`towers`, in the same order).
  raid: {
    sites: PORT_LANDINGS, shipTile: O.SHIP, landOnly: true, stagger: { every: 38, jitter: 12, round: PAD_MIDDLE },
    towers: PORT_TOWERS.map(([dx, dy]) => ({ x: PORT_AT.x + dx, y: PORT_AT.y + dy })),
    spare: { x: PORT_AT.x + SPARE_TOWER[0], y: PORT_AT.y + SPARE_TOWER[1] },
    hunt: { middle: { x: Math.floor(PAD_MIDDLE.x), y: Math.floor(PAD_MIDDLE.y) }, range: HUNT_RANGE },
  },
  // The belt's tiles show where each is in its cycle of fire, and a landed
  // ship's lights blink, each in its own time.
  animate(map, tx, ty, id) {
    if (id === O.SHIP) return (map.tick + tx * 17 + ty * 7) % 60 < 8 ? O.SHIP_LIT : id;
    if (id !== O.BURN) return id;
    const fire = map.fireAt(tx, ty);
    if (fire === 'flare') return Math.floor(map.tick / 6 + tx + ty) % 2 ? O.FLARE_A : O.FLARE_B;
    return fire === 'warning' ? O.EMBER : id;
  },
};

// A world's map. `spec` is THROME or MOLUNIS; `sprites` has images for:
// tiles, vehicle, and bike (what patrols it: a bike, or a group of drones);
// Throme has `skiff` and `ship` as well, and Molunis `raider` and `ship`.
export class Overworld {
  constructor(spec, sprites) {
    this.spec = spec;
    this.sprites = sprites;
    this.width = spec.width;
    this.height = spec.height;
    this.patrolSpeed = spec.patrolSpeed || BIKE_SPEED;
    this.reset();
  }

  // The map as it is at the start of a game: nothing revealed or cleared,
  // every patrol on its loop, the vehicle where it starts. The constructor
  // uses it, and so do the dev tools when they jump about in the story.
  reset() {
    const spec = this.spec;
    // A desert past the map's south edge (Throme's deep Sodam) is built
    // with the rest, but the map is only `spec.height` high until it is
    // opened (see openDesert): nothing goes there, and nothing is seen.
    this.fullHeight = spec.height + (spec.desert ? spec.desert.rows : 0);
    this.height = spec.height;
    this.desertOpen = false;
    this.tiles = new Uint8Array(this.width * this.fullHeight);
    // A city is not on the map, and cannot be entered, until the story reveals it.
    this.cities = spec.cities.map((c) => ({ ...c, cleared: false, revealed: !!c.alwaysShown }));
    // What patrols this map: Protomac bikes on Throme, groups of drones on
    // Molunis. Both are called bikes here. They go at `patrolSpeed`.
    this.bikes = [];
    this.tick = 0;
    this.gateOpen = false; // the story has opened the gate between the worlds
    this.gateBroken = false; // and it has since been damaged: nothing goes through again
    this.disarmed = false; // Molunis: planetary defence's guns are off (main.js; molunis.js draws them)
    this.burning = false; // the map's second state, after the time skip: see burn()
    // Flashfire outside the belt, in the second state: for each tile, where
    // its patch is in the cycle at tick 0, or -1 for none.
    this.patch = new Int16Array(this.width * this.fullHeight).fill(-1);
    this.vehicle = { x: 0, y: 0, w: VEHICLE_SIZE, h: VEHICLE_SIZE, dir: 0, invulnerable: 0, moving: false, targetX: 0, targetY: 0, speed: 0 };
    this.stalled = new Set(); // directions held when a flashfire threw the vehicle back: ignored until let go of
    this.wanted = 0; // index into DIRS of the direction pressed most recently
    this.safe = null; // the last tile the vehicle rested on outside the belt
    this.raid = null; // ships landing and buggies on their way: see startRaid
    this.hunting = false; // the ships at the port send their buggies after the vehicle (main.js says when): see updateHunt
    this.scene = null; // something shown on the map after a fight at the port, with nothing else moving: see startScene
    this.sceneDone = null; // and the kind of the last one, once it is over, for the game to take
    this.sounds = []; // sounds for the game to play (overworld.js has no sound of its own)
    this.ate = 0; // buggies a worm has swallowed and the game has not yet been told of
    this.chaser = null; // the Epsilon's skiff, running the vehicle down: see spawnChaser
    this.worm = null; // the sandworm, under the sand or out of it: see updateWorm
    this.wormRest = WORM_FIRST; // ticks until the next one, while the vehicle is out in the desert
    this.boost = 1; // times the vehicle's speed (the Orion's salvaged grav unit: main.js, "back at the Village")
    this.viewW = 256;  // the size of the view, as last drawn
    this.viewH = 240;
    this.heap = false; // the party is in Thomas's heap and not the Orion (main.js, "Thomas to the port")
    this.engaged = null; // the buggy that has the other party pinned down (updateHunt)
    this.idle = null; // a second vehicle, parked while its party waits: { x, y, dir, who, heap } in tiles (main.js, the second party)
    this.lights = []; // searchlights sweeping the floor (Soltaris): see updateLights
    this.props = []; // things standing on the map that are not tiles: { img, x, y, dir } in tiles (the ship, docked at Soltaris)
    spec.build(this);
    if (spec.desert) {
      this.height = this.fullHeight;
      spec.desert.build(this);
      this.height = spec.height;
    }
    for (const c of this.cities) if (c.revealed) this.set(c.x, c.y, spec.tileFor(c));
    this.parkAt(spec.start);
  }

  // The desert past the south edge is on the map from now on (story.js, opensDesert).
  openDesert() {
    if (!this.spec.desert) return;
    this.height = this.fullHeight;
    this.desertOpen = true;
    for (const c of this.cities) if (c.hatch) this.reveal(c.area);
  }

  // Put the map into its second state, after the time skip (the world's spec
  // says what that is). Once: doing it again changes nothing. reset() undoes it.
  burn() {
    if (this.burning || !this.spec.burn) return;
    this.burning = true;
    this.gateBroken = true;
    this.spec.burn(this);
    const at = this.vehicleTile();
    if (this.patch[at.y * this.width + at.x] >= 0) this.parkAt(at);
  }

  // Whether a tile is one that burns: in the belt, or in a patch of flashfire.
  burns(tx, ty) {
    return this.inBelt(ty) || (tx >= 0 && tx < this.width && ty >= 0 && ty < this.height && this.patch[ty * this.width + tx] >= 0);
  }

  // A bike circling `path` (corner points in pixels), `start` ticks round it.
  // `id` names it for saving which are broken; by default it is the next in turn.
  addBike(path, start, id = this.bikes.length) {
    // state: patrol (on its loop) | chase (after the vehicle) | return (heading back)
    const bike = { id, path, seg: 0, x: path[0].x, y: path[0].y, dir: 0, state: 'patrol', chase: 0, cool: 0, route: [] };
    for (let t = 0; t < start; t++) this.moveBike(bike);
    this.bikes.push(bike);
  }

  get(x, y) {
    return x < 0 || x >= this.width || y < 0 || y >= this.height ? 0 : this.tiles[y * this.width + x];
  }

  set(x, y, id) {
    // The whole of it, the desert included before it is open (see reset).
    if (x >= 0 && x < this.width && y >= 0 && y < this.fullHeight) this.tiles[y * this.width + x] = id;
  }

  // The edge of the map is a wall.
  solidAt(tx, ty) {
    if (tx < 0 || tx >= this.width || ty < 0 || ty >= this.height) return true;
    return this.spec.solid.has(this.get(tx, ty));
  }

  inBelt(ty) {
    const belt = this.spec.belt;
    return !!belt && ty >= belt.top && ty < belt.top + belt.rows;
  }

  // Where a belt tile is in its cycle: 'flare' (alight), 'warning' (about to
  // light), or null (quiet, or not a belt tile at all).
  fireAt(tx, ty) {
    if (!this.burns(tx, ty)) return null;
    const along = ty % 2 ? tx : -tx;
    // In the belt fire travels along the row. A patch lights all at once.
    const t = this.inBelt(ty) ? (((this.tick - along * FLARE_LAG + ty * FLARE_ROW_SHIFT) % FLARE_PERIOD) + FLARE_PERIOD) % FLARE_PERIOD
      : (this.tick + this.patch[ty * this.width + tx]) % FLARE_PERIOD;
    return t < (this.inBelt(ty) ? BELT_FLARE_TICKS : FLARE_TICKS) ? 'flare' : t >= FLARE_PERIOD - FLARE_WARNING ? 'warning' : null;
  }

  // Whether a shut-down line is stopping the vehicle (Throme only).
  lineUp() {
    return !!this.spec.lineUp && this.spec.lineUp(this);
  }

  // Put a city on the map.
  reveal(area) {
    const city = this.cityFor(area);
    if (city.gone) return city; // it is not there any more (the Regan camp and the ruins, after the time skip)
    city.revealed = true;
    this.set(city.x, city.y, this.tileFor(city));
    return city;
  }

  tileFor(city) {
    return this.spec.tileFor(city);
  }

  // Move a place to another tile. Whatever was on the new tile is replaced.
  moveCity(area, x, y) {
    const city = this.cityFor(area);
    if (city.revealed) this.set(city.x, city.y, this.spec.ground);
    city.x = x;
    city.y = y;
    if (city.revealed) this.set(x, y, this.tileFor(city));
  }

  // Put the vehicle on a city's tile (or any { x, y } in tiles), at rest.
  parkAt(city) {
    const o = this.vehicle;
    o.x = city.x * TILE + (TILE - o.w) / 2;
    o.y = city.y * TILE + (TILE - o.h) / 2;
    o.moving = false;
    // If it is put down inside the belt (a saved game), a flashfire throws
    // it out to the south; on a patch of flashfire, to the nearest tile off it.
    this.safe = this.inBelt(city.y) ? { x: city.x, y: this.spec.belt.top + this.spec.belt.rows }
      : this.burns(city.x, city.y) ? this.nearestOpen(city, (x, y) => !this.burns(x, y)) : { x: city.x, y: city.y };
  }

  // The open tile nearest to `tile` ({ x, y }): itself, if it is open. With
  // `ok`, the nearest open tile it is true of.
  nearestOpen(tile, ok = () => true) {
    for (let r = 0; r < Math.max(this.width, this.height); r++) {
      for (let y = tile.y - r; y <= tile.y + r; y++) {
        for (let x = tile.x - r; x <= tile.x + r; x++) {
          if (Math.max(Math.abs(x - tile.x), Math.abs(y - tile.y)) === r && !this.solidAt(x, y) && ok(x, y)) return { x, y };
        }
      }
    }
    return tile;
  }

  cityFor(area) {
    return this.cities.find((c) => c.area === area);
  }

  markCleared(city) {
    city.cleared = true;
    if (city.revealed) this.set(city.x, city.y, this.tileFor(city));
  }

  // A place that was cleared can be gone into again (the story says when).
  reopen(area) {
    const city = this.cityFor(area);
    city.cleared = false;
    if (city.revealed) this.set(city.x, city.y, this.tileFor(city));
    return city;
  }

  // The tile under the middle of the Orion.
  vehicleTile() {
    const o = this.vehicle;
    return { x: Math.floor((o.x + o.w / 2) / TILE), y: Math.floor((o.y + o.h / 2) / TILE) };
  }

  // Send the Orion to the middle of a tile at `speed` pixels a tick. Returns
  // false, and does nothing, if the tile is solid.
  driveTo(tx, ty, speed) {
    if (this.solidAt(tx, ty)) return false;
    const o = this.vehicle;
    o.targetX = tx * TILE + (TILE - o.w) / 2;
    o.targetY = ty * TILE + (TILE - o.h) / 2;
    o.speed = speed;
    o.moving = true;
    return true;
  }

  // After an ambush that did not break the patrol: the vehicle is knocked a
  // tile along the heading the bike had when it caught it, if there is room,
  // and blinks while the bikes leave it alone. (A broken patrol leaves it as
  // it was, and the bikes may have it again at once.)
  recoil(dir) {
    const o = this.vehicle;
    const [bx, by] = DIRS[dir];
    const tile = this.vehicleTile();
    if (!this.driveTo(tile.x + bx, tile.y + by, BIKE_SHOVE)) this.driveTo(tile.x, tile.y, BIKE_SHOVE);
    o.invulnerable = HIT_INVULNERABLE;
  }

  // Take a bike off the map for good.
  removeBike(bike) {
    this.bikes = this.bikes.filter((b) => b !== bike);
  }

  // ---- the raid ----------------------------------------------------------
  // Molunis only, once planetary defence's guns are off (the map's spec
  // has `raid`: where the ships land, the tile a landed ship is, and the
  // tile the raiders are making for). The ships come down one after another,
  // with everything else stopped and the view on each in turn (updateShow).
  // Each takes RAID_LAND ticks to land, and RAID_DEPLOY after the last is
  // down and the view is back a buggy drives out of each and takes the shortest
  // way to the target at RAID_SPEED, and when it is destroyed another
  // drives out of the same ship (RAID_BUGGIES). The game is told when a
  // buggy runs into the vehicle, or the other party's, and when one gets
  // there (the end). It cannot get there past a party standing at the
  // target: that is a fight with them.
  // Nothing about a raid is saved: it starts again from the landings.

  // Where the map's spec has `stagger` (Throme's ships at the port), the
  // landings are shown another way. The view sweeps steadily round
  // `stagger.round` (the middle of the pad), from one ship's place to the
  // next every `every` ticks, and each ship touches down as the view reaches
  // it, give or take up to `jitter` ticks, so that they come at uneven
  // times and several are on their way down at once (updateStagger).
  startRaid() {
    const { sites, target, stagger } = this.spec.raid;
    this.raid = {
      target,
      ships: sites.map((site, i) => {
        const jitter = stagger && i ? Math.round((Math.random() * 2 - 1) * stagger.jitter) : 0;
        const towers = this.spec.raid.towers;
        return {
          ...this.nearestOpen(site), t: 0, landed: false, toSend: RAID_BUGGIES, wait: HUNT_FIRST, start: stagger ? i * stagger.every + jitter : 0,
          // At the port: its launch tower, and what has become of it (see updateHunt).
          tower: towers ? towers[i] : null, gone: false, rammed: false, flown: false, buggy: null,
        };
      }),
      buggies: [],
      // The landings being shown (see RAID_PAN): which ship, what the view
      // is doing ('pan', 'land' or 'hold'), and where the view is. Staggered:
      // the ticks since they began, and how long the view rests once all are down.
      show: stagger ? { stagger: true, t: 0, hold: RAID_HOLD, onArc: false, cam: this.followCamera(this.viewW, this.viewH) }
        : { i: 0, phase: 'pan', hold: 0, cam: this.followCamera(this.viewW, this.viewH) },
    };
  }

  // Every ship down at once, with nothing shown: a game loaded after they landed.
  landNow() {
    if (!this.raid) this.startRaid();
    for (const ship of this.raid.ships) this.land(ship);
    this.raid.show = null;
  }

  // True while the landings are being shown and nothing else moves.
  get watching() { return (!!this.raid && !!this.raid.show) || !!this.scene; }

  land(ship) {
    ship.t = RAID_LAND;
    ship.landed = true;
    this.set(ship.x, ship.y, this.spec.raid.shipTile);
  }

  // One tick of the landings being shown. The ships' buggies do not drive
  // out until it is over, so they all start RAID_DEPLOY ticks after it.
  updateShow(pressed) {
    if (this.raid.show.stagger) { this.updateStagger(pressed); return; }
    const raid = this.raid, show = raid.show, ships = raid.ships;
    if ((pressed.jump || pressed.attack) && show.i < ships.length) {
      for (const ship of ships) if (!ship.landed) this.land(ship);
      show.i = ships.length;
      show.phase = 'pan';
    }
    const ship = ships[show.i];
    if (show.phase === 'pan') {
      // To the next ship, or back to the vehicle after the last. Easing in.
      const to = ship ? this.clampCamera(ship.x * TILE + TILE / 2, ship.y * TILE + TILE / 2, this.viewW, this.viewH)
        : this.followCamera(this.viewW, this.viewH);
      const dx = to.x - show.cam.x, dy = to.y - show.cam.y, away = Math.hypot(dx, dy);
      const step = Math.min(away, Math.max(1, Math.min(RAID_PAN, away / 8)));
      if (away > 0) { show.cam.x += (dx / away) * step; show.cam.y += (dy / away) * step; }
      if (away <= step) {
        if (ship) show.phase = 'land';
        else raid.show = null;
      }
    } else if (show.phase === 'land') {
      if (++ship.t >= RAID_LAND) {
        this.land(ship);
        show.phase = 'hold';
        show.hold = RAID_HOLD;
      }
    } else if (--show.hold <= 0) {
      show.i++;
      show.phase = 'pan';
    }
  }

  // One tick of staggered landings (see startRaid). First the view eases
  // out to the first ship's place; then it sweeps round, and the ships come
  // down as it passes; once they are all down it rests a moment and eases
  // back to the vehicle. Jump or attack lands them all at once.
  updateStagger(pressed) {
    const raid = this.raid, show = raid.show, ships = raid.ships, every = this.spec.raid.stagger.every;
    if (pressed.jump || pressed.attack) for (const ship of ships) if (!ship.landed) { this.land(ship); show.onArc = true; }
    const down = ships.every((s) => s.landed);
    let to, back = false;
    if (show.onArc && !down) {
      show.t++;
      for (const ship of ships) {
        if (!ship.landed && show.t >= ship.start && ++ship.t >= RAID_LAND) this.land(ship);
      }
      // It reaches each ship's place as the ship touches down.
      to = this.arcCamera(Math.max(0, Math.min(show.t - RAID_LAND, every * (ships.length - 1))) / every);
    } else if (show.onArc && show.hold > 0) {
      show.hold--; // resting on the last of them
      to = this.arcCamera(ships.length - 1);
    } else if (show.onArc) {
      back = true; // all down: back to the vehicle
      to = this.followCamera(this.viewW, this.viewH);
    } else to = this.arcCamera(0);
    // The view has way on it: it gathers speed toward where it is going and
    // slows as it gets there, so it never lurches or turns sharply.
    const v = show.vel || (show.vel = { x: 0, y: 0 });
    const want = { x: (to.x - show.cam.x) * RAID_SWEEP_EASE, y: (to.y - show.cam.y) * RAID_SWEEP_EASE };
    const fast = Math.hypot(want.x, want.y);
    if (fast > RAID_PAN) { want.x *= RAID_PAN / fast; want.y *= RAID_PAN / fast; }
    v.x += (want.x - v.x) * RAID_SWEEP_GRIP;
    v.y += (want.y - v.y) * RAID_SWEEP_GRIP;
    show.cam.x += v.x;
    show.cam.y += v.y;
    const near = Math.hypot(to.x - show.cam.x, to.y - show.cam.y) < 2 && Math.hypot(v.x, v.y) < 0.6;
    if (!show.onArc && near) show.onArc = true;
    else if (back && near) raid.show = null;
  }

  // The view on the sweep round the pad, `k` of the way from the first
  // ship's place (0) to the last (the number of ships less one): at each
  // ship's angle from the pad's middle, and its distance, and in between
  // the two, going round counterclockwise the whole way.
  arcCamera(k) {
    const { round } = this.spec.raid.stagger, ships = this.raid.ships;
    const angles = [], radii = [];
    for (const s of ships) {
      let a = Math.atan2(s.y - round.y, s.x - round.x);
      // Counterclockwise on the screen is the angle getting smaller (y runs down).
      while (angles.length && a >= angles[angles.length - 1]) a -= Math.PI * 2;
      angles.push(a);
      radii.push(Math.hypot(s.x - round.x, s.y - round.y));
    }
    const i = Math.min(ships.length - 2, Math.floor(k)), f = Math.max(0, Math.min(1, k - i));
    const a = angles[i] + (angles[i + 1] - angles[i]) * f, r = radii[i] + (radii[i + 1] - radii[i]) * f;
    const x = (round.x + Math.cos(a) * r + 0.5) * TILE, y = (round.y + Math.sin(a) * r + 0.5) * TILE;
    return this.clampCamera(x, y, this.viewW, this.viewH);
  }

  // The raid is over: every ship has sent out all it had and none is left.
  raidOver() {
    return !!this.raid && this.raidersLeft() === 0;
  }

  // The buggies out on the sand, and those still to drive out.
  raidersLeft() {
    return this.raid.buggies.length + this.raid.ships.reduce((n, s) => n + s.toSend, 0);
  }

  // Whether somebody is standing at the raiders' target: 'vehicle' the party, 'idle' the other one.
  get guard() {
    if (!this.raid.target) return null; // the ships at the port are after nothing but the party
    const { x, y } = this.raid.target, at = this.vehicleTile();
    return at.x === x && at.y === y ? 'vehicle' : this.idle && this.idle.x === x && this.idle.y === y ? 'idle' : null;
  }

  removeBuggy(buggy) {
    this.raid.buggies = this.raid.buggies.filter((b) => b !== buggy);
    // Its ship sends out another before long: at the port always, on Molunis while it has one.
    const ship = this.raid.ships[buggy.id];
    if (ship && ship.buggy === buggy) { ship.buggy = null; ship.wait = this.spec.raid.hunt ? HUNT_AGAIN : RAID_AGAIN; }
  }

  // Returns { type: 'raid', buggy } when a buggy runs into the vehicle, the
  // same with `idle` when it is the other party's, or { type: 'fallen' }
  // when a buggy reaches the target.
  updateRaid() {
    const raid = this.raid, o = this.vehicle;
    for (const ship of raid.ships) {
      ship.t++;
      if (ship.t >= RAID_LAND && !ship.landed) {
        ship.landed = true;
        this.set(ship.x, ship.y, this.spec.raid.shipTile);
      }
      if (this.spec.raid.landOnly || ship.t < RAID_LAND + RAID_DEPLOY || ship.buggy || !ship.toSend) continue;
      if (ship.toSend < RAID_BUGGIES && --ship.wait > 0) continue;
      ship.toSend--;
      const from = this.nearestOpen(ship); // the ship's own tile is solid now
      ship.buggy = {
        id: raid.ships.indexOf(ship), x: from.x * TILE + TILE / 2, y: from.y * TILE + TILE / 2, dir: 0, cool: 0,
        route: this.route(from, raid.target),
      };
      raid.buggies.push(ship.buggy);
    }
    if (this.spec.raid.hunt) return this.hunting ? this.updateHunt() : null;
    const { within } = this.spec.raid, guard = this.guard;
    const inside = (x, y) => (within ? inRect(within, x, y) : x === raid.target.x && y === raid.target.y);
    for (const b of raid.buggies) {
      if (b.cool > 0) b.cool--;
      let left = RAID_SPEED;
      // Just out of a fight and with the way in still blocked, it waits outside for another.
      if (b.cool > 0 && guard && b.route.length && inside(b.route[0].x, b.route[0].y)) left = 0;
      while (left > 0 && b.route.length) {
        const next = b.route[0];
        const dx = next.x * TILE + TILE / 2 - b.x, dy = next.y * TILE + TILE / 2 - b.y;
        if (dx !== 0) {
          const step = Math.min(Math.abs(dx), left);
          b.x += Math.sign(dx) * step;
          b.dir = dx > 0 ? 1 : 3;
          left -= step;
        } else if (dy !== 0) {
          const step = Math.min(Math.abs(dy), left);
          b.y += Math.sign(dy) * step;
          b.dir = dy > 0 ? 2 : 0;
          left -= step;
        } else b.route.shift();
      }
      if (b.route.length === 0 || inside(Math.floor(b.x / TILE), Math.floor(b.y / TILE))) {
        return guard ? { type: 'raid', buggy: b, idle: guard === 'idle' } : { type: 'fallen' };
      }
      const half = BIKE_SIZE / 2, idle = this.idle;
      const runsInto = (x, y, w, h) => b.cool === 0 && b.x - half < x + w && b.x + half > x && b.y - half < y + h && b.y + half > y;
      if (runsInto(o.x, o.y, o.w, o.h)) return { type: 'raid', buggy: b };
      if (idle && runsInto(idle.x * TILE + (TILE - o.w) / 2, idle.y * TILE + (TILE - o.h) / 2, o.w, o.h)) return { type: 'raid', buggy: b, idle: true };
    }
    return null;
  }

  // ---- the ships at the port --------------------------------------------
  // Throme, once Walter is dead and the Returners' ships are down round the
  // ancient port, while main.js says the party is after them (`hunting`).
  // While the Orion is within `hunt.range` of the pad's middle, each ship
  // still standing sends out a buggy after it, and another HUNT_AGAIN
  // ticks after that one is destroyed (a fight, which cannot be left) or
  // eaten (a worm that comes up under it). Out of range they go home, and
  // wait. They do not all drive straight at the Orion: each has a part,
  // as the ghosts in an arcade maze do (HUNT_PARTS, huntGoal), so that
  // between them they close the ways it could go. Driving into a ship's
  // launch tower is a fight (main.js); driving into a ship that has been
  // rammed is going aboard it. Doug's brief (2026-12-19); how the buggies
  // hunt is invented.

  // Whether the vehicle is on the port's concrete (a fight there is on it too).
  onConcrete() {
    const t = this.vehicleTile();
    return HARD.has(this.get(t.x, t.y));
  }

  // The ships still standing on the pad.
  standing() {
    return this.raid ? this.raid.ships.filter((s) => s.landed && !s.gone && !s.flown) : [];
  }

  // The ship whose launch tower is at a tile, or which is itself at it: the
  // one the Orion has driven into. A ship is only driven into when it is
  // the last standing, or has been rammed; a tower only while its ship stands.
  shipAt(tx, ty) {
    if (!this.raid || !this.hunting) return null;
    const left = this.standing();
    return left.find((s) => (s.tower && s.tower.x === tx && s.tower.y === ty)
      || (s.x === tx && s.y === ty && (s.rammed || left.length === 1))) || null;
  }

  // One tick of the hunt. Returns { type: 'raid', buggy } when a buggy runs into the Orion.
  //
  // With two parties out (main.js, "Thomas to the port") each buggy goes
  // after whichever is nearer. One that reaches the party the player is not
  // with stops beside it and pins it down (`engaged`): the two stay there,
  // firing, and nothing comes of it, until the player goes over to them,
  // which is the fight. The rest all go after the player meanwhile. Its ship
  // sends no other, and the worm leaves the two of them alone. Returns
  // { type: 'pinned' } as it happens. Doug's brief (2026-12-25).
  updateHunt() {
    const raid = this.raid, o = this.vehicle, at = this.vehicleTile(), { middle, range } = this.spec.raid.hunt;
    const inRange = (t) => Math.max(Math.abs(t.x - middle.x), Math.abs(t.y - middle.y)) <= range;
    const idle = this.idle && !this.engaged && inRange(this.idle) ? { x: this.idle.x, y: this.idle.y } : null; // the other party, if it can be caught
    const nearO = inRange(at), near = nearO || !!idle;
    if (this.engaged && this.tick % FIRE_SOUND === 0 && this.inView(this.idle)) this.sounds.push(this.tick % (FIRE_SOUND * 2) ? 'rifle' : 'hunterShot');
    for (const [i, ship] of raid.ships.entries()) {
      if (!ship.landed || ship.gone || ship.flown || ship.rammed) continue;
      if (ship.wait > 0) { ship.wait--; continue; }
      if (ship.buggy || !near) continue;
      const from = this.nearestOpen(ship);
      ship.buggy = { id: i, x: from.x * TILE + TILE / 2, y: from.y * TILE + TILE / 2, dir: 0, cool: 0, route: [], home: from, part: HUNT_PARTS[i % HUNT_PARTS.length], side: i % 2 ? 1 : -1 };
      raid.buggies.push(ship.buggy);
    }
    let pinned = false;
    for (const b of [...raid.buggies]) {
      if (b === this.engaged) continue;
      if (b.cool > 0) b.cool--;
      const tile = { x: Math.floor(b.x / TILE), y: Math.floor(b.y / TILE) };
      const far = (t) => Math.abs(b.x - (t.x + 0.5) * TILE) + Math.abs(b.y - (t.y + 0.5) * TILE);
      const other = idle && !pinned && (!nearO || far(idle) < far(at)) ? idle : null; // it is after them, and not the player
      // Out of range: home, and in again to wait.
      if (!near && tile.x === b.home.x && tile.y === b.home.y && !b.route.length) {
        raid.buggies = raid.buggies.filter((x) => x !== b);
        const ship = raid.ships[b.id];
        if (ship.buggy === b) { ship.buggy = null; ship.wait = HUNT_FIRST; }
        continue;
      }
      this.driveBuggy(b, other ? () => other : nearO ? () => this.huntGoal(b, at) : () => b.home);
      if (other && b.cool === 0 && far(other) <= TILE + 1) {
        this.pin(b);
        pinned = true;
        continue;
      }
      const half = BIKE_SIZE / 2;
      if (nearO && b.cool === 0 && o.invulnerable === 0 && b.x - half < o.x + o.w && b.x + half > o.x && b.y - half < o.y + o.h && b.y + half > o.y) {
        return { type: 'raid', buggy: b };
      }
    }
    return pinned ? { type: 'pinned' } : null;
  }

  // A buggy has the other party: on the open tile beside them nearest to it, facing them.
  pin(b) {
    const { idle } = this, dist = (t) => Math.abs(b.x - (t.x + 0.5) * TILE) + Math.abs(b.y - (t.y + 0.5) * TILE);
    const beside = DIRS.map(([dx, dy], dir) => ({ x: idle.x + dx, y: idle.y + dy, dir }))
      .filter((t) => !this.solidAt(t.x, t.y)).sort((p, q) => dist(p) - dist(q))[0];
    if (beside) {
      b.x = beside.x * TILE + TILE / 2;
      b.y = beside.y * TILE + TILE / 2;
      b.dir = (beside.dir + 2) % 4;
      idle.dir = beside.dir;
    }
    b.route = [];
    this.engaged = b;
  }

  // Whether a tile is in the view, as last drawn.
  inView(t) {
    const cam = this.camera(this.viewW, this.viewH), x = (t.x + 0.5) * TILE - cam.x, y = (t.y + 0.5) * TILE - cam.y;
    return x > 0 && x < this.viewW && y > 0 && y < this.viewH;
  }

  // The spare tower is down (a saved game, or the scene): lying across the
  // two tiles west of where it stood, broken up enough to drive over.
  fellSpare() {
    const { x, y } = this.spec.raid.spare;
    for (let i = 0; i < 3; i++) this.set(x - i, y, O.PAD_CRACK);
  }

  // Where a buggy makes for, by its part, from the Orion's tile and the way
  // it is heading. Close in, every one of them goes straight for it.
  //   chase   the Orion itself
  //   ahead   HUNT_AHEAD tiles in front of it, to head it off
  //   flank   in front of it and HUNT_FLANK to one side (`side`), to come round on it
  //   cutoff  between it and the open sand: on the line out from the pad's
  //           middle through the Orion, further out, so it is the way off the pad that is shut
  huntGoal(b, at) {
    const tile = { x: Math.floor(b.x / TILE), y: Math.floor(b.y / TILE) };
    if (Math.abs(tile.x - at.x) + Math.abs(tile.y - at.y) <= HUNT_CLOSE || b.part === 'chase') return at;
    const [hx, hy] = DIRS[this.vehicle.dir];
    let gx = at.x, gy = at.y;
    if (b.part === 'ahead') { gx += hx * HUNT_AHEAD; gy += hy * HUNT_AHEAD; }
    else if (b.part === 'flank') { gx += hx * 2 - hy * HUNT_FLANK * b.side; gy += hy * 2 + hx * HUNT_FLANK * b.side; }
    else {
      const { middle } = this.spec.raid.hunt, dx = at.x - middle.x, dy = at.y - middle.y, d = Math.hypot(dx, dy);
      if (d < 1) { gx += hx * HUNT_AHEAD; gy += hy * HUNT_AHEAD; } else { gx += Math.round((dx / d) * HUNT_AHEAD); gy += Math.round((dy / d) * HUNT_AHEAD); }
    }
    const goal = { x: Math.max(1, Math.min(this.width - 2, gx)), y: Math.max(0, Math.min(this.height - 1, gy)) };
    return this.solidAt(goal.x, goal.y) ? this.nearestOpen(goal) : goal;
  }

  // A buggy on its way, a tile at a time, choosing its next tile toward
  // `goal()` each time it is on one (the Orion moves, and so does where it is going).
  driveBuggy(b, goal) {
    let left = HUNT_SPEED;
    while (left > 0) {
      if (b.route.length === 0) {
        const from = { x: Math.floor(b.x / TILE), y: Math.floor(b.y / TILE) }, to = goal();
        b.route = this.route(from, to).slice(0, 1);
        // Nowhere to go from here to there: straight for the Orion instead.
        if (b.route.length === 0 && (from.x !== to.x || from.y !== to.y)) b.route = this.route(from, this.vehicleTile()).slice(0, 1);
        if (b.route.length === 0) break; // there already: it waits
      }
      const next = b.route[0];
      const dx = next.x * TILE + TILE / 2 - b.x, dy = next.y * TILE + TILE / 2 - b.y;
      if (dx !== 0) {
        const step = Math.min(Math.abs(dx), left);
        b.x += Math.sign(dx) * step;
        b.dir = dx > 0 ? 1 : 3;
        left -= step;
      } else if (dy !== 0) {
        const step = Math.min(Math.abs(dy), left);
        b.y += Math.sign(dy) * step;
        b.dir = dy > 0 ? 2 : 0;
        left -= step;
      } else b.route.shift();
    }
  }

  // After a fight with one of them: the rest leave the Orion alone for a
  // moment. Not the one with the other party pinned down: it stays at it.
  huntRespite() {
    if (this.raid) for (const b of this.raid.buggies) if (b !== this.engaged) b.cool = HUNT_FIGHT_COOL;
  }

  // What is left of a ship the worm took, and of its launch tower: the
  // tower lies in ruin where it stood, and the concrete round the ship is
  // broken through to the sand.
  wreck(ship) {
    ship.gone = true;
    if (ship.buggy) { ship.buggy = null; }
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        const x = ship.x + i, y = ship.y + j;
        if (ship.tower && x === ship.tower.x && y === ship.tower.y) continue;
        this.set(x, y, (i + j) % 2 ? O.SAND : O.SAND_B);
      }
    }
    if (ship.tower) this.set(ship.tower.x, ship.tower.y, O.RUBBLE);
  }

  // What of the ships is saved: which the worm took, which has been rammed, and whether it has flown.
  portState() {
    if (!this.raid || !this.spec.raid.towers) return null;
    const ships = this.raid.ships;
    return { gone: ships.filter((s) => s.gone).map((s) => ships.indexOf(s)), rammed: ships.findIndex((s) => s.rammed), flown: ships.some((s) => s.flown) };
  }

  // And put back. The ships must be down first (landNow).
  restorePort(state) {
    if (!state || !this.raid) return;
    for (const i of state.gone) this.wreck(this.raid.ships[i]);
    if (state.rammed >= 0) this.raid.ships[state.rammed].rammed = true;
    if (state.flown && state.rammed >= 0) this.flyAway(this.raid.ships[state.rammed]);
  }

  // ---- the scenes at the port ----------------------------------------------
  // After a fight at the port the map shows what came of it, with nothing
  // else moving (`scene`, like the landings: see `watching`). The view goes
  // to the ship and comes back. main.js is told by `sceneDone` once it is
  // over, and plays the sounds in `sounds`.
  //   topple  the launch tower falls, a cloud of dust puffs out three tiles
  //           across round the ship, and a worm comes for it: the one under
  //           the sand already, if there is one, or a new one. It comes up
  //           under the ship and swallows it.
  //   crash   Thomas comes in from the last gap in the rock in his heap, flat
  //           out, into the spare tower (`ship` is it), which goes over. A
  //           worm comes to the noise, goes about under the concrete, finds
  //           nothing and wanders off: what the towers are good for. Doug's
  //           brief (2026-12-25); how it looks is invented.
  //   ram     the Orion backs off and drives into the last ship's hull.
  //   flight  the ship, with the party aboard, lifts off the pad and flies
  //           to the Village, and comes down beside it.
  //   ascent  with everyone aboard, it lifts off again beside the Village
  //           and climbs straight up the map, the view following, until the
  //           view reaches the top edge and the ship goes on off it.
  //   door    inside Soltaris: a blast door the other party's release has opened
  //           (`ship` is the door).
  //   dock    at Soltaris (soltaris.js): the ship comes up from below the
  //           screen and slows into its clamp (`ship` is the clamp's tile).
  // The last two do not bring the view back: they hold where they end
  // (`over`) until the game takes the map away or clears `scene`.
  // Doug's brief (2026-12-19); how they look is invented.
  startScene(kind, ship) {
    this.scene = { kind, ship, t: 0, cam: this.followCamera(this.viewW, this.viewH), back: false, shake: 0 };
    this.sceneDone = null;
    const side = ship.tower ? Math.sign(ship.x - ship.tower.x) || 1 : 1;
    if (kind === 'crash') {
      const gap = this.lastGap;
      this.worm = null;
      Object.assign(this.scene, {
        at: { x: (gap.x + 0.5) * TILE, y: (gap.y + 0.5) * TILE },
        to: { x: (ship.x + 1) * TILE, y: ship.y * TILE + 2 }, // the tower's near corner
        rest: this.nearestOpen({ x: ship.x + 2, y: ship.y }),
      });
    }
    if (kind === 'ram') {
      // Back off from the hull, on the side away from the tower, facing it.
      let k = 4;
      while (k > 1 && [...Array(k).keys()].some((i) => this.solidAt(ship.x + side * (i + 1), ship.y))) k--;
      this.parkAt({ x: ship.x + side * k, y: ship.y });
      this.vehicle.dir = side > 0 ? 3 : 1;
      this.scene.speed = 0.4;
    }
    if (kind === 'flight') {
      const hub = this.cities.find((c) => c.hub);
      const to = this.nearestOpen({ x: hub.x + 2, y: hub.y });
      this.scene.from = { x: ship.x * TILE, y: ship.y * TILE };
      this.scene.to = { x: to.x * TILE, y: to.y * TILE };
      this.scene.at = { ...this.scene.from };
      this.scene.hub = hub;
      this.scene.dest = to;
      this.set(ship.x, ship.y, O.PAD);
      // Whatever buggies were still out are left behind at the port, for good.
      this.raid.buggies = [];
      for (const s of this.raid.ships) s.buggy = null;
    }
    if (kind === 'ascent') {
      this.scene.at = { x: ship.x * TILE, y: ship.y * TILE };
      this.scene.from = { ...this.scene.at };
      this.scene.vy = 0;
      // Whatever it stood on is ground again: what is beside it.
      const beside = this.get(ship.x - 1, ship.y);
      this.set(ship.x, ship.y, beside && !this.spec.solid.has(beside) ? beside : this.spec.ground);
      this.scene.cam = this.clampCamera(ship.x * TILE + TILE / 2, ship.y * TILE + TILE / 2, this.viewW, this.viewH);
    }
    if (kind === 'undock') {
      this.scene.dir = ship.dir === 2 ? 2 : 0;
      this.scene.at = { x: ship.x * TILE, y: ship.y * TILE };
      this.scene.from = { ...this.scene.at };
      this.scene.speed = 0;
    }
    if (kind === 'dock') {
      // The view is on the clamp from the start; the ship comes into it
      // from off the screen, nose first: up from below to a clamp in the
      // map's south half, down from above to one in the north (`ship.dir`).
      const down = ship.dir === 2;
      this.scene.dir = down ? 2 : 0;
      this.scene.cam = this.clampCamera(ship.x * TILE + TILE / 2, ship.y * TILE + (down ? 2 : -2) * TILE, this.viewW, this.viewH);
      this.scene.to = { x: ship.x * TILE, y: ship.y * TILE };
      this.scene.start = down ? this.scene.cam.y - TILE * 3 : this.scene.cam.y + this.viewH + TILE * 2;
      this.scene.at = { x: ship.x * TILE, y: this.scene.start };
    }
  }

  updateScene(pressed) {
    const sc = this.scene, ship = sc.ship;
    sc.t++;
    if (sc.shake > 0) sc.shake--;
    if (sc.over) return;
    if (sc.kind === 'ascent' || sc.kind === 'dock' || sc.kind === 'undock') {
      if (sc.kind === 'ascent') this.updateAscent(sc, pressed); else if (sc.kind === 'undock') this.updateUndock(sc, pressed); else this.updateDock(sc, pressed);
      if (sc.kind === 'ascent') {
        const to = this.clampCamera(sc.at.x + TILE / 2, sc.at.y + TILE / 2 - sc.high, this.viewW, this.viewH);
        sc.cam.x += (to.x - sc.cam.x) * 0.25;
        sc.cam.y += (to.y - sc.cam.y) * 0.25;
      }
      if (sc.over) this.sceneDone = sc.kind;
      return;
    }
    let to = this.clampCamera(ship.x * TILE + TILE / 2, ship.y * TILE + TILE / 2, this.viewW, this.viewH);
    if (sc.kind === 'door') this.updateDoor(sc, ship, to, pressed);
    else if (sc.kind === 'topple') this.updateTopple(sc, ship);
    else if (sc.kind === 'crash') {
      this.updateCrash(sc, ship, pressed);
      if (sc.t > CRASH.pan && !sc.hit) to = this.clampCamera(sc.at.x, sc.at.y, this.viewW, this.viewH);
      else if (!sc.hit) to = this.clampCamera((this.lastGap.x + ship.x) / 2 * TILE, (this.lastGap.y + ship.y) / 2 * TILE, this.viewW, this.viewH);
    }
    else if (sc.kind === 'ram') this.updateRam(sc, ship);
    else {
      this.updateFlight(sc, pressed);
      to = this.clampCamera(sc.at.x + TILE / 2, sc.at.y + TILE / 2, this.viewW, this.viewH);
      if (sc.kind === 'flight' && sc.landed) to = this.followCamera(this.viewW, this.viewH);
    }
    if (sc.back) to = this.followCamera(this.viewW, this.viewH);
    const ease = sc.kind === 'flight' && !sc.landed ? 0.25 : SCENE_EASE;
    sc.cam.x += (to.x - sc.cam.x) * ease;
    sc.cam.y += (to.y - sc.cam.y) * ease;
    if (sc.back && Math.hypot(to.x - sc.cam.x, to.y - sc.cam.y) < 2) {
      this.sceneDone = sc.kind;
      this.scene = null;
    }
  }

  // Soltaris: the view goes to a door (`ship` is the door, { id, x, y }), it
  // opens and what is past it is lit, and the view comes back. Jump or
  // attack hurries it.
  updateDoor(sc, door, to, pressed) {
    const near = Math.hypot(to.x - sc.cam.x, to.y - sc.cam.y) < 3;
    const hurry = (pressed.jump || pressed.attack) && sc.t > 10;
    if (!sc.opened && ((near && sc.t > 20) || hurry)) {
      sc.opened = sc.t;
      sc.shake = 8;
      this.spec.openDoor(this, door.id);
      this.sounds.push('rumble');
    }
    if (sc.opened && (sc.t - sc.opened > DOOR_HOLD || hurry)) sc.back = true;
  }

  updateTopple(sc, ship) {
    const T = TOPPLE;
    if (sc.t === T.fall) { this.set(ship.tower.x, ship.tower.y, O.PAD); this.sounds.push('rumble'); }
    if (sc.t === T.fall + T.falling) {
      this.wreck({ ...ship, gone: false }); // the tower down, the concrete broken; the ship is still there
      this.set(ship.x, ship.y, O.SHIP);
      sc.dust = sc.t;
      sc.shake = 14;
      this.sounds.push('crash', 'boom');
    }
    if (sc.t === T.worm) {
      // A worm already under the sand turns for the ship; if there is none, one comes.
      const w = this.worm && this.worm.gulp === undefined && this.worm.t < this.worm.rise ? this.worm : null;
      let from = w ? { x: Math.floor(w.x / TILE), y: Math.floor(w.y / TILE) } : null;
      if (!from) {
        const away = (x, y) => Math.abs(x - ship.x) + Math.abs(y - ship.y) >= 6;
        from = this.nearestOpen({ x: ship.x, y: ship.y + 6 }, (x, y) => this.roomFor(x, y) && away(x, y));
      }
      this.worm = { x: from.x * TILE + TILE / 2, y: from.y * TILE + TILE / 2, t: 0, rise: Infinity, axis: 0, run: 1, scripted: true };
    }
    const w = this.worm;
    if (!w || !w.scripted) {
      if (sc.t > T.worm && !sc.back) sc.back = true; // done
      return;
    }
    w.t++;
    if (w.t < w.rise) {
      // Under the sand and the concrete, straight for the ship: across, then along.
      const tx = ship.x * TILE + TILE / 2, ty = ship.y * TILE + TILE / 2;
      const dx = tx - w.x, dy = ty - w.y;
      if (dx) { w.x += Math.sign(dx) * Math.min(Math.abs(dx), T.wormSpeed); w.axis = 0; w.run = Math.sign(dx); }
      else if (dy) { w.y += Math.sign(dy) * Math.min(Math.abs(dy), T.wormSpeed); w.axis = 1; w.run = Math.sign(dy); }
      else if (w.rise === Infinity) w.rise = w.t + 24; // under it: a moment shaking, then up
      return;
    }
    const up = w.t - w.rise;
    if (up === 0) { w.burst = true; this.sounds.push('boom'); }
    if (up === T.swallow) {
      ship.gone = true;
      this.set(ship.x, ship.y, O.SAND_B);
      sc.gulped = sc.t;
      this.sounds.push('rush');
    }
    if (up >= WORM_UP) {
      this.worm = null;
      this.wormRest = WORM_REST[1];
      sc.back = true;
    }
  }

  // Jump or attack cuts it short, with everything where it ends up.
  updateCrash(sc, ship, pressed) {
    const C = CRASH;
    const rest = { x: (sc.rest.x + 0.5) * TILE, y: (sc.rest.y + 0.5) * TILE };
    if ((pressed.jump || pressed.attack) && sc.t > 10 && !sc.back) {
      if (!sc.hit) { sc.hit = sc.t - C.falling; this.sounds.push('crash'); }
      this.fellSpare();
      sc.at = rest;
      sc.fallen = true;
      this.worm = null;
      this.wormRest = WORM_REST[1];
      sc.back = true;
      return;
    }
    if (sc.back) return;
    if (!sc.hit) {
      if (sc.t % 40 === 1) this.sounds.push('rumble'); // heard before it is seen
      if (sc.t <= C.pan) return;
      const dx = sc.to.x - sc.at.x, dy = sc.to.y - sc.at.y, d = Math.hypot(dx, dy);
      sc.angle = Math.atan2(dx, -dy) + Math.sin(sc.t / 4) * 0.22; // it does not fly straight
      if (d > C.speed) { sc.at.x += (dx / d) * C.speed; sc.at.y += (dy / d) * C.speed; return; }
      sc.at = { ...sc.to };
      sc.hit = sc.t;
      sc.shake = 20;
      this.set(ship.x, ship.y, O.PAD_CRACK);
      this.sounds.push('crash', 'boom');
      return;
    }
    const since = sc.t - sc.hit;
    if (since <= C.skid) {
      // Thrown back off it, spinning, to where it comes to rest.
      const p = since / C.skid, ease = 1 - (1 - p) ** 2;
      sc.at = { x: sc.to.x + (rest.x - sc.to.x) * ease, y: sc.to.y + (rest.y - sc.to.y) * ease };
      sc.angle = (sc.spin ??= sc.angle) + (Math.PI * 3.5 - sc.spin) * ease; // it ends facing west (dir 3)
    }
    if (since === 45) this.sounds.push('rumble'); // it groans, and goes
    if (since === C.falling) {
      this.fellSpare();
      sc.fallen = true;
      sc.dust = sc.t;
      sc.shake = 14;
      this.sounds.push('crash', 'boom');
    }
    if (since === C.worm) {
      // In from the open sand to the north, under where the tower lies, about under it, and off again to the north.
      const y0 = ship.y - 7, tiles = [[ship.x - 1, ship.y], [ship.x + 1, ship.y + 1], [ship.x - 2, ship.y + 1], [ship.x - 1, ship.y]];
      sc.path = tiles.map(([x, y]) => ({ x: (x + 0.5) * TILE, y: (y + 0.5) * TILE }));
      sc.away = { x: (ship.x - 8.5) * TILE, y: y0 * TILE + TILE / 2 };
      this.worm = { x: (ship.x - 0.5) * TILE, y: y0 * TILE + TILE / 2, t: 0, rise: Infinity, axis: 1, run: 1, scripted: true };
    }
    const w = this.worm;
    if (since < C.worm || !w) return;
    w.t++;
    const next = sc.path[0] || (since > C.worm + C.linger ? sc.away : null);
    if (sc.path.length < 4 && next !== sc.away && w.t % 30 === 0) { sc.shake = 6; this.sounds.push('rumble'); }
    if (!next) return;
    const dx = next.x - w.x, dy = next.y - w.y, speed = sc.path.length === 4 || next === sc.away ? C.wormSpeed : C.wormSpeed * 0.6;
    // Off: up out of the concrete first, then away along the sand. Otherwise across, then along.
    const up = next === sc.away ? !!dy : !dx;
    if (up && dy) { w.y += Math.sign(dy) * Math.min(Math.abs(dy), speed); w.axis = 1; w.run = Math.sign(dy); }
    else if (dx) { w.x += Math.sign(dx) * Math.min(Math.abs(dx), speed); w.axis = 0; w.run = Math.sign(dx); }
    else if (next === sc.away) {
      this.worm = null;
      this.wormRest = WORM_REST[1];
      sc.back = true;
    } else sc.path.shift();
  }

  updateRam(sc, ship) {
    const o = this.vehicle;
    if (sc.t < RAM.start || sc.hit) {
      if (sc.hit && sc.t - sc.hit >= RAM.hold) sc.back = true;
      return;
    }
    sc.speed = Math.min(RAM.most, sc.speed + RAM.accel);
    const side = o.dir === 3 ? -1 : 1, front = side > 0 ? o.x + o.w : o.x;
    const hull = side > 0 ? ship.x * TILE + 2 : (ship.x + 1) * TILE - 2;
    const step = Math.min(sc.speed, Math.abs(hull - front));
    o.x += side * step;
    if (Math.abs(hull - front) <= 0.01) {
      sc.hit = sc.t;
      sc.shake = RAM.shake;
      ship.rammed = true;
      this.sounds.push('crash', 'boom');
      // It comes to rest on the tile beside the hull.
      this.parkAt({ x: ship.x - side, y: ship.y });
    }
  }

  updateFlight(sc, pressed) {
    const F = FLIGHT;
    if ((pressed.jump || pressed.attack) && !sc.landed) { sc.at = { ...sc.to }; sc.high = 0; sc.landing = F.land; }
    if (sc.t < F.lift) { sc.high = (sc.t / F.lift) * F.height; return; }
    if (!sc.landing) {
      const dx = sc.to.x - sc.at.x, dy = sc.to.y - sc.at.y, d = Math.hypot(dx, dy);
      if (d <= F.speed) { sc.at = { ...sc.to }; sc.landing = 1; } else { sc.at.x += (dx / d) * F.speed; sc.at.y += (dy / d) * F.speed; sc.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0); }
      return;
    }
    if (!sc.landed) {
      sc.landing++;
      sc.high = Math.max(0, F.height * (1 - sc.landing / F.land));
      if (sc.landing >= F.land) {
        sc.landed = true;
        this.flyAway(sc.ship, sc.dest);
        this.parkAt(this.nearestOpen({ x: sc.hub.x + 1, y: sc.hub.y }));
        sc.back = true;
      }
    }
  }

  // Up off the map: lifting, then climbing faster and faster. Jump or
  // attack cuts it short.
  updateAscent(sc, pressed) {
    const A = ASCENT;
    if ((pressed.jump || pressed.attack) && sc.t > 10) { sc.over = true; return; }
    if (sc.t < A.lift) { sc.high = (sc.t / A.lift) * A.height; return; }
    if (sc.t === A.lift) sc.fade = ascentSeconds(sc.at.y - sc.high);
    sc.vy = Math.min(A.most, sc.vy + A.accel);
    sc.at.y -= sc.vy;
    // Gone off the top of the view, and a moment after.
    if (sc.at.y - sc.high + TILE < sc.cam.y) sc.gone = sc.gone || sc.t;
    if (sc.gone && sc.t - sc.gone >= A.hold) sc.over = true;
  }

  // Up from below the screen into the clamp, slowing all the way.
  updateDock(sc, pressed) {
    const D = DOCK;
    if ((pressed.jump || pressed.attack) && sc.t > 10) sc.t = Math.max(sc.t, D.rise);
    const p = Math.min(1, sc.t / D.rise), ease = 1 - (1 - p) ** 3;
    sc.at.y = sc.start + (sc.to.y - sc.start) * ease;
    sc.high = D.height * (1 - ease);
    if (sc.t >= D.rise + D.hold) sc.over = true;
  }

  // Out of the clamp the way it came, stern first, and off the screen. Jump or attack cuts it short.
  updateUndock(sc, pressed) {
    const U = UNDOCK, back = sc.dir === 2 ? -1 : 1;
    if ((pressed.jump || pressed.attack) && sc.t > 10) { sc.over = true; return; }
    if (sc.t < U.wait) return;
    sc.speed = Math.min(U.most, sc.speed + U.accel);
    sc.at.y += back * sc.speed;
    if (!sc.gone && (sc.at.y > sc.cam.y + this.viewH + 4 || sc.at.y + TILE < sc.cam.y - 4)) sc.gone = sc.t;
    if (sc.gone && sc.t - sc.gone >= U.hold) sc.over = true;
  }

  // The ship is gone from the pad and down beside the Village (`at`, or
  // beside wherever the Village is).
  flyAway(ship, at = null) {
    if (!at) {
      const hub = this.cities.find((c) => c.hub);
      at = this.nearestOpen({ x: hub.x + 2, y: hub.y });
    }
    if (!ship.flown && this.get(ship.x, ship.y) === O.SHIP) this.set(ship.x, ship.y, O.PAD);
    ship.flown = true;
    ship.x = at.x;
    ship.y = at.y;
    this.set(at.x, at.y, O.SHIP);
  }

  // What a scene adds to the map: the tower falling, the dust, the ship
  // going down the worm's throat, the dent and the sparks of the ram, the
  // ship in the air.
  drawScene(ctx, cam) {
    const sc = this.scene, ship = sc.ship;
    const sx = ship.x * TILE - cam.x, sy = ship.y * TILE - cam.y;
    if (sc.kind === 'crash') this.drawHeap(ctx, sc, cam);
    if (sc.kind === 'topple' || sc.kind === 'crash') {
      const T = sc.kind === 'crash' ? CRASH : TOPPLE, f = sc.kind === 'crash' ? (sc.hit && !sc.fallen ? sc.t - sc.hit : -1) : sc.t - T.fall;
      const tower = ship.tower || ship;
      if (f >= 0 && f < T.falling) {
        // The tower going over toward the ship (the spare one, away from what hit it), about its foot.
        const side = ship.tower ? Math.sign(ship.x - tower.x) || 1 : -1, a = (ship.tower ? (f / T.falling) ** 2 * (Math.PI / 2) : this.teeter(f / T.falling)) * side;
        const taller = ship.tower ? 1 : 2; // how much longer it looks lying down: the spare one is played up
        const fx = tower.x * TILE - cam.x + TILE / 2, fy = tower.y * TILE - cam.y + TILE;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        const long = TILE * (1 + taller) * Math.abs(Math.sin(a));
        ctx.fillRect(Math.round(fx + (Math.sin(a) > 0 ? 0 : -long)), fy - 4, Math.round(long), 4);
        ctx.save();
        ctx.translate(Math.round(fx), Math.round(fy));
        ctx.rotate(a);
        ctx.scale(1, 1 + taller * Math.abs(Math.sin(a)));
        ctx.drawImage(this.launchTile(), -TILE / 2, -TILE);
        ctx.restore();
      }
      if (sc.dust !== undefined) {
        // The dust: three tiles across round the ship, thinning out.
        const age = sc.t - sc.dust, left = 1 - age / T.dust;
        if (left > 0) {
          for (let j = -1; j <= 1; j++) {
            for (let i = -1; i <= 1; i++) {
              for (let k = 0; k < 3; k++) {
                const px = sx + TILE / 2 + i * TILE + Math.sin(k * 2.1 + i * 3 + j) * 5 + i * age * 0.08;
                const py = sy + TILE / 2 + j * TILE + Math.cos(k * 1.7 + j * 3 + i) * 5 + j * age * 0.08 - age * 0.05;
                const r = 5 + age * 0.06 + k * 2;
                ctx.fillStyle = `rgba(${200 - k * 20}, ${172 - k * 16}, ${140 - k * 14}, ${0.42 * left})`;
                ctx.beginPath();
                ctx.arc(Math.round(px), Math.round(py), r, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }
        }
      }
    }
    if (sc.kind === 'ram' && sc.hit && sc.t - sc.hit < 30) {
      const g = sc.t - sc.hit;
      ctx.fillStyle = `rgba(255, 255, 255, ${0.6 * (1 - g / 30)})`;
      ctx.fillRect(sx - 2, sy - 2, TILE + 4, TILE + 4);
      ctx.fillStyle = g % 4 < 2 ? '#ffd070' : '#ff8a3a';
      for (let i = 0; i < 10; i++) ctx.fillRect(Math.round(sx + TILE / 2 + Math.cos(i * 0.9) * (4 + g)), Math.round(sy + TILE / 2 + Math.sin(i * 1.3) * (3 + g * 0.6)), 1, 1);
    }
    if (sc.kind === 'ascent' || sc.kind === 'dock' || sc.kind === 'undock') {
      // Its shadow where it lifted off (or will settle), fading the higher it is; then the ship, its engines burning.
      const high = Math.round(sc.high || 0), sx = Math.round((sc.from || sc.to).x - cam.x), sy = Math.round((sc.from || sc.to).y - cam.y);
      // (Docking is out among the stars: no ground to cast a shadow on.)
      const shade = sc.kind !== 'ascent' ? 0 : Math.max(0, 0.35 - (sc.from.y - sc.at.y + high) / 120);
      if (shade > 0) { ctx.fillStyle = `rgba(0, 0, 0, ${shade.toFixed(3)})`; ctx.fillRect(sx + 4, sy + 6, 8, 5); }
      const x = Math.round(sc.at.x - cam.x), y = Math.round(sc.at.y - cam.y) - (sc.kind !== 'ascent' ? 0 : high);
      const burn = sc.kind === 'ascent' ? 3 + Math.round(sc.vy || 0) : 2, back = sc.dir === 2 ? -burn - 1 : 15;
      ctx.fillStyle = Math.floor(this.tick / 3) % 2 ? '#ffe27a' : '#ffb040';
      if (sc.kind !== 'undock') {
        ctx.fillRect(x + 4, y + back, 2, burn);
        ctx.fillRect(x + 10, y + back, 2, burn);
      } else if (sc.speed > 0) {
        // Backing out on its nose jets.
        const nose = sc.dir === 2 ? 15 : -3;
        ctx.fillStyle = Math.floor(this.tick / 3) % 2 ? '#ffffff' : '#9adcff';
        ctx.fillRect(x + 6, y + nose, 1, 2);
        ctx.fillRect(x + 9, y + nose, 1, 2);
      }
      this.drawTurned(ctx, this.sprites.ship, x + TILE / 2, y + TILE / 2, sc.dir || 0);
    }
    if (sc.kind === 'flight' && !sc.landed) {
      const x = Math.round(sc.at.x - cam.x), y = Math.round(sc.at.y - cam.y), high = Math.round(sc.high || 0);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.fillRect(x + 4, y + 6, 8, 5);
      this.drawTurned(ctx, this.sprites.ship, x + TILE / 2, y + TILE / 2 - high, sc.dir || 0);
      ctx.fillStyle = Math.floor(this.tick / 3) % 2 ? '#ffe27a' : '#ffb040';
      ctx.fillRect(x + 4, y - high + 15, 2, 3);
      ctx.fillRect(x + 10, y - high + 15, 2, 3);
    }
  }

  // How far over the spare tower is, `p` of the way through its fall: it
  // rocks away from the blow and back, further each time, hangs there, and
  // goes, slowly and then all at once.
  teeter(p) {
    const k = CRASH.teeter;
    if (p < k) return 0.3 * (p / k) * Math.sin((p / k) * Math.PI * 4.5);
    return 0.3 + (Math.PI / 2 - 0.3) * ((p - k) / (1 - k)) ** 3;
  }

  // A launch tower's tile under the burning map's red wash (see draw), for
  // one drawn after it, falling: otherwise it stands out almost white.
  launchTile() {
    if (this.washed) return this.washed;
    const c = document.createElement('canvas');
    c.width = c.height = TILE;
    const ctx = c.getContext('2d'), tile = () => ctx.drawImage(this.sprites.tiles, (O.LAUNCH - 1) * TILE, 0, TILE, TILE, 0, 0, TILE, TILE);
    tile();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = '#ff8c6c';
    ctx.fillRect(0, 0, TILE, TILE);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(150, 30, 8, 0.2)';
    ctx.fillRect(0, 0, TILE, TILE);
    ctx.globalCompositeOperation = 'destination-in'; // only where there is any tower
    tile();
    this.washed = c;
    return c;
  }

  // Thomas's heap on its way in, and after: purple light under it, sparks
  // and bits coming off it.
  drawHeap(ctx, sc, cam) {
    if (sc.t <= CRASH.pan && !sc.hit) return;
    const x = sc.at.x - cam.x, y = sc.at.y - cam.y, moving = !sc.hit || sc.t - sc.hit < CRASH.skid;
    ctx.fillStyle = `rgba(150, 70, 255, ${0.24 + 0.1 * Math.sin(this.tick / 3)})`;
    ctx.beginPath();
    ctx.arc(Math.round(x), Math.round(y), 12, 0, Math.PI * 2);
    ctx.fill();
    if (!sc.hit) {
      // Purple light and sand streaming out behind it.
      const dx = sc.at.x - sc.to.x, dy = sc.at.y - sc.to.y, d = Math.hypot(dx, dy) || 1;
      for (let i = 1; i < 16; i++) {
        const off = Math.sin(i * 2.3 + this.tick / 2) * (2 + i * 0.5);
        ctx.fillStyle = i % 3 ? `rgba(176, 112, 255, ${0.7 - i * 0.04})` : `rgba(200, 160, 120, ${0.7 - i * 0.04})`;
        ctx.fillRect(Math.round(x + (dx / d) * i * 5 - (dy / d) * off), Math.round(y + (dy / d) * i * 5 + (dx / d) * off), 2, 2);
      }
    }
    if (moving) {
      ctx.fillStyle = this.tick % 4 < 2 ? '#ffd070' : '#ff8a3a';
      for (let i = 0; i < 5; i++) ctx.fillRect(Math.round(x + Math.sin(this.tick * 1.7 + i * 2) * 9), Math.round(y + Math.cos(this.tick * 1.3 + i * 3) * 9), 1, 1);
    }
    ctx.save();
    ctx.translate(Math.round(x + (moving ? Math.sin(this.tick * 1.9) : 0)), Math.round(y));
    ctx.rotate(moving ? sc.angle || 0 : -Math.PI / 2);
    ctx.drawImage(this.sprites.heap, -8, -8);
    ctx.restore();
  }

  // Over the worm: the ship, dragged down into its throat.
  drawSceneOver(ctx, cam) {
    const sc = this.scene, ship = sc.ship;
    if (sc.kind !== 'topple' || sc.gulped === undefined) return;
    const g = (sc.t - sc.gulped) / 30;
    if (g >= 1) return;
    ctx.save();
    ctx.translate(Math.round(ship.x * TILE - cam.x + TILE / 2), Math.round(ship.y * TILE - cam.y + TILE / 2));
    ctx.rotate(g * 1.4);
    ctx.scale(1 - g * 0.8, 1 - g * 0.8);
    ctx.globalAlpha = 1 - g * 0.6;
    ctx.drawImage(this.sprites.ship, -8, -8);
    ctx.restore();
  }

  // The breach in the side of a rammed ship.
  drawBreach(ctx, cam) {
    for (const ship of this.raid.ships) {
      if (!ship.rammed || ship.flown) continue;
      const side = ship.tower ? Math.sign(ship.x - ship.tower.x) || 1 : 1;
      const x = ship.x * TILE - cam.x + (side > 0 ? TILE - 5 : 1), y = ship.y * TILE - cam.y + 5;
      ctx.fillStyle = '#0a0606';
      ctx.fillRect(x, y, 4, 6);
      ctx.fillRect(x + 1, y - 1, 2, 8);
      ctx.fillStyle = Math.floor(this.tick / 10) % 2 ? '#ff8a3a' : '#c8302a';
      ctx.fillRect(x + 1, y + 2, 1, 1);
    }
  }

  // ---- the skiff -----------------------------------------------------------
  // Throme, after the time skip: when the story says so (main.js, "hunted")
  // an Epsilon skiff appears somewhere out of sight of the Orion and comes
  // straight for it by the shortest way, at two and a half times its speed.
  // There is no getting away from it. Flashfire does nothing to it (the
  // chapter 5 notes give the Epsilon waiting for the party crystal against
  // heat and fire). When it touches the Orion the game is told, and it is
  // gone. Not saved: the story puts it back. The skiff itself is invented.

  // Put the skiff on the map: on an open tile off the screen that has a way
  // to the vehicle, one of the nearest of those by road.
  spawnChaser(rand = Math.random) {
    const at = this.vehicleTile(), options = [];
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const away = Math.max(Math.abs(x - at.x), Math.abs(y - at.y));
        if (away < SKIFF_FROM || away > SKIFF_FROM + 3 || this.solidAt(x, y)) continue;
        const n = this.route({ x, y }, at).length;
        if (n) options.push({ x, y, n });
      }
    }
    if (!options.length) options.push({ ...this.nearestOpen(at), n: 0 }); // nowhere else: on top of it
    const least = Math.min(...options.map((o) => o.n));
    const near = options.filter((o) => o.n <= least + 4);
    const from = near[Math.floor(rand() * near.length)];
    this.chaser = { x: from.x * TILE + TILE / 2, y: from.y * TILE + TILE / 2, dir: 0, route: [] };
  }

  // One tick of the skiff. Returns true when it has reached the vehicle.
  updateChaser(vehicleTile) {
    const b = this.chaser, o = this.vehicle;
    let left = SKIFF_SPEED;
    while (left > 0) {
      if (b.route.length === 0) {
        // The Orion moves, so it plans one tile at a time.
        b.route = this.route({ x: Math.floor(b.x / TILE), y: Math.floor(b.y / TILE) }, vehicleTile).slice(0, 1);
        if (b.route.length === 0) break; // on the Orion's tile
      }
      const next = b.route[0];
      const dx = next.x * TILE + TILE / 2 - b.x, dy = next.y * TILE + TILE / 2 - b.y;
      if (dx !== 0) {
        const step = Math.min(Math.abs(dx), left);
        b.x += Math.sign(dx) * step;
        b.dir = dx > 0 ? 1 : 3;
        left -= step;
      } else if (dy !== 0) {
        const step = Math.min(Math.abs(dy), left);
        b.y += Math.sign(dy) * step;
        b.dir = dy > 0 ? 2 : 0;
        left -= step;
      } else b.route.shift();
    }
    const half = SKIFF_SIZE / 2;
    return b.x - half < o.x + o.w && b.x + half > o.x && b.y - half < o.y + o.h && b.y + half > o.y;
  }

  // The city the Orion is sitting on, if any.
  cityUnderVehicle() {
    const tile = this.vehicleTile();
    // Most places are one tile. One with a `rect` is anywhere in it (Molunis's airlock).
    return this.cities.find((c) => c.revealed && (c.rect ? inRect(c.rect, tile.x, tile.y) : c.x === tile.x && c.y === tile.y)) || null;
  }

  // Whether the vehicle is under the map's roof, if it has one (`roof` in
  // its spec: `rect`, and `tileAt(x, y)`). Nothing that patrols the map
  // chases it in there.
  underRoof() {
    const tile = this.vehicleTile();
    return !!this.spec.roof && inRect(this.spec.roof.rect, tile.x, tile.y);
  }

  // ---- simulation ---------------------------------------------------------

  // Advance one tick. Returns what happened, if anything:
  //   { type: 'enter', city }    the party went into a city
  //   { type: 'caught', bike }   a bike ran the Orion down: an ambush
  //   { type: 'burned' }         a flashfire caught the Orion and threw it back
  //   { type: 'line' }           the Orion tried to cross the shut-down line
  //   { type: 'raid', buggy }    the vehicle ran into a raiding party's buggy
  //   { type: 'pinned' }         a buggy has the other party pinned down
  //   { type: 'fallen' }         a buggy reached what the raiders were after
  //   { type: 'hunted' }         the Epsilon's skiff ran the Orion down
  update(input, pressed) {
    this.tick++;
    if (this.scene) { this.updateScene(pressed); return null; }
    if (this.watching) { this.updateShow(pressed); return null; }
    const o = this.vehicle;

    // The Orion moves on the grid, one tile at a time. At rest on a tile it
    // takes the direction most recently pressed that is still held.
    for (const [i, name] of DIR_NAMES.entries()) {
      if (!input[name] || pressed[name]) this.stalled.delete(name);
      if (pressed[name]) this.wanted = i;
    }
    const held = (name) => input[name] && !this.stalled.has(name);
    let event = null;
    if (!o.moving) {
      const tile = this.vehicleTile();
      if (!this.burns(tile.x, tile.y)) this.safe = tile;
      let dir = held(DIR_NAMES[this.wanted]) ? this.wanted : DIR_NAMES.findIndex(held);
      if (dir >= 0) {
        o.dir = dir;
        const tx = tile.x + DIRS[dir][0], ty = tile.y + DIRS[dir][1];
        if (ty === this.spec.lineY && tile.y > ty && this.lineUp()) event = { type: 'line' };
        else if (!this.driveTo(tx, ty, this.heap ? HEAP_SPEED : this.spec.speed * this.boost)) {
          // Driving into a launch tower at the port, or into a ship: a fight there, or going aboard.
          const ship = this.shipAt(tx, ty);
          if (ship) return { type: 'port', ship };
        }
      }
    }
    if (o.moving) {
      const dx = o.targetX - o.x, dy = o.targetY - o.y;
      o.x += Math.sign(dx) * Math.min(Math.abs(dx), o.speed);
      o.y += Math.sign(dy) * Math.min(Math.abs(dy), o.speed);
      if (o.x === o.targetX && o.y === o.targetY) o.moving = false;
      o.walked = this.tick; // (for the walk on foot, which goes on from one tile to the next without a stop)
    }

    if (o.invulnerable > 0) o.invulnerable--;

    // A flashfire under the Orion throws it back to where it last stood
    // outside the belt. Whatever direction was held does nothing until it
    // is let go of and pressed again, so that it does not drive straight
    // back into the fire (Doug, 2026-12-21).
    const under = this.vehicleTile();
    if (this.fireAt(under.x, under.y) === 'flare') {
      this.parkAt(this.safe);
      o.invulnerable = BURN_INVULNERABLE;
      for (const name of DIR_NAMES) if (input[name]) this.stalled.add(name);
      return { type: 'burned' };
    }

    const vehicleTile = this.vehicleTile(), sheltered = this.underRoof();
    for (const b of this.bikes) {
      this.updateBike(b, vehicleTile, o.invulnerable === 0 && !sheltered);
      if (o.invulnerable > 0 || sheltered) continue;
      const half = BIKE_SIZE / 2;
      if (b.x - half < o.x + o.w && b.x + half > o.x && b.y - half < o.y + o.h && b.y + half > o.y) {
        // The knock it gives the vehicle waits for the ambush to be over
        // (`recoil`): a patrol that was broken gives none.
        o.invulnerable = HIT_INVULNERABLE; // nothing else catches it on the way into the ambush
        this.sendHome(b);
        event = { type: 'caught', bike: b, dir: b.dir };
      }
    }
    if (event) return event;
    const light = this.updateLights();
    if (light) {
      o.invulnerable = HIT_INVULNERABLE;
      return { type: 'spotted', light };
    }
    if (this.chaser && this.updateChaser(vehicleTile)) {
      this.chaser = null;
      o.moving = false; // stopped dead, wherever it was
      return { type: 'hunted' };
    }
    if (this.spec.desert && this.updateWorm(vehicleTile)) {
      o.moving = false;
      return { type: 'worm' };
    }
    const raided = this.raid && this.updateRaid();
    if (raided) return raided;

    if (pressed.attack) {
      const city = this.cityUnderVehicle();
      if (city && (city.hub || (city.again && !city.cleared))) return { type: 'enter', city };
      if (city && city.gate && this.gateOpen) return { type: 'gate', city };
      if (city && !city.cleared) return { type: 'enter', city };
    }
    return null;
  }

  // The searchlights (Soltaris): each goes from tile to tile, choosing at
  // the forks (`turn`, soltaris.js).
  // Returns the one whose light the middle of the vehicle is in, if any.
  // One in a section still dark is not lit yet, and neither moves nor sees.
  updateLights() {
    const o = this.vehicle, ox = o.x + o.w / 2, oy = o.y + o.h / 2;
    const under = this.cityUnderVehicle(), hidden = !!under && !!under.nook; // in a doorway, where the light does not reach
    let caught = null;
    for (const l of this.lights) {
      if (!this.lit.has(l.section)) continue;
      let left = l.speed;
      while (left > 0) {
        const dx = l.to.x - l.x, dy = l.to.y - l.y, dist = Math.abs(dx) + Math.abs(dy);
        if (dist <= left) { l.x = l.to.x; l.y = l.to.y; l.turn(); left -= dist; } else {
          l.x += Math.sign(dx) * left;
          l.y += Math.sign(dy) * left;
          left = 0;
        }
      }
      if (o.invulnerable === 0 && !hidden && Math.hypot(l.x - ox, l.y - oy) < l.r) caught = l;
    }
    return caught;
  }

  // The sandworm (see WORM_SIZE). Only in the deep Sodam, once it is open,
  // while the vehicle is out in it. Returns true when the worm swallows
  // the vehicle. Invented, to Doug's brief (2026-11-22).
  updateWorm(tile) {
    const o = this.vehicle, top = this.spec.height;
    const inDesert = this.desertOpen && tile.y >= top + 1;
    if (!inDesert) { this.worm = null; this.wormRest = Math.max(this.wormRest, WORM_FIRST); return false; }
    const ox = o.x + o.w / 2, oy = o.y + o.h / 2;
    const rand = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
    const w = this.worm;
    if (!w) {
      if (--this.wormRest > 0 || o.invulnerable > 0) return false;
      // On a tile of open sand somewhere round the vehicle.
      const away = rand(...WORM_FROM), a = Math.random() * Math.PI * 2;
      const sx = Math.max(1, Math.min(this.width - 2, Math.round(tile.x + Math.cos(a) * away)));
      const sy = Math.max(top + 2, Math.min(this.height - 2, Math.round(tile.y + Math.sin(a) * away)));
      if (!this.roomFor(sx, sy)) return false; // somewhere else, next tick
      this.worm = { x: sx * TILE + TILE / 2, y: sy * TILE + TILE / 2, t: 0, rise: rand(...WORM_RISE), axis: 0, run: 1, hop: null, from: null };
      return false;
    }
    w.t++;
    const tracking = w.t < w.rise - WORM_LOCK;
    if (tracking) {
      // Where the vehicle will be when the worm comes up, if it keeps on as it is.
      // Its way of going is measured, and smoothed, from where it has been:
      // it rests for a tick between tiles, and that is no reason to think it stopped.
      const left = w.rise - w.t;
      if (w.seen) {
        w.ovx = w.ovx * 0.8 + (ox - w.seen.x) * 0.2;
        w.ovy = w.ovy * 0.8 + (oy - w.seen.y) * 0.2;
      } else { w.ovx = 0; w.ovy = 0; }
      w.seen = { x: ox, y: oy };
      w.aim = {
        x: Math.max(0, Math.min(this.width - 1, Math.floor((ox + w.ovx * left) / TILE))),
        y: Math.max(top + 1, Math.min(this.height - 1, Math.floor((oy + w.ovy * left) / TILE))),
      };
      w.left = left;
    }
    // It goes tile by tile, as the vehicle does, under anything: rock, ruin
    // and concrete alike. Between tiles it finishes the hop it is on, even
    // once it has stopped following, so that it always comes up on a tile.
    if (!w.hop && tracking) {
      const at = { x: Math.floor(w.x / TILE), y: Math.floor(w.y / TILE) };
      const dist = (p) => Math.abs(p.x - w.aim.x) + Math.abs(p.y - w.aim.y);
      if (dist(at) > 0) {
        const open = DIRS.map(([dx, dy], dir) => ({ x: at.x + dx, y: at.y + dy, dir }))
          .filter((p) => p.y >= top + 1 && p.y < this.height && p.x >= 1 && p.x < this.width - 1);
        // Nearer if it can; round the side of whatever is in the way if not,
        // and not straight back where it came from unless there is nothing else.
        const ahead = open.filter((p) => !w.from || p.x !== w.from.x || p.y !== w.from.y);
        const best = (ahead.length ? ahead : open).sort((p, q) => dist(p) - dist(q))[0];
        if (best) {
          w.hop = { x: best.x * TILE + TILE / 2, y: best.y * TILE + TILE / 2 };
          w.from = at;
          w.axis = best.dir % 2 === 1 ? 0 : 1; // which way the sand is churning
          w.run = best.dir === 1 || best.dir === 2 ? 1 : -1;
          // Steadily, so as to be there just as it stops following: it is seen coming.
          w.speed = Math.min(WORM_SPEED, (dist(at) * TILE) / Math.max(1, w.left - WORM_LOCK) + 0.4);
        }
      }
    }
    // Done following, and under something with no room to come up: on to
    // the nearest sand that has room, before it does.
    if (!w.hop && !tracking) {
      const at = { x: Math.floor(w.x / TILE), y: Math.floor(w.y / TILE) };
      if (!this.roomFor(at.x, at.y)) {
        const to = this.nearestOpen(at, (x, y) => y >= top + 1 && this.roomFor(x, y));
        const dx = Math.sign(to.x - at.x), dy = dx ? 0 : Math.sign(to.y - at.y);
        if (dx || dy) {
          w.hop = { x: (at.x + dx) * TILE + TILE / 2, y: (at.y + dy) * TILE + TILE / 2 };
          w.axis = dx ? 0 : 1;
          w.run = dx || dy;
        }
      }
    }
    if (w.hop) {
      const speed = tracking ? w.speed : WORM_SPEED;
      w.x += Math.sign(w.hop.x - w.x) * Math.min(Math.abs(w.hop.x - w.x), speed);
      w.y += Math.sign(w.hop.y - w.y) * Math.min(Math.abs(w.hop.y - w.y), speed);
      if (w.x === w.hop.x && w.y === w.hop.y) w.hop = null;
    }
    if (tracking || w.hop) {
      if (w.t >= w.rise) w.rise = w.t + 1; // it comes up once it is on a tile
      return false;
    }
    const up = w.t - w.rise;
    if (up === 0) w.burst = true;
    // Anything else in its mouth is swallowed too: the port's buggies, out on the sand after the Orion.
    if (up >= 0 && up < WORM_BITE && this.raid) {
      for (const b of [...this.raid.buggies]) {
        if (b === this.engaged) continue; // stopped, and it goes by what moves
        if (Math.abs(b.x - w.x) < WORM_REACH + BIKE_SIZE / 2 && Math.abs(b.y - w.y) < WORM_REACH + BIKE_SIZE / 2) {
          this.removeBuggy(b);
          this.ate++;
        }
      }
    }
    if (up >= 0 && up < WORM_BITE && o.invulnerable === 0 && !this.cityUnderVehicle()
      && Math.abs(ox - w.x) < WORM_REACH + o.w / 2 && Math.abs(oy - w.y) < WORM_REACH + o.h / 2) {
      // Caught. The worm stays, swallowing, while the game shows it (gulp).
      w.gulp = 0;
      w.caughtAt = { x: ox, y: oy, dir: o.dir };
      this.wormRest = rand(...WORM_REST);
      return true;
    }
    if (up >= WORM_UP) {
      this.worm = null;
      this.wormRest = rand(...WORM_REST);
    }
    return false;
  }

  // Whether the worm can go under a tile: sand, not rock or ruin, and not
  // the port's concrete, so the pad is safe ground.
  burrows(x, y) {
    return !this.solidAt(x, y) && !HARD.has(this.get(x, y));
  }

  // How far a tile is shaken out of place, [x, y] in pixels: concrete,
  // rock or ruin with the worm going by underneath, a pixel this way and
  // that, harder in the moment before it comes up. Otherwise [0, 0].
  shaking(tx, ty) {
    const w = this.worm, half = WORM_SIZE / 2;
    if (!w || w.gulp !== undefined || w.t >= w.rise) return [0, 0];
    if (tx < Math.floor((w.x - half) / TILE) || tx > Math.floor((w.x + half - 1) / TILE)
      || ty < Math.floor((w.y - half) / TILE) || ty > Math.floor((w.y + half - 1) / TILE) || this.burrows(tx, ty)) return [0, 0];
    const locked = w.t >= w.rise - WORM_LOCK;
    return [Math.floor((this.tick + tx * 3) / (locked ? 2 : 4)) % 2, Math.floor((this.tick + ty * 5) / (locked ? 3 : 6)) % 2];
  }

  // Whether the worm has room at a tile: sand all round it, the whole of
  // its mouth (three tiles across), so that it never comes up through a
  // gap in the concrete or half under a rock.
  roomFor(x, y) {
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (!this.burrows(x + i, y + j)) return false;
    return true;
  }

  // One tick of the worm swallowing the vehicle (main.js holds everything
  // else still meanwhile). Returns true once it is done, after WORM_GULP ticks.
  gulp() {
    const w = this.worm;
    if (!w || w.gulp === undefined) return true;
    w.gulp++;
    return w.gulp >= WORM_GULP;
  }

  // The worm, or the sign of it, at its place on the screen (`x`, `y` its middle).
  drawWorm(ctx, cam) {
    const w = this.worm, half = WORM_SIZE / 2;
    const x = Math.round(w.x - cam.x), y = Math.round(w.y - cam.y);
    if (w.gulp !== undefined) { this.drawGulp(ctx, cam, x, y); return; }
    const up = w.t - w.rise;
    if (up < 0) {
      // Churning sand: ridges racing across the patch the way it is going,
      // and in the last moment before it comes up, shaking, with sand
      // jumping off it.
      const locked = w.t >= w.rise - WORM_LOCK;
      const sx = locked ? (Math.floor(this.tick / 2) % 2 ? 1 : -1) : 0;
      const run = w.run;
      const sand = (px, py) => this.burrows(Math.floor((px + cam.x) / TILE), Math.floor((py + cam.y) / TILE));
      // Under concrete, rock or ruin it cannot churn anything: what is over
      // it shakes instead (see shaking, in the tile pass of draw), and a
      // little dust jumps off it.
      for (let ty = Math.floor((w.y - half) / TILE); ty <= Math.floor((w.y + half - 1) / TILE); ty++) {
        for (let tx = Math.floor((w.x - half) / TILE); tx <= Math.floor((w.x + half - 1) / TILE); tx++) {
          if (this.burrows(tx, ty)) continue;
          const dx = tx * TILE - cam.x, dy = ty * TILE - cam.y;
          ctx.fillStyle = '#b07a5a';
          for (let i = 0; i < (locked ? 3 : 1); i++) ctx.fillRect(dx + ((i * 7 + this.tick * 3 + tx * 11) % TILE), dy + ((i * 5 + this.tick * 2 + ty * 13) % TILE), 1, 1);
        }
      }
      for (let k = 0; k < 6; k++) {
        const along = ((k * 8 + this.tick * 3 * run) % WORM_SIZE + WORM_SIZE) % WORM_SIZE - half;
        for (let across = -half + 2; across < half - 2; across += 2) {
          const bend = Math.round(Math.sin((across + k * 7) / 6) * 2);
          const px = w.axis === 0 ? x + along + bend + sx : x + across + sx;
          const py = w.axis === 0 ? y + across : y + along + bend;
          // Fewer at the corners, so that it reads as a patch, not a box.
          if (Math.abs(along) + Math.abs(across) > half * 1.4) continue;
          if (!sand(px, py)) continue; // the churning is only in sand
          ctx.fillStyle = '#6a3424';
          ctx.fillRect(px, py, w.axis === 0 ? 2 : 2, 2);
          ctx.fillStyle = '#1a0a06';
          ctx.fillRect(px + (w.axis === 0 ? -run * 2 : 0), py + (w.axis === 0 ? 0 : -run * 2), 2, 2);
        }
      }
      if (locked) {
        ctx.fillStyle = '#8a4a30';
        for (let i = 0; i < 8; i++) {
          const px = x + ((i * 13 + this.tick * 5) % WORM_SIZE) - half, py = y + ((i * 29 + this.tick * 3) % WORM_SIZE) - half;
          if (sand(px, py)) ctx.fillRect(px, py, 1, 1);
        }
      }
      return;
    }
    // Out of the sand: a ring of mouth, lined with teeth, round a black throat.
    const grow = Math.min(1, up / 12, (WORM_UP - up) / 20);
    const r = Math.max(2, Math.round(half * grow));
    const ring = (radius, color) => {
      ctx.fillStyle = color;
      for (let j = -radius; j <= radius; j++) {
        const span = Math.round(Math.sqrt(radius * radius - j * j));
        ctx.fillRect(x - span, y + j, span * 2, 1);
      }
    };
    ring(r + 3, '#2a1008');               // the sand thrown up round it
    ring(r, '#9a5040');
    ring(Math.round(r * 0.8), '#6a2a24');
    ring(Math.round(r * 0.55), '#080202');
    ctx.fillStyle = '#f0e0c0';
    const teeth = 14, inner = r * 0.55;
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2 + up / 20;
      ctx.fillRect(Math.round(x + Math.cos(a) * inner) - 1, Math.round(y + Math.sin(a) * inner) - 1, 2, 2);
      ctx.fillRect(Math.round(x + Math.cos(a) * (inner - 3)), Math.round(y + Math.sin(a) * (inner - 3)), 1, 1);
    }
    if (up < 14) {
      ctx.fillStyle = '#8a4a30';
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2, d = r + 4 + up * 2;
        ctx.fillRect(Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d), 2, 2);
      }
    }
  }

  // The vehicle swallowed: the mouth wide open round it, then the vehicle
  // dragged down into the throat, turning and growing small, then the mouth
  // closing over it and sinking back into the sand.
  drawGulp(ctx, cam, x, y) {
    const w = this.worm, half = WORM_SIZE / 2, g = w.gulp;
    const [open, down, shut] = WORM_GULP_PHASES;
    const closing = g < down ? 0 : Math.min(1, (g - down) / (shut - down));
    const r = Math.max(1, Math.round(half * (1 - closing)));
    const ring = (radius, color) => {
      ctx.fillStyle = color;
      for (let j = -radius; j <= radius; j++) {
        const span = Math.round(Math.sqrt(radius * radius - j * j));
        ctx.fillRect(x - span, y + j, span * 2, 1);
      }
    };
    const shake = g < down ? (Math.floor(g / 2) % 2 ? 1 : -1) : 0;
    ring(r + 3 + (g < open ? 2 : 0), '#2a1008');
    ring(r, '#9a5040');
    ring(Math.round(r * 0.8), '#6a2a24');
    ring(Math.round(r * 0.55), '#080202');
    // The vehicle: held in the mouth, then pulled down into the dark.
    if (g < down) {
      const c = w.caughtAt, sink = g < open ? 0 : (g - open) / (down - open);
      const vx = c.x - cam.x + (x - (c.x - cam.x)) * Math.min(1, g / open), vy = c.y - cam.y + (y - (c.y - cam.y)) * Math.min(1, g / open);
      ctx.save();
      ctx.translate(Math.round(vx) + shake, Math.round(vy));
      ctx.scale(1 - sink * 0.85, 1 - sink * 0.85);
      ctx.globalAlpha = 1 - sink * 0.6;
      this.drawTurned(ctx, this.sprites.vehicle, 0, 0, c.dir + sink * 1.5);
      ctx.restore();
    }
    // The teeth, closing in.
    ctx.fillStyle = '#f0e0c0';
    const teeth = 14, inner = Math.max(1, r * 0.55);
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2 + g / 25;
      ctx.fillRect(Math.round(x + Math.cos(a) * inner) - 1, Math.round(y + Math.sin(a) * inner) - 1, 2, 2);
    }
    // Sand thrown up as it bites, and again as it goes down.
    if (g < 16 || (g > shut - 10 && g < shut + 10)) {
      ctx.fillStyle = '#8a4a30';
      const t = g < 16 ? g : g - (shut - 10);
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2, d = half + 4 + t * 2;
        ctx.fillRect(Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d), 2, 2);
      }
    }
  }

  // Whether a bike notices the vehicle: from within CHASE_TRIGGER tiles, or,
  // on a map whose spec has a `cone`, only when the middle of the vehicle is
  // in the light ahead of it. `cone` is how many tiles across the light is one
  // tile ahead, two tiles ahead and so on. Where they `tracks` (the
  // encampment), whatever is solid hides what is behind it, and a chase goes
  // on for as long as they see the vehicle: `chaseTicks` counts from when
  // they lose sight of it.
  sees(b, vehicleTile) {
    const cone = this.spec.cone, o = this.vehicle;
    if (!cone) return Math.abs(Math.floor(b.x / TILE) - vehicleTile.x) <= CHASE_TRIGGER && Math.abs(Math.floor(b.y / TILE) - vehicleTile.y) <= CHASE_TRIGGER;
    const [dx, dy] = DIRS[b.dir], x = o.x + o.w / 2 - b.x, y = o.y + o.h / 2 - b.y;
    const ahead = x * dx + y * dy, aside = Math.abs(x * dy) + Math.abs(y * dx);
    const row = cone[Math.floor((ahead - TILE / 2) / TILE)];
    return row !== undefined && aside < row * TILE / 2 && (!this.spec.tracks || ahead < this.clearAhead(b));
  }

  // How far it is, in pixels, from a patrol to the first solid tile straight ahead of it, as far as its cone goes.
  clearAhead(b) {
    const [dx, dy] = DIRS[b.dir], tx = Math.floor(b.x / TILE), ty = Math.floor(b.y / TILE);
    for (let i = 1; i <= this.spec.cone.length + 1; i++) {
      if (!this.solidAt(tx + dx * i, ty + dy * i)) continue;
      const edge = { x: (tx + dx * i + (dx < 0 ? 1 : 0)) * TILE, y: (ty + dy * i + (dy < 0 ? 1 : 0)) * TILE };
      return Math.abs(dx ? edge.x - b.x : edge.y - b.y);
    }
    return Infinity;
  }

  // The light of a patrol that sees in a cone, as an image centred on it: all
  // of the tiles it sees, brightest close to it and along the middle, fading
  // in dithered steps. One for each heading, for a patrol on its loop and for
  // one that has seen the vehicle.
  coneLight(dir, chasing) {
    this.coneLights ||= new Map();
    const id = dir * 2 + (chasing ? 1 : 0);
    if (this.coneLights.has(id)) return this.coneLights.get(id);
    const cone = this.spec.cone, reach = (cone.length + 0.5) * TILE, size = reach * 2;
    const img = Object.assign(document.createElement('canvas'), { width: size, height: size });
    const ctx = img.getContext('2d'), [dx, dy] = DIRS[dir], P = CONE_PIXEL;
    const steps = chasing ? CONE_CHASE : CONE_CALM;
    for (let y = 0; y < size; y += P) for (let x = 0; x < size; x += P) {
      const ox = x + P / 2 - reach, oy = y + P / 2 - reach;
      const ahead = ox * dx + oy * dy, aside = Math.abs(ox * dy) + Math.abs(oy * dx);
      const row = cone[Math.floor((ahead - TILE / 2) / TILE)];
      if (row === undefined || aside >= row * TILE / 2) continue;
      // 1 at the drone, 0 at the far corners.
      const lit = 1 - 0.7 * (ahead / reach) - 0.3 * (aside / (row * TILE / 2)) ** 2;
      const level = Math.floor(Math.max(0, lit) * (steps.length - 1) + (BAYER[(y / P) % 4][(x / P) % 4] + 0.5) / 16);
      ctx.fillStyle = steps[Math.min(level, steps.length - 1)];
      ctx.fillRect(x, y, P, P);
    }
    this.coneLights.set(id, img);
    return img;
  }

  // A bike circles its loop until the Orion comes within CHASE_TRIGGER tiles
  // of it, or into its cone if the map's patrols have one. Then it breaks off and goes after the Orion, tile by tile round
  // anything solid, for CHASE_TICKS. If it has not caught the Orion by then
  // it gives up and goes back to its loop.
  updateBike(b, vehicleTile, canChase) {
    if (b.cool > 0) b.cool--;
    const tile = () => ({ x: Math.floor(b.x / TILE), y: Math.floor(b.y / TILE) });

    if (this.spec.tracks && b.state === 'chase' && this.sees(b, vehicleTile)) b.chase = this.spec.chaseTicks;
    if (b.state !== 'chase' && canChase && b.cool === 0) {
      if (this.sees(b, vehicleTile)) {
        b.state = 'chase';
        b.chase = this.spec.chaseTicks || CHASE_TICKS;
        b.route = [];
      }
    }
    if (b.state === 'patrol') { this.moveBike(b); return; }
    if (b.state === 'chase' && (--b.chase <= 0 || !canChase)) this.sendHome(b);

    let left = this.patrolSpeed;
    while (left > 0) {
      if (b.route.length === 0) {
        if (b.state === 'return') { b.state = 'patrol'; return; }
        // Chasing: the Orion moves, so plan one tile at a time.
        b.route = this.route(tile(), vehicleTile).slice(0, 1);
        if (b.route.length === 0) return; // on the Orion's tile already
      }
      const next = b.route[0];
      const dx = next.x * TILE + TILE / 2 - b.x, dy = next.y * TILE + TILE / 2 - b.y;
      if (dx !== 0) {
        const step = Math.min(Math.abs(dx), left);
        b.x += Math.sign(dx) * step;
        b.dir = dx > 0 ? 1 : 3;
        left -= step;
      } else if (dy !== 0) {
        const step = Math.min(Math.abs(dy), left);
        b.y += Math.sign(dy) * step;
        b.dir = dy > 0 ? 2 : 0;
        left -= step;
      } else {
        b.route.shift();
      }
    }
  }

  // Give up the chase: head for the nearest corner of the loop and carry on
  // from there.
  sendHome(b) {
    const from = { x: Math.floor(b.x / TILE), y: Math.floor(b.y / TILE) };
    const corners = b.path.map((p) => ({ x: Math.floor(p.x / TILE), y: Math.floor(p.y / TILE) }));
    let best = 0;
    for (const i of corners.keys()) {
      const dist = (k) => Math.abs(corners[k].x - from.x) + Math.abs(corners[k].y - from.y);
      if (dist(i) < dist(best)) best = i;
    }
    b.state = 'return';
    b.cool = CHASE_COOLDOWN;
    b.seg = best;
    b.route = this.route(from, corners[best]);
    b.route.push(corners[best]); // finish in the middle of the corner tile
  }

  // Shortest way between two tiles that avoids everything solid, as a list
  // of tiles after the first. Empty if there is none or they are the same.
  route(from, to) {
    const W = this.width;
    const key = (x, y) => y * W + x;
    const parent = new Int32Array(W * this.height).fill(-1);
    const start = key(from.x, from.y), goal = key(to.x, to.y);
    const queue = [start];
    parent[start] = start;
    for (let head = 0; head < queue.length && parent[goal] === -1; head++) {
      const at = queue[head], x = at % W, y = Math.floor(at / W);
      for (const [dx, dy] of DIRS) {
        const k = key(x + dx, y + dy);
        if (this.solidAt(x + dx, y + dy) || parent[k] !== -1) continue;
        parent[k] = at;
        queue.push(k);
      }
    }
    const path = [];
    if (parent[goal] === -1) return path;
    for (let at = goal; at !== start; at = parent[at]) path.unshift({ x: at % W, y: Math.floor(at / W) });
    return path;
  }

  // On patrol: BIKE_SPEED pixels a tick along the loop, turning at each corner.
  moveBike(b) {
    let left = this.patrolSpeed;
    while (left > 0) {
      const next = b.path[(b.seg + 1) % b.path.length];
      const dx = next.x - b.x, dy = next.y - b.y;
      const dist = Math.abs(dx) + Math.abs(dy);
      if (dist > 0) b.dir = dx > 0 ? 1 : dx < 0 ? 3 : dy > 0 ? 2 : 0;
      if (dist <= left) {
        b.x = next.x;
        b.y = next.y;
        b.seg = (b.seg + 1) % b.path.length;
        left -= dist;
      } else {
        b.x += Math.sign(dx) * left;
        b.y += Math.sign(dy) * left;
        left = 0;
      }
    }
  }

  // ---- drawing ------------------------------------------------------------

  // The view centred on a point of the map, as nearly as the map's edges allow.
  clampCamera(cx, cy, viewW, viewH) {
    const clamp = (v, max) => Math.round(Math.max(0, Math.min(max, v)));
    return { x: clamp(cx - viewW / 2, this.width * TILE - viewW), y: clamp(cy - viewH / 2, this.height * TILE - viewH) };
  }

  // The view when it is following the vehicle.
  followCamera(viewW, viewH) {
    const o = this.vehicle;
    return this.clampCamera(o.x + o.w / 2, o.y + o.h / 2, viewW, viewH);
  }

  camera(viewW, viewH) {
    if (this.scene) {
      const k = this.scene.shake > 0 ? (this.tick % 2 ? 2 : -2) : 0;
      return { x: Math.round(this.scene.cam.x) + k, y: Math.round(this.scene.cam.y) };
    }
    if (this.watching) return { x: Math.round(this.raid.show.cam.x), y: Math.round(this.raid.show.cam.y) };
    return this.followCamera(viewW, viewH);
  }

  // A blinking arrowhead at the edge of the view, on the line from the middle
  // of the view to the goal. Nothing if the goal is in view.
  drawGoalArrow(ctx, goal, cam, viewW, viewH, colour = '#a6e8b8', steady = false) {
    const gx = goal.x * TILE + TILE / 2 - cam.x, gy = goal.y * TILE + TILE / 2 - cam.y;
    if (gx >= 0 && gx < viewW && gy >= 0 && gy < viewH) return;
    if (!steady && Math.floor(this.tick / 20) % 2) return;
    // The arrow rides a box inset from the view, lower at the top to stay
    // clear of the name, health and objective.
    const cx = viewW / 2, cy = viewH / 2 + 10, halfW = viewW / 2 - 12, halfH = viewH / 2 - 24;
    const dx = gx - cx, dy = gy - cy;
    const scale = Math.min(halfW / Math.abs(dx || 1), halfH / Math.abs(dy || 1));
    const ax = Math.round(cx + dx * scale), ay = Math.min(Math.round(cy + dy * scale), viewH - (steady ? 36 : 0)); // one that is always there keeps above the prompt at the bottom
    // Point along whichever axis the goal is further off in.
    const horizontal = Math.abs(dx) * viewH > Math.abs(dy) * viewW;
    const sx = horizontal ? Math.sign(dx) : 0, sy = horizontal ? 0 : Math.sign(dy);
    for (const [fill, grow] of [['#020504', 1], [colour, 0]]) {
      ctx.fillStyle = fill;
      for (let i = 0; i < 6; i++) {
        // Row i is 2i+1 wide, widening away from the tip.
        const w = 2 * i + 1 + grow * 2;
        const px = ax - sx * i, py = ay - sy * i;
        if (horizontal) ctx.fillRect(px - (sx > 0 ? grow : 0), py - (w - 1) / 2, 1 + grow, w);
        else ctx.fillRect(px - (w - 1) / 2, py - (sy > 0 ? grow : 0), w, 1 + grow);
      }
    }
  }

  // The searchlights: a pale circle on the floor each, brighter at its
  // edge, and drawn in rows so that it stays pixels.
  drawLights(ctx, cam, viewW, viewH) {
    for (const l of this.lights) {
      if (!this.lit.has(l.section)) continue;
      const x = Math.round(l.x - cam.x), y = Math.round(l.y - cam.y);
      if (x < -l.r || x > viewW + l.r || y < -l.r || y > viewH + l.r) continue;
      for (const [r, colour] of [[l.r, 'rgba(255, 236, 170, 0.22)'], [l.r - 3, 'rgba(255, 246, 210, 0.2)']]) {
        ctx.fillStyle = colour;
        for (let j = -r; j < r; j++) {
          const half = Math.round(Math.sqrt(r * r - (j + 0.5) * (j + 0.5)));
          ctx.fillRect(x - half, y + j, half * 2, 1);
        }
      }
    }
  }

  // On foot (with `sprites.walkers`, by character id): the character `who`
  // seen from overhead, standing or a frame of the walk, turned to face
  // `dir`. Without a sheet for them, the plain walker.
  drawWalker(ctx, who, cx, cy, dir, walking, heap = false) {
    const img = who && this.sprites.walkers && this.sprites.walkers[who];
    if (!img) { this.drawTurned(ctx, heap ? this.sprites.heap : this.sprites.vehicle, cx, cy, dir); return; }
    const frame = walking ? 1 + (Math.floor(this.tick / WALKER_FRAME_TICKS) % 4) : 0;
    ctx.save();
    ctx.translate(Math.round(cx), Math.round(cy));
    ctx.rotate(dir * Math.PI / 2);
    ctx.drawImage(img, frame * 16, 0, 16, 16, -8, -8, 16, 16);
    ctx.restore();
  }

  // The other party pinned down: shots both ways between them and the
  // buggy, and muzzle flashes on both tiles.
  drawFirefight(ctx, cam) {
    const a = { x: (this.idle.x + 0.5) * TILE - cam.x, y: (this.idle.y + 0.5) * TILE - cam.y };
    const b = { x: this.engaged.x - cam.x, y: this.engaged.y - cam.y };
    const beat = Math.floor(this.tick / 4);
    for (const [at, to, k, shot] of [[a, b, 0, '#ffe27a'], [b, a, 5, '#d8a0ff']]) {
      const n = beat + k;
      if (n % 7 > 3 || n % 2) continue; // in bursts
      const x = Math.round(at.x + ((n * 5) % 9) - 4), y = Math.round(at.y + ((n * 7) % 9) - 4);
      ctx.fillStyle = 'rgba(255, 220, 140, 0.35)';
      ctx.fillRect(x - 3, y - 3, 7, 7);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 1, y - 1, 3, 3);
      ctx.fillStyle = shot;
      const p = (this.tick % 4) / 4 * 0.7 + 0.2;
      ctx.fillRect(Math.round(x + (to.x - at.x) * p), Math.round(y + (to.y - at.y) * p), 2, 2);
    }
  }

  // A 16x16 sprite drawn nose-up, turned to face `dir`, centred on a point.
  drawTurned(ctx, img, cx, cy, dir) {
    ctx.save();
    ctx.translate(Math.round(cx), Math.round(cy));
    ctx.rotate(dir * Math.PI / 2);
    ctx.drawImage(img, -8, -8);
    ctx.restore();
  }

  // How solid the map's roof is drawn. It changes at once, with no fade, as
  // an NES game would do it (Doug, 2026-12-24).
  get roof() { return this.underRoof() ? ROOF_CLEAR : 1; }

  // The map's roof, over whatever is under it, and see-through while the
  // vehicle is one of those things.
  drawRoof(ctx, cam, viewW, viewH) {
    if (!this.spec.roof) return;
    const { rect: [x0, y0, w, h], tileAt } = this.spec.roof;
    ctx.globalAlpha = this.roof;
    for (let ty = y0; ty < y0 + h; ty++) for (let tx = x0; tx < x0 + w; tx++) {
      const x = tx * TILE - cam.x, y = ty * TILE - cam.y;
      if (x <= -TILE || y <= -TILE || x >= viewW || y >= viewH) continue;
      ctx.drawImage(this.sprites.tiles, (tileAt(tx, ty) - 1) * TILE, 0, TILE, TILE, x, y, TILE, TILE);
    }
    ctx.globalAlpha = 1;
  }

  // `goal` is the city the story is sending the party to, if any. When it is
  // off screen an arrow at the edge points the way.
  // `bearing`, { x, y, colour }, is somewhere with an arrow to it that never blinks (Soltaris's overrides).
  draw(ctx, goal = null, bearing = null) {
    const viewW = VIEW_W, viewH = VIEW_H;
    this.viewW = viewW;
    this.viewH = viewH;
    const cam = this.camera(viewW, viewH);
    ctx.fillStyle = '#020504';
    ctx.fillRect(0, 0, viewW, viewH);

    const tx0 = Math.floor(cam.x / TILE), ty0 = Math.floor(cam.y / TILE);
    for (let ty = ty0; ty <= ty0 + Math.ceil(viewH / TILE); ty++) {
      for (let tx = tx0; tx <= tx0 + Math.ceil(viewW / TILE); tx++) {
        let id = this.get(tx, ty);
        if (this.spec.animate) id = this.spec.animate(this, tx, ty, id);
        if (!id) continue;
        const [jx, jy] = this.shaking(tx, ty);
        ctx.drawImage(this.sprites.tiles, (id - 1) * TILE, 0, TILE, TILE, tx * TILE - cam.x + jx, ty * TILE - cam.y + jy, TILE, TILE);
        if (this.spec.litAt && !this.spec.litAt(this, tx, ty)) {
          // A part of Soltaris whose lights are not on yet: next to nothing shows.
          ctx.fillStyle = 'rgba(3, 3, 9, 0.93)';
          ctx.fillRect(tx * TILE - cam.x, ty * TILE - cam.y, TILE, TILE);
        }
      }
    }

    const firelit = this.burning || !!this.spec.wash;
    if (firelit) {
      // After the time skip, everything is lit by fire: the ground is drawn
      // under a red wash. So is the Epsilon encampment (camp.js).
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = '#ff8c6c';
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(150, 30, 8, 0.2)';
      ctx.fillRect(0, 0, viewW, viewH);
    }

    // A slow pulse round a tile: somewhere still to be explored, or to drive into.
    // Two pixels thick and bright, to stand out among the city's buildings.
    const pulse = (tx, ty, tw = 1, th = 1) => {
      const x = tx * TILE - cam.x, y = ty * TILE - cam.y, w = tw * TILE, h = th * TILE;
      ctx.fillStyle = `rgba(170, 255, 190, ${0.6 + 0.35 * Math.sin(this.tick / 20)})`;
      ctx.fillRect(x - 3, y - 3, w + 6, 2);
      ctx.fillRect(x - 3, y + h + 1, w + 6, 2);
      ctx.fillRect(x - 3, y - 1, 2, h + 2);
      ctx.fillRect(x + w + 1, y - 1, 2, h + 2);
    };
    const from = this.vehicleTile();
    for (const c of this.cities) {
      if (!c.revealed || (c.nook && Math.hypot(c.x - from.x, c.y - from.y) > NOOK_SEEN)) continue; // a door set into a wall is only marked from close by (Soltaris)
      const [cx, cy, cw, ch] = c.rect || [c.x, c.y, 1, 1];
      const x = cx * TILE - cam.x, y = cy * TILE - cam.y;
      if ((!c.cleared || (c.gate && this.gateOpen)) && !c.exit) pulse(cx, cy, cw, ch);
      if (c.rect) {
        // It is over the concourse's white roof, where the letters would be lost.
        ctx.fillStyle = 'rgba(0, 4, 2, 0.72)';
        ctx.fillRect(Math.floor(x + cw * TILE / 2 - textWidth(c.name) / 2) - 3, y - 12, textWidth(c.name) + 6, 9);
      }
      drawText(ctx, c.name, Math.floor(x + cw * TILE / 2 - textWidth(c.name) / 2), y - 9, c.cleared && !(c.gate && this.gateOpen) ? '#5a8a70' : '#a6e8b8');
    }

    this.drawLights(ctx, cam, viewW, viewH);
    // The light does not reach into a doorway: they are drawn again over it.
    if (this.lights.length) {
      for (const c of this.cities) {
        if (c.nook && c.revealed) ctx.drawImage(this.sprites.tiles, (this.get(c.x, c.y) - 1) * TILE, 0, TILE, TILE, c.x * TILE - cam.x, c.y * TILE - cam.y, TILE, TILE);
      }
    }
    for (const p of this.props) this.drawTurned(ctx, p.img, p.x * TILE + TILE / 2 - cam.x, p.y * TILE + TILE / 2 - cam.y, p.dir || 0);

    for (const b of this.bikes) {
      const x = b.x - cam.x, y = b.y - cam.y;
      const out = this.spec.cone ? (this.spec.cone.length + 1) * TILE : 24; // as far as its light reaches
      if (x < -out || x > viewW + out || y < -out || y > viewH + out) continue;
      if (this.spec.cone) {
        const img = this.coneLight(b.dir, b.state === 'chase');
        ctx.save();
        const clear = this.spec.tracks ? this.clearAhead(b) : Infinity;
        if (clear < Infinity) { // cut off at the tent it falls on
          const [dx, dy] = DIRS[b.dir], far = Math.round(clear), side = img.width / 2;
          ctx.beginPath();
          if (dx) ctx.rect(dx > 0 ? x : x - far, y - side, far, side * 2);
          else ctx.rect(x - side, dy > 0 ? y : y - far, side * 2, far);
          ctx.clip();
        }
        ctx.globalAlpha = this.spec.coneAlpha ?? 1;
        ctx.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height / 2));
        ctx.restore();
        this.drawTurned(ctx, this.sprites.bike, x, y, b.dir);
        continue;
      }
      // The bio-light on the sand ahead of it.
      const [dx, dy] = DIRS[b.dir];
      ctx.fillStyle = b.state === 'chase' ? 'rgba(255, 110, 80, 0.3)' : 'rgba(232, 255, 208, 0.16)'; // red once it has seen the Orion
      // A cone, narrow at the bike and widening away from it, in 2 pixel steps.
      for (let d = LIGHT_NEAR; d < LIGHT_FAR; d += 2) {
        const half = Math.round(LIGHT_NEAR_HALF + (LIGHT_FAR_HALF - LIGHT_NEAR_HALF) * (d - LIGHT_NEAR) / (LIGHT_FAR - LIGHT_NEAR));
        const cx = Math.round(x + dx * (d + 1)), cy = Math.round(y + dy * (d + 1));
        if (dx) ctx.fillRect(cx - 1, cy - half, 2, half * 2);
        else ctx.fillRect(cx - half, cy - 1, half * 2, 2);
      }
      this.drawTurned(ctx, this.sprites.bike, x, y, b.dir);
    }

    if (this.chaser) {
      // The skiff, with its light on the ground ahead of it: red, like a bike that has seen the Orion.
      const b = this.chaser, x = b.x - cam.x, y = b.y - cam.y;
      const [dx, dy] = DIRS[b.dir];
      ctx.fillStyle = 'rgba(255, 110, 80, 0.3)';
      for (let d = LIGHT_NEAR; d < LIGHT_FAR; d += 2) {
        const half = Math.round(LIGHT_NEAR_HALF + (LIGHT_FAR_HALF - LIGHT_NEAR_HALF) * (d - LIGHT_NEAR) / (LIGHT_FAR - LIGHT_NEAR));
        const cx = Math.round(x + dx * (d + 1)), cy = Math.round(y + dy * (d + 1));
        if (dx) ctx.fillRect(cx - 1, cy - half, 2, half * 2);
        else ctx.fillRect(cx - half, cy - 1, half * 2, 2);
      }
      this.drawTurned(ctx, this.sprites.skiff, x, y, b.dir);
    }

    if (this.raid) {
      for (const ship of this.raid.ships) {
        if (ship.t <= 0 || ship.landed) continue; // not yet on its way down, or down
        // Coming down: its shadow on the sand, and the ship over it, lower each tick.
        const sx = ship.x * TILE - cam.x, sy = ship.y * TILE - cam.y;
        const high = Math.round((RAID_LAND - ship.t) * RAID_DESCENT);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fillRect(sx + 4, sy + 6, 8, 5);
        ctx.drawImage(this.sprites.ship, sx, sy - high);
        ctx.fillStyle = Math.floor(this.tick / 3) % 2 ? '#ffe27a' : '#ffb040'; // its engines, braking
        ctx.fillRect(sx + 4, sy - high + 15, 2, 3);
        ctx.fillRect(sx + 10, sy - high + 15, 2, 3);
      }
      for (const b of this.raid.buggies) {
        const visible = b.cool === 0 || Math.floor(b.cool / 4) % 2 === 0; // it blinks after a fight the party left
        if (visible) this.drawTurned(ctx, this.sprites.raider, b.x - cam.x, b.y - cam.y, b.dir);
      }
    }

    if (this.raid && this.hunting && !this.watching) {
      // Once the party is after a ship, the same pulse round every launch
      // tower that can be driven into, and round a ship's hull when that can
      // (the last one standing, or one rammed): see shipAt.
      const left = this.standing();
      for (const ship of left) {
        if (ship.tower && !ship.rammed) pulse(ship.tower.x, ship.tower.y);
        if (ship.rammed || left.length === 1) pulse(ship.x, ship.y);
      }
    }
    if (this.raid && this.spec.raid.towers) this.drawBreach(ctx, cam);
    if (this.scene) this.drawScene(ctx, cam);

    // The other party's vehicle, waiting where they left it. Standing guard
    // in the airlock's door it is drawn over the roof, and not faded.
    const onGuard = !!this.raid && !!this.idle && this.guard === 'idle';
    const drawIdle = () => {
      ctx.globalAlpha = onGuard || this.engaged ? 1 : 0.6;
      this.drawWalker(ctx, this.idle.who, this.idle.x * TILE + TILE / 2 - cam.x, this.idle.y * TILE + TILE / 2 - cam.y, this.idle.dir, false, this.idle.heap);
      ctx.globalAlpha = 1;
    };
    if (this.idle && !onGuard) drawIdle();
    if (this.idle && this.engaged) this.drawFirefight(ctx, cam);

    const o = this.vehicle;
    const wormUp = this.worm && this.worm.t >= this.worm.rise;
    if (this.worm && !wormUp) this.drawWorm(ctx, cam); // the sign, under the vehicle
    // In the worm's mouth it is drawn with the worm (drawGulp).
    const hidden = (o.invulnerable > 0 && Math.floor(o.invulnerable / 3) % 2 === 1) || (this.worm && this.worm.gulp !== undefined)
      || (this.scene && this.scene.kind === 'flight' && !this.scene.landed) // aboard the ship
      || (this.scene && this.scene.kind === 'dock'); // still aboard, at Soltaris
    if (!hidden) this.drawWalker(ctx, this.lead && this.lead(), o.x + o.w / 2 - cam.x, o.y + o.h / 2 - cam.y, o.dir, o.walked !== undefined && this.tick - o.walked <= 1, this.heap);
    if (wormUp) this.drawWorm(ctx, cam); // the worm, over it
    if (this.scene) this.drawSceneOver(ctx, cam);
    this.drawRoof(ctx, cam, viewW, viewH);
    if (onGuard) drawIdle();

    if (firelit) {
      // Red ash, falling like rain and drifting a little. It falls on the
      // map, not the screen, so it slides as the view moves.
      for (let i = 0; i < ASH; i++) {
        const fall = 0.5 + (i % 4) * 0.15;
        const x = (((i * 61 + Math.sin((this.tick + i * 40) / 45) * 5 + this.tick * 0.12 - cam.x) % viewW) + viewW) % viewW;
        const y = (((i * 97 + this.tick * fall - cam.y) % viewH) + viewH) % viewH;
        ctx.fillStyle = i % 3 ? '#d0503a' : '#8a2c20';
        ctx.fillRect(Math.floor(x), Math.floor(y), 1, i % 5 ? 1 : 2);
      }
    }

    if (goal && goal.revealed) this.drawGoalArrow(ctx, goal, cam, viewW, viewH);
    if (bearing && !this.scene) this.drawGoalArrow(ctx, bearing, cam, viewW, viewH, bearing.colour, true);
    // A red one to the skiff, while it is out of sight.
    if (this.chaser) this.drawGoalArrow(ctx, { x: Math.floor(this.chaser.x / TILE), y: Math.floor(this.chaser.y / TILE) }, cam, viewW, viewH, '#ff8a6a');
    // At the port, a violet one to the other party.
    if (this.idle && this.hunting && !this.scene) this.drawGoalArrow(ctx, this.idle, cam, viewW, viewH, '#c89aff');
    // And a red one to every buggy that is out of sight.
    if (this.raid) {
      for (const b of this.raid.buggies) {
        if (b === this.engaged) continue; // where the other party is
        this.drawGoalArrow(ctx, { x: Math.floor(b.x / TILE), y: Math.floor(b.y / TILE) }, cam, viewW, viewH, '#ff8a6a');
      }
    }

    // (Not while the ship leaves Throme, or comes in at Soltaris: the party is aboard it. Nor while Thomas is coming in.)
    const city = this.scene && ['ascent', 'dock', 'crash'].includes(this.scene.kind) ? null : this.cityUnderVehicle();
    if (city) {
      // `done` is what a place says once it is finished with, where it says something of its own.
      const prompt = city.hub ? MAP.visit : city.exit ? CAMP.leave : city.gate && this.gateBroken ? MAP.gateBroken : city.gate && this.gateOpen ? MAP.gate
        : city.prompt && !city.cleared ? city.prompt
        : city.cleared ? (city.done || (city.ruin ? MAP.pickedClean : MAP.cleared)) : city.hub ? MAP.visit : MAP.enter;
      const lines = [city.name, prompt];
      ctx.fillStyle = 'rgba(0, 4, 2, 0.72)';
      ctx.fillRect(0, viewH - 30, viewW, 22);
      drawCentred(ctx, lines, viewW / 2, viewH - 26, city.cleared ? '#5a8a70' : '#d8ffe0');
    }
  }
}
