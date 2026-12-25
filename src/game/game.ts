import { Color, Vector3, type PerspectiveCamera } from 'three'
import { attackOf, isOpen, isUnder } from '../sim/blows.ts'
import { FOES } from '../sim/content/foes.ts'
import { LEVELS } from '../sim/content/levels.ts'
import { STRIKES } from '../sim/content/strikes.ts'
import { maxHp } from '../sim/player.ts'
import type { Event, Foe, Input, Player, World } from '../sim/types.ts'
import { createWorld, idle, moves } from '../sim/world.ts'
import type { Hud } from '../ui/hud.ts'
import type { Menu } from '../ui/menu.ts'
import { NAMES } from '../ui/names.ts'
import { FoeActor, PlayerActor } from '../view/actors.ts'
import type { Assets } from '../view/assets.ts'
import { FollowCamera } from '../view/camera.ts'
import { Descent } from '../view/descent.ts'
import { echoesOf, type Echo } from '../view/echo.ts'
import { Effects, KIND, type Trail } from '../view/effects.ts'
import { inkUniforms } from '../view/ink.ts'
import { Tower, type Place } from '../view/place.ts'
import { THEMES, type Theme } from '../view/themes.ts'
import type { Stage } from '../view/stage.ts'
import { react, type Cast } from './feedback.ts'
import type { Controls } from './input.ts'
import { Lessons } from './lessons.ts'
import { Session, type Runner } from './session.ts'
import type { Sound } from './sound.ts'

const WAVE = new Color(1.0, 0.16, 0.04), PALE = new Color(0.86, 0.93, 1.0)

/** Whose cloth is whose: the first player's red is the model's own. */
const COLORS = ['#e0402c', '#4fa8dc', '#e6b830', '#b77be6']
const DYES = COLORS.map((c) => new Color(c))

const ahead = new Vector3(), veil = document.getElementById('veil')!

interface Parts { stage: Stage; assets: Assets; controls: Controls; hud: Hud; menu: Menu; sound: Sound }

