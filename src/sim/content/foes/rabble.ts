import type { FoeKind } from '../../types.ts'
import { bolt, cut, over, ram, ring, thrust } from './make.ts'

/** The rabble of the tower: many, weak, and each with one thing to teach. */

/** Barely awake. One slow blow, a long time between them: the first foe anyone meets. */
export const sleeper: FoeKind = {
  id: 'sleeper', name: 'Sleeper', boss: false, model: 'novice', tint: [0.8, 0.86, 1],
  hp: 30, posture: 24, radius: 0.45, height: 1.8, speed: 1.7, keep: 2.2,
  rest: [[1.7, 2.6]], phases: [], recoil: 1.9, broken: 3.4,
  attacks: [{ id: 'swing', from: 0, to: 3.2, weight: 1, end: 2.5, aim: [{ until: 0.95, rate: 4 }], drive: [{ from: 0.95, to: 1.2, speed: 3 }], blows: [over(1.2, 1.5, 1.2, 8, 13)] }],
}

/** A bell-novice with a cudgel. Dangerous only in numbers. */
export const novice: FoeKind = {
  id: 'novice', name: 'Novice', boss: false,
  hp: 48, posture: 30, radius: 0.45, height: 1.8, speed: 3.4, keep: 3.2,
  rest: [[0.8, 1.7]], phases: [], recoil: 1.4, broken: 3,
  attacks: [
    { id: 'cudgel', from: 0, to: 4.3, weight: 3, end: 1.7, aim: [{ until: 0.6, rate: 5 }], drive: [{ from: 0.5, to: 0.78, speed: 5 }], blows: [cut(0.78, 'right', 2.8, 10, 13)] },
    { id: 'crack', from: 0, to: 3.2, weight: 2, end: 2, aim: [{ until: 0.85, rate: 4 }], drive: [{ from: 0.8, to: 1.05, speed: 4 }], blows: [over(1.05, 1.7, 1.2, 14, 17)] },
  ],
}

/** A novice who has stopped being afraid. Its lunge is red: the first lesson in dashing. */
export const zealot: FoeKind = {
  id: 'zealot', name: 'Zealot', boss: false, model: 'novice', size: 1.08, tint: [1.5, 0.62, 0.5],
  hp: 62, posture: 36, radius: 0.45, height: 1.95, speed: 3.9, keep: 3.8,
  rest: [[0.8, 1.6]], phases: [], recoil: 1.3, broken: 3,
  attacks: [
    { id: 'lunge', from: 2, to: 7, weight: 3, end: 2.3, aim: [{ until: 0.85, rate: 4 }], drive: [{ from: 1, to: 1.35, speed: 13 }], blows: [ram(1, 0.36, 0.9, 15)] },
    { id: 'pair', from: 0, to: 3.4, weight: 3, end: 2.1, aim: [{ until: 0.55, rate: 5 }, { until: 1.05, rate: 3 }], drive: [{ from: 0.45, to: 0.7, speed: 5 }, { from: 1, to: 1.2, speed: 4 }], blows: [cut(0.7, 'right', 2.8, 9, 10, { push: 1 }), cut(1.2, 'left', 2.8, 11, 15)] },
  ],
}

/** Throws clappers from far off. One sent back hurts it more than you. */
export const fowler: FoeKind = {
  id: 'fowler', name: 'Fowler', boss: false,
  hp: 48, posture: 28, radius: 0.45, height: 1.9, speed: 3.6, keep: 9,
  rest: [[1.1, 2.1]], phases: [], recoil: 1.3, broken: 3,
  attacks: [
    { id: 'throw', from: 3, to: 17, weight: 3, end: 1.8, aim: [{ until: 0.85, rate: 6 }], blows: [bolt(0.95, 12)] },
    { id: 'kick', from: 0, to: 3.2, weight: 2, end: 1.5, aim: [{ until: 0.5, rate: 5 }], drive: [{ from: 0.45, to: 0.7, speed: 5 }], blows: [cut(0.7, 'left', 2.6, 8, 12, { push: 6 })] },
  ],
}

/** Behind a church door. Light blows do nothing to it from the front: heavy ones, a deflect or a way round do. */
export const pavise: FoeKind = {
  id: 'pavise', name: 'Pavise', boss: false, shield: true,
  hp: 110, posture: 58, radius: 0.6, height: 2, speed: 2.5, keep: 2.9,
  rest: [[0.9, 1.7]], phases: [], recoil: 2, broken: 3.4,
  attacks: [
    { id: 'chop', from: 0, to: 4, weight: 3, end: 2.2, aim: [{ until: 0.85, rate: 3.5 }], drive: [{ from: 0.75, to: 1.05, speed: 5 }], blows: [over(1.05, 1.9, 1.3, 17, 20)] },
    { id: 'bash', from: 0, to: 3, weight: 2, end: 1.8, aim: [{ until: 0.6, rate: 4 }], drive: [{ from: 0.55, to: 0.8, speed: 6 }], blows: [cut(0.8, 'left', 2.5, 11, 24, { push: 8 })] },
  ],
}

