'use strict';
// PLAN S2b's path through the menus, as a player walks it, by keys (desktop) and by touch (a phone on its side): the
// title, Story's menu and Back, Boss Rush's lobby and Back, then Story's main action into play, pause and back to play.
// The pad walks the same path in the page (tests/suite-menus.js, `Menus: the pad`).
//   node tools/browser-lock.cjs run <pass> -- node tools/menu-path.cjs
// Prints each step; fails on the first step that does not land, or on a page error.
require('../tests/low-priority.cjs');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

(async () => {
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const errors = [];
  try {
    for (const way of ['keys', 'touch']) {
      const touch = way === 'touch';
      const context = await browser.newContext(touch ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } });
      const page = await context.newPage();
      page.on('pageerror', e => errors.push(`${way}: ${e.message.slice(0, 200)}`));
      await page.addInitScript(() => {
        localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
        localStorage.setItem('combatArena.onlineName', 'Wanderer');
        localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
      });
      await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
      const state = () => page.evaluate(() => ({ screen: Game.screen, mode: Game.mode, lobby: multiplayer.panelOpen, scene: lobbyScene.scene }));
      const expect = async (what, ok, timeout = 30000) => {
        try { await page.waitForFunction(ok, null, { timeout }); console.log(`${way}: ${what}`); }
        catch (e) { throw new Error(`${way}: ${what} did not happen (${JSON.stringify(await state())})`); }
      };
      const tap = async locator => { if (touch) await locator.tap(); else await locator.click(); };
      const word = name => page.locator('#menuList button', { hasText: new RegExp(`^${name}$`) });
      await page.evaluate(() => Game.showMenu('main'));
      await expect('the title on the deck', () => Game.screen === 'main' && lobbyScene.scene === 'deck');
      if (touch) await tap(word('Story')); else { while (await page.evaluate(() => Game.menuItems[Game.selected].name) !== 'Story') await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); }
      await expect('Story opens its own menu in the harbour', () => Game.screen === 'storyPick' && lobbyScene.scene === 'harbour');
      if (touch) await tap(page.locator('#menuFootActions button', { hasText: 'Back' })); else await page.keyboard.press('Escape');
      await expect('Back returns to the title', () => Game.screen === 'main');
      if (touch) await tap(word('Boss Rush')); else { while (await page.evaluate(() => Game.menuItems[Game.selected].name) !== 'Boss Rush') await page.keyboard.press('ArrowUp'); await page.keyboard.press('Enter'); }
      await expect('Boss Rush opens its lobby on the deck', () => multiplayer.panelOpen && !document.getElementById('lobbyLeader').hidden && lobbyScene.scene === 'deck');
      if (touch) await tap(page.locator('#lobbyLeave')); else await page.keyboard.press('Escape');
      await expect('Back returns to the title', () => !multiplayer.panelOpen && Game.screen === 'main');
      if (touch) await tap(word('Story')); else { while (await page.evaluate(() => Game.menuItems[Game.selected].name) !== 'Story') await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); }
      await expect('Story again', () => Game.screen === 'storyPick');
      if (touch) await tap(page.locator('#menuList .ui-primary')); else await page.keyboard.press('Enter');   // the focus is on the main action
      await expect('the main action starts the Story', () => Game.mode === 'play' && Game.loading <= 0 && !!Game.player, 120000);
      await page.waitForTimeout(1500);
      if (touch) {
        await page.evaluate(() => { if (typeof storyCutscene !== 'undefined' && storyCutscene.active) storyCutscene.stop(); });
        await page.waitForFunction(() => !document.getElementById('touchPad').hidden, null, { timeout: 15000 }).catch(() => {});
        await tap(page.locator('[data-touch=pause]'));
      } else await page.keyboard.press('Escape');
      await expect('pause', () => Game.mode === 'pause' && Game.screen === 'pause');
      if (touch) await tap(word('Resume')); else await page.keyboard.press('Escape');
      await expect('back to play', () => Game.mode === 'play');
      await context.close();
    }
  } finally { await browser.close(); app.server.close(); }
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  console.log('menu path: keys and touch, title to Story and Boss Rush and back, play, pause, play');
  process.exit(0);
})().catch(e => { console.error(e.message || e); process.exit(1); });
