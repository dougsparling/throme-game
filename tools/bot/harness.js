// Runs the game from outside it, a tick at a time, so that the same seed and
// the same buttons always give the same game. The bot plays through this and
// the replay plays back through it. A classic script: it has to be in the
// page before the game's modules load.
//
// The game itself is not changed for it. What it takes over:
//   - requestAnimationFrame: the game's own loop never runs; `tick` steps it.
//   - Math.random: seeded. Drawing and sound use a second stream, so a run
//     goes the same with them off (the bot) and on (the replay).
//   - the keyboard and mouse: only events made here reach the game.
//
// Buttons are a bit mask, BUTTONS in order; the mouse is a point on the
// 256x240 screen in whole pixels.
(() => {
  const BUTTONS = ['left', 'right', 'up', 'down', 'jump', 'attack', 'ability', 'menu', 'cancel', 'squad'];
  const CODES = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyZ', 'KeyX', 'KeyC', 'Enter', 'Escape', 'KeyP'];
  const BIT = Object.fromEntries(BUTTONS.map((b, i) => [b, 1 << i]));

  // ---- randomness ----
  const stream = (seed) => { // mulberry32
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  let play = stream(1), cosmetic = false;
  const show = stream(77);
  Math.random = () => (cosmetic ? show() : play());
  const forShow = (fn) => { const was = cosmetic; cosmetic = true; try { return fn(); } finally { cosmetic = was; } };

  // ---- the page ----
  const realFrame = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = () => 0;
  const realMatch = window.matchMedia.bind(window);
  window.matchMedia = (q) => (q.includes('coarse') ? { matches: false, addEventListener() {} } : realMatch(q)); // a replay on a phone is not played by touch
  if (window.THROME_QUIET) delete window.AudioContext, delete window.webkitAudioContext;
  let mine = false; // an event of ours is on its way
  for (const type of ['keydown', 'keyup', 'pointermove', 'pointerdown', 'pointerup', 'touchend', 'click', 'blur']) {
    window.addEventListener(type, (e) => { if (!mine && !(type === 'click' && e.target.closest && e.target.closest('#bar'))) e.stopImmediatePropagation(); }, true); // (clicks on the replay's own bar aside)
  }
  const send = (to, event) => { mine = true; try { to.dispatchEvent(event); } finally { mine = false; } };

  const H = {
    BUTTONS, BIT, realFrame,
    ticks: 0,        // in this segment
    log: [],         // of this segment: [ticks since the last entry, mask, mouse x, mouse y], one per change
    mask: 0, mx: 128, my: 120,
    since: 0,
    skipping: false, // no sounds while a replay is going through quickly

    // Wait for the title screen after the page loads, but not for ever.
    async ready(seconds = 60) {
      const by = performance.now() + seconds * 1000;
      while (!(window.throme && window.throme.mode === 'title')) {
        if (performance.now() > by) throw new Error(`the game did not get to its title screen in ${seconds} seconds`);
        await new Promise((r) => setTimeout(r, 5));
      }
      const canvas = document.getElementById('screen');
      canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 256, height: 240 }); // so that the mouse is in whole pixels at any size
      const { sfx } = window.throme;
      for (const name of ['play', 'hum']) { const was = sfx[name].bind(sfx); sfx[name] = (...a) => { if (!H.skipping) forShow(() => was(...a)); }; }
      H.canvas = canvas;
    },

    // Start a segment: from the title screen (`slot` null), or by loading a
    // save slot. Everything random from here on follows from `seed`.
    async begin(seed, slot = null) {
      H.set(0, 128, 120);
      play = stream(seed);
      if (slot !== null && !(await window.throme.slots.load(slot))) throw new Error(`nothing in slot ${slot}`);
      H.ticks = H.since = 0;
      H.log = [];
    },

    // Put the buttons and the mouse where they are to be.
    set(mask, mx, my) {
      if (mx !== H.mx || my !== H.my) {
        send(H.canvas, new PointerEvent('pointermove', { clientX: mx, clientY: my, pointerType: 'mouse', bubbles: true }));
        H.mx = mx; H.my = my;
      }
      const changed = mask ^ H.mask;
      if (changed) {
        for (let i = 0; i < BUTTONS.length; i++) {
          if (changed & (1 << i)) send(window, new KeyboardEvent(mask & (1 << i) ? 'keydown' : 'keyup', { code: CODES[i], key: CODES[i], bubbles: true }));
        }
        H.mask = mask;
      }
    },

    // One tick with these buttons held. A button the game has let go of by
    // itself (across a fade) has to come up before it can go down again.
    tick(want = 0, mx = H.mx, my = H.my, draw = false) {
      const { input } = window.throme;
      let mask = want;
      for (let i = 0; i < BUTTONS.length; i++) {
        const bit = 1 << i;
        if (BUTTONS[i] !== 'squad' && (want & bit) && (H.mask & bit) && !input[BUTTONS[i]]) mask &= ~bit;
      }
      H.raw(mask, Math.max(0, Math.min(255, Math.round(mx))), Math.max(0, Math.min(239, Math.round(my))), draw);
    },
    raw(mask, mx, my, draw = false) {
      if (mask !== H.mask || mx !== H.mx || my !== H.my || !H.log.length) { H.log.push([H.since, mask, mx, my]); H.since = 0; }
      H.set(mask, mx, my);
      window.throme.step(1, false);
      H.ticks++;
      H.since++;
      if (draw) H.draw();
    },
    draw() { forShow(() => window.throme.render()); },

    // The segment as recorded so far.
    recording() { return { ticks: H.ticks, log: H.log.slice() }; },

    // A number that differs if the game does: where things are, and the randomness.
    hash() {
      const t = window.throme, p = t.player;
      const parts = [t.mode, t.story.index, p.x, p.y, p.character.id, JSON.stringify(p.health), JSON.stringify(t.crystal), t.map.vehicle.x, t.map.vehicle.y, t.map.tick];
      if (t.world) parts.push(t.world.tick, ...t.world.beasts.map((b) => `${b.kind}${b.x},${b.y},${b.hp}`), t.world.shots.length);
      const text = parts.join('|');
      let h = 2166136261;
      for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
      return h >>> 0;
    },
  };
  window.harness = H;
})();
