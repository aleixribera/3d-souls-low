// The shapes bot.ts works with: the bodies a bot's brain reads (a foe, itself, its allies), the foe moves it reads,
// and the plans it makes. Each interface holds only the fields bot.ts uses; the classes behind them (Enemy, Player)
// carry far more.
import type { BlowBox } from '../sim/combat/hitbox.ts';
import type { BOT_MOODS } from './data/bots.js';

/** A flat direction, `has` false when there is none (a bot's walk). */
export interface Dir { x: number; z: number; has: boolean }
/** A flat point or direction on the floor. */
export interface Flat { x: number; z: number }

/** One hit of a foe's move (src/game/data: an attack's `hits`). */
export interface FoeHit {
  startup: number; active: number; follow?: number; box?: BlowBox;
  // Blows that land away from the caster: read by presence only.
  blink?: unknown; burrow?: unknown; bolt?: unknown; erupt?: unknown; prismFire?: unknown;
  step?: { speed: number; from: number; side?: number };
  leap?: { max: number; from: number; back?: number };
  hold?: { time: readonly number[]; at: number };
  still?: boolean;
}
/** A foe's move, as its data gives it. */
export interface FoeMove {
  id: string; hits: FoeHit[]; box: BlowBox; recovery: number; range: number; minRange?: number;
  /** A reaction (REACTIONS): answers a situation, not a distance. */
  when?: string;
  projectile?: { speed: number }; dash?: { speed: number; from: number }; lunge?: number;
  tracking?: { rate?: number; commit: number }; track?: number; breath?: unknown; sphere?: unknown;
  followUps?: { attack: string; chance: number }[];
}
/** A foe's definition (its current phase's in `def`, the whole one in `baseDef`). A phase names moves by id. */
export interface FoeDef {
  attacks?: (FoeMove | string)[]; cooldown?: number[]; speed?: number; trackRate?: number; glass?: unknown;
  parriedTime: number; staggerTime: number; flinchTime: number; hp: number;
}
/** A seam or prism lance on the floor. */
export interface FloorLine { x0: number; z0: number; x1: number; z1: number }
/** A burning fire on the floor. */
export interface Fire { x: number; y: number; z: number; r: number; time: number; age: number }

/** An enemy, as a bot reads it. */
export interface BotFoe {
  x: number; y: number; z: number; yaw: number; vx?: number; vz?: number; radius: number; bodyRadius?: number; hp: number;
  state: string; stateTime: number; hitIndex: number; attack: FoeMove | null; attackNo: number;
  def: FoeDef; baseDef: { attacks: FoeMove[] };
  holdLeft: number | null; hitbox: { lines?: FloorLine[] } | null; pace: number; rest: number; cooldown: number;
  // The server's word: who the foe is after, and which attack it is on (a bot's own id, a person's, or none yet).
  netTarget?: string | number | null; netAttack?: string | number;
  leaping: boolean; leapHit: number | null;
  bolt: { locked: boolean; key: number; yaw: number; x: number; z: number } | null;
  prisms?: { locked: boolean }[]; seams?: FloorLine[]; fires?: Fire[];
  alive(): boolean; invulnerable(): boolean; in(group: string): boolean;
  tellRate?(): number; isTracking?(): boolean; prismLines?(): FloorLine[];
}
/** The player's own move (PLAYER_DEF.moveset.attacks). */
export interface PlayerMove {
  id: string; hits: { startup: number; active: number; follow?: number }[]; recovery: number; hitstop?: number;
  next?: { light?: string; heavy?: string }; charge?: { at: number; hold: number }; flashStep?: { range: number }; cost?: number;
}
/** A pressed key's slot in a body's kit, as a bot reads it. */
export interface BotSlot { then: string; v: { charge: number } }
/** A bot's own body (a Player) and every ally beside it, person or bot. */
export interface BotBody {
  x: number; y: number; z: number; vx: number; vy: number; vz: number; radius: number; height: number;
  hp: number; maxHp: number; id?: string | number; botId?: string | number; state: string; grounded: boolean;
  riposte: number; buffer: unknown; charge: number; attack: PlayerMove | null; attackT: number; dashes: number;
  def: { moveset: { ground: { light: string }; counter: Record<string, string>; dash: Record<string, string> } };
  kit?: { pressed: Record<string, BotSlot | undefined> }; perk: { charge: Record<string, number> };
  alive(): boolean; isFree(): boolean; canRoll(): boolean; cancellable(): boolean; in(group: string): boolean; isAttacking(): boolean;
}
/** A bolt in flight. */
export interface Bolt { x: number; z: number; vx: number; vz: number; size: number; passed?: Set<unknown> }

/** A foe's next blow on a body: its move and hit, the s until it opens (`eta`) and until the last close blow ends. */
export interface Blow { attack: FoeMove; hit: FoeHit; index: number; eta: number; end: number; active: number }
/** What a bot decided about one blow. */
export interface BlowPlan {
  key: string; at: number; plan: string; done: boolean; walk: Flat | null; risky: boolean; slip: boolean; lead: number;
}
/** A bot's order for one step: where to walk, what to face, and whether to stand still for its defence. */
export interface BotOrder { mv: Dir; lock: BotFoe | null; hold?: boolean }

/** A bot's personality (BOT_PROFILES, src/game/data/bots.js). Ranges are [low, high]. */
export interface BotProfile {
  id: string; name: string; aggression: number; parry: number; heavy: number; jump: number; side: number; patience: number;
  burst: readonly number[]; reset: readonly number[]; think: readonly number[];
  evade: number; jumpDodge: number; greed: number; forward: number;
  patterns: Record<string, number>; moods: Record<string, number>; dodges: Record<string, number>;
}
/** This fight's profile: the base scaled by its mood. */
export interface FightProfile extends BotProfile { healBelow?: number }
export type MoodId = keyof typeof BOT_MOODS;
/** A temperament (BOT_MOODS). `gap` null: it waits out every string. */
export interface Mood {
  gap: number | null; spacing: readonly number[]; goIn: readonly number[];
  patience: number; greed: number; reset: number; heal: number; slip: number;
}
/** A REACTIONS entry (enemy.ts): whether a reaction's situation holds. */
export type Reaction = (e: BotFoe, p: BotBody, rel: number, a?: FoeMove) => boolean;
/** The level's floor and bounds, as a bot's path checks read them. */
export interface BotWorld {
  solids: unknown; minX: number; maxX: number; halfZ: number;
  floorY(x: number, z: number, y: number): number;
}
