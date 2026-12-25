import { Vector4, type Color, type Scene } from 'three'
import { attackOf, isOpen, nextBlow } from '../sim/blows.ts'
import { FOES } from '../sim/content/foes.ts'
import { clamp, turn } from '../sim/math.ts'
import { RISE } from '../sim/foe.ts'
import { DT, type Foe, type Player } from '../sim/types.ts'
import { Path, type Echo } from './echo.ts'
import type { Figure } from './figure.ts'
import { FOE_POSES } from './poses/foes.ts'
import { PLAYER_POSES } from './poses/player.ts'
import { P, still, Track, type PoseData } from './pose.ts'

const ANGLES = [P.hand, P.blade, P.off, P.tip]

/** Shows one moving body: smooths the rules' steps, and glides from any pose to the next. */
abstract class Actor {
  x = 0
  y = 0
  z = 0
  yaw = 0
  speed = 0
  protected heading = 0
  protected readonly pose: PoseData = still({})
  private readonly from: PoseData = still({})
  private readonly goal: PoseData = still({})
  private readonly last = { x: 0, y: 0, z: 0, yaw: 0 }
  private readonly now = { x: 0, y: 0, z: 0, yaw: 0 }
  private cutAt = 0
  private cutFor = 0
  private playing: unknown
  private flash = 0

  readonly figure: Figure
  constructor(figure: Figure, scene: Scene) {
    this.figure = figure
    scene.add(figure.root)
  }

  protected follow(body: { x: number; y: number; z: number; yaw: number }, jump = false): void {
    Object.assign(this.last, jump ? body : this.now)
    this.now.x = body.x; this.now.y = body.y; this.now.z = body.z; this.now.yaw = body.yaw
  }

  protected settle(between: number): void {
    const { last, now } = this
    this.x = last.x + (now.x - last.x) * between
    this.y = last.y + (now.y - last.y) * between
    this.z = last.z + (now.z - last.z) * between
    this.yaw = last.yaw + turn(last.yaw, now.yaw) * between
    this.figure.root.position.set(this.x, this.y, this.z)
    this.figure.root.quaternion.set(0, Math.sin(this.yaw / 2), 0, Math.cos(this.yaw / 2))
  }

  /** Plays a track at `t`, or holds a still pose. A change of either glides over `glide` seconds. */
  protected play(what: Track | PoseData, t: number, dt: number, glide: number): void {
    if (what !== this.playing) {
      this.playing = what
      this.from.set(this.pose)
      this.cutAt = 0
      this.cutFor = glide
    }
    if (what instanceof Track) what.sample(t, this.goal)
    else this.goal.set(what)
    this.cutAt += dt
    const k = this.cutFor > 0 ? Math.min(1, this.cutAt / this.cutFor) : 1
    if (k >= 1) { this.pose.set(this.goal); return }
    const e = k * k * (3 - 2 * k)
    // Take the short way round: a track may have wound its angles past a full turn.
    for (const i of ANGLES) this.from[i] = this.goal[i]! + (((this.from[i]! - this.goal[i]!) % 360) + 540) % 360 - 180
    for (let i = 0; i < P.size; i++) this.pose[i] = this.from[i]! + (this.goal[i]! - this.from[i]!) * e
  }

  strike(r: number, g: number, b: number, strength: number): void {
    this.flash = strength
    ;(this.figure.material.uniforms.uFlash!.value as Vector4).set(r, g, b, strength)
  }

  protected fade(dt: number): void {
    if (this.flash <= 0) return
    this.flash = Math.max(0, this.flash - dt * 7)
    ;(this.figure.material.uniforms.uFlash!.value as Vector4).w = this.flash
  }

  /** Swaps or removes: the mesh's material is the actor's own; its shape is shared. */
  leave(): void {
    this.figure.root.removeFromParent()
    this.figure.material.dispose()
  }
}

