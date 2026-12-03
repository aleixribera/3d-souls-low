'use strict';
// The kit's 'rock' side (pass 254, js/terrain.js; drawn by js/scene.js buildRockFaces): the island's rock beside an
// open-air floor. It collides as a wall (a `wall` solid, marked `rock`, outside its side): bodies and the camera stop
// at it as at a wall; its height over the floor is the region's `rockHeight` (one, or one per side), else its full
// height, and it climbs with a slope. A level's 'wall' and 'rail' sides are unchanged by it: the same boxes, rock or
// not, but for the mark and the height. The data check takes it beside open floors only, and refuses a `rockHeight`
// with no rock side, under a step, or over the region's height.
// node tests/rock-edge.cjs
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const { engineContext, root } = require('../server/headless.cjs');

const ctx = engineContext({ seed: 3 });
vm.runInContext(fs.readFileSync(path.join(root, 'js', 'validate.js'), 'utf8'), ctx, { filename: 'validate.js' });
const run = code => vm.runInContext(code, ctx);

// A shaped yard with rock on two sides (a crag and a rim), a rail and a wall; a turned path rising off it, rock on both
// sides at their own heights; a square court with a rock side.
const LEVEL = {
  id: 'rock-test', layout: 'rooms', wallHeight: 5, gateHeight: 3, gateThickness: 0.5,
  start: { x: 0, z: 0, yaw: 0 }, bonfires: [], dispersed: [], gated: [],
  rooms: [
    { id: 'yard', outline: [[-10, -8], [8, -9], [10, 6], [-9, 8]], open: true, edges: ['rock', 'rail', 'rock', 'wall'], rockHeight: [3, null, 1, null] },
    { id: 'court', rect: [-30, -20, -5, 5], open: true, edges: { n: 'rock', s: 'wall', e: 'wall', w: 'rail' }, rockHeight: 2.5 },
  ],
  ramps: [{ id: 'path', rect: [9, 19, -2, 2], axis: 'x', from: 0, to: 2, turn: 0.3, height: 5, edges: { n: 'rock', s: 'rock' }, rockHeight: { n: 1, s: 3.2 } }],
};
ctx.LEVEL = LEVEL;
const check = L => run(`(() => { const out = []; validateRooms(${JSON.stringify(L)}, 'rock', (ok, m) => { if (!ok) out.push(m); }, Number.isFinite, false); return out; })()`);
const clone = edit => { const L = JSON.parse(JSON.stringify(LEVEL)); edit(L); return L; };

// --- the data check (on the rooms: the path below is a sketch for the solids, its ends meeting no floors)
const rooms = edit => clone(L => { L.ramps = []; edit(L); });
assert.equal(check(rooms(() => {})).join(' | '), '', 'a level with rock sides passes the data check');
assert.ok(check(rooms(L => { L.rooms[1].open = false; })).some(m => /'rock' side stands only beside an open room/.test(m)), 'a rock side under a roof is refused');
assert.ok(check(rooms(L => { L.rooms[1].edges.n = 'wall'; })).some(m => /rockHeight needs a 'rock' side/.test(m)), 'a rockHeight with no rock side is refused');
assert.ok(check(rooms(L => { L.rooms[1].rockHeight = 0.3; })).some(m => /rockHeight/.test(m)), 'a rock under a step is refused (it could be walked over)');
assert.ok(check(rooms(L => { L.rooms[1].rockHeight = 9; })).some(m => /rockHeight/.test(m)), 'and one over the region\'s height');
assert.ok(check(rooms(L => { L.rooms[1].rockHeight = { n: 2, x: 2 }; })).some(m => /rockHeight/.test(m)), 'a height per side names n, s, e or w');
assert.ok(check(rooms(L => { L.rooms[0].rockHeight = [3, 1]; })).some(m => /rockHeight/.test(m)), 'an outline\'s list has one height per side');
assert.ok(check(rooms(L => { L.rooms[0].edges = ['rock', 'stone', 'rock', 'wall']; })).some(m => /'wall', 'rail', 'open' or 'rock'/.test(m)), 'an unknown side kind is refused, the line naming rock');

