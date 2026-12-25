import type { FoeKind } from '../../types.ts'
import { bolt, cut, over, ram, ring, thrust } from './make.ts'

/** The fifteen who keep the ways between the great floors. Each does one thing nothing else does; ten of them wear the shape of something the player has met, grown. */

/** The first real fight: three moves, all of them slow, and one of them red. */
export const doorward: FoeKind = {
  id: 'doorward', name: 'The Doorward', boss: true, model: 'verger', size: 1.5, tint: [0.75, 0.95, 1.25],
  hp: 820, posture: 120, radius: 1, height: 3.9, speed: 2.8, keep: 4,
  rest: [[1, 1.8], [0.7, 1.3]], phases: [0.5], recoil: 2, broken: 4,
  lines: { wake: 'The way is shut. It was shut for you.', phase: 'Shut!', end: 'Then go. Down is all there is.' },
  attacks: [
    { id: 'bar', from: 0, to: 5.4, weight: 3, end: 2.6, aim: [{ until: 1.05, rate: 3 }], drive: [{ from: 0.95, to: 1.3, speed: 4 }], blows: [over(1.3, 2.9, 1.8, 18, 24)] },
    { id: 'bolts', from: 0, to: 5, weight: 3, end: 2.9, aim: [{ until: 0.8, rate: 3.5 }, { until: 1.5, rate: 2 }], drive: [{ from: 0.7, to: 1, speed: 3.5 }, { from: 1.45, to: 1.7, speed: 4 }], blows: [cut(1, 'right', 4.5, 12, 14, { push: 2 }), cut(1.7, 'left', 4.5, 14, 20, { push: 5 })] },
    { id: 'slam', from: 4.5, to: 13, weight: 2, end: 2.7, aim: [{ until: 0.95, rate: 4 }], drive: [{ from: 1.1, to: 1.7, speed: 12 }], blows: [ram(1.12, 0.56, 1.5, 19)] },
    { id: 'thrice', from: 0, to: 5, weight: 3, phase: 1, end: 3.6, aim: [{ until: 0.8, rate: 3.5 }, { until: 2.2, rate: 2 }], drive: [{ from: 0.7, to: 0.95, speed: 3.5 }, { from: 1.3, to: 1.55, speed: 4 }, { from: 2.1, to: 2.4, speed: 4 }], blows: [cut(0.95, 'right', 4.5, 11, 11, { push: 1 }), cut(1.55, 'left', 4.5, 11, 11, { push: 1 }), over(2.4, 2.9, 1.8, 19, 22)] },
  ],
}

/** Two ringers on one rope. Matins is quick and close; Lauds stands off and throws. */
export const matins: FoeKind = {
  id: 'matins', name: 'Matins', boss: true, model: 'ropehand', size: 1.42, tint: [0.7, 0.85, 1.3],
  hp: 640, posture: 104, radius: 0.75, height: 3, speed: 4.2, keep: 3.8,
  rest: [[0.6, 1.2], [0.4, 0.8]], phases: [0.5], recoil: 1.6, broken: 3.6,
  lines: { wake: 'She rings, I answer.', phase: 'Answer!', end: 'No one answers.' },
  attacks: [
    { id: 'office', from: 0, to: 4.6, weight: 3, end: 2.9, aim: [{ until: 0.5, rate: 5 }, { until: 1.7, rate: 3 }], drive: [{ from: 0.45, to: 0.7, speed: 5 }, { from: 1, to: 1.2, speed: 4 }, { from: 1.6, to: 1.85, speed: 5 }], blows: [cut(0.7, 'right', 4, 10, 11, { push: 1 }), cut(1.2, 'left', 4, 10, 11, { push: 1 }), cut(1.85, 'right', 4.2, 14, 18, { push: 5 })] },
    { id: 'hook', from: 3.5, to: 9, weight: 3, end: 1.9, aim: [{ until: 0.7, rate: 5.5 }], drive: [{ from: 0.7, to: 0.95, speed: 14 }], blows: [thrust(0.92, 4.6, 17, 18)] },
    { id: 'coil', from: 0, to: 5, weight: 2, end: 2.4, aim: [{ until: 0.8, rate: 4 }], blows: [ring(1.05, 7, 16)] },
  ],
}
export const lauds: FoeKind = {
  id: 'lauds', name: 'Lauds', boss: true, model: 'ropehand', size: 1.42, tint: [1.35, 1, 0.55],
  hp: 540, posture: 92, radius: 0.75, height: 3, speed: 3.6, keep: 8.5,
  rest: [[0.9, 1.6], [0.6, 1.1]], phases: [0.5], recoil: 1.6, broken: 3.6,
  lines: { wake: 'He answers, I ring.', phase: 'Again!', end: 'It is only a rope.' },
  attacks: [
    { id: 'peals', from: 4, to: 18, weight: 4, end: 2.6, aim: [{ until: 1.7, rate: 5 }], blows: [bolt(0.8, 8, 16), bolt(1.3, 8, 16), bolt(1.8, 10, 16)] },
    { id: 'crack', from: 0, to: 4.8, weight: 3, end: 2.2, aim: [{ until: 0.9, rate: 4 }], drive: [{ from: 0.8, to: 1.1, speed: 5 }], blows: [over(1.1, 2.5, 1.6, 18, 22)] },
    { id: 'swing', from: 0, to: 4.6, weight: 2, end: 2, aim: [{ until: 0.6, rate: 5 }], blows: [cut(0.75, 'left', 4, 12, 16, { push: 7 })] },
  ],
}

