// Playtesting by experiment.
//   node tools/bot/study.mjs games --seeds 64 [--bench jasper]     whole games, with a diary of each
//   node tools/bot/study.mjs solo --seeds 6 [--pacifist] [--who a,b]   each character alone in each area
// Writes JSON to --out.
import { cpus } from 'node:os';
import { writeFileSync } from 'node:fs';
import { serve, launch, open } from './lib.mjs';
const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };
const what = process.argv[2], seeds = Number(arg('seeds', 8)), first = Number(arg('first', 301)), pacifist = process.argv.includes('--pacifist');
const WHO = (arg('who') || 'jasper,michael,atlas,thomas,malloc,judas,burke,alan').split(',');
// [what to call it, the beat to jump to, the area to go into (none: wherever the beat starts), which map]
const AREAS = [['Regan camp', 0], ['Saigon + metro', 2, 'saigon'], ['Bear ruin', 2, 'ruin1'], ['Malloc ruin', 2, 'ruin5'], ['Judas ruin', 4, 'ruin6'], ['Road + Cisguard', 4, 'road'], ['Concourse', 7], ['Barracks', 8, 'barracks'], ['Greenhouse', 8, 'greenhouse'], ['Laboratory', 8, 'lab'], ['Planetary defence', 8, 'spaceport'],
  ['Raid fight', 9, 'RAID'], ['Ruined Cisguard', 12, 'cisguard'], ['Epsilon ambush', 14], ['Gan', 18], ['Tower', 20], ['Walter', 21], ['Genesis', 26, 'core']];
const s = await serve(), b = await launch(), jobs = [], out = [];
if (what === 'games') { for (const bench of (arg('bench') || 'nobody').split(',')) for (let i = 0; i < (bench === 'nobody' ? seeds : Number(arg('each', seeds))); i++) jobs.push({ seed: first + i, bench, options: { bench, after: Number(arg('after', 0)) } }); jobs.sort((a, c) => a.seed - c.seed); }
else for (const [name, beat, area] of AREAS) for (const who of WHO) for (let i = 0; i < seeds; i++) jobs.push({ seed: first + i, name, beat, area, who, options: { pacifist } });
await Promise.all(Array.from({ length: Math.max(2, cpus().length - 3) }, async () => {
  while (jobs.length) {
    const job = jobs.shift(), page = await open(b, s.url);
    const r = await page.evaluate(async (job) => {
      const { Bot, play } = await import('/tools/bot/brain.js');
      const { Diary } = await import('/tools/bot/diary.js');
      const H = window.harness, t = () => window.throme;
      await H.begin(job.seed);
      const options = { ...job.options, diary: new Diary() };
      if (!job.who) {
        const r = play(new Bot(options), (t) => (t.mode === 'gameover' ? 'gameover' : t.mode === 'ending' ? 'ENDING' : null), 700000);
        return { ...r, hits: undefined, thinking: undefined, pit: undefined };
      }
      const d = t().dev.hooks;
      d.jumpTo(job.beat);
      d.fillRoster(); d.healAll();
      if (!t().party.some((c) => c.id === job.who)) { d.toggle(t().party[0].id); d.toggle(job.who); }
      for (const c of [...t().party]) if (c.id !== job.who && t().party.length > 1) d.toggle(c.id);
      if (t().party.length !== 1 || t().party[0].id !== job.who) return { result: 'refused' };
      if (job.area === 'RAID') { const m = t().molunis; m.startRaid(); m.raid.show = null; m.raid.buggies.push({ id: 0, x: 200, y: 200, dir: 0, cool: 0, route: [] }); t().enterRaid(m.raid.buggies[0]); } else if (job.area === 'core') t().enterCore();
      else if (job.area) t().enterCity(t().map.cityFor(job.area) || t().molunis.cityFor(job.area) || t().soltaris.cityFor(job.area));
      const full = t().player.character.maxHealth, beat = t().story.index;
      let in_ = false, clear = false;
      const r = play(new Bot(options), (t) => {
        if (t.mode === 'level') in_ = true;
        if (t.mode === 'clear') clear = true;
        if (t.player.dead || [...t.fallen].some((c) => c.id === job.who) || t.mode === 'gameover' || t.wiping) return 'died';
        if (t.kneeling || (t.world && t.world.finale && in_) || (t.world && t.world.coreDown > 0)) return 'won';
        if (in_ && t.story.index > beat) return 'won';
        if (in_ && (t.mode === 'overworld' || t.mode === 'village')) return clear || !job.area || t.world?.rescue?.done || t.world?.cache?.open ? 'won' : 'left';
        return null;
      }, 30000);
      return { result: r.result, ticks: r.diary.places.reduce((n, p) => n + p.ticks, 0), lost: r.hits.reduce((n, h) => n + h.lost, 0), full, left: t().player.health[job.who], each: r.diary.who, places: r.diary.places };
    }, job).catch((e) => ({ result: `error ${e.message.slice(0, 200)}` }));
    out.push({ ...job, ...r });
    await page.context().close();
  }
}));
await b.close(); s.close();
writeFileSync(arg('out', '/dev/stdout'), JSON.stringify(out));
