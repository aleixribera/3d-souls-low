'use strict';
// The lock-on camera's check (pass 325, Aleix: "Combat camera feels weird, it keeps going sideways ... just pass the
// camera feel issue", "overall camera smoothness, no harsh movements"; docs/camera.md). On Corvel's market (open
// ground) two foes stand still (their brains off); the player holds D, A and S 3 s each unlocked, then, locked on the first, holds right 4 s, left 4 s, then
// the lock switches to the second (as Tab does), he strafes right 3 s, lets the lock go and walks on 2 s. Every step is
// drawn (Game.render, so the camera's feel springs and shakes count) and measured:
//   drift   deg between the drawn camera's heading and the player-to-target line, during the strafes (after 1 s)
//   turn    deg/step the drawn view's turn rate changes in one step (its angular jerk: a snap reads as a spike)
//   keys    deg the camera turned while A, D or S was held 3 s unlocked, before the lock: reported only (pass 361: the free
//           camera now turns behind any run, tools/camera-follow.cjs checks it)
//   accel   m/step the drawn camera's speed changes in one step (its positional jerk)
// Bars (BARS): over one fails, exit 1. --clip=<tag>: the run recorded at 30 fps to docs/scorecard/now/lock-camera-<tag>.mp4.
// --base: without pass 335's clearance (CONFIG.lock.clear), the before of the same build.
// --frames=<tag>: five framing frames to docs/scorecard/now/framing-<explore|duel|pair|close|boss>-<tag>.jpg.
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/lock-camera.cjs [--clip=after] [--frames=after]
require('../tests/low-priority.cjs');
const fs = require('node:fs'), path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');
const flag = k => { const a = process.argv.find(s => s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
const clip = flag('clip'), framesTag = flag('frames'), root = path.join(__dirname, '..'), out = path.join(root, 'docs', 'scorecard', 'now');
const BARS = { driftMean: 15, driftMax: 22, turnMax: 0.6, accelMax: 0.3 };
(async () => {
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ ...(process.platform === 'win32' ? { channel: 'msedge' } : {}), headless: true });
  const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { localStorage.clear(); localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
    localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() })); localStorage.setItem('combatArena.sparring', JSON.stringify({ seen: true, done: true })); });
  await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`);
  await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
  await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); storyRun.draft('corvel'); });
  await page.waitForFunction(() => Game.level && Game.level.id === 'corvel' && Game.loading <= 0, null, { timeout: 90000 });
  if (process.argv.includes('--base')) await page.evaluate(() => { CONFIG.lock.clear.side = CONFIG.lock.clear.up = 0; });   // (pass 335) the framing before its clearance
  await page.evaluate(() => {
    if (storyCutscene.active) storyCutscene.stop(); Game.manualClock = true;
    // Corvel's own foes and its tallest boss, fresh (out of their zones, so nothing sends them home), brains off
    const ids = [...new Set(Game.enemies.filter(e => e.alive() && !e.isBoss() && !e.figure && e.height < 2.6).map(e => e.def))];
    const bossId = (Game.enemies.filter(e => e.alive() && e.isBoss()).sort((a, b) => b.height - a.height)[0] || {}).def || ENEMY_BY_ID.pillagerCaptain;
    for (const z of Game.zones) { for (const a of z.actors) if (a.alive()) { a.hp = 0; a.die(); } z.beaten = true; }
    const make = d => { const e = new Enemy(d, { ...Game.spawnSpec({ spawn: { x: 120, y: 8, z: 120, yaw: 0 } }, 'gated') }); Game.enemies.push(e); e.hp = e.maxHp = 1e6; return e; };
    if (!ids.length) ids.push(ENEMY_BY_ID.hollow);   // a level whose foes wait unspawned: a stand-in
    const foes = [make(ids[0]), make(ids[1] || ids[0])], boss = bossId ? make(bossId) : null;
    for (const g of world.gates) g.open = true;
    const p = Game.player; p.hp = p.maxHp = 1e6;
    const park = (e, x, z) => { e.x = e.px = x; e.z = e.pz = z; e.y = e.py = world.floorY(x, z, 8); e.vx = e.vz = 0; e.step = function (dt) { this.stateTime += dt; this.yaw = this.pyaw = Math.atan2(p.x - this.x, p.z - this.z); }; };
    // (pass 335) how much of the locked foe's body (hips to head, 15 points) the player's own drawn figure covers, as
    // the drawn camera sees it: a ray from the camera to each point that meets one of his meshes first
    const rc = new THREE.Raycaster(), pt = new THREE.Vector3(), dir = new THREE.Vector3(), mine = [];
    const cover = t => {
      if (!mine.length) p.rig.root.traverse(o => { if (o.isMesh) mine.push(o); });
      const C = camera.position, r = (t.bodyRadius ?? t.radius) * 0.6, dx0 = t.x - C.x, dz0 = t.z - C.z, dl = Math.hypot(dx0, dz0) || 1, ux = -dz0 / dl, uz = dx0 / dl;
      const vis = mine.filter(o => { for (let v = o; v; v = v.parent) if (!v.visible) return false; return true; });
      for (const o of vis) if (o.isSkinnedMesh) { o.computeBoundingSphere(); o.computeBoundingBox(); }   // its posed bounds (raycast culls by them)
      let hit = 0, n = 0;
      for (const fy of [0.35, 0.5, 0.65, 0.8, 0.94]) for (const fx of [-1, 0, 1]) {
        pt.set(t.x + ux * r * fx, t.y + t.height * fy, t.z + uz * r * fx); n++;
        dir.copy(pt).sub(C); const L = dir.length(); dir.normalize(); rc.set(C, dir); rc.near = 0; rc.far = L;
        if (rc.intersectObjects(vis, false).length) hit++;
      }
      return hit / n;
    };
    window.__lc = { A: foes[0], B: foes[1], boss, park, cover, held: input.isHeld.bind(input) };
    park(foes[0], 70, 10.5); park(foes[1], 74, 11); if (boss) park(boss, 40, -60);
  });
  const run = async (steps, rec, shotAt) => page.evaluate(([steps, rec]) => {
    const L = window.__lc, p = Game.player, c = Game.cam, rows = [], fwd = new THREE.Vector3();
    for (const s of steps) {
      if (s.name === 'keys-d' && s.i0 !== false) { L.park(L.A, 120, 120); L.park(L.B, 121, 120); }   // no foe near while the keys are held
      if (s.name === 'settle' && s.i0 !== false) { L.park(L.A, 70, 10.5); L.park(L.B, 74, 11); const p = Game.player; p.x = p.px = 70; p.z = p.pz = 6; p.vx = p.vz = 0; Game.retarget = false; Game.updateCamera(0, true); }
      if (s.name === 'close' && s.i0 !== false) { L.park(L.B, 120, 120); L.park(L.A, 70, 8.4); const p = Game.player; p.x = p.px = 70; p.z = p.pz = 6; p.vx = p.vz = 0; p.yaw = p.pyaw = 0; Game.setLock(L.A); Game.updateCamera(0, true); }   // a foe 2.4 m off
      if (s.name === 'big' && s.i0 !== false) { L.park(L.A, 120, 120); if (L.boss) L.park(L.boss, 70, 10.5); const p = Game.player; p.x = p.px = 70; p.z = p.pz = 6; p.vx = p.vz = 0; p.yaw = p.pyaw = 0; if (L.boss) Game.setLock(L.boss); Game.updateCamera(0, true); }   // the tallest boss 4.5 m off
      for (const e of Game.enemies) e.discovered = true;
      if (s.lock !== undefined) { Game.retarget = false; Game.setLock(s.lock ? L[s.lock] : null); if (s.lock) events.emit('switchTarget'); }
      input.isHeld = k => k === s.hold || (!['right', 'left', 'up', 'down'].includes(k) && L.held(k));
      for (let i = 0; i < s.n; i++) {
        if (storyResult.open) storyResult.close(); if (storyCutscene.active) storyCutscene.stop();   // every fight won: the result closed, the run goes on
        Game.update(CONFIG.step); Game.render(1, CONFIG.step); camera.updateMatrixWorld(); camera.getWorldDirection(fwd);
        const t = Game.lock, cover = t ? L.cover(t) : null, line = t ? Math.atan2(t.x - p.x, t.z - p.z) : null, head = Math.atan2(fwd.x, fwd.z);
        rows.push({ ph: s.name, i, cover, dbg: [p.x, p.z, p.state, c.boom, c.len, c.lockSide, c.shoulder, c.pivot && c.pivot.x, c.pivot && c.pivot.z, c.look.x, c.look.y, c.look.z, Game.shake].map(v => typeof v === 'number' ? +v.toFixed(3) : v), yaw: c.yaw, why: t ? null : [L.A.alive(), L.A.asleep, Game.mode, L.A.x.toFixed(1), L.A.z.toFixed(1)].join(','), pos: camera.position.toArray(), f: fwd.toArray(), drift: line === null ? null : Math.abs(Math.atan2(Math.sin(head - line), Math.cos(head - line))) * 180 / Math.PI });
      }
    }
    input.isHeld = L.held;
    return rows;
  }, [steps, rec]);
  const reset = () => page.evaluate(() => { Game.retarget = false; const p = Game.player; p.x = p.px = 70; p.z = p.pz = 6; p.y = p.py = world.floorY(70, 6, 8); p.vx = p.vz = 0; p.yaw = p.pyaw = 0;
    Game.cam.yaw = 0; Game.setLock(null); Game.updateCamera(0, true); });
  await reset();
  const PLAN = [{ name: 'keys-d', hold: 'right', n: 180 }, { name: 'keys-a', hold: 'left', n: 180 }, { name: 'keys-s', hold: 'down', n: 180 }, { name: 'settle', lock: 'A', n: 60 }, { name: 'strafe-right', hold: 'right', n: 240 }, { name: 'strafe-left', hold: 'left', n: 240 },
    { name: 'switch', lock: 'B', n: 90 }, { name: 'strafe-right-2', hold: 'right', n: 180 }, { name: 'release', lock: null, n: 30 }, { name: 'walk', hold: 'up', n: 120 },
    { name: 'close', lock: 'A', n: 60 }, { name: 'orbit-close', hold: 'right', n: 180 }, { name: 'big', lock: 'boss', n: 60 }, { name: 'orbit-big', hold: 'left', n: 180 }];
  let rows = [];
  if (clip) {
    const dir = fs.mkdtempSync(path.join(root, '.scratch', 'lockclip-')); let nf = 0;
    for (const s of PLAN) for (let i = 0; i < s.n; i += 2) {
      rows.push(...await run([{ ...s, n: 2, ...(i ? { lock: undefined, i0: false } : {}) }]));
      await page.screenshot({ path: path.join(dir, `f${String(nf++).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 85 });
    }
    const mp4 = path.join(out, `lock-camera-${clip}.mp4`);
    const enc = c => require('node:child_process').execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(dir, 'f%05d.jpg'), '-an', ...c, '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4]);
    try { enc(['-c:v', 'libx264', '-crf', '26']); } catch { try { enc(['-c:v', 'libopenh264', '-b:v', '3M']); } catch { enc(['-c:v', 'mpeg4', '-q:v', '3']); } }   // the laptop's ffmpeg has no x264
    fs.rmSync(dir, { recursive: true, force: true }); console.log(`clip ${mp4}: ${nf} frames`);
  } else rows = await run(PLAN);
  // the measures
  if (flag('dump')) { const [ph, i] = flag('dump').split(':'); for (const r of rows.filter(r => r.ph === ph && Math.abs(r.i - +i) <= 3)) console.log(r.i, r.pos.map(v => v.toFixed(3)).join(' '), JSON.stringify(r.dbg)); }
  const drift = rows.filter(r => r.drift !== null && /strafe/.test(r.ph) && r.i >= 60).map(r => r.drift);
  const turn = [], accel = [];
  for (let i = 2; i < rows.length; i++) {
    const [a, b, d] = [rows[i - 2], rows[i - 1], rows[i]];
    if (['settle', 'close', 'big'].includes(d.ph) && d.i < 3) continue;   // the teleport back to the foes
    const ang = (u, v) => Math.acos(Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2])) * 180 / Math.PI;
    turn.push({ v: Math.abs(ang(b.f, d.f) - ang(a.f, b.f)), ph: d.ph, i: d.i });
    accel.push({ v: Math.hypot(...[0, 1, 2].map(k => d.pos[k] - 2 * b.pos[k] + a.pos[k])), ph: d.ph, i: d.i });
  }
  const st = l => { if (!l.length) return { mean: NaN, p95: NaN, max: NaN }; const s = [...l].sort((x, y) => x - y); return { mean: +(s.reduce((x, y) => x + y, 0) / s.length).toFixed(2), p95: +s[Math.floor(s.length * 0.95)].toFixed(3), max: +s[s.length - 1].toFixed(3) }; };
  const worst = l => l.reduce((m, r) => r.v > m.v ? r : m, { v: -1 });
  const res = { lockedSteps: rows.filter(r => r.drift !== null).length, lockLost: rows.filter(r => r.drift === null && /strafe|switch|settle/.test(r.ph)).map(r => r.ph + ':' + r.i + ':' + r.why).slice(0, 3), drift: st(drift), turn: st(turn.map(r => r.v)), accel: st(accel.map(r => r.v)), worstTurn: worst(turn), worstAccel: worst(accel) };
  // (pass 335) the foe covered by the player: mean share of its upper body, and the steps where half or more is covered
  res.cover = {}; for (const k of ['strafe', 'close', 'big']) { const l = rows.filter(r => r.cover !== null && r.cover !== undefined && (k === 'strafe' ? /^strafe/.test(r.ph) : r.ph.endsWith(k))).map(r => r.cover);
    res.cover[k] = { mean: l.length ? +(l.reduce((a, b) => a + b, 0) / l.length).toFixed(3) : null, half: l.filter(v => v >= 0.5).length, steps: l.length }; }
  // held A, D or S unlocked: how far the camera turned (deg) in each 3 s
  res.keysTurn = {}; for (const k of ['keys-d', 'keys-a', 'keys-s']) { const r = rows.filter(q => q.ph === k); res.keysTurn[k] = +(Math.abs(Math.atan2(Math.sin(r[r.length - 1].yaw - r[0].yaw), Math.cos(r[r.length - 1].yaw - r[0].yaw))) * 180 / Math.PI).toFixed(1); }
  const byPh = {}; for (const r of turn) byPh[r.ph] = Math.max(byPh[r.ph] || 0, +r.v.toFixed(3)); res.turnByPhase = byPh;
  const byPa = {}; for (const r of accel) byPa[r.ph] = Math.max(byPa[r.ph] || 0, +r.v.toFixed(4)); res.accelByPhase = byPa;
  if (framesTag) {
    res.frameCover = {};
    const shot = async (name, set) => { await page.evaluate(set); await run([{ name, n: 90 }]); res.frameCover[name] = await page.evaluate(() => { const t = Game.lock; if (!t) return null; const top = new THREE.Vector3(t.x, t.y + t.height, t.z).project(camera).y; return { cover: +window.__lc.cover(t).toFixed(2), top: +top.toFixed(2) }; });   // top: the foe's head on screen (1 the top edge)
      await page.screenshot({ path: path.join(out, `framing-${name}-${framesTag}.jpg`), type: 'jpeg', quality: 85 }); };
    await reset();
    await shot('explore', () => { Game.setLock(null); const L = window.__lc; L.park(L.A, 120, 120); L.park(L.B, 121, 120); if (L.boss) L.park(L.boss, 40, -60); });
    await reset();
    await shot('duel', () => { const L = window.__lc; L.park(L.A, 70, 10); if (L.boss) L.park(L.boss, 40, -60); Game.retarget = false; Game.setLock(L.A); });
    await shot('pair', () => { const L = window.__lc; L.park(L.B, 72.5, 10.5); });
    await shot('close', () => { const L = window.__lc; L.park(L.B, 72.4, 8.6); L.park(L.A, 70, 8.4); Game.setLock(L.A); });   // (pass 335) in close: one foe 2.4 m off, the other beside it
    await reset();
    await shot('boss', () => { const L = window.__lc; L.park(L.A, 120, 120); L.park(L.B, 121, 120); if (L.boss) { L.park(L.boss, 70, 11.5); Game.retarget = false; Game.setLock(L.boss); } });
    res.boss = await page.evaluate(() => window.__lc.boss ? window.__lc.boss.def.id + ' ' + window.__lc.boss.height.toFixed(1) + ' m' : 'none');
  }
  await browser.close(); app.server.close();
  console.log(JSON.stringify(res, null, 1));
  // (pass 335) the bars hold pass 325's walk; the close and big orbits only report their jerk (orbit-big's 0.33 m/step at the
  // market's wall was there before pass 335: BACKLOG)
  const old = l => Math.max(...l.filter(r => !/close|big|keys/.test(r.ph)).map(r => r.v));   // (pass 361) the held keys are a free run now, into the market's wall: tools/camera-follow.cjs and camera-walk.cjs judge it
  const over = [['driftMean', res.drift.mean], ['driftMax', res.drift.max], ['turnMax', old(turn)], ['accelMax', old(accel)]].filter(([k, v]) => v > BARS[k]).map(([k]) => k);
  if (errors.length) console.log('page errors: ' + errors.join(' | '));
  console.log(over.length || errors.length ? `FAIL: over the bar: ${over.join(', ')}` : 'ok: drift and jerk under their bars');
  process.exit(over.length || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
