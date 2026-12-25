import { Track, still, type Key, type Pose, type PoseData } from '../pose.ts'
import { DRAWN } from './bodies.ts'
import { CANON, EELER, FONTBEARER } from './cistern.ts'
import { MAUDLIN, RAKER, SLAGMAN } from './foundry.ts'
import { CANARY, DELVER } from './lodefoes.ts'
import { HUSH } from './lode.ts'
import { BEARER, CRIER, KNELL } from './quiet.ts'
import { SEXTON } from './sexton.ts'

/** How a kind of foe moves. A track's times are the attack's own: each blow lands on a key written for it. */
export interface FoePoses {
  stance: PoseData
  attacks: Record<string, Track>
  recoil: Track
  broken: Track
}

const hold = (pose: Pose, keys: Key[]): Track => new Track([{ t: 0, pose }, ...keys])

const rope: Pose = { lean: [20, -20, 0], head: [6, 6], hand: [-52, 0.4, 0.98], blade: [22, 14], off: 'grip', feet: 'walk' }
const ropeFeet = { L: [0.16, 0.34, 10, 0], R: [-0.18, -0.34, -40, 0] } as NonNullable<Exclude<Pose['feet'], 'walk'>>

const ROPEHAND: FoePoses = {
  stance: still(rope),
  attacks: {
    hook: hold({ ...rope, feet: ropeFeet }, [
      { t: 0.42, ease: 'out', pose: { hips: [-0.04, -0.12, -0.08], turn: -30, lean: [14, -74, 0], hand: [-106, 0.5, 1.4], blade: [-150, 24] } },
      { t: 0.56, pose: { lean: [14, -80, 0], hand: [-112, 0.5, 1.42], blade: [-160, 26] } },
      { t: 0.65, ease: 'in', pose: { hips: [0, -0.14, 0.12], turn: 6, lean: [24, 10, 0], hand: [-6, 0.6, 1.12], blade: [4, -6] } },
      { t: 0.78, ease: 'out', pose: { turn: 24, lean: [20, 60, 0], hand: [64, 0.5, 1.0], blade: [112, -8] } },
      { t: 1.5, pose: { ...rope, hips: [0, 0, 0], turn: 0 } },
    ]),
    hooks: hold({ ...rope, feet: ropeFeet }, [
      { t: 0.42, ease: 'out', pose: { hips: [-0.04, -0.12, -0.08], turn: -30, lean: [14, -74, 0], hand: [-106, 0.5, 1.4], blade: [-150, 24] } },
      { t: 0.56, pose: { lean: [14, -80, 0], hand: [-112, 0.5, 1.42], blade: [-160, 26] } },
      { t: 0.65, ease: 'in', pose: { hips: [0, -0.14, 0.12], turn: 6, lean: [24, 10, 0], hand: [-6, 0.6, 1.12], blade: [4, -6] } },
      { t: 0.8, ease: 'out', pose: { turn: 30, lean: [16, 76, 0], hand: [92, 0.5, 1.3], blade: [150, 20] } },
      { t: 1.08, pose: { lean: [14, 84, 0], hand: [102, 0.5, 1.4], blade: [168, 26] } },
      { t: 1.2, ease: 'in', pose: { hips: [0, -0.16, 0.14], turn: -6, lean: [26, -8, 0], hand: [6, 0.6, 1.1], blade: [-4, -8] } },
      { t: 1.34, ease: 'out', pose: { turn: -24, lean: [22, -62, 0], hand: [-66, 0.5, 0.98], blade: [-114, -10] } },
      { t: 2.2, pose: { ...rope, hips: [0, 0, 0], turn: 0 } },
    ]),
    thrust: hold({ ...rope, feet: ropeFeet }, [
      { t: 0.5, ease: 'out', pose: { hips: [0, -0.24, -0.16], turn: -40, lean: [22, -62, 0], head: [-10, 40], hand: [-120, 0.5, 1.12], blade: [2, 2] } },
      { t: 0.68, pose: { hips: [0, -0.27, -0.2], hand: [-126, 0.54, 1.1] } },
      { t: 0.8, ease: 'in', pose: { hips: [0, -0.24, 0.3], turn: 8, lean: [34, 26, 0], head: [-14, 0], hand: [-6, 0.74, 1.14], blade: [0, -2] } },
      { t: 1.05, pose: { hand: [-6, 0.7, 1.1] } },
      { t: 1.7, pose: { ...rope, hips: [0, 0, 0], turn: 0 } },
    ]),
  },
  recoil: hold({ ...rope, feet: ropeFeet }, [
    { t: 0.12, ease: 'out', pose: { hips: [0, -0.06, -0.2], turn: -20, lean: [-30, -46, 8], head: [-24, 0], hand: [-108, 0.62, 1.7], blade: [-60, 66], off: [80, 0.6, 1.3] } },
    { t: 0.55, pose: { hips: [0, -0.2, -0.1], lean: [22, -24, 0], head: [20, 0], hand: [-70, 0.46, 0.9], blade: [-30, -20] } },
    { t: 1.2, pose: { ...rope, hips: [0, 0, 0], turn: 0, head: [6, 6] } },
  ]),
  broken: hold({ ...rope, feet: ropeFeet }, [
    { t: 0.14, ease: 'out', pose: { hips: [0, -0.05, -0.18], lean: [-34, 20, 0], head: [-30, 0], hand: [-100, 0.6, 1.4], blade: [-80, 40], off: [90, 0.6, 1.4] } },
    { t: 0.55, ease: 'in', pose: { hips: [0, -0.52, 0], lean: [40, 0, 0], head: [34, 0], hand: [-50, 0.4, 0.5], blade: [-30, -8], off: [44, 0.4, 0.4], feet: { L: [0.16, 0.24, 10, 0], R: [-0.16, -0.5, -10, 0.02] } } },
    { t: 2.6, pose: { hips: [0, -0.54, 0], lean: [46, 0, 0] } },
    { t: 3.0, pose: { ...rope, hips: [0, 0, 0], head: [6, 6], feet: ropeFeet } },
  ]),
}

