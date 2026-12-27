// Has the game got harder or easier? Plays whole games on the same seeds every
// time, as three players, and sets them against the last run that was recorded.
//   node tools/bot/bench.mjs                      play, and compare
//   node tools/bot/bench.mjs --record "what changed"   and add it to history.jsonl
//   --against COMMIT   compare with that run rather than the last one (or --list, to see them)
//   --raw FILE         keep every game's whole diary as well
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pathOf } from '../serve.mjs';
import { arg, launch, open, workers } from './lib.mjs';
import { compare, digest, finished, mean, pack } from './stats.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), HISTORY = `${ROOT}tools/bot/history.jsonl`;
const FIRST = 1001, SEEDS = 60;   // always these, or there is nothing to compare
const SURE = 0.005;               // as unlikely as this to be luck, and it is flagged: some 75 things are looked at
const AVERAGE = { react: 35, swapGap: 420, shaky: 14 }; // study.mjs has the same player
const PLAYERS = { usual: {}, average: AVERAGE, 'average on easy': { ...AVERAGE, difficulty: 'easy' } };

const history = existsSync(HISTORY) ? readFileSync(HISTORY, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
const name = (run) => `${run.commit}${run.changed ? '+' : ''} (${run.date}${run.note ? `, ${run.note}` : ''})`;
if (process.argv.includes('--list')) {
  for (const run of history) console.log(name(run), Object.entries(run.players).map(([p, b]) => `${p} ${finished(b)}`).join(', '));
  process.exit();
}
const against = arg('against'), was = against ? history.findLast((r) => r.commit.startsWith(against)) : history.at(-1);
if (against && !was) { console.error(`no run recorded for ${against}: see --list`); process.exit(1); }

// The game as it is now, read once, so that nobody's edits get into it half way.
const files = new Map();
const read = (dir) => { for (const f of readdirSync(ROOT + dir, { withFileTypes: true })) { const path = `${dir}/${f.name}`; if (f.isDirectory()) { if (path !== 'tools/bot/runs') read(path); } else files.set(`/${path}`, readFileSync(ROOT + path)); } };
for (const dir of ['src', 'assets', 'tools/bot']) read(dir);
files.set('/', readFileSync(`${ROOT}index.html`));
const hash = (want) => { const h = createHash('sha1'); for (const [path, body] of [...files].filter(([p]) => want(p)).sort(([a], [b]) => (a < b ? -1 : 1))) h.update(path).update(body); return h.digest('hex').slice(0, 8); };
const game = hash((p) => p.startsWith('/src/') && p !== '/src/text.json');
const bot = hash((p) => /^\/tools\/bot\/(brain|fight|nav|map|hub|plan|harness|diary)\.js$/.test(p));
const TYPES = { '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.css': 'text/css', '': 'text/html; charset=utf-8' };
const server = createServer((req, res) => { const path = pathOf(req), body = files.get(path); res.writeHead(body ? 200 : 404, { 'Content-Type': TYPES[extname(path || '')] || 'application/octet-stream' }); res.end(body); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`, b = await launch();

const jobs = [], games = {}, raw = [], total = SEEDS * Object.keys(PLAYERS).length;
for (let i = 0; i < SEEDS; i++) for (const player of Object.keys(PLAYERS)) jobs.push({ seed: FIRST + i, player, options: PLAYERS[player] });
let done = 0;
await Promise.all(Array.from({ length: workers() }, async () => {
  while (jobs.length) {
    const job = jobs.shift(), page = await open(b, url);
    const r = await page.evaluate(async ({ seed, options }) => {
      const { Bot, play } = await import('/tools/bot/brain.js');
      const { Diary } = await import('/tools/bot/diary.js');
      await window.harness.begin(seed);
      const r = play(new Bot({ ...options, diary: new Diary() }), (t) => (t.mode === 'gameover' ? 'gameover' : t.mode === 'ending' ? 'ENDING' : null), 700000);
      return { result: r.result, last: r.last, ticks: r.ticks, events: r.events, state: r.state, diary: r.diary };
    }, job);
    if (page.errors.length) throw new Error(`seed ${job.seed}, ${job.player}: ${page.errors[0]}`); // a broken game is not a hard one
    (games[job.player] ||= {})[job.seed] = digest(r);
    if (r.result !== 'ENDING' && r.result !== 'gameover') console.log(`${r.result}: seed ${job.seed}, ${job.player}, in ${r.last}`);
    if (arg('raw')) raw.push({ ...job, ...r });
    await page.context().close();
    if (++done % 30 === 0) console.log(`${done} of ${total} games`);
  }
}));
await b.close(); server.close();
if (arg('raw')) writeFileSync(arg('raw'), JSON.stringify(raw));

const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
const run = {
  date: new Date().toLocaleDateString('sv'), commit: git('rev-parse', '--short', 'HEAD'), changed: !!git('status', '--porcelain', '--', 'src', 'tools/bot/*.js'), game, bot,
  note: arg('record') || '', first: FIRST, players: Object.fromEntries(Object.keys(PLAYERS).map((p) => [p, pack(games[p])])),
};

// ---- the report ----
const flags = [], pc = (p) => (p < 0.001 ? 'under 1 in 1000' : `1 in ${Math.round(1 / p)}`);
console.log(`\n${name(run)}${was ? `, against ${name(was)}` : ', with nothing to compare it with'}`);
if (was && was.game === game) console.log('The game\'s code is the same as in that run.');
if (was && was.bot !== bot) console.log('THE BOT HAS CHANGED SINCE THEN: a difference may be the bot and not the game.');
for (const [player, batch] of Object.entries(run.players)) {
  const old = was?.players[player], c = old && was.first === FIRST && old.results.length === batch.results.length ? compare(old, batch) : null, n = batch.results.length;
  console.log(`\n${player.toUpperCase()}: finished ${finished(batch)} of ${n}${c ? `, was ${c.finished.was} (${c.finished.up} seeds better, ${c.finished.down} worse)` : ''}`);
  if (c && c.finished.luck < SURE) flags.push(`${player}: finishes ${c.finished.now} of ${n}, was ${c.finished.was} (by luck: ${pc(c.finished.luck)})`);
  console.log(`  ${'a game that got there'.padEnd(20)}${'got there'.padStart(10)}${'people lost'.padStart(16)}${'health lost'.padStart(18)}${'minutes'.padStart(14)}`);
  for (const [part, p] of Object.entries(batch.parts)) {
    const o = c && old.parts[part], got = (a) => a.filter((x) => x !== null), cell = (now, before, digits) => `${now.toFixed(digits)}${o ? ` (${before.toFixed(digits)})` : ''}`;
    const d = c?.parts[part], odd = d && ['falls', 'health'].filter((k) => d[k].luck < SURE);
    console.log(`  ${part.padEnd(20)}${String(got(p.falls).length).padStart(10)}${cell(mean(got(p.falls)), o && mean(got(o.falls)), 2).padStart(16)}${cell(mean(got(p.health)), o && mean(got(o.health)), 1).padStart(18)}${cell(p.minutes, o?.minutes, 1).padStart(14)}${odd?.length ? '  <<' : ''}`);
    for (const k of odd || []) flags.push(`${player}, ${part}: ${k === 'falls' ? 'people' : 'health'} lost ${d[k].now.toFixed(2)}, was ${d[k].was.toFixed(2)}, in the ${d[k].games} games that got there both times (by luck: ${pc(d[k].luck)})`);
  }
}
const easy = compare(run.players.average, run.players['average on easy']).finished;
console.log(`\nEasy, for the average player: ${easy.now} finished, against ${easy.was} on normal.`);
if (was) console.log(flags.length ? `\nMORE THAN LUCK:\n${flags.map((f) => `  ${f}`).join('\n')}` : '\nNothing differs by more than luck.');
if (arg('record') !== undefined) { appendFileSync(HISTORY, `${JSON.stringify(run)}\n`); console.log('\nRecorded.'); }
