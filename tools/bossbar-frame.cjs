#!/usr/bin/env node
// The boss bar against a boss up close (pass 261, BACKLOG: the Antlered Hunger's antlers and hats covered the bar when it
// stood close). A Practice duel, the player 2.5 m before the boss (scaled), locked on, every body frozen mid-idle, filmed
// with the HUD at desktop and phone size. It prints whether the boss's drawn figure reaches up into the bar's box on
// screen (projected vertex tops) and whether the bar's backing plate is opaque there, so the bar always reads.
//   node tools/browser-lock.cjs run <pass> -- node tools/bossbar-frame.cjs [bossId=antlered] [outDir=docs/scorecard/now]
// One headless Edge, closed at the end.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const [boss = 'antlered', outDir = 'docs/scorecard/now'] = process.argv.slice(2);
(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  let bad = 0;
  try {
    for (const [w, h, tag] of [[1280, 720, 'desktop'], [844, 390, 'phone']]) {
      const page = await browser.newPage({ viewport: { width: w, height: h } });
      page.on('pageerror', e => console.log('page error', e.message.slice(0, 200)));
      await page.addInitScript(() => { localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
        localStorage.setItem('combat-arena-3d.controlsTips', '9'); });
      await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`);
      await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
      await page.evaluate(() => document.getElementById('publicLobby')?.classList.add('hidden'));
      await page.addStyleTag({ content: '#fpsCounter{display:none!important}' });
      await page.evaluate(id => Game.startFight(id), boss);
      await page.waitForFunction(() => Game.player && Game.loading <= 0, null, { timeout: 120000 });
      await page.waitForTimeout(500);
      await page.evaluate(() => {
        const e = Game.enemies[0], p = Game.player, d = 2.5 * Math.max(1, (e.def.scale || 1) / 2);
        for (const o of Game.enemies) o.step = function (dt) { this.stateTime += dt; };
        const yaw = e.yaw ?? 0; p.x = e.x + Math.sin(yaw) * d; p.z = e.z + Math.cos(yaw) * d;
        p.yaw = Math.atan2(e.x - p.x, e.z - p.z); if (Game.cam) Game.cam.yaw = p.yaw; Game.setLock?.(e);
        hud.healingTipState = 'done';
      });
      await page.waitForTimeout(2200);
      // How high on screen the boss's figure reaches, and the bar's box (its name and bar, and the plate behind them)
      const m = await page.evaluate(() => {
        const e = Game.enemies[0], cam = camera, v = new THREE.Vector3();
        let top = Infinity, xs = [Infinity, -Infinity];
        const root = e.rig?.root || e.rig?.group;
        root?.updateMatrixWorld(true);
        root?.traverse(o => {
          if (!o.isMesh || !o.visible || !o.geometry?.attributes?.position) return;
          const P = o.geometry.attributes.position, step = Math.max(1, Math.floor(P.count / 300));
          for (let i = 0; i < P.count; i += step) {
            v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld).project(cam);
            if (v.z > 1 || v.z < -1) continue;
            const y = (1 - v.y) / 2 * innerHeight, x = (v.x + 1) / 2 * innerWidth;
            if (y < top) top = y;
            if (y < 140) { xs[0] = Math.min(xs[0], x); xs[1] = Math.max(xs[1], x); }
          }
        });
        const bar = document.getElementById('eBars'), r = bar.getBoundingClientRect(), plate = getComputedStyle(bar, '::before');
        return { top: Math.round(top), bar: [r.left, r.top, r.right, r.bottom].map(Math.round), plate: plate.backgroundColor, shown: !bar.classList.contains('hidden') };
      });
      const reaches = m.top < m.bar[3];
      const alpha = +(m.plate.match(/rgba?\(([^)]+)\)/)?.[1].split(',')[3] ?? 1);
      console.log(`${tag}: figure top ${m.top}px, bar box ${m.bar.join(',')}, shown ${m.shown}, the figure ${reaches ? 'reaches into' : 'stays below'} the bar's box; plate ${m.plate}`);
      if (!m.shown || (reaches && !(alpha >= 0.8))) bad++;
      await page.screenshot({ path: path.join(outDir, `bossbar-${boss}-${tag}.jpg`), type: 'jpeg', quality: 70 });
      await page.close();
    }
  } finally { await browser.close(); app.server.close(); }
  if (bad) { console.log('FAIL: the bar is hidden, or a figure reaches it with nothing opaque behind it'); process.exitCode = 1; }
})().catch(e => { console.error(e); process.exit(1); });
