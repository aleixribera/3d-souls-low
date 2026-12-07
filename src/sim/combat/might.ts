// Might, as in Shadow of War: the meter rises on landed blows, counters, perfect dodges and blows taken, and drains
// once a while passes with no gain. A full meter is spent whole on an Execution or a Might Blast.
//
// Simulation code: no DOM, no Three, no clock of its own (the caller steps it), so it runs the same in the page, in the
// server's shared simulation and, later, in a Worker.

export interface MightTuning {
  /** The full meter. */
  max: number;
  /** Seconds with no gain before it starts to drain. */
  decayWait: number;
  /** Drain per second once draining. */
  decay: number;
}

/** What a gain did: whether it filled the meter just now. */
export interface MightGain { value: number; filled: boolean }

export class MightMeter {
  value = 0;
  /** Seconds since the last gain. */
  idle = 0;
  private readonly tune: () => MightTuning;

  /** `tuning` is read on every call, so a live tuning change (the dev tools, a test) takes at once. */
  constructor(tuning: () => MightTuning) { this.tune = tuning; }

  get full(): boolean { return this.value >= this.tune().max; }

  /** Adds `n` (ignored unless positive); resets the drain's wait. */
  gain(n: number): MightGain | null {
    if (!(n > 0)) return null;
    const was = this.full;
    this.value = Math.min(this.tune().max, this.value + n);
    this.idle = 0;
    return { value: this.value, filled: !was && this.full };
  }

  /** One simulation step: the wait, then the drain. */
  step(dt: number): void {
    if (!(this.value > 0)) return;
    const T = this.tune();
    this.idle += dt;
    if (this.idle > T.decayWait) this.value = Math.max(0, this.value - T.decay * dt);
  }

  /** Spends the whole meter if it is full; false (and nothing spent) otherwise. */
  spend(): boolean {
    if (!this.full) return false;
    this.value = 0; this.idle = 0;
    return true;
  }

  reset(): void { this.value = 0; this.idle = 0; }
}
