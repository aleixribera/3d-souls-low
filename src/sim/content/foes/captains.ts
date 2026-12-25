import type { FoeKind } from '../../types.ts'
import { bolt, cut, over, ram, ring, thrust } from './make.ts'

/** Those who hold the middle of each long way: something from the rabble that has grown into a name. Shorter fights than the wardens at the end, and each with one demand. */

/** Slow as the sleepers, and big enough to be read from across the room. It asks for nothing but a guard. */
export const sleepwalker: FoeKind = {
  id: 'sleepwalker', name: 'The Sleepwalker', boss: true, captain: true, model: 'novice', size: 1.7, tint: [0.7, 0.8, 1.15],
  hp: 260, posture: 84, radius: 0.8, height: 3.2, speed: 2.2, keep: 3.4,
  rest: [[1.2, 2]], phases: [], recoil: 2.2, broken: 4,
  lines: { wake: 'Is it morning?', phase: '', end: 'Not yet, then.' },
  attacks: [
    { id: 'swing', from: 0, to: 4.6, weight: 3, end: 2.7, aim: [{ until: 1, rate: 3.4 }], drive: [{ from: 0.95, to: 1.25, speed: 4 }], blows: [over(1.25, 2.4, 1.6, 15, 20)] },
    { id: 'pair', from: 0, to: 4.4, weight: 3, end: 2.9, aim: [{ until: 0.8, rate: 3.6 }, { until: 1.6, rate: 2.2 }], drive: [{ from: 0.75, to: 1, speed: 3.5 }, { from: 1.5, to: 1.75, speed: 3.5 }], blows: [cut(1, 'right', 3.9, 10, 12, { push: 1 }), cut(1.75, 'left', 3.9, 12, 18)] },
  ],
}

/** Never where it was. Send its own clappers back, or run it down. */
export const falconer: FoeKind = {
  id: 'falconer', name: 'The Falconer', boss: true, captain: true, model: 'fowler', size: 1.5, tint: [1.25, 0.8, 0.7],
  hp: 340, posture: 80, radius: 0.7, height: 3.1, speed: 4.4, keep: 8.5,
  rest: [[0.8, 1.5]], phases: [], recoil: 1.6, broken: 3.6,
  lines: { wake: 'Everything I kept flew off. You will not.', phase: '', end: 'Fly, then.' },
  attacks: [
    { id: 'cast', from: 4, to: 18, weight: 4, end: 2.4, aim: [{ until: 1.4, rate: 5.5 }], blows: [bolt(0.85, 11, 16), bolt(1.35, 12, 16)] },
    { id: 'stoop', from: 3.5, to: 11, weight: 3, end: 2, aim: [{ until: 0.75, rate: 5.5 }], drive: [{ from: 0.75, to: 1.05, speed: 15 }], blows: [thrust(1, 4.4, 15, 18)] },
    { id: 'jesses', from: 0, to: 4, weight: 3, end: 2.1, aim: [{ until: 0.55, rate: 5 }, { until: 1.1, rate: 3 }], blows: [cut(0.7, 'right', 3.6, 10, 10, { push: 1 }), cut(1.2, 'left', 3.6, 13, 18, { push: 6 })] },
  ],
}

/** The biggest door in the tower, and someone behind it. */
export const gatewarden: FoeKind = {
  id: 'gatewarden', name: 'The Shut Gate', boss: true, captain: true, shield: true, model: 'pavise', size: 1.45, tint: [0.7, 1, 1],
  hp: 480, posture: 110, radius: 0.9, height: 3.1, speed: 2.8, keep: 3.6,
  rest: [[0.8, 1.5]], phases: [], recoil: 2.1, broken: 4,
  lines: { wake: 'No.', phase: '', end: 'Yes.' },
  attacks: [
    { id: 'chop', from: 0, to: 4.6, weight: 3, end: 2.5, aim: [{ until: 0.95, rate: 3.4 }], drive: [{ from: 0.9, to: 1.2, speed: 4.5 }], blows: [over(1.2, 2.6, 1.7, 20, 24)] },
    { id: 'shut', from: 0, to: 4.2, weight: 3, end: 2.6, aim: [{ until: 0.7, rate: 3.8 }, { until: 1.3, rate: 2.4 }], drive: [{ from: 0.65, to: 0.9, speed: 5 }, { from: 1.25, to: 1.5, speed: 5 }], blows: [cut(0.9, 'left', 3.6, 12, 18, { push: 3 }), cut(1.5, 'right', 3.9, 14, 20, { push: 6 })] },
    { id: 'gate', from: 4, to: 13, weight: 3, end: 2.7, aim: [{ until: 0.95, rate: 4 }], drive: [{ from: 1.05, to: 1.65, speed: 12 }], blows: [ram(1.07, 0.56, 1.4, 19)] },
  ],
}

