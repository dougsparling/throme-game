// Dev tools: a panel for testing, not part of the game. The backquote key
// (`) opens and closes it; Escape closes it too. The game waits while it is
// up. It is plain HTML over the page, not drawn on the canvas, and its
// labels are here and not in text.js because no player is meant to see them.
//
// What the buttons do is in main.js, under "dev tools"; this file is only
// the panel. `hooks`:
//   beats       the story track (story.js, BEATS)
//   jumpTo(i)   start beat `i`, with the world as it would be by then
//   fillRoster  everyone joins, and the party is filled to four
//   healAll     everyone who fell is raised, and everyone is at full health
//   status()    { beat, world, mode, roster: [{ id, name, worn, state, health, maxHealth }] }
//   ending(i)   play the ending's cutscene from part `i` (0 to 2)
//   giveCrystal one of each kind of crystal that is worn, to hand out at a hub
//   dressAll    everyone living wears a random mix of worn crystal
//   giveMedical five biomedical, two reanimation and three unidentified
//   toggle(id)  a name on the roster clicked: joins, into the party, or out of it
//   shuffle     a random party of up to four from everyone who will go out
//   toHub       the party is put straight back at its world's hub
//   difficulty  switch to the next difficulty (difficulty.js), and save; status() has `difficulty`
//   orionBoost  the Orion's salvaged grav unit in or out, and save; status() has `orionBoost`

import { usbPadPanel } from './usbpad.js';

const TOGGLE_KEY = 'Backquote';

const CSS = `
  #dev { position: fixed; top: 12px; right: 12px; width: 300px; max-height: calc(100vh - 24px); overflow: auto;
    box-sizing: border-box; padding: 12px; background: #12141f; border: 1px solid #3a4060; border-radius: 6px;
    color: #c8cce0; font: 12px/1.5 ui-monospace, Menlo, monospace; cursor: default; }
  #dev[hidden] { display: none; }
  #dev h1 { margin: 0 0 2px; font-size: 12px; color: #fff; }
  #dev h2 { margin: 12px 0 4px; font-size: 11px; font-weight: normal; color: #8a8fb0; text-transform: uppercase; letter-spacing: 0.05em; }
  #dev p { margin: 0; color: #8a8fb0; }
  #dev button { display: block; width: 100%; margin: 2px 0; padding: 4px 8px; text-align: left; font: inherit;
    color: #c8cce0; background: #1c2032; border: 1px solid #3a4060; border-radius: 4px; cursor: pointer; }
  #dev button:hover { background: #2a3050; color: #fff; }
  #dev button.current { border-color: #7ab890; color: #a6e8b8; }
  #dev button small { color: #8a8fb0; }
  #dev table { width: 100%; border-collapse: collapse; }
  #dev td { padding: 0 8px 0 0; }
  #dev td.fallen { color: #e07a7a; }
  #dev td.party { color: #a6e8b8; }
  #dev td.off { color: #5a6080; }
  #dev tr { cursor: pointer; }
  #dev tr:hover td { text-decoration: underline; }
  #dev td.worn { color: #8ab4e8; padding-left: 12px; font-size: 11px; }
`;

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

// Where a beat sends the party, for its button.
const objective = (beat) => beat.at ? `to ${beat.at}` : 'the end so far';

