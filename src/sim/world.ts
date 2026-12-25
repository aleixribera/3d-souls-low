import { isClaimed, isUnder, landFoeBlows } from './blows.ts'
import { FOES } from './content/foes.ts'
import { LEVELS } from './content/levels.ts'
import { POWERS } from './content/powers.ts'
import { PLAYER } from './content/strikes.ts'
import { createFoe, stepFoe } from './foe.ts'
import { groundAt, moveOnGround } from './ground.ts'
import { random } from './math.ts'
import { createPlayer, maxHp, maxStamina, stepPlayer } from './player.ts'
import { DT, type Input, type Level, type Player, type World } from './types.ts'

/** The team's lives. */
export const TOLLS = 3
/** How long the team lies there before it stands up again, and how long a dead boss's floor holds. */
const LIE = 3.2
const HOLD = 3.4
/** Teammates nearer than this drift apart, at this speed. */
const APART = 1.1, DRIFT = 2.2
/** How much more a foe has for each player after the first. */
const MORE = { hp: 0.7, posture: 0.6 }

export const idle = (): Input => ({ mx: 0, mz: 0, light: false, heavy: false, guard: false, dash: false })

/** How many times over the tower can be gone down, each harder than the last. */
export const PEALS = 3

export function createWorld(seed: number, players = 1, depth = 0, peal = 0): World {
  const world: World = {
    tick: 0, seed, peal, depth: 0, level: levelAt(0), stage: 'play', t: 0, tolls: 0, encounter: 0, awake: false, phase: 0, wiped: -1,
    players: [], foes: [], nextId: 1, offers: [], events: [], deeds: [],
  }
  for (let i = 0; i < players; i++) world.players.push(createPlayer(i, 0, 0, 0, 0))
  enterLevel(world, depth)
  return world
}

export const levelAt = (depth: number): Level => LEVELS[depth]!

function enterLevel(world: World, depth: number): void {
  world.depth = depth
  world.level = levelAt(depth)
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
  world.wiped = -1
}

function stand(world: World, at: { x: number; z: number; yaw: number }): void {
  world.players.forEach((_, i) => place(world, i, at))
}

/** Puts a player somewhere, whole again and with nothing under way: it is a new life. */
export function place(world: World, i: number, at: { x: number; z: number; yaw: number }): void {
  const old = world.players[i]!, side = (i - (world.players.length - 1) / 2) * 1.3
  const x = at.x + Math.cos(at.yaw) * side, z = at.z - Math.sin(at.yaw) * side
  const p = createPlayer(old.id, x, groundAt(world.level, x, z), z, at.yaw)
  world.players[i] = Object.assign(p, { powers: old.powers, held: old.held, away: old.away, life: old.life + 1 })
  p.hp = maxHp(p)
  p.stamina = maxStamina(p)
}

/** The foes of the encounter the team is on: a slice of the level's list, in order. */
function foesOf(world: World, encounter: number): { from: number; count: number } {
  let from = 0
  for (let i = 0; i < encounter; i++) from += world.level.encounters[i]!.foes.length
  return { from, count: world.level.encounters[encounter]!.foes.length }
}

/** One fixed step of everything. `inputs` is by player, in the order of `world.players`. */
export function step(world: World, inputs: readonly Input[]): void {
  open(world)
  if (moves(world)) {
    for (let i = 0; i < world.players.length; i++) stepPlayer(world, world.players[i]!, inputs[i]!)
    for (const foe of world.foes) stepFoe(world, foe)
    landFoeBlows(world, world.players)
  }
  settle(world, world.players)
}

/** Starts a step. The server does the deeds it was told of between this and `stepTeam`. */
export function open(world: World): void {
  world.events.length = world.deeds.length = 0
  world.tick++
  world.t += DT
}

/** The server's share of a step: the foes and the run. */
export function stepTeam(world: World): void {
  if (moves(world)) for (const foe of world.foes) stepFoe(world, foe)
  settle(world, [])
}

/** A client's share: its own player, against foes the server moves. */
export function stepOwn(world: World, p: Player, input: Input): void {
  if (moves(world)) stepPlayer(world, p, input)
}

/** Whether bodies move: not during the fall, nor after the end. */
export const moves = (world: World): boolean => world.stage === 'play' || world.stage === 'fallen'

