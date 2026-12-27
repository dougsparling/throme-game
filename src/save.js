// The saved game, kept in the browser's localStorage: the one the game keeps
// up to date by itself, and numbered slots, each a copy of it made on purpose.
//
// The game saves itself; there is no save command. main.js decides what goes
// in a save and when. This file only stores it.

const KEY = 'throme-save';
const SLOT_KEY = 'throme-slot-'; // then the slot's number
export const SAVE_SLOTS = 8;     // invented
const VERSION = 7; // bump when the shape of a save changes; older saves are then ignored

// The saved game, or null if there is none or it cannot be used.
export function loadGame() {
  return read(KEY);
}

function read(key) {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    return data && data.version === VERSION ? data : null;
  } catch {
    return null; // storage is unavailable, or what was in it is not a save
  }
}

export function saveGame(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ version: VERSION, ...data }));
  } catch {
    // Storage is full or blocked (private browsing). The game goes on unsaved.
  }
}

export function clearGame() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}

// ---- slots ----
// A slot holds a copy of the saved game as it was, so going back to one undoes
// whatever has been saved since, deaths included. The game goes on saving to
// its own place and never writes to a slot by itself. There is no screen for
// this yet: main.js has the calls (window.throme.slots).

const inRange = (slot) => Number.isInteger(slot) && slot >= 0 && slot < SAVE_SLOTS;

// Copy the saved game into a slot, over whatever was there. False if there
// is no saved game, no such slot, or no room to store it.
export function saveToSlot(slot) {
  const data = loadGame();
  if (!data || !inRange(slot)) return false;
  try {
    localStorage.setItem(SLOT_KEY + slot, JSON.stringify({ ...data, savedAt: Date.now() }));
    return true;
  } catch {
    return false;
  }
}

// Make a slot's game the saved game. False if there is nothing usable in it.
// The game in play is not touched: it has to be started again from the save.
export function takeFromSlot(slot) {
  const data = inRange(slot) && read(SLOT_KEY + slot);
  if (!data) return false;
  const { savedAt, ...game } = data;
  try {
    localStorage.setItem(KEY, JSON.stringify(game));
    return true;
  } catch {
    return false;
  }
}

export function clearSlot(slot) {
  try {
    localStorage.removeItem(SLOT_KEY + slot);
  } catch {
    // Nothing to clear.
  }
}

// What is in each slot, in order: null for an empty one, or enough to tell it
// by: when it was saved, the story beat, who is in the party, and how hard.
export function listSlots() {
  return Array.from({ length: SAVE_SLOTS }, (_, slot) => {
    const data = read(SLOT_KEY + slot);
    return data && { slot, savedAt: data.savedAt, beat: data.beat, party: data.party, difficulty: data.difficulty };
  });
}
