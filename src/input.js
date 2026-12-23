// Input: the keyboard, the mouse, and the touch controls over the page's
// edges (index.html). The rest of the game sees only `input`: the actions
// held and pressed, and the aim point. Nothing else here is game logic.
import { PAGE } from './text.js';

const KEYS = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  KeyZ: 'jump', Space: 'jump',
  KeyX: 'attack', ShiftLeft: 'attack', ShiftRight: 'attack',
  KeyC: 'ability', KeyE: 'ability',
  KeyR: 'reload',
  Enter: 'menu', Tab: 'menu',
  Escape: 'cancel',
  KeyH: 'help',
  KeyP: 'squad',
};
// The game is played with the directions and four buttons, the way a pad
// would have them:
//   attack  the primary button. In an area it attacks; everywhere else it
//           chooses, confirms, turns the page, and on the map enters a place.
//   jump    the secondary button. In an area it jumps; everywhere else it
//           goes back, skips the rest of the story pages, and on the map
//           during a raid changes to the other party.
//   ability the third button: C, E or the right mouse button, and a small
//           button over the jump button on a touch screen. In an area it
//           uses whatever ability the character on screen has (crystal.js:
//           a punch, a barrier while it is held, a moment of slowed time),
//           and does nothing if they have none. Nowhere else does it do
//           anything.
//   menu    start. In an area it is the swap menu and nothing else; on the
//           map it opens a menu with the swap, the help, music, sound and full screen.
// The rest are extras the keyboard has and a pad does not: Escape goes back
// as jump does, Enter and Tab (start) also choose in a menu, H is the help
// from anywhere, M mutes music and sound, P changes party, and R reloads Thomas's shotgun
// or Malloc's needles early (they reload by themselves when they are empty).
//
// Held state per action, plus `pressed`: actions that went down since the
// last update tick. `jumpPressed` is the same idea for jumping (jump or up).
// `aim` is the point aimed at in level pixels, and `aimScreen` the same
// point on the screen, or both null when nothing is aiming (see updateAim).
export const input = {
  aim: null, aimScreen: null,
  left: false, right: false, up: false, down: false, jump: false, attack: false, ability: false, reload: false, menu: false, cancel: false,
  jumpPressed: false,
  pressed: {},
};

// The page is being played by touch: see "touch".
export const touch = { used: false };

// An action goes down. Up is also jump, on the keyboard and on the touch pad.
function press(action) {
  input.pressed[action] = true;
  if (action === 'jump' || action === 'up') input.jumpPressed = true;
  input[action] = true;
}

// Let go of everything held and forget what was pressed: across a fade, or
// while the dev tools are up.
export function letGoOfEverything() {
  for (const action of Object.values(KEYS)) input[action] = false;
  input.jumpPressed = false;
  input.pressed = {};
}

// ---- touch -----------------------------------------------------------------
//
// On a touch screen the page shows controls over its edges (index.html): a
// direction pad on the left; on the right a jump button and the stick, which
// is the attack button and the aim in one; and start in the corner. Each
// control follows the finger that went down on it, so any number can be held
// at once.
//
// The stick: a finger down on it is the attack button held, and where the
// finger is from where it went down is the aim. The further it is dragged
// (up to STICK_FULL), the further off the aim point is: from AIM_NEAR pixels
// from whoever is on screen to the edge of the screen that way, so that
// anything in view can be aimed at. So that the first shot is not wasted,
// the attack does not start until the finger has moved STICK_DEAD or
// STICK_WAIT ticks have gone by. A finger that never moves, a tap included,
// aims at the nearest enemy in view (one with a clear line to it, if there
// is one), or straight ahead. The aim stays put for AIM_LINGER ticks after
// the finger lifts: Jasper throws on letting go, and the thumb has to leave
// the stick to jump. The waits are counted in ticks, not milliseconds, so
// that they hold however the frame rate goes and `throme.step` drives them.
const STICK_DEAD = 10, STICK_FULL = 52; // CSS pixels
const STICK_WAIT = 5, TAP_HOLD = 4;     // ticks; a tap holds the attack for TAP_HOLD
const AIM_NEAR = 36, AIM_FAR = 120, AIM_LINGER = 24;
const PAD_DEAD = 14;                    // CSS pixels from the middle of the pad before it reads a direction
const stick = { held: false, dragged: false, firing: false, dx: 0, dy: 0, ax: 0, ay: 0, linger: 0, wait: 0, tap: 0 };

