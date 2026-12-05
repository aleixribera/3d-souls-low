'use strict';
// Foes thinned while they hide what matters (pass 345, js/foe-fade.js, docs/camera.md): fixed setups of a 2-3 foe fight
// on Corvel, the same every run (foes placed by hand and held still, the player placed, the camera settled by the game's
// own steps), drawn at the game camera. Frames: docs/camera-345/fade-<setup>[-<tag>].jpg. --base turns the thinning
// off (CONFIG.camera.see.amount 0.999) for a before on the same build. Prints each setup's thinned foes and exits 1 when
// a setup that should thin a foe thins none (or the base thins any).
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/foe-fade-frames.cjs [--base] [--tag=before] [--phone] [--out=camera-348] [--graphics=ultra] [--see='{"amount":0.3}']
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const flags = process.argv.slice(2), flag = n => (flags.find(f => f.startsWith(`--${n}=`)) || '').slice(n.length + 3);
const base = flags.includes('--base'), phone = flags.includes('--phone'), tag = flag('tag');
const out = path.join(__dirname, '..', 'docs', flag('out') || 'camera-345');   // --out=camera-348: another pass's folder
// Each setup: the fight (its zone), where the player stands (x, z) facing `yaw`, and each foe of that zone at
// [ahead, right] m from him (in his facing's frame), facing him; `lock`: the index locked on; `thin`: how many should thin.
const SETUPS = [
  // the cliff road's two door Brutes: the near one in front of the one he is locked on (pass 343's fresh-41); kept whole
  // (the judges: a ghost there is a muddy smear)
  { name: 'cliff-pair', zone: 'cv-cliff', at: [189, 46], yaw: Math.PI, foes: [[2.4, 0.5], [5.2, 0.9]], lock: 1, thin: 0 },
  // a duel's control: nothing between them, nothing thins
  { name: 'cliff-clear', zone: 'cv-cliff', at: [189, 46], yaw: Math.PI, foes: [[4.2, 0.6], [5.0, 4.5]], lock: 0, thin: 0 },
  // the fort's three: a Harpooner stepping in on the line to the Brute he is locked on, the other wide
  { name: 'fort-three', zone: 'cv-fort', at: [195, -14], yaw: Math.PI, foes: [[5.5, 0.6], [2.6, 0.3], [2.8, -3.2]], lock: 0, thin: 0 },
  // the fort's three, a Harpooner come round behind him, between the camera and his back
  { name: 'fort-behind', zone: 'cv-fort', at: [195, -14], yaw: Math.PI, foes: [[4.5, 0.8], [-1.7, -0.3], [3.2, -3.5]], lock: 0, thin: 1 },
];

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ ...(process.platform === 'win32' ? { channel: 'msedge' } : {}), headless: true });
  const errors = [];
  const ctx = await browser.newContext({ viewport: phone ? { width: 844, height: 390 } : { width: 1280, height: 720 }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
  await page.addInitScript(g => {
    localStorage.clear();
    localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: g, volume: 0, lessons: false }));
    localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
    localStorage.setItem('combatArena.sparring', JSON.stringify({ seen: true, done: true }));
  }, flag('graphics') || 'normal');   // --graphics=ultra: the depth pre-pass's ink
  await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
  await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); });
  const see = flag('see');   // --see='{"amount":0.3}': CONFIG.camera.see tried before the level builds (its numbers are in the program's key)
  if (see) await page.evaluate(j => Object.assign(CONFIG.camera.see, JSON.parse(j)), see);
  await page.evaluate(() => storyRun.draft('corvel'));
  await page.waitForFunction(() => Game.level && Game.level.id === 'corvel' && Game.loading <= 0, null, { timeout: 90000 });
  await page.waitForTimeout(800);
  await page.addStyleTag({ content: '#storyCut,#lesson,.world-hint{display:none!important}' });
  await page.evaluate(b => { if (b) CONFIG.camera.see.amount = 0.999; if (storyCutscene.active) storyCutscene.stop(); Game.manualClock = true; Game.moveInput = () => ({ x: 0, z: 0, has: false }); }, base);
  let bad = 0;
  for (const S of SETUPS) {
    const r = await page.evaluate(async S => {
      const p = Game.player, fx = Math.sin(S.yaw), fz = Math.cos(S.yaw), rx = -fz, rz = fx;   // his right: the camera's right as it looks along his facing
      const foes = Game.enemies.filter(e => e.zone === S.zone && !e.figure);
      // the rest of the island's foes held asleep at their posts, out of sight (a later setup wakes its own)
      for (const e of Game.enemies) if (e.alive() && !foes.includes(e)) { e.asleep = true; e.step = function (dt) { this.stateTime += dt; }; }
      p.x = p.px = S.at[0]; p.z = p.pz = S.at[1]; p.y = p.py = world.floorY(p.x, p.z, 40); p.yaw = p.pyaw = S.yaw; p.vx = p.vz = 0;
      p.hp = p.maxHp = 1e6;
      foes.forEach((e, i) => {
        const o = S.foes[i]; if (!o) { e.hp = 0; e.die(); return; }
        e.asleep = false;   // awake, as when he walks into the fight
        e.x = e.px = p.x + fx * o[0] + rx * o[1]; e.z = e.pz = p.z + fz * o[0] + rz * o[1]; e.y = e.py = world.floorY(e.x, e.z, p.y + 2);
        e.yaw = e.pyaw = Math.atan2(p.x - e.x, p.z - e.z); e.vx = e.vz = 0;
        e.step = function (dt) { this.stateTime += dt; };   // held at its post, facing him
      });
      Game.setLock(foes[S.lock]);
      Game.cam.yaw = S.yaw; Game.updateCamera(0, true);
      for (let i = 0; i < 150; i++) {
        Game.update(CONFIG.step);
        if (storyCutscene.active) { storyCutscene.stop(); Game.setLock(foes[S.lock]); }   // a fight's scene (its intro) cut short: the fight as played
        foes.forEach((e, j) => { const o = S.foes[j]; if (o && e.alive()) { e.asleep = false; e.x = e.px = p.x + fx * o[0] + rx * o[1]; e.z = e.pz = p.z + fz * o[0] + rz * o[1]; e.yaw = e.pyaw = Math.atan2(p.x - e.x, p.z - e.z); } });
        p.x = p.px = S.at[0]; p.z = p.pz = S.at[1]; p.yaw = p.pyaw = S.yaw;
      }
      for (let i = 0; i < 90; i++) { Game.render(1, CONFIG.step); await new Promise(r => setTimeout(r, 12)); }   // the thinning eases on the drawn clock
      return { at: [p.x, p.z].map(v => +v.toFixed(1)), thinned: foeFade.thinned, see: foes.map(e => +(e.rig.seeK ?? 1).toFixed(2)), shown: foes.map(e => [e.alive(), !!e.asleep, e.rig.root.visible, e.state, e.def.id].join(":")), cam: Game.cam.pos.toArray().map(v => +v.toFixed(1)) };
    }, S);
    const name = `fade-${S.name}${tag ? '-' + tag : ''}${phone ? '-phone' : ''}.jpg`;
    await page.screenshot({ path: path.join(out, name), type: 'jpeg', quality: 85 });
    const ok = base ? r.thinned === 0 : r.thinned === S.thin;
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${S.name}: thinned ${r.thinned} (want ${base ? 0 : S.thin}), see ${JSON.stringify(r.see)} drawn ${JSON.stringify(r.shown)}, player ${r.at} camera ${r.cam} -> ${name}`);
  }
  await browser.close(); app.server.close();
  if (errors.length) console.log('page errors: ' + errors.join(' | '));
  process.exit(bad || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
