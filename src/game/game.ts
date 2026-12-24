import { Color, type PerspectiveCamera } from 'three'
import { attackOf, isOpen } from '../sim/blows.ts'
import { FOES } from '../sim/content/foes.ts'
import { STRIKES } from '../sim/content/strikes.ts'
import type { Event, Foe, Input, World } from '../sim/types.ts'
import { choosePower, createWorld, idle } from '../sim/world.ts'
import type { Hud } from '../ui/hud.ts'
import type { Menu } from '../ui/menu.ts'
import { NAMES } from '../ui/names.ts'
import { FoeActor, PlayerActor } from '../view/actors.ts'
import type { Assets } from '../view/assets.ts'
import { FollowCamera } from '../view/camera.ts'
import { Effects, KIND, type Trail } from '../view/effects.ts'
import { inkUniforms } from '../view/ink.ts'
import { Place } from '../view/place.ts'
import type { Stage } from '../view/stage.ts'
import { react, type Cast } from './feedback.ts'
import type { Controls } from './input.ts'
import { Lessons } from './lessons.ts'
import { Session } from './session.ts'
import type { Sound } from './sound.ts'

const EMBER = new Color(1.0, 0.36, 0.08), WAVE = new Color(1.0, 0.16, 0.04), PALE = new Color(0.86, 0.93, 1.0), STREAK = new Color(1.0, 0.4, 0.12)

export interface Parts { stage: Stage; assets: Assets; controls: Controls; hud: Hud; menu: Menu; sound: Sound }

/** One run, from the first step to the third toll: moves the session on and shows it. */
export class Game {
  readonly session: Session
  readonly camera = new FollowCamera()
  /** Drives the player instead of the controls (tests and the title). */
  pilot: ((world: World) => Input) | undefined
  onOver: (depth: number) => void = () => {}
  private readonly place: Place
  private readonly effects: Effects
  private readonly cast: Cast
  private readonly foes = new Map<number, FoeActor>()
  private readonly trails = new Map<object, Trail>()
  private readonly lessons: Lessons
  private readonly parts: Parts
  private falling = 0
  private still = idle()
  private stepIn = 0
  private streakIn = 0

  constructor(parts: Parts) {
    this.parts = parts
    const { stage, assets, hud, sound } = parts
    this.session = new Session(createWorld((Math.random() * 2 ** 31) | 0))
    this.place = new Place(stage.scene, assets.scene('belfry'), this.world.level)
    this.effects = new Effects(stage.scene)
    this.lessons = new Lessons(hud, () => NAMES[parts.controls.device])
    this.cast = { session: this.session, effects: this.effects, sound, hud, players: [new PlayerActor(assets.figure('player'), stage.scene)], foes: this.foes }
    this.enter()
  }

  get world(): World { return this.session.world }
  private get eye(): PerspectiveCamera { return this.parts.stage.camera }

  /** Starts again from the top. */
  restart(seed = (Math.random() * 2 ** 31) | 0): void {
    this.session.world = createWorld(seed)
    this.enter()
  }

  /** Puts the view where the world is, after it jumped: a new run, a new floor, a new try. */
  private enter(): void {
    const p = this.world.players[0]!
    this.falling = 0
    this.session.speed = 1
    this.cast.players[0]!.step(p, true)
    this.camera.reset(p.yaw)
  }

  /** `live` is false while a menu holds the game still. */
  frame(dt: number, live: boolean): void {
    const { world, session, parts } = this, { controls } = parts
    inkUniforms.uTime.value += dt
    if (live) {
      const input = this.pilot ? this.pilot(world) : world.stage === 'play' || world.stage === 'fallen' ? controls.read(dt, this.camera.yaw) : this.still
      session.advance(dt, input, (events) => this.after(events))
    }
    this.show(live ? dt : 0)
    controls.lookX = controls.lookY = 0
  }

  /** Behind the title: the tower from outside the fight, and the one who waits at the bottom of the stairs. */
  titleFrame(dt: number): void {
    const { stage } = this.parts, eye = this.eye, t = inkUniforms.uTime.value += dt
    this.showFoes(dt, 0, 0)
    this.cast.players[0]!.figure.root.visible = false
    this.place.update(dt, 14, 17, 0, -1)
    this.effects.beginRings()
    this.effects.endRings()
    eye.position.set(9.4 + Math.sin(t * 0.11) * 0.5, 1.25 + Math.sin(t * 0.17) * 0.12, 13.0 + Math.cos(t * 0.13) * 0.4)
    eye.lookAt(15.6, 3.0, 17.6)
    stage.aimMoon(17, 0, 18)
    stage.wash.strength = 0
  }

