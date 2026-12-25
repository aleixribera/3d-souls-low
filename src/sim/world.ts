import { isClaimed, isUnder, landFoeBlows, landTraps, trapFoes } from './blows.ts'
import { FOES } from './content/foes.ts'
import { LEVELS } from './content/levels.ts'
import { isFree, POWERS } from './content/powers.ts'
import { PLAYER } from './content/strikes.ts'
import { createFoe, stepFoe } from './foe.ts'
import { groundAt, isOnFloor, moveOnGround } from './ground.ts'
import { random } from './math.ts'
import { createPlayer, maxHp, maxStamina, stepPlayer } from './player.ts'
import { DT, type Foe, type Input, type Level, type Player, type World } from './types.ts'

/** The team's lives, whole again at every bell to rest at and on every floor. */
export const TOLLS = 3
/** How long the team lies there before it stands up again, and how long a dead boss's floor holds. */
const LIE = 3.2
const HOLD = 3.4
/** A bell to rest at is reached this near to it. */
const AT_BELL = 3.2
/** Teammates nearer than this drift apart, at this speed. */
const APART = 1.1, DRIFT = 2.2
/** How much more a foe has for each player after the first. */
const MORE = { hp: 0.7, posture: 0.6 }

export const idle = (): Input => ({ mx: 0, mz: 0, light: false, heavy: false, guard: false, dash: false, art: false })

/** How many times over the tower can be gone down, each harder than the last. */
export const PEALS = 3

