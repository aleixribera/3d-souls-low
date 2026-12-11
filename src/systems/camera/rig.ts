// The third-person camera, built for Shadow of War style freeflow fights: a smooth orbit behind the player that the
// player steers, which widens and rises to frame a crowd, keeps a big boss whole, and never shakes or cuts.
//
// Pure: it gets the moment as a CameraFrame (the player, the foes fighting him, the player's own look input, and a
// boom query against the level) and returns where the camera stands and looks. Every motion is a critically damped
// spring, so nothing jumps. Against a wall the boom never folds in tight behind the player's head: it shortens only
// down to a floor share, and past that the camera cranes up and looks down over the obstacle instead.

export interface CamBody { x: number; y: number; z: number; radius: number; height: number }
export interface CameraFrame {
  dt: number;
  /** A cut (level start, respawn): jump to the answer, nothing carried over. */
  snap: boolean;
  player: CamBody & { vx: number; vz: number; grounded: boolean; alive: boolean; facing?: number };
  /** A point the camera turns to and holds while nothing else turns it (the way on after a won fight, a sight). */
  hold?: { x: number; z: number } | null;
  /** The player's look (radians): yaw 0 looks along +z. The rig may turn yaw (follow, framing); pitch is the player's alone. */
  yaw: number;
  pitch: number;
  /** Seconds since the player last turned the view by hand (mouse, stick, keys). */
  sinceHand: number;
  /** Foes fighting the player within the fight range. */
  fighting: readonly CamBody[];
  /** The foe to keep whole and in view (a boss, a lock); usually one of `fighting`. */
  focus: CamBody | null;
  /** The focus is a lock: the view also turns to look past the player at it. */
  lockOn?: boolean;
  /** Share (0..1) of the segment from (x,y,z) along (ox,oy,oz) that is clear of the level. */
  boomFit(x: number, y: number, z: number, ox: number, oy: number, oz: number): number;
  /** Screen width over height. */
  aspect: number;
  /** The boom at rest (m), the player's zoom; the tuning's distance if left out. */
  distance?: number;
}
export interface CameraShot { x: number; y: number; z: number; lx: number; ly: number; lz: number; fov: number; yaw: number }

export const CAMERA_TUNING = {
  fov: 60,             // degrees, vertical
  distance: 5.2,       // m behind the aim at rest
  height: 1.35,        // m the aim sits over the player's feet
  pitch: 0.16,         // rad the view looks down at rest (on top of the player's own pitch)
  jumpLift: 0.5,       // share of a jump's rise the aim follows
  // follow: while the player runs and leaves the view alone, the camera drifts round behind the run
  followAfter: 1.2,    // s of no hand look before the follow starts
  followRate: 1.1,     // 1/s: how fast it closes the angle (an ease, not a lock)
  followMax: 1.5,      // rad/s it turns at most
  // fights
  fightNear: 4,        // m: foes closer than this don't widen the view
  crowdWide: 2.4,      // m the boom lets out for a crowd fighting him, however tight it stands
  crowdPull: 0.55,     // m pulled back per m the crowd spreads past fightNear
  bossMaxPull: 8,      // m a boss too big for the frame can pull it back
  maxPull: 5.5,        // m the crowd can pull the boom back
  crowdRaise: 0.12,    // rad more look-down at a full crowd
  crowdCentre: 0.2,    // share of the way the aim moves toward the crowd's middle
  edge: 0.82,          // share of the half frame a foe may stand out to before the view turns for it
  frameTurn: 0.9,      // rad/s the view turns at most to bring a foe back in
  lockAfter: 0.3,      // s after a look by hand before a lock turns the view again
  lockRate: 3,         // 1/s: how fast a lock closes the angle
  lockMax: 3,          // rad/s at most
  breakSpeed: 3,       // m/s: a run this fast away from the crowd is a break-away, followed instead of framed
  breakAfter: 0.4,     // s it must last (a dodge or a vault is not a break-away)
  followStart: 0.6,    // s a run eases its follow in over (a tap barely turns the view)
  holdRate: 3,         // 1/s: how fast it closes on a held point (the way on, a sight)
  holdMax: 2.6,        // rad/s at most
  settleAfter: 0.05,   // s standing still before the view settles behind where he faces
  settleRate: 3,       // 1/s: how fast it closes on his facing
  settleMax: 3.5,      // rad/s at most
  settleOmega: 14,      // the settle and hold ease quicker than the follow, so they stop dead on the mark
  turnOmega: 3,        // how quickly an automatic turn eases in and out
  bossTop: 0.58,       // a focused foe's top stays under this height of the frame (-1 bottom, 1 top): under the boss bar
  bossLiftMax: 4,      // m the shot may rise for a boss too tall to fit
  lookAbove: 0.4,      // rad past level the view may look up at a boss too tall to fit
  floorClear: 0.8,     // m the camera keeps over the player's floor when it looks up
  feetLow: 0.88,       // and the player's feet over this depth (as a share of the lower half frame)
  // walls
  minBoom: 0.55,       // share of the boom it never folds under
  crane: 0.9,
  foeCrane: 0.45,     // rad the camera cranes up over a foe standing on the boom
  foeClear: 0.6,
  foeDown: 1.0,       // rad it may look down at most to clear one (steeper than maxDown: over a head, not a wall)      // m a foe's edge may come to the boom before it counts as in the way          // rad the camera may crane up over an obstacle
  maxDown: 0.72,       // rad the view may look down at most (craned, in a crowd): past it the boom shortens instead
  probeAhead: 0.35,    // s of the turn under way the boom looks ahead along, for walls it is about to meet
  probeSide: 0.12,     // rad either side it also looks
  nearest: 0.4,        // m the camera keeps from the aim even pressed into a corner (inside the player's head is never wanted)
  // springs (rad/s natural frequency: higher is stiffer)
  aimOmega: 7,
  boomInOmega: 11,     // pulled in by a wall: quick, so it doesn't sit inside the wall
  boomOutOmega: 3.2,   // let out again: slow, so it never pumps
  frameOmega: 2.6,     // the crowd's framing (pull, raise, centre)
  fovOmega: 3,
};
export type CameraTuning = typeof CAMERA_TUNING;

