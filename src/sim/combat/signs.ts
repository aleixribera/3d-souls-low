// Freeflow's one colour language (Arkham's and Shadow of War's counter sign): blue, a counter turns the blow; red,
// nothing does (dodge it). Rebuilt from the old game's canParryAttack / canParryHit (src/game/helpers.js) and
// signalSigns.signOf (src/game/signal-signs.js), the same rules, typed. Drawing reads this; it never decides it.
//
// Simulation code: no DOM, no Three, no module state. Allocates nothing.

import { counterOpen, type Blow, type CounterTuning } from './counter.ts';

export interface SignAttack {
  signal?: string;
  rollOnly?: boolean;
  projectile?: unknown;
  noParry?: boolean;
  hits: { startup: number; active: number; echo?: unknown; erupt?: unknown; bolt?: unknown; pull?: unknown; prismFire?: unknown; noParry?: boolean }[];
}

/** Whether a counter can turn the attack at all: not red, not a roll-only, no projectile. */
export function canParryAttack(a: SignAttack | null | undefined): boolean {
  return !!a && a.signal !== 'red' && !a.rollOnly && !a.projectile && !a.noParry;
}

/** Hit `i` of it: an echo, an eruption, a bolt, a pull, a prism's fire or a hit marked `noParry` can't be countered,
 *  though the attack's other hits may be. */
export function canParryHit(a: SignAttack | null | undefined, i: number): boolean {
  const h = a && a.hits && a.hits[i];
  return canParryAttack(a) && !(h && (h.echo || h.erupt || h.bolt || h.pull || h.prismFire || h.noParry));
}

export interface Signer extends Blow {
  alive(): boolean;
  npc?: boolean;
  training?: boolean;
  asleep?: boolean;
  def: { signs?: boolean };
  attack: SignAttack | null;
  hitIndex: number;
}

/** The sign a foe shows now, or null: 'blue' exactly while the counter turns its blow (counterOpen); 'red' over the
 *  wind-up and the strike's first `T.hold` s of a blow nothing turns. A dummy shows none unless its def opts in.
 *  `wide`: the counterer's widening (a kit's). */
export function signOf(e: Signer, T: CounterTuning, wide = 1): 'blue' | 'red' | null {
  if (!e.alive() || e.npc || (e.training && !e.def.signs) || !e.attack || e.asleep) return null;
  if (canParryHit(e.attack, e.hitIndex)) return counterOpen(e, T, wide) ? 'blue' : null;
  return e.state === 'windup' || (e.state === 'active' && e.stateTime < T.hold) ? 'red' : null;
}
