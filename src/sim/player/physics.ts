// The body physics every movement rule sits on: how a voluntary speed approaches its target, one step of body
// integration (movement, a level's wind, knockback, gravity, floors and pits, the world's bounds), the clamp that
// keeps a body inside the world, and the edge sense that stops voluntary movement at the brink of a drop. Rebuilt
// from the old game's character.js (approachVel, integrateBody, edgeStop, clampToWorld, collideSolids,
// pushOutOfBox), the same rules in the same order, typed. The player and the foes share it: a foe's step and the
// player's go through the same integrator.
//
// The world is the caller's (each level answers its own ground and bounds: bounded halls and arenas carry
// minX/maxX/halfZ and alcoves, room-style levels carry `solids`), and the tuning is the game's CONFIG.height and
// gravity, passed in. A turned box's push runs on the caller's stand-in (`S`, the old game's OB_BODY/OB_BOX
// merged), so a step allocates nothing but edgeStop's pair.
//
// Simulation code: no DOM, no Three, no module state.

export interface PhysBody {
  x: number; y: number; z: number;
  /** Where the step began (px, pz): which side of a wall or closed gate the body came from. */
  px?: number; pz?: number;
  vx: number; vz: number; vy: number;
  /** Knockback velocity, friction-damped each step, and a level's wind (wx, wz), which pushes as a walk does. */
  kx: number; kz: number;
  wx?: number; wz?: number;
  grounded: boolean;
  /** The highest point of the current fall, for fallHeight on landing. */
  peak?: number;
  /** Set on the step a body lands: metres fallen from its peak. */
  fallHeight: number;
  /** Below the level's kill depth: it fell in a pit. */
  inPit?: boolean;
  radius: number;
  /** The radius the world keeps (walls, gates) when not `radius`. */
  solidRadius?: number;
  height: number;
  /** A kerb that lets foes over holds only the player: wind sets this on a foe it throws over one. */
  overKerb?: boolean;
}

/** What the physics asks of the game's numbers: CONFIG.height (stepUp, stepDown, edgeProbe) and gravity. */
export interface PhysTuning { stepUp: number; stepDown: number; edgeProbe: number; gravity: number }

/** A turned box (js/helpers.js `turnedBox`): its centre, its cos/sin, its half extents. */
export interface PhysOb { cx: number; cz: number; c: number; s: number; hx: number; hz: number }

/** The flat footprint of a wall, a rail, a closed gate or a prop: what the push itself reads, and its turn when it
 *  has one (a turned box pushes in its own frame). */
export interface PhysBox { x0: number; x1: number; z0: number; z1: number; ob?: PhysOb }

export interface PhysSolid extends PhysBox {
  y0: number; y1: number;
  /** One that lets foes over its kerb holds only the player. */
  lets?: boolean;
  /** A guarded rail: the height that stops a body (its drawn top, not its physics top). */
  bodyTop?: number;
}

export interface PhysGate { x: number; open: boolean; box: PhysSolid }
export interface PhysAlcove { side: number; x0: number; x1: number; depth: number }

/** The walkable space of the current level, as the physics reads it. Bounded levels (halls, arenas, the linear
 *  road) are held between walls and closed gates with side alcoves; room-style levels push a body out of their
 *  solids instead. */
export type PhysWorld =
  | { minX: number; maxX: number; halfZ: number; gateThickness: number; alcoves: PhysAlcove[]; groundAt(x: number, z: number, y: number): number; killY: number; gates: PhysGate[]; solids?: undefined }
  | { solids: PhysSolid[]; groundAt(x: number, z: number, y: number): number; killY: number; gates: PhysGate[]; minX?: undefined; maxX?: undefined; halfZ?: undefined; gateThickness?: undefined; alcoves?: undefined };

/** The stand-in a turned box's push recurses on: its body (x, z and the step's start px, pz) grown by its box
 *  (x0..z1), in the box's own frame. Written before it is read; one per step, kept by the caller. */
export interface PhysScratch { x: number; z: number; px: number; pz: number; x0: number; x1: number; z0: number; z1: number }

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Voluntary movement (vx, vz) closed on a target (tx, tz): at most `maxDelta` of the gap per step, straight at
 *  the target, and exact once inside it. */
