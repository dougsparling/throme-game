// What a line of text.json may be, for the editor (in the browser) and the
// commands (in Node). No imports that only one of them has.

import { KEY, slotRule, slotsIn, fill } from '../../src/textfill.js';
import { wrapText } from '../../src/font.js';
import { storyWrap, storyLines } from '../../src/storypage.js';

const PAGE_PATHS = [ // [path, title (a path, or quoted words), who speaks]
  ['BEATS.*.pages.*', 'BEATS.*.title', 'beat'], ['BEATS.*.pages.*.*', 'BEATS.*.title', 'beat'],
  ['BEATS.*.reminder', 'VILLAGE.ryman', 'ryman'],
  ['BEATS.*.thomas.*', 'BEATS.*.title', 'beat'], ['BEATS.*.says.*.*', 'BEATS.*.title', 'beat'],
  ['FAREWELL.gather', 'FAREWELL.title'], ['FAREWELL.argue', 'FAREWELL.title'],
  ['FAREWELL.offers.*', 'NAMES.*', '*'], ['FAREWELL.settles.*', 'NAMES.*', '*'],
  ['FAREWELL.leave', 'NAMES.jasper', 'jasper'],
  ['FAREWELL.goodbyes.*', 'FAREWELL.goodbyeTitle'],
  ['FAREWELL.cast.*', 'FAREWELL.castTitle'], ['FAREWELL.alone.*', 'FAREWELL.castTitle'], ['FAREWELL.after.*', 'FAREWELL.castTitle'],
  ['GENESIS.first.*', 'GENESIS.title'], ['GENESIS.feint.*', 'GENESIS.title'], ['GENESIS.last.*', 'GENESIS.title'], ['GENESIS.meets.*', 'GENESIS.title'],
  ['GENESIS.held.*', 'NAMES.jasper', 'jasper'],
  ['DECK.consoles.*.*', 'DECK.title'], ['DECK.panels.*.*', 'DECK.title'],
  ['DECK.kit.*', 'DECK.kitTitle'], ['DECK.kitAgain.*', 'DECK.kitTitle'],
  ['DECK.crew.*.*', 'NAMES.*', '*'],
  ['LINE_PAGES.*', 'PLACES.road'],
  ['RESCUES.*.pages.*', 'RESCUES.*.title', '*'], ['TERMINALS.*.pages.*', 'TERMINALS.*.title'],
  ['VILLAGE.joinsAfterRescue', 'RESCUES.malloc.title', 'malloc'], ['VILLAGE.waitsAfterRescue', 'RESCUES.malloc.title', 'malloc'],
  ['VILLAGE.replacesAfterRescue', 'RESCUES.malloc.title', 'malloc'],
  ['VILLAGE_VISIT.grav.*', 'THOMAS_LINES.title', 'thomas'],
  ['VILLAGE_VISIT.alan.*', 'VILLAGE_VISIT.alanTitle', 'alan'], ['VILLAGE_VISIT.alanWears', 'VILLAGE_VISIT.alanTitle', 'alan'], ['VILLAGE_VISIT.alanSpare', 'VILLAGE_VISIT.alanTitle', 'alan'],
  ['HATCH.shut.*', 'HATCH.title'], ['HATCH.known', 'HATCH.title'], ['HATCH.unknown', 'HATCH.title'],
  ['HATCH.opens.*', 'HATCH.title', 'malloc'], ['HATCH.again.*', 'HATCH.title', 'malloc'], ['HATCH.fileAlone.*', 'HATCH.fileTitle'],
  ['FREE.meets.*', 'FREE.title', 'free'], ['FREE.beaten.*', 'FREE.title', 'free'], ['FREE.beatenAlone.*', 'FREE.title', 'free'], ['FREE.lifted', 'FREE.title', 'free'],
  ['ARRIVAL.pages.*', 'ARRIVAL.title'], ['ARRIVAL.crawlsOut', 'ARRIVAL.title', 'thomas'], ['ARRIVAL.others', 'ARRIVAL.title', 'thomas'], ['ARRIVAL.scene.*', 'ARRIVAL.title', 'thomas'],
  ['GARDEN_VIAL.pages.*', 'THOMAS_LINES.title', 'thomas'],
  ['CRYSTAL_KINDS.*.ryman', 'VILLAGE.ryman', 'ryman'], ['VILLAGE.rymanOn*', 'VILLAGE.ryman', 'ryman'], ['VILLAGE.rymanIdentifies', 'VILLAGE.ryman', 'ryman'],
  ['CRYSTAL_KINDS.*.thomas', 'THOMAS_LINES.title', 'thomas'], ['THOMAS_LINES.on*', 'THOMAS_LINES.title', 'thomas'],
  ['THOMAS_LINES.identifies.*', 'THOMAS_LINES.title', 'thomas'], ['THOMAS_LINES.stays.*', 'THOMAS_LINES.title', 'thomas'], ['THOMAS_LINES.raises.*', 'THOMAS_LINES.title', 'thomas'],
  ['FORGE.pages.*', 'THOMAS_LINES.title', 'thomas'], ['FORGE.after.*', 'THOMAS_LINES.title', 'thomas'],
  ['CAMP.armoury.*', 'PLACES.armoury'], ['CAMP.infirmary.*', 'PLACES.infirmary'],
];

