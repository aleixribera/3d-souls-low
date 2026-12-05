'use strict';
// The sight hold (pass 392, Aleix, docs/story/aleix-play-2026-12-05.md: "Kind of lock the camera into that when the player
// gets close, just like games do it, and then, once the player moves that way, unlock its subtle lock"; Game.nearSight).
// For each of the level's `sights`: the player is placed `--from` m (else 0.6 of its r) short of it, the camera looking straight away from it
// (the worst case), on its own floor with a clear walk to it, and walks a step away and stops (the game's own keys). Then, with no key:
//   turn   within TURN s the view faces the sight (BAR deg), with no overshoot past OVER deg
//   still  it holds there while he stands
//   go     W alone then walks toward it and the hold lets go within GO s (the follow takes over)
// --clip=<tag>: docs/scorecard/now/camera-sight-<level>-<tag>.mp4 at 30 fps, the held key written in a corner.
// Exit 1 over a bar. Usage: node tools/browser-lock.cjs run <pass> -- node tools/sight-hold.cjs [--level=gull-rock|corvel] [--clip=after]
require('../tests/low-priority.cjs');
const fs = require('node:fs'), path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');
const flag = k => { const a = process.argv.find(s => s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
const LEVEL = flag('level') || 'gull-rock', clip = flag('clip'), FROM = flag('from') ? +flag('from') : null;   // else 0.6 of its r
const root = path.join(__dirname, '..'), out = path.join(root, 'docs', 'scorecard', 'now');
const BAR = 12, OVER = 8, TURN = 4, GO = 2;
(async () => {
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ ...(process.platform === 'win32' ? { channel: 'msedge' } : {}), headless: true });
  const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { localStorage.clear(); localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
    localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() })); localStorage.setItem('combatArena.sparring', JSON.stringify({ seen: true, done: true })); });
  await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`);
  await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
  await page.evaluate(L => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); storyRun.draft(L); }, LEVEL);
  await page.waitForFunction(id => Game.level && Game.level.id === id && Game.loading <= 0, LEVEL, { timeout: 90000 });
  await page.addStyleTag({ content: '#storyCut,#lesson,.world-hint{display:none!important} #shKeys{position:fixed;left:14px;bottom:12px;font:bold 22px sans-serif;color:#fff;text-shadow:0 0 4px #000;z-index:99}' });
  const sights = await page.evaluate(() => {
    if (storyCutscene.active) storyCutscene.stop(); Game.manualClock = true;
    for (const z of Game.zones) { for (const a of z.actors) if (a.alive()) { a.hp = 0; a.die(); } z.beaten = true; }
    for (let i = 0; i < 60; i++) Game.update(CONFIG.step);
    for (const g of world.gates) g.open = true;
    for (const z of Game.zones) z.gate.open = true;
    for (const e of Game.enemies) if (e.alive()) { e.x = e.px = 400; e.z = e.pz = 400; e.step = function (dt) { this.stateTime += dt; }; }
    const p = Game.player; p.hp = p.maxHp = 1e6;
    const d = document.createElement('div'); d.id = 'shKeys'; document.body.appendChild(d);
    window.__sh = { held: input.isHeld.bind(input), label: d };
    return (Game.level.sights || []).map(s => ({ ...s }));
  });
  if (!sights.length) { console.log(`${LEVEL}: no sights`); process.exit(1); }
  const res = {}, over = [];
  for (const s of sights) {
    const dir = fs.mkdtempSync(path.join(root, '.scratch', 'sightclip-')); let n = 0;
    // a floor spot FROM m short of it (the first on a floor, turning round it), the camera looking straight away
    const ok = await page.evaluate(([s, FROM]) => {
      const p = Game.player, c = Game.cam, y0 = world.floorY(s.x, s.z, 40);
      for (let k = 0; k < 24; k++) {   // on the sight's own floor (her deck, not the jetty under her rail)
        const a = k * Math.PI / 12, x = s.x - Math.sin(a) * FROM, z = s.z - Math.cos(a) * FROM, y = world.floorY(x, z, 40);
        if (!Number.isFinite(y) || Math.abs(y - y0) > 0.5 || Game.boomFit(x, y + 0.5, z, s.x - x, 0, s.z - z, 0.05) < 1) continue;   // a clear walk to it (no rail between)
        p.x = p.px = x; p.z = p.pz = z; p.y = p.py = y; p.vx = p.vz = 0;
        const away = Math.atan2(x - s.x, z - s.z);
        p.yaw = p.pyaw = away; Game.setLock(null); Game.retarget = false; c.yaw = away; c.wayOn = null; c.sightsUsed = null; Game.updateCamera(0, true);
        return true;
      }
      return false;
    }, [s, FROM ?? s.r * 0.6]);
    if (!ok) { over.push(`${s.id}: no floor near it`); continue; }
    const run = (keys, steps) => page.evaluate(([s, keys, steps]) => {
      const p = Game.player, c = Game.cam, F = window.__sh, fwd = new THREE.Vector3(), rows = [];
      F.label.textContent = keys.map(x => ({ up: 'W', down: 'S', left: 'A', right: 'D' })[x]).join(' + ');
      input.isHeld = a => keys.includes(a) || (!['right', 'left', 'up', 'down'].includes(a) && F.held(a));
      for (let i = 0; i < steps; i++) {
        Game.update(CONFIG.step); Game.render(1, CONFIG.step); camera.updateMatrixWorld(); camera.getWorldDirection(fwd);
        const to = Math.atan2(s.x - p.x, s.z - p.z), view = Math.atan2(fwd.x, fwd.z);
        rows.push({ off: angDiff(view, to) * 180 / Math.PI, hold: !!(c.wayOn && c.wayOn.sight), d: Math.hypot(s.x - p.x, s.z - p.z), at: [+p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1)], st: p.state });
      }
      input.isHeld = F.held;
      return rows;
    }, [s, keys, steps]);
    const film = async (keys, steps) => { const rows = []; for (let i = 0; i < steps; i += 2) { rows.push(...await run(keys, Math.min(2, steps - i))); if (clip) await page.screenshot({ path: path.join(dir, `f${String(n++).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 85 }); } return rows; };
    await film(['up'], 12);                       // a step away from it, then stop
    const stand = await film([], TURN * 60 + 60);  // no key: it turns to the sight and holds
    const go = await film(['up'], GO * 60);       // W alone: toward it, and the hold lets go
        const turnAt = stand.findIndex(r => Math.abs(r.off) <= BAR);
    const near = stand.findIndex(r => Math.abs(r.off) < 90), past = near < 0 ? 0 : Math.max(0, ...stand.slice(near).map(r => Math.sign(r.off) === -Math.sign(stand[near].off) ? Math.abs(r.off) : 0));   // past it once it has come round (a start at 180 has no side)
    const held = stand.slice(-30).every(r => r.hold && Math.abs(r.off) <= BAR);
    const letGo = go.findIndex(r => !r.hold), closer = go[0].d - Math.min(...go.map(r => r.d));   // the nearest it came (W walks on past it)
    res[s.id] = { start: +Math.abs(stand[0].off).toFixed(1), faceIn: turnAt < 0 ? null : +((turnAt + 1) / 60).toFixed(2), past: +past.toFixed(1), held, letGoIn: letGo < 0 ? null : +((letGo + 1) / 60).toFixed(2), closer: +closer.toFixed(1), from: go[0].at, to: go[go.length - 1].at, mid: go[40].at, st: go[go.length - 1].st, offGo: +go[go.length - 1].off.toFixed(1) };
    const r = res[s.id];
    if (r.faceIn === null || r.faceIn > TURN) over.push(`${s.id}: not facing it in ${TURN} s`);
    if (r.past > OVER) over.push(`${s.id}: turned ${r.past} deg past it`);
    if (!r.held) over.push(`${s.id}: did not hold while he stood`);
    if (r.letGoIn === null) over.push(`${s.id}: W did not let it go in ${GO} s`);
    if (!(r.closer > 1)) over.push(`${s.id}: W did not walk toward it (${r.closer} m)`);
    if (clip) {
      const mp4 = path.join(out, `camera-sight-${LEVEL}-${s.id}-${clip}.mp4`);
      const enc = c => require('node:child_process').execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(dir, 'f%05d.jpg'), '-an', ...c, '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4]);
      try { enc(['-c:v', 'libx264', '-crf', '26']); } catch { try { enc(['-c:v', 'libopenh264', '-b:v', '3M']); } catch { enc(['-c:v', 'mpeg4', '-q:v', '3']); } }
      console.log(`clip ${mp4}: ${n} frames`);
    }
    fs.rmSync(dir, { recursive: true, force: true });
  }
  await browser.close(); app.server.close();
  console.log(JSON.stringify(res, null, 1));
  if (errors.length) console.log('page errors: ' + errors.join(' | '));
  console.log(over.length || errors.length ? `FAIL: ${over.join('; ')}` : 'ok: each sight turns the camera to it when he stops near, holds, and lets go as he walks on');
  process.exit(over.length || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
