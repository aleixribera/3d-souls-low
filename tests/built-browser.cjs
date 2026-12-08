'use strict';
// The built page (dist/, `npm run build`) through the production server, in a real browser: the dev server runs the
// game's modules one by one, the build bundles them into shared chunks, and only this sees the difference (the build of
// 1855081e lost the Story's levels: a shared chunk ran before the levels pushed themselves, vite.config.mts).
//   - the page boots to the title in the players' order (`?lazy`) with no error on its console;
//   - Boss Rush alone's frame (alone.html) builds its simulation;
//   - the title's Open World opens its page (open-world.html, src/ow), which boots clean; the player lands on each
//     island and fights there (the test bot playing).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('./browser.cjs');
const { createServer } = require('../server/index.cjs');

if (!fs.existsSync(path.join(__dirname, '..', 'dist', 'combat-arena-3d.html'))) { console.error('built-browser: run `npm run build` first'); process.exit(1); }
const KNOWN = [/^Model "lancerOfAsh" has \d+ triangles/,   // warnings the game prints on purpose
  /GL Driver Message \(OpenGL, Performance, .*\): GPU stall due to ReadPixels/];   // software GL's own note on the browser's frame capture, not the game's

(async () => {
  const app = createServer({ replayDir: null });
  await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${app.server.address().port}`;
  const browser = await chromium.launch({ headless: true, ...(process.env.ARENA_EDGE_PATH
    ? { executablePath: process.env.ARENA_EDGE_PATH } : { channel: 'msedge' }) });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !KNOWN.some(k => k.test(m.text()))) errors.push(`${m.type()}: ${m.text()}`); });
    await page.addInitScript(() => localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'bare', volume: 0 })));
    await page.goto(`${origin}/combat-arena-3d.html?lazy`);
    await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    assert.equal(await page.evaluate(() => STORY_LEVELS.length > 10 && ALL_LEVELS.some(l => l.id === 'corvel')), true, 'the Story\'s levels are in');
    await page.waitForTimeout(1500);   // the title's first frames
    assert.deepEqual(errors, [], 'a clean console on the built page');

    const frame = await browser.newPage(), frameErrors = [];
    frame.on('pageerror', e => frameErrors.push(e.message));
    await frame.goto(`${origin}/alone.html`);
    await frame.waitForFunction(() => window.host && window.ArenaLobby, null, { timeout: 60000 });
    assert.equal(await frame.evaluate(() => { window.host.start('arena', 'hollow'); return window.host.inspect().Game.enemies.length > 0; }), true,
      'Boss Rush alone\'s frame starts a fight');
    assert.deepEqual(frameErrors, [], 'no errors in the alone frame');

    // The Open World, from the title
    await page.evaluate(() => { Game.showMenu('main'); Game.menuItems.find(i => i.name === 'Open World').go(); });
    await page.waitForFunction(() => window.__ow && window.__ow.ready, null, { timeout: 60000 });
    assert.ok(await page.evaluate(() => window.__ow.loadMs) < 3000, 'the open world loads in under 3 s');
    for (const [id, poi] of [['palmrest', 'camp'], ['thornkey', 'camp'], ['grimhold', 'fort']]) {
      const before = await page.evaluate(() => window.__ow.tally.hit || 0);
      await page.evaluate(([id, poi]) => { window.__ow.teleport(id, poi); window.__ow.bot(true); }, [id, poi]);
      await page.waitForFunction(([id, n]) => window.__ow.island === id && (window.__ow.tally.hit || 0) > n + 3, [id, before], { timeout: 30000 });
      await page.evaluate(() => window.__ow.bot(false));
    }
    assert.deepEqual(errors, [], 'a clean console in the open world');
    // islands build in pieces between frames (laptop, 2026-12-07: one 150 ms build made sailing hitch).
    const slice = await page.evaluate(() => window.__ow.longestSlice);
    // Builds started under the loading screen are not counted: the first one there measured 99 ms in a piece on software
    // GL while the page was still loading (Firstlight Isle, 2026-12-08), and nobody sails then.
    // The bound catches a build done in one go (150+ ms) without failing on a busy software-GL runner, where a garbage
    // collection inside one 3 ms piece measured 25 ms (CI, 2026-12-07); the laptop's longest piece is about 5 ms.
    assert.ok(slice < 50, `an island builds in pieces, not in one go (longest ${slice.toFixed(1)} ms: ${await page.evaluate(() => window.__ow.longestAt)})`);
    console.log(`built-browser: island builds ${JSON.stringify(await page.evaluate(() => window.__ow.islandLoadMs))}, longest piece ${slice.toFixed(1)} ms`);
    console.log('built-browser: the built page boots clean in the players\' order; the alone frame builds its simulation; the open world opens from the title and fights on all three islands');
  } finally {
    await browser.close(); app.server.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
