// Sound effects, synthesised with the Web Audio API like the music: no
// samples. They share the music's audio context and go out through its
// master gain, past the point where the music is muted: music and sound
// effects are turned off separately (`music.muted`, `sfx.muted`).
//
// Game code calls `sfx.play(name)` at the moment something happens. Before
// the first key press or click there is no audio context yet and calls do
// nothing. Jasper's hum is the one continuous sound: `sfx.hum()` every tick
// while he holds something keeps it going, and it fades out by itself a
// moment after the calls stop (he throws, is swapped out, or the game pauses).
//
// Every sound here is invented for the game.

const LEVEL = 0.9;             // all effects, against the music
const HUM_TIMEOUT = 0.1;       // seconds without a hum() call before the hum fades

// Each sound's volume, against the rest. 1 is as built; change these to
// rebalance. Measured so that the guns peak a little over the music, the
// rush and the launch are clearly heard, and the hum sits under everything.
const MIX = {
  shotgun: 0.75,
  needle: 1.5,
  rifle: 0.7,
  hunterShot: 1,
  rack: 1.6,
  charge: 0.6,
  zap: 0.8,
  static: 0.7,
  arc: 0.6,
  pop: 1,
  jet: 1.2,
  lob: 1.4,
  whistle: 0.8,
  boom: 1.8,
  launch: 2.5,
  whoosh: 1.6,
  grunt: 2.5,
  rush: 3.5,
  throb: 1,
  heal: 1,
  saved: 1,
  lowHealth: 1,
  crack: 0.9,
  punch: 1.3,
  slow: 1,
  shatter: 2.2,
  choir: 1.2,
  squelch: 1.4,
  laugh: 1.6,
  laughEcho: 1.4,
  field: 1,
  drain: 1.3,
  nullify: 1.2,
  rumble: 1.8,
  rev: 1.3,
  crash: 1.6,
  inferno: 2,
  clanks: 1.5,
  gateLights: 1.4,
  gateRipple: 1.6,
  gatePass: 1.1,
  stow: 1.4,
  flare: 1.3,
  hum: 0.4,
};

class Sfx {
  constructor() {
    this.ctx = null;
    this.out = null;
    this.humVoice = null;
    this.humLast = 0;
    this.muted = false; // the effects alone: the music has its own
  }

  // Sound effects on or off.
  setMuted(muted) {
    this.muted = muted;
    if (this.ctx) this.out.gain.setTargetAtTime(muted ? 0 : LEVEL, this.ctx.currentTime, 0.02);
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  // Use the music's context once it exists. Called whenever sound is unlocked.
  attach(music) {
    if (this.ctx || !music.ctx) return;
    this.ctx = music.ctx;
    this.out = this.ctx.createGain();
    this.out.gain.value = this.muted ? 0 : LEVEL;
    this.out.connect(music.master);
    setInterval(() => this.checkHum(), 50);
  }

  play(name, ...args) {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    SOUNDS[name](this.ctx, mixed(this.ctx, this.out, name), this.ctx.currentTime + 0.005, ...args);
  }

  // ---- Jasper's hum ----

  hum() {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    this.humLast = this.ctx.currentTime;
    if (!this.humVoice) this.humVoice = startHum(this.ctx, mixed(this.ctx, this.out, 'hum'));
  }

  checkHum() {
    if (this.humVoice && this.ctx.currentTime - this.humLast > HUM_TIMEOUT) {
      this.humVoice.stop();
      this.humVoice = null;
    }
  }
}

export const sfx = new Sfx();

// ---- building blocks --------------------------------------------------------

const noiseBuffers = new WeakMap();
function noise(ctx, t, end) {
  let buffer = noiseBuffers.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noiseBuffers.set(ctx, buffer);
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  src.loopStart = Math.random() * 0.5; // so repeated bursts do not sound identical
  src.start(t, src.loopStart);
  src.stop(end + 0.05);
  return src;
}

function osc(ctx, type, f, t, end) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.start(t);
  o.stop(end + 0.05);
  return o;
}

function filter(ctx, type, f, q = 0.7) {
  const node = ctx.createBiquadFilter();
  node.type = type;
  node.frequency.value = f;
  node.Q.value = q;
  return node;
}

