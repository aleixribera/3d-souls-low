// The player's actions in time: the dash's slowing speed, a blow's clock (held at a charge, waiting on a zip, a whiff
// over-swinging), whether a blow touched anyone, its lunge against the run it carried in, and a drink's heal over its
// span. Rebuilt from the old game's Player.update ROLL, ATTACK and USE_ITEM cases (src/game/player.js), the same rules
// in the same order, typed. The legacy keeps the presses, events, hitboxes and states.
//
// Simulation code: no DOM, no Three, no module state. Allocates nothing.

import { PHASE, type Moment } from '../combat/timeline.ts';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** The dash's speed `t` s in: `speed`, slowing by `slow` x (t / time)^2. */
export function dashSpeed(t: number, time: number, speed: number, slow: number): number {
  const p = t / time;
  return speed * (1 - slow * p * p);
}

/** A blow's clock after a step: held still while charging (`charging`), never back before `t0`, waiting at `waitAt` (a
 *  zip not yet arrived), and slower by `whiffMul` once it whiffed. */
export function blowClock(t0: number, t: number, dt: number, charging: boolean, waitAt: number, whiffed: boolean, whiffMul: number): number {
  if (charging) return t;
  return Math.min(Math.max(t0, waitAt), t + (whiffed ? dt / whiffMul : dt));
}

/** A blow whose last strike is out (follow-through or recovery) without touching anyone is a whiff. */
export const whiffs = (tl: Moment, hits: number, touched: boolean, whiffed: boolean): boolean =>
  !touched && !whiffed && tl.hitIndex === hits - 1 && (tl.phase === PHASE.FOLLOW || tl.phase === PHASE.RECOVERY);

/** A new strike's hitbox opens: active now, and not already in this strike. */
export const strikeOpens = (tl: Moment, prev: Moment): boolean =>
  tl.phase === PHASE.ACTIVE && (prev.phase !== PHASE.ACTIVE || prev.hitIndex !== tl.hitIndex);

export interface LungeTuning { lungeStart: number; walkSpeed: number; carryTime: number }

/** The blow's forward speed: its lunge (past `lungeStart`, or its charge point, of the wind-up, and while active) or the
 *  run it carried in (`p.carry`, easing off over `carryTime`), the faster; none while a charge is held. */
export function blowSpeed(p: { carry?: number }, tl: Moment, lunge: number, chargeAt: number | null, holding: boolean, dt: number, T: LungeTuning): number {
  const from = chargeAt !== null ? Math.max(T.lungeStart, chargeAt) : T.lungeStart;
  const lunging = !holding && (tl.phase === PHASE.ACTIVE || (tl.phase === PHASE.STARTUP && tl.p > from));
  p.carry = Math.max(0, (p.carry || 0) - T.walkSpeed / T.carryTime * dt);
  return holding ? 0 : Math.max(lunging ? lunge : 0, p.carry);
}

export interface Draught { heal?: number; healStart: number; healDuration: number }

/** Health a drink gives over one step ending `t` s in, at `rate` x its pace: its heal spread over its span. */
export function drinkHeal(t: number, dt: number, rate: number, I: Draught): number {
  if (!I.heal) return 0;
  const t0 = (t - dt) * rate, t1 = t * rate;
  return I.heal * (clamp(t1 - I.healStart, 0, I.healDuration) - clamp(t0 - I.healStart, 0, I.healDuration)) / I.healDuration;
}
