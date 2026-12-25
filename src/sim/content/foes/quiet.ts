import type { FoeKind } from '../../types.ts'

/**
 * Knell tolled for everyone who ever fell in the tower. It has a bell for a head: every string is rung on it first, and
 * then struck in the same time (`call`). It fights in three parts, one for each toll, and each part is a floor above:
 * hold and deflect; only there when it strikes; every blow twice.
 */
export const knell: FoeKind = {
  id: 'knell', name: 'Knell', boss: true,
  hp: 2300, posture: 400, radius: 1.15, height: 5.2, speed: 3.8, keep: 4.6,
  rest: [[0.5, 1.0], [0.4, 0.8], [0.3, 0.65]], phases: [0.68, 0.34], recoil: 2, broken: 4.4,
  lines: { wake: 'You are the one I keep ringing for.', phase: 'Again.', end: 'Who will ring for me?' },
  attacks: [
    {
      id: 'pair', from: 0, to: 6.4, weight: 4, end: 2.9, call: [0.35, 0.8],
      aim: [{ until: 1.4, rate: 3.6 }, { until: 2.0, rate: 2 }], drive: [{ from: 1.3, to: 1.55, speed: 6 }, { from: 1.8, to: 1.95, speed: 5 }],
      blows: [
        { t: 1.55, for: 0.1, shape: { type: 'arc', r: 5.4, half: 1.5 }, damage: 23, posture: 14, push: 1 },
        { t: 2.0, for: 0.1, shape: { type: 'arc', r: 5.4, half: 1.5 }, damage: 28, posture: 22, push: 5 },
      ],
    },
    {
      // Two quick, and one that waits.
      id: 'late', from: 0, to: 6.4, weight: 4, end: 3.9, call: [0.3, 0.65, 1.35],
      aim: [{ until: 1.6, rate: 3.6 }, { until: 2.8, rate: 2 }], drive: [{ from: 1.5, to: 1.75, speed: 6 }, { from: 1.95, to: 2.1, speed: 4 }, { from: 2.6, to: 2.8, speed: 6 }],
      blows: [
        { t: 1.75, for: 0.1, shape: { type: 'arc', r: 5.4, half: 1.5 }, damage: 21, posture: 12, push: 1 },
        { t: 2.1, for: 0.1, shape: { type: 'arc', r: 5.4, half: 1.5 }, damage: 21, posture: 12, push: 1 },
        { t: 2.8, for: 0.08, shape: { type: 'disc', z: 3.4, r: 2.3 }, damage: 33, posture: 26, push: 6 },
      ],
    },
    {
      id: 'stride', from: 6, to: 15, weight: 6, end: 2.4,
      aim: [{ until: 1.1, rate: 4.5 }], drive: [{ from: 0.85, to: 1.25, speed: 16 }],
      blows: [{ t: 1.25, for: 0.1, shape: { type: 'arc', r: 5.2, half: 1.4 }, damage: 29, posture: 22, push: 5 }],
    },
    {
      // Nothing is rung for this one. It is only red.
      id: 'reap', from: 0, to: 6.5, weight: 2, end: 2.5,
      aim: [{ until: 1.0, rate: 3 }],
      blows: [{ t: 1.25, for: 0.12, shape: { type: 'arc', r: 6.2, half: 2.2 }, damage: 30, posture: 0, red: true, push: 7 }],
    },
    {
      id: 'grave', from: 0, to: 15, weight: 5, phase: 1, upTo: 1, end: 2.9, under: [{ from: 0.45, to: 1.6, speed: 10 }],
      aim: [{ until: 1.8, rate: 7 }],
      blows: [{ t: 1.9, for: 0.1, shape: { type: 'disc', z: 2, r: 2.9 }, damage: 32, posture: 28, push: 6 }],
    },
    {
      // Heard from under the ash: twice it is rung, and twice it comes up.
      id: 'graves', from: 0, to: 15, weight: 4, phase: 1, end: 4.9, call: [0.55, 1.85], recoil: 2.6,
      under: [{ from: 0.45, to: 1.6, speed: 10 }, { from: 2.35, to: 2.95, speed: 12 }],
      aim: [{ until: 1.8, rate: 7 }, { until: 2.3, rate: 0 }, { until: 3.1, rate: 9 }],
      blows: [
        { t: 1.9, for: 0.1, shape: { type: 'disc', z: 2, r: 2.9 }, damage: 26, posture: 20, push: 2 },
        { t: 3.2, for: 0.1, shape: { type: 'disc', z: 2, r: 2.9 }, damage: 32, posture: 28, push: 6 },
      ],
    },
    {
      // Three rings on the ground, in the time they were rung.
      id: 'pealing', from: 0, to: 13, weight: 2, phase: 1, end: 4.2, call: [0.3, 0.7, 1.35],
      aim: [{ until: 1.4, rate: 2.5 }],
      blows: [
        { t: 1.8, for: 1.0, shape: { type: 'wave', z: 0.8, speed: 12, max: 12, width: 0.9 }, damage: 22, posture: 0, red: true, push: 4 },
        { t: 2.2, for: 1.0, shape: { type: 'wave', z: 0.8, speed: 12, max: 12, width: 0.9 }, damage: 22, posture: 0, red: true, push: 4 },
        { t: 2.85, for: 1.0, shape: { type: 'wave', z: 0.8, speed: 12, max: 12, width: 0.9 }, damage: 22, posture: 0, red: true, push: 6 },
      ],
    },
    {
      id: 'four', from: 0, to: 6.4, weight: 4, phase: 1, end: 4.4, call: [0.3, 0.62, 0.94, 1.6],
      aim: [{ until: 1.8, rate: 3.6 }, { until: 3.2, rate: 2.2 }], drive: [{ from: 1.7, to: 1.95, speed: 6 }, { from: 2.1, to: 2.27, speed: 4 }, { from: 2.42, to: 2.59, speed: 4 }, { from: 3.05, to: 3.25, speed: 6 }],
      blows: [
        { t: 1.95, for: 0.09, shape: { type: 'arc', r: 5.4, half: 1.5 }, damage: 18, posture: 10, push: 1 },
        { t: 2.27, for: 0.09, shape: { type: 'arc', r: 5.4, half: 1.5 }, damage: 18, posture: 10, push: 1 },
        { t: 2.59, for: 0.09, shape: { type: 'arc', r: 5.4, half: 1.5 }, damage: 18, posture: 10, push: 1 },
        { t: 3.25, for: 0.08, shape: { type: 'disc', z: 3.4, r: 2.3 }, damage: 33, posture: 26, push: 6 },
      ],
    },
    {
      // One blow, struck three times: it, and the two it was before.
      id: 'three', from: 0, to: 6.4, weight: 5, phase: 2, end: 3.7, echo: [0.6, 1.2],
      aim: [{ until: 1.05, rate: 3.6 }, { until: 2.2, rate: 1.2 }], drive: [{ from: 0.9, to: 1.15, speed: 6 }, { from: 1.3, to: 1.7, speed: -5 }],
      blows: [
        { t: 1.15, for: 0.08, shape: { type: 'disc', z: 3.3, r: 2.3 }, damage: 23, posture: 14, push: 1 },
        { t: 1.75, for: 0.08, echo: true, shape: { type: 'disc', z: 3.3, r: 2.3 }, damage: 23, posture: 14, push: 1 },
        { t: 2.35, for: 0.08, echo: true, shape: { type: 'disc', z: 3.3, r: 2.3 }, damage: 29, posture: 28, push: 7 },
      ],
    },
    {
      // Rung as a pair. The echo fills in the time between.
      id: 'answered', from: 0, to: 6.4, weight: 5, phase: 2, end: 4, call: [0.3, 1.1], echo: [0.4],
      aim: [{ until: 1.5, rate: 3.6 }, { until: 2.5, rate: 1.6 }], drive: [{ from: 1.4, to: 1.6, speed: 6 }, { from: 2.65, to: 2.9, speed: -5 }],
      blows: [
        { t: 1.6, for: 0.09, shape: { type: 'arc', r: 5.4, half: 1.5 }, damage: 21, posture: 12, push: 1 },
        { t: 2.0, for: 0.09, echo: true, shape: { type: 'arc', r: 5.4, half: 1.5 }, damage: 21, posture: 12, push: 1 },
        { t: 2.4, for: 0.09, shape: { type: 'arc', r: 5.4, half: 1.5 }, damage: 21, posture: 12, push: 1 },
        { t: 2.8, for: 0.09, echo: true, shape: { type: 'arc', r: 5.4, half: 1.5 }, damage: 28, posture: 28, push: 6 },
      ],
    },
  ],
}

