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
const cps = zones.map((g, i) => g.lantern ? i : -1).filter(i => i >= 0);
assert.equal(cps.length, 2, 'two lanterns (the checkpoints, pass 409)');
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
// (pass 391) Leaving a span at a slant crosses onto the pillar: from each span's mouth (1 m back on it, centre and either
// half), a walk 30 or 50 degrees off its line reaches 5 m on (the rails once ran to the pillar's rim, a V that held it).
{
  const { createSimulation } = require('../server/headless.cjs');
  const sim = createSimulation({ seed: 7 }), g = n => sim.inspect().Game.update.constructor('return ' + n)();
  sim.start('level', 'hushfall');
  const world = g('world'), Player = g('Player'), PLAYER_DEF = g('PLAYER_DEF'), H = g('HUSHFALL'), held = [];
  for (const r of H.rooms.filter(r => /^span-.*-land[AB]$/.test(r.id))) {
    const [x0, x1, z0, z1] = r.rect, k = /landA$/.test(r.id) ? 1 : -1, ux = Math.cos(r.turn) * k, uz = Math.sin(r.turn) * k;   // u: from the pillar out along the span
    const mx = (x0 + x1) / 2 + ux * 1.75, mz = (z0 + z1) / 2 + uz * 1.75, half = (z1 - z0) / 2 - 3 - 1;   // the mouth; the span's half width, less a body
    for (const off of [-0.5, 0, 0.5]) for (const ang of [-50, -30, 30, 50]) {
      const sx = mx + ux * 1 - uz * off * half, sz = mz + uz * 1 + ux * off * half, a = Math.atan2(-uz, -ux) + ang * Math.PI / 180, dx = Math.cos(a), dz = Math.sin(a);
      const p = new Player(PLAYER_DEF, sx, sz, 0, world.floorY(sx, sz, r.y + 1)); p.ctl = new Proxy({}, { get: () => () => false });
      for (let i = 0; i < 90; i++) p.update(1 / 60, { x: dx, z: dz, has: true }, [], null);
      const went = (p.x - sx) * dx + (p.z - sz) * dz;
      if (went < 5) held.push(`${r.id} ${off} ${ang}: ${went.toFixed(1)} m`);
    }
  }
  assert.ok(H.rooms.filter(r => /^span-.*-land[AB]$/.test(r.id)).length === 18, 'a landing at each end of the nine spans');
  assert.deepEqual(held, [], 'a walk leaving a span at a slant is never held at its mouth');
}

console.log(`hushfall-blockout: ${foes} foes in ${fights.length} fights (Hook Rock ${before}), court ${w} x ${d} m, build ${mine.toFixed(1)} ms (Corvel ${corvel.toFixed(1)}): ok`);
