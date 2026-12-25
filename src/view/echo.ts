import type { Color, Scene, Vector4 } from 'three'
import { FOES } from '../sim/content/foes.ts'
import { clamp, lerp, turn } from '../sim/math.ts'
import type { Attack } from '../sim/types.ts'
import type { Figure } from './figure.ts'
import { P } from './pose.ts'
import type { FoePoses } from './poses/foes.ts'

export interface Place { x: number; y: number; z: number; yaw: number }

/** Where a foe was at each moment of its running attack: its echo goes the same way. */
export class Path {
  private static readonly KEEP = 400
  private readonly t = new Float32Array(Path.KEEP)
  private readonly at = new Float32Array(Path.KEEP * 4)
  private count = 0
  private attack = -1

  note(attack: number, t: number, p: Place): void {
    if (attack !== this.attack) { this.attack = attack; this.count = 0 }
    const n = this.count
    if (n === Path.KEEP || (n && t - this.t[n - 1]! < 0.011)) return
    this.t[n] = t
    this.at[n * 4] = p.x; this.at[n * 4 + 1] = p.y; this.at[n * 4 + 2] = p.z; this.at[n * 4 + 3] = p.yaw
    this.count++
  }

  /** Before the first moment and after the last it stands still there. */
  read(t: number, out: Place): void {
    let i = 1
    while (i < this.count - 1 && this.t[i]! < t) i++
    const b = Math.min(i, this.count - 1) * 4, a = (i - 1) * 4, k = b === a ? 0 : clamp((t - this.t[a / 4]!) / (this.t[b / 4]! - this.t[a / 4]!), 0, 1), { at } = this
    out.x = lerp(at[a]!, at[b]!, k); out.y = lerp(at[a + 1]!, at[b + 1]!, k); out.z = lerp(at[a + 2]!, at[b + 2]!, k)
    out.yaw = at[a + 3]! + turn(at[a + 3]!, at[b + 3]!) * k
  }
}

/** Beside its foe, when it strikes first and there is no path to follow yet. */
const BESIDE = 1.9
const here: Place = { x: 0, y: 0, z: 0, yaw: 0 }

/** A foe's attack once more, a beat away from the foe's own: a thin bright copy of it that winds up, strikes and is gone. */
export class Echo {
  readonly figure: Figure
  /** Its weapon is in the middle of a blow. */
  cutting = false
  private readonly pose = new Float32Array(P.size)
  private readonly ghost: Vector4
  private strength = 0

  constructor(figure: Figure, scene: Scene, color: Color) {
    this.figure = figure
    this.ghost = figure.material.uniforms.uGhost!.value as Vector4
    this.ghost.set(color.r, color.g, color.b, 0)
    figure.root.visible = false
    figure.root.traverse((o) => { o.castShadow = false })
    scene.add(figure.root)
  }

  /** `t` is the foe's time in `attack`, `delay` how long after it this one strikes. Without either it fades. */
  show(dt: number, attack: Attack | undefined, delay: number | undefined, poses: FoePoses, t: number, path: Path): void {
    const { root } = this.figure
    this.cutting = false
    if (!attack || delay === undefined) this.strength = Math.max(0, this.strength - dt * 6)
    else {
      const own = t - delay
      let last = 0
      for (const b of attack.blows) {
        if (b.echo) continue
        last = b.t + b.for
        this.cutting ||= own > b.t - 0.15 && own < b.t + 0.13
      }
      this.strength = clamp(Math.min(own, t) / 0.22, 0, 1) * (1 - clamp((own - last - 0.12) / 0.3, 0, 1))
      if (this.strength > 0) {
        path.read(Math.min(own, t), here)
        const aside = delay < 0 ? BESIDE : 0
        root.position.set(here.x + Math.cos(here.yaw) * aside, here.y, here.z - Math.sin(here.yaw) * aside)
        root.quaternion.set(0, Math.sin(here.yaw / 2), 0, Math.cos(here.yaw / 2))
        poses.attacks[attack.id]!.sample(own, this.pose)
        this.figure.update(dt, this.pose, 0, 0, 1)
      }
    }
    root.visible = this.strength > 0
    this.ghost.w = this.strength
  }

  leave(): void {
    this.figure.root.removeFromParent()
    this.figure.material.dispose()
  }
}

/** As many echoes as this kind of foe ever has at once. */
export function echoesOf(kind: string, figure: () => Figure, scene: Scene, color: Color): Echo[] {
  const count = Math.max(...FOES[kind]!.attacks.map((a) => a.echo?.length ?? 0))
  return Array.from({ length: count }, () => new Echo(figure(), scene, color))
}
