// Look at what the bot is doing: plays a stretch as trial.mjs does, and prints
// what it is thinking (and saves pictures) every so many ticks.
//   node tools/bot/peek.mjs --seed 1 --at 600 --every 30 --count 8 [--shots dir] [--beat n | --from save.json] [--area id]
import { readFileSync } from 'node:fs';
import { serve, launch, open } from './lib.mjs';
const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };
const s = await serve(), b = await launch(), page = await open(b, s.url, { viewport: { width: 512, height: 520 } });
const from = arg('from') ? readFileSync(arg('from'), 'utf8') : null;
await page.evaluate(async ({ seed, beat, from, area }) => {
  const { Bot, play } = await import('/tools/bot/brain.js');
  if (from) localStorage.setItem('throme-slot-0', from);
  await window.harness.begin(seed, from ? 0 : null);
  if (beat && !from) window.throme.dev.hooks.jumpTo(beat);
  if (area) window.throme.enterCity(window.throme.map.cityFor(area) || window.throme.molunis.cityFor(area));
  window.bot = new Bot(); window.play = play;
}, { seed: Number(arg('seed', 1)), beat: Number(arg('beat', 0)), from, area: arg('area') });
let n = Number(arg('at', 0));
for (let i = 0; i < Number(arg('count', 6)); i++) {
  const r = await page.evaluate((n) => {
    window.play(window.bot, () => null, n);
    window.harness.draw();
    const t = window.throme, f = window.bot.fighter, p = t.player;
    return { tick: window.harness.ticks, mode: t.mode, who: p.character.id, x: p.x | 0, y: p.y | 0, vx: +p.vx.toFixed(1), hp: p.hp, goal: f.g?.key, far: f.costs && t.mode === 'level' && f.level === t.level ? Math.round(f.far(p, t.level)) : null, idea: JSON.stringify(f.idea), harm: f.expects, push: f.pushUntil > f.tick, target: f.target && `${f.target.kind}/${f.target.state}@${f.target.x | 0},${f.target.y | 0} hp${f.target.hp}`, foes: f.foes?.length, at: t.map.vehicleTile(), holding: JSON.stringify(Object.entries(t.input).filter(([, v]) => v === true).map(([k]) => k)) };
  }, n);
  console.log(JSON.stringify(r));
  if (arg('shots')) await page.locator('#screen').screenshot({ path: `${arg('shots')}/peek${String(i).padStart(2, '0')}.png` });
  n = Number(arg('every', 30));
}
if (page.errors.length) console.log(page.errors);
await b.close(); s.close();