const WRAPPED = [ // text that breaks into lines by itself: [path, letters to a line]
  ['SOLTARIS_WORDS.holdFirst', 30], ['SOLTARIS_WORDS.holdLast', 30], ['SOLTARIS_WORDS.shutIn', 30],
  ['HELP.*.*', 58], ['ENDING.epilogue.*', 30], ['GAME_OVER.caption', 44], ['GAME_OVER.concourse', 44], ['GAME_OVER.soltaris', 44],
  ['FORGE.commitSays', 58], ['FORGE.antiSays', 58], ['CAMP.question', 30],
  ['GARDEN_VIAL.noAtlas', 52], ['FREE.makesRoom', 52],
];

const SHORT = [ // lines with less room than the width of the screen: [path, letters]
  ['CRYSTAL_KINDS.*.name', 12],
];
const SCREEN = 63; // letters across the screen

// Lists whose length the code depends on.
const FIXED_LISTS = ['SPLIT.groups', 'GENESIS.weakens', 'DECK.consoles'];
// Words on the page round the game, not in its font: case and letters are free.
const ON_PAGE = /^PAGE\./;

// Does `pattern` match `path`? Gives what each * stood for, or null.
export function match(pattern, path) {
  const m = new RegExp(`^${pattern.replace(/\./g, '\\.').replace(/\*/g, '([^.]+)')}$`).exec(path);
  return m && m.slice(1);
}

export const at = (words, path) => path.split('.').reduce((v, part) => (v === undefined || v === null ? undefined : Object.prototype.hasOwnProperty.call(v, part) ? v[part] : undefined), words);

// Every string under `value`, as [path, string], in order. A line left empty
// is one the game never shows (the last beat has no objective).
export function* strings(value, path = '') {
  if (value === '') return;
  if (typeof value === 'string') yield [path, value];
  else if (value && typeof value === 'object') for (const k of Object.keys(value)) yield* strings(value[k], path ? `${path}.${k}` : k);
}

// How a line is shown: a story page, wrapped text, or a single line.
// `beats` is what storyBeats gives (who speaks in each).
export function shown(path, words, beats = {}) {
  for (const [pattern, title, who] of PAGE_PATHS) {
    const stars = match(pattern, path);
    if (!stars) continue;
    let speaker = who === '*' ? stars[0] : who === 'beat' ? (beats[stars[0]] || {}).speaker : who;
    if (pattern === 'BEATS.*.thomas.*' && !speaker) speaker = undefined;
    const titlePath = title.replace('*', stars[0]);
    return { kind: 'page', title: fillKeys(at(words, titlePath) || ''), titlePath, speaker };
  }
  for (const [pattern, width] of WRAPPED) if (match(pattern, path)) return { kind: 'wrapped', width };
  for (const [pattern, width] of SHORT) if (match(pattern, path)) return { kind: 'line', width };
  return { kind: 'line', width: SCREEN };
}

