// The screen for saving and loading: a row for each saved game, with where
// the party is, how long the game has been played, everyone who has joined
// lined up, and how much crystal there is. main.js opens it from the title
// screen and from the map's menu, and says what choosing a row does. Doug's
// brief (2026-12-29), after the old Final Fantasys.

import { CHARACTERS } from './characters.js';
import { CROUCH, WALK } from './player.js';
import { POWERS } from './crystal.js';
import { drawText, drawCentred, textWidth } from './font.js';
import { drawCrystal } from './world.js';
import { SAVES } from './text.js';
import { VIEW_W, VIEW_H } from './view.js';

const ROW_X = 8, ROW_W = VIEW_W - ROW_X * 2, ROW_H = 47, ROW_GAP = 3, TOP = 18;
const FRAME_W = 16, FRAME_H = 32;
const FALL_W = 40, FALL_DOWN = 2;       // the frame of NAME_fall.png that is lying on the ground
const STAND_STEP = 18, FALL_STEP = 24;  // how far along the next one is. The fallen are wider than that, and overlap
const WALK_TICKS = 8, SHUFFLE_TICKS = 16; // each frame of walking on the spot, and of shuffling along in a crouch
const GROUP_GAP = 8;                    // between those who are out and those waiting at the hub

// 'up', 'hurt' (half their health or less) or 'fallen', from what is in a save.
function stance(data, c) {
  if (data.fallen.includes(c.id)) return 'fallen';
  const worn = data.crystal.equipped[c.id] || [];
  const most = c.baseMaxHealth + (worn.includes('vitality') ? POWERS.vitality.health : 0);
  return (data.health[c.id] ?? most) <= most / 2 ? 'hurt' : 'up';
}

// Everyone who has joined, left to right: the party (both of them, at
// Soltaris), and then whoever is waiting and whoever has fallen.
function lineUp(data) {
  const out = [...data.party, ...(data.squad ? data.squad.party : [])];
  const rest = CHARACTERS.map((c) => c.id).filter((id) => data.recruited.includes(id) && !out.includes(id));
  return [...out, ...rest].map((id) => ({ id, out: out.includes(id), stance: stance(data, CHARACTERS.find((c) => c.id === id)) }));
}

// Ticks played, as hours, minutes and seconds.
export function playTime(ticks) {
  const s = Math.floor(ticks / 60), two = (n) => String(n).padStart(2, '0');
  return `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
}

// The frame for someone who is not fallen. In the row that is chosen they walk
// on the spot, or shuffle if they are hurt; the shuffle's other frame is the
// last of the sheet.
function standingFrame(who, sheet, walking, tick) {
  if (who.stance === 'hurt') return walking && Math.floor(tick / SHUFFLE_TICKS) % 2 ? sheet.width / FRAME_W - 1 : CROUCH;
  return walking ? WALK[Math.floor(tick / WALK_TICKS) % WALK.length] : 0;
}

function drawLineUp(ctx, data, x, ground, { sprites, falls }, walking, tick) {
  const standing = [];
  let before = null;
  for (const who of lineUp(data)) {
    if (before && before.out && !who.out) x += GROUP_GAP;
    before = who;
    if (who.stance === 'fallen') {
      ctx.drawImage(falls[who.id], FALL_DOWN * FALL_W, 0, FALL_W, FRAME_H, x + (FALL_STEP - FALL_W) / 2, ground - FRAME_H, FALL_W, FRAME_H);
      x += FALL_STEP;
    } else {
      standing.push([who, x]);
      x += STAND_STEP;
    }
  }
  // In front of the fallen.
  for (const [who, at] of standing) {
    const sheet = sprites[who.id];
    ctx.drawImage(sheet, standingFrame(who, sheet, walking, tick) * FRAME_W, 0, FRAME_W, FRAME_H, at, ground - FRAME_H, FRAME_W, FRAME_H);
  }
}

// `rows` is { label, place, data } each, `data` null for an empty slot.
// `sheets` is { sprites, falls }, by character id. `hint` goes at the foot.
export function drawSaves(ctx, { title, rows, at, hint, alert }, sheets, tick) {
  ctx.fillStyle = '#020504';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawCentred(ctx, title, VIEW_W / 2, 7, '#7ab890');
  for (const [i, { label, place, data }] of rows.entries()) {
    const chosen = i === at, y = TOP + i * (ROW_H + ROW_GAP);
    ctx.fillStyle = chosen ? '#7ab890' : '#1c3028';
    ctx.fillRect(ROW_X - 1, y - 1, ROW_W + 2, ROW_H + 2);
    ctx.fillStyle = chosen ? '#0e1f19' : '#07100d';
    ctx.fillRect(ROW_X, y, ROW_W, ROW_H);
    drawText(ctx, label, ROW_X + 6, y + 5, chosen ? '#d8ffe0' : '#5a8a70');
    if (!data) { drawCentred(ctx, SAVES.empty, VIEW_W / 2, y + 21, '#3a5a4a'); continue; }
    const right = ROW_X + ROW_W - 6, time = playTime(data.played), held = String(data.vials);
    drawText(ctx, place, ROW_X + 40, y + 5, chosen ? '#d8ffe0' : '#8ab8a0');
    drawText(ctx, time, right - textWidth(time), y + 5, '#b8d8c8');
    drawText(ctx, held, right - textWidth(held), y + ROW_H - 10, '#d8e4f8');
    drawCrystal(ctx, right - textWidth(held) - 9, y + ROW_H - 10, tick);
    drawLineUp(ctx, data, ROW_X + 5, y + ROW_H - 3, sheets, chosen, tick);
  }
  drawCentred(ctx, hint, VIEW_W / 2, VIEW_H - 14, alert ? '#ff8a6a' : '#5a8a70');
}
