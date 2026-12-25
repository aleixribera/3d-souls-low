import { ARTS } from './content/arts.ts'
import { isAbsent, isClaimed, isUnder, strikeFoe } from './blows.ts'
import { FOES } from './content/foes.ts'
import { artOf, bonus } from './content/powers.ts'
import { PLAYER, STRIKES, STRING } from './content/strikes.ts'
import { moveOnGround } from './ground.ts'
import { clamp, turn, turnTo, yawOf } from './math.ts'
import { DT, type Action, type Foe, type Input, type Player, type World } from './types.ts'

const ACTIONS: Action[] = ['light', 'heavy', 'guard', 'dash', 'art']

export const maxHp = (p: Player): number => PLAYER.hp + bonus(p.powers, 'hp')
export const maxStamina = (p: Player): number => PLAYER.stamina + bonus(p.powers, 'stamina')

export function spend(p: Player, stamina: number): void {
  p.stamina = Math.max(0, p.stamina - stamina)
  p.sinceSpent = 0
}

export function createPlayer(id: number, x: number, y: number, z: number, yaw: number): Player {
  return {
    id, x, y, z, yaw, vx: 0, vz: 0, hp: PLAYER.hp, stamina: PLAYER.stamina, sinceSpent: 9, state: 'free', t: 0, strike: '', combo: 0, target: -1,
    queued: '', queuedFor: 0, guardFor: 9, misses: 0, sinceGuard: 9, edge: 0,
    rally: 0, rallyFor: 0, again: 0, art: 0, streak: 0, spared: false, held: { light: false, heavy: false, guard: false, dash: false, art: false }, powers: [], life: 0, away: false,
  }
}

function enter(p: Player, state: Player['state']): void {
  p.state = state
  p.t = 0
  p.strike = ''
}

export function stepPlayer(world: World, p: Player, input: Input): void {
  p.t += DT
  p.guardFor += DT
  p.sinceGuard += DT
  p.edge = Math.max(0, p.edge - DT)
  if (p.sinceGuard > PLAYER.forgive) p.misses = 0
  if ((p.rallyFor -= DT) <= 0) p.rally = 0
  p.sinceSpent += DT
  if (p.sinceSpent > PLAYER.staminaWait) p.stamina = Math.min(maxStamina(p), p.stamina + PLAYER.staminaBack * (1 + bonus(p.powers, 'breathe')) * DT * (p.state === 'guard' ? 0.5 : 1))
  p.queuedFor += DT
  for (const a of ACTIONS) {
    if (input[a] && !p.held[a]) {
      p.queued = a
      p.queuedFor = 0
    }
    p.held[a] = input[a]
  }
  if (p.queued && p.queuedFor > PLAYER.queue) p.queued = ''
  if (p.state === 'down') return

  const foe = pickTarget(world, p, input)
  if (p.again > 0 && (p.again -= DT) <= 0) {
    p.again = 0
    const s = STRIKES.riposte!
    if (foe && !isUnder(foe) && foe.hp > 0 && Math.hypot(foe.x - p.x, foe.z - p.z) - FOES[foe.kind]!.radius <= s.reach + 1) strikeFoe(world, p, foe, 'again', s.damage * (1 + bonus(p.powers, 'edge')) * bonus(p.powers, 'again'), s.posture)
  }
  switch (p.state) {
    case 'free':
      if (!act(world, p, input, foe)) walk(p, input, PLAYER.run, foe)
      break
    case 'guard':
      if (!input.guard && p.guardFor > 0.12) enter(p, 'free')
      else if (!act(world, p, input, foe)) walk(p, input, PLAYER.guardWalk, foe, true)
      break
    case 'strike': strike(world, p, input, foe); break
    case 'dash':
      if (p.t >= PLAYER.dash.time) enter(p, 'free')
      break
    case 'hurt':
      slow(p, 7)
      if (p.t > PLAYER.hurtCancel && act(world, p, input, foe, true)) break
      if (p.t > PLAYER.hurt) enter(p, 'free')
      break
    case 'guardbroken':
      slow(p, 7)
      if (p.t > PLAYER.guardbroken) enter(p, 'free')
      break
    case 'finish': finish(world, p); break
    case 'art': art(world, p); break
  }
  moveOnGround(world, p, p.x + p.vx * DT, p.z + p.vz * DT, PLAYER.radius)
}

function slow(p: Player, rate: number): void {
  const k = Math.max(0, 1 - rate * DT)
  p.vx *= k
  p.vz *= k
}

