import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createBot, STYLES } from '../src/dev/bot.ts'
import { TeamSession } from '../src/game/team.ts'
import { random } from '../src/sim/math.ts'
import type { Event, Input, World } from '../src/sim/types.ts'
import { BELFRY, LEVELS } from '../src/sim/content/levels.ts'
import { createWorld, idle, offersBefore } from '../src/sim/world.ts'
import { Room, type Seat } from '../server/room.ts'

/** A line that delays, unevenly, but keeps its order, as a WebSocket does. */
class Line {
  private readonly on: { at: number; text: string }[] = []
  private last = 0
  readonly take: (text: string) => void
  readonly delay: () => number
  constructor(delay: () => number, take: (text: string) => void) { this.delay = delay; this.take = take }
  put(now: number, text: string): void { this.on.push({ at: this.last = Math.max(this.last, now + this.delay()), text }) }
  run(now: number): void { while (this.on.length && this.on[0]!.at <= now) this.take(this.on.shift()!.text) }
}

/** One player's machine: the real session, a bot, and a line that can be cut. */
class Client {
  readonly team: TeamSession
  readonly events: Event[] = []
  token = ''
  asleep = false
  /** Presses nothing. */
  calm = false
  /** When its line was last made or it last woke. */
  since = 0
  private seat: Seat | undefined
  private up: Line | undefined
  private down: Line | undefined
  private send: ((text: string) => void) | undefined
  private readonly bot: (world: World, me?: number) => Input
  private readonly net: Net

  constructor(net: Net, style: string, seed: number) {
    this.net = net
    this.bot = createBot(STYLES[style]!, seed)
    this.team = new TeamSession((m) => this.up?.put(net.now, JSON.stringify(m)))
  }
  get on(): boolean { return this.up !== undefined }

  connect(): boolean {
    const { net } = this, down = new Line(net.delay, (text) => {
      const m = JSON.parse(text)
      if (m.hello) this.token = m.hello.token
      this.team.receive(m)
    })
    const send = (text: string): void => down.put(net.now, text), seat = net.room.enter(send, this.token || undefined)
    if (!seat) return false
    this.since = this.net.now
    this.seat = seat; this.send = send; this.down = down
    this.up = new Line(net.delay, (text) => { net.room.receive(seat, text); if (net.twice) net.room.receive(seat, text) })
    return true
  }
  /** The page loads again: a new line at once, and the old one is only known dead later. */
  reload(): void {
    const { seat, send, net } = this
    if (!seat || !send) return
    this.connect()
    net.later.push({ at: net.now + 40, run: () => net.room.drop(seat, send) })
  }
  cut(): void {
    if (!this.seat) return
    this.net.room.drop(this.seat, this.send!)
    this.seat = this.up = this.down = undefined
    this.team.cut()
  }
  run(): void {
    this.up?.run(this.net.now)
    this.down?.run(this.net.now)
    if (this.asleep || !this.on) return
    const { team } = this, p = team.world.players[team.me]
    const input = p && team.ready && !this.calm ? this.bot(team.world, team.me) : idle()
    team.step(input, (events) => this.events.push(...events.filter((e) => !('player' in e) || e.player === team.me)))
    const three = (team.world.stage === 'falling' || team.world.stage === 'rest') && team.world.offers[team.me]
    if (three && three.length && team.world.t > 1) { this.net.chosen++; team.choose(three[0]!) }
  }
}

/** The runs here begin on a short floor. */
const START = LEVELS.indexOf(BELFRY), FIGHTS = BELFRY.encounters, GIVEN = offersBefore(START, 0).length

