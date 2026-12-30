import { TILE } from './level.js';
import { sfx } from './sfx.js';
import { letGo, drawField } from './world.js';
import { playedBy } from './input.js';
import { POWERS, combine, worksOn } from './crystal.js';
import { difficulty } from './difficulty.js';
import { numbers } from './numbers.js';

// The character on screen. One Player object persists; swapping characters
// changes which character it is playing as.
//
// Everyone walks and jumps, and everyone has one attack on the attack button:
//
//   Jasper  telekinesis. He rides a piece of scrap metal that he holds up with
//           magnetism and can fly anywhere on it, but his telekinesis does one
//           job at a time. While attack is held the plate drops, he is on
//           foot, and the loose debris nearest the mouse lifts into his grip.
//           Releasing throws it at the mouse and calls the plate back.
//           Enemies made of metal count as debris: a small one is lifted
//           and thrown, a big one is only dragged toward him (world.js,
//           MAGNETIC).
//   Thomas  auto shotgun. Short-range spread with recoil; fired at the
//           ground it lifts him. Eight shells, then a long reload.
//   Malloc  toxic needles. A short, fast stream that ignores armour, and sprays
//           wider as it runs out. Twenty, growing back half as fast as he fires them. He comes
//           wearing the sapping crystal, so his kills can heal him a point (the
//           draining is in world.js); so do anyone's who wears it.
//   Atlas   greatsword. A slow, wide swing; he plants his feet for it.
//   Michael a slow arrowhead that steers toward the mouse for as long as it
//           flies, so it can be guided round cover. It flies only while
//           attack is held: letting go burns it out. One in the air at a
//           time, and half a second's wait after one hits. With the quiver
//           crystal a second follows it along its path (followArrow).
//   Judas   rifle. Holding attack aims, the way a Protomac hunter does: a red
//           glow, then a sight line, then one fast, heavy shot. He has to
//           hold still for it: planted while he aims, on the floor or on
//           a wall, and no aiming in the air (steady). With the quiver
//           crystal and two shots ready, both go, one right after the other. He also
//           presses to any wall two tiles high or more that he moves into,
//           shimmies up and down it, and jumps off it (updateCling).
//   Burke   no attack of his own: attack has Squishy jump. Squishy, his
//           golem, fights for him
//           (world.js).
//   Alan    his omnitool, thrown at the aim. It spins out a few tiles and
//           comes back to his hand, hurting whatever it passes through
//           each way. One in the air at a time.
//
// Aiming is with the mouse: `input.aim` is the point under the cursor in
// level pixels. Guns fire at it from any angle, and whoever is attacking
// turns to face it, so a character can run one way while shooting the other.
// Atlas is the exception: he swings the way he faces, which is the way he
// last moved, and the mouse does not turn him (Doug, 2026-12-27). Only a stick
// held over to aim does (`input.steered`, input.js).
// With no mouse (`input.aim` is null) everything aims the way the character
// faces, and holding down angles Thomas's and Malloc's shots at the ground.
//
// Units are pixels and 60 Hz ticks. Per-character movement is in characters.js.

// On foot
const AIR_ACCEL = 0.12;
const AIR_FRICTION = 0.03;
const GRAVITY = 0.38;
const MAX_FALL = 7;
const JUMP_CUT = -2.2;        // releasing jump early caps upward speed at this
const COYOTE_TICKS = 6;       // grace period to jump after walking off a ledge
const JUMP_BUFFER_TICKS = 6;  // a jump pressed just before landing still counts
const GRATE_DROP_TICKS = 12;  // after down and jump on a grating, this long before gratings hold them again

// Riding the plate
const HOVER_SPEED = 2.2;
const HOVER_ACCEL = 0.11;
const HOVER_DRAG = 0.07;
const PLATE_RETURN_SPEED = 6;
const PLATE_LOST_DEPTH = 24;  // how far below the level a dropped plate can fall

// Damage dealt. Hunters subtract their armour from each hit unless it ignores armour.
const NEEDLE_DAMAGE = 1;      // ignores armour
const PELLET_DAMAGE = 4;      // per pellet, six per blast
const SWORD_DAMAGE = 10;

const AIM_DOWN = 25 * Math.PI / 180; // holding down angles a shot at the ground
const HURT_INVULNERABLE = 45; // ticks of safety after being hit
const WARD_FLASH = 12;        // ticks a ward's field shows as it takes a hit
const REFLECT_FLASH = 10;     // ticks the reflect crystal's field flares as it sends a hit back
// What each character has their own of, and what it is when ready (see `clocks`).
const CLOCKS = { cooldown: 0, abilityCool: 0, barrierLeft: POWERS.barrier.max };
const SPARED = Math.floor(HURT_INVULNERABLE / 2); // ticks for which whatever just hit them for nothing cannot hit them again (Player.spare)
const THROB_TICKS = 26;
const SPRING_PUFF = 12;       // ticks the ring of light shows where the spring crystal's second jump was
const REVIVE_INVULNERABLE = 120; // and after stepping in for someone who died

// Telekinesis
const GRAB_RANGE = 80;
const THROW_SPEED = 7.5;

// Needles
const NEEDLE_INTERVAL = 5;    // ticks between needles: twelve a second
const NEEDLE_SPEED = 6;
const NEEDLE_LIFE = 19;       // about 115 pixels: a couple of tiles further than the shotgun (Doug, 2026-12-26; it was a screen's width, then a tile less than this)
// How far a needle strays, in radians from edge to edge: with a full magazine,
// and what is added to that by the time it is empty, in proportion to what is
// gone. So a burst from a full one is dead straight, and hosing sprays
// (Doug, 2026-12-26; the numbers are set so that a magazine fired off from
// full does about what Michael's arrowhead does in the same time).
const NEEDLE_SPREAD = 0.04, NEEDLE_STRAY = 0.5;

// Michael's arrowhead. It is in world.js once fired; these set its flight.
const ARROW_SPEED = 1.9;      // slow: there is time to steer it
const ARROW_TURN = 0.07;      // radians a tick it can turn toward the mouse
const ARROW_COOLDOWN = 20;    // ticks from one to the next at least, if he lets go of it
const ARROW_LIFE = 300;       // ticks: five seconds, then it burns out
const ARROW_DAMAGE = 13;     // a Protomac hunter (12 health, 2 armour) is left on 1 (Doug, 2026-12-20)
const ARROW_APART = 8;        // ticks of flight between a pair (the quiver crystal)
const ARROW_HIT_COOLDOWN = 30; // after it hits something, so it cannot be spammed point blank

// Judas's rifle
const RIFLE_AIM = 24;         // ticks of holding attack before the shot
const RIFLE_SIGHT = 14;       // the sight line shows for this much of the aim
const RIFLE_COOLDOWN = 36;
const RIFLE_TAP = 6;          // ticks from the first of a double tap to the second (the quiver crystal)
const RIFLE_SPEED = 9;
const RIFLE_DAMAGE = 14;      // kills a hunter outright, through their armour
const RIFLE_RANGE = 260;

// Alan's omnitool. It is in world.js once thrown; these set its flight.
// It goes out WRENCH_OUT ticks (or until it hits a wall) and then comes back
// to him; it hurts whatever it passes through, once each way.
const WRENCH_SPEED = 4.2;
const WRENCH_OUT = 22;        // about five and a half tiles out
const WRENCH_DAMAGE = 6;
const WRENCH_LIFE = 240;      // if it somehow cannot get back to him
const WRENCH_COOLDOWN = 45;    // ticks from one throw to the next at least, however soon it is back: three quarters of a second (Doug, 2026-12-21; it was 8, and up close he hit far too often)

// Judas on a wall
const WALL_KICK = 2.2;        // sideways speed when he jumps off a wall
const WALL_KICK_LOCK = 8;     // ticks after a kick before left and right steer him again
const WALL_CLIMB = 1.1;       // shimmying up or down it: as fast as a Protomac blade climbs (invented)
const WALL_LEAP_ANGLE = 15 * Math.PI / 180; // off the wall, jumping with up or down held (Doug, 2026-12-23)
const WALL_TOP_PUSH = 1.2;    // sideways speed of the hop over the top

// Shotgun
const SHOTGUN_INTERVAL = 10;  // fully automatic
const SHOTGUN_PELLETS = 6;
const SHOTGUN_SPREAD = 0.5;   // radians, edge to edge
const SHOTGUN_RECOIL = 1.5;   // sideways shove per blast
// Firing downward kicks him upward. Each blast adds SHOTGUN_LIFT of upward
// speed but never takes him past SHOTGUN_LIFT_MAX, so a whole magazine fired
// at the ground carries him up a few tiles and no further.
const SHOTGUN_LIFT = 4.2;
const SHOTGUN_LIFT_MAX = 2.6;

// The attacks that run out: how many shots to a magazine, and the ticks it
// takes to reload, which starts when it is empty or on the reload key. One
// with `regrow` never reloads: a shot comes back every that many ticks, all
// the time he is on screen, so once it is empty it sputters at that rate. `who` has it.
// One with `pips` holds a shot, or two with the quiver crystal, and is
// always reloading while he is on screen: `pips` is the ticks each takes to come back, the first
// and then the second, from the last shot fired, which starts it over. The
// first is back by the time he could fire again anyway, so without quiver
// they never notice. The second takes a pause: fired as fast as they go,
// they fire one at a time as ever. Judas gets his in half a second more
// than it takes to fire again, which by pausing for it makes a third more
// damage, about what quiver is worth to Thomas. Michael's come back while
// his arrowheads fly. Doug's brief (2026-12-26); the numbers are invented.
// The quiver crystal makes a magazine bigger (capacity).
// Doug, 2026-12-22: Malloc's needles had no end to them, and the shotgun
// had twelve shells. 2026-12-23: the needles, fifteen and a three second
// reload until then, are twenty that grow back at half the rate he fires.
export const MAGAZINES = {
  shotgun: { who: 'thomas', size: 8, reload: 150 },
  needles: { who: 'malloc', size: 20, regrow: 2 * NEEDLE_INTERVAL },
  arrow: { who: 'michael', size: 1, pips: [ARROW_COOLDOWN, 60] },
  rifle: { who: 'judas', size: 1, pips: [RIFLE_COOLDOWN, 54] },
};

// Sword: ticks spent winding up, cutting, and recovering
const SWING_WINDUP = 9, SWING_ACTIVE = 8, SWING_RECOVER = 16;
const SWING_TICKS = SWING_WINDUP + SWING_ACTIVE + SWING_RECOVER;
const SWING_REACH = 30;
const BLADE_LENGTH = 23;
const DEG = Math.PI / 180;

const BODY_W = 10, BODY_H = 28;
export const SUPPRESSED_TICKS = 90; // how long CRYSTAL SUPPRESSED shows over the head
const CROUCH_H = 19;          // crouched behind cover: two thirds of standing (Doug, 2026-12-20)
const CROUCH_SPEED = 0.5;     // times walking speed: shuffling along in a crouch, and all that someone spent after a rage can do (Doug, 2026-12-29)
const CROUCH_DROP = BODY_H - CROUCH_H; // how far the top of the hitbox comes down
const PLATE_H = 4;            // how far the plate extends the hitbox below his feet
const PLATE_W = 20, PLATE_SPRITE_H = 5;

