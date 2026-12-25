import { still, type Key, type Pose } from '../pose.ts'
import type { FoePoses } from './foes.ts'
import { cut, fell, moves, type Feet, type Swinger } from './kit.ts'

/** Hush: she never steps, she is moved. The fork is held like something that must not be rung. One of her hip heights is 2.4 m. */
const listening: Pose = { hips: [0, 0.02, 0], turn: 0, lean: [2, 12, -3], head: [10, -12], hand: [-46, 0.42, 1.0], blade: [-30, 74], off: 'grip', feet: 'walk' }
const under: Feet = { L: [0.08, 0.05, 6, 0], R: [-0.08, -0.05, -6, 0] }, ahead: Feet = { L: [0.08, 0.16, 6, 0], R: [-0.08, 0.02, -6, 0] }
const hush: Swinger = { lean: 12, reach: 0.72, high: 0.86, set: under, step: ahead, other: under }
const H = moves(listening, under)
/** Drawn up tall with the fork away from her, while what she did is done again. */
const wait = (t: number): Key => ({ t, ease: 'out', pose: { hips: [0, 0.06, -0.06], turn: -10, lean: [-8, -24, 4], head: [4, 26], hand: [-78, 0.5, 1.02], blade: [-64, 58], off: [96, 0.62, 0.86], feet: under } })
const thrust = (from: number, hit: number): Key[] => [
  { t: from, ease: 'out', pose: { hips: [0, 0.02, -0.16], turn: -34, lean: [6, -62, 0], head: [-4, 36], hand: [-128, 0.52, 1.2], blade: [2, -2], off: 'grip', feet: under } },
  { t: hit - 0.12, pose: { hips: [0, 0.0, -0.22], hand: [-134, 0.6, 1.22] } },
  { t: hit, ease: 'in', pose: { hips: [0, -0.1, 0.24], turn: 6, lean: [30, 20, 0], head: [-16, 0], hand: [-8, 0.76, 1.0], blade: [0, -6], feet: ahead } },
  { t: hit + 0.1, pose: { hand: [-8, 0.74, 0.98] } },
]
/** The fork struck on the floor, butt first, so that both tines sing. */
const strike = (up: number, hit: number): Key[] => [
  { t: up, ease: 'out', pose: { hips: [0, 0.1, -0.06], turn: 0, lean: [-16, 0, 0], head: [-14, 0], hand: [-22, 0.56, 1.5], blade: [0, 88], off: [96, 0.74, 1.5], feet: under } },
  { t: hit - 0.14, pose: { hips: [0, 0.12, -0.08], lean: [-20, 0, 0], hand: [-22, 0.56, 1.62], off: [100, 0.76, 1.64] } },
  { t: hit, ease: 'in', pose: { hips: [0, -0.08, 0.04], lean: [18, 0, 0], head: [16, 0], hand: [-20, 0.54, 0.62], blade: [0, 86], off: [80, 0.72, 0.7] } },
  { t: hit + 0.4, pose: { lean: [14, 0, 0], head: [12, 0] } },
]

export const HUSH: FoePoses = {
  stance: still(listening),
  attacks: {
    tine: H.track([...thrust(0.55, 0.95), wait(1.4), H.home(2.45)]),
    strike: H.track([...fell(hush, 0.7, 1.15).slice(0, 3), wait(1.65), H.home(2.85)]),
    round: H.track([...cut(hush, 1, 0.55, 0.85), ...cut(hush, -1, 1.05, 1.25).slice(1), wait(1.75), H.home(3.15)]),
    shiver: H.track([...strike(0.7, 1.1), wait(1.9), H.home(3.15)]),
    glide: H.track([...cut(hush, 1, 0.6, 1.15), wait(1.65), H.home(2.55)]),
    answer: H.track([...cut(hush, -1, 1.05, 1.55), H.home(2.75)]),
    canon: H.track([...fell(hush, 0.65, 1.05).slice(0, 3), wait(1.55), H.home(3.95)]),
    keen: H.track([
      { t: 0.65, ease: 'out', pose: { hips: [0, 0.08, -0.2], turn: 0, lean: [-26, 0, 0], head: [-26, 0], hand: [-100, 0.76, 1.4], blade: [-164, 10], off: [100, 0.76, 1.4], feet: under } },
      { t: 1.05, pose: { hips: [0, 0.1, -0.26], lean: [-32, 0, 0], head: [-34, 0], hand: [-108, 0.78, 1.5], off: [108, 0.78, 1.5] } },
      { t: 1.15, ease: 'in', pose: { hips: [0, -0.06, 0.24], lean: [44, 0, 0], head: [-30, 0], hand: [-140, 0.8, 0.9], blade: [-176, 12], off: [140, 0.8, 0.9] } },
      { t: 1.58, pose: { lean: [48, 0, 0] } }, wait(1.95), H.home(3.55),
    ]),
  },
  recoil: H.track([
    { t: 0.14, ease: 'out', pose: { hips: [0, 0.06, -0.2], turn: -16, lean: [-34, -30, 10], head: [-34, 20], hand: [-116, 0.7, 1.6], blade: [-80, 64], off: [84, 0.7, 1.5], feet: under } },
    { t: 0.6, pose: { hips: [0, -0.1, -0.12], lean: [14, -30, 8], head: [26, -10], hand: [-84, 0.6, 0.86], blade: [-70, -8], off: [40, 0.3, 1.5] } },
    { t: 1.3, pose: { hips: [0, -0.12, -0.12], lean: [18, -24, 4], head: [30, 10] } }, H.home(1.85),
  ]),
  broken: H.track([
    { t: 0.16, ease: 'out', pose: { hips: [0, 0.08, -0.2], lean: [-42, 0, 10], head: [-40, 0], hand: [-104, 0.8, 1.6], blade: [-110, 50], off: [104, 0.8, 1.6], feet: under } },
    { t: 0.75, ease: 'in', pose: { hips: [0, -0.34, 0], lean: [42, 0, -8], head: [34, 0], hand: [-56, 0.6, 0.44], blade: [-60, -8], off: [34, 0.34, 0.9] } },
    { t: 2.0, pose: { hips: [0, -0.36, 0], lean: [48, 0, -4], head: [40, 0] } },
    { t: 3.9, pose: { hips: [0, -0.34, 0], lean: [44, 0, -8] } }, H.home(4.4),
  ]),
}
