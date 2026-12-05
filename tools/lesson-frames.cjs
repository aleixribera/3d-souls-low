'use strict';
// Lesson cards and the corner controls tip as a player sees them on Gull Rock (pass 274, Aleix's note 16: the keyboard
// way, two hands on the keys), headless Edge on Normal, at desktop (keyboard) and phone (touch) size.
// Frames docs/scorecard/now/lesson-<card>-<desktop|phone>.jpg.
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/lesson-frames.cjs [card ...]   (default: move block light)
require('../tests/low-priority.cjs');
const fs = require('node:fs'), path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');
const out = path.join(__dirname, '..', 'docs', 'scorecard', 'now'), cards = process.argv.slice(2).length ? process.argv.slice(2) : ['move', 'block', 'light'];
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ channel: 'msedge', headless: true }), errors = [];
  try {
    for (const [name, view, phone] of [['desktop', { width: 1280, height: 720 }, false], ['phone', { width: 844, height: 390 }, true]]) {
      const ctx = await browser.newContext({ viewport: view, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone });
      const page = await ctx.newPage();
      page.on('pageerror', e => errors.push(e.message.slice(0, 300)));
      await page.addInitScript(() => {
        localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ v: 3, graphics: 'normal', volume: 0, lessons: true, fpsCounter: false }));
        localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
        localStorage.removeItem('combatArena.storyRun'); localStorage.removeItem('combatArena.lessons');
        localStorage.setItem('combatArena.storyRun.seen', JSON.stringify(['gr-opening', 'cv-opening']));
      });
      await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`);
      await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
      await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); storyRun.begin('gull-rock'); });
      await page.waitForFunction(() => Game.level && Game.loading <= 0, null, { timeout: 90000 });
      await page.evaluate(() => { if (typeof storyCutscene !== 'undefined') storyCutscene.stop(); });
      for (const id of cards) {
        await page.evaluate(id => { Game.paused = false; lessons.show(id); }, id);
        await page.waitForTimeout(900);
        await page.screenshot({ path: path.join(out, `lesson-${id}-${name}.jpg`), type: 'jpeg', quality: 80 });
        console.log(`  ${id} ${name}: ${(await page.evaluate(() => document.getElementById('lessonKeys').textContent + ' | ' + document.getElementById('lessonText').textContent))}`);
      }
      if (!phone) console.log(`  corner tips: ${await page.evaluate(() => document.getElementById('controlsTipsRows').textContent)}`);
      await ctx.close();
    }
  } catch (e) { errors.push(e.message.split('\n')[0]); }
  finally { await browser.close(); app.server.close(); }
  console.log(errors.length ? 'errors:\n  ' + errors.join('\n  ') : 'console clean');
  process.exit(errors.length ? 1 : 0);
})();
