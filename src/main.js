import { TILE, T, AREAS, buildDeck, DECK_PANELS, buildAmbush, buildDroneAmbush, buildRaid, buildCampAmbush, buildCampBreakout, buildWorm, buildPassage, buildOffice, buildSpotted, buildOverride, buildCore } from './level.js';
import { VIEW_W, VIEW_H } from './view.js';
import { makeBackdrop, drawLevelBackdrop, drawLevelLight, drawDark } from './backdrop.js';
import { Player, MAGAZINES, SUPPRESSED_TICKS, CROUCH } from './player.js';
import { CHARACTERS, STARTING_PARTY } from './characters.js';
import { SwapMenu } from './menu.js';
import { World, drawCrystal, FINALE, CORE, drawShimmer } from './world.js';
import { Overworld, THROME, RAID_FLED_COOL } from './overworld.js';
import { MOLUNIS } from './molunis.js';
import { SOLTARIS, DOCKS, DOORS, opens, pullRelease, bearing } from './soltaris.js';
import { Voyage } from './voyage.js';
import { GateScene } from './gatescene.js';
import { CAMP_MAP, campPatrols, ALERT_SPEED, ALERT_MOST } from './camp.js';
import { Music } from './music.js';
import { sfx } from './sfx.js';
import { Story, BEATS, LINE_PAGES, RESCUES, TERMINALS } from './story.js';
import { loadGame, saveGame, clearGame, saveToSlot, takeFromSlot, clearSlot, listSlots } from './save.js';
import { drawSaves, playTime } from './savescreen.js';
import { DevTools } from './devtools.js';
import { Ending } from './ending.js';
import { numbers } from './numbers.js';
import { tally } from './tally.js';
import { difficulty, setDifficulty, DIFFICULTY_IDS } from './difficulty.js';
import { POWERS, POWER_IDS, RANDOM_POWER_IDS, POWER_CHANCE, STORY_CRYSTAL, SLOTS, isActive, canWear, putOn, worksOn, SECRETS } from './crystal.js';
import { input, touch, controls, initInput, tickInput, updateAim, letGoOfEverything, canFullscreen, toggleFullscreen } from './input.js';
import { drawText, drawCentred, wrapText, textWidth } from './font.js';
import { drawStoryPage, storyWrap } from './storypage.js';
import { drawLogo, LOGO_W } from './title.js';
import { COMMON, help, HELP_BACK, GAME_OVER, TITLE, STORY_PROMPT, AREA, MAP, VILLAGE, ROSTER, THOMAS_LINES, FORGE, PLACES, PAUSE, SAVES, CRYSTAL_KINDS, CAMP, BOSSES, VILLAGE_VISIT, DECK, SPLIT, GARDEN_VIAL, HATCH, FREE, GENESIS, FAREWELL, SOLTARIS_WORDS, ARRIVAL, ENDING } from './text.js';

// The canvas is VIEW_W by VIEW_H (view.js). With a keyboard it is scaled up
// by whole numbers in CSS. On a touch screen, and in full screen on anything,
// it fills the height of the page (or the width, if that runs out first),
// whole number or not. A phone's pixels are small enough that the uneven ones
// do not show, and its height is too scarce to leave any of it unused; in full
// screen Doug wants the picture right up to the edge (2026-12-25).
const STEP = 1000 / 60;

const canvas = document.getElementById('screen');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

// Full screen from the game's menu, or the browser's own.
const browserFull = window.matchMedia('(display-mode: fullscreen)');

function fitCanvas() {
  const full = !!document.fullscreenElement || browserFull.matches;
  document.body.classList.toggle('full', full);
  const fill = touch.used || full;
  // In a window, room is left under the canvas for the line of controls.
  const fit = Math.min(window.innerWidth / VIEW_W, (window.innerHeight - (fill ? 0 : 40)) / VIEW_H);
  const scale = fill ? fit : Math.max(1, Math.floor(fit));
  canvas.style.width = `${VIEW_W * scale}px`;
  canvas.style.height = `${VIEW_H * scale}px`;
}
window.addEventListener('resize', fitCanvas);
browserFull.addEventListener('change', fitCanvas);
fitCanvas();

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`failed to load ${src}`));
    img.src = src;
  });
}

const music = new Music();
initInput(canvas, { w: VIEW_W, h: VIEW_H }, {
  gesture: () => { music.unlock(); sfx.attach(music); },
  // M: both off if either is on, and both back on if both are off.
  mute: () => { const off = !(music.muted && sfx.muted); music.setMuted(off); sfx.setMuted(off); },
  layout: fitCanvas,
});

// ---- world ---------------------------------------------------------------

// A lit screen in Cisguard drops into static every so often, each in its
// own time.
const flickers = (tx, ty, tick) => ((tick >> 2) * 7 + tx * 13 + ty * 29) % 31 < 4;
// And a screen on the bridge of the Returners' ship changes what it shows, each in its own time.
const shifts = (tx, ty, tick) => (Math.floor(tick / 90) + tx * 5 + ty * 3) % 4 === 0;

function drawLayer(tiles, level, layer, camX, tick = 0, camY = 0) {
  const first = Math.floor(camX / TILE);
  const last = Math.min(level.width - 1, first + Math.ceil(VIEW_W / TILE));
  const top = Math.max(0, Math.floor(camY / TILE)), bottom = Math.min(level.height - 1, top + Math.ceil(VIEW_H / TILE));
  for (let ty = top; ty <= bottom; ty++) {
    for (let tx = Math.max(0, first); tx <= last; tx++) {
      let id = level.get(layer, tx, ty);
      if (id === T.EMPTY) continue;
      if (id === T.SCREEN_ON && flickers(tx, ty, tick)) id = T.SCREEN_STATIC;
      if (id === T.SHIP_DISPLAY && shifts(tx, ty, tick)) id = T.SHIP_DISPLAY_B;
      ctx.drawImage(tiles, (id - 1) * TILE, 0, TILE, TILE, tx * TILE - camX, ty * TILE - camY, TILE, TILE);
    }
  }
}

// Name and health of whoever is on screen. One pip per point of health.
function drawHud(player) {
  const c = player.character;
  drawText(ctx, c.name, 8, 8, '#d8ffe0');
  // The crystal they wear, after the name, one after the other. A ward is
  // dim while it recharges, an ability while it cannot be used, and a kind
  // that does nothing for them always.
  const worn = player.equipped[c.id] || [];
  let after = 8 + textWidth(c.name) + 6;
  for (const k of worn) {
    const name = CRYSTAL_KINDS[k].name;
    drawText(ctx, name, after, 8, player.nulled ? '#5a3a6a' : k === 'rage' && player.rage > 0 ? '#ff5a3c' : (k === 'ward' && !player.warded) || !worksOn(k, c.id) || (k === player.ability && !player.abilityReady) ? '#2a5a6a' : '#7ae8ff');
    // Struck through while Walter's anti-crystal has it switched off.
    if (player.nulled) { ctx.fillStyle = '#c07ae8'; ctx.fillRect(after - 1, 10, textWidth(name) + 1, 1); }
    after += textWidth(name) + 6;
  }
  for (let i = 0; i < c.maxHealth; i++) {
    ctx.fillStyle = i < player.hp ? '#ff5a3c' : '#2a2030';
    ctx.fillRect(8 + i * 4, 16, 3, 4);
  }
  const mag = MAGAZINES[c.attack];
  if (mag) {
    // Shots left, or a bar filling while they reload.
    const reload = player.reload[c.attack], size = player.capacity(c.attack);
    if (reload > 0) {
      ctx.fillStyle = '#2a2030';
      ctx.fillRect(8, 23, size * 3 - 1, 3);
      ctx.fillStyle = '#c8a040';
      ctx.fillRect(8, 23, Math.round((size * 3 - 1) * (1 - reload / mag.reload)), 3);
    } else {
      for (let i = 0; i < size; i++) {
        ctx.fillStyle = i < player.ammo[c.attack] ? '#ffd866' : '#2a2030';
        ctx.fillRect(8 + i * 3, 23, 2, 3);
      }
    }
  }
}

// ---- main loop -----------------------------------------------------------

const CLEAR_BANNER_TICKS = 110;  // how long "cleared" shows before the overworld
const AMBUSH_BANNER_TICKS = 80;
const RAGE_DIM = 0.5, RAGE_DIMS = 24, RAGE_CLEARS = 50; // how dark the rest after a rage is, and the ticks it takes to get so and to clear
const BIOMEDICAL_HEAL = 6;        // health one biomedical crystal restores
const REANIMATION_CHANCE = 0.12;  // of an unidentified vial turning out to be reanimation crystal
const FLASHFIRE_DAMAGE = 1;       // health everyone loses when a flashfire catches the Orion
const LOW_HEALTH_PART = 4;         // the warning sounds at a quarter of full health or less (never less than 1)
const LOW_HEALTH_EVERY = 90;      // ticks between its beeps
const NOTICE_TICKS = 150;         // how long a line like "patrol broken" stays up on the map
const SAVE_EVERY_TICKS = 60;      // on the map, while the Orion is at rest
const STORY_LETTERS_PER_TICK = 2;
const HELP_WRAP = 58;
const GAME_OVER_HOLD = 90;       // ticks before a key press restarts

// Each run of start() is a game from the title screen. The game over screen
// starts a new one in place, not by reloading the page: a reload takes away
// the browser's leave to play sound, and the title's music would wait for a
// key press. The old run's frame loop stops when it sees a newer one.
let generation = 0;

