// Music, synthesised with the Web Audio API. No samples: every sound is an
// oscillator or filtered noise, in keeping with the rest of the game.
//
// Throme's themes are built on one leitmotif, the ruin motif: a four-note
// fall, long-short-medium-medium, A F E D in D minor. Molunis has a second,
// the machine motif: an even, rising figure, D A D Eb and back to D, in D
// phrygian. It is everything the ruin motif is not: level rhythm, climbing,
// with the flat second for a cold edge. The ruin motif surfaces in the
// Molunis themes bent into the same mode, A F Eb D, because Molunis is where
// the ruin was made. All of the music is invented for the game.
//
//   overworld   54 bpm. The ruin motif at full length over a drone and wind.
//               It plays four times, adding layers to a climax on the third
//               pass and thinning out on the fourth.
//   area        96 bpm. The ruin motif at double speed over a driving bass,
//               then (second half) at its original length over the same bass.
//   molunis     72 bpm. Mysterious. The machine motif ticks over as a clanking
//               ostinato under a hum and a storm, and a glass bell plays it
//               slowly. The second time round the bent ruin motif rises out of
//               it.
//   molunisArea 112 bpm. Relentless and industrial, after "Devil's Lab" from
//               Final Fantasy VI. The machine motif drives the bass and is the
//               hook; in the second half the bent ruin motif plays at full
//               length over the same machine bass, and comes home on D.
//
//   title       75 bpm. The crystal theme, after the Prelude of the Final
//               Fantasy games: a harp runs each chord up through four octaves
//               and back in sixteenths, alone for the first half of the loop.
//               Then the ruin motif comes in over it, grows, and thins out.
//               The chords are the overworld's, each with its second added,
//               which is what gives the runs their shimmer.
//
//   ending      60 bpm, so a beat is a second of the ending's cutscene
//               (ending.js). Somber, then hopeful. The first pass is the
//               ruin motif as the overworld first plays it: low, alone, in D
//               minor, over the drone. Then the third is raised and the same
//               tune is in D major, over D, G, A, B minor, with a harp from
//               the crystal theme under it; its last phrase is the motif
//               turned over, climbing D E F# A where it always fell. The B
//               minor and the open fifth under everything keep it from being
//               simply happy.
//
//   burning     44 bpm. Throme's map after the time skip. The ruin motif at
//               half speed, low and alone, with nothing warm under it: the
//               open fifth, wind, a boom that tolls every sixteen beats, and
//               a bell high up that only ever plays the motif's falling half
//               step, F to E. Its answering phrase stops on C sharp, the
//               note under D, and is left there. The second time round the
//               tune starts a step higher and comes down to D over a B flat
//               chord instead of its own, so it lands and is not home.
//   burningArea 138 bpm. Any fight entered from that map. The ruin motif
//               at four times its speed, round and round as an ostinato,
//               over a pedal bass. Every four bars the whole thing moves up
//               a half step (D, E flat, E, F) and another layer comes in:
//               snare and hats, then the motif at full length over the top,
//               then a tremolo and a roll on A, the chord that wants D.
//               The loop gives it D and starts climbing again.
//   cisguard    108 bpm. The Scapers' facility: cold, mechanical and
//               digital. The ruin motif's shape as a four-note cell on each
//               chord, round and round in sixteenths on a thin pulse wave,
//               accented three, three, two against the bar, over a square
//               bass in steady eighths. In the second half the motif comes
//               back flattened, four even beats a phrase, on a bit-crushed
//               lead, over four on the floor and an electric snare. The
//               second time round the whole tune plays at its own length over
//               the first half. Every four bars the last beat glitches,
//               stuttering on one note.
//   walter      168 bpm. The fight with Walter on the roof of the tower: the
//               ruin motif as hard rock, on distorted power chords. Four
//               sections of eight bars, round and round for as long as the
//               fight lasts:
//                 riff       the motif as a power-chord riff, three bars of
//                            it and a bar of chugging on D, twice.
//                 lead       the whole tune on the square lead over chugged
//                            roots on the overworld's chords; the second
//                            time round, a third below it as well.
//                 breakdown  half time. The motif's notes as long chords,
//                            two bars each, with the burning theme's bell
//                            sighing F to E over them.
//                 climb      a gallop on D, then E flat, E and F, two bars
//                            each, and a roll on A into the riff again.
//               It crossfades in from the burning map's theme over the
//               first few seconds of the fight (THEME_FADE_IN).
//
// Soltaris has a third motif, the void motif: the ruin motif with its notes
// thrown across the octaves, A4 F3 E4 D3, and an answer that climbs where
// the ruin motif falls and stops on G#, the tritone (VOID, VOID_ANSWER).
//
//   soltaris    56 bpm. The map on Soltaris: tense and empty. A heartbeat,
//               a ping with a long echo, slow glass chords that drift off D
//               minor, and the void motif. Three passes, each different so
//               it does not wear out: the motif alone on a bell; then sung
//               low, with its answer; then only fragments of it. It comes up
//               out of the crystal theme as Soltaris fills the view.
//   soltarisArea 126 bpm. Any fight on Soltaris. The void motif's leaps as
//               an octave-jumping square bass that goes to the tritone each
//               bar, an electric snare, the motif on the crushed lead and
//               then at full length, a pulse running the chords the second
//               time round.
//   genesis     172 bpm. The last fight: the void motif at high speed and
//               under strain. Four sections of eight bars:
//                 grip     the motif four times too fast, round and round
//                          on a thin pulse, over a bass in eighths that
//                          leans on the tritone.
//                 hook     the motif, then its answer, on the crushed lead,
//                          over the map theme's drifting chords, a bar each.
//                 tremor   the drums drop to the map's heartbeat, doubled,
//                          and its ping. The motif is sung at full length
//                          over a tremolo that swells: the star shaking.
//                 climb    the fast motif a half step higher every two bars
//                          (D, E flat, E, F), and a roll on the tritone,
//                          which falls back onto D.
//
// A theme is a list of events on a beat grid, looped. Times and durations
// are in beats.

// ---- notes ---------------------------------------------------------------

const SEMITONE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

