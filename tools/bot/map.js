// Getting about on the maps: the way to a tile, round what is solid, through
// the gaps in the fire, and clear of the patrols that can be seen.
const TILE = 16;
const DIRS = [[0, -1, 'up'], [1, 0, 'right'], [0, 1, 'down'], [-1, 0, 'left']];

export class Driver {
  constructor() { this.key = ''; this.sight = new WeakMap(); }

  // What of a map has been on the screen: a flag to a tile, and how many.
  seen(map) {
    let s = this.sight.get(map);
    if (!s || s.height !== map.height) { const was = s; s = { flags: new Uint8Array(map.width * map.height), height: map.height, n: 0, at: '' }; if (was) { s.flags.set(was.flags.subarray(0, s.flags.length)); s.n = was.n; } this.sight.set(map, s); }
    return s;
  }
  look(map) {
    const s = this.seen(map), v = map.followCamera(256, 240), x0 = Math.max(0, Math.floor(v.x / TILE)), y0 = Math.max(0, Math.floor(v.y / TILE));
    if (s.at === `${x0},${y0},${map.lit ? map.lit.size : 0}`) return s;
    s.at = `${x0},${y0},${map.lit ? map.lit.size : 0}`;
    for (let y = y0; y < Math.min(map.height, y0 + 16); y++) for (let x = x0; x < Math.min(map.width, x0 + 17); x++) {
      const k = y * map.width + x;
      if (!s.flags[k] && (!map.spec.litAt || map.spec.litAt(map, x, y))) { s.flags[k] = 1; s.n++; }
    }
    return s;
  }
  // Solid, as far as anybody knows: what has not been seen may well be open.
  shut(map, x, y) {
    if (x < 0 || x >= map.width || y < 0 || y >= map.height) return true;
    return !!this.seen(map).flags[y * map.width + x] && map.solidAt(x, y);
  }

  // Tiles from everywhere to the goal, whatever moves about ignored.
  spread(map, goals) {
    const W = map.width, H = map.height, dist = new Int32Array(W * H).fill(-1), queue = [];
    for (const g of goals) { const k = g.y * W + g.x; dist[k] = 0; queue.push(k); }
    for (let i = 0; i < queue.length; i++) {
      const k = queue[i], x = k % W, y = (k - x) / W;
      for (const [dx, dy] of DIRS) {
        const nx = x + dx, ny = y + dy, n = ny * W + nx;
        if (nx < 0 || nx >= W || ny < 0 || ny >= H || dist[n] >= 0 || this.shut(map, nx, ny)) continue;
        if (this.avoid && this.avoid(nx, ny)) continue;
        dist[n] = dist[k] + 1;
        queue.push(n);
      }
    }
    return dist;
  }

