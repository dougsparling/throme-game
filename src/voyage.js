// The voyage up to Soltaris, and away from it: three short cutscenes, drawn
// in code like the ending's (ending.js). None takes any input but the skip (main.js).
//
//   surface   Throme from the ship as it climbs: the burning map under its
//             red wash, the Village in the middle, falling away. The view
//             pulls out until the whole width of the map fills the screen,
//             with smoke streaming past on the way up, and goes dark.
//   approach  A long moment of black (time passing: a day aboard), then
//             stars, and the ship from behind, small, heading for a point
//             in the middle of them. The point is a black sphere, and it
//             grows until it fills the screen: Soltaris, with almost
//             nothing to see on it, a faint grid of seams where the
//             starlight catches it and here and there a dim light deep
//             in a gap.
//   depart    The way back, once whoever is staying has stayed: the sphere
//             filling the screen and falling away, and the ship coming out
//             of it toward the viewer and down past the bottom.
//
// Doug's brief (2026-12-21): the fade in on the burning surface slowly
// zooming out as the ship climbs, and the starfield with an obsidian sphere
// that appears and enlarges to fill the screen. How they look is invented.

import { VIEW_W, VIEW_H } from './view.js';

const TILE = 16;
const SECOND = 60;

// ---- timing, in ticks ----
export const VOYAGE = {
  surface: { length: 11 * SECOND, fadeIn: 50, zoom: 9 * SECOND, dark: 7.5 * SECOND, redraw: 8 },
  approach: { length: 14 * SECOND, black: 1.8 * SECOND, stars: 2.6 * SECOND, appears: 3.5 * SECOND, full: 12.6 * SECOND, fullRadius: 190 },
  depart: { length: 8 * SECOND, fadeIn: 40, ship: 0.8 * SECOND, gone: 6.5 * SECOND, dark: 6.8 * SECOND, from: 190, to: 46 },
};
const SMOKE = 26;           // wisps of smoke on screen at once, on the way up through it

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (p) => p * p * (3 - 2 * p);

// A random number generator of its own, so the cutscenes are the same every
// time and take nothing from Math.random.
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A filled circle with hard edges: one run of pixels a row.
function disc(ctx, cx, cy, r, colour) {
  ctx.fillStyle = colour;
  const top = Math.max(-r, -cy - 1), bottom = Math.min(r, VIEW_H - cy + 1);
  for (let y = Math.ceil(top); y <= bottom; y++) {
    const half = Math.floor(Math.sqrt(Math.max(0, r * r - y * y)));
    const x0 = Math.max(0, Math.round(cx) - half), x1 = Math.min(VIEW_W, Math.round(cx) + half + 1);
    if (x1 > x0) ctx.fillRect(x0, Math.round(cy) + y, x1 - x0, 1);
  }
}

function black(ctx, a) {
  if (a <= 0) return;
  ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(1, Math.ceil(a * 6) / 6)})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

export class Voyage {
  // `map` is Throme's map (overworld.js), `tiles` its tileset, `ship` the
  // Returner ship seen from above, nose up.
  constructor({ map, tiles, ship }) {
    this.map = map;
    this.tiles = tiles;
    this.ship = ship;
    this.kind = null;
    this.t = 0;
  }

  // Start one of them. `from` is the tile the ship left Throme from (the surface).
  start(kind, from = null) {
    this.kind = kind;
    this.t = 0;
    const rand = makeRng(kind === 'surface' ? 312 : 4096);
    if (kind === 'surface') {
      const m = this.map;
      this.from = from ? { x: from.x * TILE + TILE / 2, y: from.y * TILE + TILE / 2 } : { x: m.width * TILE / 2, y: m.height * TILE / 2 };
      this.ground = document.createElement('canvas');
      this.ground.width = m.width * TILE;
      this.ground.height = m.height * TILE;
      this.drawn = -Infinity;
      this.smoke = Array.from({ length: SMOKE }, (_, i) => this.wisp(rand, i / SMOKE));
      this.rand = rand;
    } else {
      // Stars all round, drifting outward as the ship closes on the middle.
      this.stars = Array.from({ length: 150 }, () => ({ a: rand() * Math.PI * 2, d: 4 + Math.sqrt(rand()) * 186, bright: rand() }));
      // The lights deep in gaps in the shell, by latitude and longitude.
      this.gaps = Array.from({ length: 9 }, () => ({ lat: (rand() - 0.5) * 2.6, lon: rand() * Math.PI * 2, phase: rand() * 6 }));
      this.rand = rand;
    }
  }

