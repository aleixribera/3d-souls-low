'use strict';
// Mosshorn's chase filmed (pass 389, js/story-chase.js): one leg, the caps charge after the cap bridges' fight, played
// three times in the real page (#dev, Normal) on the test clock, then the boss's opening shot up its antlers:
//   take 0, fight (pass 394): you walk up to it and swing: the blows spark off it with a clang ("It can't be hurt
//                 here."); you dash out of its first charge, swing again as it turns, and the second knocks you down;
//   take 1, run:  the Hunger shows on the far cap shelf, comes up the stair and hunts you; you run back up the shelf
//                 toward Hat Hill until it gives up (it saw you run);
//   take 2, hide: the same leg; you get into the glow-capped nook against the wall; it sniffs there and goes (it saw
//                 you hide);
//   the nave:     the chase over (run and hide seen), you walk in at the temple door: the scene goes up its antlers, two
//                 glow-caps lit, its line saying what it learned.
// (pass 394) Every take is the game's own camera, as a player sees it (pass 389 hung a film camera over the hole). Each
// step of the clock is drawn and every 4th is a frame (15 fps). The lime prints of each escape stay on the floor.
// Writes chase-run.mp4, chase-hide.mp4, chase.mp4 (both and the nave), frames and chase-clip.txt into
// docs/islands/mosshorn/chase/. Exit 1 on a failed step or a page error.
// Usage: remote-test --pull docs/islands/mosshorn/chase node tools/mosshorn-chase-clip.cjs   (or under tools/browser-lock.cjs here)
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const out = process.env.OUT ? path.resolve(process.env.OUT) : path.join(__dirname, '..', 'docs', 'islands', 'mosshorn', 'chase');
const W = 960, H = 540, EVERY = 4;

