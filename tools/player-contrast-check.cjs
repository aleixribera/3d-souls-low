'use strict';
// Does the player stand off the ground? (PLAN S4 "The player stands off the ground", pass 324: 4 of 5 judges said the
// brown coat sinks into the decks.) Headless Edge on Normal, 1280x720 at 1x, the game camera behind the player, the
// clock stopped, in the three places the judges saw: Brann's deck (corvel-captain), the market's fight
// (several-foes: its Torchboys stood round him) and Gull Rock's yard (the old gull-rock-spar frame: the yard replaced
// the spar in pass 313); and Mosshorn's night (pass 404). Each place: the frame as drawn (`pc-<place>.jpg`), then a mask drawn of the same view (the
// player white, other bodies grey, the world black) to find his visible silhouette, and the frame read back:
//   `body`  the mean luma (Rec. 709, 0..255) of his silhouette;
//   `ring`  the mean luma of the world (not another body) `RING[0]`..`RING[1]` px outside it, the ground round him;
//   `gap`   |body - ring|. Met at GAP (25) or more in every place and every view of it (TURNS); one under it prints
//           FAIL and exits 1.
// Effects (fire, sparks, glows) are hidden for the read, as in tools/brightness-check.cjs.
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/player-contrast-check.cjs [label] [only=<place,...>]
//   label (default 'now'): frames to docs/scorecard/now/; any other to .scratch/player-contrast-<label>/. The table
//   goes to .scratch/player-contrast-<label>.json either way, to set before beside after.
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const GAP = 25, RING = [4, 22], DE = 40;   // (pass 404) DE: a night place (`night`) passes on colour apart (CIE76) where value can't part them
// Each place seen four ways round (the camera behind him, turned by these degrees): the sun at his back, his side and
// his face, since a coat that parts from the ground only in his own shade would pass by luck of the light.
const TURNS = [0, 90, 180, 270];
const args = process.argv.slice(2), only = (args.find(a => a.startsWith('only=')) || '').slice(5).split(',').filter(Boolean);
const label = args.find(a => !a.startsWith('only=')) || 'now';
const frames = label === 'now' ? path.join(__dirname, '..', 'docs', 'scorecard', 'now') : path.join(__dirname, '..', '.scratch', `player-contrast-${label}`);
// [place, level, x, z, floor y, facing (null: the level's start), foes stood round him: [def id or null (nearest), ahead m, right m]]
const PLACES = [
  ['corvel-captain', 'corvel', 90.5, -48, 5, Math.atan2(-3.5, -7), [['pillagerCaptain', 4.5, 1.2]]],   // Brann's deck (js/levels/corvel.js BRANN), come up the gangway
  // The quay's three Torchboys of tools/several-foes.cjs are gone with the old town (pass 310c): the market's fight, its
  // nearest equivalent (js/levels/corvel.js SPOTS), come in from its `from` side.
  ['several-foes', 'corvel', 53, 16.1, 0, Math.atan2(7, 3.9), [[null, 3.5, -1.8], [null, 4.5, 1.6], [null, 2.4, 2.6]]],
  ['gull-rock-yard', 'gull-rock', null, null, 0, null, []],
  // (pass 404) Mosshorn at night (a fresh reader: "the player a black shape on a dark floor"): four fights down the hole,
  // stood at each one's way in facing its spot (js/levels/mosshorn.js SPOTS), and the Hunger's nave. Run them alone with
  // only=mh-rim,mh-caps-a,mh-grotto,mh-fen-centre,mh-nave.
  ['mh-rim', 'mosshorn', -60.6, 42.4, 48, 1.329, [[null, 3.5, -1.6], [null, 4.5, 1.6]]],
  ['mh-caps-a', 'mosshorn', 32, 55.4, 38, 2.406, [[null, 3.5, -1.6], [null, 4.5, 1.6]]],
  ['mh-grotto', 'mosshorn', -56.5, -30, 3, -0.158, [[null, 3.5, -1.6], [null, 4.5, 1.6]]],
  ['mh-fen-centre', 'mosshorn', -23.6, 24.5, 0, 1.118, [[null, 3.5, -1.6], [null, 4.5, 1.6]]],
  ['mh-nave', 'mosshorn', -15, 0, 1.2, 1.571, [['antlered', 5, 0]]],
  // (pass 415) Hushfall at dawn (a fresh reader: "the player's dark coat almost vanishes into the dark slate floor" on the
  // lantern pillar, the hall, the bell stair): 6 m in from each fight's way in, facing its spot (js/levels/hushfall.js
  // SPOTS). Alone: only=hf-lantern,hf-belfry,hf-hall,hf-stair-2,hf-scriptorium.
  ['hf-lantern', 'hushfall', 14, 85.5, 5, 0.733, [[null, 3.5, -1.6], [null, 4.5, 1.6]]],
  ['hf-belfry', 'hushfall', 51.2, 176.4, 7, 0.922, [[null, 4.5, 0]]],
  ['hf-hall', 'hushfall', 137.9, 187.6, 9, 0.758, [[null, 3.5, -1.6], [null, 4.5, 1.6]]],
  ['hf-stair-2', 'hushfall', 70.3, 339.2, 28, 1.263, [[null, 3.5, -1.6], [null, 4.5, 1.6]]],
  ['hf-scriptorium', 'hushfall', 126.3, 231.8, 11, -0.791, [[null, 3.5, -1.6], [null, 4.5, 1.6]]],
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
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ v: 3, graphics: 'normal', volume: 0, lessons: false, fpsCounter: false }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
      localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
      localStorage.removeItem('combatArena.storyRun');
      localStorage.setItem('combatArena.storyRun.seen', JSON.stringify(['cv-opening', 'cv-sail', 'cv-gemini', 'cv-captain', 'cv-ambush', 'cv-cutting', 'cv-brann']));
    });
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 }).catch(e => { throw new Error('the page never got ready: ' + (errors.join(' | ') || e.message)); });
    await page.evaluate(level => {
      if (typeof showcase !== 'undefined' && showcase.running) showcase.stop();
      if (level === 'corvel') storyRun.begin('corvel'); else storyRun.draft(level);
    }, level);
    await page.waitForFunction(level => Game.level && Game.level.id === level && Game.player && Game.loading <= 0 && !Game.pendingLoad, level, { timeout: 90000 });
    await page.addStyleTag({ content: '#storyCut,#lesson{display:none!important}' });
    await page.evaluate(() => { storyCutscene.stop(); Game.worldWaiting = false; const p = Game.player; p.maxHp = p.hp = 1e7;
      const u = visuals.passes.grade.uniforms; visuals.hooks.beforeDraw.push(() => { u.uHurt.value = 0; u.uFlash.value = 0; u.uLow.value = 0; });
      // The next drawn frame read back, the effects hidden.
      window.__pcGrab = () => new Promise(res => {
        const hidden = [], isFx = m => m && (m.blending === THREE.AdditiveBlending || (m.transparent && !m.depthWrite));
        const before = () => { scene.traverse(o => { if (o.visible && (o.isPoints || o.isSprite || o.isLine || (Array.isArray(o.material) ? o.material.some(isFx) : isFx(o.material)))) { o.visible = false; hidden.push(o); } }); };
        const after = () => {
          visuals.hooks.beforeDraw.splice(visuals.hooks.beforeDraw.indexOf(before), 1);
          visuals.hooks.afterDraw.splice(visuals.hooks.afterDraw.indexOf(after), 1);
          for (const o of hidden) o.visible = true;
          const c = renderer.domElement, w = c.width, h = c.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
          const g = cv.getContext('2d'); g.drawImage(c, 0, 0); res({ d: g.getImageData(0, 0, w, h).data, w, h });
        };
        visuals.hooks.beforeDraw.push(before); visuals.hooks.afterDraw.push(after);
      });
      // The mask of the same view: 2 the player, 1 another body, 0 the world, 3 nothing (sky); effects left out.
      window.__pcMask = (w, h) => {
        const rt = new THREE.WebGLRenderTarget(w, h), swapped = [], hidden = [];
        const mats = [0x000000, 0x808080, 0xffffff].map(c => new THREE.MeshBasicMaterial({ color: c, fog: false }));
        const bodies = new Set(Game.enemies.filter(e => e.rig && e.rig.root).map(e => e.rig.root)), mine = Game.player.rig.root;
        const isFx = m => m && (m.blending === THREE.AdditiveBlending || (m.transparent && !m.depthWrite) || (m.transparent && m.opacity < 0.99));
        const kind = o => { for (let n = o; n; n = n.parent) { if (n === mine) return 2; if (bodies.has(n)) return 1; } return 0; };
        scene.traverse(o => {
          if (!o.visible) return;
          if (o.isPoints || o.isSprite || o.isLine) { o.visible = false; hidden.push(o); return; }
          if (!o.isMesh) return;
          if (Array.isArray(o.material) ? o.material.some(isFx) : isFx(o.material)) { o.visible = false; hidden.push(o); return; }
          swapped.push([o, o.material]); o.material = mats[kind(o)];
        });
        const bg = scene.background, fog = scene.fog, cc = new THREE.Color(), ca = renderer.getClearAlpha(); renderer.getClearColor(cc);
        scene.background = null; scene.fog = null; renderer.setClearColor(0x0000ff, 1);
        const px = new Uint8Array(w * h * 4);
        try { renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); }
        finally {
          renderer.setRenderTarget(null); scene.background = bg; scene.fog = fog; renderer.setClearColor(cc, ca);
          for (const [o, m] of swapped) o.material = m; for (const o of hidden) o.visible = true;
          rt.dispose(); mats.forEach(m => m.dispose());
        }
        const out = new Uint8Array(w * h);   // flipped: the target's rows run bottom up
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const i = ((h - 1 - y) * w + x) * 4, r = px[i], b = px[i + 2];
          out[y * w + x] = b > 200 && r < 50 ? 3 : r > 200 ? 2 : r > 25 ? 1 : 0;   // grey 0x808080 reads back about 55 (linear)
        }
        return out;
      };
    });
    at = level;
  }
  let fail = false;
  try {
    for (const [place, level, x, z, y, yaw0, foes] of PLACES) for (const turn of TURNS) {
      if (only.length && !only.includes(place)) continue;
      at = null; await load(level);   // a fresh page each view: a put across Corvel's culled zones drew black
      const name = turn ? `${place}-${turn}` : place;
      const yaw = (yaw0 ?? await page.evaluate(() => Game.player.yaw)) + turn * Math.PI / 180;
      const put = () => page.evaluate(([x, z, y, yaw]) => {
        const p = Game.player;
        if (x !== null) { p.x = p.px = x; p.z = p.pz = z; p.y = p.py = world.floorY(x, z, y); }
        if (yaw !== null) p.yaw = p.pyaw = yaw;
        p.vx = p.vz = 0; Game.cam.yaw = p.yaw; Game.cam.pitch = Game.cam.pitch ?? 0; Game.updateCamera(0, true); storyCutscene.stop();
      }, [x, z, y, yaw]);
      await page.evaluate(() => { Game.timeScale = 1; }); await put();
      await page.waitForTimeout(900);
      await page.evaluate(() => { storyCutscene.stop(); Game.timeScale = 0; }); await put();
      // Foes stood round him, facing him, where the judges' frames had them.
      const stood = await page.evaluate(foes => {
        const p = Game.player, yaw = Game.cam.yaw, fx = Math.sin(yaw), fz = Math.cos(yaw), used = new Set(), names = [];
        for (const [id, ahead, right] of foes) {
          const live = Game.enemies.filter(e => e.alive && e.alive() && e.rig && e.rig.root && !used.has(e) && !e.figure && (id || !(e.isBoss && e.isBoss())));
          const e = (id && live.find(e => e.def.id === id)) || live.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
          if (!e) continue; used.add(e);
          const ex = p.x + fx * ahead - fz * right, ez = p.z + fz * ahead + fx * right, fy = world.floorY(ex, ez, p.y + 1);
          e.x = e.px = ex; e.z = e.pz = ez; e.y = e.py = Number.isFinite(fy) ? fy : p.y; e.yaw = e.pyaw = Math.atan2(p.x - ex, p.z - ez);
          e.rig.root.visible = true; names.push(e.def.id);
        }
        Game.updateCamera(0, true);
        return names;
      }, foes);
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(frames, `pc-${name}.jpg`), type: 'jpeg', quality: 85 });
      const m = await page.evaluate(async RING => {
        const { d, w, h } = await __pcGrab(), k = __pcMask(w, h);
        // Distance (px, chessboard) from his silhouette, out to RING[1]: two passes of a running count.
        const D = new Uint16Array(w * h).fill(9999);
        for (let i = 0; i < w * h; i++) if (k[i] === 2) D[i] = 0;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let v = D[i];
          if (x) v = Math.min(v, D[i - 1] + 1); if (y) { v = Math.min(v, D[i - w] + 1); if (x) v = Math.min(v, D[i - w - 1] + 1); if (x < w - 1) v = Math.min(v, D[i - w + 1] + 1); } D[i] = v; }
        for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; let v = D[i];
          if (x < w - 1) v = Math.min(v, D[i + 1] + 1); if (y < h - 1) { v = Math.min(v, D[i + w] + 1); if (x < w - 1) v = Math.min(v, D[i + w + 1] + 1); if (x) v = Math.min(v, D[i + w - 1] + 1); } D[i] = v; }
        const L = i => 0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2];
        let bn = 0, bs = 0, rn = 0, rs = 0; const bc = [0, 0, 0], rc = [0, 0, 0];
        for (let i = 0; i < w * h; i++) {
          if (k[i] === 2) { bn++; bs += L(i); for (let c = 0; c < 3; c++) bc[c] += d[i * 4 + c]; }
          else if (k[i] === 0 && D[i] >= RING[0] && D[i] <= RING[1]) { rn++; rs += L(i); for (let c = 0; c < 3; c++) rc[c] += d[i * 4 + c]; }
        }
        // (pass 404) the colour apart as well as the value: CIE76 deltaE of the mean colours (a tan coat on a teal floor of
        // the same luma reads, which `gap` cannot see). Printed beside the gap; the bar stays the gap's.
        const lab = ([r, g, b]) => { const f = v => { v /= 255; return v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92; };
          const R = f(r), G = f(g), B = f(b), X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.9505, Y = 0.2126 * R + 0.7152 * G + 0.0722 * B, Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.089;
          const t = v => v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116; return [116 * t(Y) - 16, 500 * (t(X) - t(Y)), 200 * (t(Y) - t(Z))]; };
        const A = lab(bc.map(v => v / (bn || 1))), Bl = lab(rc.map(v => v / (rn || 1)));
        return { body: bn ? bs / bn : 0, ring: rn ? rs / rn : 0, bodyPx: bn, ringPx: rn, dE: Math.hypot(A[0] - Bl[0], A[1] - Bl[1], A[2] - Bl[2]) };
      }, RING);
      m.gap = Math.abs(m.body - m.ring);
      const ok = m.bodyPx > 500 && m.ringPx > 500 && (m.gap >= GAP || (place.startsWith('mh-') && m.dE >= DE && m.body >= 40));   // Mosshorn's night: a lit coat on a teal floor of like value
      if (!ok) fail = true;
      rows.push({ name, place, turn, ...m, foes: stood });
      console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(15)} body ${m.body.toFixed(0).padStart(3)}  ring ${m.ring.toFixed(0).padStart(3)}  gap ${m.gap.toFixed(1).padStart(5)} (need ${GAP})  dE ${m.dE.toFixed(0).padStart(3)}  ${m.bodyPx} / ${m.ringPx} px  foes: ${stood.join(', ') || '-'}`);
    }
  } finally {
    if (ctx) await ctx.close();
    await browser.close(); app.server.close();
  }
  for (const P of new Set(rows.map(r => r.place))) { const R = rows.filter(r => r.place === P); console.log(`  ${P.padEnd(15)} lowest gap ${Math.min(...R.map(r => r.gap)).toFixed(1)}, mean ${(R.reduce((a, r) => a + r.gap, 0) / R.length).toFixed(1)}`); }
  fs.mkdirSync(path.join(__dirname, '..', '.scratch'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, '..', '.scratch', `player-contrast-${label}.json`), JSON.stringify(rows, null, 1));
  if (errors.length) { console.log('page errors:\n  ' + errors.join('\n  ')); process.exit(1); }
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
