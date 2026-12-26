// Play a recording back as fast as it will go, and check that it is the same
// game all the way to the end.  node tools/bot/verify.mjs tools/bot/runs/run.json
import { readFileSync } from 'node:fs';
import { serve, launch, open } from './lib.mjs';
const run = readFileSync(process.argv[2], 'utf8');
const s = await serve(), b = await launch(), page = await open(b, s.url);
const r = await page.evaluate(async (text) => {
  const { Playback } = await import('/tools/bot/player.js');
  const p = new Playback(JSON.parse(text));
  await p.next();
  while (!p.over) if (!p.tick()) await p.next();
  const t = window.throme;
  return { ticks: p.gone, checks: p.run.stretches.reduce((n, q) => n + q.checks.length, 0), strayed: p.strayed, mode: t.mode, finished: !!(t.ending && (t.ending.readyToReport || t.ending.finished)), difficulty: t.difficulty, beat: t.story.beat.id };
}, run);
await b.close(); s.close();
console.log(JSON.stringify(r), page.errors.slice(0, 2).join('\n'));
process.exit(r.strayed || !r.finished ? 1 : 0);