// 'A4' -> 69, 'Bb2' -> 46.
function midi(name) {
  const [, letter, accidental, octave] = /^([A-G])([b#]?)(-?\d)$/.exec(name);
  return 12 * (Number(octave) + 1) + SEMITONE[letter] + (accidental === '#' ? 1 : accidental === 'b' ? -1 : 0);
}

const freq = (m) => 440 * 2 ** ((m - 69) / 12);

// The ruin motif as [note, beats]. Each phrase below is this shape, bent to
// fit its chord.
const RUIN = [['A4', 3], ['F4', 1], ['E4', 2], ['D4', 2]];

// The four phrases of the full tune, eight beats each.
const PHRASES = [
  RUIN,
  [['Bb4', 3], ['A4', 1], ['F4', 2], ['E4', 2]],
  [['A4', 3], ['F4', 1], ['E4', 2], ['D4', 1], ['C4', 1]],
  [['D4', 4], ['A3', 4]],
];

// The machine motif: four even eighths climbing, then the octave held.
const MACHINE = [['D4', 0.5], ['A4', 0.5], ['D5', 0.5], ['Eb5', 0.5], ['D5', 2]];
// The same on Eb, kept in the mode (F above, not E).
const MACHINE_EB = [['Eb4', 0.5], ['Bb4', 0.5], ['Eb5', 0.5], ['F5', 0.5], ['Eb5', 2]];

// The ruin motif bent into D phrygian, for Molunis.
const RUIN_BENT = [['A4', 3], ['F4', 1], ['Eb4', 2], ['D4', 2]];

// The same phrases a third below, staying in the key.
const PHRASES_BELOW = [
  [['F4', 3], ['D4', 1], ['C4', 2], ['Bb3', 2]],
  [['G4', 3], ['F4', 1], ['D4', 2], ['C4', 2]],
  [['F4', 3], ['D4', 1], ['C4', 2], ['Bb3', 1], ['A3', 1]],
  [['Bb3', 4], ['F3', 4]],
];

// The ruin motif at dawn, for the ending: the same four phrases with the
// third raised (F# for F, B for Bb), and the last turned over so that it
// climbs back to the A the tune starts on.
const DAWN = [
  [['A4', 3], ['F#4', 1], ['E4', 2], ['D4', 2]],
  [['B4', 3], ['A4', 1], ['F#4', 2], ['E4', 2]],
  [['A4', 3], ['F#4', 1], ['E4', 2], ['D4', 1], ['E4', 1]],
  [['D4', 3], ['E4', 1], ['F#4', 2], ['A4', 2]],
];
// A second voice under it, a third or so below, in the key.
const DAWN_BELOW = [
  [['F#4', 3], ['D4', 1], ['C#4', 2], ['B3', 2]],
  [['G4', 3], ['F#4', 1], ['D4', 2], ['C#4', 2]],
  [['F#4', 3], ['D4', 1], ['B3', 2], ['B3', 1], ['B3', 1]],
  [['A3', 3], ['C#4', 1], ['D4', 2], ['F#4', 2]],
];

// The void motif, for Soltaris: the ruin motif's own notes and rhythm, A F
// E D, long-short-medium-medium, torn apart across the octaves, so that
// every step down is a leap into the dark and back. Its answer is the ruin
// motif turned over, climbing as it does at the end of the ending (D E F#
// A), but it does not get to the A: it stops on G#, a tritone from home,
// and is left there.
const VOID = [['A4', 3], ['F3', 1], ['E4', 2], ['D3', 2]];
const VOID_ANSWER = [['D3', 3], ['E4', 1], ['F3', 2], ['G#4', 2]];

// ---- building themes -----------------------------------------------------

class Score {
  constructor() { this.events = []; }

  // `passes` limits an event to some passes through the loop (see `cycle`).
  add(t, dur, note, voice, vel, passes = null) {
    this.events.push({ t, dur, midi: typeof note === 'string' ? midi(note) : note, voice, vel, passes });
  }

  // A run of [note, beats] pairs starting at beat `t`. A null note is a rest.
  // `scale` stretches every duration; `shift` transposes in semitones.
  line(t, notes, voice, vel, { passes = null, scale = 1, shift = 0, gate = 0.95 } = {}) {
    for (const [note, beats] of notes) {
      if (note) this.add(t, beats * scale * gate, midi(note) + shift, voice, vel, passes);
      t += beats * scale;
    }
    return t;
  }

  chord(t, dur, notes, voice, vel, passes = null) {
    for (const note of notes) this.add(t, dur, note, voice, vel, passes);
  }

  sorted() {
    return this.events.sort((a, b) => a.t - b.t);
  }
}

function overworldTheme() {
  const s = new Score();
  const LENGTH = 32;
  const QUIET = [0], BUILD = [1], PEAK = [2], AFTER = [3];
  const FULL = [1, 2, 3];

  // Always there: a low open fifth and the wind.
  s.add(0, LENGTH, 'D1', 'sub', 0.1);
  s.add(0, LENGTH, 'D2', 'drone', 0.06);
  s.add(0, LENGTH, 'A2', 'drone', 0.04);
  s.add(0, LENGTH, 'D4', 'wind', 0.05);

  // The tune. Alone and an octave down the first time, then at pitch.
  PHRASES.forEach((phrase, i) => {
    s.line(i * 8, phrase, 'soft', 0.2, { passes: QUIET, shift: -12 });
    s.line(i * 8, phrase, 'soft', 0.24, { passes: BUILD });
    s.line(i * 8, phrase, 'lead', 0.13, { passes: PEAK });
    s.line(i * 8, phrase, 'soft', 0.2, { passes: PEAK, shift: -12 });
    s.line(i * 8, phrase, 'soft', 0.22, { passes: AFTER });
  });

  // Harmony: Dm | Gm, A | Bb | C, Dm. The A has no third.
  const chords = [
    [0, 8, 'D2', ['D3', 'A3', 'D4', 'F4']],
    [8, 4, 'G2', ['G3', 'Bb3', 'D4']],
    [12, 4, 'A2', ['A2', 'E3', 'A3', 'E4']],
    [16, 8, 'Bb1', ['Bb2', 'F3', 'Bb3', 'D4']],
    [24, 4, 'C2', ['C3', 'G3', 'C4', 'E4']],
    [28, 4, 'D2', ['D3', 'A3', 'D4']],
  ];
  for (const [t, dur, root, notes] of chords) {
    s.chord(t, dur, notes, 'pad', 0.045, FULL);
    s.add(t, dur * 0.98, root, 'bass', 0.26, FULL);
  }

  // The climax: the tune again as a tremolo an octave up, swelling, over a
  // slow march. A roll at the end of the pass before leads into it.
  const TREM = 1 / 12;
  PHRASES.forEach((phrase, i) => {
    let t = i * 8;
    for (const [note, beats] of phrase) {
      for (let k = 0; k < Math.round(beats / TREM); k++) {
        const at = t + k * TREM;
        s.add(at, TREM * 0.9, midi(note) + 12, 'pluck', 0.05 + 0.07 * (at / LENGTH), PEAK);
      }
      t += beats;
    }
  });
  for (let bar = 0; bar < 8; bar++) {
    s.add(bar * 4, 1, 'D1', 'boom', 0.42, PEAK);
    s.add(bar * 4 + 2, 1, 'D3', 'snare', 0.16, PEAK);
  }
  for (let k = 0; k < 16; k++) s.add(28 + k / 4, 0.2, 'D3', 'snare', 0.03 + 0.012 * k, BUILD);
  s.add(0, 1, 'D1', 'boom', 0.4, AFTER); // the last blow, then quiet

  return { bpm: 54, length: LENGTH, cycle: 4, echo: 0.75, events: s.sorted() };
}

function areaTheme() {
  const s = new Score();
  const LENGTH = 64; // 16 bars
  const SECOND = [1];

  // One chord a bar. Roots are bass notes; the pad plays root, fifth, and
  // (where the chord has one) third.
  const bars = [
    ['D2', ['D3', 'A3', 'F4']], ['D2', ['D3', 'A3', 'F4']],
    ['G2', ['G3', 'D4', 'Bb3']], ['A2', ['A3', 'E4']],
    ['Bb1', ['Bb2', 'F3', 'D4']], ['Bb1', ['Bb2', 'F3', 'D4']],
    ['C2', ['C3', 'G3', 'E4']], ['D2', ['D3', 'A3', 'F4']],
    // second half: it does not come home until the loop does
    ['Bb1', ['Bb2', 'F3', 'D4']], ['Bb1', ['Bb2', 'F3', 'D4']],
    ['C2', ['C3', 'G3', 'E4']], ['C2', ['C3', 'G3', 'E4']],
    ['G2', ['G3', 'D4', 'Bb3']], ['G2', ['G3', 'D4', 'Bb3']],
    ['A2', ['A3', 'E4']], ['A2', ['A3', 'E4']],
  ];

  bars.forEach(([root, pad], bar) => {
    const t = bar * 4, r = midi(root);
    // Eighth-note bass: the root, with the octave, seventh and fifth on the
    // off-beats.
    [0, 0, 12, 0, 10, 0, 7, 0].forEach((up, i) => s.add(t + i / 2, 0.42, r + up, 'bass', i % 2 ? 0.2 : 0.27));
    s.chord(t, 4, pad, 'pad', 0.035);

    // Drums. The second half starts with the kick alone and builds back.
    const sparse = bar >= 8 && bar < 12;
    s.add(t, 0.5, 'D1', 'kick', 0.5);
    if (!sparse) {
      s.add(t + 2.5, 0.5, 'D1', 'kick', 0.4);
      s.add(t + 1, 0.5, 'D3', 'snare', 0.13);
      s.add(t + 3, 0.5, 'D3', 'snare', 0.15);
    }
    for (let i = 0; i < 8; i++) s.add(t + i / 2, 0.1, 'D6', 'hat', i % 2 ? 0.03 : 0.055);
  });
  for (let k = 0; k < 8; k++) s.add(62 + k / 4, 0.2, 'D3', 'snare', 0.05 + 0.014 * k); // fill into the repeat

  // First half: the motif at double speed, one phrase every two bars, each
  // answered by a short pickup into the next.
  const pickups = [
    [[null, 2], ['D4', 0.5], ['F4', 0.5], ['A4', 1]],
    [[null, 2], ['D4', 0.5], ['E4', 0.5], ['F4', 1]],
    [[null, 4]],
    [[null, 4]],
  ];
  PHRASES.forEach((phrase, i) => {
    const t = i * 8;
    const end = s.line(t, phrase, 'lead', 0.15, { scale: 0.5, gate: 0.9 });
    s.line(end, pickups[i], 'lead', 0.11, { gate: 0.9 });
    // Second time round, a quieter voice a third below.
    s.line(t, PHRASES_BELOW[i], 'soft', 0.13, { scale: 0.5, passes: SECOND });
  });

  // Second half: the motif at its original length, on each chord in turn.
  s.line(32, [['D5', 3], ['Bb4', 1], ['A4', 2], ['G4', 2]], 'soft', 0.24);
  s.line(40, [['E5', 3], ['C5', 1], ['Bb4', 2], ['A4', 2]], 'soft', 0.24);
  s.line(48, [['D5', 3], ['Bb4', 1], ['A4', 2], ['G4', 2]], 'soft', 0.24);
  s.line(56, [['E5', 3], ['D5', 1], ['E5', 4]], 'soft', 0.24);

  return { bpm: 96, length: LENGTH, cycle: 2, echo: 0.75, events: s.sorted() };
}

function molunisTheme() {
  const s = new Score();
  const LENGTH = 32; // 8 bars
  const FIRST = [0], SECOND = [1];

  // One chord a bar, all from D phrygian.
  const bars = [
    ['D2', ['D3', 'A3', 'D4', 'F4']], ['D2', ['D3', 'A3', 'D4', 'F4']],
    ['Eb2', ['Eb3', 'Bb3', 'Eb4', 'G4']], ['D2', ['D3', 'A3', 'D4', 'F4']],
    ['Bb1', ['Bb2', 'F3', 'D4', 'A4']], ['C2', ['C3', 'G3', 'D4', 'Eb4']],
    ['Eb2', ['Eb3', 'Bb3', 'Eb4', 'G4']], ['D2', ['D3', 'A3', 'D4']],
  ];

  // Always there: a low pedal, the machine hum, and the storm.
  s.add(0, LENGTH, 'D1', 'sub', 0.1);
  s.add(0, LENGTH, 'D2', 'drone', 0.05);
  s.add(0, LENGTH, 'D2', 'hum', 0.06);
  s.add(0, LENGTH, 'D4', 'wind', 0.04);

  bars.forEach(([root, pad], bar) => {
    const t = bar * 4;
    s.chord(t, 4, pad, 'pad', 0.03);
    s.add(t, 3.9, root, 'bass', 0.16);
    // The machine motif as a clanking ostinato, an octave down, every bar,
    // on D whatever the chord: the machine does not listen to the harmony.
    s.line(t, MACHINE, 'clank', 0.08, { shift: -12, gate: 0.6 });
    // Ticks in sixteenths, accented three, three, two.
    for (let i = 0; i < 16; i++) s.add(t + i / 4, 0.05, 'D6', 'tick', [0, 3, 6, 8, 11, 14].includes(i) ? 0.05 : 0.014);
  });
  s.add(0, 1, 'D1', 'boom', 0.3);
  s.add(16, 1, 'D1', 'boom', 0.24);

  // First time: the glass bell plays the machine motif slowly, high up.
  s.line(16, MACHINE, 'bell', 0.09, { passes: FIRST, scale: 2, shift: 12 });
  s.line(24, [['D6', 2], ['A5', 2], ['D6', 4]], 'bell', 0.06, { passes: FIRST });
  // Second time: single pings, then the bent ruin motif rising out of it.
  for (let bar = 0; bar < 4; bar++) s.add(bar * 4, 3, bar === 2 ? 'Eb6' : 'D6', 'bell', 0.05, SECOND);
  s.line(16, [['F4', 3], ['D4', 1], ['C4', 2], ['Bb3', 2]], 'soft', 0.2, { passes: SECOND }); // on Bb, C
  s.line(24, RUIN_BENT, 'soft', 0.22, { passes: SECOND });                                // on Eb, D
  s.line(24, RUIN_BENT, 'bell', 0.04, { passes: SECOND, shift: 12 });

  return { bpm: 72, length: LENGTH, cycle: 2, echo: 0.75, events: s.sorted() };
}

function molunisAreaTheme() {
  const s = new Score();
  const LENGTH = 64; // 16 bars
  const SECOND = [1];

  const bars = ['D2', 'D2', 'Eb2', 'D2', 'D2', 'D2', 'Eb2', 'D2', 'Bb1', 'Bb1', 'C2', 'C2', 'Eb2', 'Eb2', 'D2', 'D2'];
  const PADS = { D2: ['D3', 'A3', 'F4'], Eb2: ['Eb3', 'Bb3', 'G4'], Bb1: ['Bb2', 'F3', 'D4'], C2: ['C3', 'G3', 'Eb4'] };

  bars.forEach((root, bar) => {
    const t = bar * 4, r = midi(root);
    // The bass is the machine: its motif (root, fifth, octave, the step
    // above) and an answer that turns back, in eighths, every bar, never
    // letting up. The step above stays in the mode: a half step only on D.
    const step = root === 'D2' ? 13 : 14;
    const seventh = root === 'Eb2' || root === 'Bb1' ? 11 : 10;
    [0, 7, 12, step, 12, 7, 12, seventh].forEach((up, i) => s.add(t + i / 2, 0.4, r + up, 'bass', i % 4 === 0 ? 0.28 : 0.2));
    s.chord(t, 4, PADS[root], 'pad', 0.028);

    // Drums: a kick that stamps, anvils for the backbeat, ticking sixteenths.
    for (const k of [0, 1.5, 2, 3.5]) s.add(t + k, 0.5, 'D1', 'kick', k % 2 === 0 ? 0.5 : 0.36);
    s.add(t + 1, 0.3, 'D5', 'clank', 0.13);
    s.add(t + 3, 0.3, 'D5', 'clank', 0.15);
    if (bar % 2) s.add(t + 3.75, 0.2, 'A5', 'clank', 0.08);
    for (let i = 0; i < 16; i++) s.add(t + i / 4, 0.05, 'D6', 'tick', i % 2 ? 0.015 : 0.035);
    if (bar % 4 === 3) s.add(t + 3, 1, 'D4', 'hiss', 0.07); // steam, into each fourth bar
  });
  for (let k = 0; k < 8; k++) s.add(62 + k / 4, 0.2, 'D5', 'clank', 0.05 + 0.014 * k); // fill into the repeat

  // First half: the machine motif is the hook, answered by a falling turn.
  const answer = [['C5', 0.5], ['A4', 0.5], ['Bb4', 0.5], ['G4', 0.5], ['A4', 2]];
  const answerHome = [['C5', 0.5], ['Bb4', 0.5], ['A4', 0.5], ['Eb4', 0.5], ['D4', 2]];
  for (const half of [0, 16]) {
    s.line(half, MACHINE, 'lead', 0.14, { gate: 0.85 });
    s.line(half + 4, answer, 'lead', 0.12, { gate: 0.85 });
    s.line(half + 8, MACHINE_EB, 'lead', 0.14, { gate: 0.85 });
    s.line(half + 12, answerHome, 'lead', 0.12, { gate: 0.85 });
    // Second time round, doubled an octave down.
    s.line(half, MACHINE, 'soft', 0.12, { passes: SECOND, shift: -12 });
    s.line(half + 8, MACHINE_EB, 'soft', 0.12, { passes: SECOND, shift: -12 });
  }

  // Second half: the bent ruin motif at full length on each chord in turn,
  // over the machine bass, arriving home on D.
  const ruins = [
    [32, [['F5', 3], ['D5', 1], ['C5', 2], ['Bb4', 2]]],
    [40, [['G5', 3], ['Eb5', 1], ['D5', 2], ['C5', 2]]],
    [48, [['Bb4', 3], ['G4', 1], ['F4', 2], ['Eb4', 2]]],
    [56, RUIN_BENT],
  ];
  for (const [t, notes] of ruins) {
    s.line(t, notes, 'soft', 0.24);
    s.line(t, notes, 'lead', 0.08, { passes: SECOND, shift: 12 });
  }

  return { bpm: 112, length: LENGTH, cycle: 2, echo: 0.5, events: s.sorted() };
}

function titleTheme() {
  const s = new Score();
  const LENGTH = 32;
  const FIRST = [0], TUNE = [1], FULL = [2], LAST = [3];
  const WITH_CHORDS = [1, 2, 3];
  const ENTRY = 16; // the beat of the first pass at which the tune comes in

  // Dm | Gm, A | Bb | C, Dm, as on the overworld. Each entry: when, how
  // long, the harp's lowest note, the steps of its run above that (root,
  // second, third, fifth; the A has a fourth for a third, as it has no
  // third on the overworld), the bass note, and the pad's chord.
  const chords = [
    [0, 8, 'D2', [0, 2, 3, 7], 'D2', ['D3', 'A3', 'D4', 'F4']],
    [8, 4, 'G3', [0, 2, 3, 7], 'G2', ['G3', 'Bb3', 'D4']],
    [12, 4, 'A3', [0, 2, 5, 7], 'A2', ['A2', 'E3', 'A3', 'E4']],
    [16, 8, 'Bb2', [0, 2, 4, 7], 'Bb1', ['Bb2', 'F3', 'Bb3', 'D4']],
    [24, 4, 'C4', [0, 2, 4, 7], 'C2', ['C3', 'G3', 'C4', 'E4']],
    [28, 4, 'D3', [0, 2, 3, 7], 'D2', ['D3', 'A3', 'D4']],
  ];
  for (const [t, dur, low, steps, root, notes] of chords) {
    // The run: up for half the chord's length, then from the top back down
    // to the second note, so that the next chord's first note follows on.
    const half = dur * 2; // sixteenths in half of it
    const step = (i) => midi(low) + 12 * Math.floor(i / 4) + steps[i % 4];
    for (let i = 0; i < half * 2; i++) {
      const k = i < half ? i : half * 2 - i;
      // A little louder toward the top of the run, where it thins.
      s.add(t + i / 4, 0.22, step(k), 'crystal', 0.16 + 0.06 * (k / half));
    }
    if (t >= ENTRY) s.chord(t, dur, notes, 'pad', 0.02, FIRST);
    s.chord(t, dur, notes, 'pad', 0.03, TUNE);
    s.chord(t, dur, notes, 'pad', 0.045, FULL);
    s.chord(t, dur, notes, 'pad', 0.025, LAST);
    s.add(t, dur * 0.98, root, 'bass', 0.2, WITH_CHORDS);
  }

  // The ruin motif. The first time round the harp has only half the loop
  // to itself: the tune comes in quietly at its third phrase, which is the
  // motif again. Then all of it on a soft voice, then sung out with a
  // second voice under it, then an octave down as it goes.
  PHRASES.forEach((phrase, i) => {
    if (i * 8 >= ENTRY) s.line(i * 8, phrase, 'soft', 0.15, { passes: FIRST });
    s.line(i * 8, phrase, 'soft', 0.2, { passes: TUNE });
    s.line(i * 8, phrase, 'lead', 0.085, { passes: FULL });
    s.line(i * 8, phrase, 'soft', 0.17, { passes: FULL, shift: -12 });
    s.line(i * 8, PHRASES_BELOW[i], 'soft', 0.1, { passes: FULL });
    s.line(i * 8, phrase, 'soft', 0.17, { passes: LAST, shift: -12 });
  });

  return { bpm: 75, length: LENGTH, cycle: 4, echo: 0.75, events: s.sorted() };
}

function endingTheme() {
  const s = new Score();
  const LENGTH = 32;
  const DARK = [0], TURN = [1], FULL = [2], LAST = [3];
  const LIGHT = [1, 2, 3];

  // The open fifth, as on the overworld. The wind is only there in the dark.
  s.add(0, LENGTH, 'D1', 'sub', 0.1);
  s.add(0, LENGTH, 'D2', 'drone', 0.06);
  s.add(0, LENGTH, 'A2', 'drone', 0.04);
  s.add(0, LENGTH, 'D4', 'wind', 0.05, DARK);

  // In the dark: the tune as the overworld first plays it, low and alone.
  // A bell answers its last note, on the A the major tune will start from.
  PHRASES.forEach((phrase, i) => s.line(i * 8, phrase, 'soft', 0.2, { passes: DARK, shift: -12 }));
  s.add(28, 4, 'A5', 'bell', 0.05, DARK);

  // The light: D | G, A | Bm, G | Asus, D.
  const chords = [
    [0, 8, 'D2', ['D3', 'A3', 'D4', 'F#4']],
    [8, 4, 'G2', ['G3', 'B3', 'D4']],
    [12, 4, 'A2', ['A2', 'E3', 'A3', 'C#4']],
    [16, 4, 'B1', ['B2', 'F#3', 'B3', 'D4']],
    [20, 4, 'G2', ['G2', 'D3', 'G3', 'B3']],
    [24, 4, 'A2', ['A2', 'E3', 'A3', 'D4']],
    [28, 4, 'D2', ['D3', 'A3', 'D4', 'F#4']],
  ];
  for (const [t, dur, root, notes] of chords) {
    s.chord(t, dur, notes, 'pad', 0.03, TURN);
    s.chord(t, dur, notes, 'pad', 0.045, FULL);
    s.chord(t, dur, notes, 'pad', 0.025, LAST);
    s.add(t, dur * 0.98, root, 'bass', 0.2, TURN);
    s.add(t, dur * 0.98, root, 'bass', 0.24, FULL);
    s.add(t, dur * 0.98, root, 'bass', 0.16, LAST);
    // The harp: the chord up and back in eighths, an octave above the pad.
    const run = notes.length > 3 ? [0, 1, 2, 3, 2, 1] : [0, 1, 2, 1];
    for (let k = 0; k < dur * 2; k++) {
      const note = midi(notes[run[k % run.length]]) + 12;
      s.add(t + k / 2, 0.45, note, 'crystal', 0.09, TURN);
      s.add(t + k / 2, 0.45, note, 'crystal', 0.13, FULL);
      s.add(t + k / 2, 0.45, note, 'crystal', 0.1, LAST);
    }
  }

  // The tune in the major: quietly as the light comes, then sung out with
  // the second voice under it and a bell on the first note of each phrase,
  // then low again as it goes.
  DAWN.forEach((phrase, i) => {
    s.line(i * 8, phrase, 'soft', 0.2, { passes: TURN });
    s.line(i * 8, phrase, 'lead', 0.085, { passes: FULL });
    s.line(i * 8, phrase, 'soft', 0.17, { passes: FULL, shift: -12 });
    s.line(i * 8, DAWN_BELOW[i], 'soft', 0.1, { passes: FULL });
    s.add(i * 8, 3, midi(phrase[0][0]) + 12, 'bell', 0.05, FULL);
    s.line(i * 8, phrase, 'soft', 0.17, { passes: LAST, shift: -12 });
  });
  s.add(0, 1, 'D1', 'boom', 0.3, FULL);

  return { bpm: 60, length: LENGTH, cycle: 4, echo: 0.75, events: s.sorted() };
}

function burningTheme() {
  const s = new Score();
  const LENGTH = 32;
  const FIRST = [0], SECOND = [1];

  // Always there: the open fifth, more wind than the overworld has, and
  // nothing in the middle.
  s.add(0, LENGTH, 'D1', 'sub', 0.11);
  s.add(0, LENGTH, 'D2', 'drone', 0.06);
  s.add(0, LENGTH, 'A2', 'drone', 0.035);
  s.add(0, LENGTH, 'D4', 'wind', 0.085);
  // A boom that tolls, and the bell's sigh after each: the motif's F to E.
  for (const t of [0, 16]) {
    s.add(t, 1, 'D1', 'boom', 0.3);
    s.add(t + 9, 2, 'F5', 'bell', 0.045);
    s.add(t + 11, 4, 'E5', 'bell', 0.04);
  }

  // The tune at half speed, an octave down. First the motif, and an answer
  // that stops a half step short of home.
  s.line(0, RUIN, 'soft', 0.22, { passes: FIRST, scale: 2, shift: -12 });
  s.line(16, [['G4', 3], ['E4', 1], ['D4', 2], ['C#4', 2]], 'soft', 0.2, { passes: FIRST, scale: 2, shift: -12 });
  // Then from a step higher, and down to D over the wrong chord.
  s.line(0, PHRASES[1], 'soft', 0.22, { passes: SECOND, scale: 2, shift: -12 });
  s.line(16, RUIN, 'soft', 0.2, { passes: SECOND, scale: 2, shift: -12 });
  s.line(16, RUIN, 'bell', 0.03, { passes: SECOND, scale: 2, shift: 12 });

  // What little harmony there is: bare fifths, a third only where it hurts.
  const first = [
    [0, 16, 'D2', ['D3', 'A3']],
    [16, 8, 'G2', ['G3', 'Bb3', 'D4']],
    [24, 8, 'A1', ['A2', 'E3', 'C#4']],
  ];
  const second = [
    [0, 8, 'Bb1', ['Bb2', 'F3']],
    [8, 8, 'D2', ['D3', 'A3', 'F4']],
    [16, 8, 'G2', ['G3', 'Bb3', 'D4']],
    [24, 8, 'Bb1', ['Bb2', 'F3', 'A3', 'D4']],
  ];
  for (const [chords, passes] of [[first, FIRST], [second, SECOND]]) {
    for (const [t, dur, root, notes] of chords) {
      s.chord(t, dur, notes, 'pad', 0.028, passes);
      s.add(t, dur * 0.98, root, 'bass', 0.17, passes);
    }
  }

  return { bpm: 44, length: LENGTH, cycle: 2, echo: 0.75, events: s.sorted() };
}

function burningAreaTheme() {
  const s = new Score();
  const LENGTH = 64; // 16 bars
  const SECOND = [1];

  // The ruin motif in two beats: the ostinato.
  const CELL = RUIN.map(([note, beats]) => [note, beats / 4]);
  // Four bars on each step up, then the last four split: F, and A to turn it round.
  // Each entry: the bar it starts, how many bars, semitones above D, the pad's chord.
  const steps = [
    [0, 4, 0, ['D3', 'A3', 'F4']],
    [4, 4, 1, ['Eb3', 'Bb3', 'Gb4']],
    [8, 4, 2, ['E3', 'B3', 'G4']],
    [12, 2, 3, ['F3', 'C4', 'Ab4']],
    [14, 2, 7, ['A2', 'E3', 'C#4']],
  ];
  for (const [from, count, up, pad] of steps) {
    const stage = Math.min(3, Math.floor(from / 4)); // how much has come in by now
    for (let bar = from; bar < from + count; bar++) {
      const t = bar * 4;
      // Pedal bass in eighths, with the octave on the off-beats of the last two.
      [0, 0, 0, 0, 0, 0, 12, 12].forEach((oct, i) => s.add(t + i / 2, 0.4, midi('D2') + up + oct, 'bass', i % 2 ? 0.2 : 0.27));
      // The ostinato, twice a bar, louder at each stage.
      for (const half of [0, 2]) s.line(t + half, CELL, 'pluck', 0.07 + 0.02 * stage, { shift: up, gate: 0.8 });
      s.chord(t, 4, pad, 'pad', 0.02 + 0.006 * stage);
      // Drums: a kick on every beat from the start, then the rest.
      for (let beat = 0; beat < 4; beat++) s.add(t + beat, 0.5, 'D1', 'kick', beat % 2 ? 0.38 : 0.5);
      if (stage >= 1) {
        s.add(t + 1, 0.5, 'D3', 'snare', 0.13);
        s.add(t + 3, 0.5, 'D3', 'snare', 0.15);
        for (let i = 0; i < 8; i++) s.add(t + i / 2, 0.1, 'D6', 'hat', i % 2 ? 0.03 : 0.05);
      }
      if (stage >= 2) for (let i = 0; i < 8; i++) s.add(t + i / 2 + 0.25, 0.08, 'D6', 'hat', 0.022); // sixteenths
    }
  }
  s.add(0, 1, 'D1', 'boom', 0.4);

  // Over the third and fourth steps, the motif at its own length, sung out.
  // On E: the motif, then its second phrase. On F: the motif once more. On
  // A: a fall that stops on E, a step above where it has to go.
  const over = [
    [32, RUIN, 2],
    [40, PHRASES[1], 2],
    [48, RUIN, 3],
    [56, [['A4', 3], ['G4', 1], ['F4', 2], ['E4', 2]], 0],
  ];
  for (const [t, notes, up] of over) {
    s.line(t, notes, 'lead', 0.12, { shift: up + 12, gate: 0.9 });
    s.line(t, notes, 'soft', 0.16, { shift: up });
    // Second time round, a tremolo on it an octave higher again, swelling.
    let at = t;
    for (const [note, beats] of notes) {
      for (let k = 0; k < beats * 4; k++) s.add(at + k / 4, 0.2, midi(note) + up + 24, 'pluck', 0.03 + 0.05 * ((at + k / 4 - 32) / 32), SECOND);
      at += beats;
    }
  }
  // The roll into the repeat, over the A.
  for (let k = 0; k < 16; k++) s.add(60 + k / 4, 0.2, 'D3', 'snare', 0.04 + 0.011 * k);

  return { bpm: 138, length: LENGTH, cycle: 2, echo: 0.5, events: s.sorted() };
}

function walterTheme() {
  const s = new Score();
  const BAR = 4, SECTION = 32, LENGTH = SECTION * 4;
  const SECOND = [1];
  const RIFF = 0, LEAD = SECTION, BREAK = SECTION * 2, CLIMB = SECTION * 3;
  // The drums for a bar of straight rock: kick on one and the and of two,
  // snare on two and four, hats in eighths. `half`: half time.
  const drums = (t, { half = false, hats = 0.04 } = {}) => {
    if (half) {
      s.add(t, 0.5, 'D1', 'kick', 0.55);
      s.add(t + 2, 0.5, 'D3', 'snare', 0.2);
      for (let i = 0; i < 4; i++) s.add(t + i, 0.1, 'D6', 'hat', hats);
      return;
    }
    for (const k of [0, 1.5, 2.5]) s.add(t + k, 0.5, 'D1', 'kick', 0.5);
    for (const k of [1, 3]) s.add(t + k, 0.5, 'D3', 'snare', 0.18);
    for (let i = 0; i < 8; i++) s.add(t + i / 2, 0.1, 'D6', 'hat', i % 2 ? hats * 0.6 : hats);
  };
  // Palm-muted eighths on a root, for `beats`.
  const chug = (t, root, beats, vel = 0.07) => {
    for (let i = 0; i < beats * 2; i++) s.add(t + i / 2, 0.18, root, 'chug', vel);
  };

  // The riff: the motif in a bar, on power chords. Three bars of it, then
  // a bar chugging on D with a fill.
  const MOTIF_BAR = RUIN.map(([note, beats]) => [note, beats / 2]); // 1.5 + 0.5 + 1 + 1
  for (let bar = 0; bar < 8; bar++) {
    const t = RIFF + bar * BAR;
    drums(t);
    if (bar % 4 === 3) {
      chug(t, 'D2', 3);
      for (let k = 0; k < 4; k++) s.add(t + 3 + k / 4, 0.2, 'D3', 'snare', 0.05 + 0.03 * k);
    } else {
      s.line(t, MOTIF_BAR, 'gtr', 0.08, { shift: -24, gate: 0.85 });
      s.line(t, MOTIF_BAR, 'bass', 0.24, { shift: -24, gate: 0.85 });
    }
  }
  s.add(RIFF, 1, 'D1', 'boom', 0.4);

  // The lead: the whole tune over chugged roots, on the overworld's chords.
  const roots = [[0, 8, 'D2'], [8, 4, 'G2'], [12, 4, 'A2'], [16, 8, 'Bb1'], [24, 4, 'C2'], [28, 4, 'D2']];
  for (const [t, beats, root] of roots) {
    chug(LEAD + t, root, beats);
    s.add(LEAD + t, beats * 0.95, root, 'bass', 0.22);
  }
  for (let bar = 0; bar < 8; bar++) drums(LEAD + bar * BAR);
  PHRASES.forEach((phrase, i) => {
    s.line(LEAD + i * 8, phrase, 'lead', 0.12, { gate: 0.92 });
    s.line(LEAD + i * 8, phrase, 'lead', 0.06, { shift: 12, gate: 0.6 });
    s.line(LEAD + i * 8, PHRASES_BELOW[i], 'lead', 0.08, { passes: SECOND, gate: 0.92 });
  });

  // The breakdown, in half time: the motif's notes as long chords, two bars
  // each, the bell sighing over them, and a tremolo the second time round.
  const LONG = [['A1', 8], ['F1', 8], ['E1', 8], ['D1', 8]];
  let at = BREAK;
  for (const [note, beats] of LONG) {
    s.add(at, beats * 0.97, midi(note) + 12, 'gtr', 0.075);
    s.add(at, beats * 0.97, note, 'bass', 0.24);
    s.add(at, 1, 'D1', 'boom', 0.3);
    for (let k = 0; k < beats * 4; k++) s.add(at + k / 4, 0.2, midi(note) + 36, 'pluck', 0.02 + 0.04 * (k / (beats * 4)), SECOND);
    at += beats;
  }
  for (let bar = 0; bar < 8; bar++) drums(BREAK + bar * BAR, { half: true, hats: 0.03 });
  for (const t of [BREAK + 4, BREAK + 20]) {
    s.add(t, 2, 'F5', 'bell', 0.05);
    s.add(t + 2, 4, 'E5', 'bell', 0.045);
  }

  // The climb: a gallop (an eighth and two sixteenths), two bars on each
  // step up, and the motif's fall on top each time; then A, and a roll.
  const STEPS = [['D2', 0], ['Eb2', 1], ['E2', 2], ['F2', 3]];
  for (const [i, [root, up]] of STEPS.entries()) {
    for (let bar = 0; bar < 2; bar++) {
      const t = CLIMB + (i * 2 + bar) * BAR;
      drums(t, { hats: 0.05 });
      for (let beat = 0; beat < 4; beat++) {
        for (const [k, len] of [[0, 0.45], [0.5, 0.2], [0.75, 0.2]]) s.add(t + beat + k, len, root, 'chug', 0.075);
        s.add(t + beat, 0.45, root, 'bass', 0.22);
      }
    }
    s.line(CLIMB + i * 8, RUIN, 'lead', 0.11, { shift: up, gate: 0.9 });
  }
  // The last two bars on A, and the roll into the riff again. (Over the
  // fourth step: the chords, and the riff's A, want D.)
  for (let k = 0; k < 16; k++) s.add(CLIMB + 28 + k / 4, 0.2, 'D3', 'snare', 0.04 + 0.012 * k);
  s.add(CLIMB + 28, 3.8, 'A2', 'gtr', 0.08);

  return { bpm: 168, length: LENGTH, cycle: 2, echo: 0.5, events: s.sorted() };
}

// Cisguard: the Scapers' facility. Cold, mechanical, digital. The ruin motif
// becomes a 16th-note arpeggio on a thin pulse wave, one four-note cell per
// chord, each the motif's shape on its own chord. It is accented three,
// three, two, so it never quite lines up with the bar. Later the machine
// sings the tune back with all its rhythm flattened out: four even beats a
// phrase, no long note and no short one. Nothing warm: a square bass in
// steady eighths, a pedal low down, and a few blips of data. Each four bars
// ends in a glitch, the last beat stuttering on one note.
function cisguardTheme() {
  const s = new Score();
  const LENGTH = 64; // 16 bars
  const FIRST = [0], SECOND = [1];

  // [root, the motif's four-note cell on that chord, pad]
  const DM = ['D2', ['A5', 'F5', 'E5', 'D5'], ['D4', 'A4', 'E5']];
  const BB = ['Bb1', ['F5', 'D5', 'C5', 'Bb4'], ['Bb3', 'F4', 'A4', 'D5']];
  const GM = ['G1', ['D5', 'Bb4', 'A4', 'G4'], ['G3', 'D4', 'Bb4']];
  const AA = ['A1', ['E5', 'D5', 'B4', 'A4'], ['A3', 'E4', 'B4']];   // no third: cold
  const CC = ['C2', ['G5', 'E5', 'D5', 'C5'], ['C4', 'G4', 'D5']];
  const bars = [DM, DM, BB, BB, GM, GM, AA, AA, DM, CC, BB, AA, DM, CC, BB, AA];
  const B_HALF = 8;

  s.add(0, LENGTH, 'D1', 'sub', 0.09);

  // Deterministic "random" for the data blips.
  let seed = 4471;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const DATA = ['D6', 'A6', 'E6', 'F6', 'D7', 'A5'];

  bars.forEach(([root, cell, pad], bar) => {
    const t = bar * 4, r = midi(root), b = bar >= B_HALF;
    const glitch = bar % 4 === 3; // the last beat of every four bars stutters

    // Bass: steady eighths, root and root and root and the octave. Staccato.
    for (let i = 0; i < 8; i++) {
      if (glitch && i >= 6) continue;
      s.add(t + i / 2, 0.22, r + (i % 4 === 3 ? 12 : 0), 'sqbass', i % 2 ? 0.1 : 0.14);
    }

    // The arpeggio: the cell round and round in 16ths, accented 3+3+2.
    for (let i = 0; i < 16; i++) {
      if (glitch && i >= 12) continue;
      const accent = [0, 3, 6, 8, 11, 14].includes(i);
      s.add(t + i / 4, 0.16, cell[i % 4], 'pulse', (accent ? 0.075 : 0.04) * (b ? 1.15 : 1));
    }
    if (glitch) {
      // The stutter: one note retriggered in 32nds, getting quieter, then a drop.
      for (let k = 0; k < 6; k++) s.add(t + 3 + k / 8, 0.06, cell[0], 'pulse', 0.08 - k * 0.01);
      s.add(t + 3.75, 0.2, cell[3], 'crush', 0.05);
      s.add(t + 3, 1, 'D6', 'glitch', 0.06);
    }

    // A cold pad in the second half only, quiet.
    if (b) s.chord(t, 4, pad, 'glass', 0.022);

    // Drums. First half: a kick on one and three, ticks. Second half: four
    // on the floor and an electric snare on two and four.
    s.add(t, 0.5, 'D1', 'kick', 0.42);
    s.add(t + 2, 0.5, 'D1', 'kick', b ? 0.42 : 0.34);
    if (b) {
      s.add(t + 1, 0.5, 'D1', 'kick', 0.36);
      if (!glitch) s.add(t + 3, 0.5, 'D1', 'kick', 0.36);
      s.add(t + 1, 0.5, 'D3', 'zap', 0.1);
      if (!glitch) s.add(t + 3, 0.5, 'D3', 'zap', 0.11);
    }
    for (let i = 0; i < 16; i++) s.add(t + i / 4, 0.05, 'D6', 'tick', i % 4 === 2 ? 0.035 : 0.012);

    // Data: two or three blips a bar on the off sixteenths, high up.
    for (let i = 1; i < 16; i += 2) if (rand() < 0.2) s.add(t + i / 4, 0.05, DATA[Math.floor(rand() * DATA.length)], 'blip', 0.04);
  });

  // The tune. First time round, in the first half, only the arpeggio
  // carries it; the second half has the motif flattened, four even beats.
  // Second time round, the whole tune at its own length over the first half
  // on the crushed lead, and the flattened version doubled an octave up.
  const FLAT = [
    [['A4', 1], ['F4', 1], ['E4', 1], ['D4', 1]],
    [['G4', 1], ['E4', 1], ['D4', 1], ['C4', 1]],
    [['F4', 1], ['D4', 1], ['C4', 1], ['Bb3', 1]],
    [['E4', 1], ['D4', 1], ['B3', 1], ['A3', 1]],
  ];
  for (let half = 0; half < 2; half++) {
    FLAT.forEach((phrase, i) => {
      const t = 32 + half * 16 + i * 4;
      s.line(t, phrase, 'crush', 0.1, { gate: 0.8, shift: 12 });
      s.line(t, phrase, 'blip', 0.035, { gate: 0.5, shift: 24, passes: SECOND });
    });
  }
  PHRASES.forEach((phrase, i) => s.line(i * 8, phrase, 'crush', 0.09, { passes: SECOND, shift: 12 }));

  // Thin voices: brought up to sit as loud as the other area themes.
  for (const e of s.events) e.vel *= 1.6;
  return { bpm: 108, length: LENGTH, cycle: 2, echo: 0.375, events: s.sorted() };
}

// Soltaris's map: the shell round the sun, black and empty, and the party
// small on it. Slow, and it does not settle: a heartbeat and a ping in the
// dark, glass chords that drift between D minor and things that are not
// quite D minor, and the void motif, a fragment at a time. A long loop
// that plays differently on each of three passes, so that it does not wear
// out on a long walk.
function soltarisTheme() {
  const s = new Score();
  const LENGTH = 64; // 16 bars
  const FIRST = [0], SECOND = [1], THIRD = [2];

  // Always there: a low D, and very little wind (there is no air).
  s.add(0, LENGTH, 'D1', 'sub', 0.1);
  s.add(0, LENGTH, 'D2', 'drone', 0.045);
  s.add(0, LENGTH, 'D5', 'wind', 0.02);

  // Two bars a chord, cold, on sines: D minor with its ninth; B flat with
  // the E above it (lydian, too bright); D again; D under a diminished G#
  // (the tritone, the answer's last note); B flat; C with its ninth; G
  // minor with the sixth; A with a fourth for its third, that wants D and
  // gets it at the top of the loop.
  const chords = [
    [0, 'D2', ['D3', 'A3', 'E4', 'F4']],
    [8, 'Bb1', ['Bb2', 'F3', 'A3', 'E4']],
    [16, 'D2', ['D3', 'A3', 'E4', 'F4']],
    [24, 'D2', ['G#3', 'B3', 'D4', 'F4']],
    [32, 'Bb1', ['Bb2', 'F3', 'A3', 'D4']],
    [40, 'C2', ['C3', 'G3', 'D4', 'E4']],
    [48, 'G1', ['G2', 'D3', 'E3', 'Bb3']],
    [56, 'A1', ['A2', 'E3', 'A3', 'D4']],
  ];
  for (const [t, root, notes] of chords) {
    s.chord(t, 8, notes, 'glass', 0.026);
    s.add(t, 7.9, root, 'bass', 0.1, [1, 2]);
  }

  // The heartbeat: two soft thumps every bar, not on the first pass's
  // opening bars, so the loop comes in from nothing.
  for (let bar = 0; bar < 16; bar++) {
    const passes = bar < 4 ? [1, 2] : null;
    s.add(bar * 4, 0.3, 'D1', 'kick', 0.16, passes);
    s.add(bar * 4 + 0.5, 0.3, 'D1', 'kick', 0.1, passes);
  }
  // A ping every two bars, high up, with the echo carrying it off. On the
  // third pass it pings back, a fifth down.
  for (let t = 2; t < LENGTH; t += 8) {
    s.add(t, 0.1, 'D6', 'blip', 0.05);
    s.add(t + 1.5, 0.1, 'A5', 'blip', 0.025, THIRD);
  }
  s.add(30, 1, 'D6', 'glitch', 0.025); // something in the dark, once a loop
  s.add(0, 1, 'D1', 'boom', 0.24);

  // The tune. First: the void motif alone on a bell, at half speed, and
  // its answer, a long way after.
  s.line(16, VOID, 'bell', 0.07, { passes: FIRST, scale: 2 });
  s.line(48, VOID_ANSWER, 'bell', 0.06, { passes: FIRST, scale: 2, shift: 12 });
  // Second: sung, low and slow over the chords, motif then answer, then the
  // motif again a step down, which does not belong to any of them.
  s.line(0, VOID, 'soft', 0.17, { passes: SECOND, scale: 2 });
  s.line(16, VOID_ANSWER, 'soft', 0.15, { passes: SECOND, scale: 2 });
  s.line(32, VOID, 'soft', 0.17, { passes: SECOND, scale: 2, shift: -2 });
  s.line(48, VOID_ANSWER, 'soft', 0.13, { passes: SECOND, scale: 2 });
  s.line(48, VOID_ANSWER, 'bell', 0.035, { passes: SECOND, scale: 2, shift: 12 });
  // Third: almost nothing. A falling fragment, the motif's first leap, here
  // and there, and the answer's last note held over the A at the end.
  for (const t of [8, 24, 40]) s.line(t, [['A5', 3], ['F4', 5]], 'bell', 0.05, { passes: THIRD });
  s.add(56, 8, 'G#4', 'soft', 0.1, THIRD);

  return { bpm: 56, length: LENGTH, cycle: 3, echo: 1.5, events: s.sorted() };
}

// A fight on Soltaris. Cold and driving: the void motif's leaps as an
// octave-jumping bass in eighths, that goes to the tritone at the end of
// every bar, over a kick, an electric snare and ticking sixteenths. In the
// first half the motif is the hook, at its own speed, on the crushed lead,
// answered by its answer; in the second it plays at full length over the
// same bass, and the second time round a pulse runs the chords in
// sixteenths under it.
function soltarisAreaTheme() {
  const s = new Score();
  const LENGTH = 64; // 16 bars
  const SECOND = [1];

  const bars = ['D2', 'D2', 'Bb1', 'Bb1', 'D2', 'D2', 'G#1', 'A1', 'D2', 'D2', 'C2', 'C2', 'Bb1', 'Bb1', 'A1', 'A1'];
  const PADS = {
    D2: ['D3', 'A3', 'E4'], Bb1: ['Bb2', 'F3', 'E4'], 'G#1': ['G#2', 'D3', 'B3'],
    A1: ['A2', 'E3', 'D4'], C2: ['C3', 'G3', 'D4'],
  };
  bars.forEach((root, bar) => {
    const t = bar * 4, r = midi(root);
    // Root, octave, root, fifth, octave, root, the tritone, octave.
    [0, 12, 0, 7, 12, 0, 6, 12].forEach((up, i) => s.add(t + i / 2, 0.38, r + up, 'sqbass', i % 4 === 0 ? 0.19 : 0.13));
    s.chord(t, 4, PADS[root], 'glass', 0.02);

    for (const k of [0, 1.75, 2.5]) s.add(t + k, 0.4, 'D1', 'kick', k === 0 ? 0.5 : 0.38);
    s.add(t + 1, 0.5, 'D3', 'zap', 0.09);
    s.add(t + 3, 0.5, 'D3', 'zap', 0.1);
    for (let i = 0; i < 16; i++) s.add(t + i / 4, 0.05, 'D6', 'tick', i % 4 === 2 ? 0.04 : 0.016);

    // Second time round: the chord in sixteenths on a pulse.
    const cell = [...PADS[root], midi(PADS[root][0]) + 12];
    for (let i = 0; i < 16; i++) s.add(t + i / 4, 0.16, cell[i % 4], 'pulse', i % 4 === 0 ? 0.05 : 0.03, SECOND);
  });
  s.add(31, 1, 'D6', 'glitch', 0.06);
  s.add(63, 1, 'D6', 'glitch', 0.06);

  // First half: the motif, the answer, the motif from B flat's F, the
  // answer from the A down to D at last.
  s.line(0, VOID, 'crush', 0.13, { gate: 0.85, shift: 12 });
  s.line(8, VOID_ANSWER, 'crush', 0.12, { gate: 0.85, shift: 12 });
  s.line(16, VOID, 'crush', 0.13, { gate: 0.85, shift: 12 });
  s.line(24, [['G#4', 3], ['D4', 1], ['A4', 2], ['D4', 2]], 'crush', 0.12, { gate: 0.85, shift: 12 });
  s.line(0, VOID, 'blip', 0.03, { gate: 0.5, shift: 24, passes: SECOND });
  // Second half: the motif at full length, sung, with a bell over it.
  s.line(32, VOID, 'soft', 0.22, { scale: 2 });
  s.line(48, VOID_ANSWER, 'soft', 0.2, { scale: 2 });
  s.line(32, VOID, 'bell', 0.04, { scale: 2, shift: 12, passes: SECOND });
  s.line(48, VOID_ANSWER, 'bell', 0.035, { scale: 2, shift: 12, passes: SECOND });

  return { bpm: 126, length: LENGTH, cycle: 2, echo: 0.75, events: s.sorted() };
}

// Genesis: the map's theme with no room left in it. Everything in it is from
// there (the void motif, its answer, the drifting chords, the heartbeat,
// the ping), at three times the speed. The answer's G#, which the map leaves
// hanging, is what the whole thing leans on, and the loop only gets off it
// by starting again. Doug's brief (2026-12-21): a tense, high tempo version
// of the motif on the map. How is invented.
function genesisTheme() {
  const s = new Score();
  const BAR = 4, SECTION = 32, LENGTH = SECTION * 4;
  const SECOND = [1];
  const GRIP = 0, HOOK = SECTION, TREMOR = SECTION * 2, CLIMB = SECTION * 3;
  const CELL = VOID.map(([note, beats]) => [note, beats / 4]); // the motif in two beats
  const drums = (t, ticks = 0.03) => {
    for (let beat = 0; beat < 4; beat++) s.add(t + beat, 0.4, 'D1', 'kick', beat % 2 ? 0.36 : 0.48);
    s.add(t + 1, 0.4, 'D3', 'zap', 0.08);
    s.add(t + 3, 0.4, 'D3', 'zap', 0.1);
    for (let i = 0; i < 8; i++) s.add(t + i / 2, 0.05, 'D6', 'tick', i % 2 ? ticks : ticks * 0.5);
  };
  // A bar of eighths on a root, going to the tritone over it and back.
  const bass = (t, root) => {
    [0, 0, 12, 0, 0, 12, 6, 6].forEach((up, i) => s.add(t + i / 2, 0.36, midi(root) + up, 'sqbass', i % 4 === 0 ? 0.19 : 0.14));
  };
  const roll = (t, beats, root) => {
    for (let k = 0; k < beats * 4; k++) s.add(t + k / 4, 0.15, root, 'snare', 0.04 + 0.12 * (k / (beats * 4)));
  };

  // The grip.
  s.add(GRIP, 1, 'D1', 'boom', 0.4);
  for (let bar = 0; bar < 8; bar++) {
    const t = GRIP + bar * BAR;
    drums(t, bar < 4 ? 0.02 : 0.035);
    bass(t, bar % 4 === 3 ? 'G#1' : 'D2');
    for (const half of [0, 2]) s.line(t + half, CELL, 'pulse', 0.07, { gate: 0.7, shift: 12 });
    if (bar >= 4) s.chord(t, 4, bar === 7 ? ['G#3', 'B3', 'D4'] : ['D3', 'A3', 'E4'], 'glass', 0.022);
  }
  s.add(GRIP + 15, 1, 'D6', 'glitch', 0.05);
  s.line(GRIP + 16, VOID_ANSWER, 'bell', 0.05, { scale: 2, shift: 12, passes: SECOND });

  // The hook, over the map's eight chords.
  const chords = [
    ['D2', ['D3', 'A3', 'E4']], ['Bb1', ['Bb2', 'F3', 'E4']], ['D2', ['D3', 'A3', 'F4']], ['G#1', ['G#3', 'B3', 'D4']],
    ['Bb1', ['Bb2', 'F3', 'D4']], ['C2', ['C3', 'G3', 'E4']], ['G1', ['G2', 'D3', 'Bb3']], ['A1', ['A2', 'E3', 'D4']],
  ];
  chords.forEach(([root, notes], bar) => {
    const t = HOOK + bar * BAR;
    drums(t, 0.035);
    bass(t, root);
    s.chord(t, 4, notes, 'glass', 0.022);
    // The second time round, the chord in sixteenths under it.
    for (let i = 0; i < 16; i++) s.add(t + i / 4, 0.13, midi(notes[i % 3]) + 12, 'pulse', i % 4 === 0 ? 0.045 : 0.026, SECOND);
  });
  for (const t of [HOOK, HOOK + 16]) {
    s.line(t, VOID, 'crush', 0.14, { gate: 0.88, shift: 12 });
    s.line(t + 8, VOID_ANSWER, 'crush', 0.13, { gate: 0.88, shift: 12 });
  }

  // The tremor.
  s.add(TREMOR, 1, 'D1', 'boom', 0.35);
  for (let bar = 0; bar < 8; bar++) {
    const t = TREMOR + bar * BAR, root = bar < 4 ? 'D2' : bar < 6 ? 'Bb1' : 'G#1';
    for (const beat of [0, 2]) { s.add(t + beat, 0.3, 'D1', 'kick', 0.42); s.add(t + beat + 0.5, 0.3, 'D1', 'kick', 0.26); }
    s.add(t, 3.9, root, 'bass', 0.2);
    s.add(t + 1, 0.1, 'D6', 'blip', 0.05);
    for (let k = 0; k < 16; k++) s.add(t + k / 4, 0.18, k % 2 ? 'D4' : bar < 6 ? 'Eb4' : 'G#4', 'pluck', 0.012 + 0.04 * ((bar * 16 + k) / 128));
  }
  s.line(TREMOR, VOID, 'soft', 0.22, { scale: 2, shift: 12 });
  s.line(TREMOR + 16, VOID_ANSWER, 'soft', 0.22, { scale: 2, shift: 12 });
  s.line(TREMOR, VOID, 'bell', 0.045, { scale: 2, shift: 12, passes: SECOND });
  roll(TREMOR + 28, 4, 'D3');

  // The climb.
  for (const [i, root] of ['D2', 'Eb2', 'E2', 'F2'].entries()) {
    for (let bar = 0; bar < 2; bar++) {
      const t = CLIMB + (i * 2 + bar) * BAR, last = i === 3 && bar === 1;
      drums(t, 0.045);
      bass(t, last ? 'G#1' : root);
      for (const half of [0, 2]) s.line(t + half, CELL, 'pulse', 0.06 + 0.008 * i, { gate: 0.7, shift: 12 + i });
    }
    if (i < 3) s.line(CLIMB + i * 8, VOID, 'crush', 0.12, { gate: 0.88, shift: 12 + i });
  }
  s.add(CLIMB + 24, 7.8, 'G#4', 'crush', 0.1); // held, over the F and then over itself
  roll(CLIMB + 28, 4, 'D3');
  s.add(CLIMB + 31, 1, 'D6', 'glitch', 0.06);

  return { bpm: 172, length: LENGTH, cycle: 2, echo: 0.75, events: s.sorted() };
}

export const THEMES = { genesis: genesisTheme, soltaris: soltarisTheme, soltarisArea: soltarisAreaTheme, cisguard: cisguardTheme, walter: walterTheme, burning: burningTheme, burningArea: burningAreaTheme, overworld: overworldTheme, area: areaTheme, molunis: molunisTheme, molunisArea: molunisAreaTheme, title: titleTheme, ending: endingTheme };

// ---- instruments ---------------------------------------------------------
// Each takes (ctx, bus, time, seconds, frequency, level). `bus.dry` goes
// straight out; `bus.wet` goes out and into the echo as well.

// Rise to `peak` over `attack`, hold to the end of the note, fall over `release`.
function envelope(param, t, dur, peak, attack, release) {
  const hold = Math.max(t + attack, t + dur);
  param.setValueAtTime(0, t);
  param.linearRampToValueAtTime(peak, t + attack);
  param.setValueAtTime(peak, hold);
  param.linearRampToValueAtTime(0, hold + release);
  return hold + release;
}

function osc(ctx, type, f, t, end, detune = 0) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.value = f;
  o.detune.value = detune;
  o.start(t);
  o.stop(end + 0.05);
  return o;
}

function lowpass(ctx, cutoff, q = 0.7) {
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = cutoff;
  f.Q.value = q;
  return f;
}

const noiseBuffers = new WeakMap();
function noise(ctx, t, end) {
  let buffer = noiseBuffers.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 22222;
    for (let i = 0; i < data.length; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      data[i] = seed / 2147483648 - 1;
    }
    noiseBuffers.set(ctx, buffer);
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  src.start(t);
  src.stop(end + 0.05);
  return src;
}

// Two detuned saws behind a low-pass filter: the basis of the pad and drone.
function saws(ctx, out, t, dur, f, level, cutoff, attack, release) {
  const g = ctx.createGain();
  const end = envelope(g.gain, t, dur, level, attack, release);
  const filter = lowpass(ctx, cutoff);
  osc(ctx, 'sawtooth', f, t, end, -8).connect(filter);
  osc(ctx, 'sawtooth', f, t, end, 8).connect(filter);
  filter.connect(g).connect(out);
}

// A pitched thump: a sine falling from `from` to `to` Hz.
function thump(ctx, out, t, level, from, to, length) {
  const o = osc(ctx, 'sine', from, t, t + length);
  o.frequency.exponentialRampToValueAtTime(to, t + length * 0.6);
  const g = ctx.createGain();
  g.gain.setValueAtTime(level, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + length);
  o.connect(g).connect(out);
}

function burst(ctx, out, t, level, type, cutoff, length) {
  const src = noise(ctx, t, t + length);
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = cutoff;
  const g = ctx.createGain();
  g.gain.setValueAtTime(level, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + length);
  src.connect(filter).connect(g).connect(out);
}

// Distortion for the guitar: a soft clip, hard enough to growl.
let driveCurve = null;
function drive() {
  if (!driveCurve) {
    driveCurve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
      const x = (i / 1023) * 2 - 1;
      driveCurve[i] = Math.tanh(x * 6);
    }
  }
  return driveCurve;
}