function fire() {
  stick.wait = 0;
  if (stick.firing) return;
  stick.firing = true;
  input.attack = true;
  input.pressed.attack = true;
}
function cease() {
  stick.firing = false;
  stick.tap = 0;
  input.attack = false;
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

// ---- full screen -------------------------------------------------------------
// Full screen, and back (the map's menu). Not every browser can: Safari on
// a phone cannot. A browser only allows it in answer to a press, and to a
// finger only as it lifts, so if it is refused it is tried once more as
// the next finger comes up.
export const canFullscreen = !!document.documentElement.requestFullscreen;
let fullscreenWanted = false;
export function toggleFullscreen(again = true) {
  const done = document.fullscreenElement ? document.exitFullscreen()
    : document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => {
      const o = screen.orientation;
      if (o && o.lock) o.lock('landscape').catch(() => {});
    });
  done.catch(() => { fullscreenWanted = again; });
}

// ---- setting up ----------------------------------------------------------------

// Where the mouse is on the canvas, in game pixels, once it has been seen there.
const mouse = { x: 0, y: 0, seen: false };
let view = { w: 0, h: 0 };

// Hook everything up. `canvas` is the game's, `size` its size in game pixels
// ({ w, h }). `on` has callbacks: `gesture` for anything the player does
// (a browser allows sound to start only then), `mute` for the M key, and
// `layout` for when the page has to be fitted again (touch found, full
// screen changed).
export function initInput(canvas, size, on) {
  view = size;

  // A browser lets sound start only in answer to something the player did,
  // and what counts differs: a key going down does, but a finger only counts
  // as it lifts, not as it lands. So every kind of press tries, both ends.
  for (const type of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'touchend', 'click']) {
    window.addEventListener(type, on.gesture, true);
  }

  window.addEventListener('keydown', (e) => {
    // Leave the browser's own shortcuts alone. Cmd+R is "reload the page", not
    // "reload the gun": taking it both blocks the page reload and, because
    // macOS sends no key-up for a key released while Cmd is held, leaves the
    // game thinking the key is still down.
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === 'KeyM' && !e.repeat) on.mute();
    const action = KEYS[e.code];
    if (!action) return;
    e.preventDefault();
    if (e.repeat) return;
    press(action);
  });
  window.addEventListener('keyup', (e) => {
    // Key-ups can go missing while Cmd is down, so letting go of it lets go of everything.
    if (e.key === 'Meta') letGoOfEverything();
    const action = KEYS[e.code];
    if (action) input[action] = false;
  });

  // Pointer events, and only the mouse's: a finger on the canvas does nothing.
  const trackMouse = (e) => {
    const box = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - box.left) * view.w / box.width;
    mouse.y = (e.clientY - box.top) * view.h / box.height;
    mouse.seen = true;
  };
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') trackMouse(e); });
  // The left button attacks and the right is the ability button (its menu
  // is switched off below). With one already down the other arrives as a
  // pointermove whose `buttons` has changed, not as a pointerdown, so both
  // are read from `buttons` on every mouse event.
  let buttons = 0;
  const readButtons = (e, over) => {
    for (const [bit, action] of [[1, 'attack'], [2, 'ability']]) {
      const was = buttons & bit, is = e.buttons & bit;
      if (is && !was && over) press(action);
      else if (!is && was) input[action] = false;
    }
    buttons = over ? e.buttons : buttons & e.buttons; // off the canvas a button can only come up
  };
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') readButtons(e, true); });
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse') return;
    e.preventDefault();
    trackMouse(e);
    readButtons(e, true);
  });
  window.addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') readButtons(e, false); });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('blur', () => {
    letGoOfEverything();
    stick.held = stick.firing = false;
    stick.wait = stick.tap = 0;
  });

  window.addEventListener('pointerup', () => {
    if (!fullscreenWanted) return;
    fullscreenWanted = false;
    toggleFullscreen(false);
  }, true);
  document.addEventListener('fullscreenchange', on.layout);

  // The page's own few words.
  document.getElementById('hint').textContent = PAGE.hint;
  document.getElementById('turn').textContent = PAGE.turn;
  // The touch buttons carry the names of the keys they stand for, so the
  // game's hints ("X TO CHOOSE") read the same by touch.
  document.getElementById('start').textContent = PAGE.menu;
  document.getElementById('knob').textContent = PAGE.attack;
  document.getElementById('jump').textContent = PAGE.jump;
  document.getElementById('ability').textContent = PAGE.ability;

  initTouch(on.layout);
}

