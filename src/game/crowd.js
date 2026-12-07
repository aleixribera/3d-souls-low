// Moved from js/crowd.js by tools/migrate/to-modules.mjs.
import { angDiff, isInFront } from './helpers.js';
import { CONFIG } from './config.js';
import { ES } from './states.js';
import { late } from './late.js';
// ============================================================================
// 6b. Crowds
// ============================================================================
// Every enemy may attack: each chooses its own attacks (Enemy.chooseAttack). The crowd keeps a fight both
// readable and surrounding (numbers in CONFIG.ai):
//   - while others are mid-attack (wind-up, strike or recovery), an enemy's cooldown takes 1 + `busyCooldown` x their
//     number times as long, and its chance rolls (not shots; close attacks strike at once anyway) are multiplied by
//     `busyMul` for each;
//   - no enemy starts an attack within `gap` s of another one starting;
//   - enemies that take `turns` (Boss Rush's pairs, CONFIG.endless.pairTurns) start nothing while another of them winds up
//     or strikes: one blow is told at a time, and the other's turn comes in its recovery;
//   - the enemies fighting the player (those that can reach them) get places spread evenly all round the player,
//     in the order they already stand so that nobody has to cross; Enemy.holdVelocity circles toward them.
//   - attack turns (pass 273, Aleix's note 7, docs/story/aleix-play-2026-12-04.md; a Story level, or any level with
//     `turns`; CONFIG.turns over the level's own): a foe needs the turn to start an attack. At most `fighters` foes of
//     a player's group are engaged (the lead, its strongest, first; the rest wait further out, `reserve` m, and step in
//     as one falls). The turn goes to one engaged foe at a time (`at` turns at once per player), the player can see,
//     next to the one who struck last, `gap` s after the last blow ended; one that doesn't start within `hold` s lets
//     it pass. Archers shoot on their own turn: one shot or arrow in flight per player, `archerGap` s apart. Bosses
//     never wait, and while one is on its attack the others do. A foe with `turns: false` breaks the rule (its tell
//     is its long wind-up, js/validate.js). Each player's group is its own, so every player has their own turns.
// Runs once per step, before the enemies update (spread, per player's group in co-op and the lobby).
const crowd = {
  enemies: [],            // the current fight
  sinceStart: Infinity,   // seconds since an enemy last started an attack
  lastStarter: null,      // the enemy that started it (a solo companion's split crowds credit it to the right clock)

  // (pass 485, Shadow of War's flank framing) how many foes fighting `p` within `range` m stand behind it (past 90 deg of its yaw):
  // the camera widens for them (game-view frameFight). Pure, no allocation.
  flankCount(enemies, p, yaw, range) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    let n = 0;
    for (const e of enemies) {
      if (!e.fightingPlayer() || e.figure) continue;
      const rx = e.x - p.x, rz = e.z - p.z;
      if (Math.hypot(rx, rz) <= range && rx * fx + rz * fz < 0) n++;
    }
    return n;
  },
  reset() { this.enemies = []; this.sinceStart = Infinity; this.lastStarter = null; this.ruleLevel = undefined; },
  // The turn rules of the level being played (CONFIG.turns with the level's own `turns` over it), or null: off outside
  // Story and levels that ask (Boss Rush keeps its balance, tools/rush-curve.cjs).
  rules() {
    const L = this.forLevel || (typeof late.Game !== 'undefined' && late.Game.kind === 'level' ? late.Game.level : null);   // forLevel: a tool's arena fight as that level's (tools/fight-turns.cjs)
    if (L !== this.ruleLevel) {
      this.ruleLevel = L;
      this.turnRules = L && (L.story || L.turns) ? { ...CONFIG.turns, ...(L.turns || {}), feint: { ...CONFIG.turns.feint, ...((L.turns && L.turns.feint) || {}) } } : null;
    }
    return this.turnRules;
  },
  // Does `e` take turns? Every foe but a boss, a training dummy and a rule-breaker (`turns: false`).
  takesTurns(e) { return !e.isBoss() && !e.training && e.def.turns !== false; },
  // Mid-attack: from its wind-up to the end of its last strike (its recovery gives the turn back).
  holding(e) { return e.state === ES.WINDUP || e.state === ES.ACTIVE; },
  // May `self` start attack `a` now, by the turns? Always without turn rules.
  allows(self, a) {
    const R = this.rules();
    if (!R || !this.takesTurns(self)) return true;
    for (const o of this.enemies) if (o !== self && o.alive() && o.isBoss() && this.holding(o)) return false;   // a boss on its attack: wait
    if (a.projectile) {   // an archer's own turn: one shot at a time, nothing else of theirs in flight
      for (const o of this.enemies) if (o !== self && o.alive() && this.takesTurns(o) && (o.shotClock < R.archerGap || this.holding(o) && o.attack && o.attack.projectile)) return false;
      return true;
    }
    if (!self.turnNext && !self.ranged) return false;   // an archer's kick at someone on top of it waits only for the blows in hand
    let held = 0;
    for (const o of this.enemies) if (o !== self && o.alive() && this.takesTurns(o) && !(o.attack && o.attack.projectile)) {
      if (this.holding(o)) held++;
      if (o.sinceStrike < R.gap) return false;
    }
    return held < R.at;
  },
  // Whether the player `p` can see `e`: the local player through the play camera, anyone else by their facing.
  sees(p, e) {
    if (typeof late.Game !== 'undefined' && p === late.Game.player && late.Game.cam && typeof late.camera !== 'undefined' && late.Game.inView) return !!late.Game.inView(e);
    return isInFront(p, e.x, e.z);
  },
  // The turns of player `p`'s group (crowd.enemies): who is engaged, who waits, and who holds the next turn.
  assignTurns(p, ring) {
    const R = this.rules();
    if (!R) { for (const e of this.enemies) { e.turnNext = false; e.reserve = false; } return; }
    const melee = ring.filter(([e]) => this.takesTurns(e) && !e.ranged).map(([e]) => e);
    const dist = e => Math.hypot(e.x - p.x, e.z - p.z), strength = e => e.def.hp;
    melee.sort((a, b) => (b.engaged ? 1 : 0) - (a.engaged ? 1 : 0) || strength(b) - strength(a) || dist(a) - dist(b));
    melee.forEach((e, i) => { e.engaged = i < R.fighters; e.reserve = !e.engaged; });
    for (const e of this.enemies) if (!melee.includes(e)) { e.engaged = false; e.reserve = false; e.turnSkip = false; }   // out of the fight: no turn carried into the next
    const engaged = melee.filter(e => e.engaged), lead = engaged[0], boss = this.enemies.some(o => o.alive() && o.isBoss() && this.holding(o));
    // The turn stays with its holder until it starts its attack, gives it up (Enemy: `hold` s unused) or is knocked out of
    // it (a flinch, a stagger: the turn passes on, and it waits for the next one).
    const cur = boss ? null : engaged.find(e => e.turnNext && e.state === ES.CHASE && e.cooldown <= 0 && !e.turnSkip) || null;
    for (const e of this.enemies) if (e.turnNext && e !== cur) {
      e.turnNext = false;
      if (e.alive() && !this.holding(e) && e.state !== ES.CHASE && e.state !== ES.RECOVER) e.turnSkip = true;
    }
    if (cur || boss) return;
    let last = null;
    for (const e of melee) if (Number.isFinite(e.sinceStrike) && (!last || e.sinceStrike < last.sinceStrike)) last = e;
    const bearing = e => Math.atan2(e.x - p.x, e.z - p.z);
    const pick = () => {
      let best = null, bestScore = Infinity;
      for (const e of engaged) {
        if (e.state !== ES.CHASE || e.cooldown > 0 || e.turnSkip) continue;
        // (pass 364, note 12) a foe the player presses (within its close reach, Enemy.holdsGround) answers first: it stands its ground
        const score = (this.sees(p, e) ? 0 : 100) - (e.holdsGround && e.holdsGround(dist(e)) ? 50 : 0) + (last ? (e === last ? 4 : Math.abs(angDiff(bearing(e), bearing(last)))) : e === lead ? 0 : 10) + dist(e) * 0.02;
        if (score < bestScore) { bestScore = score; best = e; }
      }
      return best;
    };
    let best = pick();
    // Everyone ready was passed over (a lone foe knocked out of its turn, all of them outwaited): a fresh round for all.
    if (!best && engaged.some(e => e.turnSkip && e.state === ES.CHASE && e.cooldown <= 0)) { for (const e of engaged) e.turnSkip = false; best = pick(); }
    if (best) best.turnNext = true;
  },
  // Turn holder of the current group, for lock-on after a kill: the foe on its attack, else the one whose turn is next.
  turnHolder(list = this.enemies) {
    let next = null;
    for (const e of list) if (e.alive() && this.takesTurns(e)) { if (this.holding(e) && !(e.attack && e.attack.projectile)) return e; if (e.turnNext) next = e; }
    return next;
  },
  update(game, dt) {
    this.enemies = game.enemies; this.sinceStart += dt;
    this.spread(game.player);
  },
  mayStart(self = null) {
    if (this.sinceStart < CONFIG.ai.gap - 1e-9) return false;
    if (self && self.turns) for (const e of this.enemies) if (e !== self && e.turns && e.alive() && (e.state === ES.WINDUP || e.state === ES.ACTIVE)) return false;
    return true;
  },
  started(e = null) {
    this.sinceStart = 0; this.lastStarter = e;
    if (e && this.rules()) for (const o of this.enemies) o.turnSkip = false;   // a new turn: anyone passed over may take the next
  },
  // How many enemies other than `self` are mid-attack.
  busy(self) {
    let n = 0;
    for (const e of this.enemies) if (e !== self && e.in('attacking')) n++;
    return n;
  },
  // What the crowd does to an enemy's attack chances (shots aside), and to how fast its cooldown runs.
  // An enemy may set its own `crowd: { busyMul, busyCooldown, groupCooldown }`: the first two replace the defaults;
  // groupCooldown makes its cooldown last that many times longer whenever any other enemy is fighting the player too
  // (an enemy that is relentless alone but takes turns in a group).
  chanceMul(self) { return ((self.def.crowd && self.def.crowd.busyMul) ?? CONFIG.ai.busyMul) ** this.busy(self); },
  cooldownRate(self) {
    const C = self.def.crowd || {}, group = C.groupCooldown && this.enemies.some(e => e !== self && e.alive() && e.in('fighting')) ? C.groupCooldown : 1;
    return 1 / ((1 + (C.busyCooldown ?? CONFIG.ai.busyCooldown) * this.busy(self)) * group);
  },
  // Evenly spaced places round the player, turned as a whole to sit as close as possible to where the enemies stand.
  spread(p) {
    const ring = [];
    for (const e of this.enemies) {
      e.slot = null;
      if (e.alive() && !e.training && !e.asleep && e.reachable && e.in('fighting') && !(e.paradeS !== undefined && !e.paradeOn)) ring.push([e, Math.atan2(e.x - p.x, e.z - p.z)]);
    }
    ring.sort((a, b) => a[1] - b[1]);
    const step = Math.PI * 2 / ring.length;
    let sx = 0, sz = 0;
    ring.forEach(([, a], i) => { sx += Math.sin(a - step * i); sz += Math.cos(a - step * i); });
    const base = Math.atan2(sx, sz);
    ring.forEach(([e], i) => { e.slot = base + step * i; });
    this.assignTurns(p, ring);
  },
};

late.register({ get crowd() { return crowd; } });
export { crowd };
