'use strict';
// Ember Isle's block-out (pass 437, js/levels/emberisle.js; docs/story/emberisle-progress.md): the island recipe's step 2
// held as data, and the door that reaches it. Counts printed, never pinned (VISION "no fixed limits"); held as relations:
// - the Wreck Throne's end sails here (tier 4 after tier 4's first; as Hook Rock's yard door led to Hushfall, pass 415);
// - the islands' foes grow as a trend (pass 417: the least-squares line through their counts rises);
// - a lantern right before the Kindling Tree (VISION: one before the boss always);
// - every fight place a spot with a way in and a scene stand point;
// - the fights grow toward the boss: the last fight before him the biggest crowd;
// - the island's rule is on (`heat`), with springs to stand in, and a spring in the Firekeeper's fight (her answer);
// - the caldera the widest place on the island: the tree's arena;
// - the level's script cheap to build, under Corvel's (recipe step 2).
// node tests/emberisle-blockout.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { engineContext, createSimulation } = require('../server/headless.cjs');

const ctx = engineContext();
const L = vm.runInContext("ALL_LEVELS.find(l => l.id === 'emberisle')", ctx);
assert.ok(L && L.story, 'Ember Isle is a Story level');
const door = vm.runInContext("(ALL_LEVELS.find(l => l.id === 'wreckthrone').story.doors || [])[0]", ctx);
assert.equal(door && door.to, 'emberisle', `the Wreck Throne's end sails to Ember Isle (it sails to "${door && door.to}")`);
const railed = [...L.rooms, ...L.ramps].filter(r => [].concat(Array.isArray(r.edges) ? r.edges : Object.values(r.edges || {})).includes('rail'));
assert.ok(railed.length > 5 && railed.every(r => r.railGuard >= 2), `every railed floor has a railGuard (${railed.filter(r => !(r.railGuard >= 2)).map(r => r.id).join(', ')})`);

const zones = L.gated, boss = zones[zones.length - 1], fights = zones.slice(0, -1);
const foes = fights.reduce((n, g) => n + g.enemies.length, 0);
const ids = ['corvel', 'mosshorn', 'hookrock', 'hushfall', 'frostgate', 'wreckthrone', 'emberisle'].filter(id => vm.runInContext(`ALL_LEVELS.some(l => l.id === '${id}')`, ctx));
const islands = ids.map(id => vm.runInContext(`ALL_LEVELS.find(l => l.id === '${id}')`, ctx));
const counts = islands.map(I => I.gated.filter(g => !g.enemies.some(m => m.enemy === I.story.boss)).reduce((n, g) => n + g.enemies.length, 0));
const mx = (counts.length - 1) / 2, my = counts.reduce((a, b) => a + b, 0) / counts.length;
const slope = counts.reduce((s, y, x) => s + (x - mx) * (y - my), 0) / counts.reduce((s, _, x) => s + (x - mx) ** 2, 0);
console.log(`foes by island: ${islands.map((I, k) => `${I.id} ${counts[k]}`).join(', ')} (trend ${slope >= 0 ? '+' : ''}${slope.toFixed(1)} an island)`);
assert.ok(slope > 0, `the islands' foes grow as a trend: ${counts.join(', ')}`);
assert.equal(boss.enemies[0].enemy, 'kindlingTree', 'the Kindling Tree is the last zone');
const sizes = fights.map(g => g.enemies.length);
assert.equal(Math.max(...sizes), sizes[sizes.length - 1], `the last fight before him the biggest crowd (${sizes.join(' ')})`);
const cps = zones.map((g, i) => g.lantern ? i : -1).filter(i => i >= 0);
assert.ok(cps.includes(zones.length - 2), `a lantern right before the boss (lanterns at ${cps.map(i => zones[i].id).join(', ')})`);
assert.equal(L.spots.length, zones.length, 'a spot per zone, the boss\'s last');
for (const [i, S] of L.spots.entries()) {
  assert.equal(`ei-${S.id}`, zones[i].id, `spot ${S.id} is zone ${zones[i].id}`);
  assert.ok(S.shot.every(Number.isFinite), `${S.id}: a scene stand point`);
}
// The island's rule: the ground answers stillness, and the springs are where it can't.
assert.ok(L.heat && L.heat.springs.length >= 3, `the rule is on, with springs to stand in (${L.heat.springs.length})`);
const inPoly = vm.runInContext('inPoly', ctx);
const pool = zones.find(g => g.enemies.some(m => m.enemy === 'eiKeeper'));
assert.ok(pool && L.heat.springs.some(S => inPoly(pool.trigger, S[0][0], S[0][1])), 'a spring in the Firekeeper\'s fight: the water that puts her out');
const span = o => { const xs = o.map(p => p[0]), zs = o.map(p => p[1]); return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...zs) - Math.min(...zs)); };
const caldera = L.rooms.find(R => R.id === 'caldera');
const places = L.rooms.filter(R => R.outline && !/^spring|^trail|^caldera/.test(R.id));
assert.ok(places.every(R => span(R.outline) < span(caldera.outline)), 'the caldera the widest place on the island');

// The data check (validateData, as at load) passes with the island in, and a simulation starts it.
const sim = createSimulation({ seed: 3 });
sim.start('level', 'emberisle');
const g = n => sim.inspect().Game.update.constructor('return ' + n)();
assert.equal(g('Game.level.id'), 'emberisle', 'the simulation plays Ember Isle');
assert.equal(g('Game.enemies.length'), foes + 1, 'every foe placed, and the tree');

// Cheap to build: the level's script, run again in the same context, under Corvel's.
const time = (file, name) => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'levels', file), 'utf8').replace(`const ${name} =`, 'globalThis.__x =')
    .replace(/^STORY_LEVELS\.push.*$/m, '').replace(/^const CORVEL_DOORS[\s\S]*$/m, '');
  vm.runInContext(src, ctx);
  const t = process.hrtime.bigint(); for (let i = 0; i < 10; i++) vm.runInContext(src, ctx);
  return Number(process.hrtime.bigint() - t) / 10 / 1e6;
};
const mine = time('emberisle.js', 'EMBERISLE'), corvel = time('corvel.js', 'CORVEL');
assert.ok(mine < corvel, `Ember Isle builds in ${mine.toFixed(1)} ms, Corvel in ${corvel.toFixed(1)} ms`);
console.log(`emberisle-blockout: ${foes} foes in ${fights.length} fights (${sizes.join(' ')}), ${L.heat.springs.length} springs, build ${mine.toFixed(1)} ms (Corvel ${corvel.toFixed(1)}): ok`);