export function approachVel(b: PhysBody, tx: number, tz: number, maxDelta: number): void {
  const dx = tx - b.vx, dz = tz - b.vz, d = Math.hypot(dx, dz);
  if (d <= maxDelta || d === 0) { b.vx = tx; b.vz = tz; } else { b.vx += dx / d * maxDelta; b.vz += dz / d * maxDelta; }
}

/** Push a body's circle out of a box: along the shortest way out of its face, or by the side it came from (its
 *  start-of-step position px, pz) when its centre is inside. A turned box (`ob`) is pushed in its own frame, on
 *  the stand-in `S`. */
export function pushOutOfBox(b: { x: number; z: number; px?: number; pz?: number }, s: PhysBox, r: number, S: PhysScratch): void {
  if (s.ob) {
    const o = s.ob;
    if (b.x < s.x0 - r || b.x > s.x1 + r || b.z < s.z0 - r || b.z > s.z1 + r) return;
    const ex = b.x - o.cx, ez = b.z - o.cz, lx = ex * o.c + ez * o.s, lz = -ex * o.s + ez * o.c;   // its own frame, no allocation
    if (Math.abs(lx) >= o.hx + r || Math.abs(lz) >= o.hz + r) return;
    const qx = (b.px ?? b.x) - o.cx, qz = (b.pz ?? b.z) - o.cz;
    S.x = lx; S.z = lz; S.px = qx * o.c + qz * o.s; S.pz = -qx * o.s + qz * o.c;
    S.x0 = -o.hx; S.x1 = o.hx; S.z0 = -o.hz; S.z1 = o.hz;
    pushOutOfBox(S, S, r, S);
    b.x = o.cx + S.x * o.c - S.z * o.s; b.z = o.cz + S.x * o.s + S.z * o.c;
    return;
  }
  const cx = clamp(b.x, s.x0, s.x1), cz = clamp(b.z, s.z0, s.z1), dx = b.x - cx, dz = b.z - cz, d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return;
  if (d2 > 1e-10) { const d = Math.sqrt(d2); b.x = cx + dx / d * r; b.z = cz + dz / d * r; return; }
  // Centre inside the box: leave by the side it came from (start-of-step position), else the nearest side.
  const px = b.px ?? b.x, pz = b.pz ?? b.z;
  if (px < s.x0) b.x = s.x0 - r; else if (px > s.x1) b.x = s.x1 + r;
  else if (pz < s.z0) b.z = s.z0 - r; else if (pz > s.z1) b.z = s.z1 + r;
  else {
    const pen: [number, 'x' | 'z', number][] = [[b.x - s.x0, 'x', s.x0 - r], [s.x1 - b.x, 'x', s.x1 + r], [b.z - s.z0, 'z', s.z0 - r], [s.z1 - b.z, 'z', s.z1 + r]];
    const [, axis, v] = pen.reduce((m, p) => p[0] < m[0] ? p : m);
    b[axis] = v;
  }
}

// Room-style levels: push a body's circle out of every wall, pillar and closed gate its height span meets.
// On the ground, anything lower than stepUp above the feet is stepped onto rather than walked into.
export function collideSolids(b: PhysBody, W: Extract<PhysWorld, { solids: PhysSolid[] }>, T: PhysTuning, S: PhysScratch): void {
  const r = b.solidRadius ?? b.radius, lo = b.y + (b.grounded ? T.stepUp : 0.05), hi = b.y + b.height;
  for (let pass = 0; pass < 2; pass++) {
    for (const s of W.solids) if (!(s.lets && b.overKerb) && (s.bodyTop ?? s.y1) > lo && s.y0 < hi) pushOutOfBox(b, s, r, S);   // (pass 386) a guarded rail: its bodyTop; (pass 432) one that `lets` foes over holds only the player
    for (const g of W.gates) if (!g.open && g.box.y1 > lo && g.box.y0 < hi) pushOutOfBox(b, g.box, r, S);
  }
}

