'use strict';
// A ring boss's entrance and his song on the real page (finish-line row 13): the built game, the player put at the
// Shallows boss's fort, frames through the entrance (bars, the camera on him, his card) and after it, and what the
// music plays at each. Needs `npm run build` first.
//   node tools/bench/ow-entrance-page.cjs [--out .scratch/ow-entrance] [--skip]
// --skip presses a key one second in, to see the entrance end there. Writes <out>/report.json and <out>/*.jpg.
const fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const { createServer } = require('../../server/index.cjs');
const root = path.resolve(__dirname, '../..');
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const out = path.resolve(root, opt('out', '.scratch/ow-entrance')), SKIP = args.includes('--skip');

(async () => {
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  if (!fs.existsSync(path.join(root, 'dist/open-world.html'))) throw new Error('npm run build first');
  const app = createServer({ replayDir: null });
  await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const browser = await chromium.launch({ executablePath: process.env.ARENA_CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const report = { errors: [], frames: [], entrance: null, cam: null };
  try {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
    page.on('pageerror', e => report.errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') report.errors.push(m.text()); });
    await page.goto(`${base}/open-world.html?fresh`);
    await page.waitForFunction(() => window.__ow && window.__ow.ready, null, { timeout: 120000 });
    await page.keyboard.press('Shift');   // the first key starts the audio
    const shot = async label => {
      const file = `${String(report.frames.length).padStart(2, '0')}-${label}.jpg`;
      await page.screenshot({ path: path.join(out, file), type: 'jpeg', quality: 75 });
      report.frames.push({ file, label, music: await page.evaluate(() => window.__ow.music()), entrance: await page.evaluate(() => ({ on: window.__ow.entrance.on, t: +window.__ow.entrance.t.toFixed(2), dur: window.__ow.entrance.dur })) });
    };
    await page.waitForTimeout(1500); await shot('start');
    await page.evaluate(() => window.__ow.teleport('grimhold'));   // the island loads at its dock first
    await page.waitForFunction(() => window.__ow.island === 'grimhold', null, { timeout: 60000 }); await page.waitForTimeout(6000);
    await page.evaluate(() => window.__ow.teleport('grimhold', 'fort'));
    await page.waitForFunction(() => window.__ow.entrance.on, null, { timeout: 60000 });
    const began = Date.now();
    await page.waitForTimeout(400); await shot('entrance-in');
    if (SKIP) { await page.waitForTimeout(600); await page.keyboard.press('KeyJ'); await page.waitForTimeout(150); await shot('skipped'); }
    else { await page.waitForTimeout(1200); await shot('entrance-mid'); }
    await page.waitForFunction(() => !window.__ow.entrance.on, null, { timeout: 10000 });
    report.entrance = { seconds: (Date.now() - began) / 1000, skipped: await page.evaluate(() => window.__ow.entrance.skipped) };
    await page.waitForTimeout(800); await shot('fight');
    await page.waitForTimeout(2500); await shot('fight-later');
    report.cam = await page.evaluate(() => ({ maxJump: window.__ow.cam.maxJump, blocked: window.__ow.cam.blocked, frames: window.__ow.cam.frames }));
  } finally { await browser.close(); app.server.close(); }
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ errors: report.errors.length, entrance: report.entrance, cam: report.cam, music: report.frames.map(f => `${f.label}: ${f.music.cue} (${f.music.state})`) }, null, 1));
})().catch(e => { console.error(e); process.exit(1); });
