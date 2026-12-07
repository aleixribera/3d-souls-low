// How the player's body moves on foot: the run that builds out of the walk, the plant-and-pivot of a push turned back
// against a run, and the step off from standing. Rebuilt from the old game's Player.update IDLE/WALK case and runSpeed
// (src/game/player.js), the same rules in the same order, typed. Whether it is calm (no lock, no awake foe near) is the
// world's, passed in.
//
// Simulation code: no DOM, no Three, no module state. Allocates nothing.

export interface RunTuning { speed: number; hold: number; push: number; build: number; quick: number; ease: number; gap: number; start: number }
export interface PivotTuning { speed: number; angle: number; spin: number; done: number }

export interface Runner { runK?: number; runLeft?: number; stillFor?: number }

const angDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** The walk-to-run pace: walk + (run - walk) x smoothstep(runK). */
export function runSpeed(runK: number | undefined, walk: number, R: { speed: number }): number {
  const k = clamp(runK || 0, 0, 1);
  return walk + (R.speed - walk) * k * k * (3 - 2 * k);
}

/** One step of the run's build. A full push (`mag2`: the push's squared length) builds from the walk into the run over
 *  `build` s while `calm`; dash held (`dashHeld`) or a run kept (`runLeft`) runs anywhere, built in `quick` s. A lighter
 *  push or a fight eases back over `ease` s; a gap in the input under `gap` s keeps it. */
export function runStep(p: Runner, has: boolean, mag2: number, dashHeld: boolean, calm: boolean, dt: number, R: RunTuning): void {
  if (has && dashHeld) p.runLeft = R.hold;
  p.runLeft = has ? Math.max(0, (p.runLeft || 0) - dt) : 0;
  if (has) {
    p.stillFor = 0;
    const want = p.runLeft > 0 || (calm && mag2 > R.push * R.push);   // a light tilt keeps walking
    const k = p.runK || 0;
    p.runK = want ? Math.min(1, k + dt / (p.runLeft > 0 ? R.quick : R.build)) : Math.max(0, k - dt / R.ease);
  } else if ((p.stillFor = (p.stillFor || 0) + dt) > R.gap) p.runK = 0;
}

/** Arkham's plant-and-pivot: a push (`want`, its heading) turned sharply back against a run plants the body (`pivot` 1:
 *  facing held, braking); at the low point it swings round fast (`spin` x its turn) and pushes off. Gentler turns arc.
 *  Returns its new heading. */
export function pivotStep(p: { pivot?: number; vx: number; vz: number; yaw: number }, want: number, turnRate: number, dt: number, P: PivotTuning): number {
  const v = Math.hypot(p.vx, p.vz);
  if (v > P.speed && Math.abs(angDiff(want, Math.atan2(p.vx, p.vz))) > P.angle) { p.pivot = 1; return p.yaw; }   // planted: facing held
  if (p.pivot && Math.abs(angDiff(want, p.yaw)) < P.done) p.pivot = 0;
  return p.yaw + clamp(angDiff(want, p.yaw), -turnRate * (p.pivot ? P.spin : 1) * dt, turnRate * (p.pivot ? P.spin : 1) * dt);
}

/** The step off: out of a fight (`calm`) and not straight out of a blow, a step from standing eases in from `start` of its
 *  push; in one it stays sharp. */
export const stepOffPush = (calm: boolean, comboTimer: number, speed: number, walk: number, R: { start: number }): number =>
  calm && !(comboTimer > 0) ? R.start + (1 - R.start) * Math.min(1, speed / walk) : 1;
