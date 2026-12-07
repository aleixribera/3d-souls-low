// A foe's clocks, run at the top of every step before it decides anything: its state's clock (quicker or slower by its
// pace), the lean and reel its figure grows into, the timers its reactions read, how long its prey has stood still, its
// resonance fading and its wounds mending. Rebuilt from the start of the old game's Enemy.step (src/game/enemy.js), the
// same rules in the same order, typed.
//
// Simulation code: no DOM, no Three, no module state. Allocates nothing.

const WINDUP = 'windup', ACTIVE = 'active', RECOVER = 'recover', CHASE = 'chase', HURT = 'hurt', PARRIED = 'parried', STAGGER = 'stagger';

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export interface Wound { pool: number; since: number; who?: unknown }

export interface Clocked {
  state: string;
  stateTime: number;
  pace: number;
  recoverMul: number;
  leanK: number; reelK?: number;
  panicking?: boolean;
  chainTime: number; blockTime: number; struckTime: number; shotClock: number;
  preyX?: number; preyZ?: number; prey?: unknown; preyStill: number;
  rallyLeft?: number; rallyRest?: number;
  bashDue?: boolean; guardHits?: number;
  sinceStrike: number;
  feintLeft?: number;
  cracks: number; crackTime: number;
  resonance: number; resonanceRest?: number;
  learned: unknown[];
  hp: number;
  mendPool: number;
  wounds: Wound[];
  def: {
    hp: number;
    lean?: number;
    guard?: { bash?: { gap?: number } };
    resonance?: { delay: number; decay: number };
    mend?: { rate: number; delay: number };
  };
}

export interface ClockTuning {
  /** Seconds the lean and the reel take to grow in or let go. */
  ramp: number;
  /** Slower than this (m/s) and on its feet, the prey stands still. */
  stillPace: number;
}

export interface ClockWorld {
  /** How fast its wind-up's clock runs (its pace; a ground area hit keeps its own length). */
  windupRate(): number;
  /** It reels at all (a def's or a foe's default reel). */
  reels: boolean;
  /** Mid-attack itself (standing to wait out a blow is not standing still for it). */
  attacking(): boolean;
  /** Held in a Finishing Blow. */
  held: boolean;
  alive: boolean;
  /** Beat-keeper's step, when it keeps a beat. */
  keepBeat?(dt: number): void;
  /** A Finishing Blow seals every wound. */
  clearWounds(): void;
}

/** Run its clocks one step. `prey`: the player it fights (null: none this step). */
export function stepClocks(e: Clocked, prey: { x: number; z: number; grounded?: boolean } | null, dt: number, T: ClockTuning, W: ClockWorld): void {
  const d = e.def, st = e.state;
  // A faster pace cuts recoveries short (a boss dashed through recovers longer) and quickens wind-ups a little.
  e.stateTime += st === RECOVER ? dt * e.pace / e.recoverMul : st === WINDUP ? dt * W.windupRate() : dt;
  if (d.lean) {
    const out = st === CHASE || st === WINDUP || st === ACTIVE || ((st === RECOVER || st === HURT || st === PARRIED || st === STAGGER) && e.leanK > 0);
    e.leanK = clamp01(e.leanK + (out ? dt : -dt) / T.ramp);
  }
  if (W.reels) e.reelK = clamp01((e.reelK || 0) + (st === PARRIED && !e.panicking ? dt : -dt) / T.ramp);
  e.chainTime += dt; e.blockTime += dt; e.struckTime += dt; e.shotClock += dt;
  if (prey) {
    const moved = e.preyX === undefined ? Infinity : Math.hypot(prey.x - e.preyX, prey.z - e.preyZ!);
    e.preyX = prey.x; e.preyZ = prey.z; e.prey = prey;
    e.preyStill = moved > T.stillPace * dt || prey.grounded === false ? 0 : W.attacking() ? e.preyStill : e.preyStill + dt;
  }
  if ((e.rallyLeft ?? 0) > 0) e.rallyLeft = Math.max(0, e.rallyLeft! - dt);
  if ((e.rallyRest ?? 0) > 0) e.rallyRest! -= dt;
  if (e.bashDue && e.blockTime > (d.guard?.bash?.gap ?? 0)) { e.bashDue = false; e.guardHits = 0; }   // the string stopped
  if (st !== WINDUP && st !== ACTIVE) e.sinceStrike += dt;
  if ((e.feintLeft ?? 0) > 0) e.feintLeft! -= dt;
  if (W.keepBeat) W.keepBeat(dt);
  const held = W.held;
  if (e.cracks > 0 && !held) e.crackTime += dt;   // cracks never fade; the clock is for the look and snapshots
  if ((e.resonanceRest ?? 0) > 0) e.resonanceRest! -= dt;
  if (e.learned.length && held) e.learned.length = 0;   // a Finishing Blow makes it forget what it learned
  if (d.resonance) e.resonance = held ? 0 : e.struckTime > d.resonance.delay ? Math.max(0, e.resonance - d.resonance.decay * dt) : e.resonance;
  // Mending: once the one who opened a wound has landed no blow for `delay` s it closes, `rate` of the bar a second in all.
  const Mn = d.mend;
  if (Mn && e.mendPool > 0 && e.wounds.some(w => w.pool > 0)) {
    if (held) W.clearWounds();
    else if (W.alive) {
      let budget = Mn.rate * d.hp * dt, sum = 0;
      for (const w of e.wounds) {
        w.since += dt;
        if (w.pool > 0 && w.since > Mn.delay && budget > 0) { const h = Math.min(w.pool, budget, d.hp - e.hp); e.hp += h; w.pool -= h; budget -= h; }
        sum += w.pool;
      }
      e.mendPool = sum;
    }
  }
}
