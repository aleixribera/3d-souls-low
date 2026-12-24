import { Quaternion, Vector3, type AnimationClip, type Object3D } from 'three'

/** The bones every character has, parents first. */
export const BONES = [
  'hips', 'spine1', 'spine2', 'chest', 'neck', 'head', 'shoulderL', 'armL', 'forearmL', 'handL', 'shoulderR', 'armR', 'forearmR', 'handR',
  'thighL', 'shinL', 'footL', 'toeL', 'thighR', 'shinR', 'footR', 'toeR',
] as const
export type Bone = (typeof BONES)[number]
export const PARENT: number[] = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 16, 0, 18, 19, 20]
export const B = Object.fromEntries(BONES.map((b, i) => [b, i])) as Record<Bone, number>

const FPS = 30

/** A library clip, resampled to plain arrays: sampling it is two reads and a blend, with nothing allocated. */
export class Clip {
  readonly length: number
  private readonly frames: number
  /** Per frame and bone: a local rotation. The hips' is already in the figure's own space. */
  private readonly turns: Float32Array
  private readonly hips: Float32Array

  constructor(clip: AnimationClip, root: Object3D) {
    this.length = clip.duration
    this.frames = Math.max(2, Math.round(clip.duration * FPS) + 1)
    this.turns = new Float32Array(this.frames * BONES.length * 4)
    this.hips = new Float32Array(this.frames * 3)
    const base = root.getObjectByName('root')!
    const q = new Quaternion(), v = new Vector3()
    BONES.forEach((bone, b) => {
      const turn = clip.tracks.find((t) => t.name === `${bone}.quaternion`)
      const move = bone === 'hips' ? clip.tracks.find((t) => t.name === 'hips.position') : undefined
      const rest = root.getObjectByName(bone)!
      const at = turn && (turn as unknown as { createInterpolant(): { evaluate(t: number): ArrayLike<number> } }).createInterpolant()
      const to = move && (move as unknown as { createInterpolant(): { evaluate(t: number): ArrayLike<number> } }).createInterpolant()
      for (let f = 0; f < this.frames; f++) {
        const t = (f / (this.frames - 1)) * clip.duration
        if (at) q.fromArray(at.evaluate(t) as unknown as number[])
        else q.copy(rest.quaternion)
        if (b === 0) {
          q.premultiply(base.quaternion)
          if (to) v.fromArray(to.evaluate(t) as unknown as number[])
          else v.copy(rest.position)
          v.applyQuaternion(base.quaternion).toArray(this.hips, f * 3)
        }
        q.toArray(this.turns, (f * BONES.length + b) * 4)
      }
    })
  }

  /** Adds this clip at `time` to a blend: `turns` and `hips` are weighted sums, to be normalised by the caller. */
  add(time: number, weight: number, turns: Float32Array, hips: Float32Array, loop: boolean): void {
    let x = time / this.length
    x = loop ? x - Math.floor(x) : Math.max(0, Math.min(1, x))
    const at = x * (this.frames - 1), f0 = Math.min(this.frames - 2, Math.floor(at)), k = at - f0
    const row = BONES.length * 4, a = this.turns, i0 = f0 * row, i1 = i0 + row
    for (let i = 0; i < row; i += 4) {
      // Neighbouring frames and other clips may hold the same turn with the other sign.
      const s = a[i0 + i]! * a[i1 + i]! + a[i0 + i + 1]! * a[i1 + i + 1]! + a[i0 + i + 2]! * a[i1 + i + 2]! + a[i0 + i + 3]! * a[i1 + i + 3]! < 0 ? -1 : 1
      const x0 = a[i0 + i]! * (1 - k) + a[i1 + i]! * k * s, y0 = a[i0 + i + 1]! * (1 - k) + a[i1 + i + 1]! * k * s
      const z0 = a[i0 + i + 2]! * (1 - k) + a[i1 + i + 2]! * k * s, w0 = a[i0 + i + 3]! * (1 - k) + a[i1 + i + 3]! * k * s
      const w = x0 * turns[i]! + y0 * turns[i + 1]! + z0 * turns[i + 2]! + w0 * turns[i + 3]! < 0 ? -weight : weight
      turns[i]! += x0 * w
      turns[i + 1]! += y0 * w
      turns[i + 2]! += z0 * w
      turns[i + 3]! += w0 * w
    }
    for (let i = 0; i < 3; i++) hips[i]! += (this.hips[f0 * 3 + i]! * (1 - k) + this.hips[f0 * 3 + 3 + i]! * k) * weight
  }
}
