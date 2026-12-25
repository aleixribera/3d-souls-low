import { still, type Pose } from '../pose.ts'
import type { FoePoses } from './foes.ts'
import { cut, fell, moves, type Feet, type Swinger } from './kit.ts'

/** Maudlin: a bell cannot bend, so the whole of it swings. One of her hip heights is 2 m. */
const hung: Pose = { hips: [0, 0, 0], turn: 0, lean: [6, -10, 0], head: [0, 0], hand: [-58, 0.78, 0.86], blade: [-28, 48], off: [58, 0.86, 0.72], feet: 'walk' }
const wide: Feet = { L: [0.3, 0.26, 18, 0], R: [-0.32, -0.26, -34, 0] }, over: Feet = { L: [0.3, 0.48, 10, 0], R: [-0.32, -0.34, -40, 0] }, other: Feet = { L: [0.34, -0.3, 38, 0], R: [-0.28, 0.44, -10, 0] }
const maudlin: Swinger = { lean: 14, reach: 1.0, high: 0.8, set: wide, step: over, other }
const M = moves(hung, wide)
/** Down on the anvil's face: the bell tips no further than it can right itself. */
const drop = (up: number, hit: number) => fell(maudlin, up, hit).map((k) => ({ ...k, pose: { ...k.pose, lean: k.t < hit ? [-16, -18, 0] as [number, number, number] : [30, 0, 0] as [number, number, number] } }))
const toll = (from: number, hit: number, roll: number): ReturnType<typeof cut> => [
  { t: from, ease: 'out', pose: { hips: [0, 0.06, -0.12], turn: -6, lean: [-24, 0, roll], hand: [-70, 0.9, 1.7], blade: [-80, 60], off: [70, 0.9, 1.7], feet: wide } },
  { t: hit - 0.15, pose: { lean: [-28, 0, roll * 1.3], hand: [-70, 0.9, 1.8], off: [70, 0.9, 1.8] } },
  { t: hit, ease: 'in', pose: { hips: [0, -0.16, 0.12], lean: [26, 0, -roll], hand: [-50, 0.9, 0.7], blade: [-50, 6], off: [50, 0.9, 0.6] } },
  { t: hit + 0.3, ease: 'out', pose: { lean: [-6, 0, roll * 0.6] } },
]