/** The loudest of the choir. It never stops for breath, so take it when it does. */
export const precentor: FoeKind = {
  id: 'precentor', name: 'The Precentor', boss: true, captain: true, model: 'cantor', size: 1.55, tint: [0.75, 1.1, 0.8],
  hp: 470, posture: 96, radius: 0.75, height: 3.1, speed: 3.4, keep: 5,
  rest: [[0.8, 1.5]], phases: [], recoil: 1.8, broken: 3.8,
  lines: { wake: 'From the beginning. All of you.', phase: '', end: 'Rest. It says: rest.' },
  attacks: [
    { id: 'canticle', from: 0, to: 10, weight: 3, end: 3, aim: [{ until: 0.7, rate: 3.5 }], blows: [ring(1, 8, 14, 8), ring(1.7, 8, 14, 8)] },
    { id: 'verse', from: 4, to: 18, weight: 3, end: 2.6, aim: [{ until: 1.6, rate: 5 }], blows: [bolt(0.85, 11, 13), bolt(1.25, 11, 13), bolt(1.65, 11, 13)] },
    { id: 'baton', from: 0, to: 5, weight: 4, end: 2.9, aim: [{ until: 0.6, rate: 4.5 }, { until: 1.7, rate: 2.8 }], drive: [{ from: 0.5, to: 0.75, speed: 5 }, { from: 1.6, to: 1.85, speed: 6 }], blows: [cut(0.75, 'right', 4.2, 11, 11, { push: 1 }), cut(1.2, 'left', 4.2, 11, 11, { push: 1 }), thrust(1.85, 4.8, 16, 18)] },
  ],
}

/** A long blade and no hurry. Press it and it answers. */
export const headsman: FoeKind = {
  id: 'headsman', name: 'The Headsman', boss: true, captain: true, model: 'penitent', size: 1.4, tint: [0.75, 0.6, 0.6],
  hp: 540, posture: 112, radius: 0.7, height: 2.9, speed: 4.2, keep: 4.2, parry: { after: 4, answer: 'answer' },
  rest: [[0.6, 1.2]], phases: [], recoil: 1.6, broken: 3.8,
  lines: { wake: 'I was merciful, up there. One blow.', phase: '', end: 'One blow. Thank you.' },
  attacks: [
    { id: 'block', from: 0, to: 5, weight: 3, end: 2.7, aim: [{ until: 1.25, rate: 3.6 }], drive: [{ from: 1.2, to: 1.5, speed: 7 }], blows: [over(1.5, 2.8, 1.6, 26, 28)] },
    { id: 'verse', from: 0, to: 4.6, weight: 3, end: 2.9, aim: [{ until: 0.5, rate: 5 }, { until: 1.75, rate: 3 }], drive: [{ from: 0.45, to: 0.7, speed: 5 }, { from: 1, to: 1.2, speed: 4 }, { from: 1.65, to: 1.95, speed: 6 }], blows: [cut(0.7, 'right', 4.2, 12, 10, { push: 1 }), cut(1.2, 'left', 4.2, 12, 10, { push: 1 }), cut(1.95, 'low', 4.4, 18, 20)] },
    { id: 'plea', from: 4, to: 10, weight: 3, end: 1.9, aim: [{ until: 0.65, rate: 6 }], drive: [{ from: 0.65, to: 0.92, speed: 16 }], blows: [thrust(0.9, 4.8, 18, 18)] },
    { id: 'answer', from: 0, to: 0, weight: 0, end: 1.9, aim: [{ until: 0.45, rate: 6 }], drive: [{ from: 0.4, to: 0.6, speed: 6 }], blows: [cut(0.6, 'right', 4.2, 14, 12, { push: 1 }), cut(0.95, 'left', 4.2, 16, 18)] },
  ],
}