// Frame indices in the character sheets, set by tools/gen_assets.py.
const FRAME_W = 16, FRAME_H = 32;
const IDLE = 0, WALK = [1, 2, 3, 4], AIR = 5;
export const CROUCH = 12;             // everyone in the party: crouched behind cover
const SHUFFLE_STRIDE = 8;     // pixels shuffled per frame: CROUCH, and the last frame of the sheet, the same with the legs the other way about
const RIDE = 13;               // Jasper's sheet only: riding the plate
const CLING = 13, CLING_ATTACK = 14; // Judas's sheet only: on a wall, and the same with the rifle levelled
const SHIMMY = [15, 16];       // and going up or down it, hand over hand
const SHIMMY_STRIDE = 8;       // pixels climbed per shimmy frame
// Knocked down for good (NAME_fall.png, three wider frames): thrown back off
// their feet, nearly flat in the air, and lying where they came down.
const FALLEN_W = 40;
const FALL_THROWN = 9;         // ticks the first frame shows
const FALL_LEAST = 16;         // and the least before they are lying down, for whoever hardly leaves the ground
const FALL_LIFT = -2.6;        // the least a killing blow throws them up
const FALL_SLIDE = 0.12;       // how fast they slide to a stop once down
const FALL_LINGER = 120;       // ticks they lie there before the swap menu opens (Doug, 2026-12-25: two seconds)
const FALL_MOST = 480;         // however long the way down is, no longer than this
const LOFT_DRIFT = 0.22, LOFT_DRAG = 0.2, LOFT_RISE = 2.6; // on a carrier's column of air: how fast they can edge sideways, how soon a shove wears off, and how fast they go up
const ATTACK_OFFSET = 6;      // frames 6-11 repeat 0-5 with the attack arm out
const STRIDE = 9;             // pixels travelled per walk frame

function approach(value, target, step) {
  if (value < target) return Math.min(target, value + step);
  if (value > target) return Math.max(target, value - step);
  return value;
}

const lerp = (a, b, t) => a + (b - a) * t;

// Whether Judas can hold on to a tile: anything solid but a laser wall.
const holds = (level, tx, ty) => level.solidAt(tx, ty) && level.solidAt(tx, ty, true);

export class Player {
  // `sprites` maps character id to its sheet image; `plateSprite` is the scrap plate.
  constructor(character, sprites, plateSprite, spawn) {
    this.character = character;
    this.sprites = sprites;
    this.fallen = {};         // character id to their three frames of being knocked down; main.js fills it in
    this.plateSprite = plateSprite;
    this.w = BODY_W;
    this.spawn = spawn;
    this.tick = 0;
    this.held = null;
    this.health = {};         // per character id; filled in on first use
    this.equipped = {};       // the crystal each character wears, by id: a list of kinds in crystal.js, two at most (crystal.js, canWear)
    this.wardDown = {};       // per character id: ticks until their ward is back
    this.owed = {};           // per character id: a part of a point of damage carried to the next hit (difficulty.js)
    this.nulledFor = {};      // per character id: ticks until Walter's anti-crystal wears off (nullify)
    this.wardFlash = 0;       // ticks left of the flare when a ward takes a hit
    this.reflectFlash = 0;    // ticks left of the flare when the reflect crystal sends a hit back
    this.spared = new Map();  // what has just hit them for nothing, and the tick until which it cannot again (spare)
    this.phased = 0;          // ticks left of being phased (the phase control crystal): nothing touches them
    this.honed = false;       // Atlas's sword has the greenhouse's crystal in it (crystal.js, HONED); main.js sets it
    // Caught on a plant thing's vine and being reeled in (world.js, WHIP):
    // { x, y, speed }, the point they are dragged toward. The world sets it
    // afresh every tick it lasts; while it is set they cannot move themselves.
    this.reeled = null;
    // Held up on an Epsilon carrier's column of air (world.js, LOFT): { feet },
    // the height their feet are kept at. Set afresh every tick, as `reeled` is.
    this.lofted = null;
    this.evaded = false;      // the last hit missed them (the evasion crystal)
    // Abilities (crystal.js). These clocks, like the wait before the next
    // attack, are those of whoever is on screen: see `clocks`.
    this.abilityCool = 0;     // ticks until the punch or the time sense can be used again
    this.abilityWas = false;  // the ability button was down last tick
    this.barrierUp = false;
    this.barrierSide = 1;     // which side of him the barrier stands
    this.barrierLeft = POWERS.barrier.max; // ticks of barrier in hand
    this.slow = 0;            // ticks left of slowed time
    this.suppressedFor = 0;   // ticks left of CRYSTAL SUPPRESSED over their head (nullify)
    this.rage = 0;            // ticks left of the rage crystal's fury
    this.spent = 0;           // ticks left of resting after it, crouched and helpless
    this.invulnerable = 0;
    this.dead = null;         // 'health' or 'pit' once whoever is on screen has died
    this.fall = null;         // the body going down and lying there: { t, down } (startFall)
    this.ammo = {};           // by attack (MAGAZINES): shots left in the magazine
    this.regrown = {};        // ticks toward the next shot of one that grows back
    this.reload = {};         // and ticks of reloading left; there is no firing meanwhile
    // The clocks of whoever has swapped out, by id, stopped where they were
    // (CLOCKS). Everything of a character's that runs down or grows back does
    // it only while they are on screen: waits, abilities and wards, and
    // reloads and needles while there is a fight on (Doug, 2026-12-26).
    this.clocks = {};
    this.loadGuns();
    this.lifted = 0;          // ticks since a blast lifted him during which the jump cut is off
    this.throb = 0;           // ticks left of the red pulse when Malloc absorbs a kill
    this.respawn();
  }

  // Start an area: stand at its spawn point, with everything ready.
  enterLevel(spawn) {
    this.spawn = spawn;
    this.dead = null;
    this.invulnerable = 0;
    this.spared.clear();
    this.refresh();
    this.respawn();
  }

  // Whatever was winding down is over, for everyone, on screen or not: wards
  // up, abilities ready, the barrier back in hand, crystal working again,
  // everything loaded and no wait before the next attack. At the start of an
  // area, and after a scene in the middle of one, during which none of it
  // moves on (Doug, 2026-12-26). Not after a swap: that would be a way round
  // every wait there is.
  refresh() {
    this.wardDown = {};
    this.clocks = {};
    this.cooldown = 0;
    this.barrierUp = false;
    this.barrierLeft = POWERS.barrier.max;
    this.slow = 0;
    this.rage = this.spent = 0;
    if (this.phased > 0) this.endPhase();
    this.abilityCool = 0;
    this.nulledFor = {};
    this.suppressedFor = 0;
    this.loadGuns();
  }

  // With nothing after the party (world.js, calm) nobody waits for anything:
  // wards are up, abilities ready, the barrier back in hand and the guns
  // full, for everyone, and whoever is spent after a rage is over it (Doug,
  // 2026-12-29). An ability that is running runs its course first. The wait
  // from one attack to the next stays, and the gun in hand is filled only
  // with its trigger let go and his feet on something: there is no
  // hanging in the air on the shotgun's kick for ever.
  settle(input) {
    this.wardDown = {};
    this.spent = 0;
    if (!this.barrierUp) this.barrierLeft = POWERS.barrier.max;
    if (!(this.slow > 0 || this.rage > 0 || this.phased > 0)) this.abilityCool = 0;
    for (const id of Object.keys(this.clocks)) if (id !== this.character.id) delete this.clocks[id];
    const stands = this.onGround || !!this.cling || this.mode === 'hover';
    this.loadGuns((m) => m.who !== this.character.id || (stands && !input.attack && !this.tap));
  }

  // Every magazine full, or those `which` picks.
  loadGuns(which = () => true) {
    for (const attack of Object.keys(MAGAZINES)) {
      if (!which(MAGAZINES[attack])) continue;
      this.ammo[attack] = this.capacity(attack);
      this.reload[attack] = this.regrown[attack] = 0;
    }
  }

  // What a full magazine holds, with the quiver crystal if whoever has the
  // gun wears it, on screen or not, and it is not switched off (nullify).
  capacity(attack) {
    const { who, size } = MAGAZINES[attack];
    const quiver = (this.equipped[who] || []).includes('quiver') && !(this.nulledFor[who] > 0);
    return quiver ? Math.round(size * POWERS.quiver.ammo) : size;
  }

  respawn() {
    this.fall = null;
    this.x = this.spawn.x;
    this.y = this.spawn.y;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.onGround = false;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.springReady = false; // spring crystal: in the air from a jump, and the second not used yet
    this.springing = false; // on the way up from the second, which letting go does not cut short
    this.springPuff = null; // the ring of light where it was: { x, y, t }
    this.walkDistance = 0;
    this.lastSafe = { x: this.x, y: this.y }; // last place he stood on solid ground
    this.cling = 0;         // Judas on a wall: -1 on one to his left, 1 to his right
    this.climbing = false;  // and going up or down it this tick
    this.climbDistance = 0;
    this.crouched = false;  // down held on the ground: shorter, still, and no attacking
    this.kickLock = 0;
    this.resetAttack();
    const riding = !!this.character.ridesPlate;
    this.mode = riding ? 'hover' : 'foot';
    this.h = riding ? BODY_H + PLATE_H : BODY_H;
    // The plate as a free object. Only meaningful while Jasper is on foot.
    this.plate = { x: 0, y: 0, vy: 0, state: 'ridden' }; // ridden | falling | resting | returning
  }

  get hp() {
    const c = this.character;
    if (this.health[c.id] === undefined) this.health[c.id] = c.maxHealth;
    return this.health[c.id];
  }

  // Whether whoever is on screen wears crystal of this kind (crystal.js).
  // Not while Walter's anti-crystal has it switched off (see nullify).
  wears(kind) {
    return !this.nulled && (this.equipped[this.character.id] || []).includes(kind);
  }

  // Walter's anti-crystal (world.js, EPSILON.walter) has reached whoever is
  // on screen: for `ticks` their crystal does nothing, and neither do
  // Malloc's needles heal him. Each character's runs out on its own, and
  // only while they are on screen, as a ward recharges.
  // It says so over their head (main.js draws `suppressedFor`): it does no
  // damage, and without a word it looked like a miss (Doug, 2026-12-20).
  nullify(ticks) {
    this.nulledFor[this.character.id] = Math.max(this.nulledFor[this.character.id] || 0, ticks);
    this.suppressedFor = SUPPRESSED_TICKS;
  }
  get nulled() {
    return (this.nulledFor[this.character.id] || 0) > 0;
  }

