'use strict';
// The big island's frame rate (pass 310, js/levels/corvel-isle.js; Aleix: "locked 60 fps on the laptop"): headless
// Chromium on Normal at 1280x720, 1x, the player standing at each place's way in looking into it (the frames tool's
// places), its foes awake; 4 s of real frames each after a 1.5 s settle. Prints, per place, the median frame time, the
// 99th-percentile one and the share of frames over 20 ms; exit 1 if any place's median is over 17.5 ms.
// Run it where it counts, on the Fedora laptop: remote-test node tools/isle-fps.cjs [--level=corvel-isle]
require('../tests/low-priority.cjs');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');
const level = (process.argv.find(a => a.startsWith('--level=')) || '--level=corvel-isle').slice(8);
const face = (x, z, at) => Math.atan2(at[0] - x, at[1] - z);
const PLACES = [
  ['landing', -6, -96, 0, [60, -30]], ['quay', 32, -58, 0, [32, -20]], ['market', 35, 6, 0, [70, 25]], ['terrace', 65, 59, 6, [65, 72]],
  ['square', 66, 74, 6, [66, 100]], ['street', 108, 87, 7.5, [140, 87]], ['church', 142, 87, 12, [180, 95]], ['cliff', 189, 62, 12, [189, 30]],
  ['fort', 189, 18, 16, [195, -30]], ['pier-stair', 168, -42, 16, [110, -42]], ['pier', 134, -42, 3, [90, -44]], ['deck', 92, -40, 5, [87, -58]],
];
(async () => {
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(e.message.slice(0, 300)));
  let bad = 0;
  try {
    await page.addInitScript(() => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false, fpsCounter: false }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
      localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
      localStorage.removeItem('combatArena.storyRun');
    });
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 180000 });
    await page.evaluate(id => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); storyRun.begin(id); }, level);
    await page.waitForFunction(id => Game.level && Game.level.id === id && Game.player && Game.loading <= 0 && !Game.pendingLoad, level, { timeout: 120000 });
    await page.evaluate(() => { storyCutscene.stop(); Game.worldWaiting = false; const p = Game.player; p.maxHp = p.hp = 1e7; });
    console.log(`${level}: place  median ms  p99 ms  over 20 ms`);
    for (const [name, x, z, y, at] of PLACES) {
      const r = await page.evaluate(async ([x, z, y, yaw]) => {
        const p = Game.player; p.x = p.px = x; p.z = p.pz = z; p.y = p.py = world.floorY(x, z, y); p.yaw = p.pyaw = yaw; p.vx = p.vz = 0;
        Game.cam.yaw = yaw; Game.updateCamera(0, true); storyCutscene.stop();
        const frames = t => new Promise(res => { const d = []; let last = performance.now(); const end = last + t;
          const f = now => { d.push(now - last); last = now; if (now < end) requestAnimationFrame(f); else res(d); }; requestAnimationFrame(f); });
        await frames(1500); const d = (await frames(4000)).sort((a, b) => a - b);
        return { med: d[d.length >> 1], p99: d[Math.floor(d.length * 0.99)], over: d.filter(v => v > 20).length / d.length };
      }, [x, z, y, face(x, z, at)]);
      if (r.med > 17.5) bad++;
      console.log(`  ${name.padEnd(11)} ${r.med.toFixed(1).padStart(6)} ${r.p99.toFixed(1).padStart(7)} ${(r.over * 100).toFixed(1).padStart(6)}%`);
    }
  } finally { await ctx.close(); await browser.close(); app.server.close(); }
  if (errors.length) { console.log('page errors:\n  ' + errors.join('\n  ')); process.exit(1); }
  console.log(bad ? `${bad} place(s) under 57 fps (median)` : 'ok: every place at 60 fps (median)');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
