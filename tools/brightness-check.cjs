'use strict';
// How much of the game's picture is blown out (Aleix after playing Corvel on v7.275.0: "way way way too bright,
// overexposed"; pass 263). Headless Edge on Normal, 1280x720 at 1x, the game camera behind the player, standing in
// Corvel (several zones, two burning floors, the wharf), Gull Rock and a Practice arena (the Boss Rush look).
// Each place: a frame as the player sees it (docs/scorecard/now/bright-<place>.jpg), then the drawn canvas read back
// with the effects hidden (points, sprites, lines, additive or depth-less see-through meshes: fire, sparks, glows) and
// counted: `clip` the share of pixels at 250+ in all three channels (the target: close to 0%); `wash` at 225+ in all three
// (the blow-out Aleix saw read as cream, not pure white: the grade's warm highlights keep blue under 250); `luma` the
// mean brightness 0..255 and `sat` the mean saturation 0..1 (so a fix that only goes muddy shows). The hurt and flash
// overlays are held off (a Torchboy's blow turned a frame red), and the player is put back on his spot just before.
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/brightness-check.cjs [label] [only=<place,...>]
//   label (default 'now'): the table is also written to .scratch/brightness-<label>.json, to set before beside after;
//   with a label other than 'now', the frames go to .scratch/brightness-<label>/ instead of docs/scorecard/now/.
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const out = path.join(__dirname, '..', 'docs', 'scorecard', 'now');
const args = process.argv.slice(2), only = (args.find(a => a.startsWith('only=')) || '').slice(5).split(',').filter(Boolean);
const label = args.find(a => !a.startsWith('only=')) || 'now';
const frames = label === 'now' ? out : path.join(__dirname, '..', '.scratch', `brightness-${label}`);
// Corvel's wharf lies turned off the harbour stair's foot (as tools/corvel-play.cjs `WF`).
const FOOT0 = [206, 62], FOOT = [202.433, 58.947], WA = -0.3;
const WF = (x, z) => { const dx = x - FOOT0[0], dz = z - FOOT0[1]; return [FOOT[0] + dx * Math.cos(WA) - dz * Math.sin(WA), FOOT[1] + dx * Math.sin(WA) + dz * Math.cos(WA)]; };
const E = Math.PI / 2;
// [level, place, x, z, floor y, facing, fire ('burn': every burning floor alight)]
const PLACES = [
  ['corvel', 'street', 36, 0, 0, E], ['corvel', 'market', 54, 0, 0, E], ['corvel', 'market-fire', 60, -1, 0, E, 'burn'],
  ['corvel', 'fountain', 18, 48.5, 8, 0], ['corvel', 'church', 62.5, 77.5, 12, 0.17], ['corvel', 'loot', 121, 77, 12, 2.36],
  ['corvel', 'wharf', ...WF(209, 62), 3, E + 0.3], ['corvel', 'wharf-fire', ...WF(209, 62), 3, E + 0.3, 'burn'],
  ['gull-rock', 'cove', 1, -0.5, 0, 1.75], ['gull-rock', 'village', 45.6, 6.2, 0, 0.55], ['gull-rock', 'lookout', 78, 35.6, 4, 1.75],
  ['arena', 'rush-arena', null],
];

