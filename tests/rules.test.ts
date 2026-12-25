import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FOES } from '../src/sim/content/foes.ts'
import { BELFRY, LEVELS } from '../src/sim/content/levels.ts'
import { POWERS } from '../src/sim/content/powers.ts'
import { easeOf, originOf } from '../src/sim/blows.ts'
import { createFoe } from '../src/sim/foe.ts'
import { groundAt, heightAt, isOnFloor, moveOnGround } from '../src/sim/ground.ts'
import { choosePower, createWorld, goTo, idle, retake, step } from '../src/sim/world.ts'
import type { Attack, Input, World } from '../src/sim/types.ts'
import { createBot } from '../src/dev/bot.ts'
import { Path, placedAt } from '../src/view/echo.ts'
import { FOE_POSES } from '../src/view/poses/foes.ts'

/** One foe in front of one player on the bell floor, starting one attack. */
function duel(kind: string, attack: Attack, gap: number, players = 1): World {
  const world = createWorld(1, players, LEVELS.indexOf(BELFRY)), p = world.players[0]!
  world.encounter = 2
  world.awake = true
  Object.assign(p, { x: 8, y: 0, z: 14, yaw: Math.PI / 2 })
  const foe = createFoe(99, kind, 8 + gap, 0, 14, -Math.PI / 2)
  Object.assign(foe, { of: 2, state: 'attack', attack: attack.id, met: attack.blows.map(() => 0) })
  // Three who are long gone, so that it is always the fourth.
  world.foes = [...[1, 2, 3].map((id) => ({ ...createFoe(id, 'ropehand', 0, 0, 0, 0), state: 'dead' as const })), foe]
  return world
}

/** Tries every moment to press `button`; true if one of them takes the attack without a scratch. */
function answer(kind: string, attack: Attack, button: 'guard' | 'dash', index: number): boolean {
  const gap = Math.max(attack.from, Math.min(attack.to, 4)) || 3
  const from = attack.blows[index]!.t
  for (let at = from - 0.4; at < from + 1.1; at += 1 / 60) {
    for (const [mx, mz] of [[0, 0], [1, 0], [0, 1], [-1, 0]] as const) {
      const world = duel(kind, attack, gap)
      const foe = world.foes[3]!
      // Only this blow counts: the others are marked as already met.
      foe.met = attack.blows.map((_, i) => (i === index ? 0 : 1))
      let hurt = false, met = false
      while (world.foes[3]!.state === 'attack' && !hurt) {
        const input: Input = { ...idle(), mx, mz }
        if (Math.abs(foe.t - at) < 1 / 100) input[button] = true
        if (button === 'guard') { input.mx = input.mz = 0 }
        step(world, [input])
        for (const e of world.events) {
          if (e.type === 'hurt' || e.type === 'block') hurt = true
          if (e.type === 'deflect' || e.type === 'evade') met = true
        }
      }
      if (!hurt && met) return true
    }
  }
  return false
}

for (const kind of Object.values(FOES)) for (const attack of kind.attacks) {
  test(`${kind.id}'s ${attack.id} can be answered, blow by blow`, () => {
    attack.blows.forEach((blow, i) => {
      if (!blow.red) assert.ok(answer(kind.id, attack, 'guard', i), `blow ${i} cannot be deflected`)
      assert.ok(answer(kind.id, attack, 'dash', i), `blow ${i} cannot be dashed`)
    })
  })
}

test('every blow lands on a key of its animation', () => {
  for (const kind of Object.values(FOES)) for (const a of kind.attacks) {
    const { times } = FOE_POSES[kind.id]!.attacks[a.id]!
    for (const b of a.blows) if (!b.echo) assert.ok(times.some((t) => Math.abs(t - b.t) < 0.05), `${kind.id} ${a.id}: no key at ${b.t}`)
  }
})

