'use strict';
// Open World co-op (goal 5) over the real server: a host opens a world, a friend joins by its code; both send input
// and get snapshots from their own hero's side, each showing the other; a friend leaving keeps the world; the host
// leaving closes it. node tests/ow-coop.cjs
const assert = require('node:assert/strict');
const WebSocket = require('../server/node_modules/ws');
const { createServer } = require('../server/index.cjs');

(async () => {
  const { HEAD, FOE_STRIDE, PROJ_STRIDE } = await import('../src/ow/sim/world.ts');
  const app = createServer({ replayDir: null });
  await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `ws://127.0.0.1:${app.server.address().port}/ow`, origin = `http://127.0.0.1:${app.server.address().port}`;
  const client = () => new Promise((resolve, reject) => {
    const ws = new WebSocket(url, { origin }), c = { ws, msgs: [], snaps: [], waiting: [] };
    ws.on('message', (data, binary) => {
      if (binary) { c.snaps.push(new Float32Array(new Uint8Array(data).buffer)); return; }
      const m = JSON.parse(data); c.msgs.push(m);
      for (const w of [...c.waiting]) if (w.test(m)) { c.waiting.splice(c.waiting.indexOf(w), 1); w.resolve(m); }
    });
    c.send = m => ws.send(JSON.stringify(m));
    c.next = (t, ms = 8000) => { const old = c.msgs.find(m => m.t === t); if (old) { c.msgs.splice(c.msgs.indexOf(old), 1); return Promise.resolve(old); }
      return new Promise((res, rej) => { const w = { test: m => m.t === t, resolve: res }; c.waiting.push(w); setTimeout(() => rej(new Error('no ' + t)), ms); }); };
    ws.on('open', () => resolve(c)); ws.on('error', reject);
  });
  const wait = ms => new Promise(r => setTimeout(r, ms));
  try {
    const host = await client(), friend = await client();
    host.send({ t: 'host', seed: 3, save: null });
    const { code } = await host.next('hosted');
    assert.match(code, /^[A-Z]{4}$/, 'the host gets a code');
    friend.send({ t: 'join', code: 'ZZZZ', save: null });
    assert.equal((await friend.next('error')).message, 'No world with that code.');
    friend.send({ t: 'join', code: code.toLowerCase(), save: { v: 1, xp: 500, captains: {}, chests: [], found: [], gear: [], trees: { combat: [], will: [], sea: [] } } });
    assert.equal((await friend.next('joined')).hero, 1, 'the friend joins as hero 1');
    // the host walks; the friend sees them move in the others' block
    const otherX = s => { const n = s[26], m = s[27], k = HEAD + n * FOE_STRIDE + m * PROJ_STRIDE; return s[k] > 0 ? s[k + 2] : NaN; };
    for (let i = 0; i < 40; i++) { host.send({ t: 'in', mx: 1, mz: 0, hold: 0, press: 0 }); await wait(16); }
    await wait(100);
    const fs1 = friend.snaps.at(-1), hs1 = host.snaps.at(-1);
    assert.ok(fs1 && hs1, 'both get snapshots');
    assert.ok(Math.abs(otherX(fs1) - hs1[1]) < 0.5, 'the friend sees the host where the host is');
    assert.equal(fs1[15] > hs1[15], true, 'each sees their own level');
    assert.ok(Math.abs(otherX(hs1) - fs1[1]) < 0.5, 'and the host sees the friend');
    // the friend leaves: the world goes on; the host leaves: it closes
    friend.ws.close(); await wait(150);
    assert.equal([...app.owWorlds.rooms.values()][0].world.heroes.length, 1, 'a friend leaving leaves the world');
    const late = await client();
    late.send({ t: 'join', code, save: null }); await late.next('joined');
    host.ws.close();
    await late.next('closed');
    assert.equal(app.owWorlds.rooms.size, 0, 'the host leaving closes it');
    late.ws.close();
    console.log('ow-coop: ok');
  } finally { await app.close(); }
})().catch(e => { console.error(e); process.exit(1); });
