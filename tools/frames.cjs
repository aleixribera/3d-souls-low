'use strict';
// Batched frames (pass 377, PLAN "Tests stay short": "frames batched"): a list of shots, all taken in one page session,
// so ten frames cost one page load and one level load each, not ten browsers. Through the pass's warm browser
// (tools/warm-browser.cjs) when it is up for this checkout: its frames page is already loaded, so nothing loads but the
// levels the list names. Otherwise one browser of its own, as any tool.
//
//   node tools/frames.cjs <shots.json> [--out <dir>]      (default out: .scratch/frames)
//   node tools/frames.cjs --shot '<one shot as JSON>' [--shot ...] [--out <dir>]
//
// The list: { "size": "full" | "small", "settings": { ... }, "shots": [ shot, ... ] }, or the bare array of shots.
//   size     full (default): 1280x720 at pixel ratio 1, the size a judge looks at; small: the same layout drawn at
//            half the pixel ratio (a quarter of the pixels), for frames a script reads or counts, never judged
//   settings merged over { graphics: 'normal', volume: 0, lessons: false } (the game's saved settings)
// A shot: { name, level, at, eval, wait, hide }
//   name     the file: <out>/<name>.jpg
//   level    a level id, loaded as Practice does (storyRun.draft for a Story level, else Game.startLevel); a shot with
//            no level, or the level already up, stays where the last shot left the game
//   at       [x, z, yaw] or [x, z, y, yaw]: the player stood there facing yaw (radians), the camera snapped behind
//   eval     JavaScript run in the page before the wait (an expression or statements; may return a promise)
//   wait     ms of play before the frame (default 600)
//   hide     CSS selectors hidden for the frame (default '#storyCut,#lesson,#help,#controlsTips,#fpsCounter')
// Exit 1 on a page error or a shot that fails; each frame's path is printed.
const fs = require('node:fs');
const path = require('node:path');

const SIZES = { full: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }, small: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 0.5 } };
const SETTINGS = { v: 3, graphics: 'normal', volume: 0, lessons: false, fpsCounter: false };
const HIDE = '#storyCut,#lesson,#help,#controlsTips,#fpsCounter';

// The page's start for frames: settings, no showcase, every story scene marked seen.
async function prepare(context, settings = {}) {
  await context.addInitScript(s => {
    try {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify(s));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ seen: true, done: true }));
      localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
    } catch (e) { /* storage off */ }
  }, { ...SETTINGS, ...settings });
}

const readList = list => Array.isArray(list) ? { shots: list } : list;

