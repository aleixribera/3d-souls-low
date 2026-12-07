// The shapes abilities.ts works with: an ability's data, the kit a body holds, its perk clocks, the bodies the perks and
// powers act on, and the powers' own running state. Each body interface holds only the fields abilities.ts uses; the
// classes behind them (Player, Enemy) carry far more.
import type { CONFIG } from './config.js';

/** Who holds a power: a person's or a bot's id on the server, 'self' for the page's own player. */
export type Holder = string | number;
/** A number key (ABILITY_KEYS). */
export type AbilityKey = 'strike' | 'guard' | 'summon' | 'ultimate';
/** One level's numbers of an ability, by name (`damage`, `time`, `charge`...: ABILITY_PERKS / ABILITY_POWERS list them). */
export type Level = Readonly<Record<string, number>>;
/** An ability as src/game/data/abilities.js gives it (the fields abilities.ts reads). */
export interface AbilityDef {
  id: string; rarity: string; key?: AbilityKey; mods?: boolean;
  perk?: { when: string; then: string };
  power?: { when: string; then: string; once?: boolean; action?: string };
  levels: readonly Level[];
}
/** A number key's ability in a kit: `power` true when it is settled where the enemies are. */
export interface PressedSlot { readonly id: string; readonly then: string; readonly power: boolean; readonly v: Level }
/** A legendary's (or a power common's) power in a kit. */
export interface Power {
  readonly id: string; readonly when: string; readonly then: string; readonly once: boolean;
  readonly action: string | null; readonly key: AbilityKey | null; readonly v: Level;
}
/** A body's abilities (abilityKit). */
export interface Kit {
  readonly ids: readonly string[];
  readonly mods: Readonly<Record<string, number>>;
  readonly perks: Readonly<Record<string, Level>>;
  readonly powers: readonly Power[];
  readonly whens: Set<string>;
  readonly pressed: Readonly<Record<string, PressedSlot>>;
}

/** An enemy, as the perks and powers touch it. */
export interface AbilityFoe {
  x: number; y: number; z: number; yaw: number; radius: number; hp: number; state: string;
  netExec?: unknown; frozen: number; pinned: number; holdRest: number; kneel: number; kneelFor: number; cracks: number;
  hitbox: { lines?: unknown; overlaps(b: Decoy): boolean } | null;
  owlMark?: OwlMark | null; sealed: number; sealBy?: { power: string; holder: Holder; v: Level };
  def: FoeDef; baseDef: FoeDef; damageMul: number; phaseIds: string[] | null; phase: number;
  alive(): boolean; invulnerable(): boolean; isBoss(): boolean; in(group: string): boolean; lastPhase(): boolean;
  takeHit(strike: Strike, from: { x: number; y: number; z: number }): unknown;
}
/** A foe's definition, as the heaviest-blow check and the Bell read it (a phase's attacks are read the same way). */
export interface FoeDef {
  hp: number;
  attacks?: readonly { damage?: number; hits?: readonly { damage?: number }[] }[];
  phases?: Record<string, { at?: number } | undefined>;
}
/** A Night Owl's mark on an enemy. */
export interface OwlMark { mul: number; holder: Holder; power: string; v: Level; t: number }
/** A blow, as abilities.ts raises or deals it (the strike a body's attack lands with). */
export interface Strike {
  attackId: string; damage: number; riposte: boolean; charge: number;
  air?: boolean; rollOnly?: boolean; shove?: boolean; poise?: number; knock?: number; destined?: boolean; hitstop?: number;
  stun?: unknown;
  /** A power's blow (never a weapon's). */
  power?: boolean;
  // What abilityStrike and abilityOwlStrike add: the rares that raised it, the mark time it spent, the owl mark it bursts.
  empowered?: boolean; glint?: boolean; venge?: boolean; calm?: boolean; cracked?: boolean; marked?: number | false; owl?: OwlMark;
}
/** One of the player's attacks (PLAYER_DEF.moveset.attacks), as the abilities read it. */
export interface PlayerAttack { id: string; next?: { heavy?: string }; combo?: { finisher?: unknown }; charge?: unknown; feel?: string }
/** A Moon Dome (abilityDomes). */
export interface Dome { holder: Holder; x: number; y: number; z: number; radius: number; left: number; time: number }
/** A Still Water pool (abilityPools): `rate`, the share of the bar a s its holder heals in it. */
export interface Pool { holder: Holder; x: number; y: number; z: number; radius: number; rate: number; left: number; time: number }
/** What a summon's or a husk's enemy fights instead of a player: never hurt. */
export interface Decoy {
  decoy: true; holder: Holder; x: number; y: number; z: number; radius: number; height: number; grounded?: boolean;
  state: null; alive(): boolean; isAttacking(): boolean;
}

