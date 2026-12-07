'use strict';
// The phone's device report end to end (PLAN.md item 9 slice d), in headless Edge with the iPhone 15 Pro's landscape
// profile against a local server: a Practice fight played by touch for over `minPlay` s, an error thrown in the page,
// then the page hidden (as when the phone locks); the report must reach the server's replay door with the frame rate,
// preset, OS, insets, mode and the error. A desktop page must send nothing. Prints tools/devices.cjs's reading.
// Exit 1 on any failure. Usage: node tools/device-report-check.cjs
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { promisify } = require('node:util');
const execFile = promisify(require('node:child_process').execFile);
const { chromium, devices } = require('playwright');
require('../tests/browser.cjs');   // idle priority for the browser
const { createServer } = require('../server/index.cjs');
const { config: C } = require('../src/game/net-protocol.js').ArenaNet;

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arena-device-check-'));
  const app = createServer({ dev: true, replayDir: path.join(dir, 'replays'), boardFile: path.join(dir, 'board.json'), trustProxy: false });
  await new Promise(r => app.server.listen(0, '127.0.0.1', r)); await new Promise(r => app.replayServer.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.server.address().port}/`, door = `http://127.0.0.1:${app.replayServer.address().port}`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const bad = [], ok = msg => console.log('  ok: ' + msg), fail = msg => { console.log('  FAIL: ' + msg); bad.push(msg); };
  const reports = async () => (await (await fetch(door + '/api/devices')).json()).reports;
  const open = async (profile, hash = '#dev') => {
    const ctx = await browser.newContext(profile), page = await ctx.newPage();
    await page.addInitScript(() => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
    });
    await page.goto(base + 'combat-arena-3d.html' + hash);
    await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    return { ctx, page };
  };
  try {
    // A desktop page reports nothing.
    const desk = await open({ viewport: { width: 1280, height: 720 } });
    (await desk.page.evaluate(() => deviceReport.on)) ? fail('a desktop page reports') : ok('a desktop page does not report');
    await desk.ctx.close();

    const { ctx, page } = await open({ ...devices['iPhone 15 Pro landscape'] });
    (await page.evaluate(() => deviceReport.on)) ? ok('the phone reports') : fail('the phone does not report');
    const t0 = Date.now();
    await page.evaluate(async () => {
      Game.startFight('pillagerCaptain');
      while (!(Game.player && Game.loading <= 0 && !Game.pendingLoad)) await new Promise(r => setTimeout(r, 100));
      Game.player.maxHp = Game.player.hp = 1e7;
      const b = Game.enemies.find(e => e.isBoss()); b.hp = 1e6; Game.setLock?.(b);
    });
    await page.tap('canvas#view', { position: { x: 200, y: 200 } }).catch(() => {});   // the touch controls on
    await page.evaluate(() => setTimeout(() => { throw new Error('device report probe'); }));
    await page.waitForFunction(min => deviceReport.playTime >= min + 1, C.device.minPlay, { timeout: 90000, polling: 500 });
    ok(`${C.device.minPlay + 1} s of play counted ${((Date.now() - t0) / 1000).toFixed(0)} s after the fight was asked for`);
    (await reports()).length ? fail('sent before the page went') : ok('nothing sent mid-fight before a minute');
    // The phone locks: the page is hidden.
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    let list = [];
    for (let i = 0; i < 20 && !list.length; i++) { await page.waitForTimeout(250); list = await reports(); }
    const r = list[0];
    if (!r) fail('no report reached the server');
    else {
      const want = { os: /^iOS \d+\.\d+$/, preset: /^normal$/, mode: /^practice$/, version: /^v\d+\.\d+\.\d+$/ };
      for (const [k, re] of Object.entries(want)) re.test(String(r[k])) ? ok(`${k}: ${r[k]}`) : fail(`${k}: ${r[k]}`);
      r.fps.avg > 0 && r.fps.low > 0 && r.fps.low <= r.fps.avg + 1 && r.fps.frames > 100 ? ok(`fps ${r.fps.avg} avg, ${r.fps.low} 1% low, ${r.fps.frames} frames`) : fail('fps ' + JSON.stringify(r.fps));
      r.play >= C.device.minPlay ? ok(`play ${r.play} s`) : fail('play ' + r.play);
      r.touch === true ? ok('touch on') : fail('touch ' + r.touch);
      r.gpu ? ok(`gpu: ${r.gpu}`) : fail('no GPU name');
      Math.max(r.screen?.w, r.screen?.h) === 852 && r.screen?.dpr === 3 && r.insets && 't' in r.insets ? ok(`screen ${r.screen.w}x${r.screen.h}@${r.screen.dpr}, insets ${JSON.stringify(r.insets)}`) : fail('screen ' + JSON.stringify(r.screen));
      r.errorCount >= 1 && r.errors.some(e => e.includes('device report probe')) ? ok(`error: ${r.errors[0]}`) : fail('errors ' + JSON.stringify(r.errors));
    }
    await ctx.close();
    // Not execFileSync: the server answering it runs in this process.
    console.log('\n' + (await execFile(process.execPath, [path.join(__dirname, 'devices.cjs'), '--url', door])).stdout);
  } finally { await browser.close(); await app.close(); fs.rmSync(dir, { recursive: true, force: true }); }
  if (bad.length) { console.log(`device-report-check: ${bad.length} failed`); process.exit(1); }
  console.log('device-report-check: passed');
})().catch(e => { console.error(e); process.exit(1); });
