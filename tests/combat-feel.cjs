'use strict';
// Aleix's note 18 (pass 282, docs/combat-feel-2026-12-04.md): what made the combat feel janky beside v7.108.0's, held.
// 1. A dash's end keeps its speed (it dropped from about 5 m/s to 1.8 in one frame, below walking pace).
// (Its second fix, a blow in contact never stepping back, was taken out: a light masher then held foes in a
// flinch and was never hit, tests/attack-turns.cjs.)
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

console.log('combat-feel: ok');
