'use strict';
// The player's guard and deflect at the game's camera in each place they are played (pass 363, the shieldless player;
// VISION: a change to the player is proved on every built level and in Boss Rush). For each scene: the guard held
// against a Hollow Soldier 1.7 m ahead, then a deflect of its blow (block pressed as the blow comes), shot a step after
// the turn (the spark) and five after (the clang's body). Prints the deflect and the clang's sound cue per scene.
//   node tools/guard-frames.cjs [outDir=.scratch/guard] [scenes=gull-rock,corvel,rush]   env: SIZE=960x540
// rush: the Boss Rush arena with its boss (the Pillager Captain) held still behind the Hollow Soldier.
// Writes <outDir>/<scene>-guard.png, -spark.png, -clang.png and <outDir>/guard.png, a sheet of them all.
// One headless Edge, closed at the end; run it through `node tools/browser-lock.cjs run <pass> -- ...`.
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const [outDir = '.scratch/guard', list = 'gull-rock,corvel,rush'] = process.argv.slice(2);
const [W, H] = (process.env.SIZE || '960x540').split('x').map(Number);

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const rows = [];
  try {
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false, cameraMotion: false })));
    await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`);
    await page.waitForFunction(() => window.__arenaReady && window.__arena.tests, null, { timeout: 120000 });
    await page.evaluate(() => { document.getElementById('publicLobby')?.classList.add('hidden'); });
    for (const scene of list.split(',')) {
      const shots = [];
      for (const [i, shot] of ['guard', 'spark', 'clang'].entries()) {
        const info = await page.evaluate(([scene, shot]) => {
          const A = window.__arena, { sim } = A.tests, G = A.Game;
          if (scene === 'rush') G.startFight('pillagerCaptain'); else G.startLevel(scene);
          sim.begin(); G.loading = 0;
          const boss = G.duel; if (boss) { boss.update = function () {}; }
          for (const e of [...G.enemies]) if (e !== boss) { e.rig.dispose(); G.enemies.splice(G.enemies.indexOf(e), 1); }
          for (const z of G.zones || []) z.actors = (z.actors || []).filter(e => e === boss);
          document.getElementById('controlsTips')?.remove(); document.getElementById('loading')?.classList.remove('show');
          const p = G.player; p.maxHp = p.hp = 1e9;
          if (boss) { sim.place(boss.x - 6, boss.z); }
          const yaw = boss ? Math.PI / 2 : p.yaw, fx = Math.sin(yaw), fz = Math.cos(yaw);
          const e = sim.spawn('hollow', p.x + fx * 1.7, p.z + fz * 1.7);
          e.notice = 0; e.setState(ES.IDLE); e.yaw = Math.atan2(p.x - e.x, p.z - e.z); e.cooldown = 99; e.react = () => null; e.punish = () => null; e.hp = 1e6;
          p.yaw = p.pyaw = Math.atan2(e.x - p.x, e.z - p.z); G.setLock(e); G.updateCamera(0, true);
          const go = n => { for (let k = 0; k < n; k++) { sim.step(1); G.render(1, A.CONFIG.step); } };
          go(40);
          if (shot === 'guard') { sim.hold('block'); go(30); G.render(1, A.CONFIG.step); return { at: p.state }; }
          let parried = -1, cue = 0, n = 0;
          window.__gfParry = () => { if (parried < 0) parried = n; cue++; };
          if (!window.__gfOn) { window.__gfOn = true; A.events.on('parry', () => window.__gfParry()); }   // one listener for the run
          const a = e.def.attacks[0], h = a.hits[0]; e.cooldown = 0; e.beginAttack(a);
          for (; n < 200 && !(e.state === ES.WINDUP && e.stateTime >= h.startup - 0.1); n++) go(1);
          sim.press('block');
          for (; n < 260 && parried < 0; n++) go(1);
          go(shot === 'spark' ? 1 : 5); G.hitstop = 0; G.render(1, A.CONFIG.step);
          return { parried: parried >= 0, cue };
        }, [scene, shot]);
        await page.waitForTimeout(60);
        const file = path.join(outDir, `${scene}-${shot}.png`);
        fs.writeFileSync(file, await page.screenshot({ type: 'png' }));
        shots.push(file);
        if (i) console.log(`${scene} ${shot}: deflected ${info.parried}, clang cues ${info.cue}`);
        else console.log(`${scene} guard: state ${info.at}`);
      }
      rows.push(shots);
    }
    // The sheet: a row per scene (guard, spark, clang), each frame cropped to the middle.
    const cw = Math.round(W * 0.5), ch = Math.round(H * 0.7), cx = Math.round(W * 0.25), cy = Math.round(H * 0.12), all = rows.flat();
    const crop = all.map((_, i) => `[${i}:v]crop=${cw}:${ch}:${cx}:${cy}[c${i}]`).join(';');
    const stack = rows.map((r, j) => r.map((_, k) => `[c${j * 3 + k}]`).join('') + `hstack=inputs=3[r${j}]`).join(';');
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...all.flatMap(f => ['-i', f]), '-filter_complex',
      `${crop};${stack};${rows.map((_, j) => `[r${j}]`).join('')}vstack=inputs=${rows.length}`, path.join(outDir, 'guard.png')]);
    if (errors.length) console.log('page errors:\n  ' + errors.join('\n  '));
    console.log('wrote', path.join(outDir, 'guard.png'));
  } finally { await browser.close(); app.server.close(); app.close?.(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