  // The ability that the crystal of whoever is on screen gives, or null.
  get ability() {
    const worn = this.nulled ? [] : this.equipped[this.character.id] || [];
    return worn.find((k) => POWERS[k].ability && worksOn(k, this.character.id)) || null;
  }

  // Whether it can be used this moment.
  get abilityReady() {
    return this.ability === 'barrier' ? this.barrierUp || this.barrierLeft >= POWERS.barrier.least : this.abilityCool === 0;
  }

  // The barrier as a box in the level, or null while it is down. It is
  // shorter the less of it is left.
  barrierRect() {
    return this.barrierUp ? this.paneOn(this.barrierSide) : null;
  }

  // Where the barrier is, or would be, on that side of him.
  paneOn(side) {
    const h = Math.round(12 + 28 * this.barrierLeft / POWERS.barrier.max);
    return { x: this.x + this.w / 2 + side * 15 - 2, y: this.y + BODY_H - 2 - h, w: 4, h, side };
  }

  // A bear has gone through it: down, with nothing left in it.
  breakBarrier() {
    this.barrierUp = false;
    this.barrierLeft = 0;
  }

  // The barrier does not go through an enemy, so nor does he, walking behind
  // it: put back by as much as it is into one, and never further than he
  // came this tick (from `x0`).
  heldByPane(x0, world) {
    const pane = this.barrierRect(), came = pane ? (this.x - x0) * pane.side : 0;
    if (came <= 0) return;
    const into = Math.max(0, ...world.foesIn(pane).map((b) => world.pastPane(b, pane)));
    if (!into) return;
    const x = this.x - pane.side * Math.min(came, into);
    if (world.level.rectHitsSolid(x, this.y, this.w, this.h)) return; // he has come down past the edge of something since: not back into it
    this.x = x;
    this.vx = 0;
  }

  // The way the aim turns whoever is on screen, 1 or -1, or 0 if it does not.
  aimSide(input) {
    if (!input.aim || (this.character.attack === 'sword' && !input.steered)) return 0;
    return input.aim.x >= this.x + this.w / 2 ? 1 : -1;
  }

  // The ability button. Returns true while the barrier is up.
  updateAbility(input, world) {
    if (this.abilityCool > 0) this.abilityCool--;
    if (this.slow > 0) this.slow--;
    const a = this.ability, down = !!input.ability && !this.dead;
    const pressed = down && !this.abilityWas;
    this.abilityWas = down;
    // It faces the mouse, if there is one (and he is not Atlas), and otherwise the way he does.
    const side = this.aimSide(input) || this.facing;

    const b = POWERS.barrier;
    if (a === 'barrier' && pressed && this.barrierLeft >= b.least) {
      // It stays on the side it went up on, whichever way he turns, so he can
      // back off or run with it behind him. With an enemy where it would be,
      // it does not go up at all (Doug, 2026-12-29).
      const pane = this.paneOn(side);
      if (world.foesIn(pane, true).length) {
        world.spark(pane.x + pane.w / 2, pane.y + pane.h / 2, '#7ae8ff', 6);
        sfx.play('static');
      } else {
        this.barrierUp = true;
        this.barrierSide = this.facing = side;
      }
    }
    if (this.barrierUp && (a !== 'barrier' || !down || this.barrierLeft <= 0)) this.barrierUp = false;
    if (this.barrierUp) { this.barrierLeft--; }
    else if (this.barrierLeft < b.max && this.tick % 2 === 0) this.barrierLeft++;

    // Phased for as long as it is held, up to a limit; the wait starts when it ends.
    if (this.phased > 0 && (a !== 'phase' || !down || --this.phased === 0)) this.endPhase();

    if (!pressed || this.abilityCool > 0) return this.barrierUp;
    if (a === 'punch' && !this.swing) {
      const p = POWERS.punch;
      this.facing = side;
      this.aimTimer = Math.max(this.aimTimer, 10); // the arm goes out
      world.punch(side > 0 ? this.x + this.w : this.x - p.reach, this.y - 4, p.reach, BODY_H + 8, side);
      this.abilityCool = p.cool;
      sfx.play('punch');
    } else if (a === 'timesense') {
      this.slow = POWERS.timesense.ticks;
      this.abilityCool = POWERS.timesense.cool;
      sfx.play('slow');
    } else if (a === 'rage') {
      this.rage = POWERS.rage.ticks;
      this.abilityCool = POWERS.rage.cool;
      sfx.play('rumble');
    } else if (a === 'phase') {
      this.phased = POWERS.phase.max;
      sfx.play('slow');
    }
    return this.barrierUp;
  }

  // Solid again, and the wait before the next begins.
  endPhase() {
    this.phased = 0;
    this.invulnerable = 0;
    this.abilityCool = POWERS.phase.cool;
  }

  // How much faster than usual whoever is on screen moves, and how much
  // higher they jump (as a multiple of the height): haste and rage.
  get speedUp() {
    return combine(this.wears('haste') ? POWERS.haste.speed : 1, this.rage > 0 ? POWERS.rage.speed : 1, this.phased > 0 ? POWERS.phase.speed : 1);
  }
  // Ticks between attacks, cut short by haste, for whoever is on screen or `who`.
  quick(ticks, who = this.character.id) {
    const hasty = (this.equipped[who] || []).includes('haste') && !(this.nulledFor[who] > 0);
    return hasty ? Math.round(ticks * POWERS.haste.wait) : ticks;
  }
  // How far through Atlas's stroke a tick takes him.
  get strokeStep() {
    return this.wears('haste') ? 1 / POWERS.haste.wait : 1;
  }
  get jumpVelocity() {
    return this.character.jumpVelocity * Math.sqrt(combine(this.rage > 0 ? POWERS.rage.jump : 1)); // a jump's height goes as the square of its speed
  }

  // The rage crystal's clock: the fury runs out into the rest, and Walter's
  // anti-crystal cuts the fury short (into the rest all the same).
  updateRage() {
    if (this.rage > 0 && this.nulled) this.rage = 1;
    if (this.rage > 0 && --this.rage === 0) this.spent = POWERS.rage.rest;
    else if (this.spent > 0) this.spent--;
  }

  // Whether they are in the off half of the blink while safe after a hit.
  get blinking() {
    return this.invulnerable > 0 && !this.phased && Math.floor(this.invulnerable / 3) % 2 === 1;
  }

  // Whether their ward is up: it is worn, and not recharging.
  get warded() {
    return this.wears('ward') && !this.wardDown[this.character.id];
  }

  // Take health off whoever is on screen, after armour. Returns true if that
  // killed them. Death is permanent: the game takes them out of the party.
  damage(amount) {
    const c = this.character;
    let taken = amount;
    if (this.rage > 0) taken = Math.max(1, taken - POWERS.rage.off);
    const share = combine(difficulty.damage, this.wears('armour') ? 1 - POWERS.armour.cut : 1);
    taken *= share;
    numbers.hurt(this, Math.min(taken, this.hp)); // no more than they had left
    if (share !== 1) {
      // Easier, or in armour: a part of the hit, and the rest of a point carried to the next.
      const due = (this.owed[c.id] || 0) + taken;
      taken = Math.floor(due + 1e-9);
      this.owed[c.id] = Math.max(0, due - taken);
    }
    this.health[c.id] = Math.max(0, this.hp - taken);
    if (this.health[c.id] === 0) this.dead = 'health';
    return this.health[c.id] === 0;
  }

  // Whoever wears the sapping crystal takes in what was drained from a
  // kill. If someone without it is on screen by the time it arrives, it is
  // wasted.
  absorb(amount) {
    const c = this.character;
    if (!this.wears('sapping') || this.dead) return;
    numbers.heal(this, Math.min(amount, c.maxHealth - this.hp));
    this.health[c.id] = Math.min(c.maxHealth, this.hp + amount);
    this.throb = THROB_TICKS;
    sfx.play('throb');
  }

  // Knocked aside by something that does no harm (Walter's ring): `dir` is
  // the way it was going. Atlas, being heavy, is moved less. Not while
  // safe after a hit, as a hit would not.
  shove(dir, push, lift) {
    if (this.invulnerable > 0 || this.dead) return false;
    const heft = this.character.heavy ? 0.75 : 1;
    this.vx += dir * push * heft;
    if (this.mode === 'foot') this.vy = Math.min(this.vy, -lift * heft);
    return true;
  }

  // The reflect crystal: whether the hit coming in now goes back instead
  // (crystal.js). If it does, the field flares. What goes back is world.js's
  // job. `from` is what is hitting them, as in `hurt`.
  reflects(from) {
    if (this.invulnerable > 0 || this.dead || this.isSpared(from) || !this.wears('reflect') || Math.random() >= POWERS.reflect.chance) return false;
    this.spare(from);
    this.reflectFlash = REFLECT_FLASH;
    numbers.hurt(this, 0);
    sfx.play('zap');
    return true;
  }

  // A hit that comes to nothing (reflected, evaded, or all taken by a ward)
  // gives none of the safety a hit that hurts does: anything else can land
  // straight after it (Doug, 2026-12-29). Only what dealt it cannot, for a
  // moment: a shot passing through, a blade still swinging or an animal still
  // up against them would otherwise try again every tick until it landed.
  // `from` is that one shot, enemy, flame and so on.
  spare(from) {
    if (!from) return;
    for (const [what, until] of this.spared) if (until <= this.tick) this.spared.delete(what);
    this.spared.set(from, this.tick + SPARED);
  }
  isSpared(from) {
    return this.spared.get(from) > this.tick;
  }

  // Take a hit. Returns false if it was ignored. `fromDir` is the direction
  // the hit was travelling, for knockback. `from` is what is hitting them
  // (spare, above).
  hurt(damage, fromDir, from) {
    this.evaded = false;
    if (this.invulnerable > 0 || this.dead) return false;
    if (this.isSpared(from)) {
      this.evaded = true; // still the hit that came to nothing
      return false;
    }
    const c = this.character;
    if (this.wears('evasion') && Math.random() < POWERS.evasion.chance) {
      // It missed.
      this.spare(from);
      this.evaded = true;
      numbers.hurt(this, 0);
      return false;
    }
    if (this.warded) {
      // The ward takes its share, which is all of a small hit, and goes down.
      // The knock is still felt. (It stopped any hit outright until Doug,
      // 2026-12-26: it was the best thing for nearly everyone to wear.)
      this.wardDown[c.id] = POWERS.ward.recharge;
      this.wardFlash = WARD_FLASH;
      if (damage > POWERS.ward.off) {
        this.damage(damage - POWERS.ward.off);
        this.invulnerable = HURT_INVULNERABLE;
      } else {
        numbers.hurt(this, 0);
        this.spare(from);
      }
      sfx.play('zap');
    } else {
      this.damage(damage);
      this.invulnerable = HURT_INVULNERABLE;
    }
    this.vx += fromDir * (c.heavy ? 0.6 : 1.6);
    if (this.mode === 'foot') this.vy = Math.min(this.vy, c.heavy ? -1 : -2.2);
    return true;
  }

