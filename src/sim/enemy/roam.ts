// A foe out of the fight: searching where it last saw the player, and walking home. Rebuilt from the old game's
// Enemy.step SEARCH and RETURN cases (src/game/enemy.js), the same rules in the same order, typed. The legacy keeps the
// state changes, the events and setting it back home.
//
// Simulation code: no DOM, no Three, no module state. Allocates nothing.

const angDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** Turn heading `cur` toward `target` by at most `maxStep` rad. */
export const turnToward = (cur: number, target: number, maxStep: number): number => cur + clamp(angDiff(target, cur), -maxStep, maxStep);

export interface SearchTuning { speedMul: number; arrive: number; look: number; max: number; lookRate: number; lookTurn: number }

export interface Searcher {
  x: number; z: number; yaw: number;
  stateTime: number;
  searchLook: number;
  leash: number; homeLeash: number;
  ranged?: unknown;
  lastSeen?: { x: number; z: number } | null;
  home: { x: number; z: number };
  def: { speed: number; turnRate: number };
}

export interface SearchSight {
  playerAlive: boolean;
  /** Woken into its own zone's fight, or a parader on its march: no leash. */
  hunting: boolean;
  /** The player's distance from its home, and from it. */
  playerFromHome: number;
  dist: number;
  reach: boolean;
  /** Its sight of the player is cut (asked only when it could take up the chase). */
  sightLost(): boolean;
}

/** One searching step: 'return' (give up, go home), 'chase' (seen again), or null while it looks about or walks to where
 *  it last saw the player (its velocity into `out` [x, z], its heading turned). */
export function searchStep(e: Searcher, W: SearchSight, S: SearchTuning, dt: number, out: [number, number]): 'return' | 'chase' | null {
  out[0] = 0; out[1] = 0;
  if (!W.playerAlive || (!W.hunting && W.playerFromHome > e.homeLeash) || e.stateTime > S.max) return 'return';
  if (!W.sightLost() && W.dist <= e.leash && (W.reach || e.ranged)) return 'chase';
  const g = e.lastSeen || e.home, gx = g.x - e.x, gz = g.z - e.z, gd = Math.hypot(gx, gz);
  if (gd < S.arrive || e.searchLook > 0) {   // there: look about a while
    e.searchLook += dt;
    e.yaw += Math.sin(e.searchLook * S.lookRate) * e.def.turnRate * S.lookTurn * dt;
    return e.searchLook > S.look ? 'return' : null;
  }
  const sp = e.def.speed * (W.hunting ? 1 : S.speedMul);   // hunting in its own fight: at full pace, not a wary prowl
  out[0] = gx / gd * sp; out[1] = gz / gd * sp;
  e.yaw = turnToward(e.yaw, Math.atan2(gx, gz), e.def.turnRate * dt);
  return null;
}

/** Walking home at `speedMul` of its speed: its velocity into `out` [x, z], its heading turned toward home. Returns the
 *  distance home. */
export function homeStep(e: { x: number; z: number; yaw: number; home: { x: number; z: number }; def: { speed: number; turnRate: number } },
  speedMul: number, dt: number, out: [number, number]): number {
  const hx = e.home.x - e.x, hz = e.home.z - e.z, hd = Math.hypot(hx, hz), sp = e.def.speed * speedMul;
  out[0] = hx / hd * sp; out[1] = hz / hd * sp;
  e.yaw = turnToward(e.yaw, Math.atan2(hx, hz), e.def.turnRate * dt);
  return hd;
}

/** Whether a foe walking home has given up getting nearer: no nearer home in `giveUp` s (it walks straight: another floor
 *  or a wall between), unless pinned. Tracks its best distance. */
export function homeLost(e: { stateTime: number; homeBest: number; homeSince: number; pinned?: number }, hd: number, dt: number, giveUp: number): boolean {
  if (e.stateTime <= dt || hd < e.homeBest - 0.3) { e.homeBest = hd; e.homeSince = e.stateTime; }
  return e.stateTime - e.homeSince > giveUp && !((e.pinned ?? 0) > 0);
}
