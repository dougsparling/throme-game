import { TILE, T, AREAS, buildAmbush, buildDroneAmbush, buildRaid, makeRng } from './level.js';
import { Player, SHOTGUN_MAG, SHOTGUN_RELOAD } from './player.js';
import { CHARACTERS, STARTING_PARTY } from './characters.js';
import { SwapMenu } from './menu.js';
import { World, drawCrystal } from './world.js';
import { Overworld, THROME, RAID_FLED_COOL } from './overworld.js';
import { MOLUNIS } from './molunis.js';
import { Music } from './music.js';
import { sfx } from './sfx.js';
import { Story, BEATS, LINE_PAGES, RESCUES, TERMINALS } from './story.js';
import { loadGame, saveGame, clearGame } from './save.js';
import { DevTools } from './devtools.js';
import { drawText, drawCentred, wrapText, textWidth } from './font.js';
import { drawLogo, LOGO_W } from './title.js';
import { HELP, HELP_BACK, GAME_OVER, TITLE, STORY_PROMPT, AREA, MAP, VILLAGE, ROSTER, GATE, PLACES, PAUSE } from './text.js';

// NES resolution. With a keyboard the canvas is scaled up by whole numbers
// in CSS. On a touch screen it fills the height of the page (or the width,
// if that runs out first), whole number or not: a phone's pixels are small
// enough that the uneven ones do not show, and the height is too scarce to
// leave any of it unused.
const VIEW_W = 256, VIEW_H = 240;
const STEP = 1000 / 60;
const HORIZON = 13 * TILE;

const canvas = document.getElementById('screen');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

