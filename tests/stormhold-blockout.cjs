'use strict';
// Stormhold's block-out (pass 441, js/levels/stormhold.js; docs/story/stormhold-progress.md): the island recipe's step 2
// held as data, and the door that reaches it. Counts printed, never pinned (VISION "no fixed limits"); held as relations:
// - Confetti Key's end sails here (tier 4 to tier 5, STORY.md "The order");
// - the islands' foes grow as a trend (pass 417: the least-squares line through their counts rises), and Stormhold has
//   more fights and foes than Confetti Key before it;
// - a lantern right before Mother Agathe (VISION: one before the boss always), one more in the middle of the road;
// - every fight is under the storm (the island's rule), and every spot has a way in and a scene stand point;
// - the fights grow toward the boss: the last fight before her the biggest crowd;
// - the level's script cheap to build, under Corvel's (recipe step 2).
// node tests/stormhold-blockout.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { engineContext, createSimulation } = require('../server/headless.cjs');

const ctx = engineContext();
const L = vm.runInContext("ALL_LEVELS.find(l => l.id === 'stormhold')", ctx);
assert.ok(L && L.story && L.story.boss === 'agathe', 'Stormhold is a Story level, Mother Agathe its boss');
const doors = vm.runInContext("ALL_LEVELS.filter(l => l.story && (l.story.doors || []).some(d => d.to === 'stormhold')).map(l => l.id)", ctx);
assert.ok(doors.includes('confettikey'), `an earlier island's end sails here (from: ${doors.join(', ') || 'none'})`);
const railed = [...L.rooms, ...L.ramps].filter(r => [].concat(Array.isArray(r.edges) ? r.edges : Object.values(r.edges || {})).includes('rail'));
assert.ok(railed.length > 5 && railed.every(r => r.railGuard >= 2), `every railed floor has a railGuard (${railed.filter(r => !(r.railGuard >= 2)).map(r => r.id).join(', ')})`);

const zones = L.gated, boss = zones[zones.length - 1], fights = zones.slice(0, -1);
const foes = fights.reduce((n, g) => n + g.enemies.length, 0);
const ids = ['corvel', 'mosshorn', 'hookrock', 'hushfall', 'wreckthrone', 'emberisle', 'confettikey', 'stormhold'];
const islands = ids.map(id => vm.runInContext(`ALL_LEVELS.find(l => l.id === '${id}')`, ctx));
const counts = islands.map(I => I.gated.filter(g => !g.enemies.some(m => m.enemy === I.story.boss)).reduce((n, g) => n + g.enemies.length, 0));
const mx = (counts.length - 1) / 2, my = counts.reduce((a, b) => a + b, 0) / counts.length;
const slope = counts.reduce((s, y, x) => s + (x - mx) * (y - my), 0) / counts.reduce((s, _, x) => s + (x - mx) ** 2, 0);
console.log(`foes by island: ${islands.map((I, k) => `${I.id} ${counts[k]}`).join(', ')} (trend ${slope >= 0 ? '+' : ''}${slope.toFixed(1)} an island)`);
assert.ok(slope > 0, `the islands' foes grow as a trend: ${counts.join(', ')}`);
const wt = islands[ids.length - 2], before = counts[ids.length - 2];
assert.ok(foes > before && fights.length > wt.gated.length - 1, `more fights and foes than Confetti Key (${fights.length} fights, ${foes} foes)`);
assert.equal(boss.enemies[0].enemy, 'agathe', 'Mother Agathe is the last zone');
const sizes = fights.map(g => g.enemies.length);
assert.equal(Math.max(...sizes), sizes[sizes.length - 1], `the last fight before her the biggest crowd (${sizes.join(' ')})`);
const cps = zones.map((g, i) => g.lantern ? i : -1).filter(i => i >= 0);
assert.ok(cps.includes(zones.length - 2), `a lantern right before the boss (lanterns at ${cps.map(i => zones[i].id).join(', ')})`);
assert.ok(cps.length === 2 && Math.abs(cps[0] - (zones.length - 2) / 2) <= 1, `and the other in the middle of the road (at ${zones[cps[0]].id})`);
assert.ok(zones.every(g => g.storm === true) && L.storm, 'every fight, hers too, under the storm');
assert.equal(L.spots.length, zones.length, 'a spot per zone, the boss\'s last');
for (const [i, S] of L.spots.entries()) {
  assert.equal(`sh-${S.id}`, zones[i].id, `spot ${S.id} is zone ${zones[i].id}`);
  assert.ok(S.shot.every(Number.isFinite), `${S.id}: a scene stand point`);
}
const D = L.rooms.find(R => R.id === 'deck').outline, xs = D.map(p => p[0]), zs = D.map(p => p[1]);
const w = Math.max(...xs) - Math.min(...xs), d = Math.max(...zs) - Math.min(...zs);
const fg = vm.runInContext("ALL_LEVELS.find(l => l.id === 'frostgate')", ctx), P = fg && fg.rooms.find(R => R.id === 'parade');
const pw = P ? Math.max(...P.outline.map(p => p[0])) - Math.min(...P.outline.map(p => p[0])) : 0;
assert.ok(w > pw && d >= 30, `the flensing deck ${w} x ${d} m: room for a 3.4 m matron's hook, wider than the King's Blade's duel (${pw} m)`);