  get length() { return VOYAGE[this.kind].length; }
  get finished() { return this.t >= this.length; }
  // What plays under it: the burning map's theme over Throme, and the crystal theme out in the dark.
  // The crystal theme, as Throme falls away and on into the dark, until
  // Soltaris is in sight: then its own theme comes up (main.js plays it).
  // Leaving, Soltaris's theme plays on.
  get music() { return this.kind === 'depart' || this.kind === 'approach' && this.t >= VOYAGE.approach.appears ? 'soltaris' : 'title'; }

  update() {
    this.t++;
    if (this.kind === 'surface') {
      for (const w of this.smoke) {
        w.d *= 1.018 + w.d * 0.00004;
        w.r += 0.05 + w.d * 0.004;
        if (w.d > 200) Object.assign(w, this.wisp(this.rand, 0));
      }
    } else if (this.kind === 'depart') {
      for (const s of this.stars) {
        s.d *= 0.997; // drawing in, as it falls away behind
        if (s.d < 20) { s.d = 150 + this.rand() * 40; s.a = this.rand() * Math.PI * 2; }
      }
    } else if (this.t > VOYAGE.approach.black) {
      for (const s of this.stars) {
        s.d *= 1.003;
        if (s.d > 190) { s.d = 4 + Math.sqrt(this.rand()) * 120; s.a = this.rand() * Math.PI * 2; } // gone off the edge: another, anywhere
      }
    }
  }

  // A wisp of smoke, starting `age` of the way out from the middle.
  wisp(rand, age) {
    return { a: rand() * Math.PI * 2, d: 6 + age * 150, r: 6 + rand() * 6 + age * 20, shade: Math.floor(rand() * 3), ember: rand() < 0.2 };
  }

  draw(ctx) {
    if (this.kind === 'surface') this.drawSurface(ctx);
    else if (this.kind === 'depart') this.drawDepart(ctx);
    else this.drawApproach(ctx);
  }

  // ---- the surface ----

  // The whole map drawn once into a canvas of its own, its fires as the map
  // would show them, and again every few ticks so that they flicker.
  paintGround() {
    const m = this.map, g = this.ground.getContext('2d');
    const keep = m.tick;
    m.tick = keep + this.t; // the fires go on burning as the map's own clock would have them
    g.fillStyle = '#020504';
    g.fillRect(0, 0, this.ground.width, this.ground.height);
    for (let ty = 0; ty < m.height; ty++) {
      for (let tx = 0; tx < m.width; tx++) {
        let id = m.get(tx, ty);
        if (m.spec.animate) id = m.spec.animate(m, tx, ty, id);
        if (id) g.drawImage(this.tiles, (id - 1) * TILE, 0, TILE, TILE, tx * TILE, ty * TILE, TILE, TILE);
      }
    }
    // The red wash the burning map is drawn under.
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = '#ff8c6c';
    g.fillRect(0, 0, this.ground.width, this.ground.height);
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = 'rgba(150, 30, 8, 0.2)';
    g.fillRect(0, 0, this.ground.width, this.ground.height);
    m.tick = keep;
    this.drawn = this.t;
  }

