import { landFoeBlows } from './blows.ts'
import { FOES } from './content/foes.ts'
import { LEVELS } from './content/levels.ts'
import { POWERS } from './content/powers.ts'
import { PLAYER } from './content/strikes.ts'
import { createFoe, stepFoe } from './foe.ts'
import { groundAt, moveOnGround } from './ground.ts'
import { random } from './math.ts'
import { createPlayer, isClaimed, maxHp, maxStamina, stepPlayer } from './player.ts'
import { DT, type Input, type World } from './types.ts'

/** The team's lives. */
export const TOLLS = 3
/** How long the team lies there before it stands up again, and how long a dead boss's floor holds. */
const LIE = 3.2
const HOLD = 3.4

export const idle = (): Input => ({ mx: 0, mz: 0, light: false, heavy: false, guard: false, dash: false })

export function createWorld(seed: number, players = 1, depth = 0): World {
  const world: World = {
    tick: 0, seed, depth: 0, level: LEVELS[0]!, stage: 'play', t: 0, tolls: 0, encounter: 0, awake: false, phase: 0,
    players: [], foes: [], nextId: 1, offers: [], events: [],
  }
  for (let i = 0; i < players; i++) world.players.push(createPlayer(i, 0, 0, 0, 0))
  enterLevel(world, depth)
  return world
}

function enterLevel(world: World, depth: number): void {
  world.depth = depth
  // Until more floors are built, the tower repeats, and `depth` keeps counting.
  world.level = LEVELS[depth % LEVELS.length]!
  world.encounter = 0
  world.foes = []
  world.offers = []
  setStage(world, 'play')
  for (const e of world.level.encounters) {
    for (const f of e.foes) world.foes.push(createFoe(world.nextId++, f.kind, f.x, groundAt(world.level, f.x, f.z), f.z, f.yaw))
  }
  sleep(world)
  stand(world, world.level.start)
}

function setStage(world: World, stage: World['stage']): void {
  world.stage = stage
  world.t = 0
}

function sleep(world: World): void {
  world.awake = false
  world.phase = 0
}

function stand(world: World, at: { x: number; z: number; yaw: number }): void {
  world.players.forEach((old, i) => {
    const side = (i - (world.players.length - 1) / 2) * 1.3
    const x = at.x + Math.cos(at.yaw) * side, z = at.z - Math.sin(at.yaw) * side
    const p = createPlayer(old.id, x, groundAt(world.level, x, z), z, at.yaw)
    p.powers = old.powers
    p.hp = maxHp(p)
    p.stamina = maxStamina(p)
    p.held = old.held
    world.players[i] = p
  })
}

/** The foes of the encounter the team is on: a slice of the level's list, in order. */
function foesOf(world: World, encounter: number): { from: number; count: number } {
  let from = 0
  for (let i = 0; i < encounter; i++) from += world.level.encounters[i]!.foes.length
  return { from, count: world.level.encounters[encounter]!.foes.length }
}

/** One fixed step. `inputs` is by player, in the order of `world.players`. */
export function step(world: World, inputs: readonly Input[]): void {
  world.events.length = 0
  world.tick++
  world.t += DT
  if (world.stage === 'falling' && world.t > HOLD && world.offers.every((x) => !x.length)) land(world)
  if (world.stage === 'over' || world.stage === 'falling') return
  for (let i = 0; i < world.players.length; i++) stepPlayer(world, world.players[i]!, inputs[i]!)
  for (const foe of world.foes) stepFoe(world, foe)
  landFoeBlows(world)
  bury(world)
  separate(world)
  if (world.stage === 'play') follow(world)
  else if (world.t > HOLD) offer(world)
}

function bury(world: World): void {
  for (const foe of world.foes) {
    if (foe.state === 'dead' || foe.hp > 0 || isClaimed(world, foe)) continue
    foe.hp = 0
    foe.state = 'dead'
    foe.t = 0
    foe.attack = ''
    world.events.push({ type: 'dead', foe: foe.id })
  }
}

