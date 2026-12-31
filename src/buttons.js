// What the buttons are called, which depends on what the game is being played
// with, and can change at any moment (someone picks up a pad). So the words
// do not hold the names: text.js puts a mark where each button goes, and the
// font (font.js) draws a mark as what that button is called just then.
//
// A mark is as many characters as the name it stands for, so that a line is
// as wide, and wraps the same, whichever name is in it. So every name for a
// button has to be the same length: one, but for menu, which has five.
import { KEY } from './textfill.js';

export const MARK = { attack: '\uE000', jump: '\uE001', ability: '\uE002', menu: '\uE003\uE004\uE005\uE006\uE007' };

// By where the button is: attack on the left, jump at the bottom, ability on
// the right. The shapes on a PlayStation pad are glyphs in font.js.
const PADS = {
  xbox: { attack: 'X', jump: 'A', ability: 'B', menu: 'START' },
  nintendo: { attack: 'Y', jump: 'B', ability: 'A', menu: 'START' },
  playstation: { attack: '□', jump: '×', ability: '○', menu: 'START' },
};

// Which of those a pad is, from what the browser calls it: a name, or the
// maker's number (054c is Sony, 057e Nintendo), or both. Most of the rest
// are lettered as an Xbox pad is.
function padKind(id) {
  if (/xbox|xinput/i.test(id)) return 'xbox';
  if (/054c|playstation|dualshock|dualsense|wireless controller/i.test(id)) return 'playstation';
  if (/057e|nintendo|joy-con|switch|pro controller/i.test(id)) return 'nintendo';
  return 'xbox';
}

const shown = new Map(); // from each character of a mark to the one drawn for it
function use(names) {
  for (const [button, mark] of Object.entries(MARK)) [...mark].forEach((ch, i) => shown.set(ch, names[button][i]));
}
use(KEY);

export const padNames = (id) => PADS[padKind(id)];
export const nameButtonsForPad = (id) => use(padNames(id));
export const nameButtonsForKeys = () => use(KEY);

// The character to draw for `ch`: itself, unless it is part of a mark.
export const drawnAs = (ch) => shown.get(ch) || ch;
