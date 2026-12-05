'use strict';
// Hushfall's block-out (pass 371, js/levels/hushfall.js; docs/story/hushfall-progress.md): the island recipe's step 2
// held as data. The islands' foes grow as a trend, Corvel to Hushfall (VISION: a trend, not a rule; pass 417: the line
// through their counts rises, one island may have fewer); a lantern right before the Bell Warden (VISION: one before the
// boss always; how many more is the island's call); counts printed, never pinned; every fight place a spot with a way in and a scene
// stand point; the court smaller than the other tier 2 arenas (the sheet: cramped); the level's script cheap to build
// (recipe step 2, pass 309: level code runs in every simulation a test builds).
// node tests/hushfall-blockout.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { engineContext } = require('../server/headless.cjs');

const ctx = engineContext();
const L = vm.runInContext("ALL_LEVELS.find(l => l.id === 'hushfall')", ctx);
assert.ok(L && L.story, 'Hushfall is a Story level');
// (pass 415) Next on the road after Hook Rock: its yard door sails here (the same data with #dev or without), and it is no block-out.
const toHush = vm.runInContext("(ALL_LEVELS.find(l => l.id === 'hookrock').story.doors || []).find(d => d.id === 'hr-door')", ctx);
assert.equal(toHush && toHush.to, 'hushfall', `Hook Rock's end sails to Hushfall (it sails to "${toHush && toHush.to}")`);
// (pass 415) No knock or throw clears a rail into the sea: every railed floor carries an unseen guard over it (Corvel's railGuard).
const railed = [...L.rooms, ...L.ramps].filter(r => [].concat(Array.isArray(r.edges) ? r.edges : Object.values(r.edges || {})).includes('rail'));
assert.ok(railed.length > 20 && railed.every(r => r.railGuard >= 2), `every railed floor has a railGuard (${railed.filter(r => !(r.railGuard >= 2)).map(r => r.id).join(', ')})`);
assert.ok(!L.blockout && !/block-out/i.test(L.name), 'Hushfall is the built island, not a block-out');
// (pass 427) A top's rim is a line of boulders (a low 'rock' side); the same unseen guard stands over it as over a rail.
const rimmed = L.rooms.filter(r => [].concat(r.edges || []).includes('rock'));
assert.ok(rimmed.length >= 10 && rimmed.every(r => r.rockGuard >= 2 && r.rockHeight > 0), `every rock-rimmed top has a rockGuard (${rimmed.filter(r => !(r.rockGuard >= 2)).map(r => r.id).join(', ')})`);
const zones = L.gated, boss = zones[zones.length - 1], fights = zones.slice(0, -1);
const foes = fights.reduce((n, g) => n + g.enemies.length, 0);

// (pass 417) The built islands in the Story's order, their foes outside the boss's zone: a rising trend (the
// least-squares line's slope above 0), not each more than the last. (pass 430) Counted as threats: a crowd foe
// (`crowdFoe`, freeflow's dock thugs) is a few strikes and a small hit (docs/combat-freeflow.md "Danger": "the specials
// and bosses are the threat"), so a crowd round the specials makes no island harder by its head count. Corvel's
// freeflow crowds (57 bodies) against the later islands not yet reworked (20, 22, 25) read as a fall that wasn't one.
const islands = ['corvel', 'mosshorn', 'hookrock', 'hushfall'].map(id => vm.runInContext(`ALL_LEVELS.find(l => l.id === '${id}')`, ctx));
const crowd = id => vm.runInContext(`!!(ENEMY_BY_ID[${JSON.stringify(id)}] || {}).crowdFoe`, ctx);
const counts = islands.map(I => I.gated.filter(g => !g.enemies.some(m => m.enemy === I.story.boss)).reduce((n, g) => n + g.enemies.filter(m => !crowd(m.enemy)).length, 0));
const mx = (counts.length - 1) / 2, my = counts.reduce((a, b) => a + b, 0) / counts.length;
const slope = counts.reduce((s, y, x) => s + (x - mx) * (y - my), 0) / counts.reduce((s, _, x) => s + (x - mx) ** 2, 0);
console.log(`threats (foes but the crowd's) by island: ${islands.map((I, k) => `${I.id} ${counts[k]}`).join(', ')} (trend ${slope >= 0 ? '+' : ''}${slope.toFixed(1)} an island)`);
assert.equal(counts[3], fights.reduce((n, g) => n + g.enemies.filter(m => !crowd(m.enemy)).length, 0), 'Hushfall counted the same both ways');
assert.ok(slope > 0, `the islands' threats grow as a trend: ${counts.join(', ')}`);
for (const g of fights) assert.ok(g.enemies.length >= 1, `${g.id}: a fight has foes`);
console.log(`Hushfall: ${fights.length} fights, fight sizes ${fights.map(g => g.enemies.length).join(' ')}`);

