// The story track: an ordered list of beats. Each beat has one objective.
// Starting a beat shows its pages of text and puts its places on the map;
// reaching its objective starts the next beat. See docs/design/systems.md, "Flow".
//
// This file holds the structure. The words (each beat's title, pages, the
// objective shown on the map and, while Ryman is there to give it, his
// reminder) are in text.json, under the beat's id.
//
// A beat:
//   id        its key in text.js's BEATS
//   speaker   who is talking, if the pages are someone's words (main.js,
//             `faces`). Their portrait goes above the text.
//   reveals   places that appear on the map once the pages are read
//   village   where the Village is from this beat on, as [x, y] in map tiles
//             (it is a convoy, and meets the party at a new place each time)
//   startsIn  an area the party is dropped straight into when the pages end,
//             instead of onto the map (an area of the world the party is on
//             by then: the hall is on Molunis)
//   assigns   characters (by id) who join when the pages end, sent by Ryman:
//             into the party if it has room, otherwise to wait at the Village
//   opensGate the gate in Saigon opens to Molunis once this beat's pages are read
//   forge     after the pages, Thomas's scene at the Forge and the choice of
//             what it makes (main.js, "the Forge"), before the map
//   reopens   places that were cleared and can be gone into again once the
//             pages are read (Cisguard, which is a different place by then:
//             level.js, cisguardAfter)
//   thomasWaits  after the pages, Thomas leaves the party to wait at the
//             concourse (main.js, "Thomas")
//   thomasStays  after the pages, Thomas (if he is alive) says he is staying
//             at this hub, and leaves the party (main.js, "Thomas")
//   gives     kinds of story crystal (crystal.js, STORY_CRYSTAL) the party
//             holds once this beat's pages are read
//   timeSkip  the time skip happens as this beat begins: months go by in the
//             gate (main.js, `timeSkipped`)
//   at        the objective: an area to clear ('hall' is inside the concourse
//             on Molunis, and is entered from its menu), 'village' to report to Ryman
//             (after the time skip, just to go into the Village),
//             'gate' to go through the gate to Molunis, 'defend' to destroy
//             every raiding party on the Molunis map before one of them
//             reaches the concourse, 'home' to take the gate back to Saigon,
//             'caught' to be run down by the Epsilon's skiff on the way back
//             to the Village (main.js, "hunted"; the map points at the
//             Village), 'standoff' to win the fight that follows, 'identify'
//             to have Thomas identify crystal at the Village (main.js,
//             "the beacon"; just to go in, if he has fallen), 'camp' to
//             go into the Epsilon encampment (a place with no area: going
//             in is the beat), 'command' to reach the command post inside
//             it (the same), 'tent' to beat Gan in the fight inside it
//             (main.js, "Gan"), 'port' to reach the ancient port in the
//             Sodam (a place with no area), 'tower' to climb the tower
//             there, 'roof' to beat Walter on top of it (main.js,
//             "Walter"), 'ship' to reach the bridge of one of the ships
//             that land round the port (main.js, "the ships"), 'liftoff' for
//             it to leave Throme, 'deck' to read the three consoles on its
//             bridge on the way to Soltaris (level.js, buildDeck), 'chamber'
//             for both overrides to be thrown, 'core' to beat Genesis, or null
//             when there is nothing further
//   campPrompt  after the pages, the choice to raid the encampment now or
//             wait (main.js, "the encampment"), as going into it again does
//   standsDown  once the pages are read the encampment stands down and is
//             cleared, and the party is back on Throme's map (main.js, "Gan")
//   opensDesert  once the pages are read the Sodam south of the city is on
//             Throme's map (overworld.js, buildSodam)
//   echoes    as the pages begin, Walter's laughter echoes (sfx.js, laughEcho)
//   landing   once the pages are read, the Returners' ships land round the
//             ancient port on Throme's map (main.js, "the ships")
//   knows     after this many of its pages come some more, from whoever knows
//             the man in them (text.json, `says`): `atlas` if he is in the
//             party, otherwise `thomas`
//   boards    everyone is aboard the ship from here on, Thomas too. Its pages
//             are in three lists in text.json: `before`, `jasper` (only if
//             he is alive) and `after`. {name} is whoever is on screen, or
//             someone else alive if that is Thomas
//   lifts     once the pages are read, the ship lifts off, seen from its
//             bridge (main.js, "the lift-off"); that is the objective
//             'liftoff'
//   before    a cutscene (voyage.js) played as the beat begins, before its
//             pages: 'surface' or 'approach'
//   throughGate  the party going through the gate in Saigon (gatescene.js) is
//             played part way through the pages, which are in two lists in
//             text.json: `before` it and `after`
//   talker    the pages that are functions are filled in with someone
//             alive other than Thomas, chosen at random, instead of whoever
//             is on screen
//   hospital  once the pages are read, everyone who has fallen is alive
//             again and everyone is at full health (the ship's hospital)
//   docks     as the beat begins (after its cutscene, before its pages),
//             the ship docks at Soltaris (main.js, "the voyage")
//   splits    once the pages are read, the party is split in two (main.js,
//             "splitting the party")
//   regroups  once the pages are read, the two are one again, at a last hub
//             (main.js, "the chamber")
//   toHub     once the pages are read, the party is put in its hub's menu
//             instead of on the map
//   ends      after the pages, who stays behind, and the ending (main.js, "who stays")
//
// A beat's page can be a function of a name: it is filled in with whoever
// is on screen when the pages start, but for `talker` and `boards`.
//
// A place in `reveals` can be on Throme's map or on Molunis's.
//
// What happens follows docs/plot.md as far as the Forge. Planetary defence
// (`spaceport`), its guns and the raid are invented, not the campaign's
// order of events: there, more Returner ships simply arrive. Parts of the
// plot that are not playable (Saigon's mall, the Klein) are told in the pages.
// The Forge making an anti-crystal from the schematic crystal, and the trip
// back through the gate costing the party time (fifteen years there; months
// here, by Doug's call), are from docs/plot.md (chapters 5 and 6). Thomas being the one to do it, and the Forge making
// other crystal from what is left of the vial, are invented.
// The old woman lying about where the pages came from is from the session log.
// The Epsilon waiting for the party after the time skip is from the chapter
// 5 notes (there, outside the cube in Saigon); the skiff, the street, the
// beacon and the passage are invented, to Doug's brief (2026-11-16).
// Gan is a name from the Epsilon faction notes ("Gan - Scout leader"); the
// fight with him, what he says, and Walter's trip to an ancient port in the
// Sodam are Doug's brief (2026-11-22). The chapter 5 notes have the
// Protomac launching a high-altitude grav vehicle from "an ancient port".
// The tower, Walter on its roof, the way he dies and the ships landing are
// Doug's brief (2026-11-22). Taking a ship (toppling the launch towers so
// that the worms eat four of them, ramming the last and fighting through
// it to the bridge) is Doug's brief (2026-12-19), and the real Book of
// Toloway and leaving straight from the port his of 2026-12-25. The flight
// up to Soltaris (Throme falling away, Thomas and the talk of Ryman, a day's
// rest and the ship's hospital, the bridge and its three consoles, the sphere
// coming up out of the dark, the docking and the party splitting in two) is
// Doug's brief (2026-12-21). What Walter can do is from his notes
// (neutral/Walter O'Dim: the carrier's sheet, anti-crystal, a crystal
// reservoir, the blood theft, overconfidence).

