// The shapes the old game's Player (src/game/player.ts) works with: its definition and moveset (src/game/data/player.js),
// the foes it fights, its input, its Boss Rush kit and perk clocks (src/game/abilities.ts), and the moves under way.
// Types only: nothing here runs.
import type { ComboMove, Draught, Push, Takeable, TimedAttack } from '../sim/index.ts';

// A player state's name and a state group's name: the typed table in the sim core (src/sim/player/states.ts).
export type { PlayerGroup, PlayerState } from '../sim/player/states.ts';
// The one remembered press: the typed shape of the input buffer in the sim core (src/sim/player/buffer.ts).
export type { BufferedPress } from '../sim/player/buffer.ts';

/** A body a blow is measured against: x, z and a radius. */
export interface Spot { x: number; y?: number; z: number }

/** A held direction (Game.moveInput): a push toward (x, z); `side`, a sidestep that keeps the facing. */
export interface Move extends Push { side?: boolean }

/** Where presses come from: the keyboard and pad (src/game/input.js), or a bot's hands (src/game/bot.ts). */
export interface Controls {
  consume(action: string): boolean;
  /** Pressed within the buffer, not consumed. A bot's hands may not have it. */
  peek?(action: string): boolean;
  isHeld(action: string): boolean;
}

/** One of the player's attacks (src/game/data/player.js `moveset.attacks`). */
export interface PlayerAttack extends TimedAttack, ComboMove {
  id: string;
  damage: number; poise: number; knock: number;
  /** m/s of the step in. */
  lunge: number;
  feel?: string;
  /** The light string: steers through every phase and flows out into the run. */
  flow?: boolean;
  /** The attack a press during this one chains into, by action. */
  next?: Record<string, string>;
  box: { w: number; h: number; d: number; fwd: number; y: number };
  /** A heavy's hold: stops at `at` of the wind-up for up to `hold` s while `action` stays down. */
  charge?: { action: string; at: number; hold: number; mul: number; hitstopMul: number; postureMul?: number };
  /** A jump attack's landing. */
  air?: { impactTime: number; hitRecoveryMul: number; hop: number; fx: unknown };
  /** The light counter's step through or past the foe. */
  flashStep?: { past: number; side?: number; min: number; max: number; range: number; cone: number; brake: number; exit: number };
}

/** Input action to attack id. */
export type ActionMap = Record<string, string>;

export interface Moveset {
  ground: ActionMap;
  air: ActionMap;
  dash: ActionMap;
  counter: ActionMap;
  attacks: Record<string, PlayerAttack>;
}

/** A player definition (src/game/data/player.js PLAYER_DEF). */
export interface PlayerDef {
  name?: string;
  radius: number;
  /** Drawing only (late.Rig): the scale sets the body's height. */
  look: { scale: number };
  stats: { maxHp: number };
  inventory: readonly { item: string; count: number; max: number }[];
  moveset: Moveset;
}

/** An item used from the inventory (src/game/data/player.js ITEMS; none since pass 409). */
export interface Item extends Draught {
  action: string;
  useTime: number;
  refillOnRest?: boolean;
}

export type Inventory = Record<string, { count: number; max: number }>;

/** A foe as the player sees it (src/game/enemy.ts Enemy; a lobby's shared foe on a client). */
export interface PlayerFoe extends Takeable {
  y: number;
  yaw: number;
  bodyRadius?: number;
  isBoss(): boolean;
  in(group: string): boolean;
  /** A foe whose figure is thrown back (a reel) stands this much further off. */
  reelOut?(): number;
  takeHit(strike: unknown, from: unknown): unknown;
  /** A scene's figure, an offstage body, a still fight's foe: none of them stop the run. */
  figure?: unknown; offstage?: boolean; still?: boolean;
  /** Stuns taken, and the stun the first landed blow already healed on. */
  stuns?: number; stunHealed?: number;
  /** The attack under way (a grip is held by it). */
  attack?: { id: string } | null;
  damageMul?: number;
}

// ---- The Boss Rush kit (src/game/abilities.ts abilityKit) ----------------------------------------------------------

/** A number key's ability: its id, what it does (`then`), whether it is a power (settled where the enemies are), its
 *  level's numbers. */
export interface PressSlot {
  id: string;
  then: string;
  power: boolean;
  v: { charge: number; strikes?: number; time?: number };
}

