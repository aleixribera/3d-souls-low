'use strict';
// Aleix's note 18 (pass 282, docs/combat-feel-2026-12-04.md): what made the combat feel janky beside v7.108.0's, held.
// 1. A dash's end keeps its speed (it dropped from about 5 m/s to 1.8 in one frame, below walking pace).
// 2. A blow begun in contact with a foe never shoves its own striker back as the blow's lean grows in.
require('./low-priority.cjs');
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation();
sim.start('arena', 'pillagerCaptain');
const g = name => sim.inspect().Game.update.constructor(`return ${name}`)();
const CONFIG = g('CONFIG'), Player = g('Player'), PLAYER_DEF = g('PLAYER_DEF'), separatePair = g('separatePair'), PS = g('PS');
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

{ // 2. A blow's lean against a foe in contact.
  const foe = (x, z) => ({ x, z, px: x, pz: z, y: 0, height: 2, radius: 0.6, yaw: Math.PI, alive: () => true });
  const striker = (attacking, x, px) => ({ x, z: 0, px, pz: 0, y: 0, height: 1.8, radius: 0.36, yaw: Math.PI / 2, alive: () => true,
    bodyAhead: () => 0.3, leanStops: () => attacking });
  const contact = 0.96;   // the two radii: touching, the lean (0.3) still wanting room
  { const a = striker(true, -contact, -contact), b = foe(0, 0); separatePair(a, b, 0.85);
    assert.equal(a.x, -contact, 'a blow begun standing in contact does not push its striker back'); }
  { const a = striker(true, -contact, -contact - 0.1), b = foe(0, 0); separatePair(a, b, 0.85);
    assert.ok(a.x < -contact && a.x >= -contact - 0.1 - 1e-9, `a blow closing in stops where it came from, never further back (${a.x.toFixed(3)})`); }
  { const a = striker(true, -contact + 0.05, -contact), b = foe(0, 0); separatePair(a, b, 0.85);
    assert.ok(a.x >= -contact - 1e-9, `a blow that steps into the foe is set back to contact, never past where it began (${a.x.toFixed(3)})`); }
  { const a = striker(true, -contact, -contact), b = foe(0.05, 0); b.px = 0; b.x = -0.05; separatePair(a, b, 1);
    assert.ok(Math.abs(a.x + contact + 0.05) < 1e-9, `a foe walking into a striker moves him back only its own step (${a.x.toFixed(3)})`); }
  { const a = striker(false, -contact, -contact), b = foe(0, 0); separatePair(a, b, 0.85);
    assert.ok(a.x < -contact - 0.2, 'a dash\'s lean still keeps its figure out of the foe (pass 268)'); }
  { const a = striker(true, -0.8, -0.8), b = foe(0, 0); separatePair(a, b, 0.85);
    assert.ok(Math.abs(a.x + 0.8 + 0.16 * 0.85) < 1e-9, 'bodies inside each other are still parted'); }
}
console.log('combat-feel: ok');
