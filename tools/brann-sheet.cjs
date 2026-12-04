'use strict';
// pass 303: Brann at the game camera (desktop and phone), side, and four wind-ups; prints his eye mesh in head space.
require('../tests/low-priority.cjs');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');
const out = process.argv[2] || '.scratch/brann-sheet';
require('fs').mkdirSync(out, { recursive: true });
(async () => {
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const [w, h, tag] of [[1280, 720, 'desktop'], [390, 844, 'phone']]) {
      const page = await browser.newPage({ viewport: { width: w, height: h } });
      page.on('pageerror', e => console.log('ERR', e.message.slice(0, 200)));
      await page.addInitScript(() => { localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false })); localStorage.setItem('combat-arena-3d.controlsTips', '9'); });
      await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`);
      await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
      await page.evaluate(() => { document.getElementById('publicLobby')?.classList.add('hidden'); Game.startFight('pillagerCaptain'); });
      await page.waitForFunction(() => Game.player && Game.loading <= 0, null, { timeout: 120000 });
      await page.addStyleTag({ content: '#fpsCounter{display:none!important}' });
      if (tag === 'desktop') console.log('eyes', await page.evaluate(() => {
        const e = Game.enemies[0], res = []; const T = new THREE.Vector3();
        e.rig.head.traverse(o => { if (o.isMesh && /eye/.test(o.name + (o.material && o.material.name))) { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; res.push([o.name, b.min.toArray().map(v => +v.toFixed(3)), b.max.toArray().map(v => +v.toFixed(3)), o.position.toArray()]); } });
        const names = []; e.rig.head.traverse(o => o.isMesh && names.push(o.name)); return JSON.stringify({ res, names: names.slice(0, 20), h: e.height, ph: Game.player.height });
      }));
      const place = async (d, side) => page.evaluate(([d, side]) => {
        const e = Game.enemies[0], p = Game.player; Game.worldWaiting = false; p.maxHp = p.hp = 1e7; hud.healingTipState = 'done';
        for (const o of Game.enemies) { o.cooldownLeft = 99; o.cooldown = 99; }
        const yaw = (e.yaw ?? 0) + side; p.x = e.x + Math.sin(yaw) * d; p.z = e.z + Math.cos(yaw) * d;
        p.yaw = Math.atan2(e.x - p.x, e.z - p.z); if (Game.cam) Game.cam.yaw = p.yaw; Game.setLock?.(e);
      }, [d, side]);
      await place(5.5, 0); await page.waitForTimeout(1500);
      await page.screenshot({ path: `${out}/${tag}-game.jpg`, quality: 85, type: 'jpeg' });
      if (tag === 'phone') { await page.close(); continue; }
      for (const id of ['captainGaff', 'captainOverhead', 'captainHook', 'captainCombo']) {
        await place(5.0, 0.35);
        await page.evaluate(id => { const e = Game.enemies[0]; e.beginAttack(e.attackById(id)); }, id);
        await page.waitForFunction(() => { const e = Game.enemies[0], h = e.attack && e.attack.hits[e.hitIndex || 0]; return e.state === ES.WINDUP && h && e.stateTime > h.startup * 0.75; }, null, { timeout: 8000, polling: 'raf' }).catch(() => console.log('no windup', id));
        await page.screenshot({ path: `${out}/windup-${id}.jpg`, quality: 85, type: 'jpeg' });
        await page.waitForTimeout(2600);
      }
      await place(7, 1.57); await page.waitForTimeout(1200);
      await page.screenshot({ path: `${out}/side.jpg`, quality: 85, type: 'jpeg' });
      await page.close();
    }
  } finally { await browser.close(); app.server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
