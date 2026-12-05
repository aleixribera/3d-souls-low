'use strict';
// Starspire's foes at the game camera (pass 447, from tools/frostgate-foe-frames.cjs): `lineup`, one of each kind on the
// gallery before Gemini, the player back; and each kind in its own fight on the island, the player at the fight's way in:
// `fight-<spot>` the foes at their posts, `fight-<spot>-awake` a moment after they wake (the lamp sweeping over them),
// `fight-<spot>-lit` as the beam falls on the kind (it flares gold: the moment it can be hurt).
// Frames: docs/islands/starspire/foes/starspire-foes-<name>.jpg (Normal graphics, 1280x720).
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/starspire-foe-frames.cjs [--phone]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const phone = process.argv.includes('--phone'), tag = phone ? '-phone' : '';
const out = path.join(__dirname, '..', 'docs', 'islands', 'starspire', 'foes');
// each kind's own fight: [spot, the kind's foe] (js/levels/starspire-foes.js)
const FIGHTS = [['jetty', 'ssGlassling'], ['cloudstair', 'ssFlicker'], ['ledge', 'ssSentinel'], ['orrery', 'ssLamplighter'], ['ring', 'ssGlassling'], ['crown', 'ssGlassling']];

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
    await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); storyRun.draft('starspire'); });
    await page.waitForFunction(() => Game.level && Game.level.id === 'starspire' && Game.player && Game.loading <= 0 && !Game.pendingLoad, null, { timeout: 90000 });
    await page.addStyleTag({ content: '#storyCut,#lesson,#help,#controlsTips{display:none!important}' });
    await page.evaluate(() => { storyCutscene.stop(); Game.worldWaiting = false; const p = Game.player; p.maxHp = p.hp = 1e7; for (const e of Game.enemies) e.notice = 0; });
    const shot = async name => { await page.screenshot({ path: path.join(out, `starspire-foes-${name}${tag}.jpg`), type: 'jpeg', quality: 88 }); console.log(`  ${name}`); };
    // Stand the player at (x, z) facing (lx, lz), the camera behind him; hold `hold` ms with the world running
    const stand = (x, z, lx, lz) => page.evaluate(([x, z, lx, lz]) => { const p = Game.player, yaw = Math.atan2(lx - x, lz - z);
      p.x = p.px = x; p.z = p.pz = z; p.y = p.py = world.floorY(x, z, 200); p.yaw = p.pyaw = yaw; p.vx = p.vz = 0;
      Game.cam.yaw = yaw; Game.updateCamera(0, true); storyCutscene.stop(); }, [x, z, lx, lz]);

    // ---- the line-up: one of each kind in a row on the parade ground, the King's Blade behind them --------------------------
    const ids = ['ssGlassling', 'ssFlicker', 'ssSentinel', 'ssLamplighter'];
    const missing = await page.evaluate(ids => {
      const B = Game.enemies.find(e => e.def.id === 'vesper'), gap = [0, 3.2, 3.4, 4.2], Z = 526;
      let x = -6.5;
      window.__lineup = ids.map((id, i) => { x += gap[i]; const y = world.floorY(x, Z, 200);
        const e = new Enemy(ENEMY_BY_ID[id], { x, y, z: Z, yaw: Math.PI, behavior: 'gated', notice: 0 }); e.offstage = true; Game.enemies.push(e); return [e, x, Z]; });   // offstage: drawn, never asleep, never acting (Game.sleeps)
      if (B) { B.x = B.px = 0; B.z = B.pz = 538; B.y = B.py = world.floorY(0, 538, 200); B.yaw = B.pyaw = Math.PI; B.notice = 0; B.offstage = true; }
      return B ? [] : ['vesper'];
    }, ids);
    if (missing.length) throw new Error('not in the level: ' + missing.join(', '));
    await stand(0, 515, 0, 526);
    for (let i = 0; i < 25; i++) { await page.waitForTimeout(200); await page.evaluate(() => { for (const [e, x, z] of window.__lineup) { e.x = e.px = x; e.z = e.pz = z; e.yaw = e.pyaw = Math.PI; } }); }
    await stand(0, 515, 0, 526); await page.waitForTimeout(120);
    await shot('lineup');
    // (pass 383) each figure's reach at rest, as tools/glitch-sweep.cjs measures a press: its farthest drawn vertex ahead
    // of its centre within 0.3 m to the side and 0.2-1.5 m up (the player's chest band), against its bodyRadius
    console.log(await page.evaluate(() => window.__lineup.map(([e]) => { const v = new THREE.Vector3(), fx = Math.sin(e.yaw), fz = Math.cos(e.yaw); let reach = 0;
      e.rig.root.updateMatrixWorld(true);
      e.rig.root.traverse(o => { if (!o.isMesh || !o.geometry?.attributes?.position || o.material?.isMeshBasicMaterial || (e.rig.weaponMeshes || []).includes(o)) return; const n = o.geometry.attributes.position.count;
        for (let i = 0; i < n; i += 3) { if (o.isSkinnedMesh) o.getVertexPosition(i, v); else v.fromBufferAttribute(o.geometry.attributes.position, i); v.applyMatrix4(o.matrixWorld);
          const rx = v.x - e.x, rz = v.z - e.z, a = rx * fx + rz * fz; if (Math.abs(rx * fz - rz * fx) < 0.3 && v.y > e.y + 0.2 && v.y < e.y + 1.5) reach = Math.max(reach, a); } });
      return `  ${e.def.id} (${e.state}, rig ${e.rig.root.scale.y.toFixed(2)}): reach ${reach.toFixed(2)} m, bodyRadius ${(e.bodyRadius ?? e.radius).toFixed(2)}, height ${e.height.toFixed(2)} m`; }).join(String.fromCharCode(10))));

    // ---- each kind in its own fight ------------------------------------------------------------------------------
    if (!phone) for (const [spot, id] of FIGHTS) {
      const at = await page.evaluate(([spot, id]) => {
        const z = Game.zones.find(z => z.def ? z.def.id === `ss-${spot}` : z.id === `ss-${spot}`), zd = z && (z.def || z);
        const foes = Game.enemies.filter(e => e.zone === z || (e.zoneId && e.zoneId === `ss-${spot}`) || e.zone === `ss-${spot}`);
        const e = foes.find(e => e.def.id === id) || Game.enemies.filter(e => e.def.id === id).sort((a, b) => Math.hypot(a.x - zd.way.x, a.z - zd.way.z) - Math.hypot(b.x - zd.way.x, b.z - zd.way.z))[0];
        if (!e) return null;
        for (const o of Game.enemies) if (Math.hypot(o.x - e.x, o.z - e.z) < 20) o.offstage = true;   // drawn though unaware at this range
        const S = (Game.level.spots || []).find(s => s.id === spot);
        return { x: e.x, z: e.z, way: zd.way ? [zd.way.x, zd.way.z] : null, from: S ? S.from : null };
      }, [spot, id]);
      if (!at) { console.log(`  ${spot}: no ${id}`); continue; }
      // 10 m back from the foe, away from the fight's way out: where the player comes in from
      // 9 m from the foe toward the fight's way in (the level's spot `from`), 2.5 m to the side so he hides nobody
      let fx = at.x - 9, fz = at.z;
      const src = at.from || at.way;
      if (src) { const dx = src[0] - at.x, dz = src[1] - at.z, l = Math.hypot(dx, dz) || 1; fx = at.x + dx / l * 9 - dz / l * 2.5; fz = at.z + dz / l * 9 + dx / l * 2.5; }
      await stand(fx, fz, at.x, at.z); await page.waitForTimeout(900); await stand(fx, fz, at.x, at.z); await page.waitForTimeout(150);
      await shot(`fight-${spot}`);
      // awake: the fight's foes notice him and come; 2.5 s on (the player can't fall), the frame
      await page.evaluate(([x, z]) => { for (const e of Game.enemies) if (e.alive() && Math.hypot(e.x - x, e.z - z) < 16 && !e.isBoss()) { e.offstage = false; e.notice = 30; e.wake(Game.player); } }, [at.x, at.z]);
      // `-awake` a moment on, `-lit` as a lamp's beam falls on the kind (it flares: the moment it can be hurt)
      for (let i = 0; i < 4; i++) { await page.waitForTimeout(400); await page.evaluate(() => { const p = Game.player; p.hp = p.maxHp; }); }
      await page.evaluate(() => { Game.cam.yaw = Game.player.yaw; Game.updateCamera(0, true); });
      await shot(`fight-${spot}-awake`);
      await page.evaluate(id => new Promise(r => { const t0 = performance.now(), go = () => { const e = Game.enemies.find(o => o.def.id === id && o.alive() && o.fightingPlayer() && lampLight.lit(o, Game, Game.player));
        if (e || performance.now() - t0 > 12000) setTimeout(r, 250); else requestAnimationFrame(go); }; go(); }), id);
      await page.evaluate(() => { const p = Game.player; p.hp = p.maxHp; Game.cam.yaw = Game.player.yaw; Game.updateCamera(0, true); });
      await shot(`fight-${spot}-lit`);
      await page.evaluate(([x, z]) => { for (const e of Game.enemies) if (Math.hypot(e.x - x, e.z - z) < 30 && !e.isBoss()) { e.offstage = true; e.notice = 0; e.setState(ES.IDLE); e.x = e.px = e.home.x; e.z = e.pz = e.home.z; } }, [at.x, at.z]);
    }
  } catch (e) { console.error(e); code = 1; }
  if (errors.length) { console.log('page errors:\n  ' + errors.join('\n  ')); code = 1; }
  await browser.close(); app.server.close();
  process.exit(code);
})();
