// The open world's data: plain JSON in src/ow/data, layered archetype -> region variant -> instance seed. Nothing here
// stores a finished foe or island: generation reads these every time, so a change to one part, trait, moveset or
// recipe reaches everything that uses it. `loadData` takes the files (path -> parsed JSON; the page gets them from
// Vite's glob, Node from the folder) and returns the checked data, or throws with every problem found.
//
// Simulation code: no DOM, no Three.

import { validateNemesis, type Nemesis } from './nemesis.ts';
import { drawBosses, makeBoss } from './boss.ts';
import { Rng, derive } from './rng.ts';
import { validateMusicData, type MusicData } from '../../systems/music/director.ts';

export type Vec3 = [number, number, number];
export type Weights = Record<string, number>;

export interface Bone { id: string; parent: string | null; at: Vec3 }
export interface Skeleton { id: string; bones: Bone[] }

export type Slot = 'body' | 'outfit' | 'armour' | 'weapon';
export const SLOTS: readonly Slot[] = ['body', 'outfit', 'armour', 'weapon'];
/** Headwear and hair: a look slot only (no fight numbers), drawn from its own seed so adding it shifted no foe's other draws. */
export type LookSlot = Slot | 'head';
export interface Part {
  id: string; slot: LookSlot;
  /** Its white takes the wearer's region tint (a bandana), else it keeps its own colours (a straw hat). */
  tint?: boolean;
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
  /** Cloth that hangs from it and moves (view/cloth.ts). */
  cloth?: ClothSpec;
}

/** A band of cloth round a bone, in the bone's frame (metres; x right, y up, z forward): a curve at the top (pinned to
 *  the bone) to a curve at the bottom. Each curve is an arc of an ellipse round (0, y, z): [y, half width, half depth];
 *  the arc runs from `arc[0]` to `arc[1]` degrees (0 in front, 180 behind; a span of 360 closes it). The baked mesh
 *  `mesh` loses its triangles whose middle lies below `cut` (the cloth takes their place). */
export interface ClothSpec {
  mesh: string; cut: number; bone: string; arc: [number, number]; z: number;
  top: Vec3; bottom: Vec3; cols: number; rows: number;
  /** pull toward the rest shape per step (0 loose, 0.1 stiff) */
  keep: number;
  /** the trunk's radius it hangs round (m) */
  trunk: number;
}

export interface Hit { startup: number; active: number; follow: number; damage: number; reach: number; arc: number }
export interface AttackDef {
  id: string; weight: number; hits: Hit[]; recovery: number; red?: boolean; projectile?: boolean;
  /** how the view swings it (a library attack's): side, over, thrust, throw, leap, spin, stomp, roar */
  pose?: string;
  /** m/s it may close in its wind-up (a leap or a rush); thrown this many in a fan; calls this many of the island's foes */
  leap?: number; volley?: number; summon?: number;
}
/** An attack of the boss library (bosses.json): the weapon kinds (movesets) it fits, or `any`. */
export interface LibraryAttack extends AttackDef { kinds: string[] }
/** How a boss is drawn from the library (bosses.json): the archetype whose pools its parts come from, its size, health,
 *  how many attacks of its weapon's kind and of any kind, how many strengths and weaknesses. */
export interface BossRecipe {
  id: string; archetype: string; scale: [number, number]; hpMul: number; range: number;
  kindAttacks: number; anyAttacks: number; strengths: [number, number]; weaknesses: number;
  /** Executions and finishers take this share of what they take from a captain */
  shareMul: number;
}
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
  slots: Record<Slot, Weights> & { head?: Weights };
  traits: Weights;
  traitCount: [number, number];
}
export interface RegionArchetype { slots?: Partial<Record<LookSlot, Weights>>; traits?: Weights }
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
  look: { grass: string; sand: string; rock: string; trees: number; rocks: number; tree: string; tree2?: string; treeMix?: number; /** the light over it (a sky in src/ow/view/atmosphere.ts SKIES: noon, golden, dusk, storm, moon, ash) */ sky?: string };
  /** each island of this recipe draws one (by weight): its own colours and trees over the recipe's look */
  biomes?: { id: string; weight: number; look: Partial<Recipe['look']> }[];
  /** towns on each island: [min, max]; each a plaza with streets of houses leaving it at uneven angles */
  towns?: [number, number];
  /** houses in a town: [min, max]; and the share of towns raiders hold (a camp in the plaza) */
  townSize?: [number, number]; townHeld?: number;
  spacing: number;
  campsPerKm2: number; campSize: [number, number];
  chestsPerKm2: number; landmarksPerKm2: number; landmarkKind: string;
  /** bands of foes walking the island's trails, per km2, and how many walk together */
  patrolsPerKm2: number; patrolSize: [number, number];
  archetypes: Weights;
  fort?: boolean;
  modifiers: { pool: string[]; count: [number, number] };
}

