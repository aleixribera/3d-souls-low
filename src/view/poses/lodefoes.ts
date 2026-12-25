import { still, type Key, type Pose } from '../pose.ts'
import type { FoePoses } from './foes.ts'
import { cut, fell, moves, type Feet, type Swinger } from './kit.ts'

/** The Delver: bent double under his frame, the pick held low across him. */
const loaded: Pose = { hips: [0, -0.06, 0], turn: 0, lean: [26, 16, 0], head: [-4, 0], hand: [-58, 0.6, 0.86], blade: [-30, 34], off: 'grip', feet: 'walk' }
const planted: Feet = { L: [0.24, 0.34, 14, 0], R: [-0.26, -0.3, -36, 0] }, stride: Feet = { L: [0.24, 0.56, 8, 0], R: [-0.26, -0.38, -40, 0] }, turned: Feet = { L: [0.26, -0.3, 38, 0], R: [-0.22, 0.42, -8, 0] }
const delver: Swinger = { lean: 24, reach: 0.78, high: 0.94, set: planted, step: stride, other: turned }
const D = moves(loaded, planted)
/** After his own blow he drags the pick free and leans out of the way of what follows it. */
const drag = (t: number): Key => ({ t, ease: 'out', pose: { hips: [0, -0.12, -0.2], turn: -16, lean: [4, -28, 0], head: [6, 14], hand: [-84, 0.62, 0.7], blade: [-60, -18], off: 'grip', feet: planted } })

export const DELVER: FoePoses = {
  stance: still(loaded),
  attacks: {
    pick: D.track([...fell(delver, 0.66, 1.05).slice(0, 3), drag(1.5), { t: 1.85, pose: { lean: [2, -26, 0] } }, D.home(2.6)]),
    scythe: D.track([...cut(delver, 1, 0.52, 0.85), drag(1.3), { t: 1.6, pose: { lean: [2, -26, 0] } }, D.home(2.4)]),
  },
  recoil: D.track([
    { t: 0.14, ease: 'out', pose: { hips: [0, 0, -0.2], lean: [-30, 12, 8], head: [-20, 0], hand: [-100, 0.8, 1.5], blade: [-120, 46], off: [96, 0.8, 1.3] } },
    { t: 0.7, pose: { hips: [0, -0.1, -0.12], lean: [-8, 0, -6], hand: [-84, 0.7, 0.8], blade: [-90, -20], off: [80, 0.7, 0.8] } },
    { t: 1.3, pose: { lean: [-10, 0, 5] } }, D.home(1.7),
  ]),
  broken: D.track([
    { t: 0.16, ease: 'out', pose: { hips: [0, 0, -0.18], lean: [-32, 0, 0], head: [-24, 0], hand: [-96, 0.7, 1.4], blade: [-80, 50], off: [96, 0.7, 1.4] } },
    { t: 0.65, ease: 'in', pose: { hips: [0, -0.44, 0], lean: [34, 0, 0], head: [30, 0], hand: [-60, 0.7, 0.4], blade: [-60, -4], off: [44, 0.6, 0.3], feet: { L: [0.22, 0.26, 12, 0], R: [-0.22, -0.46, -10, 0.03] } } },
    { t: 2.8, pose: { hips: [0, -0.46, 0], lean: [38, 0, 0] } }, D.home(3.2),
  ]),
}

/** The Canary: high on its toes, both sickles out, its cage cocked to one side like any bird's head. */
const perched: Pose = { hips: [0, 0, 0], turn: 0, lean: [18, 8, 0], head: [2, 20], hand: [-46, 0.56, 1.02], blade: [6, 34], off: [52, 0.5, 0.96], feet: 'walk' }
const poised: Feet = { L: [0.12, 0.32, 8, 0], R: [-0.14, -0.3, -36, 0] }, lunge: Feet = { L: [0.12, 0.6, 4, 0], R: [-0.14, -0.46, -40, 0] }, swap: Feet = { L: [0.14, -0.32, 36, 0], R: [-0.12, 0.44, -6, 0] }
const canary: Swinger = { lean: 18, reach: 0.66, high: 1.06, set: poised, step: lunge, other: swap }
const B = moves(perched, poised)
/** The other sickle goes wide of every cut, and closes behind it. */
const wings = (keys: Key[], off: [number, number, number][]): Key[] => keys.map((k, i) => ({ ...k, pose: { ...k.pose, off: off[i] ?? [70, 0.7, 1.1] } }))

