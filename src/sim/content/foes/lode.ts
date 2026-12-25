import type { FoeKind } from '../../types.ts'

/**
 * Hush is the founder's daughter, cast in what was left of the ore. Everything she does comes twice: once from her and
 * once from her echo, which stands where she struck while she glides back. A string is spent when the echo is.
 */
export const hush: FoeKind = {
  id: 'hush', name: 'Hush', boss: true,
  hp: 1850, posture: 370, radius: 1.1, height: 4.8, speed: 3.6, keep: 4.6,
  rest: [[0.6, 1.1], [0.35, 0.8]], phases: [0.55], recoil: 1.9, broken: 4.4,
  lines: { wake: 'Father rang it so that I would sleep.', phase: 'You woke me. Listen.', end: 'Oh. It is quiet by itself.' },
  attacks: [
    {
      id: 'tine', from: 2, to: 7, weight: 3, end: 2.5, echo: [0.65],
      aim: [{ until: 0.8, rate: 4 }], drive: [{ from: 0.7, to: 0.95, speed: 8 }, { from: 1.05, to: 1.45, speed: -5 }],
      blows: [
        { t: 0.95, for: 0.08, shape: { type: 'lane', length: 5.2, half: 0.8 }, damage: 19, posture: 20, push: 2 },
        { t: 1.6, for: 0.08, echo: true, shape: { type: 'lane', length: 5.2, half: 0.8 }, damage: 19, posture: 22, push: 5 },
      ],
    },
    {
      // The fork comes down on the floor, and then it comes down again.
      id: 'strike', from: 0, to: 6.2, weight: 3, end: 2.9, echo: [0.75],
      aim: [{ until: 1.0, rate: 3.2 }], drive: [{ from: 0.85, to: 1.15, speed: 5 }, { from: 1.3, to: 1.7, speed: -5 }],
      blows: [
        { t: 1.15, for: 0.08, shape: { type: 'disc', z: 3.2, r: 2.1 }, damage: 22, posture: 22, push: 2 },
        { t: 1.9, for: 0.08, echo: true, shape: { type: 'disc', z: 3.2, r: 2.1 }, damage: 22, posture: 26, push: 6 },
      ],
    },
    {
      id: 'round', from: 0, to: 6, weight: 4, end: 3.2, echo: [0.9],
      aim: [{ until: 0.65, rate: 3.8 }, { until: 1.1, rate: 2.2 }], drive: [{ from: 0.55, to: 0.85, speed: 5 }, { from: 1.4, to: 1.7, speed: -4 }],
      blows: [
        { t: 0.85, for: 0.1, shape: { type: 'arc', r: 5.2, half: 1.5 }, damage: 14, posture: 12, push: 1 },
        { t: 1.25, for: 0.1, shape: { type: 'arc', r: 5.2, half: 1.5 }, damage: 14, posture: 12, push: 1 },
        { t: 1.75, for: 0.1, echo: true, shape: { type: 'arc', r: 5.2, half: 1.5 }, damage: 14, posture: 12, push: 1 },
        { t: 2.15, for: 0.1, echo: true, shape: { type: 'arc', r: 5.2, half: 1.5 }, damage: 17, posture: 22, push: 5 },
      ],
    },
    {
      // The struck fork rings along the floor: jump through both.
      id: 'shiver', from: 0, to: 11, weight: 2, end: 3.2, echo: [0.8],
      aim: [{ until: 0.9, rate: 2.5 }],
      blows: [
        { t: 1.1, for: 1.0, shape: { type: 'wave', z: 0.8, speed: 12, max: 12, width: 0.9 }, damage: 17, posture: 0, red: true, push: 5 },
        { t: 1.9, for: 1.0, echo: true, shape: { type: 'wave', z: 0.8, speed: 12, max: 12, width: 0.9 }, damage: 17, posture: 0, red: true, push: 5 },
      ],
    },
    {
      id: 'glide', from: 6, to: 14, weight: 5, end: 2.6, echo: [0.6],
      aim: [{ until: 1.0, rate: 4.5 }], drive: [{ from: 0.8, to: 1.15, speed: 17 }],
      blows: [
        { t: 1.15, for: 0.1, shape: { type: 'arc', r: 5, half: 1.4 }, damage: 19, posture: 20, push: 2 },
        { t: 1.75, for: 0.1, echo: true, shape: { type: 'arc', r: 5, half: 1.4 }, damage: 19, posture: 22, push: 5 },
      ],
    },
    {
      // Now the echo strikes first, and she follows it.
      id: 'answer', from: 0, to: 6.4, weight: 4, phase: 1, end: 2.8, echo: [-0.6],
      aim: [{ until: 1.4, rate: 3 }], drive: [{ from: 0.65, to: 0.95, speed: 5 }],
      blows: [
        { t: 0.95, for: 0.08, echo: true, shape: { type: 'arc', r: 5.4, half: 1.5 }, damage: 18, posture: 16, push: 2 },
        { t: 1.55, for: 0.08, shape: { type: 'arc', r: 5.4, half: 1.5 }, damage: 22, posture: 24, push: 6 },
      ],
    },
    {
      // One blow, and three echoes of it, each a little sooner than the last.
      id: 'canon', from: 0, to: 6.6, weight: 5, phase: 1, end: 4, echo: [0.7, 1.25, 1.65],
      aim: [{ until: 1.0, rate: 3.5 }, { until: 2.6, rate: 1.2 }], drive: [{ from: 0.8, to: 1.05, speed: 6 }, { from: 1.25, to: 1.65, speed: -5 }],
      blows: [
        { t: 1.05, for: 0.08, shape: { type: 'disc', z: 3.2, r: 2.2 }, damage: 15, posture: 14, push: 1 },
        { t: 1.75, for: 0.08, echo: true, shape: { type: 'disc', z: 3.2, r: 2.2 }, damage: 15, posture: 14, push: 1 },
        { t: 2.3, for: 0.08, echo: true, shape: { type: 'disc', z: 3.2, r: 2.2 }, damage: 15, posture: 14, push: 1 },
        { t: 2.7, for: 0.08, echo: true, shape: { type: 'disc', z: 3.2, r: 2.2 }, damage: 19, posture: 26, push: 7 },
      ],
    },
    {
      // She drags a scream across the floor, and it has to be dashed before its echo is met.
      id: 'keen', from: 3, to: 13, weight: 3, phase: 1, end: 3.6, echo: [0.85],
      aim: [{ until: 1.0, rate: 4 }], drive: [{ from: 1.1, to: 1.55, speed: 14 }],
      blows: [{ t: 1.15, for: 0.45, shape: { type: 'disc', z: 0.9, r: 1.9 }, damage: 20, posture: 0, red: true, push: 5 }, { t: 2, for: 0.45, echo: true, shape: { type: 'disc', z: 0.9, r: 1.9 }, damage: 20, posture: 0, red: true, push: 7 }],
    },
  ],
}

