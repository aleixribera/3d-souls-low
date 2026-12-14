'use strict';
// The shared body physics (src/sim/player/physics.ts), the integrator a player's step and a foe's both run
// through: approachVel building to the target speed and snapping onto it, the world clamp at a wall, a closed
// gate and an alcove, the brink that stops a voluntary step (and lets knockback over), a fall's landing and a
// pit, and the wall and turned-box pushes. Every number read from the game's own CONFIG, so a change in the
// physics has to move this test. node tests/sim-physics.cjs
const assert = require('node:assert/strict');

(async () => {
  const P = await import('../src/sim/player/physics.ts');
  const { CONFIG } = await import('../src/game/config.js');
  const dt = CONFIG.step, C = CONFIG.player, H = CONFIG.height;
  const T = { stepUp: H.stepUp, stepDown: H.stepDown, edgeProbe: H.edgeProbe, gravity: CONFIG.gravity };
  const S = { x: 0, z: 0, px: 0, pz: 0, x0: 0, x1: 0, z0: 0, z1: 0 };
  const body = (over = {}) => ({ x: 0, y: 0, z: 0, px: 0, pz: 0, vx: 0, vz: 0, vy: 0, kx: 0, kz: 0, grounded: true, fallHeight: 0, radius: 0.4, height: 1.8, ...over });
  const flat = (over = {}) => ({ groundAt: () => 0, killY: -Infinity, gates: [], alcoves: [], minX: -10, maxX: 10, halfZ: 5, gateThickness: 0.4, ...over });

  // Acceleration to top speed: from rest every step closes exactly accel*dt of the gap toward the target, and
  // the step whose gap is no longer larger than its delta lands on the speed exactly.
  const b1 = body();
  const step = C.accel * dt;
  let n = 0;
  while (C.walkSpeed - b1.vz > step) { P.approachVel(b1, 0, C.walkSpeed, step); n++; assert.ok(b1.vx === 0 && b1.vz > 0); }
  assert.ok(Math.abs(b1.vz - n * step) < 1e-9, `${n} steps must build exactly accel*dt each`);
  P.approachVel(b1, 0, C.walkSpeed, step);
  assert.ok(b1.vz === C.walkSpeed && b1.vx === 0, 'the last step lands on the target speed exactly');
  // Braking is the same straight at the target: from the run to a dead stop, exact.
  P.approachVel(b1, 0, 0, C.decel * dt);
  while (b1.vz > 0) P.approachVel(b1, 0, 0, C.decel * dt);
  assert.ok(b1.vz === 0, 'deceleration stops on zero exactly');
  // An odd input: a zero target from a still body stays put.
  P.approachVel(b1, 0, 0, C.accel * dt);
  assert.ok(b1.vx === 0 && b1.vz === 0);

  // World clamp at the border: a body stopped by the wall and the side, one radius off.
  const W = flat(), b2 = body({ x: 9.9, px: 9, z: 5.5, pz: 4 });
  P.clampToWorld(b2, W, T, S);
  assert.ok(b2.x === 10 - 0.4 && b2.z === 5 - 0.4, 'the wall keeps the body a radius inside');
  // A closed gate: the side of it decided by where the body came from (px, pz).
  const gate = { x: 0, open: false, box: { x0: -0.2, x1: 0.2, z0: -5, z1: 5, y0: 0, y1: 1.2 } };
  const WG = flat({ gates: [gate] }), h = 0.4 + gate.box.x1;
  const b3 = body({ x: 1, px: -1 }), b4 = body({ x: 0.3, px: 1 });
  P.clampToWorld(b3, WG, T, S); P.clampToWorld(b4, WG, T, S);
  assert.ok(b3.x === -(h) && b4.x === h, 'a closed gate stops each side at its face plus the body radius');
  const b5 = body({ x: 1, px: -1 });
  P.clampToWorld(b5, flat({ gates: [{ ...gate, open: true }] }), T, S);
  assert.ok(b5.x === 1, 'an open gate keeps nobody out');
  // An alcove: from inside it (its own px, pz) a body may step out past the side wall, into its depth, but
  // only along its mouth.
  const WA = flat({ alcoves: [{ side: 1, x0: 2, x1: 4, depth: 1 }] });
  const b6 = body({ x: 6, z: 5.9, px: 3, pz: 5.2 });
  P.clampToWorld(b6, WA, T, S);
  assert.ok(b6.x === 4 - 0.4 && b6.z === 5 + 1 - 0.4, 'the alcove grows the side by its depth, its mouth by the radius');

  // The brink: a voluntary step stops where the floor drops (edgeSense), a knockback still goes over it.
  const cliff = flat({ groundAt: x => (x < 4 ? 0 : -3) });
  const b7 = body({ x: 3.9, vx: 2 });
  P.integrateBody(b7, dt, C.knockFriction, true, cliff, T, S);
  assert.ok(b7.x === 3.9 && b7.grounded && b7.fallHeight === 0, 'the step never crosses the brink');
  // A step whose end and its probe (radius x edgeProbe) both still stand on the floor goes on: the probe is the
  // body's own, not a wider one.
  const b7b = body({ x: 3.6, vx: 2 });
  P.integrateBody(b7b, dt, C.knockFriction, true, cliff, T, S);
  assert.ok(b7b.x === 3.6 + 2 * dt, 'floor and probe ahead of it, so the step goes on');
  const b8 = body({ x: 3.9, kx: 30 });
  P.integrateBody(b8, dt, C.knockFriction, true, cliff, T, S);
  assert.ok(b8.x === 3.9 + 30 * dt && !b8.grounded, 'knockback still pushes a body over the edge');
  // The same step without edgeSense walks over it: the foes' rule is the call site's, not the integrator's.
  const b9 = body({ x: 3.9, vx: 2 });
  P.integrateBody(b9, dt, C.knockFriction, false, cliff, T, S);
  assert.ok(b9.x === 3.9 + 2 * dt, 'the player-style step is stopped by nothing but the world');

  // A fall: from rest above the floor a body drops, lands on the ground and reports the fall from its peak;
  // past the level's kill depth it is in a pit. Knockback damps by exp(-friction*dt) each step.
  const b10 = body({ y: 3, vy: 0, grounded: false, peak: 3 });
  for (let i = 0; i < 600 && !b10.grounded; i++) P.integrateBody(b10, dt, C.knockFriction, false, flat(), T, S);
  assert.ok(b10.grounded && b10.y === 0 && b10.vy === 0 && b10.fallHeight === 3, 'the landing reports the fall from the peak');
  const b11 = body({ y: 0, vy: -1, grounded: false, peak: 0 });
  const deep = flat({ groundAt: () => -50, killY: -2 });
  for (let i = 0; i < 600 && !b11.inPit; i++) P.integrateBody(b11, dt, C.knockFriction, false, deep, T, S);
  assert.ok(b11.inPit && b11.y === -2, 'below the kill depth the body is in a pit');
  const b12 = body({ kx: 6 });
  P.integrateBody(b12, dt, C.knockFriction, false, flat(), T, S);
  assert.ok(Math.abs(b12.x - 6 * dt) < 1e-12 && Math.abs(b12.kx - 6 * Math.exp(-C.knockFriction * dt)) < 1e-12,
    'the step carries the old knockback, then damps it');

  // The room-style pushes: a wall stops a body a radius off its face; a turned box pushes in its own frame.
  const RW = { solids: [{ x0: -1, x1: 1, z0: 3, z1: 3.4, y0: 0, y1: 2, kind: 'wall' }], gates: [], groundAt: () => 0, killY: -Infinity };
  const b13 = body({ z: 2.8, pz: 2 });
  P.collideSolids(b13, RW, T, S);
  assert.ok(b13.z === 3 - 0.4 && b13.x === 0, 'the wall pushes straight out of its face');
  const c45 = Math.SQRT1_2, ob = { cx: 0, cz: 0, c: c45, s: c45, hx: 1, hz: 0.5 };
  const b14 = body({ x: 1.2, px: 2 });
  P.pushOutOfBox(b14, { x0: -1, x1: 1, z0: -0.5, z1: 0.5, y0: 0, y1: 2, ob }, 0.4, S);
  const lz = -(b14.x - 0) * c45 + (b14.z - 0) * c45;   // back into the box's frame
  assert.ok(Math.abs(Math.abs(lz) - 0.9) < 1e-9 && Math.hypot(b14.x, b14.z) > 1.2, 'the turned box pushes out of its own face, away from the body');

  console.log(`sim-physics: build to ${C.walkSpeed} m/s, walls, gates, an alcove, the brink, a fall, a pit, a wall and a turned box passed.`);
})().catch(e => { console.error(e); process.exit(1); });