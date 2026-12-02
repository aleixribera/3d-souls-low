'use strict';
// The controls panel and the FPS counter as a player sees them (pass 183, PLAN Now 5b), without #dev: a fresh browser's
// first Practice fight shows the panel and no counter; its third shows neither; Options' "FPS counter" brings the counter.
// Frames: docs/scorecard/now/controls-panel-{first,third}-{desktop,phone}.jpg. Usage: node tools/controls-panel-check.cjs
// One headless Edge, closed at the end; idle priority through tests/low-priority.cjs. Exit 1 on a failed check.
require('../tests/low-priority.cjs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const OUT = 'docs/scorecard/now';
(async () => {
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const fails = [], errors = [];
  const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) fails.push(what); };
  try {
    for (const [name, w, h] of [['desktop', 1280, 720], ['phone', 844, 390]]) {
      const page = await browser.newPage({ viewport: { width: w, height: h } });
      page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
      await page.addInitScript(() => localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false })));
      await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
      const fight = async () => {
        await page.evaluate(() => { Game.startFight('pillagerCaptain'); });
        await page.waitForFunction(() => Game.player && Game.loading <= 0 && Game.mode === 'play', null, { timeout: 120000 });
        await page.evaluate(() => { for (const e of Game.enemies) e.update = function () {}; });   // a still foe: the frame shows the HUD, not a fight
        await page.waitForTimeout(1500);
        return page.evaluate(() => ({ panel: !document.getElementById('controlsTips').hidden,
          fps: getComputedStyle(document.getElementById('fpsCounter')).display !== 'none' }));
      };
      const first = await fight();
      await page.screenshot({ path: path.join(OUT, `controls-panel-first-${name}.jpg`), type: 'jpeg', quality: 62 });
      check(first.panel && !first.fps, `${name}: the first fight shows the panel, no FPS counter (${JSON.stringify(first)})`);
      await fight();
      const third = await fight();
      await page.screenshot({ path: path.join(OUT, `controls-panel-third-${name}.jpg`), type: 'jpeg', quality: 62 });
      check(!third.panel && !third.fps, `${name}: the third fight shows neither (${JSON.stringify(third)})`);
      const on = await page.evaluate(() => { settings.fpsCounter = true; applySettings(); return !document.getElementById('fpsCounter').hidden; });
      check(on, `${name}: Options' FPS counter shows it`);
      await page.close();
    }
    check(!errors.length, `console clean ${errors.join(' | ')}`);
  } finally { await browser.close(); app.server.close(); }
  process.exit(fails.length ? 1 : 0);
})();
