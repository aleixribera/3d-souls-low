'use strict';
// Starspire's block-out (pass 447, js/levels/starspire.js; docs/story/starspire-progress.md): the island recipe's step 2
// held as data, and the door that reaches it. Counts printed, never pinned (VISION "no fixed limits"); held as relations:
// - the last tier's end (Stormhold's pier) sails here;
// - the islands' foes grow as a trend, and the finale outgrows every island before it;
// - the climb goes up: every fight higher than the one before, Gemini's gallery the peak;
// - a lantern right before Gemini (VISION: one before the boss always);
// - every fight place a spot with a way in and a scene stand point; most fights lit by a lamp, the miniboss by his own;
// - the fights grow toward her: the last fight before her the biggest crowd;
// - the level's script cheap to build, under Corvel's (recipe step 2).
// node tests/starspire-blockout.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { engineContext, createSimulation } = require('../server/headless.cjs');

const ctx = engineContext();
const L = vm.runInContext("ALL_LEVELS.find(l => l.id === 'starspire')", ctx);
assert.ok(L && L.story, 'Starspire is a Story level');
const door = vm.runInContext("(ALL_LEVELS.find(l => l.id === 'stormhold').story.doors || [])[0]", ctx);
const chain = [door && door.to];   // Stormhold's end sails on, through any tier-5 island chained in since, to Starspire
for (let i = 0; i < 4 && chain[chain.length - 1] !== 'starspire'; i++) {
  const next = vm.runInContext(`(ALL_LEVELS.find(l => l.id === '${chain[chain.length - 1]}') || { story: {} }).story`, ctx);
  chain.push(next && next.doors && next.doors[0] ? next.doors[0].to : null);
}
assert.equal(chain[chain.length - 1], 'starspire', `Stormhold's end sails on to Starspire (${chain.join(' -> ')})`);
const railed = [...L.rooms, ...L.ramps].filter(r => [].concat(Array.isArray(r.edges) ? r.edges : Object.values(r.edges || {})).includes('rail'));
assert.ok(railed.length > 5 && railed.every(r => r.railGuard >= 2), 'every railed floor has a railGuard');

