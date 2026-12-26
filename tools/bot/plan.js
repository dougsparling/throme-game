// What to do next: where the story is, and what that wants of the bot on
// the maps, in the menus along the way, and in the areas that need more than
// going through and fighting.
import { hpOf, alive } from './hub.js';

const TILE = 16;
const DIRS = [[0, -1, 'up'], [1, 0, 'right'], [0, 1, 'down'], [-1, 0, 'left']];
const missing = (t, among = alive(t)) => among.reduce((n, c) => n + c.maxHealth - hpOf(t, c), 0);
const here = (t) => t.party.filter((c) => !t.fallen.has(c));
const strength = (t) => here(t).reduce((n, c) => n + hpOf(t, c), 0);

// Drive to a place and go in.
function goTo(bot, t, area, extra = null) {
  const c = t.map.cityFor(area), at = t.map.vehicleTile();
  if (c.x === at.x && c.y === at.y && !t.map.vehicle.moving) return bot.press('attack', 12);
  return hold(bot.driver.steer(t, [{ x: c.x, y: c.y }], extra));
}
const hold = (dir) => (dir ? { [dir]: true } : {});

// Out on the map with somebody who can see to crystal (Thomas, or the field
// kit), and with crystal to use: into the map's menu for it. Null if not.
function mendHere(bot, t) {
  const { crystal } = t, ids = (t.party.some((c) => c.id === 'thomas') && 'crystal') || (t.kitHolder && t.party.some((c) => c.id === t.kitHolder) && 'kit');
  if (bot.options.noMend) return null;
  if (!ids || t.map.vehicle.moving || t.map.scene || t.map.watching) return null;
  const reach = t.healable.map((id) => t.characters.find((c) => c.id === id)).filter((c) => t.recruited.has(c) && !t.fallen.has(c));
  const worst = Math.max(0, ...reach.map((c) => c.maxHealth - hpOf(t, c)));
  const wants = (unknown(t) > 0 && ids === 'crystal') || (crystal.biomedical > 0 && (worst >= 6 || reach.some((c) => c.golem && c.maxHealth - hpOf(t, c) >= 2))) || (crystal.reanimation > 0 && t.healable.some((id) => [...t.fallen].some((c) => c.id === id)));
  const mark = `${crystal.raw},${crystal.biomedical},${crystal.reanimation},${missing(t, reach)}`;
  if (!wants || bot.memo.mended === mark) return null;
  bot.memo.mending = ids;
  bot.memo.mended = mark;
  return bot.press('menu', 8);
}

// Vials it is any use asking about: the greenhouse's is for Atlas, and nobody can say what it is while he is dead.
export const unknown = (t) => t.crystal.raw - ([...t.fallen].some((c) => c.id === 'atlas') ? t.crystal.sorted.greenhouse : 0);

// The optional places worth going to on the way, by beat.
// With `errands: 'all'`, everything optional that the bot can do; 'none', nothing.
const EVERYTHING = { beaconFound: ['ruin7'], gan: ['mlab'], toSaigon: ['ruin5', 'ruin1', 'ruin2'], toCisguard: ['ruin6', 'ruin3', 'ruin4'], forge: ['lab', 'barracks', 'greenhouse'] };
const errandsOf = (bot, t) => { const e = bot.options.errands, id = t.story.beat.id; return (e === 'none' ? [] : e === 'all' ? EVERYTHING[id] : e ? e[id] : ERRANDS[id]) || []; };
const ERRANDS = {
  toSaigon: ['ruin5'],
  toCisguard: ['ruin6'],
};

function throme(bot, t) {
  const at = t.story.beat.at, map = t.overworld;
  const mend = mendHere(bot, t);
  if (mend) return mend;
  if (at === 'ship') return ships(bot, t);
  // Back to the Village when it would do some good.
  const { biomedical, reanimation } = t.crystal, raw = unknown(t), vials = raw + biomedical;
  const helps = (vials >= 2 && missing(t) >= 10 && strength(t) < 22) || (reanimation && t.fallen.size) || (raw >= 4 && missing(t) >= 8);
  const mark = `${vials},${reanimation},${missing(t)}`;
  if (helps && bot.memo.visited !== mark && at !== 'home') { bot.memo.visiting = mark; return goTo(bot, t, 'village'); }
  if (at === 'port' && !t.orionUpgraded) return goTo(bot, t, 'village'); // Thomas has something for the Orion
  for (const area of errandsOf(bot, t)) {
    const c = map.cityFor(area);
    if (area === 'mlab' && (!t.party.some((q) => q.id === 'malloc') || (bot.memo.hatch || 0) > 3)) continue; // only he can open it
    if (c && c.revealed && !c.cleared) { const o = goTo(bot, t, area, map.desertOpen ? worm(t) : null); if (area === 'mlab' && o.attack) bot.memo.hatch = (bot.memo.hatch || 0) + 1; return o; }
  }
  const extra = map.desertOpen ? worm(t) : null;
  if (at === 'gate' || at === 'hall') return goTo(bot, t, 'saigon');
  if (at === 'caught' || at === 'identify') return goTo(bot, t, 'village');
  if (at === 'tower' || at === 'roof') return goTo(bot, t, 'port', extra);
  if (at === 'tent' || at === 'command') return goTo(bot, t, 'camp');
  return goTo(bot, t, map.cityFor(at) ? at : 'village', extra);
}

