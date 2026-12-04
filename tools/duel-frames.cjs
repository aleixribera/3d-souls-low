'use strict';
// Corvel's four duels (pass 306, js/data/corvel-duels.js) in the real page, headless Edge on Normal, as a Story run:
// for each officer in road order, his zone's intro shot caught mid-way (duel-<id>-intro.jpg), then the test bot fights him
// at the game camera (duel-<id>.jpg), and each of his moves taken from Brann is begun and caught mid-wind-up
// (duel-<id>-<attack>.jpg). The player is kept alive; each zone is settled by script after its frames. Ends at the
// wharf, him in sight (duel-captain.jpg), and a phone-width frame of the last duel (duel-phone.jpg).
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/duel-frames.cjs [dir=docs/scorecard/now]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const dir = path.resolve(process.argv[2] || 'docs/scorecard/now');
// Each duel: its zone, his intro shot, and the moves he takes from Brann.
const DUELS = [
  ['cv-quay', 'cv-duel-gill', ['gillCharge', 'gillHaftBack']],
  ['cv-market', 'cv-duel-barrow', ['cooperCuts', 'cooperAnchor']],
  ['cv-church', 'cv-duel-sal', ['salReel', 'salGaff']],
  ['cv-loot', 'cv-duel-odo', ['mateWheel', 'mateBoard']],
];
(async () => {
  fs.mkdirSync(dir, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const errors = [], log = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', e => errors.push((e.stack || e.message).slice(0, 400)));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
    await page.addInitScript(() => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
    });
    await page.goto(url);
    await page.waitForFunction(() => window.__arenaReady || !document.getElementById('bootError').classList.contains('hidden'), null, { timeout: 120000 });
    const bootError = await page.evaluate(() => window.__arenaReady ? '' : document.querySelector('#bootError .msg').textContent);
    if (bootError) throw new Error('the page did not boot: ' + bootError + ' | ' + errors.join(' | '));
    await page.evaluate(() => { storyCutscene.forget(); storyRun.begin('corvel'); });
    await page.waitForFunction(() => !Game.loading && Game.level && Game.level.id === 'corvel', null, { timeout: 60000 });
    await page.waitForFunction(() => !storyCutscene.active, null, { timeout: 30000 });
    // The bot plays the player's hands; the player is kept alive.
    await page.evaluate(() => {
      const p = Game.player, brain = bot.create(BOT_PROFILES[0]); p.ctl = brain.hands; window.__duelBot = false;
      const own = Game.moveInput; Game.moveInput = (...a) => window.__duelBot ? brain.think(CONFIG.step, p, Game.enemies.filter(e => e.alive() && !e.offstage), [], projectiles.live(), null).mv : own.apply(Game, a);
      setInterval(() => { if (p.alive()) { p.maxHp = Math.max(p.maxHp, 1e6); p.hp = p.maxHp; } }, 100);
    });
    const shot = async name => { await page.screenshot({ path: path.join(dir, name), type: 'jpeg', quality: 80 }); return name; };
    for (const [zone, cue, moves] of DUELS) {
      const id = zone.slice(3);
      // Walk in where his shot's camera starts: the shot plays.
      await page.evaluate(cue => {
        const c = Game.level.story.cutscenes.find(q => q.id === cue), p = Game.player, [x, , z] = c.shots[0].from;
        p.x = p.px = x; p.z = p.pz = z; p.y = p.py = world.floorY(x, z, c.then.goal[1]); p.vx = p.vz = 0; Game.worldWaiting = false;
      }, cue);
      const played = await page.waitForFunction(cue => storyCutscene.id === cue, cue, { timeout: 5000 }).then(() => true, () => false);
      if (played) {
        await page.waitForTimeout(1500); await shot(`duel-${id}-intro.jpg`);
        log.push(`${zone}: in the shot he stands ${await page.evaluate(zone => { const e = Game.zones.find(z => z.id === zone).actors[0]; return `${Math.hypot(e.x - e.home.x, e.z - e.home.z).toFixed(1)} m from his post, ${e.state}`; }, zone)}`);
      }
      await page.waitForFunction(() => !storyCutscene.active, null, { timeout: 15000 });
      log.push(`${zone}: intro ${played ? 'played' : 'MISSING'}`);
      // The fight at the game camera.
      await page.evaluate(zone => {
        Game.worldWaiting = false; window.__duelBot = true;
        const e = Game.zones.find(z => z.id === zone).actors[0];
        clearInterval(window.__foeKeep); window.__foeKeep = setInterval(() => { if (e.alive()) e.hp = Math.max(e.hp, e.maxHp * 0.9); }, 100);
      }, zone);
      await page.waitForTimeout(3500);
      await shot(`duel-${id}.jpg`);
      for (const m of moves) {
        // Begun at his reach in front of the player, and caught mid-wind-up (or as it strikes).
        const ok = await page.evaluate(([zone, m]) => {
          const e = Game.zones.find(z => z.id === zone).actors[0], p = Game.player, a = e.def.attacks.find(x => x.id === m);
          const d = a.minRange ? a.minRange + 1 : 2.2, behind = a.when === 'behind';
          e.x = e.px = p.x + Math.sin(p.yaw) * d; e.z = e.pz = p.z + Math.cos(p.yaw) * d; e.vx = e.vz = 0;
          e.yaw = Math.atan2(p.x - e.x, p.z - e.z) + (behind ? Math.PI : 0);
          if (e.state !== 'idle' && e.state !== 'chase') e.setState('idle');
          e.cooldown = 0; e.beginAttack(a); return e.attack && e.attack.id === m;
        }, [zone, m]);
        await page.waitForFunction(() => { const e = Game.enemies.find(q => q.attack); return !e || (e.state === 'windup' && e.stateTime > 0.55) || e.state === 'active'; }, null, { timeout: 4000 }).catch(() => {});
        await shot(`duel-${id}-${m}.jpg`);
        log.push(`${zone} ${m}: ${ok ? 'begun' : 'NOT BEGUN'}`);
        await page.waitForTimeout(2500);
      }
      if (zone === 'cv-loot') {
        await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(800); await shot('duel-phone.jpg');
        await page.setViewportSize({ width: 1280, height: 720 }); await page.waitForTimeout(400);
      }
      await page.evaluate(zone => { window.__duelBot = false; clearInterval(window.__foeKeep); const e = Game.zones.find(z => z.id === zone).actors[0]; e.hp = 0; e.die(); }, zone);
      await page.waitForTimeout(1500);
      log.push(`${zone}: won ${await page.evaluate(zone => Game.zones.find(z => z.id === zone).gate.open, zone)}`);
    }
    log.push('errors: ' + (errors.length ? errors.join(' | ') : 'none'));
    console.log(log.join('\n'));
  } finally {
    await browser.close(); app.server.close(); app.close?.();
  }
})().catch(e => { console.error(e); process.exit(1); });
