// Getting about in an area: how whoever is on screen moves (a copy of what
// player.js does, as a player comes to know it by feel), and the way from
// anywhere to a goal worked out with it.
const TILE = 16;
const AIR_ACCEL = 0.12, AIR_FRICTION = 0.03, GRAVITY = 0.38, MAX_FALL = 7, JUMP_CUT = -2.2;
const HOVER_SPEED = 2.2, HOVER_ACCEL = 0.11, HOVER_DRAG = 0.07;
const approach = (v, to, step) => (v < to ? Math.min(to, v + step) : Math.max(to, v - step));

// A level's tiles as they are now, quick to ask about. The same questions as
// the level answers itself, and the same answers, but only for what has been on
// the screen (`seen`, a flag to a tile): the rest is open air with nothing known of it.
export class Grid {
  constructor(level, seen) {
    this.seen = seen;
    const W = this.width = level.width, H = this.height = level.height;
    this.pixelWidth = W * TILE; this.pixelHeight = H * TILE;
    this.X0 = 2; this.S = W + 4; this.R = H + 8; // a border: two tiles either side, four above and below
    this.solid = new Uint8Array(this.S * this.R); this.shot = new Uint8Array(this.S * this.R); this.one = new Uint8Array(this.S * this.R);
    for (let y = -4; y < H + 4; y++) for (let x = -2; x < W + 2; x++) {
      const k = (y + 4) * this.S + x + 2;
      if (x >= 0 && x < W && y >= 0 && y < H && !seen[y * W + x]) continue;
      this.solid[k] = level.solidAt(x, y) ? 1 : 0;
      this.shot[k] = level.solidAt(x, y, true) ? 1 : 0;
      this.one[k] = level.oneWayAt(x, y) ? 1 : 0;
    }
  }
  k(x, y) { return (y < -4 ? 0 : y > this.height + 3 ? this.height + 7 : y + 4) * this.S + (x < -2 ? 0 : x > this.width + 1 ? this.width + 3 : x + 2); }
  solidAt(x, y, shot = false) { return (shot ? this.shot : this.solid)[this.k(x, y)] === 1; }
  oneWayAt(x, y) { return this.one[this.k(x, y)] === 1; }
  landsOnGrate(x, w, from, to) {
    const ty = Math.floor((Math.ceil(to) - 1) / TILE);
    if (from > ty * TILE + 0.01) return -1;
    const x1 = Math.floor((Math.ceil(x + w) - 1) / TILE);
    for (let tx = Math.floor(x / TILE); tx <= x1; tx++) if (this.oneWayAt(tx, ty)) return ty;
    return -1;
  }
  standsOnGrate(x, w, feet) {
    const ty = Math.round(feet / TILE);
    if (Math.abs(feet - ty * TILE) > 0.5) return false;
    const x1 = Math.floor((Math.ceil(x + w) - 1) / TILE);
    let grate = false;
    for (let tx = Math.floor(x / TILE); tx <= x1; tx++) { if (this.solidAt(tx, ty)) return false; if (this.oneWayAt(tx, ty)) grate = true; }
    return grate;
  }
  rectHitsSolid(x, y, w, h) {
    const x1 = Math.floor((Math.ceil(x + w) - 1) / TILE), y1 = Math.floor((Math.ceil(y + h) - 1) / TILE);
    for (let ty = Math.floor(y / TILE); ty <= y1; ty++) for (let tx = Math.floor(x / TILE); tx <= x1; tx++) if (this.solidAt(tx, ty)) return true;
    return false;
  }
}

// How somebody moves: enough of them for `stepFoot`.
export function moverOf(player) {
  const c = player.character;
  return {
    walk: c.walkSpeed * player.speedUp, accel: c.walkAccel, friction: c.walkFriction, turn: c.turnDecel, air: c.airAccel ?? AIR_ACCEL,
    jump: player.jumpVelocity, hover: HOVER_SPEED * player.speedUp, key: `${c.walkSpeed * player.speedUp}/${player.jumpVelocity}`,
  };
}

// A body to try things out on. `hold`: jump is being held on the way up.
export function bodyOf(player) {
  return {
    x: player.x, y: player.y, vx: player.vx, vy: player.vy, w: player.w, h: player.h,
    ground: player.onGround, coyote: player.coyote, dropping: player.dropping || 0, dead: false,
  };
}