export class DevTools {
  constructor(hooks) {
    this.hooks = hooks;
    this.open = false;

    if (!document.getElementById('dev-style')) document.head.append(el('style', { id: 'dev-style', textContent: CSS }));
    this.status = el('p');
    this.difficulty = el('button');
    this.difficulty.addEventListener('click', () => { hooks.difficulty(); this.refresh(); });
    this.orion = el('button');
    this.orion.addEventListener('click', () => { hooks.orionBoost(); this.refresh(); });
    this.roster = el('table');
    this.beatButtons = hooks.beats.map((beat, i) => {
      const where = beat.startsIn ? `starts in ${beat.startsIn}, ` : '';
      const button = el('button', {}, `${i}  ${beat.id} `, el('small', {}, `(${where}${objective(beat)})`));
      // A jump hands over to the beat's pages, so the panel gets out of the way.
      button.addEventListener('click', () => { hooks.jumpTo(i); this.toggle(false); });
      return button;
    });
    const act = (label, run) => {
      const button = el('button', {}, label);
      button.addEventListener('click', () => { run(); this.refresh(); });
      return button;
    };
    // The ending plays on the canvas, so the panel gets out of the way.
    const ending = (label, part) => {
      const button = el('button', {}, label);
      button.addEventListener('click', () => { hooks.ending(part); this.toggle(false); });
      return button;
    };
    this.panel = el('div', { id: 'dev', hidden: true },
      el('h1', {}, 'Dev tools'),
      this.status,
      el('h2', {}, 'Difficulty'),
      this.difficulty,
      el('h2', {}, 'Orion'),
      this.orion,
      el('h2', {}, 'Jump to a beat'),
      ...this.beatButtons,
      el('h2', {}, 'Party'),
      act('Everyone joins, fill the party', hooks.fillRoster),
      act('Raise and fully heal everyone', hooks.healAll),
      act('Random party of four', hooks.shuffle),
      act('Back to the hub (closes the panel)', () => { hooks.toHub(); this.toggle(false); }),
      el('p', {}, 'Click a name: joins, into the party, out of it.'),
      this.roster,
      el('h2', {}, 'Crystal'),
      act('One of each crystal to wear', hooks.giveCrystal),
      act('Dress everyone in a random mix', hooks.dressAll),
      act('+5 biomedical, +2 reanimation, +3 unknown', hooks.giveMedical),
      el('h2', {}, 'Ending'),
      ending('Play the ending', 0),
      ending('From part 2: the map', 1),
      ending('From part 3: the hilltop', 2),
      el('p', {}, 'It cannot be skipped: use these to get to a part. Attack leaves once THE END is up.'),
      ...usbPadPanel(),
      el('h2', {}, ''),
      el('p', {}, '` or Esc closes. The game is paused.'),
    );
    document.body.append(this.panel);

    this.onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (e.code === TOGGLE_KEY) { e.preventDefault(); this.toggle(); }
      else if (e.code === 'Escape' && this.open) this.toggle(false);
    };
    window.addEventListener('keydown', this.onKey);
  }

  // Gone, for a new game started in place after a game over (main.js).
  dispose() {
    window.removeEventListener('keydown', this.onKey);
    this.panel.remove();
  }

  toggle(open = !this.open) {
    this.open = open;
    this.panel.hidden = !open;
    if (open) this.refresh();
    else document.activeElement?.blur(); // so Space and Enter go to the game, not to the last button clicked
  }

  refresh() {
    const s = this.hooks.status();
    this.status.textContent = `beat ${s.beat} (${this.hooks.beats[s.beat].id}), ${s.world}, mode ${s.mode}`;
    this.difficulty.textContent = `${s.difficulty} (click to switch)`;
    this.orion.textContent = `Grav unit (faster): ${s.orionBoost ? 'on' : 'off'} (click to switch)`;
    this.orion.classList.toggle('current', s.orionBoost);
    this.beatButtons.forEach((b, i) => b.classList.toggle('current', i === s.beat));
    this.roster.replaceChildren(...s.roster.map((c) => {
      const cls = c.state === 'fallen' ? 'fallen' : c.state === 'party' ? 'party' : c.state === 'not joined' ? 'off' : '';
      const row = el('tr', { title: 'Click: joins, into the party, out of it' },
        el('td', { className: cls }, c.name),
        el('td', { className: cls }, c.state),
        el('td', { className: cls }, c.state === 'not joined' ? '' : `${c.health}/${c.maxHealth}`));
      row.addEventListener('click', () => { this.hooks.toggle(c.id); this.refresh(); });
      if (!c.worn) return [row];
      return [row, el('tr', {}, el('td', { className: 'worn', colSpan: 3 }, c.worn))];
    }).flat());
  }
}
