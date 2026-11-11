import { drawText, textWidth } from './font.js';

// The character swap menu: a paused four-square of portraits. Characters who
// have died leave an empty square. When someone dies the same menu comes up
// `forced`: it cannot be dismissed without picking a survivor.
// Portraits are the head-and-shoulders of each character's idle frame, drawn
// at 3x, so they need no art of their own.

const CELL_W = 60, CELL_H = 62, GAP = 4, PAD = 6, HEADER = 11;
const PANEL_W = PAD * 2 + CELL_W * 2 + GAP;
const PANEL_H = PAD * 2 + HEADER + CELL_H * 2 + GAP;
const PORTRAIT_SRC_W = 16, PORTRAIT_SRC_H = 14, PORTRAIT_SCALE = 3;

export class SwapMenu {
  // `fallen` is the Set of characters who have died; the game adds to it.
  constructor(characters, fallen) {
    this.characters = characters;
    this.fallen = fallen;
    this.forced = false;
    this.open = false;
    this.cursor = 0;
    this.tick = 0;
  }

  show(currentIndex, forced = false) {
    this.open = true;
    this.forced = forced;
    this.cursor = currentIndex;
    if (this.fallen.has(this.characters[this.cursor])) this.step(1);
    this.tick = 0;
  }

  // Move the cursor to the next survivor in menu order, forward or back.
  step(by) {
    const n = this.characters.length;
    for (let i = 0; i < n; i++) {
      this.cursor = (this.cursor + by + n) % n;
      if (!this.fallen.has(this.characters[this.cursor])) return;
    }
  }

  // Returns the chosen character when the player confirms, otherwise null.
  update(pressed) {
    this.tick++;
    const col = this.cursor % 2, row = Math.floor(this.cursor / 2);
    let target = this.cursor;
    if (pressed.left || pressed.right) target = row * 2 + (1 - col);
    if (pressed.up || pressed.down) target = (1 - row) * 2 + col;
    if (target !== this.cursor) {
      // An empty square is skipped: go on to the next survivor instead.
      if (this.fallen.has(this.characters[target])) this.step(pressed.right || pressed.down ? 1 : -1);
      else this.cursor = target;
    }
    if (!this.forced && (pressed.cancel || pressed.attack)) { this.open = false; return null; }
    if (pressed.menu || pressed.jump) { this.open = false; return this.characters[this.cursor]; }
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
    const title = this.forced ? `${current.name} HAS FALLEN` : 'SWAP';
    drawText(ctx, title, px + Math.floor((PANEL_W - textWidth(title)) / 2), py + PAD, this.forced ? '#ff8a6a' : '#7ab890');

    for (const [i, c] of this.characters.entries()) {
      const cx = px + PAD + (i % 2) * (CELL_W + GAP);
      const cy = py + PAD + HEADER + Math.floor(i / 2) * (CELL_H + GAP);
      const selected = i === this.cursor;
      const isCurrent = c === current && !this.forced;
      if (this.fallen.has(c)) {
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
