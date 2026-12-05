'use strict';
// Way-finding frames (pass 283, docs/story/way-finding.md; Aleix's notes 12-13), headless Edge on Normal, in the real page:
//   ways: for each zone of Corvel and Gull Rock, the game camera behind the player standing at the zone's entrance (as
//     tools/way-sight.cjs finds it), facing its way on: way-<level>-<zone>.jpg. The fire bowls lit, no barricade.
//   ends: the boss down, the closing scene played whole (first viewing): a frame in its ship shot, halfway through the
//     camera's glide back, and in play after it (the player facing the gangway, its glow): end-<level>-<ship|glide|after>.jpg;
//     each glide's camera steps measured (no cut: no step over `cut` m).
//   At 1280x720, and with `phone` at 844x390 as well (…-phone.jpg). Frames in docs/scorecard/now/.
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/way-frames.cjs [ways] [ends] [phone] [only=<level>]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const out = path.join(__dirname, '..', 'docs', 'scorecard', 'now');
const args = process.argv.slice(2), only = (args.find(a => a.startsWith('only=')) || '').slice(5);
const parts = args.filter(a => !a.startsWith('only=') && a !== 'phone'), want = p => !parts.length || parts.includes(p);
const sizes = [['', 1280, 720], ...(args.includes('phone') ? [['-phone', 844, 390]] : [])];
const LEVELS = ['gull-rock', 'corvel'].filter(l => !only || l === only);
const CUT = 1.5;   // m: a camera step longer than this in one fixed step is a cut

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const app = createServer({ dev: true });
  await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const errors = [], fails = [];
  try {
    for (const [tag, w, h] of sizes) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...(tag ? { hasTouch: true, isMobile: true } : {}) });
      const page = await ctx.newPage();
      page.on('pageerror', e => errors.push(String(e)));
      await page.addInitScript(() => {
        localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ v: 3, graphics: 'normal', volume: 0, lessons: false, fpsCounter: false }));
        localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
        localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
        localStorage.removeItem('combatArena.storyRun'); localStorage.removeItem('combatArena.storyRun.seen');
      });
      await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
      const load = async id => {
        await page.evaluate(id => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); storyRun.begin(id); }, id);
        await page.waitForFunction(id => Game.level && Game.level.id === id && Game.player && Game.loading <= 0 && !Game.pendingLoad, id, { timeout: 90000 });
        await page.evaluate(() => { storyCutscene.stop(); Game.worldWaiting = false; const p = Game.player; p.maxHp = p.hp = 1e7; for (const e of Game.enemies) e.notice = 0; });
      };
      for (const id of LEVELS) {
        if (want('ways')) {
          await load(id);
          await page.addStyleTag({ content: '#lesson,#help,#controlsTips{display:none!important}' });
          // each zone's entrance, as tools/way-sight.cjs finds it
          const spots = await page.evaluate(() => {
            const L = Game.level, mid = w => [w.x, w.z];
            return L.gated.filter(z => z.way).map((z, i, all) => {
              const zy = z.floor ?? (z.enemies[0].spawn.y || 0);
              let from = [L.start.x, L.start.z];
              if (i) {
                const p = mid(all[i - 1].way), tri = z.trigger, poly = Array.isArray(tri[0]) ? tri : [[tri[0], tri[2]], [tri[1], tri[2]], [tri[1], tri[3]], [tri[0], tri[3]]];
                const xs = poly.map(q => q[0]), zs = poly.map(q => q[1]);
                let best = Infinity;
                for (let x = Math.min(...xs); x <= Math.max(...xs); x += 0.5) for (let q = Math.min(...zs); q <= Math.max(...zs); q += 0.5) {
                  if (!inArea(tri, x, q) || polyDist(poly, x, q) < 1 || Math.abs(world.floorY(x, q, zy + 1) - zy) > 0.6) continue;
                  const d = Math.hypot(x - p[0], q - p[1]);
                  if (d < best) { best = d; from = [x, q]; }
                }
              }
              return { id: z.id, x: from[0], z: from[1], y: i ? zy + 1 : 30, yaw: Math.atan2(z.way.x - from[0], z.way.z - from[1]) };
            });
          });
          for (const s of spots) {
            const put = () => page.evaluate(s => { const p = Game.player; p.x = p.px = s.x; p.z = p.pz = s.z; p.y = p.py = world.floorY(s.x, s.z, s.y);
              p.yaw = p.pyaw = s.yaw; p.vx = p.vz = 0; Game.cam.yaw = s.yaw; Game.updateCamera(0, true); storyCutscene.stop(); for (const e of Game.enemies) e.notice = 0; }, s);
            await put(); await page.waitForTimeout(900); await put(); await page.waitForTimeout(250);
            await page.screenshot({ path: path.join(out, `way-${id}-${s.id}${tag}.jpg`), type: 'jpeg', quality: 82 });
            console.log(`  way ${id} ${s.id}${tag}`);
          }
        }
        if (want('ends')) {
          await load(id);
          await page.evaluate(() => { localStorage.removeItem('combatArena.storyRun.seen'); storyCutscene.forget(); });
          // the boss's zone won where he stands; the closing scene plays after the result's delay
          const end = await page.evaluate(() => {
            const L = Game.level, z = Game.zones.find(q => q.members.some(m => m.enemy === L.story.boss)), boss = z.actors[0];
            for (const c of L.story.cutscenes) if (c.at !== 'end') storyRun.run.played.add(c.id);
            for (const e of Game.enemies) e.offstage = false;
            const at = L.story.cutscenes.find(q => q.at === 'end').then.at, p = Game.player;   // where the fight ends (he may still stand on his ship, offstage)
            p.x = p.px = at[0]; p.z = p.pz = at[1]; p.y = p.py = world.floorY(p.x, p.z, 30);
            boss.hp = 0; boss.die();
            const c = L.story.cutscenes.find(q => q.at === 'end');
            return { id: c.id, shots: c.shots.map(s => s.time) };
          });
          await page.waitForFunction(id => storyCutscene.id === id, end.id, { timeout: 15000 });
          const last = end.shots.length - 1;
          await page.waitForFunction(last => storyCutscene.shot === last && storyCutscene.shotTime > 1.6, last, { timeout: 20000 });
          await page.screenshot({ path: path.join(out, `end-${id}-ship${tag}.jpg`), type: 'jpeg', quality: 82 });
          // the glide: every fixed step's camera move, read each frame
          await page.evaluate(() => { window.__glide = []; const p = { x: Game.cam.pos.x, y: Game.cam.pos.y, z: Game.cam.pos.z };
            const tick = () => { if (!storyCutscene.active) return; const c = Game.cam.pos; window.__glide.push(Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z)); p.x = c.x; p.y = c.y; p.z = c.z; requestAnimationFrame(tick); };
            requestAnimationFrame(tick); });
          await page.waitForFunction(() => storyCutscene.gliding, null, { timeout: 10000 });
          await page.waitForTimeout(450);
          await page.screenshot({ path: path.join(out, `end-${id}-glide${tag}.jpg`), type: 'jpeg', quality: 82 });
          await page.waitForFunction(() => !storyCutscene.active, null, { timeout: 10000 });
          await page.waitForTimeout(500);
          await page.evaluate(() => { if (storyResult.open) storyResult.close(); });   // closed, as a player would: the helm lit
          await page.waitForTimeout(300);
          await page.screenshot({ path: path.join(out, `end-${id}-after${tag}.jpg`), type: 'jpeg', quality: 82 });
          const r = await page.evaluate(() => { const p = Game.player, g = (Game.level.story.cutscenes.find(c => c.at === 'end').then || {}).goal;
            const off = g ? Math.abs(Math.atan2(Math.sin(Math.atan2(g[0] - p.x, g[2] - p.z) - p.yaw), Math.cos(Math.atan2(g[0] - p.x, g[2] - p.z) - p.yaw))) : NaN;
            const steps = window.__glide.slice(1, -1); return { off, glow: storyGoal.shown, most: Math.max(...steps), n: steps.length }; });
          const ok = r.off < 0.05 && r.glow && r.most < CUT;
          if (!ok) fails.push(`${id}${tag}: ${JSON.stringify(r)}`);
          console.log(`  end ${id}${tag}: facing ${(r.off * 180 / Math.PI).toFixed(1)} deg off its goal, glow ${r.glow}, biggest camera step in the glide ${r.most.toFixed(2)} m over ${r.n} frames ${ok ? 'ok' : 'FAIL'}`);
        }
      }
      await ctx.close();
    }
  } finally {
    await browser.close(); app.server.close();
  }
  if (errors.length) console.log('page errors:\n  ' + errors.join('\n  '));
  if (fails.length) console.log('failed:\n  ' + fails.join('\n  '));
  process.exit(errors.length || fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
