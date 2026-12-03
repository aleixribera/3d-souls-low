'use strict';
// What a run shows (pass 213, PLAN R3), each failing before its fix:
// 1. Two players' summons of one kind stand apart: two hounds called on one boss by holders side by side no longer
//    stand in one spot (CONFIG.abilities.summons.spread), and the call tells every browser its place (`spread`).
// 2. A release mid-week doesn't change that week's run: the board keeps the pool its first run met (across a restart),
//    and a week pinned to it draws only from it: a boss, modifier or ability added since is never met or offered, and a
//    pool the same as the release's draws the same run.
// 3. Where a weekly run placed: the board ranks a run among the week's other parties, all of them, not just the shown.
// (The held abilities in the HUD: the in-page test `held abilities`; the place on the end screen: tests/weekly.cjs.)
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createSimulation } = require('../server/headless.cjs');
const { createBoard } = require('../server/board.cjs');
const realm = sim => name => sim.inspect().Game.update.constructor('return ' + name)();

// ---- 1. Two hounds on one boss ------------------------------------------------------------------------------------
{
  const sim = createSimulation({ seed: 7 }), g = realm(sim);
  sim.start('arena', 'pillagerCaptain');
  const Player = g('Player'), PLAYER_DEF = g('PLAYER_DEF'), CONFIG = g('CONFIG'), summonStep = g('summonStep');
  const powers = g('abilityPowers'), e = sim.inspect().Game.enemies[0], said = [];
  g('events').on('abilityPower', ev => said.push(ev));
  powers.reset(); e.cooldown = 99;
  // Two holders a step apart on the same side of the boss: the old rule put both hounds in one spot.
  const holder = dx => { const p = new Player(PLAYER_DEF, e.x + dx, e.z + e.radius + 3, Math.PI, e.y); p.grantAbilities(['grave-hound']); return p; };
  const a = holder(-0.3), b = holder(0.3);
  powers.trigger('a', a, a.kit, 'press', { enemy: e, key: 'summon' });
  powers.trigger('b', b, b.kit, 'press', { enemy: e, key: 'summon' });
  for (let t = 0; t < 2; t += 1 / 60) powers.tick(1 / 60);
  const sa = powers.summonOf('a'), sb = powers.summonOf('b');
  assert.ok(sa && sb && sa.kind === 'hound' && sb.kind === 'hound', 'both hounds out');
  const apart = Math.hypot(sa.x - sb.x, sa.z - sb.z);
  assert.ok(apart > 1.5, `two holders' hounds stand apart (${apart.toFixed(2)} m)`);
  const calls = said.filter(d => d.then === 'hound' && !d.strike && !d.draw);
  assert.deepEqual(calls.map(d => d.spread), [0, CONFIG.abilities.summons.spread[1]], 'each call tells its place');
  // A renewed call keeps its place; the first holder's hound gone, a new holder takes the free one.
  powers.trigger('b', b, b.kit, 'press', { enemy: e, key: 'summon' });
  assert.equal(said.filter(d => d.then === 'hound' && !d.strike && !d.draw).at(-1).spread, CONFIG.abilities.summons.spread[1], 'a renewal keeps it');
  // A browser draws by the same rule: summonStep with the call's spread lands where the engine's hound stands.
  const drawn = { kind: 'hound', x: b.x, z: b.z, yaw: 0, spread: calls[1].spread };
  summonStep(drawn, e, b, 60);
  assert.ok(Math.hypot(drawn.x - sb.x, drawn.z - sb.z) < 0.05, 'the drawn hound stands where the engine\'s does');
  console.log(`1. two holders' hounds ${apart.toFixed(2)} m apart`);
}

