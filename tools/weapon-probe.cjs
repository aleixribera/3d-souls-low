'use strict';
// The weapon check in numbers (pass 239, PLAN S4b: "how they are held, how the character interacts with them", Aleix):
// every attack of a boss played step by step in an empty arena (as tools/anim-strip.cjs films it), and at each step where
// the weapon's head is (in the boss's own frame: ahead, to his left, up off the floor) and how far each hand is from the
// haft. It flags the steps where the head sinks into the floor, where it hides behind his body from the side camera
// anim-strip films with (the camera on his left), and where a hand meant to hold the haft lets go of it.
//   node tools/weapon-probe.cjs <bossId> [headAt=1.2] [attackId,...]   (headAt: the head's centre along the weapon bone, m at scale 1)
// DUMP=1: every 4th step's head as state+time:ahead/left/up (m, his frame), for tuning a pose.
// Prints one line per attack: its worst floor depth, its hidden share, the free hand's worst gap, and the steps flagged.
// One headless Edge, closed at the end; idle priority. Run it under node tools/browser-lock.cjs.
require('../tests/low-priority.cjs');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const [bossId = 'bellWarden', headAt = '1.2', only = ''] = process.argv.slice(2);

(async () => {
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 240 } });
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    if (process.env.DEBUG) page.on('console', m => console.log('page:', m.text()));
    await page.addInitScript(() => localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0 })));
    await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`);
    await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    const rows = await page.evaluate(([bossId, headAt, only, dump]) => {
      const STEP = CONFIG.step; let clock = 0;
      Game.manualClock = true; input.now = () => clock; gamepad.poll = () => {}; gamepad.move = { x: 0, y: 0 };
      Game.moveInput = () => ({ x: 0, z: 0, has: false }); input.clear();
      Game.startFight(bossId); Game.loading = 0;
      const e = Game.duel || Game.enemies[0], p = Game.player, k = e.def.scale || 1;
      const step = n => { for (let i = 0; i < n; i++) { clock += STEP; Game.update(STEP); Game.render(1, STEP); } };
      const V = () => new THREE.Vector3(), head = V(), a0 = V(), a1 = V(), hand = V(), seg = new THREE.Line3(), near = V();
      const fore = e.rig.elbowL.position.length() + ((e.rig.grip && e.rig.grip.fist) || 0.06);   // the forearm and fist, as Rig.holdHaft reaches them
      const handOf = side => { const b = e.rig.bones['elbow' + side]; b.updateWorldMatrix(true, false); return hand.set(0, -fore, 0).applyMatrix4(b.matrixWorld); };
      const out = [];
      const ids = only ? only.split(',') : e.baseDef.attacks.map(a => a.id);
      for (const id of ids) {
        const a = e.attackById(id);
        const inPhase = (e.phaseIds || []).findIndex(ph => (e.baseDef.phases[ph].attacks || []).includes(id));
        if (inPhase > 0 && e.phaseIndex !== inPhase && !(e.baseDef.phases[e.phaseIds[0]].attacks || []).includes(id)) e.enterPhase(inPhase);
        p.maxHp = p.hp = 1e6;
        for (const h of a.hits) if (h.abort) h.abort = { ...h.abort, beyond: Infinity };
        const total = Math.round((phaseSpan(a, 'recovery', a.hits.length - 1)[0] + a.recovery) / STEP);
        e.update = function () {}; step(30); delete e.update;
        e.x = e.px = 0; e.z = e.pz = 0; e.yaw = Math.PI / 2;
        e.beginAttack(a);
        let floor = 0, hidden = 0, gap = 0; const flags = [];
        for (let i = 0; i < total; i++) {
          p.x = p.px = (a.range || 3) + (a.lunge || 0) + 4; p.z = p.pz = 0; p.vx = p.vz = 0;
          step(1);
          if (!e.attack) break;
          e.rig.weapon.updateWorldMatrix(true, false);
          head.set(0, 0, headAt).applyMatrix4(e.rig.weapon.matrixWorld);
          const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw), dx = head.x - e.x, dz = head.z - e.z;
          const ahead = dx * fx + dz * fz, left = dx * fz - dz * fx, up = head.y - e.y;
          // the side camera sits on his left (+z when he faces +x): the head is hidden when it is on his far side within his body's width and height
          const behind = left < -0.25 * k && Math.abs(ahead) < 0.45 * k && up > 0.2 * k && up < 2.3 * k;
          const sink = e.leaping ? 0 : Math.min(0, up - 0.17 * k);   // the head's radius off the floor (none in a leap's air: his feet are not on it)
          a0.set(0, 0, -0.5).applyMatrix4(e.rig.weapon.matrixWorld); a1.set(0, 0, 1.0).applyMatrix4(e.rig.weapon.matrixWorld); seg.set(a0, a1);
          const free = seg.closestPointToPoint(handOf('L'), true, near).distanceTo(hand) / k;
          const holds = (e.rig.gripW || 0) > 0.5;   // the pose means the left hand to hold the haft
          if (dump && i % 4 === 0) flags.push(`${e.state[0]}${e.stateTime.toFixed(2)}:${ahead.toFixed(1)}/${left.toFixed(1)}/${up.toFixed(1)}`);
          floor = Math.min(floor, sink); if (behind) hidden++; if (holds) gap = Math.max(gap, free);
          if (sink < -0.05 || behind || (holds && free > 0.15)) flags.push(`${e.state}@${e.stateTime.toFixed(2)}${sink < -0.05 ? ` sinks ${(-sink).toFixed(2)}` : ''}${behind ? ' hidden' : ''}${holds && free > 0.15 ? ` lets go ${free.toFixed(2)}` : ''}`);
        }
        out.push({ id, floor: +floor.toFixed(2), hidden: +(hidden / total).toFixed(2), gap: +gap.toFixed(2), flags: dump ? flags : flags.filter((f, j) => j % 6 === 0).slice(0, 6) });
        e.attack = null; e.setState && e.setState(ES.IDLE);
      }
      return out;
    }, [bossId, +headAt, only, !!process.env.DUMP]);
    for (const r of rows) console.log(`${r.id.padEnd(20)} floor ${String(r.floor).padStart(5)}  hidden ${String(r.hidden).padStart(4)}  held hand's worst gap ${r.gap}  ${r.flags.join(', ')}`);
    if (errors.length) console.log('page errors:\n  ' + errors.join('\n  '));
  } finally { await browser.close(); await app.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
