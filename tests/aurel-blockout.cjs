'use strict';
// Aurel's block-out (pass 433, js/levels/aurel.js; docs/story/aurel-progress.md): the island recipe's step 2 held as
// data. Hushfall's end sails here (tier 3); the islands' foes grow as a trend (counts printed, never pinned); two lanterns,
// the last right before Hollis; every fight place a spot with a way in and a scene stand point, each keyed in
// AUREL_FOES; the gilt's data and its wash pools on a floor; the baked houses current; the script cheap to build.
// node tests/aurel-blockout.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), { execFileSync } = require('node:child_process');
const { engineContext } = require('../server/headless.cjs');

const ctx = engineContext();
const L = vm.runInContext("ALL_LEVELS.find(l => l.id === 'aurel')", ctx);
assert.ok(L && L.story && L.story.boss === 'hollis', 'Aurel is a Story level, Hollis its boss');
assert.ok(!L.blockout && !/block-out/i.test(L.name), 'Aurel is an island of the road, not a block-out');
const toAurel = vm.runInContext("(ALL_LEVELS.find(l => l.id === 'guststrait').story.doors || []).map(d => d.to)", ctx);
assert.ok(toAurel.includes('aurel'), `Gust Strait's end sails to Aurel (tier 3: Frostgate, Gust Strait, Aurel) (it sails to ${toAurel.join(', ')})`);
assert.ok(L.story.doors.every(d => vm.runInContext(`ALL_LEVELS.some(l => l.id === '${d.to}')`, ctx)), 'Aurel\'s own door leads to a level');

const railed = [...L.rooms, ...L.ramps].filter(r => [].concat(Array.isArray(r.edges) ? r.edges : Object.values(r.edges || {})).includes('rail'));
assert.ok(railed.length > 0 && railed.every(r => r.railGuard >= 2), 'every railed floor has a railGuard');

const zones = L.gated, boss = zones[zones.length - 1], fights = zones.slice(0, -1);
assert.equal(boss.enemies.length, 1);
assert.equal(boss.enemies[0].enemy, 'hollis', 'Hollis is the last zone');
const foes = fights.reduce((n, g) => n + g.enemies.length, 0);
const islands = ['corvel', 'mosshorn', 'hookrock', 'hushfall', 'aurel'].map(id => vm.runInContext(`ALL_LEVELS.find(l => l.id === '${id}')`, ctx));
const counts = islands.map(I => I.gated.filter(g => !g.enemies.some(m => m.enemy === I.story.boss)).reduce((n, g) => n + g.enemies.length, 0));
// (recipe step 1, "It grows") more foes than any island of the tier before (tier 2); Corvel, the first island, is
// counted for the record (freeflow's crowds made it the biggest; pass 426).
console.log(`foes by island: ${islands.map((I, k) => `${I.id} ${counts[k]}`).join(', ')}`);
assert.ok(counts[4] > Math.max(...counts.slice(1, 4)), `Aurel's foes outnumber tier 2's: ${counts.join(', ')}`);
for (const g of fights) assert.ok(g.enemies.length >= 1, `${g.id}: a fight has foes`);

const cps = zones.map((g, i) => g.lantern ? i : -1).filter(i => i >= 0);
assert.equal(cps.length, 2, 'two lanterns (story.twoCheckpoints)');
assert.ok(cps.includes(zones.length - 2), `a lantern right before Hollis (lanterns at ${cps.map(i => zones[i].id).join(', ')})`);

assert.equal(L.spots.length, zones.length, 'a spot per zone, the boss\'s last');
const F = vm.runInContext('AUREL_FOES', ctx);
for (const [i, S] of L.spots.entries()) {
  assert.equal(`au-${S.id}`, zones[i].id, `spot ${S.id} is zone ${zones[i].id}`);
  assert.ok(S.shot.every(Number.isFinite), `${S.id}: a scene stand point`);
  if (i < fights.length) assert.ok(F[S.id] && F[S.id].foes.length, `${S.id}: its foes in AUREL_FOES`);
}
// Every foe kind on the island fights in it, and each its own way (no two the same moves).
const kinds = [...new Set(fights.flatMap(g => g.enemies.map(e => e.enemy)))];
const defs = kinds.map(k => vm.runInContext(`ENEMY_BY_ID['${k}']`, ctx));
assert.ok(defs.every(Boolean), 'every kind defined');
assert.equal(new Set(defs.map(d => JSON.stringify(d.moves || {}))).size, defs.length, `each kind moves its own way: ${kinds.join(', ')}`);
for (const d of defs) for (const a of d.attacks) assert.ok(a.signal === 'blue' || a.signal === 'red', `${d.id} ${a.id}: signals blue or red`);

// The gilt: on, and its water where the player can wade.
const G = L.gilt;
assert.ok(G && G.lock < G.build && G.wash.length >= 1, 'the gilt is on, its hold shorter than its build');
const onFloor = w => [...L.rooms].some(R => R.outline ? vm.runInContext(`inPoly(${JSON.stringify(R.outline)}, ${w.x}, ${w.z})`, ctx) : false);
for (const w of G.wash) assert.ok(onFloor(w), `the pool at ${w.x}, ${w.z} stands on a floor`);
assert.ok(G.wash.some(w => Math.hypot(w.x - boss.enemies[0].spawn.x, w.z - boss.enemies[0].spawn.z) < 30), 'water in Hollis\'s court');

// The baked houses match the layout.
execFileSync(process.execPath, [path.join(__dirname, '..', 'tools', 'aurel-houses.cjs'), '--check'], { stdio: 'inherit' });

// Cheap to build: the level's script, run again in the same context, under Corvel's.
const time = (file, name) => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'levels', file), 'utf8').replace(`const ${name} =`, 'globalThis.__x =')
    .replace(/^STORY_LEVELS\.push.*$/m, '').replace(/^const CORVEL_DOORS[\s\S]*$/m, '');
  vm.runInContext(src, ctx);
  const t = process.hrtime.bigint(); for (let i = 0; i < 10; i++) vm.runInContext(src, ctx);
  return Number(process.hrtime.bigint() - t) / 10 / 1e6;
};
const mine = time('aurel.js', 'AUREL'), corvel = time('corvel.js', 'CORVEL');
assert.ok(mine < corvel, `Aurel builds in ${mine.toFixed(1)} ms, Corvel in ${corvel.toFixed(1)} ms`);
console.log(`aurel-blockout: ${foes} foes in ${fights.length} fights, ${L.houses.length} houses, build ${mine.toFixed(1)} ms (Corvel ${corvel.toFixed(1)}): ok`);
