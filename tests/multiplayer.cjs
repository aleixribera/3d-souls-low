'use strict';
// Real server/transport tests plus shared-engine coverage. No renderer required.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createSimulation, build } = require('../server/headless.cjs');
const { createServer } = require('../server/index.cjs');
const { WebSocket } = require('../server/node_modules/ws');
const C = require('../src/game/net-protocol.js').ArenaNet.config;
const { FrameDecoder } = require('../src/game/net-protocol.js').ArenaNet;
const lightDamage = sim => sim.inspect().fn('return PLAYER_DEF')().moveset.attacks.light.damage;   // a light's own damage (42 since pass 308)
const pose = (x = 0, z = 0) => ({ x, z, y: 0, yaw: 0, hp: 120, state: 'idle', stateTime: 0,
  grounded: true, attack: null, attackT: 0, charge: 0, chargeT: 0, walkPhase: 0 });
function peer(url, origin) {
  const ws = new WebSocket(url, { origin });
  const decoder = new FrameDecoder();
  const queue = [], waiters = [];
  ws.on('message', data => {
    let m = JSON.parse(data); if (m.type === 'frame') m = decoder.decode(m);
    const index = waiters.findIndex(w => w.test(m));
    if (index >= 0) { const w = waiters.splice(index, 1)[0]; clearTimeout(w.timer); w.resolve(m); } else queue.push(m);
  });
  const next = (type, predicate = () => true) => {
    const test = m => m.type === type && predicate(m), index = queue.findIndex(test);
    if (index >= 0) return Promise.resolve(queue.splice(index, 1)[0]);
    return new Promise((resolve, reject) => {
      const w = { test, resolve, timer: setTimeout(() => { waiters.splice(waiters.indexOf(w), 1); reject(new Error('Timed out waiting for ' + type)); }, 8000) };
      waiters.push(w);
    });
  };
  return { ws, queue, next, send: msg => ws.send(JSON.stringify(msg)), join: async () => {
    await once(ws, 'open'); ws.send(JSON.stringify({ type: 'hello', protocol: C.protocol, build, name: 'Test player' })); return next('welcome');
  } };
}
(async () => {
  const sim = createSimulation(), catalog = sim.catalog();
  for (const boss of catalog.bosses) {
    sim.start('arena', boss.id); sim.setPlayers([{ ...pose(), id: 'a' }, { ...pose(2, 0), id: 'b' }]);
    for (let i = 0; i < 360; i++) sim.tick(1 / 60);
    assert.ok(sim.frame().enemies.every(e => Number.isFinite(e.hp)), boss.id + ' headless AI');
  }
  console.log(`Shared simulation: ${catalog.bosses.length} bosses passed.`);
  sim.start('arena', 'ostrey'); sim.setPlayers([{ ...pose(6, -3), id: 'a' }, { ...pose(-12, 0), id: 'b' }]);
  for (let i = 0; i < 60; i++) sim.tick(1 / 60);
  const e = sim.inspect().Game.duel;
  assert.equal(e.netTarget, 'a', 'server selects nearby player');
  const hp = e.hp, PLAYER_LIGHT = sim.inspect().fn('return PLAYER_DEF')().moveset.attacks.light.damage;
  assert.equal(sim.hit('a', { enemy: e.netId, attack: 'light', charge: 0 }), true);
  assert.equal(e.hp, hp - PLAYER_LIGHT, 'server computes damage from game data');   // the light's own damage (42 since pass 308)
  assert.equal(sim.hit('a', { enemy: e.netId, attack: 'missing', charge: 0 }), false);
  const parryable = e.baseDef.attacks.find(a => !a.noParry && !a.projectile && !a.rollOnly);
  e.beginAttack(parryable); sim.tick(1 / 60); const oldSerial = e.netAttack;
  e.beginAttack(parryable); const newSerial = e.netAttack;
  assert.equal(sim.parry('a', { enemy: e.netId, serial: oldSerial }), false, 'a deflect names the blow it turned (pass 85)');
  assert.equal(sim.parry('a', { enemy: e.netId, serial: oldSerial, hit: 5 }), false, 'a blow that was never under way is refused');
  assert.equal(sim.parry('a', { enemy: e.netId, serial: oldSerial, hit: 0 }), true, 'accept a successful parry of the displayed recent move');
  assert.equal(e.netAttack, newSerial); assert.equal(e.state, 'windup', 'a late parry never cancels an unrelated new move');
  // A perfect dodge needs the claimer's own frames to show the dash (pass 85).
  sim.tick(1 / 60); assert.equal(sim.dodged('a', { enemy: e.netId, serial: newSerial }), false, 'no dodge while standing');
  sim.setPlayers([{ ...pose(6, -3), id: 'a', state: 'roll' }, { ...pose(-12, 0), id: 'b' }]);
  assert.equal(sim.dodged('a', { enemy: e.netId, serial: newSerial }), true, 'a dodge while dashing');
  // Pass 100: a counter (a blow after this player's own opening) cracks the guard, one counter an opening; the counter on
  // a guard cracked to the last is the Finishing Blow, granted to whoever landed it, and only they end it.
  const X = sim.inspect().CONFIG.finisher, counter = swing => sim.hit('a', { enemy: e.netId, attack: 'counter', charge: 0, riposte: true, swing });
  sim.setPlayers([{ ...pose(6, -3), id: 'a' }, { ...pose(-12, 0), id: 'b' }]);
  const c0 = e.cracks;   // the deflect above cracked it already (pass 312)
  assert.equal(counter(7), true); assert.equal(e.cracks, c0 + 1, 'a counter cracks the guard');
  const h1 = e.hp; counter(7);
  assert.equal(h1 - e.hp, PLAYER_LIGHT, 'a duplicate contact cannot crack the same guard twice');   // a plain blow's worth, no counter
  for (let i = 0; i < 60; i++) sim.tick(1 / 60);
  counter(); assert.equal(e.cracks, c0 + 1, 'one counter an opening');
  e.cracks = X.cracks; e.crackBy = null;
  for (let i = 0; i < 60; i++) sim.tick(1 / 60);
  e.beginAttack(parryable); sim.tick(1 / 60);
  sim.setPlayers([{ ...pose(e.x + 1.5, e.z), id: 'a', state: 'roll' }, { ...pose(-12, 0), id: 'b' }]);
  assert.equal(sim.dodged('a', { enemy: e.netId, serial: e.netAttack }), true, 'a fresh opening');
  sim.setPlayers([{ ...pose(e.x + 1.5, e.z), id: 'a' }, { ...pose(-12, 0), id: 'b' }]);
  assert.equal(counter(), true); assert.equal(e.state, 'executed', 'the counter on a guard cracked to the last is the Finishing Blow');
  assert.ok(sim.frame().events.some(d => d.type === 'finisher' && d.player === 'a' && d.enemy === e.netId), 'the server grants it to the one who landed it');
  assert.equal(sim.hit('a', { enemy: e.netId, attack: 'finisher', charge: 0 }), false, 'nobody claims the blow itself');
  sim.endFinisher('b', e.netId); assert.equal(e.state, 'executed', 'another player cannot end it');
  const before = e.hp; sim.endFinisher('a', e.netId);
  assert.ok(e.hp < before && e.hp >= before - e.def.hp * X.damage.bossCap - 1e-6, `a boss's Finishing Blow respects the cap (${before} to ${e.hp})`);
  assert.equal(e.cracks, 0, 'its guard is whole again');
  // Pass 77: the Antlered Hunger learns a move that landed on nobody. A client's claim that the move it was shown landed
  // stops that (a claim on any other move, or from out of its reach, is refused), and every frame carries what it has learned.
  sim.start('arena', 'antlered'); sim.setPlayers([{ ...pose(18, 0), id: 'a' }]);
  for (let i = 0; i < 10; i++) sim.tick(1 / 60);
  const hunger = sim.inspect().Game.duel, rake = hunger.attackById('rake');
  hunger.beginAttack(rake); sim.tick(1 / 60);
  sim.landed('a', { enemy: hunger.netId, serial: hunger.netAttack, hitIndex: 0 }); assert.equal(hunger.landed, false, 'a claim from out of its reach is refused');
  sim.setPlayers([{ ...pose(hunger.x, hunger.z + 2), id: 'a' }]); sim.tick(1 / 60);
  sim.landed('a', { enemy: hunger.netId, serial: hunger.netAttack + 1, hitIndex: 0 }); assert.equal(hunger.landed, false, 'a claim on another move is refused');
  sim.landed('a', { enemy: hunger.netId, serial: hunger.netAttack, hitIndex: 0 }); assert.equal(hunger.landed, true, 'a claim on the shown move counts');
  hunger.learn(); assert.equal(hunger.learned.join(), '', 'a move that landed is not learned');
  hunger.beginAttack(rake); hunger.learn(); assert.equal(hunger.learned.join(), 'rake', 'a move that landed on nobody is');
  assert.equal(String(sim.frame().enemies.find(f => f.id === hunger.netId).learned), 'rake', 'the frame carries what it learned');
  const app = createServer({ capacity: 4, firstPick: false });
  const rush = (boss = 'ostrey') => ({ type: 'control', action: 'start', kind: 'calling', id: C.calling.id, opening: [boss] });   // Boss Rush, its first boss pinned
  await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${app.server.address().port}`, url = origin.replace('http', 'ws') + '/lobby';
  const peers = [];
  try {
    assert.equal((await fetch(origin + '/healthz')).status, 200);
    assert.equal((await fetch(origin + '/server/index.mjs')).status, 404);
    assert.equal((await fetch(origin + '/assets/%2e%2e/server/index.mjs')).status, 404);
    assert.equal((await fetch(origin + '/js/net-protocol.js')).status, 404, 'sources are not served, only the build');
    assert.equal((await fetch(origin + '/')).status, 200);
    const a = peer(url, origin); peers.push(a); const wa = await a.join();
    const b = peer(url, origin); peers.push(b); const wb = await b.join();
    assert.equal(wa.leader, wa.id); assert.equal(wb.leader, wa.id);
    b.send(rush());
    assert.match((await b.next('error')).message, /leader/);
    a.send(rush());
    const start = await a.next('start'); await b.next('start');
    const epoch = start.session.epoch;
    for (const p of [a, b]) { p.send({ type: 'ready', epoch }); p.send({ type: 'pose', epoch, pose: pose() }); }
    await a.next('frame', m => m.frame.time > 0);
    const duel = app.sim.inspect().Game.duel, full = duel.def.hp;
    a.send({ type: 'hit', epoch, seq: 1, enemy: 'duel/ostrey', attack: 'light', charge: 0, swing: 'one' });
    a.send({ type: 'hit', epoch, seq: 2, enemy: 'duel/ostrey', attack: 'light', charge: 0, swing: 'one' });
    await a.next('frame', m => m.frame.enemies[0].hp < full);
    assert.equal(app.sim.inspect().Game.duel.hp, full - lightDamage(app.sim), 'duplicate contacts do not damage twice');
    b.send({ type: 'hit', epoch: epoch - 1, seq: 3, enemy: 'duel/ostrey', attack: 'heavy', charge: 0, swing: 'old' });
    const c = peer(url, origin); peers.push(c); await c.join();
    assert.equal((await c.next('start')).session.epoch, epoch, 'late join gets current session');
    c.send({ type: 'ready', epoch });
    assert.equal((await c.next('frame')).frame.enemies[0].hp, full - lightDamage(app.sim), 'late join gets shared current health');
    a.send({ type: 'control', action: 'transfer', player: wb.id });
    await b.next('roster', m => m.leader === wb.id);
    b.send({ type: 'control', action: 'restart' });
    const restarted = await b.next('start'); assert.ok(restarted.session.epoch > epoch);
    b.ws.close(); await a.next('roster', m => m.leader === wa.id && m.session?.epoch === restarted.session.epoch && m.players.every(p => p.id !== wb.id));
    a.queue.length = 0;
    a.send({ type: 'control', action: 'lobby' });
    try { await a.next('stop'); } catch (err) { console.error('Final lobby state:', app.clients.size, a.queue); throw err; }
    console.log('Transport: public join, authority, shared health, duplicate/stale reports, late join, transfer, disconnect and restart passed.');
  } finally { for (const p of peers) p.ws.terminate(); await app.close(); }
  const group = createServer({ capacity: 16, firstPick: false }), groupPeers = [];
  await new Promise(resolve => group.server.listen(0, '127.0.0.1', resolve));
  const groupOrigin = `http://127.0.0.1:${group.server.address().port}`;
  try {
    for (let i = 0; i < 16; i++) {
      const p = peer(groupOrigin.replace('http', 'ws') + '/lobby', groupOrigin); groupPeers.push(p); await p.join();
    }
    groupPeers[0].send(rush());
    const start = await groupPeers[0].next('start');
    for (const p of groupPeers) { p.send({ type: 'ready', epoch: start.session.epoch }); p.send({ type: 'pose', epoch: start.session.epoch, pose: { ...pose(start.session.spawn.x, start.session.spawn.z), y: start.session.spawn.y } }); }
    await Promise.all(groupPeers.map(p => p.next('frame', m => m.players.length === 16 && m.frame.time > 0)));
    assert.equal(group.clients.size, 16);
    console.log('Capacity: 16 simultaneous WebSocket players received the same live fight.');
  } finally { for (const p of groupPeers) p.ws.terminate(); await group.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
