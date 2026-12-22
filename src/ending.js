// The ending: a cutscene in three parts, drawn in code like the title's logo.
//
//   star   The Nightstar from outside: the sun inside a shell of obsidian
//          scaffolding, turning slowly, with dim light showing through the
//          gaps. Glowing cracks spread over it, and it blows apart.
//   map    A slow sweep across Throme's map. The flashfires gutter and go
//          out (it was the Nightstar's power transmission that lit them:
//          world-ideas.txt), and daylight comes in across the ground in
//          patches until it covers everything.
//   hill   Everyone who got away, in the party or not, on a hilltop, under the
//          sun, with pieces of the shell coming down as meteors and
//          burning up in the sky: none reaches the ground. After six
//          seconds the epilogue (text.js, ENDING) crawls up the sky to
//          the left of the sun, and stops on its last line.
//
// Each part ends in white and the next comes out of it. The music is the
// `ending` theme (music.js), written at 60 beats a minute so that a beat is
// a second here: the Nightstar blows at beat 20, the light reaches the map
// at beat 32, where the tune turns to the major, and the hill is beat 52.
//
// Doug's brief (2026-11-15). The Nightstar as a shell round the sun, and
// flashfires as its doing, are from the campaign's world notes; how any of
// it looks is invented. It comes after Genesis is beaten (main.js, "who
// stays"), and can be played from the dev panel. Whoever stayed behind is
// not on the hill, and if nobody else was left the hill is empty.

import { VIEW_W, VIEW_H } from './view.js';
import { O } from './overworld.js';
import { sfx } from './sfx.js';
import { drawText, wrapText } from './font.js';
import { ENDING } from './text.js';

const TILE = 16;
const SECOND = 60;
export const ENDING_PARTS = ['star', 'map', 'hill'];

// ---- timing, in ticks ----
const STAR_CRACKS = 10 * SECOND;  // the first crack
const STAR_BLOWS = 20 * SECOND;
const STAR_WHITE = 150;           // ticks after it blows that the white starts to rise
const STAR_LENGTH = 24 * SECOND;
const MAP_FIRES_STOP = 3.5 * SECOND; // the first fire to go out, and
const MAP_FIRES_SPREAD = 2.5 * SECOND; // how long after that the last one does
const MAP_LIGHT = 8 * SECOND;     // the first patch of daylight
const MAP_LIT = 24 * SECOND;      // all of it lit
const MAP_WHITE = 25.5 * SECOND;
const MAP_LENGTH = 28 * SECOND;
const EPILOGUE_AFTER = 6 * SECOND; // on the hill, before the epilogue starts up
const EPILOGUE_TICKS = 8;         // ticks it takes to climb a pixel: a line in a little over a second
const CRAWL_TOP = 6, CRAWL_BOTTOM = 114, CRAWL_LINE = 8; // the strip of sky the epilogue climbs, and its line spacing
const FROM_WHITE = 80;            // ticks a part takes to come out of the white before it

// ---- small helpers ----
const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// A random number generator of its own, so the ending is the same every
// time and takes nothing from Math.random.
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