function initTouch(layout) {
  const useTouch = () => {
    if (touch.used) return;
    touch.used = true;
    document.body.classList.add('touch');
    mouse.seen = false;
    layout();
  };
  if (window.matchMedia('(hover: none) and (pointer: coarse)').matches) useTouch();
  window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') useTouch(); }, true);

  const root = document.getElementById('touch');
  // Safari would otherwise zoom on a double tap or a pinch, and scroll on a drag.
  root.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  for (const el of root.querySelectorAll('[data-action]')) {
    const action = el.dataset.action;
    followFinger(el, () => press(action), null, () => { input[action] = false; });
  }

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

  // The stick.
  const el = document.getElementById('stick'), knob = document.getElementById('knob');
  let ox = 0, oy = 0;
  followFinger(el, (e) => {
    ox = e.clientX;
    oy = e.clientY;
    Object.assign(stick, { held: true, dragged: false, dx: 0, dy: 0, wait: STICK_WAIT, tap: 0 });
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
    else { fire(); stick.tap = TAP_HOLD; } // a tap
  });
}

// ---- each tick -------------------------------------------------------------------

// Count down the stick's waits. Called at the start of every update tick,
// before what was pressed is read.
export function tickInput() {
  if (stick.wait > 0 && --stick.wait === 0 && stick.held) fire();
  if (stick.tap > 0 && --stick.tap === 0) cease();
}

// Work out the aim for this tick of a level: from the stick on a touch
// screen, otherwise from the mouse once it has been over the canvas. Sets
// `input.aimScreen` (screen pixels, which the camera's lean and the
// crosshair go by) and `input.aim` (level pixels).
export function updateAim(player, world, cameraX, cameraY = 0) {
  const at = touch.used ? stickAim(player, world, cameraX, cameraY) : mouse.seen ? { x: mouse.x, y: mouse.y } : null;
  input.aimScreen = at;
  input.aim = at && { x: at.x + cameraX, y: at.y + cameraY };
}

// Where the stick is aiming, on the screen, or null.
function stickAim(player, world, cameraX, cameraY) {
  if (stick.held || stick.firing) stick.linger = AIM_LINGER;
  else if (stick.linger > 0) stick.linger--;
  if (stick.linger === 0) return null;
  const cx = player.x + player.w / 2, cy = player.y + 12;
  if (stick.dragged) {
    if (stick.held) {
      const far = Math.hypot(stick.dx, stick.dy) || 1;
      const ux = stick.dx / far, uy = stick.dy / far;
      // How far it is to the edge of the screen that way.
      const sx = cx - cameraX, sy = cy - cameraY;
      const edge = Math.max(AIM_NEAR, Math.min(
        ux > 0 ? (view.w - 1 - sx) / ux : ux < 0 ? -sx / ux : Infinity,
        uy > 0 ? (view.h - 1 - sy) / uy : uy < 0 ? -sy / uy : Infinity,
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
      if (tx < cameraX || tx > cameraX + view.w || ty < cameraY || ty > cameraY + view.h) continue;
      const score = Math.hypot(tx - cx, ty - cy) + (world.lineOfSight(cx, cy, tx, ty) ? 0 : 1000) + (t.state === 'wreck' ? 500 : 0); // what is broken down can wait
      if (score < bestScore) { best = { x: tx, y: ty }; bestScore = score; }
    }
    stick.ax = best ? best.x - cx : player.facing * AIM_FAR * 0.6;
    stick.ay = best ? best.y - cy : 0;
  }
  return { x: cx - cameraX + stick.ax, y: cy - cameraY + stick.ay };
}
