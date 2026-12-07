// What a foe's attacks are, read from their data: how often each comes (its chance), how far the set reaches, which
// one it picks, and the ground an area hit covers. Rebuilt from the old game's module-level rules in src/game/enemy.js
// (attackChance, reachOf, pickByChance, areaShape, hitReach, areaDwell, isAreaAttack, areaHit), the same rules, typed.
//
// Simulation code: no DOM, no Three, no module state (the legacy keeps its per-attack caches). `rand` is the
// simulation's own random source, passed in so a seeded run stays the same.

/** Attack kinds that have their own default chance. */
export const STRONG_KINDS = ['projectile', 'dash', 'rollOnly', 'shove'] as const;
export type StrongKind = typeof STRONG_KINDS[number];

export interface Box {
  fwd: number; w: number; d: number;
  ring?: { from: number; to: number; width: number; time: number };
  round?: boolean;
  ground?: boolean;
}

export interface AttackHit {
  active: number;
  box?: Box;
  leap?: unknown; erupt?: unknown; bolt?: unknown; echo?: unknown; prismFire?: unknown;
}

export interface FoeAttack {
  id?: string;
  range: number;
  minRange?: number;
  chance?: number;
  /** A reaction: answers a situation, not a distance. */
  when?: string;
  anim?: string;
  box?: Box;
  hits?: AttackHit[];
  projectile?: unknown; dash?: unknown; rollOnly?: unknown; shove?: unknown;
}

/** Per kind, the chance per second when an attack names none; `basic` for the rest. */
export type ChanceTuning = Record<StrongKind | 'basic', number>;

/** An attack's chance per second: its own, else the lowest of its kinds', else the basic one. */
export function attackChance(a: FoeAttack, C: ChanceTuning): number {
  if (a.chance !== undefined) return a.chance;
  let lo = Infinity;
  for (const k of STRONG_KINDS) if (a[k]) lo = Math.min(lo, C[k]);
  return lo < Infinity ? lo : C.basic;
}

/** A close attack reaches from the foe itself: no `minRange`, not a gap closer or a shot. */
export const isClose = (a: FoeAttack): boolean => !a.minRange && !a.dash && !a.projectile;

/** A basic close attack (no strong kind) never waits on its chance. */
export const strikesAtOnce = (a: FoeAttack): boolean => isClose(a) && !STRONG_KINDS.some(k => a[k]);

/** The set's reach: its longest and shortest range, and its longest basic close attack. Reactions don't count. */
export function reachOf(attacks: FoeAttack[]): { long: number; short: number; close: number } {
  const list = attacks.filter(a => !a.when), ranges = list.map(a => a.range);
  return { long: Math.max(...ranges), short: Math.min(...ranges), close: Math.max(...list.filter(strikesAtOnce).map(a => a.range)) };
}

/** One of `attacks`, with odds in proportion to `weight`; null if they all weigh 0. */
export function pickByChance<A>(attacks: A[], weight: (a: A) => number, rand: () => number): A | null {
  let total = 0;
  for (const a of attacks) total += weight(a);
  if (!(total > 0)) return null;
  let r = rand() * total;
  for (const a of attacks) if ((r -= weight(a)) < 0) return a;
  return attacks[attacks.length - 1];
}

/** An area attack: a hit at least `areaWidth` m wide, or a ring round its owner. */
export function isAreaAttack(a: FoeAttack, areaWidth: number): boolean {
  return (a.hits || []).some(h => { const b = h.box || a.box; return !!b && (!!b.ring || b.w >= areaWidth); });
}

export interface AreaShape { shape: 'box' | 'ring' | 'round'; inner: number; outer: number; hw: number; hd: number }

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The ground hit `h` of `a` covers about its box's centre: a ring's band (`inner`..`outer`, the band it sweeps either
 *  way if it closes in), a round burst's disc, or a box (`hw`, `hd`). Written into `out`. */
export function areaShape(a: FoeAttack, h: AttackHit, out: AreaShape): AreaShape {
  const b = (h.box || a.box)!;
  out.inner = 0; out.hw = b.w / 2; out.hd = b.d / 2;
  if (b.ring) {
    const R = b.ring, end = lerp(R.from, R.to, Math.min(1, h.active / R.time));
    out.shape = 'ring'; out.inner = Math.max(0, Math.min(R.from, end) - R.width / 2); out.outer = Math.max(R.from, end) + R.width / 2;
  } else if (b.round) { out.shape = 'round'; out.outer = b.w / 2; }
  else { out.shape = 'box'; out.outer = Math.hypot(b.w, b.d) / 2; }
  return out;
}

/** How far from its owner hit `h` of `a` can reach: a ring's outer edge, a round burst's or a box's far corner. */
export function hitReach(a: FoeAttack, h: AttackHit, scratch: AreaShape): number {
  const b = h.box || a.box;
  if (!b) return 0;
  if (b.ring) return areaShape(a, h, scratch).outer;
  if (b.round) return Math.abs(b.fwd) + b.w / 2;
  return Math.hypot(b.w / 2, Math.abs(b.fwd) + b.d / 2);
}

/** The longest a body `r` m across stands under box `b` while it strikes for `active` s: the whole strike for a box;
 *  for a ring, the time its band takes to pass the worst-placed spot. Data checks only: it is slow. */
export function areaDwell(b: Box, active: number, r: number): number {
  if (!b.ring) return active;
  const R = b.ring, dt = 1 / 120;
  let worst = 0;
  for (let d = 0; d <= Math.max(R.from, R.to) + R.width + r; d += 0.05) {
    let under = 0;
    for (let t = 0; t < active; t += dt) if (Math.abs(d - lerp(R.from, R.to, Math.min(1, t / R.time))) <= R.width / 2 + r) under += dt;
    worst = Math.max(worst, under);
  }
  return worst;
}

/** Per hit of `a`, whether it is a ground area hit the floor marks: a ring, a round burst, a shockwave (`ground`) or a
 *  stomp's blow, reaching `reach` m or more. Never a leap's slam, a dash, a shot, an eruption, a bolt, an echo or a
 *  prism's fire. */
export function areaHits(a: FoeAttack, reach: number, scratch: AreaShape): boolean[] {
  const hits = a.hits || [], plain = !a.projectile && !a.dash && !hits.some(h => h.leap);
  return hits.map(h => {
    const b = h.box || a.box;
    return plain && !!b && !h.erupt && !h.bolt && !h.echo && !h.prismFire && (!!b.ring || !!b.round || !!b.ground || a.anim === 'stomp') && hitReach(a, h, scratch) >= reach;
  });
}
