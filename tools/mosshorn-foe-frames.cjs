'use strict';
// Mosshorn's foes at the game camera (pass 396, from tools/hookrock-foe-frames.cjs): `lineup`, one of each kind in a row
// on the Spore Fen, the player 10 m back; and each kind in its own fight down the hole (`fights`), the player at the
// fight's way in, the foes at their posts, woken. Frames: docs/scorecard/now/mosshorn-foes-<name>.jpg (Normal, 1280x720).
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/mosshorn-foe-frames.cjs [--phone]
//        (laptop: remote-test --pull docs/scorecard/now node tools/mosshorn-foe-frames.cjs)
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const phone = process.argv.includes('--phone'), tag = phone ? '-phone' : '';
const out = path.join(__dirname, '..', 'docs', 'scorecard', 'now');
// each kind's own fight: [spot, the kind's foe] (js/levels/mosshorn-foes.js)
const FIGHTS = [['rim', 'mhCrew'], ['hat-hill', 'mhCapman'], ['caps-a', 'mhBarrelback'], ['wreck', 'mhYearling'], ['grotto', 'mhCapman'], ['fen-centre', 'mhCrew']];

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
    await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); storyRun.draft('mosshorn'); });
    await page.waitForFunction(() => Game.level && Game.level.id === 'mosshorn' && Game.player && Game.loading <= 0 && !Game.pendingLoad, null, { timeout: 90000 });
    await page.addStyleTag({ content: '#storyCut,#lesson,#help,#controlsTips{display:none!important}' });
    await page.evaluate(() => { storyCutscene.stop(); Game.worldWaiting = false; const p = Game.player; p.maxHp = p.hp = 1e7; for (const e of Game.enemies) e.notice = 0; });
    const shot = async name => { await page.screenshot({ path: path.join(out, `mosshorn-foes-${name}${tag}.jpg`), type: 'jpeg', quality: 88 }); console.log(`  ${name}`); };
    // Stand the player at (x, z) facing (lx, lz), the camera behind him; hold `hold` ms with the world running
    // (pass 400) The stand must be on a floor: the wreck's "10 m back" was off its deck, in the air over the hole, so
    // world.floorY gave -Infinity (no floor), the player's y went with it and every frame after it (grotto, fen-centre) came out black. A
    // stand over nothing steps toward the foe until it finds a floor.
    const stand = (x, z, lx, lz) => page.evaluate(([x, z, lx, lz]) => { const p = Game.player;
      const d = Math.hypot(lx - x, lz - z) || 1;
      for (let k = 0; k < d - 1 && !Number.isFinite(world.floorY(x, z, 200)); k += 0.5) { x += (lx - x) / (d - k) * 0.5; z += (lz - z) / (d - k) * 0.5; }
      const y = world.floorY(x, z, 200); if (!Number.isFinite(y)) throw new Error(`no floor to stand on at ${x.toFixed(1)}, ${z.toFixed(1)}`);
      const yaw = Math.atan2(lx - x, lz - z);
      p.x = p.px = x; p.z = p.pz = z; p.y = p.py = y; p.yaw = p.pyaw = yaw; p.vx = p.vz = 0;
      Game.cam.yaw = yaw; Game.updateCamera(0, true); storyCutscene.stop(); }, [x, z, lx, lz]);

    // ---- the line-up: one of each kind in a row on the Spore Fen, across the way, the player 10 m in toward the temple --
    const ids = ['mhCrew', 'mhBarrelback', 'mhCapman', 'mhYearling'];
    const L = await page.evaluate(ids => {
      const th = -8 * Math.PI / 180, r = 36, c = MOSSHORN_PLAN.P(-8, r), t = [Math.cos(th), -Math.sin(th)], gap = [0, 3.2, 3.6, 4.0];
      const toIn = [-Math.sin(th), -Math.cos(th)];   // toward the hole's middle
      let k = -5.4;
      window.__lineup = ids.map((id, i) => { k += gap[i]; const x = c[0] + t[0] * k, z = c[1] + t[1] * k, y = world.floorY(x, z, 20);
        const e = new Enemy(ENEMY_BY_ID[id], { x, y, z, yaw: Math.atan2(toIn[0], toIn[1]), behavior: 'gated', notice: 0 }); e.offstage = true; Game.enemies.push(e); return [e, x, z]; });
      for (const z of Game.zones) for (const e of z.actors || []) if (!window.__lineup.some(([l]) => l === e) && Math.hypot(e.x - c[0], e.z - c[1]) < 16) { e.rig.root.visible = false; e.x += 400; }
      const px = c[0] + t[0] * 0.2 + toIn[0] * 10, pz = c[1] + t[1] * 0.2 + toIn[1] * 10;
      return { px, pz, lx: c[0] + t[0] * 0.2, lz: c[1] + t[1] * 0.2, yaw: Math.atan2(toIn[0], toIn[1]) };
    }, ids);
    const lineupStand = () => stand(L.px, L.pz, L.lx, L.lz);
    await lineupStand();
    for (let i = 0; i < 25; i++) { await page.waitForTimeout(200); await page.evaluate(yaw => { for (const [e, x, z] of window.__lineup) { e.x = e.px = x; e.z = e.pz = z; e.yaw = e.pyaw = yaw; } }, L.yaw); }
    await lineupStand(); await page.waitForTimeout(120);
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
        const z = Game.zones.find(z => z.def ? z.def.id === `mh-${spot}` : z.id === `mh-${spot}`), zd = z && (z.def || z);
        const foes = Game.enemies.filter(e => e.zone === z || (e.zoneId && e.zoneId === `mh-${spot}`));
        const e = foes.find(e => e.def.id === id) || Game.enemies.filter(e => e.def.id === id).sort((a, b) => Math.hypot(a.x - zd.way.x, a.z - zd.way.z) - Math.hypot(b.x - zd.way.x, b.z - zd.way.z))[0];
        if (!e) return null;
        for (const o of Game.enemies) if (Math.hypot(o.x - e.x, o.z - e.z) < 20) o.offstage = true;   // drawn though unaware at this range
        return { x: e.x, z: e.z, way: zd.way ? [zd.way.x, zd.way.z] : null };
      }, [spot, id]);
      if (!at) { console.log(`  ${spot}: no ${id}`); continue; }
      // 10 m back from the foe, away from the fight's way out: where the player comes in from
      let fx = at.x - 10, fz = at.z;
      if (at.way) { const dx = at.x - at.way[0], dz = at.z - at.way[1], l = Math.hypot(dx, dz) || 1; fx = at.x + dx / l * 10; fz = at.z + dz / l * 10; }
      await stand(fx, fz, at.x, at.z); await page.waitForTimeout(900); await stand(fx, fz, at.x, at.z); await page.waitForTimeout(150);
      await shot(`fight-${spot}`);
    }
  } catch (e) { console.error(e); code = 1; }
  if (errors.length) { console.log('page errors:\n  ' + errors.join('\n  ')); code = 1; }
  await browser.close(); app.server.close();
  process.exit(code);
})();