/** It burns whoever stands near it for long. */
export const stoker: FoeKind = {
  id: 'stoker', name: 'The Stoker', boss: true, captain: true, model: 'censer', size: 1.65, tint: [0.8, 0.8, 0.95],
  hp: 560, posture: 110, radius: 0.8, height: 3, speed: 3.8, keep: 4.2,
  rest: [[0.7, 1.3]], phases: [], recoil: 1.8, broken: 3.8,
  lines: { wake: 'More. It has to be hotter.', phase: '', end: 'It went out. It went out!' },
  attacks: [
    { id: 'swing', from: 0, to: 4.8, weight: 4, end: 2.8, aim: [{ until: 0.6, rate: 4.5 }, { until: 1.7, rate: 2.6 }], drive: [{ from: 0.55, to: 0.8, speed: 5 }, { from: 1.15, to: 1.35, speed: 4 }, { from: 1.65, to: 1.9, speed: 4 }], blows: [cut(0.8, 'right', 4.2, 12, 11, { push: 1 }), cut(1.35, 'left', 4.2, 12, 11, { push: 1 }), over(1.9, 2.6, 1.7, 18, 20)] },
    { id: 'breath', from: 0, to: 4, weight: 3, end: 2.1, aim: [{ until: 0.6, rate: 3 }], blows: [{ t: 1.05, for: 0.12, by: 'stamp', shape: { type: 'disc', z: 0, r: 4.2 }, damage: 20, posture: 0, red: true, push: 9 }] },
    { id: 'coals', from: 4.5, to: 17, weight: 3, end: 2.5, aim: [{ until: 1.5, rate: 4.5 }], blows: [bolt(0.8, 12, 14), bolt(1.45, 12, 14)] },
  ],
}

/** It let the cages down, and it can haul you up. */
export const winchman: FoeKind = {
  id: 'winchman', name: 'The Winchman', boss: true, captain: true, model: 'ropehand', size: 1.55, tint: [1, 0.7, 1.05],
  hp: 620, posture: 116, radius: 0.8, height: 3.2, speed: 3.7, keep: 5,
  rest: [[0.6, 1.2]], phases: [], recoil: 1.7, broken: 3.8,
  lines: { wake: 'Going down? Everyone is, now.', phase: '', end: 'Mind the drop.' },
  attacks: [
    { id: 'haul', from: 4, to: 14, weight: 3, end: 2.5, aim: [{ until: 0.8, rate: 5 }], drive: [{ from: 0.8, to: 1.1, speed: 17 }, { from: 1.3, to: 1.55, speed: 5 }], blows: [thrust(1.05, 5, 15, 14, { push: 1 }), cut(1.6, 'left', 4.4, 15, 18, { push: 6 })] },
    { id: 'coil', from: 0, to: 5, weight: 4, end: 3, aim: [{ until: 0.5, rate: 5 }, { until: 1.9, rate: 3 }], drive: [{ from: 0.45, to: 0.7, speed: 5 }, { from: 0.9, to: 1.9, speed: 3 }], blows: [cut(0.7, 'right', 4.3, 10, 9, { push: 1 }), cut(1.05, 'left', 4.3, 10, 9, { push: 1 }), cut(1.4, 'right', 4.3, 10, 9, { push: 1 }), over(2.05, 2.6, 1.7, 19, 20)] },
    { id: 'drop', from: 0, to: 9, weight: 2, end: 2.5, aim: [{ until: 0.8, rate: 3.5 }], blows: [ring(1.1, 9, 16, 10)] },
  ],
}

