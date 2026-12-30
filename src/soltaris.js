import { makeRng } from './level.js';
import { PLACES, SOLTARIS_WORDS } from './text.js';

// Soltaris: the sphere round the sun that Throme calls the Nightstar, and
// the game's last place. The party reaches it in the Returners' ship
// (main.js, "the voyage"). This map is inside the shell: a long hall,
// walled all round in black obsidian, floored with lighter panels. Outside
// the walls are the stars, and the ship docks out there: first in the clamp
// at the south end, by the airlock marked A, where the first party goes in;
// then in the one at the north end, by B, for the second. The crystal
// chamber is across the middle, and its two entryways are A and B, so each
// party works its way through its half and the two meet there.
//
// Each half is a run of four sections (0 to 3) with a blast door between
// each and the next. A blast door is opened by its release, in the other
// half, so the two parties have to trade off: the release in section n of
// one half opens the door out of section n of the other. Neither can get
// further than one section ahead, and neither can be stuck for good. A
// section is dark until the door into it opens, and then it is lit, and
// stays so: nobody ever walks in the dark.
//
// A section is tight hallways round closed rooms, with doors set into the
// rooms' walls. They all look alike. Most are sealed, and never open: the
// rooms are there to make the hallways, and their doorways to stand in, out
// of the light. Some are open. In sections 1 and 2 the room down the middle
// splits the section in two, and is a passage, the one way across: short, on
// foot, side on, and fought through (level.js, buildPassage), gone into from
// either end and left by either. And in each of sections 0 to 2 one room is
// an office (buildOffice): optional, a fight, with crystal at the end of it.
// Nothing outside says which is which, and doors and releases are only
// marked from close by, so that it takes some exploring.
//
// Searchlights sweep sections 1 and 2, and being caught in one is a fight
// too (level.js, buildSpotted). They do not reach into a doorway. What
// happens in all this is in main.js, "inside Soltaris".
//
// Doug's brief (2026-12-21): the party inside, the ship docking outside, A
// at one end and B at the other, the floor light and everything solid dark;
// then the parties opening each other's doors, three doors a side, a maze
// but not too complex, lit a section at a time, and ways that can only be
// crossed by a short fight. Then (2026-12-24) the tight hallways and closed
// rooms, the doors that all look the same, the offices in place of lockers
// lying about, and releases and blast doors in place of switches and doors.
// The look, the layout and the numbers are invented. The searchlight is from
// the notes on Genesis, whose telekinesis "manifests as spotlight" (chapter
// 3 notes).
//
// Tile ids match the column order of tiles_soltaris.png in
// tools/gen_assets.py (id = column + 1).

// The doors and releases are four tiles each, by the side of the wall they
// open on: up, right, down, left (`dir`, as DIRS in overworld.js).

export const S = {
  GLASS: 1, GLASS_B: 2, SEAM: 3, VOID: 4, VOID_B: 5, WALL: 6, WALL_B: 7, GAP: 8, AIRLOCK: 9, CLAMP: 10,
  CHAMBER: 11, CHAMBER_LIT: 12, VEIN: 13, BOB: 14, BOB_LIT: 15, ENTRY: 16, ROOM: 17, ROOM_B: 18,
  BLAST: 19, BLAST_OPEN: 21, // two tiles each, the left half and the right
  DOORWAY: 23, SEALED: 27, SPENT: 31, RELEASE: 35, RELEASE_ON: 39,
  TRIM: 43, // which half it is, on the hallway floors: A's six, then B's; of each, along a hallway across the map and then one up it: a stripe, and a pair of lights, off and on
};

const SOLID = new Set([S.VOID, S.VOID_B, S.WALL, S.WALL_B, S.CLAMP, S.CHAMBER, S.CHAMBER_LIT, S.VEIN, S.BOB, S.BOB_LIT, S.ROOM, S.ROOM_B, S.BLAST, S.BLAST + 1]);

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

