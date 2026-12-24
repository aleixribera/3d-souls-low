import { PLAYER } from './content/strikes.ts'
import { bonus } from './content/powers.ts'
import { FOES } from './content/foes.ts'
import { turn, yawOf } from './math.ts'
import { maxStamina, spend } from './player.ts'
import { DT, type Attack, type Blow, type Foe, type Player, type Shape, type World } from './types.ts'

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

export function isOpen(foe: Foe): boolean {
  if (foe.state === 'recoil' || foe.state === 'broken') return true
  const attack = foe.state === 'attack' ? attackOf(foe) : undefined
  return attack !== undefined && foe.t > spentAt(attack)
}

function strainFoe(world: World, foe: Foe, amount: number): void {
  if (foe.state === 'broken' || foe.state === 'dead') return
  foe.posture += amount
  foe.sinceHit = 0
  if (foe.posture < FOES[foe.kind]!.posture) return
  foe.posture = 0
  foe.state = 'broken'
  foe.t = 0
  foe.attack = ''
  world.events.push({ type: 'broken', foe: foe.id })
}

/** Every blow of every foe against every player this step. */
export function landFoeBlows(world: World): void {
  for (const foe of world.foes) {
    if (foe.state !== 'attack' || foe.hp <= 0) continue
    const attack = attackOf(foe)!
    for (let i = 0; i < attack.blows.length; i++) {
      const blow = attack.blows[i]!, age = foe.t - blow.t
      if (age < 0 || age > blow.for) continue
      if (age < DT) world.events.push({ type: 'blow', foe: foe.id, attack: attack.id, index: i })
      for (const p of world.players) {
        const bit = 1 << p.id
        if (p.state === 'down' || p.state === 'finish' || foe.met[i]! & bit) continue
        if (!touches(blow.shape, foe, age, p.x, p.z, PLAYER.radius)) continue
        foe.met[i]! |= bit
        meet(world, foe, attack, i, blow, p)
      }
      // Everyone the blow reached has been judged; what was to follow it is lost.
      if (foe.state !== 'attack') break
    }
  }
}

function meet(world: World, foe: Foe, attack: Attack, index: number, blow: Blow, p: Player): void {
  const { dash } = PLAYER
  if (p.state === 'dash' && p.t >= dash.safeFrom && p.t <= dash.safeTo) {
    world.events.push({ type: 'evade', foe: foe.id, player: p.id })
    return
  }
  const facing = Math.abs(turn(p.yaw, yawOf(foe.x - p.x, foe.z - p.z))) <= PLAYER.guardHalf
  if (p.state === 'guard' && facing && !blow.red) {
    if (p.guardFor <= PLAYER.deflect[Math.min(p.misses, PLAYER.deflect.length - 1)]!) {
      const last = index === attack.blows.length - 1
      p.misses = 0
      p.sinceGuard = PLAYER.forgive
      p.edge = PLAYER.edge
      p.stamina = Math.min(maxStamina(p), p.stamina + PLAYER.deflectBreath)
      world.events.push({
        type: 'deflect', foe: foe.id, player: p.id, last,
        x: p.x + Math.sin(p.yaw) * 0.8, y: p.y + 1.3, z: p.z + Math.cos(p.yaw) * 0.8,
      })
      strainFoe(world, foe, blow.posture * (1 + bonus(p.powers, 'deflectPosture')))
      if (last && foe.state === 'attack') {
        foe.state = 'recoil'
        foe.t = 0
        foe.attack = ''
      }
      return
    }
    world.events.push({ type: 'block', foe: foe.id, player: p.id })
    spend(p, blow.posture * 1.4)
    harm(world, p, blow.damage * PLAYER.chip)
    if (p.stamina <= 0 && p.hp > 0) {
      p.state = 'guardbroken'
      p.t = 0
      world.events.push({ type: 'guardbreak', player: p.id })
    }
    return
  }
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

function harm(world: World, p: Player, damage: number): void {
  p.hp = Math.max(0, p.hp - damage)
  p.rally = damage
  p.rallyFor = PLAYER.rally
  p.sinceHurt = 0
  if (p.hp > 0) return
  p.state = 'down'
  p.t = 0
  p.strike = ''
  p.queued = ''
  world.events.push({ type: 'down', player: p.id })
}

/** A player's blow on one foe. */
export function strikeFoe(world: World, p: Player, foe: Foe, strike: string, damage: number, posture: number): void {
  const open = isOpen(foe)
  const dealt = Math.min(foe.hp, damage * (1 + bonus(p.powers, 'damage')) * (open ? 1 : PLAYER.guarded))
  foe.hp -= dealt
  foe.sinceHit = 0
  // Pressing a foe that is not open only makes it answer sooner.
  if (!open && foe.state === 'stalk') foe.rest -= 0.22
  if (p.rally > 0) {
    const back = Math.min(p.rally, dealt * PLAYER.rallyBack)
    p.rally -= back
    p.hp += back
  }
  const d = Math.hypot(foe.x - p.x, foe.z - p.z) || 1, skin = Math.max(0, d - FOES[foe.kind]!.radius) / d
  world.events.push({
    type: 'hit', foe: foe.id, player: p.id, strike, damage: dealt, open,
    x: p.x + (foe.x - p.x) * skin, y: p.y + 1.3, z: p.z + (foe.z - p.z) * skin,
  })
  if (foe.hp > 0) strainFoe(world, foe, posture)
}