class Net {
  now = 0
  chosen = 0
  later: { at: number; run: () => void }[] = []
  twice = false
  readonly room: Room
  readonly clients: Client[] = []
  readonly delay: () => number
  constructor(seed: number, delay: (rng: { seed: number }) => number, depth = START) {
    const rng = { seed }
    let tokens = 0
    this.room = new Room('t', () => seed, () => `token ${++tokens}`)
    this.room.world = createWorld(seed, 0, depth)
    this.delay = () => delay(rng)
  }
  add(style: string, seed: number): Client {
    const c = new Client(this, style, seed)
    this.clients.push(c)
    return c
  }
  tick(): void {
    this.now++
    this.later = this.later.filter((x) => (x.at > this.now ? true : (x.run(), false)))
    for (const c of this.clients) c.run()
    this.room.tick()
  }
}

/** 100 ms there and back, give or take a step. */
const lag = (rng: { seed: number }): number => 3 + Math.floor(random(rng) * 2)
const count = (c: Client, type: Event['type']): number => c.events.filter((e) => e.type === type).length

for (const size of [1, 2, 4]) test(`${size} good players finish the floor together over a line with 100 ms of lag`, () => {
  const net = new Net(size + 20, lag)
  for (let i = 0; i < size; i++) assert.ok(net.add('perfect', i).connect())
  while (net.room.world.depth === START && net.room.world.stage !== 'over' && net.now < 60 * 400) net.tick()
  assert.equal(net.room.world.depth, START + 1)
  assert.equal(net.room.world.tolls, 0)
  for (let i = 0; i < 60; i++) net.tick()
  for (const c of net.clients) {
    assert.ok(count(c, 'deflect') > 3, 'everyone deflected something')
    assert.ok(count(c, 'hurt') <= 6, `hurt ${count(c, 'hurt')} times: the lag eats deflects`)
    for (const type of ['wake', 'cleared', 'dead', 'land'] as const) assert.equal(count(c, type), { wake: FIGHTS.length, cleared: FIGHTS.length, dead: FIGHTS.flatMap((e) => e.foes).length, land: 1 }[type], type)
    assert.equal(c.team.world.players[c.team.me]!.powers.length, GIVEN + 1)
    assert.equal(c.team.world.depth, START + 1)
  }
})

test('two go down the whole first floor, resting at its bells', () => {
  const net = new Net(4, lag, 0), { encounters } = LEVELS[0]!, rests = encounters.filter((e) => e.rest).length
  for (let i = 0; i < 2; i++) net.add('perfect', i).connect()
  while (net.room.world.depth === 0 && net.now < 60 * 1500) net.tick()
  for (let i = 0; i < 60; i++) net.tick()
  for (const c of net.clients) {
    assert.deepEqual([count(c, 'rest'), count(c, 'cleared'), count(c, 'land'), c.team.world.depth], [rests, encounters.length, 1, 1])
    assert.equal(c.team.world.players[c.team.me]!.powers.length, rests + 1)
  }
})

test('what is told twice counts once', () => {
  const run = (twice: boolean): string => {
    const net = new Net(9, () => 3)
    net.twice = twice
    net.add('perfect', 1).connect()
    net.add('skilled', 2).connect()
    for (let i = 0; i < 60 * 60; i++) net.tick()
    const { foes, players } = net.room.world
    return JSON.stringify([foes, players.map((p) => p.hp)])
  }
  assert.equal(run(true), run(false))
})

