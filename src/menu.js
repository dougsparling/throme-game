import { drawText, textWidth } from './font.js';
import { SWAP } from './text.js';

// The character swap menu: a paused four-square of portraits, one for each
// member of the party (up to four; a smaller party leaves empty squares).
// Whoever dies leaves the party, so only the living are shown. When someone
// dies the same menu comes up `forced`: it cannot be dismissed without
// picking a survivor. The same goes for anyone the story keeps alive (Thomas,
// or whoever has his kit: main.js, `guarded`), who is only `down`: still in
// the party, but not to be picked until it is out of the area.
// Portraits are each character's face (main.js, `faces`), or, for anyone
// without one, the head-and-shoulders of their idle frame drawn at 3x. Under
// each, their health, in pips as on the HUD: two rows for anyone with more
// than PIP_ROW.

const CELL_W = 60, CELL_H = 66, GAP = 4, PAD = 6, HEADER = 11;
const PANEL_W = PAD * 2 + CELL_W * 2 + GAP;
const PANEL_H = PAD * 2 + HEADER + CELL_H * 2 + GAP;
const PORTRAIT_SRC_W = 16, PORTRAIT_SRC_H = 14, PORTRAIT_SCALE = 3;
const PIP_W = 2, PIP_H = 2, PIP_ROW = 16; // a pip and the gap after it is PIP_W + 1

export class SwapMenu {
  // `party` returns those of the party who can be on screen: an array of up to four characters.
  constructor(party) {
    this.party = party;
    this.forced = false;
    this.down = null; // who has just been put out of it without dying (`guarded`)
    this.open = false;
    this.cursor = 0;
    this.tick = 0;
  }

  get characters() { return this.party(); }

  // `current` is who is on screen; the cursor starts on them if they are in the party.
  show(current, forced = false, down = false) {
    this.down = down ? current : null;
    this.open = true;
    this.forced = forced;
    this.cursor = Math.max(0, this.characters.indexOf(current));
    this.tick = 0;
  }

  // Returns the chosen character when the player confirms, otherwise null.
  update(pressed) {
    this.tick++;
    const col = this.cursor % 2, row = Math.floor(this.cursor / 2);
    let target = this.cursor;
    if (pressed.left || pressed.right) target = row * 2 + (1 - col);
    if (pressed.up || pressed.down) target = (1 - row) * 2 + col;
    // An empty square cannot be chosen.
    if (target !== this.cursor && target < this.characters.length) this.cursor = target;
    // The primary button (or start) picks; the secondary (or Escape) closes it.
    if (pressed.menu || pressed.attack) { this.open = false; return this.characters[this.cursor]; }
    if (!this.forced && (pressed.cancel || pressed.jump)) { this.open = false; return null; }
    return null;
  }

  // `healthOf(c)` is how much health `c` has left.
  draw(ctx, viewW, viewH, sprites, current, healthOf, faces = {}) {
    ctx.fillStyle = 'rgba(0, 4, 2, 0.72)';
    ctx.fillRect(0, 0, viewW, viewH);

    const px = Math.floor((viewW - PANEL_W) / 2), py = Math.floor((viewH - PANEL_H) / 2);
    ctx.fillStyle = '#2a4a3c';
    ctx.fillRect(px - 1, py - 1, PANEL_W + 2, PANEL_H + 2);
    ctx.fillStyle = '#07100d';
    ctx.fillRect(px, py, PANEL_W, PANEL_H);
    const title = this.down ? SWAP.down(current.name) : this.forced ? SWAP.fallen(current.name) : SWAP.title;
    drawText(ctx, title, px + Math.floor((PANEL_W - textWidth(title)) / 2), py + PAD, this.forced ? '#ff8a6a' : '#7ab890');

    for (let i = 0; i < 4; i++) {
      const c = this.characters[i];
      const cx = px + PAD + (i % 2) * (CELL_W + GAP);
      const cy = py + PAD + HEADER + Math.floor(i / 2) * (CELL_H + GAP);
      const selected = i === this.cursor;
      if (!c) {
        ctx.fillStyle = '#0a1210';
        ctx.fillRect(cx, cy, CELL_W, CELL_H);
        continue;
      }

      const blinkOn = Math.floor(this.tick / 12) % 2 === 0;
      ctx.fillStyle = selected ? (blinkOn ? '#d8ffe0' : '#6ad088') : '#1c3028';
      ctx.fillRect(cx, cy, CELL_W, CELL_H);
      ctx.fillStyle = selected ? '#12261e' : '#0b1814';
      ctx.fillRect(cx + 1, cy + 1, CELL_W - 2, CELL_H - 2);

      const pw = PORTRAIT_SRC_W * PORTRAIT_SCALE, ph = PORTRAIT_SRC_H * PORTRAIT_SCALE;
      const ox = cx + Math.floor((CELL_W - pw) / 2), oy = cy + 4;
      ctx.globalAlpha = selected ? 1 : 0.6;
      if (faces[c.id]) ctx.drawImage(faces[c.id], ox, oy);
      else ctx.drawImage(sprites[c.id], 0, 0, PORTRAIT_SRC_W, PORTRAIT_SRC_H, ox, oy, pw, ph);
      ctx.globalAlpha = 1;

      // Their health: full pips red, lost ones dark.
      const hp = healthOf(c), rows = c.maxHealth > PIP_ROW ? 2 : 1, perRow = Math.ceil(c.maxHealth / rows);
      const bx = cx + Math.floor((CELL_W - (perRow * (PIP_W + 1) - 1)) / 2), by = cy + (rows === 2 ? 49 : 50); // between the portrait (to cy + 46) and the name (from cy + 58)
      for (let p = 0; p < c.maxHealth; p++) {
        ctx.fillStyle = p < hp ? (selected ? '#ff5a3c' : '#b8442e') : '#2a2030';
        ctx.fillRect(bx + (p % perRow) * (PIP_W + 1), by + Math.floor(p / perRow) * (PIP_H + 1), PIP_W, PIP_H);
      }

      const label = c.name;
      const lx = cx + Math.floor((CELL_W - textWidth(label)) / 2), ly = cy + CELL_H - 8;
      drawText(ctx, label, lx, ly, selected ? '#d8ffe0' : '#5a8a70');
    }
  }
}
