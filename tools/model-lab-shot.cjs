'use strict';
// The model lab's four views (js/model-lab.js: front, back, side, a silhouette) of one model, as the game draws it, to a
// PNG: the look a judge compares with its world card (pass 242, PLAN S4).
//   node tools/browser-lock.cjs run <pass> -- node tools/model-lab-shot.cjs <modelId> <out.png> [width=1600] [height=900]
// One headless Edge, closed at the end; idle priority.
require('../tests/low-priority.cjs');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const [id, out, w = '1600', h = '900'] = process.argv.slice(2);
if (!id || !out) { console.error('usage: node tools/model-lab-shot.cjs <modelId> <out.png> [width] [height]'); process.exit(2); }
(async () => {
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: +w, height: +h } });
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0 })));
    await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`);
    await page.waitForFunction(() => window.__arenaReady && typeof MODELLAB !== 'undefined', null, { timeout: 180000 });
    await page.evaluate(id => MODELLAB.open(id), id);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: out });
    if (errors.length) { console.log('page errors:\n  ' + errors.join('\n  ')); process.exitCode = 1; }
    console.log(out);
  } finally { await browser.close(); await app.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
