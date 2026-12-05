'use strict';
// Brassdeep's block-out (pass 446, js/levels/brassdeep.js; docs/story/brassdeep-progress.md): the island recipe's step 2
// held as data, and the door that reaches it. Counts printed, never pinned (VISION "no fixed limits"); held as relations:
// - Stormhold's end sails here (tier 5, STORY.md "The order");
// - the islands' foes grow as a trend, and Brassdeep has more fights and foes than Stormhold before it;
// - a lantern right before Hale and Harrow (VISION: one before the boss always), one more after the miniboss;
// - every foe on an air line with a partner (the island's rule), the sisters too, and every spot a way in and a stand point;
// - the fights grow toward the boss: the last fight before them the biggest crowd;
// - the great bell wider than any duel's floor: two sisters at once;
// - the town's pieces stand beside the walks, never on them;
// - the level's script cheap to build, under Corvel's (recipe step 2).
// node tests/brassdeep-blockout.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { engineContext, createSimulation } = require('../server/headless.cjs');

const ctx = engineContext();
const L = vm.runInContext("ALL_LEVELS.find(l => l.id === 'brassdeep')", ctx);
assert.ok(L && L.story && L.story.boss === 'hale', 'Brassdeep is a Story level, Hale (and Harrow) its boss');
const doors = vm.runInContext("ALL_LEVELS.filter(l => l.story && (l.story.doors || []).some(d => d.to === 'brassdeep')).map(l => l.id)", ctx);
assert.ok(doors.includes('stormhold'), `an earlier island's end sails here (from: ${doors.join(', ') || 'none'})`);
const railed = [...L.rooms, ...L.ramps].filter(r => [].concat(Array.isArray(r.edges) ? r.edges : Object.values(r.edges || {})).includes('rail'));
assert.ok(railed.length > 5 && railed.every(r => r.railGuard >= 2), `every railed floor has a railGuard (${railed.filter(r => !(r.railGuard >= 2)).map(r => r.id).join(', ')})`);

const zones = L.gated, boss = zones[zones.length - 1], fights = zones.slice(0, -1);
const foes = fights.reduce((n, g) => n + g.enemies.length, 0);
const ids = ['corvel', 'mosshorn', 'hookrock', 'hushfall', 'wreckthrone', 'emberisle', 'confettikey', 'stormhold', 'brassdeep'];
const islands = ids.map(id => vm.runInContext(`ALL_LEVELS.find(l => l.id === '${id}')`, ctx));
const counts = islands.map(I => I.gated.filter(g => !g.enemies.some(m => m.enemy === I.story.boss)).reduce((n, g) => n + g.enemies.length, 0));
const mx = (counts.length - 1) / 2, my = counts.reduce((a, b) => a + b, 0) / counts.length;
const slope = counts.reduce((s, y, x) => s + (x - mx) * (y - my), 0) / counts.reduce((s, _, x) => s + (x - mx) ** 2, 0);
console.log(`foes by island: ${islands.map((I, k) => `${I.id} ${counts[k]}`).join(', ')} (trend ${slope >= 0 ? '+' : ''}${slope.toFixed(1)} an island)`);
assert.ok(slope > 0, `the islands' foes grow as a trend: ${counts.join(', ')}`);
const wt = islands[ids.length - 2], before = counts[ids.length - 2];
assert.ok(foes > before && fights.length > wt.gated.length - 1, `more fights and foes than Stormhold (${fights.length} fights, ${foes} foes)`);
assert.equal(boss.enemies.map(m => m.enemy).sort().join(' '), 'hale harrow', 'Hale and Harrow are the last zone');
const sizes = fights.map(g => g.enemies.length);
assert.equal(Math.max(...sizes), sizes[sizes.length - 1], `the last fight before her the biggest crowd (${sizes.join(' ')})`);
const cps = zones.map((g, i) => g.lantern ? i : -1).filter(i => i >= 0);
assert.ok(cps.includes(zones.length - 2), `a lantern right before the boss (lanterns at ${cps.map(i => zones[i].id).join(', ')})`);
assert.ok(cps.length === 2 && Math.abs(cps[0] - (zones.length - 2) / 2) <= 1, `and the other in the middle of the road (at ${zones[cps[0]].id})`);
assert.ok(L.airline && zones.every(g => g.enemies.every(m => m.line && g.enemies.filter(o => o.line === m.line).length >= 2)), 'every foe, the sisters too, on an air line with a partner');
assert.equal(L.spots.length, zones.length, 'a spot per zone, the boss\'s last');
for (const [i, S] of L.spots.entries()) {
  assert.equal(`bd-${S.id}`, zones[i].id, `spot ${S.id} is zone ${zones[i].id}`);
  assert.ok(S.shot.every(Number.isFinite), `${S.id}: a scene stand point`);
}
const D = L.rooms.find(R => R.id === 'greatbell').outline, xs = D.map(p => p[0]), zs = D.map(p => p[1]);
const w = Math.max(...xs) - Math.min(...xs), d = Math.max(...zs) - Math.min(...zs);
const widest = ['frostgate', 'stormhold'].map(id => vm.runInContext(`ALL_LEVELS.find(l => l.id === '${id}')`, ctx)).map(I => {
  const R = I && I.rooms.find(R => R.id === (I.id === 'frostgate' ? 'parade' : 'deck')); return R ? Math.max(...R.outline.map(p => p[0])) - Math.min(...R.outline.map(p => p[0])) : 0; });
