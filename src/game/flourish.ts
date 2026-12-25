import { Color, Vector3 } from 'three'
import { attackOf, isOpen, isUnder, MUZZLE, originOf } from '../sim/blows.ts'
import { ARTS } from '../sim/content/arts.ts'
import { FOES } from '../sim/content/foes.ts'
import { clock, placeOf, roundOf, trapsOf, WARN } from '../sim/trap.ts'
import type { Foe, Player, World } from '../sim/types.ts'
import type { FoeActor, PlayerActor } from '../view/actors.ts'
import type { Echo } from '../view/echo.ts'
import { KIND, type Effects, type Trail } from '../view/effects.ts'
import { inkUniforms } from '../view/ink.ts'
import type { Place } from '../view/place.ts'
import type { Theme } from '../view/themes.ts'
import type { Sound } from './sound.ts'

/** The colour of whatever cannot be guarded, and of a player's own blade. */
const WAVE = new Color(1.0, 0.16, 0.04), PALE = new Color(0.86, 0.93, 1.0)
const ahead = new Vector3()

/** What the bodies leave in the air, on the floor and on the water, drawn every frame from what the rules say right now. */
export class Flourish {
  private readonly trails = new Map<object, Trail>()
  private readonly sunk = new Map<number, number>()
  private readonly effects: Effects
  private readonly sound: Sound
  private emberIn = 0
  private streakIn = 0
  private trapped = 0

  constructor(effects: Effects, sound: Sound) {
    this.effects = effects
    this.sound = sound
  }

  clear(): void { this.sunk.clear() }

  /** A body has left the screen, and its trail with it. */
  forget(actor: object): void {
    this.trails.get(actor)?.leave()
    this.trails.delete(actor)
  }

  blade(actor: PlayerActor, dt: number, cutting: boolean): void { this.cut(actor, dt, cutting, PALE, 0.13) }

  /** The trails of a foe's weapon and its echoes': red ones cannot be guarded. */
  weapon(actor: FoeActor, foe: Foe, dt: number, fire: Color): void {
    const life = FOES[foe.kind]!.boss ? 0.2 : 0.14
    const blow = attackOf(foe)?.blows.find((b) => !b.echo && foe.t > b.t - 0.15 && foe.t < b.t + 0.13)
    this.cut(actor, dt, blow !== undefined, blow?.red ? WAVE : fire, life)
    for (const e of actor.echoes) this.cut(e, dt, e.cutting, fire, life)
  }

  private cut(actor: PlayerActor | FoeActor | Echo, dt: number, cutting: boolean, color: Color, life: number): void {
    let trail = this.trails.get(actor)
    if (!trail) {
      if (!cutting) return
      trail = this.effects.trail(life)
      this.trails.set(actor, trail)
    }
    if (cutting) trail.color.copy(color)
    trail.update(dt, cutting, actor.figure.at.from, actor.figure.at.point)
  }

  /** The boss's own fires: they light the room, sink while he is open (or pour out, if it is a shell that has opened), and rage once the floor has broken. */
  burn(place: Place, actor: FoeActor, foe: Foe, rage: number, dt: number): void {
    const [weapon, heart] = place.carried, t = inkUniforms.uTime.value, { fire } = place.theme
    const beat = Math.max(0, Math.sin(t * (4 + 3 * rage))) ** 6
    const heat = foe.state === 'dead' ? Math.max(0.12, 0.8 - foe.t * 0.35) : (isOpen(foe) ? (actor.figure.build.leaves ? 1.7 : 0.6) : 1) * (1 + 0.45 * rage + 0.25 * beat)
    actor.figure.material.uniforms.uGlow!.value = 1.05 * heat
    weapon!.at.copy(actor.figure.at.lamp)
    // Under the water only his light is left, and it shows where he is.
    if (actor.under > 0) weapon!.at.lerp(ahead.set(foe.x, foe.y + 0.9, foe.z), actor.under)
    weapon!.color.copy(fire).multiplyScalar(1.15 * heat).lerp(WAVE, actor.omen)
    weapon!.reach = 8.5
    heart!.at.copy(actor.figure.at.chest).addScaledVector(ahead.set(Math.sin(foe.yaw), 0, Math.cos(foe.yaw)), 0.9)
    heart!.color.copy(fire).multiplyScalar(0.42 * heat)
    heart!.reach = actor.under > 0.5 ? 0 : 5
    if (!rage || foe.state === 'dead' || actor.under > 0.5) return
    for (this.emberIn -= dt; this.emberIn < 0; this.emberIn += 0.05) this.effects.burst(KIND.ember, actor.figure.at.chest, 1, 1.6, 1.8, 0.05, fire, { up: 1.6, fall: -0.7 })
  }

