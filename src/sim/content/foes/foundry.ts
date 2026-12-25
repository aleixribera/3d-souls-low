import type { FoeKind } from '../../types.ts'

/**
 * Maudlin is the bell, worn by the founder who cast it. Striking it only rings it, and the third ring is answered.
 * Deflecting the last blow of a string is the only thing that tips it back and shows who is inside.
 */
export const maudlin: FoeKind = {
  id: 'maudlin', name: 'Maudlin', boss: true, bronze: { rings: 3, answer: 'knell' },
  hp: 1560, posture: 270, radius: 1.6, height: 5.2, speed: 3, keep: 4.8,
  rest: [[0.6, 1.2], [0.3, 0.8]], phases: [0.55], recoil: 2.8, broken: 4.6,
  lines: { wake: 'I poured my daughter\'s name into it. It still came out wrong.', phase: 'Then melt.', end: 'Quiet. Oh, that is the note.' },
  attacks: [
    {
      id: 'strike', from: 0, to: 6.2, weight: 3, end: 1.9,
      aim: [{ until: 0.75, rate: 3.4 }], drive: [{ from: 0.6, to: 0.95, speed: 4.5 }],
      blows: [{ t: 0.95, for: 0.1, shape: { type: 'arc', r: 5.4, half: 1.5 }, damage: 11, posture: 20, push: 5 }],
    },
    {
      id: 'hammer', from: 1.5, to: 6.6, weight: 3, end: 2.2,
      aim: [{ until: 0.95, rate: 3 }], drive: [{ from: 0.8, to: 1.15, speed: 4.5 }],
      blows: [{ t: 1.2, for: 0.08, shape: { type: 'disc', z: 3.4, r: 2.2 }, damage: 18, posture: 28, push: 6 }],
    },
    {
      // Hammer on anvil: one, two, three, dead even.
      id: 'anvil', from: 0, to: 6.4, weight: 4, end: 3.2,
      aim: [{ until: 0.85, rate: 3.2 }, { until: 2.2, rate: 1.8 }],
      drive: [{ from: 0.75, to: 1.05, speed: 4 }, { from: 1.4, to: 1.7, speed: 3 }, { from: 2.05, to: 2.35, speed: 3 }],
      blows: [
        { t: 1.05, for: 0.08, shape: { type: 'disc', z: 3.2, r: 2.1 }, damage: 10, posture: 13, push: 2 },
        { t: 1.7, for: 0.08, shape: { type: 'disc', z: 3.2, r: 2.1 }, damage: 10, posture: 13, push: 2 },
        { t: 2.35, for: 0.08, shape: { type: 'disc', z: 3.2, r: 2.2 }, damage: 14, posture: 24, push: 6 },
      ],
    },
    {
      id: 'forge', from: 0, to: 6.5, weight: 4, end: 3.1,
      aim: [{ until: 0.7, rate: 3.4 }, { until: 2.0, rate: 2 }],
      drive: [{ from: 0.55, to: 0.9, speed: 4 }, { from: 1.05, to: 1.35, speed: 4 }, { from: 1.95, to: 2.25, speed: 5 }],
      blows: [
        { t: 0.9, for: 0.1, shape: { type: 'arc', r: 5.2, half: 1.5 }, damage: 10, posture: 12, push: 2 },
        { t: 1.35, for: 0.1, shape: { type: 'arc', r: 5.2, half: 1.5 }, damage: 10, posture: 12, push: 2 },
        { t: 2.25, for: 0.08, shape: { type: 'disc', z: 3.3, r: 2.3 }, damage: 16, posture: 26, push: 7 },
      ],
    },
    {
      // The sledge ploughs the floor and throws what is molten in it.
      id: 'furrow', from: 5, to: 14, weight: 5, end: 2.2,
      aim: [{ until: 0.95, rate: 4 }],
      blows: [{ t: 1.15, for: 0.2, shape: { type: 'lane', length: 13, half: 0.95 }, damage: 13, posture: 24, push: 5 }],
    },
    {
      id: 'topple', from: 4, to: 13, weight: 2, end: 2.6,
      aim: [{ until: 0.9, rate: 4 }, { until: 1.35, rate: 0.8 }], drive: [{ from: 1.0, to: 1.7, speed: 13 }],
      blows: [{ t: 1.03, for: 0.65, shape: { type: 'disc', z: 0.8, r: 1.9 }, damage: 16, posture: 0, red: true, push: 9 }],
    },
    {
      // Never chosen: it is what the third ring brings.
      id: 'knell', from: 0, to: 99, weight: 0, end: 2.2,
      aim: [{ until: 0.6, rate: 2 }],
      blows: [{ t: 0.95, for: 1.0, shape: { type: 'wave', z: 0, speed: 13, max: 13, width: 1 }, damage: 16, posture: 0, red: true, push: 8 }],
    },
    {
      id: 'pour', from: 0, to: 9, weight: 3, phase: 1, end: 3.8,
      aim: [{ until: 0.8, rate: 2.5 }, { until: 2.75, rate: 3 }], drive: [{ from: 2.55, to: 2.95, speed: 9 }],
      blows: [
        { t: 1.1, for: 1.1, shape: { type: 'wave', z: 0.6, speed: 11, max: 12, width: 0.9 }, damage: 11, posture: 0, red: true, push: 5 },
        { t: 1.8, for: 1.1, shape: { type: 'wave', z: 0.6, speed: 11, max: 12, width: 0.9 }, damage: 11, posture: 0, red: true, push: 5 },
        { t: 2.95, for: 0.08, shape: { type: 'disc', z: 3, r: 2.6 }, damage: 16, posture: 28, push: 7 },
      ],
    },
    {
      id: 'carillon', from: 0, to: 7, weight: 5, phase: 1, end: 3.9,
      aim: [{ until: 0.7, rate: 3.5 }, { until: 2.6, rate: 2.2 }],
      drive: [{ from: 0.55, to: 2.0, speed: 2.4 }, { from: 2.65, to: 3.0, speed: 6 }],
      blows: [
        { t: 0.85, for: 0.1, shape: { type: 'arc', r: 5.2, half: 1.5 }, damage: 7, posture: 9, push: 1 },
        { t: 1.15, for: 0.1, shape: { type: 'arc', r: 5.2, half: 1.5 }, damage: 7, posture: 9, push: 1 },
        { t: 1.6, for: 0.1, shape: { type: 'arc', r: 5.2, half: 1.5 }, damage: 7, posture: 9, push: 1 },
        { t: 1.9, for: 0.1, shape: { type: 'arc', r: 5.2, half: 1.5 }, damage: 7, posture: 9, push: 1 },
        { t: 3.0, for: 0.08, shape: { type: 'disc', z: 3.2, r: 2.4 }, damage: 18, posture: 28, push: 7 },
      ],
    },
  ],
}

