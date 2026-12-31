// How hard the game is: chosen on the title screen before a new game
// starts (main.js, titleMenu), and saved with it. Doug's brief
// (2026-12-19); the numbers are invented.
//   damage   times what the party takes from a hit (player.js, damage). On
//            easy that is half, and a half point left over is carried to the
//            next hit, so two 1-point shots take 1.
//   crystal  times the chance of an enemy carrying a vial of crystal (the
//            Protomac, the nodules in the sandworm: world.js)
//   cache    vials more in every crystal cache, and in the cabinets on Soltaris
const DIFFICULTIES = {
  normal: { damage: 1, crystal: 1, cache: 0 },
  easy: { damage: 0.5, crystal: 1.6, cache: 1 },
};
export const DIFFICULTY_IDS = Object.keys(DIFFICULTIES);

// The one in play. Read it; change it with setDifficulty.
export const difficulty = { id: 'normal', ...DIFFICULTIES.normal };

export function setDifficulty(id) {
  Object.assign(difficulty, DIFFICULTIES[id] ? DIFFICULTIES[id] : DIFFICULTIES.normal, { id: DIFFICULTIES[id] ? id : 'normal' });
}
