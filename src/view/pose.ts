import { lerp } from '../sim/math.ts'

/**
 * A pose, in words an animator would use. Places are [angle, distance, height] round the body: angle in degrees, 0 is
 * ahead, + is to the character's left; distance and height in hip heights, so one pose fits a man and a giant. Because
 * hands travel through angles, a cut is an arc and never passes through the chest.
 */
export interface Pose {
  /** Hips moved [left, up, ahead]. */
  hips?: [number, number, number]
  /** Hips turned (degrees, + left). */
  turn?: number
  /** Chest [bent forward, turned left, tipped left], degrees. */
  lean?: [number, number, number]
  /** Head [down, left], degrees, on top of looking ahead. */
  head?: [number, number]
  /** The weapon hand. */
  hand?: [number, number, number]
  /** Where the weapon points: [angle, up], degrees. */
  blade?: [number, number]
  /** The other hand: on the grip, somewhere, or left to the walk. */
  off?: 'grip' | 'loose' | [number, number, number]
  /** Feet as [left, ahead, turned, lifted]. Leaving them out keeps the walk's legs. */
  feet?: { L: [number, number, number, number]; R: [number, number, number, number] } | 'walk'
  /** Where a weapon on a chain is. */
  tip?: [number, number, number]
}

type Ease = 'smooth' | 'in' | 'out' | 'line'
/** `from` is a whole pose to start this key from, instead of the key before it. */
export interface Key { t: number; pose: Pose; ease?: Ease; from?: PoseData }

export const P = {
  hips: 0, turn: 3, lean: 4, head: 7, hand: 9, blade: 12, grip: 14, free: 15, off: 16, plant: 19, footL: 20, footR: 24, tip: 28, size: 31,
}
export type PoseData = Float32Array

export const STANCE = { L: [0.13, 0.26, 12, 0], R: [-0.15, -0.2, -28, 0] } as { L: [number, number, number, number]; R: [number, number, number, number] }

const START: Pose = { hips: [0, 0, 0], turn: 0, lean: [0, 0, 0], head: [0, 0], hand: [-40, 0.4, 0.9], blade: [-10, 0], off: 'loose', feet: 'walk', tip: [-30, 1, 0.3] }

function write(out: PoseData, p: Pose): void {
  if (p.hips) out.set(p.hips, P.hips)
  if (p.turn !== undefined) out[P.turn] = p.turn
  if (p.lean) out.set(p.lean, P.lean)
  if (p.head) out.set(p.head, P.head)
  if (p.hand) out.set(p.hand, P.hand)
  if (p.blade) out.set(p.blade, P.blade)
  if (p.off) {
    out[P.grip] = p.off === 'grip' ? 1 : 0
    out[P.free] = Array.isArray(p.off) ? 1 : 0
    if (Array.isArray(p.off)) out.set(p.off, P.off)
  }
  if (p.feet) {
    out[P.plant] = p.feet === 'walk' ? 0 : 1
    const f = p.feet === 'walk' ? STANCE : p.feet
    out.set(f.L, P.footL)
    out.set(f.R, P.footR)
  }
  if (p.tip) out.set(p.tip, P.tip)
}

export const still = (pose: Pose): PoseData => {
  const out = new Float32Array(P.size)
  write(out, START)
  write(out, pose)
  return out
}

/** A run of keys. What a key leaves out stays as the key before it. */
export class Track {
  private readonly keys: { t: number; ease: Ease; data: PoseData }[] = []

  constructor(keys: Key[]) {
    let last = still({})
    for (const k of keys) {
      const data = (k.from ?? last).slice()
      write(data, k.pose)
      this.keys.push({ t: k.t, ease: k.ease ?? 'smooth', data })
      last = data
    }
  }

  /** When its keys are: a test holds them against the rules' own times. */
  get times(): number[] { return this.keys.map((k) => k.t) }

  sample(t: number, out: PoseData): void {
    const keys = this.keys
    let i = 1
    while (i < keys.length && keys[i]!.t < t) i++
    if (i >= keys.length) { out.set(keys[keys.length - 1]!.data); return }
    const a = keys[i - 1]!, b = keys[i]!
    const k = Math.max(0, (t - a.t) / (b.t - a.t))
    const e = b.ease === 'line' ? k : b.ease === 'in' ? k * k * k : b.ease === 'out' ? 1 - (1 - k) ** 3 : k * k * (3 - 2 * k)
    for (let j = 0; j < P.size; j++) out[j] = lerp(a.data[j]!, b.data[j]!, e)
  }
}
