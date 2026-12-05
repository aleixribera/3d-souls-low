'use strict';
// Mosshorn's chase legs played as a first-time player would (pass 394, js/story-chase.js): each leg that charges (the
// caps charge, the slide run off the wreck, the fen stalk) is set up as its fight is won, then played by a scripted
// player in the real page (#dev, the test clock, the real body: its run, its dash, the floors and rails) many times,
// each try with its own reaction time and nerve drawn from a seeded die:
//   run:   once it shows and the player has reacted, run the way down (or back up, whichever is away from it); when a
//          charge comes, dash sideways out of its line at a distance the try draws;
//   hide:  once it shows, make for the nearest glow-capped nook not behind it (along the way, then straight in), dash
//          out of a charge on the way, and wait there;
//   flee:  run as in run, never dashing (not held to the bar: it shows what the dash is worth);
//   late:  as run, but slow to react (1 to 1.6 s: looking about first; not held to the bar either);
//   careless: (pass 396) slow to react (1 to 1.6 s), never dashing, and slow: it stops to look back every second or so
//          (0.3 to 0.7 s a time, the run built again from a walk each time). The loop's call: caught about 1 in 3 over
//          a leg (CARELESS, below: exit 1 outside it), while run and hide get away every time;
//   fight: walk up to it and swing, dashing out of its first charge (of two or more) to swing as it turns (each blow should glance off;
//          in the end it should catch you).
// A try got away when the leg ended with the player never caught. Prints, per leg and way, how often, and writes
// chase-legs.txt into docs/islands/mosshorn/chase/. Exit 1 if a leg's run or hide gets away less than BAR of the time
// (an attentive first-timer gets away most of the time), a fight is not caught or no blow glanced, or the page errs.
// Usage: remote-test --pull docs/islands/mosshorn/chase node tools/mosshorn-chase-legs.cjs [tries per way, default 10]
//        (or under tools/browser-lock.cjs here). LEGS=caps-charge,fen-stalk for some legs only.
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const out = process.env.OUT ? path.resolve(process.env.OUT) : path.join(__dirname, '..', 'docs', 'islands', 'mosshorn', 'chase');
const TRIES = Number(process.argv[2]) || 10, BAR = 0.7, CARELESS = [0.15, 0.55];   // careless caught, a share of tries
const ONLY = process.env.LEGS ? process.env.LEGS.split(',') : null, WAYS = process.env.WAYS ? process.env.WAYS.split(',') : null;

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const failed = [], log = [];
  let glances = 0; const careless = [];
  const say = s => { log.push(s); console.log('  ' + s); };
  const ctx = await browser.newContext({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message.slice(0, 300)));
  await page.addInitScript(() => {
    localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ v: 3, graphics: 'low', volume: 0, lessons: false, fpsCounter: false }));
    localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
    localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
    localStorage.removeItem('combatArena.storyRun');
  });
  try {
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady && window.__arena.tests, null, { timeout: 120000 });
    await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); storyRun.begin('mosshorn'); });
    await page.waitForFunction(() => Game.level && Game.level.id === 'mosshorn' && Game.player && Game.loading <= 0 && !Game.pendingLoad, null, { timeout: 90000 });
    await page.evaluate(() => {
      const { sim } = __arena.tests; sim.begin(); Game.loading = 0; storyCutscene.stop();
      const L = Game.level, C = L.story.chase, P = MOSSHORN_PLAN.P, W = L.walk;
      const zone = id => Game.zones.find(z => z.id === id);
      // Where each leg's fight is won: the player stands there as the leg starts.
      const WON = { 'caps-charge': [...P(44, 61), 38], 'slide-run': [...P(135, 63), 30], 'fen-stalk': [...P(-78, 35), 0] };
      let caught = 0, glanced = 0;
      events.on('chaseCaught', () => caught++); events.on('chaseGlance', () => glanced++);
      const die = seed => { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x6d2b79f5 >>> 0) % 1e6) / 1e6; };
      // The way's point nearest the player on their floor (its index).
      const nearestWay = (x, z, y) => { let b = 0, bd = Infinity; W.forEach((w, i) => { const d = Math.hypot(w[0] - x, w[1] - z) + Math.abs(w[2] - y) * 3; if (d < bd) { bd = d; b = i; } }); return b; };
      window.__legs = {
        ids: C.legs.filter(l => l.charges > 0).map(l => l.id),
        // One try: the leg `id`, the way `how`, the die's `seed`. Returns what happened.
        trial(id, how, seed) {
          const slow = how === 'late' || how === 'careless', rnd = die(seed), react = (slow ? 1.0 : 0.3) + rnd() * (slow ? 0.6 : 0.3), rollAt = 3 + rnd() * 4, side = rnd() < 0.5 ? 1 : -1;
          const lookEvery = 0.8 + rnd() * 0.6, lookFor = 0.3 + rnd() * 0.4;   // careless: stops to look back
          for (const z of Game.zones) if (z.id !== C.boss) for (const e of z.actors) if (e.alive()) { e.hp = 0; e.die(); }
          const i = C.legs.findIndex(l => l.id === id), Lg = C.legs[i];
          storyChase.begin(L, { done: C.legs.slice(0, i).map(l => l.id), habits: [] }, false);
          const [x0, z0, y0] = WON[id]; sim.place(x0 + (rnd() - 0.5) * 3, z0 + (rnd() - 0.5) * 3, y0 + 1);
          const p = Game.player; p.hp = p.maxHp; input.clear(); sim.move(null);
          caught = 0; glanced = 0;
          let t = 0, seenAt = null, dir = 0, nook = null, rolled = null, swing = 0, boxes = 0, minC = 99;
          const T = 60 * 45;
          for (let k = 0; k < T; k++) {
            const c = storyChase.leg;
            if (k > 2 && !c) break;
            if (c && seenAt === null) seenAt = t;
            const ready = seenAt !== null && t - seenAt >= react;
            let mx = null, mz = null;
            if (c && ready) {
              const toC = Math.hypot(c.x - p.x, c.z - p.z);
              if (how === 'fight') {
                if (toC > 2.4) { mx = c.x - p.x; mz = c.z - p.z; }
                if (toC < 3.6 && c.state !== 'rush' && ++swing % 10 === 0) { p.yaw = Math.atan2(c.x - p.x, c.z - p.z); sim.press('light'); }
                // its first charge dashed through (to stand beside it and swing as it turns); the second meets you
                if (c.state === 'rush' && toC <= 4 && rolled === null && c.charges > 1) { rolled = c.charges; const a = Math.atan2(p.x - c.x, p.z - c.z);
                  mx = -Math.cos(a) * side; mz = Math.sin(a) * side; sim.move(mx, mz); sim.press('roll'); }
              } else {
                const j = nearestWay(p.x, p.z, p.y);
                if (how === 'run' || how === 'flee' || how === 'late' || how === 'careless') {
                  if (!dir) { const a = W[Math.min(W.length - 1, j + 4)], b = W[Math.max(0, j - 4)];
                    dir = Math.hypot(a[0] - c.x, a[1] - c.z) >= Math.hypot(b[0] - c.x, b[1] - c.z) ? 1 : -1; }
                  const w = W[Math.max(0, Math.min(W.length - 1, j + dir * 2))]; mx = w[0] - p.x; mz = w[1] - p.z;
                } else {   // hide
                  if (!nook) { const far = Lg.hide.filter(h => Math.abs(h.at[1] - p.y) < 8 && Math.hypot(h.at[0] - c.x, h.at[2] - c.z) > Math.hypot(h.at[0] - p.x, h.at[2] - p.z) * 0.8);
                    nook = (far.length ? far : Lg.hide).slice().sort((a, b) => Math.hypot(a.at[0] - p.x, a.at[2] - p.z) - Math.hypot(b.at[0] - p.x, b.at[2] - p.z))[0]; }
                  const d = Math.hypot(nook.at[0] - p.x, nook.at[2] - p.z);
                  if (d > nook.r * 0.5) {
                    const jn = nearestWay(nook.at[0], nook.at[2], nook.at[1]);
                    if (d < 9 || Math.abs(jn - j) <= 1) { mx = nook.at[0] - p.x; mz = nook.at[2] - p.z; }
                    else { const w = W[j + Math.sign(jn - j) * 2] || W[jn]; mx = w[0] - p.x; mz = w[1] - p.z; }
                  }
                }
                if (how === 'careless' && (t - seenAt - react) % (lookEvery + lookFor) > lookEvery) { mx = null; p.yaw = Math.atan2(c.x - p.x, c.z - p.z); }   // looking back at it
                // A charge coming: out of its line, sideways, at the distance this try's nerve says.
                if (how !== 'flee' && how !== 'careless' && c.state === 'rush' && toC <= rollAt && rolled !== c.charges) {
                  rolled = c.charges;
                  const ax = Math.sin(Math.atan2(p.x - c.x, p.z - c.z)), az = Math.cos(Math.atan2(p.x - c.x, p.z - c.z));
                  mx = -az * side; mz = ax * side; sim.move(mx, mz); sim.press('roll');
                }
              }
            }
            if (mx !== null) sim.move(mx, mz); else sim.move(null);
            if (p.hitbox) boxes++; if (c) minC = Math.min(minC, Math.hypot(c.x - p.x, c.z - p.z));
            sim.step(1); t += CONFIG.step;
          }
          sim.move(null);
          const done = storyChase.done.includes(id), leg = storyChase.leg;
          return { done, caught, glanced, habits: storyChase.habits, t: +t.toFixed(1), left: leg && leg.state, hp: Math.round(p.hp / p.maxHp * 100), y: +p.y.toFixed(1), react: +react.toFixed(2), rollAt: +rollAt.toFixed(1), boxes, minC: +minC.toFixed(1) };
        },
      };
    });
    const ids = (await page.evaluate(() => window.__legs.ids)).filter(id => !ONLY || ONLY.includes(id));
    say(`${TRIES} tries per way; got away = the leg over, never caught (bar ${BAR * 100}% for run and hide)`);
    for (const id of ids) {
      for (const how of ['run', 'hide', 'flee', 'late', 'careless', 'fight'].filter(w => !WAYS || WAYS.includes(w))) {
        const n = how === 'fight' ? 2 : TRIES, rs = [];
        for (let s = 1; s <= n; s++) rs.push(await page.evaluate(([a, b, c]) => window.__legs.trial(a, b, c), [id, how, s * 7919 + id.length * 131]));
        const away = rs.filter(r => r.done && r.caught === 0).length, rate = away / n;
        const caughtTries = rs.filter(r => r.caught > 0);
        say(`${id} ${how}: got away ${away}/${n}${how !== 'fight' ? ` (${Math.round(rate * 100)}%)` : ''}; caught in ${caughtTries.length}; habits ${[...new Set(rs.flatMap(r => r.habits))].join(',') || 'none'}; mean ${(rs.reduce((a, r) => a + r.t, 0) / n).toFixed(1)} s`
          + (how === 'fight' ? `; blows glanced ${rs.map(r => r.glanced).join(',')}` : ''));
        for (const r of rs) if (!(r.done && r.caught === 0) || process.env.VERBOSE) say(`    ${JSON.stringify(r)}`);
        if (how === 'careless') careless.push(n - away, n);
        if ((how === 'run' || how === 'hide') && rate < BAR) failed.push(`${id} ${how} ${away}/${n}`);
        if (how === 'fight') { if (rs.some(r => r.caught === 0)) failed.push(`${id} fight: not caught`); glances += rs.reduce((a, r) => a + r.glanced, 0); }
      }
    }
    say(`blows that glanced off it, all fights: ${glances}`);
    if (!glances && (!WAYS || WAYS.includes('fight'))) failed.push('no blow glanced');
    if (careless.length) { let c = 0, n = 0; for (let i = 0; i < careless.length; i += 2) { c += careless[i]; n += careless[i + 1]; }
      say(`careless runners caught, all legs: ${c}/${n} (${Math.round(c / n * 100)}%; the call: about 1 in 3)`);
      if (c / n < CARELESS[0] || c / n > CARELESS[1]) failed.push(`careless caught ${c}/${n}`); }
  } catch (e) {
    failed.push(String(e && e.stack || e).slice(0, 400)); console.error(e);
  } finally {
    await ctx.close(); await browser.close(); app.server.close();
  }
  if (errors.length) { say('page errors:\n    ' + errors.join('\n    ')); failed.push('page errors'); }
  if (!ONLY && !WAYS) fs.writeFileSync(path.join(out, 'chase-legs.txt'), log.join('\n') + '\n' + (failed.length ? `FAILED: ${failed.join('; ')}\n` : 'all ok\n'));
  console.log(failed.length ? `FAILED: ${failed.join('; ')}` : 'all ok');
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
