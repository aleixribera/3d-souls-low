// The captain who remembers (Shadow of War's nemesis, in mechanics only): a name, a strength and a weakness, and a
// memory of how his last fight with the player ended, kept in the save. When they meet again he says so, and the
// memory changes him: a captain who won grows stronger, one beaten comes back scarred, one the player ran from taunts.
//
// Simulation code: no DOM, no Three. Pure.
import type { CaptainDef, OwData, Power, Recipe } from './data.ts';
import { Rng, derive } from './rng.ts';

export type Outcome = 'won' | 'lost' | 'fled' | 'recruited' | 'betrayed';
/** What the save holds for one captain. `won`: he won (the player fell). `lost`: the player beat him. */
export interface CaptainMemory {
  meetings: number; last: Outcome | null; scars: number; wins: number; losses: number; level: number;
  /** dead for good; times he cheated death (nemesis.ts; may be missing in older saves) */
  dead?: boolean; cheated?: number;
  /** his rank (captain, warchief, overlord): promotions can raise it */
  rank?: 'captain' | 'warchief' | 'overlord';
}

export const freshMemory = (C: CaptainDef): CaptainMemory => ({ meetings: 0, last: null, scars: 0, wins: 0, losses: 0, level: C.level, rank: C.rank ?? 'captain' });

/** What he says on meeting the player, from his memory of their last fight. */
export function greeting(C: CaptainDef, m: CaptainMemory): { line: string; mood: 'first' | 'stronger' | 'scarred' | 'taunting' } {
  if (!m.meetings || !m.last) return { line: C.lines.first, mood: 'first' };
  if (m.last === 'won') return { line: C.lines.won + ' ' + C.lines.stronger, mood: 'stronger' };
  if (m.last === 'lost' || m.last === 'betrayed') return { line: C.lines.scarred, mood: 'scarred' };
  return { line: C.lines.fled, mood: 'taunting' };
}

/** The fight is over: what it did to him. */
export function remember(m: CaptainMemory, outcome: Outcome): CaptainMemory {
  const n = { ...m, last: outcome };
  if (outcome === 'won') { n.wins++; n.level++; }
  if (outcome === 'lost') { n.losses++; n.scars++; }
  return n;
}

/** His strength and weakness, folded into one rule set the fight reads. */
export interface CaptainRules {
  damageTaken: number; damageDealt: number; stunImmune: boolean; redEvery: number;
  stunKnocksDown: boolean; vaultStuns: boolean; executeShare: number; counterWide: number;
  /** what an Execution's or a ground finisher's share of his health is multiplied by */
  shareMul: number;
}
export function captainRules(d: OwData, C: CaptainDef, m: CaptainMemory): CaptainRules {
  const r: CaptainRules = { damageTaken: 1, damageDealt: 1 + 0.12 * (m.level - C.level), stunImmune: false, redEvery: 0, stunKnocksDown: false, vaultStuns: false, executeShare: d.tuning.execute.captainShare, counterWide: 1, shareMul: C.shareMul ?? 1 };
  for (const id of [C.strength, C.weakness, ...(C.also || [])]) {
    const P: Power = d.powers.get(id)!;
    if (P.damageTaken !== undefined) r.damageTaken *= P.damageTaken;
    if (P.damageDealt !== undefined) r.damageDealt *= P.damageDealt;
    if (P.stunImmune) r.stunImmune = true;
    if (P.redEvery) r.redEvery = P.redEvery;
    if (P.stunKnocksDown) r.stunKnocksDown = true;
    if (P.vaultStuns) r.vaultStuns = true;
    if (P.executeShare !== undefined) r.executeShare = P.executeShare;
    if (P.counterWide !== undefined) r.counterWide = P.counterWide;
    if (P.shareMul !== undefined) r.shareMul *= P.shareMul;
  }
  return r;
}

/** His health: the build's, times his own, a share more per level he has grown. */
export const captainHp = (C: CaptainDef, m: CaptainMemory, buildHp: number) => Math.round(buildHp * C.hpMul * (1 + 0.15 * (m.level - C.level)));

/** A captain made from a seed (the nemesis system's rank and file): a name, an archetype from the recipe's pool, a
 *  strength and a weakness from the powers, and lines from names.json. Nothing is stored: the same island and seed give
 *  the same captain, and his memory is kept in the save by his id. */
export function makeCaptain(d: OwData, R: Recipe, island: string, seed: number, k: number): CaptainDef {
  const rng = new Rng(derive(seed, 'captain', k)), N = d.names;
  const name = `${rng.pick(N.first)} ${rng.pick(N.epithet)}`;
  const strengths = [...d.powers.values()].filter(p => p.kind === 'strength').map(p => p.id).sort();
  const weaknesses = [...d.powers.values()].filter(p => p.kind === 'weakness').map(p => p.id).sort();
  const line = (kind: keyof typeof N.lines) => rng.pick(N.lines[kind]).replaceAll('{name}', name);
  const arch = Object.keys(R.archetypes).sort();
  return {
    id: `${island}-cap${k}`, name, archetype: rng.weighted(Object.fromEntries(arch.map(a => [a, a === 'hulk' ? 2 : 1]))), region: R.region,
    seed: derive(seed, 'captain-build', k), level: R.danger + rng.int(0, 1), hpMul: 1.6 + rng.range(0, 0.4),
    strength: rng.pick(strengths), weakness: rng.pick(weaknesses),
    lines: { first: line('first'), won: line('won'), scarred: line('scarred'), fled: line('fled'), stronger: line('stronger'), enraged: line('enraged') },
  };
}
