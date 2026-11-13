// The title screen's logo: THROME in block letters, each letter cut out of
// one of the game's places and moving the way that place does.
//   T  the green radioactive glow of the Sodam Desert, where it starts
//   H  flashfire
//   R  the steel of Cisguard, panelled, with its lights still blinking
//   O  the red sand of Molunis
//   M  the glass of the concourse
//   E  space
// Doug's brief (2026-11-12). It is drawn in code like the rest of the art,
// but here and not in gen_assets.py, because it is animated: every pixel of
// it is worked out again every few ticks, on a small canvas of its own.

const CELL = 5;               // a letter is 7 cells by 8, each this many pixels
const GW = 7, GH = 8, GAP = 5;
const LW = GW * CELL, LH = GH * CELL;
const MARGIN = 2;             // round the letters, for their outline and shadow
export const LOGO_W = 6 * LW + 5 * GAP + MARGIN * 2 + 2, LOGO_H = LH + MARGIN * 2 + 2;
const REDRAW_EVERY = 3;       // ticks

const LETTERS = [
  ['#######', '#######', '..###..', '..###..', '..###..', '..###..', '..###..', '..###..'],
  ['##...##', '##...##', '##...##', '#######', '#######', '##...##', '##...##', '##...##'],
  ['######.', '#######', '##...##', '##...##', '######.', '#####..', '##.###.', '##..###'],
  ['.#####.', '#######', '##...##', '##...##', '##...##', '##...##', '#######', '.#####.'],
  ['##...##', '###.###', '#######', '##.#.##', '##.#.##', '##...##', '##...##', '##...##'],
  ['#######', '#######', '##.....', '#####..', '#####..', '##.....', '#######', '#######'],
];

const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const palette = (...hexes) => hexes.map(rgb);
// The colour of a palette at `v`, 0 to 1. In steps, not blended: it is pixel art.
const at = (pal, v) => pal[Math.max(0, Math.min(pal.length - 1, Math.floor(v * pal.length)))];

const RAD = palette('#04140a', '#0b3216', '#16602a', '#2a9a3e', '#6ae070', '#c8ffa0');
const FIRE = palette('#1c0403', '#5a0c06', '#a81e10', '#e04a1a', '#ff8a2a', '#ffd060', '#fff4c0');
const STEEL = palette('#1c2230', '#3a4254', '#5a6478', '#8a94a8', '#b8c2d6', '#e8f0ff');
const SAND = palette('#4a120c', '#7a2414', '#a23a20', '#c4562e', '#de7c48', '#f0a878');
const GLASS = palette('#16304a', '#2a5478', '#4a86ac', '#7ab8d8', '#b0e0f4', '#ffffff');
const SPACE = palette('#02030a', '#070a1c', '#10113a', '#22185a');
const OUTLINE = rgb('#8a98b8'), SHADOW = rgb('#000000');
const CYAN = rgb('#7ae8ff'), RED = rgb('#ff5a3c'), WHITE = rgb('#ffffff'), BLUE = rgb('#8a9ad8'), YELLOW = rgb('#ffe27a');

