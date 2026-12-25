import type { Level } from '../types.ts'
import { ashes, camp, carillon, crypts, galleries, hammers, landing, loft, moulds, procession, seam, shotworks, sluices, spire, yards } from './ways.ts'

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
      foes: [{ kind: 'verger', x: -13.4, z: 10.6, yaw: -2.2 }, { kind: 'ropehand', x: -17.2, z: 14.2, yaw: Math.PI }, { kind: 'zealot', x: -12, z: 14, yaw: -2.4, wave: 1 }, { kind: 'zealot', x: -15, z: 15, yaw: Math.PI, wave: 1 }],
    },
    { x: 11, z: 17.4, wake: 11, back: { x: -4.5, z: 16.2, yaw: Math.PI / 2 }, foes: [{ kind: 'sexton', x: 18.6, z: 18, yaw: -Math.PI / 2 }] },
  ],
}

/**
 * The Cistern, the tower's drowned vaults. Three basins, each lower than the last, their water spilling over the edge
 * into the next: the inlet, the long settling basin, and the nave where it all ends.
 */
const cistern: Level = {
  id: 'cistern', name: 'The Cistern', might: 1.4,
  start: { x: 24, z: -27, yaw: -0.5 },
  floors: [
    // The inlet: a broken platform at the foot of the shaft.
    { points: [[19, -31], [27.5, -30], [29, -23.5], [26, -17.5], [18, -16.5], [15, -21], [15.5, -27]], y0: 6 },
    // Steps down the spillway: from z -17 (6 m) to z -9.5 (3 m).
    { points: [[18.2, -17], [23.4, -17.4], [22.6, -9.2], [17.6, -9.2]], y0: 6 - 17 * (3 / 7.5), sz: -3 / 7.5 },
    // The settling basin, long and narrow, bending west.
    { points: [[13.5, -9.6], [25.5, -9.6], [26.5, -2], [22, 3.6], [10, 4.6], [0.5, 3], [-2.6, -2.4], [1, -7], [8, -5.6]], y0: 3 },
    // The last steps, down to the nave: from z 2.4 (3 m) to z 9.9 (0 m).
    { points: [[-1.6, 2.2], [4.6, 3], [4.2, 10.2], [-1.6, 10.2]], y0: 3 + 2.4 * (3 / 7.5), sz: -3 / 7.5 },
    // The nave: a drowned floor, longer than it is wide, its far corner sunk away.
    {
      points: [[-8.5, 10], [8.6, 9.4], [12.8, 14.6], [13.4, 26], [10.6, 33.6], [3.4, 36.4], [-6.8, 35.2], [-12.6, 29], [-13.2, 16.4]],
      y0: 0,
    },
  ],
  posts: [
    { x: 17.8, z: -24.8, r: 0.7 }, { x: 25.8, z: -20.6, r: 0.6 },
    { x: 18.6, z: -3.4, r: 0.8 }, { x: 8.4, z: 0.2, r: 0.8 },
    // The nave's piers. Two stand; the ones that fell are only stumps.
    { x: -7.6, z: 17.4, r: 1 }, { x: 8.2, z: 28.6, r: 1 }, { x: 7.8, z: 16.4, r: 0.8 }, { x: -7.2, z: 29.4, r: 0.8 },
  ],
  encounters: [
    { x: 21, z: -4.6, wake: 7, back: { x: 21, z: -19.4, yaw: 0 }, foes: [{ kind: 'eeler', x: 21.4, z: -1, yaw: Math.PI }, { kind: 'zealot', x: 16.4, z: -5, yaw: 1.5, wave: 1 }, { kind: 'zealot', x: 22.6, z: 1.4, yaw: Math.PI, wave: 1 }, { kind: 'pavise', x: 14.4, z: -1.6, yaw: 1.5, wave: 1 }] },
    {
      x: 5, z: -1, wake: 7, back: { x: 21.6, z: -5.6, yaw: -1.3 },
      foes: [{ kind: 'fontbearer', x: 4.2, z: -2.4, yaw: 1.5 }, { kind: 'eeler', x: 2.4, z: 1.4, yaw: 1.2 }, { kind: 'cantor', x: 0, z: -1, yaw: 1.5, wave: 1 }, { kind: 'fontbearer', x: 5, z: 1.6, yaw: 1.5, wave: 1 }, { kind: 'zealot', x: 2, z: -3, yaw: 1.5, wave: 2 }, { kind: 'eeler', x: 7, z: 2, yaw: 1.5, wave: 2 }],
    },
    { x: 0.5, z: 22, wake: 11.5, back: { x: 1.4, z: 4.6, yaw: 0 }, foes: [{ kind: 'canon', x: 0, z: 25, yaw: Math.PI }] },
  ],
}