// Keep off the sign of the worm in the sand, and where it is about to come up.
function worm(t) {
  const w = t.map.worm;
  if (!w) return null;
  const wx = Math.floor(w.x / TILE), wy = Math.floor(w.y / TILE);
  return (x, y, ticks) => {
    const d = Math.max(Math.abs(x - wx), Math.abs(y - wy));
    return d > 4 || ticks > 170 ? 0 : [40, 40, 34, 14, 5][d] * (t.map.burrows(x, y) ? 1 : 0.4);
  };
}

// ---- the raid on Molunis ----
function raid(bot, t) {
  const map = t.molunis;
  if (map.watching) return bot.press('attack', 20);
  const mend = mendHere(bot, t);
  if (mend) return mend;
  const door = map.cities.find((c) => c.hub);
  if (!map.raid) return goTo(bot, t, door.area);
  // Whichever buggy is nearest to getting in. The arrows point to them.
  const list = map.raid.buggies.filter((b) => !(b.cool > 30)).sort((a, b) => a.route.length - b.route.length);
  if (!list.length || strength(t) < 9) return hold(bot.driver.steer(t, [{ x: door.x, y: door.y + 1 }].filter((p) => !map.solidAt(p.x, p.y))));
  const at = map.vehicleTile(), b = list[0], tile = { x: Math.floor(b.x / TILE), y: Math.floor(b.y / TILE) };
  if (tile.x === at.x && tile.y === at.y) return {};
  // Meet it on its way: the first tile of its route that can be got to first.
  const dist = bot.driver.spread(map, [at]);
  let meet = tile;
  b.route.some((p, i) => { if (dist[p.y * map.width + p.x] * 13 <= (i + 1) * 61) { meet = p; return true; } return false; });
  return hold(bot.driver.steer(t, [meet.x === at.x && meet.y === at.y ? tile : meet]));
}

// ---- the ships at the port ----
function ships(bot, t) {
  const map = t.overworld;
  if (map.scene || map.watching) return bot.press('attack', 20);
  if (!map.raid) return goTo(bot, t, 'port', worm(t));
  const left = map.standing(), at = map.vehicleTile();
  // Two parties, and healing to be done: bring them together, and have Thomas see to both.
  if (t.otherSquad && !map.engaged && !map.vehicle.moving && map.idle) {
    const { raw, biomedical } = t.crystal, all = alive(t).filter((c) => t.otherSquad.includes(c.id) || t.party.includes(c));
    const hurt = all.filter((c) => c.maxHealth - hpOf(t, c) >= 6).length;
    if (raw + biomedical > 0 && hurt) {
      const beside = Math.max(Math.abs(at.x - map.idle.x), Math.abs(at.y - map.idle.y)) <= 1;
      if (!t.party.some((c) => c.id === 'thomas')) { if (t.otherSquad.includes('thomas') && (beside || strength(t) < 12)) return bot.press('squad', 30); }
      if (!beside) {
        const spots = DIRS.map(([dx, dy]) => ({ x: map.idle.x + dx, y: map.idle.y + dy })).filter((p) => !map.solidAt(p.x, p.y));
        if (spots.length) return hold(bot.driver.steer(t, spots, worm(t)));
      }
    }
  }
  // Aboard the last ship something has to be shot from a way off: go with somebody who can.
  const shoots = (ids) => ids.some((id) => ['michael', 'malloc', 'judas'].includes(id) && ![...t.fallen].some((c) => c.id === id));
  if (left.length === 1 && t.otherSquad && !map.vehicle.moving && !shoots(t.party.map((c) => c.id)) && shoots(t.otherSquad)) return bot.press('squad', 30);
  // The nearest launch tower with its ship still by it; the last ship itself once it is rammed.
  const spots = [];
  for (const s of left) {
    const into = s.rammed ? s : s.tower || s;
    for (const [dx, dy, name] of DIRS) if (!map.solidAt(into.x - dx, into.y - dy)) spots.push({ x: into.x - dx, y: into.y - dy, name });
  }
  const on = spots.find((p) => p.x === at.x && p.y === at.y);
  if (on && !map.vehicle.moving) return { [on.name]: true };
  const under = worm(t);
  return hold(bot.driver.steer(t, spots, (x, y, ticks) => {
    let c = under ? under(x, y, ticks) : 0;
    for (const b of map.raid.buggies) {
      if (ticks > 80 || b === map.engaged) continue;
      const d = Math.max(Math.abs(x - b.x / TILE + 0.5), Math.abs(y - b.y / TILE + 0.5)) - ticks * 1.15 / TILE * 0.5;
      if (d < 1.6) c += (2 - Math.max(0, d)) * 4;
    }
    return c;
  }));
}

