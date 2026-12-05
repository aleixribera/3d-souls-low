'use strict';
// Gust Strait's block-out (pass 432, js/levels/guststrait.js; docs/story/guststrait-progress.md): the island recipe's
// step 2 held as data. The islands' foes grow as a trend (a rising least-squares line, counts printed, never pinned); a
// lantern right before Ostrey; every fight place a spot with a way in; the wind on, its windmills standing in the water;
// every place's open side a kerb that holds the player and lets a thrown foe over (`railLets`), every walkway railed and
// guarded; the toll road climbs and drops; the level's script cheap to build (pass 309: level code runs in every
// simulation a test builds).
// node tests/guststrait-blockout.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { engineContext } = require('../server/headless.cjs');

const ctx = engineContext();
const L = vm.runInContext("ALL_LEVELS.find(l => l.id === 'guststrait')", ctx);
assert.ok(L && L.story && L.story.boss === 'ostrey', 'Gust Strait is a Story level, Ostrey its boss');
// (pass 432) Next on the road after Frostgate (tier 3, STORY.md): its end door sails here.
const fromFrost = vm.runInContext("((ALL_LEVELS.find(l => l.id === 'frostgate') || { story: {} }).story.doors || []).find(d => d.id === 'fg-door')", ctx);
assert.equal(fromFrost && fromFrost.to, 'guststrait', `Frostgate's end sails to Gust Strait (it sails to "${fromFrost && fromFrost.to}")`);
// and its own end sails on to the Wreck Throne (tier 4; pass 436's note: the tier-3 islands slot in before it)
assert.equal(((L.story.doors || [])[0] || {}).to, 'aurel', "Gust Strait's end sails on to Aurel, the tier's last (pass 433), which sails to the Wreck Throne");
const zones = L.gated, boss = zones[zones.length - 1], fights = zones.slice(0, -1);
const foes = fights.reduce((n, g) => n + g.enemies.length, 0);
// The built islands before it in the Story's order (Corvel left out: pass 426 made its fights freeflow crowds, a count of
// another kind), then Gust Strait.
const order = ['mosshorn', 'hookrock', 'hushfall', 'frostgate', 'guststrait'];
const islands = order.map(id => vm.runInContext(`ALL_LEVELS.find(l => l.id === '${id}' && l.story)`, ctx)).filter(Boolean);
const counts = islands.map(I => I.gated.filter(g => !g.enemies.some(m => m.enemy === I.story.boss)).reduce((n, g) => n + g.enemies.length, 0));
const mx = (counts.length - 1) / 2, my = counts.reduce((a, b) => a + b, 0) / counts.length;
const slope = counts.reduce((s, y, x) => s + (x - mx) * (y - my), 0) / counts.reduce((s, _, x) => s + (x - mx) ** 2, 0);
console.log(`foes by island: ${islands.map((I, k) => `${I.id} ${counts[k]}`).join(', ')} (trend ${slope >= 0 ? '+' : ''}${slope.toFixed(1)} an island)`);
assert.equal(counts[counts.length - 1], foes, 'Gust Strait counted the same both ways');
assert.ok(slope > 0, `the islands' foes grow as a trend: ${counts.join(', ')}`);
for (const g of fights) assert.ok(g.enemies.length >= 1 && g.way, `${g.id}: a fight has foes and its way on`);
const half = Math.floor(fights.length / 2), mean = a => a.reduce((n, g) => n + g.enemies.length, 0) / a.length;
assert.ok(mean(fights.slice(half)) > mean(fights.slice(0, half)), 'more at once the further you go');
console.log(`Gust Strait: ${fights.length} fights, fight sizes ${fights.map(g => g.enemies.length).join(' ')}`);
assert.equal(boss.enemies[0].enemy, 'ostrey', 'Ostrey is the last zone');
const cps = zones.map((g, i) => g.lantern ? i : -1).filter(i => i >= 0);
assert.ok(cps.includes(zones.length - 2), `a lantern right before the boss (lanterns at ${cps.map(i => zones[i].id).join(', ')})`);
assert.ok(fights.some(g => g.enemies.some(m => m.enemy === 'gsVane')), 'the Weathervane, the miniboss, holds a fight of his own');
// spots
assert.equal(L.spots.length, zones.length, 'every fight place a spot');
for (const S of L.spots) assert.ok(S.from && S.shot, `${S.id}: a way in and a scene stand point`);
// the wind and its mills
assert.ok(L.wind && L.wind.push > 0 && L.wind.fling > 0 && L.wind.mills.length > 0, `the wind blows, ${L.wind.mills.length} mills turn in it`);
const sea = L.harbour.sea.y;
const sim = require('../server/headless.cjs').createSimulation({ seed: 1 });
sim.start('level', 'guststrait');
const world = sim.inspect().Game.update.constructor('return world')(), floorAt = (x, z, y) => world.floorY(x, z, y);
for (const [x, z] of L.wind.mills) assert.ok(!Number.isFinite(floorAt(x, z, 20)) || floorAt(x, z, 20) <= sea + 0.01, `the mill at ${x}, ${z} stands in the water, off the road`);
// kerbs and rails
const places = L.rooms.filter(r => r.railLets);
assert.ok(places.length >= fights.length && places.every(r => r.railGuard >= 2), `every place's open side a kerb with its guard (${places.length} rooms)`);
const walks = L.ramps.filter(r => /^walk-/.test(r.id)).concat(L.rooms.filter(r => /^walk-/.test(r.id)));
assert.ok(walks.length > 0 && walks.every(r => r.railGuard >= 2 && !r.railLets), 'every walkway railed, its guard holding foes too');
const ys = L.rooms.filter(r => !/^walk-/.test(r.id)).map(r => r.y);
assert.ok(new Set(ys).size >= 3, `the road climbs and drops (${[...new Set(ys)].join(', ')} m)`);
// (pass 445) the wind's flags stand on the places' floors, never on a walkway (no body walks through a pole)
assert.ok(L.wind.flags.length >= fights.length, `flags at the places (${L.wind.flags.length})`);
for (const [x, z, y] of L.wind.flags) {
  assert.ok(Math.abs(floorAt(x, z, y + 1) - y) < 0.05, `a flag at (${x}, ${z}) stands on its place's floor`);
  const onWalk = walks.find(r => { const cx = (r.rect[0] + r.rect[1]) / 2, cz = (r.rect[2] + r.rect[3]) / 2, t = r.turn || 0, dx = x - cx, dz = z - cz;
    const u = dx * Math.cos(t) + dz * Math.sin(t), v = -dx * Math.sin(t) + dz * Math.cos(t); return Math.abs(u) <= (r.rect[1] - r.rect[0]) / 2 + 1 && Math.abs(v) <= (r.rect[3] - r.rect[2]) / 2 + 1; });
  assert.ok(!onWalk, `the flag at (${x}, ${z}) stands clear of walkway ${onWalk && onWalk.id}`);
}
// cheap to build
const time = (file, name) => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'levels', file), 'utf8').replace(/STORY_LEVELS\.push\([A-Z_]+\);?\s*$/, '');
  const t0 = process.hrtime.bigint(); for (let i = 0; i < 5; i++) vm.runInContext(`(() => { ${src}; return ${name}; })()`, ctx);
  return Number(process.hrtime.bigint() - t0) / 5e6;
};
const mine = time('guststrait.js', 'GUSTSTRAIT'), corvel = time('corvel.js', 'CORVEL');
assert.ok(mine < corvel, `Gust Strait builds in ${mine.toFixed(1)} ms, Corvel in ${corvel.toFixed(1)} ms`);
console.log('guststrait-blockout: ok');
