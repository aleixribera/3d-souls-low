'use strict';
// One island's end door walked into the next (pass 407, PLAN S5), in the real page (headless Edge, Normal, 1280x720),
// on the test clock: the island begun as the Story begins it (not a draft), its boss down and its result closed, the
// player walks into the door's trigger by the stick; the next island must load in the Story, saved there, its opening
// scene playing. Frames <out>/door-<from>-end.jpg (at the door), door-<to>-opening.jpg, door-<to>-start.jpg; a log
// door-<from>.txt. Exit 1 on a failed step or a page error. The door's data is the same with #dev or without
// (tests/<island>-blockout.cjs checks it in an engine with no location at all); #dev here only lends the test clock.
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/island-door.cjs --from=mosshorn --door=mh-out [--out=<dir>]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const flag = n => (process.argv.find(a => a.startsWith(`--${n}=`)) || '').slice(n.length + 3);
const from = flag('from'), doorId = flag('door');
if (!from || !doorId) { console.error('usage: node tools/island-door.cjs --from=<level> --door=<door id> [--out=<dir>]'); process.exit(2); }
const out = path.resolve(flag('out') || path.join('docs', 'scorecard', 'now'));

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
  });
  const settle = async () => {
    for (let i = 0; i < 300 && await page.evaluate(() => Game.loading > 0 || Game.worldWaiting || !!Game.pendingLoad); i++) await page.waitForTimeout(100);
    await page.evaluate(() => { Game.worldWaiting = false; Game.loading = 0; $('loading').classList.remove('show'); $('fade').classList.remove('show'); });
  };
  const shot = async name => {
    await page.evaluate(() => { Game.render(1, CONFIG.step); }); await page.waitForTimeout(150);
    await page.evaluate(() => { Game.render(1, CONFIG.step); });
    await page.screenshot({ path: path.join(out, `${name}.jpg`), type: 'jpeg', quality: 82 });
  };
  try {
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady && window.__arena.tests, null, { timeout: 120000 });
    await page.evaluate(f => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); storyRun.begin(f); }, from);
    await page.waitForFunction(f => Game.level && Game.level.id === f && Game.player, from, { timeout: 90000 });
    await settle();
    await page.addStyleTag({ content: '#lesson,#help,#controlsTips{display:none!important}' });
    const door = await page.evaluate(id => {
      const { sim } = __arena.tests; sim.begin();
      storyCutscene.stop();
      for (const e of Game.enemies) if (e.alive()) { e.hp = 0; e.die(); }
      sim.step(30); storyCutscene.stop();
      if (storyResult.open) storyResult.close();
      storyRun.run.done = true; storyRun.run.resultSeen = true;
      const d = Game.level.story.doors.find(q => q.id === id);
      if (!d) return null;
      const [x0, x1, z0, z1] = d.trigger, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      // 5 m back from the door, on the side the player comes from (against the door's facing)
      const bx = cx - Math.sin(d.yaw || 0) * 5, bz = cz - Math.cos(d.yaw || 0) * 5;
      sim.place(bx, bz, 2); const p = Game.player; p.yaw = p.pyaw = Math.atan2(cx - bx, cz - bz); Game.cam.yaw = p.yaw; Game.updateCamera(0, true);
      sim.step(10);
      return { to: d.to, at: [cx, cz], back: [+bx.toFixed(1), +bz.toFixed(1)], result: storyResult.open };
    }, doorId);
    step(!!door, `${from} has the door ${doorId}${door ? ` to "${door.to}"` : ''}`);
    if (door) {
      await shot(`door-${from}-end`);
      const reached = await page.evaluate(([x, z, to]) => {
        const { sim } = __arena.tests; sim.walkTo(x, z, 0.5, 10);
        const ok = sim.until(() => Game.level.id === to, 30) >= 0 || Game.level.id === to;
        return { ok, scene: storyCutscene.active && storyCutscene.id, manual: !!Game.manualClock };
      }, [...door.at, door.to]);
      await page.waitForFunction(to => Game.level && Game.level.id === to && Game.player, door.to, { timeout: 90000 }).catch(() => {});
      await settle();
      const got = await page.evaluate(() => {
        let saved = null; try { saved = JSON.parse(localStorage.getItem(CONFIG.storyRun.saveKey) || 'null'); } catch (e) { /* none */ }
        return { level: Game.level.id, story: storyRun.active(), draft: !!(storyRun.run && storyRun.run.draft), scene: storyCutscene.active && storyCutscene.id,
          played: [...storyRun.run.played],
          saved: saved && (saved.level || saved.levelId || (saved.run && saved.run.level)) };
      });
      say(`at the load: scene ${reached.scene}, test clock ${reached.manual}; scenes played ${got.played.join(' ')}`);
      step(reached.ok && got.level === door.to && got.story, `walking into the door loads ${door.to} in the Story (level ${got.level}, story ${got.story})`);
      step(got.saved === door.to, `a real run, not a draft: the Story's save is at ${got.saved}`);
      say(`save: ${JSON.stringify(got.saved)}; opening scene: ${got.scene}`);
      const opening = (await page.evaluate(() => (Game.level.story.cutscenes || []).find(c => c.at === 'start') || {})).id;
      step(!opening || reached.scene === opening || got.scene === opening || got.played.includes(opening), `the next island's opening scene plays (${opening}: at the load ${reached.scene}, now ${got.scene})`);
      if (got.scene) {
        await page.evaluate(() => { const { sim } = __arena.tests; for (let i = 0; i < 90; i++) { sim.step(1); if (i % 3 === 2) Game.render(1, 3 * CONFIG.step); } });
        await shot(`door-${door.to}-opening`);
        await page.evaluate(() => __arena.tests.sim.until(() => !storyCutscene.active, 15));
      }
      await page.evaluate(() => { const { sim } = __arena.tests; for (let i = 0; i < 60; i++) { sim.step(1); if (i % 3 === 2) Game.render(1, 3 * CONFIG.step); } });
      await shot(`door-${door.to}-start`);
    }
  } catch (e) {
    failed.push(String(e && e.stack || e).slice(0, 400)); console.error(e);
  } finally {
    await ctx.close(); await browser.close(); app.server.close();
  }
  step(errors.length === 0, `console clean (${errors.length}${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''})`);
  fs.writeFileSync(path.join(out, `door-${from}.txt`), log.join('\n') + '\n');
  console.log(failed.length ? `island-door: ${failed.length} failed` : 'island-door: all ok');
  process.exit(failed.length ? 1 : 0);
})();
