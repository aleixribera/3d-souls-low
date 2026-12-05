'use strict';
// Gust Strait's wind (pass 432; js/wind.js, docs/story/guststrait-progress.md "The one big idea"), in the engine as the
// game and the server run it, on the island's own boards (the toll gate's deck, its long side a kerb over the water):
// - a gust pushes a player downwind, and never over the kerb: walked into it, with the gust behind him, he stays on the deck;
// - a foe on his feet is pushed and stopped at the brink too; the same foe loose (knocked down) in the gust goes over
//   the kerb into the water and dies there; a boss is never moved;
// - the Weathervane's horn turns the wind to blow from him at the one he faces, told through its wind-up;
// - the wind is told before it blows (a `tell` phase), and every gust ends in a calm; a level started again starts its
//   wind again from its first calm; its state is told often enough for a browser joining mid-gust (the lobby sends it on);
// - (review, pass 432) the kerb lets a foe over only while he is loose, never a boss.
// node tests/guststrait-wind.cjs
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');

const sim = createSimulation({ seed: 3 }), g = n => sim.inspect().Game.update.constructor('return ' + n)();
sim.start('level', 'guststrait');
const world = g('world'), Player = g('Player'), PLAYER_DEF = g('PLAYER_DEF'), wind = g('wind'), Game = g('Game'), CONFIG = g('CONFIG');
const L = Game.level, Enemy = g('Enemy'), ENEMY_BY_ID = g('ENEMY_BY_ID'), ES = g('ES');
assert.equal(L.id, 'guststrait');
const STEP = 1 / 60;
// the toll gate's deck: its long side, across its turn, is a kerb over the water
const R = L.rooms.find(r => r.id === 'tollgate'), turn = R.turn, ax = -Math.sin(turn), az = Math.cos(turn);
const [x0, x1, z0, z1] = R.rect, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, half = (z1 - z0) / 2;
const on = (d, along = 0) => [cx + ax * d + Math.cos(turn) * along, cz + az * d + Math.sin(turn) * along];
const out = Math.atan2(ax, az);   // the bearing from the deck's middle out over its long side
assert.ok(Number.isFinite(world.floorY(...on(half - 1), R.y + 1)) && !Number.isFinite(world.floorY(...on(half + 3), R.y + 1)), 'the deck ends at its long side, water beyond');
const blowOut = () => { wind.reset(L); wind.call({ yaw: out }, 0.05); for (let t = 0; t < 0.8; t += STEP) wind.step(L, [], [], STEP); assert.equal(wind.view().phase, 'gust'); };
const far = { x: 900, z: 900, y: 0, alive: () => true, height: 1.8, radius: 0.4 };

