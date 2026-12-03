'use strict';
// The Roof Rat's sling at the game's camera (pass 256, BACKLOG pass 248: "the sling doesn't read"): his Test Grounds duel
// (js/levels/crew-yard.js), the player standing off, both kept alive, frames of his Hot Coal wind-up at a few moments of it,
// plus a 3x crop of the last around him. Writes <dir>/rat-sling-<t>.jpg and rat-sling-crop.png. 1x speed, desktop 1280x720.
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/rat-sling-frames.cjs [dir=.scratch/rat] [times=0.25,0.55,0.85]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const dir = path.resolve(process.argv[2] || '.scratch/rat'), times = (process.argv[3] || '0.25,0.55,0.85').split(',').map(Number);
(async () => {
  fs.mkdirSync(dir, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
    await page.addInitScript(() => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
    });
    await page.goto(url);
    await page.waitForFunction(() => window.__arenaReady || !document.getElementById('bootError').classList.contains('hidden'), null, { timeout: 120000 });
    await page.evaluate(() => Game.startFight('crewYardRoofRat', []));
    await page.waitForFunction(() => !Game.loading && Game.player && Game.enemies.length, null, { timeout: 60000 });
    // The player stands still; once both have settled, he begins a Hot Coal (as tests/corvel-crew.cjs does), both
    // kept alive. A scripted start, so the frame is his wind-up and not whatever the duel's dance is at that moment.
    await page.evaluate(() => {   // a still stick that counts as a move wakes the duel (Game.worldWaiting) without moving him
      const p = Game.player, e = Game.enemies[0]; Game.moveInput = () => ({ x: 0, z: 0, has: true });
      window.__keep = setInterval(() => { p.hp = p.maxHp; if (e.alive()) e.hp = Math.max(e.hp, e.def.hp * 0.9); }, 100);
    });
    await page.waitForTimeout(800);
    await page.evaluate(() => {   // locked on from 9 m, as a player facing a slinger would be (the lock sets the camera off his line)
      const p = Game.player, e = Game.enemies[0], a = Math.atan2(p.x - e.x, p.z - e.z);
      p.x = p.px = e.x + Math.sin(a) * 9; p.z = p.pz = e.z + Math.cos(a) * 9; Game.setLock(e);
    });
    await page.waitForTimeout(700);
    await page.evaluate(() => { const e = Game.enemies[0]; e.beginAttack(e.def.attacks.find(a => a.id === 'slingShot')); window.__t0 = performance.now() / 1000; });
    let last = null;
    for (const t of times) {
      await page.waitForFunction(t => { const e = Game.enemies[0]; return e && e.state === 'windup' && e.attack && e.attack.id === 'slingShot' && e.stateTime >= t; }, t, { timeout: 30000, polling: 16 });
      const file = path.join(dir, `rat-sling-${t}.jpg`);
      await page.screenshot({ path: file, type: 'jpeg', quality: 85 });
      last = await page.evaluate(() => {   // his screen box, for the crop
        const e = Game.enemies[0], v = new THREE.Vector3(e.x, (e.y || 0) + 1, e.z).project(camera);
        return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, state: e.state + ' ' + (e.attack && e.attack.id) + ' since start ' + (performance.now() / 1000 - window.__t0).toFixed(2), t: e.stateTime };
      }).catch(() => null);
      console.log(file, last ? `${last.state} ${last.t.toFixed(2)}` : '');
    }
    if (last) {
      const w = 160, h = 140;
      await page.screenshot({ path: path.join(dir, 'rat-sling-crop.png'), clip: { x: Math.max(0, last.x - w / 2), y: Math.max(0, last.y - h * 0.6), width: w, height: h } });
    }
    console.log(errors.length ? 'console errors: ' + errors.join(' | ') : 'console clean');
  } finally { await browser.close(); app.server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