// A power chord: the root, its fifth and the octave, each a pair of
// detuned saws, all through the distortion. `cutoff` closes it down for a
// palm-muted chug.
function powerChord(ctx, bus, t, dur, f, level, cutoff, release) {
  const g = ctx.createGain();
  const end = envelope(g.gain, t, dur, level, 0.004, release);
  const pre = ctx.createGain();
  pre.gain.value = 0.5;
  const shaper = ctx.createWaveShaper();
  shaper.curve = drive();
  for (const ratio of [1, 1.4983, 2]) {
    osc(ctx, 'sawtooth', f * ratio, t, end, -7).connect(pre);
    osc(ctx, 'sawtooth', f * ratio, t, end, 7).connect(pre);
  }
  pre.connect(shaper).connect(lowpass(ctx, cutoff)).connect(g).connect(bus.dry);
}

// The pulse wave for Cisguard's arpeggio: an eighth of the cycle high.
const pulseWaves = new WeakMap();
function pulseWave(ctx) {
  let w = pulseWaves.get(ctx);
  if (!w) {
    const N = 32, duty = 0.125, re = new Float32Array(N), im = new Float32Array(N);
    for (let n = 1; n < N; n++) {
      re[n] = (2 / (n * Math.PI)) * Math.sin(2 * Math.PI * n * duty);
      im[n] = (2 / (n * Math.PI)) * (1 - Math.cos(2 * Math.PI * n * duty));
    }
    w = ctx.createPeriodicWave(re, im);
    pulseWaves.set(ctx, w);
  }
  return w;
}

