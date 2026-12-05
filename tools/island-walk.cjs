'use strict';
// An island's block-out walked shore to boss in the real page (pass 371, island recipe step 2: "whole and walkable"),
// headless (Edge here, Chromium on the Fedora laptop), Normal, 1280x720. The level is started as Practice's draft
// (Story's frame, no save), its opening scene stopped, then the player is steered by script along the level's own
// `spots` (each a fight place: `via` points, the way in `from`, the place `at`) and its zones' `way`s, walking every
// metre: no teleport, so a gap, a wall across the way, a missing stair or a fall into the sea fails the walk. At each
// fight place it stops at the way in, waits for the foes to wake and takes a frame at the game camera
// (<level>-<spot>.jpg), then settles the fight by script and walks on. The boss's entrance plays as it would, then his
// frame, then he is settled and the result frame taken. Checks: every waypoint reached, nothing fell, both checkpoints
// set, the result shown, the console clean. Prints the walk's length and time.
//   node tools/browser-lock.cjs run <pass> -- node tools/island-walk.cjs hushfall [--out=<dir>] [--video]
//   remote-test --pull docs/islands/hushfall/blockout node tools/island-walk.cjs hushfall --out=docs/islands/hushfall/blockout
// ARENA_FAST=8 runs it in about a minute (no video then). Exit 1 on a failed step or a page error.
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const args = process.argv.slice(2), level = args.find(a => !a.startsWith('--')) || 'hushfall';
const out = path.resolve((args.find(a => a.startsWith('--out=')) || `--out=docs/islands/${level}/blockout`).slice(6));
const video = args.includes('--video');

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const failed = [], log = [];
  const step = (cond, what) => { if (!cond) failed.push(what); const l = `  ${cond ? 'ok' : 'FAIL'}: ${what}`; log.push(l); console.log(l); };
  const view = { width: 1280, height: 720 };
  const ctx = await browser.newContext({ viewport: view, ...(video ? { recordVideo: { dir: path.join(out, '.video'), size: view } } : {}) });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|favicon/.test(m.text())) errors.push('console: ' + m.text().slice(0, 200)); });
  await page.addInitScript(() => {
    localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
    localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
    localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
  });
  await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 }).catch(e => { console.log('page errors:', errors.join(' | ')); throw e; });
  await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); });
  step(await page.evaluate(id => ALL_LEVELS.some(l => l.id === id && l.story), level), `${level} is a Story level in the page`);
  await page.evaluate(id => storyRun.draft(id), level);
  await page.waitForFunction(id => storyRun.active() && Game.level.id === id && Game.loading <= 0, level, { timeout: 120000 });
  await page.waitForTimeout(1500);
  const shot = async name => { await page.waitForTimeout(250); await page.screenshot({ path: path.join(out, `${level}-${name}.jpg`), type: 'jpeg', quality: 80 }); };
  if (await page.evaluate(() => storyCutscene.active)) { await shot('opening'); await page.evaluate(() => storyCutscene.stop()); }
  await page.waitForTimeout(400);

  // The route, from the level's data: per fight place its via points, its way in, its place, then its zone's way out.
  const plan = await page.evaluate(() => {
    const L = Game.level, ok = (x, z, y) => Number.isFinite(world.floorY(x, z, y));
    return L.gated.map((g, i) => {
      const S = (L.spots || [])[i] || null;
      return { zone: g.id, spot: S ? S.id : g.id, via: (S && S.via) || [], from: S ? S.from : null, at: S && ok(S.at[0], S.at[1], S.y === null ? undefined : S.y) ? S.at : null,
        way: g.way ? [g.way.x, g.way.z] : null, boss: i === L.gated.length - 1, checkpoint: !!g.checkpoint };
    });
  });
  // Steer: Game.moveInput points at the next waypoint (world x, z); the player walks (no sprint), the camera follows.
  await page.evaluate(() => {
    window.__walk = { to: null, fell: false, path: 0, last: null };
    const real = Game.moveInput.bind(Game);
    Game.moveInput = () => {
      const W = window.__walk, p = Game.player;
      if (p && p.alive()) p.hp = p.maxHp || p.hp;   // the walk proves the ground, not the fights: foes awake while a frame is taken cannot end it
      if (!W.to || !p) return real();
      const dx = W.to[0] - p.x, dz = W.to[1] - p.z, d = Math.hypot(dx, dz);
      if (W.last) W.path += Math.hypot(p.x - W.last[0], p.z - W.last[1]);
      W.last = [p.x, p.z];
      if (p.y < -0.8 && !W.fell) W.fell = { at: [p.x, p.y, p.z].map(v => +v.toFixed(1)), hold: storyRun.holding(), cut: storyCutscene.active && storyCutscene.id, state: p.state, t: Game.time };
      return d < 0.6 ? { x: 0, z: 0, has: false } : { x: dx / d, z: dz / d, has: true };
    };
  });
  const t0 = Date.now();
  const walkTo = async (pt, what) => {
    await page.evaluate(pt => { window.__walk.to = pt; }, pt);
    let best = Infinity, since = Date.now(), held = 0;
    for (;;) {
      const s = await page.evaluate(pt => { const p = Game.player; return { d: Math.hypot(pt[0] - p.x, pt[1] - p.z), fell: window.__walk.fell, dead: !p.alive(), hold: storyRun.holding() }; }, pt);
      if (s.d < 1.5) { await page.evaluate(() => { window.__walk.to = null; }); return true; }
      if (s.fell || s.dead) { const p = await page.evaluate(() => [Game.player.x, Game.player.y, Game.player.z].map(v => +v.toFixed(1))); step(false, `${what}: the player ${s.fell ? 'fell' : 'died'} at ${p.join(', ')}${s.fell ? ' (first below the floor: ' + JSON.stringify(s.fell) + ')' : ''}`); return false; }
      if (s.hold) {   // a scene playing: the world holds, a minute at most
        if (!held) held = Date.now();
        if (Date.now() - held > 60000) { step(false, `${what}: the world held over a minute (a scene or a screen that never ended)`); return false; }
        since = Date.now(); await page.waitForTimeout(200); continue;
      }
      held = 0;
      if (s.d < best - 0.3) { best = s.d; since = Date.now(); }
      if (Date.now() - since > 6000) {
        const p = await page.evaluate(() => [Game.player.x, Game.player.y, Game.player.z].map(v => +v.toFixed(1)));
        step(false, `${what}: stuck at ${p.join(', ')}, ${best.toFixed(1)} m short of ${pt.join(', ')}`); await page.evaluate(() => { window.__walk.to = null; }); return false;
      }
      await page.waitForTimeout(150);
    }
  };
  const settle = id => page.evaluate(id => { const z = Game.zones.find(q => q.id === id); for (const a of z.actors) if (a.alive()) { a.hp = 0; a.die(); } }, id);
  let ok = true;
  for (const F of plan) {
    if (!ok) break;
    if (F.boss) {
      // up the last stair into the court: his entrance plays on the way, then his frame at the game camera
      ok = await walkTo(F.from || F.at || F.way, `the way to ${F.zone}`);
      const seen = await page.evaluate(() => storyRun.run.played && [...storyRun.run.played]);
      await page.waitForFunction(() => !storyCutscene.active, null, { timeout: 30000 }).catch(() => {});
      step(ok, `walked up the last stair to the boss (${F.zone}); scenes played: ${(seen || []).join(', ') || 'none'}`);
      if (!ok) break;
      await page.evaluate(() => { window.__walk.to = null; });
      await page.waitForTimeout(1500); await shot(F.spot);
      const boss = await page.evaluate(id => { const z = Game.zones.find(q => q.id === id); const e = z.actors[0]; return e && { id: e.baseDef.id, alive: e.alive(), d: Math.hypot(e.x - Game.player.x, e.z - Game.player.z) }; }, F.zone);
      step(!!boss && boss.alive, `the boss stands in his arena (${boss && boss.id}, ${boss && boss.d.toFixed(1)} m from the player)`);
      // into his fight (the zone wakes with the player on its floor, as a test's win() does), then down
      const near = await page.evaluate(id => { const e = Game.zones.find(q => q.id === id).actors[0], p = Game.player, d = Math.hypot(e.x - p.x, e.z - p.z) || 1;
        return [e.x + (p.x - e.x) / d * 4, e.z + (p.z - e.z) / d * 4]; }, F.zone);
      await walkTo(near, 'up to the boss');
      await page.waitForTimeout(500);
      await settle(F.zone);
      await page.waitForFunction(() => storyResult.open || storyCutscene.active, null, { timeout: 30000 }).catch(() => {});
      await page.waitForFunction(() => storyResult.open, null, { timeout: 30000 }).catch(() => {});
      const res = await page.evaluate(() => storyResult.open);
      if (!res) console.log('  (debug) ' + await page.evaluate(() => JSON.stringify({ zones: Game.zones.map(z => z.id + ':' + z.gate.open + ':' + z.actors.filter(a => a.alive()).length + ':' + !!z.beaten).slice(-3), done: storyRun.run.done, cut: storyCutscene.active && storyCutscene.id, mode: Game.mode, boss: Game.enemies.filter(e => e.alive()).map(e => e.baseDef.id + ':' + e.hp + ':' + e.state) })));
      step(res, 'the result shows once he falls');
      await shot('result');
      continue;
    }
    for (const [i, v] of F.via.entries()) if (ok) ok = await walkTo(v, `${F.spot} via ${i + 1}`);
    if (ok && F.from) ok = await walkTo(F.from, `the way into ${F.spot}`);
    if (!ok) break;
    await page.waitForTimeout(900);
    await shot(F.spot);
    const woke = await page.evaluate(id => { const z = Game.zones.find(q => q.id === id); return z.actors.length; }, F.zone);
    await settle(F.zone);
    await page.waitForTimeout(600);
    if (F.at) ok = await walkTo(F.at, `across ${F.spot}`);
    if (ok && F.way) ok = await walkTo(F.way, `the way out of ${F.spot}`);
    step(ok, `${F.spot}: walked in, ${woke} foe(s) there, settled, walked out`);
    if (F.checkpoint) step(await page.evaluate(id => storyRun.run.checkpoint === id, F.zone), `${F.spot}: its checkpoint is set`);
  }
  const W = await page.evaluate(() => ({ path: window.__walk.path }));
  step(!errors.length, `console clean${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
  const secs = (Date.now() - t0) / 1000;
  const sum = `walked ${W.path.toFixed(0)} m, shore to boss, in ${secs.toFixed(0)} s of game time (fights settled by script)`;
  console.log(sum); log.push(sum);
  fs.writeFileSync(path.join(out, `${level}-walk.txt`), log.join('\n') + '\n');
  await ctx.close();
  if (video) {
    const dir = path.join(out, '.video'), f = fs.readdirSync(dir).find(n => n.endsWith('.webm'));
    if (f) fs.renameSync(path.join(dir, f), path.join(out, `${level}-walk.webm`));
    fs.rmSync(dir, { recursive: true, force: true });
  }
  await browser.close(); app.server.close();
  if (failed.length) { console.log(`FAILED: ${failed.length}`); process.exit(1); }
  console.log('all ok');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
