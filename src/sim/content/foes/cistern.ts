import type { Attack, FoeKind } from '../../types.ts'

/** How long the Canon takes to come up out of the water at the start of every attack. */
const UP = 0.5
const under = [{ from: 0, to: UP, speed: 0 }]

/**
 * The Drowned Canon is only there when he strikes: between attacks he is under the water, where nothing reaches him.
 * His light and the rings say where. Deflecting the blow he rises with strands him.
 */
export const canon: FoeKind = {
  id: 'canon', name: 'The Drowned Canon', boss: true, hides: true,
  hp: 1640, posture: 250, radius: 1.35, height: 5.4, speed: 4.4, keep: 5,
  rest: [[0.7, 1.4], [0.4, 0.9]], phases: [0.55], recoil: 1.8, broken: 4.4,
  lines: { wake: 'Kneel. The water is only cold at first.', phase: 'Put out the lights.', end: 'It was never deep.' },
  attacks: [
    {
      id: 'crook', from: 0, to: 6.4, weight: 3, end: 2.05, under,
      aim: [{ until: 0.95, rate: 3.4 }], drive: [{ from: 0.75, to: 1.15, speed: 4.5 }],
      blows: [{ t: 1.15, for: 0.1, shape: { type: 'arc', r: 5.5, half: 1.5 }, damage: 21, posture: 18, push: 5 }],
    },
    {
      // The third is held back, longer than the first two promise.
      id: 'litany', from: 0, to: 6.6, weight: 4, end: 3.6, under,
      aim: [{ until: 0.95, rate: 3.4 }, { until: 2.7, rate: 1.9 }],
      drive: [{ from: 0.75, to: 1.15, speed: 4 }, { from: 1.4, to: 1.7, speed: 4 }, { from: 2.45, to: 2.75, speed: 6 }],
      blows: [
        { t: 1.15, for: 0.1, shape: { type: 'arc', r: 5.3, half: 1.5 }, damage: 18, posture: 12, push: 3 },
        { t: 1.7, for: 0.1, shape: { type: 'arc', r: 5.3, half: 1.5 }, damage: 18, posture: 12, push: 3 },
        { t: 2.75, for: 0.1, shape: { type: 'arc', r: 5.8, half: 1.5 }, damage: 27, posture: 22, push: 6 },
      ],
    },
    {
      id: 'amen', from: 1.5, to: 6.6, weight: 3, end: 2.35, under,
      aim: [{ until: 1.2, rate: 3 }], drive: [{ from: 1.0, to: 1.35, speed: 4 }],
      blows: [{ t: 1.4, for: 0.08, shape: { type: 'disc', z: 3.4, r: 2.1 }, damage: 32, posture: 26, push: 6 }],
    },
    {
      id: 'rise', from: 0, to: 30, weight: 6, end: 2.75, recoil: 3,
      under: [{ from: 0, to: 1.72, speed: 9 }], aim: [{ until: 1.6, rate: 6 }],
      blows: [{ t: 1.8, for: 0.1, shape: { type: 'disc', z: 2, r: 2.8 }, damage: 30, posture: 34, push: 7 }],
    },
    {
      // The hook of his crozier goes out along the water and drags back whoever it finds.
      id: 'gather', from: 5, to: 14, weight: 4, end: 2.95, under,
      aim: [{ until: 1.05, rate: 4 }],
      blows: [
        { t: 1.2, for: 0.16, shape: { type: 'lane', length: 13, half: 0.8 }, damage: 19, posture: 14, push: -7 },
        { t: 2.1, for: 0.1, shape: { type: 'arc', r: 5.4, half: 1.5 }, damage: 23, posture: 20, push: 6 },
      ],
    },
    {
      id: 'tide', from: 0, to: 12, weight: 2, end: 2.6, under,
      aim: [{ until: 0.9, rate: 2.5 }],
      blows: [{ t: 1.35, for: 1.2, shape: { type: 'wave', z: 0, speed: 10, max: 12, width: 0.9 }, damage: 26, posture: 0, red: true, push: 7 }],
    },
    {
      // Up, under, up, under, up.
      id: 'vespers', from: 0, to: 30, weight: 6, phase: 1, end: 5.5, recoil: 3,
      under: [{ from: 0, to: 1.42, speed: 9 }, { from: 2.05, to: 3.02, speed: 9 }, { from: 3.6, to: 4.42, speed: 9 }],
      aim: [{ until: 1.3, rate: 6 }, { until: 2.0, rate: 0 }, { until: 2.9, rate: 6 }, { until: 3.6, rate: 0 }, { until: 4.3, rate: 6 }],
      blows: [
        { t: 1.5, for: 0.1, shape: { type: 'disc', z: 2, r: 2.8 }, damage: 23, posture: 14, push: 3 },
        { t: 3.1, for: 0.1, shape: { type: 'disc', z: 2, r: 2.8 }, damage: 23, posture: 14, push: 3 },
        { t: 4.5, for: 0.1, shape: { type: 'disc', z: 2, r: 2.8 }, damage: 32, posture: 34, push: 7 },
      ],
    },
    {
      id: 'dirge', from: 0, to: 7, weight: 4, phase: 1, end: 3.95, under,
      aim: [{ until: 0.95, rate: 3.6 }, { until: 3.0, rate: 2 }],
      drive: [{ from: 0.75, to: 2.0, speed: 2.4 }, { from: 2.7, to: 3.1, speed: 5 }],
      blows: [
        { t: 1.15, for: 0.1, shape: { type: 'arc', r: 5.3, half: 1.5 }, damage: 15, posture: 10, push: 2 },
        { t: 1.5, for: 0.1, shape: { type: 'arc', r: 5.3, half: 1.5 }, damage: 15, posture: 10, push: 2 },
        { t: 2.1, for: 0.1, shape: { type: 'arc', r: 5.3, half: 1.5 }, damage: 18, posture: 12, push: 2 },
        { t: 3.1, for: 0.08, shape: { type: 'disc', z: 3.2, r: 2.4 }, damage: 32, posture: 26, push: 7 },
      ],
    },
  ],
}