  // Which way to hold to get to `goals` (tiles), or null to stay put.
  // `extra(x, y, ticks)` is anything else that is dangerous there then, in tiles' worth of trouble.
  steer(t, goals, extra = null) {
    const { map } = t, o = map.vehicle;
    if (o.moving && this.last) return this.last;
    const at = map.vehicleTile(), W = map.width, H = map.height;
    // The tiles seldom change: look every so often.
    if (!this.hash || this.hashOf !== map || map.tick - this.hashAt > 60 || map.tick < this.hashAt) { this.hash = this.solidHash(map); this.hashOf = map; this.hashAt = map.tick; }
    const key = `${map.spec === this.spec}${goals.map((g) => `${g.x},${g.y}`).join(' ')}${this.hash}/${this.look(map).n}`;
    if (key !== this.key) { this.key = key; this.spec = map.spec; this.dist = this.spread(map, goals); }
    const dist = this.dist;
    if (goals.some((g) => g.x === at.x && g.y === at.y)) return (this.last = null);
    const speed = (map.heap ? 1.1 : map.spec.speed * map.boost), step = Math.ceil(TILE / speed);
    // Getting no nearer for a while makes it bolder: patrols can keep turning up in step with it for ever.
    const left = dist[at.y * W + at.x], to = goals.map((g) => `${g.x},${g.y}`).join(' ');
    if (this.to !== to || this.on !== map || left < this.nearest) { if (this.to !== to || this.on !== map) this.nearest = Infinity; this.to = to; this.on = map; this.nearest = Math.min(this.nearest, left); this.nearedAt = map.tick; }
    const nerve = 1 / (1 + Math.max(0, map.tick - this.nearedAt - 500) / 500);
    // Patrols on the screen, run on round their loops.
    const steps = 34, view = map.followCamera(256, 240);
    const near = map.bikes.filter((b) => b.x > view.x - 16 && b.x < view.x + 272 && b.y > view.y - 16 && b.y < view.y + 256).map((b) => {
      const c = { ...b, route: [] }, path = [];
      for (let i = 0; i <= steps; i++) {
        path.push([Math.floor(c.x / TILE), Math.floor(c.y / TILE), c.dir]);
        if (b.state === 'patrol') for (let n = 0; n < step; n++) map.moveBike(c);
      }
      return { path, chasing: b.state === 'chase' };
    });
    const cone = map.spec.cone;
    const trouble = (x, y, i) => {
      let c = 0;
      for (const b of near) {
        const [bx, by, dir] = b.path[Math.min(i, steps)], dx = x - bx, dy = y - by, d = Math.max(Math.abs(dx), Math.abs(dy));
        if (d === 0) c += 60;
        else if (b.chasing) c += d < 4 ? (4 - d) * 3 : 0;
        else if (cone) {
          const [fx, fy] = DIRS[dir], ahead = dx * fx + dy * fy, aside = Math.abs(dx * fy) + Math.abs(dy * fx);
          if (ahead >= 0 && ahead <= cone.length + 1 && aside <= 2) c += 25;
          else if (d <= 1) c += 12;
        } else if (d <= 3) c += [0, 26, 22, 12][d];
      }
      if (extra) c += extra(x, y, i * step);
      return c * nerve;
    };
    const { flags } = this.seen(map);
    const burns = (x, y, from, to) => {
      if (!flags[y * W + x] || !map.burns(x, y)) return false;
      const now = map.tick;
      for (let u = Math.floor(from); u <= to; u += 2) { map.tick = now + u; const f = map.fireAt(x, y); if (f === 'flare') { map.tick = now; return true; } }
      map.tick = now;
      return false;
    };
    // The best way through the next few seconds, tile by tile and moment by moment.
    const R = steps + 2;
    let front = new Map([[at.y * W + at.x, { cost: 0, first: null }]]);
    let best = null;
    for (let i = 0; i < steps; i++) {
      const next = new Map(), known = new Map(); // a tile is come to from up to five sides: its trouble then is worked out once
      for (const [k, s] of front) {
        const x = k % W, y = (k - x) / W;
        for (const d of [null, ...DIRS]) {
          const nx = d ? x + d[0] : x, ny = d ? y + d[1] : y;
          if (d && (nx < 0 || nx >= W || ny < 0 || ny >= H || (flags[ny * W + nx] && map.solidAt(nx, ny)))) continue;
          const n = ny * W + nx;
          if (dist[n] < 0) continue;
          const t0 = i * step, t1 = t0 + step + 1;
          if (burns(x, y, t0, d ? t0 + step / 2 + 1 : t1 + 2) || (d && burns(nx, ny, t0 + step / 2 - 1, t1 + 2))) continue;
          let there = known.get(n);
          if (there === undefined) known.set(n, there = trouble(nx, ny, i + 1));
          const cost = s.cost + 1 + there, old = next.get(n);
          if (old && old.cost <= cost) continue;
          const ns = { cost, first: s.first || (d ? d[2] : 'wait') };
          if (dist[n] === 0) { if (!best || cost < best.score) best = { score: cost, first: ns.first }; continue; }
          next.set(n, ns);
        }
      }
      front = next;
      if (front.size > 420) { // keep the most promising
        front = new Map([...front].sort((a, b) => a[1].cost + dist[a[0]] - b[1].cost - dist[b[0]]).slice(0, 260));
      }
    }
    for (const [k, s] of front) { const score = s.cost + dist[k] * 1.02; if (!best || score < best.score) best = { score, first: s.first }; }
    void R; void H;
    this.last = best && best.first !== 'wait' ? best.first : null;
    return this.last;
  }
  solidHash(map) { let h = 0; for (let i = 0; i < map.tiles.length; i++) h = (h * 31 + map.tiles[i]) | 0; return h; }
}
