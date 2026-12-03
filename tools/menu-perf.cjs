'use strict';
// Does the menus' live scene (js/lobby-scene.js) stall the menus? Aleix, 2026-12-03: "the render loading slows down the
// entire main menu for everything while loading, going back, etc". Walks tools/menu-path.cjs's menu part by keys
// (desktop 1280x720) and by touch (a phone on its side, 844x390): title, Story, Back, Boss Rush, Back, Story, Back,
// Boss Rush, Back, and measures, after the first load:
//   - every frame's time (requestAnimationFrame deltas) and the browser's long tasks (PerformanceObserver 'longtask');
//   - each press's answer: from the key or touch to the frame after the screen changed being drawn.
// Also prints the first load: from the page being ready to the title's scene first drawn, and its longest task.
//   node tools/browser-lock.cjs run <pass> -- node tools/menu-perf.cjs [--json <file>] [--profile]
//   --ways touch,keys: which walks, in that order (default keys,touch).
//   --profile: a CPU profile of the walk; prints what ran in each stretch of over 50 ms without a break.
// Fails when a frame over FRAME_MS or a press answered later than PRESS_MS happened during the walk.
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const FRAME_MS = 50, PRESS_MS = 100;
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };

// Stretches of the profile over 50 ms with no idle sample, each with the functions that held most of it (inclusive).
function busy(profile, way) {
  const byId = new Map(profile.nodes.map(n => [n.id, n])), parent = new Map();
  for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
  const name = id => { const f = byId.get(id).callFrame; return `${f.functionName || '(anon)'} ${f.url.split('/').pop().split('?')[0]}:${f.lineNumber + 1}`; };
  let run = [], t = profile.startTime;
  const flush = () => {
    const ms = run.reduce((s, r) => s + r.dt, 0) / 1000;
    if (ms > 50) {
      const incl = new Map();
      for (const r of run) { const seen = new Set(); for (let x = r.id; x !== undefined; x = parent.get(x)) { const k = name(x); if (seen.has(k)) continue; seen.add(k); incl.set(k, (incl.get(k) || 0) + r.dt); } }
      const top = [...incl].filter(([k]) => !/^\((root|program|idle|garbage collector)\)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 8);
      console.log(`${way}: busy ${ms.toFixed(0)} ms: ${top.map(([k, v]) => `${k} ${(v / 1000).toFixed(0)}`).join(', ')}`);
    }
    run = [];
  };
  profile.samples.forEach((id, i) => {
    const dt = profile.timeDeltas[i + 1] || 0, f = byId.get(id).callFrame.functionName;
    if (f === '(idle)') flush(); else run.push({ id, dt });
    t += dt;
  });
  flush();
}

