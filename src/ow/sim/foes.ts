// A foe, generated: archetype -> region variant -> the foe's own seed. Nothing stores the result; the world calls
// `buildFoe` each time a foe wakes near the player, so a change to a part, trait, moveset, archetype or region reaches
// every foe the next time it is built.
//
// The weapon decides the moveset; the traits decide the behaviour; the parts decide the look, toughness and guard.
// Simulation code: no DOM, no Three.
import { Rng, derive } from './rng.ts';
import { SLOTS, type OwData, type Slot, type Weights, type Moveset, type Trait } from './data.ts';

export interface FoeBuild {
  archetype: string; region: string; seed: number;
  parts: Record<Slot, string> & { head?: string };
  traits: string[];
  moveset: string;
  hp: number; speed: number; scale: number;
  /** Share of each blow its armour takes off. */
  guard: number;
  /** 0xrrggbb */
  tint: number; skin: number;
  /** Behaviour, folded from the traits (later traits win where they override). */
  attackRate: number; redChance: number; fleeBelow: number; fleeWhenAlone: number; fearMul: number;
  guardFront: boolean; ignoresTurns: boolean; keepAway: number;
}

const add = (a: Weights, b?: Weights): Weights => { const o: Weights = { ...a }; if (b) for (const k in b) o[k] = (o[k] || 0) + b[k]; return o; };
export const hex = (s: string) => parseInt(s.slice(1), 16);

/** Builds the foe `seed` of `archetype` in `region`. `extraTraits`: weights an island's modifiers add. `force`: parts
 *  a captain or a test pins. */
export function buildFoe(d: OwData, archetype: string, region: string, seed: number, extraTraits?: Weights, force?: Partial<Record<Slot | 'head', string>>): FoeBuild {
  const A = d.archetypes.get(archetype), R = d.regions.get(region);
  if (!A || !R) throw new Error(`buildFoe: unknown ${A ? 'region ' + region : 'archetype ' + archetype}`);
  const V = R.archetypes[archetype] || {};
  const rng = new Rng(seed);
  const pools = {} as Record<Slot, Weights>;
  for (const s of SLOTS) pools[s] = add(A.slots[s], V.slots?.[s]);
  // traits first: some of them need a part or a moveset, which the part draws then honour
  let tw = add(add(A.traits, V.traits), extraTraits);
  const count = rng.int(A.traitCount[0], A.traitCount[1]), traits: string[] = [];
  for (let i = 0; i < count; i++) {
    if (!Object.values(tw).some(w => w > 0)) break;
    const t = rng.weighted(tw);
    traits.push(t); tw = { ...tw, [t]: 0 };
  }
  traits.sort();
  const parts = {} as Record<Slot, string>;
  const pinned: Partial<Record<Slot | 'head', string>> = { ...force };
  for (const id of traits) {
    const T = d.traits.get(id)!;
    for (const p of T.needs || []) pinned[d.parts.get(p)!.slot] = p;
    if (T.needsMoveset && !pinned.weapon) {
      const fits = (pid: string) => d.parts.get(pid)?.moveset === T.needsMoveset;
      const own = Object.keys(pools.weapon).filter(fits).sort();
      pinned.weapon = own.length ? own[0] : [...d.parts.values()].find(p => p.moveset === T.needsMoveset)!.id;
    }
  }
  for (const s of SLOTS) { const drawn = rng.weighted(pools[s]); parts[s] = pinned[s] || drawn; }   // always draw: a pin never shifts the seed's later draws
  // headwear and hair from a seed of its own: the look only, and no other draw moves for it
  const heads = add(A.slots.head || {}, V.slots?.head);
  const head = pinned.head || (Object.values(heads).some(w => w > 0) ? new Rng(derive(seed, 'head')).weighted(heads) : undefined);
  // a weapon whose moveset a trait forbids (a thrower's javelins on a foe with no throwing trait is fine: it throws)
  const weapon = d.parts.get(parts.weapon)!, moveset = weapon.moveset!;
  const tint = hex(rng.pick(R.tints)), skin = hex(rng.pick(R.skin));
  let scale = rng.range(A.scale[0], A.scale[1]);
  let hp = A.hp * R.hpMul, speed = A.speed, guard = 0;
  for (const s of SLOTS) { const p = d.parts.get(parts[s])!; hp += p.hp || 0; guard += p.guard || 0; speed *= p.speed || 1; }
  const b: FoeBuild = {
    archetype, region, seed, parts: head ? { ...parts, head } : parts, traits, moveset, hp: 0, speed: 0, scale: 0, guard: Math.min(0.6, guard),
    tint, skin, attackRate: 1, redChance: 0, fleeBelow: 0, fleeWhenAlone: -1, fearMul: 1, guardFront: false, ignoresTurns: false,
    keepAway: isRangedOnly(d.movesets.get(moveset)!) ? 9 : 0,
  };
  for (const id of traits) {
    const T: Trait = d.traits.get(id)!;
    hp *= T.hpMul ?? 1; speed *= T.speedMul ?? 1; scale *= T.scaleMul ?? 1;
    b.attackRate *= T.attackRateMul ?? 1;
    if (T.redChance !== undefined) b.redChance = T.redChance;
    if (T.fleeBelow !== undefined) b.fleeBelow = T.fleeBelow;
    if (T.fleeWhenAlone !== undefined) b.fleeWhenAlone = T.fleeWhenAlone;
    if (T.fearMul !== undefined) b.fearMul *= T.fearMul;
    if (T.guardFront) b.guardFront = true;
    if (T.ignoresTurns) b.ignoresTurns = true;
    if (T.keepAway !== undefined) b.keepAway = T.keepAway;
  }
  b.hp = Math.round(hp); b.speed = speed; b.scale = scale;
  return b;
}

/** A moveset whose weighted attacks are all thrown. */
export const isRangedOnly = (m: Moveset) => m.attacks.every(a => a.weight <= 0 || a.projectile);
