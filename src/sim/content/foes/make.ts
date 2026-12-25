import type { Blow, Stroke } from '../../types.ts'

/** Shorthand for blows whose animation is drawn from their numbers. Every one says how it is struck. */
type More = Partial<Pick<Blow, 'push' | 'red' | 'for' | 'echo'>>
const blow = (t: number, by: Stroke, shape: Blow['shape'], damage: number, posture: number, more: More): Blow => ({ t, by, for: 0.09, shape, damage, posture, push: 3, ...more })

/** A cut from one side, reaching `r`. */
export const cut = (t: number, by: 'right' | 'left' | 'low', r: number, damage: number, posture: number, more: More = {}): Blow => blow(t, by, { type: 'arc', r, half: 1.4 }, damage, posture, more)
/** From overhead onto a spot `z` ahead. */
export const over = (t: number, z: number, r: number, damage: number, posture: number, more: More = {}): Blow => blow(t, 'over', { type: 'disc', z, r }, damage, posture, { push: 5, ...more })
export const thrust = (t: number, length: number, damage: number, posture: number, more: More = {}): Blow => blow(t, 'thrust', { type: 'lane', length, half: 0.6 }, damage, posture, { push: 4, ...more })
/** Something thrown: it can be sent back. */
export const bolt = (t: number, damage: number, speed = 15, more: More = {}): Blow => blow(t, 'throw', { type: 'bolt', speed, length: 22, half: 0.3 }, damage, 10, { for: 22 / speed, ...more })
/** A red wave over the ground from under its feet. */
export const ring = (t: number, max: number, damage: number, speed = 10): Blow => blow(t, 'stamp', { type: 'wave', z: 0, speed, max, width: 0.85 }, damage, 0, { for: max / speed, red: true, push: 6 })
/** It is the blow itself: a red charge, dangerous for `long` seconds. */
export const ram = (t: number, long: number, r: number, damage: number): Blow => blow(t, 'ram', { type: 'disc', z: 0.6, r }, damage, 0, { for: long, red: true, push: 8 })
