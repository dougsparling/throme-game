// One fight at a time, over and over: who, wearing what, in which fight.
//   node tools/bot/arena.mjs --jobs jobs.json --out out.json
// A job: { party: ['atlas'], wear: { atlas: ['ward', 'haste'] }, fight: 'gan', options: {}, seeds: 6, first: 1 }
// Comes back as [won, median seconds, mean health lost, world seconds, ...] to a job.
import { cpus } from 'node:os';
import { readFileSync, writeFileSync } from 'node:fs';
import { serve, launch, open } from './lib.mjs';
const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };
export const inPage = async (jobs) => {
  const { Bot, play } = await import('/tools/bot/brain.js');
  const H = window.harness, T = () => window.throme;
  const FIGHTS = { raid: 9, launch: 22, ruined: 12, gan: 18, walter: 21, genesis: 26, epsilon: 14, passage: 25, road: 4, metro: 2, tower: 20 };
  const out = [];
  if (!localStorage.getItem('throme-slot-0')) { await H.begin(1); T().dev.hooks.jumpTo(2); T().save(); T().slots.save(0); }
  for (const job of jobs) {
    const runs = [];
    for (let k = 0; k < job.seeds; k++) {
      await H.begin(job.first + k, 0);
      const h = T().dev.hooks, beat = FIGHTS[job.fight], t0 = T;
      h.jumpTo(beat); h.fillRoster(); h.healAll();
      const has = (id) => T().party.some((c) => c.id === id);
      for (const id of job.party) if (!has(id)) { if (T().party.length >= 4) h.toggle(T().party.find((c) => !job.party.includes(c.id)).id); h.toggle(id); }
      for (const c of [...T().party]) if (!job.party.includes(c.id)) h.toggle(c.id);
      if (T().party.length !== job.party.length) { runs.push({ r: 'refused' }); continue; }
      for (const c of T().characters) T().assign(c.id, null);
      for (const [id, kinds] of Object.entries(job.wear || {})) for (const kind of kinds) { T().crystal.powers[kind]++; if (T().assign(id, kind) === false) throw new Error(`${id} cannot wear ${kinds}`); }
      for (const c of T().characters) T().player.health[c.id] = c.maxHealth;
      if (job.fight === 'raid') { const m = T().molunis; m.startRaid(); m.raid.show = null; m.raid.buggies.push({ id: 0, x: 200, y: 200, dir: 0, cool: 0, route: [] }); T().enterRaid(m.raid.buggies[0]); }
      else if (job.fight === 'launch') { T().overworld.landNow(); T().enterPort(0); } else if (job.fight === 'genesis') T().enterCore(); else if (job.fight === 'passage') T().enterPassage('pass_b_p');
      else if (['ruined', 'road', 'metro'].includes(job.fight)) T().enterCity(T().overworld.cityFor({ ruined: 'cisguard', road: 'road', metro: 'saigon' }[job.fight]));
      const at = T().story.index, bot = new Bot({ abilities: true, ...job.options });
      let seen = false, name = '', from = 0, world = null, ran = 0, swaps = 0, on = null;
      const health = () => T().characters.reduce((n, c) => n + (T().player.health[c.id] ?? c.maxHealth), 0), full = health();
      let left = full;
      const r = play(bot, (t) => {
        if (t.mode === 'level' && !t.level.peaceful) {
          if (!seen) { seen = true; name = t.level.name; from = H.ticks; }
          if (t.world !== world) { world = t.world; }
          ran = Math.max(ran, 0) + 0; left = Math.min(left, health());
          if (t.player.character !== on) { on = t.player.character; swaps++; }
        }
        if (seen && (job.party.every((id) => t.fallen.has(t.characters.find((c) => c.id === id))) || t.mode === 'gameover' || t.wiping || (t.player.dead && job.party.length === 1))) return 'died';
        if (t.kneeling || (t.world && (t.world.finale || t.world.coreDown > 0) && seen)) return 'won';
        if (seen && (t.story.index > at || t.mode === 'clear')) return 'won';
        if (seen && (t.mode === 'overworld' || t.mode === 'village')) return job.fight === 'passage' ? 'won' : 'left';
        return null;
      }, job.limit || 15000);
      void t0; void name;
      runs.push({ r: r.result, s: (H.ticks - from) / 60, w: world ? world.tick / 60 : 0, l: full - left, f: r.events.filter((e) => e.includes('FELL')).length, n: swaps });
    }
    const won = runs.filter((q) => q.r === 'won'), mid = (list) => { const a = list.slice().sort((x, y) => x - y); return a.length ? +a[a.length >> 1].toFixed(1) : null; }, mean = (list) => (list.length ? +(list.reduce((n, x) => n + x, 0) / list.length).toFixed(2) : null);
    out.push({ party: job.party, wear: job.wear, fight: job.fight, tag: job.tag, n: runs.length, won: won.length, secs: mid(won.map((q) => q.s)), world: mid(won.map((q) => q.w)), lost: mean(won.map((q) => q.l)), falls: mean(runs.map((q) => q.f)), swaps: mean(runs.map((q) => q.n)), ends: [...new Set(runs.map((q) => q.r))] });
  }
  return out;
};
const jobs = JSON.parse(readFileSync(arg('jobs'), 'utf8')), s = await serve(), b = await launch(), out = [], size = Number(arg('batch', 6));
let done = 0;
const lots = []; for (let i = 0; i < jobs.length; i += size) lots.push(jobs.slice(i, i + size));
await Promise.all(Array.from({ length: Math.max(2, cpus().length - 3) }, async () => {
  while (lots.length) {
    const lot = lots.shift(), page = await open(b, s.url);
    const r = await page.evaluate(inPage, lot).catch((e) => lot.map((j) => ({ ...j, error: e.message.slice(0, 300) })));
    out.push(...r); done += lot.length;
    if (done % 600 < size) writeFileSync(arg('out'), JSON.stringify(out));
    await page.context().close();
  }
}));
await b.close(); s.close();
writeFileSync(arg('out'), JSON.stringify(out));