/** Teaches the echo, slowly: one heavy pick, and the same pick again. */
export const delver: FoeKind = {
  id: 'delver', name: 'Delver', boss: false,
  hp: 185, posture: 78, radius: 0.7, height: 2.5, speed: 2.8, keep: 3.3,
  rest: [[0.6, 1.3]], phases: [], recoil: 1.7, broken: 3.2,
  attacks: [
    {
      id: 'pick', from: 0, to: 4.4, weight: 3, end: 2.7, echo: [0.75],
      aim: [{ until: 0.85, rate: 3.8 }], drive: [{ from: 0.75, to: 1.05, speed: 4 }, { from: 1.2, to: 1.5, speed: -3 }],
      blows: [
        { t: 1.05, for: 0.08, shape: { type: 'disc', z: 2.2, r: 1.5 }, damage: 19, posture: 18, push: 2 },
        { t: 1.8, for: 0.08, echo: true, shape: { type: 'disc', z: 2.2, r: 1.5 }, damage: 19, posture: 22, push: 5 },
      ],
    },
    {
      id: 'scythe', from: 0, to: 4.2, weight: 3, end: 2.5, echo: [0.6],
      aim: [{ until: 0.7, rate: 4 }], drive: [{ from: 0.6, to: 0.85, speed: 5 }, { from: 1.0, to: 1.3, speed: -3 }],
      blows: [
        { t: 0.85, for: 0.1, shape: { type: 'arc', r: 3.5, half: 1.5 }, damage: 16, posture: 16, push: 2 },
        { t: 1.45, for: 0.1, echo: true, shape: { type: 'arc', r: 3.5, half: 1.5 }, damage: 17, posture: 20, push: 5 },
      ],
    },
  ],
}

/** The miners' warning, grown to their size: a cage for a head. Its shriek is red, and it never stands still for long. */
export const canary: FoeKind = {
  id: 'canary', name: 'Canary', boss: false,
  hp: 130, posture: 54, radius: 0.5, height: 2.3, speed: 4.4, keep: 4.2,
  rest: [[0.6, 1.3]], phases: [], recoil: 1.2, broken: 3,
  attacks: [
    {
      id: 'flit', from: 0, to: 4.6, weight: 3, end: 1.9,
      aim: [{ until: 0.5, rate: 5.5 }, { until: 0.9, rate: 3 }], drive: [{ from: 0.4, to: 0.65, speed: 6 }, { from: 0.8, to: 1.0, speed: 4 }],
      blows: [
        { t: 0.65, for: 0.08, shape: { type: 'arc', r: 3.3, half: 1.3 }, damage: 12, posture: 11, push: 1 },
        { t: 1.0, for: 0.08, shape: { type: 'arc', r: 3.3, half: 1.3 }, damage: 14, posture: 16, push: 4 },
      ],
    },
    {
      id: 'peck', from: 3, to: 8, weight: 3, end: 1.8,
      aim: [{ until: 0.6, rate: 6 }], drive: [{ from: 0.6, to: 0.85, speed: 13 }],
      blows: [{ t: 0.8, for: 0.08, shape: { type: 'lane', length: 3.8, half: 0.6 }, damage: 17, posture: 18, push: 4 }],
    },
    {
      id: 'shriek', from: 0, to: 5, weight: 2, end: 2,
      aim: [{ until: 0.5, rate: 3 }],
      blows: [{ t: 0.9, for: 0.6, shape: { type: 'wave', z: 0, speed: 9, max: 5, width: 0.8 }, damage: 17, posture: 0, red: true, push: 6 }],
    },
  ],
}
