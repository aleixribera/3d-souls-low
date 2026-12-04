'use strict';
// The counter goes to the foe it answers (Aleix, pass 305: "The deflect/parry counter should go to the enemy that you
// countered, not to the one the player is looking at"): locked on to A, B's blow deflected, the counter lands on B and
// the lock stays on A. node tests/counter-target.cjs
require('./low-priority.cjs');
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation();
sim.start('arena', 'torchboy', ['torchboy']);
const g = name => sim.inspect().Game.update.constructor(`return ${name}`)();
const CONFIG = g('CONFIG'), Player = g('Player'), PLAYER_DEF = g('PLAYER_DEF');
const dt = CONFIG.step, Game = sim.inspect().Game;
const [A, B] = Game.enemies;
const p = new Player(PLAYER_DEF, 0, 0, 0); p.yaw = 0;
A.x = 0; A.z = 1.8; B.x = 1.8; B.z = 0; A.y = B.y = p.y;   // A ahead (the lock), B to the left
for (const e of [A, B]) e.update = () => {};
const pressed = new Set(); p.ctl = { consume: a => pressed.delete(a), isHeld: () => false, peek: a => pressed.has(a) };
p.deflected(B, 'k', true);
assert.ok(p.riposte > 0, 'the deflect opened a counter');
pressed.add('light');
let hitB = false, hitA = false;
for (let i = 0; i < 40; i++) {
  p.savePrev(); p.update(dt, { x: 0, z: 0, has: false }, [A, B], A);
  if (p.hitbox) { hitB = hitB || p.hitbox.overlaps(B); hitA = hitA || p.hitbox.overlaps(A); }
}
assert.equal(p.attack && p.attack.id, 'counter', 'the counter was swung');
assert.ok(hitB, `the counter reaches the deflected foe (facing ${p.yaw.toFixed(2)} rad, B at ${Math.atan2(B.x, B.z).toFixed(2)})`);
assert.ok(!hitA, 'not the locked foe');
console.log('counter-target: ok');
