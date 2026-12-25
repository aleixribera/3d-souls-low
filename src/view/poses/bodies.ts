import { FOES, modelOf } from '../../sim/content/foes.ts'
import type { FoePoses } from './foes.ts'
import { body, drawn, type Body } from './strokes.ts'

/** How each model carries itself, for the kinds drawn from their numbers: the rabble's own, and those the wardens wear. */
const BODIES: Record<string, Body> = {
  novice: body({ lean: [16, -16, 0], head: [2, 8], hand: [-46, 0.44, 0.94], blade: [16, 30], off: 'grip', feet: 'walk' }, { reach: 0.6 }),
  fowler: body({ lean: [8, -30, 0], head: [0, 24], hand: [-60, 0.4, 1.1], blade: [-30, 40], off: [20, 0.46, 1.1], feet: 'walk' }, { lean: 16, off: [40, 0.44, 1.1] }),
  pavise: body({ lean: [12, 14, 0], head: [6, -8], hand: [-66, 0.44, 1.0], blade: [-10, 44], off: [14, 0.5, 1.02], feet: 'walk' }, { reach: 0.66, off: [28, 0.5, 1.0] }),
  censer: body({ lean: [26, 8, 0], head: [-14, 0], hand: [-40, 0.5, 1.24], blade: [-10, 10], off: [60, 0.5, 0.9], feet: 'walk' }, { off: 'grip' }),
  cantor: body({ lean: [2, 0, 0], head: [-10, 0], hand: [-22, 0.42, 1.18], blade: [-4, 78], off: [40, 0.5, 1.2], feet: 'walk' }, { lean: 12, off: 'grip' }),
  penitent: body({ lean: [4, -34, 0], head: [2, 30], hand: [-70, 0.42, 1.16], blade: [-4, 14], off: 'grip', feet: 'walk' }, { lean: 16, reach: 0.66 }),
  verger: body({ lean: [6, -12, 0], head: [6, 0], hand: [-54, 0.5, 1.06], blade: [40, 52], off: 'grip', feet: 'walk' }, { reach: 0.7 }),
  ropehand: body({ lean: [20, -20, 0], head: [6, 6], hand: [-52, 0.4, 0.98], blade: [22, 14], off: 'grip', feet: 'walk' }),
  eeler: body({ lean: [22, -14, 0], head: [-6, 6], hand: [-50, 0.44, 1.0], blade: [10, 26], off: 'grip', feet: 'walk' }, { reach: 0.64 }),
  fontbearer: body({ lean: [18, -10, 0], head: [2, 4], hand: [-48, 0.5, 0.96], blade: [20, 40], off: 'grip', feet: 'walk' }, { reach: 0.74, high: 0.98 }),
  slagman: body({ lean: [16, -10, 0], head: [0, 4], hand: [-50, 0.54, 0.92], blade: [16, 36], off: 'grip', feet: 'walk' }, { reach: 0.78, high: 0.9 }),
  raker: body({ lean: [18, -22, 0], head: [-4, 12], hand: [-56, 0.44, 1.0], blade: [14, 18], off: 'grip', feet: 'walk' }, { reach: 0.64 }),
  delver: body({ lean: [20, -12, 0], head: [-4, 6], hand: [-50, 0.5, 0.92], blade: [20, 44], off: 'grip', feet: 'walk' }, { reach: 0.76, high: 0.94, lean: 24 }),
  canary: body({ lean: [14, -30, 0], head: [-6, 24], hand: [-66, 0.44, 1.12], blade: [0, 30], off: 'grip', feet: 'walk' }, { reach: 0.66, lean: 18 }),
  bearer: body({ lean: [16, -10, 0], head: [2, 4], hand: [-50, 0.52, 0.98], blade: [18, 40], off: 'grip', feet: 'walk' }, { reach: 0.76, high: 0.98 }),
  carillonneur: body({ lean: [4, -22, 0], head: [2, 16], hand: [-58, 0.46, 1.08], blade: [24, 48], off: 'grip', feet: 'walk' }, { reach: 0.66, lean: 14 }),
  ferryman: body({ lean: [14, -20, 0], head: [-4, 16], hand: [-64, 0.42, 1.12], blade: [-8, 52], off: 'grip', feet: 'walk' }, { reach: 0.62, lean: 16 }),
  hammer: body({ lean: [16, -16, 0], head: [-4, 8], hand: [-54, 0.52, 0.94], blade: [26, 36], off: 'grip', feet: 'walk' }, { reach: 0.74, high: 0.96, lean: 24 }),
  shotfirer: body({ lean: [22, -16, 0], head: [-10, 10], hand: [-54, 0.48, 0.98], blade: [6, 16], off: 'grip', feet: 'walk' }, { reach: 0.68, high: 0.98 }),
  forerunner: body({ lean: [8, -28, 0], head: [2, 22], hand: [-62, 0.44, 0.96], blade: [24, -18], off: [40, 0.36, 1.04], feet: 'walk' }, { reach: 0.66, lean: 18, off: [96, 0.44, 1.12] }),
  crier: body({ lean: [8, -14, 0], head: [0, 6], hand: [-48, 0.46, 1.06], blade: [16, 56], off: 'grip', feet: 'walk' }, { reach: 0.66, lean: 16 }),
}

/** The poses of every kind whose blows all say how they are struck. */
export const DRAWN: Record<string, FoePoses> = Object.fromEntries(Object.values(FOES)
  .filter((k) => k.attacks.every((a) => a.blows.every((b) => b.by)))
  .map((k) => [k.id, drawn(k, BODIES[modelOf(k.id)]!)]))
