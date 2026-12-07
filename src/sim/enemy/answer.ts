// A foe's answers to what the player does: punishing a blow's follow-through or recovery, breaking off when mashed, and
// how it comes back after its own attack (break off through its recovery, cool down, regroup). Rebuilt from the old
// game's Enemy.punish, breakOff, regroup and the RECOVER case (src/game/enemy.js), the same rules in the same order,
// typed. The legacy keeps the events and starting the attack.
//
// Simulation code: no DOM, no Three, no module state. Allocates nothing but the punish key.

import { attackTimeline, PHASE, type TimedAttack } from '../combat/timeline.ts';

/** Whether a player's blow `a`, `t` s in, lies open: its last hit in its follow-through or recovery. */
export function blowOpen(a: TimedAttack | null, t: number): boolean {
  if (!a) return false;
  const tl = attackTimeline(a, t);
  return tl.hitIndex === a.hits.length - 1 && (tl.phase === PHASE.FOLLOW || tl.phase === PHASE.RECOVERY);
}

export interface PunishTuning { arc: number; chance: number; bossChance: number; reach: number }

export interface Puncher {
  yaw: number;
  punishFor: string | null;
  blockTime: number;
  def: { guard?: { bash?: { hold: number } } | null };
}

export interface PunishWorld<A> {
  boss: boolean;
  /** Its turn may start now (js/crowd.js). */
  mayStart(): boolean;
  /** The turns allow this attack. */
  allows(a: A): boolean;
  /** Its quickest blow reaching `dist` within its range + `reach`. */
  quickest(dist: number, reach: number): A | null;
}

/** Its punish for an open blow (`key`: the blow's id and its striker's; null when no blow lies open): once per blow, a
 *  free foe facing it (`arc`) rolls its chance and answers with its quickest blow that reaches, cooldown aside. */
export function punish<A>(e: Puncher, key: string | null, dist: number, toPlayer: number, P: PunishTuning, W: PunishWorld<A>, rand: () => number): A | null {
  if (key === null) { e.punishFor = null; return null; }
  const Bs = e.def.guard && e.def.guard.bash;   // a door that just took a blow holds behind it; its answer is the bash
  if (Bs && e.blockTime <= Bs.hold) return null;
  if (e.punishFor === key) return null;
  if (Math.abs(Math.atan2(Math.sin(toPlayer - e.yaw), Math.cos(toPlayer - e.yaw))) >= P.arc || !W.mayStart()) return null;   // still turning, or not its turn: it may yet
  e.punishFor = key;   // one roll per blow
  if (rand() >= (W.boss ? P.bossChance : P.chance)) return null;
  const pick = W.quickest(dist, P.reach);
  if (pick && !W.allows(pick)) return null;
  return pick;
}

/** Mashed (its run of blows taken past its mash), it breaks off with its quickest blow that reaches, if the turns allow;
 *  a fed `mimic` gives the string back instead. Its mash empties as it does. */
export function breakOff<A>(e: { mash: number; fed?: unknown; def: { mimic?: unknown } }, mashed: boolean, dist: number, reach: number, W: PunishWorld<A>): A | null {
  if (!mashed || (e.def.mimic && e.fed)) return null;
  const pick = W.quickest(dist, reach);
  if (!pick || !W.allows(pick)) return null;
  e.mash = 0;
  return pick;
}

/** Through its recovery, mashed past `cut` of it, it may break off (not dashed through: `recoverMul` at 1). */
export const recoverBreaks = (stateTime: number, recovery: number, recoverMul: number, cut: number): boolean =>
  recoverMul === 1 && stateTime >= recovery * cut;

/** Back in the chase after an attack or flinch, inside its hold reach and beyond its shortest: it may step in again at
 *  once (unless it kites: `kite` chance it holds off). */
export function regroup(e: { stepIn: boolean; stepInNearest: number; strikeFrom: number; attackReach: { short: number } },
  dist: number, holdReach: number, kite: number, rand: () => number): void {
  if (dist > holdReach || dist <= e.attackReach.short || rand() < kite) return;
  e.stepIn = true; e.stepInNearest = dist; e.strikeFrom = e.attackReach.short;
}