function settle(world: World, players: readonly Player[]): void {
  // Everyone has chosen, or there was nothing left to choose.
  if (world.stage === 'falling' && (!world.offers.length || (world.t > HOLD && world.offers.every((x) => !x.length)))) land(world)
  if (!moves(world)) return
  bury(world)
  separate(world, players)
  if (world.stage === 'play') follow(world)
  else if (world.t > HOLD) {
    if (world.depth < LEVELS.length - 1) offer(world)
    else setStage(world, 'won')
  }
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

/** A player gives way to a foe and two foes share it. Teammates drift apart only while they stand still, so nobody is shoved out of a deflect or held back. */
export function separate(world: World, players: readonly Player[]): void {
  const { foes, level, phase } = world
  for (const p of players) {
    if (p.state !== 'free' || Math.hypot(p.vx, p.vz) > 0.5) continue
    const q = world.players.find((q) => q !== p && !q.away && q.state !== 'down' && Math.hypot(p.x - q.x, p.z - q.z) < APART)
    if (!q) continue
    const dx = p.x - q.x, dz = p.z - q.z
    // Two in the very same place still part, each its own way.
    const yaw = Math.hypot(dx, dz) > 0.01 ? Math.atan2(dx, dz) : p.id * 1.6
    moveOnGround(level, phase, p, p.x + Math.sin(yaw) * DRIFT * DT, p.z + Math.cos(yaw) * DRIFT * DT, PLAYER.radius)
  }
  for (let i = 0; i < foes.length; i++) {
    const a = foes[i]!
    if (a.state === 'dead') continue
    const ra = FOES[a.kind]!.radius
    if (!isUnder(a)) for (const p of players) {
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

export const present = (world: World): Player[] => world.players.filter((p) => !p.away)

/** Wakes encounters, clears them, and rings the bell when the whole team is down. */
function follow(world: World): void {
  const e = world.level.encounters[world.encounter]!, { from, count } = foesOf(world, world.encounter), team = present(world)
  const foes = world.foes.slice(from, from + count)
  if (!world.awake) {
    if (!team.some((p) => p.state !== 'down' && Math.hypot(p.x - e.x, p.z - e.z) < e.wake)) return
    world.awake = true
    for (const foe of foes) {
      foe.state = 'stalk'
      foe.hp = foe.hpMax *= 1 + MORE.hp * (team.length - 1)
      foe.postureMax *= 1 + MORE.posture * (team.length - 1)
    }
    world.events.push({ type: 'wake', encounter: world.encounter })
    return
  }
  if (world.wiped >= 0) return fallen(world, from, count)
  if (foes.some((f) => f.state !== 'dead')) {
    if (!team.length || team.some((p) => p.state !== 'down')) return
    world.wiped = 0
    world.tolls++
    world.events.push({ type: 'toll', count: world.tolls })
    return
  }
  world.events.push({ type: 'cleared', encounter: world.encounter })
  for (const p of world.players) mend(p)
  if (world.encounter === world.level.encounters.length - 1) return setStage(world, 'fallen')
  world.encounter++
  sleep(world)
}

/** What a won fight gives everyone: health, and their feet. */
export function mend(p: Player): void {
  if (p.state === 'down') { p.state = 'free'; p.t = 0; p.life++ }
  p.hp = maxHp(p)
  p.spared = false
}

/** The whole team is down: when it has lain there, the fight starts over with every foe in it back. */
function fallen(world: World, from: number, count: number): void {
  if ((world.wiped += DT) < LIE) return
  if (world.tolls >= TOLLS) return setStage(world, 'over')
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
  world.offers = world.players.map((p) => (p.away ? [] : threeFor(world, p, boss)))
  setStage(world, 'falling')
  world.events.push({ type: 'offer' })
}

/** Three powers the player does not have yet; the boss's own first. */
export function threeFor(world: World, p: Player, boss = ''): string[] {
  const own = Object.values(POWERS).find((x) => x.boss === boss && !p.powers.includes(x.id))
  const rest = Object.values(POWERS).filter((x) => !x.boss && !p.powers.includes(x.id)).map((x) => x.id)
  const three = own ? [own.id] : []
  while (three.length < 3 && rest.length) three.push(...rest.splice(Math.floor(random(world) * rest.length), 1))
  return three
}

/** A player takes one of the powers on offer. When everyone has, the next step lands the team on the next floor. */
export function choosePower(world: World, player: number, id: string): void {
  const three = world.offers[player]
  if (world.stage !== 'falling' || !three?.includes(id)) return
  world.players[player]!.powers.push(id)
  world.offers[player] = []
  if (world.offers.every((x) => !x.length)) world.offers = []
}

function land(world: World): void {
  enterLevel(world, world.depth + 1)
  world.events.push({ type: 'land', depth: world.depth })
}
