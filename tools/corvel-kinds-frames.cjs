'use strict';
// Corvel's freeflow foes at the game camera (pass 413; js/data/corvel-kinds.js, docs/story/corvel-foes-freeflow.md), in
// Corvel's market, Normal, 1280x720:
//   lineup     the Dock Thug and the Anchor Hauler beside Corvel's best foes (Harpooner, Powder Monkey, Odo), the
//              player 11 m back: docs/scorecard/now/corvel-kinds-lineup.jpg
//   crowd      the Hauler among six Dock Thugs round the player: corvel-kinds-crowd.jpg
//   board-<n>  the Hauler's storyboard: each move held at its tell or its opening, the player where freeflow puts him
//              (docs/story/corvel-foes-freeflow.md "The Anchor Hauler"); tools/corvel-kinds-board.py captions them.
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/corvel-kinds-frames.cjs [--phone]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const phone = process.argv.includes('--phone'), tag = phone ? '-phone' : '';
const out = path.join(__dirname, '..', 'docs', 'scorecard', 'now');
const board = path.join(__dirname, '..', 'docs', 'story', 'foes', 'hauler-board');

(async () => {
  fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(board, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ ...(process.platform === 'win32' ? { channel: 'msedge' } : {}), headless: true });
  const errors = [];
  const ctx = await browser.newContext(phone ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }
    : { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(e.message.slice(0, 300)));
  page.on('console', m => { if (m.type() === 'error' || (m.type() === 'warning' && /"cv\w+" has \d+ triangles/.test(m.text()))) errors.push(m.text().slice(0, 300)); });
  let code = 0;
  try {
    await page.addInitScript(() => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false, fpsCounter: false }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
      localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
      localStorage.removeItem('combatArena.storyRun');
    });
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); storyRun.draft('corvel'); });
    await page.waitForFunction(() => Game.level && Game.level.id === 'corvel' && Game.player && Game.loading <= 0 && !Game.pendingLoad, null, { timeout: 90000 });
    await page.addStyleTag({ content: '#storyCut,#lesson,#help,#controlsTips,#fpsCounter{display:none!important}' });
    await page.evaluate(() => {
      storyCutscene.stop(); Game.worldWaiting = false; const p = Game.player; p.maxHp = p.hp = 1e7;
      for (const e of Game.enemies) { e.rig.root.visible = false; e.x += 900; e.px = e.x; e.step = function () {}; }
      // A cast in the market: each foe stood at [x, z] facing yaw, frozen (its step a no-op), its pose set by hand.
      // Freeflow's colours (docs/combat-freeflow.md "Signals": blue = counter, red = dodge): today's wind-up glows are the
      // other way round (js/rig.js, red parryable) until freeflow's signal pass flips them, so this page swaps them
      { const t = WARN_COLOR.getHex(); WARN_COLOR.copy(ROLL_ONLY_COLOR); ROLL_ONLY_COLOR.setHex(t); CONFIG.VISUALS.rollOnlyGlow.color = t; }   // its ground ring too (js/visuals.js 'perilous')
      window.__cast = [];
      window.__put = (id, x, z, yaw, variant) => { const y = world.floorY(x, z, 20); const e = new Enemy(ENEMY_BY_ID[id], { x, y, z, yaw, behavior: 'gated', notice: 0, variant });
        e.offstage = true; e.step = function () {}; Game.enemies.push(e); window.__cast.push(e); return e; };
      window.__clear = () => { for (const e of window.__cast) { e.rig.root.visible = false; e.x = e.px = e.x + 900; } window.__cast = []; };
      // an attack held at `at` of its first hit's wind-up (0..1), or `t` s into the attack's run (startup + active + ...)
      window.__hold = (e, id, at, t) => { const a = e.attackById(id); e.beginAttack(a); e.stateTime = t ?? a.hits[0].startup * at; };
      window.__stand = (x, z, yaw) => { storyCutscene.stop(); Game.worldWaiting = false;
        for (const e of Game.enemies) if (!window.__cast.includes(e) && e.x < 800) { e.rig.root.visible = false; e.x += 900; e.px = e.x; e.step = function () {}; }
        const p = Game.player; const y = world.floorY(x, z, 20); p.x = p.px = x; p.z = p.pz = z; p.y = p.py = y; p.yaw = p.pyaw = yaw; p.vx = p.vz = 0;
        Game.cam.yaw = yaw; Game.updateCamera(0, true); };
    });
    const shot = async (file, wait = 900) => { await page.waitForTimeout(wait); await page.screenshot({ path: file, type: 'jpeg', quality: 88 }); console.log(`  ${path.relative(process.cwd(), file)}`); };
    const MX = 60, MZ = 22;   // the market's middle (js/levels/corvel.js zone `market`)

    // ---- the line-up: new kinds beside Corvel's best foes, all facing the player 11 m back ---------------------------
    await page.evaluate(([MX, MZ]) => {
      const ids = ['harpooner', 'cvThug', 'cvHauler', 'powderMonkey', 'firstMate'];   // left to right on screen (+x is screen left, facing +z)
      ids.forEach((id, i) => window.__put(id, MX + 7.2 - i * 3.6, MZ, Math.PI));
      window.__stand(MX, MZ - 9, 0); Game.player.rig.root.visible = false;   // the player out of the picture: nothing stands before the row
    }, [MX, MZ]);
    await page.waitForTimeout(800);
    if (process.env.PROBE) console.log(JSON.stringify(await page.evaluate(() => ({ p: [Game.player.x, Game.player.y, Game.player.z], cam: Game.camera ? Game.camera.position.toArray() : null,
      cast: __cast.map(e => [e.def.id, +e.x.toFixed(1), +e.y.toFixed(1), +e.z.toFixed(1), e.rig && e.rig.root.visible, e.rig && e.rig.root.position.toArray().map(v => +v.toFixed(1))]),
      others: Game.enemies.filter(e => !__cast.includes(e)).slice(0, 4).map(e => [e.def.id, +e.x.toFixed(1), e.rig && e.rig.root.visible]) }))));
    await shot(path.join(out, `corvel-kinds-lineup${tag}.jpg`), 700);
    if (!phone) {
    await page.evaluate(() => { Game.player.rig.root.visible = true; });
    // ---- the crowd: the Hauler among six thugs round the player -------------------------------------------------------
    await page.evaluate(([MX, MZ]) => {
      window.__clear();
      const c = [MX, MZ - 2], ring = [[-3.2, 1.5], [3.0, 2.2], [-4.2, -1.4], [4.4, -0.8], [-1.2, 3.6], [1.6, -3.4]];
      ring.forEach(([dx, dz], i) => { const x = c[0] + dx, z = c[1] + dz; window.__put('cvThug', x, z, Math.atan2(c[0] - x, c[1] - z), [undefined, 'navy', 'faded'][i % 3]); });   // the thug's looks (MODEL_DEFS.cvThug.looks)
      const h = window.__put('cvHauler', c[0] + 0.8, c[1] + 4.6, Math.PI);
      window.__hold(window.__cast[0], 'thugSwing', 0.8); window.__hold(window.__cast[3], 'thugJab', 0.6); window.__hold(h, 'haulSweep', 0.7);
      window.__stand(c[0], c[1] - 1, 0);
    }, [MX, MZ]);
    await shot(path.join(out, 'corvel-kinds-crowd.jpg'), 1200);

    // ---- the Hauler's storyboard ---------------------------------------------------------------------------------
    const B = (n, setup) => page.evaluate(([MX, MZ, setup]) => { window.__clear(); new Function('MX', 'MZ', setup)(MX, MZ); }, [MX, MZ, setup]).then(() => shot(path.join(board, `board-${n}.jpg`), 1100));
    // 1: the crowd frame above (tools/corvel-kinds-board.py uses it)
    // 2: red, Anchor Sweep: the anchor coiled low behind him
    await B(2, `const h = __put('cvHauler', MX, MZ + 1.5, Math.PI); __hold(h, 'haulSweep', 0.75); __put('cvThug', MX - 3.5, MZ + 0.5, 1.2); __stand(MX, MZ - 3, 0);`);
    // 3: the sweep goes under the player's jump
    await B(3, `const h = __put('cvHauler', MX, MZ + 1.5, Math.PI); __hold(h, 'haulSweep', 0, h.attackById('haulSweep').hits[0].startup + 0.12); __put('cvThug', MX - 3.5, MZ + 0.5, 1.2); __stand(MX, MZ - 2.2, 0); Game.player.y += 0.9; Game.player.py = Game.player.y;`);
    // 4: red, Drop Anchor: hoisted overhead
    await B(4, `const h = __put('cvHauler', MX, MZ + 1.5, Math.PI); __hold(h, 'haulDrop', 0.8); __stand(MX + 0.4, MZ - 3.2, 0);`);
    // 5: the flukes in the planks, the player at his back striking
    await B(5, `const h = __put('cvHauler', MX, MZ + 1.5, Math.PI); const a = h.attackById('haulDrop'), x = a.hits[0]; __hold(h, 'haulDrop', 0, x.startup + x.active + x.follow + 0.6); __stand(MX + 0.6, MZ + 4.6, Math.PI); const p = Game.player; p.startAttack(PLAYER_DEF.moveset.attacks.light, { x: 0, z: 0, has: false }, false, Game.enemies); for (const o of [p]) o.stateTime = 0.12;`);
    // 6: blue, Shoulder Barge: head down behind his shoulder, a thug in his way
    await B(6, `const h = __put('cvHauler', MX, MZ + 5, Math.PI); __hold(h, 'haulBarge', 0.8); __put('cvThug', MX + 0.4, MZ + 2.2, Math.PI); __stand(MX, MZ - 2.5, 0);`);
    // 7: countered, he reels open
    await B(7, `const h = __put('cvHauler', MX, MZ + 1.6, Math.PI); h.getParried(); h.stateTime = 0.5; __stand(MX, MZ - 1.6, 0);`);
    }
  } catch (e) { console.error(e); code = 1; }
  if (errors.length) { console.log('page errors:\n  ' + errors.join('\n  ')); code = 1; }
  await browser.close(); app.server.close();
  process.exit(code);
})();
