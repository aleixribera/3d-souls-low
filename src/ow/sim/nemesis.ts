// The nemesis system's rules, in mechanics only (PLAN milestone 4): a foe who kills the player rises to captain; a
// camp whose captain fell raises another while the player is away; the player's bounty grows with what they do and
// sends hunters ashore and rival crews to the islands they land on; a recruited captain holds an island the player
// has taken. The numbers are data (src/ow/data/nemesis.json); this file is pure.
//
// Simulation code: no DOM, no Three.
import type { CaptainDef, OwData, Recipe } from './data.ts';
import { makeCaptain } from './captain.ts';
import { derive } from './rng.ts';

/** A captain who rose from the ranks: which record he was, on which island, and the seed his build and name come from. */
export interface Risen { id: string; rec: string; island: string; seed: number; why: 'killed' | 'succeeded' | 'hunter' | 'rival' }

export interface BountyTier { at: number; name: string; hunters?: number; every?: number; rivals?: number }
export interface Nemesis {
  promote: { onKill: number; succession: number; perIsland: number };
  bounty: { kill: number; captain: number; held: number; tiers: BountyTier[] };
  held: { tribute: number; tributeEvery: number };
  crew: { sail: number; sailMax: number };
  /** a captain killed by a plain blow may cheat death (an Execution or a ground finish never), at most `cheatMax` times */
  death: { cheat: number; cheatMax: number };
  /** while the player sails, two captains may fight it out: the winner rises a level, the loser dies */
  duel: { chance: number; perSail: number };
  /** a recruit turns on the player who kills his blood brother (another captain of his island) */
  betray: { chance: number };
  rivals: { cooldown: number; size: [number, number]; region: string };
}

/** The bounty's tier: the last whose `at` the bounty has reached. */
export function bountyTier(N: Nemesis, bounty: number): BountyTier {
  let t = N.bounty.tiers[0];
  for (const x of N.bounty.tiers) if (bounty >= x.at) t = x;
  return t;
}

/** The captain a risen record became: made from the island's recipe and his seed, like any generated captain, under
 *  an id of his own (so his memory of the player is kept like any captain's). Nothing is stored but `Risen`. */
export function risenDef(d: OwData, R: Recipe, r: Risen, region?: string): CaptainDef {
  const C = makeCaptain(d, R, r.island, r.seed, 0);
  return { ...C, id: r.id, region: region || C.region, level: C.level + (r.why === 'rival' ? 1 : 0) };
}

/** A seed from a record's id (a string hashed), mixed with the world's seed and how many have risen. */
export function riseSeed(world: number, rec: string, n: number): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < rec.length; i++) { h ^= rec.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return derive(world, 'risen', (h >>> 0) + n * 7919);
}

export function validateNemesis(N: Nemesis, regions: Set<string>, errs: string[]): void {
  const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  if (!N || !N.bounty || !Array.isArray(N.bounty.tiers) || !N.bounty.tiers.length) { errs.push('nemesis.json: bounty.tiers'); return; }
  N.bounty.tiers.forEach((t, i) => {
    if (!num(t.at) || typeof t.name !== 'string' || (i && t.at <= N.bounty.tiers[i - 1].at)) errs.push(`nemesis.json: tier ${i} (at rising, a name)`);
    for (const k of ['hunters', 'every', 'rivals'] as const) if (t[k] !== undefined && !num(t[k])) errs.push(`nemesis.json: tier ${t.name} ${k}`);
    if (t.hunters && !t.every) errs.push(`nemesis.json: tier ${t.name} sends hunters but has no "every"`);
  });
  if (N.bounty.tiers[0].at !== 0) errs.push('nemesis.json: the first tier is at 0');
  for (const [k, v] of Object.entries({ ...N.promote, ...N.held, ...N.crew, ...N.death, ...N.duel, ...N.betray, kill: N.bounty.kill, captain: N.bounty.captain, held: N.bounty.held, cooldown: N.rivals?.cooldown }))
    if (!num(v)) errs.push(`nemesis.json: ${k}`);
  if (!N.rivals || !regions.has(N.rivals.region)) errs.push('nemesis.json: rivals.region');
}
