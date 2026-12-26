// The saved game, kept in the browser's localStorage. One slot.
//
// The game saves itself; there is no save command. main.js decides what goes
// in a save and when. This file only stores it.

const KEY = 'throme-save';
const VERSION = 5; // bump when the shape of a save changes; older saves are then ignored

// The saved game, or null if there is none or it cannot be used.
export function loadGame() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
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