(async () => {
  fs.mkdirSync(frames, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const errors = [], rows = [];
  let page = null, ctx = null, at = null;
  async function load(level) {
    if (at === level) return;
    if (ctx) await ctx.close();
    ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message.slice(0, 300)));
    await page.addInitScript(() => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false, fpsCounter: false }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
      localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
      localStorage.removeItem('combatArena.storyRun');
      localStorage.setItem('combatArena.storyRun.seen', JSON.stringify(['cv-opening', 'cv-sail', 'cv-gemini', 'cv-captain', 'cv-ambush', 'cv-cutting']));
    });
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.evaluate(level => {
      if (typeof showcase !== 'undefined' && showcase.running) showcase.stop();
      if (level === 'arena') Game.startFight('pillagerCaptain');
      else if (level === 'corvel') storyRun.begin('corvel');
      else storyRun.draft(level);
    }, level);
    await page.waitForFunction(level => Game.level && (level === 'arena' || Game.level.id === level) && Game.player && Game.loading <= 0 && !Game.pendingLoad, level, { timeout: 90000 });
    await page.addStyleTag({ content: '#storyCut,#lesson{display:none!important}' });
    await page.evaluate(() => { storyCutscene.stop(); Game.worldWaiting = false; const p = Game.player; p.maxHp = p.hp = 1e7;
      const u = visuals.passes.grade.uniforms; visuals.hooks.beforeDraw.push(() => { u.uHurt.value = 0; u.uFlash.value = 0; u.uLow.value = 0; }); });
    at = level;
  }
  try {
    for (const [level, name, x, z, y, yaw, fire] of PLACES) {
      if (only.length && !only.includes(name)) continue;
      await load(level);
      const put = () => x === null ? null : page.evaluate(([x, z, y, yaw]) => { const p = Game.player; p.x = p.px = x; p.z = p.pz = z; p.y = p.py = world.floorY(x, z, y);
        p.yaw = p.pyaw = yaw; p.vx = p.vz = 0; Game.cam.yaw = yaw; Game.updateCamera(0, true); storyCutscene.stop(); }, [x, z, y, yaw]);
      await put();
      if (fire) await page.evaluate(() => { const k = world.kit; if (k && k.shifts) { k.starts = k.shifts.map(s => k.time - s.warn - 5); arenaKit.apply(world); } });
      else await page.evaluate(() => { const k = world.kit; if (k && k.shifts) { k.starts = k.shifts.map(() => k.time + 1e6); arenaKit.apply(world); } });
      await page.waitForTimeout(level === 'arena' ? 3000 : 900);
      await page.evaluate(() => storyCutscene.stop()); await put(); await page.waitForTimeout(150);
      await page.screenshot({ path: path.join(frames, `bright-${name}.jpg`), type: 'jpeg', quality: 82 });
      const m = await page.evaluate(() => new Promise(res => {
        const hidden = [];
        const fx = m => m && (m.blending === THREE.AdditiveBlending || (m.transparent && !m.depthWrite));
        const before = () => {
          scene.traverse(o => { if (o.visible && (o.isPoints || o.isSprite || o.isLine || (Array.isArray(o.material) ? o.material.some(fx) : fx(o.material)))) { o.visible = false; hidden.push(o); } });
        };
        const after = () => {
          visuals.hooks.beforeDraw.splice(visuals.hooks.beforeDraw.indexOf(before), 1);
          visuals.hooks.afterDraw.splice(visuals.hooks.afterDraw.indexOf(after), 1);
          for (const o of hidden) o.visible = true;
          const c = renderer.domElement, w = c.width, h = c.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
          const g = cv.getContext('2d'); g.drawImage(c, 0, 0); const d = g.getImageData(0, 0, w, h).data;
          let clip = 0, wash = 0, luma = 0, sat = 0; const n = w * h;
          for (let i = 0; i < d.length; i += 4) {
            const r = d[i], gg = d[i + 1], b = d[i + 2], hi = Math.max(r, gg, b), lo = Math.min(r, gg, b);
            if (lo >= 250) clip++; if (lo >= 225) wash++;
            luma += 0.2126 * r + 0.7152 * gg + 0.0722 * b; sat += hi ? (hi - lo) / hi : 0;
          }
          res({ clip: clip / n * 100, wash: wash / n * 100, luma: luma / n, sat: sat / n, hidden: hidden.length, exposure: renderer.toneMappingExposure });
        };
        visuals.hooks.beforeDraw.push(before); visuals.hooks.afterDraw.push(after);
      }));
      rows.push({ name, ...m });
      console.log(`  ${name.padEnd(12)} clip ${m.clip.toFixed(2).padStart(6)}%  wash ${m.wash.toFixed(2).padStart(6)}%  luma ${m.luma.toFixed(0).padStart(3)}  sat ${m.sat.toFixed(2)}  exposure ${m.exposure.toFixed(2)}  (fx hidden: ${m.hidden})`);
    }
  } finally {
    if (ctx) await ctx.close();
    await browser.close(); app.server.close();
  }
  fs.writeFileSync(path.join(__dirname, '..', '.scratch', `brightness-${label}.json`), JSON.stringify(rows, null, 1));
  if (errors.length) { console.log('page errors:\n  ' + errors.join('\n  ')); process.exit(1); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
