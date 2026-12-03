#!/usr/bin/env node
// A boss turned round at the game's camera (pass 261, PLAN S4b: "one fresh judge on a game-camera turnaround beside his
// card", the cheapest form of a new boss model): a Practice duel, every body frozen mid-idle, the player at fighting
// distance with the camera behind them, the boss turned to face the camera, then his left, his back and his right; the
// four frames tiled beside the world card into one JPEG (ffmpeg on PATH). It also prints his height and where his
// bones stand (m, his frame: side, up, forward), for fitting a grip's `at`.
//   node tools/browser-lock.cjs run <pass> -- node tools/boss-turnaround.cjs <bossId> <card.png> <out.jpg>   (DIST=<m>: the player that far off; PHASE=<n>: his n-th phase, 0 the first)
// One headless Edge, closed at the end.
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const [boss, card, out] = process.argv.slice(2);
if (!boss || !card || !out) { console.error('usage: node tools/boss-turnaround.cjs <bossId> <card.png> <out.jpg>'); process.exit(2); }
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'turn-'));
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 720 } });
    page.on('pageerror', e => console.log('page error', e.message.slice(0, 200)));
    await page.addInitScript(() => { localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
      localStorage.setItem('combat-arena-3d.controlsTips', '9'); });
    await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`);
    await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.evaluate(() => document.getElementById('publicLobby')?.classList.add('hidden'));
    await page.addStyleTag({ content: '#fpsCounter{display:none!important} #hud{display:none!important}' });
    await page.evaluate(id => Game.startFight(id), boss);
    if (process.env.PHASE) await page.evaluate(i => { Game.enemies[0].enterPhase(i); }, Number(process.env.PHASE));   // PHASE=<n>: in his n-th phase (0 the first)
    await page.waitForFunction(() => Game.player && Game.loading <= 0, null, { timeout: 120000 });
    await page.waitForTimeout(500);
    const turns = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
    for (const [i, turn] of turns.entries()) {
      await page.evaluate(([turn, dist]) => {
        const e = Game.enemies[0], p = Game.player, d = dist || 4 + (e.def.scale || 1) * 2.5;   // DIST=<m>: a human-size boss is fought closer
        for (const o of Game.enemies) o.step = function (dt) { this.stateTime += dt; };
        p.x = e.x; p.z = e.z + d; p.yaw = Math.PI; if (Game.cam) Game.cam.yaw = p.yaw; Game.setLock?.(null); p.rig.root.visible = false;
        e.yaw = turn;   // 0: he faces the player
      }, [turn, Number(process.env.DIST) || 0]);
      await page.waitForTimeout(1200);
      await page.screenshot({ path: path.join(tmp, `t${i}.png`) });
    }
    await page.evaluate(() => { Game.enemies[0].yaw = 0; }); await page.waitForTimeout(300);   // drawn once turned, so the rig has turned too
    const m = await page.evaluate(() => {
      const e = Game.enemies[0], r = e.rig; r.root.updateMatrixWorld(true);
      const v = new THREE.Vector3(), here = o => { o.getWorldPosition(v); const dx = v.x - e.x, dz = v.z - e.z, s = Math.sin(e.yaw), c = Math.cos(e.yaw);
        return [dx * c - dz * s, v.y - e.y, dx * s + dz * c].map(n => +n.toFixed(2)); };
      const box = new THREE.Box3().setFromObject(r.root);
      return { height: +(box.max.y - e.y).toFixed(2), head: here(r.head), elbowL: here(r.elbowL), weapon: here(r.weapon) };
    });
    console.log(JSON.stringify(m));
  } finally { await browser.close(); app.server.close(); }
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', card, ...[0, 1, 2, 3].flatMap(i => ['-i', path.join(tmp, `t${i}.png`)]),
    '-filter_complex', '[0]scale=-1:720[c];[1][2][3][4]xstack=inputs=4:layout=0_0|w0_0|0_h0|w0_h0,scale=-1:720[g];[c][g]hstack=inputs=2', '-q:v', '3', out]);
  console.log('wrote', out);
})().catch(e => { console.error(e); process.exit(1); });
