'use strict';
// Hushfall's own foes ring the bells (pass 395; docs/islands/hushfall/sheet.md "Foes", js/data/hushfall-kinds.js):
//  - The Timekeeper keeps a beat (Enemy.keepBeat) only while he fights: each tock is a noise and fills the nearest bell,
//    so a fight beside him fills it with no blow landed; it quickens as he weakens; his guard is up only on the tock.
//  - At prayer he keeps no time and holds no guard: the free blow lands.
//  - The Carillon's Bell Strike (a hit's `bell: 'toll'`) fills the bell it lands by at once, so it shakes its whole
//    tell, then tolls; the same bell again within CONFIG.bells.strike s is not struck full.
//  - Every kind on the road is its own foe now (no stand-ins).
//  - (pass 402) The Echo gives back the string last landed on him (`mimic`): two lights come back as two staff blows, a
//    heavy anywhere in the string as a heavy, a dash attack as a lunge; only once the string has ended, and only once.
//  - (pass 402) A heavy from behind the Carillon cuts the bell on his back nearest that side (`backBells`): its move is
//    gone, he quickens; a light, or a heavy from the front, cuts nothing; his Bell Strike stays and repeats once it is all
//    he has.
//  - (pass 402) The Temple Dogs' Pincer: only with its mate across the player, and the mate leaps with it (its cue).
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
// ---- (pass 402) The Echo's replay of your last string
const makeStrike = g('makeStrike'), PA = g('PLAYER_DEF').moveset.attacks, REACT = g('REACTIONS'), P = { id: 'p1', x: 0, y: 0, z: 0, yaw: 0, radius: 0.5, alive: () => true };   // a person's body, as the server sees one
{
  fresh(); step();
  const E = foes('shore')[0], M = E.def.mimic, att = id => E.def.attacks.find(a => a.id === id);
  E.setState(ES.CHASE); P.x = E.x; P.z = E.z - 2; P.y = E.y; E.yaw = Math.atan2(P.x - E.x, P.z - E.z);
  const land = (id, gap = 0.3) => { E.struckTime = gap; E.mash = 0; E.state = ES.CHASE; const r = E.takeHit(makeStrike(PA[id]), P); E.hp = E.def.hp; return r; };
  const answer = () => E.def.attacks.filter(a => a.when === 'mimic').filter(a => { E.struckTime = M.wait + 0.05; return REACT.mimic(E, P, 0, a); }).map(a => a.id);
  land('light', 9); land('light2');
  E.struckTime = 0.1; assert.ok(!REACT.mimic(E, P, 0, att('echoTwo')), 'mid-string he does not answer yet');
  assert.equal(answer().join(), 'echoTwo', 'two lights landed come back as two staff blows');
  land('light3'); assert.equal(answer().join(), 'echoThree', 'three as three');
  land('light', 9); assert.equal(answer().join(), 'echoOne', 'a pause starts a new string: one light, one blow');
  land('light', 9); land('light2'); land('finisher2'); assert.equal(answer().join(), 'echoHeavy', 'a heavy anywhere in the string comes back as a heavy');
  land('dashLight', 9); assert.equal(answer().join(), 'echoLunge', 'a dash attack as a lunge');
  E.struckTime = M.keep + 1; assert.ok(!REACT.mimic(E, P, 0, att('echoLunge')), `forgotten after ${M.keep} s`);
  E.mash = 9; E.chainTime = 0; assert.equal(E.breakOff(2), null, 'a long string fed him is given back, not broken off as mashed');
  E.struckTime = M.wait + 0.05; E.beginAttack(att('echoLunge'));
  assert.equal(E.fed, null, 'given back once');
  E.lastMove = 'echoLunge'; E.moveRun = 3; assert.ok(!E.spent(att('echoLunge')), 'the same string again comes back again (no noRepeat on a replay)');
  assert.ok(att('echoHeavy').heavy && att('echoHeavy').hits[0].startup >= 0.9 && E.def.attacks.filter(a => a.when === 'mimic').every(a => a.hits[0].startup >= 0.7),
    'each replay is mimed slowly first (0.7 s or more; the heavy a heavy tell)');
  E.setState(ES.IDLE);
}
// ---- (pass 402) The Carillon's bells cut off one by one
{
  fresh(); step();
  const K = foes('belfry')[0], B = K.def.backBells, at = (rel, d = 2.5) => { P.x = K.x + Math.sin(K.yaw + rel) * d; P.z = K.z + Math.cos(K.yaw + rel) * d; };
  K.setState(ES.CHASE); K.yaw = 0.4;
  const hit = (id, rel) => { at(rel); K.state = ES.CHASE; K.poise = K.def.poise; K.takeHit(makeStrike(PA[id]), P); K.hp = K.def.hp; };
  const rest0 = K.rest;
  hit('heavy', 0.3); hit('light', Math.PI); hit('light2', Math.PI);
  assert.equal(K.cut.join(), '', 'a heavy from the front, or lights from behind, cut nothing');
  hit('heavy', Math.PI); assert.equal(K.cut.join(), 'carRing', 'a heavy from straight behind cuts the great bell: the Toll Ring is gone');
  hit('heavy', Math.PI - 0.6); assert.equal(K.cut.slice(-1).join(), 'carTwo', 'from behind his +x side, the bell on that side');
  hit('finisher3', -(Math.PI - 0.6)); assert.equal(K.cut.slice(-1).join(), 'carPalm', "from the other side, that side's");
  assert.ok(K.rest > rest0 * 1.3, `each cut quickens him (rest ${rest0} -> ${K.rest.toFixed(2)})`);
  assert.ok(K.cut.every(id => K.spent(K.attackById(id))), 'a cut move is never chosen again');
  hit('jumpHeavy', Math.PI - 0.2); hit('dashHeavy', -(Math.PI - 0.2));
  assert.equal(K.cut.length, B.bells.length, 'all five come off');
  const strike = K.def.attacks.find(a => !K.cut.includes(a.id) && !a.when);
  assert.ok(strike && strike.hits.some(h => h.bell === 'toll'), "his Bell Strike is the mallet's and stays");
  K.lastMove = strike.id; K.moveRun = 5; assert.ok(!K.spent(strike), 'all he has left, it repeats');
  K.setState(ES.IDLE); K.cut = []; K.rest = rest0;
}
// ---- (pass 402) The Temple Dogs' Pincer
{
  fresh(); step();
  const [A, Bd] = foes('gate'), pin = A.def.attacks.find(a => a.when === 'pincer');
  P.x = A.home.x; P.z = A.home.z + 6; P.y = A.y;
  for (const [d, a] of [[A, 0], [Bd, Math.PI]]) { d.setState(ES.CHASE); d.grounded = true; d.cued = null; d.x = P.x + Math.sin(a) * 5; d.z = P.z + Math.cos(a) * 5; d.y = P.y; d.yaw = a + Math.PI; d.playerDist = 5; }
  assert.ok(REACT.pincer(A, P, 0, pin), 'its mate across the player: the Pincer is open');
  Bd.x = P.x + Math.sin(1.0) * 5; Bd.z = P.z + Math.cos(1.0) * 5;
  assert.ok(!REACT.pincer(A, P, 0, pin), 'its mate on the same side: no Pincer');
  Bd.x = P.x; Bd.z = P.z - 5;
  A.beginAttack(pin);
  assert.ok(Bd.cued && Bd.cued.attack === pin.id && Bd.cued.left === 0, 'and the mate leaps with it, at once');
  assert.ok(pin.rollOnly && pin.hits[0].startup >= 0.7 && pin.hits[0].leap, 'both stop and crouch 0.7 s, then leap: roll forward or back');
  A.setState(ES.IDLE); Bd.setState(ES.IDLE);
}
console.log(`hushfall-foes: the beat fills a bell in ${Math.ceil(C.blows * C.steps / ENEMY_BEAT()) } tocks; the Carillon's strike tolls: ok`);
function ENEMY_BEAT() { return Game.enemies.find(e => e.def.beat).def.beat.blows; }
