'use strict';
// Bellbrawl's block-out (pass 444, js/levels/bellbrawl.js; docs/story/bellbrawl-progress.md): the island recipe's step 2
// held as data, and the door that reaches it. Counts printed, never pinned (VISION "no fixed limits"); held as relations:
// - Brassdeep's end sails here (tier 5, STORY.md "The order"; pass 444 chained Bellbrawl between it and Starspire);
// - the islands' foes grow as a trend (pass 417): Bellbrawl more foes than Brassdeep before it, fewer than Starspire, the finale;
// - a lantern right before the Ringer (VISION: one before the boss always), one more after the miniboss;
// - every fight is in a ring (the island's rule), no two rings the same shape, and every spot has a scene stand point;
// - the fights grow toward the boss: the last fight before her the biggest crowd;
// - the champion's ring holds her chain's circle, and her deck is wider than the ring (she steps over the ropes at half);
// - the level's script cheap to build, under Corvel's (recipe step 2).
// node tests/bellbrawl-blockout.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { engineContext, createSimulation } = require('../server/headless.cjs');

const ctx = engineContext();
const L = vm.runInContext("ALL_LEVELS.find(l => l.id === 'bellbrawl')", ctx);
assert.ok(L && L.story && L.story.boss === 'ringer', 'Bellbrawl is a Story level, the Ringer its boss');
const doors = vm.runInContext("ALL_LEVELS.filter(l => l.story && (l.story.doors || []).some(d => d.to === 'bellbrawl')).map(l => l.id)", ctx);
assert.ok(doors.includes('brassdeep'), `an earlier island's end sails here (from: ${doors.join(', ') || 'none'})`);
const railed = [...L.rooms, ...L.ramps].filter(r => [].concat(Array.isArray(r.edges) ? r.edges : Object.values(r.edges || {})).includes('rail'));
assert.ok(railed.length > 5 && railed.every(r => r.railGuard >= 2), `every railed floor has a railGuard (${railed.filter(r => !(r.railGuard >= 2)).map(r => r.id).join(', ')})`);

const zones = L.gated, boss = zones[zones.length - 1], fights = zones.slice(0, -1);
const foes = fights.reduce((n, g) => n + g.enemies.length, 0);
const ids = ['corvel', 'mosshorn', 'hookrock', 'hushfall', 'wreckthrone', 'emberisle', 'confettikey', 'stormhold', 'brassdeep', 'bellbrawl'];
const islands = ids.map(id => vm.runInContext(`ALL_LEVELS.find(l => l.id === '${id}')`, ctx));
const counts = islands.map(I => I.gated.filter(g => !g.enemies.some(m => m.enemy === I.story.boss)).reduce((n, g) => n + g.enemies.length, 0));
const mx = (counts.length - 1) / 2, my = counts.reduce((a, b) => a + b, 0) / counts.length;
const slope = counts.reduce((s, y, x) => s + (x - mx) * (y - my), 0) / counts.reduce((s, _, x) => s + (x - mx) ** 2, 0);
console.log(`foes by island: ${islands.map((I, k) => `${I.id} ${counts[k]}`).join(', ')} (trend ${slope >= 0 ? '+' : ''}${slope.toFixed(1)} an island)`);
assert.ok(slope > 0, `the islands' foes grow as a trend: ${counts.join(', ')}`);
const wt = islands[ids.length - 2], before = counts[ids.length - 2];
assert.ok(foes > before, `more foes than ${wt.id} before it (${foes} to ${before})`);
{ const F = vm.runInContext("ALL_LEVELS.find(l => l.id === 'starspire')", ctx), n = F.gated.filter(g => !g.enemies.some(m => m.enemy === F.story.boss)).reduce((k, g) => k + g.enemies.length, 0);
  assert.ok(foes < n && fights.length >= F.gated.length - 1, `fewer foes than Starspire, the finale, in as many fights (${foes} to ${n}, ${fights.length} fights)`); }