/**
 * The Foundry, where the bell was cast and where it came back to. A gantry over the works, the casting floor, and the
 * pit it was poured in.
 */
const foundry: Level = {
  id: 'foundry', name: 'The Foundry', might: 1.8,
  start: { x: -27, z: -9, yaw: Math.PI / 2 },
  floors: [
    // The gantry.
    { points: [[-30.5, -13], [-23, -15.5], [-17, -12.5], [-17, -4.8], [-23.5, -3], [-30, -5.5]], y0: 8 },
    // Its stair: from x -17.2 (8 m) to x -8.8 (5 m).
    { points: [[-17.4, -11.4], [-8.8, -11], [-8.8, -6], [-17.4, -5.8]], y0: 8 - 17.2 * (3 / 8.4), sx: -3 / 8.4 },
    // The casting floor, among the moulds.
    { points: [[-9.2, -14.6], [5, -16], [13.4, -12.6], [14, -5], [9.6, -2], [-2, -1.2], [-9.2, -3.4]], y0: 5 },
    // The ramp the ladles went down: from z -2 (5 m) to z 9 (0 m).
    { points: [[3.4, -2.2], [9.4, -2.8], [9.8, 9.3], [3.6, 9.3]], y0: 5 - 2 * (5 / 11), sz: -5 / 11 },
    // The casting pit.
    { points: [[-4.6, 9.4], [2.6, 8.4], [14.6, 8.4], [21.4, 13.6], [22.6, 25.4], [17, 33.8], [5, 36.2], [-6, 32.6], [-10.4, 22.4]], y0: 0 },
  ],
  posts: [
    { x: -21.4, z: -13.2, r: 0.7 }, { x: -25.6, z: -5.6, r: 0.6 },
    { x: 1.6, z: -13.2, r: 1.1 }, { x: 1.2, z: -3.8, r: 0.9 },
    { x: -4.4, z: 16.6, r: 1 }, { x: 16.6, z: 28.6, r: 1 },
    // Where the metal comes up through the floor once it is angry.
    { x: 16.4, z: 15, r: 1.7, phase: 1 }, { x: -1.4, z: 28.6, r: 1.7, phase: 1 },
  ],
  encounters: [
    { x: -4.6, z: -8.6, wake: 6, back: { x: -20, z: -8.6, yaw: Math.PI / 2 }, foes: [{ kind: 'slagman', x: -2.4, z: -8.8, yaw: -Math.PI / 2 }, { kind: 'zealot', x: 1.4, z: -8, yaw: -Math.PI / 2, wave: 1 }, { kind: 'censer', x: -1, z: -12, yaw: -1.5, wave: 1 }, { kind: 'censer', x: -1, z: -5, yaw: -1.5, wave: 1 }] },
    {
      x: 7.6, z: -8.4, wake: 5.6, back: { x: -6.6, z: -8.6, yaw: Math.PI / 2 },
      foes: [{ kind: 'raker', x: 10, z: -10.4, yaw: -Math.PI / 2 }, { kind: 'slagman', x: 9.6, z: -5.8, yaw: -Math.PI / 2 }, { kind: 'raker', x: 6.4, z: -12.4, yaw: 0, wave: 1 }, { kind: 'zealot', x: 5.6, z: -5, yaw: 0, wave: 1 }, { kind: 'zealot', x: 10, z: -9, yaw: -1.5, wave: 2 }, { kind: 'slagman', x: 6, z: -11.6, yaw: 0, wave: 2 }],
    },
    { x: 6.4, z: 20.6, wake: 11, back: { x: 6.6, z: 3.4, yaw: 0 }, foes: [{ kind: 'maudlin', x: 6, z: 24.6, yaw: Math.PI }] },
  ],
}

