'use strict';
// Stills of level 1's foe mechanics, each tell and its answer, at the game's camera (pass 327; docs/level1-rebuild.md:
// foes do more than hit). The page's own test clock (`__arena.tests.sim`) runs each exchange step by step:
//   bash   three lights into the Brute's door: the clang, the Shield Bash's wind-up (tell), the bash deflected, punished
//   line   the Harpooner's throw cocked (tell), you on the line hauled in (the rope), a dash cutting it (pass 331)
//   rally  Odo drawing breath (tell), a light in the shout breaking it (no one rallied); left alone, his crewmate rallied
// Saves <outDir>/<scene>-<k>.png and <outDir>/<scene>.png, the row of them.
//   node tools/foe-kit-frames.cjs [scene=bash|line|rally|all] [outDir=.scratch/foe-kit]   env: SIZE=1280x720, LINES=1 (marks' lines)
// One headless Edge, closed at the end; run it through `node tools/browser-lock.cjs run <pass> -- ...`.
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const [SCENE = 'all', outDir = '.scratch/foe-kit'] = process.argv.slice(2);
const [W, H] = (process.env.SIZE || '1280x720').split('x').map(Number);
const SCENES = SCENE === 'all' ? ['bash', 'line', 'rally'] : [SCENE];

// Runs in the page: sets the scene up and returns a stepper the shots drive (window.__kit).
function stage(scene) {
  const A = window.__arena, { sim } = A.tests, G = A.Game;
  G.startLevel('test-crowd'); sim.begin(); sim.clearEnemies(); sim.place(20, 0); G.loading = 0;
  document.getElementById('controlsTips')?.remove(); document.getElementById('loading')?.classList.remove('show');
  const p = G.player; p.maxHp = p.hp = 1e9; p.dashes = 3;
  const still = e => { e.notice = 0; e.setState(ES.CHASE); e.yaw = Math.atan2(p.x - e.x, p.z - e.z); e.cooldown = 99; e.punish = () => null; e.hp = 1e6; };
  const step = (n = 1) => { for (let i = 0; i < n; i++) { sim.step(1); G.render(1, A.CONFIG.step); } G.hitstop = 0; G.render(1, A.CONFIG.step); };
  const until = (f, max = 400) => { let n = 0; while (!f() && n++ < max) step(1); return n < max; };
  const near = (e, d) => { e.x = p.x + Math.sin(p.yaw) * d; e.z = p.z + Math.cos(p.yaw) * d; e.px = e.x; e.pz = e.z; e.yaw = Math.atan2(p.x - e.x, p.z - e.z); };
  let e, m;
  if (scene === 'bash') { e = sim.spawn('doorBrute', p.x, p.z + 2.2); still(e); }
  if (scene === 'line') { e = sim.spawn('harpooner', p.x, p.z + 6.5); still(e); }
  if (scene === 'rally') { e = sim.spawn('firstMate', p.x - 0.2, p.z + 3.4); m = sim.spawn('harpooner', p.x + 2.6, p.z + 4.6); still(e); still(m); m.react = () => null; e.kin = m.kin = [e, m]; e.react = () => null; }
  p.yaw = Math.atan2(e.x - p.x, e.z - p.z); G.setLock(e); G.updateCamera(0, true);
  step(30);
  window.__kit = { A, sim, G, p, e, m, step, until, near };
}
// The beats of each scene, run in the page one at a time; each leaves the frame to shoot.
const BEATS = {
  bash: [
    k => { k.near(k.e, 1.7); k.sim.press('light'); k.until(() => k.e.blockTime < 0.05, 120); k.step(4); },   // the clang: one pip lit
    k => { for (let i = 0; i < 4 && !(k.e.attack && k.e.attack.id === 'bruteShieldBash'); i++) { k.step(30); k.near(k.e, 1.7); k.sim.press('light'); k.until(() => k.e.blockTime < 0.05 || (k.e.attack && k.e.attack.id === 'bruteShieldBash' && k.e.state === ES.WINDUP), 120); }
      k.until(() => k.e.state === ES.WINDUP && k.e.stateTime >= 0.3, 120); },   // the third: the bash's wind-up, three pips red (the tell)
    k => { k.near(k.e, 2.0); k.p.setState(PS.IDLE); k.p.yaw = Math.atan2(k.e.x - k.p.x, k.e.z - k.p.z);   // the clangs pushed you back: in reach again
      k.until(() => k.e.state !== ES.WINDUP || k.e.stateTime >= k.e.attack.hits[0].startup - 0.08, 60); k.sim.press('block');
      k.until(() => k.e.state === ES.PARRIED || k.e.state === ES.RECOVER, 60); k.step(3); window.__kitP = 'answer: ' + k.e.state; },   // deflected: the door knocked wide
    k => { k.step(14); k.near(k.e, 1.6); k.p.setState(PS.IDLE); k.sim.press('light'); k.until(() => k.e.struckTime < 0.03 || k.e.blockTime < 0.03, 90); k.step(2); window.__kitP = 'punish: ' + (k.e.struckTime < 0.2 ? 'landed' : 'blocked'); },   // punished while it reels
  ],
  line: [
    k => { k.e.beginAttack(k.e.def.attacks.find(a => a.id === 'harpLine')); k.until(() => k.e.stateTime >= 0.6, 120); },   // the throw cocked
    k => { k.until(() => k.p.hooked, 120); k.step(14); },   // on the line, hauled in
    k => { k.p.yaw += Math.PI / 2; for (let i = 0; i < 40 && k.p.hooked; i++) { k.sim.press('roll'); k.step(1); } k.step(6); window.__kitP = 'cut: ' + k.p.state; },   // a dash aside cuts it: the ends whip apart
  ],
  rally: [
    k => { k.e.beginAttack(k.e.def.attacks.find(a => a.when === 'rally')); k.until(() => k.e.stateTime >= 0.5, 120); },   // drawing breath: the chevrons swell
    k => { k.near(k.e, 1.8);
      k.m.x = k.e.x + Math.cos(k.p.yaw) * 2.4 + Math.sin(k.p.yaw) * 1.6; k.m.z = k.e.z - Math.sin(k.p.yaw) * 2.4 + Math.cos(k.p.yaw) * 1.6; k.m.px = k.m.x; k.m.pz = k.m.z;   // the crewmate in shot
      k.sim.press('light'); k.until(() => k.e.state === ES.STAGGER, 120); k.step(10); window.__kitP = 'broken; rallied ' + k.m.rallyLeft; },   // a light in the shout: the chevrons burst apart, no one rallied
    k => { k.e.rallyRest = 0; k.e.setState(ES.CHASE); k.step(40); k.near(k.e, 2.6); k.m.x = k.e.x + Math.cos(k.p.yaw) * 2.4 + Math.sin(k.p.yaw) * 1.6; k.m.z = k.e.z - Math.sin(k.p.yaw) * 2.4 + Math.cos(k.p.yaw) * 1.6; k.m.px = k.m.x; k.m.pz = k.m.z; k.m.setState(ES.CHASE); k.m.cooldown = 99; k.e.beginAttack(k.e.def.attacks.find(a => a.when === 'rally'));
      k.until(() => k.m.rallyLeft > 0, 120); k.step(10); window.__kitP = 'left alone: rallied ' + k.m.rallyLeft.toFixed(1); },   // left alone, the shout lands: a beam to the crewmate, rallied
  ],
};

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    const errors = []; page.on('pageerror', e => errors.push(String(e)));
    // LINES=1 (pass 362): lessons on, so each mark's first line (js/mark-lines.js) shows beside it
    await page.addInitScript(lines => localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: lines, cameraMotion: false })), !!process.env.LINES);
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady && window.__arena.tests, null, { timeout: 120000 });
    await page.evaluate(() => { document.getElementById('publicLobby')?.classList.add('hidden'); });
    for (const scene of SCENES) {
      await page.evaluate(`(${stage.toString()})(${JSON.stringify(scene)})`);
      const shots = [];
      for (const [i, beat] of BEATS[scene].entries()) {
        const info = await page.evaluate(`(() => { const k = window.__kit; (${beat.toString()})(k); return { p: window.__kitP, line: typeof markLines !== 'undefined' && markLines.shown ? markLines.shown.kind : null, e: k.e.state + ' ' + (k.e.attack ? k.e.attack.id : '') + ' ' + k.e.stateTime.toFixed(2), hooked: !!k.p.hooked, rallied: k.m ? k.m.rallyLeft : null }; })()`);
        await page.waitForTimeout(50);
        const file = path.join(outDir, `${scene}-${i}.png`);
        fs.writeFileSync(file, await page.screenshot({ type: 'png' }));
        shots.push(file); console.log(`${scene} ${i}: ${JSON.stringify(info)}`);
      }
      const row = path.join(outDir, `${scene}.png`);
      execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...shots.flatMap(f => ['-i', f]), '-filter_complex',
        shots.map((_, i) => `[${i}:v]crop=${Math.round(W * 0.6)}:${Math.round(H * 0.7)}:${Math.round(W * 0.2)}:${Math.round(H * 0.12)}[c${i}]`).join(';') + ';' +
        shots.map((_, i) => `[c${i}]`).join('') + `hstack=inputs=${shots.length}`, row]);
      console.log(`${scene} -> ${row}`);
    }
    if (errors.length) { console.error('page errors:\n' + errors.join('\n')); process.exitCode = 1; }
  } finally { await browser.close(); app.server.close(); app.close?.(); }
})().catch(e => { console.error(e); process.exit(1); });
