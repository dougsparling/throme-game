// What a playtester would write down, noted as the bot plays: who was on
// screen, what they did, how long each place took, and what looked odd.
export class Diary {
  constructor() { this.places = []; this.who = {}; this.vials = { found: 0 }; this.odd = []; this.map = 0; this.menus = 0; this.story = 0; this.spells = {}; this.swaps = 0; }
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
      this.still = new Map();
      this.now = { name: level.name, kind: level.kind, beat: t.story.index, at: ticks, dealt: 0, lost: 0, foes: world.beasts.length, killed: 0, quiet: 0, back: 0, far: 0 };
      this.wasHealth = { ...player.health };
      this.last = id;
    }
    const n = this.now, w = this.who[id] ||= { ticks: 0, dealt: 0, kills: 0, lost: 0, by: {} };
    if (id !== this.last) { this.swaps++; this.last = id; }
    w.ticks++;
    // Michael's arrowhead still flying with somebody else on screen, and what it hits.
    const arrow = world.shots.find((s) => s.kind === 'arrow'), stray = !!arrow && id !== 'michael';
    if (stray && !this.stray) n.strays = (n.strays || 0) + 1;
    if (this.stray && !arrow && world.arrowLanded && id !== 'michael') { n.strayHits = (n.strayHits || 0) + 1; (n.strayBy ||= {})[id] = (n.strayBy[id] || 0) + 1; }
    this.stray = stray;
    (n.who ||= {})[id] = (n.who[id] || 0) + 1;
    // Damage done, by whoever was on screen; and what never moved, or never woke.
    let any = false;
    const hit = stray || (world.arrowLanded && id !== 'michael'); // it is his, whoever is there when it lands
    const credit = (b, was, now) => { const d = was - Math.max(0, now), his = hit && world.arrowLanded && d <= 13 && (d >= 9 || now <= 0) ? (this.who.michael ||= { ticks: 0, dealt: 0, kills: 0, lost: 0, by: {} }) : w; his.dealt += d; if (now <= 0) { his.kills++; n.killed++; } n.dealt += d; n.strayDealt = (n.strayDealt || 0) + (his === w ? 0 : d); };
    const alive = new Set(world.beasts);
    for (const b of world.beasts) {
      const was = this.hp.get(b);
      if (was > 0 && b.hp < was) { credit(b, was, b.hp); any = true; }
      this.hp.set(b, b.hp);
    }
    for (const [b, was] of this.hp) if (!alive.has(b)) { if (was > 0 && b.hp <= 0) { credit(b, was, 0); any = true; } this.hp.delete(b); }
    for (const c in player.health) { const d = (this.wasHealth[c] ?? player.health[c]) - player.health[c]; if (d > 0) { n.lost += d; (this.who[c] ||= { ticks: 0, dealt: 0, kills: 0, lost: 0, by: {} }).lost += d; any = true; } }
    this.wasHealth = { ...player.health };
    n.quiet = any ? 0 : n.quiet + 1;
    n.longest = Math.max(n.longest || 0, n.quiet);
    this.tail = { left: world.beasts.filter((b) => b.hp > 0 && !['panel', 'plate', 'nodule'].includes(b.kind)).length, idle: world.beasts.filter((b) => b.state === 'idle').length };
  }
  done(ticks) { this.close(ticks); return { places: this.places, who: this.who, map: this.map, menus: this.menus, story: this.story, swaps: this.swaps }; }
}