import { BEATS as WORDS, LINE_PAGES, RESCUES, TERMINALS } from './text.js';

const TRACK = [
  { id: 'intro', reveals: ['village', 'regan'], startsIn: 'regan', at: 'regan' },
  { id: 'pages', speaker: 'woman', reveals: [], at: 'village' },
  { id: 'toSaigon', speaker: 'ryman', reveals: ['saigon', 'ruin1', 'ruin2', 'ruin5'], at: 'saigon' },
  { id: 'saigon', reveals: [], village: [17, 48], at: 'village' },
  { id: 'toCisguard', speaker: 'ryman', reveals: ['cisguard', 'ruin3', 'ruin4', 'ruin6'], at: 'cisguard' },
  { id: 'cisguard', reveals: [], village: [45, 48], at: 'village' },
  // Ryman lets the party go through the gate; taking it is the objective.
  // He sends Thomas with them, who goes along as far as the Forge (see main.js).
  { id: 'toMolunis', speaker: 'ryman', reveals: [], assigns: ['thomas'], opensGate: true, at: 'gate' },
  // The far side: straight into the concourse's hall, and through it to the Forge.
  // Its pages are `before` the gate's cutscene and `after` it, on the far side.
  { id: 'molunis', reveals: [], throughGate: true, startsIn: 'hall', at: 'hall' },
  // The man in red makes for planetary defence (`spaceport`), and the party goes after him.
  // Thomas stays at the concourse from here until the raid.
  // They start from the concourse's menu, to see to their wounds or go straight out.
  // Between seeing him and going after him, Atlas says how he knows him, or
  // Thomas what he is (Doug, 2026-12-29).
  { id: 'forge', reveals: ['spaceport'], knows: 2, thomasWaits: true, toHub: true, at: 'spaceport' },
  // He switches the guns off there, and ships come down (Doug, 2026-12-24; the
  // beat's id is from when it was a beacon). The party is back at the hauler,
  // and has to stop the raiders reaching the concourse.
  { id: 'beacon', reveals: [], at: 'defend' },
  // The raid is beaten. The party means to go home and warn the Village;
  // first Thomas has the Forge make the anti-crystal, then three vials of
  // the party's choosing. Then straight through the gate.
  { id: 'held', reveals: [], forge: true, gives: ['anti'], at: 'home' },
  // The gate takes months (the time skip), and the party looks for the Village.
  { id: 'after', reveals: [], timeSkip: true, at: 'village' },
  // Going into it is enough: there is nobody there to speak to.
  // Thomas stays to run the hub and see what can be salvaged. The party
  // goes to ask the Scapers what happened: Cisguard can be gone into again.
  { id: 'abandoned', reveals: [], thomasStays: true, reopens: ['cisguard'], at: 'cisguard' },
  // One of the Scapers who are left tells them it has been months. The party
  // heads back to the Village, and does not get there: the Epsilon's skiff
  // runs the Orion down on the way.
  { id: 'months', reveals: [], at: 'caught' },
  // The Epsilon make their offer, and then the fight, which cannot be left.
  { id: 'epsilon', speaker: 'epsilon', reveals: [], startsIn: 'standoff', at: 'standoff' },
  // The last of them talks, on his knees, until whoever is on screen stops
  // him. Nothing seems to have come of it but their crystal, which goes
  // back to the Village with the party.
  { id: 'kneeling', reveals: [], at: 'identify' },
  // Thomas finds that one vial of it is a beacon: it leads to the
  // Epsilon's encampment, by a narrow passage with a burning ruin along it.
  { id: 'beaconFound', speaker: 'thomas', reveals: ['camp', 'ruin7'], gives: ['beacon'], at: 'camp' },
  // Going into the encampment shows what the beacon reveals: a camp behind
  // a camouflage field. Then the party raids it now or comes back later
  // (main.js, "the encampment"); raiding it is crossing a map of its own
  // (camp.js) to the command post in the middle.
  { id: 'camp', reveals: [], campPrompt: true, at: 'command' },
  // Reaching the command post: Gan, who leads the Epsilon's scouts, will
  // not give up Walter. The fight is in his tent (level.js,
  // buildCommandTent), which cannot be left, and ends with him on his knees.
  { id: 'command', speaker: 'gan', reveals: [], startsIn: 'tent', at: 'tent' },
  // Gan beaten: he tells what he knows. Walter has gone to an ancient port
  // in the Sodam, picked over long ago. The camp stands down, the party is
  // back on Throme's map with the encampment cleared, and the desert south
  // of the city opens with the port in it.
  { id: 'gan', speaker: 'gan', reveals: ['port'], standsDown: true, opensDesert: true, at: 'port' },
  // Reaching the port: a glow high in its tower, and machines clanking
  // inside. Straight in, and up (level.js, buildTower).
  { id: 'port', reveals: [], startsIn: 'tower', at: 'tower' },
  // The top of the tower: Walter, and the fight on the roof (level.js,
  // buildTowerRoof; world.js, WALTER), which cannot be left. It ends
  // with him burnt up by his own flashfire (main.js, "Walter").
  { id: 'walter', speaker: 'red', reveals: [], startsIn: 'roof', at: 'roof' },
  // His laughter, and the ships landing round the port (main.js, "the
  // ships"). The party means to take one: four are fed to the sandworms by
  // toppling their launch towers on them, and the last is rammed and
  // fought through to its bridge (level.js, buildShip).
  { id: 'ships', reveals: [], echoes: true, landing: true, at: 'ship' },
  // The bridge: the ship is theirs. Thomas says what he came for (the real
  // Book of Toloway, a journal), Jasper answers him if he is alive, and
  // the journal says where to go: Soltaris. Then the ship lifts off, seen
  // from the bridge (main.js, "the lift-off").
  { id: 'bridge', reveals: [], boards: true, lifts: true, at: 'liftoff' },
  // Throme falling away (voyage.js, 'surface'), and Thomas and one of the
  // others on whether there is any point. Then the ship says a day, and
  // everyone sleeps while its hospital mends them, the fallen too; then
  // the bridge, as Jasper, and its three consoles (level.js, buildDeck).
  { id: 'voyage', reveals: [], before: 'surface', talker: true, hospital: true, startsIn: 'deck', at: 'deck' },
  // Soltaris coming up out of the dark (voyage.js, 'approach'), the ship
  // docking, and the party splitting in two to cross the shell (main.js,
  // "splitting the party"). Then each works through its half, opening the
  // other's doors, to its entryway to the crystal chamber (soltaris.js).
  { id: 'arrival', reveals: [], before: 'approach', docks: true, splits: true, at: 'chamber' },
  // Both overrides thrown: into the chamber, the two parties one again,
  // and a last hub to heal and choose who goes in (main.js, "the chamber").
  { id: 'regroup', reveals: [], regroups: true, at: 'core' },
  // Genesis beaten: who stays to cast the anti-crystal into it, the others
  // getting away in the ship, and the ending (main.js, "who stays").
  { id: 'release', reveals: [], ends: true, at: null },
];

// Each beat with its words filled in from text.js.
export const BEATS = TRACK.map((beat) => ({ ...beat, ...WORDS[beat.id] }));

// The Scapers sensing the Orion and disabling it (the line pages) is from
// session log 2.1. Malloc's backstory in his rescue pages (waking on an
// operating table with a serial number and no memory) is from his backstory
// document; the rescue situations are invented.
export { LINE_PAGES, RESCUES, TERMINALS };

export class Story {
  constructor() {
    this.index = 0;
  }

  get beat() {
    return BEATS[this.index];
  }

  // The party reached a place: cleared an area, or spoke to Ryman at the
  // Village. If that was the objective, move on and return the new beat;
  // otherwise return null.
  reached(place) {
    if (this.beat.at !== place || this.index === BEATS.length - 1) return null;
    this.index++;
    return this.beat;
  }
}