(async () => {
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const errors = [], results = {};
  let failed = false;
  try {
    for (const way of (arg('--ways') || 'keys,touch').split(',')) {
      const touch = way === 'touch';
      const context = await browser.newContext(touch ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } });
      const page = await context.newPage();
      page.on('pageerror', e => errors.push(`${way}: ${e.message.slice(0, 200)}`));
      await page.addInitScript(() => {
        localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
        localStorage.setItem('combatArena.onlineName', 'Wanderer');
        localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
        // The probe: long tasks, frame times, and each press until the frame after the screen changed is drawn.
        const P = window.__perf = { tasks: [], frames: [], presses: [], slow: [], label: 'start', on: false, press: null };
        try { new PerformanceObserver(l => { for (const e of l.getEntries()) P.tasks.push({ at: e.startTime, ms: e.duration, on: P.on }); }).observe({ type: 'longtask', buffered: true }); } catch (e) {}
        const sig = () => typeof Game === 'undefined' ? '' : `${Game.screen}|${Game.mode}|${typeof multiplayer !== 'undefined' && multiplayer.panelOpen}`;
        const mark = e => { if (P.on && !P.press) P.press = { t: performance.now(), what: e.type + ':' + (e.key || ''), before: sig(), changed: null }; };
        for (const t of ['keydown', 'pointerdown', 'touchstart']) addEventListener(t, mark, true);
        let last = 0;
        const tick = () => {
          const now = performance.now();
          if (P.on && last) { P.frames.push(now - last); if (now - last > 50) P.slow.push(`${Math.round(now - last)} ms in ${P.label}`); }
          last = now;
          const p = P.press;
          if (p) {
            if (p.changed !== null) { P.presses.push({ what: p.what, ms: now - p.t, to: sig() }); P.press = null; }
            else if (sig() !== p.before) p.changed = now;   // changed: the next frame's start means this one was drawn
            else if (now - p.t > 3000) { P.presses.push({ what: p.what, ms: Infinity, to: sig() }); P.press = null; }
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      const t0 = Date.now();
      await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
      const ready = Date.now();
      await page.evaluate(() => Game.showMenu('main'));
      await page.waitForFunction(() => lobbyScene.scene === 'deck' && (lobbyScene.ready === undefined || lobbyScene.ready), null, { timeout: 60000 });
      await page.waitForTimeout(400);
      const first = await page.evaluate(() => ({ longest: Math.max(0, ...__perf.tasks.map(t => t.ms)), tasks: __perf.tasks.length }));
      first.readyMs = ready - t0; first.sceneMs = Date.now() - ready - 400;
      const cdp = process.argv.includes('--profile') && await context.newCDPSession(page);
      if (cdp) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start'); }
      await page.evaluate(() => { __perf.on = true; });
      const settle = () => page.waitForTimeout(1500);
      const word = name => page.locator('#menuList button', { hasText: new RegExp(`^${name}$`) });
      const tap = async l => { if (touch) await l.tap(); else await l.click(); };
      const pick = async name => {
        if (touch) return tap(word(name));
        for (let i = 0; i < 12 && await page.evaluate(() => Game.menuItems[Game.selected].name) !== name; i++) await page.keyboard.press('ArrowDown');
        await page.waitForTimeout(150);
        await page.evaluate(() => { __perf.press = null; __perf.presses.length = 0; });   // the arrows are not what is measured
        await page.keyboard.press('Enter');
      };
      const presses = [];
      const step = async (label, act, landed) => {
        await page.evaluate(l => { __perf.presses.length = 0; __perf.label = l; }, label);
        await act();
        await page.waitForFunction(landed, null, { timeout: 30000 }).catch(() => { throw new Error(`${way}: ${label} did not land`); });
        await settle();
        const p = await page.evaluate(() => __perf.presses.slice());
        presses.push({ label, ms: p.length ? Math.max(...p.map(x => x.ms)) : null });
      };
      const back = () => touch ? tap(page.locator('#menuFootActions button', { hasText: 'Back' })) : page.keyboard.press('Escape');
      const leave = () => touch ? tap(page.locator('#lobbyLeave')) : page.keyboard.press('Escape');
      for (let round = 1; round <= 2; round++) {
        await step(`Story ${round}`, () => pick('Story'), () => Game.screen === 'storyRun');
        await step(`Back ${round}`, back, () => Game.screen === 'main');
        await step(`Boss Rush ${round}`, () => pick('Boss Rush'), () => multiplayer.panelOpen && !document.getElementById('lobbyLeader').hidden);
        await step(`Leave ${round}`, leave, () => !multiplayer.panelOpen && Game.screen === 'main');
      }
      if (cdp) busy((await cdp.send('Profiler.stop')).profile, way);
      const P = await page.evaluate(() => ({ frames: __perf.frames, slow: __perf.slow, tasks: __perf.tasks.filter(t => t.on) }));
      const f = P.frames.slice().sort((a, b) => a - b), q = k => f[Math.min(f.length - 1, Math.floor(f.length * k))];
      const r = {
        first,
        frames: { n: f.length, median: +q(0.5).toFixed(1), p95: +q(0.95).toFixed(1), worst: +f[f.length - 1].toFixed(1), over50: f.filter(x => x > FRAME_MS).length },
        longTasks: { n: P.tasks.length, worst: +Math.max(0, ...P.tasks.map(t => t.ms)).toFixed(0), total: +P.tasks.reduce((s, t) => s + t.ms, 0).toFixed(0) },
        presses: presses.map(p => `${p.label} ${p.ms === null ? '?' : Math.round(p.ms)}`),
      };
      results[way] = r;
      const slow = presses.filter(p => p.ms === null || p.ms > PRESS_MS);
      console.log(`${way}: first load ${r.first.readyMs} ms to ready, scene ${r.first.sceneMs} ms later (longest task ${Math.round(r.first.longest)} ms)`);
      console.log(`${way}: frames median ${r.frames.median} p95 ${r.frames.p95} worst ${r.frames.worst} ms, ${r.frames.over50} over ${FRAME_MS} of ${r.frames.n}; long tasks ${r.longTasks.n} (worst ${r.longTasks.worst}, total ${r.longTasks.total} ms)`);
      console.log(`${way}: presses (ms): ${r.presses.join(', ')}`);
      if (P.slow.length) console.log(`${way}: slow frames: ${P.slow.join(', ')}`);
      if (r.frames.over50 || slow.length) { failed = true; console.log(`${way}: FAIL ${r.frames.over50} frames over ${FRAME_MS} ms, ${slow.length} presses over ${PRESS_MS} ms`); }
      await context.close();
    }
  } finally { await browser.close(); app.server.close(); }
  if (arg('--json')) fs.writeFileSync(arg('--json'), JSON.stringify(results, null, 1));
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  console.log(failed ? 'menu perf: FAIL' : `menu perf: ok (no frame over ${FRAME_MS} ms, every press under ${PRESS_MS} ms)`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e.message || e); process.exit(1); });