/** The perks a kit holds that the player itself reads, by `when/then`, with their level's numbers. */
export interface KitPerks {
  'low/freeDash'?: { below: number };
  'fightStart/freeDash'?: { time: number };
  'unhurt/empower'?: { after: number };
  'hurt/ironSkin'?: { time: number; cut: number };
  'low/veil'?: { below: number; cut: number };
  'block/charge'?: { window: number };
  'ready/overcharge'?: object;
  'finisher/unshaken'?: object;
}

export interface Kit {
  ids: readonly string[];
  /** ABILITY_MODS fractions, every key present (0 unheld). */
  mods: Readonly<Record<string, number>>;
  perks: KitPerks;
  powers: readonly { id: string; when: string; then: string; v: { below: number } }[];
  whens: Set<string>;
  pressed: Readonly<Record<string, PressSlot>>;
}

/** A Story ability (src/game/data/abilities.js STORY_ABILITIES): its mods added to the kit's. */
export interface StoryAbility { id: string; mods: { readonly [k: string]: number | undefined } }

/** A body's perk clocks (src/game/abilities.ts abilityPerkState): s left, counts and states, and each key's charge. */
export interface PerkState {
  calm: number; vengeance: number; bastion: number; streak: number; moon: number; moonV: unknown; mercy: number; stance: number;
  charge: Record<string, number>;
  bank: number; ring: number; veil: number; iron: number; hunt: number; glint: number; burn: number; burnV: unknown; step: number;
  unshaken: number; mark: unknown; markT: number; rooted: number; rootV: { cut: number } | null; undying: number; vanish: number;
  plates: number; mail: number; ward: number; wait: number; ink: number; oath: number;
}

// ---- Moves under way --------------------------------------------------------------------------------------------------

/** Hourglass's ring of places. */
export interface TrailPlace { x: number; y: number; z: number; yaw: number; hp: number; safe: boolean }
export interface Trail { list: TrailPlace[]; i: number; n: number; acc: number }

/** Hourglass's glide back: `k` places, over `time` s, from (x0, y0, z0), to the health `hp`. */
export interface Rewind { k: number; t: number; time: number; x0: number; y0: number; z0: number; hp: number }

/** Counterstep's arc round `foe`. */
export interface Blink { cx: number; cz: number; a0: number; turn: number; r0: number; r1: number; y: number; t: number; time: number; foe: PlayerFoe }

/** Phoenix Dive's flight through `foe`. */
export interface Dive { foe: PlayerFoe; cx: number; cz: number; a0: number; r: number; n: number; x0: number; z0: number; y0: number; t: number; lx: number; lz: number }

/** What a push runs into (Player.climbProbe). */
export interface ClimbSpot { kind: 'vault' | 'climb'; x: number; y: number; z: number; top: number }
/** A vault or a climb under way. */
export interface Climb extends ClimbSpot { x0: number; y0: number; z0: number; t: number; sp: number; lx: number; lz: number; time: number }

/** The zip into `e`. */
export interface Zip { e: PlayerFoe; t: number; arrived: boolean; from: number }

/** A boss's grip (a hit's `seize`). */
export interface Seize { time: number; escape: number; dps: number; lift: number; at: readonly [number, number, number] | number[]; throw: number }
export interface Held { by: PlayerFoe; S: Seize; attackId: string | undefined; left: number; from: [number, number, number] }

/** A blow as it reaches the player (Player.takeHit): a strike (src/sim/combat/strike.ts) and what its hit adds. */
export interface Incoming {
  damage: number; knock: number;
  shove?: boolean; rollOnly?: boolean; heavy?: boolean; destined?: boolean;
  /** A grip: its numbers, who holds and with which attack. */
  seize?: Seize | null; seizeBy?: PlayerFoe | null; seizeAttack?: string;
  /** A hook's drag in to this many m from the striker. */
  pull?: number;
  /** A harpoon line, and who threw it. */
  hook?: { time: number; speed: number; stop: number } | null; hookBy?: PlayerFoe | null;
}

/** Who struck (an enemy's blow, a bolt, an area), for the Guards that answer the one who struck. */
export interface StruckBy { enemy?: PlayerFoe | null; shot?: unknown; area?: unknown }

/** A harpoon line. */
export interface Hooked { by: PlayerFoe; left: number; speed: number; stop: number }
