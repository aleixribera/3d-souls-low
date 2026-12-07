'use strict';
// The Wreck Throne's places (pass 459, tools/blender/wt_places.py, js/baked/wreckthrone-places.js; js/levels/wreckthrone.js
// `harbour.pieces`): a reader saw the decks as one plank corridor reused. Held as relations:
// - the kit's meshes face outward, each a prop's budget and about its size (tests/places-kit.cjs);
// - every deck on the road is furnished, and no two decks carry the same things (each reads as what she was);
// - what stands on a deck collides (a pillar of her room where it stands), and keeps clear of the gangplanks' landings,
//   the lanterns, where the crew stand and the way across; what does not collide (a lantern's pole flanking a landing,
//   an awning's canopy over head height) stands off the way too;
// - Aldric's throne and its mast collide, clear of his spawn, the way in and the door at the deck's back.
// node tests/wreckthrone-places.cjs
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { checkKit, checkPlaced, inPoly, segD } = require('./places-kit.cjs');
const { engineContext } = require('../server/headless.cjs');

const SIZE = {
  'wt-stove': [[1.8, 2.6], [3, 3.6], [1.3, 2]], 'wt-table': [[3, 3.8], [0.9, 1.3], [1.8, 2.4]], 'wt-hatch': [[3, 5], [1.5, 3.5], [3, 4.5]],
  'wt-cargo': [[2.5, 3.5], [1.5, 2.2], [1.8, 2.8]], 'wt-cots': [[4, 5], [0.8, 1.6], [1.8, 2.4]], 'wt-gun': [[2.2, 3.2], [1, 1.5], [2.6, 3.4]],
  'wt-pews': [[2.5, 3], [1, 1.3], [1.6, 2.2]], 'wt-altar': [[2.5, 3.5], [2.8, 3.4], [1.2, 2]], 'wt-sternhouse': [[8, 9.5], [4.5, 5.5], [5, 6]],
  'wt-capstan': [[3, 4], [1.1, 1.5], [3, 4]], 'wt-spars': [[7, 8.5], [0.5, 1.2], [2.5, 3.5]], 'wt-lamp': [[0.8, 1.3], [2.4, 2.8], [0.5, 0.9]],
  'wt-throne': [[3.4, 4.2], [6.5, 7.3], [2.8, 3.8]], 'wt-awning': [[5.5, 7], [2.8, 3.6], [4, 5.2]], 'wt-derrick': [[3, 4], [5.8, 6.4], [6, 7.5]], 'wt-mast': [[7.5, 8.5], [9, 10], [1, 1.8]], 'wt-ribs': [[4.6, 5.8], [3, 4.4], [7, 8]],
};
const { BAKED, out } = checkKit('wreckthrone-places.js', SIZE, 1200);
const ctx = engineContext();
const L = vm.runInContext("ALL_LEVELS.find(l => l.id === 'wreckthrone')", ctx);
checkPlaced(L, BAKED, Object.keys(SIZE));
const P = L.harbour.pieces, decks = L.harbour.ships.filter(S => S.room && S.wreck).map(S => L.rooms.find(R => R.id === S.room));
assert.ok(decks.length > 5, 'the road climbs its wrecks');

// every deck furnished, no two alike
const sets = decks.map(R => [...new Set(P.filter(p => p[2] === R.y && inPoly(R.outline, p[1], p[3]) || (p[0] === 'wt-sternhouse' && Math.abs(p[2] - R.y) < 0.01)).map(p => p[0]))].sort().join('+'));
decks.forEach((R, i) => assert.ok(sets[i].length > 0, `the ${R.id} deck is furnished`));
const twins = sets.filter((s, i) => sets.indexOf(s) !== i);
assert.equal(twins.length, 0, `no two decks carry the same things (${decks.map((R, i) => `${R.id}: ${sets[i]}`).join('; ')})`);

// clear of the way: the landings (each spot's way in; the next one's plank foot), lanterns, the crew, the walk
const spots = L.spots, zones = L.gated, walk = L.walk;
const REACH = { 'wt-spars': [3.4, 1.0], 'wt-table': [1.6, 0.8], 'wt-cots': [1.2, 1.1], 'wt-pews': [1.3, 0.8], 'wt-lamp': [0, 0.15], 'wt-awning': [0, 0], 'wt-derrick': [0, 0] };   // a lantern's pole, at a landing's side
const crowded = [];
decks.forEach((R, i) => {
  const S = spots[i], next = spots[i + 1], Z = zones[i];
  const marks = [S.from, ...(next && next.via ? next.via : [])], foes = Z.enemies.map(e => [e.spawn.x, e.spawn.z]);
  for (const p of P.filter(p => p[2] === R.y && inPoly(R.outline, p[1], p[3]))) {
    const pil = (R.pillars || []).find(q => Math.hypot(q[0] - p[1], q[1] - p[3]) < 0.01), [hl, w] = pil ? [0, pil[2] / 2] : (REACH[p[0]] || [0, 0.6]);
    const ax = Math.cos(p[4]), az = -Math.sin(p[4]);   // the piece's own x in the world
    for (const k of [-1, 0, 1]) {
      const x = p[1] + ax * hl * k, z = p[3] + az * hl * k;
      if (marks.some(([mx, mz]) => Math.hypot(mx - x, mz - z) < 3 + w)) crowded.push(`${p[0]} on the ${R.id} by a landing`);
      if (Z.lantern && Math.hypot(Z.lantern.x - x, Z.lantern.z - z) < 2 + w) crowded.push(`${p[0]} on the ${R.id} by its lantern`);
      if (foes.some(([fx, fz]) => Math.hypot(fx - x, fz - z) < 1 + w)) crowded.push(`${p[0]} on the ${R.id} on a foe`);
      for (let j = 0; j + 1 < walk.length; j++) if (Math.abs(walk[j][2] - R.y) < 0.5 && Math.abs(walk[j + 1][2] - R.y) < 0.5 && segD(x, z, walk[j], walk[j + 1]) < 1.5 + w) crowded.push(`${p[0]} on the ${R.id} on the way`);
    }
    if (['wt-stove', 'wt-hatch', 'wt-cargo', 'wt-gun', 'wt-altar', 'wt-capstan'].includes(p[0])) assert.ok(pil, `${p[0]} on the ${R.id} collides (a pillar there)`);
  }
});
assert.equal(crowded.length, 0, `the furniture keeps clear: ${[...new Set(crowded)].join('; ')}`);

// the throne deck: his throne and mast collide; his spawn, the way in and the door stay clear
const T = L.rooms.find(R => R.id === 'throne'), boss = zones[zones.length - 1].enemies[0].spawn, door = L.story.doors[0];
for (const m of ['wt-throne', 'wt-mast']) {
  const p = P.find(p => p[0] === m);
  const q = T.pillars.find(q => Math.hypot(q[0] - p[1], q[1] - p[3]) < 0.01);
  assert.ok(q && T.unseenPillars, `${m} collides`);
  assert.ok(Math.hypot(boss.x - q[0], boss.z - q[1]) > q[2] / 2 + 2, `${m} stands clear of Aldric's spawn`);
  assert.ok(Math.hypot(door.x - q[0], door.z - q[1]) > q[2] / 2 + 1.5, `${m} stands clear of the door`);
}
console.log(`wreckthrone-places: ${out.join(', ')} tris; ${P.length} placed; ${decks.length} decks furnished, none alike; clear of the way: ok`);
