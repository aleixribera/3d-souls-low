'use strict';
// Corvel, the big island (PLAN S4, js/levels/corvel.js since pass 310, js/sea-dress.js) seen from fixed cameras, headless
// Edge on Normal: the frames a pass looks at while it works on the island's look, faster than a whole run (tools/corvel-play.cjs).
//   views (1280x720): each place from head height at its way in (tools/corvel-frames.cjs ISLE), the island from out at
//     sea and from above; then his deck and the chart at the helm (and at 844x390, the phone) and the sail scene.
//     Frames docs/scorecard/now/corvel-view-<name>.jpg; the frame rate in each view.
//   scenes (1280x720): Brann's entrance, walked up the gangway from the pier, a frame in each shot
//     (corvel-view-entrance-<1..2>.jpg) and the game camera when it ends (entrance-after).
//   fires (1280x720): each burning floor (the level's `shifts`: the bell tower's fall on the church square) burning,
//     and caught halfway through its warning, from the square: corvel-view-fire-<hazard>.jpg (pass 237).
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/corvel-views.cjs [views] [scenes] [chart] [sail] [fires] [only=<name,...>]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const out = path.join(__dirname, '..', 'docs', 'scorecard', 'now');
const args = process.argv.slice(2), only = (args.find(a => a.startsWith('only=')) || '').slice(5).split(',').filter(Boolean);
const parts = args.filter(a => !a.startsWith('only=')), want = p => !parts.length || parts.includes(p);
// The places as tools/corvel-frames.cjs ISLE has them ([place, x, z, floor y, looking at (x, z)]): each seen from 3.5 m
// over its floor, looking 1.5 m over it at its point.
const ISLE = [
  ['landing', -6, -96, 0, [60, -30]], ['quay', 32, -58, 0, [32, -20]], ['market', 35, 6, 0, [70, 25]], ['terrace', 65, 59, 6, [65, 72]],
  ['square', 66, 74, 6, [66, 100]], ['street', 108, 87, 7.5, [140, 87]], ['church', 142, 87, 12, [180, 95]], ['cliff', 189, 62, 12, [189, 30]],
  ['fort', 189, 18, 16, [195, -30]], ['pier-stair', 168, -42, 16, [110, -42]], ['pier', 134, -42, 3, [90, -44]], ['deck', 92, -40, 5, [87, -58]],
];
// [name, camera from, look at], in the order you walk the island, then the whole of it
const VIEWS = [
  ...ISLE.map(([name, x, z, y, at]) => [name, [x, y + 3.5, z], [at[0], y + 1.5, at[1]]]),
  ['sea', [60, 25, -150], [95, 10, 10]], ['bay-top', [95, 200, -90], [95, 0, 10]],
];
// The pier's end, before the gangway (x 94-100) onto his deck: where his entrance is walked from.
const PIER_END = [103, -44, 3, -Math.PI / 2];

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
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ v: 3, graphics: 'normal', volume: 0, lessons: false, fpsCounter: false }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
      localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
      localStorage.removeItem('combatArena.storyRun');
      localStorage.setItem('combatArena.storyRun.seen', JSON.stringify(['cv-opening', 'cv-sail', 'cv-gemini']));
    });
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); storyRun.begin('corvel'); storyCutscene.stop(); });
    await page.waitForFunction(() => Game.level && Game.level.id === 'corvel' && Game.loading <= 0, null, { timeout: 90000 });
    // the fights' intros counted as played: none takes the camera from a view (his entrance and the sail still play)
    await page.evaluate(() => { for (const c of Game.level.story.cutscenes) if (/^cv-intro-/.test(c.id)) storyRun.run.played.add(c.id); storyCutscene.stop(); });
    return { page, ctx };
  }
  const fps = page => page.evaluate(() => new Promise(res => { const f = []; let last = performance.now();
    (function tick(now) { f.push(now - last); last = now; if (f.length < 90) requestAnimationFrame(tick); else { f.sort((a, b) => a - b); res(1000 / f[45]); } })(last); }));
  const shot = (page, name) => page.screenshot({ path: path.join(out, `corvel-view-${name}.jpg`), type: 'jpeg', quality: 80 });
  // Wins every fight (the result closed), the player at the helm: what a player sees when they reach the ship.
  const clearLevel = async page => {
    await page.evaluate(() => storyCutscene.stop());
    for (const id of await page.evaluate(() => Game.zones.map(z => z.id))) {
      await page.evaluate(id => { const z = Game.zones.find(q => q.id === id), p = Game.player, c = z.checkpoint || (z.actors[0] && z.actors[0].home) || p;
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
    if (want('scenes')) {
      const { page, ctx } = await open({ width: 1280, height: 720 });
      await page.addStyleTag({ content: '#storyCut .skip{display:none!important}' });
      const put = (x, z, y, yaw) => page.evaluate(([x, z, y, yaw]) => { const p = Game.player; p.x = p.px = x; p.z = p.pz = z; p.y = p.py = world.floorY(x, z, y);
        p.yaw = p.pyaw = yaw; p.vx = p.vz = 0; Game.cam.yaw = yaw; Game.updateCamera(0, true); }, [x, z, y, yaw]);
      const at = (i, t) => page.waitForFunction(([i, t]) => storyCutscene.shot > i || (storyCutscene.shot === i && storyCutscene.shotTime >= t) || !storyCutscene.active, [i, t], { timeout: 30000 });
      for (const id of await page.evaluate(() => Game.zones.map(z => z.id).filter(id => id !== 'cv-brann')))   // the way to his ship open
        await page.evaluate(id => { for (const a of Game.zones.find(q => q.id === id).actors) if (a.alive()) { a.hp = 0; a.die(); } }, id);
      await page.waitForTimeout(600);
      if (!only.length || only.includes('entrance')) {
        await page.waitForFunction(() => Game.player.alive() && !storyCutscene.active, null, { timeout: 30000 });
        await page.evaluate(() => { Game.player.hp = Game.player.maxHp ?? Game.player.hp; });
        await page.evaluate(() => { const z = Game.zones.find(q => q.id === 'cv-brann'); return z.actors[0].offstage; }).then(o => console.log(`  Brann off stage before his entrance: ${o}`));
        await put(...PIER_END); await page.keyboard.down('KeyW');
        await page.waitForFunction(() => storyCutscene.id === 'cv-brann', null, { timeout: 15000 }).finally(() => page.keyboard.up('KeyW'));
        await at(0, 1.3); await shot(page, 'entrance-1');
        await at(1, 1.2); await shot(page, 'entrance-2');
        await page.waitForFunction(() => !storyCutscene.active, null, { timeout: 30000 });
        await page.waitForTimeout(500); await shot(page, 'entrance-after');
        console.log(`  entrance: ${await page.evaluate(() => { const e = Game.zones.find(q => q.id === 'cv-brann').actors[0]; return e.state + ' at ' + [e.x, e.y, e.z].map(v => v.toFixed(1)).join(', ') + ' drawn ' + !e.asleep; })}`);
      }
      await ctx.close();
    }
    if (want('fires')) {
      const { page, ctx } = await open({ width: 1280, height: 720 });
      await page.addStyleTag({ content: '#storyCut{display:none!important}' });
      // [hazard, camera from, look at, warning share (null: burning)]
      for (const [name, from, look, warn] of [['tower-front', [172, 16, 90], [195, 12, 106]], ['tower-front-warning', [172, 16, 90], [195, 12, 106], 0.5]]) {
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
      // On his deck amidships facing aft (tools/corvel-play.cjs HELM_WALK), then onto the helm (the level's `helm.at`).
      await page.evaluate(([x, z, yaw]) => { const p = Game.player; p.x = p.px = x; p.z = p.pz = z; p.y = p.py = world.floorY(x, z, 6); p.yaw = p.pyaw = yaw; Game.cam.yaw = yaw; Game.updateCamera(0, true); }, [87, -51, Math.PI]);
      await page.waitForTimeout(500);
      if (!phone) await shot(page, 'deck-aft');
      await page.evaluate(() => { const p = Game.player, [x, z] = Game.level.story.helm.at; p.x = p.px = x; p.z = p.pz = z; p.y = p.py = world.floorY(x, z, 6); });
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
        await page.waitForTimeout(2600); await shot(page, 'sail-3');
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