assert.ok(w > Math.max(...widest) && d > Math.max(...widest), `the great bell ${w.toFixed(0)} x ${d.toFixed(0)} m: room for two sisters at once, wider than the duels before (${widest.join(', ')} m)`);

// The town stands beside the walks, never on them (its pieces have no collision): each piece's footprint clear of every
// walked floor,.
const polyOf = R => R.outline || [[R.rect[0], R.rect[2]], [R.rect[1], R.rect[2]], [R.rect[1], R.rect[3]], [R.rect[0], R.rect[3]]];
const inside = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
const segD = (x, z, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - t * dx, z - az - t * dz); };
const clear = (x, z, r) => [...L.rooms, ...L.ramps].every(R => { const P = polyOf(R); return !inside(P, x, z) && P.every((p, i) => segD(x, z, p, P[(i + 1) % P.length]) >= r); });
const FOOT = { 'bd-pump': 2.2, 'bd-shack': 3.2, 'bd-spire': 4.2, 'bd-crane': 2.6, 'bd-bell': 2.6 };
const pieces = L.harbour.pieces;
assert.ok(pieces.filter(p => p[0] === 'bd-crane').length > 3 && pieces.some(p => p[0] === 'bd-bell') && pieces.some(p => p[0] === 'bd-spire') && pieces.some(p => p[0] === 'bd-greatbell'),
  'a salvage town: cranes, diving bells, the drowned spires, the great bell');
const onWalk = pieces.filter(([m, x, , z, , s = 1]) => FOOT[m] && !clear(x, z, FOOT[m] * s)).map(([m, x, , z]) => `${m} (${x}, ${z})`);
assert.equal(onWalk.length, 0, `the town's pieces stand off the walked floors: ${onWalk.join(', ')}`);

// The data check (validateData, as at load) passes with the island in, and a simulation starts it.
const sim = createSimulation({ seed: 3 });
sim.start('level', 'brassdeep');
const g = n => sim.inspect().Game.update.constructor('return ' + n)();
assert.equal(g('Game.level.id'), 'brassdeep', 'the simulation plays Brassdeep');
assert.equal(g('Game.enemies').length, foes + 2, 'every foe and the sisters stand in their places');

// Cheap to build: the level's script, run again in the same context, under Corvel's.
const time = (file, name) => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'levels', file), 'utf8').replace(`const ${name} =`, 'globalThis.__x =')
    .replace(/^STORY_LEVELS\.push.*$/m, '').replace(/^const CORVEL_DOORS[\s\S]*$/m, '');
  vm.runInContext(src, ctx);
  const t = process.hrtime.bigint(); for (let i = 0; i < 10; i++) vm.runInContext(src, ctx);
  return Number(process.hrtime.bigint() - t) / 10 / 1e6;
};
const mine = time('brassdeep.js', 'BRASSDEEP'), corvel = time('corvel.js', 'CORVEL');
assert.ok(mine < corvel, `Brassdeep builds in ${mine.toFixed(1)} ms, Corvel in ${corvel.toFixed(1)} ms`);
console.log(`brassdeep-blockout: ${foes} foes in ${fights.length} fights (${sizes.join(' ')}), bell ${w.toFixed(0)} x ${d.toFixed(0)} m, build ${mine.toFixed(1)} ms (Corvel ${corvel.toFixed(1)}): ok`);
