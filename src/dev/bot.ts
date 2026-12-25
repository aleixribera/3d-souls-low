import { FOES } from '../sim/content/foes.ts'
import { PLAYER } from '../sim/content/strikes.ts'
import { ARTS } from '../sim/content/arts.ts'
import { artOf } from '../sim/content/powers.ts'
import { attackOf, isAbsent, isOpen, isUnder, MUZZLE } from '../sim/blows.ts'
import { groundAt, heightAt, isOnFloor, isThere } from '../sim/ground.ts'
import { random, turn, yawOf } from '../sim/math.ts'
import { maxHp } from '../sim/player.ts'
import { clock, placeOf, roundOf, trapsOf, trapTouches, WARN } from '../sim/trap.ts'
import { idle } from '../sim/world.ts'
import type { Blow, Encounter, Floor, Foe, Input, Player, World } from '../sim/types.ts'

interface Style {
  /** Attacks whether or not the foe is open. */
  mash?: boolean
  /** Defends against blows. Timing misses by up to `error` seconds either way; `nerve` is the chance it reacts at all. */
  error?: number
  nerve?: number
  /** Deflects, or only dashes. */
  dashOnly?: boolean
  /** What it adds to its misses, and takes from its nerve, at a blow it has never seen; both halve with every `sights` times it does. */
  fresh?: { error: number; nerve: number; sights: number }
  /** Seconds before it makes use of an opening. */
  slow?: number
}

/** The players the reports and the browser scripts use. */
export const STYLES: Record<string, Style> = {
  'only attacks': { mash: true },
  'new player': { error: 0.16, nerve: 0.7 },
  'learning': { error: 0.11, nerve: 0.9 },
  'skilled': { error: 0.06, nerve: 0.97 },
  'perfect': { error: 0 },
  // Good with games, and here for the first time. What it learns of a blow it keeps for the whole tower.
  'first time': { error: 0.1, nerve: 0.92, fresh: { error: 0.15, nerve: 0.3, sights: 4 }, slow: 0.25 },
  'only dashes': { error: 0.08, nerve: 0.95, dashOnly: true },
}