// A gain that jumps to `level` (or ramps up over `attack`) and dies away
// exponentially over `length` seconds.
function decay(ctx, t, level, length, attack = 0) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  if (attack) g.gain.linearRampToValueAtTime(level, t + attack);
  else g.gain.setValueAtTime(level, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + length);
  return g;
}

// Filtered noise that dies away: the body of every gunshot.
function burst(ctx, out, t, level, type, f, length, q = 0.7) {
  noise(ctx, t, t + length).connect(filter(ctx, type, f, q)).connect(decay(ctx, t, level, length)).connect(out);
}

// A sine falling in pitch: the low punch under a shot, or a heartbeat.
function thump(ctx, out, t, level, from, to, length) {
  const o = osc(ctx, 'sine', from, t, t + length);
  o.frequency.exponentialRampToValueAtTime(to, t + length * 0.7);
  o.connect(decay(ctx, t, level, length)).connect(out);
}

// A short metallic click: part of a rifle being worked.
function click(ctx, out, t, level, f) {
  burst(ctx, out, t, level, 'bandpass', f, 0.025, 4);
  const o = osc(ctx, 'square', f / 3, t, t + 0.02);
  o.connect(decay(ctx, t, level * 0.25, 0.02)).connect(out);
}

const jitter = (amount) => 1 + (Math.random() * 2 - 1) * amount;

// A gain set to the sound's level in MIX, on its way to `out`. It is let go
// once the sound has finished.
function mixed(ctx, out, name) {
  const g = ctx.createGain();
  g.gain.value = MIX[name];
  g.connect(out);
  return g;
}

// ---- the sounds -------------------------------------------------------------

