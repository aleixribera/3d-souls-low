'use strict';
// Proof of the Pillager Captain's crew (PLAN S4, js/data/corvel-crew.js), in one headless Edge: a frame of each foe
// fighting at the game's camera (its Test Grounds duel in the crew yard, js/levels/crew-yard.js, caught mid-wind-up),
// then a clip of a fight against them together (Torchboys, the Brute, a Roof Rat), a bot playing the player's keys
// (kept alive, so the clip is fighting). The clip scripts two moments so both show inside it: a Torchboy beside his
// friends is parried (his panic), and the Brute charges with a Torchboy in his way (his trample). A phone-width still
// at the end. Writes <dir>/crew-<foe>.jpg, <dir>/crew-fight.mp4, crew-fight-<n>.jpg, crew-fight-phone.jpg.
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/crew-clip.cjs [dir=docs/scorecard/now] [seconds=15]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const dir = path.resolve(process.argv[2] || 'docs/scorecard/now'), seconds = Number(process.argv[3] || 15);
(async () => {
  fs.mkdirSync(dir, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const vdir = path.join(dir, '.video-crew'), errors = [], out = path.join(dir, 'crew-fight.mp4');
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: vdir, size: { width: 1280, height: 720 } } });
    const page = await context.newPage(), t0 = Date.now();
    page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
    await page.addInitScript(() => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
    });
    await page.goto(url);
    await page.waitForFunction(() => window.__arenaReady || !document.getElementById('bootError').classList.contains('hidden'), null, { timeout: 120000 });
    const bootError = await page.evaluate(() => window.__arenaReady ? '' : document.querySelector('#bootError .msg').textContent);
    if (bootError) throw new Error('the page did not boot: ' + bootError + ' | ' + errors.join(' | '));
    const fight = async (id, partners = []) => {
      await page.evaluate(([id, partners]) => Game.startFight(id, partners), [id, partners]);
      await page.waitForFunction(() => !Game.loading && Game.player && Game.enemies.length, null, { timeout: 60000 });
      await page.evaluate(() => {
        const p = Game.player, brain = bot.create(BOT_PROFILES[0]); p.ctl = brain.hands;
        Game.moveInput = () => brain.think(CONFIG.step, p, Game.enemies.filter(e => e.alive()), [], projectiles.live(), null).mv;
        clearInterval(window.__crewKeep); window.__crewKeep = setInterval(() => { if (p.alive()) { p.maxHp = Math.max(p.maxHp, 1e6); p.hp = p.maxHp; } }, 100);
      });
    };
    // A frame of each foe fighting: its duel, caught as it winds up an attack (or after 8 s, whatever it is doing).
    const frames = {};
    for (const [id, name, want] of [['crewYardTorchboy', 'torchboy'], ['crewYardPillagerBrute', 'brute'], ['crewYardRoofRat', 'roof-rat', 'slingShot']]) {   // (pass 248) the Rat caught slinging, his weapon
      await fight(id);
      // (pass 248) the foe outlives the bot until its frame is taken: the Roof Rat's sling was lost to an early death
      await page.evaluate(() => { clearInterval(window.__foeKeep); window.__foeKeep = setInterval(() => { const e = Game.enemies[0]; if (e && e.alive()) e.hp = Math.max(e.hp, (e.maxHp || e.def.hp) * 0.9); }, 100); });
      await page.waitForFunction(want => { const e = Game.enemies[0]; return e && e.state === 'windup' && e.stateTime > 0.4 && (!want || (e.attack && e.attack.id === want)); }, want, { timeout: 15000 }).catch(() => {});
      await page.screenshot({ path: path.join(dir, `crew-${name}.jpg`), type: 'jpeg', quality: 80 });
      frames[name] = await page.evaluate(() => { clearInterval(window.__foeKeep); const e = Game.enemies[0]; return `${e.state}${e.attack ? ' ' + e.attack.id : ''}`; });
    }
    // The fight together.
    await fight('crewYardTorchboy', ['torchboy', 'pillagerBrute', 'torchboy', 'torchboy', 'roofRat']);
    await page.waitForTimeout(1500);
    const from = (Date.now() - t0) / 1000, start = Date.now(), at = s => page.waitForTimeout(Math.max(0, s * 1000 - (Date.now() - start)));
    const seen = { panic: 0, burned: 0, trample: 0, flee: 0 };
    await page.evaluate(() => {
      window.__crewSeen = { panic: 0, burned: 0, trample: 0, flee: 0 };
      for (const k of ['enemyPanic', 'enemyBurned', 'enemyTrample', 'enemyFlee']) events.on(k, () => window.__crewSeen[k.slice(5).toLowerCase()]++);
    });
    await at(2.5);   // the Brute charges from the arena's middle side, a Torchboy reeling in his way
    await page.evaluate(() => {
      const p = Game.player, br = Game.enemies.find(e => e.def.id === 'pillagerBrute' && e.alive()); if (!br) return;
      const cx = -p.x, cz = -p.z, cd = Math.hypot(cx, cz), ux = cd > 1 ? cx / cd : 1, uz = cd > 1 ? cz / cd : 0;
      br.x = p.x + ux * 6.5; br.z = p.z + uz * 6.5; br.vx = br.vz = 0;
      const boy = Game.enemies.find(e => e.def.id === 'torchboy' && e.alive() && !e.panicking);
      if (boy) { boy.x = br.x - ux * 2.2; boy.z = br.z - uz * 2.2; boy.vx = boy.vz = 0; boy.setState('stagger'); }
      br.yaw = Math.atan2(-ux, -uz); br.cooldown = 0; br.beginAttack(br.def.attacks.find(a => a.trample));
    });
    await at(3.4); await page.screenshot({ path: out.replace(/\.mp4$/, '-1.jpg'), type: 'jpeg', quality: 80 });
    await at(6.5);   // a Torchboy beside a friend, mid-jab, parried
    await page.evaluate(() => {
      const boys = Game.enemies.filter(e => e.def.id === 'torchboy' && e.alive()), b = boys[0], f = boys[1]; if (!b) return;
      if (f) { f.x = b.x + 1.6; f.z = b.z + 0.4; }
      b.cooldown = 0; b.beginAttack(b.def.attacks[0]); b.getParried();
    });
    await at(6.6); await page.screenshot({ path: out.replace(/\.mp4$/, '-2.jpg'), type: 'jpeg', quality: 80 });
    await at(7.8); await page.screenshot({ path: out.replace(/\.mp4$/, '-3.jpg'), type: 'jpeg', quality: 80 });
    await at(11);   // a Roof Rat finds the player close: he runs
    await page.evaluate(() => {
      const p = Game.player, r = Game.enemies.find(e => e.def.id === 'roofRat' && e.alive()); if (!r) return;
      r.x = p.x + Math.sin(p.yaw) * 2.6; r.z = p.z + Math.cos(p.yaw) * 2.6; r.fleeRest = 0; r.setState('chase');
    });
    await at(11.8); await page.screenshot({ path: out.replace(/\.mp4$/, '-4.jpg'), type: 'jpeg', quality: 80 });
    await at(seconds + 0.5);
    Object.assign(seen, await page.evaluate(() => window.__crewSeen));
    await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(800);
    await page.screenshot({ path: out.replace(/\.mp4$/, '-phone.jpg'), type: 'jpeg', quality: 75 });
    const video = page.video(); await context.close();
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', from.toFixed(2), '-i', await video.path(), '-t', String(seconds), '-an', '-c:v', 'libx264',
      '-pix_fmt', 'yuv420p', '-crf', '28', '-preset', 'slow', '-movflags', '+faststart', out]);
    console.log('frames', JSON.stringify(frames));
    console.log('clip', out, JSON.stringify(seen), errors.length ? 'page errors: ' + errors.join(' | ') : 'console clean');
  } finally {
    await browser.close(); app.server.close(); app.close?.();
    try { fs.rmSync(vdir, { recursive: true, force: true }); } catch {}
  }
})().catch(e => { console.error(e); process.exit(1); });
