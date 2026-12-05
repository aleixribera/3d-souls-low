'use strict';
// Mosshorn's block-out walked (pass 369, docs/story/mosshorn-progress.md), in the real page (headless Edge, Normal,
// 1280x720, #dev), on the test clock:
//   1. Reached as the campaign reaches it: Corvel won, its helm, the chart's Mosshorn, Set sail, Mosshorn loads.
//   2. The whole road walked from the rim to the boss with no teleport: the stick held toward each next point of the
//      level's `walk` (the player's own movement, sim.walkTo); each fight framed at the game camera as it wakes, facing
//      its first foe (mosshorn-place-<spot>.jpg), then its foes struck down (a block-out walk, not a fight).
//   3. Each scene stand of MOSSHORN_PLAN.SHOTS (mosshorn-shot-<id>.jpg); then the Hunger falls and the result shows.
// Writes frames and mosshorn-walk.txt into docs/islands/mosshorn/blockout/. Exit 1 on a failed step or a page error.
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/mosshorn-walk.cjs [--no-frames]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const out = process.env.OUT ? path.resolve(process.env.OUT) : path.join(__dirname, '..', 'docs', 'islands', 'mosshorn', 'blockout');
const frames = !process.argv.includes('--no-frames');
const SECS = `(s => { const { sim } = __arena.tests; for (let i = 0, n = Math.round(s / CONFIG.step); i < n; i++) { sim.step(1); if (i % 3 === 2) Game.render(1, 3 * CONFIG.step); } })`;

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const failed = [], log = [];
  const say = s => { log.push(s); console.log('  ' + s); };
  const step = (cond, what) => { if (!cond) failed.push(what); say(`${cond ? 'ok' : 'FAIL'}: ${what}`); };
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message.slice(0, 300)));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|favicon/.test(m.text())) errors.push('console: ' + m.text().slice(0, 200)); });
  await page.addInitScript(() => {
    localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false, fpsCounter: false }));
    localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
    localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
    localStorage.removeItem('combatArena.storyRun');
  });
  const shot = async name => {
    if (!frames) return;
    await page.evaluate(() => { for (const id of ['fade', 'loading']) $(id).classList.remove('show'); Game.worldWaiting = false; Game.render(1, CONFIG.step); }); await page.waitForTimeout(150);
    await page.evaluate(() => { Game.render(1, CONFIG.step); });
    await page.screenshot({ path: path.join(out, `${name}.jpg`), type: 'jpeg', quality: 82 });
  };
  try {
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady && window.__arena.tests, null, { timeout: 120000 });
    await page.evaluate(`window.__secs = ${SECS}`);
    // ---- 1. Corvel's chart sails to Mosshorn ----
    await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); storyRun.begin('corvel'); });
    await page.waitForFunction(() => Game.level && Game.level.id === 'corvel' && Game.player && Game.loading <= 0 && !Game.pendingLoad, null, { timeout: 90000 });
    const chart = await page.evaluate(() => {
      const { sim } = __arena.tests; sim.begin(); Game.loading = 0; $('loading').classList.remove('show');
      storyCutscene.stop(); storyRun.run.resultSeen = true; storyRun.run.done = true;
      for (const e of Game.enemies) if (e.alive()) { e.hp = 0; e.die(); }
      const H = Game.level.story.helm; sim.place(H.at[0], H.at[1] - 3, 6); sim.walkTo(H.at[0], H.at[1], 0.4, 8); sim.step(6);
      const i = Game.level.story.doors.findIndex(d => d.island === 'Mosshorn');
      return { open: storyChart.open, i, to: Game.level.story.doors[i] && Game.level.story.doors[i].to };
    });
    step(chart.open && chart.to === 'mosshorn', `Corvel's helm opens the chart; its Mosshorn sails to "${chart.to}" in #dev`);
    await page.evaluate(i => { storyChart.choose(i); document.querySelector('#storyChart .sail').click(); }, chart.i);
    await page.evaluate(() => __arena.tests.sim.until(() => Game.level.id === 'mosshorn', 30));
    await page.waitForFunction(() => Game.level.id === 'mosshorn' && Game.player, null, { timeout: 60000 });
    for (let i = 0; i < 300 && await page.evaluate(() => Game.loading > 0 || Game.worldWaiting); i++) await page.waitForTimeout(100);
    await page.evaluate(() => { Game.worldWaiting = false; Game.loading = 0; $('loading').classList.remove('show'); $('fade').classList.remove('show'); });
    step(await page.evaluate(() => Game.level.id === 'mosshorn' && storyRun.active()), 'Set sail: Mosshorn loads in the Story');
    await page.addStyleTag({ content: '#storyCut,#lesson,#help,#controlsTips{display:none!important}' });
    // the opening scene, 1.6 s in: down the hole to the temple
    const opening = await page.evaluate(() => storyCutscene.active && storyCutscene.id);
    step(opening === 'mh-opening', `the opening scene plays (${opening})`);
    if (opening) { await page.evaluate(() => window.__secs(2.2)); await page.waitForTimeout(1500); await shot('mosshorn-opening'); await page.evaluate(() => __arena.tests.sim.until(() => !storyCutscene.active, 12)); }
    const levelInfo = await page.evaluate(() => ({ zones: Game.zones.length, foes: Game.level.gated.reduce((n, g) => n + g.enemies.length, 0),
      start: [Game.player.x, Game.player.y, Game.player.z].map(v => +v.toFixed(1)) }));
    say(`zones ${levelInfo.zones}, foes ${levelInfo.foes} (boss included), start at ${levelInfo.start.join(', ')}`);

    // ---- 2. The road, walked; each fight framed as it wakes ----
    // (Frames taken by teleporting ahead came out black below the wreck: the level shows what the walk has reached.)
    await page.evaluate(() => { const p = Game.player; p.maxHp = p.hp = 1e7; window.__walk = { woke: [], stuck: 0, rise: 0, lastY: p.y, rows: [] }; });
    const pts = await page.evaluate(() => Game.level.walk.map(q => [q[0], q[1]]));   // the level's own way down (MOSSHORN_PLAN.WALK)
    for (const [x, z] of pts) {
      const fresh = await page.evaluate(([x, z]) => {
        const { sim } = __arena.tests, p = Game.player, W = window.__walk, ok = sim.walkTo(x, z, 0.8, 14);
        if (!ok) W.stuck++;
        if (p.y > W.lastY + 0.6 && !(x < 34 && Math.abs(z) < 13)) W.rise++;   // the road only goes down, but for the temple's plinth (1.2 m up its steps)
        W.lastY = p.y;
        W.rows.push(`${ok ? 'at' : 'STUCK short of'} (${x.toFixed(1)}, ${z.toFixed(1)}): player (${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)})`);
        const woke = Game.zones.filter(zn => !W.woke.includes(zn.id) && zn.actors.some(e => e.alive() && !e.in('unaware') && !e.isBoss()));
        if (!woke.length) return null;
        const zn = woke[0], e = zn.actors.find(a => a.alive()), yaw = Math.atan2(e.x - p.x, e.z - p.z);
        W.woke.push(...woke.map(q => q.id));
        p.yaw = p.pyaw = yaw; Game.cam.yaw = yaw; Game.updateCamera(0, true); window.__secs(0.3); Game.updateCamera(0, true);
        return zn.id;
      }, [x, z]);
      if (fresh) {
        await shot(`mosshorn-place-${fresh.replace(/^mh-/, '')}`);
        await page.evaluate(() => { for (const zn of Game.zones) for (const e of zn.actors) if (e.alive() && !e.in('unaware') && !e.isBoss()) { e.hp = 0; e.die(); } __arena.tests.sim.step(2); });
      }
    }
    const walk = await page.evaluate(() => { const W = window.__walk, p = Game.player, boss = Game.enemies.find(e => e.isBoss());
      return { ...W, steps: W.rows.length, bossAwake: !!boss && boss.alive() && !boss.in('unaware'), end: [p.x, p.y, p.z].map(v => +v.toFixed(1)) }; });
    for (const r of walk.rows) log.push('    ' + r);
    step(walk.stuck === 0, `the road walked rim to nave by the stick, ${walk.steps} points, ${walk.stuck} stuck; ends at ${walk.end.join(', ')}`);
    step(walk.rise === 0, `every point lower or level with the last (${walk.rise} rises)`);
    step(walk.woke.length === 12, `every fight woke on the way (${walk.woke.length}): ${walk.woke.join(' ')}`);
    step(walk.bossAwake, 'the Antlered Hunger wakes in the nave');
    // (pass 389) the chase on the way down (js/story-chase.js): which legs ran, what it saw, its antlers scene in the nave
    const chase = await page.evaluate(() => ({ done: storyChase.done, habits: storyChase.habits, antlers: storyRun.run.played.has('mh-antlers'),
      learned: (Game.enemies.find(e => e.isBoss()) || { learned: [] }).learned.slice() }));
    say(`the chase: legs run ${chase.done.join(' ') || 'none'}; it saw ${chase.habits.join(', ') || 'nothing'}; the Hunger knows ${chase.learned.join(', ') || 'nothing'}`);
    step(chase.antlers && chase.done.length === 4, 'the chase ran its legs (or ended at the nave) and the antlers scene played');
    // ---- 3. The scene stands (MOSSHORN_PLAN.SHOTS), the whole hole walked by now ----
    if (frames) {
      const shots = await page.evaluate(() => MOSSHORN_PLAN.SHOTS.map(s => s.id));
      for (const id of shots) {
        await page.evaluate(id => { const s = MOSSHORN_PLAN.SHOTS.find(q => q.id === id);
          storyCutscene.play({ id: 'mh-stand-' + id, shots: [{ time: 5, from: s.from, to: s.from, look: s.look }] }, { glide: false }); window.__secs(0.4); }, id).catch(e => console.log('  shot ' + id + ': ' + e.message.slice(0, 120)));
        await shot(`mosshorn-shot-${id}`);
        await page.evaluate(() => storyCutscene.stop());
      }
    }
    await page.evaluate(() => window.__secs(1));
    await shot('mosshorn-walk-boss');
    const fin = await page.evaluate(() => {
      const { sim } = __arena.tests, b = Game.enemies.find(e => e.isBoss());
      b.hp = 0; b.die();
      const got = sim.until(() => storyResult.open || (storyCutscene.active && storyCutscene.id === 'mh-end'), 12) >= 0;
      const scene = storyCutscene.active && storyCutscene.id;
      sim.until(() => storyResult.open, 15);
      return { got, scene, result: storyResult.open };
    });
    step(fin.result, `the Hunger falls: its scene (${fin.scene}), then the result`);
    await shot('mosshorn-result');
  } catch (e) {
    failed.push(String(e && e.stack || e).slice(0, 400)); console.error(e);
  } finally {
    await ctx.close(); await browser.close(); app.server.close();
  }
  if (errors.length) { say('page errors:\n    ' + errors.join('\n    ')); failed.push('page errors'); }
  fs.writeFileSync(path.join(out, 'mosshorn-walk.txt'), log.join('\n') + '\n' + (failed.length ? `FAILED: ${failed.join('; ')}\n` : 'all ok\n'));
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
