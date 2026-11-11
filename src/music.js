// Music, synthesised with the Web Audio API. No samples: every sound is an
// oscillator or filtered noise, in keeping with the rest of the game.
//
// Both themes are built on one leitmotif, the ruin motif: a four-note fall,
// long-short-medium-medium, A F E D in D minor. All of the music is invented
// for the game.
//
//   overworld  54 bpm. The motif at full length over a drone and wind. It
//              plays four times, adding layers to a climax on the third pass
//              and thinning out on the fourth.
//   area       96 bpm. The motif at double speed over a driving bass, then
//              (second half) at its original length over the same bass.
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

// The same phrases a third below, staying in the key.
const PHRASES_BELOW = [
  [['F4', 3], ['D4', 1], ['C4', 2], ['Bb3', 2]],
  [['G4', 3], ['F4', 1], ['D4', 2], ['C4', 2]],
  [['F4', 3], ['D4', 1], ['C4', 2], ['Bb3', 1], ['A3', 1]],
  [['Bb3', 4], ['F3', 4]],
];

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

const THEMES = { overworld: overworldTheme, area: areaTheme };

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

const VOICES = {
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
};

// ---- playback ------------------------------------------------------------

const LOOKAHEAD = 0.3;   // seconds of music scheduled ahead of the clock
const TICK_MS = 60;
const FADE = 1.2;        // seconds to fade a theme out when another takes over
const MASTER_LEVEL = 0.6;

// One theme playing into `dest`, starting at `startTime` on the context's clock.
class ThemePlayer {
  constructor(ctx, name, dest, startTime) {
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

  fadeOut() {
    const now = this.ctx.currentTime;
    this.out.gain.setValueAtTime(this.out.gain.value, now);
    this.out.gain.linearRampToValueAtTime(0, now + FADE);
    setTimeout(() => this.out.disconnect(), (FADE + 0.2) * 1000);
  }
}

function masterChain(ctx) {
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
    this.muted = false;
  }

  // Browsers only allow sound after a key press or click. Call this from one.
  unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = masterChain(this.ctx);
      if (this.muted) this.master.gain.value = 0;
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
  // that is already playing does nothing.
  play(name) {
    this.wanted = name;
    if (!this.ctx || (this.player && this.player.name === name) || (!this.player && !name)) return;
    if (this.player) this.player.fadeOut();
    this.player = name ? new ThemePlayer(this.ctx, name, this.master, this.ctx.currentTime + 0.1) : null;
    this.tick();
  }

  tick() {
    if (this.player && this.ctx.state === 'running') this.player.schedule(this.ctx.currentTime + LOOKAHEAD);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : MASTER_LEVEL, this.ctx.currentTime, 0.05);
    return this.muted;
  }
}

// Render a theme to an AudioBuffer without playing it. For checking levels
// and for exporting; the game does not use it.
export async function renderTheme(name, seconds, sampleRate = 44100) {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
  const player = new ThemePlayer(ctx, name, masterChain(ctx), 0.05);
  player.schedule(seconds);
  return ctx.startRendering();
}