/** It has kept the water back so long that the water does what it says. */
export const lockkeeper: FoeKind = {
  id: 'lockkeeper', name: 'The Lockkeeper', boss: true, model: 'eeler', size: 1.75, tint: [1.2, 1.05, 0.6],
  hp: 1240, posture: 150, radius: 0.95, height: 3.6, speed: 3.6, keep: 5,
  rest: [[0.8, 1.5], [0.5, 1]], phases: [0.55], recoil: 1.7, broken: 3.8,
  lines: { wake: 'One turn, and it all comes down.', phase: 'I turn it.', end: 'Let it run.' },
  attacks: [
    { id: 'sluice', from: 0, to: 12, weight: 2, end: 3, aim: [{ until: 0.8, rate: 4 }], blows: [ring(1, 9, 15, 9), ring(1.6, 9, 15, 9)] },
    { id: 'gaff', from: 0, to: 6, weight: 3, end: 2.8, aim: [{ until: 0.6, rate: 4.5 }, { until: 1.7, rate: 2.5 }], drive: [{ from: 0.5, to: 0.75, speed: 5 }, { from: 1.65, to: 1.9, speed: 7 }], blows: [cut(0.75, 'right', 5, 12, 12, { push: 1 }), cut(1.25, 'left', 5, 12, 12, { push: 1 }), thrust(1.9, 6, 18, 20)] },
    { id: 'crank', from: 0, to: 5.6, weight: 3, end: 2.8, aim: [{ until: 1.4, rate: 3 }], drive: [{ from: 1.3, to: 1.65, speed: 4 }], blows: [over(1.65, 3.2, 1.9, 24, 28)] },
    { id: 'undertow', from: 4, to: 14, weight: 3, end: 2.3, aim: [{ until: 0.8, rate: 5 }], drive: [{ from: 0.75, to: 1.05, speed: 16 }], blows: [thrust(1, 6, 18, 20)] },
    { id: 'flood', from: 0, to: 14, weight: 3, phase: 1, end: 3.8, aim: [{ until: 0.8, rate: 4 }], blows: [ring(1, 11, 14, 9), ring(1.6, 11, 14, 9), ring(2.2, 11, 14, 9)] },
  ],
}

/** Slow, vast and never alone: her choir mends her for as long as it stands. */
export const abbess: FoeKind = {
  id: 'abbess', name: 'The Abbess Below', boss: true, model: 'fontbearer', size: 1.55, tint: [1.1, 1.15, 1.3],
  hp: 1240, posture: 170, radius: 1.15, height: 4.2, speed: 2.5, keep: 4.6,
  rest: [[0.9, 1.7], [0.6, 1.2]], phases: [0.5], recoil: 1.9, broken: 4,
  lines: { wake: 'Sing, sisters. Someone has come to be drowned.', phase: 'Louder, sisters.', end: 'Who will sing for me?' },
  attacks: [
    { id: 'baptism', from: 0, to: 6, weight: 3, end: 3, aim: [{ until: 1.35, rate: 3 }], drive: [{ from: 1.3, to: 1.65, speed: 5 }], blows: [over(1.65, 3.2, 2.1, 26, 28)] },
    { id: 'vespers', from: 0, to: 5.6, weight: 3, end: 3.6, aim: [{ until: 0.8, rate: 3.5 }, { until: 2.3, rate: 2 }], drive: [{ from: 0.7, to: 0.95, speed: 4 }, { from: 2.2, to: 2.5, speed: 5 }], blows: [cut(0.95, 'right', 5, 14, 14, { push: 2 }), cut(2.5, 'left', 5.2, 20, 24, { push: 6 })] },
    { id: 'spill', from: 0, to: 9, weight: 2, end: 2.6, aim: [{ until: 0.9, rate: 3 }], blows: [ring(1.2, 9, 17, 8)] },
    { id: 'offertory', from: 5, to: 16, weight: 3, end: 2.7, aim: [{ until: 1.5, rate: 4 }], blows: [bolt(0.95, 13, 12), bolt(1.6, 13, 12)] },
    { id: 'compline', from: 0, to: 7, weight: 3, phase: 1, end: 4, aim: [{ until: 0.8, rate: 3.5 }, { until: 2.6, rate: 2.4 }], drive: [{ from: 0.7, to: 0.95, speed: 4 }, { from: 1.5, to: 1.7, speed: 4 }, { from: 2.6, to: 2.9, speed: 5 }], blows: [cut(0.95, 'right', 5, 13, 12, { push: 1 }), cut(1.7, 'left', 5, 13, 12, { push: 1 }), over(2.9, 3.2, 2.1, 25, 26)] },
  ],
}

