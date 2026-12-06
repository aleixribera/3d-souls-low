'use strict';
// Healing with no magic, seen (pass 409; CONFIG.rally, Player.rallyStep / rallyLanded, js/finisher.js heal, js/world.js
// levelLanterns, js/lantern-view.js; docs/combat-freeflow.md "Healing, no magic"). On Corvel (Practice's draft, the
// game stepped by hand at 60 Hz, the real HUD drawn), three beats in one clip:
//   rally     a crewman's blows take health: the loss stays on the bar in grey; three light blows landed win it back
//   takedown  hurt, a Finishing Blow on the crewman heals a chunk of the bar
//   lantern   the town square's lantern, lit as you walk up to it (pass 458: no key): its short scene, the lesson card, the bar full
// Logs the health at each beat; frames at 30 fps into docs/scorecard/now/heal-409.mp4 and stills (heal-rally-hit.jpg,
// heal-rally-won.jpg, heal-takedown.jpg, heal-lantern-scene.jpg, heal-lantern-lit.jpg, heal-phone.jpg at 844x390). Exit 1 if a beat does not heal.
//   node tools/browser-lock.cjs run <pass> -- node tools/heal-clip.cjs [--no-clip]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const clip = !process.argv.includes('--no-clip');
const root = path.join(__dirname, '..'), out = path.join(root, 'docs', 'scorecard', 'now');

