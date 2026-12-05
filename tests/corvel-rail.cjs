'use strict';
// Corvel's rails can't be jumped (pass 386, STATE Broken: a fresh play cleared the cliff road's 0.9 m rail and fell to
// the shore). Every rail of the level (`railGuard`): a body at the top of its highest jump, over the middle of each rail
// piece, is pushed off it (before: nothing met it above the drawn 0.9 m). The camera still looks over: the rail stays
// `low` and draws at its own height.
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation(), g = name => sim.inspect().Game.update.constructor('return ' + name)();
const ALL_LEVELS = g('ALL_LEVELS'), terrainFor = g('terrainFor'), CONFIG = g('CONFIG'), collideSolids = g('collideSolids');
const L = ALL_LEVELS.find(l => l.id === 'corvel'), T = terrainFor(L);
sim.inspect().Game.update.constructor('w', 'world = w')({ solids: T.solids, gates: [], slabs: T.slabs });
const apex = CONFIG.player.jumpVelocity ** 2 / (2 * CONFIG.gravity);   // the highest a jump lifts the feet
const rails = T.solids.filter(s => s.kind === 'rail');
assert.ok(rails.length >= 8, `Corvel has its rails (${rails.length})`);
const over = [];
for (const s of rails) {
  assert.ok(s.low && s.y1 - s.y0 < 1.5, 'a rail stays low: the camera and sight look over it');
  const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2;
  for (const lift of [0.05, apex * 0.6, apex]) {
    const b = { x, z, px: x, pz: z, y: s.y1 - 0.9 + lift, height: 1.8, radius: 0.4, grounded: false, vx: 0, vz: 0 };
    if (b.y < s.y1 - 0.2) continue;   // feet below the drawn rail: the plain rail already stops them
    collideSolids(b);
    if (Math.hypot(b.x - x, b.z - z) < 0.05) over.push(`${s.region.id} rail at (${x.toFixed(1)}, ${z.toFixed(1)}): a body ${lift.toFixed(2)} m up a jump passes over it`);
  }
}
assert.deepEqual(over, [], over.slice(0, 6).join('\n'));
console.log(`corvel-rail: ${rails.length} rail pieces, none cleared by a jump (apex ${apex.toFixed(2)} m)`);
