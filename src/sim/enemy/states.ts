// How long a foe's states last and how it moves through a wind-up. When a recovery, flinch, stagger or parried reel
// ends; how a new health bar fills between phases; and the wind-up's moves: a delayed attack's freeze, a rampage's
// stride, a gap closer's rush, a blink, a burrow. Rebuilt from the old game's Enemy.step (src/game/enemy.js), the same
// rules in the same order, typed. The legacy keeps the state changes and events.
//
// Simulation code: no DOM, no Three, no module state. Allocates nothing.

export interface Timed {
  stateTime: number;
  flinchFor?: number;
  downFor?: number;
  stunFor?: number;
  riseDue?: boolean;
  parriedFor?: number | null;
  def: { flinchTime: number; staggerTime: number; parriedTime: number };
}

/** A flinch is over: its own length (a heavy blow's), else its def's. */
export const hurtOver = (e: Timed): boolean => e.stateTime >= (e.flinchFor || e.def.flinchTime);

/** A stagger is over: due to rise, or its knockdown's, stun's or its def's length run out. */
export const staggerOver = (e: Timed): boolean => !!e.riseDue || e.stateTime >= (e.downFor || e.stunFor || e.def.staggerTime);

/** A parried reel is over: its own length (a counter's), else its def's. */
export const parriedOver = (e: Timed): boolean => e.stateTime >= (e.parriedFor ?? e.def.parriedTime);

/** Its new bar between two phases: empty while it kneels, filling as it rises, whole (`top`) at the end of `time`. */
export function phaseBar(stateTime: number, time: number, top: number): number {
  return top * Math.max(0, Math.min(1, (stateTime - time * 0.35) / (time * 0.5)));
}

// --- The wind-up's moves -------------------------------------------------------------------------------------------

export interface Hold { at: number; chance: number; time: [number, number] }

/** A delayed attack: at `hold.at` of its wind-up it may freeze, clearly still, a while (`holdLeft`, drawn once per hit:
 *  null until then). While frozen its clock stays at the freeze. */
export function windupHold(e: { stateTime: number; holdLeft: number | null }, startup: number, H: Hold, dt: number, rand: () => number): void {
  if (e.holdLeft === null && e.stateTime >= startup * H.at) e.holdLeft = rand() < H.chance ? H.time[0] + rand() * (H.time[1] - H.time[0]) : 0;
  if (e.holdLeft !== null && e.holdLeft > 0) { e.holdLeft -= dt; e.stateTime = Math.min(e.stateTime, startup * H.at); }
}

/** Whether a strike from `box` already reaches a player `dist` m off (`playerRadius` wide): a rush or stride stops then. */
export const strikeReaches = (box: { fwd: number; d: number }, dist: number, playerRadius: number): boolean => !(dist > box.fwd + box.d * 0.25 + playerRadius);

/** A rampage's stride into a cut (a hit's `step`): forward at `speed` until the strike would reach, drifting `side` m/s
 *  (+ to its left). Into `out` [x, z]. */
export function strideVelocity(yaw: number, step: { speed: number; side: number }, reaches: boolean, out: [number, number]): [number, number] {
  const fwd = reaches ? 0 : step.speed;
  out[0] = Math.sin(yaw) * fwd + Math.cos(yaw) * step.side; out[1] = Math.cos(yaw) * fwd - Math.sin(yaw) * step.side;
  return out;
}

/** A blink (a hit's `blink`): it rushes unseen in `time` s to `dist` m in front of the player (or `back` m away). Its
 *  velocity along `toPlayer`, into `out` [x, z]. */
export function blinkVelocity(toPlayer: number, dist: number, B: { dist: number; back?: number }, time: number, out: [number, number]): [number, number] {
  const far = B.back ? -B.back : Math.max(0, dist - B.dist);
  out[0] = Math.sin(toPlayer) * far / time; out[1] = Math.cos(toPlayer) * far / time;
  return out;
}

/** A burrow's speed under the floor: its own until it locks (`lock` of the wind-up) or comes `near` m short of the
 *  player's body (it rises beside them, never in them); dead still after. */
export function burrowSpeed(stateTime: number, startup: number, B: { lock: number; speed: number }, dist: number, reach: number): number {
  return stateTime < startup * B.lock && dist > reach ? B.speed : 0;
}