(async () => {
  fs.mkdirSync(out, { recursive: true });
  for (const f of fs.readdirSync(out)) if (/^f-.*\.jpg$/.test(f)) fs.unlinkSync(path.join(out, f));
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const failed = [], log = [];
  const say = s => { log.push(s); console.log('  ' + s); };
  const check = (cond, what) => { if (!cond) failed.push(what); say(`${cond ? 'ok' : 'FAIL'}: ${what}`); };
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message.slice(0, 300)));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|favicon/.test(m.text())) errors.push('console: ' + m.text().slice(0, 200)); });
  await page.addInitScript(() => {
    localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ v: 3, graphics: 'normal', volume: 0, lessons: false, fpsCounter: false }));
    localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
    localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
    localStorage.removeItem('combatArena.storyRun');
  });
  let n = 0;
  const ORDER = { fight: 0, run: 1, hide: 2, nave: 3 };
  const frame = async (take) => { await page.screenshot({ path: path.join(out, `f-${ORDER[take]}${take}-${String(n++).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 80 }); };
  try {
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady && window.__arena.tests, null, { timeout: 120000 });
    await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); storyRun.begin('mosshorn'); });
    await page.waitForFunction(() => Game.level && Game.level.id === 'mosshorn' && Game.player && Game.loading <= 0 && !Game.pendingLoad, null, { timeout: 90000 });
    await page.addStyleTag({ content: '#lesson,#help,#controlsTips,#loading{display:none!important}' });
    // The page's helpers: a take's set-up, its input each frame, and the film camera.
    await page.evaluate(() => {
      const { sim } = __arena.tests; sim.begin(); Game.loading = 0; $('loading').classList.remove('show'); $('fade').classList.remove('show');
      storyCutscene.stop();
      const P = MOSSHORN_PLAN.P, L = Game.level, zone = id => Game.zones.find(z => z.id === id);
      window.__chase = {
        setup() {
          const z = zone('mh-caps-a');
          for (const q of Game.zones) if (['mh-rim', 'mh-hat-hill', 'mh-caps-a', 'mh-caps-b'].includes(q.id)) for (const e of q.actors) if (e.alive()) { e.hp = 0; e.die(); }   // a film of the chase, not the fights
          storyChase.begin(L, { done: ['glimpse'], habits: [] }, false);
          const [x, zz] = P(46, 62); sim.place(x, zz, 39);
          const p = Game.player; p.maxHp = p.hp = 1e6; p.yaw = p.pyaw = Math.atan2(...P(96, 64).map((v, i) => v - [x, zz][i]));
          Game.cam.yaw = p.yaw; Game.updateCamera(0, true);
          sim.step(30);   // the fight's gate lifts: won
          return { won: z.gate.open, leg: storyChase.leg && storyChase.leg.id };
        },
        // One frame of a take: the player's input, EVERY steps, each drawn, the game's camera.
        tick(take, every) {
          const p = Game.player, c = storyChase.leg;
          if (take === 'fight' && c && c.state !== 'show') {   // up to it and swing; out of its first charge; the second meets you
            const d = Math.hypot(c.x - p.x, c.z - p.z);
            if (c.state === 'rush' && d < 4.5 && !window.__dodged && c.charges > 1) { window.__dodged = true; const a = Math.atan2(p.x - c.x, p.z - c.z);
              sim.move(-Math.cos(a), Math.sin(a)); sim.press('roll'); }
            else if (d > 2.4) sim.move(c.x - p.x, c.z - p.z); else sim.move(null);
            if (d < 3.6 && c.state !== 'rush') { p.yaw = Math.atan2(c.x - p.x, c.z - p.z); sim.press('light'); }
          } else if (take === 'fight') sim.move(null);
          if (take === 'run' && c && (c.state === 'hunt' || c.state === 'aim' || c.state === 'rush' || c.state === 'turn') && Math.hypot(c.x - p.x, c.z - p.z) < 26) window.__fled = true;
          if (take === 'run' && window.__fled) { const th = Math.atan2(p.x, p.z), tx = Math.cos(th) * -1, tz = Math.sin(th);
            const r = Math.hypot(p.x, p.z), inn = (63 - r) * 0.08; sim.move(tx + p.x / r * inn, tz + p.z / r * inn); }
          if (take === 'hide') {
            const h = L.story.chase.legs.find(l => l.id === 'caps-charge').hide[1], d = Math.hypot(h.at[0] - p.x, h.at[2] - p.z);
            if (c && c.state !== 'show' && d > 1.2) sim.move(h.at[0] - p.x, h.at[2] - p.z); else sim.move(null);
          }
          for (let i = 0; i < every; i++) { sim.step(1); if (i < every - 1) Game.render(1, CONFIG.step); }
          Game.render(1, CONFIG.step);
          return c ? c.state : null;
        },
      };
    });
    let glanced = 0, caught = 0, toasts = new Set();
    await page.evaluate(() => { window.__seen = { glance: 0, caught: 0 }; events.on('chaseGlance', () => window.__seen.glance++); events.on('chaseCaught', () => window.__seen.caught++); });
    for (const take of ['fight', 'run', 'hide']) {
      const s = await page.evaluate(() => { window.__fled = false; window.__dodged = false; window.__seen.glance = window.__seen.caught = 0; return window.__chase.setup(); });
      check(s.won && s.leg === 'caps-charge', `${take}: the cap bridges won, the caps leg starts (${s.leg})`);
      const seen = new Set();
      let after = 0;
      for (let i = 0; i < 15 * 40 && after < 18; i++) {
        const st = await page.evaluate(([t, e]) => window.__chase.tick(t, e), [take, EVERY]);
        if (st) seen.add(st); else after++;
        for (const t of await page.evaluate(() => [...document.querySelectorAll('#toasts .toast')].map(e => e.textContent))) toasts.add(t);
        await frame(take);
      }
      const r = await page.evaluate(() => ({ habits: storyChase.habits, done: storyChase.done, hp: Game.player.hp, max: Game.player.maxHp, ...window.__seen,
        prints: storyChase.prints }));
      say(`${take}: states ${[...seen].join(' > ')}; habits ${r.habits.join(', ') || 'none'}; glanced ${r.glance}; caught ${r.caught}; prints on the floor ${r.prints}`);
      check(r.done.includes('caps-charge'), `${take}: the leg ends`);
      if (take === 'fight') {
        check(r.glance > 0, `fight: blows glance off it (${r.glance})`);
        check(r.caught === 1, 'fight: in the end it knocks you down');
        await page.evaluate(() => { Game.player.hp = Game.player.maxHp; });
        continue;
      }
      check(r.prints >= 1, `${take}: the escape's print stays on the floor (${r.prints})`);
      check(r.habits.length === 1 && r.habits[0] === take, `${take}: it saw you ${take} (${r.habits})`);
      check(r.hp === r.max, `${take}: no blow taken`);
      await page.evaluate(() => __arena.tests.sim.move(null));
    }
    // ---- the nave: walk in at the door, the antlers scene ----
    const nave = await page.evaluate(() => {
      const { sim } = __arena.tests, L = Game.level;
      storyChase.begin(L, { done: L.story.chase.legs.map(l => l.id), habits: ['run', 'hide'] }, false);
      for (const z of Game.zones) if (z.id !== 'mh-hunger') for (const e of z.actors) if (e.alive()) { e.hp = 0; e.die(); }
      sim.step(20);
      sim.place(30, 0, 2); const p = Game.player; p.yaw = p.pyaw = -Math.PI / 2; Game.cam.yaw = p.yaw; Game.updateCamera(0, true);
      sim.step(2);
      const boss = Game.enemies.find(e => e.isBoss());
      return { learned: boss ? [...boss.learned] : null };
    });
    check(nave.learned && nave.learned.length === 0, `the Hunger waits, its caps dark until its scene (${nave.learned})`);
    let line = '', scene = false, tailN = 0;
    for (let i = 0; i < 15 * 9; i++) {
      const st = await page.evaluate((e) => { const { sim } = __arena.tests, p = Game.player;
        if (!storyCutscene.active && p.x > 18) sim.move(-1, 0); else sim.move(null);
        for (let k = 0; k < e; k++) { sim.step(1); Game.render(1, CONFIG.step); }
        return { on: storyCutscene.active && storyCutscene.id, line: $('storyCut') ? $('storyCut').querySelector('.line').textContent : '' }; }, EVERY);
      if (st.on === 'mh-antlers') scene = true;
      if (st.line) line = st.line;
      await frame('nave');
      if (scene && !st.on && ++tailN > 6) break;
    }
    say(`notices: ${[...toasts].join(' | ')}`);
    const told = await page.evaluate(() => Game.level.story.chase.told);
    check(toasts.has(told.warn) && toasts.has(told.glance), 'the notices showed: what to do, and that it cannot be hurt here');
    check(scene, 'walking in at the temple door plays the antlers scene');
    check(line === 'It remembers how you got away: you ran and you hid.', `its line: "${line}"`);
    const fed = await page.evaluate(() => { const b = Game.enemies.find(e => e.isBoss()); return b ? [...b.learned].sort().join() : null; });
    check(fed === 'charge,leap', `its caps lit in the scene: it starts knowing ${fed} (ran: Thicket Charge, hid: Canopy Drop)`);
  } catch (e) {
    failed.push(String(e && e.stack || e).slice(0, 400)); console.error(e);
  } finally {
    await ctx.close(); await browser.close(); app.server.close();
  }
  if (errors.length) { say('page errors:\n    ' + errors.join('\n    ')); failed.push('page errors'); }
  // The clips: each take, then all three in one.
  // (the laptop's ffmpeg has no libx264: the first encoder it has)
  const enc = (glob, file) => { for (const c of ['libx264', 'libopenh264', 'mpeg4']) try {
    return execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '15', '-pattern_type', 'glob', '-i', path.join(out, glob),
      '-c:v', c, ...(c === 'mpeg4' ? ['-q:v', '4'] : c === 'libx264' ? ['-crf', '24'] : ['-b:v', '2M']), '-pix_fmt', 'yuv420p', path.join(out, file)], { stdio: 'pipe' });
  } catch (e) { if (c === 'mpeg4') throw e; } };
  try { enc('f-1run-*.jpg', 'chase-run.mp4'); enc('f-2hide-*.jpg', 'chase-hide.mp4'); enc('f-*.jpg', 'chase.mp4'); say('clips: chase-run.mp4, chase-hide.mp4, chase.mp4'); }
  catch (e) { failed.push('ffmpeg: ' + String(e.message).slice(0, 200)); }
  fs.writeFileSync(path.join(out, 'chase-clip.txt'), log.join('\n') + '\n' + (failed.length ? `FAILED: ${failed.join('; ')}\n` : 'all ok\n'));
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