const lamp: Pose = { lean: [6, -12, 0], head: [6, 0], hand: [-54, 0.5, 1.06], blade: [40, 52], off: 'grip', feet: 'walk' }
const lampFeet = { L: [0.22, 0.34, 14, 0], R: [-0.24, -0.3, -36, 0] } as NonNullable<Exclude<Pose['feet'], 'walk'>>

const VERGER: FoePoses = {
  stance: still(lamp),
  attacks: {
    snuff: hold({ ...lamp, feet: lampFeet }, [
      { t: 0.55, ease: 'out', pose: { hips: [0, 0.03, -0.12], lean: [-20, -22, 0], head: [10, 8], hand: [-26, 0.4, 2.02], blade: [-172, 44] } },
      { t: 0.95, pose: { hips: [0, 0.05, -0.16], lean: [-26, -26, 0], hand: [-26, 0.42, 2.1], blade: [-176, 30] } },
      { t: 1.12, ease: 'in', pose: { hips: [0, -0.2, 0.18], lean: [46, 0, 0], head: [-16, 0], hand: [-6, 0.72, 0.82], blade: [0, -22] } },
      { t: 1.6, pose: { hips: [0, -0.22, 0.18], lean: [50, 0, 0], hand: [-6, 0.7, 0.78] } },
      { t: 2.2, pose: { ...lamp, hips: [0, 0, 0] } },
    ]),
    swat: hold({ ...lamp, feet: lampFeet }, [
      { t: 0.5, ease: 'out', pose: { hips: [0.04, -0.06, -0.04], turn: 26, lean: [6, 72, 0], hand: [96, 0.5, 1.3], blade: [152, 10] } },
      { t: 0.66, pose: { lean: [6, 80, 0], hand: [106, 0.5, 1.32], blade: [164, 12] } },
      { t: 0.78, ease: 'in', pose: { hips: [0, -0.1, 0.08], turn: -4, lean: [14, -6, 0], hand: [8, 0.66, 1.1], blade: [-2, -4] } },
      { t: 0.94, ease: 'out', pose: { turn: -26, lean: [12, -66, 0], hand: [-74, 0.56, 1.04], blade: [-120, -6] } },
      { t: 1.6, pose: { ...lamp, hips: [0, 0, 0], turn: 0 } },
    ]),
    barge: hold({ ...lamp, feet: lampFeet }, [
      { t: 0.5, ease: 'out', pose: { hips: [0, -0.18, -0.14], turn: 20, lean: [34, 50, 0], head: [20, -10], hand: [-30, 0.4, 0.92], blade: [80, 20], off: 'grip' } },
      { t: 0.84, pose: { hips: [0, -0.22, -0.18], lean: [42, 56, 0] } },
      { t: 0.92, ease: 'in', pose: { hips: [0, -0.1, 0.2], lean: [48, 40, 0], head: [30, 0], feet: 'walk' } },
      { t: 1.36, pose: { lean: [44, 36, 0] } },
      { t: 1.55, ease: 'out', pose: { hips: [0, -0.1, 0], lean: [-8, 10, 0], head: [0, 0], feet: lampFeet } },
      { t: 2.1, pose: { ...lamp, hips: [0, 0, 0], turn: 0 } },
    ]),
  },
  recoil: hold({ ...lamp, feet: lampFeet }, [
    { t: 0.14, ease: 'out', pose: { hips: [0, 0, -0.18], lean: [-30, 30, 8], head: [-20, 0], hand: [-86, 0.66, 1.7], blade: [-60, 70], off: [80, 0.6, 1.2] } },
    { t: 0.7, pose: { hips: [0, -0.1, -0.1], lean: [18, 6, -6], head: [22, 0], hand: [-60, 0.5, 0.9], blade: [-20, -10] } },
    { t: 1.5, pose: { ...lamp, hips: [0, 0, 0] } },
  ]),
  broken: hold({ ...lamp, feet: lampFeet }, [
    { t: 0.16, ease: 'out', pose: { hips: [0, 0, -0.18], lean: [-34, 0, 0], head: [-24, 0], hand: [-90, 0.6, 1.5], blade: [-80, 50], off: [90, 0.6, 1.3] } },
    { t: 0.65, ease: 'in', pose: { hips: [0, -0.46, 0], lean: [44, 0, 0], head: [30, 0], hand: [-46, 0.5, 0.5], blade: [-20, -6], off: [44, 0.5, 0.44] } },
    { t: 2.8, pose: { hips: [0, -0.48, 0], lean: [48, 0, 0] } },
    { t: 3.2, pose: { ...lamp, hips: [0, 0, 0] } },
  ]),
}

export const FOE_POSES: Record<string, FoePoses> = { ...DRAWN, sexton: SEXTON, ropehand: ROPEHAND, verger: VERGER, canon: CANON, eeler: EELER, fontbearer: FONTBEARER, maudlin: MAUDLIN, raker: RAKER, slagman: SLAGMAN, delver: DELVER, canary: CANARY, hush: HUSH, knell: KNELL, crier: CRIER, bearer: BEARER }
