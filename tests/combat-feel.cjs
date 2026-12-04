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
  for (let i = 0; i < 90; i++) { p.savePrev(); p.update(dt, mv, [], null); }
  assert.ok(Math.abs(p.vz - CONFIG.player.run.speed) < 0.05, `dash held: running at ${p.vz.toFixed(2)} m/s`);
  assert.equal(p.iFramesLeft(), 0, 'the run is no dodge');
  held.length = 0; p.dashes = 0;
  for (let i = 0; i < 60; i++) { if (i % 20 === 0) pressed.add('roll'); p.savePrev(); p.update(dt, mv, [], null); }
  assert.ok(p.vz > CONFIG.player.run.speed - 0.3 && p.state !== PS.ROLL, `dash tapped with none left: still running (${p.vz.toFixed(2)} m/s)`);
  for (let i = 0; i < 60; i++) { p.savePrev(); p.update(dt, mv, [], null); }
  assert.ok(Math.abs(p.vz - CONFIG.player.walkSpeed) < 0.05, 'let go, back to walking pace');
  // a dash pressed just before a charge comes back still dashes, it is not eaten by the run
  p.dashes = 1 - 0.05 / CONFIG.player.dashRefill; held.push('roll'); pressed.add('roll');
  let rolled = false;
  for (let i = 0; i < 12 && !rolled; i++) { p.savePrev(); p.update(dt, mv, [], null); rolled = p.state === PS.ROLL; }
  assert.ok(rolled, 'a dash pressed 0.05 s before its charge is back still dashes');
  held.length = 0;
  // a flinch ends the run
  p.runLeft = 1; p.setState(PS.HURT); assert.equal(p.runLeft, 0, 'a flinch ends the run');
  // feet planted: a step (half a gait cycle) is a plausible stride, longer at a run, and its cadence quicker
  const stride = sp => Math.PI / Player.gaitRate(sp), cadence = sp => sp * Player.gaitRate(sp);
  const W = CONFIG.player.walkSpeed, R = CONFIG.player.run.speed;
  assert.ok(stride(W) > 0.7 && stride(R) < 1.4 && stride(R) > stride(W) && cadence(R) > cadence(W), `strides ${stride(W).toFixed(2)} / ${stride(R).toFixed(2)} m`);
}
{ // 4. (pass 310b) Out of a fight, walking on breaks into the run by itself; a foe near keeps the walk.
  const walk = foes => { const p = new Player(PLAYER_DEF, 0, 0, 0); p.ctl = hands(new Set(), []);
    for (let i = 0; i < Math.round((CONFIG.player.run.auto + 0.6) * 60); i++) { p.savePrev(); p.update(dt, { x: 0, z: 1, has: true }, foes, null); }
    return p.vz; };
  assert.ok(Math.abs(walk([]) - CONFIG.player.run.speed) < 0.05, `no foe near: running after ${CONFIG.player.run.auto} s of walking`);
  const e = sim.inspect().Game.enemies[0]; e.x = 0; e.z = 14; e.update = () => {}; e.in = () => false;   // awake
  assert.ok(Math.abs(walk([e]) - CONFIG.player.walkSpeed) < 0.05, 'a foe within reach: still walking');
}
console.log('combat-feel: ok');
