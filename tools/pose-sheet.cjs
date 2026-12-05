'use strict';
// A boss's whole moveset on one sheet, from the model lab (js/model-lab.js) in ONE browser (pass 379): a row per attack,
// for each of its hits the end of the wind-up (the tell) and the strike, each from the side and the front, beside its idle.
// For reworking a figure's stance and poses without a browser per attack (tools/anim-strip.cjs films one attack a run).
//   node tools/pose-sheet.cjs <modelId> <out.jpg> [filter] [views=side,front] [tile=260]
// filter: attack names containing it (case-insensitive); views: any of front, back, side.
// Run it under node tools/browser-lock.cjs run <pass> --, or on the laptop: remote-test --pull <dir> node tools/pose-sheet.cjs ...
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const [id, out, filter = '', viewArg = 'side,front', tileArg = '260'] = process.argv.slice(2);
if (!id || !out) { console.error('usage: node tools/pose-sheet.cjs <modelId> <out.jpg> [filter] [views] [tile]'); process.exit(2); }
const edge = process.platform === 'win32';
(async () => {
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch(edge ? { channel: 'msedge', headless: true } : { headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 2400, height: 900 } });
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0 })));
    await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`);
    await page.waitForFunction(() => window.__arenaReady && typeof MODELLAB !== 'undefined', null, { timeout: 180000 });
    await page.evaluate(id => MODELLAB.open(id), id);
    await page.waitForTimeout(1500);
    const url = await page.evaluate(async ({ id, filter, views, tile }) => {
      const VI = { front: 0, back: 1, side: 2 };
      const def = ENEMY_DEFS.find(d => d.model === id);
      const lab = [...document.querySelectorAll('canvas')].pop();   // the lab's own, appended last
      const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      // Grab a view right after the lab's own render, in the same frame (no preserveDrawingBuffer needed).
      const grab = () => new Promise(r => requestAnimationFrame(() => {
        const all = document.createElement('canvas'); all.width = lab.width; all.height = lab.height;
        all.getContext('2d').drawImage(lab, 0, 0); r(all);
      }));
      const rows = [];
      const shoot = async (label, name, tt) => { MODELLAB.pose(name, tt); await frame(); await frame(); return { label, img: await grab() }; };
      rows.push({ name: 'idle', shots: [await shoot('idle', 'idle', 0.5)] });
      for (const a of def.attacks) {
        if (filter && !a.name.toLowerCase().includes(filter.toLowerCase())) continue;
        const shots = []; let t = 0;
        for (let i = 0; i < a.hits.length; i++) {
          const h = a.hits[i];
          shots.push(await shoot(`${i + 1} tell`, a.name, t + h.startup * 0.96));
          shots.push(await shoot(`${i + 1} strike`, a.name, t + h.startup + h.active * 0.9));
          t += h.startup + h.active + (h.follow || 0);
        }
        rows.push({ name: a.name, shots });
      }
      MODELLAB.pose(null);
      const cols = Math.max(...rows.map(r => r.shots.length)) * views.length, th = Math.round(tile * 1.5);
      const S = document.createElement('canvas'); S.width = 150 + cols * tile; S.height = rows.length * th;
      const g = S.getContext('2d'); g.fillStyle = '#0d0c0f'; g.fillRect(0, 0, S.width, S.height); g.font = '13px monospace';
      rows.forEach((r, y) => {
        g.fillStyle = '#e0d8c4'; r.name.split(', ').forEach((s, k) => g.fillText(s, 6, y * th + 20 + k * 16));
        let x = 150;
        for (const s of r.shots) for (const v of views) {
          const W = s.img.width, H = s.img.height, w = W / 4, sx = VI[v] * w;
          g.drawImage(s.img, sx, 0, w, H, x, y * th, tile, th);
          g.fillStyle = '#e0d8c4'; g.fillText(`${s.label} ${v}`, x + 4, y * th + th - 6); x += tile;
        }
      });
      return S.toDataURL('image/jpeg', 0.85);
    }, { id, filter, views: viewArg.split(','), tile: +tileArg });
    fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
    if (errors.length) { console.log('page errors:\n  ' + errors.join('\n  ')); process.exitCode = 1; }
    console.log(out);
  } finally { await browser.close(); await app.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
