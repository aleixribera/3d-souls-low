// The open world's data: plain JSON in src/ow/data, layered archetype -> region variant -> instance seed. Nothing here
// stores a finished foe or island: generation reads these every time, so a change to one part, trait, moveset or
// recipe reaches everything that uses it. `loadData` takes the files (path -> parsed JSON; the page gets them from
// Vite's glob, Node from the folder) and returns the checked data, or throws with every problem found.
//
// Simulation code: no DOM, no Three.

export type Vec3 = [number, number, number];
export type Weights = Record<string, number>;

export interface Bone { id: string; parent: string | null; at: Vec3 }
export interface Skeleton { id: string; bones: Bone[] }

export type Slot = 'body' | 'outfit' | 'armour' | 'weapon';
export const SLOTS: readonly Slot[] = ['body', 'outfit', 'armour', 'weapon'];
export interface Part {
  id: string; slot: Slot;
  /** [baked mesh name, bone id] */
  pieces: [string, string][];
  scale?: Vec3;
  hp?: number;
  /** Share of each blow it takes off. */
  guard?: number;
  /** Multiplies the wearer's speed. */
  speed?: number;
  shield?: boolean;
  /** A weapon's moveset. */
  moveset?: string;
}

export interface Hit { startup: number; active: number; follow: number; damage: number; reach: number; arc: number }
export interface AttackDef { id: string; weight: number; hits: Hit[]; recovery: number; red?: boolean; projectile?: boolean }
export interface Moveset { id: string; range: number; attacks: AttackDef[] }

export interface Trait {
  id: string; desc: string;
  hpMul?: number; speedMul?: number; attackRateMul?: number; scaleMul?: number;
  /** Chance a blow is red (cannot be countered). */
  redChance?: number;
  fleeBelow?: number;
  /** Flees once this many or fewer friends stand with it. */
  fleeWhenAlone?: number;
  /** How readily it is terrified (an Execution, a Might Blast, its captain falling): 0 never, 1 as most. */
  fearMul?: number;
  guardFront?: boolean;
  ignoresTurns?: boolean;
  /** Keeps this many metres away. */
  keepAway?: number;
  /** Only on a foe wearing all of these parts (the generator picks them). */
  needs?: string[];
  /** Only on a foe whose weapon has this moveset (the generator picks one). */
  needsMoveset?: string;
}

export interface Archetype {
  id: string; hp: number; speed: number; scale: [number, number];
  slots: Record<Slot, Weights>;
  traits: Weights;
  traitCount: [number, number];
}
export interface RegionArchetype { slots?: Partial<Record<Slot, Weights>>; traits?: Weights }
export interface Region { id: string; tints: string[]; skin: string[]; hpMul: number; archetypes: Record<string, RegionArchetype> }

export interface Modifier {
  id: string; name: string; desc: string;
  camps?: number; campSize?: number; chests?: number; landmarks?: number; landmarkKind?: string;
  sight?: number; fog?: number; attackRate?: number;
  traits?: Weights;
  poi?: Record<string, number>;
}

export interface Recipe {
  id: string; region: string; danger: number;
  /** generated captains on each island of this recipe: [min, max] (a hand-made one, as a fort's, comes on top) */
  captains?: [number, number];
  radius: [number, number]; height: number; coastNoise: number;
  look: { grass: string; sand: string; rock: string; trees: number; rocks: number; tree: string };
  spacing: number;
  campsPerKm2: number; campSize: [number, number];
  chestsPerKm2: number; landmarksPerKm2: number; landmarkKind: string;
  archetypes: Weights;
  fort?: boolean;
  modifiers: { pool: string[]; count: [number, number] };
}

export interface Names { first: string[]; epithet: string[]; lines: Record<'first' | 'won' | 'scarred' | 'fled' | 'stronger' | 'enraged', string[]> }

export interface IslandDef { id: string; name: string; recipe?: string; seed?: number; x: number; z: number; placeholder?: boolean; captain?: string }

export interface Power {
  id: string; kind: 'strength' | 'weakness'; desc: string;
  damageTaken?: number; damageDealt?: number; stunImmune?: boolean; redEvery?: number;
  stunKnocksDown?: boolean; vaultStuns?: boolean; executeShare?: number; counterWide?: number;
}
export interface CaptainDef {
  id: string; name: string; archetype: string; region: string; seed: number; level: number; hpMul: number;
  strength: string; weakness: string; weapon?: string;
  lines: { first: string; won: string; scarred: string; fled: string; stronger: string; enraged?: string };
}

