import { TILE, makeRng } from './level.js';
import { drawText, textWidth, drawCentred } from './font.js';
import { PLACES, MAP } from './text.js';

// The overworld: a top-down map the party crosses in a vehicle, one tile at
// a time. Places on it are the way into the side-scrolling areas. There are
// two worlds, each its own map: Throme, crossed in the Orion, and Molunis
// (molunis.js), crossed in a hauler. The `Overworld` class at the bottom is
// shared; a world is a spec of its size, tiles, places, vehicle and layout.
//
// Throme: blocks of ruin stand in the way, Protomac grav bikes circle them
// on fixed loops (and break off to chase the Orion if it comes close).
// The south of the map is the Sodam Desert, with the Village's first stop in
// the west of it and Saigon in the east. Cisguard is far to the
// north, past two things that lie right across the map:
//   the burning belt     flashfires that sweep along each row. Crossing is a
//                        matter of waiting for the gap.
//   the shut-down line   where the Scapers switch the Orion off. The party
//                        walks the rest of the way.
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

export const O = { SAND: 1, SAND_B: 2, ROAD: 3, RUIN: 4, RUIN_B: 5, RUBBLE: 6, CITY: 7, CITY_CLEAR: 8, VILLAGE: 9, CAMP: 10, RUINS: 11, BURN: 12, EMBER: 13, FLARE_A: 14, FLARE_B: 15 };
const SOLID = new Set([O.RUIN, O.RUIN_B, O.RUBBLE]);

const W = 48, H = 72;
const ORION_SPEED = 1.6;      // ten ticks a tile

// The burning belt: these rows, the whole width of the map.
const BELT_TOP = 20, BELT_ROWS = 6;
// Fire travels along each row, alternate rows in opposite directions. A tile
// goes round a cycle of FLARE_PERIOD ticks: alight for the first FLARE_TICKS,
// then quiet, then its cracks glow for FLARE_WARNING ticks before it lights
// again. The fire moves a tile every FLARE_LAG ticks (slower than the Orion),
// so each row has about six tiles alight in every seventeen.
const FLARE_PERIOD = 204, FLARE_TICKS = 72, FLARE_WARNING = 36, FLARE_LAG = 12;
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
  // North of the belt and just short of the line, in sight of the road to Cisguard.
  { area: 'ruin4', name: PLACES.ruins, x: 28, y: 17, ruin: true },
  // Two more, each with someone to rescue: Malloc, then Thomas.
  { area: 'ruin5', name: PLACES.ruins, x: 12, y: 52, ruin: true },
  { area: 'ruin6', name: PLACES.ruins, x: 40, y: 45, ruin: true },
  { area: 'cisguard', name: PLACES.cisguard, x: 24, y: 5 },
  // The road the party walks from the shut-down line to Cisguard. It is
  // never shown on the map; it is here so that having walked it is saved.
  { area: 'road', name: PLACES.road, x: 24, y: LINE_Y, leadsTo: 'cisguard' },
];

// Blocks of ruin as [x, y, w, h] in tiles. Keep at least three clear tiles
// between blocks: the bikes use the ring of tiles round a block, and the
// Orion needs room to get out of their way.
const BLOCKS = {
  // The Sodam Desert and round Saigon
  a: [10, 58, 6, 5],
  b: [4, 46, 5, 7],
  c: [14, 42, 8, 4],
  d: [20, 54, 9, 4],
  e: [28, 44, 5, 6],
  f: [34, 50, 6, 8],
  g: [36, 38, 3, 3],
  h: [22, 63, 10, 4],
  i: [36, 62, 7, 5],
  // Up toward the belt
  j: [8, 32, 6, 3],
  k: [27, 30, 6, 4],
  l: [41, 30, 4, 3],
  // Past the shut-down line. Nobody patrols here.
  m: [6, 3, 6, 4],
  n: [35, 6, 7, 4],
};

// Each bike circles one block. `start` is how many ticks round the loop it
// begins; `reverse` sends it anticlockwise.
const BIKES = [
  { block: 'a', start: 0 },
  { block: 'd', start: 40, reverse: true },
  { block: 'e', start: 90 },
  { block: 'f', start: 0, reverse: true },
  { block: 'f', start: 100, reverse: true },
  { block: 'i', start: 60 },
  { block: 'j', start: 20 },
];