const zones = L.gated, boss = zones[zones.length - 1], fights = zones.slice(0, -1);
assert.equal(boss.enemies[0].enemy, 'vesper', 'Gemini is the last zone');
const foes = fights.reduce((n, g) => n + g.enemies.length, 0);
const others = vm.runInContext("ALL_LEVELS.filter(l => l.story && l.gated && l.id !== 'starspire' && !/greybox|^story-|gull-rock/.test(l.id))", ctx);
const counts = others.map(I => [I.id, I.gated.filter(g => !g.enemies.some(m => m.enemy === I.story.boss)).reduce((n, g) => n + g.enemies.length, 0)]);
console.log(`foes by island: ${counts.map(([id, n]) => `${id} ${n}`).join(', ')}; starspire ${foes}`);
assert.ok(counts.every(([, n]) => foes > n), 'the finale has more foes than any island before it');
const ys = zones.map(g => g.floor);
assert.ok(ys.every((y, i) => i === 0 || y >= ys[i - 1]) && ys[ys.length - 1] === Math.max(...L.rooms.map(r => r.y)), `the climb goes up, her gallery the peak (${ys.join(' ')})`);
const sizes = fights.map(g => g.enemies.length);
assert.equal(Math.max(...sizes), sizes[sizes.length - 1], `the last fight before her the biggest crowd (${sizes.join(' ')})`);
const cps = zones.map((g, i) => g.lantern ? i : -1).filter(i => i >= 0);
assert.ok(cps.includes(zones.length - 2), 'a lantern right before Gemini');
assert.equal(L.spots.length, zones.length, 'a spot per zone, hers last');
for (const [i, S] of L.spots.entries()) {
  assert.equal(`ss-${S.id}`, zones[i].id, `spot ${S.id} is zone ${zones[i].id}`);
  assert.ok(S.shot.every(Number.isFinite), `${S.id}: a scene stand point`);
}
// The island's idea: every fight is glass under a light: a lamp of its own, or a carried one.
const carries = g => g.enemies.some(m => { const d = vm.runInContext(`ENEMY_BY_ID['${m.enemy}']`, ctx); return d && d.glass && d.glass.carry; });
assert.ok(fights.every(g => (g.lamps && g.lamps.length) || carries(g)), 'every fight turns under a lamp, or the Lamplighter\'s');
assert.ok(fights.every(g => g.enemies.every(m => vm.runInContext(`!!(ENEMY_BY_ID['${m.enemy}'] || {}).glass`, ctx))), 'every foe on the climb is a reflection');
const kinds = new Set(fights.flatMap(g => (g.lamps || []).map(Q => (Q.arc ? 'swing' : 'turn') + (Q.arms > 1 ? 'arms' : '')))), two = fights.filter(g => g.lamps && g.lamps.length > 1);
assert.ok(kinds.size >= 3 && two.length >= 1, `the lamps vary: ${[...kinds].join(', ')}; two crossing at ${two.map(g => g.id).join(', ')}`);
// Each lamp reaches its fight's centre and stands off its floor's middle (on a pillar at the edge).
for (const [i, g] of fights.entries()) for (const Q of g.lamps || []) {
  const S = L.spots[i], d = Math.hypot(Q.at[0] - S.at[0], Q.at[1] - S.at[1]);
  assert.ok(d < Q.reach && d > 4 && Q.y > g.floor + 3, `${g.id}: its lamp reaches its centre from its edge (${d.toFixed(1)} m of ${Q.reach})`);
}
// What the climb passes stands beside the walks, never on them (its pieces have no collision); an arch's two pillars
// stand clear either side of its stair. The lighthouse on the peak, past the gallery.
const polyOf = R => R.outline || [[R.rect[0], R.rect[2]], [R.rect[1], R.rect[2]], [R.rect[1], R.rect[3]], [R.rect[0], R.rect[3]]];
const inside = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
const segD = (x, z, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - t * dx, z - az - t * dz); };
const clear = (x, z, r) => [...L.rooms, ...L.ramps].every(R => { const P = polyOf(R); return !inside(P, x, z) && P.every((p, i) => segD(x, z, p, P[(i + 1) % P.length]) >= r); });
const FOOT = { 'ss-tower': 6.8, 'ss-dome': 7.4, 'ss-statue': 1.2, 'ss-prism': 1.3 };
const pieces = L.harbour.pieces;
assert.ok(pieces.some(p => p[0] === 'ss-tower') && pieces.some(p => p[0] === 'ss-dome') && pieces.filter(p => p[0] === 'ss-statue').length > 3, 'the lighthouse, the observatory, statues');
for (const [m, x, , z, yaw] of pieces) {
  if (m === 'ss-arch') for (const s of [-1, 1]) assert.ok(clear(x + Math.cos(yaw) * s * 6.2, z - Math.sin(yaw) * s * 6.2, 0.8), `the arch at (${x}, ${z}): its pillars off the floors`);
  else assert.ok(clear(x, z, FOOT[m]), `${m} at (${x}, ${z}) stands off the walked floors`);
}
const sim = createSimulation({ seed: 3 });
sim.start('level', 'starspire');
const g = n => sim.inspect().Game.update.constructor('return ' + n)();
assert.equal(g('Game.level.id'), 'starspire', 'the simulation plays Starspire');
assert.ok(g('lampLight.on(Game)'), 'its lamps turn in the simulation');
const time = (file, name) => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'levels', file), 'utf8').replace(`const ${name} =`, 'globalThis.__x =')
    .replace(/^STORY_LEVELS\.push.*$/m, '').replace(/^const CORVEL_DOORS[\s\S]*$/m, '');
  vm.runInContext(src, ctx);
  const t = process.hrtime.bigint(); for (let i = 0; i < 10; i++) vm.runInContext(src, ctx);
  return Number(process.hrtime.bigint() - t) / 10 / 1e6;
};
const mine = time('starspire.js', 'STARSPIRE'), corvel = time('corvel.js', 'CORVEL');
assert.ok(mine < corvel, `Starspire builds in ${mine.toFixed(1)} ms, Corvel in ${corvel.toFixed(1)} ms`);
console.log(`starspire-blockout: ${foes} foes in ${fights.length} fights (${sizes.join(' ')}), floors ${ys.join(' ')}, build ${mine.toFixed(1)} ms (Corvel ${corvel.toFixed(1)}): ok`);
