import { Track, type Key, type Pose } from '../pose.ts'

export type Feet = NonNullable<Exclude<Pose['feet'], 'walk'>>

/** The keys of a foe's moves, all starting from its stance with its feet set. */
export function moves(stance: Pose, feet: Feet): { track: (keys: Key[]) => Track; home: (t: number) => Key } {
  return {
    track: (keys) => new Track([{ t: 0, pose: { ...stance, feet } }, ...keys]),
    home: (t) => ({ t, pose: { hips: [0, 0, 0], turn: 0, ...stance, feet } }),
  }
}

/** How a two-handed pole is swung by one body: how far it leans, how far out its hands go, where its feet stand. */
export interface Swinger { lean: number; reach: number; high: number; set: Feet; step: Feet; other: Feet }

/** One sideways cut: drawn back from `from`, held, through the target at `hit`, and on. `s` 1 comes from its right. */
export function cut(b: Swinger, s: 1 | -1, from: number, hit: number): Key[] {
  const feet = s > 0 ? b.set : b.other
  return [
    { t: from, ease: 'out', pose: { hips: [-0.04 * s, -0.1, -0.06], turn: -30 * s, lean: [b.lean * 0.6, -70 * s, 0], head: [0, 14 * s], hand: [-104 * s, b.reach * 0.78, b.high + 0.26], blade: [-152 * s, 16], off: 'grip', feet } },
    { t: hit - 0.1, pose: { lean: [b.lean * 0.6, -78 * s, 0], hand: [-112 * s, b.reach * 0.78, b.high + 0.3], blade: [-164 * s, 20] } },
    { t: hit, ease: 'in', pose: { hips: [0, -0.16, 0.12], turn: 4 * s, lean: [b.lean + 6, 6 * s, 0], head: [-8, 0], hand: [-6 * s, b.reach, b.high], blade: [2 * s, -6], feet: s > 0 ? b.step : b.other } },
    { t: hit + 0.14, ease: 'out', pose: { turn: 26 * s, lean: [b.lean, 60 * s, 0], hand: [68 * s, b.reach * 0.86, b.high - 0.04], blade: [112 * s, -6] } },
  ]
}

/** One blow from overhead: up at `up`, held, and down at `hit`. */
export function fell(b: Swinger, up: number, hit: number): Key[] {
  return [
    { t: up, ease: 'out', pose: { hips: [0, 0.03, -0.12], turn: -8, lean: [-18, -20, 0], head: [12, 6], hand: [-24, b.reach * 0.6, 2.04], blade: [-174, 46], off: 'grip', feet: b.set } },
    { t: hit - 0.16, pose: { hips: [0, 0.05, -0.16], lean: [-25, -24, 0], hand: [-24, b.reach * 0.62, 2.12], blade: [-177, 30] } },
    { t: hit, ease: 'in', pose: { hips: [0, -0.24, 0.2], turn: 0, lean: [50, 0, 0], head: [-18, 0], hand: [-6, b.reach * 1.02, 0.76], blade: [0, -24], feet: b.step } },
    { t: hit + 0.4, pose: { hips: [0, -0.26, 0.2], lean: [54, 0, 0], hand: [-6, b.reach, 0.72] } },
  ]
}
