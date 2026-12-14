// The Finishing Blow (Shadow of War's Execution): counters crack a foe's guard; the counter that lands on a guard
// cracked all the way is the blow. Rebuilt from the old game's finisher (src/game/finisher.js): the cracks, the blow's
// damage and length, the flash steps round the foe and their spans through the wind-up, the sequence's clocks, the
// cut's result. The legacy keeps the states, events and look.
//
// Simulation code: no DOM, no Three, no module state.

import { PHASE } from './timeline.ts';

export interface FinisherTuning {
  /** Cracks a guard holds before the next counter is the blow. */
  cracks: number;
  /** A deflect's share of one crack (the string's last blow fills a whole one). */
  deflect: number;
  /** Flash steps through the foe, and how far past its far edge each ends. */
  steps: number;
  past: number;
  damage: { base: number; mul: number; bossMul: number; bossCap: number };
}

export interface Guarded {
  cracks: number;
  posture?: number;
  training?: boolean;
  def: { crackable?: boolean };
  state: string;
}

/** Whether `e`'s guard can crack now: no plain dummy (a `crackable` one does), not already held in the blow. */
export const crackable = (e: Guarded, held: string): boolean => !(e.training && !e.def.crackable) && e.state !== held;

/** A counter landed on `e`: 'due' (its guard was full: this counter is the blow), 'cracked' (one more crack) or
 *  'none' (it can't crack). Counts the crack. */
export function counterCrack(e: Guarded, C: FinisherTuning, held: string): 'due' | 'cracked' | 'none' {
  if (!crackable(e, held)) return 'none';
  if (e.cracks >= C.cracks) return 'due';
  e.cracks++;
  return 'cracked';
}

/** A deflect landed: its share of a crack. 'strain' (not a whole crack yet), 'crack' (the share ran over one: the
 *  guard cracks and that crack is spent) or 'none' (it can't crack, or it is already full). */
export function deflectShare(e: Guarded, C: FinisherTuning, held: string, last: boolean): 'strain' | 'crack' | 'none' {
  if (!crackable(e, held) || e.cracks >= C.cracks) return 'none';
  e.posture = (e.posture || 0) + (last ? 1 : C.deflect);
  if (e.posture < 1 - 1e-6) return 'strain';
  e.posture = Math.max(0, e.posture - 1);
  return 'crack';
}

/** The blow's damage on `e`: a boss's share is capped by its current bar; `more`, the striker's kit's bonus. */
export function finisherDamage(e: { def: { hp: number; critMul?: number } }, boss: boolean, C: FinisherTuning, more = 0): number {
  const D = C.damage, dmg = D.base * (boss ? D.bossMul : D.mul) * (e.def.critMul ?? 1);
  return (boss ? Math.min(dmg, e.def.hp * D.bossCap) : dmg) * (1 + more);
}

/** The whole attack's length in sim seconds: every hit's startup, active and follow, then the recovery. */
export function blowDuration(a: { hits: { startup: number; active: number; follow?: number }[]; recovery: number }): number {
  let n = 0;   // summed in the old order, so the length matches it to the last digit
  for (const h of a.hits) n += h.startup + h.active + (h.follow || 0);
  return n + a.recovery;
}

/** Where the flash steps end: round the foe, each through it from the side the last ended on, a little off the centre
 *  line each time so the cuts cross. Runs once a blow. */
export function stepPoints(p: { x: number; z: number; radius: number }, e: { x: number; z: number; radius: number }, C: FinisherTuning): { x: number; z: number }[] {
  const R = e.radius + p.radius + C.past, out: { x: number; z: number }[] = [];
  let a = Math.atan2(p.x - e.x, p.z - e.z);
  for (let i = 0; i < C.steps; i++) {
    a += Math.PI + (i % 2 ? -0.5 : 0.5);
    out.push({ x: e.x + Math.sin(a) * R, z: e.z + Math.cos(a) * R });
  }
  return out;
}

/** The cuts open on `e` for `dmg`: whether they are lethal (a dummy never falls). With `apply` (solo; online the server
 *  owns the bar) the bar drops, never below one until the blow ends. */
export function finisherCut(e: { hp: number; training?: boolean }, dmg: number, apply: boolean): boolean {
  const lethal = !e.training && e.hp - dmg <= 0;
  if (apply) e.hp = Math.max(1, e.hp - dmg);
  return lethal;
}

// --- The blow's sequence timing: every clock below is s from the attack's start, and all of it is worked out once
// a blow (start stores it on the exec state); the update reads it every step.

export interface FinisherTiming {
  /** The span one flash step has of the wind-up. */
  span: number;
  /** The impact moment: the first hit's wind-up ends and the cuts open on the held foe. */
  impact: number;
  /** Where the recovery begins: the clock jumps there when the held foe leaves early, so the stance holds the rest. */
  recovery: number;
}

/** The blow's sequence timing: the flash steps' span through the wind-up (`C.steps` of them), the impact moment and
 *  where the recovery begins. */
export function sequenceTiming(a: { hits: { startup: number; active: number; follow?: number }[]; recovery: number }, C: FinisherTuning): FinisherTiming {
  let t = 0;   // summed in the pose clock's order, so the recovery start matches it to the last digit
  for (const h of a.hits) { t += h.startup; t += h.active; t += h.follow || 0; }
  return { span: a.hits[0].startup / C.steps, impact: a.hits[0].startup, recovery: t };
}

/** Which flash step `t0` s into the wind-up is (0-based), the last one capping. */
export function flashStepAt(t0: number, span: number, steps: number): number {
  return Math.min(steps - 1, Math.floor(t0 / span));
}

/** How far step `i`'s travel has eased by `at` s into the blow (0..1): an out-cubic across the step's first 45%
 *  of its span, held after. */
export function flashStepEase(at: number, i: number, span: number): number {
  const p = Math.min(1, (at - i * span) / (span * 0.45));
  return 1 - Math.pow(1 - p, 3);
}

/** Whether this timeline moment is the impact moment's: past the first hit's wind-up, the cuts about to open. */
export function cutsOpen(m: { phase: string }): boolean {
  return m.phase !== PHASE.STARTUP;
}
