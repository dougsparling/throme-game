// The text editor's page (text.mjs serves it). A line is saved a moment
// after typing stops, and again on leaving it. The files on disk are the
// only copy: they are looked at every second or so, and whatever has changed
// there is taken in, except a line that is being typed in.

import { strings, at, shown, tidy, problems, allowedSlots, editableList, sample, wrapFor } from './rules.mjs';
import { drawStoryPage } from '../../src/storypage.js';
import { drawText, drawCentred } from '../../src/font.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter((k) => k !== null && k !== undefined)); return e; };

let data = null;              // { words, notes, mine, beats, uses, version, root }
let scene = decodeURIComponent(location.hash.slice(1)) || 'BEATS.intro';
let onlyLeft = false, search = '';
let rows = new Map();         // path -> the row on the page
let saving = Promise.resolve(); // saves go one at a time

// Nothing is redrawn while a mouse button is down: what is being clicked
// would be replaced before the click landed.
let pressed = false;
for (const [type, down] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false], ['blur', false]]) window.addEventListener(type, () => { pressed = down; }, true);
const released = async () => { do await new Promise((done) => setTimeout(done, 0)); while (pressed); };

// ---- the scenes, as the list on the left has them -------------------------

const SPLIT_UP = ['BEATS', 'RESCUES', 'TERMINALS', 'CRYSTAL_KINDS']; // one scene to an entry
const GROUPS = [
  ['The story, in order', ['BEATS', 'FAREWELL', 'ENDING']],
  ['Scenes along the way', ['LINE_PAGES', 'RESCUES', 'TERMINALS', 'FORGE', 'VILLAGE_VISIT', 'HATCH', 'FREE', 'GARDEN_VIAL', 'ARRIVAL', 'CAMP', 'DECK', 'GENESIS', 'SPLIT']],
  ['Crystal, and Thomas', ['THOMAS_LINES', 'CRYSTAL_KINDS']],
  ['Screens and menus', ['COMMON', 'TITLE', 'HELP', 'HELP_BACK', 'VILLAGE', 'ROSTER', 'SWAP', 'PAUSE', 'GAME_OVER', 'STORY_PROMPT', 'PAGE']],
  ['Labels and notices', ['MAP', 'AREA', 'SOLTARIS_WORDS', 'PLACES', 'NAMES', 'BOSSES']],
];
function groups() {
  const known = GROUPS.flatMap(([, tops]) => tops), extra = Object.keys(data.words).filter((k) => !known.includes(k));
  return [...GROUPS, ...(extra.length ? [['Other', extra]] : [])].map(([name, tops]) => [name, tops.filter((t) => t in data.words).flatMap((top) => {
    if (!SPLIT_UP.includes(top)) return [top];
    const keys = Object.keys(data.words[top]);
    if (top === 'BEATS') keys.sort((a, b) => (data.beats[a]?.index ?? 999) - (data.beats[b]?.index ?? 999));
    return keys.map((k) => `${top}.${k}`);
  })]);
}
function sceneName(path) {
  const [top, key] = path.split('.');
  if (top === 'BEATS') return `${data.beats[key] ? data.beats[key].index + 1 : '?'}. ${at(data.words, path).title || key}`;
  if (key) return `${top === 'CRYSTAL_KINDS' ? 'Crystal' : top === 'RESCUES' ? 'Rescue' : 'Found'}: ${at(data.words, path).title || at(data.words, path).name || key}`;
  const plain = top.replace(/_/g, ' ').toLowerCase();
  return plain[0].toUpperCase() + plain.slice(1);
}

const state = (path, text) => (!Object.hasOwn(data.mine, path) ? 'untouched' : data.mine[path] === text ? 'mine' : 'changed');
const found = (path, text) => !search || text.replace(/\s+/g, ' ').toLowerCase().includes(search) || path.toLowerCase().includes(search);

function drawNav() {
  let mine = 0, all = 0;
  for (const [p, t] of strings(data.words)) { all++; if (state(p, t) === 'mine') mine++; }
  const heading = document.querySelector('main > h2');
  if (heading && at(data.words, scene) !== undefined) heading.textContent = sceneName(scene);
  $('progress').textContent = `${mine} of ${all} are yours`;
  $('nav').replaceChildren(...groups().flatMap(([name, scenes]) => {
    const items = scenes.map((path) => {
      const lines = [...strings(at(data.words, path), path)], left = lines.filter(([p, t]) => state(p, t) !== 'mine').length;
      if ((onlyLeft && !left) || (search && !lines.some(([p, t]) => found(p, t)))) return null;
      return el('button', { className: path === scene ? 'on' : '', title: path, onclick: () => go(path) },
        el('span', { textContent: sceneName(path) }), el('span', { className: left ? 'left' : 'done', textContent: left || 'done' }));
    }).filter(Boolean);
    return items.length ? [el('h2', { textContent: name }), ...items] : [];
  }));
}