/** Runs at whoever is nearest, and bursts. */
export const censer: FoeKind = {
  id: 'censer', name: 'Censer', boss: false,
  hp: 26, posture: 20, radius: 0.45, height: 1.8, speed: 4.6, keep: 1.6,
  rest: [[0.1, 0.4]], phases: [], recoil: 1.4, broken: 3,
  attacks: [{
    id: 'burst', from: 0, to: 3.4, weight: 1, end: 2, dies: true, aim: [{ until: 0.8, rate: 5 }], drive: [{ from: 0.2, to: 0.8, speed: 3.5 }],
    blows: [{ t: 1.05, for: 0.12, by: 'stamp', shape: { type: 'disc', z: 0, r: 3 }, damage: 24, posture: 0, red: true, push: 9 }],
  }],
}

/** Sings the others whole again. It goes first, or nothing does. */
export const cantor: FoeKind = {
  id: 'cantor', name: 'Cantor', boss: false,
  hp: 62, posture: 34, radius: 0.45, height: 1.9, speed: 3, keep: 10,
  rest: [[1.6, 2.6]], phases: [], recoil: 1.6, broken: 3,
  attacks: [
    { id: 'hymn', from: 3.5, to: 24, weight: 4, end: 3, mend: { t: 1.9, share: 0.22 }, aim: [{ until: 0.4, rate: 3 }], blows: [{ t: 1.9, for: 0.8, by: 'stamp', shape: { type: 'wave', z: 0, speed: 8, max: 6, width: 0.9 }, damage: 6, posture: 8 }] },
    { id: 'discord', from: 0, to: 4.5, weight: 3, end: 2.2, aim: [{ until: 0.5, rate: 3 }], blows: [ring(1, 5, 13, 8)] },
  ],
}

/** The tower's own duellists. Press one too long and it turns the blade and answers. */
export const penitent: FoeKind = {
  id: 'penitent', name: 'Penitent', boss: false,
  hp: 165, posture: 64, radius: 0.5, height: 2, speed: 4, keep: 3.2, parry: { after: 3, answer: 'answer' },
  rest: [[0.55, 1.2]], phases: [], recoil: 1.4, broken: 3,
  attacks: [
    { id: 'verse', from: 0, to: 3.8, weight: 3, end: 2.5, aim: [{ until: 0.5, rate: 5 }, { until: 1.35, rate: 3 }], drive: [{ from: 0.4, to: 0.64, speed: 5 }, { from: 0.9, to: 1.08, speed: 4 }, { from: 1.35, to: 1.6, speed: 5 }], blows: [cut(0.64, 'right', 3, 12, 10, { push: 1 }), cut(1.08, 'left', 3, 12, 10, { push: 1 }), over(1.6, 1.9, 1.3, 18, 20)] },
    { id: 'plea', from: 3, to: 7.5, weight: 3, end: 1.7, aim: [{ until: 0.6, rate: 6 }], drive: [{ from: 0.6, to: 0.84, speed: 13 }], blows: [thrust(0.8, 3.6, 17, 18)] },
    { id: 'answer', from: 0, to: 0, weight: 0, end: 1.7, aim: [{ until: 0.4, rate: 6 }], drive: [{ from: 0.35, to: 0.55, speed: 6 }], blows: [cut(0.55, 'right', 3.2, 13, 12, { push: 1 }), cut(0.85, 'left', 3.2, 15, 18)] },
  ],
}

/** Goes over you as it strikes, and is out of reach before you have turned. Hit it as it lands. */
export const tumbler: FoeKind = {
  id: 'tumbler', name: 'Tumbler', boss: false, model: 'fowler', size: 0.94, tint: [1.5, 1.1, 0.5],
  hp: 66, posture: 34, radius: 0.42, height: 1.8, speed: 4.6, keep: 5,
  rest: [[0.7, 1.4]], phases: [], recoil: 1.5, broken: 3,
  attacks: [
    { id: 'vault', from: 2.5, to: 9, weight: 4, end: 1.9, aim: [{ until: 0.6, rate: 6 }], drive: [{ from: 0.6, to: 0.86, speed: 15 }, { from: 1.05, to: 1.35, speed: -11 }], blows: [thrust(0.84, 3.4, 13, 15, { push: 1 })] },
    { id: 'heel', from: 0, to: 3, weight: 2, end: 1.7, aim: [{ until: 0.45, rate: 5 }], drive: [{ from: 0.8, to: 1.05, speed: -11 }], blows: [cut(0.62, 'left', 2.6, 9, 12, { push: 5 })] },
  ],
}

