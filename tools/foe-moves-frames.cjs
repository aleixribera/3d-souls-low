'use strict';
// The movement lab on film (pass 374, js/foe-moves.js): each building block of a def's `moves` on its lab foe
// (js/data/test-enemies.js, `lab*`) in the Boss Rush arena, the player standing still facing +z, seen from high at
// the side so the foe's path reads. Per block: a 4 s clip (<outDir>/<block>.mp4, 15 fps) and a strip of 6 of its
// frames (<outDir>/<block>.jpg); then <outDir>/sheet.jpg, a row per block. Prints what each block measured.
//   node tools/foe-moves-frames.cjs [outDir=.scratch/foe-moves] [blocks=dart,sidestep,...]   env: SIZE=640x360
// A block with `fight` (pass 386: `powderMonkey`) is a real foe fought by the test bot, seen through the game's camera.
// One headless Edge, closed at the end; run it through `node tools/browser-lock.cjs run <pass> -- ...`.
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

// Each block: its lab foe, how many, where they start from the player [dx, dz], and where the player steps to when
// (`at` s: [dx, dz] from the first foe, for the hiding ones).
const BLOCKS = {
  dart: { id: 'labDart', at: [[0, 8]] },
  sidestep: { id: 'labSidestep', at: [[0, 7]] },
  circle: { id: 'labCircle', at: [[0, 6]] },
  stalk: { id: 'labStalk', at: [[0, 9]] },
  still: { id: 'labStill', at: [[0, 5]], walk: [1.4, [0, -1.7]] },
  buried: { id: 'labBuried', at: [[0, 7]], walk: [1.4, [0, -3.6]] },
  pounce: { id: 'labPounce', at: [[0, 8]] },
  flank: { id: 'labFlank', at: [[0.5, 6]] },
  pack: { id: 'labPack', at: [[-1.5, 6], [1.5, 6.5]] },
  // (pass 386) a real foe fought: the test bot on the player's hands, kept alive, locked on, the game's own camera
  powderMonkey: { id: 'powderMonkey', at: [[0, 6]], fight: true, secs: 8 },
};
const [outDir = '.scratch/foe-moves', list = Object.keys(BLOCKS).join(',')] = process.argv.slice(2);
const [W, H] = (process.env.SIZE || '640x360').split('x').map(Number);
const FPS = 15, SECS = 4, STRIP = 6;

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const strips = [];
  try {
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false, cameraMotion: false })));
    await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`);
    await page.waitForFunction(() => window.__arenaReady && window.__arena.tests, null, { timeout: 120000 });
    for (const name of list.split(',')) {
      const B = BLOCKS[name];
      await page.evaluate(([name, B]) => {
        const A = window.__arena, { sim } = A.tests, G = A.Game;
        document.getElementById('publicLobby')?.classList.add('hidden');
        G.startFight(B.id, B.at.slice(1).map(() => B.id)); sim.begin(); G.loading = 0; G.worldWaiting = false;
        document.getElementById('controlsTips')?.remove(); document.getElementById('loading')?.classList.remove('show');
        const p = G.player; p.maxHp = p.hp = 1e9; p.yaw = p.pyaw = 0;
        G.enemies.forEach((e, i) => {
          const [dx, dz] = B.at[i] || B.at[0];
          e.x = e.px = p.x + dx; e.z = e.pz = p.z + dz; e.y = e.py = p.y; e.yaw = e.pyaw = Math.PI; e.home.x = e.x; e.home.z = e.z;
        });
        G.setLock(null);
        if (window.__ownMove) G.moveInput = window.__ownMove;   // a fight block before this one left its bot on the hands
        if (B.fight) {   // the test bot plays the player's hands; the player kept alive
          const brain = bot.create(BOT_PROFILES[0]); p.ctl = brain.hands;
          if (!window.__ownMove) window.__ownMove = G.moveInput;
          G.moveInput = () => brain.think(A.CONFIG.step, p, G.enemies.filter(e => e.alive() && !e.offstage), [], projectiles.live(), null).mv;
          G.setLock(G.enemies[0]);
        }
        let tag = document.getElementById('labTag');
        if (!tag) { tag = document.createElement('div'); tag.id = 'labTag'; tag.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:14px;z-index:99;font:600 20px system-ui;color:#fff;text-shadow:0 2px 4px #000'; document.body.appendChild(tag); }
        tag.textContent = `${name}: ${A.ENEMY_BY_ID[B.id].name.replace('Lab: ', '')}`;
        window.__lab = { name, B, t: 0, walked: false, top: 0 };
      }, [name, B]);
      const files = [];
      const secs = B.secs || SECS;
      for (let f = 0; f < FPS * secs; f++) {
        const info = await page.evaluate(n => {
          const A = window.__arena, { sim } = A.tests, G = A.Game, L = window.__lab, p = G.player, e = G.enemies[0];
          for (let k = 0; k < n; k++) {
            sim.step(1); L.t += A.CONFIG.step;
            if (L.B.walk && !L.walked && L.t >= L.B.walk[0]) { L.walked = true; p.x = p.px = e.x + L.B.walk[1][0]; p.z = p.pz = e.z + L.B.walk[1][1]; }
            for (const o of G.enemies) L.top = Math.max(L.top, Math.hypot(o.vx, o.vz));
            if (L.B.fight) { p.hp = p.maxHp; continue; }
            p.yaw = p.pyaw = 0; p.vx = p.vz = 0;
          }
          // high at the side: the player in the middle, the foe's path round them in view
          const C = G.cam;   // the game camera, held high at the side (a fight: its own follow)
          if (!L.B.fight) { C.pos.set(p.x + 8, p.y + 10, p.z + 2.5); C.prevPos.copy(C.pos); C.look.set(p.x, p.y + 0.5, p.z + 2.5); C.prevLook.copy(C.look); }
          G.render(1, A.CONFIG.step);
          return { t: L.t, state: e.state, top: L.top, hp: e.hp };
        }, 60 / FPS);
        const file = path.join(outDir, `${name}-${String(f).padStart(3, '0')}.jpg`);
        fs.writeFileSync(file, await page.screenshot({ type: 'jpeg', quality: 80 }));
        files.push(file);
        if (f === FPS * secs - 1) console.log(`${name}: top speed ${info.top.toFixed(1)} m/s, last state ${info.state}`);
      }
      const clip = path.join(outDir, `${name}.mp4`);
      execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', String(FPS), '-i', path.join(outDir, `${name}-%03d.jpg`), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '30', clip]);
      const pick = Array.from({ length: STRIP }, (_, i) => files[Math.round(i * (files.length - 1) / (STRIP - 1))]);
      const strip = path.join(outDir, `${name}.jpg`);
      execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...pick.flatMap(f => ['-i', f]), '-filter_complex',
        `${pick.map((_, i) => `[${i}:v]scale=${W / 2}:-1[s${i}]`).join(';')};${pick.map((_, i) => `[s${i}]`).join('')}hstack=inputs=${STRIP}`, '-q:v', '4', strip]);
      strips.push(strip);
      for (const f of files) fs.unlinkSync(f);
    }
    if (strips.length > 1) execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...strips.flatMap(f => ['-i', f]), '-filter_complex', `vstack=inputs=${strips.length}`, '-q:v', '5', path.join(outDir, 'sheet.jpg')]);
    else fs.copyFileSync(strips[0], path.join(outDir, 'sheet.jpg'));
    if (errors.length) console.log('page errors:\n  ' + errors.join('\n  '));
    console.log('wrote', path.join(outDir, 'sheet.jpg'));
  } finally { await browser.close(); app.server.close(); app.close?.(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