function walk(p: Player, input: Input, speed: number, foe: Foe | undefined, face = false): void {
  const k = Math.min(1, PLAYER.accel * DT)
  p.vx += (input.mx * speed - p.vx) * k
  p.vz += (input.mz * speed - p.vz) * k
  if (face && foe) p.yaw = turnTo(p.yaw, yawOf(foe.x - p.x, foe.z - p.z), PLAYER.turn * DT)
  else if (input.mx || input.mz) p.yaw = turnTo(p.yaw, yawOf(input.mx, input.mz), PLAYER.turn * DT)
}

/** Starts the queued action if there is one. With `defend`, only guard and dash count. */
function act(world: World, p: Player, input: Input, foe: Foe | undefined, defend = false): boolean {
  if (p.queued === 'dash' && p.stamina > 0) {
    p.queued = ''
    spend(p, PLAYER.dash.stamina)
    // With no direction held, a dash goes back from the foe.
    const still = !input.mx && !input.mz
    const yaw = !still ? yawOf(input.mx, input.mz) : foe ? yawOf(p.x - foe.x, p.z - foe.z) : p.yaw
    const speed = PLAYER.dash.distance / PLAYER.dash.time
    enter(p, 'dash')
    p.vx = Math.sin(yaw) * speed
    p.vz = Math.cos(yaw) * speed
    if (!still) p.yaw = yaw
    world.events.push({ type: 'dash', player: p.id })
    return true
  }
  if (p.queued === 'guard') {
    p.queued = ''
    if (p.sinceGuard < PLAYER.forgive) p.misses++
    p.sinceGuard = 0
    p.guardFor = 0
    enter(p, 'guard')
    if (foe) p.yaw = yawOf(foe.x - p.x, foe.z - p.z)
    return true
  }
  if (defend) return false
  if (p.queued === 'art') {
    p.queued = ''
    const id = artOf(p.powers)
    if (id && p.art >= 1) {
      enter(p, 'art')
      p.strike = id
      p.art = 0
      p.vx = p.vz = 0
      if (foe) p.yaw = yawOf(foe.x - p.x, foe.z - p.z)
      else if (input.mx || input.mz) p.yaw = yawOf(input.mx, input.mz)
      world.events.push({ type: 'art', player: p.id, art: id })
      return true
    }
  }
  if ((p.queued === 'light' || p.queued === 'heavy') && p.stamina > 0) {
    const heavy = p.queued === 'heavy'
    p.queued = ''
    if (foe?.state === 'broken' && !isClaimed(world, foe) && Math.hypot(foe.x - p.x, foe.z - p.z) < PLAYER.finish.reach + FOES[foe.kind]!.radius) {
      enter(p, 'finish')
      p.vx = p.vz = 0
      p.yaw = yawOf(foe.x - p.x, foe.z - p.z)
      world.events.push({ type: 'finish', foe: foe.id, player: p.id })
      return true
    }
    enter(p, 'strike')
    if (heavy) p.strike = 'heavy'
    else if (p.edge > 0) p.strike = 'riposte'
    else p.strike = STRING[p.combo]!
    p.combo = heavy || p.strike === 'riposte' ? 0 : (p.combo + 1) % STRING.length
    if (p.strike === 'riposte') p.edge = 0
    spend(p, STRIKES[p.strike]!.stamina)
    world.events.push({ type: 'swing', player: p.id, strike: p.strike })
    return true
  }
  if (p.state === 'free' && input.guard) {
    // Guard held through something else: it blocks, but a deflect needs a fresh press.
    enter(p, 'guard')
    p.guardFor = 9
    return true
  }
  return false
}

function strike(world: World, p: Player, input: Input, foe: Foe | undefined): void {
  const s = STRIKES[p.strike]!, id = p.strike
  if (p.t < s.hit) {
    const wanted = foe ? yawOf(foe.x - p.x, foe.z - p.z) : input.mx || input.mz ? yawOf(input.mx, input.mz) : p.yaw
    p.yaw = turnTo(p.yaw, wanted, PLAYER.turn * DT)
    // Carry the player just far enough to land it, never through the foe.
    const gap = foe && !isUnder(foe) ? Math.hypot(foe.x - p.x, foe.z - p.z) - FOES[foe.kind]!.radius - s.reach * 0.7 : s.lunge * 0.3
    const speed = clamp(gap, 0, s.lunge) / Math.max(DT, s.hit - p.t + DT)
    const cap = Math.min(speed, s.lunge / s.hit)
    p.vx = Math.sin(p.yaw) * cap
    p.vz = Math.cos(p.yaw) * cap
  } else slow(p, 16)
  if (p.t >= s.hit && p.t - DT < s.hit) land(world, p, id)
  if (p.t < s.cancel) return
  if (act(world, p, input, foe)) return
  // Moving away also ends the recovery early.
  if (p.t >= s.end || (p.t > s.cancel + 0.1 && (input.mx || input.mz))) {
    enter(p, 'free')
    if (p.t >= s.end) p.combo = 0
  }
}

