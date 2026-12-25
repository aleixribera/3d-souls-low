import { still, type Key, type Pose } from '../pose.ts'
import type { FoePoses } from './foes.ts'
import { cut, fell, moves, type Feet, type Swinger } from './kit.ts'

/** Knell: bent under its own head, the scythe trailing. It nods, and the nod rings. One of its hip heights is 2.5 m. */
const bowed: Pose = { hips: [0, -0.04, 0], turn: 0, lean: [22, 16, 0], head: [6, -8], hand: [-58, 0.56, 0.98], blade: [-64, 40], off: 'grip', feet: 'walk' }
const apart: Feet = { L: [0.18, 0.28, 12, 0], R: [-0.2, -0.28, -34, 0] }, stepped: Feet = { L: [0.18, 0.5, 6, 0], R: [-0.2, -0.38, -40, 0] }, crossed: Feet = { L: [0.2, -0.32, 38, 0], R: [-0.16, 0.42, -8, 0] }
const knell: Swinger = { lean: 20, reach: 0.78, high: 0.92, set: apart, step: stepped, other: crossed }
const K = moves(bowed, apart)
/** One stroke of its head: up, and thrown down on the beat. */
const nod = (t: number): Key[] => [
  { t: t - 0.13, ease: 'out', pose: { hips: [0, 0.03, -0.05], turn: 0, lean: [-6, 4, 0], head: [-34, 0], hand: [-66, 0.56, 1.06], blade: [-74, 52], off: 'grip', feet: apart } },
  { t, ease: 'in', pose: { hips: [0, -0.08, 0.05], lean: [34, 6, 0], head: [38, 0] } },
]
const nods = (times: number[]): Key[] => times.flatMap(nod)
/** Folded under the ash with the blade along its back. */
const buried: Pose = { hips: [0, -0.34, 0], turn: -20, lean: [50, -34, 0], head: [30, 0], hand: [-84, 0.5, 0.5], blade: [-160, -46], off: [30, 0.4, 0.6], feet: apart }
const risen = (hit: number): Key[] => [
  { t: hit - 0.24, pose: buried },
  { t: hit, ease: 'in', pose: { hips: [0, 0.02, 0.14], turn: 10, lean: [2, 16, 0], head: [-26, 0], hand: [-4, 0.86, 1.3], blade: [4, 30], off: [74, 0.7, 1.6], feet: stepped } },
  { t: hit + 0.2, ease: 'out', pose: { hips: [0, 0.06, 0.06], turn: 16, lean: [-22, 24, 0], head: [-34, 0], hand: [16, 0.6, 2.1], blade: [24, 100], off: [94, 0.8, 1.7] } },
]
const back = (t: number): Key => ({ t, ease: 'out', pose: { hips: [0, 0.02, -0.08], turn: -12, lean: [-10, -26, 0], head: [-10, 20], hand: [-84, 0.52, 1.0], blade: [-74, 46], off: 'grip', feet: apart } })
/** The blade brought down on the floor, for each ring that runs out from it. */
const pound = (t: number): Key[] => [
  { t: t - 0.16, ease: 'out', pose: { hips: [0, 0.08, -0.06], turn: 0, lean: [-20, 0, 0], head: [-20, 0], hand: [-20, 0.52, 1.56], blade: [0, 88], off: 'grip', feet: apart } },
  { t, ease: 'in', pose: { hips: [0, -0.14, 0.04], lean: [26, 0, 0], head: [24, 0], hand: [-18, 0.52, 0.66], blade: [0, 86] } },
]

