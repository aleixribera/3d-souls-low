// The resolve order, rebuilt from the old game's resolveCombat / hitPause / localPause (src/game/combat.js): one
// step's sequencing — deflect first, then the player's hitboxes against enemy bodies, then the enemies' hitboxes
// against the player — with every actor action injected (the legacy game supplies it). The event order the view sees
// is the order's: the turn comes before any damage, the enemies' contacts are captured before a single blow lands
// (so a landed counter cancels the struck foe's own blow even in this same step, while ordinary simultaneous
// swings still trade), and the clang comes once every body a guard turned has been struck.
//
// Simulation code: pure, typed, no DOM, no Three, no `late` reads — the actors arrive as callbacks.

/** Where a body stands and how wide it is: what a gate looks between two of them. */
export interface ResolveStanding { x: number; y: number; z: number; height: number; radius: number }

export interface ResolveHitbox {
  owner: unknown;
  overlaps(body: ResolveStanding): boolean;
  markHit(body: ResolveStanding): void;
}

export interface ResolvePlayer extends ResolveStanding {
  hitbox: ResolveHitbox | null;
  localHit?: number;
  alive(): boolean;
}

export interface ResolveFoe extends ResolveStanding {
  invulnerable(): boolean;
  hitbox: ResolveHitbox | null;
  frozen: number;
  localHit?: number;
}

/** What one player's blow left on its foe, read back by the order. */
export interface ResolveStrike {
  /** The foe whose captured blow a landed counter cancels in this same step, or null: the swings trade. */
  cancels: ResolveFoe | null;
  /** The guard turned the blow and it bounces off it (pass 447: no bounce through glass in the dark). */
  bounces: boolean;
}

export interface ResolveOrder {
  /** The blow to turn now — of every blow that could be deflected, the one that lands first — or null. */
  deflectTarget(): ResolveFoe | null;
  /** The turn itself: the deflect's posture, points and events. */
  deflect(target: ResolveFoe): void;
  /** One player hitbox against one enemy body: the mark, the strike, the damage and every event around it. */
  playerHit(foe: ResolveFoe): ResolveStrike;
  /** The clang: the body a guard turned bounces off, once every body it met has been struck. */
  rebound(foe: ResolveFoe): void;
  /** One enemy hitbox against the player's body. */
  enemyHit(hb: ResolveHitbox): void;
}

// Order each step: deflect, then player hitboxes against enemies, then enemy hitboxes against the player.
// `through`: a gate between two bodies (a closed gate: no hitting through it).
export function resolveCombat(player: ResolvePlayer, foes: ResolveFoe[], order: ResolveOrder, through: (a: ResolveStanding, b: ResolveStanding) => boolean): void {
  // 0. Deflect (the `parry` event and claim keep the old name), before any damage: only the blow that lands first.
  // A deflected blow never lands, and every deflect opens a counter (the last blow of a string also leaves the foe open).
  const target = order.deflectTarget();
  if (target) order.deflect(target);
  // 1. Player hitboxes against enemy bodies.
  const playerHits = player.hitbox && !((player.localHit || 0) > 0) ? foes.filter(e => !e.invulnerable() && player.hitbox!.overlaps(e) && !through(player, e)) : [];   // a boss between phases: blows pass through
  // 2. Enemy hitboxes against the player's body.
  const enemyHits = player.alive() ? foes.filter(e => e.hitbox && !(e.frozen > 0) && !((e.localHit || 0) > 0) && e.hitbox!.overlaps(player) && !through(e, player)).map(e => e.hitbox!) : [];   // stopped in time: harmless
  // 3. Apply damage, knockback and stagger (an enemy's poise; the player's flinch or a heavy's stagger).
  let bounced: ResolveFoe | null = null;
  for (const e of playerHits) {
    if (!player.hitbox) break;   // the blow ended on an earlier foe (a Finishing Blow began on one of a pair, pass 168)
    const res = order.playerHit(e);
    // Enemy contacts were captured before this hit. A landed counter cancels that blow even in this same step;
    // ordinary simultaneous swings still trade. The server also cancels the string for every teammate.
    if (res.cancels)
      for (let i = enemyHits.length - 1; i >= 0; i--) if (enemyHits[i].owner === res.cancels) enemyHits.splice(i, 1);
    if (res.bounces) bounced = e;   // (pass 447) through glass in the dark: no bounce
  }
  // The clang (pass 316): a blow a guard turned bounces off it, once every body it met this step has been struck.
  if (bounced && player.hitbox) order.rebound(bounced);
  for (const hb of enemyHits) {
    if (!player.alive()) continue;
    order.enemyHit(hb);
  }
}

// (pass 523) A hit-pause. A light blow that lands in solo play pauses only its attacker and the body it struck, for
// at most `lightHitstop` s; everything else (a heavy, a parry, a counter, a finisher, a blocked blow, a boss's team,
// online) holds the whole world for `time` s. `local`: the game allows the local pause (a bot's own world passes
// none, so it keeps the world pause too).
export function hitPause(game: { hitstop: number }, time: number, light: boolean, local: boolean, lightHitstop: number, attacker: { localHit?: number }, target: { localHit?: number }): void {
  if (light && local) {
    const t = Math.min(time, lightHitstop);
    attacker.localHit = Math.max(attacker.localHit || 0, t);
    target.localHit = Math.max(target.localHit || 0, t);
    return;
  }
  game.hitstop = Math.max(game.hitstop, time);
}

/** A body in its own local hit-pause this step: it holds still (its update is skipped) and the pause runs down.
 *  True if held. */
export function localPause(b: { localHit?: number }, dt: number): boolean {
  const held = b.localHit || 0;
  if (!(held > 0)) return false;
  b.localHit = Math.max(0, held - dt);
  return true;
}