/** Teaches the call: a dry little bell in its hand rings the time, and the hook on the pole keeps it. */
export const crier: FoeKind = {
  id: 'crier', name: 'Crier', boss: false,
  hp: 175, posture: 74, radius: 0.55, height: 2.5, speed: 3.4, keep: 3.4,
  rest: [[0.6, 1.2]], phases: [], recoil: 1.6, broken: 3.2,
  attacks: [
    {
      id: 'two', from: 0, to: 4.4, weight: 3, end: 2.5, call: [0.3, 0.75],
      aim: [{ until: 1.2, rate: 4 }, { until: 1.7, rate: 2.5 }], drive: [{ from: 1.1, to: 1.3, speed: 5 }, { from: 1.6, to: 1.75, speed: 4 }],
      blows: [
        { t: 1.3, for: 0.09, shape: { type: 'arc', r: 3.5, half: 1.4 }, damage: 15, posture: 13, push: 1 },
        { t: 1.75, for: 0.09, shape: { type: 'arc', r: 3.5, half: 1.4 }, damage: 18, posture: 20, push: 4 },
      ],
    },
    {
      id: 'hurried', from: 0, to: 4.4, weight: 3, end: 3, call: [0.3, 0.95, 1.25],
      aim: [{ until: 1.35, rate: 4 }, { until: 2.3, rate: 2.5 }], drive: [{ from: 1.25, to: 1.45, speed: 5 }, { from: 1.95, to: 2.1, speed: 4 }, { from: 2.25, to: 2.4, speed: 3 }],
      blows: [
        { t: 1.45, for: 0.09, shape: { type: 'arc', r: 3.5, half: 1.4 }, damage: 14, posture: 10, push: 1 },
        { t: 2.1, for: 0.09, shape: { type: 'arc', r: 3.5, half: 1.4 }, damage: 14, posture: 10, push: 1 },
        { t: 2.4, for: 0.09, shape: { type: 'arc', r: 3.5, half: 1.4 }, damage: 18, posture: 18, push: 4 },
      ],
    },
    {
      id: 'reach', from: 3, to: 8, weight: 3, end: 1.9,
      aim: [{ until: 0.65, rate: 5.5 }], drive: [{ from: 0.62, to: 0.9, speed: 12 }],
      blows: [{ t: 0.88, for: 0.08, shape: { type: 'lane', length: 3.9, half: 0.6 }, damage: 20, posture: 18, push: 4 }],
    },
  ],
}

