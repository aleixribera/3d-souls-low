/** The player's kit. Every number that decides how the duel feels is in this file. */

interface Strike {
  /** When it lands, when defence or the next blow may cut it short, and when it is over. */
  hit: number
  cancel: number
  end: number
  reach: number
  half: number
  damage: number
  posture: number
  /** How far it may carry the player to reach the target. */
  lunge: number
  stamina: number
}

export const STRIKES: Record<string, Strike> = {
  light1: { hit: 0.17, cancel: 0.27, end: 0.5, reach: 2.5, half: 1.2, damage: 9, posture: 3, lunge: 1.8, stamina: 11 },
  light2: { hit: 0.15, cancel: 0.25, end: 0.5, reach: 2.5, half: 1.2, damage: 9, posture: 3, lunge: 1.4, stamina: 11 },
  light3: { hit: 0.19, cancel: 0.31, end: 0.55, reach: 2.7, half: 1.0, damage: 11, posture: 4, lunge: 1.6, stamina: 13 },
  light4: { hit: 0.32, cancel: 0.52, end: 0.8, reach: 2.9, half: 1.5, damage: 20, posture: 9, lunge: 2.2, stamina: 20 },
  heavy: { hit: 0.55, cancel: 0.75, end: 1.0, reach: 3.1, half: 0.9, damage: 26, posture: 15, lunge: 2.4, stamina: 28 },
  riposte: { hit: 0.13, cancel: 0.3, end: 0.55, reach: 3.0, half: 1.0, damage: 24, posture: 12, lunge: 3.2, stamina: 8 },
}
export const STRING = ['light1', 'light2', 'light3', 'light4']

export const PLAYER = {
  hp: 100,
  /** An action may start with any stamina left at all, and may spend the last of it. */
  stamina: 100,
  staminaBack: 46,
  /** Seconds after spending before it comes back. */
  staminaWait: 0.5,
  /** What a deflect gives back. */
  deflectBreath: 18,
  radius: 0.4,
  run: 6.4,
  /** How fast speed changes, per second: quick to start, quicker to stop. */
  accel: 14,
  guardWalk: 2.8,
  turn: 16,
  /** How long a press waits for its chance. */
  queue: 0.28,
  /** Seconds after a guard press in which a blow is deflected; each miss in a row uses the next, shorter one. */
  deflect: [0.27, 0.17, 0.09],
  forgive: 0.6,
  guardHalf: 1.9,
  /** Share of a blow's damage that a held guard lets through. */
  chip: 0.3,
  edge: 0.9,
  /** Seconds between a riposte and its echo, for who has one. */
  again: 0.24,
  /** Deflects in a row that still count for more. */
  streak: 6,
  dash: { time: 0.32, distance: 4.4, safeFrom: 0.02, safeTo: 0.27, stamina: 24 },
  hurt: 0.42,
  hurtCancel: 0.24,
  guardbroken: 1.1,
  rally: 4,
  /** Share of damage dealt that comes back as health while there is a rally. */
  rallyBack: 0.45,
  finish: { reach: 4.2, hit: 0.95, end: 1.5, damage: 160, heal: 30 },
  /** Blows on a foe that is not open only do this share. */
  guarded: 0.7,
  aimRange: 10,
}
