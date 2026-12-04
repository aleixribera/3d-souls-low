'use strict';
// Corvel's places as the player sees them (PLAN S4, js/levels/corvel.js; pass 270): headless Edge on Normal, 1280x720
// at 1x, the game camera behind the player standing at each place's way in, facing into it, its foes at their posts.
// Faster than a whole run (tools/corvel-play.cjs) and the frames a judge of the town's look gets: no HUD fights, no
// effects in the way. Frames docs/scorecard/now/corvel-frame-<place>.jpg (or .scratch/corvel-frames-<label>/).
// `town`: the Burning Town's places instead (js/levels/burning-town.js), the same way, as town-frame-<place>.jpg: what a
// judge sets Corvel beside to ask whether it is a reskin of it.
// `isle`: the big island draft (js/levels/corvel-isle.js, pass 310) instead, as isle-frame-<place>.jpg.
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/corvel-frames.cjs [label] [town|isle] [only=<place,...>]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const args = process.argv.slice(2), only = (args.find(a => a.startsWith('only=')) || '').slice(5).split(',').filter(Boolean);
const town = args.includes('town'), isle = args.includes('isle'), label = args.find(a => !a.startsWith('only=') && !['town', 'isle', 'intros'].includes(a)) || 'now';
const out = label === 'now' ? path.join(__dirname, '..', 'docs', 'scorecard', 'now') : path.join(__dirname, '..', '.scratch', `corvel-frames-${label}`);
// The wharf's square layout turned onto the harbour stair's foot (js/levels/corvel.js `WF`, as tools/corvel-play.cjs).
const FOOT0 = [206, 62], FOOT = [143.805, 17.743], WA = -1.65;
const WF = (x, z) => { const dx = x - FOOT0[0], dz = z - FOOT0[1]; return [FOOT[0] + dx * Math.cos(WA) - dz * Math.sin(WA), FOOT[1] + dx * Math.sin(WA) + dz * Math.cos(WA)]; };
const ROAD_B = [137.844, 55.028, -1.2], on = ([x, z, a], d) => [x + Math.cos(a) * d, z + Math.sin(a) * d];
const face = (x, z, at) => Math.atan2(at[0] - x, at[1] - z);
// [place, x, z, floor y, looking at (x, z)]
const PLACES = [
  ['quay', 45.6, -39, 0, [54, -18]], ['market', 57, 2, 0, [80, 14]], ['rope', 80, 37, 4, [50, 41]], ['alley', 36, 46.4, 4, [37, 58]],
  ['well', 40.6, 76, 8, [40, 90]], ['lane', 51.5, 78, 8, [80, 77]], ['church', 74.5, 93, 12, [86, 108]], ['street', 99.5, 99.5, 12, [122, 92]],
  ['loot', 121.5, 91, 12, [140, 86]], ['cutting', ...on(ROAD_B, -3), 12, on(ROAD_B, 10)], ['wharf', ...WF(213, 62), 3, WF(235, 45)],
];
const ISLE = [
  ['landing', -6, -96, 0, [60, -30]], ['quay', 32, -58, 0, [32, -20]], ['market', 35, 6, 0, [70, 25]], ['terrace', 65, 59, 6, [65, 72]],
  ['square', 66, 74, 6, [66, 100]], ['street', 108, 87, 7.5, [140, 87]], ['church', 142, 87, 12, [180, 95]], ['cliff', 189, 62, 12, [189, 30]],
  ['fort', 189, 18, 16, [195, -30]], ['pier-stair', 168, -42, 16, [110, -42]], ['pier', 134, -42, 3, [90, -44]], ['deck', 92, -40, 5, [87, -58]],
];
const TOWN = [['street', 28, 0, 0, [50, 0]], ['market', 54, -8, 0, [74, 6]], ['fountain', 6, 50, 8, [22, 66]], ['lane', 47, 60, 8, [66, 60]], ['church', 80, 48, 12, [104, 72]]];

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(e.message.slice(0, 300)));
  try {
    await page.addInitScript(() => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false, fpsCounter: false }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
      localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
      localStorage.removeItem('combatArena.storyRun');
      localStorage.setItem('combatArena.storyRun.seen', JSON.stringify(['cv-opening', 'cv-sail', 'cv-gemini', 'cv-captain', 'cv-ambush', 'cv-cutting', 'cvi-opening', 'cvi-sail']));
    });
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    const id = town ? 'burning-town' : isle ? 'corvel-isle' : 'corvel';
    await page.evaluate(id => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); if (id !== 'burning-town') storyRun.begin(id); else Game.startLevel(id); }, id);
    await page.waitForFunction(id => Game.level && Game.level.id === id && Game.player && Game.loading <= 0 && !Game.pendingLoad, id, { timeout: 90000 });
    await page.addStyleTag({ content: '#storyCut,#lesson,#help,#controlsTips{display:none!important}' });
    await page.evaluate(() => { storyCutscene.stop(); Game.worldWaiting = false; const p = Game.player; p.maxHp = p.hp = 1e7;
      for (const e of Game.enemies) e.notice = 0;   // the foes stay at their posts, at it
      const k = world.kit; if (k && k.shifts) { k.starts = k.shifts.map(() => k.time + 1e6); arenaKit.apply(world); } });
    for (const [name, x, z, y, at] of args.includes('intros') ? [] : town ? TOWN : isle ? ISLE : PLACES) {
      if (only.length && !only.includes(name)) continue;
      const yaw = face(x, z, at);
      const put = () => page.evaluate(([x, z, y, yaw]) => { const p = Game.player; p.x = p.px = x; p.z = p.pz = z; p.y = p.py = world.floorY(x, z, y);
        p.yaw = p.pyaw = yaw; p.vx = p.vz = 0; Game.cam.yaw = yaw; Game.updateCamera(0, true); storyCutscene.stop(); }, [x, z, y, yaw]);
      await put(); await page.waitForTimeout(1200);
      await page.evaluate(() => storyCutscene.stop()); await put(); await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(out, `${town ? 'town' : isle ? 'isle' : 'corvel'}-frame-${name}.jpg`), type: 'jpeg', quality: 85 });
      console.log(`  ${name}`);
    }
    // `isle intros`: each fight's scene onto its first foe (js/levels/corvel-isle.js `intros`), 1.4 s in, as
    // isle-intro-<spot>.jpg, and the first frame after it hands back, as isle-intro-<spot>-after.jpg.
    if (isle && args.includes('intros')) {
      const cuts = await page.evaluate(() => Game.level.story.cutscenes.filter(c => /^cvi-/.test(c.id) && c.trigger).map(c => c.id));
      for (const id of cuts) {
        // Stepped into the fight's place 10 m from its first foe, on the side the shot looks from (the way in).
        await page.evaluate(id => { const c = Game.level.story.cutscenes.find(q => q.id === id), p = Game.player, g = c.then.goal, f = c.shots[0].from;
          const l = Math.hypot(f[0] - g[0], f[2] - g[2]), x = g[0] + (f[0] - g[0]) / l * 10, z = g[2] + (f[2] - g[2]) / l * 10;
          storyCutscene.stop(); p.x = p.px = x; p.z = p.pz = z; p.y = p.py = world.floorY(x, z, g[1] + 2);
          p.yaw = p.pyaw = Math.atan2(g[0] - x, g[2] - z); p.vx = p.vz = 0; }, id);
        await page.waitForFunction(id => storyCutscene.active && storyCutscene.id === id, id, { timeout: 5000 });
        await page.waitForTimeout(1400);
        await page.screenshot({ path: path.join(out, `isle-intro-${id.slice(4)}.jpg`), type: 'jpeg', quality: 85 });
        await page.waitForFunction(() => !storyCutscene.active, null, { timeout: 15000 }); await page.waitForTimeout(500);
        await page.screenshot({ path: path.join(out, `isle-intro-${id.slice(4)}-after.jpg`), type: 'jpeg', quality: 85 });
        console.log(`  intro ${id}`);
      }
    }
  } finally {
    await ctx.close(); await browser.close(); app.server.close();
  }
  if (errors.length) { console.log('page errors:\n  ' + errors.join('\n  ')); process.exit(1); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
