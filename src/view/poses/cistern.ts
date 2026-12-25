import { still, type Key, type Pose } from '../pose.ts'
import type { FoePoses } from './foes.ts'
import { cut, fell, moves, type Feet, type Swinger } from './kit.ts'

/** The Canon: upright, slow, the crozier like a mast; one of his hip heights is 2 m. */
const robed: Pose = { hips: [0, 0, 0], turn: 0, lean: [8, -10, 0], head: [10, 0], hand: [-48, 0.62, 1.2], blade: [-20, 74], off: [36, 0.62, 1.05], feet: 'walk' }
const wide: Feet = { L: [0.24, 0.3, 14, 0], R: [-0.26, -0.3, -34, 0] }, over: Feet = { L: [0.26, 0.5, 8, 0], R: [-0.28, -0.36, -40, 0] }, other: Feet = { L: [0.28, -0.34, 38, 0], R: [-0.24, 0.46, -8, 0] }
const canon: Swinger = { lean: 26, reach: 0.86, high: 1.0, set: wide, step: over, other }
const C = moves(robed, wide)
/** Folded up small under the water, the crozier drawn down along him. */
const sunk: Pose = { hips: [0, -0.3, 0], turn: -16, lean: [40, -30, 0], head: [24, 0], hand: [-70, 0.5, 0.5], blade: [-160, -50], off: [30, 0.4, 0.7], feet: wide }
/** Breaking the surface with everything he has, crook first. */
const risen = (hit: number): Key[] => [
  { t: hit - 0.24, pose: sunk },
  { t: hit, ease: 'in', pose: { hips: [0, 0.02, 0.16], turn: 8, lean: [4, 14, 0], head: [-20, 0], hand: [-4, 0.9, 1.3], blade: [2, 26], off: [70, 0.7, 1.5], feet: over } },
  { t: hit + 0.2, ease: 'out', pose: { hips: [0, 0.06, 0.08], turn: 14, lean: [-20, 22, 0], head: [-28, 0], hand: [14, 0.62, 2.1], blade: [20, 96], off: [92, 0.86, 1.7] } },
]

