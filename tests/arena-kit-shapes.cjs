'use strict';
// Any outline at any angle (PLAN S4, "A more organic world"; pass 241): the level kit's shaped regions (js/terrain.js)
// in the engine as the game and the server run it. A room with an outline (a polygon) stands where its outline is; a
// room or ramp turned at an angle; a turned house and a prop at any yaw collide where they are drawn; a turned street
// joins a polygon square by overlapping it, and that join is open while every other side is a wall or rail; a body
// walking or rolling at any angle never gets through a wall or off the land; sight stops at a turned wall; the data
// check takes good shapes and refuses bad ones with a readable line.
// node tests/arena-kit-shapes.cjs
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const { engineContext, root } = require('../server/headless.cjs');

const ctx = engineContext({ seed: 3 });
vm.runInContext(fs.readFileSync(path.join(root, 'js', 'validate.js'), 'utf8'), ctx, { filename: 'validate.js' });
const run = code => vm.runInContext(code, ctx);

// A square of eight uneven sides; a street into it turned 0.45 rad (its west end inside the square); a quay bending
// along an arc, railed on the sea side; a turned stair up to a terrace. Houses and props at odd angles.
const LEVEL = {
  id: 'shape-test', layout: 'rooms', wallHeight: 5, gateHeight: 3, gateThickness: 0.5,
  start: { x: 0, z: 0, yaw: 0 }, bonfires: [], dispersed: [],
  rooms: [
    { id: 'square', outline: [[-12, -9], [6, -11], [13, -2], [11, 8], [2, 12], [-9, 10], [-11.6, 7], [-11.6, -1]], open: true },
    { id: 'street', rect: [4, 26, -3, 3], turn: 0.45, open: true, edges: { n: 'wall', s: 'wall', e: 'wall', w: 'open' } },
    { id: 'quay', outline: [[-11.8, -8.2], ...run('arcPoints(-1, -10, 12.5, 8, Math.PI * 1.05, Math.PI * 1.95, 8)'), [6.6, -10]], open: true, edges: 'rail' },
    { id: 'terrace', rect: [-30, -17.3, -2, 8], y: 3, open: true, edges: { e: 'open' } },
  ],
  ramps: [{ id: 'stair', rect: [-17.69, -11.19, 1, 5], axis: 'x', from: 3, to: 0, stairs: true, turn: 0.15, edges: { n: 'wall', s: 'wall' } }],
  houses: [{ rect: [14, 22, 8, 14], eaves: 6, ridge: 'x', turn: 0.45, y: 0 }],
  props: [{ kind: 'cart', x: -4, z: 4, yaw: 0.7 }, { kind: 'crates', x: 5, z: -5, yaw: -0.4 }],
  gated: [],
};
ctx.LEVEL = LEVEL;

// --- the data check
const errors = run(`(() => { const out = []; validateRooms(LEVEL, 'shape-test', (ok, m) => { if (!ok) out.push(m); }, Number.isFinite, false); return out; })()`);
assert.equal(errors.length, 0, `the shaped level passes the data check:\n${errors.join('\n')}`);
const refused = edit => run(`(() => { const L = JSON.parse(JSON.stringify(LEVEL)); (${edit})(L); const out = []; validateRooms(L, 'bad', (ok, m) => { if (!ok) out.push(m); }, Number.isFinite, false); return out; })()`);
assert.ok(refused(`L => { L.rooms[0].outline = [[0, 0], [10, 10], [10, 0], [0, 10]]; }`).some(m => /outline must be a polygon/.test(m)), 'a self-crossing outline is refused');
assert.ok(refused(`L => { L.rooms[0].open = false; }`).some(m => /shaped room .* open/.test(m)), 'a shaped room is open to the sky');
assert.ok(refused(`L => { L.rooms[1].y = 2; }`).some(m => /overlap .* floors more than a step apart/.test(m)), 'a join between floors that do not meet is refused');
assert.ok(refused(`L => { L.rooms[0].edges = ['wall', 'rail']; }`).some(m => /one per side/.test(m)), 'a list of side kinds has one per side');

// --- the ground
ctx.T = run('terrainFor(LEVEL)');
const ground = (x, z, y = 0) => run(`T.groundAt(${x}, ${z}, ${y})`);
assert.equal(ground(0, 0), 0, 'the square stands where its outline is');
assert.equal(ground(-11, 9.5), -Infinity, 'and nowhere else within its bounds (outside its north-west corner)');
const W0 = [15 - 11 * Math.cos(0.45), -11 * Math.sin(0.45)];   // the street's west end's middle
const along = (d, w) => [W0[0] + Math.cos(0.45) * d - Math.sin(0.45) * w, W0[1] + Math.sin(0.45) * d + Math.cos(0.45) * w];   // the street's own frame
assert.equal(ground(...along(18, 0)), 0, 'the turned street stands along its own line');
assert.equal(ground(...along(18, 4)), -Infinity, 'and not beside it');
const stair = s => run(`T.groundAt(${-14.44 + Math.cos(0.15) * s}, ${3 + Math.sin(0.15) * s}, 5)`);
assert.ok(Math.abs(stair(-3) - 3) < 0.2 && Math.abs(stair(3) - 0) < 0.2 && Math.abs(stair(0) - 1.5) < 0.2, `the turned stair rises along its turned axis (${stair(-3)}, ${stair(0)}, ${stair(3)})`);

// --- the sides: walls outside, rails inside, the join open, every box at its side's angle
const solids = run(`T.solids.map(s => ({ kind: s.kind, region: s.region && s.region.id, ob: s.ob ? { a: Math.atan2(s.ob.s, s.ob.c), hx: s.ob.hx } : null, line: !!s.line, low: s.low }))`);
assert.ok(solids.filter(s => s.region === 'square' && s.kind === 'wall').length >= 6, 'the square is walled on its sides');
assert.ok(solids.filter(s => s.region === 'square' && s.kind === 'wall').every(s => s.ob && s.line), 'each of its walls is a turned box along its side');
assert.ok(solids.some(s => s.region === 'quay' && s.kind === 'rail' && s.low), 'the quay is railed on the sea side');
const streetWalls = solids.filter(s => s.region === 'street' && s.kind === 'wall');
const quarter = a => ((a % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2);   // the angle up to a quarter turn: a box's sides
assert.ok(streetWalls.length >= 3 && streetWalls.every(s => s.ob && Math.abs(quarter(s.ob.a) - 0.45) < 1e-6),
  `the street's walls run at its angle (${streetWalls.map(s => s.ob && s.ob.a.toFixed(3))})`);
assert.ok(solids.some(s => s.kind === 'house' && s.ob) && solids.filter(s => s.kind === 'prop').every(s => s.ob), 'a turned house and props at any yaw collide as turned boxes');

// --- bodies: walking and rolling at every angle from the middle, never through a wall, off the land or into a prop
run(`world = makeWorld(LEVEL, { terrain: T, solids: T.solids, slabs: T.slabs, gates: [], traps: [] });`);
const walk = (x, z, dir, speed, seconds) => run(`(() => {
  const b = { x: ${x}, z: ${z}, y: 0, px: ${x}, pz: ${z}, radius: 0.5, height: 1.8, grounded: true, vy: 0, peak: 0, kx: 0, kz: 0,
    vx: Math.sin(${dir}) * ${speed}, vz: Math.cos(${dir}) * ${speed} };
  let lowest = 0, through = false;
  for (let t = 0; t < ${seconds}; t += 1 / 60) {
    b.px = b.x; b.pz = b.z; integrateBody(b, 1 / 60, 8);
    lowest = Math.min(lowest, b.y);
    if (!T.regions.some(R => inRegion(R, b.x, b.z))) through = true;
    for (const s of T.solids) if (s.y1 > b.y + 0.5 && s.y0 < b.y + 1.8 && boxDist(s, b.x, b.z) < 0.5 - 0.02) through = true;
  }
  return { x: b.x, z: b.z, y: b.y, lowest, through };
})()`);
for (let i = 0; i < 48; i++) {
  const dir = i / 48 * Math.PI * 2;
  for (const speed of [5, 12]) {   // a walk, and a roll's burst
    const r = walk(0, 0, dir, speed, 6);
    assert.ok(!r.through, `a body going ${dir.toFixed(2)} rad at ${speed} m/s stays on the land, out of every wall and prop (ends at ${r.x.toFixed(2)}, ${r.z.toFixed(2)})`);
    assert.ok(r.lowest > -0.01, `and never falls (${dir.toFixed(2)} rad)`);
  }
}
// Down the street from the square: the join is open, so a body walks the street's length.
const out = walk(...along(1, 0), Math.atan2(Math.cos(0.45), Math.sin(0.45)), 5, 4);
assert.ok(Math.hypot(out.x - along(20.5, 0)[0], out.z - along(20.5, 0)[1]) < 1.5 && !out.through, `the turned street is walked to its far wall (${out.x.toFixed(1)}, ${out.z.toFixed(1)})`);
// Up the turned stair to the terrace.
const up = walk(-10, 3.5, -Math.PI / 2 - 0.15, 4, 4);
assert.ok(up.y > 2.9 && !up.through, `the turned stair climbs to the terrace (y ${up.y.toFixed(2)})`);

// --- sight: a turned wall hides; open ground does not
const seen = (a, b) => run(`!lineBlocked({ x: ${a[0]}, y: 0, z: ${a[1]}, height: 1.8 }, { x: ${b[0]}, y: 0, z: ${b[1]}, height: 1.8 }, 'noProps')`);
assert.ok(seen([0, 0], along(15, 0)), 'the street is seen from the square');
assert.ok(!seen([0, 0], [16, 16]), 'beyond the square\'s north-east wall is hidden');

// --- the helpers the drawing and the camera ask: a turned room never moves the point the next room is asked about; a
// polygon floor's margin (the camera's clearance) is kept at its sides too
assert.ok(run('insideRooms([{ rect: [100, 110, 100, 110], turn: 1 }, { rect: [-5, 5, -5, 5] }], 0, 0)'), 'insideRooms after a turned room');
assert.ok(run('segBox(-3, 1, 2.6, 0, { x0: 0, x1: 4, z0: 0, z1: 4, poly: [[0, 0], [4, 0], [4, 4], [0, 4]] }, 0.5)') < 1
  && run('segBox(-3, 1, 2.6, 0, { x0: 0, x1: 4, z0: 0, z1: 4, poly: [[0, 0], [4, 0], [4, 4], [0, 4]] }, 0)') === Infinity, 'a polygon slab grown by the margin');

console.log(`arena-kit-shapes: ok (${solids.length} solids, 96 walks)`);
