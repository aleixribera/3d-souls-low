'use strict';
// Frostgate's places (pass 459, tools/blender/fg_places.py, js/baked/frostgate-places.js; js/levels/frostgate.js
// `harbour.pieces`): the readers saw the yard and the parade ground as plain walled boxes. Held as relations:
// - the kit's meshes face outward, each a prop's budget and about its size (tests/places-kit.cjs);
// - every room whose walls its pieces draw (`wallsUnseen`) has a bay of the barracks, the scarp or the gatehouse along
//   each stretch of its walls, so no wall is left undrawn;
// - what has no collider stands off every walked floor (a barracks, a parapet, the scarp, a turret, the pack ice beyond
//   the edge);
// - what stands on a floor collides (a gun, the stores, a flag, a ridge heaved up on the ice: a pillar there), and stays
//   clear of where the fights' foes stand, the lanterns and the way across.
// node tests/frostgate-places.cjs
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { checkKit, checkPlaced, onFloor, segD, toWorld } = require('./places-kit.cjs');
const { engineContext } = require('../server/headless.cjs');

const SIZE = {
  'fg-barracks': [[10, 11.5], [14, 16], [7.5, 9]], 'fg-barracksdoor': [[10, 11.5], [14, 16], [8.5, 10]], 'fg-parapet': [[5.5, 6.5], [4, 5], [1, 1.5]],
  'fg-scarp': [[10, 11.5], [8.5, 10], [3, 4.5]], 'fg-sentry': [[3, 4], [7.5, 8.5], [3, 4]], 'fg-gatehouse': [[19, 21], [14, 16], [4, 5.5]],
  'fg-cannon': [[2, 3.5], [1.2, 1.6], [3, 4.5]], 'fg-flag': [[5, 6], [14, 15.5], [1.5, 2.5]], 'fg-ice': [[3.5, 7], [3, 5.5], [3.5, 7]], 'fg-stores': [[3, 4], [1.5, 2], [2, 3]],
};
const { BAKED, out } = checkKit('frostgate-places.js', SIZE, 1200);
const ctx = engineContext();
const L = vm.runInContext("ALL_LEVELS.find(l => l.id === 'frostgate')", ctx);
checkPlaced(L, BAKED, Object.keys(SIZE));
const P = L.harbour.pieces, floors = [...L.rooms, ...L.ramps];

// every wall drawn: along each wallsUnseen room's sides, wherever no other floor joins, a drawing piece within reach
const drawers = P.filter(p => ['fg-barracks', 'fg-barracksdoor', 'fg-scarp', 'fg-gatehouse'].includes(p[0]));
const bare = [];
for (const R of L.rooms.filter(r => r.wallsUnseen)) {
  const O = R.outline || [[R.rect[0], R.rect[2]], [R.rect[1], R.rect[2]], [R.rect[1], R.rect[3]], [R.rect[0], R.rect[3]]];
  for (let i = 0; i < O.length; i++) {
    const [ax, az] = O[i], [bx, bz] = O[(i + 1) % O.length], len = Math.hypot(bx - ax, bz - az);
    if (!R.outline && R.edges[['s', 'e', 'n', 'w'][i]] !== 'wall') continue;   // a rect room: its s, e, n, w sides in that order
    for (let t = 1; t < len - 1; t += 2) {
      const x = ax + (bx - ax) * t / len, z = az + (bz - az) * t / len;
      const joined = floors.some(F => F !== R && [[0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]].some(([dx, dz]) => onFloor(F, x + dx, z + dz)) && Math.abs((F.y ?? (F.from + F.to) / 2) - R.y) < 1.5);
      if (joined) continue;
      if (!drawers.some(p => Math.hypot(p[1] - x, p[3] - z) < (p[0] === 'fg-gatehouse' ? 10 : 6.5))) bare.push(`${R.id} (${x.toFixed(0)}, ${z.toFixed(0)})`);
    }
  }
}
assert.equal(bare.length, 0, `every unseen wall is drawn by a piece: bare at ${bare.slice(0, 6).join(', ')}`);

// off the floors: each footprint's corners and middle (local rect, x across, z its facing) outside every walked floor
// (a bay's ends 0.4 m in: there it may meet a gate's pylon or a stair's wall, as two walls meet)
const FOOT = { 'fg-barracks': [-4.6, 4.6, -7.6, -0.3], 'fg-barracksdoor': [-4.6, 4.6, -7.6, -0.3], 'fg-parapet': [-2.6, 2.6, -1.0, -0.1],
  'fg-scarp': [-4.6, 4.6, -2.9, -0.1], 'fg-sentry': [-1.2, 1.2, -1.2, 1.2], 'fg-ice': [-1.8, 1.8, -1.8, 1.8] };
const pillars = L.rooms.flatMap(R => (R.pillars || []).map(q => ({ R, q })));
const pillarAt = p => pillars.find(({ q }) => Math.hypot(q[0] - p[1], q[1] - p[3]) < 0.01);
const onWalk = [];
for (const p of P) {
  const f = FOOT[p[0]]; if (!f || (p[0] === 'fg-ice' && pillarAt(p))) continue;   // a ridge on the ice collides (below)
  const pts = [[f[0], f[2]], [f[1], f[2]], [f[0], f[3]], [f[1], f[3]], [(f[0] + f[1]) / 2, (f[2] + f[3]) / 2]].map(([a, b]) => toWorld(p, a, b));
  const F = floors.find(F => pts.some(([x, z]) => onFloor(F, x, z)));
  if (F) onWalk.push(`${p[0]} (${p[1]}, ${p[3]}) on ${F.id}`);
}
assert.equal(onWalk.length, 0, `the pieces with no collider stand off the floors: ${onWalk.join('; ')}`);

// what stands on a floor collides, clear of the foes, the lanterns and the way
const SOLID = ['fg-cannon', 'fg-stores', 'fg-flag'];
const spawns = L.gated.flatMap(g => g.enemies.map(e => [e.spawn.x, e.spawn.z, g.id]));
const lanterns = L.gated.filter(g => g.lantern).map(g => [g.lantern.x, g.lantern.z]);
const walk = L.walk;
const crowded = [];
const solid = P.filter(p => SOLID.includes(p[0]) || (p[0] === 'fg-ice' && pillarAt(p)));
assert.ok(solid.some(p => p[0] === 'fg-ice'), 'ridges stand on the ice');
for (const p of solid) {
  const pil = pillarAt(p);
  assert.ok(pil && pil.R.unseenPillars, `${p[0]} at (${p[1]}, ${p[3]}) collides (an unseen pillar there)`);
  const r = pil.q[2] / 2, x = p[1], z = p[3];
  const foe = spawns.find(([fx, fz]) => Math.hypot(fx - x, fz - z) < r + 1.2);
  if (foe) crowded.push(`${p[0]} by ${foe[2]}'s foe`);
  if (lanterns.some(([lx, lz]) => Math.hypot(lx - x, lz - z) < r + 2.5)) crowded.push(`${p[0]} by a lantern`);
  for (let i = 0; i + 1 < walk.length; i++) if (Math.abs(walk[i][2] - pil.R.y) < 1 && segD(x, z, walk[i], walk[i + 1]) < r + 1.5) crowded.push(`${p[0]} (${x}, ${z}) on the way`);
}
assert.equal(crowded.length, 0, `the colliding pieces keep clear: ${crowded.join('; ')}`);
console.log(`frostgate-places: ${out.join(', ')} tris; ${P.length} placed; walls drawn; off the floors; ${solid.length} collide clear: ok`);
