'use strict';
// Corvel's harbour (PLAN S4, js/levels/corvel.js, js/sea-dress.js) seen from fixed cameras, headless Edge on Normal:
// the frames a pass looks at while it works on the town's look, faster than a whole run (tools/corvel-play.cjs).
//   views (1280x720): the quay, the pier and his burning ship, the harbour from the water, the cliff road down to
//     the jetty, your ship at the jetty, the town from out at sea; then the chart at the helm (and at 844x390, the
//     phone) and the sail scene. Frames docs/scorecard/now/corvel-view-<name>.jpg; the frame rate in each view.
//   fires (1280x720): each burning floor (the level's `shifts`) burning, and the wharf's caught halfway through its
//     warning, from where a player fighting there sees it: corvel-view-fire-<hazard>.jpg (pass 237).
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/corvel-views.cjs [views] [chart] [sail] [fires] [only=<name,...>]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const out = path.join(__dirname, '..', 'docs', 'scorecard', 'now');
const args = process.argv.slice(2), only = (args.find(a => a.startsWith('only=')) || '').slice(5).split(',').filter(Boolean);
const parts = args.filter(a => !a.startsWith('only=')), want = p => !parts.length || parts.includes(p);
// [name, camera from, look at]
const VIEWS = [
  ['quay', [8, 2.4, -6], [40, 1.2, -14]],
  ['pier', [62, 3.2, -6], [96, 3, -50]],
  ['harbour', [40, 6, -70], [80, 8, 0]],
  ['cliff', [176, 16, 63], [219.5, 3, 60]],   // the stair-head down onto the wharf, turned off its foot since pass 241
  ['wharf', [192.4, 8, 26.5], [223, 3, 44.2]],
  ['road', [140, 18, 66], [175, 12, 57]],
  ['landing', [194, 13, 50], [205, 3, 58.5]],
  ['sea', [300, 20, -10], [150, 12, 50]],   // clear of his burning ship (pass 234)
  ['street', [14, 2.2, 0], [50, 1.6, -2]],
  // the hill re-sketched (pass 250): the fountain terrace from its south-west corner; the lane from the tavern's back,
  // the church terrace above it; the stair that turns; the square from its top; the church front; the street down to
  // the yard; the yard from the street's end; and the yard's back seen from the lane, barred
  ['fountain', [9, 14.5, 48.2], [20, 8, 66]],
  ['lane', [47, 11.5, 60], [80, 12, 72]],
  ['stair', [49, 12, 62], [53, 11, 79]],
  ['square', [63, 16.5, 77], [70, 13, 100]],
  ['church', [84, 16.5, 88], [56, 14, 108]],
  ['yardstreet', [90, 16.5, 96], [118, 12, 76]],
  ['loot', [119, 16, 80], [138, 12.5, 60]],
  ['back', [94, 12, 61], [120, 13, 59]],
];

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const errors = [];
  async function open(view, phone) {
    const ctx = await browser.newContext({ viewport: view, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message.slice(0, 300)));
    page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|favicon/.test(m.text())) errors.push('console: ' + m.text().slice(0, 300)); });
    await page.addInitScript(() => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false, fpsCounter: false }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
      localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
      localStorage.removeItem('combatArena.storyRun');
      localStorage.setItem('combatArena.storyRun.seen', JSON.stringify(['cv-opening', 'cv-sail', 'cv-gemini', 'cv-captain', 'cv-ambush']));
    });
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); storyRun.begin('corvel'); storyCutscene.stop(); });
    await page.waitForFunction(() => Game.level && Game.level.id === 'corvel' && Game.loading <= 0, null, { timeout: 90000 });
    return { page, ctx };
  }
  const fps = page => page.evaluate(() => new Promise(res => { const f = []; let last = performance.now();
    (function tick(now) { f.push(now - last); last = now; if (f.length < 90) requestAnimationFrame(tick); else { f.sort((a, b) => a - b); res(1000 / f[45]); } })(last); }));
  const shot = (page, name) => page.screenshot({ path: path.join(out, `corvel-view-${name}.jpg`), type: 'jpeg', quality: 80 });
  // Wins every fight (the result closed), the player at the helm: what a player sees when they reach the ship.
  const clearLevel = async page => {
    await page.evaluate(() => storyCutscene.stop());
    for (const id of await page.evaluate(() => Game.zones.map(z => z.id))) {
      await page.evaluate(id => { const z = Game.zones.find(q => q.id === id), c = z.checkpoint, p = Game.player;
        p.x = p.px = c.x; p.z = p.pz = c.z; p.y = p.py = world.floorY(c.x, c.z); storyCutscene.stop();
        for (const a of z.actors) if (a.alive()) { a.hp = 0; a.die(); } }, id);
      await page.waitForTimeout(200);
    }
  };
  try {
    if (want('views')) {
      const { page, ctx } = await open({ width: 1280, height: 720 });
      await page.addStyleTag({ content: '#storyCut{display:none!important}' });
      for (const [name, from, look] of VIEWS) {
        if (only.length && !only.includes(name)) continue;
        await page.evaluate(([from, look]) => storyCutscene.play({ id: 'view', shots: [{ time: 999, from, to: from, look }] }), [from, look]);
        await page.waitForTimeout(700);
        const f = await fps(page);
        await shot(page, name); console.log(`  ${name}: ${f.toFixed(0)} fps`);
      }
      await ctx.close();
    }
    if (want('fires')) {
      const { page, ctx } = await open({ width: 1280, height: 720 });
      await page.addStyleTag({ content: '#storyCut{display:none!important}' });
      // [hazard, camera from, look at, warning share (null: burning)]
      for (const [name, from, look, warn] of [['market-east', [62, 3.6, -3], [76, 0.4, 0]], ['tower-front', [109, 17, 63], [110, 12, 76]],
        ['wharf-middle', [216, 6.5, 33], [228, 3, 45]], ['wharf-middle-warning', [216, 6.5, 33], [228, 3, 45], 0.5]]) {
        if (only.length && !only.includes(name)) continue;
        await page.evaluate(warn => { const k = world.kit; k.starts = k.shifts.map(s => k.time - (warn === undefined ? s.warn + 5 : s.warn * warn)); arenaKit.apply(world); }, warn);   // the world holds under the view's cut: applied by hand
        await page.evaluate(([from, look]) => storyCutscene.play({ id: 'view', shots: [{ time: 999, from, to: from, look }] }), [from, look]);
        await page.waitForTimeout(700);
        const f = await fps(page);
        await shot(page, 'fire-' + name); console.log(`  fire-${name}: ${f.toFixed(0)} fps`);
      }
      await ctx.close();
    }
    for (const [label, view, phone] of [['', { width: 1280, height: 720 }, false], ['-phone', { width: 844, height: 390 }, true]]) {
      if (!want('chart') && !want('sail')) break;
      if (phone && !want('chart')) continue;
      const { page, ctx } = await open(view, phone);
      await clearLevel(page);
      await page.waitForFunction(() => storyResult.open || storyCutscene.active, null, { timeout: 20000 });
      await page.evaluate(() => storyCutscene.stop());
      await page.waitForFunction(() => storyResult.open, null, { timeout: 20000 });
      await page.evaluate(() => storyResult.close());
      // Walk onto the helm from the jetty.
      await page.evaluate(() => { const p = Game.player; p.x = p.px = 214.8; p.z = p.pz = 66.8; p.y = p.py = 3; p.yaw = p.pyaw = 0; Game.cam.yaw = 0; Game.updateCamera(0, true); });
      await page.waitForTimeout(500);
      if (!phone) await shot(page, 'deck');
      await page.evaluate(() => { const p = Game.player; p.x = p.px = 214.2; p.z = p.pz = 69; });
      await page.waitForFunction(() => storyChart.open, null, { timeout: 5000 });
      await page.waitForTimeout(400);
      await shot(page, 'chart' + label);
      console.log(`  chart${label}: ${(await page.evaluate(() => storyChart.text)).replace(/\s+/g, ' ')}`);
      if (!phone && want('sail')) {
        await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
        await page.waitForFunction(() => storyCutscene.active && storyCutscene.id === 'cv-sail', null, { timeout: 5000 });
        await page.addStyleTag({ content: '#storyCut .skip{display:none!important}' });
        await page.waitForTimeout(1900); await shot(page, 'sail-1');
        await page.waitForTimeout(2400); await shot(page, 'sail-2');
        await page.waitForFunction(() => Game.level.id !== 'corvel' && Game.loading <= 0, null, { timeout: 30000 });
        console.log(`  sailed to ${await page.evaluate(() => Game.level.id)}`);
      }
      await ctx.close();
    }
  } catch (e) { errors.push(e.message.split('\n')[0]); }
  finally { await browser.close(); app.server.close(); app.close?.(); }
  console.log(errors.length ? 'errors:\n  ' + errors.join('\n  ') : 'console clean');
  process.exit(errors.length ? 1 : 0);
})();