  private after(events: readonly Event[]): void {
    const { world, cast } = this
    cast.players[0]!.step(world.players[0]!, false)
    for (const foe of world.foes) this.foes.get(foe.id)?.step(foe)
    react(cast, world, events)
    this.lessons.after(world, events)
    for (const e of events) this.story(e)
  }

  /** The turns of the run: waking, tolling, falling, landing. */
  private story(e: Event): void {
    const { world, parts: { hud, sound, menu } } = this
    switch (e.type) {
      case 'wake': {
        const boss = this.boss()
        if (e.encounter < world.level.encounters.length - 1 || !boss) break
        sound.play('sexton')
        const kind = FOES[boss.kind]!
        hud.herald(kind.name)
        if (kind.lines) setTimeout(() => hud.say(kind.lines!.wake, 4), 1500)
        break
      }
      case 'toll':
        sound.toll(e.count)
        sound.play('', 1)
        hud.herald(['The first toll', 'The second toll', 'The third toll'][e.count - 1]!, 2.8, 'toll')
        break
      case 'stand': sound.play('belfry'); this.enter(); break
      case 'dead':
        if (this.boss()?.id === e.foe) {
          sound.play('', 0.6)
          this.session.speed = 0.3
          setTimeout(() => { this.session.speed = 1 }, 1300)
          hud.herald('The floor gives way', 2.4)
        }
        break
      case 'offer': menu.powers(world.offers[0]!, (id) => this.take(id)); break
      case 'over': this.onOver(world.depth); break
      default: break
    }
  }

  private take(id: string): void {
    const { menu, sound, hud } = this.parts, veil = document.getElementById('veil')!
    menu.close()
    sound.choose()
    veil.classList.remove('off')
    setTimeout(() => {
      choosePower(this.world, 0, id)
      this.enter()
      sound.play('belfry')
      veil.classList.add('off')
      hud.herald(`Floor ${this.world.depth + 1}`)
    }, 700)
  }

  /** The awake boss, if the team is on it. */
  private boss(): Foe | undefined {
    return this.world.awake ? this.world.foes.find((f) => FOES[f.kind]!.boss) : undefined
  }

  /** Whose bars and whose place in the picture: the foe the player is fighting. */
  private rival(): Foe | undefined {
    const { world } = this
    if (!world.awake && world.stage === 'play') return undefined
    const p = world.players[0]!
    return world.foes.find((f) => f.id === p.target && f.state !== 'dead' && f.state !== 'wait')
  }

  private show(dt: number): void {
    const { world, parts: { stage, hud, controls } } = this
    const between = this.session.between, p = world.players[0]!, me = this.cast.players[0]!, foe = this.rival()
    const gone = world.stage === 'fallen' ? world.t : world.stage === 'falling' ? 99 : -1
    this.falling = gone > 2.1 ? this.falling + dt : 0
    me.figure.root.visible = true
    me.show(p, dt, between, foe, this.falling)
    const drop = this.falling ? Math.min(6.5 * this.falling ** 2, 14 + 20 * this.falling, 95) : 0
    me.figure.root.position.y -= drop
    this.showFoes(dt, between, drop)
    this.cutTrail(me, dt, p.state === 'strike' && this.cutting(p.strike, p.t) || p.state === 'finish' && p.t > 0.86 && p.t < 1.05, PALE, 0.13)
    this.waves()
    this.steps(dt, p.state)
    if (this.falling) this.streaks(dt, me.x, me.y - drop, me.z)
    this.place.update(dt, me.x, me.z, world.phase, gone)
    const rival = foe && !this.falling ? { x: foe.x, y: foe.y, z: foe.z, height: FOES[foe.kind]!.height } : undefined
    this.camera.update(this.eye, dt, { x: me.x, y: me.y - drop, z: me.z, yaw: me.yaw, moving: me.speed > 1 }, rival, controls.lookX, controls.lookY)
    stage.aimMoon(me.x, me.y - drop, me.z)
    const dark = p.state === 'down' ? Math.min(0.55, p.t * 0.22) : 0
    stage.wash.color.setRGB(0.05, 0.004, 0.002)
    stage.wash.strength = dark
    hud.update(p, foe, world.tolls)
  }