function land(world: World, p: Player, id: string): void {
  const s = STRIKES[id]!, wave = id === 'heavy' ? bonus(p.powers, 'wave') : id === 'light4' ? bonus(p.powers, 'round') : 0, weight = id === 'heavy' ? 1 + bonus(p.powers, 'heavy') : 1
  const deeper = id === 'riposte' ? 1 + bonus(p.powers, 'edge') : id === 'light4' ? 1 + bonus(p.powers, 'fourth') : weight
  if (id === 'riposte' && bonus(p.powers, 'again')) p.again = PLAYER.again
  for (const foe of world.foes) {
    if (isAbsent(foe) || foe.hp <= 0 || isUnder(foe)) continue
    const dx = foe.x - p.x, dz = foe.z - p.z, d = Math.hypot(dx, dz) - FOES[foe.kind]!.radius
    if (d <= s.reach && Math.abs(turn(p.yaw, yawOf(dx, dz))) <= s.half) strikeFoe(world, p, foe, id, s.damage * deeper, s.posture * weight)
    if (wave && d <= 4.5 && foe.hp > 0) strikeFoe(world, p, foe, 'wave', wave, 8)
  }
}

/** The running art: see ARTS. */
function art(world: World, p: Player): void {
  const a = ARTS[p.strike]!, far = a.distance ?? 0, now = p.t >= a.hit && p.t - DT < a.hit
  const speed = far && p.t < a.hit ? far / a.hit : 0
  p.vx = Math.sin(p.yaw) * speed
  p.vz = Math.cos(p.yaw) * speed
  if (now && a.heal) p.hp = Math.min(maxHp(p), p.hp + a.heal)
  if (now && a.damage) for (const foe of world.foes) {
    if (isAbsent(foe) || foe.hp <= 0 || isUnder(foe)) continue
    const dx = foe.x - p.x, dz = foe.z - p.z, r = FOES[foe.kind]!.radius
    // Round the player, or along the line they came by.
    const back = -(dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)), aside = Math.abs(dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw))
    if (far ? back > -2 - r && back < far + r && aside < a.reach! + r : Math.hypot(dx, dz) - r <= a.reach!) strikeFoe(world, p, foe, 'art', a.damage, a.posture ?? 0)
  }
  if (p.t >= a.end) enter(p, 'free')
}

function finish(world: World, p: Player): void {
  const f = PLAYER.finish, foe = world.foes.find((x) => x.id === p.target)
  if (foe && p.t < f.hit) {
    const dx = foe.x - p.x, dz = foe.z - p.z, d = Math.hypot(dx, dz) || 1
    const close = clamp(d - FOES[foe.kind]!.radius - 0.9, 0, 12)
    p.vx = (dx / d) * close * 5
    p.vz = (dz / d) * close * 5
  } else p.vx = p.vz = 0
  if (p.t >= f.hit && p.t - DT < f.hit && foe) {
    strikeFoe(world, p, foe, 'finish', f.damage * (1 + bonus(p.powers, 'last')), 0)
    p.hp = Math.min(maxHp(p), p.hp + f.heal + bonus(p.powers, 'finishHeal'))
  }
  if (p.t >= f.end) enter(p, 'free')
}

/** The foe the player means: near, and where they push. It sticks, so it never flickers between two. */
function pickTarget(world: World, p: Player, input: Input): Foe | undefined {
  let best: Foe | undefined, score = Infinity
  const pushed = input.mx || input.mz ? yawOf(input.mx, input.mz) : p.yaw
  for (const foe of world.foes) {
    if (isAbsent(foe)) continue
    if (foe.id === p.target && (p.state === 'strike' || p.state === 'finish')) return foe
    const dx = foe.x - p.x, dz = foe.z - p.z, d = Math.hypot(dx, dz) - FOES[foe.kind]!.radius
    if (d > PLAYER.aimRange && !FOES[foe.kind]!.boss) continue
    const s = d + Math.abs(turn(pushed, yawOf(dx, dz))) * 1.6 - (foe.id === p.target ? 1.5 : 0) - (foe.state === 'broken' ? 3 : 0)
    if (s < score) { score = s; best = foe }
  }
  p.target = best?.id ?? -1
  return best
}
