// Headless checks of the game in a real browser. They drive it through
// `window.throme` (see AGENTS.md, Debugging): `step(n)` advances it n ticks,
// with the game's own frame loop switched off and Math.random seeded, so a
// run is the same every time.
//
//   npm install && npx playwright install chromium-headless-shell
//   npm test
//
// They check that mechanisms work, not how the game is tuned: change a
// number in world.js and these should still pass.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = 8700 + Math.floor(Math.random() * 90);
const URL_ = `http://127.0.0.1:${PORT}/`;
let server, browser;

before(async () => {
  server = spawn('python3', ['tools/serve.py', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try { await fetch(URL_); break; } catch { await new Promise((r) => setTimeout(r, 100)); }
  }
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  server?.kill();
});

// A fresh page on the title screen. `touch` emulates a phone held sideways.
async function open({ touch = false } = {}) {
  const context = await browser.newContext(touch
    ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }
    : { viewport: { width: 600, height: 560 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    let seed = 2008;
    Math.random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    window.requestAnimationFrame = () => 0; // only step() moves the game
    if (!sessionStorage.getItem('keepSave')) localStorage.clear(); // a fresh game, unless a test is reloading on purpose
  });
  await page.goto(URL_);
  await page.waitForFunction(() => window.throme && window.throme.mode === 'title');
  return { page, errors, close: () => context.close() };
}

test('every area loads and runs', async () => {
  const { page, errors, close } = await open();
  const areas = await page.evaluate(() => {
    const t = window.throme, seen = {};
    for (const map of [t.overworld, t.molunis]) {
      for (const city of map.cities) {
        if (city.hub) continue;
        t.dev.hooks.healAll();
        t.enterCity(city);
        t.input.right = true;
        t.input.attack = true;
        t.step(300);
        t.input.right = t.input.attack = false;
        seen[city.area] = t.mode;
      }
    }
    t.enterAmbush(); t.step(200); seen.ambush = t.mode;
    t.enterRaid(); t.step(200); seen.raid = t.mode;
    return seen;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(Object.keys(areas).length >= 14, `only ${Object.keys(areas)}`);
});

test("Atlas's blade knocks a bear back, and it comes again", async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme;
    t.dev.hooks.fillRoster();
    t.enterCity(t.overworld.cityFor('ruin1'));
    t.step(20);
    t.player.setCharacter(t.characters.find((c) => c.id === 'atlas'), t.world);
    const w = t.world;
    // One bear, roused, a little way off on open ground; everything else gone.
    const bear = w.beasts.find((b) => b.kind === 'bear');
    w.beasts = [bear];
    bear.x = t.player.x + 60;
    bear.y = t.player.y + t.player.h - bear.h;
    w.rouse(bear);
    let knocked = 0, cameAgain = false, hp = bear.hp;
    for (let i = 0; i < 400 && bear.hp > 0 && !t.player.dead; i++) {
      t.input.attack = i % 24 < 12;
      if (i % 24 === 0) t.input.pressed.attack = true;
      t.input.aim = { x: bear.x + bear.w / 2, y: bear.y + bear.h / 2 };
      const was = bear.thrown;
      t.step(1);
      if (!was && bear.thrown) knocked++;
      if (was && !bear.thrown && bear.state === 'charge') cameAgain = true;
    }
    return { knocked, cameAgain, hurt: bear.hp < hp };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(r.hurt, 'the bear was never hurt');
  assert.ok(r.knocked > 0, 'the bear was never knocked');
  assert.ok(r.cameAgain, 'the bear never landed and charged again');
});

test('the Regan camp only opens once every hunter is dead', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, w = () => t.world;
    t.enterCity(t.overworld.cityFor('regan'));
    t.step(20); // past the fade in, which holds everything still
    t.player.x = t.level.exitX + 4;
    t.step(2);
    const shut = t.mode;
    for (const b of w().beasts) { b.crystal = true; w().damageHunter(b, 99, true); }
    t.step(1);
    t.player.x = t.level.exitX + 4;
    t.step(1);
    return { shut, open: t.mode, left: w().huntersLeft(), dropped: w().crystals.length };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.equal(r.shut, 'level');
  assert.equal(r.open, 'clear');
  assert.equal(r.left, 0);
  assert.ok(r.dropped > 0, 'hunters carrying crystal dropped none');
});

test('Judas joins from the warehouse once the Protomac there are dead', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, w = () => t.world;
    t.enterCity(t.overworld.cityFor('ruin6'));
    t.step(20); // past the fade in
    const at = () => { t.player.x = w().rescue.x; t.player.y = w().rescue.y - t.player.h; t.player.vy = 0; };
    at();
    t.step(2);
    const early = w().rescue.done;
    for (const b of w().beasts) w().damageHunter(b, 99, true);
    at();
    t.step(2);
    return { early, who: w().rescue.who, done: w().rescue.done, recruited: [...t.recruited].map((c) => c.id) };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.equal(r.early, false, 'he came out with Protomac still about');
  assert.equal(r.who, 'judas');
  assert.ok(r.done, 'he was never reached');
  assert.ok(r.recruited.includes('judas'), 'he did not join');
  assert.ok(!r.recruited.includes('thomas'));
});

