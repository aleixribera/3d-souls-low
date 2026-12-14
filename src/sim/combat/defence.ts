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

/** How big a flinch looks for a blow of `damage` (`ref`: the damage that fills it, CONFIG.fx.flinchRef): half size at
 *  nothing, never past 1.6. */
export function flinchSize(damage: number, ref: number): number {
  return Math.max(0.5, Math.min(1.6, damage / ref));
}

export interface LookTuning { counter: number; flow: number; clang: number }

/** How a blow lands on the eye: the body's rock (`k`) and flash (`tint`). A blow that rings off steel (`ring`: the
 *  turn of a counter, a guard's clang) leaves no warm flash and rocks little; a counter rocks a shown body harder; a
 *  combo's plain blow through a flow attack flashes less. */
export interface Look { k: number; tint: number }

export function blowLook(ring: boolean, counter: boolean, flow: boolean, F: LookTuning, out: Look): Look {
  out.k = ring ? F.clang : counter ? F.counter : 1;
  out.tint = ring ? 0 : flow ? F.flow : 1;
  return out;
}

export interface Knock { x: number; z: number; pulled: boolean }

/** The vector a blow of `knock` moves a body `dx, dz` from its attacker: away from the strike, unless `pull` drags it
 *  in to that many metres from him (`pulled`: the body is set to it, the knock gliding `knock / friction` m). */
export function knockBlow(dx: number, dz: number, knock: number, pull: number, friction: number, out: Knock): Knock {
  const d = Math.hypot(dx, dz) || 1;
  if (pull > 0) { const k = Math.max(0, d - pull) * friction; out.x = -dx / d * k; out.z = -dz / d * k; out.pulled = true; }
  else { out.x = dx / d * knock; out.z = dz / d * knock; out.pulled = false; }
  return out;
}

export interface StaggerTuning { staggerTime: number; hurtTime: number }

/** What a blow leaves of the body it lands on: `clear` the action it broke (its hitbox goes), `stop` the action ends
 *  at all (a HURT or STAGGER follows, for `time`), `stagger` a heavy one's (a HURT only flinches where it stands). A
 *  heavy blow stops any body; a light one only an uncommitted body, or one mid-drink. */
export interface StaggerCut {
  clear: boolean;
  stop: boolean;
  stagger: boolean;
  time: number;
}

export function staggerBlow(heavy: boolean, committed: boolean, drinking: boolean, T: StaggerTuning, out: StaggerCut): StaggerCut {
  out.clear = out.stop = out.stagger = false; out.time = 0;
  if (heavy || !committed) { out.clear = true; out.stop = true; out.stagger = heavy; out.time = heavy ? T.staggerTime : T.hurtTime; }
  else if (drinking) { out.stop = true; out.time = T.hurtTime; }
  return out;
}

/** How long a body reels from a blow that flinches it (`time`: its own flinch time) and how far it is driven back
 *  out of reach (`push`: a heavy-tier blow only, a rooted body never). */
export interface Reel { time: number; push: number }

export function reelCut(big: boolean, time: number, R: { heavyFlinch: number; heavyPush: number }, out: Reel): Reel {
  out.time = time * (big ? R.heavyFlinch : 1);
  out.push = big ? R.heavyPush : 0;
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