export const CANARY: FoePoses = {
  stance: still(perched),
  attacks: {
    flit: B.track([
      ...wings(cut(canary, 1, 0.42, 0.65), [[74, 0.7, 1.3], [80, 0.74, 1.36], [64, 0.7, 1.1], [90, 0.72, 1.2]]),
      ...wings(cut(canary, -1, 0.86, 1.0).slice(1), [[116, 0.8, 1.4], [8, 0.8, 1.0], [-40, 0.6, 0.9]]), B.home(1.85),
    ]),
    peck: B.track([
      { t: 0.48, ease: 'out', pose: { hips: [0, -0.24, -0.2], turn: -30, lean: [30, -44, 0], head: [-8, 34], hand: [-120, 0.56, 1.2], blade: [0, 6], off: [40, 0.6, 1.2], feet: poised } },
      { t: 0.7, pose: { hips: [0, -0.3, -0.26], hand: [-126, 0.6, 1.2] } },
      { t: 0.8, ease: 'in', pose: { hips: [0, -0.2, 0.34], turn: 8, lean: [40, 30, 0], head: [-16, 0], hand: [-6, 0.84, 1.1], blade: [0, -4], off: [110, 0.8, 1.3], feet: lunge } },
      { t: 1.05, pose: { hand: [-6, 0.8, 1.06] } }, B.home(1.75),
    ]),
    shriek: B.track([
      { t: 0.55, ease: 'out', pose: { hips: [0, -0.3, -0.06], turn: 0, lean: [44, 0, 0], head: [30, 0], hand: [-30, 0.5, 0.7], blade: [-40, -10], off: [30, 0.5, 0.7], feet: poised } },
      { t: 0.78, pose: { hips: [0, -0.34, -0.06], lean: [50, 0, 0] } },
      { t: 0.9, ease: 'in', pose: { hips: [0, 0.06, 0.04], lean: [-26, 0, 0], head: [-34, 0], hand: [-104, 0.8, 1.6], blade: [-110, 40], off: [104, 0.8, 1.6] } },
      { t: 1.45, pose: { lean: [-22, 0, 0], head: [-30, 8] } }, B.home(1.95),
    ]),
  },
  recoil: B.track([
    { t: 0.12, ease: 'out', pose: { hips: [0, -0.02, -0.22], turn: -16, lean: [-30, -30, 10], head: [-26, -20], hand: [-108, 0.7, 1.7], blade: [-60, 66], off: [100, 0.7, 1.6] } },
    { t: 0.55, pose: { hips: [0, -0.2, -0.1], turn: 0, lean: [26, -10, 0], head: [24, 10], hand: [-70, 0.5, 0.8], blade: [-30, -16], off: [66, 0.5, 0.8] } }, B.home(1.2),
  ]),
  broken: B.track([
    { t: 0.14, ease: 'out', pose: { hips: [0, 0, -0.18], lean: [-34, 10, 0], head: [-30, 0], hand: [-100, 0.7, 1.5], blade: [-80, 40], off: [100, 0.7, 1.5] } },
    { t: 0.55, ease: 'in', pose: { hips: [0, -0.54, 0], lean: [42, 0, 0], head: [36, 14], hand: [-50, 0.5, 0.4], blade: [-40, -6], off: [48, 0.5, 0.36], feet: { L: [0.14, 0.26, 10, 0], R: [-0.14, -0.5, -10, 0.02] } } },
    { t: 2.6, pose: { hips: [0, -0.56, 0], lean: [47, 0, 0], head: [38, -8] } }, B.home(3),
  ]),
}
