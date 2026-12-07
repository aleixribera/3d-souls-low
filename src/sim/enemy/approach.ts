// When a chasing foe steps in to strike, as in Shadow of War's crowds: the turn's holder steps in (or lets the turn pass
// if it can't take it in time); the others wait their turn at their distance, now and then feinting in; with no turns,
// it commits when the player comes just short of its close reach, else now and then steps in from holding, and backs out
// to its longer range once the player gets well away. Rebuilt from the old game's Enemy.step chase (src/game/enemy.js),
// the same rules in the same order, typed.
//
// Simulation code: no DOM, no Three, no module state. Allocates nothing.

export interface Approacher {
  stepIn: boolean;
  stepInNearest: number;
  strikeFrom: number;
  cooldown: number;
  ranged?: unknown;
  turnNext: boolean;
  turnWait: number;
  turnSkip: boolean;
  reserve: boolean;
  feintLeft: number;
  attackReach: { close: number; short: number };
  def: { approach?: number };
}

export interface ApproachTuning {
  /** Commit when the player comes this far short of its close reach. */
  commitReach: number;
  /** Chance per second it steps in from holding (a def's `approach` overrides). */
  approach: number;
  /** Back out once the player is this far past the nearest it came. */
  stepOut: number;
}

export interface TurnTuning { hold: number; feint: { chance: number; time: number } }

export interface ApproachWorld {
  /** The turn rules it fights under, or null. */
  rules: TurnTuning | null;
  /** It takes turns in the crowd. Asked only under rules. */
  takesTurns(): boolean;
  /** The reach it holds at. */
  holdReach(): number;
  /** A boss steps in at its pace: this times its approach chance (1 for the rest). Asked only when it could step in. */
  approachMul(): number;
  rand(): number;
}

function stepInFrom(e: Approacher, dist: number, from: number): void {
  e.stepIn = true; e.stepInNearest = dist; e.strikeFrom = from;
}

/** One chase step's decision on stepping in or holding off. Sets `stepIn`, `strikeFrom`, the turn and feint timers. */
export function approachStep(e: Approacher, dist: number, dt: number, A: ApproachTuning, W: ApproachWorld): void {
  const T = W.rules, waits = !!T && W.takesTurns() && !e.ranged && !e.turnNext;
  if (T && e.turnNext) {   // its turn: it steps in to strike, or lets the turn pass if it can't take it in `hold` s
    if ((e.turnWait += dt) > T.hold) { e.turnSkip = true; e.turnWait = 0; }
    else if (!e.stepIn && e.cooldown <= 0) stepInFrom(e, dist, e.attackReach.short);
  } else e.turnWait = 0;
  if (waits) {   // waiting its turn: circling at its distance, now and then a feint in
    e.stepIn = false;
    if (e.feintLeft <= 0 && !e.reserve && e.cooldown <= 0 && W.rand() < T!.feint.chance * dt) e.feintLeft = T!.feint.time;
  } else if (e.stepIn) {   // stepping in: back to holding at its longer range once the player gets well away
    e.stepInNearest = Math.min(e.stepInNearest, dist);
    if (dist > Math.max(e.stepInNearest, e.attackReach.short) + A.stepOut) e.stepIn = false;
  } else if (e.cooldown <= 0 && dist <= e.attackReach.close + A.commitReach) {
    stepInFrom(e, dist, e.attackReach.close);   // the player came just short of its close reach: commit
  } else if (e.cooldown <= 0 && dist <= W.holdReach() && W.rand() < (e.def.approach ?? A.approach) * W.approachMul() * dt) {
    stepInFrom(e, dist, e.attackReach.short);   // holding, ready to strike: now and then it steps in
  }
}
