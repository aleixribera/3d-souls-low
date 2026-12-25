import { LEVELS } from '../sim/content/levels.ts'
import { isFree, POWERS } from '../sim/content/powers.ts'
import { maxHp, maxStamina } from '../sim/player.ts'
import type { World } from '../sim/types.ts'
import { createWorld, goTo, offersBefore, PEALS, TOLLS } from '../sim/world.ts'
import { store } from './store.ts'
import { asTally, type Tally } from './tally.ts'

/** A solo run as it stood at the head of a floor or at a bell. `encounter` is the fight it goes on with, `rung` every toll so far: leaving buys none back. */
export interface Save { v: 3; seed: number; peal: number; depth: number; encounter: number; powers: string[]; tolls: number; rung: number; tally: Tally }

const KEY = 'run'

/** Reads a save, or gives nothing if any of it is damaged or from another version of the tower. */
export function asSave(v: unknown): Save | undefined {
  if (typeof v !== 'object' || v === null) return undefined
  const s = v as Partial<Save>, tally = asTally(s.tally)
  if (s.v !== 3 || !tally || ![s.seed, s.peal, s.depth, s.encounter, s.tolls, s.rung].every(Number.isInteger) || !Array.isArray(s.powers)) return undefined
  if (s.peal! < 0 || s.peal! >= PEALS) return undefined
  if (s.depth! < 0 || s.depth! >= LEVELS.length || s.tolls! < 0 || s.tolls! >= TOLLS || s.rung! < s.tolls!) return undefined
  // A run waits at the head of a floor or at one of its bells, and there is nothing to keep of one that has only begun.
  if (s.encounter! ? !LEVELS[s.depth!]!.encounters[s.encounter!]?.rest : !s.depth) return undefined
  // One power for every floor and every bell behind it, none more often than it can be had.
  if (s.powers.length !== offersBefore(s.depth!, s.encounter!).length || !s.powers.every((id, i) => typeof id === 'string' && Object.hasOwn(POWERS, id) && isFree(s.powers!.slice(0, i), id))) return undefined
  return { v: 3, seed: s.seed!, peal: s.peal!, depth: s.depth!, encounter: s.encounter!, powers: [...s.powers], tolls: s.tolls!, rung: s.rung!, tally }
}

export const saveOf = (world: World, tally: Tally): Save => ({ v: 3, seed: world.seed, peal: world.peal, depth: world.depth, encounter: world.head, powers: [...world.players[0]!.powers], tolls: world.tolls, rung: world.rung, tally: { ...tally } })

/** The run as it stood there. */
export function worldOf(save: Save): World {
  const world = createWorld(save.seed, 1, save.depth, save.peal)
  if (save.encounter) goTo(world, save.encounter)
  const p = world.players[0]!
  world.tolls = save.tolls
  world.rung = save.rung
  p.powers.push(...save.powers)
  p.hp = maxHp(p)
  p.stamina = maxStamina(p)
  return world
}

/** The one run that waits to be taken up again. It is replaced when another gets as far, and gone when it ends. */
export class SavedRun {
  private kept: Save | undefined = asSave(store.read(KEY))
  /** The run as it stood at the last bell: what is done after it does not count for one that is left. */
  private head: Save | undefined
  get waiting(): Save | undefined { return this.kept }

  /** The run on the screen is this one, taken up again; or a new one, which leaves the old one be until it gets somewhere. */
  follow(save: Save | undefined): void { this.head = save }

  /** A floor begins, or a rest is over. */
  land(world: World, tally: Tally): void { this.keep(saveOf(world, tally)) }

  /** The bell has rung. The third time the run stands at its last bell again, with its lives whole. */
  toll(world: World): void {
    if (this.head) this.keep({ ...this.head, tolls: world.tolls % TOLLS, rung: world.rung })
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