// A staircase of five levels: what crushes Cisguard's lead.
let crushTable = null;
function crushCurve() {
  if (!crushTable) {
    crushTable = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) crushTable[i] = Math.round(((i / 1023) * 2 - 1) * 2) / 2;
  }
  return crushTable;
}

const VOICES = {
  // Walter's guitar: a power chord, let ring, and the same palm-muted.
  gtr(ctx, bus, t, dur, f, level) { powerChord(ctx, bus, t, dur, f, level, 2600, 0.12); },
  chug(ctx, bus, t, dur, f, level) { powerChord(ctx, bus, t, dur, f, level, 850, 0.03); },

  // Square wave with a late vibrato: the NES lead.
  lead(ctx, bus, t, dur, f, level) {
    const g = ctx.createGain();
    const end = envelope(g.gain, t, dur, level, 0.02, 0.12);
    const o = osc(ctx, 'square', f, t, end);
    const wobble = osc(ctx, 'sine', 5.2, t, end);
    const depth = ctx.createGain();
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(9, t + Math.min(dur, 0.6));
    wobble.connect(depth).connect(o.detune);
    o.connect(lowpass(ctx, 2400)).connect(g).connect(bus.wet);
  },

  // Triangle with a slow attack and a long tail.
  soft(ctx, bus, t, dur, f, level) {
    const g = ctx.createGain();
    const end = envelope(g.gain, t, dur, level, 0.09, 0.5);
    osc(ctx, 'triangle', f, t, end).connect(g);
    const under = ctx.createGain();
    under.gain.value = 0.35;
    osc(ctx, 'sine', f / 2, t, end).connect(under).connect(g);
    g.connect(bus.wet);
  },

  bass(ctx, bus, t, dur, f, level) {
    const g = ctx.createGain();
    const end = envelope(g.gain, t, dur, level, 0.008, 0.06);
    osc(ctx, 'triangle', f, t, end).connect(g).connect(bus.dry);
  },

  pad(ctx, bus, t, dur, f, level) { saws(ctx, bus.wet, t, dur, f, level, 900, Math.min(1.2, dur / 3), 1.4); },
  drone(ctx, bus, t, dur, f, level) { saws(ctx, bus.dry, t, dur, f, level, 260, 3, 3); },

  sub(ctx, bus, t, dur, f, level) {
    const g = ctx.createGain();
    const end = envelope(g.gain, t, dur, level, 3, 3);
    osc(ctx, 'sine', f * 2, t, end).connect(g).connect(bus.dry);
  },

  // A short bright note, for tremolo runs.
  pluck(ctx, bus, t, dur, f, level) {
    const g = ctx.createGain();
    const end = envelope(g.gain, t, dur, level, 0.004, 0.05);
    osc(ctx, 'sawtooth', f, t, end).connect(lowpass(ctx, 2000, 2)).connect(g).connect(bus.wet);
  },

  // Wind: noise through a band-pass filter that drifts up and down.
  wind(ctx, bus, t, dur, f, level) {
    const g = ctx.createGain();
    const end = envelope(g.gain, t, dur, level, 4, 4);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 520;
    filter.Q.value = 1.6;
    const drift = osc(ctx, 'sine', 0.11, t, end);
    const depth = ctx.createGain();
    depth.gain.value = 280;
    drift.connect(depth).connect(filter.frequency);
    noise(ctx, t, end).connect(filter).connect(g).connect(bus.wet);
  },

  kick(ctx, bus, t, dur, f, level) { thump(ctx, bus.dry, t, level, 130, 44, 0.24); },
  boom(ctx, bus, t, dur, f, level) {
    thump(ctx, bus.dry, t, level, 85, 34, 1.1);
    burst(ctx, bus.wet, t, level * 0.12, 'lowpass', 400, 0.5);
  },
  snare(ctx, bus, t, dur, f, level) {
    burst(ctx, bus.wet, t, level, 'bandpass', 1700, 0.17);
    thump(ctx, bus.dry, t, level * 0.8, 210, 150, 0.08);
  },
  hat(ctx, bus, t, dur, f, level) { burst(ctx, bus.dry, t, level, 'highpass', 7000, 0.045); },

  // ---- Molunis ----

  // Struck metal, pitched: a square and an inharmonic partial through a
  // band-pass, dying fast, with a scrape of noise on the strike.
  clank(ctx, bus, t, dur, f, level) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = Math.min(6000, f * 2);
    band.Q.value = 1.5;
    osc(ctx, 'square', f, t, t + 0.2).connect(band);
    osc(ctx, 'sine', f * 2.76, t, t + 0.2).connect(band);
    band.connect(g).connect(bus.wet);
    burst(ctx, bus.dry, t, level * 0.5, 'bandpass', 3200, 0.03);
  },

  // A tiny mechanical tick.
  tick(ctx, bus, t, dur, f, level) { burst(ctx, bus.dry, t, level, 'highpass', 6000, 0.022); },

  // The title's harp: a plucked crystal. A sine with a bright edge at the
  // start that is gone in a quarter of a second, ringing on after it.
  // Lower notes are played a little harder, so the foot of a run is heard.
  crystal(ctx, bus, t, dur, f, level) {
    const ring = dur + 0.9;
    const peak = level * Math.max(0.6, Math.min(1.5, Math.sqrt(330 / f)));
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ring);
    const carrier = osc(ctx, 'sine', f, t, t + ring);
    const mod = osc(ctx, 'sine', f * 2, t, t + ring);
    const index = ctx.createGain();
    index.gain.setValueAtTime(f * 0.7, t);
    index.gain.exponentialRampToValueAtTime(f * 0.02, t + 0.25);
    mod.connect(index).connect(carrier.frequency);
    carrier.connect(g).connect(bus.wet);
  },

  // Glass bell: frequency modulation whose brightness dies away first.
  bell(ctx, bus, t, dur, f, level) {
    const ring = dur + 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(level, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ring);
    const carrier = osc(ctx, 'sine', f, t, t + ring);
    const mod = osc(ctx, 'sine', f * 3.5, t, t + ring);
    const index = ctx.createGain();
    index.gain.setValueAtTime(f * 2, t);
    index.gain.exponentialRampToValueAtTime(f * 0.05, t + 1);
    mod.connect(index).connect(carrier.frequency);
    carrier.connect(g).connect(bus.wet);
  },

  // Steam: noise swelling, then cut off.
  hiss(ctx, bus, t, dur, f, level) {
    const src = noise(ctx, t, t + dur);
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 3000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(level, t + dur * 0.85);
    g.gain.linearRampToValueAtTime(0, t + dur);
    src.connect(filter).connect(g).connect(bus.wet);
  },

  // The machine hum: two saws a hair apart behind a resonant filter that
  // sweeps slowly, like something large turning over in the dark.
  hum(ctx, bus, t, dur, f, level) {
    const g = ctx.createGain();
    const end = envelope(g.gain, t, dur, level, 2, 2);
    const filter = lowpass(ctx, 300, 6);
    const sweep = osc(ctx, 'sine', 0.25, t, end);
    const depth = ctx.createGain();
    depth.gain.value = 150;
    sweep.connect(depth).connect(filter.frequency);
    osc(ctx, 'sawtooth', f, t, end).connect(filter);
    osc(ctx, 'sawtooth', f * 1.005, t, end).connect(filter);
    filter.connect(g).connect(bus.dry);
  },
  // ---- Cisguard ----

  // A thin pulse, an eighth of its cycle high: the most digital sound a
  // little machine can make. Short, with no vibrato.
  pulse(ctx, bus, t, dur, f, level) {
    const g = ctx.createGain();
    const end = envelope(g.gain, t, dur, level, 0.002, 0.04);
    const o = osc(ctx, 'square', f, t, end);
    o.setPeriodicWave(pulseWave(ctx));
    o.connect(lowpass(ctx, 5000)).connect(g).connect(bus.wet);
  },

  // A square bass, closed down and clipped short.
  sqbass(ctx, bus, t, dur, f, level) {
    const g = ctx.createGain();
    const end = envelope(g.gain, t, dur, level, 0.003, 0.03);
    osc(ctx, 'square', f, t, end).connect(lowpass(ctx, 700, 3)).connect(g).connect(bus.dry);
  },

  // A triangle crushed to a few levels: the machine's voice, singing.
  crush(ctx, bus, t, dur, f, level) {
    const g = ctx.createGain();
    const end = envelope(g.gain, t, dur, level, 0.004, 0.08);
    const shaper = ctx.createWaveShaper();
    shaper.curve = crushCurve();
    osc(ctx, 'triangle', f, t, end).connect(shaper).connect(lowpass(ctx, 3800)).connect(g).connect(bus.wet);
  },

  // A pip of data: a sine that drops a fifth as it dies.
  blip(ctx, bus, t, dur, f, level) {
    const o = osc(ctx, 'sine', f, t, t + 0.08);
    o.frequency.exponentialRampToValueAtTime(f * 0.67, t + 0.06);
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    o.connect(g).connect(bus.wet);
  },

  // An electric snare: a zap falling fast, with a hiss on it.
  zap(ctx, bus, t, dur, f, level) {
    thump(ctx, bus.dry, t, level * 1.2, 1400, 180, 0.09);
    burst(ctx, bus.wet, t, level * 0.8, 'highpass', 2500, 0.12);
  },

  // Static: noise chopped on and off in 32nds for a beat.
  glitch(ctx, bus, t, dur, f, level) {
    const src = noise(ctx, t, t + dur);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 4200;
    filter.Q.value = 2;
    const g = ctx.createGain();
    const step = dur / 8;
    for (let k = 0; k < 8; k++) g.gain.setValueAtTime(k % 2 ? 0 : level * (1 - k / 10), t + k * step);
    g.gain.setValueAtTime(0, t + dur);
    src.connect(filter).connect(g).connect(bus.dry);
  },

  // A cold pad: sines a hair apart, slow in and slow out, no filter sweep.
  glass(ctx, bus, t, dur, f, level) {
    const g = ctx.createGain();
    const end = envelope(g.gain, t, dur, level, Math.min(1, dur / 3), 1);
    osc(ctx, 'sine', f, t, end, -4).connect(g);
    osc(ctx, 'sine', f * 2, t, end, 5).connect(g);
    g.connect(bus.wet);
  },
};

