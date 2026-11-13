import { drawText, textWidth } from './font.js';
import { SWAP } from './text.js';

// The character swap menu: a paused four-square of portraits, one for each
// member of the party (up to four; a smaller party leaves empty squares).
// Whoever dies leaves the party, so only the living are shown. When someone
// dies the same menu comes up `forced`: it cannot be dismissed without
// picking a survivor.
// Portraits are the head-and-shoulders of each character's idle frame, drawn
// at 3x, so they need no art of their own.

const CELL_W = 60, CELL_H = 62, GAP = 4, PAD = 6, HEADER = 11;
const PANEL_W = PAD * 2 + CELL_W * 2 + GAP;
const PANEL_H = PAD * 2 + HEADER + CELL_H * 2 + GAP;
const PORTRAIT_SRC_W = 16, PORTRAIT_SRC_H = 14, PORTRAIT_SCALE = 3;

export class SwapMenu {
  // `party` returns the party as it stands: an array of up to four characters.
  constructor(party) {
    this.party = party;
    this.forced = false;
    this.open = false;
    this.cursor = 0;
    this.tick = 0;
  }

  get characters() { return this.party(); }

  // `current` is who is on screen; the cursor starts on them if they are in the party.
  show(current, forced = false) {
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

  draw(ctx, viewW, viewH, sprites, current) {
    ctx.fillStyle = 'rgba(0, 4, 2, 0.72)';
    ctx.fillRect(0, 0, viewW, viewH);

    const px = Math.floor((viewW - PANEL_W) / 2), py = Math.floor((viewH - PANEL_H) / 2);
    ctx.fillStyle = '#2a4a3c';
    ctx.fillRect(px - 1, py - 1, PANEL_W + 2, PANEL_H + 2);
    ctx.fillStyle = '#07100d';
    ctx.fillRect(px, py, PANEL_W, PANEL_H);
    const title = this.forced ? SWAP.fallen(current.name) : SWAP.title;
    drawText(ctx, title, px + Math.floor((PANEL_W - textWidth(title)) / 2), py + PAD, this.forced ? '#ff8a6a' : '#7ab890');

    for (let i = 0; i < 4; i++) {
      const c = this.characters[i];
      const cx = px + PAD + (i % 2) * (CELL_W + GAP);
      const cy = py + PAD + HEADER + Math.floor(i / 2) * (CELL_H + GAP);
      const selected = i === this.cursor;
      const isCurrent = c === current && !this.forced;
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
      const ox = cx + Math.floor((CELL_W - pw) / 2), oy = cy + 5;
      ctx.globalAlpha = selected ? 1 : 0.6;
      ctx.drawImage(sprites[c.id], 0, 0, PORTRAIT_SRC_W, PORTRAIT_SRC_H, ox, oy, pw, ph);
      ctx.globalAlpha = 1;

      const label = c.name;
      const lx = cx + Math.floor((CELL_W - textWidth(label)) / 2), ly = cy + CELL_H - 10;
      drawText(ctx, label, lx, ly, selected ? '#d8ffe0' : '#5a8a70');
      if (isCurrent) {
        // Mark who is on screen now with a bar under the name.
        ctx.fillStyle = '#ffd866';
        ctx.fillRect(lx, ly + 7, textWidth(label), 1);
      }
    }
  }
}