export const MAUDLIN: FoePoses = {
  stance: still(hung),
  attacks: {
    strike: M.track([...cut(maudlin, 1, 0.6, 0.95), M.home(1.85)]),
    hammer: M.track([...drop(0.7, 1.2), M.home(2.15)]),
    anvil: M.track([...drop(0.65, 1.05).slice(0, 3), ...drop(1.4, 1.7).slice(0, 3), ...drop(2.0, 2.35), M.home(3.15)]),
    forge: M.track([...cut(maudlin, 1, 0.55, 0.9), ...cut(maudlin, -1, 1.15, 1.35).slice(1), ...drop(1.8, 2.25), M.home(3.05)]),
    furrow: M.track([
      { t: 0.7, ease: 'out', pose: { hips: [-0.04, -0.12, -0.14], turn: -34, lean: [12, -72, 0], hand: [-120, 0.9, 0.6], blade: [-168, -14], off: 'grip', feet: wide } },
      { t: 1.0, pose: { hips: [-0.04, -0.16, -0.18], hand: [-126, 0.92, 0.6] } },
      { t: 1.15, ease: 'in', pose: { hips: [0, -0.18, 0.18], turn: 4, lean: [20, 10, 0], hand: [-8, 1.0, 0.56], blade: [0, -10], feet: over } },
      { t: 1.4, ease: 'out', pose: { hips: [0, 0, 0.14], lean: [-8, 30, 0], hand: [18, 0.9, 1.6], blade: [14, 56] } }, M.home(2.1),
    ]),
    topple: M.track([
      { t: 0.65, ease: 'out', pose: { hips: [0, -0.2, -0.2], turn: 14, lean: [-14, 26, 0], hand: [-96, 0.8, 0.7], blade: [-150, 0], off: [84, 0.8, 0.8], feet: wide } },
      { t: 0.95, pose: { hips: [0, -0.24, -0.26], lean: [-18, 30, 0] } },
      { t: 1.03, ease: 'in', pose: { hips: [0, -0.16, 0.2], turn: 0, lean: [44, 0, 0], hand: [-110, 0.9, 0.9], blade: [-160, 14], off: [110, 0.9, 0.9], feet: 'walk' } },
      { t: 1.68, pose: { lean: [48, 0, 0] } },
      { t: 1.9, ease: 'out', pose: { hips: [0, -0.1, -0.04], lean: [-14, 0, 0], feet: wide } }, M.home(2.55),
    ]),
    knell: M.track([...toll(0.6, 0.95, 16), M.home(2.1)]),
    pour: M.track([...toll(0.7, 1.1, 14).slice(0, 3), ...toll(1.4, 1.8, -14).slice(0, 3), ...drop(2.4, 2.95), M.home(3.75)]),
    carillon: M.track([
      ...cut(maudlin, 1, 0.55, 0.85), ...cut(maudlin, -1, 1, 1.15).slice(1), ...cut(maudlin, 1, 1.42, 1.6), ...cut(maudlin, -1, 1.7, 1.9).slice(1),
      ...drop(2.45, 3.0), M.home(3.85),
    ]),
  },
  recoil: M.track([
    { t: 0.16, ease: 'out', pose: { hips: [0, 0.03, -0.24], turn: -8, lean: [-34, -10, 10], hand: [-104, 1.0, 1.5], blade: [-130, 30], off: [104, 1.0, 1.5], feet: other } },
    { t: 0.7, pose: { hips: [0, -0.1, -0.16], turn: 0, lean: [-20, 0, -8], hand: [-96, 1.0, 0.8], blade: [-110, -14], off: [96, 1.0, 0.9] } },
    { t: 1.4, pose: { hips: [0, -0.12, -0.16], lean: [-24, 0, 7] } },
    { t: 2.2, pose: { hips: [0, -0.1, -0.16], lean: [-20, 0, -4] } }, M.home(2.5),
  ]),
  broken: M.track([
    { t: 0.18, ease: 'out', pose: { hips: [0, 0.04, -0.24], lean: [-38, 0, 8], hand: [-104, 1.0, 1.6], blade: [-120, 40], off: [104, 1.0, 1.6] } },
    { t: 0.8, ease: 'in', pose: { hips: [0, -0.4, -0.06], lean: [10, 0, -6], hand: [-74, 0.95, 0.3], blade: [-80, -4], off: [74, 0.95, 0.24], feet: { L: [0.3, 0.26, 16, 0], R: [-0.3, -0.42, -12, 0.03] } } },
    { t: 2.0, pose: { hips: [0, -0.42, -0.06], lean: [14, 0, 4] } },
    { t: 4.0, pose: { hips: [0, -0.4, -0.06], lean: [10, 0, -3] } }, M.home(4.6),
  ]),
}

/** The Slagman: all weight and no neck; he leads with the shoulder that set thickest. */
const loaded: Pose = { hips: [0, -0.04, 0], turn: 0, lean: [16, 14, 0], head: [6, 0], hand: [-62, 0.6, 0.8], blade: [-34, 40], off: 'grip', feet: 'walk' }
const planted: Feet = { L: [0.26, 0.34, 14, 0], R: [-0.28, -0.3, -36, 0] }, stride: Feet = { L: [0.26, 0.54, 8, 0], R: [-0.28, -0.36, -40, 0] }, turned: Feet = { L: [0.28, -0.3, 38, 0], R: [-0.24, 0.42, -8, 0] }
const slagman: Swinger = { lean: 20, reach: 0.78, high: 0.9, set: planted, step: stride, other: turned }
const S = moves(loaded, planted)

export const SLAGMAN: FoePoses = {
  stance: still(loaded),
  attacks: {
    maul: S.track([...fell(slagman, 0.7, 1.15), S.home(2.05)]),
    backhand: S.track([...cut(slagman, 1, 0.48, 0.75), ...cut(slagman, -1, 1.08, 1.3), S.home(2.15)]),
    spatter: S.track([
      { t: 0.45, ease: 'out', pose: { hips: [0, -0.2, 0], lean: [34, 0, 0], hand: [-30, 0.5, 0.7], blade: [-60, 10], off: [30, 0.5, 0.7], feet: planted } },
      { t: 0.62, pose: { hips: [0, -0.24, 0], lean: [38, 0, 0] } },
      { t: 0.75, ease: 'in', pose: { hips: [0, 0.04, 0], lean: [-24, 0, 0], head: [-20, 0], hand: [-100, 0.8, 1.4], blade: [-110, 30], off: [100, 0.8, 1.4] } },
      { t: 1.1, pose: { lean: [-18, 0, 0] } }, S.home(1.65),
    ]),
  },
  recoil: S.track([
    { t: 0.14, ease: 'out', pose: { hips: [0, 0, -0.2], lean: [-32, 10, 8], head: [-20, 0], hand: [-100, 0.8, 1.4], blade: [-120, 40], off: [96, 0.8, 1.3] } },
    { t: 0.7, pose: { hips: [0, -0.1, -0.12], lean: [-10, 0, -6], hand: [-84, 0.7, 0.8], blade: [-90, -20], off: [80, 0.7, 0.8] } },
    { t: 1.7, pose: { lean: [-14, 0, 6] } }, S.home(2.2),
  ]),
  broken: S.track([
    { t: 0.16, ease: 'out', pose: { hips: [0, 0, -0.18], lean: [-32, 0, 0], head: [-24, 0], hand: [-96, 0.7, 1.4], blade: [-80, 50], off: [96, 0.7, 1.4] } },
    { t: 0.65, ease: 'in', pose: { hips: [0, -0.44, 0], lean: [22, 0, 0], head: [30, 0], hand: [-60, 0.7, 0.4], blade: [-60, -4], off: [60, 0.7, 0.36] } },
    { t: 3, pose: { hips: [0, -0.46, 0], lean: [26, 0, 0] } }, S.home(3.4),
  ]),
}

