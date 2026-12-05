'use strict';
// A riot fight played for real (pass 387, js/riot.js; Hook Rock's big idea, docs/islands/hookrock/sheet.md): one headless
// Edge at 1280x720 on the level, the player locked on the warder of a riot zone from the road outside it. The clip:
//   0-4 s   the two sides fight each other; the player keeps off;
//   4 s     the player walks up to 6.6 m off the warder, rolls in and strikes him first: the riot turns, the
//           warder on the player, the prisoner still on the warder;
//   then    the player's keys go to the test bot (kept alive), the prisoner hitting the warder from the other side.
// Prints every blow between the foes and the player's, and the riot's state, each second. Writes <dir>/riot-fight.mp4
// and riot-fight-<n>.jpg (the riot, the strike, the turn), riot-fight-phone.jpg.
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/riot-clip.cjs [dir=docs/scorecard/now] [zone=hr-flood] [seconds=18]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const dir = path.resolve(process.argv[2] || 'docs/scorecard/now'), zone = process.argv[3] || 'hr-flood', seconds = Number(process.argv[4] || 18);
(async () => {
  fs.mkdirSync(dir, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: process.platform === 'win32' ? 'msedge' : undefined, headless: true });
  const vdir = path.join(dir, '.video-riot'), errors = [], out = path.join(dir, 'riot-fight.mp4');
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
    await page.evaluate(() => Game.startLevel('hookrock'));
    await page.waitForFunction(() => !Game.loading && Game.player && Game.zones && Game.zones.length, null, { timeout: 60000 });
    // The player on the road 13 m from the riot, kept alive, locked on its warder; the log of blows.
    const ok = await page.evaluate(zone => {
      const i = Game.zones.findIndex(q => q.id === zone), z = Game.zones[i], [a, b] = z.actors, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
      // on the way in: 12 m from the riot toward the way out of the fight before (tools/level-way.cjs's approach)
      const prev = i > 0 && Game.zones[i - 1].way, wx = prev ? prev.x : Game.level.start.x, wz = prev ? prev.z : Game.level.start.z;
      const ux = wx - mx, uz = wz - mz, ul = Math.hypot(ux, uz) || 1, at = [mx + ux / ul * 12, mz + uz / ul * 12];
      const p = Game.player;
      p.x = p.px = at[0]; p.z = p.pz = at[1]; p.y = p.py = world.floorY(at[0], at[1], z.floor); p.vx = p.vz = 0; p.yaw = Math.atan2(mx - p.x, mz - p.z);
      Game.worldWaiting = false; Game.updateCamera(0, true);
      window.__riot = { z, log: [], mv: null };
      Game.moveInput = () => window.__riot.mv || { x: 0, z: 0, has: false };
      events.on('strike', ev => { if (ev.attacker && ev.target && (ev.riot || ev.attacker === p)) window.__riot.log.push(`${((performance.now() - window.__riot.t) / 1000).toFixed(1)}s ${ev.attacker === p ? 'player' : ev.attacker.def.name} > ${ev.target === p ? 'player' : ev.target.def.name} ${ev.strike.damage.toFixed(0)}`); });
      window.__riot.t = performance.now();
      setInterval(() => { if (p.alive()) p.hp = Math.max(p.hp, p.maxHp * 0.6); }, 100);
      return !!z;
    }, zone);
    if (!ok) throw new Error('no zone ' + zone);
    const lockWarder = () => page.evaluate(() => { const R = window.__riot, w = R.z.actors.find(e => e.side === 'warders' && e.alive()); if (w) Game.setLock(w); return !!w; });
    await page.waitForTimeout(600); await lockWarder();
    const from = (Date.now() - t0) / 1000, start = Date.now(), at = s => page.waitForTimeout(Math.max(0, s * 1000 - (Date.now() - start)));
    const state = () => page.evaluate(() => { const R = window.__riot, S = R.z.riotState || {}; return { broken: !!S.broken, how: S.how, foes: R.z.actors.map(e => `${e.def.name}${e.alive() ? ' ' + Math.round(e.hp) : ' dead'} on ${e.riotPrey ? e.riotPrey.def.name : 'player'}`) }; });
    await at(1); console.log('1s', JSON.stringify(await state()));
    await at(3); await page.screenshot({ path: out.replace(/\.mp4$/, '-1.jpg'), type: 'jpeg', quality: 80 }); await lockWarder();
    // walk to just outside the riot's near (6 m) of the warder
    await page.evaluate(() => {
      const R = window.__riot, p = Game.player, w = R.z.actors.find(e => e.side === 'warders');
      const ux = p.x - w.x, uz = p.z - w.z, l = Math.hypot(ux, uz) || 1;
      R.goal = { x: w.x + ux / l * 6.6, z: w.z + uz / l * 6.6 };
      R.walk = setInterval(() => {
        const dx = R.goal.x - p.x, dz = R.goal.z - p.z, d = Math.hypot(dx, dz);
        R.mv = d > 0.5 ? { x: dx / d, z: dz / d, has: true } : null;
        if (d <= 0.5) clearInterval(R.walk);
      }, 16);
    });
    await page.waitForFunction(() => !window.__riot.mv, null, { timeout: 6000 }).catch(() => {});
    console.log('at 6.6 m', JSON.stringify(await state()));
    // roll in at his back and strike first
    await page.evaluate(() => {
      const R = window.__riot, p = Game.player, w = R.z.actors.find(e => e.side === 'warders');
      Game.setLock(w);
      const dx = w.x - p.x, dz = w.z - p.z, d = Math.hypot(dx, dz) || 1;
      R.mv = { x: dx / d, z: dz / d, has: true };
      const tap = a => { const c = ACTIONS[a][0]; input.down(c); setTimeout(() => input.up(c), 60); };
      tap('roll');
      // out of the roll: closer while out of reach, then a blow every 0.4 s until one lands (or 1.4 s)
      let n = 0;
      R.go = setInterval(() => {
        if (p.state === 'roll') return;
        const q = Math.hypot(w.x - p.x, w.z - p.z) || 1, gap = q - w.radius - p.radius;
        R.mv = gap > 1.0 ? { x: (w.x - p.x) / q, z: (w.z - p.z) / q, has: true } : null;
        if (gap <= 1.5 && n++ % 24 === 0) tap('light');
        if (n > 84 || R.z.riotState.broken) { clearInterval(R.go); R.mv = null; }
      }, 16);
    });
    await page.waitForTimeout(700); await page.screenshot({ path: out.replace(/\.mp4$/, '-2.jpg'), type: 'jpeg', quality: 80 });
    await page.waitForTimeout(800);
    console.log('struck', JSON.stringify(await state()));
    // the bot plays on, at the warder first
    await page.evaluate(() => {
      const p = Game.player, brain = bot.create(BOT_PROFILES[0]); p.ctl = brain.hands;
      const R = window.__riot, w = () => R.z.actors.find(e => e.side === 'warders' && e.alive());
      Game.moveInput = () => { const t = w(); return brain.think(CONFIG.step, p, t ? [t] : Game.enemies.filter(e => e.alive() && e.zone === R.z.id), [], projectiles.live(), null).mv; };
    });
    const shot3 = Date.now() - start;
    await page.waitForTimeout(1500); await page.screenshot({ path: out.replace(/\.mp4$/, '-3.jpg'), type: 'jpeg', quality: 80 });
    for (let s = Math.ceil((Date.now() - start) / 1000) + 1; s <= seconds; s += 3) { await at(s); console.log(`${s}s`, JSON.stringify(await state())); }
    await at(seconds + 0.5);
    const log = await page.evaluate(() => window.__riot.log);
    await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(800);
    await page.screenshot({ path: out.replace(/\.mp4$/, '-phone.jpg'), type: 'jpeg', quality: 75 });
    // (pass 397) saveAs: the warm browser (tools/warm-browser.cjs) is a remote connection, where video.path() throws
    const video = page.video(), raw = path.join(vdir, 'riot-raw.webm'); await context.close(); await video.saveAs(raw);
    const cut = ['-y', '-loglevel', 'error', '-ss', from.toFixed(2), '-i', raw, '-t', String(seconds), '-an'];
    try { execFileSync('ffmpeg', [...cut, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '28', '-preset', 'slow', '-movflags', '+faststart', out]); }
    catch (e) { execFileSync('ffmpeg', [...cut, '-c:v', 'mpeg4', '-q:v', '4', '-pix_fmt', 'yuv420p', out]); }   // an ffmpeg without x264 (the laptop's)
    console.log('blows:\n  ' + log.join('\n  '));
    console.log('clip', out, shot3 > 0 ? '' : '', errors.length ? 'page errors: ' + errors.join(' | ') : 'console clean');
  } finally {
    await browser.close(); app.server.close(); app.close?.();
    try { fs.rmSync(vdir, { recursive: true, force: true }); } catch {}
  }
})().catch(e => { console.error(e); process.exit(1); });
