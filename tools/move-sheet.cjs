'use strict';
// Movement seen at the game camera (pass 454, docs/combat-freeflow.md "Batman parity": Arkham's movement): one headless
// browser at 1280x720 on Corvel, stepped by hand (CONFIG.step) so every frame is the same each run. One row per move,
// a few moments of it cropped round the player from the game camera's frame, into <dir>/move-sheet.jpg, and the whole
// frame of each move's middle as move-<id>.jpg:
//   vault   a run into a stall's low crate wall: over it, into the run
//   climb   a run into a ledge (built for the sheet: Corvel has none), up onto it
//   drop    a run off that ledge: the fall and the crouched landing, on into the run
//   start   setting off from standing into the run
//   stop    a full run let go: the braking step
//   turn    a full run turned back on itself: the plant, the pivot and the push off the other way
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/move-sheet.cjs [dir=docs/scorecard/now] [ids=vault,climb,drop,start,stop,turn]
// The vault's spot is one tools/climb-spots.cjs finds on Corvel.
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const dir = path.resolve(process.argv[2] || 'docs/scorecard/now'), ids = (process.argv[3] || 'vault,climb,drop,start,stop,turn').split(',');
(async () => {
  fs.mkdirSync(dir, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ channel: process.platform === 'win32' ? 'msedge' : undefined, headless: true });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
    await page.addInitScript(() => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false, fpsCounter: false }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
      localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
    });
    await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`);
    await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.addStyleTag({ content: '#fpsCounter,#controlsTips,#lesson,#help,#storyCut{display:none!important}' });
    await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); storyRun.draft('corvel'); });
    await page.waitForFunction(() => Game.level && Game.level.id === 'corvel' && Game.player && Game.loading <= 0 && !Game.pendingLoad, null, { timeout: 120000 });
    await page.evaluate(() => {
      if (storyCutscene.active) storyCutscene.stop();
      const STEP = CONFIG.step, p = Game.player, C = window.__ms = { clock: 1000, mv: null, kinds: [] };
      Game.manualClock = true; Game.worldWaiting = false; input.now = () => C.clock; gamepad.poll = () => {}; gamepad.move = { x: 0, y: 0 };
      Game.moveInput = () => C.mv || { x: 0, z: 0, has: false };
      input.clear(true); p.maxHp = p.hp = 1e6;
      for (const e of Game.enemies) { e.update = () => {}; e.offstage = true; }   // the street to himself: every foe held still where he stands
      events.on('climb', d => C.kinds.push(d.kind));
      C.step = n => { for (let i = 0; i < n; i++) { C.clock += STEP; Game.update(STEP); Game.render(1, STEP); } };
      C.put = (x, z, yaw, y) => { p.x = p.px = x; p.z = p.pz = z; p.y = p.py = world.floorY(x, z, y ?? 999); p.vx = p.vz = p.kx = p.kz = p.vy = 0; p.grounded = true; p.yaw = p.pyaw = yaw; p.runK = 0; p.setState(PS.IDLE); Game.cam.yaw = yaw; Game.updateCamera(0, true); C.step(20); };
      C.run = yaw => { C.mv = { x: Math.sin(yaw), z: Math.cos(yaw), has: true }; };
      C.shot = () => { const v = new THREE.Vector3(p.x, p.y + 0.9, p.z).project(Game.camera || camera); return { src: renderer.domElement.toDataURL('image/jpeg', 0.88), x: (v.x + 1) / 2, y: (1 - v.y) / 2, state: p.state, y3: +p.y.toFixed(2) }; };
      // the ledge for `climb` and `drop`: a raised floor by the vault's street, taken away after
      C.ledge = (x, z, yaw, h) => {
        const y = world.floorY(x, z, 999), ux = Math.sin(yaw), uz = Math.cos(yaw), cx = x + ux * 3.5, cz = z + uz * 3.5, top = y + h;
        const box = { x0: cx - 1.5, x1: cx + 1.5, z0: cz - 1.5, z1: cz + 1.5 };
        const R = { rect: [box.x0, box.x1, box.z0, box.z1], floorAt: () => top, open: true, pits: [] }, S = { ...box, y0: y, y1: top, kind: 'block' };
        world.regions.push(R); world.solids.push(S);
        // drawn as a stone block, so the frame shows what he climbs
        const m = new THREE.Mesh(new THREE.BoxGeometry(3, h, 3), new THREE.MeshLambertMaterial({ color: 0x7a6a58 })); m.position.set(cx, y + h / 2, cz); scene.add(m);
        return () => { world.regions.splice(world.regions.indexOf(R), 1); world.solids.splice(world.solids.indexOf(S), 1); scene.remove(m); };
      };
    });
    // V: a vault spot tools/climb-spots.cjs finds on Corvel (VAULT=x,z,yaw another), run at from `back` m before it; S an open street
    const [vx, vz, vyaw] = (process.env.VAULT || '25,-40.5,1.57').split(',').map(Number), V = { x: vx, z: vz, yaw: vyaw, back: 3.5 }, S = { x: 81, z: 31 };
    const MOVES = {
      vault: { at: [V.x - Math.sin(V.yaw) * V.back, V.z - Math.cos(V.yaw) * V.back, V.yaw], go: `C.run(${V.yaw})`, every: 4, n: 8, until: 'C.kinds.includes("vault")', lead: 4 },
      climb: { setup: `C.undo = C.ledge(${S.x - 6}, ${S.z - 6}, Math.PI, 1.75)`, at: [S.x - 6, S.z - 6, Math.PI], go: 'C.run(Math.PI)', every: 6, n: 8, until: 'C.kinds.includes("climb")', lead: 2 },
      drop: { at: [S.x - 6, S.z - 9.5, Math.PI, 2], go: 'C.run(Math.PI)', every: 5, n: 8, until: '!Game.player.grounded', lead: 3, after: 'C.undo && C.undo()' },
      start: { at: [S.x - 2, S.z - 14, 0], go: 'C.run(0)', every: 4, n: 7 },
      stop: { at: [S.x - 2, S.z - 14, 0], go: 'C.run(0)', pre: 70, then: 'C.mv = null', every: 4, n: 7 },
      turn: { at: [S.x - 2, S.z - 14, 0], go: 'C.run(0)', pre: 60, then: 'C.run(Math.PI)', every: 5, n: 8 },
    };
    const rows = [];
    for (const id of ids) {
      const M = MOVES[id];
      const shots = await page.evaluate(M => {
        const C = window.__ms, p = Game.player; C.kinds.length = 0;
        if (M.setup) eval(M.setup);
        C.put(...M.at); eval(M.go);
        if (M.until) { for (let i = 0; i < 240 && !eval(M.until); i++) C.step(1); C.step(Math.max(0, M.every * 1 - M.lead)); }
        if (M.pre) C.step(M.pre);
        if (M.then) eval(M.then);
        const out = [];
        for (let k = 0; k < M.n; k++) { out.push(C.shot()); C.step(M.every); }
        C.mv = null; C.step(30);
        if (M.after) eval(M.after);
        return out;
      }, M);
      rows.push({ id, shots });
      console.log(id, shots.map(s => `${s.state}@${s.y3}`).join(' '));
    }
    const sheet = await page.evaluate(async rows => {
      const W = 220, H = 260, cols = Math.max(...rows.map(r => r.shots.length)), cv = document.createElement('canvas'); cv.width = W * cols + 90; cv.height = H * rows.length;
      const g = cv.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, cv.width, cv.height);
      for (let r = 0; r < rows.length; r++) {
        g.fillStyle = '#ffd860'; g.font = 'bold 17px sans-serif'; g.fillText(rows[r].id, 8, r * H + H / 2);
        for (let c = 0; c < rows[r].shots.length; c++) {
          const s = rows[r].shots[c], im = new Image(); im.src = s.src; await im.decode();
          const cw = 300, ch = 355, sx = Math.max(0, Math.min(im.width - cw, s.x * im.width - cw / 2)), sy = Math.max(0, Math.min(im.height - ch, s.y * im.height - ch * 0.5));
          g.drawImage(im, sx, sy, cw, ch, 90 + c * W, r * H, W, H);
        }
      }
      return cv.toDataURL('image/jpeg', 0.86);
    }, rows);
    fs.writeFileSync(path.join(dir, 'move-sheet.jpg'), Buffer.from(sheet.split(',')[1], 'base64'));
    for (const r of rows) { const s = r.shots[Math.floor(r.shots.length / 2) - 1] || r.shots[0]; fs.writeFileSync(path.join(dir, `move-${r.id}.jpg`), Buffer.from(s.src.split(',')[1], 'base64')); }
    console.log('wrote', path.join(dir, 'move-sheet.jpg'));
  } finally {
    await browser.close(); app.server.close();
    if (errors.length) { console.error('page errors:\n' + errors.join('\n')); process.exitCode = 1; }
  }
})();