/** Nothing opens its crust but a deflect, and hammering on it is answered. */
export const clinker: FoeKind = {
  id: 'clinker', name: 'Clinker', boss: true, model: 'slagman', size: 1.55, tint: [1.1, 0.8, 0.75],
  hp: 1150, posture: 165, radius: 1.15, height: 3.9, speed: 2.9, keep: 4.2,
  rest: [[0.8, 1.4], [0.5, 1]], phases: [0.5], recoil: 2.6, broken: 4.4, bronze: { rings: 4, answer: 'burst' },
  lines: { wake: 'They poured the rest of it over me.', phase: 'Hotter.', end: 'Cold. At last.' },
  attacks: [
    { id: 'pound', from: 0, to: 5.4, weight: 3, end: 2.5, aim: [{ until: 0.95, rate: 3.2 }], drive: [{ from: 0.85, to: 1.2, speed: 4 }], blows: [over(1.2, 2.9, 1.9, 19, 26)] },
    { id: 'shovel', from: 0, to: 5.2, weight: 3, end: 2.7, aim: [{ until: 0.7, rate: 3.6 }, { until: 1.35, rate: 2.4 }], drive: [{ from: 0.6, to: 0.85, speed: 4 }, { from: 1.3, to: 1.55, speed: 4 }], blows: [cut(0.85, 'right', 4.7, 12, 14, { push: 2 }), cut(1.55, 'left', 4.7, 15, 20, { push: 5 })] },
    { id: 'roll', from: 4.5, to: 14, weight: 3, end: 2.6, aim: [{ until: 0.95, rate: 4 }, { until: 1.7, rate: 0.7 }], drive: [{ from: 1.05, to: 1.75, speed: 13 }], blows: [ram(1.08, 0.65, 1.6, 21)] },
    { id: 'burst', from: 0, to: 0, weight: 0, end: 2.1, aim: [{ until: 0.4, rate: 4 }], blows: [ring(0.8, 6.5, 18, 10)] },
    { id: 'forge', from: 0, to: 5.6, weight: 3, phase: 1, end: 3.7, aim: [{ until: 0.9, rate: 3.4 }, { until: 2.3, rate: 2.2 }], drive: [{ from: 0.8, to: 1.05, speed: 4 }, { from: 1.6, to: 1.8, speed: 4 }, { from: 2.3, to: 2.55, speed: 4 }], blows: [over(1.05, 2.8, 1.8, 15, 13, { push: 1 }), over(1.8, 2.8, 1.8, 15, 13, { push: 1 }), over(2.55, 2.9, 2, 22, 24)] },
  ],
}

/** The first metal poured, that ran before there was a mould. It never stops at one blow. */
export const firstpour: FoeKind = {
  id: 'firstpour', name: 'The First Pour', boss: true, model: 'raker', size: 1.65, tint: [1.4, 1, 0.55],
  hp: 1400, posture: 172, radius: 0.95, height: 3.9, speed: 4.6, keep: 4.6,
  rest: [[0.7, 1.3], [0.45, 0.9]], phases: [0.55], recoil: 1.7, broken: 3.8,
  lines: { wake: 'I ran before I had a shape.', phase: 'I run again.', end: 'So this is a shape.' },
  attacks: [
    { id: 'rake', from: 0, to: 5.6, weight: 3, end: 3, aim: [{ until: 0.55, rate: 5 }, { until: 1.8, rate: 3 }], drive: [{ from: 0.45, to: 0.7, speed: 5 }, { from: 0.9, to: 1.75, speed: 4 }], blows: [cut(0.7, 'right', 4.8, 10, 9, { push: 1 }), cut(1.05, 'left', 4.8, 10, 9, { push: 1 }), cut(1.4, 'right', 4.8, 10, 9, { push: 1 }), cut(1.9, 'left', 5, 16, 18, { push: 5 })] },
    { id: 'spit', from: 5, to: 17, weight: 3, end: 2.3, aim: [{ until: 1.5, rate: 5 }], blows: [bolt(0.8, 11, 18), bolt(1.15, 11, 18), bolt(1.5, 11, 18)] },
    { id: 'run', from: 4, to: 15, weight: 3, end: 2.2, aim: [{ until: 0.8, rate: 5 }], drive: [{ from: 0.9, to: 1.4, speed: 16 }], blows: [ram(0.92, 0.5, 1.4, 20)] },
    { id: 'pour', from: 0, to: 5.6, weight: 2, end: 2.7, aim: [{ until: 1.05, rate: 3.5 }], blows: [over(1.25, 3, 1.9, 18, 20, { push: 2 }), ring(1.7, 7, 15)] },
    { id: 'spate', from: 0, to: 6, weight: 4, phase: 1, end: 4, aim: [{ until: 0.55, rate: 5 }, { until: 2.8, rate: 3 }], drive: [{ from: 0.45, to: 0.7, speed: 5 }, { from: 0.9, to: 2.4, speed: 3.4 }, { from: 2.6, to: 2.85, speed: 9 }], blows: [cut(0.7, 'right', 4.8, 9, 8, { push: 1 }), cut(1.02, 'left', 4.8, 9, 8, { push: 1 }), cut(1.34, 'right', 4.8, 9, 8, { push: 1 }), cut(1.66, 'left', 4.8, 9, 8, { push: 1 }), cut(1.98, 'right', 4.8, 9, 8, { push: 1 }), thrust(2.85, 6, 18, 20)] },
  ],
}