/** A skill: learned with points (one a level), after the nodes it needs. Its effect changes the player's tuning:
 *  `mul` multiplies and `add` adds to the numbers at the given paths (as `counter.damage`). */
export interface TreeNode { id: string; name: string; desc: string; cost: number; after: string[]; effect: { mul?: Record<string, number>; add?: Record<string, number> } }
export interface Progression {
  xp: { base: number; growth: number; maxLevel: number };
  rewards: Record<'kill' | 'captain' | 'captainRepeat' | 'discover' | 'chest' | 'landmark', number>;
  trees: { id: string; name: string; desc: string; nodes: TreeNode[] }[];
  rarities: { id: string; perks: number; weight: number }[];
  /** A gear perk: an effect on the wearer's tuning, as a skill's. */
  perks: { id: string; desc: string; effect: TreeNode['effect'] }[];
  /** A foe's chance to drop a piece of what it wears; a beaten captain's weapon drops at this rarity. */
  drops: { foe: number; captainRarity: string };
}

/** The fight and travel numbers (tuning.json). Loosely typed: each system reads its own block. */
export interface Tuning {
  player: { hp: number; run: number; walk: number; turn: number; radius: number; dodge: { time: number; speed: number; iframes: number; cooldown: number }; vault: { range: number; time: number; guardOff: number }; regen: { wait: number; rate: number }; hurtGrace: number };
  strike: { range: number; reach: number; time: number; hitAt: number; damage: number; zipSpeed: number; comboWindow: number; angleWeight: number; finisherEvery: number; far: number };
  counter: { hold: number; lead: number; grace: number; damage: number; time: number; window: number; stagger: number };
  stun: { time: number; brace: number; range: number; cooldown: number };
  might: { max: number; decayWait: number; decay: number; perHit: number; perCounter: number; perDodge: number; perTaken: number; comboBonusEvery: number };
  execute: { range: number; time: number; combo: number; captainShare: number; comboCaptainMul: number };
  flurry: { time: number; hitAt: number; damage: number; hits: number };
  ground: { time: number; reach: number; captainShare: number };
  fear: { radius: number; execute: number; blast: number; captain: number; time: [number, number] };
  enrage: { below: number; attackRate: number; damage: number };
  recruit: { below: number; time: number; ashore: number; damage: number; attackEvery: number };
  blast: { range: number; knockdown: number; damage: number };
  crowd: { attackers: number; gap: number; ringNear: number; ringFar: number; engaged: number; slotSpeed: number };
  foe: { sight: number; leash: number; turn: number; stagger: number; knockdown: number; cooldown: [number, number]; projectileSpeed: number };
  world: { activateAt: number; deactivateAt: number; maxActive: number; cell: number };
  ship: { speed: number; accel: number; turn: number; boardRange: number; dockRange: number };
}

/** Everything, by id. */
export interface OwData {
  skeleton: Skeleton;
  parts: Map<string, Part>;
  movesets: Map<string, Moveset>;
  traits: Map<string, Trait>;
  archetypes: Map<string, Archetype>;
  regions: Map<string, Region>;
  modifiers: Map<string, Modifier>;
  recipes: Map<string, Recipe>;
  islands: IslandDef[];
  captains: Map<string, CaptainDef>;
  /** generated captains' names and lines */
  names: Names;
  powers: Map<string, Power>;
  progression: Progression;
  tuning: Tuning;
}

export type DataFiles = Record<string, unknown>;

const byId = <T extends { id: string }>(list: T[], what: string, errs: string[]): Map<string, T> => {
  const m = new Map<string, T>();
  for (const x of list) {
    if (!x || typeof x.id !== 'string' || !x.id) { errs.push(`${what}: an entry with no id`); continue; }
    if (m.has(x.id)) errs.push(`${what}: ${x.id} listed twice`);
    m.set(x.id, x);
  }
  return m;
};

/** The file whose path ends with `name` (`/data/parts.json`), or those under a folder (`/data/recipes/`). */
function file(files: DataFiles, name: string): unknown {
  for (const k of Object.keys(files)) if (k.replace(/\\/g, '/').endsWith('/' + name)) return files[k];
  throw new Error(`open world data: no ${name}`);
}
function folder(files: DataFiles, dir: string): unknown[] {
  return Object.keys(files).filter(k => k.replace(/\\/g, '/').includes('/' + dir + '/')).sort().map(k => files[k]);
}

