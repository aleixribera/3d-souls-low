import type { FoeKind } from '../types.ts'

const SIDE = 1.5

/**
 * The Sexton swings like the bell he misses: slow, then in time, then too fast. Deflecting the last blow of a string
 * always opens him.
 */
const sexton: FoeKind = {
  id: 'sexton', name: 'The Sexton', boss: true,
  hp: 1600, posture: 225, radius: 1.2, height: 5.1, speed: 3.1, keep: 4.6,
  rest: [[0.75, 1.35], [0.4, 0.9]], phases: [0.55], recoil: 1.35, broken: 4,
  lines: { wake: 'I cannot hear it. Tell me that it rang.', phase: 'Louder.', end: 'There. I hear it.' },
  attacks: [
    {
      id: 'sweep', from: 0, to: 6.2, weight: 3, end: 1.75,
      aim: [{ until: 0.7, rate: 3.2 }], drive: [{ from: 0.55, to: 0.95, speed: 4 }],
      blows: [{ t: 0.9, for: 0.1, shape: { type: 'arc', r: 5.4, half: SIDE }, damage: 17, posture: 16, push: 5 }],
    },
    {
      id: 'pendulum', from: 0, to: 6.5, weight: 4, end: 3.2,
      aim: [{ until: 0.7, rate: 3.2 }, { until: 2.05, rate: 1.7 }],
      drive: [{ from: 0.6, to: 0.95, speed: 4 }, { from: 1.25, to: 1.55, speed: 4 }, { from: 1.85, to: 2.2, speed: 5 }],
      blows: [
        { t: 0.9, for: 0.1, shape: { type: 'arc', r: 5.2, half: SIDE }, damage: 15, posture: 12, push: 3 },
        { t: 1.55, for: 0.1, shape: { type: 'arc', r: 5.2, half: SIDE }, damage: 15, posture: 12, push: 3 },
        { t: 2.15, for: 0.1, shape: { type: 'arc', r: 5.6, half: SIDE }, damage: 20, posture: 18, push: 6 },
      ],
    },
    {
      id: 'slam', from: 1.5, to: 6.5, weight: 3, end: 2.3,
      aim: [{ until: 0.95, rate: 3 }], drive: [{ from: 0.8, to: 1.15, speed: 4 }],
      blows: [{ t: 1.2, for: 0.08, shape: { type: 'disc', z: 3.4, r: 2.1 }, damage: 28, posture: 26, push: 6 }],
    },
    {
      id: 'cast', from: 5.5, to: 14, weight: 5, end: 2.6,
      aim: [{ until: 0.85, rate: 4 }],
      blows: [
        { t: 1.0, for: 0.16, shape: { type: 'lane', length: 13, half: 0.75 }, damage: 18, posture: 14, push: 4 },
        { t: 1.75, for: 0.16, shape: { type: 'lane', length: 13, half: 0.9 }, damage: 16, posture: 16, push: -4 },
      ],
    },
    {
      id: 'charge', from: 4, to: 13, weight: 2, end: 2.3,
      aim: [{ until: 0.85, rate: 4 }, { until: 1.25, rate: 0.8 }], drive: [{ from: 0.95, to: 1.6, speed: 13 }],
      blows: [{ t: 0.98, for: 0.6, shape: { type: 'disc', z: 0.8, r: 1.7 }, damage: 26, posture: 0, red: true, push: 9 }],
    },
    {
      id: 'shove', from: 0, to: 2.9, weight: 3, end: 1.15,
      aim: [{ until: 0.4, rate: 5 }],
      blows: [{ t: 0.52, for: 0.08, shape: { type: 'arc', r: 3.1, half: 1.1 }, damage: 11, posture: 12, push: 8 }],
    },
    {
      id: 'toll', from: 0, to: 12, weight: 3, phase: 1, end: 3.1,
      aim: [{ until: 0.9, rate: 2.5 }],
      blows: [
        { t: 1.2, for: 1.1, shape: { type: 'wave', z: 1.2, speed: 11, max: 12, width: 0.9 }, damage: 20, posture: 0, red: true, push: 6 },
        { t: 1.95, for: 1.1, shape: { type: 'wave', z: 1.2, speed: 11, max: 12, width: 0.9 }, damage: 20, posture: 0, red: true, push: 6 },
      ],
    },
    {
      id: 'peal', from: 0, to: 7, weight: 4, phase: 1, end: 4.1,
      aim: [{ until: 0.7, rate: 3.5 }, { until: 2.9, rate: 2 }],
      drive: [{ from: 0.6, to: 2.35, speed: 2.4 }, { from: 2.6, to: 2.95, speed: 5 }],
      blows: [
        { t: 0.85, for: 0.1, shape: { type: 'arc', r: 5.2, half: SIDE }, damage: 13, posture: 10, push: 2 },
        { t: 1.35, for: 0.1, shape: { type: 'arc', r: 5.2, half: SIDE }, damage: 13, posture: 10, push: 2 },
        { t: 1.75, for: 0.1, shape: { type: 'arc', r: 5.2, half: SIDE }, damage: 13, posture: 10, push: 2 },
        { t: 2.1, for: 0.1, shape: { type: 'arc', r: 5.2, half: SIDE }, damage: 13, posture: 10, push: 2 },
        { t: 2.95, for: 0.08, shape: { type: 'disc', z: 3.2, r: 2.4 }, damage: 28, posture: 26, push: 7 },
      ],
    },
  ],
}

