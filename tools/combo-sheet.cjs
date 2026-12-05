'use strict';
// The freeflow combo seen at the game camera (pass 420, docs/combat-freeflow.md "Combo"): one headless browser at
// 1280x720 on Practice's arena, the game stepped by hand (CONFIG.step) so every frame is the same each run.
//   moves   one row per combo move (the cuts, the kick, the rising cut, the far leap and slide, the finishers, the stun):
//           five moments of it (into the wind-up, the loaded pose, the strike, the follow-through, the recovery), each
//           cropped round the player from the game camera's frame, into <dir>/combo-moves.jpg
//   flow    a real combo through a crowd of six: attack pressed foe to foe (near and far), the HUD's count climbing;
//           page frames at a few counts (combo-flow-<n>.jpg), a finisher early and one deep in it (combo-flow-finisher-low|high.jpg), the takedown with the combo ready (combo-takedown-*.jpg),
//           and the stun on the Door Brute behind his door (combo-stun-*.jpg)
//   stun    only those stun frames (pass 438)
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/combo-sheet.cjs [dir=docs/scorecard/now] [moves|flow|stun|all]
//   MOVES=<id,id> a few moves only; PATCH=<file.js> run in the page first (a pose tried before it is written)
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const dir = path.resolve(process.argv[2] || 'docs/scorecard/now'), what = process.argv[3] || 'all';
const MOVES = (process.env.MOVES || 'light,light2,light3,kick,light4,risingCut,leapCut,slideCut,finisher1,finisher2,finisher3,finisher4,leapSpin,stun').split(',');
(async () => {
  fs.mkdirSync(dir, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ channel: process.platform === 'win32' ? 'msedge' : undefined, headless: true });
  const errors = [];
  try {
    const [vw, vh] = (process.env.VIEW || '1280x720').split('x').map(Number);   // VIEW=WxH: another size (a phone held flat)
    const page = await browser.newPage({ viewport: { width: vw, height: vh } });
    page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
    await page.addInitScript(() => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false, fpsCounter: false }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
    });
    await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`);
    await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.addStyleTag({ content: '#fpsCounter,#controlsTips,#lesson,#help{display:none!important}' });
    if (process.env.PATCH) await page.evaluate(fs.readFileSync(process.env.PATCH, 'utf8'));   // PATCH=<file.js>: run in the page first, to try a pose before writing it
    await page.evaluate(async () => {
      Game.startFight('hollow', ['hollow', 'hollow', 'rogue', 'rogue', 'doorBrute']);
      for (let i = 0; i < 600 && (Game.loading || Game.enemies.length < 6); i++) await new Promise(r => setTimeout(r, 100));
      const STEP = CONFIG.step, p = Game.player, C = window.__cs = { clock: 0, mv: null, log: [] };
      Game.manualClock = true; Game.loading = 0; Game.worldWaiting = false; input.now = () => C.clock; gamepad.poll = () => {}; gamepad.move = { x: 0, y: 0 };
      Game.moveInput = () => C.mv || { x: 0, z: 0, has: false };
      input.clear();
      p.maxHp = p.hp = 1e6;
      // the foes held to their spots, no blow of their own (each beat here is forced)
      for (const e of Game.enemies) {
        const update = e.update;
        e.beginAttack = function () {};
        e.update = function (...args) {
          const x = this.x, z = this.z;
          update.apply(this, args);
          if (this.state === ES.CHASE || this.state === ES.IDLE || this.state === ES.SEARCH || this.state === ES.RETURN) { this.x = this.px = x; this.z = this.pz = z; this.vx = this.vz = 0; this.yaw = Math.atan2(p.x - this.x, p.z - this.z); }
        };
      }
      C.step = n => { for (let i = 0; i < n; i++) { C.clock += STEP; Game.update(STEP); Game.render(1, STEP); } };
      C.press = a => { const code = ACTIONS[a].find(c => c.startsWith('Key')) || ACTIONS[a][0]; input.down(code); input.up(code); };
      C.put = (e, ang, r) => { e.x = e.px = p.x + Math.sin(ang) * r; e.z = e.pz = p.z + Math.cos(ang) * r; e.y = p.y; e.yaw = Math.atan2(p.x - e.x, p.z - e.z); e.vx = e.vz = e.kx = e.kz = 0; };
      C.park = () => Game.enemies.forEach((e, i) => { e.x = e.px = 40 + i * 3; e.z = e.pz = 40; });
      C.home = () => { p.x = p.px = 0; p.z = p.pz = 0; p.vx = p.vz = p.kx = p.kz = 0; p.yaw = p.pyaw = 0; p.setState(PS.IDLE); Game.cam.yaw = 0; Game.updateCamera(0, true); };
      C.revive = e => { if (!e.alive() || e.hp < e.def.hp * 0.5) { e.hp = e.def.hp; if (!e.alive()) e.setState(ES.CHASE); } };
      events.on('combo', d => { if (d.player === p) C.log.push(`combo ${d.n}${d.ready ? ' (takedown ready)' : ''}`); });
      events.on('comboBreak', d => { if (d.player === p) C.log.push(`combo broken at ${d.n} (${d.why})`); });
      events.on('takedown', d => C.log.push(`takedown on ${d.enemy.def.name}`));
      events.on('foeStunned', d => C.log.push(`stunned ${d.enemy.def.name}`));
      events.on('strike', d => { if (d.attacker === p) C.log.push(`  ${d.strike.attackId} > ${d.target.def.name}${d.blocked ? ' (turned)' : ''}`); });
      C.home(); C.step(30);
    });

    // the stun: the Door Brute, door up, before him; a cut clangs, the stun reels him open (in `flow`, or alone: `stun`)
    async function stunFrames() {
      await page.evaluate(() => {
        const C = window.__cs, p = Game.player; C.home(); C.park(); p.breakCombo('test');
        const B = Game.enemies.find(e => e.def.id === 'doorBrute'); C.revive(B); C.put(B, 0.2, 2.6); B.setState(ES.CHASE); C.step(20); C.home(); Game.updateCamera(0, true); C.step(4);
        // each frame on the step its blow meets him ('strike' on the Brute), one step on for the mark to show
        C.met = null; if (!C.watch) { C.watch = true; events.on('strike', d => { if (d.target === B) C.met = d.blocked ? 'clang' : 'struck'; }); }
        C.until = (n, want) => { for (let i = 0; i < n && C.met !== want; i++) C.step(1); C.step(1); };
        B.setState(ES.CHASE); B.stepIn = false; B.thinkOff = B.update; B.update = () => {};
        B.yaw -= 0.5;   // held, door up (close in, he lowers it to step in); (pass 428) turned a little so the door, not his chest, meets the cut
        C.mv = { x: Math.sin(0.2), z: Math.cos(0.2), has: true }; C.press('light'); C.until(60, 'clang'); C.mv = null; B.update = B.thinkOff;   // (pass 428, the judges: "the cut doesn't visibly meet the door") the frame on the step after the clang, the blade at the door
      });
      await page.screenshot({ path: path.join(dir, 'combo-stun-1-clang.jpg'), type: 'jpeg', quality: 82 });
      await page.evaluate(() => { const C = window.__cs, p = Game.player; for (let n = 0; n < 60 && p.state === PS.ATTACK; n++) C.step(1); C.step(10); C.met = null; C.mv = { x: Math.sin(0.2), z: Math.cos(0.2), has: true }; C.press('stun'); C.until(40, 'struck'); C.step(4); C.mv = null; /* (pass 438) the barge held at contact by the hit-pause */ });
      await page.screenshot({ path: path.join(dir, 'combo-stun-2-barge.jpg'), type: 'jpeg', quality: 82 });
      await page.evaluate(() => window.__cs.step(24));
      await page.screenshot({ path: path.join(dir, 'combo-stun-3-reeling.jpg'), type: 'jpeg', quality: 82 });
    }
    if (what === 'all' || what === 'moves') {
      // ---- moves: five moments of each, cropped round the player ----
      const rows = [];
      for (const id of MOVES) {
        const shots = await page.evaluate(id => {
          const C = window.__cs, p = Game.player, a = PLAYER_DEF.moveset.attacks[id], h = a.hits[0];
          const far = a.combo && a.combo.reach === 'far';
          C.park(); C.home();
          const foe = Game.enemies.find(e => e.def.id === 'hollow'); C.revive(foe); C.put(foe, 0.7, far ? 5.6 : 2.4);
          C.step(20); C.home(); Game.updateCamera(0, true); C.step(2);
          p.startAttack(a, { x: Math.sin(0.7), z: Math.cos(0.7), has: true }, null, Game.enemies);
          const w = h.startup, act = h.active, f = h.follow || 0, rec = a.recovery;
          const at = [w * 0.45, w * 0.97, w + act * 0.7, w + act + f * 0.9, w + act + f + rec * 0.5];
          const out = []; let t = 0;
          for (const T of at) {
            const n = Math.max(0, Math.round((T - t) / CONFIG.step)); C.step(n); t += n * CONFIG.step;
            const v = new THREE.Vector3(p.x, p.y + 0.9, p.z).project(Game.camera || camera);
            out.push({ src: renderer.domElement.toDataURL('image/jpeg', 0.88), x: (v.x + 1) / 2, y: (1 - v.y) / 2 });
          }
          C.step(40);
          return out;
        }, id);
        rows.push({ id, shots });
      }
      const sheet = await page.evaluate(async rows => {
        const W = 300, H = 300, cols = 5, cv = document.createElement('canvas'); cv.width = W * cols + 130; cv.height = H * rows.length;
        const g = cv.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, cv.width, cv.height);
        for (let r = 0; r < rows.length; r++) {
          g.fillStyle = '#ffd860'; g.font = 'bold 18px sans-serif'; g.fillText(rows[r].id, 8, r * H + H / 2);
          for (let c = 0; c < rows[r].shots.length; c++) {
            const s = rows[r].shots[c], im = new Image(); im.src = s.src; await im.decode();
            const cw = 340, ch = 340, sx = Math.max(0, Math.min(im.width - cw, s.x * im.width - cw / 2)), sy = Math.max(0, Math.min(im.height - ch, s.y * im.height - ch * 0.55));
            g.drawImage(im, sx, sy, cw, ch, 130 + c * W, r * H, W, H);
          }
        }
        return cv.toDataURL('image/jpeg', 0.85);
      }, rows);
      fs.writeFileSync(path.join(dir, 'combo-moves.jpg'), Buffer.from(sheet.split(',')[1], 'base64'));
      console.log('wrote', path.join(dir, 'combo-moves.jpg'));
    }

    if (what === 'all' || what === 'flow') {
      // ---- flow: a combo through the crowd, the HUD's count climbing ----
      await page.evaluate(() => {
        const C = window.__cs, p = Game.player; C.home(); C.log.length = 0; p.breakCombo('sheet');   // (pass 425) from 0: the moves above had climbed it
        const crowd = Game.enemies.filter(e => e.def.id !== 'doorBrute');
        crowd.forEach((e, i) => { C.revive(e); C.put(e, -1.2 + i * 0.6, i % 2 ? 5.2 : 2.6); });
        Game.enemies.find(e => e.def.id === 'doorBrute').x = 40;
        C.crowd = crowd; C.k = 0; C.step(30);
      });
      const want = new Set([3, 7, 12, 17, 22]); let wantNow = null;
      const finShot = {}, PLAYER_FINISHERS = await page.evaluate(() => Object.values(PLAYER_DEF.moveset.attacks).filter(a => a.combo && a.combo.finisher).map(a => a.id));
      for (let press = 0; press < 30; press++) {
        const r = await page.evaluate(() => {
          const C = window.__cs, p = Game.player;
          // the next foe round the ring, near and far by turns, the crowd kept round the player as he travels
          // (pass 425) re-placed only ahead of him as the camera sees him, never between the camera and him (a foe there is
          // drawn see-through and read as a ghost nearest the camera)
          const fwd = Math.atan2(p.x - camera.position.x, p.z - camera.position.z);
          C.crowd.forEach((e, i) => { C.revive(e); if (Math.hypot(e.x - p.x, e.z - p.z) > 7.5) C.put(e, fwd + (Math.random() - 0.5) * 2.4, 2.6 + (i % 3)); });
          const e = C.crowd[C.k++ % C.crowd.length], dx = e.x - p.x, dz = e.z - p.z, l = Math.hypot(dx, dz) || 1;
          C.mv = { x: dx / l, z: dz / l, has: true }; C.press('light');
          let n = 0; for (; n < 12; n++) { C.step(1); if (p.state === PS.ATTACK) break; }
          C.id = p.attack && p.attack.id;
          // on to the strike, then the press for the next one comes in the recovery (the buffer chains it)
          for (n = 0; n < 90 && p.state === PS.ATTACK && !p.hitbox; n++) C.step(1);
          C.step(3);
          return { combo: p.combo, id: C.id };
        });
        // (pass 425) each count's frame on a plain cut, so the frames set like beside like as the count climbs (a finisher
        // that falls on one waits for the next press)
        if (want.has(press)) wantNow = press;
        // (pass 428, the judges: "no finisher shows in the flow frames") the first finisher the combo throws in low, and the
        // first deep in it, each caught just past its strike (the struck foe's flash gone, the body in its follow-through)
        const fin = !PLAYER_FINISHERS.includes(r.id) ? null : r.combo < 8 ? 'low' : r.combo >= 24 ? 'high' : null;
        if (fin && !finShot[fin]) { finShot[fin] = true; await page.evaluate(() => window.__cs.step(6)); await page.screenshot({ path: path.join(dir, `combo-flow-finisher-${fin}.jpg`), type: 'jpeg', quality: 82 }); console.log(`finisher ${fin}: ${r.id} at combo ${r.combo}`); }
        if (wantNow !== null && /^light\d?$/.test(r.id || '')) { await page.screenshot({ path: path.join(dir, `combo-flow-${wantNow}.jpg`), type: 'jpeg', quality: 82 }); console.log(`frame ${wantNow}: ${r.id} at combo ${r.combo}`); wantNow = null; }
        await page.evaluate(() => { const C = window.__cs, p = Game.player; C.mv = null; for (let n = 0; n < 60 && p.state === PS.ATTACK; n++) { C.step(1); if (p.attackPhase() === PHASE.RECOVERY) break; } });
        console.log(`press ${press}: ${r.id}, combo ${r.combo}`);
      }
      // the takedown: the combo is past the count; E on the nearest foe
      await page.evaluate(() => { const C = window.__cs, p = Game.player; for (let n = 0; n < 60 && p.state === PS.ATTACK; n++) C.step(1); const e = C.crowd[0]; C.revive(e); C.put(e, 0.3, 2.8); C.step(2); C.mv = null; C.press('stun'); C.step(14); });
      await page.screenshot({ path: path.join(dir, 'combo-takedown-1.jpg'), type: 'jpeg', quality: 82 });
      await page.evaluate(() => window.__cs.step(26));
      await page.screenshot({ path: path.join(dir, 'combo-takedown-2.jpg'), type: 'jpeg', quality: 82 });
      await page.evaluate(() => window.__cs.step(60));
      await stunFrames();
      console.log('events:\n  ' + (await page.evaluate(() => window.__cs.log)).join('\n  '));
    }
    if (what === 'stun') { await stunFrames(); console.log('events: ' + (await page.evaluate(() => window.__cs.log)).join(' | ')); }
    console.log(errors.length ? 'page errors: ' + errors.join(' | ') : 'console clean');
    if (errors.length) process.exitCode = 1;
  } finally { await browser.close(); app.server.close(); app.close?.(); }
})().catch(e => { console.error(e); process.exit(1); });