// ---- 2. The week's pool -------------------------------------------------------------------------------------------
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'run-shows-')), file = path.join(dir, 'board.json'), week = () => '2026-W49';
  try {
    const old = { bosses: ['a', 'b'], modifiers: ['m'], abilities: ['x', 'y'] }, release = { bosses: ['a', 'b', 'c'], modifiers: ['m', 'n'], abilities: ['x', 'y', 'z'] };
    const first = createBoard({ file, weekOf: week });
    assert.deepEqual(first.pin('2026-W49', old), old, 'the week\'s first run keeps its pool');
    assert.deepEqual(first.pin('2026-W49', release), old, 'a later run gets the kept one');
    assert.deepEqual(createBoard({ file, weekOf: week }).pin('2026-W49', release), old, 'kept across a restart (a new release)');
    assert.equal(first.pin('2026-W48', release), null, 'only this week\'s');
    assert.deepEqual(first.current(), { week: '2026-W49', runs: [], kills: [] }, 'the pool is never sent with the board');
    assert.deepEqual(createBoard({ file, weekOf: () => '2026-W50' }).pin('2026-W50', release), release, 'a new week, a new pool');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }

  const sim = createSimulation({ seed: 3 }), run = sim.weeklyRun(Date.UTC(2026, 11, 3)), pool = sim.weekPool();
  const fights = n => Array.from({ length: n }, (_, i) => sim.calling(run, i)).map(f => [f.boss, ...f.partners, '|', ...f.modifiers].join(' '));
  const plain = fights(30);
  sim.pinWeek(run.week, pool);
  assert.deepEqual(fights(30), plain, 'pinned to this release\'s own pool, the run is the same');
  // A pool from before a release that added a boss and a modifier: the run never meets them.
  const [added] = pool.bosses.slice(-1), modifier = pool.modifiers.at(-1);
  sim.pinWeek(run.week, { ...pool, bosses: pool.bosses.slice(0, -1), modifiers: pool.modifiers.slice(0, -1) });
  const pinned = Array.from({ length: 40 }, (_, i) => sim.calling(run, i));
  assert.ok(pinned.every(f => f.boss !== added && !f.partners.includes(added)), `a boss added since (${added}) is never met`);
  assert.ok(pinned.every(f => !f.modifiers.includes(modifier)), `a modifier added since (${modifier}) never comes`);
  assert.ok(plain.some(f => f.split(' ').includes(added)) || plain.some(f => f.includes(modifier)), 'unpinned, the release\'s own are drawn');
  // An ability added since: never offered in that week's run.
  const late = pool.abilities.filter(id => !['iron-blood', 'keen-edge'].includes(id)).slice(-30);
  sim.pinWeek(run.week, { ...pool, abilities: pool.abilities.filter(id => !late.includes(id)) });
  const offers = [];
  for (let fight = 0; fight < 20; fight++) {
    sim.giveAbilities('solo', []); sim.offerAbilities(['solo'], false, 0, fight, false, sim.offerSeed(run, fight), sim.weekAbilities(run.week));
    offers.push(...sim.abilityOffer('solo'));
  }
  assert.ok(offers.length > 0 && offers.every(id => !late.includes(id)), 'abilities added since are never offered');
  assert.equal(sim.weekAbilities('2026-W01'), false, 'a week not pinned offers every ability');
  console.log('2. the week\'s pool kept and drawn from');
}

// ---- 3. Where a run placed ----------------------------------------------------------------------------------------
{
  const b = createBoard({ size: 3, weekOf: () => '2026-W49' });
  for (let i = 0; i < 6; i++) b.record('2026-W49', { names: ['P' + i], reached: 2 + i, time: 100, fights: [] });   // reached 2..7
  assert.deepEqual(b.placeOf('2026-W49', { names: ['New'], reached: 4, time: 90 }), { place: 4, of: 7 }, 'past the board\'s shown three');
  assert.deepEqual(b.placeOf('2026-W49', { names: ['New'], reached: 1, time: 90 }), { place: 7, of: 7 }, 'last');
  assert.deepEqual(b.placeOf('2026-W49', { names: ['P5'], reached: 3, time: 50 }), { place: 4, of: 6 }, 'its own party\'s best aside');
  assert.deepEqual(b.placeOf('2026-W49', { names: ['New'], reached: 5, time: 100 }), { place: 3, of: 7 }, 'a tie on fight and time: placed with it');
  assert.equal(b.placeOf('2026-W48', { names: ['New'], reached: 5, time: 1 }), null, 'only this week');
  assert.equal(b.current().runs.length, 3, 'the board still shows its three');
  console.log('3. a run placed among all the week\'s parties');
}
console.log('RUN SHOWS: summons apart, the week\'s pool kept, the place of a weekly run passed.');
