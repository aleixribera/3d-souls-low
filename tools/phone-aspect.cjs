'use strict';
// The picture's shape on an iPhone (Aleix, 2026-12-02: "the iphone screen is stretched"). The iPhone 15 Pro's
// profile in headless Edge (touch, 3x), a Practice fight, in landscape, in portrait and across rotations. At each
// moment it measures the canvas as laid out (its CSS box) against the drawing buffer and the camera's aspect: any gap
// is a stretched picture. iOS Safari's own habits are modelled where Edge does not have them: the rotation's resize
// event arriving while innerWidth/innerHeight still give the old shape, and innerHeight counting the strip under a
// collapsed toolbar that the fixed canvas does not cover.
// Frames: docs/scorecard/now/phone-aspect-<tag>-<suffix>.jpg (suffix from the 1st argument, default "now").
// Exit 1 when a moment is stretched by more than 1%.
// Usage: node tools/phone-aspect.cjs [suffix]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, devices } = require('playwright');
require('../tests/browser.cjs');   // idle priority for the browser
const { createServer } = require('../server/index.cjs');

const out = path.join(__dirname, '..', 'docs', 'scorecard', 'now');
const suffix = process.argv[2] || 'now';
const phone = devices['iPhone 15 Pro'], land = devices['iPhone 15 Pro landscape'];

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const bad = [];
  try {
    const ctx = await browser.newContext({ ...land, userAgent: undefined });
    const page = await ctx.newPage();
    page.on('pageerror', e => bad.push('page error: ' + e.message.slice(0, 160)));
    await page.addInitScript(() => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
      // iOS's habits, switched on by the script: stale sizes during a rotation, and a taller innerHeight.
      const real = { w: Object.getOwnPropertyDescriptor(window, 'innerWidth') || Object.getOwnPropertyDescriptor(Window.prototype, 'innerWidth'),
        h: Object.getOwnPropertyDescriptor(window, 'innerHeight') || Object.getOwnPropertyDescriptor(Window.prototype, 'innerHeight') };
      window.__ios = { frozen: null, extraH: 0 };
      Object.defineProperty(window, 'innerWidth', { configurable: true, get() { return __ios.frozen ? __ios.frozen.w : real.w.get.call(window); } });
      Object.defineProperty(window, 'innerHeight', { configurable: true, get() { return __ios.frozen ? __ios.frozen.h : real.h.get.call(window) + __ios.extraH; } });
    });
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.evaluate(async () => {
      Game.startFight('pillagerCaptain');
      while (!(Game.player && Game.loading <= 0 && !Game.pendingLoad)) await new Promise(r => setTimeout(r, 100));
      Game.player.maxHp = Game.player.hp = 1e7;
      const b = Game.enemies.find(e => e.isBoss()); b.hp = 1e6; Game.setLock?.(b);
    });
    const measure = async tag => {
      await page.waitForTimeout(700);
      const m = await page.evaluate(() => {
        const c = document.getElementById('view'), box = c.clientWidth / c.clientHeight;
        return { box: `${c.clientWidth}x${c.clientHeight}`, buffer: `${c.width}x${c.height}`, cam: camera.aspect,
          bufferK: c.width / c.height / box, camK: camera.aspect / box };
      });
      const worst = Math.max(Math.abs(m.bufferK - 1), Math.abs(m.camK - 1));
      await page.screenshot({ path: path.join(out, `phone-aspect-${tag}-${suffix}.jpg`), type: 'jpeg', quality: 70 });
      const line = `${tag}: box ${m.box}, buffer ${m.buffer} (x${m.bufferK.toFixed(3)}), camera ${m.cam.toFixed(3)} (x${m.camK.toFixed(3)})`;
      console.log(`  ${worst > 0.01 ? 'STRETCHED' : 'ok'}: ${line}`);
      if (worst > 0.01) bad.push(line);
    };
    // The resize event of a rotation comes while the sizes still read the old shape; the new ones arrive with no event.
    const rotate = async to => {
      await page.evaluate(() => { __ios.frozen = { w: innerWidth, h: innerHeight }; });
      await page.setViewportSize(to.viewport);
      await page.waitForTimeout(100);
      await page.evaluate(() => { __ios.frozen = null; });
    };
    await measure('landscape');
    await page.evaluate(() => { __ios.extraH = 40; window.dispatchEvent(new Event('resize')); });   // Safari's toolbar collapsed: innerHeight counts the strip below
    await measure('toolbar');
    await page.evaluate(() => { __ios.extraH = 0; window.dispatchEvent(new Event('resize')); });
    await rotate(phone); await measure('portrait');
    await rotate(land); await measure('rotated');
    await ctx.close();
  } finally { await browser.close(); await app.close(); }
  if (bad.length) { console.log(`phone-aspect: ${bad.length} stretched`); process.exit(1); }
  console.log('phone-aspect: passed');
})().catch(e => { console.error(e); process.exit(1); });
