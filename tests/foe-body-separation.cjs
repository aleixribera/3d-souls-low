'use strict';
// A foe's body never presses into the player's in the moves that throw its figure off balance (pass 499): parried,
// staggered, recovering, hurt. Its lean (Enemy.bodyAhead) is drawn round the whole body there, so separation (combat.js
// separatePair, aheadInto) keeps the two bodies apart by that reach even when the foe has turned its back on the player.
// The glitch sweep (tools/glitch-sweep.cjs fights, hookrock and frostgate) had hounds and marines 0.9-1.5 m into the
// player, facing away. A chase still counts only the way a foe faces, so a foe that has turned away is not shoved out.
// node tests/foe-body-separation.cjs
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');

const sim = createSimulation({ seed: 13 });
sim.addBot();
sim.start('arena', 'torchboy'); sim.setPlayers([]);
const { Game } = sim.inspect(), foe = Game.enemies[0], body = [...sim.inspect().bots.values()][0].body;
const g = name => Game.update.constructor('return ' + name)();
const ES = g('ES'), separatePair = g('separatePair');

// The player at (0, z) and the foe at the origin, facing +z: `away` puts the player behind it, `toward` in front.
function pressed(state, z, facing) {
  foe.x = foe.px = 0; foe.z = foe.pz = 0; foe.y = 0; foe.yaw = facing;
  foe.setState(state); foe.stateTime = 0; foe.leanK = 1; foe.reelK = 0; foe.kx = foe.kz = 0;
  body.x = body.px = 0; body.z = body.pz = z; body.y = 0; body.vx = body.vz = 0;
  separatePair(body, foe, 0.85);
  return Math.abs(body.z - foe.z);
}
const reach = (state) => { foe.setState(state); foe.leanK = 1; foe.reelK = 0; return foe.bodyAhead(); };
const bodyR = (body.bodyRadius ?? body.radius) + (foe.bodyRadius ?? foe.radius);

// ---- the off-balance moves: the foe's whole reach stands between the bodies, facing away or not ------------------
for (const [name, state] of [['parried', ES.PARRIED], ['staggered', ES.STAGGER], ['recovering', ES.RECOVER], ['hurt', ES.HURT]]) {
  const k = reach(state);
  assert.ok(k > 0.2, `${name}: the foe's lean is drawn out (${k.toFixed(2)} m)`);
  for (const [side, z, facing] of [['in front, facing the player', 1.0, 0], ['behind it, turned away', -1.0, 0], ['beside it', 1.0, Math.PI / 2]]) {
    const d = pressed(state, z, facing);
    assert.ok(d >= bodyR + k - 1e-6, `${name} ${side}: bodies ${d.toFixed(3)} m apart, at least ${(bodyR + k).toFixed(3)} m held`);
  }
}

// ---- a chase still counts only the way it faces: a foe that has turned its back is not shoved out ------------------
{
  const k = reach(ES.CHASE);
  assert.ok(k > 0.2, 'a chasing foe leans too');
  const far = bodyR + 0.2;   // clear of its radius, short of its lean
  const d = pressed(ES.CHASE, -far, 0);
  assert.ok(Math.abs(d - far) < 1e-6, `a chase turned away is not shoved by its lean: ${d.toFixed(3)} m`);
  const d2 = pressed(ES.CHASE, far, 0);
  assert.ok(d2 >= bodyR + k - 1e-6, `a chase facing the player holds its lean: ${d2.toFixed(3)} m`);
}

console.log('foe-body-separation: ok');