/** A body's perk clocks (abilityPerkState). */
export interface PerkState {
  calm: number; vengeance: number; bastion: number; streak: number; moon: number; moonV: Level | null; mercy: number; stance: number;
  charge: Record<string, number>; bank: number; ring: number; veil: number; iron: number; hunt: number; glint: number;
  burn: number; burnV: Level | null; step: number; unshaken: number; mark: AbilityFoe | null; markT: number;
  rooted: number; rootV: Level | null; undying: number; vanish: number; plates: number; mail: number; ward: number;
  wait: number; ink: number; oath: number; oathN?: number;
}
/** A body a perk or a press acts on: the page's player, a bot, or the server's body of a person. */
export interface AbilityBody {
  x: number; y: number; z: number; yaw: number; hp: number; maxHp: number; state: string; dashes: number;
  vx: number; vz: number; root: number; rootKind: string; rootT: number;
  kit: Kit; perk: PerkState;
  alive(): boolean; hpCap(): number;
  setState?(state: string): void; startRewind?(time: number): unknown;
  onAbility?(when: string, ctx: PowerCtx): void;
}
/** A holder's body as the powers see it: the server's bodies of its persons carry less than a Player. */
export interface PowerBody {
  x: number; y: number; z: number; yaw?: number; hp: number; maxHp: number; perk?: PerkState | null;
  alive?(): boolean; hpCap?(): number;
}
/** What a trigger tells the powers (abilityPowers.trigger). */
export interface PowerCtx {
  enemy?: AbilityFoe | null; strike?: Strike; key?: string; action?: string; over?: number; yaw?: number;
  x?: number; y?: number; z?: number; from?: { x: number; z: number }; to?: { x: number; z: number };
  flight?: number; idle?: boolean; damage?: number;
}

type Summons = typeof CONFIG.abilities.summons;
/** A summon kind's numbers (CONFIG.abilities.summons.<kind>): the four every kind has, and the ones some have. */
export type SummonSpec = Pick<Summons['twin'], 'gap' | 'flank' | 'speed' | 'height'> &
  Partial<Summons['twin'] & Summons['hound'] & Summons['lancer'] & Summons['lantern'] & Summons['crows'] & Summons['hawk'] &
    Summons['owl'] & Summons['serpent'] & Summons['puppet'] & Summons['shadeClone'] & Summons['seven']>;
/** CONFIG.abilities.summons, its kinds also read by name (a summon's `kind`, a power's `then`). */
export type SummonTable = Summons & Readonly<Record<string, SummonSpec>>;
/** Where a summon (or one of a host's clones) stands and turns. */
export interface SummonPlace { kind: string; x: number; z: number; yaw: number; flank?: number; spread?: number; age?: number }
/** A shot of a summon in flight: its enemy, s until it lands, its number. */
export interface SummonShot { e: AbilityFoe; t: number; n: number }
/** A Shade Host: a summon of kind `shadeClone` with its clones. */
export type ShadeHost = Summon & { clones: ShadeClone[] };
/** One clone of a Shade Host. */
export interface ShadeClone extends SummonPlace { slot: number; until: number }
/** A summon out for its holder (abilityPowers' `summons`). */
export interface Summon extends SummonPlace {
  pw: Power; body: PowerBody | null; until: number; n: number; y: number; enemy: AbilityFoe | null;
  wait: number; bite: number; drew: boolean; parried: boolean; lure: AbilityFoe | null; lureUntil: number;
  decoy: Decoy | null; age: number; shots: SummonShot[]; spread: number; mark?: boolean; clones?: ShadeClone[];
}
/** An Ash Husk. */
export interface Husk {
  pw: Power; holder: Holder; x: number; y: number; z: number; yaw: number; until: number; lure: AbilityFoe | null;
  drawing: boolean; began: boolean; decoy: Decoy;
}

