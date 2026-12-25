import { LEVELS } from '../sim/content/levels.ts'
import { POWERS } from '../sim/content/powers.ts'
import { maxHp, maxStamina } from '../sim/player.ts'
import type { World } from '../sim/types.ts'
import { createWorld, PEALS, TOLLS } from '../sim/world.ts'
import { store } from './store.ts'
import { asTally, type Tally } from './tally.ts'

/** A solo run at the head of a floor. The tolls are the ones heard so far, on this floor too: leaving buys none back. */
export interface Save { v: 1; seed: number; peal: number; depth: number; powers: string[]; tolls: number; tally: Tally }

const KEY = 'run'

/** Reads a save, or gives nothing if any of it is damaged or from another version of the tower. */
export function asSave(v: unknown): Save | undefined {
  if (typeof v !== 'object' || v === null) return undefined
  const s = v as Partial<Save>, tally = asTally(s.tally)
  if (s.v !== 1 || !tally || !Number.isInteger(s.seed) || !Number.isInteger(s.peal) || !Number.isInteger(s.depth) || !Number.isInteger(s.tolls) || !Array.isArray(s.powers)) return undefined
  if (s.peal! < 0 || s.peal! >= PEALS) return undefined
  if (s.depth! < 1 || s.depth! >= LEVELS.length || s.tolls! < 0 || s.tolls! >= TOLLS) return undefined
  // One power for every floor behind it, none twice.
  if (s.powers.length !== s.depth || new Set(s.powers).size !== s.powers.length || !s.powers.every((id) => typeof id === 'string' && Object.hasOwn(POWERS, id))) return undefined
  return { v: 1, seed: s.seed!, peal: s.peal!, depth: s.depth!, powers: [...s.powers], tolls: s.tolls!, tally }
}

export const saveOf = (world: World, tally: Tally): Save => ({ v: 1, seed: world.seed, peal: world.peal, depth: world.depth, powers: [...world.players[0]!.powers], tolls: world.tolls, tally: { ...tally } })

/** The run as it stood at the head of its floor. */
export function worldOf(save: Save): World {
  const world = createWorld(save.seed, 1, save.depth, save.peal), p = world.players[0]!
  world.tolls = save.tolls
  p.powers.push(...save.powers)
  p.hp = maxHp(p)
  p.stamina = maxStamina(p)
  return world
}

/** The one run that waits to be taken up again. It is replaced when another gets as far, and gone when it ends. */
export class SavedRun {
  private kept: Save | undefined = asSave(store.read(KEY))
  /** The tally as it stood when the floor began: what is done on a floor that is left does not count. */
  private head: Save | undefined
  get waiting(): Save | undefined { return this.kept }

  /** The run on the screen is this one, taken up again; or a new one, which leaves the old one be until it gets somewhere. */
  follow(save: Save | undefined): void { this.head = save }

  /** A floor begins. */
  land(world: World, tally: Tally): void { this.keep(saveOf(world, tally)) }

  /** The bell has rung. The third time there is nothing left to take up. */
  toll(world: World): void {
    if (world.tolls >= TOLLS) this.end()
    else if (this.head) this.keep({ ...this.head, tolls: world.tolls })
  }

  /** This run is over, won or lost. A different one that waits still does. */
  end(): void {
    if (this.head) { this.kept = undefined; store.drop(KEY) }
    this.head = undefined
  }

  private keep(save: Save): void {
    this.head = this.kept = save
    store.set(KEY, JSON.stringify(save))
  }
}
