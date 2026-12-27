// Play the whole game and keep a recording of it that can be played back.
//   node tools/bot/record.mjs --seed 1 [--out tools/bot/runs/run.json] [--difficulty normal] [--retry 8] [--options '{"errands":"all"}']
//
// Honest by default: one go from the title screen to the ending. With
// --retry N, each beat of the story is tried on up to N seeds from a save slot
// made at the end of the one before, and the best try is kept (tools/bot/README.md).
//
// A recording is the seed and the buttons of each stretch, with a check of
// where the game had got to every so often, so a replay knows if it has strayed.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { execSync } from 'node:child_process';
import { arg, serve, launch, open, workers } from './lib.mjs';

const seed = Number(arg('seed', 1)), difficulty = arg('difficulty', 'normal'), retry = Number(arg('retry', 0));
const out = arg('out', new URL(`runs/${retry ? 'retry' : 'honest'}-${difficulty}-${seed}.json`, import.meta.url).pathname);
const CHECK_EVERY = 3600;
mkdirSync(dirname(out), { recursive: true });
const s = await serve(), b = await launch();

// One stretch, in a page of its own: from the title screen, or from `save`.
async function stretch({ seed, save, to }) {
  const page = await open(b, s.url);
  const r = await page.evaluate(async ({ seed, save, to, difficulty, every, options }) => {
    const { Bot, play } = await import('/tools/bot/brain.js');
    const H = window.harness, checks = [], tick = H.raw;
    H.raw = (...a) => { tick(...a); if (H.ticks % every === 0) checks.push([H.ticks, H.hash()]); };
    if (save) localStorage.setItem('throme-slot-0', save);
    await H.begin(seed, save ? 0 : null);
    // To the first quiet moment of the beat asked for, or the end of the credits.
    let over = 0;
    const until = (t) => (t.mode === 'gameover' ? 'gameover' : t.mode === 'ending' ? ((t.ending.readyToReport || t.ending.finished) && ++over > 240 ? 'ENDING' : null)
      : t.story.index >= to && t.mode === 'overworld' && !t.map.scene && !t.map.watching && !t.map.vehicle.moving && t.ui.busy !== true ? 'done' : null);
    const r = play(new Bot({ ...options, difficulty }), until, 700000);
    checks.push([H.ticks, H.hash()]);
    const t = window.throme;
    let saved = null;
    if (r.result === 'done') { t.save(); t.slots.save(0); saved = localStorage.getItem('throme-slot-0'); }
    return { ...r, ...H.recording(), checks, saved };
  }, { seed, save, to, difficulty, every: CHECK_EVERY, options: JSON.parse(arg('options', '{}')) });
  await page.context().close();
  return r;
}

// How a try went: everyone alive and well, and with something in hand.
const worth = (r) => (r.result === 'ENDING' ? 1e6 : r.result !== 'done' ? -1e6 : 0)
  + Object.values(r.state.health || {}).reduce((n, h) => n + h - (h ? 0 : 30), 0) + (r.state.raw + r.state.biomedical) * 4 + r.state.reanimation * 15;

const stretches = [];
let save = null, tries = 0, n = 0, failed = 0;
for (;;) {
  const to = retry ? (stretches.length ? stretches[stretches.length - 1].state.beat + 1 : 1) : 999;
  const seeds = arg('exact') ? [seed] : Array.from({ length: retry || 1 }, () => seed * 1000 + n++); // --exact 1: this very seed, as study.mjs counts them
  const todo = [...seeds], all = [];
  await Promise.all(Array.from({ length: Math.min(seeds.length, workers()) }, async () => {
    while (todo.length) { const k = todo.shift(); all.push({ ...await stretch({ seed: k, save, to }), seed: k }); }
  }));
  tries += all.length;
  all.sort((a, c) => worth(c) - worth(a) || a.seed - c.seed);
  const best = all[0];
  console.log(`${best.state.id}: ${best.result} on seed ${best.seed}, ${best.ticks} ticks, health ${JSON.stringify(best.state.health)}; ${all.filter((r) => r.result === 'done' || r.result === 'ENDING').length} of ${all.length} got through`);
  if (best.result !== 'done' && best.result !== 'ENDING') {
    console.log(best.thinking);
    if (save) writeFileSync(`${out}.stuck-save.json`, save); // to look at with peek.mjs --from
    if (!retry || ++failed > 5) break; // a beat that nobody can get through is not a matter of luck
    continue;
  }
  failed = 0;
  stretches.push(best);
  save = best.saved;
  if (best.result === 'ENDING') break;
}
await b.close(); s.close();
const last = stretches[stretches.length - 1];
if (!last || last.result !== 'ENDING') { console.log('did not finish'); process.exit(1); }
const total = stretches.reduce((t, r) => t + r.ticks, 0);
writeFileSync(out, JSON.stringify({
  version: 1, made: new Date().toISOString(), commit: execSync('git rev-parse --short HEAD').toString().trim(), mode: retry ? 'retry' : 'honest', difficulty, tries, ticks: total, state: last.state,
  hits: stretches.flatMap((r) => r.hits.map((h) => ({ who: h.who, lost: h.lost, left: h.left, where: h.where, by: h.by }))),
  // `load`: it starts by loading the slot that the stretch before it ended by saving.
  stretches: stretches.map((r, i) => ({ seed: r.seed, load: i > 0, ticks: r.ticks, checks: r.checks, events: r.events, log: r.log })),
}));
console.log(`finished: ${total} ticks, ${Math.round(total / 3600)} minutes; written to ${out}`);