// ---- the player: pushed downwind, never over the kerb ----
{
  blowOut();
  const [sx, sz] = on(0);
  const p = new Player(PLAYER_DEF, sx, sz, 0, world.floorY(sx, sz, R.y + 1)); p.ctl = new Proxy({}, { get: () => () => false });
  for (let i = 0; i < 30; i++) { wind.step(L, [], [p], STEP); p.update(STEP, { x: 0, z: 0, has: false }, [], null); }
  const moved = (p.x - sx) * ax + (p.z - sz) * az;
  assert.ok(moved > 0.3, `a gust pushes a standing player downwind (${moved.toFixed(2)} m in half a second)`);
  for (let i = 0; i < 300; i++) { if (wind.view().phase !== 'gust') blowOut(); wind.step(L, [], [p], STEP); p.update(STEP, { x: ax, z: az, has: true }, [], null); }
  assert.ok(p.alive() && Math.abs(p.y - R.y) < 0.05 && !p.inPit, `walked at the kerb with the gust behind him, he stays on the deck (y ${p.y.toFixed(2)})`);
}
// ---- a foe: stopped at the brink on his feet, flung over it loose ----
{
  const clerk = ENEMY_BY_ID.gsClerk;
  const put = () => { const [x, z] = on(half - 2.5); const e = new Enemy(clerk, { x, y: R.y, z, yaw: out + Math.PI, behavior: 'gated' }); e.y = world.floorY(x, z, R.y + 1); return e; };
  const go = (e, s, each) => { for (let t = 0; t < s; t += STEP) { if (wind.view().phase !== 'gust') blowOut(); if (each) each(); wind.step(L, [e], [], STEP); e.update(STEP, far); } };
  blowOut();
  const a = put(); a.state = ES.IDLE;
  go(a, 3, () => { a.vx = a.vz = 0; });
  assert.ok(a.alive() && Math.abs(a.y - R.y) < 0.1, `a clerk on his feet is pushed to the kerb and held there (y ${a.y.toFixed(2)})`);
  blowOut();
  const b = put();
  assert.ok(b.knockDown(2.5), 'the clerk goes down');
  go(b, 3);
  assert.ok(!b.alive() && b.y < R.y - 2, `knocked down in the gust, he is flung over the kerb into the water (at y ${b.y.toFixed(1)})`);
  // a boss is never moved
  blowOut();
  const [bx, bz] = on(0);
  const boss = new Enemy(ENEMY_BY_ID.ostrey, { x: bx, y: R.y, z: bz, yaw: 0, behavior: 'gated' }); boss.y = world.floorY(bx, bz, R.y + 1);
  wind.step(L, [boss], [], STEP);
  assert.ok(!boss.wx && !boss.wz, 'the boss stands in the gust unmoved');
  boss.knockDown(2); wind.step(L, [boss], [], STEP);
  assert.ok(!boss.overKerb, 'a boss knocked down at a kerb is held by it all the same');
  const c = put(); c.state = ES.IDLE; wind.step(L, [c], [], STEP);
  assert.ok(!c.overKerb, 'a foe on his feet is held by the kerb');
  c.knockDown(1); wind.step(L, [c], [], STEP);
  assert.ok(c.overKerb, 'the same foe knocked down is let over it');
}
// ---- the Weathervane's horn turns the wind ----
{
  wind.reset(L);
  const V = ENEMY_BY_ID.gsVane, horn = V.attacks.find(a => a.wind === 'call');
  assert.ok(horn && horn.signal === 'red', 'the Weathervane has his horn, a red blow');
  const [x, z] = on(0), e = new Enemy(V, { x, y: R.y, z, yaw: 1.1, behavior: 'gated' });
  e.y = world.floorY(x, z, R.y + 1);
  e.beginAttack(horn);
  wind.step(L, [e], [], STEP);
  const S = wind.view();
  assert.ok(S.phase === 'tell' && Math.abs(S.dir - e.yaw) < 1e-6, `his horn's wind-up tells a gust blowing the way he faces (${S.phase}, ${S.dir.toFixed(2)})`);
  assert.ok(S.left > CONFIG.wind.rise * 0.5, 'told for as long as the wind-up');
}
// ---- the cycle: calm, told, a gust, calm ----
{
  wind.reset(L);
  const seen = [];
  for (let t = 0; t < 40; t += STEP) { wind.step(L, [], [], STEP); const ph = wind.view().phase; if (seen[seen.length - 1] !== ph) seen.push(ph); }
  const s = seen.join(' ');
  assert.ok(/calm tell gust calm tell gust/.test(s), `the wind is told before each gust and calms after (${s})`);
}
// ---- started again, and told ----
{
  wind.reset(L);
  for (let t = 0; t < 30; t += STEP) wind.step(L, [], [], STEP);
  wind.reset(L);
  assert.ok(wind.view().phase === 'calm' && Math.abs(wind.view().left - L.wind.first) < 1e-9, 'started again, the wind starts again from its first calm');
  const heard = []; g('events').on('wind', d => heard.push(d));
  for (let t = 0; t < 3; t += STEP) wind.step(L, [], [], STEP);
  assert.ok(heard.length >= 2 && heard.every(d => 'length' in d && 'at' in d), `its state told every so often, not only as a phase starts (${heard.length} in 3 s)`);
}
console.log('guststrait-wind: ok');