export interface Names {
  first: string[]; epithet: string[]; lines: Record<'first' | 'won' | 'scarred' | 'fled' | 'stronger' | 'enraged', string[]>;
  /** generated islands' names: a head and a tail ("Cinder" + "maw") */
  islands: { head: string[]; tail: string[] };
}

export interface IslandDef {
  id: string; name: string; recipe?: string; seed?: number; x: number; z: number; placeholder?: boolean; captain?: string;
  /** a boss risen in the long tail (world.ts), drawn from the library; the data's islands name theirs in captains/ */
  bossDef?: CaptainDef;
  /** the region its foes come from, if not the recipe's (an outer ring's islands are its region's) */
  region?: string;
  /** the danger ring it lies in (set when the data loads) */
  ring?: number;
  /** where a new game starts */
  start?: boolean;
  /** a hand-made island: its shape and places laid out by hand (the recipe still gives its look and its foes) */
  layout?: Layout;
}

/** A hand-made island's layout. Places are metres from the island's centre, x east and z north. */
export interface Layout {
  radius: number; height: number;
  /** the coast's in and out round the island, from north clockwise, as shares of the radius (smoothed between) */
  coast?: number[];
  /** the dock's bearing in degrees from north, clockwise */
  dock: number;
  places: { kind: 'camp' | 'chest' | 'landmark' | 'fort' | 'tower' | 'wreck' | 'ruin' | 'totem'; at: [number, number]; size?: number; archetypes?: Record<string, number> }[];
  /** its modifiers, chosen by hand (none if left out) */
  modifiers?: string[];
  /** generated captains leading its camps: [min, max] (none if left out) */
  captains?: [number, number];
  /** its own colours or tree cover over the recipe's */
  look?: Partial<Recipe['look']>;
}

/** How far out an island reaches, before it is generated (for spacing and streaming). */
export const reachOf = (d: OwData, i: IslandDef): number => i.placeholder ? 30 : i.layout ? i.layout.radius * 1.15 : d.recipes.get(i.recipe!)?.radius[1] ?? 0;

/** A danger ring of the sea (rings.json): from the ring before's radius out to its own. */
export interface Ring {
  id: string; name: string; radius: number;
  /** the ship's hull level needed to sail into it */
  hull: number;
  /** the captain whose defeat opens the next ring */
  boss?: string;
  /** the recipe of a generated island that holds the boss, when no hand-made island does */
  bossIsland?: string;
  /** warchiefs drawn for the ring, each in a fort of its islands with bodyguards; while one stands the overlord is warded */
  warchiefs?: number;
  region?: string; seed?: number;
  /** the ring's own song (a track id in music.json): it plays ashore and at sea anywhere in the ring */
  song: string;
  /** its boss's song, for the fight with him (whoever is drawn as the ring's boss: the song is the ring's) */
  bossSong: string;
  /** islands generated across the ring: how many, the least gap between any two, and the recipes they draw from */
  islands?: { count: number; gap: number; recipes: Record<string, number> };
}

/** One upgrade level of a ship part: what it costs in salvage and what it does to the tuning. */
export interface ShipLevel { cost: number; desc: string; effect: TreeNode['effect'] }
export type ShipPart = 'hull' | 'sails' | 'crew';

