import { PLAYER } from './content/strikes.ts'
import { bonus } from './content/powers.ts'
import { FOES } from './content/foes.ts'
import { turn, yawOf } from './math.ts'
import { maxHp, maxStamina, spend } from './player.ts'
import { DT, type Attack, type Blow, type Deed, type Foe, type Player, type Shape, type World } from './types.ts'

/** Does a blow of this shape, `age` seconds after it landed, touch a body? */
function touches(shape: Shape, from: { x: number; z: number; yaw: number }, age: number, x: number, z: number, radius: number): boolean {
  const dx = x - from.x, dz = z - from.z
  const sin = Math.sin(from.yaw), cos = Math.cos(from.yaw)
  const ahead = dx * sin + dz * cos, side = dx * cos - dz * sin
  switch (shape.type) {
    case 'arc': {
      const d = Math.hypot(dx, dz)
      if (d > shape.r + radius) return false
      return d < radius || Math.abs(turn(shape.at ?? 0, Math.atan2(side, ahead))) <= shape.half
    }
    case 'disc':
      return Math.hypot(side, ahead - shape.z) <= shape.r + radius
    case 'lane':
      return ahead > -radius && ahead < shape.length + radius && Math.abs(side) < shape.half + radius
    case 'wave': {
      const front = age * shape.speed
      return front <= shape.max && Math.abs(Math.hypot(side, ahead - shape.z) - front) < shape.width / 2 + radius
    }
  }
}

/** The moment the foe's string is spent: from here to the attack's end it is open. */
export function spentAt(attack: Attack): number {
  const last = attack.blows[attack.blows.length - 1]!
  return last.t + (last.shape.type === 'wave' ? 0.15 : last.for)
}

export function attackOf(foe: Foe): Attack | undefined {
  return foe.attack ? FOES[foe.kind]!.attacks.find((a) => a.id === foe.attack) : undefined
}

/** When a blow has its place: as it lands, or at the end of the charge that carries it. */
export function momentOf(attack: Attack, blow: Blow): number {
  return attack.drive?.find((d) => d.speed > 0 && d.from < blow.t && blow.t < d.to)?.to ?? blow.t
}

/** The next blow to land at `t`, of the foe itself or of anyone; one that has just landed still counts. */
export const nextBlow = (attack: Attack, t: number, own = false): Blow | undefined => attack.blows.find((b) => t < b.t + 0.12 && !(own && b.echo))

/** Where a blow comes from: the foe, or for an echo the place of the blow it repeats. */
export function originOf(foe: Foe, attack: Attack, index: number): { x: number; z: number; yaw: number } {
  if (!attack.blows[index]!.echo) return foe
  let own = 0, echoes = 0
  attack.blows.forEach((b, i) => { if (!b.echo) own++; else if (i < index) echoes++ })
  const at = (echoes % own) * 3
  return { x: foe.struck[at]!, z: foe.struck[at + 1]!, yaw: foe.struck[at + 2]! }
}

/** How long a foe that hides takes to sink once it is done. */
const SINK = 0.5

/** Under the water: nothing reaches it and it touches nothing. */
export function isUnder(foe: Foe): boolean {
  if (foe.state === 'stalk') return FOES[foe.kind]!.hides === true && foe.t > SINK
  return foe.state === 'attack' && (attackOf(foe)!.under?.some((u) => foe.t >= u.from && foe.t < u.to) ?? false)
}

export function isOpen(foe: Foe): boolean {
  if (foe.state === 'recoil' || foe.state === 'broken') return true
  if (FOES[foe.kind]!.bronze) return false
  const attack = foe.state === 'attack' ? attackOf(foe) : undefined
  return attack !== undefined && foe.t > spentAt(attack)
}

/** Whether someone is about to run this foe through: it is theirs, and it lives until they do. */
export const isClaimed = (world: World, foe: Foe): boolean =>
  world.players.some((p) => p.state === 'finish' && p.target === foe.id && p.t < PLAYER.finish.hit && !p.away)

