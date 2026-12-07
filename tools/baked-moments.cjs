'use strict';
// Which baked packs (assets/baked/<file>.bin) each moment of the game builds models from: the boot to the title, then
// each Story level and each Boss Rush boss entered alone. Read it to decide what the page fetches before the game starts
// and what a level waits for (src/game/baked/packs.js).   node tools/baked-moments.cjs [--json out.json] [--write]
// --write: the boot's packs become src/game/baked/boot.js (BAKED_BOOT), the set the page fetches before the game starts.
// Run it after a change that builds a new model while the game loads or on the title.
const path = require('node:path'), fs = require('node:fs');
const { chromium } = require('../tests/browser.cjs');

(async () => {
  const vite = await (await import('vite')).createServer({ configFile: path.join(__dirname, '..', 'vite.config.mts'), logLevel: 'error',
    server: { host: '127.0.0.1', port: 0, hmr: false, ws: false, watch: null } });
  await vite.listen();
  const browser = await chromium.launch({ channel: process.platform === 'win32' ? 'msedge' : undefined, headless: true });
  const out = {};
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.addInitScript(() => localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'bare', volume: 0 })));
    await page.goto(new URL('combat-arena-3d.html', vite.resolvedUrls.local[0]).href);
    await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.waitForTimeout(1500);   // the title scene's first frames
    out.boot = await page.evaluate(() => window.__bakedUsed());
    let seen = new Set(out.boot);
    const moments = await page.evaluate(() => [...STORY_LEVELS.map(l => ['level', l.id]), ...ENEMY_DEFS.filter(d => isBossDef(d)).map(d => ['boss', d.id])]);
    for (const [kind, id] of moments) {
      await page.evaluate(([k, i]) => { Game.manualClock = true; if (k === 'level') Game.startLevel(i); else Game.startFight(i); for (let n = 0; n < 30; n++) Game.render(0, 1 / 60); }, [kind, id]).catch(e => console.error(kind, id, e.message));
      const now = await page.evaluate(() => window.__bakedUsed());
      out[`${kind}:${id}`] = now.filter(f => !seen.has(f));
      seen = new Set([...seen, ...now]);
    }
    const all = [...new Set(Object.values(require('./baked-format.cjs').readIndex().meshes).map(B => B.f))];
    out.never = all.filter(f => !seen.has(f)).sort();
  } finally { await browser.close(); await vite.close(); }
  for (const [k, v] of Object.entries(out)) console.log(`${k.padEnd(28)} ${v.join(' ')}`);
  if (process.argv.includes('--write')) {
    const file = path.join(__dirname, '..', 'src', 'game', 'baked', 'boot.js');
    fs.writeFileSync(file, `// The baked packs the game builds models from while it loads and on the title: the page fetches these before the
// game starts and the rest behind the title (src/main.ts). Written by tools/baked-moments.cjs --write: do not edit.
export const BAKED_BOOT = ${JSON.stringify(out.boot)};
`);
    console.log(`wrote ${path.relative(process.cwd(), file)} (${out.boot.length} packs)`);
  }
  const j = process.argv.indexOf('--json'); if (j > 0) fs.writeFileSync(process.argv[j + 1], JSON.stringify(out, null, 1));
})().catch(e => { console.error(e); process.exit(1); });
