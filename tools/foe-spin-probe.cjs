'use strict';
// Does a foe spin where it should move? (pass 456, Aleix's play of v7.309.0 notes 1-2: "Mushroom is crazy (weird spin
// instead of normal animations)", "same weird movement for the crab"; then Hook Rock's foes and "more spinning enemies on
// other parts of the game"). Each kind fought with the player a few metres off it, unkillable and still, the world run;
// every drawn frame reads how far the body's chest is turned about the vertical off its own feet (the chest bone's
// rotation relative to the rig's root, as yaw then pitch then roll: a beast's chest pitched level reads no turn). A body
// that winds off its own heading outside an attack spins.
//   node tools/foe-spin-probe.cjs <level> [kinds=a,b,...] [--out=.scratch/spin] [--secs=5]   each kind where it stands on <level>
//   node tools/foe-spin-probe.cjs all [kinds] [--out=...] [--secs=3]   every foe and boss of the game (one per figure), each
//                                  alone in the Test: Crowd yard; <out>/sheet-<n>.jpg, a row of frames per kind; <out>/summary.json
// Prints per kind how far its drawn body strayed from its heading outside attacks (the most) and how far it turned in
// all; exit 1 when one strays past STRAY (a body twisted round off its own feet). One headless browser, through
// node tools/browser-lock.cjs run <n> -- (or remote-test --pull <out> on the laptop).
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const args = process.argv.slice(2), opt = k => { const a = args.find(a => a.startsWith(`--${k}=`)); return a ? a.split('=')[1] : null; };
const pos = args.filter(a => !a.startsWith('--'));
const LEVEL = pos[0] || 'mosshorn', ALL = LEVEL === 'all';
const OUT = opt('out') || '.scratch/spin', SECS = +(opt('secs') || (ALL ? 3 : 5));
const STRAY = 1.2;   // rad: a chest turned past this off its feet's heading outside an attack is a spin (turn lag and twist stay well inside)
const SHOTS = ALL ? 6 : 12, TILE = [240, 200], CLIP = { x: 300, y: 110, width: 360, height: 300 };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ ...(process.platform === 'win32' ? { channel: 'msedge' } : {}), headless: true });
  const errors = []; let code = 0;
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    page.on('pageerror', e => errors.push(e.message.slice(0, 300)));
    await page.addInitScript(() => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ v: 3, graphics: 'normal', volume: 0, lessons: false, fpsCounter: false }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
      localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
      localStorage.removeItem('combatArena.storyRun');
    });
    await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`);
    await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.evaluate(lv => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); if (lv === 'all') Game.startLevel('test-crowd'); else storyRun.draft(lv); }, LEVEL);
    const lvId = ALL ? 'test-crowd' : LEVEL;
    await page.waitForFunction(lv => Game.level && Game.level.id === lv && Game.player && Game.loading <= 0 && !Game.pendingLoad, lvId, { timeout: 90000 });
    await page.addStyleTag({ content: '#storyCut,#lesson,#help,#controlsTips,#fpsCounter{display:none!important}' });
    const KINDS = pos[1] ? pos[1].split(',') : ALL
      ? await page.evaluate(() => { const seen = new Set(); return ENEMY_DEFS.filter(d => d.model && MODEL_DEFS[d.model] && !seen.has(d.model) && seen.add(d.model)).map(d => d.id); })
      : ['mhCapman', 'mhBarrelback', 'mhCrew', 'mhYearling'];
    const fails = [], rowsOut = [];
    for (const kind of KINDS) {
      const ok = await page.evaluate(([kind, all]) => {
        if (typeof storyCutscene !== 'undefined') storyCutscene.stop();
        Game.worldWaiting = false;
        const p = Game.player; p.maxHp = p.hp = 1e7;
        let e;
        if (all) {   // alone in the yard: every other body gone, this kind a few metres in front of the player
          for (const o of Game.enemies) o.rig.dispose();
          Game.enemies.length = 0; for (const z of Game.zones || []) z.actors = [];
          p.x = p.px = 12; p.z = p.pz = -1.6; p.y = p.py = 0; p.yaw = p.pyaw = Math.PI / 2; p.vx = p.vz = 0;   // a step aside: the camera behind him sees a small foe past him
          e = new Enemy(ENEMY_BY_ID[kind], { ...Game.spawnSpec({ spawn: { x: 17 + (ENEMY_BY_ID[kind].radius || 0.6), y: 0, z: 0, yaw: -Math.PI / 2 } }, 'gated') });
          Game.enemies.push(e); e.wake(p);
        } else {
          e = Game.enemies.find(e => e.def.id === kind && e.alive());
          if (!e) return false;
          for (const o of Game.enemies) if (o !== e && Math.hypot(o.x - e.x, o.z - e.z) < 30) { o.x += 500; o.px = o.x; }
          const a = e.yaw, d = 3.5 + (e.def.radius || 0.6), x = e.x + Math.sin(a) * d, z = e.z + Math.cos(a) * d, y = world.floorY(x, z, e.y + 5);
          p.x = p.px = x; p.z = p.pz = z; p.y = p.py = Number.isFinite(y) ? y : e.y; p.yaw = p.pyaw = Math.atan2(e.x - x, e.z - z); p.vx = p.vz = 0;
        }
        Game.cam.yaw = Math.atan2(e.x - p.x, e.z - p.z); Game.updateCamera(0, true);
        if (e.hiding) FoeMoves.reveal(e);
        if (e.state === ES.IDLE || e.state === ES.PATROL || e.state === ES.DORMANT) e.setState(ES.CHASE);
        window.__probe = { e, rows: [] };
        const q = new THREE.Quaternion(), q0 = new THREE.Quaternion(), eu = new THREE.Euler();
        // the chest's turn off the root, past its resting posture: (root^-1 * chest) * rest^-1, its yaw read first (YXZ).
        // Measured off the rest, a beast's chest pitched near level (a four-legged gait) reads no turn: read off the
        // root alone, its yaw sat at the Euler's pole and a little roll read as a whole spin (hfDog, eiSprite).
        const bone = e.rig.chest || e.rig.spin, restE = ((e.rig.rest || []).find(([b]) => b === bone) || [null, [0, 0, 0]])[1];
        const restInv = new THREE.Quaternion().setFromEuler(new THREE.Euler(restE[0], restE[1], restE[2], bone.rotation.order)).invert();
        const twist = (o, root) => { root.getWorldQuaternion(q0); o.getWorldQuaternion(q); q.premultiply(q0.invert()).multiply(restInv); eu.setFromQuaternion(q, 'YXZ'); return eu.y; };
        const tick = () => {
          const P = window.__probe; if (!P || P.e !== e) return;
          const r = e.rig; r.root.updateMatrixWorld(true);
          P.rows.push({ t: performance.now(), s: e.state, a: e.attack && e.attack.id || '', off: twist(r.chest || r.spin, r.root) });
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        return true;
      }, [kind, ALL]);
      if (!ok) { console.log(`${kind}: none on ${LEVEL}`); continue; }
      const shots = [];
      for (let i = 0; i < SHOTS; i++) {
        await page.waitForTimeout(SECS * 1000 / SHOTS);
        await page.evaluate(() => { const p = Game.player, e = window.__probe.e; p.hp = p.maxHp; Game.cam.yaw = Math.atan2(e.x - p.x, e.z - p.z); });
        shots.push(await page.screenshot({ type: 'jpeg', quality: 70, clip: CLIP }));
      }
      const rows = await page.evaluate(() => { const r = window.__probe.rows; window.__probe = null; return r; });
      const wrap = d => Math.atan2(Math.sin(d), Math.cos(d));
      let stray = 0, turned = 0;
      const atk = r => !!r.a && /^(windup|active|recover)$/.test(r.s);
      for (let i = 0; i < rows.length; i++) {
        if (!atk(rows[i])) stray = Math.max(stray, Math.abs(wrap(rows[i].off)));
        if (i) turned += Math.abs(wrap(rows[i].off - rows[i - 1].off));
      }
      const bad = stray > STRAY;
      console.log(`${bad ? 'SPIN ' : 'ok   '}${kind}: body off its heading at most ${stray.toFixed(2)} rad outside attacks; its twist moved ${(turned / (2 * Math.PI)).toFixed(2)} turns in ${SECS} s`);
      if (bad) fails.push(kind);
      rowsOut.push({ kind, shots, bad, stray: +stray.toFixed(3), turns: +(turned / (2 * Math.PI)).toFixed(2) });
    }
    // the sheets: a row of frames per kind (its name on the row), a dozen kinds a sheet
    const sheet = await browser.newPage({ viewport: { width: TILE[0] * SHOTS + 160, height: 200 } });
    for (let s = 0; s * 12 < rowsOut.length; s++) {
      const part = rowsOut.slice(s * 12, s * 12 + 12);
      await sheet.setViewportSize({ width: TILE[0] * SHOTS + 160, height: TILE[1] * part.length });
      await sheet.setContent(`<body style="margin:0;background:#111;font:14px sans-serif;color:#eee">${part.map(r => `<div style="display:flex;height:${TILE[1]}px"><div style="width:160px;padding:6px;color:${r.bad ? '#f66' : '#eee'}">${r.kind}</div>${r.shots.map(b => `<img src="data:image/jpeg;base64,${b.toString('base64')}" style="width:${TILE[0]}px;height:${TILE[1]}px">`).join('')}</div>`).join('')}</body>`);
      const f = path.join(OUT, ALL ? `sheet-${s + 1}.jpg` : `${LEVEL}-${s + 1}.jpg`);
      await sheet.screenshot({ path: f, type: 'jpeg', quality: 80, fullPage: true });
      console.log(`  ${f}`);
    }
    // the verdict on disk too, beside the sheets: a run in the background keeps it whatever happens to its stdout
    fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify({ level: LEVEL, stray: STRAY, kinds: rowsOut.map(({ kind, bad, stray, turns }) => ({ kind, bad, stray, turns })), spin: fails }, null, 1));
    if (fails.length) { console.log(`SPIN: ${fails.join(', ')}`); code = 1; }
  } catch (e) { console.error(e); code = 1; }
  if (errors.length) { console.log('page errors:\n  ' + errors.join('\n  ')); code = 1; }
  await browser.close(); app.server.close();
  process.exit(code);
})();