export interface Power {
  id: string; kind: 'strength' | 'weakness'; desc: string;
  damageTaken?: number; damageDealt?: number; stunImmune?: boolean; redEvery?: number;
  stunKnocksDown?: boolean; vaultStuns?: boolean; executeShare?: number; counterWide?: number; shareMul?: number;
}
export interface CaptainDef {
  id: string; name: string; archetype: string; region: string; seed: number; level: number; hpMul: number;
  strength: string; weakness: string; weapon?: string;
  /** more strengths: a ring's boss has more than one */
  also?: string[];
  lines: { first: string; won: string; scarred: string; fled: string; stronger: string; enraged?: string };
  /** a boss: drawn from the library by this recipe of bosses.json (src/ow/sim/boss.ts fills what is left out) */
  boss?: string;
  /** parts the draw keeps (a boss's look: its weapon, armour, outfit) */
  pin?: Partial<Record<Slot, string>>;
  /** his rank in the ring (Shadow of War's: captains, warchiefs with bodyguards, an overlord in his fortress) */
  rank?: 'captain' | 'warchief' | 'overlord';
  /** set by the draw: drawn from the library (finish-line row 8), its size, and its attacks */
  drawn?: boolean; scale?: number; moves?: Moveset;
  /** what Executions' and finishers' shares of his health are multiplied by (a boss's recipe: they dent, never fell him) */
  shareMul?: number;
}

/** A skill: learned with points (one a level), after the nodes it needs. Its effect changes the player's tuning:
 *  `mul` multiplies and `add` adds to the numbers at the given paths (as `counter.damage`). */
export interface TreeNode { id: string; name: string; desc: string; cost: number; after: string[]; effect: { mul?: Record<string, number>; add?: Record<string, number> } }
export interface Progression {
  xp: { base: number; growth: number; maxLevel: number };
  rewards: Record<'kill' | 'captain' | 'captainRepeat' | 'discover' | 'chest' | 'landmark', number>;
  /** salvage (what the ship is upgraded with) from each kind of deed */
  salvage: Record<'kill' | 'captain' | 'chest' | 'discover', number>;
  /** the ship's parts: each level's cost and effect, in order */
  ship: Record<ShipPart, ShipLevel[]>;
  trees: { id: string; name: string; desc: string; nodes: TreeNode[] }[];
  rarities: { id: string; perks: number; weight: number }[];
  /** A gear perk: an effect on the wearer's tuning, as a skill's. */
  perks: { id: string; desc: string; effect: TreeNode['effect'] }[];
  /** A foe's chance to drop a piece of what it wears; a beaten captain's weapon drops at this rarity. */
  drops: { foe: number; captainRarity: string };
}

