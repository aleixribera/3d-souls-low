'use strict';
// (pass 330, the judges on pass 321: "the Brute's door goes through the player") How far a foe's drawn figure reaches
// into the player in front of him: the player walked into him every step while he stands, walks and plays each attack,
// and at each step the deepest of his figure's vertices (door, spikes, fists) past the front of the player's body, where
// it overlaps him across and in height. Prints one line per state or attack: the worst depth (m) and when.
//   node tools/door-probe.cjs [enemyId=doorBrute] [attackId,...]   (NO_FRONT=1: without his `front` body, the before)
// One headless Edge, closed at the end; idle priority. Run it under node tools/browser-lock.cjs.
require('../tests/low-priority.cjs');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');
const [foeId = 'doorBrute', only = ''] = process.argv.slice(2);

(async () => {
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 240 } });
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0 })));
    await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`);
    await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    const rows = await page.evaluate(([foeId, only, noFront]) => {
      if (noFront) delete ENEMY_BY_ID[foeId].front;
      const STEP = CONFIG.step; let clock = 0;
      Game.manualClock = true; input.now = () => clock; gamepad.poll = () => {}; gamepad.move = { x: 0, y: 0 };
      Game.moveInput = () => ({ x: 0, z: 0, has: false }); input.clear();
      Game.startFight(foeId); Game.loading = 0;
      const e = Game.duel || Game.enemies[0], p = Game.player;
      const step = n => { for (let i = 0; i < n; i++) { clock += STEP; Game.update(STEP); Game.render(1, STEP); } };
      const v = new THREE.Vector3(), meshes = [], LANE = 0.5;
      e.rig.root ? e.rig.root.traverse(o => o.isMesh && meshes.push(o)) : null;
      if (!meshes.length) (e.mesh || e.group || e.rig.bones.spin).traverse(o => o.isMesh && meshes.push(o));
      // the deepest vertex of his figure inside the player's body cylinder, measured along the line between them
      const depth = () => {
        let worst = 0; const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz), nx = dx / d, nz = dz / d, r = p.radius, top = p.y + p.height;
        for (const m of meshes) {
          if (!m.visible || !m.geometry || !m.geometry.attributes.position) continue;
          m.updateWorldMatrix(true, false); const pos = m.geometry.attributes.position;
          for (let i = 0; i < pos.count; i += 2) {
            v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
            if (v.y < p.y + 0.1 || v.y > top) continue;
            const along = (v.x - e.x) * nx + (v.z - e.z) * nz, side = Math.abs((v.x - e.x) * nz - (v.z - e.z) * nx);
            if (side > r + LANE) continue;   // the player may stand anywhere round him: the lane before him a body wide either side
            worst = Math.max(worst, along - (d - r));
          }
        }
        return worst;
      };
      const out = [];
      const runs = [['stand', null], ['walk', null], ...(only ? only.split(',') : e.baseDef.attacks.map(a => a.id)).map(id => [id, id])];
      p.maxHp = p.hp = 1e9;
      for (const [name, id] of runs) {
        e.update = function () {}; step(20); delete e.update;
        e.x = e.px = 0; e.z = e.pz = 0; e.yaw = 0; e.vx = e.vz = 0; e.cooldown = 99;
        p.x = p.px = 0; p.z = p.pz = name === 'stand' ? 1.2 : 3.0; p.vx = p.vz = 0; p.yaw = Math.PI;
        const a = id && e.attackById(id);
        if (a) { e.cooldown = 0; e.beginAttack(a); }
        const total = a ? Math.round((phaseSpan(a, 'recovery', a.hits.length - 1)[0] + a.recovery) / STEP) : 120;
        let worst = 0, when = '';
        for (let i = 0; i < total; i++) {
          // the player leans into him each step (a walk at 4 m/s): only the bodies' push keeps them apart
          const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz);
          if (!(Game.hitstop > 0)) { p.x += dx / d * 4 * STEP; p.z += dz / d * 4 * STEP; }   // (a hitstop holds the bodies' push too)
          p.hp = p.maxHp; 
          if (name === 'stand') { e.x = e.px = 0; e.z = e.pz = 0; e.yaw = 0; }
          step(1);
          if (a && !e.attack) break;
          const k = depth(); if (k > worst) { worst = k; when = `${e.state}@${e.stateTime.toFixed(2)}, ${Math.hypot(p.x - e.x, p.z - e.z).toFixed(2)} m apart`; }
        }
        out.push({ name, worst: +worst.toFixed(2), when });
        e.attack = null; e.setState && e.setState(ES.IDLE);
      }
      return { meshes: meshes.length, out };
    }, [foeId, only, !!process.env.NO_FRONT]);
    console.log(`${foeId}: ${rows.meshes} meshes`);
    for (const r of rows.out) console.log(`${r.name.padEnd(14)} into the player ${String(r.worst).padStart(5)} m  ${r.when}`);
    if (errors.length) console.log('page errors:\n  ' + errors.join('\n  '));
  } finally { await browser.close(); await app.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