// ---- previews, drawn with the game's own code -----------------------------

const FACES = { red: 'redman', epsilon: 'scout', free: 'malloc' }, faces = {};
function face(who) {
  if (!faces[who]) {
    const img = faces[who] = new Image();
    img.onload = () => { for (const row of rows.values()) row.preview(); };
    img.src = `/assets/portraits/${FACES[who] || who}.png`;
  }
  return faces[who];
}
function preview(canvas, path, text) {
  const how = shown(path, data.words, data.beats), lines = wrapFor(how, sample(text)), ctx = canvas.getContext('2d');
  canvas.width = 256;
  if (how.kind === 'page') {
    canvas.height = 204;
    const list = path.replace(/\.[^.]+$/, ''), siblings = at(data.words, list);
    drawStoryPage(ctx, {
      title: rows.has(how.titlePath) ? sample(rows.get(how.titlePath).text()) : how.title, lines, // as it is being typed, if it is on the page
      index: Array.isArray(siblings) ? Number(path.split('.').pop()) : 0, count: Array.isArray(siblings) ? siblings.length : 1,
      portrait: how.speaker && ((x, y) => {
        ctx.fillStyle = '#2a4a3c'; ctx.fillRect(x - 2, y - 2, 52, 46);
        ctx.fillStyle = '#0b1814'; ctx.fillRect(x - 1, y - 1, 50, 44);
        const img = face(how.speaker);
        if (img.complete && img.naturalWidth) ctx.drawImage(img, x, y);
      }),
    });
    return;
  }
  canvas.height = lines.length * 9 + 9;
  ctx.fillStyle = '#020504'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (path.startsWith('HELP.')) { // as main.js, renderHelp has it: a heading, a control and its keys, or a paragraph
    if (text.startsWith(':')) drawText(ctx, text.slice(1), 12, 5, '#7ab890');
    else if (text.includes('|')) { const [what, keys] = sample(text).split('|'); canvas.height = 15; ctx.fillStyle = '#020504'; ctx.fillRect(0, 0, 256, 15); drawText(ctx, what, 12, 5, '#5a8a70'); drawText(ctx, keys, 76, 5, '#d8ffe0'); }
    else lines.forEach((line, i) => drawText(ctx, line, 12, 5 + i * 9, '#d8ffe0'));
  } else lines.forEach((line, i) => drawCentred(ctx, line, 128, 5 + i * 9, '#d8ffe0'));
}

// ---- saving ---------------------------------------------------------------

let trouble = '';
function status(text, bad = false) { trouble = bad ? text : ''; $('status').textContent = text; $('status').className = bad ? 'bad' : ''; }

function post(path, body) {
  const next = saving.then(async () => {
    status('Saving...');
    let res, out;
    try { res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(typeof body === 'function' ? body() : body) }); out = await res.json(); } catch {
      status('Not saved: the editor\'s server is not running. Start it again, and what you typed here will save', true);
      return { failed: true };
    }
    await released();
    if (!res.ok) { status(res.status === 409 ? 'Changed on disk while you were typing' : `Not saved: ${out.error}`, true); return { failed: true, conflict: res.status === 409, ...out }; }
    status('Saved');
    return out;
  });
  saving = next.catch(() => {});
  return next;
}

async function refresh(force = false) {
  const next = await (await fetch('/api/all')).json();
  await released();
  if (!force && data && next.version === data.version) return;
  const shape = (d) => JSON.stringify([...strings(at(d.words, scene), scene)].map(([p]) => p));
  const same = data && at(next.words, scene) !== undefined && shape(data) === shape(next);
  data = next;
  drawNav();
  if (same) for (const row of rows.values()) row.take();
  else if (![...rows.values()].some((r) => r.dirty())) drawScene();
}

// ---- a scene --------------------------------------------------------------

