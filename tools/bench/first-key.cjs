'use strict';
// The title's first key, timed (pass 451): what the sound's start costs the frames after the first key press in the
// menus. Opens the title (a served page, so the music goes through Web Audio as a player's does), waits for it to
// settle, presses ArrowDown, and records every frame for 2 s with the time spent in each part of the sound's start
// (the context made, the graph built, the music's players made and started) and every long task.
//   node tools/bench/first-key.cjs [--runs N] [--headed] [--sync]   (headless by default; on the laptop: remote-test)
// --sync: the start as it was before pass 451, all in the key's handler (audio.unlockSoon made audio.unlock) and no
// title track loaded ahead (music.prepare off); --noprep: only music.prepare off.
// Prints one line per run: frames over 25 ms, the worst frame, and the parts' ms; exits 0.
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..', '..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const headed = args.includes('--headed');
const runs = +opt('runs', '3');

function instrument([sync, noprep]) {
  const parts = window.__keyParts = [];
  const timed = (obj, name, label) => {
    const f = obj && obj[name]; if (typeof f !== 'function') return;
    obj[name] = function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { parts.push([label, Math.round(performance.now()), +(performance.now() - t).toFixed(1)]); } };
  };
  const AC = window.AudioContext;
  if (AC) {
    window.AudioContext = function (...a) { const t = performance.now(); const c = new AC(...a); parts.push(['new AudioContext', Math.round(performance.now()), +(performance.now() - t).toFixed(1)]); return c; };
    window.AudioContext.prototype = AC.prototype;
    timed(AC.prototype, 'createMediaElementSource', 'createMediaElementSource');
    timed(AC.prototype, 'resume', 'resume');
  }
  timed(HTMLMediaElement.prototype, 'play', 'media play');
  const long = window.__keyLong = [];
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: false }); } catch (e) { /* none */ }
  window.addEventListener('load', () => {
    if (typeof audio === 'undefined') return;
    if (sync) audio.unlockSoon = () => audio.unlock();
    if ((sync || noprep) && typeof music !== 'undefined') music.prepare = () => {};
    for (const n of ['init', 'unlock', 'build']) timed(audio, n, 'audio.' + n);
  });
}

(async () => {
  const { createServer } = require(path.join(root, 'server/index.cjs'));
  const app = createServer({ replayDir: null });
  await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html`;
  try {
    for (let r = 0; r < runs; r++) {
      // a browser of its own each run: its first sound context is a player's first, the audio output not yet open
      const browser = await chromium.launch({ headless: !headed, args: headed   // as tools/perf-bench.cjs: headed on the laptop's Wayland screen (WAYLAND_DISPLAY set, tools/perf-headed.sh)
          ? ['--enable-gpu', '--ignore-gpu-blocklist', '--ozone-platform=wayland', '--start-fullscreen', '--disable-background-timer-throttling']
          : ['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
      const context = await browser.newContext(headed ? { viewport: null } : { viewport: { width: 1280, height: 720 } });
      await context.addInitScript(() => localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ volume: 0, music: 0 })));
      await context.addInitScript(instrument, [args.includes('--sync'), args.includes('--noprep')]);
      const page = await context.newPage();
      const warnings = [];
      page.on('console', m => { if (['error', 'warning'].includes(m.type())) warnings.push(m.text().slice(0, 160)); });
      await page.goto(url);
      await page.waitForFunction(() => window.__arenaReady && Game.mode === 'menu', null, { timeout: 120000 });
      await page.waitForTimeout(4000);
      const t0 = await page.evaluate(() => {
        const dt = window.__keyDt = [], at = window.__keyAt = []; let last = 0;
        const f = now => { if (last) { dt.push(now - last); at.push(now); } last = now; if (dt.length < 400) requestAnimationFrame(f); };
        requestAnimationFrame(f);
        return performance.now();
      });
      await page.waitForTimeout(300);
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(2000);
      const out = await page.evaluate(t0 => ({
        frames: __keyDt.map((d, i) => [Math.round(__keyAt[i] - t0), Math.round(d)]),
        parts: __keyParts.filter(p => p[1] >= t0).map(p => [p[0], p[1] - Math.round(t0), p[2]]),
        long: __keyLong.filter(l => l[0] >= t0).map(l => [l[0] - Math.round(t0), l[1]]),
        state: audio.ctx && audio.ctx.state, music: music.state(),
      }), t0);
      const slow = out.frames.filter(f => f[1] > 25);
      console.log(`run ${r + 1}: ${out.frames.length} frames, ${slow.length} over 25 ms ${JSON.stringify(slow)}, worst ${Math.max(...out.frames.map(f => f[1]))} ms; sound ${out.state}, cue ${out.music.cue}`);
      console.log(`  parts [name, at ms, ms]: ${JSON.stringify(out.parts)}`);
      console.log(`  long tasks [at, ms]: ${JSON.stringify(out.long)}`);
      if (warnings.length) console.log(`  console: ${JSON.stringify(warnings.slice(0, 5))}`);
      await context.close(); await browser.close();
    }
  } finally { app.server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
