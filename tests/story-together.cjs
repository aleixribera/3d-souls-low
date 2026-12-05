'use strict';
// Story with friends (PLAN S7): the lobby plays a Story level for the party on its simulation, and checks every claim
// as Boss Rush does (AGENTS.md rule 7). Two players on the greybox: a blow from across the room changes nothing, one
// swing lands once, each zone's gate lifts when its fighters fall; a lantern lit moves everyone's checkpoint; a party wipe brings
// the level back from that checkpoint with the won rooms kept; the level is won; a door is taken only from its doorway
// and takes everyone on; a level that isn't Story's, or a start from someone not leading, is refused.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createServer } = require('../server/index.cjs');
const { build } = require('../server/headless.cjs');
const { WebSocket } = require('../server/node_modules/ws');
const { config: C } = require('../js/net-protocol.js');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function peer(origin, name) {
  const ws = new WebSocket(origin.replace('http', 'ws') + C.path, { origin }), queue = [];
  ws.on('message', data => queue.push(JSON.parse(data)));
  const next = async (type, ms = 10000, test = () => true) => {
    for (let i = 0; i < ms / 20; i++) {
      const at = queue.findIndex(m => m.type === type && test(m));
      if (at >= 0) return queue.splice(at, 1)[0];
      await wait(20);
    }
    throw new Error(`${name} timed out waiting for ${type}`);
  };
  const send = m => ws.send(JSON.stringify(m));
  await once(ws, 'open'); send({ type: 'hello', protocol: C.protocol, build, name });
  return { ws, send, next, queue, name, seq: 0, id: (await next('welcome')).id };
}
(async () => {
  const app = createServer({ firstPick: false }), peers = [];
  await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + app.server.address().port;
  const { Game } = app.sim.inspect(), PD = Game.update.constructor('return PLAYER_DEF')();
  const light = PD.moveset.attacks.light.id;
  let session = null;
  const feed = new Map();   // each peer's pose, sent every 33 ms like a browser's
  const send = p => { const f = feed.get(p); p.send({ type: 'pose', epoch: session.epoch, pose: {
    x: f.x, y: f.y ?? 0, z: f.z, yaw: 0, hp: f.hp, state: f.hp > 0 ? 'idle' : 'dead', stateTime: 0, attackT: 0, chargeT: 0, walkPhase: 0, grounded: true } }); };
  const place = (p, x, z, hp = 120) => { feed.set(p, { x, z, hp }); if (session) send(p); };
  const feeder = setInterval(() => { if (session) for (const p of feed.keys()) if (p.ws.readyState === 1) send(p); }, 33);
  const flush = async p => { p.send({ type: 'ping', sent: 0 }); await p.next('pong'); };
  const until = async (test, ms, what) => { for (let t = 0; t < ms; t += 20) { if (test()) return; await wait(20); } assert.fail('Timed out: ' + what); };
  const seen = (p, x, z) => until(() => app.sim.inspect().players.some(q => q.id === p.id && Math.hypot(q.x - x, q.z - z) < 0.05), 3000, `${p.name}'s pose`);
  let swing = 0;
  const hit = (p, e) => p.send({ type: 'hit', epoch: session.epoch, seq: ++p.seq, enemy: e.netId, attack: light, swing: String(++swing), charge: 0 });
  const zone = id => Game.zones.find(z => z.id === id);
  // Start (or restart) on everyone: each takes the session, loads, says ready, and poses at the spawn.
  async function started(list, test = () => true) {
    let msg;
    for (const p of list) { msg = await p.next('start', 15000, test); p.seq = 0; }
    session = msg.session;
    for (const p of list) p.send({ type: 'ready', epoch: session.epoch });
    for (const p of list) { const f = feed.get(p); place(p, f ? f.x : session.spawn.x, f ? f.z : session.spawn.z); }
    return msg;
  }
  // A zone's fighters brought low on the server, then struck down by both players from beside them, the real claim path.
  async function clear(id, a, b) {
    for (let guard = 0; zone(id).actors.some(e => e.alive()); guard++) {
      assert.ok(guard < 40, `zone ${id} never fell`);
      const live = zone(id).actors.filter(e => e.alive());
      for (const [i, e] of live.entries()) {
        const p = i % 2 ? b : a;
        e.hp = Math.min(e.hp, 1); e.invulnerable = () => false;
        place(p, e.x - 1.2, e.z); await seen(p, e.x - 1.2, e.z);
        hit(p, e); await flush(p);
      }
    }
  }
  try {
    const a = await peer(origin, 'Ash'), b = await peer(origin, 'Bram'); peers.push(a, b);
    // Only the leader starts; only a Story level starts.
    b.send({ type: 'control', action: 'start', kind: 'story', id: 'story-greybox' });
    assert.match((await b.next('error')).message, /leader/);
    a.send({ type: 'control', action: 'start', kind: 'story', id: 'ostrey' });
    assert.match((await a.next('error')).message, /Unknown level/);
    a.send({ type: 'control', action: 'start', kind: 'story', id: 'story-greybox' });
    const first = await started([a, b]);
    assert.deepEqual(first.session.story, { level: 'story-greybox', name: 'Greybox: the Story frame' });
    assert.equal(first.session.teamWipeOnly, false, 'a fall in Story is not the end of anything');
    assert.equal(Game.kind, 'level'); assert.equal(Game.level.id, 'story-greybox');
    assert.deepEqual([...Game.zones].map(z => z.actors.length), [2, 3, 1], 'every zone\'s fighters at their posts');
    console.log('The leader started the greybox for both; a stranger\'s level and a follower\'s start were refused.');

    // A blow from the doorway, 28 m off: refused. One swing claimed twice: one blow.
    const [h1] = zone('gb-pair').actors, full = h1.hp;
    await seen(a, session.spawn.x, session.spawn.z);
    hit(a, h1); await flush(a);
    assert.equal(h1.hp, full, 'a blow from across the room is refused');
    place(a, h1.x - 1.2, h1.z); await seen(a, h1.x - 1.2, h1.z);
    const twice = { type: 'hit', epoch: session.epoch, enemy: h1.netId, attack: light, swing: 'same', charge: 0 };
    a.send({ ...twice, seq: ++a.seq }); a.send({ ...twice, seq: ++a.seq }); await flush(a);
    assert.equal(full - h1.hp, PD.moveset.attacks.light.damage, 'one swing, one blow');
    console.log('A blow out of reach was refused; a swing claimed twice landed once.');

    // The first room together: its gate lifts for everyone; its lantern, lit as one of them walks up to it (pass 409),
    // becomes the party's checkpoint.
    await clear('gb-pair', a, b);
    await until(() => zone('gb-pair').gate.open, 2000, 'the first gate');
    const cp = zone('gb-pair').lantern;
    place(a, cp.x, cp.z); await seen(a, cp.x, cp.z);
    await until(() => app.sim.inspect().world.bonfires.some(l => l.lantern && l.id === 'gb-pair' && l.lit), 2000, 'the lantern lit');
    for (const p of [a, b]) {
      const f = await p.next('frame', 5000, m => m.frame.reached === 'gb-pair');
      assert.deepEqual([f.frame.checkpoint.x, f.frame.checkpoint.z, f.frame.reached], [cp.x, cp.z, 'gb-pair'], `${p.name} sees the lantern's checkpoint`);
    }
    console.log('The first room fell to both players; its gate and lantern reached both.');
    // A friend joining now starts where the party stands: at its checkpoint, the first room won.
    const c = await peer(origin, 'Cole'); peers.push(c);
    const late = (await c.next('start')).session;
    assert.deepEqual([late.spawn.x, late.spawn.z, late.from.checkpoint], [cp.x, cp.z, 'gb-pair'], 'a late friend joins at the checkpoint');
    assert.deepEqual([...late.from.zones], ['gb-pair']);
    c.ws.close(); await until(() => app.clients.size === 2, 3000, 'the late friend gone');
    console.log('A friend joining mid-level started at the party checkpoint.');

    // One of two down: nothing restarts. Both down: the level comes back from the checkpoint, the won room kept.
    const epoch = session.epoch;
    place(a, cp.x, cp.z, 0); await wait(1000);
    assert.equal(session.epoch, epoch, 'one fall alone restarts nothing');
    place(b, cp.x, cp.z, 0);
    const wiped = await started([a, b], m => m.session.epoch > epoch);
    assert.equal(wiped.session.drop, true, 'rebuilt in place');
    assert.deepEqual(wiped.session.from.zones, ['gb-pair']); assert.equal(wiped.session.from.checkpoint, 'gb-pair');
    assert.deepEqual([wiped.session.spawn.x, wiped.session.spawn.z], [cp.x, cp.z], 'back at the checkpoint');
    assert.equal(zone('gb-pair').gate.open, true); assert.equal(zone('gb-pair').actors.length, 0);
    assert.ok(!Game.enemies.some(e => e.zone === 'gb-pair'), 'the won room stays won');
    for (const p of [a, b]) place(p, cp.x, cp.z);
    console.log('A party wipe brought the level back from the checkpoint, the first room still won.');

    // The rest of the level, then the result.
    await clear('gb-group', a, b);
    await clear('gb-boss', a, b);
    await until(() => app.sim.state.complete, 2000, 'the level won');
    for (const p of [a, b]) await p.next('frame', 5000, m => m.frame.complete);
    console.log('The party cleared the greybox together.');

    // The doors: not from the hall, only from the doorway, and then everyone goes.
    const d = Game.level.story.doors.find(d => d.id === 'gb-door-b'), [x0, x1, z0, z1] = d.trigger;
    place(b, 120, 0); await seen(b, 120, 0);
    b.send({ type: 'door', epoch: session.epoch, seq: ++b.seq, door: d.id }); await flush(b);
    assert.equal(Game.level.id, 'story-greybox', 'a door from across the room is refused');
    const at = [(x0 + x1) / 2, (z0 + z1) / 2];
    place(b, ...at); await seen(b, ...at);
    b.send({ type: 'door', epoch: session.epoch, seq: ++b.seq, door: d.id });
    for (const p of [a, b]) feed.delete(p);
    const next = await started([a, b], m => m.session.story?.level === 'story-greybox-b');
    assert.equal(next.session.from, undefined, 'the next level from its start');
    assert.equal(Game.level.id, 'story-greybox-b');
    console.log('A door was refused from the hall and taken from its doorway; both went on to the second level.');
  } finally {
    clearInterval(feeder);
    for (const p of peers) p.ws.close();
    app.server.close(); app.close?.();
  }
  console.log('Story with friends passed.');
})().catch(e => { console.error(e); process.exit(1); });
