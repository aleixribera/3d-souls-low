'use strict';
// Standalone browser-suite runner, so renderer checks can run in a fresh process.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('./browser.cjs');
const { createServer } = require('../server/index.cjs');
// The pass's warm browser (tools/warm-browser.cjs), when one is up for this checkout: the filter runs in its warm test
// page (the same 640x360 at half resolution), so nothing launches or loads. A shard, another size or software GL
// launches its own as before.
async function warm() {
  if (process.env.ARENA_SHARD || process.env.ARENA_VIEWPORT || process.env.ARENA_SCALE || process.env.ARENA_SOFTWARE_GL || process.env.CI || process.env.ARENA_WARM === '0') return false;
  const t0 = Date.now();
  let r;
  try { r = await require('../tools/warm-browser.cjs').request('tests', { filter: process.argv[2] || '' }, l => console.log(l)); }
  catch (e) { if (e.code === 'NOWARM') return false; throw e; }
  const { results, messages } = r;
  const output = path.resolve('.scratch/multiplayer-solo'); fs.mkdirSync(output, { recursive: true });
  fs.writeFileSync(path.join(output, 'results.json'), JSON.stringify({ results, messages }, null, 2));
  console.log(`${results.summary} (warm browser, ${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  console.log(`slowest:\n  ${results.slowest.join('\n  ')}`);
  if (results.failed?.length) throw new Error(results.failed.join('\n'));
  return true;
}
(async () => {
  if (await warm()) return;
  const app = createServer({ dev: true });
  await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ channel: 'msedge', headless: true, warm: false,
    args: process.env.ARENA_SOFTWARE_GL ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [] });
  const messages = [];
  try {
    // 640x360 CSS pixels drawn at half resolution (deviceScaleFactor 0.5, so the game's pixel ratio is 0.5 and the canvas
    // 320x180): under software WebGL (CI) the suite waits mostly on SwiftShader filling pixels (the duel regressions:
    // 520 of 597 s), while menus and the HUD still lay out at 640x360 (a 320x180 page failed a menu layout test).
    // ARENA_VIEWPORT=WxH and ARENA_SCALE=<deviceScaleFactor> pick others.
    const [width, height] = (process.env.ARENA_VIEWPORT || '640x360').split('x').map(Number);
    const scale = Number(process.env.ARENA_SCALE || 0.5);
    if (!(width > 0 && height > 0)) throw new Error(`ARENA_VIEWPORT must be WxH, not "${process.env.ARENA_VIEWPORT}"`);
    if (!(scale > 0)) throw new Error(`ARENA_SCALE must be a positive number, not "${process.env.ARENA_SCALE}"`);
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
    page.on('console', m => { if (['error', 'warning'].includes(m.type())) messages.push(m.text()); });
    // A script that throws while the page loads (a test suite with a syntax error) would silently drop its tests: fail.
    const loadErrors = []; let loading = true;
    page.on('pageerror', e => { messages.push(e.stack); if (loading) loadErrors.push(e.message); });
    // One line per test as it ends, so a run cut short by a timeout still shows how far it got and what was slow.
    let done = 0;
    await page.exposeFunction('__testProgress', ({ name, ok, ms }) => {
      done++; if (!ok || ms > 5000 || process.env.ARENA_TEST_PROGRESS) console.log(`${String(done).padStart(4)} ${ok ? 'ok  ' : 'FAIL'} ${(ms / 1000).toFixed(1).padStart(6)} s  ${name}`);
    });
    await page.addInitScript(() => localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'bare', volume: 0 })));
    await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`);
    const loadFailed = () => new Error(`the page threw while loading:\n  ${loadErrors.join('\n  ')}`);
    try {
      await page.waitForFunction(() => window.__arenaReady && window.__arena.tests, { timeout: 120000 });
      await page.waitForFunction(() => typeof MODELLAB !== 'undefined', { timeout: 120000 });   // loaded after every suite
    } catch (e) { throw loadErrors.length ? loadFailed() : e; }
    loading = false;
    if (loadErrors.length) throw loadFailed();
    // ARENA_SHARD=k/n (1-based k): run only that slice of the suite, as one of n parallel CI jobs.
    const m = /^(\d+)\/(\d+)$/.exec(process.env.ARENA_SHARD || ''), shard = m ? [m[1] - 1, +m[2]] : null;
    if (process.env.ARENA_SHARD && !(shard && shard[0] >= 0 && shard[0] < shard[1])) throw new Error(`ARENA_SHARD must be k/n with 1 <= k <= n, not "${process.env.ARENA_SHARD}"`);
    // Shards split by each test's time on CI (tools/shard-weights.cjs refreshes it); a missing file splits by count.
    let weights = null;
    try { weights = JSON.parse(fs.readFileSync(path.join(__dirname, 'shard-weights.json'), 'utf8')); } catch (e) { /* by count */ }
    const results = await page.evaluate(async ([filter, shard, weights]) => { Game.manualClock = true; return __arena.tests.run(filter, { shard, weights }); }, [process.argv[2] || '', shard, weights]);
    const output = path.resolve('.scratch/multiplayer-solo'); fs.mkdirSync(output, { recursive: true });
    fs.writeFileSync(path.join(output, shard ? `results-${shard[0] + 1}of${shard[1]}.json` : 'results.json'), JSON.stringify({ results, messages }, null, 2));   // shards run side by side
    console.log(results.summary);
    console.log(`slowest:\n  ${results.slowest.join('\n  ')}`);
    if (results.failed?.length) throw new Error(results.failed.join('\n'));
  } finally { await browser.close(); await app.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
