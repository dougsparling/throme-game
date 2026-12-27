// The arithmetic of bench.mjs: what a batch of games comes to, and whether
// two batches on the same seeds differ by more than luck.

// The parts of the story, by its beats (src/story.js). A beat not here is a part by itself.
const PARTS = {
  'Regan camp': ['intro', 'pages'], Saigon: ['toSaigon', 'saigon'], Cisguard: ['toCisguard', 'cisguard', 'toMolunis'],
  Concourse: ['molunis'], 'Planetary defence': ['forge'], 'The raid': ['beacon'],
  'Burning Throme': ['held', 'after', 'abandoned', 'months', 'epsilon', 'kneeling', 'beaconFound'],
  'Encampment, Gan': ['camp', 'command', 'gan'], 'Tower, Walter': ['port', 'walter'], 'The ships': ['ships'],
  Soltaris: ['bridge', 'voyage', 'arrival'], Genesis: ['regroup', 'release'],
};
const PART_OF = Object.fromEntries(Object.entries(PARTS).flatMap(([part, beats]) => beats.map((b) => [b, part])));

// One game, as `play` (brain.js) gives it: how it ended, and for each part of
// the story it got to [people lost, health lost, ticks].
export function digest(game) {
  const parts = {}, marks = []; // [tick, part], as each begins
  for (const e of game.events || []) {
    const m = /^(\d+) .*beat=(\w+)$/.exec(e);
    if (!m) continue;
    const part = PART_OF[m[2]] || m[2];
    if (!marks.length || marks.at(-1)[1] !== part) marks.push([marks.length ? Number(m[1]) : 0, part]);
  }
  const at = (tick) => { let p = marks[0]; for (const m of marks) if (m[0] <= tick) p = m; return parts[p[1]]; };
  for (const [i, [tick, part]] of marks.entries()) (parts[part] ||= [0, 0, 0])[2] += (marks[i + 1] ? marks[i + 1][0] : game.ticks) - tick;
  if (marks.length) {
    for (const e of game.events) if (/^\d+ FELL /.test(e)) at(parseInt(e, 10))[0]++;
    for (const p of game.diary?.places || []) at(p.at)[1] += p.lost;
  }
  return { result: game.result === 'ENDING' ? 'finished' : game.result === 'gameover' ? 'lost' : 'stuck', parts };
}

// A batch: { seed: digest }, in the short form kept in history.jsonl. A
// letter to a seed (f, l, s), and for each part a list with a place for
// every seed, null where it never got there. Minutes are only the average.
export function pack(games) {
  const seeds = Object.keys(games).map(Number).sort((a, b) => a - b), list = seeds.map((s) => games[s]), parts = {};
  for (const part of new Set([...Object.keys(PARTS), ...list.flatMap((g) => Object.keys(g.parts))])) {
    const there = list.filter((g) => g.parts[part]);
    if (!there.length) continue;
    parts[part] = {
      falls: list.map((g) => g.parts[part]?.[0] ?? null), health: list.map((g) => g.parts[part]?.[1] ?? null),
      minutes: Number((mean(there.map((g) => g.parts[part][2])) / 3600).toFixed(1)),
    };
  }
  return { results: list.map((g) => g.result[0]).join(''), parts };
}

export const mean = (a) => (a.length ? a.reduce((n, x) => n + x, 0) / a.length : 0);
export const finished = (batch) => [...batch.results].filter((r) => r === 'f').length;

// How likely a difference this uneven is by luck, had nothing changed: of
// `up` seeds that went one way and `down` the other (an exact sign test).
export function signTest(up, down) {
  const n = up + down;
  let c = 1, sum = 0;
  for (let k = 0; k <= Math.min(up, down); k++) { sum += c; c = c * (n - k) / (k + 1); }
  return Math.min(1, 2 * sum / 2 ** n);
}

// The same for amounts: how often giving each seed's difference a sign at
// random comes out at least as far from nothing as it did.
export function flipTest(diffs, tries = 20000) {
  const d = diffs.filter((x) => x), total = Math.abs(d.reduce((n, x) => n + x, 0));
  if (!d.length) return 1;
  let seed = 2008, as = 0;
  const heads = () => ((seed = (seed * 48271) % 2147483647) & 1024);
  for (let i = 0; i < tries; i++) { let n = 0; for (const x of d) n += heads() ? x : -x; if (Math.abs(n) >= total) as++; }
  return (as + 1) / (tries + 1);
}

// `now` against `was`, two batches on the same seeds. A part is compared over
// the games that got to it in both.
export function compare(was, now) {
  let up = 0, down = 0;
  for (const [i, r] of [...now.results].entries()) { const a = was.results[i] === 'f', b = r === 'f'; if (b && !a) up++; if (a && !b) down++; }
  const parts = {};
  for (const part of Object.keys(now.parts)) {
    if (!was.parts[part]) continue;
    const row = {};
    for (const what of ['falls', 'health']) {
      const a = was.parts[part][what], b = now.parts[part][what], both = b.map((_, i) => i).filter((i) => a[i] !== null && b[i] !== null);
      row[what] = { was: mean(both.map((i) => a[i])), now: mean(both.map((i) => b[i])), luck: flipTest(both.map((i) => b[i] - a[i])), games: both.length };
    }
    parts[part] = row;
  }
  return { finished: { was: finished(was), now: finished(now), up, down, luck: signTest(up, down) }, parts };
}