/** It has never seen the thing it strikes at, and does not need to. */
export const blindverger: FoeKind = {
  id: 'blindverger', name: 'The Blind Verger', boss: true, captain: true, model: 'verger', size: 1.35, tint: [0.6, 0.62, 1.25],
  hp: 680, posture: 128, radius: 0.9, height: 3.5, speed: 3.6, keep: 4.2,
  rest: [[0.6, 1.2]], phases: [], recoil: 1.8, broken: 3.8,
  lines: { wake: 'Walk. Let me hear you walk.', phase: '', end: 'Quiet feet. Clever feet.' },
  attacks: [
    { id: 'tap', from: 0, to: 5, weight: 4, end: 3.1, aim: [{ until: 0.8, rate: 4 }, { until: 2, rate: 2.6 }], drive: [{ from: 0.7, to: 0.95, speed: 5 }, { from: 2, to: 2.2, speed: 8 }], blows: [cut(0.95, 'right', 4.4, 13, 12, { push: 1 }), cut(1.3, 'left', 4.4, 13, 12, { push: 1 }), over(2.2, 2.8, 1.8, 22, 22)] },
    { id: 'listen', from: 0, to: 11, weight: 2, end: 2.9, aim: [{ until: 0.9, rate: 3 }], blows: [ring(1.1, 9, 15, 11), ring(1.6, 9, 15, 11)] },
    { id: 'charge', from: 5, to: 15, weight: 3, end: 2.5, aim: [{ until: 0.85, rate: 4.5 }], drive: [{ from: 0.95, to: 1.55, speed: 14 }], blows: [ram(0.97, 0.56, 1.4, 20)] },
  ],
}

/** It carried water to the dead until the dead were all there was. */
export const almoner: FoeKind = {
  id: 'almoner', name: 'The Almoner', boss: true, captain: true, model: 'fontbearer', size: 1.25, tint: [1.2, 1, 0.8],
  hp: 760, posture: 140, radius: 1, height: 3.4, speed: 2.9, keep: 4.2,
  rest: [[0.7, 1.3]], phases: [], recoil: 2, broken: 4,
  lines: { wake: 'Drink. You look like ash.', phase: '', end: 'Empty, at last. My arms.' },
  attacks: [
    { id: 'pour', from: 0, to: 5.2, weight: 3, end: 2.8, aim: [{ until: 1.1, rate: 3.4 }], drive: [{ from: 1.05, to: 1.35, speed: 5 }], blows: [over(1.35, 2.8, 1.9, 22, 24, { push: 2 }), ring(1.75, 7, 15, 9)] },
    { id: 'round', from: 0, to: 4.8, weight: 3, end: 3, aim: [{ until: 0.75, rate: 3.8 }, { until: 1.9, rate: 2.4 }], drive: [{ from: 0.7, to: 0.95, speed: 4 }, { from: 1.85, to: 2.1, speed: 6 }], blows: [cut(0.95, 'right', 4.4, 14, 14, { push: 2 }), cut(2.1, 'left', 4.6, 19, 22, { push: 6 })] },
    { id: 'alms', from: 5, to: 17, weight: 3, end: 2.6, aim: [{ until: 1.5, rate: 4 }], blows: [bolt(0.9, 14, 12), bolt(1.5, 14, 12)] },
  ],
}

