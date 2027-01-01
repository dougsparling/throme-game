// Headless checks of the game in a real browser. They drive it through
// `window.throme` (see docs/code.md, Debugging): `step(n)` advances it n ticks,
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
import { readFileSync } from 'node:fs';
import { AREAS } from '../src/level.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const WORDS = JSON.parse(readFileSync(`${ROOT}src/text.json`, 'utf8')); // to check against what the game says as it is now, however it is worded
const PORT = 20000 + process.pid % 20000; // its own, so that parts of the suite can run side by side
const URL_ = `http://127.0.0.1:${PORT}/`;

// Is all of `words` (a line of WORDS, or everything under a part of it) in what
// is being said? By default that is the story pages that are up. `values` fills
// slots; one it does not have, or a button, can be anything. It and WORDS are
// there inside the page as well.
function tells(words, values = {}, said = window.throme.pageWords.join(' ')) {
  const flat = (v) => (typeof v === 'string' ? [v] : Object.values(v).flatMap(flat));
  const plain = (text) => text.replace(/\s+/g, ' ').trim(), exactly = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const lines = flat(words).map(plain).filter(Boolean);
  return lines.length > 0 && lines.every((line) => new RegExp(line.split(/(\{\w+\})/)
    .map((part, i) => (i % 2 ? (part.slice(1, -1) in values ? exactly(String(values[part.slice(1, -1)])) : '.+?') : exactly(part))).join('')).test(plain(said)));
}

let server, browser;

before(async () => {
  server = spawn(process.execPath, ['tools/serve.mjs', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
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
  await page.addInitScript(`window.WORDS = ${JSON.stringify(WORDS)}; window.tells = ${tells};`);
  await page.addInitScript(() => {
    let seed = 2008;
    Math.random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    window.requestAnimationFrame = () => 0; // only step() moves the game
    // Whoever was just killed goes down and lies there a while: on to the swap menu, or whatever comes of it.
    window.afterDeath = () => {
      const t = window.throme;
      t.step(1);
      for (let i = 0; i < 600 && t.mode === 'level' && t.player.dead && !t.menu.open && !t.wiping; i++) t.step(1);
    };
    if (!sessionStorage.getItem('keepSave')) localStorage.clear(); // a fresh game, unless a test is reloading on purpose
  });
  await page.goto(URL_);
  await page.waitForFunction(() => window.throme && window.throme.mode === 'title', null, { polling: 50 }); // on a timer: with requestAnimationFrame off the page may draw no frames to poll on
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

test("Michael's arrowhead flies while attack is held, and burns out when it is let go", async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme;
    t.dev.hooks.fillRoster();
    t.enterCity(t.overworld.cityFor('ruin1'));
    t.step(20);
    t.player.setCharacter(t.characters.find((c) => c.id === 'michael'), t.world);
    const w = t.world;
    w.beasts = []; // nothing for it to hit
    const arrows = () => w.shots.filter((s) => s.kind === 'arrow').length;
    t.input.aim = { x: t.player.x + 40, y: t.player.y - 60 }; // up into open air, where it circles
    t.input.attack = true;
    t.step(60);
    const held = arrows();
    t.input.attack = false;
    t.step(2);
    const released = arrows();
    // A new one can go at once.
    t.input.attack = true;
    t.step(2);
    const again = arrows();
    t.input.attack = false;
    return { held, released, again };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, { held: 1, released: 0, again: 1 });
});

test("swapping Michael out takes his arrowhead with him, and nobody's wait before their next attack is lost by swapping, or runs down off the screen", async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player;
    const who = (id) => t.characters.find((c) => c.id === id);
    t.dev.hooks.fillRoster();
    t.enterCity(t.overworld.cityFor('ruin1'));
    t.step(20);
    const w = t.world;
    w.beasts = [];
    t.world.calm = () => false; // as in a fight: otherwise there is no waiting for anything
    p.setCharacter(who('michael'), w);
    t.input.aim = { x: p.x + 40, y: p.y - 60 };
    t.input.attack = true;
    t.step(5);
    const arrows = () => w.shots.filter((s) => s.kind === 'arrow').length;
    const loosed = arrows();
    p.setCharacter(who('atlas'), w);
    const gone = arrows();
    // It has just hit something as he goes: his wait for that is his, not that of whoever comes on.
    t.input.attack = false;
    p.setCharacter(who('michael'), w);
    w.arrowLanded = true;
    p.setCharacter(who('atlas'), w);
    const landed = { michael: p.clocks.michael.cooldown, atlas: p.cooldown };
    // Judas has fired: out and straight back, and the bolt is still to work.
    p.setCharacter(who('judas'), w);
    p.cooldown = 36;
    p.setCharacter(who('malloc'), w);
    const fresh = p.cooldown;
    p.setCharacter(who('judas'), w);
    const back = p.cooldown;
    // Off the screen it stands still, and on it it runs down.
    p.setCharacter(who('malloc'), w);
    t.step(10);
    p.setCharacter(who('judas'), w);
    const later = p.cooldown;
    t.step(10);
    const sooner = p.cooldown;
    // Atlas part way through a stroke: the rest of it is still to come.
    p.setCharacter(who('atlas'), w);
    p.cooldown = 0;
    t.input.attack = true;
    t.step(18);
    const swinging = !!p.swing;
    p.setCharacter(who('malloc'), w);
    p.setCharacter(who('atlas'), w);
    const rest = p.cooldown;
    t.step(rest - 1);
    const early = !!p.swing;
    t.step(2);
    const again = !!p.swing;
    t.input.attack = false;
    return { loosed, gone, landed, fresh, back, later, sooner, swinging, rest, early, again };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, { loosed: 1, gone: 0, landed: { michael: 30, atlas: 0 }, fresh: 0, back: 36, later: 36, sooner: 26, swinging: true, rest: 15, early: false, again: true });
});

test('every roof with a sniper on it can be got to by Atlas, who jumps lowest, up a ladder where there is no other way, and he can drop back down it', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player, FLOOR = 13, out = {};
    // [area or ambush street, the ladder's column, which side of it the roof is on, how high the roof is, how high the ladder starts from]
    const climbs = [['regan', 26, 1, 5, 0], ['regan', 57, 1, 5, 2], ['saigon', 53, 1, 3, 0], ['ruin6', 19, 1, 4, 0], ['ruin6', 52, -1, 6, 0], [0, 7, -1, 3, 0], [0, 24, 1, 3, 0], [2, 9, 1, 4, 0], [2, 22, -1, 4, 0]];
    const up = () => FLOOR - (p.y + p.h) / 16;
    const enter = (area) => {
      t.dev.hooks.fillRoster();
      if (typeof area === 'number') t.enterAmbush(null, area); else t.enterCity(t.overworld.cityFor(area));
      t.step(30);
      t.world.beasts = [];
      p.setCharacter(t.characters.find((c) => c.id === 'atlas'), t.world);
      t.input.aim = null;
    };
    const stand = (x, height) => { p.x = x; p.y = (FLOOR - height) * 16 - p.h; p.vx = p.vy = 0; t.step(3); };
    const jump = () => { t.input.jumpPressed = t.input.jump = true; t.step(1); t.input.jumpPressed = false; };
    for (const [area, x, side, roof, foot] of climbs) {
      enter(area);
      stand(x * 16 + (side > 0 ? 5 : 1), foot);
      const toward = side > 0 ? 'right' : 'left';
      let got = false;
      for (let i = 0; i < 400 && !got; i++) {
        if (p.onGround) jump(); else t.step(1);
        t.input[toward] = up() > roof; // over the edge: on to it
        got = p.onGround && up() === roof;
      }
      t.input[toward] = t.input.jump = false;
      // And down again, from the rung one below the roof.
      stand(x * 16 + (side > 0 ? 5 : 1), roof - 1);
      const rung = p.onGround && up() === roof - 1;
      t.input.down = true; jump(); t.input.jump = false; t.step(12); t.input.down = false;
      out[`${area} ${x}`] = got && rung && up() < roof - 1;
    }
    // Saigon's hanging floor has steps up to it, and a jump across.
    enter('saigon');
    stand(22 * 16 + 4, 3);
    t.input.right = true;
    for (let i = 0; i < 120 && !(p.onGround && up() === 4); i++) { if (p.onGround && p.x > 22 * 16 + 11) jump(); else t.step(1); }
    t.input.right = t.input.jump = false;
    out['saigon 25'] = up() === 4;
    // And from the ledge with the ladder it is a jump to the next, where the sniper is, and to the last.
    for (const [name, from, height, to] of [['59', 56, 3, 5], ['64', 61, 5, 6]]) {
      stand(from * 16 - 8, height);
      t.input.right = true;
      for (let i = 0; i < 120 && !(p.onGround && up() === to); i++) { if (p.onGround && p.x > from * 16 + 12) jump(); else t.step(1); }
      t.input.right = t.input.jump = false;
      out[`saigon ${name}`] = up() === to;
    }
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(Object.entries(r).filter(([, ok]) => !ok), []);
  assert.equal(Object.keys(r).length, 12);
});

test("after a scene in the middle of an area, and at the start of one, everyone's wards, waits and magazines are ready again, but after a swap they are as they were left", async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player;
    const who = (id) => t.characters.find((c) => c.id === id);
    t.dev.hooks.fillRoster();
    t.enterCity(t.overworld.cityFor('ruin1'));
    t.step(20);
    t.world.beasts = [];
    t.world.calm = () => false; // as in a fight: otherwise there is no waiting for anything
    const spend = () => {
      p.setCharacter(who('judas'), t.world);
      p.wardDown = { judas: 200, atlas: 100 };
      p.clocks.atlas = { cooldown: 20 };
      p.cooldown = 30; p.barrierLeft = 50; p.abilityCool = 90; p.ammo.shotgun = 0; p.reload.shotgun = 100;
    };
    const left = () => ({ wards: Object.values(p.wardDown).some((n) => n > 0), waits: Object.values(p.clocks).some((c) => c.cooldown > 0) || p.cooldown > 0, ability: p.abilityCool > 0, barrier: p.barrierLeft < 240, gun: p.reload.shotgun > 0 || !p.ammo.shotgun });
    spend();
    // Someone else has clocks of their own, and Judas's stand still while he is off.
    p.setCharacter(who('malloc'), t.world);
    const other = { ability: p.abilityCool, barrier: p.barrierLeft };
    t.step(30);
    p.setCharacter(who('judas'), t.world);
    const swapped = left(), kept = [p.wardDown.judas, p.cooldown, p.abilityCool, p.barrierLeft];
    t.step(10);
    const running = [p.wardDown.judas, p.cooldown, p.abilityCool, p.barrierLeft, p.wardDown.atlas];
    spend();
    // Reading a page: nothing runs down while it is up, and it is all back after.
    t.level.terminalNeeds = 'malloc'; // as in his lab without him: pages, and back to the area
    t.world.terminalUsed = true;
    t.step(1);
    const at = p.wardDown.judas;
    t.step(5);
    const during = { mode: t.mode, still: p.wardDown.judas === at && at > 0 };
    for (let i = 0; i < 400 && t.mode === 'story'; i++) { t.input.pressed.attack = true; t.step(1); }
    const after = { mode: t.mode, ...left() };
    spend();
    t.enterCity(t.overworld.cityFor('ruin1'));
    return { other, kept, running, swapped, during, after, next: left() };
  });
  await close();
  const none = { wards: false, waits: false, ability: false, barrier: false, gun: false };
  assert.deepEqual(errors, []);
  assert.deepEqual(r.other, { ability: 0, barrier: 240 });
  assert.deepEqual(r.kept, [200, 30, 90, 50]);
  assert.deepEqual(r.running, [190, 20, 80, 55, 100]);
  assert.deepEqual(r.swapped, { wards: true, waits: true, ability: true, barrier: true, gun: true });
  assert.deepEqual(r.during, { mode: 'story', still: true });
  assert.deepEqual(r.after, { mode: 'level', ...none });
  assert.deepEqual(r.next, none);
});

test('every laser wall in the last ship can be opened by anyone who can attack, from this side of it and without being burnt', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player, out = {};
    t.dev.hooks.jumpTo(22);
    t.dev.hooks.fillRoster();
    t.overworld.landNow();
    for (const wall of [0, 1, 2]) for (const id of ['michael', 'atlas', 'thomas', 'malloc', 'judas', 'alan', 'burke']) {
      t.dev.hooks.healAll();
      t.enterCity({ area: 'ship', name: 'SHIP' });
      t.step(40);
      const w = t.world, at = t.level.walls[wall];
      w.beasts = w.beasts.filter((b) => b.kind === 'node');
      w.debris = []; // nothing for Jasper's sort of help
      const node = w.beasts.find((b) => b.wall === wall);
      p.setCharacter(t.characters.find((c) => c.id === id), w);
      p.x = at.x0 * 16 - p.w - 4; p.y = 13 * 16 - p.h; p.vx = p.vy = 0;
      const hp = p.hp, x = p.x;
      for (let i = 0; i < 400 && at.on; i++) {
        t.input.aim = id === 'burke' || id === 'atlas' ? { x: at.x0 * 16 + 60, y: p.y + 10 } : { x: node.x + 5, y: node.y + 5 };
        t.input.attack = id !== 'burke';
        p.x = x; p.vx = 0;
        // The screen follows him, as it would.
        p.update({ ...t.input }, w); w.update(p, { x: x - 128, w: 256 });
      }
      t.input.attack = false;
      if (at.on || p.hp < hp) out[`${id} at ${wall}`] = { on: at.on, burnt: hp - p.hp };
    }
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, {});
});

test("planetary defence's guns hit somebody who only runs, and miss them if they turn back; the ship's follow whoever dashes under; the guns elsewhere do not lead", async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme;
    t.dev.hooks.jumpTo(8);
    t.dev.hooks.fillRoster();
    // The first shot of a burst at somebody running past: how far from them it goes by.
    const miss = (area, turn = false) => {
      t.enterCity(t.molunis.cityFor(area) || t.overworld.cityFor(area));
      t.step(40);
      const w = t.world, p = t.player, solid = t.level.solidAt;
      w.beasts = []; w.shots = [];
      t.level.solidAt = () => false; // nothing in the way
      w.addBeast('turret', p.x + 100, p.y - 60);
      const gun = w.beasts[0], y = p.y, random = Math.random;
      Math.random = () => 0.5; // no spread
      Object.assign(gun, { telling: true, gunTimer: 1 });
      p.vx = 2.4; p.vy = 0;
      let shot = null, near = 999, n = 0;
      for (let i = 0; i < 120 && n < 60; i++) {
        w.updateTurret(gun, p);
        shot ??= w.shots.find((s) => s.hostile);
        if (shot) { shot.x += shot.vx; shot.y += shot.vy; n++; if (turn && n === 4) p.vx = -2.4; }
        p.x += p.vx; p.y = y;
        if (shot) near = Math.min(near, Math.hypot(shot.x - (p.x + p.w / 2), shot.y - (p.y + 14)));
      }
      Math.random = random;
      t.level.solidAt = solid;
      return Math.round(near);
    };
    // Somebody dashing under a gun in the last ship: whether it is still firing at them once they are past.
    const past = () => {
      t.overworld.landNow();
      t.overworld.raid.ships[0].rammed = true;
      t.enterPort(0);
      t.step(40);
      const w = t.world, p = t.player, solid = t.level.solidAt;
      w.beasts = []; w.shots = [];
      t.level.solidAt = () => false;
      w.addBeast('turret', p.x + 100, p.y - 20);
      const gun = w.beasts[0];
      Object.assign(gun, { telling: true, gunTimer: 1 });
      p.vx = 2.4;
      let after = 0;
      for (let i = 0; i < 70; i++) {
        const n = w.shots.length;
        w.updateTurret(gun, p);
        if (w.shots.length > n && p.x > gun.x + gun.w && w.shots.at(-1).vx > 0) after++;
        p.x += p.vx;
      }
      t.level.solidAt = solid;
      return after;
    };
    // How long after a gun first sees somebody its first shot comes.
    const first = (area) => {
      t.enterCity(t.molunis.cityFor(area) || t.overworld.cityFor(area));
      t.step(40);
      const w = t.world, p = t.player, solid = t.level.solidAt;
      w.beasts = []; w.shots = [];
      t.level.solidAt = () => false;
      w.addBeast('turret', p.x + 100, p.y - 60);
      const gun = w.beasts[0];
      gun.gunTimer = 0;
      let n = 0;
      while (!w.shots.length && n < 200) { w.updateTurret(gun, p); n++; }
      t.level.solidAt = solid;
      return n;
    };
    return { first: [first('spaceport'), first('cisguard')], past: past(), runs: miss('spaceport'), turns: miss('spaceport', true), elsewhere: miss('cisguard') };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(r.first[0] < r.first[1] * 0.7, `planetary defence's guns are no quicker to open fire: ${r.first}`);
  assert.ok(r.past > 0, 'a gun in the ship lets go of whoever gets under it');
  assert.ok(r.runs <= 5, `it missed somebody running by ${r.runs}`);
  assert.ok(r.turns > 20, `turning back was no use: ${r.turns}`);
  assert.ok(r.elsewhere > 20, `a gun in Cisguard leads: ${r.elsewhere}`);
});

test('a Protomac in a bike patrol carries a vial a little less often than one anywhere else', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, random = Math.random;
    const carrying = (roll, go) => {
      go();
      t.world.beasts = [];
      Math.random = () => roll;
      t.world.addHunter(100, 100, 1);
      t.world.addBeast('blade', 100, 100);
      Math.random = random;
      return t.world.beasts.map((b) => b.crystal);
    };
    const patrol = () => t.enterAmbush(t.overworld.bikes[0], 0), saigon = () => t.enterCity(t.overworld.cityFor('saigon'));
    return { patrol: [0.24, 0.27].map((n) => carrying(n, patrol)), saigon: [0.27, 0.31].map((n) => carrying(n, saigon)) };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, { patrol: [[true, true], [false, false]], saigon: [[true, true], [false, false]] });
});

test('an enemy can carry a vial only the first time it is killed: again in the same place, or from the same patrol, it has none, and that is saved', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme;
    t.dev.hooks.fillRoster();
    const vials = () => t.world.beasts.map((b) => !!b.crystal);
    const random = Math.random;
    Math.random = () => 0.01; // everyone who can carry one does
    const saigon = t.overworld.cityFor('saigon');
    t.enterCity(saigon);
    const first = vials();
    t.step(40); // the fade, while nothing moves
    t.world.beasts[0].hp = 0;
    t.step(2);
    t.enterCity(saigon);
    const again = vials();
    const bike = t.overworld.bikes[0], other = t.overworld.bikes[1];
    t.enterAmbush(bike, 0);
    const patrol = vials();
    t.step(40);
    for (const b of t.world.beasts) b.hp = 0;
    t.step(2);
    t.enterAmbush(bike, 0);
    const back = vials();
    t.enterAmbush(other, 0);
    const another = vials();
    Math.random = random;
    t.save();
    return { first, again, patrol, back, another, saved: JSON.parse(localStorage.getItem('throme-save')).crystal.looted.saigon };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(r.first.length > 3 && r.first.every(Boolean), 'someone had no vial to begin with');
  assert.deepEqual(r.again, r.first.map((_, i) => i !== 0));
  assert.ok(r.patrol.every(Boolean) && r.back.every((v) => !v) && r.another.every(Boolean), JSON.stringify(r));
  assert.deepEqual(r.saved, [0]);
});

test('sapping gives a point back for sure from anything with 20 health, and less often the less it had; armour stops part of every hit, small ones too', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(async () => {
    const { POWERS } = await import('/src/crystal.js');
    const t = window.throme, p = t.player;
    t.dev.hooks.fillRoster();
    t.enterCity(t.overworld.cityFor('ruin1'));
    t.step(20);
    const w = t.world;
    const often = (maxHp) => { let n = 0; for (let i = 0; i < 2000; i++) if (w.drains({ maxHp })) n++; return n / 2000; };
    const sapped = [often(28), often(20), often(10), often(2)];
    p.setCharacter(t.characters.find((c) => c.id === 'atlas'), w);
    const lost = (worn, hit) => { p.equipped.atlas = worn; p.owed = {}; p.health.atlas = 1000; for (let i = 0; i < 100; i++) p.damage(hit); return 1000 - p.health.atlas; };
    const got = { bare: [1, 2, 4].map((n) => lost([], n)), armoured: [1, 2, 4].map((n) => lost(['armour'], n)), cut: POWERS.armour.cut };
    p.equipped.atlas = [];
    return { sapped, got };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.sapped.slice(0, 2), [1, 1]);
  assert.ok(Math.abs(r.sapped[2] - 0.5) < 0.05 && Math.abs(r.sapped[3] - 0.1) < 0.03, JSON.stringify(r.sapped));
  assert.deepEqual(r.got.bare, [100, 200, 400]);
  for (const [i, n] of [100, 200, 400].entries()) assert.ok(Math.abs(r.got.armoured[i] - n * (1 - r.got.cut)) <= 1, JSON.stringify(r.got));
});

test('a ward takes 2 off one hit, all of a small one and part of a big one, and then nothing off the next', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player;
    t.dev.hooks.fillRoster();
    t.enterCity(t.overworld.cityFor('ruin1'));
    t.step(40);
    t.world.beasts = [];
    p.setCharacter(t.characters.find((c) => c.id === 'atlas'), t.world);
    const lost = (hit, worn = ['ward']) => {
      p.equipped.atlas = worn; p.wardDown = {}; p.owed = {};
      return [0, 1].map(() => { const was = p.hp; p.invulnerable = 0; p.hurt(hit, 1); const n = was - p.hp; p.health.atlas = 20; return n; });
    };
    return [1, 2, 3, 5].map((n) => lost(n));
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, [[0, 1], [0, 2], [1, 3], [3, 5]]);
});

test('a hit that comes to nothing gives no safety: only what dealt it cannot land again for a moment, and anything else can', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player, random = Math.random, out = {};
    t.dev.hooks.fillRoster();
    t.enterCity(t.overworld.cityFor('ruin1'));
    t.step(40);
    const w = t.world;
    w.beasts = [];
    t.world.calm = () => false; // as in a fight: otherwise there is no waiting for anything
    p.setCharacter(t.characters.find((c) => c.id === 'atlas'), w);
    const one = {}, two = {};
    for (const kind of ['evasion', 'ward', 'reflect']) {
      p.equipped.atlas = [kind]; p.wardDown = {}; p.invulnerable = 0; p.health.atlas = 20;
      const hit = (from) => { if (!p.reflects(from)) p.hurt(2, 1, from); return 20 - p.hp; };
      Math.random = () => 0;
      const first = hit(one), safe = p.invulnerable;
      Math.random = () => 0.99; // nothing more is evaded or sent back
      const same = hit(one), other = hit(two), after = p.invulnerable > 0;
      p.invulnerable = 0;
      w.beasts = []; t.step(30); p.invulnerable = 0;
      out[kind] = { first, safe, same, other, after, later: hit(one) };
      t.step(60);
    }
    // A slow shot that misses goes right through, and does not try again on the way.
    p.equipped.atlas = ['evasion']; p.invulnerable = 0; p.health.atlas = 20;
    const shot = { kind: 'zap', hostile: true, damage: 2, x: p.x + p.w + 4, y: p.y + 10, vx: -1.5, vy: 0, life: 90, color: '#7ae8ff' };
    w.addShot(shot);
    const hurt = p.hurt, evaded = [];
    p.hurt = function (...a) { Math.random = () => (evaded.length ? 0.99 : 0); const was = this.hp, r = hurt.apply(this, a); evaded.push(was - this.hp); return r; };
    t.step(20);
    delete p.hurt;
    Math.random = random;
    out.through = { touched: evaded.length > 1, lost: 20 - p.hp, past: shot.x < p.x };
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  const kind = { first: 0, safe: 0, same: 0, other: 2, after: true, later: 4 };
  assert.deepEqual(r, { evasion: kind, ward: kind, reflect: kind, through: { touched: true, lost: 0, past: true } });
});

test('with no enemy awake on the screen every wait is over at once, for everyone; a shot in the air, or anything that has noticed the party, keeps them running', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player, out = {};
    const who = (id) => t.characters.find((c) => c.id === id);
    t.dev.hooks.fillRoster();
    t.enterCity(t.overworld.cityFor('ruin1'));
    t.step(40);
    const w = t.world, floor = 13 * 16;
    // Everything spent, then one tick with `set` on the level: is it all back?
    const after = (set, { hold = false, up = 0 } = {}) => {
      w.beasts = []; w.hunters = []; w.shots = [];
      p.setCharacter(who('thomas'), w);
      p.x = 88; p.y = floor - p.h; p.vx = p.vy = 0;
      t.step(3);
      p.invulnerable = 1e6;
      set();
      p.wardDown = { thomas: 200, atlas: 200 };
      p.clocks.atlas = { cooldown: 0, abilityCool: 500, barrierLeft: 10 };
      p.abilityCool = 500; p.barrierLeft = 10; p.spent = 50;
      p.ammo.shotgun = 0; p.reload.shotgun = 100; p.ammo.needles = 2;
      t.input.attack = hold;
      if (up) { p.spent = 0; p.y -= up; p.onGround = false; }
      t.step(1);
      const mine = p.ammo.shotgun > 0, rest = [!p.wardDown.thomas, !p.wardDown.atlas, !(p.clocks.atlas?.abilityCool > 0), p.abilityCool === 0, p.barrierLeft > 200, !(p.spent > 0), p.ammo.needles > 2];
      t.input.attack = false;
      const all = rest.every((x) => x) ? 'ready' : rest.some((x) => x) ? JSON.stringify(rest) : 'waits';
      return [all, mine];
    };
    const beast = (kind, more, x = 60) => () => { w.addBeast(kind, p.x + x, floor); Object.assign(w.beasts[0], { grip: 'held', ...more }); };
    out.nobody = after(() => {});
    out.asleep = after(beast('bear', {}));
    out.awake = after(beast('bear', { state: 'charge' }));
    out.away = after(beast('bear', { state: 'charge' }, 400));
    out.lostSight = after(beast('bear', { noticed: true }));
    out.gun = after(beast('turret', {}));
    out.scenery = after(beast('node', {}));
    out.shot = after(() => w.addShot({ kind: 'zap', hostile: true, damage: 1, x: p.x + 90, y: 40, vx: 0, vy: 0, life: 90, color: '#7ae8ff' }));
    out.firing = after(() => {}, { hold: true });
    out.inTheAir = after(() => {}, { up: 60 });
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  const ready = ['ready', true], waits = ['waits', false];
  assert.deepEqual(r, {
    nobody: ready, asleep: ready, awake: waits, away: ready, lostSight: waits, gun: waits, scenery: ready, shot: waits,
    firing: ['ready', false], inTheAir: ['ready', false], // his own gun, only once he lets go of it and has landed
  });
});

test('haste cuts the wait between attacks and speeds up the arrowhead, but nothing reloads sooner', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(async () => {
    const { POWERS } = await import('./src/crystal.js');
    const t = window.throme, p = t.player, I = t.input;
    t.dev.hooks.fillRoster();
    t.enterCity(t.overworld.cityFor('ruin1'));
    t.step(40);
    const w = t.world;
    t.world.calm = () => false; // as in a fight: otherwise there is no waiting for anything
    const go = (n, each = () => {}) => { for (let i = 0; i < n; i++) { w.beasts = []; w.hunters = []; p.invulnerable = 1e6; t.step(1); each(i); } };
    // Ticks from one shot to the next with attack held, of the first few.
    const gaps = (count) => {
      const at = [];
      let was = p.cooldown;
      I.attack = true;
      for (let i = 0; i < 400 && at.length < count; i++) { go(1); if (p.cooldown > was) at.push(i); was = p.cooldown; }
      I.attack = false;
      return at.slice(1).map((n, i) => n - at[i]);
    };
    const run = (worn) => {
      const out = {}, on = (id) => { p.equipped[id] = worn; p.setCharacter(t.characters.find((c) => c.id === id), w); w.shots = []; p.refresh(); p.loadGuns(); p.resetAttack(); I.aim = { x: p.x + 60, y: p.y + 10 }; go(2); };
      on('malloc'); out.malloc = gaps(4)[1];
      p.ammo.needles = 5; p.regrown.needles = 0;
      let n = 0; while (p.ammo.needles < 7 && n < 500) { go(1); n++; }
      out.regrow = n;
      on('thomas'); out.thomas = gaps(4)[1];
      p.ammo.shotgun = 0; p.reload.shotgun = 0;
      n = 0; while (p.ammo.shotgun === 0 && n < 500) { go(1); n++; }
      out.reload = n;
      on('judas'); out.judas = gaps(3)[1];
      on('michael'); I.attack = true; go(3); const arrow = w.shots.find((s) => s.kind === 'arrow');
      out.arrow = arrow.speed; out.tight = arrow.speed / arrow.turn; out.wait = p.cooldown; I.attack = false; go(3);
      on('atlas'); I.attack = true; go(1); I.attack = false; n = 1; while (p.swing && n < 100) { go(1); n++; }
      out.atlas = n;
      return out;
    };
    return { plain: run([]), haste: run(['haste']), speed: POWERS.haste.speed };
  });
  await close();
  assert.deepEqual(errors, []);
  const { plain, haste } = r;
  for (const k of ['malloc', 'thomas', 'judas', 'atlas', 'wait']) assert.ok(haste[k] < plain[k] && haste[k] > plain[k] * 0.7, `${k}: ${haste[k]} against ${plain[k]}`);
  for (const k of ['regrow', 'reload']) assert.equal(haste[k], plain[k], k);
  assert.ok(Math.abs(haste.arrow / plain.arrow - r.speed) < 1e-9 && Math.abs(haste.tight - plain.tight) < 1e-9, JSON.stringify(r));
});

test('Malloc has 6 health', async () => {
  const { page, close } = await open();
  const health = await page.evaluate(() => window.throme.characters.find((c) => c.id === 'malloc').maxHealth);
  await close();
  assert.equal(health, 6); // Doug's call (2026-11-22)
});

test("Thomas's shotgun reloads when it is empty, Malloc's needles grow back as he fires, with someone else on screen only out of a fight, and quiver holds more", async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(async () => {
    const { MAGAZINES } = await import('/src/player.js');
    const t = window.throme, p = t.player, out = {};
    t.input.pressed.attack = true; t.step(5);
    t.dev.hooks.fillRoster();
    t.enterCity(t.overworld.cityFor('ruin1')); t.step(40);
    t.world.beasts = [];
    t.world.calm = () => false; // as in a fight: otherwise there is no waiting for anything
    const over = () => { const was = t.world.calm; delete t.world.calm; ticks(1); t.world.calm = was; };
    const as = (id) => p.setCharacter(t.characters.find((c) => c.id === id), t.world);
    const ticks = (n) => { for (let i = 0; i < n; i++) { p.invulnerable = 60; t.step(1); } };
    // Fires for `n` ticks and counts the shots.
    const fire = (attack, n, until = () => false) => {
      const shoot = attack === 'needles' ? 'fireNeedle' : 'fireShotgun';
      let fired = 0;
      p[shoot] = function (...args) { fired++; return Object.getPrototypeOf(p)[shoot].apply(p, args); };
      t.input.attack = true;
      for (let i = 0; i < n && !until(); i++) ticks(1);
      t.input.attack = false;
      delete p[shoot];
      return fired;
    };
    const gun = MAGAZINES.shotgun, needles = MAGAZINES.needles;
    as('thomas');
    const fired = fire('shotgun', 600, () => p.reload.shotgun);
    ticks(Math.floor(gun.reload / 2));
    const held = p.ammo.shotgun;
    as('michael'); ticks(gun.reload);
    const away = p.ammo.shotgun;
    over();
    out.thomas = [fired === gun.size, held, away, p.ammo.shotgun === gun.size];
    as('malloc');
    const stream = fire('needles', 1200, () => p.ammo.needles === 0);
    const sputter = fire('needles', needles.regrow * 10);
    const spent = p.ammo.needles;
    as('michael'); ticks(needles.regrow * (needles.size + 1));
    const stopped = p.ammo.needles === spent;
    over();
    out.malloc = [stopped, stream > needles.size, Math.abs(sputter - 10) <= 1, p.reload.needles, p.ammo.needles === needles.size];
    for (const id of ['malloc', 'thomas', 'michael']) p.equipped[id] = ['quiver'];
    p.loadGuns();
    out.quiver = [p.ammo.shotgun / gun.size, p.ammo.needles / needles.size];
    p.nulledFor.malloc = 5; ticks(1);
    out.nulled = p.ammo.needles / needles.size;
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, { thomas: [true, 0, 0, true], malloc: [true, true, true, 0, true], quiver: [1.5, 1.5], nulled: 1 });
});

test("the second shot quiver gives Michael and Judas comes back off the screen only out of a fight", async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player, out = {};
    const as = (id) => p.setCharacter(t.characters.find((c) => c.id === id), t.world);
    t.dev.hooks.fillRoster();
    t.enterCity(t.overworld.cityFor('ruin1')); t.step(40);
    for (const [id, gun] of [['michael', 'arrow'], ['judas', 'rifle']]) {
      t.world.beasts = [];
      t.world.calm = () => false;
      p.equipped[id] = ['quiver'];
      p.ammo[gun] = p.regrown[gun] = 0;
      as('atlas');
      t.step(200);
      const fight = p.ammo[gun];
      delete t.world.calm;
      t.step(1);
      out[id] = [fight, p.ammo[gun]];
    }
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, { michael: [0, 2], judas: [0, 2] });
});

test("quiver gives Judas a double tap after a pause, and singles at the usual rate without one; Michael's second arrowhead follows the first until it is gone", async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(async () => {
    const { T } = await import('/src/level.js');
    const t = window.throme, p = t.player, I = t.input, TILE = 16, out = {};
    t.dev.hooks.fillRoster();
    t.enterCity(t.overworld.cityFor('ruin1'));
    t.step(40);
    const w = t.world, lv = t.level;
    t.world.calm = () => false; // as in a fight: otherwise there is no waiting for anything
    for (let x = 0; x < 30; x++) for (let y = 0; y < 14; y++) lv.fg[y * lv.width + x] = y === 13 ? T.GROUND : T.EMPTY;
    const as = (id) => { p.setCharacter(t.characters.find((c) => c.id === id), w); p.x = 6 * TILE; p.y = 13 * TILE - p.h; p.vx = p.vy = 0; };
    const go = (n, each = () => {}) => { for (let i = 0; i < n; i++) { w.beasts = []; w.hunters = []; p.invulnerable = 1e6; t.step(1); each(i); } };
    // Judas: the ticks at which he fires.
    const volley = (n) => {
      const at = [], was = p.fireRifle;
      let now = 0;
      p.fireRifle = function (...args) { at.push(now); return was.apply(p, args); };
      I.attack = true; go(n, (i) => { now = i + 1; }); I.attack = false;
      delete p.fireRifle;
      return at;
    };
    p.equipped.michael = p.equipped.judas = [];
    p.loadGuns();
    as('judas'); I.aim = { x: p.x + 90, y: p.y + 10 }; go(5);
    const plain = volley(300);
    out.pips = [p.capacity('rifle'), p.capacity('arrow')];
    p.equipped.judas = ['quiver']; p.equipped.michael = ['quiver'];
    p.loadGuns(); go(60);
    const quiver = volley(300);
    out.every = plain.slice(1).map((v, i) => v - plain[i]);
    out.quivered = quiver.slice(1).map((v, i) => v - quiver[i]);
    go(40); out.early = p.ammo.rifle; go(60); out.rested = p.ammo.rifle;
    volley(24); // let go at once after the first: the second still goes
    I.attack = false; go(10); out.spent = p.ammo.rifle;

    // Michael.
    as('michael'); go(5);
    const arrows = () => w.shots.filter((s) => s.kind === 'arrow');
    I.aim = { x: p.x + 100, y: p.y - 60 };
    I.attack = true; go(12);
    const [lead, second] = arrows();
    out.pair = arrows().length;
    I.aim = { x: p.x + 20, y: p.y - 100 }; // swing the lead round; the second is not to cut the corner
    go(40);
    const near = Math.min(...lead.trail.map((q) => Math.hypot(q.x - second.x, q.y - second.y)));
    out.follows = near < 0.5 && !!second.follows;
    go(60);
    out.reloaded = p.ammo.arrow; out.still = arrows().length; // two ready, and none joins them
    lead.life = 0;
    go(2);
    out.steered = [arrows().length, second.follows, Math.abs(Math.hypot(second.vx, second.vy) - second.speed) < 1e-6];
    I.attack = false; go(2);
    out.dropped = arrows().length;
    I.attack = true; go(12); I.attack = false; go(1);
    out.bothDropped = arrows().length;
    p.nulledFor.michael = 200; go(90); I.attack = true; go(20);
    out.nulled = arrows().length;
    I.attack = false;
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.pips, [1, 1]);
  assert.ok(r.every.length >= 3 && new Set(r.every).size === 1, `not a steady rate: ${r.every}`);
  assert.equal(r.quivered[0], 6, 'no double tap');
  assert.ok(r.quivered.length > 3 && r.quivered.slice(1).every((v) => v === r.every[0]), `held, he does not fire singly at the usual rate: ${r.quivered}`);
  assert.equal(r.early, 1, 'the second pip came back without a pause');
  assert.equal(r.rested, 2);
  assert.equal(r.spent, 0, 'the second of the double tap did not go');
  assert.equal(r.pair, 2);
  assert.ok(r.follows, 'the second left the path of the first');
  assert.deepEqual([r.reloaded, r.still], [2, 2]);
  assert.deepEqual(r.steered, [1, null, true]);
  assert.equal(r.dropped, 0);
  assert.equal(r.bothDropped, 0);
  assert.equal(r.nulled, 1, 'a pair with the quiver switched off');
});

test('a shot at a bear hits it as high as it is drawn, standing and rearing up, and not over that', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme;
    t.input.pressed.attack = true; t.step(5);
    t.enterCity(t.overworld.cityFor('ruin1')); t.step(40);
    const w = t.world;
    w.beasts = [];
    w.addBeast('bear', 300, 208);
    const [b] = w.beasts, at = (up) => w.hits(b, b.x + b.w / 2, b.y + b.h - up, 0, 0);
    const standing = (b.onGround = true, b.vy = 0, [19, 22].map(at));
    const rising = (b.onGround = false, b.vy = -3, [22, 25].map(at));
    b.onGround = true; b.vy = 0; b.state = 'idle';
    w.debris = [];
    w.addShot({ kind: 'arrow', x: b.x + 5, y: b.y - 2, vx: 1.9, vy: 0, life: 60, color: '#fff', damage: 13 });
    const hp = b.hp;
    t.step(1);
    return { standing, rising, shot: b.hp < hp };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, { standing: [true, false], rising: [true, false], shot: true });
});

test('Atlas swings the way he last moved, wherever the mouse is, but a stick held over turns him; the others turn to the mouse', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player, out = {};
    t.dev.hooks.fillRoster();
    t.enterCity(t.overworld.cityFor('ruin1'));
    t.step(20);
    t.world.beasts = [];
    const swing = (id, { move = 0, mouse, steered = false }) => {
      p.setCharacter(t.characters.find((c) => c.id === id), t.world);
      p.swing = null; p.cooldown = 0; p.facing = 1;
      const input = { ...t.input, aim: { x: p.x + mouse * 80, y: p.y }, steered, left: move < 0, right: move > 0, attack: true };
      p.update(input, t.world);
      return p.facing;
    };
    out.standing = swing('atlas', { mouse: -1 });
    out.moving = swing('atlas', { move: -1, mouse: 1 });
    out.steered = swing('atlas', { mouse: -1, steered: true });
    out.thomas = swing('thomas', { move: 1, mouse: -1 });
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, { standing: 1, moving: -1, steered: -1, thomas: -1 });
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

test('crouching: shorter with the feet kept, a shuffle at half speed, no attacking, and standing again', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player;
    t.dev.hooks.fillRoster();
    t.enterCity(t.overworld.cityFor('ruin1'));
    t.step(20);
    t.world.beasts = [];
    p.setCharacter(t.characters.find((c) => c.id === 'malloc'), t.world);
    t.step(20);
    const feet = p.y + p.h, standing = p.h;
    const shots = () => t.world.shots.length;
    t.input.down = true;
    t.step(2);
    const crouch = { crouched: p.crouched, h: p.h, feet: p.y + p.h, frame: p.frame() };
    // Walking is a shuffle, one leg out and then the other; attacking does nothing at all.
    p.x += 60; // clear of the way out
    const x = p.x, frames = new Set();
    t.input.left = true;
    for (let i = 0; i < 40; i++) { t.step(1); frames.add(p.frame()); }
    const pace = [-p.vx / p.character.walkSpeed, p.x < x, p.crouched], facing = p.facing;
    t.input.left = false;
    t.step(20);
    const rest = [p.vx, p.frame()];
    t.input.attack = true;
    t.input.pressed.attack = true;
    t.step(30);
    const firedCrouched = shots();
    t.input.attack = false;
    t.input.down = false;
    t.step(2);
    const stood = { crouched: p.crouched, h: p.h, feet: p.y + p.h };
    t.input.attack = true;
    t.input.pressed.attack = true;
    t.step(10);
    t.input.attack = false;
    const firedStanding = shots();
    t.step(30);
    // Down while walking goes into it.
    t.input.right = true; t.step(20); t.input.down = true; t.step(20);
    const into = [p.crouched, p.vx / p.character.walkSpeed];
    t.input.right = t.input.down = false;
    return { feet, standing, crouch, pace, frames: [...frames].sort().join(), last: t.player.sprites.malloc.width / 16 - 1, rest, into, facing, firedCrouched, stood, firedStanding };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(r.crouch.crouched, 'down on the ground did not crouch');
  assert.ok(r.crouch.h < r.standing * 0.75, `crouched hitbox ${r.crouch.h} is not much shorter than ${r.standing}`);
  assert.equal(r.crouch.feet, r.feet, 'crouching moved the feet');
  assert.equal(r.crouch.frame, 12, 'not the crouching frame');
  assert.deepEqual(r.pace, [0.5, true, true], 'did not shuffle along at half speed');
  assert.equal(r.frames, `12,${r.last}`, 'not both frames of the shuffle');
  assert.deepEqual(r.rest, [0, 12], 'did not come to rest in the crouch');
  assert.deepEqual(r.into, [true, 0.5], 'did not go from a walk into a shuffle');
  assert.equal(r.facing, -1, 'did not turn while crouched');
  assert.equal(r.firedCrouched, 0, 'attacked while crouched');
  assert.ok(!r.stood.crouched && r.stood.h === r.standing && r.stood.feet === r.feet, 'did not stand up where he crouched');
  assert.ok(r.firedStanding > 0, 'could not attack again once standing');
});

test('Jasper crouches on his plate while he flies down, and stays crouched on the floor', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player;
    t.enterCity(t.overworld.cityFor('ruin1'));
    t.step(20);
    t.world.beasts = [];
    p.setCharacter(t.characters.find((c) => c.id === 'michael'), t.world);
    p.setCharacter(t.characters.find((c) => c.id === 'jasper'), t.world);
    t.step(120); // the plate comes back and he gets on it
    const riding = p.mode === 'hover', standing = p.h;
    p.y -= 40; // up off the floor
    t.step(2);
    t.input.down = true; t.input.right = true;
    t.step(4);
    const y0 = p.y, x0 = p.x;
    t.step(4);
    const air = { crouched: p.crouched, plateDown: p.plateDown(t.level), falling: p.y > y0, drifting: p.x > x0 };
    t.input.right = false;
    t.step(90); // down to the floor, still crouched there
    const crouch = { crouched: p.crouched, h: p.h, mode: p.mode, frame: p.frame(), feet: p.y + p.h };
    const x = p.x;
    t.input.right = true;
    t.step(20);
    t.input.right = false;
    const moved = (p.x - x) / 20;
    t.input.down = false;
    t.step(2);
    return { riding, standing, air, crouch, moved, stood: { crouched: p.crouched, h: p.h, feet: p.y + p.h } };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(r.riding, 'Jasper never got on his plate');
  assert.deepEqual(r.air, { crouched: true, plateDown: false, falling: true, drifting: true }, 'not crouched while flying down, or could not drift');
  assert.ok(r.crouch.crouched && r.crouch.mode === 'hover', 'holding down on the floor did not crouch him on the plate');
  assert.ok(r.crouch.h < r.standing, 'his hitbox did not get shorter');
  assert.equal(r.crouch.frame, 12, 'not the crouching frame');
  assert.ok(r.moved > 0.5 && r.moved <= 1.1, `drifted ${r.moved} a tick while crouched on the floor`);
  assert.ok(!r.stood.crouched && r.stood.h === r.standing && r.stood.feet === r.crouch.feet, 'did not straighten up on the plate where he was');
});

test('Jasper caught by his plate at the bottom of a pit comes up in the pit, not in the ground beside it', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player;
    t.enterCity(t.overworld.cityFor('ruin1'));
    t.step(20);
    p.setCharacter(t.characters.find((c) => c.id === 'jasper'), t.world);
    const lv = t.level, last = lv.height - 1, open = (tx) => !lv.solidAt(tx, last);
    const pit = [...Array(lv.width).keys()].find((tx) => open(tx) && !open(tx - 1));
    let end = pit;
    while (open(end)) end++;
    const out = { pit: end - pit, tries: 0, below: 0, caught: 0, inGround: [] };
    // Falling off his plate against either side, and calling it back a tick later each time.
    for (const side of ['left', 'right']) for (let wait = 1; wait < 13; wait++) {
      t.world.beasts = []; t.world.shots = [];
      if (p.mode === 'hover') p.dropPlate();
      p.x = side === 'left' ? pit * 16 : end * 16 - p.w;
      p.y = lv.pixelHeight - 4;
      p.vx = p.vy = 0;
      t.input[side] = true; t.input.attack = true;
      for (let i = 0; i < wait && p.y < lv.pixelHeight + 14; i++) t.step(1);
      if (p.y > lv.pixelHeight) out.below++;
      p.plate = { ...p.platePosition(), vy: 0, state: 'returning' };
      t.input.attack = false;
      for (let i = 0; i < 4; i++) {
        t.step(1);
        if (lv.rectHitsSolid(p.x, p.y, p.w, p.h)) { out.inGround.push([side, wait, p.x, p.y]); break; }
      }
      t.input[side] = false;
      out.tries++;
      if (p.mode === 'hover' && !p.dead) out.caught++;
    }
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(r.pit > 0 && r.below > 0, 'never got below the bottom of a pit');
  assert.equal(r.caught, r.tries, 'the plate did not catch him every time');
  assert.deepEqual(r.inGround, [], 'came up inside the ground');
});

test('Protomac blades: half the camp, counted with the snipers, and they walk in and cut', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, w = () => t.world, p = t.player;
    t.enterCity(t.overworld.cityFor('regan'));
    t.step(20);
    const kinds = w().beasts.map((b) => b.kind).sort().join(',');
    const left = w().huntersLeft();
    // One blade, a little way off on the floor; everything else gone.
    const blade = w().beasts.find((b) => b.kind === 'blade');
    w().beasts = [blade];
    blade.x = p.x + 60;
    blade.y = p.y + p.h - blade.h;
    const hp = p.hp;
    let woundUp = false, closed = Infinity;
    for (let i = 0; i < 240 && p.hp === hp; i++) {
      t.step(1);
      if (blade.state === 'windup') woundUp = true;
      closed = Math.min(closed, Math.abs(blade.x - p.x));
    }
    return { kinds, left, woundUp, closed, hurt: p.hp < hp };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.equal(r.kinds, 'blade,blade,blade,hunter,hunter,hunter');
  assert.equal(r.left, 6, 'the blades are not counted with the snipers');
  assert.ok(r.closed < 30, `the blade never came close (${r.closed})`);
  assert.ok(r.woundUp && r.hurt, 'the blade never raised and cut');
});

test('a Protomac blade climbs a wall too high to hop, up the front of a building to a ledge, and off again', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player, out = {};
    t.enterCity(t.overworld.cityFor('saigon'));
    t.step(20);
    const w = t.world, l = t.level, b = w.beasts.find((o) => o.kind === 'blade');
    w.beasts = [b];
    // The blade at one tile, the party held at another (columns, and the row
    // their feet are in): how long until he cuts, and whether he was ever inside anything.
    const go = (from, to) => {
      Object.assign(b, { x: from[0] * 16 + 3, y: (from[1] + 1) * 16 - b.h, vx: 0, vy: 0, state: 'chase', climb: null, stalled: 0 });
      let climbed = false, inside = false;
      for (let i = 0; i < 900; i++) {
        p.x = to[0] * 16 + 3; p.y = (to[1] + 1) * 16 - p.h; p.vx = p.vy = 0; p.invulnerable = 60;
        t.step(1);
        if (b.climb) climbed = true;
        if (l.rectHitsSolid(b.x, b.y, b.w, b.h)) inside = true;
        if (b.state === 'windup') return { climbed, inside, reached: true, hung: !b.onGround };
      }
      return { climbed, inside, reached: false, at: [b.x / 16, (b.y + b.h) / 16] };
    };
    out.wall = go([24, 12], [20, 12]);    // over the stepped slab, from its sheer side
    out.top = go([24, 12], [22, 9]);      // to someone on top of it
    out.ledge = go([24, 12], [27, 8]);    // the floor hanging in front of the building
    out.down = go([27, 8], [31, 12]);     // and off it
    // Someone over a pit too wide to cross: he stays on his own side.
    Object.assign(b, { x: 33 * 16, y: 13 * 16 - b.h, vx: 0, vy: 0, state: 'chase', climb: null });
    for (let i = 0; i < 300; i++) { p.x = 40 * 16; p.y = 13 * 16 - p.h; p.vx = p.vy = 0; p.invulnerable = 60; t.step(1); }
    out.pit = b.hp > 0 && b.x < 35 * 16 && !b.climb;
    // Knocked off a wall, he falls.
    Object.assign(b, { x: 25 * 16 + 3, y: 6 * 16 + 4, climb: { step: null } });
    w.knock(b, 2, -1);
    t.step(3);
    out.knocked = !b.climb;
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  for (const k of ['wall', 'top', 'ledge', 'down']) assert.ok(r[k].reached && r[k].climbed && !r[k].inside, `${k}: ${JSON.stringify(r[k])}`);
  assert.ok(r.pit, 'he did not stay on his side of the pit');
  assert.ok(r.knocked, 'a blow did not knock him off the wall');
});

test('the Regan camp is left by the old woman\'s tent, once every Protomac is dead', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, w = () => t.world, p = t.player;
    t.enterCity(t.overworld.cityFor('regan'));
    t.step(20); // past the fade in, which holds everything still
    const tent = t.level.exitRect;
    const inTent = () => { p.x = (tent.x0 + tent.x1) / 2 - p.w / 2; p.y = tent.y1 - p.h; p.vx = p.vy = 0; };
    const farEnd = t.level.exitX;
    inTent();
    t.step(2);
    const shut = t.mode;
    for (const b of w().beasts) { b.crystal = true; w().damageHunter(b, 99, true); }
    t.step(1);
    inTent();
    t.step(1);
    return { farEnd, unmarked: !!tent.unmarked, shut, open: t.mode, left: w().huntersLeft(), dropped: w().crystals.length };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.equal(r.farEnd, Infinity, 'the camp still has a far end');
  assert.ok(r.unmarked, 'the tent is marked EXIT');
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

test('Thomas joins the party when Ryman sends him, goes out as far as the Forge, and waits at the concourse from there', async () => {
  const { page, errors, close } = await open();
  const play = (others) => page.evaluate((keep) => {
    const t = window.throme, out = {};
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    const inParty = () => t.party.some((c) => c.id === 'thomas');
    t.dev.hooks.jumpTo(6); // Ryman's last briefing
    skip();
    out.joined = inParty();
    t.enterVillage();
    t.rosterPick('thomas'); out.left = !inParty();
    t.rosterPick('thomas'); out.back = inParty();
    if (!keep) { // nobody but him left alive
      for (const c of [...t.party]) if (c.id !== 'thomas') { t.fallen.add(c); t.party.splice(t.party.indexOf(c), 1); }
      t.player.setCharacter(t.party[0]);
    }
    t.takeGate(); t.step(60);
    skip(); t.input.pressed.cancel = true; t.step(1); // the pages, and the gate's cutscene
    skip();
    out.hall = [t.mode, inParty()];
    t.step(40);
    if (keep) t.player.setCharacter(t.characters.find((c) => c.id === 'thomas'), t.world);
    t.player.x = t.level.exitX + 4; // through to the Forge
    for (let i = 0; i < 400 && t.mode !== 'story'; i++) { t.player.invulnerable = 60; t.step(1); }
    out.beat = t.story.beat.id;
    skip();
    out.after = [t.mode, inParty(), t.party.includes(t.player.character)];
    t.enterVillage();
    t.rosterPick('thomas');
    out.asked = inParty();
    return out;
  }, others);
  const r = await play(true), alone = await play(false);
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, { joined: true, left: true, back: true, hall: ['level', true], beat: 'forge', after: ['village', false, true], asked: false });
  assert.deepEqual(alone.after, ['village', true, true], 'the last one alive left an empty party');
});

test('going through the gate is a cutscene part way through the pages: whoever is on screen leads, the gate ripples, they look back, and the whole roster goes through', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, out = {}, g = t.gateScene;
    const skip = () => { t.input.pressed.cancel = true; t.step(1); };
    const who = (id) => t.characters.find((c) => c.id === id);
    t.dev.hooks.jumpTo(6);
    skip();
    t.recruit('malloc'); t.recruit('judas');
    t.party.splice(0, t.party.length, ...['jasper', 'michael', 'atlas'].map(who)); // the rest are waiting
    t.fallen.add(who('judas')); // and he is dead
    t.player.setCharacter(who('atlas'));
    t.takeGate();
    out.before = [t.mode, t.pageCount];
    skip();
    out.scene = [t.mode, g.party.slice(0, 3).map((c) => c.id).join(), g.party.slice(3).map((c) => c.id).sort().join()];
    const passed = [];
    for (let i = 0, gone = 0; i < 3000 && t.mode === 'gate'; i++) {
      t.step(1);
      if (g.gone > gone) { passed.push(g.gone - gone); gone = g.gone; }
    }
    out.passed = passed.join();
    out.after = [t.mode, t.pageCount];
    skip(); t.step(40);
    out.hall = [t.mode, t.map === t.molunis];
    // Going back skips the rest of it.
    t.dev.hooks.jumpTo(7);
    skip(); t.step(40);
    t.input.pressed.jump = true; t.step(1);
    out.skipped = t.mode;
    return out;
  });
  await close();
  const { before, after } = WORDS.BEATS.molunis.pages;
  assert.deepEqual(errors, []);
  assert.deepEqual(r, {
    before: ['story', before.length], scene: ['gate', 'atlas,jasper,michael', 'malloc,thomas'], passed: '1,1,1,1,1',
    after: ['story', after.length + 1], hall: ['level', true], skipped: 'story',
  });
});

test('Thomas cannot be killed until he comes aboard the ship: someone else takes over, and alone he loses the party or the game', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player, out = {};
    const who = (id) => t.characters.find((c) => c.id === id), thomas = who('thomas');
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    // Into a ruin with this party, Thomas on screen.
    const setOut = (...ids) => {
      t.party.splice(0, t.party.length, ...ids.map(who));
      p.setCharacter(thomas, t.world);
      t.enterCity(t.overworld.cityFor('ruin1'));
      t.step(40);
      p.health.thomas = 3;
    };
    const pick = () => { t.input.pressed.attack = true; t.step(1); for (let i = 0; i < 200 && p.character === thomas; i++) t.step(1); t.step(60); };
    const state = () => ({ mode: t.mode, dead: t.fallen.has(thomas), health: p.health.thomas, inParty: t.party.includes(thomas), on: p.character.id });
    t.dev.hooks.jumpTo(6);
    skip();
    setOut('thomas', 'michael');
    p.invulnerable = 0; p.hurt(99, 1); afterDeath();
    out.menu = [t.menu.open, t.menu.forced, t.menu.characters.map((c) => c.id).join()];
    pick();
    out.hit = state();
    t.menu.show(p.character); out.offered = t.menu.characters.map((c) => c.id).join(); t.menu.open = false; // out of it for this area
    t.enterVillage();
    t.menu.show(p.character); out.rested = t.menu.characters.length; t.menu.open = false;
    // Down, and then the other one falls: the party is lost, and he is not.
    setOut('thomas', 'michael');
    p.invulnerable = 0; p.hurt(99, 1); afterDeath(); pick();
    p.invulnerable = 0; p.hurt(99, 1); afterDeath();
    out.both = [t.mode, t.fallen.has(who('michael')), t.fallen.has(thomas), t.party.includes(thomas)];
    t.fallen.clear(); p.health.michael = 10;
    setOut('michael', 'thomas');
    p.y = t.level.pixelHeight + 60; t.step(1); pick();
    out.pit = state();
    setOut('thomas'); // the last of the party, with others waiting
    p.invulnerable = 0; p.hurt(99, 1); afterDeath();
    out.last = state();
    out.without = !t.party.includes(thomas) && t.party.length > 0;
    for (const c of t.recruited) if (c !== thomas) t.fallen.add(c); // and with nobody
    setOut('thomas');
    p.invulnerable = 0; p.hurt(99, 1); afterDeath();
    out.alone = t.mode;
    // The last one alive at the abandoned Village cannot stay behind; with somebody raised to go with him he is still safe.
    t.dev.hooks.healAll();
    t.dev.hooks.jumpTo(14);
    skip();
    setOut('thomas', 'michael');
    p.invulnerable = 0; p.hurt(99, 1); afterDeath();
    out.salvaging = [t.fallen.has(thomas), t.menu.characters.map((c) => c.id).join()];
    // Once he has come aboard the ship he can fall like anyone.
    t.dev.hooks.healAll();
    t.dev.hooks.jumpTo(24);
    skip();
    setOut('thomas', 'michael');
    p.invulnerable = 0; p.hurt(99, 1); afterDeath();
    out.later = t.fallen.has(thomas);
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.menu, [true, true, 'michael']);
  assert.deepEqual(r.hit, { mode: 'level', dead: false, health: 1, inParty: true, on: 'michael' });
  assert.deepEqual([r.offered, r.rested], ['michael', 2], 'he could be swapped back in while he was down, or not afterwards');
  assert.deepEqual(r.both, ['village', true, false, false]);
  assert.deepEqual(r.salvaging, [false, 'michael']);
  assert.deepEqual(r.pit, { mode: 'level', dead: false, health: 1, inParty: true, on: 'michael' });
  assert.deepEqual([r.last.mode, r.last.dead, r.last.health, r.without], ['village', false, 1, true]);
  assert.equal(r.alone, 'gameover');
  assert.equal(r.later, true, 'he still could not fall after coming aboard');
});

test('Thomas keeps to the concourse from the Forge until the raid, and sees to crystal there', async () => {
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
    for (let i = 0; i < 3; i++) t.forgeAdd('biomedical'); t.forgeCommit(); // the Forge's three charges, to get past it
    skip(); // straight through the gate
    if (!inParty()) t.rosterPick('thomas'); // the jump may have put him in already
    return { recruited: [...t.recruited].some((c) => c.id === 'thomas'), menu, refused, joins: inParty() };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(r.recruited, 'Ryman never sent him');
  const entry = (label) => r.menu.find((m) => m.label === label);
  assert.equal(entry(WORDS.VILLAGE.identify)?.off, WORDS.VILLAGE.identifyOff);
  assert.ok(entry(WORDS.VILLAGE.heal), 'no healing at the concourse');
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
    const identify = () => { t.crystal.raw = 300; t.identify(); const n = t.pageCount; skip(); return n; }; // 300 vials: every kind turns up
    const first = identify();
    const spare = Object.values(t.crystal.powers).filter((n) => n > 0).length;
    return { first, kinds: Object.keys(t.crystal.explained).filter((k) => t.crystal.explained[k]).length, spare, second: identify() };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.equal(r.kinds, 11, 'biomedical, reanimation and the nine that are worn and not one of a kind');
  assert.equal(r.spare, 9, 'a kind that is worn did not turn up');
  assert.equal(r.first, 12, 'the list, then a page for each kind');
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
    for (let i = 0; i < 6000 && !t.ending.readyToReport; i += 20) t.step(20);
    t.step(300);
    const waits = t.ending.reportTicks < 0 && !t.ending.finished; // the report does not come by itself
    t.input.pressed = { attack: true };
    t.step(2);
    const shown = t.mode === 'ending' && t.ending.reportTicks >= 0;
    t.input.pressed = { attack: true }; // too soon to leave it
    t.step(2);
    const held = t.mode;
    t.step(60);
    t.input.pressed = { jump: true };
    t.step(2);
    const jumped = t.mode;
    t.input.pressed = { attack: true }; // the report is up: the primary button goes on
    t.step(2);
    return { waits, shown, held, from, seen, onHill, early, part: t.ending.name, jumped, after: t.mode, alive: [...t.recruited].filter((c) => !t.fallen.has(c)).map((c) => c.id).sort() };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.seen, ['star', 'map', 'hill']);
  assert.ok(r.onHill.meteors > 0, 'nothing is happening on the hill');
  assert.deepEqual([...r.onHill.who].sort(), r.alive, 'not everyone alive is on the hill');
  assert.ok(r.onHill.who.length > 4, 'nobody from outside the party to test with');
  assert.equal(r.early, 'ending', 'a button left it early');
  assert.ok(r.waits, 'the report came up by itself');
  assert.ok(r.shown, 'the button did not bring the report up');
  assert.equal(r.held, 'ending', 'the report was left as soon as it opened');
  assert.equal(r.part, 'hill');
  assert.equal(r.jumped, 'ending', 'the secondary button left it');
  assert.equal(r.after, r.from, 'leaving did not go back to where it was started from');
});

test('crystal that is worn: two vials at most, one ability at most, handed out at a hub, felt in an area, kept by the fallen, and saved', async () => {
  const { page, errors, close } = await open();
  const before = await page.evaluate((words) => {
    const t = window.throme;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    t.dev.hooks.jumpTo(1);
    skip();
    t.enterVillage();
    const menu = (label) => t.hubMenu.find((m) => m.label === label);
    const offAtFirst = menu(words.VILLAGE.assign).off;
    t.dev.hooks.giveCrystal();
    const [first, second] = t.party;
    // Picking someone lists every kind there is a spare of, then none, and
    // nothing changes until one is chosen. Going back changes nothing either.
    const base = first.maxHealth;
    t.openAssign();
    t.assignPick(first.id);
    const listed = { kinds: [...t.assignKinds], worn: t.crystal.equipped[first.id] || null };
    t.input.pressed.jump = true;
    t.step(1);
    const wentBack = { kinds: t.assignKinds.length, worn: t.crystal.equipped[first.id] || null };
    // With the buttons: attack on the first person, down once to haste, up again, attack on vitality.
    for (const key of ['attack', 'down', 'up', 'attack']) { t.input.pressed[key] = true; t.step(1); }
    const open = t.assignKinds.length > 0; // it stays open, for a second vial
    const vitality = { kind: t.crystal.equipped[first.id], max: first.maxHealth - base, health: t.player.health[first.id] ?? first.maxHealth, left: t.crystal.powers.vitality };
    // What they wear stays on the list, with none spare, and choosing it again takes it off.
    const relisted = t.assignKinds.includes('vitality');
    t.assignChoose('vitality');
    const off = { kind: t.crystal.equipped[first.id] || null, left: t.crystal.powers.vitality };
    t.assignChoose('vitality');
    // Two passive kinds; then no room for a third, nor for an ability.
    t.assignChoose('haste');
    const slots = { two: [...t.crystal.equipped[first.id]] };
    t.assignChoose('armour');
    t.assignChoose('punch');
    slots.full = [...t.crystal.equipped[first.id]];
    slots.note = t.hubNote;
    // One passive and one ability; another ability takes the place of the first.
    t.assignChoose('haste');
    t.assignChoose('punch');
    slots.ability = [...t.crystal.equipped[first.id]];
    t.assignChoose('barrier');
    slots.swapped = [...t.crystal.equipped[first.id]];
    slots.spares = { punch: t.crystal.powers.punch, haste: t.crystal.powers.haste };
    t.input.pressed.jump = true; t.step(1);
    const closed = t.assignKinds.length;
    const same = { kind: t.crystal.equipped[first.id], left: t.crystal.powers.vitality };
    t.assign(second.id, 'ward');
    // In an area the ward stops the first hit, a small one, and not the second.
    t.enterCity(t.overworld.cityFor('regan'));
    t.step(5);
    while (t.player.character !== second) { t.party.push(t.party.shift()); t.player.setCharacter(t.party[0], t.world); }
    const full = t.player.hp;
    t.player.hurt(2, 1);
    const afterFirst = t.player.hp;
    t.player.invulnerable = 0;
    t.player.hurt(2, 1);
    const afterSecond = t.player.hp;
    // Someone who falls keeps what they wore until it is taken back.
    t.fallen.add(second);
    const kept = t.crystal.equipped[second.id];
    t.assignPick(second.id);
    const takenBack = { wears: t.crystal.equipped[second.id] || null, spare: t.crystal.powers.ward };
    t.fallen.delete(second);
    t.save();
    return { offAtFirst, listed, wentBack, open, off, slots, closed, relisted, same, vitality, ward: { full, afterFirst, afterSecond }, kept, takenBack, equipped: { ...t.crystal.equipped }, powers: { ...t.crystal.powers }, max: first.maxHealth, who: first.id };
  }, WORDS);
  await page.evaluate(() => sessionStorage.setItem('keepSave', '1'));
  await page.reload();
  await page.waitForFunction(() => window.throme && window.throme.mode === 'title', null, { polling: 50 }); // on a timer: with requestAnimationFrame off the page may draw no frames to poll on
  const after = await page.evaluate(() => {
    const t = window.throme;
    t.input.pressed.attack = true; // CONTINUE
    t.step(2);
    return { equipped: { ...t.crystal.equipped }, powers: { ...t.crystal.powers }, max: t.characters.find((c) => c.id === 'jasper').maxHealth, worn: t.player.equipped === t.crystal.equipped };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.equal(before.offAtFirst, WORDS.VILLAGE.assignOff);
  assert.equal(before.listed.kinds.at(-1), null, 'none is not the last choice');
  assert.ok(before.listed.kinds.length > 2 && before.listed.kinds[0] === 'vitality', 'the spare kinds were not listed');
  assert.equal(before.listed.worn, null, 'picking someone gave them crystal before one was chosen');
  assert.deepEqual(before.wentBack, { kinds: 0, worn: null }, 'going back from the list of kinds changed something');
  assert.ok(before.open, 'choosing a kind closed the list');
  assert.equal(before.closed, 0, 'going back left the list open');
  assert.ok(before.relisted, 'the kind they wear is not on their list');
  assert.deepEqual(before.off, { kind: null, left: 1 }, 'choosing what they wear did not take it off');
  assert.deepEqual(before.slots, {
    two: ['vitality', 'haste'], full: ['vitality', 'haste'], note: WORDS.VILLAGE.noRoom.replace('{name}', WORDS.NAMES.jasper),
    ability: ['vitality', 'punch'], swapped: ['vitality', 'barrier'], spares: { punch: 1, haste: 1 },
  });
  assert.deepEqual(before.same, { kind: ['vitality', 'barrier'], left: 0 });
  assert.deepEqual(before.vitality, { kind: ['vitality'], max: 4, health: before.max, left: 0 }, 'vitality was not handed out, or did not raise their health');
  assert.equal(before.ward.afterFirst, before.ward.full, 'the ward did not stop the first hit');
  assert.ok(before.ward.afterSecond < before.ward.full, 'the ward stopped a second hit');
  assert.deepEqual(before.kept, ['ward'], 'the fallen lost their crystal');
  assert.deepEqual(before.takenBack, { wears: null, spare: 1 });
  assert.equal(before.who, 'jasper');
  assert.deepEqual({ equipped: after.equipped, powers: after.powers, max: after.max }, { equipped: before.equipped, powers: before.powers, max: before.max }, 'it was not saved');
  assert.ok(after.worn, 'the player does not see what is worn after loading');
});

test('after the raid the Forge makes a mix of three vials of identified crystal, once, and the gate home is the time skip', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    const press = (key) => { t.input.pressed[key] = true; t.step(1); };
    t.crystal.explained.reanimation = t.crystal.explained.haste = t.crystal.explained.rage = true; // rage is never made
    t.dev.hooks.jumpTo(10); // the raid is beaten
    skip();
    const opened = { mode: t.mode, left: t.forgeLeft };
    const rows = t.forgeRows;
    // Held: the spare ones, and what somebody is wearing.
    const spare = t.forgeHeld.haste, punch = t.forgeHeld.punch;
    t.crystal.powers.haste += 2;
    t.assign('atlas', 'haste');
    const held = { spare: t.crystal.powers.haste - spare, haste: t.forgeHeld.haste - spare, punch, punchSpare: t.crystal.powers.punch };
    t.assign('atlas', null);
    t.crystal.powers.haste -= 2;
    press('jump'); // there is no way out of it
    press('cancel');
    const stayed = { mode: t.mode, left: t.forgeLeft };
    const now = () => ({ biomedical: t.crystal.biomedical, reanimation: t.crystal.reanimation, haste: t.crystal.powers.haste });
    const before = now();
    press('up'); press('right'); press('attack'); press('left'); // the anti-crystal: it does not change
    const anti = { left: t.forgeLeft, mix: t.forgeMix };
    press('down'); press('attack'); press('right'); press('right'); press('right'); // biomedical: three, and no more
    const full = { left: t.forgeLeft, mix: t.forgeMix };
    press('left'); press('left');    // two back
    press('down'); press('right');   // reanimation
    press('down'); press('down'); press('down'); press('attack'); // committing too soon
    const twoIn = { mode: t.mode, left: t.forgeLeft, made: now().biomedical - before.biomedical };
    press('up'); press('up'); press('right'); // haste
    press('down'); press('down'); press('attack');
    const made = Object.fromEntries(Object.entries(now()).map(([k, n]) => [k, n - before[k]]));
    // What Thomas says once it is made, and then no roaming Molunis: straight on through the gate.
    const says = { mode: t.mode, beat: t.story.beat.id, molunis: t.map === t.molunis };
    t.step(40); press('cancel'); t.step(40);
    const after = { mode: t.mode, left: t.forgeLeft, world: t.map === t.overworld, skipped: t.timeSkipped, beat: t.story.beat.id };
    skip();
    const home = { mode: t.mode, world: t.map === t.overworld, skipped: t.timeSkipped, last: t.story.beat.at };
    return { opened, rows, held, stayed, anti, full, twoIn, made, says, after, home };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.opened, { mode: 'forge', left: 3 }, 'the Forge screen did not follow the pages');
  assert.deepEqual(r.stayed, { mode: 'forge', left: 3 }, 'the Forge screen can be left');
  assert.deepEqual(r.rows, ['anti', 'biomedical', 'reanimation', 'haste', 'punch', 'commit'], 'only what has been identified, and the punch Thomas wears');
  assert.deepEqual(r.held, { spare: 1, haste: 2, punch: 1, punchSpare: 0 }, 'what is worn is not counted as held');
  assert.deepEqual(r.anti, { left: 3, mix: {} }, 'the anti-crystal can be changed');
  assert.deepEqual(r.full, { left: 0, mix: { biomedical: 3 } });
  assert.deepEqual(r.twoIn, { mode: 'forge', left: 1, made: 0 }, 'committed with a charge unused, or made before committing');
  assert.deepEqual(r.made, { biomedical: 1, reanimation: 1, haste: 1 });
  assert.deepEqual(r.says, { mode: 'story', beat: 'held', molunis: true }, 'nothing was said once the Forge had made it');
  assert.deepEqual(r.after, { mode: 'story', left: 0, world: true, skipped: true, beat: 'after' }, 'the Forge did not go straight on through the gate');
  assert.deepEqual(r.home, { mode: 'overworld', world: true, skipped: true, last: 'village' });
});

test('after the time skip: the gate is dead, the map burns, and it comes back that way from a save', async () => {
  const { page, errors, close } = await open();
  const before = await page.evaluate(() => {
    const t = window.throme, o = t.overworld;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    t.dev.hooks.jumpTo(10); // the raid is beaten
    skip();
    const ruins = () => o.cities.filter((c) => c.ruin && c.revealed).length;
    const was = { burning: o.burning, bikes: o.bikes.length, camp: o.cityFor('regan').revealed, ruins: ruins() };
    for (let i = 0; i < 3; i++) t.forgeAdd('biomedical'); t.forgeCommit();
    skip(); // the Forge goes straight on through the gate
    t.step(2);
    const now = { mode: t.mode, burning: o.burning, bikes: o.bikes.length, camp: o.cityFor('regan').revealed, ruins: ruins(), gateOpen: o.gateOpen, broken: o.gateBroken };
    // Attack on Saigon's tile no longer takes the gate.
    t.input.pressed.attack = true;
    t.step(2);
    const stayed = t.map === o && t.mode === 'overworld';
    // A patch of flashfire: quiet, then alight all at once, and it throws the Orion off it.
    const W = o.width, at = o.patch.findIndex((v) => v >= 0), fx = at % W, fy = Math.floor(at / W);
    const phases = new Set();
    for (let i = 0; i < 204; i++) { t.step(1); phases.add(o.fireAt(fx, fy)); }
    while (o.fireAt(fx, fy) !== null) t.step(1);
    const health = t.party.map((c) => t.player.health[c.id] ?? c.maxHealth);
    o.parkAt({ x: fx, y: fy });
    const safe = { ...o.safe };
    for (let i = 0; i < 204 && o.vehicleTile().x === fx && o.vehicleTile().y === fy; i++) t.step(1);
    const thrown = { off: !o.burns(o.vehicleTile().x, o.vehicleTile().y), toSafe: o.vehicleTile().x === safe.x && o.vehicleTile().y === safe.y,
      hurt: t.party.every((c, i) => (t.player.health[c.id] ?? c.maxHealth) === Math.max(1, health[i] - 1)) };
    const fires = o.patch.filter((v) => v >= 0).length;
    // A fight entered from the burning map is under the burning sky.
    t.enterAmbush();
    t.step(30);
    const sky = t.level.backdrop;
    t.player.x = -40; // out of the left end, back to the map
    for (let i = 0; i < 120 && t.mode !== 'overworld'; i++) t.step(1);
    // Going into the Village is the next beat: nobody is there, and Ryman is off the menu.
    // Thomas, who came with the party, stays there and will not be asked along again.
    const goal = t.story.beat.at;
    const thomas = t.characters.find((c) => c.id === 'thomas');
    if (!t.party.includes(thomas)) { if (t.party.length > 3) t.party.pop(); t.party.push(thomas); }
    const held = { biomedical: t.crystal.biomedical, reanimation: t.crystal.reanimation };
    t.enterVillage(o.cityFor('village'));
    const pages = t.mode;
    skip();
    // He finds Ryman's emergency crystal, already identified.
    const found = { biomedical: t.crystal.biomedical - held.biomedical, reanimation: t.crystal.reanimation - held.reanimation };
    const left = !t.party.includes(thomas) && t.party.length > 0 && t.party.includes(t.player.character);
    t.rosterPick('thomas');
    const refusedNote = t.hubNote;
    // The whole party is lost with others waiting: the new one goes out without him.
    const others = t.characters.filter((c) => c !== thomas && !t.recruited.has(c)).slice(0, 2);
    for (const c of others) t.recruited.add(c);
    for (const c of t.party.slice(1)) t.fallen.add(c); // one left in the party, so one death is all of it
    t.party.splice(1);
    t.enterAmbush();
    t.step(5);
    t.player.hurt(99, 1);
    for (let i = 0; i < 400 && !others.every((c) => t.party.includes(c)); i++) t.step(1);
    const wipe = { party: t.party.map((c) => c.id), others: others.map((c) => c.id), thomasIn: t.party.includes(thomas), thomasAlive: !t.fallen.has(thomas) };
    t.enterVillage(o.cityFor('village'));
    // And when that party is lost too, with only Thomas left, the game is over.
    const lastStand = () => {
      for (const c of t.party.slice(1)) t.fallen.add(c);
      t.party.splice(1);
      t.enterAmbush();
      t.step(5);
      t.player.hurt(99, 1);
      for (let i = 0; i < 400 && t.mode === 'level'; i++) t.step(1);
      return { mode: t.mode, thomasAlive: !t.fallen.has(thomas) };
    };
    const village = { goal, pages, found, mode: t.mode, last: t.story.beat.at, menu: t.hubMenu.map((m) => m.label), left, refused: !t.party.includes(thomas) && refusedNote.length > 0,
      heals: t.hubMenu.find((m) => m.label === WORDS.VILLAGE.heal).off };
    t.save();
    const saved = localStorage.getItem('throme-save');
    const end = lastStand();
    localStorage.setItem('throme-save', saved); // the test goes on to load the game saved before that
    return { was, now, wipe, end, stayed, phases: [...phases].map(String).sort(), thrown, fires, sky, village };
  });
  await page.evaluate(() => sessionStorage.setItem('keepSave', '1'));
  await page.reload();
  await page.waitForFunction(() => window.throme && window.throme.mode === 'title', null, { polling: 50 }); // on a timer: with requestAnimationFrame off the page may draw no frames to poll on
  const after = await page.evaluate(() => {
    const t = window.throme, o = t.overworld;
    t.input.pressed.attack = true; // CONTINUE
    t.step(2);
    return { burning: o.burning, bikes: o.bikes.length, camp: o.cityFor('regan').revealed, ruins: o.cities.filter((c) => c.ruin && c.revealed).length, gateOpen: o.gateOpen, fires: o.patch.filter((v) => v >= 0).length, beat: t.story.beat.id };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(before.was, { burning: false, bikes: 15, camp: true, ruins: 6 });
  assert.deepEqual(before.now, { mode: 'overworld', burning: true, bikes: 0, camp: false, ruins: 0, gateOpen: false, broken: true });
  assert.equal(before.sky, 'burning', 'a fight on the burning map is not under the burning sky');
  assert.equal(before.village.goal, 'village');
  assert.equal(before.village.pages, 'story', 'going into the Village did not start its beat');
  assert.deepEqual(before.village.found, { biomedical: 4, reanimation: 2 }, 'Thomas did not find the emergency crystal');
  assert.deepEqual({ mode: before.village.mode, last: before.village.last }, { mode: 'village', last: 'cisguard' });
  assert.ok(!before.village.menu.includes(WORDS.VILLAGE.speak), 'Ryman is still at the abandoned Village');
  assert.ok(before.wipe.others.length > 0 && before.wipe.others.every((id) => before.wipe.party.includes(id)), `a new party did not go out: ${JSON.stringify(before.wipe)}`);
  assert.ok(!before.wipe.thomasIn && before.wipe.thomasAlive, 'Thomas went out with the new party');
  assert.deepEqual(before.end, { mode: 'gameover', thomasAlive: true }, 'a party lost with only Thomas left was not the end');
  assert.ok(before.village.left, 'Thomas did not leave the party to stay at the Village');
  assert.ok(before.village.refused, 'Thomas came along from the abandoned Village');
  assert.ok(![WORDS.VILLAGE.thomasFallen, WORDS.VILLAGE.thomasOut].includes(before.village.heals), 'Thomas is not running the hub');
  assert.ok(before.stayed, 'the damaged gate was taken');
  assert.deepEqual(before.phases, ['flare', 'null', 'warning'], 'a patch of flashfire does not go round its cycle');
  assert.deepEqual(before.thrown, { off: true, toSafe: true, hurt: true }, 'a patch of flashfire did not throw the Orion back');
  assert.ok(before.fires > 60, 'there is hardly any flashfire');
  assert.deepEqual(after, { burning: true, bikes: 0, camp: false, ruins: 0, gateOpen: false, fires: before.fires, beat: 'abandoned' });
});

test('Cisguard after the time skip: arcs and jets to time, crazed robots that blow up, and a Scaper who says months', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, o = t.overworld;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    t.dev.hooks.jumpTo(12); // going into the abandoned Village
    skip();
    const cis = o.cityFor('cisguard');
    const open = { goal: t.story.beat.at, cleared: cis.cleared, line: o.lineUp() };
    t.enterCity(cis);
    t.step(20);
    const lv = t.level, w = t.world, p = t.player;
    const kinds = {};
    for (const b of w.beasts) kinds[b.kind] = (kinds[b.kind] || 0) + 1;
    const hazards = { arcs: lv.hazards.filter((h) => h.kind === 'arc').length, floor: lv.hazards.filter((h) => h.from === 'floor').length, ceiling: lv.hazards.filter((h) => h.from === 'ceiling').length };
    const still = () => { p.vx = 0; p.vy = 0; p.invulnerable = 0; };
    const stand = (x) => { p.x = x - p.w / 2; p.y = lv.hazards[0].bottom - p.h; p.vx = 0; p.vy = 0; };
    const hp = () => p.hp;
    // Take the robots away so the hazards can be tried alone.
    const robots = w.beasts.splice(0, w.beasts.length);
    // One robot, put down a little way off: it runs in, lights up and goes off.
    const one = robots.find((b) => b.kind === 'crazed');
    w.beasts.push(one);
    stand(88); // near the way in: open floor, clear of every hazard
    one.x = p.x + 80; one.y = p.y;
    p.health[p.character.id] = p.character.maxHealth;
    still();
    const hpBefore = hp();
    let fused = false;
    for (let i = 0; i < 300 && w.beasts.includes(one); i++) { t.step(1); p.vx = 0; fused = fused || one.state === 'fuse'; }
    const blast = { fused, gone: !w.beasts.includes(one), lost: hpBefore - hp() };
    const tryHazard = (h) => {
      for (let i = 0; i < 400 && w.hazardState(h).state !== null; i++) t.step(1); // quiet: standing in it is safe
      p.health[p.character.id] = p.character.maxHealth;
      still();
      stand(h.x);
      const before = hp();
      for (let i = 0; i < 5; i++) { t.step(1); stand(h.x); }
      const safe = hp() === before;
      for (let i = 0; i < 400 && hp() === before; i++) { t.step(1); stand(h.x); }
      const result = { safe, hurtWhen: w.hazardState(h).state, lost: before - hp() };
      stand(88); // out of it, before it hits again
      return result;
    };
    const arc = tryHazard(lv.hazards.find((h) => h.kind === 'arc'));
    const floorJet = tryHazard(lv.hazards.find((h) => h.from === 'floor'));
    // A jet from the ceiling leaves room to walk under.
    const cj = lv.hazards.find((h) => h.from === 'ceiling' && !lv.hazards.some((g) => g !== h && Math.abs(g.x - h.x) < 40));
    p.health[p.character.id] = p.character.maxHealth;
    still();
    stand(cj.x);
    const under = hp();
    for (let i = 0; i < 300; i++) { t.step(1); stand(cj.x); }
    const walkUnder = hp() === under;
    // The terminal: its pages, then out, and the next beat.
    p.x = lv.terminal.x; p.y = lv.terminal.y - p.h; still();
    t.step(2);
    const atTerminal = { mode: t.mode, pages: t.pageCount, his: tells(WORDS.TERMINALS.cisguardAfter.pages) };
    skip();
    for (let i = 0; i < 400 && t.mode !== 'story' && t.mode !== 'overworld'; i++) { t.input.pressed.attack = true; t.step(1); }
    const beat = t.story.beat.id;
    skip();
    return { open, kinds, hazards, arc, floorJet, walkUnder, blast, atTerminal, beat, end: { mode: t.mode, cleared: cis.cleared, goal: t.story.beat.at } };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.open, { goal: 'cisguard', cleared: false, line: false }, 'Cisguard cannot be gone into again');
  assert.deepEqual(Object.keys(r.kinds).sort(), ['crazed', 'popper'], 'the old machines are still there');
  assert.ok(r.hazards.arcs >= 5 && r.hazards.floor >= 5 && r.hazards.ceiling >= 5, `too few hazards: ${JSON.stringify(r.hazards)}`);
  assert.deepEqual({ safe: r.arc.safe, hurtWhen: r.arc.hurtWhen }, { safe: true, hurtWhen: 'live' }, 'an arc does not go by its cycle');
  assert.ok(r.arc.lost > 0);
  assert.deepEqual({ safe: r.floorJet.safe, hurtWhen: r.floorJet.hurtWhen }, { safe: true, hurtWhen: 'live' }, 'a jet does not go by its cycle');
  assert.ok(r.walkUnder, 'a jet from the ceiling reaches someone on the floor');
  assert.ok(r.blast.fused && r.blast.gone && r.blast.lost > 0, `a crazed robot did not blow up on the party: ${JSON.stringify(r.blast)}`);
  assert.deepEqual(r.atTerminal, { mode: 'story', pages: WORDS.TERMINALS.cisguardAfter.pages.length, his: true });
  assert.equal(r.beat, 'months');
  assert.deepEqual(r.end, { mode: 'overworld', cleared: true, goal: 'caught' });
});

test("Cisguard's arcs and jets strike at uneven times, after the same warning and for as long every time, and a pair of vents goes off together", async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player;
    t.dev.hooks.jumpTo(12);
    for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); }
    t.enterCity(t.overworld.cityFor('cisguard'));
    t.step(5);
    const w = t.world, all = t.level.hazards, seen = all.map(() => []);
    let together = true;
    for (let i = 0; i < 2400; i++) {
      w.beasts = []; p.invulnerable = 1e6; p.x = 88; p.vx = 0;
      t.step(1);
      all.forEach((h, k) => {
        const state = String(w.hazardState(h).state), runs = seen[k];
        if (runs.length && runs.at(-1)[0] === state) runs.at(-1)[1]++; else runs.push([state, 1]);
        if (h.pair && w.hazardState(h.pair).state !== w.hazardState(h).state) together = false;
      });
    }
    // Whole stretches only: not the first, cut short by coming in, nor the last.
    const lengths = (k, state) => seen[k].slice(1, -1).filter((q) => q[0] === state).map((q) => q[1]);
    return { together, pairs: all.filter((h) => h.pair).length, each: all.map((h, k) => ({ on: h.on, warn: h.warn, quiet: h.every - h.on - h.warn, live: lengths(k, 'live'), warning: lengths(k, 'warning'), rest: lengths(k, 'null') })) };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(r.together && r.pairs > 0);
  for (const h of r.each) {
    assert.ok(h.live.length > 5 && h.live.every((n) => n === h.on), `live for ${h.live}`);
    assert.ok(h.warning.every((n) => n === h.warn), `warned for ${h.warning}`);
    assert.ok(new Set(h.rest).size > 3, `quiet for ${h.rest}`);
    assert.ok(h.rest.every((n) => n > h.quiet * 0.4 && n < h.quiet * 2), `quiet for ${h.rest}`);
  }
});

test('crazed robots leap every dead machine up to two tiles high in Cisguard, from either side, hardly breaking stride; three high stops them', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(async () => {
    const { T } = await import('/src/level.js');
    const t = window.throme, TILE = 16;
    t.dev.hooks.jumpTo(12);
    for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); }
    t.enterCity(t.overworld.cityFor('cisguard'));
    t.step(20);
    const w = t.world, lv = t.level, p = t.player, floor = 13 * TILE, bad = [];
    lv.hazards = [];
    const bot = w.beasts.find((b) => b.kind === 'crazed');
    w.beasts = [bot];
    // From tile `from`, at someone at tile `to`: how long to get over there, and the longest it stood still.
    const run = (from, to) => {
      Object.assign(bot, { x: from * TILE, y: floor - bot.h, vx: 0, vy: 0, state: 'chase', hp: 8 });
      let stood = 0, longest = 0;
      for (let i = 1; i <= 300; i++) {
        p.x = to * TILE; p.y = floor - p.h; p.vx = p.vy = 0; p.invulnerable = 1e6;
        const x = bot.x;
        t.step(1);
        stood = i > 20 && bot.state === 'chase' && Math.abs(bot.x - x) < 0.3 ? stood + 1 : 0;
        longest = Math.max(longest, stood);
        if (bot.state !== 'chase') return { over: Math.abs(bot.x - p.x) < 2 * TILE, longest };
      }
      return { over: false, longest };
    };
    for (const [a, b] of [[12, 13], [22, 23], [27, 29], [33, 35], [47, 48], [58, 59], [71, 72], [82, 83], [96, 98], [105, 109], [114, 115]]) {
      for (const [from, to] of [[a - 4, b + 4], [b + 4, a - 4]]) {
        const got = run(from, to);
        if (!got.over || got.longest > 15) bad.push([from, to, got.over, got.longest]);
      }
    }
    for (let up = 1; up <= 3; up++) lv.fg[(13 - up) * lv.width + 6] = T.FAC_BLOCK;
    return { bad, three: run(2, 10).over };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, { bad: [], three: false });
});

test('whoever is killed is knocked down, falls to the ground and lies there two seconds before the menu; it is saved at once, and a pit is not waited for', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, out = { all: [] };
    t.dev.hooks.fillRoster();
    const p = t.player, everyone = [...t.recruited];
    const set = (c) => {
      t.dev.hooks.healAll();
      t.fallen.clear();
      t.party.splice(0, t.party.length, c, ...everyone.filter((o) => o !== c).slice(0, 3));
      t.enterCity(t.overworld.cityFor('cisguard')); // open floor just inside
      p.revive(c, t.world);
      t.world.beasts = []; t.level.hazards = [];
      p.x = 88;
      t.step(60);
    };
    for (const c of everyone) {
      set(c);
      // Killed well off the ground, by a blow going right.
      p.y -= 40; p.onGround = false; p.invulnerable = 0;
      const x = p.x, y = p.y;
      p.hurt(999, 1);
      t.step(1);
      const saved = JSON.parse(Object.values(localStorage)[0]).fallen.includes(c.id);
      t.input.pressed.menu = true; t.step(1); // no getting round it
      const early = t.menu.open;
      let ticks = 2, landed = 0, hurt = false;
      const facing = p.facing;
      for (; ticks < 600 && !t.menu.open; ticks++) { hurt = p.hurt(1, 1) || hurt; t.step(1); if (p.fall.down && !landed) landed = ticks; }
      out.all.push({ id: c.id, sheet: [p.fallen[c.id].width, p.fallen[c.id].height].join('x'), saved, early, facing, hurt, thrown: p.x > x, dropped: p.y > y + 20, grounded: p.onGround, lay: ticks - landed, forced: t.menu.forced });
      t.input.pressed.attack = true; t.step(150);
      if (p.dead || p.fall || p.character === c) out.stuck = c.id;
    }
    set(everyone[0]);
    p.dead = 'pit';
    t.step(2);
    out.pit = t.menu.open;
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.equal(r.all.length, 8);
  for (const g of r.all) {
    assert.deepEqual({ ...g, lay: g.lay >= 118 && g.lay <= 123 }, { id: g.id, sheet: '120x32', saved: g.id !== 'thomas', early: false, facing: -1, hurt: false, thrown: true, dropped: true, grounded: true, lay: true, forced: true }, JSON.stringify(g));
  }
  assert.equal(r.stuck, undefined);
  assert.ok(r.pit, 'a fall down a pit is waited for');
});

test('an Epsilon carrier draws whoever is on screen up or down to the middle of a column of air, from any angle; edging out or hitting him ends it, it can be sidestepped, and alone he does not try', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, TILE = 16, floor = 13 * TILE;
    t.dev.hooks.fillRoster();
    t.dev.hooks.jumpTo(12);
    for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); }
    t.enterCity(t.overworld.cityFor('cisguard'));
    t.step(20);
    const w = t.world, p = t.player, out = {};
    t.level.hazards = [];
    const who = (id) => t.characters.find((c) => c.id === id);
    const set = (id, friend = true) => {
      p.setCharacter(who(id), w);
      w.beasts = []; w.shots = [];
      w.addBeast('carrier', 190, floor);
      const b = w.beasts[0];
      b.state = 'chase';
      if (friend) { w.addBeast('scout', 1200, floor); w.beasts[1].state = 'chase'; w.beasts[1].grip = 'pinned'; }
      p.x = 88; p.y = floor - p.h; p.vx = p.vy = 0;
      p.health[id] = p.character.maxHealth; p.invulnerable = 0;
      w.loftRest = 0;
      t.input.left = t.input.right = t.input.attack = false;
      return b;
    };
    const until = (f, n = 400) => { let i = 0; while (i < n && !f()) { t.step(1); i++; } return i; };
    // Everyone is lifted, Jasper off his plate, to half way between the floor and the ceiling (32), and sways there.
    out.heights = {};
    for (const c of t.characters) {
      const b = set(c.id);
      until(() => b.state === 'loft');
      t.step(40);
      let lo = 1e9, hi = 0;
      for (let i = 0; i < 75; i++) { t.step(1); const up = floor - (p.y + p.h); lo = Math.min(lo, up); hi = Math.max(hi, up); }
      out.heights[c.id] = [lo, hi, b.state, p.mode];
    }
    // Jasper parked straight over his head, near the roof, is drawn down to the same height.
    const over = set('jasper');
    const park = () => { p.x = over.x; p.y = 40; p.vx = p.vy = 0; };
    park();
    out.over = until(() => { if (over.state === 'loft') return true; park(); return false; });
    const high = floor - (p.y + p.h);
    t.step(60);
    out.drawnDown = [high, floor - (p.y + p.h), over.state];
    // Edging out of it: slow, and then they drop.
    let b = set('michael');
    until(() => b.state === 'loft'); t.step(30);
    t.input.right = true;
    out.escape = until(() => b.state !== 'loft');
    t.input.right = false; t.step(60);
    out.landed = p.onGround;
    // Held to the end, they come down hard; having got out of it, they did not.
    const fell = (away) => {
      const c = set('michael');
      until(() => c.state === 'loft');
      const whole = p.hp;
      if (away) t.input.right = true;
      until(() => c.state !== 'loft', 600);
      t.input.right = false;
      w.beasts = []; w.shots = [];
      const up = p.hp;
      t.step(90);
      return [whole - up, up - p.hp, p.onGround];
    };
    out.fell = { held: fell(false), away: fell(true) };
    // Any hit on him ends it, and so does one while his hand is still going up.
    for (const state of ['raise', 'loft']) {
      b = set('michael');
      until(() => b.state === state); t.step(5);
      const was = b.state;
      w.damageHunter(b, 1); // all of it stopped by his armour
      t.step(1);
      out[state] = [was, b.state, !!p.lofted];
    }
    // Walking on once the air has settled in one place is out of it.
    b = set('michael');
    until(() => b.state === 'raise'); t.step(20);
    t.input.left = true; p.x = 100;
    until(() => b.state !== 'raise'); t.input.left = false;
    out.dodged = b.state;
    // It runs out by itself, and he is not at it again at once.
    b = set('michael');
    until(() => b.state === 'loft');
    out.lasts = until(() => b.state !== 'loft', 1000);
    out.rests = w.loftRest > 100;
    b = set('michael', false);
    out.alone = until(() => b.state === 'raise', 60);
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(r.fell.held[0] === 0 && r.fell.held[1] > 0 && r.fell.held[2], `held to the end: ${r.fell.held}`);
  assert.deepEqual(r.fell.away, [0, 0, true], 'getting out of it hurt');
  assert.equal(Object.keys(r.heights).length, 8);
  for (const [id, [lo, hi, state, mode]] of Object.entries(r.heights)) {
    assert.ok(state === 'loft' && mode === 'foot' && lo > 60 && lo < 74 && hi > 74 && hi < 88, `${id}: ${lo} to ${hi} ${state} ${mode}`);
  }
  assert.ok(r.over < 400 && r.drawnDown[0] > 110 && r.drawnDown[1] > 60 && r.drawnDown[1] < 88 && r.drawnDown[2] === 'loft', `${r.over} ${r.drawnDown}`);
  assert.ok(r.escape > 50 && r.escape < 200, `out after ${r.escape}`);
  assert.ok(r.landed);
  assert.deepEqual([r.raise, r.loft], [['raise', 'recover', false], ['loft', 'recover', false]]);
  assert.equal(r.dodged, 'recover');
  assert.ok(r.lasts > 60 && r.lasts < 400 && r.rests, `${r.lasts}`);
  assert.equal(r.alone, 60);
});

test('one stroke of Atlas\'s sword does not finish a crazed robot, and two do', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme;
    t.dev.hooks.jumpTo(12);
    for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); }
    t.enterCity(t.overworld.cityFor('cisguard'));
    t.step(20);
    const w = t.world, p = t.player;
    p.setCharacter(t.characters.find((c) => c.id === 'atlas'), w);
    const bot = w.beasts.find((b) => b.kind === 'crazed');
    w.beasts = [bot]; t.level.hazards = [];
    const alive = [];
    for (let n = 0; n < 2; n++) {
      p.x = 88; p.y = 13 * 16 - p.h; p.vx = p.vy = 0; p.facing = 1; p.invulnerable = 1e6;
      Object.assign(bot, { x: p.x + 16, y: 13 * 16 - bot.h, vx: 0, vy: 0, state: 'idle' });
      t.input.attack = true; t.step(1); t.input.attack = false;
      for (let i = 0; i < 45; i++) { t.step(1); if (w.beasts.includes(bot)) bot.state = 'chase'; }
      alive.push(w.beasts.includes(bot) ? bot.hp : 0);
    }
    return alive;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(r[0] > 0 && r[0] < 11 && r[1] === 0, `left after each stroke: ${r}`);
});

test('poppers in Cisguard after the time skip: they reach someone flying at any height, go off on contact only, and only fall to bits if destroyed first', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, TILE = 16;
    t.dev.hooks.jumpTo(12);
    for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); }
    t.enterCity(t.overworld.cityFor('cisguard'));
    t.step(20);
    const w = t.world, lv = t.level, p = t.player, floor = 13 * TILE;
    lv.hazards = [];
    const bot = w.beasts.find((b) => b.kind === 'popper');
    const up = w.beasts.filter((b) => b.kind === 'popper').map((b) => floor - (b.y + b.h));
    const full = () => { p.health[p.character.id] = p.character.maxHealth; p.invulnerable = 0; };
    // At someone held still at (x, y), or moving `vx` a tick: how many bounds until it goes off, and what it did.
    const go = (y, vx = 0) => {
      Object.assign(bot, { x: 28 * TILE, y: floor - 2 * TILE - bot.h, vx: 0, vy: 0, state: 'idle', hp: 5, leapt: false });
      w.beasts = [bot];
      full();
      let x = 24 * TILE, bounds = 0, was = '', early = 0;
      for (let i = 0; i < 1500; i++) {
        if (vx && (x < 20 * TILE || x > 36 * TILE)) vx = -vx;
        x += vx;
        p.x = x; p.y = y; p.vx = vx; p.vy = 0;
        t.step(1);
        if (bot.state === 'leap' && was !== 'leap') bounds++;
        was = bot.state;
        if (!w.beasts.includes(bot)) return { bounds, lost: p.character.maxHealth - p.hp, early };
        if (p.hp < p.character.maxHealth) early++;
      }
      return { bounds, lost: null, early };
    };
    const runs = {};
    for (const [name, y] of [['roof', 2 * TILE + 2], ['middle', 6 * TILE], ['floor', floor - p.h]]) runs[name] = Array.from({ length: 8 }, () => go(y));
    runs.moving = Array.from({ length: 8 }, () => go(4 * TILE, 1.5));
    // Destroyed right beside someone: nothing.
    Object.assign(bot, { x: 28 * TILE, y: floor - 2 * TILE - bot.h, vx: 0, vy: 0, state: 'cool', timer: 50, hp: 5 });
    w.beasts = [bot];
    full();
    p.x = 28 * TILE - p.w - 6; p.y = bot.y - 8; p.vx = p.vy = 0;
    w.damageHunter(bot, 5);
    t.step(2);
    const shot = { gone: !w.beasts.includes(bot), lost: p.character.maxHealth - p.hp };
    return { up, runs, shot };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(r.up.length >= 5 && r.up.every((y) => y >= 32), `poppers are not up on things: ${r.up}`);
  for (const [name, runs] of Object.entries(r.runs)) {
    assert.ok(runs.every((g) => g.lost > 0 && g.early === 0), `${name}: ${JSON.stringify(runs)}`);
    const mean = runs.reduce((n, g) => n + g.bounds, 0) / runs.length;
    assert.ok(mean <= 4, `${name}: it takes ${mean} bounds to touch them`);
  }
  assert.deepEqual(r.shot, { gone: true, lost: 0 });
});

test('the Epsilon run the Orion down: a fight with no way out, the last of them kneels, and a beacon leads to their encampment', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, o = t.overworld;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    const until = (done, most = 900) => { let n = 0; while (n < most && !done()) { t.step(1); n++; } return n; };
    t.dev.hooks.jumpTo(13); // out of Cisguard for the second time
    skip();
    t.step(30);
    const start = { goal: t.story.beat.at, skiff: !!o.chaser, held: t.storyCrystal, music: t.music.wanted };
    // South of the belt the skiff appears, out of sight, and nothing gets away from it.
    o.parkAt({ x: 24, y: 32 });
    until(() => !!o.chaser, 10);
    const at = o.vehicleTile(), from = o.chaser ? { x: Math.floor(o.chaser.x / 16), y: Math.floor(o.chaser.y / 16) } : null;
    const far = from ? Math.max(Math.abs(from.x - at.x), Math.abs(from.y - at.y)) : 0;
    t.input.down = true;
    const ran = until(() => t.mode === 'story', 600);
    t.input.down = false;
    const caught = { far, ran, mode: t.mode, beat: t.story.beat.id, words: t.pageWords.join(' ') };
    skip();
    until(() => t.mode === 'level', 60);
    t.step(20);
    let lv = t.level, w = t.world, p = t.player;
    // No pits, no exits: the floor is whole between the walls, and the walls stop everyone.
    const floor = lv.height - 2;
    let whole = true;
    for (let x = lv.wallLeft; x < lv.wallRight; x++) whole = whole && lv.solidAt(x, floor);
    p.x = lv.wallLeft * 16 + 6; t.input.left = true; t.step(60); t.input.left = false;
    const leftEnd = t.mode === 'level' && p.x >= lv.wallLeft * 16;
    p.x = lv.wallRight * 16 - p.w - 6; t.input.right = true; t.step(60); t.input.right = false;
    const rightEnd = t.mode === 'level' && p.x + p.w <= lv.wallRight * 16;
    const kinds = {};
    for (const b of w.beasts) kinds[b.kind] = (kinds[b.kind] || 0) + 1;
    const arena = { kind: lv.kind, sky: lv.backdrop, music: t.music.wanted, whole, leftEnd, rightEnd, kinds, carrying: w.beasts.filter((b) => b.crystal).length };
    // The party is lost with someone waiting at the Village: the new party is hunted down at once, with no more talk.
    const other = t.characters.find((c) => c.id !== 'thomas' && !t.party.includes(c));
    t.recruited.add(other);
    t.fallen.delete(other);
    for (const c of t.party.slice(1)) t.fallen.add(c);
    t.party.splice(1);
    p.invulnerable = 0; // they may just have been hit
    p.hurt(99, 1);
    until(() => t.mode === 'village', 400);
    const lost = { mode: t.mode, party: t.party.map((c) => c.id), other: other.id };
    t.input.pressed.jump = true; // leave the Village
    t.step(2);
    until(() => t.mode !== 'overworld', 600);
    const again = { mode: t.mode, beat: t.story.beat.id };
    until(() => t.mode === 'level', 60);
    t.step(20);
    lv = t.level; w = t.world; p = t.player;
    again.kind = lv.kind;
    // Kill them all. The last one does not die.
    const raw = t.crystal.raw;
    for (const b of [...w.beasts]) { w.damageHunter(b, 999, true); w.damageHunter(b, 999, true); }
    t.step(2);
    const last = w.kneeler;
    if (last) { w.damageHunter(last, 999, true); t.step(2); }
    // He waits there for somebody to go up to him.
    const waits = !t.kneeling && t.waitsForTalk;
    t.step(200);
    p.x = last.x - 8; p.y = last.y; p.vx = p.vy = 0;
    t.step(1);
    t.input.pressed.attack = true;
    t.step(1);
    const knelt = { waits, left: w.beasts.length, alive: !!last && last.hp > 0 && w.beasts.includes(last), scene: t.kneeling, fighting: w.epsilonLeft() };
    // Nobody is in control until the fade is done.
    const px = p.x;
    t.input.right = true; t.step(60); t.input.right = false;
    knelt.frozen = Math.abs(p.x - px) < 2 && t.mode === 'level';
    until(() => t.mode === 'story', 600);
    const talk = { beat: t.story.beat.id, words: t.pageWords.join(' '), name: p.character.name };
    skip();
    t.step(60);
    const camp = o.cityFor('camp'), ruin = o.cityFor('ruin7');
    // Nothing is known about the crystal yet: the objective is only to go back to the Village.
    const unknown = { mode: t.mode, goal: t.story.beat.at, gained: t.crystal.raw - raw, held: t.storyCrystal, shown: camp.revealed || ruin.revealed, told: talk.words.includes(WORDS.CRYSTAL_KINDS.beacon.name) };
    // Thomas identifies it there, and that is the next beat.
    t.enterVillage(o.cityFor('village'));
    const canAsk = t.hubMenu.find((m) => m.label === WORDS.VILLAGE.identify).off;
    t.identify();
    const found = { mode: t.mode, listed: tells(WORDS.VILLAGE.found, { kind: WORDS.CRYSTAL_KINDS.beacon.name, count: 1 }) };
    t.input.pressed.cancel = true; // past what he found, and no further
    t.step(2);
    found.beat = t.story.beat.id;
    found.his = t.mode === 'story' && tells(WORDS.BEATS.beaconFound.pages);
    skip();
    found.back = t.mode;
    found.raw = t.crystal.raw;
    t.input.pressed.jump = true; // leave the Village
    t.step(60);
    const after = {
      mode: t.mode, goal: t.story.beat.at, canAsk, held: t.storyCrystal, skiff: !!o.chaser,
      shown: camp.revealed && ruin.revealed, wayToCamp: o.route(o.vehicleTile(), camp).length > 0, wayToRuin: o.route(o.vehicleTile(), ruin).length > 0,
      // The way in is one tile wide: with the tile outside the encampment walled up, there is no other.
      narrow: (() => { const tile = o.get(44, 5); o.set(44, 5, 4); const none = o.route(o.vehicleTile(), camp).length === 0; o.set(44, 5, tile); return none; })(),
    };
    // Story crystal is listed among the kinds on the assignment screen, and cannot be worn.
    t.dev.hooks.giveCrystal();
    t.enterVillage(o.cityFor('village'));
    t.openAssign();
    t.assignPick(t.party[0].id);
    const listed = t.assignKinds.filter((k) => k === 'anti' || k === 'beacon');
    t.assignChoose('beacon');
    const worn = { listed, note: t.hubNote.length > 0, open: t.assignKinds.length > 0, wears: t.crystal.equipped[t.party[0].id] || null };
    // The ruin on the passage: a cache, fire, and the burning sky.
    t.enterCity(ruin);
    t.step(10);
    const burning = { kind: t.level.kind, cache: !!t.world.cache, jets: (t.level.hazards || []).length, sky: t.level.backdrop };
    // The encampment: going in is the beat, and then the choice to raid it.
    t.enterCity(camp);
    const end = { mode: t.mode, beat: t.story.beat.id };
    skip();
    end.after = t.mode;
    end.goal = t.story.beat.at;
    end.cleared = camp.cleared;
    return { start, caught, arena, lost, again, knelt, talk, unknown, found, after, worn, burning, end };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.start, { goal: 'caught', skiff: false, held: ['anti'], music: 'burning' }, 'the skiff was out before the Orion was south of the belt');
  assert.equal(r.arena.music, 'burningArea', 'a fight on the burning map does not play its theme');
  assert.ok(r.caught.far >= 9, `the skiff appeared in sight: ${r.caught.far} tiles off`);
  assert.deepEqual({ mode: r.caught.mode, beat: r.caught.beat }, { mode: 'story', beat: 'epsilon' }, `the skiff did not catch the Orion (${r.caught.ran} ticks)`);
  assert.ok(r.caught.words.includes(WORDS.BOSSES.walter) && !r.caught.words.includes('MAN IN RED'), 'the Epsilon do not name Walter, or say who he is');
  assert.deepEqual({ kind: r.arena.kind, sky: r.arena.sky, whole: r.arena.whole, leftEnd: r.arena.leftEnd, rightEnd: r.arena.rightEnd },
    { kind: 'standoff', sky: 'burning', whole: true, leftEnd: true, rightEnd: true }, 'the street has a pit or a way out');
  assert.deepEqual(r.arena.kinds, { carrier: 2, scout: 4 });
  assert.ok(r.arena.carrying >= 2 && r.arena.carrying <= 3, `${r.arena.carrying} of the Epsilon carry crystal`);
  assert.deepEqual(r.lost, { mode: 'village', party: [r.lost.other], other: r.lost.other }, 'a new party did not go out');
  assert.deepEqual(r.again, { mode: 'level', beat: 'epsilon', kind: 'standoff' }, 'the new party was not hunted down');
  assert.deepEqual(r.knelt, { waits: true, left: 1, alive: true, scene: true, fighting: 0, frozen: true }, 'the last of the Epsilon did not kneel');
  assert.equal(r.talk.beat, 'kneeling');
  assert.ok(tells(WORDS.BEATS.kneeling.pages, { name: r.talk.name }, r.talk.words), 'whoever is on screen does not deal the blow');
  assert.ok(r.unknown.gained >= 2 && r.unknown.gained <= 3, `the party came away with ${r.unknown.gained} vials`);
  assert.deepEqual({ ...r.unknown, gained: 0 }, { mode: 'overworld', goal: 'identify', gained: 0, held: ['anti'], shown: false, told: false }, 'the beacon is known before Thomas has seen it');
  assert.deepEqual(r.found, { mode: 'story', listed: true, beat: 'beaconFound', his: true, back: 'village', raw: 0 }, 'Thomas did not find the beacon');
  assert.deepEqual(r.after, { mode: 'overworld', goal: 'camp', canAsk: '', held: ['anti', 'beacon'], skiff: false, shown: true, wayToCamp: true, wayToRuin: true, narrow: true });
  assert.deepEqual(r.worn, { listed: ['anti', 'beacon'], note: true, open: true, wears: null }, 'story crystal is not listed, or can be worn');
  assert.ok(r.burning.kind === 'ruin' && r.burning.cache && r.burning.jets > 0 && r.burning.sky === 'burning', `the ruin on the passage: ${JSON.stringify(r.burning)}`);
  assert.deepEqual(r.end, { mode: 'story', beat: 'camp', after: 'choice', goal: 'command', cleared: false });
});

test('the encampment\'s patrols see four tiles straight ahead and no further, not past a tent, beside or behind; they chase whoever runs straight on, and lose whoever steps aside in time', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, cm = t.campMap, T = 16;
    t.dev.hooks.jumpTo(17);
    for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); }
    t.choose(0);
    t.step(40);
    const b = cm.bikes[0], o = cm.vehicle;
    cm.bikes = [b];
    // The way along row 2, open from x = 2 to 31. The patrol at one tile of it, heading east, the party at another.
    const put = (bx, tx, ty = 2, dir = 1) => {
      cm.parkAt({ x: tx, y: ty });
      o.invulnerable = 0;
      Object.assign(b, { x: bx * T + 8, y: 2 * T + 8, dir, state: 'patrol', chase: 0, cool: 0, route: [] });
    };
    const sees = (...a) => { put(...a); return cm.sees(b, cm.vehicleTile()); };
    const out = {
      ahead: [1, 2, 3, 4, 5].map((n) => sees(10, 10 + n)),
      behind: sees(10, 9), beside: sees(10, 10, 3),
    };
    // South down column 10 it sees; from column 9, into the tents, it does not see through them.
    out.down = sees(10, 10, 5, 2);
    out.tent = [cm.solidAt(9, 3), cm.solidAt(9, 5), sees(9, 9, 5, 2)];
    // Running straight on from three tiles off: still after them long after, and gaining.
    put(6, 9);
    const gap = () => Math.abs(o.x + o.w / 2 - b.x) + Math.abs(o.y + o.h / 2 - b.y);
    const from = gap();
    t.input.right = true;
    let kept = 0;
    for (let i = 0; i < 180; i++) { t.step(1); if (b.state === 'chase') kept++; }
    t.input.right = false;
    out.straight = { kept, gained: from - gap(), mode: t.mode };
    // Round the corner at x = 10, down: from four tiles off it is lost, from one behind it is not.
    const duck = (bx) => {
      put(bx, 10);
      t.step(1);
      const seen = b.state === 'chase';
      t.input.down = true; t.step(30); t.input.down = false;
      let caught = false;
      for (let i = 0; i < 150 && !caught; i++) { t.step(1); caught = t.mode !== 'overworld' || (b.state === 'chase' && gap() < 14); if (b.state !== 'chase') break; }
      const res = { seen, caught, state: b.state };
      return res;
    };
    out.far = duck(6);
    out.near = duck(9);
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.ahead, [true, true, true, true, false]);
  assert.deepEqual([r.behind, r.beside, r.down], [false, false, true]);
  assert.deepEqual(r.tent, [true, false, false]);
  assert.ok(r.straight.kept > 170 && r.straight.gained > 0, JSON.stringify(r.straight));
  assert.deepEqual([r.far.seen, r.far.caught], [true, false], JSON.stringify(r.far));
  assert.deepEqual([r.near.seen, r.near.caught], [true, true], JSON.stringify(r.near));
});

test('the encampment: raid or wait, foot patrols that alert the camp, the armoury, the infirmary and the jail', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, o = t.overworld, cm = t.campMap;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    t.dev.hooks.jumpTo(17); // the encampment's pages, then the choice
    const pages = tells(WORDS.BEATS.camp.pages);
    skip();
    const first = { mode: t.mode, choice: t.choice, pages };
    // Waiting leaves the party on Throme's map; going in again asks again, with no pages.
    t.choose(1);
    const waited = { mode: t.mode, onThrome: t.map === o };
    t.enterCity(o.cityFor('camp'));
    waited.again = t.choice;
    t.choose(0);
    t.step(40);
    // Inside: on foot, among the tents, with a way to every place and patrols on clear loops.
    const inside = {
      mode: t.mode, onCamp: t.map === cm, music: t.music.wanted, patrols: cm.bikes.length,
      reach: cm.cities.every((c) => c.x === cm.vehicleTile().x && c.y === cm.vehicleTile().y || cm.route(cm.vehicleTile(), c).length > 0),
      loops: cm.bikes.every((b) => b.path.every((p) => !cm.solidAt(Math.floor(p.x / 16), Math.floor(p.y / 16)))),
    };
    // The armoury: three unidentified, all of the kinds that are worn. The infirmary: four, all healing.
    const raw = t.crystal.raw;
    t.enterCity(cm.cityFor('armoury')); skip();
    t.enterCity(cm.cityFor('infirmary')); skip();
    const loot = { gained: t.crystal.raw - raw, sorted: { ...t.crystal.sorted }, done: cm.cityFor('armoury').cleared && cm.cityFor('infirmary').cleared };
    // A patrol that gets away alerts the camp: one more of them, and all faster.
    const speed = cm.patrolSpeed;
    t.enterAmbush(cm.bikes[0]);
    t.step(20);
    const kinds = new Set(t.world.beasts.map((b) => b.kind));
    const fight = { mode: t.mode, sky: t.level.backdrop, music: t.music.wanted, epsilon: [...kinds].every((k) => k === 'carrier' || k === 'scout'), exits: t.level.exitLeftX !== null };
    t.player.x = 20; t.input.left = true; t.step(40); t.input.left = false; t.step(30);
    const alerted = { mode: t.mode, alert: t.campAlert, patrols: cm.bikes.length, faster: cm.patrolSpeed > speed, said: t.notice };
    // A patrol broken there stays broken.
    const target = cm.bikes[1];
    t.enterAmbush(target);
    t.step(20);
    for (const b of [...t.world.beasts]) { t.world.damageHunter(b, 999, true); t.world.damageHunter(b, 999, true); }
    t.step(2);
    t.player.x = 20; t.input.left = true; t.step(40); t.input.left = false; t.step(30);
    const broken = { alert: t.campAlert, gone: !cm.bikes.includes(target) };
    // The jail: no way out until the guards are down; then Alan, who takes the place of whoever fell on the way.
    t.enterCity(cm.cityFor('jail'));
    t.step(30);
    const w = t.world;
    const guards = w.beasts.map((b) => b.kind);
    t.player.x = 4 * 16; t.input.left = true; t.step(40); t.input.left = false;
    const shut = t.mode;
    t.player.x = 20 * 16; // off the way out, which opens when the guards are down
    const lost = t.party[t.party.length - 1];
    t.player.setCharacter(lost, w); t.player.hurt(99, 1); afterDeath();
    t.input.pressed.attack = true; t.step(80); // pick who carries on
    for (const b of [...w.beasts]) { w.damageHunter(b, 999, true); w.damageHunter(b, 999, true); }
    t.step(3);
    t.player.x = 25 * 16; t.step(10);
    const rescue = { mode: t.mode, last: t.pageWords[t.pageWords.length - 1], lost: lost.name };
    skip();
    rescue.party = t.party.map((c) => c.id);
    t.input.right = true;
    for (let i = 0; i < 200 && t.mode === 'level'; i++) t.step(1);
    t.input.right = false;
    t.step(40);
    const jail = { guards, shut, mode: t.mode, onCamp: t.map === cm, done: cm.cityFor('jail').cleared };
    // Alan throws his omnitool, and it comes back.
    t.enterAmbush(cm.bikes[0]);
    t.step(20);
    t.player.setCharacter(t.characters.find((c) => c.id === 'alan'), t.world);
    t.input.attack = true; t.step(2); t.input.attack = false;
    const thrown = t.world.shots.filter((s) => s.kind === 'wrench').length;
    t.step(80);
    const wrench = { thrown, back: t.world.shots.filter((s) => s.kind === 'wrench').length };
    t.player.x = 20; t.input.left = true; t.step(40); t.input.left = false; t.step(30);
    wrench.said = t.notice === WORDS.CAMP.alerted; // alerted again, but it is not said again
    // It all comes back from a save, on the encampment's map.
    t.save();
    return { first, waited, inside, loot, fight, alerted, broken, rescue, jail, wrench, saved: JSON.parse(localStorage.getItem('throme-save')) };
  });
  // Identifying the camp's crystal at the Village: the armoury's are all worn kinds, the infirmary's all healing.
  const id = await page.evaluate(() => {
    const t = window.throme, o = t.overworld;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    const raw = t.crystal.raw, before = { bio: t.crystal.biomedical, rean: t.crystal.reanimation, worn: Object.values(t.crystal.powers).reduce((a, b) => a + b, 0) + Object.keys(t.crystal.equipped).length };
    t.enterVillage(o.cityFor('village'));
    t.identify();
    skip();
    const worn = Object.values(t.crystal.powers).reduce((a, b) => a + b, 0) + Object.keys(t.crystal.equipped).length;
    return { raw, worn: worn - before.worn, healing: t.crystal.biomedical + t.crystal.reanimation - before.bio - before.rean, left: t.crystal.raw };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.first, { mode: 'choice', choice: [WORDS.CAMP.raid, WORDS.CAMP.wait], pages: true });
  assert.deepEqual(r.waited, { mode: 'overworld', onThrome: true, again: [WORDS.CAMP.raid, WORDS.CAMP.wait] });
  assert.deepEqual(r.inside, { mode: 'overworld', onCamp: true, music: 'burning', patrols: 5, reach: true, loops: true });
  assert.deepEqual(r.loot, { gained: 7, sorted: { worn: 3, medical: 4, barracks: 0, greenhouse: 0 }, done: true });
  assert.deepEqual(r.fight, { mode: 'level', sky: 'camp', music: 'burningArea', epsilon: true, exits: true });
  assert.deepEqual(r.alerted, { mode: 'overworld', alert: 1, patrols: 6, faster: true, said: WORDS.CAMP.alerted });
  assert.deepEqual(r.broken, { alert: 1, gone: true });
  assert.equal(r.rescue.mode, 'story');
  assert.equal(r.rescue.last, WORDS.VILLAGE.replacesAfterRescue.replaceAll('{name}', WORDS.NAMES.alan).replaceAll('{fallen}', r.rescue.lost).replaceAll('{place}', WORDS.PLACES.village));
  assert.ok(r.rescue.party.includes('alan'), 'Alan did not join the party');
  assert.deepEqual(r.jail, { guards: ['carrier', 'carrier', 'scout'], shut: 'level', mode: 'overworld', onCamp: true, done: true });
  assert.deepEqual(r.wrench, { thrown: 1, back: 0, said: false });
  assert.equal(r.saved.world, 'camp');
  // Alerted twice: the first patrol, and the one Alan's throw was tried out on.
  assert.deepEqual({ alert: r.saved.camp.alert, gone: r.saved.camp.gone.length, cleared: r.saved.camp.cleared.sort() }, { alert: 2, gone: 1, cleared: ['armoury', 'infirmary', 'jail'] });
  assert.equal(id.left, 0);
  assert.ok(id.worn >= 3, `the armoury's crystal was not all worn kinds: ${JSON.stringify(id)}`);
  assert.ok(id.healing >= 4, `the infirmary's crystal was not all healing: ${JSON.stringify(id)}`);
  assert.equal(id.worn + id.healing, id.raw);
});

test('the command post alerts the encampment and starts the fight with Gan; the way out is held until he talks', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, o = t.overworld, cm = t.campMap;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    // Win the fight in front of the party: down every enemy (a hit for a force field first), and walk on out.
    const winOut = () => {
      const lv = t.level, w = t.world, p = t.player;
      for (const b of [...w.beasts]) { w.damageHunter(b, 999, true); w.damageHunter(b, 999, true); }
      t.step(3);
      p.x = lv.exitX - 20; p.y = 100;
      t.input.right = true;
      for (let i = 0; i < 200 && t.mode === 'level'; i++) t.step(1);
      t.input.right = false;
      t.step(40);
    };
    t.dev.hooks.jumpTo(17);
    skip();
    t.choose(0);
    t.step(40);
    // Not alerted: the way out is just the way out.
    t.enterCity(cm.cityFor('campOut'));
    t.step(40);
    const quiet = { mode: t.mode, onThrome: t.map === o, cleared: o.cityFor('camp').cleared };
    t.enterCity(o.cityFor('camp'));
    t.choose(0);
    t.step(40);
    // The command post rouses the camp, and Gan is inside.
    t.enterCity(cm.cityFor('command'));
    const post = { mode: t.mode, beat: t.story.beat.id, alert: t.campAlert };
    skip();
    t.step(5);
    post.fight = { mode: t.mode, kind: t.level.kind, boss: t.world.boss() && t.world.boss().kind };
    // Out of the camp before he is beaten (as a party lost to him would be):
    // the way out is a fight that has to be won, and the encampment is not done with.
    t.enterCity(cm.cityFor('campOut'));
    t.step(30);
    const lv = t.level, p = t.player;
    const held = { mode: t.mode, kind: lv.kind, epsilon: t.world.epsilonLeft() };
    p.x = lv.wallLeft * 16 + 4; t.input.left = true; t.step(40); t.input.left = false;
    held.noBack = t.mode === 'level' && p.x >= lv.wallLeft * 16;
    p.x = lv.exitX - 20; p.y = 100; t.input.right = true; t.step(60); t.input.right = false;
    held.noForward = t.mode === 'level';
    winOut();
    const early = { mode: t.mode, onThrome: t.map === o, cleared: o.cityFor('camp').cleared };
    // Back in, and the command post is straight back into the fight.
    t.enterCity(o.cityFor('camp'));
    t.choose(0);
    t.step(40);
    t.enterCity(cm.cityFor('command'));
    t.step(40); // past the fade in
    const again = { mode: t.mode, kind: t.level.kind };
    // Gan does not die: he kneels, the scene plays, and he talks.
    const gan = t.world.boss();
    t.world.damageHunter(gan, 999, true);
    t.world.damageHunter(gan, 999, true);
    t.step(3);
    const knelt = { kneeler: t.world.kneeler && t.world.kneeler.kind, kneeling: t.kneeling };
    for (let i = 0; i < 400 && t.mode === 'level'; i++) t.step(1);
    knelt.beat = t.story.beat.id;
    knelt.mode = t.mode;
    skip();
    t.step(5);
    // The party is back on Throme's map with the encampment done with, the Sodam opens, and the port is on the map.
    const after = { mode: t.mode, inCamp: t.map === cm, height: o.height, port: o.cityFor('port').revealed, goal: t.story.beat.at };
    const camp = o.cityFor('camp');
    const out = { mode: t.mode, onThrome: t.map === o, cleared: camp.cleared, at: o.cityUnderVehicle() === camp };
    o.parkAt(camp);
    t.input.pressed.attack = true;
    t.step(5);
    out.again = t.mode;
    // The Orion can drive down into the desert now.
    o.parkAt({ x: 24, y: 75 });
    out.parked = o.vehicleTile().y;
    return { quiet, post, held, early, again, knelt, after, out };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.quiet, { mode: 'overworld', onThrome: true, cleared: false });
  assert.deepEqual(r.post, { mode: 'story', beat: 'command', alert: 1, fight: { mode: 'level', kind: 'boss', boss: 'gan' } });
  assert.ok(r.held.kind === 'breakout' && r.held.mode === 'level' && r.held.epsilon >= 4, `the way out is not held: ${JSON.stringify(r.held)}`);
  assert.ok(r.held.noBack && r.held.noForward, `the held way out can be left: ${JSON.stringify(r.held)}`);
  assert.deepEqual(r.early, { mode: 'overworld', onThrome: true, cleared: false });
  assert.deepEqual(r.again, { mode: 'level', kind: 'boss' });
  assert.deepEqual(r.knelt, { kneeler: 'gan', kneeling: true, beat: 'gan', mode: 'story' });
  assert.ok(r.after.mode === 'overworld' && !r.after.inCamp && r.after.port && r.after.goal === 'port', `the party is not back on the map: ${JSON.stringify(r.after)}`);
  assert.ok(r.after.height > 72, `the Sodam did not open: ${JSON.stringify(r.after)}`);
  assert.deepEqual(r.out, { mode: 'overworld', onThrome: true, cleared: true, at: true, again: 'overworld', parked: 75 });
});

test('Gan hovers out of reach and throws bolts, then swoops down, and his swoop heals him', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    t.dev.hooks.healAll();
    t.dev.hooks.jumpTo(18); // the command post: Gan
    skip();
    t.step(40);
    const w = t.world, g = w.boss(), p = t.player, floor = t.level.pixelHeight - 2 * 16;
    let shots = 0, nearest = Infinity;
    p.x = 12 * 16; // out in the middle, on open floor
    t.step(1);
    g.swoopTimer = 9999; // no swoop yet
    for (let i = 0; i < 150; i++) {
      t.step(1);
      p.invulnerable = 60; // nothing he does counts yet
      shots = Math.max(shots, w.shots.filter((s) => s.hostile).length);
      if (i >= 60) nearest = Math.min(nearest, floor - (g.y + g.h)); // once he is up
    }
    const hover = { state: g.state, above: nearest, shots };
    // Make him swoop now, at someone standing still, who can be hurt.
    g.hp = 50;
    g.swoopTimer = 0;
    g.telling = false; g.burstLeft = 0; g.blink = 0;
    const states = new Set();
    let lowest = Infinity;
    const hpBefore = p.hp;
    for (let i = 0; i < 260 && g.state !== 'hover' || i < 5; i++) {
      p.invulnerable = g.state === 'swoop' ? 0 : 60;
      t.step(1);
      states.add(g.state);
      lowest = Math.min(lowest, floor - (g.y + g.h));
    }
    return { hover, states: [...states], lowest, hp: g.hp, hurt: hpBefore - p.hp, mode: t.mode };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.equal(r.hover.state, 'hover');
  assert.ok(r.hover.above > 42, `Gan came down to where a sword can reach from the floor: ${JSON.stringify(r.hover)}`); // as high as Atlas's stroke goes: 14 over his head
  assert.ok(r.hover.shots > 0, `Gan threw no bolts: ${JSON.stringify(r.hover)}`);
  for (const s of ['rise', 'swoop', 'spent', 'hover']) assert.ok(r.states.includes(s), `no ${s} in ${r.states}`);
  assert.ok(r.lowest <= 2, `the swoop did not come down to the floor: ${r.lowest}`);
  assert.ok(r.hurt > 0 && r.hp > 50, `the swoop did not take health and give it to him: ${JSON.stringify(r)}`);
});

test('back at the Village before the port: the Orion is upgraded, and Alan finds the spring crystal, which jumps again near the top of a jump or on the way down', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, o = t.overworld;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    t.dev.hooks.fillRoster();
    t.dev.hooks.jumpTo(19); // Gan talking: then the objective is the port
    skip();
    const before = { boost: o.boost, onThrome: t.map === o, goal: t.story.beat.at };
    t.enterVillage();
    const speakers = [];
    for (let i = 0; i < 40 && t.mode === 'story'; i++) { speakers.push(t.pageWords[0].slice(0, 12)); t.input.pressed.cancel = true; t.step(40); }
    const visit = { mode: t.mode, upgraded: t.orionUpgraded, boost: o.boost, alan: t.crystal.equipped.alan, pages: speakers.length };
    // Only once.
    t.input.pressed.cancel = true; t.step(5);
    t.enterVillage();
    visit.again = t.mode;
    // Alan, with it on, in an area: a jump, and jump again at different moments of it.
    const alan = t.characters.find((c) => c.id === 'alan');
    if (!t.party.includes(alan)) t.party[0] = alan;
    t.enterCity(o.cityFor('regan'));
    t.player.setCharacter(alan, t.world);
    t.step(40);
    const p = t.player;
    // `again`: whether to press jump a second time, given how fast they are rising or falling.
    const peak = (again) => {
      for (let i = 0; i < 90 && !p.onGround; i++) t.step(1);
      const floor = p.y;
      let top = floor, presses = 0;
      t.input.jump = t.input.jumpPressed = true; t.step(1);
      for (let i = 0; i < 160 && !p.onGround; i++) {
        t.world.beasts = []; t.world.hunters = []; p.invulnerable = 60;
        t.input.jump = p.vy < 0 && !presses;
        if (again(p.vy, presses)) { t.input.jumpPressed = true; presses++; }
        t.step(1);
        top = Math.min(top, p.y);
      }
      t.input.jump = false;
      return Math.round(floor - top);
    };
    const rises = {
      once: peak(() => false),
      apex: peak((vy, n) => n === 0 && vy >= 0),
      early: peak((vy, n) => n === 0 && vy < -5.5),
      late: peak((vy, n) => n === 0 && vy > 4.5),
      thrice: peak((vy, n) => n < 2 && vy >= 0),
    };
    t.assign('alan'); // off
    rises.without = peak((vy, n) => n === 0 && vy >= 0);
    return { before, visit, rises };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.before, { boost: 1, onThrome: true, goal: 'port' });
  assert.ok(r.visit.upgraded && r.visit.boost > 1 && r.visit.alan?.[0] === 'spring' && r.visit.pages === 2, `no visit: ${JSON.stringify(r.visit)}`);
  assert.equal(r.visit.again, 'village');
  const { once, apex, early, late, thrice, without } = r.rises, close_ = (a, b) => Math.abs(a - b) < 3;
  assert.ok(once > 30 && once < 70, JSON.stringify(r.rises));
  assert.ok(apex > once * 2, `the second jump does not go further than the first: ${JSON.stringify(r.rises)}`);
  assert.ok(early > once && early < apex - 10, `an early second jump should go up, but less: ${JSON.stringify(r.rises)}`);
  assert.ok(late > once && late < apex - 10, `a second jump late in the fall should go up, but less: ${JSON.stringify(r.rises)}`);
  assert.ok(close_(without, once), `it sprang when it should not have: ${JSON.stringify(r.rises)}`);
  assert.ok(close_(thrice, apex), `it sprang twice: ${JSON.stringify(r.rises)}`);
});

test('a sandworm in the deep Sodam runs down an Orion that drives straight on, and the way out of it is through three membranes', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, o = t.overworld;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } t.step(60); };
    t.dev.hooks.healAll();
    t.dev.hooks.jumpTo(19); // Gan talking: afterwards the deep Sodam is open
    skip();
    for (let y = 72; y < o.height; y++) for (let x = 0; x < 48; x++) if (o.get(x, y) === 6) o.set(x, y, 1); // no rock in the way
    // Never in the city.
    o.parkAt({ x: 20, y: 60 });
    o.wormRest = 1;
    t.step(30);
    const city = !!o.worm;
    // Out on the sand, driving straight on.
    o.parkAt({ x: 3, y: 88 });
    o.vehicle.invulnerable = 0;
    o.wormRest = 1;
    t.input.right = true;
    let sign = false, gulp = 0, still = true, at = null;
    for (let i = 0; i < 700 && t.mode === 'overworld'; i++) {
      t.step(1);
      if (o.worm && o.worm.t < o.worm.rise) sign = true;
      // Caught: the map holds still while the mouth closes over the Orion.
      if (o.worm && o.worm.gulp !== undefined) {
        gulp++;
        const v = { x: o.vehicle.x, y: o.vehicle.y };
        if (at && (v.x !== at.x || v.y !== at.y)) still = false;
        at = v;
      }
    }
    t.input.right = false;
    t.step(40); // through the fade
    const swallowed = { sign, gulped: gulp > 60 && still, mode: t.mode, kind: t.level && t.level.kind };
    // Inside: acid forms, polyps come up, the nodules burst.
    const w = t.world, p = t.player;
    for (let i = 0; i < 400; i++) { t.step(1); p.invulnerable = 60; }
    // Standing still brings acid down right overhead.
    p.vx = 0;
    const px = p.x + p.w / 2;
    let overhead = false;
    for (let i = 0; i < 140; i++) { t.step(1); p.invulnerable = 60; if (w.drips.some((d) => Math.abs(d.x - px) < 3)) overhead = true; }
    const nodules = w.beasts.filter((b) => b.kind === 'nodule');
    const inside = { polyps: w.beasts.filter((b) => b.kind === 'polyp').length, nodules: nodules.length, overhead };
    for (const b of nodules) w.damageHunter(b, 1, true);
    t.step(2);
    inside.burst = w.beasts.filter((b) => b.kind === 'nodule').length;
    inside.dropped = w.crystals.length;
    inside.sprayed = w.drips.some((d) => d.spray);
    // Three knots, each shut until its membrane is broken, each membrane
    // about half as tough as the one before.
    const lv = t.level, membranes = w.beasts.filter((b) => b.kind === 'membrane').sort((a, b) => a.x - b.x);
    const shut = { mode: t.mode, count: membranes.length, halving: membranes.every((m, i) => !i || Math.abs(m.maxHp * 2 - membranes[i - 1].maxHp) <= 2), held: [], opened: [] };
    for (const [i, spot] of membranes.entries()) {
      p.x = spot.x - 30; p.y = 150;
      t.input.right = true; t.step(90); t.input.right = false;
      shut.held.push(p.x + p.w <= lv.knots[i].x0 * 16 + 1 && w.boss() === spot);
      w.damageHunter(spot, 999, true);
      t.step(3);
      shut.opened.push(!!w.knotsOpen[i]);
    }
    shut.allOpen = w.opened;
    t.input.right = true;
    for (let i = 0; i < 300 && t.mode === 'level'; i++) { t.step(1); p.invulnerable = 60; }
    t.input.right = false;
    t.step(40);
    const out = { mode: t.mode, onThrome: t.map === o, graced: o.vehicle.invulnerable > 0, worm: o.worm, notice: t.notice };
    return { city, swallowed, inside, shut, out };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.equal(r.city, false);
  assert.deepEqual(r.swallowed, { sign: true, gulped: true, mode: 'level', kind: 'worm' });
  assert.ok(r.inside.polyps > 0, `no polyps came up: ${JSON.stringify(r.inside)}`);
  assert.ok(r.inside.overhead, 'no acid over someone standing still');
  assert.equal(r.inside.burst, 0);
  assert.ok(r.inside.dropped + (r.inside.sprayed ? 1 : 0) > 0, `the nodules did nothing: ${JSON.stringify(r.inside)}`);
  assert.ok(r.inside.dropped < r.inside.nodules, `every nodule held crystal: ${JSON.stringify(r.inside)}`);
  assert.deepEqual(r.shut, { mode: 'level', count: 3, halving: true, held: [true, true, true], opened: [true, true, true], allOpen: true });
  assert.deepEqual(r.out, { mode: 'overworld', onThrome: true, graced: true, worm: null, notice: WORDS.MAP.wormOut });
});

test('walkers get over a wall two tiles high and down the far side, or stand at it if they cannot climb that high', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, out = {};
    for (const kind of ['carrier', 'scout', 'bear', 'robot']) {
      t.enterAmbush(null, 0);
      t.step(2);
      const lv = t.level, w = t.world, floor = lv.height - 2;
      for (let x = 0; x < lv.width; x++) for (let y = 0; y < floor; y++) lv.fg[y * lv.width + x] = 0;
      for (let y = floor - 2; y < floor; y++) lv.fg[y * lv.width + 20] = 10; // a crate wall, two high
      w.beasts = []; w.debris = []; w.shots = [];
      w.addBeast(kind, 26 * 16 + 5, floor * 16, null);
      const b = w.beasts[0];
      b.state = kind === 'bear' ? 'charge' : 'chase';
      t.player.x = 8 * 16;
      let over = false, hops = 0, was = true;
      for (let i = 0; i < 600 && !over; i++) {
        t.player.invulnerable = 9999;
        t.step(1);
        if (was && !b.onGround) hops++;
        was = b.onGround;
        over = b.x + b.w < 20 * 16 && b.onGround;
      }
      out[kind] = { over, hops: Math.min(hops, 3) };
    }
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  for (const kind of ['carrier', 'scout', 'bear']) assert.equal(r[kind].over, true, `a ${kind} did not get over: ${JSON.stringify(r[kind])}`);
  assert.equal(r.robot.over, false, 'a robot got over two tiles');
  assert.ok(r.robot.hops <= 1, `a robot bounced off the wall: ${JSON.stringify(r.robot)}`);
});

test('the barrier is a wall: enemies and their blows stop at it, so does its wearer, it keeps to its side, and does not go up where an enemy is', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, out = {};
    t.dev.hooks.fillRoster();
    t.dev.hooks.giveCrystal();
    t.enterCity(t.overworld.cityFor('ruin1'));
    t.step(20);
    const w = t.world, p = t.player;
    p.setCharacter(t.characters.find((c) => c.id === 'thomas'), w);
    t.assign('thomas', 'barrier');
    t.input.aim = null;
    const x0 = p.x, feet = p.y + p.h, full = p.hp;
    const start = () => { t.input.ability = t.input.left = t.input.right = false; t.step(2); p.x = x0; p.y = feet - p.h; p.vx = p.vy = 0; p.facing = 1; p.health.thomas = full; p.barrierLeft = 240; p.invulnerable = 0; w.shots.length = 0; };
    const foe = (kind, gap, state = 'charge') => {
      w.beasts = [];
      w.addBeast(kind, 0, feet);
      const b = w.beasts[0];
      Object.assign(b, { x: p.x + p.w + gap, y: feet - b.h, state, facing: -1 });
      return b;
    };
    const hold = () => { t.input.ability = true; t.step(1); };
    const past = (b) => { const pane = p.barrierRect(); return pane.x + pane.w - b.x; };
    // Everything that comes at them on foot, one at a time: none gets past, or lands a blow.
    out.held = {};
    for (const [kind, state] of [['rat', 'charge'], ['shambler', 'charge'], ['blade', 'chase'], ['roller', 'chase'], ['robot', 'chase'], ['insect', 'chase'], ['creeper', 'charge'], ['soldier', 'chase'], ['builder', 'chase'], ['crazed', 'chase'], ['scout', 'chase'], ['carrier', 'chase']]) {
      start();
      const b = foe(kind, 40, state);
      hold();
      let deepest = -Infinity;
      if (kind === 'creeper') b.walkFor = 1; // its vine, at once
      for (let i = 0; i < 150; i++) { t.step(1); if (b.y + b.h > p.barrierRect().y && b.x + b.w / 2 > p.x) deepest = Math.max(deepest, past(b)); }
      out.held[kind] = [p.hp === full, deepest < 0.01, ['creeper', 'soldier', 'builder', 'scout', 'carrier'].includes(kind) || deepest > -4]; // those keep their distance; the rest came right up to it
    }
    // And without it the bear does.
    start(); foe('bear', 40); for (let i = 0; i < 150 && p.hp === full; i++) t.step(1);
    out.without = p.hp < full;
    // A bear at a run breaks it, and one that starts right up against it is held.
    start();
    const bear = foe('bear', 60);
    hold();
    for (let i = 0; i < 60 && p.barrierUp; i++) t.step(1);
    out.bear = [p.barrierUp, p.barrierLeft < 5, bear.vx < -1.5];
    start(); foe('bear', 16);
    hold(); t.step(60);
    out.leaning = [p.barrierUp, p.health.thomas === full];
    // A charging robot runs into it as into a wall.
    start();
    const robot = foe('robot', 90, 'charge'); robot.vx = -2; robot.run = 0;
    hold();
    for (let i = 0; i < 90 && robot.state === 'charge'; i++) t.step(1);
    out.robot = [robot.state, p.hp === full];
    // Its wearer cannot walk on into someone, nor push them.
    start();
    const still = foe('bear', 40, 'idle'); still.grip = 'pinned';
    const at = still.x;
    hold(); t.input.right = true; t.step(60);
    out.wearer = [still.x === at, Math.abs(past(still)) < 0.01, p.x > x0];
    // Held off by someone just past an edge, they are not put back into what they came off.
    t.input.right = false;
    const lv = t.level, tx = Math.floor((p.x + 40) / 16), ty = Math.floor((p.y + 10) / 16), under = lv.get(lv.fg, tx, ty), from = p.x;
    lv.set(lv.fg, tx, ty, lv.get(lv.fg, tx, 14)); // a block of street
    p.x = (tx + 1) * 16 + 1; still.x = p.barrierRect().x + 1;
    p.heldByPane(p.x - 4, w);
    out.edge = [lv.solidAt(tx, ty), lv.rectHitsSolid(p.x, p.y, p.w, p.h)];
    lv.set(lv.fg, tx, ty, under); p.x = from; still.x = at;
    // It keeps to its side, whichever way they go.
    t.input.right = false; t.input.left = true; t.step(20);
    out.side = [p.barrierSide, p.facing, p.x < x0 + 20];
    // Not up into an enemy; and up the next time, once it has gone.
    start(); foe('bear', 6, 'idle').grip = 'pinned';
    hold(); t.step(5);
    out.into = p.barrierUp;
    t.input.ability = false; t.step(1); w.beasts = [];
    hold();
    out.after = p.barrierUp;
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  for (const [kind, held] of Object.entries(r.held)) assert.deepEqual(held, [true, true, true], kind);
  assert.equal(r.without, true);
  assert.deepEqual(r.bear, [false, true, true]);
  assert.deepEqual(r.leaning, [true, true]);
  assert.deepEqual(r.robot, ['stunned', true]);
  assert.deepEqual(r.wearer, [true, true, true]);
  assert.deepEqual(r.edge, [true, false], 'put back into a wall');
  assert.deepEqual(r.side, [1, -1, true]);
  assert.deepEqual([r.into, r.after], [false, true]);
});

test('the ability button: Thomas punches, a barrier stops a shot, time sense slows the level', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme;
    const who = (id) => t.characters.find((c) => c.id === id);
    t.dev.hooks.fillRoster();
    t.dev.hooks.giveCrystal();
    t.enterCity(t.overworld.cityFor('ruin1'));
    t.step(20);
    const w = t.world;
    const press = () => { t.input.ability = true; t.step(1); };
    const release = () => { t.input.ability = false; t.step(1); };
    // Thomas joins wearing the punch: it hurts a bear in front of him and throws it.
    t.player.setCharacter(who('thomas'), w);
    const own = [t.player.ability, t.crystal.equipped.thomas.join()];
    const bear = w.beasts.find((b) => b.kind === 'bear');
    w.beasts = [bear];
    bear.x = t.player.x + t.player.w + 6;
    bear.y = t.player.y + t.player.h - bear.h;
    t.player.facing = 1;
    t.input.aim = null;
    const hp = bear.hp;
    press();
    const punch = { hurt: bear.hp < hp, thrown: !!bear.thrown, waits: !t.player.abilityReady };
    release();
    w.beasts = [];
    // It is like any other: someone else can have it, and he does not get another.
    t.assign('thomas', null);
    t.crystal.powers.punch = 1;
    t.assign('jasper', 'punch');
    const looted = { his: t.player.ability };
    t.recruit('thomas');
    looted.again = t.player.ability;
    t.player.setCharacter(who('jasper'), w);
    looted.theirs = t.player.ability;
    t.player.setCharacter(who('thomas'), w);
    // The barrier stops a shot coming from in front, and not once it is down.
    t.assign('thomas', 'barrier');
    const shoot = () => { w.shots.length = 0; w.addShot({ kind: 'bullet', hostile: true, damage: 2, x: t.player.x + 60, y: t.player.y + 14, vx: -3, vy: 0, life: 60, color: '#fff' }); };
    const full = t.player.hp;
    shoot(); press(); for (let i = 0; i < 30; i++) t.step(1);
    const behind = t.player.hp;
    release(); t.player.invulnerable = 0;
    shoot(); for (let i = 0; i < 30; i++) t.step(1);
    const barrier = { worn: t.player.ability, stopped: behind === full, hitWithout: t.player.hp < full };
    // Time sense: the level moves on one tick in three while it lasts.
    t.assign('thomas', 'timesense');
    t.player.abilityCool = 0;
    press(); release();
    const before = w.tick;
    t.step(30);
    return { own, looted, punch, barrier, slow: { on: t.player.slow > 0, ticks: w.tick - before } };
  });
  // The right mouse button is the ability button; C is too.
  await page.mouse.move(300, 280);
  await page.mouse.down({ button: 'right' });
  const right = await page.evaluate(() => window.throme.input.ability);
  await page.mouse.up({ button: 'right' });
  await page.keyboard.down('KeyC');
  const key = await page.evaluate(() => window.throme.input.ability);
  await page.keyboard.up('KeyC');
  const up = await page.evaluate(() => window.throme.input.ability);
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.own, ['punch', 'punch']);
  assert.deepEqual(r.looted, { his: null, theirs: 'punch', again: null });
  assert.deepEqual(r.punch, { hurt: true, thrown: true, waits: true });
  assert.deepEqual(r.barrier, { worn: 'barrier', stopped: true, hitWithout: true });
  assert.ok(r.slow.on && r.slow.ticks === 10, `the level ran ${r.slow.ticks} ticks in 30`);
  assert.deepEqual({ right, key, up }, { right: true, key: true, up: false });
});

test('rage: three quarters more damage, faster, a point off every hit, then spent on the ground, at a shuffle', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player;
    t.dev.hooks.fillRoster();
    t.dev.hooks.giveCrystal();
    t.enterCity(t.overworld.cityFor('ruin1'));
    t.step(20);
    const w = t.world;
    t.world.calm = () => false; // as in a fight: otherwise there is no waiting for anything
    p.setCharacter(t.characters.find((c) => c.id === 'malloc'), w);
    t.assign('malloc', 'rage');
    const bear = w.beasts.find((b) => b.kind === 'bear');
    w.beasts = []; // hit directly, out of the level, so it never comes for him
    t.step(10);
    const hit = () => { const hp = bear.hp; w.damageHunter(bear, 3, true, 'melee'); return hp - bear.hp; };
    const calm = { dealt: hit(), speed: p.speedUp, jump: p.jumpVelocity };
    t.input.ability = true; t.step(1); t.input.ability = false; t.step(1);
    const health = p.hp;
    p.damage(3);
    const raging = { on: p.rage > 0, dealt: hit(), speed: p.speedUp, jump: p.jumpVelocity, took: health - p.hp };
    t.step(p.rage + 30); // the fury runs out; they come down crouched
    const spent = { on: p.spent > 0, crouched: p.crouched, overRage: p.rage === 0 };
    t.input.right = t.input.attack = t.input.jump = true; t.input.pressed.jump = true;
    const x = p.x, y = p.y;
    t.step(30);
    const helpless = p.y === y && w.shots.length === 0, shuffled = [p.x > x, p.vx / p.character.walkSpeed];
    t.input.right = t.input.attack = t.input.jump = false;
    t.step(p.spent + 2);
    return { assigned: p.ability, calm, raging, spent, helpless, shuffled, after: { spent: p.spent, crouched: p.crouched } };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.equal(r.assigned, 'rage');
  assert.ok(r.raging.on, 'the ability button did not start the rage');
  assert.ok(Math.abs(r.raging.dealt - r.calm.dealt * 1.75) < 1e-9, 'damage was not three quarters again');
  assert.equal(r.raging.speed, r.calm.speed * 1.5, 'not half as fast again');
  assert.ok(Math.abs((r.raging.jump / r.calm.jump) ** 2 - 1.5) < 1e-9, 'not half as high again');
  assert.equal(r.raging.took, 2, 'a point did not come off the hit');
  assert.ok(r.spent.on && r.spent.crouched && r.spent.overRage, 'not spent and crouched after the rage');
  assert.ok(r.helpless, 'jumped or attacked while spent');
  assert.deepEqual(r.shuffled, [true, 0.5], 'did not shuffle along while spent');
  assert.deepEqual(r.after, { spent: 0, crouched: false });
});

test('rage on Burke: Squishy is spent, Burke is not', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player;
    t.dev.hooks.fillRoster();
    t.dev.hooks.giveCrystal();
    t.enterCity(t.overworld.cityFor('ruin1'));
    t.step(20);
    const w = t.world;
    t.world.calm = () => false; // as in a fight: otherwise there is no waiting for anything
    w.beasts = [];
    p.setCharacter(t.characters.find((c) => c.id === 'burke'), w);
    t.assign('burke', 'rage');
    t.step(60); // Squishy comes together beside him
    t.input.ability = true; t.step(1); t.input.ability = false; t.step(1);
    t.step(p.rage + 30);
    const g = w.golem;
    const spent = p.spent > 0, crouched = p.crouched;
    const bx = p.x, gx = g.x;
    t.input.right = true;
    t.step(40);
    t.input.right = false;
    const walked = p.x - bx, golemMoved = Math.abs(g.x - gx);
    t.step(p.spent + 2);
    return { spent, crouched, walked, golemMoved, state: g.state };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(r.spent, 'the rest did not start');
  assert.equal(r.crouched, false, 'Burke went down after his rage');
  assert.ok(r.walked > 20, `Burke walked ${r.walked} while Squishy was spent`);
  assert.ok(r.golemMoved < 4, `Squishy moved ${r.golemMoved} while spent`);
  assert.equal(r.state, 'active');
});

test('a sniper with no line on the party shimmies toward them, and stops at the edge of what he lies on', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player;
    t.enterCity(t.overworld.cityFor('ruin1'));
    const w = t.world, lv = t.level;
    p.invulnerable = 1e6;
    t.step(2);
    w.beasts = [];
    // On the floor beside the party.
    const hx = p.x + 40;
    let ty = Math.floor((p.y + p.h) / 16);
    while (!lv.solidAt(Math.floor(hx / 16), ty) || !lv.solidAt(Math.floor((hx + 22) / 16), ty)) ty++;
    w.addHunter(hx, ty * 16 - 10, 1, false);
    const h = w.beasts[0];
    w.lineOfSight = () => false; // nothing in sight: he has to move to get a shot
    p.x = h.x + 120; p.y = h.y - 40;
    t.step(1);
    const x0 = h.x;
    t.step(60);
    const toward = h.x - x0;
    const crawling = h.crawling;
    p.x = h.x + 2000; // far past the end of anything he could crawl along
    w.view = null; // as if he were always on screen
    for (let i = 0; i < 6000; i++) w.updateHunter(h, p);
    const front = h.x + h.w - 1, under = Math.floor((h.y + h.h) / 16);
    const atEdge = !lv.solidAt(Math.floor((front + 1) / 16), under) || lv.rectHitsSolid(h.x + 1, h.y, h.w, h.h);
    return { toward, crawling, stillOnGround: lv.solidAt(Math.floor(front / 16), under), atEdge, stopped: !h.crawling };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(r.toward > 10, `crawled ${r.toward} toward the party`);
  assert.ok(r.crawling);
  assert.deepEqual({ stillOnGround: r.stillOnGround, atEdge: r.atEdge, stopped: r.stopped }, { stillOnGround: true, atEdge: true, stopped: true });
});

test('the concourse\'s glass walkways are stood on, jumped up through and dropped through, nothing catches under them, and drones keep apart', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, TILE = 16, p = t.player;
    t.enterCity(t.molunis.cityFor('hall'));
    t.step(2);
    const lv = t.level, w = t.world;
    w.beasts = [];
    p.invulnerable = 1e6;
    p.setCharacter(t.characters.find((c) => c.id === 'atlas'), w);
    const top = 10 * TILE, floor = 13 * TILE; // the walkway at tiles 30-32, three up
    const under = !lv.rectHitsSolid(30 * TILE, top + 2, 3 * TILE, TILE - 2); // nothing solid under the glass
    // From the floor beneath it, up through it, and down onto the top.
    p.x = 31 * TILE; p.y = floor - p.h; p.vx = p.vy = 0;
    t.step(10);
    t.input.jump = true; p.vy = -8; p.onGround = false; // straight up from under it, jump held
    t.step(30); t.input.jump = false;
    t.step(60);
    const upOn = Math.round(p.y + p.h) === top && p.onGround;
    // Down and jump drops through it to the floor.
    t.input.down = true; t.input.jumpPressed = true; t.input.jump = true; t.step(1);
    t.input.jumpPressed = false; t.input.jump = false;
    t.step(60);
    t.input.down = false;
    const dropped = p.onGround && Math.round(p.y + p.h) === floor;
    // Two drones in the same place spread apart.
    w.addBeast('drone', 37 * TILE, 5 * TILE, 'a');
    w.addBeast('drone', 37 * TILE, 5 * TILE, 'b');
    for (const d of w.beasts) d.state = 'chase';
    t.step(90);
    const [a, b] = w.beasts;
    const apart = Math.round(Math.hypot(a.x - b.x, a.y - b.y));
    return { under, upOn, dropped, apart };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual({ under: r.under, upOn: r.upOn, dropped: r.dropped }, { under: true, upOn: true, dropped: true });
  assert.ok(r.apart >= 14, `two drones only ${r.apart} apart`);
});

test('shamblers: hitting one sets the others on screen on the party; after walking a while one flashes, then rushes along a clear floor or lobs goo', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player;
    t.enterCity(t.molunis.cityFor('lab'));
    const w = t.world, lv = t.level;
    p.invulnerable = 1e6;
    const keep = w.beasts;
    w.beasts = [];
    t.step(60); // through the way in
    w.beasts = keep;
    p.setCharacter(t.characters.find((c) => c.id === 'atlas'), w);
    const all = w.beasts.filter((b) => b.kind === 'shambler');
    const [a, b] = all;
    const floorY = a.y + a.h;
    // One of a group notices the party: all of that group comes, and no other.
    const group = { stuck: all.filter((s) => lv.rectHitsSolid(s.x, s.y, s.w, s.h)).length, swarms: new Set(all.map((s) => s.swarm)).size, all: all.length };
    w.beasts = all;
    for (const s of all) s.state = 'idle';
    p.x = a.x - 110; p.vx = 0;
    t.step(1);
    group.came = all.filter((s) => s.state !== 'idle').every((s) => s.swarm === a.swarm) && all.filter((s) => s.swarm === a.swarm).every((s) => s.state !== 'idle');
    let first = 0; // ticks until one of them attacks
    while (first < 300 && !all.some((s) => s.state === 'tell')) { t.step(1); first++; }
    group.soon = first < 60;
    // Two of them on the screen, well out of noticing range: hit one, both come.
    w.beasts = [a, b];
    a.x = p.x + 130; b.x = p.x + 165; a.y = b.y = floorY - a.h; a.state = b.state = 'idle';
    t.step(1);
    w.damageHunter(a, 1, true);
    const aggro = { a: a.state, b: b.state };
    // A rush: one with a clear floor to the party.
    w.beasts = [a];
    p.x = 40; p.y = floorY - p.h; p.vx = p.vy = 0;
    a.x = p.x + 110; a.y = floorY - a.h; a.vx = 0; a.hp = a.maxHp;
    t.step(5);
    const runway = w.clearRunway(a, p);
    a.state = 'charge'; a.walked = 1e6; a.walkFor = 1;
    let told = 0, rushed = 0, fastest = 0;
    for (let i = 0; i < 160; i++) {
      t.step(1);
      if (a.state === 'tell') told++;
      if (a.state === 'rush') { rushed++; fastest = Math.max(fastest, Math.abs(a.vx)); }
      if (a.state === 'recover') break;
    }
    // Goo: the party up out of reach of a rush, so it lobs instead.
    p.invulnerable = 0;
    a.x = p.x + 150; a.state = 'tell'; a.timer = 1; a.vx = 0;
    p.y = floorY - p.h - 40; p.vy = 0;
    const lifted = p.y;
    let goo = null, hit = false;
    const before = p.hp;
    for (let i = 0; i < 140; i++) {
      p.y = lifted; p.vy = 0; // held in the air where it was aimed
      t.step(1);
      goo = goo || w.shots.find((s) => s.kind === 'goo');
      if (p.hp < before) { hit = true; break; }
    }
    return { group, aggro, runway, told, rushed, fastest: Math.round(fastest * 10) / 10, retched: !!goo, arc: goo ? goo.gravity > 0 : false, hit };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.group, { stuck: 0, swarms: 6, all: 22, came: true, soon: true });
  assert.deepEqual(r.aggro, { a: 'charge', b: 'charge' });
  assert.ok(r.runway, 'no clear runway in the test spot');
  assert.ok(r.told >= 40, `flashed for ${r.told} ticks`);
  assert.ok(r.rushed > 0 && r.fastest >= 1.7, `rushed ${r.rushed} ticks at up to ${r.fastest}`);
  assert.deepEqual({ retched: r.retched, arc: r.arc, hit: r.hit }, { retched: true, arc: true, hit: true });
});

test('shamblers held up by a block two tiles high queue behind it rather than on one spot, and bring goo up over it', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player;
    t.enterCity(t.molunis.cityFor('lab'));
    const w = t.world;
    const group = w.beasts.filter((b) => b.swarm === 'shamblers34');
    w.beasts = [];
    t.step(60);
    w.beasts = group;
    // Behind the block at tile 31, with the shamblers on the far side of it.
    const floorY = group[0].y + group[0].h;
    p.setCharacter(t.characters.find((c) => c.id === 'atlas'), w);
    const at = { x: 27 * 16 - p.w - 2, y: floorY - p.h };
    for (const b of group) b.state = 'charge';
    let goo = 0, near = false;
    const seen = new Set(), before = p.hp;
    for (let i = 0; i < 1200; i++) {
      p.x = at.x; p.y = at.y; p.vx = p.vy = 0;
      if (p.hp < before) near = true;
      p.hp = before; p.invulnerable = 0;
      t.step(1);
      for (const s of w.shots) if (s.kind === 'goo' && !seen.has(s)) { seen.add(s); goo++; }
    }
    const xs = group.map((b) => Math.round(b.x)).sort((a, b) => a - b);
    return { goo, near, over: xs[0] >= 32 * 16, apart: Math.min(xs[1] - xs[0], xs[2] - xs[1]) };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(r.goo >= 6, `brought up goo ${r.goo} times`);
  assert.ok(r.near, 'none of it reached the party');
  assert.ok(r.over, 'one of them got over the block');
  assert.ok(r.apart >= 6, `${r.apart} pixels apart`);
});

test('music and sound effects are turned off separately, and M does both', async () => {
  const { page, errors, close } = await open();
  const state = () => page.evaluate(() => [window.throme.music.muted, window.throme.sfx.muted]);
  // The map's menu, by the label the row has just then.
  const choose = (key) => page.evaluate((k) => {
    const t = window.throme;
    t.input.pressed.menu = true; t.step(1);
    for (let i = t.pauseItems.indexOf(WORDS.PAUSE[k]); i > 0; i--) { t.input.pressed.down = true; t.step(1); }
    t.input.pressed.attack = true; t.step(1);
    t.input.pressed.jump = true; t.step(1);
  }, key);
  await page.evaluate(() => { const t = window.throme; t.dev.hooks.jumpTo(1); for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } t.step(40); });
  const mode = await page.evaluate(() => window.throme.mode);
  const seen = [await state()];
  await choose('musicOn'); seen.push(await state()); // music off
  await choose('soundOn'); seen.push(await state()); // sound off as well
  await choose('musicOff'); seen.push(await state()); // music back on
  await page.keyboard.press('m'); seen.push(await state()); // one is on: M turns both off
  await page.keyboard.press('m'); seen.push(await state()); // both off: M turns both on
  await close();
  assert.deepEqual(errors, []);
  assert.equal(mode, 'overworld');
  assert.deepEqual(seen, [[false, false], [true, false], [true, true], [false, true], [true, true], [false, false]]);
});

test('Saigon can be left by the way in from the street, not from the subway, and gone into again', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, o = t.overworld;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    const until = (done, most = 600) => { let n = 0; while (n < most && !done()) { t.step(1); n++; } return n; };
    t.dev.hooks.jumpTo(2); // sent to Saigon
    skip();
    const saigon = o.cityFor('saigon'), beat = t.story.beat.id;
    const flee = () => {
      t.step(40); // the fade in, which lets go of anything held
      t.input.down = true; // Jasper flies: down out of the stairwell first, below the subway's low roof
      t.step(150);
      t.input.down = false;
      const stayed = t.mode === 'level'; // it does not throw the party out as it arrives
      t.input.left = true;
      until(() => t.mode !== 'level');
      t.input.left = false;
      t.step(40);
      const at = o.vehicleTile();
      return { stayed, mode: t.mode, cleared: saigon.cleared, beat: t.story.beat.id === beat, parked: at.x === saigon.x && at.y === saigon.y };
    };
    t.enterCity(saigon);
    const street = flee();
    // In again, down the stairwell, and out from under it.
    t.enterCity(saigon);
    t.step(10);
    const hunters = t.world.huntersLeft();
    t.player.x = (t.level.drop.x0 + t.level.drop.x1) / 2; t.player.y = t.level.pixelHeight - t.player.h - 2; // at the bottom of the stairwell (Jasper would hover over it)
    until(() => t.level.backdrop === 'subway', 20);
    const below = t.level.backdrop;
    t.world.beasts.length = 0; // the rats would have him before he was out: this is about the way out
    // The subway has no near end: walking back under the stairwell, or being
    // knocked back there, leaves the party in it.
    t.step(40);
    t.input.left = true; t.step(200); t.input.left = false;
    const walked = t.mode;
    t.player.hurt(1, -1); t.step(60);
    const knocked = t.mode;
    // Nor does a knock past the street's near end throw the party out of it.
    t.enterCity(saigon);
    t.step(40);
    t.player.x = t.level.exitLeftX + 4; t.player.invulnerable = 0;
    t.player.hurt(1, -1); t.step(60);
    const knockedStreet = t.mode;
    return { street, hunters, below, walked, knocked, knockedStreet };
  });
  await close();
  assert.deepEqual(errors, []);
  const out = { stayed: true, mode: 'overworld', cleared: false, beat: true, parked: true };
  assert.deepEqual(r.street, out, 'the street cannot be left by its near end');
  assert.ok(r.hunters > 0, 'Saigon did not start again');
  assert.equal(r.below, 'subway');
  assert.equal(r.walked, 'level', 'the subway has no near end to walk out of');
  assert.equal(r.knocked, 'level', 'a knock back in the subway does not leave it');
  assert.equal(r.knockedStreet, 'level', 'a knock back past the street\'s near end does not leave it');
});

test('a bike that is broken leaves the Orion where it was; one that gets away knocks it aside', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, o = t.overworld;
    t.dev.hooks.jumpTo(2);
    for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); }
    const caught = (kill) => {
      // Put the Orion on a bike, and let it be caught.
      const bike = o.bikes[o.bikes.length - 1];
      o.vehicle.invulnerable = 0;
      o.parkAt({ x: Math.floor(bike.x / 16), y: Math.floor(bike.y / 16) });
      const at = { x: o.vehicle.x, y: o.vehicle.y };
      let n = 0;
      while (t.mode !== 'level' && n++ < 120) t.step(1);
      const inAmbush = t.mode === 'level';
      t.step(5);
      t.world.beasts.length = kill ? 0 : t.world.beasts.length;
      t.player.x = t.level.exitX + 4;
      n = 0;
      while (t.mode !== 'overworld' && n++ < 120) t.step(1);
      t.step(30);
      return { inAmbush, back: t.mode === 'overworld', blinking: o.vehicle.invulnerable > 0, moved: o.vehicle.x !== at.x || o.vehicle.y !== at.y, gone: !o.bikes.includes(bike) };
    };
    const broken = caught(true);
    const away = caught(false);
    return { broken, away };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.broken, { inAmbush: true, back: true, blinking: false, moved: false, gone: true }, 'a broken patrol still knocked the Orion back');
  assert.deepEqual(r.away, { inAmbush: true, back: true, blinking: true, moved: true, gone: false }, 'a patrol that got away left the Orion alone');
});

test('the Cisguard robot braces, charges faster and faster, throws whoever it hits, and is stunned by a wall', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme;
    // A flat street with nothing on it but the robot, the party to its left.
    const setUp = (wallAt) => {
      t.enterAmbush(null, 0);
      t.step(2);
      const lv = t.level, w = t.world, floor = lv.height - 2;
      for (let x = 0; x < lv.width; x++) for (let y = 0; y < floor; y++) lv.fg[y * lv.width + x] = 0;
      if (wallAt) for (let y = floor - 2; y < floor; y++) lv.fg[y * lv.width + wallAt] = 10; // crates, two high
      w.beasts = []; w.debris = []; w.shots = [];
      w.addBeast('robot', 30 * 16, floor * 16, null);
      const b = w.beasts[0];
      b.state = 'chase';
      t.player.x = 24 * 16; t.player.y = (floor - 2) * 16; t.player.vx = 0;
      t.player.invulnerable = 0;
      t.step(1);
      return b;
    };
    // Into the party.
    let b = setUp(0);
    const states = new Set(), speeds = [];
    const hp = t.player.hp;
    let thrown = 0;
    for (let i = 0; i < 300 && t.player.hp === hp; i++) {
      t.step(1);
      states.add(b.state);
      if (b.state === 'charge') speeds.push(Math.abs(b.vx));
      thrown = Math.min(thrown, t.player.vx);
    }
    const hit = { braced: states.has('brace'), charged: speeds.length > 0, faster: speeds.length > 5 && speeds[speeds.length - 1] > speeds[0] + 0.5, hurt: t.player.hp < hp, thrown: thrown < -2 };
    // Past the party into a wall: the party is lifted out of the way once it is running.
    b = setUp(18);
    let stunned = null;
    for (let i = 0; i < 400 && !stunned; i++) {
      if (b.state === 'charge') { t.player.y = 0; t.player.invulnerable = 9999; }
      t.step(1);
      if (b.state === 'stunned') stunned = { armour: b.armour };
    }
    let after = null;
    for (let i = 0; i < 300 && stunned && !after; i++) { t.step(1); if (b.state !== 'stunned') after = { armour: b.armour, state: b.state }; }
    // Already up against the crates when it sets off: it does not stick there.
    b = setUp(29);
    t.step(40); // past the fade in, when nothing moves
    b.x = 30 * 16; b.state = 'charge'; b.vx = -0.6; b.run = 0; b.facing = -1;
    t.step(5);
    const stuck = b.state === 'charge';
    // Down a step of one tile onto the party, crouched or not; at a drop of two it skids.
    const stepDown = (high) => {
      t.dev.hooks.healAll();
      b = setUp(0);
      const lv = t.level, floor = lv.height - 2;
      t.step(40);
      for (let x = 28; x < lv.width; x++) for (let y = floor - high; y < floor; y++) lv.fg[y * lv.width + x] = 10;
      Object.assign(b, { x: 31 * 16, y: (floor - high) * 16 - b.h, state: 'charge', vx: -0.6, run: 0, facing: -1 });
      const hp = t.player.hp;
      const seen = new Set();
      for (let i = 0; i < 200 && t.player.hp === hp && b.state !== 'recover'; i++) {
        t.player.x = 24 * 16; t.player.invulnerable = 0;
        t.step(1);
        if (t.player.hp === hp) seen.add(b.state);
      }
      return { hurt: t.player.hp < hp, skidded: seen.has('skid') };
    };
    const one = stepDown(1), two = stepDown(2);
    return { hit, stunned, after, stuck, one, two };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.hit, { braced: true, charged: true, faster: true, hurt: true, thrown: true });
  assert.deepEqual(r.stunned, { armour: 0 }, 'it ran into the wall and was not stunned');
  assert.ok(r.after && r.after.armour > 0 && r.after.state === 'chase', 'it did not come out of being stunned');
  assert.deepEqual(r.one, { hurt: true, skidded: false }, 'it did not charge on down a step');
  assert.ok(r.two.skidded, 'it did not stop at a drop of two tiles');
  assert.equal(r.stuck, false, 'a charge that starts against a wall never ends');
});

test('Malloc joins wearing the one sapping crystal, and its wearer\'s kills heal them', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, c = t.crystal;
    t.dev.hooks.jumpTo(2);
    for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); }
    const count = () => c.powers.sapping + Object.values(c.equipped).flat().filter((k) => k === 'sapping').length;
    t.recruit('malloc');
    const joined = { wears: c.equipped.malloc, count: count() };
    t.recruit('malloc');
    const again = count();
    // A kill, with motes left to arrive: does whoever is on screen heal?
    const killHeals = (id, source) => {
      t.enterAmbush(null, 0);
      t.step(40);
      const who = t.characters.find((x) => x.id === id);
      if (!t.party.includes(who)) t.party.push(who);
      t.player.setCharacter(who, t.world);
      t.player.health[id] = 2;
      const w = t.world, b = w.beasts[0];
      w.beasts = [b];
      b.x = t.player.x + 30; b.y = t.player.y;
      w.damageHunter(b, 999, true, source);
      for (let i = 0; i < 200; i++) { t.player.invulnerable = 999; t.step(1); }
      return t.player.health[id] > 2;
    };
    const mallocHeals = killHeals('malloc', 'needle');
    t.assign('malloc', null);
    t.assign('jasper', 'sapping');
    const mallocWithout = killHeals('malloc', 'needle');
    const jasperWith = killHeals('jasper', 'debris');
    return { joined, again, mallocHeals, mallocWithout, jasperWith };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.joined, { wears: ['sapping'], count: 1 });
  assert.equal(r.again, 1, 'a second sapping crystal appeared');
  assert.equal(r.mallocHeals, true, 'Malloc\'s kill did not heal him');
  assert.equal(r.mallocWithout, false, 'Malloc healed without the crystal');
  assert.equal(r.jasperWith, true, 'the crystal did not heal its new wearer');
});

test('a bear leaps a pit two tiles across to get at the party, and stops at a wider one', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, out = {};
    for (const width of [2, 3]) {
      t.enterAmbush(null, 0);
      t.step(40);
      const lv = t.level, w = t.world, floor = lv.height - 2;
      for (let x = 0; x < lv.width; x++) for (let y = 0; y < floor; y++) lv.fg[y * lv.width + x] = 0;
      for (let x = 20; x < 20 + width; x++) for (let y = floor; y < lv.height; y++) lv.fg[y * lv.width + x] = 0; // the pit
      w.beasts = []; w.debris = []; w.shots = [];
      w.addBeast('bear', 28 * 16, floor * 16, null);
      const b = w.beasts[0];
      b.state = 'charge';
      t.player.x = 10 * 16; t.player.y = (floor - 2) * 16;
      let crossed = false;
      for (let i = 0; i < 300 && !crossed && b.hp > 0; i++) {
        t.player.invulnerable = 9999; t.player.x = 10 * 16;
        t.step(1);
        crossed = b.x + b.w < 20 * 16 && b.onGround;
      }
      out[width] = { crossed, alive: b.hp > 0 };
    }
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r[2], { crossed: true, alive: true }, 'the bear did not leap a pit two tiles across');
  assert.deepEqual(r[3], { crossed: false, alive: true }, 'the bear went over or into a pit three tiles across');
});

test('the report after the ending: damage and enemies are counted as they happen and saved, and secret crystal once it is held', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, out = {};
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    skip();
    t.dev.hooks.jumpTo(0);
    t.step(4000); // over a minute, reading
    skip();
    out.fresh = { ...t.tally };
    const w = t.world, b = w.beasts.find((o) => o.kind === 'hunter') || w.beasts[0];
    b.armour = 0;
    const hp = b.hp;
    w.damageHunter(b, 1, true, 'arrow');
    out.one = { ...t.tally };
    w.damageHunter(b, 999, true, 'arrow');
    w.damageHunter(b, 999, true, 'arrow'); // dead already
    out.killed = { ...t.tally, hp };
    w.count({ kind: 'cabinet' });
    out.scenery = t.tally.destroyed;
    // An assembler that falls broken first only counts when it is finished.
    const m = { ...b, kind: 'builder', hp: 5, maxHp: 5, state: 'chase', counted: false, crystal: false };
    w.damageHunter(m, 9, true, 'arrow');
    out.broken = t.tally.destroyed;
    w.breakDown(m);
    w.damageHunter(m, 9, true, 'arrow');
    out.finished = t.tally.destroyed;
    t.player.damage(2);
    out.taken = t.tally.taken;
    t.crystal.powers.spring = 1;
    t.crystal.equipped.malloc = ['sapping'];
    t.crystal.honed = true;
    t.save();
    out.saved = { ...t.tally };
    t.playEnding(2, [...t.recruited].slice(1));
    out.played = t.played;
    t.step(300); // the ending itself does not add to the time
    out.report = t.ending.report.map(([, value]) => value);
    return out;
  });
  await page.evaluate(() => sessionStorage.setItem('keepSave', '1'));
  await page.reload();
  await page.waitForFunction(() => window.throme && window.throme.mode === 'title', null, { polling: 50 });
  const back = await page.evaluate(() => {
    const t = window.throme, before = { ...t.tally };
    t.input.pressed.attack = true;
    t.step(2);
    return { before, after: { ...t.tally } };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.fresh, { taken: 0, dealt: 0, destroyed: 0 });
  assert.deepEqual(r.one, { taken: 0, dealt: 1, destroyed: 0 });
  assert.equal(r.killed.destroyed, 1, 'not counted, or counted twice');
  assert.equal(r.killed.dealt, r.killed.hp, 'more was dealt than it had');
  assert.equal(r.scenery, 1);
  assert.equal(r.broken, 1, 'an assembler counted before it was finished');
  assert.equal(r.finished, 2);
  assert.ok(r.taken > 0);
  assert.ok(r.played > 3600, 'too short a time to test with');
  const seconds = Math.floor(r.played / 60), two = (n) => String(n).padStart(2, '0');
  const time = `${Math.floor(seconds / 3600)}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
  assert.deepEqual(r.report, [time, String(Math.round(r.saved.taken)), String(Math.round(r.saved.dealt)), '2', '3/8', '2/8', '3/6']);
  assert.deepEqual(back.after, r.saved, 'the tally was not saved');
  assert.deepEqual(back.before, { taken: 0, dealt: 0, destroyed: 0 }, 'a new game starts with the last one\'s');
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
  await page.waitForFunction(() => window.throme && window.throme.mode === 'title', null, { polling: 50 }); // on a timer: with requestAnimationFrame off the page may draw no frames to poll on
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

test('a save slot brings back the game as it was, undoing what was saved since, and outlives the save', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(async () => {
    const look = () => { const t = window.throme; return { mode: t.mode, beat: t.story.index, raw: t.crystal.raw, fallen: [...t.fallen].map((c) => c.id), party: t.party.map((c) => c.id) }; };
    const t = window.throme;
    const none = [t.slots.save(0), await t.slots.load(0)];
    t.dev.hooks.jumpTo(4);
    for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); }
    t.crystal.raw = 3;
    t.save();
    const before = look();
    const saved = t.slots.save(2);
    t.crystal.raw = 9;
    t.fallen.add(t.party[0]);
    t.save();
    t.clearGame();
    const loaded = await t.slots.load(2);
    const after = look();
    const listed = window.throme.slots.list().map((s) => s && s.beat);
    window.throme.slots.clear(2);
    return { none, before, saved, loaded, after, listed, outside: window.throme.slots.save(99), cleared: window.throme.slots.list()[2], kept: !!localStorage.getItem('throme-save') };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.none, [false, false]);
  assert.deepEqual([r.saved, r.loaded, r.outside, r.cleared, r.kept], [true, true, false, null, true]);
  assert.deepEqual(r.after, r.before);
  assert.deepEqual(r.listed, [null, null, 4]);
});

test('on the save screen the row that is highlighted walks on the spot, but for the fallen', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(async () => {
    const { drawSaves } = await import('/src/savescreen.js');
    const [up, hurt, fallen] = window.throme.characters.map((c) => c.id);
    const data = { party: [up, hurt], recruited: [up, hurt, fallen], fallen: [fallen], health: { [hurt]: 1 }, crystal: { equipped: {} }, played: 0, vials: 0 };
    const sheet = (name, width) => Object.assign(document.createElement('canvas'), { width, height: 32, id: name });
    const sheets = { sprites: {}, falls: {} };
    for (const id of data.recruited) { sheets.sprites[id] = sheet(id, 14 * 16); sheets.falls[id] = sheet(id, 120); }
    const ctx = document.createElement('canvas').getContext('2d'), seen = [{}, {}];
    const names = { [up]: 'up', [hurt]: 'hurt', [fallen]: 'fallen' };
    ctx.drawImage = (img, sx, sy, w, h, x, y) => {
      if (!names[img.id]) return;
      const frames = seen[y < 60 ? 0 : 1][names[img.id]] ??= [];
      if (!frames.includes(sx / w)) frames.push(sx / w);
    };
    const row = { label: '', place: '', data };
    for (let tick = 0; tick < 240; tick++) drawSaves(ctx, { title: '', rows: [row, row], at: 1, hint: '' }, sheets, tick);
    return seen;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r[0], { fallen: [2], up: [0], hurt: [12] }, 'the other rows keep still');
  assert.deepEqual(r[1], { fallen: [2], up: [1, 2, 3, 4], hurt: [12, 13] }, 'walking, and shuffling in a crouch');
});

test('the map menu saves to a slot, asking before it saves over one, and the title screen loads it', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, press = (k) => { t.input.pressed[k] = true; t.step(1); };
    const onTitle = t.ui.ids;
    t.step(100);
    const idle = t.played;
    t.dev.hooks.jumpTo(4);
    for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); }
    for (let i = 0; i < 60 && t.ui.busy; i++) t.step(1);
    const chimes = [], play = t.sfx.play;
    t.sfx.play = (name, ...a) => { if (name === 'saved') chimes.push(t.ui.asking); play.call(t.sfx, name, ...a); };
    t.save(); // the automatic save makes no sound
    const [who, hurt] = t.party;
    t.player.health[hurt.id] = Math.floor(hurt.maxHealth / 2);
    t.crystal.raw = 3;
    t.crystal.biomedical = 2;
    t.crystal.powers.haste = 1;
    t.crystal.equipped[who.id] = ['ward', 'punch'];
    const openIt = () => { press('menu'); for (let i = 0; i < 20 && t.pauseItems[t.ui.at] !== WORDS.PAUSE.save; i++) press('down'); press('attack'); };
    openIt();
    const empty = t.ui;
    press('down');
    press('attack');
    const first = t.ui, stored = localStorage.getItem('throme-slot-1');
    t.crystal.raw = 9;
    press('attack');
    const asked = t.ui;
    press('jump'); // no: keep it
    const kept = localStorage.getItem('throme-slot-1') === stored && t.ui.menu === 'saves' && !t.ui.asking;
    press('attack');
    press('attack');
    const over = t.ui.items[1].data.vials;
    press('jump');
    const closed = { menu: t.ui.menu, mode: t.mode };
    // Storage that will not take it says so, and leaves the slot alone.
    openIt();
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = () => { throw new Error('full'); };
    press('attack');
    Storage.prototype.setItem = real;
    const failed = { note: t.ui.note, data: t.ui.items[0].data };
    sessionStorage.setItem('keepSave', '1');
    t.clearGame(); // as when everyone is lost
    return { chimes, onTitle, idle, empty, first, asked, kept, over, closed, failed, vials: 3 + 2 + 1 + 2, hurt: hurt.id, health: t.player.health[hurt.id], played: t.played };
  });
  await page.reload();
  await page.waitForFunction(() => window.throme && window.throme.mode === 'title', null, { polling: 50 });
  const after = await page.evaluate(() => {
    const t = window.throme, press = (k) => { t.input.pressed[k] = true; t.step(1); };
    const onTitle = t.ui.ids;
    press('attack');
    const list = t.ui;
    press('jump');
    const back = t.ui.menu;
    press('attack');
    press('attack');
    return { onTitle, list, back, mode: t.mode, beat: t.story.index, raw: t.crystal.raw, played: t.played, auto: !!localStorage.getItem('throme-save') };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.onTitle, ['new', 'options'], 'nothing to load yet');
  assert.equal(r.idle, 0, 'the title screen is not time played');
  assert.deepEqual(r.chimes, [false, true], 'a sound for a save and for one saved over, and none for asking or for failing');
  assert.deepEqual([r.empty.saving, r.empty.items.map((i) => i.data)], [true, [null, null, null]]);
  const { data } = r.first.items[1];
  assert.equal(r.first.note, WORDS.SAVES.saved);
  assert.deepEqual([data.vials, data.health[r.hurt], data.place], [r.vials, r.health, 'village']);
  assert.equal(r.first.items[1].place, WORDS.PLACES.village);
  assert.ok(data.played > 0 && data.played <= r.played);
  assert.deepEqual([r.asked.asking, r.kept, r.over], [true, true, r.vials + 6]);
  assert.deepEqual(r.closed, { menu: undefined, mode: 'overworld' });
  assert.deepEqual(r.failed, { note: WORDS.SAVES.failed, data: null });
  assert.deepEqual(after.onTitle, ['load', 'new', 'options'], 'no automatic save to continue');
  assert.deepEqual(after.list.items.map((i) => [i.slot, !!i.data]), [[null, false], [0, false], [1, true], [2, false]]);
  assert.equal(after.list.at, 2, 'the cursor starts on a game that can be loaded');
  assert.equal(after.back, 'title');
  assert.deepEqual([after.mode, after.beat, after.raw, after.auto], ['overworld', 4, 9, true]);
  assert.ok(after.played >= data.played);
});

test('a game saved during the fight with Gan, or after it, comes back with the command post open or the Sodam open', async () => {
  const { page, errors, close } = await open();
  const reload = async () => {
    await page.evaluate(() => sessionStorage.setItem('keepSave', '1'));
    await page.reload();
    await page.waitForFunction(() => window.throme && window.throme.mode === 'title', null, { polling: 50 }); // on a timer: with requestAnimationFrame off the page may draw no frames to poll on
    return page.evaluate(() => { const t = window.throme; t.input.pressed.attack = true; t.step(2); });
  };
  await page.evaluate(() => {
    const t = window.throme;
    t.dev.hooks.jumpTo(18); // reaching the command post: the pages, then the fight
    for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); }
  });
  await reload();
  const during = await page.evaluate(() => {
    const t = window.throme, cm = t.campMap;
    const r = { mode: t.mode, inCamp: t.map === cm, open: !cm.cityFor('command').cleared, height: t.overworld.height };
    cm.parkAt(cm.cityFor('command'));
    t.input.pressed.attack = true;
    t.step(40); // through the fade
    r.fight = t.mode === 'level' && t.level.kind;
    return r;
  });
  await page.evaluate(() => {
    const t = window.throme;
    t.dev.hooks.jumpTo(19); // Gan talking
    for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); }
    t.overworld.parkAt({ x: 20, y: 90 });
    t.save();
  });
  await reload();
  const after = await page.evaluate(() => {
    const t = window.throme;
    return { mode: t.mode, onThrome: t.map === t.overworld, at: t.overworld.vehicleTile(), port: t.overworld.cityFor('port').revealed, camp: t.overworld.cityFor('camp').cleared };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(during, { mode: 'overworld', inCamp: true, open: true, height: 72, fight: 'boss' });
  assert.deepEqual(after, { mode: 'overworld', onThrome: true, at: { x: 20, y: 90 }, port: true, camp: true });
});

test('a gamepad moves, jumps, attacks, aims and names its own buttons, and the keyboard takes over again', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(async () => {
    const { drawnAs, MARK } = await import('./src/buttons.js');
    const { playedBy } = await import('./src/input.js');
    const name = (b) => [...MARK[b]].map(drawnAs).join('');
    const t = window.throme, out = {};
    const pad = { id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02fd)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    let pads = [null, pad];
    navigator.getGamepads = () => pads;
    const button = (i, on) => { pad.buttons[i] = { pressed: on, value: on ? 1 : 0 }; };
    t.enterCity(t.overworld.cityFor('regan'));
    t.player.setCharacter(t.characters.find((c) => c.id === 'atlas'), t.world); // on foot: Jasper hovers
    t.step(30);
    out.before = [playedBy(), name('jump')];
    window.dispatchEvent(new Event('gamepadconnected'));
    button(0, true); t.step(1);
    out.waking = [playedBy(), t.input.jump, name('attack'), name('jump'), name('ability'), name('menu')];
    button(0, false); t.step(1);

    pad.axes = [0.9, 0.2, 0, 0]; t.step(1);
    out.run = [t.input.right, t.input.down];
    const x = t.player.x; t.step(20); out.moved = t.player.x > x;
    pad.axes = [0, -1, 0, 0]; t.step(1);
    out.stickUp = [t.input.up, t.player.onGround]; t.step(4); out.stickUp.push(t.player.onGround);
    pad.axes = [0, 0, 0, 0]; t.step(1);
    out.letGo = [t.input.up, t.input.right];
    button(12, true); t.step(4); out.padUp = t.player.onGround;
    button(12, false); t.step(90);
    button(0, true); t.step(4); out.jump = t.player.onGround;
    button(0, false); t.step(90);

    // The right stick aims without attacking, and holds for a moment after it is let go.
    pad.axes = [0, 0, -1, 0]; t.step(1);
    out.aim = [t.input.aim.x < t.player.x, t.input.attack];
    pad.axes = [0, 0, 0, 0]; t.step(5); out.lingers = !!t.input.aim;
    t.step(40); out.gone = t.input.aim === null;
    // A trigger attacks, and with the stick alone it finds something to aim at.
    pad.buttons[7] = { pressed: false, value: 0.8 }; t.step(1);
    out.trigger = [t.input.attack, !!t.input.aim];
    pad.buttons[7] = { pressed: false, value: 0 }; t.step(1);
    button(6, true); t.step(1); out.ability = t.input.ability; button(6, false); t.step(1);
    button(3, true); t.step(1); out.menu = t.input.menu; button(3, false); t.step(1);
    button(2, true); t.step(1);
    // Unplugged with a button down, nothing is left held.
    pads = []; t.step(1); out.unplugged = t.input.attack;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyH', bubbles: true }));
    out.keys = [playedBy(), name('attack'), name('jump'), name('menu')];
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, {
    before: ['keyboard', 'Z'], waking: ['pad', false, 'X', 'A', 'B', 'START'],
    run: [true, false], moved: true, stickUp: [true, true, true], letGo: [false, false], padUp: false, jump: false,
    aim: [true, false], lingers: true, gone: true, trigger: [true, true], ability: true, menu: true, unplugged: false, keys: ['keyboard', 'X', 'Z', 'ENTER'],
  });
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

// Climb one flight of the tower from floor `i` to the floor above, as
// whoever is on screen: walk at the steps and hop up them. Returns whether
// they ended up standing on the floor above.
const CLIMB = `(t, i) => {
  const TILE = 16, surf = (n) => t.level.height - 2 - n * 6, dir = i % 2 === 0 ? 1 : -1, p = t.player;
  p.x = (i % 2 === 0 ? 15 : 8) * TILE; p.y = (surf(i) - 2) * TILE; p.vx = p.vy = 0;
  t.step(10);
  let hold = 0;
  for (let k = 0; k < 900 && t.mode === 'level'; k++) {
    t.input.right = dir > 0; t.input.left = dir < 0;
    const press = p.onGround && hold <= 0;
    if (press) hold = 18;
    t.input.jumpPressed = press; t.input.jump = hold-- > 0;
    t.step(1);
    if (p.onGround && Math.round(p.y + p.h) === surf(i + 1) * TILE) break;
  }
  t.input.right = t.input.left = t.input.jump = false;
  return p.onGround && Math.round(p.y + p.h) === surf(i + 1) * TILE;
}`;

test('the ancient port leads into the tower, climbed flight by flight up through the gratings to the hatch, and the roof is Walter', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate((climbSource) => {
    const t = window.throme, climb = eval(climbSource);
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    t.dev.hooks.healAll();
    t.dev.hooks.jumpTo(20); // reaching the port
    const pages = tells(WORDS.BEATS.port.pages);
    skip();
    t.step(30);
    const lv = t.level, o = t.overworld;
    const tower = { mode: t.mode, area: lv.name, vertical: !!lv.vertical, pages, cameraY: t.cameraY, floorsUp: lv.pixelHeight - 240 };
    // Nothing on the floors above notices the party on the ground floor.
    t.step(120);
    const above = t.world.beasts.filter((b) => b.y + b.h < lv.pixelHeight - 8 * 16 && b.kind !== 'turret');
    tower.restAbove = above.length > 0 && above.every((b) => b.state === 'idle');
    // Atlas, the worst at jumping, makes every flight.
    t.world.beasts = [];
    t.player.setCharacter(t.characters.find((c) => c.id === 'atlas'), t.world);
    const flights = [0, 1, 2, 3, 4, 5, 6].map((i) => climb(t, i));
    tower.cameraTop = t.cameraY < 40;
    // The hatch at the top is the way out.
    t.player.x = 2 * 16; t.player.y = (t.level.height - 2 - 7 * 6 - 2) * 16; t.step(3);
    for (let i = 0; i < 300 && t.mode === 'level'; i++) t.step(1);
    for (let i = 0; i < 300 && t.mode !== 'story'; i++) t.step(1);
    const walter = { beat: t.story.beat.id, speaker: t.story.beat.speaker, pages: tells(WORDS.BEATS.walter.pages) };
    skip();
    t.step(40);
    walter.roof = { mode: t.mode, kind: t.level.kind, boss: t.world.boss() && t.world.boss().kind };
    // Back on the map (a party lost on the roof), the port is straight back onto the roof.
    t.enterCity(o.cityFor('port'));
    t.step(40);
    walter.again = { mode: t.mode, kind: t.level.kind, port: o.cityFor('port').cleared };
    return { tower, flights, walter };
  }, CLIMB);
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.tower, { mode: 'level', area: WORDS.PLACES.tower, vertical: true, pages: true, cameraY: r.tower.floorsUp, floorsUp: r.tower.floorsUp, restAbove: true, cameraTop: true });
  assert.deepEqual(r.flights, [true, true, true, true, true, true, true], 'Atlas could not climb every flight');
  assert.deepEqual(r.walter, { beat: 'walter', speaker: 'red', pages: true, roof: { mode: 'level', kind: 'walter', boss: 'walter' }, again: { mode: 'level', kind: 'walter', port: false } });
});

test("Walter's field lets only part of a hit through until he attacks; he steals blood along a thread a crate cuts, switches crystal off with his ring, and laughs when someone falls", async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, TILE = 16;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    t.dev.hooks.fillRoster();
    t.dev.hooks.healAll();
    t.dev.hooks.jumpTo(21);
    skip();
    t.step(40);
    const w = t.world, p = t.player, walter = w.boss(), floor = t.level.roofY;
    const hold = () => { walter.state = 'stalk'; walter.think = 9999; walter.staffCool = 9999; walter.vx = 0; };
    const put = (b, tx) => { b.x = tx * TILE + 3; b.y = floor - b.h; b.vx = b.vy = 0; };
    p.setCharacter(t.characters.find((c) => c.id === 'michael'), w);
    // His field lets only part of a hit through, of any kind, from any side, until he attacks.
    put(walter, 10); hold(); put(p, 7); t.step(2);
    const hp = walter.hp;
    const blow = w.damageHunter(walter, 10, false, null);
    const shot = w.damageHunter(walter, 10, false, 'pellet');
    walter.state = 'windup'; walter.timer = 9999;
    const open = w.damageHunter(walter, 10, false, null);
    hold();
    const blows = { reduced: blow > 0 && blow < open && shot === blow, full: open === 9, hurt: walter.hp < hp };
    // The thread: in the open it steals blood and heals him; behind a crate it cannot reach.
    t.dev.hooks.healAll();
    put(walter, 11); hold(); put(p, 7); t.step(3);
    const reaches = w.walterReaches(walter, p);
    walter.hp = 100;
    const before = p.hp;
    walter.state = 'tell'; walter.timer = 1;
    let drained = false;
    for (let i = 0; i < 80; i++) { t.step(1); if (walter.state === 'drain') drained = true; }
    const thread = { open: reaches, drained, bled: p.hp < before, healed: walter.hp > 100 };
    hold(); put(p, 4); t.step(3);
    thread.crate = w.walterReaches(walter, p);
    // His ring: whoever it reaches has their crystal switched off for a while.
    t.dev.hooks.healAll();
    t.assign('michael', 'haste');
    put(p, 7); hold(); t.step(2);
    const wore = p.wears('haste');
    walter.state = 'pulse'; walter.timer = 1;
    for (let i = 0; i < 60 && !p.nulled; i++) t.step(1);
    const ring = { wore, nulled: p.nulled, wears: p.wears('haste'), said: p.suppressedFor > 0 };
    for (let i = 0; i < 600; i++) { hold(); t.step(1); }
    ring.back = p.wears('haste');
    // Driven to the edge of the roof by his fire, there is always one last tile to stand on.
    t.dev.hooks.healAll();
    const edge = t.level.roofEdge;
    put(walter, 14); hold();
    p.x = edge.x1 - TILE + 3; p.y = floor - p.h; p.vx = p.vy = 0;
    t.step(2);
    const before2 = p.hp;
    w.walterCallsFire(walter, p);
    for (let i = 0; i < 400; i++) { hold(); t.step(1); }
    const lastTile = { safe: p.hp === before2, standing: p.onGround && !p.dead, column: Math.round(w.flames.length ? w.flames[0].x : -1) };
    // And off the edge is a long way down, as with any pit.
    t.input.right = true; t.step(120); t.input.right = false;
    lastTile.fell = t.menu.open;
    t.input.pressed = { attack: true }; t.step(2); t.step(40);
    // Someone falls: he stops to laugh, and goes on laughing for a while once the next is in.
    p.damage(99);
    afterDeath();
    const fell = { menu: t.menu.open, laughing: walter.state === 'laugh' };
    t.input.pressed = { attack: true }; t.step(2);
    put(p, 14); // off the last tile: his ring knocks whoever stands there over the edge
    t.step(60);
    fell.still = walter.state === 'laugh';
    t.step(300);
    fell.over = walter.state !== 'laugh';
    return { blows, thread, ring, lastTile, fell };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.blows, { reduced: true, full: true, hurt: true });
  assert.deepEqual(r.thread, { open: true, drained: true, bled: true, healed: true, crate: false });
  assert.deepEqual(r.ring, { wore: true, nulled: true, wears: false, said: true, back: true });
  assert.deepEqual(r.lastTile, { safe: true, standing: true, column: -1, fell: true });
  assert.deepEqual(r.fell, { menu: true, laughing: true, still: true, over: true });
});

test('Walter breaks away from whoever strikes him again and again up close, past them at the edge, and not for one blow or from far off', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player;
    t.dev.hooks.jumpTo(21);
    for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); }
    t.step(30);
    const w = t.world, b = w.boss(), s = w.roofSpan(), floor = t.level.roofY;
    // He lies spent at `x` with the party `gap` to his right, and is struck `blows` times.
    const strike = (x, gap, blows) => {
      Object.assign(b, { x, y: floor - b.h, vx: 0, vy: 0, state: 'spent', timer: 200, aloft: false, again: false, breaking: null, sore: 0, hp: 160, staffCool: 0 });
      Object.assign(p, { x: x + gap, y: floor - p.h, vx: 0, vy: 0, invulnerable: 1e6 });
      t.step(1);
      for (let i = 0; i < blows; i++) { w.damageHunter(b, 10, false, 'melee'); t.step(5); }
      const from = b.x, up = b.state !== 'spent';
      t.step(40);
      return [up, Math.sign(Math.round((b.x - from) / 10))];
    };
    const mid = (s.x0 + s.x1) / 2 - 60;
    return { one: strike(mid, 20, 1), three: strike(mid, 20, 3), far: strike(mid, 100, 3), edge: strike(s.x0 + 20, 20, 3) };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, { one: [false, 0], three: [true, -1], far: [false, 0], edge: [true, 1] });
});

test('the blow that would kill Walter stops everything, his own flashfire burns him away, and the ships land round the port and are still there after a reload', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    t.dev.hooks.jumpTo(21);
    skip();
    t.step(40);
    const walter = t.world.boss();
    const p = t.player, x = p.x;
    t.world.damageHunter(walter, 9999, true, 'pellet'); // a shot: a blow from in front, he would turn aside
    t.step(1);
    const end = { finale: !!t.world.finale, alive: t.world.beasts.includes(walter), boss: !!t.world.boss() };
    t.input.right = true; t.step(30); t.input.right = false;
    end.frozen = p.x === x;
    for (let i = 0; i < 2000 && t.mode === 'level'; i++) t.step(1);
    end.beat = t.story.beat.id;
    end.echo = tells(WORDS.BEATS.ships.pages);
    skip();
    const o = t.overworld;
    const ships = { mode: t.mode, landing: o.watching, port: o.cityFor('port').cleared };
    // They start down one after another, at uneven gaps, several on the way down at once.
    const starts = o.raid.ships.map((s) => s.start), gaps = starts.slice(1).map((v, i) => v - starts[i]);
    ships.staggered = gaps.every((g) => g > 0) && new Set(gaps).size > 1;
    // Counterclockwise round the pad, and the view sweeping round after them sees each one touch down.
    const door = o.cityFor('port'), mid = { x: door.x + 0.5, y: door.y - 1.5 }, angle = (s) => Math.atan2(s.y - mid.y, s.x - mid.x);
    const turns = o.raid.ships.slice(1).map((s, i) => { let d = angle(s) - angle(o.raid.ships[i]); while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; });
    ships.counterclockwise = turns.every((d) => d < 0);
    let most = 0, ticks = 0, seen = 0, lurch = 0, prev = o.camera(256, 240);
    const was = o.raid.ships.map((s) => s.landed);
    for (; ticks < 3000 && o.watching; ticks++) {
      t.step(1);
      most = Math.max(most, o.raid.ships.filter((s) => s.t > 0 && !s.landed).length);
      const c = o.camera(256, 240);
      lurch = Math.max(lurch, Math.hypot(c.x - prev.x, c.y - prev.y));
      prev = c;
      o.raid.ships.forEach((s, i) => {
        if (!s.landed || was[i]) return;
        was[i] = true;
        const sx = s.x * 16 - c.x, sy = s.y * 16 - c.y;
        if (sx > 0 && sx < 240 && sy > 0 && sy < 224) seen++;
      });
    }
    ships.seenLanding = seen;
    ships.smooth = lurch < 8;
    ships.overlap = most >= 2;
    ships.quick = ticks < 600;
    // Each beside a launch tower, on the port's concrete, which the sandworm cannot come up through.
    ships.byTowers = o.raid.ships.every((s) => [-1, 1].some((d) => o.get(s.x + d, s.y) === 24));
    ships.wormproof = !o.burrows(o.raid.ships[0].x, o.raid.ships[0].y + 1) && o.burrows(31, door.y - 20);
    // A gap in the concrete is no room for the worm to come up in: it needs sand all round.
    const holes = [];
    for (let y = door.y - 9; y <= door.y + 5; y++) for (let x = 18; x <= 44; x++) if (o.burrows(x, y)) holes.push([x, y]);
    ships.noRoomInGaps = holes.length > 0 && holes.every(([x, y]) => !o.roomFor(x, y) || x === 18 || x === 44 || y === door.y - 9 || y === door.y + 5);
    ships.landed = o.raid.ships.filter((s) => s.landed).length;
    ships.buggies = o.raid.buggies.length;
    t.step(2);
    skip(); // Thomas is coming
    for (let i = 0; i < 2000 && t.mode !== 'story'; i++) t.step(1);
    skip(); // what he has to say
    t.leaveHub();
    t.step(200);
    ships.hunting = o.raid.buggies.length > 0; // and then their buggies come out after the Orion
    sessionStorage.setItem('keepSave', '1');
    return { end, ships };
  });
  await page.reload();
  await page.waitForFunction(() => window.throme && window.throme.mode === 'title', null, { polling: 50 }); // on a timer: with requestAnimationFrame off the page may draw no frames to poll on
  const loaded = await page.evaluate(() => {
    const t = window.throme;
    t.input.pressed.attack = true; // CONTINUE
    t.step(30);
    const o = t.overworld;
    return { mode: t.mode, landed: o.raid ? o.raid.ships.filter((s) => s.landed).length : 0, watching: o.watching };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.end, { finale: true, alive: true, boss: false, frozen: true, beat: 'ships', echo: true });
  assert.deepEqual(r.ships, { mode: 'overworld', landing: true, port: true, staggered: true, counterclockwise: true, seenLanding: 5, smooth: true, overlap: true, quick: true, byTowers: true, wormproof: true, noRoomInGaps: true, landed: 5, buggies: 0, hunting: true });
  assert.deepEqual(loaded, { mode: 'overworld', landed: 5, watching: false });
});

test('losing the whole party on the roof: Walter laughs on while the screen fades, and then the party is lost as anywhere else', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    t.dev.hooks.fillRoster(); // others wait at the Village
    t.dev.hooks.jumpTo(21);
    skip();
    t.step(40);
    const out = t.party.length;
    for (let n = 0; n < out - 1; n++) { t.player.damage(99); afterDeath(); t.input.pressed = { attack: true }; t.step(2); t.step(40); }
    t.player.damage(99);
    afterDeath();
    const wipe = { wiping: t.wiping, mode: t.mode, laughing: t.world.boss().state === 'laugh' };
    t.step(200);
    wipe.stillWiping = t.wiping;
    for (let i = 0; i < 600 && t.wiping; i++) t.step(1);
    wipe.after = t.mode;
    return wipe;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, { wiping: true, mode: 'level', laughing: true, stillWiping: true, after: 'village' });
});

test('the rats of the metro come out of the trains one by one, or all at once past the middle of a car, bite together, and run when one dies', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(async () => {
    const t = window.throme, { AREAS, T } = await import('/src/level.js');
    const plan = AREAS.subway(), windows = plan.beastSpots.every((s) => s.kind === 'rat' && s.inside && [T.CAR_BROKEN_A, T.CAR_BROKEN_B].includes(plan.get(plan.bg, s.x >> 4, (s.y - 1) >> 4)));
    t.dev.hooks.jumpTo(2);
    for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); }
    t.enterCity(t.overworld.cityFor('saigon'));
    t.step(40);
    t.player.setCharacter(t.characters.find((c) => c.id === 'atlas'), t.world);
    t.player.x = (t.level.drop.x0 + t.level.drop.x1) / 2; t.player.y = t.level.pixelHeight - t.player.h - 2;
    for (let i = 0; i < 60 && t.level.backdrop !== 'subway'; i++) t.step(1);
    t.step(60);
    const w = t.world, p = t.player, rats = () => w.beasts.filter((b) => b.kind === 'rat'), out = () => rats().filter((b) => !b.inside);
    const hidden = out().length === 0 && w.targets().length === 0; // nothing to see or shoot at yet
    const biting = (b) => b.state === 'tell' || b.state === 'charge';
    let atOnce = 0, unwarned = 0, bites = 0, before = new Map(), came = [];
    const watch = (ticks) => {
      came = [];
      for (let i = 0; i < ticks; i++) {
        const hp = p.hp, seen = new Set(out());
        t.step(1);
        for (const b of out()) { if (!seen.has(b)) came.push(i); if (b.state === 'charge' && before.get(b) !== 'charge' && before.get(b) !== 'tell') unwarned++; }
        before = new Map(rats().map((b) => [b, b.state]));
        atOnce = Math.max(atOnce, out().filter(biting).length);
        if (p.hp < hp) { bites++; p.health.atlas = p.character.maxHealth; }
      }
    };
    const first = rats()[0], next = rats().find((b) => b.pack !== first.pack);
    // Short of the middle of the first car, one by one.
    p.x = first.middle - 40;
    watch(300);
    const apart = came.length > 1 && came.every((at, i) => !i || at - came[i - 1] > 20);
    // Past the middle of the second, all that are in it, at once.
    p.x = next.middle;
    watch(3);
    const rush = came.length > 1 && came.every((at) => at === came[0]) && !rats().some((b) => b.inside && b.pack === next.pack);
    watch(400);
    // One dies: the others make off, wait, and come again.
    const far = () => Math.min(...out().map((b) => Math.abs(b.x - p.x)));
    p.invulnerable = 1e6;
    for (let i = 0; i < 300 && !out().some((b) => b.state === 'charge'); i++) t.step(1);
    w.damageHunter(out().find(biting), 99, true);
    t.step(1);
    const left = out().length, fled = out().every((b) => b.state === 'flee'), from = far();
    t.step(44);
    const gone = far();
    let calm = 0;
    while (calm < 600 && !out().some(biting)) { t.step(1); calm++; }
    return { windows, hidden, together: atOnce > 1, unwarned, bitten: bites > 0, apart, rush, left: left > 0, fled, away: gone > from, calm: calm > 30 && calm < 600 };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, { windows: true, hidden: true, together: true, unwarned: 0, bitten: true, apart: true, rush: true, left: true, fled: true, away: true, calm: true });
});

test('the trains in the metro: up a ladder at the end, along the roof, down through it, and the rats come up and go down after the party', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, TILE = 16, ROOF = 9 * TILE;
    t.dev.hooks.jumpTo(2);
    for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); }
    t.enterCity(t.overworld.cityFor('saigon'));
    t.step(40);
    const as = (id) => t.player.setCharacter(t.characters.find((c) => c.id === id), t.world);
    as('atlas'); // whoever jumps lowest
    t.player.x = (t.level.drop.x0 + t.level.drop.x1) / 2; t.player.y = t.level.pixelHeight - t.player.h - 2;
    for (let i = 0; i < 60 && t.level.backdrop !== 'subway'; i++) t.step(1);
    t.step(60);
    const w = t.world, p = t.player, feet = () => p.y + p.h, first = w.beasts[0];
    w.beasts = [];
    const jump = () => { t.input.jump = t.input.jumpPressed = true; t.step(30); t.input.jump = false; t.step(15); };
    // Every car has a way up at both ends.
    const ends = [];
    for (let x = 1; x < t.level.width - 1; x++) if (t.level.oneWayAt(x, 9) && (!t.level.oneWayAt(x - 1, 9) || !t.level.oneWayAt(x + 1, 9))) ends.push(x);
    const climbs = ends.map((x) => {
      p.x = x * TILE + (t.level.oneWayAt(x - 1, 9) ? 5 : 1); p.y = 13 * TILE - p.h; p.vx = p.vy = 0;
      t.step(2);
      for (let i = 0; i < 5 && feet() > ROOF; i++) jump();
      return feet() === ROOF && p.onGround;
    });
    // Down and jump goes through.
    p.x = first.middle; p.y = ROOF - p.h; p.vy = 0;
    t.step(5);
    const stood = feet() === ROOF;
    t.input.down = t.input.jumpPressed = true; t.step(2); t.input.down = false; t.step(60);
    const fell = feet() === 13 * TILE;
    // A rat on the track goes up after them, and down again.
    p.invulnerable = 1e6;
    const rat = (x, y) => { w.beasts = []; w.addBeast('rat', x, y); w.beasts[0].state = 'prowl'; return w.beasts[0]; };
    const b = rat(p.x + 50, 13 * TILE);
    t.step(5);
    p.y = ROOF - p.h;
    let up = 0;
    while (up < 600 && !(b.onGround && b.y + b.h === ROOF)) { t.step(1); up++; }
    p.y = 13 * TILE - p.h; t.step(120);
    const down = b.y + b.h === 13 * TILE;
    // And they reach Jasper on his plate, well over their heads.
    as('jasper');
    p.x = first.middle; p.y = ROOF + 4; t.step(60);
    const flying = p.mode === 'hover';
    p.y = ROOF - 34 - p.h;
    const c = rat(p.x + 40, 13 * TILE), full = p.hp;
    p.invulnerable = 0;
    let caught = false;
    for (let i = 0; i < 900 && !caught; i++) { t.input.up = p.y + p.h > ROOF - 30; t.step(1); caught = p.hp < full; }
    return { ends: ends.length > 2 && ends.length % 2 === 0, climbs: climbs.every(Boolean), stood, fell, rest: up > 100, up: up < 600, down, flying, caught, rat: c.hp > 0 };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, { ends: true, climbs: true, stood: true, fell: true, rest: true, up: true, down: true, flying: true, caught: true, rat: true });
});

test('nothing that flies starts inside a wall, in any area', () => {
  const stuck = [];
  for (const [id, build] of Object.entries(AREAS)) {
    const lv = build();
    for (const s of lv.beastSpots) {
      if ((s.kind === 'drone' || s.kind === 'insect') && lv.rectHitsSolid(s.x, s.y, 8, 8)) stuck.push(`${id}: ${s.kind} at ${s.x},${s.y}`);
    }
  }
  assert.deepEqual(stuck, []);
});

test('in the tower, down and jump drops through a grating, and a floor\'s machines wait until the party is on that floor', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, TILE = 16;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    t.dev.hooks.healAll();
    t.dev.hooks.jumpTo(20);
    skip();
    t.step(30);
    const lv = t.level, p = t.player, surf = (n) => lv.height - 2 - n * 6;
    p.setCharacter(t.characters.find((c) => c.id === 'atlas'), t.world);
    // On the top step of the first flight, a step short of floor 1: its machines are still waiting.
    const floor1 = t.world.beasts.filter((b) => b.floor === 1 && b.kind !== 'turret');
    p.x = 22 * TILE + 3; p.y = (surf(0) - 5) * TILE - p.h; p.vx = p.vy = 0;
    t.step(60);
    const waiting = floor1.length > 0 && floor1.every((b) => b.state === 'idle');
    // Up on floor 1, they come.
    p.x = 14 * TILE + 3; p.y = surf(1) * TILE - p.h - 1; p.vx = p.vy = 0;
    t.step(30);
    const woke = floor1.some((b) => b.state !== 'idle');
    // Up on the grating, at the head of the flight.
    t.world.beasts = [];
    p.x = 21 * TILE + 3; p.y = surf(1) * TILE - p.h - 1; p.vx = p.vy = 0;
    t.step(30);
    const onIt = Math.round(p.y + p.h) === surf(1) * TILE && p.onGround;
    // Jump alone jumps, and comes down on the grating again.
    t.input.jumpPressed = true; t.input.jump = true; t.step(1); t.input.jumpPressed = false;
    t.step(8); t.input.jump = false;
    const jumped = p.y + p.h < surf(1) * TILE - 4;
    t.step(60);
    const backOn = Math.round(p.y + p.h) === surf(1) * TILE;
    // Down and jump goes through it, onto the steps below.
    t.input.down = true; t.input.jumpPressed = true; t.input.jump = true; t.step(1);
    t.input.jumpPressed = false; t.input.jump = false;
    t.step(60);
    t.input.down = false;
    const dropped = p.onGround && p.y + p.h > surf(1) * TILE + 8;
    return { waiting, onIt, woke, jumped, backOn, dropped };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, { waiting: true, onIt: true, woke: true, jumped: true, backOn: true, dropped: true });
});

// Past Walter: the ships at the port. Skips story pages, as the tests above do.
const SHIPS = `(t) => {
  const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
  t.dev.hooks.jumpTo(22);
  skip();
  for (let i = 0; i < 1500 && t.overworld.watching; i++) t.step(1); // the landings
  for (let i = 0; i < 5 && t.mode !== 'story'; i++) t.step(1);
  skip(); // then Thomas, on his way
  for (let i = 0; i < 2000 && t.mode !== 'story'; i++) t.step(1);
  skip(); // what he has to say, and into the port's hub
  t.leaveHub();
  t.step(1);
  return skip;
}`;

test('the ships at the port hunt the Orion with buggies that spread out, and one that catches it is a fight with no way out; another comes five seconds after', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(`(() => {
    const t = window.throme, o = t.overworld;
    (${SHIPS})(t);
    const start = { goal: t.story.beat.at, hunting: o.hunting, standing: o.standing().length };
    o.wormRest = 1e9; // no worms: this is about the buggies
    // Out on the pad, the buggies come out after it (and cannot catch it yet).
    o.parkAt({ x: 31, y: o.cityFor('port').y - 9 }); // the pad's north edge
    o.vehicle.invulnerable = 1e6;
    t.step(200);
    const parts = new Set(o.raid.buggies.map((b) => b.part));
    // Heading east, each makes for a different place.
    o.vehicle.dir = 1;
    const at = o.vehicleTile();
    const goals = o.raid.buggies.map((b) => { const g = o.huntGoal({ ...b, x: 0, y: 0 }, at); return g.x + ',' + g.y; });
    const hunt = { out: o.raid.buggies.length, parts: parts.size, goals: new Set(goals).size };
    // Far off, they go home.
    o.parkAt({ x: 24, y: 60 });
    t.step(1200);
    hunt.home = o.raid.buggies.length;
    hunt.mode = t.mode;
    // Caught: a fight, and no way out of it at either end.
    o.parkAt({ x: 31, y: o.cityFor('port').y - 9 }); // the pad's north edge
    t.step(150);
    o.vehicle.invulnerable = 0;
    for (let i = 0; i < 1500 && t.mode === 'overworld'; i++) t.step(1);
    const caught = t.mode;
    t.step(30);
    const b = t.raidBuggy;
    const fight = { caught, mode: t.mode, kind: t.level.kind, near: t.level.exitLeftX, far: t.level.exitX, backdrop: t.level.backdrop };
    t.player.x = 4; t.input.left = true; t.step(120); t.input.left = false;
    fight.stillIn = t.mode === 'level';
    for (const x of t.world.beasts) if (x.kind === 'buggy') x.hp = 0;
    t.player.invulnerable = 1e6; t.step(5);
    fight.soldiersLeft = t.mode === 'level' && t.world.left('soldier') > 0; // the bike alone is not enough
    for (const x of t.world.beasts) if (x.kind === 'soldier') x.hp = 0;
    for (let i = 0; i < 400 && t.mode !== 'overworld'; i++) t.step(1);
    fight.back = t.mode;
    fight.gone = !o.raid.buggies.includes(b);
    const ship = o.raid.ships[b.id];
    fight.wait = ship.wait;
    // A worm coming up under a buggy out on the sand takes it, and its ship sends another before long.
    o.vehicle.invulnerable = 1e6;
    t.step(400);
    const prey = o.raid.buggies[0];
    prey.x = 31 * 16 + 8; prey.y = 128 * 16 + 8;
    o.worm = { x: prey.x, y: prey.y, t: 100, rise: 100, axis: 0, run: 1 };
    t.step(1);
    const eaten = { gone: !o.raid.buggies.includes(prey), wait: o.raid.ships[prey.id].wait > 290, notice: t.notice };
    return { start, hunt, fight, eaten };
  })()`);
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.start, { goal: 'ship', hunting: true, standing: 5 });
  assert.ok(r.hunt.out >= 3 && r.hunt.parts >= 3 && r.hunt.goals >= 3, JSON.stringify(r.hunt));
  assert.equal(r.hunt.home, 0, JSON.stringify(r.hunt));
  assert.deepEqual(r.eaten, { gone: true, wait: true, notice: WORDS.MAP.buggyEaten });
  assert.deepEqual(r.fight, { caught: 'level', mode: 'level', kind: 'raid', near: null, far: Infinity, backdrop: 'burning', stillIn: true, soldiersLeft: true, back: 'overworld', gone: true, wait: 300 });
});

test('Thomas clips a launch tower at the port and skids into the control tower: he joins, the port is the hub, and the bikes come out on leaving it; it is saved', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, o = t.overworld;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    const { spare } = o.spec.raid;
    t.dev.hooks.jumpTo(22);
    skip();
    for (let i = 0; i < 1500 && o.watching; i++) t.step(1); // the landings
    for (let i = 0; i < 5 && t.mode !== 'story'; i++) t.step(1);
    const standing = o.solidAt(spare.x, spare.y);
    skip();
    // Along the grid all the way: never two ways at once, and never faster than he goes.
    const sc = o.scene;
    let was = { ...sc.at }, square = true, fast = 0, order = [];
    for (let i = 0; i < 2000 && o.scene; i++) {
      t.step(1);
      const dx = Math.abs(sc.at.x - was.x), dy = Math.abs(sc.at.y - was.y), mid = (v) => Math.abs(v / 16 % 1 - 0.5) < 0.001;
      if (dx > 0.001 && dy > 0.001 && !(mid(was.x) || mid(was.y) || mid(sc.at.x) || mid(sc.at.y))) square = false;
      if (!mid(sc.at.x) && !mid(sc.at.y)) square = false; // always on a row or a column
      fast = Math.max(fast, dx + dy);
      was = { ...sc.at };
      for (const k of ['hit', 'stopped', 'fallen']) if (sc[k] && !order.includes(k)) order.push(k);
      if (o.worm && !order.includes('worm')) order.push('worm');
    }
    const port = o.cityFor('port'), wreck = o.props[0];
    const crash = { standing, square, fast: fast < 2, order, down: !o.solidAt(spare.x, spare.y), beside: Math.abs(wreck.x - port.x) + Math.abs(wreck.y - port.y), solid: o.solidAt(wreck.x, wreck.y), worm: o.worm, ships: o.standing().length };
    crash.mode = t.mode;
    const before = t.party.length;
    skip();
    const hub = { mode: t.mode, labels: t.hubMenu.map((m) => m.label), joined: t.party.some((c) => c.id === 'thomas'), grew: t.party.length - before, other: t.otherSquad, bikes: o.raid.buggies.length };
    // The roster, and anybody can be healed, in the party or not.
    t.player.health.jasper = 1; t.crystal.biomedical = 3;
    hub.healable = t.healable.length === t.recruited.size;
    t.step(300);
    hub.waits = o.raid.buggies.length; // nothing comes out while the party is in there
    t.leaveHub();
    o.vehicle.invulnerable = 1e6;
    t.step(120);
    hub.chased = o.raid.buggies.length;
    hub.village = [o.cityFor('village').hub, o.cityFor('port').hub];
    // Nobody is left at the Village.
    o.parkAt(o.cityFor('village'));
    t.input.pressed.attack = true; t.step(2);
    hub.empty = t.mode;
    o.parkAt({ x: port.x, y: port.y });
    t.save();
    sessionStorage.setItem('keepSave', '1');
    return { crash, hub };
  });
  await page.reload();
  await page.waitForFunction(() => window.throme && window.throme.mode === 'title', null, { polling: 50 });
  const loaded = await page.evaluate(() => {
    const t = window.throme, o = t.overworld;
    t.input.pressed.attack = true; t.step(30);
    const { spare } = o.spec.raid, port = o.cityFor('port');
    const back = { mode: t.mode, came: t.helpCame, tower: o.solidAt(spare.x, spare.y), wreck: o.solidAt(o.props[0].x, o.props[0].y), hub: port.hub, thomas: t.party.some((c) => c.id === 'thomas') };
    // A party lost: the next goes out from the port, not the Village.
    t.dev.hooks.fillRoster();
    o.parkAt({ x: 24, y: 100 });
    t.partyLost();
    const at = o.vehicleTile();
    return { ...back, lost: { mode: t.mode, atPort: at.x === port.x && at.y === port.y } };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.crash, { standing: true, square: true, fast: true, order: ['hit', 'stopped', 'fallen', 'worm'], down: true, beside: 1, solid: true, worm: null, ships: 5, mode: 'story' });
  assert.deepEqual(r.hub, { mode: 'village', labels: ['roster', 'identify', 'assign', 'heal', 'leave'].map((k) => WORDS.VILLAGE[k]), joined: true, grew: 1, other: null, bikes: 0, healable: true, waits: 0, chased: 5, village: [false, true], empty: 'overworld' });
  assert.deepEqual(loaded, { mode: 'overworld', came: true, tower: false, wreck: true, hub: true, thomas: true, lost: { mode: 'village', atPort: true } });
});

test('a launch tower falls once both its beams are down and a worm takes its ship; the last ship is rammed, fought through to the bridge, and lifts off', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(`(() => {
    const t = window.throme, o = t.overworld;
    const skip = (${SHIPS})(t);
    o.wormRest = 1e9;
    const ships = o.raid.ships;
    // Driving into a launch tower is the fight at its foot.
    const s0 = ships[0];
    o.parkAt({ x: s0.tower.x, y: s0.tower.y - 1 });
    o.vehicle.invulnerable = 1e6;
    t.input.down = true; t.step(2); t.input.down = false;
    for (let i = 0; i < 60 && t.mode !== 'level'; i++) t.step(1);
    const tower = { mode: t.mode, kind: t.level.kind, beams: t.world.left('beam'), boss: t.world.boss() && t.world.boss().kind, near: t.level.exitLeftX };
    // Soldiers keep coming from the left.
    for (const b of t.world.beasts) if (b.kind === 'soldier') b.hp = 0;
    t.player.x = 30 * 16; t.player.invulnerable = 1e6;
    t.step(700);
    tower.streamed = t.world.beasts.filter((b) => b.kind === 'soldier').length;
    tower.stillUp = t.mode === 'level';
    for (const b of t.world.beasts) if (b.kind === 'beam') b.hp = 0;
    t.step(2);
    tower.clear = t.mode;
    for (let i = 0; i < 400 && t.mode !== 'overworld'; i++) t.step(1);
    const topple = { scene: o.scene && o.scene.kind, watching: o.watching };
    for (let i = 0; i < 1500 && o.scene; i++) t.step(1);
    topple.gone = s0.gone;
    topple.tile = o.get(s0.x, s0.y);
    topple.tower = o.get(s0.tower.x, s0.tower.y);
    topple.standing = o.standing().length;
    topple.mode = t.mode;
    // Three more the quick way.
    for (const i of [1, 2, 3]) {
      t.enterPort(i);
      for (const b of t.world.beasts) if (b.kind === 'beam') b.hp = 0;
      for (let k = 0; k < 2500 && (t.mode !== 'overworld' || o.scene); k++) t.step(1);
    }
    topple.after = o.standing().length;
    // The last: across the pad to the foot of the ship.
    const last = ships[4];
    t.enterPort(4);
    t.step(5);
    const approach = { kind: t.level.kind, guns: t.world.left('turret'), walls: t.level.walls.length };
    for (let i = 0; i < 2000 && t.mode === 'level'; i++) { t.input.right = true; t.input.up = i % 50 < 25; t.player.invulnerable = 99; t.step(1); } // up, over the crates
    t.input.up = false;
    t.input.right = false;
    approach.clear = t.mode;
    for (let i = 0; i < 400 && t.mode !== 'overworld'; i++) t.step(1);
    const ram = { scene: o.scene && o.scene.kind };
    for (let i = 0; i < 1500 && t.mode === 'overworld'; i++) t.step(1);
    for (let i = 0; i < 60 && t.mode !== 'level'; i++) t.step(1);
    t.step(30); // the fade in
    ram.rammed = last.rammed;
    ram.inside = t.level.kind;
    // Inside: a laser wall stops whoever walks into it, and lets shots through to its node.
    const lv = t.level, w0 = lv.walls[0];
    const inside = { laser: w0.laser, on: w0.on, ceiling: lv.lowCeiling };
    t.player.invulnerable = 0;
    for (const b of t.world.beasts) if (b.kind !== 'node') b.hp = 0;
    const hp = t.player.hp;
    t.player.x = w0.x0 * 16 - t.player.w; // up against it
    t.step(3);
    inside.burnt = t.player.hp < hp;
    inside.shotsPass = !lv.solidAt(w0.x0, 10, true) && lv.solidAt(w0.x0, 10);
    for (const b of t.world.beasts) if (b.kind === 'node') b.hp = 0;
    t.step(2);
    inside.off = lv.walls.every((w) => !w.on);
    // On to the bridge.
    t.player.invulnerable = 1e6;
    t.player.x = lv.exitX - 30;
    t.input.right = true; t.step(40); t.input.right = false;
    for (let i = 0; i < 400 && t.mode !== 'story'; i++) t.step(1);
    const bridge = { beat: t.story.beat.id };
    skip();
    bridge.mode = t.mode;
    bridge.goal = t.story.beat.at;
    sessionStorage.setItem('keepSave', '1');
    return { tower, topple, approach, ram, inside, bridge, shipTile: o.get(last.x, last.y) };
  })()`);
  await page.reload();
  await page.waitForFunction(() => window.throme && window.throme.mode === 'title');
  const loaded = await page.evaluate(() => {
    const t = window.throme;
    t.input.pressed.attack = true; t.step(5);
    const o = t.overworld, ships = o.raid ? o.raid.ships : [];
    // A game left on the bridge picks up with the ship lifting off, and then it is gone from the pad.
    const at = { gone: ships.filter((s) => s.gone).length, beat: t.story.beat.id, mode: t.mode };
    const nav = t.level.panels.at(-1).x; // whoever takes it up stops a tile short of the console
    for (let i = 0; i < 260; i++) t.step(1);
    at.short = (nav - t.level.npcs.at(-1).x) / 16;
    for (let i = 0; i < 1500 && t.mode !== 'voyage'; i++) t.step(1);
    return { ...at, flown: ships.filter((s) => s.flown).length, pad: o.get(ships[4].x, ships[4].y), next: t.story.beat.id, cutscene: t.voyage.kind };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.tower, { mode: 'level', kind: 'launch', beams: 2, boss: 'beam', near: null, streamed: r.tower.streamed, stillUp: true, clear: 'clear' });
  assert.ok(r.tower.streamed >= 2, `no soldiers came in: ${r.tower.streamed}`);
  assert.deepEqual(r.topple, { scene: 'topple', watching: true, gone: true, tile: 2, tower: 6, standing: 4, mode: 'overworld', after: 1 });
  assert.deepEqual(r.approach, { kind: 'approach', guns: 2, walls: 0, clear: 'clear' });
  assert.deepEqual(r.ram, { scene: 'ram', rammed: true, inside: 'ship' });
  assert.deepEqual(r.inside, { laser: true, on: true, ceiling: true, burnt: true, shotsPass: true, off: true });
  assert.deepEqual(r.bridge, { beat: 'bridge', mode: 'liftoff', goal: 'liftoff' });
  assert.deepEqual(loaded, { gone: 4, beat: 'bridge', mode: 'liftoff', flown: 1, pad: loaded.pad, next: 'voyage', cutscene: 'surface', short: 1 });
  assert.notEqual(loaded.pad, r.shipTile, 'the ship is still on the pad');
});

test('on the captured bridge Jasper answers Thomas only if he is alive, and somebody other than Thomas finds the way on in the journal', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, out = {};
    const byId = (id) => t.characters.find((c) => c.id === id);
    t.dev.hooks.fillRoster();
    const words = (on, dead) => {
      t.dev.hooks.healAll();
      for (const id of dead) t.fallen.add(byId(id));
      t.player.setCharacter(byId(on), t.world);
      t.dev.hooks.jumpTo(23);
      const { jasper, after } = WORDS.BEATS.bridge.pages;
      return { jasper: tells(jasper), finds: Object.keys(WORDS.NAMES).find((id) => tells(after, { name: WORDS.NAMES[id] })) };
    };
    out.jasper = words('jasper', []);
    out.without = words('atlas', ['jasper']);
    out.thomas = words('thomas', ['jasper']);
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.jasper, { jasper: true, finds: 'jasper' });
  assert.deepEqual(r.without, { jasper: false, finds: 'atlas' });
  assert.equal(r.thomas.jasper, false);
  assert.ok(r.thomas.finds && !['thomas', 'jasper'].includes(r.thomas.finds), `${r.thomas.finds} finds it`);
});

test('the ship leaves Throme, everyone is mended aboard, Jasper reads the records on the bridge in order, and at Soltaris the party splits in two', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(`(() => {
    const t = window.throme, o = t.overworld, so = t.soltaris;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    const until = (done, most = 3000) => { for (let i = 0; i < most && !done(); i++) t.step(1); };
    const byId = (id) => t.characters.find((c) => c.id === id);
    t.dev.hooks.fillRoster();
    t.dev.hooks.healAll();
    t.dev.hooks.jumpTo(23);
    const beat = t.story.beat.id;
    skip();
    // Everyone aboard: the ship lifts off, seen from its bridge, the land dropping away outside.
    const ascent = { beat, mode: t.mode, goal: t.story.beat.at, grounded: t.level.risen };
    // The music along the way: the burning map's theme fades as the ship
    // climbs, the crystal theme from Throme falling away to
    // Soltaris coming into sight, then Soltaris's own.
    const music = [t.music.wanted];
    until(() => t.level.risen > 1);
    music.push(t.music.wanted);
    // Someone has fallen, and someone else is hurt: the ship's hospital will see to both.
    t.fallen.add(byId('michael'));
    t.player.health.atlas = 1;
    until(() => t.mode === 'voyage');
    ascent.cutscene = t.voyage.kind;
    music.push(t.music.wanted);
    ascent.onSoltaris = t.map === so;
    until(() => t.mode !== 'voyage');
    // Thomas and somebody else, on whether there is any point.
    const talk = { mode: t.mode, beat: t.story.beat.id };
    music.push(t.music.wanted);
    talk.other = ['jasper', 'michael', 'atlas', 'malloc', 'judas', 'burke', 'alan'].some((id) => tells(WORDS.BEATS.voyage.pages, { name: WORDS.NAMES[id] }));
    skip();
    for (let i = 0; i < 40 && t.mode !== 'level'; i++) t.step(1);
    t.step(30); // the fade in
    music.push(t.music.wanted);
    const lv = t.level;
    const deck = {
      kind: lv.kind, who: t.player.character.id, fallen: t.fallen.size,
      atlas: t.player.health.atlas === byId('atlas').maxHealth,
      crew: lv.npcs.length, consoles: lv.consoles.length,
    };
    // Nothing to attack with.
    t.input.attack = true; t.step(30); t.input.attack = false;
    deck.hovering = t.player.mode === 'hover' && !t.player.held;
    // Whichever console is read, the records come in the same order: which() says whose words are up.
    const which = (sets) => Object.keys(sets).find((k) => tells(sets[k]));
    const read = (i) => {
      t.player.x = lv.consoles[i].x + 8 - t.player.w / 2;
      t.input.pressed.attack = true; t.step(1);
      const words = which({ ...WORDS.DECK.consoles, kit: WORDS.DECK.kit, kitAgain: WORDS.DECK.kitAgain });
      skip();
      for (let j = 0; j < 40 && t.mode === 'story'; j++) t.step(1);
      return words;
    };
    const records = [read(2), read(0)];
    // Talking to someone standing about.
    t.player.x = lv.npcs[0].x + 8 - t.player.w / 2;
    deck.near = t.deckNear() && !!t.deckNear().npc;
    t.input.pressed.attack = true; t.step(1);
    deck.talk = !!which(WORDS.DECK.crew);
    skip();
    // Jasper's telekinesis works on Atlas, from as far off as on anything else: he is hurled, gets up and complains.
    const atlas = lv.npcs.find((n) => n.who === 'atlas');
    const hurl = (dir, button = 'ability') => {
      const from = atlas.x, phases = [], said = new Set();
      // Attack: from as far off as he can with nothing beside him to read or talk to.
      for (let off = button === 'attack' ? 70 : 0; off >= 0; off--) {
        t.player.x = from + 8 - t.player.w / 2 - off * dir;
        if (!t.deckNear()) break;
      }
      t.player.facing = dir;
      t.step(1);
      t.input.pressed[button] = true; t.input[button] = true;
      let swung = false, crouched = 0, slid = null, settled = null;
      for (let i = 0; i < 90; i++) { t.step(1); if (i > 30) swung ||= (atlas.x + 8 - t.player.x - t.player.w / 2) * dir > 17; }
      const held = t.player.held === atlas.body && t.player.mode === 'foot';
      t.input[button] = false; t.step(1);
      for (let i = 0; i < 600 && atlas.hurl; i++) {
        const h = atlas.hurl;
        if (phases[phases.length - 1] !== h.phase) phases.push(h.phase);
        if (h.phase === 'slide' && slid === null) slid = atlas.x;
        if (h.phase === 'rise') settled = atlas.x;
        if (h.phase === 'crouch') crouched++;
        if (h.words) said.add(h.line);
        t.step(1);
      }
      return { held, swung, phases: phases.join(' ').replace(/^held /, ''), far: (atlas.x - from) * dir, slid: Math.abs(settled - slid), crouched, said: [...said], inside: !lv.rectHitsSolid(atlas.x + 3, atlas.y - 28, 10, 28), done: !atlas.hurl };
    };
    deck.hurls = [hurl(1, 'attack'), hurl(-1, 'attack'), hurl(1), hurl(-1)];
    for (let i = 0; i < 7; i++) deck.hurls.push(hurl(1)); // into the bow
    for (let i = 0; i < 9; i++) deck.hurls.push(hurl(-1)); // and all the way back
    // Out of range, nothing; and a button still down from turning a page takes hold of nobody.
    t.player.x = atlas.x + 8 + 100; t.step(1);
    t.input.pressed.ability = true; t.input.ability = true; t.step(3);
    deck.tooFar = !t.player.held;
    t.input.ability = false; t.step(60);
    t.player.x = atlas.x + 40; t.input.attack = true; t.step(20);
    deck.stale = !t.player.held;
    t.input.attack = false; t.step(60);
    records.push(read(2)); // read again: the same as before
    // The consoles for show say what the ship is doing, and are not records.
    deck.panels = lv.panels.map((p) => {
      t.player.x = p.x + 8 - t.player.w / 2;
      t.input.pressed.attack = true; t.step(1);
      const words = which(WORDS.DECK.panels);
      skip();
      for (let j = 0; j < 40 && t.mode === 'story'; j++) t.step(1);
      return words;
    });
    deck.stillHere = t.mode === 'level' && lv.consoles.filter((k) => k.read).length === 2;
    records.push(read(3)); // the medical station: the kit
    records.push(read(3)); // and again: nothing more
    deck.notYet = t.mode === 'level'; // the last record is still to read
    records.push(read(1));
    deck.records = records;
    // The last of them is the end of the day: Soltaris comes up out of the dark.
    until(() => t.mode === 'voyage', 200);
    const arrival = { cutscene: t.voyage.kind };
    music.push(t.music.wanted);
    until(() => t.mode !== 'voyage');
    for (let i = 0; i < 40 && t.mode !== 'overworld'; i++) t.step(1);
    arrival.dock = so.scene && so.scene.kind;
    music.push(t.music.wanted);
    until(() => t.mode === 'story');
    arrival.docked = t.docked;
    arrival.beat = t.story.beat.id;
    skip();
    // Splitting the party: everyone, in two of one to four each.
    const split = { mode: t.mode, everyone: t.split.length };
    // The party without Thomas has a leader, who will carry the kit; choosing
    // someone goes round party A, party B, and leader.
    split.leaders = [t.splitLeader];
    split.shown = [t.splitLeaders];
    t.splitToggle('michael');
    split.tooMany = t.splitGo();
    split.leaders.push(t.splitLeader);
    t.splitToggle('michael');
    split.leaders.push(t.splitLeader);
    t.splitToggle('michael');
    split.leaders.push(t.splitLeader);
    t.splitToggle('thomas'); // the kit goes to the other party, and so does the lead
    split.leaders.push(t.splitLeader);
    split.shown.push(t.splitLeaders); // Thomas leads whichever party he is in
    t.splitToggle('thomas');
    split.leaders.push(t.splitLeader);
    split.go = t.splitGo();
    split.kit = t.kitHolder;
    split.mode2 = t.mode;
    // Party A goes in at airlock A; then the ship takes party B round to B, and that is where the game goes on.
    split.atA = t.party.map((c) => c.id);
    // It pulls out of the clamp at A first, stern first and off the screen, and then the screen fades.
    const out = so.scene;
    split.leaves = { kind: out.kind, from: Math.round(out.at.y / 16) };
    t.input.pressed.menu = true; t.step(2); // no menu meanwhile: it would stop here
    until(() => out.over, 600);
    split.leaves.off = out.at.y > out.cam.y + 240 && !t.otherSquad;
    until(() => !!t.otherSquad, 300);
    split.ship = so.scene && so.scene.kind;
    until(() => !so.scene && t.mode === 'overworld', 600);
    split.party = t.party.map((c) => c.id);
    split.other = t.otherSquad;
    split.whereB = so.vehicleTile().y < so.height / 2;
    split.idleA = !!so.idle && so.idle.y > so.height / 2 && so.idle.who === 'jasper';
    split.shipAtB = so.props.length === 1 && so.props[0].y < 5;
    // Malloc carries the kit, and Thomas is not here: Malloc sees to crystal, but cannot identify it.
    split.pause = t.pauseItems.filter((l) => l === WORDS.PAUSE.crystal || Object.values(WORDS.NAMES).some((name) => tells(WORDS.PAUSE.kit, { name }, l)));
    t.openField(true);
    split.face = t.hubFace; // whose portrait is beside it
    split.kitMenu = t.hubMenu.map((m) => m.label);
    t.input.pressed.cancel = true; t.step(2);
    // Over to party A: Thomas is with them, and sees to crystal out here.
    t.input.pressed.squad = true; t.step(2);
    t.crystal.raw = 2;
    t.openField();
    const field = { menu: t.hubMenu.map((m) => m.label), mode: t.mode, face: t.hubFace };
    t.identify();
    skip();
    field.identified = t.crystal.raw === 0 && t.mode === 'village';
    t.input.pressed.cancel = true; t.step(2);
    field.back = t.mode;
    // Back to party B.
    t.input.pressed.squad = true; t.step(2);
    const squads = { party: t.party.map((c) => c.id), other: t.otherSquad };
    // The ship is the hub; Thomas is out with the other party now.
    so.parkAt(so.cities.find((c) => c.hub));
    t.input.pressed.attack = true; t.step(2);
    squads.hub = t.mode;
    squads.identify = t.hubMenu.find((m) => m.label === WORDS.VILLAGE.identify).off;
    t.input.pressed.cancel = true; t.step(2);
    t.save();
    sessionStorage.setItem('keepSave', '1');
    music.push(t.music.wanted);
    return { ascent, talk, deck, arrival, split, field, squads, music };
  })()`);
  await page.reload();
  await page.waitForFunction(() => window.throme && window.throme.mode === 'title');
  const loaded = await page.evaluate(() => {
    const t = window.throme;
    t.input.pressed.attack = true; t.step(5);
    return { mode: t.mode, soltaris: t.map === t.soltaris, docked: t.docked, party: t.party.map((c) => c.id), other: t.otherSquad, kit: t.kitHolder };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.ascent, { beat: 'bridge', mode: 'liftoff', goal: 'liftoff', grounded: 0, cutscene: 'surface', onSoltaris: true });
  assert.deepEqual(r.talk, { mode: 'story', beat: 'voyage', other: true });
  const { hurls } = r.deck;
  delete r.deck.hurls;
  for (const h of hurls) {
    assert.equal(h.phases, 'fly slide rise crouch stand', JSON.stringify(h));
    assert.ok(h.held && h.done && h.inside && h.crouched >= 58 && h.crouched <= 62 && h.slid < 24, JSON.stringify(h));
  }
  for (const h of hurls.slice(0, 2)) assert.ok(h.swung && h.far > 40 && h.slid > 4, JSON.stringify(h)); // in the open
  assert.ok(r.deck.tooFar && r.deck.stale, 'Jasper took hold of Atlas when he should not have');
  delete r.deck.tooFar;
  delete r.deck.stale;
  assert.deepEqual(hurls.map((h) => h.said), hurls.map((_, i) => [WORDS.DECK.hurled[i % WORDS.DECK.hurled.length]]), 'he does not go through what he has to say in turn');
  assert.deepEqual(r.deck, {
    kind: 'deck', who: 'jasper', fallen: 0, atlas: true, crew: 7, consoles: 4, hovering: true, near: true, talk: true, stillHere: true, notYet: true,
    panels: ['comms', 'status', 'nav'],
    records: ['0', '1', '0', 'kit', 'kitAgain', '2'],
  });
  assert.deepEqual(r.music, ['burning', null, 'title', 'title', 'title', 'title', 'soltaris', 'soltaris'], 'the music on the way to Soltaris');
  assert.deepEqual(r.arrival, { cutscene: 'approach', dock: 'dock', docked: true, beat: 'arrival' });
  assert.deepEqual(r.split, {
    mode: 'split', everyone: 8, leaders: ['malloc', 'malloc', 'michael', 'malloc', 'jasper', 'malloc'], shown: [['thomas', 'malloc'], ['jasper', 'thomas']], kit: 'malloc',
    pause: [WORDS.PAUSE.kit.replace('{name}', WORDS.NAMES.malloc)], face: WORDS.NAMES.malloc, kitMenu: [WORDS.VILLAGE.assign, WORDS.VILLAGE.heal, WORDS.COMMON.backItem], tooMany: false, go: true, mode2: 'overworld', atA: ['jasper', 'michael', 'atlas', 'thomas'], ship: 'dock', leaves: { kind: 'undock', from: 69, off: true },
    party: ['malloc', 'judas', 'burke', 'alan'], other: ['jasper', 'michael', 'atlas', 'thomas'], whereB: true, idleA: true, shipAtB: true,
  });
  assert.deepEqual(r.field, { menu: [WORDS.VILLAGE.identify, WORDS.VILLAGE.assign, WORDS.VILLAGE.heal, WORDS.COMMON.backItem], mode: 'village', face: WORDS.VILLAGE.field, identified: true, back: 'overworld' });
  assert.deepEqual(r.squads, { party: ['malloc', 'judas', 'burke', 'alan'], other: ['jasper', 'michael', 'atlas', 'thomas'], hub: 'village', identify: WORDS.VILLAGE.thomasOut });
  assert.deepEqual(loaded, { mode: 'overworld', soltaris: true, docked: true, party: ['malloc', 'judas', 'burke', 'alan'], other: ['jasper', 'michael', 'atlas', 'thomas'], kit: 'malloc' });
});

test('a new game asks how hard: easy halves the damage taken and fills caches fuller, and it is saved; a jetting soldier fires one burst, not a stream', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme;
    t.input.pressed.attack = true; t.step(1); // NEW GAME
    const asked = { difficulty: t.difficulty, still: t.ui.menu }; // the question is up, and nothing has started
    t.input.pressed.down = true; t.step(1);
    t.input.pressed.attack = true; t.step(1); // EASY
    asked.chosen = t.difficulty;
    asked.mode = t.mode;
    // Half of each hit, the odd half point carried to the next.
    t.dev.hooks.jumpTo(1);
    for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); }
    const p = t.player, hp = p.hp;
    p.damage(1);
    const half = { first: hp - p.hp };
    p.damage(1);
    half.second = hp - p.hp;
    p.damage(4);
    half.third = hp - p.hp;
    // A cache holds one more than it was laid out with.
    t.enterCity(t.overworld.cityFor('ruin1'));
    t.step(2);
    const cache = t.world.cache.vials - t.level.cacheSpot.vials;
    // A soldier on his jet.
    t.enterRaid();
    t.step(30);
    const w = t.world, s = w.beasts.find((b) => b.kind === 'soldier');
    w.beasts = [s, w.beasts.find((b) => b.kind === 'buggy')];
    s.x = t.player.x + 60; s.y = t.player.y; s.state = 'chase'; s.onGround = true; s.jetWait = 0;
    let shots = 0, aloft = 0, drift = 0;
    t.player.invulnerable = 1e6;
    const seen = new Set();
    const x0 = s.x;
    for (let i = 0; i < 400; i++) {
      t.step(1);
      if (s.jet > 0) { aloft++; drift = Math.max(drift, Math.abs(s.x - x0)); }
      for (const shot of w.shots) if (shot.hostile && !seen.has(shot)) { seen.add(shot); if (s.jet > 0) shots++; }
      if (aloft && s.jet === 0) break;
    }
    // Back on the ground, he kneels to fire: the shots leave from low down.
    let kneeling = null;
    for (let i = 0; i < 600 && kneeling === null; i++) {
      t.step(1);
      for (const shot of w.shots) if (shot.hostile && !seen.has(shot)) { seen.add(shot); if (s.onGround && !s.jet) kneeling = Math.round(shot.y - shot.vy - s.y); }
    }
    t.overworld.parkAt({ x: 10, y: 60 });
    t.save();
    sessionStorage.setItem('keepSave', '1');
    return { asked, half, cache, jet: { aloft: aloft > 0, shots, drift: Math.round(drift) }, kneeling };
  });
  await page.reload();
  await page.waitForFunction(() => window.throme && window.throme.mode === 'title');
  const loaded = await page.evaluate(() => {
    const t = window.throme;
    t.input.pressed.attack = true; t.step(2); // CONTINUE
    return { difficulty: t.difficulty };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.asked, { still: 'difficulty', mode: 'story', difficulty: 'normal', chosen: 'easy' });
  assert.deepEqual(r.half, { first: 0, second: 1, third: 3 });
  assert.equal(r.cache, 1);
  assert.ok(r.jet.aloft && r.jet.shots > 0 && r.jet.shots <= 3, JSON.stringify(r.jet)); // one burst
  assert.ok(r.jet.drift <= 1, `he drifted ${r.jet.drift} across on his jet`); // straight up and down
  assert.equal(r.kneeling, 17, 'not kneeling to fire');
  assert.deepEqual(loaded, { difficulty: 'easy' });
});

test('after a game over the title comes back in place, with its music', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(async () => {
    const t = window.throme;
    t.input.pressed.attack = true; t.step(2); // NEW GAME
    t.input.pressed.attack = true; t.step(2); // NORMAL
    for (const c of t.party.slice(1)) t.fallen.add(c);
    t.party.splice(1);
    t.enterAmbush();
    t.step(5);
    t.player.hurt(99, 1);
    for (let i = 0; i < 400 && t.mode === 'level'; i++) t.step(1);
    const over = t.mode;
    t.step(120);
    t.input.pressed.attack = true; t.step(1);
    // The new game loads its images before it is up.
    for (let i = 0; i < 100 && window.throme === t; i++) await new Promise((res) => setTimeout(res, 20));
    const n = window.throme;
    return { over, mode: n.mode, music: n.music.wanted, fresh: n !== t, party: n.party.map((c) => c.id), fallen: n.fallen.size, panels: document.querySelectorAll('#dev').length };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, { over: 'gameover', mode: 'title', music: 'title', fresh: true, party: ['jasper', 'michael', 'atlas'], fallen: 0, panels: 1 });
});

test('the dev panel dresses everyone, changes the party and sends it to the hub', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, h = t.dev.hooks;
    h.jumpTo(5);
    h.fillRoster();
    h.dressAll();
    const worn = Object.values(t.crystal.equipped);
    const dressed = worn.length;
    const fit = worn.every((k) => k.length >= 1 && k.length <= 2);
    const sapping = worn.filter((k) => k.includes('sapping')).length;
    h.toggle(t.party[0].id); // out of the party
    const smaller = t.party.length;
    h.shuffle();
    t.enterCity(t.overworld.cityFor('cisguard'));
    t.step(5);
    h.toHub();
    t.step(2);
    return { dressed, fit, sapping, smaller, shuffled: t.party.length, mode: t.mode, onScreen: t.party.includes(t.player.character) };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(r.dressed >= 7 && r.fit && r.sapping <= 1, JSON.stringify(r));
  assert.deepEqual({ smaller: r.smaller, shuffled: r.shuffled, mode: r.mode, onScreen: r.onScreen }, { smaller: 3, shuffled: 4, mode: 'village', onScreen: true });
});

test('the dev panel switches the Orion\'s grav unit on and off', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme;
    t.dev.hooks.jumpTo(5);
    t.dev.toggle(true);
    const orion = [...document.querySelectorAll('#dev button')].find((b) => b.textContent.startsWith('Grav unit'));
    const now = () => [t.orionUpgraded, t.overworld.boost > 1, orion.textContent.includes(': on')];
    const out = [now()];
    orion.click(); out.push(now());
    orion.click(); out.push(now());
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, [[false, false, false], [true, true, true], [false, false, false]]);
});

test('Molunis: the drone patrols watch nearly all of the sand and its edges, keep off anything solid, and off every way in', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const m = window.throme.molunis, W = m.width, H = m.height;
    const watched = new Set(), solid = [], near = [];
    const door = { x: 12, y: 27 }; // just outside the airlock
    const ways = [door, ...m.cities.filter((c) => !c.inside && !c.hub)];
    for (const b of m.bikes) for (const [i, from] of b.path.entries()) {
      const to = b.path[(i + 1) % b.path.length], at = (v) => Math.floor(v / 16);
      const dx = Math.sign(to.x - from.x), dy = Math.sign(to.y - from.y);
      if (dx && dy) solid.push('a leg on the slant');
      for (let x = at(from.x), y = at(from.y); ; x += dx, y += dy) {
        if (m.solidAt(x, y)) solid.push([b.id, x, y]);
        for (const [n, across] of m.spec.cone.entries()) for (let s = -(across >> 1); s <= across >> 1; s++) {
          const tx = x + dx * (n + 1) + dy * s, ty = y + dy * (n + 1) + dx * s;
          if (tx < 0 || ty < 0 || tx >= W || ty >= H) continue;
          watched.add(ty * W + tx);
          for (const c of ways) if (c.x === tx && c.y === ty) near.push([b.id, c.area || 'airlock', x, y]);
        }
        if (x === at(to.x) && y === at(to.y)) break;
      }
    }
    // The sand that can be driven to, from outside the airlock.
    const seen = new Set([door.y * W + door.x]), queue = [door];
    for (const { x, y } of queue) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = { x: x + dx, y: y + dy }, k = n.y * W + n.x;
      if (n.x < 0 || n.y < 0 || n.x >= W || n.y >= H || seen.has(k) || m.solidAt(n.x, n.y) || (m.spec.roof && n.x >= 2 && n.x < 12 && n.y >= 22 && n.y < 30)) continue;
      seen.add(k); queue.push(n);
    }
    const share = (tiles) => tiles.filter(({ x, y }) => watched.has(y * W + x)).length / tiles.length;
    const edge = queue.filter(({ x, y }) => x < 2 || x >= W - 2 || y < 4 || y >= H - 4);
    const missed = queue.filter(({ x, y }) => !watched.has(y * W + x)).map(({ x, y }) => `${x},${y}`).join(' ');
    // What it sees is a cone ahead of it, one, three and five tiles across, and what its light covers.
    const eye = { x: 20 * 16 + 8, y: 20 * 16 + 8, dir: 1 }, half = m.vehicle.w / 2;
    const sees = (x, y) => { m.vehicle.x = (20 + x) * 16 + 8 - half; m.vehicle.y = (20 + y) * 16 + 8 - half; return m.sees(eye, m.vehicleTile()); };
    const light = m.coneLight(1, false), px = light.getContext('2d').getImageData(0, 0, light.width, light.height).data;
    const lit = (x, y) => px[((light.height / 2 + y * 16) * light.width + light.width / 2 + x * 16) * 4 + 3] > 0;
    const cone = [[], []];
    for (let x = -4; x <= 4; x++) {
      let a = 0, b = 0;
      for (let y = -4; y <= 4; y++) { if (sees(x, y)) a++; if (Math.abs(x) < 4 && Math.abs(y) < 4 && lit(x, y)) b++; }
      cone[0].push(a); cone[1].push(b);
    }
    return { groups: m.bikes.length, solid, near, all: share(queue), edges: share(edge), missed, cone };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual([r.solid, r.near], [[], []]);
  assert.deepEqual(r.cone, [[0, 0, 0, 0, 0, 1, 3, 5, 0], [0, 0, 0, 0, 0, 1, 3, 5, 0]], 'what it sees, or what it lights');
  assert.ok(r.all > 0.9 && r.edges > 0.85, JSON.stringify(r));
});

test('the barracks: guns, tipped bunks for cover, a red drone in every swarm, and a rack at the end with the same five vials every time', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    t.dev.hooks.fillRoster();
    t.enterCity(t.molunis.cityFor('barracks'));
    t.step(2);
    const w = t.world, lv = t.level;
    const swarms = {};
    for (const b of w.beasts) if (b.kind === 'drone') (swarms[b.pack] ||= []).push(b);
    const seekersPerSwarm = Object.values(swarms).map((s) => s.filter((b) => b.seeker).length);
    const guns = w.beasts.filter((b) => b.kind === 'turret').length;
    const cover = [16, 24, 42].map((x) => [lv.solidAt(x, 12), lv.solidAt(x, 11)]);

    // A red drone flies at whoever is on screen and blows up on them.
    const seeker = w.beasts.find((b) => b.seeker);
    w.beasts = [seeker];
    t.dev.hooks.healAll();
    p.x = seeker.x - 60;
    p.y = 12 * 16 - p.h - 1;
    w.rouse(seeker);
    const hp = p.hp;
    let thrown = 0;
    for (let i = 0; i < 300 && w.beasts.length; i++) { t.step(1); thrown = Math.max(thrown, Math.abs(p.vx)); }
    const blast = { gone: w.beasts.length === 0, took: hp - p.hp, thrown };

    // The rack.
    t.dev.hooks.healAll();
    const raw = t.crystal.raw;
    p.x = lv.terminal.x + 2;
    p.y = 12 * 16 - p.h - 1;
    p.vx = p.vy = 0;
    t.step(2);
    const pages = t.mode;
    skip();
    const gained = t.crystal.raw - raw;
    t.step(400);
    const after = { mode: t.mode, cleared: t.molunis.cityFor('barracks').cleared };
    const before = { ...t.crystal.powers, bio: t.crystal.biomedical, rean: t.crystal.reanimation };
    t.crystal.raw = 5; // only what the rack gave
    t.enterVillage(t.molunis.cityFor('concourse'));
    const { sorted } = t.crystal;
    t.identify();
    skip();
    const found = { reflect: t.crystal.powers.reflect - before.reflect, rage: t.crystal.powers.rage - before.rage, bio: t.crystal.biomedical - before.bio, rean: t.crystal.reanimation - before.rean };
    // Again, with other rolls of the dice.
    const rolls = new Set();
    for (let i = 0; i < 8; i++) {
      const was = { ...t.crystal.powers }, bio = t.crystal.biomedical, rean = t.crystal.reanimation;
      t.crystal.raw = 5; t.crystal.sorted = { ...sorted };
      t.identify();
      skip();
      rolls.add([...Object.keys(was).flatMap((k) => (t.crystal.powers[k] > was[k] ? `${k} ${t.crystal.powers[k] - was[k]}` : [])), t.crystal.biomedical - bio, t.crystal.reanimation - rean].join());
    }
    return { seekersPerSwarm, guns, cover, blast, pages, gained, after, found, rolls: [...rolls] };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(r.seekersPerSwarm.length >= 4 && r.seekersPerSwarm.every((n) => n === 1), `red drones per swarm: ${r.seekersPerSwarm}`);
  assert.ok(r.guns >= 4, 'no guns');
  assert.deepEqual(r.cover, [[true, true], [true, true], [true, true]], 'tipped bunks two high are not solid');
  assert.ok(r.blast.gone, 'the red drone did not blow up');
  assert.ok(r.blast.took > 1 && r.blast.thrown > 4, `a weak blast: ${JSON.stringify(r.blast)}`);
  assert.equal(r.pages, 'story');
  assert.equal(r.gained, 5);
  assert.deepEqual(r.after, { mode: 'overworld', cleared: true });
  assert.deepEqual(r.found, { reflect: 1, rage: 0, bio: 2, rean: 2 });
  assert.deepEqual(r.rolls, ['reflect 1,2,2'], 'the rack is not the same every time');
});

test('the reflect crystal sends some hits back, one straight after another: a shot back the way it came, a blow onto whoever struck it', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player;
    t.dev.hooks.fillRoster();
    t.crystal.powers.reflect = 1;
    t.enterCity(t.overworld.cityFor('ruin1'));
    t.step(20);
    const w = t.world;
    t.assign(p.character.id, 'reflect');
    w.beasts = [];
    t.step(60);
    const random = Math.random;
    const hp = p.hp;
    // A shot, sent back into a gun behind where it came from.
    Math.random = () => 0;
    w.addBeast('turret', p.x + 70, p.y + 16);
    const drone = w.beasts[0];
    const shot = { kind: 'zap', hostile: true, damage: 2, x: p.x + p.w + 4, y: p.y + 10, vx: -2.3, vy: 0, life: 90, color: '#7ae8ff' };
    w.addShot(shot);
    t.step(4);
    const back = { hostile: shot.hostile, vx: shot.vx > 0, took: hp - p.hp };
    t.step(40);
    back.droneHit = drone.hp < drone.maxHp;
    // A blow, back onto the bear that struck it.
    w.beasts = [];
    w.shots = []; // anything the gun still had in the air
    t.step(60);
    w.addBeast('bear', p.x + p.w + 2, p.y + p.h, 'y');
    const bear = w.beasts[0];
    w.rouse(bear);
    for (let i = 0; i < 60 && bear.hp === bear.maxHp; i++) t.step(1);
    const blow = { bearHurt: bear.maxHp - bear.hp, thrown: !!bear.thrown, took: hp - p.hp };
    // And again at once: a second shot just after the first goes back too.
    w.beasts = [];
    t.step(60);
    const before = p.hp;
    w.addShot({ ...shot, x: p.x + p.w + 4, y: p.y + 10, vx: -2.3, hostile: true, reflected: false, life: 90 });
    t.step(4);
    const firstBack = p.hp === before && p.invulnerable === 0;
    w.addShot({ ...shot, x: p.x + p.w + 4, y: p.y + 10, vx: -2.3, hostile: true, reflected: false, life: 90 });
    t.step(4);
    const again = { firstBack, second: before - p.hp };
    // Through the armour of whoever fired it, and stopped by a force field.
    const back2 = (kind, shieldDown) => {
      w.beasts = []; w.shots.length = 0;
      w.addBeast(kind, p.x + p.w + 30, p.y + p.h);
      const b = w.beasts[0];
      Object.assign(b, { shieldDown, kneeling: true }); // so that it stays where it is
      w.addShot({ ...shot, damage: 1, x: p.x + p.w + 4, y: b.y + b.h / 2, vx: -2.3, hostile: true, reflected: false, life: 90 });
      t.step(4);
      b.kneeling = false;
      w.updateSoldier = w.updateTurret = () => {};
      t.step(30);
      delete w.updateSoldier; delete w.updateTurret;
      return [b.armour, b.maxHp - b.hp];
    };
    const armoured = { soldier: back2('soldier', 999), field: back2('soldier', 0) };
    w.beasts = []; w.shots = []; // nor them, nor anything they still had in the air
    // And when it does not.
    t.dev.hooks.healAll();
    t.step(60);
    Math.random = () => 0.99;
    w.beasts = [];
    t.step(60);
    w.addShot({ ...shot, x: p.x + p.w + 4, y: p.y + 10, vx: -2.3, hostile: true, reflected: false, life: 90 });
    t.step(4);
    const landed = p.character.maxHealth - p.hp;
    Math.random = random;
    return { back, blow, again, armoured, landed };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.back, { hostile: false, vx: true, took: 0, droneHit: true });
  assert.ok(r.blow.bearHurt > 0 && r.blow.thrown && r.blow.took === 0, JSON.stringify(r.blow));
  assert.deepEqual(r.again, { firstBack: true, second: 0 });
  assert.deepEqual(r.armoured, { soldier: [1, 1], field: [1, 0] });
  assert.equal(r.landed, 2);
});

test('after the man in red is first seen, Atlas says how he knows him if he is in the party, and Thomas what he is if not, before the party decides to follow', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, W = WORDS.BEATS.forge;
    const run = (how) => {
      t.dev.hooks.jumpTo(7);
      for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); }
      t.dev.hooks.fillRoster();
      const atlas = t.characters.find((c) => c.id === 'atlas');
      t.fallen.delete(atlas);
      // A full party of four, with him or without: the jump tops up a short one.
      const want = how === 'without' ? ['jasper', 'michael', 'malloc', 'judas'] : ['jasper', 'michael', 'malloc', 'atlas'];
      for (const id of want) if (!t.party.some((c) => c.id === id)) { if (t.party.length > 3) t.dev.hooks.toggle(t.party.find((c) => !want.includes(c.id)).id); t.dev.hooks.toggle(id); }
      if (how === 'fallen') t.fallen.add(atlas);
      t.dev.hooks.jumpTo(8);
      const said = t.pageWords;
      t.fallen.delete(atlas);
      const at = (words) => said.findIndex((p) => tells(words, {}, p));
      return { there: t.party.includes(atlas), seen: at(W.pages[1]), follow: at(W.pages[2]), atlas: W.says.atlas.map(at), thomas: W.says.thomas.map(at) };
    };
    return { with: run('with'), without: run('without'), fallen: run('fallen') };
  });
  await close();
  assert.deepEqual(errors, []);
  const inOrder = (g, who, other) => {
    assert.deepEqual([g.seen, ...g[who], g.follow], [g.seen, ...g[who].map((_, i) => g.seen + 1 + i), g.seen + g[who].length + 1], JSON.stringify(g));
    assert.ok(g.seen >= 0 && g[other].every((n) => n === -1), JSON.stringify(g));
  };
  inOrder(r.with, 'atlas', 'thomas');
  inOrder(r.without, 'thomas', 'atlas');
  inOrder(r.fallen, 'thomas', 'atlas');
});

test('the greenhouse: plant things whip a vine at an angle and pull whoever it catches in; the rack feeds the party and gives a vial that only Thomas, with Atlas there, puts into the sword', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    t.dev.hooks.jumpTo(8); // the Forge: Thomas is at the concourse
    skip();
    t.dev.hooks.fillRoster();
    const dome = t.molunis.cityFor('greenhouse');
    t.enterCity(dome);
    t.step(2);
    const w = t.world, lv = t.level;
    const creepers = w.beasts.filter((b) => b.kind === 'creeper').length;
    const insects = w.beasts.filter((b) => b.kind === 'insect').length;

    // A plant thing on the floor; whoever is on screen high up off to one
    // side, held in place there (as if on a ledge) until the vine has them.
    const plant = w.beasts.find((b) => b.kind === 'creeper');
    w.beasts = [plant];
    const lash = (dx, dy) => {
      t.dev.hooks.healAll();
      p.invulnerable = 0;
      plant.state = 'charge';
      plant.vine = null;
      plant.walked = plant.walkFor = 1000;
      let aim = null, caught = false, held = 0, end = null;
      const hp = p.hp;
      for (let i = 0; i < 260; i++) {
        if (!caught) { p.x = plant.x + dx; p.y = plant.y + dy; p.vx = p.vy = 0; }
        t.step(1);
        if (plant.state === 'lash' && aim === null) aim = plant.vine.angle;
        if (plant.vine && plant.vine.caught) caught = true;
        if (caught && p.reeled) held++;
        if (caught && plant.state !== 'lash') { end = Math.hypot(p.x + p.w / 2 - (plant.x + plant.w / 2), p.y + p.h / 2 - plant.y); break; }
      }
      return { aim, caught, took: hp - p.hp, held, end };
    };
    const whip = lash(110, -60);
    const far = lash(-140, -20);
    // A blow across the vine while it is out cuts it: it lets go, and the plant takes one.
    t.dev.hooks.healAll();
    plant.hp = plant.maxHp;
    plant.state = 'charge';
    plant.walked = plant.walkFor = 1000;
    p.x = plant.x + 120; p.y = plant.y - 20;
    let cut = null;
    for (let i = 0; i < 120 && !cut; i++) {
      p.x = plant.x + 120; p.y = plant.y - 20; p.vx = p.vy = 0;
      t.step(1);
      const v = plant.vine;
      if (v && !v.back && v.len > 40) {
        const root = w.vineRoot(plant), mx = root.x + Math.cos(v.angle) * 30, my = root.y + Math.sin(v.angle) * 30;
        w.strike(mx - 6, my - 6, 12, 12, 1, 0, 10, new Set());
        cut = { cut: v.cut, back: v.back, took: plant.maxHp - plant.hp };
        t.step(1);
        cut.reeled = !!p.reeled;
      }
    }

    // The rack: everyone in the party eats, and there is a vial.
    w.beasts = [];
    t.dev.hooks.healAll();
    for (const c of t.party) t.player.health[c.id] = 1;
    const raw = t.crystal.raw;
    p.x = lv.terminal.x + 2;
    p.y = 12 * 16 - p.h - 1;
    t.step(2);
    skip();
    const fed = t.party.every((c) => t.player.health[c.id] === 3);
    const gained = t.crystal.raw - raw;
    t.step(400);
    const cleared = dome.cleared;

    // Thomas at the concourse, with Atlas dead: he keeps it.
    const atlas = t.characters.find((c) => c.id === 'atlas');
    t.fallen.add(atlas);
    t.crystal.raw = 1;
    t.enterVillage(t.molunis.cityFor('concourse'));
    t.identify();
    skip();
    const kept = { raw: t.crystal.raw, honed: t.crystal.honed };
    // With Atlas alive, it goes into the sword.
    t.fallen.delete(atlas);
    t.identify();
    const pages = t.pageCount;
    skip();
    const honed = { raw: t.crystal.raw, honed: t.crystal.honed, player: p.honed, pages };
    return { creepers, insects, whip, far, cut, fed, gained, cleared, kept, honed };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(r.creepers >= 5 && r.insects >= 10, `${r.creepers} plant things, ${r.insects} insects`);
  for (const [name, w] of Object.entries({ high: r.whip, far: r.far })) {
    if (name === 'high') assert.ok(w.aim !== null && Math.abs(Math.sin(w.aim)) > 0.2, `the vine was not thrown at an angle: ${w.aim}`);
    assert.ok(w.caught && w.took > 0, `${name}: the vine did not catch and hurt`);
    assert.ok(w.held > 5 && w.end !== null && w.end < 30, `${name}: not reeled all the way in: ${JSON.stringify(w)}`);
  }
  assert.deepEqual(r.cut, { cut: true, back: true, took: 1, reeled: false });
  assert.ok(r.fed, 'the party did not eat');
  assert.equal(r.gained, 1);
  assert.ok(r.cleared);
  assert.deepEqual(r.kept, { raw: 1, honed: false });
  assert.equal(r.honed.raw, 0);
  assert.ok(r.honed.honed && r.honed.player, 'the sword was not honed');
  assert.ok(r.honed.pages >= 5, 'the scene with Atlas did not play');
});

test('the choir is heard once when Thomas raises someone, as his second page is turned to, or on the way out if it is skipped', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(async () => {
    const { sfx } = await import('/src/sfx.js');
    const t = window.throme;
    let sung = 0;
    const play = sfx.play.bind(sfx);
    sfx.play = (name, ...a) => { if (name === 'choir') sung++; play(name, ...a); };
    t.dev.hooks.fillRoster();
    t.dev.hooks.jumpTo(12); // Thomas has the Village
    for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); }
    t.enterVillage();
    for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); }
    t.crystal.reanimation = 2;
    const fall = () => { t.fallen.add(t.characters.find((c) => c.id === 'michael')); t.healPick('michael'); };
    const press = () => { t.input.pressed.attack = true; t.step(1); };
    const out = { read: [], skipped: [] };
    fall(); t.step(40);
    out.read.push(t.mode, sung);
    press(); press(); // the rest of the first page, and on
    out.read.push(t.mode, sung);
    press(); press();
    out.read.push(t.mode, sung);
    sung = 0;
    fall(); t.step(40);
    out.skipped.push(sung);
    t.input.pressed.jump = true; t.step(1);
    out.skipped.push(t.mode, sung);
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, { read: ['story', 0, 'story', 1, 'village', 1], skipped: [0, 'village', 1] });
});

test("raises add and cuts multiply: rage and the honed sword make 2.25, and haste and rage add", async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(async () => {
    const { combine, POWERS } = await import('./src/crystal.js');
    const t = window.throme, p = t.player;
    t.dev.hooks.fillRoster();
    t.dev.hooks.giveCrystal();
    t.enterCity(t.overworld.cityFor('ruin1'));
    t.step(20);
    const w = t.world;
    const bear = w.beasts.find((b) => b.kind === 'bear');
    w.beasts = [];
    p.setCharacter(t.characters.find((c) => c.id === 'atlas'), w);
    t.assign('atlas', 'rage');
    t.assign('atlas', 'haste');
    const hit = (source) => { bear.hp = 1000; w.damageHunter(bear, 4, true, source); return 1000 - bear.hp; };
    const plain = hit('honed');
    const walk = p.speedUp;
    t.input.ability = true; t.step(1); t.input.ability = false; t.step(1);
    return { combine: [combine(1.5, 2), combine(0.5, 0.5), combine(2, 0.5)], plain, raging: hit('honed'), melee: hit('melee'), walk, rageWalk: p.speedUp, haste: POWERS.haste.speed, rage: POWERS.rage.speed };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.combine, [2.5, 0.25, 1]);
  assert.equal(r.plain, 6);
  assert.equal(r.raging, 9);
  assert.equal(r.melee, 7);
  assert.ok(Math.abs(r.walk - r.haste) < 1e-9 && Math.abs(r.rageWalk - (r.haste + r.rage - 1)) < 1e-9, `${r.walk} ${r.rageWalk}`);
});

test('the fallen are raised from the heal list, not the roster, and HEAL is open for them with nobody wounded', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    t.dev.hooks.jumpTo(1);
    skip();
    t.dev.hooks.fillRoster();
    t.dev.hooks.healAll();
    const atlas = t.characters.find((c) => c.id === 'atlas');
    t.fallen.add(atlas);
    t.crystal.reanimation = 1;
    t.crystal.biomedical = 0;
    t.enterVillage();
    const off = t.healMenuOff;
    t.rosterPick('atlas');
    const fromRoster = { fallen: t.fallen.has(atlas), note: t.hubNote };
    t.healPick('atlas');
    skip();
    return { off, fromRoster, raised: !t.fallen.has(atlas), left: t.crystal.reanimation };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.equal(r.off, '', 'HEAL was shut with someone to raise');
  assert.ok(r.fromRoster.fallen && r.fromRoster.note === WORDS.ROSTER.raiseUnderHeal.replaceAll('{name}', WORDS.NAMES.atlas), 'the roster raised them');
  assert.ok(r.raised && r.left === 0, 'the heal list did not raise them');
});

test('the buried hatch in the Sodam opens only with Malloc in the party; his file clears the lab', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    const malloc = t.characters.find((c) => c.id === 'malloc');
    const hatch = t.overworld.cityFor('mlab');
    const hidden = !hatch.revealed;
    t.dev.hooks.jumpTo(19); // Gan has talked: the deep Sodam is open
    skip();
    const shown = t.overworld.cityFor('mlab').revealed;
    const place = t.overworld.cityFor('mlab');
    const slab = !t.overworld.roomFor(place.x, place.y);

    // Never met him, then met him but left him behind, then with him fallen: it stays shut.
    const knock = () => { t.enterCity(place); skip(); return { mode: t.mode }; };
    const unmet = knock();
    t.recruit('malloc');
    t.dev.hooks.fillRoster();
    if (t.party.includes(malloc)) t.dev.hooks.toggle('malloc');
    const waiting = knock();
    t.dev.hooks.toggle('jasper');
    if (!t.party.includes(malloc)) t.dev.hooks.toggle('malloc');
    t.fallen.add(malloc);
    const dead = knock();
    t.fallen.delete(malloc);

    // With him it opens.
    const opened = knock();
    const inside = { dark: t.level.dark, others: t.world.beasts.length };
    // His file, reached with him dead: nothing is cleared, and nothing gained.
    const file = { ...t.level.terminal };
    const reach = () => { t.world.beasts = []; p.x = file.x + 2; p.y = 13 * 16 - p.h - 1; p.vx = p.vy = 0; t.step(2); };
    const raw = t.crystal.raw;
    t.fallen.add(malloc);
    reach();
    skip();
    t.step(300);
    const alone = { mode: t.mode, cleared: place.cleared, gained: t.crystal.raw - raw };
    t.fallen.delete(malloc);
    // And with him.
    knock();
    reach();
    skip();
    const lit = !t.level.dark;
    t.step(400);
    const done = { mode: t.mode, cleared: place.cleared, gained: t.crystal.raw - raw };
    t.step(120);
    return { hidden, shown, slab, unmet, waiting, dead, opened, inside, alone, lit, done };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(r.hidden && r.shown && r.slab, JSON.stringify([r.hidden, r.shown, r.slab]));
  for (const k of ['unmet', 'waiting', 'dead']) assert.equal(r[k].mode, 'overworld', `${k}: it opened`);
  assert.equal(r.opened.mode, 'level');
  assert.deepEqual(r.inside, { dark: true, others: 21 });
  assert.deepEqual(r.alone, { mode: 'level', cleared: false, gained: 0 });
  assert.ok(r.lit);
  assert.deepEqual(r.done, { mode: 'overworld', cleared: true, gained: 3 });
});

test('the others in the buried lab climb walls and ceilings without leaving them, spit for one, and fall when hurt; phased, nothing touches Malloc', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    const malloc = t.characters.find((c) => c.id === 'malloc');
    t.dev.hooks.jumpTo(19);
    skip();
    t.recruit('malloc');
    if (!t.party.includes(malloc)) { t.dev.hooks.toggle('jasper'); t.dev.hooks.toggle('malloc'); }
    t.enterCity(t.overworld.cityFor('mlab'));
    skip();
    t.step(30);
    const w = t.world, lv = t.level;
    lv.terminal = null; // knocked about for so long, he would end up at the file
    w.beasts = w.beasts.filter((b) => b.kind !== 'free'); // he has a test of his own
    const seen = { floor: 0, ceiling: 0, wall: 0 };
    let buried = 0, adrift = 0, barbs = 0;
    const hits = new Set();
    for (const tx of [15, 35, 46, 60, 72, 91]) {
      t.dev.hooks.healAll();
      p.x = tx * 16 + 3; p.y = 13 * 16 - 60; p.vx = p.vy = 0;
      for (let i = 0; i < 700; i++) {
        const hp = p.hp;
        p.invulnerable = Math.min(p.invulnerable, 1);
        t.step(1);
        if (p.hp < hp) hits.add(hp - p.hp);
        if (p.hp < 4) t.dev.hooks.healAll();
        barbs = Math.max(barbs, w.shots.filter((s) => s.kind === 'barb').length);
        for (const b of w.beasts) {
          if (lv.rectHitsSolid(b.x, b.y, b.w, b.h)) buried++;
          if (!b.hold) continue;
          if (!lv.rectHitsSolid(b.x - b.hold.x, b.y - b.hold.y, b.w, b.h)) adrift++;
          seen[b.hold.y === -1 ? 'floor' : b.hold.y === 1 ? 'ceiling' : 'wall']++;
        }
      }
    }
    // One on the ceiling, hurt but not killed, comes down.
    const b = w.beasts.find((o) => o.hold && o.hold.y === 1);
    w.beasts = [b];
    b.hp = b.held = b.maxHp;
    w.damageHunter(b, 4, true, 'needle');
    t.step(1);
    const loose = b.hold === null;
    for (let i = 0; i < 60 && !b.hold; i++) t.step(1); // until it lands: then it is off again
    const fell = { loose, floor: b.hold && b.hold.y === -1 };

    // Phasing: not his until the file is read; then a shot goes through him.
    w.beasts = [];
    w.shots = [];
    t.dev.hooks.healAll();
    p.revive(malloc, w);
    t.crystal.powers.phase = 1;
    const before = p.ability;
    t.assign('malloc', 'phase');
    const shoot = () => { w.addShot({ kind: 'barb', hostile: true, damage: 1, x: p.x - 20, y: p.y + 10, vx: 3, vy: 0, life: 40, color: '#fff' }); const hp = p.hp; t.step(20); return hp - p.hp; };
    p.invulnerable = 0;
    t.input.ability = true;
    t.step(1);
    t.world.calm = () => false; // as in a fight: otherwise there is no waiting for anything
    const phased = { ability: p.ability, on: p.phased > 0, took: shoot() };
    // Let go: solid at once, and the button does nothing until it has rested.
    t.input.ability = false;
    t.step(1);
    const solid = { on: p.phased > 0, took: shoot() };
    const press = () => { t.input.ability = false; t.step(1); t.input.ability = true; t.step(1); return p.phased > 0; };
    const early = press();
    t.input.ability = false;
    t.step(300);
    // Held on: it ends by itself after ten seconds, and stays ended while it is still held.
    const rested = press();
    let held = 1;
    while (p.phased > 0 && held < 2000) { t.step(1); held++; }
    t.step(400);
    const over = { early, rested, held, on: p.phased > 0 };
    t.input.ability = false;
    return { seen, buried, adrift, barbs, hits: [...hits], fell, before, phased, solid, over };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(r.seen.floor && r.seen.ceiling && r.seen.wall, JSON.stringify(r.seen));
  assert.equal(r.buried, 0);
  assert.equal(r.adrift, 0);
  assert.ok(r.barbs > 0);
  assert.deepEqual(r.hits, [1]);
  assert.deepEqual(r.fell, { loose: true, floor: true });
  assert.equal(r.before, null);
  assert.deepEqual(r.phased, { ability: 'phase', on: true, took: 0 });
  assert.deepEqual(r.solid, { on: false, took: 1 });
  assert.ok(!r.over.early && r.over.rested && !r.over.on && Math.abs(r.over.held - 600) <= 2, JSON.stringify(r.over));
});

test('the buried lab: when one of a group notices the party, all of that group comes, and no other', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    t.dev.hooks.jumpTo(19);
    skip();
    t.recruit('malloc');
    if (!t.party.some((c) => c.id === 'malloc')) { t.dev.hooks.toggle('jasper'); t.dev.hooks.toggle('malloc'); }
    t.enterCity(t.overworld.cityFor('mlab'));
    skip();
    t.step(30);
    const w = t.world, all = w.beasts.filter((b) => b.kind === 'sibling');
    const groups = {};
    for (const b of all) (groups[b.swarm] ||= []).push(b);
    const buried = all.filter((b) => t.level.rectHitsSolid(b.x, b.y, b.w, b.h)).length;
    const early = all.filter((b) => b.state !== 'idle').length;
    p.x = 13 * 16; p.y = 13 * 16 - p.h; p.vx = p.vy = 0;
    let first = null;
    for (let i = 0; i < 60 && !first; i++) {
      t.step(1);
      if (all.some((b) => b.state !== 'idle')) { t.step(1); first = all.filter((b) => b.state !== 'idle').map((b) => b.swarm); }
    }
    return { sizes: Object.values(groups).map((g) => g.length), buried, early, first };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.sizes, [2, 3, 4, 3, 5, 3]);
  assert.equal(r.buried, 0);
  assert.equal(r.early, 0);
  assert.deepEqual(r.first, ['subjects19', 'subjects19']);
});

test('FREE: phased, nothing hits him; he comes solid out of the aim, fires and goes; beaten, Malloc puts on the phase control crystal at once', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    const malloc = t.characters.find((c) => c.id === 'malloc');
    t.dev.hooks.jumpTo(19);
    skip();
    t.recruit('malloc');
    if (!t.party.includes(malloc)) { t.dev.hooks.toggle('jasper'); t.dev.hooks.toggle('malloc'); }
    const place = t.overworld.cityFor('mlab');
    const enter = () => { t.enterCity(place); skip(); t.step(30); t.world.beasts = t.world.beasts.filter((b) => b.kind === 'free'); };
    const walkIn = () => { p.x = 88 * 16; p.y = 13 * 16 - 60; p.vx = p.vy = 0; t.step(2); };

    // With Malloc dead he does not show himself.
    enter();
    t.fallen.add(malloc);
    walkIn();
    const quiet = { mode: t.mode, boss: !!t.world.boss() };
    t.fallen.delete(malloc);

    enter();
    walkIn();
    const met = t.mode;
    skip();
    const w = t.world, lv = t.level, b = w.boss();
    const shut = lv.solidAt(83, 12) && lv.terminal === null;
    p.revive(malloc, w);

    // Phased, neither a shot nor a blow does anything.
    b.phased = true;
    const hp = b.hp;
    w.strike(b.x - 4, b.y - 4, 20, 36, 3, -2, 10, new Set());
    const through = b.hp === hp && !w.hits(b, b.x + 4, b.y + 4, 2, 2);

    // Standing still with the aim to the left: where he turns up, and whether he is ever in a wall when he does.
    let was = b.phased, forms = 0, behind = 0, stuck = 0, shots = 0, taken = 0;
    for (let i = 0; i < 1500; i++) {
      p.x = 94 * 16; p.y = 12 * 16 - 28; p.vx = p.vy = 0;
      t.input.aim = null;
      p.facing = -1;
      const h = p.hp;
      t.step(1);
      taken = Math.max(taken, h - p.hp);
      if (p.hp < 3) t.dev.hooks.healAll();
      shots = Math.max(shots, w.shots.length);
      if (was && !b.phased) { forms++; if (b.x > p.x) behind++; }
      if (!b.phased && lv.rectHitsSolid(b.x, b.y, b.w, b.h)) stuck++;
      was = b.phased;
    }
    // Hit hard while solid, he goes at once.
    while (b.phased) t.step(1);
    const whole = b.hp;
    w.damageHunter(b, 50, true, 'needle');
    const most = whole - b.hp; // as much as he can lose at once
    t.step(1);
    const flinched = b.phased && most < 50;

    // Beaten: he is not killed, the crystal goes on Malloc, over an ability but not over the sapping crystal.
    t.crystal.powers.punch = 1;
    t.assign('malloc', 'punch');
    t.dev.hooks.healAll();
    while (b.phased) { t.step(1); if (p.hp < 3) t.dev.hooks.healAll(); }
    b.hp = b.came = 5;
    w.damageHunter(b, 9, true, 'needle');
    const kneels = b.kneeling;
    t.step(100);
    const after = t.mode;
    skip();
    const won = { worn: [...t.crystal.equipped.malloc].sort(), punch: t.crystal.powers.punch, ability: p.ability, open: !lv.solidAt(83, 12), file: !!lv.terminal, gone: !t.world.beasts.some((o) => o.kind === 'free') };
    // On anyone else it does nothing, and Thomas keeps his own punch; back on Malloc it works.
    t.assign('malloc', null);
    const off = p.ability;
    t.recruit('thomas');
    const onOther = (id) => {
      t.assign(id, 'phase');
      p.setCharacter(t.characters.find((c) => c.id === id), t.world);
      const r = [t.crystal.equipped[id].includes('phase'), p.ability];
      t.assign(id, null);
      return r;
    };
    const others = { atlas: onOther('atlas'), thomas: onOther('thomas') };
    t.assign('malloc', 'phase');
    p.setCharacter(malloc, t.world);
    const back = p.ability;
    enter();
    const again = t.world.beasts.length;
    return { quiet, met, shut, through, forms, behind, stuck, shots, taken, flinched, kneels, after, won, off, others, back, again };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.quiet, { mode: 'level', boss: false });
  assert.equal(r.met, 'story');
  assert.ok(r.shut && r.through && r.flinched && r.kneels, JSON.stringify(r));
  assert.ok(r.forms >= 5 && r.behind > r.forms / 2, `came solid ${r.forms} times, ${r.behind} out of the aim`);
  assert.equal(r.stuck, 0);
  assert.ok(r.shots > 1);
  assert.equal(r.taken, 1);
  assert.equal(r.after, 'story');
  assert.deepEqual(r.won, { worn: ['phase', 'sapping'], punch: 1, ability: 'phase', open: true, file: true, gone: true });
  assert.equal(r.off, null);
  assert.deepEqual(r.others, { atlas: [true, null], thomas: [true, null] });
  assert.equal(r.back, 'phase');
  assert.equal(r.again, 0);
});

test("Alan's wrench: caught at once off a wall beside him, it still waits before the next throw", async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player;
    t.enterCity(t.overworld.cityFor('regan'));
    t.step(60);
    t.world.beasts = [];
    p.revive(t.characters.find((c) => c.id === 'alan'), t.world);
    t.level.wallRight = Math.floor(p.x / 16) + 2; // a wall just in front of him
    p.facing = 1;
    t.input.attack = true;
    const throws = [];
    let had = false, caught = 0;
    for (let i = 0; i < 300; i++) {
      t.step(1);
      const out = t.world.shots.some((s) => s.kind === 'wrench');
      if (out && !had) throws.push(i);
      if (!out && had && !caught) caught = i - throws[0];
      had = out;
    }
    t.input.attack = false;
    return { caught, gaps: throws.slice(1).map((n, i) => n - throws[i]) };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(r.caught > 0 && r.caught < 30, `back after ${r.caught}`);
  assert.ok(r.gaps.length >= 3 && r.gaps.every((g) => g >= 45 && g <= 47), JSON.stringify(r.gaps));
});

test('a party lost before going back to the Village forfeits the scene there, and that is saved', async () => {
  const { page, errors, close } = await open();
  const before = await page.evaluate(() => {
    const t = window.throme;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    t.dev.hooks.fillRoster();
    t.dev.hooks.jumpTo(19);
    skip();
    t.enterWorm();
    for (let i = 0; i < 3000 && t.mode !== 'village' && t.mode !== 'story'; i++) {
      if (t.menu.open) t.input.pressed.attack = true;
      else t.player.dead = t.player.dead || 'health';
      t.step(1);
    }
    const lost = { mode: t.mode, upgraded: t.orionUpgraded, fallen: t.fallen.size };
    t.enterVillage(); // and going back later is too late
    sessionStorage.setItem('keepSave', '1');
    t.save();
    return { lost, later: { mode: t.mode, upgraded: t.orionUpgraded } };
  });
  await page.reload();
  await page.waitForFunction(() => window.throme && window.throme.mode === 'title', null, { polling: 50 });
  const after = await page.evaluate(() => {
    const t = window.throme;
    for (let i = 0; i < 400 && t.mode === 'title'; i++) { if (i % 20 === 0) t.input.pressed.attack = true; t.step(1); }
    const loaded = t.mode;
    t.enterVillage();
    return { loaded, mode: t.mode, upgraded: t.orionUpgraded };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(before.lost, { mode: 'village', upgraded: false, fallen: 4 });
  assert.deepEqual(before.later, { mode: 'village', upgraded: false });
  assert.deepEqual(after, { loaded: 'overworld', mode: 'village', upgraded: false });
});

test('thrown back by a flashfire, the Orion stays put until the direction held is let go of and pressed again; another direction works at once', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, o = t.overworld;
    for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); }
    t.dev.hooks.jumpTo(3);
    for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); }
    t.dev.hooks.healAll();
    if (t.mode !== 'overworld') { t.input.pressed.cancel = true; t.step(5); }
    o.bikes = [];
    const burn = () => {
      o.parkAt({ x: 24, y: 26 });
      o.vehicle.invulnerable = 0;
      t.input.up = false;
      t.step(2);
      t.input.up = true;
      t.input.pressed.up = true;
      for (let i = 0; i < 2000; i++) {
        t.step(1);
        if (o.vehicle.invulnerable > 50) return true;
        if (o.vehicleTile().y < 20) { o.parkAt({ x: 24, y: 26 }); }
      }
      return false;
    };
    const mode = t.mode, burned = burn();
    const at = { ...o.vehicleTile() };
    t.step(150);
    const stayed = o.vehicleTile().x === at.x && o.vehicleTile().y === at.y && !o.vehicle.moving;
    // Another direction, with the first still held.
    t.input.down = true; t.input.pressed.down = true;
    t.step(15);
    const other = o.vehicleTile().y - at.y;
    t.input.down = false;
    t.step(60);
    const still = o.vehicleTile().y > at.y;
    // Let go and pressed again.
    t.input.up = false; t.step(1);
    const from = o.vehicleTile().y;
    t.input.up = true; t.input.pressed.up = true;
    t.step(8);
    const again = o.vehicle.moving || o.vehicleTile().y < from;
    return { mode, burned, stayed, other, still, again };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.equal(r.mode, 'overworld');
  assert.ok(r.burned && r.stayed && r.other > 0 && r.still && r.again, JSON.stringify(r));
});

// At Soltaris with both parties in and nothing thrown: party B on the map.
const AT_SOLTARIS = `
  const t = window.throme, so = t.soltaris, press = (k) => { t.input.pressed[k] = true; t.step(1); };
  const settle = () => { for (let i = 0; i < 400 && (so.scene || t.mode === 'story'); i++) { if (t.mode === 'story') t.input.pressed.cancel = true; t.step(2); } };
  t.input.pressed.attack = true; t.step(5);
  t.dev.hooks.fillRoster();
  t.dev.hooks.jumpTo(25); // the arrival
  for (let i = 0; i < 2000 && t.mode !== 'split'; i++) { t.input.pressed.cancel = true; t.step(2); }
  t.splitGo();
  for (let i = 0; i < 2000 && (so.scene || !t.otherSquad || t.mode !== 'overworld'); i++) t.step(2);
  const city = (area) => so.cityFor(area);
  // In an office: its cabinet knocked over, by a blow; and walking out of an end of it.
  const knockOver = () => { const c = t.world.beasts.find((b) => b.kind === 'cabinet'); t.player.x = c.x - 30; t.world.damageHunter(c, 1, false, 'melee'); };
  const walk = (dir) => { t.player.x = dir === 'left' ? 30 : t.level.exitX + 2; t.input[dir] = true; for (let i = 0; i < 100; i++) { t.player.invulnerable = 60; t.step(1); if (i > 60) t.input[dir] = false; } };
  const use = (area) => { so.vehicle.invulnerable = 9999; so.parkAt(city(area)); press('attack'); };
`;

test('inside Soltaris each release opens a blast door for the other party and lights what is past it; Genesis speaks at the fourth; both overrides thrown bring the parties together at the last hub; it is saved', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(`(() => {
    ${AT_SOLTARIS}
    const out = { mode: t.mode, beat: t.story.beat.id, lit: [...so.lit].sort().join(), dark: !so.cityFor('release_b1').revealed, shut: so.solidAt(13, 58) && so.solidAt(14, 58) };
    use('release_b0');
    out.scene = so.scene && so.scene.kind;
    settle();
    out.first = { open: !so.solidAt(13, 58) && !so.solidAt(14, 58), lit: [...so.lit].sort().join(), shown: city('release_a1').revealed, mine: so.solidAt(16, 13) };
    // The rest, going back and forth. Genesis speaks at the fourth.
    press('squad'); use('release_a0'); settle(); use('release_a1');
    settle();
    press('squad'); use('release_b1');
    for (let i = 0; i < 400 && t.mode !== 'story'; i++) t.step(2);
    out.speaks = tells(WORDS.GENESIS.feint);
    // It speaks with the view still on the door, and then the view goes back.
    const onDoor = { ...so.scene.cam };
    out.during = [so.scene.kind, so.scene.back, !so.solidAt(so.scene.ship.x, so.scene.ship.y)];
    for (let i = 0; i < 400 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(1); }
    out.after = [t.mode, !!so.scene && so.scene.back, !!so.scene && Math.hypot(so.scene.cam.x - onDoor.x, so.scene.cam.y - onDoor.y) < 40];
    settle();
    press('squad');
    out.over = t.mode;
    settle();
    use('office_a1'); t.step(60);
    knockOver();
    walk('right');
    out.office = [t.mode, city('office_a1').cleared];
    use('release_a2'); settle();
    press('squad'); use('release_b2'); settle();
    // An override is a fight, with more coming all the time, to the console at the end.
    const fight = (area) => {
      use(area); t.step(60);
      const seen = [t.mode, t.level.kind];
      for (let i = 0; i < 500; i++) { t.player.invulnerable = 60; t.step(1); }
      seen.push(t.world.beasts.some((b) => b.kind === 'builder'));
      t.player.x = t.level.terminal.x; t.player.y = 170; t.step(2);
      seen.push(t.mode, t.choice.length);
      return seen.join();
    };
    // Not while a release on its own side is not pulled: the others could not get to theirs.
    so.thrown.splice(so.thrown.indexOf('b2'), 1);
    out.short = fight('entry_b');
    t.choose(0); t.step(2);
    out.sent = [t.mode, so.overrides.length];
    so.thrown.push('b2');
    // Then it can be, or not yet; the fight is not there again.
    use('entry_b');
    out.fightB = [t.mode, t.choice.length].join();
    t.choose(1); t.step(2);
    out.free = [t.mode, so.overrides.length];
    press('squad'); press('squad');
    use('entry_b'); t.choose(0); t.step(1);
    out.held = [t.mode, tells(WORDS.GENESIS.held), t.story.beat.id];
    settle();
    const theirs = () => so.vehicleTile().y > 36;
    out.on = [t.mode, theirs()]; // on with the other party, and no going back
    press('squad'); t.step(5);
    out.on.push(theirs(), t.otherSquad.length);
    out.fightA = fight('entry_a');
    t.choose(0); t.step(1);
    out.together = [t.story.beat.id, tells(WORDS.BEATS.regroup.pages)];
    settle();
    out.hub = [t.mode, t.hubMenu[0].label, t.otherSquad];
    out.places = t.hubMenu.map((m) => m.label).join();
    t.input.pressed.cancel = true; t.step(2);
    t.save();
    sessionStorage.setItem('keepSave', '1');
    return out;
  })()`);
  await page.reload();
  await page.waitForFunction(() => window.throme && window.throme.mode === 'title', null, { polling: 50 });
  const loaded = await page.evaluate(() => {
    const t = window.throme, so = t.soltaris;
    t.input.pressed.attack = true; t.step(5);
    const out = { thrown: so.thrown.length, overrides: so.overrides.join(), lit: so.lit.size, office: so.cityFor('office_a1').cleared, beat: t.story.beat.id, mode: t.mode, other: t.otherSquad };
    so.vehicle.invulnerable = 999;
    so.parkAt(so.cityFor('entry_b'));
    t.input.pressed.attack = true; t.step(2);
    out.hub = [t.mode, t.hubMenu[0].label].join();
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, {
    mode: 'overworld', beat: 'arrival', lit: 'a0,b0', dark: true, shut: true, scene: 'door',
    first: { open: true, lit: 'a0,a1,b0', shown: true, mine: true },
    speaks: true, during: ['door', false, true], after: ['overworld', true, true], over: 'overworld', office: ['overworld', true],
    short: 'level,override,true,choice,1', sent: ['overworld', 0], fightB: 'choice,2', free: ['overworld', 0], on: ['overworld', true, true, 4], held: ['story', true, 'arrival'], fightA: 'level,override,true,choice,2',
    together: ['regroup', true], hub: ['village', WORDS.VILLAGE.toCore, null],
    places: ['toCore', 'roster', 'identify', 'assign', 'heal', 'leave'].map((k) => WORDS.VILLAGE[k]).join(),
  });
  assert.deepEqual(loaded, { thrown: 6, overrides: 'b,a', lit: 8, office: true, beat: 'regroup', mode: 'overworld', other: null, hub: `village,${WORDS.VILLAGE.toCore}` });
});

test('Genesis: its plates stop shots and blows, Jasper tears one off and another grows in five seconds; a lost party is followed by the next with half its damage back; beaten, it is the ending', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(`(() => {
    const t = window.throme, out = {};
    t.input.pressed.attack = true; t.step(5);
    t.dev.hooks.fillRoster();
    t.dev.hooks.jumpTo(26);
    const skip = (to) => { for (let i = 0; i < 800 && t.mode !== to; i++) { t.input.pressed.cancel = true; t.step(1); } };
    skip('village');
    t.enterCore(); skip('level'); t.step(40);
    const w = t.world, p = t.player, core = w.core(), plates = () => w.beasts.filter((b) => b.kind === 'plate' && b.state === 'orbit' && !b.grip && !b.thrown);
    const cx = core.x + 16, cy = core.y + 16;
    const quiet = (n) => { for (let i = 0; i < n; i++) { core.wait = 99; core.seen = null; core.floorWait = 999; p.invulnerable = 60; t.step(1); } };
    out.music = t.music.wanted;
    out.party = t.party.length;
    out.plates = plates().length;
    // A shot straight at a plate, and one through a gap.
    const shoot = (a) => {
      const hp = core.hp;
      w.addShot({ kind: 'needle', x: cx + Math.cos(a) * 44, y: cy + Math.sin(a) * 44, vx: -Math.cos(a) * 6, vy: -Math.sin(a) * 6, life: 60, color: '#fff', damage: 1, ignoresArmour: true });
      quiet(10);
      return hp - core.hp;
    };
    out.stopped = shoot(plates()[0].angle + 0.04);
    out.through = shoot(plates()[0].angle + Math.PI / 4 + 0.04);
    // Jasper, from the platform beside it.
    if (p.character.id !== 'jasper') p.setCharacter(t.characters.find((c) => c.id === 'jasper'), w);
    p.x = 66; p.y = 144 - p.h; quiet(5);
    t.input.attack = true; quiet(12);
    out.torn = [p.held && p.held.kind, plates().length];
    quiet(20);
    t.input.attack = false; quiet(150);
    out.stillGone = plates().length;
    quiet(180);
    out.grown = plates().length;
    // The floor, live.
    p.setCharacter(t.characters.find((c) => c.id === 'atlas'), w);
    w.shots = []; p.x = 30; p.y = 208 - p.h; p.vy = 0; p.invulnerable = 0;
    p.health.atlas = 20;
    w.live = { t: 79 }; core.wait = 99; t.step(3);
    out.floor = p.hp < 20;
    // The whole party lost: whoever is outside goes in, and it has half of what it had lost back.
    w.live = null; w.beams = []; w.shots = [];
    core.hp = 100;
    const first = t.party.map((c) => c.id);
    for (let i = 0; i < 8 && t.party.some((c) => first.includes(c.id)); i++) {
      core.wait = 999;
      p.invulnerable = 0; p.health[p.character.id] = 1; p.hurt(99, 1);
      for (let k = 0; k < 400; k++) { if (t.menu.open) t.input.pressed.attack = true; t.step(1); if (t.party.length && !t.party.some((c) => first.includes(c.id))) break; }
    }
    t.step(100);
    out.next = [t.mode, t.party.length, t.party.some((c) => first.includes(c.id)), t.world === w, core.hp === 100 + (core.maxHp - 100) / 2];
    // Beaten.
    p.invulnerable = 9999;
    w.damageHunter(core, 999, true, 'needle');
    out.boss = w.boss();
    for (let i = 0; i < 400 && t.mode === 'level'; i++) t.step(1);
    out.release = [t.mode, t.story.beat.id];
    skip('ending');
    out.end = [t.mode, t.ending.name];
    return out;
  })()`);
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, {
    music: 'genesis', party: 4, plates: 4, stopped: 0, through: 1, torn: ['plate', 3], stillGone: 3, grown: 4, floor: true,
    next: ['level', 4, false, true, true], boss: null, release: ['story', 'release'], end: ['ending', 'star'],
  });
});

test('who stays to cast the anti-crystal: everyone else offers, the first in line settles it and is not on the hill; alone there is no argument, and the hill is empty', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(async () => {
    const t = window.throme, { FAREWELL, BEATS } = await import('/src/text.js'), { wrapText } = await import('/src/font.js');
    t.input.pressed.attack = true; t.step(5);
    const last = Object.keys(BEATS).indexOf('release');
    // Genesis beaten with only `ids` alive: who spoke, in order, who settled it, and who is on the hill.
    const play = (ids) => {
      t.dev.hooks.fillRoster(); t.dev.hooks.healAll();
      for (const c of t.characters) if (!ids.includes(c.id)) t.fallen.add(c);
      t.dev.hooks.jumpTo(last);
      const modes = [];
      const skip = () => { t.input.pressed.cancel = true; t.step(1); };
      skip(); // Genesis's own pages
      const words = t.pageWords, flat = (text) => wrapText(text, 52).join(' ');
      const at = (table) => words.flatMap((w) => Object.keys(table).filter((id) => flat(table[id]) === w));
      const out = { offers: at(FAREWELL.offers).join(), settles: at(FAREWELL.settles).join() };
      for (let i = 0; i < 2000 && t.mode !== 'ending'; i++) { if (modes[modes.length - 1] !== t.mode) modes.push(t.mode); if (t.mode === 'story') skip(); else t.step(1); }
      out.modes = modes.join();
      out.hill = t.ending.party.map((c) => c.id).sort().join();
      t.dev.hooks.toHub();
      return out;
    };
    const out = {
      three: play(['malloc', 'judas', 'jasper']), two: play(['judas', 'alan']), all: play(t.characters.map((c) => c.id)),
      order: ['thomas', 'atlas', 'michael', 'malloc', 'burke', 'judas'].map((id, i, line) => play([...line.slice(i), 'alan']).settles).join(),
      one: play(['alan']),
    };
    // Every page fits between its heading and the marks at the foot of it.
    const name = WORDS.NAMES.michael, fill = (x) => (typeof x === 'function' ? x(name) : x);
    const partings = Object.values(FAREWELL.goodbyes).map(fill).sort((a, b) => b.length - a.length).slice(0, FAREWELL.goodbyesToAPage).join('\n\n');
    out.tall = [partings, FAREWELL.gather, FAREWELL.argue, FAREWELL.leave, ...FAREWELL.cast, ...FAREWELL.alone, ...FAREWELL.after, ...Object.values(FAREWELL.offers), ...Object.values(FAREWELL.settles)]
      .map(fill).filter((text) => wrapText(text, 52).length > 11);
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, {
    three: { offers: 'judas,malloc', settles: 'jasper', modes: 'story,voyage,story', hill: 'judas,malloc' },
    two: { offers: 'alan', settles: 'judas', modes: 'story,voyage,story', hill: 'alan' },
    all: { offers: 'alan,judas,burke,malloc,michael,atlas,thomas', settles: 'jasper', modes: 'story,voyage,story', hill: 'alan,atlas,burke,judas,malloc,michael,thomas' },
    order: 'thomas,atlas,michael,malloc,burke,judas',
    one: { offers: '', settles: '', modes: 'story', hill: '' },
    tall: [],
  });
});

test('Atlas can climb the ring round Genesis from the floor to the top, and his sword reaches the core from beside it', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(`(() => {
    const t = window.throme, I = t.input;
    I.pressed.attack = true; t.step(5);
    t.dev.hooks.fillRoster(); t.dev.hooks.jumpTo(26);
    t.enterCore(); for (let i = 0; i < 800 && t.mode !== 'level'; i++) { I.pressed.cancel = true; t.step(1); }
    t.step(40);
    const p = t.player, core = t.world.core(), up = [];
    p.setCharacter(t.characters.find((c) => c.id === 'atlas'), t.world);
    const go = (x, y) => {
      if (y === 48) for (let i = 0; i < 60 && p.x + p.w / 2 < 76; i++) { p.invulnerable = 60; core.wait = 99; core.floorWait = 999; core.seen = null; I.right = true; t.step(1); } // to the edge first
      for (let i = 0; i < 400; i++) {
        core.wait = 99; core.floorWait = 999; core.seen = null; p.invulnerable = 60;
        const dx = x - (p.x + p.w / 2), near = x === 128 ? 26 : 7;
        I.right = dx > near; I.left = dx < -near; I.jump = true; if (p.onGround) I.jumpPressed = true;
        t.step(1);
        if (p.onGround && Math.abs(p.y + p.h - y) < 1) { I.left = I.right = I.jump = false; return true; }
      }
      return false;
    };
    for (const [x, y] of [[32, 176], [64, 144], [48, 112], [64, 80], [128, 48]]) up.push(go(x, y));
    p.x = 74; p.y = 144 - p.h; p.vx = p.vy = 0; p.facing = 1;
    for (const b of t.world.beasts) if (b.kind === 'plate') b.hp = 0;
    const hp = core.hp;
    for (let i = 0; i < 40; i++) { core.wait = 99; core.seen = null; core.floorWait = 999; p.invulnerable = 60; I.attack = i < 5; t.step(1); }
    return { up, cut: hp - core.hp > 0 };
  })()`);
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, { up: [true, true, true, true, true], cut: true });
});

test('a passage is gone into and left by either end; a searchlight that finds the party is a fight; losing either party at Soltaris is the end, and the save is kept', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(`(() => {
    ${AT_SOLTARIS}
    const out = {}, tile = () => { const v = so.vehicleTile(); return [v.x, v.y].join(); };
    const at = (area) => [city(area).x, city(area).y].join();
    const walkOut = (dir) => {
      t.player.x = dir === 'left' ? 30 : t.level.exitX + 2; t.player.invulnerable = 999;
      t.step(5);
      const still = t.mode;
      t.input[dir] = true; t.step(60); t.input[dir] = false; t.step(40);
      return still;
    };
    for (const [area, dir, far] of [['pass_b_p', 'right', 'pass_b_q'], ['pass_b_q', 'left', 'pass_b_p'], ['pass_b_r', 'left', 'pass_b_s'], ['pass_b_p', 'left', 'pass_b_p']]) {
      t.enterPassage(area);
      const spawn = t.player.x < t.level.pixelWidth / 2 ? 'left' : 'right';
      const still = walkOut(dir);
      out[area + dir] = [spawn, still, t.mode, tile() === at(far)].join();
    }
    // Two lights to each of the eight parts, which wander at the forks and never go through a wall.
    const roam = so.lights.map((l) => ({ l, seen: new Set() }));
    for (const s of ['a1', 'a2', 'b1', 'b2']) so.lit.add(s);
    so.vehicle.invulnerable = 99999;
    let inWall = 0, closest = Infinity;
    for (let i = 0; i < 6000; i++) {
      so.updateLights();
      for (const a of so.lights) for (const b of so.lights) if (a !== b) closest = Math.min(closest, Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r);
      for (const { l, seen } of roam) { const x = Math.floor(l.x / 16), y = Math.floor(l.y / 16); seen.add(x + ',' + y); if (so.spec.solid.has(so.get(x, y))) inWall++; }
    }
    out.apart = closest > -3; // they bounce off each other: a touch, and no more
    out.lights = [so.lights.length, inWall, roam.every(({ seen }) => seen.size > 30)];
    for (const s of ['a1', 'a2', 'b1', 'b2']) so.lit.delete(s);
    // A light, once its section is lit.
    use('release_b0'); settle();
    t.input.pressed.squad = true; t.step(2);
    const l = so.lights.find((k) => k.section === 'a1');
    so.vehicle.invulnerable = 0;
    so.parkAt({ x: Math.floor(l.x / 16), y: Math.floor(l.y / 16) });
    t.step(60);
    out.spotted = [t.mode, t.level.name];
    out.panels = t.world.beasts.filter((b) => b.kind === 'panel').length;
    out.fabricators = t.world.beasts.filter((b) => b.kind === 'fabricator').map((b) => (b.x < t.player.x ? 'left' : 'right')).join();
    for (const c of [...t.party]) { t.player.invulnerable = 0; t.player.hurt(999, 1); t.step(200); if (t.menu.open) { t.input.pressed.attack = true; t.step(200); } }
    out.lost = t.mode;
    out.saved = Object.keys(localStorage).length > 0;
    return out;
  })()`);
  await close();
  // The same again, and the other of the two parties lost.
  const second = await open();
  r.other = await second.page.evaluate(`(() => {
    ${AT_SOLTARIS}
    t.enterPassage('pass_b_p');
    t.step(5);
    const theirs = t.otherSquad.length;
    for (const c of [...t.party]) { t.player.invulnerable = 0; t.player.hurt(999, 1); t.step(200); if (t.menu.open) { t.input.pressed.attack = true; t.step(200); } }
    return [t.mode, theirs > 0, Object.keys(localStorage).length > 0];
  })()`);
  await second.close();
  errors.push(...second.errors);
  assert.deepEqual(errors, []);
  assert.deepEqual(r, {
    pass_b_pright: 'left,level,overworld,true', pass_b_qleft: 'right,level,overworld,true', pass_b_rleft: 'right,level,overworld,true', pass_b_pleft: 'left,level,overworld,true',
    spotted: ['level', WORDS.PLACES.spotted], panels: 4, fabricators: 'left,right', apart: true, lights: [16, 0, true], lost: 'gameover', saved: true, other: ['gameover', true, true],
  });
});

test('Soltaris: doors are set into walls and look alike, sealed ones never open, the light does not reach into one; an office can be left as it was, and is finished when its cabinet goes over', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(`(() => {
    ${AT_SOLTARIS}
    const out = {}, tile = () => { const v = so.vehicleTile(); return [v.x, v.y].join(); };
    const nooks = so.cities.filter((c) => c.nook);
    const beside = (c) => [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dy]) => !so.solidAt(c.x + dx, c.y + dy));
    out.set = nooks.every((c) => beside(c).filter(Boolean).length === 1 && beside(c)[c.dir]); // hallway on the side it opens on, and no other
    out.kinds = ['sealed', 'office', 'passage', 'flips'].map((k) => nooks.filter((c) => c[k]).length);
    out.names = [...new Set(nooks.filter((c) => !c.flips).map((c) => c.name))].join();
    const looks = (k) => [...new Set(nooks.filter((c) => c[k]).map((c) => so.spec.tileFor(c) - c.dir))].join();
    out.alike = looks('office') === looks('passage') && looks('office') !== looks('sealed');
    use(nooks.find((c) => c.sealed && c.section === 'b0').area); t.step(60);
    out.sealed = t.mode;
    // Caught in the hallway, and not in the doorway beside it.
    so.lit.add('b1');
    for (const c of nooks) if (c.section === 'b1') so.reveal(c.area);
    const l = so.lights.find((k) => k.section === 'b1'), door = city('office_b1');
    const caught = (x, y) => { so.vehicle.invulnerable = 0; so.parkAt({ x, y }); l.x = l.to.x = x * 16 + 8; l.y = l.to.y = y * 16 + 8; l.speed = 0; return so.updateLights() === l; };
    const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][door.dir];
    out.light = [caught(door.x + dx, door.y + dy), caught(door.x, door.y)];
    so.vehicle.invulnerable = 9999;
    // In, a look round, and out again: nothing has changed.
    use('office_b0'); t.step(60);
    out.inside = [t.mode, t.level.name, t.world.beasts.some((b) => b.kind === 'fabricator')];
    walk('right'); // the door at that end is shut
    out.shut = t.mode;
    walk('left');
    out.left = [t.mode, city('office_b0').cleared, tile() === [city('office_b0').x, city('office_b0').y].join()];
    use('office_b0'); t.step(60);
    const raw = t.crystal.raw, medical = t.crystal.sorted.medical;
    t.world.beasts = t.world.beasts.filter((b) => b.kind === 'cabinet');
    t.world.conduits = [];
    knockOver(); t.step(1);
    out.done = city('office_b0').cleared; // from the moment it goes over
    t.step(60);
    out.spilt = [t.world.crystals.length, t.world.crystals.every((c) => c.medical)];
    for (const c of [...t.world.crystals]) { t.player.x = c.x; t.player.y = 208 - t.player.h; t.step(3); }
    out.crystal = [t.crystal.raw - raw, t.crystal.sorted.medical - medical];
    walk('right');
    out.out = t.mode;
    use('office_b0'); t.step(60);
    out.again = t.mode;
    t.save();
    sessionStorage.setItem('keepSave', '1');
    return out;
  })()`);
  await page.reload();
  await page.waitForFunction(() => window.throme && window.throme.mode === 'title', null, { polling: 50 });
  const loaded = await page.evaluate(() => {
    const t = window.throme, so = t.soltaris;
    t.input.pressed.attack = true; t.step(5);
    return { office: so.cityFor('office_b0').cleared };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, {
    set: true, kinds: [32, 6, 8, 6], names: WORDS.PLACES.door, alike: true, sealed: 'overworld', light: [true, false],
    inside: ['level', WORDS.PLACES.office, true], shut: 'level', left: ['overworld', false, true],
    done: true, spilt: [3, true], crystal: [3, 3], out: 'overworld', again: 'overworld',
  });
  assert.deepEqual(loaded, { office: true });
});

test('Soltaris: neither leader can be killed while the party is in two, the kit bearer or Thomas; an arrow keeps to the override of the half the party is in, and each half has its colour', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(`(() => {
    ${AT_SOLTARIS}
    const out = {};
    const die = () => { t.player.invulnerable = 0; t.player.hurt(999, 1); for (let i = 0; i < 200 && !t.menu.open && t.mode === 'level'; i++) t.step(1); };
    const pick = () => { t.input.pressed.attack = true; t.step(150); };
    const lead = (id) => {
      const area = id === 'thomas' ? 'pass_a_r' : 'pass_b_p';
      t.enterPassage(area); t.step(30);
      const c = t.characters.find((k) => k.id === id);
      t.player.revive(c, t.world);
      die();
      const got = [t.menu.open, [...t.fallen].some((k) => k.id === id), t.party.some((k) => k.id === id), t.player.health[id]];
      pick();
      got.push(t.player.character.id !== id && !t.player.dead);
      t.player.x = 30; t.input.left = true; for (let i = 0; i < 100; i++) { t.player.invulnerable = 60; t.step(1); if (i > 60) t.input.left = false; }
      const other = t.party.find((k) => k.id !== id && k.id !== t.player.character.id);
      return [...got, t.mode, other.id];
    };
    out.kit = t.kitHolder;
    const b = lead(t.kitHolder);
    out.b = b.slice(0, 6);
    // Anyone else can be.
    t.enterPassage('pass_b_p'); t.step(30);
    t.player.revive(t.characters.find((k) => k.id === b[6]), t.world);
    die(); 
    out.other = [...t.fallen].map((k) => k.id).join() === b[6];
    pick();
    t.player.x = 30; t.input.left = true; for (let i = 0; i < 100; i++) { t.player.invulnerable = 60; t.step(1); if (i > 60) t.input.left = false; }
    // What the map is told to point to.
    const points = [], draw = so.draw;
    so.draw = function (ctx, goal, to) { points.push(to && { ...to }); return draw.call(this, ctx, goal, to); };
    const pointing = () => { points.length = 0; so.vehicle.invulnerable = 9999; t.step(1); return points.at(-1); };
    so.parkAt({ x: 20, y: 6 });
    const north = pointing();
    out.north = [north.x === city('entry_b').x, north.y > city('entry_b').y, north.colour];
    so.parkAt({ x: 20, y: 65 });
    const south = pointing();
    out.south = [south.x === city('entry_a').x, south.y < city('entry_a').y, south.colour];
    out.shown = (() => { so.reveal('entry_a'); return pointing().y === city('entry_a').y; })();
    so.draw = draw;
    const trims = (y0, y1) => { const s = new Set(); for (let y = y0; y < y1; y++) for (let x = 0; x < 40; x++) { const id = so.get(x, y); if (id >= 43) s.add(Math.floor((id - 43) / 6)); } return [...s].join(); };
    out.trims = [trims(0, 36), trims(36, 72)];
    so.vehicle.invulnerable = 9999;
    press('squad'); t.step(20);
    out.a = lead('thomas').slice(0, 6);
    return out;
  })()`);
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, {
    kit: 'malloc', b: [true, false, true, 1, true, 'overworld'], other: true,
    north: [true, true, '#8ac4ff'], south: [true, true, '#ff8a7a'], shown: true, trims: ['1', '0'],
    a: [true, false, true, 1, true, 'overworld'],
  });
});

test('Soltaris: an override held is held in a saved game', async () => {
  const { page, errors, close } = await open();
  const load = async () => {
    await page.reload();
    await page.waitForFunction(() => window.throme && window.throme.mode === 'title', null, { polling: 50 });
    return page.evaluate(() => {
      const t = window.throme, so = t.soltaris;
      t.input.pressed.attack = true; t.step(5);
      const south = () => so.vehicleTile().y > 36, out = [t.mode, south(), so.overrides.join(), so.thrown.length];
      so.vehicle.invulnerable = 9999;
      t.input.pressed.squad = true; t.step(5);
      return [...out, south(), so.idle.x === so.cityFor('entry_b').x && so.idle.y === so.cityFor('entry_b').y];
    });
  };
  await page.evaluate(`(() => {
    ${AT_SOLTARIS}
    for (const id of ['b0', 'a0', 'a1', 'b1', 'a2', 'b2']) { use('release_' + id); settle(); }
    use('entry_b'); t.step(60);
    t.player.x = t.level.terminal.x; t.player.y = 170; t.step(2);
    t.choose(0); settle(); t.step(5);
    t.save();
    sessionStorage.setItem('keepSave', '1');
  })()`);
  const held = await load();
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(held, ['overworld', true, 'b', 6, true, true]);
});

test('the assemblers: one that falls lies there with its health over again, a mender gets it up, a fabricator makes drones and keeps off, nothing stops a panel, a conduit blows and hurts them too', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(`(() => {
    ${AT_SOLTARIS}
    t.enterPassage('pass_b_p');
    const w = t.world, p = t.player, out = {};
    const safe = (n) => { for (let i = 0; i < n; i++) { p.invulnerable = 60; t.step(1); } };
    const only = (...kinds) => { w.beasts = []; for (const [k, x] of kinds) { w.addBeast(k, x, 208); } return w.beasts; };
    w.conduits = [];
    safe(30);
    let [b] = only(['builder', 200]);
    const max = b.maxHp;
    w.damageHunter(b, 99, false, 'melee'); safe(2);
    out.falls = [w.beasts.includes(b), b.state, b.hp === max];
    w.damageHunter(b, max - 1, false, 'melee'); safe(2);
    out.holds = b.state;
    w.damageHunter(b, 1, false, 'melee'); safe(2);
    out.gone = !w.beasts.includes(b);
    let m;
    [b, m] = only(['builder', 200], ['mender', 300]);
    w.damageHunter(b, 99, false, 'melee'); safe(240);
    out.mended = [b.state !== 'wreck', b.hp === max, m.hp === m.maxHp];
    const [f] = only(['fabricator', p.x + 60]);
    const from = f.x - p.x;
    f.state = 'chase';
    safe(400);
    out.fabricator = [f.x - p.x > from, w.beasts.some((o) => o.kind === 'drone')];
    let swarm = 0;
    for (let i = 0; i < 1200; i++) { p.invulnerable = 60; t.step(1); swarm = Math.max(swarm, w.beasts.filter((o) => o.kind === 'drone').length); }
    out.swarm = swarm; // a full one, though there are more of them than CROWD lets a panel add to
    const [panel] = only(['panel', p.x + 40]);
    Object.assign(panel, { brood: ['builder', 'builder'], delay: null });
    out.wall = w.damageHunter(panel, 5, false, 'melee');
    safe(5);
    out.rattles = panel.state;
    out.stops = [w.damageHunter(panel, 99, false, 'melee'), w.targets().includes(panel)];
    safe(100);
    out.stops.push(w.beasts.some((o) => o.kind === 'builder'));
    const [open_] = only(['panel', p.x + 40]);
    Object.assign(open_, { brood: ['builder', 'mender'], delay: null });
    safe(150);
    out.poured = w.beasts.map((o) => o.kind).join(); // one, and the next a good while after
    safe(80);
    out.poured += ' ' + w.beasts.map((o) => o.kind).join();
    // A builder's bolt: it reaches three tiles, and a block, or being further off, stops it.
    const bolt = (px, bx) => {
      const [z] = only(['builder', bx]);
      p.x = px; p.y = 208 - p.h; p.vx = p.vy = 0; p.health[p.character.id] = p.character.maxHealth;
      z.facing = -1; z.state = 'charging'; z.timer = 4;
      const was = p.hp;
      p.invulnerable = 0; t.step(6);
      return was - p.hp;
    };
    out.bolt = [bolt(100, 145), bolt(100, 190), bolt(205, 245)]; // in reach; too far; the block at tile 14 between
    // Its torch, from on top of a block two high: down on whoever is standing or crouching beside it, not on somebody further off.
    const over = (px, crouch) => {
      const [z] = only(['builder', 226]);
      z.y = 176 - z.h; z.facing = -1; z.state = 'windup'; z.timer = 3; z.onGround = true;
      p.x = px; p.vx = p.vy = 0; p.health[p.character.id] = p.character.maxHealth; p.y = 208 - p.h;
      t.input.down = crouch; p.invulnerable = 60; t.step(1);
      const was = p.hp;
      p.invulnerable = 0; t.step(4); t.input.down = false; t.step(2);
      return was - p.hp;
    };
    for (const y of [11, 12]) t.level.set(t.level.fg, 14, y, 149); // the block at tile 14, made two high
    out.over = [over(206, false), over(206, true), over(170, false)];
    t.level.set(t.level.fg, 14, 11, 0);
    const [far] = only(['builder', 145]);
    p.x = 100; far.state = 'chase'; far.zapWait = 1; far.onGround = true; safe(3);
    out.charges = far.state;
    // The fabricator's shock: whoever is close when it goes, over it too, and not whoever has backed off.
    const shock = (px, up) => {
      const [f2] = only(['fabricator', 100]);
      p.x = px; p.y = 208 - p.h - up; p.vx = p.vy = 0; p.health[p.character.id] = p.character.maxHealth;
      f2.state = 'shock'; f2.shock = 2;
      const was = p.hp;
      p.invulnerable = 0; t.step(3);
      return was - p.hp;
    };
    out.shock = [shock(138, 0), shock(108, 40), shock(190, 0)];
    // A rigger: over whoever is standing still, down on them, and back up.
    let [r1] = only(['rigger', 160]);
    r1.y = 64; r1.state = 'chase';
    p.x = 100; p.y = 208 - p.h; p.vx = p.vy = 0; p.health[p.character.id] = p.character.maxHealth;
    const whole = p.hp, seen = new Set();
    for (let i = 0; i < 200 && p.hp === whole; i++) { p.invulnerable = 0; t.step(1); seen.add(r1.state); }
    out.rigger = [[...seen].join(), whole - p.hp];
    for (let i = 0; i < 300 && r1.state !== 'chase'; i++) safe(1);
    out.rigger.push(r1.state, r1.y);
    // It gets in front of someone who keeps going, on the ground or in the air, from behind them, and does not let them by; and then it goes back up.
    for (let x = 3; x < 93; x++) for (let y = 4; y < 13; y++) t.level.set(t.level.fg, x, y, 0); // nothing in the way
    out.blocks = [208 - p.h, 130, 70].map((y) => {
      const [g] = only(['rigger', 60]);
      g.y = 64; g.state = 'chase';
      p.x = 100;
      const run = (until) => { for (let i = 0; i < 500 && !until(); i++) { p.invulnerable = 60; p.y = y; p.vy = 0; p.vx = 2.2; t.step(1); } };
      run(() => g.state === 'hang');
      const ahead = g.x > p.x + p.w, at = g.x;
      run(() => g.state !== 'hang');
      return ahead && p.x + p.w <= at + 1 && p.x > at - 60 && g.state === 'climb';
    }).join();
    p.x = 100; p.y = 208 - p.h; p.vx = 0;
    // They come out of a duct in the ceiling, and stay up there.
    const [duct] = only(['panel', 160]);
    Object.assign(duct, { roof: true, w: 24, h: 10, y: 64, brood: ['rigger'], delay: 0 });
    safe(95);
    out.duct = w.beasts.filter((o) => o.kind === 'rigger').map((o) => o.y).join();
    safe(5);
    const [c] = only(['builder', p.x + 20]);
    w.conduits = [{ x: p.x + 20, top: 64, bottom: 208, bulbs: [100, 172], state: 'quiet', t: 0 }];
    t.step(5);
    out.fuse = w.conduits[0].state;
    const hp = p.hp;
    p.x = 20; p.invulnerable = 0; c.x = w.conduits[0].x; c.state = 'recover'; c.timer = 200;
    t.step(60);
    out.blown = [w.conduits[0].state, c.state, p.hp === hp];
    // What it does to a machine is its own, however angry whoever is on screen is.
    const [big] = only(['fabricator', 160]);
    const blast = (rage) => { p.rage = rage; big.hp = 40; w.conduits = [{ x: big.x + big.w / 2, top: 64, bottom: 208, bulbs: [big.y + big.h / 2], state: 'fuse', t: 999 }]; w.updateConduits(p); return 40 - big.hp; };
    out.fixed = blast(0) === blast(100);
    p.rage = 0;
    // It goes at any height, and both bulbs together, so nobody is over it or between them.
    w.beasts = [];
    out.tall = [66, 122, 208 - p.h].map((y) => {
      w.conduits = [{ x: 110, top: 64, bottom: 208, bulbs: [100, 172], state: 'quiet', t: 0 }];
      p.health[p.character.id] = p.character.maxHealth;
      const was = p.hp;
      for (let i = 0; i < 60; i++) { p.x = 110 - p.w / 2; p.y = y; p.vx = p.vy = 0; p.invulnerable = 0; t.step(1); }
      return was - p.hp;
    }).join();
    return out;
  })()`);
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, {
    falls: [true, 'wreck', true], holds: 'wreck', gone: true, mended: [true, true, true], fabricator: [true, true], swarm: 5,
    wall: 0, rattles: 'rattle', stops: [0, false, true], poured: 'panel,builder panel,builder,mender', bolt: [1, 0, 0], over: [2, 2, 0], charges: 'charging', shock: [3, 3, 0], rigger: ['chase,tell,hang', 3, 'chase', 64], blocks: 'true,true,true', duct: '64', fuse: 'fuse', blown: ['spent', 'wreck', true], fixed: true, tall: '4,4,4',
  });
});

test('Judas presses to a wall two tiles high, not one; up and down climb it, over the top; jump goes up, down or away', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(async () => {
    const { T } = await import('/src/level.js');
    const t = window.throme, p = t.player, I = t.input, TILE = 16, out = {};
    t.dev.hooks.fillRoster();
    t.enterCity(t.overworld.cityFor('ruin1'));
    t.step(40);
    const w = t.world, lv = t.level, floor = 13 * TILE;
    p.setCharacter(t.characters.find((c) => c.id === 'judas'), w);
    // Clear floor, with a column `high` tiles high at tile 10.
    const column = (high) => {
      for (let y = 0; y < 13; y++) for (let x = 0; x < 20; x++) lv.fg[y * lv.width + x] = y >= 13 - high && x === 10 ? T.GROUND : T.EMPTY;
      for (let x = 0; x < 20; x++) lv.fg[13 * lv.width + x] = T.GROUND;
    };
    const free = () => { I.left = I.right = I.up = I.down = I.jump = I.jumpPressed = false; I.pressed = {}; };
    const go = (n) => { w.beasts = []; w.hunters = []; p.invulnerable = 1e6; t.step(n); };
    const foot = () => { free(); p.cling = p.kickLock = p.jumpBuffer = 0; p.x = 8.5 * TILE; p.y = floor - p.h; p.vx = p.vy = 0; go(2); I.right = true; go(20); I.right = false; go(2); };
    const jump = () => { I.jump = I.jumpPressed = true; I.pressed.jump = true; go(1); };
    const up = () => { I.up = I.jumpPressed = true; I.pressed.up = true; go(1); };

    column(1); foot(); out.one = p.cling;
    column(2); foot(); out.two = [p.cling, p.onGround];
    up(); go(60);
    out.top = [p.cling, p.onGround, Math.round(p.y + p.h) === floor - 2 * TILE];

    column(8);
    const hang = () => { foot(); up(); go(40); I.up = false; go(1); };
    hang();
    const y = p.y; go(30);
    out.hangs = [p.cling, p.onGround, p.y === y];
    out.still = p.frame();
    const seen = new Set();
    I.down = true; for (let i = 0; i < 20; i++) { go(1); seen.add(p.frame()); } out.down = [p.cling, p.y > y];
    out.shimmy = [...seen].sort().join();
    out.sheet = p.sprites.judas.width;
    go(60); out.floor = [p.cling, p.onGround, p.crouched];
    hang(); I.left = true; go(1); out.away = p.cling;
    const angle = () => Math.round(Math.atan2(Math.abs(p.vx), Math.abs(p.vy)) * 180 / Math.PI);
    hang(); I.up = true; jump(); out.leapUp = [p.cling, angle(), p.vx < 0, p.vy < 0];
    hang(); I.down = true; jump(); out.leapDown = [p.cling, angle(), p.vx < 0, p.vy > 0];
    hang(); jump(); out.spring = [p.cling, p.vx, p.vy === p.jumpVelocity];
    foot(); jump(); out.ordinary = [p.cling, p.vx, p.vy < -5];
    free();
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, {
    one: 0, two: [1, true], top: [0, true, true], hangs: [1, false, true], still: 13, down: [1, true], shimmy: '15,16', sheet: 18 * 16, floor: [0, true, true], away: 0,
    leapUp: [0, 15, true, true], leapDown: [0, 15, true, true], spring: [0, -2.2, true], ordinary: [0, 0, true],
  });
});

test('Judas is planted while he aims, on the floor or a wall, cannot aim in the air, and can move between shots', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(async () => {
    const { T } = await import('/src/level.js');
    const t = window.throme, p = t.player, I = t.input, TILE = 16, out = {};
    t.dev.hooks.fillRoster();
    t.enterCity(t.overworld.cityFor('ruin1'));
    t.step(40);
    const w = t.world, lv = t.level, floor = 13 * TILE;
    p.setCharacter(t.characters.find((c) => c.id === 'judas'), w);
    for (let x = 0; x < 30; x++) for (let y = 0; y < 14; y++) lv.fg[y * lv.width + x] = y === 13 || (x === 20 && y >= 4) ? T.GROUND : T.EMPTY;
    const go = (n) => { for (let i = 0; i < n; i++) { w.beasts = []; w.hunters = []; p.invulnerable = 1e6; t.step(1); } };
    const shots = () => w.shots.filter((s) => s.kind === 'bullet' && !s.hostile).length;
    const jump = () => { I.jump = I.jumpPressed = true; I.pressed.jump = true; };
    const free = () => { I.left = I.right = I.up = I.down = I.jump = I.jumpPressed = I.attack = false; I.pressed = {}; };
    p.x = 4 * TILE; p.y = floor - p.h; p.vx = p.vy = 0; go(5);

    I.right = true; go(20); I.attack = true; go(8); // walking, then aiming
    const x = p.x; jump(); go(8);
    out.floor = [p.x === x, p.onGround, p.rifleAim > 0];
    I.jump = false; go(12);
    out.fired = [shots(), p.x > x];                 // and off again while the bolt is worked
    free(); go(60);

    jump(); go(2); I.attack = true; go(10);         // in the air
    out.air = [p.onGround, p.rifleAim, shots()];
    free(); go(60);

    p.x = 19 * TILE; p.vx = 0; I.right = true; go(10); I.right = false;
    I.up = I.jumpPressed = true; go(30);            // up the wall, then aiming on it
    I.attack = true; go(1);
    const y = p.y; I.left = true; jump(); go(10);
    out.wall = [p.cling, p.onGround, p.y === y, p.rifleAim > 0];
    I.attack = false; jump(); go(1);
    out.letGo = p.cling;
    free();
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, { floor: [true, true, true], fired: [1, true], air: [false, 0, 0], wall: [1, false, true, true], letGo: 0 });
});

test('one-off crystal never turns up among ordinary unidentified vials, and rage exactly once from the armoury', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, c = t.crystal;
    t.dev.hooks.jumpTo(1);
    for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); }
    t.enterVillage();
    const was = { ...c.powers };
    const got = () => Object.fromEntries(Object.keys(c.powers).map((k) => [k, c.powers[k] - was[k]]));
    c.raw = 3000;
    t.identify();
    const ordinary = got();
    for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); }
    // The armoury's is only ever found after the time skip, when it is Thomas who identifies it.
    t.dev.hooks.jumpTo(13);
    for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); }
    t.enterVillage();
    Object.assign(was, c.powers);
    c.raw = 3; c.sorted.worn = 3;
    t.identify();
    return { ordinary, armoury: got() };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(Object.keys(r.ordinary).filter((k) => r.ordinary[k] === 0).sort(), ['phase', 'rage', 'reflect', 'sapping', 'spring']);
  assert.equal(r.armoury.rage, 1);
  assert.equal(Object.values(r.armoury).reduce((a, b) => a + b, 0), 3);
});

test('a plant thing that cannot get at the party hauls itself up to a platform by its vine, a cut drops it, and it comes down again', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(async () => {
    const { T } = await import('/src/level.js');
    const t = window.throme, p = t.player, TILE = 16, floor = 13 * TILE, out = {};
    t.enterCity(t.molunis.cityFor('greenhouse'));
    t.step(2);
    const w = t.world, lv = t.level;
    const plant = w.beasts.find((b) => b.kind === 'creeper');
    w.beasts = [plant];
    const put = (id, x, up, wide, high) => { for (let i = 0; i < wide; i++) for (let j = 0; j < high; j++) lv.fg[(13 - up - j) * lv.width + x + i] = id; };
    put(T.EMPTY, 0, 1, 40, 12);
    put(T.PLANTER, 12, 1, 1, 5);    // a wall between them, too high to hop
    put(T.TRELLIS, 15, 4, 4, 1);    // two walkways on the plant's side
    put(T.TRELLIS, 19, 7, 4, 1);
    let at = 4 * TILE;
    const go = (n, until = () => false) => {
      for (let i = 0; i < n; i++) {
        p.invulnerable = 1e6; p.x = at; p.y = floor - p.h; p.vx = p.vy = 0;
        t.step(1);
        if (until()) return i;
      }
      return -1;
    };
    const start = () => Object.assign(plant, { x: 17 * TILE, y: floor - plant.h, vx: 0, vy: 0, state: 'charge', vine: null, walked: 0, walkFor: 60, balked: 0, perched: false, stepOff: 0, hp: 16 });
    const up = () => floor - (plant.y + plant.h);
    at = 7 * TILE;
    const seen = new Set();
    for (let i = 0; i < 12; i++) {
      start();
      const n = go(400, () => plant.perched);
      if (n < 0) { out.never = plant.state; break; }
      seen.add(up() / TILE);
      go(5);
      if (!plant.onGround || up() / TILE < 1) out.fell = up();
    }
    out.heights = [...seen].sort().join();
    // Cut on the way up, it drops.
    start();
    go(400, () => plant.state === 'hoist' && plant.vine.held && up() > 2);
    const root = w.vineRoot(plant), v = plant.vine;
    w.strike(root.x + Math.cos(v.angle) * 32 - 6, root.y + Math.sin(v.angle) * 32 - 6, 12, 12, 1, 0, 10, new Set());
    go(30);
    out.cut = [plant.state, plant.perched, up(), plant.hp];
    // In the open it just walks, and never goes up.
    put(T.EMPTY, 12, 1, 1, 5);
    start(); plant.walkFor = 1e6;
    out.open = go(200, () => plant.state === 'heave');
    // Up on a walkway with them below, out of sight behind the wall: down it comes.
    put(T.PLANTER, 12, 1, 1, 5);
    start(); plant.x = 17 * TILE; plant.y = 9 * TILE - plant.h; // as if it started there
    go(3);
    const perched = up();
    go(500, () => plant.onGround && up() === 0);
    out.down = [perched > 0, up()];
    // From a walkway it sets whoever it catches down on the walkway, from
    // below it to either side, even with the plant at the very end of it.
    put(T.EMPTY, 0, 1, 40, 12);
    put(T.TRELLIS, 15, 4, 4, 1);
    p.setCharacter(t.characters.find((c) => c.id === 'atlas'), w); // Jasper's plate would pick him up
    out.yanked = [[15, 11], [15, 21], [18, 11], [18, 23], [16, 17]].map(([from, me]) => {
      start(); plant.x = from * TILE + 1; plant.y = 9 * TILE - plant.h; plant.walkFor = 1; plant.speed = 0;
      at = me * TILE;
      if (go(200, () => plant.vine && plant.vine.reeling) < 0) return 'missed';
      for (let i = 0; i < 60 && plant.vine; i++) { p.invulnerable = 1e6; t.step(1); }
      for (let i = 0; i < 40; i++) { p.invulnerable = 1e6; plant.walked = 0; t.step(1); }
      return p.onGround && Math.round(p.y + p.h) === 9 * TILE;
    });
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, { heights: '4,5,7', cut: ['charge', false, 0, 15], open: -1, down: [true, 0], yanked: [true, true, true, true, true] });
});

test("the greenhouse is gone into from its dome's lower left corner, which the hauler drives onto from the track; the rest of the dome is solid", async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    t.dev.hooks.jumpTo(8);
    skip();
    if (t.mode === 'village') { t.input.pressed.cancel = true; t.step(60); }
    const m = t.molunis, c = m.cityFor('greenhouse'), out = { at: [c.x, c.y] };
    out.dome = [[24, 14], [25, 14], [24, 15], [25, 15]].map(([x, y]) => m.solidAt(x, y));
    out.track = m.get(23, 15) > 27 && m.get(23, 15) <= 42;
    m.bikes.length = 0;
    m.parkAt({ x: 23, y: 15 });
    t.input.right = true; t.step(20); t.input.right = false; t.step(20);
    out.parked = [m.vehicle.x, m.vehicle.y].map((v) => Math.floor(v / 16));
    out.mode = t.mode;
    t.input.pressed.attack = true; t.step(60);
    out.inside = [t.mode, t.level.name];
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.at, [24, 15]);
  assert.deepEqual(r.dome, [true, true, false, true]);
  assert.ok(r.track, 'the track no longer runs up to it');
  assert.deepEqual(r.inside, ['level', WORDS.PLACES.greenhouse], JSON.stringify(r));
});

test('walking up to Burke in the laboratory, or the man in red at planetary defence, ends the area, with no walking out, and his guns go down, and he laughs', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(async () => {
    const t = window.throme, p = t.player, TILE = 16, out = {};
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    t.dev.hooks.jumpTo(8);
    skip();
    const walkTo = (area, from, until) => {
      t.enterCity(t.molunis.cityFor(area));
      t.step(2);
      p.x = from; p.y = 13 * TILE - p.h - 4; p.vx = p.vy = 0;
      let i = 0;
      for (t.input.right = true; i < 300 && !until(); i++) { t.world.beasts = []; p.invulnerable = 1e6; t.step(1); }
      t.input.right = false;
      return p.x + p.w;
    };
    const lab = t.molunis.cityFor('lab');
    const burke = 73 * TILE, at = walkTo('lab', 71 * TILE + 1, () => t.mode === 'story');
    out.lab = [t.mode, at < burke, lab.cleared];
    skip();
    t.step(60);
    out.after = [t.mode, lab.cleared, [...t.recruited].some((c) => (c.id || c) === 'burke')];
    const armed = !t.molunis.disarmed;
    const red = 142 * TILE, by = walkTo('spaceport', 135 * TILE, () => t.mode === 'clear');
    out.port = [t.mode, by < red];
    // The guns one after another, his laugh as the last one drops, and the scene held until it is over.
    const { sfx } = await import('/src/sfx.js'), play = sfx.play, heard = [];
    let n = 0;
    sfx.play = (name, ...a) => { if (name === 'stow' || name === 'laugh') heard.push([name, n]); play.call(sfx, name, ...a); };
    for (; n < 400 && t.mode === 'clear'; n++) t.step(1);
    sfx.play = play;
    const guns = heard.filter(([s]) => s === 'stow').map(([, at]) => at), laughs = heard.filter(([s]) => s === 'laugh').map(([, at]) => at);
    out.scene = [guns.length, guns.every((at, i) => !i || at - guns[i - 1] >= 24), laughs.length, laughs[0] === guns[3], n - laughs[0] >= 70, t.mode];
    t.step(60);
    out.beat = t.story.beat.id;
    skip();
    t.step(30);
    out.guns = [armed, t.mode, t.molunis.disarmed];
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, { lab: ['story', true, false], after: ['overworld', true, true], port: ['clear', true], scene: [4, true, 1, true, true, 'story'], beat: 'beacon', guns: [true, 'overworld', true] });
});

test('the last of the Epsilon in the street drops his crystal and waits on his knees, with the party free to pick it up, until somebody goes up to him and presses attack', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    const attack = () => { t.input.pressed.attack = true; t.step(1); };
    t.dev.hooks.jumpTo(14); // the Epsilon's offer, and the fight
    skip();
    t.step(5);
    const w = t.world, p = t.player, robes = [...w.beasts], floor = t.level.pixelHeight - 2 * 16;
    p.invulnerable = 1e6;
    for (const b of robes) b.crystal = false;
    const last = robes[robes.length - 1];
    last.crystal = true;
    const raw = t.crystal.raw;
    for (const b of robes.slice(0, -1)) { w.damageHunter(b, 999, true); w.damageHunter(b, 999, true); }
    t.step(1);
    // In the open street, with somebody right beside him.
    Object.assign(last, { x: 20 * 16, y: floor - last.h, climb: null });
    p.x = last.x - 14; p.y = floor - p.h;
    w.damageHunter(last, 999, true); w.damageHunter(last, 999, true);
    t.step(2);
    const out = { kneels: w.kneeler === last, dropped: w.crystals.length, gained: t.crystal.raw - raw };
    attack(); // the last swing of the fight is not taken for talking
    out.tooSoon = t.kneeling;
    p.x = 28 * 16; // away from him, and in control
    t.step(600);
    const x = p.x;
    t.input.right = true; t.step(20); t.input.right = false;
    out.free = p.x > x + 10 && t.mode === 'level' && !t.kneeling;
    attack();
    out.far = [t.canTalk, t.kneeling];
    p.x = w.crystals[0].x; p.vx = 0; // over his vial
    p.y = w.crystals[0].y - 20;
    t.step(30);
    out.picked = [t.crystal.raw - raw, w.crystals.length];
    p.x = last.x - 14; p.y = floor - p.h; p.vx = 0;
    t.step(5);
    out.near = t.canTalk;
    attack();
    out.talks = t.kneeling;
    for (let i = 0; i < 400 && t.mode === 'level'; i++) t.step(1);
    out.end = [t.mode, t.story.beat.id, t.crystal.raw - raw];
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, { kneels: true, dropped: 1, gained: 0, tooSoon: false, free: true, far: [false, false], picked: [1, 0], near: true, talks: true, end: ['story', 'kneeling', 1] });
});

test('in the lane of a foot patrol the scouts keep well clear of both ways out, backed off or knocked past, and there is room beyond them', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(async () => {
    const { buildCampAmbush } = await import('/src/level.js');
    const { World } = await import('/src/world.js');
    const t = window.throme;
    t.enterAmbush(null, 0);
    const p = t.player, sprites = t.world.sprites, out = {};
    for (const side of [-1, 1]) {
      const lv = buildCampAmbush(Math.random, 3), w = new World(lv, sprites), floor = lv.pixelHeight - 2 * 16;
      w.beasts = [];
      const exit = side < 0 ? lv.exitLeftX : lv.exitX;
      w.addBeast('scout', exit - side * 140, floor);
      const b = w.beasts[0];
      const run = (at, n) => { let least = Infinity; for (let i = 0; i < n; i++) { p.enterLevel({ x: at(), y: floor - p.h }); p.invulnerable = 1000; w.update(p, { x: 0, w: lv.pixelWidth }); least = Math.min(least, Math.abs(b.x + b.w / 2 - exit)); } return least; };
      const backed = run(() => b.x - side * 30, 400); // somebody on his heels, driving him at the way out
      b.x = exit - side * 20;                          // and knocked nearly out of it
      run(() => b.x - side * 100, 200);
      out[side] = [backed >= 80, Math.abs(b.x + b.w / 2 - exit) >= 80];
    }
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, { '-1': [true, true], 1: [true, true] });
});

test('a dev jump back to an earlier beat starts it as it would be, whatever was being played', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, h = t.dev.hooks, at = (id) => h.beats.findIndex((b) => b.id === id);
    const read = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    h.jumpTo(at('ships') + 1); h.fillRoster(); // Thomas has come to the port, and goes out like anyone
    const thomas = t.characters.find((c) => c.id === 'thomas');
    if (!t.party.includes(thomas)) { h.toggle(t.party.at(-1).id); h.toggle('thomas'); }
    const along = t.party.includes(thomas);
    h.jumpTo(at('months')); // he is seeing to the abandoned Village then
    const back = t.party.includes(thomas);
    h.jumpTo(at('gan')); read(); // with the pages of a beat read
    h.jumpTo(at('gan'));
    const gan = { desert: t.overworld.desertOpen, patrols: t.campMap.bikes.length > 0, world: h.status().world };
    h.jumpTo(at('arrival'));
    return { along, back, gan, world: h.status().world };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, { along: true, back: false, gan: { desert: false, patrols: true, world: 'the encampment' }, world: 'Soltaris' });
});

test('nobody in the encampment starts inside a crate, and there is somebody behind every barricade on the way out', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(async () => {
    const { buildCampAmbush, buildCampBreakout, TILE } = await import('/src/level.js');
    const inside = [], lots = new Set();
    for (let alert = 0; alert <= 3; alert++) {
      for (let i = 0; i < 40; i++) {
        for (const lv of [buildCampAmbush(Math.random, alert), buildCampBreakout(Math.random, Math.max(1, alert))]) {
          for (const s of lv.beastSpots) {
            for (const x of [s.x, s.x + 9]) if (lv.solidAt(Math.floor(x / TILE), Math.floor((s.y - 1) / TILE))) inside.push(`${lv.kind} ${s.x / TILE | 0}`);
          }
          if (lv.kind === 'breakout') lots.add(new Set(lv.beastSpots.map((s) => s.pack)).size);
        }
      }
    }
    return { inside: [...new Set(inside)], lots: [...lots] };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, { inside: [], lots: [3] });
});

test('Squishy hops a wall two tiles high by himself, and not one of three', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(async () => {
    const { T } = await import('/src/level.js');
    const t = window.throme, p = t.player;
    t.dev.hooks.fillRoster();
    const over = (high) => {
      t.enterAmbush(null, 0);
      const w = t.world, lv = t.level, floor = Math.floor(lv.pixelHeight / 16) - 2;
      w.beasts = [];
      w.debris = [];
      for (let x = 2; x < 20; x++) for (let y = 0; y < floor; y++) lv.set(lv.fg, x, y, x === 11 && y >= floor - high ? T.CRATE : 0);
      p.setCharacter(t.characters.find((c) => c.id === 'burke'), w);
      const stand = (x, n) => { for (let i = 0; i < n; i++) { p.x = x; p.y = floor * 16 - p.h; p.vx = p.vy = 0; p.invulnerable = 99; t.step(1); } };
      stand(7 * 16, 80);
      const from = w.golem.x;
      stand(15 * 16, 260);
      return [from < 11 * 16, w.golem.x > 11 * 16];
    };
    return { two: over(2), three: over(3) };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, { two: [true, true], three: [true, false] });
});

test("Judas's sight line stops where his shot would: at a grating, and not at a laser wall", async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(async () => {
    const { T } = await import('/src/level.js');
    const t = window.throme, p = t.player;
    t.enterAmbush(null, 0);
    const lv = p.level = t.level;
    for (let x = 0; x < 20; x++) lv.set(lv.fg, x, 4, 0);
    const end = () => Math.floor(p.sightEnd({ x: 40, y: 72 }, { x: 200, y: 72 }).x / 16);
    const clear = end();
    lv.walls.push({ x0: 6, x1: 6, y0: 0, y1: 12, on: true, laser: true });
    const laser = end();
    lv.set(lv.fg, 8, 4, T.GRATE);
    return { clear, laser, grate: end() };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, { clear: 12, laser: 12, grate: 8 });
});

test('on the burning map no direction is a clear run, and waiting for the fires still gets everywhere unburnt', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, o = t.overworld;
    t.dev.hooks.jumpTo(11);
    const W = o.width, TOP = 28, H = 72, dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const open = (x, y) => x >= 0 && x < W && y >= TOP && y < H && !o.solidAt(x, y);
    // The largest stretch of ground that can be driven about without meeting fire.
    const seen = new Set();
    let largest = 0;
    for (let y = TOP; y < H; y++) for (let x = 0; x < W; x++) {
      if (!open(x, y) || o.patch[y * W + x] >= 0 || seen.has(y * W + x)) continue;
      const queue = [[x, y]];
      seen.add(y * W + x);
      for (const [cx, cy] of queue) for (const [dx, dy] of dirs) {
        const k = (cy + dy) * W + cx + dx;
        if (!open(cx + dx, cy + dy) || o.patch[k] >= 0 || seen.has(k)) continue;
        seen.add(k);
        queue.push([cx + dx, cy + dy]);
      }
      largest = Math.max(largest, queue.length);
    }
    // Every tile and every moment of the fires' cycle, in steps of two ticks: a move takes ten.
    const CYCLE = 102, MOVE = 5, alight = new Map();
    const tick = o.tick;
    for (let k = 0; k < W * H; k++) if (o.patch[k] >= 0) {
      const on = [];
      for (let i = 0; i < CYCLE; i++) { o.tick = i * 2; on.push(o.fireAt(k % W, Math.floor(k / W)) === 'flare'); }
      alight.set(k, on);
    }
    o.tick = tick;
    const safe = (k, i) => !(alight.has(k) && alight.get(k)[i % CYCLE]);
    const drive = (x, y) => open(x, y) || (y >= 26 && y < TOP && x >= 0 && x < W && !o.solidAt(x, y)); // and the clear rows under the belt
    const village = o.cityFor('village'), start = village.y * W + village.x;
    const been = new Uint8Array(W * H * CYCLE), queue = [start * CYCLE];
    been[queue[0]] = 1;
    const got = new Set();
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q] % CYCLE, k = (queue[q] - i) / CYCLE, x = k % W, y = Math.floor(k / W);
      got.add(k);
      const go = (n, j) => { const s = n * CYCLE + j % CYCLE; if (!been[s]) { been[s] = 1; queue.push(s); } };
      if (safe(k, i + 1)) go(k, i + 1);
      for (const [dx, dy] of dirs) {
        const n = (y + dy) * W + x + dx;
        if (!drive(x + dx, y + dy)) continue;
        let clear = true;
        for (let m = 1; m <= MOVE; m++) clear = clear && safe(k, i + m) && safe(n, i + m);
        if (clear) go(n, i + MOVE);
      }
    }
    const missed = [];
    let tiles = 0;
    for (let y = TOP; y < H; y++) for (let x = 0; x < W; x++) if (open(x, y)) { tiles++; if (!got.has(y * W + x)) missed.push([x, y].join()); }
    // None on a place or beside one.
    const near = o.cities.filter((c) => !c.late && c.y > TOP && c.y < H).some((c) => [-1, 0, 1].some((j) => [-1, 0, 1].some((i) => o.patch[(c.y + j) * W + c.x + i] >= 0)));
    return { largest, tiles, missed, near };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(r.largest < r.tiles / 12, `a clear run of ${r.largest} tiles out of ${r.tiles}`);
  assert.deepEqual({ missed: r.missed, near: r.near }, { missed: [], near: false });
});

test("the encampment's places are gone into by a flap in the tent itself: tent on three sides, open ground to the south", async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, cm = t.campMap;
    t.dev.hooks.jumpTo(17);
    t.enterCampMap();
    return ['armoury', 'infirmary', 'jail', 'command'].map((area) => {
      const { x, y } = cm.cityFor(area);
      return [area, cm.solidAt(x, y), cm.solidAt(x - 1, y), cm.solidAt(x + 1, y), cm.solidAt(x, y - 1), cm.solidAt(x, y + 1)].join();
    });
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, ['armoury', 'infirmary', 'jail', 'command'].map((a) => `${a},false,true,true,true,false`));
});

test("Burke's attack button has Squishy jump, once a press, and not from the air", async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player;
    t.dev.hooks.fillRoster();
    t.enterCity(t.overworld.cityFor('ruin1'));
    t.step(40);
    const w = t.world;
    p.setCharacter(t.characters.find((c) => c.id === 'burke'), w);
    const go = (n, each = () => {}) => { for (let i = 0; i < n; i++) { w.beasts = []; w.hunters = []; p.invulnerable = 1e6; t.step(1); each(); } };
    go(80);
    const g = w.golem, floor = g.y, x = p.y;
    let top = floor, landings = 0, was = true;
    const watch = () => { top = Math.min(top, g.y); if (g.onGround && !was) landings++; was = g.onGround; };
    t.input.attack = true; go(120, watch); // held: one jump
    const held = { rise: Math.round(floor - top), landings, burke: p.y === x };
    t.input.attack = false; go(2);
    top = floor;
    t.input.attack = true; go(12, watch); t.input.attack = false; go(1, watch); t.input.attack = true; go(60, watch); // again half way up
    const twice = Math.round(floor - top);
    t.input.attack = false;
    return { held, twice };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(r.held.rise > 40 && r.held.rise < 64, JSON.stringify(r));
  assert.deepEqual([r.held.landings, r.held.burke, r.twice === r.held.rise], [1, true, true], JSON.stringify(r));
});

test('Walter flies from two thirds of his health: over reach, after whoever is on screen, four seconds at most, and ends in a dive; beaten up there, he falls to the roof', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player, out = {};
    t.dev.hooks.fillRoster();
    const start = (share) => {
      t.enterCity(t.overworld.cityFor('roof'));
      t.step(20);
      p.setCharacter(t.characters.find((c) => c.id === 'michael'), t.world);
      const b = t.world.boss();
      b.hp = Math.floor(b.maxHp * share);
      return b;
    };
    const run = (share, ticks) => {
      const b = start(share), roof = t.level.roofY, hp = b.hp;
      const flights = [], after = [];
      let up = 0, low = Infinity, far = 0, casts = 0, was = '', dives = 0, chain = 0;
      for (let i = 0; i < ticks; i++) {
        b.hp = hp; p.invulnerable = 1e6; p.health[p.character.id] = p.character.maxHealth;
        p.x = 9 * 16; p.y = roof - p.h; p.vx = p.vy = 0;
        t.step(1);
        if (b.aloft) { up++; if (up > 60) { low = Math.min(low, roof - b.y - b.h); far = Math.max(far, Math.abs(b.x - p.x)); } }
        else if (up && b.state === 'dive') { flights.push(up + 46); up = 0; }
        else if (up && b.state !== 'rise') { after.push(b.state); up = 0; }
        if (b.state !== was) {
          if (b.state === 'cast') casts++;
          if (b.state === 'dive') { dives++; if (was !== 'rise') after.push(was); }
          if (b.state === 'rise' && was === 'spent') chain++;
          was = b.state;
        }
      }
      return { flights: flights.length, longest: Math.max(0, ...flights), after, low, far, casts, dives, chain };
    };
    out.first = run(0.9, 1500);
    out.second = run(0.6, 3000);
    out.third = run(0.3, 3000);
    // The last blow, while he is up there.
    const b = start(0.6);
    for (let i = 0; i < 1500 && !(b.aloft && b.flight < 60); i++) { p.invulnerable = 1e6; t.step(1); }
    const height = t.level.roofY - b.y - b.h;
    t.world.damageHunter(b, 9999, true, 'pellet');
    t.step(100);
    out.end = { high: height > 60, finale: !!t.world.finale, down: t.level.roofY - b.y - b.h < 40 && t.level.rectHitsSolid(b.x, b.y + b.h, b.w, 2) }; // on the roof, or a vent or a crate on it
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual([r.first.flights, r.first.dives], [0, 0], 'he flies before two thirds');
  for (const [name, s] of Object.entries({ second: r.second, third: r.third })) {
    assert.ok(s.flights >= 3 && s.longest <= 242 && s.after.length === 0, `${name}: ${JSON.stringify(s)}`);
    assert.ok(s.low > 78 && s.far < 100 && s.casts >= 3, `${name}: ${JSON.stringify(s)}`);
  }
  assert.equal(r.second.chain, 0);
  assert.ok(r.third.chain >= 2, `no second dive: ${JSON.stringify(r.third)}`);
  assert.deepEqual(r.end, { high: true, finale: true, down: true });
});

test('pieces of an old road lead through the deep Sodam to the port and to the buried hatch, sparse but never out of sight of the next', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(async () => {
    const { O } = await import('/src/overworld.js');
    const t = window.throme, o = t.overworld;
    t.dev.hooks.jumpTo(19);
    for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); }
    const pieces = [];
    for (let y = 0; y < o.height; y++) for (let x = 0; x < o.width; x++) if (o.get(x, y) >= O.OLD_ROAD_A && o.get(x, y) <= O.OLD_ROAD_C) pieces.push([x, y]);
    // From the pieces nearest the city, on to any no more than seven tiles off.
    const near = (a, b, n) => Math.abs(a[0] - b[0]) <= n && Math.abs(a[1] - b[1]) <= n;
    const first = pieces.reduce((a, b) => (b[1] < a[1] ? b : a)), got = [first];
    for (const p of got) for (const q of pieces) if (!got.includes(q) && near(p, q, 7)) got.push(q);
    const port = o.cityFor('port'), hatch = o.cityFor('mlab');
    return {
      count: pieces.length, all: got.length === pieces.length, starts: first[1] < 76,
      hatch: got.some((p) => near(p, [hatch.x, hatch.y], 4)), port: got.some((p) => near(p, [port.x, port.y - 9], 3)),
      open: pieces.every(([x, y]) => !o.solidAt(x, y)), drives: o.route(o.vehicleTile(), port).length > 0 && o.route(o.vehicleTile(), hatch).length > 0,
    };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(r.count > 60 && r.count < 160, `${r.count} pieces`);
  assert.deepEqual({ ...r, count: 0 }, { count: 0, all: true, starts: true, hatch: true, port: true, open: true, drives: true });
});

test("Atlas's sword does not reach through a wall, but does over a low one", async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(async () => {
    const { T } = await import('/src/level.js');
    const t = window.throme, p = t.player, TILE = 16, floor = 13 * TILE, out = {};
    t.dev.hooks.fillRoster();
    t.enterCity(t.overworld.cityFor('ruin1'));
    t.step(40);
    const w = t.world, lv = t.level;
    p.setCharacter(t.characters.find((c) => c.id === 'atlas'), w);
    // Atlas against the left of a wall at tile 10, `high` tiles, and something the other side of it.
    const swing = (high, kind, side = 1) => {
      for (let y = 0; y < 14; y++) for (let x = 0; x < 20; x++) lv.fg[y * lv.width + x] = y === 13 || (x === 10 && y >= 13 - high) ? T.GROUND : T.EMPTY;
      w.beasts = []; w.hunters = []; w.debris = [];
      const b = w.addBeast(kind, 0, floor, 'x') || w.beasts[w.beasts.length - 1];
      Object.assign(b, { state: 'idle', vx: 0, vy: 0, hp: 100, maxHp: 100 });
      const bx = side > 0 ? 11 * TILE + 1 : 10 * TILE - 1 - b.w;
      p.x = side > 0 ? 10 * TILE - p.w : 11 * TILE; p.y = floor - p.h; p.vx = p.vy = 0; p.facing = side; p.swing = null;
      t.input.aim = null;
      t.input.attack = true;
      for (let i = 0; i < 30; i++) { if (b.hp === 100) { b.x = bx; b.y = floor - b.h; b.vx = b.vy = 0; } p.invulnerable = 1e6; t.step(1); t.input.attack = false; }
      return b.hp < 100;
    };
    out.open = swing(0, 'blade');
    out.walled = [swing(4, 'blade'), swing(4, 'blade', -1), swing(12, 'blade')];
    out.over = swing(1, 'blade');
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, { open: true, walled: [false, false, false], over: true });
});

test('a conduit catches whoever runs straight at it, at any speed they run, and misses whoever stops short or turns back', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player, out = {};
    t.dev.hooks.fillRoster();
    t.enterCity(t.overworld.cityFor('ruin1'));
    t.step(40);
    const w = t.world, lv = t.level, floor = 13 * 16;
    for (let x = 0; x < 60; x++) for (let y = 0; y < 14; y++) lv.fg[y * lv.width + x] = y === 13 ? 1 : 0;
    // Run right at a conduit 26 tiles along, and do `then` once it starts to glow.
    const run = (id, then = null) => {
      p.setCharacter(t.characters.find((c) => c.id === id), w);
      p.mode = 'foot';
      p.x = 6 * 16; p.y = floor - p.h; p.vx = p.vy = 0;
      const c = { x: 26 * 16, top: 0, bottom: floor, bulbs: [60, 164], state: 'quiet', t: 0 };
      w.conduits = [c];
      p.health[id] = p.character.maxHealth; p.invulnerable = 0;
      const was = p.hp;
      let glow = null;
      for (let i = 0; i < 400 && c.state !== 'spent'; i++) {
        w.beasts = []; w.hunters = [];
        const lit = c.state === 'fuse';
        if (lit && glow === null) glow = c.x - p.x;
        t.input.right = !lit || !then; t.input.left = lit && then === 'back';
        t.step(1);
      }
      t.input.left = t.input.right = false;
      return { hit: was - p.hp, early: glow > 60 };
    };
    out.straight = run('michael');
    out.atlas = run('atlas');
    t.crystal.powers.haste = 1; t.assign('michael', 'haste');
    out.fast = run('michael');
    out.stops = run('atlas', 'stop');
    out.back = run('atlas', 'back');
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, { straight: { hit: 4, early: true }, atlas: { hit: 4, early: true }, fast: { hit: 4, early: true }, stops: { hit: 0, early: true }, back: { hit: 0, early: true } });
});

test('the text: nothing the font or the game cannot show, no slot it cannot fill, and no note without its line', async () => {
  const { check } = await import('../tools/text/store.mjs');
  assert.deepEqual(check()[0], []);
});

test("the concourse's airlock: the hall ends at the hub menu, there is no gate home on it, anywhere in the airlock goes back in, its roof clears, and a buggy in it is the end", async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, m = t.molunis, out = {};
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    t.dev.hooks.jumpTo(8); // the Forge, with the hall behind them
    skip();
    out.after = t.mode;
    out.menu = t.hubMenu.map((i) => i.label);
    out.off = t.hubMenu.filter((i) => i.label === WORDS.VILLAGE.leave).map((i) => i.off || '');
    t.takeGate(); // and nothing else takes it, either
    out.stays = [t.mode, t.map === m];
    t.input.pressed.cancel = true; t.step(30);
    out.map = t.mode;
    out.under = m.roof;
    const [x0, y0, w, h] = m.cityFor('concourse').rect;
    out.shut = [];
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      if (m.solidAt(x, y)) continue;
      m.parkAt({ x, y });
      t.input.pressed.attack = true; t.step(1);
      if (t.mode !== 'village') out.shut.push([x, y]);
      t.input.pressed.cancel = true; t.step(30);
    }
    // Drones at the door do not come in, or catch anyone inside.
    m.parkAt({ x: 11, y: 27 });
    const b = m.bikes[0];
    Object.assign(b, { x: 11 * 16 + 8, y: 27 * 16 + 8, cool: 0 });
    m.vehicle.invulnerable = 0;
    t.step(5);
    out.drones = [t.mode, b.state];
    m.bikes.length = 0;
    t.input.right = true; t.step(80); t.input.right = false; t.step(20);
    out.outside = [m.vehicleTile().x > 11, m.roof];
    // Every place on the map can be driven to from the airlock.
    out.cutOff = m.cities.filter((c) => c.area !== 'concourse' && !c.inside && !m.route({ x: 9, y: 24 }, c).length).map((c) => c.area);
    // The raid: the buggies make for the airlock, and one inside it is the end.
    t.dev.hooks.jumpTo(9);
    skip();
    if (t.mode === 'village') { t.input.pressed.cancel = true; t.step(30); }
    m.bikes.length = 0;
    m.startRaid(); m.landNow();
    m.parkAt({ x: 30, y: 36 });
    t.step(70);
    out.buggies = m.raid.buggies.length;
    out.bound = m.raid.buggies.every((g) => { const e = g.route[g.route.length - 1]; return e.x === 11 && e.y === 27; });
    t.step(3);
    out.still = t.mode;
    const near = m.raid.buggies[0];
    Object.assign(m.idle || {}, { x: 14, y: 24 }); // nobody in the door
    Object.assign(near, { x: 13 * 16 + 8, y: 27 * 16 + 8, route: [{ x: 12, y: 27 }, { x: 11, y: 27 }] });
    t.step(400);
    out.end = t.mode;
    out.at = [near.x / 16, near.y / 16];
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.equal(r.after, 'village', 'the hall did not end at the hub menu');
  assert.deepEqual(r.menu, ['identify', 'assign', 'heal', 'roster', 'leave'].map((k) => WORDS.VILLAGE[k]));
  assert.deepEqual(r.off, ['']);
  assert.deepEqual(r.stays, ['village', true]);
  assert.equal(r.map, 'overworld');
  assert.ok(r.under < 1, 'the roof is solid over the party');
  assert.deepEqual(r.shut, []);
  assert.equal(r.drones[0], 'overworld');
  assert.notEqual(r.drones[1], 'chase');
  assert.deepEqual(r.outside, [true, 1]);
  assert.deepEqual(r.cutOff, []);
  assert.deepEqual([r.buggies, r.bound, r.still, r.end], [4, true, 'overworld', 'gameover'], JSON.stringify(r));
});

test('the raid: a second party stands in the airlock door by itself, a buggy that gets there is their fight, each ship sends a second, and an empty door is the end', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, m = t.molunis, out = {};
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    const until = (f, most = 400) => { let i = 0; for (; i < most && !f(); i++) t.step(1); return i < most; };
    const ids = () => t.party.map((c) => c.id).join();
    const begin = () => {
      t.dev.hooks.jumpTo(9);
      skip();
      if (t.mode === 'village') { t.input.pressed.cancel = true; t.step(30); }
      m.bikes.length = 0;
      m.parkAt({ x: 30, y: 34 });
      m.startRaid(); m.landNow();
      t.step(3);
    };
    const win = () => { t.world.beasts = t.world.beasts.filter((b) => b.kind !== 'buggy' && b.kind !== 'soldier'); until(() => t.mode === 'overworld'); t.step(2); };
    t.dev.hooks.fillRoster();
    begin();
    const mine = ids();
    out.sent = [t.otherSquad.includes('thomas'), t.otherSquad.length, m.idle.x, m.idle.y, m.guard];
    until(() => m.raid.buggies.length === 4);
    out.first = [m.raid.buggies.length, m.raidersLeft()];
    // One gets to the door: the party there fights it, and then the player is back with their own.
    const b = m.raid.buggies[0];
    const toDoor = (g) => Object.assign(g, { x: 13 * 16 + 8, y: 27 * 16 + 8, cool: 0, route: [{ x: 12, y: 27 }, { x: 11, y: 27 }] });
    toDoor(b);
    until(() => t.mode === 'level');
    out.pulled = [t.mode, t.level.kind, t.party.some((c) => c.id === 'thomas'), t.raidBuggy === b];
    // The soldiers dead and the buggy whole is not a win, nor the buggy gone with a soldier standing.
    const all = t.world.beasts, only = (kind) => { t.world.beasts = all.filter((x) => x.kind === kind).slice(0, 1); t.player.invulnerable = 1e6; t.step(3); return t.mode; };
    out.half = [only('buggy'), only('soldier')];
    t.world.beasts = all;
    // Walking out leaves it outside, and it comes at them again.
    t.player.x = t.level.exitLeftX - 20; t.input.left = true;
    until(() => t.mode === 'overworld'); t.input.left = false;
    out.fled = [ids() === mine, m.raid.buggies.includes(b), t.mode];
    t.step(120);
    out.waits = [t.mode, Math.floor(b.x / 16) > 11];
    out.again = until(() => t.mode === 'level') && t.raidBuggy === b;
    win();
    out.won = [ids() === mine, m.raid.buggies.includes(b), m.raidersLeft()];
    // Its ship sends out another, and no more after that.
    out.second = until(() => m.raid.buggies.some((g) => g.id === b.id));
    const b2 = m.raid.buggies.find((g) => g.id === b.id);
    toDoor(b2);
    until(() => t.mode === 'level');
    win();
    t.step(200);
    out.last = [m.raid.buggies.some((g) => g.id === b.id), m.raidersLeft()];
    // With the player at the door it is their own party's fight.
    m.parkAt({ x: 11, y: 27 });
    m.idle.x = 14; m.idle.y = 24;
    const own = m.raid.buggies[0];
    toDoor(own);
    out.own = [until(() => t.mode === 'level'), ids() === mine, t.raidBuggy === own];
    win();
    m.parkAt({ x: 30, y: 34 });
    // With nobody in the door it is the end.
    m.idle.x = 14; m.idle.y = 24;
    const c = m.raid.buggies[0];
    toDoor(c);
    t.step(300);
    out.empty = t.mode;
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.sent, [true, 4, 11, 27, 'idle'], 'no second party in the door');
  assert.deepEqual(r.first, [4, 8]);
  assert.deepEqual(r.pulled, ['level', 'raid', true, true], 'the buggy at the door was not the second party\'s fight');
  assert.deepEqual(r.half, ['level', 'level'], 'won with some of the raiding party left');
  assert.deepEqual(r.fled, [true, true, 'overworld'], 'the player was not put back with their own party');
  assert.deepEqual(r.waits, ['overworld', true], 'it got past them, or did not wait');
  assert.ok(r.again, 'it did not come at them again');
  assert.deepEqual(r.won, [true, false, 7]);
  assert.ok(r.second, 'its ship did not send another');
  assert.deepEqual(r.last, [false, 6], 'a ship sent out a third');
  assert.deepEqual(r.own, [true, true, true], 'the player at the door did not have the fight');
  assert.equal(r.empty, 'gameover');
});

test('with a second party out, the concourse heals whoever is there and not the other party, raises any of the fallen, and the garden vial waits for Atlas to be there', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, m = t.molunis;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    t.dev.hooks.fillRoster();
    t.dev.hooks.jumpTo(9);
    skip();
    if (t.mode === 'village') t.leaveHub();
    m.bikes.length = 0;
    m.startRaid(); m.landNow();
    t.step(3);
    if (!t.party.some((c) => c.id === 'thomas')) { t.input.pressed.squad = true; t.step(3); }
    const mine = t.party.map((c) => c.id), theirs = t.otherSquad;
    const dead = t.characters.find((c) => c.id === mine.find((id) => id !== 'thomas'));
    m.raid.buggies.length = 0;
    const all = t.characters.map((c) => c.id);
    const list = () => { t.enterVillage(); const ids = [...t.healable].sort().join(); t.leaveHub(); return ids; };
    const split = list();
    // Crystal is handed out to whoever is there, and taken back from the fallen.
    const dressable = () => { t.enterVillage(); t.openAssign(); const ids = t.ui.items.slice().sort().join(); t.input.pressed.cancel = true; t.step(2); t.leaveHub(); return ids; };
    const wearers = dressable();
    // Somebody of theirs who stays behind at the hub is still there to be seen to.
    t.enterVillage(); t.rosterPick(dead.id); t.leaveHub();
    const waits = [t.party.length === mine.length - 1, list() === split, dressable() === wearers];
    t.enterVillage(); t.rosterPick(dead.id); t.leaveHub();
    // Somebody of either party who falls is on it, wherever they were.
    const other = t.characters.find((c) => c.id === theirs[0]);
    t.fallen.add(dead); t.fallen.add(other);
    const fallen = list(), stripped = dressable();
    t.fallen.clear();
    // The greenhouse's vial, with Atlas out in the other party, and then with him here.
    const inOther = t.otherSquad.includes('atlas');
    const identify = () => {
      t.crystal.raw = 1; t.crystal.sorted.greenhouse = 1; t.crystal.honed = t.player.honed = false;
      t.enterVillage();
      t.identify();
      const out = { honed: t.crystal.honed, kept: t.crystal.raw, scene: tells(WORDS.GARDEN_VIAL.pages) };
      skip();
      t.leaveHub();
      return out;
    };
    const vial = { inOther, away: identify() };
    t.dev.hooks.jumpTo(8); // one party again, and Atlas in the roster with them
    skip();
    vial.back = identify();
    return { vial, waits, wearers, stripped, everyone: (() => { t.enterVillage(); t.openAssign(); return t.ui.items.length === t.recruited.size; })(), thomas: mine.includes('thomas'), split, mine: [...mine].sort().join(), rest: all.filter((id) => !theirs.includes(id)).sort().join(), fallen, both: [...mine, other.id].sort().join() };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(r.thomas);
  assert.equal(r.split, r.rest);
  assert.equal(r.split, r.mine);
  assert.equal(r.fallen, r.both);
  assert.deepEqual(r.waits, [true, true, true], 'whoever waits at the hub is not seen to');
  assert.deepEqual([r.wearers, r.stripped, r.everyone], [r.mine, r.both, true]);
  assert.deepEqual(r.vial, { inOther: true, away: { honed: false, kept: 1, scene: false }, back: { honed: true, kept: 0, scene: true } });
});

test('damage numbers: hits add up, a stopped hit is 0, healing is green and clears damage, and the party\'s blink with them', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(async () => {
    const { numbers, NUMBER_TICKS } = await import('/src/numbers.js');
    const t = window.throme, p = t.player, random = Math.random;
    t.dev.hooks.fillRoster();
    t.enterCity(t.overworld.cityFor('ruin1'));
    t.step(60);
    const w = t.world, id = p.character.id;
    w.beasts = [];
    const show = (o) => { const n = numbers.of(o); return n ? `${n.kind} ${numbers.text(n)}` : null; };
    const out = {};
    p.health[id] = 9;
    p.hurt(2, 1);
    out.hit = show(p);
    // It starts on them, and floats up over their head.
    const n = numbers.of(p);
    out.low = numbers.below(n) > 8;
    n.age = 1000;
    out.over = numbers.below(n) === 0;
    n.age = 0;
    const blinks = new Set();
    for (let i = 0; i < 12; i++) { t.step(1); blinks.add(p.blinking); }
    out.blinks = blinks.size === 2;
    out.ignored = [p.hurt(2, 1), show(p)]; // safe: nothing happens, and nothing is said
    t.step(60);
    out.steady = !p.blinking && show(p);
    p.hurt(1, 1);
    out.added = show(p);
    t.step(NUMBER_TICKS - 1);
    out.lasts = show(p);
    t.step(1);
    out.gone = show(p);
    // Fractions: half a point shows as 1, and two of them are still 1.
    numbers.hurt(p, 0.5);
    out.half = show(p);
    numbers.hurt(p, 0.5);
    out.halves = show(p);
    // Healing.
    t.assign(id, null);
    p.equipped[id] = ['sapping'];
    p.absorb(1);
    out.heal = show(p);
    p.absorb(1);
    out.healed = show(p);
    p.health[id] = p.character.maxHealth;
    numbers.clear();
    p.absorb(1);
    out.whole = show(p);
    // Stopped.
    Math.random = () => 0;
    for (const kind of ['evasion', 'ward', 'reflect']) {
      numbers.clear();
      p.equipped[id] = [kind];
      p.invulnerable = 0;
      if (kind === 'reflect') p.reflects(); else p.hurt(2, 1);
      out[kind] = show(p);
    }
    Math.random = random;
    // Enemies: armour, a field, fractions of a point, and mending.
    w.addBeast('turret', p.x + 60, p.y);
    w.addBeast('soldier', p.x + 90, p.y + p.h);
    const [gun, soldier] = w.beasts;
    w.damageHunter(gun, gun.armour, false);
    out.armour = show(gun);
    out.white = numbers.colour(numbers.of(gun));
    w.damageHunter(gun, 2, true);
    out.gun = show(gun);
    w.mend(gun, 1);
    out.mended = show(gun);
    w.damageHunter(soldier, 5, false);
    out.field = show(soldier);
    // Swapped out, theirs goes with them.
    numbers.hurt(p, 1);
    p.setCharacter(t.party.find((c) => c.id !== id), w);
    out.swapped = show(p);
    // Slain, friend or foe: it flickers where they fell, and is gone.
    const fades = (target, step) => {
      const n = numbers.list.find((o) => o.target === target);
      step(1);
      const at = [n.x, n.y], slain = n.slain;
      step(20);
      const there = numbers.list.includes(n) && n.x === at[0] && n.y === at[1];
      step(30);
      return [slain, there, numbers.list.includes(n)];
    };
    numbers.clear();
    p.invulnerable = 1000;
    gun.hp = 2;
    w.damageHunter(gun, 100, true);
    out.capped = show(gun); // only what it had left
    out.slainFoe = fades(gun, (n) => t.step(n));
    p.health[p.character.id] = 3;
    p.damage(100);
    const first = p.character;
    t.step(1); // dead
    const last = numbers.list.find((o) => o.target === p);
    out.pick = [!!p.dead, last.slain, numbers.text(last)];
    t.menu.open = false;
    p.revive(t.party[0], w);
    p.invulnerable = 0;
    p.hurt(1, 1);
    out.own = [show(p), numbers.list.includes(last), last.who === first]; // whoever steps in has their own
    t.step(50);
    out.slainFriend = [show(p), numbers.list.includes(last)];
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r, {
    hit: 'hurt -2', low: true, over: true, blinks: true, ignored: [false, 'hurt -2'], steady: 'hurt -2', added: 'hurt -3', lasts: 'hurt -3', gone: null,
    half: 'hurt -1', halves: 'hurt -1', heal: 'heal 1', healed: 'heal 2', whole: null,
    evasion: 'hurt 0', ward: 'hurt 0', reflect: 'hurt 0',
    armour: 'hurt 0', white: '#ffffff', gun: 'hurt -2', mended: 'heal 1', field: 'hurt 0', swapped: null,
    capped: 'hurt -2', slainFoe: [true, true, false], pick: [true, true, '-3'], own: ['hurt -1', true, true], slainFriend: ['hurt -1', false],
  });
});

test('an ambush: everyone in it, on both sides and off the screen, comes for the party at once, on Throme, Molunis and in the encampment, but not on Soltaris', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(async () => {
    const { buildAmbush, buildDroneAmbush, buildCampAmbush, buildSpotted } = await import('/src/level.js');
    const { World } = await import('/src/world.js');
    const t = window.throme, out = {};
    t.enterAmbush(null, 0);
    const sprites = t.world.sprites, view = { x: 128, w: 256 };
    const run = (level) => {
      const w = new World(level, sprites), p = t.player;
      p.enterLevel(level.spawn);
      const mid = p.x, foes = w.beasts.filter((b) => b.kind !== 'hunter');
      const from = foes.map((b) => Math.abs(b.x - mid));
      w.update(p, view);
      const up = foes.every((b) => b.state !== 'idle');
      for (let i = 0; i < 60; i++) { p.invulnerable = 1000; w.update(p, view); }
      return { up, far: from.filter((d) => d > 120).length, nearer: foes.filter((b, i) => from[i] > 120 && Math.abs(b.x - mid) < from[i] - 5).length };
    };
    for (const [name, build] of Object.entries({ throme: buildAmbush, molunis: buildDroneAmbush, camp: buildCampAmbush })) {
      const all = Array.from({ length: 12 }, (_, i) => run(build(Math.random, i % 3)));
      out[name] = { up: all.every((q) => q.up), far: all.reduce((n, q) => n + q.far, 0), nearer: all.reduce((n, q) => n + q.nearer, 0) };
    }
    out.soltaris = buildSpotted().sprung;
    // A sniper off the screen crawls for a line at once; anywhere else he waits to be on it.
    const crawls = (sprung) => {
      const level = buildAmbush(Math.random, 0), w = new World(level, sprites), p = t.player;
      level.sprung = sprung;
      p.enterLevel(level.spawn);
      const h = w.beasts.find((b) => b.kind === 'hunter');
      w.beasts = [h];
      w.lineOfSight = () => false;
      let crept = 0;
      const crawl = w.crawl;
      w.crawl = function (...a) { crept++; return crawl.apply(this, a); };
      for (let i = 0; i < 10; i++) w.update(p, { x: 4000, w: 256 });
      return crept > 0;
    };
    out.sniper = [crawls(true), crawls(false)];
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  for (const place of ['throme', 'molunis', 'camp']) {
    assert.ok(r[place].up, `${place}: someone was left waiting`);
    assert.ok(r[place].far > 0 && r[place].nearer >= r[place].far * 0.7, `${place}: ${JSON.stringify(r[place])}`);
  }
  assert.equal(r.soltaris, false);
  assert.deepEqual(r.sniper, [true, false]);
});

test('the crystal count at the top right is the unidentified vials only, and leaves out the greenhouse vial while there is no Atlas for it', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, c = t.crystal, atlas = t.characters.find((o) => o.id === 'atlas');
    t.enterCity(t.overworld.cityFor('ruin1'));
    t.step(60);
    const canvas = document.querySelector('#screen'), k = canvas.width / 256;
    // The number is the only thing of its colour there. Returns how much of it there is.
    const drawn = (held) => {
      Object.assign(c, { raw: 0, biomedical: 0, reanimation: 0, ...held });
      t.step(1);
      const d = canvas.getContext('2d').getImageData(200 * k, 16 * k, 55 * k, 9 * k).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] === 0xd8 && d[i + 1] === 0xe4 && d[i + 2] === 0xf8) n++;
      return n;
    };
    const none = drawn({});
    const out = { known: drawn({ biomedical: 4, reanimation: 2 }) - none, raw: drawn({ raw: 3 }) - none, same: drawn({ raw: 3, biomedical: 4 }) === drawn({ raw: 3 }) };
    c.sorted.greenhouse = 1;
    out.withAtlas = drawn({ raw: 1 }) - none;
    t.fallen.add(atlas);
    out.without = drawn({ raw: 1 }) - none;
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.equal(r.known, 0);
  assert.ok(r.raw > 0 && r.withAtlas > 0, JSON.stringify(r));
  assert.equal(r.same, true);
  assert.equal(r.without, 0);
});

test("the Epsilon's ambush: a bowl that Atlas can climb out of either side of, the Epsilon come down off the buildings, one lifts the party in a column of air, and no two scouts stand on one spot", async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, TILE = 16, p = t.player;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    t.dev.hooks.jumpTo(14);
    skip();
    t.dev.hooks.fillRoster();
    t.enterCity(t.overworld.cityFor('standoff'));
    const lv = t.level, w = t.world, floor = (x) => { let y = 0; while (!lv.solidAt(x, y)) y++; return y; };
    const heights = Array.from({ length: lv.wallRight - lv.wallLeft }, (_, i) => 13 - floor(lv.wallLeft + i));
    const started = w.beasts.map((b) => [b.kind, 13 - Math.round((b.y + b.h) / TILE)]);
    let lifted = 0;
    for (let i = 0; i < 600; i++) { p.invulnerable = 100; t.step(1); if (p.lofted) lifted++; }
    const scouts = w.beasts.filter((b) => b.kind === 'scout').map((b) => b.x).sort((a, b) => a - b);
    // The wall at each end is drawn as one, all the way up.
    const half = new Set([0, 1, lv.width - 2, lv.width - 1].flatMap((x) => Array.from({ length: 13 }, (_, y) => lv.solidAt(x, y) && lv.get(lv.fg, x, y) > 176)));
    const out = { walls: [...half].join(), room: heights.filter((h) => !h).length * TILE, heights, started, lifted, down: w.beasts.filter((b) => b.kind === 'carrier').some((b) => b.y + b.h > 12.5 * TILE), apart: Math.min(...scouts.slice(1).map((x, i) => x - scouts[i])) };
    // Atlas, from the bottom to the top of each side, on foot, with one scout left who does nothing (with none it is over).
    w.beasts = w.beasts.filter((b) => b.kind === 'scout').slice(0, 1);
    w.updateScout = () => {};
    w.shots = [];
    t.step(300); // whoever was in the air is down
    p.setCharacter(t.characters.find((c) => c.id === 'atlas'), w);
    out.climbed = ['left', 'right'].map((way) => {
      p.x = lv.width / 2 * TILE; p.y = 13 * TILE - p.h; p.vx = p.vy = 0;
      let top = 0;
      t.input[way] = true;
      for (let i = 0; i < 900; i++) {
        if (p.onGround) t.input.jumpPressed = t.input.jump = true;
        t.step(1);
        t.input.jumpPressed = false;
        if (p.onGround) top = Math.max(top, 13 - Math.round((p.y + p.h) / TILE));
      }
      t.input[way] = t.input.jump = false;
      return top;
    });
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(r.heights, [...r.heights].reverse());
  assert.ok(r.heights.every((h, i) => !i || Math.abs(h - r.heights[i - 1]) <= 2), 'a step is too high for Atlas');
  assert.ok(Math.max(...r.heights) === 6 && r.heights[r.heights.length / 2] === 0, 'it is not a bowl');
  assert.equal(r.walls, 'true', 'a wall at the end is not drawn as one');
  assert.ok(r.room > 256, `${r.room} pixels of street to move in`);
  assert.ok(r.started.every(([, up]) => up >= 2), 'somebody started at the bottom');
  assert.ok(r.lifted > 60 && r.down, JSON.stringify(r));
  assert.ok(r.apart >= 12, `two scouts on one spot: ${r.apart}`);
  assert.deepEqual(r.climbed, [6, 6]);
});

test('when Thomas stays behind, at the concourse or the abandoned Village, one of those waiting takes his place, any other room is left, and with nobody waiting the party is one fewer', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, by = (id) => t.characters.find((c) => c.id === id), out = {};
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    const ids = () => t.party.map((c) => c.id).join();
    // The party as asked for, and nobody else alive but `waiting`.
    const setOut = (party, waiting) => {
      t.dev.hooks.jumpTo(11);
      skip();
      t.dev.hooks.fillRoster();
      t.dev.hooks.healAll();
      t.party.splice(0, 9, ...party.map(by));
      t.fallen.clear();
      for (const c of t.characters) if (![...party, ...waiting].includes(c.id)) t.fallen.add(c);
      t.player.setCharacter(by(party[0]));
      t.enterVillage(t.overworld.cityFor('village'));
      skip();
      return [ids(), t.player.character.id, t.mode, t.hubNote];
    };
    out.full = setOut(['thomas', 'michael', 'atlas', 'malloc'], ['judas', 'alan']);
    out.short = setOut(['michael', 'thomas'], ['judas', 'alan']);
    out.none = setOut(['thomas', 'michael'], []);
    out.others = setOut(['michael', 'atlas'], ['judas', 'thomas']);
    out.joins = ['judas', 'alan'].map((id) => by(id).name);
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  const { full, short, none, others } = r;
  assert.ok(['judas,michael,atlas,malloc', 'alan,michael,atlas,malloc'].includes(full[0]), full[0]);
  assert.equal(full[1], full[0].split(',')[0], 'whoever took his place is not the one on screen');
  assert.ok(r.joins.some((name) => full[3].includes(name)), `the hub does not say who joined: ${full[3]}`);
  assert.equal(short[0].split(',').length, 2, 'more than his own place was filled');
  assert.ok(!short[0].includes('thomas') && short[0].startsWith('michael,'));
  assert.deepEqual(none, ['michael', 'michael', 'village', '']);
  assert.deepEqual([others[0], others[3]], ['michael,atlas', '']);
});

test('the passage to the encampment cannot be rushed, whenever the party sets off and with a slow corner or two, and can always be got through by waiting', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, o = t.overworld;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    t.dev.hooks.jumpTo(16); // the encampment is on the map
    skip();
    const camp = o.cityFor('camp'), from = { x: 32, y: 9 }, CYCLE = 204;
    const path = [from, ...o.route(from, camp)].filter((q, i, a) => !i || q.x !== a[i - 1].x || q.y !== a[i - 1].y);
    const names = (a, b) => (b.x > a.x ? 'right' : b.x < a.x ? 'left' : b.y > a.y ? 'down' : 'up');
    // Drive it. `late` ticks are lost at each corner; `waits`: not on to a fire that is alight or will be before it is off it.
    const drive = (t0, late, waits) => {
      o.parkAt(from);
      o.stalled.clear(); // a burn has it ignore what is held
      o.chaser = null;
      o.tick = t0;
      let lost = 0, waited = 0, stops = 0, still = false;
      for (let k = 0; k < 3000; k++) {
        const at = o.vehicleTile(), i = path.findIndex((q) => q.x === at.x && q.y === at.y), next = path[i + 1];
        if (i < 0) return { off: true };
        if (i === path.length - 2) return { through: true, waited, stops };
        const event = { left: false, right: false, up: false, down: false };
        let go = true;
        if (!o.vehicle.moving) {
          if (i && names(path[i - 1], at) !== names(at, next) && lost < late) { lost++; go = false; } else lost = 0;
          if (waits && go && o.burns(next.x, next.y) && !o.burns(at.x, at.y)) {
            const now = o.tick;
            for (let d = 0; go && d < 45; d++) { o.tick = now + d; if (o.fireAt(next.x, next.y) === 'flare') go = false; }
            o.tick = now;
            if (!go) { waited++; if (!still) stops++; }
            still = !go;
          }
        }
        if (go) event[names(at, next)] = true;
        const out = o.update({ ...t.input, ...event }, {});
        if (out && out.type === 'burned') return { burned: true };
      }
      return { stuck: true };
    };
    const rushed = [0, 1, 3].map((late) => Array.from({ length: CYCLE }, (_, t0) => drive(t0, late, false)));
    const careful = Array.from({ length: 34 }, (_, i) => drive(i * 6, 0, true));
    return { length: path.length, clear: rushed.map((l) => l.filter((q) => q.through).length), burned: rushed.map((l) => l.filter((q) => q.burned).length),
      careful: careful.filter((q) => q.through).length, stops: careful.map((q) => q.stops), longest: Math.max(...careful.map((q) => q.waited)) };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.ok(r.length > 30, `the way through is ${r.length} tiles`);
  assert.deepEqual(r.clear, [0, 0, 0], 'there is a moment it can be rushed');
  assert.deepEqual(r.burned, [204, 204, 204]);
  assert.equal(r.careful, 34, JSON.stringify(r));
  assert.ok(r.stops.every((n) => n >= 1) && r.stops.filter((n) => n >= 2).length > 17, `stops: ${r.stops}`);
  assert.ok(r.longest < 408, `${r.longest} ticks of waiting`);
});

test("Gan's swoop goes for Judas up a wall and Jasper in the air, and a jump or letting go still gets out of it", async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, p = t.player;
    const skip = () => { for (let i = 0; i < 40 && t.mode === 'story'; i++) { t.input.pressed.cancel = true; t.step(40); } };
    t.dev.hooks.jumpTo(18);
    skip();
    t.dev.hooks.fillRoster();
    const w = t.world, lv = t.level, floor = 13 * 16;
    // One swoop at whoever it is, who does `each` every tick. Returns what it did to them.
    const swoop = (id, place, each) => {
      const b = w.boss();
      p.setCharacter(t.characters.find((c) => c.id === id), w);
      w.shots = [];
      Object.assign(p, { vx: 0, vy: 0, invulnerable: 0 });
      p.health[id] = p.character.maxHealth;
      place();
      p.onGround = true; w.updateGan(b, { ...p, onGround: true, x: p.x, y: floor - p.h, w: p.w, h: p.h, dead: true }); // the last floor they stood on
      p.onGround = false;
      Object.assign(b, { state: 'hover', x: 200, y: floor - 80, blink: 0, shieldDown: 0, telling: false, burstLeft: 0, boltTimer: 9999, swoopTimer: 0, swoopsLeft: 1 });
      const full = p.hp;
      let swooped = false, ended = false;
      for (let i = 0; i < 260 && !ended; i++) {
        b.boltTimer = 9999;
        each(b, i);
        w.updateGan(b, p);
        if (b.state === 'swoop') swooped = true;
        if (swooped && b.state === 'spent') ended = true;
      }
      for (let i = 0; i < 40; i++) w.updateGan(b, p);
      return { swooped, ended, hurt: p.hp < full, onFloor: Math.abs(b.y + b.h - floor) < 2 };
    };
    const wall = lv.wallLeft * 16, hang = (y) => () => { p.x = wall; p.y = y; p.cling = -1; };
    const out = {};
    for (const [name, y] of [['low', 130], ['middle', 90], ['high', 30]]) out[name] = swoop('judas', hang(y), () => { p.x = wall; p.y = y; p.cling = -1; });
    out.dropped = swoop('judas', hang(60), (b) => { if (b.state === 'swoop') { p.cling = 0; p.y = Math.min(floor - p.h, p.y + 9); } });
    out.jasper = swoop('jasper', () => { p.x = 120; p.y = 60; p.mode = 'hover'; }, () => { p.mode = 'hover'; });
    // On the floor, and over it with a jump as he comes.
    out.stood = swoop('michael', () => { p.x = 120; p.y = floor - p.h; }, () => { p.onGround = true; });
    let up = 0;
    out.jumped = swoop('michael', () => { p.x = 120; p.y = floor - p.h; }, (b) => { p.onGround = b.state !== 'swoop'; if (b.state === 'swoop') p.y = floor - p.h - Math.min(60, (up += 7)); });
    return out;
  });
  await close();
  assert.deepEqual(errors, []);
  for (const k of ['low', 'middle', 'high', 'jasper', 'stood']) assert.deepEqual(r[k], { swooped: true, ended: true, hurt: true, onFloor: true }, `${k}: ${JSON.stringify(r[k])}`);
  for (const k of ['dropped', 'jumped']) assert.ok(r[k].swooped && r[k].ended && !r[k].hurt, `${k}: ${JSON.stringify(r[k])}`);
});

test('the help shows only the controls in use, whoever has joined, and the place the party is in', async () => {
  const look = (page) => page.evaluate(() => {
    const H = window.WORDS.HELP, t = window.throme, lines = t.helpLines;
    const plain = (s) => s.replace(/\{\w+\}|[\uE000-\uE007]/g, '');
    const has = (s) => lines.some((l) => plain(l) === plain(s));
    return {
      devices: ['touch', 'keyboard', 'pad'].filter((d) => has(H.headings[d])),
      who: Object.keys(H.characters).filter((k) => has(H.characters[k])),
      here: Object.keys(H.here).filter((k) => has(H.here[k])),
      attack: lines.filter((l) => l.startsWith('ATTACK|')).map((l) => l.split('|')[1][0]),
    };
  });
  const start = ['jasper', 'michael', 'atlas'];
  const { page, errors, close } = await open();
  assert.deepEqual(await look(page), { devices: ['keyboard'], who: start, here: [], attack: ['X'] });
  await page.evaluate(() => {
    const t = window.throme;
    t.recruit('judas');
    t.enterCity(t.overworld.cityFor('saigon')); t.step(60);
    const pad = { id: 'Nintendo Switch Pro Controller (STANDARD GAMEPAD Vendor: 057e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [pad];
    window.dispatchEvent(new Event('gamepadconnected'));
  });
  assert.deepEqual(await look(page), { devices: ['keyboard', 'pad'], who: [...start, 'judas'], here: ['saigon'], attack: ['X', 'Y'] });
  await page.evaluate(() => { const t = window.throme; t.enterCity(t.overworld.cityFor('ruin1')); t.step(60); });
  assert.deepEqual((await look(page)).here, ['ruin']);
  // And it can be drawn.
  await page.evaluate(() => { const t = window.throme; t.input.pressed.help = true; t.step(2); });
  await close();
  assert.deepEqual(errors, []);
  const phone = await open({ touch: true });
  assert.deepEqual((await look(phone.page)).devices, ['touch']);
  assert.ok(await phone.page.evaluate(() => { const [first] = window.throme.helpLines; return window.tells(window.WORDS.HELP.again.menu, {}, first); }), 'there is no H to press');
  await phone.close();
});

test('the help comes up after the intro in a first game, and not once there is a save', async () => {
  const { page, errors, close } = await open();
  const r = await page.evaluate(() => {
    const t = window.throme, press = (k, n = 1) => { t.input.pressed[k] = true; t.step(n); };
    press('attack'); // NEW GAME
    press('attack'); // NORMAL
    const intro = [t.mode, t.ui.menu];
    t.step(40);
    press('jump'); // skip the pages
    const after = t.ui.menu, first = t.helpLines[0], level = !!t.level;
    press('jump'); // too soon: it was meant for the pages
    const soon = t.ui.menu;
    t.step(40);
    press('jump');
    t.step(60);
    return { intro, after, first, level, soon, end: [t.mode, t.ui.menu, t.story.beat.id] };
  });
  assert.deepEqual(r, { intro: ['story', undefined], after: 'help', first: WORDS.HELP.again.keyboard, level: false, soon: 'help', end: ['level', undefined, 'intro'] });
  // Only a game in a slot: that is not a first game either.
  await page.evaluate(() => { const t = window.throme; t.save(); t.slots.save(0); t.clearGame(); sessionStorage.setItem('keepSave', '1'); });
  await page.reload();
  await page.waitForFunction(() => window.throme && window.throme.mode === 'title', null, { polling: 50 });
  const again = await page.evaluate(() => {
    const t = window.throme, press = (k, n = 1) => { t.input.pressed[k] = true; t.step(n); };
    const ids = t.ui.ids;
    for (let i = 0; i < 5 && t.ui.ids[t.ui.at] !== 'new'; i++) press('down');
    press('attack');
    press('attack');
    t.step(40);
    press('jump');
    const help = t.ui.menu === 'help';
    t.step(60);
    return { ids, help, mode: t.mode };
  });
  await close();
  assert.deepEqual(errors, []);
  assert.deepEqual(again, { ids: ['load', 'new', 'options'], help: false, mode: 'level' });
});

test('the page shows that it is loading until the title screen is up, and nothing half filled in', async () => {
  const context = await browser.newContext(), page = await context.newPage();
  const shown = () => page.evaluate(() => ({ loading: !!document.getElementById('loading'), hint: getComputedStyle(document.getElementById('hint')).visibility }));
  let words, image;
  const wordsGo = new Promise((r) => { words = r; }), imageGoes = new Promise((r) => { image = r; });
  await page.route('**/src/text.json', async (route) => { await wordsGo; await route.continue(); });
  await page.route('**/assets/tiles_saigon.png', async (route) => { await imageGoes; await route.continue(); });
  await page.goto(URL_, { waitUntil: 'commit' });
  await page.waitForSelector('#touch', { state: 'attached' });
  const scripts = await shown();
  words();
  await page.waitForFunction(() => document.querySelector('#hint a').textContent);
  const images = await shown();
  image();
  await page.waitForFunction(() => window.throme && window.throme.mode === 'title');
  const title = await shown();
  await context.close();
  assert.deepEqual({ scripts, images, title }, {
    scripts: { loading: true, hint: 'hidden' }, images: { loading: true, hint: 'visible' }, title: { loading: false, hint: 'visible' },
  });
});

test('the link to the source is under the game on a computer, does not take the keys, and is not there by touch', async () => {
  const desk = await open();
  const link = desk.page.locator('#hint a');
  assert.equal(await link.textContent(), WORDS.PAGE.source);
  assert.ok(await link.isVisible());
  await desk.page.evaluate(() => document.querySelector('#hint a').addEventListener('click', (e) => e.preventDefault())); // stay off the network
  await link.click();
  assert.equal(await desk.page.evaluate(() => document.activeElement === document.body), true);
  assert.deepEqual(desk.errors, []);
  await desk.close();

  const phone = await open({ touch: true });
  assert.equal(await phone.page.locator('#hint a').isVisible(), false);
  await phone.close();
});

test('a click on the game brings it the keyboard when another site has it in a frame, and does nothing else', async () => {
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(`http://localhost:${PORT}/package.json`); // not the game's 127.0.0.1, so another site to the browser; which file does not matter
  await page.setContent(`<button>next</button><br><iframe src="${URL_}" width="700" height="600"></iframe>`);
  const game = page.frames().find((f) => f.url() === URL_);
  await game.waitForFunction(() => window.throme && window.throme.mode === 'title');
  for (const where of [page, game]) await where.evaluate(() => { window.keys = []; window.addEventListener('keydown', (e) => window.keys.push(e.code)); });
  await page.click('button');
  await page.keyboard.press('ArrowLeft');
  // The title's first choice would be taken by a press: not by this one, even dragged while it is held.
  const box = await game.locator('canvas').boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2;
  const settle = () => game.evaluate(() => new Promise((done) => { let n = 0; const tick = () => (++n < 10 ? requestAnimationFrame(tick) : done()); tick(); }));
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 20, y, { steps: 4 });
  await settle();
  await page.mouse.up();
  await settle();
  assert.equal(await game.evaluate(() => window.throme.ui.menu), 'title'); // not on to how hard, which is where a new game goes
  await page.keyboard.press('ArrowRight');
  const keys = { outer: await page.evaluate(() => window.keys), game: await game.evaluate(() => window.keys) };
  await page.mouse.click(x, y); // and the next one is a press like any other
  await game.waitForFunction(() => window.throme.ui.menu === 'difficulty', null, { timeout: 5000 });
  await context.close();
  assert.deepEqual(keys, { outer: ['ArrowLeft'], game: ['ArrowRight'] });
});