/** Sends the water at you. It can be turned back like any blade. */
export const bailer: FoeKind = {
  id: 'bailer', name: 'Bailer', boss: false, model: 'fontbearer', size: 0.8, tint: [0.7, 1.15, 1.25],
  hp: 130, posture: 56, radius: 0.6, height: 2.2, speed: 2.7, keep: 6.5,
  rest: [[1, 1.9]], phases: [], recoil: 1.7, broken: 3.2,
  attacks: [
    { id: 'wash', from: 2.5, to: 14, weight: 4, end: 2.4, aim: [{ until: 0.9, rate: 3.5 }], blows: [{ t: 1.15, for: 12 / 8, by: 'stamp', shape: { type: 'wave', z: 0, speed: 8, max: 12, width: 0.9 }, damage: 14, posture: 14, push: 5 }] },
    { id: 'tip', from: 0, to: 4, weight: 3, end: 2.3, aim: [{ until: 0.95, rate: 3.5 }], drive: [{ from: 0.9, to: 1.15, speed: 4.5 }], blows: [over(1.15, 2, 1.4, 18, 22)] },
  ],
}

/** One hammer, far too heavy to stop. A guard breaks under it; turned aside, it breaks the one who swung it. */
export const striker: FoeKind = {
  id: 'striker', name: 'Striker', boss: false, model: 'hammer', size: 0.74, tint: [0.75, 0.75, 0.85],
  hp: 190, posture: 90, radius: 0.6, height: 2.1, speed: 3, keep: 3.4,
  rest: [[0.9, 1.7]], phases: [], recoil: 2.2, broken: 3.8,
  attacks: [
    { id: 'anvil', from: 0, to: 4.6, weight: 4, end: 2.9, aim: [{ until: 1.25, rate: 3.4 }], drive: [{ from: 1.2, to: 1.5, speed: 6 }], blows: [over(1.5, 2.2, 1.5, 26, 74)] },
    { id: 'haft', from: 0, to: 3.2, weight: 2, end: 1.8, aim: [{ until: 0.55, rate: 4.5 }], drive: [{ from: 0.5, to: 0.75, speed: 5 }], blows: [cut(0.75, 'left', 2.9, 10, 14, { push: 6 })] },
  ],
}

/** It is under the floor until it is under you. */
export const digger: FoeKind = {
  id: 'digger', name: 'Digger', boss: false, model: 'delver', size: 0.76, tint: [1.3, 0.8, 0.6],
  hp: 120, posture: 50, radius: 0.5, height: 1.9, speed: 3.4, keep: 4.5,
  rest: [[0.7, 1.4]], phases: [], recoil: 1.7, broken: 3.2,
  attacks: [
    { id: 'undermine', from: 2.5, to: 16, weight: 4, end: 3.1, aim: [{ until: 0.4, rate: 3 }, { until: 1.95, rate: 12 }], under: [{ from: 0.45, to: 1.75, speed: 9 }], blows: [cut(2.02, 'low', 3.1, 17, 20, { push: 5 })] },
    { id: 'pick', from: 0, to: 3.8, weight: 3, end: 2.1, aim: [{ until: 0.75, rate: 4 }], drive: [{ from: 0.7, to: 0.95, speed: 5 }], blows: [over(0.95, 1.8, 1.3, 16, 18)] },
  ],
}

/** One who went down before you. It knows every one of your moves, and is tired of all of them. */
export const fallen: FoeKind = {
  id: 'fallen', name: 'Fallen', boss: false, model: 'forerunner', size: 1, tint: [0.62, 0.66, 0.76],
  hp: 200, posture: 74, radius: 0.45, height: 1.9, speed: 4.6, keep: 3.6, parry: { after: 4, answer: 'riposte' },
  rest: [[0.5, 1.1]], phases: [], recoil: 1.4, broken: 3,
  attacks: [
    { id: 'string', from: 0, to: 3.8, weight: 3, end: 2.3, aim: [{ until: 0.4, rate: 5.5 }, { until: 1.3, rate: 3 }], drive: [{ from: 0.35, to: 0.55, speed: 6 }, { from: 0.75, to: 0.9, speed: 5 }, { from: 1.2, to: 1.4, speed: 6 }], blows: [cut(0.55, 'right', 3, 11, 9, { push: 1 }), cut(0.9, 'left', 3, 11, 9, { push: 1 }), cut(1.4, 'right', 3.1, 16, 18)] },
    { id: 'step', from: 3, to: 9, weight: 3, end: 1.6, aim: [{ until: 0.55, rate: 6 }], drive: [{ from: 0.55, to: 0.8, speed: 17 }], blows: [thrust(0.78, 3.6, 17, 18)] },
    { id: 'heavy', from: 0, to: 3.6, weight: 2, end: 2, aim: [{ until: 0.85, rate: 4 }], drive: [{ from: 0.8, to: 1.05, speed: 5 }], blows: [over(1.05, 1.9, 1.3, 20, 24)] },
    { id: 'riposte', from: 0, to: 0, weight: 0, end: 1.6, aim: [{ until: 0.4, rate: 6 }], drive: [{ from: 0.35, to: 0.52, speed: 7 }], blows: [thrust(0.55, 3.4, 18, 20)] },
  ],
}
