import { DT, type Event, type Input, type World } from '../sim/types.ts'
import { choosePower, step } from '../sim/world.ts'

/** A run as the game sees it, whether it is played here or shared over the network. */
export interface Runner {
  readonly world: World
  /** The player on this screen. */
  readonly me: number
  /** Others are in it: it does not wait while a menu is open. */
  readonly shared: boolean
  /** 1 is normal; a killing blow slows it. */
  speed: number
  /** Where the display is between the last step and the next, 0 to 1. */
  readonly between: number
  /** Holds everything still for a moment: the weight of a blow. */
  freeze(seconds: number): void
  /** `after` runs once per step, with what happened in it. Says whether there was a step at all. */
  advance(dt: number, input: Input, after: (events: Event[]) => void): boolean
  /** Takes one of the powers on offer. */
  choose(id: string): void
}

/** Runs the rules at their fixed step under a display of any speed. */
export class Session implements Runner {
  readonly shared = false
  readonly me = 0
  readonly world: World
  speed = 1
  between = 0
  private owed = 0
  private frozen = 0

  constructor(world: World) { this.world = world }

  freeze(seconds: number): void { this.frozen = Math.max(this.frozen, seconds) }
  choose(id: string): void { choosePower(this.world, 0, id) }

  advance(dt: number, input: Input, after: (events: Event[]) => void): boolean {
    const { world } = this
    if (this.frozen > 0) {
      this.frozen -= dt
      return false
    }
    this.owed = Math.min(this.owed + dt * this.speed, DT * 5)
    const stepped = this.owed >= DT
    while (this.owed >= DT) {
      this.owed -= DT
      step(world, [input])
      after(world.events)
      if (this.frozen > 0) { this.owed = 0; break }
    }
    this.between = this.owed / DT
    return stepped
  }
}