// Stretches of old road as [x, y, w, h]. Decoration only; laid where nothing
// else is.
const ROADS = [
  [6, 65, 1, 5], [6, 69, 39, 1], [44, 41, 1, 29],
  [18, 50, 1, 20], [18, 50, 7, 1],
  [24, 6, 1, 45], // the road north, through the belt to Cisguard
];

const START = { x: 6, y: 67 }; // where the Orion begins: between the Village and the Regan camp

const RUBBLE_COUNT = 90;

const VEHICLE_SIZE = 12;      // hitbox; the sprite is 16x16
const BIKE_SPEED = 2.3;       // faster than the Orion: wait for a gap, do not race them
const CHASE_TRIGGER = 1;      // a bike breaks off its loop if the Orion is within this many tiles
const CHASE_TICKS = 45;       // how long it keeps after the Orion before giving up
const CHASE_COOLDOWN = 90;    // ticks after giving up before it will chase again
const BIKE_SIZE = 10;
const BIKE_SHOVE = 2.6;
// The light a bike throws ahead of it: a cone from LIGHT_NEAR to LIGHT_FAR
// pixels in front of its middle, this many pixels to each side at each end.
// Only for show: what a bike notices is CHASE_TRIGGER.
const LIGHT_NEAR = 8, LIGHT_FAR = 30, LIGHT_NEAR_HALF = 1, LIGHT_FAR_HALF = 9;
const HIT_INVULNERABLE = 90;  // ticks the bikes leave the Orion alone after an ambush

const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // up, right, down, left
const DIR_NAMES = ['up', 'right', 'down', 'left']; // the input action for each

function buildThrome(map) {
  const rand = makeRng(1568);
  const W = map.width, H = map.height;
  for (let i = 0; i < W * H; i++) map.tiles[i] = rand() < 0.22 ? O.SAND_B : O.SAND;

  // Tiles that must stay clear: bike loops and the cities.
  const reserved = new Set();
  const key = (x, y) => y * W + x;

  for (const [x, y, w, h] of Object.values(BLOCKS)) {
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) map.set(x + i, y + j, rand() < 0.3 ? O.RUIN_B : O.RUIN);
    }
  }

  for (const spec of BIKES) {
    const [x, y, w, h] = BLOCKS[spec.block];
    // The ring of tiles just outside the block, as corner points in pixels.
    const x0 = x - 1, y0 = y - 1, x1 = x + w, y1 = y + h;
    for (let i = x0; i <= x1; i++) { reserved.add(key(i, y0)); reserved.add(key(i, y1)); }
    for (let j = y0; j <= y1; j++) { reserved.add(key(x0, j)); reserved.add(key(x1, j)); }
    const centre = (tx, ty) => ({ x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 });
    const path = [centre(x0, y0), centre(x1, y0), centre(x1, y1), centre(x0, y1)];
    if (spec.reverse) path.reverse();
    map.addBike(path, spec.start);
  }

  for (const c of map.cities) {
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) reserved.add(key(c.x + i, c.y + j));
  }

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

  // Scattered rubble. A piece only goes where all eight tiles round it are
  // open, so rubble can never close off a path.
  for (let placed = 0, tries = 0; placed < RUBBLE_COUNT && tries < 4000; tries++) {
    const x = Math.floor(rand() * W), y = Math.floor(rand() * H);
    if (reserved.has(key(x, y)) || map.get(x, y) === O.ROAD || map.inBelt(y)) continue;
    let open = true;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (SOLID.has(map.get(x + i, y + j))) open = false;
    if (!open) continue;
    map.set(x, y, O.RUBBLE);
    placed++;
  }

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
  lineUp: (map) => !map.cityFor('cisguard').cleared, // the line stops the Orion until Cisguard is cleared
  build: buildThrome,
  tileFor: (city) => city.hub ? O.VILLAGE : city.camp ? O.CAMP : city.ruin ? O.RUINS : city.cleared ? O.CITY_CLEAR : O.CITY,
  // The belt's tiles show where each is in its cycle of fire.
  animate(map, tx, ty, id) {
    if (id !== O.BURN) return id;
    const fire = map.fireAt(tx, ty);
    if (fire === 'flare') return Math.floor(map.tick / 6 + tx + ty) % 2 ? O.FLARE_A : O.FLARE_B;
    return fire === 'warning' ? O.EMBER : id;
  },
};

