// A foe's bars: a boss's phases (each its own def over the base one), the share of its health a mode gives it (Boss
// Rush's climb, Story's road), its blows' share and cap, and the health a blow takes. Rebuilt from the old game's
// Enemy.enterPhase / setHealth / blow / loseHp (src/game/enemy.js), the same rules, typed.
//
// Simulation code: no DOM, no Three, no module state.

export interface PhaseDef<A extends { id: string }> {
  hp: number;
  attacks: A[];
  phases?: Record<string, { hp?: number; attacks?: string[]; [k: string]: unknown }>;
  phaseId?: string;
  [k: string]: unknown;
}

/** Phase `id` of `base` as a def: the base with the phase's fields over it, its attacks by id from the base's, its bar at
 *  `health` of its own (rounded). Made once per phase change. */
export function phaseDef<A extends { id: string }, D extends PhaseDef<A>>(base: D, id: string, health: number): D {
  const P = base.phases![id];
  const def = { ...base, ...P, attacks: P.attacks ? P.attacks.map(a => base.attacks.find(b => b.id === a)!) : base.attacks, phaseId: id } as D;
  if (health !== 1) def.hp = Math.round(def.hp * health);
  return def;
}

/** Its bar's full health at `share` of its own: this phase's (or the base's) health, scaled and rounded. */
export function sharedBar(base: { hp: number; phases?: Record<string, { hp?: number }> }, phaseId: string | undefined, share: number): number {
  return Math.round(((phaseId !== undefined && base.phases ? base.phases[phaseId].hp : undefined) ?? base.hp) * share);
}

/** The health it keeps when its bar goes from `was` to `now`: in proportion, never over the new bar. */
export const keptHealth = (hp: number, was: number, now: number): number => Math.min(now, hp * now / was);

/** A blow's damage from it: its own times its share, at most its cap. */
export const blowDamage = (damage: number, mul: number, cap: number): number => Math.min(damage * mul, cap);

/** Its health after losing `n`: never below 0, nor below 1 for a foe only the Finishing Blow can fell. */
export const afterLoss = (hp: number, n: number, onlyFinisher: boolean): number => Math.max(onlyFinisher ? Math.min(hp, 1) : 0, hp - n);
