'use strict';
// Plays an arena-kit duel with the keyboard, as a person would (no bot, no cheats past the boss's health marks): locks on,
// walks in, attacks, dodges, strafes; drops the boss's health to the given shares at the given seconds so every shift
// comes due; every second logs what the simulation holds (player, boss, walls, burning floors, camera) and takes a frame.
// Usage: node tools/kit-play.cjs <duelId> <outDir> <seconds> [<at:share> ...] [--endure]   (--endure: the player's health
// is topped up, to see the whole fight's arena rather than a death)
// One headless Edge, closed at the end; take the browser lock first (node tools/browser-lock.cjs run <pass> -- ...).
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const argv = process.argv.slice(2), endure = argv.includes('--endure');
const [duel, outDir, secArg, ...marks] = argv.filter(a => a !== '--endure'), seconds = Number(secArg);
const drops = marks.map(m => m.split(':').map(Number));
if (!duel || !outDir || !(seconds > 0)) { console.error('usage: node tools/kit-play.cjs <duelId> <outDir> <seconds> [<at:share> ...]'); process.exit(2); }
(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ channel: 'msedge', headless: true }), errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
    await page.addInitScript(() => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
    });
    await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`);
    await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.evaluate(id => Game.startFight(id), duel);
    await page.waitForFunction(() => !Game.loading && Game.player && Game.enemies.length, null, { timeout: 60000 });
    if (endure) await page.evaluate(() => setInterval(() => { const p = Game.player; if (p.alive()) { p.maxHp = Math.max(p.maxHp, 1e6); p.hp = p.maxHp; } }, 100));
    await page.mouse.click(640, 360);
    await page.keyboard.press('KeyQ');
    const t0 = Date.now(), now = () => (Date.now() - t0) / 1000;
    const log = [];
    let next = 0, dropAt = 0, tick = 0;
    const plan = ['KeyW', 'KeyW', 'KeyA', 'KeyD', 'KeyS', 'KeyW'];
    while (now() < seconds) {
      const key = plan[tick % plan.length];
      await page.keyboard.down(key);
      for (let i = 0; i < 3; i++) { await page.keyboard.press(i === 2 && tick % 3 === 0 ? 'ShiftLeft' : 'KeyJ'); await page.waitForTimeout(220); }
      await page.keyboard.up(key);
      tick++;
      while (dropAt < drops.length && now() >= drops[dropAt][0]) {
        await page.evaluate(share => { const e = Game.enemies.find(e => e.isBoss()); if (e) { e.hp = Math.min(e.hp, e.def.hp * share); e.checkPhaseAt(); } }, drops[dropAt][1]); dropAt++;
      }
      if (now() >= next) {
        const s = await page.evaluate(() => {
          const p = Game.player, e = Game.enemies[0], c = camera.position, k = world.kit, r = v => Math.round(v * 10) / 10;
          return { p: [r(p.x), r(p.z), r(p.y)], hp: Math.round(p.hp), st: p.state, e: e ? [r(e.x), r(e.z), Math.round(e.hp), e.state] : null,
            cam: [r(c.x), r(c.y), r(c.z)], bounds: [r(world.minX), r(world.maxX), r(world.halfZ)], hazards: world.hazards.length,
            on: k ? k.on.map(r) : null, time: k ? r(k.time) : null, deaths: Game.deaths || 0, over: !!Game.complete };
        });
        s.t = Math.round(now()); log.push(s); console.log(JSON.stringify(s));
        await page.screenshot({ path: path.join(outDir, `play-${String(s.t).padStart(2, '0')}.jpg`), type: 'jpeg', quality: 60 });
        next += 2;
      }
    }
    fs.writeFileSync(path.join(outDir, 'play.json'), JSON.stringify(log, null, 1));
    console.log(errors.length ? 'page errors: ' + errors.join(' | ') : 'console clean');
  } finally { await browser.close(); app.server.close(); app.close?.(); }
})().catch(e => { console.error(e); process.exit(1); });