/** A critically damped spring on one number. */
class Spring {
  x = 0; vel = 0; ready = false;
  to(goal: number, omega: number, dt: number, snap: boolean): number {
    if (snap || !this.ready) { this.x = goal; this.vel = 0; this.ready = true; return this.x; }
    // Exact step of a critically damped oscillator (stable at any dt).
    const d = this.x - goal, e = Math.exp(-omega * dt), t = (this.vel + omega * d) * dt;
    this.x = goal + (d + t) * e;
    this.vel = (this.vel - omega * t) * e;
    return this.x;
  }
}

const angDiff = (a: number, b: number) => { let d = (a - b) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export class CameraRig {
  readonly T: CameraTuning;
  private readonly ax = new Spring(); private readonly ay = new Spring(); private readonly az = new Spring();
  private readonly pull = new Spring(); private readonly raise = new Spring();
  private readonly cx = new Spring(); private readonly cz = new Spring();
  private readonly boom = new Spring(); private readonly craneS = new Spring();
  private readonly fovS = new Spring();
  private readonly turnS = new Spring();
  private readonly lookUpS = new Spring();
  private readonly v = { x: 0, y: 0, z: 0 };
  private still = 0; private lastYaw = 0; private runT = 0; private followDir = 0;
  private ground = NaN;
  private readonly shot: CameraShot = { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, fov: 60, yaw: 0 };

  constructor(tuning: Partial<CameraTuning> = {}) { this.T = { ...CAMERA_TUNING, ...tuning }; }

  update(f: CameraFrame): CameraShot {
    const T = this.T, p = f.player, dt = Math.max(0, f.dt), snap = f.snap, rest = f.distance ?? T.distance;
    let yaw = f.yaw;

    // The aim: over the player's feet, following the floor he stands on but only part of a jump's rise.
    if (snap || Number.isNaN(this.ground) || p.grounded) this.ground = p.y;
    else this.ground = Math.min(this.ground, p.y);
    const baseY = this.ground + (p.y - this.ground) * T.jumpLift + T.height;

    // The fight: how spread the foes fighting him stand, and where their middle is.
    let n = 0, mx = 0, mz = 0, far = 0;
    for (const e of f.fighting) { n++; mx += e.x; mz += e.z; far = Math.max(far, Math.hypot(e.x - p.x, e.z - p.z) + e.radius); }
    const crowd = n >= 2 ? 1 : n === 1 ? 0.35 : 0;
    const wantPull = n ? clamp((T.crowdWide + Math.max(0, far - T.fightNear) * T.crowdPull) * crowd, 0, T.maxPull) : 0;
    const cxGoal = n ? (mx / n - p.x) * T.crowdCentre * crowd : 0, czGoal = n ? (mz / n - p.z) * T.crowdCentre * crowd : 0;
    const pull = this.pull.to(p.alive ? wantPull : 0, T.frameOmega, dt, snap);
    const raise = this.raise.to(p.alive ? crowd * T.crowdRaise : 0, T.frameOmega, dt, snap);
    const ocx = this.cx.to(p.alive ? cxGoal : 0, T.frameOmega, dt, snap), ocz = this.cz.to(p.alive ? czGoal : 0, T.frameOmega, dt, snap);

    // A focused foe (a boss) kept whole: the boom backs off until its top fits under the top of the frame.
    const halfV = T.fov * Math.PI / 360, halfH = Math.atan(Math.tan(halfV) * f.aspect);
    let bossPull = 0, bossLift = 0, lookUpGoal = 0;
    const basePitch = T.pitch + f.pitch;
    if (f.focus && p.alive) {
      // Solved on the real geometry: the screen height (-1..1) of the boss's top and of the player's feet for a boom `D`
      // long pitched `pt` from an aim lifted `lift` m. First the boom backs off; a boss too tall even then lifts the whole
      // shot (aim and camera); then, last, the view looks up. Never so far the player's feet leave the frame.
      const b = f.focus, tanV = Math.tan(halfV), pt0 = Math.min(Math.max(T.maxDown, basePitch), basePitch + this.raise.x);
      const sep = Math.max(0.5, Math.hypot(b.x - p.x, b.z - p.z) - b.radius * 0.5);
      // the boom as the level lets it stand (a wall or a ceiling behind cuts it short)
      const reach = (D: number, pt: number, lift: number) => {
        const ax = p.x, ay = baseY + lift, az = p.z, c = Math.cos(pt);
        return Math.max(T.nearest, D * clamp(f.boomFit(ax, ay, az, -Math.sin(yaw) * c * D, Math.sin(pt) * D, -Math.cos(yaw) * c * D), 0, 1));
      };
      const screen = (y: number, ahead: number, D: number, pt: number, lift: number) => {
        const R = reach(D, pt, lift), cy = baseY + lift + Math.sin(pt) * R, back = Math.cos(pt) * R;
        const a = Math.atan2(y - cy, back + ahead) + pt;
        return a >= Math.PI / 2 - 1e-3 ? Infinity : a <= -Math.PI / 2 + 1e-3 ? -Infinity : Math.tan(a) / tanV;   // past straight up: off the top
      };
      const top = (D: number, pt: number, lift: number) => screen(b.y + b.height, sep, D, pt, lift);
      const feet = (D: number, pt: number, lift: number) => screen(p.y, 0, D, pt, lift);
      // the least x in [0, max] that brings `over(x)` under the boss bar, kept where ok(x); if none does, the x that
      // brings it lowest (sampled), so a step that can't help (a lift into a ceiling) is not taken
      const least = (max: number, over: (x: number) => number, ok: (x: number) => boolean) => {
        let x: number;
        if (over(max) <= T.bossTop) {
          let lo = 0, hi = max;
          for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (over(m) <= T.bossTop) hi = m; else lo = m; }
          x = hi;
        } else {
          x = 0; let best = over(0);
          for (let i = 1; i <= 8; i++) { const v = over(max * i / 8); if (v < best - 1e-3) { best = v; x = max * i / 8; } }
        }
        if (!ok(x)) { let g = 0, w = x; for (let i = 0; i < 12; i++) { const m = (g + w) / 2; if (ok(m)) g = m; else w = m; } x = g; }
        return x;
      };
      if (top(rest, pt0, 0) > T.bossTop) {
        bossPull = least(T.bossMaxPull, m => top(rest + m, pt0, 0), () => true);
        const D = rest + bossPull;
        const floorOk = (u: number, l: number) => baseY + l + Math.sin(pt0 - u) * reach(D, pt0 - u, l) >= this.ground + T.floorClear;
        lookUpGoal = least(pt0 + T.lookAbove, u => top(D, pt0 - u, 0), u => feet(D, pt0 - u, 0) >= -T.feetLow && floorOk(u, 0));
        bossLift = least(T.bossLiftMax, l => top(D, pt0 - lookUpGoal, l), l => feet(D, pt0 - lookUpGoal, l) >= -T.feetLow);
      }
    }
    const lookUp = this.lookUpS.to(lookUpGoal, T.frameOmega, dt, snap);

    // Turning: the player's hand first; with the hand at rest, a run brings the camera round behind it, and in a fight
    // a foe slipping past the edge of the frame turns the view just enough to bring it back. Never both at once.
    const speed = Math.hypot(p.vx, p.vz);
    this.still = snap || speed > 0.5 || !p.grounded || f.sinceHand < T.followAfter ? 0 : this.still + dt;
    this.runT = speed > 0.5 && !snap ? this.runT + dt : 0;
    let turn = 0, omega = T.turnOmega;
    if (snap && f.lockOn && f.focus && p.alive) yaw = Math.atan2(f.focus.x - p.x, f.focus.z - p.z);   // a cut onto a lock: behind him, facing it
    else if (!snap && f.lockOn && f.focus && p.alive && f.sinceHand > T.lockAfter) {
      // a lock: the view comes round behind the player, looking past them at the foe
      turn = clamp(angDiff(Math.atan2(f.focus.x - p.x, f.focus.z - p.z), yaw) * T.lockRate, -T.lockMax, T.lockMax); omega = T.settleOmega;
    } else if (!snap && (f.sinceHand > T.followAfter || (f.hold && f.sinceHand > 0))) {
      const extra = f.focus && !f.fighting.includes(f.focus) ? f.focus : null;
      // a break-away: a sustained run heading away from the foes' middle is followed, not framed (Shadow of War never
      // holds the view on a chase behind him, which would have him running at the lens with the way ahead off screen)
      let away = false;
      // a far focus with no crowd round him (a captain who has noticed him from across the field) counts as the crowd:
      // running away from him is a break-away too (the open world, 2026-12-11: 22 s of running at the lens, the view
      // held on a captain behind)
      const cn = n || (extra ? 1 : 0), cx = n ? mx / n : extra ? extra.x : 0, cz = n ? mz / n : extra ? extra.z : 0;
      if (cn && speed > T.breakSpeed && this.runT > T.breakAfter) {
        const toCrowd = Math.atan2(cx - p.x, cz - p.z), run = Math.atan2(p.vx, p.vz);
        away = Math.abs(angDiff(run, toCrowd)) > Math.PI * 0.55;
      }
      if ((f.fighting.length || extra) && p.alive && !away) {
        let lo = Infinity, hi = -Infinity;
        for (let i = 0, n = f.fighting.length + (extra ? 1 : 0); i < n; i++) {
          const e = i < f.fighting.length ? f.fighting[i] : extra!;
          const a = angDiff(Math.atan2(e.x - p.x, e.z - p.z), yaw), w = Math.atan2(e.radius, Math.max(1, Math.hypot(e.x - p.x, e.z - p.z) + rest));
          lo = Math.min(lo, a - w); hi = Math.max(hi, a + w);
        }
        const lim = halfH * T.edge;
        const shift = hi - lo > 2 * lim ? (hi + lo) / 2 : hi > lim ? hi - lim : lo < -lim ? lo + lim : 0;
        turn = clamp(shift * 2, -T.frameTurn, T.frameTurn);
      } else if (f.hold && p.alive) {
        // a point to look at (the way on, a sight): turned to and held while he stands or walks; the caller lets it go
        turn = clamp(angDiff(Math.atan2(f.hold.x - p.x, f.hold.z - p.z), yaw) * T.holdRate, -T.holdMax, T.holdMax); omega = T.settleOmega;
      } else if (speed > 0.5) {
        // a run brings the camera round behind it, eased in so a tap barely turns it; run straight at the camera it
        // comes round too, on the side it began, never flipping at the half turn
        const off = angDiff(Math.atan2(p.vx, p.vz), yaw), back = Math.abs(off) > Math.PI * 0.8;
        if (!back || !this.followDir) this.followDir = Math.sign(off);
        const ease = clamp(this.runT / T.followStart, 0, 1);
        turn = (back ? this.followDir * T.followMax : clamp(off * T.followRate, -T.followMax, T.followMax)) * clamp(speed / 6, 0, 1) * ease * ease;
      } else if (p.facing !== undefined && p.alive && this.still > T.settleAfter) {
        // standing still: the view settles behind where he faces (a sideways run, a turn on the spot), never past it
        turn = clamp(angDiff(p.facing, yaw) * T.settleRate, -T.settleMax, T.settleMax); omega = T.settleOmega;
      }
      if (speed <= 0.5) this.followDir = 0;
    }
    // the turn's rate eases in and out (a glide, never a whip); the hand's own turn is never eased against
    yaw += this.turnS.to(f.sinceHand > 0 ? turn : 0, omega, dt, snap || f.sinceHand === 0) * dt;

    // The boom wanted: rest distance, plus the crowd's pull and the boss's.
    const len = rest + Math.max(pull, bossPull);
    const lx = this.ax.to(p.x + ocx, T.aimOmega, dt, snap);
    const ly = this.ay.to(baseY + bossLift * (f.focus ? 1 : 0), T.aimOmega, dt, snap);
    const lz = this.az.to(p.z + ocz, T.aimOmega, dt, snap);
    const downCap = Math.max(T.maxDown, basePitch);   // the player's own look may go steeper; the rig's additions never
    const pitch = Math.min(downCap, basePitch + raise) - lookUp;

    // Against the level: the boom shortens down to minBoom of its length; past that, the camera cranes up over it.
    const v = this.v, dirAt = (yw: number, pt: number) => { v.x = -Math.sin(yw) * Math.cos(pt); v.y = Math.sin(pt); v.z = -Math.cos(yw) * Math.cos(pt); return v; };   // one scratch: no allocation a frame
    const dir = (pt: number) => dirAt(yaw, pt);
    let crane = 0, fit = 1;
    {
      const d0 = dir(pitch);
      fit = f.boomFit(lx, ly, lz, d0.x * len, d0.y * len, d0.z * len);
      if (fit < T.minBoom) {
        // crane up in steps, never past maxDown, until the boom clears its floor share; else the boom shortens to fit
        const top = Math.max(0, Math.min(T.crane, downCap - pitch)), steps = 6;
        let best = fit, bestC = 0;
        for (let i = 1; i <= steps && top > 0; i++) {
          const c = top * i / steps, d = dir(pitch + c);
          const ft = f.boomFit(lx, ly, lz, d.x * len, d.y * len, d.z * len);
          if (ft > best + 1e-3) { best = ft; bestC = c; }
          if (ft >= T.minBoom) break;
        }
        crane = bestC; fit = best;
      }
    }
    // A foe standing on the boom between the lens and the player (a crowd closing round him from behind): the camera
    // cranes up to look over its head, as Shadow of War's does, instead of filling the frame with its back.
    if (p.alive && f.fighting.length) {
      const d0 = dir(pitch + crane), bx = d0.x * len, bz = d0.z * len, L2 = bx * bx + bz * bz;
      let over = 0;
      for (const e of f.fighting) {
        const ex = e.x - lx, ez = e.z - lz, t = clamp((ex * bx + ez * bz) / Math.max(L2, 1e-6), 0, 1);
        if (t * Math.sqrt(L2) < 1) continue;   // at his side, not on the boom
        const miss = Math.hypot(ex - bx * t, ez - bz * t) - e.radius;
        if (miss < T.foeClear) over = Math.max(over, 1 - Math.max(0, miss) / T.foeClear);
      }
      crane = Math.max(crane, Math.min(T.foeCrane * over, Math.max(0, Math.max(downCap, T.foeDown) - pitch)));
    }
    const craneNow = this.craneS.to(crane, T.boomInOmega * 0.5, dt, snap);
    // The level is a hard limit: the boom eases out, but never stands past what the level allows (inside a wall);
    // a wall closing in cuts it at once, and it eases back out from there.
    // Looking ahead: where the boom will swing to (the turn under way, and a little to either side), so a wall the
    // swing is about to meet pulls the boom in smoothly beforehand instead of cutting it when it arrives.
    let ahead = fit;
    {
      const turning = this.turnS.x + (f.sinceHand === 0 && !snap ? angDiff(yaw, this.lastYaw) / Math.max(dt, 1e-3) : 0), pc = pitch + craneNow;
      const probe = (off: number) => { const d1 = dirAt(yaw + off, pc); ahead = Math.min(ahead, f.boomFit(lx, ly, lz, d1.x * len, d1.y * len, d1.z * len)); };
      probe(T.probeSide); probe(-T.probeSide);
      // along the sweep the turn will make, at a few points (a wall's edge between two of them is still caught)
      if (Math.abs(turning) > 1e-3) for (let i = 1; i <= 4; i++) probe(turning * T.probeAhead * i / 4);
    }
    this.lastYaw = yaw;
    const room = Math.max(T.nearest, len * clamp(fit, 0, 1)), soon = Math.max(T.nearest, len * clamp(ahead, 0, 1));
    const prev = this.boom.ready ? this.boom.x : room;
    const goal = Math.min(room, soon);
    let boomLen = this.boom.to(goal, goal < prev ? T.boomInOmega : T.boomOutOmega, dt, snap);
    if (boomLen > room) { boomLen = this.boom.x = room; this.boom.vel = Math.min(0, this.boom.vel); }
    const d = dir(pitch + craneNow);
    const fov = this.fovS.to(T.fov + 4 * clamp(pull / T.maxPull, 0, 1), T.fovOmega, dt, snap);

    const s = this.shot;
    s.lx = lx; s.ly = ly; s.lz = lz;
    s.x = lx + d.x * boomLen; s.y = ly + d.y * boomLen; s.z = lz + d.z * boomLen;
    s.fov = fov; s.yaw = yaw;
    return s;
  }
}
