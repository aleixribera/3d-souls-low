'use strict';
// Corvel's special foes (pass 311, js/data/corvel-officers.js) in the real page, headless Edge on Normal, in Corvel's
// market at the game camera: each type and the elite fought by the test bot (foe-<id>.jpg), each of its moves begun in
// front of the player and caught as it strikes (foe-<id>-<attack>.jpg), a fight of two and the fight of three
// (foe-two.jpg, foe-three.jpg: who is swinging, who circles), a phone-width frame (foe-phone.jpg) and the three side by
// side as they come on (foe-lineup.jpg). The player is kept
// alive, the foes near full health. Placement is the market's for every subject: pass 310's map has the real spots.
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/corvel-foe-frames.cjs [dir=docs/story/foes]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const dir = path.resolve(process.argv[2] || 'docs/story/foes');
const SUBJECTS = [
  ['harpooner', ['harpJab', 'harpCharge', 'harpReel', 'harpLine']],   // (pass 426) the door Brute out of Corvel, the Hauler in
  ['cvHauler', ['haulSwing', 'haulBarge', 'haulSweep', 'haulDrop']],
  ['firstMate', ['mateChop', 'mateCuts', 'mateWheel', 'mateBoard', 'mateGrab']],
];
// The market: the foes' centre, where the player stands facing them, and his heading. (pass 330) Read from the level's own
// market spot once it loads (the new Corvel, v7.304, moved it: the old fixed [80, 13] stood the camera in a wall).
let AT = [80, 13], FROM = [80, 5], YAW = 0;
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
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false, controlsList: false }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
    });
    await page.goto(url);
    await page.addStyleTag({ content: '#controlsTips{display:none!important}' });
    await page.waitForFunction(() => window.__arenaReady || !document.getElementById('bootError').classList.contains('hidden'), null, { timeout: 120000 });
    const bootError = await page.evaluate(() => window.__arenaReady ? '' : document.querySelector('#bootError .msg').textContent);
    if (bootError) throw new Error('the page did not boot: ' + bootError + ' | ' + errors.join(' | '));
    await page.evaluate(() => { storyCutscene.forget(); storyRun.begin('corvel'); });
    await page.waitForFunction(() => !Game.loading && Game.level && Game.level.id === 'corvel', null, { timeout: 60000 });
    await page.waitForFunction(() => !storyCutscene.active, null, { timeout: 30000 });
    await page.evaluate(() => {
      for (const c of Game.level.story.cutscenes) storyRun.run.played.add(c.id);   // no scene interrupts the frames
      const p = Game.player, brain = bot.create(BOT_PROFILES[0]); p.ctl = brain.hands; window.__bot = false;
      const own = Game.moveInput; Game.moveInput = (...a) => window.__bot ? brain.think(CONFIG.step, p, Game.enemies.filter(e => e.alive() && !e.offstage), [], projectiles.live(), null).mv : own.apply(Game, a);
      setInterval(() => { if (p.alive()) { p.maxHp = Math.max(p.maxHp, 1e6); p.hp = p.maxHp; } }, 100);
    });
    [AT, FROM, YAW] = await page.evaluate(() => {
      const z = Game.zones.find(q => q.id === 'cv-market'), sp = z.members.map(m => m.spawn);
      const c = [sp.reduce((a, q) => a + q.x, 0) / sp.length, sp.reduce((a, q) => a + q.z, 0) / sp.length], y = sp[0].yaw ?? 0;
      return [c, [c[0] + Math.sin(y) * 8, c[1] + Math.cos(y) * 8], y + Math.PI];
    });
    const shot = async name => { await page.screenshot({ path: path.join(dir, name), type: 'jpeg', quality: 82 }); return name; };
    // The market's fighters replaced by `ids`, spread round AT, the player at FROM facing them.
    const stage = ids => page.evaluate(([ids, AT, FROM, YAW]) => {
      window.__bot = false; clearInterval(window.__keep);
      const z = Game.zones.find(q => q.id === 'cv-market');
      for (const e of Game.enemies) if (e.zone !== 'cv-captain' && e.alive()) { e.hp = 0; e.rig.dispose(); }
      Game.enemies = Game.enemies.filter(e => e.zone === 'cv-captain');
      const offs = [[0, 0], [-4, 2], [4, 2]];
      const fx = Math.sin(YAW), fz = Math.cos(YAW);   // the player's forward; his right is (fz, -fx)
      z.members = ids.map((id, i) => ({ enemy: id, spawn: { x: AT[0] + offs[i][0] * fz + offs[i][1] * fx, z: AT[1] - offs[i][0] * fx + offs[i][1] * fz, yaw: YAW + Math.PI } }));
      z.actors = []; Game.spawnZone(z);
      const p = Game.player; p.x = p.px = FROM[0]; p.z = p.pz = FROM[1]; p.y = p.py = world.floorY(FROM[0], FROM[1], 0); p.vx = p.vz = 0; p.yaw = YAW;
      Game.worldWaiting = false;
      for (const e of z.actors) e.wake(p);
      Game.setLock(z.actors[0]);
      window.__keep = setInterval(() => { for (const e of z.actors) if (e.alive()) e.hp = Math.max(e.hp, e.maxHp * 0.9); }, 100);
      return z.actors.map(e => e.def.id);
    }, [ids, AT, FROM, YAW]);
    // (pass 314) the three side by side at the game camera as they come on: the Harpooner, the Brute, Odo (foe-lineup.jpg)
    log.push(`lineup: staged ${await stage(['harpooner', 'cvHauler', 'firstMate'])}`);
    await page.evaluate(([FROM, YAW]) => {   // held in a row 5 m ahead of the player, clear of the market's cart, facing him, on guard; the camera on the Brute
      const p = Game.player, row = Game.enemies.filter(e => e.alive() && e.zone === 'cv-market');
      Game.setLock(row[1]);
      window.__row = setInterval(() => {
        const fx = Math.sin(YAW), fz = Math.cos(YAW);
        p.x = p.px = FROM[0]; p.z = p.pz = FROM[1]; p.vx = p.vz = 0;
        row.forEach((e, i) => { const x = FROM[0] + fx * 5 + fz * (i - 1) * 2.9, z = FROM[1] + fz * 5 - fx * (i - 1) * 2.9; e.x = e.px = x; e.z = e.pz = z; e.vx = e.vz = 0; e.yaw = Math.atan2(p.x - x, p.z - z); e.cooldown = 9; });
      }, 16);
    }, [FROM, YAW]);
    await page.waitForTimeout(3000); await shot('foe-lineup.jpg');
    await page.evaluate(() => clearInterval(window.__row));
    // (pass 334) each foe alone at the game camera, on guard 4.5 m ahead of the player, facing him (foe-<id>-stand.jpg):
    // the frame a judge reads the figure from, nothing between it and the camera
    for (const id of ['harpooner', 'cvHauler', 'firstMate']) {
      await stage([id]);
      await page.evaluate(([FROM, YAW]) => {
        const p = Game.player, e = Game.enemies.find(q => q.alive() && q.zone === 'cv-market'); Game.setLock(e);
        window.__row = setInterval(() => {
          const fx = Math.sin(YAW), fz = Math.cos(YAW);
          p.x = p.px = FROM[0]; p.z = p.pz = FROM[1]; p.vx = p.vz = 0;
          const x = FROM[0] + fx * 4.5 + fz * 0.6, z = FROM[1] + fz * 4.5 - fx * 0.6;
          e.x = e.px = x; e.z = e.pz = z; e.vx = e.vz = 0; e.yaw = Math.atan2(p.x - x, p.z - z); e.cooldown = 9;
        }, 16);
      }, [FROM, YAW]);
      await page.waitForTimeout(2500); await shot(`foe-${id}-stand.jpg`);
      await page.evaluate(() => clearInterval(window.__row));
    }
    const only = !!process.env.LINEUP_ONLY;   // LINEUP_ONLY=1: only foe-lineup.jpg
    for (const [id, moves] of only ? [] : SUBJECTS) {
      log.push(`${id}: staged ${await stage([id])}`);
      await page.evaluate(() => { window.__bot = true; });
      await page.waitForTimeout(4000);
      await shot(`foe-${id}.jpg`);
      for (const m of moves) {
        if (!await page.evaluate(() => Game.enemies.some(q => q.alive() && q.zone === 'cv-market'))) await stage([id]);
        // (pass 314) from the market's clear side, the player facing up the square and the foe ahead: the camera settles
        // behind him first, so no stall or cart stands between it and the blow
        const place = ([m, FROM, YAW]) => {
          window.__bot = false;
          const e = Game.enemies.find(q => q.alive() && q.zone === 'cv-market'), p = Game.player, a = e.def.attacks.find(x => x.id === m);
          const d = a.minRange ? a.minRange + 1.5 : 2.4;
          p.vx = p.vz = 0; p.x = p.px = FROM[0]; p.z = p.pz = FROM[1]; p.y = p.py = world.floorY(FROM[0], FROM[1], 0); p.yaw = YAW;
          e.x = e.px = p.x + Math.sin(p.yaw) * d; e.z = e.pz = p.z + Math.cos(p.yaw) * d; e.vx = e.vz = 0;
          e.yaw = Math.atan2(p.x - e.x, p.z - e.z); e.cooldown = 9; Game.setLock(e);
        };
        await page.evaluate(place, [m, FROM, YAW]); await page.waitForTimeout(700); await page.evaluate(place, [m, FROM, YAW]); await page.waitForTimeout(700);
        const ok = await page.evaluate(m => {
          window.__bot = false;
          const e = Game.enemies.find(q => q.alive() && q.zone === 'cv-market'), p = Game.player, a = e.def.attacks.find(x => x.id === m);
          const d = a.minRange ? a.minRange + 1.5 : 2.4, behind = a.when === 'behind';
          p.vx = p.vz = 0;
          e.x = e.px = p.x + Math.sin(p.yaw) * d; e.z = e.pz = p.z + Math.cos(p.yaw) * d; e.vx = e.vz = 0;
          e.yaw = Math.atan2(p.x - e.x, p.z - e.z) + (behind ? Math.PI : 0);
          if (e.state !== 'idle' && e.state !== 'chase') e.setState('chase');
          Game.setLock(e); e.cooldown = 0; e.beginAttack(a); return !!e.attack && e.attack.id === m;
        }, m);
        // Caught as its first strike lands (the weapon where the blow is), or late in a long wind-up.
        await page.waitForFunction(() => { const e = Game.enemies.find(q => q.alive() && q.zone === 'cv-market'); return !e || !e.attack || e.state === 'active' && e.stateTime > 0.06 || e.state === 'windup' && e.stateTime > 1.6; }, null, { timeout: 5000, polling: 'raf' }).catch(() => {});
        await shot(`foe-${id}-${m}.jpg`);
        log.push(`${id} ${m}: ${ok ? 'begun' : 'NOT BEGUN'}`);
        await page.waitForTimeout(2600);
      }
      if (id === 'firstMate') {
        await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(800); await shot('foe-phone.jpg');
        await page.setViewportSize({ width: 1280, height: 720 }); await page.waitForTimeout(400);
      }
    }
    for (const [name, ids] of only ? [] : [['two', ['harpooner', 'cvHauler']], ['three', ['cvHauler', 'harpooner', 'harpooner']]]) {
      log.push(`${name}: staged ${await stage(ids)}`);
      await page.evaluate(() => { window.__bot = true; window.__most = 0; window.__watch = setInterval(() => {
        const n = Game.enemies.filter(e => e.alive() && (e.state === 'windup' || e.state === 'active')).length; window.__most = Math.max(window.__most, n); }, 16); });
      await page.waitForTimeout(5000); await shot(`foe-${name}.jpg`);
      await page.waitForTimeout(6000);
      log.push(`${name}: most swinging at once over 11 s: ${await page.evaluate(() => { clearInterval(window.__watch); return window.__most; })}`);
    }
    log.push('errors: ' + (errors.length ? errors.join(' | ') : 'none'));
    console.log(log.join('\n'));
  } finally {
    await browser.close(); app.server.close(); app.close?.();
  }
})().catch(e => { console.error(e); process.exit(1); });