// The village stands beside the walks, never on them (its pieces have no collision): each piece's footprint clear of every
// walked floor, and the lighthouse on the point.
const polyOf = R => R.outline || [[R.rect[0], R.rect[2]], [R.rect[1], R.rect[2]], [R.rect[1], R.rect[3]], [R.rect[0], R.rect[3]]];
const inside = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
const segD = (x, z, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - t * dx, z - az - t * dz); };
const clear = (x, z, r) => [...L.rooms, ...L.ramps].every(R => { const P = polyOf(R); return !inside(P, x, z) && P.every((p, i) => segD(x, z, p, P[(i + 1) % P.length]) >= r); });
const FOOT = { 'sh-house': 3.6, 'sh-rack': 2.4, 'sh-light': 3.4 };
const pieces = L.harbour.pieces;
assert.ok(pieces.filter(p => p[0] === 'sh-house').length > 10 && pieces.some(p => p[0] === 'sh-light') && pieces.some(p => p[0] === 'sh-rack'), 'a village: houses on stilts, drying racks, the lighthouse');
for (const [m, x, , z] of pieces) assert.ok(clear(x, z, FOOT[m]), `${m} at (${x}, ${z}) stands off the walked floors`);

// The data check (validateData, as at load) passes with the island in, and a simulation starts it.
const sim = createSimulation({ seed: 3 });
sim.start('level', 'stormhold');
const g = n => sim.inspect().Game.update.constructor('return ' + n)();
assert.equal(g('Game.level.id'), 'stormhold', 'the simulation plays Stormhold');
assert.equal(g('Game.enemies').length, foes + 1, 'every foe and her stand in their places');

// Cheap to build: the level's script, run again in the same context, under Corvel's.
const time = (file, name) => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'levels', file), 'utf8').replace(`const ${name} =`, 'globalThis.__x =')
    .replace(/^STORY_LEVELS\.push.*$/m, '').replace(/^const CORVEL_DOORS[\s\S]*$/m, '');
  vm.runInContext(src, ctx);
  const t = process.hrtime.bigint(); for (let i = 0; i < 10; i++) vm.runInContext(src, ctx);
  return Number(process.hrtime.bigint() - t) / 10 / 1e6;
};
const mine = time('stormhold.js', 'STORMHOLD'), corvel = time('corvel.js', 'CORVEL');
assert.ok(mine < corvel, `Stormhold builds in ${mine.toFixed(1)} ms, Corvel in ${corvel.toFixed(1)} ms`);
console.log(`stormhold-blockout: ${foes} foes in ${fights.length} fights (${sizes.join(' ')}), deck ${w} x ${d} m, build ${mine.toFixed(1)} ms (Corvel ${corvel.toFixed(1)}): ok`);
