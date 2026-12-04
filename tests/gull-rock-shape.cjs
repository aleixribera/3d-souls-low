'use strict';
// Gull Rock's shape (level 0, the tutorial yard since pass 313; js/levels/gull-rock.js), in the engine as the game and
// the server run it:
// - one small static arena: one place, flat and open, no foes, its straw dummies in its open middle;
// - land: every floor you walk on (all but the boat's and the jetty's planks) stands on the island's rock;
// - solid: from inside every place and every piece of the way, a body walking or rolling at 48 angles never gets through
//   a rail, a house or a prop, never off the land and never falls; the bots' route search finds the way from your hut
//   to every dummy and to the helm.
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

// --- one small static arena (pass 313, Aleix: "one static small arena"): one place to stand in, no foes, its dummies
// in its open middle, apart from every prop and the hut, two of them in lock range of each other
const seen = L.rooms.filter(r => !r.unseen);
assert.equal(seen.length, 1, `one place you stand in (${seen.map(r => r.id)})`);
const yard = seen[0], xs = yard.outline.map(p => p[0]), zs = yard.outline.map(p => p[1]);
const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
assert.ok(span <= 26, `small: ${span.toFixed(1)} m across at most`);
assert.ok(yard.open && L.ramps.length === 0, 'flat and under the sky');
assert.ok(L.gated.length === 0 && L.dispersed.every(d => d.enemy === 'strawDummy' && d.behavior === 'sparring'), 'no foes: only straw dummies');
assert.ok(L.dispersed.length >= 3, `dummies to switch between (${L.dispersed.length})`);
for (const d of L.dispersed) {
  assert.ok(run(`inPoly(L.rooms[0].outline, ${d.x}, ${d.z}) && polyDist(L.rooms[0].outline, ${d.x}, ${d.z}) > 3`), `the dummy at (${d.x}, ${d.z}) stands in the yard, 3 m or more from its edge`);
  assert.ok(run(`T.solids.filter(s => s.kind !== 'rail' && !s.line).every(s => boxDist(s, ${d.x}, ${d.z}) > 2.2)`), `and 2.2 m or more clear of every prop and the hut`);
  const others = L.dispersed.filter(o => o !== d).map(o => Math.hypot(o.x - d.x, o.z - d.z));
  assert.ok(Math.min(...others) > 3.5 && Math.min(...others) < 7, `a dummy apart from the next, in lock range (${Math.min(...others).toFixed(1)} m)`);
}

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