  /** The waves on the ground, drawn from the very numbers that decide who they touch. */
  waves(world: World, foes: Map<number, FoeActor>, theme: Theme, dt: number, me: Player): void {
    this.effects.beginRings()
    for (const p of world.players) if (p.state === 'art') this.art(p)
    this.traps(world, theme, me)
    for (const foe of world.foes) {
      const actor = foes.get(foe.id)
      if (actor?.figure.build.deep && foe.state !== 'dead') this.ripple(foe, actor, theme, dt)
      const attack = attackOf(foe)
      if (attack) for (const [i, b] of attack.blows.entries()) {
        const age = foe.t - b.t
        if (b.shape.type === 'bolt' && age >= 0 && !foe.met[i]) this.bolt(foe, originOf(foe, attack, i), MUZZLE + age * b.shape.speed, b.shape.length, theme)
        if (b.shape.type !== 'wave' || age < 0 || age * b.shape.speed > b.shape.max) continue
        const r = age * b.shape.speed, k = 1 - r / b.shape.max
        this.effects.ring(foe.x + Math.sin(foe.yaw) * b.shape.z, foe.y, foe.z + Math.cos(foe.yaw) * b.shape.z, r, b.shape.width, WAVE, 0.45 + 0.55 * k)
      }
    }
    this.effects.endRings()
  }

  /** Where the floor is about to burst, and the shadow under a swinging bell: red, like all that cannot be guarded. */
  private traps(world: World, theme: Theme, me: Player): void {
    const { effects, sound } = this, now = clock(world), was = this.trapped
    this.trapped = now
    const passed = (t: number, then: number, at: number): boolean => then < at && t >= at && t - then < 0.5
    for (const trap of trapsOf(world)) {
      const at = placeOf(trap, now), near = Math.max(0, 1 - Math.hypot(at.x - me.x, at.z - me.z) / 26), y = trap.y
      if (trap.kind === 'swing') {
        effects.ring(at.x, y, at.z, trap.r * 0.9, 0.22, WAVE, 0.75)
        effects.ring(trap.x, y, trap.z, 0.2, 0.2, WAVE, 0.3)
        // Heard at the bottom of its way, twice a round.
        const half = trap.period / 2, t = (now + trap.at) % half, then = (was + trap.at) % half
        if (t < then && now - was < 0.5 && near > 0) { sound.near = near; sound.bigSwing(); sound.near = 1 }
        continue
      }
      const t = roundOf(trap, now), then = roundOf(trap, was)
      if (t < WARN) {
        const k = t / WARN
        effects.ring(at.x, y, at.z, trap.r, 0.16 + 0.1 * k, WAVE, 0.35 + 0.6 * k)
        effects.ring(at.x, y, at.z, trap.r * k, 0.12, WAVE, 0.3 + 0.5 * k)
      }
      if (passed(t, then, WARN)) {
        const from = { x: at.x, y: y + 0.2, z: at.z }
        effects.burst(KIND.spark, from, 26, 7, 0.7, 0.07, theme.fire, { up: 12, fall: 20 })
        effects.burst(KIND.puff, from, 12, 5, 0.6, 0.7, theme.dust, { up: 7, fall: 8 })
        effects.burst(KIND.star, { x: at.x, y: y + 1, z: at.z }, 1, 0, 0.16, 2.2, theme.fire)
        if (near > 0) { sound.near = near; sound.slam(); sound.near = 1 }
      } else if (t >= WARN && t < WARN + 0.22) effects.ring(at.x, y, at.z, trap.r, 0.5, theme.fire, 1 - (t - WARN) / 0.22)
    }
  }