export const CANON: FoePoses = {
  stance: still(robed),
  attacks: {
    crook: C.track([...cut(canon, 1, 0.75, 1.15), C.home(2.05)]),
    litany: C.track([
      ...cut(canon, 1, 0.75, 1.15), ...cut(canon, -1, 1.44, 1.7).filter((k) => k.t !== 1.6),
      { t: 2.1, ease: 'out', pose: { hips: [-0.05, -0.06, -0.14], turn: -36, lean: [2, -78, 0], head: [0, 20], hand: [-112, 0.7, 1.46], blade: [-168, 30], off: 'grip', feet: wide } },
      { t: 2.6, pose: { hips: [-0.06, -0.02, -0.2], lean: [-6, -86, 0], hand: [-122, 0.7, 1.6], blade: [-178, 40] } },
      ...cut(canon, 1, 2.62, 2.75).slice(2), C.home(3.6),
    ]),
    amen: C.track([...fell(canon, 0.85, 1.4), C.home(2.35)]),
    rise: C.track([{ t: 0.4, pose: sunk }, ...risen(1.8), { t: 2.35, pose: { hips: [0, -0.02, 0], lean: [-6, 10, 0] } }, C.home(2.75)]),
    gather: C.track([
      { t: 0.8, ease: 'out', pose: { hips: [0, -0.1, -0.2], turn: -34, lean: [4, -60, 0], head: [-6, 36], hand: [-118, 0.66, 1.3], blade: [-4, 4], off: [20, 0.8, 1.2], feet: wide } },
      { t: 1.1, pose: { hips: [0, -0.12, -0.26], hand: [-126, 0.7, 1.3] } },
      { t: 1.2, ease: 'in', pose: { hips: [0, -0.2, 0.3], turn: 14, lean: [48, 34, 0], head: [-26, 0], hand: [-2, 1.1, 0.9], blade: [0, -10], feet: over } },
      { t: 1.4, pose: { hand: [-2, 1.08, 0.8] } },
      { t: 1.7, ease: 'out', pose: { hips: [0, -0.06, -0.16], turn: -24, lean: [-10, -50, 0], hand: [-84, 0.6, 1.1], blade: [-30, -6], feet: wide } },
      ...cut(canon, 1, 1.86, 2.1), C.home(2.95),
    ]),
    tide: C.track([
      { t: 0.85, ease: 'out', pose: { hips: [0, 0.08, -0.06], lean: [-22, 0, 0], head: [-20, 0], hand: [-30, 0.5, 2.0], blade: [-10, 88], off: [30, 0.5, 2.0], feet: wide } },
      { t: 1.18, pose: { hips: [0, 0.12, -0.08], lean: [-28, 0, 0], hand: [-30, 0.5, 2.2], off: [30, 0.5, 2.2] } },
      { t: 1.35, ease: 'in', pose: { hips: [0, -0.34, 0.04], lean: [36, 0, 0], head: [10, 0], hand: [-26, 0.72, 0.8], blade: [-26, 60], off: [26, 0.72, 0.5] } },
      { t: 1.9, pose: { hips: [0, -0.36, 0.04], lean: [40, 0, 0] } }, C.home(2.6),
    ]),
    vespers: C.track([
      { t: 0.4, pose: sunk }, ...risen(1.5), { t: 2.05, pose: { lean: [-10, 16, 0] } }, { t: 2.4, pose: sunk },
      ...risen(3.1), { t: 3.6, pose: { lean: [-10, 16, 0] } }, { t: 3.9, pose: sunk }, ...risen(4.5), C.home(5.5),
    ]),
    dirge: C.track([
      ...cut(canon, 1, 0.75, 1.15).slice(0, 3), { t: 1.24, ease: 'out', pose: { turn: 26, lean: [20, 56, 0], hand: [70, 0.72, 1.0], blade: [116, 0] } },
      { t: 1.38, pose: { hips: [0.04, -0.1, -0.06], turn: 30, lean: [16, 72, 0], hand: [106, 0.66, 1.26], blade: [156, 16], feet: other } },
      cut(canon, -1, 1.38, 1.5)[2]!, { t: 1.66, ease: 'out', pose: { turn: -26, lean: [20, -56, 0], hand: [-70, 0.72, 1.0], blade: [-116, 0] } },
      ...cut(canon, 1, 1.86, 2.1), ...fell(canon, 2.6, 3.1), C.home(3.95),
    ]),
  },
  recoil: C.track([
    { t: 0.16, ease: 'out', pose: { hips: [0, 0.04, -0.2], turn: -16, lean: [-32, -36, 10], head: [-30, 10], hand: [-112, 0.8, 1.7], blade: [-130, 40], off: [86, 0.8, 1.6], feet: other } },
    { t: 0.6, ease: 'in', pose: { hips: [0, -0.4, 0], turn: 0, lean: [46, -10, -6], head: [16, -10], hand: [-56, 0.74, 0.5], blade: [-40, 10], off: [44, 0.7, 0.4], feet: wide } },
    { t: 1.4, pose: { hips: [0, -0.42, 0], lean: [52, -6, 4] } },
    { t: 3, pose: { hips: [0, -0.36, 0], lean: [44, 0, 0] } },
  ]),
  broken: C.track([
    { t: 0.18, ease: 'out', pose: { hips: [0, 0.04, -0.22], lean: [-34, 14, 0], head: [-34, 0], hand: [-110, 0.8, 1.7], blade: [-120, 40], off: [96, 0.8, 1.7] } },
    { t: 0.75, ease: 'in', pose: { hips: [0, -0.62, 0.04], lean: [58, 0, 6], head: [30, 0], hand: [-44, 0.8, 0.34], blade: [-50, 4], off: [38, 0.78, 0.2], feet: { L: [0.24, 0.3, 14, 0], R: [-0.24, -0.5, -10, 0.03] } } },
    { t: 2.0, pose: { hips: [0, -0.58, 0.04], lean: [54, 0, 2] } },
    { t: 3.8, pose: { hips: [0, -0.6, 0.04], lean: [60, 0, -2] } }, C.home(4.4),
  ]),
}

