// The bot: looks at the game as it stands and says which buttons to hold
// this tick. The parts are fight.js (areas), map.js (maps) and hub.js (hubs);
// what to do next in the story is in plan.js.
import { Fighter } from './fight.js';
import { Driver } from './map.js';
import { hubMove } from './hub.js';
import { nextMove, fightOptions } from './plan.js';

export class Bot {
  constructor(options = {}) {
    this.options = { page: 40, ...options };
    this.fighter = new Fighter(options);
    this.driver = new Driver();
    this.wait = 0;       // ticks before the next press in a menu
    this.diary = options.diary || null;
    this.memo = {};      // what plan.js wants to remember
  }

  // One press, and a moment before another.
  press(button, rest = 7) {
    if (this.wait > 0 || this.held?.[button]) return {}; // a button that is down has to come up first
    this.wait = rest;
    return { [button]: true };
  }

  menuTo(at, ui) {
    if (ui.at === at) return this.press('attack');
    const n = ui.items.length, down = (at - ui.at + n) % n;
    return this.press(down <= n / 2 ? 'down' : 'up', 4);
  }

  think(t) { return (this.held = this.decide(t)); }

  decide(t) {
    if (this.wait > 0) this.wait--;
    const ui = t.ui;
    if (ui.busy) return {};
    switch (ui.menu) {
      case 'help': return this.press('cancel');
      case 'swap': {
        const list = t.menu.characters, f = this.fighter;
        let to = f.swapTo ? list.findIndex((c) => c.id === f.swapTo) : -1;
        if (to < 0 || ui.forced) {
          let v = -Infinity;
          list.forEach((c, i) => { const w = f.level ? f.worth(c, t) : 0; if (w > v) { v = w; to = i; } });
        }
        if (ui.at === to) { const out = this.press('attack', 5); if (out.attack) f.swapTo = null; return out; }
        return this.press((ui.at % 2) !== (to % 2) && (ui.at ^ 1) < list.length ? 'right' : 'down', 4);
      }
      case 'title': return this.menuTo(ui.ids.indexOf(!this.options.fresh && ui.ids.includes('continue') ? 'continue' : 'new'), ui);
      case 'difficulty': return this.menuTo(ui.ids.indexOf(this.options.difficulty || 'normal'), ui);
      case 'choice': case 'forge': case 'split': case 'pause': return nextMove(this, t, ui);
      case 'hub': case 'roster': case 'heal': case 'assign': case 'kinds': {
        const plan = nextMove(this, t, ui), move = hubMove(t, ui, plan);
        if (move.back) return this.press('cancel');
        const out = this.menuTo(move.at, ui);
        // Somebody who will not come after all: asked three times and no more.
        if (move.toggles && out.attack && !t.party.some((c) => c.id === move.toggles) && (this.memo.tries[move.toggles] = (this.memo.tries[move.toggles] || 0) + 1) > 2) this.memo.barred.add(move.toggles);
        return out;
      }
    }
    switch (t.mode) {
      case 'story': return this.press('attack', this.options.page);
      case 'ending': case 'voyage': case 'gate': case 'liftoff': case 'gameover': return {}; // there to be watched
      case 'level': return t.kneeling || t.wiping || (t.world && t.world.finale) ? {} : t.canTalk ? this.press('attack') : (Object.assign(this.fighter.options, fightOptions(this, t)), this.fighter.act(t));
      case 'overworld': return nextMove(this, t, ui) || {};
    }
    return {};
  }
}

// ---- running it ----
// Play until `until(t, bot)` says so, or the ticks run out. Returns what
// happened, with every hit taken and by what.
export function play(bot, until, limit = 200000) {
  const H = window.harness, { BIT } = H, hits = [], events = [];
  const start = H.ticks;
  let mode = '', last = null;
  const why = () => {
    const t = window.throme, p = t.player, near = [];
    if (t.mode !== 'level' || !t.world) return t.mode;
    for (const s of t.world.shots) if (s.hostile && Math.hypot(s.x - p.x - 5, s.y - p.y - 14) < 26) near.push(`shot:${s.kind}`);
    for (const b of t.world.beasts) if (Math.hypot(b.x + b.w / 2 - p.x - 5, b.y + b.h / 2 - p.y - 14) < 46) near.push(`${b.kind}/${b.state}`);
    return near.slice(0, 4).join(' ');
  };
  let result = 'limit', fresh = H.ticks, least = Infinity, was = '';
  const seen = new Set();
  while (H.ticks - start < limit) {
    const t = window.throme;
    const stop = until(t, bot);
    if (stop) { result = stop; break; }
    // Nowhere new, nothing hit and nothing said for a good while: stuck.
    const spot = t.mode === 'overworld' ? `${t.map.vehicleTile().x >> 2},${t.map.vehicleTile().y >> 2}` : t.mode === 'level' ? `${t.level.name}${t.player.x >> 6},${t.player.y >> 6}` : `${t.mode}${t.pageWords?.[0]?.slice(0, 20)}`;
    const hurt = t.mode === 'level' && t.world ? t.world.beasts.reduce((n, b) => n + b.hp, 0) : 0;
    if (!seen.has(spot) || hurt < least) { if (seen.size > 2 && !seen.has(spot)) seen.clear(); seen.add(spot); least = hurt; fresh = H.ticks; }
    if (mode !== was) { was = mode; seen.clear(); least = Infinity; fresh = H.ticks; }
    if (H.ticks - fresh > 5000 && t.mode !== 'ending') { result = 'stuck'; break; }
    if (bot.options.arrowDies) { const id = t.player.character.id; if (bot.wasWho === 'michael' && id !== 'michael' && t.world) for (const q of t.world.shots) if (q.kind === 'arrow') q.life = 0; bot.wasWho = id; } // from before the game took it away itself (setCharacter in src/player.js): nothing is left to do here
    const health = { ...t.player.health }, about = t.mode === 'level' ? why() : '', dead = t.fallen.size;
    const o = bot.think(t);
    let mask = 0;
    for (const b in o) if (o[b] === true && BIT[b]) mask |= BIT[b];
    H.tick(mask, o.mx ?? H.mx, o.my ?? H.my);
    for (const id in health) if (t.player.health[id] < health[id]) hits.push({ tick: H.ticks, who: id, lost: health[id] - t.player.health[id], left: t.player.health[id], where: t.mode === 'level' ? t.level.name : t.mode, x: Math.round(t.player.x), y: Math.round(t.player.y), by: about || why(), idea: bot.fighter.expects });
    if (bot.diary) bot.diary.note(window.throme, H.ticks);
    if (t.fallen.size > dead) events.push(`${H.ticks} FELL ${[...t.fallen].pop().id} in ${t.level?.name} x${Math.round(t.player.x)} (${t.player.dead}) by ${about}`);
    if (t.fallen.size > dead && t.player.dead === 'pit' && !window.pitTrail) window.pitTrail = bot.fighter.trail.slice();
    const now = t.mode === 'level' ? `level:${t.level.name}:${t.level.kind}` : `${t.mode}`;
    if (now !== mode) { mode = now; events.push(`${H.ticks} ${now} beat=${t.story.beat.id}`); }
    last = now;
  }
  const t = window.throme;
  return { result, last, ticks: H.ticks - start, hits, events, state: summary(t), thinking: thinking(bot, t), pit: window.pitTrail, diary: bot.diary?.done(H.ticks) };
}

function summary(t) {
  const health = {};
  for (const c of t.recruited) health[c.id] = t.fallen.has(c) ? 0 : t.player.health[c.id] ?? c.maxHealth;
  const { raw, biomedical, reanimation, powers, equipped } = t.crystal;
  const at = t.map.vehicleTile();
  return { beat: t.story.index, id: t.story.beat.id, mode: t.mode, health, party: t.party.map((c) => c.id), raw, biomedical, reanimation, powers: Object.fromEntries(Object.entries(powers).filter(([, n]) => n)), equipped: { ...equipped }, at, x: Math.round(t.player.x), y: Math.round(t.player.y), ui: t.ui.menu || '' };
}

// What is on its mind, for finding out why it is stuck.
function thinking(bot, t) {
  const f = bot.fighter, p = t.player, on = t.mode === 'level' && f.level === t.level && f.g;
  return JSON.stringify({ ui: t.ui.menu && { ...t.ui, items: undefined }, who: p.character.id, x: p.x | 0, y: p.y | 0, vx: p.vx, vy: p.vy, mode: p.mode, ...(on ? { goal: f.g.key, far: Math.round(f.far(p, t.level)), idea: f.idea, harm: f.expects, push: f.pushUntil > f.tick, target: f.target && `${f.target.kind}/${f.target.state}@${f.target.x | 0},${f.target.y | 0} hp${f.target.hp}`, foes: f.foes.length, near: [...f.lastSeen].slice(0, 4).map(([b, s]) => `${b.kind}@${s.x | 0},${s.y | 0}`), exit: [t.level.exitX, t.level.exitLeftX], left: t.world.foesLeft() } : {}) });
}
