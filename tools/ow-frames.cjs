'use strict';
// Frames of the Open World for Aleix to judge the look (goal 1's build note): sailing from the start, then each island
// from its landing and in a fight at its first camp (Grimhold: its fort), the test bot playing. Seeded and fresh, so the
// same build gives the same places. Needs `npm run build` first.
//   node tools/ow-frames.cjs [--out docs/open-world/frames] [--software]
const fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const { createServer } = require('../server/index.cjs');
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const root = path.resolve(__dirname, '..'), out = path.resolve(root, opt('out', 'docs/open-world/frames'));
const GL = args.includes('--software') ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--enable-gpu', '--ignore-gpu-blocklist'];

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const app = createServer({ replayDir: null });
  await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ args: GL, executablePath: process.env.ARENA_CHROMIUM || undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://127.0.0.1:${app.server.address().port}/open-world.html?fresh`);
    await page.waitForFunction(() => window.__ow && window.__ow.ready, null, { timeout: 60000 });
    const shot = async name => { await page.screenshot({ path: path.join(out, name + '.jpg'), type: 'jpeg', quality: 82 }); console.log('  ' + name); };
    await page.waitForTimeout(1500);
    await shot('0-start');
    // up the path from the pier on Firstlight Isle (hand-made, goal 6), then back aboard
    await page.keyboard.down('KeyW'); await page.waitForTimeout(3500); await page.keyboard.up('KeyW'); await page.waitForTimeout(600);
    await shot('0-start-inland');
    await page.evaluate(() => window.__ow.teleport('start')); await page.waitForTimeout(1200);
    await page.keyboard.press('KeyT'); await page.waitForTimeout(400);
    await page.keyboard.down('KeyW'); await page.waitForTimeout(9000); await page.keyboard.up('KeyW');
    await shot('0-sailing');
    for (const [id, poi] of [['palmrest', 'camp'], ['thornkey', 'camp'], ['grimhold', 'fort']]) {
      await page.evaluate(id => window.__ow.teleport(id), id); await page.waitForTimeout(2500);
      await page.keyboard.down('KeyW'); await page.waitForTimeout(2500); await page.keyboard.up('KeyW'); await page.waitForTimeout(1200);
      await shot(`${id}-landing`);
      await page.evaluate(([id, poi]) => { window.__ow.teleport(id, poi); window.__ow.bot(true); }, [id, poi]);
      await page.waitForTimeout(2200);
      await shot(`${id}-fight`);
      await page.evaluate(() => window.__ow.bot(false));
    }
    // the Ash Belt (goal 4): the storm that walls it off, seen from the Shallows, then its boss island
    await page.evaluate(() => window.__ow.sailAt(-1600, 2150, Math.atan2(-2900, 3900))); await page.waitForTimeout(800);
    await page.keyboard.down('KeyW'); await page.waitForTimeout(5000); await page.keyboard.up('KeyW');
    await shot('ring-storm');
    for (const [id, poi] of [['blackspire', 'fort'], ['ashbelt-0', 'camp']]) {
      await page.evaluate(id => window.__ow.teleport(id), id); await page.waitForTimeout(2500);
      await page.keyboard.down('KeyW'); await page.waitForTimeout(2500); await page.keyboard.up('KeyW'); await page.waitForTimeout(1200);
      await shot(`${id}-landing`);
      await page.evaluate(([id, poi]) => { window.__ow.teleport(id, poi); window.__ow.bot(true); }, [id, poi]);
      await page.waitForTimeout(2200);
      await shot(`${id}-fight`);
      await page.evaluate(() => window.__ow.bot(false));
    }
    if (errors.length) { console.error(errors); process.exitCode = 1; }
  } finally { await browser.close(); app.server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