/** A held strike's holder as it pressed (a flurry, a stance): its place and health then. */
export interface Hold { x: number; y?: number; z: number; hp: number; yaw?: number }
type RunFlag = 'wave' | 'sever' | 'giant' | 'legion' | 'scarf' | 'sky' | 'star' | 'bell' | 'quake' | 'storm' | 'dive' | 'chase' | 'pin' | 'cage' | 'refill';
/** A running power's kind, told by which flag it carries (none: a plain strike, an echo). */
type Flagged<F extends RunFlag> = { [K in Exclude<RunFlag, F>]?: undefined } & { [K in F]: true };
type Unflagged = { [K in RunFlag]?: undefined };
interface RunBase {
  pw: Power; holder: Holder; body?: PowerBody | null; kit?: Kit | null; enemy: AbilityFoe | null;
  left: number; next: number; n: number;
  every?: number; damage?: number; twin?: Summon; clone?: number; hold?: Hold; reach?: number; times?: number; crown?: number;
  x?: number; y?: number; z?: number; ux?: number; uz?: number;
}
interface At { x: number; y: number; z: number }
interface Aimed extends At { ux: number; uz: number }
/** A power still striking (abilityPowers' `running`). */
export type Running = (RunBase & Unflagged) | (RunBase & Flagged<'chase'>) | (RunBase & Flagged<'pin'>) | (RunBase & Flagged<'cage'>) | (RunBase & Flagged<'dive'>) |
  (RunBase & Flagged<'bell'>) | (RunBase & Flagged<'star'>) |
  (RunBase & Flagged<'quake'> & At) | (RunBase & Flagged<'wave'> & Aimed) | (RunBase & Flagged<'sever'> & Aimed) |
  (RunBase & Flagged<'giant'> & Aimed) | (RunBase & Flagged<'legion'> & Aimed) | (RunBase & Flagged<'scarf'> & Aimed) |
  (RunBase & Flagged<'sky'> & At & { enemy: AbilityFoe }) | (RunBase & Flagged<'storm'> & At & { enemy: AbilityFoe }) |
  (RunBase & Flagged<'refill'>);

/** Frost Spike's line running out. */
export interface AheadSpikes {
  pw: Power; holder: Holder; x: number; y: number; z: number; ux: number; uz: number; reach: number; width: number;
  speed: number; front: number; damage: number; hit: Set<AbilityFoe>; passes?: undefined; stance?: undefined;
}
/** A marked spot about to erupt (Stone Fist, Rising Fang). */
export interface AheadSpot {
  pw: Power; holder: Holder; x: number; y: number; z: number; radius: number; next: number; damage: number;
  passes?: undefined; stance?: undefined; speed?: undefined;
}
/** Spinning Blade in flight: `hit`, the enemies each pass has wounded. */
export interface AheadBlade {
  pw: Power; holder: Holder; x: number; y: number; z: number; ux: number; uz: number; len: number; t: number; time: number;
  width: number; passes: number; damage: number; hit: Set<AbilityFoe>[]; stance?: undefined; speed?: undefined;
}
/** Quick Draw's stance, then its marked line. */
export interface AheadStance {
  pw: Power; holder: Holder; body: PowerBody | null; kit: Kit | null; enemy: AbilityFoe | null; key: string;
  hold: Hold & { y: number; yaw: number }; stance: number; damage: number; reach: number; beat: number; marked: AbilityFoe[] | null;
  passes?: undefined; speed?: undefined;
}
/** A Batch 6 or 7 strike still on its way (abilityPowers' `ahead`). */
export type Ahead = AheadSpikes | AheadSpot | AheadBlade | AheadStance;