/** Teaches the bell's rule, small: his crust turns every blade until a deflect cracks it. */
export const slagman: FoeKind = {
  id: 'slagman', name: 'Slagman', boss: false, bronze: { rings: 3, answer: 'spatter' },
  hp: 130, posture: 52, radius: 0.75, height: 2.6, speed: 2.6, keep: 3.4,
  rest: [[0.6, 1.4]], phases: [], recoil: 2.2, broken: 3.4,
  attacks: [
    {
      id: 'maul', from: 0, to: 4.5, weight: 3, end: 2.1,
      aim: [{ until: 0.95, rate: 3.5 }], drive: [{ from: 0.85, to: 1.15, speed: 4 }],
      blows: [{ t: 1.15, for: 0.08, shape: { type: 'disc', z: 2.3, r: 1.6 }, damage: 19, posture: 24, push: 5 }],
    },
    {
      id: 'backhand', from: 0, to: 4, weight: 3, end: 2.2,
      aim: [{ until: 0.6, rate: 4.5 }, { until: 1.15, rate: 2.5 }], drive: [{ from: 0.5, to: 0.75, speed: 4 }, { from: 1.05, to: 1.3, speed: 4 }],
      blows: [
        { t: 0.75, for: 0.1, shape: { type: 'arc', r: 3.4, half: 1.5 }, damage: 12, posture: 12, push: 2 },
        { t: 1.3, for: 0.1, shape: { type: 'arc', r: 3.4, half: 1.5 }, damage: 13, posture: 18, push: 5 },
      ],
    },
    {
      id: 'spatter', from: 0, to: 99, weight: 0, end: 1.7,
      aim: [{ until: 0.4, rate: 3 }],
      blows: [{ t: 0.75, for: 0.6, shape: { type: 'wave', z: 0, speed: 9, max: 5, width: 0.8 }, damage: 15, posture: 0, red: true, push: 6 }],
    },
  ],
}

/** Teaches the fast strings: thin, quick, and spent as soon as the last one is met. */
export const raker: FoeKind = {
  id: 'raker', name: 'Raker', boss: false,
  hp: 140, posture: 60, radius: 0.5, height: 2.3, speed: 4.2, keep: 4,
  rest: [[0.6, 1.3]], phases: [], recoil: 1.2, broken: 3,
  attacks: [
    {
      id: 'rake', from: 0, to: 4.3, weight: 3, end: 2.1,
      aim: [{ until: 0.45, rate: 5.5 }, { until: 1.1, rate: 3 }], drive: [{ from: 0.35, to: 0.6, speed: 5 }, { from: 0.75, to: 1.2, speed: 4 }],
      blows: [
        { t: 0.6, for: 0.08, shape: { type: 'arc', r: 3.4, half: 1.3 }, damage: 9, posture: 9, push: 1 },
        { t: 0.9, for: 0.08, shape: { type: 'arc', r: 3.4, half: 1.3 }, damage: 9, posture: 9, push: 1 },
        { t: 1.2, for: 0.08, shape: { type: 'arc', r: 3.4, half: 1.3 }, damage: 11, posture: 14, push: 3 },
      ],
    },
    {
      id: 'comb', from: 0, to: 4.6, weight: 3, end: 2.9,
      aim: [{ until: 0.45, rate: 5.5 }, { until: 1.75, rate: 3 }], drive: [{ from: 0.35, to: 0.6, speed: 5 }, { from: 0.75, to: 1.2, speed: 4 }, { from: 1.65, to: 1.9, speed: 9 }],
      blows: [
        { t: 0.6, for: 0.08, shape: { type: 'arc', r: 3.4, half: 1.3 }, damage: 9, posture: 9, push: 1 },
        { t: 0.9, for: 0.08, shape: { type: 'arc', r: 3.4, half: 1.3 }, damage: 9, posture: 9, push: 1 },
        { t: 1.2, for: 0.08, shape: { type: 'arc', r: 3.4, half: 1.3 }, damage: 9, posture: 9, push: 1 },
        { t: 1.85, for: 0.08, shape: { type: 'lane', length: 4.2, half: 0.6 }, damage: 15, posture: 18, push: 4 },
      ],
    },
    {
      id: 'poke', from: 3, to: 7.5, weight: 2, end: 1.7,
      aim: [{ until: 0.6, rate: 6 }], drive: [{ from: 0.6, to: 0.85, speed: 13 }],
      blows: [{ t: 0.8, for: 0.08, shape: { type: 'lane', length: 4, half: 0.6 }, damage: 13, posture: 18, push: 4 }],
    },
  ],
}