// Stand-ins for what the game fills in, on the long side.
const SAMPLE = { name: 'MICHAEL', fallen: 'THOMAS', kind: 'REANIMATION', place: 'THE CONCOURSE', n: '10', count: '10', max: '4', all: '4', aimer: 'MOUSE' };
const fillKeys = (text) => fill(text, KEY);
export const sample = (text) => fill(text, { ...SAMPLE, ...KEY });

// The slots a line may use: [from the game, always]. Lines in a list that is
// filled in as a whole go by the list's rule.
export function allowedSlots(path) {
  const rule = slotRule(path) || slotRule(path.replace(/\.[^.]+$/, ''));
  const own = rule ? rule.slots.map((s) => s.split('=')[0]) : [];
  if (path.startsWith('HELP.')) own.push('aimer');
  return { own, keys: Object.keys(KEY), needed: rule && !rule.optional && !rule.loose ? own : [] };
}

// Can lines be added to, taken out of or moved about in this list?
export const editableList = (path, value) => Array.isArray(value) && value.length > 0 && value.every((v) => typeof v === 'string') && !FIXED_LISTS.includes(path);

// Typed text as it goes into the file: capitals, and only letters the font
// has where there is a plain equivalent.
export function tidy(path, text) {
  let out = text.replace(/\r\n?/g, '\n');
  if (ON_PAGE.test(path)) return out;
  out = out.replace(/[\u2018\u2019\u201a\u2032]/g, "'").replace(/[\u201c\u201d\u201e\u2033]/g, '"').replace(/\u2014/g, '--').replace(/[\u2010-\u2013\u2212]/g, '-')
    .replace(/\u2026/g, '...').replace(/[\u00a0\u2000-\u200a\t]/g, ' ').normalize('NFD').replace(/[\u0300-\u036f\u200b\ufeff]/g, '');
  const { own, keys } = allowedSlots(path), known = [...own, ...keys];
  return out.split(/(\{[^{}]*\})/).map((part) => {
    if (!/^\{[^{}]*\}$/.test(part)) return part.toUpperCase();
    const name = part.slice(1, -1).trim();
    return `{${known.find((k) => k.toLowerCase() === name.toLowerCase()) || name}}`;
  }).join('');
}

// What is wrong with a line. `errors` would break the game or leave a hole in
// the text, and are never saved; `warnings` are worth a look.
export function problems(path, text, words, beats = {}) {
  const errors = [], warnings = [];
  const { own, keys, needed } = allowedSlots(path), used = slotsIn(text);
  for (const s of new Set(used)) if (!own.includes(s) && !keys.includes(s)) errors.push(`{${s}} is not something the game can fill in here`);
  const plain = text.replace(/\{[^{}]*\}/g, '');
  if (/[{}]/.test(plain)) errors.push('a brace without its pair');
  if (!ON_PAGE.test(path)) {
    const bad = [...new Set(plain.replace(path.startsWith('HELP.') ? /\|/g : /$^/, '').match(/[^A-Za-z0-9.,\-'":!? \n]/gu) || [])];
    if (bad.length) errors.push(`the font has no ${bad.join(' ')}`);
  }
  if (!text.trim()) errors.push('empty');
  for (const s of needed) if (!used.includes(s)) warnings.push(`{${s}} is not used`);

  const how = shown(path, words, beats), filled = sample(text);
  if (how.kind === 'page') {
    const lines = storyWrap(filled).length, most = storyLines(!!how.speaker);
    if (lines > most) warnings.push(`${lines} lines, and the page has room for ${most}`);
  } else if (how.kind === 'line' && !ON_PAGE.test(path)) {
    if (text.includes('\n')) warnings.push('this is shown on a single line');
    else if (filled.length > how.width) warnings.push(`${filled.length} letters, and there is room for ${how.width}`);
  }
  return { errors, warnings };
}

export const wrapFor = (how, text) => (how.kind === 'page' ? storyWrap(text) : how.kind === 'wrapped' ? wrapText(text, how.width) : text.split('\n'));