export const KNELL: FoePoses = {
  stance: still(bowed),
  attacks: {
    pair: K.track([...nods([0.35, 0.8]), ...cut(knell, 1, 1.2, 1.55), ...cut(knell, -1, 1.8, 2.0).slice(1), K.home(2.85)]),
    late: K.track([...nods([0.3, 0.65, 1.35]), ...cut(knell, 1, 1.52, 1.75).filter((k) => k.t !== 1.65), ...cut(knell, -1, 1.95, 2.1).slice(1, 3), ...fell(knell, 2.42, 2.8), K.home(3.85)]),
    stride: K.track([...cut(knell, 1, 0.7, 1.25), K.home(2.35)]),
    reap: K.track([
      { t: 0.7, ease: 'out', pose: { hips: [0, -0.3, -0.06], turn: -50, lean: [34, -96, 0], head: [-6, 40], hand: [-124, 0.7, 0.72], blade: [-176, -2], off: 'grip', feet: apart } },
      { t: 1.1, pose: { hips: [0, -0.34, -0.08], turn: -56, lean: [36, -106, 0], hand: [-134, 0.7, 0.72], blade: [-192, -2] } },
      { t: 1.25, ease: 'in', pose: { hips: [0, -0.36, 0.1], turn: 0, lean: [40, 0, 0], head: [-14, 0], hand: [-6, 0.92, 0.6], blade: [0, -8], feet: stepped } },
      { t: 1.42, ease: 'out', pose: { turn: 50, lean: [34, 100, 0], hand: [118, 0.72, 0.66], blade: [168, 0] } }, K.home(2.45),
    ]),
    grave: K.track([{ t: 0.4, pose: buried }, ...risen(1.9), K.home(2.85)]),
    graves: K.track([{ t: 0.4, pose: buried }, ...risen(1.9), { t: 2.4, pose: buried }, ...risen(3.2), K.home(4.85)]),
    pealing: K.track([...nods([0.3, 0.7, 1.35]), ...pound(1.8), ...pound(2.2), ...pound(2.85), { t: 3.3, pose: { lean: [22, 0, 0] } }, K.home(4.15)]),
    four: K.track([
      ...nods([0.3, 0.62, 0.94, 1.6]), ...cut(knell, 1, 1.74, 1.95).slice(0, 1), ...cut(knell, 1, 1.74, 1.95).slice(2),
      ...cut(knell, -1, 2.1, 2.27).slice(1), ...cut(knell, 1, 2.44, 2.59).slice(1, 3), ...fell(knell, 2.88, 3.25), K.home(4.35),
    ]),
    three: K.track([...fell(knell, 0.75, 1.15).slice(0, 3), back(1.65), K.home(3.65)]),
    answered: K.track([...nods([0.3, 1.1]), ...cut(knell, 1, 1.32, 1.6), ...cut(knell, -1, 2.1, 2.4), back(2.95), K.home(3.95)]),
  },
  recoil: K.track([
    { t: 0.14, ease: 'out', pose: { hips: [0, 0.05, -0.2], turn: -16, lean: [-34, -30, 10], head: [-44, 16], hand: [-112, 0.7, 1.6], blade: [-90, 60], off: [88, 0.7, 1.5], feet: apart } },
    { t: 0.6, pose: { hips: [0, -0.16, -0.1], lean: [20, -26, 8], head: [44, -14], hand: [-80, 0.6, 0.84], blade: [-70, -10], off: [40, 0.3, 1.4] } },
    { t: 1.35, pose: { hips: [0, -0.18, -0.1], lean: [26, -20, 4], head: [40, 14] } }, K.home(1.95),
  ]),
  broken: K.track([
    { t: 0.16, ease: 'out', pose: { hips: [0, 0.05, -0.2], lean: [-42, 0, 10], head: [-48, 0], hand: [-104, 0.8, 1.6], blade: [-110, 50], off: [104, 0.8, 1.6], feet: apart } },
    { t: 0.75, ease: 'in', pose: { hips: [0, -0.5, 0], lean: [50, 0, -6], head: [40, 0], hand: [-56, 0.66, 0.4], blade: [-60, -6], off: [38, 0.6, 0.24], feet: { L: [0.18, 0.28, 12, 0], R: [-0.18, -0.5, -10, 0.03] } } },
    { t: 2.0, pose: { hips: [0, -0.52, 0], lean: [56, 0, -2], head: [46, 6] } },
    { t: 3.9, pose: { hips: [0, -0.5, 0], lean: [52, 0, -6] } }, K.home(4.4),
  ]),
}

