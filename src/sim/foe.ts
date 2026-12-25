import { attackOf, isAbsent, isClaimed, momentOf, spentAt } from './blows.ts'
import { FOES } from './content/foes.ts'
import { moveOnGround } from './ground.ts'
import { random, turn, turnTo, yawOf } from './math.ts'
import { DT, type Attack, type Foe, type FoeKind, type Player, type World } from './types.ts'

export function createFoe(id: number, kind: string, x: number, y: number, z: number, yaw: number): Foe {
  const { hp, posture } = FOES[kind]!
  return {
    id, kind, of: 0, x, y, z, yaw, vx: 0, vz: 0, hp, hpMax: hp, posture: 0, postureMax: posture, state: 'wait', t: 0, attack: '', rings: 0, openFor: 0, attacks: 0, breaks: 0, finished: 0, met: [], struck: [],
    target: -1, rest: 1, last: '', side: 1, phase: 0, sinceHit: 9,
  }
}

/** How long a foe of a later wave takes to come up. */
export const RISE = 0.9

export function stepFoe(world: World, foe: Foe): void {
  const kind = FOES[foe.kind]!
  foe.t += DT
  foe.sinceHit += DT
  foe.vx = foe.vz = 0
  if (foe.state === 'rise') {
    const p = nearest(world, foe)
    if (p) foe.yaw = yawOf(p.x - foe.x, p.z - foe.z)
    if (foe.t < RISE) return
    calm(world, foe, kind, 0.5)
  }
  if (isAbsent(foe)) return
  if (foe.sinceHit > 2.5 && foe.state === 'stalk') foe.posture = Math.max(0, foe.posture - foe.postureMax * 0.05 * DT)
  const player = nearest(world, foe)
  switch (foe.state) {
    case 'recoil':
      if (foe.t > foe.openFor) calm(world, foe, kind, 0.25)
      break
    case 'broken':
      if (isClaimed(world, foe)) foe.t = Math.min(foe.t, 1)
      if (foe.t > kind.broken) calm(world, foe, kind, 0.4)
      break
    case 'attack': attack(world, foe, kind, player); break
    case 'stalk': if (player) stalk(world, foe, kind, player); break
  }
  if (foe.vx || foe.vz) moveOnGround(world, foe, foe.x + foe.vx * DT, foe.z + foe.vz * DT, kind.radius)
  const a = foe.state === 'attack' ? attackOf(foe)! : undefined
  if (a && (a.echo || a.blows.some((b) => b.shape.type === 'bolt'))) {
    let i = 0
    for (const b of a.blows) {
      if (b.echo) continue
      if (foe.t < momentOf(a, b) + DT / 2) { foe.struck[i] = foe.x; foe.struck[i + 1] = foe.z; foe.struck[i + 2] = foe.yaw }
      i += 3
    }
  }
}

/** In each later peal: this share less rest between attacks, and phases that begin with this much more health left. */
const LESS_REST = 0.2, SOONER = 0.08

/** Back to stalking. `share` scales the wait before the next attack. */
function calm(world: World, foe: Foe, kind: FoeKind, share = 1): void {
  const [least, most] = kind.rest[Math.min(foe.phase, kind.rest.length - 1)]!
  foe.state = 'stalk'
  foe.t = 0
  foe.attack = ''
  foe.rest = (least + (most - least) * random(world)) * share * (1 - LESS_REST * world.peal)
  foe.side = random(world) < 0.5 ? -1 : 1
}

function nearest(world: World, foe: Foe): Player | undefined {
  let best: Player | undefined, score = Infinity
  for (const p of world.players) {
    if (p.state === 'down' || p.away) continue
    const d = Math.hypot(p.x - foe.x, p.z - foe.z) - (p.id === foe.target ? 2 : 0)
    if (d < score) { score = d; best = p }
  }
  foe.target = best?.id ?? -1
  return best
}