/** The Eeler: low, head cocked, the gaff held short. */
const crouched: Pose = { hips: [0, -0.12, 0], turn: 0, lean: [28, -24, 0], head: [-8, 14], hand: [-56, 0.42, 0.9], blade: [16, 6], off: 'grip', feet: 'walk' }
const low: Feet = { L: [0.18, 0.34, 12, 0], R: [-0.2, -0.34, -40, 0] }, lunge: Feet = { L: [0.18, 0.54, 6, 0], R: [-0.2, -0.42, -44, 0] }, swap: Feet = { L: [0.2, -0.3, 40, 0], R: [-0.18, 0.4, -6, 0] }
const eeler: Swinger = { lean: 20, reach: 0.62, high: 1.02, set: low, step: lunge, other: swap }
const E = moves(crouched, low)

export const EELER: FoePoses = {
  stance: still(crouched),
  attacks: {
    lurk: E.track([
      { t: 0.35, ease: 'in', pose: { hips: [0, -0.5, 0], lean: [52, 0, 0], head: [20, 0], hand: [-50, 0.4, 0.5], blade: [-10, -40], off: 'grip' } },
      { t: 1.22, pose: { hips: [0, -0.4, -0.05], lean: [44, -30, 0], hand: [-70, 0.4, 0.5], blade: [-20, -30] } },
      { t: 1.4, ease: 'in', pose: { hips: [0, 0.02, 0.2], turn: 6, lean: [2, 14, 0], head: [-16, 0], hand: [-4, 0.68, 1.3], blade: [2, 34], feet: lunge } },
      { t: 1.6, ease: 'out', pose: { hips: [0, 0.06, 0.1], lean: [-16, 20, 0], hand: [10, 0.5, 1.9], blade: [10, 80] } }, E.home(2.6),
    ]),
    gaff: E.track([...cut(eeler, 1, 0.45, 0.7), E.home(1.6)]),
    barb: E.track([
      ...cut(eeler, 1, 0.42, 0.65),
      { t: 1.05, ease: 'out', pose: { hips: [0, -0.24, -0.2], turn: -40, lean: [20, -60, 0], head: [-10, 40], hand: [-122, 0.5, 1.1], blade: [2, 2], feet: low } },
      { t: 1.34, pose: { hips: [0, -0.28, -0.24], hand: [-128, 0.54, 1.08] } },
      { t: 1.45, ease: 'in', pose: { hips: [0, -0.24, 0.32], turn: 8, lean: [36, 26, 0], head: [-14, 0], hand: [-6, 0.76, 1.1], blade: [0, -2], feet: lunge } },
      { t: 1.7, pose: { hand: [-6, 0.72, 1.06] } }, E.home(2.5),
    ]),
  },
  recoil: E.track([
    { t: 0.12, ease: 'out', pose: { hips: [0, 0, -0.2], turn: -20, lean: [-30, -40, 8], head: [-24, 0], hand: [-108, 0.62, 1.7], blade: [-60, 66], off: [80, 0.6, 1.3] } },
    { t: 0.6, pose: { hips: [0, -0.3, -0.1], turn: 0, lean: [30, -14, 0], head: [22, 0], hand: [-70, 0.46, 0.7], blade: [-30, -16], off: [50, 0.4, 0.6] } },
    { t: 1.5, pose: { hips: [0, -0.26, -0.1], lean: [26, -14, 0] } },
  ]),
  broken: E.track([
    { t: 0.14, ease: 'out', pose: { hips: [0, 0, -0.18], lean: [-34, 20, 0], head: [-30, 0], hand: [-100, 0.6, 1.4], blade: [-80, 40], off: [90, 0.6, 1.4] } },
    { t: 0.55, ease: 'in', pose: { hips: [0, -0.52, 0], lean: [40, 0, 0], head: [34, 0], hand: [-50, 0.4, 0.5], blade: [-30, -8], off: [44, 0.4, 0.4], feet: { L: [0.16, 0.24, 10, 0], R: [-0.16, -0.5, -10, 0.02] } } },
    { t: 2.6, pose: { hips: [0, -0.54, 0], lean: [46, 0, 0] } }, E.home(3),
  ]),
}

