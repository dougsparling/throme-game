// Playing an area. Every few ticks it imagines a few dozen things it could
// do for the next three quarters of a second (walk, jump, stop, turn back),
// against what is on the screen and where that seems to be going, and does
// the one that costs least and gets it nearest to where it wants to be.
//
// It goes by what a player can see: enemies and shots on the screen, once
// they have been there for `react` ticks, the level, and what it knows of
// how each kind behaves (SPECS). It never asks the game what will happen.
import { moverOf, bodyOf, stepFoot, stepHover, Ways, Grid, airCosts } from './nav.js';

const TILE = 16;
const HORIZON = 46;       // ticks each idea is followed for
const THINK_EVERY = 3;

// What a player learns about each kind of enemy. `touch`: damage for being
// touched. `speed`: how fast it comes. `reach`, `windup`, `damage`: a blow, how
// near it has to be and how long it takes. `shot`: speed and damage of what it fires after its tell.
const SPECS = {
  hunter: { shot: 4.5, damage: 2 },
  bear: { touch: 4, speed: 2.45, leaps: 56 },
  rat: { touch: 1, speed: 2.7, leaps: 22 },
  shambler: { touch: 2, speed: 1.1, leaps: 50 },
  creeper: { touch: 2, speed: 0.8, leaps: 34 },
  insect: { touch: 1, speed: 1.6, flies: true },
  drone: { shot: 2.3, damage: 1, flies: true },
  blade: { speed: 1.45, reach: 22, windup: 16, damage: 3 },
  carrier: { speed: 1.7, reach: 32, windup: 16, damage: 3 },
  builder: { speed: 1.4, reach: 22, windup: 24, damage: 2 },
  robot: { speed: 0.55, reach: 26, windup: 36, damage: 5 },
  roller: { speed: 1.4, near: 22, damage: 1 },
  toaster: { damage: 4 },
  popper: { touch: 6, damage: 6 },
  crazed: { speed: 1.7, reach: 30, windup: 18, damage: 5, around: true },
  soldier: { shot: 3.6, damage: 1 },
  scout: { shot: 2.6, damage: 2 },
  turret: { shot: 3.4, damage: 1 },
  buggy: { shot: 3.4, damage: 1 },
  gan: { shot: 2.4, damage: 1, flies: true, touch: 4 },
  walter: { speed: 1.6, reach: 26, windup: 18, damage: 3 },
  polyp: { reach: 30, windup: 22, damage: 2 },
  sibling: { touch: 1, speed: 1.1, shot: 2.6, damage: 1, flies: true },
  free: { shot: 4.6, damage: 1 },
  rigger: { touch: 3, speed: 2, flies: true },
  fabricator: { near: 34, damage: 3 },
  core: { touch: 2 },
};
const HARMLESS = new Set(['panel', 'plate', 'mender', 'membrane', 'beam', 'node', 'cabinet', 'nodule']);
// How far off each weapon likes to be, nearest and farthest.
const RANGE = { arrow: [60, 150], needles: [30, 103], rifle: [60, 200], shotgun: [0, 56], sword: [0, 24], telekinesis: [40, 120], wrench: [20, 84], null: [50, 130] };

const mid = (o) => ({ x: o.x + o.w / 2, y: o.y + o.h / 2 });
const sign = Math.sign;

// The ideas on foot: a direction, then perhaps another; and a jump or not.
const IDEAS = [];
for (const [a, b, at] of [[0, 0, 99], [1, 1, 99], [-1, -1, 99], [1, 0, 12], [-1, 0, 12], [1, -1, 14], [-1, 1, 14], [0, 1, 12], [0, -1, 12], [1, 0, 26], [-1, 0, 26]]) {
  for (const [jump, hold] of [[-1, 0], [0, 30], [0, 4], [9, 30], [18, 30], [27, 30]]) IDEAS.push({ a, b, at, jump, hold });
}
for (const d of [1, -1]) for (const at of [6, 18, 36]) IDEAS.push({ a: d, b: 0, at, jump: -1, hold: 0 }); // stopping short
IDEAS.push({ a: 0, b: 0, at: 99, jump: -1, hold: 0, crouch: true });
IDEAS.push({ a: 0, b: 0, at: 99, jump: -1, hold: 0, drop: true });
const WAYS8 = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const AIR_IDEAS = [];
for (const [dx, dy] of WAYS8) for (const then of [null, [0, 0], [0, -1], [0, 1]]) AIR_IDEAS.push({ dx, dy, then, at: 16 });

export class Fighter {
  constructor(options = {}) {
    this.react = options.react ?? 15;
    this.careful = options.careful ?? 1;      // how much a point of damage weighs against getting on
    this.options = options;
    this.dice = options.dice ?? 12345; // its own randomness: the game's is not to be touched
    this.level = null;
  }

  roll() { this.dice = (Math.imul(this.dice, 1664525) + 1013904223) >>> 0; return this.dice / 4294967296; }

  // A new area: work out the ways round it.
  enter(t) {
    this.level = t.level;
    this.tick = 0;
    this.seen = new WeakMap();
    this.lastSeen = new Map(); // enemy -> where it was last seen
    this.ways = new Map();
    this.costs = null;
    this.goalKey = '';
    this.idea = null;
    this.swapAt = -999;
    this.best = Infinity;    // the nearest it has been to the goal, and when
    this.bestAt = 0;
    this.dealtAt = 0;
    this.health = new WeakMap();
    this.sweep = 1;
    this.solidity = '';
    this.grid = null;
    this.sight = new Uint8Array(t.level.width * t.level.height); // what has been on the screen
    this.fresh = [Infinity, -Infinity];
    this.climb = this.way = null;
    this.lookedAt = -1;
    this.edge = [Infinity, -Infinity, Infinity]; // how far it goes: left, right and up, in tiles
    this.fled = 0;
    this.pushUntil = 0;
    this.shakeUntil = 0;
    this.shakes = 0;
    this.blindUntil = 0;
  }