// Takes every shot of `list` on `page` (the game's page, loaded and ready), writing <out>/<name>.jpg. Returns
// { frames: [paths], errors: [text] }. The page is left where the last shot put it.
async function shoot(page, list, out) {
  const { shots = [] } = readList(list);
  fs.mkdirSync(out, { recursive: true });
  const frames = [], errors = [];
  for (const [i, s] of shots.entries()) {
    const name = String(s.name || `frame-${String(i + 1).padStart(2, '0')}`).replace(/[^\w.-]/g, '_');
    try {
      if (s.level) {
        const now = await page.evaluate(() => Game.level && Game.level.id);
        if (now !== s.level) {
          await page.evaluate(id => {
            if (typeof showcase !== 'undefined' && showcase.running) showcase.stop();
            try { storyRun.draft(id); } catch (e) { Game.startLevel(id); }   // a Story level as Practice plays it, else any level
          }, s.level);
          await page.waitForFunction(id => Game.level && Game.level.id === id && Game.player && Game.loading <= 0 && !Game.pendingLoad, s.level, { timeout: 90000 });
          await page.evaluate(() => { if (typeof storyCutscene !== 'undefined' && storyCutscene.active) storyCutscene.stop(); Game.worldWaiting = false; });
        }
      }
      if (s.at) {
        await page.evaluate(at => {
          const [x, z, y, yaw] = at.length >= 4 ? at : [at[0], at[1], undefined, at[2]];
          const p = Game.player; if (!p) return;
          if (typeof storyCutscene !== 'undefined' && storyCutscene.active) storyCutscene.stop();
          // (pass 400) a stand over no floor fails its shot: a y of -Infinity (no floor) blacked out every frame after it
          const fy = world.floorY(x, z, y ?? p.y); if (!Number.isFinite(fy)) throw new Error(`no floor at ${x}, ${z}`);
          p.x = p.px = x; p.z = p.pz = z; p.y = p.py = fy;
          p.yaw = p.pyaw = yaw ?? p.yaw; p.vx = p.vz = 0; Game.cam.yaw = p.yaw; Game.updateCamera(0, true);
        }, s.at);
      }
      if (s.eval) await page.evaluate(code => { const f = new Function(/[;\n]/.test(code) || /^\s*(const|let|var|if|for)\b/.test(code) ? code : `return (${code});`); return f(); }, s.eval);
      await page.waitForTimeout(s.wait ?? 600);
      const hide = s.hide ?? HIDE;
      const style = hide ? await page.addStyleTag({ content: `${hide}{display:none!important}` }) : null;
      const file = path.join(out, `${name}.jpg`);
      await page.screenshot({ path: file, type: 'jpeg', quality: 85 });
      if (style) await style.evaluate(e => e.remove());
      frames.push(file);
      console.log(`  ${file}`);
    } catch (e) { errors.push(`${name}: ${e.message.split('\n')[0]}`); console.log(`  FAIL ${name}: ${e.message.split('\n')[0]}`); }
  }
  return { frames, errors };
}

module.exports = { shoot, prepare, SIZES };
if (require.main !== module) return;

(async () => {
  require('../tests/low-priority.cjs');
  const args = process.argv.slice(2);
  const opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
  const out = path.resolve(opt('--out') || path.join(__dirname, '..', '.scratch', 'frames'));
  const inline = args.flatMap((a, i) => a === '--shot' ? [JSON.parse(args[i + 1])] : []);
  const file = args.find((a, i) => !a.startsWith('--') && !['--out', '--shot'].includes(args[i - 1]));
  if (!file && !inline.length) { console.error('usage: node tools/frames.cjs <shots.json> [--out <dir>] | --shot <json> ...'); process.exit(2); }
  const list = file ? readList(JSON.parse(fs.readFileSync(file, 'utf8'))) : { shots: inline };
  const t0 = Date.now();
  // The warm browser's own frames page, when one is up here.
  const warm = require('./warm-browser.cjs');
  const r = await warm.request('frames', { list, out }).catch(e => (e.code === 'NOWARM' ? null : Promise.reject(e)));
  let result = r;
  if (r) console.log(`frames: ${r.frames.length} taken in the warm browser's page`);
  else {
    const { chromium } = require('../tests/browser.cjs');
    const { createServer } = require('../server/index.cjs');
    const app = createServer({ dev: true }); await new Promise(res => app.server.listen(0, '127.0.0.1', res));
    const browser = await chromium.launch({ channel: 'msedge', headless: true });
    const errors = [];
    try {
      const ctx = await browser.newContext(SIZES[list.size] || SIZES.full);
      await prepare(ctx, list.settings);
      const page = await ctx.newPage();
      page.on('pageerror', e => errors.push(e.message.slice(0, 300)));
      await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`);
      await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
      result = await shoot(page, list, out);
      result.errors.push(...errors.map(e => `page: ${e}`));
    } finally { await browser.close(); await app.close(); }
  }
  console.log(`frames: ${result.frames.length} of ${list.shots.length} in ${((Date.now() - t0) / 1000).toFixed(1)} s -> ${out}`);
  if (result.errors.length) { console.error(result.errors.join('\n')); process.exit(1); }
})().catch(e => { console.error(e); process.exit(1); });