/**
 * The Lode, the seam the bell's metal was dug from. A ledge at the mouth of the working, the gallery the miners left,
 * and the hollow at its heart where the ore still grows.
 */
const lode: Level = {
  id: 'lode', name: 'The Lode', might: 2.2,
  start: { x: 27, z: -9, yaw: -Math.PI / 2 },
  floors: [
    // The mouth of the working.
    { points: [[20, -13], [28, -14.5], [31.5, -8.5], [28.5, -3], [20, -4]], y0: 7 },
    // Cut steps: from x 20 (7 m) to x 11.4 (4 m).
    { points: [[20.4, -11.6], [20.4, -5.8], [11, -5.6], [11, -11.4]], y0: 4 - 11.4 * (3 / 8.6), sx: 3 / 8.6 },
    // The gallery.
    { points: [[11.6, -14.2], [11.8, -3.6], [4, -1.6], [-7.6, -2], [-10.6, -7.6], [-6, -14], [3, -16]], y0: 4 },
    // The ore slide: from z -2 (4 m) to z 8.4 (0 m).
    { points: [[-6.6, -2.6], [-0.6, -2.4], [-0.4, 8.8], [-6.6, 8.8]], y0: 4 - 2 * (4 / 10.4), sz: -4 / 10.4 },
    // The hollow.
    { points: [[-14.6, 9.6], [-7, 8], [1.6, 8], [9.6, 10.4], [13, 19], [10.4, 29.6], [2, 34.4], [-9, 33.6], [-16.6, 27], [-18, 17]], y0: 0 },
  ],
  posts: [
    { x: 24.6, z: -12, r: 0.7 }, { x: 25.4, z: -5, r: 0.6 },
    { x: 4.4, z: -13.4, r: 1 }, { x: 1.6, z: -4, r: 0.8 },
    { x: -13.2, z: 15.4, r: 1.1 }, { x: 8.2, z: 26.4, r: 1.1 },
    // Ore that breaks up through the floor once she is awake.
    { x: 7.4, z: 14.6, r: 1.6, phase: 1 }, { x: -11.6, z: 27.6, r: 1.6, phase: 1 },
  ],
  encounters: [
    { x: 7.6, z: -8.6, wake: 6, back: { x: 22.4, z: -8.6, yaw: -Math.PI / 2 }, foes: [{ kind: 'delver', x: 5, z: -8.8, yaw: Math.PI / 2 }, { kind: 'zealot', x: 8, z: -11.6, yaw: 0, wave: 1 }, { kind: 'zealot', x: 8, z: -5.4, yaw: 0, wave: 1 }, { kind: 'cantor', x: 2.4, z: -8.6, yaw: 1.5, wave: 1 }] },
    {
      x: -4.4, z: -8, wake: 5.6, back: { x: 8.6, z: -8.6, yaw: -Math.PI / 2 },
      foes: [{ kind: 'canary', x: -7, z: -10.2, yaw: Math.PI / 2 }, { kind: 'delver', x: -6.6, z: -5.4, yaw: Math.PI / 2 }, { kind: 'canary', x: -2.4, z: -11.6, yaw: 0, wave: 1 }, { kind: 'penitent', x: -3, z: -4.6, yaw: 0, wave: 1 }, { kind: 'delver', x: -7, z: -8, yaw: 1.5, wave: 2 }, { kind: 'zealot', x: -4, z: -12, yaw: 0, wave: 2 }],
    },
    { x: -2.6, z: 19.8, wake: 11, back: { x: -3.5, z: 3.4, yaw: 0 }, foes: [{ kind: 'hush', x: -2.6, z: 24.4, yaw: Math.PI }] },
  ],
}

