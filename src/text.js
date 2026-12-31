// Every piece of text the game shows. The words are in text.json, and
// nothing on screen is written anywhere else: change them there, with the
// editor or the commands in tools/text/text.mjs (docs/code.md, "The text").
// What each line is for, and who wrote it, is in tools/text/notes.json.
//
// This file hands the words to the rest of the game under the names it uses:
// the top of text.json, name for name. Lines with something to fill in are
// functions (textfill.js, SLOTS). Only choices between lines are made here.

import words from './text.json' with { type: 'json' };
import { build, fill, KEY } from './textfill.js';
import { MARK, padNames } from './buttons.js';

// On the canvas a button is a mark, drawn as whatever it is called at the time.
const all = build(words, MARK);

// The words on the page around the canvas, which the game's font does not
// draw: these name the keys.
export const { PAGE } = build(words);

export const {
  NAMES, PLACES, BOSSES,
  BEATS, FAREWELL, GENESIS, SOLTARIS_WORDS, DECK, SPLIT, LINE_PAGES, RESCUES, VILLAGE_VISIT, TERMINALS, HATCH, FREE, GARDEN_VIAL, ARRIVAL,
  COMMON, TITLE, HELP_BACK, CRYSTAL_KINDS, ENDING, GAME_OVER, STORY_PROMPT,
  AREA, SWAP, PAUSE, SAVES, MAP, VILLAGE, CAMP, THOMAS_LINES, ROSTER,
} = all;

export const FORGE = { ...all.FORGE, unspent: (count) => (count === 1 ? all.FORGE.unspentOne : all.FORGE.unspent(count)) };

// The help screen, opened with H (or from a menu), as lines for main.js
// (renderHelp) to draw. How to get it back comes first, and after that only
// what is of use just then:
//   playedBy what the game is being played with: only the keyboard has a key for the help
//   devices  what there is to play with ('keyboard', 'touch', 'pad'), a list
//            of controls for each, with the buttons as that one calls them
//   padId    what the browser calls the pad, if there is one
//   who      ids of everyone who has joined
//   here     keys of HELP.here, for where the party is
export function help({ playedBy, devices, padId, who, here }) {
  const h = all.HELP;
  const section = (heading, lines) => (lines.length ? [h.headings[heading], ...lines] : []);
  return [
    playedBy === 'keyboard' ? h.again.keyboard : h.again.menu,
    ...devices.flatMap((d) => section(d, words.HELP[d].map((line) => fill(line, d === 'pad' ? padNames(padId) : KEY)))),
    ...section('here', here.map((key) => h.here[key])),
    ...section('characters', who.map((id) => h.characters[id])),
    ...section('rules', h.rules),
  ];
}