// The two halves, from the airlock inward, a row to a line: `#` wall, `:`
// a room, `.` hallway, `o` a gap in the floor with light in it, `DD` a blast
// door, `x` the release (its section's number once built), `X` a sealed
// door, `c` an office's, `p`/`q` and `r`/`s` the two ends of each passage,
// `E` the entryway to the chamber. A door or a release is a tile of a room's
// wall with hallway on one side of it. B is as drawn, from the north down. A
// is turned right round, from the south up, with its two middle sections the
// other way about, so that no two parties cross the same ground in turn.
const FIRST = [
  '############......############',
  '#............o..o............#',
  '#.#####X###.########.###X###.#',
  '#.#:::::::#.#::::::#.#:::::#.#',
  '#.#:::::::#.#::::::#.#:::::#.#',
  '#.x:::::::#.X::::::#.#:::::c.#',
  '#.#########.########.#######.#',
  '#............................#',
];
const WIDE = [
  '#............####............#',
  '#.##X##.####.#::#.###X#.####.#',
  '#.#:::#.#::#.#::#.#:::#.#::#.#',
  '#.#:::#.#::#.p::#.#:::#.#::X.#',
  '#.##X##.##c#.#::#.#####.#::#.#',
  '#............#::#.......X::#.#',
  '#.####.##X##.#::q.##X##.####.#',
  '#.#::x.#:::#.#::#.#:::#......#',
  '#.#::#.#:::#.####.#:::#..#####',
];
const NARROW = [
  '#............####............#',
  '#.#X##.#####.#::#.#####.#X##.#',
  '#.#::#.#:::#.s::#.#:::#.#::#.#',
  '#.X::#.###c#.#::r.#:::#.##X#.#',
  '#.#::#.......#::#.X:::#......#',
  '#.####.##X##.#::#.#####.#x##.#',
  '#......#:::#.#::#.......#::#.#',
];
const door = (at) => '#'.repeat(at) + 'DD' + '#'.repeat(28 - at);
const number = (rows, n) => rows.map((r) => r.replace('x', n));
const HALVES = {
  b: { rows: [...number(FIRST, 1), door(11), ...number(WIDE, 2), door(23), ...number(NARROW, 3), door(3), '###............E##############'], ends: [8, 18, 26] },
  a: { rows: [...number(FIRST, 1), door(20), ...number(NARROW, 2), door(3), ...number(WIDE, 3), door(23), '##############E..........#####'], ends: [8, 16, 26] },
};
const ROWS = HALVES.a.rows.length;      // of one half
const CHAMBER_TOP = SPACE + WALL + ROWS; // the chamber's first row

// Where row `r`, column `c` of a half's plan is on the map; and back again:
// { half, r, c }, or null off both (the walls, the stars, the chamber).
const place = (half, r, c) => (half === 'b' ? { x: SPACE + WALL + c, y: SPACE + WALL + r } : { x: W - 1 - SPACE - WALL - c, y: H - 1 - SPACE - WALL - r });
function planOf(x, y) {
  const half = y < H / 2 ? 'b' : 'a';
  const c = half === 'b' ? x - SPACE - WALL : W - 1 - SPACE - WALL - x, r = half === 'b' ? y - SPACE - WALL : H - 1 - SPACE - WALL - y;
  return r < 0 || r >= ROWS || c < 0 || c >= 30 ? null : { half, r, c };
}
// The section a tile is in, as 'b0' to 'b3' or 'a0' to 'a3', or null. A
// blast door belongs to the section it leads out of, so it can be seen shut.
function sectionAt(x, y) {
  const p = planOf(x, y);
  if (!p) return null;
  const n = HALVES[p.half].ends.findIndex((end) => p.r <= end);
  return p.half + (n < 0 ? 3 : n);
}
// Everything on the plans that is not wall or floor: [half, mark, x, y].
const MARKS = Object.entries(HALVES).flatMap(([half, { rows }]) => rows.flatMap((row, r) => [...row].flatMap((mark, c) => {
  const { x, y } = place(half, r, c);
  return /[D1-3pqrscXE]/.test(mark) ? [{ half, mark, x, y }] : [];
})));
const markAt = (half, mark) => MARKS.find((m) => m.half === half && m.mark === mark);

// The blast doors, by the section each leads out of ('b0' and so on): the
// left of its two tiles on the map. The release that opens each is the one
// in the same section of the other half.
export const DOORS = {};
for (const m of MARKS) {
  if (m.mark !== 'D') continue;
  const id = sectionAt(m.x, m.y);
  if (!DOORS[id] || m.x < DOORS[id].x) DOORS[id] = { id, x: m.x, y: m.y };
}
export const opens = (section) => (section[0] === 'a' ? 'b' : 'a') + section[1];

// Which way a door in a wall opens: the side with hallway on it (DIRS in overworld.js).
function opensOn(x, y) {
  return [[0, -1], [1, 0], [0, 1], [-1, 0]].findIndex(([dx, dy]) => {
    const p = planOf(x + dx, y + dy);
    return !!p && /[.o]/.test(HALVES[p.half].rows[p.r][p.c]);
  });
}