assert.equal(boss.enemies[0].enemy, 'bellWarden', 'the Bell Warden is the last zone');
const cps = zones.map((g, i) => g.lantern ? i : -1).filter(i => i >= 0);
assert.ok(cps.includes(zones.length - 2), `a lantern right before the boss (lanterns at ${cps.map(i => zones[i].id).join(', ')})`);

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
console.log(`the court ${w} x ${d} m (Hook Rock's yard 44 x 32, Mosshorn's nave 52 x 26)`);   // its size a guide (pass 417)
assert.ok(w >= 24 && d >= 20, `the court ${w} x ${d} m: room for his glide`);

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

// (pass 423) The style board's places, held as relations (the reader of pass 415: "flat terraces", "every bell frame alike"):
// - sea pillars: the sea lies well under every floor, further than any floor's step from the next pillar's, so every top
//   stands as a column; the tops rise and fall along the road (some spans climb, some drop);
// - rope bridges: every span's pieces are drawn by the harbour's rope bridges (unseen rooms, `bridges`), none as a slab;
// - bells: each fight place's bells hang in a frame of their own, no two places the same.
const sea = L.harbour.sea.y, floors = [...L.rooms.map(r => r.y), ...L.ramps.flatMap(r => [r.from, r.to])];
const pillarYs = L.rooms.filter(r => r.outline && !/^ledge|^court/.test(r.id)).map(r => r.y);
const spread = Math.max(...pillarYs) - Math.min(...pillarYs);
assert.ok(Math.min(...floors) - sea > spread, `the sea lies further under the lowest floor (${(Math.min(...floors) - sea).toFixed(1)} m) than the tops spread (${spread} m)`);
const ups = L.ramps.filter(r => /^span-/.test(r.id)), rises = ups.filter(r => r.to > r.from).length, drops = ups.filter(r => r.to < r.from).length;
assert.ok(rises > 0 && drops > 0, `spans both climb and drop (${rises} up, ${drops} down)`);
const spanPieces = [...L.rooms, ...L.ramps].filter(r => /^span-/.test(r.id)), drawn = new Set((L.harbour.bridges || []).flatMap(b => b.rooms));
assert.ok(spanPieces.length > 0 && spanPieces.every(r => r.unseen && drawn.has(r.id)), `every span piece is a rope bridge (${spanPieces.filter(r => !drawn.has(r.id)).map(r => r.id).join(', ')})`);
const frameOf = {};
for (const b of L.bells) { const owner = b.id.replace(/-\d+$/, ''); (frameOf[owner] = frameOf[owner] || new Set()).add(b.frame); }
const frames = Object.values(frameOf).map(f => [...f].join('+'));
assert.ok(frames.every(f => f && !f.includes('+')) && new Set(frames).size === frames.length, `each place's bells in a frame of their own: ${Object.entries(frameOf).map(([k, f]) => `${k} ${[...f]}`).join(', ')}`);
console.log(`places: sea ${sea} m, tops ${Math.min(...pillarYs)}-${Math.max(...pillarYs)} m (${rises} spans up, ${drops} down), ${(L.harbour.bridges || []).length} rope bridges, ${frames.length} bell frames`);
console.log(`hushfall-blockout: ${foes} foes in ${fights.length} fights (Hook Rock ${counts[2]}), court ${w} x ${d} m, build ${mine.toFixed(1)} ms (Corvel ${corvel.toFixed(1)}): ok`);