  /** Something thrown: a hot point with a tail. */
  private bolt(foe: Foe, from: { x: number; z: number; yaw: number }, gone: number, length: number, { fire }: Theme): void {
    if (gone > length) return
    const sin = Math.sin(from.yaw), cos = Math.cos(from.yaw), { effects } = this
    for (let i = 0; i < 4; i++) {
      const d = Math.max(MUZZLE * 0.5, gone - i * 0.22), size = [0.34, 0.24, 0.17, 0.11][i]!
      effects.born(i ? KIND.spark : KIND.star, from.x + sin * d, foe.y + 1.3, from.z + cos * d, sin * 3, 0, cos * 3, 0.05, size, i ? fire : PALE)
    }
  }

  /** The ground answers a player's art, exactly as far as it reaches. */
  private art(p: Player): void {
    const a = ARTS[p.strike]!, age = p.t - a.hit
    if (a.still) this.effects.ring(p.x, p.y, p.z, 1.1 + 0.12 * Math.sin(p.t * 14), 0.16, PALE, 0.9 * (1 - p.t / a.end))
    if (!a.reach || a.distance || age < 0) return
    const k = Math.min(1, age / 0.22)
    this.effects.ring(p.x, p.y, p.z, a.reach * (1 - (1 - k) ** 2), 0.9 * (1.2 - k), PALE, 1 - age / (a.end - a.hit))
  }

  /** Rings where something moves under the water; they quicken once it has chosen its place. A splash when it breaks through. */
  private ripple(foe: Foe, actor: FoeActor, theme: Theme, dt: number): void {
    const { effects } = this, t = inkUniforms.uTime.value, was = this.sunk.get(foe.id) ?? 0
    this.sunk.set(foe.id, actor.under)
    const size = FOES[foe.kind]!.radius + 0.6, big = size > 1.5, at = { x: foe.x, y: foe.y + 0.15, z: foe.z }
    if (dt > 0 && foe.state !== 'wait' && (was > 0.55) !== (actor.under > 0.55)) {
      this.sound.splash(big)
      effects.burst(KIND.puff, at, big ? 18 : 8, size * 3, 0.7, size * 0.36, theme.dust, { flat: 0.4, up: size * 2.4, fall: 9 })
      effects.burst(KIND.spark, at, big ? 30 : 12, size * 4, 0.8, 0.05, PALE, { up: size * 3.4, fall: 16 })
    }
    if (!isUnder(foe) || foe.state === 'wait') return
    const still = foe.state === 'attack' && !foe.vx && !foe.vz, pace = still ? 3.2 : 1.1
    for (let i = 0; i < 3; i++) {
      const k = (t * pace + i / 3) % 1
      effects.ring(at.x, foe.y + 0.08, at.z, size * (still ? 0.5 + 1.6 * k : 0.7 + 1.1 * k), 0.12, theme.fire, (1 - k) * (still ? 0.9 : 0.4))
    }
  }

  /** Lines rushing up past whoever falls. */
  streaks(dt: number, { x, y, z }: { x: number; y: number; z: number }, color: Color): void {
    for (this.streakIn -= dt; this.streakIn < 0; this.streakIn += 0.012) {
      const a = Math.random() * 6.283, d = 2 + Math.random() * 11
      this.effects.born(KIND.streak, x + Math.sin(a) * d, y - 16, z + Math.cos(a) * d, 0, 34, 0, 1, 0.03 + Math.random() * 0.03, color)
    }
  }
}