// Keep a body inside the current world: walls, closed gates and side alcoves.
// Uses the body's position from the start of the step (px, pz) to know which side it came from.
export function clampToWorld(b: PhysBody, W: PhysWorld, T: PhysTuning, S: PhysScratch): void {
  if (W.solids) { collideSolids(b, W, T, S); return; }
  // (A body always carries its step's start; `?? NaN` keeps the comparisons false exactly where the old game's
  // `undefined` made them so.)
  const r = b.solidRadius ?? b.radius, oldX = b.px ?? NaN, oldZ = b.pz ?? NaN;
  let lo = W.minX + r, hi = W.maxX - r;
  for (const g of W.gates) {
    if (g.open) continue;
    const h = W.gateThickness / 2 + r;
    if (oldX <= g.x) hi = Math.min(hi, g.x - h); else lo = Math.max(lo, g.x + h);
  }
  b.x = clamp(b.x, lo, hi);
  const zIn = W.halfZ - r;
  if (Math.abs(b.z) > zIn) {
    const side = Math.sign(b.z), inside = Math.abs(oldZ) > zIn + 1e-6, ref = inside ? oldX : b.x;
    const a = W.alcoves.find(a => a.side === side && ref >= a.x0 + r - 1e-6 && ref <= a.x1 - r + 1e-6);
    if (a) {
      if (inside) b.x = clamp(b.x, a.x0 + r, a.x1 - r);
      b.z = side * Math.min(Math.abs(b.z), W.halfZ + a.depth - r);
    } else b.z = side * zIn;
  }
}

// Voluntary movement (mx, mz) cut so the body never steps over a drop: slides along the brink if it can.
// A move is safe when there is floor both where the body ends up and a probe ahead of it (at an inside corner the
// probe alone can land on the far side while the body itself steps over the drop).
export function edgeStop(b: PhysBody, mx: number, mz: number, W: PhysWorld, T: PhysTuning): [number, number] {
  const probe = b.radius * T.edgeProbe;
  const safe = (x: number, z: number) => W.groundAt(x, z, b.y) >= b.y - T.stepDown;
  const ok = (dx: number, dz: number) => {
    const l = Math.hypot(dx, dz);
    return safe(b.x + dx, b.z + dz) && safe(b.x + dx + dx / l * probe, b.z + dz + dz / l * probe);
  };
  if (ok(mx, mz)) return [mx, mz];
  const okX = mx !== 0 && ok(mx, 0);
  const okZ = mz !== 0 && ok(0, mz);
  if (okX && okZ) return Math.abs(mx) >= Math.abs(mz) ? [mx, 0] : [0, mz];
  return [okX ? mx : 0, okZ ? mz : 0];
}

// Shared body physics: voluntary movement (vx, vz), knockback, gravity, floors at heights, world bounds.
// edgeSense (enemies): voluntary movement stops at the brink of an open edge or a drop deeper than stepDown;
// knockback can still push the body over. Keeps b.grounded, and sets b.fallHeight (from the highest point of
// the fall) on the step the body lands, and b.inPit once it falls below the level's kill depth.
export function integrateBody(b: PhysBody, dt: number, knockFriction: number, edgeSense: boolean, W: PhysWorld, T: PhysTuning, S: PhysScratch): void {
  let mx = b.vx * dt, mz = b.vz * dt;
  if (edgeSense && b.grounded && (mx || mz)) [mx, mz] = edgeStop(b, mx, mz, W, T);
  // (pass 432) a level's wind (js/wind.js): pushes as a walk does, stopped at the brink, never over an edge
  // (checked from where his own step ends, so the two together never cross the brink either)
  if (b.wx || b.wz) {
    let wx = b.wx! * dt, wz = b.wz! * dt;
    if (b.grounded) { b.x += mx; b.z += mz; [wx, wz] = edgeStop(b, wx, wz, W, T); b.x -= mx; b.z -= mz; }
    mx += wx; mz += wz;
  }
  b.x += mx + b.kx * dt; b.z += mz + b.kz * dt;
  const f = Math.exp(-knockFriction * dt); b.kx *= f; b.kz *= f;
  clampToWorld(b, W, T, S);
  b.fallHeight = 0;
  const ground = W.groundAt(b.x, b.z, b.y);
  if (b.grounded && b.vy <= 0 && ground >= b.y - T.stepDown) { b.y = ground; b.vy = 0; return; }   // follows stairs and ramps
  if (b.grounded) { b.grounded = false; b.peak = b.y; }   // jumped, or walked off an edge
  b.vy -= T.gravity * dt; b.y += b.vy * dt;
  b.peak = Math.max(b.peak!, b.y);
  if (b.y <= ground) {
    if (b.vy <= 0) { b.fallHeight = b.peak! - ground; b.y = ground; b.vy = 0; b.grounded = true; }
    else b.y = ground;   // rising past a step within reach: lifted onto it
  }
  if (b.y < W.killY) { b.y = W.killY; b.vy = 0; b.inPit = true; }
}