function strainFoe(world: World, foe: Foe, amount: number): void {
  if (foe.state === 'broken' || foe.state === 'dead') return
  foe.posture += amount
  foe.sinceHit = 0
  if (foe.posture < foe.postureMax) return
  foe.posture = 0
  foe.state = 'broken'
  foe.t = 0
  foe.attack = ''
  foe.breaks++
  foe.rings = 0
  world.events.push({ type: 'broken', foe: foe.id })
}

/** Does a deed to its foe. One that comes too late for its attack or its break only does what still makes sense. */
export function apply(world: World, deed: Deed): void {
  const foe = world.foes.find((f) => f.id === deed.foe)
  if (!foe || foe.state === 'dead' || foe.state === 'wait') return
  if (deed.type === 'met') {
    const running = foe.state === 'attack' && foe.attacks === deed.attack
    if (running) foe.met[deed.index]! |= 1 << deed.by
    if (!deed.posture) return
    strainFoe(world, foe, deed.posture)
    if (!deed.last || !running || foe.state !== 'attack') return
    foe.rings = 0
    foe.openFor = attackOf(foe)!.recoil ?? FOES[foe.kind]!.recoil
    foe.state = 'recoil'
    foe.t = 0
    foe.attack = ''
    return
  }
  if (deed.finish) {
    if (foe.finished >= deed.finish) return
    foe.finished = deed.finish
    foe.openFor = FOES[foe.kind]!.recoil
    foe.state = 'recoil'
    foe.t = 0
    foe.attack = ''
    world.events.push({ type: 'finished', foe: foe.id, player: deed.by })
  }
  if (FOES[foe.kind]!.bronze && !deed.open && !deed.finish) {
    foe.rings++
    return
  }
  foe.hp = Math.max(0, foe.hp - deed.damage)
  foe.sinceHit = 0
  // Pressing a foe that is not open only makes it answer sooner.
  if (!deed.open && foe.state === 'stalk') foe.rest -= 0.22
  if (foe.hp > 0) strainFoe(world, foe, deed.posture)
}

function enact(world: World, deed: Deed): void {
  world.deeds.push(deed)
  apply(world, deed)
}

/** Every blow of every foe against these players, this step. */
export function landFoeBlows(world: World, players: readonly Player[]): void {
  for (const foe of world.foes) {
    if (foe.state !== 'attack' || foe.hp <= 0) continue
    const attack = attackOf(foe)!, number = foe.attacks
    for (let i = 0; i < attack.blows.length; i++) {
      const blow = attack.blows[i]!, age = foe.t - blow.t
      if (age < 0 || age > blow.for) continue
      if (age < DT) world.events.push({ type: 'blow', foe: foe.id, attack: attack.id, index: i })
      const met = foe.met[i]!, from = originOf(foe, attack, i)
      for (const p of players) {
        if (p.state === 'down' || p.state === 'finish' || p.away || met & (1 << p.id)) continue
        if (touches(blow.shape, from, age, p.x, p.z, PLAYER.radius)) meet(world, foe, attack, number, i, p)
      }
      // Everyone the blow reached has been judged; what was to follow it is lost.
      if (foe.state !== 'attack') break
    }
  }
}

