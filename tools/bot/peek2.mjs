// Print a compact trace of a fight, a line every few ticks, from the first tick that `--kind` is on the screen.
import { readFileSync } from 'node:fs';
import { serve, launch, open } from './lib.mjs';
const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };
const s = await serve(), b = await launch(), page = await open(b, s.url);
const from = arg('from') ? readFileSync(arg('from'), 'utf8') : null;
const lines = await page.evaluate(async ({ seed, beat, area, kind, every, count, from, skip }) => {
  const { Bot, play } = await import('/tools/bot/brain.js');
  if (from) localStorage.setItem('throme-slot-0', from);
  await harness.begin(seed, from ? 0 : null);
  const t = () => window.throme;
  if (beat && !from) t().dev.hooks.jumpTo(beat);
  if (area) t().enterCity(t().map.cityFor(area) || t().molunis.cityFor(area));
  const bot = new Bot(), out = [];
  const seen = () => t().mode === 'level' && bot.fighter.foes?.some((f) => f.kind === kind);
  play(bot, () => (seen() ? 'seen' : null), 60000);
  if (skip) play(bot, () => null, skip);
  for (let i = 0; i < count; i++) {
    play(bot, () => null, every);
    const p = t().player, f = bot.fighter, foe = f.foes?.filter((x) => x.kind === kind).map((x) => `${x.state}@${x.x | 0},${x.y | 0}v${x.vx.toFixed(1)},${x.vy.toFixed(1)}hp${x.hp}${x.telling ? 'T' : ''}`).join(' ');
    out.push(`${harness.ticks} ${p.character.id}${p.hp} ${p.x | 0},${p.y | 0} v${p.vx.toFixed(1)},${p.vy.toFixed(1)} ${p.onGround ? 'g' : ''}${p.swing ? 'S' + p.swing.t : ''}${t().input.attack ? 'A' : ''} ${f.idea ? ('dx' in f.idea ? `${f.idea.dx}${f.idea.dy}` : `${f.idea.a},${f.idea.b}@${f.idea.at}j${f.idea.jump}${f.idea.crouch ? 'c' : ''}`) : ''} h${(f.expects || 0).toFixed(1)} ${f.g?.key} | ${foe} | ${t().world?.shots.filter((q) => q.hostile).map((q) => `${q.x | 0},${q.y | 0}`).join(' ')} ${t().ui.menu || ''}`);
  }
  return out;
}, { seed: Number(arg('seed', 1)), beat: Number(arg('beat', 0)), area: arg('area'), kind: arg('kind'), every: Number(arg('every', 6)), count: Number(arg('count', 40)), from, skip: Number(arg('skip', 0)) });
console.log(lines.filter((l, i) => !i || l.slice(l.indexOf(' ')) !== lines[i - 1].slice(lines[i - 1].indexOf(' '))).join('\n')); console.log(page.errors.slice(0, 2).join('\n'));
await b.close(); s.close();