export class PlayerActor extends Actor {
  private deflectFor = 0
  private deflects = 0
  private stood = 0

  private life = -1

  /** A new life starts somewhere else: it does not glide there. */
  step(p: Player): void {
    this.follow(p, p.life !== this.life)
    this.life = p.life
  }

  /** The cloth of everyone but the first player is dyed. */
  dye(color: Color): void { (this.figure.material.uniforms.uDye!.value as Vector4).set(color.r, color.g, color.b, 1) }

  deflected(): void {
    this.deflectFor = 0.3
    this.deflects++
  }

  /** At a bell: on one knee, until everyone has chosen. */
  resting = false

  /** `foe` is where the player's rival is, if any; `fall` is how long the floor has been gone. */
  show(p: Player, dt: number, between: number, foe: { x: number; z: number } | undefined, fall: number): void {
    this.settle(between)
    this.fade(dt)
    const v = Math.hypot(p.vx, p.vz), t = p.t + between * DT
    this.speed += (v - this.speed) * Math.min(1, dt * 14)
    this.heading = v > 0.4 ? turn(p.yaw, Math.atan2(p.vx, p.vz)) : 0
    this.deflectFor -= dt
    const A = PLAYER_POSES
    if (fall > 0) {
      this.play(A.dash, 0, dt, 0.4)
      this.figure.update(dt, this.pose, 0, 0, 0.35, { clip: 'fall', t: fall, loop: true })
      return
    }
    if (this.resting) {
      this.speed = 0
      this.play(A.arts.mend!, 0.55, dt, 0.35)
      this.figure.update(dt, this.pose, 0, 0, this.stood)
      return
    }
    switch (p.state) {
      case 'strike': this.play(A.strikes[p.strike]!, t, dt, 0.045); break
      case 'dash': this.play(A.dash, 0, dt, 0.07); break
      case 'hurt': this.play(A.hurt, t, dt, 0.03); break
      case 'guardbroken': this.play(A.guardbroken, t, dt, 0.04); break
      case 'finish': this.play(A.finish, t, dt, 0.08); break
      case 'art': this.play(A.arts[p.strike]!, t, dt, 0.05); break
      case 'guard':
        if (this.deflectFor > 0) this.play(A.deflect[this.deflects % 2]!, 0.3 - this.deflectFor, dt, 0.02)
        else this.play(A.guard, 0, dt, 0.07)
        break
      default: {
        const near = foe && Math.hypot(foe.x - p.x, foe.z - p.z) < 13
        this.play(this.speed > 3.4 ? A.run : near ? A.ready : A.walk, 0, dt, 0.16)
      }
    }
    // After a fall the body lies where the last blow left it.
    this.stood = p.state === 'down' ? Math.max(0, this.stood - dt * 8) : Math.min(1, this.stood + dt * 6)
    this.figure.update(dt, this.pose, this.speed, this.heading, this.stood, p.state === 'down' ? { clip: 'death', t } : undefined)
  }
}

export class FoeActor extends Actor {
  private readonly kind: string
  private stood = 1
  private rousing = 0
  /** How far under the water it is, 0 to 1, and how deep it stands in it when it is not. */
  under = 0
  /** How much it shows that its next blow cannot be guarded, 0 to 1. */
  omen = 0
  private wade = 0

  /** What strikes after it, or before. */
  readonly echoes: Echo[]

  constructor(figure: Figure, scene: Scene, foe: Foe, echoes: Echo[]) {
    super(figure, scene)
    this.echoes = echoes
    this.kind = foe.kind
    this.follow(foe, true)
    this.wade = figure.build.wade ?? 0
  }

  step(foe: Foe): void { this.follow(foe) }

  override leave(): void {
    super.leave()
    for (const e of this.echoes) e.leave()
  }

  /** A new phase: he throws his head back before he goes on. */
  rouse(): void { this.rousing = 1.2 }