  // Carry on as another character after the last one died. Someone who died
  // of their wounds is replaced where they fell; someone who fell down a pit
  // is replaced at the last solid ground they stood on.
  revive(character, world) {
    const cause = this.dead;
    this.dead = null;
    this.fall = null;
    this.rage = this.spent = 0;
    this.setCharacter(character, world);
    if (cause === 'pit') {
      this.x = this.lastSafe.x;
      this.y = this.lastSafe.y;
    }
    this.vx = this.vy = 0;
    this.invulnerable = REVIVE_INVULNERABLE;
  }

  // Whoever is on screen has just died: the body is knocked down, and falls
  // to the ground if it was in the air (Doug, 2026-12-25: so that it can be
  // seen what did it, before the swap menu covers it). The world goes on
  // meanwhile, and what is in it leaves the dead alone. main.js starts it,
  // and waits for `fallOver`.
  startFall() {
    this.fall = { t: 0, down: 0 };
    this.resetAttack();
    if (this.phased > 0) this.endPhase();
    if (this.mode === 'hover') { this.stand(this.level); this.dropPlate(); if (this.crouched) this.h = CROUCH_H; } // the plate drops out from under him
    this.barrierUp = false;
    this.rage = this.spent = 0;
    this.reeled = this.lofted = null;
    this.cling = 0;
    this.climbing = this.springing = this.springReady = false;
    this.springPuff = null;
    this.invulnerable = 0;
    this.suppressedFor = 0;
    if (Math.abs(this.vx) > 0.3) this.facing = -Math.sign(this.vx); // over backward, away from the blow
    this.vy = Math.min(this.vy, FALL_LIFT * (this.character.heavy ? 0.7 : 1));
    this.onGround = false;
  }

  // Nothing more to see: they have lain there long enough, or gone down a pit.
  get fallOver() {
    return this.dead === 'pit' || (!!this.fall && (this.fall.down >= FALL_LINGER || this.fall.t >= FALL_MOST));
  }

  updateFall(world) {
    const f = this.fall, level = world.level;
    if (!f) return;
    f.t++;
    this.tick++;
    if (this.slow > 0) this.slow--;
    this.vy = Math.min(MAX_FALL, this.vy + GRAVITY);
    this.moveX(level);
    this.moveY(level);
    if (this.onGround) {
      this.vx = approach(this.vx, 0, FALL_SLIDE);
      if (f.t >= FALL_LEAST && ++f.down === 1) {
        world.spark(this.x + this.w / 2, this.y + this.h, '#c2c8d6', 5);
        sfx.play('punch');
      }
    }
    if (this.character.ridesPlate) this.updatePlate({ attack: true }, level); // held as if by the button: it falls, and is not called back
    if (this.y > level.pixelHeight + 32) this.dead = 'pit';
  }

  drawFallen(ctx, camX) {
    const f = this.fall, sheet = this.fallen[this.character.id];
    if (!f || !sheet) return;
    if (this.character.ridesPlate && this.plate.state !== 'ridden') ctx.drawImage(this.plateSprite, Math.round(this.plate.x - camX), Math.round(this.plate.y));
    const frame = f.down ? 2 : f.t < FALL_THROWN ? 0 : 1;
    ctx.save();
    ctx.translate(Math.round(this.x + this.w / 2 - camX), Math.round(this.y + this.h) - FRAME_H);
    if (this.facing < 0) ctx.scale(-1, 1);
    ctx.drawImage(sheet, frame * FALLEN_W, 0, FALLEN_W, FRAME_H, -FALLEN_W / 2, 0, FALLEN_W, FRAME_H);
    ctx.restore();
  }

  resetAttack() {
    if (this.held) letGo(this.held); // drop whatever he was holding
    this.held = null;       // debris, or an enemy made of metal, in Jasper's grip
    this.focusing = false;  // Jasper's telekinesis is engaged
    this.cooldown = 0;      // ticks until the next shot
    this.aimTimer = 0;      // ticks left holding the attack pose
    this.flash = 0;         // ticks of muzzle flash left
    this.swing = null;      // Atlas's swing in progress: { t, hit }
    this.rifleAim = 0;      // ticks Judas has been aiming
    this.tap = 0;           // ticks until the second shot of his double tap
    this.lead = null;       // Michael's arrowhead that a second is to follow, until it does
    this.steady = false;    // and planted where he is for it
    this.golemJump = 0;     // ticks left of Burke having told Squishy to jump
  }

  // Where the top of the standing body is: the hitbox's top, or above it by
  // the difference while crouched. The sprite and what is drawn round the
  // body hang from here, so the feet stay where they are.
  get top() {
    return this.crouched ? this.y - CROUCH_DROP : this.y;
  }

  // Crouching: holding down on the ground takes cover. The hitbox is shorter
  // (its top comes down, the feet stay), and he cannot attack or use an
  // ability, only turn, and shuffle along at half speed (Doug, 2026-12-29;
  // until then he could not move at all). Letting go stands him up, as does leaving the ground,
  // if there is room overhead. Doug's brief (2026-12-20): a choice between
  // attacking and defending. Jasper crouches on his plate whenever he is
  // flying down (down held, diagonals too, so he can still drift sideways),
  // and stays crouched on it once it is down on the floor, where he drifts
  // along as slowly as anyone shuffles (Doug, 2026-12-20 and 29).
  updateCrouch(input, level) {
    // By touch it starts on down alone, so that a thumb drifting low on the
    // pad while walking does not crouch, and so it does for someone firing
    // without a mouse, whom down has aim at the ground. Once down, left and
    // right shuffle.
    const hover = this.mode === 'hover';
    const going = this.spent > 0 || (playedBy() !== 'touch' && (input.aim || !input.attack));
    const down = this.crouched || hover || going ? input.down : input.down && !input.left && !input.right;
    const grounded = hover || (this.mode === 'foot' && this.onGround);
    const want = down && !input.jumpPressed && !(this.mode === 'hover' && input.up) && grounded
      && !this.cling && !this.swing;
    if (want && !this.crouched) {
      this.crouched = true;
      this.y += CROUCH_DROP;
      this.h -= CROUCH_DROP;
    } else if (!want && this.crouched) this.stand(level);
  }

  // Riding, whether the plate is down on something: a floor, or a grating.
  plateDown(level) {
    const feet = this.y + this.h;
    return level.rectHitsSolid(this.x, feet, this.w, 1) || level.standsOnGrate(this.x, this.w, feet);
  }

  // Stand up from a crouch, if there is room. Returns whether he is standing.
  stand(level) {
    if (!this.crouched) return true;
    const top = this.y - CROUCH_DROP;
    if (level && level.rectHitsSolid(this.x, top, this.w, this.h + CROUCH_DROP)) return false;
    this.y = top;
    this.h += CROUCH_DROP;
    this.crouched = false;
    return true;
  }

  // Swap to another character in place, keeping position and momentum.
  setCharacter(character, world) {
    if (character === this.character) return;
    if (this.crouched) { this.y -= CROUCH_DROP; this.crouched = false; } // they come on standing
    // Whoever goes off takes their clocks with them, the rest of a sword
    // stroke included, and finds them as they were on coming back.
    this.feelArrow(world);
    if (this.phased > 0) this.endPhase();
    this.barrierUp = false;
    const stroke = this.swing ? Math.ceil((SWING_TICKS - this.swing.t) / this.strokeStep) : 0;
    this.cooldown = Math.max(this.cooldown, stroke);
    this.clocks[this.character.id] = Object.fromEntries(Object.keys(CLOCKS).map((k) => [k, this[k]]));
    // Michael's arrowhead flies only while he holds it, so it goes when he does.
    if (world) {
      this.dropArrow(world);
      world.shots = world.shots.filter((s) => s.kind !== 'arrow');
    }
    this.resetAttack();
    Object.assign(this, CLOCKS, this.clocks[character.id]);
    this.character = character;
    this.mode = 'foot';
    this.h = BODY_H; // if he was riding, the hitbox bottom moves up to his feet
    this.walkDistance = 0;
    this.cling = 0;
    this.springReady = this.springing = false;
    if (character.ridesPlate) {
      // The plate flies in from below the screen and picks him up.
      this.plate = {
        x: this.x + this.w / 2 - PLATE_W / 2,
        y: (world ? world.level.pixelHeight : 0) + PLATE_LOST_DEPTH, // no level yet on the map before the first area
        vy: 0,
        state: 'returning',
      };
    }
  }

  update(input, world) {
    if (this.dead) { this.updateFall(world); return; }
    const level = world.level;
    const c = this.character;
    const pressed = input.attack && !this.attackHeld;
    this.attackHeld = input.attack;
    this.aimPoint = input.aim; // Squishy and the arrowhead go where the mouse is
    this.level = level;
    if (world.calm()) this.settle(input);
    // A ward recharges only while its wearer is on screen, so four of them are
    // four hits softened and then a wait (Doug, 2026-12-26).
    if (this.wardDown[c.id] > 0) this.wardDown[c.id]--;
    if (this.nulledFor[c.id] > 0) this.nulledFor[c.id]--;
    if (this.wardFlash > 0) this.wardFlash--;
    if (this.reflectFlash > 0) this.reflectFlash--;
    if (this.suppressedFor > 0) this.suppressedFor--;
    // Spent after a rage: down where they are, with no attack, ability or
    // jump, and shuffling along is all they can do (Doug, 2026-12-29; they
    // could not move). Holding down for them crouches them on landing (and
    // brings Jasper's plate down first).
    // Burke is the exception: his rage goes into Squishy, and it is Squishy
    // who is spent (world.js, updateGolem); Burke walks on.
    this.updateRage();
    if (this.spent > 0 && !c.golem) {
      input = { ...input, up: false, down: true, jump: false, jumpPressed: false, attack: false, ability: false };
    }
    // Crouched, there is no attacking and no ability: cover or a fight, not both.
    this.updateCrouch(input, level);
    if (this.crouched) input = { ...input, attack: false, ability: false };
    // Behind a barrier there is no attacking.
    if (this.updateAbility(input, world)) input = { ...input, attack: false };
    // Phased, nothing touches him, and he touches nothing.
    if (this.phased > 0) {
      this.invulnerable = Math.max(this.invulnerable, 2);
      input = { ...input, attack: false };
    }
    // Burke's attack button has Squishy jump, once a press (world.js,
    // updateGolem). Kept for a moment, in case he is about to land.
    if (this.golemJump > 0) this.golemJump--;
    if (c.golem && pressed && input.attack) this.golemJump = JUMP_BUFFER_TICKS;
    const telekinetic = c.attack === 'telekinesis';
    this.focusing = telekinetic && input.attack;

    // Atlas commits to a swing: no turning or walking until it is over.
    let dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (this.swing) dir = 0;
    if (dir) this.facing = dir;
    // Attacking turns him toward the mouse, whichever way he is walking, but
    // for Atlas (aimSide), who only turns before a swing, not during one.
    if (!this.swing && (input.attack || this.aimTimer > 0 || this.held)) this.facing = this.aimSide(input) || this.facing;

    const x0 = this.x;
    if (this.lofted) this.stand(level);
    if (this.mode === 'hover' && (this.focusing || this.reeled || this.lofted)) this.dropPlate();

    if (this.reeled) this.updateReeled(level);
    else if (this.lofted) this.updateLofted(dir, level);
    else if (this.mode === 'hover') this.updateHover(input, dir, level);
    else {
      // Judas lining up a shot stays where he is: no walking, climbing or
      // jumping until it has gone or he lets go of attack. While he works the
      // bolt he can move. In the air he cannot aim.
      // Doug, 2026-12-23: it is powerful, but it takes holding still.
      this.steady = c.attack === 'rifle' && (this.tap > 0 || (input.attack && this.cooldown <= 1)) && (this.onGround || !!this.cling);
      if (this.steady) this.updateFoot({ ...input, left: false, right: false, up: false, down: false, jump: false, jumpPressed: false }, 0, level);
      else this.updateFoot(input, dir, level);
    }
    this.heldByPane(x0, world);

    if (c.ridesPlate && this.mode === 'foot' && !this.reeled) this.updatePlate(this.lofted ? { attack: true } : input, level); // off the plate while a vine or a column of air has him

    this.updateAttack(input, world);

    if (this.invulnerable > 0) this.invulnerable--;
    if (this.throb > 0) this.throb--;
    if (this.springPuff && ++this.springPuff.t > SPRING_PUFF) this.springPuff = null;
    if (this.y > level.pixelHeight + 32) this.dead = 'pit';
    this.tick++;
  }

