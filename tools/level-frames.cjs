'use strict';
// Any Story level's places at the game camera, read from its own data (pass 370, PLAN S5: "the tools read any level
// from its data"): the player stands at each of the level's `views` (its scene-shot stand points: at [x, z], facing
// look [x, z]), its foes at their posts, and the frame is taken as the game draws it (Normal, 1280x720; --phone 844x390, a phone held sideways).
// Then two frames from high above: `top` straight down on the whole level and `side` from the sea, a third of the way up.
// Frames: docs/scorecard/now/<level>-frame-<view>.jpg (one latest frame per place, the folder judges read).
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/level-frames.cjs <levelId> [--phone] [--only=a,b]
//    or: remote-test --pull docs/scorecard/now node tools/level-frames.cjs <levelId>
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const args = process.argv.slice(2), level = args.find(a => !a.startsWith('--'));
const phone = args.includes('--phone'), only = ((args.find(a => a.startsWith('--only=')) || '').slice(7)).split(',').filter(Boolean);
if (!level) { console.error('usage: node tools/level-frames.cjs <levelId> [--phone] [--only=a,b]'); process.exit(2); }
const out = path.join(__dirname, '..', 'docs', 'scorecard', 'now'), tag = phone ? '-phone' : '';

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ ...(process.platform === 'win32' ? { channel: 'msedge' } : {}), headless: true });
  const errors = [];
  const ctx = await browser.newContext(phone ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }
    : { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(e.message.slice(0, 300)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  let code = 0;
  try {
    await page.addInitScript(() => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ v: 3, graphics: 'normal', volume: 0, lessons: false, fpsCounter: false }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
      localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
      localStorage.removeItem('combatArena.storyRun');
    });
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.evaluate(id => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); storyRun.draft(id); }, level);
    await page.waitForFunction(id => Game.level && Game.level.id === id && Game.player && Game.loading <= 0 && !Game.pendingLoad, level, { timeout: 90000 });
    await page.addStyleTag({ content: '#storyCut,#lesson,#help,#controlsTips{display:none!important}' });
    await page.evaluate(() => { storyCutscene.stop(); Game.worldWaiting = false; const p = Game.player; p.maxHp = p.hp = 1e7;
      for (const e of Game.enemies) e.notice = 0; });   // the foes stay at their posts
    const views = await page.evaluate(() => Game.level.views || []);
    if (!views.length) throw new Error(`${level} has no views`);
    for (const v of views) {
      if (only.length && !only.includes(v.name)) continue;
      const put = () => page.evaluate(v => { const p = Game.player, [x, z] = v.at, yaw = Math.atan2(v.look[0] - x, v.look[1] - z);
        p.x = p.px = x; p.z = p.pz = z; p.y = p.py = world.floorY(x, z, 200); p.yaw = p.pyaw = yaw; p.vx = p.vz = 0;
        Game.cam.yaw = yaw; Game.updateCamera(0, true); storyCutscene.stop(); }, v);
      await put(); await page.waitForTimeout(1000);
      await page.evaluate(() => storyCutscene.stop()); await put(); await page.waitForTimeout(250);
      await page.screenshot({ path: path.join(out, `${level}-frame-${v.name}${tag}.jpg`), type: 'jpeg', quality: 85 });
      console.log(`  ${v.name}`);
    }
    // The whole level from above: one render by hand over the middle of its walk, read back in the same task (the
    // game's own loop draws its camera again on the next frame).
    if (!phone && !only.length) for (const pose of ['top', 'side']) {
      const data = await page.evaluate(pose => {
        const pts = Game.level.walk, xs = pts.map(p => p[0]), zs = pts.map(p => p[1]);
        const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2, span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
        const cam = new THREE.PerspectiveCamera(pose === 'top' ? 50 : 40, camera.aspect, 1, span * 6);
        if (pose === 'top') { cam.position.set(cx, span * 1.35, cz); cam.up.set(0, 0, -1); cam.lookAt(cx, 0, cz); }   // as seen from above: the plan (tools/corvel-plan.cjs) turned upside down
        else { cam.position.set(cx - span * 1.1, span * 0.6, cz - span * 1.1); cam.lookAt(cx, span * 0.15, cz); }
        const fog = scene.fog; scene.fog = null;
        renderer.render(scene, cam); const url = renderer.domElement.toDataURL('image/jpeg', 0.85);
        scene.fog = fog; return url;
      }, pose);
      fs.writeFileSync(path.join(out, `${level}-frame-${pose}.jpg`), Buffer.from(data.split(',')[1], 'base64'));
      console.log(`  ${pose}`);
    }
  } catch (e) { console.error(e); code = 1; }
  if (errors.length) { console.log('page errors:\n  ' + errors.join('\n  ')); code = 1; }
  await browser.close(); app.server.close();
  process.exit(code);
})();
