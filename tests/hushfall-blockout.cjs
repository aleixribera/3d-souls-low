'use strict';
// Hushfall's block-out (pass 371, js/levels/hushfall.js; docs/story/hushfall-progress.md): the island recipe's step 2
// held as data. It grows (VISION: more foes in all than the island before it, Hook Rock, whether built or still its
// sheet); two checkpoints, the last right before the Bell Warden; every fight place a spot with a way in and a scene
// stand point; the court smaller than the other tier 2 arenas (the sheet: cramped); the level's script cheap to build
// (recipe step 2, pass 309: level code runs in every simulation a test builds).
// node tests/hushfall-blockout.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { engineContext } = require('../server/headless.cjs');

const ctx = engineContext();
const L = vm.runInContext("ALL_LEVELS.find(l => l.id === 'hushfall')", ctx);
assert.ok(L && L.story, 'Hushfall is a Story level');
const zones = L.gated, boss = zones[zones.length - 1], fights = zones.slice(0, -1);
const foes = fights.reduce((n, g) => n + g.enemies.length, 0);

// Hook Rock, the island before it: its built level if there is one, else its sheet's count.
const hook = vm.runInContext("ALL_LEVELS.find(l => /hook/i.test(l.id) && l.story && l.gated.length > 2)", ctx);
const sheet = fs.readFileSync(path.join(__dirname, '..', 'docs', 'islands', 'hookrock', 'sheet.md'), 'utf8').match(/(\d+) foes\*\*/);
const before = hook ? hook.gated.slice(0, -1).reduce((n, g) => n + g.enemies.length, 0) : sheet ? Number(sheet[1]) : 21;
assert.ok(foes > before, `Hushfall has more foes (${foes}) than Hook Rock (${before})`);
for (const g of fights) assert.ok(g.enemies.length >= 1 && g.enemies.length <= 3, `${g.id}: a fight of 1 to 3`);
assert.ok(fights.filter(g => g.enemies.length === 3).length <= 2, 'at most two fights of 3');

assert.equal(boss.enemies[0].enemy, 'bellWarden', 'the Bell Warden is the last zone');
assert.equal(L.story.twoCheckpoints, true);
const cps = zones.map((g, i) => g.checkpoint ? i : -1).filter(i => i >= 0);
assert.equal(cps.length, 2, 'two checkpoints');
assert.equal(cps[1], zones.length - 2, 'the second right before the boss');
assert.ok(cps[0] >= 3 && cps[0] <= zones.length - 5, 'the first mid-level');

// Every fight place a spot: the way in, a scene's stand point; the foes' file keys them all.
assert.equal(L.spots.length, zones.length, 'a spot per zone, the boss\'s last');
const F = vm.runInContext('HUSHFALL_FOES', ctx);
for (const [i, S] of L.spots.entries()) {
  assert.equal(`hf-${S.id}`, zones[i].id, `spot ${S.id} is zone ${zones[i].id}`);
  assert.ok(S.shot.every(Number.isFinite), `${S.id}: a scene stand point`);
  if (i < fights.length) assert.ok(F[S.id] && ['prayer', 'asleep', 'chase', 'open'].includes(F[S.id].start), `${S.id}: its foes and how the fight starts`);
}
// The noise rule needs somewhere to act: each place within earshot of the next (sheet, "Noise is the island's rule").
for (let i = 1; i < fights.length; i++) {
  const a = L.spots[i - 1].at, b = L.spots[i].at, d = Math.hypot(a[0] - b[0], a[1] - b[1]);
  assert.ok(d <= 90, `${L.spots[i - 1].id} to ${L.spots[i].id}: ${d.toFixed(0)} m, within earshot`);
}

// The court: smaller than the tier 2 arenas before it (Hook Rock's yard 44 x 32, Mosshorn's nave 52 x 26), and the
// boss on its floor.
const court = L.rooms.find(R => R.id === 'court').outline, xs = court.map(p => p[0]), zs = court.map(p => p[1]);
const w = Math.max(...xs) - Math.min(...xs), d = Math.max(...zs) - Math.min(...zs);
assert.ok(w * d < 44 * 32 && w >= 24 && d >= 20, `the court ${w} x ${d} m: cramped, but room for his glide`);

// Cheap to build: the level's script, run again in the same context, well under Corvel's.
const time = (file, name) => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'levels', file), 'utf8').replace(`const ${name} =`, 'globalThis.__x =')
    .replace(/^STORY_LEVELS\.push.*$/m, '').replace(/^const CORVEL_DOORS[\s\S]*$/m, '');
  vm.runInContext(src, ctx);
  const t = process.hrtime.bigint(); for (let i = 0; i < 10; i++) vm.runInContext(src, ctx);
  return Number(process.hrtime.bigint() - t) / 10 / 1e6;
};
const mine = time('hushfall.js', 'HUSHFALL'), corvel = time('corvel.js', 'CORVEL');
assert.ok(mine < corvel, `Hushfall builds in ${mine.toFixed(1)} ms, Corvel in ${corvel.toFixed(1)} ms`);
console.log(`hushfall-blockout: ${foes} foes in ${fights.length} fights (Hook Rock ${before}), court ${w} x ${d} m, build ${mine.toFixed(1)} ms (Corvel ${corvel.toFixed(1)}): ok`);