  private cutting(strike: string, t: number): boolean {
    const s = STRIKES[strike]!
    return t > s.hit - 0.09 && t < s.hit + 0.12
  }

  private showFoes(dt: number, between: number, drop: number): void {
    const { world, place, parts: { assets, stage } } = this
    place.moving.reach = 0
    for (const [id, actor] of this.foes) {
      if (world.foes.some((f) => f.id === id)) continue
      actor.leave()
      this.foes.delete(id)
      this.trails.get(actor)?.mesh.removeFromParent()
      this.trails.delete(actor)
    }
    for (const foe of world.foes) {
      let actor = this.foes.get(foe.id)
      if (!actor) {
        actor = new FoeActor(assets.figure(foe.kind), stage.scene, foe)
        this.foes.set(foe.id, actor)
      }
      const far = foe.state === 'dead' && foe.t > 5 && !FOES[foe.kind]!.boss
      actor.figure.root.visible = !far
      if (far) continue
      actor.show(foe, dt, between)
      if (foe.state === 'dead') actor.figure.root.position.y -= drop
      const attack = attackOf(foe), boss = FOES[foe.kind]!.boss
      const cutting = attack?.blows.some((b) => foe.t > b.t - 0.15 && foe.t < b.t + 0.13) ?? false
      this.cutTrail(actor, dt, cutting, EMBER, boss ? 0.2 : 0.14)
      if (!boss) continue
      // The clapper is the brightest thing in the room, and it lights the room.
      place.moving.at.copy(actor.figure.at.clapper)
      place.moving.color.copy(EMBER).multiplyScalar(foe.state === 'dead' ? 0.3 : isOpen(foe) ? 0.7 : 1.15)
      place.moving.reach = 8.5
    }
  }

  private cutTrail(actor: PlayerActor | FoeActor, dt: number, cutting: boolean, color: Color, life: number): void {
    let trail = this.trails.get(actor)
    if (!trail) {
      if (!cutting) return
      trail = this.effects.trail(color, life)
      this.trails.set(actor, trail)
    }
    trail.update(dt, cutting, actor.figure.at.from, actor.figure.at.point)
  }

  /** The waves on the ground, drawn from the very numbers that decide who they touch. */
  private waves(): void {
    this.effects.beginRings()
    for (const foe of this.world.foes) {
      for (const b of attackOf(foe)?.blows ?? []) {
        const age = foe.t - b.t
        if (b.shape.type !== 'wave' || age < 0 || age * b.shape.speed > b.shape.max) continue
        const r = age * b.shape.speed, k = 1 - r / b.shape.max
        this.effects.ring(foe.x + Math.sin(foe.yaw) * b.shape.z, foe.y, foe.z + Math.cos(foe.yaw) * b.shape.z, r, b.shape.width, WAVE, 0.35 + 0.65 * k)
      }
    }
    this.effects.endRings()
  }

  /** Feet on stone: the Sexton's are heard through the floor. */
  private steps(dt: number, state: string): void {
    const boss = this.boss(), me = this.cast.players[0]!
    this.stepIn -= dt * (me.speed > 1 && state !== 'dash' ? me.speed : 0)
    if (this.stepIn < 0) { this.stepIn = 2.1; this.parts.sound.step(false) }
    if (boss && boss.state === 'stalk' && Math.hypot(boss.vx, boss.vz) > 1) {
      const actor = this.foes.get(boss.id), before = this.lastPhase
      this.lastPhase = actor?.figure.phase ?? 0
      if (Math.floor(before * 2) !== Math.floor(this.lastPhase * 2)) this.parts.sound.step(true)
    }
  }
  private lastPhase = 0

  private streaks(dt: number, x: number, y: number, z: number): void {
    for (this.streakIn -= dt; this.streakIn < 0; this.streakIn += 0.012) {
      const a = Math.random() * 6.283, d = 2 + Math.random() * 11
      this.effects.born(KIND.streak, x + Math.sin(a) * d, y - 16, z + Math.cos(a) * d, 0, 34, 0, 1, 0.03 + Math.random() * 0.03, STREAK)
    }
  }
}
