// A boss is a draw from the library, never written by hand (Aleix, 2026-12-08: "we can have a massive library of
// clothing, armor, weapons, attacks, enemy sizes models, abilities, and bosses just grab some to be a cool new boss,
// without needing to write a new one"). As Shadow of War's overlords: a captain of the same build as any other, at a
// boss's size, with more strengths, and attacks drawn from the shared boss library (bosses.json) that fit the weapon
// he drew. Nothing is stored: the same recipe and seed give the same boss, so a change to the library reaches every
// boss the next time he is drawn.
//
// Simulation code: no DOM, no Three. Pure.
import type { CaptainDef, LibraryAttack, Moveset, OwData, Slot, Weights } from './data.ts';
import { Rng, derive } from './rng.ts';

/** What the ring bosses drawn so far took: no two ring bosses share an attack, and each draws a weapon of his own. */
export interface Taken { attacks: Set<string>; weapons: Set<string> }
export const nothingTaken = (): Taken => ({ attacks: new Set(), weapons: new Set() });

/** Draws `n` attacks from `pool` by weight, none twice, those not taken first. */
function drawAttacks(rng: Rng, pool: LibraryAttack[], n: number, taken: Taken): LibraryAttack[] {
  const out: LibraryAttack[] = [];
  for (const fresh of [true, false]) {
    while (out.length < n) {
      const w: Weights = {};
      for (const a of pool) if (!out.includes(a) && taken.attacks.has(a.id) !== fresh) w[a.id] = a.weight;
      if (!Object.keys(w).length) break;
      const id = rng.weighted(w);
      out.push(pool.find(a => a.id === id)!);
    }
  }
  return out;
}

/** Fills in a boss captain from his recipe: archetype, size, weapon, strengths and weakness (any he states stay), and
 *  his attacks. Returns the same object. `taken` is updated with what he drew. */
export function drawBoss(d: OwData, C: CaptainDef, taken: Taken): CaptainDef {
  const R = d.bosses.recipes.get(C.boss || '');
  if (!R) throw new Error(`boss ${C.id}: unknown boss recipe ${C.boss}`);
  const rng = new Rng(derive(C.seed, 'boss'));
  const A = d.archetypes.get(R.archetype)!;
  C.archetype = R.archetype;
  C.scale = C.scale ?? +rng.range(R.scale[0], R.scale[1]).toFixed(2);
  C.hpMul = C.hpMul ?? R.hpMul;
  C.shareMul = C.shareMul ?? R.shareMul;
  // the weapon: pinned, or one no ring boss before him holds
  const pin: Partial<Record<Slot, string>> = { ...(C.pin || {}) };
  if (C.weapon) pin.weapon = C.weapon;
  if (!pin.weapon) {
    const w: Weights = {};
    for (const [id, x] of Object.entries(A.slots.weapon)) if (!taken.weapons.has(id)) w[id] = x;
    pin.weapon = rng.weighted(Object.keys(w).length ? w : A.slots.weapon);
  }
  C.pin = pin; C.weapon = pin.weapon;
  taken.weapons.add(pin.weapon);
  // strengths (more than a captain's) and a weakness
  const ofKind = (k: 'strength' | 'weakness') => [...d.powers.values()].filter(p => p.kind === k).map(p => p.id).sort();
  if (!C.strength) {
    const all = ofKind('strength'), n = rng.int(R.strengths[0], R.strengths[1]), got: string[] = [];
    while (got.length < Math.min(n, all.length)) { const s = rng.pick(all); if (!got.includes(s)) got.push(s); }
    C.strength = got[0]; C.also = got.slice(1);
  }
  if (!C.weakness) {
    // never a weakness his strengths cancel (stun-proof and stun-shy)
    const S = [C.strength, ...(C.also || [])].map(id => d.powers.get(id)!), stunProof = S.some(p => p.stunImmune);
    const ok = ofKind('weakness').filter(id => !(stunProof && (d.powers.get(id)!.stunKnocksDown)));
    C.weakness = rng.pick(ok);
  }
  // attacks: of his weapon's kind, and of any kind
  const kind = d.parts.get(pin.weapon)!.moveset!, lib = d.bosses.attacks;
  const attacks = [
    ...drawAttacks(rng, lib.filter(a => a.kinds.includes(kind)), R.kindAttacks, taken),
    ...drawAttacks(rng, lib.filter(a => a.kinds.includes('any')), R.anyAttacks, taken),
  ];
  for (const a of attacks) taken.attacks.add(a.id);
  const moves: Moveset = { id: `boss:${C.id}`, range: R.range, attacks: attacks.map(({ kinds: _k, ...a }) => a) };
  C.moves = moves; C.drawn = true;
  return C;
}

/** A boss rising in the long tail (or wherever a recipe asks for one): a captain made from a seed, drawn from the
 *  library like a ring boss, his name and lines from names.json. */
export function makeBoss(d: OwData, recipe: string, island: string, region: string, seed: number, level: number): CaptainDef {
  const rng = new Rng(derive(seed, 'boss-name')), N = d.names;
  const name = `${rng.pick(N.first)} ${rng.pick(N.epithet)}`;
  const line = (kind: keyof typeof N.lines) => rng.pick(N.lines[kind]).replaceAll('{name}', name);
  const C: CaptainDef = {
    id: `${island}-boss`, name, archetype: '', region, seed: derive(seed, 'boss-build'), level, hpMul: undefined as unknown as number,
    strength: '', weakness: '', boss: recipe,
    lines: { first: line('first'), won: line('won'), scarred: line('scarred'), fled: line('fled'), stronger: line('stronger'), enraged: line('enraged') },
  };
  return drawBoss(d, C, nothingTaken());
}

/** Draws every boss captain of the data, the ring bosses first in ring order (so none shares an attack). */
export function drawBosses(d: OwData): void {
  const taken = nothingTaken(), done = new Set<string>();
  for (const g of d.rings) {
    const C = g.boss ? d.captains.get(g.boss) : undefined;
    if (C?.boss && !done.has(C.id)) { C.rank = 'overlord'; drawBoss(d, C, taken); done.add(C.id); }
  }
  for (const C of d.captains.values()) if (C.boss && !done.has(C.id)) drawBoss(d, C, nothingTaken());
}