  // ---- attacks ------------------------------------------------------------

  updateAttack(input, world) {
    if (this.cooldown > 0) this.cooldown--;
    if (this.aimTimer > 0) this.aimTimer--;
    if (this.flash > 0) this.flash--;
    if (this.lifted > 0) this.lifted--;

    // A gun reloads (or its shots grow back) in the hands of whoever is on
    // screen, and not off it: no juggling people through a fight to have the
    // others reload (Doug, 2026-12-26). Out of a fight they are all full (settle).
    for (const [attack, m] of Object.entries(MAGAZINES)) {
      const full = this.capacity(attack);
      if (this.ammo[attack] > full) this.ammo[attack] = full; // Walter's ring has switched the quiver off
      const his = m.who === this.character.id;
      if (!his) continue;
      if (m.regrow || m.pips) {
        if (this.ammo[attack] >= full) this.regrown[attack] = 0;
        // The first of `pips` is only the wait between shots, so haste cuts it as it does the wait. The second is a reload.
        else if (++this.regrown[attack] >= (m.regrow || (this.ammo[attack] ? m.pips[1] : this.quick(m.pips[0], m.who)))) { this.regrown[attack] = 0; this.ammo[attack]++; }
      } else if (this.reload[attack] === 0 && this.ammo[attack] < full && (this.ammo[attack] === 0 || input.reload)) {
        this.reload[attack] = m.reload;
      } else if (this.reload[attack] > 0 && --this.reload[attack] === 0) {
        this.ammo[attack] = full;
      }
    }
    const loaded = this.reload[this.character.attack] === 0 && this.ammo[this.character.attack] > 0;

    this.feelArrow(world);

    switch (this.character.attack) {
      case 'telekinesis': this.updateTelekinesis(input, world); break;
      case 'needles': if (input.attack && this.cooldown === 0 && loaded) this.fireNeedle(input, world); break;
      case 'shotgun': if (input.attack && this.cooldown === 0 && loaded) this.fireShotgun(input, world); break;
      case 'sword': this.updateSwing(input, world); break;
      case 'arrow':
        if (!input.attack) this.dropArrow(world);
        else if (this.lead) this.followArrow(input, world);
        else if (this.cooldown === 0 && loaded) this.fireArrow(input, world);
        break;
      case 'rifle': this.updateRifle(input, world, loaded); break;
      case 'wrench': if (input.attack && this.cooldown === 0) this.throwWrench(input, world); break;
    }
  }

  // Alan's omnitool: thrown at the aim, it spins out and comes back to his
  // hand (world.js, updateWrench). One in the air at a time.
  throwWrench(input, world) {
    if (world.shots.some((s) => s.kind === 'wrench')) return;
    const m = this.muzzle();
    const angle = this.shotAngle(input, m);
    world.addShot({
      kind: 'wrench',
      x: m.x, y: m.y,
      vx: Math.cos(angle) * WRENCH_SPEED, vy: Math.sin(angle) * WRENCH_SPEED,
      speed: WRENCH_SPEED, out: WRENCH_OUT, back: false, struck: new Set(), spin: 0,
      life: WRENCH_LIFE, color: '#b0b8c4', damage: WRENCH_DAMAGE,
    });
    this.cooldown = this.quick(WRENCH_COOLDOWN);
    this.aimTimer = 14;
    sfx.play('whoosh');
  }

  // Michael's arrowhead hit something: he waits before the next.
  feelArrow(world) {
    if (!world || !world.arrowLanded) return;
    world.arrowLanded = false;
    if (this.character.attack === 'arrow') this.cooldown = Math.max(this.cooldown, this.quick(ARROW_HIT_COOLDOWN));
  }

  // One arrowhead in the air at a time, or a pair if two are ready: steering
  // is the point. Whatever is reloaded while they fly waits until they are gone.
  fireArrow(input, world) {
    if (world.shots.some((s) => s.kind === 'arrow')) return;
    const lead = this.launchArrow(input, world);
    if (this.ammo.arrow > 0) {
      lead.trail = [{ x: lead.x, y: lead.y }]; // everywhere it has been (world.js, updateShot)
      this.lead = lead;
    }
  }

  // The second of a pair, once the first has flown a little way. It goes
  // where the first went until that is gone, and then to the mouse itself.
  followArrow(input, world) {
    const lead = this.lead, flying = lead.life > 0;
    if (flying && lead.trail.length <= ARROW_APART) return;
    this.lead = null;
    const s = this.launchArrow(input, world);
    if (!flying) return;
    // He may have moved since: it starts from his hand, and closes on the path.
    s.follows = { lead, at: 0, dx: s.x - lead.trail[0].x, dy: s.y - lead.trail[0].y };
  }

  launchArrow(input, world) {
    const m = this.muzzle();
    const angle = this.shotAngle(input, m);
    const pace = this.wears('haste') ? POWERS.haste.speed : 1; // it turns as much faster as it flies, so as tightly as ever
    const shot = {
      kind: 'arrow', guided: true,
      x: m.x, y: m.y,
      vx: Math.cos(angle) * ARROW_SPEED * pace, vy: Math.sin(angle) * ARROW_SPEED * pace,
      speed: ARROW_SPEED * pace, turn: ARROW_TURN * pace,
      life: ARROW_LIFE, color: '#ffb040', damage: ARROW_DAMAGE,
    };
    world.addShot(shot);
    this.ammo.arrow--;
    this.regrown.arrow = 0;
    this.cooldown = Math.max(this.cooldown, this.quick(ARROW_COOLDOWN)); // the first of a pair may have hit already
    this.aimTimer = 14;
    sfx.play('launch');
    return shot;
  }

  // Letting go of attack burns the arrowhead out where it is, or both of a
  // pair: it flies only for as long as he holds it. Doug's call (2026-11-17).
  dropArrow(world) {
    this.lead = null;
    for (const s of world.shots) {
      if (s.kind !== 'arrow' || s.life <= 0) continue;
      world.spark(s.x, s.y, s.color, 4);
      s.life = 0;
    }
  }

  // Hold to aim; the shot goes when the aim is complete. Letting go first
  // wastes the aim. Holding on aims again once the bolt is worked. With two
  // shots ready the second follows by itself, at wherever the mouse is by then.
  updateRifle(input, world, loaded) {
    if (this.tap > 0) { if (--this.tap === 0) this.fireRifle(input, world); return; }
    const planted = this.steady && !this.reeled && (this.onGround || this.cling); // still, after this tick's knocks and falls
    if (!input.attack || this.cooldown > 0 || !planted || !loaded) { this.rifleAim = 0; return; }
    this.rifleAim++;
    this.aimTimer = 2;
    if (this.rifleAim < this.quick(RIFLE_AIM)) return;
    this.fireRifle(input, world);
    if (this.ammo.rifle > 0) this.tap = RIFLE_TAP;
  }

  fireRifle(input, world) {
    const m = this.muzzle();
    const angle = this.shotAngle(input, m);
    world.addShot({
      kind: 'bullet',
      x: m.x, y: m.y,
      vx: Math.cos(angle) * RIFLE_SPEED, vy: Math.sin(angle) * RIFLE_SPEED,
      life: Math.ceil(RIFLE_RANGE / RIFLE_SPEED), color: '#fff0b0', damage: RIFLE_DAMAGE,
    });
    this.ammo.rifle--;
    this.regrown.rifle = 0;
    this.rifleAim = 0;
    sfx.play('rifle');
    this.cooldown = this.quick(RIFLE_COOLDOWN);
    this.aimTimer = 10;
    this.flash = 4;
  }

  // Where Judas's sight line would end: at the mouse, or the first wall on the way.
  sightEnd(m, aim) {
    const dx = aim.x - m.x, dy = aim.y - m.y, dist = Math.min(RIFLE_RANGE, Math.hypot(dx, dy)) || 1;
    const ux = dx / (Math.hypot(dx, dy) || 1), uy = dy / (Math.hypot(dx, dy) || 1);
    for (let i = 4; i < dist; i += 3) {
      const x = m.x + ux * i, y = m.y + uy * i;
      if (this.level.solidAt(Math.floor(x / TILE), Math.floor(y / TILE))) return { x, y };
    }
    return { x: m.x + ux * dist, y: m.y + uy * dist };
  }

  // Where a shot leaves the sprite: the end of the outstretched arm or barrel.
  muzzle() {
    return {
      x: this.facing > 0 ? this.x + 13 : this.x - 4,
      y: this.y + 8,
    };
  }

  // The direction a shot leaves the muzzle, in radians.
  shotAngle(input, m) {
    if (input.aim) return Math.atan2(input.aim.y - m.y, input.aim.x - m.x);
    const down = input.down ? AIM_DOWN : 0;
    return this.facing > 0 ? down : Math.PI - down;
  }

