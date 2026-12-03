'use strict';
// Corvel's harbour (PLAN S4, js/levels/corvel.js, js/sea-dress.js) seen from fixed cameras, headless Edge on Normal:
// the frames a pass looks at while it works on the town's look, faster than a whole run (tools/corvel-play.cjs).
//   views (1280x720): the quay, the pier and his burning ship, the harbour from the water, the cliff road down to
//     the jetty, your ship at the jetty, the town from out at sea; then the chart at the helm (and at 844x390, the
//     phone) and the sail scene. Frames docs/scorecard/now/corvel-view-<name>.jpg; the frame rate in each view.
//   scenes (1280x720, pass 252): Brann's entrance played from the stair's foot, a frame in each shot
//     (corvel-view-entrance-<1..4>.jpg) and the game camera when it ends (entrance-after); the cutting: the bend as you come
//     down to it (cutting-approach), its cue (cutting-cue) and the rearguard springing off the rocks (cutting-leap).
//   fires (1280x720): each burning floor (the level's `shifts`) burning, and the wharf's caught halfway through its
//     warning, from where a player fighting there sees it: corvel-view-fire-<hazard>.jpg (pass 237).
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/corvel-views.cjs [views] [scenes] [chart] [sail] [fires] [only=<name,...>]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const out = path.join(__dirname, '..', 'docs', 'scorecard', 'now');
const args = process.argv.slice(2), only = (args.find(a => a.startsWith('only=')) || '').slice(5).split(',').filter(Boolean);
const parts = args.filter(a => !a.startsWith('only=')), want = p => !parts.length || parts.includes(p);
// The wharf's layout turned off the stair's foot (pass 241; js/levels/corvel.js `WF`): an old point to where it is now.
const FOOT0 = [206, 62], FOOT = [202.433, 58.947], WA = -0.3;
const WF = (x, z) => { const dx = x - FOOT0[0], dz = z - FOOT0[1]; return [FOOT[0] + dx * Math.cos(WA) - dz * Math.sin(WA), FOOT[1] + dx * Math.sin(WA) + dz * Math.cos(WA)]; };
const WFy = yaw => yaw - WA;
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
  ['cutting-top', [170, 60, 56], [170, 0, 57]],   // (pass 252) the cutting from above: the bend between its two outcrops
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
    if (want('scenes')) {
      const { page, ctx } = await open({ width: 1280, height: 720 });
      await page.addStyleTag({ content: '#storyCut .skip{display:none!important}' });
      const put = (x, z, y, yaw) => page.evaluate(([x, z, y, yaw]) => { const p = Game.player; p.x = p.px = x; p.z = p.pz = z; p.y = p.py = world.floorY(x, z, y);
        p.yaw = p.pyaw = yaw; p.vx = p.vz = 0; Game.cam.yaw = yaw; Game.updateCamera(0, true); }, [x, z, y, yaw]);
      const walk = async ms => { await page.keyboard.down('KeyW'); await page.waitForTimeout(ms); await page.keyboard.up('KeyW'); };
      const at = (i, t) => page.waitForFunction(([i, t]) => storyCutscene.shot > i || (storyCutscene.shot === i && storyCutscene.shotTime >= t) || !storyCutscene.active, [i, t], { timeout: 30000 });
      const roadA = (d, k = 0) => [147 + Math.cos(-0.38) * d - Math.sin(-0.38) * k, 62.5 + Math.sin(-0.38) * d + Math.cos(-0.38) * k];
      const yawA = Math.PI / 2 + 0.38;
      for (const id of await page.evaluate(() => Game.zones.map(z => z.id).filter(id => id !== 'cv-cutting' && id !== 'cv-captain')))   // the way down open
        await page.evaluate(id => { for (const a of Game.zones.find(q => q.id === id).actors) if (a.alive()) { a.hp = 0; a.die(); } }, id);
      await page.waitForTimeout(600);
      if (!only.length || only.includes('cutting')) {
        await put(...roadA(6), 12, yawA); await page.waitForTimeout(700); await shot(page, 'cutting-approach');
        await put(...roadA(13.5), 12, yawA); await walk(500);
        await page.waitForFunction(() => storyCutscene.id === 'cv-cutting', null, { timeout: 10000 });
        await at(0, 1.6); await shot(page, 'cutting-cue');
        await page.waitForFunction(() => !storyCutscene.active, null, { timeout: 30000 });
        await page.keyboard.down('KeyW');
        await page.waitForFunction(() => Game.zones.find(z => z.id === 'cv-cutting').actors.some(a => a.state === ES.LEAP), null, { timeout: 10000 }).catch(() => {});
        await page.keyboard.up('KeyW'); await page.waitForTimeout(250); await shot(page, 'cutting-leap');
        await page.waitForTimeout(1200); await shot(page, 'cutting-fight');
        console.log(`  cutting: ${await page.evaluate(() => Game.zones.find(z => z.id === 'cv-cutting').actors.map(a => a.def.id + ' ' + a.state + ' y ' + a.y.toFixed(1)).join(', '))}`);
        await page.evaluate(() => { for (const a of Game.zones.find(q => q.id === 'cv-cutting').actors) if (a.alive()) { a.hp = 0; a.die(); } });
        await page.waitForTimeout(800);
      }
      if (!only.length || only.includes('entrance')) {
        await page.waitForFunction(() => Game.player.alive() && !storyCutscene.active, null, { timeout: 30000 });
        await page.evaluate(() => { Game.player.hp = Game.player.maxHp ?? Game.player.hp; });
        await page.evaluate(() => { const z = Game.zones.find(q => q.id === 'cv-captain'); return z.actors[0].offstage; }).then(o => console.log(`  Brann off stage before his entrance: ${o}`));
        await put(201, 58.6, 3.5, Math.PI / 2 + 0.3); await walk(600);
        await page.waitForFunction(() => storyCutscene.id === 'cv-captain', null, { timeout: 10000 });
        await at(0, 1.3); await shot(page, 'entrance-1');
        await at(1, 0.75); await shot(page, 'entrance-2');
        await at(2, 0.3); await shot(page, 'entrance-3');
        await at(3, 1.4); await shot(page, 'entrance-4');
        await page.waitForFunction(() => !storyCutscene.active, null, { timeout: 30000 });
        await page.waitForTimeout(500); await shot(page, 'entrance-after');
        console.log(`  entrance: ${await page.evaluate(() => { const e = Game.zones.find(q => q.id === 'cv-captain').actors[0]; return e.state + ' at ' + [e.x, e.y, e.z].map(v => v.toFixed(1)).join(', ') + ' drawn ' + !e.asleep; })}`);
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
      // (pass 252) in the wharf's turned layout since pass 241 (WF, as tools/corvel-play.cjs): the stale point put the camera in her hull
      await page.evaluate(([x, z, yaw]) => { const p = Game.player; p.x = p.px = x; p.z = p.pz = z; p.y = p.py = 3; p.yaw = p.pyaw = yaw; Game.cam.yaw = yaw; Game.updateCamera(0, true); }, [...WF(219, 68.4), WFy(-Math.PI / 2)]);
      await page.waitForTimeout(500);
      if (!phone) await shot(page, 'deck');
      await page.evaluate(([x, z]) => { const p = Game.player; p.x = p.px = x; p.z = p.pz = z; }, WF(214.2, 69));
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