test('Thomas keeps to the concourse and sees to crystal there until the raid', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    const inParty = () => t.party.some((c) => c.id === 'thomas');
    t.dev.hooks.jumpTo(8); // the Forge: the hall is behind them, the raid ahead
    skip();
    t.enterVillage();
    const menu = t.hubMenu;
    t.rosterPick('thomas');
    const refused = !inParty() && t.hubNote.length > 0;
    t.dev.hooks.jumpTo(10); // the raid is beaten
    skip();
    t.enterVillage();
    if (!inParty()) t.rosterPick('thomas'); // the jump may have put him in already
    return { recruited: [...t.recruited].some((c) => c.id === 'thomas'), menu, refused, joins: inParty() };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(r.recruited, 'Ryman never sent him');
  const entry = (label) => r.menu.find((m) => m.label === label);
  assert.equal(entry('IDENTIFY CRYSTAL')?.off, 'NO UNIDENTIFIED CRYSTAL');
  assert.ok(entry('HEAL'), 'no healing at the concourse');
  assert.ok(r.refused, 'he went out before the raid');
  assert.ok(r.joins, 'he would not go out after the raid');
});

test('each kind of crystal is explained the first time it is identified, and not again', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    t.dev.hooks.jumpTo(1);
    skip();
    t.enterVillage();
    const identify = () => { t.crystal.raw = 80; t.identify(); const n = t.pageCount; skip(); return n; }; // 80 pieces: both kinds turn up
    const first = identify();
    return { first, explained: { ...t.crystal.explained }, second: identify() };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.explained, { biomedical: true, reanimation: true });
  assert.equal(r.first, 3, 'the list, then a page for each kind');
  assert.equal(r.second, 1, 'a kind was explained twice');
});

test('hurting one insect of a waiting swarm sets all of it on the party', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    t.dev.hooks.jumpTo(1);
    skip();
    const ruin = t.overworld.cities.find((c) => c.kind === 'ruin' || /ruin/i.test(c.area));
    t.enterCity(ruin);
    t.step(40);
    const insects = t.world.beasts.filter((b) => b.kind === 'insect');
    const swarm = insects.filter((b) => b.swarm === insects[insects.length - 1].swarm); // the furthest: nobody has noticed the party
    const others = insects.filter((b) => b.swarm !== swarm[0].swarm);
    const waiting = swarm.every((b) => b.state === 'idle');
    t.world.damageHunter(swarm[0], 1, false);
    return {
      size: swarm.length, waiting,
      roused: swarm.every((b) => b.state !== 'idle'),
      othersLeft: others.length > 0 && others.every((b) => b.state === 'idle'),
    };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(r.size > 1 && r.waiting, 'no waiting swarm to test with');
  assert.ok(r.roused, 'some of the swarm stayed where they were');
  assert.ok(r.othersLeft, 'another swarm came too');
});

test("Cisguard's toasters and guns are up off the floor", async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    t.dev.hooks.jumpTo(5);
    skip();
    t.enterCity(t.overworld.cityFor('cisguard'));
    t.step(60);
    const floor = t.level.pixelHeight - 2 * 16;
    const guns = t.world.beasts.filter((b) => b.kind === 'turret').map((b) => floor - (b.y + b.h));
    return { guns, toasters: t.world.beasts.filter((b) => b.kind === 'toaster' && b.state === 'idle').map((b) => floor - (b.y + b.h)) };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(r.toasters.length > 0, 'no toasters waiting');
  assert.ok(r.toasters.every((up) => up >= 16), `a toaster is on the floor: ${r.toasters}`);
  assert.ok(r.guns.length > 0 && r.guns.every((up) => up >= 48), `a gun is missing or within reach of the floor: ${r.guns}`);
});