// With `carryOn` it goes straight on with the saved game, not to the title screen.
async function start(carryOn = false) {
  const run = ++generation;
  const [tiles, scrap, debris, cover, hunter, owTiles, orion, bike, ryman, woman, bear, insect, rat, squishy, moTiles, hauler, drone, dronePatrol, shambler, toaster, roller, robot, soldier, turret, buggy, buggyMap, gravbike, gravbikeMap, ship, redman, skiff, carrier, scout, gan, campTiles, walker, footPatrol, walterCall, blade, soTiles, seeker, creeper, sibling, builder, mender, fabricator, rigger, battery, heap, ...sheets] = await Promise.all([
    loadImage('assets/tiles_saigon.png'),
    loadImage('assets/scrap.png'),
    loadImage('assets/debris.png'),
    loadImage('assets/cover.png'),
    loadImage('assets/hunter.png'),
    loadImage('assets/tiles_overworld.png'),
    loadImage('assets/orion.png'),
    loadImage('assets/bike.png'),
    loadImage('assets/ryman.png'),
    loadImage('assets/woman.png'),
    loadImage('assets/bear.png'),
    loadImage('assets/insect.png'),
    loadImage('assets/rat.png'),
    loadImage('assets/squishy.png'),
    loadImage('assets/tiles_molunis.png'),
    loadImage('assets/hauler.png'),
    loadImage('assets/drone.png'),
    loadImage('assets/drone_patrol.png'),
    loadImage('assets/shambler.png'),
    loadImage('assets/toaster.png'),
    loadImage('assets/roller.png'),
    loadImage('assets/robot.png'),
    loadImage('assets/soldier.png'),
    loadImage('assets/turret.png'),
    loadImage('assets/buggy.png'),
    loadImage('assets/buggy_map.png'),
    loadImage('assets/gravbike.png'),
    loadImage('assets/gravbike_map.png'),
    loadImage('assets/ship.png'),
    loadImage('assets/redman.png'),
    loadImage('assets/skiff.png'),
    loadImage('assets/carrier.png'),
    loadImage('assets/scout.png'),
    loadImage('assets/gan.png'),
    loadImage('assets/tiles_camp.png'),
    loadImage('assets/walker.png'),
    loadImage('assets/foot_patrol.png'),
    loadImage('assets/walter_call.png'),
    loadImage('assets/blade.png'),
    loadImage('assets/tiles_soltaris.png'),
    loadImage('assets/seeker.png'),
    loadImage('assets/creeper.png'),
    loadImage('assets/sibling.png'),
    loadImage('assets/builder.png'),
    loadImage('assets/mender.png'),
    loadImage('assets/fabricator.png'),
    loadImage('assets/rigger.png'),
    loadImage('assets/battery.png'),
    loadImage('assets/heap.png'),
    ...CHARACTERS.map((c) => loadImage(c.sheet)),
  ]);
  const sprites = Object.fromEntries(CHARACTERS.map((c, i) => [c.id, sheets[i]]));
  // FREE is Malloc in negative: his own sheet, with everything below the
  // head turned from dark to pale (world.js, FREE).
  const free = document.createElement('canvas');
  free.width = sprites.malloc.width;
  free.height = sprites.malloc.height;
  {
    const c = free.getContext('2d');
    c.drawImage(sprites.malloc, 0, 0);
    const px = c.getImageData(0, 0, free.width, free.height), d = px.data;
    for (let i = 0; i < d.length; i += 4) {
      const x = (i / 4) % free.width, y = Math.floor(i / 4 / free.width), crouched = x >= 12 * 16; // his last two frames
      const light = (d[i] + d[i + 1] + d[i + 2]) / 3;
      if (!d[i + 3] || y < (crouched ? 16 : 11) || light < 16 || light > 130) continue; // the head, the outline and the hands stay
      const v = Math.min(235, 105 + light * 1.7);
      d[i] = v * 0.86; d[i + 1] = v; d[i + 2] = v * 0.92;
    }
    c.putImageData(px, 0, 0);
  }
  const portraits = { free, ryman, woman, red: redman, epsilon: scout, gan, thomas: sprites.thomas, alan: sprites.alan }; // sheets of people who are not playable, by story speaker or by who they are in a level
  // Their faces: a head-and-shoulders picture each, 48x42, rendered from the
  // same 3D figures as the sprites (art/3d/prompts/portraits.py), for the
  // swap menu and the story's pages. By character id or story speaker; the
  // man in red is `red` and the Epsilon a scout. Anyone without one is
  // drawn from their sheet's idle frame, enlarged, as before.
  const FACE_FILES = { red: 'redman', epsilon: 'scout' };
  const faces = Object.fromEntries(await Promise.all(
    [...CHARACTERS.map((c) => c.id), 'ryman', 'woman', 'red', 'epsilon', 'gan'].map((k) =>
      loadImage(`assets/portraits/${FACE_FILES[k] || k}.png`).then((img) => [k, img], () => [k, null])),
  ));

  // Each of them seen from overhead, walking: on the maps crossed on foot,
  // whoever the party has on screen is drawn as themselves (overworld.js,
  // drawWalker). Rendered from the same 3D figures (art/3d/prompts/top_all.py).
  // Anyone without one is the plain walker.
  const walkers = Object.fromEntries(await Promise.all(
    CHARACTERS.map((c) => loadImage(`assets/${c.id}_top.png`).then((img) => [c.id, img], () => [c.id, null])),
  ));

  // Each of them knocked down for good (player.js, drawFallen).
  const falls = Object.fromEntries(await Promise.all(CHARACTERS.map((c) => loadImage(`assets/${c.id}_fall.png`).then((img) => [c.id, img]))));

  // The game is in one of these modes:
  //   title      the title screen: continue, new game, options
  //   story      pages of text between beats of the story
  //   village    the hub: speak to Ryman
  //   level      side-scrolling through an area
  //   clear      the same, frozen, with the "cleared" banner up
  //   overworld  driving the Orion between cities
  //   gameover   everyone is dead
  //   ending     the ending's cutscene (ending.js)
  //   gate       the cutscene of the party going through the gate in Saigon (gatescene.js)
  //   liftoff    the ship leaving Throme, seen from its bridge (see "the lift-off")
  //   voyage     a cutscene on the way up to Soltaris, or away from it (voyage.js)
  //   split      splitting the party in two at Soltaris
  //   forge      choosing what the Forge makes
  //   choice     a question with a few answers (raid the encampment or wait)
  let mode = 'story';
  let modeTicks = 0;
  // Two worlds, each with its map. `overworld` is Throme, crossed in the
  // Orion; `molunis` is beyond the gate in Saigon, crossed in a hauler.
  // `map` is whichever the party is on.
  const overworld = new Overworld(THROME, { tiles: owTiles, vehicle: orion, heap, bike, skiff, ship, raider: gravbikeMap }); // the ship: the Returners landing at the ancient port, and their grav bikes
  const molunis = new Overworld(MOLUNIS, { tiles: moTiles, vehicle: hauler, bike: dronePatrol, raider: buggyMap, ship });
  // The Epsilon encampment is a map of its own as well, crossed on foot
  // (camp.js; see "the encampment"). It is not a world: the party goes
  // into it from Throme's map and comes out onto Throme's map.
  const campMap = new Overworld(CAMP_MAP, { tiles: campTiles, vehicle: walker, bike: footPatrol, walkers });
  // Soltaris (soltaris.js), the last place: reached in the Returners' ship
  // and crossed on foot, in two parties (see "the voyage"). The ship is
  // `docked` there once it has come in to its clamp.
  const soltaris = new Overworld(SOLTARIS, { tiles: soTiles, vehicle: walker, bike: footPatrol, ship, walkers });
  // On foot, the party is whoever is on screen: swapping in the menu changes who walks.
  campMap.lead = soltaris.lead = () => player.character.id;
  let docked = false;
  const voyage = new Voyage({ map: overworld, tiles: owTiles, ship });
  const gateScene = new GateScene({ sprites, blade, plate: scrap });
  let map = overworld;
  const GATE_BEAT = BEATS.findIndex((b) => b.opensGate);
  const story = new Story();
  let city = null;                // the city the party is in, or was last in
  let level, world;
  // The roster. Everyone who has joined is `recruited`, alive or dead, and
  // stays on the Village's books. Up to four of the living go out as the
  // `party`; the rest wait at the Village, where the party is chosen. The
  // dead stay recruited (and in `fallen`) until a reanimation crystal raises
  // them, and leave the party when they die.
  const byId = (id) => CHARACTERS.find((c) => c.id === id);
  const PARTY_SIZE = 4;
  const recruited = new Set(STARTING_PARTY.map(byId));
  let party = STARTING_PARTY.map(byId);
  const fallen = new Set();       // characters who have died
  tally.set();                    // a new game: nothing done yet
  const player = new Player(party[0], sprites, scrap, { x: 0, y: 0 });
  player.fallen = falls;
  const menu = new SwapMenu(() => standing());
  const living = () => [...recruited].filter((c) => !fallen.has(c));
  // During a raid on Molunis a second party can be out as well, in a second
  // hauler (see "the second party"). This is whichever of the two the
  // player is not with: { party, character, tile, dir }. There is one
  // at Soltaris too.
  let otherSquad = null;
  let kitHolder = null; // whoever carries the field crystal kit, once the party has split at Soltaris (see "splitting the party")
  const benched = () => living().filter((c) => !party.includes(c) && !(otherSquad && otherSquad.party.includes(c)));

  // Thomas. Ryman sends him through the gate to look after the party (the
  // beat's `assigns`), and joins it if there is room, like anyone. Once it
  // has found the Forge (the beat's `thomasWaits`) he keeps to the
  // concourse: identifying crystal, healing and raising the fallen there, as
  // Ryman does at the Village. He will not go out again until the ships land in the raid,
  // when he goes with the second party; from then on he is like anyone
  // else. Both follow from the story, so nothing about him is saved.
  // Invented (Doug's design, 2026-11-14; going along as far as the Forge, 2026-12-23).
  const THOMAS = byId('thomas');
  const BEACON_BEAT = BEATS.findIndex((b) => b.id === 'beacon');
  // At the abandoned Village, after the time skip, he stays behind again: to
  // run the hub and see what can be salvaged. From the moment the pages of
  // that beat are read he will not go out, even if nobody else is alive to:
  // a party lost with only him left is the end of the game.
  const STAYS_BEAT = BEATS.findIndex((b) => b.thomasStays);
  // Until he goes aboard the ship at the port with everyone else (the beat's `boards`).
  const ABOARD_BEAT = BEATS.findIndex((b) => b.boards);
  // Or until he comes to them: he has turned up at the port (see "Thomas to the port").
  let helpCame = false;
  const thomasSalvaging = () => !helpCame && (story.index > STAYS_BEAT || (story.index === STAYS_BEAT && pagesRead))
    && !(story.index > ABOARD_BEAT || (story.index === ABOARD_BEAT && pagesRead));
  const WAITS_BEAT = BEATS.findIndex((b) => b.thomasWaits);
  const thomasWilling = () => !thomasSalvaging() && (story.index < WAITS_BEAT || (story.index === WAITS_BEAT && !pagesRead) || story.index > BEACON_BEAT || (story.index === BEACON_BEAT && defending() && !!molunis.raid));
  const refuses = (c) => c === THOMAS && !thomasWilling();
  // Too much hangs on him to lose him to chance: the anti-crystal, and the
  // abandoned Village. So from when Ryman sends him until he comes aboard
  // the ship he cannot be killed. What would have killed him leaves him
  // with one health and out of it until the party is out of the area
  // (`downed`), and someone else takes over. With nobody else in the
  // party still up it is lost, as any is, with him back at the hub, and if
  // nobody else is left alive at all the game is over (characterDied,
  // partyLost). So nothing before the ship allows for his having
  // fallen. Doug's brief (2026-12-23), in place of raising him at the Forge.
  const thomasGuarded = () => recruited.has(THOMAS) && !(story.index > ABOARD_BEAT || (story.index === ABOARD_BEAT && pagesRead));
  // The same goes for whoever leads each of the two parties at Soltaris,
  // Thomas and whoever carries the field crystal kit, until the parties are
  // together again: they are the only ones who can heal it, and without them
  // nobody in it could be mended (Doug, 2026-12-24).
  const guarded = (c) => (c === THOMAS && thomasGuarded()) || (map === soltaris && !!otherSquad && (c === THOMAS || c === kitHolder));
  const downed = new Set(); // until the party is back on a map or at a hub (setMode)
  const standing = () => party.filter((c) => !downed.has(c)); // who in the party can be on screen
  // A dev jump made with him fallen: he is up again, with one health.
  function mendThomas() {
    if (!fallen.has(THOMAS) || !thomasGuarded()) return;
    fallen.delete(THOMAS);
    player.health[THOMAS.id] = 1;
  }
  // He leaves the party to stay at the hub, and the first of the others
  // waiting takes his place, so that the party is not one short without
  // anybody having said so (Doug, 2026-12-26). Any other room in it is the
  // player's to fill. Returns whoever that is, if there is anyone. If there
  // is not, and he is all of the party, he stays in it. (A dev jump does not
  // `fill` his place unless it has to: it fills the party itself, after.)
  function thomasLeavesParty(fill = true) {
    if (!party.includes(THOMAS) || fallen.has(THOMAS)) return null;
    const next = (fill || party.length === 1) && benched()[0] || null;
    if (!next && party.length === 1) return null;
    party = party.flatMap((c) => (c !== THOMAS ? [c] : next ? [next] : []));
    if (!party.includes(player.character)) player.setCharacter(next || party[0]);
    return next;
  }
  const thomasOut = () => !!otherSquad && otherSquad.party.includes(THOMAS);
  const thomasHere = () => recruited.has(THOMAS) && !fallen.has(THOMAS) && !thomasOut();
  // Why Thomas cannot see to crystal at the concourse, if he cannot.
  const thomasAway = () => fallen.has(THOMAS) ? VILLAGE.thomasFallen : thomasOut() ? VILLAGE.thomasOut : '';
  let thomasLine = 0; // which of his lines comes next, so they take turns
  const nextLine = (lines) => lines[thomasLine++ % lines.length];
  // Someone a beat assigns to the party, on the roster. As its pages end
  // they join the party too, if it has room; a dev jump only does this.
  const assign = (c) => {
    if (recruited.has(c)) return; // and what they came with came then
    recruited.add(c);
    bringCrystal(c);
  };

  // Who in the party has fallen since it last set out from a hub, last to
  // fall last. Someone rescued on the way takes the place of the last of
  // them, and the body goes back to the hub (see `world.rescued` in
  // update): they would have had room anyway, but this way it is said.
  // Doug's brief (2026-11-17), to make long stretches less punishing.
  let fellOnTheWay = [];

  // Someone joins: into the party if there is room, otherwise to wait at the
  // Village. Returns true if they went into the party.
  function recruit(c) {
    assign(c);
    if (party.includes(c)) return true;
    if (party.length < PARTY_SIZE && !fallen.has(c)) { party.push(c); return true; }
    return false;
  }
  const backdrop = makeBackdrop();
  let tick = 0;
  let cameraX = 0;
  let cameraY = 0; // only the tower scrolls up and down: every other area is one screen high

  // The camera sits a little ahead of whoever is on screen, and leans toward
  // the aim: CAMERA_LEAN of the aim's distance from the middle of the
  // screen, so with the mouse at an edge there is that much more to see (and
  // aim at) on that side. It goes by where the aim is on the screen, not in
  // the level, so the lean does not feed itself.
  const CAMERA_LEAN = 0.5;
  const cameraTarget = () => {
    const at = input.aimScreen;
    const lean = at ? (Math.max(0, Math.min(VIEW_W, at.x)) - VIEW_W / 2) * CAMERA_LEAN : 0;
    return Math.max(0, Math.min(level.pixelWidth - VIEW_W, player.x + player.w / 2 - VIEW_W / 2 + player.facing * 16 + lean));
  };
  // Up and down the same way, a little above whoever is on screen, so there
  // is more to see of the way up than of the way back down. In the tower it
  // goes by the floor they are on (level.floorOf), framed as if they were
  // standing on it, so a jump or the climb up a flight does not move it:
  // it rises a storey once they are standing on the next floor (Doug,
  // 2026-12-20: the camera bobbed with every jump).
  const cameraTargetY = () => {
    const feet = level.floorOf ? level.floorSurface(level.floorOf(player.y + player.h)) : player.y + player.h;
    return Math.max(0, Math.min(level.pixelHeight - VIEW_H, feet - player.h / 2 - VIEW_H / 2 - 24));
  };
  const view = () => ({ x: cameraX, y: cameraY, w: VIEW_W, h: VIEW_H }); // what of the level is on screen

  // Each mode has its theme. Off the levels it is the world's: Throme's
  // overworld theme (after the time skip, the burning map's), or Molunis's. A level plays its own `music` if it has
  // one, otherwise the area theme, which plays on through the "cleared"
  // banner. The game over screen is silent.
  const TITLE_FADE_IN = 6; // seconds
  const themeFor = (m) => {
    if (m === 'gameover') return null;
    if (m === 'title') return 'title';
    if (m === 'ending') return 'ending';
    if (m === 'voyage') return voyage.music;
    if (m === 'level' || m === 'clear') return level.music || 'area';
    // On the way to Soltaris, the crystal theme; from the ship coming in to dock, Soltaris's own.
    if (map === soltaris) return docked || (soltaris.scene && soltaris.scene.kind === 'dock') ? 'soltaris' : 'title';
    return map === molunis ? 'molunis' : overworld.burning ? 'burning' : 'overworld';
  };
  const setMode = (next) => {
    if (mode === 'story' && next === 'level') player.refresh(); // back to an area from a scene in it
    mode = next;
    if (next === 'overworld' || next === 'village' || next === 'title') downed.clear();
    modeTicks = 0;
    // The crystal theme comes in slowly as Throme falls away behind the ship (see "the voyage").
    music.play(themeFor(next), next === 'voyage' && voyage.kind === 'surface' ? { fadeIn: TITLE_FADE_IN } : undefined);
    if (next === 'overworld') save();
  };

  // ---- fades ----
  // Going between the map and an area, the screen fades to black and back.
  // Nothing moves and no input is taken while it does, and whatever was held
  // going in is let go: a key held across the change does nothing on the
  // other side until it is pressed again.
  const FADE_TICKS = 14;  // each way
  const FADE_STEPS = 4;   // the darkness goes in steps, not smoothly
  let fade = null;        // { phase: 'out' | 'in', ticks, then }

  // The low health warning, in an area: two beeps on the tick whoever is on
  // screen gets down to a quarter of their health, and again every second
  // and a half until they are healed, swapped out or dead.
  let lowTicks = 0;       // ticks the character on screen has been that low
  let lowWho = null;
  function warnLowHealth() {
    const c = player.character;
    const low = !player.dead && player.hp <= Math.max(1, Math.floor(c.maxHealth / LOW_HEALTH_PART));
    if (!low || c !== lowWho) lowTicks = 0;
    lowWho = c;
    if (!low) return;
    if (lowTicks++ % LOW_HEALTH_EVERY === 0) sfx.play('lowHealth');
  }

  // Fade out, do `then` (which changes what is on screen), and fade in.
  function fadeThrough(then) {
    if (fade) { then(); return; } // already dark, or about to be
    fade = { phase: 'out', ticks: 0, then };
    letGoOfEverything();
  }

  // Start from black: for something that begins without a fade out.
  function fadeIn() {
    if (fade) return;
    fade = { phase: 'in', ticks: 0 };
    letGoOfEverything();
  }

  function updateFade() {
    input.pressed = {};
    input.jumpPressed = false;
    if (++fade.ticks < FADE_TICKS) return;
    if (fade.phase === 'out') {
      const then = fade.then;
      fade = { phase: 'in', ticks: 0 };
      then();
      letGoOfEverything();
    } else fade = null;
  }

  function drawFade() {
    const part = fade.ticks / FADE_TICKS;
    const dark = fade.phase === 'out' ? part : 1 - part;
    ctx.fillStyle = `rgba(0, 0, 0, ${Math.ceil(dark * FADE_STEPS) / FADE_STEPS})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  // ---- saving ----
  // The game saves itself whenever the party is on the map: on arriving
  // there, and every second or so while the Orion is at rest. It also saves
  // when a beat of the story starts and when a character dies, so neither
  // can be undone by reloading. Areas are not saved part-way: loading always
  // puts the party on the map. Losing everyone erases the save. The player can
  // also put a copy of it in a slot, from the map's menu (see "the save screen").
  let played = 0; // ticks this game has been played, everything but the title screen (update)
  const bikesGone = []; // ids of bikes removed for good
  const dronesGone = []; // and of Molunis's drone patrols
  const campGone = [];   // and of the encampment's foot patrols
  let campAlert = 0;     // how many times the encampment has been alerted (see "the encampment")

  // Crystal the party holds, in common. `raw` is unidentified: it has to go
  // to Ryman before it is any use. See docs/design/systems.md, "Crystal".
  // `explained` is the kinds Ryman or Thomas has already said what they are
  // for: each is explained the first time it is identified, and never again.
  //
  // Some kinds are worn (crystal.js): `powers` is how many of each the party
  // holds and has not handed out, and `equipped` is who wears what, by
  // character id: a list of kinds, two at most (crystal.js, canWear). Someone who falls keeps theirs until it is taken back at a
  // hub. The player object reads `equipped` for the effects.
  const noPowers = () => Object.fromEntries(POWER_IDS.map((k) => [k, 0]));
  //
  // `sorted` is how many of the unidentified vials (they are counted in
  // `raw` too) are known to be of one sort, by where they were found: `worn`
  // from the Epsilon's armoury turn out to be kinds that are worn, and
  // `medical` from their infirmary, and from the offices on Soltaris,
  // biomedical or reanimation (see "the encampment"). `barracks` from the rack in the barracks on Molunis
  // are the kinds in BARRACKS_VIALS, in that order. `greenhouse` from the
  // greenhouse's rack is the vial for Atlas's sword (see "Atlas's sword").
  const noSorted = () => ({ worn: 0, medical: 0, barracks: 0, greenhouse: 0 });
  // What fell from the barracks' rack, always (Doug's brief, 2026-12-21). The
  // reflect crystal is found nowhere else (crystal.js). First in the list,
  // so that it is never the one left out if fewer are counted.
  const BARRACKS_VIALS = ['reflect', 'reanimation', 'reanimation', 'biomedical', 'biomedical'];
  // `freed` is whether FREE has been beaten in the buried lab.
  // `honed` is whether Atlas's sword has the greenhouse's crystal in it.
  // `looted` is which enemies have been killed, by the place they were in or
  // the patrol they belonged to: each can carry a vial only once (world.js, loot).
  const crystal = { raw: 0, sorted: noSorted(), biomedical: 0, reanimation: 0, explained: { biomedical: false, reanimation: false }, powers: noPowers(), equipped: {}, honed: false, freed: false, looted: {} };
  player.equipped = crystal.equipped;
  player.honed = false;
  const wornBy = (c) => crystal.equipped[c.id] || [];
  for (const c of CHARACTERS) { c.baseMaxHealth ??= c.maxHealth; c.maxHealth = c.baseMaxHealth; } // as they were, on a game after a game over

  // Vitality crystal is the one kind that changes a number on the character:
  // `maxHealth` is their own plus what they wear. Call this whenever who
  // wears what changes.
  function applyCrystal() {
    for (const c of CHARACTERS) {
      c.maxHealth = c.baseMaxHealth + (wornBy(c).includes('vitality') ? POWERS.vitality.health : 0);
      if (player.health[c.id] > c.maxHealth) player.health[c.id] = c.maxHealth;
    }
  }
  let pagesRead = false; // the current beat's pages have been read to the end

  // Crystal that only the story gives (crystal.js): the party holds one of
  // a kind once the pages of the beat that `gives` it have been read. It
  // follows from where the story is, so it is not saved.
  const beatRead = (i) => i >= 0 && (story.index > i || (story.index === i && pagesRead));
  const storyCrystal = () => STORY_CRYSTAL.filter((k) => beatRead(BEATS.findIndex((b) => (b.gives || []).includes(k))));

  // For the save screen. All the crystal there is, whatever it is and whoever
  // has it, the fallen too: what the story gave, and what went into Atlas's sword.
  const vialsHeld = () => crystal.raw + crystal.biomedical + crystal.reanimation + storyCrystal().length + (crystal.honed ? 1 : 0)
    + Object.values(crystal.powers).reduce((a, n) => a + n, 0) + Object.values(crystal.equipped).reduce((a, worn) => a + worn.length, 0);
  // And the place on the map the party is at, if it is at one. The encampment
  // and Soltaris go by their own names, not by the tents and doors in them.
  function placeNow() {
    if (map === soltaris) return docked ? null : 'deck'; // on the way there
    if (map === campMap) return 'camp';
    const at = map.vehicleTile(), c = map.cities.find((p) => p.x === at.x && p.y === at.y && !p.inside && (p.revealed || p.alwaysShown));
    return c ? c.area : null;
  }

  // Returns whether it could be stored.
  function save() {
    const tile = overworld.vehicleTile(), haulerTile = molunis.vehicleTile();
    return saveGame({
      played,
      vials: vialsHeld(),
      place: placeNow(),
      beat: story.index,
      pagesRead,
      cities: overworld.cities.map((c) => ({ area: c.area, x: c.x, y: c.y, revealed: c.revealed, cleared: c.cleared })),
      molunisCleared: molunis.cities.filter((c) => c.cleared).map((c) => c.area),
      bikesGone,
      dronesGone,
      orion: { x: tile.x, y: tile.y, dir: overworld.vehicle.dir },
      hauler: { x: haulerTile.x, y: haulerTile.y, dir: molunis.vehicle.dir },
      world: map === molunis ? 'molunis' : map === campMap ? 'camp' : map === soltaris ? 'soltaris' : 'throme',
      helpCame, // Thomas has come to the port, which is the hub from then on
      // At Soltaris the party is in two, and the other one is saved:
      // who is in it, who was on screen, and where it is standing.
      squad: map === soltaris && otherSquad ? {
        party: otherSquad.party.map((c) => c.id), character: otherSquad.character ? otherSquad.character.id : null,
        tile: otherSquad.tile, dir: otherSquad.dir,
      } : null,
      kit: kitHolder ? kitHolder.id : null, // who carries the field crystal kit (see "splitting the party")
      // The releases pulled there, the offices finished, and whether Genesis's lie is still believed.
      soltaris: {
        ...soltaris.vehicleTile(), dir: soltaris.vehicle.dir, thrown: soltaris.thrown, overrides: soltaris.overrides, reached: soltaris.reached, feint: soltaris.feint,
        offices: soltaris.cities.filter((c) => c.office && c.cleared).map((c) => c.area),
      },
      // The encampment: how alerted it is, which patrols are broken, which
      // places in it are done with, and where in it the party is.
      camp: {
        alert: campAlert,
        gone: campGone,
        cleared: campMap.cities.filter((c) => c.cleared).map((c) => c.area),
        at: { ...campMap.vehicleTile(), dir: campMap.vehicle.dir },
      },
      fallen: [...fallen].map((c) => c.id),
      recruited: [...recruited].map((c) => c.id),
      party: party.map((c) => c.id),
      health: player.health,
      character: player.character.id,
      crystal,
      orionUpgraded: upgraded,
      visitForfeited,
      difficulty: difficulty.id,
      tally: { ...tally },
      port: overworld.portState(), // the ships at the port: which the worm took, which was rammed, whether it has flown
    });
  }

  function restore(data) {
    story.index = data.beat;
    pagesRead = data.pagesRead;
    setDifficulty(data.difficulty);
    tally.set(data.tally);
    played = data.played;
    for (const saved of data.cities) {
      const c = overworld.cityFor(saved.area);
      if (c.hub) overworld.moveCity(saved.area, saved.x, saved.y); // the Village moves; nothing else does
      if (saved.cleared) overworld.markCleared(c);
      if (saved.revealed) overworld.reveal(saved.area);
    }
    // Which of Molunis's places are on its map is not saved: the story says.
    for (const [i, beat] of BEATS.entries()) {
      if (i > data.beat || (i === data.beat && !data.pagesRead)) break;
      for (const area of beat.reveals) if (molunis.cityFor(area)) molunis.reveal(area);
    }
    for (const area of data.molunisCleared) molunis.markCleared(molunis.cityFor(area));
    for (const id of data.dronesGone) {
      const b = molunis.bikes.find((group) => group.id === id);
      if (b) molunis.removeBike(b);
      dronesGone.push(id);
    }
    if (timeSkipped()) overworld.burn();
    if (beatRead(DESERT_BEAT)) overworld.openDesert();
    if (beatRead(LANDING_BEAT)) { overworld.landNow(); overworld.restorePort(data.port); }
    helpCame = data.helpCame;
    if (helpCame) { overworld.fellSpare(); overworld.leaveHeap(); }
    for (const id of data.bikesGone) {
      const b = overworld.bikes.find((bike) => bike.id === id);
      if (b) overworld.removeBike(b);
      bikesGone.push(id);
    }
    overworld.parkAt(data.orion);
    overworld.vehicle.dir = data.orion.dir;
    molunis.parkAt(data.hauler);
    molunis.vehicle.dir = data.hauler.dir;
    const { camp } = data;
    campAlert = camp.alert;
    campGone.push(...camp.gone);
    for (const area of camp.cleared) campMap.markCleared(campMap.cityFor(area));
    campMap.parkAt(camp.at);
    campMap.vehicle.dir = camp.at.dir;
    putOutPatrols();
    map = data.world === 'molunis' ? molunis : data.world === 'camp' ? campMap : data.world === 'soltaris' ? soltaris : overworld;
    // The ship is docked at Soltaris once the beat that docks it has begun
    // past its cutscene: a save made then is past that, or replays it all.
    if (beatRead(DOCK_BEAT)) moor(data.squad ? 'b' : 'a');
    kitHolder = data.kit ? byId(data.kit) : null;
    for (const id of data.soltaris.thrown) pullRelease(soltaris, id, true);
    for (const area of data.soltaris.offices) soltaris.markCleared(soltaris.cityFor(area));
    soltaris.feint = data.soltaris.feint;
    soltaris.reached = data.soltaris.reached;
    soltaris.parkAt(data.soltaris);
    soltaris.vehicle.dir = data.soltaris.dir;
    for (const half of data.soltaris.overrides) overrideOver(half);
    if (story.index >= REGROUP_BEAT) regroup();
    if (data.squad) {
      otherSquad = { party: data.squad.party.map(byId), character: data.squad.character ? byId(data.squad.character) : null, tile: data.squad.tile, dir: data.squad.dir };
      map.idle = { ...data.squad.tile, dir: data.squad.dir, who: (otherSquad.character || otherSquad.party[0]).id };
    }
    for (const c of CHARACTERS) if (data.fallen.includes(c.id)) fallen.add(c);
    recruited.clear();
    for (const id of data.recruited) recruited.add(byId(id));
    party = data.party.map(byId);
    player.health = { ...data.health };
    player.loadGuns();
    upgraded = data.orionUpgraded;
    visitForfeited = data.visitForfeited;
    overworld.boost = upgraded ? ORION_BOOST : 1;
    Object.assign(crystal, data.crystal);
    player.equipped = crystal.equipped;
    player.honed = crystal.honed;
    applyCrystal();
    // A save made at the moment of a death names the one who died.
    const who = party.find((c) => c.id === data.character) || party[0];
    player.setCharacter(who, world);
  }

  // Pick up the story where it stands. A game saved part-way through a
  // beat's pages shows them again from the start.
  function resume() {
    if (pagesRead && story.beat.at === 'liftoff') liftOff(); // saved on the bridge, before the ship was gone
    else if (pagesRead && story.beat.at === 'deck') enterCity(soltaris.cityFor('deck')); // on the way, on the bridge
    else if (pagesRead && story.beat.splits && !otherSquad) openSplit(); // docked, and not yet split
    else if (pagesRead) setMode('overworld');
    else beginBeat(story.beat);
  }

  let ambush = false; // the current level is an overworld ambush, not a city
  let ambushBike = null;   // the bike that sprang it
  let ambushDir = null;    // the way it was heading when it caught the vehicle
  let ambushSize = 0;      // how many enemies it started with
  let notice = null;       // a line shown briefly on the map: { text, ticks }

  // Pages of text, one screen at a time. `head` is { title, speaker }; with
  // a speaker of 'ryman' his portrait goes above the text. `done` runs when
  // the last page is turned or the pages are skipped. A page can also be
  // { title, speaker, text }, with a head of its own.
  let pages = [], pageHeads = [], pageIndex = 0, pageTicks = 0, pagesDone = null, pageTurned = null;
  // `turned`, if there is one, is called with the number of each page after the first as it is turned to.
  function showPages(head, texts, done, turned = null) {
    pageTurned = turned;
    pageHeads = texts.map((page) => (page.text ? page : head));
    pages = texts.map((page) => storyWrap(page.text || page));
    pageIndex = 0;
    pageTicks = 0;
    pagesDone = done;
    setMode('story');
  }

  // Start a beat of the story: show its pages, then put its places on the
  // map, move the Village if the beat says so, and hand over to the player
  // in `back` (the map, or the Village if that is where the beat began).
  // A place is on one map or the other.
  const mapOf = (area) => [overworld, molunis, campMap, soltaris].find((m) => m.cityFor(area)) || null;
  const reveal = (area) => mapOf(area).reveal(area);

  // What Ryman kept hidden at the Village for an emergency, which Thomas finds.
  const HIDDEN_CRYSTAL = { biomedical: 4, reanimation: 2 };

  // A beat can open with a cutscene (`before`), and with the ship docking at
  // Soltaris (`docks`), before its pages: see "the voyage". The beat has
  // begun as far as a save is concerned, so a game left part way plays it
  // all again.
  function beginBeat(beat, back = 'overworld') {
    if (!beat.before && !beat.docks) { beginBeatNow(beat, back); return; }
    pagesRead = false;
    save();
    const pagesNow = () => beginBeatNow(beat, back);
    const dock = beat.docks ? () => dockAtSoltaris(pagesNow) : pagesNow;
    if (beat.before) playVoyage(beat.before, dock); else dock();
  }

  function beginBeatNow(beat, back = 'overworld') {
    pagesRead = false;
    // Time passes in the gate (months: the time skip), and it is damaged behind the party.
    // The map of Throme goes into its second state (overworld.js, burnThrome).
    if (beat.timeSkip) overworld.burn();
    const afterPages = () => {
      const fresh = beat.reveals.map(reveal);
      for (const id of beat.recruits || []) recruit(byId(id));
      for (const id of beat.assigns || []) recruit(byId(id));
      for (const area of beat.reopens || []) mapOf(area).reopen(area);
      if (beat.village) overworld.moveCity('village', ...beat.village);
      const goal = beat.at && mapOf(beat.at) && mapOf(beat.at).cityFor(beat.at);
      pagesRead = true;
      if (beat.standsDown) standDown();
      if (beat.opensDesert) overworld.openDesert();
      if (beat.landing) shipsLand();
      const instead = beat.thomasStays || beat.thomasWaits ? thomasLeavesParty() : null;
      if (beat.hospital) hospital();
      if (goal && fresh.includes(goal)) notice = { text: MAP.onTheMap(goal.name), ticks: NOTICE_TICKS };
      else if (beat.village) notice = { text: MAP.villageMoved, ticks: NOTICE_TICKS };
      else if (beat.opensGate) notice = { text: MAP.gateOpen, ticks: NOTICE_TICKS };
      if (back === 'village') { save(); setMode('village'); if (instead) villageNote = ROSTER.joins(instead.name); }
      else if (beat.startsIn) { save(); enterCity(map.cityFor(beat.startsIn)); }
      // After the Forge there is no roaming Molunis: straight through the gate. Doug's call (2026-11-17).
      else if (beat.at === 'home' && map === molunis) takeGate();
      else if (beat.campPrompt) { save(); openCampChoice(); }
      // Gan has talked: the fighting is over, and the party is back on Throme's map with the encampment done with.
      else if (beat.standsDown && map === campMap) { leaveCampNow(); save(); }
      else if (beat.lifts) liftOff();
      else if (beat.splits) openSplit();
      else if (beat.toHub) { save(); enterVillage(); if (instead) villageNote = ROSTER.joins(instead.name); } // the hall fought through: the concourse's menu, to heal or go out (Doug, 2026-12-24)
      else if (beat.regroups) { regroup(); save(); enterVillage(); }
      else if (beat.ends) whoStays();
      else setMode('overworld');
    };
    // Thomas saying he will stay, under his own portrait. He is always alive
    // to: see thomasGuarded.
    // Going through Ryman's hiding places he finds the crystal kept back for
    // an emergency, already known, and it goes into what the party holds. Doug's brief (2026-11-17).
    const thomasStays = () => showPages({ title: THOMAS_LINES.title, speaker: 'thomas' }, THOMAS_LINES.stays, () => {
      crystal.biomedical += HIDDEN_CRYSTAL.biomedical;
      crystal.reanimation += HIDDEN_CRYSTAL.reanimation;
      crystal.explained.biomedical = crystal.explained.reanimation = true; // his pages say what they are
      afterPages();
    });
    // A page that is a function is filled in with whoever is on screen.
    // (Or with someone else alive, for the beat's `talker`.)
    // (Or whoever takes the ship up, for the one that `boards` it.)
    const name = beat.talker ? pickTalker() : beat.boards ? pilot().name : player.character.name;
    const filled = (list) => list.map((page) => (typeof page === 'function' ? page(name) : page));
    // Aboard the ship, Jasper has his say only if he is alive to.
    const texts = filled(beat.throughGate ? beat.pages.after
      : beat.boards ? [...beat.pages.before, ...(fallen.has(JASPER) ? [] : beat.pages.jasper), ...beat.pages.after] : beat.pages);
    // The man in red, told by whoever knows him: Atlas, who has met him, if he is there, or else Thomas.
    if (beat.knows) {
      const atlas = party.some((c) => c.id === 'atlas' && !fallen.has(c));
      texts.splice(beat.knows, 0, ...(atlas ? beat.says.atlas : beat.says.thomas));
    }
    // What Thomas has to say, if he is alive (text.js, the beat's `thomas`).
    if (beat.thomas && recruited.has(THOMAS) && !fallen.has(THOMAS)) {
      texts.push(party.includes(THOMAS) ? beat.thomas.along : beat.thomas.waits);
    }
    if (beat.echoes) sfx.play('laughEcho'); // Walter's laughter, after him
    const done = beat.forge ? () => thomasAtForge(afterPages) : beat.thomasStays ? thomasStays : afterPages;
    if (beat.throughGate) showPages(beat, filled(beat.pages.before), () => playGateScene(() => showPages(beat, texts, done)));
    else showPages(beat, texts, done);
    save();
  }

  // The time skip has happened: the party has gone back through the gate
  // after Molunis. It follows from the story, so it is not saved. The map
  // of Throme is in its second state from then on, and the gate is dead.
  const SKIP_BEAT = BEATS.findIndex((b) => b.timeSkip);
  const timeSkipped = () => story.index >= SKIP_BEAT;

  // ---- the Forge ----
  // After the raid Thomas (always alive: thomasGuarded) has the Forge make the
  // anti-crystal, and then offers what is left of its material: a screen
  // with four charges, one of them already the anti-crystal's and not to be
  // changed. The other three are shared out among the kinds of crystal the
  // party has had identified (all but the ones found in only one place), as
  // the player likes, and nothing is made until they commit to the mix with
  // every charge used. There is no other way out. It comes once: it is part
  // of the beat's pages, so a game left part-way sees the pages and the
  // whole choice again. Doug, 2026-12-23: only identified kinds, four
  // charges, and the mix before the making; it was any kind, one at a time.
  const FORGE_CHARGES = 4; // the anti-crystal's included
  const FORGE_KINDS = ['biomedical', 'reanimation', ...RANDOM_POWER_IDS];
  let forgeRows = [];      // 'anti', the kinds on offer, 'commit'
  let forgeMix = {};       // charges put into each kind
  let forgeChoice = 0, forgeNote = '', forgeDone = null;
  const forgeName = (k) => k === 'biomedical' ? VILLAGE.biomedical : k === 'reanimation' ? VILLAGE.reanimation : CRYSTAL_KINDS[k].name;
  // What the party has of a kind, what somebody is wearing included (Doug, 2026-12-26: it was only the spare).
  const wornCount = (k) => Object.values(crystal.equipped).reduce((n, kinds) => n + kinds.filter((o) => o === k).length, 0);
  const forgeHeld = (k) => POWERS[k] ? crystal.powers[k] + wornCount(k) : crystal[k];
  const forgeSays = (k) => k === 'commit' ? FORGE.commitSays : k === 'anti' ? FORGE.antiSays
    : k === 'biomedical' ? THOMAS_LINES.onBiomedical : k === 'reanimation' ? THOMAS_LINES.onReanimation : CRYSTAL_KINDS[k].thomas;
  // Identified: explained at a hub, or in hand or worn (nothing is until it
  // has been). Biomedical always counts, so that there is always something to make.
  const forgeKnows = (k) => k === 'biomedical' || !!crystal.explained[k] || forgeHeld(k) > 0
    || Object.values(crystal.equipped).some((worn) => worn.includes(k));
  const forgeLeft = () => FORGE_CHARGES - 1 - Object.values(forgeMix).reduce((n, m) => n + m, 0);

  function thomasAtForge(done) {
    showPages({ title: THOMAS_LINES.title, speaker: 'thomas' }, FORGE.pages, () => {
      forgeRows = ['anti', ...FORGE_KINDS.filter(forgeKnows), 'commit'];
      forgeMix = {};
      forgeChoice = 1;
      forgeNote = '';
      forgeDone = done;
      setMode('forge');
    });
  }

  // Put one more charge into `kind`, or with `by` -1 take one back out.
  function forgeAdd(kind, by = 1) {
    if (mode !== 'forge' || !FORGE_KINDS.includes(kind) || !forgeRows.includes(kind)) return;
    const n = (forgeMix[kind] || 0) + by;
    if (n < 0) return;
    if (by > 0 && forgeLeft() === 0) { forgeNote = FORGE.noneLeft; return; }
    forgeMix[kind] = n;
    forgeNote = '';
  }

  // Have the Forge make the mix, if every charge is in it, and go on to what
  // Thomas says once it is made (FORGE.after).
  function forgeCommit() {
    if (mode !== 'forge') return;
    if (forgeLeft() > 0) { forgeNote = FORGE.unspent(forgeLeft()); return; }
    for (const [k, n] of Object.entries(forgeMix)) {
      if (!n) continue;
      if (POWERS[k]) crystal.powers[k] += n; else crystal[k] += n;
      crystal.explained[k] = true; // Thomas has just said what it is
    }
    showPages({ title: THOMAS_LINES.title, speaker: 'thomas' }, FORGE.after, forgeDone);
  }

  // ---- the Village ----
  // The hub: a menu. Speaking to Ryman moves the story on if he is who the
  // party was sent to see; otherwise he repeats where they are meant to be.
  // He also identifies crystal, and identified crystal is spent here:
  // biomedical to heal, reanimation to raise someone who has fallen.
  let villageChoice = 0;
  let villageNote = ''; // what the last thing done here did

  // Each world has a hub: the place on its map marked `hub`. On Throme it is
  // the Village, with Elder Ryman. On Molunis it is the concourse, where
  // there is no Ryman, but Thomas sees to crystal. A lost party
  // starts again from the hub of the world it was lost on.
  let hub = null; // the hub the party is at, or was last at
  // The encampment has none: Throme's Village is the hub there.
  // On Soltaris it is the ship, until the parties are together in the crystal chamber: then it is that.
  const hubOf = (m) => (m === soltaris && story.index >= REGROUP_BEAT ? soltaris.cityFor('outer') : (m === campMap ? overworld : m).cities.find((c) => c.hub));
  const atConcourse = () => hub && hub.area === 'concourse';
  // At Soltaris the hub is the ship, docked: crystal there is Thomas's too.
  const atShip = () => hub && hub.area === 'dock';
  // And inside the crystal chamber. If Thomas is not there to see to crystal
  // the field kit is, if whoever carries it is alive (see "the chamber").
  const atOuter = () => !!hub && hub.area === 'outer';
  const kitHere = () => !!kitHolder && !fallen.has(kitHolder);
  // Out on a map with Thomas in the party, he sees to crystal there and
  // then, as at a hub (see "Thomas in the field"): the hub is this, while he does.
  const FIELD = { area: 'field', name: VILLAGE.field };
  const inField = () => !!hub && hub.area === 'field'; // Thomas's, or (with `kit`) the field crystal kit's
  const withKit = () => inField() && !!hub.kit;
  // The Village after the time skip: abandoned. No Ryman; Thomas sees
  // to crystal there as he does at the concourse, if he is alive. Invented.
  const abandoned = () => !!hub && hub.area === 'village' && timeSkipped();
  // And the ancient port, once Thomas has crashed into its control tower with
  // everyone who was still at the Village (see "Thomas to the port").
  const atPort = () => !!hub && hub.area === 'port';
  const thomasHub = () => atConcourse() || abandoned() || atPort() || atShip() || inField() || (atOuter() && thomasHere()); // a hub where crystal is Thomas's business
  // On Molunis with the Forge still to reach: the party is kept in the
  // concourse, however it got there (driven out of the hall, a saved game).
  const forgePending = () => map === molunis && story.beat.at === 'hall';
  // The guns are off, and ships are landing: the objective is to keep the raiders out of the concourse.
  const defending = () => story.beat.at === 'defend' && pagesRead;

  // The menu depends on the hub, what the party holds and who has fallen.
  // `off` is why an entry cannot be used right now, if it cannot.
  function villageMenu() {
    if (atConcourse()) {
      // While the story's objective is the hall beyond the gate room, that
      // is where the party goes from here (again, if they were driven out).
      const hall = story.beat.at === 'hall' && pagesRead
        ? [{ label: VILLAGE.toForge, run: () => fadeThrough(() => enterCity(molunis.cityFor('hall'))) }] : [];
      const away = thomasAway();
      return [
        ...hall,
        { label: VILLAGE.identify, run: identifyCrystal, off: away || (crystal.raw ? '' : VILLAGE.identifyOff) },
        { label: VILLAGE.assign, run: openAssign, off: away || (anyToAssign() ? '' : VILLAGE.assignOff) },
        {
          label: VILLAGE.heal, run: openHeal,
          off: away || healOff(),
        },
        { label: VILLAGE.roster, run: openRoster, off: recruited.size > 1 ? '' : VILLAGE.rosterOff },
        // Nobody gets out onto the sand until the hall has been fought through.
        { label: VILLAGE.leave, run: () => setMode('overworld'), off: forgePending() ? VILLAGE.leaveOff : '' },
      ];
    }
    if (inField()) {
      // Only for those in the party: nobody else is here.
      return [
        // Identifying is Thomas's alone: the kit only takes crystal out and puts it in.
        ...(withKit() ? [] : [{ label: VILLAGE.identify, run: identifyCrystal, off: crystal.raw ? '' : VILLAGE.identifyOff }]),
        { label: VILLAGE.assign, run: openAssign, off: anyToAssign() ? '' : VILLAGE.assignOff },
        {
          label: VILLAGE.heal, run: openHeal,
          off: healOff(),
        },
        { label: COMMON.backItem, run: leaveHub },
      ];
    }
    if (atOuter()) {
      const away = thomasAway(), nobody = kitHere() ? '' : away;
      return [
        { label: VILLAGE.toCore, run: enterCore },
        { label: VILLAGE.roster, run: openRoster, off: recruited.size > 1 ? '' : VILLAGE.rosterOff },
        { label: VILLAGE.identify, run: identifyCrystal, off: away || (crystal.raw ? '' : VILLAGE.identifyOff) },
        { label: VILLAGE.assign, run: openAssign, off: nobody || (anyToAssign() ? '' : VILLAGE.assignOff) },
        { label: VILLAGE.heal, run: openHeal, off: nobody || healOff() },
        { label: VILLAGE.leave, run: () => setMode('overworld') },
      ];
    }
    if (atShip()) {
      // As at the concourse: crystal is Thomas's, if he is here.
      const away = thomasAway();
      return [
        { label: VILLAGE.roster, run: openRoster, off: recruited.size > 1 ? '' : VILLAGE.rosterOff },
        { label: VILLAGE.identify, run: identifyCrystal, off: away || (crystal.raw ? '' : VILLAGE.identifyOff) },
        { label: VILLAGE.assign, run: openAssign, off: away || (anyToAssign() ? '' : VILLAGE.assignOff) },
        {
          label: VILLAGE.heal, run: openHeal,
          off: away || healOff(),
        },
        { label: VILLAGE.leave, run: () => setMode('overworld') },
      ];
    }
    if (abandoned() || atPort()) {
      // Thomas is always here (see thomasGuarded).
      const away = thomasAway();
      return [
        { label: VILLAGE.roster, run: openRoster, off: recruited.size > 1 ? '' : VILLAGE.rosterOff },
        { label: VILLAGE.identify, run: identifyCrystal, off: away || (crystal.raw || beaconPending() ? '' : VILLAGE.identifyOff) },
        { label: VILLAGE.assign, run: openAssign, off: away || (anyToAssign() ? '' : VILLAGE.assignOff) },
        {
          label: VILLAGE.heal, run: openHeal,
          off: away || healOff(),
        },
        { label: VILLAGE.leave, run: leaveHub },
      ];
    }
    const items = [
      { label: VILLAGE.speak, run: speakToRyman },
      { label: VILLAGE.roster, run: openRoster, off: recruited.size > 1 ? '' : VILLAGE.rosterOff },
      { label: VILLAGE.identify, run: identifyCrystal, off: crystal.raw ? '' : VILLAGE.identifyOff },
      { label: VILLAGE.assign, run: openAssign, off: anyToAssign() ? '' : VILLAGE.assignOff },
      {
        label: VILLAGE.heal, run: openHeal,
        off: healOff(),
      },
    ];
    items.push({ label: VILLAGE.leave, run: () => setMode('overworld') });
    return items;
  }

  const healthOf = (c) => player.health[c.id] ?? c.maxHealth;

  // The living character missing the most health (of `among`), or null if all are whole.
  function mostWounded(among = living()) {
    let worst = null;
    for (const c of among) {
      if (fallen.has(c)) continue;
      if (healthOf(c) >= c.maxHealth) continue;
      if (!worst || c.maxHealth - healthOf(c) > worst.maxHealth - healthOf(worst)) worst = c;
    }
    return worst;
  }

  // Visit a hub: the one given, or the hub of the map the party is on.
  function enterVillage(city = hubOf(map)) {
    hub = city;
    fellOnTheWay = []; // the party sets out afresh from here
    villageChoice = 0;
    villageNote = '';
    rosterOpen = false;
    healOpen = false;
    assignOpen = false;
    setMode('village');
    // After the time skip, going in is what the story was waiting for:
    // there is nobody to speak to.
    const next = abandoned() && story.reached('village');
    if (next) beginBeat(next, 'village');
    else if (visitPending()) villageVisit();
  }

  // ---- back at the Village ----
  // Going back to the abandoned Village while the ancient port is the
  // objective is a scene, once, and only if the party does. Thomas fits a
  // grav unit he salvaged to the Orion, which is faster from then on. Then, if Alan is on
  // the roster and alive, he finds a bauble in his old room with spring
  // crystal in it (crystal.js), which is found nowhere else: he wears it if
  // he wears nothing, and otherwise it goes to the spares. Whether it has
  // happened is saved. Doug's brief (2026-11-22).
  const ORION_BOOST = 1.25;  // the Orion with the grav unit: eight ticks a tile instead of ten
  let upgraded = false;      // the scene has happened
  // A whole party lost while the scene could still happen forfeits it, for
  // good: the new party goes out from the Village, and that is not a visit
  // (it played then, a reward for losing). Doug (2026-12-21). Saved.
  let visitForfeited = false;
  const visitStillToCome = () => !upgraded && !visitForfeited && story.beat.at === 'port' && pagesRead;
  const visitPending = () => visitStillToCome() && abandoned();
  function villageVisit() {
    upgraded = true;
    overworld.boost = ORION_BOOST;
    const alan = byId('alan'), alanHere = recruited.has(alan) && !fallen.has(alan);
    // He wears it if he has room for it: it does not push anything else off.
    const wears = alanHere && wornBy(alan).length < SLOTS && canWear([...wornBy(alan), 'spring']);
    if (alanHere) {
      crystal.powers.spring++;
      if (wears) dress(alan, [...wornBy(alan), 'spring']);
    }
    save();
    const done = () => { villageNote = VILLAGE_VISIT.faster; setMode('village'); };
    const alanFinds = !alanHere ? done : () => showPages({ title: VILLAGE_VISIT.alanTitle, speaker: 'alan' },
      [...VILLAGE_VISIT.alan, wears ? VILLAGE_VISIT.alanWears : VILLAGE_VISIT.alanSpare], done);
    showPages({ title: THOMAS_LINES.title, speaker: 'thomas' }, VILLAGE_VISIT.grav, alanFinds);
  }

  // The roster: everyone who has joined, in roster order. Picking someone
  // moves them between the party and the Village. The fallen are listed too
  // (the Village keeps them); they are raised from the healing list, not here.
  let rosterOpen = false, rosterChoice = 0;
  const rosterList = () => CHARACTERS.filter((c) => recruited.has(c));

  function openRoster() {
    rosterOpen = true;
    rosterChoice = 0;
    villageNote = '';
  }

  function toggleMember(c) {
    if (fallen.has(c)) { villageNote = ROSTER.raiseUnderHeal(c.name); return; } // raising is under HEAL (Doug, 2026-12-21)
    if (refuses(c) && !party.includes(c)) { villageNote = nextLine(thomasSalvaging() ? THOMAS_LINES.salvaging : THOMAS_LINES.refuses); return; }
    if (otherSquad && otherSquad.party.includes(c)) { villageNote = ROSTER.isWithOther(c.name); return; }
    if (party.includes(c)) {
      if (party.length === 1) { villageNote = ROSTER.lastOne; return; }
      party = party.filter((m) => m !== c);
      villageNote = atConcourse() ? ROSTER.staysConcourse(c.name) : atShip() ? ROSTER.staysShip(c.name) : atPort() ? ROSTER.staysPort(c.name) : atOuter() ? ROSTER.staysOuter(c.name) : ROSTER.stays(c.name);
    } else {
      if (party.length >= PARTY_SIZE) { villageNote = ROSTER.full; return; }
      party.push(c);
      villageNote = ROSTER.joins(c.name);
    }
    if (!party.includes(player.character)) player.setCharacter(party[0]);
    save();
  }

  // How many vials it is worth going back to a hub to have identified. The
  // greenhouse's is not one while there is no Atlas to have it, or he is out
  // with the other party: it would only stay as it is (identifyCrystal).
  const atlasThere = () => recruited.has(byId('atlas')) && !fallen.has(byId('atlas')) && !isElsewhere(byId('atlas'));
  const toIdentify = () => crystal.raw - (atlasThere() ? 0 : Math.min(crystal.sorted.greenhouse, crystal.raw));

  // Ryman tells the party what each unidentified vial is. The first time a
  // kind turns up he (or Thomas) adds a page on what it is for.
  function identifyCrystal() {
    // One vial of what the Epsilon carried is the beacon (see "the beacon").
    const beacon = beaconPending();
    if (beacon && crystal.raw > 0) crystal.raw--;
    let biomedical = 0, reanimation = 0;
    const powers = noPowers(); // the kinds that are worn
    // What came from the Epsilon's armoury is all of the kinds that are
    // worn, one of them always rage, which is found nowhere else (Doug, 2026-12-23), and what came from their infirmary all of the healing kinds, in
    // the usual proportion. Anything else is anything.
    const armoury = Math.min(crystal.sorted.worn, crystal.raw);
    const infirmary = Math.min(crystal.sorted.medical, crystal.raw - armoury);
    const barracks = Math.min(crystal.sorted.barracks, BARRACKS_VIALS.length, crystal.raw - armoury - infirmary);
    // The greenhouse's vial is no kind of these (see "Atlas's sword").
    const garden = Math.min(crystal.sorted.greenhouse, crystal.raw - armoury - infirmary - barracks);
    const sortedCount = armoury + infirmary + barracks + garden;
    for (let i = 0; i < crystal.raw; i++) {
      const roll = Math.random();
      const fixed = i >= armoury + infirmary && i < armoury + infirmary + barracks ? BARRACKS_VIALS[i - armoury - infirmary] : null;
      if (i >= armoury + infirmary + barracks && i < sortedCount) continue;
      if (fixed === 'biomedical') biomedical++;
      else if (fixed === 'reanimation') reanimation++;
      else if (fixed) powers[fixed]++;
      else if (armoury && i === 0) powers.rage++;
      else if (i < armoury) powers[RANDOM_POWER_IDS[Math.floor(Math.random() * RANDOM_POWER_IDS.length)]]++;
      else if (roll < REANIMATION_CHANCE) reanimation++;
      else if (i >= sortedCount && roll < REANIMATION_CHANCE + POWER_CHANCE) powers[RANDOM_POWER_IDS[Math.floor(Math.random() * RANDOM_POWER_IDS.length)]]++;
      else biomedical++;
    }
    // Only Thomas can tell what the greenhouse's vial is for (and only he
    // ever sees it: Ryman is gone by the time the party is back), and it goes
    // into Atlas's sword only with Atlas there, alive, to stop him throwing
    // it away. Otherwise it stays with the unidentified crystal.
    const hones = garden > 0 && atlasThere() && (!inField() || party.includes(byId('atlas'))); // out in the field, only the party is there
    const held = hones ? 0 : garden;
    crystal.raw = held;
    crystal.sorted = { ...noSorted(), greenhouse: held };
    if (hones) crystal.honed = player.honed = true;
    crystal.biomedical += biomedical;
    crystal.reanimation += reanimation;
    const worn = POWER_IDS.filter((k) => powers[k] > 0);
    for (const k of worn) crystal.powers[k] += powers[k];
    // Whichever kinds have not turned up before, in the order they are listed.
    const fresh = [...(biomedical ? ['biomedical'] : []), ...(reanimation ? ['reanimation'] : []), ...worn].filter((k) => !crystal.explained[k]);
    for (const k of fresh) crystal.explained[k] = true;
    save();
    const found = [];
    if (biomedical) found.push(VILLAGE.found(VILLAGE.biomedical, biomedical));
    if (reanimation) found.push(VILLAGE.found(VILLAGE.reanimation, reanimation));
    for (const k of worn) found.push(VILLAGE.found(CRYSTAL_KINDS[k].name, powers[k]));
    if (beacon) found.push(VILLAGE.found(CRYSTAL_KINDS.beacon.name, 1));
    if (hones) found.push(GARDEN_VIAL.found);
    else if (held) found.push(GARDEN_VIAL.noAtlas);
    const thomas = thomasHub();
    const says = (k) => k === 'biomedical' ? (thomas ? THOMAS_LINES.onBiomedical : VILLAGE.rymanOnBiomedical)
      : k === 'reanimation' ? (thomas ? THOMAS_LINES.onReanimation : VILLAGE.rymanOnReanimation)
      : CRYSTAL_KINDS[k][thomas ? 'thomas' : 'ryman'];
    const texts = [`${thomas ? nextLine(THOMAS_LINES.identifies) : VILLAGE.rymanIdentifies}\n\n${found.join('\n')}`, ...fresh.map(says), ...(hones ? GARDEN_VIAL.pages : [])];
    showPages(thomas ? { title: THOMAS_LINES.title, speaker: 'thomas' } : { title: VILLAGE.ryman, speaker: 'ryman' }, texts, () => {
      const next = beacon && story.reached('identify');
      if (next) beginBeat(next, 'village'); else setMode('village');
    });
  }

  // ---- the beacon ----
  // After the fight with the Epsilon the party knows nothing about what it
  // picked up: the objective is only to go back to the Village. One vial
  // of that crystal is a beacon, and it is Thomas who finds it, the next
  // time he identifies crystal there: it is listed with whatever else he
  // finds, and then the next beat is his, which gives the beacon as story
  // crystal and puts the Epsilon's encampment on the map. While that is
  // pending he can be asked to identify even if the party holds no
  // unidentified crystal at all.
  const beaconPending = () => story.beat.at === 'identify' && pagesRead && abandoned();

  // Handing out the crystal that is worn: a list of everyone who has joined,
  // the fallen included, with what each wears. Picking someone living opens
  // a second list in place of the first: every kind the party has spare,
  // those they wear, and none. Choosing a kind they wear takes it off;
  // choosing a spare one puts it on (crystal.js, putOn: two at most, one of
  // them an ability at most), and whatever it pushes off goes back to the
  // spares; none takes everything off. The list stays open until going back.
  // Picking someone fallen only takes theirs back: it stays on them until then.
  let assignOpen = false, assignChoice = 0;
  let assignPicking = false, assignKind = 0; // choosing kinds for whoever is under the cursor, and the cursor in that list
  const sparePowers = () => POWER_IDS.filter((k) => crystal.powers[k] > 0);
  // Who is there to be seen to. Out in the field, only those in the party. At a
  // hub, everyone but the living who are out with the other party: whoever is
  // waiting there counts, and so do the fallen (Doug, 2026-12-29).
  const isElsewhere = (c) => !!otherSquad && otherSquad.party.includes(c) && !fallen.has(c);
  const hereList = () => rosterList().filter((c) => (inField() ? party.includes(c) : !isElsewhere(c)));
  const assignList = hereList;
  const anyToAssign = () => sparePowers().length > 0 || assignList().some((c) => wornBy(c).length);
  const kindNames = (kinds) => kinds.map((k) => CRYSTAL_KINDS[k].name).join(', ');

  function openAssign() {
    assignOpen = true;
    assignPicking = false;
    assignChoice = 0;
    villageNote = '';
  }

  // Have `c` wear `kinds` (a list), and nothing else. What they wore and no
  // longer do goes back to the spares; what is new comes from them.
  function dress(c, kinds) {
    const old = wornBy(c);
    const whole = healthOf(c) >= c.maxHealth;
    for (const k of old) if (!kinds.includes(k)) crystal.powers[k]++;
    for (const k of kinds) if (!old.includes(k)) crystal.powers[k]--;
    if (kinds.length) crystal.equipped[c.id] = [...kinds]; else delete crystal.equipped[c.id];
    applyCrystal();
    // Someone unhurt stays unhurt when vitality raises their health; someone hurt is no better off.
    if (whole && !fallen.has(c)) player.health[c.id] = c.maxHealth;
    save();
  }

  // Put `kind` on `c` (or, with null, take everything off). Returns false if
  // there is no room for it. For the dev tools and the tests.
  function setCrystal(c, kind) {
    if (!kind) { dress(c, []); return true; }
    const next = putOn(wornBy(c), kind);
    if (!next) return false;
    dress(c, next);
    return true;
  }

  // Someone who comes with a crystal of their own (`crystal` in
  // characters.js: Malloc the sapping crystal, Thomas the punch) is wearing it
  // when they join, unless they have no room for it, when it goes to the
  // spares. Of a kind there is only one of (`found`), nothing happens if the
  // party has it already.
  function bringCrystal(c) {
    const k = c.crystal;
    if (!k || (POWERS[k].found && (crystal.powers[k] > 0 || Object.values(crystal.equipped).some((kinds) => kinds.includes(k))))) return;
    if (wornBy(c).length < SLOTS && canWear([...wornBy(c), k])) crystal.equipped[c.id] = [...wornBy(c), k];
    else crystal.powers[k]++;
    applyCrystal();
  }

  // What `c` can be given: the kinds there is a spare of and those they
  // wear, in the order of crystal.js, then none (null).
  // After those come the kinds the story has given, which are only listed: nobody can wear one.
  const wearable = (c) => POWER_IDS.filter((k) => crystal.powers[k] > 0 || wornBy(c).includes(k));
  const kindsFor = (c) => [...wearable(c), null, ...storyCrystal()];

  // Picking `c` on the list: the list of kinds opens for them, on the first they wear (or the first).
  function pickForCrystal(c) {
    const old = wornBy(c);
    if (fallen.has(c)) {
      if (!old.length) { villageNote = VILLAGE.assignFallen(c.name); return; }
      dress(c, []);
      villageNote = VILLAGE.takenBack(c.name, kindNames(old));
      return;
    }
    const kinds = kindsFor(c);
    if (!wearable(c).length) { villageNote = VILLAGE.assignNone; return; } // they wear none, and there is none spare
    assignChoice = assignList().indexOf(c);
    assignPicking = true;
    assignKind = old.length ? kinds.indexOf(old[0]) : 0;
    villageNote = '';
  }

  // Choosing `kind` (or none) from that list. It stays open.
  function chooseCrystal(kind) {
    const c = assignList()[assignChoice], old = wornBy(c);
    if (STORY_CRYSTAL.includes(kind)) { villageNote = VILLAGE.notWorn(CRYSTAL_KINDS[kind].name); return; }
    if (!kindsFor(c).includes(kind)) { villageNote = ''; return; }
    if (!kind) {
      if (old.length) dress(c, []);
      villageNote = VILLAGE.nowBare(c.name);
    } else if (old.includes(kind)) {
      dress(c, old.filter((k) => k !== kind));
      villageNote = VILLAGE.tookOff(c.name, CRYSTAL_KINDS[kind].name);
    } else {
      const next = putOn(old, kind);
      if (!next) { villageNote = VILLAGE.noRoom(c.name); return; }
      dress(c, next);
      villageNote = worksOn(kind, c.id) ? VILLAGE.nowWears(c.name, kindNames(next)) : VILLAGE.wearsIdle(c.name, CRYSTAL_KINDS[kind].name);
    }
    // The cursor stays on the kind, wherever it is in the list now.
    const kinds = kindsFor(c);
    assignKind = Math.max(0, kinds.indexOf(kind));
  }

  // Healing: everyone who has joined, in roster order, the fallen included
  // (out in the field, only those in the party; at a hub, not the living who
  // are out with the other party: Doug, 2026-12-29). Picking someone living
  // spends one biomedical crystal on them; picking someone fallen spends a
  // reanimation crystal raising them (Doug, 2026-12-21: it was on the
  // roster). It opens on whoever is missing the most, or failing that the
  // first who has fallen.
  let healOpen = false, healChoice = 0;
  const healList = hereList;
  const anyFallen = () => healList().some((c) => fallen.has(c));
  // Why HEAL cannot be chosen, or '' if it can.
  function healOff() {
    const wounded = mostWounded(healList()), down = anyFallen();
    if ((wounded && crystal.biomedical) || (down && crystal.reanimation)) return '';
    if (!wounded && !down) return VILLAGE.healNobody;
    return !crystal.biomedical && !crystal.reanimation ? VILLAGE.healNoCrystal : wounded ? VILLAGE.healNoCrystal : VILLAGE.healNoReanimation;
  }

  function openHeal() {
    healOpen = true;
    const list = healList(), wounded = mostWounded(list);
    healChoice = Math.max(0, wounded && crystal.biomedical ? list.indexOf(wounded) : list.findIndex((c) => fallen.has(c)));
    villageNote = '';
  }

  function heal(c) {
    if (fallen.has(c)) {
      if (!crystal.reanimation) villageNote = ROSTER.cannotRaise(c.name);
      else if (thomasHub() && !thomasHere()) villageNote = ROSTER.nobodyToRaise;
      else raise(c);
      return;
    }
    if (!crystal.biomedical) { villageNote = VILLAGE.healNoCrystal; return; }
    if (healthOf(c) >= c.maxHealth) { villageNote = VILLAGE.healWhole(c.name); return; }
    crystal.biomedical--;
    player.health[c.id] = Math.min(c.maxHealth, healthOf(c) + BIOMEDICAL_HEAL);
    sfx.play('heal');
    villageNote = thomasHub() ? nextLine(THOMAS_LINES.mended)(c.name) : VILLAGE.mended(c.name);
    save();
  }

  // One reanimation crystal brings back someone who fell, at half health.
  function raise(c) {
    crystal.reanimation--;
    fallen.delete(c);
    recruit(c); // back into the party if there is room
    player.health[c.id] = Math.ceil(c.maxHealth / 2);
    save();
    if (thomasHub()) {
      // The choir comes between his two pages, as they rise (Doug,
      // 2026-12-25), or on the way out if the pages are skipped before that.
      let sung = false;
      const sing = () => { if (!sung) sfx.play('choir'); sung = true; };
      villageNote = '';
      showPages({ title: THOMAS_LINES.title, speaker: 'thomas' }, THOMAS_LINES.raises(c.name), () => { sing(); setMode('village'); }, sing);
      return;
    }
    sfx.play('choir');
    villageNote = VILLAGE.rises(c.name);
  }

  function speakToRyman() {
    const next = story.reached('village');
    if (next) beginBeat(next, 'village');
    else showPages({ title: VILLAGE.ryman, speaker: 'ryman' }, [story.beat.reminder], () => setMode('village'));
  }

  // `from` names what it is, where its enemies carry crystal only the first time (see `looted`).
  function startLevel(built, from = null) {
    level = built;
    // A fight on Throme's burning map is under the burning sky (the road
    // north's backdrop), wherever it used to be under the green one.
    if (map === overworld && overworld.burning && level.backdrop === 'saigon') level.backdrop = 'burning';
    // And any area entered from it plays the burning map's own fight theme.
    if (map === overworld && overworld.burning && !level.music) level.music = 'burningArea';
    // And on Soltaris, Soltaris's.
    if (map === soltaris && !level.music) level.music = 'soltarisArea';
    world = new World(level, { debris, cover, hunter, bear, rat, shambler, insect, drone, squishy, toaster, roller, robot, soldier, turret, buggy, gravbike, carrier, scout, gan, walter: redman, walterCall, blade, seeker, creeper, sibling, free, builder, mender, fabricator, rigger });
    if (from) world.loot(crystal.looted[from] ??= []);
    numbers.clear();
    standoffRaw = crystal.raw;
    voice = null;
    voiceAt = 0;
    kneel = null;
    wipe = null;
    if (level.clanks) sfx.play('clanks'); // the tower: something up there, waking
    player.enterLevel(level.spawn);
    cameraX = cameraTarget();
    cameraY = cameraTargetY();
    setMode('level');
    fadeIn(); // every area opens from black
  }

  // ---- the buried lab ----
  // The hatch in the deep Sodam (overworld.js) has no handle on the outside.
  // With Malloc in the party, alive, he goes through it and opens it from
  // the inside, every time; without him it stays shut, and its pages hint
  // at who could: more plainly to a party that knows him. The lab is
  // level.js, buildMallocLab. At its far end is his file, which he has to be
  // there for: it shows its pages, puts the lights on, gives three
  // unidentified vials and clears the lab. Reached without him (he fell on the way) it
  // only says to come back with him. Doug's brief (2026-12-21): only Malloc
  // can open it, and the number on the door is the hint.
  const mallocHere = () => { const c = byId('malloc'); return party.includes(c) && !fallen.has(c); };
  let hatchOpened = false; // he has opened it already this session: a shorter page
  // FREE, in the lab's last room, wakes once somebody is well inside it and
  // Malloc is alive to be spoken to: the way back shuts, he talks, and the
  // fight is on (world.js, updateFree). Beaten, he lets go of the phase
  // control crystal, which Malloc puts on at once (it takes the place of an
  // ability he wears, or of a passive kind that is not the sapping crystal),
  // and the way back opens. If Malloc fell in the fight it goes with the
  // spares. Once beaten he is gone for good (`crystal.freed`, saved). Doug's brief
  // (2026-12-21): the boss, the crystal taken from him and put on there and
  // then, Malloc knowing by instinct what it does. The words are invented.
  const hasPhase = () => crystal.powers.phase > 0 || Object.values(crystal.equipped).some((kinds) => kinds.includes('phase'));
  function shutDen(shut) {
    const [x, y0, y1] = level.den.door;
    for (let y = y0; y <= y1; y++) level.set(level.fg, x, y, shut ? T.FAC_BLOCK : T.EMPTY);
    if (!shut) return;
    for (const b of world.beasts) if (b.kind === 'sibling' && b.x + b.w > x * TILE && b.x < (x + 1) * TILE) Object.assign(b, { x: x * TILE - b.w, hold: null }); // not in the door as it shuts
    if (world.golem) world.golem.state = 'gone'; // Burke calls him in after him
  }
  function wakeFree(b) {
    shutDen(true);
    level.den.file = level.terminal; // not while he is about
    level.terminal = null;
    showPages({ title: FREE.title, speaker: 'free' }, FREE.meets, () => {
      b.state = 'drift';
      b.timer = 0;
      setMode('level');
    });
  }
  function freeBeaten() {
    const c = byId('malloc');
    world.beasts = world.beasts.filter((b) => b.kind !== 'free');
    world.freeDown = 0;
    shutDen(false);
    level.terminal = level.den.file;
    crystal.freed = true;
    if (!hasPhase()) crystal.powers.phase++; // (the dev panel may have given it already)
    if (mallocHere() && crystal.powers.phase > 0) {
      const old = wornBy(c);
      const next = putOn(old, 'phase') || [old.includes('sapping') ? 'sapping' : old[0], 'phase'];
      dress(c, next);
      const spare = old.some((k) => !next.includes(k));
      showPages({ title: FREE.title, speaker: 'free' }, [...FREE.beaten, FREE.lifted + (spare ? FREE.makesRoom : '')], () => setMode('level'));
    } else showPages({ title: FREE.title, speaker: 'free' }, [...FREE.beatenAlone], () => setMode('level'));
  }
  function knockAtHatch(target) {
    if (mallocHere()) {
      const pagesOf = hatchOpened ? HATCH.again : HATCH.opens;
      hatchOpened = true;
      showPages({ title: HATCH.title, speaker: 'malloc' }, pagesOf, () => enterCity(target, true));
      return;
    }
    const known = recruited.has(byId('malloc'));
    showPages({ title: HATCH.title }, [...HATCH.shut, known ? HATCH.known : HATCH.unknown], () => setMode('overworld'));
  }

  // `opened`: past the buried lab's hatch.
  function enterCity(target, opened = false) {
    if (target.hatch && !opened) { knockAtHatch(target); return; }
    if (target.area === 'deck') { enterDeck(); return; }
    if (target.area === 'camp' && map === overworld) { enterCamp(target); return; }
    if (target.exit) { if (campAlert > 0 && !stoodDown()) breakOut(target); else leaveCamp(); return; }
    if (target.loot) { takeLoot(target); return; }
    // The command post rouses the camp, if nothing has yet.
    if (target.area === 'command' && map === campMap && !target.cleared && campAlert === 0) alertCamp();
    // Back to Gan, after a party was lost to him: straight into the fight.
    if (target.area === 'command' && map === campMap && story.beat.at === 'tent' && pagesRead) { enterCity(campMap.cityFor('tent')); return; }
    // Back to the tower at the port, or its roof, wherever a party was lost.
    if (target.area === 'port' && pagesRead && towerGoal()) { enterCity(map.cityFor(story.beat.at)); return; }
    if (target.storyOnly) {
      // A place with no area: going in is a beat of the story, if it is the
      // one the story is waiting for, and otherwise nothing. The command
      // post stays open until Gan has talked (see standDown), and the port
      // until the ships have landed (see "Walter").
      const next = story.reached(target.area);
      if (next) { if (target.area !== 'command' && target.area !== 'port') map.markCleared(target); map.parkAt(target); beginBeat(next); } else setMode('overworld');
      return;
    }
    city = target;
    ambush = false;
    // After the time skip a place on Throme's map may be a different area
    // from the one it was (Cisguard): `<area>After` in level.js, if there is one.
    const later = map === overworld && overworld.burning && AREAS[`${city.area}After`];
    startLevel((later || AREAS[city.area])(), later ? `${city.area}After` : city.area);
    if (level.den && crystal.freed) world.beasts = world.beasts.filter((b) => b.kind !== 'free'); // he has been and gone
  }

  // A patrol caught the party's vehicle: a bike on Throme, a group of
  // drones on Molunis. The party fights its way out on foot; getting off
  // either end of the street (or the stretch of sand) puts it back on the
  // map where it was. `street` forces one of the layouts; it is there for testing.
  function enterAmbush(bike = null, street = undefined, dir = null) {
    ambush = true;
    ambushBike = bike;
    ambushDir = dir; // the way the bike was heading, for the knock it gives on the way out (leaveAmbush)
    if (map === campMap) startLevel(buildCampAmbush(Math.random, campAlert), bike && `camp ${bike.id}`); // a foot patrol, in the encampment
    else if (map === soltaris) startLevel(buildSpotted()); // a searchlight, inside Soltaris
    else startLevel((map === molunis ? buildDroneAmbush : buildAmbush)(Math.random, street), bike && map === overworld ? `bike ${bike.id}` : null);
    ambushSize = ambushLeft();
  }
  const ambushLeft = () => world.beasts.length;

  // Back to the map. Killing more than half of the ambush party breaks the
  // patrol: the bike, or the group of drones, that sprang it does not come
  // back, and the vehicle is left where it was. Otherwise the patrol knocks
  // it aside and it blinks while the patrols leave it alone.
  function leaveAmbush() {
    const killed = ambushSize - ambushLeft();
    const broken = ambushBike && killed > ambushSize / 2;
    if (broken) {
      map.removeBike(ambushBike);
      (map === molunis ? dronesGone : map === campMap ? campGone : bikesGone).push(ambushBike.id);
      notice = { text: MAP.patrolBroken, ticks: NOTICE_TICKS };
      map.vehicle.invulnerable = 0;
    } else {
      if (ambushBike && map === campMap) alertCamp(); // it got away, and raises the alarm
      if (ambushDir !== null) map.recoil(ambushDir);
      if (map === campMap) campMap.vehicle.invulnerable = CAMP_GRACE;
      if (map === soltaris) soltaris.vehicle.invulnerable = LIGHT_GRACE;
    }
    ambushBike = null;
    ambushDir = null;
    setMode('overworld');
  }

  // ---- the encampment ----
  // Going into the Epsilon's encampment on Throme's map is first a beat of
  // the story (what the beacon shows: a camp behind a camouflage field).
  // After its pages, and every time it is gone into after that, the party
  // chooses: stage a raid, which is crossing the encampment's own map on
  // foot (camp.js), or wait, which is staying on Throme's map to come back
  // later. Inside, the way out leads back to Throme's map at the encampment.
  // The objective is the command post in the middle. Off the narrow ways
  // are the armoury and the infirmary, each gone into once for a page and
  // some unidentified crystal, and the jail (level.js, buildCampJail).
  //
  // A foot patrol that catches the party starts a fight in a lane between
  // the tents. Breaking it (killing more than half) takes it off the map
  // for good, as with the bikes. Getting away without breaking it alerts the
  // camp: another patrol comes out, up to all of them, and every patrol
  // jogs faster. The alert, the broken patrols and the places done with
  // are saved. Doug's brief (2026-11-17); the numbers are invented.
  const CAMP_GRACE = 90; // ticks the patrols leave the party alone after it comes out of somewhere
  const LOOT = { worn: 3, medical: 4 }; // the armoury's vials, and the infirmary's (seven until Doug, 2026-12-26)
  const CAMP_BEAT = BEATS.findIndex((b) => b.campPrompt);

  // The patrols out at the camp's alert level, less those broken, all at the
  // speed the alert gives them. Each comes out where its loop starts.
  function putOutPatrols() {
    campMap.bikes = [];
    if (stoodDown()) return;
    for (const p of campPatrols(campAlert, campGone)) campMap.addBike(p.path, p.start, p.id);
    campMap.patrolSpeed = CAMP_MAP.patrolSpeed + campAlert * ALERT_SPEED;
  }

  // A patrol got away: one more comes out (where there is one left to), and
  // they all go faster. The camp is only said to be alerted the first time.
  function alertCamp() {
    if (campAlert === 0) notice = { text: CAMP.alerted, ticks: NOTICE_TICKS };
    campAlert = Math.min(ALERT_MOST, campAlert + 1);
    const out = new Set(campMap.bikes.map((b) => b.id));
    for (const p of campPatrols(campAlert, campGone)) if (!out.has(p.id)) campMap.addBike(p.path, p.start, p.id);
    campMap.patrolSpeed = CAMP_MAP.patrolSpeed + campAlert * ALERT_SPEED;
  }

  // ---- Gan ----
  // Reaching the command post is a beat: Gan, who leads the scouts, will
  // not give up Walter, and the fight with him is in his tent (level.js,
  // buildCommandTent; world.js, EPSILON.gan). It cannot be left. He does
  // not die: he goes to his knees, as the last of the Epsilon in the street
  // did (see "the last of the Epsilon"), and the next beat is him talking.
  // A party lost to him goes out from the Village again, and going into the
  // command post again is straight back into the fight. Once he has talked
  // the camp stands down and the party is put back on Throme's map, with
  // the encampment cleared (nothing left to do there once the fighting
  // stops: Doug, 2026-11-22). The command post is done with then, and not
  // before. Standing down follows from the story, so it is not saved.
  const GAN_BEAT = BEATS.findIndex((b) => b.standsDown);
  const stoodDown = () => beatRead(GAN_BEAT);
  function standDown() {
    campMap.bikes = [];
    campMap.markCleared(campMap.cityFor('command'));
  }
  // The Sodam south of the city is on Throme's map once Gan has said where Walter went.
  const DESERT_BEAT = BEATS.findIndex((b) => b.opensDesert);

  // ---- Walter ----
  // Reaching the ancient port is a beat, and then straight into its tower
  // (level.js, buildTower), climbed floor by floor to the hatch at the top.
  // The top is a beat too: Walter, and then the fight with him on the roof
  // (buildTowerRoof; world.js, EPSILON.walter), which cannot be left. A
  // party lost in either goes out from the Village again, and going into
  // the port again is going back to where it was lost: the foot of the
  // tower, or the roof. Doug's brief (2026-11-22).
  //
  // Whenever someone in the party falls on the roof, Walter stops to laugh
  // (world.js, walterLaughs), which is the one who steps in's chance. If it
  // was the last of them, nobody steps in: he laughs on while the music
  // slows and the screen fades, very slowly, before the party is lost as
  // anywhere else (the wipe).
  //
  // He does not simply fall either. The blow that would kill him stops
  // everything (world.js, the finale): he goes to his knees, calls down one
  // last flashfire, and for a long moment nothing comes. Then it does, onto
  // him, and burns him away to cinders. The next beat is his laughter going
  // on after him, and the ships landing.
  const towerGoal = () => story.beat.at === 'tower' || story.beat.at === 'roof';
  const LANDING_BEAT = BEATS.findIndex((b) => b.landing);
  const LIFT_BEAT = BEATS.findIndex((b) => b.lifts);    // the ship leaves Throme
  const DOCK_BEAT = BEATS.findIndex((b) => b.docks);      // and docks at Soltaris
  // The port stays open from the beat that reaches it until the ships have
  // landed (a dev jump marks it done).
  function keepPortOpen() {
    const port = overworld.cityFor('port');
    if (towerGoal() && port.cleared) overworld.reopen('port');
  }
  let wipe = null; // { t } while the whole party lies dead on the roof and Walter laughs
  const WIPE_TICKS = 420, WIPE_LAUGH_EVERY = 100, WIPE_FADE_STEPS = 14;
  function updateWipe() {
    wipe.t++;
    world.update(player, view());
    numbers.update();
    if (wipe.t % WIPE_LAUGH_EVERY === 1) sfx.play('laugh');
    tick++;
    if (wipe.t < WIPE_TICKS) return;
    wipe = null;
    partyLost();
  }
  const wipeDark = () => (!wipe ? 0 : Math.ceil(Math.min(1, wipe.t / WIPE_TICKS) ** 1.5 * WIPE_FADE_STEPS) / WIPE_FADE_STEPS);

  // The finale: the view crosses to him and stays there, everything else
  // held still. When it is over (world.js, FINALE), the next beat.
  function updateFinale() {
    world.updateFinale();
    numbers.update();
    const f = world.finale, b = f.walter;
    const to = Math.max(0, Math.min(level.pixelWidth - VIEW_W, b.x + b.w / 2 - VIEW_W / 2));
    if (f.t > FINALE.freeze) cameraX += (to - cameraX) * 0.05;
    tick++;
    if (f.t === 1) music.play(null);
    for (const [at, sound] of FINALE.sounds) if (f.t === at) sfx.play(sound);
    if (f.t < FINALE.end) return;
    const next = story.reached(city.area);
    if (next) beginBeat(next); else setMode('overworld');
  }

  // ---- the ships ----
  // Once Walter is gone the Returners' ships come down round the port, one
  // after another, with the view on each, as they did on Molunis
  // (overworld.js, startRaid), except that nothing drives out of them. They
  // stay there. It follows from the story, so it is not saved: a game
  // loaded after has them already down.
  function shipsLand() {
    overworld.markCleared(overworld.cityFor('port'));
    overworld.startRaid();
    notice = { text: MAP.shipsLanding, ticks: NOTICE_TICKS };
  }

  // Then the party goes after one (the objective 'ship'), and while it
  // does the ships hunt the Orion with their buggies near the pad
  // (overworld.js, updateHunt). A buggy that catches it is a fight on foot
  // with no way out ("the raid", below). Driving into a ship's launch
  // tower is a fight across the pad to its foot (level.js, buildLaunch);
  // bringing down both its support beams topples it, and back on the map
  // the tower falls, the dust goes up, and a worm comes up under the ship
  // and takes it (overworld.js, the scenes). With one ship left, driving
  // into its tower or its hull is instead the fight to clear a way to the
  // foot of it (buildApproach), and then the Orion rams it, and the party
  // goes in through the breach (buildShip). The breach is a way back out,
  // and driving into the rammed ship again goes back in. The bridge is the
  // objective. Which ships are gone, and which was rammed, is saved.
  // Doug's brief (2026-12-19).
  const takingShip = () => story.beat.at === 'ship' && pagesRead;
  let portShip = null; // the ship whose tower or hull the party is fighting at
  function enterPort(ship) {
    portShip = ship;
    if (ship.rammed) { enterShip(ship); return; }
    ambush = false;
    city = { area: overworld.standing().length === 1 ? 'approach' : 'launch', inside: true };
    startLevel(AREAS[city.area]());
  }
  function enterShip(ship) {
    portShip = ship;
    ambush = false;
    // Out through the breach, the Orion is where it stopped, beside the hull.
    city = { area: 'ship', ...overworld.vehicleTile() };
    startLevel(AREAS.ship());
  }
  // Both beams down, or a way clear to the last ship: back on the map to see what comes of it.
  function leavePortFight() {
    const kind = level.kind;
    map = overworld;
    setMode('overworld');
    overworld.huntRespite();
    overworld.startScene(kind === 'launch' ? 'topple' : 'ram', portShip);
  }
  function sceneOver(kind) {
    if (kind === 'topple') {
      notice = { text: overworld.standing().length === 1 ? MAP.lastShip : MAP.shipEaten, ticks: NOTICE_TICKS };
      save();
    } else if (kind === 'crash') {
      helpArrives();
    } else if (kind === 'ram') {
      save();
      fadeThrough(() => enterShip(portShip));
    } else if (kind === 'opened') {
      doorOpened();
    } else if (kind === 'door') {
      notice = { text: SOLTARIS_WORDS.opened, ticks: NOTICE_TICKS };
    } else if (kind === 'undock') {
      fadeThrough(roundToB);
    } else if (kind === 'dock') {
      soltaris.scene = null;
      moor(otherSquad ? 'b' : 'a');
      const then = dockThen;
      dockThen = null;
      if (then) then(); else setMode('overworld');
    }
  }
  // ---- Thomas to the port ----
  // As soon as the ships are down: somebody in the party on never catching a
  // break, a dreadful noise out in the desert, and Thomas, coming in across
  // the sand in something he has put together out of salvage, with everyone
  // who was still at the Village. He clips a launch tower no ship stands by,
  // which goes over, skids on, and hits the control tower; a worm comes to
  // see about the noise, and wanders off (overworld.js, the scene 'crash').
  // Then a few words, and he is one of the party from then on: he joins it
  // if there is room, and goes out like anyone. The control tower is
  // Throme's hub now in place of the Village (overworld.js, leaveHeap): the
  // roster, crystal and healing, and where a new party goes out from. The
  // player is left in its menu, and the ships' bikes come out once they
  // leave it. It happens once, and is saved, after the words: a game left
  // before that starts it again. Doug's brief (2026-12-26), in place of a
  // second party (2026-12-25): two fights and going between them was too frantic.
  const helpDue = () => !helpCame && takingShip() && map === overworld && !!overworld.raid && !overworld.watching
    && !otherSquad && benched().includes(THOMAS);
  function helpComes() {
    letGoOfEverything();
    showPages({ title: ARRIVAL.title }, ARRIVAL.pages.map((page) => (typeof page === 'function' ? page(player.character.name) : page)), () => {
      setMode('overworld');
      overworld.startScene('crash', overworld.spec.raid.spare);
    });
  }
  function helpArrives() {
    const { crawlsOut, others, scene } = ARRIVAL, name = player.character.name;
    const more = benched().some((c) => c !== THOMAS);
    const said = [crawlsOut, ...(more ? [others] : []), ...scene].map((page) => (typeof page === 'function' ? page(name) : page));
    showPages({ title: ARRIVAL.title, speaker: 'thomas' }, said, () => {
      helpCame = true;
      const joins = recruit(THOMAS);
      overworld.parkAt(overworld.cityFor('port'));
      enterVillage(); // the port's
      if (joins) villageNote = ROSTER.joins(THOMAS.name);
      save();
    });
  }

  // What the map has for the game this tick: sounds, a scene over, a buggy
  // the worm has taken.
  // (And from Soltaris's map, the ship docking.)
  function watchThePort() {
    for (const name of map.sounds) sfx.play(name);
    map.sounds.length = 0;
    if (overworld.ate) { overworld.ate = 0; sfx.play('rush'); notice = { text: MAP.buggyEaten, ticks: NOTICE_TICKS }; }
    if (map.sceneDone) { const kind = map.sceneDone; map.sceneDone = null; sceneOver(kind); }
  }

  // ---- the voyage ----
  // With everyone aboard, the ship lifts off from the port (see "the
  // lift-off"). Then Throme falling away (voyage.js), Thomas and one of the
  // others on whether there is any point, a day's rest, and the ship's
  // hospital mending everyone, the fallen too. Then its bridge, as Jasper
  // (see "the bridge"), and once its records are read, Soltaris coming up
  // out of the dark, the ship docking in its clamp, and the party splitting
  // in two to cross it (see "splitting the party"). From the lift-off on
  // the party is on Soltaris's map as far as the game is concerned, though
  // only docked once the ship has come in. Doug's brief (2026-12-21).

  // ---- the lift-off ----
  // The bridge of the ship on the pad, Throme out of its windows. Whoever
  // had the last word (`pilot`) walks over to the navigation console in
  // the bow, works it for a few moments, and the land outside slides down out of
  // sight. Then the voyage. Doug's brief (2026-12-25), in place of flying to
  // the Village and leaving from there; the timings are invented. Ticks:
  const LIFT = { walk: 35, speed: 1.1, from: 33, works: 120, shakes: 45, accel: 0.0022, end: 0 };
  LIFT.console = DECK_PANELS[DECK_PANELS.length - 1][0]; - 1;                       // the tile to stand on: just short of it
  LIFT.there = LIFT.walk + Math.ceil((LIFT.console - LIFT.from) * TILE / LIFT.speed); // at the console
  LIFT.engines = LIFT.there + LIFT.works;                                         // they light, and the ship shakes
  LIFT.up = LIFT.engines + LIFT.shakes;                                           // and it leaves the ground
  LIFT.end = LIFT.up + 360;
  const LIFT_VIEW = 34 * TILE; // the console, and the bow it is in
  const LIFT_STRIDE = 9;       // pixels to a frame of the walk, as in player.js
  let lift = null;             // { t, who }: who is the one of level.npcs who walks
  // Whoever is on screen, unless that is Thomas, who has just been arguing with them: then anyone else alive.
  const pilot = () => (player.character === THOMAS && living().find((c) => c !== THOMAS)) || player.character;
  function liftOff() {
    const who = pilot();
    map = overworld;
    ambush = false;
    save(); // left during it, it starts again (resume)
    startLevel(buildDeck(rosterList().filter((c) => c !== who && !fallen.has(c)).map((c) => c.id), true));
    const walker = { who: who.id, x: LIFT.from * TILE, y: level.npcs.length ? level.npcs[0].y : level.consoles[0].y, facing: 1, frame: 0 };
    level.npcs.push(walker);
    lift = { t: 0, who: walker };
    cameraX = LIFT_VIEW;
    cameraY = 0;
    setMode('liftoff');
  }
  function updateLift() {
    const t = ++lift.t, { who } = lift;
    tick++;
    if (t > LIFT.walk && t <= LIFT.there) {
      const gone = Math.min((t - LIFT.walk) * LIFT.speed, (LIFT.console - LIFT.from) * TILE);
      who.x = LIFT.from * TILE + gone;
      who.frame = t === LIFT.there ? 0 : 1 + Math.floor(gone / LIFT_STRIDE) % 4;
    } else if (t > LIFT.there + 15 && t < LIFT.engines) {
      who.frame = Math.floor((t - LIFT.there) / 14) % 3 === 0 ? 0 : 6; // the arm out, and back
      if ((t - LIFT.there) % 42 === 28) sfx.play('rack');
    } else who.frame = 0;
    if (t === LIFT.engines) sfx.play('rumble');
    if (t === LIFT.up) { sfx.play('rumble'); music.play(null, { fadeOut: (LIFT.end - LIFT.up) / 60 }); }
    cameraY = t >= LIFT.engines && t < LIFT.up + 90 ? Math.floor(t / 3) % 2 : 0; // the shake
    if (t > LIFT.up) level.risen = LIFT.accel * (t - LIFT.up) ** 2 / 2;
  }
  function liftDone() {
    const taken = overworld.raid && overworld.raid.ships.find((s) => s.rammed && !s.flown);
    if (taken) overworld.flyAway(taken);
    lift = null;
    map = soltaris;
    beginBeat(story.reached('liftoff'));
  }

  // A cutscene, and then `then`.
  let voyageDone = null;
  function playVoyage(kind, then) {
    const port = overworld.cityFor('port'); // where the ship left Throme from
    voyage.start(kind, { x: port.x, y: port.y });
    voyageDone = then;
    letGoOfEverything();
    setMode('voyage');
  }

  // Into the clamp at Soltaris, out among the stars by airlock A, the view
  // on it, and `then` once the ship has come to rest. It docks at B later,
  // with the second party (see "splitting the party").
  let dockThen = null;
  function dockAtSoltaris(then) {
    fadeThrough(() => {
      map = soltaris;
      soltaris.props = [];
      docked = false;
      recallSquad();
      soltaris.parkAt(DOCKS.a.step);
      soltaris.vehicle.dir = 0;
      dockThen = then;
      soltaris.startScene('dock', { ...DOCKS.a.clamp, dir: DOCKS.a.dir });
      setMode('overworld');
    });
  }
  // The ship in its clamp: at A (`'a'`) until the second party has gone in at B, then at B (`'b'`) for good.
  function moor(at) {
    const d = DOCKS[at];
    soltaris.props = [{ img: ship, ...d.clamp, dir: d.dir }];
    soltaris.cityFor('docka').cleared = true; // only a name on the map: nothing to go into
    docked = true;
  }

  // Someone alive other than Thomas, to talk to him on the way up. If there
  // is nobody (the party was down to him), anyone else on the roster: the
  // ship's hospital has them on their feet by the time it matters.
  function pickTalker() {
    const others = living().filter((c) => c !== THOMAS);
    const pool = others.length ? others : [...recruited].filter((c) => c !== THOMAS);
    return pool.length ? pool[Math.floor(Math.random() * pool.length)].name : player.character.name;
  }

  // Everyone is alive again and whole: the ship's hospital, overnight.
  function hospital() {
    fallen.clear();
    applyCrystal();
    for (const c of recruited) player.health[c.id] = c.maxHealth;
    player.loadGuns();
    fellOnTheWay = [];
  }

  // ---- the bridge ----
  // On the way, a day aboard: the ship's bridge, as Jasper, with no fight
  // and nothing to attack or use (level.js, buildDeck). Everyone else alive
  // is standing about, and attack beside one of them is asking how they are
  // doing. Attack beside a console reads it: whichever console it is, it
  // shows the next of the three records, in order (text.js, DECK), and the
  // third is the end of the day. Doug's brief (2026-12-21).
  const JASPER = byId('jasper');
  const DECK_REACH = 14; // pixels from the middle of whoever is on screen to the middle of what they can use
  function enterDeck() {
    map = soltaris;
    city = soltaris.cityFor('deck');
    ambush = false;
    player.setCharacter(JASPER, world);
    const crew = rosterList().filter((c) => c !== JASPER && !fallen.has(c)).map((c) => c.id);
    startLevel(buildDeck(crew));
    for (const npc of level.npcs) {
      if (npc.who !== 'atlas') continue;
      npc.body = { x: npc.x + 8 - ATLAS.w / 2, y: npc.y - ATLAS.h, vx: 0, vy: 0, w: ATLAS.w, h: ATLAS.h, state: 'rest', heft: ATLAS };
      level.metal = [npc.body];
    }
    deckGrip = false;
  }
  const deckRead = () => level.consoles.filter((k) => k.read).length;
  // The console, or failing that the person, nearest whoever is on screen and in reach; or null.
  function deckNear() {
    const centre = player.x + player.w / 2;
    const nearest = (things, middle) => {
      let best = null;
      for (const t of things) {
        const d = Math.abs(centre - middle(t));
        if (d < DECK_REACH && (!best || d < best.d)) best = { d, t };
      }
      return best && best.t;
    };
    const k = nearest(level.consoles, (t) => t.x + TILE / 2);
    if (k) return { console: k };
    const p = nearest(level.panels || [], (t) => t.x + TILE / 2);
    if (p) return { panel: p };
    const n = nearest(level.npcs.filter((t) => !t.hurl), (t) => t.x + 8);
    return n ? { npc: n } : null;
  }
  function deckUse(near) {
    if (near.console) {
      // The medical station always has the kit. The others show the records in order.
      const k = near.console, fresh = !k.read;
      if (fresh && !k.kit) k.shows = level.consoles.filter((c) => c.read && !c.kit).length;
      k.read = true;
      const last = fresh && deckRead() === level.consoles.length;
      const then = () => (last ? fadeThrough(deckDone) : setMode('level'));
      if (k.kit) showPages({ title: DECK.kitTitle }, fresh ? DECK.kit : DECK.kitAgain, then); // once the kit is found, nothing more
      else showPages({ title: DECK.title }, DECK.consoles[k.shows], then);
      return;
    }
    if (near.panel) { showPages({ title: DECK.title }, DECK.panels[near.panel.says], () => setMode('level')); return; }
    const c = byId(near.npc.who);
    showPages({ title: c.name, speaker: c.id }, DECK.crew[c.id], () => setMode('level'));
  }
  // The easter egg again (see "swapping"): Atlas is the one thing aboard that
  // Jasper's telekinesis can take hold of (player.js, updateTelekinesis;
  // `level.metal`), from as far off as anything else. He is heavy: he swings
  // about in Jasper's grip, and is slow to get going and to stop. Let go of,
  // he is thrown at the aim. He comes down on his back, slides a little, gets
  // up as far as a crouch, stays there a second with something to say about
  // it (the next of DECK.hurled each time), and stands, facing where he came
  // from. As often as anyone likes, and he stays wherever he ends up. Doug's
  // brief (2026-12-29); the timing and the other lines are invented.
  const HURL = { gravity: 0.25, spin: 0.09, slide: 2, drag: 0.15, lie: 14, rise: 9, crouch: 60, words: 100 };
  const ATLAS = { w: 10, h: 28, throwSpeed: 5, pull: 0.012, sway: 0.92, lift: 14 }; // `pull` and `sway`: how he swings in the grip (world.js, swing)
  // Attack (where there is nothing in reach to use) or ability is held to
  // grab. Only a press made here counts: not the one that turned a page.
  let deckGrip = false;
  function updateHurl(npc) {
    const b = npc.body, hits = (x, y) => level.rectHitsSolid(x, y, b.w, b.h);
    if (b.state === 'held') {
      if (!npc.hurl || npc.hurl.phase !== 'held') npc.hurl = { phase: 'held', t: 0, angle: 0, line: '', words: 0 };
    }
    const h = npc.hurl;
    if (!h) return;
    const next = (phase) => { h.phase = phase; h.t = 0; };
    // Along by his speed, or off whatever is in the way: the walls, and the glass of the bow.
    const along = () => {
      if (!hits(b.x + b.vx, b.y)) { b.x += b.vx; return; }
      if (h.phase === 'fly') sfx.play('punch');
      b.vx *= -0.25;
    };
    h.t++;
    if (h.words > 0) h.words--;
    if (h.phase === 'held') {
      if (b.state === 'loose') {
        next('fly');
        h.line = DECK.hurled[(level.hurls || 0) % DECK.hurled.length];
        level.hurls = (level.hurls || 0) + 1;
        if (b.vx) npc.facing = -Math.sign(b.vx); // back first
      } else h.angle = Math.max(-0.6, Math.min(0.6, b.vx * 0.15)); // trailing as he swings
    } else if (h.phase === 'fly') {
      b.vy += HURL.gravity;
      h.angle += HURL.spin * b.vx;
      along();
      if (!hits(b.x, b.y + b.vy)) b.y += b.vy;
      else if (b.vy < 0) b.vy = 0;
      else {
        b.y = npc.y - b.h;
        b.vy = 0;
        b.vx = Math.sign(b.vx) * Math.min(Math.abs(b.vx), HURL.slide);
        sfx.play('crash');
        next('slide');
      }
    } else if (h.phase === 'slide') {
      along();
      b.vx = Math.sign(b.vx) * Math.max(0, Math.abs(b.vx) - HURL.drag);
      if (!b.vx && h.t >= HURL.lie) { b.x = Math.round(b.x); next('rise'); }
    } else if (h.phase === 'rise') {
      if (h.t >= HURL.rise) { next('crouch'); h.words = HURL.words; }
    } else if (h.phase === 'crouch') {
      if (h.t >= HURL.crouch) next('stand');
    } else if (!h.words) { npc.hurl = null; b.state = 'rest'; } // on his feet, and done complaining
    npc.x = b.x + b.w / 2 - 8;
  }
  function drawHurled(npc, camX) {
    const h = npc.hurl, b = npc.body, x = Math.round(npc.x - camX) + 8, y = Math.round(b.y + b.h);
    const air = h.phase === 'held' || h.phase === 'fly', down = h.phase === 'slide' || h.phase === 'rise';
    ctx.save();
    ctx.translate(x, y - SPRITE_H / 2);
    if (air) ctx.rotate(h.angle);
    if (npc.facing !== 1) ctx.scale(-1, 1);
    if (down) {
      // On his back, then half up: his frames of being knocked down, the other way about.
      const sheet = player.fallen[npc.who], w = sheet.width / 3;
      ctx.drawImage(sheet, (h.phase === 'slide' ? 2 : 1) * w, 0, w, SPRITE_H, -w / 2, -SPRITE_H / 2, w, SPRITE_H);
    } else {
      const frame = air ? AIR_FRAME : h.phase === 'crouch' ? CROUCH : IDLE_FRAME;
      ctx.drawImage(sprites[npc.who], frame * SPRITE_W, 0, SPRITE_W, SPRITE_H, -SPRITE_W / 2, -SPRITE_H / 2, SPRITE_W, SPRITE_H);
    }
    ctx.restore();
    if (h.phase === 'held') drawShimmer(ctx, Math.round(b.x - camX), Math.round(b.y), b.w, b.h, tick);
  }
  // What he has to say about it, over everybody.
  function drawHurlWords(camX) {
    for (const npc of level.npcs) {
      if (!npc.hurl || !npc.hurl.words) continue;
      const w = textWidth(npc.hurl.line), x = Math.round(npc.x + 8 - camX - w / 2);
      drawText(ctx, npc.hurl.line, Math.max(2, Math.min(VIEW_W - 2 - w, x)), npc.y - 42, '#ffd866');
    }
  }

  function deckDone() {
    const next = story.reached('deck');
    if (next) beginBeat(next); else setMode('overworld');
  }

  // ---- splitting the party ----
  // Docked at Soltaris, by airlock A, the party splits in two: everyone
  // alive goes in one or the other, one to four in each. Party A steps out
  // at A; then the ship takes party B round to the other end of the map and
  // docks by airlock B, and they step out there. The two work through
  // their halves toward the middle, and the second party mechanic from the
  // raid on Molunis takes over (see "the second party"), for good: P goes
  // back and forth between them. The game goes on with party B, where the
  // ship is. Doug's brief (2026-12-21).
  //
  // The party without Thomas has a leader, who carries the field crystal
  // kit found on the bridge (`kitHolder`): with them in the party, the
  // map's menu has them hand out crystal and heal with it, as Thomas does
  // (see "Thomas in the field"). Choosing someone on the split screen goes
  // round party A, party B, and leader of the party without Thomas
  // (Thomas only goes between A and B, and is shown leading his). A party can
  // be over four while people are moved about, but cannot set out like that.
  // Doug's brief (2026-12-21).
  let split = null; // { side: Map(character, 0 or 1), leader, at } while the party is being split
  function openSplit() {
    const everyone = rosterList().filter((c) => !fallen.has(c));
    const half = Math.ceil(everyone.length / 2);
    split = { side: new Map(everyone.map((c, i) => [c, i < half ? 0 : 1])), leader: null, at: 0 };
    pickLeader();
    recallSquad();
    map = soltaris;
    setMode('split');
  }
  const splitList = () => [...split.side.keys()];
  const splitGroup = (g) => splitList().filter((c) => split.side.get(c) === g);
  const splitFits = (g) => splitGroup(g).length >= 1 && splitGroup(g).length <= PARTY_SIZE;
  const splitReady = () => splitFits(0) && splitFits(1);
  // Thomas leads whichever party he is in, as far as the screen says: he sees
  // to crystal himself, without the kit (Doug, 2026-12-22).
  const splitLeads = (c) => c === THOMAS || c === split.leader;
  // The party the kit goes with: the one without Thomas (B, if he is somehow not there).
  const kitSide = () => (split.side.has(THOMAS) ? 1 - split.side.get(THOMAS) : 1);
  // The leader stays the leader while they are in the party without Thomas;
  // otherwise it is the first of that party.
  function pickLeader() {
    const g = splitGroup(kitSide());
    if (!g.includes(split.leader)) split.leader = g[0] || null;
  }
  function splitToggle(c) {
    if (c === THOMAS) split.side.set(c, 1 - split.side.get(c));
    else {
      // Round party A, party B, and leader; a step that would change nothing is passed over.
      const was = { side: split.side.get(c), lead: split.leader === c };
      const states = [{ side: 0, lead: false }, { side: 1, lead: false }, { side: kitSide(), lead: true }];
      let i = was.lead ? 2 : was.side;
      for (let tries = 0; tries < 3; tries++) {
        i = (i + 1) % 3;
        const next = states[i];
        split.side.set(c, next.side);
        if (next.lead) split.leader = c;
        else if (split.leader === c) split.leader = splitGroup(kitSide()).find((o) => o !== c) || c;
        pickLeader();
        if (split.side.get(c) !== was.side || (split.leader === c) !== was.lead) break;
      }
    }
    pickLeader();
  }
  function splitGo() {
    if (!splitReady()) return false; // the screen says why (renderSplit)
    const first = splitGroup(0), second = splitGroup(1);
    kitHolder = split.leader;
    split = null;
    aboard = second;
    // Party A in at A, and the ship pulls out of its clamp behind them
    // (Doug, 2026-12-21); then the screen fades, and it is coming in at B.
    party = first;
    player.setCharacter(first[0], world);
    soltaris.parkAt(DOCKS.a.step);
    soltaris.vehicle.dir = 0; // in from the south end, facing up the hall
    soltaris.props = []; // the scene draws the ship
    soltaris.startScene('undock', { ...DOCKS.a.clamp, dir: DOCKS.a.dir });
    setMode('overworld');
    return true;
  }
  // Then round to B with party B; A waits where it went in.
  let aboard = []; // party B, on the way round
  function roundToB() {
    const first = party, second = aboard;
    otherSquad = { party: first, character: first[0], tile: DOCKS.a.step, dir: 0 };
    soltaris.idle = { ...DOCKS.a.step, dir: 0, who: first[0].id };
    party = second;
    player.setCharacter(second[0], world);
    soltaris.props = [];
    soltaris.parkAt(DOCKS.b.step);
    soltaris.vehicle.dir = 2;
    dockThen = () => { notice = { text: MAP.splitUp, ticks: NOTICE_TICKS }; setMode('overworld'); };
    soltaris.startScene('dock', { ...DOCKS.b.clamp, dir: DOCKS.b.dir });
    setMode('overworld');
  }

  // ---- inside Soltaris ----
  // The map is soltaris.js: two halves, a party in each, and in each a run
  // of sections with blast doors between that only a release in the other
  // half opens. Pulling one shows the door opening (overworld.js, the
  // scenes), and at the first, the fourth and the last of the six Genesis
  // has something to say. At the fourth it says the other party is dead,
  // which is a lie: they have an answer to that the next time the player
  // goes over to them. Of the doors in the walls, the passages are fights
  // that can be entered and left by either end (level.js, buildPassage), the
  // offices are fights nobody has to have, with a cabinet of crystal at the
  // end (buildOffice), and the rest never open. A searchlight that finds the
  // party is a fight as well (buildSpotted). Reaching the chamber's
  // entryways with both parties is the objective. If either party is lost
  // the game is over, and the saved game is kept. Doug's brief (2026-12-21;
  // the doors, the offices, the releases: 2026-12-24).
  const LIGHT_GRACE = 200; // ticks the searchlights leave the party alone after a fight, or a passage
  const SQUAD_GRACE = 90;  // and after the player comes over to it from the other
  const FEINT_AT = 4;
  const releases = () => Object.keys(DOORS).length;
  const REGROUP_BEAT = BEATS.findIndex((b) => b.regroups);
  const entryFor = (half) => soltaris.cityFor(`entry_${half}`);
  // Attack on one of the places in there. Returns true if it was one.
  function useOnSoltaris(target) {
    if (target.flips) {
      pullRelease(soltaris, target.flips);
      sfx.play('rack');
      soltaris.startScene('door', DOORS[opens(target.flips)]);
    } else if (target.passage) {
      fadeThrough(() => enterPassage(target));
    } else if (target.office) {
      fadeThrough(() => {
        city = target;
        ambush = false;
        startLevel(buildOffice(target.office));
      });
    } else if (target.entry && story.index >= REGROUP_BEAT) {
      enterVillage();
    } else if (target.entry && soltaris.reached.includes(target.entry)) {
      city = target;
      atOverride();
    } else if (target.entry) {
      fadeThrough(() => {
        city = target;
        ambush = false;
        startLevel(buildOverride(target.entry));
      });
    } else return false;
    return true;
  }
  // The door has been shown opening, and the view is still on it: Genesis, if
  // it has anything to say, and then the view goes back to the party.
  function doorOpened() {
    const n = soltaris.thrown.length;
    const words = n === 1 ? GENESIS.first : n === FEINT_AT ? GENESIS.feint : n === releases() ? GENESIS.last : null;
    const goBack = () => { soltaris.scene.back = true; };
    if (n === FEINT_AT) soltaris.feint = 'told';
    save();
    if (words) showPages({ title: GENESIS.title }, words, () => { setMode('overworld'); goBack(); });
    else goBack();
  }
  // ---- the chamber ----
  // The two overrides are either side of the crystal chamber, and the way
  // to each is a fight with no let-up to a console (level.js,
  // buildOverride). The first party to hold one stays at it, and the other
  // has its own to reach, with Genesis pleading over the fight. With both
  // thrown the chamber opens, the parties are one again, and it is the hub
  // from then on: a last chance to identify, assign and heal, and to choose
  // who goes in. Then the inner chamber, and Genesis (buildCore; world.js,
  // CORE). There is no way out of there. If the whole party is lost, whoever
  // is left outside goes straight in, up to four, and it has back half of
  // what it had lost; if there is nobody, the game is over. Beaten, it is
  // the last beat ("who stays") and then the ending. The save is kept. Doug's brief (2026-12-21).
  function overrideOver(half) {
    if (!soltaris.overrides.includes(half)) soltaris.overrides.push(half);
    soltaris.markCleared(entryFor(half));
  }
  // At the console: hold it, or not yet. Both have to be held at once, so
  // holding one is for good: that party stays there, and the player goes on
  // with the other. Not yet is back out to the map, with the way to the
  // console clear from then on. While a release on this side is not pulled
  // the others could never get to theirs, so it cannot be held until it is.
  // Doug's brief (2026-12-24), so that no party is free to be lost after its
  // override is thrown; the way staying clear and the check are invented.
  function atOverride() {
    const half = city.entry, W = SOLTARIS_WORDS, last = soltaris.overrides.length === 1;
    if (!soltaris.reached.includes(half)) soltaris.reached.push(half);
    soltaris.parkAt(city);
    const shutIn = !last && Object.keys(DOORS).some((id) => id[0] === half && !soltaris.thrown.includes(id));
    const wait = { label: shutIn ? W.fetch : W.wait, run: () => { soltaris.vehicle.invulnerable = LIGHT_GRACE; setMode('overworld'); } };
    choice = {
      title: city.name, text: shutIn ? W.shutIn : last ? W.holdLast : W.holdFirst, at: 0,
      items: shutIn ? [wait] : [{ label: W.hold, run: holdOverride }, wait],
    };
    setMode('choice');
  }
  function holdOverride() {
    sfx.play('rack');
    overrideOver(city.entry);
    const next = soltaris.overrides.length === 2 && story.reached('chamber');
    if (next) { beginBeat(next); return; }
    showPages({ title: player.character.name, speaker: player.character.id }, GENESIS.held(player.character.name), () => {
      switchSquad();
      notice = { text: SOLTARIS_WORDS.oneLeft, ticks: NOTICE_TICKS };
      setMode('overworld');
    });
  }
  // Everyone is together in the chamber: everything on the map is open, and either override is the way in to it.
  function regroup() {
    for (const id of Object.keys(DOORS)) pullRelease(soltaris, id, true);
    for (const half of ['a', 'b']) {
      overrideOver(half);
      soltaris.reopen(entryFor(half).area).prompt = MAP.visit;
    }
    recallSquad();
    if (!soltaris.cityUnderVehicle()?.entry) soltaris.parkAt(entryFor('b'));
  }
  // ---- who stays ----
  // Genesis is beaten, and somebody has to cast the anti-crystal into the
  // core and not get out. Everyone alive is there, those who waited outside
  // too. With two or more, all but one of them offer, and the first alive
  // in FAREWELL.settles (text.js: Jasper, Thomas, Atlas, Michael, Malloc,
  // Burke, Judas) settles it and stays. The others say goodbye and leave in
  // the ship (voyage.js, 'depart'). Nobody knows what it will do, so whoever
  // stayed gives them more than the day it takes to be down on Throme, and
  // then it is cast. With only one left alive there is no argument and no
  // waiting. Then the ending, with whoever
  // got away on the hill, which can be nobody. Nothing of it is saved: a
  // game left part way, or carried on after the ending, starts the beat
  // again. Doug's brief (2026-12-21).
  function whoStays() {
    const alive = living();
    if (alive.length < 2) {
      const name = (alive[0] || player.character).name;
      castIn(FAREWELL.alone.map((page) => page(name)), []);
      return;
    }
    const order = Object.keys(FAREWELL.settles).map(byId);
    const stays = order.find((c) => alive.includes(c));
    const others = alive.filter((c) => c !== stays);
    // The offers go up the same order, so that whoever counts for most speaks last.
    const rank = (c) => (order.includes(c) ? order.indexOf(c) : order.length);
    others.sort((a, b) => rank(b) - rank(a));
    const says = (c, text) => ({ title: c.name, speaker: c.id, text });
    const goodbyes = [...others].reverse().map((c) => FAREWELL.goodbyes[c.id](stays.name));
    const partings = [];
    for (let left = Math.ceil(goodbyes.length / FAREWELL.goodbyesToAPage); left > 0; left--) { // spread evenly, so none is alone on a last page
      partings.push({ title: FAREWELL.goodbyeTitle, text: goodbyes.splice(0, Math.ceil(goodbyes.length / left)).join('\n\n') });
    }
    showPages({ title: FAREWELL.title }, [
      ...(alive.some((c) => !party.includes(c)) ? [FAREWELL.gather] : []),
      FAREWELL.argue,
      ...others.map((c) => says(c, FAREWELL.offers[c.id])),
      says(stays, FAREWELL.settles[stays.id]),
      ...partings,
      says(stays, FAREWELL.leave(stays.name)),
    ], () => playVoyage('depart', () => castIn(FAREWELL.cast.map((page) => page(stays.name)), others)));
  }
  // Into the core with it, and then the ending, with `survivors` on the hill.
  function castIn(texts, survivors) {
    showPages({ title: FAREWELL.castTitle }, [...texts, ...FAREWELL.after], () => {
      playEnding(0, survivors);
      endingFrom = 'start';
    });
  }

  let coreMet = false; // it has said its piece this session
  function enterCore() {
    const go = () => fadeThrough(() => {
      city = soltaris.cityFor('core');
      ambush = false;
      startLevel(buildCore());
    });
    if (coreMet) { go(); return; }
    coreMet = true;
    showPages({ title: GENESIS.title }, GENESIS.meets, go);
  }
  // A line of Genesis's across the foot of the screen, over a fight.
  let voice = null; // { text, ticks }
  const say = (text) => { voice = { text, ticks: 200 }; };
  let voiceAt = 0; // how many of the lines of this fight have been said
  function genesisTalks() {
    if (voice && --voice.ticks <= 0) voice = null;
    if (level.kind === 'override' && soltaris.overrides.length === 1) {
      const lines = GENESIS.pleads;
      if (voiceAt < lines.length && player.x > level.pixelWidth * (voiceAt + 1) / (lines.length + 1)) say(lines[voiceAt++]);
    } else if (level.kind === 'core') {
      const core = world.core(), at = core ? world.corePhase(core) + 1 : 0;
      if (at > voiceAt) { voiceAt = at; say(GENESIS.weakens[at - 1]); }
    }
  }

  function enterPassage(target) {
    city = target;
    ambush = false;
    startLevel(buildPassage(target.passage, target.right));
    if (target.right) player.facing = -1;
  }
  // Out of a passage by its left or its right end: up onto the map there.
  function leavePassage(left) {
    const end = city.right === !left ? city : soltaris.cityFor(city.far);
    soltaris.parkAt(end);
    soltaris.vehicle.invulnerable = LIGHT_GRACE;
    setMode('overworld');
  }

  // Out of an office, by either end: back to its door. It was finished when
  // its cabinet went over (see below), if it did; otherwise it is all there
  // again for the next time.
  function leaveOffice() {
    soltaris.parkAt(city);
    soltaris.vehicle.invulnerable = LIGHT_GRACE;
    setMode('overworld');
  }

  // ---- Thomas in the field ----
  // With Thomas in the party, wherever it is, the map's menu has him see to
  // crystal there and then: identify it, hand it out and heal with it, as
  // at a hub, for those in the party (not raising the fallen: they are at
  // a hub). Doug's brief (2026-12-21), for the two parties at Soltaris, and
  // so for Molunis and everywhere else he goes out.
  let fieldFrom = null; // the hub there was before
  const thomasAlong = () => party.includes(THOMAS) && !fallen.has(THOMAS);
  // Whoever carries the field crystal kit, in the party, when Thomas is not: the same, but no identifying.
  const kitAlong = () => !!kitHolder && party.includes(kitHolder) && !fallen.has(kitHolder) && !thomasAlong();
  function openField(kit = false) {
    fieldFrom = hub;
    hub = kit ? { area: 'field', name: kitHolder.name, kit: true } : FIELD;
    villageChoice = 0;
    villageNote = '';
    rosterOpen = healOpen = assignOpen = false;
    setMode('village');
  }
  // Out of a hub's menu, or Thomas's.
  function leaveHub() {
    if (inField()) hub = fieldFrom;
    else if (atPort()) overworld.huntRespite(); // the ships' bikes do not catch it on the doorstep
    setMode('overworld');
  }

  // The encampment on Throme's map: the beat the first time, then the choice.
  function enterCamp(target) {
    const next = story.reached(target.area);
    overworld.parkAt(target);
    if (next) beginBeat(next);
    else if (beatRead(CAMP_BEAT)) openCampChoice();
    else setMode('overworld');
  }

  // Raid now, or wait. Going back (the secondary button) is waiting.
  let choice = null; // { title, text, items: [{ label, run }], at } while the choice is up
  function openCampChoice() {
    choice = {
      title: CAMP.title, text: CAMP.question, at: 0,
      items: [{ label: CAMP.raid, run: () => fadeThrough(enterCampMap) }, { label: CAMP.wait, run: () => setMode('overworld') }],
    };
    setMode('choice');
  }

  // Into the encampment by the gap in its field, with its patrols where their loops start.
  function enterCampMap() {
    map = campMap;
    campMap.parkAt(CAMP_MAP.start);
    campMap.vehicle.dir = 0;
    campMap.vehicle.invulnerable = CAMP_GRACE;
    putOutPatrols();
    setMode('overworld');
  }

  // Out by the gap, onto Throme's map at the encampment. Once the command
  // post has been reached the encampment is done with: it is cleared on the
  // map, and cannot be gone into again.
  function leaveCamp() {
    fadeThrough(leaveCampNow);
  }
  function leaveCampNow() {
    map = overworld;
    const camp = overworld.cityFor('camp');
    if (campMap.cityFor('command').cleared) overworld.markCleared(camp);
    overworld.parkAt(camp);
    setMode('overworld');
  }

  // Once the camp is alerted, the way out is held (level.js,
  // buildCampBreakout): a fight that cannot be left except by its far end,
  // once every Epsilon in it is down, and that end is out of the camp.
  function breakOut(target) {
    city = target;
    ambush = false;
    startLevel(buildCampBreakout(Math.random, campAlert), 'breakout');
  }

  // The armoury or the infirmary: a page, and its crystal, once.
  function takeLoot(target) {
    const vials = LOOT[target.loot];
    crystal.raw += vials;
    crystal.sorted[target.loot] += vials;
    campMap.markCleared(target);
    campMap.parkAt(target);
    save();
    showPages({ title: PLACES[target.area] }, CAMP[target.area], () => { // the map only calls it a marked tent
      campMap.vehicle.invulnerable = CAMP_GRACE;
      setMode('overworld');
    });
  }

  // The hauler ran into a raiding party's buggy on the Molunis map (see
  // "the raid" in overworld.js). The fight is on foot; it is won by
  // destroying the buggy and killing every soldier with it, which takes it off
  // the map and brings the next out of its ship. Walking out of either end
  // before then leaves it on the map, still going (whole again, whatever
  // was done to it), and it cannot be caught again for a moment. When the last one is
  // destroyed the story moves on. A buggy can run into the other party too:
  // the player goes over to them for the fight, and back after it (pullIn).
  let raidBuggy = null; // the one being fought
  const RAID_STARTS_AT = 0.7; // the ships come when the hauler is this fraction of planetary defence's distance from the concourse
  function enterRaid(buggy) {
    ambush = false;
    raidBuggy = buggy;
    // At the port on Throme: on the concrete or the sand, whichever the Orion was caught on (level.js, buildRaid).
    startLevel(buildRaid(Math.random, map === overworld ? (overworld.onConcrete() ? 'pad' : 'sand') : 'molunis'));
  }

  function leaveRaid(won) {
    const buggy = raidBuggy;
    raidBuggy = null;
    if (pulledIn) { pulledIn = false; if (otherSquad) switchSquad(); }
    if (map === overworld) {
      // At the port there is no leaving: it was won. Its ship sends another before long.
      if (buggy && overworld.raid) overworld.removeBuggy(buggy); // (none, for a fight started from the dev tools)
      overworld.huntRespite();
      notice = { text: MAP.buggyBroken, ticks: NOTICE_TICKS };
      setMode('overworld');
      return;
    }
    if (won) {
      molunis.removeBuggy(buggy);
      notice = { text: MAP.raidBroken, ticks: NOTICE_TICKS };
      const next = molunis.raidOver() && story.reached('defend');
      if (next) { recallSquad(); beginBeat(next); return; }
    } else buggy.cool = RAID_FLED_COOL;
    setMode('overworld');
  }

  // ---- the second party ----
  // Once the ships are down a second party goes out from the concourse by
  // itself, in a hauler of its own: whoever is waiting there, up to four of
  // them (Thomas first, then the first others). It stands in the airlock's
  // door, the tile the buggies are making for, so that they have to get
  // through it (sendGuard; Doug, 2026-12-24: the player used to have to
  // send it). P goes back and forth between the two, each with its own
  // people and its own hauler; the one the player is not with waits where it
  // was left, and only a buggy running into it touches it (pullIn). If
  // nobody was waiting when the ships came down, but somebody is later, P
  // sends them out. When the raid is over the party the player is with
  // carries on, and the other goes back to waiting at the concourse. Like
  // the raid, none of this is saved.
  //
  // At Soltaris the party is split in two from the start, and stays so
  // (see "splitting the party"): P goes back and forth between them there
  // too, and the other one is saved.
  const canDispatch = () => (defending() && map === molunis && !!molunis.raid && (!!otherSquad || benched().length > 0))
    || (map === soltaris && !!otherSquad && !soltaris.overrides.length); // a party holding its override stays at it

  // Whoever is waiting at the hub, as a second party. Thomas goes with the first, whoever else is waiting.
  const waitingParty = () => benched().sort((a, b) => (b === THOMAS) - (a === THOMAS)).slice(0, PARTY_SIZE);

  // The second party sets out, and stands where the raiders are going.
  function sendGuard() {
    const guard = waitingParty();
    if (otherSquad || !guard.length) return;
    const tile = { ...molunis.raid.target };
    otherSquad = { party: guard, character: guard[0], tile, dir: 1 };
    molunis.idle = { ...tile, dir: 1, who: guard[0].id };
    notice = { text: MAP.secondParty, ticks: NOTICE_TICKS, then: guard.includes(THOMAS) ? MAP.thomasGoes : null };
  }

  // A buggy has run into the party the player is not with: over to them for the fight.
  let pulledIn = false;
  function pullIn() {
    pulledIn = true;
    switchSquad();
  }

  function switchSquad() {
    const m = map, o = m.vehicle;
    const mine = { party, character: player.character, tile: m.vehicleTile(), dir: o.dir };
    const first = !otherSquad;
    const theirs = otherSquad || { party: waitingParty(), character: null, tile: hubOf(m), dir: 1 };
    otherSquad = mine;
    party = theirs.party;
    player.setCharacter(theirs.character || party[0], world);
    m.parkAt(theirs.tile);
    o.dir = theirs.dir;
    m.idle = { x: mine.tile.x, y: mine.tile.y, dir: mine.dir, who: mine.character.id };
    if (m.worm) m.worm.seen = null; // it goes after them now, from where they are
    if (m === soltaris) {
      o.invulnerable = SQUAD_GRACE;
      if (soltaris.feint === 'told') soltaris.feint = 'seen'; // so much for that: nobody has to say so (Doug, 2026-12-22)
    }
    notice = { text: !first ? MAP.otherParty : party.includes(THOMAS) ? MAP.thomasGoes : MAP.secondParty, ticks: NOTICE_TICKS };
  }

  // The other party stands down: its people are waiting at the concourse again.
  function recallSquad() {
    otherSquad = null;
    for (const m of [molunis, soltaris]) m.idle = null;
  }

  // A raiding party reached the concourse: the game is over. The saved game
  // is kept (it was made before the buggy got there, and a raid is not
  // saved), so carrying on from the title screen starts the raid again.
  let gameOverCaption = GAME_OVER.caption;
  function concourseFallen() {
    gameOverCaption = GAME_OVER.concourse;
    setMode('gameover');
  }

  // Out of an area by the way the party came in (Saigon, from either of its
  // stages). Nothing is cleared and the story does not move: the party is
  // back on the map at the place, and going in again starts it from the
  // beginning, with everyone in it back.
  function leaveArea() {
    if (!city.inside) map.parkAt(city);
    setMode('overworld');
  }

  // Out of a ruin, by either end. If the cache was opened the ruin is done:
  // it cannot be entered again. Crystal left lying inside is lost.
  // A ruin with someone in it is done once they have been rescued.
  function leaveRuin() {
    if (world.rescue && world.rescue.done) {
      map.markCleared(city);
      notice = { text: level.emptied || MAP.ruinEmptied, ticks: NOTICE_TICKS };
    } else if (world.cache && world.cache.open) {
      map.markCleared(city);
      notice = { text: MAP.ruinPickedClean, ticks: NOTICE_TICKS };
    }
    map.parkAt(city);
    if (map === campMap) campMap.vehicle.invulnerable = CAMP_GRACE; // out of the jail, not straight into a patrol
    setMode('overworld');
  }

  // ---- hunted ----
  // After the party has spoken to the Scaper at Cisguard the second time,
  // the Epsilon come for it on the way back to the Village. Once the Orion
  // is a few rows south of the belt a skiff appears somewhere out of sight
  // and runs it down (overworld.js, spawnChaser): that is the objective
  // 'caught', and it starts the beat with the Epsilon's offer and then the
  // fight in the street (level.js, buildStandoff). If the party is lost in
  // the fight and another goes out from the Village, the objective is still
  // the fight, and the skiff comes straight for the new party wherever it
  // is. The skiff is not saved: it follows from the story.
  const HUNT_ROWS_PAST_BELT = 4;
  const hunted = () => pagesRead && map === overworld && overworld.burning && (story.beat.at === 'caught' || story.beat.at === 'standoff');
  function updateHunt() {
    if (!hunted()) { overworld.chaser = null; return; }
    if (overworld.chaser) return;
    const belt = overworld.spec.belt;
    if (story.beat.at === 'caught' && overworld.vehicleTile().y < belt.top + belt.rows + HUNT_ROWS_PAST_BELT) return;
    overworld.spawnChaser();
    notice = { text: MAP.hunted, ticks: NOTICE_TICKS };
  }
  // The skiff has reached the Orion.
  function caughtBySkiff() {
    const next = story.reached('caught');
    fadeThrough(() => { if (next) beginBeat(next); else enterCity(overworld.cityFor('standoff')); });
  }

  // ---- the sandworm ----
  // Out in the deep Sodam a worm hunts the Orion (overworld.js,
  // updateWorm). The first time the sign of one shows in a session, the map
  // says so. If it swallows the Orion the party fights its way out of it on
  // foot (level.js, buildWorm): there is no way back out of the mouth, and
  // the way out is through three knots of muscle, each opening when the
  // membrane on it is broken. Past the last, the party is back on the
  // sand where it was swallowed, with a moment's grace. Nothing of it is
  // saved: a game saved inside goes back on the map, as every area does.
  const WORM_GRACE = 180;   // ticks the worm leaves the Orion alone after
  let wormNoticed = false;
  function watchForWorm() {
    const w = overworld.worm;
    if (map !== overworld || !w) return;
    if (!wormNoticed && !notice) { wormNoticed = true; notice = { text: MAP.wormSign, ticks: NOTICE_TICKS }; }
    if (w.burst) { w.burst = false; sfx.play('boom'); }
  }
  // Swallowed: everything on the map holds still while the mouth closes
  // over the Orion and drags it down (overworld.js, drawGulp), and then the
  // fade into the gut.
  let gulping = false;
  function swallowed() {
    gulping = true;
    sfx.play('rush');
  }
  function updateGulp() {
    if (!overworld.gulp()) return;
    gulping = false;
    fadeThrough(enterWorm);
  }
  function enterWorm() {
    gulping = false;
    overworld.worm = null; // it has swallowed the Orion, and is gone from the map
    ambush = false;
    ambushBike = null;
    ambushDir = null;
    city = { area: 'worm' };
    startLevel(buildWorm(), 'worm');
  }
  function leaveWorm() {
    map = overworld;
    overworld.vehicle.invulnerable = WORM_GRACE;
    overworld.worm = null;
    notice = { text: MAP.wormOut, ticks: NOTICE_TICKS };
    setMode('overworld');
  }

  // ---- the last of the Epsilon ----
  // The fight in the street has no way out and ends when the last of the
  // Epsilon is beaten. He does not die: he falls to his knees (world.js,
  // kneel). In the street (`lastTalks`) he then stays there until the player
  // goes up to him and presses attack, so that there is time to pick up what
  // the others dropped (Doug, 2026-12-29); Gan, in his tent, does not wait.
  // Then nobody is in control: whoever is on screen comes to rest,
  // the view sweeps across to him and stays, and the screen fades out
  // slowly. Whatever crystal is still lying about is picked up. One vial of what the Epsilon dropped
  // is the beacon, but it stays in the count of unidentified crystal, and
  // nothing says so, until Thomas sees it (see "the beacon"). If nothing
  // was dropped at all, a vial is added, so that there is one for him to
  // find. Then the next beat: he talks.
  const KNEEL_SWEEP = 90, KNEEL_HOLD = 50, KNEEL_FADE = 150; // ticks: the view crossing to him, resting on him, and the fade
  const KNEEL_FADE_STEPS = 10;
  const NOBODY = { aim: null, aimScreen: null, pressed: {} }; // an input with nothing held
  let kneel = null;        // { t } while that scene plays
  const TALK_REACH = 24, TALK_WAIT = 40; // pixels from him, and ticks after he goes down, so that a last swing at him is not taken for it
  const waitsForTalk = () => !!level && level.lastTalks && !!world.kneeler && !kneel && mode === 'level';
  function canTalk() {
    if (!waitsForTalk() || player.dead || swap || world.tick - world.kneltAt < TALK_WAIT) return false;
    const b = world.kneeler;
    return Math.abs(b.x + b.w / 2 - player.x - player.w / 2) <= TALK_REACH && Math.abs(b.y + b.h - player.y - player.h) <= TALK_REACH;
  }
  // Over him while he waits: what to press, for somebody in reach, and
  // otherwise an arrow, at the edge of the screen if he is off it.
  function drawKneelerMark(camX) {
    if (!waitsForTalk()) return;
    const b = world.kneeler, x = Math.round(b.x + b.w / 2 - camX), y = Math.round(b.y) - 8;
    if (canTalk()) {
      if (Math.floor(tick / 30) % 2 === 0) drawText(ctx, DECK.talk, Math.max(2, Math.min(VIEW_W - 2 - textWidth(DECK.talk), Math.round(x - textWidth(DECK.talk) / 2))), y - 4, '#d8ffe0');
      return;
    }
    ctx.fillStyle = '#d8ffe0';
    const bob = Math.floor(tick / 15) % 2;
    if (x < 0 || x > VIEW_W) for (let i = 0; i < 6; i++) ctx.fillRect(x < 0 ? 4 + bob + i : VIEW_W - 5 - bob - i, y + 8 - i, 1, 1 + i * 2);
    else for (let i = 0; i < 5; i++) ctx.fillRect(x - i, y - i + bob, 1 + i * 2, 1);
  }
  let standoffRaw = 0;     // unidentified crystal held when the level began
  function updateKneel() {
    kneel.t++;
    player.update(NOBODY, world);
    world.update(player, view());
    numbers.update();
    crystal.raw += world.crystalFound;
    world.crystalFound = 0;
    const b = world.kneeler;
    const to = Math.max(0, Math.min(level.pixelWidth - VIEW_W, b.x + b.w / 2 - VIEW_W / 2));
    cameraX += (to - cameraX) * 0.06;
    tick++;
    if (player.dead) { kneel = null; return; } // it cannot happen, but nothing should hang on that
    if (kneel.t < KNEEL_SWEEP + KNEEL_HOLD + KNEEL_FADE) return;
    crystal.raw += world.crystals.length;
    world.crystals = [];
    if (level.kind === 'standoff' && crystal.raw === standoffRaw) crystal.raw++; // one of them is the beacon, though nobody knows it yet: there has to be one
    kneel = null;
    const next = story.reached(city.area);
    if (next) beginBeat(next); else setMode('overworld');
  }
  // How dark the fade is, 0 to 1, in steps.
  const kneelDark = () => (!kneel ? 0 : Math.ceil(Math.max(0, Math.min(1, (kneel.t - KNEEL_SWEEP - KNEEL_HOLD) / KNEEL_FADE)) * KNEEL_FADE_STEPS) / KNEEL_FADE_STEPS);

  // A flashfire caught the Orion in the burning belt. Everyone aboard loses
  // a point of health, but it never kills: nobody dies on the map.
  function flashfire() {
    for (const c of party) {
      const left = Math.max(1, healthOf(c) - FLASHFIRE_DAMAGE);
      tally.taken += healthOf(c) - left;
      player.health[c.id] = left;
    }
    notice = { text: MAP.flashfire, ticks: NOTICE_TICKS };
  }

  // The Orion reached the shut-down line. If Cisguard is on the map the
  // Scapers switch the Orion off and the party walks: the road north, then
  // Cisguard itself. A party that has walked the road already (and then
  // loaded a saved game) goes straight to Cisguard.
  function reachLine() {
    const cisguard = overworld.cityFor('cisguard'), road = overworld.cityFor('road');
    if (!cisguard.revealed) notice = { text: MAP.lineClosed, ticks: NOTICE_TICKS };
    else if (road.cleared) enterCity(cisguard);
    else showPages({ title: road.name }, LINE_PAGES, () => enterCity(road));
  }

  // Through the gate, either way: to Molunis once, and back once, after the
  // Forge has made the anti-crystal (Doug, 2026-12-24; the party could go to
  // and fro before). Both are beats of the story.
  function takeGate() {
    if (map === overworld) {
      map = molunis;
      beginBeat(story.reached('gate'));
    } else if (map === molunis) {
      const next = story.reached('home'); // the trip that is the time skip
      if (!next) return;
      map = overworld;
      overworld.parkAt(overworld.cityFor('saigon'));
      beginBeat(next);
    }
  }

  // The one trip to Molunis, seen from the side (gatescene.js), and then
  // `then`. Whoever is on screen goes first, then the rest of the party,
  // then everyone else alive: the whole roster goes to Molunis.
  let gateDone = null;
  function playGateScene(then) {
    gateScene.start([player.character, ...party.filter((c) => c !== player.character), ...benched()]);
    gateDone = then;
    letGoOfEverything();
    setMode('gate');
  }

  // Whoever was on screen is gone for good. It counts, and is saved, at
  // once; then the body goes down and lies there for two seconds, with
  // everything else going on round it, before anything covers the screen
  // (player.js, startFall; Doug, 2026-12-25). Down a pit there is nothing to
  // see, and no wait.
  function characterDied() {
    const dead = player.character;
    player.startFall();
    if (guarded(dead)) {
      player.health[dead.id] = 1;
      downed.add(dead);
    } else {
      fallen.add(dead);
      party = party.filter((c) => c !== dead);
      fellOnTheWay.push(dead);
    }
    if (standing().length) save();
    if (level.kind === 'walter') world.walterLaughs(); // see "Walter"
  }

  // They have lain there long enough. The player picks who carries on, or
  // the party is lost if nobody is left.
  function afterTheFall() {
    const dead = player.character;
    if (standing().length) {
      if (level && level.kind === 'walter' && mode === 'level') world.walterLaughs(); // and goes on laughing as the next steps in
      menu.show(dead, true, !fallen.has(dead));
    } else if (level && level.kind === 'walter' && mode === 'level' && !wipe) {
      // The last of them, on the roof: see "Walter".
      wipe = { t: 0 };
      world.walterLaughs(true);
      music.slowDown(WIPE_TICKS / 60);
      letGoOfEverything();
    } else partyLost();
  }

  // Everyone in the party has fallen, or is down (`guarded`). Who can go out
  // as a new party: whoever is waiting, but not Thomas if he is down, or once he
  // has stayed behind at the Village (he goes on running the hub). If he is
  // the only one left, nobody goes.
  function partyLost() {
    pulledIn = false;
    const down = new Set(downed);
    const replacements = () => living().filter((c) => !down.has(c) && !(otherSquad && otherSquad.party.includes(c)) && !(c === THOMAS && thomasSalvaging()));
    if (level && level.kind === 'core' && mode === 'level' && replacements().length) {
      // The next group goes straight in, and Genesis has back half of what it had lost ("the chamber").
      party = replacements().slice(0, PARTY_SIZE);
      world.coreRecovers();
      voiceAt = world.corePhase(world.core()) + 1;
      say(GENESIS.mends);
      startSwap(party[0], true);
      save();
    } else if (map === soltaris && otherSquad) {
      // Inside Soltaris one party is no use without the other ("inside Soltaris").
      gameOverCaption = GAME_OVER.soltaris;
      setMode('gameover');
    } else if (replacements().length) {
      if (visitStillToCome()) visitForfeited = true; // no scene for losing: see "back at the Village"
      // The whole party is lost, but there are others on the roster. A new
      // party goes out from this world's hub (Throme's, from the encampment).
      party = replacements().slice(0, PARTY_SIZE);
      player.revive(party[0], world);
      if (map === campMap) map = overworld;
      map.parkAt(hubOf(map));
      notice = null;
      enterVillage();
      villageNote = VILLAGE.partyLost;
      save();
    } else if (otherSquad) {
      // Nobody is left at the hub, but the other party is still out there.
      const theirs = otherSquad;
      recallSquad();
      party = theirs.party;
      player.revive(theirs.character || party[0], world);
      map.parkAt(theirs.tile);
      map.vehicle.dir = theirs.dir;
      raidBuggy = null;
      notice = { text: MAP.otherCarriesOn, ticks: NOTICE_TICKS };
      save();
      setMode('overworld');
    } else {
      clearGame(); // the Toloways have failed; there is nothing to go back to
      setMode('gameover');
    }
  }

  let helpOpen = false; // the help screen is up, and everything else is paused
  const STORY_SKIP_HOLD = 30; // ticks into a set of story pages before the secondary button skips them

  // The menu start opens on the map.
  let pauseOpen = false, pauseChoice = 0;
  // Music and sound effects, each turned on and off by itself: in this menu
  // and in the title screen's options.
  const soundItems = () => [
    { label: music.muted ? PAUSE.musicOff : PAUSE.musicOn, run: () => music.toggleMute() },
    { label: sfx.muted ? PAUSE.soundOff : PAUSE.soundOn, run: () => sfx.toggleMute() },
  ];
  function pauseMenu() {
    const items = [
      { label: PAUSE.swap, run: () => { pauseOpen = false; menu.show(player.character); } },
      { label: PAUSE.save, run: () => { pauseOpen = false; openSaves(true); } },
      ...(thomasAlong() ? [{ label: PAUSE.crystal, run: () => { pauseOpen = false; openField(); } }] : []),
      ...(kitAlong() ? [{ label: PAUSE.kit(kitHolder.name), run: () => { pauseOpen = false; openField(true); } }] : []),
      { label: PAUSE.help, run: () => { pauseOpen = false; helpOpen = true; helpScroll = 0; } },
      ...soundItems(),
    ];
    if (canFullscreen) items.push({ label: document.fullscreenElement ? PAUSE.window : PAUSE.full, run: () => toggleFullscreen() });
    return items;
  }
  function drawPause() {
    const items = pauseMenu();
    const w = 124, h = 30 + items.length * 11, x = Math.floor((VIEW_W - w) / 2), y = Math.floor((VIEW_H - h) / 2);
    ctx.fillStyle = 'rgba(0, 4, 2, 0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#2a4a3c';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = '#07100d';
    ctx.fillRect(x, y, w, h);
    drawCentred(ctx, PAUSE.title, VIEW_W / 2, y + 6, '#7ab890');
    for (const [i, item] of items.entries()) {
      const chosen = i === pauseChoice;
      drawText(ctx, item.label, x + 18, y + 19 + i * 11, chosen ? '#d8ffe0' : '#5a8a70');
      if (chosen && Math.floor(modeTicks / 20) % 2 === 0) {
        ctx.fillStyle = '#d8ffe0';
        ctx.fillRect(x + 10, y + 21 + i * 11, 3, 1);
      }
    }
    drawCentred(ctx, COMMON.chooseOrBack, VIEW_W / 2, y + h + 6, '#5a8a70');
  }

  // ---- the save screen ----
  // Loading, from the title screen, lists the automatic save and the slots.
  // Saving, from the map's menu, lists only the slots, and asks before it
  // saves over one. Loading makes a slot's game the automatic save: that
  // one is always written over, whatever game is in it (Doug, 2026-12-29).
  let saves = null; // while it is up: { saving, rows, at, asking, note }
  const saveRow = (label, slot, data) => {
    const place = data && (data.place ? mapOf(data.place).cityFor(data.place).name : SAVES[data.world]);
    return { label, slot, data, place };
  };
  const saveRows = (saving) => [
    ...(saving ? [] : [saveRow(SAVES.auto, null, loadGame())]),
    ...listSlots().map((data, i) => saveRow(SAVES.slot(i + 1), i, data)),
  ];
  function openSaves(saving) {
    const rows = saveRows(saving);
    saves = { saving, rows, at: saving ? 0 : Math.max(0, rows.findIndex((r) => r.data)), asking: false, note: '' };
  }
  function chooseSave({ slot, data }) {
    if (!saves.saving) {
      if (!data) return;
      saves = null;
      if (slot !== null) takeFromSlot(slot);
      restore(data);
      resume();
    } else if (data && !saves.asking) saves.asking = true;
    else {
      const done = save() && saveToSlot(slot);
      if (done) sfx.play('saved');
      Object.assign(saves, { asking: false, rows: saveRows(true), note: done ? SAVES.saved : SAVES.failed });
    }
  }
  function updateSaves(pressed, ok, back) {
    const n = saves.rows.length, by = (pressed.down ? 1 : 0) - (pressed.up ? 1 : 0);
    if (by) Object.assign(saves, { at: (saves.at + by + n) % n, asking: false, note: '' });
    else if (back) { if (saves.asking) saves.asking = false; else saves = null; }
    else if (ok) chooseSave(saves.rows[saves.at]);
  }
  function renderSaves() {
    const hint = saves.asking ? SAVES.overwrite : saves.note || (saves.saving ? SAVES.saveHint : SAVES.loadHint);
    drawSaves(ctx, { ...saves, title: saves.saving ? PAUSE.save : TITLE.load, hint, alert: saves.asking || saves.note === SAVES.failed }, { sprites, falls }, modeTicks);
  }

  // The help screen scrolls: up and down move it, and it stops at either end.
  // `helpScroll` is how far down it is, in pixels; `helpHeight` how tall the
  // whole of it is, worked out each time it is drawn.
  let helpScroll = 0, helpHeight = 0;
  const HELP_TOP = 8, HELP_BOTTOM = VIEW_H - 20; // the part of the screen the text scrolls in
  const HELP_SCROLL_SPEED = 2;                   // pixels a tick while up or down is held

  // Which of the notes on places (HELP.here) are about where the party is:
  // nothing about anywhere else, so that the help gives nothing away.
  function helpHere() {
    const inArea = mode === 'level' || mode === 'clear';
    if (!inArea && mode !== 'overworld') return [];
    const kind = inArea ? level.kind : null, here = [];
    if (kind === 'area' && map === overworld && city.area === 'saigon') here.push('saigon');
    if (kind === 'ruin' && map === overworld && city.ruin) here.push('ruin');
    if ((kind === 'ambush' && ambushBike && map !== soltaris) || (!inArea && map === campMap)) here.push('patrol');
    if (map === campMap && (!inArea || kind === 'ambush')) here.push('camp');
    if (map === molunis && defending() && (!inArea || kind === 'raid')) here.push('raid');
    if (map === molunis && kind === 'raid') here.push('raidFight');
    if (map === soltaris && otherSquad) here.push('split');
    return here;
  }
  const helpLines = () => help({ ...controls(), who: rosterList().map((c) => c.id), here: helpHere() });

  function renderHelp() {
    ctx.fillStyle = '#020504';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, HELP_TOP - 2, VIEW_W, HELP_BOTTOM - HELP_TOP + 2);
    ctx.clip();
    let y = HELP_TOP - helpScroll;
    for (const [i, entry] of helpLines().entries()) {
      if (entry.startsWith(':')) {
        if (i > 0) y += 10;                       // space before each section
        if (entry.length > 1) {
          drawText(ctx, entry.slice(1), 12, y, '#7ab890');
          ctx.fillStyle = '#2a4a3c';
          ctx.fillRect(12, y + 7, textWidth(entry.slice(1)), 1);
          y += 12;
        }
      } else if (entry.includes('|')) {
        const [what, keys] = entry.split('|');
        drawText(ctx, what, 12, y, '#5a8a70');
        drawText(ctx, keys, 76, y, '#d8ffe0');
        y += 8;
      } else {
        for (const line of wrapText(entry, HELP_WRAP)) { drawText(ctx, line, 12, y, '#d8ffe0'); y += 8; }
        y += 5;                                   // space between paragraphs
      }
    }
    ctx.restore();
    helpHeight = y + helpScroll - HELP_TOP;

    // A scroll bar, when there is more than fits.
    const view = HELP_BOTTOM - HELP_TOP;
    if (helpHeight > view) {
      const barH = Math.max(12, Math.round(view * view / helpHeight));
      const barY = HELP_TOP + Math.round((view - barH) * helpScroll / (helpHeight - view));
      ctx.fillStyle = '#1c3028';
      ctx.fillRect(VIEW_W - 6, HELP_TOP, 2, view);
      ctx.fillStyle = '#7ab890';
      ctx.fillRect(VIEW_W - 6, barY, 2, barH);
    }
    drawCentred(ctx, HELP_BACK, VIEW_W / 2, VIEW_H - 12, '#5a8a70');
  }

  function update() {
    tickInput();
    if (mode !== 'title') played++;
    if (fade) { updateFade(); return; }
    const pressed = input.pressed;
    input.pressed = {};
    // Outside an area: the primary button chooses and the secondary goes back (see "input").
    const ok = pressed.attack || pressed.menu;
    const back = pressed.jump || pressed.cancel;

    // H opens the help from anywhere, and the game waits while it is up.
    if (helpOpen) {
      if (pressed.help || back) helpOpen = false;
      const most = Math.max(0, helpHeight - (HELP_BOTTOM - HELP_TOP));
      if (input.up) helpScroll = Math.max(0, helpScroll - HELP_SCROLL_SPEED);
      if (input.down) helpScroll = Math.min(most, helpScroll + HELP_SCROLL_SPEED);
      input.jumpPressed = false;
      return;
    }
    if (pressed.help) { helpOpen = true; helpScroll = 0; return; }
    modeTicks++;
    if (saves) { updateSaves(pressed, ok, back); input.jumpPressed = false; return; }

    if (mode === 'gameover') {
      if (modeTicks > GAME_OVER_HOLD && (ok || back)) { dev.dispose(); letGoOfEverything(); start(); }
      return;
    }

    if (mode === 'ending') {
      // It cannot be skipped or left. Once the epilogue has stopped on its
      // last line the primary button brings up the report, and then goes on.
      ending.update();
      if (ok && ending.readyToReport) ending.showReport();
      else if (ok && ending.finished) {
        if (endingFrom === 'start') { dev.dispose(); letGoOfEverything(); start(); } // the story is over: back to the title
        else setMode(endingFrom);
      }
      input.jumpPressed = false;
      return;
    }

    if (mode === 'gate') {
      // Going back skips it, but not in its first moments.
      gateScene.update();
      if (gateScene.finished || (back && (modeTicks > STORY_SKIP_HOLD || pressed.cancel))) {
        const then = gateDone;
        gateDone = null;
        then();
      }
      input.jumpPressed = false;
      return;
    }

    if (mode === 'liftoff') {
      // Going back skips it, but not in its first moments.
      if (!fade) {
        updateLift();
        if (lift.t >= LIFT.end || (back && modeTicks > STORY_SKIP_HOLD)) fadeThrough(liftDone);
      }
      input.jumpPressed = false;
      return;
    }

    if (mode === 'voyage') {
      // A cutscene on the way to Soltaris. Going back skips it, but not in its first moments.
      voyage.update();
      music.play(voyage.music); // Soltaris's theme, once the shell is in sight
      if (voyage.finished || (back && modeTicks > STORY_SKIP_HOLD)) {
        const then = voyageDone;
        voyageDone = null;
        if (then) then();
      }
      input.jumpPressed = false;
      return;
    }

    if (mode === 'split') {
      // Everyone, then SET OUT. Choosing someone moves them to the other party.
      const list = splitList(), n = list.length + 1;
      if (pressed.up) split.at = (split.at + n - 1) % n;
      if (pressed.down) split.at = (split.at + 1) % n;
      if (ok) { if (split.at < list.length) splitToggle(list[split.at]); else splitGo(); }
      input.jumpPressed = false;
      return;
    }

    if (mode === 'title') {
      const items = titleMenu(), n = items.length;
      if (pressed.up) titleChoice = (titleChoice + n - 1) % n;
      if (pressed.down) titleChoice = (titleChoice + 1) % n;
      if (back && (titleOptions || titleDifficulty)) closeTitleOptions();
      else if (ok) items[titleChoice].run();
      input.jumpPressed = false;
      return;
    }

    if (mode === 'story') {
      // Text appears a few letters a tick. A press finishes the page, the
      // next press turns it, and going back skips the lot: but not in the
      // first moments, when it may be a jump meant for the area just left.
      pageTicks++;
      const length = pages[pageIndex].join('').length;
      const shown = pageTicks * STORY_LETTERS_PER_TICK >= length;
      if (back && (modeTicks > STORY_SKIP_HOLD || pressed.cancel)) pagesDone();
      else if (ok) {
        if (!shown) pageTicks = Math.ceil(length / STORY_LETTERS_PER_TICK);
        else if (pageIndex < pages.length - 1) { pageIndex++; pageTicks = 0; if (pageTurned) pageTurned(pageIndex); }
        else pagesDone();
      }
      input.jumpPressed = false;
      return;
    }

    if (mode === 'choice') {
      // A question with a few answers (the encampment: raid or wait). Going
      // back is the last of them.
      const n = choice.items.length;
      if (pressed.up) choice.at = (choice.at + n - 1) % n;
      if (pressed.down) choice.at = (choice.at + 1) % n;
      if (back) choice.items[n - 1].run();
      else if (ok) choice.items[choice.at].run();
      input.jumpPressed = false;
      return;
    }

    if (mode === 'forge') {
      const n = forgeRows.length;
      if (pressed.up) { forgeChoice = (forgeChoice + n - 1) % n; forgeNote = ''; }
      if (pressed.down) { forgeChoice = (forgeChoice + 1) % n; forgeNote = ''; }
      const row = forgeRows[forgeChoice];
      if (row === 'commit') { if (ok) forgeCommit(); }
      else if (row === 'anti') { if (ok || pressed.left || pressed.right) forgeNote = FORGE.antiFixed; }
      else if (pressed.left) forgeAdd(row, -1);
      else if (pressed.right || ok) forgeAdd(row);
      input.jumpPressed = false;
      return;
    }

    if (mode === 'village' && rosterOpen) {
      const list = rosterList(), n = list.length;
      if (pressed.up) rosterChoice = (rosterChoice + n - 1) % n;
      if (pressed.down) rosterChoice = (rosterChoice + 1) % n;
      if (back) { rosterOpen = false; villageNote = ''; }
      else if (ok) toggleMember(list[rosterChoice]);
      input.jumpPressed = false;
      return;
    }

    if (mode === 'village' && assignOpen) {
      const list = assignList(), n = list.length;
      if (assignPicking) {
        const kinds = kindsFor(list[assignChoice]), m = kinds.length;
        if (pressed.up) { assignKind = (assignKind + m - 1) % m; villageNote = ''; }
        if (pressed.down) { assignKind = (assignKind + 1) % m; villageNote = ''; }
        if (back) assignPicking = false;
        else if (ok) chooseCrystal(kinds[assignKind]);
        input.jumpPressed = false;
        return;
      }
      if (pressed.up) { assignChoice = (assignChoice + n - 1) % n; villageNote = ''; }
      if (pressed.down) { assignChoice = (assignChoice + 1) % n; villageNote = ''; }
      if (back) { assignOpen = false; villageNote = ''; }
      else if (ok) pickForCrystal(list[assignChoice]);
      input.jumpPressed = false;
      return;
    }

    if (mode === 'village' && healOpen) {
      const list = healList(), n = list.length;
      if (pressed.up) healChoice = (healChoice + n - 1) % n;
      if (pressed.down) healChoice = (healChoice + 1) % n;
      if (back) { healOpen = false; villageNote = ''; }
      else if (ok) heal(list[healChoice]);
      input.jumpPressed = false;
      return;
    }

    if (mode === 'village') {
      const items = villageMenu(), n = items.length;
      villageChoice = Math.min(villageChoice, n - 1);
      if (pressed.up) villageChoice = (villageChoice + n - 1) % n;
      if (pressed.down) villageChoice = (villageChoice + 1) % n;
      if (back) leaveHub();
      else if (ok) {
        const item = items[villageChoice];
        if (item.off) villageNote = item.off;
        else item.run();
      }
      input.jumpPressed = false;
      return;
    }

    // The swap menu pauses the action while it is open.
    // A swap in progress holds everything still until it is done.
    if (swap) {
      updateSwap();
      numbers.update(true);
      input.jumpPressed = false;
      return;
    }

    if (menu.open) {
      const forced = menu.forced;
      const choice = menu.update(pressed);
      if (choice && (forced || choice !== player.character)) startSwap(choice, forced);
      input.jumpPressed = false; // the confirm key must not also jump
      return;
    }
    // Walter: the last of the party dead on the roof, or the last of him.
    if (wipe) { updateWipe(); input.jumpPressed = false; return; }
    if (world && world.finale && mode === 'level' && !player.dead) { updateFinale(); input.jumpPressed = false; return; }
    // The last of the Epsilon is on his knees: nobody is in control.
    if (kneel) {
      updateKneel();
      input.jumpPressed = false;
      return;
    }
    // Start on the map: a small menu, with the game waiting behind it.
    if (pauseOpen) {
      const items = pauseMenu(), n = items.length;
      if (pressed.up) pauseChoice = (pauseChoice + n - 1) % n;
      if (pressed.down) pauseChoice = (pauseChoice + 1) % n;
      if (back || pressed.menu) pauseOpen = false;
      else if (pressed.attack) items[pauseChoice].run();
      input.jumpPressed = false;
      return;
    }
    if (pressed.menu && mode === 'overworld' && !map.scene) { // not while the map is showing something
      pauseOpen = true;
      pauseChoice = 0;
      input.jumpPressed = false;
      return;
    }
    // Start in an area: the swap, and only for someone standing on the ground.
    // Not on the ship's bridge: Jasper has it to himself.
    if (pressed.menu && mode === 'level' && level.peaceful) { input.jumpPressed = false; return; }
    if (pressed.menu && mode === 'level' && !player.dead) { // (the dead are replaced in a moment anyway)
      if (!canSwap()) swapRefused = SWAP_REFUSED_TICKS;
      else menu.show(player.character);
      input.jumpPressed = false;
      return;
    }
    if (swapRefused > 0) swapRefused--;

    if (mode === 'overworld' && gulping) { updateGulp(); input.jumpPressed = false; tick++; return; }
    if (mode === 'overworld' && forgePending()) { enterVillage(); return; }
    if (mode === 'overworld') {
      molunis.disarmed = story.index >= BEACON_BEAT;
      overworld.gateOpen = !timeSkipped() && (story.index > GATE_BEAT || (story.index === GATE_BEAT && pagesRead)); // the gate is damaged on the way home
      if ((pressed.jump || pressed.squad) && canDispatch() && !map.vehicle.moving && !map.watching && !map.scene) {
        switchSquad();
        input.jumpPressed = false;
        return;
      }
      updateHunt();
      if (helpDue()) { helpComes(); input.jumpPressed = false; return; }
      overworld.hunting = takingShip();
      const event = map.update(input, pressed);
      watchThePort();
      if (notice && --notice.ticks <= 0) notice = notice.then ? { text: notice.then, ticks: NOTICE_TICKS } : null;
      if (defending() && map === molunis) {
        if (!molunis.raid) {
          // The ships come once the hauler has covered some of the way back.
          const port = molunis.cityFor('spaceport'), door = hubOf(molunis), at = molunis.vehicleTile();
          const far = (a) => Math.abs(a.x - door.x) + Math.abs(a.y - door.y);
          if (far(at) <= far(port) * RAID_STARTS_AT) {
            molunis.startRaid();
            notice = { text: MAP.shipsLanding, ticks: NOTICE_TICKS };
          }
        } else if (!molunis.watching && !molunis.raid.guardSent) {
          molunis.raid.guardSent = true;
          sendGuard();
        } else if (molunis.raidOver()) {
          const next = story.reached('defend');
          if (next) { recallSquad(); beginBeat(next); return; }
        }
      }
      if (modeTicks % SAVE_EVERY_TICKS === 0 && !map.vehicle.moving && !map.scene) save(); // not part way through a scene at the port, or the ship docking
      watchForWorm();
      if (event?.type === 'caught') fadeThrough(() => enterAmbush(event.bike, undefined, event.dir));
      else if (event?.type === 'spotted') fadeThrough(() => enterAmbush());
      else if (event?.type === 'worm') swallowed();
      else if (event?.type === 'burned') flashfire();
      else if (event?.type === 'line') reachLine();
      else if (event?.type === 'gate') takeGate();
      else if (event?.type === 'raid') fadeThrough(() => { if (event.idle) pullIn(); enterRaid(event.buggy); });
      else if (event?.type === 'port') fadeThrough(() => enterPort(event.ship));
      else if (event?.type === 'fallen') concourseFallen();
      else if (event?.type === 'hunted') caughtBySkiff();
      else if (event?.type === 'enter' && event.city.hub) enterVillage(event.city);
      else if (event?.type === 'enter' && map === soltaris && useOnSoltaris(event.city)) { /* done there */ }
      else if (event?.type === 'enter') fadeThrough(() => enterCity(event.city));
      input.jumpPressed = false;
      tick++;
      return;
    }

    if (mode === 'clear') {
      if (batteriesFall(modeTicks)) sfx.play('stow');
      if (level.batteries.length && modeTicks === lastBattery()) sfx.play('laugh');
      if (modeTicks >= (level.batteries.length ? lastBattery() + BATTERY.laugh : CLEAR_BANNER_TICKS)) {
        fadeThrough(() => {
          if (level.kind === 'raid') { leaveRaid(true); return; }
          if (level.kind === 'launch' || level.kind === 'approach') { leavePortFight(); return; }
          // `map` is the world the area is on: Throme, or Molunis.
          map.markCleared(city);
          if (city.leadsTo) {
            // One stage of a longer way in: straight on to the next, on foot.
            enterCity(map.cityFor(city.leadsTo));
          } else {
            if (!city.inside) map.parkAt(city); // an area inside a hub leaves the vehicle where it was
            // Clearing the story's objective starts the next beat.
            const next = story.reached(city.area);
            if (next) beginBeat(next);
            else setMode('overworld');
          }
        });
      }
      input.jumpPressed = false;
      return;
    }

    // On the bridge, attack is using whatever is in reach (see "the bridge").
    if (level.peaceful) {
      for (const npc of level.npcs) if (npc.body) updateHurl(npc);
      const near = pressed.attack && !player.held && deckNear();
      if (near) deckGrip = false;
      else if (pressed.attack || pressed.ability) deckGrip = true;
      if (!input.attack && !input.ability) deckGrip = false;
      if (near) { deckUse(near); input.jumpPressed = false; return; }
    }
    if (pressed.attack && canTalk()) {
      kneel = { t: KNEEL_SWEEP }; // the view is on him already
      letGoOfEverything();
      input.jumpPressed = false;
      return;
    }
    const before = player.x;
    updateAim(player, world, Math.round(cameraX), Math.round(cameraY));
    // `jumpButton`: the press was the jump button's, and not up's, which counts as a jump too.
    const held = { ...input, jumpButton: !!pressed.jump };
    // On the bridge attack is only for taking hold of Atlas, and there is no ability.
    player.update(level.peaceful ? { ...held, attack: deckGrip, ability: false } : held, world);
    // Time sense: while it lasts, everything in the level but whoever is
    // on screen moves on one tick in three.
    if (!(player.slow > 0) || tick % POWERS.timesense.rate === 0) world.update(player, view());
    numbers.update();
    crystal.raw += world.crystalFound; // whatever was picked up this tick
    crystal.sorted.medical += world.medicalFound; // from an office's cabinet: only the healing kinds
    world.medicalFound = 0;
    // The office is finished the moment its cabinet goes over, so that a save made in there (someone falling) does not have it both ways.
    if (level.kind === 'office' && world.toppled && !city.cleared) soltaris.markCleared(city);
    warnLowHealth();
    world.crystalFound = 0;
    if (level.den && mode === 'level' && !player.dead) {
      const free = world.beasts.find((b) => b.kind === 'free');
      if (free && free.state === 'wait' && player.x > level.den.wake && mallocHere()) { input.jumpPressed = false; wakeFree(free); return; }
      if (world.freeDown > 80) { input.jumpPressed = false; freeBeaten(); return; }
    }
    genesisTalks();
    if (world.coreDown > CORE.last && !player.dead) {
      const next = story.reached('core');
      input.jumpPressed = false;
      if (next) beginBeat(next); else setMode('overworld');
      return;
    }
    if (world.terminalUsed && level.kind === 'override' && mode === 'level' && !player.dead) {
      input.jumpPressed = false;
      world.terminalUsed = false;
      level.terminal = null;
      atOverride();
      return;
    }
    if (world.terminalUsed && mode === 'level' && !player.dead) {
      // Someone it needs is not here to see it: it says so, and that is all.
      if (level.terminalNeeds && !mallocHere()) {
        input.jumpPressed = false;
        world.terminalUsed = false;
        level.terminal = null; // until the party comes in again
        showPages({ title: HATCH.fileTitle }, HATCH.fileAlone, () => setMode('level'));
        return;
      }
      if (city.hatch) {
        level.dark = false; // he finds the light switch
      }
      // The terminal: its pages, then the area is cleared.
      const words = TERMINALS[level.terminalWords || city.area];
      input.jumpPressed = false;
      world.terminalUsed = false;
      level.terminal = null; // used: it does not ask again
      if (level.rackVials) {
        // A rack at the end of an area: its vials, unidentified, of the
        // sort the level says (the barracks' BARRACKS_VIALS, or the
        // greenhouse's vial for Atlas's sword).
        crystal.raw += level.rackVials;
        if (level.rackSort) crystal.sorted[level.rackSort] += level.rackVials;
      }
      if (level.feast) {
        // The greenhouse's fruit: everyone in the party who is alive recovers some health.
        numbers.heal(player, Math.min(level.feast, player.character.maxHealth - player.hp));
        for (const c of party) if (!fallen.has(c)) player.health[c.id] = Math.min(c.maxHealth, (player.health[c.id] ?? c.maxHealth) + level.feast);
      }
      showPages({ title: words.title }, words.pages, () => setMode('clear'));
      return;
    }
    if (world.rescued) {
      // Someone found in a ruin joins. Their pages, then back to the level.
      const c = byId(world.rescued);
      world.rescued = null;
      // If someone in the party fell on the way here, the one found takes
      // their place, and the body goes back to the hub.
      const hubName = map === molunis ? PLACES.concourse : undefined;
      const lost = fellOnTheWay.filter((f) => fallen.has(f) && !party.includes(f)).pop();
      const joined = recruit(c);
      if (joined && lost) fellOnTheWay = fellOnTheWay.filter((f) => f !== lost);
      const rescue = RESCUES[c.id];
      const last = joined && lost ? VILLAGE.replacesAfterRescue(c.name, lost.name, hubName)
        : joined ? VILLAGE.joinsAfterRescue(c.name) : VILLAGE.waitsAfterRescue(c.name, hubName);
      input.jumpPressed = false;
      showPages({ title: rescue.title }, [...rescue.pages, last], () => {
        setMode('level');
        if (world.rescue.ends) fadeThrough(leaveRuin); // out with them at once
      });
      return;
    }
    input.jumpPressed = false;
    // Ease toward the camera's target; snap after a big jump in position.
    const target = cameraTarget();
    cameraX = Math.abs(player.x - before) > 32 ? target : cameraX + (target - cameraX) * 0.12;
    cameraY += (cameraTargetY() - cameraY) * 0.12;
    tick++;

    const centre = player.x + player.w / 2;
    // An area that has to be fought clear has no way out until it is.
    const open = !level.mustKillAll || world.foesLeft() === 0;
    // The near end, where a level has one, and the far end. The near end only
    // takes someone walking out of it on purpose (left held): being knocked
    // back past it, or shoved by Thomas's recoil, leaves them where they are.
    // (The tower's door is on its ground floor: `exitLeftBelow`.)
    const nearEnd = open && level.exitLeftX !== null && centre <= level.exitLeftX && input.left && (!level.exitLeftBelow || player.y >= level.exitLeftBelow);
    // The way out can also be a place in the level rather than its far end: the tower's hatch, or the
    // old woman's tent in the Regan camp (`exitRect`; `unmarked`, it has no EXIT over it).
    const r = level.exitRect;
    const atHatch = r && centre >= r.x0 && centre < r.x1 && player.y + player.h > r.y0 && player.y < r.y1;
    // A passage can be come into from either end, so its far end takes walking out on purpose too. So does an office's.
    const farEnd = centre >= level.exitX && ((level.kind !== 'passage' && level.kind !== 'office') || input.right);
    const out = nearEnd || (open && (farEnd || atHatch) && farExitOpen());
    // Dropping into the way down to the next stage, before it counts as a fall.
    const down = level.drop && centre >= level.drop.x0 && centre < level.drop.x1
      && player.y + player.h >= level.pixelHeight - 4;
    // A raiding party is beaten when its buggy is destroyed and its soldiers are all dead.
    const raidWon = level.kind === 'raid' && world.left('buggy') + world.left('soldier') === 0;
    // A launch tower's fight is won when both its support beams are down.
    const toppled = level.kind === 'launch' && world.left('beam') === 0;
    if (player.dead) {
      if (!player.fall) characterDied();
      if (player.fallOver) afterTheFall();
    } else if (down) startLevel(AREAS[level.next]());
    else if (world.kneeler && !level.lastTalks) { kneel = { t: 0 }; letGoOfEverything(); }
    else if (world.finale) letGoOfEverything(); // Walter's last blow (see "Walter")
    else if (raidWon || toppled) setMode('clear');
    else if (out && level.kind === 'passage') fadeThrough(() => leavePassage(nearEnd));
    else if (out && level.kind === 'office') fadeThrough(leaveOffice);
    else if (out && level.kind === 'raid') fadeThrough(() => leaveRaid(false));
    else if (out && level.kind === 'breakout') fadeThrough(leaveCampNow); // through the held way out, and out of the camp
    else if (out && level.kind === 'worm') fadeThrough(leaveWorm); // out through the knot, and back onto the sand
    else if (out && ambush) fadeThrough(leaveAmbush);
    else if (out && level.kind === 'ruin') fadeThrough(leaveRuin);
    else if (nearEnd) fadeThrough(leaveArea); // an area's near end: out, with nothing cleared
    else if (out) setMode('clear');
  }

  // A ruin's far end only lets the party out once they have what they came
  // for: the cache opened, or the person in it rescued. Its near end is
  // always open, so they can still turn back. (Being knocked out of the far
  // end just short of the cache is no fun.)
  function farExitOpen() {
    if (level.kind === 'office') return !!world.toppled; // the door at the far end, shut until the cabinet is over
    if (level.kind !== 'ruin') return true;
    if (world.rescue) return world.rescue.done;
    return !world.cache || world.cache.open;
  }

  // ---- swapping ----
  // In an area a swap is a little scene, with the action stopped: whoever
  // is going hops and drops off the bottom of the screen, and whoever is
  // coming hops up from below and lands in the same place. After a death
  // there is nobody to go, so the replacement only hops in. On the map a
  // swap is instant. Only someone on the ground can be swapped out (moving
  // is fine); Jasper counts if his plate is just over the ground.
  //
  // The easter egg: swapping Atlas out for Jasper. In the campaign Jasper
  // threw Atlas as a weapon more than once: his magnetism moves metal, and
  // Atlas is a man in a metal suit. So Atlas is caught in blue waves, floats
  // up, and is flung off to the right as Jasper hops in. The throwing is
  // canon; this scene is invented.
  const SWAP_GRAVITY = 0.4;
  const SWAP_HOP = -3.6;        // the outgoing hop
  const SWAP_PEAK = 10;         // how far over their feet the incoming one rises
  const SWAP_REFUSED_TICKS = 45;
  const SPRITE_W = 16, SPRITE_H = 32, BODY_H = 28, IDLE_FRAME = 0, AIR_FRAME = 5;
  let swap = null;              // { phase: 'out' | 'grab' | 'float' | 'in', who (drawn now), to, feetY, oy, vy }
  // The throw's timing: ticks held still in the waves, then rising, and how high.
  const GRAB_TICKS = 22, FLOAT_TICKS = 30, FLOAT_HEIGHT = 30;
  let swapRefused = 0;          // ticks left of the "land first" note

  function canSwap() {
    if (player.rage > 0 || player.spent > 0) return false; // the rage crystal's fury and rest are not to be got out of
    if (player.onGround) return true;
    return player.mode === 'hover' && level.rectHitsSolid(player.x, player.y + player.h, player.w, 8);
  }

  function startSwap(to, forced) {
    if (mode !== 'level') {
      if (forced) player.revive(to, world); else player.setCharacter(to, world);
      return;
    }
    if (forced) {
      player.revive(to, world); // in place, or back from the edge of a pit
      cameraX = cameraTarget();
      cameraY = cameraTargetY();
      swap = { phase: 'in', who: to, feetY: player.y + BODY_H };
      swapIn();
    } else if (player.character.id === 'atlas' && to.id === 'jasper') {
      swap = { phase: 'grab', who: player.character, to, feetY: player.y + BODY_H, oy: 0, vy: 0, t: 0 };
    } else {
      swap = { phase: 'out', who: player.character, to, feetY: player.y + BODY_H, oy: 0, vy: SWAP_HOP };
    }
  }

  // Start the incoming hop: from just below the screen, up to SWAP_PEAK over
  // the feet, and down onto them.
  function swapIn() {
    swap.phase = 'in';
    swap.oy = cameraY + VIEW_H - (swap.feetY - SPRITE_H) + 2; // from just under the bottom of the screen
    swap.vy = -Math.sqrt(2 * SWAP_GRAVITY * (swap.oy + SWAP_PEAK));
  }

  function updateSwap() {
    const s = swap;
    if (s.phase === 'grab' || s.phase === 'float') {
      // Atlas held by Jasper's magnetism, then lifted.
      s.t++;
      sfx.hum();
      if (s.phase === 'float') {
        const k = (s.t - GRAB_TICKS) / FLOAT_TICKS;
        s.oy = -FLOAT_HEIGHT * (k * k * (3 - 2 * k)); // eased
      }
      if (s.phase === 'grab' && s.t >= GRAB_TICKS) s.phase = 'float';
      else if (s.phase === 'float' && s.t >= GRAB_TICKS + FLOAT_TICKS) {
        // Cast off to the right, tumbling, as Jasper hops in.
        s.thrown = { who: s.who, ox: 0, oy: s.oy, vx: 1.5, vy: -0.7, angle: 0 };
        sfx.play('rush');
        player.setCharacter(s.to, world);
        player.vx = 0;
        s.who = s.to;
        swapIn();
      }
      return;
    }
    if (s.thrown) {
      const a = s.thrown;
      a.vx = Math.min(9, a.vx + 0.5);
      a.ox += a.vx;
      a.oy += a.vy;
      a.angle += 0.3;
      if (Math.round(player.x - cameraX) + a.ox > VIEW_W + 24) s.thrown = null;
    }
    if (s.landed) { if (!s.thrown) swap = null; return; }
    s.vy += SWAP_GRAVITY;
    s.oy += s.vy;
    if (s.phase === 'out' && s.feetY + s.oy - SPRITE_H > cameraY + VIEW_H) {
      // Gone. The new one takes over the body where it stood, still.
      player.setCharacter(s.to, world);
      player.vx = 0;
      s.who = s.to;
      swapIn();
    } else if (s.phase === 'in' && s.vy > 0 && s.oy >= 0) {
      // Landed. Done, unless Atlas is still on his way off the screen.
      s.oy = 0;
      s.landed = true;
      if (!s.thrown) swap = null;
    }
  }

  function drawSwap(camX) {
    const s = swap;
    const x = Math.round(player.x + player.w / 2 - camX - SPRITE_W / 2);
    const y = Math.round(s.feetY + s.oy) - SPRITE_H;
    const held = s.phase === 'grab' || s.phase === 'float';
    const shake = held ? Math.round(Math.sin(s.t * 2.3)) : 0; // straining against the grip
    ctx.save();
    if (player.facing < 0) { ctx.translate(x + SPRITE_W + shake, y); ctx.scale(-1, 1); } else ctx.translate(x + shake, y);
    ctx.drawImage(sprites[s.who.id], (held ? IDLE_FRAME : AIR_FRAME) * SPRITE_W, 0, SPRITE_W, SPRITE_H, 0, 0, SPRITE_W, SPRITE_H);
    ctx.restore();
    if (held) drawWaves(x + SPRITE_W / 2, y + SPRITE_H / 2, s.t);

    if (s.thrown) {
      // Atlas tumbling away, with the last of the waves trailing him.
      const a = s.thrown;
      const cx = x + SPRITE_W / 2 + a.ox, cy = Math.round(s.feetY + a.oy) - SPRITE_H / 2;
      ctx.save();
      ctx.translate(Math.round(cx), Math.round(cy));
      ctx.rotate(a.angle);
      ctx.drawImage(sprites[a.who.id], AIR_FRAME * SPRITE_W, 0, SPRITE_W, SPRITE_H, -SPRITE_W / 2, -SPRITE_H / 2, SPRITE_W, SPRITE_H);
      ctx.restore();
      ctx.fillStyle = 'rgba(150, 170, 255, 0.8)';
      for (let i = 1; i <= 4; i++) ctx.fillRect(Math.round(cx - a.vx * i * 1.5), Math.round(cy + (i % 2 ? 3 : -3)), 2, 1);
    }
  }

  // Jasper's magnetism closing on Atlas: rings of blue pixels shrinking in
  // on him, a new one every few ticks.
  function drawWaves(cx, cy, t) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // A glow round him, breathing.
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 22);
    glow.addColorStop(0, `rgba(90, 120, 255, ${0.3 + 0.1 * Math.sin(t / 3)})`);
    glow.addColorStop(1, 'rgba(90, 120, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 22, cy - 22, 44, 44);
    for (let k = 0; k < 3; k++) {
      const r = 26 - ((t * 1.3 + k * 9) % 26);
      if (r < 4) continue;
      ctx.fillStyle = `rgba(170, 195, 255, ${0.55 + 0.45 * (1 - r / 26)})`;
      const dots = Math.round(r * 2.2);
      for (let i = 0; i < dots; i++) {
        const angle = (i / dots) * Math.PI * 2 + t * 0.05;
        ctx.fillRect(Math.round(cx + Math.cos(angle) * r * 0.7), Math.round(cy + Math.sin(angle) * r), 1, 1);
      }
    }
    ctx.restore();
  }

  // ---- the great guns ----
  // Planetary defence's guns aim at the sky until the party reaches the man
  // in red. Then, while the banner is up, they go down one after another,
  // nearest the way in first. As the last one drops he laughs, and the scene
  // holds until he is done; then the pages. Doug's brief (2026-12-24, and the
  // laugh and slower guns 2026-12-26); the timing is invented.
  // Ticks: before the first, between them, on each frame of it (the last is
  // as the thud in its sound lands), and for the laugh (sfx.js), which is a
  // little over a second.
  const BATTERY = { w: 48, h: 48, frames: 5, first: 12, apart: 28, frame: 8, laugh: 80 };
  const lastBattery = () => BATTERY.first + (level.batteries.length - 1) * BATTERY.apart; // when the last of them starts down
  // Whether one of them starts down on this tick of the banner.
  const batteriesFall = (t) => level.batteries.some((_, i) => t === BATTERY.first + i * BATTERY.apart);
  function drawBatteries(camX) {
    for (const [i, b] of level.batteries.entries()) {
      const down = mode === 'clear' ? Math.floor((modeTicks - BATTERY.first - i * BATTERY.apart) / BATTERY.frame) + 1 : 0;
      const frame = Math.max(0, Math.min(BATTERY.frames - 1, down));
      ctx.drawImage(battery, frame * BATTERY.w, 0, BATTERY.w, BATTERY.h, Math.round(b.x - camX), b.y - BATTERY.h, BATTERY.w, BATTERY.h);
    }
  }

  function renderLevel() {
    const camX = Math.round(cameraX), camY = Math.round(cameraY);
    drawLevelBackdrop(ctx, level, backdrop, camX, tick, camY);
    drawLayer(tiles, level, level.bg, camX, tick, camY);
    drawLayer(tiles, level, level.fg, camX, 0, camY);
    // Everything in the level from here to the shots is drawn by where it
    // is in the level, so the whole of it moves with the camera up and down.
    ctx.save();
    ctx.translate(0, -camY);
    const exitOpen = !level.mustKillAll || world.foesLeft() === 0;
    if (exitOpen && Math.floor(tick / 30) % 2 === 0) {
      if (level.exitX < level.pixelWidth && !level.exitUnmarked && farExitOpen()) drawText(ctx, AREA.exit, level.exitX - 4 - camX, 8 * TILE, '#d8ffe0');
      const termLabel = level.terminalLabel || AREA.terminal;
      if (level.terminal) {
        // Outlined in dark, so that it reads on a pale wall (the barracks').
        const tx = Math.round(level.terminal.x + 8 - textWidth(termLabel) / 2 - camX), ty = level.terminal.y - 3 * TILE;
        for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) drawText(ctx, termLabel, tx + ox, ty + oy, '#16121f');
        drawText(ctx, termLabel, tx, ty, '#d8ffe0');
      }
      if (level.drop) drawText(ctx, AREA.down, (level.drop.x0 + level.drop.x1) / 2 - 8 - camX, 11 * TILE, '#d8ffe0');
      if (level.exitLeftX !== null) drawText(ctx, AREA.exit, level.exitLeftX - 12 - camX, level.exitLeftBelow ? level.pixelHeight - 7 * TILE : 8 * TILE, '#d8ffe0');
      if (level.exitRect && !level.exitRect.unmarked) drawText(ctx, AREA.exit, (level.exitRect.x0 + level.exitRect.x1) / 2 - textWidth(AREA.exit) / 2 - camX, level.exitRect.y0 - 10, '#d8ffe0');
    }
    // On the bridge, a record not yet read has the map's pulse round it: somewhere to go (overworld.js, draw).
    if (level.peaceful) {
      ctx.fillStyle = `rgba(170, 255, 190, ${0.6 + 0.35 * Math.sin(tick / 20)})`;
      for (const k of level.consoles) {
        if (k.read) continue;
        const x = Math.round(k.x - camX), y = k.y - TILE;
        ctx.fillRect(x - 3, y - 3, TILE + 6, 2);
        ctx.fillRect(x - 3, y + TILE + 1, TILE + 6, 2);
        ctx.fillRect(x - 3, y - 1, 2, TILE + 2);
        ctx.fillRect(x + TILE + 1, y - 1, 2, TILE + 2);
      }
    }
    drawBatteries(camX);
    // People standing about, facing the way the party comes from (or the way they are put to face).
    for (const npc of level.npcs) {
      if (npc.hurl) { drawHurled(npc, camX); continue; }
      ctx.save();
      // The man in red shakes with his laugh, as he does on the roof (world.js, drawWalter).
      const bob = npc.who === 'red' && mode === 'clear' && level.batteries.length && modeTicks >= lastBattery() ? Math.floor(modeTicks / 6) % 2 : 0;
      if (npc.facing === 1) ctx.translate(Math.round(npc.x - camX), npc.y - 32 + bob);
      else { ctx.translate(Math.round(npc.x - camX) + 16, npc.y - 32 + bob); ctx.scale(-1, 1); }
      ctx.drawImage(portraits[npc.who] || sprites[npc.who], (npc.frame || 0) * 16, 0, 16, 32, 0, 0, 16, 32);
      ctx.restore();
    }
    drawRescue(camX);
    world.drawHazards(ctx, camX);
    world.drawBeasts(ctx, camX);
    world.drawGolem(ctx, camX);
    world.drawDebris(ctx, camX);
    if (swap) drawSwap(camX);
    else if (mode === 'liftoff') { /* whoever it is, is one of the people standing about */ }
    else if (!player.dead) player.draw(ctx, camX);
    else player.drawFallen(ctx, camX);
    // On the bridge, what attack would use, over it and whoever is in front of it.
    if (level.peaceful) drawHurlWords(camX);
    const near = level.peaceful && mode === 'level' && !swap && !player.held && deckNear();
    if (near && Math.floor(tick / 30) % 2 === 0) {
      const k = near.console || near.panel, label = k ? DECK.read : DECK.talk, t = k || near.npc;
      drawText(ctx, label, Math.round(t.x + 8 - camX - textWidth(label) / 2), t.y - (k ? 26 : 42), '#d8ffe0');
    }
    drawKneelerMark(camX);
    if (swapRefused > 0 && !swap) {
      const label = player.rage > 0 || player.spent > 0 ? AREA.raging : AREA.landFirst;
      drawText(ctx, label, Math.round(player.x + player.w / 2 - camX - textWidth(label) / 2), Math.round(player.y) - 12, '#ffd866');
    } else if (player.suppressedFor > 0 && !swap && !player.dead) {
      // Walter's ring got them: say so, rising a little, flickering as it goes.
      const label = AREA.suppressed, gone = SUPPRESSED_TICKS - player.suppressedFor;
      if (player.suppressedFor > 24 || Math.floor(player.suppressedFor / 3) % 2) {
        const x = Math.max(2, Math.min(VIEW_W - 2 - textWidth(label), Math.round(player.x + player.w / 2 - camX - textWidth(label) / 2)));
        drawText(ctx, label, x, Math.round(player.top) - 12 - Math.min(6, Math.floor(gone / 4)), Math.floor(gone / 4) % 2 ? '#f0d8ff' : '#c07ae8');
      }
    }
    if (level.dark) {
      // The dark, over all of that, and then what shows in it: eyes, shots, crystal.
      const lights = [...level.lamps, { x: player.x + player.w / 2, y: player.y + 12, r: 58 }];
      for (const s of world.shots) if (s.kind === 'arrow' || s.kind === 'barb') lights.push({ x: s.x, y: s.y, r: s.kind === 'arrow' ? 34 : 10 });
      for (const b of world.beasts) if (b.kind === 'free' && b.state !== 'wait' && !b.phased) lights.push({ x: b.x + b.w / 2, y: b.y + 12, r: 30 }); // solid, he shows
      drawDark(ctx, lights, camX, tick);
      world.drawEyes(ctx, camX);
    }
    world.drawShots(ctx, camX);
    ctx.restore();
    drawLevelLight(ctx, level, camX, tick);
    if (player.rage > 0 || player.spent > 0) {
      // The rage crystal: the screen goes red while it lasts. In the rest
      // after it the red goes and the screen dims, as if they were about to
      // pass out, and comes back as they do (Doug, 2026-12-29).
      const gone = POWERS.rage.rest - player.spent, red = player.rage > 0 ? 1 : Math.max(0, 1 - gone / RAGE_DIMS);
      const dim = player.rage > 0 ? 0 : Math.min(1, gone / RAGE_DIMS, player.spent / RAGE_CLEARS);
      for (const [colour, a] of [['255, 30, 20', 0.16 * red], ['4, 0, 8', RAGE_DIM * dim]]) {
        if (a <= 0) continue;
        ctx.fillStyle = `rgba(${colour}, ${a.toFixed(3)})`;
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      }
    }
    if (player.slow > 0) {
      // Slowed time: everything goes blue, and flickers as it runs out.
      if (player.slow > 40 || Math.floor(player.slow / 5) % 2) {
        ctx.fillStyle = 'rgba(70, 110, 255, 0.2)';
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      }
    }
    numbers.draw(ctx, camX, camY, swap ? player : null);
    if (input.aimScreen && mode !== 'liftoff') {
      // Crosshair. The page hides the system cursor over the canvas.
      const mx = Math.round(input.aimScreen.x), my = Math.round(input.aimScreen.y);
      ctx.fillStyle = '#d8ffe0';
      ctx.fillRect(mx - 4, my, 3, 1);
      ctx.fillRect(mx + 2, my, 3, 1);
      ctx.fillRect(mx, my - 4, 1, 3);
      ctx.fillRect(mx, my + 2, 1, 3);
    }
    if (voice && mode === 'level') {
      const y = level.kind === 'core' ? VIEW_H - 28 : VIEW_H - 14; // over Genesis's health
      if (voice.ticks > 24 || Math.floor(voice.ticks / 3) % 2) drawCentred(ctx, voice.text, VIEW_W / 2, y, '#a8f0ff');
    }
    const banner = ambush ? level.name : level.kind === 'ruin' ? level.banner || AREA.ruinsBanner : level.banner;
    if (banner && mode === 'level' && modeTicks < AMBUSH_BANNER_TICKS) {
      ctx.fillStyle = 'rgba(0, 4, 2, 0.72)';
      ctx.fillRect(0, 44, VIEW_W, 14);
      drawCentred(ctx, banner, VIEW_W / 2, 48, '#ff8a6a');
    }
    const hunters = world.huntersLeft();
    if ((level.mustKillAll || (world.rescue && world.rescue.needsClear && !world.rescue.done)) && mode === 'level' && hunters > 0) {
      // How many are left to drive off.
      const text = AREA.protomacLeft(hunters);
      drawText(ctx, text, VIEW_W - 8 - textWidth(text), 8, '#ff8a6a');
    }
    // And how many of the Epsilon: in the fight that cannot be left, and where they keep the way shut (the jail).
    const heldShut = level.mustKillAll || (world.rescue && world.rescue.needsClear && !world.rescue.done);
    if ((level.lastKneels || heldShut) && mode === 'level' && !world.boss() && world.epsilonLeft() > 0) {
      const text = AREA.epsilonLeft(world.epsilonLeft());
      drawText(ctx, text, VIEW_W - 8 - textWidth(text), 26, '#ff8a6a');
    }
    // And of a raiding party's soldiers, who all have to die as well as the buggy going.
    if (level.kind === 'raid' && mode === 'level' && world.left('soldier') > 0) {
      const text = AREA.soldiersLeft(world.left('soldier'));
      drawText(ctx, text, VIEW_W - 8 - textWidth(text), 26, '#ff8a6a');
    }
    if (mode === 'clear') {
      ctx.fillStyle = 'rgba(0, 4, 2, 0.72)';
      ctx.fillRect(0, 100, VIEW_W, 28);
      drawCentred(ctx, [level.name, AREA.cleared], VIEW_W / 2, 106, '#d8ffe0');
    }
  }

  // Whoever is waiting to be rescued, facing the way the party comes from.
  // Someone phased into a wall shows through the wall's near half. Someone
  // `crouched` keeps down behind cover (the last frame of the sheet).
  function drawRescue(camX) {
    const r = world.rescue;
    if (!r || r.done) return;
    const x = Math.round(r.x - camX), y = r.y - 32;
    ctx.save();
    ctx.translate(x + 16, y);
    ctx.scale(-1, 1);
    ctx.drawImage(sprites[r.who], (r.crouched ? CROUCH : 0) * 16, 0, 16, 32, 0, 0, 16, 32);
    ctx.restore();
    if (r.companion === 'squishy') {
      // Squishy, standing behind Burke and facing the same way.
      ctx.save();
      ctx.translate(x + 38, r.y - 24);
      ctx.scale(-1, 1);
      ctx.drawImage(squishy, 0, 0, 20, 24, 0, 0, 20, 24);
      ctx.restore();
    }
    if (r.phased) {
      // The wall over the half of him that is inside it, not quite solid.
      ctx.save();
      ctx.globalAlpha = 0.8;
      const tx = Math.floor((r.x + 8) / TILE);
      for (let ty = Math.floor(y / TILE); ty <= Math.floor((r.y - 1) / TILE); ty++) {
        const id = level.get(level.fg, tx, ty);
        if (id) ctx.drawImage(tiles, (id - 1) * TILE, 0, TILE, TILE, tx * TILE - camX, ty * TILE, TILE, TILE);
      }
      ctx.restore();
      ctx.fillStyle = Math.floor(tick / 6) % 2 ? '#c8f0ff' : '#6a8aa0'; // where he meets the stone
      for (let i = 0; i < 4; i++) ctx.fillRect(tx * TILE - camX, y + 6 + ((i * 7 + tick) % 24), 1, 2);
    } else if (Math.floor(tick / 30) % 2 === 0 && (!r.needsClear || world.foesLeft() === 0)) {
      drawText(ctx, AREA.help, x + 1, y - (r.crouched ? 0 : 9), '#d8ffe0');
    }
  }

  function renderGameOver() {
    ctx.fillStyle = '#020504';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawCentred(ctx, GAME_OVER.title, VIEW_W / 2, 84, '#ff5a3c');
    drawCentred(ctx, wrapText(gameOverCaption, 44), VIEW_W / 2, 104, '#b8d8c8');
    if (modeTicks > GAME_OVER_HOLD && Math.floor(modeTicks / 30) % 2 === 0) {
      drawCentred(ctx, GAME_OVER.prompt, VIEW_W / 2, 150, '#5a8a70');
    }
  }

  // The title screen: the logo over a sky of stars and the green glow on the
  // horizon, and under it a menu. Options has what the map's menu has, for
  // setting up before going in.
  const TITLE_STARS = Array.from({ length: 70 }, (_, i) => ({
    x: Math.floor(Math.abs(Math.sin(i * 12.9898) * 43758.5453) % VIEW_W),
    y: Math.floor(Math.abs(Math.sin(i * 78.233) * 12543.531) % 200),
    phase: i * 1.7, bright: i % 5 === 0,
  }));
  function renderTitle() {
    ctx.fillStyle = '#020308';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    for (const star of TITLE_STARS) {
      const lit = Math.sin(modeTicks * 0.03 + star.phase);
      if (lit < -0.6) continue;
      ctx.fillStyle = star.bright && lit > 0.3 ? '#ffffff' : lit > 0 ? '#8a9ad8' : '#3a4270';
      ctx.fillRect(star.x, star.y, 1, 1);
    }
    for (let i = 0; i < 36; i++) {
      ctx.fillStyle = `rgba(60, 200, 90, ${(0.006 * i * (1 + 0.15 * Math.sin(modeTicks * 0.02))).toFixed(3)})`;
      ctx.fillRect(0, VIEW_H - 36 + i, VIEW_W, 1);
    }
    drawLogo(ctx, Math.floor((VIEW_W - LOGO_W) / 2), 44, modeTicks);

    const items = titleMenu();
    const sub = titleOptions || titleDifficulty;
    const top = sub ? 136 : 132;
    if (sub) drawCentred(ctx, titleOptions ? TITLE.options : TITLE.difficulty, VIEW_W / 2, 118, '#7ab890');
    for (const [i, item] of items.entries()) {
      const chosen = i === titleChoice, y = top + i * 14;
      drawCentred(ctx, item.label, VIEW_W / 2, y, chosen ? '#d8ffe0' : '#5a8a70');
      if (chosen) drawCrystal(ctx, Math.round(VIEW_W / 2 - textWidth(item.label) / 2) - 11, y, modeTicks);
    }
    // What a difficulty does, and that starting erases the saved game.
    const below = top + items.length * 14 + 6;
    if (items[titleChoice].about) drawCentred(ctx, items[titleChoice].about, VIEW_W / 2, below, '#b8d8c8');
    if (items[titleChoice].warn) drawCentred(ctx, TITLE.newGameWarning, VIEW_W / 2, below + (items[titleChoice].about ? 10 : 0), '#ff8a6a');
    drawCentred(ctx, sub ? COMMON.chooseOrBack : COMMON.choose, VIEW_W / 2, VIEW_H - 14, '#5a8a70');
  }

  // Head and shoulders from the idle frame of a character sheet, at 3x, in a frame.
  // `who` is a character id or a story speaker, for their face (or their
  // sheet's idle frame enlarged, if they have none), or else an image whose
  // top left is drawn enlarged (the Orion, the hauler).
  // Someone who has fallen is drawn in grey (Doug, 2026-12-21).
  function drawPortrait(who, x, y) {
    ctx.fillStyle = '#2a4a3c';
    ctx.fillRect(x - 2, y - 2, 52, 46);
    ctx.fillStyle = '#0b1814';
    ctx.fillRect(x - 1, y - 1, 50, 44);
    const c = typeof who === 'string' && byId(who);
    const shade = (img) => (c && fallen.has(c) ? grey(img) : img);
    if (typeof who === 'string' && faces[who]) ctx.drawImage(shade(faces[who]), x, y);
    else ctx.drawImage(shade(typeof who === 'string' ? portraits[who] || sprites[who] : who), 0, 0, 16, 14, x, y, 48, 42);
  }

  // A picture in greys, made once and kept. (Not the canvas's own filter,
  // which not every browser draws.)
  const greys = new Map();
  function grey(img) {
    if (!greys.has(img)) {
      const g = document.createElement('canvas');
      g.width = img.width;
      g.height = img.height;
      const gx = g.getContext('2d');
      gx.drawImage(img, 0, 0);
      const d = gx.getImageData(0, 0, g.width, g.height);
      for (let i = 0; i < d.data.length; i += 4) {
        const l = 0.3 * d.data[i] + 0.59 * d.data[i + 1] + 0.11 * d.data[i + 2];
        d.data[i] = d.data[i + 1] = d.data[i + 2] = l;
      }
      gx.putImageData(d, 0, 0);
      greys.set(img, g);
    }
    return greys.get(img);
  }

  // Who is beside a hub's menu, and the name under them: whoever sees to
  // crystal there, or what the party came in. [portrait, name]
  function hubFace() {
    if (withKit()) return [kitHolder.id, kitHolder.name]; // out in the field with the crystal kit
    if (thomasHub() && thomasHere()) return ['thomas', VILLAGE.thomas];
    if (abandoned()) return [orion, VILLAGE.orion];
    if (atConcourse()) return [hauler, VILLAGE.hauler];
    if (atOuter()) return [player.character.id, player.character.name];
    if (atShip()) return [ship, VILLAGE.ship];
    return ['ryman', VILLAGE.ryman];
  }

  function renderVillage() {
    ctx.fillStyle = '#020504';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    if (inField()) {
      // Thomas out in the field: his menu over the map, dimmed.
      map.draw(ctx);
      ctx.fillStyle = 'rgba(2, 5, 4, 0.86)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    drawCentred(ctx, hub.name, VIEW_W / 2, 20, '#d8ffe0');
    if (atConcourse()) drawConcourse();
    else if (atShip()) drawShipHub();
    else if (atOuter()) drawOuter();
    else if (atPort()) drawPortHub();
    else if (!inField()) drawConvoy(abandoned());

    if (rosterOpen) { renderRoster(); return; }
    if (assignOpen) { renderAssign(); return; }
    if (healOpen) { renderHeal(); return; }

    const [face, name] = hubFace();
    drawPortrait(face, 20, 104);
    drawCentred(ctx, name, 44, 152, '#7ab890');
    drawHubMenu();
  }

  // The concourse's long window, from inside: red land under a clouded sky
  // that flashes, and two dead haulers on their tracks in front.
  function drawConcourse() {
    const top = 32, bottom = 92;
    const flash = Math.floor(modeTicks / 7) % 23 === 0 || Math.floor(modeTicks / 5) % 41 === 0;
    ctx.fillStyle = flash ? '#4a2a3a' : '#1a0c12';
    ctx.fillRect(8, top, VIEW_W - 16, bottom - top);
    ctx.fillStyle = '#3a1810';
    for (let x = 8; x < VIEW_W - 8; x += 2) {
      const h = 10 + Math.round(4 * Math.sin(x / 23) + 2 * Math.sin(x / 7));
      ctx.fillRect(x, bottom - h, 2, h);
    }
    ctx.fillStyle = '#6a2e22';
    ctx.fillRect(8, bottom - 4, VIEW_W - 16, 4);
    ctx.fillStyle = '#d8d4c8'; // the window's white stone frame
    ctx.fillRect(4, top - 4, VIEW_W - 8, 4);
    ctx.fillRect(4, bottom, VIEW_W - 8, 4);
    for (const x of [4, 68, 132, 196, VIEW_W - 8]) ctx.fillRect(x, top, 4, bottom - top);
    for (const x of [40, 180]) ctx.drawImage(hauler, x, bottom - 12, 16, 16);
  }

  // The ship docked at Soltaris, from out on the shell: stars, the black
  // glass running away to the edge of it, and the ship in its clamp.
  function drawShipHub() {
    const top = 32, bottom = 92;
    ctx.fillStyle = '#01010a';
    ctx.fillRect(8, top, VIEW_W - 16, bottom - top);
    for (let i = 0; i < 46; i++) {
      const lit = Math.sin(modeTicks * 0.03 + i * 1.7);
      ctx.fillStyle = lit > 0.8 ? '#ffffff' : lit > 0 ? '#8a98b8' : '#3a4468';
      ctx.fillRect(8 + ((i * 97 + i * i * 13) % (VIEW_W - 16)), top + ((i * 61 + i * i * 7) % (bottom - top - 16)), 1, 1);
    }
    ctx.fillStyle = '#0b0a12';
    ctx.fillRect(8, bottom - 14, VIEW_W - 16, 14);
    ctx.fillStyle = '#2a2840';
    ctx.fillRect(8, bottom - 14, VIEW_W - 16, 1);
    ctx.fillStyle = '#050409';
    for (let x = 20; x < VIEW_W - 8; x += 24) ctx.fillRect(x, bottom - 13, 1, 13);
    ctx.drawImage(ship, 0, 0, 16, 16, VIEW_W / 2 - 16, bottom - 40, 32, 32);
    ctx.fillStyle = '#262a32'; // the frame of the port it is seen through
    ctx.fillRect(4, top - 4, VIEW_W - 8, 4);
    ctx.fillRect(4, bottom, VIEW_W - 8, 4);
    ctx.fillRect(4, top, 4, bottom - top);
    ctx.fillRect(VIEW_W - 8, top, 4, bottom - top);
  }

  // The ancient port: the control tower and its hangar under the burning sky,
  // the Returners' ships off on the pad, and what Thomas came in against
  // the foot of it.
  function drawPortHub() {
    const ground = 92, foot = VIEW_W / 2;
    for (const [i, colour] of ['#1a0806', '#2a0c08', '#3c120a', '#56200e'].entries()) {
      ctx.fillStyle = colour;
      ctx.fillRect(0, 32 + i * 15, VIEW_W, 15);
    }
    // As many ships as are still standing, small in the distance, their lights blinking.
    for (const s of overworld.standing()) {
      const x = [226, 196, 20, 50, 80][overworld.raid.ships.indexOf(s)];
      ctx.fillStyle = '#0c0708';
      ctx.fillRect(x, ground - 9, 14, 7);
      ctx.fillRect(x + 4, ground - 12, 6, 3);
      ctx.fillRect(x + 18, ground - 24, 2, 24); // and its launch tower
      ctx.fillStyle = (modeTicks + x) % 60 < 8 ? '#ffe27a' : '#5a2a1a';
      ctx.fillRect(x + 1, ground - 7, 1, 1);
      ctx.fillRect(x + 12, ground - 7, 1, 1);
    }
    ctx.fillStyle = '#140c0a';
    ctx.fillRect(foot - 44, ground - 16, 40, 16); // the hangar
    ctx.fillRect(foot - 6, ground - 44, 12, 44);  // the tower, its top broken
    ctx.fillRect(foot - 12, ground - 52, 24, 9);
    ctx.fillRect(foot - 4, ground - 58, 2, 6);
    ctx.fillStyle = '#2a1814';
    ctx.fillRect(foot - 44, ground - 16, 38, 1);
    ctx.fillRect(foot - 12, ground - 52, 24, 1);
    ctx.fillRect(foot - 10, ground - 49, 20, 2);
    ctx.fillStyle = '#2a1410';
    ctx.fillRect(0, ground, VIEW_W, 2);
    ctx.drawImage(heap, foot + 6, ground - 15, 16, 16);
    for (let i = 0; i < 4; i++) {
      const age = (modeTicks + i * 24) % 96; // smoke off it
      ctx.fillStyle = `rgba(74, 58, 58, ${0.6 * (1 - age / 96)})`;
      ctx.fillRect(Math.round(foot + 13 + Math.sin(i + age / 14) * 3), Math.round(ground - 14 - age * 0.35), 3, 3);
    }
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = i % 3 ? '#d0503a' : '#8a2c20';
      ctx.fillRect((i * 61 + Math.floor(modeTicks * 0.1)) % VIEW_W, 32 + (i * 37 + Math.floor(modeTicks * (0.3 + (i % 4) * 0.08))) % (ground - 32), 1, 1);
    }
  }

  // Inside the crystal chamber: veins of blue in the dark, all running to
  // the one door in the middle, and light behind it.
  function drawOuter() {
    const top = 32, bottom = 92, mid = VIEW_W / 2, y0 = (top + bottom) / 2;
    ctx.fillStyle = '#070b12';
    ctx.fillRect(8, top, VIEW_W - 16, bottom - top);
    for (let i = 0; i < 9; i++) {
      const from = top + 4 + i * 6.5;
      for (let x = 10; x < mid - 14; x++) {
        const k = (x - 10) / (mid - 24), y = Math.round(from + (y0 - from) * k * k + Math.sin(x / 9 + i * 2) * 2 * (1 - k));
        ctx.fillStyle = (x - Math.floor(modeTicks * 0.7) + i * 17 + 9999) % 46 < 5 ? '#a8f0ff' : i % 2 ? '#16405e' : '#2a7ab0';
        ctx.fillRect(x, y, 1, i % 3 ? 1 : 2);
        ctx.fillRect(VIEW_W - 1 - x, y, 1, i % 3 ? 1 : 2);
      }
    }
    const glow = 2 + Math.round(Math.sin(modeTicks / 14));
    ctx.fillStyle = 'rgba(122, 224, 255, 0.2)';
    ctx.fillRect(mid - 14 - glow, y0 - 20 - glow, 28 + glow * 2, 40 + glow * 2);
    ctx.fillStyle = '#26384e';
    ctx.fillRect(mid - 14, y0 - 20, 28, 40);
    ctx.fillStyle = '#7ae0ff';
    ctx.fillRect(mid - 9, y0 - 15, 18, 35);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(mid - 4, y0 - 10, 8, 30);
  }

  // Splitting the party at Soltaris: everyone, which party each is in, and
  // the one under the cursor shown large on the left.
  function renderSplit() {
    ctx.fillStyle = '#020504';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawCentred(ctx, SPLIT.title, VIEW_W / 2, 20, '#d8ffe0');
    drawCentred(ctx, SPLIT.about, VIEW_W / 2, 34, '#7ab890');
    drawCentred(ctx, SPLIT.kit, VIEW_W / 2, 44, '#e8b8c8');
    const list = splitList(), pick = list[split.at];
    if (pick) drawPortrait(pick.id, 20, 64);
    const colours = ['#ffd866', '#7ae8ff'];
    for (const [i, c] of list.entries()) {
      const y = 64 + i * 10, chosen = i === split.at, g = split.side.get(c);
      drawText(ctx, c.name, 92, y, chosen ? '#ffffff' : '#b8d8c8');
      drawText(ctx, SPLIT.groups[g], 150, y, colours[g]);
      if (splitLeads(c)) drawText(ctx, SPLIT.leader, 198, y, '#e8b8c8');
      if (chosen && Math.floor(modeTicks / 20) % 2 === 0) { ctx.fillStyle = '#d8ffe0'; ctx.fillRect(84, y + 2, 3, 1); }
    }
    const goY = 64 + list.length * 10 + 6, onGo = split.at === list.length;
    drawText(ctx, SPLIT.go, 92, goY, splitReady() ? (onGo ? '#ffffff' : '#a6e8b8') : '#2f4a3c');
    if (onGo && Math.floor(modeTicks / 20) % 2 === 0) { ctx.fillStyle = '#d8ffe0'; ctx.fillRect(84, goY + 2, 3, 1); }
    for (const g of [0, 1]) {
      // The number is red while the party is too big, or empty.
      const label = `${SPLIT.groups[g]}: `, x = g ? 150 : 92;
      drawText(ctx, label, x, 180, colours[g]);
      drawText(ctx, String(splitGroup(g).length), x + textWidth(label), 180, splitFits(g) ? colours[g] : '#ff4a3a');
    }
    // On SET OUT with the parties wrong, why it cannot be chosen.
    const wrong = onGo && !splitReady();
    drawCentred(ctx, wrong ? SPLIT.goOff : SPLIT.hint, VIEW_W / 2, 200, wrong ? '#ff8a6a' : '#5a8a70');
  }

  // The Village: the convoy at rest, side on: hulls off the ground, a
  // lantern on each, runes glowing underneath. The tall one is the Exernev.
  // The Village's vehicles in a row, hovering. `dead` is the Village after
  // the time skip: the same hulls down on the ground and dark, under a
  // red sky, with ash drifted against them and falling.
  function drawConvoy(dead = false) {
    const hulls = [[14, 22, 12], [44, 30, 16], [82, 26, 12], [116, 44, 30], [168, 28, 14], [204, 20, 10], [230, 16, 12]];
    const ground = 92;
    if (dead) {
      for (const [i, colour] of ['#1a0806', '#2a0c08', '#3c120a', '#56200e'].entries()) {
        ctx.fillStyle = colour;
        ctx.fillRect(0, 32 + i * 15, VIEW_W, 15);
      }
      ctx.fillStyle = '#2a1410';
      ctx.fillRect(0, ground, VIEW_W, 2);
      for (const [i, [x, w, h]] of hulls.entries()) {
        const sunk = i % 3;              // each has settled a little differently
        ctx.fillStyle = '#140c0a';
        ctx.fillRect(x, ground - h + sunk, w, h - sunk);
        ctx.fillStyle = '#2a1814';
        ctx.fillRect(x, ground - h + sunk, w, 1);
        ctx.fillStyle = '#7a2c20';       // ash against the hull
        ctx.fillRect(x - 2, ground - 1, 5, 1);
        ctx.fillRect(x + w - 2, ground - 2, 4, 2);
      }
      for (let i = 0; i < 26; i++) {
        ctx.fillStyle = i % 3 ? '#d0503a' : '#8a2c20';
        ctx.fillRect((i * 61 + Math.floor(modeTicks * 0.1)) % VIEW_W, 32 + (i * 37 + Math.floor(modeTicks * (0.3 + (i % 4) * 0.08))) % (ground - 32), 1, 1);
      }
      return;
    }
    ctx.fillStyle = '#0c1a16';
    ctx.fillRect(0, ground, VIEW_W, 2);
    for (const [i, [x, w, h]] of hulls.entries()) {
      const bob = Math.round(Math.sin(modeTicks / 40 + i * 1.7));
      const y = ground - 6 - h + bob;
      ctx.fillStyle = '#1c2e26';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#2f4a3c';
      ctx.fillRect(x, y, w, 1);
      ctx.fillStyle = '#ffd27a';
      ctx.fillRect(x + Math.floor(w / 2), y + 3, 1, 2);
      ctx.fillStyle = Math.floor(modeTicks / 12 + i) % 3 ? '#5a9aff' : '#2a4a8a';
      ctx.fillRect(x + 2, y + h, w - 4, 1);
    }
  }

  function drawHubMenu() {
    for (const [i, item] of villageMenu().entries()) {
      const chosen = i === villageChoice;
      const colour = item.off ? (chosen ? '#6a7a72' : '#2f4a3c') : chosen ? '#d8ffe0' : '#5a8a70';
      drawText(ctx, item.label, 92, 104 + i * 10, colour);
      if (chosen && Math.floor(modeTicks / 20) % 2 === 0) {
        ctx.fillStyle = '#d8ffe0';
        ctx.fillRect(84, 106 + i * 10, 3, 1);
      }
    }

    // What the party holds.
    const spare = POWER_IDS.reduce((n, k) => n + crystal.powers[k], 0);
    const held = [[VILLAGE.unidentified, crystal.raw], [VILLAGE.biomedical, crystal.biomedical], [VILLAGE.reanimation, crystal.reanimation], [VILLAGE.toAssign, spare]];
    for (const [i, [label, count]] of held.entries()) {
      drawCrystal(ctx, 176, 104 + i * 10, modeTicks + i * 13);
      drawText(ctx, `${label} ${count}`, 186, 104 + i * 10, count ? '#b8d8c8' : '#3a5a4c');
    }
    // And under those, what the story has given it: one of each, in another colour.
    for (const [i, k] of storyCrystal().entries()) {
      const y = 104 + (held.length + i) * 10;
      drawCrystal(ctx, 176, y, modeTicks + i * 29);
      drawText(ctx, CRYSTAL_KINDS[k].name, 186, y, '#ffd866');
    }

    // One line: what was just done, or that Ryman is waiting.
    if (villageNote) drawCentred(ctx, villageNote, VIEW_W / 2, 180, '#d8ffe0');
    else if (story.beat.at === 'village' && !thomasHub()) drawCentred(ctx, VILLAGE.waiting, VIEW_W / 2, 180, '#ffd866');
    else if (beaconPending()) drawCentred(ctx, VILLAGE.showThomas, VIEW_W / 2, 180, '#ffd866');

    // The party.
    for (const [i, c] of party.entries()) {
      const y = 194 + i * 10;
      drawText(ctx, c.name, 40, y, '#d8ffe0');
      drawHealth(c, 76, y);
    }
  }

  // Everyone and their health, to pick who a biomedical crystal goes to, or
  // who of the fallen a reanimation crystal raises. The one under the
  // cursor is shown large on the left, over what there is of each.
  function renderHeal() {
    const list = healList();
    drawPortrait(list[healChoice].id, 20, 104);
    drawCentred(ctx, `${VILLAGE.biomedical} ${crystal.biomedical}`, 44, 152, crystal.biomedical ? '#7ab890' : '#3a5a4c');
    drawCentred(ctx, `${VILLAGE.reanimation} ${crystal.reanimation}`, 44, 160, crystal.reanimation ? '#7ab890' : '#3a5a4c');
    for (const [i, c] of list.entries()) {
      const y = 104 + i * 10, chosen = i === healChoice, down = fallen.has(c);
      drawText(ctx, c.name, 92, y, chosen ? '#ffffff' : down ? '#a04038' : party.includes(c) ? '#d8ffe0' : '#7ab890');
      if (down) drawText(ctx, ROSTER.fallen, 132, y, '#a04038');
      else drawHealth(c, 132, y);
      if (chosen && Math.floor(modeTicks / 20) % 2 === 0) {
        ctx.fillStyle = '#d8ffe0';
        ctx.fillRect(84, y + 2, 3, 1);
      }
    }
    drawCentred(ctx, villageNote || VILLAGE.healHint, VIEW_W / 2, 196, villageNote ? '#d8ffe0' : '#5a8a70');
    drawCentred(ctx, COMMON.back, VIEW_W / 2, 210, '#5a8a70');
  }

  // Who wears what, with how many vials are left to hand out under the list. The one
  // under the cursor is shown large on the left, over the name of their crystal.
  function renderAssign() {
    const list = assignList(), pick = list[assignChoice];
    const worn = wornBy(pick);
    drawPortrait(pick.id, 20, 104);
    if (!worn.length) drawCentred(ctx, VILLAGE.noCrystal, 44, 152, '#3a5a4c');
    for (const [i, k] of worn.entries()) drawCentred(ctx, CRYSTAL_KINDS[k].name, 44, 152 + i * 8, '#7ae8ff');
    if (assignPicking) { renderAssignKinds(pick, worn); return; }
    for (const [i, c] of list.entries()) {
      const y = 104 + i * 10, chosen = i === assignChoice, has = wornBy(c);
      const colour = fallen.has(c) ? '#a04038' : party.includes(c) ? '#d8ffe0' : '#7ab890';
      drawText(ctx, c.name, 92, y, chosen ? '#ffffff' : colour);
      const text = has.length ? kindNames(has) : VILLAGE.noCrystal;
      drawText(ctx, text, 132, y, has.length ? '#7ae8ff' : '#3a5a4c');
      if (fallen.has(c)) drawText(ctx, ROSTER.fallen, Math.max(180, 132 + textWidth(text) + 6), y, '#a04038');
      if (chosen && Math.floor(modeTicks / 20) % 2 === 0) {
        ctx.fillStyle = '#d8ffe0';
        ctx.fillRect(84, y + 2, 3, 1);
      }
    }
    // How many vials nobody wears. Which kinds they are is on the list that picking someone opens.
    const unused = POWER_IDS.reduce((n, k) => n + crystal.powers[k], 0);
    drawText(ctx, VILLAGE.unused(unused), 92, 104 + list.length * 10 + 4, unused ? '#b8d8c8' : '#3a5a4c');
    // What was just done, or what their crystal does; and under it, the buttons.
    drawCentred(ctx, villageNote || (worn.length === 1 ? CRYSTAL_KINDS[worn[0]].does : ''), VIEW_W / 2, 206, villageNote ? '#d8ffe0' : '#7ae8ff');
    drawCentred(ctx, !fallen.has(pick) ? VILLAGE.assignHint : worn.length ? VILLAGE.assignHintFallen : COMMON.back, VIEW_W / 2, 218, '#5a8a70');
  }

  // The list of kinds for `pick`, in place of the list of people: how many
  // of each are spare, which one they wear, and what the one under the cursor does.
  function renderAssignKinds(pick, worn) {
    const kinds = kindsFor(pick), at = kinds[assignKind];
    drawText(ctx, VILLAGE.assignFor(pick.name), 92, 104, '#d8ffe0');
    // Eleven rows fit, clear of the line under them. A longer list scrolls with the cursor.
    const pitch = kinds.length > 9 ? 8 : 9, ROWS = 11;
    const first = Math.max(0, Math.min(kinds.length - ROWS, assignKind - Math.floor(ROWS / 2)));
    if (first > 0) drawText(ctx, '...', 72, 115, '#5a8a70');
    if (first + ROWS < kinds.length) drawText(ctx, '...', 72, 115 + (ROWS - 1) * pitch, '#5a8a70');
    for (const [i, k] of kinds.entries()) {
      if (i < first || i >= first + ROWS) continue;
      const y = 115 + (i - first) * pitch, chosen = i === assignKind;
      const given = STORY_CRYSTAL.includes(k); // the story's: listed, in another colour, and not to be worn
      drawText(ctx, k ? CRYSTAL_KINDS[k].name : VILLAGE.assignNothing, 92, y, chosen ? '#ffffff' : given ? '#ffd866' : k ? '#7ae8ff' : '#7ab890');
      if (k && crystal.powers[k] > 0) drawText(ctx, VILLAGE.spareCount(crystal.powers[k]), 140, y, '#b8d8c8');
      if (k && worn.includes(k)) drawText(ctx, VILLAGE.worn, 160, y, '#5a8a70');
      // The abilities: one of them at most can be worn.
      if (k && !given && isActive(k)) drawText(ctx, VILLAGE.ability, 182, y, '#6a8a9a');
      if (chosen && Math.floor(modeTicks / 20) % 2 === 0) {
        ctx.fillStyle = '#d8ffe0';
        ctx.fillRect(84, y + 2, 3, 1);
      }
    }
    drawCentred(ctx, villageNote || (at ? CRYSTAL_KINDS[at].does : ''), VIEW_W / 2, 206, villageNote ? '#d8ffe0' : STORY_CRYSTAL.includes(at) ? '#ffd866' : '#7ae8ff');
    drawCentred(ctx, VILLAGE.assignKindHint, VIEW_W / 2, 218, '#5a8a70');
  }

  function drawHealth(c, x, y) {
    for (let k = 0; k < c.maxHealth; k++) {
      ctx.fillStyle = k < healthOf(c) ? '#ff5a3c' : '#2a2030';
      ctx.fillRect(x + k * 4, y, 3, 5);
    }
  }

  // Everyone who has joined, where they are, and how they are. The one under
  // the cursor is shown large on the left.
  function renderRoster() {
    const list = rosterList();
    const pick = list[rosterChoice];
    drawPortrait(pick.id, 20, 104);
    drawCentred(ctx, ROSTER.partySize(party.length, PARTY_SIZE), 44, 152, '#7ab890');
    for (const [i, c] of list.entries()) {
      const y = 104 + i * 10, chosen = i === rosterChoice;
      const where = fallen.has(c) ? ROSTER.fallen : party.includes(c) ? ROSTER.inParty : otherSquad && otherSquad.party.includes(c) ? ROSTER.withOther : atOuter() ? ROSTER.inReserve : atConcourse() ? ROSTER.atConcourse : atShip() ? ROSTER.aboard : atPort() ? ROSTER.atPort : ROSTER.atVillage;
      const colour = fallen.has(c) ? '#a04038' : party.includes(c) ? '#d8ffe0' : '#7ab890';
      drawText(ctx, c.name, 92, y, chosen ? '#ffffff' : colour);
      drawText(ctx, where, 132, y, colour);
      if (chosen && Math.floor(modeTicks / 20) % 2 === 0) {
        ctx.fillStyle = '#d8ffe0';
        ctx.fillRect(84, y + 2, 3, 1);
      }
    }
    // A little under the list, or half way between it and the line below when all eight are on it.
    const HINT_Y = 196, listEnd = 104 + (list.length - 1) * 10 + 5;
    if (!fallen.has(pick)) drawHealth(pick, 92, Math.min(listEnd + 11, Math.floor((listEnd + HINT_Y - 5) / 2)));
    const hint = fallen.has(pick) ? ROSTER.hintRaise
      : party.includes(pick) ? (atConcourse() ? ROSTER.hintLeaveConcourse : atShip() ? ROSTER.hintLeaveShip : atPort() ? ROSTER.hintLeavePort : atOuter() ? ROSTER.hintLeaveOuter : ROSTER.hintLeave)
      : otherSquad && otherSquad.party.includes(pick) ? '' : refuses(pick) ? ROSTER.hintStays : ROSTER.hintTake;
    drawCentred(ctx, villageNote || hint, VIEW_W / 2, HINT_Y, villageNote ? '#d8ffe0' : '#5a8a70');
    drawCentred(ctx, COMMON.back, VIEW_W / 2, 210, '#5a8a70');
  }

  function renderStory() {
    const { title, speaker } = pageHeads[pageIndex];
    const budget = drawStoryPage(ctx, {
      title, portrait: speaker && ((x, y) => drawPortrait(speaker, x, y)), lines: pages[pageIndex],
      letters: pageTicks * STORY_LETTERS_PER_TICK, index: pageIndex, count: pages.length,
    });
    // How to go on.
    if (budget > 0 && Math.floor(modeTicks / 30) % 2 === 0) drawCentred(ctx, STORY_PROMPT, VIEW_W / 2, 208, '#5a8a70');
  }

  // What the Forge is to make: the anti-crystal's charge, which is fixed,
  // the kinds on offer with the charges put into each and how many the
  // party holds already, the charges left, and Thomas on the row under the cursor.
  function renderForge() {
    ctx.fillStyle = '#020504';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawCentred(ctx, FORGE.title, VIEW_W / 2, 8, '#7ab890');
    drawCentred(ctx, FORGE.left(forgeLeft(), FORGE_CHARGES), VIEW_W / 2, 18, '#d8ffe0');
    // Every charge as a light: the anti-crystal's, those in the mix, and those left.
    for (let i = 0; i < FORGE_CHARGES; i++) {
      ctx.fillStyle = i === 0 ? '#ffd040' : i < FORGE_CHARGES - forgeLeft() ? '#7ae8ff' : '#2a4a3c';
      ctx.fillRect(VIEW_W / 2 - FORGE_CHARGES * 5 + i * 10 + 2, 28, 6, 4);
    }
    // Rows of 8px, and the note and Thomas below wherever the list ends, so
    // a new kind of crystal pushes them down instead of running into them.
    const ROW = 8, top = 48, NAME = 48, COUNT = 137, HELD = 178;
    drawText(ctx, FORGE.make, Math.round(COUNT + 2 - textWidth(FORGE.make) / 2), top - 10, '#5a8a70');
    drawText(ctx, FORGE.have, Math.round(HELD + 2 - textWidth(FORGE.have) / 2), top - 10, '#5a8a70');
    let y = top;
    for (const [i, k] of forgeRows.entries()) {
      const chosen = i === forgeChoice, blink = Math.floor(modeTicks / 20) % 2 === 0;
      if (k === 'commit') {
        y += 4;
        drawText(ctx, FORGE.commit, NAME, y, forgeLeft() > 0 ? (chosen ? '#7ab890' : '#3a5a4c') : chosen ? '#ffffff' : '#d8ffe0');
      } else {
        const anti = k === 'anti', n = anti ? 1 : forgeMix[k] || 0;
        drawText(ctx, forgeName(k), NAME, y, anti ? '#ffd040' : chosen ? '#ffffff' : '#7ae8ff');
        drawText(ctx, `${n}`, COUNT, y, anti ? '#ffd040' : n ? '#ffffff' : '#3a5a4c');
        if (!anti) drawText(ctx, FORGE.held(forgeHeld(k)), HELD, y, forgeHeld(k) ? '#b8d8c8' : '#3a5a4c');
        if (chosen && !anti) {
          // Arrows either side of the count, for as far as it goes each way.
          ctx.fillStyle = '#d8ffe0';
          for (let c = 0; c < 3; c++) {
            if (n > 0) ctx.fillRect(COUNT - 8 + c, y + 2 - c, 1, 1 + c * 2);
            if (forgeLeft() > 0) ctx.fillRect(COUNT + 11 - c, y + 2 - c, 1, 1 + c * 2);
          }
        }
      }
      if (chosen && blink) {
        ctx.fillStyle = '#d8ffe0';
        ctx.fillRect(NAME - 8, y + 2, 3, 1);
      }
      y += ROW;
    }
    drawCentred(ctx, forgeNote, VIEW_W / 2, y + 4, '#d8ffe0');
    y += 16;
    for (const line of wrapText(forgeSays(forgeRows[forgeChoice]), HELP_WRAP)) {
      if (line) drawText(ctx, line, 12, y, '#7ab890');
      y += line ? 8 : 4;
    }
    drawCentred(ctx, forgeRows[forgeChoice] === 'commit' ? FORGE.hintCommit : FORGE.hint, VIEW_W / 2, 226, '#5a8a70');
  }

  function render() {
    renderScene();
    if (fade) drawFade();
  }

  // A question over the map, as the pause menu is: its title, the question, and the answers.
  function renderChoice() {
    map.draw(ctx);
    const lines = wrapText(choice.text, 30);
    const w = 160, h = 34 + lines.length * 8 + choice.items.length * 11;
    const x = Math.floor((VIEW_W - w) / 2), y = Math.floor((VIEW_H - h) / 2);
    ctx.fillStyle = 'rgba(0, 4, 2, 0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#4a2a3c';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = '#100709';
    ctx.fillRect(x, y, w, h);
    drawCentred(ctx, choice.title, VIEW_W / 2, y + 6, '#ff8a6a');
    drawCentred(ctx, lines, VIEW_W / 2, y + 17, '#d8c8c0');
    const top = y + 22 + lines.length * 8;
    for (const [i, item] of choice.items.entries()) {
      const chosen = i === choice.at;
      drawText(ctx, item.label, x + 30, top + i * 11, chosen ? '#ffe0d0' : '#8a6a64');
      if (chosen && Math.floor(modeTicks / 20) % 2 === 0) {
        ctx.fillStyle = '#ffe0d0';
        ctx.fillRect(x + 22, top + 2 + i * 11, 3, 1);
      }
    }
    drawCentred(ctx, COMMON.choose, VIEW_W / 2, y + h + 6, '#8a6a64');
  }

  function renderScene() {
    if (helpOpen) { renderHelp(); return; }
    if (saves) { renderSaves(); return; }
    if (mode === 'gameover') { renderGameOver(); return; }
    if (mode === 'ending') { ending.draw(ctx); return; }
    if (mode === 'gate') { gateScene.draw(ctx); return; }
    if (mode === 'liftoff') { renderLevel(); return; }
    if (mode === 'voyage') { voyage.draw(ctx); return; }
    if (mode === 'split') { renderSplit(); return; }
    if (mode === 'title') { renderTitle(); return; }
    if (mode === 'story') { renderStory(); return; }
    if (mode === 'forge') { renderForge(); return; }
    if (mode === 'village') { renderVillage(); return; }
    if (mode === 'choice') { renderChoice(); return; }
    if (mode === 'overworld') {
      // The objective's place, if it is on this map. Taking the gate means
      // going to Saigon, and the hall inside the concourse is reached from
      // the concourse (or, from Throme, by way of the gate in Saigon).
      const at = story.beat.at === 'gate' ? (map === overworld ? 'saigon' : null)
        : story.beat.at === 'hall' ? (map === overworld ? 'saigon' : 'concourse')
        : story.beat.at === 'caught' || story.beat.at === 'identify' ? 'village' // back to the Village (the first time, the party only thinks so)
        : (story.beat.at === 'command' || story.beat.at === 'tent') && map === overworld ? 'camp' // the command post is inside the encampment
        : story.beat.at === 'tent' ? 'command' // and Gan's tent is behind its door
        : towerGoal() || story.beat.at === 'ship' ? 'port' : story.beat.at; // and the tower and the ships are at the port
      // Somewhere on Molunis is reached, from Throme, by the gate in Saigon.
      const goal = at && (map.cityFor(at) || (map === overworld && molunis.cityFor(at) && overworld.cityFor('saigon')));
      // At Soltaris, an arrow to the override in the half the party is in, all the time (Doug, 2026-12-24).
      map.draw(ctx, goal || null, map === soltaris && otherSquad ? bearing(soltaris, soltaris.vehicle.y < soltaris.height * TILE / 2 ? 'b' : 'a') : null);
      // The current objective, top right.
      const text = story.beat.goal;
      drawText(ctx, text, VIEW_W - 8 - textWidth(text), 8, '#a6e8b8');
      if (defending() && map === molunis && molunis.raid) {
        // How many raiding parties are still to be stopped: on the sand, or yet to drive out.
        const left = MAP.raidersLeft(molunis.raidersLeft());
        drawText(ctx, left, VIEW_W - 8 - textWidth(left), 26, '#ff8a6a');
        if (canDispatch()) {
          const hint = otherSquad ? MAP.switchHint : MAP.dispatchHint;
          drawText(ctx, hint, VIEW_W - 8 - textWidth(hint), 35, '#a6e8b8');
        }
      }
      if (map === soltaris && canDispatch()) {
        const hint = soltaris.feint === 'told' ? SOLTARIS_WORDS.feintHint : MAP.switchHint;
        drawText(ctx, hint, VIEW_W - 8 - textWidth(hint), 26, '#a6e8b8');
      }
      if (takingShip() && map === overworld) {
        // How many ships are still standing on the pad.
        const left = MAP.shipsLeft(overworld.standing().length);
        drawText(ctx, left, VIEW_W - 8 - textWidth(left), 26, '#ff8a6a');
      }
      if (notice) {
        ctx.fillStyle = 'rgba(0, 4, 2, 0.72)';
        ctx.fillRect(0, 44, VIEW_W, 14);
        drawCentred(ctx, notice.text, VIEW_W / 2, 48, '#d8ffe0');
      }
    } else renderLevel();
    drawHud(player);
    // A boss's health, along the bottom of the screen (Gan).
    const boss = mode === 'level' && world && world.boss();
    if (boss) {
      const name = BOSSES[boss.kind], barW = 120, x = (VIEW_W - barW) / 2, y = VIEW_H - 14;
      drawText(ctx, name, x - textWidth(name) - 6, y - 1, '#ffb0a0');
      ctx.fillStyle = '#2a2030';
      ctx.fillRect(x, y, barW, 4);
      ctx.fillStyle = '#ff5a6a';
      ctx.fillRect(x, y, Math.ceil(barW * boss.hp / boss.maxHp), 4);
    }
    // Unidentified crystal, top right, under the objective: how much there is
    // to go back to a hub for (Doug, 2026-12-26; it was all the crystal held).
    const held = toIdentify();
    if (held > 0) {
      const text = String(held);
      drawText(ctx, text, VIEW_W - 8 - textWidth(text), 17, '#d8e4f8');
      drawCrystal(ctx, VIEW_W - 8 - textWidth(text) - 9, 17, tick);
    }
    if (menu.open) menu.draw(ctx, VIEW_W, VIEW_H, sprites, player.character, healthOf, faces);
    if (pauseOpen) drawPause();
    const f = mode === 'level' && world && world.finale;
    if (f && f.t > FINALE.kneel && f.t < FINALE.strike) {
      // Calling the fire: the sky darkens and reddens, and flickers, and nothing comes.
      const k = Math.min(1, (f.t - FINALE.kneel) / (FINALE.raised - FINALE.kneel));
      ctx.fillStyle = `rgba(60, 0, 0, ${(0.3 * k + (Math.floor(tick / 5) % 7 === 0 && f.t < FINALE.raised ? 0.12 : 0)).toFixed(3)})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    } else if (f && f.t >= FINALE.strike && f.t < FINALE.strike + 10) {
      ctx.fillStyle = `rgba(255, 240, 210, ${(1 - (f.t - FINALE.strike) / 10) * 0.8})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    if (f && f.t > FINALE.end - FINALE.fade) {
      ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(1, (f.t - FINALE.end + FINALE.fade) / FINALE.fade).toFixed(3)})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    if (wipe && wipeDark() > 0) {
      ctx.fillStyle = `rgba(0, 0, 0, ${wipeDark()})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    if (kneel && mode === 'level' && kneelDark() > 0) {
      // The slow fade out over the last of the Epsilon, on his knees.
      ctx.fillStyle = `rgba(0, 0, 0, ${kneelDark()})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }

  // The game opens on the title screen: carry on (with a saved game), start
  // again, or options. Starting again asks how hard first (difficulty.js).
  const savedGame = loadGame(), slotsUsed = listSlots().some(Boolean);
  let titleChoice = 0, titleOptions = false, titleDifficulty = false;
  function newGame(id) {
    setDifficulty(id);
    if (savedGame) clearGame();
    beginBeat(story.beat);
  }
  function titleMenu() {
    if (titleDifficulty) {
      const items = DIFFICULTY_IDS.map((id) => ({ label: TITLE.difficulties[id].name, about: TITLE.difficulties[id].about, warn: !!savedGame, run: () => newGame(id) }));
      items.push({ label: COMMON.backItem, run: closeTitleOptions });
      return items;
    }
    if (titleOptions) {
      const items = soundItems();
      if (canFullscreen) items.push({ label: document.fullscreenElement ? PAUSE.window : PAUSE.full, run: () => toggleFullscreen() });
      items.push({ label: PAUSE.help, run: () => { helpOpen = true; helpScroll = 0; } });
      items.push({ label: COMMON.backItem, run: closeTitleOptions });
      return items;
    }
    const items = [];
    if (savedGame) items.push({ id: 'continue', label: TITLE.continue, run: () => { restore(savedGame); resume(); } });
    if (savedGame || slotsUsed) items.push({ id: 'load', label: TITLE.load, run: () => openSaves(false) });
    items.push({ id: 'new', label: TITLE.newGame, warn: !!savedGame, run: () => { titleDifficulty = true; titleChoice = 0; } });
    items.push({ id: 'options', label: TITLE.options, run: () => { titleOptions = true; titleChoice = 0; } });
    return items;
  }
  function closeTitleOptions() {
    const was = titleDifficulty;
    titleOptions = titleDifficulty = false;
    const items = titleMenu();
    titleChoice = was ? items.findIndex((item) => item.label === TITLE.newGame) : items.length - 1; // back on NEW GAME, or OPTIONS
  }
  setMode('title');
  if (carryOn && savedGame) { restore(savedGame); resume(); }

  // ---- save slots ----
  // For tests and the bot; the player has the save screen. Saving copies the
  // last automatic save, so what is in a slot is what CONTINUE would load,
  // and it works from anywhere. Loading replaces the automatic save and starts the game again
  // in place from it; it resolves to false if there was nothing in the slot.
  const slots = {
    save: saveToSlot,
    load: async (slot) => {
      if (!takeFromSlot(slot)) return false;
      dev.dispose();
      letGoOfEverything();
      await start(true);
      return true;
    },
    clear: clearSlot,
    list: listSlots,
  };

  // ---- dev tools ----
  // For testing, not for players: the panel in devtools.js (the backquote
  // key) calls these. None of it is reachable from the game itself.

  // Jump to the start of a beat, with the world as it would be for someone
  // who had played straight there and done nothing optional: both maps are
  // put back to how they start, then every earlier beat is applied (its
  // places revealed, the Village moved, its objective cleared). The party,
  // its health and its crystal are left alone. The beat's pages then play
  // as usual, and drop the party wherever the beat starts.
  function devJumpTo(index) {
    overworld.reset();
    visitForfeited = false;
    overworld.boost = upgraded ? ORION_BOOST : 1; // the party keeps what it has, the faster Orion included
    molunis.reset();
    campMap.reset();
    soltaris.reset();
    docked = false;
    kitHolder = null;
    split = null;
    voyageDone = dockThen = gateDone = null;
    bikesGone.length = 0;
    dronesGone.length = 0;
    campGone.length = 0;
    campAlert = 0;
    choice = null;
    map = overworld;
    for (const beat of BEATS.slice(0, index)) {
      for (const area of beat.reveals) reveal(area);
      for (const id of beat.recruits || []) recruit(byId(id));
      for (const id of beat.assigns || []) assign(byId(id));
      if (beat.village) overworld.moveCity('village', ...beat.village);
      if (beat.at === 'home') { map = overworld; continue; } // back through the gate, to the Orion
      if (beat.at === 'gate') {
        map = molunis;
        overworld.parkAt(overworld.cityFor('saigon')); // the Orion stays in Saigon
        continue;
      }
      const goal = beat.at && map.cityFor(beat.at);
      if (!goal) continue;
      if (!goal.hub && !goal.again) {
        map.markCleared(goal);
        // And the stages that lead into it (the road north, into Cisguard).
        for (const c of map.cities) if (c.leadsTo === goal.area) map.markCleared(c);
      }
      if (!goal.inside) map.parkAt(goal);
    }
    story.index = index;
    mendThomas();
    if (refuses(THOMAS)) thomasLeavesParty(false); // where the story has him keeping to a hub
    fade = null;
    swap = null;
    helpOpen = false;
    pauseOpen = false;
    saves = null;
    notice = null;
    ambush = false;
    ambushBike = null;
    ambushDir = null;
    raidBuggy = null;
    kneel = null;
    helpCame = index > LANDING_BEAT;
    recallSquad();
    menu.open = false;
    devStandUp();
    if (timeSkipped()) overworld.burn();
    if (beatRead(DESERT_BEAT)) overworld.openDesert();
    if (helpCame) { overworld.fellSpare(); overworld.leaveHeap(); }
    keepPortOpen();
    wipe = null;
    // From reaching the command post until Gan has talked, the party is inside the encampment.
    // From the ship's leaving Throme on, the party is on its way to Soltaris, or there.
    if (index > LIFT_BEAT) map = soltaris;
    if (index > CAMP_BEAT && index <= GAN_BEAT) {
      map = campMap;
      campMap.parkAt(campMap.cityFor('command'));
      campAlert = 1;
      putOutPatrols();
    }
    beginBeat(story.beat);
  }

  // Everyone joins, and the party is topped up to four from the living.
  function devFillRoster() {
    for (const c of CHARACTERS) assign(c);
    for (const c of benched()) if (party.length < PARTY_SIZE && !refuses(c)) party.push(c);
    devStandUp();
    save();
  }

  // Everyone who fell is raised, and everyone is put at full health.
  function devHealAll() {
    fallen.clear();
    for (const c of CHARACTERS) player.health[c.id] = c.maxHealth;
    player.loadGuns();
    for (const c of benched()) if (party.length < PARTY_SIZE && !refuses(c)) party.push(c);
    devStandUp();
    save();
  }

  // Everyone living on the roster is dressed in a random mix of worn
  // crystal: one or two kinds each, as many as they can wear. What they wore
  // goes back to the spares first; a kind with a spare uses it, and one
  // without is made. The kinds there is only one of (`found`) go
  // to one person each at most.
  function devDressAll() {
    const alive = rosterList().filter((c) => !fallen.has(c));
    for (const c of alive) dress(c, []);
    const unique = new Set();
    for (const c of alive) {
      const kinds = [];
      const pool = POWER_IDS.filter((k) => !(POWERS[k].found && unique.has(k))).sort(() => Math.random() - 0.5);
      const want = 1 + Math.floor(Math.random() * SLOTS);
      for (const k of pool) {
        if (kinds.length >= want) break;
        if (canWear([...kinds, k])) kinds.push(k);
      }
      for (const k of kinds) {
        if (POWERS[k].found) unique.add(k);
        if (!crystal.powers[k]) crystal.powers[k]++;
      }
      dress(c, kinds);
    }
  }

  // Crystal for the hubs: biomedical and reanimation, and some unidentified.
  function devGiveMedical() {
    crystal.biomedical += 5;
    crystal.reanimation += 2;
    crystal.raw += 3;
    save();
  }

  // A character on the panel's roster, clicked: someone who has not joined
  // joins, someone waiting goes into the party if there is room, and someone
  // in it comes out (not the last). The fallen are left alone: raise them first.
  function devToggle(id) {
    const c = byId(id);
    if (fallen.has(c)) return;
    if (!recruited.has(c)) assign(c);
    else if (party.includes(c)) { if (party.length > 1) party = party.filter((m) => m !== c); }
    else if (party.length < PARTY_SIZE && !(otherSquad && otherSquad.party.includes(c))) party.push(c);
    if (!party.includes(player.character)) {
      menu.open = false;
      swap = null;
      player.revive(party[0], world);
    }
    save();
  }

  // A random party of up to four from everyone living who will go out.
  function devShuffle() {
    const pool = living().filter((c) => !refuses(c) && !(otherSquad && otherSquad.party.includes(c))).sort(() => Math.random() - 0.5);
    if (!pool.length) return;
    party = pool.slice(0, PARTY_SIZE);
    menu.open = false;
    swap = null;
    player.revive(party[0], world);
    save();
  }

  // Wherever the party is, it is put straight back at its world's hub, with
  // the hub's menu up. The area it was in, if any, is left as if walked out of.
  function devToHub() {
    if (map === campMap) map = overworld;
    fade = null;
    swap = null;
    helpOpen = false;
    pauseOpen = false;
    saves = null;
    menu.open = false;
    ambush = false;
    ambushBike = null;
    ambushDir = null;
    raidBuggy = null;
    kneel = null;
    wipe = null;
    choice = null;
    devStandUp();
    map.parkAt(hubOf(map));
    if (mode !== 'village') enterVillage();
    save();
  }

  // After any of these there has to be a living party with one of them on
  // screen, even if the game was over or whoever was on screen had just died.
  function devStandUp() {
    for (const c of benched()) if (party.length < PARTY_SIZE && !refuses(c)) party.push(c);
    if (!party.length) { // everyone is dead and nobody was healed: raise the first party
      for (const c of STARTING_PARTY.map(byId)) { fallen.delete(c); player.health[c.id] = c.maxHealth; party.push(c); }
    }
    if (player.dead || !party.includes(player.character)) {
      menu.open = false;
      player.revive(party.includes(player.character) ? player.character : party[0], world);
    }
    if (mode === 'gameover') {
      map.parkAt(hubOf(map));
      enterVillage();
    }
  }

  // ---- the ending ----
  // At the end of the story (see "who stays"), after which it is back to
  // the title; or from the dev panel, from any of its three parts, and then
  // it goes back to wherever it was started from. `survivors` stand on the
  // hill: from the dev panel, everyone alive, in the party or not.
  const ending = new Ending({ map: overworld, tiles: owTiles, sprites, plate: scrap });
  let endingFrom = 'overworld';
  // The report that comes up once the epilogue has stopped: what the game
  // added up to (tally.js). Whoever stayed behind did not survive. Crystal
  // counts once it is known for what it is, whoever has it, the fallen too.
  // The time is the save screen's, up to the start of the ending.
  function reportRows(survivors) {
    const has = (k) => (k === 'honed' ? crystal.honed : crystal.powers[k] > 0 || Object.values(crystal.equipped).some((kinds) => kinds.includes(k)));
    const words = ENDING.report, all = CHARACTERS.length;
    return [
      [words.time, playTime(played)],
      [words.taken, Math.round(tally.taken)],
      [words.dealt, Math.round(tally.dealt)],
      [words.destroyed, tally.destroyed],
      [words.recruited, `${recruited.size}/${all}`],
      [words.survived, `${survivors.length}/${all}`],
      [words.crystal, `${SECRETS.filter(has).length}/${SECRETS.length}`],
    ].map(([label, value]) => [label, String(value)]);
  }
  function playEnding(part = 0, survivors = living()) {
    if (mode !== 'ending') endingFrom = mode;
    fade = null;
    helpOpen = false;
    saves = null;
    letGoOfEverything();
    ending.start(part, survivors, reportRows(survivors));
    setMode('ending');
  }

  const dev = new DevTools({
    beats: BEATS,
    ending: playEnding,
    giveCrystal: () => { for (const k of POWER_IDS) crystal.powers[k]++; save(); },
    jumpTo: devJumpTo,
    fillRoster: devFillRoster,
    healAll: devHealAll,
    dressAll: devDressAll,
    giveMedical: devGiveMedical,
    toggle: devToggle,
    shuffle: devShuffle,
    toHub: devToHub,
    // Saved straight away, so it sticks for the game in play. Not on the
    // title screen: there is no game in play to save over the one on disk.
    difficulty: () => {
      setDifficulty(DIFFICULTY_IDS[(DIFFICULTY_IDS.indexOf(difficulty.id) + 1) % DIFFICULTY_IDS.length]);
      if (mode !== 'title') save();
    },
    // The same flag that Thomas fitting it sets, so with it on his scene at
    // the abandoned Village does not come, and with it off it can come again.
    orionBoost: () => {
      upgraded = !upgraded;
      overworld.boost = upgraded ? ORION_BOOST : 1;
      if (mode !== 'title') save();
    },
    status: () => ({
      difficulty: difficulty.id,
      orionBoost: upgraded,
      beat: story.index,
      world: map === molunis ? 'Molunis' : 'Throme',
      mode,
      roster: CHARACTERS.map((c) => ({
        id: c.id, name: c.name, worn: wornBy(c).map((k) => CRYSTAL_KINDS[k].name).join(', '),
        state: fallen.has(c) ? 'fallen' : party.includes(c) ? 'party' : recruited.has(c) ? 'waiting' : 'not joined',
        health: healthOf(c), maxHealth: c.maxHealth,
      })),
    }),
  });

  // Exposed for debugging and automated checks.
  window.throme = {
    player, input, menu, overworld, molunis, soltaris, voyage, gateScene, dev, get map() { return map; }, fallen, recruited, music, sfx, story, crystal, save, clearGame, slots, characters: CHARACTERS,
    get party() { return party; },
    recruit: (id) => recruit(byId(id)),
    get level() { return level; },
    get world() { return world; },
    get mode() { return mode; },
    get played() { return played; }, // ticks
    enterCity, enterAmbush, enterVillage, enterWorm,
    // The encampment: its map, how alerted it is, and the choice to raid it
    // or wait while that is up (its labels, and taking one by index).
    campMap, get campAlert() { return campAlert; }, enterCampMap,
    get notice() { return notice ? notice.text : null; }, // the line shown on the map, if any
    get choice() { return mode === 'choice' ? choice.items.map((i) => i.label) : null; },
    choose: (i) => { if (mode === 'choice') choice.items[i].run(); },
    // The hub's menu as it stands ({ label, off }), picking someone on its
    // roster, and the line saying what that did.
    get hubMenu() { return villageMenu().map(({ label, off }) => ({ label, off: off || '' })); },
    rosterPick: (id) => toggleMember(byId(id)),
    healPick: (id) => heal(byId(id)), // pick someone on the heal list: heals the living, raises the fallen
    get healMenuOff() { return healOff(); },
    get hubNote() { return villageNote; },
    identify: identifyCrystal,
    assign: (id, kind = null) => setCrystal(byId(id), kind), // give someone a kind of crystal the party has spare, or none
    // The screen where the Forge makes crystal: how many vials are left
    // to spend (0 when it is not up), and spending one on a kind.
    get forgeLeft() { return mode === 'forge' ? forgeLeft() : 0; },
    get forgeRows() { return mode === 'forge' ? [...forgeRows] : []; },
    get forgeHeld() { return Object.fromEntries(FORGE_KINDS.filter((k) => forgeRows.includes(k)).map((k) => [k, forgeHeld(k)])); }, // what the screen says is held of each
    get forgeMix() { return { ...forgeMix }; },
    forgeAdd,
    forgeCommit,
    get timeSkipped() { return timeSkipped(); },
    get storyCrystal() { return storyCrystal(); }, // the kinds the story has given the party
    get kneeling() { return !!kneel; },
    get waitsForTalk() { return waitsForTalk(); }, // the last of the Epsilon is on his knees in the street,
    get canTalk() { return canTalk(); },           // and somebody is near enough to talk to him
    get wiping() { return !!wipe; },           // the whole party lost to Walter, and him laughing over it
    get cameraX() { return cameraX; },
    get cameraY() { return cameraY; },
    get orionUpgraded() { return upgraded; },       // the grav unit is in the Orion (see "back at the Village")            // the scene over the last of the Epsilon is playing
    takeGate,
    // Picking someone on the assignment screen, the kinds then listed for
    // them (null is none; empty when the list is not open), and choosing one.
    assignPick: (id) => pickForCrystal(byId(id)),
    get assignKinds() { return assignPicking ? kindsFor(assignList()[assignChoice]) : []; },
    assignChoose: (kind = null) => { if (assignPicking) chooseCrystal(kind); },
    openAssign,
    ending, playEnding, tally,
    get pageCount() { return pages.length; }, // pages in the set being shown
    get pageWords() { return pages.map((lines) => lines.join(' ')); }, // and what they say
    enterRaid: (buggy = molunis.raid?.buggies[0] || {}) => enterRaid(buggy), // a raiding party's fight, without driving to it
    // The ships at the port: the fight at ship `i`'s launch tower (or at the last ship, or inside it once rammed), without driving to it.
    enterPort: (i) => enterPort(overworld.raid.ships[i]),
    get raidBuggy() { return raidBuggy; }, // the buggy whose fight the party is in
    get difficulty() { return difficulty.id; }, // 'normal' or 'easy' (difficulty.js)
    setDifficulty,
    get portShip() { return portShip; },   // the ship whose tower or hull the party is fighting at
    // The way to Soltaris: the bridge (what attack would use there, and using
    // it), and splitting the party (who is in which, moving someone across,
    // and setting out).
    deckNear: () => (level && level.peaceful ? deckNear() : null),
    deckUse: (near) => deckUse(near),
    get split() { return mode === 'split' ? splitList().map((c) => [c.id, split.side.get(c)]) : null; },
    splitToggle: (id) => splitToggle(byId(id)),
    get splitLeaders() { return split ? splitList().filter(splitLeads).map((c) => c.id) : null; },
    get splitLeader() { return split && split.leader ? split.leader.id : null; },
    get hubFace() { return hubFace()[1]; }, // the name under the portrait beside the hub's menu
    get helpLines() { return helpLines(); }, // what the help screen says just now
    get kitHolder() { return kitHolder ? kitHolder.id : null; },
    get pauseItems() { return pauseMenu().map((m) => m.label); },
    splitGo: () => splitGo(),
    get helpCame() { return helpCame; }, // Thomas has turned up at the port
    partyLost, leaveHub, get healable() { return healList().map((c) => c.id); }, // everyone in the party gone; out of a hub's menu; who is on its healing list
    recallSquad, // the other party goes back to waiting at the hub
    get otherSquad() { return otherSquad ? otherSquad.party.map((c) => c.id) : null; },
    get docked() { return docked; },
    enterCore, regroup, get voice() { return voice ? voice.text : null; },
    enterPassage: (area) => enterPassage(soltaris.cityFor(area)), // straight into a passage by one of its ends ('pass_b_p')
    openField,
    // Without `draw` nothing is drawn, for running as fast as the machine will go (tools/bot).
    step: (n = 1, draw = true) => { for (let i = 0; i < n; i++) update(); if (draw) render(); },
    render,
    // The menu that is up and where its cursor is: what a player can see of it (tools/bot works them by the buttons).
    get ui() {
      if (fade || swap) return { busy: true };
      if (helpOpen) return { menu: 'help' };
      if (saves) return { menu: 'saves', saving: saves.saving, at: saves.at, asking: saves.asking, note: saves.note, items: saves.rows.map(({ slot, place, data }) => ({ slot, place, data })) };
      if (pauseOpen) return { menu: 'pause', at: pauseChoice, items: pauseMenu().map((i) => (i.label === PAUSE.crystal ? 'crystal' : kitHolder && i.label === PAUSE.kit(kitHolder.name) ? 'kit' : i.label)) };
      if (menu.open) return { menu: 'swap', at: menu.cursor, items: menu.characters.map((c) => c.id), forced: menu.forced };
      if (mode === 'title') return { menu: titleDifficulty ? 'difficulty' : titleOptions ? 'options' : 'title', at: titleChoice, items: titleMenu().map((i) => i.label), ids: titleDifficulty ? DIFFICULTY_IDS : titleOptions ? null : titleMenu().map((i) => i.id) };
      if (mode === 'choice') return { menu: 'choice', at: choice.at, items: choice.items.map((i) => i.label) };
      if (mode === 'forge') return { menu: 'forge', at: forgeChoice, items: [...forgeRows], left: forgeLeft() };
      if (mode === 'split') return { menu: 'split', at: split.at, items: [...splitList().map((c) => c.id), 'go'], sides: splitList().map((c) => split.side.get(c)) };
      if (mode !== 'village') return {};
      if (rosterOpen) return { menu: 'roster', at: rosterChoice, items: rosterList().map((c) => c.id) };
      if (healOpen) return { menu: 'heal', at: healChoice, items: healList().map((c) => c.id) };
      if (assignOpen && assignPicking) return { menu: 'kinds', who: assignList()[assignChoice].id, at: assignKind, items: kindsFor(assignList()[assignChoice]) };
      if (assignOpen) return { menu: 'assign', at: assignChoice, items: assignList().map((c) => c.id) };
      return { menu: 'hub', hub: hub.area, at: villageChoice, items: villageMenu().map((i) => ({ id: i.label === COMMON.backItem ? 'back' : Object.keys(VILLAGE).find((k) => VILLAGE[k] === i.label), off: !!i.off })) };
    },
  };

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    if (run !== generation) return; // a new game has started in place of this one
    acc += Math.min(100, now - last);
    last = now;
    if (dev.open) { letGoOfEverything(); acc = 0; } // the game waits while the dev tools are up
    while (acc >= STEP) { update(); acc -= STEP; }
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

start().catch((err) => {
  console.error(err);
  ctx.fillStyle = '#fff';
  ctx.fillText(String(err.message), 8, 16);
});
