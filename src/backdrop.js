// What is drawn behind an area and over it: the sky and skylines behind,
// and the light the area's surroundings throw over its foreground. A level
// picks its look with `backdrop` (see level.js); everything here is drawn in
// code, every frame.
import { TILE, makeRng } from './level.js';
import { VIEW_W, VIEW_H } from './view.js';

const HORIZON = 13 * TILE;

// Behind the level's tiles. `backdrop` is what makeBackdrop made: the stars
// and skylines, built once.
export function drawLevelBackdrop(ctx, level, backdrop, camX, tick, camY = 0) {
  switch (level.backdrop) {
    case 'tower': drawTowerBackdrop(ctx, level, backdrop, camX, tick, camY); break;
    case 'roof': drawRoofBackdrop(ctx, backdrop, camX, tick); break;
    case 'desert': drawDesertBackdrop(ctx, backdrop, camX, tick); break;
    case 'subway': drawSubwayBackdrop(ctx); break;
    case 'concourse': drawConcourseBackdrop(ctx, level, camX, tick); break;
    case 'molunis': drawMolunisSurface(ctx, camX, tick); break;
    case 'burning': drawBurningBackdrop(ctx, backdrop, camX, tick); break;
    case 'camp': drawCampBackdrop(ctx, backdrop, camX, tick); break;
    case 'worm': drawWormBackdrop(ctx, camX, tick); break;
    case 'space': drawSpace(ctx, camX, tick); break;
    case 'liftoff': drawLiftoff(ctx, level, backdrop, camX, tick); break;
    default: drawBackdrop(ctx, backdrop, camX, tick, cubeOnScreen(level, camX));
  }
}

// Over everything in the level, under the heads-up display.
export function drawLevelLight(ctx, level, camX, tick) {
  switch (level.backdrop) {
    case 'desert': drawLights(ctx, level, camX, tick); break;
    case 'subway': drawBeams(ctx, level, camX, tick); break;
    case 'burning': drawFireCast(ctx, tick); break;
    case 'camp': drawFireCast(ctx, tick); break;
    case 'roof': drawFireCast(ctx, tick); break;
    case 'tower': drawFireCast(ctx, tick, 0.45); break; // only what gets in at the windows
    case 'worm': drawWormLight(ctx, tick); break;
    case 'molunis': case 'concourse': break; // the green glow is Throme's: not out on the red sand, nor in the hall
    case 'space': break;   // nor in space
    case 'liftoff': drawFireCast(ctx, tick, 0.45 * Math.max(0, 1 - level.risen / 120)); break; // what gets in at the windows, until the fires are below
    default: drawGlowCast(ctx);
  }
}

// The dark in a level that has it (level.js, `dark`), over its tiles and
// whoever is in it and under what gives its own light. It is black but for
// holes round each light, { x, y, r } in the level, three steps from dim at
// the edge to clear in the middle, pixel by pixel so the edges stay hard.
const DARK = 0.94;
const DARK_STEPS = [[1, 0.35], [0.78, 0.55], [0.56, 1]]; // of the radius, and how much of the dark that is left goes
let darkness = null;
export function drawDark(ctx, lights, camX, tick) {
  if (!darkness) {
    darkness = document.createElement('canvas');
    darkness.width = VIEW_W;
    darkness.height = VIEW_H;
  }
  const d = darkness.getContext('2d');
  d.globalCompositeOperation = 'source-over';
  d.clearRect(0, 0, VIEW_W, VIEW_H);
  d.fillStyle = `rgba(3, 6, 10, ${DARK})`;
  d.fillRect(0, 0, VIEW_W, VIEW_H);
  d.globalCompositeOperation = 'destination-out';
  for (const l of lights) {
    const cx = Math.round(l.x - camX), cy = Math.round(l.y);
    if (cx < -l.r || cx > VIEW_W + l.r) continue;
    if (l.faulty && (Math.floor(tick / 5) * 7 + Math.round(l.x)) % 23 < 4) continue; // a lamp cutting out
    for (const [part, gone] of DARK_STEPS) {
      const r = Math.round(l.r * part);
      d.fillStyle = `rgba(0, 0, 0, ${gone})`;
      for (let y = -r; y < r; y++) {
        const half = Math.round(Math.sqrt(r * r - (y + 0.5) * (y + 0.5)));
        d.fillRect(cx - half, cy + y, half * 2, 1);
      }
    }
  }
  ctx.drawImage(darkness, 0, 0);
}

// Inside the sandworm: the wall of the gut all round, never still. Ribs of
// muscle run up it, bending and crowding as it squeezes, the whole of it
// swells and slackens like breathing, and slime crawls down it. Drawn in
// blocks of four pixels, from four shades. Invented.
const WORM_SHADES = ['#2a0a12', '#4a1420', '#6a2430', '#8a3a3a', '#a85048'];
function drawWormBackdrop(ctx, camX, tick) {
  const breathe = Math.sin(tick / 45);
  const scroll = camX * 0.5;
  for (let by = 0; by < VIEW_H; by += 4) {
    const squeeze = Math.sin(by / 34 + tick / 28) * 7 + breathe * 3;
    for (let bx = 0; bx < VIEW_W; bx += 4) {
      const u = bx + scroll + squeeze;
      const rib = Math.sin(u / 11 + Math.sin(u / 53) * 2);
      const fold = Math.sin(by / 19 - tick / 60 + u / 70);
      const v = rib * 0.55 + fold * 0.3 + breathe * 0.15;
      ctx.fillStyle = WORM_SHADES[Math.max(0, Math.min(4, Math.floor((v + 1) * 2.5)))];
      ctx.fillRect(bx, by, 4, 4);
    }
  }
  // Slime crawling down.
  ctx.fillStyle = 'rgba(200, 240, 150, 0.25)';
  for (let i = 0; i < 9; i++) {
    const x = (((i * 71 - scroll) % VIEW_W) + VIEW_W) % VIEW_W;
    const y = (tick * (0.2 + (i % 3) * 0.1) + i * 53) % VIEW_H;
    ctx.fillRect(Math.floor(x), Math.floor(y), 2, 6 + (i % 4) * 2);
  }
}