  drawSurface(ctx) {
    const S = VOYAGE.surface, t = this.t;
    if (t - this.drawn >= S.redraw) this.paintGround();
    const mapW = this.ground.width, mapH = this.ground.height;
    // From the map at its own size down to its whole width across the screen.
    const p = smooth(clamp(t / S.zoom, 0, 1));
    const least = VIEW_W / mapW, scale = Math.exp(Math.log(least) * p);
    const halfW = VIEW_W / 2 / scale, halfH = VIEW_H / 2 / scale;
    const cx = clamp(this.from.x + (mapW / 2 - this.from.x) * p, halfW, mapW - halfW);
    const cy = clamp(this.from.y, halfH, mapH - halfH);
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.save();
    ctx.imageSmoothingEnabled = scale < 0.9; // far off, it blurs; close in, it is the map's own pixels
    ctx.drawImage(this.ground, cx - halfW, cy - halfH, halfW * 2, halfH * 2, 0, 0, VIEW_W, VIEW_H);
    ctx.restore();
    // Smoke streaming past and away to the edges: the ship is climbing up through it.
    const thin = clamp(1 - (t - S.dark) / (S.length - S.dark), 0, 1);
    for (const w of this.smoke) {
      const x = VIEW_W / 2 + Math.cos(w.a) * w.d, y = VIEW_H / 2 + Math.sin(w.a) * w.d * 0.8;
      const a = clamp(w.d / 40, 0, 1) * clamp((200 - w.d) / 60, 0, 1) * 0.55 * thin;
      if (a <= 0.01) continue;
      // A puff: soft at the edge, thicker in the middle.
      const [r0, g0, b0] = [[74, 42, 34], [90, 54, 42], [58, 32, 26]][w.shade];
      for (const [k, part] of [[1, 0.35], [0.7, 0.3], [0.4, 0.35]]) {
        disc(ctx, x, y, Math.round(w.r * k), `rgba(${r0}, ${g0}, ${b0}, ${(a * part).toFixed(3)})`);
      }
      if (w.ember && Math.floor(t / 4 + w.a * 10) % 3) {
        ctx.fillStyle = '#ff8a3a';
        ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
      }
    }
    // Out of the air: the edges darken first, then all of it.
    const edge = clamp((t - S.zoom * 0.5) / S.zoom, 0, 0.5);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = `rgba(0, 0, 0, ${(edge * (6 - i) / 6).toFixed(3)})`;
      ctx.fillRect(0, i * 6, VIEW_W, 6);
      ctx.fillRect(0, VIEW_H - (i + 1) * 6, VIEW_W, 6);
    }
    black(ctx, Math.max(1 - t / S.fadeIn, (t - S.dark) / (S.length - S.dark - 20)));
  }

  // ---- the approach ----

  drawApproach(ctx) {
    const A = VOYAGE.approach, t = this.t;
    ctx.fillStyle = '#01010a';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    if (t < A.black) return; // a day goes by
    const cx = VIEW_W / 2, cy = VIEW_H / 2 - 8;
    const lit = clamp((t - A.black) / (A.stars - A.black), 0, 1);
    this.drawStars(ctx, cx, cy, lit);
    // Soltaris: a point, then a ball, growing faster as the ship closes in.
    const k = Math.log(A.fullRadius) / (A.full - A.appears);
    const r = t < A.appears ? 0 : Math.min(400, Math.exp(k * (t - A.appears)) - 0.5);
    if (r > 0) this.drawSphere(ctx, cx, cy, r, t);
    // The ship, from behind and above, heading in, smaller as it goes.
    const along = clamp((t - A.stars) / (A.full - A.stars), 0, 1);
    if (along < 0.92) {
      this.drawShip(ctx, cx, VIEW_H - 40 - along * 70, 2 - along * 1.6);
    }
  }

  // ---- the departure ----

  drawDepart(ctx) {
    const D = VOYAGE.depart, t = this.t;
    const cx = VIEW_W / 2, cy = VIEW_H / 2 - 8;
    ctx.fillStyle = '#01010a';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    this.drawStars(ctx, cx, cy, 1);
    this.drawSphere(ctx, cx, cy, D.from * Math.exp(Math.log(D.to / D.from) * smooth(clamp(t / D.length, 0, 1))), t);
    // The ship, coming this way, bigger as it comes, until it is past.
    const along = clamp((t - D.ship) / (D.gone - D.ship), 0, 1);
    if (along > 0 && along < 1) this.drawShip(ctx, cx, cy + along * along * (VIEW_H - cy + 40), 0.3 + along * along * 2.7, Math.PI);
    black(ctx, Math.max(1 - t / D.fadeIn, (t - D.dark) / (D.length - D.dark - 10)));
  }

  drawStars(ctx, cx, cy, lit) {
    for (const s of this.stars) {
      const x = Math.round(cx + Math.cos(s.a) * s.d), y = Math.round(cy + Math.sin(s.a) * s.d * 0.9);
      if (lit < 1 && s.bright > lit) continue;
      ctx.fillStyle = s.bright > 0.85 ? '#ffffff' : s.bright > 0.5 ? '#8a98b8' : '#3a4468';
      ctx.fillRect(x, y, s.d > 120 && s.bright > 0.7 ? 2 : 1, 1);
    }
  }

  // The ship and the light of its engines, `turn` from nose up.
  drawShip(ctx, x, y, size, turn = 0) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(turn);
    ctx.scale(size, size);
    ctx.fillStyle = Math.floor(this.t / 3) % 2 ? '#ffe27a' : '#ffb040';
    ctx.fillRect(-4, 6, 2, 3);
    ctx.fillRect(2, 6, 2, 3);
    ctx.drawImage(this.ship, -8, -8);
    ctx.restore();
  }

  // A black ball with almost nothing on it: a lit edge where the starlight
  // catches it, a faint grid of seams on that side once it is big enough to
  // show them, and a few dim lights deep in gaps, turning slowly with it.
  drawSphere(ctx, cx, cy, r, t) {
    disc(ctx, cx, cy, Math.max(1, Math.round(r)), '#08070d');
    if (r < 3) return;
    disc(ctx, cx - r * 0.18, cy - r * 0.2, Math.round(r * 0.78), '#0c0b14');
    const turn = t * 0.0016, tilt = -0.4, st = Math.sin(tilt), ct = Math.cos(tilt);
    // Where a point of the shell is on the screen, and how much it faces the starlight; null if round the back.
    const at = (lat, lon) => {
      const x = Math.cos(lat) * Math.sin(lon + turn), y = Math.sin(lat), z = Math.cos(lat) * Math.cos(lon + turn);
      const y2 = y * ct - z * st, z2 = y * st + z * ct;
      if (z2 <= 0.05) return null;
      return { x: cx + x * r, y: cy - y2 * r, light: -x * 0.6 + y2 * 0.6 + z2 * 0.4 };
    };
    if (r > 18) {
      const steps = Math.ceil(r * 2.2);
      ctx.fillStyle = '#17162a';
      for (let m = 0; m < 16; m++) {
        const lon = (m / 16) * Math.PI * 2;
        for (let i = 0; i <= steps; i++) {
          const p = at(-Math.PI / 2 + (i / steps) * Math.PI, lon);
          if (p && p.light > 0.55) ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
        }
      }
      for (let l = 1; l < 8; l++) {
        const lat = -Math.PI / 2 + (l / 8) * Math.PI;
        for (let i = 0; i < steps * 2; i++) {
          const p = at(lat, (i / (steps * 2)) * Math.PI * 2);
          if (p && p.light > 0.55) ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
        }
      }
    }
    for (const g of this.gaps) {
      const p = at(g.lat, g.lon);
      if (!p) continue;
      const glow = Math.sin(t / 40 + g.phase) * 0.5 + 0.5;
      ctx.fillStyle = glow > 0.6 ? '#9a4a14' : '#4a1a08';
      const s = r > 120 ? 2 : 1;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), s, s);
    }
    // The rim: brightest toward the upper left.
    const around = Math.ceil(r * 6);
    for (let i = 0; i < around; i++) {
      const a = (i / around) * Math.PI * 2, face = -Math.cos(a) * 0.6 - Math.sin(a) * 0.8;
      if (face < -0.2) continue;
      ctx.fillStyle = face > 0.6 ? '#3a3856' : face > 0.2 ? '#24223a' : '#14131f';
      ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1);
    }
  }
}
