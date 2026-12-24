import type { Level } from '../types.ts'

/**
 * The Belfry. The way winds down around the bell's hole: a roof ledge, a stair, the ringers' landing, the long
 * gallery, and the bell floor. Down is +z at first; heights fall about eleven metres on the way.
 */
const belfry: Level = {
  id: 'belfry', name: 'The Belfry',
  start: { x: -21, z: -29, yaw: 0.5 },
  floors: [
    // The roof ledge the run starts on.
    { points: [[-25, -32], [-18, -33], [-15.5, -27], [-17, -22.5], [-20.5, -22], [-25.5, -25]], y0: 11 },
    // The stair down to the landing: from z -22.4 (11 m) to z -13 (7 m).
    { points: [[-20.3, -22.4], [-17, -22.8], [-15.8, -13], [-19.6, -12.6]], y0: 11 - 22.6 * (4 / 9.8), sz: -4 / 9.8 },
    // The ringers' landing: first fight.
    { points: [[-24.5, -13.2], [-14, -13.4], [-11.5, -8], [-12.5, -2.8], [-18.4, -2.6], [-24, -3]], y0: 7 },
    // A short stair to the gallery: from z -3 (7 m) to z 4 (4.4 m).
    { points: [[-22.8, -3.2], [-18.6, -2.2], [-17.6, 4.2], [-21.8, 4.6]], y0: 7 - 3 * (2.6 / 7), sz: -2.6 / 7 },
    // The gallery: second fight. It bends round towards the bell floor.
    { points: [[-24.5, 4], [-15.5, 3.4], [-11, 9], [-7.8, 12.8], [-7.8, 18.8], [-17, 17.5], [-23.5, 12]], y0: 4.4 },
    // The last stair, turning in to the bell floor: from x -8 (4.4 m) to x 0.4 (0 m).
    { points: [[-8, 13.2], [0.6, 14.6], [0.4, 18.6], [-8, 18.4]], y0: 4.4 - 8 * (4.4 / 8.4), sx: -4.4 / 8.4 },
    // The bell floor: broken away on one side, never a circle.
    {
      points: [[-0.2, 13], [3.5, 7.5], [10, 4.2], [17.5, 4.6], [23.8, 8.4], [26.6, 14.5], [24.5, 18], [26, 23.5],
        [21.5, 29.4], [14, 31.4], [7.5, 29.8], [6.4, 26.4], [2.2, 24.6], [-0.4, 19.6]],
      y0: 0,
    },
  ],
  posts: [
    { x: -21.5, z: -9.8, r: 0.7 }, { x: -14.6, z: -4.6, r: 0.6 },
    { x: -20.6, z: 9.2, r: 0.7 }, { x: -13.4, z: 14.6, r: 0.6 },
    // The hole the bell left, and the ones the Sexton opens.
    { x: 13.4, z: 17.4, r: 1.9 },
    { x: 21, z: 11.5, r: 1.7, phase: 1 }, { x: 7.6, z: 24.4, r: 1.6, phase: 1 },
  ],
  encounters: [
    { x: -18, z: -7, wake: 7.5, back: { x: -18.3, z: -18, yaw: 0 }, foes: [{ kind: 'ropehand', x: -17.6, z: -5.2, yaw: Math.PI }] },
    {
      x: -15.5, z: 11, wake: 8, back: { x: -20.2, z: 1.2, yaw: 0 },
      foes: [{ kind: 'verger', x: -13.4, z: 10.6, yaw: -2.2 }, { kind: 'ropehand', x: -17.2, z: 14.2, yaw: Math.PI }],
    },
    { x: 11, z: 17.4, wake: 11, back: { x: -4.5, z: 16.2, yaw: Math.PI / 2 }, foes: [{ kind: 'sexton', x: 18.6, z: 18, yaw: -Math.PI / 2 }] },
  ],
}

export const LEVELS: Level[] = [belfry]