// ---- the encampment ----
function camp(bot, t) {
  const map = t.campMap;
  const mend = mendHere(bot, t);
  if (mend) return mend;
  if (map.cityFor('command').cleared) return goTo(bot, t, 'campOut');
  for (const area of bot.options.campStops ?? ['infirmary', 'jail', 'armoury']) {
    const c = map.cityFor(area);
    if (c && !c.cleared) return goTo(bot, t, area);
  }
  return goTo(bot, t, 'command');
}

// ---- Soltaris ----
function soltaris(bot, t) {
  const map = t.soltaris;
  if (map.scene) return bot.press('attack', 20);
  const mend = mendHere(bot, t);
  if (mend) return mend;
  if (map.vehicle.moving) return hold(bot.driver.last);
  const at = map.vehicleTile(), half = at.y < map.height / 2 ? 'b' : 'a';
  if (t.story.beat.at === 'core') return goTo(bot, t, `entry_${half}`, lights(map));
  const mine = (c) => (c.y < map.height / 2 ? 'b' : 'a') === half && c.revealed && !c.cleared && !!bot.driver.look(map).flags[c.y * map.width + c.x];
  const goals = map.cities.filter((c) => mine(c) && c.flips);
  // The offices, for whoever wants them: what can be walked to from here.
  if (bot.options.offices) { const near = bot.driver.spread(map, [at]), office = map.cities.find((c) => mine(c) && c.office && near[c.y * map.width + c.x] >= 0 && !(bot.memo.offices ||= {})[c.area]?.over); if (office) { const m = bot.memo.offices[office.area] ||= { n: 0 }; if (at.x === office.x && at.y === office.y && ++m.n > 60) m.over = true; return goTo(bot, t, office.area, lights(map)); } }
  const entry = map.cityFor(`entry_${half}`);
  const other = half === 'a' ? 'b' : 'a';
  // The override, once everything on this side has been pulled for the others.
  const pulled = map.thrown.filter((s) => s[0] === half).length === 3;
  if (!goals.length && entry.revealed && !entry.cleared && pulled) goals.push(entry);
  if (!goals.length) {
    // Somewhere in this half not looked at yet?
    const s = bot.driver.look(map), W = map.width, dist = bot.driver.spread(map, [at]);
    let next = null;
    for (let y = 0; y < map.height; y++) for (let x = 0; x < W; x++) {
      const k = y * W + x;
      if (!s.flags[k] && dist[k] > 0 && (y < map.height / 2 ? 'b' : 'a') === half && y < map.height - 5 && y > 4 && x > 4 && x < W - 5 && map.spec.litAt(map, x, y) && (!next || dist[k] < next.d)) next = { x, y, d: dist[k] };
    }
    if (next) return hold(bot.driver.steer(t, [next], lights(map)));
    // Or past a passage that has not been through yet.
    const onward = map.cities.filter((c) => c.passage && s.flags[c.y * W + c.x] && dist[c.y * W + c.x] >= 0 && (dist[map.cityFor(c.far).y * W + map.cityFor(c.far).x] < 0)
      && !goalsPast(bot, map, map.cityFor(c.far))).sort((a, b) => dist[a.y * W + a.x] - dist[b.y * W + b.x])[0];
    if (onward) return goTo(bot, t, onward.area, lights(map));
    if (map.overrides.includes(other)) return {};
    return map.vehicle.moving ? hold(bot.driver.last) : bot.press('squad', 30);
  }
  return through(bot, t, goals[0]);
}

