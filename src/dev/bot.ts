import { FOES } from '../sim/content/foes.ts'
import { PLAYER } from '../sim/content/strikes.ts'
import { attackOf, isOpen, isUnder } from '../sim/blows.ts'
import { groundAt } from '../sim/ground.ts'
import { random } from '../sim/math.ts'
import { idle } from '../sim/world.ts'
import type { Blow, Encounter, Input, World } from '../sim/types.ts'

interface Style {
  /** Attacks whether or not the foe is open. */
  mash?: boolean
  /** Defends against blows. Timing misses by up to `error` seconds either way; `nerve` is the chance it reacts at all. */
  error?: number
  nerve?: number
  /** Deflects, or only dashes. */
  dashOnly?: boolean
}

/** The players the reports and the browser scripts use. */
export const STYLES: Record<string, Style> = {
  'only attacks': { mash: true },
  'new player': { error: 0.16, nerve: 0.7 },
  'learning': { error: 0.11, nerve: 0.9 },
  'skilled': { error: 0.06, nerve: 0.97 },
  'perfect': { error: 0 },
  'only dashes': { error: 0.08, nerve: 0.95, dashOnly: true },
}

/** A scripted player. It sees only what a person can: where foes are and how far along their swing is. */
export function createBot(style: Style, seed: number): (world: World, me?: number) => Input {
  const rng = { seed }
  let planned = '', at = 0, react = true, pressed = 0, stairs = ''
  return (world, me = 0) => {
    const input = idle(), p = world.players[me]!
    const foe = world.foes.find((f) => f.id === p.target)
    const goal = foe ?? (world.awake ? world.foes.find((f) => f.state !== 'dead' && f.state !== 'wait') : undefined)
    // Left behind on a floor above the fight: walk the level to it, not straight through the wall.
    const above = goal ? p.y - goal.y > 2 : false
    if (!goal || above) {
      const e = above ? next(world, p) : world.level.encounters[world.encounter]!, way = `${world.depth} ${e.x} ${e.z}`
      // The head of its stairs first, then the fight itself.
      if (Math.hypot(e.back.x - p.x, e.back.z - p.z) < 1.5) stairs = way
      steer(input, p, stairs === way ? e : e.back, 1)
      return input
    }
    pressed++
    const attacker = world.foes.find((f) => f.state === 'attack' && threat(f, p))
    if (attacker && !style.mash) {
      const a = attackOf(attacker)!, i = a.blows.findIndex((b) => attacker.t < b.t + 0.02 + delay(b, attacker, p))
      const blow = a.blows[i]
      if (blow) {
        const key = `${attacker.id}:${attacker.last}:${i}:${world.tick - Math.round(attacker.t * 60)}`
        const reach = delay(blow, attacker, p)
        if (key !== planned) {
          planned = key
          at = blow.t + reach - 0.09 + (random(rng) * 2 - 1) * (style.error ?? 0)
          react = random(rng) < (style.nerve ?? 1)
        }
        if (react && attacker.t >= at && attacker.t < at + 0.12) {
          if (blow.red || style.dashOnly) {
            input.dash = true
            const side = blow.shape.type === 'wave' ? 0 : 1
            const dx = attacker.x - p.x, dz = attacker.z - p.z, d = Math.hypot(dx, dz) || 1
            input.mx = side ? dz / d : dx / d
            input.mz = side ? -dx / d : dz / d
          } else input.guard = true
          return input
        }
        if (attacker.t < at && at - attacker.t < 0.5) return input
      }
    }
    const d = Math.hypot(goal.x - p.x, goal.z - p.z) - FOES[goal.kind]!.radius
    const reach = goal.state === 'broken' ? PLAYER.finish.reach - 0.3 : 3.2
    if (d > reach) steer(input, p, goal, 1)
    else if (!style.mash && FOES[goal.kind]!.bronze && !isOpen(goal)) return input
    else if (style.mash || isOpen(goal) || p.edge > 0 || (goal.state === 'stalk' && !isUnder(goal) && goal.rest > 0.45)) input.light = pressed % 8 < 4 && (style.mash || p.stamina > 25)
    return input
  }
}

/** The first fight on the way down that is still below this player. */
function next(world: World, p: { y: number }): Encounter {
  const { encounters } = world.level
  return encounters.slice(0, world.encounter).find((e) => groundAt(world.level, e.x, e.z) < p.y - 0.5) ?? encounters[world.encounter]!
}

/** How long after it lands a blow gets to the player: only a wave has to travel. */
function delay(blow: Blow, f: { x: number; z: number }, p: { x: number; z: number }): number {
  return blow.shape.type === 'wave' ? Math.max(0, Math.hypot(p.x - f.x, p.z - f.z) - 1.8) / blow.shape.speed : 0
}

function threat(f: { x: number; z: number }, p: { x: number; z: number }): boolean {
  return Math.hypot(f.x - p.x, f.z - p.z) < 15
}

function steer(input: Input, p: { x: number; z: number }, to: { x: number; z: number }, k: number): void {
  const dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz) || 1
  input.mx = (dx / d) * k
  input.mz = (dz / d) * k
}