(async () => {
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|favicon/.test(m.text())) errors.push('console: ' + m.text().slice(0, 200)); });
  await page.addInitScript(() => {
    localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: true, fpsCounter: false }));
    localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
    localStorage.setItem('combatArena.sparring', JSON.stringify({ seen: true, done: true }));
  });
  await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
  await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); });
  await page.addStyleTag({ content: '.world-hint,#controlsTips,#fpsCounter{display:none!important}' });
  await page.evaluate(() => storyRun.draft('corvel'));
  await page.waitForFunction(() => Game.level && Game.level.id === 'corvel' && Game.loading <= 0, null, { timeout: 90000 });
  await page.waitForTimeout(2500);
  const frames = fs.mkdtempSync(path.join(root, '.scratch', 'healclip-')); let nf = 0;
  const grab = async () => { if (!clip) return; await page.evaluate(() => Game.render(1, CONFIG.step)); await page.screenshot({ path: path.join(frames, `f${String(nf++).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 85 }); };
  const still = async name => { if (clip) await page.screenshot({ path: path.join(out, `heal-${name}.jpg`), type: 'jpeg', quality: 84 }); };
  // n steps of the game, a frame every 2nd; `each(i)` runs before each step (keys down and up)
  const play = async (n, each = '') => { for (let s = 0; s < n; s += 2) { await page.evaluate(([s, each]) => {
    const W = window.__hc, f = each ? new Function('W', 'i', each) : null;
    for (let i = s; i < s + 2; i++) { input.tick(CONFIG.step); if (f) f(W, i); Game.update(CONFIG.step); W.hold(); }
  }, [s, each]); await grab(); } };
  const state = () => page.evaluate(() => { const p = Game.player; return { hp: +p.hp.toFixed(1), rally: +p.rally.toFixed(1), max: p.maxHp, cut: storyCutscene.active ? storyCutscene.id : null, lesson: document.getElementById('lesson').classList.contains('show') ? document.getElementById('lessonTitle').textContent : null }; });

  // Setup: the fights before the town square won, the square's crew down but one, held in place by the script.
  await page.evaluate(() => {
    if (storyCutscene.active) storyCutscene.stop();
    Game.manualClock = true;
    const L = Game.level, order = L.gated.map(g => g.id);
    for (const id of order.slice(0, order.indexOf('cv-square'))) { const z = Game.zones.find(q => q.id === id); for (const a of z.actors) if (a.alive()) { a.hp = 0; a.die(); } }
    for (let i = 0; i < 90; i++) { Game.update(CONFIG.step); if (storyCutscene.active) storyCutscene.stop(); }
    const z = Game.zones.find(q => q.id === 'cv-square'), e = z.actors.find(a => a.alive() && !a.isBoss());
    for (const a of z.actors) if (a !== e && a.alive()) { a.hp = 0; a.die(); }
    const p = Game.player, yaw = 0.6, px = e.home.x + Math.sin(yaw) * 1.8, pz = e.home.z + Math.cos(yaw) * 1.8;
    e.x = e.px = e.home.x; e.z = e.pz = e.home.z; e.hp = e.maxHp = 5000; e.wake(p);
    p.x = p.px = px; p.z = p.pz = pz; p.y = p.py = world.floorY(px, pz, e.home.y + 1); p.vx = p.vz = 0;
    p.yaw = p.pyaw = Math.atan2(e.x - px, e.z - pz); p.hp = p.maxHp; p.rally = 0; p.rallyHp = p.hp;
    Game.setLock(e); Game.cam.yaw = p.yaw + 0.5; Game.updateCamera(0, true);
    window.__hc = { e, hold() { e.cooldown = Math.max(e.cooldown, 5); if (storyCutscene.active && storyCutscene.id !== 'cv-lantern') storyCutscene.stop(); } };
  });
  const log = [];
  await play(40);
  // 1. Rally: two blows taken, then three light blows landed.
  await page.evaluate(() => { const { e } = window.__hc, p = Game.player; for (const k of [0, 0]) p.takeHit(makeStrike(e.def.attacks[k]), e); });
  await play(24); const hit = await state(); log.push(`rally: hit to ${hit.hp}/${hit.max}, grey ${hit.rally}`); await still('rally-hit');
  await play(30);
  for (let k = 0; k < 3; k++) await play(34, `const p = Game.player, L = ACTIONS.light[0]; p.yaw = Math.atan2(W.e.x - p.x, W.e.z - p.z); if (i === 0) input.down(L); else input.up(L);`);
  const won = await state(); log.push(`rally: three blows won back ${(won.hp - hit.hp).toFixed(1)} (to ${won.hp}, grey left ${won.rally})`); await still('rally-won');
  await play(60);
  // 2. A Finishing Blow, hurt: a chunk back.
  const before = await page.evaluate(() => { const p = Game.player, { e } = window.__hc; p.hp = p.maxHp * 0.35; p.rally = 0; p.rallyHp = p.hp; e.hp = e.maxHp = 60; return +p.hp.toFixed(1); });
  await play(30);
  await page.evaluate(() => { const { e } = window.__hc; finisher.start(Game.player, e); });
  await play(150);
  const after = await state(); log.push(`takedown: ${before} to ${after.hp} (+${(after.hp - before).toFixed(1)}, ${(100 * (after.hp - before) / after.max).toFixed(0)}% of the bar)`); await still('takedown');
  await play(60);
  // 3. The town square's lantern: walked up to, lit on its own (pass 458); its scene; the bar full.
  const L0 = await page.evaluate(() => {
    const b = world.bonfires.find(q => q.lantern && q.id === 'cv-square'), p = Game.player, back = 6, sx = b.spawn.x - Math.sin(b.spawn.yaw) * back, sz = b.spawn.z - Math.cos(b.spawn.yaw) * back;
    for (const z of Game.zones) if (z.id === 'cv-square') for (const a of z.actors) if (a.alive()) { a.hp = 0; a.die(); }
    Game.setLock(null); p.hp = p.maxHp * 0.3; p.rally = 0; p.rallyHp = p.hp;
    p.x = p.px = sx; p.z = p.pz = sz; p.y = p.py = world.floorY(sx, sz, b.y + 1); p.yaw = p.pyaw = b.spawn.yaw; Game.cam.yaw = b.spawn.yaw; Game.updateCamera(0, true);
    window.__hc.b = b; window.__hc.walk = { x: Math.sin(b.spawn.yaw), z: Math.cos(b.spawn.yaw) };
    Game.moveInput = () => (window.__hc.walk ? { ...window.__hc.walk, has: true } : { x: 0, z: 0, has: false });
    return { lit: b.lit, hp: +p.hp.toFixed(1) };
  });
  await play(240, `const p = Game.player; if (W.walk && Math.hypot(p.x - W.b.spawn.x, p.z - W.b.spawn.z) < 0.5) W.walk = null;`);
  const near = await state(); log.push(`lantern: walked up, unlit ${!L0.lit}, at ${L0.hp} health; the card: ${near.lesson}`);
  await page.evaluate(() => { input.down(ACTIONS.rest[0]); });
  await play(2); await page.evaluate(() => { input.up(ACTIONS.rest[0]); });
  let scene = null;
  for (let k = 0; k < 60; k++) {
    await play(10); const s = await state();
    if (s.cut && !scene) { scene = s.cut; await play(40); await still('lantern-scene'); }
    if (scene && !s.cut) break;
  }
  await play(90);
  const lit = await state(), litNow = await page.evaluate(() => window.__hc.b.lit);
  log.push(`lantern: lit ${litNow}, its scene ${scene}, health ${lit.hp}/${lit.max}`); await still('lantern-lit');
  // The HUD at phone width (a landscape phone): the bar, hurt, its grey part, beside the lit lantern.
  if (clip) {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.evaluate(() => { const p = Game.player; p.hp = p.maxHp * 0.6; p.rally = p.maxHp * 0.2; p.rallyHp = p.hp; window.dispatchEvent(new Event('resize')); });
    await page.waitForTimeout(400); await page.evaluate(() => { Game.render(1, CONFIG.step); Game.render(1, CONFIG.step); });
    await still('phone');
  }
  await page.evaluate(() => { Game.manualClock = false; });
  console.log(log.join('\n'));
  if (clip) {
    const mp4 = path.join(out, 'heal-409.mp4');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(frames, 'f%05d.jpg'), '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '28', '-preset', 'slow', '-movflags', '+faststart', mp4]);
    console.log(`clip ${path.relative(root, mp4)}: ${nf} frames (${(nf / 30).toFixed(1)} s)`);
  }
  fs.rmSync(frames, { recursive: true, force: true });
  await browser.close(); app.server.close();
  const fails = [];
  if (!(hit.rally > 1)) fails.push('no grey after the blows');
  if (!(won.hp > hit.hp + 1)) fails.push('the blows won nothing back');
  if (!(after.hp > before + 1)) fails.push('the Finishing Blow healed nothing');
  if (!litNow || lit.hp < lit.max - 1e-6) fails.push('the lantern did not light or fill the bar');
  if (scene !== 'cv-lantern') fails.push(`the lantern's scene did not play (${scene})`);
  if (errors.length) fails.push('page errors: ' + errors.join(' | '));
  console.log(fails.length ? `FAIL: ${fails.join('; ')}` : 'ok: rally, the Finishing Blow and the lantern each heal');
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