  updateTelekinesis(input, world) {
    const cx = this.x + this.w / 2;
    if (this.held && (this.held.hp <= 0 || this.held.state === 'wreck')) this.held = null; // an enemy he had hold of was destroyed, or went over an edge
    if (this.focusing && !this.held && this.mode === 'foot') {
      const d = world.nearestGrabbable(cx, this.y + BODY_H / 2, GRAB_RANGE, this.facing, input.aim);
      if (d) {
        world.grab(d);
        this.held = d;
      }
    }
    if (!this.held) return;

    if (this.focusing) {
      sfx.hum(); // for as long as he holds it
      if (world.heavy(this.held)) {
        // Too heavy to lift: it is dragged along the ground toward him.
        world.pull(this.held, cx);
      } else if (this.held.heft) {
        world.swing(this.held, cx + this.facing * 15, this.y - this.held.heft.lift); // Atlas, on the ship's bridge
      } else {
        // Float it up to a point just ahead of and above his outstretched hand.
        const tx = cx + this.facing * 15 - this.held.w / 2;
        const ty = this.y - 6 + Math.sin(this.tick / 9) * 1.5;
        this.held.x = lerp(this.held.x, tx, 0.25);
        this.held.y = lerp(this.held.y, ty, 0.25);
      }
    } else if (world.heavy(this.held)) {
      letGo(this.held); // nothing to throw
      this.held = null;
    } else {
      this.throwHeld(input, world);
    }
  }

  throwHeld(input, world) {
    const d = this.held;
    this.held = null;
    // If it was still on its way through a wall, start it from above his head.
    if (world.level.rectHitsSolid(d.x, d.y, d.w, d.h)) {
      d.x = this.x + this.w / 2 - d.w / 2;
      d.y = this.y - d.h;
    }
    if (d.heft) {
      // Atlas: slower off the mark than scrap, and he keeps whatever swing he had.
      const speed = d.heft.throwSpeed;
      const dx = input.aim ? input.aim.x - (d.x + d.w / 2) : this.facing, dy = input.aim ? input.aim.y - (d.y + d.h / 2) : input.up ? -1 : input.down ? 0.3 : -0.5;
      const dist = Math.hypot(dx, dy) || 1;
      d.vx += (dx / dist) * speed;
      d.vy += (dy / dist) * speed;
    } else if (input.aim) {
      // Straight at the mouse. It still falls, so far targets need a lead.
      const dx = input.aim.x - (d.x + d.w / 2), dy = input.aim.y - (d.y + d.h / 2);
      const dist = Math.hypot(dx, dy) || 1;
      d.vx = (dx / dist) * THROW_SPEED;
      d.vy = (dy / dist) * THROW_SPEED;
    } else {
      d.vx = this.facing * THROW_SPEED;
      d.vy = input.up ? -3.4 : input.down ? 2.4 : -1.2;
    }
    letGo(d, true);
    sfx.play('rush');
    this.aimTimer = 12;
    world.spark(d.x + d.w / 2, d.y + d.h / 2, '#a8b8ff', 5);
  }

  fireNeedle(input, world) {
    const m = this.muzzle();
    const gone = 1 - this.ammo.needles / this.capacity('needles');
    const angle = this.shotAngle(input, m) + (Math.random() - 0.5) * (NEEDLE_SPREAD + NEEDLE_STRAY * gone);
    world.addShot({
      kind: 'needle',
      x: m.x, y: m.y + Math.floor(Math.random() * 3) - 1,
      vx: Math.cos(angle) * NEEDLE_SPEED, vy: Math.sin(angle) * NEEDLE_SPEED,
      life: NEEDLE_LIFE,
      color: '#e4ffe0',
      damage: NEEDLE_DAMAGE,
      ignoresArmour: true,
    });
    this.ammo.needles--;
    this.cooldown = this.quick(NEEDLE_INTERVAL);
    this.aimTimer = 14;
    sfx.play('needle');
  }

  fireShotgun(input, world) {
    const m = this.muzzle();
    const aim = this.shotAngle(input, m);
    for (let i = 0; i < SHOTGUN_PELLETS; i++) {
      const angle = aim + (i / (SHOTGUN_PELLETS - 1) - 0.5) * SHOTGUN_SPREAD + (Math.random() - 0.5) * 0.08;
      const speed = 5 + Math.random();
      world.addShot({
        kind: 'pellet',
        x: m.x, y: m.y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        life: 11 + Math.floor(Math.random() * 4), // about 70 pixels of range
        color: '#fff0b0',
        damage: PELLET_DAMAGE,
      });
    }
    this.vx -= Math.cos(aim) * SHOTGUN_RECOIL; // he is skinny; it shoves him
    const lift = Math.sin(aim) * SHOTGUN_LIFT;  // positive when firing downward
    if (lift > 0 && this.vy > -SHOTGUN_LIFT_MAX) {
      this.vy = Math.max(this.vy - lift, -SHOTGUN_LIFT_MAX);
      this.lifted = SHOTGUN_INTERVAL;
    }
    this.ammo.shotgun--;
    sfx.play('shotgun');
    this.cooldown = this.quick(SHOTGUN_INTERVAL);
    this.aimTimer = 16;
    this.flash = 3;
  }

  updateSwing(input, world) {
    if (!this.swing) {
      if (!input.attack || this.cooldown > 0) return; // still getting over a stroke he was swapped out of
      this.swing = { t: 0, hit: new Set() };
    }
    const s = this.swing;
    const cutStart = SWING_WINDUP, cutEnd = SWING_WINDUP + SWING_ACTIVE;
    if (s.t >= cutStart && s.t < cutEnd) {
      const cx = this.x + this.w / 2;
      const x = this.facing > 0 ? cx : cx - SWING_REACH;
      // It does not cut through walls (Doug, 2026-12-23), but it can come
      // down over one: from his hands, or from the top of the swing if
      // there is room over his head.
      const from = [{ x: cx, y: this.y + 8 }];
      if (!world.level.rectHitsSolid(cx, this.y - 10, 1, 18)) from.push({ x: cx, y: this.y - 10 });
      world.strike(x, this.y - 14, SWING_REACH, this.h + 14, this.facing * 4.5, -3.2, SWORD_DAMAGE, s.hit, this.honed ? 'honed' : 'melee', from);
      if (s.t + this.strokeStep >= cutEnd) {
        // The blade bites into whatever is at the end of the arc.
        const tip = this.bladePoint(this.bladeAngle(), BLADE_LENGTH);
        if (world.level.solidAt(Math.floor(tip.x / TILE), Math.floor(tip.y / TILE))) {
          world.spark(tip.x, tip.y - 1, '#ffd9a0', 5);
        }
      }
    }
    s.t += this.strokeStep;
    if (s.t >= SWING_TICKS) this.swing = null;
  }

  // Blade angle in radians from straight ahead; negative is up.
  bladeAngle() {
    const t = this.swing.t;
    if (t < SWING_WINDUP) return lerp(-95, -128, t / SWING_WINDUP) * DEG;
    if (t < SWING_WINDUP + SWING_ACTIVE) return lerp(-128, 55, (t - SWING_WINDUP + 1) / SWING_ACTIVE) * DEG;
    return 55 * DEG;
  }

  // A point `dist` pixels along the blade from his hands, in world pixels.
  bladePoint(angle, dist) {
    return {
      x: this.x + this.w / 2 + this.facing * (2 + Math.cos(angle) * dist),
      y: this.y + 8 + Math.sin(angle) * dist,
    };
  }

  attacking() {
    return this.aimTimer > 0 || this.focusing || !!this.swing;
  }

  // ---- riding the plate ---------------------------------------------------

  // Half speed: crouched on the ground, or spent, there or in the air.
  // (Jasper crouched in the air, flying down, still drifts at his own pace.)
  slowed(level) {
    if (this.spent > 0 && !this.character.golem) return CROUCH_SPEED;
    return this.crouched && (this.mode !== 'hover' || this.plateDown(level)) ? CROUCH_SPEED : 1;
  }

  updateHover(input, dir, level) {
    let dx = dir;
    let dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    if (dx && dy) { dx *= Math.SQRT1_2; dy *= Math.SQRT1_2; }
    const speed = HOVER_SPEED * this.speedUp, slowed = this.slowed(level);
    if (slowed < 1) dx = dir * slowed; // down is held, but this is no diagonal
    this.vx = approach(this.vx, dx * speed, dx ? HOVER_ACCEL : HOVER_DRAG);
    this.vy = approach(this.vy, dy * speed, dy ? HOVER_ACCEL : HOVER_DRAG);

    this.moveX(level);
    this.moveY(level);
    this.onGround = false;

    // Keep him inside the level vertically; there is nothing above or below it.
    const maxY = level.pixelHeight - this.h;
    if (this.y < 0) { this.y = 0; this.vy = 0; }
    if (this.y > maxY) { this.y = maxY; this.vy = 0; }
  }

  dropPlate() {
    const p = this.platePosition();
    this.plate = { x: p.x, y: p.y, vy: Math.max(0, this.vy), state: 'falling' };
    this.mode = 'foot';
    this.h = BODY_H; // the hitbox bottom moves up to his feet; he falls from there
  }

  // Get back on the plate if there is room for the taller hitbox, lifting him
  // off the floor by the plate's thickness when he is standing on something.
  tryMount(level) {
    if (!this.stand(level)) return false;
    for (const lift of [0, PLATE_H]) {
      if (!level.rectHitsSolid(this.x, this.y - lift, this.w, BODY_H + PLATE_H)) {
        this.y -= lift;
        this.h = BODY_H + PLATE_H;
        this.mode = 'hover';
        this.vy *= 0.3;
        this.plate.state = 'ridden';
        return true;
      }
    }
    return false;
  }

  updatePlate(input, level) {
    const plate = this.plate;
    if (!input.attack) plate.state = 'returning';
    else if (plate.state === 'returning') plate.state = 'falling';

    if (plate.state === 'returning') {
      const target = this.platePosition();
      const dx = target.x - plate.x, dy = target.y - plate.y;
      const dist = Math.hypot(dx, dy);
      // The further away it is, the harder he pulls.
      const speed = Math.max(PLATE_RETURN_SPEED, dist * 0.2);
      if (dist <= speed) {
        plate.x = target.x;
        plate.y = target.y;
        this.tryMount(level);
      } else {
        plate.x += (dx / dist) * speed;
        plate.y += (dy / dist) * speed;
      }
    } else if (plate.state === 'falling') {
      plate.vy = Math.min(MAX_FALL, plate.vy + GRAVITY);
      plate.y += plate.vy;
      const ty = Math.floor((plate.y + PLATE_SPRITE_H) / TILE);
      const tx = Math.floor((plate.x + PLATE_W / 2) / TILE);
      const lostY = level.pixelHeight + PLATE_LOST_DEPTH;
      if (level.solidAt(tx, ty)) {
        plate.y = ty * TILE - PLATE_SPRITE_H;
        plate.vy = 0;
        plate.state = 'resting';
      } else if (plate.y >= lostY) {
        // Dropped down a pit. It stops just out of sight, so it never gets
        // further away than this and comes back promptly when called.
        plate.y = lostY;
        plate.vy = 0;
        plate.state = 'resting';
      }
    }
  }

  // Where the plate sits when it is under his feet.
  platePosition() {
    return {
      x: this.x + this.w / 2 - PLATE_W / 2,
      y: this.top + BODY_H - 1,
    };
  }

  // ---- on foot ------------------------------------------------------------

