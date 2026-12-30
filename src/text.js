// Every piece of text the game shows. The words are in text.json, and
// nothing on screen is written anywhere else: change them there, with the
// editor or the commands in tools/text/text.mjs (README.md, "The text").
// What each line is for, and who wrote it, is in tools/text/notes.json.
//
// This file hands the words to the rest of the game under the names it uses:
// the top of text.json, name for name. Lines with something to fill in are
// functions (textfill.js, SLOTS). Only choices between lines are made here.

import words from './text.json' with { type: 'json' };
import { build, fill } from './textfill.js';
import { MARK } from './buttons.js';

export { KEY } from './textfill.js';

// On the canvas a button is a mark, drawn as whatever it is called at the time.
const all = build(words, MARK);

// The words on the page around the canvas, which the game's font does not draw: these name the keys.
export const { PAGE } = build(words);

export const {
  NAMES, PLACES, BOSSES,
  BEATS, FAREWELL, GENESIS, SOLTARIS_WORDS, DECK, SPLIT, LINE_PAGES, RESCUES, VILLAGE_VISIT, TERMINALS, HATCH, FREE, GARDEN_VIAL, ARRIVAL,
  COMMON, TITLE, HELP_BACK, CRYSTAL_KINDS, ENDING, GAME_OVER, STORY_PROMPT,
  AREA, SWAP, PAUSE, SAVES, MAP, VILLAGE, CAMP, THOMAS_LINES, ROSTER,
} = all;

export const FORGE = { ...all.FORGE, unspent: (count) => (count === 1 ? all.FORGE.unspentOne : all.FORGE.unspent(count)) };

// The help screen, opened with H (or from a menu). `by` is what the game
// is being played with, 'keyboard', 'touch' or 'pad': the controls and
// anything said about the mouse differ.
export function help(by) {
  const h = all.HELP, aimer = by === 'keyboard' ? h.aimer.mouse : h.aimer[by];
  return [...h.heading, ...h[by], ...h.buttons, ...(by === 'keyboard' ? h.keyboardOnly : []), ...h.rest]
    .map((line) => fill(line, { aimer }));
}