const SOUNDS = {
  // Thomas's auto shotgun: a wide, heavy blast.
  shotgun(ctx, out, t) {
    burst(ctx, out, t, 0.7, 'lowpass', 2600 * jitter(0.1), 0.28);
    burst(ctx, out, t, 0.3, 'highpass', 3000, 0.06);
    thump(ctx, out, t, 0.8, 140, 45, 0.18);
  },

  // Malloc's needles: twelve a second, so each is a small, quiet spit.
  needle(ctx, out, t) {
    burst(ctx, out, t, 0.12, 'bandpass', 5200 * jitter(0.15), 0.035, 3);
    const o = osc(ctx, 'sine', 2600 * jitter(0.1), t, t + 0.04);
    o.frequency.exponentialRampToValueAtTime(1300, t + 0.04);
    o.connect(decay(ctx, t, 0.05, 0.04)).connect(out);
  },

  // Judas's rifle: a hard crack with a long tail.
  rifle(ctx, out, t) {
    burst(ctx, out, t, 0.6, 'highpass', 1200, 0.1);
    burst(ctx, out, t, 0.45, 'lowpass', 1800, 0.55);
    thump(ctx, out, t, 0.9, 200, 50, 0.22);
  },

  // A Protomac rifle firing: the same crack as Judas's, further off and duller.
  hunterShot(ctx, out, t) {
    burst(ctx, out, t, 0.35, 'bandpass', 1600 * jitter(0.1), 0.09, 1.2);
    burst(ctx, out, t, 0.28, 'lowpass', 1100, 0.45);
    thump(ctx, out, t, 0.45, 170, 50, 0.18);
  },

  // A Protomac rifle being worked as the hunter settles his sight on someone:
  // a click, the bolt sliding back, and a clack as it goes home. The warning
  // that a shot is coming.
  rack(ctx, out, t) {
    click(ctx, out, t, 0.3, 3200);
    const slide = noise(ctx, t + 0.03, t + 0.13);
    const band = filter(ctx, 'bandpass', 1400, 3);
    band.frequency.setValueAtTime(1400, t + 0.03);
    band.frequency.exponentialRampToValueAtTime(3800, t + 0.12);
    slide.connect(band).connect(decay(ctx, t + 0.03, 0.18, 0.1, 0.02)).connect(out);
    click(ctx, out, t + 0.16, 0.4, 2200);
    thump(ctx, out, t + 0.16, 0.2, 400, 200, 0.05);
  },

  // A drone's emitters charging: a short rising whine. The warning that it
  // is about to fire.
  charge(ctx, out, t) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(900 * jitter(0.08), t);
    o.frequency.exponentialRampToValueAtTime(2600, t + 0.36);
    o.start(t);
    o.stop(t + 0.4);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.12, t + 0.3);
    g.gain.linearRampToValueAtTime(0.0001, t + 0.4);
    o.connect(g).connect(out);
  },

  // A drone firing: a bright electric snap falling away.
  zap(ctx, out, t) {
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(2200 * jitter(0.1), t);
    o.frequency.exponentialRampToValueAtTime(300, t + 0.12);
    o.start(t);
    o.stop(t + 0.14);
    o.connect(filter(ctx, 'bandpass', 1800, 1.5)).connect(decay(ctx, t, 0.22, 0.13)).connect(out);
    burst(ctx, out, t, 0.16, 'highpass', 4000, 0.05);
  },

  // An arc about to strike between floor and ceiling (Cisguard, the second
  // time): static building for `length` seconds. A mains buzz that cuts in and
  // out, and dry crackles over it, closer together as the strike comes.
  static(ctx, out, t, length = 0.6) {
    const chop = ctx.createGain();
    chop.gain.setValueAtTime(0.0001, t);
    for (let at = 0; at < length; at += 0.02 + Math.random() * 0.035) {
      const far = at / length;
      chop.gain.setValueAtTime(Math.random() < 0.35 + far * 0.45 ? 0.1 + 0.16 * far : 0.015, t + at);
    }
    chop.gain.setValueAtTime(0.0001, t + length);
    const buzz = filter(ctx, 'bandpass', 1500, 0.8);
    osc(ctx, 'sawtooth', 100, t, t + length).connect(buzz);
    osc(ctx, 'square', 201, t, t + length).connect(buzz);
    buzz.connect(chop).connect(out);
    for (let at = 0; at < length - 0.02; at += (0.02 + Math.random() * 0.07) * (1.3 - at / length)) {
      burst(ctx, out, t + at, (0.25 + Math.random() * 0.35) * (0.6 + 0.4 * at / length), 'highpass', 2500 + Math.random() * 3500, 0.006 + Math.random() * 0.012);
    }
  },

  // The arc itself: a snap, and then a steady zzzz for the `length` seconds it is live.
  arc(ctx, out, t, length = 0.83) {
    burst(ctx, out, t, 0.5, 'highpass', 1800, 0.05);
    const steady = ctx.createGain();
    steady.gain.setValueAtTime(0.0001, t);
    steady.gain.linearRampToValueAtTime(0.3, t + 0.015);
    steady.gain.setValueAtTime(0.3, t + length - 0.05);
    steady.gain.linearRampToValueAtTime(0.0001, t + length);
    steady.connect(out);
    const buzz = filter(ctx, 'bandpass', 2400, 0.7);
    osc(ctx, 'sawtooth', 120, t, t + length).connect(buzz);
    osc(ctx, 'sawtooth', 121.5, t, t + length).connect(buzz);
    buzz.connect(steady);
    // Hiss, let through a hundred and twenty times a second: the z in it.
    const hiss = ctx.createGain();
    hiss.gain.value = 0.35;
    const beat = ctx.createGain();
    beat.gain.value = 0.35;
    osc(ctx, 'square', 120, t, t + length).connect(beat).connect(hiss.gain);
    noise(ctx, t, t + length).connect(filter(ctx, 'highpass', 3500)).connect(hiss).connect(steady);
  },

  // A drone blowing up: a small sharp bang with a rattle of bits after it.
  pop(ctx, out, t) {
    thump(ctx, out, t, 0.5, 220, 60, 0.16);
    burst(ctx, out, t, 0.4, 'bandpass', 1200 * jitter(0.15), 0.12, 0.8);
    burst(ctx, out, t + 0.05, 0.18, 'highpass', 3000, 0.2);
  },

  // Michael's arrowhead: a high-tech launch. A rising whine with a warble in
  // it, a zap at the front, and a rush of air behind.
  launch(ctx, out, t) {
    const carrier = osc(ctx, 'sawtooth', 260, t, t + 0.3);
    carrier.frequency.exponentialRampToValueAtTime(1900, t + 0.2);
    const warble = osc(ctx, 'sine', 38, t, t + 0.3);
    const depth = ctx.createGain();
    depth.gain.value = 120;
    warble.connect(depth).connect(carrier.frequency);
    carrier.connect(filter(ctx, 'lowpass', 3500, 2)).connect(decay(ctx, t, 0.16, 0.26, 0.02)).connect(out);
    const zap = osc(ctx, 'square', 2400, t, t + 0.06);
    zap.frequency.exponentialRampToValueAtTime(600, t + 0.06);
    zap.connect(decay(ctx, t, 0.08, 0.06)).connect(out);
    const air = noise(ctx, t, t + 0.35);
    const band = filter(ctx, 'bandpass', 900, 1.5);
    band.frequency.exponentialRampToValueAtTime(4000, t + 0.3);
    air.connect(band).connect(decay(ctx, t, 0.12, 0.3, 0.05)).connect(out);
  },

  // Alan's omnitool leaving his hand: a short whirr of air, the wrench
  // turning over in it, and a little ring of metal.
  whoosh(ctx, out, t) {
    const air = noise(ctx, t, t + 0.22);
    const band = filter(ctx, 'bandpass', 1800, 3);
    band.frequency.exponentialRampToValueAtTime(700, t + 0.2);
    air.connect(band).connect(decay(ctx, t, 0.35, 0.2, 0.01)).connect(out);
    const ring = osc(ctx, 'triangle', 1320, t, t + 0.12);
    ring.connect(decay(ctx, t, 0.06, 0.12)).connect(out);
  },

  // A soldier's jet lighting: a roar of air that climbs and thins out.
  jet(ctx, out, t) {
    const air = noise(ctx, t, t + 0.9);
    const band = filter(ctx, 'bandpass', 500, 0.8);
    band.frequency.exponentialRampToValueAtTime(2400, t + 0.5);
    air.connect(band).connect(decay(ctx, t, 0.5, 0.9, 0.06)).connect(out);
    thump(ctx, out, t, 0.4, 160, 70, 0.2);
  },

  // The buggy lobbing a shell: a hollow thump out of a tube.
  lob(ctx, out, t) {
    thump(ctx, out, t, 0.9, 260, 60, 0.22);
    burst(ctx, out, t, 0.3, 'bandpass', 700, 0.12, 2);
  },

  // The shell coming down: a whistle that falls for a second and a
  // quarter, getting louder. The warning to get off the glowing ground.
  whistle(ctx, out, t) {
    const length = 1.25;
    const tone = osc(ctx, 'sine', 2400, t, t + length);
    tone.frequency.exponentialRampToValueAtTime(700, t + length);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.3, t + length * 0.9);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    tone.connect(g).connect(out);
  },

  // The shell landing: a heavy blast with a long rumble after it.
  boom(ctx, out, t) {
    burst(ctx, out, t, 0.8, 'lowpass', 900, 0.9);
    burst(ctx, out, t, 0.4, 'highpass', 2000, 0.08);
    thump(ctx, out, t, 1, 120, 28, 0.5);
  },

  // Squishy swinging: a wet, rotten grunt. A low buzzing voice that sags in
  // pitch, shaped by two vowel-like filters, with breath under it.
  grunt(ctx, out, t) {
    const length = 0.38 * jitter(0.15);
    const pitch = 95 * jitter(0.12);
    const voice = osc(ctx, 'sawtooth', pitch * 1.15, t, t + length);
    voice.frequency.linearRampToValueAtTime(pitch * 0.7, t + length);
    const wobble = osc(ctx, 'sine', 11, t, t + length);
    const wobbleDepth = ctx.createGain();
    wobbleDepth.gain.value = pitch * 0.08;
    wobble.connect(wobbleDepth).connect(voice.frequency);
    const g = decay(ctx, t, 0.5, length, 0.03);
    for (const [f, q, level] of [[480, 3, 1], [1050, 4, 0.6]]) {
      const formant = filter(ctx, 'bandpass', f, q);
      const mix = ctx.createGain();
      mix.gain.value = level;
      voice.connect(formant).connect(mix).connect(g);
    }
    noise(ctx, t, t + length).connect(filter(ctx, 'bandpass', 700, 1)).connect(decay(ctx, t, 0.08, length, 0.03)).connect(out);
    g.connect(out);
  },

  // Jasper letting go: a rush of air that climbs as the debris flies.
  rush(ctx, out, t) {
    const air = noise(ctx, t, t + 0.4);
    const band = filter(ctx, 'bandpass', 350, 1.2);
    band.frequency.exponentialRampToValueAtTime(3200, t + 0.28);
    air.connect(band).connect(decay(ctx, t, 0.5, 0.35, 0.03)).connect(out);
    const tone = osc(ctx, 'sine', 180, t, t + 0.3);
    tone.frequency.exponentialRampToValueAtTime(720, t + 0.25);
    tone.connect(decay(ctx, t, 0.15, 0.25)).connect(out);
  },

  // Malloc taking in what his needles drained: a heartbeat, two beats, with
  // a dark tone swelling under it.
  throb(ctx, out, t) {
    thump(ctx, out, t, 0.7, 90, 45, 0.18);
    thump(ctx, out, t + 0.22, 0.55, 80, 40, 0.2);
    const tone = osc(ctx, 'triangle', 147, t, t + 0.6);
    tone.connect(filter(ctx, 'lowpass', 600)).connect(decay(ctx, t, 0.12, 0.45, 0.12)).connect(out);
  },

  // Whoever is on screen is nearly dead: two short square beeps, high enough
  // to sit over the guns.
  lowHealth(ctx, out, t) {
    for (const at of [t, t + 0.13]) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(0.16, at + 0.005);
      g.gain.setValueAtTime(0.16, at + 0.07);
      g.gain.linearRampToValueAtTime(0.0001, at + 0.08);
      osc(ctx, 'square', 1175, at, at + 0.08).connect(g).connect(out);
    }
  },

  // The force punch: a hard, flat blow with a ring to it.
  punch(ctx, out, t) {
    thump(ctx, out, t, 0.9, 190, 50, 0.22);
    burst(ctx, out, t, 0.5, 'bandpass', 1400, 0.12, 1.5);
    const o = osc(ctx, 'triangle', 620, t, t + 0.25);
    o.frequency.exponentialRampToValueAtTime(240, t + 0.25);
    o.connect(decay(ctx, t, 0.15, 0.25)).connect(out);
  },

  // Inside the worm: something wet giving way (acid landing, a polyp
  // breaking the floor, a nodule bursting). A low gulp under a soft splash.
  squelch(ctx, out, t) {
    thump(ctx, out, t, 0.4, 180 * jitter(0.2), 60, 0.16);
    burst(ctx, out, t, 0.25, 'bandpass', 700 * jitter(0.3), 0.12, 1.5);
  },

  // Time slowing: a tone winding down, and the air going with it.
  slow(ctx, out, t) {
    const o = osc(ctx, 'sawtooth', 520, t, t + 0.9);
    o.frequency.exponentialRampToValueAtTime(70, t + 0.9);
    o.connect(filter(ctx, 'lowpass', 900)).connect(decay(ctx, t, 0.22, 0.9, 0.02)).connect(out);
    burst(ctx, out, t, 0.2, 'lowpass', 500, 0.9);
  },

  // The ending. A crack opening in the Nightstar's shell: a dry snap, and
  // something giving way under it.
  crack(ctx, out, t) {
    burst(ctx, out, t, 0.45, 'highpass', 3200 * jitter(0.2), 0.05);
    burst(ctx, out, t + 0.03, 0.3, 'bandpass', 900 * jitter(0.3), 0.35, 2);
    thump(ctx, out, t, 0.4, 160, 50, 0.3);
  },

  // The shell blowing apart: a long roar with two blows under it.
  shatter(ctx, out, t) {
    burst(ctx, out, t, 0.9, 'lowpass', 800, 3);
    burst(ctx, out, t, 0.5, 'highpass', 2400, 0.6);
    thump(ctx, out, t, 1, 110, 22, 1.6);
    thump(ctx, out, t + 0.35, 0.7, 70, 20, 2);
  },

  // A biomedical crystal at the Village: the same heartbeat, steadier, and
  // a bright run of notes climbing out of it.
  heal(ctx, out, t) {
    thump(ctx, out, t, 0.6, 90, 45, 0.18);
    thump(ctx, out, t + 0.22, 0.45, 80, 40, 0.2);
    [587, 698, 880, 1175].forEach((f, i) => {
      const at = t + 0.3 + i * 0.08;
      osc(ctx, 'sine', f, at, at + 0.5).connect(decay(ctx, at, 0.12, 0.5, 0.01)).connect(out);
      osc(ctx, 'triangle', f * 2, at, at + 0.3).connect(decay(ctx, at, 0.03, 0.3, 0.01)).connect(out);
    });
  },

  // The game saved to a slot: a small latch, and the ruin motif turned round
  // to climb (D E F A), quick and glassy, the last note left ringing.
  saved(ctx, out, t) {
    burst(ctx, out, t, 0.12, 'bandpass', 2400, 0.03, 2);
    [587, 659, 698, 880].forEach((f, i) => {
      const at = t + 0.04 + i * 0.07, long = i === 3 ? 0.7 : 0.18;
      osc(ctx, 'triangle', f, at, at + long).connect(decay(ctx, at, 0.14, long, 0.005)).connect(out);
      osc(ctx, 'sine', f * 2, at, at + long).connect(decay(ctx, at, 0.05, long, 0.005)).connect(out);
    });
  },

  // Someone raised by reanimation crystal: a choir crying out. A D major
  // chord sung on "ah": each voice is a few detuned saws through the
  // formants of the vowel, swelling, held, and fading with a slow vibrato.
  // Walter laughing.
  laugh(ctx, out, t) { laughter(ctx, out, t, 0.5); },

  // And his laughter going on after him: slower, further off, and coming
  // back off the hangars below again and again.
  laughEcho(ctx, out, t) {
    const delay = ctx.createDelay(1.5);
    delay.delayTime.value = 0.42;
    const back = ctx.createGain();
    back.gain.value = 0.55;
    const dim = filter(ctx, 'lowpass', 1400);
    const into = ctx.createGain();
    into.gain.value = 1;
    into.connect(out);
    into.connect(delay);
    delay.connect(dim).connect(back).connect(delay);
    back.connect(out);
    laughter(ctx, into, t + 0.3, 0.35, 0.22);
    setTimeout(() => { into.disconnect(); back.disconnect(); }, 6000);
  },

  // A hit taken on his field: a dull, ringing thud.
  field(ctx, out, t) {
    click(ctx, out, t, 0.5, 2600);
    const o = osc(ctx, 'triangle', 1320 * jitter(0.05), t, t + 0.3);
    o.connect(decay(ctx, t, 0.18, 0.3)).connect(out);
    thump(ctx, out, t, 0.4, 260, 120, 0.1);
  },

  // Blood drawn out along the thread: a wet, sucking pulse.
  drain(ctx, out, t) {
    const o = osc(ctx, 'sine', 120, t, t + 0.35);
    o.frequency.exponentialRampToValueAtTime(55, t + 0.3);
    o.connect(decay(ctx, t, 0.5, 0.3, 0.05)).connect(out);
    const wet = noise(ctx, t, t + 0.3);
    const band = filter(ctx, 'bandpass', 500, 3);
    band.frequency.exponentialRampToValueAtTime(180, t + 0.3);
    wet.connect(band).connect(decay(ctx, t, 0.35, 0.28, 0.04)).connect(out);
  },

  // The anti-crystal ring going out, or reaching someone: a glassy chord
  // collapsing downward, and the crystal going quiet.
  nullify(ctx, out, t) {
    for (const f of [1568, 2093, 2637]) {
      const o = osc(ctx, 'sine', f, t, t + 0.6);
      o.frequency.exponentialRampToValueAtTime(f / 4, t + 0.55);
      o.connect(decay(ctx, t, 0.09, 0.55)).connect(out);
    }
    burst(ctx, out, t, 0.12, 'highpass', 5000, 0.2);
  },

  // The Cisguard robot setting off on a charge: a motor winding up under a
  // heavy first step.
  rev(ctx, out, t) {
    const o = osc(ctx, 'sawtooth', 55, t, t + 0.6);
    o.frequency.exponentialRampToValueAtTime(220, t + 0.55);
    o.connect(filter(ctx, 'lowpass', 900, 2)).connect(decay(ctx, t, 0.22, 0.6, 0.05)).connect(out);
    thump(ctx, out, t, 0.7, 110, 40, 0.25);
  },

  // The robot running into a wall: a crash of metal that rings a moment.
  crash(ctx, out, t) {
    thump(ctx, out, t, 1, 140, 36, 0.35);
    burst(ctx, out, t, 0.7, 'bandpass', 1800, 0.3, 1.2);
    for (const f of [410, 587, 911]) osc(ctx, 'square', f, t, t + 0.5).connect(filter(ctx, 'bandpass', f * 2, 3)).connect(decay(ctx, t, 0.05, 0.5)).connect(out);
  },

  // Calling the fire down: a long low roll of thunder.
  rumble(ctx, out, t) {
    burst(ctx, out, t, 0.7, 'lowpass', 220, 2.4);
    thump(ctx, out, t + 0.1, 0.6, 70, 30, 1.6);
    thump(ctx, out, t + 0.7, 0.4, 60, 28, 1.4);
  },

  // The last flashfire coming down on him: a roar that goes on, crackling.
  inferno(ctx, out, t) {
    const roar = noise(ctx, t, t + 3);
    const band = filter(ctx, 'lowpass', 300);
    band.frequency.linearRampToValueAtTime(2400, t + 0.25);
    band.frequency.exponentialRampToValueAtTime(500, t + 2.8);
    roar.connect(band).connect(decay(ctx, t, 0.9, 2.8, 0.05)).connect(out);
    thump(ctx, out, t, 1, 140, 30, 0.9);
    for (let i = 0; i < 14; i++) burst(ctx, out, t + 0.2 + Math.random() * 2.2, 0.25, 'highpass', 2500 + Math.random() * 2500, 0.03);
  },

  // One of planetary defence's great guns going down: a motor running down, and the barrels stopping.
  stow(ctx, out, t) {
    const o = osc(ctx, 'sawtooth', 170, t, t + 0.45);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.42);
    o.connect(filter(ctx, 'lowpass', 700, 2)).connect(decay(ctx, t, 0.2, 0.45, 0.04)).connect(out);
    thump(ctx, out, t + 0.4, 0.8, 95, 36, 0.3);
    burst(ctx, out, t + 0.4, 0.2, 'bandpass', 900, 0.12, 2);
  },

  // Somewhere up in the tower, as the party comes in: metal on metal, a
  // few times, far off and echoing, and something whining as it wakes.
  clanks(ctx, out, t) {
    for (const [at, f] of [[0, 380], [0.55, 300], [0.8, 420], [1.6, 260]]) {
      const band = filter(ctx, 'bandpass', f * 2, 2);
      osc(ctx, 'square', f, t + at, t + at + 0.25).connect(band);
      osc(ctx, 'sine', f * 2.76, t + at, t + at + 0.25).connect(band);
      band.connect(decay(ctx, t + at, 0.3, 0.35)).connect(out);
      burst(ctx, out, t + at, 0.15, 'bandpass', 3000, 0.04);
    }
    const whine = osc(ctx, 'sawtooth', 90, t + 2, t + 3.4);
    whine.frequency.exponentialRampToValueAtTime(700, t + 3.3);
    whine.connect(filter(ctx, 'lowpass', 1200)).connect(decay(ctx, t + 2, 0.08, 1.2, 0.6)).connect(out);
  },

  // The gate in Saigon waking: a low hum and glassy notes above it, swelling.
  gateLights(ctx, out, t) {
    for (const [f, level] of [[73, 0.3], [110, 0.2], [440, 0.05], [659, 0.05], [988, 0.035]]) {
      const o = osc(ctx, 'sine', f * 0.94, t, t + 4);
      o.frequency.linearRampToValueAtTime(f, t + 1.7);
      o.connect(decay(ctx, t, level, 2.2, 1.7)).connect(out);
    }
    const air = noise(ctx, t, t + 3.4);
    const band = filter(ctx, 'bandpass', 500, 2);
    band.frequency.exponentialRampToValueAtTime(3200, t + 1.8);
    air.connect(band).connect(decay(ctx, t, 0.08, 1.6, 1.7)).connect(out);
  },

  // Something going through it: a soft blow, and the glassy notes bent down and back.
  gateRipple(ctx, out, t) {
    thump(ctx, out, t, 0.7, 90, 34, 0.7);
    for (const f of [440, 659, 988]) {
      const o = osc(ctx, 'sine', f, t, t + 1.5);
      o.frequency.exponentialRampToValueAtTime(f * 0.7, t + 0.35);
      o.frequency.exponentialRampToValueAtTime(f * 1.04, t + 1.3);
      o.connect(decay(ctx, t, 0.09, 1.3, 0.05)).connect(out);
    }
  },

  // One of the party going through: the same, small.
  gatePass(ctx, out, t) {
    thump(ctx, out, t, 0.35, 120, 50, 0.3);
    const o = osc(ctx, 'sine', 659, t, t + 0.6);
    o.frequency.exponentialRampToValueAtTime(988, t + 0.5);
    o.connect(decay(ctx, t, 0.08, 0.5, 0.03)).connect(out);
  },

  // A stretch of the roof catching: a whump of flame.
  flare(ctx, out, t) {
    const air = noise(ctx, t, t + 0.5);
    const band = filter(ctx, 'bandpass', 300, 1);
    band.frequency.exponentialRampToValueAtTime(1600, t + 0.15);
    air.connect(band).connect(decay(ctx, t, 0.55, 0.45, 0.03)).connect(out);
    thump(ctx, out, t, 0.4, 110, 45, 0.3);
  },

  choir(ctx, out, t) {
    const length = 1.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.22, t + 0.12);
    g.gain.setValueAtTime(0.22, t + 0.9);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    const vowel = ctx.createGain();
    for (const [f, q, level] of [[800, 6, 1], [1150, 7, 0.7], [2900, 9, 0.35]]) {
      const formant = filter(ctx, 'bandpass', f, q);
      const mix = ctx.createGain();
      mix.gain.value = level;
      vowel.connect(formant).connect(mix).connect(g);
    }
    const vibrato = osc(ctx, 'sine', 5.2, t, t + length);
    for (const f of [147, 220, 294, 370, 440, 587]) {
      for (const detune of [-14, 0, 13]) {
        const voice = osc(ctx, 'sawtooth', f, t, t + length);
        voice.detune.value = detune;
        const depth = ctx.createGain();
        depth.gain.value = f * 0.012;
        vibrato.connect(depth).connect(voice.frequency);
        voice.connect(vowel);
      }
    }
    g.connect(out);
    burst(ctx, out, t, 0.15, 'highpass', 5000, 0.5); // the breath of the shout
  },
};

