// What a blow that reaches the player takes from them: the guard's cut, the worn perks' cuts (Ash Veil, Grit, Iron
// Root), Unbroken's floor and the last chance against a boss. Rebuilt from the old game's Player.takeHit
// (src/game/player.js), the same rules in the same order, typed. The legacy keeps the early answers (Mirror Ward,
// Waiting Blade, Ember Mail), the events, the states and the knock's direction.
//
// Simulation code: no DOM, no Three, no module state. Allocates nothing: results go into a caller's object.

export interface GuardTuning { damageMul: number; knockMul: number }

export interface WornPerks {
  /** Ash Veil: 1 ready, 2 spent. */
  veil: number;
  /** Grit's skin is on. */
  iron: number;
  /** Iron Root's hold, and its value while held. */
  rooted: number;
  rootV?: { cut: number } | null;
}

export interface PerkCuts { veil?: { cut: number } | null; ironSkin?: { cut: number } | null }

export interface Taken {
  damage: number;
  knock: number;
  /** Ash Veil took this blow's edge (spent now). */
  veiled: boolean;
  /** Grit glanced it. */
  gritted: boolean;
  /** Iron Root holds the body: no knock. */
  rooted: boolean;
}

/** The blow's damage and knock after the guard (`blocked`) and the worn perks. Spends Ash Veil (`st.veil` to 2). A grab
 *  (`grab`: a seize or a pull) is never rooted against. */
export function guardCut(damage: number, knock: number, blocked: boolean, grab: boolean, st: WornPerks, P: PerkCuts, B: GuardTuning, out: Taken): Taken {
  out.veiled = out.gritted = out.rooted = false;
  if (st.veil === 1 && damage > 0 && !blocked && P.veil) { damage *= 1 - P.veil.cut; st.veil = 2; out.veiled = true; }   // once; a guard's chip doesn't spend it
  if (st.iron > 0 && P.ironSkin && damage > 0 && !blocked) { damage *= 1 - P.ironSkin.cut; out.gritted = true; }
  if (blocked) { damage *= B.damageMul; knock *= B.knockMul; }
  if (st.rooted > 0 && st.rootV && !grab) { damage *= 1 - st.rootV.cut; knock = 0; out.rooted = true; }   // less from it, and nothing moves the body
  out.damage = damage; out.knock = knock;
  return out;
}

export interface LastChanceTuning { left: number }

export interface Floored {
  damage: number;
  /** Unbroken held the body at its floor (a kneel follows). */
  saved: boolean;
  /** The last chance: a boss's killing blow leaves a sliver. */
  last: boolean;
  /** The health after the blow. */
  hp: number;
}

/** Unbroken's floor (`floor`, 0 without it) and the last chance (`lastFrom`: a boss whose killing blow may spare the body
 *  once, null when none may) on a blow of `damage`. */
export function floorBlow(damage: number, blocked: boolean, hp: number, maxHp: number, floor: number, lastFrom: boolean,
  LC: LastChanceTuning | null | undefined, out: Floored): Floored {
  const saved = floor > 0 && damage > 0 && !blocked && hp - damage < floor;
  if (floor > 0 && !saved) damage = Math.min(damage, Math.max(0, hp - floor));   // a guarded chip holds at it too, unsaid
  const last = !saved && !blocked && damage > 0 && hp - damage <= 0 && hp > 0 && !!LC && lastFrom;
  if (last) damage = Math.max(0, hp - Math.max(1, maxHp * LC!.left));
  out.damage = damage; out.saved = saved; out.last = last;
  out.hp = saved ? Math.min(hp, floor) : Math.max(0, hp - damage);
  return out;
}
