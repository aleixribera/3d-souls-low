import { Color, Vector3, type PerspectiveCamera } from 'three'
import { isAbsent } from '../sim/blows.ts'
import { ARTS } from '../sim/content/arts.ts'
import { FOES } from '../sim/content/foes.ts'
import { BELFRY, LEVELS } from '../sim/content/levels.ts'
import { STRIKES } from '../sim/content/strikes.ts'
import { createFoe } from '../sim/foe.ts'
import { maxHp } from '../sim/player.ts'
import type { Event, Foe, Input, Player, World } from '../sim/types.ts'
import { createWorld, idle, moves, retake } from '../sim/world.ts'
import type { Hud } from '../ui/hud.ts'
import type { Menu } from '../ui/menu.ts'
import { NAMES } from '../ui/names.ts'
import { FoeActor, PlayerActor } from '../view/actors.ts'
import type { Assets } from '../view/assets.ts'
import { FollowCamera } from '../view/camera.ts'
import { Descent } from '../view/descent.ts'
import { echoesOf } from '../view/echo.ts'
import { Effects } from '../view/effects.ts'
import { inkUniforms } from '../view/ink.ts'
import { Tower, type Place } from '../view/place.ts'
import { modelsOf, THEMES, type Theme } from '../view/themes.ts'
import type { Stage } from '../view/stage.ts'
import { react, type Cast } from './feedback.ts'
import { Flourish } from './flourish.ts'
import type { Controls } from './input.ts'
import { Lessons } from './lessons.ts'
import { Ending } from './ending.ts'
import { Opening } from './opening.ts'
import { Session, type Runner } from './session.ts'
import type { Sound } from './sound.ts'
import type { Company, Tale } from './tale.ts'
import { count, newTally, type Tally } from './tally.ts'

/** Whose cloth is whose: the first player's red is the model's own. */
const COLORS = ['#e0402c', '#4fa8dc', '#e6b830', '#b77be6']
const DYES = COLORS.map((c) => new Color(c))

const veil = document.getElementById('veil')!
const ahead = new Vector3()

interface Parts { stage: Stage; assets: Assets; controls: Controls; hud: Hud; menu: Menu; sound: Sound }

/** One run, from the first step to the last bell: moves the session on and shows it. */
export class Game {
  session!: Runner
  readonly camera = new FollowCamera()
  /** What this player has done in the run so far. */
  tally: Tally = newTally()
  /** Told of every floor that begins, every rest that is over and every toll, for whoever keeps the run. */
  onTurn: (what: 'land' | 'rest' | 'toll') => void = () => {}
  /** Drives the player instead of the controls (tests and the title). */
  pilot: ((world: World, me: number) => Input) | undefined
  private readonly tower: Tower
  private readonly descent: Descent
  private readonly effects: Effects
  private readonly flourish: Flourish
  private readonly cast: Cast
  private readonly foes = new Map<number, FoeActor>()
  private readonly players = new Map<number, PlayerActor>()
  private readonly lessons: Lessons
  private readonly parts: Parts
  private falling = 0
  private still = idle()
  private stepIn = 0

