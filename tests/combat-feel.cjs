'use strict';
// Aleix's note 18 (pass 282, docs/combat-feel-2026-12-04.md): what made the combat feel janky beside v7.108.0's, held.
// 1. A dash's end keeps its speed (it dropped from about 5 m/s to 1.8 in one frame, below walking pace).
// 2. A blow begun in contact never steps the striker back (pass 305: the lean slid him back at 2 m/s); the lean only
//    stops him closing. The masher is still hit (tests/attack-turns.cjs, tests/mash-answer.cjs).
require('./low-priority.cjs');
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation();
sim.start('arena', 'pillagerCaptain');
const g = name => sim.inspect().Game.update.constructor(`return ${name}`)();
const CONFIG = g('CONFIG'), Player = g('Player'), PLAYER_DEF = g('PLAYER_DEF'), PS = g('PS');
const dt = CONFIG.step;
// Keys held or pressed once, as a bot's hands give them (js/bot.js).
const hands = (pressed, held = []) => ({ consume: a => pressed.delete(a), isHeld: a => held.includes(a), peek: a => pressed.has(a) });

{ // 1. The dash's end: no step down in speed, held movement or none.
  for (const has of [true, false]) {
    const p = new Player(PLAYER_DEF, 0, 0, 0); p.ctl = hands(new Set(['roll']));
    const mv = { x: 0, z: has ? 1 : 0, has };
    let last = 0, worst = 0, ended = false;
    for (let i = 0; i < 60; i++) {
      p.savePrev(); p.update(dt, mv, [], null);
      const sp = Math.hypot(p.vx, p.vz);
      if (i > 0 && p.state !== PS.ROLL && !ended) { ended = true; worst = last - sp; }
      last = sp;
    }
    assert.ok(ended, 'the dash ended');
    assert.ok(worst < 1, `the dash's end keeps its speed, no more lost than the dash's own last step (0.78) (movement ${has ? 'held' : 'let go'}: dropped ${worst.toFixed(2)} m/s in a step)`);
  }
}

{ // 2. A light blow begun touching a foe: the striker never moves back, the figures still part.
  const e = sim.inspect().Game.enemies[0], sep = g('separateBodies'), pressed = new Set();
  const p = new Player(PLAYER_DEF, 0, 0, 0); p.yaw = 0; p.ctl = hands(pressed);
  const touch = (p.bodyRadius ?? p.radius) + (e.bodyRadius ?? e.radius);
  e.x = 0; e.z = touch + 0.01; e.y = p.y; e.update = () => {};
  let back = 0, gap = Infinity, swung = false;
  for (let i = 0; i < 70; i++) {
    if (i === 2) pressed.add('light');
    const z = p.z; p.savePrev(); p.update(dt, { x: 0, z: 0, has: false }, [e], null); sep(p, [e]);
    back = Math.min(back, (p.z - z) / dt); gap = Math.min(gap, e.z - p.z); swung = swung || p.state === PS.ATTACK;
  }
  assert.ok(swung, 'the blow was swung');
  assert.ok(back > -0.1, `a blow in contact does not step back (${back.toFixed(2)} m/s)`);
  assert.ok(gap > touch - 0.02, `the bodies stay apart (${gap.toFixed(2)} m, touching at ${touch.toFixed(2)})`);
}

