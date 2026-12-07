'use strict';
// A riot left alone (pass 456, Aleix's play of v7.309.0: "The fights between them are pathetic, they don't deal enough
// damage to each other"). One headless Edge at 1280x720 on Hook Rock: for each riot zone in turn, the player stands on
// the way in, well outside the riot's `near`, kept alive and never striking, while its two sides fight. Each zone runs
// until a side is gone (or `secs`); frames as it starts, mid-fight and as a body drops. Prints the blows and who fell,
// then the bodies per side across the island; exit 1 unless bodies drop on both sides (prisoners and warders).
// Writes <dir>/riot-stand.mp4 (every zone, cut together) and riot-stand-<zone>-<n>.jpg.
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/riot-stand.cjs [dir=.scratch/riot] [zones=all|hr-flood,...] [secs=30]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const dir = path.resolve(process.argv[2] || '.scratch/riot'), want = process.argv[3] || 'all', secs = Number(process.argv[4] || 30);
(async () => {
  fs.mkdirSync(dir, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: process.platform === 'win32' ? 'msedge' : undefined, headless: true });
  const vdir = path.join(dir, '.video-riot-stand'), errors = [], out = path.join(dir, 'riot-stand.mp4');
  let code = 0;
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
    const zones = await page.evaluate(want => {
      const p = Game.player;
      window.__rs = { log: [], fell: [] };
      Game.moveInput = () => ({ x: 0, z: 0, has: false });
      events.on('strike', ev => { if (ev.riot && ev.attacker && ev.target) window.__rs.log.push(`${ev.attacker.def.name} > ${ev.target.def.name} ${ev.strike.damage.toFixed(0)}${ev.blocked ? ' blocked' : ''}`); });
      setInterval(() => { if (p.alive()) p.hp = Math.max(p.hp, p.maxHp * 0.6); }, 100);
      return Game.zones.filter(z => z.riot && (want === 'all' || want.split(',').includes(z.id))).map(z => z.id);
    }, want);
    if (!zones.length) throw new Error('no riot zone ' + want);
    const from = (Date.now() - t0) / 1000, tally = {};
    for (const id of zones) {
      // the player back from the riot, toward the way in, facing it, well outside `near` of every live foe (so no side
      // walks him into a fight: a riot's near only starts when he stays within it); the camera behind him, looking at it
      await page.evaluate(id => {
        const i = Game.zones.findIndex(q => q.id === id), z = Game.zones[i], live = z.actors.filter(e => e.alive());
        const mx = live.reduce((s, e) => s + e.x, 0) / live.length, mz = live.reduce((s, e) => s + e.z, 0) / live.length;
        const prev = i > 0 && Game.zones[i - 1].way, wx = prev ? prev.x : Game.level.start.x, wz = prev ? prev.z : Game.level.start.z;
        const ux = wx - mx, uz = wz - mz, ul = Math.hypot(ux, uz) || 1, p = Game.player;
        const clear = d => { const x = mx + ux / ul * d, zz = mz + uz / ul * d; return live.every(e => Math.hypot(e.x - x, e.z - zz) >= CONFIG.riot.near + 6); };
        let d = 12; while (d < 20 && !clear(d)) d += 1;   // the riot's start (CONFIG.riot.start) still holds out to 20 m
        const at = [mx + ux / ul * d, mz + uz / ul * d];
        p.x = p.px = at[0]; p.z = p.pz = at[1]; p.y = p.py = world.floorY(at[0], at[1], z.floor); p.vx = p.vz = 0; p.yaw = Math.atan2(mx - p.x, mz - p.z);
        Game.setLock(null); Game.worldWaiting = false; Game.cam.yaw = p.yaw; Game.cam.pitch = 0.2; Game.updateCamera(0, true);
        window.__rs.z = z; window.__rs.log.length = 0;
      }, id);
      const state = () => page.evaluate(() => {
        const z = window.__rs.z, S = z.riotState || {};
        const sides = {}; for (const e of z.actors) (sides[e.side] = sides[e.side] || []).push(e);
        return { started: !!S.started, broken: !!S.broken, how: S.how, foes: z.actors.map(e => `${e.def.name}(${e.side})${e.alive() ? ' ' + Math.round(e.hp) + '/' + e.def.hp : ' dead'}`),
          dead: z.actors.filter(e => !e.alive()).map(e => e.side), over: Object.values(sides).some(l => l.every(e => !e.alive())) };
      });
      const start = Date.now(); let shots = 0, dead0 = 0, s;
      await page.waitForTimeout(1500); await page.screenshot({ path: path.join(dir, `riot-stand-${id}-${++shots}.jpg`), type: 'jpeg', quality: 80 });
      for (;;) {
        await page.waitForTimeout(500); s = await state();
        if (s.dead.length > dead0) { dead0 = s.dead.length; await page.screenshot({ path: path.join(dir, `riot-stand-${id}-${++shots}.jpg`), type: 'jpeg', quality: 80 }); }
        else if (shots === 1 && Date.now() - start > 6000) await page.screenshot({ path: path.join(dir, `riot-stand-${id}-${++shots}.jpg`), type: 'jpeg', quality: 80 });
        if (s.over || s.broken || Date.now() - start > secs * 1000) break;
      }
      await page.waitForTimeout(1500);   // the fall itself, on film
      const log = await page.evaluate(() => window.__rs.log.slice());
      for (const side of s.dead) tally[side] = (tally[side] || 0) + 1;
      console.log(`${id}: ${((Date.now() - start) / 1000).toFixed(1)} s, ${log.length} blows, ${s.started ? '' : 'NOT STARTED, '}${s.broken ? 'BROKEN (' + s.how + ')' : 'whole'}; ${s.foes.join(', ')}`);
      console.log('  ' + log.join(' | '));
    }
    console.log('bodies per side:', JSON.stringify(tally));
    if (Object.keys(tally).length < 2) { console.log('FAIL: bodies did not drop on both sides'); code = 1; }
    const video = page.video(), raw = path.join(vdir, 'riot-raw.webm'); await context.close(); await video.saveAs(raw);
    const cut = ['-y', '-loglevel', 'error', '-ss', from.toFixed(2), '-i', raw, '-an'];
    try { execFileSync('ffmpeg', [...cut, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '28', '-preset', 'slow', '-movflags', '+faststart', out]); }
    catch (e) { execFileSync('ffmpeg', [...cut, '-c:v', 'mpeg4', '-q:v', '4', '-pix_fmt', 'yuv420p', out]); }
    console.log('clip', out, errors.length ? 'page errors: ' + errors.join(' | ') : 'console clean');
  } finally {
    await browser.close(); app.server.close(); app.close?.();
    try { fs.rmSync(vdir, { recursive: true, force: true }); } catch {}
  }
  process.exit(code);
})().catch(e => { console.error(e); process.exit(1); });
