// The shapes src/game/enemy.ts reads: a foe's def (src/game/data), its attacks and their hits, what strikes it and what it
// fights. Only the fields the foe's simulation uses; the data carries more (drawing, sounds), checked by validate.js.
import type { ES } from './states.js';
import type { StunDef, TimedAttack } from '../sim/index.ts';
import type { Box } from '../sim/enemy/attacks.ts';
import type { GuardDef, BeatDef } from '../sim/enemy/guard.ts';
import type { ResonanceDef, MendDef } from '../sim/enemy/hit.ts';
import type { Hold } from '../sim/enemy/states.ts';

export type { Box };

/** A foe's state name (ES). */
export type EnemyState = typeof ES[keyof typeof ES];

/** A level's area: a rect, a list of rects, or a polygon (helpers.js inArea). */
export type Area = number[] | number[][];

/** An attack's sound and shake cues (js/attack-anim.js). */
export type AttackMarker = { event: string; at?: 'windup' | 'active' | 'follow' | 'recovery'; hit?: number; t?: number };

/** A blow that strikes the ground: its ring, crack, dust and jolt, at `at` of the hit's active. */
export type Impact = { at?: number; ring: number; crack: number; dust: number; shake: number };

/** One hit of a foe's attack: its timing and the mechanics it opts into. */
export type FoeHit = {
  startup: number; active: number; follow?: number;
  box?: Box; impact?: Impact; damage?: number;
  leap?: { from: number; max: number; short?: number; back?: number };
  blink?: { from: number; time?: number; dist: number; back?: number };
  burrow?: { from: number; lock: number; speed: number; turn: number };
  step?: { from: number; speed: number; side: number };
  abort?: { at: number; beyond: number; into: string };
  hold?: Hold & { creep?: unknown };
  bolt?: { lock?: number };
  prism?: { at: [number, number][]; height?: number };
  prismFire?: true | { lock?: number; len?: number; keep?: boolean };
  fire?: { at: [number, number][]; r: number; time: number; dps: number };
  seam?: { len: number; from?: number; spread?: number[] };
  erupt?: true | { keep?: boolean };
  echo?: { of: number; home?: boolean };
  counter?: { from?: number; arc?: number; breakers?: string[]; answer: string };
  falter?: { hits: number };
  rally?: boolean;
  still?: boolean;
  // Carried onto the strike as they are (src/sim/enemy/attacks.ts hitStrike; js/combat.js reads them).
  pull?: unknown; hook?: unknown; seize?: unknown;
};

/** A foe's attack (src/game/data). */
export type FoeAttackDef = {
  id: string;
  range: number; minRange?: number;
  chance?: number;
  /** A reaction: the situation it answers (REACTIONS). */
  when?: string;
  anim?: string;
  hits: FoeHit[];
  recovery: number;
  box: Box;
  impact?: Impact;
  lunge: number;
  track?: number;
  tracking?: { rate?: number; commit: number };
  dash?: { from: number; speed: number };
  trample?: { reach: number; damage: number; poise: number; knock: number };
  projectile?: { speed: number };
  rollOnly?: boolean; shove?: boolean; invulnerable?: boolean;
  /** A shout: any blow in its wind-up breaks it. */
  open?: boolean;
  learns?: string; learned?: boolean; hpBelow?: number;
  cue?: { attack: string; delay: number; chance: number; near: number };
  followUps?: { attack: string; chance: number; if?: string }[];
  markers?: AttackMarker[];
  /** A pincer: how far round the player its partner must stand (rad). */
  pincer?: number;
};

export type GuardSpec = GuardDef & { damageMul: number; knockMul: number; bash?: { gap: number; after: number; hold: number } };

/** A phase of a boss (`phases`): fields over its base def, its attacks by id. */
export type EnemyPhase = Partial<Omit<EnemyDef, 'attacks' | 'phases'>> & {
  attacks?: string[];
  /** A mid-bar phase: begins once the health falls to this share. */
  at?: number;
  /** Begins once every other member of its group has fallen. */
  alone?: boolean;
};

/** A foe's def (src/game/data/enemies.js and the islands' kinds). */
export type EnemyDef = {
  id: string; name?: string;
  hp: number; poise: number;
  speed: number; turnRate: number; trackRate: number;
  radius: number; bodyRadius?: number; solidRadius?: number;
  scale: number; bulk?: number; frameTop?: number;
  // Drawn by its rig (late.Rig).
  color?: number; weapon?: string; offhand?: string; model?: string;
  visual?: Record<string, unknown>;   // the rig's look settings, an open set
  attacks: FoeAttackDef[];
  cooldown: [number, number]; firstDelay?: [number, number];
  flinchTime: number; staggerTime: number; parriedTime: number; restTime?: number;
  deathFade?: number;
  phases?: Record<string, EnemyPhase>; defaultPhases?: string[]; phaseId?: string;
  transition?: number; fill?: number; opener?: string;
  kite?: number; approach?: number; noRepeat?: number;
  lean?: number; front?: number; reel?: number;
  rooted?: boolean; onlyFinisher?: boolean; crackable?: boolean; glass?: boolean; holdGround?: boolean;
  tether?: number;
  guard?: GuardSpec;
  beat?: BeatDef;
  stun?: StunDef;
  resonance?: ResonanceDef & { delay: number; decay: number; rest?: number };
  mend?: MendDef & { rate: number; delay: number };
  lifesteal?: { flat: number; pct: number };
  refill?: { delay: number; time: number };
  rally?: { range: number; every: number; time: number; rest: number };
  flee?: { reach: number; time: number; speed: number; rest: number };
  panic?: {
    after: number; time: number; speed: number; seek: number; dps: number;
    trail: { every: number; r: number; time: number; dps: number };
    burn: { r: number; dps: number };
  };
  mimic?: { wait: number; keep: number; gap: number; strings: { from: string[]; answer: string | string[] }[] };
  backBells?: { breakers: string[]; arc: number; faster: number; bells: { attack: string; side: number; slot: unknown }[] };
  /** Its moves (js/foe-moves.js): hiding, pouncing, flanking. */
  moves?: { hide?: { near: number }; [k: string]: unknown };
  spacing?: false | { gap?: number };
};

