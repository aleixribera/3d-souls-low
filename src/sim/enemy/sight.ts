// What a foe sees of the player and whether it comes for them. Unaware, it sees only in a cone ahead; fighting or
// searching, all round. It sees within its notice range, inside its arena, with nothing in between; it engages one it
// sees, can reach (or shoot, if it is ranged) and that stands inside its leash. Rebuilt from the old game's Enemy.step
// (src/game/enemy.js), the same rules in the same order, typed. Walls are the world's: passed in as `blocked`, asked
// last, since it is the costly test.
//
// Simulation code: no DOM, no Three, no module state. Allocates nothing.

export interface VisionTuning {
  /** Half-angle of the cone an unaware foe sees in (rad). */
  cone: number;
  /** Nearer than this it sees all round. */
  near: number;
}

export interface Watcher {
  yaw: number;
  /** Sees all round whatever its state (a def's or a level's). */
  wide?: boolean;
  /** Its notice range, m. */
  notice: number;
  leash: number;
  ranged?: unknown;
}

export interface SightWorld {
  /** The level sees everything at any range (a boss arena): no cone, no range. */
  fullTracking: boolean;
  /** Its state narrows its sight (idle, patrol, lurking). */
  narrow(): boolean;
  /** The player stands in its arena (always, without one). */
  inArena(): boolean;
  /** Something stands between it and the player. */
  blocked(): boolean;
}

export interface Sighting { sees: boolean; reach: boolean; engage: boolean; inArena: boolean }

const angleOff = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** What it sees this step, into `out`. `dist` and `toPlayer`: to the player; `dy`: the player's height over it;
 *  `heightReach`: how far above or below it still fights. */
export function sight(e: Watcher, playerAlive: boolean, dist: number, toPlayer: number, dy: number, heightReach: number,
  V: VisionTuning, W: SightWorld, out: Sighting): Sighting {
  const inCone = W.fullTracking || !!e.wide || !W.narrow() || dist < V.near || angleOff(toPlayer, e.yaw) <= V.cone;
  const inArena = out.inArena = W.inArena();
  const range = e.notice > 0 && W.fullTracking ? Infinity : e.notice;
  out.sees = playerAlive && inArena && dist < range && inCone && !W.blocked();
  out.reach = Math.abs(dy) <= heightReach;
  out.engage = out.sees && (out.reach || !!e.ranged) && dist <= e.leash;
  return out;
}