/** The Raker: tall, folded forward, never quite still. */
const stooped: Pose = { hips: [0, -0.05, 0], turn: 0, lean: [24, -26, 0], head: [-10, 10], hand: [-60, 0.42, 1.0], blade: [10, 24], off: 'grip', feet: 'walk' }
const set: Feet = { L: [0.15, 0.36, 10, 0], R: [-0.17, -0.34, -40, 0] }, lunge: Feet = { L: [0.15, 0.58, 6, 0], R: [-0.17, -0.44, -44, 0] }, swap: Feet = { L: [0.17, -0.32, 40, 0], R: [-0.15, 0.42, -6, 0] }
const raker: Swinger = { lean: 20, reach: 0.6, high: 1.04, set, step: lunge, other: swap }
const R = moves(stooped, set)
const three = [...cut(raker, 1, 0.38, 0.6), ...cut(raker, -1, 0.7, 0.9).slice(1), ...cut(raker, 1, 1.0, 1.2).slice(1)]
/** A straight thrust, held back until just before. */
const stab = (from: number, hit: number): ReturnType<typeof cut> => [
  { t: from, ease: 'out', pose: { hips: [0, -0.2, -0.2], turn: -40, lean: [20, -62, 0], head: [-10, 40], hand: [-122, 0.5, 1.12], blade: [2, 2], off: 'grip', feet: set } },
  { t: hit - 0.1, pose: { hips: [0, -0.24, -0.24], hand: [-128, 0.54, 1.1] } },
  { t: hit, ease: 'in', pose: { hips: [0, -0.2, 0.32], turn: 8, lean: [34, 26, 0], head: [-14, 0], hand: [-6, 0.76, 1.12], blade: [0, -2], feet: lunge } },
  { t: hit + 0.24, pose: { hand: [-6, 0.72, 1.08] } },
]

export const RAKER: FoePoses = {
  stance: still(stooped),
  attacks: {
    rake: R.track([...three, R.home(2.05)]),
    comb: R.track([...three, ...stab(1.55, 1.85), R.home(2.8)]),
    poke: R.track([...stab(0.5, 0.8), R.home(1.65)]),
  },
  recoil: R.track([
    { t: 0.12, ease: 'out', pose: { hips: [0, -0.02, -0.2], turn: -20, lean: [-30, -44, 8], head: [-24, 0], hand: [-108, 0.62, 1.7], blade: [-60, 66], off: [80, 0.6, 1.3] } },
    { t: 0.55, pose: { hips: [0, -0.18, -0.1], turn: 0, lean: [24, -20, 0], head: [22, 0], hand: [-70, 0.46, 0.8], blade: [-30, -16], off: [50, 0.4, 0.7] } }, R.home(1.2),
  ]),
  broken: R.track([
    { t: 0.14, ease: 'out', pose: { hips: [0, 0, -0.18], lean: [-34, 20, 0], head: [-30, 0], hand: [-100, 0.6, 1.4], blade: [-80, 40], off: [90, 0.6, 1.4] } },
    { t: 0.55, ease: 'in', pose: { hips: [0, -0.52, 0], lean: [40, 0, 0], head: [34, 0], hand: [-50, 0.4, 0.5], blade: [-30, -8], off: [44, 0.4, 0.4], feet: { L: [0.15, 0.26, 10, 0], R: [-0.15, -0.5, -10, 0.02] } } },
    { t: 2.6, pose: { hips: [0, -0.54, 0], lean: [46, 0, 0] } }, R.home(3),
  ]),
}
