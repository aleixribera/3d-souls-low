'use strict';
// The camera/movement check (pass 304, Aleix: "a weird camera/movement combo ... makes every single aspect of the game
// frustrating"): on Corvel's market (open ground), the player holds one direction key from rest for 4 s (the last 3 s measured, once he is up to speed), unlocked, with
// the game's own camera-relative input. Prints how far his heading turned (deg) and the radius of the curve he ran. A
// held key should run nearly straight (Dark Souls, Elden Ring): over 30 deg turned for right or left fails.
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/strafe-curve.cjs
require('../tests/low-priority.cjs');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');
(async () => {
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ ...(process.platform === 'win32' ? { channel: 'msedge' } : {}), headless: true });
  const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
  await page.addInitScript(() => { localStorage.clear(); localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
    localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() })); localStorage.setItem('combatArena.sparring', JSON.stringify({ seen: true, done: true })); });
  await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`);
  await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
  await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); storyRun.draft('corvel'); });
  await page.waitForFunction(() => Game.level && Game.level.id === 'corvel' && Game.loading <= 0, null, { timeout: 90000 });
  const res = await page.evaluate(() => {
    if (storyCutscene.active) storyCutscene.stop(); Game.manualClock = true;
    for (const z of Game.zones) { for (const a of z.actors) if (a.alive()) { a.hp = 0; a.die(); } z.beaten = true; }
    const held = input.isHeld.bind(input), out = {};
    for (const key of ['right', 'left', 'up']) {
      const p = Game.player; p.x = p.px = 70; p.z = p.pz = 6; p.y = p.py = world.floorY(76, 8, 2); p.vx = p.vz = 0; p.yaw = p.pyaw = 0;
      Game.cam.yaw = 0; Game.setLock(null); Game.updateCamera(0, true);
      input.isHeld = k => k === key || (k !== 'right' && k !== 'left' && k !== 'up' && k !== 'down' && held(k));
      const pts = [];
      for (let i = 0; i < 240; i++) { Game.update(CONFIG.step); if (i >= 60 && i % 30 === 29) pts.push([p.x, p.z]); }
      input.isHeld = held;
      const h = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]), h0 = h(pts[0], pts[1]), h1 = h(pts[pts.length - 2], pts[pts.length - 1]);
      const turned = Math.abs(Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0))) * 180 / Math.PI;
      let run = 0; for (let i = 1; i < pts.length; i++) run += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      out[key] = { turned: +turned.toFixed(1), radius: turned > 1 ? +(run / (turned * Math.PI / 180)).toFixed(1) : Infinity, camYaw: +(Game.cam.yaw * 180 / Math.PI).toFixed(1), run: +run.toFixed(1) };
    }
    return out;
  });
  await browser.close(); app.server.close();
  console.log(JSON.stringify(res));
  const bad = ['right', 'left'].filter(k => res[k].turned > 30);
  console.log(bad.length ? `FAIL: a held ${bad.join(', ')} runs in a curve` : 'ok: a held key runs nearly straight');
  process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
