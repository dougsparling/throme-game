// Try a stretch of the game on several seeds at once and say how it went.
//   node tools/bot/trial.mjs [--beat 0] [--to 1] [--seeds 8] [--first 1] [--from save.json] [--limit ticks] [--full]
// --beat starts from the dev tools' jump to that beat, with the party as it is there.
import { cpus } from 'node:os';
import { readFileSync } from 'node:fs';
import { serve, launch, open } from './lib.mjs';

const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };
const has = (name) => process.argv.includes(`--${name}`);
const seeds = Number(arg('seeds', 8)), first = Number(arg('first', 1)), limit = Number(arg('limit', 60000));
const beat = Number(arg('beat', 0)), to = Number(arg('to', beat + 1));
const from = arg('from') ? readFileSync(arg('from'), 'utf8') : null;
const s = await serve(), b = await launch();
const todo = Array.from({ length: seeds }, (_, i) => first + i), all = [];
await Promise.all(Array.from({ length: Math.min(seeds, Math.max(2, cpus().length - 4)) }, async () => {
  while (todo.length) {
    const seed = todo.shift(), page = await open(b, s.url);
    const r = await page.evaluate(async ({ seed, beat, to, from, limit, area, roster }) => {
      const { Bot, play } = await import('/tools/bot/brain.js');
      if (from) localStorage.setItem('throme-slot-0', from);
      const H = window.harness;
      await H.begin(seed, from ? 0 : null);
      if (beat && !from) window.throme.dev.hooks.jumpTo(beat);
      if (roster) { window.throme.dev.hooks.fillRoster(); window.throme.dev.hooks.healAll(); }
      if (area) window.throme.enterCity(window.throme.map.cityFor(area) || window.throme.molunis.cityFor(area));
      const bot = new Bot(window.botOptions), at = performance.now();
      const r = play(bot, (t) => (t.mode === 'gameover' ? 'gameover' : t.mode === 'ending' ? 'ENDING' : area && t.mode !== 'level' && H.ticks > 60 && t.mode !== 'story' && t.mode !== 'clear' ? 'left' : t.story.index >= to && (t.mode === 'overworld' || t.mode === 'village') ? 'done' : null), limit);
      return { ...r, ms: Math.round(performance.now() - at) };
    }, { seed, beat, to, from, limit, area: arg('area'), roster: has('roster') }).catch((e) => ({ result: `error ${e.message.slice(0, 600)}`, events: [], hits: [], state: {} }));
    if (arg('shots') && r.result === 'stuck') { await page.evaluate(() => window.harness.draw()); await page.locator('#screen').screenshot({ path: `${arg('shots')}/stuck${seed}.png` }); }
    all.push({ seed, ...r, errors: page.errors });
    await page.context().close();
  }
}));
await b.close(); s.close();
all.sort((a, c) => a.seed - c.seed);
const by = {};
for (const r of all) {
  const lost = r.hits.reduce((n, h) => n + h.lost, 0);
  console.log(`seed ${r.seed}: ${r.result} in ${r.ticks} ticks (${r.ms}ms), lost ${lost}, ${JSON.stringify(r.state.health)} beat ${r.state.id} ${r.state.mode} ${r.last} at ${JSON.stringify(r.state.at)} x${r.state.x} y${r.state.y} raw ${r.state.raw} ${r.errors?.slice(0, 1) || ''}`);
  if (r.result === 'stuck' || r.result === 'limit') console.log('    ', r.thinking);
  if (has('pits') && r.pit) console.log(r.pit.filter((_, i) => i % 3 === 0).join('\n'));
  if (has('full')) { for (const e of r.events) console.log('   ', e); for (const h of r.hits) console.log('      hit', JSON.stringify(h)); } else for (const e of r.events) if (e.includes('FELL')) console.log('   ', e);
  for (const h of r.hits) { const k = `${h.where}: ${h.by}`; by[k] = (by[k] || 0) + h.lost; }
}
console.log(Object.entries(by).sort((a, c) => c[1] - a[1]).slice(0, 18).map(([k, n]) => `${String(n).padStart(5)}  ${k}`).join('\n'));