function hitsX(b, level) {
  const top = Math.floor(b.y / TILE), bottom = Math.floor((Math.ceil(b.y + b.h) - 1) / TILE);
  if (b.vx > 0) {
    const tx = Math.floor((Math.ceil(b.x + b.w) - 1) / TILE);
    for (let ty = top; ty <= bottom; ty++) if (level.solidAt(tx, ty)) { b.x = tx * TILE - b.w; b.vx = 0; return; }
  } else if (b.vx < 0) {
    const tx = Math.floor(b.x / TILE);
    for (let ty = top; ty <= bottom; ty++) if (level.solidAt(tx, ty)) { b.x = (tx + 1) * TILE; b.vx = 0; return; }
  }
}
function hitsY(b, level) {
  b.ground = false;
  const left = Math.floor(b.x / TILE), right = Math.floor((Math.ceil(b.x + b.w) - 1) / TILE);
  if (b.vy > 0) {
    const ty = Math.floor((Math.ceil(b.y + b.h) - 1) / TILE);
    for (let tx = left; tx <= right; tx++) if (level.solidAt(tx, ty)) { b.y = ty * TILE - b.h; b.vy = 0; b.ground = true; return; }
    const grate = b.dropping > 0 ? -1 : level.landsOnGrate(b.x, b.w, b.y + b.h - b.vy, b.y + b.h);
    if (grate >= 0) { b.y = grate * TILE - b.h; b.vy = 0; b.ground = true; }
  } else if (b.vy < 0) {
    const ty = Math.floor(b.y / TILE);
    for (let tx = left; tx <= right; tx++) if (level.solidAt(tx, ty)) { b.y = (ty + 1) * TILE; b.vy = 0; return; }
  }
}

// One tick on foot. `dir` -1, 0 or 1; `jump`: pressed this tick; `hold`: held.
export function stepFoot(b, m, level, dir, jump, hold, drop = false) {
  if (dir) {
    const turning = b.vx !== 0 && Math.sign(b.vx) !== dir;
    b.vx = approach(b.vx, dir * m.walk, !b.ground ? m.air : turning ? m.turn : m.accel);
  } else b.vx = approach(b.vx, 0, b.ground ? m.friction : AIR_FRICTION);
  if (drop && b.ground && level.standsOnGrate(b.x, b.w, b.y + b.h)) { b.dropping = 12; b.ground = false; b.coyote = 0; jump = false; }
  if (b.dropping > 0) b.dropping--;
  b.coyote = b.ground ? 6 : Math.max(0, b.coyote - 1);
  if (jump && b.coyote > 0) { b.vy = m.jump; b.coyote = 0; }
  if (!hold && b.vy < JUMP_CUT) b.vy = JUMP_CUT;
  b.vy = Math.min(MAX_FALL, b.vy + GRAVITY);
  b.x += b.vx;
  hitsX(b, level);
  b.y += b.vy;
  hitsY(b, level);
  if (b.y > level.pixelHeight + 8) b.dead = true;
}

export function stepHover(b, m, level, dx, dy) {
  if (dx && dy) { dx *= Math.SQRT1_2; dy *= Math.SQRT1_2; }
  b.vx = approach(b.vx, dx * m.hover, dx ? HOVER_ACCEL : HOVER_DRAG);
  b.vy = approach(b.vy, dy * m.hover, dy ? HOVER_ACCEL : HOVER_DRAG);
  b.x += b.vx;
  hitsX(b, level);
  b.y += b.vy;
  hitsY(b, level);
  b.ground = false;
  const max = level.pixelHeight - b.h;
  if (b.y < 0) { b.y = 0; b.vy = 0; }
  if (b.y > max) { b.y = max; b.vy = 0; }
}

// The ways of moving tried from every place somebody can stand: [direction,
// ticks into it that jump goes down (-1: never), ticks it is held, ticks
// before the direction applies, dropping through a grating, starting at a run,
// ticks after which the direction is let go].
const MOVES = [];
for (const d of [-1, 1]) {
  MOVES.push({ d, jump: -1 });
  for (const hold of [2, 7, 13, 40]) for (const run of [0, 1]) MOVES.push({ d, jump: 0, hold, run });
  MOVES.push({ d, jump: 0, hold: 40, late: 10 }, { d, jump: 0, hold: 40, late: 16 }, { d, jump: 0, hold: 40, run: 1, stop: 14 }, { d, jump: 0, hold: 40, run: 1, stop: 22 }, { d, jump: 0, hold: 40, run: 1, edge: 1 }, { d, jump: 0, hold: 13, run: 1, edge: 1 });
}
MOVES.push({ d: 0, jump: 0, hold: 40 }, { d: 0, jump: -1, drop: true });

// Every place to stand in a level, and what each move from it comes to, for
// one way of moving. Then how far each place is from a goal, in ticks.
export class Ways {
  // `before`: the same from when less had been seen, `fresh` a rectangle of
  // tiles, [x0, x1], outside which nothing has changed since.
  constructor(level, mover, before = null, fresh = null) {
    this.level = level;
    this.W = level.width;
    this.H = level.height;
    this.m = mover;
    this.edges = new Map(); // place -> [place, ticks][]
    this.back = new Map();
    this.can = new Uint8Array(this.W * (this.H + 1));
    for (let ty = 0; ty <= this.H; ty++) for (let tx = 0; tx < this.W; tx++) this.can[ty * this.W + tx] = this.fits(tx, ty) ? 1 : 0;
    for (let ty = 0; ty <= this.H; ty++) for (let tx = 0; tx < this.W; tx++) {
      if (!this.stands(tx, ty)) continue;
      const k = this.key(tx, ty), old = before && (tx < fresh[0] - 11 || tx > fresh[1] + 11) && before.edges.get(k);
      if (old) this.join(k, old); else this.explore(tx, ty);
    }
  }
  join(from, list) {
    this.edges.set(from, list);
    for (const [to, cost] of list) { if (!this.back.has(to)) this.back.set(to, []); this.back.get(to).push([from, cost]); }
  }
  key(tx, ty) { return ty * this.W + tx; }