test('what is rung is what is struck: the same strokes, the same time apart', () => {
  for (const { id, attacks } of Object.values(FOES)) for (const a of attacks) {
    if (!a.call) continue
    const own = a.blows.filter((b) => !b.echo), wait = own[0]!.t - a.call[0]!
    assert.equal(a.call.length, own.length, `${id} ${a.id}`)
    a.call.forEach((c, i) => assert.ok(Math.abs(own[i]!.t - c - wait) < 0.011, `${id} ${a.id}: stroke ${i} is rung at ${c} and struck at ${own[i]!.t}`))
    assert.ok(wait >= 0.7, `${id} ${a.id}: no time between the call and its answer`)
  }
})

test('every pose keeps its keys in order', () => {
  for (const [id, { attacks, recoil, broken }] of Object.entries(FOE_POSES)) for (const [name, { times }] of Object.entries({ ...attacks, recoil, broken })) {
    for (let i = 1; i < times.length; i++) assert.ok(times[i]! >= times[i - 1]!, `${id} ${name}: ${times[i]} after ${times[i - 1]}`)
  }
})

test('an echo does what its foe did, when its foe did it', () => {
  for (const { id, attacks } of Object.values(FOES)) for (const a of attacks) {
    const own = a.blows.filter((b) => !b.echo), due = (a.echo ?? []).flatMap((d) => own.map((b) => `${(b.t + d).toFixed(2)} ${JSON.stringify(b.shape)} ${b.red}`))
    assert.deepEqual(a.blows.filter((b) => b.echo).map((b) => `${b.t.toFixed(2)} ${JSON.stringify(b.shape)} ${b.red}`), due, `${id}, ${a.id}`)
  }
})

test('an echo is drawn where its blow is judged, wherever its foe went meanwhile', () => {
  let seen = 0
  for (const kind of Object.values(FOES)) for (const a of kind.attacks.filter((a) => a.echo)) {
    const world = duel(kind.id, a, 5), foe = world.foes[3]!, path = new Path(), own = a.blows.filter((b) => !b.echo).length
    // Someone who dodges to the side, so that it turns after them.
    while (foe.state === 'attack') {
      Object.assign(world.players[0]!, { hp: 100, state: 'free', z: 14 + 3 * Math.sin(foe.t * 2) })
      step(world, [idle()])
      if (!foe.attack) break
      path.note(1, foe.t, foe)
      a.blows.forEach((b, i) => {
        if (!b.echo || foe.t < b.t || foe.t >= b.t + 1 / 60) return
        const k = a.blows.slice(0, i).filter((x) => x.echo).length, at = { x: 0, y: 0, z: 0, yaw: 0 }, from = originOf(foe, a, i)
        path.read(placedAt(a, a.echo![Math.floor(k / own)]!, foe.t), at)
        assert.ok(Math.hypot(at.x - from.x, at.z - from.z) < 0.3 && Math.abs(at.yaw - from.yaw) < 0.12, `${kind.id} ${a.id} ${i}: drawn at ${at.x}, ${at.z}, ${at.yaw}, judged at ${from.x}, ${from.z}, ${from.yaw}`)
        seen++
      })
    }
  }
  assert.ok(seen >= 12, `${seen} echoes`)
})

test('a block that costs nothing leaves what can still be won back', () => {
  const attack = FOES.verger!.attacks.find((a) => !a.blows[0]!.red)!, world = duel('verger', attack, 2.5), p = world.players[0]!
  p.powers = ['bronze']
  while (!world.events.some((e) => e.type === 'block') && world.foes[3]!.state === 'attack') {
    Object.assign(p, { rally: 20, rallyFor: 3 })
    step(world, [{ ...idle(), guard: true }])
  }
  assert.ok(world.events.some((e) => e.type === 'block'))
  assert.deepEqual([p.rally > 0, p.hp], [true, 100])
})

test('a foe under the water touches nothing', () => {
  for (const { id, attacks } of Object.values(FOES)) for (const a of attacks) for (const b of a.blows) {
    for (const u of a.under ?? []) assert.ok(b.t >= u.to || b.t + b.for < u.from, `${id}, ${a.id}`)
  }
})

test('no red blow can be guarded', () => {
  for (const kind of Object.values(FOES)) for (const a of kind.attacks) a.blows.forEach((b, i) => {
    if (b.red) assert.ok(!answer(kind.id, a, 'guard', i), `${a.id} ${i}`)
  })
})

