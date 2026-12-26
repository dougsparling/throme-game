// The numbers that float over the party and their enemies in an area: red,
// with a minus, for damage; a white 0 for a hit that something stopped (armour,
// a field, the ward, evasion, reflect, the barrier); green, with no sign, for
// health recovered. There is one to a target. Another hit adds to it and
// starts its time again, and so does more healing, but the two never mix:
// whichever comes in clears the other. Doug's brief (2026-12-25).
//
// Damage is added up exactly, in fractions, and rounded only to be shown, and
// never to 0: a 0 always means that nothing got through.
import { drawText, textWidth } from './font.js';
import { VIEW_H } from './view.js';
import { outOfSight } from './world.js';
import { tally } from './tally.js';

export const NUMBER_TICKS = 180; // how long one stays after the last thing to change it
const SLAIN_TICKS = 40;          // how long one flickers for once its target is dead, before it goes
const FLICKER = 3;               // ticks on, and ticks off, as it does
const FLOAT_TICKS = 24;          // how long it takes to float up from its target to over their head
const DROP = 24;                 // how far below its place over their head it starts, at most
const TOP = 28;                  // no nearer the top of the screen than this: the party's health is there
const COLOURS = { hurt: '#ff4a3a', heal: '#5aff7a', stopped: '#ffffff' };
const EDGE = '#16121f';

class Numbers {
  constructor() { this.clear(); }

  clear() { this.list = []; }

  // `target` has lost `amount` of its health: 0 if the hit was stopped.
  // The party's targets have a `character`; anything else is what they fight.
  hurt(target, amount) {
    tally[target.character ? 'taken' : 'dealt'] += amount;
    this.add(target, 'hurt', amount);
  }

  // `target` has got `amount` back. Nothing is shown if it had none to get back.
  heal(target, amount) { if (amount > 0) this.add(target, 'heal', amount); }

  add(target, kind, amount) {
    let n = this.of(target);
    if (!n || n.kind !== kind) {
      this.list = this.list.filter((o) => o.target !== target || o.slain);
      n = { target, who: target.character, kind, slain: false, amount: 0, age: 0, left: 0, x: 0, y: 0 };
      this.list.push(n);
      this.follow(n);
    }
    n.amount += amount;
    n.left = NUMBER_TICKS;
  }

  of(target) { return this.list.find((n) => n.target === target && !n.slain && this.current(n)); }

  // The party's number belongs to whoever was on screen, and goes when they do.
  // Unless they fell: then it flickers out where they were, whoever steps in.
  current(n) { return n.slain || n.who === n.target.character; }

  // Over its target's head. Not after one that has gone from sight (a scout,
  // Gan, FREE): it stays where they were, or it would give them away.
  follow(n) {
    const t = n.target;
    if (n.age > 0 && !n.who && outOfSight(t)) return;
    n.x = t.x + t.w / 2;
    // Clear of the sprite, which is taller than the body, and of a health bar.
    n.y = n.who ? t.top - 11 : t.y - 15;
    if (t.suppressedFor > 0) n.y -= 12; // over what Walter's ring says there
    n.foot = t.y + t.h;
  }

  // `held` is while the action is stopped for someone stepping in: only the
  // numbers of the dead go on.
  update(held = false) {
    for (const n of this.list) {
      if (held && !n.slain) continue;
      n.age++;
      n.left--;
      if (n.slain) continue;
      this.follow(n);
      if (n.who ? n.target.dead : n.target.hp <= 0) { n.slain = true; n.left = SLAIN_TICKS; }
    }
    this.list = this.list.filter((n) => n.left > 0 && this.current(n));
  }

  // How far below its place over its target's head it is drawn: it appears
  // on them and floats straight up into place, slowing as it gets there.
  below(n) {
    const left = 1 - Math.min(1, n.age / FLOAT_TICKS);
    return Math.min(DROP, n.foot - n.y - 8) * left ** 2; // a line of text: no lower than their feet
  }

  text(n) {
    const whole = n.amount > 0 ? Math.max(1, Math.round(n.amount)) : 0;
    return n.kind === 'hurt' && whole ? `-${whole}` : String(whole);
  }

  colour(n) { return COLOURS[n.amount > 0 ? n.kind : 'stopped']; }

  // `hide` is a target whose number is not to be drawn just now.
  draw(ctx, camX, camY, hide = null) {
    for (const n of this.list) {
      if (!this.current(n)) continue;
      if (n.slain) {
        if (Math.floor(n.left / FLICKER) % 2) continue;
      } else if (n.target === hide) continue;
      // Damage to the party blinks with them while they are safe after it.
      else if (n.kind === 'hurt' && n.target.blinking) continue;
      const text = this.text(n);
      const x = Math.round(n.x - textWidth(text) / 2) - camX;
      let y = Math.round(n.y) - camY;
      if (n.foot - camY > 0 && n.foot - camY < VIEW_H + 40) y = Math.max(TOP, y);
      y += Math.round(this.below(n));
      for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) drawText(ctx, text, x + ox, y + oy, EDGE);
      drawText(ctx, text, x, y, this.colour(n));
    }
  }
}

export const numbers = new Numbers();
