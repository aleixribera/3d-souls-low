'use strict';
// Close frames of an Open World fight, the test bot playing, for judging how fights read: a burst of frames at one camp.
// Needs `npm run build` first.
//   node tools/ow-fight-shots.cjs [--out dir] [--island palmrest] [--poi camp] [--n 8] [--every 350] [--software]
const fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const { createServer } = require('../server/index.cjs');
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const root = path.resolve(__dirname, '..'), out = path.resolve(root, opt('out', 'reports/ow-fight'));
const GL = args.includes('--software') ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--enable-gpu', '--ignore-gpu-blocklist'];

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const app = createServer({ replayDir: null });
  await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ args: GL, executablePath: process.env.ARENA_CHROMIUM || undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(`http://127.0.0.1:${app.server.address().port}/open-world.html?fresh`);
    await page.waitForFunction(() => window.__ow && window.__ow.ready, null, { timeout: 60000 });
    const island = opt('island', 'palmrest'), poi = opt('poi', 'camp');
    await page.evaluate(id => window.__ow.teleport(id), island); await page.waitForTimeout(Number(opt('land', 2500)));
    await page.evaluate(([id, poi]) => { window.__ow.teleport(id, poi); window.__ow.bot(true); }, [island, poi]);
    await page.waitForTimeout(Number(opt('wait', 1800)));
    const n = Number(opt('n', 8)), every = Number(opt('every', 350));
    for (let i = 0; i < n; i++) {
      await page.screenshot({ path: path.join(out, `${island}-${String(i).padStart(2, '0')}.jpg`), type: 'jpeg', quality: 85 });
      await page.waitForTimeout(every);
    }
    const fps = await page.evaluate(() => { const f = window.__ow.frames.slice(-120); return f.length ? 1000 / (f.reduce((a, b) => a + b, 0) / f.length) : 0; });
    console.log(`${n} frames in ${out} (${fps.toFixed(0)} fps here)`);
    if (errors.length) { console.error(errors); process.exitCode = 1; }
  } finally { await browser.close(); app.server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