// The colour of each half, so that it is plain which party this is (Doug,
// 2026-12-24): on the floor of its hallways, every so often, a stripe or a
// pair of lights that blink, red in A's and blue in B's (TRIM); and the arrow
// to its override. The trim for a tile of a plan, or 0 for none: only where
// the hallway runs straight.
export const COLOURS = { a: '#ff8a7a', b: '#8ac4ff' };
const TRIM_EVERY = 5;
function trimAt({ half, r, c }) {
  const { rows } = HALVES[half], open = (y, x) => /[.o]/.test((rows[y] || '')[x] || '#');
  const across = open(r, c - 1) && open(r, c + 1), up = open(r - 1, c) && open(r + 1, c);
  if (rows[r][c] !== '.' || across === up) return 0;
  const n = (across ? c : r) % TRIM_EVERY;
  if (n !== 1 && n !== 3) return 0;
  return S.TRIM + (half === 'b' ? 6 : 0) + (up ? 3 : 0) + (n === 3 ? 1 : 0);
}

const ENDS = { p: 'q', q: 'p', r: 's', s: 'r' }; // the far end of each passage
const CITIES = [
  // The airlock at B, where the ship stays docked once both parties are in:
  // the hub of Soltaris. Its menu is the ship's (main.js).
  { area: 'dock', name: PLACES.dockB, ...DOCKS.b.door, hub: true, alwaysShown: true },
  // The airlock at A, which the ship has left: only a name on the map.
  { area: 'docka', name: PLACES.dockA, ...DOCKS.a.door, storyOnly: true, alwaysShown: true },
  // The bridge, on the way here. Never on the map: it is here so that the
  // story can send the party into it (level.js, buildDeck).
  { area: 'deck', name: PLACES.deck, ...DOCKS.b.door, inside: true },
  // Inside the chamber: where the two parties come together, which is the
  // hub from then on, and the inner chamber, Genesis (main.js, "the
  // chamber"). Neither is on the map: the overrides are the ways in.
  { area: 'outer', name: PLACES.outer, ...place('b', ROWS - 1, 15), inside: true },
  { area: 'core', name: PLACES.core, ...place('b', ROWS - 1, 15), inside: true },
  // Each of the rest comes onto the map when its section is lit.
  ...MARKS.filter((m) => m.mark !== 'D').map(({ half, mark, x, y }) => {
    const section = sectionAt(x, y), at = { x, y, section };
    if (mark === 'E') return { area: `entry_${half}`, name: half === 'a' ? PLACES.entryA : PLACES.entryB, ...at, entry: half, prompt: SOLTARIS_WORDS.entryPrompt, done: SOLTARIS_WORDS.entryDone };
    // The rest are set into walls (`nook`): marked only from close by, and out of the light.
    Object.assign(at, { nook: true, dir: opensOn(x, y) });
    if (/[1-3]/.test(mark)) return { area: `release_${section}`, name: PLACES.release, ...at, flips: section, prompt: SOLTARIS_WORDS.releasePrompt, done: SOLTARIS_WORDS.releaseDone };
    if (mark === 'X') return { area: `sealed_${x}_${y}`, name: PLACES.door, ...at, sealed: true, done: SOLTARIS_WORDS.sealed };
    if (mark === 'c') return { area: `office_${section}`, name: PLACES.door, ...at, office: section, done: SOLTARIS_WORDS.officeDone };
    return { area: `pass_${half}_${mark}`, name: PLACES.door, ...at, passage: half + (mark < 'r' ? 1 : 2), right: x > markAt(half, ENDS[mark]).x, far: `pass_${half}_${ENDS[mark]}`, again: true };
  }),
];