// ---- Walter (world.js, WALTER) ----------------------------------------------

// One "ha": a breath, then a man's voice through the vowel, falling a little.
function ha(ctx, out, t, pitch, level) {
  const length = 0.13;
  burst(ctx, out, t, level * 0.35, 'bandpass', 1500, 0.04, 1);
  const voice = osc(ctx, 'sawtooth', pitch, t + 0.02, t + length);
  voice.frequency.linearRampToValueAtTime(pitch * 0.9, t + length);
  const g = decay(ctx, t + 0.02, level, length, 0.015);
  for (const [f, q, mix] of [[760, 5, 1], [1180, 6, 0.6], [2500, 8, 0.25]]) {
    const formant = filter(ctx, 'bandpass', f, q);
    const m = ctx.createGain();
    m.gain.value = mix;
    voice.connect(formant).connect(m).connect(g);
  }
  g.connect(out);
}
// A laugh: five or six of them, each a little lower, the last held longer.
function laughter(ctx, out, t, level, spacing = 0.16) {
  const n = 5 + Math.floor(Math.random() * 2), base = 150 * jitter(0.08);
  for (let i = 0; i < n; i++) ha(ctx, out, t + i * spacing * jitter(0.1), base * (1 - i * 0.035), level * (i === 0 ? 1.1 : 1 - i * 0.06));
}

// Jasper's grip: a low electric hum with a tremble in it. Returns something
// with stop(), which fades it out.
function startHum(ctx, out) {
  const t = ctx.currentTime;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.13, t + 0.12);
  const lp = filter(ctx, 'lowpass', 900, 1);
  const voices = [110, 165.5, 220.8].map((f) => {
    const o = ctx.createOscillator();
    o.type = f === 110 ? 'sawtooth' : 'sine';
    o.frequency.value = f;
    o.start(t);
    o.connect(lp);
    return o;
  });
  const tremble = ctx.createOscillator();
  tremble.frequency.value = 7;
  const trembleDepth = ctx.createGain();
  trembleDepth.gain.value = 0.04;
  tremble.connect(trembleDepth).connect(g.gain);
  tremble.start(t);
  lp.connect(g).connect(out);
  return {
    stop() {
      const now = ctx.currentTime;
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(g.gain.value, now);
      g.gain.linearRampToValueAtTime(0.0001, now + 0.08);
      for (const o of [...voices, tremble]) o.stop(now + 0.1);
    },
  };
}