/** The fight and travel numbers (tuning.json). Loosely typed: each system reads its own block. */
export interface Tuning {
  player: { hp: number; run: number; walk: number; turn: number;
    /** locomotion with weight (RDR2 / Arkham): m/s² to speed up and to slow down, the turn (rad/s) at a full run (it
     *  eases from `turn` at a standstill), and past `pivot` rad off the way he runs he brakes and plants to turn */
    accel: number; decel: number; turnRun: number; pivot: number;
    radius: number; dodge: { time: number; speed: number; iframes: number; cooldown: number }; vault: { range: number; time: number; guardOff: number }; regen: { wait: number; rate: number }; hurtGrace: number };
  strike: { range: number; reach: number; time: number; hitAt: number; damage: number; zipSpeed: number; comboWindow: number; angleWeight: number; finisherEvery: number; far: number;
    /** freeflow's combo speed: each hit of the combo makes the next strike this share quicker, up to `rampMax` */
    ramp: number; rampMax: number;
    /** the hero's strike library (Arkham freeflow): picked by the distance to the target and the combo, each with its own
     *  timing, its contact time, how far it may carry him to the target (warped so contact lands at reach) and its weight */
    moves: { id: string; pose: number; min: number; max: number; time: number; hitAt: number; damage: number; finisher?: number }[] };
  counter: { hold: number; lead: number; grace: number; damage: number; time: number; window: number; stagger: number };
  stun: { time: number; brace: number; range: number; cooldown: number };
  might: { max: number; decayWait: number; decay: number; perHit: number; perCounter: number; perDodge: number; perTaken: number; comboBonusEvery: number };
  execute: { range: number; time: number; combo: number; captainShare: number; comboCaptainMul: number };
  flurry: { time: number; hitAt: number; damage: number; hits: number };
  ground: { time: number; reach: number; captainShare: number };
  fear: { radius: number; execute: number; blast: number; captain: number; time: [number, number] };
  enrage: { below: number; attackRate: number; damage: number };
  /** Shadow of War's captains: tougher (hp times this), and a run of `blockAfter` plain strikes within `blockWindow` s
   *  is turned aside and answered `riposte` s later: stun him, vault him, counter or execute instead */
  captain: { hp: number; blockAfter: number; blockWindow: number; riposte: number };
  /** the siege: each warchief of his ring still standing cuts what an overlord takes by `ward` (to at least `floor`);
   *  a warchief or an overlord keeps `guards` bodyguards, each `guardHp` times as tough */
  siege: { ward: number; floor: number; guards: number; guardHp: number };
  /** Shadow of War's alarm: a fight `after` s old calls the nearest other band within `radius` m */
  alarm: { after: number; radius: number };
  recruit: { below: number; time: number; ashore: number; damage: number; attackEvery: number };
  blast: { range: number; knockdown: number; damage: number };
  crowd: { attackers: number; gap: number; ringNear: number; ringFar: number; engaged: number; slotSpeed: number; /** m of room two waiting foes keep between their bodies */ space: number };
  foe: { sight: number; leash: number; turn: number; /** how quickly a foe on its feet reaches the speed it wants (1/s) */ accel: number; stagger: number; /** m/s a blow throws a reeling foe back, easing to nothing over the stagger (or the first half second down) */ knockback: number; knockdown: number; /** s a foe the heavy finisher floors stays down */ floored: number; cooldown: [number, number]; projectileSpeed: number };
  world: { activateAt: number; deactivateAt: number; maxActive: number; cell: number; /** s of quiet ashore before a patrol comes, and from how far (m) */ ambushAfter: number; ambushDist: number; /** m out of sight: a beaten patrol walks again (after 150 s) once the player is this far from its post */ patrolBack: number;
    /** the sea past the last ring: a grid of `cell` m, an island in a cell with `chance`, generated within `near` m of
     *  the ship; every `bossEvery`-th one holds a boss drawn from the library; danger grows `dangerPerKm` a km out */
    longTail?: { cell: number; chance: number; near: number; bossEvery: number; dangerPerKm: number } };
  ship: { speed: number; accel: number; turn: number; boardRange: number; dockRange: number; hull: number };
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
  rings: Ring[];
  captains: Map<string, CaptainDef>;
  /** the boss library: recipes and attacks (bosses.json) */
  bosses: { recipes: Map<string, BossRecipe>; attacks: LibraryAttack[] };
  /** generated captains' names and lines */
  names: Names;
  powers: Map<string, Power>;
  progression: Progression;
  tuning: Tuning;
  /** the nemesis system's rules: promotions, the bounty, held islands, rival crews */
  nemesis: Nemesis;
  /** the songs and how they cross (music.json): the shared music director's data */
  music: MusicData;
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
    rings: list<Ring>('rings.json', 'rings'),
    // copies: a boss's draw fills in his captain, and the files stay as written
    captains: byId((folder(files, 'captains') as CaptainDef[]).map(c => structuredClone(c)), 'captains', errs),
    bosses: { recipes: byId(list<BossRecipe>('bosses.json', 'recipes'), 'boss recipes', errs), attacks: list<LibraryAttack>('bosses.json', 'attacks') },
    names: file(files, 'names.json') as Names,
    progression: file(files, 'progression.json') as Progression,
    tuning: file(files, 'tuning.json') as Tuning,
    nemesis: file(files, 'nemesis.json') as Nemesis,
    music: file(files, 'music.json') as MusicData,
  };
  if (!errs.length) validateBosses(d, errs);
  if (!errs.length) drawBosses(d);
  if (!errs.length) ringIslands(d, errs);
  validate(d, errs);
  validateNemesis(d.nemesis, new Set(d.regions.keys()), errs);
  if (errs.length) throw new Error('open world data:\n  ' + errs.join('\n  '));
  return d;
}