  // Hanging on a carrier's column of air: up or down to the middle of it and swaying with
  // it, whatever they do. They can edge sideways, very slowly, and out of
  // it; the world lets go of them then.
  updateLofted(dir, level) {
    this.cling = 0;
    this.climbing = this.springing = this.springReady = false;
    this.steady = false;
    this.coyote = this.jumpBuffer = 0;
    this.vx = approach(this.vx, dir * LOFT_DRIFT * this.speedUp, LOFT_DRAG);
    this.vy = Math.max(-LOFT_RISE, Math.min(LOFT_RISE, (this.lofted.feet - (this.y + this.h)) * 0.12));
    this.moveX(level);
    this.moveY(level);
    this.onGround = false;
  }

  // Dragged in on a vine: straight at the point, through the air. Whatever
  // is in the way sideways they are hauled up and over.
  updateReeled(level) {
    const r = this.reeled;
    const dx = r.x - (this.x + this.w / 2), dy = r.y - (this.y + this.h / 2), d = Math.hypot(dx, dy) || 1;
    const speed = Math.min(r.speed, d);
    this.cling = 0; // off any wall
    this.vx = (dx / d) * speed;
    this.vy = (dy / d) * speed;
    const x = this.x, want = this.vx;
    this.moveX(level);
    if (Math.abs(this.x - x) < Math.abs(want) * 0.5 && Math.abs(dx) > this.w) {
      // Held against something: hauled straight up it instead, until it is cleared.
      if (!level.rectHitsSolid(this.x, this.y - speed, this.w, this.h)) this.y -= speed;
      this.vy = 0;
      this.onGround = false;
      return;
    }
    this.moveY(level);
  }

  updateFoot(input, dir, level) {
    const c = this.character;
    if (c.clings && this.updateCling(input, dir, level)) return;
    if (this.kickLock > 0) { this.kickLock--; dir = 0; }
    if (dir) {
      const turning = this.vx !== 0 && Math.sign(this.vx) !== dir;
      const accel = !this.onGround ? (c.airAccel ?? AIR_ACCEL) : turning ? c.turnDecel : c.walkAccel;
      this.vx = approach(this.vx, dir * c.walkSpeed * this.speedUp * this.slowed(level), accel);
    } else if (this.kickLock === 0) {
      this.vx = approach(this.vx, 0, !this.onGround ? AIR_FRICTION : this.steady ? c.turnDecel : c.walkFriction);
    }

    // While Jasper's telekinesis is engaged, up and down aim the throw, so
    // only the jump key jumps.
    const upJumps = !this.focusing;
    // Down and jump on a grating (the tower's) drops through it instead of jumping.
    if (input.down && input.jumpPressed && this.onGround && level.standsOnGrate(this.x, this.w, this.y + this.h)) {
      this.dropping = GRATE_DROP_TICKS;
      this.onGround = false;
      this.coyote = 0;
      input = { ...input, jumpPressed: false };
    }
    if (this.dropping > 0) this.dropping--;
    // Crouched with no room to stand (a low ceiling), there is no jumping either.
    const wantsJump = input.jumpPressed && (upJumps || input.jump) && !this.crouched;
    const jumpHeld = input.jump || (upJumps && input.up);

    this.coyote = this.onGround ? COYOTE_TICKS : Math.max(0, this.coyote - 1);
    this.jumpBuffer = wantsJump ? JUMP_BUFFER_TICKS : Math.max(0, this.jumpBuffer - 1);
    // Spring crystal: jump again near the top of a jump and they go up once
    // more, higher than the first time, whether or not it is held. Once to
    // a jump.
    const spring = POWERS.spring;
    if (this.onGround) this.springReady = false;
    if (this.jumpBuffer > 0 && this.coyote > 0 && !this.swing) {
      this.vy = this.jumpVelocity;
      this.springReady = true;
      this.jumpBuffer = 0;
      this.coyote = 0;
    } else if (this.jumpBuffer > 0 && this.springReady && !this.onGround && !this.swing && this.wears('spring') && Math.abs(this.vy) <= spring.window) {
      this.vy = this.jumpVelocity * spring.jump;
      this.springReady = false;
      this.springing = true;
      this.jumpBuffer = 0;
      this.springPuff = { x: this.x + this.w / 2, y: this.y + this.h, t: 0 };
      sfx.play('whoosh');
    }
    if (this.springing && this.vy >= 0) this.springing = false; // at the top (or stopped by a ceiling)
    if (!jumpHeld && this.lifted === 0 && !this.springing && this.vy < JUMP_CUT) this.vy = JUMP_CUT;

    this.vy = Math.min(MAX_FALL, this.vy + GRAVITY);

    this.moveX(level);
    this.moveY(level);

    if (this.onGround) {
      this.walkDistance += Math.abs(this.vx);
      this.lastSafe = { x: this.x, y: this.y };
    }
  }

  // Judas and walls. Moving into a wall two tiles high or more, in the air
  // or standing at its foot, presses him to it, and he stays there without
  // holding anything. Up and down shimmy him along it: over the top if there
  // is room to stand there, down as far as the wall goes. Jump comes off it:
  // with up held almost straight up, with down almost straight down, and with
  // neither up and away. Away lets go. On the floor jump is an ordinary jump,
  // and down lets go (and crouches). A laser wall cannot be held.
  // Doug's brief (2026-12-23). Returns true while he is on the wall (and
  // nothing else about his movement applies).
  updateCling(input, dir, level) {
    // Up counts as a jump press too (input.js); here only the jump button is one (main.js).
    const jump = input.jumpPressed && input.jumpButton;
    if (!this.cling) {
      if (!dir || this.kickLock > 0 || this.crouched) return false;
      if (this.onGround ? input.down || jump || this.jumpBuffer > 0 : this.vy < -3) return false;
      if (!this.tallWall(dir, level)) return false;
      this.cling = dir;
      this.vx = this.vy = 0;
      this.jumpBuffer = 0;
      this.springing = false;
    } else if (this.onGround && (this.vx || this.vy)) {
      this.cling = 0; // on the floor, a knock takes him off it
      return false;
    }
    const wall = this.cling;
    if (dir === -wall || !this.touchesWall(wall, this.y, level) || (this.onGround && (jump || input.down))) {
      this.cling = 0; // let go, or the wall is gone
      return false;
    }
    this.facing = -wall; // back to the wall, looking out
    const climb = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    if (jump) {
      const speed = Math.abs(this.jumpVelocity);
      this.cling = 0;
      this.vx = -wall * (climb ? speed * Math.sin(WALL_LEAP_ANGLE) : WALL_KICK);
      this.vy = climb ? climb * speed * Math.cos(WALL_LEAP_ANGLE) : this.jumpVelocity;
      this.kickLock = WALL_KICK_LOCK;
      this.springReady = true; // a jump like any other, to the spring crystal
      return true;
    }
    this.vx = this.vy = 0;
    const from = this.y;
    if (climb) {
      const step = climb * WALL_CLIMB * this.speedUp;
      const y = this.y + step;
      if (this.touchesWall(wall, y, level)) {
        if (y >= 0 && y + this.h <= level.pixelHeight) { // the edges of the map have no top or bottom
          this.vy = step;
          this.moveY(level);
          this.vy = 0;
        }
      } else if (climb < 0) this.overTheTop(wall, level);
    } else if (this.onGround) {
      this.vy = GRAVITY; // the floor may have gone from under him
      this.moveY(level);
      this.vy = 0;
    }
    if (this.onGround) this.lastSafe = { x: this.x, y: this.y };
    this.climbing = !!climb && this.y !== from;
    this.climbDistance += Math.abs(this.y - from);
    return true;
  }

  // The column of tiles he is against on that side (-1 left, 1 right).
  wallColumn(side) {
    return Math.floor((side > 0 ? Math.ceil(this.x + this.w) : Math.ceil(this.x) - 1) / TILE);
  }

  // The rows his hands and feet are on with his top at `y`: [first, last].
  wallRows(y) {
    return [Math.floor((y + 2) / TILE), Math.floor((Math.ceil(y + this.h - 2) - 1) / TILE)];
  }

  touchesWall(side, y, level) {
    const tx = this.wallColumn(side), [top, bottom] = this.wallRows(y);
    for (let ty = top; ty <= bottom; ty++) if (holds(level, tx, ty)) return true;
    return false;
  }

  // Whether the wall he is against has a face two tiles high or more: a face
  // is a tile with nothing solid beside it on his side, so the ground under
  // a crate does not count toward the crate.
  tallWall(side, level) {
    const tx = this.wallColumn(side), [top, bottom] = this.wallRows(this.y);
    const face = (ty) => holds(level, tx, ty) && !level.solidAt(tx - side, ty);
    for (let ty = top; ty <= bottom; ty++) if (face(ty) && (face(ty - 1) || face(ty + 1))) return true;
    return false;
  }

  // At the top of a wall: a short hop onto it, if there is room to stand.
  overTheTop(wall, level) {
    const y = this.wallRows(this.y)[1] * TILE - this.h;
    if (level.rectHitsSolid(this.x, y, this.w, this.h) || level.rectHitsSolid(this.x + wall * this.w, y, this.w, this.h)) return;
    this.cling = 0;
    this.y = y;
    this.vx = wall * WALL_TOP_PUSH;
    this.vy = JUMP_CUT;
    this.kickLock = WALL_KICK_LOCK;
    this.facing = wall;
  }

  // ---- collision ----------------------------------------------------------
  // Positions are fractional. The far edge of the hitbox is the last pixel it
  // touches, ceil(edge) - 1, so a fraction of a pixel of overlap still counts.

  moveX(level) {
    this.x += this.vx;
    // Below the map the sides of a pit go on down, or someone falling could
    // drift in under the ground, and Jasper's plate bring him up inside it.
    const last = level.height - 1;
    const top = Math.min(last, Math.floor(this.y / TILE));
    const bottom = Math.min(last, Math.floor((Math.ceil(this.y + this.h) - 1) / TILE));
    if (this.vx > 0) {
      const tx = Math.floor((Math.ceil(this.x + this.w) - 1) / TILE);
      for (let ty = top; ty <= bottom; ty++) {
        if (level.solidAt(tx, ty)) { this.x = tx * TILE - this.w; this.vx = 0; break; }
      }
    } else if (this.vx < 0) {
      const tx = Math.floor(this.x / TILE);
      for (let ty = top; ty <= bottom; ty++) {
        if (level.solidAt(tx, ty)) { this.x = (tx + 1) * TILE; this.vx = 0; break; }
      }
    }
  }

