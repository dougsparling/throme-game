// Reading and changing text.json and notes.json, for the commands and the
// editor's server (text.mjs). Every change reads the files afresh, so the
// two can be used at once, and by hand as well.

import { readFileSync, writeFileSync, renameSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { at, strings, tidy, problems, editableList } from './rules.mjs';
import { SLOTS } from '../../src/textfill.js';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TEXT = `${ROOT}src/text.json`, NOTES = `${ROOT}tools/text/notes.json`;

export class Refused extends Error { constructor(message, more = {}) { super(message); Object.assign(this, more); } }

const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
function write(file, value) {
  const text = `${JSON.stringify(value, null, 2)}\n`;
  if (text === readFileSync(file, 'utf8')) return;
  writeFileSync(`${file}.tmp`, text);
  renameSync(`${file}.tmp`, file);
}
const put = (words, path, value) => { const cut = path.lastIndexOf('.'); (cut < 0 ? words : at(words, path.slice(0, cut)))[path.slice(cut + 1)] = value; };

export const load = () => ({ words: read(TEXT), ...read(NOTES) });
export const version = () => [TEXT, NOTES].map((f) => statSync(f).mtimeMs).join('-');

// `mine` in notes.json holds the author's own wording of every line they
// have written or passed as it is. 'mine' while the line still says that,
// 'changed' if somebody has changed it since, and 'untouched' otherwise.
export const stateOf = (path, text, mine) => (!Object.prototype.hasOwnProperty.call(mine, path) ? 'untouched' : mine[path] === text ? 'mine' : 'changed');

function save({ words, notes, mine }) {
  // The marks in the order of the text, so that a change to one is one line of a diff.
  const order = {};
  for (const [path] of strings(words)) if (path in mine) order[path] = mine[path];
  write(TEXT, words);
  write(NOTES, { notes, mine: order });
}

// Change one line. `was` is what it said when whoever is changing it last
// looked, if they say. The author's changes (`author`) are marked as theirs;
// anyone else has to `force` a change to a line that is.
export function setLine(path, typed, { was, author = false, force = false } = {}) {
  const all = load(), now = at(all.words, path);
  if (typeof now !== 'string') throw new Refused(`${path} is not a line`);
  const text = tidy(path, typed);
  if (was !== undefined && was !== now) throw new Refused('it has changed since', { conflict: true, now });
  if (!author && !force && text !== now && path in all.mine) throw new Refused(`${path} is in the author's own words. Ask first, then use --force`);
  const { errors, warnings } = problems(path, text, all.words, storyBeats());
  if (errors.length) throw new Refused(errors.join('. '));
  put(all.words, path, text);
  if (author) all.mine[path] = text;
  save(all);
  return { text, warnings };
}

// Change a whole list of lines: `items` is [{ from, text }], `from` being
// where the line was, or null for a new one. Notes and marks go with them.
export function setList(path, items, { was, author = false, force = false } = {}) {
  const all = load(), now = at(all.words, path);
  if (!editableList(path, now)) throw new Refused(`${path} is not a list that can change length`);
  if (was && JSON.stringify(was) !== JSON.stringify(now)) throw new Refused('it has changed since', { conflict: true });
  if (!items.length) throw new Refused('a list needs at least one line');
  const kept = items.map((i) => i.from).filter((f) => f !== null && f !== undefined);
  if (new Set(kept).size !== kept.length || kept.some((f) => !(f in now))) throw new Refused('the lines do not match the list');
  const texts = items.map((i) => tidy(path + '.0', i.text));
  if (!author && !force) {
    now.forEach((text, i) => {
      const k = items.findIndex((item) => item.from === i);
      if (`${path}.${i}` in all.mine && texts[k] !== text) throw new Refused(`${path}.${i} is in the author's own words. Ask first, then use --force`);
    });
  }
  texts.forEach((text, i) => { const { errors } = problems(`${path}.${i}`, text, all.words); if (errors.length) throw new Refused(`line ${i + 1}: ${errors.join('. ')}`); });
  for (const map of [all.notes, all.mine]) {
    const old = now.map((_, i) => map[`${path}.${i}`]);
    now.forEach((_, i) => delete map[`${path}.${i}`]);
    items.forEach((item, i) => { if (item.from !== null && item.from !== undefined && old[item.from] !== undefined) map[`${path}.${i}`] = old[item.from]; });
    // A note on a line that is gone is kept, on the list.
    if (map === all.notes) old.forEach((note, i) => { if (note && !kept.includes(i)) map[path] = map[path] ? `${map[path]}\n${note}` : note; });
  }
  if (author) items.forEach((item, i) => { if (item.from === null || item.from === undefined || texts[i] !== now[item.from]) all.mine[`${path}.${i}`] = texts[i]; });
  put(all.words, path, texts);
  save(all);
  return { texts };
}

// Mark every line under `path` as the author's own as it stands, or not.
export function mark(path, on) {
  const all = load(), value = at(all.words, path);
  if (value === undefined) throw new Refused(`there is no ${path}`);
  for (const [p, text] of strings(value, path)) if (on) all.mine[p] = text; else delete all.mine[p];
  save(all);
}

export function setNote(path, note) {
  const all = load();
  if (at(all.words, path) === undefined) throw new Refused(`there is no ${path}`);
  if (note.trim()) all.notes[path] = note.trim(); else delete all.notes[path];
  save(all);
}

// What story.js says of each beat, in order: who speaks, and the comment over it.
export function storyBeats() {
  const src = readFileSync(`${ROOT}src/story.js`, 'utf8'), beats = {};
  let note = [], index = 0;
  for (const line of src.slice(src.indexOf('const TRACK'), src.indexOf('\n];')).split('\n').slice(1)) {
    const comment = /^\s*\/\/ ?(.*)/.exec(line), id = /\{ id: '(\w+)'/.exec(line);
    if (comment) note.push(comment[1]);
    else if (id) { beats[id[1]] = { index: index++, speaker: (/speaker: '(\w+)'/.exec(line) || [])[1], note: note.join(' ') }; note = []; }
  }
  return beats;
}

// Where the code uses each line: { 'MAP.enter': [{ file, line, code }] }.
export function uses(words) {
  const out = {}, tops = Object.keys(words).join('|');
  for (const file of readdirSync(`${ROOT}src`).filter((f) => f.endsWith('.js') && !/^text/.test(f))) {
    readFileSync(`${ROOT}src/${file}`, 'utf8').split('\n').forEach((code, i) => {
      if (/^\s*(\/\/|import )/.test(code)) return;
      const line = code.replace(/\/\/ .*$/, '');
      for (const [, top, key] of line.matchAll(new RegExp(`\\b(${tops})\\b(?:\\.(\\w+))?`, 'g'))) {
        const path = key && at(words, `${top}.${key}`) !== undefined ? `${top}.${key}` : top;
        (out[path] = out[path] || []).push({ file: `src/${file}`, line: i + 1, code: code.trim().slice(0, 240) });
      }
    });
  }
  return out;
}

// Everything wrong with the files: [errors, warnings], as lines to print.
export function check() {
  const { words, notes, mine } = load(), beats = storyBeats(), errors = [], warnings = [];
  for (const [path, text] of strings(words)) {
    const found = problems(path, text, words, beats);
    for (const e of found.errors) errors.push(`${path}: ${e}`);
    for (const w of found.warnings) warnings.push(`${path}: ${w}`);
    if (tidy(path, text) !== text && !/^GAME_OVER\./.test(path)) warnings.push(`${path}: not in capitals, or has letters the font would drop`);
  }
  for (const id of Object.keys(beats)) if (!words.BEATS[id]) errors.push(`BEATS.${id}: the story has this beat, and it has no words`);
  for (const path of Object.keys(SLOTS)) if (!path.includes('*') && at(words, path) === undefined) errors.push(`${path}: textfill.js fills it in, and it is not there`);
  for (const [name, map] of [['note', notes], ['mark', mine]]) for (const path of Object.keys(map)) if (at(words, path) === undefined) errors.push(`${path}: there is a ${name} for this in notes.json, and no such text`);
  return [errors, warnings];
}
