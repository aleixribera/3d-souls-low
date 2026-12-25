import { believe, isStill, packWorld, read, type FromServer, type Step } from '../src/net/wire.ts'
import { apply } from '../src/sim/blows.ts'
import { comeBack, join, leave, SEATS } from '../src/sim/team.ts'
import type { Event, World } from '../src/sim/types.ts'
import { choosePower, createWorld, open, present, retake, stepTeam } from '../src/sim/world.ts'

/**
 * One team in one tower. It has no sockets and no clock, so a test can put it through any order of events.
 *
 * What must never happen:
 *  1. a blow a player deflected or dashed on their own screen costs them health;
 *  2. a deed counts twice, or one from a life or a run that is over counts at all;
 *  3. a toll rings while someone stands, or twice for one fall;
 *  4. leaving and coming back heals, lifts, or loses a seat or a power;
 *  5. the run waits for someone who is not there.
 */

type Send = (text: string) => void

export interface Seat {
  readonly token: string
  readonly id: number
  send: Send | undefined
  inbox: Step[]
  /** The last of its steps the world has. */
  ack: number
  /** Ticks since it was last heard. */
  silent: number
  /** It has seen the state before the next one. */
  informed: boolean
}

/** Ticks without a word before a player counts as away, and before their seat may go to someone new. */
const SILENT = 90
const HELD = 60 * 120
/** Seconds to choose a power before the first is taken for you. */
const CHOOSE = 25

export class Room {
  world: World
  readonly seats: Seat[] = []
  readonly name: string
  private run = 1
  /** The foes that have not changed since everyone was told of them: their id says enough. */
  private still = new Set<number>()
  private readonly token: () => string
  private readonly seed: () => number

  constructor(name: string, seed: () => number, token: () => string) {
    this.name = name
    this.seed = seed
    this.token = token
    this.world = createWorld(seed(), 0)
  }

  get players(): number { return present(this.world).length }
  /** Nobody is here, and nobody who was may still come back. */
  get over(): boolean { return this.seats.every((s) => !s.send && s.silent > HELD) }

  /** Sits someone down: in their own seat if they have its token, in a new one, or in one long left. */
  enter(send: Send, token?: string): Seat | undefined {
    let seat = token ? this.seats.find((s) => s.token === token) : undefined
    if (!seat && this.seats.length < SEATS) {
      seat = { token: this.token(), id: join(this.world).id, send, inbox: [], ack: 0, silent: 0, informed: false }
      this.seats.push(seat)
    }
    if (!seat) {
      const at = this.seats.findIndex((s) => !s.send && s.silent > HELD)
      if (at < 0) return undefined
      seat = this.seats[at] = { ...this.seats[at]!, token: this.token() }
    }
    // The same person twice (a page reloaded before the old line was known dead): the new line is theirs.
    leave(this.world, this.world.players[seat.id]!)
    Object.assign(seat, { send, inbox: [], ack: 0, silent: 0, informed: false })
    comeBack(this.world, this.world.players[seat.id]!)
    this.tell(seat, { hello: { tower: this.name, seat: seat.id, token: seat.token } })
    return seat
  }

  /** The line of `send` is dead. If the seat has another by now, that one stays. */
  drop(seat: Seat, send: Send): void {
    if (seat.send !== send) return
    seat.send = undefined
    leave(this.world, this.world.players[seat.id]!)
  }

  receive(seat: Seat, text: string): void {
    const m = read(text)
    if (!m) return
    seat.silent = 0
    comeBack(this.world, this.world.players[seat.id]!)
    if ('step' in m) seat.inbox.push(m.step)
    else if ('choose' in m) choosePower(this.world, seat.id, m.choose)
    else if ('again' in m && (this.world.stage === 'over' || this.world.stage === 'won')) this.again()
  }

  /** From the last bell if the run was lost, from the top if it was won. */
  private again(): void {
    if (this.world.stage === 'over') return retake(this.world)
    const { players } = this.world
    this.run++
    this.still.clear()
    this.world = createWorld(this.seed(), players.length)
    players.forEach((old, i) => { this.world.players[i]!.away = old.away })
  }

  tick(): void {
    const { world } = this, told: Event[] = []
    for (const seat of this.seats) if (seat.silent++ > SILENT) leave(world, world.players[seat.id]!)
    if (!present(world).length) return
    open(world)
    for (const seat of this.seats) {
      for (const step of seat.inbox) this.take(seat, step, told)
      seat.inbox.length = 0
    }
    stepTeam(world)
    if ((world.stage === 'falling' || world.stage === 'rest') && world.t > CHOOSE) for (const p of world.players) this.hurry(p.id)
    told.push(...world.events)
    const some = JSON.stringify(packWorld(world, this.run, told, this.still))
    for (const seat of this.seats) {
      if (!seat.send) continue
      seat.send(`{"ack":${seat.ack},"state":${seat.informed ? some : JSON.stringify(packWorld(world, this.run, told))}}`)
      seat.informed = true
    }
    this.still = new Set(world.foes.filter(isStill).map((f) => f.id))
  }

  private take(seat: Seat, step: Step, told: Event[]): void {
    if (step.n <= seat.ack) return
    seat.ack = step.n
    if (step.r !== this.run) return
    const p = this.world.players[seat.id]!
    if (step.p[12] !== p.life) return
    for (const deed of step.d) apply(this.world, { ...deed, by: seat.id })
    believe(p, step.p)
    for (const e of step.e) told.push({ ...e, player: seat.id } as Event)
  }

  private hurry(id: number): void {
    const [first] = this.world.offers[id] ?? []
    if (first) choosePower(this.world, id, first)
  }

  private tell(seat: Seat, message: FromServer): void { seat.send?.(JSON.stringify(message)) }
}
