// Progression hooks (goal 1): experience and a level, and the shapes goal 3 fills in (the three trees' points, gear
// made of the same parts the foes wear). All numbers come from progression.json.
//
// Simulation code: no DOM, no Three. Pure.
import type { OwData, Progression, ShipPart, Tuning, TreeNode } from './data.ts';
import type { Rng } from './rng.ts';

/** Experience needed to go from `level` to the next. */
export const xpToNext = (P: Progression, level: number) => Math.round(P.xp.base * P.xp.growth ** (level - 1));

/** The level a total of `xp` reaches, and how far into it. */
export function levelOf(P: Progression, xp: number): { level: number; into: number; next: number } {
  let level = 1, left = xp;
  while (level < P.xp.maxLevel && left >= xpToNext(P, level)) { left -= xpToNext(P, level); level++; }
  return { level, into: left, next: xpToNext(P, level) };
}

/** A piece of gear: one part (the same parts foes wear), a rarity and its perks. Goal 3 makes it wearable. */
export interface GearItem { id: string; part: string; rarity: string; perks: string[] }

/** Points spent in the three trees (goal 3 spends them). Each level gives one. */
export interface TreePoints { combat: string[]; will: string[]; sea: string[] }

/** What the player wears, by slot: a gear id each (none: the starting look). */
export type Worn = Partial<Record<'outfit' | 'armour' | 'weapon', string>>;

/** Rolls a gear drop from `parts` (ids) with the progression's rarities and perks (`rarity` forces one). */
export function rollGear(d: OwData, rng: Rng, parts: readonly string[], id: string, force?: string): GearItem {
  const part = parts[Math.floor(rng.next() * parts.length)];
  const w: Record<string, number> = {};
  for (const r of d.progression.rarities) w[r.id] = r.weight;
  const rolled = rng.weighted(w), rarity = force || rolled, n = d.progression.rarities.find(r => r.id === rarity)!.perks, perks: string[] = [];
  const pool = d.progression.perks.map(p => p.id);
  for (let i = 0; i < n && pool.length; i++) perks.push(pool.splice(Math.floor(rng.next() * pool.length), 1)[0]);
  return { id, part, rarity, perks };
}

/** Every node learned, in the order of the trees. */
export const learnedNodes = (P: Progression, t: TreePoints): TreeNode[] =>
  P.trees.flatMap(tree => tree.nodes.filter(n => (t[tree.id as keyof TreePoints] || []).includes(n.id)));

/** Points left to spend: one a level past the first, less what the learned nodes cost. */
export function pointsLeft(P: Progression, xp: number, t: TreePoints): number {
  return levelOf(P, xp).level - 1 - learnedNodes(P, t).reduce((s, n) => s + n.cost, 0);
}

/** Why `id` cannot be learned now, or null if it can. */
export function cannotLearn(P: Progression, xp: number, t: TreePoints, id: string): string | null {
  const tree = P.trees.find(tr => tr.nodes.some(n => n.id === id));
  if (!tree) return 'no such skill';
  const n = tree.nodes.find(x => x.id === id)!, have = learnedNodes(P, t).map(x => x.id);
  if (have.includes(id)) return 'learned';
  if (!n.after.every(a => have.includes(a))) return 'needs ' + n.after.filter(a => !have.includes(a)).join(', ');
  if (pointsLeft(P, xp, t) < n.cost) return `needs ${n.cost} point${n.cost > 1 ? 's' : ''}`;
  return null;
}

/** The ship's upgrade levels, by part (0: as found). */
export type ShipLevels = Partial<Record<ShipPart, number>>;

/** Why part `part` of the ship cannot be upgraded with `salvage`, or null if it can. */
export function cannotUpgrade(P: Progression, ship: ShipLevels, salvage: number, part: ShipPart): string | null {
  const L = P.ship[part], at = ship[part] || 0;
  if (!L) return 'no such part';
  if (at >= L.length) return 'fully upgraded';
  if (salvage < L[at].cost) return `needs ${L[at].cost} salvage`;
  return null;
}

/** The tuning with the learned nodes' effects, the worn gear's perks and the ship's upgrades on it: a fresh copy, the
 * data's own never changes. */
export function applySkills(base: Tuning, P: Progression, t: TreePoints, perks: readonly string[] = [], ship: ShipLevels = {}): Tuning {
  const T = structuredClone(base) as unknown as Record<string, unknown>;
  const edit = (path: string, f: (v: number) => number) => {
    const keys = path.split('.'), last = keys.pop()!;
    let o = T;
    for (const k of keys) o = o[k] as Record<string, unknown>;
    o[last] = f(o[last] as number);
  };
  const upgrades = (Object.keys(ship) as ShipPart[]).flatMap(k => (P.ship?.[k] || []).slice(0, ship[k]).map(l => l.effect));
  const effects = [...learnedNodes(P, t).map(n => n.effect), ...perks.map(id => P.perks.find(k => k.id === id)?.effect).filter(e => !!e), ...upgrades];
  for (const e of effects) {
    for (const [path, v] of Object.entries(e!.mul || {})) edit(path, x => x * v);
    for (const [path, v] of Object.entries(e!.add || {})) edit(path, x => x + v);
  }
  return T as unknown as Tuning;
}