// And over it: the light pulses with it, and the edges are dark.
function drawWormLight(ctx, tick) {
  ctx.fillStyle = `rgba(60, 0, 10, ${0.12 + 0.06 * Math.sin(tick / 45)})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = 'rgba(10, 0, 4, 0.35)';
  ctx.fillRect(0, 0, VIEW_W, 10);
  ctx.fillRect(0, VIEW_H - 10, VIEW_W, 10);
}

// A level with `landmark: 'cube'` has Saigon's cube in its backdrop. It
// comes in from the right once the camera is half way along the level, and
// by the far end it stands CUBE_REST pixels from the left of the screen.
const CUBE_REST = 64;
function cubeOnScreen(level, camX) {
  if (level.landmark !== 'cube') return null;
  const half = (level.pixelWidth - VIEW_W) / 2;
  if (camX <= half) return null;
  return Math.round(VIEW_W - (camX - half) / half * (VIEW_W - CUBE_REST));
}

// A row of ruined towers as 4px-wide columns, so each roofline can be jagged.
function makeSkyline(rand, { minW, maxW, minH, maxH, maxGap }) {
  const columns = [];
  const holes = [];
  let x = 0;
  while (x < 640) {
    const w = 4 * (minW + Math.floor(rand() * (maxW - minW)));
    const h = minH + Math.floor(rand() * (maxH - minH));
    const broken = rand() < 0.85;
    let lost = 0;
    for (let i = 0; i < w; i += 4) {
      if (broken) lost = Math.max(0, Math.min(h * 0.6, lost + (rand() - 0.4) * 16));
      columns.push({ x: x + i, h: Math.round(h - lost) });
    }
    const holeCount = Math.floor(rand() * 4);
    for (let i = 0; i < holeCount; i++) {
      holes.push({ x: x + 2 + Math.floor(rand() * (w - 6)), up: 8 + Math.floor(rand() * (h * 0.35)) });
    }
    x += w + 4 * Math.floor(rand() * maxGap);
  }
  return { columns, holes, width: x };
}

export function makeBackdrop() {
  const rand = makeRng(1050);
  const stars = [];
  for (let i = 0; i < 70; i++) {
    stars.push({ x: rand() * VIEW_W, y: rand() * 110, bright: rand() > 0.8, phase: Math.floor(rand() * 240) });
  }
  return {
    stars,
    far: makeSkyline(rand, { minW: 3, maxW: 8, minH: 50, maxH: 130, maxGap: 4 }),
    near: makeSkyline(rand, { minW: 4, maxW: 10, minH: 20, maxH: 70, maxGap: 6 }),
  };
}

function drawSkyline(ctx, skyline, camX, parallax, color, holeColor) {
  const offset = Math.floor(camX * parallax) % skyline.width;
  for (let pass = 0; pass < 2; pass++) {
    const shift = pass * skyline.width - offset;
    ctx.fillStyle = color;
    for (const c of skyline.columns) {
      const x = c.x + shift;
      if (x > VIEW_W || x + 4 < 0) continue;
      ctx.fillRect(x, HORIZON - c.h, 4, c.h);
    }
    ctx.fillStyle = holeColor; // gaps where the glow shows through
    for (const hole of skyline.holes) {
      const x = hole.x + shift;
      if (x > VIEW_W || x + 3 < 0) continue;
      ctx.fillRect(x, HORIZON - hole.up, 3, 4);
    }
  }
}

// The cube in the heart of Saigon, far off and very large: a building of
// glass with the gate inside it on a raised white platform, and a few large
// blue runes glowing on its faces (chapter 1 notes, building 6). `x` is the
// left edge of its front face on screen. It stands on the horizon between
// the two skylines, so the nearer ruins cover its foot.
const CUBE_W = 112, CUBE_H = 152, CUBE_DEPTH = 26; // the front face, and how far the side and top run back
function drawCube(ctx, x, tick) {
  const top = HORIZON - CUBE_H, d = CUBE_DEPTH;
  // The side and the top, running back up and to the right, a row or column at a time.
  for (let i = 0; i < d; i++) {
    ctx.fillStyle = 'rgba(60, 120, 150, 0.3)';
    ctx.fillRect(x + CUBE_W + i, top - i, 1, CUBE_H);
    ctx.fillStyle = 'rgba(170, 225, 240, 0.34)';
    ctx.fillRect(x + i + 1, top - i - 1, CUBE_W, 1);
  }
  ctx.fillStyle = 'rgba(105, 175, 200, 0.36)';
  ctx.fillRect(x, top, CUBE_W, CUBE_H);

  // Inside, seen through the glass: the platform and the gate standing on it.
  const mid = x + CUBE_W / 2, py = HORIZON - 58;
  ctx.fillStyle = 'rgba(216, 212, 200, 0.6)';
  ctx.fillRect(x + 20, py + 46, CUBE_W - 40, 12);
  ctx.fillStyle = 'rgba(216, 212, 200, 0.4)';
  ctx.fillRect(x + 28, py + 42, CUBE_W - 56, 4);
  ctx.fillStyle = 'rgba(6, 12, 20, 0.75)';
  ctx.fillRect(mid - 15, py, 30, 42);
  ctx.fillStyle = 'rgba(120, 190, 215, 0.55)';
  ctx.fillRect(mid - 11, py + 4, 22, 38);

  // Edges catching the starlight.
  ctx.fillStyle = 'rgba(210, 245, 250, 0.8)';
  ctx.fillRect(x, top, CUBE_W, 1);
  ctx.fillRect(x, top, 1, CUBE_H);
  ctx.fillRect(x + CUBE_W - 1, top, 1, CUBE_H);
  for (let i = 0; i < d; i++) {
    ctx.fillRect(x + i + 1, top - i - 1, 1, 1);
    ctx.fillRect(x + CUBE_W + i, top - i - 1, 1, 1);
  }
  ctx.fillRect(x + d, top - d - 1, CUBE_W, 1);
  ctx.fillRect(x + CUBE_W + d - 1, top - d, 1, CUBE_H);
  // Glints across the front.
  ctx.fillStyle = 'rgba(235, 255, 255, 0.2)';
  for (let i = 0; i < 44; i++) { ctx.fillRect(x + 10 + i, top + 62 - i, 4, 1); ctx.fillRect(x + 30 + i, top + 70 - i, 1, 1); }

  // The runes: three on the front and one on the side, breathing. Each
  // stroke is [x, y, w, h] on a 9 by 12 grid, drawn at twice the size.
  const lit = 0.65 + 0.25 * Math.sin(tick / 45);
  const rune = (rx, ry, strokes) => { for (const [sx, sy, sw, sh] of strokes) ctx.fillRect(rx + sx * 2, ry + sy * 2, sw * 2, sh * 2); };
  ctx.fillStyle = `rgba(90, 176, 255, ${lit})`;
  rune(x + 12, top + 18, [[0, 0, 9, 1], [4, 0, 1, 12], [0, 6, 9, 1], [0, 11, 3, 1], [6, 11, 3, 1]]);
  rune(x + 47, top + 34, [[0, 0, 1, 12], [8, 0, 1, 12], [0, 0, 9, 1], [2, 5, 5, 1], [4, 5, 1, 7]]);
  rune(x + 82, top + 16, [[0, 0, 9, 1], [0, 0, 1, 7], [0, 6, 9, 1], [8, 6, 1, 6], [0, 11, 9, 1], [4, 3, 1, 1]]);
  ctx.fillStyle = `rgba(90, 176, 255, ${lit * 0.7})`;
  rune(x + CUBE_W + 7, top + 30, [[0, 0, 1, 12], [5, -3, 1, 12], [0, 6, 6, 1]]);
}

// `cubeX` is where Saigon's cube stands on screen, or null if it is not in sight.
function drawBackdrop(ctx, backdrop, camX, tick, cubeX = null) {
  // Perpetual starlight: the sun is sealed inside the Nightstar. The only
  // other light is whatever is still radioactive out past the city.
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON);
  sky.addColorStop(0, '#03060a');
  sky.addColorStop(0.45, '#061114');
  sky.addColorStop(0.8, '#0c2e20');
  sky.addColorStop(1, '#1f6a3a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, HORIZON);
  ctx.fillStyle = '#020504'; // below street level: what you see down a hole
  ctx.fillRect(0, HORIZON, VIEW_W, VIEW_H - HORIZON);

  for (const s of backdrop.stars) {
    const twinkle = s.bright && Math.floor((tick + s.phase) / 40) % 6 === 0;
    ctx.fillStyle = twinkle ? '#ffffff' : s.bright ? '#b8d8c8' : '#4a6a60';
    ctx.fillRect(Math.floor(s.x), Math.floor(s.y), 1, 1);
  }

  // The glow itself, drifting slowly as the camera moves and breathing a little.
  const pulse = 0.9 + 0.1 * Math.sin(tick / 50);
  const gx = 170 - camX * 0.06;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(gx, HORIZON, 4, gx, HORIZON, 170);
  glow.addColorStop(0, `rgba(150, 255, 170, ${0.6 * pulse})`);
  glow.addColorStop(0.35, `rgba(70, 220, 110, ${0.28 * pulse})`);
  glow.addColorStop(1, 'rgba(30, 160, 70, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, VIEW_W, HORIZON);
  ctx.restore();

  drawSkyline(ctx, backdrop.far, camX, 0.15, '#082018', '#2a7a44');
  if (cubeX !== null) drawCube(ctx, cubeX, tick);
  drawSkyline(ctx, backdrop.near, camX, 0.4, '#06140f', '#1c5030');
}

// The Sodam Desert: a clear, cold sky and two lines of dunes.
function drawDesertBackdrop(ctx, backdrop, camX, tick) {
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON);
  sky.addColorStop(0, '#02030a');
  sky.addColorStop(0.6, '#081020');
  sky.addColorStop(1, '#16243c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, HORIZON);
  ctx.fillStyle = '#05060c';
  ctx.fillRect(0, HORIZON, VIEW_W, VIEW_H - HORIZON);

  for (const s of backdrop.stars) {
    const twinkle = s.bright && Math.floor((tick + s.phase) / 40) % 6 === 0;
    ctx.fillStyle = twinkle ? '#ffffff' : s.bright ? '#c8d8f0' : '#5a6a88';
    ctx.fillRect(Math.floor(s.x), Math.floor(s.y * 1.6), 1, 1);
  }

  const dunes = (parallax, base, colour, a, b) => {
    ctx.fillStyle = colour;
    for (let x = 0; x < VIEW_W; x += 2) {
      const wx = x + camX * parallax;
      const h = base + 14 * Math.sin(wx / a) + 7 * Math.sin(wx / b + 2);
      ctx.fillRect(x, HORIZON - Math.round(h), 2, Math.round(h));
    }
  };
  dunes(0.12, 46, '#0e1626', 97, 41);
  dunes(0.35, 24, '#141e30', 61, 23);
}

// The pool of light round each lit lantern.
function drawLights(ctx, level, camX, tick) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [i, l] of level.lights.entries()) {
    const x = l.x - camX;
    if (x < -50 || x > VIEW_W + 50) continue;
    const r = 44 + Math.sin(tick / 23 + i) * 2;
    const glow = ctx.createRadialGradient(x, l.y, 2, x, l.y, r);
    glow.addColorStop(0, 'rgba(190, 225, 255, 0.34)');
    glow.addColorStop(0.4, 'rgba(120, 170, 240, 0.12)');
    glow.addColorStop(1, 'rgba(80, 130, 220, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - r, l.y - r, r * 2, r * 2);
  }
  ctx.restore();
}

// The road north runs beside the burning belt. Flashfires travel along the
// land in the distance in three bands, each going the other way from the
// one behind it, the way the belt's rows alternate on the map. Their glow is the
// only light, so the sky is red at the horizon and the foreground is tinted
// red (drawFireCast).
const FIRE_BANDS = [
  // parallax, ground height at the horizon, hill size, colour, distance between
  // fires, length of a fire, speed and direction, flame size
  { parallax: 0.05, base: 58, amp: 6, colour: '#160605', period: 64, length: 22, speed: 0.12, flame: 0.4 },
  { parallax: 0.12, base: 42, amp: 9, colour: '#1e0806', period: 96, length: 34, speed: -0.22, flame: 0.7 },
  { parallax: 0.35, base: 20, amp: 7, colour: '#2a0b07', period: 150, length: 54, speed: 0.38, flame: 1.1 },
];

// A number in [0, 1) that changes with each of its arguments, for flicker.
function noise(a, b) {
  const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

function drawBurningBackdrop(ctx, backdrop, camX, tick) {
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON);
  sky.addColorStop(0, '#040203');
  sky.addColorStop(0.5, '#0e0406');
  sky.addColorStop(0.85, '#2c0906');
  sky.addColorStop(1, '#5c1608');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, HORIZON);
  ctx.fillStyle = '#080302';
  ctx.fillRect(0, HORIZON, VIEW_W, VIEW_H - HORIZON);

  // Smoke hides the stars low down.
  for (const s of backdrop.stars) {
    if (s.y > 70) continue;
    const twinkle = s.bright && Math.floor((tick + s.phase) / 40) % 6 === 0;
    ctx.fillStyle = twinkle ? '#f0d0c8' : s.bright ? '#a07870' : '#4a2a28';
    ctx.fillRect(Math.floor(s.x), Math.floor(s.y), 1, 1);
  }

  const flick = Math.floor(tick / 4);
  for (const band of FIRE_BANDS) {
    const off = camX * band.parallax;
    const ground = (x) => band.base + band.amp * Math.sin((x + off) / 53) + band.amp * 0.5 * Math.sin((x + off) / 21 + 2);

    // Each fire's place along the band, on screen: it travels, and the
    // pattern repeats every `period` pixels.
    const span = band.period * Math.ceil((VIEW_W + band.length * 2) / band.period);
    const fires = [];
    for (let i = 0; i * band.period < span; i++) {
      let x = (i * band.period + tick * band.speed - off) % span;
      if (x < 0) x += span;
      fires.push({ x: x - band.length, i });
    }

    // The glow over each fire, behind the hills.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const f of fires) {
      const cx = f.x + band.length / 2, r = band.length * 1.4;
      const pulse = 0.8 + 0.2 * noise(f.i, flick);
      const glow = ctx.createRadialGradient(cx, HORIZON - band.base, 2, cx, HORIZON - band.base, r);
      glow.addColorStop(0, `rgba(255, 110, 40, ${0.32 * band.flame * pulse})`);
      glow.addColorStop(1, 'rgba(255, 60, 20, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - r, HORIZON - band.base - r, r * 2, r * 2);
    }
    ctx.restore();

    ctx.fillStyle = band.colour;
    for (let x = 0; x < VIEW_W; x += 2) {
      const h = Math.round(ground(x));
      ctx.fillRect(x, HORIZON - h, 2, h);
    }

    // The flames: tallest at the leading edge, dying back to embers behind.
    const ahead = band.speed > 0 ? 1 : -1;
    for (const f of fires) {
      for (let c = 0; c < band.length; c += 2) {
        const x = Math.round(f.x + c);
        if (x < -2 || x > VIEW_W) continue;
        const lead = ahead > 0 ? c / band.length : 1 - c / band.length; // 1 at the front
        const n = noise(f.i * 97 + c, flick);
        const h = Math.max(1, Math.round(band.flame * (1 + lead * 9 * (0.5 + n))));
        const top = HORIZON - Math.round(ground(x)) - h;
        ctx.fillStyle = lead < 0.25 ? '#7a1a0c' : '#e8501c';
        ctx.fillRect(x, top, 2, h);
        if (h > 3) {
          ctx.fillStyle = n > 0.5 ? '#ffd060' : '#ff9a3a';
          ctx.fillRect(x, top, 2, Math.max(1, Math.round(h / 3)));
        }
      }
    }
  }
}

// ---- the Epsilon encampment ----
// Inside the camouflage field (camp.js): the burning land outside, as on
// the road north, seen through the field, which hangs over the whole camp
// like a dome of shimmer. Bands of pale light crawl up it, and its rim
// shows where it meets the sky. In front of that, rows of tents, dark
// against it, with crystal light showing through a seam here and there.
// Invented, to Doug's brief (2026-11-17).
const FIELD_RIM = 26;         // how far below the top of the screen the dome's rim is at its highest
const TENT_ROWS = [
  // parallax, how far back from the horizon the row stands, tent width and height, gap, colour, seed
  { parallax: 0.2, base: 16, w: 26, h: 20, gap: 10, colour: '#1a0608', seed: 17 },
  { parallax: 0.45, base: 0, w: 40, h: 30, gap: 18, colour: '#2a080a', seed: 41 },
];

function drawCampBackdrop(ctx, backdrop, camX, tick) {
  drawBurningBackdrop(ctx, backdrop, camX, tick);

  // The field: a violet tint over everything beyond it, under a rim.
  const rim = (x) => FIELD_RIM + 0.0022 * (x - VIEW_W / 2) ** 2;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let x = 0; x < VIEW_W; x += 2) {
    const top = Math.round(rim(x));
    ctx.fillStyle = 'rgba(70, 40, 90, 0.35)';
    ctx.fillRect(x, top, 2, HORIZON - top);
    // Bands of shimmer crawling up it, broken up along their length.
    for (let y = top + 2; y < HORIZON; y += 3) {
      const n = noise(Math.floor((y + tick * 0.4) / 9), Math.floor((x + camX * 0.1) / 6));
      if (n < 0.86) continue;
      ctx.fillStyle = n > 0.96 ? 'rgba(230, 210, 255, 0.5)' : 'rgba(150, 110, 190, 0.35)';
      ctx.fillRect(x, y, 2, 1);
    }
    ctx.fillStyle = `rgba(200, 170, 240, ${0.45 + 0.25 * Math.sin(tick / 9 + x / 13)})`;
    ctx.fillRect(x, top, 2, 1);
  }
  ctx.restore();

  // The tents, a row far back and a row nearer, each a peak on poles.
  for (const row of TENT_ROWS) {
    const span = row.w + row.gap;
    const off = Math.floor(camX * row.parallax);
    for (let i = Math.floor(off / span) - 1; i * span - off < VIEW_W + span; i++) {
      const x = i * span - off, foot = HORIZON - row.base;
      const h = row.h + Math.round(noise(i, row.seed) * 6);
      ctx.fillStyle = row.colour;
      for (let c = 0; c < row.w; c += 2) {
        const up = Math.round(h * (1 - Math.abs(c - row.w / 2) / (row.w / 2)) ** 0.6);
        ctx.fillRect(x + c, foot - up, 2, up);
      }
      if (noise(i, row.seed + 3) > 0.6) {
        // Crystal light through the seam.
        ctx.fillStyle = noise(i, Math.floor(tick / 30)) > 0.2 ? '#6a2a2a' : '#8a3a34';
        ctx.fillRect(x + Math.floor(row.w / 2), foot - Math.round(h * 0.6), 1, Math.round(h * 0.6));
      }
    }
  }
}

// The foreground catches the firelight, on the road north and wherever else
// the land outside is burning.
function drawFireCast(ctx, tick, strength = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const a = (0.2 + 0.025 * Math.sin(tick / 7) * Math.sin(tick / 17)) * strength;
  const cast = ctx.createLinearGradient(0, 60, 0, VIEW_H);
  cast.addColorStop(0, 'rgba(255, 80, 30, 0)');
  cast.addColorStop(0.4, `rgba(255, 80, 30, ${a * 0.6})`);
  cast.addColorStop(1, `rgba(255, 80, 30, ${a})`);
  ctx.fillStyle = cast;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.restore();
}

// ---- Molunis ----
// The surface: a clouded sky that flashes without end over red sand, empty
// of life (chapter 3 and 4 notes), with a few of the map's domes far off.
// It is what is behind a fight out on the sand, and what is seen through
// the concourse's glass.
const SAND_LINE = 150; // where the sand meets the sky
function drawMolunisSurface(ctx, camX, tick) {
  // The sky flashes in bursts: about a quarter of the time one bank of cloud
  // is lit from inside, and now and then the whole sky goes.
  const beat = Math.floor(tick / 6);
  const roll = ((beat * 2654435761) >>> 0) % 100;
  const litBank = roll < 26 ? roll % 7 : -1, wholeSky = roll < 3;
  const bands = wholeSky ? ['#3a1218', '#501a22', '#68242c', '#803038'] : ['#12060a', '#220a10', '#36101a', '#501a22'];
  for (const [i, colour] of bands.entries()) {
    ctx.fillStyle = colour;
    ctx.fillRect(0, i * 38, VIEW_W, i === bands.length - 1 ? HORIZON - i * 38 : 38); // the last runs down behind the dunes
  }
  for (let i = 0; i < 7; i++) {
    const span = 7 * 84;
    const x0 = ((i * 84 - camX * 0.04) % span + span) % span - 84;
    const y0 = 14 + (i * 37) % 70;
    const lit = i === litBank || wholeSky;
    for (let j = 0; j < 8; j++) {
      const lump = Math.round(Math.sin(j * 1.7 + i * 2.3) * 5);
      ctx.fillStyle = lit ? '#9a4252' : i % 2 ? '#2a0a12' : '#1c080c';
      ctx.fillRect(Math.round(x0) + j * 12, y0 + lump, 16, 14 - lump);
      if (lit && j > 1 && j < 6) {
        ctx.fillStyle = '#d89aa8';
        ctx.fillRect(Math.round(x0) + j * 12 + 3, y0 + lump + 5, 8, 4);
      }
    }
  }

  // Sand: a far line of dunes and a near one, and what stands out there.
  const dune = (parallax, base, colour, a, b) => {
    ctx.fillStyle = colour;
    for (let x = 0; x < VIEW_W; x += 2) {
      const wx = x + camX * parallax;
      const h = Math.round(a * Math.sin(wx / 41) + b * Math.sin(wx / 13 + 1));
      ctx.fillRect(x, base - h, 2, HORIZON - base + h);
    }
  };
  dune(0.08, SAND_LINE, wholeSky ? '#a03a28' : '#7a2a1c', 6, 2);
  for (const [i, wx] of [150, 430, 760].entries()) {
    // An abandoned dome, half sunk.
    const x = Math.round(wx - camX * 0.08), r = 9 + (i % 2) * 4;
    for (let k = 0; k < r; k++) {
      const half = Math.round(Math.sqrt(r * r - k * k));
      ctx.fillStyle = k > r * 0.6 ? '#8a7a74' : '#6a5a56';
      ctx.fillRect(x - half, SAND_LINE - 2 - k, half * 2, 1);
    }
    ctx.fillStyle = '#3a2a28';
    ctx.fillRect(x - 1, SAND_LINE - 2 - r, 1, r); // a rib
  }
  dune(0.2, SAND_LINE + 26, wholeSky ? '#c04c30' : '#a03c26', 5, 3);
  ctx.fillStyle = '#c85a38'; // wind ripples
  for (let i = 0; i < 26; i++) {
    const wx = i * 53 + (i % 3) * 17;
    const x = ((wx - camX * 0.2) % 520 + 520) % 520 - 20;
    ctx.fillRect(Math.round(x), SAND_LINE + 34 + (i * 7) % 22, 7 + (i % 3) * 3, 1);
  }

  ctx.fillStyle = '#08080a'; // below the ground
  ctx.fillRect(0, HORIZON, VIEW_W, VIEW_H - HORIZON);
}

// The concourse: the surface, seen through the hall's glass, and then the
// two stretches of wall the level leaves bare for the game to draw: the
// alcove the gate stands in at the near end, and the tall grey room at the
// far end with the Forge in it.
function drawConcourseBackdrop(ctx, level, camX, tick) {
  drawMolunisSurface(ctx, camX, tick);

  if (level.gate) {
    // The gate's alcove: white wall, and the gate on its platform, still lit.
    const right = 4 * TILE - camX;
    if (right > 0) {
      ctx.fillStyle = '#d8d4c8';
      ctx.fillRect(0, 2 * TILE, right, HORIZON - 2 * TILE);
      drawGate(ctx, level.gate.x - camX, tick);
    }
  }
  if (level.forge) {
    const x0 = level.forge.roomX - camX;
    if (x0 < VIEW_W) {
      // Tall, grey, with no windows and nothing on its walls.
      ctx.fillStyle = '#34363c';
      ctx.fillRect(x0, TILE, VIEW_W - x0, HORIZON - TILE);
      ctx.fillStyle = '#2a2c32';
      for (let x = x0 + 40; x < VIEW_W; x += 48) ctx.fillRect(x, TILE, 1, HORIZON - TILE);
      ctx.fillRect(x0, 96, VIEW_W - x0, 1);
      // The massive gate in its far wall, shut: plates from floor to roof.
      const gx = level.forge.x + 96 - camX;
      for (let y = 40; y < HORIZON; y += 12) {
        ctx.fillStyle = '#6a707a';
        ctx.fillRect(gx, y, 56, 12);
        ctx.fillStyle = '#9aa0aa';
        ctx.fillRect(gx, y, 56, 1);
        ctx.fillStyle = '#3a4048';
        ctx.fillRect(gx, y + 11, 56, 1);
      }
      ctx.fillStyle = '#1a1c22';
      ctx.fillRect(gx - 3, 36, 3, HORIZON - 36);
      ctx.fillRect(gx - 3, 36, 62, 4);
      drawForge(ctx, level.forge.x - camX, tick);
      // The golden archway between the hall and this room, seen edge on.
      ctx.fillStyle = '#b8862a';
      ctx.fillRect(x0 - 5, 2 * TILE, 10, HORIZON - 2 * TILE);
      ctx.fillStyle = '#f0c858';
      ctx.fillRect(x0 - 5, 2 * TILE, 3, HORIZON - 2 * TILE);
      ctx.fillStyle = '#7a5818';
      ctx.fillRect(x0 + 4, 2 * TILE, 1, HORIZON - 2 * TILE);
      ctx.fillStyle = '#f0c858';
      ctx.fillRect(x0 - 8, 2 * TILE, 16, 5);
      ctx.fillRect(x0 - 8, HORIZON - 5, 16, 5);
    }
  }
}

// The gate the party came in by, at `x` (its middle): a dark ring on a white
// platform with the way through still shimmering in it.
function drawGate(ctx, x, tick) {
  const w = 36, h = 60, top = HORIZON - 6 - h;
  ctx.fillStyle = '#f4f2ea';
  ctx.fillRect(x - 26, HORIZON - 6, 52, 6);
  ctx.fillStyle = '#a8a498';
  ctx.fillRect(x - 26, HORIZON - 1, 52, 1);
  ctx.fillStyle = '#1a2030';
  ctx.fillRect(x - w / 2, top, w, h);
  ctx.fillStyle = '#3a4660';
  ctx.fillRect(x - w / 2, top, w, 1);
  ctx.fillRect(x - w / 2, top, 1, h);
  ctx.fillStyle = '#2a8ab0';
  ctx.fillRect(x - w / 2 + 4, top + 4, w - 8, h - 4);
  for (let y = 0; y < h - 4; y += 3) {
    const shift = Math.round(Math.sin((tick + y * 5) / 14) * 3);
    ctx.fillStyle = (y / 3 + Math.floor(tick / 8)) % 4 === 0 ? '#d8f8ff' : '#5ad8ff';
    ctx.fillRect(x - w / 2 + 6 + shift, top + 5 + y, w - 14, 1);
  }
}

// The Forge, at `x` (its middle): over twenty yards of metal scaffold
// twisting up into the air, hung with instruments, on supports that grip the
// floor like roots, with a small console to its right (chapter 3 notes,
// which also call it a Source). It stands behind everything, like the cube.
const FORGE_H = 184;
function drawForge(ctx, x, tick) {
  const base = HORIZON, top = base - FORGE_H;
  // The roots: heavy struts stepping down and out into the floor.
  for (const side of [-1, 1]) {
    for (const [reach, rise, thick] of [[64, 30, 5], [44, 44, 4], [24, 54, 4]]) {
      for (let i = 0; i <= reach; i += 2) {
        const y = base - rise + Math.round(rise * (i / reach) ** 1.6);
        ctx.fillStyle = '#4a4e58';
        ctx.fillRect(x + side * (8 + i) - 1, y, 3, thick);
        ctx.fillStyle = '#8a909a';
        ctx.fillRect(x + side * (8 + i) - 1, y, 3, 1);
      }
    }
  }
  // The light inside it, breathing.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const pulse = 0.6 + 0.25 * Math.sin(tick / 40);
  const glow = ctx.createRadialGradient(x, base - 80, 4, x, base - 80, 70);
  glow.addColorStop(0, `rgba(255, 200, 120, ${0.5 * pulse})`);
  glow.addColorStop(0.5, `rgba(120, 200, 255, ${0.16 * pulse})`);
  glow.addColorStop(1, 'rgba(60, 120, 200, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 80, top, 160, FORGE_H);
  ctx.restore();
  // Three scaffolds winding round each other, wide at the foot and drawing
  // in toward the top. One behind is darker than one in front.
  for (let y = base - 4; y >= top; y -= 2) {
    const up = (base - y) / FORGE_H;
    const reach = 30 - 20 * up;
    const turn = (base - y) / 21;
    const strands = [0, 1, 2].map((k) => ({ at: Math.sin(turn + k * 2.094), front: Math.cos(turn + k * 2.094) }));
    strands.sort((a, b) => a.front - b.front);
    for (const st of strands) {
      ctx.fillStyle = st.front > 0.3 ? '#c8ccd4' : st.front > -0.3 ? '#8a909a' : '#5a606a';
      ctx.fillRect(Math.round(x + st.at * reach) - 2, y, 4, 2);
    }
    // A tie across, every so often.
    if ((base - y) % 16 === 0) {
      ctx.fillStyle = '#6a707a';
      ctx.fillRect(Math.round(x - reach), y, Math.round(reach * 2), 1);
    }
  }
  // Instruments along it: small housings, each with a light of its own.
  for (let i = 0; i < 9; i++) {
    const y = base - 22 - i * 18, up = (base - y) / FORGE_H;
    const at = Math.round(x + Math.sin(i * 2.4) * (26 - 18 * up));
    ctx.fillStyle = '#2a2e3a';
    ctx.fillRect(at - 3, y - 2, 7, 6);
    ctx.fillStyle = '#5a606a';
    ctx.fillRect(at - 3, y - 2, 7, 1);
    const on = Math.floor(tick / (10 + i * 3) + i) % 3 !== 0;
    ctx.fillStyle = on ? ['#ff5a3c', '#7ae8ff', '#ffd040'][i % 3] : '#16121f';
    ctx.fillRect(at - 1, y, 2, 2);
  }
  // The console: symbols that never stop moving sideways.
  const cx = Math.round(x + 46), cy = base - 20;
  ctx.fillStyle = '#4a4e58';
  ctx.fillRect(cx + 5, cy + 8, 4, 12);
  ctx.fillStyle = '#1a2030';
  ctx.fillRect(cx, cy, 14, 9);
  ctx.fillStyle = '#7ae8ff';
  for (let i = 0; i < 4; i++) ctx.fillRect(cx + 1 + ((i * 4 + Math.floor(tick / 6)) % 12), cy + 2 + (i % 2) * 3, 2, 2);
}

// Out of the windows of the ship on its way up to Soltaris (level.js,
// buildDeck): black, and stars streaming past to the left, since the bow is
// on the right, the nearer ones faster, brighter and longer. They are so far
// off that walking about hardly moves them: when it did, walking left sent
// them the wrong way (Doug, 2026-12-25). Invented.
const SPACE_STARS = (() => {
  const rand = makeRng(9917);
  return Array.from({ length: 520 }, () => ({ x: rand() * 1024, y: rand() * VIEW_H, near: Math.floor(rand() * 3) }));
})();
const SPACE_COLOURS = ['#3a4468', '#8a98b8', '#ffffff'];
function drawSpace(ctx, camX, tick) {
  ctx.fillStyle = '#01010a';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (const s of SPACE_STARS) {
    const speed = [0.04, 0.12, 0.3][s.near], parallax = 0.02;
    const x = ((((s.x - tick * speed - camX * parallax) % 1024) + 1024) % 1024);
    if (x >= VIEW_W) continue;
    ctx.fillStyle = SPACE_COLOURS[s.near];
    ctx.fillRect(Math.floor(x), Math.floor(s.y), [1, 2, 4][s.near], 1);
  }
}

// Out of the same windows with the ship still on the pad at the ancient
// port, and lifting off (level.js, buildDeck, `landed`): the burning land,
// and the broken edge of the pad in front of it. `level.risen` is how far
// the land has dropped; the pad, being near, drops much faster. Doug's brief
// (2026-12-25); how it looks is invented.
const PAD_TOP = 172, PAD_NEAR = 3.2;
function drawLiftoff(ctx, level, backdrop, camX, tick) {
  const drop = Math.round(level.risen);
  ctx.fillStyle = '#040203';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.translate(0, drop);
  drawBurningBackdrop(ctx, backdrop, camX * 0.3, tick);
  ctx.restore();
  const pad = PAD_TOP + Math.round(level.risen * PAD_NEAR);
  if (pad > VIEW_H) return;
  // Slabs of concrete, a few of them heaved up, their edges catching the fires.
  for (let x = 0; x < VIEW_W; x += 8) {
    const up = Math.floor(noise(Math.floor(x / 8), 5) * 3) * (noise(Math.floor(x / 24), 9) > 0.6 ? 4 : 1);
    ctx.fillStyle = '#1a1012';
    ctx.fillRect(x, pad - up, 8, VIEW_H - pad + up);
    ctx.fillStyle = '#5a2418';
    ctx.fillRect(x, pad - up, 7, 1);
  }
}

// Under Saigon there is no sky: earth above, and dark behind the tunnel
// wall. The only light is starlight where the roof has fallen in.
function drawSubwayBackdrop(ctx) {
  ctx.fillStyle = '#020403';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawBeams(ctx, level, camX, tick) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [i, b] of level.beams.entries()) {
    const x = b.x - camX;
    if (x + b.w < -20 || x > VIEW_W + 20) continue;
    const a = 0.16 + 0.02 * Math.sin(tick / 37 + i);
    const beam = ctx.createLinearGradient(0, 0, 0, HORIZON);
    beam.addColorStop(0, `rgba(170, 230, 190, ${a * 0.4})`);
    beam.addColorStop(1, `rgba(170, 230, 190, ${a})`);
    ctx.fillStyle = beam;
    ctx.fillRect(x, 0, b.w, HORIZON);
    // A pool where it lands, spilling a little to either side.
    const pool = ctx.createRadialGradient(x + b.w / 2, HORIZON, 2, x + b.w / 2, HORIZON, b.w);
    pool.addColorStop(0, `rgba(170, 230, 190, ${a})`);
    pool.addColorStop(1, 'rgba(170, 230, 190, 0)');
    ctx.fillStyle = pool;
    ctx.fillRect(x - b.w / 2, HORIZON - b.w, b.w * 2, b.w);
  }
  ctx.restore();
}

// Everything in the foreground picks up a little of the green from behind.
function drawGlowCast(ctx) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const cast = ctx.createLinearGradient(0, 40, 0, VIEW_H);
  cast.addColorStop(0, 'rgba(50, 220, 100, 0)');
  cast.addColorStop(1, 'rgba(50, 220, 100, 0.14)');
  ctx.fillStyle = cast;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.restore();
}

// Inside the communications tower at the ancient port (level.js,
// buildTower): the burning land seen through the windows. The higher the
// party climbs, the further down the window the horizon sits.
const TOWER_DROP = 0.05; // pixels the horizon sinks for each pixel climbed
function drawTowerBackdrop(ctx, level, backdrop, camX, tick, camY) {
  const climbed = level.pixelHeight - VIEW_H - camY;
  const drop = Math.round(climbed * TOWER_DROP);
  ctx.fillStyle = '#040203';
  ctx.fillRect(0, 0, VIEW_W, drop);
  ctx.save();
  ctx.translate(0, drop);
  drawBurningBackdrop(ctx, backdrop, camX * 0.5, tick);
  ctx.restore();
}

// The roof of the tower: the burning land a long way down, and the sky over
// it full of the Returners' ships, dark against the smoke, with their
// landing lights blinking. They hang there, drifting, and come lower as the
// fight goes on. Invented, to Doug's brief (2026-11-22).
const ROOF_RISE = 44;     // the horizon is this much higher than in a street: the land is seen from above
const ROOF_SHIPS = [
  // where it hangs (x across a wider sky, y), how big, how fast it drifts, its lights' timing
  { x: 20, y: 46, size: 9, drift: 0.02, phase: 0 },
  { x: 95, y: 24, size: 6, drift: -0.015, phase: 17 },
  { x: 170, y: 62, size: 14, drift: 0.03, phase: 31 },
  { x: 250, y: 34, size: 7, drift: -0.025, phase: 9 },
  { x: 330, y: 80, size: 20, drift: 0.035, phase: 23 },
  { x: 400, y: 18, size: 5, drift: 0.01, phase: 41 },
];
function drawRoofBackdrop(ctx, backdrop, camX, tick) {
  ctx.save();
  ctx.translate(0, -ROOF_RISE);
  drawBurningBackdrop(ctx, backdrop, camX * 0.3, tick);
  ctx.restore();
  ctx.fillStyle = '#080302';
  ctx.fillRect(0, VIEW_H - ROOF_RISE, VIEW_W, ROOF_RISE);
  const span = VIEW_W + 200;
  for (const ship of ROOF_SHIPS) {
    let x = (ship.x + tick * ship.drift - camX * (0.04 + ship.size * 0.006)) % span;
    if (x < 0) x += span;
    x -= 100;
    const y = ship.y + Math.min(30, tick / 600) + Math.sin((tick + ship.phase * 20) / 140) * 2;
    drawShip(ctx, Math.round(x), Math.round(y), ship.size, tick + ship.phase);
  }
}

// A Returner ship seen from below and a little to the side: a long dark
// wedge with a fin, `size` pixels from the middle to each wingtip, and its
// landing lights, red at the wingtips and white under the belly, blinking
// out of step.
function drawShip(ctx, x, y, size, t) {
  // The hull, black against the smoke, its underside catching the firelight.
  for (let i = -size; i <= size; i++) {
    const thick = Math.max(1, Math.round((size - Math.abs(i)) * 0.4));
    const top = y - Math.round(Math.abs(i) * 0.18);
    ctx.fillStyle = '#100e14';
    ctx.fillRect(x + i, top, 1, thick);
    ctx.fillStyle = '#4a2018';
    ctx.fillRect(x + i, top + thick, 1, 1);
  }
  ctx.fillStyle = '#100e14';
  ctx.fillRect(x - 1, y - Math.ceil(size * 0.4), 3, Math.ceil(size * 0.4)); // the fin
  ctx.fillStyle = '#3a3846';
  ctx.fillRect(x - size, y - Math.round(size * 0.18), size * 2 + 1, 1);    // the wings' leading edge
  // Engines, a dull glow under it.
  ctx.fillStyle = 'rgba(255, 140, 60, 0.35)';
  ctx.fillRect(x - Math.round(size * 0.4), y + Math.round(size * 0.4) + 1, 2, 1);
  ctx.fillRect(x + Math.round(size * 0.4) - 1, y + Math.round(size * 0.4) + 1, 2, 1);
  const blink = (every, on, off) => (t + off) % every < on;
  const dot = size > 9 ? 2 : 1, wing = y - Math.round(size * 0.18);
  if (blink(50, 7, 0)) { ctx.fillStyle = '#ff3a2a'; ctx.fillRect(x - size - dot + 1, wing, dot, dot); }
  if (blink(50, 7, 25)) { ctx.fillStyle = '#ff3a2a'; ctx.fillRect(x + size, wing, dot, dot); }
  if (blink(70, 5, 12)) {
    const by = y + Math.max(1, Math.round(size * 0.4));
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, by, dot, dot);
    if (size > 9) {
      // A big one near enough for its lights to throw a little glow.
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fillRect(x - 2, by - 1, 6, 4);
    }
  }
}