for (const level of LEVELS) test(`${level.id}: where floors overlap, there is no step too high to walk`, () => {
  for (const a of level.floors) for (const b of level.floors) {
    if (a === b) continue
    const [x0, x1] = [0, 0].map((_, i) => Math[i ? 'min' : 'max'](...[a, b].map((f) => Math[i ? 'max' : 'min'](...f.points.map((p) => p[0]))))), [z0, z1] = [0, 0].map((_, i) => Math[i ? 'min' : 'max'](...[a, b].map((f) => Math[i ? 'max' : 'min'](...f.points.map((p) => p[1])))))
    for (let x = x0!; x < x1!; x += 0.25) for (let z = z0!; z < z1!; z += 0.25) {
      if (isOnFloor(a, x, z) && isOnFloor(b, x, z)) assert.ok(Math.abs(heightAt(a, x, z) - heightAt(b, x, z)) < 0.5, `${x}, ${z}`)
    }
  }
})

test('the ground never lets a body off it', () => {
  const level = BELFRY, body = { x: 13, y: 0, z: 12 }, rnd = { seed: 5 }
  let yaw = 0
  for (let i = 0; i < 20000; i++) {
    yaw += Math.sin(i * 0.013 + rnd.seed) * 0.2
    moveOnGround({ level, phase: 0, encounter: 0 }, body, body.x + Math.sin(yaw) * 0.3, body.z + Math.cos(yaw) * 0.3, 0.4)
    assert.ok(level.floors.some((f) => isOnFloor(f, body.x, body.z, 0.01)), `${i}: ${body.x}, ${body.z}`)
  }
})

test('a deflect that staggers one foe does not hide the blow of another', () => {
  const hook = FOES.ropehand!.attacks.find((a) => a.id === 'hook')!
  const world = duel('ropehand', hook, 2)
  const first = world.foes[3]!, second = { ...structuredClone(first), id: 100, x: 6, yaw: Math.PI / 2 }
  world.foes.push(second)
  let blows: number[] = []
  while (!blows.length) {
    step(world, [{ ...idle(), guard: first.t > hook.blows[0]!.t - 0.1 }])
    blows = world.events.flatMap((e) => (e.type === 'blow' ? [e.foe] : []))
  }
  assert.equal(world.foes[3]!.state, 'recoil')
  assert.deepEqual(blows, [99, 100])
})

test('a blow without a push still tells the view it hurt', () => {
  const hook = FOES.ropehand!.attacks.find((a) => a.id === 'hook')!, blow = hook.blows[0]!, push = blow.push
  const world = duel('ropehand', hook, 2), seen: string[] = []
  delete blow.push
  try {
    while (world.foes[3]!.state === 'attack') { step(world, [idle()]); seen.push(...world.events.map((e) => e.type)) }
  } finally { if (push !== undefined) blow.push = push }
  assert.ok(world.players[0]!.hp < 100)
  assert.ok(seen.includes('hurt'))
})

test('a blow is judged for every player it reaches, even when the first one deflects it', () => {
  const hook = FOES.ropehand!.attacks.find((a) => a.id === 'hook')!, world = duel('ropehand', hook, 2, 2)
  const [one, two] = world.players, foe = world.foes[3]!
  Object.assign(two!, { x: one!.x, y: 0, z: one!.z + 0.6, yaw: one!.yaw })
  while (foe.state === 'attack') step(world, [{ ...idle(), guard: foe.t > hook.blows[0]!.t - 0.1 }, idle()])
  assert.equal(foe.state, 'recoil')
  assert.equal(one!.hp, 100)
  assert.ok(two!.hp < 100)
})

