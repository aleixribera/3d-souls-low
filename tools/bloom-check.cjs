'use strict';
// Does a boss's own light wash out his body? (PLAN Now 5c, pass 185: 3 of 5 judges said the Pillager Captain's swing
// bloom whited out his whole body.) A Practice fight seen from the player's camera, as `tools/scorecard-frames.cjs fights`
// takes it: the player unkillable, the boss past his phase change (default), then a frame every `EVERY` ms for `SECS` s.
// Each frame: the boss's body box on screen (his feet to his head, his width; the weapon's reach left out), and in it the
// share of "washed" pixels (luminance over WASH: the bloom's flat white and yellow). Prints the worst frames
// and saves them to <outDir>/bloom-<boss>-<n>.jpg. Exit 1 when a frame outside a blow's active moment (his wind-ups, the
// tells) passes MAX, or a blow's flash stays over MAX for more than FLASH s (VISION: effects never cover a wind-up).
//
//   node tools/bloom-check.cjs [bossId=pillagerCaptain] [outDir=.scratch/bloom]
//   env: SECS=24 EVERY=150 MAX=0.2 FLASH=0.3 PHASE=1 (0: the first phase) STYLE=<id>
// One headless Edge, closed at the end; idle priority. Run it through `node tools/browser-lock.cjs run <pass> -- ...`.
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const [BOSS = 'pillagerCaptain', outDir = '.scratch/bloom'] = process.argv.slice(2);
const SECS = +(process.env.SECS || 24), EVERY = +(process.env.EVERY || 150), MAX = +(process.env.MAX || 0.2);
const PHASE = process.env.PHASE !== '0', STYLE = process.env.STYLE ? `?style=${encodeURIComponent(process.env.STYLE)}` : '';
const WASH = 0.8, FLASH = +(process.env.FLASH || 0.3);

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html${STYLE}#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
    await page.addInitScript(() => localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false })));
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.evaluate(() => document.getElementById('publicLobby')?.classList.add('hidden'));
    await page.addStyleTag({ content: '#fpsCounter{display:none!important}' });
    await page.evaluate(id => Game.startFight(id), BOSS);
    await page.waitForFunction(() => Game.player && Game.loading <= 0, null, { timeout: 120000 });
    await page.evaluate(() => { Game.worldWaiting = false; const p = Game.player; p.maxHp = p.hp = 1e7; Game.setLock?.(Game.enemies[0]); });
    await page.waitForTimeout(3000);
    if (PHASE) await page.evaluate(() => { for (const e of Game.enemies) if (e.alive() && e.def.phases) { e.hp = e.def.hp * 0.4; e.checkPhaseAt?.(); } });
    // A decoder for the screenshots, in the page (no image library in node_modules).
    const measure = buf => page.evaluate(async ([b64, WASH]) => {
      const e = Game.enemies[0]; if (!e || !e.alive()) return null;
      const sc = e.def.scale || 1, r = (e.def.radius || 0.5) * 0.9, h = 1.85 * sc, y0 = e.y || 0;
      let x0 = 1, x1 = -1, ya = 1, yb = -1; const v = new THREE.Vector3();
      for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) for (const dy of [0.1, h]) {
        v.set(e.x + dx, y0 + dy, e.z + dz).project(camera);
        x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); ya = Math.min(ya, v.y); yb = Math.max(yb, v.y);
      }
      const img = new Image(); img.src = 'data:image/jpeg;base64,' + b64; await img.decode();
      const W = img.width, H = img.height, c = new OffscreenCanvas(W, H), g = c.getContext('2d'); g.drawImage(img, 0, 0);
      const px = Math.max(0, Math.floor((x0 + 1) / 2 * W)), qx = Math.min(W, Math.ceil((x1 + 1) / 2 * W));
      const py = Math.max(0, Math.floor((1 - yb) / 2 * H)), qy = Math.min(H, Math.ceil((1 - ya) / 2 * H));
      if (qx - px < 4 || qy - py < 4) return null;
      const d = g.getImageData(px, py, qx - px, qy - py).data; let n = 0, washed = 0;
      for (let i = 0; i < d.length; i += 4) {
        const R = d[i] / 255, G = d[i + 1] / 255, B = d[i + 2] / 255, L = 0.2126 * R + 0.7152 * G + 0.0722 * B;
        n++; if (L > WASH) washed++;
      }
      return { washed: washed / n, box: [px, py, qx, qy], state: e.state, attack: e.attack?.id || '', t: +e.stateTime.toFixed(2) };
    }, [buf.toString('base64'), WASH]);
    const rows = [];
    for (let t = 0; t < SECS * 1000; t += EVERY) {
      await page.evaluate(() => { Game.player.hp = Game.player.maxHp; });
      const buf = await page.screenshot({ type: 'jpeg', quality: 70 });
      const m = await measure(buf); if (m) rows.push({ ...m, buf, at: Date.now() });
      await page.waitForTimeout(EVERY);
    }
    let streak = 0, from = null;   // the longest run of washed frames, in s (a blow's flash may wash him only briefly)
    for (const r of rows) { if (r.washed > MAX) { from = from ?? r.at; streak = Math.max(streak, (r.at - from) / 1000 + EVERY / 1000); } else from = null; }
    const tells = rows.filter(r => r.state !== 'active').reduce((m, r) => Math.max(m, r.washed), 0);
    rows.sort((a, b) => b.washed - a.washed);
    rows.slice(0, 4).forEach((r, i) => fs.writeFileSync(path.join(outDir, `bloom-${BOSS}-${i}.jpg`), r.buf));
    const share = rows.map(r => r.washed), mean = share.reduce((a, b) => a + b, 0) / Math.max(1, share.length);
    console.log(`${BOSS}: ${rows.length} frames, washed share of his body: worst ${(share[0] * 100).toFixed(1)}%, mean ${(mean * 100).toFixed(1)}% (max ${MAX * 100}%); outside a blow's active moment ${(tells * 100).toFixed(1)}%; longest wash ${streak.toFixed(2)} s (max ${FLASH} s)`);
    for (const r of rows.slice(0, 6)) console.log(`  ${(r.washed * 100).toFixed(1)}%  ${r.state} ${r.attack} t=${r.t}`);
    if (errors.length) console.log('page errors:\n' + [...new Set(errors)].slice(0, 6).join('\n'));
    if (!rows.length || tells > MAX || streak > FLASH || errors.length) process.exitCode = 1;
    await page.close();
  } finally { await browser.close(); app.server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