/** Teaches the Sexton's sideways rhythm. */
const ropehand: FoeKind = {
  id: 'ropehand', name: 'Ropehand', boss: false,
  hp: 95, posture: 42, radius: 0.5, height: 2.1, speed: 3.4, keep: 3.6,
  rest: [[0.8, 1.7]], phases: [], recoil: 1.2, broken: 3,
  attacks: [
    {
      id: 'hook', from: 0, to: 3.9, weight: 3, end: 1.5,
      aim: [{ until: 0.5, rate: 5 }], drive: [{ from: 0.4, to: 0.65, speed: 5 }],
      blows: [{ t: 0.65, for: 0.08, shape: { type: 'arc', r: 3.2, half: 1.3 }, damage: 13, posture: 15, push: 3 }],
    },
    {
      id: 'hooks', from: 0, to: 4.2, weight: 3, end: 2.2,
      aim: [{ until: 0.5, rate: 5 }, { until: 1.05, rate: 2.5 }],
      drive: [{ from: 0.4, to: 0.65, speed: 5 }, { from: 0.95, to: 1.2, speed: 5 }],
      blows: [
        { t: 0.65, for: 0.08, shape: { type: 'arc', r: 3.2, half: 1.3 }, damage: 11, posture: 12, push: 2 },
        { t: 1.2, for: 0.08, shape: { type: 'arc', r: 3.2, half: 1.3 }, damage: 14, posture: 16, push: 3 },
      ],
    },
    {
      id: 'thrust', from: 3, to: 6.5, weight: 2, end: 1.7,
      aim: [{ until: 0.62, rate: 6 }], drive: [{ from: 0.62, to: 0.85, speed: 12 }],
      blows: [{ t: 0.8, for: 0.08, shape: { type: 'lane', length: 3.6, half: 0.55 }, damage: 16, posture: 16, push: 4 }],
    },
  ],
}

/** Teaches the slam's wait, and that red means dash. */
const verger: FoeKind = {
  id: 'verger', name: 'Verger', boss: false,
  hp: 170, posture: 70, radius: 0.7, height: 2.6, speed: 2.4, keep: 3.4,
  rest: [[1.0, 2.0]], phases: [], recoil: 1.5, broken: 3.2,
  attacks: [
    {
      id: 'snuff', from: 0, to: 4.4, weight: 3, end: 2.2,
      aim: [{ until: 0.9, rate: 3.5 }], drive: [{ from: 0.8, to: 1.1, speed: 4 }],
      blows: [{ t: 1.12, for: 0.08, shape: { type: 'disc', z: 2.3, r: 1.5 }, damage: 24, posture: 26, push: 5 }],
    },
    {
      id: 'swat', from: 0, to: 3.6, weight: 2, end: 1.6,
      aim: [{ until: 0.6, rate: 4 }],
      blows: [{ t: 0.78, for: 0.1, shape: { type: 'arc', r: 3.3, half: 1.5 }, damage: 15, posture: 18, push: 5 }],
    },
    {
      id: 'barge', from: 3.5, to: 9, weight: 2, end: 2.1,
      aim: [{ until: 0.75, rate: 4 }], drive: [{ from: 0.85, to: 1.35, speed: 10 }],
      blows: [{ t: 0.88, for: 0.48, shape: { type: 'disc', z: 0.6, r: 1.15 }, damage: 20, posture: 0, red: true, push: 8 }],
    },
  ],
}

export const FOES: Record<string, FoeKind> = { sexton, ropehand, verger }