  /** The leaves of its front: thrown wide with a bounce, pulled shut slower. A blow on them makes them rattle. */
  private swing(open: boolean, dt: number): void {
    const { figure } = this, n = Math.ceil(dt / 0.01) || 1, h = dt / n
    for (let i = 0; i < n; i++) {
      this.push += ((open ? 260 : 90) * ((open ? 1 : 0) - figure.open) - (open ? 13 : 15) * this.push) * h
      figure.open += this.push * h
      if (figure.open < 0) { figure.open = 0; this.push *= -0.3 }
    }
  }
  private push = 0
  private readonly path = new Path()
  rung(): void { this.push += 2.2 }

  show(foe: Foe, dt: number, between: number): void {
    this.settle(between)
    this.fade(dt)
    const poses = FOE_POSES[this.kind]!, t = foe.t + between * DT, { wade = 0, deep = 0 } = this.figure.build
    if (deep) {
      this.under = dive(foe, t)
      // Opened up, it has lost its footing and lies on the water rather than in it.
      const stands = foe.state === 'recoil' || foe.state === 'broken' || foe.state === 'dead' ? wade * 0.45 : wade
      this.wade += (stands - this.wade) * Math.min(1, dt * 5)
      this.figure.root.position.y -= (this.wade + (deep - this.wade) * this.under) * this.figure.size
    }
    // One of a later wave climbs out of the floor.
    if (foe.state === 'rise') this.figure.root.position.y -= Math.max(0, 1 - t / RISE) ** 2 * FOES[this.kind]!.height
    if (this.figure.build.leaves) this.swing(isOpen(foe) || foe.state === 'dead', dt)
    const v = Math.hypot(foe.vx, foe.vz)
    this.speed += (v - this.speed) * Math.min(1, dt * 9)
    this.heading = v > 0.3 ? turn(foe.yaw, Math.atan2(foe.vx, foe.vz)) : 0
    this.rousing -= dt
    const attack = attackOf(foe), next = attack && nextBlow(attack, t)
    this.omen += ((next?.red ? 1 : 0) - this.omen) * Math.min(1, dt * 12)
    this.figure.material.uniforms.uOmen!.value = this.omen > 0.02 ? this.omen : 0
    if (attack) this.play(poses.attacks[attack.id]!, t, dt, 0.16)
    else if (foe.state === 'recoil') this.play(poses.recoil, t, dt, 0.05)
    else if (foe.state === 'broken' || foe.state === 'dead') this.play(poses.broken, foe.state === 'dead' ? Math.min(t, 2) : t, dt, 0.06)
    else if (this.rousing > 0) this.play(poses.recoil, 1.2 - this.rousing, dt, 0.1)
    else this.play(poses.stance, 0, dt, 0.3)
    const small = foe.state === 'dead' && !FOES[this.kind]!.boss
    this.stood = small ? Math.max(0, this.stood - dt * 5) : 1
    this.figure.update(dt, this.pose, this.speed, this.heading, this.stood, small ? { clip: 'death', t } : undefined)
    if (!this.echoes.length) return
    this.path.note(foe.attacks, t, this)
    for (let i = 0; i < this.echoes.length; i++) this.echoes[i]!.show(dt, attack, attack?.echo?.[i], poses, t, this.path, this)
  }
}

/** 0 out of the water, 1 all the way under: it comes up as fast as its blow needs. */
function dive(foe: Foe, t: number): number {
  const hides = FOES[foe.kind]!.hides === true
  if (foe.state === 'wait') return hides ? 1 : 0
  if (foe.state === 'stalk') return hides ? smooth((t - 0.05) / 0.5) : 0
  for (const u of attackOf(foe)?.under ?? []) {
    if (t < u.from || t > u.to + 0.08) continue
    return Math.min(u.from ? smooth((t - u.from) / 0.4) : 1, smooth((u.to + 0.08 - t) / 0.34))
  }
  return 0
}

const smooth = (x: number): number => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k) }
