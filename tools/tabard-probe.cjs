'use strict';
// A front panel's cover check in numbers (pass 357, Gemini's shin through her tabard): every attack of a boss played step
// by step in an empty arena (as tools/weapon-probe.cjs does), and at each step how deep either shin breaks into the
// cloth: the slot's skinned mesh, posed as drawn, against each shin as a capsule.
//   node tools/tabard-probe.cjs <bossId> [slot=vellum] [attackId,...] [radius=0.065]   DEEP=<m>: count only a shin that deep (0.03:
// a graze is not a clip); WHO=1: where on the cloth (rest x, y) each shin hits, and the legs' rotations at each hit.
// Prints one line per attack: the share of steps with a shin in the cloth, and the worst depth (m at scale 1).
// One headless Edge, closed at the end; idle priority. Run it under node tools/browser-lock.cjs.
require('../tests/low-priority.cjs');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const [bossId = 'vesper', slot = 'vellum', only = '', radius = '0.065'] = process.argv.slice(2);

(async () => {
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 240 } });
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0 })));
    await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`);
    await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    const rows = await page.evaluate(([bossId, slot, only, R, WHO, DEEP_]) => {
      const STEP = CONFIG.step; let clock = 0;
      Game.manualClock = true; input.now = () => clock; gamepad.poll = () => {}; gamepad.move = { x: 0, y: 0 };
      Game.moveInput = () => ({ x: 0, z: 0, has: false }); input.clear();
      Game.startFight(bossId); Game.loading = 0;
      const e = Game.duel || Game.enemies[0], p = Game.player, k = e.def.scale || 1;
      const step = n => { for (let i = 0; i < n; i++) { clock += STEP; Game.update(STEP); Game.render(1, STEP); } };
      const src = e.rig.slotMeshes[slot];
      if (!src) return { error: `no slot ${slot}` };
      const n = src.geometry.attributes.position.count, pos = new Float32Array(n * 3);
            const v = new THREE.Vector3();
      const pose = () => {
        if (src.skeleton) src.skeleton.update();   // the bones as drawn (getVertexPosition skins the vertex)
        for (let i = 0; i < n; i++) { src.getVertexPosition(i, v); v.applyMatrix4(src.matrixWorld); pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z; }
      };
      // How deep a shin breaks into the cloth: the shin a capsule (knee to ankle, the greave's radius), the cloth's
      // vertices and triangle centres tested against it; the worst depth (m at scale 1) past its surface. A leg striding
      // ahead of the other leg's flap is not a clip; only cloth inside a shin is.
      const seg = new THREE.Line3(), near = new THREE.Vector3(), c = new THREE.Vector3(), idx = src.geometry.index.array;
      const who = WHO ? {} : null, DEEP = +DEEP_ || 0;   // DEEP=<m>: count only a shin deeper than that (a graze is not a clip)
      const through = () => {
        pose(); let worst = 0; const r = R * k;
        for (const side of ['L', 'R']) {
          const b = e.rig.bones['knee' + side];   // its matrix as last drawn, as the skin's bones are (no update: a pose set after the draw would part them)
          seg.start.set(0, -0.04 * e.rig.legSeg, 0).applyMatrix4(b.matrixWorld); seg.end.set(0, -0.92 * e.rig.legSeg, 0).applyMatrix4(b.matrixWorld);
          const test = (p, i) => { const d = seg.closestPointToPoint(p, true, near).distanceTo(p); if (d < r) { worst = Math.max(worst, (r - d) / k); if (who && i != null && (r - d) / k > DEEP) { const P = src.geometry.attributes.position, kk = side + '>x' + (Math.round(P.getX(i) * 20) / 20).toFixed(2) + ',y' + (Math.round(P.getY(i) * 10) / 10).toFixed(1); who[kk] = (who[kk] || 0) + 1; if (!who.first) { const f = q => { const dx = q.x - e.x, dz = q.z - e.z, fx = Math.sin(e.yaw), fz = Math.cos(e.yaw); return [dx * fx + dz * fz, dx * fz - dz * fx, q.y - e.y].map(x => (x / k).toFixed(2)).join('/'); }; who.first = `shin${side} ${f(seg.start)}..${f(seg.end)} vert(rest ${['X','Y','Z'].map(a => src.geometry.attributes.position['get' + a](i).toFixed(2))}) at ${f(p)}`; } } } };
          for (let i = 0; i < n; i++) test(v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), i);
          for (let t = 0; t < idx.length; t += 3) {
            c.set(0, 0, 0);
            for (let j = 0; j < 3; j++) { const q = idx[t + j] * 3; c.x += pos[q] / 3; c.y += pos[q + 1] / 3; c.z += pos[q + 2] / 3; }
            test(c);
          }
        }
        return worst;
      };
      step(30); const out = [{ id: 'rest', share: through() > 0 ? 1 : 0, worst: +through().toFixed(2), at: [] }];
      const ids = only ? only.split(',') : e.baseDef.attacks.map(a => a.id);
      for (const id of ids) {
        const a = e.attackById(id);
        const inPhase = (e.phaseIds || []).findIndex(ph => (e.baseDef.phases[ph].attacks || []).includes(id));
        if (inPhase > 0 && e.phaseIndex !== inPhase && !(e.baseDef.phases[e.phaseIds[0]].attacks || []).includes(id)) e.enterPhase(inPhase);
        p.maxHp = p.hp = 1e6;
        for (const h of a.hits) if (h.abort) h.abort = { ...h.abort, beyond: Infinity };
        const total = Math.round((phaseSpan(a, 'recovery', a.hits.length - 1)[0] + a.recovery) / STEP);
        e.update = function () {}; step(30); delete e.update;
        e.x = e.px = 0; e.z = e.pz = 0; e.yaw = Math.PI / 2;
        e.beginAttack(a);
        let count = 0, worst = 0, steps = 0; const at = [];
        for (let i = 0; i < total; i++) {
          p.x = p.px = (a.range || 3) + (a.lunge || 0) + 4; p.z = p.pz = 0; p.vx = p.vz = 0;
          step(1);
          if (!e.attack) break;
          steps++;
          const d = through();
          if (d > DEEP) { count++; if (d > worst) worst = d; if (at.length < 4 && d > 0.01) at.push(`${e.state}@${e.stateTime.toFixed(2)} ${d.toFixed(2)}` + (WHO ? ' ' + ['spin', 'legL', 'kneeL', 'legR', 'kneeR'].map(b => b + '(' + ['x', 'y', 'z'].map(a => e.rig.bones[b].rotation[a].toFixed(2)).join(',') + ')').join(' ') : '')); }
        }
        out.push({ id, share: +(count / Math.max(1, steps)).toFixed(2), worst: +worst.toFixed(2), at });
        e.attack = null; e.setState && e.setState(ES.IDLE);
      }
      if (who) out.push({ id: 'who', share: 0, worst: 0, at: [JSON.stringify(who)] });
      return out;
    }, [bossId, slot, only, +radius, !!process.env.WHO, process.env.DEEP]);
    if (rows.error) throw new Error(rows.error);
    let total = 0;
    for (const r of rows) { total += r.share; console.log(`${r.id.padEnd(20)} through ${String(r.share).padStart(4)}  worst ${String(r.worst).padStart(4)} m  ${r.at.join(', ')}`); }
    console.log(`all attacks: mean through ${(total / rows.length).toFixed(3)}, worst ${Math.max(...rows.map(r => r.worst)).toFixed(2)} m`);
    if (errors.length) console.log('page errors:\n  ' + errors.join('\n  '));
  } finally { await browser.close(); await app.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