/** Reads and checks every file. Throws one error listing all problems. */
export function loadData(files: DataFiles): OwData {
  const errs: string[] = [];
  const list = <T>(name: string, key: string): T[] => (file(files, name) as Record<string, T[]>)[key] || [];
  const d: OwData = {
    skeleton: file(files, 'skeleton.json') as Skeleton,
    parts: byId(list<Part>('parts.json', 'parts'), 'parts', errs),
    movesets: byId(list<Moveset>('movesets.json', 'movesets'), 'movesets', errs),
    traits: byId(list<Trait>('traits.json', 'traits'), 'traits', errs),
    archetypes: byId(list<Archetype>('archetypes.json', 'archetypes'), 'archetypes', errs),
    regions: byId(list<Region>('regions.json', 'regions'), 'regions', errs),
    modifiers: byId(list<Modifier>('modifiers.json', 'modifiers'), 'modifiers', errs),
    powers: byId(list<Power>('powers.json', 'powers'), 'powers', errs),
    recipes: byId(folder(files, 'recipes') as Recipe[], 'recipes', errs),
    islands: [...byId(folder(files, 'islands') as IslandDef[], 'islands', errs).values()],
    captains: byId(folder(files, 'captains') as CaptainDef[], 'captains', errs),
    names: file(files, 'names.json') as Names,
    progression: file(files, 'progression.json') as Progression,
    tuning: file(files, 'tuning.json') as Tuning,
  };
  validate(d, errs);
  if (errs.length) throw new Error('open world data:\n  ' + errs.join('\n  '));
  return d;
}

const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
const pos = (v: unknown) => num(v) && (v as number) > 0;
const range = (v: unknown) => Array.isArray(v) && v.length === 2 && num(v[0]) && num(v[1]) && v[0] <= v[1];
const colour = (v: unknown) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);

/** Every reference resolves, every number is a number, every pool can be drawn from. */
const TUNING_BLOCKS = ['player', 'strike', 'counter', 'stun', 'might', 'execute', 'flurry', 'ground', 'fear', 'enrage', 'recruit', 'blast', 'crowd', 'foe', 'world', 'ship'] as const;

