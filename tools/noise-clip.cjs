'use strict';
// Noise, seen (pass 388; js/game-level.js noise, docs/islands/hushfall/sheet.md): one fight at prayer played twice from
// the same spot at the game camera, the game stepped by hand at 60 Hz (so both takes are the same but for the player's
// choice):
//   creep  a plain push: near monks at prayer it stays a walk (noise.creep), silent; he walks up behind the nearer one
//          and strikes (light, three times)
//   run    the dash held all the way: a run, heard; the monks wake and turn on him before he gets there
// Each take logs, every half second, the player's speed, his distance to the nearer monk and how many of the fight are
// up, and when the first blow lands, on a monk that had or had not noticed him. Frames at 30 fps into one clip,
// the creep take then the run take, a title card frame between them: docs/scorecard/now/noise-<level>-<spot>.mp4, and a
// frame of each take as the first blow lands (noise-<spot>-creep.jpg, noise-<spot>-run.jpg). Exit 1 when the takes do
// not differ as the rule says (creep: the first blow lands on a monk still at prayer; run: the monks up first).
//   node tools/browser-lock.cjs run <pass> -- node tools/noise-clip.cjs [--level=hushfall] [--spot=cells] [--no-clip]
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

  // the stick: onto the span's landing (the way in), then straight at the nearer monk, stopping at arm's length
  await page.evaluate(() => { window.__ncStick = () => {
    const W = window.__nc, p = Game.player, t = W.target;
    if (W.via.length && Math.hypot(W.via[0][0] - p.x, W.via[0][1] - p.z) < 1.2) W.via.shift();   // the way in, then 7 m on past the span's rail ends
    const g = W.via[0] || [t.x, t.z], d = Math.hypot(g[0] - p.x, g[1] - p.z);
    if (!W.via.length && d < 1.9) return { x: 0, z: 0, has: false };
    return { x: (g[0] - p.x) / d, z: (g[1] - p.z) / d, has: true };
  }; });
  const frames = fs.mkdtempSync(path.join(root, '.scratch', 'noiseclip-')); let nf = 0;
  const grab = async () => { await page.evaluate(() => Game.render(1, CONFIG.step)); await page.screenshot({ path: path.join(frames, `f${String(nf++).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 85 }); };
  const takes = {};
  for (const take of ['creep', 'run']) {
    await page.evaluate(id => storyRun.draft(id), level);
    await page.waitForFunction(id => Game.level && Game.level.id === id && Game.loading <= 0, level, { timeout: 90000 });
    await page.waitForTimeout(600);
    // the player at the spot's way in, facing it; every other fight beaten; the game on a hand clock
    const setup = await page.evaluate(([spot, take]) => {
      if (storyCutscene.active) storyCutscene.stop();
      Game.manualClock = true;
      const L = Game.level, S = L.spots.find(s => s.id === spot), zid = L.gated[L.spots.indexOf(S)].id;
      for (const z of Game.zones.slice(0, -1)) if (z.id !== zid) {   // the boss's left standing: the level not won, no result screen
        for (const a of z.actors) if (a.alive()) { a.hp = 0; a.die(); } z.beaten = true; }
      for (let i = 0; i < 120; i++) Game.update(CONFIG.step);
      const p = Game.player, foes = () => Game.enemies.filter(e => e.zone === zid && e.alive());
      const k = Math.hypot(S.from[0] - S.at[0], S.from[1] - S.at[1]), ux = (S.from[0] - S.at[0]) / k, uz = (S.from[1] - S.at[1]) / k;
      const x = S.from[0] + ux * 6, z = S.from[1] + uz * 6;   // 6 m back out on the span from the way in: past the creep's reach, so a push runs there
      p.x = p.px = x; p.z = p.pz = z; p.y = p.py = world.floorY(x, z, (S.y ?? 10) + 1); p.vx = p.vz = 0;
      p.yaw = p.pyaw = Math.atan2(S.at[0] - x, S.at[1] - z); p.hp = p.maxHp = 1e6;
      Game.cam.yaw = p.yaw; Game.updateCamera(0, true);
      const target = foes().reduce((b, e) => !b || Math.hypot(e.x - x, e.z - z) < Math.hypot(b.x - x, b.z - z) ? e : b, null);
      window.__nc = { zid, take, target, foes, log: [], first: null, step: 0, struck: 0, via: [S.from, [S.from[0] - ux * 7, S.from[1] - uz * 7]] };
      Game.moveInput = window.__ncStick;
      return { zid, foes: foes().map(e => e.state), at: [x, z].map(v => +v.toFixed(1)) };
    }, [spot, take]);
    const r = await page.evaluate(take => {
      const W = window.__nc, p = Game.player, t = W.target, ROLL = ACTIONS.roll[0], LIGHT = ACTIONS.light[0];
      const up = () => W.foes().filter(e => !noise.unaware(e)).length, rings = [];
      const onNoise = q => rings.push(q.kind); events.on('noise', onNoise);
      for (let s = 0; s < 60 * 9; s++) {
        input.tick(CONFIG.step);
        if (take === 'run') input.down(ROLL); else input.up(ROLL);
        const d = Math.hypot(t.x - p.x, t.z - p.z);
        if (d < 2.2 && W.struck < 3 && s % 24 === 0) { input.down(LIGHT); W.struck++; }
        else input.up(LIGHT);
        const hp = t.hp, wasUp = !noise.unaware(t);
        Game.update(CONFIG.step); W.step++; if (storyCutscene.active) { W.scene = (W.scene || 0) + 1; storyCutscene.stop(); }   // a fight's scene cut short, as the camera walk does
        if (W.first === null && t.hp < hp) W.first = { s, d: +d.toFixed(1), monkUp: wasUp, up: up() };
        if (s % 30 === 0) W.log.push({ t: +(s / 60).toFixed(1), speed: +Math.hypot(p.vx, p.vz).toFixed(1), d: +d.toFixed(1), up: up(), at: [p.x, p.y, p.z].map(v => +v.toFixed(1)), st: p.state + "|" + Game.mode + "|" + (storyRun.holding && storyRun.holding()) + "|" + [storyCutscene.active, storyCutscene.gliding, storyResult.open, storyChart.open, storyCutscene.current && storyCutscene.current.id].join("/"), via: W.via.length });
        if (W.wake === undefined && up() > 0) W.wake = { s, d: +d.toFixed(1) };
        if (W.first && s > W.first.s + 150) break;
      }
      input.up(ROLL); input.up(LIGHT); Game.manualClock = false;
      events.off && events.off('noise', onNoise);
      return { first: W.first, wake: W.wake || null, scenes: W.scene || 0, log: W.log, steps: W.step, rings: rings.reduce((o, k) => (o[k] = (o[k] || 0) + 1, o), {}) };
    }, take);
    takes[take] = r;
    console.log(`${take}: ${JSON.stringify(setup)}`);
    console.log(`  first blow ${JSON.stringify(r.first)}; first monk up ${JSON.stringify(r.wake)}; noises ${JSON.stringify(r.rings)}`);
    console.log(`  ${r.log.map(l => `${l.t}s ${l.speed}m/s ${l.d}m up${l.up} ${process.env.NC_DEBUG ? l.at + l.st + l.via : ""}`).join(' | ')}`);
  }
  // Frames: run each take again from its start, a frame every second step.
  if (clip) {
    for (const take of ['creep', 'run']) {
      await page.evaluate(id => storyRun.draft(id), level);
      await page.waitForFunction(id => Game.level && Game.level.id === id && Game.loading <= 0, level, { timeout: 90000 });
      await page.waitForFunction(() => !document.querySelector('#loading.show, #levelCard.show, .loading.show'), null, { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(2500);   // the level's card fades on the page's own clock, before the hand clock takes over
      await page.evaluate(([spot]) => {
        if (storyCutscene.active) storyCutscene.stop();
        Game.manualClock = true;
        const L = Game.level, S = L.spots.find(s => s.id === spot), zid = L.gated[L.spots.indexOf(S)].id;
        for (const z of Game.zones.slice(0, -1)) if (z.id !== zid) {   // the boss's left standing: the level not won, no result screen
        for (const a of z.actors) if (a.alive()) { a.hp = 0; a.die(); } z.beaten = true; }
        for (let i = 0; i < 120; i++) Game.update(CONFIG.step);
        const p = Game.player, foes = () => Game.enemies.filter(e => e.zone === zid && e.alive());
        const k = Math.hypot(S.from[0] - S.at[0], S.from[1] - S.at[1]), ux = (S.from[0] - S.at[0]) / k, uz = (S.from[1] - S.at[1]) / k;
        const x = S.from[0] + ux * 6, z = S.from[1] + uz * 6;
        p.x = p.px = x; p.z = p.pz = z; p.y = p.py = world.floorY(x, z, (S.y ?? 10) + 1); p.vx = p.vz = 0;
        p.yaw = p.pyaw = Math.atan2(S.at[0] - x, S.at[1] - z); p.hp = p.maxHp = 1e6;
        Game.cam.yaw = p.yaw; Game.updateCamera(0, true);
        const target = foes().reduce((b, e) => !b || Math.hypot(e.x - x, e.z - z) < Math.hypot(b.x - x, b.z - z) ? e : b, null);
        window.__nc = { target, foes, struck: 0, via: [S.from, [S.from[0] - ux * 7, S.from[1] - uz * 7]] };
        Game.moveInput = window.__ncStick;
      }, [spot]);
      const total = takes[take].first ? takes[take].first.s + 150 : 60 * 9;
      for (let s = 0; s < total; s += 2) {
        const at = await page.evaluate(([take, s]) => {
          const W = window.__nc, p = Game.player, t = W.target, ROLL = ACTIONS.roll[0], LIGHT = ACTIONS.light[0];
          for (let i = s; i < s + 2; i++) {
            input.tick(CONFIG.step);
            if (take === 'run') input.down(ROLL); else input.up(ROLL);
            const d = Math.hypot(t.x - p.x, t.z - p.z);
            if (d < 2.2 && W.struck < 3 && i % 24 === 0) { input.down(LIGHT); W.struck++; } else input.up(LIGHT);
            Game.update(CONFIG.step); if (storyCutscene.active) storyCutscene.stop();
          }
          return s;
        }, [take, s]);
        await grab();
        const f = takes[take].first;
        if (f && at <= f.s + 6 && at + 2 > f.s + 6) await page.screenshot({ path: path.join(out, `noise-${spot}-${take}.jpg`), type: 'jpeg', quality: 82 });
      }
      await page.evaluate(() => { input.up(ACTIONS.roll[0]); input.up(ACTIONS.light[0]); Game.manualClock = false; });
      for (let i = 0; i < 20; i++) fs.copyFileSync(path.join(frames, `f${String(nf - 1).padStart(5, '0')}.jpg`), path.join(frames, `f${String(nf++).padStart(5, '0')}.jpg`));   // a held last frame between the takes
    }
    const mp4 = path.join(out, `noise-${level}-${spot}.mp4`);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(frames, 'f%05d.jpg'), '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '26', '-preset', 'slow', '-movflags', '+faststart', mp4]);
    console.log(`clip ${path.relative(root, mp4)}: ${nf} frames (${(nf / 30).toFixed(1)} s)`);
  }
  fs.rmSync(frames, { recursive: true, force: true });
  await browser.close(); app.server.close();
  const c = takes.creep, r = takes.run, fails = [];
  if (!(c.first && !c.first.monkUp)) fails.push('creeping, the first blow should land on a monk still at prayer');
  if (!(r.wake && (!r.first || r.wake.s < r.first.s) && (!r.first || r.first.monkUp))) fails.push('running in, the monks should be up before the first blow');
  if (errors.length) fails.push('page errors: ' + errors.join(' | '));
  console.log(fails.length ? `FAIL: ${fails.join('; ')}` : 'ok: creeping strikes first, running in wakes them');
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