// Whether everything past the far end of a passage is known already.
function goalsPast(bot, map, end) {
  const s = bot.driver.look(map), W = map.width, dist = bot.driver.spread(map, [end]);
  for (let y = 5; y < map.height - 5; y++) for (let x = 5; x < W - 5; x++) if (!s.flags[y * W + x] && dist[y * W + x] > 0 && map.spec.litAt(map, x, y)) return false;
  return true;
}

// To a place on Soltaris, by the passages if there is no way round.
function through(bot, t, goal) {
  const map = t.map, at = map.vehicleTile(), W = map.width, extra = lights(map);
  const reach = (from) => bot.driver.spread(map, [from]);
  const near = reach(at);
  if (near[goal.y * W + goal.x] >= 0) return goTo(bot, t, goal.area, extra);
  const far = reach(goal);
  const doors = map.cities.filter((c) => c.passage && c.revealed && bot.driver.look(map).flags[c.y * W + c.x] && near[c.y * W + c.x] >= 0);
  let best = null;
  for (const d of doors) {
    const end = map.cityFor(d.far), n = far[end.y * W + end.x];
    if (n >= 0 && (!best || n + near[d.y * W + d.x] < best.n)) best = { n: n + near[d.y * W + d.x], d };
  }
  return best ? goTo(bot, t, best.d.area, extra) : {};
}
// Searchlights go about at random: keep out of where they could be.
function lights(map) {
  const list = map.lights.filter((l) => map.lit.has(l.section)), W = map.width;
  const nooks = new Set(map.cities.filter((k) => k.nook).map((k) => k.y * W + k.x));
  return (x, y, ticks) => {
    if (nooks.has(y * W + x)) return 0;
    let c = 0;
    const spread = Math.min(ticks, 90) * 1.08, cx = x * TILE + 8, cy = y * TILE + 8;
    for (const l of list) {
      const dx = cx - l.x, dy = cy - l.y, most = Math.max(4, spread) + l.r + 6;
      if (dx > most || -dx > most || dy > most || -dy > most) continue;
      const d = Math.hypot(dx, dy) - l.r - 6;
      if (d < 4) c += 30 * Math.max(0.25, 1 - ticks / 60);
      else if (d < spread) c += 9 * ((l.to.x - l.x) * dx + (l.to.y - l.y) * dy >= 0 ? 1 : 0.5) * (1 - Math.min(0.85, ticks / 110));
    }
    return c;
  };
}

