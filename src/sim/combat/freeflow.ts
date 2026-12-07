// Freeflow's combo, as in Shadow of War: the attack key is one key, and the combo picks each strike. Rebuilt from the
// old game's Player.flowPick / flowStarted (src/game/player.js), the same rules, typed.
//
// The moves its count has opened, the far ones when the zip is long, never one just thrown; every `finisherEvery`
// plain strikes a finisher comes in by itself, the flashiest the count allows more often than not. Picked by the
// body's own seed, so the same play picks the same moves (online and alone alike).
//
// Simulation code: no DOM, no Three. Runs on a press, not every step.

export interface ComboMove {
  id: string;
  combo?: { from: number; finisher?: boolean; reach?: 'any' | 'far' | 'near' };
}

/** The combo's state, as the old game's Player keeps it. */
export interface FlowState {
  /** The combo count. */
  combo: number;
  /** The picks' own seed (a Park-Miller generator). */
  flowSeed: number;
  /** Plain strikes since the last finisher. */
  flowSince: number;
  /** The moves picked lately, newest first, so the next one differs. */
  flowLast: string[];
}

export interface FlowTuning {
  /** Beyond this many metres to the foe, the far moves. */
  far: number;
  /** A finisher after this many plain strikes. */
  finisherEvery: number;
}

/** How many moves `flowLast` remembers. */
const REMEMBER = 2;
/** How often the second-flashiest finisher is picked over the flashiest. */
const SECOND_FINISHER = 0.35;

function rnd(s: FlowState): number {
  s.flowSeed = (s.flowSeed * 16807) % 2147483647;
  return s.flowSeed / 2147483647;
}

/** The next strike of the combo, `dist` m from the foe it zips to. */
export function flowPick<M extends ComboMove>(s: FlowState, moves: readonly M[], T: FlowTuning, dist: number): M {
  const n = s.combo, far = dist > T.far;
  if (s.flowSince >= T.finisherEvery) {
    const fin = moves.filter(a => a.combo && a.combo.finisher && a.combo.from <= n && !s.flowLast.includes(a.id))
      .sort((a, b) => b.combo!.from - a.combo!.from);
    if (fin.length) return fin[fin.length > 1 && rnd(s) < SECOND_FINISHER ? 1 : 0];
  }
  const plain = (a: M) => !!a.combo && !a.combo.finisher && a.combo.from <= n;
  let pool = moves.filter(a => plain(a) && (a.combo!.reach === 'any' || a.combo!.reach === (far ? 'far' : 'near')));
  if (!pool.length) pool = moves.filter(plain);
  const fresh = pool.filter(a => !s.flowLast.includes(a.id));
  if (fresh.length) pool = fresh;
  // the newest moves the count has opened come up a little more often, so a climbing combo shows them
  const weight = (a: M) => 1 + a.combo!.from / 4;
  let sum = 0; for (const a of pool) sum += weight(a);
  let r = rnd(s) * sum;
  for (const a of pool) if ((r -= weight(a)) <= 0) return a;
  return pool[pool.length - 1];
}

/** A strike the combo picked has started: it counts toward the next finisher (a finisher starts the count again). */
export function flowStarted(s: FlowState, a: ComboMove): void {
  if (!a.combo) return;
  s.flowSince = a.combo.finisher ? 0 : s.flowSince + 1;
  s.flowLast.unshift(a.id);
  if (s.flowLast.length > REMEMBER) s.flowLast.length = REMEMBER;
}
