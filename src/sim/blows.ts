import { PLAYER } from './content/strikes.ts'
import { ARTS, FILL } from './content/arts.ts'
import { artOf, bonus } from './content/powers.ts'
import { FOES } from './content/foes.ts'
import { turn, yawOf } from './math.ts'
import { maxHp, maxStamina, spend } from './player.ts'
import { clock, trapsOf, trapTouches } from './trap.ts'
import { DT, type Attack, type Blow, type Deed, type Foe, type Player, type Shape, type World } from './types.ts'

/** How far ahead of its thrower a bolt starts. */
export const MUZZLE = 0.9
const travels = (shape: Shape): boolean => shape.type === 'wave' || shape.type === 'bolt'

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
    case 'bolt': {
      const front = MUZZLE + age * shape.speed
      return front <= shape.length && Math.abs(ahead - front) < 0.5 + radius && Math.abs(side) < shape.half + radius
    }
  }
}

/** The moment the foe's string is spent: from here to the attack's end it is open. */
export function spentAt(attack: Attack): number {
  const last = attack.blows[attack.blows.length - 1]!
  return last.t + (travels(last.shape) ? 0.15 : last.for)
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

/** Where a blow comes from: the foe, for an echo the place of the blow it repeats, and for a bolt the place it was thrown from. */
export function originOf(foe: Foe, attack: Attack, index: number): { x: number; z: number; yaw: number } {
  const blow = attack.blows[index]!, thrown = blow.shape.type === 'bolt'
  if (!blow.echo && !(thrown && foe.t > blow.t)) return foe
  let own = 0, before = 0, echoes = 0
  attack.blows.forEach((b, i) => { if (b.echo) echoes += Number(i < index); else { own++; before += Number(i < index) } })
  const at = (blow.echo ? echoes % own : before) * 3
  if (foe.struck[at] === undefined) return foe
  return { x: foe.struck[at]!, z: foe.struck[at + 1]!, yaw: foe.struck[at + 2]! }
}

/** How long a foe that hides takes to sink once it is done. */
const SINK = 0.5

/** Under the water: nothing reaches it and it touches nothing. */
export function isUnder(foe: Foe): boolean {
  if (foe.state === 'stalk') return FOES[foe.kind]!.hides === true && foe.t > SINK
  return foe.state === 'attack' && (attackOf(foe)!.under?.some((u) => foe.t >= u.from && foe.t < u.to) ?? false)
}

/** Not in the fight: not yet, or no more. */
export const isAbsent = ({ state }: Foe): boolean => state === 'wait' || state === 'buried' || state === 'rise' || state === 'dead'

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
  if (!foe || isAbsent(foe)) return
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
  if (FOES[foe.kind]!.parry && !deed.finish) foe.rings = deed.open ? 0 : foe.rings + 1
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

const TRAP = { player: 18, foe: 34, boss: 42, push: 9 }

/** The traps of this fight against these players, this step. */
export function landTraps(world: World, players: readonly Player[]): void {
  const time = clock(world), safe = PLAYER.dash
  if (!world.awake) return
  for (const trap of trapsOf(world)) for (const p of players) {
    if (p.away || p.state === 'down' || p.state === 'finish' || p.state === 'hurt' || !trapTouches(trap, time, p.x, p.z, PLAYER.radius)) continue
    if ((p.state === 'dash' && p.t >= safe.safeFrom && p.t <= safe.safeTo + bonus(p.powers, 'dash')) || (p.state === 'art' && p.t <= ARTS[p.strike]!.safe)) continue
    const away = yawOf(p.x - trap.x, p.z - trap.z)
    p.vx = Math.sin(away) * TRAP.push
    p.vz = Math.cos(away) * TRAP.push
    world.events.push({ type: 'hurt', foe: -1, player: p.id, damage: TRAP.player, attack: trap.kind })
    stagger(world, p, TRAP.player)
  }
}

/** And against the foes: each is struck once as it is caught. Whoever fights among them can be led into them. */
export function trapFoes(world: World): void {
  const time = clock(world)
  if (!world.awake) return
  for (const trap of trapsOf(world)) for (const foe of world.foes) {
    if (foe.of !== world.encounter || isAbsent(foe) || foe.state === 'recoil' || isClaimed(world, foe)) continue
    const { radius, boss } = FOES[foe.kind]!, harm = boss ? TRAP.boss : TRAP.foe
    if (!trapTouches(trap, time, foe.x, foe.z, radius) || trapTouches(trap, time - DT, foe.x, foe.z, radius)) continue
    world.events.push({ type: 'caught', foe: foe.id })
    foe.hp = Math.max(0, foe.hp - harm)
    if (foe.hp > 0) strainFoe(world, foe, harm)
  }
}

/** What a deflected bolt does to who threw it. */
const RETURNED = 24

/** Fills a player's art, if they have one. */
export function fill(p: Player, share: number): void {
  if (artOf(p.powers)) p.art = Math.min(1, p.art + share * (1 + bonus(p.powers, 'fill')))
}

function meet(world: World, foe: Foe, attack: Attack, number: number, index: number, p: Player): void {
  const { dash } = PLAYER, blow = attack.blows[index]!, last = index === attack.blows.length - 1
  const tell = (posture: number): void => enact(world, { type: 'met', foe: foe.id, by: p.id, attack: number, index, posture, last })
  if (p.state === 'dash' && p.t >= dash.safeFrom && p.t <= dash.safeTo + bonus(p.powers, 'dash')) {
    world.events.push({ type: 'evade', foe: foe.id, player: p.id })
    if (bonus(p.powers, 'slip')) p.edge = PLAYER.edge
    tell(0)
    if (bonus(p.powers, 'fuse')) burnRound(world, p, bonus(p.powers, 'fuse'))
    return
  }
  const art = p.state === 'art' ? ARTS[p.strike] : undefined
  if (art && !art.still && p.t <= art.safe) {
    world.events.push({ type: 'evade', foe: foe.id, player: p.id })
    return tell(0)
  }
  const facing = Math.abs(turn(p.yaw, yawOf(foe.x - p.x, foe.z - p.z))) <= PLAYER.guardHalf
  if (art?.still || (p.state === 'guard' && facing && !blow.red)) {
    if (art?.still || p.guardFor <= PLAYER.deflect[Math.min(p.misses, PLAYER.deflect.length - 1)]! + bonus(p.powers, 'window')) {
      p.misses = 0
      p.sinceGuard = PLAYER.forgive
      p.edge = PLAYER.edge
      p.streak = Math.min(p.streak + 1, PLAYER.streak)
      p.stamina = Math.min(maxStamina(p), p.stamina + PLAYER.deflectBreath)
      world.events.push({
        type: 'deflect', foe: foe.id, player: p.id, last,
        x: p.x + Math.sin(p.yaw) * 0.8, y: p.y + 1.3, z: p.z + Math.cos(p.yaw) * 0.8,
      })
      fill(p, art ? 0 : FILL.deflect)
      const burn = last ? bonus(p.powers, 'burn') : 0, back = blow.shape.type === 'bolt' ? RETURNED : 0
      tell(Math.max(blow.posture, art ? 12 : 0) * (1 + bonus(p.powers, 'deflectPosture')))
      // A thrown thing goes back to who threw it.
      if ((burn || back) && foe.hp > 0) enact(world, { type: 'strike', foe: foe.id, by: p.id, damage: burn + back, posture: back, open: true, finish: 0 })
      return
    }
    tell(0)
    world.events.push({ type: 'block', foe: foe.id, player: p.id })
    spend(p, blow.posture * 1.4)
    harm(world, p, blow.damage * PLAYER.chip * Math.max(0, 1 - bonus(p.powers, 'chip')))
    if (p.stamina <= 0 && p.hp > 0) {
      p.state = 'guardbroken'
      p.t = 0
      world.events.push({ type: 'guardbreak', player: p.id })
    }
    return
  }
  tell(0)
  const push = blow.push ?? 0, away = yawOf(p.x - foe.x, p.z - foe.z)
  p.vx = Math.sin(away) * push
  p.vz = Math.cos(away) * push
  world.events.push({ type: 'hurt', foe: foe.id, player: p.id, damage: blow.damage, attack: attack.id })
  stagger(world, p, blow.damage)
}

const FUSE = 4
function burnRound(world: World, p: Player, damage: number): void {
  for (const foe of world.foes) {
    if (isAbsent(foe) || foe.hp <= 0 || isUnder(foe) || Math.hypot(foe.x - p.x, foe.z - p.z) - FOES[foe.kind]!.radius > FUSE) continue
    world.events.push({ type: 'caught', foe: foe.id })
    enact(world, { type: 'strike', foe: foe.id, by: p.id, damage, posture: 8, open: true, finish: 0 })
  }
}

function stagger(world: World, p: Player, damage: number): void {
  p.streak = 0
  harm(world, p, damage)
  if (p.hp <= 0) return
  p.state = 'hurt'
  p.t = 0
  p.strike = ''
  p.combo = 0
}

/** How much harder every blow is in each later peal. */
const HARDER = 0.2
/** Nobody is held up for good: from the third fall at a fight on, blows land this much softer with every fall, down to the least. */
const EASE = { from: 2, each: 0.07, least: 0.5 }

export const easeOf = (world: World): number =>
  world.peal || world.encounter > world.fell ? 1 : Math.max(EASE.least, 1 - EASE.each * Math.max(0, world.falls - EASE.from))

function harm(world: World, p: Player, plain: number): void {
  if (!plain) return
  const damage = plain * (1 + HARDER * world.peal) * (0.5 + 0.5 * (world.level.might ?? 1)) * easeOf(world)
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

/** A shield covers this much to either side of ahead. */
const SHIELD = 1.15

/** A player's blow on one foe. */
export function strikeFoe(world: World, p: Player, foe: Foe, strike: string, damage: number, posture: number): void {
  const open = isOpen(foe), d = Math.hypot(foe.x - p.x, foe.z - p.z) || 1, skin = Math.max(0, d - FOES[foe.kind]!.radius) / d
  const at = { x: p.x + (foe.x - p.x) * skin, y: p.y + 1.3, z: p.z + (foe.z - p.z) * skin }
  const finish = strike === 'finish' ? foe.breaks : 0
  const { bronze, shield, parry } = FOES[foe.kind]!, plain = strike.startsWith('light')
  // A shield takes it, or the foe does with its own blade: nothing but the sound of it.
  const front = Math.abs(turn(foe.yaw, yawOf(p.x - foe.x, p.z - foe.z))) < SHIELD, turned = parry !== undefined && foe.state === 'stalk' && foe.rings >= parry.after
  if (!open && !finish && plain && ((shield && front) || turned)) {
    world.events.push({ type: 'ring', foe: foe.id, player: p.id, count: 1, ...at })
    return enact(world, { type: 'strike', foe: foe.id, by: p.id, damage: 0, posture: 0, open, finish })
  }
  if (bronze && !open && !finish) {
    world.events.push({ type: 'ring', foe: foe.id, player: p.id, count: Math.min(foe.rings + 1, bronze.rings), ...at })
    return enact(world, { type: 'strike', foe: foe.id, by: p.id, damage: 0, posture: 0, open, finish })
  }
  const whole = damage * (1 + bonus(p.powers, 'damage') + p.streak * bonus(p.powers, 'tempo')) * (open ? 1 : Math.min(1, PLAYER.guarded + bonus(p.powers, 'pierce')))
    * (p.hp < maxHp(p) * 0.4 ? 1 + bonus(p.powers, 'desperate') : 1), dealt = Math.min(foe.hp, whole)
  if (open) p.hp = Math.min(maxHp(p), p.hp + dealt * bonus(p.powers, 'drink'))
  if (p.rally > 0) {
    const back = Math.min(p.rally, dealt * PLAYER.rallyBack)
    p.rally -= back
    p.hp += back
  }
  const learnt = strike === 'riposte' ? bonus(p.powers, 'learn') : 0
  if (learnt) {
    p.hp = Math.min(maxHp(p), p.hp + learnt)
    p.stamina = Math.min(maxStamina(p), p.stamina + learnt)
  }
  if (strike !== 'art') fill(p, dealt * FILL.damage + (finish ? FILL.finish : 0))
  world.events.push({ type: 'hit', foe: foe.id, player: p.id, strike, damage: dealt, open, ...at })
  // What a shield cannot turn aside still shakes the arm behind it.
  enact(world, { type: 'strike', foe: foe.id, by: p.id, damage: whole, posture: (shield && !open ? posture * 2.4 : posture) * (1 + bonus(p.powers, 'strain')), open, finish })
}