// ---- playback ------------------------------------------------------------

const LOOKAHEAD = 0.3;   // seconds of music scheduled ahead of the clock
const TICK_MS = 60;
const FADE = 1.2;        // seconds to fade a theme out when another takes over
const MASTER_LEVEL = 0.6;
// Themes that come in slowly over the one before, in seconds. Walter's
// fight takes over from the burning map's theme as it starts.
// Soltaris's theme comes up out of the crystal theme as the shell fills the
// view on the way in, and fades in as slowly wherever else it starts.
const THEME_FADE_IN = { walter: 3, soltaris: 6, genesis: 1.5 };
const SLOWEST = 3;       // slowing down (Music.slowDown) ends at this many times the length of beat

// One theme playing into `dest`, starting at `startTime` on the context's clock.
export class ThemePlayer {
  constructor(ctx, name, dest, startTime, fadeIn = 0) {
    this.ctx = ctx;
    this.name = name;
    this.theme = THEMES[name]();
    this.spb = 60 / this.theme.bpm;
    this.loopStart = startTime;
    this.index = 0;
    this.pass = 0;

    // Echo: a dotted-eighth delay feeding back through a low-pass filter.
    this.out = ctx.createGain();
    const dry = ctx.createGain(), wet = ctx.createGain();
    const delay = ctx.createDelay(2);
    delay.delayTime.value = this.spb * this.theme.echo;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.38;
    const send = ctx.createGain();
    send.gain.value = 0.4;
    dry.connect(this.out);
    wet.connect(this.out);
    wet.connect(send).connect(delay);
    delay.connect(lowpass(ctx, 1800)).connect(feedback).connect(delay);
    delay.connect(this.out);
    this.out.connect(dest);
    this.bus = { dry, wet };
    if (fadeIn) {
      this.out.gain.setValueAtTime(0, startTime);
      this.out.gain.linearRampToValueAtTime(1, startTime + fadeIn);
    }
  }