/** Carries a coffin's lid, and digs for the rest: it goes under the ash with it, and hauls it through whoever is ahead. */
export const bearer: FoeKind = {
  id: 'bearer', name: 'Bearer', boss: false,
  hp: 230, posture: 92, radius: 0.75, height: 2.5, speed: 2.7, keep: 3.3,
  rest: [[0.7, 1.4]], phases: [], recoil: 1.7, broken: 3.2,
  attacks: [
    {
      id: 'lid', from: 0, to: 4.4, weight: 3, end: 2.3,
      aim: [{ until: 0.95, rate: 3.6 }], drive: [{ from: 0.85, to: 1.15, speed: 4 }],
      blows: [{ t: 1.15, for: 0.08, shape: { type: 'disc', z: 2.1, r: 1.6 }, damage: 25, posture: 26, push: 5 }],
    },
    {
      id: 'burrow', from: 2, to: 9, weight: 3, end: 2.8, under: [{ from: 0.4, to: 1.45, speed: 8 }],
      aim: [{ until: 1.6, rate: 7 }],
      blows: [{ t: 1.75, for: 0.1, shape: { type: 'disc', z: 1.3, r: 2 }, damage: 22, posture: 26, push: 5 }],
    },
    {
      id: 'haul', from: 3, to: 9, weight: 2, end: 2.5,
      aim: [{ until: 0.8, rate: 4 }], drive: [{ from: 0.95, to: 1.45, speed: 12 }],
      blows: [{ t: 1.0, for: 0.45, shape: { type: 'disc', z: 0.6, r: 1.2 }, damage: 23, posture: 0, red: true, push: 7 }],
    },
  ],
}