// A world's map. `spec` is THROME or MOLUNIS; `sprites` has images for:
// tiles, vehicle, and bike (what patrols it: a bike, or a group of drones).
export class Overworld {
  constructor(spec, sprites) {
    this.spec = spec;
    this.sprites = sprites;
    this.width = spec.width;
    this.height = spec.height;
    this.tiles = new Uint8Array(this.width * this.height);
    // A city is not on the map, and cannot be entered, until the story reveals it.
    this.cities = spec.cities.map((c) => ({ ...c, cleared: false, revealed: !!c.alwaysShown }));
    // What patrols this map: Protomac bikes on Throme, groups of drones on
    // Molunis. Both are called bikes here. They go at `patrolSpeed`.
    this.bikes = [];
    this.patrolSpeed = spec.patrolSpeed || BIKE_SPEED;
    this.tick = 0;
    this.gateOpen = false; // the story has opened the gate between the worlds
    this.vehicle = { x: 0, y: 0, w: VEHICLE_SIZE, h: VEHICLE_SIZE, dir: 0, invulnerable: 0, moving: false, targetX: 0, targetY: 0, speed: 0 };
    this.wanted = 0; // index into DIRS of the direction pressed most recently
    this.safe = null; // the last tile the vehicle rested on outside the belt
    spec.build(this);
    for (const c of this.cities) if (c.revealed) this.set(c.x, c.y, spec.tileFor(c));
    this.parkAt(spec.start);
  }

  // A bike circling `path` (corner points in pixels), `start` ticks round it.
  addBike(path, start) {
    // state: patrol (on its loop) | chase (after the vehicle) | return (heading back)
    const bike = { id: this.bikes.length, path, seg: 0, x: path[0].x, y: path[0].y, dir: 0, state: 'patrol', chase: 0, cool: 0, route: [] };
    for (let t = 0; t < start; t++) this.moveBike(bike);
    this.bikes.push(bike);
  }

  get(x, y) {
    return x < 0 || x >= this.width || y < 0 || y >= this.height ? 0 : this.tiles[y * this.width + x];
  }

  set(x, y, id) {
    if (x >= 0 && x < this.width && y >= 0 && y < this.height) this.tiles[y * this.width + x] = id;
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
    if (!this.inBelt(ty) || tx < 0 || tx >= this.width) return null;
    const along = ty % 2 ? tx : -tx;
    const t = (((this.tick - along * FLARE_LAG + ty * FLARE_ROW_SHIFT) % FLARE_PERIOD) + FLARE_PERIOD) % FLARE_PERIOD;
    return t < FLARE_TICKS ? 'flare' : t >= FLARE_PERIOD - FLARE_WARNING ? 'warning' : null;
  }

  // Whether a shut-down line is stopping the vehicle (Throme only).
  lineUp() {
    return !!this.spec.lineUp && this.spec.lineUp(this);
  }

  // Put a city on the map.
  reveal(area) {
    const city = this.cityFor(area);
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
    // it out to the south.
    this.safe = this.inBelt(city.y) ? { x: city.x, y: this.spec.belt.top + this.spec.belt.rows } : { x: city.x, y: city.y };
  }

  cityFor(area) {
    return this.cities.find((c) => c.area === area);
  }

