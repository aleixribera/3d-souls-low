// What the browser keeps between visits, and what it believes of it.
import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'

const kept = new Map<string, string>()
Object.assign(globalThis, { localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v) }, removeItem: (k: string) => { kept.delete(k) } } })
const { asSave, saveOf, SavedRun, worldOf } = await import('../src/game/saves.ts')
const { asSettings, loadSettings } = await import('../src/game/settings.ts')
const { better, clock, count, newTally } = await import('../src/game/tally.ts')
const { choosePower, createWorld, idle, step } = await import('../src/sim/world.ts')
const { LEVELS } = await import('../src/sim/content/levels.ts')
const { maxHp } = await import('../src/sim/player.ts')

const KEY = 'three-tolls:run', good = { v: 3, seed: 7, peal: 1, depth: 0, encounter: LEVELS[0]!.encounters.flatMap((e, i) => (e.rest ? [i] : []))[1]!, powers: ['blood', 'edge'], tolls: 1, rung: 4, tally: { ticks: 900, deflects: 12, hurts: 3 } }
beforeEach(() => kept.clear())

test('a run taken up again stands at its bell with its powers, its tolls and full health', () => {
  const world = worldOf(asSave(good)!), p = world.players[0]!
  assert.deepEqual([world.depth, world.encounter, world.head, world.rested, world.tolls, world.rung], [0, good.encounter, good.encounter, true, 1, 4])
  assert.equal(world.peal, 1)
  assert.deepEqual(p.powers, ['blood', 'edge'])
  assert.equal(p.hp, maxHp(p))
  for (let i = 0; i < 120; i++) step(world, [idle()])
  assert.equal(world.stage, 'play')
})

test('what is saved is what is read back', () => {
  const save = asSave(good)!
  assert.deepEqual(asSave(JSON.parse(JSON.stringify(saveOf(worldOf(save), save.tally)))), save)
})

test('a damaged save, or one from another version, is no save', () => {
  const bad: unknown[] = [undefined, null, 3, 'x', [], {}, { ...good, v: 1 }, { ...good, peal: 3 }, { ...good, peal: undefined }, { ...good, encounter: 0 }, { ...good, encounter: 1 }, { ...good, encounter: 99 }, { ...good, rung: 0 }, { ...good, depth: 99 }, { ...good, depth: 1.5 }, { ...good, tolls: 3 }, { ...good, tolls: -1 },
    { ...good, powers: ['blood'] }, { ...good, powers: ['marrow', 'marrow'] }, { ...good, powers: ['marrow', 'toString'] }, { ...good, powers: 'xy' }, { ...good, tally: null }, { ...good, tally: { ticks: -1, deflects: 0, hurts: 0 } }, { ...good, seed: 'a' }]
  for (const b of bad) assert.equal(asSave(b), undefined, JSON.stringify(b))
  for (const text of ['', '{', 'null', '[1']) { kept.set(KEY, text); assert.equal(new SavedRun().waiting, undefined) }
})

test('leaving buys no toll back, and the third gives them all back at the last bell', () => {
  const run = new SavedRun(), world = worldOf(asSave({ ...good, tolls: 0 })!)
  run.follow(undefined)
  run.land(world, newTally())
  world.tolls = 1
  world.rung = 5
  world.players[0]!.powers.push('whetstone')
  run.toll(world)
  assert.equal(new SavedRun().waiting!.tolls, 1)
  assert.deepEqual(new SavedRun().waiting!.powers, ['blood', 'edge'], 'only the toll is new')
  world.tolls = 3
  world.rung = 7
  run.toll(world)
  assert.deepEqual([new SavedRun().waiting!.tolls, new SavedRun().waiting!.rung], [0, 7])
})

test('a new run leaves the old save be until it reaches a floor of its own', () => {
  kept.set(KEY, JSON.stringify(good))
  const run = new SavedRun(), world = createWorld(1)
  run.follow(undefined)
  world.tolls = 1
  run.toll(world)
  world.tolls = 3
  run.toll(world)
  run.end()
  assert.deepEqual(new SavedRun().waiting, asSave(good))
  run.land(worldOf(asSave({ ...good, seed: 9 })!), newTally())
  assert.equal(new SavedRun().waiting!.seed, 9)
  run.end()
  assert.equal(new SavedRun().waiting, undefined)
})

test('the choice of a power is in the save of the floor it leads to', () => {
  const world = createWorld(3), run = new SavedRun()
  world.players[0]!.powers = ['blood', 'edge', 'mercy']
  world.stage = 'falling'
  world.t = 9
  world.offers = [['marrow', 'obol', 'echo']]
  choosePower(world, 0, 'obol')
  step(world, [idle()])
  assert.ok(world.events.some((e) => e.type === 'land'))
  run.land(world, newTally())
  assert.deepEqual(new SavedRun().waiting!.powers, ['blood', 'edge', 'mercy', 'obol'])
  assert.equal(new SavedRun().waiting!.depth, 1)
})

test('settings: what is wrong is as usual, and the old volume is kept', () => {
  assert.deepEqual(asSettings({ music: 0, effects: 11, camera: 0, invert: 'yes', soft: true }), { music: 0, effects: 8, camera: 5, invert: false, soft: true })
  kept.set('three-tolls:volume', '4')
  assert.equal(loadSettings().music, 4)
  kept.set('three-tolls:settings', '{')
  assert.equal(loadSettings().effects, 4)
})

test('the tally counts one player, and no falls', () => {
  const world = createWorld(1), t = newTally()
  count(t, world, [{ type: 'deflect', foe: 1, player: 0, last: true, x: 0, y: 0, z: 0 }, { type: 'deflect', foe: 1, player: 1, last: true, x: 0, y: 0, z: 0 }, { type: 'hurt', foe: 1, player: 0, damage: 3, attack: 'x' }], 0)
  world.stage = 'falling'
  count(t, world, [], 0)
  assert.deepEqual(t, { ticks: 1, deflects: 1, hurts: 1 })
  assert.equal(clock(60 * 754), '12:34')
  assert.deepEqual(better({ ticks: 10, deflects: 5, hurts: 2, tolls: 1 }, { ticks: 12, deflects: 9, hurts: 1, tolls: 2 }), { ticks: 10, deflects: 9, hurts: 1, tolls: 1 })
})