export function createWorld(seed: number, players = 1, depth = 0, peal = 0): World {
  const world: World = {
    tick: 0, seed, peal, depth: 0, level: levelAt(0), stage: 'play', t: 0, tolls: 0, rung: 0, encounter: 0, awake: false, head: 0, rested: false, phase: 0, fell: -1, falls: 0, wiped: -1,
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
  world.encounter = world.head = 0
  world.rested = false
  world.tolls = 0
  world.fell = -1
  world.falls = 0
  world.foes = []
  world.offers = []
  setStage(world, 'play')
  people(world)
  sleep(world)
  stand(world, world.level.start)
}

/** Puts a run at the head of one of its floor's fights. */
export function goTo(world: World, encounter: number): void {
  world.encounter = world.head = encounter
  world.foes = []
  people(world)
  sleep(world)
  world.rested = encounter > 0
  stand(world, encounter ? world.level.encounters[encounter]!.back : world.level.start)
}

/** The foes of the fight ahead and of the one after it stand where they wait; those of fights long past are gone. */
function people(world: World): void {
  world.foes = world.foes.filter((f) => f.of >= world.encounter - 1)
  for (const n of [world.encounter, world.encounter + 1]) if (world.level.encounters[n] && !world.foes.some((f) => f.of === n)) summon(world, n)
}

function summon(world: World, of: number): void {
  const { level } = world
  for (const f of level.encounters[of]!.foes) {
    const foe = createFoe(world.nextId++, f.kind, f.x, groundAt(level, f.x, f.z), f.z, f.yaw)
    foe.of = of
    if (f.wave) foe.state = 'buried'
    // The deeper, the more it takes, and the surer it stands: the players have grown as well.
    foe.hp = foe.hpMax *= level.might ?? 1
    foe.postureMax *= 0.5 + 0.5 * (level.might ?? 1)
    world.foes.push(foe)
  }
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
  world.players[i] = Object.assign(p, { powers: old.powers, held: old.held, art: old.art, away: old.away, life: old.life + 1 })
  p.hp = maxHp(p)
  p.stamina = maxStamina(p)
}

/** One fixed step of everything. `inputs` is by player, in the order of `world.players`. */
export function step(world: World, inputs: readonly Input[]): void {
  open(world)
  if (moves(world)) {
    for (let i = 0; i < world.players.length; i++) stepPlayer(world, world.players[i]!, inputs[i]!)
    for (const foe of world.foes) stepFoe(world, foe)
    landFoeBlows(world, world.players)
    landTraps(world, world.players)
    trapFoes(world)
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
  if (moves(world)) {
    for (const foe of world.foes) stepFoe(world, foe)
    trapFoes(world)
  }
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
  if (world.stage === 'rest' && world.offers.every((x) => !x.length)) setStage(world, 'play')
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
  const { foes } = world
  for (const p of players) {
    if (p.state !== 'free' || Math.hypot(p.vx, p.vz) > 0.5) continue
    const q = world.players.find((q) => q !== p && !q.away && q.state !== 'down' && Math.hypot(p.x - q.x, p.z - q.z) < APART)
    if (!q) continue
    const dx = p.x - q.x, dz = p.z - q.z
    // Two in the very same place still part, each its own way.
    const yaw = Math.hypot(dx, dz) > 0.01 ? Math.atan2(dx, dz) : p.id * 1.6
    moveOnGround(world, p, p.x + Math.sin(yaw) * DRIFT * DT, p.z + Math.cos(yaw) * DRIFT * DT, PLAYER.radius)
  }
  for (let i = 0; i < foes.length; i++) {
    const a = foes[i]!
    if (isGone(a)) continue
    const ra = FOES[a.kind]!.radius
    if (!isUnder(a)) for (const p of players) {
      const need = ra + PLAYER.radius, dx = p.x - a.x, dz = p.z - a.z, d = Math.hypot(dx, dz) || 1e-6
      if (d < need && p.state !== 'down' && p.state !== 'art') moveOnGround(world, p, a.x + (dx / d) * need, a.z + (dz / d) * need, PLAYER.radius)
    }
    for (let j = i + 1; j < foes.length; j++) {
      const b = foes[j]!
      if (isGone(b)) continue
      const need = ra + FOES[b.kind]!.radius + 0.5, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1e-6
      if (d >= need) continue
      const half = (need - d) / 2
      moveOnGround(world, a, a.x - (dx / d) * half, a.z - (dz / d) * half, ra)
      moveOnGround(world, b, b.x + (dx / d) * half, b.z + (dz / d) * half, FOES[b.kind]!.radius)
    }
  }
}

const isGone = (f: Foe): boolean => f.state === 'dead' || f.state === 'buried'

export const present = (world: World): Player[] => world.players.filter((p) => !p.away)

/** Whether a player has walked round the foes of a long way's room, deep into it, without waking them. */
function isPast(world: World, p: Player): boolean {
  const room = world.level.rooms?.find((r) => r.encounter === world.encounter)
  const { back } = world.level.encounters[world.encounter]!
  return !!room && Math.hypot(p.x - back.x, p.z - back.z) > room.r && isOnFloor(world.level.floors[room.floor]!, p.x, p.z)
}

/** Wakes encounters, clears them, and rings the bell when the whole team is down. */
function follow(world: World): void {
  const e = world.level.encounters[world.encounter]!, team = present(world), foes = world.foes.filter((f) => f.of === world.encounter)
  if (!world.awake) {
    const { rest } = e
    if (rest && !world.rested && team.some((p) => p.state !== 'down' && Math.hypot(p.x - rest.x, p.z - rest.z) < AT_BELL)) return sit(world)
    if (!team.some((p) => p.state !== 'down' && (Math.hypot(p.x - e.x, p.z - e.z) < e.wake || isPast(world, p)))) return
    world.awake = true
    for (const foe of foes) {
      if (foe.state === 'wait') foe.state = 'stalk'
      foe.hp = foe.hpMax *= 1 + MORE.hp * (team.length - 1)
      foe.postureMax *= 1 + MORE.posture * (team.length - 1)
    }
    world.events.push({ type: 'wake', encounter: world.encounter })
    return
  }
  if (world.wiped >= 0) return fallen(world)
  if (foes.some((f) => f.state !== 'dead')) {
    if (foes.every(isGone)) rouse(world, foes)
    if (!team.length || team.some((p) => p.state !== 'down')) return
    world.wiped = 0
    world.tolls++
    world.rung++
    if (world.encounter > world.fell) { world.fell = world.encounter; world.falls = 0 }
    world.falls++
    world.events.push({ type: 'toll', count: world.tolls })
    return
  }
  world.events.push({ type: 'cleared', encounter: world.encounter })
  for (const p of world.players) mend(p)
  if (world.encounter === world.level.encounters.length - 1) return setStage(world, 'fallen')
  world.encounter++
  world.rested = false
  // A short floor has no bell to go back to: its boss is not lost again.
  if (!world.level.rooms && world.encounter === world.level.encounters.length - 1) world.head = world.encounter
  people(world)
  sleep(world)
}

/** The next wave comes up. */
function rouse(world: World, foes: readonly Foe[]): void {
  const wave = (f: Foe): number => world.level.encounters[f.of]!.foes[foes.indexOf(f)]!.wave ?? 0
  const next = Math.min(...foes.filter((f) => f.state === 'buried').map(wave))
  for (const f of foes) if (f.state === 'buried' && wave(f) === next) { f.state = 'rise'; f.t = 0 }
  world.events.push({ type: 'wave', encounter: world.encounter })
}

/** The team is at a bell: its tolls are forgiven, a lost run goes on from here, and everyone takes something small along. */
function sit(world: World): void {
  world.rested = true
  world.head = world.encounter
  world.tolls = 0
  for (const p of world.players) { mend(p); p.vx = p.vz = 0 }
  world.offers = world.players.map((p) => (p.away ? [] : boonsFor(world, p)))
  setStage(world, 'rest')
  world.events.push({ type: 'rest', encounter: world.encounter })
}

/** After the third toll: once more from the last bell. */
export function retake(world: World): void {
  if (world.stage !== 'over') return
  world.tolls = 0
  setStage(world, 'play')
  goTo(world, world.head)
  world.events.push({ type: 'stand' })
}

/** What a won fight gives everyone: health, and their feet. */
export function mend(p: Player): void {
  if (p.state === 'down') { p.state = 'free'; p.t = 0; p.life++ }
  p.hp = maxHp(p)
  p.spared = false
}

/** The whole team is down: when it has lain there, the fight starts over with every foe in it back. */
function fallen(world: World): void {
  if ((world.wiped += DT) < LIE) return
  if (world.tolls >= TOLLS) return setStage(world, 'over')
  const e = world.level.encounters[world.encounter]!
  world.foes = world.foes.filter((f) => f.of !== world.encounter)
  summon(world, world.encounter)
  sleep(world)
  stand(world, e.back)
  world.events.push({ type: 'stand' })
}

function offer(world: World): void {
  const boss = world.level.encounters[world.level.encounters.length - 1]!.foes[0]!.kind
  world.offers = world.players.map((p) => (p.away ? [] : threeFor(world, p, boss, world.level.gift)))
  setStage(world, 'falling')
  world.events.push({ type: 'offer' })
}

/** Up to `count` of these, picked by chance. */
function some(world: World, from: string[], count: number): string[] {
  const out: string[] = []
  while (out.length < count && from.length) out.push(...from.splice(Math.floor(random(world) * from.length), 1))
  return out
}

/** Three small things a bell gives, of those the player can still take. */
export const boonsFor = (world: World, p: Player): string[] => some(world, Object.values(POWERS).filter((x) => x.stack && isFree(p.powers, x.id)).map((x) => x.id), 3)

/** Three powers the player does not have yet; the boss's own first. A floor's `gift` is what it offers, if anything of it is left. */
export function threeFor(world: World, p: Player, boss = '', gift: readonly string[] = []): string[] {
  const given = gift.filter((id) => isFree(p.powers, id))
  if (given.length) return given
  const own = Object.values(POWERS).find((x) => x.boss === boss && !p.powers.includes(x.id))
  const rest = Object.values(POWERS).filter((x) => !x.boss && !x.stack && !x.art && !p.powers.includes(x.id)).map((x) => x.id)
  return own ? [own.id, ...some(world, rest, 2)] : some(world, rest, 3)
}

/** What a player has been offered by the time a team stands at the head of this fight, in order. */
export function offersBefore(depth: number, encounter: number): { boon: boolean; depth: number }[] {
  const out: { boon: boolean; depth: number }[] = []
  for (let d = 0; d <= depth; d++) {
    LEVELS[d]!.encounters.forEach((e, i) => { if (e.rest && (d < depth || i <= encounter)) out.push({ boon: true, depth: d }) })
    if (d < depth) out.push({ boon: false, depth: d })
  }
  return out
}

/** Takes the first of everything offered on the way here: for someone who joins, and for the reports. */
export function equip(world: World, p: Player, depth: number, encounter: number): void {
  for (const o of offersBefore(depth, encounter)) {
    const { gift, encounters } = LEVELS[o.depth]!
    const [first] = o.boon ? boonsFor(world, p) : threeFor(world, p, encounters[encounters.length - 1]!.foes[0]!.kind, gift)
    if (first) p.powers.push(first)
  }
}

/** A player takes one of the powers on offer. When everyone has, the next step lands the team on the next floor, or lets it go on. */
export function choosePower(world: World, player: number, id: string): void {
  const three = world.offers[player]
  if ((world.stage !== 'falling' && world.stage !== 'rest') || !three?.includes(id)) return
  world.players[player]!.powers.push(id)
  world.offers[player] = []
  if (world.offers.every((x) => !x.length)) world.offers = []
}

function land(world: World): void {
  enterLevel(world, world.depth + 1)
  world.events.push({ type: 'land', depth: world.depth })
}
