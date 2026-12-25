import { DT, type Trap, type World } from './types.ts'

/** Where a trap is and what it does at a moment follows from the clock alone, so there is nothing of it to save or send. */

/** A burst shows itself this long before it comes, and touches for this long. */
export const WARN = 1.15
const BURST = 0.16

/** How far a swinging bell is along its line, in metres from the middle. */
const swung = (trap: Trap, time: number): number => Math.sin(((time + trap.at) / trap.period) * Math.PI * 2) * trap.reach

/** Seconds into its round. */
export const roundOf = (trap: Trap, time: number): number => (time + trap.at) % trap.period

export function placeOf(trap: Trap, time: number): { x: number; z: number } {
  if (trap.kind === 'burst') return trap
  const s = swung(trap, time)
  return { x: trap.x + Math.sin(trap.yaw) * s, z: trap.z + Math.cos(trap.yaw) * s }
}

/** Does it touch a body that is here, `radius` thick? */
export function trapTouches(trap: Trap, time: number, x: number, z: number, radius: number): boolean {
  if (trap.kind === 'burst') { const t = roundOf(trap, time) - WARN; if (t < 0 || t > BURST) return false }
  const at = placeOf(trap, time)
  return Math.hypot(at.x - x, at.z - z) < trap.r + radius
}

/** The traps that go: those of the fight ahead or under way. The rest have stopped, or have not begun. */
export const trapsOf = (world: World): Trap[] => (world.stage === 'play' ? world.level.traps ?? [] : []).filter((t) => t.encounter === world.encounter)

export const clock = (world: World): number => world.tick * DT
