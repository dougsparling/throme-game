// What a playtester would write down, noted as the bot plays: who was on
// screen, what they did, and how long each place took.
export class Diary {
  constructor() { this.places = []; this.who = {}; this.map = 0; this.menus = 0; this.story = 0; this.swaps = 0; }
  // Called after every tick.
  note(t, ticks) {
    const mode = t.mode;
    if (mode === 'level' && t.world) this.area(t, ticks);
    else { this.close(ticks); if (mode === 'overworld') this.map++; else if (mode === 'story') this.story++; else this.menus++; }
  }
  close(ticks) { if (this.now) { this.now.ticks = ticks - this.now.at; this.now.end = this.tail; this.places.push(this.now); this.now = null; this.level = null; } }
  area(t, ticks) {
    const { world, player, level } = t, id = player.character.id;
    if (level !== this.level) {
      this.close(ticks);
      this.level = level;
      this.hp = new Map();
      this.now = { name: level.name, kind: level.kind, beat: t.story.index, at: ticks, dealt: 0, lost: 0, foes: world.beasts.length, killed: 0, quiet: 0 };
      this.wasHealth = { ...player.health };
      this.last = id;
    }
    const n = this.now, w = this.who[id] ||= { ticks: 0, dealt: 0, kills: 0, lost: 0 };
    if (id !== this.last) { this.swaps++; this.last = id; }
    w.ticks++;
    (n.who ||= {})[id] = (n.who[id] || 0) + 1;
    // Damage done, by whoever was on screen; and what was left, or never woke.
    let any = false;
    const credit = (was, now) => { const d = was - Math.max(0, now); w.dealt += d; if (now <= 0) { w.kills++; n.killed++; } n.dealt += d; };
    const alive = new Set(world.beasts);
    for (const b of world.beasts) {
      const was = this.hp.get(b);
      if (was > 0 && b.hp < was) { credit(was, b.hp); any = true; }
      this.hp.set(b, b.hp);
    }
    for (const [b, was] of this.hp) if (!alive.has(b)) { if (was > 0 && b.hp <= 0) { credit(was, 0); any = true; } this.hp.delete(b); }
    for (const c in player.health) { const d = (this.wasHealth[c] ?? player.health[c]) - player.health[c]; if (d > 0) { n.lost += d; (this.who[c] ||= { ticks: 0, dealt: 0, kills: 0, lost: 0 }).lost += d; any = true; } }
    this.wasHealth = { ...player.health };
    n.quiet = any ? 0 : n.quiet + 1;
    n.longest = Math.max(n.longest || 0, n.quiet);
    this.tail = { left: world.beasts.filter((b) => b.hp > 0 && !['panel', 'plate', 'nodule'].includes(b.kind)).length, idle: world.beasts.filter((b) => b.state === 'idle').length };
  }
  done(ticks) { this.close(ticks); return { places: this.places, who: this.who, map: this.map, menus: this.menus, story: this.story, swaps: this.swaps }; }
}
