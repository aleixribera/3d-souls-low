// Healing with no magic, as in Shadow of War: health a blow took shows grey for a while and landing blows win it back
// (rally); a counter on a boss drains him; a quiet spell heals slowly (regeneration). Rebuilt from the old game's
// Player.rallyStep / rallyLanded / regenStep (src/game/player.js), the same rules, typed.
//
// Simulation code: no DOM, no Three, nothing allocated (the steps run every frame).

export interface Healthy {
  hp: number;
  maxHp: number;
  alive(): boolean;
  /** The most health can be now (below maxHp while something caps it). */
  hpCap(): number;
}

/** The grey part of the bar and its clock, as the old game's Player keeps them. */
export interface Rallying extends Healthy {
  /** Health a blow took that landing blows can still win back. */
  rally: number;
  /** Seconds the grey holds before it drains. */
  rallyHold: number;
  /** Health as last seen, so every loss turns grey whatever took it. */
  rallyHp: number;
}

export interface RallyTuning {
  hold: number;
  /** Share of maxHp the grey drains a second once its hold is over. */
  drain: number;
  /** Share of maxHp a landed light, heavy or counter wins back. */
  light: number; heavy: number; counter: number;
  /** Share of maxHp a counter landed on a boss heals past the grey. */
  bossCounter: number;
  /** Share of maxHp the first blow on a boss reeling from a stun heals. */
  opening: number;
}

/** What a landed blow was, for the rally. */
export interface Landed { riposte: boolean; heavy: boolean; charge: number }

/** One step: a loss turns grey and holds it; once the hold is over the grey drains. */
export function rallyStep(b: Rallying, R: RallyTuning, dt: number): void {
  if (!b.alive()) { b.rally = 0; b.rallyHp = b.hp; return; }
  const lost = b.rallyHp - b.hp;
  if (lost > 1e-9) { b.rally += lost; b.rallyHold = R.hold; }
  else if (b.rallyHold > 0) b.rallyHold -= dt;
  else if (b.rally > 0) b.rally = Math.max(0, b.rally - b.maxHp * R.drain * dt);
  b.rally = Math.max(0, Math.min(b.rally, b.hpCap() - b.hp));
  b.rallyHp = b.hp;
}

/** A blow this body landed (not blocked): it wins back part of the grey (a counter and a heavy more; `bonus` a kit's
 *  extra share), and the grey holds again while blows keep landing. `boss`: it landed on a boss, so a counter drains him.
 *  `opening`: the first blow on a boss reeling from a stun, which heals a chunk. Returns the health won. */
export function rallyLanded(b: Rallying, R: RallyTuning, blow: Landed, bonus = 0, boss = false, opening = false): number {
  if (!b.alive()) return 0;
  const was = b.hp, cap = b.hpCap();
  const share = (blow.riposte ? R.counter : blow.heavy || blow.charge > 0 ? R.heavy : R.light) * (1 + bonus);
  const back = Math.min(b.rally, b.maxHp * share);
  if (back > 0) { b.hp = Math.min(cap, b.hp + back); b.rally -= back; }
  if (b.rally > 0) b.rallyHold = R.hold;
  if (blow.riposte && boss && R.bossCounter > 0) b.hp = Math.min(cap, b.hp + b.maxHp * R.bossCounter);
  if (opening) b.hp = Math.min(cap, b.hp + b.maxHp * R.opening);
  b.rallyHp += b.hp - was;   // only what was won back: a loss not yet seen this step still turns grey
  return b.hp - was;
}

/** Whether a body at `hp` is down: the last blow (or any loss) that brought it to 0 or below. */
export const isDown = (hp: number): boolean => hp <= 0;

export interface Downed {
  /** The health after the blow. */
  hp: number;
  dead: boolean;
}

/** A blow of `damage` on a body at `hp`: the health after it and whether the blow was the last one. `floor`: the most
 *  the bar holds when empty (1 for a body the Finishing Blow alone may end, else 0) — a held bar never drops below it. */
export function blowDown(hp: number, damage: number, floor: number, out: Downed): Downed {
  out.hp = Math.max(floor > 0 ? Math.min(hp, floor) : 0, hp - damage);
  out.dead = out.hp <= 0;
  return out;
}

/** Regeneration's clock, as the old game's Player keeps it. */
export interface Regenerating extends Healthy {
  /** Health as last seen, so any loss resets the calm. */
  regenHp: number;
  /** Seconds with no attack and no damage. */
  regenCalm: number;
}

export interface RegenTuning {
  /** Seconds of calm before it starts. */
  delay: number;
  /** Share of maxHp a second. */
  rate: number;
}

/** One step: after `delay` s with no attack (`attacking`) and no damage, health comes back slowly, up to the cap. */
export function regenStep(b: Regenerating, R: RegenTuning, attacking: boolean, dt: number): void {
  const hurt = b.hp < b.regenHp - 1e-9;
  if (!b.alive() || hurt || attacking) b.regenCalm = 0;
  else b.regenCalm += dt;
  if (b.alive() && b.regenCalm >= R.delay && b.hp < b.hpCap()) b.hp = Math.min(b.hpCap(), b.hp + b.maxHp * R.rate * dt);
  b.regenHp = b.hp;
}