test('any order of coming, going, sleeping and falling keeps the promises', () => {
  const ends = { over: 0, down: 0 }
  for (let seed = 1; seed <= 30; seed++) {
    const rng = { seed: seed * 7919 }, net = new Net(seed, (r) => (random(r) < 0.02 ? 25 : 2 + Math.floor(random(r) * 6)))
    const styles = Object.keys(STYLES)
    for (let i = 0; i < 5; i++) net.add(styles[Math.floor(random(rng) * styles.length)]!, seed * 10 + i)
    const { room } = net, left = new Map<string, { hp: number; stamina: number; down: boolean; powers: string; encounter: number; wiped: number; tolls: number }>()
    let tolls = 0, rang = -999, busy = 0
    net.clients[0]!.connect()
    for (let i = 0; i < 60 * 240; i++) {
      const c = net.clients[Math.floor(random(rng) * 5)]!, dice = random(rng)
      if (dice < 0.02 && !c.on) {
        const back = left.get(c.token)
        if (c.connect() && back) {
          const p = room.world.players.find((_, n) => room.seats[n]!.token === c.token)!, { world } = room
          assert.ok(p.powers.join().startsWith(back.powers), `seed ${seed}: a power was lost`)
          // Unless the whole team stood up again, or won, meanwhile.
          if (world.stage === 'play' && world.awake && back.wiped < 0 && world.depth * 10 + world.encounter === back.encounter && world.tolls === back.tolls) {
            assert.ok(p.hp <= back.hp, `seed ${seed}: leaving healed`)
            assert.ok(p.stamina <= back.stamina, `seed ${seed}: leaving gave breath`)
            assert.ok(!back.down || p.state === 'down', `seed ${seed}: leaving lifted`)
          }
        }
      } else if (dice < 0.002 && c.on) c.cut()
      else if (dice < 0.003 && c.on) c.reload()
      else if (dice < (c.asleep ? 0.02 : 0.005)) { c.asleep = !c.asleep; c.since = net.now }
      const before = room.world.tolls, { world } = room
      // Softer foes in most of them, so that runs get to their falls and their ends.
      for (const f of world.foes) if (f.state === 'stalk') f.hp = seed % 3 ? Math.min(f.hp, f.hpMax * 0.3) : f.hpMax
      if (seed % 3 === 0) for (const p of world.players) p.hp = Math.min(p.hp, 20)
      net.tick()
      for (const p of room.world.players) if (!p.away) left.set(room.seats[p.id]!.token, { hp: p.hp, stamina: p.stamina, down: p.state === 'down', powers: p.powers.join(), encounter: room.world.depth * 10 + room.world.encounter, wiped: room.world.wiped, tolls: room.world.tolls })
      assert.ok(room.seats.length <= 4)
      assert.equal(new Set(room.seats.map((s) => s.token)).size, room.seats.length)
      if (world.tolls > before) {
        assert.equal(world.tolls, before + 1)
        assert.ok(net.now - rang > 60 * 3, `seed ${seed}: two tolls for one fall`)
        assert.ok(world.players.every((p) => p.away || p.state === 'down'), `seed ${seed}: it rang with someone standing`)
        rang = net.now
        tolls++
      }
      for (const k of net.clients) {
        const own = k.on && k.team.ready ? k.team.world.players[k.team.me] : undefined
        const seat = room.seats.find((x) => x.token === k.token)
        if (k.on && !k.asleep && seat && net.now - k.since > 60) assert.ok(!world.players[seat.id]!.away, `seed ${seed}: someone who is here counts as away`)
        if (own) assert.ok(Number.isFinite(own.hp) && Number.isFinite(own.x) && own.hp >= 0)
      }
      // The run waits for nobody who is not there: while someone is, no stage but the fight itself lasts.
      busy = world.stage === 'falling' && room.players ? busy + 1 : 0
      assert.ok(busy < 60 * 30, `seed ${seed}: the fall never ends`)
      if (world.stage === 'over') { ends.over++; break }
      if (world.depth > START) { ends.down++; break }
    }
    assert.ok(tolls <= 3)
  }
  assert.ok(ends.over > 1 && ends.down > 5, `the runs should end both ways: ${JSON.stringify(ends)}`)
})