  constructor(parts: Parts) {
    this.parts = parts
    const { stage, assets, hud, sound } = parts
    this.tower = new Tower(stage.scene, (name) => assets.scene(name))
    this.descent = new Descent(stage.scene, assets.scene('shaft'))
    this.effects = new Effects(stage.scene)
    this.flourish = new Flourish(this.effects, sound)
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
  /** Models that are waited for besides the floor's own. */
  private also: string[] = []
  /** What happened in a shared run while its floor was not here yet. */
  private missed: Event[] = []
  private once(then: () => void, more: string[] = []): void {
    this.waiting = undefined
    this.also = more
    if (this.ready) return then()
    this.waiting = () => { then(); this.unveil() }
    veil.classList.add('shut')
    veil.classList.remove('off')
  }

  /** Whether this run's floor can be shown yet. Asks for its models, and for the next floor's, which there is time for. */
  private get ready(): boolean {
    const { assets } = this.parts, { depth, level } = this.world, next = LEVELS[depth + 1]
    const now = [...modelsOf(level), ...this.also], all = [...now, ...(next ? modelsOf(next) : [])]
    if (!assets.has(all)) assets.fetch(all)
    return assets.has(now)
  }
  private get eye(): PerspectiveCamera { return this.parts.stage.camera }

  /** Starts a new run, from the top unless told otherwise. */
  restart(seed = (Math.random() * 2 ** 31) | 0, depth = 0, peal = 0): void { this.resume(createWorld(seed, 1, depth, peal)) }

  /** Goes on with a solo run from where its world stands. */
  resume(world: World, tally = newTally()): void {
    this.play(new Session(world))
    this.tally = tally
  }

  /** Shows this run from now on. */
  play(session: Runner): void {
    this.session = this.cast.session = session
    this.tally = newTally()
    this.renew()
  }

  /** After the third toll of a solo run: from the last bell again. */
  retake(): void {
    retake(this.world)
    this.parts.sound.play(this.theme.music)
    this.enter()
  }

  /** Forgets everyone on the screen: the run they were in is over. */
  renew(): void {
    this.untell()
    this.tally = newTally()
    for (const [id, actor] of this.foes) this.dismiss(this.foes, id, actor)
    for (const [id, actor] of this.players) this.dismiss(this.players, id, actor)
    this.flourish.clear()
    this.missed = []
    this.once(() => this.enter())
  }

  /** Plays a scene in place of the run; `then` is called once, when it has been seen or skipped. */
  open(then: () => void): void { this.once(() => this.tell(new Opening(this.company), then), Opening.models) }
  /** `seen` goes straight to its last picture. */
  close(seen: boolean, then: () => void): void {
    this.once(() => {
      this.tell(new Ending(this.company), then)
      if (seen) this.skip()
    }, [BELFRY.id])
  }
  /** The scene that is on, if one is. The ending stays on, as the picture behind the last menu. */
  private tale: { of: Tale; then: (() => void) | undefined } | undefined
  skip(): void { this.tale?.of.skip() }

  private tell(of: Tale, then: () => void): void {
    this.untell()
    this.tale = { of, then }
    this.parts.hud.tale(true)
  }
  private untell(): void {
    if (!this.tale) return
    this.tale.of.leave()
    this.tale = undefined
    this.parts.hud.tale(false)
  }
  /** The run takes over from the opening. */
  handOver(): void {
    this.untell()
    this.tower.go(this.world.level)
    this.place.relight()
  }

  private get company(): Company {
    const { world, me, eye, tower, effects, parts: { stage, assets, sound, hud } } = this
    return {
      eye, stage, assets, tower, effects, sound, hud, world,
      bodies: [me, ...world.players.filter((p) => p !== me && !p.away)].map((p) => this.body(p)),
      fall: (dt) => this.fall(dt),
      wait: (dt, foes) => { if (foes) this.showFoes(dt, 0, 0); else this.hideFoes(); this.body(me).show(me, dt, 0, undefined, 0) },
      behind: (dt) => this.camera.update(eye, dt, { ...me, moving: false }, undefined, 0, 0),
    }
  }

  private dismiss<A extends FoeActor | PlayerActor>(from: Map<number, A>, id: number, actor: A): void {
    actor.leave()
    from.delete(id)
    for (const a of [actor, ...('echoes' in actor ? actor.echoes : [])]) this.flourish.forget(a)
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
    if (this.sitter) { this.sitter.actor.leave(); this.sitter = undefined }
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
      this.once(this.waiting, this.also)
      for (const e of this.missed.splice(0)) this.story(e)
      return
    }
    if (this.tale) {
      // Whoever goes down again takes the others with them, whatever they are looking at.
      if (session.shared) session.advance(dt, this.still, () => {})
      const { tale } = this
      if (!tale?.of.update(dt)) return
      const { then } = tale
      tale.then = undefined
      return then?.()
    }
    if (live || session.shared) {
      const fights = live && moves(world) && !(session.shared && this.me.state === 'down')
      const input = !fights ? this.still : this.pilot ? this.pilot(world, session.me) : controls.read(dt, this.camera.yaw)
      if (session.advance(dt, input, (events) => this.after(events))) controls.spend()
      if (!this.waiting) this.show(dt)
    } else this.show(world.stage === 'won' ? dt : 0)
    controls.lookX = controls.lookY = 0
  }

