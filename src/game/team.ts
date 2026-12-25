import { install, packPlayer, type FromClient, type FromServer, type State } from '../net/wire.ts'
import { apply, landFoeBlows, landTraps } from '../sim/blows.ts'
import { DT, type Deed, type Event, type Input, type World } from '../sim/types.ts'
import { createWorld, idle, mend, separate, stepOwn } from '../sim/world.ts'
import type { Runner } from './session.ts'

/** Steps without a word from the server before the player's own stops too. */
const LOST = 60

/**
 * A run shared over the network, as one of its players sees it. The server moves the foes and the run; this machine
 * moves its own player and judges every blow against them, on what is on this screen. What it did to foes is done here
 * at once, told to the server, and done again on top of each state that does not have it yet.
 */
export class TeamSession implements Runner {
  readonly shared = true
  readonly world: World = createWorld(0, 0)
  me = -1
  speed = 1
  between = 0
  /** The state it plays with; a new number is a new run. */
  run = 0
  private readonly send: (m: FromClient) => void
  private readonly waiting: { state: State; ack: number }[] = []
  /** Told to the server and not yet in its state. */
  private pending: { n: number; deeds: Deed[] }[] = []
  private n = 0
  private owed = 0
  private frozen = 0
  private quiet = 0
  /** The line is up and the server has said which seat is this one's. */
  private seated = false
  /** The next state is the first of this line, and says all there is. */
  private fresh = false
  private readonly spare = { least: Infinity, steps: 0 }
  /** Per foe, the last attack, blow and break that were shown. */
  private readonly shown = new Map<number, { attacks: number; breaks: number; blows: Set<number> }>()

  constructor(send: (m: FromClient) => void) { this.send = send }

  /** Whether there is a world to show yet. */
  get ready(): boolean { return this.run > 0 }
  get lost(): boolean { return !this.seated || this.quiet > LOST }

  freeze(seconds: number): void { this.frozen = Math.max(this.frozen, seconds * 0.6) }
  choose(id: string): void { this.send({ choose: id }) }
  again(): void { this.send({ again: true }) }

  receive(message: FromServer): void {
    if ('hello' in message) {
      // A seat, or the same one again: nothing from the old line counts. What is on the screen stays until there is more.
      this.me = message.hello.seat
      this.waiting.length = this.pending.length = 0
      this.fresh = true
      this.n = this.quiet = 0
      this.seated = true
    } else if ('state' in message) this.waiting.push(message)
  }

  /** The line is dead: what is on the screen stands still until there is a new one. */
  cut(): void { this.seated = false }

  advance(dt: number, input: Input, after: (events: Event[]) => void): boolean {
    if ((this.frozen -= dt) > 0) return false
    this.owed = Math.min(this.owed + dt, DT * 8)
    const stepped = this.owed >= DT
    while (this.owed >= DT) {
      this.owed -= DT
      this.step(input, after)
    }
    this.between = this.owed / DT
    return stepped
  }

  /** One step. Public for the tests, which have their own clock. */
  step(input: Input, after: (events: Event[]) => void): void {
    const { world } = this, told: Event[] = []
    const due = this.due()
    this.quiet = due ? 0 : this.quiet + 1
    if (this.lost) return
    world.events.length = world.deeds.length = 0
    const mine = this.run && !this.fresh ? world.players[this.me] : undefined
    if (mine) stepOwn(world, mine, mine.state === 'down' ? idle() : input)
    for (let i = 0; i < due; i++) this.enter(this.waiting.shift()!, told)
    const me = world.players[this.me]
    if (!me || this.fresh) return
    if (world.stage === 'play' || world.stage === 'fallen') separate(world, [me])
    const own = world.events.filter((e) => e.type !== 'broken' && e.type !== 'blow')
    this.send({ step: { n: ++this.n, r: this.run, p: packPlayer(me), d: [...world.deeds], e: own.filter((e) => e.type !== 'finished') } })
    if (world.deeds.length) this.pending.push({ n: this.n, deeds: [...world.deeds] })
    after([...own, ...told, ...this.starts()])
  }

  /** How many states to take: one a step, none if none came, more when the line has caught up and the wait is needless. */
  private due(): number {
    const { waiting, spare } = this, left = waiting.length - 1
    if (left < 0) return 0
    if (left > 20) return left - 1
    spare.least = Math.min(spare.least, left)
    if (left > 5) return 2
    if (++spare.steps < 90) return 1
    const extra = spare.least >= 2 ? 1 : 0
    spare.steps = 0
    spare.least = Infinity
    return 1 + extra
  }

  private enter({ state, ack }: { state: State; ack: number }, told: Event[]): void {
    const { world, me } = this, events = world.events
    if (state.r !== this.run) {
      this.run = state.r
      this.shown.clear()
      this.fresh = true
    }
    if (this.fresh) this.pending.length = world.deeds.length = world.players.length = 0
    this.fresh = false
    install(world, state, me)
    this.pending = this.pending.filter((x) => x.n > ack)
    const known = events.length
    for (const { deeds } of this.pending) for (const d of deeds) apply(world, d)
    for (const d of world.deeds) apply(world, d)
    events.length = known
    for (const e of state.events) {
      if (e.type === 'cleared' || e.type === 'rest') mend(world.players[me]!)
      if (e.type === 'rest') world.players[me]!.vx = world.players[me]!.vz = 0
      // What this player did was shown when they did it.
      if (!('player' in e && e.player === me) && e.type !== 'attack' && e.type !== 'broken') told.push(e)
    }
    const own = world.players[me]!
    if (world.stage === 'play') { landFoeBlows(world, [own]); landTraps(world, [own]) }
  }

  /** Attacks, blows and breaks as this screen comes to them, each of them once. */
  private starts(): Event[] {
    const out: Event[] = []
    for (const foe of this.world.foes) {
      let was = this.shown.get(foe.id)
      if (!was) this.shown.set(foe.id, was = { attacks: foe.attacks, breaks: foe.breaks, blows: new Set() })
      if (foe.attacks > was.attacks) {
        was.attacks = foe.attacks
        was.blows.clear()
        if (foe.attack) out.push({ type: 'attack', foe: foe.id, attack: foe.attack })
      }
      if (foe.breaks > was.breaks) { was.breaks = foe.breaks; out.push({ type: 'broken', foe: foe.id }) }
    }
    for (const e of this.world.events) {
      if (e.type !== 'blow') continue
      // Of several states in one step, a later one may have taken the foe away.
      const blows = this.shown.get(e.foe)?.blows
      if (blows && !blows.has(e.index)) { blows.add(e.index); out.push(e) }
    }
    return out
  }
}
