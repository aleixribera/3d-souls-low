// The stun (the player's stun key; Shadow of War's and Arkham's): it opens a foe once, never a lock. Rebuilt from the
// old game's Enemy.stunned (src/game/enemy.js), the same rules, typed. The caller does what follows from the outcome
// (the clang, the reel's state, the events); this decides it.
//
// - A foe stunned stays braced through its reel and a while after it: a stun then glances off as off a guard.
// - An elite (a def's `stun.after`) above that share of its bar only has the blow it is in stopped.
// - A def's `stun.burst` sets off what it carries: its crew in range reel too.
//
// Simulation code: no DOM, no Three, no module state. Allocates nothing.

export interface StunTuning {
  /** Seconds a foe reels when its def names none. */
  time: number;
  /** Seconds it stays braced after the reel (and after an elite's check). */
  brace: number;
}

/** A def's own stun (data: `def.stun`). */
export interface StunDef {
  time?: number;
  /** An elite: above this share of its bar the stun only stops the blow it is in. */
  after?: number;
  burst?: { range: number; time: number };
}

export interface Stunnable {
  stunBrace: number;
  stunFor: number;
  hp: number;
  def: { hp: number; stun?: StunDef };
}

export type StunOutcome = 'braced' | 'checked' | 'reel';

/** Count the brace down; call each step. */
export function braceStep(e: Stunnable, dt: number): void {
  if (e.stunBrace > 0) e.stunBrace -= dt;
}

/** Whether a stun glances off `e` (it is braced from the last one). Decided before the blow's damage. */
export const stunBraced = (e: Stunnable): boolean => e.stunBrace > 0;

/** An elite above its `after` share: the stun only checks it. */
export function stunOnlyChecks(e: Stunnable): boolean {
  const S = e.def.stun;
  return !!(S && S.after && e.hp > e.def.hp * S.after);
}

/** What the stun does to `e`, once its damage is dealt and it lives: 'checked' (an elite's blow stopped) or 'reel'.
 *  Sets the reel's and the brace's timers. */
export function stunLanded(e: Stunnable, T: StunTuning): Exclude<StunOutcome, 'braced'> {
  if (stunOnlyChecks(e)) { e.stunBrace = T.brace; return 'checked'; }
  stunReel(e, (e.def.stun && e.def.stun.time) || T.time, T);
  return 'reel';
}

/** `e` reels `time` s, braced through it and `T.brace` s after. */
export function stunReel(e: Stunnable, time: number, T: StunTuning): void {
  e.stunFor = time; e.stunBrace = time + T.brace;
}

/** A crewmate a burst can catch. */
export interface BurstFoe extends Stunnable {
  x: number; z: number;
  alive(): boolean;
  isBoss(): boolean;
  invulnerable(): boolean;
  /** Mending (a foe's own heal), held in a Finishing Blow online, or in the given held state: spared. */
  mending?: unknown;
  netExec?: unknown;
  state: string;
}

/** Whether the burst from `from` catches `k`: alive, no boss, can be hurt, not held, not an elite above its share,
 *  within the burst's range. `held`: the Finishing Blow's state. */
export function burstCatches(from: { x: number; z: number }, k: BurstFoe, burst: { range: number }, held: string): boolean {
  return k.alive() && !k.mending && !k.isBoss() && !k.invulnerable() && !k.netExec && k.state !== held
    && !stunOnlyChecks(k) && Math.hypot(k.x - from.x, k.z - from.z) <= burst.range;
}
