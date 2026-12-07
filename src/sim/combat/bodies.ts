// Bodies never overlap, as in Shadow of War's crowds. Rebuilt from the old game's aheadInto / blowLean / separatePair /
// separateBodies (src/game/combat.js), the same rules, typed.
//
// Foes barely give way to the player, and dummies, rooted and pinned bodies never do. A body throwing its figure past
// its feet (a dash, a blow: `bodyAhead`) stands that much further off what is in front of it, so the drawn figures
// never meet; a foe thrown off balance draws its figure round its whole body. A blow's lean only stops the striker
// closing, never shoves him back. Corpses stay put and the living give way to them. A big shove goes in steps no longer
// than a rail is thick, each one kept inside the world (`keep`, the caller's walls), so nothing is carried through one.
//
// Simulation code: no DOM, no Three, nothing allocated (it runs for every pair every step).

export interface Body {
  x: number; y: number; z: number; yaw: number;
  radius: number; height: number;
  /** The radius bodies keep from each other, when not `radius`. */
  bodyRadius?: number;
  /** Where the step began (a blow's lean holds the striker there). */
  px?: number; pz?: number;
  state?: string;
  /** Set on a foe (its data); the player has none. */
  def?: { rooted?: boolean };
  immovable?: boolean;
  pinned?: number;
  phasing?: boolean;
  alive(): boolean;
  /** Not drawn (gone, faded, culled, buried): blocks nobody. */
  solidBody?(): boolean;
  /** Under the floor. */
  burrowed?(): boolean;
  /** How far its figure is thrown forward past its feet. */
  bodyAhead?(): number;
  /** Whether its lean is a blow's, which may only stop it closing. */
  leanShoves?(): boolean;
}

export interface BodyTuning {
  /** A shove goes in steps no longer than this. */
  railThickness: number;
  /** States in which a foe's figure is thrown round its whole body. */
  offBalance: readonly string[];
}

/** How much further off `body` must stand toward (tx, tz) (unnormalized, length d) for its figure thrown ahead. */
export function aheadInto(body: Body, T: BodyTuning, tx: number, tz: number, d: number): number {
  const k = body.bodyAhead ? body.bodyAhead() : 0;
  if (!(k > 0) || !(d > 1e-4)) return 0;
  if (body.def && body.state !== undefined && T.offBalance.includes(body.state)) return k;
  return k * Math.max(0, (Math.sin(body.yaw) * tx + Math.cos(body.yaw) * tz) / d);
}

/** A blow's lean `la` only stops `a` closing on `b`: never more than it stood off at the step's start. */
export function blowLean(a: Body, b: Body, la: number, r: number): number {
  if (!(la > 0) || !a.leanShoves || !a.leanShoves() || a.px === undefined || a.pz === undefined) return la;
  return Math.max(0, Math.min(la, Math.hypot(a.px - b.x, a.pz - b.z) - r));
}

const fixed = (b: Body) => !!(b.immovable || (b.def && b.def.rooted) || (b.pinned ?? 0) > 0);

/** Pushes a pair apart; `shareA` of the push moves `a`, the rest `b`. `keep` keeps a body inside the world. */
export function separatePair(a: Body, b: Body, shareA: number, T: BodyTuning, keep: (b: Body) => void): void {
  if (fixed(b)) shareA = 1; else if (fixed(a)) shareA = 0;
  const deadA = !a.alive(), deadB = !b.alive();
  if (!(a.solidBody ? a.solidBody() : true) || !(b.solidBody ? b.solidBody() : true) || (deadA && deadB)) return;
  if (deadA) { if (shareA === 1) return; shareA = 0; } else if (deadB) { if (shareA === 0) return; shareA = 1; }
  if (Math.abs(a.y - b.y) >= Math.min(a.height, b.height)) return;
  if (a.phasing) return;
  if ((a.burrowed && a.burrowed()) || (b.burrowed && b.burrowed())) return;
  const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz), r = (a.bodyRadius ?? a.radius) + (b.bodyRadius ?? b.radius);
  const min = r + blowLean(a, b, aheadInto(a, T, -dx, -dz, d), r) + blowLean(b, a, aheadInto(b, T, dx, dz, d), r);
  if (d >= min) return;
  const nx = d > 1e-4 ? dx / d : Math.sin(b.yaw), nz = d > 1e-4 ? dz / d : Math.cos(b.yaw), push = min - d;
  const n = Math.max(1, Math.ceil(push * Math.max(shareA, 1 - shareA) / T.railThickness)), k = push / n;
  for (let i = 0; i < n; i++) {
    a.x += nx * k * shareA; a.z += nz * k * shareA; b.x -= nx * k * (1 - shareA); b.z -= nz * k * (1 - shareA);
    keep(a); keep(b);
  }
}

/** Every pair: the player against each foe (`playerShare` of the push moves the player; a foe held through a
 *  Finishing Blow, in state `held`, is stepped through), then the foes against each other, evenly. */
export function separateBodies(p: Body, foes: readonly Body[], T: BodyTuning, keep: (b: Body) => void, playerShare: number, held: string): void {
  for (let i = 0; i < foes.length; i++) {
    if (foes[i].state !== held) separatePair(p, foes[i], playerShare, T, keep);
    for (let j = i + 1; j < foes.length; j++) separatePair(foes[i], foes[j], 0.5, T, keep);
  }
}
