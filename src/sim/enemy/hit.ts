// What a blow that lands does to a foe beyond its damage: the resonance it fills, the wound it opens for a mender to
// close, and the reaction it causes (a stagger, a flinch, or only its notice). Rebuilt from the old game's Enemy.takeHit
// (src/game/enemy.js), the same rules in the same order, typed. The legacy keeps the states, events and knockback.
//
// Simulation code: no DOM, no Three, no module state.

import { POISE } from '../combat/timeline.ts';

export interface ResonanceDef { max: number; light: number; heavy: number; breakers: string[] }

/** The resonance after a blow of `attackId` lands: each fills it (a breaker more), except while it lies open (`open`:
 *  parried) or rests. */
export function resonanceAfter(now: number, R: ResonanceDef, attackId: string | undefined, open: boolean, resting: boolean): number {
  if (open || resting) return now;
  return Math.min(R.max, now + (attackId !== undefined && R.breakers.includes(attackId) ? R.heavy : R.light));
}

export interface WoundSlot { who: unknown; pool: number; since: number }
export interface MendDef { share: number; cap: number }

/** Whose wound a blow from `from` opens: a body's own id where it has one, else the body itself (the solo player); a
 *  bolt's or a power's point shares one (null). */
export function woundOwner(from: { id?: unknown } | null | undefined): unknown {
  if (!from) return null;
  return from.id != null ? from.id : 'hp' in from ? from : null;
}

/** A blow of `damage` from `who` opens (or widens) its wound: its own open one, else a closed slot, else the one left
 *  alone longest. At most `cap` of the bar open at once, never more than it has lost. Returns the pool now open. */
export function openWound(wounds: WoundSlot[], who: unknown, damage: number, mendPool: number, hp: number, maxHp: number, Mn: MendDef): number {
  let w = wounds.find(o => o.who === who && o.pool > 0) || wounds.find(o => o.pool <= 0);
  if (!w) w = wounds.reduce((a, b) => (b.since > a.since ? b : a));
  const add = Math.max(0, Math.min(Mn.cap * maxHp, mendPool + damage * Mn.share, maxHp - hp) - mendPool);
  w.who = who; w.pool += add; w.since = 0;
  return mendPool + add;
}

/** A counter opens none but keeps the striker's own open wound from closing. */
export function keepWound(wounds: WoundSlot[], who: unknown): void {
  const w = wounds.find(o => o.who === who && o.pool > 0);
  if (w) w.since = 0;
}

export type HitReaction = 'stagger' | 'hurt' | 'chase' | null;

/** The reaction a landed blow causes, given what its poise made of it (`poise`: 'poiseStagger', 'poiseFlinch' or none):
 *  a broken poise staggers; a flinch makes it reel (`hurt`) where it can flinch (a def with a flinch time, in a state
 *  that flinches, or early in a wind-up its armour doesn't hold); an unaware foe at least turns to fight. */
export function hitReaction(poise: string, flinchTime: number, canFlinch: boolean, windup: boolean, armoured: boolean, unaware: boolean): HitReaction {
  if (poise === POISE.STAGGER) return 'stagger';
  if (poise === POISE.FLINCH && flinchTime > 0 && (canFlinch || (windup && !armoured))) return 'hurt';
  return unaware ? 'chase' : null;
}
