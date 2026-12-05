'use strict';
// Confetti Key's block-out (pass 440, js/levels/confettikey.js; docs/story/confettikey-progress.md): the island recipe's
// step 2 held as data, and the door that reaches it. Counts printed, never pinned (VISION "no fixed limits"); held as
// relations:
// - an earlier island's end sails here (the road goes on), and its own end sails on;
// - the islands' foes grow as a trend (pass 417: the least-squares line through their counts rises);
// - a lantern right before Oswin (VISION: one before the boss always);
// - every fight a procession: a route that starts on its floor and ends inside its own arch, off the player's way on;
// - the fights grow toward the boss: the last before him the biggest crowd; the stage has places for a band;
// - the stage is bigger than the King's Blade's parade ground (Oswin towers; his is a duel of equals);
// - the level's script cheap to build, under Corvel's (recipe step 2).
// node tests/confettikey-blockout.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { engineContext, createSimulation } = require('../server/headless.cjs');

const ctx = engineContext();
const L = vm.runInContext("ALL_LEVELS.find(l => l.id === 'confettikey')", ctx);
assert.ok(L && L.story, 'Confetti Key is a Story level');
const from = vm.runInContext("ALL_LEVELS.filter(l => l.story && (l.story.doors || []).some(d => d.to === 'confettikey')).map(l => l.id)", ctx);
assert.ok(from.length >= 1 && !from.includes('confettikey'), `an earlier island's end sails here (${from.join(', ') || 'none'})`);
assert.ok((L.story.doors || []).length === 1 && L.story.doors[0].to !== 'confettikey', 'its own end sails on');

const zones = L.gated, boss = zones[zones.length - 1], fights = zones.slice(0, -1);
const foes = fights.reduce((n, g) => n + g.enemies.length, 0);
const islands = ['corvel', 'mosshorn', 'hookrock', 'hushfall', 'frostgate', 'confettikey'].map(id => vm.runInContext(`ALL_LEVELS.find(l => l.id === '${id}')`, ctx));
const counts = islands.map(I => I.gated.filter(g => !g.enemies.some(m => m.enemy === I.story.boss)).reduce((n, g) => n + g.enemies.length, 0));
const mx = (counts.length - 1) / 2, my = counts.reduce((a, b) => a + b, 0) / counts.length;
const slope = counts.reduce((s, y, x) => s + (x - mx) * (y - my), 0) / counts.reduce((s, _, x) => s + (x - mx) ** 2, 0);
console.log(`foes by island: ${islands.map((I, k) => `${I.id} ${counts[k]}`).join(', ')} (trend ${slope >= 0 ? '+' : ''}${slope.toFixed(1)} an island)`);
assert.ok(slope > 0, `the islands' foes grow as a trend: ${counts.join(', ')}`);
assert.equal(boss.enemies[0].enemy, 'oswin', 'Oswin is the last zone');
const band = boss.enemies.filter(m => m.band);
assert.ok(band.length >= 4, `his stage has places for a band (${band.length})`);
const sizes = fights.map(g => g.enemies.length);
assert.equal(Math.max(...sizes), sizes[sizes.length - 1], `the last fight before him the biggest crowd (${sizes.join(' ')})`);
const cps = zones.map((g, i) => g.lantern ? i : -1).filter(i => i >= 0);
assert.ok(cps.includes(zones.length - 2), `a lantern right before the boss (lanterns at ${cps.map(i => zones[i].id).join(', ')})`);
assert.equal(L.spots.length, zones.length, 'a spot per zone, the boss\'s last');
for (const [i, S] of L.spots.entries()) {
  assert.equal(`ck-${S.id}`, zones[i].id, `spot ${S.id} is zone ${zones[i].id}`);
  assert.ok(S.shot.every(Number.isFinite), `${S.id}: a scene stand point`);
}

// The island's idea: every fight a procession, its route on its floor, ending inside its own arch.
const inPoly = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
const roomAt = (x, z, y) => L.rooms.find(R => Math.abs(R.y - y) < 0.01 && (R.outline ? inPoly(R.outline, x, z) : x >= R.rect[0] && x <= R.rect[1] && z >= R.rect[2] && z <= R.rect[3]));
for (const g of fights) {
  assert.ok(g.parade && g.parade.path.length >= 2, `${g.id}: a procession`);
  const P = g.parade.path, a = roomAt(P[0][0], P[0][1], g.floor), b = roomAt(P[P.length - 1][0], P[P.length - 1][1], g.floor);
  assert.ok(a, `${g.id}: its route starts on its floor`);
  assert.ok(b && /-arch$/.test(b.id), `${g.id}: its route ends inside an arch (${b && b.id})`);
  assert.ok(!(g.way && roomAt(g.way.x, g.way.z, g.floor) === b), `${g.id}: its arch is not the player's way on`);
}
const stage = L.rooms.find(R => R.id === 'stage').outline, parade = vm.runInContext("ALL_LEVELS.find(l => l.id === 'frostgate')", ctx).rooms.find(R => R.id === 'parade').outline;
const area = P => Math.abs(P.reduce((s, p, i) => s + p[0] * P[(i + 1) % P.length][1] - P[(i + 1) % P.length][0] * p[1], 0) / 2);
assert.ok(area(stage) > area(parade), `the stage (${area(stage).toFixed(0)} m2) bigger than the King's Blade's parade ground (${area(parade).toFixed(0)} m2)`);

// The data check (validateData, as at load) passes with the island in, and a simulation starts it.
const sim = createSimulation({ seed: 3 });
sim.start('level', 'confettikey');
const g = n => sim.inspect().Game.update.constructor('return ' + n)();
assert.equal(g('Game.level.id'), 'confettikey', 'the simulation plays Confetti Key');
assert.equal(g('Game.enemies').length, foes + 1, 'every parader stands at its place, Oswin alone on his stage');

// Cheap to build: the level's script, run again in the same context, under Corvel's.
const time = (file, name) => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'levels', file), 'utf8').replace(`const ${name} =`, 'globalThis.__x =')
    .replace(/^STORY_LEVELS\.push.*$/m, '').replace(/^const CORVEL_DOORS[\s\S]*$/m, '');
  vm.runInContext(src, ctx);
  const t = process.hrtime.bigint(); for (let i = 0; i < 10; i++) vm.runInContext(src, ctx);
  return Number(process.hrtime.bigint() - t) / 10 / 1e6;
};
const mine = time('confettikey.js', 'CONFETTIKEY'), corvel = time('corvel.js', 'CORVEL');
assert.ok(mine < corvel, `Confetti Key builds in ${mine.toFixed(1)} ms, Corvel in ${corvel.toFixed(1)} ms`);
console.log(`confettikey-blockout: ${foes} foes in ${fights.length} processions (${sizes.join(' ')}), band ${band.length}, stage ${area(stage).toFixed(0)} m2, from ${from.join(', ')}, build ${mine.toFixed(1)} ms (Corvel ${corvel.toFixed(1)}): ok`);