function makeRow(path) {
  const box = el('textarea', { spellcheck: true, rows: 1, ariaLabel: path }), canvas = el('canvas');
  const says = el('div'), was = el('div'), pass = el('button'), tag = el('span');
  let saved = at(data.words, path), timer = 0, busy = false, clash = false;
  box.value = saved;
  const dirty = () => tidy(path, box.value) !== saved;
  const fit = () => { box.style.height = 'auto'; box.style.height = `${box.scrollHeight + 2}px`; };
  const row = el('div', { className: 'row' });

  function show() {
    const text = tidy(path, box.value), how = problems(path, text, data.words, data.beats), s = state(path, saved);
    row.className = `row ${s}${path.startsWith('PAGE.') ? ' page-words' : ''}`;
    row.classList.toggle('hide', !found(path, saved) || (onlyLeft && s === 'mine' && document.activeElement !== box && !dirty()));
    says.replaceChildren(...how.errors.map((e) => el('div', { className: 'errors', textContent: `Not saved: ${e}` })), ...how.warnings.map((w) => el('div', { className: 'warnings', textContent: w })));
    pass.textContent = s === 'mine' ? 'Yours' : 'Fine as is';
    pass.className = s === 'mine' ? 'on' : '';
    pass.title = s === 'mine' ? 'Take the mark off' : 'Mark this as yours without changing it';
    tag.textContent = s === 'changed' ? 'changed since you wrote it' : s === 'untouched' ? 'untouched' : '';
    tag.className = s === 'changed' ? 'errors' : 'warnings';
    if (clash) {
      was.replaceChildren(el('div', { className: 'was' }, `It now says on disk:\n\n${saved}\n\n`,
        el('button', { textContent: 'Keep mine', onclick: () => { clash = false; save(); } }), ' ',
        el('button', { textContent: 'Take that', onclick: () => { clash = false; box.value = saved; status(''); show(); } })));
    } else if (s === 'changed') {
      was.replaceChildren(el('div', { className: 'was' }, `You had:\n\n${data.mine[path]}\n\n`,
        el('button', { textContent: 'Put mine back', onclick: () => { box.value = data.mine[path]; save(); } })));
    } else was.replaceChildren();
    preview(canvas, path, text);
    for (const other of rows.values()) if (other.titlePath() === path) other.preview();
    fit();
  }

  async function save() {
    clearTimeout(timer);
    if (busy || clash || !dirty()) return;
    const text = tidy(path, box.value);
    if (problems(path, text, data.words).errors.length) return;
    busy = true;
    const out = await post('/api/line', () => ({ path, text, was: saved }));
    busy = false;
    if (out.conflict) { saved = out.now ?? saved; clash = true; show(); return; }
    if (out.failed) { timer = setTimeout(save, 3000); return; }
    saved = out.text;
    putLocal(path, out.text);
    data.mine[path] = out.text;
    data.version = out.version;
    drawNav();
    show();
    if (dirty()) timer = setTimeout(save, 700);
  }

  box.oninput = () => { show(); clearTimeout(timer); timer = setTimeout(save, 700); };
  box.onblur = async () => { await released(); await save(); if (!dirty()) box.value = saved; show(); };
  pass.onclick = async () => {
    await save();
    if (dirty()) return;
    const on = state(path, saved) !== 'mine', out = await post('/api/mark', { path, on });
    if (out.failed) return;
    if (on) data.mine[path] = saved; else delete data.mine[path];
    data.version = out.version;
    drawNav(); show();
  };

  const { own } = allowedSlots(path);
  const slots = [...own, ...(path.startsWith('HELP.') || /\{(attack|jump|ability|menu)\}/.test(saved) ? ['attack', 'jump', 'ability', 'menu'] : [])].map((s) => el('button', {
    textContent: `{${s}}`, title: 'Put this in: the game fills it in',
    onmousedown: (e) => e.preventDefault(),
    onclick: () => { box.focus(); box.setRangeText(`{${s}}`, box.selectionStart, box.selectionEnd, 'end'); box.oninput(); },
  }));
  const note = path === scene ? null : data.notes[path];
  row.append(
    el('div', {}, el('div', { className: 'path', textContent: path }), note ? el('div', { className: 'note', textContent: note }) : null,
      box, says, el('div', { className: 'meta' }, pass, tag, ...slots, ...listButtons(path)), was, usesOf(path)),
    el('div', {}, canvas),
  );
  return {
    node: row, show, preview: () => preview(canvas, path, tidy(path, box.value)),
    text: () => tidy(path, box.value),
    titlePath: () => shown(path, data.words, data.beats).titlePath,
    dirty: () => busy || dirty(), save,
    // The file has changed: take what it says, unless this is being changed here.
    take() {
      const now = at(data.words, path);
      if (busy) return;
      if (now !== saved) { if (dirty()) clash = true; else { box.value = now; } saved = now; }
      show();
    },
  };
}
const putLocal = (path, value) => { const cut = path.lastIndexOf('.'); (cut < 0 ? data.words : at(data.words, path.slice(0, cut)))[path.slice(cut + 1)] = value; };

