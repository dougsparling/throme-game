// Plays a recording back (record.mjs) in a page with the harness in it.
// The buttons go in as they were pressed, with the same seeds, and the game
// does the rest: nothing about where anybody was is in the recording.
export class Playback {
  constructor(run) {
    this.run = run;
    this.stretch = -1;
    this.strayed = null; // where it first differed from the recording
    this.over = false;
    this.gone = 0;       // ticks played, in all
  }
  async next() {
    const H = window.harness;
    if (this.stretch >= 0 && this.run.stretches[this.stretch + 1]) { const t = window.throme; t.save(); t.slots.save(0); }
    const r = this.run.stretches[++this.stretch];
    if (!r) { this.over = true; return; }
    await H.begin(r.seed, r.load ? 0 : null);
    this.at = 0;        // the entry of the log to come
    this.wait = 0;      // ticks until it
    this.check = 0;
    this.now = [0, 128, 120];
  }
  // One tick. Returns false once the stretch is over: then `next`.
  tick(draw = false) {
    const H = window.harness, r = this.run.stretches[this.stretch];
    if (H.ticks >= r.ticks) return false;
    const e = r.log[this.at];
    if (e && this.wait === e[0]) { this.now = [e[1], e[2], e[3]]; this.at++; this.wait = 0; }
    H.raw(...this.now, draw);
    this.wait++;
    this.gone++;
    const c = r.checks[this.check];
    if (c && H.ticks === c[0]) { this.check++; if (H.hash() !== c[1] && !this.strayed) this.strayed = { stretch: this.stretch, tick: H.ticks, mode: window.throme.mode }; }
    return true;
  }
}