  // Play on at `rate` times the theme's own length of beat (2 is half
  // speed), from where it is now. What is already scheduled is not moved.
  setRate(rate) {
    const now = this.ctx.currentTime, spb = (60 / this.theme.bpm) * rate;
    this.loopStart = now - ((now - this.loopStart) / this.spb) * spb;
    this.spb = spb;
  }

  // Schedule every event that starts before `until` (context time).
  schedule(until) {
    const { events, length, cycle } = this.theme;
    for (;;) {
      const e = events[this.index];
      const t = this.loopStart + e.t * this.spb;
      if (t > until) return;
      if (!e.passes || e.passes.includes(this.pass % cycle)) {
        VOICES[e.voice](this.ctx, this.bus, t, e.dur * this.spb, freq(e.midi), e.vel);
      }
      if (++this.index === events.length) {
        this.index = 0;
        this.pass++;
        this.loopStart += length * this.spb;
      }
    }
  }

  fadeOut(seconds = FADE) {
    const now = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(now);
    this.out.gain.setValueAtTime(this.out.gain.value, now);
    this.out.gain.linearRampToValueAtTime(0, now + seconds);
    setTimeout(() => this.out.disconnect(), (seconds + 0.2) * 1000);
  }
}

export function masterChain(ctx) {
  const master = ctx.createGain();
  master.gain.value = MASTER_LEVEL;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.ratio.value = 8;
  master.connect(limiter).connect(ctx.destination);
  return master;
}

