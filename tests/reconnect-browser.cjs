'use strict';
const assert = require('node:assert/strict');
const { pinRush, selectRush } = require('./browser-adventure.cjs');
const { chromium } = require('./browser.cjs');
const { createServer } = require('../server/index.cjs');
const { config: C } = require('../js/net-protocol.js');
const t0 = Date.now(), step = name => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${name}`);   // where a hang stops, in CI's log
(async () => {
  const app = createServer({ dev: true, firstPick: false });
  pinRush(app, ['ostrey']);
  await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
  // Each player gets a browser of its own, as two friends on two machines do (pass 352): two game pages in one headless
  // browser share its GPU process, and beside a page in a fight each shader program a loading page links waited 0.25-0.8 s
  // (91 programs: the joiner's load 2.9 s in its own browser, 50-56 s beside the other here; ~140 s on CI's software GL).
  const browsers = [];
  const errors = [], suspended = new WeakSet();
  const url = 'http://127.0.0.1:' + app.server.address().port + '/combat-arena-3d.html#dev';
  async function player(name) {
    const browser = await chromium.launch({ channel: 'msedge', headless: true }); browsers.push(browser);
    const context = await browser.newContext({ viewport: { width: 1000, height: 700 } });
    const page = await context.newPage();
    await page.routeWebSocket('**/lobby', route => {
      const server = route.connectToServer();
      route.onMessage(message => { if (!suspended.has(page)) server.send(message); });
      server.onMessage(message => route.send(message));
    });
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(name => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'bare', volume: 0 })); localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
      if (!localStorage.getItem('combatArena.onlineName')) localStorage.setItem('combatArena.onlineName', name);
    }, name);
    // 'commit', not 'load': on CI's software GL a joiner's load event beside a frozen leader passed 30 s (main, 2026-12-03);
    // the ready wait below is the real gate.
    await page.goto(url, { waitUntil: 'commit', timeout: 120000 });
    await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.locator('#menuList .title-lead').click();
    await page.waitForFunction(() => multiplayer.connected);
    return page;
  }
  async function ready(page) {
    await page.waitForFunction(() => multiplayer.info.ready && Game.loading <= 0 && multiplayer.info.receivedFrames > 2,
      null, { timeout: 180000 });   // CI's software GL: a joiner's first frames took over 90 s once (v7.206.0)
  }

  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const save = page => page.evaluate(() => {
    const p = Game.player; input.clear(); Game.setLock(null); Game.retarget = false;
    p.x = Game.spawn.x + 1; p.z = Game.spawn.z; p.y = world.floorY(p.x, p.z, Game.spawn.y); p.yaw = 0.7;
    p.vx = p.vy = p.vz = 0; p.grounded = true; p.setState(PS.IDLE); p.savePrev();
    p.hp = 61; p.item('flask').count = 1;
    progress.setName('Remembered knight');
    return { x: p.x, y: p.y, z: p.z, hp: p.hp, flasks: p.item('flask').count };
  });
  const assertSaved = async (page, saved) => {
    const current = await page.evaluate(() => {
      const p = Game.player;
      return { x: p.x, y: p.y, z: p.z, hp: p.hp, flasks: p.item('flask').count };
    });
    for (const [key, value] of Object.entries(saved)) assert.ok(Math.abs(current[key] - value) < 0.05, key + ' is recovered: ' + current[key] + '/' + value);
    assert.equal(await page.evaluate(() => progress.name), 'Remembered knight');
    await page.waitForFunction(() => multiplayer.info.players.some(p => p.id === multiplayer.info.self && p.name === 'Remembered knight'));
  };
  try {
    step('leader joins'); const a = await player('Leader');
    await selectRush(a); await a.locator('#lobbyStart').click(); await ready(a);
    const epoch = app.session.epoch, oldId = await a.evaluate(() => multiplayer.info.self);
    // Hold the boss still and wound her: the run's state every reconnect must find again.
    for (const e of app.sim.inspect().Game.enemies) e.update = () => {};
    const boss = app.sim.inspect().Game.duel; boss.hp -= 30;
    const wounded = hp => a.waitForFunction(hp => Game.duel && Math.abs(Game.duel.hp - hp) < 0.5, hp);
    await wounded(boss.hp);

    step('freeze the leader');
    // Reproduce a lone leader's suspended tab, followed by a new active joiner.
    const devtools = await a.context().newCDPSession(a);
    // Some headless browser activations thaw a page; also suppress its outgoing stream to keep this fixture suspended.
    suspended.add(a); await devtools.send('Page.setWebLifecycleState', { state: 'frozen' });
    const frozenAt = app.sim.state.time;
    await wait((C.stalePlayer + 0.2) * 1000);
    assert.ok(app.sim.state.time > frozenAt + 2, 'the only frozen browser cannot stop the server clock');
    step('friend joins'); const b = await player('Friend'); await ready(b);
    await b.waitForFunction(() => multiplayer.info.self === multiplayer.info.leader);
    assert.equal(await b.locator('#lobbyLeader').count(), 1);
    assert.equal(app.session.epoch, epoch, 'a new leader enters the existing run');
    step('thaw the leader'); suspended.delete(a); await devtools.send('Page.setWebLifecycleState', { state: 'active' }); await ready(a);
    assert.equal(await a.evaluate(() => multiplayer.info.self), oldId, 'thaw/recovery retains identity');
    const saved = await save(a);
    // The next pose carries it; on a loaded CI runner a page's frames (and so its poses) can stall for seconds (v7.x, 2026-12-04:
    // a 5 s wait missed the flask while a joiner's load took 128 s), so the waits on a pose allow 20 s.
    for (const until = Date.now() + 20000; app.clients.get(oldId).pose?.flasks !== 1 && Date.now() < until;) await a.waitForTimeout(50);
    assert.equal(app.clients.get(oldId).pose.flasks, 1);

    step('transport failure');
    // A transport failure restores personal state once, rather than creating a full-health character.
    // Wait for the rejoin on the server, a new socket for the same id: the page is offline only for its 1 s retry delay, and
    // on CI's loaded software GL one frame outlasted it, so a frame-polled wait for !connected never saw it (pass 318).
    const dropped = app.clients.get(oldId).ws; dropped.terminate();
    for (const until = Date.now() + 60000; (app.clients.get(oldId)?.ws ?? dropped) === dropped && Date.now() < until;) await wait(100);
    assert.notEqual(app.clients.get(oldId)?.ws ?? dropped, dropped, 'the page rejoins after its socket drops');
    await ready(a); assert.equal(await a.evaluate(() => multiplayer.info.self), oldId);
    await assertSaved(a, saved);
    assert.equal(app.session.epoch, epoch);
    await wounded(boss.hp);

    step('reload');
    // A hard reload uses the private persisted credential too.
    await a.reload(); await a.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await a.locator('#menuList .title-lead').click(); await ready(a);
    assert.equal(await a.evaluate(() => multiplayer.info.self), oldId); await assertSaved(a, saved);

    step('menu recovery');
    // Recover a title/menu fallback without a refill, and retry repeated transport failures.
    await a.evaluate(() => Game.showMenu('main')); await ready(a);
    await a.waitForFunction(() => Game.mode === 'play'); await assertSaved(a, saved);
    await b.route('**/api/lobby', route => route.abort());
    const friendId = await b.evaluate(() => multiplayer.info.self);
    if (!app.clients.get(friendId)) throw new Error(`the friend ${friendId} is not on the server: ${JSON.stringify([...app.clients.keys()])}, ` +
      JSON.stringify(await b.evaluate(() => ({ connected: multiplayer.connected, self: multiplayer.info.self, players: multiplayer.info.players.map(p => p.id), mode: Game.mode }))));
    app.clients.get(friendId).ws.terminate(); await b.waitForFunction(() => !multiplayer.connected);
    await wait(3500); await b.unroute('**/api/lobby'); await ready(b);
    assert.equal(await b.evaluate(() => multiplayer.info.self), friendId);

    step('leave and removal');
    // Deliberate leave/removal cancels retries but keeps the run and saved resources.
    // The pose carrying the spent flask reaches the server before the leave (the rejoin restores what it last heard).
    await a.evaluate(() => { Game.player.item('flask').count = 0; });
    for (const until = Date.now() + 20000; app.clients.get(oldId).pose?.flasks !== 0 && Date.now() < until;) await a.waitForTimeout(50);
    assert.equal(app.clients.get(oldId).pose.flasks, 0);
    await a.evaluate(() => multiplayer.leave());
    app.clients.get(friendId).ws.close(1008, 'Removed by the lobby leader.');
    await b.waitForFunction(() => !multiplayer.connected); await wait(1200);
    // Each socket's close handshake waits on its page; on a loaded CI runner that can take seconds (pass 281: 1 left after 1.2 s).
    for (const until = Date.now() + 15000; app.clients.size && Date.now() < until;) await wait(100);
    assert.equal(app.clients.size, 0, `still on the server: ${JSON.stringify([...app.clients.keys()])} (leader ${oldId}, friend ${friendId})`); assert.equal(app.session.epoch, epoch);
    const emptyAt = app.sim.state.time; await wait(250);
    assert.ok(app.sim.state.time > emptyAt + 0.1, 'the empty lobby keeps simulating');
    step('rejoin'); await a.bringToFront(); await a.evaluate(() => multiplayer.join()); await ready(a);
    assert.equal(await a.evaluate(() => multiplayer.info.self), oldId);
    await assertSaved(a, { ...saved, flasks: 0 });
    assert.equal(app.session.epoch, epoch);
    assert.deepEqual(errors, []);
    console.log('Browsers: lone frozen leader/new active joiner, live empty run, same identity/name/resources across transport loss, reload, menu recovery and explicit leave; retries and removal passed.');
  } finally {
    // Teardown is bounded: a page's socket or the server's keep-alive once held the close past CI's limit after every
    // check had passed (v7.193.0, run 44870837769). Each close gets 10 s, then the process ends on its own result.
    step('teardown');
    const bounded = p => Promise.race([p.catch(() => {}), new Promise(r => setTimeout(r, 10000).unref())]);
    await Promise.all(browsers.map(b => bounded(b.close()))); await bounded(app.close());
  }
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => process.exit());
