'use strict';
// A fight with several foes in the real page (pass 273, Aleix's note 7, docs/story/aleix-play-2026-12-04.md): a Corvel
// fight (--zone; by default the market's Harpooner and Brute; cv-fort has three) fought by the test bot (a friend new to the genre) driving the
// player's hands, headless Edge at 1280x720, recorded. While it fights, the script checks in the page:
//   - never two melee blows of different foes within CONFIG.turns.gap s (the first island: one turn at a time);
//   - every blow started outside the view had its edge mark (and sound) from its wind-up on;
//   - Tab, pressed once per foe standing (up to three), goes each time to the next foe to the right on screen
//     (wrapping to the far left), visiting them all, never back and forth;
//   - after each kill the lock is on the turn holder or the nearest foe in view within a second.
// Out: docs/scorecard/now/several-foes-clip.mp4 (the fight at 1x), several-foes.jpg (a frame of it),
// several-foes-edge.jpg and several-foes-phone.jpg (844x390): a foe staged out of view on the right, its blow's edge mark. Exit 1 on a failed check.
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/several-foes.cjs [--zone=cv-market] [--seconds=40]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const out = path.join(__dirname, '..', 'docs', 'scorecard', 'now');
const arg = (k, d) => (process.argv.find(a => a.startsWith(`--${k}=`)) || '').slice(k.length + 3) || d;
const ZONE = arg('zone', 'cv-market'), SECONDS = Number(arg('seconds', 40));
// The fight's way in, from the level itself (as tools/corvel-play.cjs fightsOf): [x, z, floor y, facing], 12 m from its
// first foe toward the way out of the fight before, facing him; Brann's at the gangway's head (his scene's `then.at`).
const wayIn = (page, id) => page.evaluate(id => {
  const L = Game.level, G = L.gated, i = G.findIndex(g => g.id === id), a = Game.zones.find(z => z.id === id).actors[0].home;
  const c = L.story.cutscenes.find(q => q.id === id && q.then && q.then.at);
  let x, z;
  if (c) [x, z] = c.then.at;
  else { const e = i ? G[i - 1].way : L.start, dx = e.x - a.x, dz = e.z - a.z, d = Math.hypot(dx, dz) || 1, k = Math.min(d, 12) / d; x = a.x + dx * k; z = a.z + dz * k; }
  return [x, z, a.y, Math.atan2(a.x - x, a.z - z)];
}, id);

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const failed = [], step = (ok, what) => { if (!ok) failed.push(what); console.log(`  ${ok ? 'ok' : 'FAIL'}: ${what}`); };
  async function open(view, video) {
    const ctx = await browser.newContext({ viewport: view, ...(video ? { recordVideo: { dir: video, size: view } } : {}) });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
    await page.addInitScript(() => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
      localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
      localStorage.removeItem('combatArena.storyRun');
    });
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); });
    // Straight into Corvel (the Story's first island), its opening skipped, the player at the zone's way in.
    await page.evaluate(() => { storyRun.begin('corvel'); });
    await page.waitForFunction(() => storyRun.active() && Game.level.id === 'corvel' && Game.loading <= 0, null, { timeout: 90000 });
    // every scene counted as seen: no fight's intro (the beach's, by the start) takes the camera
    await page.evaluate(() => { for (const c of Game.level.story.cutscenes) storyRun.run.played.add(c.id); storyCutscene.stop(); Game.worldWaiting = false; });
    await page.waitForFunction(() => !storyCutscene.active && Game.mode === 'play', null, { timeout: 20000 });
    return { page, ctx, errors };
  }
  const put = (page, [x, z, y, yaw]) => page.evaluate(([x, z, y, yaw]) => {
    const p = Game.player; p.x = p.px = x; p.z = p.pz = z; p.y = p.py = world.floorY(x, z, y); p.yaw = p.pyaw = yaw;
    p.vx = p.vz = p.vy = 0; p.grounded = true; p.peak = p.y; Game.cam.yaw = yaw; Game.updateCamera(0, true);
  }, [x, z, y, yaw]);

  // ---- desktop: the fight, recorded ----
  console.log(`Several foes: ${ZONE}, desktop, the bot`);
  const vdir = path.join(out, '.video-several');
  fs.rmSync(vdir, { recursive: true, force: true });
  const tc = Date.now();
  const { page, ctx, errors } = await open({ width: 1280, height: 720 }, vdir);
  await page.evaluate(zone => {
    const brain = bot.create(BOT_PROFILES[0]), log = window.__foes = { blows: [], marks: [], starts: [], kills: [], locks: [], tabs: [], zone };
    const foes = () => Game.enemies.filter(e => e.alive() && e.zone === zone);
    Game.moveInput = () => { const p = Game.player; if (p.ctl !== brain.hands) p.ctl = brain.hands; return log.paused ? { x: 0, z: 0, has: false } : brain.think(CONFIG.step, p, foes(), [], projectiles.live(), null).mv; };
    Game.player.ctl = brain.hands;
    events.on('attackStart', d => { if (d.enemy.zone === zone) log.starts.push({ t: log.t, id: d.enemy.key || d.enemy.netId, seen: !!Game.inView(d.enemy), melee: !d.attack.projectile, boss: d.enemy.isBoss() }); });
    events.on('edgeMark', d => { if (d.enemy.zone === zone) log.marks.push({ t: log.t, id: d.enemy.key || d.enemy.netId }); });
    events.on('attackPhase', d => { if (d.actor && d.actor.zone === zone && d.phase === 'active' && d.attack && !d.attack.projectile) log.blows.push({ t: log.t, id: d.actor.key || d.actor.netId }); });
    events.on('enemyDeath', d => { const e = d.enemy; if (e && e.zone === zone) log.kills.push({ t: log.t }); });
    log.t = 0;   // the game's own seconds (Game.update below)
    const update = Game.update.bind(Game);
    Game.update = dt => { update(dt); log.t += dt; if (Game.lock !== log.lastLock) { log.lastLock = Game.lock; log.locks.push({ t: log.t, id: Game.lock ? (Game.lock.key || Game.lock.netId) : null, holder: !!(Game.lock && (Game.lock.turnNext || crowd.holding(Game.lock))), seen: !!(Game.lock && Game.inView(Game.lock)) }); } };
  }, ZONE);
  const t0 = (Date.now() - tc) / 1000;
  const START = await wayIn(page, ZONE);
  await put(page, START);
  // Tab, a press per foe standing (up to three; the bot holds still for them, so the presses are the player's alone).
  // At the way in all of them stand ahead: the bot holds still while the player presses Tab.
  await page.evaluate(() => { window.__foes.paused = true; });
  const N = await page.evaluate(zone => Math.min(3, Game.enemies.filter(e => e.alive() && e.zone === zone).length), ZONE);
  await page.waitForFunction(n => Game.lock && Game.lockable().length >= n, N, { timeout: 15000 });
  const tabs = [];
  for (let i = 0; i < N; i++) {
    const before = await page.evaluate(() => {
      const c = Game.lockable().map(q => ({ id: q.e.key || q.e.netId, a: Game.screenAngle(q.e) }));
      return { lock: Game.lock && (Game.lock.key || Game.lock.netId), c };
    });
    await page.keyboard.press('Tab'); await page.waitForTimeout(250);
    const after = await page.evaluate(() => Game.lock && (Game.lock.key || Game.lock.netId));
    tabs.push({ before, after });
  }
  const tabOk = tabs.every(({ before, after }) => {
    const cur = before.c.find(q => q.id === before.lock); if (!cur || before.c.length < 2) return true;
    const right = before.c.filter(q => q.a > cur.a).sort((a, b) => a.a - b.a)[0], left = before.c.slice().sort((a, b) => a.a - b.a)[0];
    return after === (right || left).id;
  });
  const visits = [tabs[0].before.lock, ...tabs.map(t => t.after)];
  const bounced = visits.some((v, i) => i >= 2 && v === visits[i - 2] && v !== visits[i - 1] && tabs[i - 1].before.c.length >= 3);
  step(tabOk && !bounced && new Set(visits).size >= N, `Tab: each press the next foe to the right on screen, wrapping, all ${N} visited (${visits.map(v => v && v.split('@')[1]).join(' > ')})`);
  await page.evaluate(() => { window.__foes.paused = false; });
  await page.screenshot({ path: path.join(out, 'several-foes.jpg'), type: 'jpeg', quality: 80 });
  // The fight, until it is won or SECONDS pass; a frame of the first edge mark on screen.
  const fightStart = Date.now();
  while (Date.now() - fightStart < SECONDS * 1000) {
    const s = await page.evaluate(zone => ({ left: Game.enemies.filter(e => e.alive() && e.zone === zone).length, edge: [...document.querySelectorAll('.edgeMark')].some(m => m.style.display === 'block') }), ZONE);
    if (!s.left) break;
    await page.waitForTimeout(100);
  }
  const fightEnd = (Date.now() - tc) / 1000;
  await page.waitForTimeout(1200);
  const log = await page.evaluate(() => window.__foes);
  // Blows: never two different foes' within the gap.
  const gap = await page.evaluate(() => crowd.rules().gap);
  let closest = Infinity;
  for (let i = 1; i < log.blows.length; i++) { const a = log.blows[i - 1], b = log.blows[i]; if (a.id !== b.id) closest = Math.min(closest, b.t - a.t); }
  step(log.blows.length >= 3 && closest >= gap - 1e-6, `${log.blows.length} blows; the closest two of different foes ${closest === Infinity ? '-' : closest.toFixed(2)} s apart (at least ${gap})`);
  const unseen = log.starts.filter(s => !s.seen);
  const marked = unseen.filter(s => log.marks.some(m => m.id === s.id && Math.abs(m.t - s.t) < 0.05));
  step(marked.length === unseen.length, `every blow started outside the view had its edge mark: ${marked.length}/${unseen.length}`);
  // After each kill, the lock within a second: on the turn holder, else a foe in view.
  const handoffs = log.kills.map(k => log.locks.find(l => l.t > k.t && l.t <= k.t + 1 && l.id));
  const left = log.kills.filter((k, i) => i < log.kills.length - 1);   // the last kill leaves nobody to lock
  const okHand = left.every((k, i) => handoffs[i] && (handoffs[i].holder || handoffs[i].seen));
  step(okHand, `after each kill the lock moved within a second to the turn holder or a foe in view (${left.length} kills before the last)`);
  console.log(`  fight: ${log.kills.length} kills, ${log.starts.length} attacks (${unseen.length} from outside the view), ${(fightEnd - t0).toFixed(0)} s`);
  step(!errors.length, `no page errors${errors.length ? ': ' + errors[0] : ''}`);
  const video = await page.video().path(); await ctx.close();
  const clip = path.join(out, 'several-foes-clip.mp4');
  // libx264, or OpenH264 where the ffmpeg has no x264 (Fedora's, on the test laptop)
  const cut = codec => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(Math.max(0, t0).toFixed(1)), '-i', video, '-t', String(Math.min(40, fightEnd - t0 + 1).toFixed(1)), '-an', ...codec, '-pix_fmt', 'yuv420p', '-movflags', '+faststart', clip]);
  try { cut(['-c:v', 'libx264', '-crf', '28', '-preset', 'slow']); } catch (e) { cut(['-c:v', 'libopenh264', '-b:v', '2M']); }
  fs.rmSync(vdir, { recursive: true, force: true });
  console.log(`  clip: ${clip}`);

  // ---- the edge mark, desktop and phone: a foe out of view starting a blow ----
  for (const [view, name] of [[{ width: 1280, height: 720 }, 'several-foes-edge'], [{ width: 844, height: 390 }, 'several-foes-phone']]) {
    const ph = await open(view);
    await put(ph.page, START);
    // Staged: one of the zone's foes behind the camera on the player's right (7 m back: a wide fight's camera sits further out), starting its blow there.
    await ph.page.evaluate(zone => {
      const p = Game.player, f = Game.enemies.find(e => e.alive() && e.zone === zone), s = Math.sin(p.yaw), c = Math.cos(p.yaw);
      f.x = f.px = p.x - s * 7 - c * 4; f.z = f.pz = p.z - c * 7 + s * 4; f.y = f.py = p.y;
      f.yaw = Math.atan2(p.x - f.x, p.z - f.z); f.wake(p); f.beginAttack(f.def.attacks[0]);
    }, ZONE);
    let seen = false;
    for (let i = 0; i < 20 && !seen; i++) {
      await ph.page.waitForTimeout(50);
      seen = await ph.page.evaluate(() => [...document.querySelectorAll('.edgeMark')].some(m => m.style.display === 'block'));
    }
    await ph.page.screenshot({ path: path.join(out, name + '.jpg'), type: 'jpeg', quality: 80 });
    step(seen, `${view.width}x${view.height}: a blow from out of view shows its edge mark (${name}.jpg)`);
    await ph.ctx.close();
  }
  await browser.close(); app.server.close();
  console.log(failed.length ? `FAILED: ${failed.join('; ')}` : 'several-foes: ok');
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
