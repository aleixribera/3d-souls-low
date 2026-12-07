// Where a foe stands while it is not striking: the distance it holds from the player, whether it holds its ground when
// pressed, and the steer that keeps a group fanned out round the player instead of queued behind one another. Rebuilt
// from the old game's Enemy.holdReach / holdDistance / holdsGround / spacingSteer (src/game/enemy.js), the same rules,
// typed.
//
// Simulation code: no DOM, no Three, no module state. Runs every step for every foe: allocates nothing (results go
// into an `out` the caller owns).

export interface Reach { long: number; short: number; close: number }

export interface HoldTuning {
  /** Its hold reach never passes this (an archer stays in the fight). */
  holdMax: number;
  /** How far inside its reach it waits. */
  holdInset: number;
}

/** The reach it holds at: its longest attack's, capped. */
export const holdReach = (r: Reach, A: HoldTuning): number => Math.min(r.long, A.holdMax);

export interface TurnWait {
  /** Waiting its turn: at least this far out (`reserve`: out of the fight), a feint `feint.depth` closer. */
  wait: number; reserve: number; feint: { depth: number };
}

export interface Holder {
  attackReach: Reach;
  /** Stepping in: it waits inside its shortest reach. */
  stepIn?: boolean;
  /** Held back out of the fight by the crowd. */
  reserve?: boolean;
  feintLeft?: number;
}

/** How far from the player it waits. `waits`: the turn rules it waits under, or null when it takes no turns (no rules,
 *  a ranged foe, the turn's next holder). */
export function holdDistance(e: Holder, A: HoldTuning, waits: TurnWait | null): number {
  const d = (e.stepIn ? e.attackReach.short : holdReach(e.attackReach, A)) - A.holdInset;
  if (!waits) return d;
  const out = Math.max(d, e.reserve ? waits.reserve : waits.wait);
  return (e.feintLeft ?? 0) > 0 && !e.reserve ? out - waits.feint.depth : out;
}

/** Holding its ground: a melee foe that is no boss never backs off while the player stands within its close reach and
 *  `margin`; its blows, guard and break-off answer the pressure. A def's `holdGround: false` opts out. */
export function holdsGround(e: { attackReach: Reach; ranged?: unknown; def: { holdGround?: boolean } }, boss: boolean,
  G: { margin: number } | null | undefined, dist: number): boolean {
  return !!G && !e.ranged && !boss && e.def.holdGround !== false && dist <= e.attackReach.close + G.margin;
}

export interface SpacingTuning {
  /** Space kept between bodies, m. */
  gap: number;
  /** Steer away at up to this share of its speed, and slide round the player at this share. */
  push: number; slide: number;
}

type OwnSpacing = false | { gap?: number } | undefined;

export interface Spacer {
  x: number; y: number; z: number;
  radius: number; bodyRadius?: number;
  def: { spacing?: OwnSpacing };
  /** What it carries before it (a door, a shield), m. */
  bodyAhead?(): number | null | undefined;
}

export interface SpacedOther extends Spacer {
  alive(): boolean;
  figure?: unknown; asleep?: unknown;
  state: string;
}

/** The steer away from the others it stands too near, in units of its speed, written into `out` [x, z]: away, and
 *  round the player (`ux, uz`) on the side away from the other. `held`: the Finishing Blow's state (skipped). */
