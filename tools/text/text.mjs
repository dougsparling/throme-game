#!/usr/bin/env node
// The game's words (src/text.json): an editor in the browser, and commands
// to look at, change and check them. No dependencies.

import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { send, sendFile, pathOf, listen } from '../serve.mjs';
import { ROOT, Refused, load, version, stateOf, setLine, setList, mark, setNote, storyBeats, uses, check } from './store.mjs';
import { at, strings } from './rules.mjs';

const USAGE = `node tools/text/text.mjs COMMAND

  edit [port]             the editor, at http://127.0.0.1:8770/
  check                   look for mistakes in text.json and notes.json
  get PATH                print a line, or everything under PATH, with its note
  find WORDS              lines with WORDS in them, or in their path
  set PATH TEXT           change a line. - reads TEXT from standard input, and
                          \\n in TEXT is a new line. For a list, TEXT is a JSON list
  note PATH TEXT          change the note on a line ('' takes it away)
  todo [PATH]             how much of it the author has written or passed

PATH is like BEATS.intro.pages.0. set will not change a line the author has
marked as their own without --force.`;

function serve(port) {
  const origin = [`http://127.0.0.1:${port}`, `http://localhost:${port}`];
  const json = (res, status, value) => send(res, status, 'application/json', JSON.stringify(value));
  const POST = {
    '/api/line': (b) => setLine(b.path, b.text, { was: b.was, author: true }),
    '/api/list': (b) => setList(b.path, b.items, { was: b.was, author: true }),
    '/api/mark': (b) => mark(b.path, b.on),
    '/api/note': (b) => setNote(b.path, b.note),
  };
  const server = createServer((req, res) => {
    // Only this machine, and only its own page: another site open in the browser must not be able to write here.
    if (!origin.includes(`http://${req.headers.host}`)) return send(res, 403, 'text/plain', 'no');
    const path = pathOf(req);
    if (path === null) return send(res, 400, 'text/plain', 'bad address');
    if (req.method === 'POST') {
      if (!POST[path] || !origin.includes(req.headers.origin)) return send(res, 403, 'text/plain', 'no');
      const parts = [];
      req.on('data', (d) => parts.push(d));
      req.on('end', () => {
        try { json(res, 200, { ...POST[path](JSON.parse(Buffer.concat(parts).toString('utf8'))), version: version() }); }
        catch (e) { json(res, e.conflict ? 409 : e instanceof Refused ? 422 : 500, { error: e.message, now: e.now }); }
      });
      return undefined;
    }
    try {
      if (path === '/api/version') return json(res, 200, { version: version() });
      if (path === '/api/all') { const v = version(), all = load(); return json(res, 200, { ...all, version: v, beats: storyBeats(), uses: uses(all.words), root: ROOT }); }
      return sendFile(res, path === '/' ? '/tools/text/editor.html' : path === '/game' ? '/index.html' : path);
    } catch (e) {
      return json(res, 500, { error: e.message });
    }
  });
  listen(server, port, '127.0.0.1', () => console.log(`the text editor is at ${origin[0]}/`));
}

function run([command, ...args]) {
  const force = args.includes('--force');
  const [path, ...rest] = args.filter((a) => a !== '--force');
  const { words, notes, mine } = load();
  const typed = () => (rest[0] === '-' ? readFileSync(0, 'utf8').replace(/\n$/, '') : rest.join(' ').replace(/\\n/g, '\n'));
  const print = (p, text) => console.log(`${p} [${stateOf(p, text, mine)}]\n${text}\n`);
  if (command === 'edit') serve(Number(path) || 8770);
  else if (command === 'check') {
    const [errors, warnings] = check();
    for (const w of warnings) console.log(`warning  ${w}`);
    for (const e of errors) console.log(`error    ${e}`);
    console.log(`${[...strings(words)].length} lines, ${errors.length} errors, ${warnings.length} warnings`);
    process.exitCode = errors.length ? 1 : 0;
  } else if (command === 'get' && path) {
    const value = at(words, path);
    if (value === undefined) throw new Refused(`there is no ${path}`);
    path.split('.').forEach((_, i, parts) => { const p = parts.slice(0, i + 1).join('.'); if (notes[p]) console.log(`# ${p}: ${notes[p]}`); });
    for (const [p, text] of strings(value, path)) { if (p !== path && notes[p]) console.log(`# ${notes[p]}`); print(p, text); }
  } else if (command === 'find' && path) {
    const want = [path, ...rest].join(' ').toLowerCase();
    for (const [p, text] of strings(words)) if (text.replace(/\s+/g, ' ').toLowerCase().includes(want) || p.toLowerCase().includes(want)) print(p, text);
  } else if (command === 'set' && rest.length) {
    if (Array.isArray(at(words, path))) {
      const now = at(words, path), left = now.map((_, i) => i);
      const texts = JSON.parse(rest[0] === '-' ? readFileSync(0, 'utf8') : rest.join(' '));
      if (!Array.isArray(texts) || texts.some((t) => typeof t !== 'string')) throw new Refused('give a JSON list of strings');
      const take = (i) => { left.splice(left.indexOf(i), 1); return i; };
      const from = texts.map((t) => { const i = left.find((k) => now[k] === t); return i === undefined ? null : take(i); });
      texts.forEach((_, i) => { if (from[i] === null && left.includes(i)) from[i] = take(i); });
      setList(path, texts.map((text, i) => ({ from: from[i], text })), { force });
      console.log('done');
    } else {
      const { warnings } = setLine(path, typed(), { force });
      console.log(['done', ...warnings.map((w) => `warning: ${w}`)].join('\n'));
    }
  } else if (command === 'note' && rest.length) { setNote(path, typed()); console.log('done'); }
  else if (command === 'todo') {
    const value = path ? at(words, path) : words;
    if (value === undefined) throw new Refused(`there is no ${path}`);
    const groups = path ? { [path]: value } : value;
    for (const [name, v] of Object.entries(groups)) {
      const n = { mine: 0, changed: 0, untouched: 0 };
      for (const [p, text] of strings(v, name)) n[stateOf(p, text, mine)]++;
      console.log(`${name.padEnd(16)} ${n.mine} mine, ${n.untouched} untouched${n.changed ? `, ${n.changed} changed since` : ''}`);
    }
  } else { console.log(USAGE); process.exitCode = command ? 1 : 0; }
}

try { run(process.argv.slice(2)); } catch (e) { if (!(e instanceof Refused) && !(e instanceof SyntaxError)) throw e; console.error(e.message); process.exitCode = 1; }
