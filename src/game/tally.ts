import type { Event, World } from '../sim/types.ts'
import { moves } from '../sim/world.ts'

/** What a player did in a run. `ticks` leaves out the falls, so nobody is hurried over the choice of a power. */
export interface Tally { ticks: number; deflects: number; hurts: number }

export const newTally = (): Tally => ({ ticks: 0, deflects: 0, hurts: 0 })

/** Counts one step of the run for player `me`. */
export function count(tally: Tally, world: World, events: readonly Event[], me: number): void {
  if (moves(world)) tally.ticks++
  for (const e of events) {
    if (!('player' in e) || e.player !== me) continue
    if (e.type === 'deflect') tally.deflects++
    else if (e.type === 'hurt') tally.hurts++
  }
}

/** A tally that came from outside this program, or nothing if it is not one. */
export function asTally(v: unknown): Tally | undefined {
  if (typeof v !== 'object' || v === null) return undefined
  const { ticks, deflects, hurts } = v as Record<keyof Tally, unknown>, all = [ticks, deflects, hurts]
  return all.every((n) => Number.isInteger(n) && (n as number) >= 0) ? { ticks, deflects, hurts } as Tally : undefined
}

export interface Best extends Tally { tolls: number }

/** The best of every number, each from whichever finished run had it. */
export function better(best: Best | undefined, now: Best): Best {
  if (!best) return now
  return { ticks: Math.min(best.ticks, now.ticks), deflects: Math.max(best.deflects, now.deflects), hurts: Math.min(best.hurts, now.hurts), tolls: Math.min(best.tolls, now.tolls) }
}

export function asBest(v: unknown): Best | undefined {
  const t = asTally(v), tolls = t && (v as Best).tolls
  return t && Number.isInteger(tolls) && tolls! >= 0 && tolls! < 3 ? { ...t, tolls: tolls! } : undefined
}

/** Minutes and seconds. */
export const clock = (ticks: number): string => { const s = Math.floor(ticks / 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }
