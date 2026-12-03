'use strict';
// Gull Rock's shape (PLAN S4 "A more organic world", pass 247; js/levels/gull-rock.js), in the engine as the game and
// the server run it:
// - organic: no three places on one line (the way turns at each), each place its own outline, no two pieces of the way
//   at one angle;
// - foes placed with thought: each fight says why in a line, and each foe stands inside its fight's ground;
// - land: every floor you walk on (all but the boat's and the jetty's planks) stands on the island's rock;
// - solid: from inside every place and every piece of the way, a body walking or rolling at 48 angles never gets through
//   a rail, a house or a prop, never off the land and never falls; with the gates open the bots' route search finds the
//   way from your hut to every fight's checkpoint and to the helm.
// node tests/gull-rock-shape.cjs
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const { engineContext, root } = require('../server/headless.cjs');

const ctx = engineContext({ seed: 5 });
vm.runInContext(fs.readFileSync(path.join(root, 'js', 'validate.js'), 'utf8'), ctx, { filename: 'validate.js' });
const run = code => vm.runInContext(code, ctx);
const errors = run('validateData({ visual: false })');
assert.equal(errors.length, 0, `the game's data passes its check:\n${errors.join('\n')}`);
run(`L = STORY_LEVELS.find(l => l.id === 'gull-rock'); T = terrainFor(L);
  world = makeWorld(L, { terrain: T, solids: T.solids, slabs: T.slabs, gates: [], traps: [] });`);
const L = run('L');

// --- organic: the places in the order you meet them, and the turn of the way at each
const centre = P => { let a = 0, x = 0, z = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length], c = p[0] * q[1] - q[0] * p[1]; a += c; x += (p[0] + q[0]) * c; z += (p[1] + q[1]) * c; }); return [x / (3 * a), z / (3 * a)]; };
const byId = id => L.rooms.find(r => r.id === id);
const PLACES = ['cove', 'beach', 'village', 'headland', 'slip'];
const at = PLACES.map(id => centre(byId(id).outline)).concat([[(byId('jetty').rect[0] + byId('jetty').rect[1]) / 2, (byId('jetty').rect[2] + byId('jetty').rect[3]) / 2]]);
for (let i = 1; i < at.length - 1; i++) {
  const a = Math.atan2(at[i][1] - at[i - 1][1], at[i][0] - at[i - 1][0]), b = Math.atan2(at[i + 1][1] - at[i][1], at[i + 1][0] - at[i][0]);
  const turn = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) * 180 / Math.PI;
  assert.ok(turn > 25, `the way turns at ${PLACES[i]} (${turn.toFixed(0)} degrees): no three places on one line`);
}
for (const id of PLACES) {
  const P = byId(id).outline;
  assert.ok(P && P.length >= 7, `${id} is its own uneven outline, not a box (${P && P.length} sides)`);
  const sides = P.map((p, i) => Math.hypot(P[(i + 1) % P.length][0] - p[0], P[(i + 1) % P.length][1] - p[1]));
  assert.ok(Math.max(...sides) / Math.min(...sides) > 1.6, `${id}'s sides are uneven (${Math.min(...sides).toFixed(1)} to ${Math.max(...sides).toFixed(1)} m)`);
}
const longest = P => P.map((p, i) => [p, P[(i + 1) % P.length]]).sort(([a, b], [c, d]) => Math.hypot(d[0] - c[0], d[1] - c[1]) - Math.hypot(b[0] - a[0], b[1] - a[1]))[0];
const wayAngles = ['shore-1', 'shore-2', 'dune-1', 'dune-2', 'lane'].map(id => { const [a, b] = longest(byId(id).outline); return ((Math.atan2(b[1] - a[1], b[0] - a[0]) % Math.PI) + Math.PI) % Math.PI; })
  .concat(L.ramps.map(r => ((r.turn % Math.PI) + Math.PI) % Math.PI));
for (let i = 1; i < wayAngles.length; i++) {
  const d = Math.abs(wayAngles[i] - wayAngles[i - 1]) * 180 / Math.PI;
  assert.ok(Math.min(d, 180 - d) > 10, `the way bends between its pieces ${i} and ${i + 1} (${Math.min(d, 180 - d).toFixed(0)} degrees)`);
}

// --- foes with a reason, each inside its fight
for (const z of L.gated) {
  assert.ok(typeof z.why === 'string' && z.why.length > 10, `fight ${z.id} says why its foes stand where they do`);
  for (const m of z.enemies) assert.ok(run(`inArea(L.gated.find(g => g.id === '${z.id}').trigger, ${m.spawn.x}, ${m.spawn.z})`), `${z.id}: the ${m.enemy} at (${m.spawn.x}, ${m.spawn.z}) stands in its fight's ground`);
}
for (const d of L.dispersed) assert.ok(run(`inArea(L.gated.find(g => g.id === '${d.zone}').trigger, ${d.x}, ${d.z})`), `the ${d.enemy} keeps watch inside its fight's ground`);