/** A scripted player. It sees only what a person can: where foes are and how far along their swing is. */
export function createBot(style: Style, seed: number): (world: World, me?: number) => Input {
  const rng = { seed }, seen: Record<string, number> = {}
  let open = 0
  let planned = '', at = 0, react = true, pressed = 0, stairs = ''
  return (world, me = 0) => {
    const input = idle(), p = world.players[me]!
    const foe = world.foes.find((f) => f.id === p.target)
    const goal = foe ?? (world.awake ? world.foes.find((f) => f.of === world.encounter && !isAbsent(f)) : undefined)
    // Left behind on a floor above the fight: walk the level to it, not straight through the wall.
    const above = goal ? p.y - goal.y > 2 : false
    if (!goal || above) {
      const e = above ? next(world, p) : world.level.encounters[world.encounter]!, way = `${world.depth} ${e.x} ${e.z}`, rest = world.rested ? undefined : e.rest
      // The bell before it if there is one, the head of its stairs, then the fight itself.
      const on = world.level.rooms ? world.level.floors.findLastIndex((f) => isThere(f, world.encounter) && Math.abs(heightAt(f, p.x, p.z) - p.y) < 1 && isOnFloor(f, p.x, p.z, 0.25)) : -1
      if (on >= 0) {
        // Along a long way: the bell if this is its room, else the middle of whatever comes next.
        const at = rest && isOnFloor(world.level.floors[on]!, rest.x, rest.z) ? rest : middle(world.level.floors[Math.min(on + 1, world.level.floors.length - 1)]!)
        steer(world, input, p, at, 1)
        return input
      }
      if (Math.hypot(e.back.x - p.x, e.back.z - p.z) < 1.5) stairs = way
      steer(world, input, p, rest ?? (stairs === way ? e : e.back), 1)
      return input
    }
    pressed++
    open = isOpen(goal) || p.edge > 0 ? open + 1 : 0
    if (!style.mash && dodge(world, p, input, 0.14 - (style.error ?? 0) * 0.5)) return input
    if (!style.mash && wantsArt(world, p, goal)) { input.art = pressed % 4 < 2; return input }
    // Of several, the one whose blow comes first.
    const attacker = world.foes.filter((f) => f.state === 'attack' && threat(f, p)).sort((a, b) => soon(a, p) - soon(b, p))[0]
    if (attacker && !style.mash) {
      const a = attackOf(attacker)!, i = coming(attacker, p)
      const blow = a.blows[i]
      if (blow) {
        const key = `${attacker.id}:${attacker.last}:${i}:${world.tick - Math.round(attacker.t * 60)}`
        const reach = delay(blow, attacker, p)
        if (key !== planned) {
          planned = key
          const known = `${attacker.kind} ${a.id} ${i}`, { fresh } = style
          const strange = fresh ? 0.5 ** ((seen[known] ?? 0) / fresh.sights) : 0
          seen[known] = (seen[known] ?? 0) + 1
          at = blow.t + reach - 0.09 + (random(rng) * 2 - 1) * ((style.error ?? 0) + strange * (fresh?.error ?? 0))
          react = random(rng) < (style.nerve ?? 1) - strange * (fresh?.nerve ?? 0)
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
    if (d > reach) steer(world, input, p, goal, 1)
    // A door is not cut through: round it, or a heavy blow.
    else if (FOES[goal.kind]!.shield && !isOpen(goal) && Math.abs(turn(goal.yaw, yawOf(p.x - goal.x, p.z - goal.z))) < 1) input.heavy = pressed % 60 < 4 && p.stamina > 45 && !attacker
    else if (!style.mash && FOES[goal.kind]!.bronze && !isOpen(goal)) return input
    else if (style.mash || open > (style.slow ?? 0) * 60 || (goal.state === 'stalk' && !isUnder(goal) && goal.rest > 0.45)) input.light = pressed % 8 < 4 && (style.mash || p.stamina > 25)
    return input
  }
}

/** The first fight on the way down that is still below this player. */
function next(world: World, p: { y: number }): Encounter {
  const { encounters } = world.level
  return encounters.slice(0, world.encounter).find((e) => !world.level.rooms && groundAt(world.level, e.x, e.z) < p.y - 0.5) ?? encounters[world.encounter]!
}

/** Out of the way of what swings through the room or comes up through its floor. */
function dodge(world: World, p: Player, input: Input, early: number): boolean {
  const time = clock(world)
  for (const trap of trapsOf(world)) {
    if (trap.kind === 'burst') {
      const left = WARN - roundOf(trap, time), d = Math.hypot(p.x - trap.x, p.z - trap.z) || 0.1
      if (left < 0 || left > 0.75 || d > trap.r + 0.6) continue
      input.mx = (p.x - trap.x) / d
      input.mz = (p.z - trap.z) / d
      if (left < 0.1 && d < trap.r + 0.35) input.dash = true
      return true
    }
    if (!trapTouches(trap, time + early, p.x, p.z, 0.45)) continue
    // Through it, against its swing.
    const now = placeOf(trap, time), soon = placeOf(trap, time + 0.1)
    input.mx = (now.x - soon.x) / 0.1
    input.mz = (now.z - soon.z) / 0.1
    const d = Math.hypot(input.mx, input.mz) || 1
    input.mx /= d
    input.mz /= d
    input.dash = true
    return true
  }
  return false
}

const middle = ({ points }: Floor): At => ({ x: points.reduce((s, p) => s + p[0], 0) / points.length, z: points.reduce((s, p) => s + p[1], 0) / points.length })

/** Which blow of a foe's attack comes next for this player, or -1. */
const coming = (f: Foe, p: At): number => attackOf(f)!.blows.findIndex((b) => f.t < b.t + 0.02 + delay(b, f, p))
function soon(f: Foe, p: At): number {
  const i = coming(f, p)
  if (i < 0) return Infinity
  const b = attackOf(f)!.blows[i]!
  return b.t + delay(b, f, p) - f.t
}

/** Uses its art as soon as it would do something. */
function wantsArt(world: World, p: Player, goal: Foe): boolean {
  const art = ARTS[artOf(p.powers)]
  if (!art || p.art < 1 || p.state !== 'free') return false
  if (art.heal) return p.hp < maxHp(p) * 0.5
  if (art.still) return goal.state === 'attack'
  return Math.hypot(goal.x - p.x, goal.z - p.z) < (art.distance ?? art.reach ?? 3) * 0.7 && world.awake
}

/** How long after it lands a blow gets to the player: only what travels takes any. */
function delay({ shape }: Blow, f: At, p: At): number {
  const d = Math.hypot(p.x - f.x, p.z - f.z)
  return shape.type === 'wave' ? Math.max(0, d - 1.8) / shape.speed : shape.type === 'bolt' ? Math.max(0, d - MUZZLE - 0.5) / shape.speed : 0
}

interface At { x: number; z: number }

function threat(f: At, p: At): boolean {
  return Math.hypot(f.x - p.x, f.z - p.z) < 15
}

function steer(world: World, input: Input, p: { x: number; z: number }, to: { x: number; z: number }, k: number): void {
  const dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz) || 1
  let x = dx / d, z = dz / d
  // Round a column that stands in the way.
  for (const post of world.level.posts) {
    if (post.phase && post.phase > world.phase) continue
    const px = post.x - p.x, pz = post.z - p.z, ahead = px * x + pz * z, side = px * z - pz * x, need = post.r + 0.75
    if (ahead < 0 || ahead > Math.min(d, need + 1.2) || Math.abs(side) > need) continue
    const s = side > 0 ? -1 : 1
    x += z * s * 1.6
    z += -(dx / d) * s * 1.6
  }
  const long = Math.hypot(x, z) || 1
  input.mx = (x / long) * k
  input.mz = (z / long) * k
}