function meet(world: World, foe: Foe, attack: Attack, number: number, index: number, p: Player): void {
  const { dash } = PLAYER, blow = attack.blows[index]!, last = index === attack.blows.length - 1
  const tell = (posture: number): void => enact(world, { type: 'met', foe: foe.id, by: p.id, attack: number, index, posture, last })
  if (p.state === 'dash' && p.t >= dash.safeFrom && p.t <= dash.safeTo + bonus(p.powers, 'dash')) {
    world.events.push({ type: 'evade', foe: foe.id, player: p.id })
    if (bonus(p.powers, 'slip')) p.edge = PLAYER.edge
    tell(0)
    return
  }
  const facing = Math.abs(turn(p.yaw, yawOf(foe.x - p.x, foe.z - p.z))) <= PLAYER.guardHalf
  if (p.state === 'guard' && facing && !blow.red) {
    if (p.guardFor <= PLAYER.deflect[Math.min(p.misses, PLAYER.deflect.length - 1)]!) {
      p.misses = 0
      p.sinceGuard = PLAYER.forgive
      p.edge = PLAYER.edge
      p.streak = Math.min(p.streak + 1, PLAYER.streak)
      p.stamina = Math.min(maxStamina(p), p.stamina + PLAYER.deflectBreath)
      world.events.push({
        type: 'deflect', foe: foe.id, player: p.id, last,
        x: p.x + Math.sin(p.yaw) * 0.8, y: p.y + 1.3, z: p.z + Math.cos(p.yaw) * 0.8,
      })
      tell(blow.posture * (1 + bonus(p.powers, 'deflectPosture')))
      return
    }
    tell(0)
    world.events.push({ type: 'block', foe: foe.id, player: p.id })
    spend(p, blow.posture * 1.4)
    harm(world, p, blow.damage * PLAYER.chip * (1 - bonus(p.powers, 'chip')))
    if (p.stamina <= 0 && p.hp > 0) {
      p.state = 'guardbroken'
      p.t = 0
      world.events.push({ type: 'guardbreak', player: p.id })
    }
    return
  }
  tell(0)
  p.streak = 0
  const push = blow.push ?? 0, away = yawOf(p.x - foe.x, p.z - foe.z)
  p.vx = Math.sin(away) * push
  p.vz = Math.cos(away) * push
  world.events.push({ type: 'hurt', foe: foe.id, player: p.id, damage: blow.damage, attack: attack.id })
  harm(world, p, blow.damage)
  if (p.hp <= 0) return
  p.state = 'hurt'
  p.t = 0
  p.strike = ''
  p.combo = 0
}

/** How much harder every blow is in each later peal. */
const HARDER = 0.2

function harm(world: World, p: Player, plain: number): void {
  if (!plain) return
  const damage = plain * (1 + HARDER * world.peal)
  p.hp = Math.max(0, p.hp - damage)
  p.rally = damage
  p.rallyFor = PLAYER.rally
  const spare = bonus(p.powers, 'spare')
  if (p.hp <= 0 && spare && !p.spared) {
    p.spared = true
    p.hp = spare
    world.events.push({ type: 'spared', player: p.id })
  }
  if (p.hp > 0) return
  p.state = 'down'
  p.t = 0
  p.strike = ''
  p.queued = ''
  world.events.push({ type: 'down', player: p.id })
}

/** A player's blow on one foe. */
export function strikeFoe(world: World, p: Player, foe: Foe, strike: string, damage: number, posture: number): void {
  const open = isOpen(foe), d = Math.hypot(foe.x - p.x, foe.z - p.z) || 1, skin = Math.max(0, d - FOES[foe.kind]!.radius) / d
  const at = { x: p.x + (foe.x - p.x) * skin, y: p.y + 1.3, z: p.z + (foe.z - p.z) * skin }
  const finish = strike === 'finish' ? foe.breaks : 0
  const { bronze } = FOES[foe.kind]!
  if (bronze && !open && !finish) {
    world.events.push({ type: 'ring', foe: foe.id, player: p.id, count: Math.min(foe.rings + 1, bronze.rings), ...at })
    return enact(world, { type: 'strike', foe: foe.id, by: p.id, damage: 0, posture: 0, open, finish })
  }
  const whole = damage * (1 + bonus(p.powers, 'damage') + p.streak * bonus(p.powers, 'tempo')) * (open ? 1 : PLAYER.guarded), dealt = Math.min(foe.hp, whole)
  if (open) p.hp = Math.min(maxHp(p), p.hp + dealt * bonus(p.powers, 'drink'))
  if (p.rally > 0) {
    const back = Math.min(p.rally, dealt * PLAYER.rallyBack)
    p.rally -= back
    p.hp += back
  }
  world.events.push({ type: 'hit', foe: foe.id, player: p.id, strike, damage: dealt, open, ...at })
  enact(world, { type: 'strike', foe: foe.id, by: p.id, damage: whole, posture, open, finish })
}