/** One run, from the first step to the third toll: moves the session on and shows it. */
export class Game {
  session!: Runner
  readonly camera = new FollowCamera()
  /** Drives the player instead of the controls (tests and the title). */
  pilot: ((world: World, me: number) => Input) | undefined
  private readonly tower: Tower
  private readonly descent: Descent
  private readonly effects: Effects
  private readonly cast: Cast
  private readonly foes = new Map<number, FoeActor>()
  private readonly players = new Map<number, PlayerActor>()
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
    this.tower = new Tower(stage.scene, (name) => assets.scene(name))
    this.descent = new Descent(stage.scene, assets.scene('shaft'))
    this.effects = new Effects(stage.scene)
    this.lessons = new Lessons(hud, () => NAMES[parts.controls.device])
    this.cast = { session: undefined!, theme: this.theme, effects: this.effects, sound, hud, players: this.players, foes: this.foes }
    this.restart()
  }

  get world(): World { return this.session.world }
  /** The song of the way down on this floor. */
  get music(): string { return THEMES[this.world.level.id]!.music }
  private get place(): Place { return this.tower.place }
  private get theme(): Theme { return this.place.theme }

  /** What waits for the models of a floor that is reached before they are here. */
  private waiting: (() => void) | undefined
  /** What happened in a shared run while its floor was not here yet. */
  private missed: Event[] = []
  private once(then: () => void): void {
    this.waiting = undefined
    if (this.ready) return then()
    this.waiting = () => { then(); this.unveil() }
    veil.classList.add('shut')
    veil.classList.remove('off')
  }

  /** Whether this run's floor can be shown yet. Asks for its models, and for the next floor's, which there is time for. */
  private get ready(): boolean {
    const { assets } = this.parts, { depth, level } = this.world, next = LEVELS[depth + 1]
    const all = [...THEMES[level.id]!.models, ...(next ? THEMES[next.id]!.models : [])]
    if (!assets.has(all)) assets.fetch(all)
    return assets.has(THEMES[level.id]!.models)
  }
  private get eye(): PerspectiveCamera { return this.parts.stage.camera }

  /** Starts a new run, from the top unless told otherwise. */
  restart(seed = (Math.random() * 2 ** 31) | 0, depth = 0): void {
    this.play(new Session(createWorld(seed, 1, depth)))
  }

  /** Shows this run from now on. */
  play(session: Runner): void {
    this.session = this.cast.session = session
    this.renew()
  }

  /** Forgets everyone on the screen: the run they were in is over. */
  renew(): void {
    for (const [id, actor] of this.foes) this.dismiss(this.foes, id, actor)
    for (const [id, actor] of this.players) this.dismiss(this.players, id, actor)
    this.sunk.clear()
    this.missed = []
    this.once(() => this.enter())
  }

  private dismiss<A extends FoeActor | PlayerActor>(from: Map<number, A>, id: number, actor: A): void {
    actor.leave()
    from.delete(id)
    for (const a of [actor, ...('echoes' in actor ? actor.echoes : [])]) {
      this.trails.get(a)?.leave()
      this.trails.delete(a)
    }
  }

  private get me(): Player { return this.world.players[this.session.me]! }

  /** A player's body on the screen, made the first time it is asked for. */
  private body(p: Player): PlayerActor {
    let actor = this.players.get(p.id)
    if (!actor) {
      const { assets, stage } = this.parts
      actor = new PlayerActor(assets.figure('player'), stage.scene)
      if (p.id) actor.dye(DYES[p.id]!)
      this.players.set(p.id, actor)
      actor.step(p)
    }
    return actor
  }

  /** Puts the view where the world is, after it jumped: a new run, a new floor, a new try. */
  private enter(): void {
    const p = this.me
    this.falling = 0
    this.descent.end()
    this.tower.go(this.world.level)
    this.place.relight()
    this.cast.theme = this.theme
    this.parts.hud.say('')
    this.session.speed = 1
    this.body(p).step(p)
    this.camera.reset(p.yaw)
  }

  /** `live` is false while a menu holds the game; a shared one goes on without its player. */
  frame(dt: number, live: boolean): void {
    const { world, session, parts } = this, { controls } = parts
    inkUniforms.uTime.value += dt
    if (this.waiting) {
      if (session.shared) session.advance(dt, this.still, (events) => this.missed.push(...events))
      if (!this.ready) return
      this.once(this.waiting)
      for (const e of this.missed.splice(0)) this.story(e)
      return
    }
    if (live || session.shared) {
      const fights = live && moves(world) && !(session.shared && this.me.state === 'down')
      const input = !fights ? this.still : this.pilot ? this.pilot(world, session.me) : controls.read(dt, this.camera.yaw)
      if (session.advance(dt, input, (events) => this.after(events))) controls.spend()
      if (!this.waiting) this.show(dt)
    } else this.show(world.stage === 'won' ? dt : 0)
    controls.lookX = controls.lookY = 0
  }

  /** Behind the title: the tower from outside the fight, and the one who waits at the bottom of the stairs. */
  titleFrame(dt: number): void {
    const { stage } = this.parts, eye = this.eye, t = inkUniforms.uTime.value += dt
    this.showFoes(dt, 0, 0)
    for (const actor of this.players.values()) actor.figure.root.visible = false
    this.place.update(dt, 14, 17, 0, -1)
    this.effects.beginRings()
    this.effects.endRings()
    eye.position.set(9.4 + Math.sin(t * 0.11) * 0.5, 1.25 + Math.sin(t * 0.17) * 0.12, 13.0 + Math.cos(t * 0.13) * 0.4)
    eye.lookAt(18.6, 2.9, 16.2)
    stage.aimMoon(17, 0, 18)
    stage.wash.strength = 0
  }

  private after(events: readonly Event[]): void {
    const { world, cast } = this
    for (const p of world.players) this.body(p).step(p)
    for (const foe of world.foes) this.foes.get(foe.id)?.step(foe)
    react(cast, world, events)
    this.lessons.after(world, events.filter((e) => !('player' in e) || e.player === this.session.me))
    for (const e of events) this.story(e)
  }

  /** The turns of the run: waking, tolling, falling, landing. */
  private story(e: Event): void {
    const { world, parts: { hud, sound, menu } } = this
    switch (e.type) {
      case 'wake': {
        const boss = this.boss()
        if (e.encounter < world.level.encounters.length - 1 || !boss) break
        sound.play(this.theme.bossMusic)
        const kind = FOES[boss.kind]!
        hud.herald(kind.name)
        if (kind.lines) hud.say(kind.lines.wake, 4)
        break
      }
      case 'toll':
        sound.toll(e.count)
        sound.play('', 1)
        hud.herald(['The first toll', 'The second toll', 'The third toll'][e.count - 1]!, 2.8, 'toll')
        break
      case 'stand': sound.play(this.theme.music); this.enter(); break
      case 'dead':
        if (this.boss()?.id === e.foe) {
          sound.play('', 0.6)
          const { session } = this
          session.speed = 0.3
          setTimeout(() => { session.speed = 1 }, 1300)
          const line = FOES[this.boss()!.kind]!.lines?.end
          if (line) hud.say(line, 3)
        }
        break
      case 'offer': {
        hud.say('')
        const three = world.offers[this.session.me]
        if (three?.length) menu.powers(three, (id) => this.take(id))
        break
      }
      case 'land': menu.close(); this.once(() => this.land()); break
      default: break
    }
  }

  private take(id: string): void {
    const { menu, sound, hud } = this.parts
    menu.close()
    sound.choose()
    this.session.choose(id)
    if (this.session.shared) hud.say('Waiting for the others', 30)
  }

  private unveil(): void {
    veil.classList.remove('shut')
    veil.classList.add('off')
  }

  /** Out of the dark onto the next floor. */
  private land(): void {
    this.enter()
    veil.classList.add('shut')
    veil.classList.remove('off')
    veil.getBoundingClientRect()
    this.unveil()
    this.parts.sound.play(this.theme.music)
    this.parts.hud.herald(this.world.level.name)
  }

  /** The awake boss, if the team is on it. */
  private boss(): Foe | undefined {
    return this.world.awake ? this.world.foes.find((f) => FOES[f.kind]!.boss) : undefined
  }

  /** Whose bars and whose place in the picture: the foe the player is fighting. */
  private rival(): Foe | undefined {
    const { world } = this
    if (!world.awake && world.stage === 'play') return undefined
    const p = this.me
    return world.foes.find((f) => f.id === p.target && f.state !== 'dead' && f.state !== 'wait')
  }

  private show(dt: number): void {
    const { world, parts: { stage, hud, controls } } = this
    const between = this.session.between, p = this.me, me = this.body(p), foe = this.rival()
    if (world.stage === 'falling' || world.stage === 'won') return this.fall(dt)
    const gone = world.stage === 'fallen' ? world.t : -1
    this.falling = gone > 2.1 ? this.falling + dt : 0
    me.figure.root.visible = true
    me.show(p, dt, between, foe, this.falling)
    const drop = Math.min(6.5 * this.falling ** 2, 40)
    me.figure.root.position.y -= drop
    this.showFoes(dt, between, drop)
    this.cutTrail(me, dt, this.cutting(p), PALE, 0.13)
    this.others(dt, between, drop)
    this.waves(dt)
    this.steps(dt, p.state, me)
    this.place.update(dt, me.x, me.z, world.phase, gone)
    const rival = foe && !this.falling ? { x: foe.x, y: foe.y, z: foe.z, height: FOES[foe.kind]!.height } : undefined
    this.camera.update(this.eye, dt, { x: me.x, y: me.y - drop, z: me.z, yaw: me.yaw, moving: me.speed > 1 }, rival, controls.lookX, controls.lookY)
    stage.aimMoon(me.x, me.y - drop, me.z)
    inkUniforms.uSubject.value.set(me.x, me.y - drop + 1, me.z)
    stage.wash.color.setRGB(0.05, 0.004, 0.002)
    stage.wash.strength = p.state === 'down' ? Math.min(0.55, p.t * 0.22) : 0
    // The last of the drop goes into the glow, and the shaft comes out of it.
    if (gone > 3.1) {
      stage.wash.color.copy(this.theme.pit)
      stage.wash.strength = Math.min(1, (gone - 3.1) / 0.28)
    }
    hud.update(p, foe, world.tolls)
  }

  /** Between floors, for as long as the choice takes. */
  private fall(dt: number): void {
    const { world, descent, parts: { stage, hud } } = this, p = this.me, me = this.body(p)
    if (!descent.on) { descent.begin(); this.falling = 0 }
    this.falling += dt
    this.showFoes(dt, 0, 0)
    const dead = world.foes.find((f) => FOES[f.kind]!.boss), boss = dead && this.foes.get(dead.id)
    this.others(dt, 0, 0)
    me.show(p, dt, 0, undefined, this.falling)
    const mates = world.players.filter((x) => x !== p && !x.away).map((x) => this.body(x))
    descent.update(dt, this.eye, [me, ...mates], boss)
    const at = descent.place, [below] = this.place.carried
    below!.at.set(at.x + 1, at.y - 7, at.z + 3)
    below!.color.copy(this.theme.fire)
    below!.reach = 17
    this.streaks(dt, at.x, at.y, at.z)
    this.waves(dt)
    this.place.update(dt, at.x, at.z, world.phase, 99)
    stage.aimMoon(at.x, at.y, at.z)
    inkUniforms.uSubject.value.set(at.x, at.y, at.z)
    stage.wash.strength = Math.max(0, 1 - this.falling / 0.5)
    hud.update(p, undefined, world.tolls)
  }

  private cutting({ state, strike, t }: Player): boolean {
    if (state === 'finish') return t > 0.86 && t < 1.05
    const s = STRIKES[strike]
    return state === 'strike' && s !== undefined && t > s.hit - 0.09 && t < s.hit + 0.12
  }

  /** The rest of the team, and their bars. */
  private others(dt: number, between: number, drop: number): void {
    const { world, session } = this, rest = world.players.filter((p) => p.id !== session.me)
    for (const p of rest) {
      const actor = this.body(p)
      actor.figure.root.visible = !p.away
      if (p.away) continue
      actor.show(p, dt, between, world.foes.find((f) => f.id === p.target && f.state !== 'dead'), this.falling)
      actor.figure.root.position.y -= drop
      this.cutTrail(actor, dt, this.cutting(p), PALE, 0.13)
    }
    this.parts.hud.mates(rest.map((p) => ({ color: COLORS[p.id]!, health: p.hp / maxHp(p), away: p.away })))
  }

  private showFoes(dt: number, between: number, drop: number): void {
    const { world, place, parts: { assets, stage } } = this
    for (const c of place.carried) c.reach = 0
    for (const [id, actor] of this.foes) {
      if (world.foes.some((f) => f.id === id)) continue
      this.dismiss(this.foes, id, actor)
    }
    for (const foe of world.foes) {
      let actor = this.foes.get(foe.id)
      if (!actor) {
        actor = new FoeActor(assets.figure(foe.kind), stage.scene, foe, echoesOf(foe.kind, () => assets.figure(foe.kind), stage.scene, this.theme.fire))
        this.foes.set(foe.id, actor)
      }
      const far = foe.state === 'dead' && foe.t > 5 && !FOES[foe.kind]!.boss
      actor.figure.root.visible = !far
      if (far) continue
      actor.show(foe, dt, between)
      if (foe.state === 'dead') actor.figure.root.position.y -= drop
      const attack = attackOf(foe), boss = FOES[foe.kind]!.boss
      const cutting = attack?.blows.some((b) => !b.echo && foe.t > b.t - 0.15 && foe.t < b.t + 0.13) ?? false
      this.cutTrail(actor, dt, cutting, this.theme.fire, boss ? 0.2 : 0.14)
      for (const e of actor.echoes) this.cutTrail(e, dt, e.cutting, this.theme.fire, boss ? 0.2 : 0.14)
      if (boss) this.burn(actor, foe, dt)
    }
  }

  /** The boss's own fires: they light the room, sink while he is open (or pour out, if it is a shell that has opened), and rage once the floor has broken. */
  private burn(actor: FoeActor, foe: Foe, dt: number): void {
    const [weapon, heart] = this.place.carried, t = inkUniforms.uTime.value, rage = this.world.phase
    const beat = Math.max(0, Math.sin(t * (4 + 3 * rage))) ** 6
    const heat = foe.state === 'dead' ? Math.max(0.12, 0.8 - foe.t * 0.35) : (isOpen(foe) ? (actor.figure.build.leaves ? 1.7 : 0.6) : 1) * (1 + 0.45 * rage + 0.25 * beat)
    actor.figure.material.uniforms.uGlow!.value = 1.05 * heat
    weapon!.at.copy(actor.figure.at.lamp)
    // Under the water only his light is left, and it shows where he is.
    if (actor.under > 0) weapon!.at.lerp(ahead.set(foe.x, foe.y + 0.9, foe.z), actor.under)
    weapon!.color.copy(this.theme.fire).multiplyScalar(1.15 * heat).lerp(WAVE, actor.omen)
    weapon!.reach = 8.5
    heart!.at.copy(actor.figure.at.chest).addScaledVector(ahead.set(Math.sin(foe.yaw), 0, Math.cos(foe.yaw)), 0.9)
    heart!.color.copy(this.theme.fire).multiplyScalar(0.42 * heat)
    heart!.reach = actor.under > 0.5 ? 0 : 5
    if (!rage || foe.state === 'dead' || actor.under > 0.5) return
    for (this.emberIn -= dt; this.emberIn < 0; this.emberIn += 0.05) this.effects.burst(KIND.ember, actor.figure.at.chest, 1, 1.6, 1.8, 0.05, this.theme.fire, { up: 1.6, fall: -0.7 })
  }
  private emberIn = 0

  private cutTrail(actor: PlayerActor | FoeActor | Echo, dt: number, cutting: boolean, color: Color, life: number): void {
    let trail = this.trails.get(actor)
    if (!trail) {
      if (!cutting) return
      trail = this.effects.trail(color, life)
      this.trails.set(actor, trail)
    }
    trail.update(dt, cutting, actor.figure.at.from, actor.figure.at.point)
  }

  /** The waves on the ground, drawn from the very numbers that decide who they touch. */
  private waves(dt: number): void {
    this.effects.beginRings()
    this.ripples(dt)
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

  /** Rings where something moves under the water; they quicken once it has chosen its place. A splash when it breaks through. */
  private ripples(dt: number): void {
    const { effects, theme } = this, t = inkUniforms.uTime.value
    for (const foe of this.world.foes) {
      const actor = this.foes.get(foe.id), was = this.sunk.get(foe.id) ?? 0
      if (!actor?.figure.build.deep || foe.state === 'dead') continue
      this.sunk.set(foe.id, actor.under)
      const size = FOES[foe.kind]!.radius + 0.6, at = { x: foe.x, y: foe.y + 0.15, z: foe.z }
      if (dt > 0 && foe.state !== 'wait' && (was > 0.55) !== (actor.under > 0.55)) {
        this.parts.sound.splash(size > 1.5)
        effects.burst(KIND.puff, at, size > 1.5 ? 18 : 8, size * 3, 0.7, size * 0.36, theme.dust, { flat: 0.4, up: size * 2.4, fall: 9 })
        effects.burst(KIND.spark, at, size > 1.5 ? 30 : 12, size * 4, 0.8, 0.05, PALE, { up: size * 3.4, fall: 16 })
      }
      if (!isUnder(foe) || foe.state === 'wait') continue
      const still = foe.state === 'attack' && !foe.vx && !foe.vz, pace = still ? 3.2 : 1.1
      for (let i = 0; i < 3; i++) {
        const k = (t * pace + i / 3) % 1
        effects.ring(at.x, foe.y + 0.08, at.z, size * (still ? 0.5 + 1.6 * k : 0.7 + 1.1 * k), 0.12, theme.fire, (1 - k) * (still ? 0.9 : 0.4))
      }
    }
  }
  private readonly sunk = new Map<number, number>()

  /** Feet on stone: the Sexton's are heard through the floor. */
  private steps(dt: number, state: string, me: PlayerActor): void {
    const boss = this.boss()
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
      this.effects.born(KIND.streak, x + Math.sin(a) * d, y - 16, z + Math.cos(a) * d, 0, 34, 0, 1, 0.03 + Math.random() * 0.03, this.theme.fire)
    }
  }
}