  markCleared(city) {
    city.cleared = true;
    if (city.revealed) this.set(city.x, city.y, this.tileFor(city));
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

  // Take a bike off the map for good.
  removeBike(bike) {
    this.bikes = this.bikes.filter((b) => b !== bike);
  }

  // The city the Orion is sitting on, if any.
  cityUnderVehicle() {
    const tile = this.vehicleTile();
    return this.cities.find((c) => c.revealed && c.x === tile.x && c.y === tile.y) || null;
  }

  // ---- simulation ---------------------------------------------------------

  // Advance one tick. Returns what happened, if anything:
  //   { type: 'enter', city }    the party went into a city
  //   { type: 'caught', bike }   a bike ran the Orion down: an ambush
  //   { type: 'burned' }         a flashfire caught the Orion and threw it back
  //   { type: 'line' }           the Orion tried to cross the shut-down line
  update(input, pressed) {
    this.tick++;
    const o = this.vehicle;

    // The Orion moves on the grid, one tile at a time. At rest on a tile it
    // takes the direction most recently pressed that is still held.
    for (const [i, name] of DIR_NAMES.entries()) if (pressed[name]) this.wanted = i;
    let event = null;
    if (!o.moving) {
      const tile = this.vehicleTile();
      if (!this.inBelt(tile.y)) this.safe = tile;
      let dir = input[DIR_NAMES[this.wanted]] ? this.wanted : DIR_NAMES.findIndex((name) => input[name]);
      if (dir >= 0) {
        o.dir = dir;
        const tx = tile.x + DIRS[dir][0], ty = tile.y + DIRS[dir][1];
        if (ty === this.spec.lineY && tile.y > ty && this.lineUp()) event = { type: 'line' };
        else this.driveTo(tx, ty, this.spec.speed);
      }
    }
    if (o.moving) {
      const dx = o.targetX - o.x, dy = o.targetY - o.y;
      o.x += Math.sign(dx) * Math.min(Math.abs(dx), o.speed);
      o.y += Math.sign(dy) * Math.min(Math.abs(dy), o.speed);
      if (o.x === o.targetX && o.y === o.targetY) o.moving = false;
    }

    if (o.invulnerable > 0) o.invulnerable--;

    // A flashfire under the Orion throws it back to where it last stood
    // outside the belt.
    const under = this.vehicleTile();
    if (this.fireAt(under.x, under.y) === 'flare') {
      this.parkAt(this.safe);
      o.invulnerable = BURN_INVULNERABLE;
      return { type: 'burned' };
    }

    const vehicleTile = this.vehicleTile();
    for (const b of this.bikes) {
      this.updateBike(b, vehicleTile, o.invulnerable === 0);
      if (o.invulnerable > 0) continue;
      const half = BIKE_SIZE / 2;
      if (b.x - half < o.x + o.w && b.x + half > o.x && b.y - half < o.y + o.h && b.y + half > o.y) {
        // Knocked a tile along the bike's heading, if there is room.
        const [bx, by] = DIRS[b.dir];
        const tile = this.vehicleTile();
        if (!this.driveTo(tile.x + bx, tile.y + by, BIKE_SHOVE)) this.driveTo(tile.x, tile.y, BIKE_SHOVE);
        o.invulnerable = HIT_INVULNERABLE;
        this.sendHome(b);
        event = { type: 'caught', bike: b };
      }
    }
    if (event) return event;

    if (pressed.jump || pressed.attack) {
      const city = this.cityUnderVehicle();
      if (city && city.hub) return { type: 'enter', city };
      if (city && city.gate && this.gateOpen) return { type: 'gate', city };
      if (city && !city.cleared) return { type: 'enter', city };
    }
    return null;
  }

  // A bike circles its loop until the Orion comes within CHASE_TRIGGER tiles
  // of it. Then it breaks off and goes after the Orion, tile by tile round
  // anything solid, for CHASE_TICKS. If it has not caught the Orion by then
  // it gives up and goes back to its loop.
  updateBike(b, vehicleTile, canChase) {
    if (b.cool > 0) b.cool--;
    const tile = () => ({ x: Math.floor(b.x / TILE), y: Math.floor(b.y / TILE) });

    if (b.state !== 'chase' && canChase && b.cool === 0) {
      const at = tile();
      if (Math.abs(at.x - vehicleTile.x) <= CHASE_TRIGGER && Math.abs(at.y - vehicleTile.y) <= CHASE_TRIGGER) {
        b.state = 'chase';
        b.chase = CHASE_TICKS;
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
    for (const [i, c] of corners.entries()) {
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

  camera(viewW, viewH) {
    const o = this.vehicle;
    const clamp = (v, max) => Math.round(Math.max(0, Math.min(max, v)));
    return {
      x: clamp(o.x + o.w / 2 - viewW / 2, this.width * TILE - viewW),
      y: clamp(o.y + o.h / 2 - viewH / 2, this.height * TILE - viewH),
    };
  }

  // A blinking arrowhead at the edge of the view, on the line from the middle
  // of the view to the goal. Nothing if the goal is in view.
  drawGoalArrow(ctx, goal, cam, viewW, viewH) {
    const gx = goal.x * TILE + TILE / 2 - cam.x, gy = goal.y * TILE + TILE / 2 - cam.y;
    if (gx >= 0 && gx < viewW && gy >= 0 && gy < viewH) return;
    if (Math.floor(this.tick / 20) % 2) return;
    // The arrow rides a box inset from the view, lower at the top to stay
    // clear of the name, health and objective.
    const cx = viewW / 2, cy = viewH / 2 + 10, halfW = viewW / 2 - 12, halfH = viewH / 2 - 24;
    const dx = gx - cx, dy = gy - cy;
    const scale = Math.min(halfW / Math.abs(dx || 1), halfH / Math.abs(dy || 1));
    const ax = Math.round(cx + dx * scale), ay = Math.round(cy + dy * scale);
    // Point along whichever axis the goal is further off in.
    const horizontal = Math.abs(dx) * viewH > Math.abs(dy) * viewW;
    const sx = horizontal ? Math.sign(dx) : 0, sy = horizontal ? 0 : Math.sign(dy);
    for (const [colour, grow] of [['#020504', 1], ['#a6e8b8', 0]]) {
      ctx.fillStyle = colour;
      for (let i = 0; i < 6; i++) {
        // Row i is 2i+1 wide, widening away from the tip.
        const w = 2 * i + 1 + grow * 2;
        const px = ax - sx * i, py = ay - sy * i;
        if (horizontal) ctx.fillRect(px - (sx > 0 ? grow : 0), py - (w - 1) / 2, 1 + grow, w);
        else ctx.fillRect(px - (w - 1) / 2, py - (sy > 0 ? grow : 0), w, 1 + grow);
      }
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

  // `goal` is the city the story is sending the party to, if any. When it is
  // off screen an arrow at the edge points the way.
  draw(ctx, goal = null) {
    const viewW = ctx.canvas.width, viewH = ctx.canvas.height;
    const cam = this.camera(viewW, viewH);
    ctx.fillStyle = '#020504';
    ctx.fillRect(0, 0, viewW, viewH);

    const tx0 = Math.floor(cam.x / TILE), ty0 = Math.floor(cam.y / TILE);
    for (let ty = ty0; ty <= ty0 + Math.ceil(viewH / TILE); ty++) {
      for (let tx = tx0; tx <= tx0 + Math.ceil(viewW / TILE); tx++) {
        let id = this.get(tx, ty);
        if (this.spec.animate) id = this.spec.animate(this, tx, ty, id);
        if (id) ctx.drawImage(this.sprites.tiles, (id - 1) * TILE, 0, TILE, TILE, tx * TILE - cam.x, ty * TILE - cam.y, TILE, TILE);
      }
    }

    for (const c of this.cities) {
      if (!c.revealed) continue;
      const x = c.x * TILE - cam.x, y = c.y * TILE - cam.y;
      if (!c.cleared || (c.gate && this.gateOpen)) {
        // A slow pulse round anywhere still to be explored.
        ctx.fillStyle = `rgba(150, 255, 170, ${0.35 + 0.3 * Math.sin(this.tick / 20)})`;
        ctx.fillRect(x - 2, y - 2, TILE + 4, 1);
        ctx.fillRect(x - 2, y + TILE + 1, TILE + 4, 1);
        ctx.fillRect(x - 2, y - 1, 1, TILE + 2);
        ctx.fillRect(x + TILE + 1, y - 1, 1, TILE + 2);
      }
      drawText(ctx, c.name, Math.floor(x + TILE / 2 - textWidth(c.name) / 2), y - 9, c.cleared && !(c.gate && this.gateOpen) ? '#5a8a70' : '#a6e8b8');
    }

    for (const b of this.bikes) {
      const x = b.x - cam.x, y = b.y - cam.y;
      if (x < -24 || x > viewW + 24 || y < -24 || y > viewH + 24) continue;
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

    const o = this.vehicle;
    const hidden = o.invulnerable > 0 && Math.floor(o.invulnerable / 3) % 2 === 1;
    if (!hidden) this.drawTurned(ctx, this.sprites.vehicle, o.x + o.w / 2 - cam.x, o.y + o.h / 2 - cam.y, o.dir);

    if (goal && goal.revealed) this.drawGoalArrow(ctx, goal, cam, viewW, viewH);

    const city = this.cityUnderVehicle();
    if (city) {
      const prompt = city.hub ? MAP.visit : city.gate && this.gateOpen ? MAP.gate
        : city.cleared ? (city.ruin ? MAP.pickedClean : MAP.cleared) : city.hub ? MAP.visit : MAP.enter;
      const lines = [city.name, prompt];
      ctx.fillStyle = 'rgba(0, 4, 2, 0.72)';
      ctx.fillRect(0, viewH - 30, viewW, 22);
      drawCentred(ctx, lines, viewW / 2, viewH - 26, city.cleared ? '#5a8a70' : '#d8ffe0');
    }
  }
}