  // ---- what can be seen ----
  look(t) {
    const cx = t.cameraX, cy = t.cameraY;
    this.view = { x: cx, y: cy, w: 256, h: 240 };
    const inView = (o, pad = 0) => o.x + (o.w || 0) > cx - pad && o.x < cx + 256 + pad && o.y + (o.h || 0) > cy - pad && o.y < cy + 240 + pad;
    const known = (o) => {
      if (!this.seen.has(o)) this.seen.set(o, this.tick);
      return this.tick - this.seen.get(o) >= this.react;
    };
    const { width: W, height: H } = t.level;
    const tx0 = Math.max(0, Math.floor(cx / TILE)), tx1 = Math.min(W - 1, Math.floor((cx + 255) / TILE)), ty0 = Math.max(0, Math.floor(cy / TILE)), ty1 = Math.min(H - 1, Math.floor((cy + 239) / TILE));
    if (this.lookedAt !== tx0 * 1e6 + tx1 * 1e3 + ty0) {
      this.lookedAt = tx0 * 1e6 + tx1 * 1e3 + ty0;
      for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) if (!this.sight[y * W + x]) { this.sight[y * W + x] = 1; this.fresh = [Math.min(this.fresh[0], x), Math.max(this.fresh[1], x)]; }
      this.edge = [Math.min(this.edge[0], tx0), Math.max(this.edge[1], tx1), Math.min(this.edge[2], ty0)];
    }
    this.foes = [];
    for (const b of t.world.beasts) {
      if (b.hp <= 0 || b.kneeling || b.phased || b.blink > 0 || b.state === 'wait') continue;
      if (!inView(b)) continue;
      if (!known(b)) continue;
      this.foes.push(b);
      this.lastSeen.set(b, { x: b.x, y: b.y, at: this.tick });
      const was = this.health.get(b);
      if (was !== undefined && b.hp < was) this.dealtAt = this.tick;
      this.health.set(b, b.hp);
    }
    for (const b of this.lastSeen.keys()) if (b.hp <= 0 || !t.world.beasts.includes(b)) { this.lastSeen.delete(b); this.dealtAt = this.tick; }
    this.shots = t.world.shots.filter((s) => s.hostile && inView(s, 8) && known(s));
  }

  // ---- where to go ----
  // Places worth reaching, by what the level is for. Returns { key, at(tx, ty) }.
  goal(t) {
    this.body = t.player;
    const g = this.aim(t);
    // Not in sight yet: on toward it, as far as can be seen.
    const { level } = t, W = level.width;
    if (g.spot && !this.sight[Math.max(0, Math.min(level.height - 1, g.spot[1])) * W + g.spot[0]]) {
      if (level.vertical) return this.upward(level);
      return this.outward(level, g.spot[0] >= t.player.x / TILE ? 1 : -1);
    }
    return g;
  }
  outward(level, way) {
    const end = way > 0 ? this.edge[1] : this.edge[0];
    return { key: `on${way}${end}`, plain: 'on', at: (tx) => (way > 0 ? tx >= end - 1 : tx <= end + 1), widen: way };
  }
  // In the tower the way is up: to the highest place there is a known way to,
  // and from there along to whatever has not been seen.
  upward(level) {
    const W = level.width, p = this.body, ways = this.way, from = ways && p.onGround ? ways.placeOf(p) : -1;
    if (from < 0) return this.climb || { key: 'up', plain: 'up', at: () => false };
    const reach = new Set([from]), list = [from];
    for (const k of list) for (const [to] of ways.edges.get(k) || []) if (!reach.has(to)) { reach.add(to); list.push(to); }
    let top = Infinity;
    for (const k of list) top = Math.min(top, Math.floor(k / W));
    const row = (k) => Math.floor(k / W), dark = (k) => [1, 2, 3, 4].some((d) => [d, -d].some((x) => { const tx = k % W + x; return tx > 0 && tx < W - 1 && !this.sight[Math.max(0, row(k) - 1) * W + tx]; }));
    let to = list.filter((k) => row(k) === top);
    if (row(from) <= top + 1 || to.includes(from)) { const next = list.filter((k) => dark(k) && row(k) <= top + 5); if (next.length) to = next; }
    const set = new Set(to), key = `up${top},${to.length},${to[0]}`;
    if (this.climb && this.climb.key === key) return this.climb;
    return (this.climb = { key, plain: 'up', at: (tx, ty) => set.has(ty * W + tx) });
  }
  aim(t) {
    const { level, world } = t, opt = this.options;
    if (opt.hold) return { key: `hold${opt.hold}`, at: (tx) => Math.abs(tx - opt.hold) <= 1 }; // an experiment: stay about here
    if (opt.flee && level.exitLeftX !== null) return { key: 'flee', spot: [2, 12], at: (tx) => tx * TILE + 8 <= level.exitLeftX, left: true };
    // The ship's bridge: whatever has not been read yet.
    if (level.peaceful) {
      const k = (level.consoles || []).find((c) => !c.read);
      if (k) { const tx = Math.floor((k.x + 8) / TILE), ty = Math.round(k.y / TILE); return { key: `console${tx}`, spot: [tx, ty - 1], at: (x, y) => x === tx && y === ty, px: k.x + 8, py: k.y, use: true }; }
    }
    // A passage is crossed from whichever end it was come into by.
    if (level.kind === 'passage' && level.spawn.x > level.pixelWidth / 2) return { key: 'back', spot: [2, 12], at: (tx) => tx * TILE + 8 <= level.exitLeftX, left: true };
    // Vials lying about, if near and nothing is going on.
    const vial = world.crystals.find((c) => c.t > 12 && Math.abs(c.x - t.player.x) < 150 && c.y > 0 && !(c.skip > this.tick));
    if (vial && !this.foes.some((b) => this.wary(b))) {
      const tx = Math.floor((vial.x + 3) / TILE), ty = Math.round((vial.y + 5) / TILE);
      const key = `vial${tx},${ty}`;
      if (this.bad !== key) return { key, at: (x, y) => x === tx && Math.abs(y - ty) <= 1, vial, px: vial.x + 3, py: vial.y + 5 };
    }
    if (world.cache && !world.cache.open) {
      const tx = Math.floor((world.cache.x + 6) / TILE), ty = Math.round((world.cache.y + 10) / TILE);
      return { key: 'cache', spot: [tx, ty - 1], px: world.cache.x + 6, py: world.cache.y + 10, at: (x, y) => x === tx && Math.abs(y - ty) <= 1 };
    }
    if (world.rescue && !world.rescue.done && !(world.rescue.needsClear && world.foesLeft() > 0)) {
      const r = world.rescue, tx = Math.floor((r.x + 6 - (r.near || 0)) / TILE), ty = Math.round(r.y / TILE);
      return { key: 'rescue', spot: [tx, ty - 1], px: r.x + 3, py: r.y, at: (x, y) => Math.abs(x - tx) <= 1 && Math.abs(y - ty) <= 1 };
    }
    if (t.waitsForTalk) {
      // The last of the Epsilon in the street, on his knees: up to him, and brain.js talks to him.
      const b = world.kneeler, tx = Math.floor((b.x + b.w / 2) / TILE), ty = Math.round((b.y + b.h) / TILE);
      return { key: `talk${tx},${ty}`, at: (x, y) => Math.abs(x - tx) <= 1 && Math.abs(y - ty) <= 1, px: b.x + b.w / 2, py: b.y + b.h };
    }
    const mustClear = (level.mustKillAll && world.foesLeft() > 0) || (world.rescue && !world.rescue.done && world.rescue.needsClear && world.foesLeft() > 0)
      || level.kind === 'raid' || level.lastKneels;
    if (mustClear) {
      // After whoever was last seen, nearest first; failing that, up and down the place.
      let near = null, d = Infinity;
      for (const [b, s] of this.lastSeen) {
        if (HARMLESS.has(b.kind) || b.skip > this.tick) continue;
        const far = Math.abs(s.x - t.player.x) + Math.abs(s.y - t.player.y);
        if (far < d) { d = far; near = { b, s }; }
      }
      if (near) { const tx = Math.floor((near.s.x + 5) / TILE); 
        // Somewhere with a clear line on it, as near as the weapon likes.
        const steered = t.player.character.attack === 'arrow', c = { x: near.s.x + near.b.w / 2, y: near.s.y + near.b.h / 2 }, reach = (RANGE[t.player.character.attack] || RANGE.null)[1];
        return { key: `foe${tx >> 1},${near.s.y >> 4},${reach}`, at: (x, y) => Math.hypot(x * TILE + 8 - c.x, y * TILE - 16 - c.y) <= Math.max(24, reach) && (steered || world.lineOfSight(x * TILE + 8, y * TILE - 20, c.x, c.y)), foe: near.b };
      }
      const p = t.player.x / TILE;
      if (p > level.width - 7) this.sweep = -1; else if (p < 5) this.sweep = 1;
      return this.sweep > 0 ? { key: 'sweepR', spot: [level.width - 6, 12], at: (x) => x >= level.width - 6 } : { key: 'sweepL', spot: [4, 12], at: (x) => x <= 4 };
    }
    // A laser wall shut across the way: whatever powers it can be shot through it.
    const node = this.foes.find((b) => b.kind === 'node' && b.x > t.player.x - 20);
    if (node) {
      const c = mid(node), reach = (RANGE[t.player.character.attack] || RANGE.null)[1];
      return { key: `node${node.x | 0},${reach}`, at: (x, y) => Math.hypot(x * TILE + 8 - c.x, y * TILE - 16 - c.y) <= Math.max(30, reach) && world.lineOfSight(x * TILE + 8, y * TILE - 20, c.x, c.y), foe: node };
    }
    if (level.terminal) { const tx = Math.floor((level.terminal.x + 8) / TILE), ty = Math.round(level.terminal.y / TILE); return { key: 'terminal', spot: [tx, ty - 1], px: level.terminal.x + 8, py: level.terminal.y, at: (x, y) => Math.abs(x - tx) <= 0 && Math.abs(y - ty) <= 1 }; }
    if (level.drop) return { key: 'drop', drop: level.drop, spot: [Math.floor(level.drop.x0 / TILE), 13], at: (x) => x === Math.floor(level.drop.x0 / TILE) - 1 };
    if (level.exitRect) { const r = level.exitRect; return { key: 'exitRect', spot: [Math.floor((r.x0 + r.x1) / 2 / TILE), Math.floor((r.y1 - 4) / TILE)], at: (x, y) => x * TILE + 8 >= r.x0 && x * TILE + 8 < r.x1 && y * TILE > r.y0 && y * TILE - 28 < r.y1 }; }
    return { key: 'exit', spot: [Math.min(level.width - 1, Math.floor(Math.min(level.exitX, level.pixelWidth - 1) / TILE)), 12], at: (x) => x * TILE + 8 >= level.exitX || (level.exitX > level.pixelWidth && x >= level.width - 2), right: true };
  }

  // The costs to the goal for whoever is on screen, worked out again when either changes.
  chart(t) {
    const { player, level } = t, g = this.g;
    const key = `${g.key}|${player.character.ridesPlate ? 'air' : moverOf(player).key}`;
    if (this.lost && player.onGround && this.tick % 10 === 0) this.goalKey = ''; // it was in the air when it looked for a way
    if (this.tick % 10 && this.grid && this.goalKey === key) return;
    const solidity = `${level.walls.map((w) => (w.on ? 1 : 0)).join('')}/${t.world.knotsOpen.length}/${this.foldFg(level)}`;
    if (solidity !== this.solidity) { this.solidity = solidity; this.grid = new Grid(level, this.sight); this.ways.clear(); this.goalKey = ''; this.fresh = [Infinity, -Infinity]; }
    else if (this.fresh[0] <= this.fresh[1]) {
      // More of it has come into sight.
      this.grid = new Grid(level, this.sight);
      for (const w of this.ways.values()) w.fresh = [Math.min(w.fresh[0], this.fresh[0]), Math.max(w.fresh[1], this.fresh[1])];
      this.fresh = [Infinity, -Infinity];
      this.goalKey = '';
    }
    const flying = !!player.character.ridesPlate, m = moverOf(player);
    if (key === this.goalKey) return;
    this.goalKey = key;
    this.flying = flying;
    const old = this.ways.get(m.key);
    if (!old) this.ways.set(m.key, { ways: new Ways(this.grid, m), fresh: [Infinity, -Infinity] });
    else if (old.fresh[0] <= old.fresh[1]) this.ways.set(m.key, { ways: new Ways(this.grid, m, old.ways, old.fresh), fresh: [Infinity, -Infinity] });
    const ways = this.way = this.ways.get(m.key).ways;
    // As far on as can be stood on, if the very edge of what is in sight cannot.
    if (g.widen) { const at = g.at; let off = 0; const any = () => { for (const k of ways.edges.keys()) if (at((k % ways.W) + off * g.widen, 0)) return true; return false; }; while (off < 14 && !any()) off++; g.at = (tx, ty) => at(tx + off * g.widen, ty); }
    this.costs = ways.costs(g.at, null, g.cost);
    // No way there that can be seen: as near as there is, for a better look.
    const from = player.onGround ? ways.placeOf(player) : -1;
    this.lost = !flying && from < 0;
    if (!flying && from >= 0 && !this.costs.has(from) && !g.vial && !g.foe && (g.widen || g.spot)) {
      const W = ways.W, way = g.widen || (g.spot[0] >= from % W ? 1 : -1), reach = new Set([from]), list = [from];
      for (const k of list) for (const [to] of ways.edges.get(k) || []) if (!reach.has(to)) { reach.add(to); list.push(to); }
      const far = Math.max(...list.map((k) => (k % W) * way));
      this.costs = ways.costs((tx, ty) => tx * way >= far && reach.has(ty * W + tx));
    }
    if (flying) {
      const goals = [];
      for (let ty = 2; ty < level.height; ty++) for (let tx = 0; tx < level.width; tx++) if (ways.stands(tx, ty) && g.at(tx, ty)) goals.push([tx, ty - 2]);
      this.air = airCosts(this.grid, goals, m.hover);
      // Shut off from it: as near as he can get.
      const px = Math.floor((player.x + 5) / TILE), py = Math.max(0, Math.floor(player.y / TILE));
      if (!g.vial && (g.widen || g.spot || g.foe) && this.air[py * level.width + px] === Infinity) {
        const way = g.widen || ((g.spot ? g.spot[0] : g.foe.x / TILE) >= px ? 1 : -1), from = airCosts(this.grid, [[px, py]], m.hover);
        let end = -Infinity;
        from.forEach((v, k) => { if (v < Infinity) end = Math.max(end, (k % level.width) * way); });
        const near = [];
        from.forEach((v, k) => { if (v < Infinity && (k % level.width) * way === end) near.push([k % level.width, Math.floor(k / level.width)]); });
        if (near.length) this.air = airCosts(this.grid, near, m.hover);
      }
    }
    const about = g.plain || g.key;
    if (g.plain ? g.key !== this.progressKey : about !== this.progressKey) { this.progressKey = g.plain ? g.key : about; this.best = Infinity; if (!g.plain || this.edge.join() !== this.wasEdge) this.bestAt = this.tick; this.wasEdge = this.edge.join(); }
  }
  foldFg(level) { let h = 0; for (let i = 0; i < level.fg.length; i++) h = (h * 31 + level.fg[i]) | 0; return (this.fgHash = h); }

  // How far a body is from the goal, in ticks. A thing to be touched (`px`) is
  // walked right up to.
  far(b, level) {
    let v = this.farTile(b, level);
    const { px, py } = this.g;
    if (px === undefined) return v;
    // On its tile: right up to it. Short of that, the way there is what counts.
    const on = Math.abs(b.x + b.w / 2 - px) < 14 && (this.flying ? Math.abs(b.y + b.h - py) < 20 : v < 6);
    return on ? Math.min(v, 1) + Math.abs(b.x + b.w / 2 - px) * 0.25 + (this.flying ? Math.abs(b.y + b.h - py) * 0.25 : 0) : v + 9;
  }
  farTile(b, level) {
    if (this.flying) {
      // Spread over the tiles he is across, so that he lines himself up with a gap.
      const at = (x, y) => (x < 0 || x >= level.width || y < 0 || y >= level.height ? Infinity : this.air[y * level.width + x]);
      const x0 = Math.floor(b.x / TILE), x1 = Math.floor((b.x + b.w - 0.01) / TILE), y0 = Math.floor(b.y / TILE), fy = b.y / TILE - y0;
      const right = x1 > x0 ? (b.x + b.w - x1 * TILE) / b.w : 0;
      const four = [at(x0, y0), at(x1, y0), at(x0, y0 + 1), at(x1, y0 + 1)], low = Math.min(...four);
      if (low === Infinity) return 4000;
      const [p, q, r, u] = four.map((n) => (n === Infinity ? low + 10 : n));
      const v = (p * (1 - right) + q * right) * (1 - fy) + (r * (1 - right) + u * right) * fy;
      return v;
    }
    const at = this.way.placeOf(b);
    let v = at >= 0 ? this.costs.get(at) : undefined;
    if (v === undefined) return 4000;
    const tx = at % this.way.W, fx = (b.x + b.w / 2) / TILE - tx - 0.5;
    const next = this.costs.get(at + (sign(fx) || 1));
    if (next !== undefined && Math.abs(next - v) < 40) v += (next - v) * Math.min(1, Math.abs(fx));
    return v;
  }

  // ---- danger ----
  // Whether an enemy is one to be careful of: awake, or able to shoot.
  wary(b) {
    if (HARMLESS.has(b.kind) || b.state === 'wreck') return false;
    return !!SPECS[b.kind];
  }

  // What could hurt, as things to run forward: shots, and enemies as they seem to be going.
  dangers(t) {
    const level = this.grid, out = { shots: [], foes: [], zones: [] };
    for (const s of this.shots) {
      const path = [];
      let { x, y, vy } = s;
      for (let i = 0; i < Math.min(HORIZON, s.life); i++) {
        if (s.gravity) vy += s.gravity;
        x += s.vx; y += vy;
        if (level.solidAt(Math.floor(x / TILE), Math.floor(y / TILE), true)) break;
        path.push(x, y);
      }
      out.shots.push({ path, r: s.radius || 0, damage: s.damage });
    }
    for (const b of this.foes) {
      const k = SPECS[b.kind];
      if (!k || b.state === 'wreck' || b.grip) continue;
      const f = { b, k, x: b.x, y: b.y, w: b.w, h: b.h, vx: b.vx, vy: b.vy, strike: -1, fire: -1 };
      if (k.windup) {
        if (b.state === 'windup' || b.state === 'fuse') f.strike = Math.max(1, b.timer);
        else if (b.state === 'recover') f.wait = b.timer;
        else if (b.state === 'stunned' || b.state === 'skid') f.wait = 40;
      }
      if (b.kind === 'hunter' && b.state === 'aim') f.fire = b.timer;
      else if (b.telling) f.fire = Math.max(1, b.gunTimer);
      else if (b.kind === 'drone' && b.state === 'tell') f.fire = Math.max(1, 26 - b.timer);
      if (b.kind === 'robot' && b.state === 'charge') { f.runs = true; }
      if (b.state === 'leap' || (!b.onGround && !k.flies && Math.abs(b.vy) > 0.5)) f.flying = true;
      out.foes.push(f);
    }
    for (const h of t.level.hazards || []) if (h.x > this.view.x - 30 && h.x < this.view.x + 286) out.zones.push({ hazard: h, ...t.world.hazardClock(h) });
    for (const s of t.world.shells) out.zones.push({ shell: s });
    for (const c of t.world.conduits) if (c.state !== 'spent' && c.x > this.view.x - 10 && c.x < this.view.x + 266) out.zones.push({ conduit: c });
    for (const d of t.world.drips) out.zones.push({ drip: d });
    for (const w of t.level.walls) if (w.on && w.laser) out.zones.push({ damage: 2, hits: (i, x, y, h) => x < (w.x1 + 1) * TILE + 2 && x + 10 > w.x0 * TILE - 2 && y < (w.y1 + 1) * TILE && y + h > w.y0 * TILE });
    if (this.options.zones) this.options.zones(t, out);
    return out;
  }

  // Follow an idea and add up what it would cost in health.
  // `at(i)` fills `b` with the body after tick i.
  harm(track, n, d, level, player, stand = false) {
    let harm = 0, safeUntil = player.invulnerable;
    const hit = (i, damage) => {
      if (i < safeUntil) return;
      harm += damage * (1 - i / 90);
      safeUntil = i + 45;
    };
    for (const s of d.shots) {
      const len = Math.min(n, s.path.length / 2);
      for (let i = 0; i < len; i++) {
        const x = s.path[i * 2], y = s.path[i * 2 + 1], o = i * 4, pad = s.r + 1.5;
        if (x > track[o] - pad && x < track[o] + 10 + pad && y > track[o + 1] - pad && y < track[o + 1] + track[o + 2] + pad) { hit(i, s.damage); break; }
      }
    }
    for (const f of d.foes) {
      const { k, b } = f;
      let x = f.x, y = f.y, vx = f.vx, vy = f.vy, strike = f.strike, wait = f.wait || 0;
      let shot = null, fire = f.fire;
      const awake = b.state !== 'idle';
      const parried = stand && !k.flies && !k.shot; // standing his ground, Atlas's sword meets it
      for (let i = 0; i < n; i++) {
        const o = i * 4, px = track[o], py = track[o + 1], ph = track[o + 2], dx = px + 5 - (x + f.w / 2);
        if (f.flying) { vy += 0.38; x += vx; y += vy; if (level.solidAt(Math.floor((x + f.w / 2) / TILE), Math.floor((y + f.h) / TILE)) && vy > 0) { f.flying && (vy = 0); y = Math.floor((y + f.h) / TILE) * TILE - f.h; vx = 0; } }
        else if (f.runs) x += vx = sign(vx) * Math.min(3.6, Math.abs(vx) + 0.075);
        else if (wait > 0) { wait--; }
        else if (k.speed && (awake || Math.abs(dx) < 150) && strike < 0) {
          vx += Math.max(-0.14, Math.min(0.14, sign(dx) * k.speed - vx));
          if (Math.abs(dx) > 4) x += vx;
          if (k.flies) y += Math.max(-k.speed, Math.min(k.speed, (py + 10 - y) * 0.06));
        }
        // Animals leap at whoever is over them.
        if (k.leaps && awake && !f.flying && !wait && Math.abs(dx) < f.w / 2 + 9 && py + ph < y && py + ph > y - k.leaps && !(b.state === 'recover')) { hit(i, k.touch * 0.8); break; }
        const touching = x < px + 12 && x + f.w > px - 2 && y < py + ph + 1 && y + f.h > py - 1;
        if (k.touch && touching && (awake || k.touch < 6)) { hit(i, k.touch * (parried ? (b.kind === 'bear' ? 0.02 : 0.25) : 1)); if (i >= safeUntil - 45) break; }
        if (f.runs && touching) { hit(i, 5); break; }
        if (f.flying && k.damage && Math.abs(dx) < 24 && Math.abs(py + ph - y - f.h) < 14) { hit(i, k.damage); break; }
        if (k.near && Math.hypot(dx, py + ph / 2 - y - f.h / 2) < k.near) { hit(i, k.damage); break; }
        if (k.windup) {
          const close = Math.abs(dx) < k.reach + 4 && py + ph > y - 6 && py < y + f.h + 4;
          if (strike < 0 && wait <= 0 && close) strike = i + k.windup;
          else if (strike === i) {
            const front = k.around || i > k.windup || sign(dx) === b.facing || Math.abs(dx) < 6;
            if (close && front) { hit(i, k.damage * (parried ? 0.35 : 1)); break; }
            strike = -1; wait = 40;
          }
        }
        if (fire === i || (fire > 0 && fire <= i && !shot)) {
          // It fires now, at where they are (a hunter, at where they are going).
          const sx = x + f.w / 2, sy = b.kind === 'hunter' ? y + 3 : y + f.h * 0.4;
          let ax = px + 5, ay = py + 14;
          if (b.kind === 'hunter' && i > 1) { const T = Math.hypot(ax - sx, ay - sy) / k.shot; ax += (px - track[o - 4]) * T; ay += (py - track[o - 3]) * T * 0.7; }
          const far = Math.hypot(ax - sx, ay - sy) || 1;
          shot = { x: sx, y: sy, vx: (ax - sx) / far * k.shot, vy: (ay - sy) / far * k.shot };
          fire = -1;
        }
        if (shot) {
          shot.x += shot.vx; shot.y += shot.vy;
          if (level.solidAt(Math.floor(shot.x / TILE), Math.floor(shot.y / TILE), true)) { shot = null; fire = -1; } else if (shot.x > px - 3 && shot.x < px + 13 && shot.y > py - 3 && shot.y < py + ph + 3) { hit(i, k.damage); break; }
        }
      }
      // A shot on its way when the imagining ends still matters a little.
      if (shot && harm === 0) harm += 0.15;
    }
    for (const z of d.zones) {
      for (let i = 0; i < n; i++) {
        const o = i * 4, px = track[o], py = track[o + 1], ph = track[o + 2];
        const damage = zoneHits(z, i, px, py, ph);
        if (damage) { hit(i, damage); break; }
      }
    }
    return harm;
  }

  // ---- deciding ----
  think(t) {
    const { player } = t, level = this.grid;
    const d = this.dangers(t), m = moverOf(player);
    const target = this.target;
    const [near, farOff] = RANGE[player.character.attack] || RANGE.null;
    const engaged = target && this.tick > this.pushUntil && !this.options.pacifist;
    const hover = player.mode === 'hover';
    let ideas = hover ? AIR_IDEAS : IDEAS;
    // Carrying on with what it is in the middle of is always one of them.
    if (this.idea && !hover && !('dx' in this.idea)) {
      const i = this.idea, gone = this.tick - this.ideaAt;
      const on = { ...i, at: Math.max(0, i.at - gone), jump: i.jump < 0 ? -1 : i.jump - gone, on: true };
      if (i.jump >= 0 && i.jump + i.hold >= gone && !i.crouch && !i.drop) { if (on.jump < 0) { on.hold = i.hold + on.jump; on.jump = 0; on.rising = true; } ideas = [on, ...ideas]; }
    }
    const track = this.track ||= new Float64Array((HORIZON + 80) * 4);
    const locked = player.swing ? 33 - player.swing.t : 0;
    let best = null;
    for (const idea of ideas) {
      const b = bodyOf(player);
      let n = 0, landedOk = true, late = 0;
      if (hover) {
        for (; n < HORIZON; n++) {
          const [dx, dy] = n < idea.at || !idea.then ? [idea.dx, idea.dy] : idea.then;
          stepHover(b, m, level, dx, dy);
          const o = n * 4; track[o] = b.x; track[o + 1] = b.y; track[o + 2] = b.h;
        }
      } else {
        if (idea.crouch && !b.ground) continue;
        if (idea.drop && !(b.ground && level.standsOnGrate(b.x, b.w, b.y + b.h))) continue;
        for (; n < HORIZON; n++) {
          const dir = idea.crouch || n < locked ? 0 : n < idea.at ? idea.a : idea.b; // part way through a swing, Atlas goes nowhere
          const jump = idea.jump === n && !idea.rising && n >= locked;
          const hold = idea.jump >= 0 && n >= idea.jump && n <= idea.jump + idea.hold;
          stepFoot(b, m, level, dir, jump, hold, idea.drop && n === 0);
          if (b.dead) break;
          const o = n * 4; track[o] = b.x; track[o + 1] = idea.crouch && n > 0 ? b.y + 9 : b.y; track[o + 2] = idea.crouch && n > 0 ? 19 : b.h;
        }
        // Whatever it is over when it is done: see where it comes down.
        if (!b.dead && !b.ground) {
          const dir = idea.b;
          const c = { ...b };
          for (let i = 0; i < 90 && !c.ground && !c.dead; i++) { stepFoot(c, m, level, dir, false, false); late++; }
          if (c.dead) {
            const c2 = { ...b };
            for (let i = 0; i < 90 && !c2.ground && !c2.dead; i++) stepFoot(c2, m, level, -dir, false, false);
            Object.assign(b, c2);
          } else Object.assign(b, c);
        }
        if (b.dead) {
          const x = b.x + b.w / 2, drop = this.g.drop;
          if (!(drop && x >= drop.x0 && x < drop.x1)) landedOk = false;
        }
      }
      let score = 0;
      if (t.level.exitLeftX !== null && !this.g.left && b.x + 5 <= t.level.exitLeftX + 6) score -= 60; // not out of the near end by accident
      if (!landedOk) score -= 1000;
      const stand = player.character.attack === 'sword' && !idea.a && !idea.b && idea.jump < 0 && !idea.crouch && player.onGround;
      const harm = this.harm(track, n, d, level, player, stand);
      score -= harm * 26 * this.careful * (this.shakes > 3 ? 0.35 : 1) * (player.hp <= 3 ? 2 : 1);
      const far = b.dead ? (landedOk ? -60 : 4000) : this.far(b, level) + late;
      if (engaged) {
        // Hold the distance the weapon likes, in a clear line if it needs one.
        const c = mid(target), dx = Math.abs(b.x + 5 - c.x), dist = Math.hypot(dx, b.y + 12 - c.y);
        const low = Math.max(near, SPECS[target.kind]?.touch || SPECS[target.kind]?.reach ? near : Math.min(near, 40));
        if (dist < low) score -= (low - dist) * 0.25;
        if (dist > farOff) score -= (dist - farOff) * 0.35;
        const attack = player.character.attack;
        if (attack !== 'arrow' && attack && !t.world.lineOfSight(b.x + 5, b.y + 8, c.x, c.y)) score -= 12;
        if (attack === 'sword' || attack === 'shotgun') score -= Math.abs(b.y + b.h - (target.y + target.h)) * 0.2;
        score -= Math.min(far, 4000) * 0.004;
      } else score -= Math.min(far, 4000) * 0.3;
      if (!hover && idea.jump >= 0 && !idea.rising) score -= 0.6 + idea.jump * 0.03;
      if (idea.on) score += 0.5;
      if (!engaged && (hover ? !idea.dx && !idea.dy && idea.then : idea.a === 0 && !idea.crouch)) score -= 1.5; // no putting it off
      if (this.tick < this.shakeUntil) score += this.roll() * 45; // stuck: anything that is safe
      if (!best || score > best.score) best = { score, idea, harm };
    }
    this.idea = best.idea;
    this.ideaAt = this.tick;
    this.expects = best.harm;
  }

  // ---- attacking ----
  // Who to attack: the nearest worth it that the weapon can get at.
  pick(t) {
    const { player, world } = t, me = mid(player), attack = player.character.attack;
    let best = null, bestScore = Infinity;
    for (const b of this.foes) {
      if (HARMLESS.has(b.kind) && !(b.kind === 'membrane' || b.kind === 'beam' || b.kind === 'node' || b.kind === 'cabinet')) continue;
      const c = mid(b), dist = Math.hypot(c.x - me.x, c.y - me.y);
      let score = dist;
      if (!world.lineOfSight(me.x, player.y + 8, c.x, c.y)) score += attack === 'arrow' ? 30 : 110;
      if (b.state === 'wreck') score += 200;
      if (b.state === 'idle' && b.kind !== 'hunter') score += 30;
      if (b.kind === 'hunter' && b.state === 'aim') score -= 25;
      if (b === this.target) score -= 18;
      if (this.options.prefer) score += this.options.prefer(b, t) || 0;
      if (score < bestScore) { best = b; bestScore = score; }
    }
    return bestScore < 330 ? best : null;
  }

  clearShot(t, x0, y0, x1, y1) {
    const { world } = t;
    if (!world.lineOfSight(x0, y0, x1, y1)) return false;
    // Barricades stop the party's shots.
    for (const d of world.debris) {
      if (!d.cover || d.state === 'held') continue;
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4);
      for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (x >= d.x && x < d.x + d.w && y >= d.y && y < d.y + d.h) return false; }
    }
    return true;
  }

  // Where to point an arrowhead at (x, y) so that it gets to a target round what is in the way.
  steer(t, x, y, to) {
    if (this.clearShot(t, x, y, to.x, to.y)) return to;
    const { level, world } = t, W = level.width, H = level.height;
    const covers = world.debris.filter((d) => d.cover && d.state !== 'held');
    const shut = (tx, ty) => tx < 0 || tx >= W || ty < 0 || ty >= H || level.solidAt(tx, ty, true) || covers.some((d) => d.x < (tx + 1) * TILE && d.x + d.w > tx * TILE && d.y < (ty + 1) * TILE && d.y + d.h > ty * TILE);
    const s = [Math.floor(x / TILE), Math.floor(y / TILE)], g = [Math.floor(to.x / TILE), Math.floor(to.y / TILE)];
    const prev = new Map([[g[1] * W + g[0], null]]), queue = [g];
    const goal = s[1] * W + s[0];
    for (let i = 0; i < queue.length && !prev.has(goal) && i < 900; i++) {
      const [cx, cy] = queue[i];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = (cy + dy) * W + cx + dx;
        if (prev.has(k) || (shut(cx + dx, cy + dy) && k !== goal)) continue;
        prev.set(k, [cx, cy]);
        queue.push([cx + dx, cy + dy]);
      }
    }
    if (!prev.has(goal)) return to;
    // Two tiles on along the way, or as far as can be seen from here.
    let at = s, aim = to;
    for (let i = 0; i < 7; i++) {
      const next = prev.get(at[1] * W + at[0]);
      if (!next) break;
      at = next;
      const p = { x: at[0] * TILE + 8, y: at[1] * TILE + 8 };
      if (i < 2 || this.clearShot(t, x, y, p.x, p.y)) aim = p; else break;
    }
    return aim;
  }

  // The attack button and the aim this tick: { attack, x, y } in level pixels.
  attack(t) {
    const { player, world, level } = t, b = this.target;
    const rest = { attack: false, x: player.x + 5 + player.facing * 60, y: player.y + 8 };
    if (!b) return rest;
    const c = mid(b), kind = player.character.attack, m = player.muzzle();
    const sx = player.x + 5, sy = player.y + 8, dist = Math.hypot(c.x - sx, c.y - sy);
    const lead = (speed) => { const T = dist / speed, v = b.thrown ? 0 : 1; return { x: c.x + b.vx * T * v, y: c.y + (SPECS[b.kind]?.flies ? b.vy * T : 0) }; };
    const at = (attack, p = c) => ({ attack, x: p.x, y: p.y });
    switch (kind) {
      case 'needles': { const p = lead(6); return at(dist < 118 && player.ammo.needles > 0 && this.clearShot(t, m.x, m.y, p.x, p.y), p); }
      case 'arrow': {
        const arrow = world.shots.find((s) => s.kind === 'arrow');
        const from = arrow || m;
        return at(true, this.steer(t, from.x, from.y, arrow ? c : lead(1.9)));
      }
      case 'shotgun': {
        const p = lead(5.5);
        return at(dist < 74 + b.w / 2 && this.clearShot(t, sx, sy, p.x, p.y), p);
      }
      case 'rifle': {
        const p = lead(9), clear = dist < 250 && this.clearShot(t, m.x, m.y, p.x, p.y);
        if (player.rifleAim > 0) return at(clear || player.rifleAim < 20, p);
        return at(clear && this.expects < 0.5 && (player.onGround || !!player.cling) && player.cooldown <= 1, p);
      }
      case 'sword': {
        const dx = c.x - sx, ahead = Math.abs(dx + (b.vx - player.vx) * 9);
        const inReach = ahead < 28 + b.w / 2 && Math.abs(dx) < 52 + b.w / 2 && b.y < player.y + player.h && b.y + b.h > player.y - 12;
        return at(inReach && !player.swing && player.onGround && this.firm(player));
      }
      case 'telekinesis': {
        if (player.held) {
          const o = player.held, T = Math.hypot(c.x - o.x, c.y - o.y) / 7.5;
          const p = { x: c.x + b.vx * T, y: c.y - 0.15 * T * T };
          const ready = !world.heavy(o) && Math.hypot(o.x + o.w / 2 - sx, o.y - player.y) < 26 && dist < 150 && this.clearShot(t, o.x + 4, o.y + 4, c.x, c.y);
          this.heldFor = (this.heldFor || 0) + 1;
          return at(!(ready && this.heldFor > 8) && this.heldFor < 90, p);
        }
        this.heldFor = 0;
        const grab = world.debris.find((o) => o.state !== 'held' && Math.hypot(o.x - sx, o.y - player.y - 14) < 74);
        const floor = !level.rectHitsSolid(player.x, player.y + player.h, player.w, 40) ? false : true;
        if (grab && dist < 150 && floor) return { attack: true, x: grab.x + grab.w / 2, y: grab.y + grab.h / 2 };
        return rest;
      }
      case 'wrench': return at(dist < 92 + b.w / 2 && player.cooldown === 0 && this.clearShot(t, m.x, m.y, c.x, c.y), lead(4.2));
      case null: return at(world.golem && Math.abs(world.golem.x - c.x) < 40 && b.y + b.h < world.golem.y && this.tick % 40 === 0); // Squishy goes where the mouse is
    }
    return rest;
  }

  // Whether a swing started now would leave Atlas on solid ground: he slides, and may be knocked back.
  firm(player) {
    const m = moverOf(player), away = this.target ? sign(player.x - this.target.x) || 1 : 0;
    for (const knocked of [0, away]) {
      const b = bodyOf(player);
      if (knocked) { b.vx += knocked * 0.6; b.vy = -1; b.ground = false; b.coyote = 0; }
      for (let i = 0; i < 40; i++) stepFoot(b, m, this.grid, 0, false, false);
      if (b.dead || !b.ground) return false;
    }
    return true;
  }

  // ---- who is on screen ----
  // How good each of the party is for what is going on.
  worth(c, t) {
    const hp = t.player.health[c.id] ?? c.maxHealth, b = this.target;
    const dist = b ? Math.hypot(b.x - t.player.x, b.y - t.player.y) : 999;
    let v = { arrow: 5, needles: 6.5, rifle: 5, shotgun: 4.5, sword: 3.5, telekinesis: 1, wrench: 4, null: 4 }[c.attack];
    if (c.attack === 'shotgun') v += b && dist < 90 ? 3.5 : 0;
    if (c.attack === 'shotgun' && (t.player.reload.shotgun > 0 || t.player.ammo.shotgun === 0)) v -= 1.5;
    if (c.attack === 'needles' && t.player.ammo.needles < 3) v -= 1;
    if (c.attack === 'sword') v += b && dist < 60 ? 1.5 : -0.5;
    if (b && ['rat', 'insect'].includes(b.kind)) v += { arrow: -2.5, needles: 2, sword: 1.5, shotgun: 2, rifle: -2 }[c.attack] || 0;
    // Nobody has a line on it: an arrowhead can be steered to it, and Jasper can fly up.
    if (this.blind || this.tick < this.blindUntil) v += c.attack === 'arrow' ? 5 : c.attack === 'telekinesis' ? 3.5 : 0;
    if (b && b.kind === 'bear') v += { sword: dist < 95 ? 5 : 0, arrow: 1, telekinesis: -1 }[c.attack] || 0;
    if (this.options.bench === c.id && t.story.index >= (this.options.after || 0)) v -= 40; // an experiment: do without them
    const reach = !this.blind && !(this.tick < this.blindUntil);
    if (this.options.lean === c.id && reach) v += hp > (c.golem ? 1 : 3) ? 5 : 0;
    if (this.options.sends && (this.options.sends[t.level.name] || this.options.sends[t.level.kind]) === c.id && hp > 1) v += 8; // or for one sort of fight // or put them on whenever they are fit
    if (this.options.star === c.id) v += 40; // or use nobody else
    if (this.options.stay && c === t.player.character && hp > 3 && reach) v += 30; // no swapping until it is needed
    // A ward is worth having on whoever is there, and they come back while their wearers are off.
    if (this.options.wards && (t.crystal.equipped[c.id] || []).includes('ward')) v += t.player.wardDown[c.id] ? -2 : 5;
    if (this.options.reckless === c.id && t.story.index < 22) v += 8; // he is not let die yet
    if (this.options.worth) v += this.options.worth(c, t, this) || 0;
    // Past a laser wall there is only shooting.
    if (b && b.kind === 'node') v += { sword: -9, telekinesis: 2, shotgun: 1, null: -9, wrench: 1 }[c.attack] || 0;
    // Health: whoever has little of it keeps out of it.
    // (Burke has only four to begin with, and stands well back.)
    v -= c.golem ? (hp <= 1 ? 9 : hp <= 2 ? 3 : 0) : hp <= 2 ? 9 : hp <= 4 ? 5 : hp <= 5 ? 1.5 : 0;
    v += Math.min(hp, 20) * 0.12;
    return v;
  }
  wantSwap(t) {
    const { player } = t;
    if (this.options.cancel || this.options.cheese) { const c = this.trick(t); if (c !== undefined) return c; }
    if (this.tick - this.swapAt < (this.options.swapGap ?? 40) || !player.onGround && player.mode !== 'hover' || player.swing || player.rage > 0 || player.spent > 0) return null;
    if (t.level.peaceful) return null;
    const list = t.menu.characters;
    if (list.length < 2) return null;
    let best = player.character, v = this.worth(best, t) + 1.2;
    for (const c of list) { if (c === player.character) continue; const w = this.worth(c, t); if (w > v) { v = w; best = c; } }
    return best === player.character ? null : best;
  }

  // Two ways of making a swap do more than change who is there. Undefined: nothing of the kind just now.
  trick(t) {
    const { player } = t, b = this.target, id = player.character.id, list = t.menu.characters;
    const able = (player.onGround || (player.mode === 'hover' && this.grid.rectHitsSolid(player.x, player.y + player.h, player.w, 8))) && !(player.rage > 0) && !(player.spent > 0);
    if (!able || !b || t.level.peaceful) return undefined;
    const with_ = (who) => list.find((c) => c.id === who), hp = (c) => player.health[c.id] ?? c.maxHealth;
    if (this.options.cancel) {
      // The wait between shots is forgotten by swapping out and back.
      const who = with_(this.options.cancel), other = list.find((c) => c.id !== this.options.cancel);
      if (!who || !other || hp(who) <= 2) return undefined;
      const near = Math.hypot(b.x + b.w / 2 - player.x, b.y + b.h / 2 - player.y);
      if (id === who.id) {
        const ready = { shotgun: player.cooldown > 1 && player.ammo.shotgun > 0 && near < 70, rifle: player.cooldown > 4, sword: !!player.swing && player.swing.t >= 17 }[who.attack];
        return ready ? other : near < 90 ? null : undefined;
      }
      if (this.cancelled === this.tick - 1 || near < 90 || who.attack === 'rifle') return who.attack === 'shotgun' && (player.reload.shotgun > 0 || player.ammo.shotgun === 0) ? undefined : who;
    }
    if (this.options.cheese && !this.blind && !(this.tick < this.blindUntil)) {
      // Michael's arrowhead flies on without him: loose it, and bring on somebody who can shoot as well.
      const m = with_('michael'), arrow = t.world.shots.some((s) => s.kind === 'arrow');
      if (!m || hp(m) <= 2) return undefined;
      if (id === 'michael' && arrow) { const next = list.filter((c) => c !== m).sort((a, c) => this.worth(c, t) - this.worth(a, t))[0]; return next && hp(next) > 2 ? next : undefined; }
      if (id !== 'michael' && !arrow && !player.swing) return m;
    }
    return undefined;
  }

  // ---- each tick ----
  // Returns { left, right, up, down, jump, attack, ability, menu, mx, my }.
  act(t) {
    if (t.level !== this.level) this.enter(t);
    this.tick++;
    const { player } = t;
    this.look(t);
    if (player.dead) return { mx: 128, my: 120 };
    if (this.who !== player.character) { this.who = player.character; this.idea = null; this.target = null; this.holding = false; }
    if (this.tick % 6 === 1 || (this.target && this.target.hp <= 0) || !this.foes.includes(this.target)) this.target = this.pick(t);
    if (this.tick % 5 === 1 || !this.g) {
      this.g = this.goal(t);
      const b = this.target || this.g.foe;
      const clear = !b || !!player.character.golem || t.world.lineOfSight(player.x + 5, player.y + 8, b.x + b.w / 2, b.y + b.h / 2);
      this.unseen = clear ? 0 : (this.unseen || 0) + 5;
      this.blind = this.blind ? !clear || this.tick - this.dealtAt < 10 : this.unseen > 90;
    }
    this.chart(t);
    const to = this.tick > 20 ? this.wantSwap(t) : null;
    if (to && player.mode === 'hover' && !this.grid.rectHitsSolid(player.x, player.y + player.h, player.w, 8)) this.landing = this.tick; // down first
    else if (to) { this.swapAt = this.tick; this.swapTo = to.id; return { menu: true, mx: 128, my: 120 }; }

    if (this.g.vial && player.onGround && this.far(player, t.level) >= 4000) this.g.vial.skip = this.tick + 600; // not to be reached by whoever this is
    if (this.g.foe && player.onGround && this.far(player, t.level) >= 4000) { this.g.foe.skip = this.tick + 400; this.blindUntil = this.tick + 700; }
    // Getting nowhere: stop fighting for a while and go, or give up on a vial.
    const here = this.far(player, t.level);
    if (here < this.best - 6) { this.best = here; this.bestAt = this.tick; }
    const idle = this.tick - Math.max(this.bestAt, this.dealtAt, this.pushUntil);
    const stalled = this.tick - Math.max(this.bestAt, this.pushUntil) > 1500 && !this.g.foe && !t.world.boss() && (t.player.x > 200 || !t.level.mustKillAll); // things keep coming: they always will
    if (idle > (this.options.patience ?? 420) || stalled) {
      if (this.g.vial) { this.g.vial.skip = Infinity; this.g = this.goal(t); }
      this.pushUntil = this.tick + 260;
      if (++this.shakes % 2 === 0) this.shakeUntil = this.tick + 70 + 30 * this.shakes;
      this.best = Infinity;
    }

    if (!this.idea || this.tick - this.ideaAt >= (this.tick < this.shakeUntil ? 16 : THINK_EVERY) || (player.mode === 'hover') !== ('dx' in this.idea)) {
      this.think(t);
    }
    const i = this.idea, n = this.tick - this.ideaAt, out = {};
    if ('dx' in i) {
      const [dx, dy] = n < i.at || !i.then ? [i.dx, i.dy] : i.then;
      out.left = dx < 0; out.right = dx > 0; out.up = dy < 0; out.down = dy > 0;
    } else {
      const dir = n < i.at ? i.a : i.b;
      out.left = dir < 0; out.right = dir > 0;
      out.down = !!i.crouch || !!i.drop;
      const pressing = i.jump >= 0 && n >= i.jump && n <= i.jump + i.hold;
      out.jump = pressing || (!!i.drop && n < 2);
      // A new jump needs the button to have come up first.
      if (out.jump && this.holding && !i.rising && n === i.jump && (player.onGround || player.coyote > 0)) { out.jump = false; this.ideaAt++; }
      this.holding = !!out.jump;
    }
    if (this.landing === this.tick && player.mode === 'hover') { out.up = false; out.down = true; }
    if (this.g.right && player.x + 5 >= t.level.exitX - 4) { out.right = true; out.left = false; } // some ways out take walking out of
    if (this.g.left && player.x + 5 <= t.level.exitLeftX + 4) { out.left = true; out.right = false; }
    if (out.left && t.level.exitLeftX !== null && !this.g.left && player.x + 5 <= t.level.exitLeftX + 8) out.left = false; // that is the way out
    const a = this.attack(t);
    (this.trail ||= []).push(`${this.tick}:${player.x | 0},${player.y | 0} v${player.vx.toFixed(1)},${player.vy.toFixed(1)} n${n} ${JSON.stringify(i)} j${+!!out.jump}${player.onGround ? 'g' : ''}${player.swing ? 'S' : ''}${player.invulnerable ? 'i' : ''}`);
    if (this.trail.length > 60) this.trail.shift();
    out.attack = a.attack && !(out.jump && player.character.attack === 'sword') && !this.options.pacifist;
    if (out.attack && player.character.attack === 'sword' && i.crouch) out.down = false;
    if (out.attack && player.character.attack === 'sword') { out.right = a.x >= player.x + player.w / 2; out.left = !out.right; } // he swings the way he moves, not at the mouse
    if (i.crouch && out.attack && this.expects < 0.3) out.down = false;
    if (this.g.use) out.attack = !!t.deckNear()?.console && this.tick % 24 < 2;
    if (this.options.shaky) { // a hand that wanders
      if (this.tick % 12 === 1) this.off = [(this.roll() - 0.5) * 2 * this.options.shaky, (this.roll() - 0.5) * 2 * this.options.shaky];
      a.x += this.off?.[0] || 0; a.y += this.off?.[1] || 0;
    }
    out.mx = a.x - Math.round(t.cameraX);
    out.my = a.y - Math.round(t.cameraY);
    // Abilities: time sense and rage when there is a fight worth it, the punch at whatever is close.
    if (this.options.abilities && player.ability && player.abilityReady && this.target && !out.jump) {
      const b = this.target, close = Math.abs(b.x + b.w / 2 - player.x - 5) < 34 && Math.abs(b.y + b.h - player.y - player.h) < 24;
      const big = t.world.boss() || this.foes.filter((f) => this.wary(f) && f.state !== 'idle').length >= 3;
      if (player.ability === 'punch' ? close : ['timesense', 'rage'].includes(player.ability) ? big : false) out.ability = this.tick % 4 < 2;
    }
    if (this.options.abilities && player.ability === 'barrier') {
      // Up when a shot is nearly on them, and toward it.
      const s = this.shots.find((q) => { const dx = player.x + 5 - q.x, dy = player.y + 14 - q.y, T = dx / (q.vx || 0.001); return T > 0 && T < 16 && Math.abs(q.y + q.vy * T - player.y - 14) < 22 && Math.abs(dy) < 90; });
      if (s) this.pane = { until: this.tick + 12, side: s.x > player.x ? 1 : -1 };
      if (this.pane && this.tick < this.pane.until) { out.ability = !player.barrierUp || player.barrierSide === this.pane.side; out.attack = false; out.mx = player.x + 5 + this.pane.side * 60 - Math.round(t.cameraX); }
    }
    if (this.options.abilities && player.ability === 'phase' && (player.phased > 0 ? this.tick < this.phaseTo : player.abilityReady && this.expects >= 1)) {
      if (!player.phased && !(this.tick < this.phaseTo)) this.phaseTo = this.tick + 70;
      out.ability = true;
    }
    if (this.options.also) this.options.also(t, this, out);
    return out;
  }
}