const hash = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
// Smooth noise, 0 to 1.
function noise(x, y) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = x - x0, fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash(x0, y0), b = hash(x0 + 1, y0), c = hash(x0, y0 + 1), d = hash(x0 + 1, y0 + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

// One per letter: the colour of the pixel at (x, y) inside it, at tick t.
const FILLS = [
  // The glow: slow bands of it drifting through each other, and sparks.
  (x, y, t) => {
    if (hash(x, y + Math.floor(t / 9) * 7) > 0.988) return RAD[5];
    const v = 0.5 + 0.25 * Math.sin(x * 0.33 + t * 0.021) + 0.25 * Math.sin(y * 0.29 - t * 0.017 + Math.sin(x * 0.2) * 1.5);
    return at(RAD, v * 0.8 + 0.2 * noise(x * 0.4, y * 0.4 + t * 0.01));
  },
  // Fire: hottest at the foot of the letter, climbing.
  (x, y, t) => at(FIRE, 1.15 * y / LH - 0.55 + 0.9 * noise(x * 0.22, y * 0.16 + t * 0.09) + 0.15 * noise(x * 0.6, y * 0.5 + t * 0.2)),
  // Steel: brushed plate in panels, a rivet in each, a light in some, and a
  // gleam that crosses it now and then.
  (x, y, t) => {
    const px = x % 10, py = y % 10;
    if (px === 9 || py === 9) return STEEL[0];
    if (px === 1 && py === 1) return STEEL[5];
    const cell = hash(Math.floor(x / 10) + 3, Math.floor(y / 10) + 11);
    if (cell > 0.45 && py === 6 && (px === 5 || px === 6)) {
      const on = hash(cell * 50, Math.floor(t / 24)) > 0.4;
      return on ? (cell > 0.8 ? RED : CYAN) : STEEL[0];
    }
    let v = 0.5 + 0.14 * Math.sin((x + y) * 0.5) + 0.08 * (hash(Math.floor(x / 3), y) - 0.5);
    if (Math.abs(x + y - (t * 1.3) % 240) < 4) v += 0.34;
    return at(STEEL, v);
  },
  // Sand: dunes, grain, and the wind moving over them.
  (x, y, t) => at(SAND, 0.5 + 0.3 * Math.sin(y * 0.55 + 1.8 * Math.sin(x * 0.13 + 1)) + 0.25 * (noise(x * 0.8 - t * 0.03, y * 0.8) - 0.5) + (hash(x, y) > 0.93 ? 0.15 : 0)),
  // Glass: lit from above, in frames, with reflections sliding across.
  (x, y, t) => {
    if (x % 12 === 11 || y % 13 === 12) return GLASS[1];
    const streak = (((x - y * 0.6 + t * 0.25) % 34) + 34) % 34;
    return at(GLASS, 0.22 + 0.36 * (1 - y / LH) + (streak < 3 ? 0.45 : streak > 8 && streak < 10 ? 0.2 : 0));
  },
  // Space: stars that come and go over a faint drift of colour.
  (x, y, t) => {
    const h = hash(x * 1.7, y * 1.3);
    if (h > 0.93) {
      const lit = Math.sin(t * 0.07 + h * 400) > -0.3;
      if (lit) return h > 0.99 ? YELLOW : h > 0.96 ? WHITE : BLUE;
    }
    return at(SPACE, noise(x * 0.1 + t * 0.004, y * 0.1 + 9) * 1.1 - 0.05);
  },
];

// What each pixel of the logo is: 0 nothing, 1 shadow, 2 outline, or a
// letter's body as 10 + its number, plus 100 for a lit edge (top or left)
// and 200 for a dark one (bottom or right).
let kinds = null, canvas = null, image = null, drawnAt = -1;
function build() {
  const inside = new Int8Array(LOGO_W * LOGO_H).fill(-1);
  LETTERS.forEach((rows, n) => {
    for (let gy = 0; gy < GH; gy++) {
      for (let gx = 0; gx < GW; gx++) {
        if (rows[gy][gx] !== '#') continue;
        for (let y = 0; y < CELL; y++) {
          for (let x = 0; x < CELL; x++) inside[(MARGIN + gy * CELL + y) * LOGO_W + MARGIN + n * (LW + GAP) + gx * CELL + x] = n;
        }
      }
    }
  });
  const letter = (x, y) => (x < 0 || y < 0 || x >= LOGO_W || y >= LOGO_H ? -1 : inside[y * LOGO_W + x]);
  kinds = new Uint8Array(LOGO_W * LOGO_H);
  for (let y = 0; y < LOGO_H; y++) {
    for (let x = 0; x < LOGO_W; x++) {
      const n = letter(x, y);
      let kind = 0;
      if (n >= 0) {
        kind = 10 + n;
        if (letter(x, y - 1) < 0 || letter(x - 1, y) < 0) kind += 100;
        else if (letter(x, y + 1) < 0 || letter(x + 1, y) < 0) kind += 200;
      } else {
        let near = false;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (letter(x + dx, y + dy) >= 0) near = true;
        if (near) kind = 2;
        else if (letter(x - 2, y - 2) >= 0 || letter(x - 3, y - 3) >= 0) kind = 1;
      }
      kinds[y * LOGO_W + x] = kind;
    }
  }
  canvas = document.createElement('canvas');
  canvas.width = LOGO_W;
  canvas.height = LOGO_H;
  image = canvas.getContext('2d').createImageData(LOGO_W, LOGO_H);
}

// Draw the logo with its top left corner at (x, y), as it is at tick `t`.
export function drawLogo(ctx, x, y, t) {
  if (!kinds) build();
  const step = Math.floor(t / REDRAW_EVERY);
  if (step !== drawnAt) {
    drawnAt = step;
    const data = image.data;
    for (let py = 0; py < LOGO_H; py++) {
      for (let px = 0; px < LOGO_W; px++) {
        const i = py * LOGO_W + px, kind = kinds[i];
        let c = null, lift = 0;
        if (kind === 1) c = SHADOW;
        else if (kind === 2) c = OUTLINE;
        else if (kind >= 10) {
          const n = kind % 100 - 10;
          c = FILLS[n](px - MARGIN - n * (LW + GAP), py - MARGIN, t);
          lift = kind >= 200 ? -0.45 : kind >= 100 ? 0.35 : 0;
        }
        const o = i * 4;
        if (!c) { data[o + 3] = 0; continue; }
        for (let k = 0; k < 3; k++) data[o + k] = lift > 0 ? c[k] + (255 - c[k]) * lift : c[k] * (1 + lift);
        data[o + 3] = 255;
      }
    }
    canvas.getContext('2d').putImageData(image, 0, 0);
  }
  ctx.drawImage(canvas, x, y);
}