function stalk(world: World, foe: Foe, kind: FoeKind, p: Player): void {
  // A phase starts between attacks, never by cutting one short.
  if (foe.phase < kind.phases.length && foe.hp <= foe.hpMax * (kind.phases[foe.phase]! + SOONER * world.peal)) {
    foe.phase++
    if (kind.boss) world.phase = foe.phase
    foe.rest = 1.4
    world.events.push({ type: 'phase', foe: foe.id, phase: foe.phase })
  }
  const dx = p.x - foe.x, dz = p.z - foe.z, d = Math.hypot(dx, dz) || 1
  foe.yaw = turnTo(foe.yaw, yawOf(dx, dz), 4.5 * DT)
  foe.rest -= DT
  const due = kind.bronze && foe.rings >= kind.bronze.rings ? kind.bronze.answer : kind.parry && foe.rings > kind.parry.after ? kind.parry.answer : ''
  const answer = due ? kind.attacks.find((a) => a.id === due) : undefined
  if (answer) foe.rings = 0
  const next = answer ?? (foe.rest <= 0 && Math.abs(turn(foe.yaw, yawOf(dx, dz))) < 0.6 && mayAttack(world, foe) ? choose(world, foe, kind, d) : undefined)
  if (next) {
    foe.state = 'attack'
    foe.t = 0
    foe.attack = foe.last = next.id
    foe.attacks++
    foe.met = next.blows.map(() => 0)
    foe.struck = []
    world.events.push({ type: 'attack', foe: foe.id, attack: next.id })
    return
  }
  // Hold the distance and circle; close in when it is time to strike and nothing reaches.
  const keep = foe.rest <= 0 ? kind.keep * 0.6 : kind.keep
  const closing = d > keep + 0.5 ? 1 : d < keep - 0.9 && foe.rest > 0 ? -0.55 : 0
  const speed = kind.speed * (foe.rest <= 0 || d > keep + 4 ? 1.5 : 1)
  const round = closing > 0 ? 0.25 : 0.5
  foe.vx = ((dx / d) * closing + (dz / d) * foe.side * round) * speed
  foe.vz = ((dz / d) * closing - (dx / d) * foe.side * round) * speed
}

/** One foe presses for every two players, or as many as the fight says; another may start once a string is spent. */
function mayAttack(world: World, foe: Foe): boolean {
  let room = Math.ceil(world.players.filter((p) => !p.away).length / 2) * (world.level.encounters[foe.of]?.press ?? 1)
  for (const other of world.foes) {
    if (other === foe || other.state !== 'attack') continue
    if (other.t < spentAt(attackOf(other)!) + 0.3 && --room <= 0) return false
  }
  return true
}

function choose(world: World, foe: Foe, kind: FoeKind, d: number): Attack | undefined {
  let total = 0
  for (const a of kind.attacks) total += weigh(a, foe, d)
  let pick = random(world) * total
  for (const a of kind.attacks) {
    const w = weigh(a, foe, d)
    if (w > 0 && (pick -= w) <= 0) return a
  }
  return undefined
}

const weigh = (a: Attack, foe: Foe, d: number): number =>
  d < a.from || d > a.to || (a.phase ?? 0) > foe.phase || (a.upTo ?? 9) < foe.phase ? 0 : a.id === foe.last ? a.weight * 0.2 : a.weight

/** It stays where it is this long before it comes up, so the rings can be trusted; and comes up this far from its target. */
const SURE = 0.35, SHORT = 2

/** Under the water, after its target. */
function hunt(foe: Foe, speed: number, p: Player | undefined): void {
  if (!p || !speed) return
  const dx = p.x - foe.x, dz = p.z - foe.z, d = Math.hypot(dx, dz) || 1
  const go = Math.max(-speed, Math.min(speed, (d - SHORT) / DT))
  foe.vx = (dx / d) * go
  foe.vz = (dz / d) * go
}

function attack(world: World, foe: Foe, kind: FoeKind, p: Player | undefined): void {
  const a = attackOf(foe)!
  if (a.dies && foe.t > spentAt(a)) { foe.hp = 0; return }
  if (a.mend && foe.t >= a.mend.t && foe.t - DT < a.mend.t) {
    for (const f of world.foes) if (f !== foe && f.of === foe.of && !isAbsent(f)) f.hp = Math.min(f.hpMax, f.hp + f.hpMax * a.mend.share)
    world.events.push({ type: 'mend', foe: foe.id })
  }
  if (foe.t >= a.end) return calm(world, foe, kind)
  a.call?.forEach((at, index) => { if (foe.t >= at && foe.t - DT < at) world.events.push({ type: 'call', foe: foe.id, index }) })
  if (p) {
    const aim = a.aim.find((x) => foe.t < x.until)
    if (aim) foe.yaw = turnTo(foe.yaw, yawOf(p.x - foe.x, p.z - foe.z), aim.rate * DT)
  }
  const under = a.under?.find((u) => foe.t >= u.from && foe.t < u.to)
  if (under) return hunt(foe, under.speed * (foe.t < under.to - SURE ? 1 : 0), p)
  const drive = a.drive?.find((x) => foe.t >= x.from && foe.t < x.to)
  if (!drive) return
  // A step in stops short of the player; a charge (one that is itself the blow) does not.
  const ram = a.blows.some((b) => b.red && b.shape.type === 'disc')
  if (!ram && drive.speed > 0 && p && Math.hypot(p.x - foe.x, p.z - foe.z) < kind.radius + 1.3) return
  foe.vx = Math.sin(foe.yaw) * drive.speed
  foe.vz = Math.cos(foe.yaw) * drive.speed
}
