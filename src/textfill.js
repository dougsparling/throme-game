// How the words in text.json become what the game uses (text.js). Also read
// by the text editor and checker (tools/text/), so nothing here may need a browser.
//
// A slot is a name in braces, filled in by the game: {name}, {count}. There
// are three sorts:
//   a button    {attack} {jump} {ability} {menu}: allowed in any line
//   from a call the slots listed for the line in SLOTS below
//   {aimer}     in the help only

// What the game calls each button when it tells the player to press one: the
// keyboard key, or the button on a pad while one is being used (buttons.js). The
// touch buttons carry the keys' names too (PAGE in text.json). Attack is also Shift or the mouse button, jump is
// also Space or up, the ability is also E or the right mouse button, and the
// menu is also Tab; only the help screen lists those.
export const KEY = { attack: 'X', jump: 'Z', ability: 'C', menu: 'ENTER' };

// The lines the game fills in, by path, with * for any one part of it, and
// what it hands each, in order. A line listed here is a function of those,
// whether or not its words use them, or a list of pages is a function that
// gives the whole list filled in. `optional` leaves a line that uses none as
// plain text. `name=PLACES.village` gives a slot something to be when the
// game hands it nothing.
const NAME = ['name'];
export const SLOTS = {
  'BEATS.*.pages.*': { slots: NAME, optional: true }, // whoever is on screen, or the beat's `talker` (story.js)
  'BEATS.*.pages.*.*': { slots: NAME, optional: true }, // the same, in a beat whose pages are `before` and `after` a cutscene
  'ARRIVAL.pages.*': { slots: NAME, optional: true }, // whoever is on screen
  'ARRIVAL.scene.*': { slots: NAME, optional: true },
  'FAREWELL.goodbyes.*': { slots: NAME, loose: true }, // `loose`: a line need not use them all
  'FAREWELL.leave': { slots: NAME },
  'FAREWELL.cast.*': { slots: NAME, loose: true },
  'FAREWELL.alone.*': { slots: NAME, loose: true },
  'GENESIS.held': { slots: NAME, loose: true },
  'AREA.protomacLeft': { slots: ['n'] },
  'AREA.epsilonLeft': { slots: ['n'] },
  'AREA.soldiersLeft': { slots: ['n'] },
  'SWAP.fallen': { slots: NAME },
  'SWAP.down': { slots: NAME },
  'PAUSE.kit': { slots: NAME },
  'SAVES.slot': { slots: ['n'] },
  'MAP.onTheMap': { slots: ['place'] },
  'MAP.shipsLeft': { slots: ['n'] },
  'MAP.raidersLeft': { slots: ['n'] },
  'VILLAGE.unused': { slots: ['count'] },
  'VILLAGE.assignFor': { slots: NAME },
  'VILLAGE.spareCount': { slots: ['count'] },
  'VILLAGE.tookOff': { slots: ['name', 'kind'] },
  'VILLAGE.noRoom': { slots: NAME },
  'VILLAGE.assignFallen': { slots: NAME },
  'VILLAGE.takenBack': { slots: ['name', 'kind'] },
  'VILLAGE.wearsIdle': { slots: ['name', 'kind'] },
  'VILLAGE.nowWears': { slots: ['name', 'kind'] },
  'VILLAGE.nowBare': { slots: NAME },
  'VILLAGE.notWorn': { slots: ['kind'] },
  'VILLAGE.healWhole': { slots: NAME },
  'VILLAGE.found': { slots: ['kind', 'count'] },
  'VILLAGE.mended': { slots: NAME },
  'VILLAGE.rises': { slots: NAME },
  'VILLAGE.joinsAfterRescue': { slots: NAME },
  'VILLAGE.waitsAfterRescue': { slots: ['name', 'place=PLACES.village'] },
  'VILLAGE.replacesAfterRescue': { slots: ['name', 'fallen', 'place=PLACES.village'] },
  'THOMAS_LINES.mended.*': { slots: NAME, loose: true },
  'THOMAS_LINES.raises': { slots: NAME, loose: true },
  'FORGE.left': { slots: ['count', 'all'] },
  'FORGE.unspent': { slots: ['count'] },
  'FORGE.held': { slots: ['count'] },
  'ROSTER.partySize': { slots: ['n', 'max'] },
  'ROSTER.raiseUnderHeal': { slots: NAME },
  'ROSTER.cannotRaise': { slots: NAME },
  'ROSTER.stays': { slots: NAME },
  'ROSTER.staysConcourse': { slots: NAME },
  'ROSTER.staysOuter': { slots: NAME },
  'ROSTER.staysShip': { slots: NAME },
  'ROSTER.staysPort': { slots: NAME },
  'ROSTER.joins': { slots: NAME },
  'ROSTER.isWithOther': { slots: NAME },
};

const PATTERNS = Object.entries(SLOTS).map(([path, rule]) => [path.split('.'), rule]);

// The rule for exactly this path, or null.
export function slotRule(path) {
  const parts = path.split('.');
  const hit = PATTERNS.find(([p]) => p.length === parts.length && p.every((part, i) => part === '*' || part === parts[i]));
  return hit ? hit[1] : null;
}

const SLOT = /\{([^{}]*)\}/g;
export const slotsIn = (text) => [...text.matchAll(SLOT)].map((m) => m[1]);

// Fill in slots from `values`. One it does not know is left as it is.
export const fill = (text, values) => text.replace(SLOT, (whole, slot) => (slot in values ? String(values[slot]) : whole));

const fillAll = (value, values) => (typeof value === 'string' ? fill(value, values)
  : Array.isArray(value) ? value.map((v) => fillAll(v, values))
  : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fillAll(v, values)]))
  : value);

// Everything in text.json, ready to use: buttons named, and the lines in
// SLOTS turned into functions. `buttons` is what goes in for each button.
export function build(words, buttons = KEY) {
  const at = (path) => path.split('.').reduce((v, part) => v[part], words);
  const make = (value, path) => {
    const rule = slotRule(path);
    if (rule && !(rule.optional && (typeof value !== 'string' || !rule.slots.some((s) => slotsIn(value).includes(s))))) {
      const slots = rule.slots.map((s) => s.split('='));
      const named = fillAll(value, buttons);
      return (...args) => fillAll(named, Object.fromEntries(slots.map(([slot, other], i) => [slot, args[i] === undefined && other ? at(other) : args[i]])));
    }
    if (Array.isArray(value)) return value.map((v, i) => make(v, `${path}.${i}`));
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, make(v, path ? `${path}.${k}` : k)]));
    return typeof value === 'string' ? fill(value, buttons) : value;
  };
  return make(words, '');
}