const touch = { used: false }; // the page is being played by touch: see "touch"
function fitCanvas() {
  const fit = Math.min(window.innerWidth / VIEW_W, (window.innerHeight - (touch.used ? 0 : 40)) / VIEW_H);
  const scale = touch.used ? fit : Math.max(1, Math.floor(fit));
  canvas.style.width = `${VIEW_W * scale}px`;
  canvas.style.height = `${VIEW_H * scale}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`failed to load ${src}`));
    img.src = src;
  });
}

// ---- input ---------------------------------------------------------------

const KEYS = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  KeyZ: 'jump', Space: 'jump',
  KeyX: 'attack', ShiftLeft: 'attack', ShiftRight: 'attack',
  KeyR: 'reload',
  Enter: 'menu', Tab: 'menu',
  Escape: 'cancel',
  KeyH: 'help',
  KeyP: 'squad',
};
// The game is played with the directions and three buttons, the way a pad
// would have them (Doug's direction, 2026-11-12):
//   attack  the primary button. In an area it attacks; everywhere else it
//           chooses, confirms, turns the page, and on the map enters a place.
//   jump    the secondary button. In an area it jumps; everywhere else it
//           goes back, skips the rest of the story pages, and on the map
//           during a raid changes to the other party.
//   menu    start. In an area it is the swap menu and nothing else; on the
//           map it opens a menu with the swap, the help, mute and full screen.
// The rest are extras the keyboard has and a pad does not: Escape goes back
// as jump does, Enter and Tab (start) also choose in a menu, H is the help
// from anywhere, M mutes, P changes party, and R reloads Thomas's shotgun
// early (it reloads by itself when it is empty).
//
// Held state per action, plus `pressed`: actions that went down since the
// last update tick. `jumpPressed` is the same idea for jumping (jump or up).
// `aim` is the point under the mouse in level pixels, or null until the
// mouse has moved over the canvas. The left button is the attack button.
const input = {
  aim: null,
  left: false, right: false, up: false, down: false, jump: false, attack: false, reload: false, menu: false, cancel: false,
  jumpPressed: false,
  pressed: {},
};

const music = new Music();

function releaseAllKeys() {
  for (const action of Object.values(KEYS)) input[action] = false;
  input.jumpPressed = false;
}

// An action goes down. Up is also jump, on the keyboard and on the touch pad.
function press(action) {
  input.pressed[action] = true;
  if (action === 'jump' || action === 'up') input.jumpPressed = true;
  input[action] = true;
}

window.addEventListener('keydown', (e) => {
  music.unlock(); sfx.attach(music); // browsers only allow sound once a key has been pressed
  // Leave the browser's own shortcuts alone. Cmd+R is "reload the page", not
  // "reload the shotgun": taking it both blocks the page reload and, because
  // macOS sends no key-up for a key released while Cmd is held, leaves the
  // game thinking the key is still down.
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code === 'KeyM' && !e.repeat) music.toggleMute();
  const action = KEYS[e.code];
  if (!action) return;
  e.preventDefault();
  if (e.repeat) return;
  press(action);
});
window.addEventListener('keyup', (e) => {
  // Key-ups can go missing while Cmd is down, so letting go of it lets go of everything.
  if (e.key === 'Meta') releaseAllKeys();
  const action = KEYS[e.code];
  if (action) input[action] = false;
});
// Where the mouse is on the canvas, in game pixels.
const mouse = { x: 0, y: 0, seen: false };
function trackMouse(e) {
  const box = canvas.getBoundingClientRect();
  mouse.x = (e.clientX - box.left) * VIEW_W / box.width;
  mouse.y = (e.clientY - box.top) * VIEW_H / box.height;
  mouse.seen = true;
}
// Pointer events, and only the mouse's: a finger on the canvas does nothing.
canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') trackMouse(e); });
canvas.addEventListener('pointerdown', (e) => {
  music.unlock(); sfx.attach(music);
  if (e.pointerType !== 'mouse' || e.button !== 0) return;
  e.preventDefault();
  trackMouse(e);
  input.attack = true;
  input.pressed.attack = true;
});
window.addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse' && e.button === 0) input.attack = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// ---- touch -----------------------------------------------------------------
//
// On a touch screen the page shows controls over its edges (index.html):
// a direction pad on the left; on the right a jump button and the stick,
// which is the attack button and the aim in one; and start in the corner. Each control follows the finger that went down on it,
// so any number can be held at once. Doug's brief (2026-11-12).
//
// The stick: a finger down on it is the attack button held, and where the
// finger is from where it went down is the aim, the way the mouse is. The
// further it is dragged (up to STICK_FULL), the further off the aim point
// is: from AIM_NEAR pixels from whoever is on screen to the edge of the
// screen that way, so that anything in view can be aimed at. So that
// the first shot is not wasted, the attack does not start until the finger
// has moved STICK_DEAD or STICK_WAIT milliseconds have gone by. A finger
// that never moves, a tap included, aims at the nearest enemy in view (one
// with a clear line to it, if there is one), or straight ahead. The aim
// stays put for AIM_LINGER ticks after the finger lifts: Jasper throws on
// letting go, and the thumb has to leave the stick to jump.
const STICK_DEAD = 10, STICK_FULL = 52; // CSS pixels
const STICK_WAIT = 90, TAP_HOLD = 70;   // milliseconds; a tap holds the attack this long
const AIM_NEAR = 36, AIM_FAR = 120, AIM_LINGER = 24;
const PAD_DEAD = 14;                    // CSS pixels from the middle of the pad before it reads a direction
const stick = { held: false, dragged: false, firing: false, dx: 0, dy: 0, ax: 0, ay: 0, linger: 0, timer: 0 };

function useTouch() {
  if (touch.used) return;
  touch.used = true;
  document.body.classList.add('touch');
  mouse.seen = false;
  fitCanvas();
}
if (window.matchMedia('(hover: none) and (pointer: coarse)').matches) useTouch();
window.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch') return;
  music.unlock(); sfx.attach(music);
  useTouch();
}, true);
// A browser lets sound start only in answer to something the player did,
// and what counts differs: a key going down does, but a finger only counts
// as it lifts, not as it lands. So every kind of press tries, both ends.
for (const type of ['pointerup', 'touchend', 'click', 'keyup']) {
  window.addEventListener(type, () => { music.unlock(); sfx.attach(music); }, true);
}

// Have `el` follow the finger that goes down on it: `down` and `move` get
// the event, `up` is called when it lifts or the browser takes it away.
function followFinger(el, down, move, up) {
  let id = null;
  el.addEventListener('pointerdown', (e) => {
    if (id !== null) return;
    id = e.pointerId;
    try { el.setPointerCapture(id); } catch { /* not every browser will for every pointer */ }
    e.preventDefault();
    el.classList.add('on');
    down(e);
  });
  el.addEventListener('pointermove', (e) => { if (e.pointerId === id && move) move(e); });
  const end = (e) => {
    if (e.pointerId !== id) return;
    id = null;
    el.classList.remove('on');
    up();
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}

const touchRoot = document.getElementById('touch');
// Safari would otherwise zoom on a double tap or a pinch, and scroll on a drag.
touchRoot.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
document.addEventListener('gesturestart', (e) => e.preventDefault());

for (const el of touchRoot.querySelectorAll('[data-action]')) {
  const action = el.dataset.action;
  followFinger(el, () => press(action), null, () => { input[action] = false; });
}

// Full screen, and back (the map's menu). Not every browser can: Safari on
// a phone cannot. A browser only allows it in answer to a press, and to a
// finger only as it lifts, so if it is refused it is tried once more as
// the next finger comes up.
const canFullscreen = !!document.documentElement.requestFullscreen;
let fullscreenWanted = false;
function toggleFullscreen(again = true) {
  const done = document.fullscreenElement ? document.exitFullscreen()
    : document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => {
      const o = screen.orientation;
      if (o && o.lock) o.lock('landscape').catch(() => {});
    });
  done.catch(() => { fullscreenWanted = again; });
}
window.addEventListener('pointerup', () => {
  if (!fullscreenWanted) return;
  fullscreenWanted = false;
  toggleFullscreen(false);
}, true);
document.addEventListener('fullscreenchange', fitCanvas);

{
  // The pad: eight ways, by where the finger is from its middle.
  const pad = document.getElementById('dpad');
  const arms = Object.fromEntries(['up', 'down', 'left', 'right'].map((d) => [d, pad.querySelector(`.${d}`)]));
  const set = (want) => {
    for (const d of Object.keys(arms)) {
      if (want[d] && !input[d]) press(d);
      else if (!want[d] && input[d]) input[d] = false;
      arms[d].classList.toggle('on', !!want[d]);
    }
  };
  const read = (e) => {
    const box = pad.getBoundingClientRect();
    const dx = e.clientX - (box.left + box.width / 2), dy = e.clientY - (box.top + box.height / 2);
    if (Math.hypot(dx, dy) < PAD_DEAD) { set({}); return; }
    const slice = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)); // 0 is right, 2 is down, -2 is up, 4 and -4 are left
    set({ right: Math.abs(slice) <= 1, left: Math.abs(slice) >= 3, down: slice >= 1 && slice <= 3, up: slice <= -1 && slice >= -3 });
  };
  followFinger(pad, read, read, () => set({}));
}

{
  const el = document.getElementById('stick'), knob = document.getElementById('knob');
  let ox = 0, oy = 0;
  const fire = () => {
    clearTimeout(stick.timer);
    if (stick.firing) return;
    stick.firing = true;
    input.attack = true;
    input.pressed.attack = true;
  };
  const cease = () => { stick.firing = false; input.attack = false; };
  followFinger(el, (e) => {
    ox = e.clientX;
    oy = e.clientY;
    Object.assign(stick, { held: true, dragged: false, dx: 0, dy: 0 });
    clearTimeout(stick.timer);
    stick.timer = setTimeout(fire, STICK_WAIT);
  }, (e) => {
    stick.dx = e.clientX - ox;
    stick.dy = e.clientY - oy;
    const far = Math.hypot(stick.dx, stick.dy);
    if (far >= STICK_DEAD) { stick.dragged = true; fire(); }
    const k = Math.min(1, STICK_FULL / (far || 1));
    knob.style.transform = `translate(${stick.dx * k}px, ${stick.dy * k}px)`;
  }, () => {
    stick.held = false;
    knob.style.transform = '';
    if (stick.firing) cease();
    else { fire(); stick.timer = setTimeout(cease, TAP_HOLD); } // a tap
  });
}

// Where the stick is aiming, put where the mouse would be: `mouse` is in
// screen pixels, so the camera's lean and the crosshair follow it too.
// Called each tick of a level, before the aim is read.
function aimFromStick(player, world, cameraX) {
  if (!touch.used) return;
  if (stick.held || stick.firing) stick.linger = AIM_LINGER;
  else if (stick.linger > 0) stick.linger--;
  if (stick.linger === 0) { mouse.seen = false; return; }
  const cx = player.x + player.w / 2, cy = player.y + 12;
  if (stick.dragged) {
    if (stick.held) {
      const far = Math.hypot(stick.dx, stick.dy) || 1;
      const ux = stick.dx / far, uy = stick.dy / far;
      // How far it is to the edge of the screen that way.
      const sx = cx - cameraX;
      const edge = Math.max(AIM_NEAR, Math.min(
        ux > 0 ? (VIEW_W - 1 - sx) / ux : ux < 0 ? -sx / ux : Infinity,
        uy > 0 ? (VIEW_H - 1 - cy) / uy : uy < 0 ? -cy / uy : Infinity,
      ));
      const reach = AIM_NEAR + (edge - AIM_NEAR) * Math.min(1, (far - STICK_DEAD) / (STICK_FULL - STICK_DEAD));
      stick.ax = ux * reach;
      stick.ay = uy * reach;
    }
  } else if (stick.held || stick.firing) {
    // Not dragged: the nearest enemy in view, one in plain sight for choice.
    let best = null, bestScore = Infinity;
    for (const t of world.targets()) {
      const tx = t.x + t.w / 2, ty = t.y + t.h / 2;
      if (tx < cameraX || tx > cameraX + VIEW_W || ty < 0 || ty > VIEW_H) continue;
      const score = Math.hypot(tx - cx, ty - cy) + (world.lineOfSight(cx, cy, tx, ty) ? 0 : 1000);
      if (score < bestScore) { best = { x: tx, y: ty }; bestScore = score; }
    }
    stick.ax = best ? best.x - cx : player.facing * AIM_FAR * 0.6;
    stick.ay = best ? best.y - cy : 0;
  }
  mouse.x = cx - cameraX + stick.ax;
  mouse.y = cy + stick.ay;
  mouse.seen = true;
}

window.addEventListener('blur', () => {
  releaseAllKeys();
  clearTimeout(stick.timer);
  stick.held = stick.firing = false;
  input.attack = false;
  input.pressed = {};
});

// ---- backdrop ------------------------------------------------------------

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

function makeBackdrop() {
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

function drawSkyline(skyline, camX, parallax, color, holeColor) {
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
function drawCube(x, tick) {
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
function drawBackdrop(backdrop, camX, tick, cubeX = null) {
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

  drawSkyline(backdrop.far, camX, 0.15, '#082018', '#2a7a44');
  if (cubeX !== null) drawCube(cubeX, tick);
  drawSkyline(backdrop.near, camX, 0.4, '#06140f', '#1c5030');
}

// The Sodam Desert: a clear, cold sky and two lines of dunes.
function drawDesertBackdrop(backdrop, camX, tick) {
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
function drawLights(level, camX, tick) {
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

function drawBurningBackdrop(backdrop, camX, tick) {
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

// The foreground of the road north catches the firelight.
function drawFireCast(tick) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const a = 0.2 + 0.025 * Math.sin(tick / 7) * Math.sin(tick / 17);
  const cast = ctx.createLinearGradient(0, 60, 0, VIEW_H);
  cast.addColorStop(0, 'rgba(255, 80, 30, 0)');
  cast.addColorStop(0.4, `rgba(255, 80, 30, ${a * 0.6})`);
  cast.addColorStop(1, `rgba(255, 80, 30, ${a})`);
  ctx.fillStyle = cast;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.restore();
}

// Under Saigon there is no sky: earth above, and dark behind the tunnel
// wall. The only light is starlight where the roof has fallen in.
// ---- Molunis ----
// The surface: a clouded sky that flashes without end over red sand, empty
// of life (chapter 3 and 4 notes), with a few of the map's domes far off.
// It is what is behind a fight out on the sand, and what is seen through
// the concourse's glass.
const SAND_LINE = 150; // where the sand meets the sky
function drawMolunisSurface(camX, tick) {
  // The sky flashes in bursts: most of the time one bank of cloud is lit
  // from inside, and now and then the whole sky goes.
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
function drawConcourseBackdrop(level, camX, tick) {
  drawMolunisSurface(camX, tick);

  if (level.gate) {
    // The gate's alcove: white wall, and the gate on its platform, still lit.
    const right = 4 * TILE - camX;
    if (right > 0) {
      ctx.fillStyle = '#d8d4c8';
      ctx.fillRect(0, 2 * TILE, right, HORIZON - 2 * TILE);
      drawGate(level.gate.x - camX, tick);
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
      drawForge(level.forge.x - camX, tick);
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
function drawGate(x, tick) {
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
function drawForge(x, tick) {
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

function drawSubwayBackdrop() {
  ctx.fillStyle = '#020403';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawBeams(level, camX, tick) {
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
function drawGlowCast() {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const cast = ctx.createLinearGradient(0, 40, 0, VIEW_H);
  cast.addColorStop(0, 'rgba(50, 220, 100, 0)');
  cast.addColorStop(1, 'rgba(50, 220, 100, 0.14)');
  ctx.fillStyle = cast;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.restore();
}

// ---- world ---------------------------------------------------------------

// A lit screen in Cisguard drops into static every so often, each in its
// own time.
const flickers = (tx, ty, tick) => ((tick >> 2) * 7 + tx * 13 + ty * 29) % 31 < 4;

function drawLayer(tiles, level, layer, camX, tick = 0) {
  const first = Math.floor(camX / TILE);
  const last = Math.min(level.width - 1, first + Math.ceil(VIEW_W / TILE));
  for (let ty = 0; ty < level.height; ty++) {
    for (let tx = Math.max(0, first); tx <= last; tx++) {
      let id = level.get(layer, tx, ty);
      if (id === T.EMPTY) continue;
      if (id === T.SCREEN_ON && flickers(tx, ty, tick)) id = T.SCREEN_STATIC;
      ctx.drawImage(tiles, (id - 1) * TILE, 0, TILE, TILE, tx * TILE - camX, ty * TILE, TILE, TILE);
    }
  }
}

// Name and health of whoever is on screen. One pip per point of health.
function drawHud(player) {
  const c = player.character;
  drawText(ctx, c.name, 8, 8, '#d8ffe0');
  for (let i = 0; i < c.maxHealth; i++) {
    ctx.fillStyle = i < player.hp ? '#ff5a3c' : '#2a2030';
    ctx.fillRect(8 + i * 4, 16, 3, 4);
  }
  if (c.attack === 'shotgun') {
    // Shells left, or a bar filling while he reloads.
    if (player.reload > 0) {
      ctx.fillStyle = '#2a2030';
      ctx.fillRect(8, 23, SHOTGUN_MAG * 3 - 1, 3);
      ctx.fillStyle = '#c8a040';
      ctx.fillRect(8, 23, Math.round((SHOTGUN_MAG * 3 - 1) * (1 - player.reload / SHOTGUN_RELOAD)), 3);
    } else {
      for (let i = 0; i < SHOTGUN_MAG; i++) {
        ctx.fillStyle = i < player.ammo ? '#ffd866' : '#2a2030';
        ctx.fillRect(8 + i * 3, 23, 2, 3);
      }
    }
  }
}

// ---- main loop -----------------------------------------------------------

const CLEAR_BANNER_TICKS = 110;  // how long "cleared" shows before the overworld
const AMBUSH_BANNER_TICKS = 80;
const BIOMEDICAL_HEAL = 6;        // health one biomedical crystal restores
const REANIMATION_CHANCE = 0.12;  // of an unidentified piece turning out to be reanimation crystal
const FLASHFIRE_DAMAGE = 1;       // health everyone loses when a flashfire catches the Orion
const NOTICE_TICKS = 150;         // how long a line like "patrol broken" stays up on the map
const SAVE_EVERY_TICKS = 60;      // on the map, while the Orion is at rest
const STORY_WRAP = 52;            // letters to a line of story text
const STORY_LETTERS_PER_TICK = 2;
const HELP_WRAP = 58;
const GAME_OVER_HOLD = 90;       // ticks before a key press restarts

async function start() {
  const [tiles, scrap, debris, cover, hunter, owTiles, orion, bike, ryman, woman, bear, insect, rat, squishy, moTiles, hauler, drone, dronePatrol, shambler, toaster, roller, robot, soldier, turret, buggy, buggyMap, ship, redman, ...sheets] = await Promise.all([
    loadImage('assets/tiles_saigon.png'),
    loadImage('assets/scrap.png'),
    loadImage('assets/debris.png'),
    loadImage('assets/cover.png'),
    loadImage('assets/hunter.png'),
    loadImage('assets/tiles_overworld.png'),
    loadImage('assets/orion.png'),
    loadImage('assets/bike.png'),
    loadImage('assets/ryman.png'),
    loadImage('assets/woman.png'),
    loadImage('assets/bear.png'),
    loadImage('assets/insect.png'),
    loadImage('assets/rat.png'),
    loadImage('assets/squishy.png'),
    loadImage('assets/tiles_molunis.png'),
    loadImage('assets/hauler.png'),
    loadImage('assets/drone.png'),
    loadImage('assets/drone_patrol.png'),
    loadImage('assets/shambler.png'),
    loadImage('assets/toaster.png'),
    loadImage('assets/roller.png'),
    loadImage('assets/robot.png'),
    loadImage('assets/soldier.png'),
    loadImage('assets/turret.png'),
    loadImage('assets/buggy.png'),
    loadImage('assets/buggy_map.png'),
    loadImage('assets/ship.png'),
    loadImage('assets/redman.png'),
    ...CHARACTERS.map((c) => loadImage(c.sheet)),
  ]);
  const sprites = Object.fromEntries(CHARACTERS.map((c, i) => [c.id, sheets[i]]));
  const portraits = { ryman, woman, red: redman }; // sheets of people who are not playable, by story speaker or by who they are in a level

  // The game is in one of seven modes:
  //   title      continue or new game; only shown when there is a saved game
  //   story      pages of text between beats of the story
  //   village    the hub: speak to Ryman
  //   level      side-scrolling through an area
  //   clear      the same, frozen, with the "cleared" banner up
  //   overworld  driving the Orion between cities
  //   gameover   everyone is dead
  let mode = 'story';
  let modeTicks = 0;
  // Two worlds, each with its map. `overworld` is Throme, crossed in the
  // Orion; `molunis` is beyond the gate in Saigon, crossed in a hauler.
  // `map` is whichever the party is on.
  const overworld = new Overworld(THROME, { tiles: owTiles, vehicle: orion, bike });
  const molunis = new Overworld(MOLUNIS, { tiles: moTiles, vehicle: hauler, bike: dronePatrol, raider: buggyMap, ship });
  molunis.gateOpen = true; // from that side the gate always leads home
  let map = overworld;
  const GATE_BEAT = BEATS.findIndex((b) => b.opensGate);
  const story = new Story();
  let city = null;                // the city the party is in, or was last in
  let level, world;
  // The roster. Everyone who has joined is `recruited`, alive or dead, and
  // stays on the Village's books. Up to four of the living go out as the
  // `party`; the rest wait at the Village, where the party is chosen. The
  // dead stay recruited (and in `fallen`) until a reanimation crystal raises
  // them, and leave the party when they die.
  const byId = (id) => CHARACTERS.find((c) => c.id === id);
  const PARTY_SIZE = 4;
  const recruited = new Set(STARTING_PARTY.map(byId));
  let party = STARTING_PARTY.map(byId);
  const fallen = new Set();       // characters who have died
  const player = new Player(party[0], sprites, scrap, { x: 0, y: 0 });
  const menu = new SwapMenu(() => party);
  const living = () => [...recruited].filter((c) => !fallen.has(c));
  // During a raid on Molunis a second party can be out as well, in a second
  // hauler (see "the second party"). This is whichever of the two the
  // player is not with: { party, character, tile, dir }.
  let otherSquad = null;
  const benched = () => living().filter((c) => !party.includes(c) && !(otherSquad && otherSquad.party.includes(c)));

  // Someone joins: into the party if there is room, otherwise to wait at the
  // Village. Returns true if they went into the party.
  function recruit(c) {
    recruited.add(c);
    if (party.includes(c)) return true;
    if (party.length < PARTY_SIZE && !fallen.has(c)) { party.push(c); return true; }
    return false;
  }
  const backdrop = makeBackdrop();
  let tick = 0;
  let cameraX = 0;

  // The camera sits a little ahead of whoever is on screen, and leans toward
  // the mouse: CAMERA_LEAN of the mouse's distance from the middle of the
  // screen, so with the mouse at an edge there is that much more to see (and
  // aim at) on that side. It goes by where the mouse is on the screen, not in
  // the level, so the lean does not feed itself.
  const CAMERA_LEAN = 0.5;
  const cameraTarget = () => {
    const lean = mouse.seen ? (Math.max(0, Math.min(VIEW_W, mouse.x)) - VIEW_W / 2) * CAMERA_LEAN : 0;
    return Math.max(0, Math.min(level.pixelWidth - VIEW_W, player.x + player.w / 2 - VIEW_W / 2 + player.facing * 16 + lean));
  };

  // Each mode has its theme. Off the levels it is the world's: Throme's
  // overworld theme, or Molunis's. A level plays its own `music` if it has
  // one, otherwise the area theme, which plays on through the "cleared"
  // banner. The game over screen is silent.
  const themeFor = (m) => {
    if (m === 'gameover') return null;
    if (m === 'title') return 'title';
    if (m === 'level' || m === 'clear') return level.music || 'area';
    return map === molunis ? 'molunis' : 'overworld';
  };
  const setMode = (next) => {
    mode = next;
    modeTicks = 0;
    music.play(themeFor(next));
    if (next === 'overworld') save();
  };

  // ---- fades ----
  // Going between the map and an area, the screen fades to black and back.
  // Nothing moves and no input is taken while it does, and whatever was held
  // going in is let go: a key held across the change does nothing on the
  // other side until it is pressed again.
  const FADE_TICKS = 14;  // each way
  const FADE_STEPS = 4;   // the darkness goes in steps, not smoothly
  let fade = null;        // { phase: 'out' | 'in', ticks, then }

  function letGoOfEverything() {
    releaseAllKeys();
    input.attack = false;
    input.pressed = {};
  }

  // Fade out, do `then` (which changes what is on screen), and fade in.
  function fadeThrough(then) {
    if (fade) { then(); return; } // already dark, or about to be
    fade = { phase: 'out', ticks: 0, then };
    letGoOfEverything();
  }

  // Start from black: for something that begins without a fade out.
  function fadeIn() {
    if (fade) return;
    fade = { phase: 'in', ticks: 0 };
    letGoOfEverything();
  }

  function updateFade() {
    input.pressed = {};
    input.jumpPressed = false;
    if (++fade.ticks < FADE_TICKS) return;
    if (fade.phase === 'out') {
      const then = fade.then;
      fade = { phase: 'in', ticks: 0 };
      then();
      letGoOfEverything();
    } else fade = null;
  }

  function drawFade() {
    const part = fade.ticks / FADE_TICKS;
    const dark = fade.phase === 'out' ? part : 1 - part;
    ctx.fillStyle = `rgba(0, 0, 0, ${Math.ceil(dark * FADE_STEPS) / FADE_STEPS})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  // ---- saving ----
  // The game saves itself whenever the party is on the map: on arriving
  // there, and every second or so while the Orion is at rest. It also saves
  // when a beat of the story starts and when a character dies, so neither
  // can be undone by reloading. Areas are not saved part-way: loading always
  // puts the party on the map. Losing everyone erases the save.
  const bikesGone = []; // ids of bikes removed for good
  const dronesGone = []; // and of Molunis's drone patrols

  // Crystal the party holds, in common. `raw` is unidentified: it has to go
  // to Ryman before it is any use. See docs/progression.md.
  const crystal = { raw: 0, biomedical: 0, reanimation: 0 };
  let pagesRead = false; // the current beat's pages have been read to the end

  function save() {
    const tile = overworld.vehicleTile(), haulerTile = molunis.vehicleTile();
    saveGame({
      beat: story.index,
      pagesRead,
      cities: overworld.cities.map((c) => ({ area: c.area, x: c.x, y: c.y, revealed: c.revealed, cleared: c.cleared })),
      molunisCleared: molunis.cities.filter((c) => c.cleared).map((c) => c.area),
      bikesGone,
      dronesGone,
      orion: { x: tile.x, y: tile.y, dir: overworld.vehicle.dir },
      hauler: { x: haulerTile.x, y: haulerTile.y, dir: molunis.vehicle.dir },
      world: map === molunis ? 'molunis' : 'throme',
      fallen: [...fallen].map((c) => c.id),
      recruited: [...recruited].map((c) => c.id),
      party: party.map((c) => c.id),
      health: player.health,
      character: player.character.id,
      ammo: player.ammo,
      crystal,
    });
  }

  function restore(data) {
    story.index = data.beat;
    pagesRead = data.pagesRead;
    for (const saved of data.cities) {
      const c = overworld.cityFor(saved.area);
      if (!c) continue;
      if (c.hub) overworld.moveCity(saved.area, saved.x, saved.y); // the Village moves; nothing else does
      if (saved.cleared) overworld.markCleared(c);
      if (saved.revealed) overworld.reveal(saved.area);
    }
    // Which of Molunis's places are on its map is not saved: the story says.
    for (const [i, beat] of BEATS.entries()) {
      if (i > data.beat || (i === data.beat && !data.pagesRead)) break;
      for (const area of beat.reveals) if (molunis.cityFor(area)) molunis.reveal(area);
    }
    for (const area of data.molunisCleared || []) { // absent in saves from before Molunis had places
      const c = molunis.cityFor(area);
      if (c) molunis.markCleared(c);
    }
    for (const id of data.dronesGone || []) { // absent in saves from before the drone patrols
      const b = molunis.bikes.find((group) => group.id === id);
      if (b) molunis.removeBike(b);
      dronesGone.push(id);
    }
    for (const id of data.bikesGone) {
      const b = overworld.bikes.find((bike) => bike.id === id);
      if (b) overworld.removeBike(b);
      bikesGone.push(id);
    }
    overworld.parkAt(overworld.nearestOpen(data.orion)); // the map may have been rebuilt since the save
    overworld.vehicle.dir = data.orion.dir;
    molunis.parkAt(molunis.nearestOpen(data.hauler));
    molunis.vehicle.dir = data.hauler.dir;
    map = data.world === 'molunis' ? molunis : overworld;
    for (const c of CHARACTERS) if (data.fallen.includes(c.id)) fallen.add(c);
    recruited.clear();
    for (const id of data.recruited) recruited.add(byId(id));
    party = data.party.map(byId);
    player.health = { ...data.health };
    player.ammo = data.ammo;
    Object.assign(crystal, data.crystal); // absent in saves from before crystal
    // A save made at the moment of a death names the one who died.
    const who = party.find((c) => c.id === data.character) || party[0];
    player.setCharacter(who, world);
  }

  // Pick up the story where it stands. A game saved part-way through a
  // beat's pages shows them again from the start.
  function resume() {
    if (pagesRead) setMode('overworld');
    else beginBeat(story.beat);
  }

  let ambush = false; // the current level is an overworld ambush, not a city
  let ambushBike = null;   // the bike that sprang it
  let ambushSize = 0;      // how many hunters it started with
  let notice = null;       // a line shown briefly on the map: { text, ticks }

  // Pages of text, one screen at a time. `head` is { title, speaker }; with
  // a speaker of 'ryman' his portrait goes above the text. `done` runs when
  // the last page is turned or the pages are skipped.
  let pages = [], pageIndex = 0, pageTicks = 0, pageHead = null, pagesDone = null;
  function showPages(head, texts, done) {
    pageHead = head;
    pages = texts.map((text) => wrapText(text, STORY_WRAP));
    pageIndex = 0;
    pageTicks = 0;
    pagesDone = done;
    setMode('story');
  }

  // Start a beat of the story: show its pages, then put its places on the
  // map, move the Village if the beat says so, and hand over to the player
  // in `back` (the map, or the Village if that is where the beat began).
  // A place is on one map or the other.
  const mapOf = (area) => (overworld.cityFor(area) ? overworld : molunis.cityFor(area) ? molunis : null);
  const reveal = (area) => mapOf(area).reveal(area);

  function beginBeat(beat, back = 'overworld') {
    pagesRead = false;
    showPages(beat, beat.pages, () => {
      const fresh = beat.reveals.map(reveal);
      for (const id of beat.recruits || []) recruit(byId(id));
      if (beat.village) overworld.moveCity('village', ...beat.village);
      const goal = beat.at && mapOf(beat.at) && mapOf(beat.at).cityFor(beat.at);
      pagesRead = true;
      if (goal && fresh.includes(goal)) notice = { text: MAP.onTheMap(goal.name), ticks: NOTICE_TICKS };
      else if (beat.village) notice = { text: MAP.villageMoved, ticks: NOTICE_TICKS };
      else if (beat.opensGate) notice = { text: MAP.gateOpen, ticks: NOTICE_TICKS };
      if (back === 'village') { save(); setMode('village'); }
      else if (beat.startsIn) { save(); enterCity(map.cityFor(beat.startsIn)); }
      else setMode('overworld');
    });
    save();
  }

  // ---- the Village ----
  // The hub: a menu. Speaking to Ryman moves the story on if he is who the
  // party was sent to see; otherwise he repeats where they are meant to be.
  // He also identifies crystal, and identified crystal is spent here:
  // biomedical to heal, reanimation to raise someone who has fallen.
  let villageChoice = 0;
  let villageNote = ''; // what the last thing done here did

  // Each world has a hub: the place on its map marked `hub`. On Throme it is
  // the Village, with Elder Ryman. On Molunis it is the concourse, where
  // there is no Ryman: only the roster, and the gate home. A lost party
  // starts again from the hub of the world it was lost on.
  let hub = null; // the hub the party is at, or was last at
  const hubOf = (m) => m.cities.find((c) => c.hub);
  const atConcourse = () => hub && hub.area === 'concourse';
  // On Molunis with the Forge still to reach: the party is kept in the
  // concourse, however it got there (driven out of the hall, a saved game).
  const forgePending = () => map === molunis && story.beat.at === 'hall';
  // The beacon is lit: the objective is to keep the raiders out of the concourse.
  const defending = () => story.beat.at === 'defend' && pagesRead;

  // The menu depends on the hub, what the party holds and who has fallen.
  // `off` is why an entry cannot be used right now, if it cannot.
  function villageMenu() {
    if (atConcourse()) {
      // While the story's objective is the hall beyond the gate room, that
      // is where the party goes from here (again, if they were driven out).
      const hall = story.beat.at === 'hall' && pagesRead
        ? [{ label: VILLAGE.toForge, run: () => fadeThrough(() => enterCity(molunis.cityFor('hall'))) }] : [];
      return [
        ...hall,
        { label: VILLAGE.takeGate, run: takeGate, off: defending() ? VILLAGE.takeGateOff : '' },
        { label: VILLAGE.roster, run: openRoster, off: recruited.size > 1 ? '' : VILLAGE.rosterOff },
        // Nobody gets out onto the sand until the hall has been fought through.
        { label: VILLAGE.leave, run: () => setMode('overworld'), off: forgePending() ? VILLAGE.leaveOff : '' },
      ];
    }
    const wounded = mostWounded();
    const items = [
      { label: VILLAGE.speak, run: speakToRyman },
      { label: VILLAGE.roster, run: openRoster, off: recruited.size > 1 ? '' : VILLAGE.rosterOff },
      { label: VILLAGE.identify, run: identifyCrystal, off: crystal.raw ? '' : VILLAGE.identifyOff },
      {
        label: VILLAGE.heal, run: openHeal,
        off: !crystal.biomedical ? VILLAGE.healNoCrystal : !wounded ? VILLAGE.healNobody : '',
      },
    ];
    items.push({ label: VILLAGE.leave, run: () => setMode('overworld') });
    return items;
  }

  const healthOf = (c) => player.health[c.id] ?? c.maxHealth;

  // The living character missing the most health, or null if all are whole.
  function mostWounded() {
    let worst = null;
    for (const c of living()) {
      if (healthOf(c) >= c.maxHealth) continue;
      if (!worst || c.maxHealth - healthOf(c) > worst.maxHealth - healthOf(worst)) worst = c;
    }
    return worst;
  }

  // Visit a hub: the one given, or the hub of the map the party is on.
  function enterVillage(city = hubOf(map)) {
    hub = city;
    villageChoice = 0;
    villageNote = '';
    rosterOpen = false;
    healOpen = false;
    setMode('village');
  }

  // The roster: everyone who has joined, in roster order. Picking someone
  // moves them between the party and the Village. The fallen are listed too
  // (the Village keeps them); picking one spends a reanimation crystal on
  // them if the party has one.
  let rosterOpen = false, rosterChoice = 0;
  const rosterList = () => CHARACTERS.filter((c) => recruited.has(c));

  function openRoster() {
    rosterOpen = true;
    rosterChoice = 0;
    villageNote = '';
  }

  function toggleMember(c) {
    if (fallen.has(c)) {
      if (crystal.reanimation) raise(c);
      else villageNote = ROSTER.cannotRaise(c.name);
      return;
    }
    if (otherSquad && otherSquad.party.includes(c)) { villageNote = ROSTER.isWithOther(c.name); return; }
    if (party.includes(c)) {
      if (party.length === 1) { villageNote = ROSTER.lastOne; return; }
      party = party.filter((m) => m !== c);
      villageNote = atConcourse() ? ROSTER.staysConcourse(c.name) : ROSTER.stays(c.name);
    } else {
      if (party.length >= PARTY_SIZE) { villageNote = ROSTER.full; return; }
      party.push(c);
      villageNote = ROSTER.joins(c.name);
    }
    if (!party.includes(player.character)) player.setCharacter(party[0]);
    save();
  }

  // Ryman tells the party what each unidentified piece is.
  function identifyCrystal() {
    let biomedical = 0, reanimation = 0;
    for (let i = 0; i < crystal.raw; i++) {
      if (Math.random() < REANIMATION_CHANCE) reanimation++; else biomedical++;
    }
    crystal.raw = 0;
    crystal.biomedical += biomedical;
    crystal.reanimation += reanimation;
    save();
    const found = [];
    if (biomedical) found.push(VILLAGE.found(VILLAGE.biomedical, biomedical));
    if (reanimation) found.push(VILLAGE.found(VILLAGE.reanimation, reanimation));
    const texts = [`${VILLAGE.rymanIdentifies}\n\n${found.join('\n')}`];
    if (reanimation) texts.push(VILLAGE.rymanOnReanimation);
    showPages({ title: VILLAGE.ryman, speaker: 'ryman' }, texts, () => setMode('village'));
  }

  // Healing: a list of the living, in roster order. Picking someone spends
  // one biomedical crystal on them. It opens on whoever is missing the most.
  let healOpen = false, healChoice = 0;
  const healList = () => rosterList().filter((c) => !fallen.has(c));

  function openHeal() {
    healOpen = true;
    healChoice = Math.max(0, healList().indexOf(mostWounded()));
    villageNote = '';
  }

  function heal(c) {
    if (!crystal.biomedical) { villageNote = VILLAGE.healNoCrystal; return; }
    if (healthOf(c) >= c.maxHealth) { villageNote = VILLAGE.healWhole(c.name); return; }
    crystal.biomedical--;
    player.health[c.id] = Math.min(c.maxHealth, healthOf(c) + BIOMEDICAL_HEAL);
    sfx.play('heal');
    villageNote = VILLAGE.mended(c.name);
    save();
  }

  // One reanimation crystal brings back someone who fell, at half health.
  function raise(c) {
    crystal.reanimation--;
    fallen.delete(c);
    recruit(c); // back into the party if there is room
    player.health[c.id] = Math.ceil(c.maxHealth / 2);
    sfx.play('choir');
    villageNote = VILLAGE.rises(c.name);
    save();
  }

  function speakToRyman() {
    const next = story.reached('village');
    if (next) beginBeat(next, 'village');
    else showPages({ title: VILLAGE.ryman, speaker: 'ryman' }, [story.beat.reminder], () => setMode('village'));
  }

  function startLevel(built) {
    level = built;
    world = new World(level, { debris, cover, hunter, bear, rat, shambler, insect, drone, squishy, toaster, roller, robot, soldier, turret, buggy });
    player.enterLevel(level.spawn);
    cameraX = cameraTarget();
    setMode('level');
    fadeIn(); // every area opens from black
  }

  function enterCity(target) {
    city = target;
    ambush = false;
    startLevel(AREAS[city.area]());
  }

  // A patrol caught the party's vehicle: a bike on Throme, a group of
  // drones on Molunis. The party fights its way out on foot; getting off
  // either end of the street (or the stretch of sand) puts it back on the
  // map where it was. `street` forces one of the layouts; it is there for testing.
  function enterAmbush(bike = null, street = undefined) {
    ambush = true;
    ambushBike = bike;
    startLevel((map === molunis ? buildDroneAmbush : buildAmbush)(Math.random, street));
    ambushSize = ambushLeft();
  }
  const ambushLeft = () => world.hunters.length + world.beasts.length;

  // Back to the map. Killing more than half of the ambush party breaks the
  // patrol: the bike, or the group of drones, that sprang it does not come back.
  function leaveAmbush() {
    const killed = ambushSize - ambushLeft();
    if (ambushBike && killed > ambushSize / 2) {
      map.removeBike(ambushBike);
      (map === molunis ? dronesGone : bikesGone).push(ambushBike.id);
      notice = { text: MAP.patrolBroken, ticks: NOTICE_TICKS };
    }
    ambushBike = null;
    setMode('overworld');
  }

  // The hauler ran into a raiding party's buggy on the Molunis map (see
  // "the raid" in overworld.js). The fight is on foot; it is won by
  // destroying the buggy, which takes it off the map. Walking out of either
  // end leaves it on the map, still going, and it cannot be caught again for
  // a moment. When the last one is destroyed the story moves on.
  let raidBuggy = null; // the one being fought
  const RAID_STARTS_AT = 0.7; // the ships come when the hauler is this fraction of the spaceport's distance from the concourse
  function enterRaid(buggy) {
    ambush = false;
    raidBuggy = buggy;
    startLevel(buildRaid(Math.random));
  }

  function leaveRaid(won) {
    const buggy = raidBuggy;
    raidBuggy = null;
    if (won) {
      molunis.removeBuggy(buggy);
      notice = { text: MAP.raidBroken, ticks: NOTICE_TICKS };
      const next = molunis.raidOver() && story.reached('defend');
      if (next) { recallSquad(); beginBeat(next); return; }
    } else buggy.cool = RAID_FLED_COOL;
    setMode('overworld');
  }

  // ---- the second party ----
  // Once the ships are landing, P on the map sends a second party out from
  // the concourse in a hauler of its own: whoever is waiting there, up to
  // four of them (the first four, if there are more). After that P goes
  // back and forth between the two. Each has its own people and its own
  // hauler; the one the player is not with waits where it was left, and
  // nothing touches it. When the raid is over the party the player is with
  // carries on, and the other goes back to waiting at the concourse. Like
  // the raid, none of this is saved. Doug's design (2026-11-12).
  const canDispatch = () => defending() && map === molunis && !!molunis.raid && (!!otherSquad || benched().length > 0);

  function switchSquad() {
    const o = molunis.vehicle;
    const mine = { party, character: player.character, tile: molunis.vehicleTile(), dir: o.dir };
    const first = !otherSquad;
    const theirs = otherSquad || { party: benched().slice(0, PARTY_SIZE), character: null, tile: hubOf(molunis), dir: 1 };
    otherSquad = mine;
    party = theirs.party;
    player.setCharacter(theirs.character || party[0], world);
    molunis.parkAt(theirs.tile);
    o.dir = theirs.dir;
    molunis.idle = { x: mine.tile.x, y: mine.tile.y, dir: mine.dir };
    notice = { text: first ? MAP.secondParty : MAP.otherParty, ticks: NOTICE_TICKS };
  }

  // The other party stands down: its people are waiting at the concourse again.
  function recallSquad() {
    otherSquad = null;
    molunis.idle = null;
  }

  // A raiding party reached the concourse: the game is over. The saved game
  // is kept (it was made before the buggy got there, and a raid is not
  // saved), so carrying on from the title screen starts the raid again.
  let gameOverCaption = GAME_OVER.caption;
  function concourseFallen() {
    gameOverCaption = GAME_OVER.concourse;
    setMode('gameover');
  }

  // Out of a ruin, by either end. If the cache was opened the ruin is done:
  // it cannot be entered again. Crystal left lying inside is lost.
  // A ruin with someone in it is done once they have been rescued.
  function leaveRuin() {
    if (world.rescue && world.rescue.done) {
      map.markCleared(city);
      notice = { text: level.emptied || MAP.ruinEmptied, ticks: NOTICE_TICKS };
    } else if (world.cache && world.cache.open) {
      map.markCleared(city);
      notice = { text: MAP.ruinPickedClean, ticks: NOTICE_TICKS };
    }
    map.parkAt(city);
    setMode('overworld');
  }

  // A flashfire caught the Orion in the burning belt. Everyone aboard loses
  // a point of health, but it never kills: nobody dies on the map.
  function flashfire() {
    for (const c of party) {
      player.health[c.id] = Math.max(1, healthOf(c) - FLASHFIRE_DAMAGE);
    }
    notice = { text: MAP.flashfire, ticks: NOTICE_TICKS };
  }

  // The Orion reached the shut-down line. If Cisguard is on the map the
  // Scapers switch the Orion off and the party walks: the road north, then
  // Cisguard itself. A party that has walked the road already (and then
  // loaded a saved game) goes straight to Cisguard.
  function reachLine() {
    const cisguard = overworld.cityFor('cisguard'), road = overworld.cityFor('road');
    if (!cisguard.revealed) notice = { text: MAP.lineClosed, ticks: NOTICE_TICKS };
    else if (road.cleared) enterCity(cisguard);
    else showPages({ title: road.name }, LINE_PAGES, () => enterCity(road));
  }

  // Through the gate, either way. The vehicle left behind stays where it is:
  // the Orion in Saigon, the hauler at the concourse door. The first trip
  // to Molunis is a beat of the story; after that, a page each way.
  function takeGate() {
    if (map === overworld) {
      map = molunis;
      const next = story.reached('gate');
      if (next) beginBeat(next);
      else showPages({ title: PLACES.concourse }, GATE.toMolunis, () => setMode('overworld'));
    } else {
      map = overworld;
      overworld.parkAt(overworld.cityFor('saigon'));
      showPages({ title: PLACES.saigon }, GATE.toThrome, () => setMode('overworld'));
    }
  }

  // Whoever was on screen is gone for good. The player picks who carries on,
  // or the game ends if nobody is left.
  function characterDied() {
    const dead = player.character;
    fallen.add(dead);
    party = party.filter((c) => c !== dead);
    if (party.length) {
      save();
      menu.show(dead, true);
    } else if (benched().length) {
      // The whole party is lost, but there are others on the roster. A new
      // party goes out from this world's hub.
      party = benched().slice(0, PARTY_SIZE);
      player.revive(party[0], world);
      map.parkAt(hubOf(map));
      notice = null;
      enterVillage();
      villageNote = VILLAGE.partyLost;
      save();
    } else if (otherSquad) {
      // Nobody is left at the hub, but the other party is still out there.
      const theirs = otherSquad;
      recallSquad();
      party = theirs.party;
      player.revive(theirs.character || party[0], world);
      molunis.parkAt(theirs.tile);
      molunis.vehicle.dir = theirs.dir;
      raidBuggy = null;
      notice = { text: MAP.otherCarriesOn, ticks: NOTICE_TICKS };
      save();
      setMode('overworld');
    } else {
      clearGame(); // the Toloways have failed; there is nothing to go back to
      setMode('gameover');
    }
  }

  let helpOpen = false; // the help screen is up, and everything else is paused
  const STORY_SKIP_HOLD = 30; // ticks into a set of story pages before the secondary button skips them

  // The menu start opens on the map.
  let pauseOpen = false, pauseChoice = 0;
  function pauseMenu() {
    const items = [
      { label: PAUSE.swap, run: () => { pauseOpen = false; menu.show(player.character); } },
      { label: PAUSE.help, run: () => { pauseOpen = false; helpOpen = true; helpScroll = 0; } },
      { label: music.muted ? PAUSE.unmute : PAUSE.mute, run: () => music.toggleMute() },
    ];
    if (canFullscreen) items.push({ label: document.fullscreenElement ? PAUSE.window : PAUSE.full, run: () => toggleFullscreen() });
    return items;
  }
  function drawPause() {
    const items = pauseMenu();
    const w = 124, h = 30 + items.length * 11, x = Math.floor((VIEW_W - w) / 2), y = Math.floor((VIEW_H - h) / 2);
    ctx.fillStyle = 'rgba(0, 4, 2, 0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#2a4a3c';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = '#07100d';
    ctx.fillRect(x, y, w, h);
    drawCentred(ctx, PAUSE.title, VIEW_W / 2, y + 6, '#7ab890');
    for (const [i, item] of items.entries()) {
      const chosen = i === pauseChoice;
      drawText(ctx, item.label, x + 18, y + 19 + i * 11, chosen ? '#d8ffe0' : '#5a8a70');
      if (chosen && Math.floor(modeTicks / 20) % 2 === 0) {
        ctx.fillStyle = '#d8ffe0';
        ctx.fillRect(x + 10, y + 21 + i * 11, 3, 1);
      }
    }
    drawCentred(ctx, PAUSE.hint, VIEW_W / 2, y + h + 6, '#5a8a70');
  }

  // The help screen scrolls: up and down move it, and it stops at either end.
  // `helpScroll` is how far down it is, in pixels; `helpHeight` how tall the
  // whole of it is, worked out each time it is drawn.
  let helpScroll = 0, helpHeight = 0;
  const HELP_TOP = 8, HELP_BOTTOM = VIEW_H - 20; // the part of the screen the text scrolls in
  const HELP_SCROLL_SPEED = 2;                   // pixels a tick while up or down is held

  function renderHelp() {
    ctx.fillStyle = '#020504';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, HELP_TOP - 2, VIEW_W, HELP_BOTTOM - HELP_TOP + 2);
    ctx.clip();
    let y = HELP_TOP - helpScroll;
    for (const [i, entry] of HELP.entries()) {
      if (entry.startsWith(':')) {
        if (i > 0) y += 10;                       // space before each section
        if (entry.length > 1) {
          drawText(ctx, entry.slice(1), 12, y, '#7ab890');
          ctx.fillStyle = '#2a4a3c';
          ctx.fillRect(12, y + 7, textWidth(entry.slice(1)), 1);
          y += 12;
        }
      } else if (entry.includes('|')) {
        const [what, keys] = entry.split('|');
        drawText(ctx, what, 12, y, '#5a8a70');
        drawText(ctx, keys, 76, y, '#d8ffe0');
        y += 8;
      } else {
        for (const line of wrapText(entry, HELP_WRAP)) { drawText(ctx, line, 12, y, '#d8ffe0'); y += 8; }
        y += 5;                                   // space between paragraphs
      }
    }
    ctx.restore();
    helpHeight = y + helpScroll - HELP_TOP;

    // A scroll bar, when there is more than fits.
    const view = HELP_BOTTOM - HELP_TOP;
    if (helpHeight > view) {
      const barH = Math.max(12, Math.round(view * view / helpHeight));
      const barY = HELP_TOP + Math.round((view - barH) * helpScroll / (helpHeight - view));
      ctx.fillStyle = '#1c3028';
      ctx.fillRect(VIEW_W - 6, HELP_TOP, 2, view);
      ctx.fillStyle = '#7ab890';
      ctx.fillRect(VIEW_W - 6, barY, 2, barH);
    }
    drawCentred(ctx, HELP_BACK, VIEW_W / 2, VIEW_H - 12, '#5a8a70');
  }

  function update() {
    if (fade) { updateFade(); return; }
    const pressed = input.pressed;
    input.pressed = {};
    // Outside an area: the primary button chooses and the secondary goes back (see "input").
    const ok = pressed.attack || pressed.menu;
    const back = pressed.jump || pressed.cancel;

    // H opens the help from anywhere, and the game waits while it is up.
    if (helpOpen) {
      if (pressed.help || back) helpOpen = false;
      const most = Math.max(0, helpHeight - (HELP_BOTTOM - HELP_TOP));
      if (input.up) helpScroll = Math.max(0, helpScroll - HELP_SCROLL_SPEED);
      if (input.down) helpScroll = Math.min(most, helpScroll + HELP_SCROLL_SPEED);
      input.jumpPressed = false;
      return;
    }
    if (pressed.help) { helpOpen = true; helpScroll = 0; return; }
    modeTicks++;

    if (mode === 'gameover') {
      if (modeTicks > GAME_OVER_HOLD && (ok || back)) window.location.reload();
      return;
    }

    if (mode === 'title') {
      const items = titleMenu(), n = items.length;
      if (pressed.up) titleChoice = (titleChoice + n - 1) % n;
      if (pressed.down) titleChoice = (titleChoice + 1) % n;
      if (back && titleOptions) closeTitleOptions();
      else if (ok) items[titleChoice].run();
      input.jumpPressed = false;
      return;
    }

    if (mode === 'story') {
      // Text appears a few letters a tick. A press finishes the page, the
      // next press turns it, and going back skips the lot: but not in the
      // first moments, when it may be a jump meant for the area just left.
      pageTicks++;
      const length = pages[pageIndex].join('').length;
      const shown = pageTicks * STORY_LETTERS_PER_TICK >= length;
      if (back && (modeTicks > STORY_SKIP_HOLD || pressed.cancel)) pagesDone();
      else if (ok) {
        if (!shown) pageTicks = Math.ceil(length / STORY_LETTERS_PER_TICK);
        else if (pageIndex < pages.length - 1) { pageIndex++; pageTicks = 0; }
        else pagesDone();
      }
      input.jumpPressed = false;
      return;
    }

    if (mode === 'village' && rosterOpen) {
      const list = rosterList(), n = list.length;
      if (pressed.up) rosterChoice = (rosterChoice + n - 1) % n;
      if (pressed.down) rosterChoice = (rosterChoice + 1) % n;
      if (back) { rosterOpen = false; villageNote = ''; }
      else if (ok) toggleMember(list[rosterChoice]);
      input.jumpPressed = false;
      return;
    }

    if (mode === 'village' && healOpen) {
      const list = healList(), n = list.length;
      if (pressed.up) healChoice = (healChoice + n - 1) % n;
      if (pressed.down) healChoice = (healChoice + 1) % n;
      if (back) { healOpen = false; villageNote = ''; }
      else if (ok) heal(list[healChoice]);
      input.jumpPressed = false;
      return;
    }

    if (mode === 'village') {
      const items = villageMenu(), n = items.length;
      villageChoice = Math.min(villageChoice, n - 1);
      if (pressed.up) villageChoice = (villageChoice + n - 1) % n;
      if (pressed.down) villageChoice = (villageChoice + 1) % n;
      if (back) setMode('overworld');
      else if (ok) {
        const item = items[villageChoice];
        if (item.off) villageNote = item.off;
        else item.run();
      }
      input.jumpPressed = false;
      return;
    }

    // The swap menu pauses the action while it is open.
    // A swap in progress holds everything still until it is done.
    if (swap) {
      updateSwap();
      input.jumpPressed = false;
      return;
    }

    if (menu.open) {
      const forced = menu.forced;
      const choice = menu.update(pressed);
      if (choice && (forced || choice !== player.character)) startSwap(choice, forced);
      input.jumpPressed = false; // the confirm key must not also jump
      return;
    }
    // Start on the map: a small menu, with the game waiting behind it.
    if (pauseOpen) {
      const items = pauseMenu(), n = items.length;
      if (pressed.up) pauseChoice = (pauseChoice + n - 1) % n;
      if (pressed.down) pauseChoice = (pauseChoice + 1) % n;
      if (back || pressed.menu) pauseOpen = false;
      else if (pressed.attack) items[pauseChoice].run();
      input.jumpPressed = false;
      return;
    }
    if (pressed.menu && mode === 'overworld') {
      pauseOpen = true;
      pauseChoice = 0;
      input.jumpPressed = false;
      return;
    }
    // Start in an area: the swap, and only for someone standing on the ground.
    if (pressed.menu && mode === 'level') {
      if (!canSwap()) swapRefused = SWAP_REFUSED_TICKS;
      else menu.show(player.character);
      input.jumpPressed = false;
      return;
    }
    if (swapRefused > 0) swapRefused--;

    if (mode === 'overworld' && forgePending()) { enterVillage(); return; }
    if (mode === 'overworld') {
      overworld.gateOpen = story.index > GATE_BEAT || (story.index === GATE_BEAT && pagesRead);
      if ((pressed.jump || pressed.squad) && canDispatch() && !molunis.vehicle.moving && !molunis.watching) {
        switchSquad();
        input.jumpPressed = false;
        return;
      }
      const event = map.update(input, pressed);
      if (notice && --notice.ticks <= 0) notice = null;
      if (defending() && map === molunis) {
        if (!molunis.raid) {
          // The ships come once the hauler has covered some of the way back.
          const port = molunis.cityFor('spaceport'), door = hubOf(molunis), at = molunis.vehicleTile();
          const far = (a) => Math.abs(a.x - door.x) + Math.abs(a.y - door.y);
          if (far(at) <= far(port) * RAID_STARTS_AT) {
            molunis.startRaid();
            notice = { text: MAP.shipsLanding, ticks: NOTICE_TICKS };
          }
        } else if (molunis.raidOver()) {
          const next = story.reached('defend');
          if (next) { recallSquad(); beginBeat(next); return; }
        }
      }
      if (modeTicks % SAVE_EVERY_TICKS === 0 && !map.vehicle.moving) save();
      if (event?.type === 'caught') fadeThrough(() => enterAmbush(event.bike));
      else if (event?.type === 'burned') flashfire();
      else if (event?.type === 'line') reachLine();
      else if (event?.type === 'gate') takeGate();
      else if (event?.type === 'raid') fadeThrough(() => enterRaid(event.buggy));
      else if (event?.type === 'fallen') concourseFallen();
      else if (event?.type === 'enter' && event.city.hub) enterVillage(event.city);
      else if (event?.type === 'enter') fadeThrough(() => enterCity(event.city));
      input.jumpPressed = false;
      tick++;
      return;
    }

    if (mode === 'clear') {
      if (modeTicks >= CLEAR_BANNER_TICKS) {
        fadeThrough(() => {
          if (level.kind === 'raid') { leaveRaid(true); return; }
          // `map` is the world the area is on: Throme, or Molunis.
          map.markCleared(city);
          if (city.leadsTo) {
            // One stage of a longer way in: straight on to the next, on foot.
            enterCity(map.cityFor(city.leadsTo));
          } else {
            if (!city.inside) map.parkAt(city); // an area inside a hub leaves the vehicle where it was
            // Clearing the story's objective starts the next beat.
            const next = story.reached(city.area);
            if (next) beginBeat(next);
            else setMode('overworld');
          }
        });
      }
      input.jumpPressed = false;
      return;
    }

    const before = player.x;
    aimFromStick(player, world, Math.round(cameraX));
    input.aim = mouse.seen ? { x: mouse.x + Math.round(cameraX), y: mouse.y } : null;
    player.update(input, world);
    world.update(player, { x: cameraX, w: VIEW_W });
    crystal.raw += world.crystalFound; // whatever was picked up this tick
    world.crystalFound = 0;
    if (world.terminalUsed && mode === 'level' && !player.dead) {
      // The terminal: its pages, then the area is cleared.
      const words = TERMINALS[city.area];
      input.jumpPressed = false;
      world.terminalUsed = false;
      level.terminal = null; // used: it does not ask again
      showPages({ title: words.title }, words.pages, () => setMode('clear'));
      return;
    }
    if (world.rescued) {
      // Someone found in a ruin joins. Their pages, then back to the level.
      const c = byId(world.rescued);
      world.rescued = null;
      const joined = recruit(c);
      const rescue = RESCUES[c.id];
      const last = joined ? VILLAGE.joinsAfterRescue(c.name) : VILLAGE.waitsAfterRescue(c.name, map === molunis ? PLACES.concourse : undefined);
      input.jumpPressed = false;
      showPages({ title: rescue.title }, [...rescue.pages, last], () => setMode('level'));
      return;
    }
    input.jumpPressed = false;
    // Ease toward the camera's target; snap after a big jump in position.
    const target = cameraTarget();
    cameraX = Math.abs(player.x - before) > 32 ? target : cameraX + (target - cameraX) * 0.12;
    tick++;

    const centre = player.x + player.w / 2;
    // An area that has to be fought clear has no way out until it is.
    const open = !level.mustKillAll || world.hunters.length === 0;
    const out = open && ((centre >= level.exitX && farExitOpen()) || (level.exitLeftX !== null && centre <= level.exitLeftX));
    // Dropping into the way down to the next stage, before it counts as a fall.
    const down = level.drop && centre >= level.drop.x0 && centre < level.drop.x1
      && player.y + player.h >= level.pixelHeight - 4;
    // A raiding party is beaten when its buggy is destroyed.
    const raidWon = level.kind === 'raid' && !world.beasts.some((b) => b.kind === 'buggy');
    if (down) startLevel(AREAS[level.next]());
    else if (player.dead) characterDied();
    else if (raidWon) setMode('clear');
    else if (out && level.kind === 'raid') fadeThrough(() => leaveRaid(false));
    else if (out && ambush) fadeThrough(leaveAmbush);
    else if (out && level.kind === 'ruin') fadeThrough(leaveRuin);
    else if (out) setMode('clear');
  }

  // A ruin's far end only lets the party out once they have what they came
  // for: the cache opened, or the person in it rescued. Its near end is
  // always open, so they can still turn back. (Being knocked out of the far
  // end just short of the cache is no fun.)
  function farExitOpen() {
    if (level.kind !== 'ruin') return true;
    if (world.rescue) return world.rescue.done;
    return !world.cache || world.cache.open;
  }

  // ---- swapping ----
  // In an area a swap is a little scene, with the action stopped: whoever
  // is going hops and drops off the bottom of the screen, and whoever is
  // coming hops up from below and lands in the same place. After a death
  // there is nobody to go, so the replacement only hops in. On the map a
  // swap is instant. Only someone on the ground can be swapped out (moving
  // is fine); Jasper counts if his plate is just over the ground.
  //
  // The easter egg: swapping Atlas out for Jasper. In the campaign Jasper
  // threw Atlas as a weapon more than once: his magnetism moves metal, and
  // Atlas is a man in a metal suit. So Atlas is caught in blue waves, floats
  // up, and is flung off to the right as Jasper hops in. The throwing is
  // canon; this scene is Doug's design.
  const SWAP_GRAVITY = 0.4;
  const SWAP_HOP = -3.6;        // the outgoing hop
  const SWAP_PEAK = 10;         // how far over their feet the incoming one rises
  const SWAP_REFUSED_TICKS = 45;
  const SPRITE_W = 16, SPRITE_H = 32, BODY_H = 28, IDLE_FRAME = 0, AIR_FRAME = 5;
  let swap = null;              // { phase: 'out' | 'grab' | 'float' | 'in', who (drawn now), to, feetY, oy, vy }
  // The throw's timing: ticks held still in the waves, then rising, and how high.
  const GRAB_TICKS = 22, FLOAT_TICKS = 30, FLOAT_HEIGHT = 30;
  let swapRefused = 0;          // ticks left of the "land first" note

  function canSwap() {
    if (player.onGround) return true;
    return player.mode === 'hover' && level.rectHitsSolid(player.x, player.y + player.h, player.w, 8);
  }

  function startSwap(to, forced) {
    if (mode !== 'level') {
      if (forced) player.revive(to, world); else player.setCharacter(to, world);
      return;
    }
    if (forced) {
      player.revive(to, world); // in place, or back from the edge of a pit
      cameraX = cameraTarget();
      swap = { phase: 'in', who: to, feetY: player.y + BODY_H };
      swapIn();
    } else if (player.character.id === 'atlas' && to.id === 'jasper') {
      swap = { phase: 'grab', who: player.character, to, feetY: player.y + BODY_H, oy: 0, vy: 0, t: 0 };
    } else {
      swap = { phase: 'out', who: player.character, to, feetY: player.y + BODY_H, oy: 0, vy: SWAP_HOP };
    }
  }

  // Start the incoming hop: from just below the screen, up to SWAP_PEAK over
  // the feet, and down onto them.
  function swapIn() {
    swap.phase = 'in';
    swap.oy = VIEW_H - (swap.feetY - SPRITE_H) + 2;
    swap.vy = -Math.sqrt(2 * SWAP_GRAVITY * (swap.oy + SWAP_PEAK));
  }

  function updateSwap() {
    const s = swap;
    if (s.phase === 'grab' || s.phase === 'float') {
      // Atlas held by Jasper's magnetism, then lifted.
      s.t++;
      sfx.hum();
      if (s.phase === 'float') {
        const k = (s.t - GRAB_TICKS) / FLOAT_TICKS;
        s.oy = -FLOAT_HEIGHT * (k * k * (3 - 2 * k)); // eased
      }
      if (s.phase === 'grab' && s.t >= GRAB_TICKS) s.phase = 'float';
      else if (s.phase === 'float' && s.t >= GRAB_TICKS + FLOAT_TICKS) {
        // Cast off to the right, tumbling, as Jasper hops in.
        s.thrown = { who: s.who, ox: 0, oy: s.oy, vx: 1.5, vy: -0.7, angle: 0 };
        sfx.play('rush');
        player.setCharacter(s.to, world);
        player.vx = 0;
        s.who = s.to;
        swapIn();
      }
      return;
    }
    if (s.thrown) {
      const a = s.thrown;
      a.vx = Math.min(9, a.vx + 0.5);
      a.ox += a.vx;
      a.oy += a.vy;
      a.angle += 0.3;
      if (Math.round(player.x - cameraX) + a.ox > VIEW_W + 24) s.thrown = null;
    }
    if (s.landed) { if (!s.thrown) swap = null; return; }
    s.vy += SWAP_GRAVITY;
    s.oy += s.vy;
    if (s.phase === 'out' && s.feetY + s.oy - SPRITE_H > VIEW_H) {
      // Gone. The new one takes over the body where it stood, still.
      player.setCharacter(s.to, world);
      player.vx = 0;
      s.who = s.to;
      swapIn();
    } else if (s.phase === 'in' && s.vy > 0 && s.oy >= 0) {
      // Landed. Done, unless Atlas is still on his way off the screen.
      s.oy = 0;
      s.landed = true;
      if (!s.thrown) swap = null;
    }
  }

  function drawSwap(camX) {
    const s = swap;
    const x = Math.round(player.x + player.w / 2 - camX - SPRITE_W / 2);
    const y = Math.round(s.feetY + s.oy) - SPRITE_H;
    const held = s.phase === 'grab' || s.phase === 'float';
    const shake = held ? Math.round(Math.sin(s.t * 2.3)) : 0; // straining against the grip
    ctx.save();
    if (player.facing < 0) { ctx.translate(x + SPRITE_W + shake, y); ctx.scale(-1, 1); } else ctx.translate(x + shake, y);
    ctx.drawImage(sprites[s.who.id], (held ? IDLE_FRAME : AIR_FRAME) * SPRITE_W, 0, SPRITE_W, SPRITE_H, 0, 0, SPRITE_W, SPRITE_H);
    ctx.restore();
    if (held) drawWaves(x + SPRITE_W / 2, y + SPRITE_H / 2, s.t);

    if (s.thrown) {
      // Atlas tumbling away, with the last of the waves trailing him.
      const a = s.thrown;
      const cx = x + SPRITE_W / 2 + a.ox, cy = Math.round(s.feetY + a.oy) - SPRITE_H / 2;
      ctx.save();
      ctx.translate(Math.round(cx), Math.round(cy));
      ctx.rotate(a.angle);
      ctx.drawImage(sprites[a.who.id], AIR_FRAME * SPRITE_W, 0, SPRITE_W, SPRITE_H, -SPRITE_W / 2, -SPRITE_H / 2, SPRITE_W, SPRITE_H);
      ctx.restore();
      ctx.fillStyle = 'rgba(150, 170, 255, 0.8)';
      for (let i = 1; i <= 4; i++) ctx.fillRect(Math.round(cx - a.vx * i * 1.5), Math.round(cy + (i % 2 ? 3 : -3)), 2, 1);
    }
  }

  // Jasper's magnetism closing on Atlas: rings of blue pixels shrinking in
  // on him, a new one every few ticks.
  function drawWaves(cx, cy, t) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // A glow round him, breathing.
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 22);
    glow.addColorStop(0, `rgba(90, 120, 255, ${0.3 + 0.1 * Math.sin(t / 3)})`);
    glow.addColorStop(1, 'rgba(90, 120, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 22, cy - 22, 44, 44);
    for (let k = 0; k < 3; k++) {
      const r = 26 - ((t * 1.3 + k * 9) % 26);
      if (r < 4) continue;
      ctx.fillStyle = `rgba(170, 195, 255, ${0.55 + 0.45 * (1 - r / 26)})`;
      const dots = Math.round(r * 2.2);
      for (let i = 0; i < dots; i++) {
        const angle = (i / dots) * Math.PI * 2 + t * 0.05;
        ctx.fillRect(Math.round(cx + Math.cos(angle) * r * 0.7), Math.round(cy + Math.sin(angle) * r), 1, 1);
      }
    }
    ctx.restore();
  }

  // A level with `landmark: 'cube'` has Saigon's cube in its backdrop. It
  // comes in from the right once the camera is half way along the level, and
  // by the far end it stands CUBE_REST pixels from the left of the screen.
  const CUBE_REST = 64;
  function cubeOnScreen(camX) {
    if (level.landmark !== 'cube') return null;
    const half = (level.pixelWidth - VIEW_W) / 2;
    if (camX <= half) return null;
    return Math.round(VIEW_W - (camX - half) / half * (VIEW_W - CUBE_REST));
  }

  function renderLevel() {
    const camX = Math.round(cameraX);
    const desert = level.backdrop === 'desert', subway = level.backdrop === 'subway', burning = level.backdrop === 'burning';
    if (desert) drawDesertBackdrop(backdrop, camX, tick);
    else if (subway) drawSubwayBackdrop();
    else if (level.backdrop === 'concourse') drawConcourseBackdrop(level, camX, tick);
    else if (level.backdrop === 'molunis') drawMolunisSurface(camX, tick);
    else if (burning) drawBurningBackdrop(backdrop, camX, tick);
    else drawBackdrop(backdrop, camX, tick, cubeOnScreen(camX));
    drawLayer(tiles, level, level.bg, camX, tick);
    drawLayer(tiles, level, level.fg, camX);
    const exitOpen = !level.mustKillAll || world.hunters.length === 0;
    if (exitOpen && Math.floor(tick / 30) % 2 === 0) {
      if (level.exitX < level.pixelWidth && farExitOpen()) drawText(ctx, AREA.exit, level.exitX - 4 - camX, 8 * TILE, '#d8ffe0');
      if (level.terminal) drawText(ctx, AREA.terminal, level.terminal.x + 8 - textWidth(AREA.terminal) / 2 - camX, level.terminal.y - 3 * TILE, '#d8ffe0');
      if (level.drop) drawText(ctx, AREA.down, (level.drop.x0 + level.drop.x1) / 2 - 8 - camX, 11 * TILE, '#d8ffe0');
      if (level.exitLeftX !== null) drawText(ctx, AREA.exit, level.exitLeftX - 12 - camX, 8 * TILE, '#d8ffe0');
    }
    // People standing about, facing the way the party comes from.
    for (const npc of level.npcs) {
      ctx.save();
      ctx.translate(Math.round(npc.x - camX) + 16, npc.y - 32);
      ctx.scale(-1, 1);
      ctx.drawImage(portraits[npc.who], 0, 0, 16, 32, 0, 0, 16, 32);
      ctx.restore();
    }
    drawRescue(camX);
    world.drawHunters(ctx, camX);
    world.drawBeasts(ctx, camX);
    world.drawGolem(ctx, camX);
    world.drawDebris(ctx, camX);
    if (swap) drawSwap(camX);
    else if (!player.dead) player.draw(ctx, camX);
    if (swapRefused > 0 && !swap) {
      const label = AREA.landFirst;
      drawText(ctx, label, Math.round(player.x + player.w / 2 - camX - textWidth(label) / 2), Math.round(player.y) - 12, '#ffd866');
    }
    world.drawShots(ctx, camX);
    if (desert) drawLights(level, camX, tick);
    else if (subway) drawBeams(level, camX, tick);
    else if (burning) drawFireCast(tick);
    else if (level.backdrop !== 'molunis') drawGlowCast(); // the green glow is Throme's: not out on the red sand
    if (mouse.seen) {
      // Crosshair. The page hides the system cursor over the canvas.
      const mx = Math.round(mouse.x), my = Math.round(mouse.y);
      ctx.fillStyle = '#d8ffe0';
      ctx.fillRect(mx - 4, my, 3, 1);
      ctx.fillRect(mx + 2, my, 3, 1);
      ctx.fillRect(mx, my - 4, 1, 3);
      ctx.fillRect(mx, my + 2, 1, 3);
    }
    const banner = ambush ? level.name : level.kind === 'ruin' ? level.banner || AREA.ruinsBanner : level.banner;
    if (banner && mode === 'level' && modeTicks < AMBUSH_BANNER_TICKS) {
      ctx.fillStyle = 'rgba(0, 4, 2, 0.72)';
      ctx.fillRect(0, 44, VIEW_W, 14);
      drawCentred(ctx, banner, VIEW_W / 2, 48, '#ff8a6a');
    }
    if ((level.mustKillAll || (world.rescue && world.rescue.needsClear && !world.rescue.done)) && mode === 'level' && world.hunters.length > 0) {
      // How many are left to drive off.
      const text = AREA.protomacLeft(world.hunters.length);
      drawText(ctx, text, VIEW_W - 8 - textWidth(text), 8, '#ff8a6a');
    }
    if (mode === 'clear') {
      ctx.fillStyle = 'rgba(0, 4, 2, 0.72)';
      ctx.fillRect(0, 100, VIEW_W, 28);
      drawCentred(ctx, [level.name, AREA.cleared], VIEW_W / 2, 106, '#d8ffe0');
    }
  }

  // Whoever is waiting to be rescued, facing the way the party comes from.
  // Someone phased into a wall shows through the wall's near half.
  function drawRescue(camX) {
    const r = world.rescue;
    if (!r || r.done) return;
    const x = Math.round(r.x - camX), y = r.y - 32;
    ctx.save();
    ctx.translate(x + 16, y);
    ctx.scale(-1, 1);
    ctx.drawImage(sprites[r.who], 0, 0, 16, 32, 0, 0, 16, 32);
    ctx.restore();
    if (r.companion === 'squishy') {
      // Squishy, standing behind Burke and facing the same way.
      ctx.save();
      ctx.translate(x + 38, r.y - 24);
      ctx.scale(-1, 1);
      ctx.drawImage(squishy, 0, 0, 20, 24, 0, 0, 20, 24);
      ctx.restore();
    }
    if (r.phased) {
      // The wall over the half of him that is inside it, not quite solid.
      ctx.save();
      ctx.globalAlpha = 0.8;
      const tx = Math.floor((r.x + 8) / TILE);
      for (let ty = Math.floor(y / TILE); ty <= Math.floor((r.y - 1) / TILE); ty++) {
        const id = level.get(level.fg, tx, ty);
        if (id) ctx.drawImage(tiles, (id - 1) * TILE, 0, TILE, TILE, tx * TILE - camX, ty * TILE, TILE, TILE);
      }
      ctx.restore();
      ctx.fillStyle = Math.floor(tick / 6) % 2 ? '#c8f0ff' : '#6a8aa0'; // where he meets the stone
      for (let i = 0; i < 4; i++) ctx.fillRect(tx * TILE - camX, y + 6 + ((i * 7 + tick) % 24), 1, 2);
    } else if (Math.floor(tick / 30) % 2 === 0 && (!r.needsClear || world.hunters.length === 0)) {
      drawText(ctx, AREA.help, x + 1, y - 9, '#d8ffe0');
    }
  }

  function renderGameOver() {
    ctx.fillStyle = '#020504';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawCentred(ctx, GAME_OVER.title, VIEW_W / 2, 84, '#ff5a3c');
    drawCentred(ctx, wrapText(gameOverCaption, 44), VIEW_W / 2, 104, '#b8d8c8');
    if (modeTicks > GAME_OVER_HOLD && Math.floor(modeTicks / 30) % 2 === 0) {
      drawCentred(ctx, GAME_OVER.prompt, VIEW_W / 2, 150, '#5a8a70');
    }
  }

  // The title screen: the logo over a sky of stars and the green glow on the
  // horizon, and under it a menu. Options has what the map's menu has, for
  // setting up before going in.
  const TITLE_STARS = Array.from({ length: 70 }, (_, i) => ({
    x: Math.floor(Math.abs(Math.sin(i * 12.9898) * 43758.5453) % VIEW_W),
    y: Math.floor(Math.abs(Math.sin(i * 78.233) * 12543.531) % 200),
    phase: i * 1.7, bright: i % 5 === 0,
  }));
  function renderTitle() {
    ctx.fillStyle = '#020308';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    for (const star of TITLE_STARS) {
      const lit = Math.sin(modeTicks * 0.03 + star.phase);
      if (lit < -0.6) continue;
      ctx.fillStyle = star.bright && lit > 0.3 ? '#ffffff' : lit > 0 ? '#8a9ad8' : '#3a4270';
      ctx.fillRect(star.x, star.y, 1, 1);
    }
    for (let i = 0; i < 36; i++) {
      ctx.fillStyle = `rgba(60, 200, 90, ${(0.006 * i * (1 + 0.15 * Math.sin(modeTicks * 0.02))).toFixed(3)})`;
      ctx.fillRect(0, VIEW_H - 36 + i, VIEW_W, 1);
    }
    drawLogo(ctx, Math.floor((VIEW_W - LOGO_W) / 2), 44, modeTicks);

    const items = titleMenu();
    const top = titleOptions ? 136 : 132;
    if (titleOptions) drawCentred(ctx, TITLE.options, VIEW_W / 2, 118, '#7ab890');
    for (const [i, item] of items.entries()) {
      const chosen = i === titleChoice, y = top + i * 14;
      drawCentred(ctx, item.label, VIEW_W / 2, y, chosen ? '#d8ffe0' : '#5a8a70');
      if (chosen) drawCrystal(ctx, Math.round(VIEW_W / 2 - textWidth(item.label) / 2) - 11, y, modeTicks);
    }
    if (items[titleChoice].warn) drawCentred(ctx, TITLE.newGameWarning, VIEW_W / 2, top + items.length * 14 + 6, '#ff8a6a');
    drawCentred(ctx, titleOptions ? TITLE.optionsHint : TITLE.hint, VIEW_W / 2, VIEW_H - 14, '#5a8a70');
  }

  // Head and shoulders from the idle frame of a character sheet, at 3x, in a frame.
  function drawPortrait(sheet, x, y) {
    ctx.fillStyle = '#2a4a3c';
    ctx.fillRect(x - 2, y - 2, 52, 46);
    ctx.fillStyle = '#0b1814';
    ctx.fillRect(x - 1, y - 1, 50, 44);
    ctx.drawImage(sheet, 0, 0, 16, 14, x, y, 48, 42);
  }

  function renderVillage() {
    ctx.fillStyle = '#020504';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawCentred(ctx, hub.name, VIEW_W / 2, 20, '#d8ffe0');
    if (atConcourse()) drawConcourse(); else drawConvoy();

    if (rosterOpen) { renderRoster(); return; }
    if (healOpen) { renderHeal(); return; }

    if (atConcourse()) {
      drawPortrait(hauler, 20, 104);
      drawCentred(ctx, VILLAGE.hauler, 44, 152, '#7ab890');
    } else {
      drawPortrait(ryman, 20, 104);
      drawCentred(ctx, VILLAGE.ryman, 44, 152, '#7ab890');
    }
    drawHubMenu();
  }

  // The concourse's long window, from inside: red land under a clouded sky
  // that flashes, and two dead haulers on their tracks in front.
  function drawConcourse() {
    const top = 32, bottom = 92;
    const flash = Math.floor(modeTicks / 7) % 23 === 0 || Math.floor(modeTicks / 5) % 41 === 0;
    ctx.fillStyle = flash ? '#4a2a3a' : '#1a0c12';
    ctx.fillRect(8, top, VIEW_W - 16, bottom - top);
    ctx.fillStyle = '#3a1810';
    for (let x = 8; x < VIEW_W - 8; x += 2) {
      const h = 10 + Math.round(4 * Math.sin(x / 23) + 2 * Math.sin(x / 7));
      ctx.fillRect(x, bottom - h, 2, h);
    }
    ctx.fillStyle = '#6a2e22';
    ctx.fillRect(8, bottom - 4, VIEW_W - 16, 4);
    ctx.fillStyle = '#d8d4c8'; // the window's white stone frame
    ctx.fillRect(4, top - 4, VIEW_W - 8, 4);
    ctx.fillRect(4, bottom, VIEW_W - 8, 4);
    for (const x of [4, 68, 132, 196, VIEW_W - 8]) ctx.fillRect(x, top, 4, bottom - top);
    for (const x of [40, 180]) ctx.drawImage(hauler, x, bottom - 12, 16, 16);
  }

  // The Village: the convoy at rest, side on: hulls off the ground, a
  // lantern on each, runes glowing underneath. The tall one is the Exernev.
  function drawConvoy() {
    const hulls = [[14, 22, 12], [44, 30, 16], [82, 26, 12], [116, 44, 30], [168, 28, 14], [204, 20, 10], [230, 16, 12]];
    const ground = 92;
    ctx.fillStyle = '#0c1a16';
    ctx.fillRect(0, ground, VIEW_W, 2);
    for (const [i, [x, w, h]] of hulls.entries()) {
      const bob = Math.round(Math.sin(modeTicks / 40 + i * 1.7));
      const y = ground - 6 - h + bob;
      ctx.fillStyle = '#1c2e26';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#2f4a3c';
      ctx.fillRect(x, y, w, 1);
      ctx.fillStyle = '#ffd27a';
      ctx.fillRect(x + Math.floor(w / 2), y + 3, 1, 2);
      ctx.fillStyle = Math.floor(modeTicks / 12 + i) % 3 ? '#5a9aff' : '#2a4a8a';
      ctx.fillRect(x + 2, y + h, w - 4, 1);
    }
  }

  function drawHubMenu() {
    for (const [i, item] of villageMenu().entries()) {
      const chosen = i === villageChoice;
      const colour = item.off ? (chosen ? '#6a7a72' : '#2f4a3c') : chosen ? '#d8ffe0' : '#5a8a70';
      drawText(ctx, item.label, 92, 104 + i * 10, colour);
      if (chosen && Math.floor(modeTicks / 20) % 2 === 0) {
        ctx.fillStyle = '#d8ffe0';
        ctx.fillRect(84, 106 + i * 10, 3, 1);
      }
    }

    // What the party holds.
    const held = [[VILLAGE.unidentified, crystal.raw], [VILLAGE.biomedical, crystal.biomedical], [VILLAGE.reanimation, crystal.reanimation]];
    for (const [i, [label, count]] of held.entries()) {
      drawCrystal(ctx, 176, 104 + i * 10, modeTicks + i * 13);
      drawText(ctx, `${label} ${count}`, 186, 104 + i * 10, count ? '#b8d8c8' : '#3a5a4c');
    }

    // One line: what was just done, or that Ryman is waiting.
    if (villageNote) drawCentred(ctx, villageNote, VIEW_W / 2, 180, '#d8ffe0');
    else if (story.beat.at === 'village' && !atConcourse()) drawCentred(ctx, VILLAGE.waiting, VIEW_W / 2, 180, '#ffd866');

    // The party.
    for (const [i, c] of party.entries()) {
      const y = 194 + i * 10;
      drawText(ctx, c.name, 40, y, '#d8ffe0');
      drawHealth(c, 76, y);
    }
  }

  // The living and their health, to pick who a biomedical crystal goes to.
  // The one under the cursor is shown large on the left.
  function renderHeal() {
    const list = healList();
    drawPortrait(sprites[list[healChoice].id], 20, 104);
    drawCentred(ctx, `${VILLAGE.biomedical} ${crystal.biomedical}`, 44, 152, crystal.biomedical ? '#7ab890' : '#3a5a4c');
    for (const [i, c] of list.entries()) {
      const y = 104 + i * 10, chosen = i === healChoice;
      drawText(ctx, c.name, 92, y, chosen ? '#ffffff' : party.includes(c) ? '#d8ffe0' : '#7ab890');
      drawHealth(c, 132, y);
      if (chosen && Math.floor(modeTicks / 20) % 2 === 0) {
        ctx.fillStyle = '#d8ffe0';
        ctx.fillRect(84, y + 2, 3, 1);
      }
    }
    drawCentred(ctx, villageNote || VILLAGE.healHint, VIEW_W / 2, 196, villageNote ? '#d8ffe0' : '#5a8a70');
    drawCentred(ctx, ROSTER.back, VIEW_W / 2, 210, '#5a8a70');
  }

  function drawHealth(c, x, y) {
    for (let k = 0; k < c.maxHealth; k++) {
      ctx.fillStyle = k < healthOf(c) ? '#ff5a3c' : '#2a2030';
      ctx.fillRect(x + k * 4, y, 3, 5);
    }
  }

  // Everyone who has joined, where they are, and how they are. The one under
  // the cursor is shown large on the left.
  function renderRoster() {
    const list = rosterList();
    const pick = list[rosterChoice];
    drawPortrait(sprites[pick.id], 20, 104);
    drawCentred(ctx, ROSTER.partySize(party.length, PARTY_SIZE), 44, 152, '#7ab890');
    for (const [i, c] of list.entries()) {
      const y = 104 + i * 10, chosen = i === rosterChoice;
      const where = fallen.has(c) ? ROSTER.fallen : party.includes(c) ? ROSTER.inParty : otherSquad && otherSquad.party.includes(c) ? ROSTER.withOther : atConcourse() ? ROSTER.atConcourse : ROSTER.atVillage;
      const colour = fallen.has(c) ? '#a04038' : party.includes(c) ? '#d8ffe0' : '#7ab890';
      drawText(ctx, c.name, 92, y, chosen ? '#ffffff' : colour);
      drawText(ctx, where, 132, y, colour);
      if (chosen && Math.floor(modeTicks / 20) % 2 === 0) {
        ctx.fillStyle = '#d8ffe0';
        ctx.fillRect(84, y + 2, 3, 1);
      }
    }
    if (!fallen.has(pick)) drawHealth(pick, 92, 104 + list.length * 10 + 6);
    const hint = fallen.has(pick) ? (crystal.reanimation ? ROSTER.hintRaise : '')
      : party.includes(pick) ? (atConcourse() ? ROSTER.hintLeaveConcourse : ROSTER.hintLeave)
      : otherSquad && otherSquad.party.includes(pick) ? '' : ROSTER.hintTake;
    drawCentred(ctx, villageNote || hint, VIEW_W / 2, 196, villageNote ? '#d8ffe0' : '#5a8a70');
    drawCentred(ctx, ROSTER.back, VIEW_W / 2, 210, '#5a8a70');
  }

  function renderStory() {
    ctx.fillStyle = '#020504';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Someone speaking has their portrait over their name; otherwise a title.
    const speaking = !!pageHead.speaker;
    if (speaking) drawPortrait(portraits[pageHead.speaker], VIEW_W / 2 - 24, 12);
    const top = speaking ? 62 : 40;
    drawCentred(ctx, pageHead.title, VIEW_W / 2, top, '#7ab890');
    ctx.fillStyle = '#2a4a3c';
    ctx.fillRect(VIEW_W / 2 - 40, top + 10, 80, 1);

    let budget = pageTicks * STORY_LETTERS_PER_TICK;
    const left = Math.floor((VIEW_W - STORY_WRAP * 4) / 2);
    for (const [i, line] of pages[pageIndex].entries()) {
      if (budget <= 0) break;
      drawText(ctx, line.slice(0, budget), left, top + 26 + i * 9, '#d8ffe0');
      budget -= line.length;
    }

    // Which page this is, and how to go on.
    for (let i = 0; i < pages.length; i++) {
      ctx.fillStyle = i === pageIndex ? '#d8ffe0' : '#2a4a3c';
      ctx.fillRect(VIEW_W / 2 - pages.length * 3 + i * 6, 196, 3, 3);
    }
    if (budget > 0 && Math.floor(modeTicks / 30) % 2 === 0) drawCentred(ctx, STORY_PROMPT, VIEW_W / 2, 208, '#5a8a70');
  }

  function render() {
    renderScene();
    if (fade) drawFade();
  }

  function renderScene() {
    if (helpOpen) { renderHelp(); return; }
    if (mode === 'gameover') { renderGameOver(); return; }
    if (mode === 'title') { renderTitle(); return; }
    if (mode === 'story') { renderStory(); return; }
    if (mode === 'village') { renderVillage(); return; }
    if (mode === 'overworld') {
      // The objective's place, if it is on this map. Taking the gate means
      // going to Saigon, and the hall inside the concourse is reached from
      // the concourse (or, from Throme, by way of the gate in Saigon).
      const at = story.beat.at === 'gate' ? (map === overworld ? 'saigon' : null)
        : story.beat.at === 'hall' ? (map === overworld ? 'saigon' : 'concourse') : story.beat.at;
      // Somewhere on Molunis is reached, from Throme, by the gate in Saigon.
      const goal = at && (map.cityFor(at) || (map === overworld && molunis.cityFor(at) && overworld.cityFor('saigon')));
      map.draw(ctx, goal || null);
      // The current objective, top right.
      const text = story.beat.goal;
      drawText(ctx, text, VIEW_W - 8 - textWidth(text), 8, '#a6e8b8');
      if (defending() && map === molunis && molunis.raid) {
        // How many raiding parties are still to be stopped: on the sand, or yet to drive out.
        const left = MAP.raidersLeft(molunis.raid.buggies.length + molunis.raid.ships.filter((s) => !s.deployed).length);
        drawText(ctx, left, VIEW_W - 8 - textWidth(left), 26, '#ff8a6a');
        if (canDispatch()) {
          const hint = otherSquad ? MAP.switchHint : MAP.dispatchHint;
          drawText(ctx, hint, VIEW_W - 8 - textWidth(hint), 35, '#a6e8b8');
        }
      }
      if (notice) {
        ctx.fillStyle = 'rgba(0, 4, 2, 0.72)';
        ctx.fillRect(0, 44, VIEW_W, 14);
        drawCentred(ctx, notice.text, VIEW_W / 2, 48, '#d8ffe0');
      }
    } else renderLevel();
    drawHud(player);
    // Crystal held, top right, under the objective.
    const held = crystal.raw + crystal.biomedical + crystal.reanimation;
    if (held > 0) {
      const text = String(held);
      drawText(ctx, text, VIEW_W - 8 - textWidth(text), 17, '#d8e4f8');
      drawCrystal(ctx, VIEW_W - 8 - textWidth(text) - 9, 17, tick);
    }
    if (menu.open) menu.draw(ctx, VIEW_W, VIEW_H, sprites, player.character);
    if (pauseOpen) drawPause();
  }

  // The game opens on the title screen: carry on (with a saved game), start
  // again, or options.
  const savedGame = loadGame();
  let titleChoice = 0, titleOptions = false;
  function titleMenu() {
    if (titleOptions) {
      const items = [{ label: music.muted ? PAUSE.unmute : PAUSE.mute, run: () => music.toggleMute() }];
      if (canFullscreen) items.push({ label: document.fullscreenElement ? PAUSE.window : PAUSE.full, run: () => toggleFullscreen() });
      items.push({ label: PAUSE.help, run: () => { helpOpen = true; helpScroll = 0; } });
      items.push({ label: TITLE.back, run: closeTitleOptions });
      return items;
    }
    const items = [];
    if (savedGame) items.push({ label: TITLE.continue, run: () => { restore(savedGame); resume(); } });
    items.push({ label: TITLE.newGame, warn: !!savedGame, run: () => { if (savedGame) clearGame(); beginBeat(story.beat); } });
    items.push({ label: TITLE.options, run: () => { titleOptions = true; titleChoice = 0; } });
    return items;
  }
  function closeTitleOptions() {
    titleOptions = false;
    titleChoice = titleMenu().length - 1; // back on OPTIONS
  }
  setMode('title');

  // ---- dev tools ----
  // For testing, not for players: the panel in devtools.js (the backquote
  // key) calls these. None of it is reachable from the game itself.

  // Jump to the start of a beat, with the world as it would be for someone
  // who had played straight there and done nothing optional: both maps are
  // put back to how they start, then every earlier beat is applied (its
  // places revealed, the Village moved, its objective cleared). The party,
  // its health and its crystal are left alone. The beat's pages then play
  // as usual, and drop the party wherever the beat starts.
  function devJumpTo(index) {
    overworld.reset();
    molunis.reset();
    molunis.gateOpen = true;
    bikesGone.length = 0;
    dronesGone.length = 0;
    map = overworld;
    for (const beat of BEATS.slice(0, index)) {
      for (const area of beat.reveals) reveal(area);
      for (const id of beat.recruits || []) recruit(byId(id));
      if (beat.village) overworld.moveCity('village', ...beat.village);
      if (beat.at === 'gate') {
        map = molunis;
        overworld.parkAt(overworld.cityFor('saigon')); // the Orion stays in Saigon
        continue;
      }
      const goal = beat.at && map.cityFor(beat.at);
      if (!goal) continue;
      if (!goal.hub) {
        map.markCleared(goal);
        // And the stages that lead into it (the road north, into Cisguard).
        for (const c of map.cities) if (c.leadsTo === goal.area) map.markCleared(c);
      }
      if (!goal.inside) map.parkAt(goal);
    }
    story.index = index;
    fade = null;
    swap = null;
    helpOpen = false;
    pauseOpen = false;
    notice = null;
    ambush = false;
    ambushBike = null;
    raidBuggy = null;
    recallSquad();
    menu.open = false;
    devStandUp();
    beginBeat(story.beat);
  }

  // Everyone joins, and the party is topped up to four from the living.
  function devFillRoster() {
    for (const c of CHARACTERS) recruited.add(c);
    for (const c of benched()) if (party.length < PARTY_SIZE) party.push(c);
    devStandUp();
    save();
  }

  // Everyone who fell is raised, and everyone is put at full health.
  function devHealAll() {
    fallen.clear();
    for (const c of CHARACTERS) player.health[c.id] = c.maxHealth;
    player.ammo = SHOTGUN_MAG;
    for (const c of benched()) if (party.length < PARTY_SIZE) party.push(c);
    devStandUp();
    save();
  }

  // After any of these there has to be a living party with one of them on
  // screen, even if the game was over or whoever was on screen had just died.
  function devStandUp() {
    for (const c of benched()) if (party.length < PARTY_SIZE) party.push(c);
    if (!party.length) { // everyone is dead and nobody was healed: raise the first party
      for (const c of STARTING_PARTY.map(byId)) { fallen.delete(c); player.health[c.id] = c.maxHealth; party.push(c); }
    }
    if (player.dead || !party.includes(player.character)) {
      menu.open = false;
      player.revive(party.includes(player.character) ? player.character : party[0], world);
    }
    if (mode === 'gameover') {
      map.parkAt(hubOf(map));
      enterVillage();
    }
  }

  const dev = new DevTools({
    beats: BEATS,
    jumpTo: devJumpTo,
    fillRoster: devFillRoster,
    healAll: devHealAll,
    status: () => ({
      beat: story.index,
      world: map === molunis ? 'Molunis' : 'Throme',
      mode,
      roster: CHARACTERS.map((c) => ({
        name: c.name,
        state: fallen.has(c) ? 'fallen' : party.includes(c) ? 'party' : recruited.has(c) ? 'waiting' : 'not joined',
        health: healthOf(c), maxHealth: c.maxHealth,
      })),
    }),
  });

  // Exposed for debugging and automated checks.
  window.throme = {
    player, input, menu, overworld, molunis, dev, get map() { return map; }, fallen, recruited, music, story, crystal, save, clearGame, characters: CHARACTERS,
    get party() { return party; },
    recruit: (id) => recruit(byId(id)),
    get level() { return level; },
    get world() { return world; },
    get mode() { return mode; },
    enterCity, enterAmbush, enterVillage,
    enterRaid: (buggy = molunis.raid?.buggies[0] || {}) => enterRaid(buggy), // a raiding party's fight, without driving to it
    step: (n = 1) => { for (let i = 0; i < n; i++) update(); render(); },
  };

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    acc += Math.min(100, now - last);
    last = now;
    if (dev.open) { letGoOfEverything(); acc = 0; } // the game waits while the dev tools are up
    while (acc >= STEP) { update(); acc -= STEP; }
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

start().catch((err) => {
  console.error(err);
  ctx.fillStyle = '#fff';
  ctx.fillText(String(err.message), 8, 16);
});