const lurk: Attack = {
  id: 'lurk', from: 3, to: 12, weight: 4, end: 2.6, recoil: 2,
  under: [{ from: 0.4, to: 1.32, speed: 8 }], aim: [{ until: 1.2, rate: 8 }],
  blows: [{ t: 1.4, for: 0.08, shape: { type: 'disc', z: 1.4, r: 1.7 }, damage: 22, posture: 22, push: 4 }],
}

/** Teaches the Canon's rise: it goes under too, and where the rings are is where it comes up. */
export const eeler: FoeKind = {
  id: 'eeler', name: 'Eeler', boss: false,
  hp: 115, posture: 46, radius: 0.5, height: 2.1, speed: 3.6, keep: 4.2,
  rest: [[0.7, 1.5]], phases: [], recoil: 1.2, broken: 3,
  attacks: [
    lurk,
    {
      id: 'gaff', from: 0, to: 4, weight: 2, end: 1.6,
      aim: [{ until: 0.55, rate: 5 }], drive: [{ from: 0.45, to: 0.7, speed: 5 }],
      blows: [{ t: 0.7, for: 0.08, shape: { type: 'arc', r: 3.2, half: 1.3 }, damage: 18, posture: 15, push: 3 }],
    },
    {
      id: 'barb', from: 0, to: 4.4, weight: 3, end: 2.5,
      aim: [{ until: 0.5, rate: 5 }, { until: 1.35, rate: 2.5 }],
      drive: [{ from: 0.4, to: 0.65, speed: 5 }, { from: 1.25, to: 1.45, speed: 6 }],
      blows: [
        { t: 0.65, for: 0.08, shape: { type: 'arc', r: 3.2, half: 1.3 }, damage: 15, posture: 12, push: 2 },
        { t: 1.45, for: 0.08, shape: { type: 'lane', length: 3.7, half: 0.6 }, damage: 20, posture: 18, push: 4 },
      ],
    },
  ],
}

/** Teaches the held blow: everything it does is later than it looks. */
export const fontbearer: FoeKind = {
  id: 'fontbearer', name: 'Fontbearer', boss: false,
  hp: 210, posture: 78, radius: 0.75, height: 2.7, speed: 2.3, keep: 3.6,
  rest: [[0.9, 1.8]], phases: [], recoil: 1.6, broken: 3.4,
  attacks: [
    {
      id: 'baptise', from: 0, to: 4.6, weight: 3, end: 2.6,
      aim: [{ until: 1.2, rate: 3.2 }], drive: [{ from: 1.1, to: 1.4, speed: 4.5 }],
      blows: [{ t: 1.45, for: 0.08, shape: { type: 'disc', z: 2.4, r: 1.6 }, damage: 32, posture: 28, push: 5 }],
    },
    {
      id: 'pour', from: 0, to: 4, weight: 3, end: 2.6,
      aim: [{ until: 0.6, rate: 4 }, { until: 1.5, rate: 2 }], drive: [{ from: 0.55, to: 0.85, speed: 3 }, { from: 1.4, to: 1.65, speed: 4 }],
      blows: [
        { t: 0.85, for: 0.1, shape: { type: 'arc', r: 3.5, half: 1.5 }, damage: 18, posture: 14, push: 3 },
        { t: 1.65, for: 0.1, shape: { type: 'arc', r: 3.6, half: 1.5 }, damage: 22, posture: 20, push: 5 },
      ],
    },
    {
      id: 'drag', from: 2.5, to: 9, weight: 2, end: 2.3,
      aim: [{ until: 0.85, rate: 4 }],
      blows: [{ t: 1.05, for: 0.3, shape: { type: 'lane', length: 9, half: 1 }, damage: 25, posture: 0, red: true, push: 6 }],
    },
  ],
}
