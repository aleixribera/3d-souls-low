import { DT, type Event, type Input, type World } from '../sim/types.ts'
import { step } from '../sim/world.ts'

/** Runs the rules at their fixed step under a display of any speed. */
export class Session {
  world: World
  /** 1 is normal; a killing blow slows it. */
  speed = 1
  /** Where the display is between the last step and the next, 0 to 1. */
  between = 0
  private owed = 0
  private frozen = 0

  constructor(world: World) { this.world = world }

  /** Holds everything still for a moment: the weight of a blow. */
  freeze(seconds: number): void { this.frozen = Math.max(this.frozen, seconds) }

  /** `after` runs once per step, with what happened in it. Says whether there was a step at all. */
  advance(dt: number, input: Input, after: (events: Event[]) => void): boolean {
    if (this.frozen > 0) {
      this.frozen -= dt
      return false
    }
    this.owed = Math.min(this.owed + dt * this.speed, DT * 5)
    const stepped = this.owed >= DT
    while (this.owed >= DT) {
      this.owed -= DT
      step(this.world, [input])
      after(this.world.events)
      if (this.frozen > 0) { this.owed = 0; break }
    }
    this.between = this.owed / DT
    return stepped
  }
}