/** A boss placement (`boss`): the phases it fights through, and a retreat instead of a death. */
export type BossSpec = {
  phases?: string[];
  retreat?: { to: [number, number, number]; out: [number, number, number]; hop: number; speed?: number; kneel: number; wait: number; fly: number; height: number };
};

/** Where and how a foe is placed (Game.spawnZone, the Arena). */
export type EnemyOpts = {
  x: number; y?: number; z: number; yaw: number;
  behavior: string; notice: number; wide?: boolean;
  drop?: [number, number] | null;
  leash?: number; homeLeash?: number;
  path?: [number, number] | null;
  zone?: string | null; key?: string | null;
  rank?: string | number | null; side?: string | number | null;
  arena?: Area | null;
  hear?: number; still?: boolean;
  rise?: { time: number; hp: number } | null;
  line?: string | null;   // its zone's breathing line (js/airline.js)
  toll?: number; hidden?: boolean;
  variant?: unknown;   // the rig's variant, passed through
  boss?: BossSpec | null;
};

/** What a foe fights: a player, a proxy of one online, or (in a riot) another foe. */
export interface Prey {
  x: number; y: number; z: number; yaw?: number;
  radius: number; bodyRadius?: number; height?: number; grounded?: boolean;
  state: string;
  id?: string | number;
  /** The blow it is in: an attack, or online its id. */
  attack?: string | (TimedAttack & { id: string }) | null;
  attackT?: number;
  alive(): boolean;
}

/** Where a blow came from: a body, or a point (a bolt's, a power's). */
export interface Striker {
  x: number; z: number; y?: number; yaw?: number;
  id?: string | number;
  radius?: number; bodyRadius?: number;
}

/** A blow landing on a foe (js/combat.js makeStrike, a trample, a power). */
export interface Incoming {
  damage: number; poise: number; knock: number;
  attackId?: string;
  riposte?: boolean; heavy?: boolean; stun?: boolean;
  charge?: number;
  power?: unknown;   // an ability's power: only whether there is one is read here
}

/** The player's attack, as the foe reads it (data/player.js moveset). */
export type PlayerAttack = TimedAttack & { id: string; feel?: string; charge?: unknown; flow?: unknown };

/** A floor fire (a hit's `fire`, a panic's trail). */
export type GroundFire = { x: number; y: number; z: number; r: number; time: number; dps: number; age: number; no: number };

/** A floating prism (a hit's `prism`). */
export type Prism = { x: number; y: number; fy: number; z: number; aimX: number; aimZ: number; locked: boolean; aimKey: number; age: number; no: number };

/** A beam or a seam: a line on the floor. */
export type FloorLine = { x0: number; z0: number; x1: number; z1: number; y: number; fy?: number; no: number };

/** Where a hit struck (`noteCut`). */
export type Cut = { x: number; y: number; z: number; yaw: number; no: number };

/** What a blow on a foe did (takeHit): `opened`, it reels open (a counter for the striker); `finisher`, the Finishing Blow
 *  is due (js/finisher.js decides it; anything truthy). */
export type HitResult = { died: boolean; blocked?: boolean; glance?: boolean; opened?: boolean; stunned?: boolean; finisher?: unknown };

/** A body the floor fires burn: a player, a bot or a foe. */
export interface FireBody {
  x: number; y: number; z: number; radius: number; grounded: boolean;
  hp: number; tint: number; fireTick?: number;
  alive(): boolean; invulnerable(): boolean; die(): void;
  loseHp?(n: number): void;
}

/** Whatever holds the foes whose fires burn (the Game, a lobby's simulation). */
export interface FireGame { enemies: { fires?: GroundFire[] | null; alive(): boolean }[] }

/** Its strength on a chapter of Story's road (roadMight, js/game-level.js). */
export type Might = { pace: number; rest?: number; chain?: number; damage: number; health: number; cap?: number; fires?: boolean; poise?: number };

/** What its drawing reads each frame (src/game/enemy-view.js). */
export type PoseContext = { t: number; dt?: number; px?: number; pz?: number; yaw?: number };
