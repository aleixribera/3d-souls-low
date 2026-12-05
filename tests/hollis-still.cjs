'use strict';
// Hollis's Hold Still (pass 439, Aurel's rule: what holds still turns to gold; `when: 'still'`, CONFIG.ai.reactions.still):
// in the headless server simulation, a person standing still before him draws it, and one who keeps moving round him at
// the same distance never does, and standing still never makes it his only move (pass 439's review: the count ran on
// through his own attacks and he did nothing else). It replaced the flask era's Salute at someone drinking.
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const STEP = 1 / 60;

function fight(moving, seconds) {
  const sim = createSimulation(); sim.start('arena', 'hollis');
  const { Game } = sim.inspect(), e = Game.enemies.find(e => e.isBoss());
  const cx = e.x, cz = e.z, starts = []; let a = 0, was = false;
  for (let i = 0; i < seconds * 60; i++) {
    if (moving) a += STEP * 3.2 / 4;   // 3.2 m/s round a 4 m ring
    // stand 4 m off where he stands now (he steps in and out with his cuts): still means still on the floor, not to him
    const x = cx + Math.sin(a) * 4, z = cz + Math.cos(a) * 4;
    sim.setPlayers([{ id: 'p0', x, y: e.y, z, yaw: 0, hp: 100, state: 'idle', stateTime: 0, grounded: true }]);
    sim.tick(STEP);
    const on = e.in('attacking'); if (on && !was && e.attack) starts.push(e.attack.id);   // each attack as it starts
    was = on;
  }
  return starts;
}
const still = fight(false, 60), moving = fight(true, 60);
const held = still.filter(id => id === 'holdStill').length;
assert.ok(still.includes('holdStill'), `standing still draws Hold Still (seen: ${still.join(', ')})`);
assert.ok(!moving.includes('holdStill'), `moving round him never does (seen: ${moving.join(', ')})`);
assert.ok(new Set(moving).size >= 3, `the moving one fights his other moves (${moving.join(', ')})`);
assert.ok(new Set(still).size >= 3 && held <= still.length * 0.6, `standing still, his other moves still come (${held} of ${still.length}: ${still.join(', ')})`);
console.log(`hollis still: still drew ${still.join(', ')}; moving drew ${moving.join(', ')}`);
