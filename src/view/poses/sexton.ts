import { Track, still, type Key, type Pose } from '../pose.ts'
import type { FoePoses } from './foes.ts'

type Feet = NonNullable<Exclude<Pose['feet'], 'walk'>>
/** One of his hip heights is 1.77 m, so a tip at 3 is 5.3 m away. */
const stance: Pose = { hips: [0, -0.06, 0], lean: [30, -8, 0], head: [-6, 0], hand: [-46, 0.5, 0.92], blade: [-30, -46], off: [38, 0.46, 0.82], feet: 'walk', tip: [-42, 1.0, 0.2] }
const set: Feet = { L: [0.24, 0.32, 14, 0], R: [-0.26, -0.3, -34, 0] }
const over: Feet = { L: [0.26, 0.5, 8, 0], R: [-0.28, -0.36, -40, 0] }
const other: Feet = { L: [0.28, -0.34, 38, 0], R: [-0.24, 0.46, -8, 0] }
const track = (keys: Key[]): Track => new Track([{ t: 0, pose: { ...stance, feet: set } }, ...keys, ])
const home = (t: number): Key => ({ t, pose: { ...stance, turn: 0, feet: set } })

/** The clapper drawn back on one side, ready to come round. `s` 1 comes from his right. */
const drawn = (s: 1 | -1, deep = 1): Pose => ({
  hips: [-0.05 * s, -0.1, -0.06], turn: -32 * s, lean: [18, -66 * s * deep, 0], head: [-4, 14 * s], hand: [-104 * s, 0.62, 1.32], blade: [-146 * s, 10], off: s > 0 ? [-20, 0.5, 1.1] : [96, 0.5, 1.0],
  tip: [-168 * s * deep, 1.9, 0.75], feet: s > 0 ? set : other,
})
const struck = (s: 1 | -1, r = 2.95): Pose => ({
  hips: [0, -0.16, 0.1], turn: 0, lean: [32, 4 * s, 0], head: [-10, 0], hand: [-6 * s, 0.74, 0.98], blade: [0, -6], off: s > 0 ? [100, 0.5, 0.9] : [60, 0.6, 0.9], tip: [0, r, 0.5], feet: s > 0 ? over : other,
})
const through = (s: 1 | -1, r = 2.8): Pose => ({ turn: 26 * s, lean: [26, 52 * s, 0], hand: [66 * s, 0.6, 0.98], blade: [92 * s, -4], tip: [92 * s, r, 0.48] })

const slam = (up: number, down: number, reach: number): Key[] => [
  { t: up, ease: 'out', pose: { hips: [0, 0.04, -0.12], turn: -8, lean: [-16, -16, 0], head: [16, 0], hand: [-22, 0.36, 2.05], blade: [-178, 58], off: 'grip', tip: [-176, 0.8, 2.6], feet: set } },
  { t: down - 0.16, pose: { hips: [0, 0.06, -0.16], lean: [-22, -18, 0], hand: [-20, 0.36, 2.14], blade: [-178, 80], tip: [-178, 0.35, 3.1] } },
  { t: down, ease: 'in', pose: { hips: [0, -0.26, 0.2], turn: 0, lean: [58, 0, 0], head: [-24, 0], hand: [-6, 0.78, 0.66], blade: [0, -18], tip: [0, reach, 0.12], feet: over } },
  { t: down + 0.4, pose: { hips: [0, -0.28, 0.2], lean: [62, 0, 0], tip: [0, reach, 0.12] } },
]