// --- the solids
ctx.T = run('terrainFor(LEVEL)');
const solids = run(`T.solids.filter(s => s.region).map(s => ({ kind: s.kind, rock: !!s.rock, region: s.region.id, edge: s.edge, y0: s.y0, y1: s.y1, low: s.low, line: s.line || null }))`);
const of = (region, edge) => solids.filter(s => s.region === region && s.edge === edge);
assert.ok(solids.filter(s => s.rock).every(s => s.kind === 'wall' && !s.low && s.line), 'a rock side is a wall to bodies and the camera, with its line to draw along');
assert.ok(of('yard', 0).length && of('yard', 0).every(s => s.rock && Math.abs(s.y1 - 3) < 1e-6), `the yard's crag stands 3 m (${of('yard', 0).map(s => s.y1)})`);
assert.ok(of('yard', 2).every(s => s.rock && Math.abs(s.y1 - 1) < 1e-6), 'its rim 1 m');
assert.ok(of('yard', 1).every(s => s.kind === 'rail' && !s.rock) && of('yard', 3).every(s => s.kind === 'wall' && !s.rock && Math.abs(s.y1 - 5) < 1e-6), 'its rail and wall as ever');
assert.ok(of('court', 'n').length === 1 && of('court', 'n')[0].rock && Math.abs(of('court', 'n')[0].y1 - 2.5) < 1e-6, 'a square court\'s rock side, its own height');
const pathN = solids.filter(s => s.region === 'path' && s.edge === 2), pathS = solids.filter(s => s.region === 'path' && s.edge === 0);
assert.ok(pathN.length > 3 && pathN.every(s => s.rock && s.y1 - s.y0 < 1.5), 'the path\'s sea side a low rim along it');
assert.ok(pathS.every(s => s.rock) && Math.max(...pathS.map(s => s.y1)) > Math.min(...pathS.map(s => s.y1)) + 1.5, 'its inland rock climbing with it');

// --- the same level with every rock side a wall: the same boxes, but for the mark and the height
const asWalls = clone(L => {
  L.rooms[0].edges = L.rooms[0].edges.map(k => k === 'rock' ? 'wall' : k); delete L.rooms[0].rockHeight;
  L.rooms[1].edges.n = 'wall'; delete L.rooms[1].rockHeight; L.ramps[0].edges = { n: 'wall', s: 'wall' }; delete L.ramps[0].rockHeight;
});
const walls = run(`(() => { const L = ${JSON.stringify(asWalls)}; L.id = 'rock-test-walls'; return terrainFor(L).solids.filter(s => s.region && s.kind !== 'post').map(s => ({ kind: s.kind, x0: s.x0, x1: s.x1, z0: s.z0, z1: s.z1, y0: s.y0 })); })()`);
const rocks = run(`T.solids.filter(s => s.region && s.kind !== 'post').map(s => ({ kind: s.kind, x0: s.x0, x1: s.x1, z0: s.z0, z1: s.z1, y0: s.y0 }))`);
assert.deepEqual(JSON.parse(JSON.stringify(rocks)), JSON.parse(JSON.stringify(walls)), 'rock sides stand where walls would, the rails and walls beside them unchanged');
assert.ok(!run(`T.solids.some(q => q.kind === 'post' && q.region.id === 'court' && q.z0 >= 5)`) && run(`T.solids.some(q => q.kind === 'post' && q.region.id === 'court' && q.z1 <= -5)`),
  'no built corner post where a rock side meets a wall (the rock closes its own corner), one between two walls as ever');

// --- bodies: walking and rolling at every angle out of the yard and up the path, never through a rock side
run(`world = makeWorld(LEVEL, { terrain: T, solids: T.solids, slabs: T.slabs, gates: [], traps: [] });`);
const walk = (x, z, y, dir, speed) => run(`(() => {
  const b = { x: ${x}, z: ${z}, y: ${y}, px: ${x}, pz: ${z}, radius: 0.5, height: 1.8, grounded: true, vy: 0, peak: ${y}, kx: 0, kz: 0 };
  for (let t = 0; t < 4; t += 1 / 60) { b.vx = Math.sin(${dir}) * ${speed}; b.vz = Math.cos(${dir}) * ${speed}; b.px = b.x; b.pz = b.z; integrateBody(b, 1 / 60, 8);
    if (!T.regions.some(R => inRegion(R, b.x, b.z))) return 'off the floors at ' + b.x.toFixed(2) + ', ' + b.z.toFixed(2); }
  return null; })()`);
for (const [x, z, y] of [[0, 0, 0], [-25, 0, 0], [14, 0, 1]]) for (let i = 0; i < 32; i++) for (const speed of [5, 12]) {
  const off = walk(x, z, y, i / 32 * Math.PI * 2, speed);
  assert.equal(off, null, `from (${x}, ${z}) at ${(i / 32 * Math.PI * 2).toFixed(2)} rad, ${speed} m/s: kept in by the rock (${off})`);
}
console.log('rock-edge: ok');