  /** Behind the title: the Belfry, and the one who still sweeps it. */
  titleFrame(dt: number): void {
    const { stage } = this.parts, eye = this.eye, t = inkUniforms.uTime.value += dt
    this.tower.go(BELFRY)
    this.hideFoes()
    if (!this.sitter) {
      const foe = createFoe(0, 'sexton', 18.6, 0, 18, -Math.PI / 2)
      this.sitter = { foe, actor: new FoeActor(this.parts.assets.figure('sexton'), stage.scene, foe, []) }
    }
    this.sitter.actor.figure.root.visible = true
    this.sitter.actor.show(this.sitter.foe, dt, 0)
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
    count(this.tally, world, events, this.session.me)
    react(cast, world, events)
    this.lessons.after(world, this.me, events.filter((e) => !('player' in e) || e.player === this.session.me))
    for (const e of events) this.story(e)
  }

  /** The turns of the run: waking, tolling, falling, landing. */
  private story(e: Event): void {
    const { world, parts: { hud, sound, menu } } = this
    switch (e.type) {
      case 'wake': {
        const bosses = this.bosses(), { encounters } = world.level, { say } = encounters[e.encounter]!
        if (say) hud.say(say, 4)
        if (!bosses.length) break
        sound.play(e.encounter < encounters.length - 1 ? this.theme.captainMusic ?? this.theme.bossMusic : this.theme.bossMusic, 0.5)
        hud.herald(bosses.length > 2 ? 'The Three Hammers' : bosses.map((f) => FOES[f.kind]!.name).join(' and '))
        bosses.forEach((f, i) => { const { lines } = FOES[f.kind]!; if (lines) setTimeout(() => { if (world.awake) hud.say(lines.wake, 4) }, i * 2600) })
        break
      }
      case 'toll':
        this.onTurn('toll')
        sound.toll(e.count)
        sound.play('', 1)
        hud.herald(['The first toll', 'The second toll', 'The third toll'][e.count - 1]!, 2.8, 'toll')
        break
      case 'stand': sound.play(this.theme.music); this.enter(); break
      case 'dead':
        if (this.bosses().some((f) => f.id === e.foe) && this.bosses().every((f) => f.state === 'dead')) {
          sound.play('', 0.6)
          const { session } = this
          session.speed = 0.3
          setTimeout(() => { session.speed = 1 }, 1300)
          const line = FOES[world.foes.find((f) => f.id === e.foe)!.kind]!.lines?.end
          if (line) hud.say(line, 3)
        }
        break
      case 'cleared':
        // Once a captain is dead the way has its own song back.
        if (e.encounter < world.level.encounters.length - 1 && world.level.encounters[e.encounter]!.foes.some((f) => FOES[f.kind]!.captain)) setTimeout(() => { if (world.stage === 'play' && !world.awake) sound.play(this.theme.music) }, 2200)
        break
      case 'rest':
        sound.rest()
        hud.say('')
        hud.herald('Rest', 2)
        this.give()
        break
      case 'offer': {
        hud.say('')
        this.give()
        break
      }
      case 'land': menu.close(); this.once(() => this.land()); break
      default: break
    }
  }

  /** What is on offer to the player on this screen. */
  private give(): void {
    const three = this.world.offers[this.session.me]
    if (three?.length) this.parts.menu.powers(three, (id) => this.take(id))
  }

  private take(id: string): void {
    const { menu, sound, hud } = this.parts, { stage } = this.world
    menu.close()
    sound.choose()
    this.session.choose(id)
    if (stage === 'rest') this.onTurn('rest')
    if (this.session.shared) hud.say('Waiting for the others', 30)
  }

  private unveil(): void {
    veil.classList.remove('shut')
    veil.classList.add('off')
  }

  /** Out of the dark onto the next floor. */
  private land(): void {
    this.onTurn('land')
    this.enter()
    veil.classList.add('shut')
    veil.classList.remove('off')
    veil.getBoundingClientRect()
    this.unveil()
    this.parts.sound.play(this.theme.music)
    this.parts.hud.herald(this.world.level.name)
  }

  /** The awake bosses, if the team is on them, the dead ones too. */
  private bosses(): Foe[] { return this.world.awake ? this.world.foes.filter((f) => FOES[f.kind]!.boss) : [] }
  /** The one of them that matters most: the first that still stands. */
  private boss(): Foe | undefined {
    const all = this.bosses()
    return all.find((f) => f.state !== 'dead') ?? all[0]
  }

