'use strict';
// A bell fight, seen (pass 391; js/game-level.js bells, docs/islands/hushfall/sheet.md "The bells fight on your side"):
// a fight at a pillar's bell at the game camera, the game stepped by hand at 60 Hz. The fight's foes are woken and stand
// round the player beside the bell, its hum one step short of full (said in the log); he strikes until it is full, then
// watches the shake (the tell) and dashes through the toll's wave toward the bell as it reaches him. Logs the hum, the
// shake, who the wave downed and whether the player was; frames at 30 fps into docs/scorecard/now/bells-<level>-<spot>.mp4,
// and stills of the shake and of the foes down (bells-<spot>-shake.jpg, bells-<spot>-down.jpg). Exit 1 unless the toll
// downs the foes and the player gets through.
//   node tools/browser-lock.cjs run <pass> -- node tools/bell-clip.cjs [--level=hushfall] [--spot=cells] [--no-clip]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const flag = (n, d) => { const a = process.argv.find(x => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : d; };
const level = flag('level', 'hushfall'), spot = flag('spot', 'cells'), clip = !process.argv.includes('--no-clip');
const root = path.join(__dirname, '..'), out = path.join(root, 'docs', 'scorecard', 'now');

(async () => {
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|favicon/.test(m.text())) errors.push('console: ' + m.text().slice(0, 200)); });
  await page.addInitScript(() => {
    localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
    localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
    localStorage.setItem('combatArena.sparring', JSON.stringify({ seen: true, done: true }));
  });
  await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
  await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); });
  await page.addStyleTag({ content: '#storyCut,#lesson,.world-hint,#controlsTips,#fpsCounter{display:none!important}' });
  await page.evaluate(id => storyRun.draft(id), level);
  await page.waitForFunction(id => Game.level && Game.level.id === id && Game.loading <= 0, level, { timeout: 90000 });
  await page.waitForTimeout(2500);
  const setup = await page.evaluate(spot => {
    if (storyCutscene.active) storyCutscene.stop();
    Game.manualClock = true;
    const L = Game.level, S = L.spots.find(s => s.id === spot), zid = L.gated[L.spots.indexOf(S)].id, zone = Game.zones.find(z => z.id === zid);
    for (const z of Game.zones.slice(0, -1)) if (z.id !== zid) { for (const a of z.actors) if (a.alive()) { a.hp = 0; a.die(); } z.beaten = true; }
    for (let i = 0; i < 60; i++) Game.update(CONFIG.step);
    const b = L.bells.find(b => b.id === zone.bells[0]), dx = S.at[0] - b.x, dz = S.at[1] - b.z, k = Math.hypot(dx, dz), ux = dx / k, uz = dz / k;
    const p = Game.player, px = b.x + ux * 3.2, pz = b.z + uz * 3.2;   // 3.2 m from the bell, in over the pillar
    p.x = p.px = px; p.z = p.pz = pz; p.y = p.py = world.floorY(px, pz, (S.y ?? 10) + 1); p.vx = p.vz = 0; p.hp = p.maxHp = 1e6;
    p.yaw = p.pyaw = Math.atan2(ux, uz);
    const foes = zone.actors.filter(e => e.alive());
    foes.forEach((e, i) => { const a = Math.atan2(ux, uz) + (i ? 0.9 : -0.9), fx = px + Math.sin(a) * 2.2, fz = pz + Math.cos(a) * 2.2;
      e.x = e.px = fx; e.z = e.pz = fz; e.y = e.py = p.y; e.hp = e.maxHp = 1e5; e.wake(p); });
    Game.update(CONFIG.step);
    const B = bells.view().find(v => v.id === b.id); B.hum = CONFIG.bells.steps - 1;   // a step short of full
    Game.cam.yaw = Math.atan2(-ux, -uz) + 0.6; Game.updateCamera(0, true);
    window.__bc = { b, B, ux, uz, foes, struck: 0, log: [], downed: new Set(), playerDown: false, shakeAt: null, tollAt: null, rolled: null };
    events.on('knockedDown', d => { if (d.body === Game.player) window.__bc.playerDown = true; else window.__bc.downed.add(d.body); });
    Game.moveInput = () => (window.__bc.rolled !== null && Game.player.state === PS.ROLL ? { x: -ux, z: -uz, has: true } : { x: 0, z: 0, has: false });
    return { bell: b.id, foes: foes.length, hum: B.hum };
  }, spot);
  console.log(`setup ${JSON.stringify(setup)} (the bell's hum preset one step short of full)`);
  const frames = fs.mkdtempSync(path.join(root, '.scratch', 'bellclip-')); let nf = 0;
  const grab = async () => { await page.evaluate(() => Game.render(1, CONFIG.step)); await page.screenshot({ path: path.join(frames, `f${String(nf++).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 85 }); };
  let s = 0, done = false, shot = { shake: false, down: false };
  while (!done && s < 60 * 9) {
    const r = await page.evaluate(s => {
      const W = window.__bc, p = Game.player, C = CONFIG.bells, LIGHT = ACTIONS.light[0], ROLL = ACTIONS.roll[0];
      for (let i = s; i < s + 2; i++) {
        input.tick(CONFIG.step);
        const B = W.B, d = Math.hypot(p.x - B.x, p.z - B.z);
        // strike until full; then hold, and dash at the bell as the wave comes within 1.6 m
        if (B.shake === 0 && B.front < 0 && W.shakeAt === null && i % 24 === 0) { const t = W.foes.find(e => e.alive()); if (t) p.yaw = Math.atan2(t.x - p.x, t.z - p.z); input.down(LIGHT); } else input.up(LIGHT);
        if (W.rolled === null && B.front >= 0 && d - B.front < 1.6) { input.down(ROLL); W.rolled = i; } else input.up(ROLL);
        Game.update(CONFIG.step); if (storyCutscene.active) storyCutscene.stop();
        if (W.shakeAt === null && B.shake > 0) W.shakeAt = i;
        if (W.tollAt === null && B.front >= 0) W.tollAt = i;
        if (i % 30 === 0) W.log.push(`${(i / 60).toFixed(1)}s hum${B.hum} shake${B.shake.toFixed(2)} front${B.front.toFixed(1)} p:${p.state} d${d.toFixed(1)} foes:${W.foes.map(e => e.state).join('/')}`);
      }
      return { shakeAt: W.shakeAt, tollAt: W.tollAt, downed: W.downed.size, foes: W.foes.length, playerDown: W.playerDown, rolled: W.rolled };
    }, s);
    s += 2;
    if (clip) await grab();
    if (clip && r.shakeAt !== null && !shot.shake && s >= r.shakeAt + 40) { shot.shake = true; await page.screenshot({ path: path.join(out, `bells-${spot}-shake.jpg`), type: 'jpeg', quality: 82 }); }
    if (clip && r.tollAt !== null && !shot.down && s >= r.tollAt + 40) { shot.down = true; await page.screenshot({ path: path.join(out, `bells-${spot}-down.jpg`), type: 'jpeg', quality: 82 }); }
    if (r.tollAt !== null && s > r.tollAt + 150) done = true;
  }
  const res = await page.evaluate(() => { const W = window.__bc; Game.manualClock = false; input.up(ACTIONS.light[0]); input.up(ACTIONS.roll[0]);
    return { shakeAt: W.shakeAt, tollAt: W.tollAt, rolled: W.rolled, downed: W.downed.size, foes: W.foes.length, playerDown: W.playerDown, log: W.log }; });
  console.log(res.log.join('\n'));
  console.log(`shake at ${res.shakeAt} steps, toll at ${res.tollAt} (${res.tollAt !== null ? ((res.tollAt - res.shakeAt) / 60).toFixed(2) : '-'} s of tell), dash at ${res.rolled}; foes downed ${res.downed}/${res.foes}; player downed ${res.playerDown}`);
  if (clip) {
    const mp4 = path.join(out, `bells-${level}-${spot}.mp4`);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(frames, 'f%05d.jpg'), '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '26', '-preset', 'slow', '-movflags', '+faststart', mp4]);
    console.log(`clip ${path.relative(root, mp4)}: ${nf} frames (${(nf / 30).toFixed(1)} s)`);
  }
  fs.rmSync(frames, { recursive: true, force: true });
  await browser.close(); app.server.close();
  const fails = [];
  if (res.tollAt === null) fails.push('the bell never tolled');
  if (res.downed < res.foes) fails.push(`the toll downed ${res.downed} of ${res.foes} foes`);
  if (res.playerDown) fails.push('the player, dashing, was downed');
  if (errors.length) fails.push('page errors: ' + errors.join(' | '));
  console.log(fails.length ? `FAIL: ${fails.join('; ')}` : 'ok: the toll floors the foes, a dash gets through');
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