/** Two who took the vow together. One is quick, one is patient, and neither waits for the other. */
const vow: Pick<FoeKind, 'boss' | 'captain' | 'model' | 'size' | 'radius' | 'height' | 'phases' | 'recoil' | 'broken' | 'parry'> = {
  boss: true, captain: true, model: 'penitent', size: 1.3, radius: 0.65, height: 2.7, phases: [], recoil: 1.5, broken: 3.6, parry: { after: 4, answer: 'answer' },
}
export const firstvow: FoeKind = {
  ...vow, id: 'firstvow', name: 'First Vow', tint: [1.3, 1.1, 0.8], hp: 460, posture: 104, speed: 4.6, keep: 4, rest: [[0.5, 1]],
  lines: { wake: 'We said we would go down together.', phase: '', end: 'Go on. I will catch up.' },
  attacks: [
    { id: 'verse', from: 0, to: 4.4, weight: 3, end: 2.6, aim: [{ until: 0.45, rate: 5.5 }, { until: 1.5, rate: 3.2 }], drive: [{ from: 0.4, to: 0.62, speed: 6 }, { from: 0.8, to: 1, speed: 4 }, { from: 1.45, to: 1.65, speed: 6 }], blows: [cut(0.62, 'right', 3.9, 12, 10, { push: 1 }), cut(0.95, 'left', 3.9, 12, 10, { push: 1 }), cut(1.65, 'right', 4.1, 17, 18)] },
    { id: 'plea', from: 3.5, to: 10, weight: 4, end: 1.8, aim: [{ until: 0.6, rate: 6 }], drive: [{ from: 0.6, to: 0.86, speed: 17 }], blows: [thrust(0.84, 4.6, 17, 18)] },
    { id: 'answer', from: 0, to: 0, weight: 0, end: 1.8, aim: [{ until: 0.4, rate: 6 }], drive: [{ from: 0.35, to: 0.55, speed: 6 }], blows: [cut(0.55, 'right', 3.9, 14, 12, { push: 1 }), cut(0.9, 'left', 3.9, 15, 18)] },
  ],
}
export const lastvow: FoeKind = {
  ...vow, id: 'lastvow', name: 'Last Vow', tint: [0.55, 0.6, 0.85], hp: 520, posture: 116, speed: 3.6, keep: 5.2, rest: [[0.8, 1.5]],
  lines: { wake: 'And we did.', phase: '', end: 'Together, I said.' },
  attacks: [
    { id: 'block', from: 0, to: 4.8, weight: 3, end: 2.6, aim: [{ until: 1.1, rate: 3.8 }], drive: [{ from: 1.05, to: 1.35, speed: 7 }], blows: [over(1.35, 2.6, 1.6, 23, 26)] },
    { id: 'canon', from: 0, to: 4.6, weight: 3, end: 3, aim: [{ until: 0.8, rate: 4 }, { until: 2, rate: 2.8 }], drive: [{ from: 0.75, to: 1, speed: 4 }, { from: 1.95, to: 2.2, speed: 6 }], blows: [cut(1, 'left', 4, 14, 14, { push: 2 }), cut(2.2, 'right', 4.2, 19, 22, { push: 5 })] },
    { id: 'dirge', from: 0, to: 10, weight: 2, end: 2.4, aim: [{ until: 0.7, rate: 3.5 }], blows: [ring(1.05, 8, 16, 10)] },
    { id: 'answer', from: 0, to: 0, weight: 0, end: 1.9, aim: [{ until: 0.5, rate: 6 }], drive: [{ from: 0.45, to: 0.65, speed: 6 }], blows: [cut(0.65, 'right', 4, 14, 14, { push: 1 }), cut(1.05, 'left', 4, 17, 20)] },
  ],
}

/** The eldest of the novices, and he has not come alone. */
export const headboy: FoeKind = {
  id: 'headboy', name: 'The Eldest Novice', boss: true, captain: true, model: 'novice', size: 1.5, tint: [1.4, 1.05, 0.5],
  hp: 400, posture: 92, radius: 0.72, height: 2.9, speed: 3.8, keep: 3.8,
  rest: [[0.7, 1.4]], phases: [], recoil: 1.8, broken: 3.8,
  lines: { wake: 'Ring for him, brothers. Ring!', phase: '', end: 'I only wanted... to be heard.' },
  attacks: [
    { id: 'rounds', from: 0, to: 4.8, weight: 4, end: 2.7, aim: [{ until: 0.55, rate: 5 }, { until: 1.5, rate: 3 }], drive: [{ from: 0.5, to: 0.75, speed: 5 }, { from: 1, to: 1.2, speed: 4 }, { from: 1.45, to: 1.7, speed: 5 }], blows: [cut(0.75, 'right', 3.9, 10, 10, { push: 1 }), cut(1.2, 'left', 3.9, 10, 10, { push: 1 }), over(1.7, 2.4, 1.6, 15, 18)] },
    { id: 'rush', from: 4, to: 12, weight: 3, end: 2.4, aim: [{ until: 0.85, rate: 4.5 }], drive: [{ from: 1, to: 1.45, speed: 13 }], blows: [ram(1.02, 0.42, 1.2, 16)] },
    { id: 'bang', from: 0, to: 4, weight: 2, end: 2.2, aim: [{ until: 0.7, rate: 3 }], blows: [ring(1, 7, 14, 9)] },
  ],
}