/** Every blow of his comes back out of the rock. */
export const foreman: FoeKind = {
  id: 'foreman', name: 'The Foreman', boss: true, model: 'delver', size: 1.6, tint: [1.1, 0.85, 0.7],
  hp: 1560, posture: 186, radius: 1.1, height: 4, speed: 3.1, keep: 4.6,
  rest: [[0.7, 1.4], [0.45, 0.9]], phases: [0.55], recoil: 1.9, broken: 4,
  lines: { wake: 'Dig, I said. It answered.', phase: 'Dig. Dig!', end: 'Hear that? It stopped.' },
  attacks: [
    { id: 'pick', from: 0, to: 5.8, weight: 3, end: 3.2, echo: [0.85], aim: [{ until: 1, rate: 3.4 }], drive: [{ from: 0.9, to: 1.2, speed: 4 }, { from: 1.35, to: 1.7, speed: -4 }], blows: [over(1.2, 3.1, 2, 20, 18, { push: 2 }), over(2.05, 3.1, 2, 20, 22, { echo: true })] },
    { id: 'seam', from: 0, to: 5.6, weight: 3, end: 3.4, echo: [0.45], aim: [{ until: 0.75, rate: 3.6 }, { until: 1.6, rate: 2.4 }], drive: [{ from: 0.65, to: 0.9, speed: 4 }, { from: 1.55, to: 1.8, speed: 4 }], blows: [cut(0.9, 'right', 4.8, 12, 10, { push: 1 }), cut(1.35, 'right', 4.8, 12, 10, { echo: true, push: 1 }), cut(1.8, 'left', 4.8, 14, 12, { push: 1 }), cut(2.25, 'left', 4.8, 16, 20, { echo: true, push: 5 })] },
    { id: 'cavein', from: 0, to: 13, weight: 2, end: 2.8, aim: [{ until: 0.9, rate: 3 }], blows: [ring(1.15, 10, 18, 10)] },
    { id: 'heave', from: 5, to: 17, weight: 3, end: 2.2, aim: [{ until: 1, rate: 4 }], blows: [bolt(1.1, 20, 13)] },
    { id: 'shift', from: 4.5, to: 14, weight: 2, phase: 1, end: 2.8, aim: [{ until: 0.9, rate: 4 }], drive: [{ from: 1, to: 1.65, speed: 13 }], blows: [ram(1.02, 0.62, 1.6, 22)] },
  ],
}

/** What came up when the canaries stopped singing. It is never where it was. */
export const nightjar: FoeKind = {
  id: 'nightjar', name: 'The Nightjar', boss: true, model: 'canary', size: 1.75, tint: [0.72, 0.7, 1.2],
  hp: 1500, posture: 165, radius: 0.95, height: 4, speed: 5.2, keep: 5.4,
  rest: [[0.55, 1.1], [0.35, 0.8]], phases: [0.6, 0.25], recoil: 1.6, broken: 3.8,
  lines: { wake: 'It sings of the ones who did not come up.', phase: 'It sings of you.', end: 'It is quiet in the cage.' },
  attacks: [
    { id: 'flurry', from: 0, to: 5.4, weight: 3, end: 2.6, aim: [{ until: 0.5, rate: 5.5 }, { until: 1.5, rate: 3.5 }], drive: [{ from: 0.4, to: 0.62, speed: 6 }, { from: 0.8, to: 1.5, speed: 4 }], blows: [cut(0.62, 'right', 4.6, 11, 9, { push: 1 }), cut(0.92, 'left', 4.6, 11, 9, { push: 1 }), cut(1.5, 'right', 4.8, 16, 18, { push: 5 })] },
    { id: 'quills', from: 4, to: 18, weight: 4, end: 2.7, aim: [{ until: 1.9, rate: 5 }], blows: [bolt(0.7, 10, 19), bolt(1, 10, 19), bolt(1.3, 10, 19), bolt(1.9, 13, 19)] },
    { id: 'stoop', from: 4, to: 15, weight: 4, end: 1.9, aim: [{ until: 0.65, rate: 6 }], drive: [{ from: 0.65, to: 0.92, speed: 19 }], blows: [thrust(0.9, 5, 18, 20)] },
    { id: 'shriek', from: 0, to: 9, weight: 2, end: 2.8, aim: [{ until: 0.6, rate: 3 }], blows: [ring(0.95, 9, 16, 11), ring(1.45, 9, 16, 11)] },
    { id: 'dirge', from: 0, to: 6, weight: 4, phase: 1, end: 3.7, aim: [{ until: 0.5, rate: 5.5 }, { until: 2.5, rate: 3.5 }], drive: [{ from: 0.4, to: 0.62, speed: 6 }, { from: 0.8, to: 1.9, speed: 3.4 }, { from: 2.35, to: 2.6, speed: 12 }], blows: [cut(0.62, 'right', 4.6, 10, 8, { push: 1 }), cut(0.92, 'left', 4.6, 10, 8, { push: 1 }), cut(1.22, 'right', 4.6, 10, 8, { push: 1 }), cut(1.75, 'left', 4.6, 12, 10, { push: 1 }), thrust(2.58, 5.4, 18, 20)] },
  ],
}

