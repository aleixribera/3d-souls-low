'use strict';
// A slow game bundle must recover (the slow-load note clears once the game is ready); a bundle that fails to load must
// remain an error. The page is served by Vite with no lobby (src/main.ts imports the game's modules, src/game/index.js).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('./browser.cjs');
const out = path.join(__dirname, '../.scratch/startup');
const baseline = process.argv.includes('--baseline');
(async () => {
  const vite = await (await import('vite')).createServer({ configFile: path.join(__dirname, '..', 'vite.config.mts'), logLevel: 'error',
    server: { host: '127.0.0.1', port: 0, hmr: false, ws: false, watch: null } });
  await vite.listen();
  fs.mkdirSync(out, { recursive: true });
  let browser;
  try {
    browser = await chromium.launch({ headless: true, ...(process.env.ARENA_EDGE_PATH
      ? { executablePath: process.env.ARENA_EDGE_PATH } : { channel: 'msedge' }) });
    const url = new URL('combat-arena-3d.html#dev', vite.resolvedUrls.local[0]).href;
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.addInitScript(() => localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'bare', volume: 0 })));
    await page.routeWebSocket('**', socket => socket.close());
    let release;
    const delayed = new Promise(resolve => { release = resolve; });
    await page.route('**/src/game/index.js*', async route => { await delayed; await route.continue(); });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.locator('#bootError:not(.hidden)').waitFor({ timeout: 20000 });
    const slowText = await page.locator('#bootError .msg').textContent();
    await page.screenshot({ path: path.join(out, baseline ? 'before-slow.png' : 'slow.png') });
    release();
    await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.evaluate(() => { Game.manualClock = true; });
    await page.screenshot({ path: path.join(out, baseline ? 'before-ready.png' : 'ready.png') });
    const visible = await page.locator('#bootError').isVisible();
    if (baseline) {
      assert.equal(visible, true, 'reproduce: successful boot leaves the timeout error covering the title');
      console.log('REPRODUCED: ready game still covered by timeout error:', slowText);
      return;
    }
    assert.match(slowText, /Still loading/);
    assert.equal(visible, false, 'slow-loading status clears when ready');
    await page.waitForFunction(() => !!window.__arena.tests, null, { timeout: 20000 });
    await page.setViewportSize({ width: 360, height: 740 });
    await page.screenshot({ path: path.join(out, 'ready-phone.png') });
    await page.close();
    const failed = await browser.newPage({ viewport: { width: 360, height: 740 } });
    await failed.routeWebSocket('**', socket => socket.close());
    await failed.route('**/src/game/index.js*', route => route.abort());
    await failed.goto(url, { waitUntil: 'domcontentloaded' });
    await failed.waitForFunction(() => window.__bootShown, null, { timeout: 30000 });
    assert.match(await failed.locator('#bootError .msg').textContent(), /did not load/);
    await failed.evaluate(() => window.__bootComplete());
    assert.equal(await failed.locator('#bootError').isVisible(), true, 'completion never hides an actual failure');
    assert.match(await failed.locator('#bootError .msg').textContent(), /did not load/);
    await failed.screenshot({ path: path.join(out, 'failed-phone.png') });
    console.log('PASS: slow asset recovers, dev tests load, real failed asset remains named, desktop/phone captured');
  } finally {
    if (browser) await browser.close();
    await vite.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