/**
 * The Quiet, under everything: ash as white as bone, and in it every bell that ever fell down the shaft. A drift at the
 * foot of the fall, the field of bells, and the round where the last of them is still being rung.
 */
const quiet: Level = {
  id: 'quiet', name: 'The Quiet', might: 2.5,
  start: { x: 0, z: -34, yaw: 0 },
  floors: [
    // The drift that broke the fall.
    { points: [[-6, -38], [5, -38.5], [8, -32], [5, -26.5], [-4, -26], [-8, -31]], y0: 5 },
    // Down its side: from z -27 (5 m) to z -17 (2.5 m).
    { points: [[-3.6, -27], [3.8, -27.2], [4.4, -16.6], [-3.8, -16.6]], y0: 5 - 27 * 0.25, sz: -0.25 },
    // The field of bells.
    { points: [[-13, -17], [13.5, -17.4], [17, -9], [13, -1], [2, 1.2], [-11, 0], [-16, -8]], y0: 2.5 },
    // The last way down: from z 0 (2.5 m) to z 10 (0 m).
    { points: [[-3.5, -0.6], [4, -0.8], [4.6, 10.4], [-4, 10.4]], y0: 2.5, sz: -0.25 },
    // The round.
    { points: [[-10, 10], [10, 9.6], [17, 16], [18, 27], [12, 36], [0, 39], [-12, 36.4], [-18, 27], [-17, 16]], y0: 0 },
  ],
  posts: [
    { x: -5.4, z: -32.6, r: 0.9 },
    { x: -10.4, z: -13.4, r: 1.2 }, { x: 11.2, z: -12.6, r: 1.3 }, { x: -8.4, z: -3.2, r: 1 }, { x: 13.2, z: -6.4, r: 0.8 },
    { x: -11.4, z: 17.4, r: 1.3 }, { x: 12, z: 30, r: 1.3 },
    // What it digs up as it gets angrier.
    { x: 10.4, z: 17, r: 1.6, phase: 1 }, { x: -10, z: 31, r: 1.6, phase: 1 },
    { x: 0.6, z: 34.4, r: 1.8, phase: 2 },
  ],
  encounters: [
    { x: -3, z: -11.4, wake: 6.6, back: { x: 0, z: -24, yaw: 0 }, foes: [{ kind: 'crier', x: -4.4, z: -9.4, yaw: Math.PI }, { kind: 'penitent', x: -7, z: -8.6, yaw: 2, wave: 1 }, { kind: 'penitent', x: -1, z: -7.6, yaw: 3, wave: 1 }] },
    {
      x: 6, z: -6, wake: 6.4, back: { x: -5, z: -12, yaw: 1.2 },
      foes: [{ kind: 'bearer', x: 8.6, z: -6.6, yaw: -1.6 }, { kind: 'crier', x: 6, z: -2.4, yaw: -2.4 }, { kind: 'canary', x: 9.6, z: -4, yaw: -1.6, wave: 1 }, { kind: 'slagman', x: 5.4, z: -9, yaw: 0, wave: 1 }, { kind: 'raker', x: 9, z: -8, yaw: -1.6, wave: 2 }, { kind: 'bearer', x: 4, z: -4, yaw: 2.4, wave: 2 }],
    },
    { x: 0, z: 22, wake: 11, back: { x: 0.2, z: 4, yaw: 0 }, foes: [{ kind: 'knell', x: 0, z: 27, yaw: Math.PI }] },
  ],
}

/** Five acts of four: three long ways down, and the place each act is named for. */
export const LEVELS: Level[] = [
  spire, loft, carillon, belfry,
  sluices, crypts, landing, cistern,
  yards, moulds, hammers, foundry,
  seam, galleries, shotworks, lode,
  ashes, procession, camp, quiet,
]

/** The floor where the great bell hung. */
export const BELFRY = belfry