/** The Crier: stiff as a post, hook held upright, and in the other hand the bell that says when. */
const upright: Pose = { hips: [0, 0, 0], turn: 0, lean: [4, 10, 0], head: [-4, 8], hand: [-52, 0.5, 1.0], blade: [-30, 66], off: [40, 0.56, 1.12], feet: 'walk' }
const square: Feet = { L: [0.14, 0.3, 10, 0], R: [-0.16, -0.3, -36, 0] }, long: Feet = { L: [0.14, 0.56, 6, 0], R: [-0.16, -0.42, -42, 0] }, turned: Feet = { L: [0.16, -0.3, 36, 0], R: [-0.14, 0.42, -6, 0] }
const crier: Swinger = { lean: 16, reach: 0.66, high: 1.04, set: square, step: long, other: turned }
const R = moves(upright, square)
/** The bell shaken once, over his head. */
const shake = (t: number): Key[] => [
  { t: t - 0.12, ease: 'out', pose: { hips: [0, 0, 0], turn: 0, lean: [-4, 14, 0], head: [-12, 10], off: [66, 0.5, 2.06], feet: square } },
  { t, ease: 'in', pose: { lean: [4, 8, 0], head: [2, 4], off: [28, 0.66, 1.74] } },
]
const free = (keys: Key[]): Key[] => keys.map((k) => ({ ...k, pose: { ...k.pose, off: [86, 0.6, 1.3] } }))

export const CRIER: FoePoses = {
  stance: still(upright),
  attacks: {
    two: R.track([...[0.3, 0.75].flatMap(shake), ...free(cut(crier, 1, 1.02, 1.3)), ...free(cut(crier, -1, 1.55, 1.75).slice(1)), R.home(2.45)]),
    hurried: R.track([...[0.3, 0.95, 1.25].flatMap(shake), ...free(cut(crier, 1, 1.3, 1.45).slice(1)), ...free(cut(crier, -1, 1.8, 2.1)), ...free(cut(crier, 1, 2.2, 2.4).slice(1)), R.home(2.95)]),
    reach: R.track([
      { t: 0.5, ease: 'out', pose: { hips: [0, -0.2, -0.2], turn: -34, lean: [20, -52, 0], head: [-8, 38], hand: [-122, 0.54, 1.14], blade: [0, 4], off: [40, 0.6, 1.3], feet: square } },
      { t: 0.76, pose: { hips: [0, -0.24, -0.26], hand: [-128, 0.58, 1.14] } },
      { t: 0.88, ease: 'in', pose: { hips: [0, -0.2, 0.32], turn: 8, lean: [34, 28, 0], head: [-14, 0], hand: [-6, 0.8, 1.1], blade: [0, -3], off: [112, 0.7, 1.4], feet: long } },
      { t: 1.12, pose: { hand: [-6, 0.76, 1.06] } }, R.home(1.85),
    ]),
  },
  recoil: R.track([
    { t: 0.12, ease: 'out', pose: { hips: [0, 0, -0.2], turn: -16, lean: [-30, -34, 8], head: [-26, 0], hand: [-108, 0.64, 1.7], blade: [-60, 68], off: [96, 0.7, 1.6], feet: square } },
    { t: 0.6, pose: { hips: [0, -0.18, -0.1], lean: [22, -16, 0], head: [24, 0], hand: [-72, 0.5, 0.86], blade: [-36, -16], off: [60, 0.5, 0.7] } }, R.home(1.55),
  ]),
  broken: R.track([
    { t: 0.14, ease: 'out', pose: { hips: [0, 0, -0.18], lean: [-34, 12, 0], head: [-30, 0], hand: [-100, 0.64, 1.5], blade: [-80, 44], off: [98, 0.7, 1.5], feet: square } },
    { t: 0.6, ease: 'in', pose: { hips: [0, -0.52, 0], lean: [42, 0, 0], head: [36, 0], hand: [-50, 0.46, 0.44], blade: [-34, -6], off: [46, 0.46, 0.34], feet: { L: [0.14, 0.26, 10, 0], R: [-0.14, -0.5, -10, 0.02] } } },
    { t: 2.8, pose: { hips: [0, -0.54, 0], lean: [47, 0, 0] } }, R.home(3.2),
  ]),
}

