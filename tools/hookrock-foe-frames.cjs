'use strict';
// Hook Rock's foes at the game camera (pass 380): `lineup`, one of each kind beside Big Bertil in his yard, the player
// 10 m back; and each kind in its own fight on the island (`fights`), the player at the fight's way in, the foes at their
// posts. Frames: docs/scorecard/now/hookrock-foes-<name>.jpg (one latest frame each; Normal graphics, 1280x720).
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/hookrock-foe-frames.cjs [--phone]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const phone = process.argv.includes('--phone'), tag = phone ? '-phone' : '';
const out = path.join(__dirname, '..', 'docs', 'scorecard', 'now');
// each kind's own fight: [spot, the kind's foe] (js/levels/hookrock-foes.js)
const FIGHTS = [['cells', 'hrBolter'], ['flood', 'hrChainGang'], ['stair', 'hrHound'], ['gallery-end', 'hrTurnkey'], ['laundry', 'hrTrusty'], ['light-foot', 'hrTurnkey']];

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ ...(process.platform === 'win32' ? { channel: 'msedge' } : {}), headless: true });
  const errors = [];
  const ctx = await browser.newContext(phone ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }
    : { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(e.message.slice(0, 300)));
  page.on('console', m => { if (m.type() === 'error' || (m.type() === 'warning' && /triangles/.test(m.text()))) errors.push(m.text().slice(0, 300)); });
  let code = 0;
  try {
    await page.addInitScript(() => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ v: 3, graphics: 'normal', volume: 0, lessons: false, fpsCounter: false }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
      localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
      localStorage.removeItem('combatArena.storyRun');
    });
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); storyRun.draft('hookrock'); });
    await page.waitForFunction(() => Game.level && Game.level.id === 'hookrock' && Game.player && Game.loading <= 0 && !Game.pendingLoad, null, { timeout: 90000 });
    await page.addStyleTag({ content: '#storyCut,#lesson,#help,#controlsTips{display:none!important}' });
    await page.evaluate(() => { storyCutscene.stop(); Game.worldWaiting = false; const p = Game.player; p.maxHp = p.hp = 1e7; for (const e of Game.enemies) e.notice = 0; });
    const shot = async name => { await page.screenshot({ path: path.join(out, `hookrock-foes-${name}${tag}.jpg`), type: 'jpeg', quality: 88 }); console.log(`  ${name}`); };
    // Stand the player at (x, z) facing (lx, lz), the camera behind him; hold `hold` ms with the world running
    const stand = (x, z, lx, lz) => page.evaluate(([x, z, lx, lz]) => { const p = Game.player, yaw = Math.atan2(lx - x, lz - z);
      p.x = p.px = x; p.z = p.pz = z; p.y = p.py = world.floorY(x, z, 200); p.yaw = p.pyaw = yaw; p.vx = p.vz = 0;
      Game.cam.yaw = yaw; Game.updateCamera(0, true); storyCutscene.stop(); }, [x, z, lx, lz]);

    // ---- the line-up: one of each kind in a row in Bertil's yard, Bertil behind them ----------------------------------
    const ids = ['hrBolter', 'hrTurnkey', 'hrChainGang', 'hrHound', 'hrTrusty'];
    const missing = await page.evaluate(ids => {
      const B = Game.enemies.find(e => e.def.id === 'giant'), gap = [0, 2.9, 3.3, 3.3, 3.1];
      let x = -6.0;
      window.__lineup = ids.map((id, i) => { x += gap[i]; const y = world.floorY(x, 36, 200);
        const e = new Enemy(ENEMY_BY_ID[id], { x, y, z: 36, yaw: Math.PI, behavior: 'gated', notice: 0 }); e.offstage = true; Game.enemies.push(e); return [e, x, 36]; });   // offstage: drawn, never asleep, never acting (Game.sleeps)
      if (B) { B.x = B.px = 2; B.z = B.pz = 50; B.y = B.py = world.floorY(2, 50, 200); B.yaw = B.pyaw = Math.PI; B.notice = 0; }
      return B ? [] : ['giant'];
    }, ids);
    if (missing.length) throw new Error('not in the level: ' + missing.join(', '));
    await stand(0.3, 26.5, 0.3, 37);
    for (let i = 0; i < 25; i++) { await page.waitForTimeout(200); await page.evaluate(() => { for (const [e, x, z] of window.__lineup) { e.x = e.px = x; e.z = e.pz = z; e.yaw = e.pyaw = Math.PI; } }); }
    await stand(0.3, 26.5, 0.3, 37); await page.waitForTimeout(120);
    await shot('lineup');
    // (pass 383) each figure's reach at rest, as tools/glitch-sweep.cjs measures a press: its farthest drawn vertex ahead
    // of its centre within 0.3 m to the side and 0.2-1.5 m up (the player's chest band), against its bodyRadius
    console.log(await page.evaluate(() => window.__lineup.map(([e]) => { const v = new THREE.Vector3(), fx = Math.sin(e.yaw), fz = Math.cos(e.yaw); let reach = 0;
      e.rig.root.updateMatrixWorld(true);
      e.rig.root.traverse(o => { if (!o.isMesh || !o.geometry?.attributes?.position || o.material?.isMeshBasicMaterial || (e.rig.weaponMeshes || []).includes(o)) return; const n = o.geometry.attributes.position.count;
        for (let i = 0; i < n; i += 3) { if (o.isSkinnedMesh) o.getVertexPosition(i, v); else v.fromBufferAttribute(o.geometry.attributes.position, i); v.applyMatrix4(o.matrixWorld);
          const rx = v.x - e.x, rz = v.z - e.z, a = rx * fx + rz * fz; if (Math.abs(rx * fz - rz * fx) < 0.3 && v.y > e.y + 0.2 && v.y < e.y + 1.5) reach = Math.max(reach, a); } });
      return `  ${e.def.id}: reach ${reach.toFixed(2)} m, bodyRadius ${(e.bodyRadius ?? e.radius).toFixed(2)}, height ${e.height.toFixed(2)} m`; }).join(String.fromCharCode(10))));

    // ---- each kind in its own fight ------------------------------------------------------------------------------
    if (!phone) for (const [spot, id] of FIGHTS) {
      const at = await page.evaluate(([spot, id]) => {
        const z = Game.zones.find(z => z.def ? z.def.id === `hr-${spot}` : z.id === `hr-${spot}`), zd = z && (z.def || z);
        const foes = Game.enemies.filter(e => e.zone === z || (e.zoneId && e.zoneId === `hr-${spot}`));
        const e = foes.find(e => e.def.id === id) || Game.enemies.filter(e => e.def.id === id).sort((a, b) => Math.hypot(a.x - zd.way.x, a.z - zd.way.z) - Math.hypot(b.x - zd.way.x, b.z - zd.way.z))[0];
        if (!e) return null;
        for (const o of Game.enemies) if (Math.hypot(o.x - e.x, o.z - e.z) < 20) o.offstage = true;   // drawn though unaware at this range
        return { x: e.x, z: e.z, way: zd.way ? [zd.way.x, zd.way.z] : null };
      }, [spot, id]);
      if (!at) { console.log(`  ${spot}: no ${id}`); continue; }
      // 10 m back from the foe, away from the fight's way out: where the player comes in from
      let fx = at.x - 10, fz = at.z;
      if (at.way) { const dx = at.x - at.way[0], dz = at.z - at.way[1], l = Math.hypot(dx, dz) || 1; fx = at.x + dx / l * 10; fz = at.z + dz / l * 10; }
      { const dx = at.x - fx, dz = at.z - fz, l = Math.hypot(dx, dz) || 1; fx += dz / l * 2.2; fz -= dx / l * 2.2; }   // (pass 401) a step aside: the player stood in front of the foe
      await stand(fx, fz, at.x, at.z); await page.waitForTimeout(900); await stand(fx, fz, at.x, at.z); await page.waitForTimeout(150);
      await shot(`fight-${spot}`);
    }
  } catch (e) { console.error(e); code = 1; }
  if (errors.length) { console.log('page errors:\n  ' + errors.join('\n  ')); code = 1; }
  await browser.close(); app.server.close();
  process.exit(code);
})();