export class Music {
  constructor() {
    this.ctx = null;
    this.player = null;
    this.wanted = null; // theme asked for; it may not have started yet
    this.muted = false; // the music alone: sound effects have their own (sfx.js)
    this.slowing = null; // { from, seconds } while the theme winds down (slowDown)
  }

  // Browsers only allow sound after a key press or click. Call this from one.
  unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      // Everything goes out through `master`. The themes go into it through
      // `bus`, which is what muting the music turns down; the sound effects
      // join at `master`, past it.
      this.master = masterChain(this.ctx);
      this.bus = this.ctx.createGain();
      this.bus.gain.value = this.muted ? 0 : 1;
      this.bus.connect(this.master);
      setInterval(() => this.tick(), TICK_MS);
      // A hidden tab throttles timers, which would starve the scheduler.
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) this.ctx.suspend(); else this.ctx.resume();
      });
    }
    if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume();
    this.play(this.wanted);
  }

  // Switch to a theme by name, or to silence with null. Asking for the theme
  // that is already playing does nothing. The new theme comes in over
  // `fadeIn` seconds (by default its own, THEME_FADE_IN, or at once), and
  // the old one goes over `fadeOut` (by default as long as the new one
  // takes to come in, or FADE).
  play(name, { fadeIn, fadeOut } = {}) {
    this.wanted = name;
    if (!this.ctx || (this.player && this.player.name === name) || (!this.player && !name)) return;
    const fade = fadeIn ?? (THEME_FADE_IN[name] || 0);
    if (this.player) this.player.fadeOut(fadeOut ?? (fade || FADE));
    this.slowing = null;
    this.player = name ? new ThemePlayer(this.ctx, name, this.bus, this.ctx.currentTime + 0.1, fade) : null;
    this.tick();
  }

  // The theme winds down, slower and slower and quieter, to nothing over
  // `seconds` (the whole party lost to Walter). Playing another theme ends it.
  slowDown(seconds) {
    if (!this.ctx || !this.player) return;
    this.slowing = { from: this.ctx.currentTime, seconds };
    this.player.fadeOut(seconds);
  }

  tick() {
    if (!this.player || this.ctx.state !== 'running') return;
    if (this.slowing) {
      const k = Math.min(1, (this.ctx.currentTime - this.slowing.from) / this.slowing.seconds);
      this.player.setRate(1 + (SLOWEST - 1) * k);
    }
    this.player.schedule(this.ctx.currentTime + LOOKAHEAD);
  }

  // Music on or off. The theme goes on playing, unheard, so it is in the
  // same place when it comes back.
  setMuted(muted) {
    this.muted = muted;
    if (this.ctx) this.bus.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.05);
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }
}
