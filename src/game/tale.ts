import type { PerspectiveCamera } from 'three'
import type { PlayerActor } from '../view/actors.ts'
import type { Effects } from '../view/effects.ts'
import type { Tower } from '../view/place.ts'
import { inkUniforms } from '../view/ink.ts'
import type { Stage } from '../view/stage.ts'
import type { Assets } from '../view/assets.ts'
import type { Hud } from '../ui/hud.ts'
import type { World } from '../sim/types.ts'
import type { Sound } from './sound.ts'

/** What a scene has to work with. */
export interface Company {
  readonly eye: PerspectiveCamera
  readonly stage: Stage
  readonly assets: Assets
  readonly tower: Tower
  readonly effects: Effects
  readonly sound: Sound
  readonly hud: Hud
  readonly world: World
  /** Everyone who is in the run, the player on this screen first. */
  readonly bodies: readonly PlayerActor[]
  /** One frame of the fall between floors. */
  fall(dt: number): void
  /** One frame of everyone in the run, waiting where they are; the foes only if `foes` says so. */
  wait(dt: number, foes: boolean): void
  /** The camera as it will stand behind the player when they take over. */
  behind(dt: number): void
}

/** A scene the game plays by itself. */
export interface Tale {
  /** Moves it on. Says whether it is over. */
  update(dt: number): boolean
  /** Goes to its last picture at once. */
  skip(): void
  /** Takes away all it brought. */
  leave(): void
}

type At = readonly [x: number, y: number, z: number]
/** The camera glides from one place to another, and its look from one point to another, until second `until`. */
export interface Shot { until: number; from: At; to: At; look: At; lookTo?: At }

const mix = (a: At, b: At, k: number): [number, number, number] => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]

export function film(eye: PerspectiveCamera, shots: readonly Shot[], t: number, begins = 0): void {
  let i = 0
  while (i < shots.length - 1 && t >= shots[i]!.until) i++
  const { until, from, to, look, lookTo = look } = shots[i]!, start = i ? shots[i - 1]!.until : begins
  const x = Math.max(0, Math.min(1, (t - start) / (until - start)))
  // It is already moving when the picture begins, and only comes to rest at the end.
  const k = x * (1.6 - 0.6 * x)
  eye.position.set(...mix(from, to, k))
  eye.lookAt(...mix(look, lookTo, k))
  // Nobody to keep in sight here: only what is right before the eye thins out.
  inkUniforms.uSubject.value.copy(eye.position).y += 0.5
}

/** Things that happen at their second, each once. */
export class Cues {
  private next = 0
  private readonly list: readonly (readonly [at: number, run: () => void])[]
  constructor(list: readonly (readonly [at: number, run: () => void])[]) { this.list = list }
  until(t: number): void { while (this.next < this.list.length && t >= this.list[this.next]![0]) this.list[this.next++]![1]() }
  /** Nothing up to `t` happens any more. */
  pass(t: number): void { while (this.next < this.list.length && t >= this.list[this.next]![0]) this.next++ }
}
