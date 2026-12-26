// The replay page's controls (replay.html). The playing back is in player.js.
import { Playback } from './player.js';

const run = JSON.parse(window.RUN_JSON), H = window.harness, $ = (id) => document.getElementById(id);
await H.ready();
let back = new Playback(run), speed = 1, playing = true, busy = false;
await back.next();

const clock = (ticks) => { const s = Math.floor(ticks / 60); return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };

// Where things begin: each beat of the story, and each area in it.
let gone = 0;
for (const r of run.stretches) {
  for (const e of r.events) {
    const m = e.match(/^(\d+) (?:level:(.*):(\w+)|(ending)) beat=(\w+)/);
    if (!m) continue;
    const at = gone + Number(m[1]);
    $('chapter').add(new Option(`${clock(at)}  ${m[2] || 'THE ENDING'}`, at));
  }
  gone += r.ticks;
}
$('seek').max = run.ticks;

for (const s of [1, 2, 4, 8, 32]) {
  const b = document.createElement('button');
  b.textContent = `${s}x`;
  b.onclick = () => { speed = s; for (const o of $('speeds').children) o.classList.toggle('on', o === b); };
  if (s === 1) b.className = 'on';
  $('speeds').append(b, ' ');
}
$('play').onclick = () => { playing = !playing; $('play').textContent = playing ? 'Pause' : 'Play'; };

// Forward by running the game without drawing it; back by starting again.
async function go(to) {
  if (busy) return;
  if (to < back.gone) { const u = new URL(location.href); u.searchParams.set('at', to / 3600); location.href = u; return; }
  busy = H.skipping = true;
  while (back.gone < to && !back.over) {
    const until = performance.now() + 40;
    while (back.gone < to && performance.now() < until) if (!back.tick()) { await back.next(); if (back.over) break; }
    say();
    await new Promise((r) => setTimeout(r));
  }
  busy = H.skipping = false;
}
$('seek').onchange = () => go(Number($('seek').value));
$('chapter').onchange = () => go(Number($('chapter').value));

// The first click of any kind lets the browser make a sound; it is off until it is asked for.
const { music, sfx } = window.throme;
music.setMuted(true);
sfx.setMuted(true);
$('sound').onclick = () => {
  music.unlock();
  sfx.attach(music);
  const off = !music.muted;
  music.setMuted(off);
  sfx.setMuted(off);
  $('sound').textContent = off ? 'Sound off' : 'Sound on';
};

function say() {
  if (document.activeElement !== $('seek')) $('seek').value = back.gone;
  $('said').textContent = `${clock(back.gone)} of ${clock(run.ticks)}${busy ? ' (skipping)' : ''}  ${back.over ? 'the end' : window.throme.story.beat.id}${back.strayed ? '  THE GAME HAS CHANGED SINCE THIS WAS RECORDED: it has strayed' : ''}`;
}

const at = Number(new URLSearchParams(location.search).get('at') || 0);
if (at) await go(at * 3600);
let last = performance.now(), owed = 0;
async function frame(now) {
  owed = Math.min(owed + (now - last) * speed * 60 / 1000, 12 * speed);
  last = now;
  if (playing && !busy && !back.over) {
    busy = true;
    while (owed >= 1) { owed--; if (!back.tick()) { await back.next(); break; } }
    busy = false;
    H.draw();
  } else owed = 0;
  say();
  H.realFrame(frame);
}
H.realFrame(frame);
