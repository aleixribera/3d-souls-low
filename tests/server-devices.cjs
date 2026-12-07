'use strict';
// The phone's device reports (server/devices.cjs, PLAN.md item 9d): a report POSTed by the game's own page is cleaned
// and kept, read back only on the replay door (never the public port), refused from another origin, too big, too
// often or malformed, and kept across a restart in DEVICE_FILE. Real sockets on 127.0.0.1, port 0.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createServer } = require('../server/index.cjs');
const { createDevices, clean } = require('../server/devices.cjs');
const { config: C } = require('../src/game/net-protocol.js').ArenaNet;

const report = (extra = {}) => ({ session: 'abc123def456', seq: 0, version: 'v7.230.0', os: 'iOS 18.2', ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X)',
  standalone: true, touch: true, preset: 'normal', graphics: 'auto', gpu: 'Apple GPU', cores: 6, memory: 0,
  screen: { w: 852, h: 393, dpr: 3 }, viewport: { w: 852, h: 393 }, insets: { t: 0, r: 59, b: 21, l: 59 },
  mode: 'practice', play: 60.2, fps: { avg: 58.73, low: 40, worst: 51.2, frames: 3535 }, errorCount: 1, errors: ['x is undefined (game.js:10)'], ...extra });

// clean(): only known fields, typed and capped.
{
  const r = clean(report({ evil: 1, ua: 'u'.repeat(1000), mode: 'hack', fps: { avg: 'fast', low: 1e9 }, errors: Array(20).fill('e<script>'), insets: { t: -5, r: 'x' } }));
  assert.equal(r.evil, undefined);
  assert.equal(r.ua.length, 240);
  assert.equal(r.mode, null);
  assert.equal(r.fps.avg, null); assert.equal(r.fps.low, 1000);
  assert.equal(r.errors.length, C.device.errors); assert.equal(r.errors[0], 'escript');
  assert.deepEqual(r.insets, { t: 0, r: null, b: null, l: null });
  assert.equal(clean({ ...report(), session: 'no spaces!' }), null);
  assert.equal(clean(null), null); assert.equal(clean([1]), null);
}

// add(): one per address per gap, `perHour` in all, the newest `keep`.
{
  let t = 1e12; const d = createDevices({ now: () => t });
  assert.equal(d.add(report(), 'a'), 'ok');
  assert.equal(d.add(report(), 'a'), 'soon');
  assert.equal(d.add(report(), 'b'), 'ok');
  t += C.device.gap * 1000; assert.equal(d.add(report(), 'a'), 'ok');
  assert.equal(d.add(report({ session: 'otherphone01' }), 'a'), 'ok', 'another phone at the same address');
  assert.equal(d.add({ junk: true }, 'c'), 'bad');
  for (let i = 3; i < C.device.perAddress; i++) assert.equal(d.add(report({ session: 'spam' + String(i).padStart(6, '0') }), 'a'), 'ok');
  assert.equal(d.add(report({ session: 'spamlast0000' }), 'a'), 'full', 'the hour is full for one address');
  for (let i = C.device.perAddress + 1; i < C.device.perHour; i++) assert.equal(d.add(report()), 'ok');
  assert.equal(d.add(report()), 'full', 'the hour is full');
  t += 3600e3; assert.equal(d.add(report()), 'ok', 'a new hour');
  assert.equal(d.list(t).length, 1);
}

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arena-devices-'));
  const opts = { replayDir: path.join(dir, 'replays'), boardFile: path.join(dir, 'board.json'), trustProxy: false };
  let app = createServer(opts);
  const listen = async a => {
    await new Promise(r => a.server.listen(0, '127.0.0.1', r)); await new Promise(r => a.replayServer.listen(0, '127.0.0.1', r));
    return [`http://127.0.0.1:${a.server.address().port}`, `http://127.0.0.1:${a.replayServer.address().port}`];
  };
  try {
    let [pub, door] = await listen(app);
    const post = (body, headers = {}) => fetch(pub + '/' + C.device.path, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body),
      headers: { 'Content-Type': 'application/json', Origin: pub, ...headers } });
    assert.equal((await post(report(), { Origin: 'https://elsewhere.example' })).status, 403, 'another origin');
    assert.equal((await post(report(), { 'Content-Type': 'text/plain' })).status, 403, 'not JSON');
    assert.equal((await post('{nope')).status, 400, 'bad JSON');
    assert.equal((await post({ session: 'x' })).status, 400, 'not a report');
    assert.equal((await post(report({ errors: ['x'.repeat(C.device.maxBody)] }))).status, 413, 'too big');
    assert.equal((await post(report())).status, 204, 'kept');
    assert.equal((await post(report({ seq: 1 }))).status, 429, 'too soon from the same address');
    // Out on the replay door only.
    assert.equal((await fetch(pub + '/api/devices')).status, 404, 'not on the public port');
    assert.equal((await fetch(pub + '/' + C.device.path)).status, 404, 'no GET of the reports');
    let got = await (await fetch(door + '/api/devices?since=0')).json();
    assert.equal(got.reports.length, 1);
    const r = got.reports[0];
    assert.equal(r.os, 'iOS 18.2'); assert.equal(r.fps.avg, 58.7); assert.equal(r.insets.l, 59); assert.ok(r.at > 0);
    assert.equal(r.address, undefined, 'no address kept');
    assert.equal((await (await fetch(door + `/api/devices?since=${r.at + 1}`)).json()).reports.length, 0, 'since');
    // Kept across a restart, beside the board's file.
    assert.ok(fs.existsSync(path.join(dir, 'devices.jsonl')));
    await app.close(); app = createServer(opts); [pub, door] = await listen(app);
    got = await (await fetch(door + '/api/devices')).json();
    assert.equal(got.reports.length, 1, 'read back after a restart');
    // No replay door, no reports taken (nothing could read them).
    const bare = createServer({ replayDir: null, boardFile: null }); await new Promise(r => bare.server.listen(0, '127.0.0.1', r));
    const bp = `http://127.0.0.1:${bare.server.address().port}`;
    assert.equal((await fetch(bp + '/' + C.device.path, { method: 'POST', body: JSON.stringify(report()), headers: { 'Content-Type': 'application/json', Origin: bp } })).status, 405);
    await bare.close();
    console.log('server-devices: ok');
  } finally { await app.close(); fs.rmSync(dir, { recursive: true, force: true }); }
})().catch(e => { console.error(e); process.exit(1); });