/** All the ash there is, was. It burns still, and it gives its fire away. */
export const pyre: FoeKind = {
  id: 'pyre', name: 'The Pyre', boss: true, model: 'censer', size: 2.2, tint: [1.2, 0.75, 0.6],
  hp: 1640, posture: 190, radius: 1.05, height: 4, speed: 3.6, keep: 4.8,
  rest: [[0.7, 1.3], [0.45, 0.9]], phases: [0.6, 0.3], recoil: 1.8, broken: 4,
  lines: { wake: 'Come closer. Everyone is cold.', phase: 'Closer.', end: 'Oh. It is cold.' },
  attacks: [
    { id: 'swing', from: 0, to: 5.8, weight: 3, end: 2.9, aim: [{ until: 0.6, rate: 4.5 }, { until: 1.7, rate: 2.6 }], drive: [{ from: 0.55, to: 0.8, speed: 5 }, { from: 1.1, to: 1.35, speed: 4 }, { from: 1.7, to: 1.95, speed: 4 }], blows: [cut(0.8, 'right', 5, 13, 11, { push: 1 }), cut(1.35, 'left', 5, 13, 11, { push: 1 }), over(1.95, 3.1, 2, 21, 22)] },
    { id: 'breath', from: 0, to: 4.6, weight: 3, end: 2.2, aim: [{ until: 0.6, rate: 3 }], blows: [{ t: 1.05, for: 0.12, by: 'stamp', shape: { type: 'disc', z: 0, r: 5.2 }, damage: 24, posture: 0, red: true, push: 9 }] },
    { id: 'embers', from: 4.5, to: 18, weight: 3, end: 2.8, aim: [{ until: 1.9, rate: 4.5 }], blows: [bolt(0.8, 12, 14), bolt(1.35, 12, 14), bolt(1.9, 12, 14)] },
    { id: 'blaze', from: 4.5, to: 15, weight: 3, end: 2.7, aim: [{ until: 0.8, rate: 4.5 }], drive: [{ from: 0.9, to: 1.5, speed: 15 }], blows: [ram(0.92, 0.6, 1.5, 21)] },
    { id: 'kindle', from: 0, to: 13, weight: 3, phase: 1, end: 3.5, aim: [{ until: 0.8, rate: 3.5 }], blows: [ring(1, 11, 15, 9), ring(1.55, 11, 15, 9), ring(2.1, 11, 15, 9)] },
  ],
}

/** He keeps the time of a march that has not ended. Listen first; every string comes in the time he rings. */
export const marshal: FoeKind = {
  id: 'marshal', name: 'The Marshal of the Dead', boss: true, model: 'crier', size: 1.6, tint: [0.8, 0.82, 0.95],
  hp: 1800, posture: 210, radius: 1.05, height: 4.1, speed: 3.8, keep: 4.6,
  rest: [[0.6, 1.1], [0.4, 0.8]], phases: [0.6, 0.3], recoil: 1.8, broken: 4,
  lines: { wake: 'You are out of step.', phase: 'Keep the time.', end: 'Fall out.' },
  attacks: [
    { id: 'march', from: 0, to: 6, weight: 3, end: 3.8, call: [0.3, 0.75, 1.2], aim: [{ until: 1.6, rate: 4 }, { until: 2.7, rate: 2.6 }], drive: [{ from: 1.5, to: 1.75, speed: 5 }, { from: 2.05, to: 2.2, speed: 4 }, { from: 2.45, to: 2.65, speed: 4 }], blows: [cut(1.75, 'right', 5, 14, 12, { push: 1 }), cut(2.2, 'left', 5, 14, 12, { push: 1 }), over(2.65, 3.1, 1.9, 21, 22)] },
    { id: 'halt', from: 0, to: 6, weight: 3, end: 3.9, call: [0.3, 0.6, 1.5], aim: [{ until: 1.8, rate: 4 }, { until: 3, rate: 2.6 }], drive: [{ from: 1.7, to: 1.9, speed: 5 }, { from: 2.05, to: 2.2, speed: 4 }, { from: 2.9, to: 3.1, speed: 5 }], blows: [cut(1.9, 'right', 5, 13, 11, { push: 1 }), cut(2.2, 'left', 5, 13, 11, { push: 1 }), over(3.1, 3.1, 1.9, 22, 24)] },
    { id: 'pike', from: 4, to: 15, weight: 4, end: 2, aim: [{ until: 0.7, rate: 5.5 }], drive: [{ from: 0.7, to: 0.98, speed: 18 }], blows: [thrust(0.96, 5.4, 19, 20)] },
    { id: 'dress', from: 0, to: 12, weight: 2, end: 2.8, aim: [{ until: 0.7, rate: 3.5 }], blows: [ring(1.05, 11, 17, 10)] },
    { id: 'quickstep', from: 0, to: 6, weight: 4, phase: 1, end: 4.6, call: [0.3, 0.6, 0.9, 1.2, 1.7], aim: [{ until: 2, rate: 4 }, { until: 3.5, rate: 2.8 }], drive: [{ from: 1.9, to: 2.1, speed: 5 }, { from: 2.2, to: 3, speed: 3 }, { from: 3.3, to: 3.5, speed: 5 }], blows: [cut(2.1, 'right', 5, 12, 9, { push: 1 }), cut(2.4, 'left', 5, 12, 9, { push: 1 }), cut(2.7, 'right', 5, 12, 9, { push: 1 }), cut(3, 'left', 5, 12, 9, { push: 1 }), over(3.5, 3.1, 1.9, 22, 24)] },
  ],
}

