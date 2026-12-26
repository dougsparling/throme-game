// What to do next: where the story is, and what that wants of the bot on
// the map, in the menus along the way, and in the areas that need more than
// going through and fighting.
import { hpOf, alive } from './hub.js';

const reached = (t, area) => { const c = t.map.cityFor(area), at = t.map.vehicleTile(); return c && c.x === at.x && c.y === at.y; };

// Drive to a place and go in.
function goTo(bot, t, area) {
  const c = t.map.cityFor(area);
  if (reached(t, area) && !t.map.vehicle.moving) return bot.press('attack', 12);
  const dir = bot.driver.steer(t, [{ x: c.x, y: c.y }]);
  return dir ? { [dir]: true } : {};
}

// How much healing the party could do with, and has.
const missing = (t) => alive(t).reduce((n, c) => n + c.maxHealth - hpOf(t, c), 0);
const weak = (t) => t.party.filter((c) => !t.fallen.has(c)).reduce((n, c) => n + hpOf(t, c), 0) < 14;

// The optional places worth going to on the way, by beat: [area, once it is on the map].
const ERRANDS = {
  toSaigon: ['ruin5', 'ruin1', 'ruin2'],
  saigon: [],
  toCisguard: ['ruin6'],
};

function throme(bot, t) {
  const at = t.story.beat.at, map = t.overworld;
  const vials = t.crystal.raw + t.crystal.biomedical;
  if (vials > 0 && (weak(t) || t.party.length < Math.min(4, alive(t).length)) && missing(t) > 8 && !bot.memo.tried) return goTo(bot, t, 'village');
  for (const area of bot.options.errands ?? ERRANDS[t.story.beat.id] ?? []) {
    const c = map.cityFor(area);
    if (c && c.revealed && !c.cleared) return goTo(bot, t, area);
  }
  if (at === 'gate') return goTo(bot, t, 'saigon');
  if (at === 'caught' || at === 'identify') return goTo(bot, t, 'village');
  return goTo(bot, t, map.cityFor(at) ? at : 'village');
}

export function nextMove(bot, t, ui) {
  if (ui.menu === 'pause') return bot.press('cancel');
  if (ui.hub || ['roster', 'heal', 'assign', 'kinds'].includes(ui.menu)) {
    const at = t.story.beat.at;
    return { then: at === 'village' ? 'speak' : at === 'hall' ? 'toForge' : 'leave' };
  }
  if (t.mode === 'overworld') {
    if (t.map === t.overworld) return throme(bot, t);
    return goTo(bot, t, t.story.beat.at);
  }
  return {};
}

export function fightOptions() { return {}; }