  // Whether somebody can stand in the middle of column tx with their feet at the top of row ty.
  stands(tx, ty) { return tx >= 0 && tx < this.W && ty >= 0 && ty <= this.H && this.can[ty * this.W + tx] === 1; }
  fits(tx, ty) {
    const l = this.level;
    if (tx < 0 || tx >= this.W) return false;
    if (!(l.solidAt(tx, ty) || l.oneWayAt(tx, ty))) return false; // (nowhere not seen yet can be stood on)
    return !l.rectHitsSolid(tx * TILE + 3, ty * TILE - 28, 10, 28);
  }

  // The place a body is standing at: its middle's column, or whichever it is held up by.
  placeOf(b) {
    const ty = Math.round((b.y + b.h) / TILE), mid = Math.floor((b.x + b.w / 2) / TILE);
    if (this.stands(mid, ty)) return this.key(mid, ty);
    for (const tx of [Math.floor(b.x / TILE), Math.floor((Math.ceil(b.x + b.w) - 1) / TILE)]) if (this.stands(tx, ty)) return this.key(tx, ty);
    return -1;
  }

  explore(tx, ty) {
    const from = this.key(tx, ty), out = new Map(), l = this.level;
    for (const mv of MOVES) {
      const b = { x: tx * TILE + 3 + (mv.edge ? mv.d * 9 : 0), y: ty * TILE - 28, vx: mv.run ? mv.d * this.m.walk : 0, vy: 0, w: 10, h: 28, ground: true, coyote: 6, dropping: 0, dead: false };
      for (let t = 0; t < 110; t++) {
        const dir = t < (mv.late || 0) || (mv.stop && t >= mv.stop) ? 0 : mv.d;
        stepFoot(b, this.m, l, dir, mv.jump === t, mv.jump >= 0 && t <= mv.hold, mv.drop && t === 0);
        if (b.dead) break;
        if (!b.ground || (mv.jump >= 0 && t < 2)) continue;
        const at = this.placeOf(b);
        if (at === from) { if (mv.jump >= 0 && t > 4) break; continue; }
        if (at >= 0) { if (!(out.get(at) <= t + 1)) out.set(at, t + 1); break; }
      }
    }
    this.join(from, [...out]);
  }

  // Ticks from each place to the nearest place `isGoal` is true of: a Map.
  costs(isGoal, extra = null, offset = null) {
    const dist = new Map();
    // A bucket queue: the costs are small whole numbers. `offset` is what a goal costs to begin with.
    const buckets = [];
    for (const k of this.edges.keys()) {
      const tx = k % this.W, ty = Math.floor(k / this.W);
      if (!isGoal(tx, ty)) continue;
      const c = offset ? Math.round(offset(tx, ty)) : 0;
      dist.set(k, c);
      (buckets[c] ||= []).push(k);
    }
    for (let c = 0; c < buckets.length; c++) {
      for (const k of buckets[c] || []) {
        if (dist.get(k) !== c) continue;
        for (const [from, cost] of this.back.get(k) || []) {
          const n = c + cost + (extra ? extra(from, k) : 0);
          if (dist.has(from) && dist.get(from) <= n) continue;
          dist.set(from, n);
          (buckets[n] ||= []).push(from);
        }
      }
    }
    return dist;
  }
}

// The same for Jasper on his plate: every tile he fits in, over the open air.
export function airCosts(level, goals, speed) {
  const W = level.width, H = level.height, fits = (tx, ty) => tx >= 0 && tx < W && ty >= 0 && ty + 1 < H && !level.solidAt(tx, ty) && !level.solidAt(tx, ty + 1);
  const dist = new Float64Array(W * H).fill(Infinity);
  let front = [];
  for (const [tx, ty] of goals) for (const up of [0]) { const k = (ty - up) * W + tx; if (fits(tx, ty - up) && dist[k]) { dist[k] = 0; front.push(k); } }
  const cost = TILE / speed;
  while (front.length) {
    const next = [];
    for (const k of front) {
      const x = k % W, y = (k - x) / W;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = (y + dy) * W + x + dx;
        if (fits(x + dx, y + dy) && dist[n] > dist[k] + cost + 1e-6) { dist[n] = dist[k] + cost; next.push(n); }
      }
    }
    front = next;
  }
  return dist;
}
