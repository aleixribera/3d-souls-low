// An attack's four phases and poise, one rule for both sides. Rebuilt from the old game's attackTimeline / tickPoise /
// applyPoise (src/game/character.js), the same rules, typed.
//
// Every hit of an attack runs wind-up (startup), strike (active, the only phase with a hitbox) and follow-through
// (follow, the blade carries on past the target); the attack ends in its recovery (back to guard).
//
// Simulation code: no DOM, no Three.

export const PHASE = Object.freeze({ STARTUP: 'startup', ACTIVE: 'active', FOLLOW: 'follow', RECOVERY: 'recovery' } as const);
export type Phase = typeof PHASE[keyof typeof PHASE];

export const POISE = Object.freeze({ STAGGER: 'poiseStagger', FLINCH: 'poiseFlinch', NONE: 'poiseNone' } as const);
export type PoiseResult = typeof POISE[keyof typeof POISE];

export interface TimedHit { startup: number; active: number; follow?: number }
export interface TimedAttack { hits: readonly TimedHit[]; recovery: number }

export interface Moment {
  phase: Phase;
  hitIndex: number;
  /** 0..1 through the phase. */
  p: number;
  /** In recovery: whether it is over. */
  done?: boolean;
}

/** Where attack `a` is `t` s after it began. */
export function attackTimeline(a: TimedAttack, t: number): Moment {
  for (let i = 0; i < a.hits.length; i++) {
    const h = a.hits[i];
    if (t < h.startup) return { phase: PHASE.STARTUP, hitIndex: i, p: t / h.startup };
    t -= h.startup;
    if (t < h.active) return { phase: PHASE.ACTIVE, hitIndex: i, p: t / h.active };
    t -= h.active;
    const f = h.follow || 0;
    if (t < f) return { phase: PHASE.FOLLOW, hitIndex: i, p: t / f };
    t -= f;
  }
  return { phase: PHASE.RECOVERY, hitIndex: a.hits.length - 1, p: Math.min(1, t / a.recovery), done: t >= a.recovery };
}

export interface Poised { poise: number; poiseTimer: number }

/** Poise refills whole after `resetTime` s without a blow. */
export function tickPoise(b: Poised, dt: number, resetTime: number, max: number): void {
  b.poiseTimer += dt;
  if (b.poiseTimer > resetTime) b.poise = max;
}

/** A blow's poise damage. A swing already out (`committed`) is not interrupted: its poise refills instead. */
export function applyPoise(b: Poised, amount: number, committed: boolean, max: number): PoiseResult {
  b.poise -= amount; b.poiseTimer = 0;
  if (committed) { if (b.poise <= 0) b.poise = max; return POISE.NONE; }
  return b.poise <= 0 ? POISE.STAGGER : POISE.FLINCH;
}
