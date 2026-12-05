'use strict';
// Freeflow's attack and signals played for real (pass 408, docs/combat-freeflow.md): one headless browser at 1280x720,
// a crowd of six in Practice's arena, the game camera, the player's own keys (attack, counter, dodge). The clip:
//   1. three zips: pushed toward a foe 5-7 m off, attack: the body carries into him with the swing, foe after foe;
//   2. a blue counter: a Hollow winds up, its sign blue over its head; a tap of the counter key turns it, the counter
//      strike goes to him at once;
//   3. a red dodge: the Door Brute winds up his slam, its sign red; a dash out of it as it comes.
// Writes <dir>/freeflow.mp4 and freeflow-<n>-<beat>.jpg (each zip, each sign, each answer), and prints the events.
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/freeflow-clip.cjs [dir=docs/scorecard/now]
//   or: remote-test --pull docs/scorecard/now node tools/freeflow-clip.cjs
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const dir = path.resolve(process.argv[2] || 'docs/scorecard/now');
(async () => {
  fs.mkdirSync(dir, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: process.platform === 'win32' ? 'msedge' : undefined, headless: true });
  const vdir = path.join(dir, '.video-freeflow'), errors = [], out = path.join(dir, 'freeflow.mp4');
  let shot = 0;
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
    await page.evaluate(() => Game.startFight('hollow', ['hollow', 'hollow', 'rogue', 'rogue', 'doorBrute']));
    await page.waitForFunction(() => !Game.loading && Game.player && Game.enemies.length === 6, null, { timeout: 60000 });
    // The crowd in an arc 5.5-7 m ahead of the player and the camera (the Door Brute kept back, out of view, for the red
    // beat), held from attacking on their own (each blow here is forced, so the clip shows each beat); the log of it all.
    await page.evaluate(() => {
      const p = Game.player, F = window.__ff = { log: [], mv: null, t: performance.now() };
      Game.worldWaiting = false;
      p.yaw = p.pyaw = Game.cam.yaw = 0; Game.updateCamera(0, true);
      let k = 0;
      Game.enemies.forEach((e, i) => {
        const brute = e.def.id === 'doorBrute', a = brute ? Math.PI : -1.1 + (k++) * 0.55, r = brute ? 14 : 5.5 + (i % 3) * 0.7;
        e.x = e.px = p.x + Math.sin(a) * r; e.z = e.pz = p.z + Math.cos(a) * r; e.yaw = Math.atan2(p.x - e.x, p.z - e.z);
        // held to their spot, no blow of their own: only a blow the clip begins (F.allow) runs
        const begin = e.beginAttack, update = e.update;
        e.beginAttack = function (a) { if (F.allow === this) return begin.call(this, a); };
        e.update = function (...args) {
          const x = this.x, z = this.z;
          update.apply(this, args);
          if (this.state === ES.CHASE || this.state === ES.IDLE || this.state === ES.SEARCH || this.state === ES.RETURN) {   // no step of his own
            this.x = this.px = x; this.z = this.pz = z; this.vx = this.vz = 0;
            this.yaw = Math.atan2(p.x - this.x, p.z - this.z);
          }
        };
      });
      Game.moveInput = () => F.mv || { x: 0, z: 0, has: false };
      const at = () => ((performance.now() - F.t) / 1000).toFixed(2) + 's';
      events.on('zip', d => F.log.push(`${at()} zip ${d.dist.toFixed(1)} m to ${d.enemy.def.name}`));
      events.on('strike', d => { if (d.attacker === p) F.log.push(`${at()} player > ${d.target.def.name} ${d.strike.attackId}${d.strike.riposte ? ' (counter)' : ''}`); else if (d.target === p) F.log.push(`${at()} ${d.attacker.def && d.attacker.def.name} > player ${d.strike.attackId}`); });
      events.on('parry', d => F.log.push(`${at()} countered ${d.target.def.name}`));
      events.on('dodge', d => F.log.push(`${at()} dodged ${d.attacker.def.name}`));
      events.on('dash', d => { if (d.player === p) F.log.push(`${at()} dash`); });
      events.on('attackStart', d => F.log.push(`${at()} ${d.enemy.def.name} winds up ${d.attack.name} (${d.attack.signal})`));
      setInterval(() => { if (p.alive()) p.hp = Math.max(p.hp, p.maxHp * 0.7); }, 100);
      F.tap = a => { const c = ACTIONS[a][0]; input.down(c); setTimeout(() => input.up(c), 50); };
      F.toward = e => { const dx = e.x - p.x, dz = e.z - p.z, l = Math.hypot(dx, dz) || 1; F.mv = { x: dx / l, z: dz / l, has: true }; };
    });
    const from = (Date.now() - t0) / 1000;
    const snap = async beat => { shot++; await page.screenshot({ path: path.join(dir, `freeflow-${shot}-${beat}.jpg`), type: 'jpeg', quality: 80 }); };
    await page.waitForTimeout(800); await snap('crowd');
    // 1. three zips, foe to foe round the ring
    for (const [k, i] of [[1, 0], [2, 4], [3, 2]].values()) {
      await page.waitForFunction(() => Game.player.isFree(), null, { timeout: 5000 });
      await page.evaluate(i => { const F = window.__ff, e = Game.enemies[i]; F.toward(e); F.tap('light'); }, i);
      await page.waitForTimeout(110); await snap(`zip${k}`);
      await page.waitForTimeout(250); await page.evaluate(() => { window.__ff.mv = null; });
      await page.waitForTimeout(350); await snap(`zip${k}-landed`);
      await page.waitForTimeout(400);
    }
    // 2. a blue counter: the nearest Hollow winds up a blue blow
    await page.evaluate(() => {
      const p = Game.player, H = Game.enemies.filter(e => e.alive() && e.def.id === 'hollow').sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
      H.yaw = Math.atan2(p.x - H.x, p.z - H.z); window.__ff.allow = H; H.beginAttack(H.def.attacks.find(a => a.signal === 'blue' && a.hits[0].startup >= 0.7)); window.__ff.blue = H;
    });
    await page.waitForTimeout(380); await snap('blue-sign');
    await page.evaluate(() => window.__ff.tap('block'));
    await page.waitForTimeout(160); await snap('blue-countered');
    await page.waitForTimeout(500); await snap('blue-counter-strike');
    await page.waitForTimeout(700);
    // 3. a red dodge: the Door Brute winds up his slam, red; a dash out of it just before it lands
    const startup = await page.evaluate(() => {
      const p = Game.player, B = Game.enemies.find(e => e.def.id === 'doorBrute'), cy = Game.cam.yaw;   // 2.2 m ahead in the camera's view, inside his slam
      B.x = B.px = p.x + Math.sin(cy) * 2.2; B.z = B.pz = p.z + Math.cos(cy) * 2.2; B.yaw = Math.atan2(p.x - B.x, p.z - B.z);
      const slam = B.def.attacks.find(a => a.signal === 'red' && !a.projectile); window.__ff.allow = B; B.beginAttack(slam); window.__ff.red = B;
      return slam.hits[0].startup;
    });
    await page.waitForTimeout(Math.max(200, startup * 1000 * 0.5)); await snap('red-sign');
    await page.waitForTimeout(Math.max(0, startup * 1000 * 0.5 - 260));
    await page.evaluate(() => { const F = window.__ff, p = Game.player, B = F.red, dx = p.x - B.x, dz = p.z - B.z, l = Math.hypot(dx, dz) || 1; F.mv = { x: -dz / l, z: dx / l, has: true }; F.tap('roll'); });
    await page.waitForTimeout(200); await snap('red-dodged');
    await page.evaluate(() => { window.__ff.mv = null; });
    await page.waitForTimeout(1200); await snap('after');
    const log = await page.evaluate(() => window.__ff.log);
    const seconds = (Date.now() - t0) / 1000 - from;
    const video = page.video(), raw = path.join(vdir, 'freeflow-raw.webm'); await context.close(); await video.saveAs(raw);
    const cut = ['-y', '-loglevel', 'error', '-ss', from.toFixed(2), '-i', raw, '-t', seconds.toFixed(2), '-an'];
    try { execFileSync('ffmpeg', [...cut, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '28', '-preset', 'slow', '-movflags', '+faststart', out]); }
    catch (e) { execFileSync('ffmpeg', [...cut, '-c:v', 'mpeg4', '-q:v', '4', '-pix_fmt', 'yuv420p', out]); }   // an ffmpeg without x264
    console.log('events:\n  ' + log.join('\n  '));
    console.log('clip', out, errors.length ? 'page errors: ' + errors.join(' | ') : 'console clean');
    if (errors.length) process.exitCode = 1;
  } finally {
    await browser.close(); app.server.close(); app.close?.();
    try { fs.rmSync(vdir, { recursive: true, force: true }); } catch {}
  }
})().catch(e => { console.error(e); process.exit(1); });
