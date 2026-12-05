'use strict';
// How much of the game's picture is blown out (Aleix after playing Corvel on v7.275.0: "way way way too bright,
// overexposed"; pass 263), and whether the HUD and a foe's glowing weapon still read against it (Aleix, 2026-12-04: "too
// much brightness all over the map, icons, UI, and enemy glowing weapons were not easily visible"; pass 276).
// Headless Edge on Normal, 1280x720 at 1x, the game camera behind the player, standing in Corvel (its fights' ways in,
// the market burning, Brann's deck at sunset), Gull Rock and a Practice arena (the Boss Rush look). Each place: a frame as the player
// sees it (docs/scorecard/now/bright-<place>.jpg), then the drawn canvas read back with the effects hidden (points,
// sprites, lines, additive or depth-less see-through meshes: fire, sparks, glows) and counted: `clip` the share of
// pixels at 250+ in all three channels; `wash` at 225+ in all three (the blow-out Aleix saw read as cream); `luma` the
// mean brightness 0..255; `sat` the mean saturation 0..1 (so a fix that only goes muddy shows); `spread` the
// 95th minus the 5th percentile of luma (the picture's contrast); `hud` the WCAG contrast of the HUD's light ink
// (#f0e6d2) against the brightest tenth of the world behind the HUD's boxes (health, flasks, tips, hint, boss bar);
// `plate` the same through each box's own backing, its lowest box named, for the boxes with text (the dash bars and
// flasks are light shapes in a black ring, not ink on the world) (pass 284).
// The clock is stopped at each spot. Then the level's nearest foe is stood 5 m ahead of the player, its weapon held in
// the wind-up glow (the red telegraph), and the frame read twice, with and without the weapon: `glow` the WCAG
// contrast of the glowing weapon's pixels against what is behind them, `glowDist` their mean RGB distance (frame
// bright-<place>-foe.jpg). The hurt and flash overlays are held off, the player put back on his spot just before.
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
// Corvel (the big island since pass 310): a fight's zone id for x, its way in read from the level in the page (`wayIn`,
// as tools/corvel-play.cjs fightsOf), so the spots follow the level.
const wayIn = (page, id) => page.evaluate(id => {
  const L = Game.level, G = L.gated, i = G.findIndex(g => g.id === id), a = Game.zones.find(z => z.id === id).actors[0].home;
  const c = L.story.cutscenes.find(q => q.id === id && q.then && q.then.at);   // Brann's: the gangway's head, facing him
  let x, z;
  if (c) [x, z] = c.then.at;
  else { const e = i ? G[i - 1].way : L.start, dx = e.x - a.x, dz = e.z - a.z, d = Math.hypot(dx, dz) || 1, k = Math.min(d, 12) / d; x = a.x + dx * k; z = a.z + dz * k; }
  return [x, z, a.y, Math.atan2(a.x - x, a.z - z)];
}, id);
// [level, place, x (or a Corvel zone id), z, floor y, facing, fire ('burn': every burning floor alight), the foe to stand ahead (else the nearest)]
const PLACES = [
  ['corvel', 'beach', 'cv-beach'], ['corvel', 'quay', 'cv-quay'], ['corvel', 'market', 'cv-market'], ['corvel', 'market-fire', 'cv-market', 0, 0, 0, 'burn'],
  ['corvel', 'square', 'cv-square'], ['corvel', 'church', 'cv-elite'], ['corvel', 'fort', 'cv-fort'],
  ['corvel', 'deck', 'cv-brann', 0, 0, 0, null, 'pillagerCaptain'], ['corvel', 'deck-fire', 'cv-brann', 0, 0, 0, 'burn', 'pillagerCaptain'],   // Brann's fight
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
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ v: 3, graphics: 'normal', volume: 0, lessons: false, fpsCounter: false }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
      localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
      localStorage.removeItem('combatArena.storyRun');
      localStorage.setItem('combatArena.storyRun.seen', JSON.stringify(['cv-opening', 'cv-sail', 'cv-gemini', 'cv-brann']));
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
    await page.evaluate(() => { try { for (const c of Game.level.story.cutscenes) storyRun.run.played.add(c.id); } catch (e) { /* not a Story level */ }   // no fight's intro takes the camera
      storyCutscene.stop(); Game.worldWaiting = false; const p = Game.player; p.maxHp = p.hp = 1e7;
      const u = visuals.passes.grade.uniforms; visuals.hooks.beforeDraw.push(() => { u.uHurt.value = 0; u.uFlash.value = 0; u.uLow.value = 0; });
      // The next drawn frame read back: `fx` hides the effects (see the top), `hide` more objects (the weapon), `each`
      // runs before the draw (the wind-up held). Resolves with the RGBA bytes and the canvas size.
      window.__bcGrab = ({ fx = true, hide = [], each = null } = {}) => new Promise(res => {
        const hidden = [], isFx = m => m && (m.blending === THREE.AdditiveBlending || (m.transparent && !m.depthWrite));
        const before = () => {
          if (each) each();
          if (fx) scene.traverse(o => { if (o.visible && (o.isPoints || o.isSprite || o.isLine || (Array.isArray(o.material) ? o.material.some(isFx) : isFx(o.material)))) { o.visible = false; hidden.push(o); } });
          for (const o of hide) if (o.visible) { o.visible = false; hidden.push(o); }
        };
        const after = () => {
          visuals.hooks.beforeDraw.splice(visuals.hooks.beforeDraw.indexOf(before), 1);
          visuals.hooks.afterDraw.splice(visuals.hooks.afterDraw.indexOf(after), 1);
          for (const o of hidden) o.visible = true;
          const c = renderer.domElement, w = c.width, h = c.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
          const g = cv.getContext('2d'); g.drawImage(c, 0, 0); res({ d: g.getImageData(0, 0, w, h).data, w, h, n: hidden.length });
        };
        visuals.hooks.beforeDraw.push(before); visuals.hooks.afterDraw.push(after);
      });
      // WCAG relative luminance of 0..255 sRGB.
      const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
      window.__bcLum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    });
    at = level;
  }
  try {
    for (const place of PLACES) {
      const [level, name] = place;
      if (only.length && !only.includes(name)) continue;
      await load(level);
      if (typeof place[2] === 'string') place.splice(2, 4, ...await wayIn(page, place[2]));
      const [, , x, z, y, yaw, fire, want] = place;
      const put = () => x === null ? null : page.evaluate(([x, z, y, yaw]) => { const p = Game.player; p.x = p.px = x; p.z = p.pz = z; p.y = p.py = world.floorY(x, z, y);
        p.yaw = p.pyaw = yaw; p.vx = p.vz = 0; Game.cam.yaw = yaw; Game.updateCamera(0, true); storyCutscene.stop(); }, [x, z, y, yaw]);
      await page.evaluate(() => { Game.timeScale = 1; }); await put();   // the clock runs while the floors catch
      if (fire) await page.evaluate(() => { const k = world.kit; if (k && k.shifts) { k.starts = k.shifts.map(s => k.time - s.warn - 5); arenaKit.apply(world); } });
      else await page.evaluate(() => { const k = world.kit; if (k && k.shifts) { k.starts = k.shifts.map(() => k.time + 1e6); arenaKit.apply(world); } });
      await page.waitForTimeout(level === 'arena' ? 3000 : 900);
      // the clock stopped once the floors have caught: the foes stand still where they are, run to run
      await page.evaluate(() => { storyCutscene.stop(); Game.timeScale = 0; }); await put(); await page.waitForTimeout(150);
      await page.screenshot({ path: path.join(frames, `bright-${name}.jpg`), type: 'jpeg', quality: 82 });
      const m = await page.evaluate(async () => {
        const { d, w, h, n: hiddenN } = await __bcGrab();
        let clip = 0, wash = 0, luma = 0, sat = 0; const n = w * h, hist = new Uint32Array(256);
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i], gg = d[i + 1], b = d[i + 2], hi = Math.max(r, gg, b), lo = Math.min(r, gg, b);
          if (lo >= 250) clip++; if (lo >= 225) wash++;
          const l = 0.2126 * r + 0.7152 * gg + 0.0722 * b; luma += l; hist[Math.min(255, l | 0)]++; sat += hi ? (hi - lo) / hi : 0;
        }
        const pct = q => { let k = 0; for (let i = 0; i < 256; i++) { k += hist[i]; if (k >= q * n) return i; } return 255; };
        // The world behind the HUD: every visible box of the player's bars, flasks, tips, hint and the boss bar, in
        // canvas pixels; its brightest tenth against the HUD's light ink.
        // `plate` (pass 284): the same, seen through each box's own backing (its background colour, or its gradient's
        // most opaque stop, or its ::before plate), as the player sees it; the lowest box counts.
        const cr = renderer.domElement.getBoundingClientRect(), sx = w / cr.width, sy = h / cr.height, under = [], plates = [];
        const rgba = css => [...(css || '').matchAll(/rgba?\(([^)]+)\)/g)].map(m => m[1].split(/[ ,\/]+/).filter(Boolean).map(Number))
          .map(([r, g, b, a = 1]) => [r, g, b, a]).sort((p, q) => q[3] - p[3])[0] || null;   // a gradient's most opaque stop: what the text sits on
        const fade = el => { let k = 1; for (let n = el; n && n.nodeType === 1; n = n.parentElement) k *= Number(getComputedStyle(n).opacity); return k; };
        const backing = el => { for (const st of [getComputedStyle(el), ...(el.id === 'eBars' ? [getComputedStyle(el, '::before')] : [])]) {   // only the boss bar's plate is a ::before
          for (const c of [rgba(st.backgroundColor), rgba(st.backgroundImage)]) if (c && c[3] > 0.02) return c; } return null; };
        const ink = __bcLum(0xf0, 0xe6, 0xd2);
        for (const sel of ['#pHp', '#pMove', '#pFlasks', '#controlsTips', '#healingTip', '#helpHint', '#eBars', '#prompt', '#eTags > *']) {
          for (const el of document.querySelectorAll(sel)) {
            const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || getComputedStyle(el).visibility === 'hidden' || !el.offsetParent) continue;
            const x0 = Math.max(0, ((r.left - cr.left) * sx) | 0), x1 = Math.min(w, ((r.right - cr.left) * sx) | 0);
            const y0 = Math.max(0, ((r.top - cr.top) * sy) | 0), y1 = Math.min(h, ((r.bottom - cr.top) * sy) | 0);
            const op = fade(el); if (op < 0.05) continue;   // faded out (a prompt not showing)
            const P = backing(el), mine = [];
            for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) {
              const i = (y * w + x) * 4; under.push(__bcLum(d[i], d[i + 1], d[i + 2]));
              const k = P ? P[3] * op : 0, at = c => d[i + c] * (1 - k) + (P ? P[c] * k : 0); mine.push(__bcLum(at(0), at(1), at(2)));
            }
            if (mine.length && !/pMove|pFlasks/.test(sel)) { mine.sort((a, b) => a - b); plates.push({ sel, c: (ink + 0.05) / (mine[Math.floor(mine.length * 0.9)] + 0.05) }); }
          }
        }
        under.sort((a, b) => a - b); plates.sort((a, b) => a.c - b.c);
        const bg = under.length ? under[Math.floor(under.length * 0.9)] : 0;
        return { clip: clip / n * 100, wash: wash / n * 100, luma: luma / n, sat: sat / n, spread: pct(0.95) - pct(0.05),
                 hud: (ink + 0.05) / (bg + 0.05), plate: plates.length ? plates[0].c : 0, plateLow: plates.length ? plates[0].sel : '',
                 plates: Object.fromEntries(plates.map(p => [p.sel, +p.c.toFixed(2)])), hidden: hiddenN, exposure: renderer.toneMappingExposure };
      });
      // A foe's glowing weapon against what is behind it.
      const foe = await page.evaluate(([x, z, want]) => {
        const p = Game.player, px = x === null ? p.x : x, pz = x === null ? p.z : z;
        let best = null, bd = Infinity;
        for (const e of Game.enemies) { if (!e.alive || !e.alive() || !e.rig || !e.rig.weapon) continue; const dd = Math.hypot(e.x - px, e.z - pz); if (dd < bd) { bd = dd; best = e; } }
        best = Game.enemies.find(e => want && e.def.id === want && e.alive() && e.rig) || best;
        if (!best) return null;
        // Brought to the spot: 5 m ahead of the player, a little to his right, facing him, so it stands in the view the
        // spot's frame shows (walked to from its own place, it hid behind stalls and the camera's collision).
        Game.timeScale = 0;
        const yaw = Game.cam.yaw, fx = Math.sin(yaw), fz = Math.cos(yaw), ex = p.x + fx * 5 - fz * 1.3, ez = p.z + fz * 5 + fx * 1.3;
        const fy = world.floorY(ex, ez, p.y + 1);
        window.__bcWas = { x: best.x, y: best.y, z: best.z, yaw: best.yaw, seen: best.rig.root.visible };
        best.x = best.px = ex; best.z = best.pz = ez; best.y = best.py = Number.isFinite(fy) ? fy : p.y; best.yaw = best.pyaw = yaw + Math.PI;
        best.rig.root.visible = true;   // Brann waits unseen for his entrance
        Game.updateCamera(0, true);
        window.__bcFoe = best; window.__bcHold = () => best.rig.setWarning(1); visuals.hooks.beforeDraw.push(__bcHold);   // the wind-up held, over the enemy's own pose
        return best.def.id || best.def.name || '?';
      }, [x, z, want]);
      if (foe) {
        await page.waitForTimeout(400);
        await page.screenshot({ path: path.join(frames, `bright-${name}-foe.jpg`), type: 'jpeg', quality: 82 });
        const g = await page.evaluate(async () => {
          const e = __bcFoe, each = null;
          const A = await __bcGrab({ fx: false, each }), B = await __bcGrab({ fx: false, each, hide: [e.rig.weapon] });
          // Only the weapon's own box on screen, grown by its halo (fire, water and shadows elsewhere change too).
          const box = new THREE.Box3().setFromObject(e.rig.weapon).expandByScalar(CONFIG.VISUALS.windupGlow.size * 0.5), v = new THREE.Vector3();
          let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
          for (let c = 0; c < 8; c++) {
            v.set(c & 1 ? box.max.x : box.min.x, c & 2 ? box.max.y : box.min.y, c & 4 ? box.max.z : box.min.z).project(camera);
            const sx = (v.x + 1) / 2 * A.w, sy = (1 - v.y) / 2 * A.h; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
          }
          x0 = Math.max(0, x0 | 0); y0 = Math.max(0, y0 | 0); x1 = Math.min(A.w, Math.ceil(x1)); y1 = Math.min(A.h, Math.ceil(y1));
          let k = 0, la = 0, lb = 0, dist = 0;
          for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
            const i = (y * A.w + x) * 4;
            const dr = A.d[i] - B.d[i], dg = A.d[i + 1] - B.d[i + 1], db = A.d[i + 2] - B.d[i + 2], dd = Math.sqrt(dr * dr + dg * dg + db * db);
            if (dd < 12) continue;
            k++; dist += dd; la += __bcLum(A.d[i], A.d[i + 1], A.d[i + 2]); lb += __bcLum(B.d[i], B.d[i + 1], B.d[i + 2]);
          }
          visuals.hooks.beforeDraw.splice(visuals.hooks.beforeDraw.indexOf(__bcHold), 1); e.rig.setWarning(0);
          const w = __bcWas; e.x = e.px = w.x; e.y = e.py = w.y; e.z = e.pz = w.z; e.yaw = e.pyaw = w.yaw; e.rig.root.visible = w.seen;   // put back
          if (!k) return { glow: 0, glowDist: 0, px: 0 };
          la /= k; lb /= k;
          return { glow: (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05), glowDist: dist / k, px: k };
        });
        Object.assign(m, { foe, ...g });
      }
      rows.push({ name, ...m });
      console.log(`  ${name.padEnd(12)} clip ${m.clip.toFixed(2).padStart(5)}%  wash ${m.wash.toFixed(2).padStart(5)}%  luma ${m.luma.toFixed(0).padStart(3)}  spread ${String(m.spread).padStart(3)}  sat ${m.sat.toFixed(2)}  hud ${m.hud.toFixed(2)}:1  plate ${m.plate.toFixed(2)}:1 (${m.plateLow})` +
        (m.foe ? `  glow dist ${m.glowDist.toFixed(0).padStart(3)} ${m.glow.toFixed(2)}:1 (${m.foe}, ${m.px} px)` : '  (no foe)') + `  exposure ${m.exposure.toFixed(2)}`);
    }
  } finally {
    if (ctx) await ctx.close();
    await browser.close(); app.server.close();
  }
  fs.writeFileSync(path.join(__dirname, '..', '.scratch', `brightness-${label}.json`), JSON.stringify(rows, null, 1));
  if (errors.length) { console.log('page errors:\n  ' + errors.join('\n  ')); process.exit(1); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