// A number from 0 to 1 for a pair of whole numbers, the same every time.
function hash(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Smooth noise, 0 to 1: `hash` on a grid of `size` pixels, blended between.
function noise(x, y, size) {
  const gx = Math.floor(x / size), gy = Math.floor(y / size);
  const fx = x / size - gx, fy = y / size - gy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash(gx, gy), b = hash(gx + 1, gy), c = hash(gx, gy + 1), d = hash(gx + 1, gy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

// A filled circle with hard edges: one run of pixels a row.
function disc(ctx, cx, cy, r, colour) {
  ctx.fillStyle = colour;
  for (let y = -r; y <= r; y++) {
    const half = Math.floor(Math.sqrt(r * r - y * y));
    ctx.fillRect(Math.round(cx) - half, Math.round(cy) + y, half * 2 + 1, 1);
  }
}

// White over everything, in steps: `a` is 0 (none) to 1 (all white).
function white(ctx, a) {
  const step = Math.round(clamp(a, 0, 1) * 6) / 6;
  if (step <= 0) return;
  ctx.fillStyle = `rgba(255, 252, 236, ${step})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// ---- part one: the Nightstar ------------------------------------------------
//
// The shell is a texture wrapped on a ball. The texture (TEX_W by TEX_H,
// longitude by latitude) says what each spot of the shell is: an obsidian
// panel, a strut, a brace across a panel, or a gap the sun shows through.
// A second texture holds the cracks: for each spot, when in the cracking
// (0 to 1) it lights, and whether it is the crack itself or the glow round
// it. Every pixel of the ball knows which spot of the texture it shows,
// before turning; turning is only sliding that along.

const BALL_R = 76, BALL_X = 128, BALL_Y = 116;
const TEX_W = 384, TEX_H = 192;
const PANEL = 16;                 // texels to a panel, both ways
const TURN = 0.055;               // texels a tick: a full turn takes about two minutes
const TILT_Z = 0.35, TILT_X = -0.3;
const STAR_REDRAW = 2;            // ticks between redrawing the ball

const OBSIDIAN = 0, STRUT = 3, BRACE = 4, GAP = 5, THIN = 6; // 0 to 2 are three tones of obsidian
const CRACK = 0, GLOW = 1, HALO = 2;

const SHADE = [0.4, 0.65, 0.9, 1.2]; // from the edge of the ball to the middle
const SURFACE = [rgb('#0a0a12'), rgb('#100f1a'), rgb('#171522'), rgb('#33334a'), rgb('#22222f')];
const GAP_LIGHT = [rgb('#3a1408'), rgb('#6a2a0c'), rgb('#9a4a14'), rgb('#c87a2a'), rgb('#f0b050'), rgb('#fff0b0')];
const CRACK_LIGHT = [rgb('#fff4c0'), rgb('#ff9a30'), rgb('#c84a14')];

function bakeShell() {
  const rand = makeRng(2008);
  const kind = new Uint8Array(TEX_W * TEX_H);
  const flicker = new Uint8Array(TEX_W * TEX_H); // each gap's own place in the flicker
  for (let v = 0; v < TEX_H; v++) {
    const row = Math.floor(v / PANEL);
    const offset = row % 2 ? PANEL / 2 : 0; // every other row is shifted half a panel, like brickwork
    for (let u = 0; u < TEX_W; u++) {
      const uu = (u + offset) % TEX_W;
      const col = Math.floor(uu / PANEL), fu = uu % PANEL, fv = v % PANEL;
      const h = hash(col, row);
      let k;
      // A gap is a hole in a panel, not the whole of it: the middle, or one half.
      const inset = h < 0.03 ? fu > 4 && fu < 13 && fv > 4 && fv < 13 : fu > 3 && fu < 14 && fv > 3 && fv < 14 && (hash(col, row + 31) < 0.5 ? fu + fv < 17 : fu > fv);
      if (fu < 1 || fv < 1) k = STRUT;
      else if (h < 0.1 && inset) k = GAP;
      else if (h < 0.2 && inset) k = THIN;
      else if (hash(col + 99, row) < 0.5 && (Math.abs(fu - fv) < 1 || Math.abs(fu - (PANEL - fv)) < 1)) k = BRACE;
      else k = OBSIDIAN + Math.floor(hash(col, row + 99) * 3);
      kind[v * TEX_W + u] = k;
      flicker[v * TEX_W + u] = Math.floor(hash(col + 7, row + 7) * 255);
    }
  }

  // The cracks: each starts somewhere and wanders, forking as it goes.
  const when = new Float32Array(TEX_W * TEX_H).fill(9);
  const part = new Uint8Array(TEX_W * TEX_H);
  const stamp = (u, v, t) => {
    for (let dv = -3; dv <= 3; dv++) {
      for (let du = -3; du <= 3; du++) {
        const d = Math.hypot(du, dv);
        if (d > 3) continue;
        const y = Math.round(v) + dv;
        if (y < 0 || y >= TEX_H) continue;
        const x = (((Math.round(u) + du) % TEX_W) + TEX_W) % TEX_W;
        const p = d < 0.8 ? CRACK : d < 1.7 ? GLOW : HALO;
        const at = t + (p === CRACK ? 0 : p === GLOW ? 0.15 : 0.75); // the glow follows the crack, and widens only at the end
        if (at < when[y * TEX_W + x]) { when[y * TEX_W + x] = at; part[y * TEX_W + x] = p; }
      }
    }
  };
  const walk = (u, v, dir, t, dt, life, depth) => {
    while (life-- > 0) {
      stamp(u, v, t);
      // Mostly straight, with a sharp kink now and then: a fracture, not a river.
      dir += rand() < 0.08 ? (rand() - 0.5) * 1.8 : (rand() - 0.5) * 0.24;
      u += Math.cos(dir);
      v += Math.sin(dir) * 0.8;
      if (v < 8 || v > TEX_H - 8) return;
      t += dt;
      if (depth < 2 && rand() < 0.02) walk(u, v, dir + (rand() < 0.5 ? 1 : -1) * (0.6 + rand() * 0.6), t, dt, Math.floor(life * 0.6), depth + 1);
    }
  };
  const starts = []; // when each crack opens, for its sound
  const SEEDS = 8;
  for (let i = 0; i < SEEDS; i++) {
    const t = (i / SEEDS) * 0.7;
    // Spread round the shell, so that some are always in sight. The first is
    // placed to open on the near side.
    const u = i === 0 ? TEX_W * 0.56 : ((i * 5) % SEEDS + rand()) / SEEDS * TEX_W, v = i === 0 ? TEX_H * 0.45 : 34 + rand() * (TEX_H - 68);
    const life = 110 + Math.floor(rand() * 80);
    const arms = 2 + Math.floor(rand() * 2), first = rand() * Math.PI * 2;
    for (let a = 0; a < arms; a++) walk(u, v, first + (a / arms) * Math.PI * 2 + rand() * 0.5, t, 0.3 / life, life, 0);
    starts.push(t);
  }

  // Which texel each pixel of the ball shows, and how it is lit.
  const size = BALL_R * 2 + 2;
  const pixels = [];
  const sz = Math.sin(TILT_Z), cz = Math.cos(TILT_Z), sx = Math.sin(TILT_X), cx = Math.cos(TILT_X);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const x = (px - BALL_R - 0.5) / BALL_R, y = (py - BALL_R - 0.5) / BALL_R;
      const rr = x * x + y * y;
      if (rr >= 1) continue;
      const z = Math.sqrt(1 - rr);
      const x1 = x * cz - y * sz, y1 = x * sz + y * cz;
      const y2 = y1 * cx - z * sx, z2 = y1 * sx + z * cx;
      const lon = Math.atan2(x1, z2), lat = Math.asin(clamp(y2, -1, 1));
      // Starlight from up and to the left puts a sheen on the obsidian there.
      const sheen = x * -0.5 + y * -0.6 + z * 0.62 > 0.9 ? 1 : 0;
      pixels.push({
        i: (py * size + px) * 4,
        u: (lon / (Math.PI * 2) + 0.5) * TEX_W,
        v: clamp(Math.floor((lat / Math.PI + 0.5) * TEX_H), 0, TEX_H - 1),
        shade: Math.min(3, (z > 0.8 ? 3 : z > 0.55 ? 2 : z > 0.3 ? 1 : 0) + sheen),
      });
    }
  }
  return { kind, flicker, when, part, starts, pixels, size };
}

// ---- part two: the map ------------------------------------------------------
//
// The map's tiles as daylight shows them, in three strengths: each is the
// starlit tile part of the way to a sunlit one, which takes its brightness
// from the tile and its colour from DAY.
const DAY = ['#33262a', '#57402f', '#7a5c3c', '#9c7c4e', '#ba9c64', '#d6ba7e', '#eedaa0', '#fff6cc'].map(rgb);
const LIGHT_STEPS = 3;
const LIGHT_CELL = 8;             // daylight comes in squares this size

function bakeDaylight(tiles) {
  const src = canvas(tiles.width, tiles.height);
  const sctx = src.getContext('2d');
  sctx.drawImage(tiles, 0, 0);
  const from = sctx.getImageData(0, 0, tiles.width, tiles.height);
  const out = [];
  for (let step = 1; step <= LIGHT_STEPS; step++) {
    const c = canvas(tiles.width, tiles.height);
    const cctx = c.getContext('2d');
    const to = cctx.createImageData(tiles.width, tiles.height);
    const mix = step / LIGHT_STEPS * 0.88; // the sunlit tile keeps a little of its own colour
    for (let i = 0; i < from.data.length; i += 4) {
      const r = from.data[i], g = from.data[i + 1], b = from.data[i + 2];
      const lum = clamp((0.3 * r + 0.59 * g + 0.11 * b) / 255 * 2.4 + 0.04, 0, 0.999);
      const day = DAY[Math.floor(lum * DAY.length)];
      to.data[i] = r + (day[0] - r) * mix;
      to.data[i + 1] = g + (day[1] - g) * mix;
      to.data[i + 2] = b + (day[2] - b) * mix;
      to.data[i + 3] = from.data[i + 3];
    }
    cctx.putImageData(to, 0, 0);
    out.push(c);
  }
  return out;
}

// ---- part three: the hill ---------------------------------------------------

const SUN_X = 178, SUN_Y = 76;
const HORIZON = 150;
const SKY = ['#1c1e4c', '#2e2c68', '#4c3c7c', '#7c4c82', '#b2627c', '#e08c6c', '#f4ba72', '#fce2a2'];
const SKY_BANDS = [0, 22, 44, 64, 84, 104, 122, 138, HORIZON];
const hillY = (x) => Math.round(198 - 36 * Math.exp(-(((x - 88) / 72) ** 2)));
const METEOR_TRAIL = ['#ffffff', '#fff4c0', '#ffd060', '#ff8a2a', '#b0607a'];

// Everything on the hill that does not move, drawn once: the sky, the far
// ground with its ruins, and the hill itself.
function bakeHill() {
  const rand = makeRng(1989);
  const sky = canvas(VIEW_W, VIEW_H);
  let c = sky.getContext('2d');
  for (let i = 0; i < SKY.length; i++) {
    c.fillStyle = SKY[i];
    c.fillRect(0, SKY_BANDS[i], VIEW_W, SKY_BANDS[i + 1] - SKY_BANDS[i]);
    if (i === 0) continue;
    // Two rows of checks above each band, so the bands do not meet in a line.
    for (let row = 0; row < 2; row++) {
      for (let x = row; x < VIEW_W; x += row ? 4 : 2) c.fillRect(x, SKY_BANDS[i] - 1 - row, 1, 1);
    }
  }
  // The last of the stars, high up.
  for (let i = 0; i < 26; i++) {
    c.fillStyle = rand() < 0.3 ? '#c8cce8' : '#6a6c9c';
    c.fillRect(Math.floor(rand() * VIEW_W), Math.floor(rand() * 50), 1, 1);
  }

  const far = canvas(VIEW_W, VIEW_H);
  c = far.getContext('2d');
  // Far hills, in haze.
  c.fillStyle = '#b87a72';
  for (let x = 0; x < VIEW_W; x++) {
    const h = Math.round(4 + noise(x, 0, 46) * 12 + noise(x, 9, 13) * 3);
    c.fillRect(x, HORIZON - h, 1, h);
  }
  // A ruined city on the plain: broken towers against the light.
  c.fillStyle = '#8a5468';
  for (let x = 6; x < VIEW_W; ) {
    const w = 3 + Math.floor(rand() * 5), h = 4 + Math.floor(rand() * rand() * 22);
    if (rand() < 0.7) {
      c.fillRect(x, HORIZON - h, w, h);
      if (rand() < 0.6) c.clearRect(x + Math.floor(rand() * w), HORIZON - h, 1 + Math.floor(rand() * 2), 1 + Math.floor(rand() * 3)); // a bite out of its top
    }
    x += w + Math.floor(rand() * 7);
  }
  // The plain, darker toward the viewer, with the light lying along it.
  const PLAIN = ['#9a6068', '#7e4c60', '#643c56', '#4e2e4a'];
  for (let i = 0; i < PLAIN.length; i++) {
    c.fillStyle = PLAIN[i];
    c.fillRect(0, HORIZON + i * 9, VIEW_W, VIEW_H);
    if (i) for (let x = (i % 2) * 2; x < VIEW_W; x += 4) c.fillRect(x, HORIZON + i * 9 - 1, 2, 1);
  }
  c.fillStyle = '#e8a878';
  for (let i = 0; i < 40; i++) {
    const y = HORIZON + 1 + Math.floor(rand() * rand() * 34);
    c.fillRect(Math.floor(rand() * VIEW_W), y, 3 + Math.floor(rand() * 14), 1);
  }
  // Brighter under the sun.
  c.fillStyle = '#fce2a2';
  for (let i = 0; i < 16; i++) {
    const y = HORIZON + 1 + Math.floor(rand() * rand() * 22);
    c.fillRect(SUN_X - 34 + Math.floor(rand() * 60), y, 3 + Math.floor(rand() * 10), 1);
  }

  const hill = canvas(VIEW_W, VIEW_H);
  c = hill.getContext('2d');
  for (let x = 0; x < VIEW_W; x++) {
    const y = hillY(x);
    c.fillStyle = '#1e1524';
    c.fillRect(x, y, 1, VIEW_H - y);
    // The lit edge: brighter on the side that faces the sun.
    c.fillStyle = x > 70 ? '#f0b070' : '#b07858';
    c.fillRect(x, y, 1, 1);
    c.fillStyle = '#5c3a40';
    c.fillRect(x, y + 1, 1, 1 + (hash(x, 3) < 0.4 ? 1 : 0));
  }
  // Stones and cracks in the dark of it.
  for (let i = 0; i < 90; i++) {
    const x = Math.floor(rand() * VIEW_W), y = hillY(x) + 4 + Math.floor(rand() * 40);
    c.fillStyle = rand() < 0.5 ? '#2c2032' : '#150f1a';
    c.fillRect(x, y, 1 + Math.floor(rand() * 4), 1);
  }
  // A girder, left standing on the near slope.
  c.fillStyle = '#150f1a';
  c.fillRect(20, hillY(20) - 30, 3, 34);
  c.fillRect(14, hillY(20) - 26, 14, 2);
  c.fillStyle = '#b07858';
  c.fillRect(23, hillY(20) - 30, 1, 30);
  c.fillRect(14, hillY(20) - 27, 14, 1);
  return { sky, far, hill, rand };
}

// ---- the ending -------------------------------------------------------------

export class Ending {
  // `map` is Throme's map (overworld.js), `tiles` its tileset, `sprites` the
  // character sheets by id, `plate` Jasper's scrap plate.
  constructor({ map, tiles, sprites, plate }) {
    this.map = map;
    this.tiles = tiles;
    this.sprites = sprites;
    this.plate = plate;
    this.part = 0;
    this.t = 0;
    this.party = [];
    this.baked = null;
  }

  // Everything worked out once, the first time the ending is played.
  bake() {
    if (this.baked) return;
    const shell = bakeShell();
    const ball = canvas(shell.size, shell.size);
    const rand = makeRng(54);
    this.baked = {
      shell, ball, image: ball.getContext('2d').createImageData(shell.size, shell.size),
      stars: Array.from({ length: 110 }, () => ({ x: Math.floor(rand() * VIEW_W), y: Math.floor(rand() * VIEW_H), phase: rand() * 6, bright: rand() })),
      // The pieces of the shell: mostly small, some plates, the plates slower.
      shards: Array.from({ length: 340 }, () => {
        const a = rand() * Math.PI * 2, plate = rand() < 0.14, mid = !plate && rand() < 0.4;
        return {
          a, r: BALL_R * Math.sqrt(rand()), speed: plate ? 0.3 + rand() * 0.8 : 0.5 + rand() * rand() * 4,
          w: plate ? 9 + Math.floor(rand() * 9) : mid ? 4 + Math.floor(rand() * 4) : 2 + Math.floor(rand() * 2),
          h: plate ? 6 + Math.floor(rand() * 7) : mid ? 3 + Math.floor(rand() * 3) : 2 + Math.floor(rand() * 2),
          spin: plate ? 30 + Math.floor(rand() * 40) : 6 + Math.floor(rand() * 14),
        };
      }),
      day: bakeDaylight(this.tiles),
      hill: bakeHill(),
      debris: Array.from({ length: 80 }, () => ({ a: rand() * Math.PI * 2, r: 15 + rand() * rand() * 70, drift: 0.002 + rand() * 0.006, turn: (rand() - 0.5) * 0.0008, size: rand() < 0.15 ? 3 : rand() < 0.5 ? 2 : 1, glint: Math.floor(rand() * 400) })),
    };
  }

  // Play from `part` (0 to 2). `party` is who stands on the hill: everyone who got away, which can be nobody.
  start(part = 0, party = []) {
    this.bake();
    this.party = party;
    // The epilogue's lines, how far it climbs before its last line is half
    // way up, and the tick on the hill at which it gets there.
    this.epilogue = ENDING.epilogue.flatMap((text, i) => [...(i ? [''] : []), ...wrapText(text, ENDING.wrap)]);
    this.epilogueClimb = (this.epilogue.length - 1) * CRAWL_LINE + (CRAWL_BOTTOM - CRAWL_TOP) / 2;
    this.epilogueStops = EPILOGUE_AFTER + this.epilogueClimb * EPILOGUE_TICKS;
    this.rand = makeRng(77);
    this.begin(clamp(part, 0, ENDING_PARTS.length - 1));
  }

  begin(part) {
    this.part = part;
    this.t = 0;
    this.cracked = 0;   // how many cracks have sounded
    this.ballDrawn = NaN;
    this.meteors = [];
    this.nextMeteor = 50;
  }

  get name() { return ENDING_PARTS[this.part]; }
  // Whether it is over: on the hill, with the epilogue stopped on its last
  // line and a couple of seconds gone by. Until then it cannot be left.
  get finished() { return this.name === 'hill' && this.t >= this.epilogueStops + 2 * SECOND; }

  // Cut to the next part. False if this is the last. Only the cutscene
  // itself does this: no button skips any of it.
  next() {
    if (this.part >= ENDING_PARTS.length - 1) return false;
    this.begin(this.part + 1);
    return true;
  }

  update() {
    this.t++;
    if (this.name === 'star') {
      const { starts } = this.baked.shell;
      const p = this.cracking();
      while (this.cracked < starts.length && p >= starts[this.cracked]) { this.cracked++; sfx.play('crack'); }
      if (this.t === STAR_BLOWS) sfx.play('shatter');
      if (this.t >= STAR_LENGTH) this.next();
    } else if (this.name === 'map') {
      if (this.t >= MAP_LENGTH) this.next();
    } else this.updateHill();
  }

  // How far the cracking has gone: 0 as the first crack opens. Every crack
  // is open by 1; it runs on past that, so that the glow round them fills in.
  cracking() {
    return (this.t - STAR_CRACKS) / (STAR_BLOWS - STAR_CRACKS) * 1.8;
  }

  draw(ctx) {
    if (this.name === 'star') this.drawStar(ctx);
    else if (this.name === 'map') this.drawMap(ctx);
    else this.drawHill(ctx);
  }

  // ---- the Nightstar ----

  drawStar(ctx) {
    const { shell, ball, image, stars, shards } = this.baked;
    const t = this.t, blown = t - STAR_BLOWS;
    ctx.fillStyle = '#02030a';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    for (const s of stars) {
      const twinkle = Math.sin(t / 30 + s.phase) > 0.8;
      ctx.fillStyle = twinkle ? '#ffffff' : s.bright > 0.7 ? '#8a98b8' : '#3a4468';
      ctx.fillRect(s.x, s.y, 1, 1);
    }

    if (blown < 0) {
      // It shakes as it goes: a little, then more.
      const strain = clamp((t - (STAR_BLOWS - 3 * SECOND)) / (3 * SECOND), 0, 1);
      const shake = strain > 0 ? Math.round((hash(t, 1) - 0.5) * 2 * (1 + strain * 2)) : 0;
      if (!(t - this.ballDrawn < STAR_REDRAW)) this.paintBall(shell, image, ball);
      // Light leaking round the edge of it, once the cracks are well on.
      const leak = clamp(this.cracking() - 0.6, 0, 1);
      if (leak > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let ring = 3; ring >= 1; ring--) disc(ctx, BALL_X + shake, BALL_Y, BALL_R + ring * 4, `rgba(255, 140, 50, ${Math.round(leak * 4) / 4 * 0.1})`);
        ctx.restore();
      }
      ctx.drawImage(ball, BALL_X - BALL_R - 1 + shake, BALL_Y - BALL_R - 1);
      return;
    }
    // The sun, bare, and the shell going outward in pieces.
    const r = 24 + Math.min(20, blown * 0.3);
    const rings = [[r + 22, '#5a1408'], [r + 15, '#b03a10'], [r + 9, '#ff8a2a'], [r + 4, '#ffd060'], [r, '#fff4c0'], [r - 6, '#ffffff']];
    for (const [radius, colour] of rings) disc(ctx, BALL_X, BALL_Y, Math.round(radius), colour);
    ctx.fillStyle = '#ffd060';
    for (let i = 0; i < 20; i++) {
      // Rays, each a different length every few ticks.
      const a = (i / 20) * Math.PI * 2 + 0.1, len = 8 + hash(i, Math.floor(t / 5)) * 44;
      for (let d = r + 22; d < r + 22 + len; d += 2) ctx.fillRect(Math.round(BALL_X + Math.cos(a) * d), Math.round(BALL_Y + Math.sin(a) * d), 1, 1);
    }
    // The blast: a ring going out past the edge of the screen.
    const wave = blown * 3.4;
    if (wave < 230) {
      ctx.fillStyle = '#fff4c0';
      const dots = Math.max(24, Math.floor(wave * 2.2));
      for (let i = 0; i < dots; i++) {
        const a = (i / dots) * Math.PI * 2;
        ctx.fillRect(Math.round(BALL_X + Math.cos(a) * wave), Math.round(BALL_Y + Math.sin(a) * wave), 2, 2);
      }
    }
    for (const s of shards) {
      const d = s.r + s.speed * blown * (1 + s.r / BALL_R);
      const x = Math.round(BALL_X + Math.cos(s.a) * d), y = Math.round(BALL_Y + Math.sin(s.a) * d);
      if (x < -10 || x > VIEW_W + 10 || y < -10 || y > VIEW_H + 10) continue;
      const flat = Math.floor(blown / s.spin) % 2 === 0; // tumbling: wide, then tall
      const w = flat ? s.w : s.h, h = flat ? s.h : s.w;
      ctx.fillStyle = '#2a2438';
      ctx.fillRect(x - (w >> 1), y - (h >> 1), w, h);
      if (w > 4) {
        // A bigger piece keeps its obsidian face.
        ctx.fillStyle = '#12101c';
        ctx.fillRect(x - (w >> 1) + 1, y - (h >> 1) + 1, w - 2, h - 2);
      }
      // Lit on the side that faces the sun.
      ctx.fillStyle = blown < 50 ? '#ffd060' : '#c8642a';
      if (Math.abs(Math.cos(s.a)) > Math.abs(Math.sin(s.a))) ctx.fillRect(Math.cos(s.a) > 0 ? x - (w >> 1) : x - (w >> 1) + w - 1, y - (h >> 1), 1, h);
      else ctx.fillRect(x - (w >> 1), Math.sin(s.a) > 0 ? y - (h >> 1) : y - (h >> 1) + h - 1, w, 1);
    }
    // The flash as it goes, and the white that ends the part.
    white(ctx, Math.max(1 - blown / 16, (blown - STAR_WHITE) / (STAR_LENGTH - STAR_BLOWS - STAR_WHITE - 10)));
  }

  paintBall(shell, image, ball) {
    const { kind, flicker, when, part, pixels } = shell;
    const data = image.data, t = this.t;
    const turn = t * TURN, p = this.cracking();
    // The gaps brighten as the shell cracks.
    const lift = clamp(p, 0, 1.2) * 2.5;
    for (const px of pixels) {
      const u = Math.floor(px.u + turn) % TEX_W;
      const at = px.v * TEX_W + u;
      let c;
      if (p >= when[at]) c = CRACK_LIGHT[part[at]];
      else {
        const k = kind[at];
        if (k === GAP || k === THIN) {
          const wave = Math.sin(t / 45 + flicker[at] / 20) * 0.5 + 0.5; // each gap comes and goes on its own
          const level = (k === GAP ? 0.8 : 0) + wave * 1.5 + lift + (px.shade - 2) * 0.5;
          c = GAP_LIGHT[clamp(Math.floor(level), 0, GAP_LIGHT.length - 1)];
        } else {
          const base = SURFACE[k], shade = SHADE[px.shade];
          data[px.i] = base[0] * shade; data[px.i + 1] = base[1] * shade; data[px.i + 2] = base[2] * shade; data[px.i + 3] = 255;
          continue;
        }
      }
      data[px.i] = c[0]; data[px.i + 1] = c[1]; data[px.i + 2] = c[2]; data[px.i + 3] = 255;
    }
    ball.getContext('2d').putImageData(image, 0, 0);
    this.ballDrawn = t; // the tick it was last painted on
  }

  // ---- the map ----

  drawMap(ctx) {
    const map = this.map, t = this.t;
    const mapW = map.width * TILE, mapH = map.height * TILE;
    // From the burning belt, south and east across the ruined city.
    const along = t / MAP_LENGTH, ease = along * along * (3 - 2 * along) * 0.4 + along * 0.6;
    const camX = Math.round(clamp(40 + ease * 430, 0, mapW - VIEW_W));
    const camY = Math.round(clamp(215 + ease * 590, 0, mapH - VIEW_H));
    const light = clamp((t - MAP_LIGHT) / (MAP_LIT - MAP_LIGHT), 0, 1);

    ctx.fillStyle = '#020504';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const tx0 = Math.floor(camX / TILE), ty0 = Math.floor(camY / TILE);
    for (let ty = ty0; ty <= ty0 + Math.ceil(VIEW_H / TILE); ty++) {
      for (let tx = tx0; tx <= tx0 + Math.ceil(VIEW_W / TILE); tx++) {
        const id = this.mapTile(tx, ty);
        if (id) ctx.drawImage(this.tiles, (id - 1) * TILE, 0, TILE, TILE, tx * TILE - camX, ty * TILE - camY, TILE, TILE);
      }
    }

    if (light > 0) {
      // Daylight, a square at a time: each square of ground has its own
      // moment, set by smooth noise, so it arrives in patches that spread
      // and join. The same tile is drawn over itself, sunlit.
      const day = this.baked.day;
      const cx0 = Math.floor(camX / LIGHT_CELL), cy0 = Math.floor(camY / LIGHT_CELL);
      for (let cy = cy0; cy <= cy0 + Math.ceil(VIEW_H / LIGHT_CELL); cy++) {
        for (let cx = cx0; cx <= cx0 + Math.ceil(VIEW_W / LIGHT_CELL); cx++) {
          const wx = cx * LIGHT_CELL, wy = cy * LIGHT_CELL;
          const moment = noise(wx, wy, 72) * 0.72 + noise(wx, wy, 22) * 0.28;
          const step = Math.min(LIGHT_STEPS, Math.floor((light * 1.5 - moment) * 6));
          if (step <= 0) continue;
          const id = this.mapTile(Math.floor(wx / TILE), Math.floor(wy / TILE));
          if (!id) continue;
          ctx.drawImage(day[step - 1], (id - 1) * TILE + (wx % TILE), wy % TILE, LIGHT_CELL, LIGHT_CELL, wx - camX, wy - camY, LIGHT_CELL, LIGHT_CELL);
        }
      }
    }
    white(ctx, Math.max(1 - t / FROM_WHITE, (t - MAP_WHITE) / (MAP_LENGTH - MAP_WHITE - 10)));
  }

  // The tile to show at a place on the map: the belt's fires as the map
  // itself would show them, until each goes out for good.
  mapTile(tx, ty) {
    const map = this.map;
    const id = map.get(tx, ty);
    if (id !== O.BURN) return id;
    const out = MAP_FIRES_STOP + hash(tx, ty) * MAP_FIRES_SPREAD;
    const keep = map.tick;
    map.tick = Math.min(this.t, out); // its cycle stops where it was when it went out
    const fire = map.fireAt(tx, ty);
    map.tick = keep;
    if (this.t >= out) return fire === 'flare' && this.t < out + 50 ? O.EMBER : id; // a glow where it was, then nothing
    if (fire === 'flare') return Math.floor(this.t / 6 + tx + ty) % 2 ? O.FLARE_A : O.FLARE_B;
    return fire === 'warning' ? O.EMBER : id;
  }

  // ---- the hill ----

  updateHill() {
    const rand = this.rand;
    if (--this.nextMeteor <= 0) {
      this.nextMeteor = 3 + Math.floor(rand() * 13);
      // Pieces of the shell, so they all come from where the sun is, fanning
      // out. Every one burns up in the sky, well short of the ground; a few
      // are near, big, and go up and over before they do.
      const big = rand() < 0.07;
      // They go every way from the sun; the big ones up and over, toward the viewer.
      const a = big ? Math.PI * (0.8 + rand() * 0.5) : rand() * Math.PI * 2;
      const from = 26 + rand() * 30;
      const speed = big ? 2.4 + rand() : 0.8 + rand() * 1.4;
      const y = SUN_Y + Math.sin(a) * from * 0.8, vy = Math.sin(a) * speed * (big ? 0.5 : 1);
      // How long it lasts: never long enough to get down to the far hills.
      const most = vy > 0 ? (HORIZON - 22 - rand() * 14 - y) / vy : 400;
      this.meteors.push({
        x: SUN_X + Math.cos(a) * from, y, vx: Math.cos(a) * speed, vy,
        len: big ? 40 + rand() * 24 : 12 + rand() * 20, big, age: 0,
        life: Math.min(most, big ? 110 + rand() * 60 : 45 + rand() * 90),
      });
    }
    for (const m of this.meteors) {
      m.x += m.vx;
      m.y += m.vy;
      m.age++;
      if (m.age > m.life || m.x < -60 || m.x > VIEW_W + 60 || m.y < -60) m.dead = true;
    }
    this.meteors = this.meteors.filter((m) => !m.dead);
  }

  drawHill(ctx) {
    const { hill, debris } = this.baked, t = this.t;
    ctx.drawImage(hill.sky, 0, 0);

    // The sun: its glow in steps, a little unsteady, and the wreck of the
    // shell still spreading round it.
    const pulse = Math.floor(t / 20) % 2;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [r, a] of [[58 + pulse * 2, 0.07], [44 + pulse, 0.1], [32, 0.14], [23, 0.2]]) disc(ctx, SUN_X, SUN_Y, r, `rgba(255, 214, 150, ${a})`);
    ctx.restore();
    disc(ctx, SUN_X, SUN_Y, 15, '#fff0b8');
    disc(ctx, SUN_X, SUN_Y, 12, '#ffffff');
    for (const d of debris) {
      const r = d.r + d.drift * t, a = d.a + d.turn * t;
      const x = Math.round(SUN_X + Math.cos(a) * r), y = Math.round(SUN_Y + Math.sin(a) * r * 0.9);
      if (y > HORIZON - 4) continue;
      // Black against the sun, dusky further out, and now and then one catches the light.
      ctx.fillStyle = (t + d.glint) % 400 < 6 ? '#fff4c0' : r < 24 ? '#2a1830' : r < 44 ? '#6a3c5c' : '#5a4680';
      ctx.fillRect(x, y, d.size, d.size > 1 && d.glint % 2 ? d.size - 1 : d.size);
    }

    for (const m of this.meteors) {
      const speed = Math.hypot(m.vx, m.vy), dx = m.vx / speed, dy = m.vy / speed;
      const fade = clamp(Math.min(m.age / 12, (m.life - m.age) / 14), 0, 1); // it lights as it comes in, and dies as it burns up
      const len = Math.min(m.len, m.age * speed) * fade;
      for (let k = 0; k < len; k++) {
        ctx.fillStyle = METEOR_TRAIL[Math.min(METEOR_TRAIL.length - 1, Math.floor((k / m.len) * METEOR_TRAIL.length + (1 - fade) * 2))];
        const size = m.big && k < 10 ? 2 : 1;
        ctx.fillRect(Math.round(m.x - dx * k), Math.round(m.y - dy * k), size, size);
      }
    }

    ctx.drawImage(hill.far, 0, 0);

    ctx.drawImage(hill.hill, 0, 0);

    // Everyone along the crest, facing the sun: closer together if there are many.
    const n = this.party.length, apart = n > 5 ? 17 : 20;
    this.party.forEach((c, i) => {
      const x = Math.round(88 + (i - (n - 1) / 2) * apart), feet = hillY(x);
      const sheet = this.sprites[c.id];
      if (c.ridesPlate) {
        // Jasper stays on his plate, a little off the ground.
        const bob = Math.round(Math.sin(t / 24) * 1.4);
        const py = feet - 9 + bob;
        ctx.drawImage(this.plate, x - 10, py);
        ctx.fillStyle = 'rgba(140, 160, 255, 0.75)';
        for (let k = 0; k < 3; k++) ctx.fillRect(x - 7 + ((k * 6 + (Math.floor(t / 5) % 3) * 2) % 15), py + 5, 2, 1);
        ctx.drawImage(sheet, 12 * 16, 0, 16, 32, x - 8, py - 32, 16, 32);
      } else ctx.drawImage(sheet, 0, 0, 16, 32, x - 8, feet - 32, 16, 32);
    });

    this.drawEpilogue(ctx);
    white(ctx, 1 - t / (FROM_WHITE * 1.5));
  }

  // The epilogue: a column of text climbing the sky to the left of the sun,
  // dim as it comes in at the bottom and as it goes out at the top. It
  // stops when its last line is half way up.
  drawEpilogue(ctx) {
    const TOP = CRAWL_TOP, BOTTOM = CRAWL_BOTTOM, LEFT = 10, LINE = CRAWL_LINE;
    const lines = this.epilogue;
    const climbed = Math.min(this.epilogueClimb, Math.floor((this.t - EPILOGUE_AFTER) / EPILOGUE_TICKS));
    if (climbed < 0) return;
    lines.forEach((line, i) => {
      const y = BOTTOM + i * LINE - climbed;
      const edge = Math.min(y - TOP, BOTTOM - y);
      if (!line || edge < 0) return;
      // Coming in and going out it is a shade of the sky behind it: warm
      // low down, blue at the top. In between it is bright, with a shadow to
      // read against the lighter bands.
      const low = y > (TOP + BOTTOM) / 2;
      if (edge >= 10) drawText(ctx, line, LEFT + 1, y + 1, '#1c1e4c');
      drawText(ctx, line, LEFT, y, edge < 5 ? (low ? '#f4ba72' : '#4c4a84') : edge < 10 ? (low ? '#fce2a2' : '#9a98c4') : '#fff6dc');
    });
  }
}
