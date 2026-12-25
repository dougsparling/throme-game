// The gate in Saigon, the one time the party goes through it: a cutscene from
// the side, drawn in code. The Protomac walk the party up the street between
// their ranks (all of them blades), one ahead and one behind, to the cube,
// where the glass stands open. On the white platform the party stops, and
// the gate lights and shimmers. Then it ripples, once, with nobody near it:
// that is Walter going through ahead of them, and nothing here says so (keep
// it that way). Whoever is in front looks back, then forward again, and they
// walk through one at a time.
//
// The gate is seen from an angle: its plane runs away from the viewer, and
// people walk along the street into it and are gone past the middle of it.
//
// Doug's brief (2026-12-25). How it looks, and the timing, are invented. The
// deal, the ranks in the streets and the man in red slipping through first
// are from the campaign (docs/plot.md, chapter 4). It takes no input but the
// skip (main.js).

import { VIEW_W, VIEW_H } from './view.js';
import { drawLevelBackdrop, drawLevelLight, makeBackdrop } from './backdrop.js';
import { drawSteel } from './world.js';
import { sfx } from './sfx.js';

// ---- the place, in pixels along the street ----
const FAR_EDGE = 194;                       // where the paving meets the city behind it
const LANE = 212;                           // the party's feet on the street
const PLATFORM = { x: 470, step: 7, rise: 5 }; // two steps up onto it
const TOP = LANE - PLATFORM.rise * 2;       // the party's feet on the platform
const GLASS = 440;                          // the open face of the cube
const GATE = { x: 580, half: 16, slope: 11, tall: 92 }; // its middle, half its width as drawn, how much higher its far post stands than the middle
const CAMERA_LEAD = 110, CAMERA_END = 370;

// ---- the walk ----
const SPEED = 0.95;
const START = 70, STOP = 545;               // whoever is in front
const APART = 19, APART_LEAST = 13, LINE = 80; // between one and the next: closer when there are many, to keep the line this long
const ESCORT_APART = 28, ESCORT_POST = 420, REAR_POST = 440; // where the one ahead steps aside, and the one behind stops
const STRIDE = 9;                           // pixels to a walk frame, as in player.js

// ---- timing, in ticks ----
const FADE = 30;
const ARRIVE = Math.round((STOP - START) / SPEED);
export const GATE_TIMES = {
  arrive: ARRIVE,
  lights: ARRIVE + 35, lit: ARRIVE + 135,   // the shimmer comes up
  ripple: ARRIVE + 170,                     // something goes through
  back: ARRIVE + 320, forward: ARRIVE + 380, // whoever is in front looks back, and forward again
  go: ARRIVE + 420, every: 26,              // the first of them walks, and how long after each the next does
};
const RIPPLE_TICKS = 80;

const FRAME_W = 16, FRAME_H = 32, WALK = [1, 2, 3, 4], RIDE = 13; // as in player.js
const FILM = ['#0e3a58', '#1c6a90', '#2a8ab0', '#5ad8ff', '#a8f0ff', '#ffffff'];

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

