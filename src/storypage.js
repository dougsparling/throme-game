// One page of story text as it is drawn on screen, for the game (main.js,
// renderStory) and for the text editor's previews (tools/text/).

import { VIEW_W, VIEW_H } from './view.js';
import { drawText, drawCentred, wrapText } from './font.js';

export const STORY_WRAP = 52;            // letters to a line of story text
const LINE_H = 9, DOTS_Y = 196;

const topOf = (speaking) => (speaking ? 62 : 40) + 26;

// How many lines fit over the dots, with someone's portrait on the page and without.
export const storyLines = (speaking) => Math.floor((DOTS_Y - 4 - topOf(speaking)) / LINE_H);

export const storyWrap = (text) => wrapText(text, STORY_WRAP);

// `portrait(x, y)` draws whoever is speaking, if anyone is. `letters` is how
// many have been typed out so far. It gives back how many are left over.
export function drawStoryPage(ctx, { title, portrait, lines, letters = Infinity, index, count }) {
  ctx.fillStyle = '#020504';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Someone speaking has their portrait over their name; otherwise a title.
  if (portrait) portrait(VIEW_W / 2 - 24, 12);
  const top = topOf(!!portrait);
  drawCentred(ctx, title, VIEW_W / 2, top - 26, '#7ab890');
  ctx.fillStyle = '#2a4a3c';
  ctx.fillRect(VIEW_W / 2 - 40, top - 16, 80, 1);

  let budget = letters;
  const left = Math.floor((VIEW_W - STORY_WRAP * 4) / 2);
  for (const [i, line] of lines.entries()) {
    if (budget <= 0) break;
    drawText(ctx, line.slice(0, budget), left, top + i * LINE_H, '#d8ffe0');
    budget -= line.length;
  }

  // Which page this is.
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = i === index ? '#d8ffe0' : '#2a4a3c';
    ctx.fillRect(VIEW_W / 2 - count * 3 + i * 6, DOTS_Y, 3, 3);
  }
  return budget;
}