/** She sells what comes up in the nets. She comes up in them too. */
export const eelwife: FoeKind = {
  id: 'eelwife', name: 'The Eelwife', boss: true, captain: true, model: 'eeler', size: 1.45, tint: [1.2, 0.7, 0.9],
  hp: 520, posture: 104, radius: 0.75, height: 3, speed: 4.2, keep: 5.5,
  rest: [[0.6, 1.2]], phases: [], recoil: 1.8, broken: 3.8,
  lines: { wake: 'Fresh. Oh, you are fresh.', phase: '', end: 'Throw me back.' },
  attacks: [
    { id: 'net', from: 3, to: 18, weight: 4, end: 3.4, aim: [{ until: 0.4, rate: 3 }, { until: 2, rate: 12 }], under: [{ from: 0.45, to: 1.8, speed: 11 }], drive: [{ from: 2.4, to: 2.65, speed: 6 }], blows: [cut(2.08, 'low', 4.2, 14, 12, { push: 1 }), over(2.65, 2.6, 1.7, 18, 20)] },
    { id: 'gut', from: 0, to: 5, weight: 4, end: 2.4, aim: [{ until: 0.5, rate: 5 }, { until: 1.35, rate: 3 }], drive: [{ from: 0.45, to: 0.68, speed: 6 }, { from: 1.3, to: 1.55, speed: 8 }], blows: [cut(0.68, 'right', 4.1, 12, 10, { push: 1 }), cut(1, 'left', 4.1, 12, 10, { push: 1 }), thrust(1.55, 4.6, 16, 18)] },
    { id: 'slip', from: 0, to: 3.6, weight: 2, end: 2.7, aim: [{ until: 0.3, rate: 3 }, { until: 1.55, rate: 12 }], under: [{ from: 0.35, to: 1.4, speed: 7 }], blows: [cut(1.66, 'left', 4, 15, 18, { push: 6 })] },
  ],
}

/** What comes out of its tub was hot a moment ago. */
export const quencher: FoeKind = {
  id: 'quencher', name: 'The Quencher', boss: true, captain: true, model: 'fontbearer', size: 1.3, tint: [0.75, 0.95, 1.4],
  hp: 640, posture: 126, radius: 1, height: 3.5, speed: 3, keep: 4.6,
  rest: [[0.7, 1.3]], phases: [], recoil: 1.9, broken: 4,
  lines: { wake: 'You are red hot. Let me.', phase: '', end: 'Hiss.' },
  attacks: [
    { id: 'steam', from: 0, to: 13, weight: 3, end: 3.1, aim: [{ until: 0.9, rate: 3.2 }], blows: [ring(1.1, 9, 15, 8), { t: 1.75, for: 12 / 8, by: 'stamp', shape: { type: 'wave', z: 0, speed: 8, max: 12, width: 0.9 }, damage: 15, posture: 20, push: 5 }] },
    { id: 'plunge', from: 0, to: 5.4, weight: 3, end: 2.7, aim: [{ until: 1.15, rate: 3.4 }], drive: [{ from: 1.1, to: 1.4, speed: 6 }], blows: [over(1.4, 2.9, 1.9, 23, 26)] },
    { id: 'ladle', from: 0, to: 5, weight: 3, end: 3, aim: [{ until: 0.7, rate: 4 }, { until: 1.8, rate: 2.6 }], drive: [{ from: 0.65, to: 0.9, speed: 5 }, { from: 1.75, to: 2, speed: 6 }], blows: [cut(0.9, 'left', 4.5, 13, 12, { push: 1 }), cut(1.35, 'right', 4.5, 13, 12, { push: 1 }), cut(2, 'left', 4.7, 18, 20, { push: 6 })] },
  ],
}

