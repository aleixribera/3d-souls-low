'use strict';
// Stills of one exchange at the game's camera, lined up on the step the player's blow meets the foe (pass 316, the guard
// clang and the foes' armour; docs/combat-rework.md). The page's own test clock (`__arena.tests.sim`, seeded) runs the
// fight step by step, so two builds give frames of the same moment. Camera motion off (its kicks would move the
// picture between builds). Scenes:
//   clang   a light blow into a Shield Warden's raised shield
//   cut     the same blow into a Hollow Soldier's body (the hit, to set beside the clang)
//   armour  a light blow into a Hollow Soldier late in its own wind-up (past CONFIG.enemy.armour.from)
// Saves <outDir>/<scene>-<k>.png for each offset (steps from contact) and <outDir>/<scene>.png, the row of them.
//
//   node tools/clang-frames.cjs [scene=clang] [outDir=.scratch/clang]   env: SIZE=1280x720 AT=-8,0,3,8,16
// For a before/after, copy it into a checkout of the old commit and run it there (it serves the tree it sits in).
// One headless Edge, closed at the end; run it through `node tools/browser-lock.cjs run <pass> -- ...`.
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const [SCENE = 'clang', outDir = '.scratch/clang'] = process.argv.slice(2);
const [W, H] = (process.env.SIZE || '1280x720').split('x').map(Number);
const AT = (process.env.AT || '-8,0,3,8,16').split(',').map(Number);

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    await page.addInitScript(() => localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false, cameraMotion: false })));
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady && window.__arena.tests, null, { timeout: 120000 });
    await page.evaluate(() => { document.getElementById('publicLobby')?.classList.add('hidden'); });
    // Set the scene and run to the contact step; returns the steps taken to it.
    const contact = await page.evaluate(scene => {
      const A = window.__arena, { sim } = A.tests, G = A.Game;
      G.startLevel('test-crowd'); sim.begin(); sim.clearEnemies(); sim.place(20, 0); G.loading = 0;
      document.getElementById('controlsTips')?.remove(); document.getElementById('loading')?.classList.remove('show');
      const p = G.player; p.maxHp = p.hp = 1e9;
      const e = sim.spawn(scene === 'clang' ? 'warden' : 'hollow', p.x + 0.4, p.z + 1.7);
      e.notice = 0; e.setState(ES.IDLE); e.yaw = Math.atan2(p.x - e.x, p.z - e.z); e.cooldown = 99; e.react = () => null; e.punish = () => null;
      e.hp = 1e6;
      p.yaw = Math.atan2(e.x - p.x, e.z - p.z); G.lockTarget = e; G.updateCamera(0, true);
      let met = false; A.events.on('strike', d => { if (d.attacker === p) met = true; });
      sim.step(30, 1);
      sim.press('light');
      if (scene === 'armour') {   // its wind-up timed so the blow meets it past armour.from
        const a = e.def.attacks[0], h = a.hits[0];
        e.beginAttack(a); e.stateTime = h.startup * 0.15;
      }
      let n = 0; while (!met && n < 120) { sim.step(1); G.render(1, A.CONFIG.step); n++; }
      return n;
    }, SCENE);
    const shots = [];
    let at = 0;
    // Frames before contact need the run again: restart the scene and stop short.
    for (const k of AT) {
      const want = contact + k;
      await page.evaluate(([scene, steps]) => {
        const A = window.__arena, { sim } = A.tests, G = A.Game;
        G.startLevel('test-crowd'); sim.begin(); sim.clearEnemies(); sim.place(20, 0); G.loading = 0;
        document.getElementById('controlsTips')?.remove(); document.getElementById('loading')?.classList.remove('show');
        const p = G.player; p.maxHp = p.hp = 1e9;
        const e = sim.spawn(scene === 'clang' ? 'warden' : 'hollow', p.x + 0.4, p.z + 1.7);
        e.notice = 0; e.setState(ES.IDLE); e.yaw = Math.atan2(p.x - e.x, p.z - e.z); e.cooldown = 99; e.react = () => null; e.punish = () => null;
        e.hp = 1e6;
        p.yaw = Math.atan2(e.x - p.x, e.z - p.z); G.lockTarget = e; G.updateCamera(0, true);
        sim.step(30, 1);
        sim.press('light');
        if (scene === 'armour') { const a = e.def.attacks[0], h = a.hits[0]; e.beginAttack(a); e.stateTime = h.startup * 0.15; }
        for (let i = 0; i < steps; i++) { sim.step(1); G.render(1, A.CONFIG.step); }
        G.hitstop = 0; G.render(1, A.CONFIG.step);
      }, [SCENE, want]);
      await page.waitForTimeout(50);
      const file = path.join(outDir, `${SCENE}-${String(at++)}.png`);
      fs.writeFileSync(file, await page.screenshot({ type: 'png' }));
      shots.push(file);
    }
    const row = path.join(outDir, `${SCENE}.png`);
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...shots.flatMap(f => ['-i', f]), '-filter_complex',
      shots.map((_, i) => `[${i}:v]crop=${Math.round(W * 0.5)}:${Math.round(H * 0.62)}:${Math.round(W * 0.25)}:${Math.round(H * 0.18)}[c${i}]`).join(';') + ';' +
      shots.map((_, i) => `[c${i}]`).join('') + `hstack=inputs=${shots.length}`, row]);
    console.log(`${SCENE}: contact after ${contact} steps; frames at ${AT.join(', ')} steps from it -> ${row}`);
  } finally { await browser.close(); app.server.close(); app.close?.(); }
})().catch(e => { console.error(e); process.exit(1); });