/** He rings by running under the bells. They swing through his whole floor, and do not care who is there: he can be led into them. */
export const carillonneur: FoeKind = {
  id: 'carillonneur', name: 'The Carillonneur', boss: true, size: 1,
  hp: 1180, posture: 150, radius: 0.85, height: 3.6, speed: 4.2, keep: 5,
  rest: [[0.8, 1.5], [0.55, 1.1]], phases: [0.5], recoil: 1.7, broken: 3.8,
  lines: { wake: 'Mind the bells. They have never minded me.', phase: 'Now all of them!', end: 'Listen... they are still in time.' },
  attacks: [
    { id: 'changes', from: 0, to: 5.2, weight: 4, end: 2.8, aim: [{ until: 0.55, rate: 5 }, { until: 1.6, rate: 3 }], drive: [{ from: 0.5, to: 0.75, speed: 5 }, { from: 1, to: 1.2, speed: 4 }, { from: 1.55, to: 1.8, speed: 5 }], blows: [cut(0.75, 'right', 4.5, 11, 11, { push: 1 }), cut(1.2, 'left', 4.5, 11, 11, { push: 1 }), over(1.8, 2.8, 1.8, 17, 20)] },
    { id: 'swing', from: 4, to: 15, weight: 4, end: 2.1, aim: [{ until: 0.75, rate: 5 }], drive: [{ from: 0.75, to: 1.05, speed: 17 }], blows: [cut(1.02, 'left', 4.6, 16, 20, { push: 6 })] },
    { id: 'toll', from: 0, to: 9, weight: 2, end: 2.4, aim: [{ until: 0.8, rate: 3 }], blows: [ring(1.1, 9, 15, 9)] },
    { id: 'peal', from: 0, to: 5.4, weight: 4, phase: 1, end: 3.7, aim: [{ until: 0.55, rate: 5 }, { until: 2.4, rate: 3 }], drive: [{ from: 0.45, to: 0.7, speed: 5 }, { from: 0.9, to: 1.9, speed: 3.4 }, { from: 2.35, to: 2.6, speed: 7 }], blows: [cut(0.7, 'right', 4.5, 10, 9, { push: 1 }), cut(1.1, 'left', 4.5, 10, 9, { push: 1 }), cut(1.5, 'right', 4.5, 10, 9, { push: 1 }), cut(1.9, 'left', 4.5, 10, 9, { push: 1 }), over(2.6, 2.9, 1.9, 18, 20)] },
  ],
}

/** His pole reaches everything but the place beside him. */
export const ferryman: FoeKind = {
  id: 'ferryman', name: 'The Ferryman', boss: true, size: 1,
  hp: 1240, posture: 158, radius: 0.85, height: 4.1, speed: 3.4, keep: 7,
  rest: [[0.7, 1.4], [0.45, 0.95]], phases: [0.55], recoil: 1.8, broken: 4,
  lines: { wake: 'One coin. No? Then you will row.', phase: 'Row!', end: 'Who will take me over?' },
  attacks: [
    { id: 'sweep', from: 3.4, to: 8.4, weight: 4, end: 2.9, aim: [{ until: 0.9, rate: 3.6 }, { until: 1.7, rate: 2.2 }], drive: [{ from: 0.85, to: 1.1, speed: 4 }, { from: 1.65, to: 1.9, speed: 4 }], blows: [cut(1.1, 'right', 7.6, 15, 14, { push: 2 }), cut(1.9, 'left', 7.6, 18, 20, { push: 6 })] },
    { id: 'sound', from: 4, to: 11, weight: 3, end: 2.7, aim: [{ until: 0.7, rate: 4.5 }, { until: 1.4, rate: 3 }], drive: [{ from: 0.6, to: 0.85, speed: 5 }, { from: 1.35, to: 1.6, speed: 7 }], blows: [thrust(0.85, 8.4, 14, 14, { push: 1 }), thrust(1.6, 9, 17, 18)] },
    { id: 'moor', from: 4, to: 9, weight: 2, end: 2.6, aim: [{ until: 1.1, rate: 3.4 }], blows: [over(1.35, 5.8, 2.2, 23, 26), ring(1.7, 6, 14, 9)] },
    // Beside him there is only this: he pushes off, and the reach is his again.
    { id: 'pushoff', from: 0, to: 3.6, weight: 4, end: 2, aim: [{ until: 0.75, rate: 3.4 }], drive: [{ from: 1.05, to: 1.4, speed: -14 }], blows: [cut(0.95, 'left', 3.6, 11, 16, { push: 7 })] },
    { id: 'crossing', from: 0, to: 9, weight: 4, phase: 1, end: 4.1, aim: [{ until: 0.9, rate: 3.8 }, { until: 2.9, rate: 2.4 }], drive: [{ from: 0.85, to: 1.1, speed: 5 }, { from: 1.55, to: 1.75, speed: 4 }, { from: 2.2, to: 2.4, speed: 4 }, { from: 2.85, to: 3.1, speed: 8 }], blows: [cut(1.1, 'right', 7.6, 13, 11, { push: 1 }), cut(1.75, 'left', 7.6, 13, 11, { push: 1 }), cut(2.4, 'right', 7.6, 13, 11, { push: 1 }), thrust(3.1, 9, 21, 22)] },
  ],
}

