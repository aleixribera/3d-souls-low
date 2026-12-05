'use strict';
// The Wreck Throne's block-out and its rule (pass 436, js/levels/wreckthrone.js; docs/story/wreckthrone-progress.md):
// the island recipe's step 2 held as data, and "nothing stays down" held in the shared simulation.
// - The islands' foes grow as a trend (VISION: a trend, not a rule); a lantern right before Aldric; every fight place a
//   spot with a way in and a scene stand point; the throne deck the widest floor; the road climbs the stack (each wreck
//   higher than the last); the level's script cheap to build (pass 309).
// - A crewman beaten to nothing falls mending (alive, his fight not won), stands again with part of his bar unless a blow
//   lands on him while he lies there; a blow there finishes him for good; crew nearer the throne mend sooner; the
//   Surgeon walks to the fallen and stands them up early, and a blow on him breaks it off. Aldric never mends.
// node tests/wreckthrone-blockout.cjs
require('./low-priority.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { engineContext, createSimulation } = require('../server/headless.cjs');

const ctx = engineContext();
const L = vm.runInContext("ALL_LEVELS.find(l => l.id === 'wreckthrone')", ctx);
assert.ok(L && L.story, 'the Wreck Throne is a Story level');
// The door: the last built island before it on the road (tier 3) sails here (as pass 415 did Hook Rock's): Frostgate's
// end, or, once a later tier-3 island lands after Frostgate (pass 432's Gust Strait), that island's end.
const toWreck = vm.runInContext("['aurel', 'guststrait', 'frostgate'].map(id => ALL_LEVELS.find(l => l.id === id && l.story)).filter(Boolean).flatMap(l => l.story.doors || []).find(d => d.to === 'wreckthrone')", ctx);
assert.ok(toWreck, "a tier-3 island's end sails to the Wreck Throne");
const zones = L.gated, boss = zones[zones.length - 1], fights = zones.slice(0, -1);
assert.equal(boss.enemies[0].enemy, L.story.boss, 'Aldric is the last zone');
assert.ok(!boss.enemies[0].rise, 'Aldric never mends');
const foes = fights.reduce((n, g) => n + g.enemies.length, 0);
for (const g of fights) assert.ok(g.enemies.length >= 1, `${g.id}: a fight has foes`);

// The built islands in the Story's order after Corvel, their foes outside the boss's zone: a rising trend. (Corvel, the
// home island, was reworked into thug crowds for freeflow in pass 426 and stands apart; the trend is the road from it.)
const order = ['mosshorn', 'hookrock', 'hushfall', 'frostgate', 'wreckthrone'];
const islands = order.map(id => vm.runInContext(`ALL_LEVELS.find(l => l.id === '${id}')`, ctx)).filter(Boolean);
const counts = islands.map(I => I.gated.filter(g => !g.enemies.some(m => m.enemy === I.story.boss)).reduce((n, g) => n + g.enemies.length, 0));
const mx = (counts.length - 1) / 2, my = counts.reduce((a, b) => a + b, 0) / counts.length;
const slope = counts.reduce((s, y, x) => s + (x - mx) * (y - my), 0) / counts.reduce((s, _, x) => s + (x - mx) ** 2, 0);
console.log(`foes by island: ${islands.map((I, k) => `${I.id} ${counts[k]}`).join(', ')} (trend ${slope >= 0 ? '+' : ''}${slope.toFixed(1)} an island)`);
assert.ok(slope > 0, `the islands' foes grow as a trend: ${counts.join(', ')}`);
// (its crew rise again unless finished, so a body here is worth more than one that stays down: its count is printed, not held)
console.log(`the Wreck Throne: ${fights.length} fights, fight sizes ${fights.map(g => g.enemies.length).join(' ')}`);

const cps = zones.map((g, i) => g.lantern ? i : -1).filter(i => i >= 0);
assert.ok(cps.includes(zones.length - 2), `a lantern right before the boss (lanterns at ${cps.map(i => zones[i].id).join(', ')})`);
assert.equal(L.spots.length, zones.length, 'a spot per zone, the boss\'s last');
const F = vm.runInContext('WRECKTHRONE_FOES', ctx);
for (const [i, S] of L.spots.entries()) {
  assert.equal(`wt-${S.id}`, zones[i].id, `spot ${S.id} is zone ${zones[i].id}`);
  assert.ok(S.shot.every(Number.isFinite), `${S.id}: a scene stand point`);
  if (i < fights.length) assert.ok(F[S.id] && F[S.id].foes.length, `${S.id}: its foes`);
}
// The rule as data: every crewman mends but the Surgeon, and the climb mends sooner (never slower than the wreck below).
const mendT = fights.map(g => Math.max(0, ...g.enemies.filter(m => m.rise).map(m => m.rise.time)));
for (const g of fights) for (const m of g.enemies) assert.ok(m.rise || /Surgeon/.test(m.enemy), `${g.id} ${m.enemy}: mends`);
for (let i = 1; i < mendT.length; i++) assert.ok(mendT[i] <= mendT[i - 1], `${fights[i].id}: crew mend no slower than ${fights[i - 1].id}'s (${mendT[i]} s, ${mendT[i - 1]} s)`);
assert.ok(mendT[mendT.length - 1] < mendT[0], 'crew near the throne mend sooner than at the surf');
// The road climbs the stack; the throne the widest floor.
const deck = id => L.rooms.find(r => r.id === id);
const throne = L.rooms.find(r => r.id === 'throne'), area = o => Math.abs(o.reduce((s, p, i) => { const q = o[(i + 1) % o.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
const decks = L.rooms.filter(r => r.unseen && r.outline && r.id !== 'throne');
assert.ok(decks.every(r => area(r.outline) < area(throne.outline)), `the throne deck the widest floor on the road (${area(throne.outline).toFixed(0)} m2, the biggest wreck ${Math.max(...decks.map(r => area(r.outline))).toFixed(0)})`);
const wrecks = L.rooms.filter(r => r.unseen && r.outline && r.id !== 'throne').sort((a, b) => a.y - b.y);
assert.ok(wrecks.length >= fights.length && throne.y > Math.max(...wrecks.map(r => r.y)), `the road climbs to the throne (${wrecks.map(r => r.y).join(' ')} then ${throne.y})`);

// Cheap to build: the level's script, run again in the same context, well under Corvel's.
const time = (file, name) => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'levels', file), 'utf8').replace(`const ${name} =`, 'globalThis.__x =')
    .replace(/^STORY_LEVELS\.push.*$/m, '').replace(/^const CORVEL_DOORS[\s\S]*$/m, '');
  vm.runInContext(src, ctx);
  const t = process.hrtime.bigint(); for (let i = 0; i < 10; i++) vm.runInContext(src, ctx);
  return Number(process.hrtime.bigint() - t) / 10 / 1e6;
};
const mine = time('wreckthrone.js', 'WRECKTHRONE'), corvel = time('corvel.js', 'CORVEL');
assert.ok(mine < corvel, `the Wreck Throne builds in ${mine.toFixed(1)} ms, Corvel in ${corvel.toFixed(1)} ms`);

// ---- the rule in the simulation ----
{
  const sim = createSimulation({ seed: 436 }), g = n => sim.inspect().Game.update.constructor('return ' + n)();
  sim.start('arena', 'labDart');
  const PLAYER_DEF = g('PLAYER_DEF'), ES = g('ES'), Enemy = g('Enemy'), ENEMY_BY_ID = g('ENEMY_BY_ID'), crowd = g('crowd'), Player = g('Player');
  const DT = 1 / 60, blow = { damage: 10, knock: 1 };
  const P = new Player(PLAYER_DEF, 0, -26, 0);
  const foe = (id, x, z, rise) => new Enemy(ENEMY_BY_ID[id], { x, y: 0, z, yaw: 0, behavior: 'arena', notice: 60, rise });
  const run = (list, secs, each = () => {}) => { crowd.reset(); crowd.enemies = list; crowd.forLevel = null; for (let t = 0; t < secs; t += DT) { for (const e of list) if (e.alive()) e.update(DT, P); if (each(t) === true) return t; } return null; };
  const rise = fights[0].enemies.find(m => m.rise).rise;

  // Left alone, he stands again with part of his bar.
  const a = foe('wtDeckhand', 0, 0, rise);
  a.deplete();
  assert.ok(a.alive() && a.mending && a.state === ES.STAGGER, 'beaten to nothing, he falls mending, alive');
  const up = run([a], rise.time + 1, () => !a.mending);
  assert.ok(up !== null && Math.abs(up - rise.time) < 0.2, `he stands after his mend (${up && up.toFixed(2)} s, rise ${rise.time} s)`);
  assert.equal(a.hp, Math.round(a.def.hp * rise.hp), 'with part of his bar back');
  // A blow while he lies there finishes him.
  a.deplete(); assert.ok(a.mending, 'down again');
  run([a], 0.5);
  const res = a.takeHit(blow, P);
  assert.ok(res.died && !a.alive() && !a.mending, 'a blow on the fallen finishes him');
  run([a], rise.time + 1);
  assert.ok(!a.alive(), 'and he stays down');

  // The Surgeon walks to the fallen and stands him up long before his own mend.
  const slow = { time: 12, hp: rise.hp };
  const b = foe('wtDeckhand', 7, 0, slow), s = foe('wtSurgeon', 0, 9);
  b.kin = s.kin = [b, s];
  run([b, s], 1);   // the Surgeon wakes
  b.deplete();
  const raised = run([b, s], slow.time, () => !b.mending);
  assert.ok(raised !== null && raised < slow.time / 2, `the Surgeon raises the fallen early (${raised && raised.toFixed(2)} s of a ${slow.time} s mend)`);
  // A blow on the Surgeon breaks the raising off.
  const c = foe('wtDeckhand', 7, 0, slow), s2 = foe('wtSurgeon', 0, 9);
  c.kin = s2.kin = [c, s2];
  run([c, s2], 1); c.deplete();
  let struck = 0;
  const raised2 = run([c, s2], slow.time, t => { if (s2.raiseT > s2.def.moves.raise.time * 0.6 && struck < 6) { s2.takeHit(blow, P); s2.hp = s2.def.hp; struck++; } return !c.mending; });
  assert.ok(struck > 0, 'the Surgeon was struck as he raised');
  assert.ok(raised2 === null || raised2 > raised + 1, `struck, his raising breaks off (${raised2 && raised2.toFixed(2)} s against ${raised.toFixed(2)} s)`);
  // (review, pass 436) A body finished as he kneels over it: the next one starts its own raising, none of the first's carried over.
  {
    const A = foe('wtDeckhand', 6, 0, slow), B = foe('wtDeckhand', 7.2, 0.8, slow), s3 = foe('wtSurgeon', 0, 9);
    A.kin = B.kin = s3.kin = [A, B, s3];
    run([A, B, s3], 1); A.deplete();
    run([A, B, s3], slow.time, () => s3.raiseT > s3.def.moves.raise.time * 0.8);
    B.x = s3.x + 0.6; B.z = s3.z; B.deplete(); A.takeHit(blow, P);   // the player finishes A just before it is raised; B falls at his side
    const t = run([A, B, s3], slow.time, () => !B.mending);
    assert.ok(t !== null && t > s3.def.moves.raise.time * 0.5, `the next body is raised in a raising of its own (${t && t.toFixed(2)} s)`);
  }
  // Aldric never mends.
  const k = foe(L.story.boss, 0, 0, null); k.hp = 1; k.takeHit({ damage: 99999, knock: 1 }, P);
  assert.ok(!k.mending, 'Aldric never falls mending');
  // (pass 436, fresh-play's falls) a foe landing on the player by a deck's rail shoves him along the deck, never over it into
  // the sea (js/combat.js separatePair: a big shove goes in rail-thick steps, each collided).
  {
    sim.start('level', 'wreckthrone');
    const world = g('world'), separateBodies = g('separateBodies');
    let over = 0, tries = 0;
    for (const r of L.rooms.filter(r => r.outline && r.unseen)) {
      const o = r.outline, n = o.length; let cx = 0, cz = 0; for (const p of o) { cx += p[0] / n; cz += p[1] / n; }
      for (let i = 0; i < n; i++) {
        const a = o[i], b = o[(i + 1) % n], ex = (a[0] + b[0]) / 2, ez = (a[1] + b[1]) / 2, d = Math.hypot(ex - cx, ez - cz), ux = (ex - cx) / d, uz = (ez - cz) / d;
        const sx = ex - ux * 0.9, sz = ez - uz * 0.9, p = new Player(PLAYER_DEF, sx, sz, 0, world.floorY(sx, sz, r.y + 1));
        if (Math.abs(p.y - r.y) > 0.5) continue;
        p.ctl = new Proxy({}, { get: () => () => false }); p.update(DT, { x: 0, z: 0, has: false }, [], null);
        const e = new Enemy(ENEMY_BY_ID.wtTopman, { x: sx - ux * 0.15, y: p.y, z: sz - uz * 0.15, yaw: 0, behavior: 'arena' });
        tries++; separateBodies(p, [e]);
        let low = p.y; for (let s = 0; s < 60; s++) { p.update(DT, { x: 0, z: 0, has: false }, [], null); low = Math.min(low, p.y); }
        if (low < r.y - 4.5) over++;
      }
    }
    assert.ok(tries > 100 && over === 0, `a foe landing on the player by a rail never shoves him overboard (${over} of ${tries})`);
  }
  console.log(`the rule: mends in ${rise.time} s to ${Math.round(rise.hp * 100)}% bar; raised by the Surgeon in ${raised.toFixed(1)} s`);
}
console.log(`wreckthrone-blockout: ${foes} foes in ${fights.length} fights, build ${mine.toFixed(1)} ms (Corvel ${corvel.toFixed(1)}): ok`);