export const SEXTON: FoePoses = {
  stance: still(stance),
  attacks: {
    sweep: track([
      { t: 0.58, ease: 'out', pose: drawn(1) },
      { t: 0.74, pose: { ...drawn(1), tip: [-186, 1.95, 0.8] } },
      { t: 0.9, ease: 'in', pose: struck(1) },
      { t: 1.06, ease: 'out', pose: through(1) },
      home(1.75),
    ]),
    pendulum: track([
      { t: 0.58, ease: 'out', pose: drawn(1) },
      { t: 0.74, pose: { ...drawn(1), tip: [-186, 1.95, 0.8] } },
      { t: 0.9, ease: 'in', pose: struck(1) },
      { t: 1.08, ease: 'out', pose: through(1) },
      { t: 1.36, ease: 'out', pose: { ...drawn(-1), tip: [172, 1.9, 0.9] } },
      { t: 1.55, ease: 'in', pose: struck(-1) },
      { t: 1.72, ease: 'out', pose: through(-1) },
      { t: 1.98, ease: 'out', pose: { ...drawn(1), tip: [-176, 1.95, 1.0] } },
      { t: 2.15, ease: 'in', pose: struck(1, 3.1) },
      { t: 2.32, ease: 'out', pose: through(1, 3) },
      home(3.2),
    ]),
    slam: track([...slam(0.6, 1.2, 1.92), home(2.3)]),
    cast: track([
      // Three turns over his head, each quicker, and it flies.
      { t: 0.3, ease: 'in', pose: { hips: [0, -0.04, 0], lean: [6, -20, 0], head: [-4, 0], hand: [-30, 0.4, 1.95], blade: [-150, 30], off: [40, 0.7, 1.3], tip: [-150, 1.5, 2.2], feet: set } },
      { t: 0.55, ease: 'line', pose: { hand: [-20, 0.42, 1.98], blade: [-420, 24], tip: [-420, 1.6, 2.25] } },
      { t: 0.8, ease: 'line', pose: { hips: [0, 0, -0.1], lean: [-10, -34, 0], hand: [-60, 0.44, 1.9], blade: [-530, 20], tip: [-530, 1.7, 2.0] } },
      { t: 0.87, ease: 'line', pose: { hand: [-40, 0.5, 1.8], blade: [-540, 30], tip: [-542, 1.6, 1.9] } },
      { t: 1.0, ease: 'in', pose: { hips: [0, -0.14, 0.2], lean: [38, 22, 0], hand: [0, 0.8, 1.2], blade: [-720, -4], tip: [-720, 4.2, 0.75], feet: over } },
      { t: 1.16, ease: 'out', pose: { lean: [42, 26, 0], tip: [-720, 7.2, 0.35] } },
      { t: 1.5, pose: { hips: [0, -0.2, 0.05], lean: [30, 0, 0], hand: [0, 0.74, 1.0], tip: [-720, 7.2, 0.2], off: 'grip' } },
      { t: 1.75, ease: 'in', pose: { hips: [0, -0.12, -0.16], lean: [-12, -40, 0], hand: [-70, 0.5, 1.2], blade: [-714, 4], tip: [-720, 6.4, 0.5], feet: set } },
      { t: 1.95, ease: 'line', pose: { lean: [-16, -56, 0], hand: [-96, 0.56, 1.3], blade: [-730, 10], tip: [-722, 1.4, 0.7] } },
      { t: 2.6, pose: { ...stance, turn: 0, blade: [-750, -46], tip: [-762, 1.0, 0.2], feet: set } },
    ]),
    charge: track([
      { t: 0.55, ease: 'out', pose: { hips: [0, -0.24, -0.2], lean: [54, 0, 0], head: [-30, 0], hand: [-64, 0.6, 1.24], blade: [-168, -20], off: [64, 0.6, 1.24], tip: [-172, 1.5, 0.2], feet: set } },
      { t: 0.92, pose: { hips: [0, -0.3, -0.28], lean: [62, 0, 0], tip: [-174, 1.6, 0.2] } },
      { t: 1.0, ease: 'in', pose: { hips: [0, -0.2, 0.1], lean: [66, 0, 0], head: [-34, 0], feet: 'walk', tip: [-178, 1.9, 0.3] } },
      { t: 1.6, pose: { lean: [64, 0, 0] } },
      { t: 1.78, ease: 'out', pose: { hips: [0, -0.16, 0], lean: [8, 10, 6], head: [0, 0], feet: over, tip: [-150, 1.4, 0.2] } },
      home(2.3),
    ]),
    shove: track([
      { t: 0.36, ease: 'out', pose: { hips: [0.04, -0.12, -0.12], turn: 24, lean: [26, 48, 0], head: [-4, -10], off: [92, 0.42, 1.2], feet: set } },
      { t: 0.44, pose: { lean: [26, 52, 0] } },
      { t: 0.52, ease: 'in', pose: { hips: [0, -0.14, 0.2], turn: -16, lean: [36, -40, 0], off: [2, 0.88, 1.14], feet: over } },
      { t: 0.7, pose: { off: [-8, 0.84, 1.12] } },
      home(1.15),
    ]),
    toll: track([
      ...slam(0.6, 1.2, 0.72).slice(0, 3),
      { t: 1.3, pose: { hips: [0, -0.28, 0.2], lean: [60, 0, 0] } },
      { t: 1.62, ease: 'out', pose: { hips: [0, 0.05, -0.1], lean: [-16, 10, 0], hand: [-10, 0.36, 2.1], blade: [-178, 74], tip: [-180, 0.5, 2.9], feet: set } },
      { t: 1.8, pose: { hips: [0, 0.07, -0.14], lean: [-20, 10, 0], tip: [-180, 0.35, 3.1] } },
      { t: 1.95, ease: 'in', pose: { hips: [0, -0.3, 0.2], lean: [64, 0, 0], hand: [-6, 0.78, 0.62], blade: [0, -18], tip: [0, 0.72, 0.12], feet: over } },
      { t: 2.45, pose: { hips: [0, -0.32, 0.2] } },
      home(3.1),
    ]),
    peal: track([
      { t: 0.55, ease: 'out', pose: drawn(1) },
      { t: 0.7, pose: { ...drawn(1), tip: [-186, 1.95, 0.8] } },
      { t: 0.85, ease: 'in', pose: struck(1) },
      { t: 1.0, ease: 'out', pose: through(1) },
      { t: 1.18, ease: 'out', pose: { ...drawn(-1), tip: [160, 1.9, 0.9] } },
      { t: 1.35, ease: 'in', pose: struck(-1) },
      { t: 1.47, ease: 'out', pose: through(-1) },
      { t: 1.61, ease: 'out', pose: { ...drawn(1, 0.9), tip: [-150, 1.9, 0.9] } },
      { t: 1.75, ease: 'in', pose: struck(1) },
      { t: 1.86, ease: 'out', pose: through(1) },
      { t: 1.98, ease: 'out', pose: { ...drawn(-1, 0.85), tip: [140, 1.9, 0.9] } },
      { t: 2.1, ease: 'in', pose: struck(-1) },
      { t: 2.24, ease: 'out', pose: through(-1) },
      ...slam(2.56, 2.95, 1.82),
      home(4.1),
    ]),
  },
  recoil: track([
    { t: 0.16, ease: 'out', pose: { hips: [0, -0.02, -0.24], turn: -20, lean: [-24, -48, 10], head: [-30, 10], hand: [-112, 0.72, 1.7], blade: [-140, 30], off: [84, 0.7, 1.3], tip: [-150, 2.1, 1.5], feet: other } },
    { t: 0.6, pose: { hips: [0, -0.2, -0.14], turn: -6, lean: [34, -20, -8], head: [20, -10], hand: [-70, 0.56, 0.8], blade: [-60, -50], off: [50, 0.5, 0.6], tip: [-96, 1.3, 0.16], feet: set } },
    { t: 1.05, pose: { hips: [0, -0.18, -0.1], lean: [38, -10, 0], head: [10, 0] } },
    home(1.35),
  ]),
  // Down on one knee, the yoke dragging him forward.
  broken: track([
    { t: 0.18, ease: 'out', pose: { hips: [0, 0, -0.22], lean: [-28, 14, 0], head: [-34, 0], hand: [-110, 0.7, 1.6], blade: [-120, 30], off: [96, 0.7, 1.5], tip: [-140, 1.9, 1.2] } },
    { t: 0.75, ease: 'in', pose: { hips: [0, -0.5, 0.02], lean: [58, 0, 4], head: [22, 0], hand: [-34, 0.62, 0.2], blade: [-60, -10], off: [36, 0.62, 0.12], tip: [-70, 1.5, 0.18], feet: { L: [0.24, 0.3, 14, 0], R: [-0.24, -0.5, -10, 0.03] } } },
    { t: 1.6, pose: { hips: [0, -0.47, 0.02], lean: [54, 0, 2] } },
    { t: 2.6, pose: { hips: [0, -0.51, 0.02], lean: [60, 0, -2] } },
    { t: 3.5, pose: { hips: [0, -0.46, 0.02], lean: [52, 0, 0] } },
    home(4),
  ]),
}