export function validate(d: OwData, errs: string[]): void {
  // tuning: every block the sim reads is there, and every leaf is a number
  const leaves = (v: unknown, at: string): void => {
    if (Array.isArray(v)) v.forEach((x, i) => leaves(x, `${at}[${i}]`));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) leaves(x, `${at}.${k}`);
    else if (!num(v)) errs.push(`tuning ${at}: not a number`);
  };
  for (const k of TUNING_BLOCKS) if (!d.tuning || !d.tuning[k]) errs.push(`tuning: no ${k} block`); else leaves(d.tuning[k], k);
  const bones = new Set<string>();
  for (const b of d.skeleton.bones || []) {
    if (b.parent !== null && !bones.has(b.parent)) errs.push(`skeleton: ${b.id}'s parent ${b.parent} is not listed before it`);
    if (!Array.isArray(b.at) || b.at.length !== 3 || !b.at.every(num)) errs.push(`skeleton: ${b.id} has no offset`);
    bones.add(b.id);
  }
  if (!bones.size) errs.push('skeleton: no bones');
  for (const p of d.parts.values()) {
    if (!SLOTS.includes(p.slot)) errs.push(`part ${p.id}: slot ${p.slot} is not one of ${SLOTS.join(', ')}`);
    if (!Array.isArray(p.pieces)) errs.push(`part ${p.id}: no pieces`);
    else for (const [mesh, bone] of p.pieces) {
      if (typeof mesh !== 'string' || !mesh) errs.push(`part ${p.id}: a piece with no mesh`);
      if (!bones.has(bone)) errs.push(`part ${p.id}: bone ${bone} is not on the skeleton`);
    }
    if (p.slot === 'weapon' && !d.movesets.has(p.moveset || '')) errs.push(`part ${p.id}: weapon with unknown moveset ${p.moveset}`);
    if (p.slot !== 'weapon' && p.moveset) errs.push(`part ${p.id}: only a weapon has a moveset`);
    if (p.guard !== undefined && !(num(p.guard) && p.guard >= 0 && p.guard < 1)) errs.push(`part ${p.id}: guard must be 0..1`);
  }
  for (const m of d.movesets.values()) {
    if (!pos(m.range)) errs.push(`moveset ${m.id}: range`);
    if (!m.attacks?.length) errs.push(`moveset ${m.id}: no attacks`);
    else if (!m.attacks.some(a => a.weight > 0)) errs.push(`moveset ${m.id}: no attack has weight`);
    for (const a of m.attacks || []) {
      if (!a.hits?.length) errs.push(`attack ${m.id}/${a.id}: no hits`);
      if (!num(a.recovery) || a.recovery < 0) errs.push(`attack ${m.id}/${a.id}: recovery`);
      for (const h of a.hits || []) for (const k of ['startup', 'active', 'damage', 'reach', 'arc'] as const)
        if (!pos(h[k])) errs.push(`attack ${m.id}/${a.id}: hit ${k} must be > 0`);
    }
  }
  for (const t of d.traits.values()) {
    for (const p of t.needs || []) if (!d.parts.has(p)) errs.push(`trait ${t.id}: needs unknown part ${p}`);
    if (t.needsMoveset && !d.movesets.has(t.needsMoveset)) errs.push(`trait ${t.id}: needs unknown moveset ${t.needsMoveset}`);
    for (const k of ['hpMul', 'speedMul', 'attackRateMul', 'scaleMul'] as const) if (t[k] !== undefined && !pos(t[k])) errs.push(`trait ${t.id}: ${k} must be > 0`);
    if (t.fearMul !== undefined && !(num(t.fearMul) && t.fearMul >= 0)) errs.push(`trait ${t.id}: fearMul must be >= 0`);
  }
  const slotsOk = (where: string, slots: Partial<Record<Slot, Weights>>) => {
    for (const s of Object.keys(slots) as Slot[]) {
      if (!SLOTS.includes(s)) errs.push(`${where}: unknown slot ${s}`);
      for (const [pid, w] of Object.entries(slots[s] || {})) {
        const p = d.parts.get(pid);
        if (!p) errs.push(`${where}: unknown part ${pid}`);
        else if (p.slot !== s) errs.push(`${where}: ${pid} is a ${p.slot} part, listed under ${s}`);
        if (!num(w) || w < 0) errs.push(`${where}: weight of ${pid}`);
      }
    }
  };
  const traitsOk = (where: string, w: Weights) => { for (const t of Object.keys(w)) if (!d.traits.has(t)) errs.push(`${where}: unknown trait ${t}`); };
  for (const a of d.archetypes.values()) {
    if (!pos(a.hp) || !pos(a.speed) || !range(a.scale) || !range(a.traitCount)) errs.push(`archetype ${a.id}: hp, speed, scale or traitCount`);
    for (const s of SLOTS) if (!a.slots?.[s] || !Object.values(a.slots[s]).some(w => w > 0)) errs.push(`archetype ${a.id}: nothing to draw for ${s}`);
    slotsOk(`archetype ${a.id}`, a.slots || {});
    traitsOk(`archetype ${a.id}`, a.traits || {});
  }
  for (const r of d.regions.values()) {
    if (!r.tints?.length || !r.tints.every(colour) || !r.skin?.length || !r.skin.every(colour)) errs.push(`region ${r.id}: tints and skin are #rrggbb colours`);
    if (!pos(r.hpMul)) errs.push(`region ${r.id}: hpMul`);
    for (const [aid, v] of Object.entries(r.archetypes || {})) {
      if (!d.archetypes.has(aid)) errs.push(`region ${r.id}: unknown archetype ${aid}`);
      slotsOk(`region ${r.id}/${aid}`, v.slots || {});
      traitsOk(`region ${r.id}/${aid}`, v.traits || {});
    }
  }
  for (const m of d.modifiers.values()) {
    traitsOk(`modifier ${m.id}`, m.traits || {});
    for (const k of ['camps', 'chests', 'landmarks', 'sight', 'attackRate'] as const) if (m[k] !== undefined && !(num(m[k]) && m[k] >= 0)) errs.push(`modifier ${m.id}: ${k}`);
  }
  for (const r of d.recipes.values()) {
    if (!d.regions.has(r.region)) errs.push(`recipe ${r.id}: unknown region ${r.region}`);
    if (!range(r.radius) || r.radius[0] < 60) errs.push(`recipe ${r.id}: radius`);
    if (!range(r.campSize) || !range(r.modifiers?.count)) errs.push(`recipe ${r.id}: campSize or modifiers.count`);
    for (const k of ['height', 'spacing', 'campsPerKm2', 'chestsPerKm2', 'landmarksPerKm2'] as const) if (!num(r[k]) || r[k] < 0) errs.push(`recipe ${r.id}: ${k}`);
    for (const k of ['grass', 'sand', 'rock'] as const) if (!colour(r.look?.[k])) errs.push(`recipe ${r.id}: look.${k}`);
    for (const a of Object.keys(r.archetypes || {})) if (!d.archetypes.has(a)) errs.push(`recipe ${r.id}: unknown archetype ${a}`);
    if (!Object.keys(r.archetypes || {}).length) errs.push(`recipe ${r.id}: no archetypes`);
    for (const m of r.modifiers?.pool || []) if (!d.modifiers.has(m)) errs.push(`recipe ${r.id}: unknown modifier ${m}`);
  }
  for (const i of d.islands) {
    if (!num(i.x) || !num(i.z)) errs.push(`island ${i.id}: position`);
    if (!i.placeholder) {
      if (!d.recipes.has(i.recipe || '')) errs.push(`island ${i.id}: unknown recipe ${i.recipe}`);
      if (!Number.isInteger(i.seed)) errs.push(`island ${i.id}: seed must be a whole number`);
    }
    if (i.captain && !d.captains.has(i.captain)) errs.push(`island ${i.id}: unknown captain ${i.captain}`);
  }
  for (let a = 0; a < d.islands.length; a++) for (let b = a + 1; b < d.islands.length; b++) {
    const A = d.islands[a], B = d.islands[b], ra = A.placeholder ? 30 : d.recipes.get(A.recipe!)?.radius[1] ?? 0, rb = B.placeholder ? 30 : d.recipes.get(B.recipe!)?.radius[1] ?? 0;
    if (Math.hypot(A.x - B.x, A.z - B.z) < (ra + rb) * 1.3 + 150) errs.push(`islands ${A.id} and ${B.id} overlap (move one further out)`);
  }
  for (const c of d.captains.values()) {
    if (!d.archetypes.has(c.archetype)) errs.push(`captain ${c.id}: unknown archetype ${c.archetype}`);
    if (!d.regions.has(c.region)) errs.push(`captain ${c.id}: unknown region ${c.region}`);
    if (d.powers.get(c.strength)?.kind !== 'strength') errs.push(`captain ${c.id}: ${c.strength} is not a strength`);
    if (d.powers.get(c.weakness)?.kind !== 'weakness') errs.push(`captain ${c.id}: ${c.weakness} is not a weakness`);
    if (c.weapon && d.parts.get(c.weapon)?.slot !== 'weapon') errs.push(`captain ${c.id}: ${c.weapon} is not a weapon`);
    for (const k of ['first', 'won', 'scarred', 'fled', 'stronger'] as const) if (typeof c.lines?.[k] !== 'string') errs.push(`captain ${c.id}: line ${k}`);
  }
  const P = d.progression;
  if (!P?.xp || !pos(P.xp.base) || !pos(P.xp.growth)) errs.push('progression: xp curve');
  const nodes = new Set<string>();
  for (const t of P?.trees || []) for (const n of t.nodes) { if (nodes.has(n.id)) errs.push(`progression: node ${n.id} twice`); nodes.add(n.id); }
  for (const t of P?.trees || []) for (const n of t.nodes) for (const a of n.after) if (!nodes.has(a)) errs.push(`progression: ${n.id} after unknown ${a}`);
  if ((P?.trees || []).length !== 3) errs.push('progression: three trees (combat, will, sea)');
  const N = d.names;
  if (!N || !(N.first?.length && N.epithet?.length) || !N.lines || !['first', 'won', 'scarred', 'fled', 'stronger', 'enraged'].every(k => N.lines[k as keyof Names['lines']]?.length)) errs.push('names.json: first, epithet and every line kind');
  // every effect names a number the tuning has (a skill's or a perk's)
  const effects: [string, TreeNode['effect']][] = [...(P?.trees || []).flatMap(t => t.nodes.map(n => [n.id, n.effect] as [string, TreeNode['effect']])), ...(P?.perks || []).map(k => [k.id, k.effect] as [string, TreeNode['effect']])];
  const at = (path: string) => path.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), d.tuning);
  for (const [id, eff] of effects) for (const [kind, m] of Object.entries(eff || {})) for (const [path, v] of Object.entries(m || {})) {
    if (!num(at(path))) errs.push(`progression: ${id} ${kind}s ${path}, which tuning.json does not have`);
    if (!num(v)) errs.push(`progression: ${id} ${kind} ${path}: not a number`);
  }
  if (P && !(P.drops && num(P.drops.foe) && P.rarities.some(r => r.id === P.drops.captainRarity))) errs.push('progression: drops.foe and a known drops.captainRarity');
}