/** The Fontbearer: the stone always a little too heavy, so every blow comes late. */
const burdened: Pose = { hips: [0, -0.04, 0], turn: 0, lean: [20, -14, 0], head: [-4, 0], hand: [-60, 0.56, 1.0], blade: [-150, 36], off: 'grip', feet: 'walk' }
const planted: Feet = { L: [0.28, 0.34, 14, 0], R: [-0.3, -0.3, -36, 0] }, stride: Feet = { L: [0.28, 0.54, 8, 0], R: [-0.3, -0.36, -40, 0] }, turned: Feet = { L: [0.3, -0.3, 38, 0], R: [-0.26, 0.42, -8, 0] }
const bearer: Swinger = { lean: 24, reach: 0.74, high: 0.98, set: planted, step: stride, other: turned }
const F = moves(burdened, planted)

export const FONTBEARER: FoePoses = {
  stance: still(burdened),
  attacks: {
    baptise: F.track([...fell(bearer, 0.8, 1.45), F.home(2.6)]),
    pour: F.track([...cut(bearer, 1, 0.58, 0.85), { t: 1.3, ease: 'out', pose: { hips: [0.05, -0.08, -0.1], turn: 34, lean: [12, 74, 0], head: [0, -16], hand: [106, 0.6, 1.26], blade: [158, 18], feet: turned } }, ...cut(bearer, -1, 1.4, 1.65).slice(1), F.home(2.6)]),
    drag: F.track([
      { t: 0.7, ease: 'out', pose: { hips: [0, -0.16, -0.2], turn: -30, lean: [38, -50, 0], head: [-10, 20], hand: [-130, 0.64, 0.7], blade: [-172, -20], off: 'grip', feet: planted } },
      { t: 0.95, pose: { hips: [0, -0.2, -0.26], hand: [-138, 0.66, 0.66] } },
      { t: 1.05, ease: 'in', pose: { hips: [0, -0.26, 0.24], turn: 6, lean: [54, 10, 0], hand: [-6, 0.8, 0.6], blade: [0, -16], feet: stride } },
      { t: 1.3, ease: 'out', pose: { lean: [30, 30, 0], hand: [20, 0.8, 1.2], blade: [10, 30] } }, F.home(2.3),
    ]),
  },
  recoil: F.track([
    { t: 0.14, ease: 'out', pose: { hips: [0, 0, -0.2], lean: [-28, 24, 8], head: [-20, 0], hand: [-90, 0.7, 1.5], blade: [-120, 50], off: [80, 0.7, 1.2] } },
    { t: 0.7, pose: { hips: [0, -0.16, -0.1], lean: [30, 6, -6], head: [22, 0], hand: [-60, 0.56, 0.7], blade: [-40, -20], off: [40, 0.5, 0.7] } }, F.home(1.6),
  ]),
  broken: F.track([
    { t: 0.16, ease: 'out', pose: { hips: [0, 0, -0.18], lean: [-30, 0, 0], head: [-24, 0], hand: [-90, 0.6, 1.4], blade: [-80, 50], off: [90, 0.6, 1.3] } },
    { t: 0.65, ease: 'in', pose: { hips: [0, -0.42, 0], lean: [46, 0, 0], head: [30, 0], hand: [-46, 0.6, 0.44], blade: [-20, -4], off: [44, 0.5, 0.36] } },
    { t: 3.0, pose: { hips: [0, -0.44, 0], lean: [50, 0, 0] } }, F.home(3.4),
  ]),
}