// ---- what to do on a map, or in a menu ----
export function nextMove(bot, t, ui) {
  const at = t.story.beat.at;
  if (ui.menu === 'pause') {
    const i = bot.memo.mending ? ui.items.indexOf(bot.memo.mending) : -1;
    bot.memo.field = true;
    return i >= 0 ? bot.menuTo(i, ui) : bot.press('cancel');
  }
  if (ui.menu === 'choice') return bot.menuTo(0, ui); // raid; hold; go on
  if (ui.menu === 'split') {
    // Two parties as strong as each other.
    const second = ['michael', 'atlas', 'judas', 'burke'], wrong = ui.sides.findIndex((side, i) => side !== (second.includes(ui.items[i]) ? 1 : 0));
    const sizes = [0, 1].map((g) => ui.items.filter((id) => id !== 'go' && second.includes(id) === !!g).length);
    return bot.menuTo(wrong >= 0 && sizes[0] && sizes[1] ? wrong : ui.items.length - 1, ui);
  }
  if (ui.menu === 'forge') {
    if (ui.left > 0 && bot.options.forge && ui.items.includes(bot.options.forge[ui.left - 1])) return bot.menuTo(Math.max(0, ui.items.indexOf(bot.options.forge[ui.left - 1])), ui);
    if (ui.left > 0) {
      const down = t.fallen.size, had = t.crystal.reanimation + (t.forgeMix.reanimation || 0);
      const want = down > had ? 'reanimation' : ['ward', 'vitality', 'armour', 'biomedical'].find((k) => ui.items.includes(k) && !t.forgeMix[k]) || 'biomedical';
      return bot.menuTo(Math.max(ui.items.indexOf(want), ui.items.findIndex((k) => k !== 'anti' && k !== 'commit')), ui);
    }
    return bot.menuTo(ui.items.indexOf('commit'), ui);
  }
  if (ui.hub || ['roster', 'heal', 'assign', 'kinds'].includes(ui.menu)) {
    if (ui.hub !== 'field') bot.memo.visited = `${t.crystal.raw + t.crystal.biomedical},${t.crystal.reanimation},${missing(t)}`;
    if (bot.memo.beat !== t.story.index) { bot.memo.beat = t.story.index; bot.memo.barred = new Set(); bot.memo.tries = {}; }
    const generous = ['outer', 'dock'].includes(ui.hub) || (bot.memo.generous && !ui.hub);
    if (ui.hub) bot.memo.generous = generous;
    if (ui.hub && ui.hub !== 'field') bot.memo.fetched = `${t.story.index},${t.recruited.size}`;
    return {
      then: at === 'village' ? 'speak' : at === 'hall' ? 'toForge' : ui.hub === 'outer' ? 'toCore' : at === 'identify' ? 'identify' : 'leave',
      noMend: bot.options.noMend, unknown: unknown(t), wear: bot.options.wear, bar: [...bot.memo.barred, ...(bot.options.never || [])], generous, need: bot.options.always,
      rank: at === 'core' ? { thomas: 12, malloc: 9, michael: 8, jasper: 1, burke: 1 } : bot.options.rank,
    };
  }
  if (t.mode === 'overworld') {
    if (t.map.scene || t.map.watching) return bot.press('attack', 20);
    if (t.map === t.overworld) return throme(bot, t);
    if (t.map === t.campMap) return camp(bot, t);
    if (t.map === t.soltaris) return soltaris(bot, t);
    if (at === 'defend') return raid(bot, t);
    const mend = mendHere(bot, t);
    if (mend) return mend;
    for (const area of errandsOf(bot, t)) { const c = t.map.cityFor(area); if (c && c.revealed && !c.cleared) return goTo(bot, t, area); }
    // Somebody wanted along is waiting at the hub: by way of there, once a beat.
    const wanted = (bot.options.always || []).some((id) => alive(t).some((c) => c.id === id) && !t.party.some((c) => c.id === id));
    if (wanted && bot.memo.fetched !== `${t.story.index},${t.recruited.size}` && !t.otherSquad) return goTo(bot, t, t.map.cities.find((c) => c.hub).area);
    return goTo(bot, t, t.map.cityFor(at) ? at : t.map.cities.find((c) => c.hub).area);
  }
  return {};
}

export function fightOptions(bot, t) {
  const o = { zones: t.level?.kind === 'core' ? coreZones : null }, { level, world } = t;
  // Strategies being tried out (study.mjs).
  if (bot.options.runDrones && level) o.pacifist = ['MOLUNIS CONCOURSE', 'PLANETARY DEFENCE'].includes(level.name);
  if (bot.options.run && level) {
    // Run past whatever can be run past.
    const held = level.mustKillAll || level.lastKneels || ['raid', 'launch', 'core', 'worm', 'breakout'].includes(level.kind) || world.boss() || (world.rescue && world.rescue.needsClear && !world.rescue.done)
      || world.beasts.some((b) => b.kind === 'node') || level.walls.some((w) => w.on);
    o.pacifist = !held;
  }
  if (bot.options.farm && level) {
    // In and out of Saigon for vials first.
    const m = bot.memo;
    if (level.name === 'SAIGON' && level !== m.farmed) {
      if (t.player.x > 430 && !world.crystals.length) o.flee = (m.trips || 0) < bot.options.farm;
      else o.flee = bot.fighter.options.flee && level === m.fleeing;
      if (o.flee && m.fleeing !== level) { m.fleeing = level; m.trips = (m.trips || 0) + 1; }
    } else o.flee = false;
  }
  return o;
}

// Genesis's beams and its floor.
function coreZones(t, out) {
  const w = t.world, core = w.beasts.find((b) => b.kind === 'core');
  if (!core) return;
  const cx = core.x + 16, cy = core.y + 16, floor = (t.level.height - 2) * TILE;
  for (const l of w.beams) {
    out.zones.push({ damage: 2, hits: (i, x, y, h) => {
      const at = l.t + i;
      if (at < l.warn || at > l.warn + l.ticks) return false;
      const a = l.a + l.turn * (at - Math.max(l.t, l.warn) + 1), ux = Math.cos(a), uy = Math.sin(a), px = x + 5 - cx;
      return [y + 4, y + h / 2, y + h - 4].some((yy) => { const py = yy - cy; return px * ux + py * uy > 17 && Math.abs(px * uy - py * ux) < 9; });
    } });
  }
  if (w.live) out.zones.push({ damage: 2, hits: (i, x, y, h) => w.live && w.live.t + i >= 78 && w.live.t + i < 212 && y + h > floor - 9 });
}