test('one finisher to a broken foe, and nothing kills it before the blade does', () => {
  const world = duel('ropehand', FOES.ropehand!.attacks[0]!, 2, 2), foe = world.foes[3]!
  Object.assign(world.players[1]!, { x: 12, y: 0, z: 14, yaw: -Math.PI / 2 })
  Object.assign(foe, { state: 'broken', breaks: 1, attack: '', t: 0, hp: 20 })
  const seen: string[] = []
  for (let i = 0; i < 90; i++) {
    step(world, [{ ...idle(), heavy: i === 0 }, { ...idle(), light: i % 12 === 0 }])
    seen.push(...world.events.flatMap((e) => (e.type === 'finish' || e.type === 'finished' || e.type === 'dead' ? [e.type] : [])))
  }
  assert.deepEqual(seen, ['finish', 'finished', 'dead'])
})

test('a foe that dies in a step lands nothing in it', () => {
  const hook = FOES.ropehand!.attacks.find((a) => a.id === 'hook')!, world = duel('ropehand', hook, 2), foe = world.foes[3]!
  foe.t = hook.blows[0]!.t - 0.001
  foe.hp = 0
  world.players[0]!.hp = 1
  step(world, [idle()])
  assert.equal(foe.state, 'dead')
  assert.notEqual(world.players[0]!.state, 'down')
  assert.ok(!world.events.some((e) => e.type === 'hurt'))
})

test('a team with every power falls on without a choice', () => {
  const world = createWorld(1)
  world.level = { ...world.level, gift: [] }
  world.players[0]!.powers = Object.keys(POWERS)
  world.encounter = world.level.encounters.length - 1
  world.awake = true
  for (const foe of world.foes) foe.state = 'dead'
  for (let i = 0; i < 60 * 12 && world.depth === 0; i++) step(world, [idle()])
  assert.equal(world.depth, 1)
})

test('a blade on closed bronze only rings it, the third ring is answered, and a deflect opens it', () => {
  for (const { id, bronze, attacks, hp } of Object.values(FOES)) {
    if (!bronze) continue
    const string = attacks[0]!, last = string.blows.length - 1, world = duel(id, string, 2.6), foe = world.foes[3]!, p = world.players[0]!
    Object.assign(foe, { state: 'stalk', attack: '', rest: 99 })
    p.hp = 1e6
    const seen: string[] = []
    for (let i = 0; i < 60 * 8 && !seen.includes('attack'); i++) {
      step(world, [{ ...idle(), light: i % 20 === 0 }])
      seen.push(...world.events.flatMap((e) => (e.type === 'ring' || e.type === 'hit' || e.type === 'attack' ? [e.type] : [])))
    }
    assert.deepEqual(seen, [...Array(bronze.rings).fill('ring'), 'attack'], id)
    assert.deepEqual([foe.attack, foe.hp, foe.posture], [bronze.answer, hp, 0], id)
    // The last blow of its first string, met on the beat.
    Object.assign(foe, { attack: string.id, t: string.blows[last]!.t - 0.2, met: string.blows.map((_, i) => (i === last ? 0 : 1)) })
    Object.assign(p, { state: 'free', queued: '', t: 0, x: foe.x - 2.6, z: foe.z, yaw: Math.PI / 2, vx: 0, vz: 0, stamina: 100 })
    foe.yaw = -Math.PI / 2
    while (foe.state === 'attack') step(world, [{ ...idle(), guard: foe.t > string.blows[last]!.t - 0.08 }])
    assert.equal(foe.state, 'recoil', id)
    for (let i = 0; i < 60 && foe.hp === hp; i++) step(world, [{ ...idle(), light: i % 20 === 0 }])
    assert.ok(foe.hp < hp, id)
  }
})

test('the last floor offers nothing: its boss dead, the run is won, and stays won', () => {
  const world = createWorld(1, 2, LEVELS.length - 1), seen: string[] = []
  world.encounter = world.level.encounters.length - 1
  world.awake = true
  for (const foe of world.foes) foe.state = 'dead'
  for (let i = 0; i < 60 * 12; i++) { step(world, [idle(), idle()]); seen.push(...world.events.map((e) => e.type)) }
  assert.equal(world.stage, 'won')
  assert.ok(!seen.includes('offer') && !world.offers.length)
})