export function spacingSteer(self: Spacer, others: Iterable<SpacedOther>, S: SpacingTuning | null | undefined, ux: number, uz: number,
  held: string, out: [number, number]): [number, number] {
  out[0] = 0; out[1] = 0;
  const own = self.def.spacing;
  if (own === false || !S) return out;
  const gap = (own && own.gap) ?? S.gap, r = self.bodyRadius ?? self.radius, mine = (self.bodyAhead && self.bodyAhead()) || 0;
  for (const o of others) {
    if (o === self || !o.alive() || o.figure || o.asleep || o.state === held || Math.abs(o.y - self.y) > 1.5) continue;
    const os = o.def.spacing, og = os === false ? 0 : (os && os.gap) ?? S.gap, ahead = mine + ((o.bodyAhead && o.bodyAhead()) || 0);
    const dx = self.x - o.x, dz = self.z - o.z, d = Math.hypot(dx, dz), want = r + (o.bodyRadius ?? o.radius) + Math.max(gap, og) + ahead;
    if (d >= want) continue;
    const k = (want - d) / Math.max(0.5, Math.max(gap, og)), nx = d > 1e-4 ? dx / d : ux, nz = d > 1e-4 ? dz / d : uz, side = Math.sign(nx * ux + nz * uz) || 1;
    const f = Math.min(1.5, k);
    out[0] += (nx * S.push + ux * side * S.slide) * f; out[1] += (nz * S.push + uz * side * S.slide) * f;
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------
// Moving while it holds: close in at full speed to its hold distance; once more than `holdBand` closer, back off (slower)
// all the way to it; circle toward its place round the player (`slot`), still facing the player. A boss with no place
// circles anyway, one way then the other, at its pace. A waiting foe in a turn-taking group drifts round its place, so it
// reads as waiting, not stuck.

export interface HoldMoveTuning {
  holdBand: number;
  holdSpeedMul: number;
  orbit: { speed: number; flip: [number, number] };
}

export interface BossMoveTuning {
  circle: { speed: number; flip: [number, number] };
  close: { beyond: number; mul: number };
  respace: { mul: number };
}

export interface HoldMover {
  x: number; z: number;
  slot: number | null;
  backingOff?: boolean;
  stepIn?: boolean;
  circleLeft: number; circleDir: number;
  orbitLeft?: number; orbitDir?: number;
  respace?: number;
  def: { speed: number };
}

/** What moving asks of the world, each asked only when the old rules asked it. */
export interface HoldWorld {
  /** The distance it holds (holdDistance) and whether it holds its ground now (holdsGround). */
  want: number;
  ground: boolean;
  boss: boolean;
  /** A boss: no other foe has a place round the player. */
  alone(): boolean;
  /** Waiting its turn, holding its place (asked after `backingOff` is updated). */
  orbits(): boolean;
  /** The fan-out steer, in units of its speed. */
  steer(ux: number, uz: number): [number, number];
  /** A boss's pace. */
  moveRate(): number;
  rand(): number;
}

const angleOff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** The velocity it wants while holding, written into `out` [x, z]. */
export function holdVelocity(e: HoldMover, player: { x: number; z: number }, dist: number, dt: number,
  A: HoldMoveTuning, M: BossMoveTuning, W: HoldWorld, out: [number, number]): [number, number] {
  const want = W.want;
  if (dist < want - A.holdBand && !W.ground) e.backingOff = true; else if (dist >= want || W.ground) e.backingOff = false;
  const a = Math.atan2(e.x - player.x, e.z - player.z);   // bearing from the player
  const rx = Math.sin(a), rz = Math.cos(a), ux = Math.cos(a), uz = -Math.sin(a);   // outward and around (+angle)
  const go = dist > want ? -Math.min(1, (dist - want) * 1.2) : e.backingOff ? clamp((want - dist) * 1.2, 0, 1) * A.holdSpeedMul : 0;
  let along = e.slot === null ? 0 : clamp(angleOff(e.slot, a) * dist * 0.6, -1, 1) * A.holdSpeedMul;
  const boss = W.boss;
  if (boss && W.alone() && !e.stepIn && Math.abs(dist - want) < A.holdBand + 1) {
    if ((e.circleLeft -= dt) <= 0) { e.circleDir = -e.circleDir; e.circleLeft = M.circle.flip[0] + W.rand() * (M.circle.flip[1] - M.circle.flip[0]); }
    along = e.circleDir * M.circle.speed;
  }
  if (!boss && W.orbits()) {
    if ((e.orbitLeft = (e.orbitLeft ?? 0) - dt) <= 0) { e.orbitDir = -(e.orbitDir || 1); e.orbitLeft = A.orbit.flip[0] + W.rand() * (A.orbit.flip[1] - A.orbit.flip[0]); }
    along += (e.orbitDir || 1) * A.orbit.speed;
  }
  let vx = rx * go + ux * along, vz = rz * go + uz * along;
  if (!boss) { const s = W.steer(ux, uz); vx += s[0]; vz += s[1]; }
  const l = Math.hypot(vx, vz);
  if (l < 0.1) { out[0] = 0; out[1] = 0; return out; }   // in place: stand and watch
  const mul = !boss ? 1 : W.moveRate() * (dist > want + M.close.beyond ? M.close.mul : 1) * ((e.respace ?? 0) > 0 ? M.respace.mul : 1);
  const sp = e.def.speed * mul / Math.max(1, l);
  out[0] = vx * sp; out[1] = vz * sp;
  return out;
}
