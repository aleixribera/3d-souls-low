// A foe's defence: its hyper-armour through a committed swing, its raised shield (when it is up, which blows it turns),
// and a beat-keeper's tock (a guard held only on the beat). Rebuilt from the old game's Enemy.armoured / shieldTurns /
// guarding / beatPeriod / keepBeat / beatNear (src/game/enemy.js), the same rules, typed.
//
// Simulation code: no DOM, no Three, no module state. Allocates nothing.

const WINDUP = 'windup', ACTIVE = 'active', CHASE = 'chase';

export interface Armoured {
  state: string;
  stateTime: number;
  hitIndex: number;
  attack: { open?: boolean; hits: { startup: number }[] } | null;
  /** Rallied by a crewmate: its whole swing holds through a light blow. */
  rallyLeft?: number;
}

/** Hyper-armour: past `from` of a wind-up, and through the strike, light blows don't stop it. A shout (`open`) never is;
 *  a string's later blows always are (the swing is out). */
export function armoured(e: Armoured, from: number): boolean {
  if (e.attack && e.attack.open) return false;
  if (e.state === ACTIVE) return true;
  if (e.state !== WINDUP || !e.attack) return false;
  if ((e.rallyLeft ?? 0) > 0) return true;
  if (e.hitIndex > 0) return true;
  const h = e.attack.hits[e.hitIndex];
  return !!h && e.stateTime >= h.startup * from;
}

export interface GuardDef { arc: number; breakers: string[]; lowerReach: number }
export interface BeatDef { every: number; quicken: number; guard?: number }

export interface Guarder {
  x: number; z: number; yaw: number;
  state: string;
  hp: number;
  stepIn?: boolean;
  playerDist: number;
  attackReach: { short: number };
  fed?: unknown;
  beatT?: number;
  beatOn?: boolean;
  tocks?: number;
  def: { hp: number; guard?: GuardDef; beat?: BeatDef; fireFed?: boolean; drill?: unknown };
}

/** What the guard asks of the world: the states a shield is held in, whether it fights the player, whether its rank
 *  still stands (a drilled marine's shield wall). */
export interface GuardWorld {
  guardStates: { has(s: string): boolean };
  /** Asked only of a beat-keeper with a beat guard. */
  fighting(): boolean;
  /** Asked only of a drilled foe. */
  rankHolds(): boolean;
}

/** The time between tocks: `every`, quickening to `quicken` of it as its health runs out. */
export function beatPeriod(B: BeatDef, hp: number, maxHp: number): number {
  return B.every * (B.quicken + (1 - B.quicken) * Math.min(1, Math.max(0, hp / maxHp)));
}

/** Keep time one step. `keeping`: it fights and stands (not reeling, parried or held). Returns whether it tocked. */
export function beatStep(e: Guarder, keeping: boolean, dt: number): boolean {
  if (!keeping) { e.beatT = 0; e.beatOn = false; return false; }
  e.beatT = (e.beatT || 0) + dt;
  const T = beatPeriod(e.def.beat!, e.hp, e.def.hp);
  if (e.beatT < T) return false;
  e.beatT -= T; e.beatOn = true; e.tocks = (e.tocks || 0) + 1;
  return true;
}

/** Seconds from the nearest tock, Infinity while it keeps no time (no guard until the first tock after each stop). */
export function beatNear(e: Guarder): number {
  if (!e.def.beat || !e.beatOn) return Infinity;
  const t = e.beatT || 0;
  return Math.min(t, beatPeriod(e.def.beat, e.hp, e.def.hp) - t);
}

/** Shield up: held whenever it is not attacking, reeling or down; only while its rank stands (a drill's), only near a
 *  tock (a beat's `guard`), only while fire feeds it (`fireFed`); lowered as it steps in to strike, once within a step
 *  of its shortest reach. */
export function guarding(e: Guarder, W: GuardWorld): boolean {
  const G = e.def.guard;
  if (!G || !W.guardStates.has(e.state)) return false;
  if (e.def.drill && !W.rankHolds()) return false;
  if (e.def.beat && e.def.beat.guard && !(W.fighting() && beatNear(e) <= e.def.beat.guard)) return false;
  if (e.def.fireFed && !e.fed) return false;
  return !(e.state === CHASE && e.stepIn && e.playerDist <= e.attackReach.short + G.lowerReach);
}

/** Whether its raised shield (`up`) turns a blow of `attackId` from `from`: in its arc, and not one of a soldier's
 *  breakers (a boss's shield holds those too). */
export function shieldTurns(e: Guarder, up: boolean, boss: boolean, attackId: string, from: { x: number; z: number }): boolean {
  const G = e.def.guard;
  if (!up || !G) return false;
  const a = Math.atan2(from.x - e.x, from.z - e.z) - e.yaw;
  if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) >= G.arc) return false;
  return boss || !G.breakers.includes(attackId);
}