// A sheet in shadow, for the ranks further from the light.
function shaded(sheet, colour) {
  const c = document.createElement('canvas');
  c.width = sheet.width;
  c.height = sheet.height;
  const g = c.getContext('2d');
  g.drawImage(sheet, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = colour;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

export class GateScene {
  // `sprites` are the party's sheets by character id, `blade` the Protomac's, `plate` Jasper's scrap plate.
  constructor({ sprites, blade, plate }) {
    this.sprites = sprites;
    this.plate = plate;
    this.blade = blade;
    this.backdrop = makeBackdrop();
    // The ranks, from the back: two behind the party and one, thinner, between it and the viewer.
    this.ranks = [
      { y: 199, from: 5, apart: 22, sheet: shaded(blade, 'rgba(4, 16, 14, 0.62)') },
      { y: 205, from: 16, apart: 22, sheet: shaded(blade, 'rgba(4, 16, 14, 0.3)') },
      { y: 233, from: 28, apart: 66, sheet: shaded(blade, 'rgba(2, 8, 8, 0.72)'), front: true },
    ];
    this.party = [];
    this.t = 0;
  }

  // `party` is everyone going through, whoever is in front first.
  start(party) {
    this.party = party;
    this.t = 0;
  }

  get apart() { return clamp(LINE / Math.max(1, this.party.length - 1), APART_LEAST, APART); }

  // When the nth of them reaches the gate, and is gone.
  passes(i) { return GATE_TIMES.go + i * GATE_TIMES.every + Math.ceil((GATE.x - STOP + i * this.apart) / SPEED); }
  get gone() { return this.party.filter((_, i) => this.t >= this.passes(i) + FRAME_W / SPEED).length; }
  get length() { return this.passes(this.party.length - 1) + 85; }
  get finished() { return this.t >= this.length; }

  update() {
    this.t++;
    if (this.t === GATE_TIMES.lights) sfx.play('gateLights');
    if (this.t === GATE_TIMES.ripple) sfx.play('gateRipple');
    if (this.party.some((_, i) => this.t === this.passes(i))) sfx.play('gatePass');
  }

  // Where the nth of the party is along the street.
  at(i) {
    const { go, every } = GATE_TIMES;
    return START - i * this.apart + Math.min(this.t, ARRIVE) * SPEED + Math.max(0, this.t - go - i * every) * SPEED;
  }
  walking(i) { return this.t < ARRIVE || this.t > GATE_TIMES.go + i * GATE_TIMES.every; }
  floor(x) { return x < PLATFORM.x ? LANE : x < PLATFORM.x + PLATFORM.step ? LANE - PLATFORM.rise : TOP; }

  draw(ctx) {
    const t = this.t;
    const cam = Math.round(clamp(this.at(0) - CAMERA_LEAD, 0, CAMERA_END));
    const power = clamp((t - GATE_TIMES.lights) / (GATE_TIMES.lit - GATE_TIMES.lights), 0, 1);
    const level = { backdrop: 'city' };
    drawLevelBackdrop(ctx, level, this.backdrop, cam, t);
    this.drawStreet(ctx, cam);
    this.drawCube(ctx, cam, power);
    for (const r of this.ranks) if (!r.front) this.drawRank(ctx, r, cam);
    this.drawGateBehind(ctx, cam, power);
    this.drawEscorts(ctx, cam);
    // The last of the party first, so that whoever is in front is over the rest.
    for (let i = this.party.length - 1; i >= 0; i--) this.drawMember(ctx, i, cam);
    this.drawGateBefore(ctx, cam, power);
    for (const r of this.ranks) if (r.front) this.drawRank(ctx, r, cam);
    drawLevelLight(ctx, level, cam, t);
    this.drawGlow(ctx, cam, power);
    const dark = Math.max(1 - t / FADE, (t - (this.length - FADE - 10)) / FADE);
    if (dark > 0) {
      ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(1, Math.ceil(dark * 6) / 6)})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }

  // ---- the place ----

  // Paving seen a little from above, so that the ranks can stand one behind another.
  drawStreet(ctx, cam) {
    ctx.fillStyle = '#1b2a2a';
    ctx.fillRect(0, FAR_EDGE, VIEW_W, VIEW_H - FAR_EDGE);
    ctx.fillStyle = '#4a6a5c';
    ctx.fillRect(0, FAR_EDGE, VIEW_W, 1);
    for (const [y, h, colour] of [[200, 1, '#132020'], [208, 1, '#132020'], [219, 1, '#101a1b'], [220, 20, '#162323'], [233, 1, '#0e1718']]) {
      ctx.fillStyle = colour;
      ctx.fillRect(0, y, VIEW_W, h);
    }
    // The joints between slabs, running away from the viewer.
    const rows = [[195, 200, 0], [201, 208, 13], [209, 219, 4], [221, 233, 19], [234, 240, 8]];
    ctx.fillStyle = '#101b1b';
    for (const [y0, y1, off] of rows) {
      for (let x = off - (cam % 32) - 32; x < VIEW_W + 32; x += 32) ctx.fillRect(x, y0, 1, y1 - y0);
    }
    for (let i = Math.floor(cam / 9); i < (cam + VIEW_W) / 9; i++) { // grit and chips
      const h = hash(i);
      ctx.fillStyle = h < 0.5 ? '#2c4040' : '#0e1717';
      ctx.fillRect(i * 9 - cam, FAR_EDGE + 3 + Math.floor(hash(i + 900) * 42), h < 0.3 ? 2 : 1, 1);
    }
  }

  // Inside the cube: its glass all round, higher than the screen, with its
  // runes; the near wall stands open as high as the gate. And the platform.
  drawCube(ctx, cam, power) {
    const x = GLASS - cam, d = 26, open = 96;
    if (x > VIEW_W) return;
    ctx.fillStyle = 'rgba(105, 175, 200, 0.2)';
    ctx.fillRect(x + d, 0, VIEW_W - x, FAR_EDGE - 2);
    ctx.fillStyle = 'rgba(210, 245, 250, 0.35)';
    for (let gx = x + d + 58; gx < VIEW_W; gx += 58) ctx.fillRect(gx, 0, 1, FAR_EDGE - 2); // panes of the wall behind
    ctx.fillStyle = 'rgba(235, 255, 255, 0.1)';
    for (let i = 0; i < 70; i++) { ctx.fillRect(x + 40 + i, 120 - i, 7, 1); ctx.fillRect(x + 128 + i, 150 - i, 3, 1); }
    // Its runes, breathing, and brighter as the gate comes up.
    const lit = Math.min(1, 0.5 + 0.18 * Math.sin(this.t / 45) + power * 0.35);
    ctx.fillStyle = `rgba(90, 176, 255, ${lit})`;
    const rune = (rx, ry, strokes) => { for (const [sx, sy, sw, sh] of strokes) ctx.fillRect(rx + sx * 3, ry + sy * 3, sw * 3, sh * 3); };
    rune(x + 42, 34, [[0, 0, 9, 1], [4, 0, 1, 12], [0, 6, 9, 1], [0, 11, 3, 1], [6, 11, 3, 1]]);
    rune(x + 100, 22, [[0, 0, 1, 12], [8, 0, 1, 12], [0, 0, 9, 1], [2, 5, 5, 1], [4, 5, 1, 7]]);
    rune(x + 158, 36, [[0, 0, 9, 1], [0, 0, 1, 7], [0, 6, 9, 1], [8, 6, 1, 6], [0, 11, 9, 1], [4, 3, 1, 1]]);
    // The wall that has parted, edge nearly on: glass above the opening only.
    for (let i = 0; i < d; i++) {
      ctx.fillStyle = 'rgba(150, 215, 235, 0.3)';
      ctx.fillRect(x + i, 0, 1, LANE - open - Math.round(i * 0.7));
      ctx.fillStyle = 'rgba(230, 255, 255, 0.85)';
      ctx.fillRect(x + i, LANE - open - Math.round(i * 0.7), 1, 1);
    }
    ctx.fillStyle = 'rgba(210, 245, 250, 0.7)';
    ctx.fillRect(x + d, 0, 1, FAR_EDGE);

    // The platform, white stone, two steps up.
    const px = PLATFORM.x - cam;
    for (let s = 0; s < 2; s++) {
      const sx = px + s * PLATFORM.step, up = (s + 1) * PLATFORM.rise, near = LANE + 8 - up, far = FAR_EDGE + 1 - up;
      ctx.fillStyle = '#b9b8b0';
      ctx.fillRect(sx, far, VIEW_W, near - far);
      ctx.fillStyle = '#e4e2d8';
      ctx.fillRect(sx, far, 1, near - far);
      ctx.fillRect(sx, near, VIEW_W, 1);
      ctx.fillStyle = '#6f7272';
      ctx.fillRect(sx, near + 1, VIEW_W, PLATFORM.rise - 1);
    }
  }

  // ---- the gate ----

  // How the ripples running through the shimmer push it about at a point
  // (px from the middle of the gate, as if seen from in front).
  rippleAt(a, b) {
    let sum = 0;
    const ring = (start, strength, length) => {
      const age = this.t - start;
      if (age < 0 || age > length) return;
      const off = Math.hypot(a, b) - age * 1.5;
      sum += Math.cos(off / 4) * Math.exp(-((off / 13) ** 2)) * strength * (1 - age / length);
    };
    ring(GATE_TIMES.ripple, 1.6, RIPPLE_TICKS);
    ring(GATE_TIMES.ripple + 12, 1.1, RIPPLE_TICKS);
    this.party.forEach((_, i) => ring(this.passes(i), 0.8, 45));
    return sum;
  }

  // The shimmer over part of its width, from `u0` to `u1` (0 the near post, 1 the far).
  drawFilm(ctx, cam, power, u0, u1, alpha) {
    const wide = GATE.half * 2, t = this.t;
    ctx.save();
    for (let i = Math.round(u0 * wide); i < u1 * wide; i += 2) {
      const x = GATE.x - GATE.half - cam + i, base = TOP + GATE.slope - Math.round(i / wide * GATE.slope * 2);
      ctx.globalAlpha = 0.5 * alpha;
      ctx.fillStyle = '#060c14';
      ctx.fillRect(x, base - GATE.tall, 2, GATE.tall);
      if (power <= 0) continue;
      ctx.globalAlpha = 0.88 * alpha;
      for (let y = 0; y < GATE.tall; y += 2) {
        if (hash(i * 7 + y * 131) > power * 1.02) continue; // it comes up in specks
        const wave = this.rippleAt((i - GATE.half) * 2, y - GATE.tall * 0.78); // spreading from where someone's body would be
        const v = 1.9 + Math.sin(y / 5 + Math.sin(t / 19 + i / 5) * 1.6 + wave * 3 - t / 13) * 1.1 + Math.sin(y / 2.3 - i / 3 + t / 8) * 0.55 + wave * 2.4;
        ctx.fillStyle = FILM[clamp(Math.floor(v), 0, FILM.length - 1)];
        ctx.fillRect(x, base - GATE.tall + y, 2, 2);
      }
    }
    ctx.restore();
  }

  post(ctx, x, base, power) {
    const top = base - GATE.tall - 6;
    ctx.fillStyle = '#0c1018';
    ctx.fillRect(x - 1, top, 8, base - top + 1);
    ctx.fillStyle = '#2a3448';
    ctx.fillRect(x, top, 6, base - top);
    ctx.fillStyle = '#56668a';
    ctx.fillRect(x, top, 1, base - top);
    // Lights up the post, coming on one after another as it wakes.
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = power * 9 > i ? '#a8f0ff' : '#141c2a';
      ctx.fillRect(x + 3, base - 8 - i * 10, 2, 5);
    }
  }

  // Everything of it on the far side of whoever is walking in, and then what is on the near side.
  drawGateBehind(ctx, cam, power) {
    const x = GATE.x - cam;
    if (x - GATE.half > VIEW_W) return;
    this.post(ctx, x + GATE.half, TOP - GATE.slope, power);
    this.drawFilm(ctx, cam, power, 0, 1, 1);
  }

  drawGateBefore(ctx, cam, power) {
    const x = GATE.x - cam, wide = GATE.half * 2;
    if (x - GATE.half > VIEW_W) return;
    this.drawFilm(ctx, cam, power, 0, 0.5, 0.22);
    for (let i = -4; i < wide + 6; i++) { // the lintel
      const y = TOP + GATE.slope - GATE.tall - 8 - Math.round(clamp(i / wide, 0, 1) * GATE.slope * 2);
      ctx.fillStyle = '#0c1018';
      ctx.fillRect(x - GATE.half + i, y - 1, 1, 11);
      ctx.fillStyle = '#2a3448';
      ctx.fillRect(x - GATE.half + i, y, 1, 8);
      ctx.fillStyle = '#56668a';
      ctx.fillRect(x - GATE.half + i, y, 1, 1);
    }
    this.post(ctx, x - GATE.half - 6, TOP + GATE.slope, power);
  }

  // Its light on everything round it, flaring as the ripple goes through.
  drawGlow(ctx, cam, power) {
    if (power <= 0) return;
    const age = this.t - GATE_TIMES.ripple;
    const flare = age >= 0 && age < RIPPLE_TICKS ? 0.35 * Math.sin(age / RIPPLE_TICKS * Math.PI) : 0;
    const x = GATE.x - cam, y = TOP - GATE.tall / 2;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 6, x, y, 130);
    const a = power * (0.3 + 0.04 * Math.sin(this.t / 9) + flare);
    g.addColorStop(0, `rgba(90, 216, 255, ${a})`);
    g.addColorStop(0.4, `rgba(50, 140, 200, ${a * 0.45})`);
    g.addColorStop(1, 'rgba(20, 70, 120, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.restore();
  }

  // ---- the people ----

  // One frame of a sheet with its feet at (x, y), and a blade held upright before him if he is a Protomac.
  person(ctx, sheet, frame, x, y, facing, armed = false) {
    ctx.save();
    ctx.translate(Math.round(x) + (facing < 0 ? 8 : -8), Math.round(y) - FRAME_H);
    if (facing < 0) ctx.scale(-1, 1);
    ctx.drawImage(sheet, frame * FRAME_W, 0, FRAME_W, FRAME_H, 0, 0, FRAME_W, FRAME_H);
    if (armed) drawSteel(ctx, 13, 18, -Math.PI / 2);
    ctx.restore();
  }

  stride(x) { return WALK[((Math.floor(x / STRIDE) % 4) + 4) % 4]; }

  // They stand facing whoever is coming, and turn to watch them go by.
  drawRank(ctx, r, cam) {
    const lead = this.at(0);
    for (let n = 0, x = r.from; x < ESCORT_POST - 12; n++, x += r.apart) {
      if (x < cam - 20 || x > cam + VIEW_W + 20) continue;
      this.person(ctx, r.sheet, 0, x - cam, r.y, lead > x + hash(n + r.y) * 26 ? 1 : -1, true);
    }
  }

  drawEscorts(ctx, cam) {
    const walked = Math.min(this.t, ARRIVE) * SPEED;
    // The one ahead steps aside at the foot of the platform and turns to watch the party past.
    const x = START + ESCORT_APART + walked, past = clamp((x - ESCORT_POST) / 14, 0, 1);
    const ahead = Math.min(x, ESCORT_POST), y = LANE - 7 * past;
    this.person(ctx, this.blade, past < 1 ? this.stride(x) : 0, ahead - cam, y, past < 1 || this.at(0) > ESCORT_POST + 8 ? 1 : -1, true);
    // The one behind stops there too.
    const behind = START - (this.party.length - 1) * this.apart - ESCORT_APART + walked;
    const post = Math.min(REAR_POST, STOP - (this.party.length - 1) * this.apart - 22); // clear of the last of a long line
    const stopped = behind >= post || this.t >= ARRIVE;
    this.person(ctx, this.blade, stopped ? 0 : this.stride(behind), Math.min(behind, post) - cam, LANE, 1, true);
  }

  drawMember(ctx, i, cam) {
    const c = this.party[i], x = this.at(i), t = this.t;
    if (x - 12 > GATE.x) return; // through
    const looksBack = i === 0 && t >= GATE_TIMES.back && t < GATE_TIMES.forward;
    const feet = this.floor(x), sx = x - cam;
    ctx.save();
    // Whatever of them is past the middle of the gate is somewhere else.
    ctx.beginPath();
    ctx.rect(-40, 0, GATE.x - cam + 40, VIEW_H);
    ctx.clip();
    if (c.ridesPlate) {
      const py = feet - 9 + Math.round(Math.sin(t / 24) * 1.4), px = Math.round(sx) - 10;
      ctx.drawImage(this.plate, px, py);
      ctx.fillStyle = 'rgba(140, 160, 255, 0.75)';
      for (let k = 0; k < 3; k++) ctx.fillRect(px + 3 + ((k * 6 + (Math.floor(t / 5) % 3) * 2) % 15), py + 5, 2, 1);
      this.person(ctx, this.sprites[c.id], RIDE, sx, py, looksBack ? -1 : 1);
    } else this.person(ctx, this.sprites[c.id], this.walking(i) ? this.stride(x) : 0, sx, feet, looksBack ? -1 : 1);
    ctx.restore();
  }
}
