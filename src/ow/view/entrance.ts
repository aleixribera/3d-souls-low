// A captain's entrance (finish-line row 13, STORY.md "How it is told"): when a named captain or a ring's boss shows
// himself, the camera turns to him for a moment while his name and his line come up, then hands back. Short and
// loud, over before it drags, and skippable: any deliberate press past the first moment ends it (a strike pressed
// just as it starts never eats it). The fight waits while it plays (alone; in co-op the card shows and play goes on).
//
// View code: the timing is pure (tested in tests/ow-music.cjs); main.ts moves the camera and holds the sim's clock.

/** How long each kind lasts (s): a ring's boss the first time, a ring's boss again, a captain the first time, again. */
export const ENTRANCE = { bossFirst: 3.4, bossAgain: 1.8, captainFirst: 2.0, captainAgain: 1.0,
  /** s from its start in which a press does not skip it */ guard: 0.35,
  /** s the camera takes to swing to the captain, and back to the player */ swingIn: 0.45, swingOut: 0.5 } as const;

export class Entrance {
  /** the captain's slot in the snapshot, or -1 when none plays */
  slot = -1;
  boss = false;
  t = 0;
  dur = 0;
  /** s left of the swing back to the player (the camera blends from the entrance's shot to the rig's) */
  out = 0;
  skipped = 0;
  played = 0;

  get on(): boolean { return this.slot >= 0; }

  /** A captain shows himself: `boss` if he is a ring's boss, `first` the first time the player meets him. */
  start(slot: number, boss: boolean, first: boolean): void {
    this.slot = slot; this.boss = boss; this.t = 0; this.out = 0; this.played++;
    this.dur = boss ? (first ? ENTRANCE.bossFirst : ENTRANCE.bossAgain) : (first ? ENTRANCE.captainFirst : ENTRANCE.captainAgain);
  }

  /** One frame: `pressed` if a key, button or tap went down this frame. Returns true while it still plays. */
  update(dt: number, pressed: boolean): boolean {
    if (this.slot < 0) { this.out = Math.max(0, this.out - dt); return false; }
    this.t += dt;
    if (pressed && this.t > ENTRANCE.guard) this.skipped++;
    if ((pressed && this.t > ENTRANCE.guard) || this.t >= this.dur) { this.out = ENTRANCE.swingOut * Math.min(1, this.t / ENTRANCE.swingIn); this.slot = -1; return false; }
    return true;
  }

  /** How far the camera is from the rig's shot toward the entrance's: 0 the rig's, 1 the entrance's (eased). */
  blend(): number {
    const k = this.slot >= 0 ? Math.min(1, this.t / ENTRANCE.swingIn) : this.out / ENTRANCE.swingOut;
    return k * k * (3 - 2 * k);
  }
}
