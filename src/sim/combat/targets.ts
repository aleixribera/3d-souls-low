// Who a blow goes to, as in Shadow of War's freeflow: "the direction picks the target". Rebuilt from the old game's
// findEnemies (src/game/character.js) and Player.zipTarget / autoAim (src/game/player.js), the same rules, typed.
//
// Walls are the world's: the caller passes `blocked(from, foe)` (the old game's gateBetween), tested last and only for
// foes already in range and cone, since it is the costly test.
//
// Simulation code: no DOM, no Three. Runs on a press (and the HUD's look-ahead), not every step of every body.

export interface Foe {
  x: number; z: number; y?: number;
  radius: number;
  stateTime: number;
  alive(): boolean;
  /** Not lurking, hidden or gone: a foe that can be a target at all. */
  awake(): boolean;
  /** A bystander no blow goes to. */
  npc?: boolean;
}

export interface Seeker { x: number; y: number; z: number; yaw: number }

export interface Candidate<F> {
  e: F;
  /** Metres to it (to its body's edge with `surface`). */
  d: number;
  /** The heading to it. */
  dir: number;
  /** How far that heading is off the one asked for. */
  ang: number;
}

export interface Reach {
  range: number;
  /** Half-angle round `yaw` (rad); any way round by default. */
  cone?: number;
  yaw?: number;
  /** Measure to the body's edge, not its centre. */
  surface?: boolean;
  /** Foes dead for less than this many seconds still count. */
  deadFor?: number;
}

/** A held direction: a stick or keys pushed (`has`), toward (x, z). */
export interface Push { has: boolean; x: number; z: number }

export interface ZipTuning {
  range: number;
  /** Metres of distance one radian off the pushed direction is worth. */
  angleWeight: number;
  /** A foe more than this far above or below is on another level. */
  levelGap: number;
  /** Nothing in reach and a direction held: this much further out, inside `heldCone`. */
  heldReach: number;
  heldCone: number;
}

export interface AimTuning { range: number; cone: number; angleWeight: number }

export type Blocked<F> = (from: Seeker, foe: F) => boolean;

/** The shorter turn from heading b to heading a, in -pi..pi. */
export const angDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/** Every foe within reach, in its cone, with nothing in between. */
export function findFoes<F extends Foe>(from: Seeker, foes: Iterable<F>, R: Reach, blocked: Blocked<F>): Candidate<F>[] {
  const out: Candidate<F>[] = [], cone = R.cone ?? Infinity, yaw = R.yaw ?? from.yaw, deadFor = R.deadFor ?? 0;
  for (const e of foes) {
    const recentlyDead = !e.alive() && e.stateTime < deadFor;
    if ((!e.alive() && !recentlyDead) || !e.awake()) continue;
    const dx = e.x - from.x, dz = e.z - from.z, dist = Math.hypot(dx, dz), d = R.surface ? dist - e.radius : dist;
    if (d > R.range) continue;
    const dir = Math.atan2(dx, dz), ang = Math.abs(angDiff(dir, yaw));
    if (ang > cone || blocked(from, e)) continue;
    out.push({ e, d, dir, ang });
  }
  return out;
}

/** The foe a ground blow zips to, or null. Every foe in reach is a target whichever way the body faces; a held
 *  direction only picks which. With nothing in reach and a direction held, the foe a little further out that way
 *  (Shadow of War's magnet), so the body carries across a gap toward the foe the player pushes at.
 *  `ok`: only foes it passes (the takedown's). */
export function zipTarget<F extends Foe>(from: Seeker, foes: Iterable<F>, push: Push, Z: ZipTuning, blocked: Blocked<F>,
  ok: ((e: F) => boolean) | null = null): F | null {
  const want = push.has ? Math.atan2(push.x, push.z) : from.yaw;
  const fits = (e: F) => !e.npc && Math.abs((e.y || 0) - from.y) <= Z.levelGap && (!ok || ok(e));
  let best: F | null = null, bestScore = Infinity;
  for (const c of findFoes(from, foes, { range: Z.range, yaw: want, surface: true }, blocked)) {
    if (!fits(c.e)) continue;
    const score = c.d + (push.has ? c.ang * Z.angleWeight : 0);
    if (score < bestScore) { bestScore = score; best = c.e; }
  }
  if (!best && push.has && Z.heldReach > 0) {
    for (const c of findFoes(from, foes, { range: Z.range + Z.heldReach, cone: Z.heldCone, yaw: want, surface: true }, blocked)) {
      if (!fits(c.e)) continue;
      const score = c.d + c.ang * Z.angleWeight;
      if (score < bestScore) { bestScore = score; best = c.e; }
    }
  }
  return best;
}

/** The heading toward the best nearby foe in the direction the player means to swing, or null. */
export function autoAim<F extends Foe>(from: Seeker, foes: Iterable<F>, push: Push, A: AimTuning, blocked: Blocked<F>): number | null {
  const want = push.has ? Math.atan2(push.x, push.z) : from.yaw;
  let best: number | null = null, bestScore = Infinity;
  for (const c of findFoes(from, foes, { range: A.range, cone: A.cone, yaw: want, surface: true }, blocked)) {
    const score = c.d + c.ang * A.angleWeight;
    if (score < bestScore) { bestScore = score; best = c.dir; }
  }
  return best;
}

/** A foe a full Might can spend itself on (the Execution, the Might Blast): alive, no dummy, no bystander, one blows can
 *  hurt, not already held through a Finishing Blow (state `held`). */
export interface Takeable extends Foe { training?: boolean; invulnerable(): boolean; state: string }
export function takeable(e: Takeable, held: string): boolean {
  return e.alive() && !e.training && !e.npc && !e.invulnerable() && e.state !== held;
}

/** Whether `e`'s body comes within `range` m of `from` on the same level (within `levelGap` above or below). */
export function withinReach(from: Seeker, e: Foe, range: number, levelGap: number): boolean {
  return Math.abs((e.y || 0) - from.y) <= levelGap && Math.hypot(e.x - from.x, e.z - from.z) - (e.radius || 0) <= range;
}