  /** Whose bars and whose place in the picture: the foe the player is fighting. */
  private rival(): Foe | undefined {
    const { world } = this
    if (!world.awake && world.stage === 'play') return undefined
    const p = this.me
    return world.foes.find((f) => f.id === p.target && !isAbsent(f))
  }

  private show(dt: number): void {
    const { world, parts: { stage, hud, controls } } = this
    const between = this.session.between, p = this.me, me = this.body(p), foe = this.rival()
    if (world.stage === 'falling' || world.stage === 'won') return this.fall(dt)
    const gone = world.stage === 'fallen' ? world.t : -1
    this.falling = gone > 2.1 ? this.falling + dt : 0
    me.figure.root.visible = true
    me.resting = world.stage === 'rest'
    me.show(p, dt, between, foe, this.falling)
    const drop = Math.min(6.5 * this.falling ** 2, 40)
    me.figure.root.position.y -= drop
    this.showFoes(dt, between, drop)
    this.flourish.blade(me, dt, this.cutting(p))
    this.others(dt, between, drop)
    this.flourish.waves(world, this.foes, this.theme, dt, this.me)
    this.steps(dt, p.state, me)
    this.place.update(dt, me.x, me.z, world.phase, gone, world.encounter)
    this.place.swing(dt, world)
    const rival = foe && !this.falling ? { x: foe.x, y: foe.y, z: foe.z, height: FOES[foe.kind]!.height } : undefined
    this.pace()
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
    this.flourish.streaks(dt, at, this.theme.fire)
    this.flourish.waves(world, this.foes, this.theme, dt, this.me)
    this.place.update(dt, at.x, at.z, world.phase, 99, world.encounter)
    stage.aimMoon(at.x, at.y, at.z)
    inkUniforms.uSubject.value.set(at.x, at.y, at.z)
    stage.wash.strength = Math.max(0, 1 - this.falling / 0.5)
    hud.update(p, undefined, world.tolls)
  }

  private cutting({ state, strike, t }: Player): boolean {
    if (state === 'finish') return t > 0.86 && t < 1.05
    if (state === 'art') return t > 0.05 && t < ARTS[strike]!.hit + 0.1 && ARTS[strike]!.damage !== undefined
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
      actor.resting = world.stage === 'rest'
      actor.show(p, dt, between, world.foes.find((f) => f.id === p.target && f.state !== 'dead'), this.falling)
      actor.figure.root.position.y -= drop
      this.flourish.blade(actor, dt, this.cutting(p))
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
    let made = 0
    for (const foe of world.foes) {
      let actor = this.foes.get(foe.id)
      if (!actor) {
        // Those who come later are made ready one at a time, so that nothing is felt of it.
        if (foe.state === 'buried' && made++) continue
        actor = new FoeActor(assets.figure(foe.kind), stage.scene, foe, echoesOf(foe.kind, () => assets.figure(foe.kind), stage.scene, this.theme.fire))
        this.foes.set(foe.id, actor)
      }
      const far = foe.state === 'buried' || (foe.state === 'dead' && foe.t > 5 && !FOES[foe.kind]!.boss) || this.isOut(foe)
      actor.figure.root.visible = !far
      if (far) continue
      actor.show(foe, dt, between)
      if (foe.state === 'dead') actor.figure.root.position.y -= drop
      this.flourish.weapon(actor, foe, dt, this.theme.fire)
      if (FOES[foe.kind]!.boss) this.flourish.burn(place, actor, foe, world.phase, dt)
    }
  }

  /** Too far away or behind the eye: nobody would see it. */
  private isOut(foe: Foe): boolean {
    const { eye } = this, dx = foe.x - eye.position.x, dy = foe.y - eye.position.y, dz = foe.z - eye.position.z
    if (dx * dx + dy * dy + dz * dz > this.theme.fogRange.y ** 2) return true
    eye.getWorldDirection(ahead)
    return dx * ahead.x + dy * ahead.y + dz * ahead.z < -5
  }

  private hideFoes(): void { for (const actor of this.foes.values()) actor.figure.root.visible = false }

  /** Time slows for a lesson, and for the end of a boss. */
  private pace(): void {
    if (!this.session.shared && this.session.speed !== 0.3) this.session.speed = this.lessons.slow ? 0.04 : 1
  }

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
  /** The one on the title's picture. */
  private sitter: { foe: Foe; actor: FoeActor } | undefined
}
