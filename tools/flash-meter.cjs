'use strict';
// How much the tutorial's hit flashes wash out the screen (pass 341; tools/fresh-play.cjs saw the counter, dash-into
// and finishing-blow steps of Gull Rock go white, frames fresh-13 to fresh-15). Plays those three steps of a new Story
// game through the course driver (tests/suite-gull-rock.js), headless Edge at 1280x720, and reads every drawn frame's
// pixels (30 a second): its mean brightness and its share of near-white pixels (luma > 235).
// Per step it prints:
//   rise    the brightest frame's mean luma above the step's median (0-255): how far a flash lifts the whole screen
//   white   the most near-white share of any frame, and the step's median share
//   flashes rises of the mean luma by more than 8 above the median, per second (AGENTS.md rule 9: under 3 Hz)
// and saves the brightest frame of each: <out>/flash-<quality>-<step>.jpg (default docs/scorecard/now).
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/flash-meter.cjs [normal|ultra ...]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const out = process.env.OUT ? path.resolve(process.env.OUT) : path.join(__dirname, '..', 'docs', 'scorecard', 'now');
const qualities = process.argv.slice(2).filter(a => !a.startsWith('--'));
// --off=pulse,lights,sprites,rig: a source left out, to find which one washes the screen (tuning only)
const off = ((process.argv.find(a => a.startsWith('--off=')) || '').slice(6)).split(',').filter(Boolean);
const STEPS = ['counter', 'dodge', 'mixed'];   // (pass 422) the course's swinging steps

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  let bad = 0;
  try {
    for (const quality of qualities.length ? qualities : ['normal']) {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      const page = await ctx.newPage();
      page.on('pageerror', e => { bad++; console.log('  page error: ' + e.message.slice(0, 200)); });
      await page.addInitScript(q => {
        if (sessionStorage.getItem('fresh')) return; sessionStorage.setItem('fresh', '1');
        localStorage.clear();
        localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: q, volume: 0, lessons: true }));
        localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
      }, quality);
      await page.goto(url);
      await page.waitForFunction(() => window.__arenaReady && window.__arena.tests && window.__arena.tests.course, null, { timeout: 120000 });
      await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); storyRun.newGame(); });
      await page.waitForFunction(() => storyRun.active() && Game.level && Game.level.id === 'gull-rock' && Game.loading <= 0 && Game.player, null, { timeout: 90000 });
      const res = await page.evaluate(([STEPS, off]) => {
        if (off.includes('pulse')) ultraPost.pulse = () => {};
        if (off.includes('rig')) { const f = Rig.prototype.setFlash; Rig.prototype.setFlash = function () { return f.call(this, 0); }; }
        const quiet = () => scene.traverse(o => { if (off.includes('lights') && o.isLight && o.userData.flash) o.intensity = 0;
          if (off.includes('sprites') && o.isSprite && o.material.blending === THREE.AdditiveBlending) o.visible = false; });
        const { sim } = __arena.tests, gl = __arena.renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
        const px = new Uint8Array(W * H * 4);
        let frames = null, n = 0, best = null;
        const read = () => {
          gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
          let sum = 0, white = 0, k = 0;
          for (let y = 0; y < H; y += 4) for (let x = 0; x < W; x += 4) {
            const i = (y * W + x) * 4, l = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
            sum += l; if (l > 235) white++; k++;
          }
          return { luma: sum / k, white: white / k };
        };
        const step0 = sim.step.bind(sim);
        sim.step = (count = 1, renderEvery = 0) => {
          for (let i = 0; i < count; i++) {
            step0(1, renderEvery ? 1 : 0);
            if (frames && ++n % 2 === 0) { if (off.length) quiet(); Game.render(1, 2 * CONFIG.step); const f = read(); frames.push(f); if (!best || f.luma > best.luma) best = { ...f, shot: __arena.renderer.domElement.toDataURL('image/jpeg', 0.8) }; }
          }
        };
        sim.begin();
        sim.until(() => !storyCutscene.active, 20); Game.worldWaiting = false; Game.loading = 0;
        $('loading').classList.remove('show'); $('fade').classList.remove('show');
        sim.step(30);   // the course starts (tools/fresh-play.cjs)
        const result = {};
        for (const id of course.live()) {
          if (!STEPS.includes(id)) { __arena.tests.course.do(id); sim.until(() => course.state.step !== id || course.state.over, 4); continue; }
          sim.seconds(0.8); frames = []; best = null; n = 0;
          const ok = __arena.tests.course.do(id);
          const L = frames.map(f => f.luma).sort((a, b) => a - b), med = L[L.length >> 1];
          const Wh = frames.map(f => f.white).sort((a, b) => a - b);
          let flashes = 0, up = false;
          for (const f of frames) { const hi = f.luma > med + 8; if (hi && !up) flashes++; up = hi; }
          result[id] = { ok, secs: frames.length / 30, rise: L[L.length - 1] - med, white: Wh[Wh.length - 1], whiteMed: Wh[Wh.length >> 1], flashes, hz: flashes / (frames.length / 30), shot: best && best.shot };
          frames = null;
          if (id === STEPS[STEPS.length - 1]) break;
        }
        sim.step = step0;
        return result;
      }, [STEPS, off]);
      console.log(`Hit flashes on ${quality}${off.length ? ` (left out: ${off})` : ''}:`);
      for (const id of STEPS) {
        const r = res[id];
        if (!r) { bad++; console.log(`  ${id}: not reached`); continue; }
        if (r.shot) if (!off.length) fs.writeFileSync(path.join(out, `flash-${quality}-${id}.jpg`), Buffer.from(r.shot.split(',')[1], 'base64'));
        if (!r.ok) bad++;
        console.log(`  ${id.padEnd(9)} ${r.ok ? 'done' : 'NOT DONE'} in ${r.secs.toFixed(1)} s: rise ${r.rise.toFixed(1)}, white max ${(r.white * 100).toFixed(1)}% (median ${(r.whiteMed * 100).toFixed(1)}%), ${r.flashes} flashes (${r.hz.toFixed(2)} Hz)`);
      }
      await ctx.close();
    }
  } finally { await browser.close(); app.server.close(); app.close?.(); }
  process.exit(bad ? 1 : 0);
})();