  moveY(level) {
    this.y += this.vy;
    this.onGround = false;
    const left = Math.floor(this.x / TILE);
    const right = Math.floor((Math.ceil(this.x + this.w) - 1) / TILE);
    if (this.vy > 0) {
      const ty = Math.floor((Math.ceil(this.y + this.h) - 1) / TILE);
      for (let tx = left; tx <= right; tx++) {
        if (level.solidAt(tx, ty)) { this.y = ty * TILE - this.h; this.vy = 0; this.onGround = true; break; }
      }
      // A grating (the tower's) is landed on from above, and nothing else.
      // Not while dropping through one on purpose (down and jump).
      const grate = this.vy > 0 && !(this.dropping > 0) ? level.landsOnGrate(this.x, this.w, this.y + this.h - this.vy, this.y + this.h) : -1;
      if (grate >= 0) { this.y = grate * TILE - this.h; this.vy = 0; this.onGround = true; }
    } else if (this.vy < 0) {
      const ty = Math.floor(this.y / TILE);
      for (let tx = left; tx <= right; tx++) {
        if (level.solidAt(tx, ty)) { this.y = (ty + 1) * TILE; this.vy = 0; break; }
      }
    }
  }

  // ---- drawing ------------------------------------------------------------

  // Judas going hand over hand along a wall. He is drawn facing it for that,
  // and turns his back to it again when he stops or aims.
  shimmying() { return !!this.cling && this.climbing && !this.attacking(); }

  frame() {
    if (this.crouched) {
      const shuffling = this.mode === 'foot' && Math.abs(this.vx) > 0.1 && Math.floor(this.walkDistance / SHUFFLE_STRIDE) % 2;
      return shuffling ? this.sprites[this.character.id].width / FRAME_W - 1 : CROUCH;
    }
    if (this.mode === 'hover') return RIDE;
    if (this.shimmying()) return SHIMMY[Math.floor(this.climbDistance / SHIMMY_STRIDE) % SHIMMY.length];
    if (this.cling) return this.attacking() ? CLING_ATTACK : CLING;
    let f = IDLE;
    if (!this.onGround) f = AIR;
    else if (Math.abs(this.vx) > 0.3) f = WALK[Math.floor(this.walkDistance / STRIDE) % WALK.length];
    return this.attacking() ? f + ATTACK_OFFSET : f;
  }

  draw(ctx, camX) {
    const riding = this.mode === 'hover';
    // A slow float while riding. Drawing only; the hitbox does not move.
    const bob = riding ? Math.round(Math.sin(this.tick / 24) * 1.4) : 0;

    if (this.character.ridesPlate) {
      const plate = riding ? this.platePosition() : this.plate;
      const px = Math.round(plate.x - camX);
      const py = Math.round(plate.y) + bob;
      ctx.drawImage(this.plateSprite, px, py);
      if (riding || this.plate.state === 'returning') {
        // Magnetic shimmer under the plate.
        ctx.fillStyle = 'rgba(140, 160, 255, 0.75)';
        const phase = Math.floor(this.tick / 5) % 3;
        for (let i = 0; i < 3; i++) ctx.fillRect(px + 3 + ((i * 6 + phase * 2) % 15), py + PLATE_SPRITE_H, 2, 1);
      }
    }

    if (this.throb > 0) {
      // A red pulse through him as he absorbs a kill: two beats, fading.
      const beat = Math.abs(Math.sin((THROB_TICKS - this.throb) / THROB_TICKS * Math.PI * 2));
      const grow = Math.round(beat * 3);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255, 30, 40, ${0.26 * beat * this.throb / THROB_TICKS + 0.04})`;
      const bx = Math.round(this.x - camX), by = Math.round(this.y) + bob;
      ctx.fillRect(bx - 2 - grow, by + 2 - grow, this.w + 4 + grow * 2, this.h - 2 + grow * 2);
      ctx.fillRect(bx - grow, by - 2 - grow, this.w + grow * 2, this.h + 4 + grow * 2);
      ctx.restore();
    }

    const pane = this.barrierRect();
    if (pane) {
      // The barrier: a pane of light, brighter at its edges, shimmering.
      const px = Math.round(pane.x - camX), py = Math.round(pane.y);
      ctx.fillStyle = 'rgba(122, 232, 255, 0.4)';
      ctx.fillRect(px, py, pane.w, pane.h);
      ctx.fillStyle = '#d8faff';
      ctx.fillRect(pane.side > 0 ? px + pane.w - 1 : px, py, 1, pane.h);
      ctx.fillRect(px, py, pane.w, 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px + 1, py + ((this.tick * 2) % pane.h), 2, 2);
    }

    if (this.springPuff) {
      // Where they sprang from in the air: a ring of light, flat, going out and thinning.
      const { x, y, t } = this.springPuff, r = 4 + t, thin = t > SPRING_PUFF / 2;
      ctx.fillStyle = thin ? 'rgba(122, 232, 255, 0.5)' : '#d8faff';
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2;
        ctx.fillRect(Math.round(x + Math.cos(a) * r - camX) - 1, Math.round(y + Math.sin(a) * r * 0.3), thin ? 1 : 2, 1);
      }
    }

    // Blink while recovering from a hit.
    const hidden = this.blinking;

    // The sprite is wider and taller than the body hitbox; feet and centre line up.
    const sx = Math.round(this.x - camX) - (FRAME_W - this.w) / 2;
    const sy = Math.round(this.top) - (FRAME_H - BODY_H) + bob;
    ctx.save();
    if ((this.shimmying() ? this.cling : this.facing) < 0) {
      ctx.translate(sx + FRAME_W, sy);
      ctx.scale(-1, 1);
    } else {
      ctx.translate(sx, sy);
    }
    if (this.phased > 0) ctx.globalAlpha = this.phased < 60 && Math.floor(this.phased / 4) % 2 ? 0.7 : 0.35; // half there, and flickering through the last second
    if (!hidden) ctx.drawImage(this.sprites[this.character.id], this.frame() * FRAME_W, 0, FRAME_W, FRAME_H, 0, 0, FRAME_W, FRAME_H);
    ctx.globalAlpha = 1;
    if (this.focusing && !riding) {
      // Sparks at the hand while telekinesis is engaged.
      ctx.fillStyle = 'rgba(160, 180, 255, 0.9)';
      const phase = Math.floor(this.tick / 4) % 4;
      const sparks = [[15, 10], [17, 12], [16, 15], [14, 14]];
      for (let i = 0; i < 2; i++) {
        const [ox, oy] = sparks[(phase + i * 2) % 4];
        ctx.fillRect(ox, oy, 1, 1);
      }
    }
    if (this.flash > 0) {
      ctx.fillStyle = '#ffb040';
      ctx.fillRect(16, 10, 5, 5);
      ctx.fillStyle = '#fffbe0';
      ctx.fillRect(16, 11, 3, 3);
    }
    ctx.restore();

    if (this.swing) this.drawBlade(ctx, camX);
    if (this.wears('reflect')) this.drawReflectField(ctx, camX, bob);
    if (this.wardFlash > 0) this.drawWardField(ctx, camX, bob);

    if (this.rifleAim > 0 && this.level) {
      // Judas aiming: the muzzle glows, then the sight line shows.
      const m = this.muzzle();
      ctx.fillStyle = Math.floor(this.tick / 4) % 2 ? '#ff5a3c' : '#a02a20';
      ctx.fillRect(Math.round(m.x - camX) - 1, Math.round(m.y) - 1, 2, 2);
      if (this.rifleAim >= this.quick(RIFLE_AIM) - RIFLE_SIGHT && this.aimPoint) {
        const end = this.sightEnd(m, this.aimPoint);
        const dx = end.x - m.x, dy = end.y - m.y, dist = Math.hypot(dx, dy) || 1;
        ctx.fillStyle = 'rgba(255, 90, 60, 0.7)';
        for (let i = 6; i < dist; i += 5) {
          ctx.fillRect(Math.round(m.x + (dx / dist) * i - camX), Math.round(m.y + (dy / dist) * i), 1, 1);
        }
      }
    }
  }

  // The reflect crystal's field: a yellow shell of light round whoever
  // wears it, all the while, drawn as the Returner soldiers' is (world.js,
  // drawField). As it sends a hit back it flares.
  drawReflectField(ctx, camX, bob) {
    drawField(ctx, Math.round(this.x - camX) + this.w / 2, Math.round(this.y) + bob + this.h / 2, this.w / 2 + 5, this.h / 2 + 3, this.tick, {
      flare: this.reflectFlash / REFLECT_FLASH,
      colour: 'rgba(255, 214, 64, 0.8)', glint: '#fff6c8', fill: '255, 240, 170',
    });
  }

  // The ward's: the same shell in blue, seen only as it takes a hit, going
  // out and thinning (Doug, 2026-12-29; it was a box).
  drawWardField(ctx, camX, bob) {
    drawField(ctx, Math.round(this.x - camX) + this.w / 2, Math.round(this.y) + bob + this.h / 2, this.w / 2 + 5, this.h / 2 + 3, this.tick, {
      flare: this.wardFlash / WARD_FLASH, colour: 'rgba(122, 232, 255, 0.8)', glint: '#e8fbff', fill: '122, 232, 255',
    });
  }

  drawBlade(ctx, camX) {
    const angle = this.bladeAngle();
    const t = this.swing.t;
    const cutting = t >= SWING_WINDUP && t < SWING_WINDUP + SWING_ACTIVE;

    // Honed (crystal.js, HONED): a blue glow round the blade.
    if (this.honed) {
      ctx.fillStyle = `rgba(122, 200, 255, ${0.22 + 0.08 * Math.sin(this.tick / 5)})`;
      for (let i = 4; i <= BLADE_LENGTH; i++) {
        const p = this.bladePoint(angle, i);
        ctx.fillRect(Math.round(p.x - camX) - 2, Math.round(p.y) - 2, 6, 6);
      }
    }

    // A smear behind the blade while it is cutting.
    if (cutting) {
      const step = (183 / SWING_ACTIVE) * DEG;
      for (let k = 1; k <= 3; k++) {
        ctx.fillStyle = this.honed ? `rgba(122, 232, 255, ${0.4 / k})` : `rgba(255, 255, 255, ${0.3 / k})`;
        for (let i = 9; i <= BLADE_LENGTH; i++) {
          const p = this.bladePoint(angle - step * k * 0.6, i);
          ctx.fillRect(Math.round(p.x - camX), Math.round(p.y), 2, 2);
        }
      }
    }

    for (let i = 0; i <= BLADE_LENGTH; i++) {
      const p = this.bladePoint(angle, i);
      const x = Math.round(p.x - camX), y = Math.round(p.y);
      if (i < 3) {
        ctx.fillStyle = '#5a3c24'; // grip
        ctx.fillRect(x, y, 2, 2);
      } else if (i === 3) {
        ctx.fillStyle = '#c8a040'; // crossguard
        ctx.fillRect(x - 1, y - 1, 4, 4);
      } else {
        ctx.fillStyle = '#16121f';
        ctx.fillRect(x - 1, y - 1, 4, 4);
      }
    }
    for (let i = 4; i <= BLADE_LENGTH; i++) {
      const p = this.bladePoint(angle, i);
      ctx.fillStyle = i % 5 === 0 || (this.honed && (i + (this.tick >> 2)) % 7 === 0) ? '#ffffff' : this.honed ? '#9ae0ff' : '#d0d4e0';
      ctx.fillRect(Math.round(p.x - camX), Math.round(p.y), 2, 2);
    }
  }
}
