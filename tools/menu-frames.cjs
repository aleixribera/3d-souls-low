'use strict';
// PLAN S2b's menus as built (direction A): the title, its More, the Boss Rush lobby, the lobby's More sheet and the
// Story menu, at desktop (1280x720), phone upright (390x844) and phone on its side (844x390, as it is played), each
// with the menus' scene behind it (js/lobby-scene.js; pass 222: the ship's deck, the harbour).
//   node tools/browser-lock.cjs run <pass> -- node tools/menu-frames.cjs
// Out: docs/scorecard/now/menu-<screen>-<desktop|phone>.jpg. Fails on a page error.
//   --out <dir>   write the frames there instead (a quick look while working); --only <desktop|phone|phone-wide> one size.
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const out = path.resolve(arg('--out') || path.join(__dirname, '..', 'docs', 'scorecard', 'now'));
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const errors = [];
  try {
    for (const [w, h, tag] of [[1280, 720, 'desktop'], [390, 844, 'phone'], [844, 390, 'phone-wide']].filter(s => !arg('--only') || s[2] === arg('--only'))) {
      const page = await browser.newPage({ viewport: { width: w, height: h } });
      page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
      await page.addInitScript(() => {
        localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
        localStorage.setItem('combatArena.onlineName', 'Wanderer');
      });
      await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
      const shot = async name => { await page.waitForFunction(() => (!lobbyScene.wanted() || lobbyScene.ready) && getComputedStyle(document.getElementById('view')).opacity === '1', null, { timeout: 30000 }); await page.waitForTimeout(900);   // built and faded in (js/lobby-scene.js)
        await page.screenshot({ path: path.join(out, `menu-${name}-${tag}.jpg`), type: 'jpeg', quality: 72 }); };
      await page.evaluate(() => Game.showMenu('main')); await shot('title');
      await page.evaluate(() => Game.showMenu('more')); await shot('more');
      await page.evaluate(() => { Game.showMenu('main'); Game.select(Game.menuItems.findIndex(it => it.name === 'Story')); Game.confirm(); });   // the title's Story, as a player opens it
      await page.waitForFunction(() => lobbyScene.kind === 'story', null, { timeout: 30000 }); await shot('story');
      await page.evaluate(() => { Game.showMenu('main'); multiplayer.join(); });
      await page.waitForFunction(() => !document.getElementById('lobbyLeader').hidden, null, { timeout: 30000 }); await shot('rush');
      await page.locator('#lobbyMore').click(); await shot('rush-more');
      const scene = await page.evaluate(() => lobbyScene.kind);
      if (scene !== 'rush') errors.push(`the lobby's scene is ${scene}`);
      await page.close();
      console.log('menus', tag);
    }
  } finally { await browser.close(); app.server.close(); }
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  console.log('menu frames: docs/scorecard/now/menu-*.jpg');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
