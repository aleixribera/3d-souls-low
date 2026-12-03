'use strict';
// The screen the moment a heavy blow lands on the player (pass 227: a reader of the phone clip saw a full-screen red
// wash). A Practice fight on Normal, a real `strike` event onto the player of `DMG` of its bar (0.45: the hurt edge at full), a frame 60 ms later at each
// size, beside one just before it; measured: `washed`, the share of the screen whose red over green rose by more than a
// third with the blow, and `middle`, that share in the middle third (width and height), where the fight is.
// Camera motion off (the blow's kick would move the picture between the two). Saves <outDir>/hurt-<w>x<h>.png.
//
//   node tools/hurt-frame.cjs [bossId=varn] [outDir=.scratch/hurt]   env: SIZES=844x390,1280x720 DMG=0.45
// For a before/after, run it from a checkout of the old commit (it serves the tree it sits in). One headless Edge, closed
// at the end; run it through `node tools/browser-lock.cjs run <pass> -- ...`.
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const [BOSS = 'varn', outDir = '.scratch/hurt'] = process.argv.slice(2);
const SIZES = (process.env.SIZES || '844x390,1280x720').split(',').map(s => s.split('x').map(Number)), DMG = +(process.env.DMG || 0.45);

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const [W, H] of SIZES) {
      const page = await browser.newPage({ viewport: { width: W, height: H } });
      await page.addInitScript(() => localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false, cameraMotion: false })));
      await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
      await page.evaluate(() => document.getElementById('publicLobby')?.classList.add('hidden'));
      await page.evaluate(id => Game.startFight(id), BOSS);
      await page.waitForFunction(() => Game.player && Game.loading <= 0, null, { timeout: 120000 });
      await page.evaluate(() => { const p = Game.player; p.takeHit = () => {}; for (const e of Game.enemies) e.step = function (dt) { this.stateTime += dt; }; });
      await page.waitForTimeout(1500);
      await page.evaluate(() => document.getElementById('controlsTips')?.remove());
      const pre = await page.screenshot({ type: 'png' });
      await page.evaluate(dmg => { const p = Game.player, e = Game.enemies[0];
        events.emit('strike', { attacker: e, target: p, strike: { damage: dmg * p.maxHp }, at: { x: p.x, y: p.y + 1.2, z: p.z }, blocked: false }); }, DMG);
      await page.waitForTimeout(60);
      const file = path.join(outDir, `hurt-${W}x${H}.png`), buf = await page.screenshot({ type: 'png' });
      fs.writeFileSync(file, buf);
      const m = await page.evaluate(async ([b0, b1]) => {
        const read = async b64 => { const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
          const c = new OffscreenCanvas(img.width, img.height), g = c.getContext('2d'); g.drawImage(img, 0, 0); return g.getImageData(0, 0, img.width, img.height); };
        const A = await read(b0), B = await read(b1), w = A.width, h = A.height; let all = 0, mid = 0, nm = 0;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, inMid = x > w / 3 && x < 2 * w / 3 && y > h / 3 && y < 2 * h / 3;
          const up = (B.data[i] + 4) / (B.data[i + 1] + 4) > 1.33 * (A.data[i] + 4) / (A.data[i + 1] + 4);
          if (up) { all++; if (inMid) mid++; } if (inMid) nm++; }
        return { washed: +(all / (w * h)).toFixed(3), middle: +(mid / nm).toFixed(3) };
      }, [pre.toString('base64'), buf.toString('base64')]);
      console.log(`${W}x${H}: washed ${m.washed}, middle ${m.middle}  ${file}`);
      await page.close();
    }
  } finally { await browser.close(); app.server.close(); app.close?.(); }
})().catch(e => { console.error(e); process.exit(1); });