test('the third toll stops the run, and not before; it goes on from the last bell with its lives whole', () => {
  const world = createWorld(3), bot = createBot({ mash: true }, 1)
  world.players[0]!.hp = 1
  const tolls: number[] = []
  while (world.stage === 'play' && world.tick < 60 * 600) {
    step(world, [bot(world)])
    const p = world.players[0]!
    if (p.state !== 'down') p.hp = Math.min(p.hp, 1)
    for (const e of world.events) if (e.type === 'toll') tolls.push(e.count)
  }
  assert.deepEqual(tolls, [1, 2, 3])
  assert.equal(world.stage, 'over')
  retake(world)
  assert.deepEqual([world.stage, world.tolls, world.rung, world.encounter], ['play', 0, 3, world.head])
})

test('nobody walks round a sleeping fight: deep in its room it wakes', () => {
  for (const level of LEVELS) for (const room of level.rooms ?? []) {
    if (room.encounter < 0) continue
    const e = level.encounters[room.encounter]!, floor = level.floors[room.floor]!
    for (const [x, z] of floor.points) {
      const world = createWorld(3, 1, LEVELS.indexOf(level))
      goTo(world, room.encounter)
      const at = { x: x + (e.x - x) * 0.1, z: z + (e.z - z) * 0.1 }
      if (Math.hypot(at.x - e.back.x, at.z - e.back.z) <= room.r + 0.5) continue
      Object.assign(world.players[0]!, at, { y: groundAt(level, at.x, at.z) })
      world.rested = true
      step(world, [idle()])
      assert.ok(world.awake, `${level.id} fight ${room.encounter} sleeps on with someone at ${at.x.toFixed(1)} ${at.z.toFixed(1)}`)
    }
  }
})

test('the boss of a short floor is not lost again after the third toll', () => {
  const world = createWorld(3, 1, LEVELS.findIndex((l) => l.id === 'foundry'))
  goTo(world, 1)
  world.head = 0
  world.awake = true
  for (const foe of world.foes) foe.state = 'dead'
  step(world, [idle()])
  assert.deepEqual([world.encounter, world.head], [2, 2])
})

test('a bell forgives the tolls, gives everyone one small thing, and is where a lost run goes on from', () => {
  const world = createWorld(3, 2), at = world.level.encounters.findIndex((e) => e.rest), { rest } = world.level.encounters[at]!
  goTo(world, at)
  world.rested = false
  world.head = 0
  world.tolls = 2
  Object.assign(world.players[1]!, { x: rest!.x + 1.5, z: rest!.z, hp: 5 })
  step(world, [idle(), idle()])
  assert.deepEqual([world.stage, world.tolls, world.head, world.players[1]!.hp], ['rest', 0, at, 100])
  for (const p of world.players) {
    assert.equal(world.offers[p.id]!.length, 3)
    choosePower(world, p.id, world.offers[p.id]![0]!)
  }
  step(world, [idle(), idle()])
  assert.deepEqual([world.stage, world.players.map((p) => p.powers.length)], ['play', [1, 1]])
  for (let i = 0; i < 60; i++) step(world, [idle(), idle()])
  assert.equal(world.stage, 'play', 'it gives once')
})