/** Three smiths at one anvil. They strike in turn, as smiths do; with one gone, the others keep his time as well. */
const smith: Pick<FoeKind, 'boss' | 'model' | 'radius' | 'height' | 'phases' | 'recoil' | 'broken'> = { boss: true, model: 'hammer', radius: 0.85, height: 3, phases: [0.5], recoil: 1.8, broken: 3.6 }
export const firsthammer: FoeKind = {
  ...smith, id: 'firsthammer', name: 'First Hammer', size: 1.12, tint: [1.3, 0.75, 0.55], hp: 520, posture: 110, speed: 3.2, keep: 4.2, rest: [[0.9, 1.6], [0.5, 1]],
  lines: { wake: 'One.', phase: 'Faster.', end: 'One...' },
  attacks: [
    { id: 'one', from: 0, to: 5.4, weight: 4, end: 2.4, aim: [{ until: 0.9, rate: 3.6 }], drive: [{ from: 0.85, to: 1.15, speed: 6 }], blows: [over(1.15, 2.7, 1.7, 21, 30)] },
    { id: 'upset', from: 0, to: 5, weight: 3, phase: 1, end: 2.9, aim: [{ until: 0.75, rate: 4 }, { until: 1.35, rate: 2.6 }], drive: [{ from: 0.7, to: 0.95, speed: 5 }, { from: 1.35, to: 1.55, speed: 5 }], blows: [over(0.95, 2.6, 1.7, 16, 16, { push: 1 }), over(1.55, 2.7, 1.8, 20, 24)] },
  ],
}
export const secondhammer: FoeKind = {
  ...smith, id: 'secondhammer', name: 'Second Hammer', size: 1.04, tint: [0.7, 0.9, 1.25], hp: 450, posture: 96, speed: 3.8, keep: 4.6, rest: [[0.8, 1.5], [0.45, 0.9]],
  lines: { wake: 'Two.', phase: 'Faster!', end: 'Two...' },
  attacks: [
    { id: 'two', from: 0, to: 5.2, weight: 4, end: 2.4, aim: [{ until: 0.6, rate: 4.6 }, { until: 1.05, rate: 3 }], drive: [{ from: 0.55, to: 0.8, speed: 5 }, { from: 1.05, to: 1.25, speed: 5 }], blows: [cut(0.8, 'right', 4.2, 13, 14, { push: 1 }), cut(1.25, 'left', 4.2, 15, 18, { push: 5 })] },
    { id: 'draw', from: 4, to: 12, weight: 3, end: 2.3, aim: [{ until: 0.8, rate: 4.6 }], drive: [{ from: 0.9, to: 1.35, speed: 14 }], blows: [ram(0.92, 0.42, 1.3, 19)] },
  ],
}
export const thirdhammer: FoeKind = {
  ...smith, id: 'thirdhammer', name: 'Third Hammer', size: 1.24, tint: [0.9, 0.85, 0.6], hp: 580, posture: 124, speed: 2.7, keep: 5, rest: [[1.1, 2], [0.7, 1.3]],
  lines: { wake: 'And three.', phase: 'Hotter.', end: 'Who has the time?' },
  attacks: [
    { id: 'three', from: 0, to: 6.6, weight: 4, end: 3, aim: [{ until: 1.35, rate: 3 }], drive: [{ from: 1.3, to: 1.6, speed: 6 }], blows: [over(1.6, 3, 2, 26, 36, { push: 4 }), ring(1.95, 6, 14, 9)] },
    { id: 'bend', from: 0, to: 5, weight: 2, end: 2.5, aim: [{ until: 0.8, rate: 3.6 }], drive: [{ from: 0.8, to: 1.05, speed: 4 }], blows: [cut(1.05, 'left', 4.4, 17, 22, { push: 7 })] },
  ],
}