test('every screen ends up with what the server has', () => {
  const net = new Net(5, lag)
  for (let i = 0; i < 3; i++) net.add('skilled', i).connect()
  for (let i = 0; i < 60 * 45 || !net.clients[1]!.team.world.deeds.length; i++) net.tick()
  // In the middle of a blow the server has not heard of.
  net.clients[1]!.cut()
  for (let i = 0; i < 100; i++) net.tick()
  net.clients[1]!.connect()
  for (let i = 0; i < 60; i++) net.tick()
  for (const c of net.clients) c.calm = true
  for (let i = 0; i < 40; i++) net.tick()
  const { world } = net.room
  assert.equal(net.clients[1]!.token, net.room.seats[1]!.token)
  for (const c of net.clients) {
    const { world: seen } = c.team
    assert.deepEqual([seen.encounter, seen.tolls, seen.foes.map((f) => f.id)], [world.encounter, world.tolls, world.foes.map((f) => f.id)])
    // The line carries hundredths.
    seen.foes.forEach((f, i) => assert.ok(Math.abs(f.hp - world.foes[i]!.hp) < 0.1, `${f.hp}, not ${world.foes[i]!.hp}`))
    const me = seen.players[c.team.me]!, there = world.players[c.team.me]!
    assert.ok(Math.hypot(me.x - there.x, me.z - there.z) < 2.5, 'the server knows where they stand')
  }
})

test('a team that lost goes on from the last bell, and one that won from the top, and nothing of the old run counts', () => {
  const net = new Net(3, lag)
  for (let i = 0; i < 2; i++) net.add('only attacks', i).connect()
  while (net.room.world.stage !== 'over' && net.now < 60 * 900) net.tick()
  assert.equal(net.room.world.stage, 'over')
  for (let i = 0; i < 20; i++) net.tick()
  net.clients[0]!.team.again()
  for (let i = 0; i < 40; i++) net.tick()
  assert.deepEqual([net.room.world.stage, net.room.world.tolls, net.room.world.rung, net.clients[0]!.team.run], ['play', 0, 3, 1])
  net.room.world.stage = 'won'
  for (let i = 0; i < 20; i++) net.tick()
  net.clients[0]!.team.again()
  for (let i = 0; i < 40; i++) net.tick()
  assert.deepEqual([net.room.world.stage, net.room.world.tolls], ['play', 0])
  const hp = net.room.world.foes.map((f) => f.hp), seat = net.room.seats[0]!, foe = net.room.world.foes[0]!
  foe.state = 'stalk'
  net.room.receive(seat, JSON.stringify({ step: { n: 1e6, r: 1, p: [0, 0, 0, 0, 0, 0, 1, 1, 'free', 0, '', -1, 2], d: [{ type: 'strike', foe: foe.id, by: 0, damage: 50, posture: 5, open: true, finish: 0 }], e: [] } }))
  net.room.tick()
  assert.deepEqual(net.room.world.foes.map((f) => f.hp), hp)
  for (const c of net.clients) assert.ok(c.team.run === 2 && c.team.world.players[c.team.me]!.hp > 0 && c.team.world.stage === 'play')
})

/** What a screen shows of each foe that sleeps or fights, against what the server has. */
const same = (net: Net, when: string): void => {
  const list = (w: World): string => w.foes.map((f) => `${f.id} ${f.kind} ${f.state} ${Math.round(f.hp)}`).join()
  for (const c of net.clients) assert.equal(list(c.team.world), list(net.room.world), when)
}

test('every screen has every sleeping foe: after a toll, on the next floor and in the next run', () => {
  const net = new Net(3, () => 3), { room } = net
  for (let i = 0; i < 2; i++) net.add('perfect', i).connect()
  const settle = (): void => { for (let i = 0; i < 30; i++) net.tick() }
  for (const c of net.clients) c.calm = true
  settle()
  same(net, 'at the start')
  Object.assign(room.world, { awake: true, wiped: 0, tolls: 1 })
  for (const p of room.world.players) p.state = 'down'
  while (room.world.awake) net.tick()
  settle()
  same(net, 'after a toll')
  Object.assign(room.world, { stage: 'falling', offers: [[], []], t: 9 })
  settle()
  assert.equal(room.world.depth, START + 1)
  same(net, 'on the next floor')
  room.world.stage = 'over'
  settle()
  net.clients[0]!.team.again()
  settle()
  assert.equal(net.clients[1]!.team.run, 1)
  same(net, 'from the last bell')
  room.world.stage = 'won'
  settle()
  net.clients[0]!.team.again()
  settle()
  assert.equal(net.clients[1]!.team.run, 2)
  same(net, 'in the next run')
})