assert.equal(boss.enemies[0].enemy, 'ringer', 'the Ringer is the last zone');
const sizes = fights.map(g => g.enemies.length);
assert.equal(Math.max(...sizes), sizes[sizes.length - 1], `the last fight before her the biggest crowd (${sizes.join(' ')})`);
const cps = zones.map((g, i) => g.lantern ? i : -1).filter(i => i >= 0);
assert.ok(cps.includes(zones.length - 2), `a lantern right before the boss (lanterns at ${cps.map(i => zones[i].id).join(', ')})`);
assert.ok(cps.some(i => zones[i].enemies.some(m => m.enemy === 'bbCannonball')), 'and one after the miniboss');
assert.ok(zones.every(g => g.ring) && L.ringRopes, 'every fight, hers too, in a ring');
// No two rings alike: corners and proportions differ (a square, eight sides, five, a hull, an L, a triangle ...).
const outlineOf = g => typeof g.ring === 'string' ? L.rooms.find(R => R.id === g.ring).outline : g.ring;
const shapeOf = P => { const xs = P.map(p => p[0]), zs = P.map(p => p[1]), w = Math.max(...xs) - Math.min(...xs), d = Math.max(...zs) - Math.min(...zs); return `${P.length}:${(Math.max(w, d) / Math.min(w, d)).toFixed(1)}:${Math.round(w * d / 50)}`; };
const shapes = zones.map(g => shapeOf(outlineOf(g)));
assert.equal(new Set(shapes).size, shapes.length, `no two rings the same shape and size (${shapes.join(' ')})`);
assert.equal(L.spots.length, zones.length, 'a spot per zone, the boss\'s last');
for (const [i, S] of L.spots.entries()) {
  assert.equal(`bb-${S.id}`, zones[i].id, `spot ${S.id} is zone ${zones[i].id}`);
  assert.ok(S.shot.every(Number.isFinite), `${S.id}: a scene stand point`);
}
// The champion's ring: her chain's circle inside its ropes, and her deck wider than the ring all round (at half she steps
// over the ropes: there is somewhere to go).
const RINGER = vm.runInContext("ENEMY_BY_ID.ringer", ctx), tether = RINGER.phases.chained.tether, sp = boss.enemies[0].spawn;
const RP = boss.ring, rx = RP.map(p => p[0]), rz = RP.map(p => p[1]);
assert.ok(sp.x - tether > Math.min(...rx) && sp.x + tether < Math.max(...rx) && sp.z - tether > Math.min(...rz) && sp.z + tether < Math.max(...rz), `her chain's circle (${tether} m) inside the ropes`);
const D = L.rooms.find(R => R.id === 'champ').outline, xs = D.map(p => p[0]), zs = D.map(p => p[1]);
const w = Math.max(...xs) - Math.min(...xs), d = Math.max(...zs) - Math.min(...zs), rw = Math.max(...rx) - Math.min(...rx), rd = Math.max(...rz) - Math.min(...rz);
assert.ok(w > rw + 8 && d > rd + 4, `the champion's deck ${w.toFixed(0)} x ${d.toFixed(0)} m round a ring of ${rw} x ${rd} m`);

// The town stands beside the decks, never on them (its pieces have no collision): each piece's footprint clear of every
// walked floor; each place its own (stalls, the pavilion, the stoves, the drum, lanterns), and the bell gantry over the
// champion's ring, its two posts outside the ropes and solid (pillars of her deck).
{
  const polyOf = R => R.outline || [[R.rect[0], R.rect[2]], [R.rect[1], R.rect[2]], [R.rect[1], R.rect[3]], [R.rect[0], R.rect[3]]];
  const inside = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
  const segD = (x, z, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - t * dx, z - az - t * dz); };
  const clear = (x, z, r) => [...L.rooms, ...L.ramps].every(R => { const P = polyOf(R); return !inside(P, x, z) && P.every((p, i) => segD(x, z, p, P[(i + 1) % P.length]) >= r); });
  const FOOT = { 'bb-lantern': 1.6, 'bb-stall': 2.6, 'bb-pavilion': 3.2, 'bb-stove': 2.8, 'bb-drum': 2.3 };
  const P = L.harbour.pieces, kinds = new Set(P.map(p => p[0]));
  for (const k of [...Object.keys(FOOT), 'bb-gantry']) assert.ok(kinds.has(k), `the town has its ${k}`);
  { const bad = P.filter(([m, x, , z]) => m !== 'bb-gantry' && !clear(x, z, FOOT[m])); assert.ok(!bad.length, `stand off the walked floors: ${bad.map(b => `${b[0]} (${b[1]}, ${b[3]})`).join(', ')}`); }
  const champ = L.rooms.find(r => r.id === 'champ'), ring = L.gated.find(z => z.id === 'bb-champ').ring;
  const G = P.find(p => p[0] === 'bb-gantry'), posts = champ.pillars.filter(([x, z]) => Math.abs(Math.hypot(G[1] - x, G[3] - z) - 6 * (G[5] || 1)) < 0.5);   // bb_places.py: its posts 12 m apart unscaled
  assert.ok(posts.length === 2 && posts.every(([x, z]) => !inside(ring, x, z) && inside(champ.outline, x, z)), "the gantry's posts stand on her deck, outside the ropes");
}

// The data check (validateData, as at load) passes with the island in, and a simulation starts it.
const sim = createSimulation({ seed: 3 });
sim.start('level', 'bellbrawl');
const g = n => sim.inspect().Game.update.constructor('return ' + n)();
assert.equal(g('Game.level.id'), 'bellbrawl', 'the simulation plays Bellbrawl');
assert.equal(g('Game.enemies').length, foes + 1, 'every foe and her stand in their places');

// Cheap to build: the level's script, run again in the same context, under Corvel's.
const time = (file, name) => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'levels', file), 'utf8').replace(`const ${name} =`, 'globalThis.__x =')
    .replace(/^STORY_LEVELS\.push.*$/m, '').replace(/^const CORVEL_DOORS[\s\S]*$/m, '');
  vm.runInContext(src, ctx);
  const t = process.hrtime.bigint(); for (let i = 0; i < 10; i++) vm.runInContext(src, ctx);
  return Number(process.hrtime.bigint() - t) / 10 / 1e6;
};
const mine = time('bellbrawl.js', 'BELLBRAWL'), corvel = time('corvel.js', 'CORVEL');
assert.ok(mine < corvel, `Bellbrawl builds in ${mine.toFixed(1)} ms, Corvel in ${corvel.toFixed(1)} ms`);
console.log(`bellbrawl-blockout: ${foes} foes in ${fights.length} fights (${sizes.join(' ')}), deck ${w.toFixed(0)} x ${d.toFixed(0)} m, build ${mine.toFixed(1)} ms (Corvel ${corvel.toFixed(1)}): ok`);