// What a dangerous place does to somebody there `i` ticks from now, or 0.
function zoneHits(z, i, x, y, h) {
  if (z.hazard) {
    // Live now, or warning, and so live in so many ticks. How long a quiet one stays quiet nobody can tell.
    const a = z.hazard, u = z.t + i + 1;
    if (!(u < a.on || (z.t >= z.cycle - a.warn && u >= z.cycle && u < z.cycle + a.on))) return 0;
    const half = (a.kind === 'arc' ? 4 : 6) + 2, reach = a.kind === 'arc' ? 0 : a.reach;
    if (x >= a.x + half || x + 10 <= a.x - half) return 0;
    const y0 = a.kind === 'arc' || a.from === 'ceiling' ? a.top : a.bottom - reach, y1 = a.kind === 'arc' || a.from === 'floor' ? a.bottom : a.top + reach;
    return y < y1 && y + h > y0 ? (a.kind === 'arc' ? 4 : 3) : 0;
  }
  if (z.shell) {
    const s = z.shell;
    return Math.abs(i - s.t) <= 1 && Math.abs(x + 5 - s.x) < s.radius + 6 && y + h > s.y - 34 ? s.damage : 0;
  }
  if (z.conduit) {
    const c = z.conduit, fuse = c.state === 'fuse' ? 48 - c.t : 48;
    return Math.abs(i - fuse) <= 2 && Math.abs(x + 5 - c.x) < 46 ? 4 : 0;
  }
  if (z.drip) {
    const p = z.drip, T = i, yy = p.y + (p.vy || 0) * T + 0.05 * T * T, xx = p.x + (p.vx || 0) * T;
    return xx > x - 4 && xx < x + 14 && yy > y - 4 && yy < y + h + 4 ? 2 : 0;
  }
  if (z.hits) return z.hits(i, x, y, h) ? z.damage : 0;
  if (z.box) { const b = z.box(i); return b && x < b.x + b.w && x + 10 > b.x && y < b.y + b.h && y + h > b.y ? z.damage : 0; }
  return 0;
}