{ // 3. The run (notes 10 and 18): dash held on the move keeps going fast; taps with no dash left keep it too.
  const p = new Player(PLAYER_DEF, 0, 0, 0), pressed = new Set(['roll']), held = ['roll']; p.ctl = hands(pressed, held);
  const mv = { x: 0, z: 1, has: true };
  // in a fight (an awake foe near), where letting go of dash walks (out of one, a full push runs: section 4)
  const foe = sim.inspect().Game.enemies[0]; foe.x = 6; foe.z = 6; foe.update = () => {}; foe.in = () => false; const near = [foe];
  for (let i = 0; i < 90; i++) { p.savePrev(); p.update(dt, mv, near, null); }
  assert.ok(Math.abs(p.vz - CONFIG.player.run.speed) < 0.05, `dash held: running at ${p.vz.toFixed(2)} m/s`);
  assert.equal(p.iFramesLeft(), 0, 'the run is no dodge');
  held.length = 0; p.dashes = 0;
  for (let i = 0; i < 60; i++) { if (i % 20 === 0) pressed.add('roll'); p.savePrev(); p.update(dt, mv, near, null); }
  assert.ok(p.vz > CONFIG.player.run.speed - 0.3 && p.state !== PS.ROLL, `dash tapped with none left: still running (${p.vz.toFixed(2)} m/s)`);
  for (let i = 0; i < 100; i++) { p.savePrev(); p.update(dt, mv, near, null); }   // (a charge back dashes the held press; the run eases out after)
  assert.ok(Math.abs(p.vz - CONFIG.player.walkSpeed) < 0.05, `let go, back to walking pace (${p.vz.toFixed(2)} m/s, ${p.z.toFixed(1)} m)`);
  // a dash pressed just before a charge comes back still dashes, it is not eaten by the run
  p.dashes = 1 - 0.05 / CONFIG.player.dashRefill; held.push('roll'); pressed.add('roll');
  let rolled = false;
  for (let i = 0; i < 12 && !rolled; i++) { p.savePrev(); p.update(dt, mv, near, null); rolled = p.state === PS.ROLL; }
  assert.ok(rolled, 'a dash pressed 0.05 s before its charge is back still dashes');
  held.length = 0;
  // a flinch ends the run
  p.runLeft = 1; p.runK = 1; p.setState(PS.HURT); assert.ok(p.runLeft === 0 && p.runK === 0, 'a flinch ends the run');
  // feet planted: a step (half a gait cycle) is a plausible stride, longer at a run, and its cadence quicker
  const stride = sp => Math.PI / Player.gaitRate(sp), cadence = sp => sp * Player.gaitRate(sp);
  const W = CONFIG.player.walkSpeed, R = CONFIG.player.run.speed;
  assert.ok(stride(W) > 0.7 && stride(R) < 1.4 && stride(R) > stride(W) && cadence(R) > cadence(W), `strides ${stride(W).toFixed(2)} / ${stride(R).toFixed(2)} m`);
}
{ // 4. (pass 326, Aleix: "the run mechanic is kind of broken") Out of a fight a full push builds into the run at once
  // and smoothly; key swaps, dashes and jumps keep it; a light tilt, a lock-on or a foe near walks, eased down.
  const R = CONFIG.player.run.speed, W = CONFIG.player.walkSpeed, ahead = { x: 0, z: 1, has: true };
  const go = (secs, mvAt, foes = [], lock = null, p = null) => {
    const pressed = new Set(); p = p || Object.assign(new Player(PLAYER_DEF, 0, -12, 0), { ctl: hands(pressed, []) });
    p.ctl = hands(pressed, []); const vs = [];
    for (let i = 0; i < Math.round(secs * 60); i++) { const mv = mvAt(i, pressed); p.savePrev(); p.update(dt, mv, foes, lock); if (p.y < 0) { p.y = 0; p.vy = 0; p.grounded = true; } vs.push(Math.hypot(p.vx, p.vz)); }
    return { p, vs };
  };
  const steps = vs => Math.max(...vs.slice(1).map((v, i) => Math.abs(v - vs[i])));
  { const { vs } = go(1, () => ahead);
    const at = vs.findIndex(v => v > R - 0.05) / 60;
    assert.ok(at > 0.25 && at < CONFIG.player.run.build + 0.15, `the run is reached in ${at.toFixed(2)} s from rest (was 1.28 s: a walk, then a jump)`);
    assert.ok(vs[20] > W + 0.3 && vs[20] < R - 0.3, `and built smoothly: ${vs[20].toFixed(2)} m/s at 0.33 s`); }
  { const { vs } = go(1.2, i => (i === 40 ? { x: 0, z: 0, has: false } : ahead));
    assert.ok(Math.min(...vs.slice(50)) > R - 0.05, 'one empty input frame (a key swapped) keeps the run'); }
  for (const act of ['roll', 'jump']) {
    const { p } = go(1, () => ahead);
    const { vs } = go(1.2, (i, pressed) => { if (i === 0) pressed.add(act); return ahead; }, [], null, p);
    assert.ok(vs[vs.length - 1] > R - 0.05 && Math.min(...vs.slice(30)) > R - 1.3, `a ${act} out of the run carries back into it (${Math.min(...vs.slice(30)).toFixed(2)} m/s at worst)`);
  }
  { const { vs } = go(1, () => ({ x: 0, z: 0.6, has: true })); assert.ok(vs[vs.length - 1] < W, 'a light tilt walks'); }
  const e = sim.inspect().Game.enemies[0]; e.x = 0; e.z = 12; e.update = () => {}; e.in = () => false;   // awake, 24 m ahead
  { const { vs } = go(3, () => ahead, [e]);
    assert.ok(Math.max(...vs.slice(0, 60)) > R - 0.05 && vs[vs.length - 1] < W + 0.05, 'a foe near: the run gives way to the walk');
    assert.ok(steps(vs.slice(30)) < 0.2, `eased down, never dropped (${steps(vs.slice(30)).toFixed(2)} m/s in a step at most)`); }
  e.z = 30;
  { const { vs } = go(1, () => ahead, [], e); assert.ok(vs[vs.length - 1] < W + 0.05, 'locked on: a full push walks'); }
}
{ // 5. (pass 326, Aleix: "the movement feels too robotic with wasd") Keys steer like a stick: a second key swings the
  // direction over a few frames instead of jumping 45 degrees; a turn back goes at once; a one-frame gap keeps it.
  const steer = g('steerKeys'), st = { a: null, idle: 0 }, deg = k => Math.atan2(k.x, k.y) * 180 / Math.PI;
  steer(st, 0, 1, dt);
  const first = deg(steer(st, 1, 1, dt));
  assert.ok(first > 3 && first < 25, `W+D: the first step turns ${first.toFixed(1)} deg, not 45`);
  let k; for (let i = 0; i < 18; i++) k = steer(st, 1, 1, dt);
  assert.ok(deg(k) > 43, `and is there within 0.3 s (${deg(k).toFixed(1)} deg)`);
  assert.equal(steer(st, 0, 0, dt), null, 'no key: no movement');
  assert.ok(deg(steer(st, 1, 0, dt)) < 60, 'a one-frame gap keeps the eased direction');
  assert.ok(Math.abs(deg(steer(st, -1, 0, dt)) + 90) < 0.01, 'a turn back goes at once');
}
console.log('combat-feel: ok');
