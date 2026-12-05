'use strict';
// The free camera's follow check (pass 361, Aleix's third play, docs/story/aleix-play-2026-12-05.md notes 1 and 3: "I keep
// walking in the opposite direction of the camera and it doesn't move", "I am running laterally, and the camera doesn't
// straighten up", "the camera should be smooth"; docs/camera.md). On open ground in Corvel, no foe near, unlocked, the keys
// held through the game's own input (--level=gull-rock: the tutorial's yard, small: a run meets its rails) (Game.update, Game.render: the drawn camera, its feel springs counted):
//   back   S held 3 s from a still start: the drawn view ends within BARS.behind deg of the player's run
//   side   D held 3 s: the same
//   tap    S tapped 0.2 s (a turn on the spot), then still: the view turns under BARS.tap deg in the tap's first 0.25 s (no
//          whip), then (pass 406, Aleix: "it should straighten to where the character is looking as well") settles within
//          BARS.settle deg of behind his facing within BARS.settleIn s of the key's release and stays there, smoothly: its turn
//          speed never reverses and it never passes his facing by more than BARS.over deg
//   stop   D held 1 s (a sideways run, the camera short of behind him), then still: the same settle, timed from the release
//   taps   W held 6 s with small D and A taps (0.15 s, every 0.6 s, from 1 s): the drawn view's yaw and the camera's
//          sideways position may reverse no more often, and no sooner after each other, than the player's own facing
//          and sideways position do (a zigzag count with a small hysteresis: REV; the gap within GAP); `swing` the mean size
// sidetap (pass 412, Aleix: "the current camera always tends to turn as soon as you move left, even if you wanted to keep
//          looking straight") A tapped 0.25 s from standing, then 1.5 s still: a sidestep, he keeps facing on and the drawn
//          view turns under BARS.side deg throughout
// sidehold A held 2.5 s: under BARS.side deg through the sidestep's 0.7 s, then he turns and the view swings round slowly:
//          by the end over BARS.swing deg, its turn speed never over BARS.swingRate deg/s
// cleared  each Corvel zone with a way on, won with the camera looking straight back: within 2 s (no key) the view faces
//          the way on (BARS.way deg), then W alone held 3 s walks toward it
// --clip=<tag>: two clips at 30 fps to docs/scorecard/now/camera-follow-<tag>.mp4 (back, side, tap) and
// camera-taps-<tag>.mp4 (taps), the held keys written in a corner. Exit 1 over a bar.
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/camera-follow.cjs [--level=corvel|gull-rock] [--clip=after] [--before]
//   (--before: the settle switched off, as before pass 406; --no-sidestep: the sidestep off, as before pass 412)
require('../tests/low-priority.cjs');
const fs = require('node:fs'), path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');
const flag = k => { const a = process.argv.find(s => s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
const clip = flag('clip'), root = path.join(__dirname, '..'), out = path.join(root, 'docs', 'scorecard', 'now');
const BARS = { behind: 30, tap: 10, way: 30, settle: 20, settleIn: 1.5, over: 5, side: 5, swing: 30, swingRate: 120 };
const REV = { camYaw: 0.5, faceYaw: 2, side: 0.03, settle: 0.05 };   // deg, deg, m, rad/s: a swing (a settle's turn speed) smaller than this is not a reversal
const GAP = 0.8;   // a camera reversal may come this share of the player's shortest gap after the last (a lag shifts each a little)
// open ground: the market's middle, the run along open z (the camera's yaw at the start of each phase)
const LEVEL = flag('level') || 'corvel';   // (the VISION rule: a camera change is proved on every built level) gull-rock too
const SPOT = { corvel: { x: 58, z: 22, yaw: Math.PI / 2 }, 'gull-rock': { x: 4, z: 0.5, yaw: Math.PI / 2 } }[LEVEL];
(async () => {
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ ...(process.platform === 'win32' ? { channel: 'msedge' } : {}), headless: true });
  const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { localStorage.clear(); localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
    localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() })); localStorage.setItem('combatArena.sparring', JSON.stringify({ seen: true, done: true })); });
  await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`);
  await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
  if (process.argv.includes('--before')) await page.evaluate(() => { CONFIG.camera.follow.settle.delay = 1e9; });   // (pass 406) as before the settle
  if (process.argv.includes('--no-sidestep')) await page.evaluate(() => { CONFIG.camera.sidestep.hold = -1; });   // (pass 412) as before the sidestep
  await page.evaluate(LEVEL => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); storyRun.draft(LEVEL); }, LEVEL);
  await page.waitForFunction(id => Game.level && Game.level.id === id && Game.loading <= 0, LEVEL, { timeout: 90000 });
  await page.addStyleTag({ content: '#storyCut,#lesson,.world-hint{display:none!important} #cfKeys{position:fixed;left:14px;bottom:12px;font:bold 22px sans-serif;color:#fff;text-shadow:0 0 4px #000;z-index:99}' });
  await page.evaluate(() => {
    if (storyCutscene.active) storyCutscene.stop(); Game.manualClock = true;
    for (const z of Game.zones) { for (const a of z.actors) if (a.alive()) { a.hp = 0; a.die(); } z.beaten = true; }
    for (let i = 0; i < 60; i++) Game.update(CONFIG.step);
    for (const g of world.gates) g.open = true;
    for (const z of Game.zones) z.gate.open = true;
    for (let i = 0; i < 30; i++) Game.update(CONFIG.step);
    for (const e of Game.enemies) if (e.alive()) { e.x = e.px = 400; e.z = e.pz = 400; e.step = function (dt) { this.stateTime += dt; }; }
    const p = Game.player; p.hp = p.maxHp = 1e6;
    const d = document.createElement('div'); d.id = 'cfKeys'; document.body.appendChild(d);
    window.__cf = { held: input.isHeld.bind(input), label: d };
  });
  const reset = s => page.evaluate(s => { if (storyResult.open) storyResult.close(); if (storyCutscene.active) storyCutscene.stop(); const p = Game.player; p.x = p.px = s.x; p.z = p.pz = s.z; p.y = p.py = world.floorY(s.x, s.z, 8); p.vx = p.vz = 0;
    p.yaw = p.pyaw = s.yaw; Game.setLock(null); Game.retarget = false; Game.cam.yaw = s.yaw; Game.updateCamera(0, true); Game.cam.wayOn = null;
    return [Game.mode, p.state, p.alive()]; }, s);
  // one phase: `keys(t)` the keys held at t s (a function body), `n` steps
  const run = (name, keys, n, i0) => page.evaluate(([name, keys, n, i0]) => {
    const p = Game.player, c = Game.cam, rows = [], fwd = new THREE.Vector3(), held = new Function('t', keys), F = window.__cf;
    for (let i = i0; i < i0 + n; i++) {
      const k = held(i * CONFIG.step); F.label.textContent = k.map(x => ({ up: 'W', down: 'S', left: 'A', right: 'D' })[x]).join(' + ');
      input.isHeld = a => k.includes(a) || (!['right', 'left', 'up', 'down'].includes(a) && F.held(a));
      if (storyResult.open) storyResult.close(); if (storyCutscene.active) storyCutscene.stop();   // every fight won: the result closed, the run goes on
      Game.update(CONFIG.step); Game.render(1, CONFIG.step); camera.updateMatrixWorld(); camera.getWorldDirection(fwd);
      rows.push({ ph: name, i, view: Math.atan2(fwd.x, fwd.z), face: p.yaw, run: Math.hypot(p.vx, p.vz) > 0.5 ? Math.atan2(p.vx, p.vz) : null, pos: camera.position.toArray(), p: [p.x, p.z], k: k.join('+'), w: c.wayOn ? 'way' : '', mh: +Game.mouseHold.toFixed(2), kv: c.keyV || 0, rc: !!c.recenter, cl: +(c.clearV || 0).toFixed(4), fv: +(c.followV || 0).toFixed(4), bm: +(c.boom ?? 1).toFixed(3) });
    }
    input.isHeld = F.held;
    return rows;
  }, [name, keys, n, i0]);
  const PHASES = [
    { name: 'back', keys: "return ['down']", n: 180, clip: 'follow' },
    { name: 'side', keys: "return ['right']", n: 180, clip: 'follow' },
    { name: 'tap', keys: "return t < 0.2 ? ['down'] : []", n: 150, clip: 'follow', up: 0.2 },
    { name: 'stop', keys: "return t < 1 ? ['right'] : []", n: 180, clip: 'follow', up: 1 },
    { name: 'sidetap', keys: "return t < 0.25 ? ['left'] : []", n: 105, clip: 'follow' },
    { name: 'sidehold', keys: "return ['left']", n: 150, clip: 'follow' },
    { name: 'taps', keys: "const k = ['up']; if (t >= 1 && t < 5.5) { const j = Math.floor((t - 1) / 0.6), f = (t - 1) - j * 0.6; if (f < 0.15) k.push(j % 2 ? 'left' : 'right'); } return k;", n: 360, clip: 'taps' },
  ];
  const res = {}, all = {}, dirs = {};   // dirs: the clips' frame folders
  for (const P of PHASES) {
    const st = await reset(SPOT); if (P.name === 'back') console.log('mode, state, alive:', st.join(' '));
    let rows = [];
    if (clip) {
      const dir = dirs[P.clip] || (dirs[P.clip] = { d: fs.mkdtempSync(path.join(root, '.scratch', 'followclip-')), n: 0 });
      for (let i = 0; i < P.n; i += 2) {
        rows.push(...await run(P.name, P.keys, 2, i));
        await page.screenshot({ path: path.join(dir.d, `f${String(dir.n++).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 85 });
      }
    } else rows = await run(P.name, P.keys, P.n, 0);
    all[P.name] = rows;
  }
  if (process.env.CF_DUMP) fs.writeFileSync(process.env.CF_DUMP, JSON.stringify(all));   // (pass 392) every step of every phase, for a trace
  if (clip && LEVEL === 'corvel') {   // the after-fight moment on film: the market won with the camera looking back, 2.5 s still, then W alone
    const d = fs.mkdtempSync(path.join(root, '.scratch', 'followclip-')); let n = 0;
    await page.evaluate(() => { const z = Game.zones.find(q => q.id === 'cv-market'), m = z.members[0], s = m.spawn || m, w = z.way, p = Game.player, c = Game.cam;
      p.x = p.px = s.x; p.z = p.pz = s.z; p.y = p.py = world.floorY(s.x, s.z, 2); p.vx = p.vz = 0;
      const back = Math.atan2(w.x - p.x, w.z - p.z) + Math.PI; p.yaw = p.pyaw = back; Game.setLock(null); Game.retarget = false; c.yaw = back; Game.updateCamera(0, true);
      z.gate.open = false; z.beaten = true; });
    for (let i = 0; i < 330; i += 2) { await run('won', "return t < 2.5 ? [] : ['up']", 2, i); await page.screenshot({ path: path.join(d, `f${String(n++).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 85 }); }
    dirs.won = { d, n };
  }
  // (check 2) each won fight of Corvel: the player on its first foe's spot, the camera looking straight back (away from the
  // way on), the zone won as a last blow wins it; 2 s with no key, then W alone held 3 s
  res.cleared = await page.evaluate(([T, W]) => {
    const p = Game.player, c = Game.cam, F = window.__cf, fwd = new THREE.Vector3(), out = {};
    for (const z of Game.zones) {
      const m = z.members[0], s = m && (m.spawn || m), w = z.way;
      if (!w || !s || s.x === undefined) continue;
      if (storyResult.open) storyResult.close(); if (storyCutscene.active) storyCutscene.stop();
      p.x = p.px = s.x; p.z = p.pz = s.z; p.y = p.py = world.floorY(s.x, s.z, (z.floor ?? s.y ?? 0) + 2); p.vx = p.vz = 0;
      const back = Math.atan2(w.x - p.x, w.z - p.z) + Math.PI;
      p.yaw = p.pyaw = back; Game.setLock(null); Game.retarget = false; c.yaw = back; Game.updateCamera(0, true);
      z.gate.open = false; z.beaten = true;
      const view = () => { Game.render(1, CONFIG.step); camera.updateMatrixWorld(); camera.getWorldDirection(fwd); return Math.atan2(fwd.x, fwd.z); };
      const off = () => Math.abs(angDiff(view(), Math.atan2(w.x - p.x, w.z - p.z))) * 180 / Math.PI;
      input.isHeld = a => !['right', 'left', 'up', 'down'].includes(a) && F.held(a);
      let within = null;
      for (let i = 0; i < T; i++) { Game.update(CONFIG.step); if (storyCutscene.active) storyCutscene.stop(); if (within === null && off() <= W) within = +((i + 1) / 60).toFixed(2); }
      const at2 = off(), yawOff = Math.abs(angDiff(c.yaw, Math.atan2(w.x - p.x, w.z - p.z))) * 180 / Math.PI, d0 = Math.hypot(w.x - p.x, w.z - p.z), x0 = p.x, z0 = p.z;
      input.isHeld = a => a === 'up' || (!['right', 'left', 'up', 'down'].includes(a) && F.held(a));
      let dMin = d0;
      for (let i = 0; i < 180; i++) { Game.update(CONFIG.step); if (storyCutscene.active) storyCutscene.stop(); if (storyResult.open) storyResult.close(); dMin = Math.min(dMin, Math.hypot(w.x - p.x, w.z - p.z)); }
      input.isHeld = F.held;
      const walked = Math.hypot(p.x - x0, p.z - z0);
      out[z.id] = { faceIn: within, offAt2s: +at2.toFixed(1), yawOff: +yawOff.toFixed(1), wayOn: !!c.wayOn, wayFrom: +d0.toFixed(1), closest: +dMin.toFixed(1), walked: +walked.toFixed(1), on: dMin < 3 || d0 - dMin >= 0.6 * Math.min(walked, d0) };
    }
    return out;
  }, [120, BARS.way]);
  const deg = r => r * 180 / Math.PI, ad = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  const end = l => l[l.length - 1];
  for (const k of ['back', 'side']) { const r = end(all[k]), moved = Math.hypot(r.p[0] - SPOT.x, r.p[1] - SPOT.z);
    res[k] = { offBehind: +Math.abs(deg(ad(r.view, r.run ?? r.face))).toFixed(1), turned: +Math.abs(deg(ad(r.view, all[k][0].view))).toFixed(1), moved: +moved.toFixed(1) }; }
  { const l = all.tap, v0 = l[0].view; res.tap = { maxTurn: +Math.max(...l.filter(r => r.i < 15).map(r => Math.abs(deg(ad(r.view, v0))))).toFixed(1) }; }
  // (pass 412) the sidestep: the most the view turned in the tap (all of it) or the hold's first 0.7 s, and the hold's end
  { const most = (l, n) => +Math.max(...l.filter(r => r.i < n).map(r => Math.abs(deg(ad(r.view, l[0].view))))).toFixed(1);
    const h = all.sidehold; let rate = 0; for (let i = 1; i < h.length; i++) rate = Math.max(rate, Math.abs(deg(ad(h[i].view, h[i - 1].view))) * 60);
    res.sidetap = { maxTurn: most(all.sidetap, 999), faceTurn: +Math.max(...all.sidetap.map(r => Math.abs(deg(ad(r.face, all.sidetap[0].face))))).toFixed(1) };
    res.sidehold = { firstTurn: most(h, 42), endTurn: +Math.abs(deg(ad(end(h).view, h[0].view))).toFixed(1), maxRate: +rate.toFixed(1) }; }
  // (pass 406) the settle behind his facing once he stands: when the view comes within BARS.settle of it for good, the
  // most it passed his facing, and whether its turn speed ever reversed (a wobble)
  for (const P of PHASES.filter(q => q.up)) {
    const l = all[P.name].filter(r => r.i >= Math.round(P.up / (1 / 60))), off = l.map(r => deg(ad(r.view, r.face)));
    let last = -1; off.forEach((o, i) => { if (Math.abs(o) > BARS.settle) last = i; });
    const s0 = Math.sign(off[0]) || 1, over = Math.max(0, ...off.map(o => -o * s0));
    let rev = 0, prev = 0; for (let i = 1; i < l.length; i++) { const w = ad(l[i].view, l[i - 1].view) * 60; if (Math.abs(w) > REV.settle && prev && Math.sign(w) !== Math.sign(prev)) rev++; if (Math.abs(w) > REV.settle) prev = w; }
    Object.assign(res[P.name] || (res[P.name] = {}), { offAtStop: +Math.abs(off[0]).toFixed(1), settledIn: last + 1 < l.length ? +((last + 1) / 60).toFixed(2) : null, offEnd: +Math.abs(off[off.length - 1]).toFixed(1), overshoot: +over.toFixed(1), reversals: rev });
  }
  // zigzags: the turning points of a series with a hysteresis `h`: [count, the shortest gap between two, in steps]
  const zig = (xs, h) => { let dirn = 0, hi = xs[0], lo = xs[0], hiAt = 0, loAt = 0; const turns = [];
    for (let i = 1; i < xs.length; i++) { const x = xs[i];
      if (dirn >= 0) { if (x > hi) { hi = x; hiAt = i; } if (x < hi - h) { if (dirn > 0) turns.push(hiAt); dirn = -1; lo = x; loAt = i; continue; } }
      if (dirn <= 0) { if (x < lo) { lo = x; loAt = i; } if (x > lo + h) { if (dirn < 0) turns.push(loAt); dirn = 1; hi = x; hiAt = i; } } }
    let gap = Infinity, swing = 0; for (let i = 1; i < turns.length; i++) { gap = Math.min(gap, turns[i] - turns[i - 1]); swing += Math.abs(xs[turns[i]] - xs[turns[i - 1]]); }
    return { n: turns.length, gap, swing: turns.length > 1 ? +(swing / (turns.length - 1)).toFixed(2) : 0 }; };
  { const l = all.taps.filter(r => r.i >= 50), unwrap = xs => { const o = [xs[0]]; for (let i = 1; i < xs.length; i++) o.push(o[i - 1] + ad(xs[i], xs[i - 1])); return o.map(deg); };
    const v = unwrap(l.map(r => r.view)), f = unwrap(l.map(r => r.face));
    // sideways: across the run's own line (the camera's yaw at the start)
    const a = SPOT.yaw, sx = Math.cos(a), sz = -Math.sin(a), camSide = l.map(r => r.pos[0] * sx + r.pos[2] * sz), plSide = l.map(r => r.p[0] * sx + r.p[1] * sz);
    const cy = zig(v, REV.camYaw), fy = zig(f, REV.faceYaw), cs = zig(camSide, REV.side), ps = zig(plSide, REV.side);
    let jerk = 0; for (let i = 2; i < l.length; i++) jerk = Math.max(jerk, Math.hypot(...[0, 1, 2].map(k => l[i].pos[k] - 2 * l[i - 1].pos[k] + l[i - 2].pos[k])));
    res.taps = { camYaw: cy, faceYaw: fy, camSide: cs, playerSide: ps, viewSpan: +(Math.max(...v) - Math.min(...v)).toFixed(1), faceSpan: +(Math.max(...f) - Math.min(...f)).toFixed(1), jerkMax: +jerk.toFixed(4) };
    res.taps.ok = cy.n <= fy.n && cy.gap >= fy.gap * GAP && cs.n <= ps.n && cs.gap >= ps.gap * GAP; }
  if (clip) for (const [name, d] of Object.entries(dirs)) {
    const mp4 = path.join(out, `camera-${name}${LEVEL === 'corvel' ? '' : '-' + LEVEL}-${clip}.mp4`);
    const enc = c => require('node:child_process').execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(d.d, 'f%05d.jpg'), '-an', ...c, '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4]);
    try { enc(['-c:v', 'libx264', '-crf', '26']); } catch { try { enc(['-c:v', 'libopenh264', '-b:v', '3M']); } catch { enc(['-c:v', 'mpeg4', '-q:v', '3']); } }
    fs.rmSync(d.d, { recursive: true, force: true }); console.log(`clip ${mp4}: ${d.n} frames`);
  }
  if (flag('dump')) for (const r of all[flag('dump')].filter((r, i) => i % 6 === 0)) console.log(r.i, r.k, deg(r.view).toFixed(1), deg(r.face).toFixed(1), r.p.map(v => v.toFixed(2)).join(','), r.pos.map(v => v.toFixed(2)).join(','), r.w, r.mh, r.kv, r.rc);
  await browser.close(); app.server.close();
  console.log(JSON.stringify(res, null, 1));
  const over = [];
  for (const k of ['back', 'side']) if (!(res[k].offBehind <= BARS.behind)) over.push(`${k} ${res[k].offBehind} deg off behind`);
  if (!(res.tap.maxTurn <= BARS.tap)) over.push(`tap turned ${res.tap.maxTurn} deg`);
  for (const k of ['tap', 'stop']) { const r = res[k];
    if (r.settledIn === null || r.settledIn > BARS.settleIn) over.push(`${k}: not within ${BARS.settle} deg of his facing in ${BARS.settleIn} s (${r.settledIn})`);
    if (r.overshoot > BARS.over || r.reversals) over.push(`${k}: the settle overshot ${r.overshoot} deg, reversed ${r.reversals}x`); }
  if (!res.taps.ok) over.push('taps: the camera reverses faster than the player');
  if (!(res.sidetap.maxTurn < BARS.side)) over.push(`sidetap: the view turned ${res.sidetap.maxTurn} deg`);
  // (the hold's run meets Gull Rock's yard walls within a second, and the camera swings off them: its bars on open ground only)
  if (LEVEL === 'corvel') if (!(res.sidehold.firstTurn < BARS.side) || !(res.sidehold.endTurn > BARS.swing) || !(res.sidehold.maxRate <= BARS.swingRate)) over.push(`sidehold: ${JSON.stringify(res.sidehold)}`);
  for (const [id, r] of Object.entries(res.cleared)) if (r.faceIn === null || !(r.offAt2s <= BARS.way) || !r.on) over.push(`${id}: ${r.faceIn === null ? 'not facing the way on in 2 s' : r.on ? r.offAt2s + ' deg off the way at 2 s' : 'W alone does not walk on'}`);
  if (errors.length) console.log('page errors: ' + errors.join(' | '));
  console.log(over.length || errors.length ? `FAIL: ${over.join('; ')}` : 'ok: the camera follows behind, settles behind his facing, no whip, no shake');
  process.exit(over.length || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
