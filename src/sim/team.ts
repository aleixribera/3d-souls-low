import { createPlayer, maxHp } from './player.ts'
import type { Player, World } from './types.ts'
import { choosePower, place, present, threeFor } from './world.ts'

/** Players coming and going in the middle of a run. A seat, with its powers, is kept for whoever left it. */

export const SEATS = 4

/** A new player, with as many powers as the floors the team has been through. */
export function join(world: World): Player {
  const id = world.players.length, p = createPlayer(id, 0, 0, 0, 0)
  world.players.push(p)
  world.offers.push([])
  for (let i = 0; i < world.depth; i++) p.powers.push(...threeFor(world, p).slice(0, 1))
  p.away = true
  p.hp = maxHp(p)
  comeBack(world, p)
  return world.players[id]!
}

/** Out of the run, but not forgotten. Nobody waits for the power they had not chosen. */
export function leave(world: World, p: Player): void {
  if (p.away) return
  p.away = true
  const [first] = world.offers[p.id] ?? []
  if (first) choosePower(world, p.id, first)
}

/** Back at the edge of the fight, no better off than when they left: leaving is no way to heal or to stand up. */
export function comeBack(world: World, p: Player): void {
  if (!p.away) return
  p.away = false
  const { hp, stamina, state } = p, mates = present(world).filter((x) => x !== p && x.state !== 'down')
  const down = world.awake && state === 'down' || world.wiped >= 0
  const mate = world.awake ? undefined : mates[0]
  place(world, p.id, mate ?? (world.encounter || world.awake ? world.level.encounters[world.encounter]!.back : world.level.start))
  const back = world.players[p.id]!
  if (world.awake) {
    back.hp = Math.min(hp, maxHp(back))
    back.stamina = stamina
  }
  if (down) { back.state = 'down'; back.hp = 0 }
}
