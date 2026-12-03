'use strict';
// Corvel sketched whole (PLAN S4, "each island sketched whole first, fights placed in it"): the island as one place,
// from the game itself, headless Edge on Normal.
//   map: a top-down frame of the whole town with the way across it drawn on (quay, streets, market, the hill, the
//     loot yard, the cliff road, the wharf, your ship), each fight's ground and its number in the order you meet them,
//     every foe with a tick toward what it is at, and each fight's reason (its zone's `why`) in a list.
//     docs/scorecard/now/corvel-sketch-map.jpg
//   fly: a fly-over along that way, low over the quay, up the hill, down to the wharf and your ship (about 18 s).
//     docs/scorecard/now/corvel-sketch-fly.mp4 (frames rendered one by one, so it is smooth on any machine)
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/corvel-sketch.cjs [map] [fly]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const out = path.join(__dirname, '..', 'docs', 'scorecard', 'now');
const parts = process.argv.slice(2), want = p => !parts.length || parts.includes(p);
// The way across, in the order a player walks it: [name, x, z, y]. Fights are the level's zones (their triggers).
const WAY = [
  ['The quay', 6, -6, 0], ['Waterfront', 40, -4, 0], ['Market', 66, 0, 0], ['Rooftops', 44, 25, 4], ['The alley', 18, 32, 4],
  ['Fountain terrace', 15, 59, 8], ['', 38, 59.5, 8], ['Lane', 48.5, 62, 8], ['', 48.5, 71.5, 9], ['turning stair', 51, 77.5, 10], ['', 61, 77.5, 11.5],   // (pass 250) the hill re-sketched:
  ['Church terrace, 4 m up', 64, 92, 12], ['', 88, 96, 12], ['Street', 104, 89, 12], ['', 118, 76, 12], ['Loot yard', 136, 62, 12], ['', 155.4, 59.2, 12],   // a stair that turns up to the church, a street down to the yard
  ['Cliff road', 164.6, 55.5, 12], ['', 179.1, 59.5, 12], ['Harbour stair', 191.4, 59.4, 7.5], ['The wharf', 214.2, 42.8, 3],
  ['Your ship', 219.8, 60.9, 3],   // the way east bends since pass 241; the wharf lies turned off the stair's foot
];
// (pass 250) The other ways: the long stair from the lane to the church square, and the lane on under the street to
// the yard's back, barred until it is opened from the yard.
const OTHER = [
  ['long stair', [[48.5, 62, 8], [66, 63, 8], [79, 68, 8], [79, 86, 12], [72, 90, 12]]],
  ['back way (opens from the yard)', [[79, 68, 8], [96, 61, 8], [104, 60, 8], [116, 60, 12], [124, 58, 12]]],
];
// Fly-over keyframes: camera from, look at (world), seconds to the next.
const FLY = [
  [[-30, 30, -60], [30, 0, -4], 2.2], [[30, 22, -40], [60, 0, 0], 2.2], [[60, 30, -28], [40, 4, 30], 2.2],
  [[20, 36, 10], [20, 8, 58], 2.2], [[50, 44, 30], [92, 12, 70], 2.2], [[100, 46, 34], [136, 12, 62], 2.4],
  [[150, 40, 30], [196.1, 4, 58.8], 2.2], [[177.1, 26, 31.2], [218.7, 3, 37.2], 2.4], [[188.7, 16, 21.3], [220.5, 3, 42.9], 1.8],
  [[203.6, 12, 35.6], [220.7, 4, 60.6], 0],
];

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message.slice(0, 300)));
    page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|favicon/.test(m.text())) errors.push('console: ' + m.text().slice(0, 300)); });
    await page.addInitScript(() => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false, fpsCounter: false }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
      localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
      localStorage.removeItem('combatArena.storyRun');
      localStorage.setItem('combatArena.storyRun.seen', JSON.stringify(['cv-opening', 'cv-sail', 'cv-gemini', 'cv-captain', 'cv-ambush']));
    });
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); storyRun.begin('corvel'); storyCutscene.stop(); });
    await page.waitForFunction(() => Game.level && Game.level.id === 'corvel' && Game.loading <= 0, null, { timeout: 90000 });
    await page.addStyleTag({ content: '#storyCut{display:none!important}' });
    const look = (from, at) => page.evaluate(([from, at]) => {
      storyCutscene.play({ id: 'sketch', shots: [{ time: 999, from, to: from, look: at }] });
    }, [from, at]);

    if (want('map')) {
      await page.evaluate(() => { scene.fog.density = 0; });
      await look([122, 236, 40], [122, 0, 39.4]);   // (pass 250) further north: the church terrace lies north of the fountain   // looking a hair south: east is to the right, the sea at the top
      await page.waitForTimeout(900);
      await page.evaluate(([WAY, OTHER]) => {
        const v = new THREE.Vector3(), W = innerWidth, H = innerHeight;
        const P = (x, y, z) => { v.set(x, y, z).project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
        const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
        svg.setAttribute('style', 'position:fixed;inset:0;width:100%;height:100%;z-index:50;pointer-events:none;font:600 15px Georgia,serif');
        const el = (tag, at, text) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (text) e.textContent = text; svg.appendChild(e); return e; };
        const label = (x, y, text, size, fill) => {
          el('text', { x, y, 'font-size': size, fill: '#14110d', stroke: '#14110d', 'stroke-width': 5, 'stroke-linejoin': 'round', 'text-anchor': 'middle' }, text);
          el('text', { x, y, 'font-size': size, fill, 'text-anchor': 'middle' }, text);
        };
        // Each fight's ground, numbered in the order you meet them.
        const zones = Game.level.gated || [];
        zones.forEach((z, i) => {
          // a trigger is a rect, a list of rects or (pass 241) a polygon
          const shapes = isPoly(z.trigger) ? [z.trigger] : (Array.isArray(z.trigger[0]) ? z.trigger : [z.trigger]).map(([x0, x1, z0, z1]) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
          const rects = shapes.map(s => [Math.min(...s.map(p => p[0])), 0, Math.min(...s.map(p => p[1]))]), y = world.floorY(z.checkpoint.x, z.checkpoint.z) || 0;
          for (const shape of shapes) {
            const pts = shape.map(([x, zz]) => P(x, y, zz).join(',')).join(' ');
            el('polygon', { points: pts, fill: 'rgba(214,62,40,0.22)', stroke: '#d63e28', 'stroke-width': 3, 'stroke-dasharray': '10 6' });
          }
          const [cx, cy] = P(rects[0][0] + 3, y, rects[0][2] + 3);   // the number in a corner, clear of the way's names
          el('circle', { cx, cy, r: 17, fill: '#d63e28', stroke: '#14110d', 'stroke-width': 3 });
          el('text', { x: cx, y: cy + 6, 'font-size': 18, fill: '#fff7e6', 'text-anchor': 'middle' }, String(i + 1));
        });
        // The way across.
        const way = WAY.map(([, x, z, y]) => P(x, y, z));
        el('polyline', { points: way.map(p => p.join(',')).join(' '), fill: 'none', stroke: '#14110d', 'stroke-width': 9, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
        el('polyline', { points: way.map(p => p.join(',')).join(' '), fill: 'none', stroke: '#ffd45a', 'stroke-width': 4, 'stroke-dasharray': '2 9', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
        WAY.forEach(([name], i) => { const [x, y] = way[i]; label(x, y - 24, name, 17, '#ffe9b8'); });
        for (const [name, pts] of OTHER) {   // the other ways, thinner
          const o = pts.map(([x, z, y]) => P(x, y, z)), d = o.map(p => p.join(',')).join(' ');
          el('polyline', { points: d, fill: 'none', stroke: '#14110d', 'stroke-width': 6, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
          el('polyline', { points: d, fill: 'none', stroke: '#9fe0ff', 'stroke-width': 3, 'stroke-dasharray': '2 7', 'stroke-linecap': 'round' });
          const m = o[Math.floor(o.length / 2)]; label(m[0] + 10, m[1] + 22, name, 14, '#cdeeff');
        }
        // Checkpoints: one per won fight.
        zones.forEach(z => { const [x, y] = P(z.checkpoint.x, world.floorY(z.checkpoint.x, z.checkpoint.z) || 0, z.checkpoint.z);
          el('rect', { x: x - 6, y: y - 6, width: 12, height: 12, fill: '#5ad1ff', stroke: '#14110d', 'stroke-width': 2.5, transform: `rotate(45 ${x} ${y})` }); });
        // Every foe where it stands at the start, by kind: where the sketch puts them is what the player reads.
        const KIND = { torchboy: ['T', '#ff9a3c'], roofRat: ['R', '#b8f070'], pillagerBrute: ['B', '#ff5a8a'] };
        for (const z of Game.zones) for (const e of z.actors) {
          const [ch, col] = KIND[e.def.id] || ['C', '#ffd45a'], [x, y] = P(e.x, e.y, e.z), r = ch === 'C' ? 13 : 8;
          const [fx, fy] = P(e.x + Math.sin(e.yaw) * 3.2, e.y, e.z + Math.cos(e.yaw) * 3.2);   // which way it faces: at what it is doing
          el('line', { x1: x, y1: y, x2: fx, y2: fy, stroke: '#14110d', 'stroke-width': 3.5, 'stroke-linecap': 'round' });
          el('circle', { cx: x, cy: y, r, fill: col, stroke: '#14110d', 'stroke-width': 2.5 });
          el('text', { x, y: y + 4, 'font-size': ch === 'C' ? 14 : 11, fill: '#14110d', 'text-anchor': 'middle' }, ch);
        }
        const ship = Game.level.harbour.ships.find(s => s.burning), [bx, by] = P(ship.at[0], 1.4, ship.at[1]); label(bx, by + 6, 'His ship, burning', 17, '#ffb08a');
        // Why each fight's foes stand where they do, by number.
        const why = el('g', {}), rows = zones.map((z, i) => `${i + 1}  ${z.why || ''}`);
        why.innerHTML = `<rect x="${W - 560}" y="18" width="542" height="${44 + rows.length * 22}" fill="rgba(20,17,13,0.82)"/>
          <text x="${W - 544}" y="46" font-size="18" fill="#ffe9b8">Why they stand there</text>` +
          rows.map((t, i) => `<text x="${W - 544}" y="${72 + i * 22}" font-size="14" fill="#fff7e6">${t.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`).join('');
        // Legend.
        const lg = el('g', {});
        lg.innerHTML = `<rect x="24" y="18" width="420" height="134" fill="rgba(20,17,13,0.82)"/>
          <text x="40" y="70" font-size="14" fill="#fff7e6">foes: T Torchboy, R Roof Rat, B Brute, C the Captain; a tick: facing</text>
          <text x="40" y="44" font-size="20" fill="#ffe9b8">Corvel, sketched whole</text>
          <polygon points="40,94 66,94 66,110 40,110" fill="rgba(214,62,40,0.35)" stroke="#d63e28" stroke-width="2"/>
          <text x="78" y="107" font-size="15" fill="#fff7e6">a fight, in the order you meet it</text>
          <rect x="47" y="122" width="10" height="10" fill="#5ad1ff" transform="rotate(45 52 127)"/>
          <text x="78" y="132" font-size="15" fill="#fff7e6">checkpoint once it is won</text>`;
        document.body.appendChild(svg);
      }, [WAY, OTHER]);
      await page.screenshot({ path: path.join(out, 'corvel-sketch-map.jpg'), type: 'jpeg', quality: 86 });
      await page.evaluate(() => { document.querySelectorAll('body > svg').forEach(s => s.remove()); scene.fog.density = Game.level.atmosphere?.fogDensity ?? scene.fog.density; });
      console.log('  map: docs/scorecard/now/corvel-sketch-map.jpg');
    }

    if (want('fly')) {
      await page.setViewportSize({ width: 1280, height: 720 });
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'corvel-fly-'));
      const fps = 20, lerp = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), ease = k => k * k * (3 - 2 * k);
      let n = 0;
      for (let s = 0; s < FLY.length - 1; s++) {
        const [f0, l0, t] = FLY[s], [f1, l1] = FLY[s + 1], frames = Math.round(t * fps);
        for (let i = 0; i < frames; i++) {
          const k = ease(i / frames);
          await look(lerp(f0, f1, k), lerp(l0, l1, k));
          await page.waitForTimeout(60);
          await page.screenshot({ path: path.join(dir, `f${String(n++).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 88 });
        }
      }
      const mp4 = path.join(out, 'corvel-sketch-fly.mp4');
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(dir, 'f%04d.jpg'),
        '-vf', 'scale=1280:720,format=yuv420p', '-r', '30', '-c:v', 'libx264', '-crf', '24', '-movflags', '+faststart', mp4]);
      fs.rmSync(dir, { recursive: true, force: true });
      console.log(`  fly: docs/scorecard/now/corvel-sketch-fly.mp4 (${(n / fps).toFixed(1)} s)`);
    }
    await ctx.close();
  } catch (e) { errors.push(e.message.split('\n')[0]); }
  finally { await browser.close(); app.server.close(); app.close?.(); }
  console.log(errors.length ? 'errors:\n  ' + errors.join('\n  ') : 'console clean');
  process.exit(errors.length ? 1 : 0);
})();
