// The counter's timing, as in Shadow of War: the blue sign over a foe's head is the counter window, "literally as long
// as the indicator is visible". Rebuilt from the old game's counterOpen / parryTiming / dashOutlasts
// (src/game/combat.js), the same rules, typed. Where the blow is (reach, front, walls) stays with the caller: these
// read only the blow's clock.
//
// A foe that is no boss: open from the wind-up's first frame until `hold` s into its strike.
// A boss: from `lead` s before its strike (real seconds: a fast boss's wind-up clock runs quicker) until `grace` s in.
// `wide` (Keen Eye) stretches both edges.
//
// Simulation code: no DOM, no Three, nothing allocated (it runs for every foe every step).

import { PS } from '../player/states.ts';

export const WINDUP = 'windup';
export const ACTIVE = 'active';

export interface CounterTuning {
  /** A boss: seconds before the strike the window opens. */
  lead: number;
  /** A foe that is no boss: seconds into the strike it stays open. */
  hold: number;
  /** A boss: seconds into the strike it stays open. */
  grace: number;
}

export interface BlowHit { startup: number; active: number }

/** An attacker mid-blow, as the old game's Enemy already is. */
export interface Blow {
  state: string;
  stateTime: number;
  hitIndex: number;
  attack: { hits: BlowHit[] } | null;
  isBoss(): boolean;
  /** How much faster than real time its wind-up clock runs. */
  windupRate(): number;
}

/** Real seconds until its strike lands (negative once it is landing), or null when it is neither winding up nor striking. */
export function strikeIn(e: Blow): number | null {
  if (!e.attack) return null;
  if (e.state === WINDUP) return (e.attack.hits[e.hitIndex].startup - e.stateTime) / e.windupRate();
  if (e.state === ACTIVE) return -e.stateTime;
  return null;
}

/** Whether the blue sign shows: its blow can be countered by its timing alone. The caller has checked the hit is one
 *  a counter can turn at all. */
export function counterOpen(e: Blow, T: CounterTuning, wide = 1): boolean {
  if (!e.attack) return false;
  if (!e.isBoss()) return e.state === WINDUP || e.state === ACTIVE && e.stateTime < T.hold * wide;
  if (e.state === WINDUP) return (e.attack.hits[e.hitIndex].startup - e.stateTime) / e.windupRate() <= T.lead * wide;
  return e.state === ACTIVE && e.stateTime <= T.grace * wide;
}

/** A boss's blow by its clock: seconds until it lands if a counter would turn it now, looking `extra` s further ahead
 *  (an untimed deflect, Keen Eye's ring), else null. */
export function bossCounterIn(e: Blow, T: CounterTuning, wide = 1, extra = 0): number | null {
  const rem = strikeIn(e);
  if (rem === null || rem > T.lead * wide + extra || rem < -T.grace * wide) return null;
  return rem;
}

/** Real seconds until the blow lands if the counter key turns it now, decided by the blow's clock alone (the parry's
 *  own query): a foe that is no boss any time its sign shows; a boss only inside its lead, looking `extra` s further
 *  ahead (an untimed deflect, Keen Eye's ring), else null. The caller has checked the blow is one a counter can turn
 *  at all, and whether the counterer can reach it (front, range). */
export function counterIn(e: Blow, T: CounterTuning, wide = 1, extra = 0): number | null {
  if (!e.attack) return null;
  if (!e.isBoss()) return counterOpen(e, T, wide) ? strikeIn(e) : null;
  return bossCounterIn(e, T, wide, extra);
}

/** Of every entry in `list`, the one whose `timeOf` (seconds from now, null when not this moment's) is the soonest:
 *  the blow that lands first, the one the counter key turns. First wins ties. */
export function earliest<T>(list: readonly T[], timeOf: (e: T) => number | null): T | null {
  let target: T | null = null, best = Infinity;
  for (const e of list) { const t = timeOf(e); if (t !== null && t < best) { best = t; target = e; } }
  return target;
}

/** A player body the deflect rules read. */
export interface Deflecting {
  alive(): boolean;
  /** The armed tap's seconds left (pass 85: the deflect replaced the parry, keeps its name). */
  deflect: number;
  state: string;
  isFree(): boolean;
  perk?: { stance?: number; oath?: number } | null;
}

// Which states Iron Stance deflects from while its Guard is pressed (mid-swing or drinking too).
const STANCE_STATES = new Set<string>([PS.BLOCK, PS.ATTACK, PS.USE_ITEM]);

/** Whether a blow met now can be deflected: from the guard or from standing free (a tap already released), or untimed
 *  by Iron Stance (a pressed Guard, `perk.stance` s left) or Oath Guard (`perk.oath` s, the same from any side). */
export function canDeflect(p: Deflecting): boolean {
  return p.alive() && (p.deflect > 0 && (p.state === PS.BLOCK || p.isFree()) ||
    !!p.perk && ((p.perk.stance || 0) > 0 || (p.perk.oath || 0) > 0) && (p.isFree() || STANCE_STATES.has(p.state)));
}

/** A perfect dodge: decided on the first frame the dash's i-frames meet a blow, and only if the blow is over no later
 *  than the i-frames, counted in whole steps as both live. `own`: whether the blow is the attacker's own strike under
 *  way (a bolt or a seam left behind has no length known here, and counts as dodged). */
export function dashOutlasts(e: Blow, own: boolean, iFramesLeft: number, step: number): boolean {
  const h = own && e.state === ACTIVE && e.attack ? e.attack.hits[e.hitIndex] : null;
  if (!h) return true;
  const more = Math.max(0, Math.ceil((h.active - e.stateTime) / step - 1e-6) - 1);
  return iFramesLeft - more * step > 1e-6;
}