/** Each island's ring, and the islands each ring generates from its seed (the same every load). */
export function ringIslands(d: OwData, errs: string[]): void {
  const ringOf = (r: number) => { const k = d.rings.findIndex(g => r < g.radius); return k < 0 ? d.rings.length - 1 : k; };
  for (const i of d.islands) i.ring = ringOf(Math.hypot(i.x, i.z));
  const N = d.names?.islands, used = new Set(d.islands.map(i => i.name));
  d.rings.forEach((g, k) => {
    if (!g.islands) return;
    if (!N?.head?.length || !N.tail?.length) { errs.push('names.json: islands.head and islands.tail'); return; }
    const rng = new Rng(g.seed || k + 1), inner = k ? d.rings[k - 1].radius : 0;
    // the ring's boss island first (its overlord's fortress), when no hand-made island holds him
    const bossHome = g.boss && g.bossIsland && !d.islands.some(i => i.captain === g.boss) ? g.bossIsland : '';
    for (let n = bossHome ? -1 : 0, tries = 0; n < g.islands.count && tries < 600; tries++) {
      const recipe = n < 0 ? bossHome : rng.weighted(g.islands.recipes), R = d.recipes.get(recipe);
      if (!R) { errs.push(`ring ${g.id}: unknown recipe ${recipe}`); return; }
      const edge = R.radius[1] * 1.4 + 200, a = rng.next() * Math.PI * 2, r = rng.range(inner + edge, g.radius - edge);
      const x = Math.round(Math.sin(a) * r), z = Math.round(Math.cos(a) * r);
      const reach = (o: IslandDef) => Math.max(g.islands!.gap, (R.radius[1] + reachOf(d, o)) * 1.3 + 150);
      if (d.islands.some(o => Math.hypot(o.x - x, o.z - z) < reach(o))) continue;
      let name = '';
      for (let t = 0; t < 20 && (!name || used.has(name)); t++) name = rng.pick(N.head) + rng.pick(N.tail);
      used.add(name);
      d.islands.push({ id: n < 0 ? `${g.id}-boss` : `${g.id}-${n}`, name, recipe, seed: Math.floor(rng.next() * 1e9), x, z, region: g.region, ring: k, ...(n < 0 ? { captain: g.boss } : {}) });
      n++;
    }
  });
  // the warchiefs: drawn from the library like the overlord, a rank below him, each in a fort of his ring
  d.rings.forEach((g, k) => {
    if (!g.warchiefs || !g.boss) return;
    const B = d.captains.get(g.boss), forts = d.islands.filter(i => i.ring === k && !i.captain && !i.layout && !i.start && !i.placeholder && d.recipes.get(i.recipe || '')?.fort);
    const rng = new Rng(derive(g.seed || k + 1, 'warchiefs'));
    for (let n = 0; n < g.warchiefs && forts.length; n++) {
      const I = forts.splice(rng.int(0, forts.length - 1), 1)[0];
      const C = makeBoss(d, 'warchief', `${g.id}-wc${n}`, I.region || d.recipes.get(I.recipe!)!.region, derive(g.seed || k + 1, 'warchief', n), Math.max(1, (B?.level ?? 3) - 1));
      C.id = `${g.id}-wc${n}`; C.rank = 'warchief';
      d.captains.set(C.id, C); I.captain = C.id;
    }
  });
}

/** The boss library: recipes draw from a known archetype, attacks are whole, every boss captain names a recipe. */
function validateBosses(d: OwData, errs: string[]): void {
  const kinds = new Set([...d.movesets.keys(), 'any']), ids = new Set<string>();
  for (const R of d.bosses.recipes.values()) {
    if (!d.archetypes.has(R.archetype)) errs.push(`boss recipe ${R.id}: unknown archetype ${R.archetype}`);
    if (!range(R.scale) || !range(R.strengths) || !pos(R.hpMul) || !pos(R.range) || !num(R.kindAttacks) || !num(R.anyAttacks) || !num(R.weaknesses) || !pos(R.shareMul)) errs.push(`boss recipe ${R.id}: scale, strengths, hpMul, range or attack counts`);
  }
  for (const a of d.bosses.attacks) {
    if (ids.has(a.id)) errs.push(`boss attack ${a.id}: listed twice`); ids.add(a.id);
    if (!a.kinds?.length || a.kinds.some(k => !kinds.has(k))) errs.push(`boss attack ${a.id}: kinds must be movesets or any`);
    if (!a.hits?.length || !pos(a.weight) || !num(a.recovery)) errs.push(`boss attack ${a.id}: hits, weight and recovery`);
    for (const h of a.hits || []) for (const k of ['startup', 'active', 'damage', 'reach', 'arc'] as const) if (!pos(h[k])) errs.push(`boss attack ${a.id}: hit ${k} must be > 0`);
    for (const k of ['leap', 'volley', 'summon'] as const) if (a[k] !== undefined && !pos(a[k])) errs.push(`boss attack ${a.id}: ${k} must be > 0`);
    if (a.volley && !a.projectile) errs.push(`boss attack ${a.id}: a volley is thrown (projectile)`);
  }
  for (const C of d.captains.values()) {
    if (C.boss && !d.bosses.recipes.has(C.boss)) errs.push(`captain ${C.id}: unknown boss recipe ${C.boss}`);
    for (const [s, id] of Object.entries(C.pin || {})) if (d.parts.get(id)?.slot !== s) errs.push(`captain ${C.id}: pinned ${id} is not a ${s} part`);
  }
}

