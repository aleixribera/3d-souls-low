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
  let r = rand() * total;   // drawn even when nothing can be picked: a seeded run takes the same draws as before
  if (!(total > 0)) return null;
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

// ---------------------------------------------------------------------------------------------------------------------
// The choice: no attack is chosen in advance. Once its cooldown is over and it faces the player (and the crowd lets it
// start), the attacks whose range window holds the player's distance decide, every step:
//   - a basic close attack in reach: it strikes now, picking among its close attacks in reach by their chances (stepping
//     in, only once the player is within `strikeFrom`, so its longest swing doesn't always win);
//   - otherwise each rolls its chance per second (times the crowd's damping, which shots ignore). The first success starts.
// Reactions (`when`): an attack whose situation holds rolls its chance per second, cooldown and facing aside.

export interface ChoiceAttack extends FoeAttack {
  /** A learned form: only reached through the attack it was learned from. */
  learned?: boolean;
  /** Only once its health is this share or lower. */
  hpBelow?: number;
}

export interface Chooser<A extends ChoiceAttack> {
  cooldown: number;
  yaw: number;
  hp: number;
  def: { hp: number; attacks: A[] };
  stepIn?: boolean;
  strikeFrom?: number;
}

/** What the choice asks of the world: the crowd's turns, this foe's spent moves, the weight (chance) of each attack, and
 *  the simulation's random source. */
export interface ChoiceHost<A> {
  mayStart(): boolean;
  allows(a: A): boolean;
  chanceMul(): number;
  spent(a: A): boolean;
  weight(a: A): number;
  rand(): number;
}

/** The reused lists a choice fills (one pair per foe, or one shared: the choice is not re-entered). */
export interface ChoiceScratch<A> { inReach: A[]; close: A[] }

const angOff = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** The attack to start now, or null. `facing`: how far off the player it may face and still start (rad). `shotsOnly`:
 *  projectiles only. */
export function chooseAttack<A extends ChoiceAttack>(e: Chooser<A>, dist: number, toPlayer: number, dt: number, facing: number,
  H: ChoiceHost<A>, S: ChoiceScratch<A>, shotsOnly = false): A | null {
  if (e.cooldown > 0 || angOff(toPlayer, e.yaw) >= facing || !H.mayStart()) return null;
  const inReach = S.inReach, close = S.close;
  inReach.length = 0; close.length = 0;
  for (const a of e.def.attacks) {
    if (a.when || a.learned || H.spent(a) || (shotsOnly && !a.projectile) || dist < (a.minRange || 0) || dist > a.range) continue;
    if (a.hpBelow && e.hp > e.def.hp * a.hpBelow) continue;
    if (!H.allows(a)) continue;
    inReach.push(a);
    if (isClose(a)) close.push(a);
  }
  let atOnce = false;
  for (const a of close) if (strikesAtOnce(a)) { atOnce = true; break; }
  if (atOnce && !(e.stepIn && dist > (e.strikeFrom ?? Infinity))) return pickByChance(close, H.weight, H.rand);
  const mul = H.chanceMul();
  for (const a of inReach) if (!strikesAtOnce(a) && H.rand() < H.weight(a) * (a.projectile ? 1 : mul) * dt) return a;
  return null;
}

/** A reaction to start now, or null: its situation holds (`holds`), the player is in its range window, and it wins its
 *  roll. `chance`: its plain chance (reactions ignore the group's weighting). */
export function chooseReaction<A extends ChoiceAttack>(e: Chooser<A>, dist: number, dt: number, H: ChoiceHost<A>,
  holds: (a: A) => boolean, chance: (a: A) => number): A | null {
  if (!H.mayStart()) return null;
  for (const a of e.def.attacks) if (a.when && !a.learned && !H.spent(a) && dist >= (a.minRange || 0) && dist <= a.range && holds(a)
    && H.allows(a) && H.rand() < chance(a) * dt) return a;
  return null;
}

/** Its quickest plain blow that reaches `dist` within its range + `reach` m: no reaction, learned form, shot, leap, bolt
 *  or prism fire, nor one spent or with no chance; an area attack counts `areaBonus` s quicker. The first of equals wins.
 *  Null if none. The break-off and the punish answer with it. */
export function quickestReaching<A extends ChoiceAttack & { hits: { startup: number; leap?: unknown; bolt?: unknown; prismFire?: unknown }[] }>(
  e: Chooser<A>, dist: number, reach: number, areaBonus: number,
  spent: (a: A) => boolean, chance: (a: A) => number, isArea: (a: A) => boolean): A | null {
  let best: A | null = null, bestAt = Infinity;
  for (const a of e.def.attacks) {
    if (a.when || a.learned || a.projectile || spent(a) || !(chance(a) > 0) || dist < (a.minRange || 0) || dist > a.range + reach) continue;
    const h = a.hits[0];
    if (h.leap || h.bolt || h.prismFire || (a.hpBelow && e.hp > e.def.hp * a.hpBelow)) continue;
    const at = h.startup - (isArea(a) ? areaBonus : 0);
    if (at < bestAt) { best = a; bestAt = at; }
  }
  return best;
}

/** Mashed: it took `hits` blows in a run (a boss's own count) with no gap longer than `gap`: it breaks off. */
export function mashed(e: { mash?: number; chainTime: number }, M: { hits: number; foeHits: number; gap: number }, boss: boolean): boolean {
  return (e.mash || 0) >= (boss ? M.hits : M.foeHits) && e.chainTime <= M.gap;
}

/** What a foe's hit carries on top of its attack's strike, written into `strike`: the hit's own damage at the foe's share
 *  (`blow`), a hook's pull, a harpoon line, a seizing hand, and no guard holding a blow no counter turns. `by`: the foe
 *  (the line and the hand know whose they are). */
export function hitStrike<S extends { damage: number; rollOnly?: boolean; pull?: unknown; hook?: unknown; hookBy?: unknown; seize?: unknown; seizeBy?: unknown; seizeAttack?: string }>(
  strike: S, a: { id?: string; projectile?: unknown }, hit: { damage?: number; pull?: unknown; hook?: unknown; seize?: unknown },
  counterable: boolean, blow: (damage: number) => number, by: unknown): S {
  if (hit.damage) strike.damage = hit.damage;
  strike.damage = blow(strike.damage);
  if (hit.pull) { strike.pull = hit.pull; strike.rollOnly = true; }   // the hook drags you in; no guard holds it
  if (hit.hook) { strike.hook = hit.hook; strike.hookBy = by; }   // a harpoon line: a dash cuts it, a deflect or guard turns it
  if (hit.seize) { strike.seize = hit.seize; strike.seizeBy = by; strike.seizeAttack = a.id; strike.rollOnly = true; }   // a closing hand; no guard holds it
  if (!a.projectile && !counterable) strike.rollOnly = true;   // a blow no counter turns: no guard holds it either
  return strike;
}
