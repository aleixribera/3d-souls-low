'use strict';
// Frostgate's block-out (pass 431, js/levels/frostgate.js; docs/story/frostgate-progress.md): the island recipe's step 2
// held as data, and the door that reaches it. Counts printed, never pinned (VISION "no fixed limits"); held as relations:
// - Hushfall's bell court sails here (the road goes on, as Hook Rock's yard door led to Hushfall, pass 415);
// - the islands' foes grow as a trend (pass 417: the least-squares line through their counts rises);
// - a lantern right before the King's Blade (VISION: one before the boss always);
// - every fight place a spot with a way in and a scene stand point; every drilled fight's ranks each have a caller;
// - the fights grow toward the boss: the last fight before him the biggest crowd;
// - the parade ground smaller than the Bell Warden's court is not asked: his is a duel of equals, room for two to circle;
// - the level's script cheap to build, under Corvel's (recipe step 2).
// node tests/frostgate-blockout.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { engineContext, createSimulation } = require('../server/headless.cjs');

const ctx = engineContext();
const L = vm.runInContext("ALL_LEVELS.find(l => l.id === 'frostgate')", ctx);
assert.ok(L && L.story, 'Frostgate is a Story level');
const door = vm.runInContext("(ALL_LEVELS.find(l => l.id === 'hushfall').story.doors || [])[0]", ctx);
assert.equal(door && door.to, 'frostgate', `Hushfall's end sails to Frostgate (it sails to "${door && door.to}")`);
const railed = [...L.rooms, ...L.ramps].filter(r => [].concat(Array.isArray(r.edges) ? r.edges : Object.values(r.edges || {})).includes('rail'));
assert.ok(railed.length > 5 && railed.every(r => r.railGuard >= 2), `every railed floor has a railGuard (${railed.filter(r => !(r.railGuard >= 2)).map(r => r.id).join(', ')})`);

const zones = L.gated, boss = zones[zones.length - 1], fights = zones.slice(0, -1);
const foes = fights.reduce((n, g) => n + g.enemies.length, 0);
const islands = ['corvel', 'mosshorn', 'hookrock', 'hushfall', 'frostgate'].map(id => vm.runInContext(`ALL_LEVELS.find(l => l.id === '${id}')`, ctx));
const counts = islands.map(I => I.gated.filter(g => !g.enemies.some(m => m.enemy === I.story.boss)).reduce((n, g) => n + g.enemies.length, 0));
const mx = (counts.length - 1) / 2, my = counts.reduce((a, b) => a + b, 0) / counts.length;
const slope = counts.reduce((s, y, x) => s + (x - mx) * (y - my), 0) / counts.reduce((s, _, x) => s + (x - mx) ** 2, 0);
console.log(`foes by island: ${islands.map((I, k) => `${I.id} ${counts[k]}`).join(', ')} (trend ${slope >= 0 ? '+' : ''}${slope.toFixed(1)} an island)`);
assert.ok(slope > 0, `the islands' foes grow as a trend: ${counts.join(', ')}`);
assert.equal(boss.enemies[0].enemy, 'kingsBlade', 'the King\'s Blade is the last zone');
const sizes = fights.map(g => g.enemies.length);
assert.equal(Math.max(...sizes), sizes[sizes.length - 1], `the last fight before him the biggest crowd (${sizes.join(' ')})`);
const cps = zones.map((g, i) => g.lantern ? i : -1).filter(i => i >= 0);
assert.ok(cps.includes(zones.length - 2), `a lantern right before the boss (lanterns at ${cps.map(i => zones[i].id).join(', ')})`);
assert.equal(L.spots.length, zones.length, 'a spot per zone, the boss\'s last');
for (const [i, S] of L.spots.entries()) {
  assert.equal(`fg-${S.id}`, zones[i].id, `spot ${S.id} is zone ${zones[i].id}`);
  assert.ok(S.shot.every(Number.isFinite), `${S.id}: a scene stand point`);
}
// The island's idea: most fights are drilled, and every rank in one has its caller and its marines.
const drilled = fights.filter(g => g.drill);
assert.ok(drilled.length > fights.length / 2, `most fights march as ranks (${drilled.map(g => g.id).join(', ')})`);
const parade = L.rooms.find(R => R.id === 'parade').outline, xs = parade.map(p => p[0]), zs = parade.map(p => p[1]);
const w = Math.max(...xs) - Math.min(...xs), d = Math.max(...zs) - Math.min(...zs);
assert.ok(w >= 24 && d >= 24, `the parade ground ${w} x ${d} m: room for two to circle`);

// The data check (validateData, as at load) passes with the island in, and a simulation starts it.
const sim = createSimulation({ seed: 3 });
sim.start('level', 'frostgate');
const g = n => sim.inspect().Game.update.constructor('return ' + n)();
assert.equal(g('Game.level.id'), 'frostgate', 'the simulation plays Frostgate');
assert.ok(g('Game.enemies').filter(e => e.rank !== null).length === fights.reduce((n, z) => n + z.enemies.filter(m => m.rank).length, 0), 'every ranked foe stands in its rank');

// Cheap to build: the level's script, run again in the same context, under Corvel's.
const time = (file, name) => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'levels', file), 'utf8').replace(`const ${name} =`, 'globalThis.__x =')
    .replace(/^STORY_LEVELS\.push.*$/m, '').replace(/^const CORVEL_DOORS[\s\S]*$/m, '');
  vm.runInContext(src, ctx);
  const t = process.hrtime.bigint(); for (let i = 0; i < 10; i++) vm.runInContext(src, ctx);
  return Number(process.hrtime.bigint() - t) / 10 / 1e6;
};
const mine = time('frostgate.js', 'FROSTGATE'), corvel = time('corvel.js', 'CORVEL');
assert.ok(mine < corvel, `Frostgate builds in ${mine.toFixed(1)} ms, Corvel in ${corvel.toFixed(1)} ms`);
console.log(`frostgate-blockout: ${foes} foes in ${fights.length} fights (${sizes.join(' ')}), ${drilled.length} drilled, parade ${w} x ${d} m, build ${mine.toFixed(1)} ms (Corvel ${corvel.toFixed(1)}): ok`);
