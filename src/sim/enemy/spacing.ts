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
