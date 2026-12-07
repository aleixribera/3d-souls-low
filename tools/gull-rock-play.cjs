'use strict';
// Gull Rock, level 0 (the tutorial yard since pass 313, js/levels/gull-rock.js, its course js/course.js), in the real page,
// headless Edge on Normal:
//   desktop  (1280x720, keyboard): a new Story game, the opening, then the whole course played step by step by the
//            in-page driver (`__arena.tests.course`, tests/suite-gull-rock.js: each move done through the player's own
//            keys, every timing read from the data). Before each step the player stands idle a while: the step must stay.
//            Then the boat's scene, the helm, the chart, Set sail, and Corvel. Frames: the yard, and a card per step.
//   phone    (844x390, touch): the yard and two cards, their keys the touch buttons' own icons, those buttons ringed.
// Frames go to docs/scorecard/now/gull-rock-*.jpg. Exit 1 on a failed step or a page error.
//   swing    (1280x720): a dummy's blue swing and its red sweep, each wound up with its sign over its head and coming
//            down (gull-rock-swing-{blue,red}-*.jpg).
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/gull-rock-play.cjs [desktop] [phone] [swing]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const out = process.env.OUT ? path.resolve(process.env.OUT) : path.join(__dirname, '..', 'docs', 'scorecard', 'now');
const parts = process.argv.slice(2), want = p => !parts.length || parts.includes(p);

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const failed = [];
  const step = (cond, what) => { if (!cond) failed.push(what); console.log(`  ${cond ? 'ok' : 'FAIL'}: ${what}`); };
  async function open(view, phone) {
    const ctx = await browser.newContext({ viewport: view, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
    await page.addInitScript(() => {
      localStorage.clear();
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: true }));
      localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ seen: true, done: true }));
    });
    await page.goto(url);
    await page.waitForFunction(() => window.__arenaReady && window.__arena.tests && window.__arena.tests.course && typeof MODELLAB !== 'undefined', null, { timeout: 120000 });
    await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); });
    // The yard, the opening watched: the game on the test clock from here (each step's moves stepped by the driver).
    await page.evaluate(() => {
      const { sim } = __arena.tests; Game.manualClock = true; sim.begin();
      storyRun.newGame(); sim.until(() => !storyCutscene.active, 12); Game.worldWaiting = false; Game.loading = 0; $('loading').classList.remove('show'); sim.step(30);   // the veil lifts on the real clock
    });
    const shot = async name => { await page.evaluate(() => { Game.render(1, CONFIG.step); }); await page.waitForTimeout(750);   // the card's 0.6 s entrance over
      await page.screenshot({ path: path.join(out, `gull-rock-${name}.jpg`), type: 'jpeg', quality: 82 }); };
    return { page, ctx, errors, shot };
  }
  const card = page => page.evaluate(() => ({ title: $('lessonTitle').textContent, text: $('lessonText').textContent, show: $('lesson').classList.contains('show'),
    caps: [...document.querySelectorAll('#lessonKeys .lesson-cap')].map(c => c.textContent || (c.querySelector('svg') ? 'icon' : '')),
    ringed: [...document.querySelectorAll('#touchPad .touch-btn.teach')].map(b => b.dataset.touch) }));

  async function desktop() {
    console.log('Gull Rock, desktop (keyboard): the whole course');
    const { page, ctx, errors, shot } = await open({ width: 1280, height: 720 }, false);
    await shot('yard');
    const ids = await page.evaluate(() => course.live());
    step(ids.length >= 7, `the course: ${ids.join(', ')}`);
    for (const id of ids) {
      await shot(`card-${String(ids.indexOf(id) + 1).padStart(2, '0')}-${id}`);
      const c = await card(page);
      // Idle (no input) for 2.5 s: the step stays (a swinging dummy may hit, but nothing is done for the player).
      const idle = await page.evaluate(() => { const before = course.state.step; __arena.tests.sim.seconds(2.5); return before === course.state.step && !course.state.done; });
      const r = await page.evaluate(id => { if (course.state.step !== id) return { ok: false, now: course.state.step };
        const t0 = performance.now(), ok = __arena.tests.course.do(id), ms = performance.now() - t0;
        __arena.tests.sim.until(() => course.state.step !== id || course.state.over, 3); return { ok, ms, now: course.state.step, over: course.state.over }; }, id);
      step(c.show && idle && r.ok, `${id}: the card "${c.title}" (${c.caps.join(' ')}), idle stays, done by doing it (now ${r.over ? 'over' : r.now})`);
    }
    step(await page.evaluate(() => __arena.tests.sim.until(() => course.state.over, 2) >= 0), 'every step done: the course is over');
    const end = await page.evaluate(() => {
      // (pass 455) no scene of the boat: the camera turns to her helm, its glow on it
      const { sim } = __arena.tests, open = sim.until(() => storyRun.run.resultSeen, 6) >= 0, scene = storyCutscene.active;
      sim.step(60);
      return { open, scene, glow: storyGoal.shown };
    });
    step(end.open && !end.scene && end.glow, 'the helm opens, glowing, with no scene');
    await shot('boat');
    const sail = await page.evaluate(() => {
      // along the jetty, up the gangway, aft along the deck to her helm (the jetty's own layout, js/levels/gull-rock.js)
      const { sim } = __arena.tests, H = Game.level.story.helm, J = Game.level.rooms.find(r => r.id === 'jetty'), G = Game.level.rooms.find(r => r.id === 'gangway');
      const mid = r => [(r.rect[0] + r.rect[1]) / 2, (r.rect[2] + r.rect[3]) / 2], gw = mid(G), a = J.turn;
      const onJetty = [gw[0] + Math.sin(a) * 1.6, gw[1] - Math.cos(a) * 1.6];
      for (const [x, z] of [[J.rect[0] + 3, mid(J)[1] + 0.3], onJetty, gw, [gw[0] - Math.sin(a) * 2, gw[1] + Math.cos(a) * 2], H.at]) sim.walkTo(x, z, 0.4, 12);
      sim.step(4);
      const chart = storyChart.open && storyChart.text.includes('Corvel');
      storyChart.choose(0); document.querySelector('#storyChart .sail').click();
      const corvel = sim.until(() => Game.level.id === 'corvel', 15) >= 0;
      return { chart, corvel };
    });
    step(sail.chart && sail.corvel, `walked to the helm: the chart shows Corvel (${sail.chart}); Set sail: Corvel loads (${sail.corvel})`);
    step(!errors.length, `no page errors (${errors.join(' | ')})`);
    await ctx.close();
  }

  async function phone() {
    console.log('Gull Rock, phone (touch): the yard and two cards');
    const { page, ctx, errors, shot } = await open({ width: 844, height: 390 }, true);
    await shot('phone-yard');
    let c = await card(page);
    step(c.show && c.title === 'MOVE' && c.caps.join() === 'Left thumb,Drag right', `MOVE names the thumbs, no keys (${JSON.stringify(c)})`);
    await page.evaluate(() => { const { sim } = __arena.tests; course.jump(course.steps().indexOf('counter')); sim.step(2); const C = __arena.tests.course; C.approach(C.nearest(), 2.4); sim.seconds(0.6); });
    await shot('phone-card-counter'); c = await card(page);
    step(c.show && c.title === 'COUNTER' && c.caps.join() === 'icon' && c.ringed.join() === 'deflect', `COUNTER shows the counter button's icon and rings it (${JSON.stringify(c)})`);
    await page.evaluate(() => { const { sim } = __arena.tests; course.jump(course.steps().indexOf('mixed')); sim.step(2); sim.seconds(0.4); });
    await shot('phone-card-mixed'); c = await card(page);
    step(c.show && c.title === 'BLUE OR RED' && c.ringed.length === 3, `BLUE OR RED rings counter, dodge and jump (${JSON.stringify(c)})`);
    step(!errors.length, `no page errors (${errors.join(' | ')})`);
    await ctx.close();
  }

  // (pass 315; pass 422) a straw dummy's blue swing, then its red sweep: wound up with its sign over its head, then coming
  // down. A step to the side of the dummy, so the view from behind the player shows it beside him.
  async function swing() {
    console.log('Gull Rock, desktop: a dummy swinging blue, then red');
    const { page, ctx, errors, shot } = await open({ width: 1280, height: 720 }, false);
    const at = async (name, k) => {
      const ok = await page.evaluate(k => { const { sim } = __arena.tests, C = __arena.tests.course, e = C.nearest();
        const t = () => e.attack ? e.stateTime / e.attack.hits[e.hitIndex].startup : 0;
        return sim.until(() => k > 1 ? e.state === ES.ACTIVE && e.stateTime >= e.attack.hits[e.hitIndex].active * 0.6 : e.state === ES.WINDUP && t() >= k, 8) >= 0; }, k);
      await shot(name); return ok;
    };
    for (const [colour, id] of [['blue', 'counter'], ['red', 'jump']]) {
      await page.evaluate(id => { const { sim } = __arena.tests, C = __arena.tests.course; sim.until(() => C.nearest().state === ES.IDLE && Game.player.isFree(), 4);
        course.jump(course.steps().indexOf(id)); sim.step(2); const e = C.nearest(); C.approach(e, 2.2);
        const o = Game.enemies.filter(q => q.training && q !== e), cx = o.reduce((v, q) => v + q.x, 0) / o.length, cz = o.reduce((v, q) => v + q.z, 0) / o.length;
        const p = Game.player, a = Math.atan2(e.x - cx, e.z - cz) + Math.PI + 0.5; p.x = p.px = e.x - Math.sin(a) * 2.2; p.z = p.pz = e.z - Math.cos(a) * 2.2; p.yaw = Math.atan2(e.x - p.x, e.z - p.z) - 0.35;
        Game.cam.yaw = Math.atan2(e.x - p.x, e.z - p.z) - 0.2; Game.updateCamera(0, true); }, id);   // the view on him (a dummy swings only from in view)
      step(await at(`swing-${colour}-windup`, 0.7), `the nearest dummy winds up its ${colour} blow`);
      step(await page.evaluate(c => signalSigns.live().some(x => x.sign === c), colour), `its ${colour} sign over its head`);
      step(await at(`swing-${colour}-strike`, 2), 'and brings it down');
    }
    step(!errors.length, `no page errors (${errors.join(' | ')})`);
    await ctx.close();
  }

  try {
    if (want('desktop')) await desktop();
    if (want('phone')) await phone();
    if (want('swing')) await swing();
  } finally { await browser.close(); await app.close(); }
  console.log(failed.length ? `gull-rock-play: ${failed.length} failed` : 'gull-rock-play: ok');
  if (failed.length) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
