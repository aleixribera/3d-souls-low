'use strict';
// Hushfall's own foes ring the bells (pass 395; docs/islands/hushfall/sheet.md "Foes", js/data/hushfall-kinds.js):
//  - The Timekeeper keeps a beat (Enemy.keepBeat) only while he fights: each tock is a noise and fills the nearest bell,
//    so a fight beside him fills it with no blow landed; it quickens as he weakens; his guard is up only on the tock.
//  - At prayer he keeps no time and holds no guard: the free blow lands.
//  - The Carillon's Bell Strike (a hit's `bell: 'toll'`) fills the bell it lands by at once, so it shakes its whole
//    tell, then tolls; the same bell again within CONFIG.bells.strike s is not struck full.
//  - Every kind on the road is its own foe now (no stand-ins).
// node tests/hushfall-foes.cjs
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation({ seed: 7 }), g = name => sim.inspect().Game.update.constructor('return ' + name)();
sim.start('level', 'hushfall');
const Game = sim.inspect().Game, bells = g('bells'), noise = g('noise'), ES = g('ES'), CONFIG = g('CONFIG'), events = g('events');
const L = Game.level, C = CONFIG.bells, dt = 1 / 60;
const foes = id => Game.enemies.filter(e => e.zone === `hf-${id}`);
const heard = []; events.on('bell', d => heard.push(d.id + ':' + d.stage)); const noises = []; events.on('noise', d => noises.push(d.kind));
const fresh = () => {
  bells.reset();
  for (const e of Game.enemies) { e.setState(e.home.state); e.x = e.home.x; e.y = e.home.y; e.z = e.home.z; e.hp = e.def.hp; e.bellHp = undefined; e.grounded = true; e.tocks = e.tocksHeard = 0; e.beatT = 0; e.beatOn = false; }
  for (const z of Game.zones) z.gate.open = false;
  heard.length = 0; noises.length = 0;
};
const step = (n = 1, beat = []) => { for (let i = 0; i < n; i++) { for (const e of beat) e.keepBeat(dt); bells.step(L, Game.enemies, [], dt, Game.zones); noise.step(L, Game.enemies, [], dt); } };

// ---- No stand-ins
const ids = new Set(Game.enemies.filter(e => !e.isBoss()).map(e => e.baseDef.id));
assert.deepEqual([...ids].sort(), ['hfCarillon', 'hfDog', 'hfEcho', 'hfTimekeeper'], `the road's foes are Hushfall's own (${[...ids]})`);
assert.ok(Game.enemies.filter(e => !e.isBoss()).length >= 25, '25 foes or more');

// ---- The Timekeeper's beat fills the bell beside him
{
  fresh(); step();
  const T = foes('lantern').find(e => e.baseDef.id === 'hfTimekeeper'), B = bells.view().filter(b => b.id.startsWith('lantern-')).sort((a, b) => Math.hypot(a.x - T.x, a.z - T.z) - Math.hypot(b.x - T.x, b.z - T.z))[0];
  [T.x, T.z] = [B.x + 3, B.z]; T.y = B.y;
  step(60, [T]);
  assert.equal(T.tocks || 0, 0, 'idle and unaware, he keeps no time');
  T.setState(ES.CHASE);
  const P = T.def.beat.every, needed = Math.ceil(C.blows * C.steps / T.def.beat.blows);
  let t = 0; while (B.hum < C.steps && t < 60) { step(1, [T]); t += dt; }
  assert.equal(B.hum, C.steps, `his beat alone fills the bell beside him (${t.toFixed(1)} s)`);
  assert.ok(Math.abs(t - needed * P) < P + 0.1, `in about ${needed} tocks (${(needed * P).toFixed(1)} s, took ${t.toFixed(1)} s)`);
  assert.ok(t > 10, `slowly: a fight beside him turns loud on its own, not at once (${t.toFixed(1)} s)`);
  assert.ok(noises.filter(k => k === 'beat').length >= needed - 1, 'each tock is heard');
  assert.ok(heard.includes(`${B.id}:shake`), 'full, it shakes: the tell');
  // it quickens as he weakens
  const full = T.beatPeriod(); T.hp = T.def.hp * 0.1;
  assert.ok(T.beatPeriod() < full * 0.7, `his beat quickens as he weakens (${full.toFixed(2)} -> ${T.beatPeriod().toFixed(2)} s)`);
  T.hp = T.def.hp;
  // guard on the beat only
  T.beatT = 0.02; assert.ok(T.guarding(), 'on the tock his guard is up');
  T.beatT = full / 2; assert.ok(!T.guarding(), 'between tocks it is down: blows land');
  T.setState(ES.STAGGER); T.keepBeat(dt); T.setState(ES.CHASE); T.beatT = 0.02;
  assert.ok(!T.guarding(), 'after a reel his beat starts over: no guard until the next tock');
}
// ---- At prayer: no beat, no guard
{
  fresh(); step();
  const T = foes('last-gate').find(e => e.baseDef.id === 'hfTimekeeper');
  assert.ok(T.in('unaware'), 'at prayer');
  step(120, [T]);
  assert.ok(!(T.tocks > 0) && !T.guarding(), 'at prayer he keeps no time and holds no guard: the free blow lands');
}
// ---- The Carillon's Bell Strike tolls the bell he strikes beside
{
  fresh(); step();
  const K = foes('belfry')[0], B = bells.view().find(b => b.id === 'belfry-1');
  assert.ok(K && K.baseDef.id === 'hfCarillon' && B, 'the Carillon on the Belfry Rock beside its great bell');
  const strike = K.def.attacks.find(a => a.hits.some(h => h.bell === 'toll'));
  const box = strike.hits[0].box || strike.box;
  [K.x, K.z] = [B.x, B.z - box.fwd - 1.5]; K.y = B.y; K.yaw = 0;   // facing the bell, his blow landing beside it
  K.attack = strike; K.hitIndex = 0; K.setState(ES.ACTIVE);
  step();
  assert.equal(B.hum, C.steps, 'his strike fills it at once');
  assert.ok(B.shake > 0 && heard.includes('belfry-1:shake'), 'and it shakes: the whole tell');
  let t = 0; while (B.front < 0 && t < 5) { step(); t += dt; }
  assert.ok(B.front >= 0 && t >= C.shake - 2 * dt, `it tolls after its shake (${t.toFixed(2)} s)`);
  K.setState(ES.RECOVER); step(Math.round((C.rest + C.wave + 1) / dt));
  K.setState(ES.ACTIVE); K.attack = strike; K.hitIndex = 0; step();
  assert.ok(B.hum < C.steps, `struck again within ${C.strike} s, it is not filled at once`);
  K.setState(ES.RECOVER); step();
}
console.log(`hushfall-foes: the beat fills a bell in ${Math.ceil(C.blows * C.steps / ENEMY_BEAT()) } tocks; the Carillon's strike tolls: ok`);
function ENEMY_BEAT() { return Game.enemies.find(e => e.def.beat).def.beat.blows; }