test('the way on is only there once its fight is won, and a later wave only once the one before it is dead', () => {
  const world = createWorld(5, 1), { level } = world
  for (const [i, e] of level.encounters.entries()) {
    if (i === level.encounters.length - 1) break
    const gate = level.floors.find((f) => f.after === i)!, [x, z] = [0, 1].map((k) => gate.points.reduce((s, p) => s + p[k as 0 | 1], 0) / gate.points.length)
    for (const n of [i, i + 1]) {
      const room = level.floors[level.floors.indexOf(gate) - 1]!, body = { x: e.x, y: heightAt(room, e.x, e.z), z: e.z }
      for (let k = 0; k < 400; k++) {
        const dx = x! - body.x, dz = z! - body.z, d = Math.hypot(dx, dz) || 1, go = Math.min(d, 0.06)
        moveOnGround({ level: { ...level, posts: [] }, phase: 0, encounter: n }, body, body.x + (dx / d) * go, body.z + (dz / d) * go, 0.4)
      }
      assert.equal(Math.hypot(body.x - x!, body.z - z!) < 0.1, n > i, `${i} at ${n}`)
    }
    assert.ok(e.foes.some((f) => !f.wave), `${i}`)
  }
  const at = level.encounters.findIndex((e) => e.foes.some((f) => f.wave)), e = level.encounters[at]!
  goTo(world, at)
  Object.assign(world.players[0]!, { x: e.x, z: e.z, hp: 1e6 })
  step(world, [idle()])
  const mine = world.foes.filter((f) => f.of === at)
  assert.deepEqual(mine.map((f) => f.state === 'buried'), e.foes.map((f) => f.wave !== undefined))
  for (const f of mine) if (f.state !== 'buried') f.hp = 0
  const seen: string[] = []
  for (let i = 0; i < 3; i++) { step(world, [idle()]); seen.push(...world.events.map((x) => x.type)) }
  assert.ok(seen.includes('wave') && !seen.includes('cleared'))
  assert.ok(mine.every((f, i) => (e.foes[i]!.wave === 1 ? f.state === 'rise' : true)))
})

for (const level of LEVELS) test(`${level.id}: everyone in it stands on its ground, and away from its columns`, () => {
  for (const e of level.encounters) {
    for (const f of [...e.foes, e.back, ...(e.rest ? [e.rest] : [])]) assert.ok(level.floors.some((g) => isOnFloor(g, f.x, f.z)), `${f.x}, ${f.z}`)
    for (const f of e.foes) for (const p of level.posts) if (!p.phase) assert.ok(Math.hypot(f.x - p.x, f.z - p.z) > p.r + FOES[f.kind]!.radius, `${f.kind} ${f.x}, ${f.z}`)
  }
})

test('a fight that keeps beating a team hits softer, and the next one does not', () => {
  const world = createWorld(3)
  const fall = (): void => {
    const e = world.level.encounters[world.encounter]!
    if (world.stage === 'over') retake(world)
    Object.assign(world.players[0]!, { x: e.x, z: e.z })
    for (let i = 0; i < 300 && !world.awake; i++) step(world, [idle()])
    world.players[0]!.state = 'down'
    for (let i = 0; i < 400 && (world.wiped < 0 || world.awake); i++) step(world, [idle()])
  }
  const seen = [1, 2, 3, 4].map(() => { fall(); return easeOf(world) })
  assert.deepEqual([world.falls, ...seen.map((v) => v.toFixed(2))], [4, '1.00', '1.00', '0.93', '0.86'])
  world.falls = 99
  assert.equal(easeOf(world), 0.5)
  world.encounter++
  assert.equal(easeOf(world), 1)
  world.encounter--
  world.peal = 1
  assert.equal(easeOf(world), 1)
})

test('the same seed and inputs give the same run', () => {
  const run = (): string => {
    const world = createWorld(11), bot = createBot({ error: 0.1, nerve: 0.8 }, 4)
    for (let i = 0; i < 60 * 90; i++) step(world, [bot(world)])
    return JSON.stringify(world)
  }
  assert.equal(run(), run())
})

test('a world survives being saved and loaded mid-fight', () => {
  const bot = createBot({ error: 0.05 }, 4), world = createWorld(12)
  for (let i = 0; i < 60 * 25; i++) step(world, [bot(world)])
  const copy = JSON.parse(JSON.stringify(world)) as World
  const input: Input = { ...idle(), light: true, mx: 1 }
  for (let i = 0; i < 600; i++) { step(world, [input]); step(copy, [input]) }
  assert.deepEqual(copy, JSON.parse(JSON.stringify(world)))
})

test('no foe is ever left standing at a distance from which it can do nothing', () => {
  for (const kind of Object.values(FOES)) {
    const all = kind.attacks.filter((a) => a.weight > 0 && !a.phase)
    for (let d = 0; d < kind.keep + 1; d += 0.1) assert.ok(all.some((a) => d >= a.from && d <= a.to), `${kind.id} has nothing at ${d.toFixed(1)} m`)
  }
})