/** The seam closed over it, and it kept walking. */
export const orebound: FoeKind = {
  id: 'orebound', name: 'The Orebound', boss: true, captain: true, model: 'slagman', size: 1.35, tint: [0.85, 0.65, 1.4],
  hp: 640, posture: 140, radius: 1, height: 3.4, speed: 3.1, keep: 4, bronze: { rings: 4, answer: 'crack' },
  rest: [[0.6, 1.2]], phases: [], recoil: 2.4, broken: 4.2,
  lines: { wake: 'I am the wall you came through.', phase: '', end: 'Light. There is a light in me.' },
  attacks: [
    { id: 'fall', from: 0, to: 5.2, weight: 3, end: 2.6, aim: [{ until: 1, rate: 3.4 }], drive: [{ from: 0.95, to: 1.25, speed: 6 }], blows: [over(1.25, 2.8, 1.8, 23, 26)] },
    { id: 'drift', from: 0, to: 5, weight: 3, end: 3.2, aim: [{ until: 0.75, rate: 3.8 }, { until: 2, rate: 2.6 }], drive: [{ from: 0.65, to: 0.9, speed: 4 }, { from: 1.3, to: 1.5, speed: 4 }, { from: 2, to: 2.2, speed: 6 }], blows: [cut(0.9, 'right', 4.5, 13, 11, { push: 1 }), cut(1.5, 'left', 4.5, 13, 11, { push: 1 }), cut(2.2, 'right', 4.6, 19, 20, { push: 5 })] },
    { id: 'shaft', from: 4.5, to: 15, weight: 3, end: 2.6, aim: [{ until: 0.9, rate: 4 }], drive: [{ from: 1, to: 1.6, speed: 14 }], blows: [ram(1.02, 0.56, 1.5, 21)] },
    { id: 'crack', from: 0, to: 0, weight: 0, end: 2, aim: [{ until: 0.4, rate: 4 }], blows: [ring(0.8, 7, 18, 10)] },
  ],
}

/** It has carried every one of them, and has room for one more. */
export const pallbearer: FoeKind = {
  id: 'pallbearer', name: 'The Pallbearer', boss: true, captain: true, model: 'bearer', size: 1.25, tint: [0.8, 0.8, 1.05],
  hp: 860, posture: 156, radius: 1, height: 3.4, speed: 3.5, keep: 4.4,
  rest: [[0.6, 1.2]], phases: [], recoil: 1.9, broken: 4,
  lines: { wake: 'You are the right size.', phase: '', end: 'Put me down gently.' },
  attacks: [
    { id: 'lid', from: 0, to: 5.4, weight: 4, end: 3, aim: [{ until: 0.8, rate: 4 }, { until: 1.9, rate: 2.6 }], drive: [{ from: 0.7, to: 0.95, speed: 5 }, { from: 1.85, to: 2.1, speed: 6 }], blows: [cut(0.95, 'right', 4.6, 15, 13, { push: 1 }), cut(1.4, 'left', 4.6, 15, 13, { push: 1 }), over(2.1, 2.9, 1.9, 24, 24)] },
    { id: 'inter', from: 3, to: 18, weight: 3, end: 3.2, aim: [{ until: 0.4, rate: 3 }, { until: 2.05, rate: 12 }], under: [{ from: 0.45, to: 1.85, speed: 11 }], blows: [over(2.2, 1.8, 2.3, 26, 28)] },
    { id: 'procession', from: 4, to: 14, weight: 2, end: 2.5, aim: [{ until: 0.85, rate: 4.5 }], drive: [{ from: 0.95, to: 1.5, speed: 14 }], blows: [ram(0.97, 0.52, 1.5, 22)] },
  ],
}