// The searchlights: circles of light, two to each part of sections 1 and
// 2, that go about its passages, over the walls' edges and all, and at every
// fork take any way but back, unless two of them meet: then they bounce off
// each other (`bounceLights`, overworld.js). They never turn up a dead end, so a dead end
// is out of the light, and nor does it reach into a doorway or a release's
// recess. A tiny bit faster than the party, which covers 1.23 pixels a tick
// (WALK_SPEED, in whole ticks to a tile), so one cannot simply be outrun
// (Doug, 2026-12-29; they were slower, at 1.08). Doug's brief
// (2026-12-22; it was one to a part, round and round the outside): two, the
// forks, a bit quicker. Each part as [half, column, row, column, row] on
// the plan.
const LIGHT_SPEED = 1.3, LIGHT_RADIUS = 21;
const PARTS = [
  ['b', 1, 9, 12, 17], ['b', 17, 9, 28, 17], ['b', 17, 19, 28, 25], ['b', 1, 19, 12, 25],
  ['a', 1, 9, 12, 15], ['a', 17, 9, 28, 15], ['a', 1, 17, 12, 25], ['a', 17, 17, 28, 25],
];
// The ways a light can go in a part: a Map from each tile, 'column,row', to
// those beside it, [[c, r], ...], with the dead ends taken off.
function lightWays([half, c0, r0, c1, r1]) {
  const { rows } = HALVES[half], open = new Set();
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (/[.o]/.test(rows[r][c])) open.add(`${c},${r}`);
  const beside = (key) => { const [c, r] = key.split(',').map(Number); return [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]].filter(([x, y]) => open.has(`${x},${y}`)); };
  for (let cut = true; cut;) {
    cut = false;
    for (const key of open) if (beside(key).length < 2) { open.delete(key); cut = true; }
  }
  return new Map([...open].map((key) => [key, beside(key)]));
}
function makeLights() {
  return PARTS.flatMap((part) => {
    const [half, c0, r0, c1, r1] = part, ways = lightWays(part);
    // The way in to this part: the blast door from the section before, or the end of a passage.
    const { rows } = HALVES[half], before = rows[r0 - 1].indexOf('D');
    let way = [before, r0];
    if (before < c0 || before > c1) for (let r = r0; r <= r1; r++) for (let c = c0 - 1; c <= c1 + 1; c++) if (/[p-s]/.test(rows[r][c])) way = [c, r];
    // One starts as far from it as a light can be, and the other as far as it can be from both.
    const apart = (at, from) => Math.min(...from.map(([c, r]) => Math.hypot(at[0] - c, at[1] - r)));
    const furthest = (from) => [...ways.keys()].map((k) => k.split(',').map(Number)).reduce((best, at) => (apart(at, from) > apart(best, from) ? at : best));
    const first = furthest([way]);
    return [first, furthest([way, first])].map((at) => {
      const middle = ([c, r]) => { const t = place(half, r, c); return { x: t.x * 16 + 8, y: t.y * 16 + 8 }; };
      return {
        ...middle(at), speed: LIGHT_SPEED, r: LIGHT_RADIUS, section: sectionAt(place(half, r0, c0).x, place(half, r0, c0).y),
        at, from: null, to: middle(at),
        // Got to where it was going: on to the next tile, any way but back.
        turn() {
          const next = ways.get(this.at.join()).filter((n) => !this.from || n.join() !== this.from.join());
          this.from = this.at;
          this.at = next[Math.floor(Math.random() * next.length)];
          this.to = middle(this.at);
        },
        // Met another: back to the tile it was coming from.
        back() {
          [this.from, this.at] = [this.at, this.from];
          this.to = middle(this.at);
        },
      };
    });
  });
}

// ---- what is open ----
// `map.thrown` is the releases pulled, by section, in order: all there is to
// save. The rest follows from it.

// Whether a tile can be made out: everything but the sections still dark.
// The chamber is seen once either of the sections beside it is.
function litAt(map, x, y) {
  if (y >= CHAMBER_TOP && y < H - CHAMBER_TOP && x >= SPACE + WALL && x < W - SPACE - WALL) return map.lit.has('a3') || map.lit.has('b3');
  const s = sectionAt(x, y);
  return !s || map.lit.has(s);
}
// Light a section: what is in it goes on the map.
function light(map, section) {
  if (map.lit.has(section)) return;
  map.lit.add(section);
  for (const c of map.cities) if (c.section === section) map.reveal(c.area);
}
// Open the blast door out of a section, and light what is past it.
export function openDoor(map, id) {
  for (const k of [0, 1]) map.set(DOORS[id].x + k, DOORS[id].y, S.BLAST_OPEN + k);
  light(map, id[0] + (Number(id[1]) + 1));
}
// Pull the release in a section. With `quiet` (a saved game) its door is
// open at once; otherwise the game shows that happening (openDoor).
export function pullRelease(map, section, quiet = false) {
  if (map.thrown.includes(section)) return;
  map.thrown.push(section);
  map.markCleared(map.cityFor(`release_${section}`));
  if (quiet) openDoor(map, opens(section));
}
// The chamber itself, across the middle between the two overrides: a great
// block of machinery with its ends rounded off, veins through it in a net
// (every third row and fourth column, and straight to each override), and
// lights set in it. `x`, `y` on the map, `r` a random number.
function chamberTile(x, y, r) {
  const cx = (W - 1) / 2, cy = (H - 1) / 2, dx = Math.abs(x - cx), dy = Math.abs(y - cy);
  if ((dx / 12.5) ** 4 + (dy / 3.4) ** 4 > 1.02) return r < 0.2 ? S.WALL_B : S.WALL;
  if (MARKS.some((m) => m.mark === 'E' && m.x === x) && dy > 1) return S.VEIN;
  const row = y - CHAMBER_TOP;
  if (r < 0.2) return S.BOB;
  return row === 1 || row === 4 || x % 4 === 2 ? S.VEIN : S.CHAMBER;
}

