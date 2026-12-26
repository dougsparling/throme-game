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
// Whole ways of playing to set against the usual one: --plans a,b or all.
const only = (who) => ({ star: who, after: 0 });
const WITH_BURKE = { toSaigon: ['ruin5'], toCisguard: ['ruin6'], forge: ['lab'] }, BURKES = { ward: ['burke', 'malloc', 'michael'], vitality: ['burke', 'malloc', 'thomas'] };
const PLANS = {
  usual: {},
  easy: { difficulty: 'easy' },
  run: { run: true },                               // past everything that can be run past
  'no errands': { errands: 'none', campStops: [] }, // never fetch Malloc, Judas or Alan
  'no malloc': { errands: { toCisguard: ['ruin6'] } },
  'no judas': { errands: { toSaigon: ['ruin5'] } },
  'no camp stops': { campStops: [] },
  'run the drones': { runDrones: true },
  'all errands': { errands: 'all' },
  farm: { farm: 25 },                               // in and out of Saigon 25 times first
  stay: { stay: true },                             // swap only when nearly dead
  abilities: { abilities: true, wear: { timesense: ['malloc', 'michael'], rage: ['atlas'], punch: ['thomas'] } },
  'atlas saps': { wear: { sapping: ['atlas'] } },
  'thomas saps': { wear: { sapping: ['thomas', 'malloc'] } },
  // Burke, all of them fetching him from the laboratory: left at home, along with the rest, in front, and for the soldiers only.
  'burke at home': { errands: WITH_BURKE, never: ['burke'] },
  'burke along': { errands: WITH_BURKE, always: ['burke'] },
  'burke leads': { errands: WITH_BURKE, always: ['burke'], lean: 'burke', wear: BURKES },
  'burke for soldiers': { errands: WITH_BURKE, always: ['burke'], sends: { raid: 'burke', launch: 'burke', approach: 'burke', ship: 'burke' }, wear: BURKES },
  'burke where he shines': { errands: WITH_BURKE, always: ['burke'], sends: { raid: 'burke', launch: 'burke', approach: 'burke', CISGUARD: 'burke', 'THE RED ROBES': 'burke' }, wear: BURKES },
  'burke and every errand': { errands: 'all', always: ['burke'], sends: { raid: 'burke', launch: 'burke', approach: 'burke', CISGUARD: 'burke', 'THE RED ROBES': 'burke' }, wear: BURKES },
  // Slower, clumsier players: ticks before they react, ticks between swaps at the least, pixels their aim wanders.
  'react 20': { react: 20 }, 'react 25': { react: 25 },
  // Given four wards to begin with: not to be had in play, but it says what they are worth.
  'four wards': { gift: { ward: 4 }, wards: true, wear: { ward: ['michael', 'atlas', 'malloc', 'thomas', 'judas', 'alan'] } },
  'average with four wards': { gift: { ward: 4 }, wards: true, react: 35, swapGap: 420, shaky: 14, wear: { ward: ['michael', 'atlas', 'malloc', 'thomas', 'judas', 'alan'] } },
  'react 30': { react: 30 }, 'react 45': { react: 45 }, 'react 60': { react: 60 },
  'swap every 5s': { swapGap: 300 }, 'swap every 15s': { swapGap: 900 },
  'aim off by 10': { shaky: 10 }, 'aim off by 25': { shaky: 25 },
  'good player': { react: 25, swapGap: 180, shaky: 8 },
  'average player': { react: 35, swapGap: 420, shaky: 14 },
  'weak player': { react: 50, swapGap: 900, shaky: 22 },
  'average on easy': { react: 35, swapGap: 420, shaky: 14, difficulty: 'easy' },
  'weak on easy': { react: 50, swapGap: 900, shaky: 22, difficulty: 'easy' },
  'average with every errand': { react: 35, swapGap: 420, shaky: 14, errands: 'all' },
  // Tricks, and what to do with crystal.
  'arrow dies': { arrowDies: true }, 'cheese arrow': { cheese: true },
  'reckless thomas': { reckless: 'thomas' }, 'no healing': { noMend: true },
  'forge wards': { forge: ['ward', 'ward', 'ward'] }, 'forge reanimation': { forge: ['reanimation', 'reanimation', 'reanimation'] },
  'forge biomedical': { forge: ['biomedical', 'biomedical', 'biomedical'] }, 'forge vitality': { forge: ['vitality', 'vitality', 'vitality'] },
  'punch on malloc': { abilities: true, wear: { punch: ['malloc', 'atlas'] } },
  'best crystal': { abilities: true, errands: 'all', forge: ['ward', 'ward', 'ward'], wear: { punch: ['malloc', 'atlas'], ward: ['atlas', 'michael', 'judas', 'alan', 'malloc'], quiver: ['thomas'], haste: ['thomas'], timesense: ['thomas'] } },
  'truly everything': { errands: 'all', offices: true, abilities: true, wear: { punch: ['malloc', 'atlas'] }, always: ['malloc'] },
  'ward dance': { wards: true, forge: ['ward', 'ward', 'ward'] },
  'lean on burke': { errands: { ...{ toSaigon: ['ruin5'], toCisguard: ['ruin6'], forge: ['lab'] } }, lean: 'burke', rank: { burke: 20 } },
  'lean on thomas': { lean: 'thomas', rank: { thomas: 20 } },
  'lean on atlas': { lean: 'atlas', rank: { atlas: 20 } },
  'lean on jasper': { lean: 'jasper', rank: { jasper: 20 } },
};
void only;
const s = await serve(), b = await launch(), jobs = [], out = [];
if (arg('plans')) { const names = arg('plans') === 'all' ? Object.keys(PLANS) : arg('plans').split(','); for (let i = 0; i < seeds; i++) for (const name of names) if (!PLANS[name]) throw new Error(`no plan ${name}`); else jobs.push({ seed: first + i, bench: name, options: PLANS[name] }); }
else if (what === 'parties') {
  // Every four of the eight, wanted along from when they can be, with every errand done.
  const four = []; const go = (at, list) => { if (list.length === 4) four.push(list); else for (let i = at; i < WHO.length; i++) go(i + 1, [...list, WHO[i]]); };
  go(0, []);
  for (let i = 0; i < seeds; i++) for (const p of four) jobs.push({ seed: first + i, bench: p.join('+'), options: { errands: 'all', always: p } });
} else if (what === 'games') { for (const bench of (arg('bench') || 'nobody').split(',')) for (let i = 0; i < (bench === 'nobody' ? seeds : Number(arg('each', seeds))); i++) jobs.push({ seed: first + i, bench, options: { bench, after: Number(arg('after', 0)) } }); jobs.sort((a, c) => a.seed - c.seed); }
else if (what === 'bosses') {
  // Each of them alone against each boss, with one kind of crystal on besides what they come with.
  for (const [name, beat, area] of AREAS.filter(([n]) => ['Gan', 'Walter', 'Genesis'].includes(n))) for (const who of WHO) for (const kind of (arg('kinds') || 'none,vitality,haste,ward,armour,evasion,reflect,timesense,rage').split(',')) for (let i = 0; i < seeds; i++) jobs.push({ seed: first + i, name, beat, area, who, kind, options: { abilities: true } });
} else for (const [name, beat, area] of AREAS) for (const who of WHO) for (let i = 0; i < seeds; i++) jobs.push({ seed: first + i, name, beat, area, who, options: { pacifist } });
await Promise.all(Array.from({ length: Math.max(2, cpus().length - 3) }, async () => {
  while (jobs.length) {
    const job = jobs.shift(), page = await open(b, s.url);
    const r = await page.evaluate(async (job) => {
      const { Bot, play } = await import('/tools/bot/brain.js');
      const { Diary } = await import('/tools/bot/diary.js');
      const H = window.harness, t = () => window.throme;
      await H.begin(job.seed);
      const options = { ...job.options, diary: new Diary() };
      if (options.gift) for (const [k, n] of Object.entries(options.gift)) t().crystal.powers[k] += n;
      if (options.rank) options.rank = { thomas: 9, malloc: 8.5, michael: 8, judas: 7, atlas: 7.5, alan: 6, burke: 5.5, jasper: 3, ...options.rank };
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
      if (job.kind) { t().assign(job.who, null); if (job.kind !== 'none') { t().crystal.powers[job.kind]++; t().assign(job.who, job.kind); } t().player.health[job.who] = t().characters.find((c) => c.id === job.who).maxHealth; }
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
