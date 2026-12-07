// The crowd, as in Shadow of War's fights: every foe may attack, and the crowd keeps a fight readable and surrounding.
// Rebuilt from the old game's `crowd` object (src/game/crowd.js) as a typed instance, one per simulation, with the same
// rules:
//   - while others are mid-attack, a foe's cooldown runs slower and its chance rolls shrink (`busyCooldown`, `busyMul`);
//   - no foe starts an attack within `gap` s of another one starting;
//   - foes that take `turns` (Boss Rush's pairs) start nothing while another of them winds up or strikes;
//   - the foes fighting the player get places spread evenly all round the player, in the order they already stand;
//   - attack turns (a Story level, or a level with `turns`): a foe needs the turn to start an attack. Only so many of a
//     player's group are engaged (its strongest first; the rest wait further out and step in as one falls). The turn goes
//     to one engaged foe at a time, one the player can see, next to the one who struck last, a beat after the last blow
//     ended; archers shoot on their own turn, one shot at a time. Bosses never wait, and while one is on its attack the
//     others do. A foe with `turns: false` breaks the rule.
// Runs once per step, before the foes update (per player's group in co-op and the lobby).
//
// Simulation code: no DOM, no Three. The level's rules, the AI tuning and what a player can see come from the host.

export const WINDUP = 'windup';
export const ACTIVE = 'active';
export const CHASE = 'chase';
export const RECOVER = 'recover';

export interface TurnRules {
  /** Foes engaged at once. */
  fighters: number;
  /** Turns at once per player. */
  at: number;
  /** Seconds after the last blow ended before the next turn. */
  gap: number;
  /** Seconds between an archer's shots. */
  archerGap: number;
}

export interface CrowdTuning {
  /** Seconds between two foes starting attacks. */
  gap: number;
  busyMul: number;
  busyCooldown: number;
}

export interface CrowdFoe {
  x: number; z: number;
  state: string;
  alive(): boolean;
  isBoss(): boolean;
  /** In a group of states (the old game's ENEMY_GROUPS: 'attacking', 'fighting'). */
  in(group: string): boolean;
  def: { hp: number; turns?: boolean; crowd?: { busyMul?: number; busyCooldown?: number; groupCooldown?: number } };
  attack?: { projectile?: unknown } | null;
  cooldown: number;
  sinceStrike: number;
  shotClock?: number;
  training?: boolean;
  ranged?: boolean;
  asleep?: boolean;
  reachable?: boolean;
  /** Boss Rush's pairs. */
  turns?: boolean;
  paradeS?: number; paradeOn?: boolean;
  holdsGround?(dist: number): boolean;
  // Written by the crowd:
  slot?: number | null;
  turnNext?: boolean;
  turnSkip?: boolean;
  engaged?: boolean;
  reserve?: boolean;
}

export interface Facing { x: number; z: number; yaw: number }

export interface CrowdHost<F extends CrowdFoe, L> {
  /** The level being played (as far as turns go), or null. */
  level(): L | null;
  /** A level's turn rules, or null where it has none. */
  rulesFor(level: L | null): TurnRules | null;
  ai(): CrowdTuning;
  /** Whether player `p` can see foe `e`. */
  sees(p: Facing, e: F): boolean;
}

const angDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export class Crowd<F extends CrowdFoe = CrowdFoe, L extends object = object> {
  /** The current fight (a player's group). */
  enemies: F[] = [];
  /** Seconds since a foe last started an attack. */
  sinceStart = Infinity;
  /** The foe that started it (a solo companion's split crowds credit it to the right clock). */
  lastStarter: F | null = null;
  /** A tool's or test's fight played as this level's (its turns), over the level being played. */
  forLevel: L | null | undefined = undefined;
  /** The level the rules were last read for (undefined: read them again), and its rules. */
  ruleLevel: L | null | undefined = undefined;
  turnRules: TurnRules | null = null;
  private readonly host: CrowdHost<F, L>;
  /** The foes fighting the player this step, by bearing (kept, so a step allocates no list for it). */
  private readonly ring: F[] = [];

  constructor(host: CrowdHost<F, L>) { this.host = host; }

  reset(): void { this.enemies = []; this.sinceStart = Infinity; this.lastStarter = null; this.ruleLevel = undefined; }

  /** The turn rules of the level being played, or null: off outside Story and levels that ask. */
  rules(): TurnRules | null {
    const L = this.forLevel || this.host.level();
    if (L !== this.ruleLevel) { this.ruleLevel = L; this.turnRules = this.host.rulesFor(L); }
    return this.turnRules;
  }

  /** How many foes fighting `p` within `range` m stand behind it (past a right angle of `yaw`): the camera widens for
   *  them. Allocates nothing. */
  flankCount(enemies: readonly (F & { fightingPlayer(): boolean; figure?: unknown })[], p: Facing, yaw: number, range: number): number {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    let n = 0;
    for (const e of enemies) {
      if (!e.fightingPlayer() || e.figure) continue;
      const rx = e.x - p.x, rz = e.z - p.z;
      if (Math.hypot(rx, rz) <= range && rx * fx + rz * fz < 0) n++;
    }
    return n;
  }

  /** Does `e` take turns? Every foe but a boss, a training dummy and a rule-breaker (`turns: false`). */
  takesTurns(e: F): boolean { return !e.isBoss() && !e.training && e.def.turns !== false; }
  /** Mid-attack: from its wind-up to the end of its last strike (its recovery gives the turn back). */
  holding(e: F): boolean { return e.state === WINDUP || e.state === ACTIVE; }
  sees(p: Facing, e: F): boolean { return this.host.sees(p, e); }

  /** May `self` start attack `a` now, by the turns? Always, without turn rules. */
  allows(self: F, a: { projectile?: unknown }): boolean {
    const R = this.rules();
    if (!R || !this.takesTurns(self)) return true;
    for (const o of this.enemies) if (o !== self && o.alive() && o.isBoss() && this.holding(o)) return false;
    if (a.projectile) {
      for (const o of this.enemies) if (o !== self && o.alive() && this.takesTurns(o) && ((o.shotClock ?? Infinity) < R.archerGap || this.holding(o) && o.attack && o.attack.projectile)) return false;
      return true;
    }
    if (!self.turnNext && !self.ranged) return false;   // an archer's kick at someone on top of it waits only for the blows in hand
    let held = 0;
    for (const o of this.enemies) if (o !== self && o.alive() && this.takesTurns(o) && !(o.attack && o.attack.projectile)) {
      if (this.holding(o)) held++;
      if (o.sinceStrike < R.gap) return false;
    }
    return held < R.at;
  }

  /** The turns of player `p`'s group: who is engaged, who waits, and who holds the next turn. */
  assignTurns(p: Facing, ring: readonly F[]): void {
    const R = this.rules();
    if (!R) { for (const e of this.enemies) { e.turnNext = false; e.reserve = false; } return; }
    const melee = ring.filter(e => this.takesTurns(e) && !e.ranged);
    const dist = (e: F) => Math.hypot(e.x - p.x, e.z - p.z), strength = (e: F) => e.def.hp;
    melee.sort((a, b) => (b.engaged ? 1 : 0) - (a.engaged ? 1 : 0) || strength(b) - strength(a) || dist(a) - dist(b));
    melee.forEach((e, i) => { e.engaged = i < R.fighters; e.reserve = !e.engaged; });
    for (const e of this.enemies) if (!melee.includes(e)) { e.engaged = false; e.reserve = false; e.turnSkip = false; }   // out of the fight: no turn carried into the next
    const engaged = melee.filter(e => e.engaged), lead = engaged[0], boss = this.enemies.some(o => o.alive() && o.isBoss() && this.holding(o));
    // The turn stays with its holder until it starts its attack, gives it up or is knocked out of it.
    const cur = boss ? null : engaged.find(e => e.turnNext && e.state === CHASE && e.cooldown <= 0 && !e.turnSkip) || null;
    for (const e of this.enemies) if (e.turnNext && e !== cur) {
      e.turnNext = false;
      if (e.alive() && !this.holding(e) && e.state !== CHASE && e.state !== RECOVER) e.turnSkip = true;
    }
    if (cur || boss) return;
    let last: F | null = null;
    for (const e of melee) if (Number.isFinite(e.sinceStrike) && (!last || e.sinceStrike < last.sinceStrike)) last = e;
    const bearing = (e: F) => Math.atan2(e.x - p.x, e.z - p.z);
    const pick = () => {
      let best: F | null = null, bestScore = Infinity;
      for (const e of engaged) {
        if (e.state !== CHASE || e.cooldown > 0 || e.turnSkip) continue;
        // a foe the player presses (within its close reach) answers first: it stands its ground
        const score = (this.sees(p, e) ? 0 : 100) - (e.holdsGround && e.holdsGround(dist(e)) ? 50 : 0)
          + (last ? (e === last ? 4 : Math.abs(angDiff(bearing(e), bearing(last)))) : e === lead ? 0 : 10) + dist(e) * 0.02;
        if (score < bestScore) { bestScore = score; best = e; }
      }
      return best;
    };
    let best = pick();
    // Everyone ready was passed over: a fresh round for all.
    if (!best && engaged.some(e => e.turnSkip && e.state === CHASE && e.cooldown <= 0)) { for (const e of engaged) e.turnSkip = false; best = pick(); }
    if (best) (best as F).turnNext = true;
  }

  /** The turn holder of a group, for lock-on after a kill: the foe on its attack, else the one whose turn is next. */
  turnHolder(list: readonly F[] = this.enemies): F | null {
    let next: F | null = null;
    for (const e of list) if (e.alive() && this.takesTurns(e)) {
      if (this.holding(e) && !(e.attack && e.attack.projectile)) return e;
      if (e.turnNext) next = e;
    }
    return next;
  }

  update(game: { enemies: F[]; player: Facing }, dt: number): void {
    this.enemies = game.enemies; this.sinceStart += dt;
    this.spread(game.player);
  }

  mayStart(self: F | null = null): boolean {
    if (this.sinceStart < this.host.ai().gap - 1e-9) return false;
    if (self && self.turns) for (const e of this.enemies) if (e !== self && e.turns && e.alive() && (e.state === WINDUP || e.state === ACTIVE)) return false;
    return true;
  }

  started(e: F | null = null): void {
    this.sinceStart = 0; this.lastStarter = e;
    if (e && this.rules()) for (const o of this.enemies) o.turnSkip = false;   // a new turn: anyone passed over may take the next
  }

  /** How many foes other than `self` are mid-attack. */
  busy(self: F): number {
    let n = 0;
    for (const e of this.enemies) if (e !== self && e.in('attacking')) n++;
    return n;
  }

  /** What the crowd does to a foe's attack chances (shots aside). A def's own `crowd` replaces the defaults. */
  chanceMul(self: F): number { return ((self.def.crowd && self.def.crowd.busyMul) ?? this.host.ai().busyMul) ** this.busy(self); }

  /** How fast a foe's cooldown runs. A def's `groupCooldown` makes it that many times longer while any other foe fights
   *  the player too (relentless alone, taking turns in a group). */
  cooldownRate(self: F): number {
    const C = self.def.crowd || {}, group = C.groupCooldown && this.enemies.some(e => e !== self && e.alive() && e.in('fighting')) ? C.groupCooldown : 1;
    return 1 / ((1 + (C.busyCooldown ?? this.host.ai().busyCooldown) * this.busy(self)) * group);
  }

  /** Evenly spaced places round the player, turned as a whole to sit as close as possible to where the foes stand. */
  spread(p: Facing): void {
    const ring = this.ring;
    ring.length = 0;
    for (const e of this.enemies) {
      e.slot = null;
      if (e.alive() && !e.training && !e.asleep && e.reachable && e.in('fighting') && !(e.paradeS !== undefined && !e.paradeOn)) ring.push(e);
    }
    const bearing = (e: F) => Math.atan2(e.x - p.x, e.z - p.z);
    ring.sort((a, b) => bearing(a) - bearing(b));
    const step = Math.PI * 2 / ring.length;
    let sx = 0, sz = 0;
    for (let i = 0; i < ring.length; i++) { const a = bearing(ring[i]); sx += Math.sin(a - step * i); sz += Math.cos(a - step * i); }
    const base = Math.atan2(sx, sz);
    for (let i = 0; i < ring.length; i++) ring[i].slot = base + step * i;
    this.assignTurns(p, ring);
  }
}