function buildSoltaris(map) {
  const rand = makeRng(5150);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const edge = Math.min(x, y, W - 1 - x, H - 1 - y);
      const r = rand();
      let id = r < 0.25 ? S.GLASS_B : r < 0.3 ? S.SEAM : S.GLASS;
      const p = planOf(x, y);
      const mark = p && HALVES[p.half].rows[p.r][p.c];
      if (edge < SPACE) id = r < 0.15 ? S.VOID_B : S.VOID;
      else if (edge < SPACE + WALL) id = r < 0.2 ? S.WALL_B : S.WALL;
      else if (!p) id = chamberTile(x, y, rand());
      else if (mark === '#') id = r < 0.2 ? S.WALL_B : S.WALL;
      else if (mark === ':') id = r < 0.12 ? S.ROOM_B : S.ROOM;
      else if (mark === 'o') id = S.GAP;
      else if (mark === '.') id = trimAt(p) || id;
      map.tiles[y * W + x] = id;
    }
  }
  for (const d of Object.values(DOORS)) for (const k of [0, 1]) map.set(d.x + k, d.y, S.BLAST + k);
  for (const c of map.cities) if (c.sealed) c.cleared = true; // nothing to go into, ever
  // Each end: the clamp outside, and the airlock through the wall.
  for (const d of Object.values(DOCKS)) {
    map.set(d.clamp.x, d.clamp.y, S.CLAMP);
    for (let k = 0; k < WALL; k++) map.set(d.door.x, d.door.y + (d === DOCKS.a ? k : -k), S.AIRLOCK);
  }
  map.thrown = [];
  map.overrides = []; // the halves whose override is being held
  map.reached = []; // the halves whose override has been fought through to, held or not: no fight the next time
  map.lit = new Set();
  map.lights = makeLights();
  map.feint = null; // Genesis's lie about the other party: 'told' until they are seen again, then 'seen' (main.js)
  light(map, 'a0');
  light(map, 'b0');
}

// Where the arrow to an override points, for the party in that half, and in
// what colour: to it, or while its section is dark on past it, so that the
// arrow stays at the edge of the screen and gives nothing away. Null once
// it is thrown.
export function bearing(map, half) {
  const c = map.cityFor(`entry_${half}`);
  if (c.cleared) return null;
  return { x: c.x, y: c.revealed ? c.y : c.y + (half === 'a' ? -10 : 10), colour: COLOURS[half] };
}

export const SOLTARIS = {
  width: W, height: H,
  cities: CITIES,
  start: DOCKS.a.step,
  speed: WALK_SPEED,
  solid: SOLID,
  ground: S.GLASS,
  build: buildSoltaris,
  tileFor: (c) => (c.nook ? (c.sealed ? S.SEALED : c.flips ? (c.cleared ? S.RELEASE_ON : S.RELEASE) : c.cleared ? S.SPENT : S.DOORWAY) + c.dir : c.entry ? S.ENTRY : S.AIRLOCK),
  litAt,
  openDoor,
  // The stars outside twinkle, the light in a gap comes and goes, and the
  // crystal chamber is never still: pulses run out along its veins, and its
  // lights come and go, faster once an override has been thrown.
  animate(map, tx, ty, id) {
    if (id === S.VOID || id === S.VOID_B) return (Math.floor(map.tick / 40) + tx * 7 + ty * 3) % 5 === 0 ? S.VOID_B : S.VOID;
    if (id === S.GAP) return Math.floor(map.tick / 50 + tx) % 3 === 0 ? S.GLASS : id;
    if (id >= S.TRIM && (id - S.TRIM) % 3 === 1) return Math.floor(map.tick / 24 + (tx + ty) / 5) % 4 === 0 ? id + 1 : id;
    const quick = map.overrides.length ? 2 : 1;
    if (id === S.VEIN) return (Math.floor(map.tick * quick / 7) - Math.abs(tx - 20) - Math.abs(ty - 36) + 400) % 11 < 2 ? S.CHAMBER_LIT : id;
    if (id === S.BOB) return Math.floor(map.tick * quick / 23 + tx * 5 + ty * 3) % 5 < 2 ? S.BOB_LIT : id;
    return id;
  },
};