test('what was done in a life that is over does nothing', () => {
  const net = new Net(3, () => 1), c = net.add('perfect', 1), { room } = net
  c.connect()
  for (let i = 0; i < 10; i++) net.tick()
  const seat = room.seats[0]!, foe = room.world.foes[0]!, p = room.world.players[0]!, before = foe.hp
  c.asleep = true
  foe.state = 'stalk'
  const strike = (life: number, n: number): void => {
    room.receive(seat, JSON.stringify({ step: { n, r: 1, p: [p.x, p.y, p.z, 0, 0, 0, 100, 100, 'free', 0, '', -1, life], d: [{ type: 'strike', foe: foe.id, by: 0, damage: 50, posture: 5, open: true, finish: 0 }], e: [] } }))
    room.tick()
  }
  strike(p.life - 1, 1e6)
  assert.equal(foe.hp, before)
  strike(p.life, 1e6 + 1)
  assert.equal(foe.hp, before - 50)
})

test('a team that won can go down again, once', () => {
  const net = new Net(3, lag)
  for (let i = 0; i < 2; i++) net.add('perfect', i).connect()
  for (let i = 0; i < 40; i++) net.tick()
  net.clients[0]!.team.again()
  for (let i = 0; i < 40; i++) net.tick()
  assert.equal(net.clients[0]!.team.run, 1, 'not while it is being played')
  net.room.world.stage = 'won'
  for (let i = 0; i < 20; i++) net.tick()
  for (const c of net.clients) { assert.equal(c.team.world.stage, 'won'); c.team.again() }
  for (let i = 0; i < 40; i++) net.tick()
  for (const c of net.clients) assert.equal(c.team.run, 2)
  assert.deepEqual([net.room.world.stage, net.room.world.depth, net.room.world.tolls], ['play', 0, 0])
})

test('nonsense from the line changes nothing', () => {
  const net = new Net(3, () => 1), c = net.add('perfect', 1)
  c.connect()
  for (let i = 0; i < 30; i++) net.tick()
  const seat = net.room.seats[0]!, before = JSON.stringify(net.room.world)
  for (const text of ['', '{', 'null', '[]', '7', '{"step":null}', '{"step":{"n":1}}', '{"choose":"clapper"}', '{"again":true}', '{"step":{"n":9e9,"r":1,"p":[1,2],"d":[],"e":[]}}',
    '{"step":{"n":99999,"r":1,"p":[null,0,0,0,0,0,1,1,"free",0,"",-1,1],"d":[],"e":[]}}', '{"step":{"n":99999,"r":1,"p":[0,0,0,0,0,0,1,1,"god",0,"",-1,1],"d":[],"e":[]}}']) net.room.receive(seat, text)
  assert.equal(JSON.stringify(net.room.world), before)
  assert.equal(seat.inbox.length, 0)
})


test('the fall does not wait for someone who left, nor for ever for someone who is slow', () => {
  for (const goes of [true, false]) {
    const net = new Net(8, () => 2)
    for (let i = 0; i < 2; i++) net.add('perfect', i).connect()
    const { world } = net.room, slow = net.clients[1]!
    for (let i = 0; i < 20; i++) net.tick()
    world.encounter = 2
    world.awake = true
    for (const f of world.foes) f.state = 'dead'
    while (world.stage !== 'falling') net.tick()
    slow.asleep = true
    if (goes) slow.cut()
    const from = net.now
    while (world.stage === 'falling' && net.now < from + 60 * 40) {
      net.tick()
      // Their page is open, but they do not choose.
      if (!goes) net.room.seats[1]!.silent = 0
    }
    assert.equal(world.depth, START + 1)
    assert.ok(net.now - from < (goes ? 60 * 4 : 60 * 28))
    assert.deepEqual(world.players.map((p) => p.powers.length), [GIVEN + 1, GIVEN + 1])
  }
})
