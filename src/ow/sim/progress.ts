// Progression hooks (goal 1): experience and a level, and the shapes goal 3 fills in (the three trees' points, gear
// made of the same parts the foes wear). All numbers come from progression.json.
//
// Simulation code: no DOM, no Three. Pure.
import type { OwData, Progression } from './data.ts';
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

/** Rolls a gear drop from `parts` (ids) with the progression's rarities and perks. */
export function rollGear(d: OwData, rng: Rng, parts: readonly string[], id: string): GearItem {
  const part = parts[Math.floor(rng.next() * parts.length)];
  const w: Record<string, number> = {};
  for (const r of d.progression.rarities) w[r.id] = r.weight;
  const rarity = rng.weighted(w), n = d.progression.rarities.find(r => r.id === rarity)!.perks, perks: string[] = [];
  const pool = d.progression.perks.map(p => p.id);
  for (let i = 0; i < n && pool.length; i++) perks.push(pool.splice(Math.floor(rng.next() * pool.length), 1)[0]);
  return { id, part, rarity, perks };
}