/** It mined this floor long before you came. What goes off under you goes off under it too. */
export const shotfirer: FoeKind = {
  id: 'shotfirer', name: 'The Shotfirer', boss: true, size: 1,
  hp: 1640, posture: 186, radius: 0.95, height: 3.5, speed: 3.9, keep: 6,
  rest: [[0.6, 1.2], [0.4, 0.85]], phases: [0.55], recoil: 1.8, broken: 4,
  lines: { wake: 'Fire in the hole.', phase: 'All of it. Light all of it!', end: 'Was that... the last one?' },
  attacks: [
    { id: 'charges', from: 4, to: 18, weight: 4, end: 2.7, aim: [{ until: 1.9, rate: 5 }], blows: [bolt(0.8, 14, 13), bolt(1.35, 14, 13), bolt(1.9, 16, 17)] },
    { id: 'tamp', from: 0, to: 5.6, weight: 4, end: 2.9, aim: [{ until: 0.65, rate: 4.4 }, { until: 1.7, rate: 2.8 }], drive: [{ from: 0.6, to: 0.85, speed: 5 }, { from: 1.65, to: 1.9, speed: 6 }], blows: [cut(0.85, 'right', 4.7, 13, 12, { push: 1 }), cut(1.25, 'left', 4.7, 13, 12, { push: 1 }), over(1.9, 2.9, 1.9, 22, 24)] },
    { id: 'shortfuse', from: 0, to: 4.6, weight: 3, end: 2.3, aim: [{ until: 0.7, rate: 3 }], drive: [{ from: 1.15, to: 1.45, speed: -12 }], blows: [{ t: 1.05, for: 0.12, by: 'stamp', shape: { type: 'disc', z: 0, r: 4.8 }, damage: 23, posture: 0, red: true, push: 9 }] },
    { id: 'drill', from: 4, to: 14, weight: 3, end: 2, aim: [{ until: 0.75, rate: 5 }], drive: [{ from: 0.75, to: 1.02, speed: 17 }], blows: [thrust(1, 5.2, 19, 20)] },
    { id: 'fullface', from: 0, to: 13, weight: 3, phase: 1, end: 3.6, aim: [{ until: 0.8, rate: 4 }, { until: 2.3, rate: 3 }], drive: [{ from: 2.2, to: 2.5, speed: 10 }], blows: [ring(1, 11, 16, 10), ring(1.5, 11, 16, 10), over(2.5, 3, 2, 23, 24)] },
  ],
}

/** The first who went down after the bell. It fights the way you do, and has had longer to learn. */
export const forerunner: FoeKind = {
  id: 'forerunner', name: 'The One Before You', boss: true, size: 1.28,
  hp: 1720, posture: 196, radius: 0.6, height: 2.6, speed: 5, keep: 4.2, parry: { after: 5, answer: 'riposte' },
  rest: [[0.5, 1], [0.35, 0.75]], phases: [0.6, 0.3], recoil: 1.5, broken: 3.8,
  lines: { wake: 'I heard it fall, too.', phase: 'I got this far.', end: 'Then go on. Further than me.' },
  attacks: [
    { id: 'string', from: 0, to: 4.6, weight: 4, end: 2.8, aim: [{ until: 0.4, rate: 5.8 }, { until: 1.75, rate: 3.2 }], drive: [{ from: 0.35, to: 0.55, speed: 7 }, { from: 0.72, to: 1.3, speed: 4 }, { from: 1.65, to: 1.85, speed: 8 }], blows: [cut(0.55, 'right', 3.8, 12, 9, { push: 1 }), cut(0.88, 'left', 3.8, 12, 9, { push: 1 }), cut(1.24, 'right', 3.8, 12, 9, { push: 1 }), over(1.85, 2.5, 1.6, 20, 20)] },
    { id: 'fallingstep', from: 3.5, to: 13, weight: 4, end: 1.8, aim: [{ until: 0.6, rate: 6 }], drive: [{ from: 0.6, to: 0.88, speed: 20 }], blows: [thrust(0.86, 4.6, 19, 20)] },
    { id: 'heavy', from: 0, to: 4.6, weight: 3, end: 2.5, aim: [{ until: 1.3, rate: 4 }], drive: [{ from: 1.25, to: 1.5, speed: 8 }], blows: [over(1.5, 2.7, 1.7, 26, 28)] },
    { id: 'thetoll', from: 0, to: 8, weight: 2, end: 2.4, aim: [{ until: 0.7, rate: 3.5 }], blows: [ring(0.95, 9, 17, 11)] },
    { id: 'riposte', from: 0, to: 0, weight: 0, end: 1.7, aim: [{ until: 0.4, rate: 6 }], drive: [{ from: 0.35, to: 0.54, speed: 8 }], blows: [thrust(0.56, 4.2, 18, 14, { push: 1 }), cut(0.95, 'left', 3.9, 17, 18)] },
    { id: 'everything', from: 0, to: 5, weight: 4, phase: 1, end: 3.8, aim: [{ until: 0.4, rate: 5.8 }, { until: 2.5, rate: 3.4 }], drive: [{ from: 0.35, to: 0.55, speed: 7 }, { from: 0.72, to: 1.6, speed: 4 }, { from: 2.4, to: 2.65, speed: 14 }], blows: [cut(0.55, 'right', 3.8, 11, 8, { push: 1 }), cut(0.84, 'left', 3.8, 11, 8, { push: 1 }), cut(1.13, 'right', 3.8, 11, 8, { push: 1 }), cut(1.58, 'left', 3.8, 13, 10, { push: 1 }), thrust(2.63, 5, 21, 22)] },
  ],
}