/** A player gives way to a foe and two foes share it. Players pass through each other, so nobody is shoved out of a deflect. */
function separate(world: World): void {
  const { foes, players, level, phase } = world
  for (let i = 0; i < foes.length; i++) {
    const a = foes[i]!
    if (a.state === 'dead') continue
    const ra = FOES[a.kind]!.radius
    for (const p of players) {
      const need = ra + PLAYER.radius, dx = p.x - a.x, dz = p.z - a.z, d = Math.hypot(dx, dz) || 1e-6
      if (d < need && p.state !== 'down') moveOnGround(level, phase, p, a.x + (dx / d) * need, a.z + (dz / d) * need, PLAYER.radius)
    }
    for (let j = i + 1; j < foes.length; j++) {
      const b = foes[j]!
      if (b.state === 'dead') continue
      const need = ra + FOES[b.kind]!.radius + 0.5, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1e-6
      if (d >= need) continue
      const half = (need - d) / 2
      moveOnGround(level, phase, a, a.x - (dx / d) * half, a.z - (dz / d) * half, ra)
      moveOnGround(level, phase, b, b.x + (dx / d) * half, b.z + (dz / d) * half, FOES[b.kind]!.radius)
    }
  }
}

/** Wakes encounters, clears them, and rings the bell when the whole team is down. */
function follow(world: World): void {
  const e = world.level.encounters[world.encounter]!, { from, count } = foesOf(world, world.encounter)
  if (world.players.every((p) => p.state === 'down')) return fallen(world, from, count)
  if (!world.awake) {
    if (!world.players.some((p) => p.state !== 'down' && Math.hypot(p.x - e.x, p.z - e.z) < e.wake)) return
    world.awake = true
    for (let i = from; i < from + count; i++) world.foes[i]!.state = 'stalk'
    world.events.push({ type: 'wake', encounter: world.encounter })
    return
  }
  for (let i = from; i < from + count; i++) if (world.foes[i]!.state !== 'dead') return
  world.events.push({ type: 'cleared', encounter: world.encounter })
  for (const p of world.players) {
    if (p.state === 'down') { p.state = 'free'; p.t = 0 }
    p.hp = maxHp(p)
  }
  if (world.encounter === world.level.encounters.length - 1) return setStage(world, 'fallen')
  world.encounter++
  sleep(world)
}

/** The whole team is down: a toll, and then the fight starts over with every foe in it back. */
function fallen(world: World, from: number, count: number): void {
  const since = Math.min(...world.players.map((p) => p.t))
  if (since === 0) {
    world.tolls++
    world.events.push({ type: 'toll', count: world.tolls })
  }
  if (since < LIE) return
  if (world.tolls >= TOLLS) {
    setStage(world, 'over')
    world.events.push({ type: 'over' })
    return
  }
  const e = world.level.encounters[world.encounter]!
  for (let i = 0; i < count; i++) {
    const f = e.foes[i]!
    world.foes[from + i] = createFoe(world.nextId++, f.kind, f.x, groundAt(world.level, f.x, f.z), f.z, f.yaw)
  }
  sleep(world)
  stand(world, e.back)
  world.events.push({ type: 'stand' })
}

function offer(world: World): void {
  const boss = world.level.encounters[world.level.encounters.length - 1]!.foes[0]!.kind
  world.offers = world.players.map((p) => {
    const taken = Object.values(POWERS).find((x) => x.boss === boss && !p.powers.includes(x.id))
    const rest = Object.values(POWERS).filter((x) => !x.boss && !p.powers.includes(x.id)).map((x) => x.id)
    const three = taken ? [taken.id] : []
    while (three.length < 3 && rest.length) three.push(...rest.splice(Math.floor(random(world) * rest.length), 1))
    return three
  })
  setStage(world, 'falling')
  world.events.push({ type: 'offer' })
}

/** A player takes one of the powers on offer. When everyone has, the team lands on the next floor. */
export function choosePower(world: World, player: number, id: string): void {
  const three = world.offers[player]
  if (world.stage !== 'falling' || !three?.includes(id)) return
  world.players[player]!.powers.push(id)
  world.offers[player] = []
  if (world.offers.every((x) => !x.length)) land(world)
}

function land(world: World): void {
  enterLevel(world, world.depth + 1)
  world.events.push({ type: 'land', depth: world.depth })
}