/** The Bearer: bowed under a coffin's lid on a pole, as it has been since before there was anyone to put in it. */
const laden: Pose = { hips: [0, -0.08, 0], turn: 0, lean: [30, 12, 0], head: [-10, 0], hand: [-50, 0.56, 1.0], blade: [-150, 40], off: 'grip', feet: 'walk' }
const rooted: Feet = { L: [0.24, 0.34, 14, 0], R: [-0.26, -0.3, -36, 0] }, heave: Feet = { L: [0.24, 0.56, 8, 0], R: [-0.26, -0.38, -40, 0] }
const bearer: Swinger = { lean: 26, reach: 0.78, high: 0.94, set: rooted, step: heave, other: rooted }
const L = moves(laden, rooted)
const dug: Pose = { hips: [0, -0.4, 0], lean: [58, 0, 0], head: [30, 0], hand: [-40, 0.5, 0.5], blade: [-170, 10], off: 'grip', feet: rooted }

export const BEARER: FoePoses = {
  stance: still(laden),
  attacks: {
    lid: L.track([...fell(bearer, 0.7, 1.15), L.home(2.2)]),
    burrow: L.track([
      { t: 0.35, ease: 'in', pose: dug }, { t: 1.5, pose: dug },
      { t: 1.75, ease: 'in', pose: { hips: [0, 0, 0.16], lean: [-14, 0, 0], head: [-26, 0], hand: [-10, 0.66, 1.7], blade: [0, 58], feet: heave } },
      { t: 1.95, ease: 'out', pose: { hips: [0, 0.02, 0.1], lean: [-20, 0, 0], hand: [-14, 0.5, 1.9], blade: [-170, 80] } }, L.home(2.7),
    ]),
    haul: L.track([
      { t: 0.55, ease: 'out', pose: { hips: [0, -0.24, -0.2], turn: 0, lean: [16, -20, 0], head: [-10, 10], hand: [-70, 0.44, 0.9], blade: [-10, 6], off: 'grip', feet: rooted } },
      { t: 0.86, pose: { hips: [0, -0.3, -0.26], lean: [12, -26, 0] } },
      { t: 1.0, ease: 'in', pose: { hips: [0, -0.24, 0.26], lean: [52, 0, 0], head: [-34, 0], hand: [-10, 0.84, 0.72], blade: [0, 2], feet: 'walk' } },
      { t: 1.45, pose: { lean: [54, 0, 0] } }, L.home(2.4),
    ]),
  },
  recoil: L.track([
    { t: 0.14, ease: 'out', pose: { hips: [0, 0, -0.2], lean: [-28, 12, 8], head: [-20, 0], hand: [-100, 0.76, 1.5], blade: [-120, 46], off: [96, 0.8, 1.3], feet: rooted } },
    { t: 0.7, pose: { hips: [0, -0.1, -0.12], lean: [-6, 0, -6], hand: [-84, 0.7, 0.8], blade: [-100, -14], off: [80, 0.7, 0.8] } }, L.home(1.7),
  ]),
  broken: L.track([
    { t: 0.16, ease: 'out', pose: { hips: [0, 0, -0.18], lean: [-30, 0, 0], head: [-24, 0], hand: [-96, 0.7, 1.4], blade: [-90, 50], off: [96, 0.7, 1.4], feet: rooted } },
    { t: 0.65, ease: 'in', pose: { hips: [0, -0.46, 0], lean: [38, 0, 0], head: [30, 0], hand: [-60, 0.7, 0.4], blade: [-70, -4], off: [44, 0.6, 0.3], feet: { L: [0.22, 0.26, 12, 0], R: [-0.22, -0.46, -10, 0.03] } } },
    { t: 2.8, pose: { hips: [0, -0.48, 0], lean: [42, 0, 0] } }, L.home(3.2),
  ]),
}