const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
const pos = (v: unknown) => num(v) && (v as number) > 0;
const range = (v: unknown) => Array.isArray(v) && v.length === 2 && num(v[0]) && num(v[1]) && v[0] <= v[1];
const colour = (v: unknown) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);

/** Every reference resolves, every number is a number, every pool can be drawn from. */
const TUNING_BLOCKS = ['player', 'strike', 'counter', 'stun', 'might', 'execute', 'flurry', 'ground', 'fear', 'enrage', 'captain', 'alarm', 'recruit', 'siege', 'blast', 'crowd', 'foe', 'world', 'ship'] as const;

export function validate(d: OwData, errs: string[]): void {
  // tuning: every block the sim reads is there, and every leaf is a number
  const leaves = (v: unknown, at: string): void => {
    if (Array.isArray(v)) v.forEach((x, i) => leaves(x, `${at}[${i}]`));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) leaves(x, `${at}.${k}`);
    else if (!num(v) && !(at.endsWith(".id") && typeof v === "string")) errs.push(`tuning ${at}: not a number`);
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
    if (!SLOTS.includes(p.slot as Slot) && p.slot !== 'head') errs.push(`part ${p.id}: slot ${p.slot} is not one of ${SLOTS.join(', ')}, head`);
    if (!Array.isArray(p.pieces)) errs.push(`part ${p.id}: no pieces`);
    else for (const [mesh, bone] of p.pieces) {
      if (typeof mesh !== 'string' || !mesh) errs.push(`part ${p.id}: a piece with no mesh`);
      if (!bones.has(bone)) errs.push(`part ${p.id}: bone ${bone} is not on the skeleton`);
    }
    if (p.slot === 'weapon' && !d.movesets.has(p.moveset || '')) errs.push(`part ${p.id}: weapon with unknown moveset ${p.moveset}`);
    if (p.slot !== 'weapon' && p.moveset) errs.push(`part ${p.id}: only a weapon has a moveset`);
    if (p.guard !== undefined && !(num(p.guard) && p.guard >= 0 && p.guard < 1)) errs.push(`part ${p.id}: guard must be 0..1`);
    const c = p.cloth;
    if (c !== undefined) {
      const v3 = (v: unknown) => Array.isArray(v) && v.length === 3 && v.every(num);
      if (!p.pieces?.some(x => x[0] === c.mesh)) errs.push(`part ${p.id}: cloth mesh ${c.mesh} is not one of its pieces`);
      if (!bones.has(c.bone)) errs.push(`part ${p.id}: cloth bone ${c.bone} is not on the skeleton`);
      if (!v3(c.top) || !v3(c.bottom) || !num(c.cut) || !num(c.z) || !Array.isArray(c.arc) || c.arc.length !== 2 || !c.arc.every(num) || !(c.arc[1] > c.arc[0]))
        errs.push(`part ${p.id}: cloth needs top, bottom, cut, z and an arc that runs forward`);
      if (!(Number.isInteger(c.cols) && c.cols >= 3 && Number.isInteger(c.rows) && c.rows >= 3 && c.cols * c.rows <= 160)) errs.push(`part ${p.id}: cloth is 3+ by 3+ particles, 160 at most`);
      if (!(num(c.keep) && c.keep >= 0 && c.keep <= 0.3) || !pos(c.trunk)) errs.push(`part ${p.id}: cloth keep 0..0.3 and a trunk radius`);
    }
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
  const slotsOk = (where: string, slots: Partial<Record<LookSlot, Weights>>) => {
    for (const s of Object.keys(slots) as LookSlot[]) {
      if (!SLOTS.includes(s as Slot) && s !== 'head') errs.push(`${where}: unknown slot ${s}`);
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
    for (const k of ['height', 'spacing', 'campsPerKm2', 'chestsPerKm2', 'landmarksPerKm2', 'patrolsPerKm2'] as const) if (!num(r[k]) || r[k] < 0) errs.push(`recipe ${r.id}: ${k}`);
    for (const k of ['grass', 'sand', 'rock'] as const) if (!colour(r.look?.[k])) errs.push(`recipe ${r.id}: look.${k}`);
    const SKY = ['noon', 'golden', 'dusk', 'storm', 'moon', 'ash'];
    if (r.look?.sky !== undefined && !SKY.includes(r.look.sky)) errs.push(`recipe ${r.id}: look.sky ${r.look.sky}`);
    for (const b of r.biomes || []) if (b.look?.sky !== undefined && !SKY.includes(b.look.sky)) errs.push(`recipe ${r.id}: biome ${b.id} look.sky ${b.look.sky}`);
    for (const b of r.biomes || []) {
      if (!b.id || !num(b.weight) || b.weight <= 0) errs.push(`recipe ${r.id}: biome ${b.id} weight`);
      for (const k of ['grass', 'sand', 'rock'] as const) if (b.look?.[k] !== undefined && !colour(b.look[k])) errs.push(`recipe ${r.id}: biome ${b.id} look.${k}`);
    }
    if (r.towns !== undefined && !range(r.towns)) errs.push(`recipe ${r.id}: towns`);
    if (r.townSize !== undefined && !range(r.townSize)) errs.push(`recipe ${r.id}: townSize`);
    for (const a of Object.keys(r.archetypes || {})) if (!d.archetypes.has(a)) errs.push(`recipe ${r.id}: unknown archetype ${a}`);
    if (!Object.keys(r.archetypes || {}).length) errs.push(`recipe ${r.id}: no archetypes`);
    for (const m of r.modifiers?.pool || []) if (!d.modifiers.has(m)) errs.push(`recipe ${r.id}: unknown modifier ${m}`);
  }
  d.rings.forEach((g, k) => {
    if (!pos(g.radius) || (k && g.radius <= d.rings[k - 1].radius)) errs.push(`ring ${g.id}: radius must grow outward`);
    if (!num(g.hull) || g.hull > (d.progression?.ship?.hull?.length ?? 0)) errs.push(`ring ${g.id}: hull ${g.hull} is past the ship's last hull level`);
    if (g.boss && !d.captains.has(g.boss)) errs.push(`ring ${g.id}: unknown boss ${g.boss}`);
    if (g.boss && !d.islands.some(i => i.captain === g.boss)) errs.push(`ring ${g.id}: no island has its boss ${g.boss}`);
    if (g.region && !d.regions.has(g.region)) errs.push(`ring ${g.id}: unknown region ${g.region}`);
  });
  if (!d.rings.length) errs.push('rings.json: at least one ring');
  // the music: a song for every ring and every ring's boss, each its own (finish-line row 13)
  if (d.music?.tracks) {
    for (const e of validateMusicData(d.music)) errs.push(e);
    const songs = new Map<string, string>(), own = (who: string, id: string | undefined) => {
      if (!id) return;
      if (!d.music.tracks[id]) errs.push(`${who}: song ${id} is not in music.json`);
      else if (songs.has(id)) errs.push(`${who}: song ${id} is already ${songs.get(id)}'s`);
      else songs.set(id, who);
    };
    d.rings.forEach(g => {
      if (!g.song) errs.push(`ring ${g.id}: no song`);
      if (!g.bossSong) errs.push(`ring ${g.id}: no bossSong for its boss`);
      own(`ring ${g.id}`, g.song); own(`ring ${g.id}'s boss`, g.bossSong);
    });
  } else errs.push('music.json: no tracks');
  for (const i of d.islands) {
    if (i.region && !d.regions.has(i.region)) errs.push(`island ${i.id}: unknown region ${i.region}`);
    if (!num(i.x) || !num(i.z)) errs.push(`island ${i.id}: position`);
    if (!i.placeholder) {
      if (!d.recipes.has(i.recipe || '')) errs.push(`island ${i.id}: unknown recipe ${i.recipe}`);
      if (!Number.isInteger(i.seed)) errs.push(`island ${i.id}: seed must be a whole number`);
    }
    if (i.captain && !d.captains.has(i.captain)) errs.push(`island ${i.id}: unknown captain ${i.captain}`);
    const L = i.layout;
    if (L) {
      if (!pos(L.radius) || !num(L.height) || !num(L.dock)) errs.push(`island ${i.id}: layout radius, height and dock`);
      for (const q of L.places || []) {
        if (!Array.isArray(q.at) || !num(q.at[0]) || !num(q.at[1]) || Math.hypot(q.at[0], q.at[1]) > L.radius * 0.85) errs.push(`island ${i.id}: place ${q.kind} at ${q.at} is off the land`);
        for (const a of Object.keys(q.archetypes || {})) if (!d.archetypes.has(a)) errs.push(`island ${i.id}: unknown archetype ${a}`);
      }
      for (const k of ['grass', 'sand', 'rock'] as const) if (L.look?.[k] !== undefined && !colour(L.look[k])) errs.push(`island ${i.id}: layout look.${k}`);
      if (L.look?.sky !== undefined && !['noon', 'golden', 'dusk', 'storm', 'moon', 'ash'].includes(L.look.sky)) errs.push(`island ${i.id}: layout look.sky ${L.look.sky}`);
      for (const m of L.modifiers || []) if (!d.modifiers.has(m)) errs.push(`island ${i.id}: unknown modifier ${m}`);
      if (i.captain && !L.places.some(q => q.kind === 'fort')) errs.push(`island ${i.id}: its captain needs a fort among its places`);
    }
  }
  for (let a = 0; a < d.islands.length; a++) for (let b = a + 1; b < d.islands.length; b++) {
    const A = d.islands[a], B = d.islands[b], ra = reachOf(d, A), rb = reachOf(d, B);
    if (Math.hypot(A.x - B.x, A.z - B.z) < (ra + rb) * 1.3 + 150) errs.push(`islands ${A.id} and ${B.id} overlap (move one further out)`);
  }
  for (const c of d.captains.values()) {
    if (!d.archetypes.has(c.archetype)) errs.push(`captain ${c.id}: unknown archetype ${c.archetype}`);
    if (!d.regions.has(c.region)) errs.push(`captain ${c.id}: unknown region ${c.region}`);
    if (d.powers.get(c.strength)?.kind !== 'strength') errs.push(`captain ${c.id}: ${c.strength} is not a strength`);
    if (d.powers.get(c.weakness)?.kind !== 'weakness') errs.push(`captain ${c.id}: ${c.weakness} is not a weakness`);
    for (const a of c.also || []) if (d.powers.get(a)?.kind !== 'strength') errs.push(`captain ${c.id}: ${a} is not a strength`);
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
  for (const part of ['hull', 'sails', 'crew'] as const) {
    const L = P?.ship?.[part];
    if (!Array.isArray(L)) { errs.push(`progression: ship.${part} levels`); continue; }
    L.forEach((l, i) => { if (!pos(l.cost)) errs.push(`progression: ship.${part}[${i}] cost`); effects.push([`ship.${part}[${i}]`, l.effect]); });
  }
  for (const k of ['kill', 'captain', 'chest', 'discover'] as const) if (!num(P?.salvage?.[k])) errs.push(`progression: salvage.${k}`);
  const at = (path: string) => path.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), d.tuning);
  for (const [id, eff] of effects) for (const [kind, m] of Object.entries(eff || {})) for (const [path, v] of Object.entries(m || {})) {
    if (!num(at(path))) errs.push(`progression: ${id} ${kind}s ${path}, which tuning.json does not have`);
    if (!num(v)) errs.push(`progression: ${id} ${kind} ${path}: not a number`);
  }
  if (P && !(P.drops && num(P.drops.foe) && P.rarities.some(r => r.id === P.drops.captainRarity))) errs.push('progression: drops.foe and a known drops.captainRarity');
}