test('the ending plays through unskipped, with everyone alive on the hill', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    t.dev.hooks.jumpTo(1);
    skip();
    t.dev.hooks.fillRoster(); // more than a party's worth
    const from = t.mode;
    t.playEnding(0);
    const seen = [];
    for (let i = 0; i < 4000 && t.ending.name !== 'hill'; i += 10) { t.step(10); if (seen[seen.length - 1] !== t.ending.name) seen.push(t.ending.name); }
    t.step(400); // meteors falling
    const onHill = { who: t.ending.party.map((c) => c.id), meteors: t.ending.meteors.length };
    const press = () => { for (const b of ['attack', 'jump', 'cancel', 'menu']) { t.input.pressed = { [b]: true }; t.step(2); } return t.mode; };
    const early = press(); // nothing skips it or leaves it
    for (let i = 0; i < 6000 && !t.ending.finished; i += 20) t.step(20);
    t.input.pressed = { jump: true };
    t.step(2);
    const jumped = t.mode;
    t.input.pressed = { attack: true }; // the epilogue has stopped: the primary button goes on
    t.step(2);
    return { from, seen, onHill, early, part: t.ending.name, jumped, after: t.mode, alive: [...t.recruited].filter((c) => !t.fallen.has(c)).map((c) => c.id).sort() };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.seen, ['star', 'map', 'hill']);
  assert.ok(r.onHill.meteors > 0, 'nothing is happening on the hill');
  assert.deepEqual([...r.onHill.who].sort(), r.alive, 'not everyone alive is on the hill');
  assert.ok(r.onHill.who.length > 4, 'nobody from outside the party to test with');
  assert.equal(r.early, 'ending', 'a button left it early');
  assert.equal(r.part, 'hill');
  assert.equal(r.jumped, 'ending', 'the secondary button left it');
  assert.equal(r.after, r.from, 'leaving did not go back to where it was started from');
});

test('a saved game comes back as it was', async () => {
  const { page, errors, close } = await open();
  const before = await page.evaluate(() => {
    const t = window.throme;
    t.dev.hooks.jumpTo(9);
    for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); }
    t.crystal.raw = 3;
    t.save();
    return { beat: t.story.index, molunis: t.map === t.molunis, party: t.party.map((c) => c.id), raw: t.crystal.raw };
  });
  await page.evaluate(() => sessionStorage.setItem('keepSave', '1'));
  await page.reload();
  await page.waitForFunction(() => window.throme && window.throme.mode === 'title');
  const after = await page.evaluate(() => {
    const t = window.throme;
    t.input.pressed.attack = true; // CONTINUE is first on the title menu when there is a save
    t.step(2);
    return { mode: t.mode, beat: t.story.index, molunis: t.map === t.molunis, party: t.party.map((c) => c.id), raw: t.crystal.raw };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.equal(after.mode, 'overworld');
  assert.deepEqual({ ...after, mode: undefined }, { ...before, mode: undefined });
});

test('on a touch screen, a tap on the stick attacks briefly and aims at the nearest enemy', async () => {
  const { page, errors, close } = await open({ touch: true });
  const r = await page.evaluate(() => {
    const t = window.throme;
    t.enterCity(t.overworld.cityFor('regan'));
    t.step(30);
    const el = document.getElementById('stick'), box = el.getBoundingClientRect();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    const finger = (type) => el.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true }));
    const held = [];
    finger('pointerdown');
    for (let i = 0; i < 6; i++) { t.step(1); held.push(t.input.attack); }
    finger('pointerup');
    t.step(1);
    const afterHold = t.input.attack;
    finger('pointerdown');
    finger('pointerup');
    const tap = [];
    for (let i = 0; i < 6; i++) { t.step(1); tap.push(t.input.attack); }
    return { touch: document.body.classList.contains('touch'), held, afterHold, tap, aimed: !!t.input.aim };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(r.touch, 'the page did not switch to touch');
  assert.deepEqual(r.held, [false, false, false, false, true, true], 'a still finger should attack after a short wait');
  assert.equal(r.afterHold, false);
  assert.deepEqual(r.tap, [true, true, true, false, false, false], 'a tap should hold the attack for a few ticks');
  assert.ok(r.aimed, 'nothing was aimed at');
});
