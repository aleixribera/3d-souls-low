'use strict';
// Which side of the player's blade leads each blow (pass 246, the cutlass): a single-edged blade must cut with its edge,
// not its back. For every attack of the player's moveset, the blade's point is followed through the strike (the active
// phase) and its motion read in the weapon bone's own frame (the attacks out of a roll too, pass 253): `lead` is the share of that motion along -y, the side the
// model puts its edge on (tools/blender/young_pirate.py: the knuckle side, -y at rest), from -1 (the back leads) to 1.
//   node tools/browser-lock.cjs run <pass> -- node tools/edge-lead.cjs [minLead=0.2]   (PATCH=<file.js>: run in the page first)
// Exits 1 when a blow's lead is under minLead. One headless Edge, closed at the end; idle priority.
require('../tests/low-priority.cjs');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');
const minLead = +(process.argv[2] || 0.2);

(async () => {
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 480, height: 320 } });
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'low', volume: 0 })));
    await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`);
    await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    if (process.env.PATCH) await page.evaluate(require('node:fs').readFileSync(process.env.PATCH, 'utf8'));   // PATCH=<file.js> (pass 259): run in the page first, to try a pose before writing it
    const rows = await page.evaluate(() => {
      const STEP = CONFIG.step; let clock = 0;
      Game.manualClock = true; input.now = () => clock; gamepad.poll = () => {}; gamepad.move = { x: 0, y: 0 };
      Game.moveInput = () => ({ x: 0, z: 0, has: false }); input.clear();
      Game.startFight('pillagerCaptain'); Game.loading = 0;
      const p = Game.player, e = Game.duel || Game.enemies[0];
      p.maxHp = p.hp = 1e6; e.update = function () {}; e.x = e.px = 6; e.z = e.pz = 0;
      const press = a => { const code = ACTIONS[a][0]; input.down(code); input.up(code); };
      const tip = new THREE.Vector3(), last = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Quaternion(), out = {};
      const step = () => { clock += STEP; Game.update(STEP); Game.render(1, STEP); };
      const reset = () => { p.x = p.px = 0; p.z = p.pz = 0; p.yaw = p.pyaw = Math.PI / 2; p.setState(PS.IDLE); for (let i = 0; i < 40; i++) step(); };
      // the light string (each press chains), then a heavy alone, then the light string's heavy finishers
      const plans = [['light', 'light', 'light', 'light'], ['heavy'], ['light', 'heavy'], ['light', 'light', 'heavy'], ['light', 'light', 'light', 'heavy'], ['light', 'light', 'light', 'light', 'heavy'], ['roll', 'light'], ['roll', 'heavy']];
      for (const plan of plans) {
        reset(); let k = 0, had = false, was = null;
        for (let i = 0; i < 260; i++) {
          const next = i === 0 || (p.state === PS.ATTACK && p.attack && p.attackT > p.attack.hits[0].startup + p.attack.hits[0].active && p.attack.id !== was)
            || (plan[k - 1] === 'roll' && p.state === PS.ROLL && p.stateTime > 0.05);   // (pass 253) an attack out of the roll, pressed in it
          if (k < plan.length && next) { press(plan[k++]); was = p.attack ? p.attack.id : null; }
          step();
          const w = p.rig.weapon; w.updateWorldMatrix(true, false);
          tip.set(0, 0, 0.85).applyMatrix4(w.matrixWorld);
          const tl = p.state === PS.ATTACK && p.attack ? attackTimeline(p.attack, p.attackT) : null;
          if (tl && tl.phase === PHASE.ACTIVE && had) {
            d.subVectors(tip, last); w.getWorldQuaternion(q); d.applyQuaternion(q.invert());
            const len = d.length(), o = out[p.attack.id] || (out[p.attack.id] = { lead: 0, len: 0 });
            if (len > 1e-5) { o.lead += -d.y; o.len += len; }
          }
          last.copy(tip); had = true;
        }
      }
      return Object.entries(out).map(([id, o]) => ({ id, lead: o.len ? o.lead / o.len : 0 }));
    });
    let bad = 0;
    for (const r of rows) { const ok = r.lead >= minLead; if (!ok) bad++; console.log(`${ok ? 'ok ' : 'BAD'} ${r.id.padEnd(12)} lead ${r.lead.toFixed(2)}`); }
    if (errors.length) { console.log('page errors:\n  ' + errors.join('\n  ')); bad++; }
    process.exitCode = bad ? 1 : 0;
  } finally { await browser.close(); await app.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