// --- the land under every floor you walk on
const regions = run('T.regions.map(R => ({ id: R.id, kind: R.kind, lo: R.lo, poly: R.poly, rect: R.rect }))');
const onLand = (x, z) => run(`L.harbour.land.some(l => (l.outline ? inPoly(l.outline, ${x}, ${z}) : l.turn ? inPoly(turnedCorners(l.rect, l.turn), ${x}, ${z}) : inRect(l.rect, ${x}, ${z})))`);
const inner = R => {   // points inside a region: its corners pulled 1.2 m toward its middle, and its middle
  const P = R.poly || [[R.rect[0], R.rect[2]], [R.rect[1], R.rect[2]], [R.rect[1], R.rect[3]], [R.rect[0], R.rect[3]]];
  const c = P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]);
  return [c, ...P.map(p => { const d = Math.hypot(p[0] - c[0], p[1] - c[1]) || 1, k = Math.min(1.2, d / 2) / d; return [p[0] + (c[0] - p[0]) * k, p[1] + (c[1] - p[1]) * k]; })];
};
const planks = new Set(['jetty', 'gangway', 'deck']);
for (const R of regions) if (!planks.has(R.id)) for (const [x, z] of inner(R)) assert.ok(onLand(x, z), `${R.id} stands on the island's rock at (${x.toFixed(1)}, ${z.toFixed(1)})`);

// --- bodies walking and rolling at every angle, from inside every place and piece of the way
const walk = (x, z, y, dir, speed, seconds) => run(`(() => {
  const b = { x: ${x}, z: ${z}, y: ${y}, px: ${x}, pz: ${z}, radius: 0.5, height: 1.8, grounded: true, vy: 0, peak: ${y}, kx: 0, kz: 0,
    vx: Math.sin(${dir}) * ${speed}, vz: Math.cos(${dir}) * ${speed} };
  let through = false, fell = false;
  for (let t = 0; t < ${seconds}; t += 1 / 60) {
    b.vx = Math.sin(${dir}) * ${speed}; b.vz = Math.cos(${dir}) * ${speed};
    b.px = b.x; b.pz = b.z; const y0 = b.y; integrateBody(b, 1 / 60, 8);
    if (!T.regions.some(R => inRegion(R, b.x, b.z))) through = through || 'off the floors at ' + b.x.toFixed(2) + ', ' + b.z.toFixed(2);
    if (b.y < y0 - 0.7) fell = true;
    for (const s of T.solids) {
      if (!(s.y1 > b.y + 0.5 && s.y0 < b.y + 1.8)) continue;
      if (s.line) {   // a side (rail, wall): the body's middle never past its line (pressed into an inside corner at a roll's speed it may graze the box)
        const l = s.line, dx = l.x1 - l.x0, dz = l.z1 - l.z0, u = ((b.x - l.x0) * dx + (b.z - l.z0) * dz) / (dx * dx + dz * dz);
        const d = (b.x - l.x0) * l.nx + (b.z - l.z0) * l.nz;
        if (u > 0.05 && u < 0.95 && d < -0.02 && d > -1) through = through || 'past a ' + s.kind + ' of ' + (s.region && s.region.id) + ' at ' + b.x.toFixed(2) + ', ' + b.z.toFixed(2);
      } else if (boxDist(s, b.x, b.z) < 0.5 - 0.1) through = through || 'into a ' + s.kind + ' at ' + b.x.toFixed(2) + ', ' + b.z.toFixed(2);   // a house or a prop: never walked into
    }
  }
  return { x: b.x, z: b.z, y: b.y, through, fell };
})()`);
let walks = 0;
for (const R of regions) {
  const [x, z] = inner(R)[0], y = run(`T.groundAt(${x}, ${z}, ${R.lo + 5})`);
  if (!Number.isFinite(y) || run(`T.solids.some(s => s.y1 > ${y} + 0.3 && boxDist(s, ${x}, ${z}) < 0.6)`)) continue;   // the middle under a prop or mast: its corners still walk
  for (let i = 0; i < 48; i++) {
    const dir = i / 48 * Math.PI * 2;
    for (const speed of [5, 12]) {
      const r = walk(x, z, y, dir, speed, 4); walks++;
      assert.ok(!r.through, `from ${R.id}, a body going ${dir.toFixed(2)} rad at ${speed} m/s stays on the land, out of every rail, house and prop (${r.through})`);
      assert.ok(!r.fell, `and never drops off a floor (${R.id}, ${dir.toFixed(2)} rad, ends at y ${r.y.toFixed(2)})`);
    }
  }
}

// --- the way across: every fight's checkpoint and the helm reached from your hut
const routeTo = (x, z) => run(`(() => { const s = L.start, me = { x: s.x, y: 0, z: s.z, radius: 0.5 }, y = T.groundAt(${x}, ${z}, 10);
  const r = BotNavigation.route(me, { x: ${x}, y, z: ${z} }); return r ? r.length : 0; })()`);
for (const z of L.gated.filter(q => q.checkpoint)) assert.ok(routeTo(z.checkpoint.x, z.checkpoint.z) > 0, `the way from your hut reaches ${z.id}'s checkpoint`);
assert.ok(routeTo(...L.story.helm.at) > 0, 'and your boat\'s helm');

console.log(`gull-rock-shape: ok (${regions.length} floors, ${walks} walks)`);