// Adding a line to a list, moving one and taking one out.
function listButtons(path) {
  const cut = path.lastIndexOf('.'), list = path.slice(0, cut), i = Number(path.slice(cut + 1)), now = at(data.words, list);
  if (cut < 0 || !editableList(list, now)) return [];
  const change = async (make) => {
    for (const row of rows.values()) await row.save();
    if ([...rows.values()].some((r) => r.dirty())) { status('Something here is not saved yet: put that right first', true); return; }
    const was = at(data.words, list), items = make(was.map((text, from) => ({ from, text })));
    const out = await post('/api/list', { path: list, items, was });
    if (!out.failed || out.conflict) { await refresh(true); drawScene(); }
  };
  const button = (textContent, title, make, disabled = false) => el('button', { textContent, title, disabled, ariaLabel: title, onclick: () => change(make) });
  return [
    button('\u2191', 'Move up', (l) => { l.splice(i - 1, 0, ...l.splice(i, 1)); return l; }, i === 0),
    button('\u2193', 'Move down', (l) => { l.splice(i + 1, 0, ...l.splice(i, 1)); return l; }, i === now.length - 1),
    button('Add after', 'Add one after this', (l) => { l.splice(i + 1, 0, { from: null, text: '...' }); return l; }),
    button('Remove', 'Take this one out', (l) => l.filter((x) => x.from !== i), now.length === 1),
  ];
}

// Where the code uses a line, for when the note is not enough.
function usesOf(path) {
  const parts = path.split('.');
  if (parts[0] === 'BEATS') return null;
  const list = data.uses[parts.slice(0, 2).join('.')] || data.uses[parts[0]] || [];
  if (!list.length) return null;
  return el('details', {}, el('summary', { textContent: `Used in ${list.length} place${list.length === 1 ? '' : 's'}` }), ...list.slice(0, 8).flatMap((u) => [
    el('a', { href: `vscode://file${data.root}${u.file}:${u.line}`, textContent: `${u.file}:${u.line}` }), el('code', { textContent: u.code }),
  ]));
}

function drawScene() {
  rows = new Map();
  if (at(data.words, scene) === undefined) scene = 'BEATS.intro';
  const value = at(data.words, scene), [top, key] = scene.split('.'), beat = top === 'BEATS' ? data.beats[key] : null;
  const out = [el('h2', { textContent: sceneName(scene) })];
  for (const note of [beat && beat.note, data.notes[scene]]) if (note) out.push(el('div', { className: 'note', textContent: note }));
  out.push(el('div', { className: 'tools' },
    beat ? el('button', { textContent: 'Play this in the game', onclick: () => play(beat.index) }) : null,
    el('button', { textContent: 'All of this is fine as is', onclick: async () => {
      for (const row of rows.values()) await row.save();
      if ([...rows.values()].some((r) => r.dirty())) return;
      await post('/api/mark', { path: scene, on: true });
      await refresh(true);
    } })));
  const walk = (v, path, depth) => {
    if (typeof v === 'string') { if (v === '') return; const row = makeRow(path); rows.set(path, row); out.push(row.node); return; }
    if (!v || typeof v !== 'object') return;
    if (depth) { out.push(el('h3', { textContent: path.slice(scene.length + 1).replace(/\./g, ' / ') })); if (data.notes[path]) out.push(el('div', { className: 'note', textContent: data.notes[path] })); }
    for (const k of Object.keys(v)) walk(v[k], `${path}.${k}`, depth + 1);
  };
  walk(value, scene, 0);
  $('main').replaceChildren(...out);
  for (const row of rows.values()) row.show();
}

async function go(path) {
  for (const row of rows.values()) await row.save();
  if ([...rows.values()].some((r) => r.dirty()) && !confirm('Something here is not saved. Leave it?')) return;
  scene = path;
  history.replaceState(null, '', `#${path}`);
  status('');
  drawNav(); drawScene();
  $('main').scrollTop = 0;
}

// The game in a window of its own, at this beat: the dev panel's jump.
async function play(index) {
  for (const row of rows.values()) await row.save();
  const w = window.open(`/game?${Date.now()}`, 'throme-play');
  if (!w) { status('The browser stopped the game\'s window from opening', true); return; }
  for (let i = 0; i < 100; i++) {
    await new Promise((done) => setTimeout(done, 100));
    if (w.closed) return;
    if (w.location.pathname === '/game' && w.throme && w.throme.dev) { w.throme.dev.hooks.jumpTo(index); w.focus(); return; }
  }
  status('The game did not start', true);
}

$('todo').onclick = () => { onlyLeft = !onlyLeft; $('todo').classList.toggle('on', onlyLeft); drawNav(); for (const row of rows.values()) row.show(); };
$('search').oninput = () => { search = $('search').value.trim().replace(/\s+/g, ' ').toLowerCase(); drawNav(); for (const row of rows.values()) row.show(); };
window.addEventListener('beforeunload', (e) => { if ([...rows.values()].some((r) => r.dirty())) e.preventDefault(); });

await refresh();
drawScene();
setInterval(async () => {
  try {
    const { version } = await (await fetch('/api/version')).json();
    if (version !== data.version) await saving.then(() => refresh());
    if (trouble.includes('not running')) status('');
  } catch { /* the server is down: saving says so */ }
}, 1500);
