'use strict';
// Captain Brann where the player meets him (pass 336): Corvel's story level, his own deck at sunset, headless Edge on
// Normal at 1280x720 (and a phone frame). Frames: his entrance scene's two shots (the cv-brann cutscene, as the game
// plays it when you step onto the gangway), then the game camera behind the player locked on him mid-fight: at rest,
// and late in four wind-ups. The clock stops for each frame, so a frame is the drawn game, nothing staged.
//   node tools/browser-lock.cjs run <pass> -- node tools/brann-deck-sheet.cjs <out dir> [sheet.jpg]
// The sheet (ffmpeg on PATH): the frames tiled 3 across, 640 px each.
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const out = path.resolve(process.argv[2] || '.scratch/brann-deck'), sheet = process.argv[3];
fs.mkdirSync(out, { recursive: true });
const WINDUPS = ['captainOverhead', 'captainCombo', 'captainBoard', 'captainHook'];
(async () => {
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const errors = [], shots = [];
  async function open(w, h) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message.slice(0, 300)));
    await page.addInitScript(() => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ v: 3, graphics: 'normal', volume: 0, lessons: false, fpsCounter: false }));
      localStorage.setItem('combat-arena-3d.controlsTips', '9');
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
      localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
      localStorage.removeItem('combatArena.storyRun');
      localStorage.setItem('combatArena.storyRun.seen', JSON.stringify(['cv-opening', 'cv-sail', 'cv-gemini', 'cv-captain', 'cv-ambush', 'cv-cutting']));
    });
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); storyRun.begin('corvel'); });
    await page.waitForFunction(() => Game.level && Game.level.id === 'corvel' && Game.player && Game.loading <= 0 && !Game.pendingLoad, null, { timeout: 90000 });
    await page.addStyleTag({ content: '#lesson,#fpsCounter,#controlsTips{display:none!important}' });
    await page.evaluate(() => { Game.worldWaiting = false; const p = Game.player; p.maxHp = p.hp = 1e7; });
    return { ctx, page };
  }
  const snap = async (page, name) => { const f = path.join(out, name + '.jpg'); await page.screenshot({ path: f, type: 'jpeg', quality: 88 }); shots.push(f); };
  // the player `d` m from Brann, `side` rad round from his front, the game camera behind the player, locked on him
  const face = (page, d, side) => page.evaluate(([d, side]) => {
    const e = Game.enemies.find(o => o.def.id === 'pillagerCaptain'), p = Game.player;
    for (const o of Game.enemies) { o.cooldownLeft = 99; o.cooldown = 99; }
    e.x = e.px = 87; e.z = e.pz = -55; e.y = e.py = world.floorY(87, -55, 6); e.yaw = e.pyaw = Math.atan2(97 - 87, -44 + 55);   // his post (js/levels/corvel.js BRANN), facing the gangway
    const yaw = (e.yaw ?? 0) + side; p.x = p.px = e.x + Math.sin(yaw) * d; p.z = p.pz = e.z + Math.cos(yaw) * d; p.y = p.py = e.y; p.vx = p.vz = 0;
    p.yaw = p.pyaw = Math.atan2(e.x - p.x, e.z - p.z); Game.cam.yaw = p.yaw; Game.setLock?.(e); Game.updateCamera(0, true);
  }, [d, side]);
  try {
    const { ctx, page } = await open(1280, 720);
    // his entrance: step onto the gangway, the game plays the scene; each shot frozen near its end
    await page.waitForFunction(() => storyCutscene.id === 'cv-opening', null, { timeout: 10000 }).catch(() => {});
    await page.evaluate(() => storyCutscene.stop()); await page.waitForTimeout(500);
    await page.evaluate(() => { const p = Game.player; p.x = p.px = 97; p.z = p.pz = -44; p.y = p.py = world.floorY(97, -44, 6); Game.timeScale = 1; });
    await page.waitForFunction(() => storyCutscene.id === 'cv-brann' && storyCutscene.shot === 0 && storyCutscene.shotTime > 1.7, null, { timeout: 20000, polling: 'raf' });
    await page.evaluate(() => { Game.timeScale = 0; }); await page.waitForTimeout(300); await snap(page, 'intro-1');
    await page.evaluate(() => { Game.timeScale = 1; });
    await page.waitForFunction(() => storyCutscene.id === 'cv-brann' && storyCutscene.shot === 1 && storyCutscene.shotTime > 1.6, null, { timeout: 20000, polling: 'raf' });
    await page.evaluate(() => { Game.timeScale = 0; }); await page.waitForTimeout(300); await snap(page, 'intro-2');
    await page.evaluate(() => { storyCutscene.stop(); Game.timeScale = 1; });
    await page.waitForTimeout(600);
    // mid-fight at the game camera
    await face(page, 6, 0.3); await page.waitForTimeout(1200);
    await page.evaluate(() => { Game.timeScale = 0; }); await face(page, 6, 0.3); await page.waitForTimeout(300); await snap(page, 'fight-rest');
    for (const id of WINDUPS) {
      await page.evaluate(() => { Game.timeScale = 1; }); await face(page, 5.5, 0.35);
      await page.evaluate(id => { const e = Game.enemies.find(o => o.def.id === 'pillagerCaptain'); e.attack = null; e.state = ES.CHASE; e.stateTime = 0; e.beginAttack(e.attackById(id)); }, id);
      const ok = await page.waitForFunction(() => { const e = Game.enemies.find(o => o.def.id === 'pillagerCaptain'), h = e.attack && e.attack.hits[e.hitIndex || 0];
        return e.state === ES.WINDUP && h && e.stateTime > h.startup * 0.8; }, null, { timeout: 8000, polling: 'raf' }).then(() => true, () => false);
      await page.evaluate(() => { Game.timeScale = 0; }); await page.waitForTimeout(250);
      if (ok) await snap(page, `windup-${id}`); else console.log('no wind-up', id);
      await page.evaluate(() => { const e = Game.enemies.find(o => o.def.id === 'pillagerCaptain'); Game.timeScale = 1; });
      await page.waitForTimeout(2800);
    }
    await ctx.close();
    const ph = await open(390, 844);
    await ph.page.evaluate(() => { storyCutscene.stop(); Game.timeScale = 1; });
    await face(ph.page, 6, 0.3); await ph.page.waitForTimeout(1200); await ph.page.evaluate(() => { Game.timeScale = 0; }); await ph.page.waitForTimeout(250);
    await ph.page.screenshot({ path: path.join(out, 'phone.jpg'), type: 'jpeg', quality: 88 });
    await ph.ctx.close();
  } finally { await browser.close(); app.server.close(); }
  if (errors.length) console.log('page errors:\n  ' + errors.join('\n  '));
  console.log(`${shots.length} frames in ${out}`);
  if (sheet) {
    const args = shots.flatMap(f => ['-i', f]), n = shots.length, cols = 3, rows = Math.ceil(n / cols);
    const scale = shots.map((_, i) => `[${i}:v]scale=640:360[s${i}]`).join(';');
    const layout = shots.map((_, i) => `${(i % cols) * 640}_${Math.floor(i / cols) * 360}`).join('|');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args, '-filter_complex', `${scale};${shots.map((_, i) => `[s${i}]`).join('')}xstack=inputs=${n}:layout=${layout}:fill=black[o]`, '-map', '[o]', '-q:v', '3', path.resolve(sheet)]);
    console.log('sheet', sheet, `${cols}x${rows}`);
  }
  if (errors.length) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
